const { chromium } = require('playwright');
const S = (process.env.SHOTS || require('os').tmpdir()) + '/';
const BASE = process.env.BASE || (process.env.BASE || 'http://localhost:8765/');
const zlib = require('zlib');
// a small valid PNG for uploads
function png(w, h, rgb) {
  const crc = b => { let c, t = []; for (let n = 0; n < 256; n++) { c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } let x = -1; for (const v of b) x = t[(x ^ v) & 255] ^ (x >>> 8); return (x ^ -1) >>> 0; };
  const chunk = (type, data) => { const l = Buffer.alloc(4); l.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  const raw = Buffer.alloc((w * 3 + 1) * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = y * (w * 3 + 1) + 1 + x * 3; raw[o] = rgb[0] + x % 40; raw[o + 1] = rgb[1] + y % 40; raw[o + 2] = rgb[2]; }
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
const fails = []; const ok = (c, m) => { if (!c) fails.push(m); console.log((c ? 'PASS ' : 'FAIL ') + m); };

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
  await ctx.route('**/config.js', r => r.fulfill({ contentType: 'application/javascript', body: 'window.CB_CONFIG = { supabaseUrl: "", supabaseAnonKey: "", siteUrl: "", demo: true };' }));
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  p.on('dialog', d => d.accept(d.type() === 'prompt' ? 'spam account' : undefined));
  const go = async h => { await p.evaluate(h => { location.hash = h; }, h); await p.waitForTimeout(500); };

  await p.goto(BASE); await p.waitForTimeout(800);
  ok(await p.isVisible('[data-view=feed]') && await p.isVisible('#accountBtn'), 'community tabs and sign-in button shown');
  ok(await p.isVisible('#demoBanner'), 'demo banner shown');
  ok((await p.textContent('#stats')).includes('shared by members'), 'stats count member recipes: ' + await p.textContent('#stats'));

  await p.click('[data-view=feed]'); await p.waitForTimeout(600);
  ok(await p.locator('.post').count() === 3, 'feed shows 3 seeded posts');
  ok(await p.isVisible('.signin-nudge'), 'signed-out feed nudges to sign in');
  await p.screenshot({ path: S + 'feed-out.png' });

  await p.click('[data-view=forum]'); await p.waitForTimeout(600);
  ok(await p.locator('.cat-list li').count() === 7, 'forum shows 7 categories');
  await p.click('text=Fog over the river flats'); await p.waitForTimeout(600);
  ok(await p.isVisible('.place-card'), 'places thread shows place card');
  await p.screenshot({ path: S + 'thread.png' });

  await go('#u/grain_and_glow');
  ok(await p.locator('.link-tree a').count() === 3, 'profile link tree has 3 links');
  ok(await p.getAttribute('.profile', 'data-theme') === 'velvia', 'profile theme applied');
  await p.screenshot({ path: S + 'profile.png' });
  await p.click('[data-ptab=recipes]'); await p.waitForTimeout(400);
  await p.click('.mini-recipe'); await p.waitForTimeout(400);
  ok((await p.textContent('.detail-sub')).includes('Shared by'), 'shared recipe opens with credit');
  ok(!(await p.$('.compat-note')), 'no compat note on X-T5 recipe');
  await p.screenshot({ path: S + 'shared-recipe.png' });
  await p.click('#detail [data-close]');

  // Sign up
  await p.click('#accountBtn'); await p.waitForTimeout(400);
  await p.click('[data-auth-tab=signup]');
  await p.fill('#signUpForm [name=username]', 'grain_and_glow'); await p.fill('#signUpForm [name=email]', 'x@example.com');
  await p.waitForTimeout(400);
  ok((await p.textContent('#usernameNote')).includes('taken'), 'taken username flagged');
  await p.fill('#signUpForm [name=username]', 'tester_one');
  await p.fill('#signUpForm [name=password]', 'longenough1');
  await p.check('#signUpForm [name=age]'); await p.check('#signUpForm [name=terms]');
  await p.screenshot({ path: S + 'signup.png' });
  await p.click('#signUpForm button[type=submit]'); await p.waitForTimeout(1200);
  ok(location => true, '');
  ok((await p.evaluate(() => location.hash)) === '#u/tester_one', 'after sign-up lands on own profile: ' + await p.evaluate(() => location.hash));
  ok((await p.textContent('#accountBtn')).includes('tester_one'), 'header shows username');
  ok(await p.isHidden('#termsBar'), 'no terms bar for fresh sign-up');

  // Edit profile
  await go('#account');
  ok(await p.isVisible('#reportList'), 'first account is admin (moderation panel)');
  await p.fill('#profileForm [name=display_name]', 'Tess Tester');
  await p.fill('#profileForm [name=bio]', 'I shoot fog.\nSee https://example.com and say hi to @jun_streets');
  await p.selectOption('#profileForm [name=camera]', 'X-T5');
  await p.click('.theme-swatch[data-theme=darkroom]');
  await p.click('#profileForm button[type=submit]'); await p.waitForTimeout(600);
  await p.setInputFiles('#profileForm [name=avatar]', { name: 'a.png', mimeType: 'image/png', buffer: png(200, 200, [180, 60, 60]) });
  await p.waitForTimeout(1200);
  ok(await p.$('.avatar-edit img.avatar') !== null, 'avatar uploaded');
  for (const [l, u] of [['Portfolio', 'https://example.com/a'], ['Shop', 'https://example.com/b']]) {
    await p.fill('#linkForm [name=label]', l); await p.fill('#linkForm [name=url]', u); await p.click('#linkForm button'); await p.waitForTimeout(400);
  }
  ok(await p.locator('#linkEditor li[data-id]').count() === 2, 'two links added');
  await p.click('#linkEditor li:nth-child(2) [data-link-move="-1"]'); await p.waitForTimeout(500);
  ok((await p.textContent('#linkEditor li:first-child b')) === 'Shop', 'link reordered');
  await p.screenshot({ path: S + 'account.png', fullPage: true });

  await go('#u/tester_one');
  ok(await p.getAttribute('.profile', 'data-theme') === 'darkroom', 'own theme saved');
  ok(await p.$('.bio a[href="#u/jun_streets"]') !== null && await p.$('.bio a[href="https://example.com"]') !== null, 'bio links mentions and URLs');
  await p.screenshot({ path: S + 'my-profile.png' });

  // Feed post, like, comment
  await go('#feed');
  await p.setInputFiles('#composer [name=files]', [{ name: 'a.png', mimeType: 'image/png', buffer: png(600, 400, [40, 90, 160]) }, { name: 'b.png', mimeType: 'image/png', buffer: png(600, 400, [160, 120, 40]) }]);
  await p.fill('#composer [name=caption]', 'Test post with two photos');
  await p.selectOption('#composer [name=recipe]', 'kodak-gold-200');
  await p.click('#composer button[type=submit]'); await p.waitForTimeout(1500);
  ok(await p.locator('.post').count() === 4, 'new post appears');
  ok((await p.textContent('.post:first-child .caption')).includes('Test post'), 'newest first');
  const like = p.locator('.post:nth-child(2) [data-cb-like]');
  const before = Number(await like.locator('span').textContent());
  await like.click(); await p.waitForTimeout(400);
  ok(Number(await like.locator('span').textContent()) === before + 1, 'like increments');
  await p.click('.post:first-child [data-cb-comments]'); await p.waitForTimeout(400);
  await p.fill('.post:first-child .comment-form input', 'Nice light'); await p.click('.post:first-child .comment-form button'); await p.waitForTimeout(500);
  ok(await p.locator('.post:first-child .comment').count() === 1, 'comment added');
  await p.click('.post:first-child [data-cb-zoom="1"]'); await p.waitForTimeout(300);
  ok(await p.isVisible('#lightbox'), 'lightbox opens');
  await p.screenshot({ path: S + 'lightbox.png' });
  await p.keyboard.press('Escape');
  await p.screenshot({ path: S + 'feed-in.png' });
  await p.click('.post:first-child .recipe-tag button'); await p.waitForTimeout(400);
  ok((await p.textContent('#detail h2')).includes('Kodak Gold 200'), 'recipe tag opens recipe');
  await p.click('#detail [data-close]');

  // Forum: new place thread, reply, pin
  await go('#forum/places');
  await p.click('#newThreadBtn');
  await p.fill('.thread-form [name=title]', 'Harbour at blue hour');
  await p.fill('.thread-form [name=place_name]', 'North jetty');
  await p.fill('.thread-form [name=place_region]', 'Coast');
  await p.fill('.thread-form [name=place_best_time]', 'Winter evenings');
  await p.fill('.thread-form [name=place_map_url]', 'https://example.com/map');
  await p.fill('.thread-form [name=body]', 'Park by the lighthouse.');
  await p.click('.thread-form button[type=submit]'); await p.waitForTimeout(900);
  ok(/^#t\//.test(await p.evaluate(() => location.hash)) && await p.isVisible('.place-card'), 'new place thread opens');
  await p.fill('#replyForm textarea', 'Adding: tide matters.'); await p.click('#replyForm button'); await p.waitForTimeout(800);
  ok(await p.locator('[data-reply]').count() === 1, 'reply posted');
  await p.click('[data-cb-mod$=":pin"]'); await p.waitForTimeout(700);
  ok((await p.textContent('.t-flags')).includes('Pinned'), 'admin pin works');
  await p.click('[data-cb-editreply]'); await p.fill('[data-reply] textarea', 'Edited: tide matters a lot.'); await p.click('[data-reply] button[type=submit]'); await p.waitForTimeout(700);
  ok((await p.textContent('[data-reply] .msg-body')).includes('Edited') && (await p.textContent('[data-reply] .byline')).includes('edited'), 'reply edit marks edited');

  // Share a draft
  await p.evaluate(() => { const d = { id: 'd-test1', name: 'My Test Look', filmSimulation: 'Classic Chrome', cameras: ['X-T5'], highlight: -1, updatedAt: Date.now() };
    CookBook.setLocal({ drafts: [d, ...CookBook.state.drafts] }); CookBook.openDetail('d-test1'); });
  await p.waitForTimeout(400);
  await p.click('[data-cb-share]'); await p.waitForTimeout(1200);
  ok((await p.evaluate(() => location.hash)).startsWith('#c-') && (await p.textContent('.detail-sub')).includes('Shared by'), 'draft shared to community');
  await p.click('#detail [data-close]');

  // Sync pushed?
  await p.evaluate(() => CookBook.state.favs.size || document.querySelector('[data-fav]').click());
  await p.waitForTimeout(2200);
  const synced = await p.evaluate(() => { const db = JSON.parse(localStorage.getItem('fsr:demo:db')); const me = db.profiles.find(x => x.username === 'tester_one'); return db.user_data.find(u => u.user_id === me.id); });
  ok(synced && synced.drafts.some(d => d.id === 'd-test1') && synced.favourites.length >= 1, 'drafts and favourites synced to account');

  // Report and moderation
  await go('#feed');
  await p.click('.post:nth-child(2) [data-cb-report]'); await p.waitForTimeout(300);
  await p.selectOption('#reportForm [name=reason]', 'spam'); await p.fill('#reportForm [name=details]', 'looks like an ad');
  await p.click('#reportForm button[type=submit]:not([value=cancel])'); await p.waitForTimeout(500);
  await go('#account'); await p.waitForTimeout(500);
  ok((await p.textContent('#reportList')).includes('spam'), 'report shows in moderation panel');
  await p.click('#reportList [data-cb-mod^="post:"]'); await p.waitForTimeout(600);
  await p.click('#reportList [data-cb-mod^="report:"]'); await p.waitForTimeout(600);
  ok((await p.textContent('#reportList')).includes('No open reports'), 'report resolved');

  // Terms re-acceptance
  await p.evaluate(() => { const db = JSON.parse(localStorage.getItem('fsr:demo:db')); db.profiles.find(x => x.username === 'tester_one').terms_version = '2025-01-01'; localStorage.setItem('fsr:demo:db', JSON.stringify(db)); });
  await p.reload(); await p.waitForTimeout(1200);
  ok(await p.isVisible('#termsBar'), 'terms bar for outdated acceptance');
  await p.screenshot({ path: S + 'terms-bar.png' });
  await p.click('#acceptTermsBtn'); await p.waitForTimeout(500);
  ok(await p.isHidden('#termsBar'), 'terms bar hides after accept');

  // Legal and footer
  await p.click('.legal-links a[href="#legal/privacy"]'); await p.waitForTimeout(400);
  ok((await p.textContent('#legalDoc h1')) === 'Privacy Policy', 'legal page renders');
  await p.screenshot({ path: S + 'legal.png' });

  // Hidden post visible to admin only
  await go('#account');
  await p.click('#signOutBtn'); await p.waitForTimeout(700);
  await go('#feed');
  ok(await p.locator('.post').count() === 3, 'hidden post not shown when signed out');

  // Sign back in, then delete account
  await go('#account');
  await p.fill('#signInForm [name=email]', 'x@example.com'); await p.fill('#signInForm [name=password]', 'longenough1');
  await p.click('#signInForm button[type=submit]'); await p.waitForTimeout(1200);
  ok((await p.textContent('#accountBtn')).includes('tester_one'), 'signed back in');
  // Data export: own data only, including likes and 📸
  await go('#account');
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#exportBtn')]);
  const exp = JSON.parse(require('fs').readFileSync(await dl.path(), 'utf8'));
  ok(exp.profile && exp.profile.username === 'tester_one' && exp.account.email === 'x@example.com', 'export has own profile and account');
  ok(['links', 'synced', 'shared_recipes', 'feed_posts', 'feed_comments', 'forum_threads', 'forum_replies', 'likes', 'thumbs_up'].every(k => k in exp), 'export has every section: ' + Object.keys(exp).join(','));
  const raw = JSON.stringify(exp);
  const others = await p.evaluate(me => { const db = JSON.parse(localStorage.getItem('fsr:demo:db'));
    return { ids: db.profiles.filter(x => x.id !== me).map(x => x.id), emails: db.users.filter(x => x.id !== me).map(x => x.email) }; }, exp.profile.id);
  ok(others.ids.length > 0 && others.ids.every(id => !raw.includes(id)) && others.emails.every(e => !raw.includes(e)), 'export holds no other member\'s IDs or email addresses');
  await p.click('details.danger summary');
  await p.fill('#deleteForm [name=confirm]', 'tester_one'); await p.click('#deleteForm button'); await p.waitForTimeout(1200);
  const left = await p.evaluate(() => { const db = JSON.parse(localStorage.getItem('fsr:demo:db')); return { u: db.profiles.some(x => x.username === 'tester_one'), t: db.forum_threads.filter(t => t.title === 'Harbour at blue hour').map(t => t.author_id) }; });
  ok(!left.u && left.t.length === 1 && left.t[0] === null, 'account deleted, forum thread kept as Deleted account');
  ok((await p.textContent('#accountBtn')).includes('Sign in'), 'signed out after deletion');

  // Mobile
  const m = await b.newContext({ viewport: { width: 375, height: 760 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await m.route('**/config.js', r => r.fulfill({ contentType: 'application/javascript', body: 'window.CB_CONFIG = { demo: true };' }));
  const mp = await m.newPage(); mp.on('pageerror', e => errs.push('mobile: ' + e.message));
  for (const [h, name] of [['', 'm-home'], ['#feed', 'm-feed'], ['#forum', 'm-forum'], ['#u/grain_and_glow', 'm-profile'], ['#account', 'm-account'], ['#legal/terms', 'm-legal']]) {
    await mp.goto(BASE + h); await mp.waitForTimeout(900);
    const over = await mp.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    ok(over <= 0, `${name}: no horizontal overflow (${over})`);
    await mp.screenshot({ path: S + name + '.png' });
  }
  console.log('errors:', errs);
  console.log(fails.length ? `\n${fails.length} FAILED` : '\nALL PASSED');
  await b.close();
})();
