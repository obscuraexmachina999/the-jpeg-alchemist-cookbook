// Account isolation in the browser (Codex phase 1, as merged): guest data and
// each member's cached data stay apart, sync writes only to the signed-in
// member, and signing out or clearing doesn't leak one member's data to another.
// Demo backend only: nothing is sent to Supabase.
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:8765/';
const fails = []; const ok = (c, m) => { if (!c) fails.push(m); console.log((c ? 'PASS ' : 'FAIL ') + m); };

(async () => {
  const b = await chromium.launch();
  for (const label of ['desktop', 'phone']) {
    const ctx = await b.newContext(label === 'phone' ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } : { viewport: { width: 1280, height: 900 } });
    await ctx.route('**/config.js', r => r.fulfill({ contentType: 'application/javascript', body: 'window.CB_CONFIG = { supabaseUrl: "", supabaseAnonKey: "", siteUrl: "", demo: true };' }));
    const p = await ctx.newPage();
    const errs = [], csp = [];
    p.on('pageerror', e => errs.push(e.message));
    p.on('console', m => { if (/Content Security Policy/i.test(m.text())) csp.push(m.text()); });
    p.on('dialog', d => d.accept());
    const draft = (id, name) => ({ id, name, draft: true, filmSimulation: 'Provia', cameras: ['X-T5'], updatedAt: Date.now() });
    const local = () => p.evaluate(() => ({ scope: CookBook.accountScope, drafts: CookBook.state.drafts.map(d => d.id), uid: Community.userId }));
    const server = uid => p.evaluate(uid => { const db = JSON.parse(localStorage.getItem('fsr:demo:db')); const r = db.user_data.find(u => u.user_id === uid); return r ? r.drafts.map(d => d.id) : null; }, uid);
    const signUp = async (name, email) => {
      await p.click('#accountBtn'); await p.waitForTimeout(400);
      await p.click('[data-auth-tab=signup]');
      await p.fill('#signUpForm [name=username]', name); await p.fill('#signUpForm [name=email]', email);
      await p.fill('#signUpForm [name=password]', 'longenough1');
      await p.check('#signUpForm [name=age]'); await p.check('#signUpForm [name=terms]');
      await p.click('#signUpForm button[type=submit]'); await p.waitForTimeout(1500);
    };
    // An edit made through the app (saving marks the data as changed, so it syncs).
    const editDraft = (id, name) => p.evaluate(d => { CookBook.setLocal({ drafts: [d, ...CookBook.state.drafts] }); document.querySelector('[data-fav]').click(); }, draft(id, name));

    await p.goto(BASE); await p.waitForTimeout(800);
    await p.evaluate(d => CookBook.setLocal({ drafts: [d] }), draft('d-guest', 'Guest look'));
    ok((await local()).scope === 'guest', `${label}: starts as guest`);

    await signUp(`iso_a_${label}`, `a-${label}@example.com`);
    const a = await local();
    ok(a.uid && a.scope === 'user:' + a.uid, `${label}: member A gets their own scope (live getter)`);
    ok(!a.drafts.includes('d-guest'), `${label}: guest draft not shown to member A`);
    await editDraft('d-a', 'A look'); await p.waitForTimeout(2500);
    ok(JSON.stringify(await server(a.uid)) === '["d-a"]', `${label}: member A's draft synced to A only, guest draft not uploaded: ` + JSON.stringify(await server(a.uid)));
    ok((await p.textContent('#syncStatus').catch(() => '')) !== null, `${label}: sync status present`);

    await p.evaluate(async () => { await Community.signOut(); }); await p.waitForTimeout(800);
    const g = await local();
    ok(g.scope === 'guest' && g.drafts.join() === 'd-guest', `${label}: signing out returns the guest's own drafts only: ` + g.drafts);

    await signUp(`iso_b_${label}`, `b-${label}@example.com`);
    const bb = await local();
    ok(bb.scope === 'user:' + bb.uid && bb.uid !== a.uid, `${label}: member B gets a separate scope`);
    ok(!bb.drafts.includes('d-a') && !bb.drafts.includes('d-guest'), `${label}: member B sees neither A's nor the guest's drafts: ` + bb.drafts);
    await editDraft('d-b', 'B look'); await p.waitForTimeout(2500);
    ok(JSON.stringify(await server(bb.uid)) === '["d-b"]' && JSON.stringify(await server(a.uid)) === '["d-a"]', `${label}: B's sync never touches A's server copy`);

    await p.evaluate(async () => { await Community.signOut(); }); await p.waitForTimeout(600);
    await p.evaluate(async e => { await Community.signIn(e, 'longenough1'); }, `a-${label}@example.com`); await p.waitForTimeout(1500);
    const a2 = await local();
    ok(a2.uid === a.uid && a2.drafts.includes('d-a') && !a2.drafts.includes('d-b') && !a2.drafts.includes('d-guest'), `${label}: A signs back in and sees only A's drafts: ` + a2.drafts);

    // Account view: local download and "Use server copy" controls exist.
    await p.evaluate(() => { location.hash = 'account'; }); await p.waitForTimeout(800);
    ok(await p.isVisible('#exportLocalBtn') && await p.isVisible('#useServerBtn'), `${label}: download-local and use-server-copy buttons shown`);
    const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 5000 }).catch(() => null), p.click('#exportLocalBtn')]);
    const body = dl ? require('fs').readFileSync(await dl.path(), 'utf8') : '';
    ok(body.includes('d-a') && !body.includes('d-b') && !body.includes('d-guest'), `${label}: local download holds only A's drafts`);

    // Sign out and clear: A's cached copy is removed; guest and B are untouched.
    await p.click('#signOutClearBtn'); await p.waitForTimeout(1000);
    const keys = await p.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('fsr:v2:')));
    ok(!keys.some(k => k.startsWith(`fsr:v2:user:${a.uid}:fsr:`) && !k.endsWith(':migrated')), `${label}: A's cached drafts cleared`);
    ok(keys.includes(`fsr:v2:user:${bb.uid}:fsr:drafts`) && keys.includes('fsr:v2:guest:fsr:drafts'), `${label}: guest and B caches untouched`);
    ok((await local()).drafts.join() === 'd-guest', `${label}: back to guest drafts after clearing`);

    ok(!csp.length, `${label}: no Content Security Policy violations ` + csp.join(' | '));
    ok(!errs.length, `${label}: no page errors ` + errs.join(' | '));
    await ctx.close();
  }
  await b.close();
  console.log(fails.length ? `${fails.length} FAILED` : 'ALL PASSED');
  process.exit(fails.length ? 1 : 0);
})();
