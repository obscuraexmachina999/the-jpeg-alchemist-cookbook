/*
 * Demo backend: a pretend Supabase that lives in this browser.
 *
 * Loaded only when config.js has `demo: true`. It copies just enough of the
 * supabase-js API (auth, tables, storage, RPCs) and the security rules in
 * supabase/schema.sql for the community screens to be tried out without an
 * account anywhere. Nothing leaves the browser. The first account you
 * create is an admin, so the moderation tools can be tried too.
 */
(() => {
  "use strict";
  const DB_KEY = "fsr:demo:db", FILES_KEY = "fsr:demo:files", SESSION_KEY = "fsr:demo:session";
  const now = () => new Date().toISOString();
  const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : "xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx".replace(/x/g, () => (Math.random() * 16 | 0).toString(16)));
  const clone = v => JSON.parse(JSON.stringify(v));
  const err = (message, code) => ({ data: null, error: { message, code } });

  // ── Seed images, drawn on request so they take no storage ─────
  const SEED_ART = [["#f2b36b", "#5a3d7a", "#1d2448"], ["#9fc5d9", "#e9e2cf", "#6d7f6a"], ["#d96f4a", "#f1cf7b", "#2a2338"],
    ["#c9d6df", "#7d8b99", "#2e3640"], ["#e8b4b8", "#a3c4bc", "#3d5a6c"], ["#1b2a4a", "#f0a35e", "#0c1222"]];
  const seedCache = {};
  function seedImage(n) {
    if (seedCache[n]) return seedCache[n];
    const [a, b, c] = SEED_ART[n % SEED_ART.length];
    const cv = document.createElement("canvas"); cv.width = 900; cv.height = 600;
    const g = cv.getContext("2d");
    const grad = g.createLinearGradient(0, 0, 0, 600);
    grad.addColorStop(0, a); grad.addColorStop(.55, b); grad.addColorStop(1, c);
    g.fillStyle = grad; g.fillRect(0, 0, 900, 600);
    g.fillStyle = c; g.globalAlpha = .85;
    g.beginPath(); g.moveTo(0, 600);
    for (let x = 0; x <= 900; x += 60) g.lineTo(x, 430 - Math.sin(x / 140 + n) * 50 - (x * n % 70));
    g.lineTo(900, 600); g.fill();
    g.globalAlpha = .9; g.fillStyle = "#fff8e6";
    g.beginPath(); g.arc(200 + n * 110 % 500, 170, 38, 0, 7); g.fill();
    for (let i = 0; i < 9000; i++) { g.globalAlpha = .05; g.fillStyle = i % 2 ? "#000" : "#fff"; g.fillRect(Math.random() * 900, Math.random() * 600, 2, 2); }
    return (seedCache[n] = cv.toDataURL("image/jpeg", .8));
  }

  // ── Data ─────────────────────────────────────────────────────
  function seed() {
    const t = h => new Date(Date.now() - h * 3600e3).toISOString();
    const team = uuid(), ana = uuid(), jun = uuid(), sol = uuid();
    const prof = (id, username, display_name, extra) => ({ id, username, display_name, bio: null, camera: null, location: null,
      avatar_path: null, banner_path: null, theme: "midnight", is_admin: false, is_banned: false, terms_version: null, accepted_terms_at: null, created_at: t(2000), updated_at: t(2000), ...extra });
    const ids = (window.CookBook ? CookBook.all() : []).map(r => r.id);
    const ref = id => ids.includes(id) ? id : null;
    const th = [uuid(), uuid(), uuid(), uuid()];
    const shared = uuid();
    return {
      users: [team, ana, jun, sol].map((id, i) => ({ id, email: `member${i}@example.invalid`, password: uuid(), created_at: t(2000) })),
      profiles: [
        prof(team, "cookbook_team", "CookBook Team", { is_admin: true, bio: "News, updates and a helping hand. Say hi in the forum." }),
        prof(ana, "grain_and_glow", "Ana R.", { camera: "X-T5", location: "Pacific Northwest", theme: "velvia", avatar_path: "seed:4",
          banner_path: "seed:0", bio: "Weekend landscape shooter. I chase fog, low sun and anything that looks like a slide from 1974.\nMost of my looks start from Classic Neg." }),
        prof(jun, "jun_streets", "Jun", { camera: "X100VI", location: "Somewhere with neon", theme: "chrome", avatar_path: "seed:5",
          bio: "Street and night. Black and white on C1, Classic Chrome on C2, always." }),
        prof(sol, "sol_on_film", "Sol", { camera: "X-S20", theme: "astia", bio: "Portraits and family. Learning one recipe at a time." })
      ],
      profile_links: [
        { id: uuid(), user_id: ana, label: "Portfolio", url: "https://example.com/portfolio", position: 0, created_at: t(900) },
        { id: uuid(), user_id: ana, label: "Instagram", url: "https://example.com/instagram", position: 1, created_at: t(900) },
        { id: uuid(), user_id: ana, label: "Prints shop", url: "https://example.com/shop", position: 2, created_at: t(900) },
        { id: uuid(), user_id: jun, label: "Photo blog", url: "https://example.com/blog", position: 0, created_at: t(800) }
      ],
      user_data: [],
      shared_recipes: [{
        id: shared, author_id: ana, source_id: "d-harbour-fog", name: "Harbour Fog", film_simulation: "Classic Neg", photos: ["seed:1"], is_hidden: false,
        created_at: t(300), updated_at: t(300),
        recipe: { name: "Harbour Fog", filmSimulation: "Classic Neg", cameras: ["X-T5"], origin: "original", grainEffect: "Weak", grainSize: "Small",
          colorChromeEffect: "Strong", colorChromeFxBlue: "Weak", whiteBalance: "Auto", wbShiftRed: 1, wbShiftBlue: -3, dynamicRange: "DR400",
          highlight: -1, shadow: -0.5, color: -2, sharpness: -1, clarity: -2, noiseReduction: -4, exposureCompensation: "+1/3 to +2/3 EV", iso: "Auto up to 3200",
          tagline: "Soft, cool and quiet: for grey mornings by the water.", notes: "Overexpose a touch and let the fog glow. Lovely with a vintage lens.",
          tags: ["moody", "soft", "cool"], image: seedImage(1) }
      }],
      feed_posts: [
        { id: uuid(), author_id: ana, caption: "First frost of the year. Shot with Harbour Fog, +2/3 EV. The Clarity −2 does a lot of the work here.", images: ["seed:1", "seed:3"], recipe_ref: `c-${shared}`, recipe_name: "Harbour Fog", like_count: 2, comment_count: 1, is_hidden: false, created_at: t(20), edited_at: null },
        { id: uuid(), author_id: jun, caption: "Rainy night, tram lights. Classic Chrome straight out of camera.", images: ["seed:5"], recipe_ref: ref("classic-chrome-documentary"), recipe_name: "Classic Chrome Documentary", like_count: 1, comment_count: 0, is_hidden: false, created_at: t(50), edited_at: null },
        { id: uuid(), author_id: sol, caption: "Golden hour in the back garden. Still can't believe this is a JPEG.", images: ["seed:2"], recipe_ref: ref("kodak-portra-400"), recipe_name: "Kodak Portra 400", like_count: 3, comment_count: 0, is_hidden: false, created_at: t(90), edited_at: null }
      ],
      feed_likes: [], feed_comments: [],
      forum_categories: [
        ["announcements", "Announcements", "News and updates about the CookBook.", "discussion", true],
        ["recipe-talk", "Recipe talk", "Share tweaks, compare recipes and ask how a look was made.", "discussion", false],
        ["places", "Places to shoot", "Locations with photographic value: where, when the light is best, and what to bring.", "places", false],
        ["critique", "Show & critique", "Post your shots and get friendly, useful feedback.", "discussion", false],
        ["gear", "Gear & lenses", "Bodies, lenses, adapters and everything in the bag.", "discussion", false],
        ["help", "Help & questions", "Stuck on a setting or the app? Ask here.", "discussion", false],
        ["general", "General", "Everything else photographic.", "discussion", false]
      ].map(([id, name, description, kind, admin_only], position) => ({ id, name, description, position, kind, admin_only })),
      forum_threads: [
        { id: th[0], category_id: "announcements", author_id: team, title: "Welcome to the community", body: "This is the place to talk recipes, swap places worth shooting and share what you make.\n\nA few house rules: be kind, credit recipes you adapt, and keep locations of fragile places to yourself. The full Community Guidelines are linked at the bottom of every page.", place_name: null, place_region: null, place_best_time: null, place_map_url: null, reply_count: 0, last_post_at: t(400), is_pinned: true, is_locked: true, is_hidden: false, created_at: t(400), edited_at: null },
        { id: th[1], category_id: "recipe-talk", author_id: jun, title: "Older X-T1 recipes on an X100VI: Grain on or off?", body: "I've been running the Kodak Gold 200 recipe on my X100VI. It was written on an X-T1, so there's no Grain or Color Chrome. Leaving them off matches it, but Grain Weak/Small feels closer to real film to me. What do you all do?", place_name: null, place_region: null, place_best_time: null, place_map_url: null, reply_count: 2, last_post_at: t(6), is_pinned: false, is_locked: false, is_hidden: false, created_at: t(30), edited_at: null },
        { id: th[2], category_id: "places", author_id: ana, title: "Fog over the river flats at sunrise", body: "Park at the public boat launch and walk the levee path north for 10 minutes. In autumn the fog sits low until about an hour after sunrise. Bring a long lens for the herons, and stay on the path: the flats are a bird sanctuary.\n\nRecipes that suit it: Harbour Fog, or Astia Portrait for softer colour.", place_name: "River flats levee path", place_region: "Pacific Northwest", place_best_time: "Sep to Nov, first hour after sunrise", place_map_url: null, reply_count: 0, last_post_at: t(70), is_pinned: false, is_locked: false, is_hidden: false, created_at: t(70), edited_at: null },
        { id: th[3], category_id: "help", author_id: sol, title: "How do I save a recipe to a custom slot?", body: "I've found a recipe I love. What's the quickest way to get it onto my X-S20 so I don't have to change everything each time?", place_name: null, place_region: null, place_best_time: null, place_map_url: null, reply_count: 1, last_post_at: t(12), is_pinned: false, is_locked: false, is_hidden: false, created_at: t(26), edited_at: null }
      ],
      forum_posts: [
        { id: uuid(), thread_id: th[1], author_id: ana, body: "On mine, Grain Weak/Small plus Color Chrome Weak. It's not the original recipe any more, but it's closer to what the original was imitating.", is_hidden: false, created_at: t(20), edited_at: null },
        { id: uuid(), thread_id: th[1], author_id: sol, body: "Off for me. I like the cleaner look on the bigger sensor.", is_hidden: false, created_at: t(6), edited_at: null },
        { id: uuid(), thread_id: th[3], author_id: jun, body: "Menu → Image Quality Setting → Edit/Save Custom Setting → pick C1 to C7 → set each value from the recipe page. Then turn the Q menu or the dial to that slot. The Guide's Getting started page covers it too.", is_hidden: false, created_at: t(12), edited_at: null }
      ],
      reports: [], thumbs: []
    };
  }
  let db;
  try { db = JSON.parse(localStorage.getItem(DB_KEY)); } catch { db = null; }
  if (!db || !db.profiles) db = seed();
  db.thumbs = db.thumbs || [];   // demo data saved before thumbs up existed
  let files = {};
  try { files = JSON.parse(localStorage.getItem(FILES_KEY)) || {}; } catch { files = {}; }
  let warned = false;
  function persist() {
    try { localStorage.setItem(DB_KEY, JSON.stringify(db)); localStorage.setItem(FILES_KEY, JSON.stringify(files)); }
    catch {
      if (!warned && window.CookBook) { warned = true; CookBook.toast("Demo storage is full: new photos only last until you reload."); }
      try { localStorage.setItem(DB_KEY, JSON.stringify(db)); } catch { /* ignore */ }
    }
  }
  persist();

  // ── Session ──────────────────────────────────────────────────
  let session = null;
  try { session = JSON.parse(localStorage.getItem(SESSION_KEY)); } catch { /* none */ }
  if (session && !db.users.some(u => u.id === session.user.id)) session = null;
  const uid = () => session ? session.user.id : null;
  const profile = id => db.profiles.find(p => p.id === id);
  const admin = () => !!(uid() && profile(uid()) && profile(uid()).is_admin);
  const canPost = () => !!(uid() && profile(uid()) && !profile(uid()).is_banned);
  const listeners = [];
  function setSession(s, event) {
    session = s;
    if (s) localStorage.setItem(SESSION_KEY, JSON.stringify(s)); else localStorage.removeItem(SESSION_KEY);
    listeners.forEach(cb => setTimeout(() => cb(event, s)));
  }
  const makeSession = u => ({ access_token: "demo", user: { id: u.id, email: u.email, created_at: u.created_at } });

  // ── Table rules (a small copy of the security rules in schema.sql) ─
  const OWNER = { profiles: "id", profile_links: "user_id", user_data: "user_id", shared_recipes: "author_id", feed_posts: "author_id",
    feed_likes: "user_id", thumbs: "user_id", feed_comments: "author_id", forum_threads: "author_id", forum_posts: "author_id", reports: "reporter_id" };
  const HIDEABLE = ["shared_recipes", "feed_posts", "feed_comments", "forum_threads", "forum_posts"];
  function visible(table, row) {
    if (table === "reports") return admin();
    if (table === "user_data") return row.user_id === uid();
    if (HIDEABLE.includes(table) && row.is_hidden) return row[OWNER[table]] === uid() || admin();
    return true;
  }
  const CHECKS = {
    profiles: r => /^[A-Za-z0-9_]{3,24}$/.test(r.username) && (r.bio || "").length <= 1500 && (r.display_name || "").length <= 60,
    profile_links: r => r.label && r.label.length <= 60 && /^https?:\/\/\S+$/i.test(r.url),
    feed_posts: r => (r.caption || "").length <= 2200 && r.images && r.images.length >= 1 && r.images.length <= 4,
    feed_comments: r => r.body && r.body.length <= 1000,
    forum_threads: r => r.title && r.title.length >= 3 && r.title.length <= 140 && r.body && (!r.place_map_url || /^https?:\/\/\S+$/i.test(r.place_map_url)),
    forum_posts: r => r.body && r.body.length <= 10000
  };
  function beforeInsert(table, row) {
    if (!uid()) return "permission denied";
    if (table !== "reports" && table !== "user_data" && !canPost()) return "new row violates row-level security policy";
    const own = OWNER[table];
    if (own) row[own] = uid();
    row.id = row.id || uuid();
    row.created_at = now();
    if (table === "profile_links") {
      if (db.profile_links.filter(l => l.user_id === uid()).length >= 25) return "You can add up to 25 links.";
      row.position = row.position || 0;
    }
    if (table === "feed_posts") Object.assign(row, { caption: row.caption || "", like_count: 0, comment_count: 0, is_hidden: false, edited_at: null });
    if (table === "feed_comments" || table === "forum_posts") Object.assign(row, { is_hidden: false, edited_at: null });
    if (table === "shared_recipes") Object.assign(row, { is_hidden: false, updated_at: now(), photos: row.photos || [] });
    if (table === "forum_threads") {
      const cat = db.forum_categories.find(c => c.id === row.category_id);
      if (!cat || (cat.admin_only && !admin())) return "new row violates row-level security policy";
      Object.assign(row, { reply_count: 0, last_post_at: now(), is_pinned: false, is_locked: false, is_hidden: false, edited_at: null });
    }
    if (table === "forum_posts") {
      const t = db.forum_threads.find(x => x.id === row.thread_id);
      if (!t || (t.is_locked && !admin())) return "new row violates row-level security policy";
      t.reply_count++; t.last_post_at = now();
    }
    if (table === "feed_likes") {
      if (db.feed_likes.some(l => l.post_id === row.post_id && l.user_id === uid())) return "duplicate key value violates unique constraint";
      const p = db.feed_posts.find(x => x.id === row.post_id); if (p) p.like_count++;
    }
    if (table === "feed_comments") { const p = db.feed_posts.find(x => x.id === row.post_id); if (p) p.comment_count++; }
    if (table === "thumbs") {
      const target = thumbTarget(row);
      if (!target || target.is_hidden) return "new row violates row-level security policy";
      if (db.thumbs.some(x => x.target_type === row.target_type && x.target_id === row.target_id && x.user_id === uid())) return "duplicate key value violates unique constraint";
      target.thumbs_count = (target.thumbs_count || 0) + 1;
    }
    if (table === "shared_recipes" && db.shared_recipes.some(r => r.author_id === uid() && r.source_id === row.source_id)) return "duplicate key value violates unique constraint";
    if (CHECKS[table] && !CHECKS[table](row)) return "new row violates check constraint";
    return null;
  }
  const canChange = (table, row) => row[OWNER[table]] === uid();
  const THUMB_TABLES = { comment: "feed_comments", thread: "forum_threads", reply: "forum_posts", recipe: "shared_recipes" };
  const thumbTarget = t => THUMB_TABLES[t.target_type] && db[THUMB_TABLES[t.target_type]].find(x => x.id === t.target_id);
  function afterDelete(table, row) {
    if (table === "thumbs") { const t = thumbTarget(row); if (t) t.thumbs_count = Math.max(0, (t.thumbs_count || 0) - 1); }
    const type = Object.keys(THUMB_TABLES).find(k => THUMB_TABLES[k] === table);
    if (type) db.thumbs = db.thumbs.filter(x => !(x.target_type === type && x.target_id === row.id));
    if (table === "feed_likes") { const p = db.feed_posts.find(x => x.id === row.post_id); if (p) p.like_count = Math.max(0, p.like_count - 1); }
    if (table === "feed_comments") { const p = db.feed_posts.find(x => x.id === row.post_id); if (p) p.comment_count = Math.max(0, p.comment_count - 1); }
    if (table === "forum_posts") { const t = db.forum_threads.find(x => x.id === row.thread_id); if (t) t.reply_count = Math.max(0, t.reply_count - 1); }
    if (table === "feed_posts") { db.feed_likes = db.feed_likes.filter(l => l.post_id !== row.id); db.feed_comments = db.feed_comments.filter(c => c.post_id !== row.id); }
    if (table === "forum_threads") db.forum_posts = db.forum_posts.filter(p => p.thread_id !== row.id);
  }

  // ── Query builder ────────────────────────────────────────────
  class Query {
    constructor(table) { Object.assign(this, { table, op: "select", filters: [], orders: [], from: 0, to: Infinity, one: null, embed: false, returning: false }); }
    select(cols = "*") { if (this.op === "select") this.embed = /author:profiles/.test(cols); else this.returning = true; return this; }
    insert(row) { this.op = "insert"; this.payload = Array.isArray(row) ? row : [row]; return this; }
    update(patch) { this.op = "update"; this.payload = patch; return this; }
    delete() { this.op = "delete"; return this; }
    eq(c, v) { this.filters.push(r => r[c] === v); return this; }
    ilike(c, v) { this.filters.push(r => String(r[c] || "").toLowerCase() === String(v).toLowerCase()); return this; }
    in(c, vs) { this.filters.push(r => vs.includes(r[c])); return this; }
    order(c, { ascending = true } = {}) { this.orders.push([c, ascending]); return this; }
    range(a, b) { this.from = a; this.to = b; return this; }
    limit(n) { this.to = this.from + n - 1; return this; }
    single() { this.one = "single"; return this; }
    maybeSingle() { this.one = "maybe"; return this; }
    then(res, rej) { return Promise.resolve().then(() => this.run()).then(res, rej); }
    rows() { return (db[this.table] || []).filter(r => visible(this.table, r) && this.filters.every(f => f(r))); }
    shape(list) {
      let out = clone(list);
      if (this.embed) out.forEach(r => { const a = profile(r.author_id); r.author = a ? { id: a.id, username: a.username, display_name: a.display_name, avatar_path: a.avatar_path, is_admin: a.is_admin } : null; });
      if (this.table === "profiles") out.forEach(p => { delete p.terms_version; delete p.accepted_terms_at; });
      if (this.one) {
        if (out.length > 1 || (this.one === "single" && !out.length)) return err("JSON object requested, multiple (or no) rows returned");
        return { data: out[0] || null, error: null };
      }
      return { data: out, error: null };
    }
    run() {
      if (!db[this.table]) return err(`relation "${this.table}" does not exist`);
      if (this.op === "select") {
        let list = this.rows();
        for (const [c, asc] of [...this.orders].reverse()) list = [...list].sort((a, b) => (a[c] > b[c] ? 1 : a[c] < b[c] ? -1 : 0) * (asc ? 1 : -1));
        return this.shape(list.slice(this.from, this.to + 1));
      }
      if (this.op === "insert") {
        const added = [];
        for (const raw of this.payload) {
          const row = clone(raw);
          const e = beforeInsert(this.table, row);
          if (e) return err(e);
          db[this.table].push(row); added.push(row);
        }
        persist();
        return this.returning ? this.shape(added) : { data: null, error: null };
      }
      const targets = this.rows().filter(r => this.table === "user_data" || canChange(this.table, r));
      if (this.op === "update") {
        const p = clone(this.payload);
        delete p.id; delete p.is_admin; delete p.is_banned; delete p.is_hidden; delete p.is_pinned; delete p.is_locked; delete p[OWNER[this.table]];
        if (this.table === "profiles" && p.username && db.profiles.some(x => x.id !== uid() && x.username.toLowerCase() === p.username.toLowerCase()))
          return err('duplicate key value violates unique constraint "profiles_username_key"');
        for (const r of targets) {
          const next = { ...r, ...p };
          if (CHECKS[this.table] && !CHECKS[this.table](next)) return err("new row violates check constraint");
          if (["title", "body", "caption"].some(k => k in p && p[k] !== r[k])) next.edited_at = now();
          if ("updated_at" in r) next.updated_at = now();
          Object.assign(r, next);
        }
        persist();
        return this.returning ? this.shape(targets) : { data: null, error: null };
      }
      if (this.op === "delete") {
        db[this.table] = db[this.table].filter(r => !targets.includes(r));
        targets.forEach(r => afterDelete(this.table, r));
        persist();
        return { data: null, error: null };
      }
    }
  }

  // ── RPCs ─────────────────────────────────────────────────────
  function rpc(name, args = {}) {
    return Promise.resolve().then(() => {
      const me = uid() && profile(uid());
      if (name === "my_terms") return { data: me ? [{ terms_version: me.terms_version, accepted_terms_at: me.accepted_terms_at }] : [], error: null };
      if (name === "accept_terms") { if (!me) return err("Not signed in"); Object.assign(me, { terms_version: args.p_version, accepted_terms_at: now() }); persist(); return { data: null, error: null }; }
      if (name === "delete_my_account") {
        if (!me) return err("Not signed in");
        const id = me.id;
        ["thumbs", "profile_links", "user_data", "shared_recipes", "feed_posts", "feed_likes", "feed_comments"].forEach(t => {
          db[t].filter(r => r[OWNER[t]] === id).forEach(r => { db[t] = db[t].filter(x => x !== r); afterDelete(t, r); });
        });
        db.forum_threads.forEach(t => { if (t.author_id === id) t.author_id = null; });
        db.forum_posts.forEach(p => { if (p.author_id === id) p.author_id = null; });
        db.reports.forEach(r => { if (r.reporter_id === id) r.reporter_id = null; });
        db.profiles = db.profiles.filter(p => p.id !== id);
        db.users = db.users.filter(u => u.id !== id);
        persist();
        return { data: null, error: null };
      }
      if (name === "moderate") {
        if (!admin()) return err("Not allowed");
        const { p_type: type, p_id: id, p_action: action, p_note: note } = args;
        const table = { thread: "forum_threads", reply: "forum_posts", post: "feed_posts", comment: "feed_comments", recipe: "shared_recipes" }[type];
        if (type === "report" && action === "resolve") { const r = db.reports.find(x => x.id === id); if (r) Object.assign(r, { resolved_at: now(), resolution: note }); }
        else if (type === "profile" && /^(un)?ban$/.test(action)) { const p = profile(id); if (p && id !== uid()) p.is_banned = action === "ban"; }
        else if (table && /^(un)?hide$/.test(action)) { const r = db[table].find(x => x.id === id); if (r) r.is_hidden = action === "hide"; }
        else if (type === "thread" && /^(un)?(lock|pin)$/.test(action)) {
          const t = db.forum_threads.find(x => x.id === id);
          if (t) t[/pin/.test(action) ? "is_pinned" : "is_locked"] = !action.startsWith("un");
        }
        else return err(`Unknown action ${action} for ${type}`);
        persist();
        return { data: null, error: null };
      }
      return err(`function ${name} does not exist`);
    });
  }

  // ── Auth ─────────────────────────────────────────────────────
  const auth = {
    async getSession() { return { data: { session }, error: null }; },
    onAuthStateChange(cb) { listeners.push(cb); setTimeout(() => cb("INITIAL_SESSION", session)); return { data: { subscription: { unsubscribe() {} } } }; },
    async signUp({ email, password, options = {} }) {
      email = String(email).toLowerCase();
      if (db.users.some(u => u.email === email)) return err("User already registered");
      if (String(password).length < 8) return err("Password should be at least 8 characters");
      const meta = options.data || {};
      let name = meta.username && /^[A-Za-z0-9_]{3,24}$/.test(meta.username) ? meta.username : email.split("@")[0].replace(/\W/g, "_").slice(0, 20) || "member";
      while (db.profiles.some(p => p.username.toLowerCase() === name.toLowerCase())) name = name.slice(0, 20) + Math.floor(Math.random() * 1000);
      const u = { id: uuid(), email, password, created_at: now() };
      const firstHuman = !db.users.some(x => !/@example\.invalid$/.test(x.email));
      db.users.push(u);
      db.profiles.push({ id: u.id, username: name, display_name: null, bio: null, camera: null, location: null, avatar_path: null, banner_path: null,
        theme: "midnight", is_admin: firstHuman, is_banned: false, terms_version: meta.accepted_terms === "true" ? meta.terms_version : null,
        accepted_terms_at: meta.accepted_terms === "true" ? now() : null, created_at: now(), updated_at: now() });
      db.user_data.push({ user_id: u.id, favourites: [], drafts: [], lenses: [], deleted: [], updated_at: now() });
      persist();
      const s = makeSession(u);
      setSession(s, "SIGNED_IN");
      return { data: { user: s.user, session: s }, error: null };
    },
    async signInWithPassword({ email, password }) {
      const u = db.users.find(x => x.email === String(email).toLowerCase() && x.password === password);
      if (!u) return err("Invalid login credentials");
      const s = makeSession(u); setSession(s, "SIGNED_IN");
      return { data: { session: s, user: s.user }, error: null };
    },
    async signOut() { setSession(null, "SIGNED_OUT"); return { error: null }; },
    async resetPasswordForEmail() { return { data: {}, error: null }; },
    async updateUser(patch) {
      const u = session && db.users.find(x => x.id === session.user.id);
      if (!u) return err("Not signed in");
      if (patch.password) { if (patch.password.length < 8) return err("Password should be at least 8 characters"); u.password = patch.password; }
      if (patch.email) { u.email = patch.email.toLowerCase(); session.user.email = u.email; setSession(session, "USER_UPDATED"); }
      persist();
      return { data: { user: session.user }, error: null };
    }
  };

  // ── Storage ──────────────────────────────────────────────────
  const toDataUrl = blob => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(blob); });
  const fileUrl = path => /^seed:\d+$/.test(path) ? seedImage(Number(path.slice(5))) : files[path] || "";
  function mediaVisible(path) {
    const me = uid(), p = me && profile(me);
    if (me && path.startsWith(me + "/")) return true;
    if (p && p.is_admin && !p.is_banned) return true;
    return db.profiles.some(x => x.avatar_path === path || x.banner_path === path)
      || db.feed_posts.some(x => !x.is_hidden && (x.images || []).includes(path))
      || db.shared_recipes.some(x => !x.is_hidden && (x.photos || []).includes(path));
  }
  // Stand-ins for the media-upload and media-sign Edge Functions: same checks
  // and answers, minus the metadata stripping and the upload quota (tested in
  // tests/media-upload.test.js, tests/functions and tests/db).
  const fnError = (status, message) => ({ data: null, error: Object.assign(new Error("Edge Function returned a non-2xx status code"),
    { name: "FunctionsHttpError", context: new Response(JSON.stringify({ error: message }), { status, headers: { "Content-Type": "application/json" } }) }) });
  const functions = {
    async invoke(name, { body, headers = {} } = {}) {
      if (name === "media-sign") {
        const paths = (typeof body === "string" ? JSON.parse(body) : body || {}).paths;
        if (!Array.isArray(paths)) return fnError(400, "Expected {\"paths\": [...]}.");
        if (paths.length > 100) return fnError(413, "At most 100 photos at once.");
        (window.__demoSignBatches = window.__demoSignBatches || []).push(paths.length);
        const urls = paths.filter(p => typeof p === "string" && mediaVisible(p) && fileUrl(p)).map(p => ({ path: p, signedUrl: fileUrl(p) }));
        return { data: { expiresIn: 900, urls, denied: paths.filter(p => !urls.some(u => u.path === p)) }, error: null };
      }
      if (name !== "media-upload") return fnError(404, "Function not found");
      const h = Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v]));
      if (!uid()) return fnError(401, "Please sign in first.");
      if (!canPost()) return fnError(403, "Your account can't upload right now (suspended, or the current terms aren't accepted yet).");
      const folder = h["x-jacb-folder"];
      if (!["avatar", "banner", "feed", "recipes"].includes(folder)) return fnError(400, "Unknown upload folder.");
      const b = new Uint8Array(await body.arrayBuffer());
      if (b.length > 5 * 1024 * 1024) return fnError(413, "That image is too large (5 MB at most).");
      const type = b[0] === 0xff && b[1] === 0xd8 ? ["image/jpeg", "jpg"] : b[0] === 0x89 && b[1] === 0x50 ? ["image/png", "png"]
        : String.fromCharCode(...b.subarray(8, 12)) === "WEBP" ? ["image/webp", "webp"] : null;
      if (!type) return fnError(415, "Only JPEG, PNG or WebP images can be uploaded.");
      const path = `${uid()}/${folder}/${uuid()}.${type[1]}`;
      files[path] = await toDataUrl(new Blob([b], { type: type[0] })); persist();
      return { data: { path, type: type[0], removed: 0 }, error: null };
    }
  };
  const storage = {
    from(bucket) {
      // Nothing is ever quarantined in the demo (there's no janitor): that bucket is empty.
      if (bucket === "media-quarantine") return {
        async list() { return { data: [], error: null }; },
        async remove() { return { data: [], error: null }; },
        async createSignedUrls(paths) { return { data: paths.map(path => ({ path, signedUrl: null, error: "Either the object does not exist or you do not have access to it" })), error: null }; }
      };
      return {
        // As on the live project: members can't write to storage directly; uploads go
        // through the media-upload function (functions.invoke below).
        async upload() { return err("new row violates row-level security policy"); },
        getPublicUrl(path) { window.__demoPublicUrlCalls = (window.__demoPublicUrlCalls || 0) + 1; return { data: { publicUrl: fileUrl(path) } }; },
        // As on the live project (202612220001): browsers can't sign media URLs;
        // only the media-sign function can, with a fixed 15-minute lifetime.
        async createSignedUrls(paths) {
          return { data: paths.map(path => ({ path, signedUrl: null, error: "Either the object does not exist or you do not have access to it" })), error: null };
        },
        async remove(paths) { paths.forEach(p => { if (uid() && p.startsWith(uid() + "/")) delete files[p]; }); persist(); return { data: [], error: null }; },
        async list(prefix, { limit = 100, offset = 0 } = {}) {
          const entries = new Map();
          Object.keys(files).filter(k => k.startsWith(prefix + "/")).forEach(k => {
            const rest = k.slice(prefix.length + 1), name = rest.split("/")[0];
            entries.set(name, { name, id: rest.includes("/") ? null : k });
          });
          return { data: [...entries.values()].sort((a,b) => a.name.localeCompare(b.name)).slice(offset, offset+limit), error: null };
        }
      };
    }
  };

  window.supabase = { createClient: () => ({ auth, storage, functions, from: t => new Query(t), rpc }) };
})();
