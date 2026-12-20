const { chromium } = require('playwright');
const S = (process.env.SHOTS || require('os').tmpdir()) + '/';
const fails = []; const ok = (c, m) => { if (!c) fails.push(m); console.log((c ? 'PASS ' : 'FAIL ') + m); };
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await ctx.route('**/config.js', r => r.fulfill({ contentType: 'application/javascript', body: 'window.CB_CONFIG = { supabaseUrl: "", supabaseAnonKey: "", siteUrl: "", demo: true };' }));
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto((process.env.BASE || 'http://localhost:8765/')); await p.waitForTimeout(800);
  const signup = async name => {
    await p.click('#accountBtn'); await p.waitForTimeout(400);
    await p.click('[data-auth-tab=signup]');
    await p.fill('#signUpForm [name=username]', name); await p.fill('#signUpForm [name=email]', name + '@example.com');
    await p.fill('#signUpForm [name=password]', 'longenough1');
    await p.check('#signUpForm [name=age]'); await p.check('#signUpForm [name=terms]');
    await p.click('#signUpForm button[type=submit]'); await p.waitForTimeout(1200);
  };
  const editorCheck = async (want, label) => {
    await p.click('#newRecipeBtn'); await p.waitForTimeout(400);
    ok(await p.isVisible('#copyCodeBtn') === want, `${label}: Copy as code ${want ? 'shown' : 'hidden'}`);
    ok((await p.textContent('#editor .hint')).includes('Share with the community') && !(await p.textContent('#editor .hint')).includes('recipes.js'), `${label}: new hint text`);
    ok(await p.isVisible('#editorForm [type=submit]'), `${label}: Save draft still shown`);
    await p.click('#editor [data-close]'); await p.waitForTimeout(200);
  };
  await editorCheck(false, 'signed out');
  await signup('first_admin');   // the first demo account is the admin
  await editorCheck(true, 'admin');
  await p.click('#newRecipeBtn'); await p.waitForTimeout(300); await p.screenshot({ path: S + 'editor-admin.png' }); await p.click('#editor [data-close]');
  await p.evaluate(async () => { await Community.signOut(); }); await p.waitForTimeout(600);
  await editorCheck(false, 'after sign out');
  await signup('regular_member');
  await editorCheck(false, 'regular member');
  ok(!errs.length, 'no errors ' + errs.join('|'));
  await b.close(); console.log(fails.length ? `${fails.length} FAILED` : 'ALL PASSED');
})();
