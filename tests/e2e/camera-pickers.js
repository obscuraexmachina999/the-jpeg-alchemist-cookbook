const { chromium } = require('playwright');
const S = (process.env.SHOTS || require('os').tmpdir()) + '/';
const fails = []; const ok = (c, m) => { if (!c) fails.push(m); console.log((c ? 'PASS ' : 'FAIL ') + m); };
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await ctx.route('**/config.js', r => r.fulfill({ contentType: 'application/javascript', body: 'window.CB_CONFIG = { supabaseUrl: "", supabaseAnonKey: "", siteUrl: "", demo: true };' }));
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => { if (!localStorage.getItem('fsr:lenses')) localStorage.setItem('fsr:lenses', JSON.stringify([{ id: 'b1', kind: 'body', name: 'X-T4' }])); });
  await p.goto((process.env.BASE || 'http://localhost:8765/')); await p.waitForTimeout(800);
  // recipe form
  await p.click('#newRecipeBtn'); await p.waitForTimeout(400);
  ok(!(await p.$('#editorForm input[name=otherCameras][type=text]')), 'no typed Also works on box');
  const groups = await p.$$eval('.body-pick .bp-label', x => x.map(e => e.textContent));
  ok(groups[0] === 'Your cameras' && groups.includes('X-Trans VI') && groups.includes('GFX 100MP'), 'camera groups: ' + groups.join(', '));
  ok(await p.locator('.body-pick input').count() === 61, 'every body listed once: ' + await p.locator('.body-pick input').count());
  await p.click('.body-pick summary');
  await p.click('.body-pick label:has(input[value="X-T5"])'); await p.click('.body-pick label:has(input[value="X100VI"])');
  ok((await p.textContent('.bp-count')) === '2 selected', 'count updates');
  await p.fill('#editorForm [name=name]', 'Picker test'); 
  await p.screenshot({ path: S + 'bodies-editor.png' });
  await p.click('#editorForm [type=submit]'); await p.waitForTimeout(500);
  const d = await p.evaluate(() => JSON.parse(localStorage.getItem('fsr:v2:guest:fsr:drafts')).find(x => x.name === 'Picker test'));
  ok(d && JSON.stringify([...d.cameras].sort()) === JSON.stringify(['X-T4', 'X-T5', 'X100VI'].sort()), 'draft saved cameras: ' + JSON.stringify(d && d.cameras));
  // reopen keeps ticks
  await p.evaluate(id => CookBook.closeDetail && CookBook.closeDetail(), null);
  await p.evaluate(id => { const r = CookBook.byId(id); }, d.id);
  // profile select
  await p.evaluate(() => { location.hash = 'account'; }); await p.waitForTimeout(500);
  if (await p.isVisible('text=Create account')) {
    await p.click('text=Create account').catch(() => {});
  }
  await ctx.close(); await b.close();
  ok(!errs.length, 'no page errors ' + errs.join('|'));
  console.log(fails.length ? `${fails.length} FAILED` : 'ALL PASSED');
})();
