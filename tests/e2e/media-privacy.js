// Private media and the upload gateway, in the browser (demo backend, which
// applies the same rules as the database). Images come from signed URLs only,
// hidden or unposted files can't be signed by others, signed URLs aren't
// reused across accounts, uploads go through the media-upload function, and
// only the media-sign function can sign (fixed 15-minute lifetime); direct
// signing from the browser is refused for every role.
// Nothing is sent to Supabase.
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
    const signUp = async (name, email) => {
      await p.click('#accountBtn'); await p.waitForTimeout(400);
      await p.click('[data-auth-tab=signup]');
      await p.fill('#signUpForm [name=username]', name); await p.fill('#signUpForm [name=email]', email);
      await p.fill('#signUpForm [name=password]', 'longenough1');
      await p.check('#signUpForm [name=age]'); await p.check('#signUpForm [name=terms]');
      await p.click('#signUpForm button[type=submit]'); await p.waitForTimeout(1500);
    };
    const signOut = async () => { await p.evaluate(async () => { await Community.signOut(); }); await p.waitForTimeout(600); };
    // Asks the backend directly, as anyone could, whether a file can be signed right now.
    const canSign = path => p.evaluate(async path => { const r = await supabase.createClient().functions.invoke('media-sign', { body: { paths: [path] } }); return !r.error && r.data.urls.some(u => u.path === path); }, path);
    // Storage's own signing, called straight from the browser, as an attacker would.
    const canSignDirect = path => p.evaluate(async path => { const r = await supabase.createClient().storage.from('media').createSignedUrls([path], 315360000); return !!(r.data && r.data[0] && r.data[0].signedUrl); }, path);
    const feedImgs = async () => { await p.evaluate(() => { location.hash = 'feed'; }); await p.waitForTimeout(900);
      return p.$$eval('.post-images img', xs => xs.map(x => x.getAttribute('src'))); };
    const pngFile = () => p.evaluateHandle(() => new Promise(res => { const c = document.createElement('canvas'); c.width = 40; c.height = 30;
      c.getContext('2d').fillRect(0, 0, 40, 30); c.toBlob(bl => res(new File([bl], 'x.png', { type: 'image/png' })), 'image/png'); }));

    await p.goto(BASE); await p.waitForTimeout(900);
    const guestImgs = await feedImgs();
    ok(guestImgs.length > 0 && guestImgs.every(s => /^data:image\//.test(s)), `${label}: visitors see feed images through signed URLs (${guestImgs.length})`);
    ok(await canSign('seed:3'), `${label}: a visible post's image can be signed by a visitor (through media-sign)`);
    ok(!(await canSignDirect('seed:3')), `${label}: visitors can't sign directly with Storage (10-year link refused)`);
    const life = await p.evaluate(async () => (await supabase.createClient().functions.invoke('media-sign', { body: { paths: ['seed:3'], expiresIn: 315360000 } })).data.expiresIn);
    ok(life === 900, `${label}: lifetime is fixed at 15 minutes whatever the caller asks (${life})`);
    await p.reload(); const fresh = await feedImgs();
    const batches = await p.evaluate(() => window.__demoSignBatches || []);
    ok(fresh.length > 1 && batches.some(n => n >= fresh.length), `${label}: a page of ${fresh.length} feed images is signed in one request (batches: ${batches.join(',')})`);

    // The first account in demo mode is an admin.
    await signUp(`media_admin_${label}`, `admin-${label}@example.com`);
    const post = await p.evaluate(() => JSON.parse(localStorage.getItem('fsr:demo:db')).feed_posts.find(x => (x.images || []).includes('seed:3')).id);
    await p.evaluate(async id => { await Community.moderate('post', id, 'hide'); }, post);
    ok(await canSign('seed:3'), `${label}: admins can still sign a hidden post's image`);
    ok(!(await canSignDirect('seed:3')), `${label}: admins can't sign directly with Storage either`);
    await p.evaluate(() => Community.feed({}).then(() => null));   // admins' feed includes hidden posts
    ok(await p.evaluate(() => !!Community.mediaUrl('seed:3')), `${label}: admin sees the hidden post's image`);
    await signOut();
    ok(await p.evaluate(() => Community.mediaUrl('seed:3') === ''), `${label}: signed URLs are dropped when the account changes`);
    ok(!(await canSign('seed:3')), `${label}: visitors can't sign a hidden post's image`);
    await feedImgs();
    ok(await p.evaluate(() => Community.mediaUrl('seed:3') === ''), `${label}: hidden post's image isn't shown to visitors`);

    // A member uploads through the gateway.
    await signUp(`media_member_${label}`, `member-${label}@example.com`);
    const uid = await p.evaluate(() => Community.userId);
    const direct = await p.evaluate(async uid => (await supabase.createClient().storage.from('media').upload(uid + '/feed/direct.jpg', new Blob(['x']))).error, uid);
    ok(direct && /row-level security/.test(direct.message || direct), `${label}: direct storage upload refused`);
    const file = await pngFile();
    const path = await p.evaluate(async f => Community.upload(f, 'feed'), file);
    ok(new RegExp(`^${uid}/feed/[0-9a-f-]{36}\\.jpg$`).test(path), `${label}: upload through the gateway returns a path in the member's folder: ${path}`);
    ok(await p.evaluate(path => /^data:image\/jpeg/.test(Community.mediaUrl(path)), path), `${label}: own new upload is signed for its owner`);
    ok(!(await canSignDirect(path)), `${label}: owners can't sign their own files directly with Storage`);
    const bad = await p.evaluate(async () => { try { await Community.upload(new File(['<svg/>'], 'x.svg', { type: 'image/svg+xml' }), 'feed'); return 'accepted'; } catch (e) { return e.message; } });
    ok(bad !== 'accepted', `${label}: non-image refused in the browser: ${bad}`);
    const gw = await p.evaluate(async () => { const r = await supabase.createClient().functions.invoke('media-upload', { body: new Blob(['<svg/>']), headers: { 'X-JACB-Folder': 'feed' } });
      return r.error ? { status: r.error.context.status, msg: (await r.error.context.json()).error } : null; });
    ok(gw && gw.status === 415, `${label}: non-image refused by the gateway too: ${JSON.stringify(gw)}`);
    const wrongFolder = await p.evaluate(async f => { try { await Community.upload(f, '../other'); return 'accepted'; } catch (e) { return e.message; } }, await pngFile());
    ok(wrongFolder === 'Unknown upload folder.', `${label}: gateway's reason shown to the member: ${wrongFolder}`);

    // Unposted upload: private until it's used in a visible post.
    await signOut();
    ok(!(await canSign(path)), `${label}: visitors can't sign an unposted upload`);
    await p.evaluate(async e => { await Community.signIn(e, 'longenough1'); }, `member-${label}@example.com`); await p.waitForTimeout(1200);
    const created = await p.evaluate(async f => { const r = await Community.createPost({ files: [f], caption: 'gateway test' }); return r && r.id; }, await pngFile());
    ok(!!created, `${label}: post with a photo created through the gateway`);
    const postPath = await p.evaluate(id => JSON.parse(localStorage.getItem('fsr:demo:db')).feed_posts.find(x => x.id === id).images[0], created);
    await signOut();
    ok(await canSign(postPath), `${label}: a posted photo can be signed by visitors`);
    const imgs = await feedImgs();
    ok(imgs.length > 0 && imgs.every(s => /^data:image\//.test(s)), `${label}: posted photo shown to visitors`);

    ok(!(await p.evaluate(() => window.__demoPublicUrlCalls || 0)), `${label}: no public URLs requested anywhere`);
    ok(!csp.length, `${label}: no Content Security Policy violations ` + csp.join(' | '));
    ok(!errs.length, `${label}: no page errors ` + errs.join(' | '));
    await ctx.close();
  }
  await b.close();
  console.log(fails.length ? `${fails.length} FAILED` : 'ALL PASSED');
  process.exit(fails.length ? 1 : 0);
})();
