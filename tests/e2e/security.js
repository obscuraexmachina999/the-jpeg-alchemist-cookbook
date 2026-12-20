// Regression tests for the pre-production security fixes, run in demo mode.
// Plants hostile data straight into the demo database (as if it had got past
// the server rules) and checks the site doesn't load it, run it or crash.
const { chromium } = require('playwright');
const S = (process.env.SHOTS || require('os').tmpdir()) + '/';
const BASE = process.env.BASE || 'http://localhost:8765/';
const fails = []; const ok = (c, m) => { if (!c) fails.push(m); console.log((c ? 'PASS ' : 'FAIL ') + m); };
const EXT = 'https://tracker.example/pixel.gif';

(async () => {
  const b = await chromium.launch();
  for (const mobile of [false, true]) {
    const label = mobile ? 'phone' : 'desktop';
    const ctx = await b.newContext(mobile ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } : { viewport: { width: 1280, height: 900 } });
    await ctx.route('**/config.js', r => r.fulfill({ contentType: 'application/javascript', body: 'window.CB_CONFIG = { supabaseUrl: "", supabaseAnonKey: "", siteUrl: "", demo: true };' }));
    const outside = [];
    await ctx.route('https://tracker.example/**', r => { outside.push(r.request().url()); r.fulfill({ status: 204 }); });
    const p = await ctx.newPage();
    const errs = []; p.on('pageerror', e => errs.push(e.message));
    p.on('dialog', d => { errs.push('dialog: ' + d.message()); d.dismiss(); });
    await p.goto(BASE); await p.waitForTimeout(800);

    // Plant hostile data in the demo database.
    const recipeId = await p.evaluate(EXT => {
      const db = JSON.parse(localStorage.getItem('fsr:demo:db'));
      const ana = db.profiles.find(x => x.username === 'grain_and_glow');
      ana.avatar_path = EXT; ana.banner_path = 'javascript:alert(1)';
      db.feed_posts.unshift({ id: crypto.randomUUID(), author_id: ana.id, caption: 'hostile', images: [EXT, '../../etc/x.jpg'], recipe_ref: null,
        recipe_name: null, like_count: 0, comment_count: 0, is_hidden: false, created_at: new Date().toISOString(), edited_at: null });
      const id = crypto.randomUUID();
      db.shared_recipes.unshift({ id, author_id: ana.id, source_id: 'hostile', name: 'Hostile Recipe', film_simulation: 'Provia', photos: [],
        is_hidden: false, thumbs_count: 0, created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
        recipe: { name: 'Hostile Recipe', filmSimulation: 'Provia', origin: 'adapted', credit: 'Someone',
          creditUrl: 'javascript:window.__pwned=1', image: EXT, photos: [EXT],
          ratings: [['Everyday', 4], ['Street', '" onmouseover="window.__pwned=2'], ['Night', -3], ['Portrait', 99]],
          lighting: 'Golden hour', story: [{ t: 'ul', items: 'not a list' }, { t: 'p', x: '<img src=x onerror=window.__pwned=3>' }],
          compare: 'not an object', howto: { intro: 'ok', points: 'nope' }, cameras: 'X-T5', highlight: 'loud', onload: 'x' } });
      localStorage.setItem('fsr:demo:db', JSON.stringify(db));
      // A local draft isn't cleaned like shared recipes, so it tests the recipe page itself.
      localStorage.setItem('fsr:v2:guest:fsr:drafts', JSON.stringify([{ id: 'hostile-draft', draft: true, name: 'Hostile Draft', filmSimulation: 'Provia',
        origin: 'adapted', credit: 'Someone', creditUrl: 'javascript:window.__pwned=4', updatedAt: Date.now(),
        ratings: [['Street', '" onmouseover="window.__pwned=5'], ['Night', -3], ['Portrait', 99], 'junk'], lighting: [['Dusk', 3]] }]));
      return id;
    }, EXT);
    await p.reload(); await p.waitForTimeout(1000);

    await p.evaluate(() => { location.hash = 'feed'; }); await p.waitForTimeout(800);
    await p.evaluate(() => { location.hash = 'u/grain_and_glow'; }); await p.waitForTimeout(800);
    await p.evaluate(id => { location.hash = 'c-' + id; }, recipeId); await p.waitForTimeout(800);
    ok(await p.evaluate(() => document.querySelector('#detail').open), `${label}: hostile shared recipe still opens`);
    ok((await p.textContent('#detail')).includes('Hostile Recipe'), `${label}: recipe name shown`);
    ok(await p.locator('a[href^="javascript"], [src^="javascript"]').count() === 0, `${label}: no javascript: links rendered`);
    const credit = await p.$('#detail .detail-sub');
    ok(credit && !(await credit.innerHTML()).includes('<a href="javascript'), `${label}: credit shown without the bad link`);
    const labels = await p.$$eval('#detail .stars', s => s.map(x => x.getAttribute('aria-label')).filter(Boolean));
    ok(labels.every(l => /^[0-5] out of 5$/.test(l)), `${label}: star ratings clamped: ${labels.join(', ')}`);
    ok(labels.includes('4 out of 5'), `${label}: valid rating kept`);
    ok(await p.locator('#detail [onmouseover], #detail img[onerror]').count() === 0, `${label}: no injected event handlers`);
    await p.click('#detail [data-close]').catch(() => {});
    await p.evaluate(() => CookBook.openDetail('hostile-draft')); await p.waitForTimeout(500);
    const dl = await p.$$eval('#detail .stars', s => s.map(x => x.getAttribute('aria-label')).filter(Boolean));
    ok(dl.length >= 3 && dl.every(l => /^[0-5] out of 5$/.test(l)), `${label}: draft star ratings clamped: ${dl.join(', ')}`);
    ok(await p.locator('#detail a[href^="javascript"]').count() === 0 && (await p.textContent('#detail')).includes('Someone'), `${label}: draft credit shown without the bad link`);
    ok(await p.locator('#detail [onmouseover]').count() === 0, `${label}: draft has no injected event handlers`);
    await p.hover('#detail .stars').catch(() => {});
    await p.screenshot({ path: S + `security-recipe-${label}.png` });
    await p.click('#detail [data-close]').catch(() => {});
    ok(outside.length === 0, `${label}: no requests to outside image servers (${outside.length})`);
    ok(!(await p.evaluate(() => window.__pwned)), `${label}: no planted script ran`);
    ok(!errs.length, `${label}: no page errors or dialogs ${errs.join(' | ')}`);
    await ctx.close();
  }

  // Photos lose their EXIF (camera and GPS location) before upload.
  const ctx = await b.newContext();
  await ctx.route('**/config.js', r => r.fulfill({ contentType: 'application/javascript', body: 'window.CB_CONFIG = { demo: true };' }));
  const p = await ctx.newPage();
  await p.goto(BASE); await p.waitForTimeout(500);
  const res = await p.evaluate(async () => {
    const blob = await (await fetch('tests/e2e/fixtures/gps.jpg')).blob();
    const has = async b => { const t = new TextDecoder('latin1').decode(new Uint8Array(await b.arrayBuffer())); return { exif: t.includes('Exif'), make: t.includes('FUJIFILM') }; };
    const before = await has(blob);
    const after = await has(await PhotoStore.compress(blob, 2048, 0.85));
    return { before, after };
  });
  ok(res.before.exif && res.before.make, 'fixture photo has EXIF with camera and GPS data');
  ok(!res.after.exif && !res.after.make, 'resized upload copy has no EXIF data');
  await b.close();
  console.log(fails.length ? `${fails.length} FAILED` : 'ALL PASSED');
  process.exit(fails.length ? 1 : 0);
})();
