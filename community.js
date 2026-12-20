/*
 * Community data layer: accounts, profiles, link tree, feed, forum,
 * shared recipes, sync and reports, all stored in Supabase.
 *
 * Everything here is off until config.js has a Supabase URL and anon key
 * (or demo: true, which swaps in the in-browser stand-in from demo-backend.js).
 * The UI lives in community-ui.js; this file only talks to the backend.
 */
window.Community = (() => {
  "use strict";
  const cfg = window.CB_CONFIG || {};
  const enabled = !!(cfg.demo || (cfg.supabaseUrl && cfg.supabaseAnonKey));
  const PROFILE_COLS = "id, username, display_name, bio, camera, location, avatar_path, banner_path, theme, is_admin, is_banned, created_at";
  const AUTHOR = "author:profiles!author_id(id, username, display_name, avatar_path, is_admin)";
  const PAGE = 20;

  let sb = null;            // Supabase client
  let session = null;
  let me = null;            // my profile row
  function setSession(next) {
    const oldUid = session && session.user.id, nextUid = next && next.user.id;
    session = next;
    if (oldUid !== nextUid) {
      me = null;
      forgetSignedUrls();   // signed URLs depend on who asked for them
      if (api.onIdentityChange) api.onIdentityChange(nextUid);
    }
  }
  function requireUser(uid) {
    if (!uid || !session || session.user.id !== uid) throw new Error("Account changed; sync cancelled.");
  }
  const listeners = new Set();
  const emit = () => listeners.forEach(fn => { try { fn(); } catch (e) { console.error(e); } });

  // Turn Supabase/PostgREST errors into one plain sentence.
  function friendly(error) {
    if (!error) return "";
    const m = error.message || String(error);
    if (/Invalid login credentials/i.test(m)) return "That email and password don't match an account.";
    if (/Email not confirmed/i.test(m)) return "Please confirm your email first: check your inbox for the link we sent.";
    if (/User already registered/i.test(m)) return "There's already an account with that email. Try signing in, or reset your password.";
    if (/profiles_username_key|duplicate key.*username/i.test(m)) return "That username is taken. Try another.";
    if (/Password should be at least/i.test(m)) return "Your password needs to be at least 8 characters.";
    if (/row-level security|permission denied|Not allowed/i.test(m)) return me && me.is_banned
      ? "Your account is suspended, so you can't post right now." : "You don't have permission to do that.";
    if (/too fast/i.test(m)) return "You're posting too fast. Please wait a few seconds and try again.";
    if (/rate limit/i.test(m)) return "Too many attempts. Please wait a minute and try again.";
    if (/Failed to fetch|NetworkError|Load failed/i.test(m)) return "Couldn't reach the server. Check your connection and try again.";
    if (/check constraint/i.test(m)) return "Something in that form isn't allowed (too long, or in the wrong format).";
    return m;
  }
  const must = ({ data, error }) => { if (error) throw new Error(friendly(error)); return data; };

  function loadLibrary() {
    if (window.supabase) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = cfg.demo ? "demo-backend.js" : "vendor/supabase.js";
      s.onload = resolve; s.onerror = () => reject(new Error("Couldn't load the sign-in library."));
      document.head.append(s);
    });
  }

  const siteUrl = () => cfg.siteUrl || (location.origin + location.pathname);

  async function init() {
    if (!enabled) return false;
    await loadLibrary();
    sb = window.supabase.createClient(cfg.supabaseUrl || "https://demo.invalid", cfg.supabaseAnonKey || "demo", {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: "pkce" }
    });
    sb.auth.onAuthStateChange((event, s) => {
      setSession(s);
      if (event === "PASSWORD_RECOVERY") api.recovering = true;
      // Load the profile outside the callback (Supabase recommends not awaiting in it).
      setTimeout(async () => {
        await refreshMe();
        emit();
        if (event === "SIGNED_IN") api.onSignedIn && api.onSignedIn();
      });
    });
    const { data } = await sb.auth.getSession();
    setSession(data.session);
    if (new URLSearchParams(location.search).has("reset") && session) api.recovering = true;
    await refreshMe();
    // Tidy the URL after an email link (?code=... / ?reset=1).
    if (/[?&](code|reset|error)=/.test(location.search)) history.replaceState(null, "", location.pathname + location.hash);
    return true;
  }

  async function refreshMe() {
    const uid = session && session.user.id;
    if (!uid) { me = null; return; }
    const { data } = await sb.from("profiles").select(PROFILE_COLS).eq("id", uid).maybeSingle();
    await signMedia(data);
    if (session && session.user.id === uid) me = data || null;
  }

  // ── Auth ──────────────────────────────────────────────────────
  async function signUp({ email, password, username, termsVersion }) {
    const data = must(await sb.auth.signUp({
      email, password,
      options: { emailRedirectTo: siteUrl(), data: { username, accepted_terms: "true", terms_version: termsVersion } }
    }));
    return { needsConfirmation: !data.session };
  }
  const usernameFree = async name => !(must(await sb.from("profiles").select("id").ilike("username", name).limit(1)) || []).length;
  async function signIn(email, password) { must(await sb.auth.signInWithPassword({ email, password })); }
  async function signOut() { must(await sb.auth.signOut()); setSession(null); emit(); }
  async function sendReset(email) { must(await sb.auth.resetPasswordForEmail(email, { redirectTo: siteUrl() + "?reset=1#account" })); }
  async function setPassword(password) { must(await sb.auth.updateUser({ password })); api.recovering = false; }
  async function setEmail(email) { must(await sb.auth.updateUser({ email }, { emailRedirectTo: siteUrl() })); }
  async function myTerms() { return (must(await sb.rpc("my_terms")) || [])[0] || null; }
  async function acceptTerms(version) { must(await sb.rpc("accept_terms", { p_version: version })); }

  // ── Media ─────────────────────────────────────────────────────
  // The media bucket is private. Images are shown through short-lived signed
  // URLs made by the media-sign Edge Function, which signs with a fixed
  // 15-minute lifetime; browsers can't sign media themselves. The database
  // decides who may see which file (owner and admins always; everyone else
  // only while the file is a current avatar or banner, or belongs to a visible
  // post or shared recipe). Every loader below signs the paths in its rows in
  // one batch before returning, so rendering can stay synchronous: mediaUrl()
  // only reads this cache.
  const RESIGN_BEFORE_MS = 3 * 60 * 1000;
  const signed = new Map();      // path -> { url, until }
  let signEpoch = 0;
  function forgetSignedUrls() { signed.clear(); signEpoch++; }
  const MEDIA_KEYS = new Set(["avatar_path", "banner_path", "images", "photos"]);
  function mediaPathsIn(x, out = new Set()) {
    if (Array.isArray(x)) x.forEach(v => mediaPathsIn(v, out));
    else if (x && typeof x === "object") {
      for (const [k, v] of Object.entries(x)) {
        if (MEDIA_KEYS.has(k)) [].concat(v || []).forEach(p => { const m = CommunitySafety.mediaPath(p, cfg.supabaseUrl, cfg.demo); if (m) out.add(m); });
        else if (k !== "recipe" && v && typeof v === "object") mediaPathsIn(v, out);   // recipe JSON holds no live media
      }
    }
    return out;
  }
  async function signMedia(rows) {
    const epoch = signEpoch, now = Date.now();
    const need = [...mediaPathsIn(rows)].filter(p => { const c = signed.get(p); return !c || c.until - now < RESIGN_BEFORE_MS; });
    for (let i = 0; i < need.length; i += 100) {
      const batch = need.slice(i, i + 100), asked = Date.now();
      const { data, error } = await sb.functions.invoke("media-sign", { body: { paths: batch } });
      if (epoch !== signEpoch) return rows;          // account changed meanwhile: don't keep these
      if (error || !data || !Array.isArray(data.urls)) { console.warn("Couldn't sign images", (error && error.message) || error); continue; }
      const lifetime = Math.min(Number(data.expiresIn) || 0, 900) * 1000;
      const got = new Set();
      for (const r of data.urls) {
        if (r && batch.includes(r.path) && typeof r.signedUrl === "string" && r.signedUrl.startsWith(cfg.demo ? "" : String(cfg.supabaseUrl).replace(/\/$/, "") + "/storage/v1/object/sign/media/")) {
          signed.set(r.path, { url: r.signedUrl, until: asked + lifetime - 30000 }); got.add(r.path);
        }
      }
      batch.forEach(p => { if (!got.has(p)) signed.delete(p); });   // not (or no longer) allowed to see it
    }
    return rows;
  }
  const mediaUrl = value => {
    const path = CommunitySafety.mediaPath(value, cfg.supabaseUrl, cfg.demo);
    const hit = path && signed.get(path);
    return hit && hit.until > Date.now() ? hit.url : "";
  };
  // Uploads go through the media-upload Edge Function, which checks the file
  // and strips metadata (EXIF/GPS) on the server before storing it. The photo
  // is also re-encoded here first, so it's already small and clean.
  async function functionError(error) {
    try { const body = await error.context.json(); if (body && body.error) return body.error; } catch { /* not JSON */ }
    return friendly(error);
  }
  async function upload(fileOrBlob, folder, max = 2048) {
    const uid = session && session.user.id;
    requireUser(uid);
    if (fileOrBlob.type && !/^image\//.test(fileOrBlob.type)) throw new Error("Only image files can be uploaded.");
    let blob = await PhotoStore.compress(fileOrBlob, max, 0.85);
    if (blob.size > 4.8e6) blob = await PhotoStore.compress(fileOrBlob, Math.round(max * 0.7), 0.8);
    requireUser(uid);
    if (blob.size > 5242880) throw new Error("The resized image is too large.");
    const { data, error } = await sb.functions.invoke("media-upload", { body: blob, headers: { "Content-Type": "image/jpeg", "X-JACB-Folder": folder } });
    requireUser(uid);
    if (error) throw new Error(await functionError(error));
    const path = data && data.path;
    if (typeof path !== "string" || !path.startsWith(`${uid}/${folder}/`) || !CommunitySafety.mediaPath(path, cfg.supabaseUrl, cfg.demo)) throw new Error("Upload failed. Please try again.");
    await signMedia({ images: [path] });
    return path;
  }
  async function removeMedia(paths) {
    const mine = (paths || []).filter(p => p && session && p.startsWith(session.user.id + "/"));
    if (mine.length) await sb.storage.from("media").remove(mine);
  }

  // ── Profiles and links ────────────────────────────────────────
  async function profileByUsername(username) {
    return signMedia(must(await sb.from("profiles").select(PROFILE_COLS).ilike("username", username).maybeSingle()));
  }
  async function updateProfile(fields) {
    const allowed = ["username", "display_name", "bio", "camera", "location", "avatar_path", "banner_path", "theme"];
    const patch = Object.fromEntries(Object.entries(fields).filter(([k]) => allowed.includes(k)));
    const old = { avatar_path: me.avatar_path, banner_path: me.banner_path };
    must(await sb.from("profiles").update(patch).eq("id", me.id));
    ["avatar_path", "banner_path"].forEach(k => { if (k in patch && old[k] && old[k] !== patch[k]) removeMedia([old[k]]); });
    await refreshMe(); emit();
  }
  async function links(userId) {
    return must(await sb.from("profile_links").select("id, label, url, position").eq("user_id", userId).order("position").order("created_at"));
  }
  async function addLink(label, url, position) { must(await sb.from("profile_links").insert({ label, url, position })); }
  async function updateLink(id, patch) { must(await sb.from("profile_links").update(patch).eq("id", id)); }
  async function deleteLink(id) { must(await sb.from("profile_links").delete().eq("id", id)); }

  // ── Feed ──────────────────────────────────────────────────────
  const POST_COLS = `id, author_id, caption, images, recipe_ref, recipe_name, like_count, comment_count, is_hidden, created_at, edited_at, ${AUTHOR}`;
  async function feed({ page = 0, authorId = null } = {}) {
    let q = sb.from("feed_posts").select(POST_COLS).order("created_at", { ascending: false }).range(page * PAGE, page * PAGE + PAGE - 1);
    if (authorId) q = q.eq("author_id", authorId);
    const posts = must(await q) || [];
    if (session && posts.length) {
      const liked = must(await sb.from("feed_likes").select("post_id").eq("user_id", session.user.id).in("post_id", posts.map(p => p.id))) || [];
      const set = new Set(liked.map(l => l.post_id));
      posts.forEach(p => { p.liked = set.has(p.id); });
    }
    await signMedia(posts);
    return { posts, more: posts.length === PAGE };
  }
  async function createPost({ files, caption, recipeRef, recipeName }) {
    const uid = session && session.user.id;
    requireUser(uid);
    const images = [];
    try {
      for (const f of files) { requireUser(uid); images.push(await upload(f, "feed")); }
      requireUser(uid);
      return must(await sb.from("feed_posts").insert({ caption, images, recipe_ref: recipeRef || null, recipe_name: recipeName || null }).select("id").single());
    } catch (e) { await removeMedia(images); throw e; }
  }
  async function deletePost(post) {
    must(await sb.from("feed_posts").delete().eq("id", post.id));
    if (session && post.author_id === session.user.id) removeMedia(post.images);
  }
  async function like(postId, on) {
    if (on) must(await sb.from("feed_likes").insert({ post_id: postId }));
    else must(await sb.from("feed_likes").delete().eq("post_id", postId).eq("user_id", session.user.id));
  }
  async function comments(postId) {
    return signMedia(await markThumbs("comment", must(await sb.from("feed_comments").select(`id, post_id, author_id, body, is_hidden, thumbs_count, created_at, ${AUTHOR}`).eq("post_id", postId).order("created_at"))));
  }

  // ── Thumbs up (comments, threads, replies, shared recipes) ────
  // Sets row.thumbed on the rows the signed-in user has given a thumbs up.
  async function markThumbs(type, rows) {
    rows = rows || [];
    rows.forEach(r => { r.thumbed = false; r.thumbs_count = r.thumbs_count || 0; });
    if (!session || !rows.length) return rows;
    const ids = rows.map(r => r.id), mine = new Set();
    for (let i = 0; i < ids.length; i += 150) {
      const got = must(await sb.from("thumbs").select("target_id").eq("user_id", session.user.id).eq("target_type", type).in("target_id", ids.slice(i, i + 150))) || [];
      got.forEach(g => mine.add(g.target_id));
    }
    rows.forEach(r => { r.thumbed = mine.has(r.id); });
    return rows;
  }
  async function thumb(type, id, on) {
    if (on) must(await sb.from("thumbs").insert({ target_type: type, target_id: id }));
    else must(await sb.from("thumbs").delete().eq("target_type", type).eq("target_id", id).eq("user_id", session.user.id));
  }
  async function addComment(postId, body) { must(await sb.from("feed_comments").insert({ post_id: postId, body })); }
  async function deleteComment(id) { must(await sb.from("feed_comments").delete().eq("id", id)); }

  // ── Forum ─────────────────────────────────────────────────────
  const THREAD_COLS = `id, category_id, author_id, title, body, place_name, place_region, place_best_time, place_map_url, reply_count, thumbs_count, last_post_at, is_pinned, is_locked, is_hidden, created_at, edited_at, ${AUTHOR}`;
  let catCache = null;
  async function categories() {
    if (!catCache) catCache = must(await sb.from("forum_categories").select("id, name, description, position, kind, admin_only").order("position"));
    return catCache;
  }
  async function threads({ category = null, page = 0 } = {}) {
    let q = sb.from("forum_threads").select(THREAD_COLS);
    if (category) q = q.eq("category_id", category).order("is_pinned", { ascending: false });
    q = q.order("last_post_at", { ascending: false }).range(page * PAGE, page * PAGE + PAGE - 1);
    const list = must(await q) || [];
    await signMedia(list);
    return { threads: list, more: list.length === PAGE };
  }
  async function thread(id) {
    const t = must(await sb.from("forum_threads").select(THREAD_COLS).eq("id", id).maybeSingle());
    return t ? (await signMedia(await markThumbs("thread", [t])))[0] : t;
  }
  async function replies(threadId) {
    return signMedia(await markThumbs("reply", must(await sb.from("forum_posts").select(`id, thread_id, author_id, body, is_hidden, thumbs_count, created_at, edited_at, ${AUTHOR}`).eq("thread_id", threadId).order("created_at"))));
  }
  async function createThread(fields) {
    const keep = ["category_id", "title", "body", "place_name", "place_region", "place_best_time", "place_map_url"];
    const row = Object.fromEntries(keep.filter(k => fields[k]).map(k => [k, fields[k]]));
    return must(await sb.from("forum_threads").insert(row).select("id").single());
  }
  async function updateThread(id, fields) { must(await sb.from("forum_threads").update(fields).eq("id", id)); }
  async function deleteThread(id) { must(await sb.from("forum_threads").delete().eq("id", id)); }
  async function reply(threadId, body) { must(await sb.from("forum_posts").insert({ thread_id: threadId, body })); }
  async function updateReply(id, body) { must(await sb.from("forum_posts").update({ body }).eq("id", id)); }
  async function deleteReply(id) { must(await sb.from("forum_posts").delete().eq("id", id)); }

  // ── Shared recipes ────────────────────────────────────────────
  const RECIPE_COLS = `id, author_id, source_id, name, film_simulation, recipe, photos, is_hidden, thumbs_count, created_at, updated_at, ${AUTHOR}`;
  async function sharedRecipes({ authorId = null } = {}) {
    let q = sb.from("shared_recipes").select(RECIPE_COLS).order("created_at", { ascending: false }).limit(300);
    if (authorId) q = q.eq("author_id", authorId);
    return signMedia(await markThumbs("recipe", must(await q)));
  }
  // Publish (or update) a local draft. Its device-only photos are uploaded first.
  async function shareRecipe(draft) {
    const uid = session && session.user.id;
    requireUser(uid);
    const existing = must(await sb.from("shared_recipes").select("id, photos").eq("author_id", uid).eq("source_id", draft.id).maybeSingle());
    requireUser(uid);
    const recipe = CommunitySafety.recipe(draft, true);
    const refs = [draft.image, ...(draft.photos || [])].filter(Boolean).slice(0, 8);
    const paths = [];
    for (const ref of refs) {
      requireUser(uid);
      if (PhotoStore.isLocal(ref)) {
        const b = await PhotoStore.blob(ref);
        requireUser(uid);
        if (!b) continue;
        const p = await upload(b, "recipes");
        paths.push(p);
      } else {
        const path = CommunitySafety.mediaPath(ref, cfg.supabaseUrl, cfg.demo);
        if (path.startsWith(uid + "/") && existing && (existing.photos || []).includes(path)) paths.push(path);
      }
    }
    requireUser(uid);
    const row = { name: String(draft.name).slice(0, 80), film_simulation: draft.filmSimulation || null, recipe, photos: paths };
    if (existing) {
      must(await sb.from("shared_recipes").update(row).eq("id", existing.id));
      removeMedia((existing.photos || []).filter(p => !paths.includes(p)));
      return existing.id;
    }
    return must(await sb.from("shared_recipes").insert({ ...row, source_id: draft.id }).select("id").single()).id;
  }
  async function unshareRecipe(row) {
    must(await sb.from("shared_recipes").delete().eq("id", row.id));
    removeMedia(row.photos);
  }

  // ── Sync (drafts, favourites, lenses) ─────────────────────────
  async function pullData(uid = session && session.user.id) {
    requireUser(uid);
    const row = must(await sb.from("user_data").select("favourites, drafts, lenses, deleted, updated_at").eq("user_id", uid).maybeSingle());
    requireUser(uid);
    return row;
  }
  async function pushData(uid, values, expectedRevision) {
    requireUser(uid);
    const row = AccountData.data(values);
    // Compare-and-swap uses the existing database-maintained updated_at.
    // Never turn a failed conditional update into an unconditional insert.
    const q = expectedRevision === null
      ? sb.from("user_data").insert({ user_id: uid, ...row }).select("updated_at").single()
      : sb.from("user_data").update(row).eq("user_id", uid).eq("updated_at", expectedRevision).select("updated_at").maybeSingle();
    const result = await q;
    requireUser(uid);
    if (result.error) throw new Error(friendly(result.error));
    if (!result.data || !result.data.updated_at) throw new Error("Sync conflict: the server changed. Your local work is preserved.");
    return result.data.updated_at;
  }

  // ── Reports and moderation ────────────────────────────────────
  async function report(targetType, targetId, reason, details) {
    must(await sb.from("reports").insert({ target_type: targetType, target_id: targetId, reason, details: details || null }));
  }
  async function reports() {
    return must(await sb.from("reports").select("id, target_type, target_id, reason, details, created_at, resolved_at, resolution").order("created_at", { ascending: false }).limit(100));
  }
  async function moderate(type, id, action, note) { must(await sb.rpc("moderate", { p_type: type, p_id: id, p_action: action, p_note: note || null })); }

  // ── Your data ─────────────────────────────────────────────────
  async function exportData() {
    const uid = session.user.id;
    const q = (t, cols, col = "author_id") => sb.from(t).select(cols).eq(col, uid).then(must);
    return {
      exported_at: new Date().toISOString(),
      account: { id: uid, email: session.user.email, created_at: session.user.created_at },
      profile: me, consent: await myTerms(),
      links: await q("profile_links", "label, url, position, created_at", "user_id"),
      synced: await pullData(),
      shared_recipes: await q("shared_recipes", "name, recipe, created_at, updated_at"),
      feed_posts: await q("feed_posts", "caption, images, recipe_name, created_at"),
      feed_comments: await q("feed_comments", "post_id, body, created_at"),
      forum_threads: await q("forum_threads", "category_id, title, body, place_name, place_region, place_best_time, created_at"),
      forum_replies: await q("forum_posts", "thread_id, body, created_at"),
      likes: await q("feed_likes", "post_id, created_at", "user_id"),
      thumbs_up: await q("thumbs", "target_type, target_id, created_at", "user_id")
    };
  }
  async function deleteAccount() {
    const uid = session && session.user.id;
    requireUser(uid);
    await CommunitySafety.clearMedia(sb.storage.from("media"), uid, requireUser);
    requireUser(uid);
    // Files the clean-up moved aside (media-janitor) are the member's too.
    await CommunitySafety.clearMedia(sb.storage.from("media-quarantine"), uid, requireUser);
    requireUser(uid);
    must(await sb.rpc("delete_my_account"));
    requireUser(uid);
    await sb.auth.signOut();
    setSession(null); emit();
  }

  const api = {
    enabled, init, friendly, recovering: false, onSignedIn: null, onIdentityChange: null,
    get session() { return session; }, get me() { return me; }, get userId() { return session ? session.user.id : null; },
    get email() { return session ? session.user.email : ""; },
    onChange: fn => { listeners.add(fn); return () => listeners.delete(fn); },
    refreshMe: async () => { await refreshMe(); emit(); },
    signUp, usernameFree, signIn, signOut, sendReset, setPassword, setEmail, myTerms, acceptTerms,
    mediaUrl, upload, removeMedia,
    profileByUsername, updateProfile, links, addLink, updateLink, deleteLink,
    feed, createPost, deletePost, like, thumb, comments, addComment, deleteComment,
    categories, threads, thread, replies, createThread, updateThread, deleteThread, reply, updateReply, deleteReply,
    sharedRecipes, shareRecipe, unshareRecipe,
    pullData, pushData,
    report, reports, moderate,
    exportData, deleteAccount
  };
  return api;
})();
