/*
 * Community screens: sign in / sign up, account and profile editor, link
 * tree, public profiles, the photo feed, the forum (with Places to shoot),
 * legal pages, sync of drafts/favourites/lenses, recipe sharing, reports
 * and moderation. Data goes through window.Community (community.js).
 *
 * Nothing here runs until config.js is filled in (or demo mode is on).
 */
(() => {
  "use strict";
  const C = window.Community, CB = window.CookBook, L = window.LEGAL;
  if (!C || !CB) return;
  const esc = CB.esc, toast = CB.toast;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];

  // Legal pages work without an account, so they're always wired up.
  CB.route = hash => {
    const v = viewFor(hash);
    if (!v) return false;
    if ($("#detail").open) $("#detail").close();
    CB.showView(v);
    return true;
  };
  CB.onView = view => {
    if (view === "legal") renderLegal();
    if (!C.enabled) return;
    if (view === "feed") renderFeed();
    if (view === "forum") renderForum();
    if (view === "account") renderAccount();
    if (view === "profile") renderProfile();
  };
  function viewFor(h) {
    if (/^#legal(\/|$)/.test(h)) return "legal";
    if (!C.enabled) return "";
    if (h === "#feed") return "feed";
    if (/^#(forum(\/|$)|t\/)/.test(h)) return "forum";
    if (h === "#account") return "account";
    if (/^#u\/./.test(h)) return "profile";
    return "";
  }
  const hashPart = n => decodeURIComponent(location.hash.split("/")[n] || "");

  // ── Small helpers ────────────────────────────────────────────
  const MAX_PHOTO_MB = 20;
  function ago(ts) {
    const s = (Date.now() - new Date(ts).getTime()) / 1000;
    if (s < 60) return "just now";
    const steps = [[60, "minute"], [3600, "hour"], [86400, "day"], [604800, "week"]];
    if (s < 2629800) {
      const [div, unit] = steps.filter(([d]) => s >= d).pop();
      const n = Math.floor(s / div);
      return `${n} ${unit}${n === 1 ? "" : "s"} ago`;
    }
    return new Date(ts).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
  }
  const when = ts => `<time datetime="${esc(ts)}" title="${esc(new Date(ts).toLocaleString())}">${ago(ts)}</time>`;

  // Escape, then turn web links, @usernames and line breaks into markup.
  function rich(text) {
    return esc(text)
      .replace(/\bhttps?:\/\/[^\s<]+[^\s<.,;:!?)\]'"]/g, u => `<a href="${u}" target="_blank" rel="noopener nofollow ugc">${u.replace(/^https?:\/\//, "").slice(0, 60)}</a>`)
      .replace(/(^|[\s(])@([A-Za-z0-9_]{3,24})\b/g, (m, pre, u) => `${pre}<a href="#u/${u}">@${u}</a>`)
      .replace(/\n/g, "<br>");
  }
  const nameOf = p => p ? (p.display_name || p.username) : "Deleted account";
  function avatar(p, size = "") {
    const cls = `avatar ${size}`;
    if (p && p.avatar_path) return `<img class="${cls}" src="${esc(C.mediaUrl(p.avatar_path))}" alt="" loading="lazy">`;
    const initial = p ? (nameOf(p).trim()[0] || "?").toUpperCase() : "·";
    return `<span class="${cls} avatar-blank" aria-hidden="true">${esc(initial)}</span>`;
  }
  function byline(p, ts, extra = "") {
    const who = p ? `<a class="who" href="#u/${esc(p.username)}">${avatar(p, "sm")}<b>${esc(nameOf(p))}</b>${p.is_admin ? ` <span class="pill staff">Team</span>` : ""}</a>`
      : `<span class="who">${avatar(null, "sm")}<b>Deleted account</b></span>`;
    return `<div class="byline">${who}<span class="muted">${p ? `@${esc(p.username)} · ` : ""}${when(ts)}${extra}</span></div>`;
  }
  const me = () => C.me;
  const isMine = authorId => !!C.userId && authorId === C.userId;
  const isAdmin = () => !!(me() && me().is_admin);

  // Run an async action from a button: disable it, show errors as a toast.
  async function act(btn, fn, done) {
    if (btn) { if (btn.disabled) return; btn.disabled = true; }
    try { const r = await fn(); if (done) toast(done); return r; }
    catch (e) { toast(e.message || "Something went wrong."); console.error(e); }
    finally { if (btn) btn.disabled = false; }
  }
  // 📸 ("like") button for a comment, thread, reply or shared recipe. Stored in the thumbs table.
  const thumbLabel = n => `📸 <span>${n}</span>`;
  const thumbBtn = (type, row) => `<button type="button" class="thumbs-up" data-cb-thumb="${type}:${esc(row.id)}" aria-pressed="${!!row.thumbed}"
    aria-label="Like" ${C.session ? "" : `disabled title="Sign in to give a 📸"`}>${thumbLabel(row.thumbs_count || 0)}</button>`;
  document.addEventListener("click", e => {
    const b = e.target.closest("[data-cb-thumb]");
    if (!b || !C.session) return;
    const [type, id] = b.dataset.cbThumb.split(":");
    const on = b.getAttribute("aria-pressed") !== "true";
    act(b, async () => {
      await C.thumb(type, id, on);
      const n = Math.max(0, Number($("span", b).textContent) + (on ? 1 : -1));
      b.setAttribute("aria-pressed", on); 
      b.innerHTML = thumbLabel(n);
      // keep shared recipes in step, so reopening the recipe shows the right count
      const r = type === "recipe" && CB.state.community.find(x => x.community.id === id);
      if (r) Object.assign(r.community.row, { thumbed: on, thumbs_count: n });
    });
  });

  // A form error line under the form instead of a toast (for sign-in etc.).
  function formError(form, msg) {
    let p = $(".form-error", form);
    if (!p) { p = document.createElement("p"); p.className = "form-error"; p.setAttribute("role", "alert"); form.append(p); }
    p.textContent = msg || "";
    p.hidden = !msg;
  }
  function needAccount(what) {
    return `<div class="signin-nudge"><p>${what}</p><a class="btn btn-primary" href="#account">Sign in or create an account</a></div>`;
  }
  function pickImages(input, max) {
    const files = [...input.files].filter(f => /^image\//.test(f.type));
    if (files.some(f => f.size > MAX_PHOTO_MB * 1e6)) { toast(`Photos must be under ${MAX_PHOTO_MB} MB.`); return []; }
    if (files.length > max) toast(`Only the first ${max} photos will be used.`);
    return files.slice(0, max);
  }

  // ── Legal pages ──────────────────────────────────────────────
  function legalText(x) {
    return esc(x).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>")
      .replace(/\b[\w.+-]+@[\w-]+\.[\w.-]+\b/g, m => `<a href="mailto:${m}">${m}</a>`)
      .replace(/\bhttps?:\/\/[^\s<]+[^\s<.,;:)]/g, u => `<a href="${u}" target="_blank" rel="noopener">${u}</a>`);
  }
  function renderLegal() {
    if (!L) return;
    const id = hashPart(1) || "terms";
    const doc = L.docs.find(d => d.id === id) || L.docs[0];
    $("#legalNav").innerHTML = L.docs.map(d => `<a href="#legal/${d.id}" ${d.id === doc.id ? `aria-current="page"` : ""}>${esc(d.title)}</a>`).join("");
    $("#legalDoc").innerHTML = `<h1>${esc(doc.title)}</h1>
      <p class="legal-updated">Last updated ${esc(L.updated)}</p>
      <p class="lead">${legalText(doc.lead)}</p>
      ${doc.blocks.map(b => b.t === "h" ? `<h2>${legalText(b.x)}</h2>` : b.t === "ul"
        ? `<ul>${b.items.map(i => `<li>${legalText(i)}</li>`).join("")}</ul>` : `<p>${legalText(b.x)}</p>`).join("")}`;
  }

  if (!C.enabled) return;   // ── everything below needs a backend ──

  $$("[data-community]").forEach(el => { el.hidden = false; });
  const demo = !!(window.CB_CONFIG && CB_CONFIG.demo);
  if (demo) $("#demoBanner").hidden = false;

  // ── Header account button and terms bar ──────────────────────
  function renderHeader() {
    const b = $("#accountBtn"), m = me();
    b.innerHTML = m ? `${avatar(m, "xs")}<span class="long">${esc(m.username)}</span>` : `Sign in`;
    b.setAttribute("aria-label", m ? `Your account (${m.username})` : "Sign in");
    b.classList.toggle("signed-in", !!m);
  }
  async function checkTerms() {
    const bar = $("#termsBar");
    if (!C.session || !L) { bar.hidden = true; return; }
    try {
      const t = await C.myTerms();
      bar.hidden = !!(t && t.terms_version === L.version);
    } catch { bar.hidden = true; }
  }
  $("#acceptTermsBtn").addEventListener("click", e => act(e.currentTarget, async () => {
    await C.acceptTerms(L.version); $("#termsBar").hidden = true;
  }, "Thanks, you're all set."));

  // ── Shared recipes (Community collection) ────────────────────
  // Only show recipe photos stored in this project's own bucket.
  const MEDIA_PREFIX = String((window.CB_CONFIG || {}).supabaseUrl || "").replace(/\/$/, "") + "/storage/v1/object/public/media/";
  const safeImg = u => typeof u === "string" && ((MEDIA_PREFIX.startsWith("https://") && u.startsWith(MEDIA_PREFIX))
    || (demo && /^data:image\/(jpeg|png|webp);base64,/.test(u)));
  // Keep only known recipe fields, in the shape the recipe page expects. The
  // database validates new shares too; this also covers anything saved earlier.
  const TEXT_KEYS = ["id", "name", "filmSimulation", "tagline", "guide", "whiteBalance", "dynamicRange", "iso", "exposureCompensation",
    "bestFor", "adjustments", "notes", "origin", "avoidNote", "grainEffect", "grainSize", "colorChromeEffect", "colorChromeFxBlue",
    "fallback", "sensor", "processor", "monochromaticColor", "dRangePriority", "credit", "creditUrl", "lensNote"];
  const LIST_KEYS = ["cameras", "lenses", "tags", "palette", "contrast", "goodFor", "strengths", "avoid", "character", "seeAlso"];
  const NUM_KEYS = { wbShiftRed: [-9, 9], wbShiftBlue: [-9, 9], highlight: [-2, 4], shadow: [-2, 4], color: [-4, 4],
    sharpness: [-4, 4], clarity: [-5, 5], noiseReduction: [-4, 4] };
  const str = v => typeof v === "string" ? v.slice(0, 2000) : undefined;
  const strList = v => Array.isArray(v) ? v.filter(x => typeof x === "string").slice(0, 30).map(x => x.slice(0, 200)) : undefined;
  const listBlock = v => v && typeof v === "object" && !Array.isArray(v)
    ? { intro: str(v.intro) || "", points: strList(v.points) || [], outro: str(v.outro) || "" } : undefined;
  function cleanRecipe(r) {
    const out = {};
    if (!r || typeof r !== "object") return out;
    TEXT_KEYS.forEach(k => { if (str(r[k]) !== undefined) out[k] = str(r[k]); });
    LIST_KEYS.forEach(k => { if (strList(r[k])) out[k] = strList(r[k]); });
    Object.entries(NUM_KEYS).forEach(([k, [lo, hi]]) => { if (typeof r[k] === "number" && r[k] >= lo && r[k] <= hi) out[k] = r[k]; });
    ["lighting", "ratings"].forEach(k => {
      if (Array.isArray(r[k])) out[k] = r[k].filter(p => Array.isArray(p) && typeof p[0] === "string" && Number.isInteger(p[1]) && p[1] >= 0 && p[1] <= 5)
        .slice(0, 20).map(([a, n]) => [a.slice(0, 60), n]);
    });
    ["compare", "howto"].forEach(k => { if (listBlock(r[k])) out[k] = listBlock(r[k]); });
    if (r.profile && typeof r.profile === "object" && !Array.isArray(r.profile))
      out.profile = Object.fromEntries(Object.entries(r.profile).filter(([, v]) => typeof v === "string" || typeof v === "number").slice(0, 20));
    if (Array.isArray(r.story))
      out.story = r.story.filter(b => b && (["p", "h", "quote", "tip"].includes(b.t) && typeof b.x === "string"
        || b.t === "ul" && strList(b.items))).map(b => b.t === "ul" ? { t: "ul", items: strList(b.items) } : { t: b.t, x: b.x.slice(0, 4000) });
    if (out.creditUrl && !/^https?:\/\/[^\s"'<>]+$/i.test(out.creditUrl)) delete out.creditUrl;
    out.image = r.image; out.photos = Array.isArray(r.photos) ? r.photos : [];
    return out;
  }
  function toRecipe(row) {
    const r = cleanRecipe(row.recipe);
    const imgs = [r.image, ...(r.photos || [])].filter(safeImg);
    const out = { ...r, id: `c-${row.id}`, name: row.name, filmSimulation: row.film_simulation || r.filmSimulation,
      collection: "Community", origin: "community", image: imgs[0], photos: imgs.slice(1),
      community: { id: row.id, authorId: row.author_id, username: row.author ? row.author.username : "", name: nameOf(row.author), row } };
    delete out.draft; delete out.concept; delete out.drafted; delete out.base;
    return out;
  }
  async function loadShared() {
    try {
      const rows = await C.sharedRecipes();
      CB.setCommunity(rows.filter(r => !r.is_hidden || isMine(r.author_id) || isAdmin()).map(toRecipe));
      if (/^#c-/.test(location.hash) && !$("#detail").open && CB.byId(decodeURIComponent(location.hash.slice(1)))) CB.openDetail(decodeURIComponent(location.hash.slice(1)));
    } catch (e) { console.warn("Couldn't load shared recipes", e); }
  }
  const sharedFor = draftId => CB.state.community.find(r => r.community.authorId === C.userId && r.community.row.source_id === draftId);

  CB.detailActions = r => {
    const btns = [];
    if (r.draft) {
      if (!C.session) btns.push(`<a class="btn" href="#account">Sign in to share this recipe</a>`);
      else {
        const s = sharedFor(r.id);
        btns.push(`<button type="button" class="btn" data-cb-share="${esc(r.id)}">${s ? "Update shared version" : "Share with the community"}</button>`);
        if (s) btns.push(`<button type="button" class="btn" data-cb-unshare="${esc(s.id)}">Stop sharing</button>`);
      }
    }
    if (r.community) {
      btns.push(thumbBtn("recipe", r.community.row));
      if (isMine(r.community.authorId)) btns.push(`<button type="button" class="btn" data-cb-unshare="${esc(r.id)}">Stop sharing</button>`);
      else if (C.session) btns.push(`<button type="button" class="btn btn-quiet" data-cb-report="recipe:${esc(r.community.id)}">Report</button>`);
      if (isAdmin()) btns.push(modButton("recipe", r.community.id, r.community.row.is_hidden ? "unhide" : "hide"));
      if (r.community.row.is_hidden) btns.push(`<span class="pill warn">Hidden</span>`);
    }
    if (C.session && !r.concept) btns.push(`<button type="button" class="btn" data-cb-post-with="${esc(r.id)}">Post a photo with this recipe</button>`);
    return btns.length ? `<div class="community-actions">${btns.join("")}</div>` : "";
  };

  // ── Sync: drafts, favourites, lenses ─────────────────────────
  const SYNC_USER = "fsr:syncUser", SYNC_DIRTY = "fsr:syncDirty";
  const SYNC_KEYS = Object.values(CB.KEYS);
  let pushTimer = null, syncing = false, lastSync = null;
  CB.onLocalChange = key => {
    if (!SYNC_KEYS.includes(key)) return;
    try { localStorage.setItem(SYNC_DIRTY, "1"); } catch { /* ignore */ }
    if (!C.session) return;
    clearTimeout(pushTimer);
    pushTimer = setTimeout(() => push().catch(e => setSyncStatus(e.message)), 1500);
  };
  const localData = () => ({ favourites: [...CB.state.favs], drafts: CB.state.drafts, lenses: CB.state.lenses, deleted: CB.state.deleted });
  async function push() {
    await C.pushData(localData());
    localStorage.removeItem(SYNC_DIRTY);
    lastSync = new Date();
    setSyncStatus();
  }
  function mergeDrafts(local, remote, tombs) {
    const gone = new Set(tombs.map(t => t.id));
    const map = new Map();
    for (const d of remote || []) if (!gone.has(d.id)) map.set(d.id, d);
    for (const d of local || []) {
      if (gone.has(d.id)) continue;
      const r = map.get(d.id);
      if (!r || (d.updatedAt || 0) >= (r.updatedAt || 0)) map.set(d.id, d);
      else {
        // Keep this device's own photos on the newer remote copy.
        const mine = [d.image, ...(d.photos || [])].filter(PhotoStore.isLocal);
        if (mine.length) {
          const theirs = [r.image, ...(r.photos || [])].filter(x => x && !PhotoStore.isLocal(x));
          const pics = [...mine, ...theirs];
          map.set(d.id, { ...r, image: pics[0], photos: pics.slice(1) });
        }
      }
    }
    return [...map.values()].sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  }
  const mergeTombs = (a, b) => {
    const m = new Map();
    for (const t of [...(a || []), ...(b || [])]) if (Date.now() - t.at < 90 * 864e5 && (!m.has(t.id) || m.get(t.id).at < t.at)) m.set(t.id, t);
    return [...m.values()];
  };
  const mergeLenses = (a, b) => {
    const seen = new Set(), out = [];
    for (const l of [...(a || []), ...(b || [])]) { const k = `${l.kind || "lens"}:${(l.name || "").toLowerCase()}`; if (l.name && !seen.has(k)) { seen.add(k); out.push(l); } }
    return out;
  };
  async function syncNow() {
    if (!C.session || syncing) return;
    syncing = true; setSyncStatus("Syncing…");
    try {
      const remote = await C.pullData() || {};
      const firstHere = localStorage.getItem(SYNC_USER) !== C.userId;
      const dirty = localStorage.getItem(SYNC_DIRTY) === "1";
      const local = localData();
      const deleted = mergeTombs(local.deleted, remote.deleted);
      const drafts = mergeDrafts(local.drafts, remote.drafts, deleted);
      const next = firstHere   // first sign-in on this browser: keep everything from both sides
        ? { favs: [...new Set([...(remote.favourites || []), ...local.favourites])], lenses: mergeLenses(local.lenses, remote.lenses), drafts, deleted }
        : dirty                // changed here since the last sync: this browser wins for favourites and lenses
          ? { favs: local.favourites, lenses: local.lenses, drafts, deleted }
          : { favs: remote.favourites || [], lenses: remote.lenses || [], drafts, deleted };
      CB.setLocal(next);
      localStorage.setItem(SYNC_USER, C.userId);
      if (firstHere || dirty) await push(); else { lastSync = new Date(); setSyncStatus(); }
    } catch (e) { setSyncStatus(e.message); }
    finally { syncing = false; }
  }
  function setSyncStatus(msg) {
    const el = $("#syncStatus");
    if (!el) return;
    el.textContent = msg || (lastSync ? `Synced ${lastSync.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}. Drafts, favourites and lenses are backed up to your account.` : "");
  }

  // ── Account view ─────────────────────────────────────────────
  let authTab = "signin";
  function renderAccount() {
    const root = $("#viewAccount");
    if (C.recovering) return renderRecovery(root);
    if (!C.session) return renderAuth(root);
    if (!me()) { root.innerHTML = `<section class="intro"><h1>Your account</h1><p>Loading your profile…</p></section>`; return; }
    renderSettings(root);
  }

  function renderAuth(root) {
    const termsLinks = `<a href="#legal/terms" target="_blank">Terms of Service</a>, <a href="#legal/privacy" target="_blank">Privacy Policy</a> and <a href="#legal/guidelines" target="_blank">Community Guidelines</a>`;
    root.innerHTML = `
      <section class="intro"><h1>${authTab === "signup" ? "Join the CookBook" : authTab === "reset" ? "Reset your password" : "Welcome back"}</h1>
        <p>An account lets you back up your drafts, favourites and gear, share your recipes, post photos to the feed and join the forum. Browsing stays free and open without one.</p></section>
      <div class="auth-card">
        <div class="seg" role="tablist">
          <button type="button" role="tab" data-auth-tab="signin" aria-selected="${authTab === "signin"}">Sign in</button>
          <button type="button" role="tab" data-auth-tab="signup" aria-selected="${authTab === "signup"}">Create account</button>
        </div>
        ${authTab === "signin" ? `
        <form id="signInForm" class="stack">
          <label>Email<input type="email" name="email" autocomplete="email" required></label>
          <label>Password<input type="password" name="password" autocomplete="current-password" required></label>
          <button class="btn btn-primary" type="submit">Sign in</button>
          <button type="button" class="linkish" data-auth-tab="reset">Forgot your password?</button>
        </form>` : authTab === "signup" ? `
        <form id="signUpForm" class="stack">
          <label>Username<input name="username" autocomplete="username" required minlength="3" maxlength="24" pattern="[A-Za-z0-9_]{3,24}" spellcheck="false" autocapitalize="off">
            <small class="field-note" id="usernameNote">3 to 24 letters, numbers or underscores. This is your public name and profile address.</small></label>
          <label>Email<input type="email" name="email" autocomplete="email" required></label>
          <label>Password<input type="password" name="password" autocomplete="new-password" required minlength="8">
            <small class="field-note">At least 8 characters.</small></label>
          <label class="check"><input type="checkbox" name="age" required> I'm at least 13 years old (or the age of digital consent where I live).</label>
          <label class="check"><input type="checkbox" name="terms" required> I agree to the ${termsLinks}.</label>
          <button class="btn btn-primary" type="submit">Create account</button>
        </form>` : `
        <form id="resetForm" class="stack">
          <p>Enter your account email and we'll send you a link to choose a new password.</p>
          <label>Email<input type="email" name="email" autocomplete="email" required></label>
          <button class="btn btn-primary" type="submit">Send reset link</button>
          <button type="button" class="linkish" data-auth-tab="signin">Back to sign in</button>
        </form>`}
      </div>
      <p class="auth-foot">Your email is never shown publicly. See the <a href="#legal/privacy">Privacy Policy</a>.</p>`;

    const si = $("#signInForm", root), su = $("#signUpForm", root), rs = $("#resetForm", root);
    if (si) si.addEventListener("submit", e => {
      e.preventDefault(); formError(si, "");
      act($("button[type=submit]", si), () => C.signIn(si.email.value.trim(), si.password.value))
        .then(() => { if (C.session) toast("Signed in"); else if (!$(".form-error:not([hidden])", si)) formError(si, "Couldn't sign in. Check your details and try again."); });
    });
    if (su) {
      const note = $("#usernameNote", root);
      su.username.addEventListener("blur", async () => {
        const v = su.username.value.trim();
        if (!/^[A-Za-z0-9_]{3,24}$/.test(v)) return;
        try { note.textContent = (await C.usernameFree(v)) ? `@${v} is available.` : `@${v} is taken. Try another.`; } catch { /* offline */ }
      });
      su.addEventListener("submit", async e => {
        e.preventDefault(); formError(su, "");
        const btn = $("button[type=submit]", su); btn.disabled = true;
        try {
          const username = su.username.value.trim();
          if (!(await C.usernameFree(username))) throw new Error("That username is taken. Try another.");
          const r = await C.signUp({ email: su.email.value.trim(), password: su.password.value, username, termsVersion: L.version });
          if (r.needsConfirmation) {
            $(".auth-card", root).innerHTML = `<h2>Check your email</h2><p>We sent a confirmation link to <b>${esc(su.email.value.trim())}</b>. Open it on this device to finish creating your account.</p>`;
          } else toast("Welcome to the CookBook!");
        } catch (err) { formError(su, err.message); }
        finally { btn.disabled = false; }
      });
    }
    if (rs) rs.addEventListener("submit", e => {
      e.preventDefault(); formError(rs, "");
      act($("button[type=submit]", rs), async () => {
        await C.sendReset(rs.email.value.trim());
        $(".auth-card", root).innerHTML = `<h2>Check your email</h2><p>If there's an account for <b>${esc(rs.email.value.trim())}</b>, a reset link is on its way.</p>`;
      });
    });
  }

  function renderRecovery(root) {
    root.innerHTML = `<section class="intro"><h1>Choose a new password</h1></section>
      <div class="auth-card"><form id="newPwForm" class="stack">
        <label>New password<input type="password" name="password" autocomplete="new-password" minlength="8" required></label>
        <button class="btn btn-primary" type="submit">Save password</button></form></div>`;
    const f = $("#newPwForm", root);
    f.addEventListener("submit", e => {
      e.preventDefault();
      act($("button", f), async () => { await C.setPassword(f.password.value); renderAccount(); }, "Password updated");
    });
  }

  const THEMES = [["midnight", "Midnight"], ["darkroom", "Darkroom red"], ["velvia", "Velvia"], ["chrome", "Classic Chrome"], ["acros", "Acros"], ["astia", "Astia"]];

  function renderSettings(root) {
    const m = me();
    root.innerHTML = `
      <section class="intro account-head">
        <h1>Your account</h1>
        <p>Signed in as <b>@${esc(m.username)}</b>. <a href="#u/${esc(m.username)}">View your public profile →</a></p>
        ${m.is_banned ? `<p class="form-error">Your account is suspended. You can still browse and manage your data, but can't post. Contact ${esc(L.email)} if you think this is a mistake.</p>` : ""}
      </section>

      <div class="account-grid">
      <section class="panel">
        <h2>Profile</h2>
        <form id="profileForm" class="stack">
          <div class="banner-edit" style="${m.banner_path ? `background-image:url('${esc(C.mediaUrl(m.banner_path))}')` : ""}">
            <label class="btn btn-small">Change banner<input type="file" accept="image/*" name="banner" hidden></label>
          </div>
          <div class="avatar-edit">${avatar(m, "lg")}
            <label class="btn btn-small">Change photo<input type="file" accept="image/*" name="avatar" hidden></label>
            ${m.avatar_path ? `<button type="button" class="linkish" id="removeAvatar">Remove</button>` : ""}</div>
          <label>Display name<input name="display_name" maxlength="60" value="${esc(m.display_name || "")}" placeholder="How your name appears"></label>
          <label>Username<input name="username" required pattern="[A-Za-z0-9_]{3,24}" maxlength="24" value="${esc(m.username)}" spellcheck="false" autocapitalize="off"></label>
          <label>About me<textarea name="bio" rows="5" maxlength="1500" placeholder="What you shoot, how you got into it, the looks you love…">${esc(m.bio || "")}</textarea>
            <small class="field-note"><span id="bioCount">${(m.bio || "").length}</span>/1500</small></label>
          <div class="two">
            <label>Main camera<select name="camera"><option value="">Choose your camera…</option>${CB.bodyOptions(m.camera || "")}</select></label>
            <label>Location<input name="location" maxlength="80" value="${esc(m.location || "")}" placeholder="e.g. Pacific Northwest"></label>
          </div>
          <fieldset class="themes"><legend>Profile colours</legend>
            ${THEMES.map(([v, n]) => `<label class="theme-swatch" data-theme="${v}"><input type="radio" name="theme" value="${v}" ${m.theme === v ? "checked" : ""}><span>${n}</span></label>`).join("")}
          </fieldset>
          <button class="btn btn-primary" type="submit">Save profile</button>
        </form>
      </section>

      <section class="panel">
        <h2>Your links</h2>
        <p class="muted">Add your portfolio, socials and shop. They appear as buttons on your profile, in this order.</p>
        <ul class="link-editor" id="linkEditor"><li class="muted">Loading…</li></ul>
        <form id="linkForm" class="link-add">
          <input name="label" maxlength="60" placeholder="Label, e.g. Instagram" required aria-label="Link label">
          <input name="url" type="url" maxlength="500" placeholder="https://…" required aria-label="Link address">
          <button class="btn" type="submit">Add link</button>
        </form>

        <h2>Sync</h2>
        <p class="muted" id="syncStatus"></p>
        <p><button type="button" class="btn" id="syncNowBtn">Sync now</button></p>
        <p class="muted small">Recipe photos stay on the device you added them on, until you share the recipe.</p>

        <h2>Sign-in details</h2>
        <form id="emailForm" class="inline-form"><label>Email<input type="email" name="email" value="${esc(C.email)}" required autocomplete="email"></label><button class="btn" type="submit">Change email</button></form>
        <form id="pwForm" class="inline-form"><label>New password<input type="password" name="password" minlength="8" required autocomplete="new-password"></label><button class="btn" type="submit">Change password</button></form>

        <h2>Your data</h2>
        <p><button type="button" class="btn" id="exportBtn">Download my data</button></p>
        <p class="muted small">A copy of everything your account holds, as a JSON file.</p>
        <p class="actions-row">
          <button type="button" class="btn" id="signOutBtn">Sign out</button>
          <button type="button" class="btn" id="signOutClearBtn" title="Use this on a shared computer">Sign out and clear this browser</button>
        </p>
        <details class="danger">
          <summary>Delete my account</summary>
          <p>This permanently deletes your account, profile, links, synced data, shared recipes, feed posts, comments, likes and uploaded photos. Forum posts stay up but show "Deleted account". This can't be undone.</p>
          <form id="deleteForm" class="inline-form"><label>Type your username to confirm<input name="confirm" autocomplete="off" spellcheck="false"></label>
            <button class="btn btn-danger" type="submit">Delete forever</button></form>
        </details>
      </section>
      ${m.is_admin ? `<section class="panel span-2"><h2>Moderation</h2><div id="reportList" class="muted">Loading reports…</div></section>` : ""}
      </div>`;

    const f = $("#profileForm", root);
    f.bio.addEventListener("input", () => { $("#bioCount", root).textContent = f.bio.value.length; });
    f.addEventListener("submit", e => {
      e.preventDefault();
      const fields = Object.fromEntries(["display_name", "username", "bio", "camera", "location"].map(k => [k, f[k].value.trim() || null]));
      fields.username = f.username.value.trim();
      fields.theme = (f.querySelector("input[name=theme]:checked") || {}).value || "midnight";
      act($("button[type=submit]", f), async () => { await C.updateProfile(fields); renderAccount(); }, "Profile saved");
    });
    const uploadInto = (input, key, max) => input.addEventListener("change", () => {
      const [file] = pickImages(input, 1);
      if (!file) return;
      act(null, async () => {
        toast("Uploading…");
        const path = await C.upload(file, key.replace("_path", ""), max);
        await C.updateProfile({ [key]: path });
        renderAccount();
      }, "Photo updated");
    });
    uploadInto(f.avatar, "avatar_path", 512);
    uploadInto(f.banner, "banner_path", 1600);
    const rm = $("#removeAvatar", root);
    if (rm) rm.addEventListener("click", () => act(rm, async () => { await C.updateProfile({ avatar_path: null }); renderAccount(); }));

    renderLinkEditor();
    $("#linkForm", root).addEventListener("submit", e => {
      e.preventDefault();
      const lf = e.currentTarget, url = lf.url.value.trim();
      if (!/^https?:\/\/\S+$/i.test(url)) return toast("Links must start with https://");
      act($("button", lf), async () => {
        const n = $$("#linkEditor li[data-id]").length;
        await C.addLink(lf.label.value.trim(), url, n);
        lf.reset(); await renderLinkEditor();
      });
    });

    setSyncStatus();
    $("#syncNowBtn", root).addEventListener("click", e => act(e.currentTarget, syncNow));
    $("#emailForm", root).addEventListener("submit", e => {
      e.preventDefault();
      act($("button", e.currentTarget), () => C.setEmail(e.currentTarget.email.value.trim()), "Check both inboxes to confirm the change.");
    });
    $("#pwForm", root).addEventListener("submit", e => {
      e.preventDefault(); const pf = e.currentTarget;
      act($("button", pf), async () => { await C.setPassword(pf.password.value); pf.reset(); }, "Password updated");
    });
    $("#exportBtn", root).addEventListener("click", e => act(e.currentTarget, async () => {
      const data = await C.exportData();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
      a.download = `jpeg-alchemist-${me().username}-data.json`;
      a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    }));
    $("#signOutBtn", root).addEventListener("click", e => act(e.currentTarget, () => C.signOut(), "Signed out"));
    $("#signOutClearBtn", root).addEventListener("click", e => act(e.currentTarget, async () => {
      await C.signOut();
      clearLocal();
    }, "Signed out and cleared this browser"));
    $("#deleteForm", root).addEventListener("submit", e => {
      e.preventDefault();
      const df = e.currentTarget;
      if (df.confirm.value.trim().toLowerCase() !== me().username.toLowerCase()) return toast("Type your username exactly to confirm.");
      act($("button", df), async () => { await C.deleteAccount(); clearLocal(); location.hash = ""; CB.showView("recipes"); }, "Your account has been deleted.");
    });
    if (m.is_admin) renderReports();
  }
  function clearLocal() {
    [...SYNC_KEYS, SYNC_USER, SYNC_DIRTY].forEach(k => localStorage.removeItem(k));
    CB.setLocal({ favs: [], drafts: [], lenses: [], deleted: [] });
  }

  async function renderLinkEditor() {
    const ul = $("#linkEditor");
    if (!ul) return;
    try {
      const list = await C.links(C.userId);
      ul.innerHTML = list.length ? list.map((l, i) => `<li data-id="${esc(l.id)}">
          <span class="link-text"><b>${esc(l.label)}</b><small>${esc(l.url)}</small></span>
          <span class="link-tools">
            <button type="button" class="icon-btn" data-link-move="-1" aria-label="Move up" ${i === 0 ? "disabled" : ""}>↑</button>
            <button type="button" class="icon-btn" data-link-move="1" aria-label="Move down" ${i === list.length - 1 ? "disabled" : ""}>↓</button>
            <button type="button" class="icon-btn" data-link-del aria-label="Remove ${esc(l.label)}">×</button>
          </span></li>`).join("") : `<li class="muted">No links yet.</li>`;
      ul.onclick = e => {
        const li = e.target.closest("li[data-id]"), b = e.target.closest("button");
        if (!li || !b) return;
        if ("linkDel" in b.dataset) return act(b, async () => { await C.deleteLink(li.dataset.id); await renderLinkEditor(); });
        const ids = list.map(l => l.id), i = ids.indexOf(li.dataset.id), j = i + Number(b.dataset.linkMove);
        if (j < 0 || j >= ids.length) return;
        [ids[i], ids[j]] = [ids[j], ids[i]];
        act(b, async () => { await Promise.all(ids.map((id, pos) => C.updateLink(id, { position: pos }))); await renderLinkEditor(); });
      };
    } catch (e) { ul.innerHTML = `<li class="form-error">${esc(e.message)}</li>`; }
  }

  // ── Moderation ───────────────────────────────────────────────
  const TARGET_LINK = { thread: id => `#t/${id}`, recipe: id => `#c-${id}` };
  function modButton(type, id, action) {
    const label = { hide: "Hide", unhide: "Unhide", lock: "Lock", unlock: "Unlock", pin: "Pin", unpin: "Unpin", ban: "Suspend user", unban: "Lift suspension", resolve: "Resolve" }[action];
    return `<button type="button" class="btn btn-small btn-mod" data-cb-mod="${type}:${esc(id)}:${action}">${label}</button>`;
  }
  async function renderReports() {
    const box = $("#reportList");
    try {
      const list = await C.reports();
      const open = list.filter(r => !r.resolved_at);
      box.innerHTML = open.length ? `<ul class="report-list">${open.map(r => `<li>
          <b>${esc(r.reason)}</b> · ${esc(r.target_type)} ${TARGET_LINK[r.target_type] ? `<a href="${TARGET_LINK[r.target_type](r.target_id)}">open</a>` : `<code>${esc(r.target_id.slice(0, 8))}</code>`} · ${when(r.created_at)}
          ${r.details ? `<p>${esc(r.details)}</p>` : ""}
          <span class="actions-row">${["thread", "reply", "post", "comment", "recipe"].includes(r.target_type) ? modButton(r.target_type, r.target_id, "hide") : ""}
          ${r.target_type === "profile" ? modButton("profile", r.target_id, "ban") : ""}${modButton("report", r.id, "resolve")}</span></li>`).join("")}</ul>`
        : `<p>No open reports.</p>`;
    } catch (e) { box.textContent = e.message; }
  }

  // ── Public profile ───────────────────────────────────────────
  let profileTab = "photos";
  async function renderProfile() {
    const root = $("#viewProfile"), username = hashPart(1);
    root.innerHTML = `<p class="muted loading">Loading profile…</p>`;
    let p;
    try { p = await C.profileByUsername(username); } catch (e) { root.innerHTML = `<p class="form-error">${esc(e.message)}</p>`; return; }
    if (hashPart(1) !== username) return;   // navigated away meanwhile
    if (!p) { root.innerHTML = `<section class="intro"><h1>No one here</h1><p>There's no member called @${esc(username)}.</p></section>`; return; }
    const links = await C.links(p.id).catch(() => []);
    const mine = isMine(p.id);
    root.innerHTML = `
      <article class="profile" data-theme="${esc(p.theme || "midnight")}">
        <div class="profile-banner" style="${p.banner_path ? `background-image:url('${esc(C.mediaUrl(p.banner_path))}')` : ""}"></div>
        <div class="profile-card">
          ${avatar(p, "xl")}
          <h1>${esc(nameOf(p))}</h1>
          <p class="handle">@${esc(p.username)}${p.is_admin ? ` <span class="pill staff">Team</span>` : ""}${p.is_banned ? ` <span class="pill warn">Suspended</span>` : ""}</p>
          <p class="profile-facts">${[p.camera && `📷 ${esc(p.camera)}`, p.location && `📍 ${esc(p.location)}`, `Member since ${new Date(p.created_at).toLocaleDateString(undefined, { month: "long", year: "numeric" })}`].filter(Boolean).join(" · ")}</p>
          ${p.bio ? `<div class="bio">${rich(p.bio)}</div>` : mine ? `<p class="muted">Add an About me in <a href="#account">your account</a>.</p>` : ""}
          ${links.length ? `<nav class="link-tree" aria-label="${esc(nameOf(p))}'s links">${links.map(l => `<a href="${esc(l.url)}" target="_blank" rel="noopener nofollow ugc me">${esc(l.label)}</a>`).join("")}</nav>` : ""}
          <p class="actions-row">
            ${mine ? `<a class="btn" href="#account">Edit profile</a>` : ""}
            <button type="button" class="btn btn-small btn-quiet" data-copy-link="${esc(location.href)}">Copy profile link</button>
            ${!mine && C.session ? `<button type="button" class="btn btn-small btn-quiet" data-cb-report="profile:${esc(p.id)}">Report</button>` : ""}
            ${isAdmin() && !mine ? modButton("profile", p.id, p.is_banned ? "unban" : "ban") : ""}
          </p>
        </div>
        <div class="seg profile-tabs" role="tablist">
          <button type="button" role="tab" data-ptab="photos" aria-selected="${profileTab === "photos"}">Photos</button>
          <button type="button" role="tab" data-ptab="recipes" aria-selected="${profileTab === "recipes"}">Recipes</button>
        </div>
        <div id="profileBody"></div>
      </article>`;
    root.dataset.uid = p.id;
    renderProfileBody(p);
  }
  async function renderProfileBody(p) {
    const box = $("#profileBody");
    if (profileTab === "recipes") {
      const list = CB.state.community.filter(r => r.community.authorId === p.id);
      box.innerHTML = list.length ? `<div class="mini-grid">${list.map(r => `<button type="button" class="mini-recipe" data-open="${esc(r.id)}">
          <span class="art">${r.image ? `<img src="${esc(r.image)}" alt="" loading="lazy">` : FilmBox.render(r.filmSimulation, { wb: r.whiteBalance, iso: r.iso })}</span>
          <b>${esc(r.name)}</b><small>${esc(CB.simLabel(r.filmSimulation))}</small></button>`).join("")}</div>`
        : `<p class="empty">No shared recipes yet.</p>`;
      return;
    }
    box.innerHTML = `<p class="muted">Loading photos…</p>`;
    try {
      const { posts } = await C.feed({ authorId: p.id });
      box.innerHTML = posts.length ? `<div class="photo-grid">${posts.map(post => `<a href="#feed" data-cb-post="${esc(post.id)}" class="photo-tile">
          <img src="${esc(C.mediaUrl(post.images[0]))}" alt="${esc(post.caption.slice(0, 80))}" loading="lazy">${post.images.length > 1 ? `<span class="multi">${post.images.length}</span>` : ""}</a>`).join("")}</div>`
        : `<p class="empty">No photos posted yet.</p>`;
      box.onclick = e => {
        const a = e.target.closest("[data-cb-post]");
        if (!a) return;
        e.preventDefault();
        const post = posts.find(x => x.id === a.dataset.cbPost);
        openLightbox(post.images.map(C.mediaUrl), 0, post.caption);
      };
    } catch (e) { box.innerHTML = `<p class="form-error">${esc(e.message)}</p>`; }
  }

  // ── Feed ─────────────────────────────────────────────────────
  const feedState = { posts: [], page: 0, more: false, prefill: null };
  async function renderFeed() {
    const root = $("#viewFeed");
    const m = me();
    root.innerHTML = `
      <section class="intro"><h1>Feed</h1><p>Photos from the community, made with the CookBook's recipes and members' own. Tap a recipe tag to try the look yourself.</p></section>
      ${m ? composerHtml() : needAccount("Sign in to post your photos and join the conversation.")}
      <div class="feed" id="feedList"><p class="muted">Loading…</p></div>
      <p class="more"><button type="button" class="btn" id="feedMore" hidden>Load more</button></p>`;
    if (m) wireComposer();
    feedState.page = 0;
    await loadFeed(false);
    $("#feedMore").onclick = e => act(e.currentTarget, () => loadFeed(true));
  }
  function composerHtml() {
    const recipes = CB.all().filter(r => !r.concept || r.drafted);
    const pre = feedState.prefill && CB.byId(feedState.prefill);
    return `<form class="composer panel" id="composer">
      <div class="composer-top">${avatar(me(), "sm")}<textarea name="caption" rows="2" maxlength="2200" placeholder="Say something about your photos…"></textarea></div>
      <div class="composer-previews" id="composerPreviews"></div>
      <div class="composer-row">
        <label class="btn btn-small">Add photos<input type="file" name="files" accept="image/*" multiple hidden></label>
        <label class="recipe-pick">Recipe used <select name="recipe"><option value="">None</option>
          ${recipes.map(r => `<option value="${esc(r.id)}" ${pre && pre.id === r.id ? "selected" : ""}>${esc(r.name)}${r.draft ? " (my draft)" : ""}</option>`).join("")}</select></label>
        <span class="spacer"></span>
        <button class="btn btn-primary" type="submit">Post</button>
      </div>
      <small class="field-note">Up to 4 photos. Location data (EXIF) is removed when photos are resized for upload.</small>
    </form>`;
  }
  function wireComposer() {
    const f = $("#composer");
    let files = [];
    f.files.addEventListener("change", () => {
      files = pickImages(f.files, 4);
      $("#composerPreviews").innerHTML = files.map(fl => `<img src="${URL.createObjectURL(fl)}" alt="">`).join("");
    });
    if (feedState.prefill) { f.caption.focus(); feedState.prefill = null; }
    f.addEventListener("submit", e => {
      e.preventDefault();
      if (!files.length) return toast("Add at least one photo.");
      const r = f.recipe.value ? CB.byId(f.recipe.value) : null;
      // Drafts only exist on this device, so link the shared copy when there is one.
      let ref = r ? r.id : null;
      if (r && r.draft) { const s = sharedFor(r.id); ref = s ? s.id : null; }
      act($("button[type=submit]", f), async () => {
        toast("Uploading…");
        await C.createPost({ files, caption: f.caption.value.trim(), recipeRef: ref, recipeName: r ? r.name : null });
        renderFeed();
      }, "Posted");
    });
  }
  async function loadFeed(more) {
    if (more) feedState.page++;
    const { posts, more: hasMore } = await C.feed({ page: feedState.page });
    feedState.posts = more ? [...feedState.posts, ...posts] : posts;
    feedState.more = hasMore;
    const list = $("#feedList");
    if (!list) return;
    list.innerHTML = feedState.posts.length ? feedState.posts.map(postHtml).join("") : `<p class="empty">No posts yet. Be the first to share a photo.</p>`;
    $("#feedMore").hidden = !hasMore;
  }
  function postHtml(p) {
    const r = p.recipe_ref && CB.byId(p.recipe_ref);
    return `<article class="post panel" data-post="${esc(p.id)}">
      <header>${byline(p.author, p.created_at, p.edited_at ? " · edited" : "")}${p.is_hidden ? ` <span class="pill warn">Hidden</span>` : ""}</header>
      <div class="post-images n${p.images.length}">${p.images.map((img, i) => `<button type="button" data-cb-zoom="${i}"><img src="${esc(C.mediaUrl(img))}" alt="Photo ${i + 1}${p.recipe_name ? `, made with ${esc(p.recipe_name)}` : ""}" loading="lazy"></button>`).join("")}</div>
      ${p.caption ? `<p class="caption">${rich(p.caption)}</p>` : ""}
      ${p.recipe_name ? `<p class="recipe-tag">Recipe: ${r ? `<button type="button" class="linkish" data-open="${esc(r.id)}">${esc(p.recipe_name)}</button>` : esc(p.recipe_name)}</p>` : ""}
      <footer class="post-actions">
        <button type="button" class="btn btn-small like" data-cb-like aria-pressed="${!!p.liked}" aria-label="Like" ${C.session ? "" : `disabled title="Sign in to give a 📸"`}>📸 <span>${p.like_count}</span></button>
        <button type="button" class="btn btn-small" data-cb-comments>💬 ${p.comment_count}</button>
        <span class="spacer"></span>
        ${isMine(p.author_id) ? `<button type="button" class="btn btn-small btn-quiet" data-cb-delpost>Delete</button>` : C.session ? `<button type="button" class="btn btn-small btn-quiet" data-cb-report="post:${esc(p.id)}">Report</button>` : ""}
        ${isAdmin() ? modButton("post", p.id, p.is_hidden ? "unhide" : "hide") : ""}
      </footer>
      <div class="comments" hidden></div>
    </article>`;
  }
  async function openComments(art) {
    const box = $(".comments", art), id = art.dataset.post;
    box.hidden = false;
    box.innerHTML = `<p class="muted">Loading comments…</p>`;
    try {
      const list = await C.comments(id);
      box.innerHTML = `${list.map(c => `<div class="comment" data-comment="${esc(c.id)}">${byline(c.author, c.created_at)}
          ${c.is_hidden ? `<span class="pill warn">Hidden</span>` : ""}<p>${rich(c.body)}</p>
          <span class="actions-row">${thumbBtn("comment", c)}${isMine(c.author_id) ? `<button type="button" class="linkish" data-cb-delcomment>Delete</button>` : C.session ? `<button type="button" class="linkish" data-cb-report="comment:${esc(c.id)}">Report</button>` : ""}
          ${isAdmin() ? modButton("comment", c.id, c.is_hidden ? "unhide" : "hide") : ""}</span></div>`).join("") || `<p class="muted">No comments yet.</p>`}
        ${C.session ? `<form class="comment-form"><input name="body" maxlength="1000" placeholder="Add a comment…" required aria-label="Comment"><button class="btn btn-small" type="submit">Send</button></form>` : ""}`;
      const f = $(".comment-form", box);
      if (f) f.addEventListener("submit", e => {
        e.preventDefault();
        act($("button", f), async () => {
          await C.addComment(id, f.body.value.trim());
          const p = feedState.posts.find(x => x.id === id); if (p) p.comment_count++;
          $("[data-cb-comments]", art).textContent = `💬 ${p ? p.comment_count : ""}`;
          await openComments(art);
        });
      });
    } catch (e) { box.innerHTML = `<p class="form-error">${esc(e.message)}</p>`; }
  }
  document.addEventListener("click", e => {
    const art = e.target.closest("[data-post]");
    if (!art) return;
    const post = feedState.posts.find(p => p.id === art.dataset.post);
    if (!post) return;
    const b = e.target.closest("button");
    if (!b) return;
    if ("cbZoom" in b.dataset) openLightbox(post.images.map(C.mediaUrl), Number(b.dataset.cbZoom), post.caption);
    else if ("cbLike" in b.dataset) act(b, async () => {
      const on = !post.liked;
      await C.like(post.id, on);
      post.liked = on; post.like_count += on ? 1 : -1;
      b.setAttribute("aria-pressed", on);  b.innerHTML = `📸 <span>${post.like_count}</span>`;
    });
    else if ("cbComments" in b.dataset) { const box = $(".comments", art); if (!box.hidden) box.hidden = true; else openComments(art); }
    else if ("cbDelpost" in b.dataset) {
      if (!confirm("Delete this post and its photos?")) return;
      act(b, async () => { await C.deletePost(post); art.remove(); feedState.posts = feedState.posts.filter(p => p !== post); }, "Post deleted");
    }
    else if ("cbDelcomment" in b.dataset) {
      const c = b.closest("[data-comment]");
      act(b, async () => { await C.deleteComment(c.dataset.comment); post.comment_count--; await openComments(art); $("[data-cb-comments]", art).textContent = `💬 ${post.comment_count}`; });
    }
  });

  // ── Lightbox ─────────────────────────────────────────────────
  const lb = { urls: [], i: 0 };
  function openLightbox(urls, i, caption) {
    Object.assign(lb, { urls, i });
    $("#lightboxCaption").textContent = caption || "";
    showLb();
    $("#lightbox").showModal();
  }
  function showLb() {
    $("#lightboxImg").src = lb.urls[lb.i];
    $$("#lightbox [data-lb]").forEach(b => { b.hidden = lb.urls.length < 2; });
  }
  $("#lightbox").addEventListener("click", e => {
    const b = e.target.closest("[data-lb]");
    if (b) { lb.i = (lb.i + Number(b.dataset.lb) + lb.urls.length) % lb.urls.length; showLb(); }
    else if (e.target.closest("[data-close]") || e.target === e.currentTarget) $("#lightbox").close();
  });
  $("#lightbox").addEventListener("keydown", e => {
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") { lb.i = (lb.i + (e.key === "ArrowRight" ? 1 : -1) + lb.urls.length) % lb.urls.length; showLb(); }
  });

  // ── Forum ────────────────────────────────────────────────────
  async function renderForum() {
    const root = $("#viewForum");
    const tid = /^#t\//.test(location.hash) ? hashPart(1) : null;
    const cat = !tid ? hashPart(1) : null;
    root.innerHTML = `<p class="muted loading">Loading…</p>`;
    try {
      const cats = await C.categories();
      if (tid) return await renderThread(root, tid, cats);
      if (cat) return await renderCategory(root, cats.find(c => c.id === cat), cats);
      const { threads } = await C.threads({});
      root.innerHTML = `
        <section class="intro"><h1>Forum</h1><p>Talk recipes, swap locations worth shooting, get feedback and help. Be kind, be useful: see the <a href="#legal/guidelines">Community Guidelines</a>.</p></section>
        <ul class="cat-list">${cats.map(c => `<li><a href="#forum/${esc(c.id)}"><b>${c.kind === "places" ? "📍 " : ""}${esc(c.name)}</b><span>${esc(c.description || "")}</span></a></li>`).join("")}</ul>
        <h2 class="section-title">Latest discussions</h2>
        ${threadList(threads, cats, true)}`;
    } catch (e) { root.innerHTML = `<p class="form-error">${esc(e.message)}</p>`; }
  }
  function threadList(list, cats, showCat) {
    if (!list.length) return `<p class="empty">No threads yet. Start the first one.</p>`;
    return `<ul class="thread-list">${list.map(t => {
      const c = cats.find(x => x.id === t.category_id);
      return `<li class="${t.is_hidden ? "is-hidden" : ""}"><a href="#t/${esc(t.id)}">
        <span class="t-title">${t.is_pinned ? `<span class="pill">Pinned</span> ` : ""}${t.is_locked ? `<span class="pill">Locked</span> ` : ""}${t.is_hidden ? `<span class="pill warn">Hidden</span> ` : ""}${esc(t.title)}</span>
        <span class="t-meta">${showCat && c ? `${esc(c.name)} · ` : ""}${t.place_name ? `📍 ${esc(t.place_name)}${t.place_region ? `, ${esc(t.place_region)}` : ""} · ` : ""}${esc(t.author ? "@" + t.author.username : "Deleted account")} · ${t.reply_count} repl${t.reply_count === 1 ? "y" : "ies"}${t.thumbs_count ? ` · 📸 ${t.thumbs_count}` : ""} · active ${ago(t.last_post_at)}</span>
      </a></li>`;
    }).join("")}</ul>`;
  }
  async function renderCategory(root, cat, cats) {
    if (!cat) { root.innerHTML = `<p class="empty">That category doesn't exist. <a href="#forum">Back to the forum</a></p>`; return; }
    const st = { page: 0, list: [] };
    const canPost = C.session && (!cat.admin_only || isAdmin());
    root.innerHTML = `
      <p class="crumbs"><a href="#forum">Forum</a> ›</p>
      <section class="intro"><h1>${esc(cat.name)}</h1><p>${esc(cat.description || "")}</p></section>
      ${canPost ? `<p><button type="button" class="btn btn-primary" id="newThreadBtn">${cat.kind === "places" ? "Share a place" : "Start a thread"}</button></p><div id="threadFormBox"></div>`
        : !C.session ? needAccount("Sign in to start a thread.") : ""}
      <div id="threadListBox"></div>
      <p class="more"><button type="button" class="btn" id="threadsMore" hidden>Load more</button></p>`;
    const load = async () => {
      const { threads, more } = await C.threads({ category: cat.id, page: st.page });
      st.list.push(...threads);
      $("#threadListBox").innerHTML = threadList(st.list, cats, false);
      $("#threadsMore").hidden = !more;
    };
    await load();
    $("#threadsMore").onclick = e => act(e.currentTarget, () => { st.page++; return load(); });
    const nb = $("#newThreadBtn");
    if (nb) nb.onclick = () => { nb.hidden = true; threadForm($("#threadFormBox"), cat, null); };
  }
  function threadForm(box, cat, existing) {
    const t = existing || {};
    const places = cat.kind === "places";
    box.innerHTML = `<form class="panel stack thread-form">
      <label>${places ? "Title (e.g. Sunrise at Riffe Lake)" : "Title"}<input name="title" required minlength="3" maxlength="140" value="${esc(t.title || "")}"></label>
      ${places ? `<div class="two">
        <label>Place name<input name="place_name" maxlength="100" required value="${esc(t.place_name || "")}" placeholder="e.g. Mayfield Lake overlook"></label>
        <label>Region<input name="place_region" maxlength="100" value="${esc(t.place_region || "")}" placeholder="e.g. Lewis County, WA"></label>
        <label>Best time<input name="place_best_time" maxlength="100" value="${esc(t.place_best_time || "")}" placeholder="e.g. October mornings, blue hour"></label>
        <label>Map link (optional)<input name="place_map_url" type="url" maxlength="500" value="${esc(t.place_map_url || "")}" placeholder="https://maps…"></label>
      </div>` : ""}
      <label>${places ? "What makes it worth shooting? Access, parking, recipes that suit it…" : "Message"}<textarea name="body" rows="7" required maxlength="10000">${esc(t.body || "")}</textarea></label>
      ${places ? `<small class="field-note">Public places only. Don't post private homes, or exact locations of nests, dens or fragile sites.</small>` : ""}
      <p class="actions-row"><button class="btn btn-primary" type="submit">${existing ? "Save changes" : "Post"}</button><button type="button" class="btn" data-cancel>Cancel</button></p>
    </form>`;
    const f = $("form", box);
    f.title.focus();
    $("[data-cancel]", f).onclick = () => { box.innerHTML = ""; const nb = $("#newThreadBtn"); if (nb) nb.hidden = false; if (existing) renderForum(); };
    f.addEventListener("submit", e => {
      e.preventDefault();
      const fields = Object.fromEntries(["title", "body", "place_name", "place_region", "place_best_time", "place_map_url"]
        .filter(k => f[k]).map(k => [k, f[k].value.trim() || null]));
      if (fields.place_map_url && !/^https?:\/\/\S+$/i.test(fields.place_map_url)) return toast("The map link must start with https://");
      act($("button[type=submit]", f), async () => {
        if (existing) { await C.updateThread(existing.id, fields); renderForum(); }
        else { const { id } = await C.createThread({ ...fields, category_id: cat.id }); location.hash = `#t/${id}`; }
      }, existing ? "Saved" : "Posted");
    });
  }
  async function renderThread(root, id, cats) {
    const t = await C.thread(id);
    if (!t) { root.innerHTML = `<p class="empty">This thread doesn't exist or was removed. <a href="#forum">Back to the forum</a></p>`; return; }
    const cat = cats.find(c => c.id === t.category_id) || { id: t.category_id, name: "Forum" };
    const replies = await C.replies(id);
    const canReply = C.session && !(t.is_locked && !isAdmin());
    const place = t.place_name ? `<div class="place-card">
        <b>📍 ${esc(t.place_name)}</b>${t.place_region ? `<span>${esc(t.place_region)}</span>` : ""}
        ${t.place_best_time ? `<span>Best time: ${esc(t.place_best_time)}</span>` : ""}
        ${t.place_map_url ? `<a href="${esc(t.place_map_url)}" target="_blank" rel="noopener nofollow ugc">Open map ↗</a>` : ""}</div>` : "";
    root.innerHTML = `
      <p class="crumbs"><a href="#forum">Forum</a> › <a href="#forum/${esc(cat.id)}">${esc(cat.name)}</a> ›</p>
      <article class="thread">
        <h1>${esc(t.title)}</h1>
        <p class="t-flags">${t.is_pinned ? `<span class="pill">Pinned</span>` : ""}${t.is_locked ? `<span class="pill">Locked</span>` : ""}${t.is_hidden ? `<span class="pill warn">Hidden</span>` : ""}</p>
        <div class="msg panel" data-thread="${esc(t.id)}">
          ${byline(t.author, t.created_at, t.edited_at ? " · edited" : "")}
          ${place}
          <div class="msg-body">${rich(t.body)}</div>
          <span class="actions-row">
            ${thumbBtn("thread", t)}
            ${isMine(t.author_id) ? `<button type="button" class="linkish" data-cb-editthread>Edit</button><button type="button" class="linkish" data-cb-delthread>Delete</button>` : C.session ? `<button type="button" class="linkish" data-cb-report="thread:${esc(t.id)}">Report</button>` : ""}
            ${isAdmin() ? modButton("thread", t.id, t.is_pinned ? "unpin" : "pin") + modButton("thread", t.id, t.is_locked ? "unlock" : "lock") + modButton("thread", t.id, t.is_hidden ? "unhide" : "hide") : ""}
          </span>
        </div>
        <div id="threadEdit"></div>
        <h2 class="section-title">${replies.length} repl${replies.length === 1 ? "y" : "ies"}</h2>
        ${replies.map(r => `<div class="msg panel ${r.is_hidden ? "is-hidden" : ""}" data-reply="${esc(r.id)}">
          ${byline(r.author, r.created_at, r.edited_at ? " · edited" : "")}${r.is_hidden ? ` <span class="pill warn">Hidden</span>` : ""}
          <div class="msg-body">${rich(r.body)}</div>
          <span class="actions-row">
            ${thumbBtn("reply", r)}
            ${isMine(r.author_id) ? `<button type="button" class="linkish" data-cb-editreply>Edit</button><button type="button" class="linkish" data-cb-delreply>Delete</button>` : C.session ? `<button type="button" class="linkish" data-cb-report="reply:${esc(r.id)}">Report</button>` : ""}
            ${isAdmin() ? modButton("reply", r.id, r.is_hidden ? "unhide" : "hide") : ""}
          </span></div>`).join("")}
        ${canReply ? `<form class="panel stack" id="replyForm"><label>Your reply<textarea name="body" rows="4" maxlength="10000" required></textarea></label>
            <p><button class="btn btn-primary" type="submit">Reply</button></p></form>`
          : t.is_locked ? `<p class="muted">This thread is locked.</p>` : needAccount("Sign in to reply.")}
      </article>`;
    const rf = $("#replyForm", root);
    if (rf) rf.addEventListener("submit", e => {
      e.preventDefault();
      act($("button", rf), async () => { await C.reply(id, rf.body.value.trim()); await renderForum(); }, "Reply posted");
    });
    root.onclick = e => {
      const b = e.target.closest("button");
      if (!b) return;
      const d = b.dataset;
      if ("cbEditthread" in d) threadForm($("#threadEdit"), cat, t);
      else if ("cbDelthread" in d) { if (confirm("Delete this thread and all its replies?")) act(b, async () => { await C.deleteThread(id); location.hash = `#forum/${cat.id}`; }, "Thread deleted"); }
      else if ("cbDelreply" in d) { if (confirm("Delete this reply?")) act(b, async () => { await C.deleteReply(b.closest("[data-reply]").dataset.reply); await renderForum(); }); }
      else if ("cbEditreply" in d) {
        const box = b.closest("[data-reply]"), r = replies.find(x => x.id === box.dataset.reply), body = $(".msg-body", box);
        body.innerHTML = `<form class="stack"><textarea name="body" rows="4" maxlength="10000" required aria-label="Edit reply">${esc(r.body)}</textarea>
          <p class="actions-row"><button class="btn btn-small btn-primary" type="submit">Save</button><button class="btn btn-small" type="button" data-cancel>Cancel</button></p></form>`;
        const f = $("form", body);
        $("[data-cancel]", f).onclick = () => renderForum();
        f.addEventListener("submit", ev => { ev.preventDefault(); act($("button", f), async () => { await C.updateReply(r.id, f.body.value.trim()); await renderForum(); }, "Saved"); });
      }
    };
  }

  // ── Reports ──────────────────────────────────────────────────
  let reportTarget = null;
  const rd = $("#reportDialog");
  $("#reportForm").addEventListener("submit", e => {
    e.preventDefault();
    if (e.submitter && e.submitter.value === "cancel") return rd.close();
    const f = e.currentTarget;
    act($("button[type=submit]", f), async () => {
      await C.report(reportTarget.type, reportTarget.id, f.reason.value, f.details.value.trim());
      rd.close(); f.reset();
    }, "Thanks. The team will take a look.");
  });

  // ── Global clicks (recipe sharing, reports, moderation) ──────
  document.addEventListener("click", e => {
    const b = e.target.closest("[data-cb-share],[data-cb-unshare],[data-cb-report],[data-cb-mod],[data-cb-post-with],[data-ptab],[data-auth-tab],[data-copy-link]");
    if (!b) return;
    const d = b.dataset;
    if (d.authTab) { authTab = d.authTab; renderAccount(); return; }
    if (d.copyLink) { CB.copy(d.copyLink, "Link copied"); return; }
    if (d.ptab) { profileTab = d.ptab; renderProfile(); return; }
    if (d.cbShare) {
      const draft = CB.state.drafts.find(x => x.id === d.cbShare);
      if (!draft) return;
      act(b, async () => {
        toast("Sharing…");
        const id = await C.shareRecipe(draft);
        await loadShared();
        CB.openDetail(`c-${id}`);
      }, "Shared with the community");
    }
    else if (d.cbUnshare) {
      const r = CB.byId(d.cbUnshare);
      if (!r || !confirm("Stop sharing this recipe? Your draft stays on this device.")) return;
      act(b, async () => { await C.unshareRecipe(r.community.row); CB.closeDetail(); await loadShared(); }, "No longer shared");
    }
    else if (d.cbReport) {
      const [type, id] = d.cbReport.split(":");
      reportTarget = { type, id };
      $("#reportWhat").textContent = { thread: "this thread", reply: "this reply", post: "this post", comment: "this comment", recipe: "this recipe", profile: "this profile" }[type];
      if ($("#detail").open) $("#detail").close();
      rd.showModal();
    }
    else if (d.cbMod) {
      const [type, id, action] = d.cbMod.split(":");
      const note = action === "ban" ? prompt("Reason for the suspension (kept with the report log):") : null;
      if (action === "ban" && note === null) return;
      act(b, async () => {
        await C.moderate(type, id, action, note);
        if (type === "recipe") { CB.closeDetail(); await loadShared(); }
        else CB.onView(viewFor(location.hash) || "account");
      }, "Done");
    }
    else if (d.cbPostWith) {
      feedState.prefill = d.cbPostWith;
      CB.closeDetail();
      location.hash = "#feed";
    }
  });

  // ── Start ────────────────────────────────────────────────────
  let lastUser = "(not started)";
  function userChanged() {
    const uid = C.userId;
    if (uid === lastUser) return;
    lastUser = uid;
    checkTerms();
    if (uid) syncNow();
    loadShared();
  }
  // "Copy as code" in the recipe form is for admins adding recipes to the built-in library.
  const adminTools = () => { const el = $("#adminTools"); if (el) el.hidden = !isAdmin(); };
  C.onChange(() => {
    adminTools();
    renderHeader();
    userChanged();
    const v = viewFor(location.hash);
    if (v && v !== "legal") CB.onView(v);
  });
  adminTools();
  C.onSignedIn = () => { if (location.hash === "#account" && !C.recovering && me()) location.hash = `#u/${me().username}`; };

  renderHeader();
  C.init().then(() => {
    renderHeader();
    userChanged();
    if (C.recovering) location.hash = "#account";
    const v = viewFor(location.hash);
    if (v) CB.showView(v);
  }).catch(e => { console.error(e); toast(e.message); });
})();
