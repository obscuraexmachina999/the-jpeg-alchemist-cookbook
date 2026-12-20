const { chromium } = require('playwright');
const S = (process.env.SHOTS || require('os').tmpdir()) + '/';
const fails = []; const ok = (c, m) => { if (!c) fails.push(m); console.log((c ? 'PASS ' : 'FAIL ') + m); };
(async () => {
  const b = await chromium.launch();
  for (const mobile of [false, true]) {
    const ctx = await b.newContext(mobile ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } : { viewport: { width: 1280, height: 900 } });
    await ctx.route('**/config.js', r => r.fulfill({ contentType: 'application/javascript', body: 'window.CB_CONFIG = { supabaseUrl: "", supabaseAnonKey: "", siteUrl: "", demo: false };' }));
    const p = await ctx.newPage();
    const errs = []; p.on('pageerror', e => errs.push(e.message));
    // an old-style lens list from before the change
    await p.addInitScript(() => { if (!localStorage.getItem('fsr:lenses')) localStorage.setItem('fsr:lenses', JSON.stringify([{ id: 'old1', name: 'XF 35mm f/1.4 R', note: 'old favourite' }])); });
    await p.goto((process.env.BASE || 'http://localhost:8765/')); await p.waitForTimeout(600);
    const tab = p.locator('[data-view=gear]');
    ok((await tab.textContent()).includes('My gear'), 'tab is named My gear');
    if (mobile) await tab.scrollIntoViewIfNeeded();
    await tab.click(); await p.waitForTimeout(300);
    ok(await p.isVisible('#viewGear'), 'gear view opens');
    ok((await p.textContent('#lensList')).includes('XF 35mm f/1.4 R'), 'existing lens carried over');
    ok((await p.textContent('#bodyList')).includes('No cameras yet'), 'empty camera list message');
    await p.selectOption('#bodyInput', 'X-T4'); await p.fill('#bodyNote', 'main body'); await p.click('#bodyForm button');
    await p.selectOption('#bodyInput', 'X-T1'); await p.click('#bodyForm button');
    await p.selectOption('#bodyInput', 'X-T4'); await p.click('#bodyForm button');
    const bt = await p.textContent('#bodyList');
    ok(bt.includes('X-T4') && bt.includes('X-T1') && bt.includes('X-Trans IV · X-Processor 4') && bt.includes('main body'), 'cameras added with sensor info');
    ok(await p.locator('#bodyList li').count() === 2, 'duplicate camera not added');
    ok(await p.locator('#bodyList .pill').count() === 1 && (await p.locator('#bodyList li').first().textContent()).includes('X-T4'), 'first camera marked Main');
    ok(await p.locator('#lensList li').count() === 1, 'cameras not listed as lenses');
    await p.fill('#lensInput', 'XF 23mm f/2 R WR'); await p.click('#lensForm button');
    ok(await p.locator('#lensList li').count() === 2, 'lens added');
    ok(await p.textContent('#lensCount') === '4', 'tab badge counts all gear');
    // make X-T1 main
    await p.click('[data-body-main]'); await p.waitForTimeout(200);
    ok((await p.locator('#bodyList li').first().textContent()).includes('X-T1'), 'make main moves X-T1 to top');
    await p.screenshot({ path: S + `gear-${mobile ? 'm' : 'd'}.png`, fullPage: true });
    // filter shows your cameras first
    const groups = await p.$$eval('#filterBody optgroup', g => g.map(x => x.label));
    ok(groups[0] === 'Your cameras', 'recipe camera filter lists your cameras first');
    // recipes link for X-T1
    await p.click('#bodyList [data-body-recipes]'); await p.waitForTimeout(300);
    ok(await p.isVisible('#viewRecipes') && await p.inputValue('#filterBody') === 'X-T1', 'camera recipes link filters by body: ' + await p.textContent('#count'));
    // editor default
    await p.evaluate(() => { location.hash = 'gear'; }); await p.waitForTimeout(300);
    ok(await p.isVisible('#viewGear'), '#gear link opens the tab');
    const newBtn = await p.$('#newRecipeBtn');
    if (newBtn) {
      await p.evaluate(() => CookBook.showView('recipes'));
      await newBtn.click(); await p.waitForTimeout(400);
      ok(await p.inputValue('#editorForm [name=body]') === 'X-T1' && await p.inputValue('#editorForm [name=sensor]') === 'X-Trans II', 'new recipe starts on your main camera: ' + await p.inputValue('#editorForm [name=sensor]'));
      const chips = await p.$$eval('.lens-pick .lchip span', x => x.map(e => e.textContent));
      ok(chips.length === 2 && !chips.includes('X-T1'), 'lens picker shows only lenses: ' + chips);
    } else ok(false, 'new recipe button not found');
    // copy list + persistence
    const store = await p.evaluate(() => JSON.parse(localStorage.getItem('fsr:v2:guest:fsr:lenses')));
    ok(store.filter(x => x.kind === 'body').length === 2, 'cameras stored with kind body');
    const over = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth);
    ok(!over, 'no horizontal overflow');
    ok(!errs.length, 'no page errors ' + errs.join('|'));
    await ctx.close();
  }
  await b.close();
  console.log(fails.length ? `${fails.length} FAILED` : 'ALL PASSED');
})();
