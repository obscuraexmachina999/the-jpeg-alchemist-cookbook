const { chromium } = require('playwright');
const S = (process.env.SHOTS || require('os').tmpdir()) + '/';
const fails = []; const ok = (c, m) => { if (!c) fails.push(m); console.log((c ? 'PASS ' : 'FAIL ') + m); };
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await ctx.route('**/config.js', r => r.fulfill({ contentType: 'application/javascript', body: 'window.CB_CONFIG = { supabaseUrl: "", supabaseAnonKey: "", siteUrl: "", demo: true };' }));
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  const go = async h => { await p.evaluate(h => { location.hash = h; }, h); await p.waitForTimeout(600); };
  await p.goto((process.env.BASE || 'http://localhost:8765/')); await p.waitForTimeout(800);
  // signed out: buttons visible but disabled
  await go('#forum'); await p.click('text=Older X-T1 recipes'); await p.waitForTimeout(600);
  ok(await p.locator('.thumbs-up').count() === 3, 'thread + 2 replies have thumbs up: ' + await p.locator('.thumbs-up').count());
  ok(await p.locator('.thumbs-up[disabled]').count() === 3, 'disabled when signed out');
  // sign up
  await p.click('#accountBtn'); await p.waitForTimeout(400);
  await p.click('[data-auth-tab=signup]');
  await p.fill('#signUpForm [name=username]', 'thumb_tester'); await p.fill('#signUpForm [name=email]', 't@example.com');
  await p.fill('#signUpForm [name=password]', 'longenough1');
  await p.check('#signUpForm [name=age]'); await p.check('#signUpForm [name=terms]');
  await p.click('#signUpForm button[type=submit]'); await p.waitForTimeout(1200);
  // forum thread + reply
  await go('#forum'); await p.click('text=Older X-T1 recipes'); await p.waitForTimeout(600);
  const tb = p.locator('[data-thread] .thumbs-up');
  await tb.click(); await p.waitForTimeout(300);
  ok(await tb.getAttribute('aria-pressed') === 'true' && (await tb.textContent()).includes('1'), 'thread thumbs up: ' + await tb.textContent());
  const rb = p.locator('[data-reply] .thumbs-up').first();
  await rb.click(); await p.waitForTimeout(300);
  ok((await rb.textContent()).includes('1'), 'reply thumbs up');
  await p.screenshot({ path: S + 'thumbs-thread.png' });
  // persists after reload
  await p.reload(); await p.waitForTimeout(1200);
  await go('#forum'); 
  ok((await p.textContent('#viewForum')).includes('📸 1'), 'thread list shows thumbs count');
  await p.click('text=Older X-T1 recipes'); await p.waitForTimeout(600);
  ok(await p.locator('[data-thread] .thumbs-up').getAttribute('aria-pressed') === 'true', 'thread thumbs up remembered');
  // take back
  await p.locator('[data-thread] .thumbs-up').click(); await p.waitForTimeout(300);
  ok((await p.locator('[data-thread] .thumbs-up').textContent()).includes('0') && await p.locator('[data-thread] .thumbs-up').getAttribute('aria-pressed') === 'false', 'take back thumbs up');
  // feed post + comment
  await go('#feed');
  const lk = p.locator('.post').first().locator('[data-cb-like]');
  const before = Number(await lk.locator('span').textContent());
  ok((await lk.textContent()).includes('📸'), 'feed post shows thumbs up');
  await lk.click(); await p.waitForTimeout(300);
  ok(Number(await lk.locator('span').textContent()) === before + 1, 'feed post thumbs up counts');
  await p.locator('.post').first().locator('[data-cb-comments]').click(); await p.waitForTimeout(500);
  await p.locator('.post').first().locator('.comment-form input').fill('Lovely light');
  await p.locator('.post').first().locator('.comment-form button').click(); await p.waitForTimeout(600);
  const cb = p.locator('.post').first().locator('.comment .thumbs-up').first();
  await cb.click(); await p.waitForTimeout(300);
  ok((await cb.textContent()).includes('1'), 'comment thumbs up');
  await p.screenshot({ path: S + 'thumbs-feed.png' });
  // shared recipe
  await go('#u/grain_and_glow'); await p.click('[data-ptab=recipes]'); await p.waitForTimeout(400);
  await p.click('.mini-recipe'); await p.waitForTimeout(500);
  const sb = p.locator('#detail .thumbs-up');
  await sb.click(); await p.waitForTimeout(300);
  ok((await sb.textContent()).includes('1'), 'shared recipe thumbs up');
  await p.screenshot({ path: S + 'thumbs-recipe.png' });
  await p.click('#detail [data-close]'); await p.waitForTimeout(300);
  await p.click('.mini-recipe'); await p.waitForTimeout(500);
  ok((await p.locator('#detail .thumbs-up').textContent()).includes('1') && await p.locator('#detail .thumbs-up').getAttribute('aria-pressed') === 'true', 'recipe thumbs up kept on reopen');
  ok(!errs.length, 'no page errors ' + errs.join('|'));
  await b.close();
  console.log(fails.length ? `${fails.length} FAILED` : 'ALL PASSED');
})();
