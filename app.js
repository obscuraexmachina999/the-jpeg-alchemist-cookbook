(() => {
  "use strict";

  // ── Reference data ──────────────────────────────────────────
  const FILM_SIMS = [
    "Provia", "Velvia", "Astia", "Classic Chrome", "Forte Chrome", "Reala Ace", "Pro Neg Hi", "Pro Neg Std",
    "Classic Neg", "Nostalgic Neg", "Eterna", "Eterna Bleach Bypass",
    "Acros", "Monochrome", "Sepia"
  ];
  const { SENSORS: SENSOR_GROUPS, PROCESSORS } = window.CAMERA_DB;
  const SENSORS = SENSOR_GROUPS.map(g => g.sensor);
  const findBody = window.CAMERA_DB.find;

  // Acros and Monochrome can carry a colour filter, stored as e.g. "Acros +R".
  const FILTERS = { Ye: "Yellow", R: "Red", G: "Green" };
  const SIM_CHOICES = FILM_SIMS.flatMap(s => ["Acros", "Monochrome"].includes(s)
    ? [s, ...Object.keys(FILTERS).map(f => `${s} +${f}`)] : [s]);
  const simLabel = s => { const m = /^(.*) \+(Ye|R|G)$/.exec(s || ""); return m ? `${m[1]} + ${FILTERS[m[2]]} filter` : s; };
  const baseSim = s => String(s || "").replace(/ \+(Ye|R|G)$/, "");
  // Which bodies have each film simulation (firmware can add some; the camera's menu has the final say).
  const SIM_BODIES = {
    "Classic Chrome": "X100T, X30, X-E2 and newer; the X-T1 by firmware update",
    "Acros": "X-Pro2, X-T2 and newer (X-Trans III onward)",
    "Eterna": "X-H1, X-T3 and newer",
    "Classic Neg": "X-Pro3, X100V, X-T4 and newer (not the X-T3 or X-T30)",
    "Eterna Bleach Bypass": "X-T4, X-S10, X-E4, X-T30 II and newer",
    "Nostalgic Neg": "X-H2S, X-H2, X-T5 and other current bodies, including the X-S20, X-M5 and X-T30 III",
    "Reala Ace": "X-T50 and newer; other X-Trans V bodies by firmware update",
    "Forte Chrome": "the X-T6"
  };

  const WB_OPTIONS = ["Auto", "Auto White Priority", "Auto Ambience Priority", "Daylight", "Shade",
    "Fluorescent 1", "Fluorescent 2", "Fluorescent 3", "Incandescent", "Underwater", "Custom",
    "2500K", "3200K", "4000K", "5000K", "5500K", "6000K", "6500K", "7500K", "10000K"];

  // THE RECIPE TEMPLATE: the order used on recipe pages and in "Copy settings".
  const TEMPLATE = [
    ["filmSimulation", "FilmSim Base"],
    ["grain", "Grain Effect"],
    ["colorChromeEffect", "Color Chrome Effect"],
    ["colorChromeFxBlue", "Color Chrome FX Blue"],
    ["whiteBalance", "White Balance"],
    ["wbShift", "White Balance Shift"],
    ["dynamicRange", "Dynamic Range"],
    ["highlight", "Highlights"],
    ["shadow", "Shadows"],
    ["color", "Color"],
    ["sharpness", "Sharpness"],
    ["clarity", "Clarity"],
    ["noiseReduction", "High-ISO NR"],
    ["exposureCompensation", "Exp Comp"]
  ];
  // Optional extras, shown only when a recipe uses them.
  const EXTRAS = [
    ["monochromaticColor", "Monochromatic Color"],
    ["dRangePriority", "D-Range Priority"],
    ["iso", "ISO"]
  ];

  // Editor form definition.
  const OPTS = {
    grain: ["", "Off", "Weak", "Strong"],
    grainSize: ["", "Small", "Large"],
    effect: ["", "Off", "Weak", "Strong"],
    dr: ["", "Auto", "DR100", "DR200", "DR400"],
    drp: ["", "Off", "Weak", "Strong", "Auto"],
    origin: ["original", "adapted"]
  };
  const BODY_NOTE = "All values should be based on camera body";

  // Older sensors have no Grain Effect, Color Chrome or Clarity controls.
  const LIMITED_SENSORS = new Set(["X-Trans I", "X-Trans II", "X-Trans II (2/3\")", "EXR-CMOS (2/3\")"]);
  const LIMITED_KEYS = ["grain", "grainEffect", "grainSize", "colorChromeEffect", "colorChromeFxBlue", "clarity"];
  const lacks = (r, key) => LIMITED_SENSORS.has(r.sensor) && LIMITED_KEYS.includes(key);

  // Film simulation -> its profile in the Guide
  const SIM_GUIDE = { "Classic Chrome": "g-classic-chrome", "Monochrome": "g-monochrome", "Monochrome +G": "g-monochrome-green",
    "Monochrome +R": "g-monochrome-red", "Monochrome +Ye": "g-monochrome-yellow", "Pro Neg Hi": "g-pro-neg-hi",
    "Pro Neg Std": "g-pro-neg-std", "Provia": "g-provia", "Sepia": "g-sepia", "Velvia": "g-velvia" };
  const GUIDE = window.GUIDE || [];
  const COLLECTIONS = window.COLLECTIONS || [];
  // Status: tested (from the book) · drafted (starting settings, not yet tested) · idea (no settings yet)
  const isDrafted = r => !!r.drafted && !r.draft;
  const isIdea = r => !!r.concept && !r.draft && !r.drafted;
  const statusRank = r => isIdea(r) ? 2 : isDrafted(r) ? 1 : 0;
  const pill = r => r.draft ? '<span class="pill draft">Draft</span>' : isIdea(r) ? '<span class="pill idea">Idea</span>'
    : isDrafted(r) ? '<span class="pill drafted" title="Drafted starting settings, not yet tested">Drafted</span>' : r.base ? '<span class="pill base">Base</span>' : "";
  // The base recipe for a film simulation, e.g. "Velvia" -> "base-velvia"
  const baseFor = sim => SIM_GUIDE[sim] && window.RECIPES.find(x => x.id === SIM_GUIDE[sim].replace(/^g-/, "base-"));
  const SETTING_KEYS = ["dynamicRange", "whiteBalance", "wbShiftRed", "wbShiftBlue", "highlight", "shadow", "color", "sharpness", "noiseReduction"];

  // Template labels -> glossary articles
  const TERM_GUIDE = { whiteBalance: "g-white-balance", wbShift: "g-wb-shift", dynamicRange: "g-dynamic-range",
    highlight: "g-highlight-tone", shadow: "g-shadow-tone", color: "g-color", sharpness: "g-sharpness",
    noiseReduction: "g-noise-reduction", exposureCompensation: "g-exposure-compensation", iso: "g-iso" };
  const FIELDS = [
    { group: "Recipe" },
    { key: "name", label: "Recipe Name", req: true, ph: "e.g. Harbour Light" },
    { key: "filmSimulation", label: "FilmSim Base", type: "select", options: SIM_CHOICES, labels: Object.fromEntries(SIM_CHOICES.map(s => [s, simLabel(s)])), req: true },
    { key: "body", label: "Camera body", type: "body" },
    { key: "sensor", label: "Sensor", type: "select", options: ["", ...SENSORS] },
    { key: "processor", label: "Processor", type: "select", options: ["", ...PROCESSORS] },
    { key: "otherCameras", label: "Also works on", type: "bodies" },
    { group: "Photos", note: "The first photo is the cover on the recipe card." },
    { key: "photos", type: "photos" },
    { group: "Settings", note: `${BODY_NOTE}.` },
    { key: "grainEffect", label: "Grain Effect", type: "select", options: OPTS.grain },
    { key: "grainSize", label: "Grain size", type: "select", options: OPTS.grainSize },
    { key: "colorChromeEffect", label: "Color Chrome Effect", type: "select", options: OPTS.effect },
    { key: "colorChromeFxBlue", label: "Color Chrome FX Blue", type: "select", options: OPTS.effect },
    { key: "whiteBalance", label: "White Balance", type: "datalist", options: WB_OPTIONS, ph: "Pick or type, e.g. 5200K" },
    { key: "wbShiftRed", label: "White Balance Shift: Red (−9 to +9)", type: "number", min: -9, max: 9 },
    { key: "wbShiftBlue", label: "White Balance Shift: Blue (−9 to +9)", type: "number", min: -9, max: 9 },
    { key: "dynamicRange", label: "Dynamic Range", type: "select", options: OPTS.dr },
    { key: "highlight", label: "Highlights (−2 to +4)", type: "number", min: -2, max: 4, step: 0.5 },
    { key: "shadow", label: "Shadows (−2 to +4)", type: "number", min: -2, max: 4, step: 0.5 },
    { key: "color", label: "Color (−4 to +4)", type: "number", min: -4, max: 4 },
    { key: "sharpness", label: "Sharpness (−4 to +4)", type: "number", min: -4, max: 4 },
    { key: "clarity", label: "Clarity (−5 to +5)", type: "number", min: -5, max: 5 },
    { key: "noiseReduction", label: "High-ISO NR (−4 to +4)", type: "number", min: -4, max: 4 },
    { key: "exposureCompensation", label: "Exp Comp", ph: "e.g. +1/3 to +2/3" },
    { group: "In the field" },
    { key: "lenses", label: "Lenses Used", type: "lenses" },
    { key: "adjustments", label: "Adjustments", type: "textarea", full: true, ph: "Tweaks for different light or situations" },
    { key: "notes", label: "Field Notes", type: "textarea", full: true },
    { group: "More (optional)" },
    { key: "monochromaticColor", label: "Monochromatic Color (e.g. WC +1, MG 0)" },
    { key: "dRangePriority", label: "D-Range Priority", type: "select", options: OPTS.drp },
    { key: "iso", label: "ISO (e.g. Auto, up to 6400)" },
    { key: "bestFor", label: "Best for" },
    { key: "tags", label: "Tags (comma separated)", list: true },
    { key: "origin", label: "Origin", type: "select", options: OPTS.origin, labels: { original: "My original", adapted: "Adapted from someone" } },
    { key: "credit", label: "Original creator (if adapted)" },
    { key: "creditUrl", label: "Link to original", type: "url" }

  ];

  // ── State ───────────────────────────────────────────────────
  const LS_FAVS = "fsr:favourites";
  const LS_DRAFTS = "fsr:drafts";
  const LS_LENSES = "fsr:lenses";
  const LS_DELETED = "fsr:deleted";   // ids of deleted drafts, so sync doesn't bring them back
  let storageWarning = false;
  const accountStore = AccountData.make({
    getItem: k => localStorage.getItem(k), setItem: (k, v) => localStorage.setItem(k, v),
    removeItem: k => localStorage.removeItem(k)
  }, () => { storageWarning = true; const el = document.getElementById("storageWarning"); if (el) el.hidden = false; });
  let accountScope = AccountData.GUEST, identityEpoch = 0;
  accountStore.snapshot(accountScope); // migrate only the matching legacy scope
  const load = (k, d) => accountStore.read(accountScope, k, d);
  const save = (k, v) => {
    accountStore.write(accountScope, k, v);
    if (window.CookBook && CookBook.onLocalChange) CookBook.onLocalChange(k);
  };

  const state = {
    favs: new Set(load(LS_FAVS, [])),
    drafts: load(LS_DRAFTS, []),
    lenses: load(LS_LENSES, []),
    deleted: load(LS_DELETED, []),
    community: [],      // recipes shared by members (filled in by community-ui.js)
    collection: "",
    guideId: "g-intro",
    editPhotos: [],
    editingId: null
  };

  const published = (Array.isArray(window.RECIPES) ? window.RECIPES : []).map((r, i) => ({
    ...r, id: r.id || slug(r.name) || `recipe-${i}`
  }));
  // Fill in sensor and processor from the first camera body when a recipe doesn't say.
  function withBody(r) {
    const b = findBody((r.cameras || [])[0]);
    if (!b) return r;
    return { ...r, sensor: r.sensor || b.sensor, processor: r.processor || b.processor || undefined };
  }
  const all = () => [...state.drafts.map(d => withBody({ ...d, draft: true })), ...published.map(withBody),
    ...state.community.map(withBody)];
  const byId = id => all().find(r => r.id === id);

  // ── Helpers ─────────────────────────────────────────────────
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  function slug(s) { return String(s || "").toLowerCase().normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/[\s_]+/g, "-"); }
  const signed = n => (typeof n === "number" ? (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : "0") : n);
  const isSet = v => v !== undefined && v !== null && v !== "";
  const safeUrl = u => (/^(https?:\/\/|\.?\/|images\/)/i.test(u || "") || /^[\w./-]+$/.test(u || "") ? u : "");

  function settingValue(r, key) {
    switch (key) {
      case "grain":
        if (!isSet(r.grainEffect)) return "";
        return r.grainEffect === "Off" || !r.grainSize ? r.grainEffect : `${r.grainEffect}, ${r.grainSize}`;
      case "wbShift":
        return isSet(r.wbShiftRed) || isSet(r.wbShiftBlue)
          ? `Red ${signed(+r.wbShiftRed || 0)} / Blue ${signed(+r.wbShiftBlue || 0)}` : "";
      case "filmSimulation":
        return simLabel(r.filmSimulation);
      default: {
        const v = r[key];
        return typeof v === "number" ? signed(v) : v;
      }
    }
  }

  const photosOf = r => [r.image, ...(r.photos || [])].filter(Boolean);
  const photoSrc = ref => PhotoStore.src(ref);

  const boxFor = r => FilmBox.render(r.filmSimulation, { wb: r.whiteBalance, iso: r.iso });

  function art(r) {
    const all = photosOf(r).map(photoSrc).filter(Boolean);
    const img = all[0];
    const style = img ? `background-image:url('${esc(img)}')` : `--tint:${FilmBox.tint(r.filmSimulation)}`;
    return `<div class="art${img ? " has-photo" : ""}" style="${style}">${boxFor(r)}${all.length > 1 ? `<span class="ph-count">${all.length} photos</span>` : ""}`;
  }

  // Recipe page header: a photo viewer when there are photos, else the film box.
  function hero(r) {
    const pics = photosOf(r).map(photoSrc).filter(Boolean);
    if (!pics.length) return `<div class="art detail-hero" style="--tint:${FilmBox.tint(r.filmSimulation)}">${boxFor(r)}`;
    return `<div class="art detail-hero has-photo photo-hero">
      <img id="heroImg" src="${esc(pics[0])}" alt="${esc(r.name)}, photo 1 of ${pics.length}">${boxFor(r)}`;
  }
  function gallery(r) {
    const pics = photosOf(r).map(photoSrc).filter(Boolean);
    if (pics.length < 2) return "";
    return `<div class="gallery" role="group" aria-label="Photos">${pics.map((u, i) =>
      `<button type="button" class="thumb" data-photo="${i}" aria-pressed="${i === 0}" aria-label="Show photo ${i + 1}"><img src="${esc(u)}" alt=""></button>`).join("")}</div>`;
  }

  // Recipes written on bodies without Grain / Color Chrome / Clarity: tell newer-body owners how to match.
  // "Needs Classic Neg (X100V…). Without it, use Classic Chrome." plus links to related recipes.
  function simNote(r) {
    const sim = baseSim(r.filmSimulation), where = SIM_BODIES[sim];
    const parts = [];
    if (where && !r.base) parts.push(`Uses <b>${esc(simLabel(sim))}</b>, found on ${esc(where)}.`);
    if (r.fallback) parts.push(`No ${esc(simLabel(sim))} on your camera? Use <b>${esc(simLabel(r.fallback))}</b> instead and keep the other settings.`);
    const see = (r.seeAlso || []).map(byId).filter(Boolean);
    if (see.length) parts.push(`${r.cameras && LIMITED_SENSORS.has(r.sensor) ? "On a newer body, also try" : "Also see"} ${see.map(x => `<button type="button" class="linkish" data-open="${esc(x.id)}">${esc(x.name)}</button>`).join(", ")}${see.some(x => x.cameras && x.cameras[0]) ? ` (written on ${esc(see[0].cameras[0])})` : ""}.`);
    return parts.length ? `<p class="sim-note">${parts.join(" ")}</p>` : "";
  }
  function compatNote(r) {
    if (r.base || !LIMITED_SENSORS.has(r.sensor)) return "";
    const body = (r.cameras || [])[0];
    return `<p class="compat-note">Written on ${body ? `an ${esc(body)}` : `an ${esc(r.sensor)} camera`}. On newer X Series bodies, set Grain, Color Chrome, Color Chrome FX Blue and Clarity to Off or 0 to match, or add them to taste.</p>`;
  }

  function bodyLine(r) {
    const cams = r.cameras || [];
    if (!cams.length) return "";
    const main = [cams[0], r.sensor, r.processor].filter(Boolean).join(" · ");
    return cams.length > 1 ? `${main} (also works on ${cams.slice(1).join(", ")})` : main;
  }

  // Plain text in the recipe-journal template.
  function recipeAsText(r) {
    const val = k => { const v = settingValue(r, k); return isSet(v) ? v : lacks(r, k) ? `Not on ${(r.cameras || [])[0] || "this camera"}` : ""; };
    const lines = [`Recipe Name: ${r.name}`];
    if (isIdea(r)) lines.push("(Idea: settings not written yet)");
    if (isDrafted(r)) lines.push("(Drafted starting point: not yet tested, adjust to taste)");
    TEMPLATE.forEach(([k, label]) => lines.push(`${label}: ${val(k)}`));
    if (r.fallback) lines.push(`Fallback simulation: ${simLabel(r.fallback)}`);
    EXTRAS.forEach(([k, label]) => { if (val(k)) lines.push(`${label}: ${val(k)}`); });
    lines.push("", `Lenses Used: ${(r.lenses || []).join(", ")}`, `Adjustments: ${r.adjustments || ""}`,
      "", "", "Field Notes:", r.notes || "", "",
      `(${BODY_NOTE}${bodyLine(r) ? `: ${bodyLine(r)}` : ""})`);
    if (r.origin === "adapted" && r.credit) lines.push(`Recipe by ${r.credit}`);
    return lines.join("\n").replace(/\n{4,}/g, "\n\n\n");
  }

  function toast(msg) {
    const t = $("#toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toast.t);
    toast.t = setTimeout(() => t.classList.remove("show"), 1800);
  }

  async function copy(text, msg) {
    try { await navigator.clipboard.writeText(text); }
    catch {
      const ta = Object.assign(document.createElement("textarea"), { value: text });
      document.body.append(ta); ta.select(); document.execCommand("copy"); ta.remove();
    }
    toast(msg);
  }

  // ── Filters ─────────────────────────────────────────────────
  function fillSelect(el, values) {
    values.forEach(v => el.append(new Option(v, v)));
  }

  // <optgroup> per sensor, newest first.
  function bodyOptions(selected = "", { mine = true } = {}) {
    const known = findBody(selected);
    const extra = selected && !known ? `<option value="${esc(selected)}" selected>${esc(selected)}</option>` : "";
    // Your cameras (from My gear) first; the selection is marked there so the select shows it once.
    const owned = mine ? myBodies().map(b => b.name).filter(findBody) : [];
    const sel = m => known && known.model === m;
    const inOwned = owned.some(sel);
    const yours = owned.length ? `<optgroup label="Your cameras">${owned.map(m =>
      `<option value="${esc(m)}"${sel(m) ? " selected" : ""}>${esc(m)}</option>`).join("")}</optgroup>` : "";
    return extra + yours + SENSOR_GROUPS.map(g => `<optgroup label="${esc(g.sensor)} · ${esc(g.detail)}">${g.bodies.map(([m]) =>
      `<option value="${esc(m)}"${sel(m) && !inOwned ? " selected" : ""}>${esc(m)}</option>`).join("")}</optgroup>`).join("");
  }

  function buildFilters() {
    const recipes = all();
    const sims = FILM_SIMS;
    const custom = [...new Set(recipes.map(r => r.sensor).filter(s => s && !SENSORS.includes(s)))];
    const sensors = [...SENSORS, ...custom];
    const bodyEl = $("#filterBody"), keepBody = bodyEl.value;
    bodyEl.innerHTML = `<option value="">All camera bodies</option>${bodyOptions(keepBody)}`;
    const simEl = $("#filterSim"), senEl = $("#filterSensor");
    const keepSim = simEl.value, keepSen = senEl.value;
    simEl.length = 1; senEl.length = 1;
    fillSelect(simEl, sims); fillSelect(senEl, sensors);
    simEl.value = sims.includes(keepSim) ? keepSim : "";
    senEl.value = sensors.includes(keepSen) ? keepSen : "";

    renderGuide();
    const colls = [...new Set(recipes.map(r => r.draft ? "My drafts" : r.collection).filter(Boolean))];
    if (state.collection && !colls.includes(state.collection)) state.collection = "";
    $("#tagbar").innerHTML = ["", ...colls].map(c => {
      const n = c ? recipes.filter(r => (r.draft ? "My drafts" : r.collection) === c).length : recipes.length;
      return `<button type="button" class="chip" data-coll="${esc(c)}" aria-pressed="${state.collection === c}">${esc(c || "All")} <span class="chip-n">${n}</span></button>`;
    }).join("");
    renderCollInfo();
    const drafted = recipes.filter(isDrafted).length, ideas = recipes.filter(isIdea).length;
    const members = recipes.filter(r => r.community).length, mine = recipes.filter(r => r.draft).length;
    $("#stats").textContent = [`${recipes.length - drafted - ideas - members - mine} tested`, drafted && `${drafted} drafted, needs testing`,
      ideas && `${ideas} ideas with settings to come`, members && `${members} shared by members`, `${colls.length} collections`].filter(Boolean).join(" · ");
  }

  function filtered() {
    const q = $("#search").value.trim().toLowerCase();
    const sim = $("#filterSim").value, sensor = $("#filterSensor").value, status = $("#filterStatus").value;
    const list = all().filter(r => {
      if (sim && baseSim(r.filmSimulation) !== sim) return false;
      if (sensor && r.sensor !== sensor) return false;
      const body = $("#filterBody").value;
      if (body && !(r.cameras || []).some(c => c.toLowerCase() === body.toLowerCase())) return false;
      if (status && status !== ["ready", "drafted", "idea"][statusRank(r)]) return false;
      if (state.collection && (r.draft ? "My drafts" : r.collection) !== state.collection) return false;
      if (q) {
        const hay = [r.name, simLabel(r.filmSimulation), r.sensor, r.processor, r.credit, r.bestFor, r.notes, r.adjustments, r.tagline, r.collection,
          ...(r.goodFor || []), ...(r.character || []), ...(r.palette || []),
          ...(r.tags || []), ...(r.cameras || []), ...(r.lenses || [])]
          .join(" ").toLowerCase();
        if (!q.split(/\s+/).every(w => hay.includes(w))) return false;
      }
      return true;
    });
    const sort = $("#sort").value;
    const name = (a, b) => a.name.localeCompare(b.name);
    const order = new Map(all().map((r, i) => [r.id, i]));
    const book = (a, b) => order.get(a.id) - order.get(b.id);
    list.sort({
      book,
      ready: (a, b) => (statusRank(a) - statusRank(b)) || book(a, b),
      name,
      sim: (a, b) => a.filmSimulation.localeCompare(b.filmSimulation) || name(a, b),
      favs: (a, b) => (state.favs.has(b.id) - state.favs.has(a.id)) || name(a, b)
    }[sort] || book);
    return list;
  }

  function renderCollInfo() {
    const c = [...COLLECTIONS, COMMUNITY_COLLECTION].find(x => x.name === state.collection);
    const el = $("#collInfo");
    el.hidden = !c;
    if (c) el.innerHTML = `<h2>${esc(c.title)}</h2><p>${esc(c.about)}</p>${c.tip ? `<p class="coll-tip">${esc(c.tip)}</p>` : ""}`;
  }

  const COMMUNITY_COLLECTION = { name: "Community", title: "Shared by members",
    about: "Recipes published by CookBook members. Tap a name to see the member's profile, photos and other recipes.",
    tip: "Made something you love? Open one of your drafts and choose Share publicly." };

  // ── Film simulation guide ───────────────────────────────────
  function renderGuide() {
    const recipes = all();
    const current = $("#filterSim").value;
    $("#sims").innerHTML = FILM_SIMS.map(sim => {
      const n = recipes.filter(r => baseSim(r.filmSimulation) === sim).length;
      return `<button type="button" class="sim${n ? "" : " none"}" data-sim="${esc(sim)}" aria-pressed="${current === sim}">
        ${FilmBox.render(sim, { label: sim })}
        <b>${esc(sim)}</b>
        <span class="n">${n ? `${n} recipe${n === 1 ? "" : "s"}` : "No recipes yet"}</span>
        <span class="about">${esc(FilmBox.ABOUT[sim] || "")}</span>
      </button>`;
    }).join("");
  }

  // ── My gear ──────────────────────────────────────────────
  // Cameras and lenses share one list (stored and synced under fsr:lenses so existing
  // lists and accounts carry over). Cameras have kind: "body"; anything else is a lens.
  const isBody = g => g.kind === "body";
  function myBodies() { return state.lenses.filter(isBody); }
  function myLenses() { return state.lenses.filter(g => !isBody(g)); }
  const gearId = () => `l${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const gearCount = () => { $("#lensCount").textContent = state.lenses.length || ""; };
  const saveLenses = () => { save(LS_LENSES, state.lenses); gearCount(); };
  const lensUses = name => all().filter(r => (r.lenses || []).some(l => l.toLowerCase() === name.toLowerCase())).length;
  const bodyUses = name => all().filter(r => (r.cameras || []).some(c => c.toLowerCase() === name.toLowerCase())).length;

  function gearItem(g) {
    const body = isBody(g);
    const what = body ? "camera" : "lens";
    if (g.id === state.editingLens) return `
      <li class="lens editing">
        ${body ? `<b class="gear-name">${esc(g.name)}</b>` : `<input data-lens-name value="${esc(g.name)}" aria-label="Lens name">`}
        <input data-lens-note value="${esc(g.note || "")}" placeholder="Note (optional)" aria-label="Note">
        <div class="lens-actions"><button type="button" class="btn btn-primary" data-lens-save="${g.id}">Save</button>
        <button type="button" class="btn" data-lens-cancel>Cancel</button></div>
      </li>`;
    const n = body ? bodyUses(g.name) : lensUses(g.name);
    const info = body ? findBody(g.name) : null;
    const spec = info ? [info.sensor, info.processor].filter(Boolean).join(" · ") : "";
    const list = body ? myBodies() : null;
    return `
      <li class="lens">
        <div><b>${esc(g.name)}</b>${body && list[0] === g ? ' <span class="pill">Main</span>' : ""}
          ${spec ? `<p class="gear-spec">${esc(spec)}</p>` : ""}${g.note ? `<p>${esc(g.note)}</p>` : ""}</div>
        <div class="lens-actions">
          ${n ? `<button type="button" class="linkish" data-${body ? "body" : "lens"}-recipes="${esc(g.name)}">${n} recipe${n === 1 ? "" : "s"}</button>` : '<span class="muted">No recipes yet</span>'}
          ${body && list[0] !== g ? `<button type="button" class="btn" data-body-main="${g.id}">Make main</button>` : ""}
          <button type="button" class="btn" data-lens-edit="${g.id}" aria-label="Edit ${esc(g.name)}">Edit</button>
          <button type="button" class="btn" data-lens-remove="${g.id}" aria-label="Remove ${what} ${esc(g.name)}">Remove</button>
        </div>
      </li>`;
  }

  function renderLenses() {
    gearCount();
    const sel = $("#bodyInput"), keep = sel.value;
    sel.innerHTML = `<option value="">Choose your camera…</option>${bodyOptions(keep, { mine: false })}`;
    const bodies = myBodies(), lenses = myLenses();
    $("#bodyList").innerHTML = bodies.length ? bodies.map(gearItem).join("")
      : `<li class="empty">No cameras yet. Pick the bodies you shoot with above.</li>`;
    $("#lensList").innerHTML = lenses.length ? lenses.map(gearItem).join("")
      : `<li class="empty">No lenses yet. Add the ones in your bag above.</li>`;
    $("#copyLensesBtn").hidden = !state.lenses.length;
  }

  function addBody(name, note) {
    if (!name) return;
    if (myBodies().some(b => b.name.toLowerCase() === name.toLowerCase())) { toast("Already in your cameras"); return; }
    state.lenses.push({ id: gearId(), kind: "body", name, note });
    saveLenses(); renderLenses(); buildFilters();
    toast(`Added ${name}`);
  }

  function addLenses(text, note) {
    const names = text.split(/[\n;]+/).map(x => x.trim()).filter(Boolean);
    let added = 0;
    names.forEach(name => {
      if (myLenses().some(l => l.name.toLowerCase() === name.toLowerCase())) return;
      state.lenses.push({ id: gearId(), name, note: names.length === 1 ? note : "" });
      added++;
    });
    saveLenses(); renderLenses();
    toast(added ? `Added ${added} lens${added === 1 ? "" : "es"}` : "Already in your list");
  }

  function renameLens(id, name, note) {
    const l = state.lenses.find(x => x.id === id);
    if (!l || !name) return;
    const old = l.name;
    Object.assign(l, { name, note });
    // keep your drafts pointing at the renamed lens
    if (!isBody(l) && old !== name) {
      state.drafts.forEach(d => { if (d.lenses) d.lenses = d.lenses.map(x => x.toLowerCase() === old.toLowerCase() ? name : x); });
      save(LS_DRAFTS, state.drafts);
    }
    state.editingLens = null;
    saveLenses(); renderLenses();
  }

  function gearAsText() {
    const line = g => g.note ? `${g.name} (${g.note})` : g.name;
    const b = myBodies(), l = myLenses();
    return [b.length && ["Cameras", ...b.map(line)].join("\n"), l.length && ["Lenses", ...l.map(line)].join("\n")].filter(Boolean).join("\n\n");
  }

  const VIEWS = ["recipes", "feed", "forum", "gear", "guide", "about", "account", "profile", "legal"];
  // Which view a URL hash belongs to ("" = a recipe or nothing).
  const hashView = h => /^#g-/.test(h) ? "guide" : h === "#about" ? "about" : h === "#gear" ? "gear" : h === "#feed" ? "feed"
    : /^#(forum|t\/)/.test(h) ? "forum" : h === "#account" ? "account" : /^#u\//.test(h) ? "profile" : /^#legal/.test(h) ? "legal" : "";
  const VIEW_HASH = { about: "#about", gear: "#gear", feed: "#feed", forum: "#forum", account: "#account" };
  function showView(view, { fromTab = false } = {}) {
    VIEWS.forEach(v => { const el = $(`#view${v[0].toUpperCase()}${v.slice(1)}`); if (el) el.hidden = v !== view; });
    const tab = view === "profile" || view === "legal" ? "" : view;
    document.querySelectorAll("[data-view]").forEach(b => b.setAttribute("aria-current", b.dataset.view === tab ? "page" : "false"));
    const hv = hashView(location.hash);
    if (hv && hv !== view) history.replaceState(null, "", location.pathname + location.search);
    if (VIEW_HASH[view] && (fromTab || !hv)) history.replaceState(null, "", VIEW_HASH[view]);
    if (view === "gear") renderLenses();
    if (view === "guide") renderGuidePage();
    if (window.CookBook && CookBook.onView) CookBook.onView(view);
    window.scrollTo({ top: 0 });
  }

  // ── Guide ───────────────────────────────
  // Highlight the current guide search inside already-escaped text.
  function hl(text) {
    const e = esc(text), q = state.guideQuery;
    if (!q || q.length < 2) return e;
    const re = new RegExp(`(${esc(q).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`, "gi");
    return e.replace(re, "<mark>$1</mark>");
  }
  // A list item that names a guide article or a recipe becomes a link.
  function autoLink(text) {
    const t = text.replace(/\s+Recipe$/i, "").trim().toLowerCase();
    const art = GUIDE.flatMap(s => s.articles).find(a => a.title.toLowerCase() === t
      || a.title.toLowerCase().replace(/\s*\(.*\)$/, "") === t || a.title.toLowerCase().replace(/\+/g, " + ") === t.replace(/\s*\+\s*/g, " + "));
    if (art) return `<button type="button" class="linkish" data-guide="${art.id}">${hl(text)}</button>`;
    const rec = window.RECIPES.find(r => r.name.toLowerCase() === t || r.name.toLowerCase() === t.replace(/^kodak /, ""));
    if (rec) return `<button type="button" class="linkish" data-open="${esc(rec.id)}">${hl(text)}</button>`;
    return hl(text);
  }

  function renderBlocks(blocks, links = false) {
    return blocks.map(b => {
      switch (b.t) {
        case "h": return `<h4>${hl(b.x)}</h4>`;
        case "p": return `<p>${hl(b.x)}</p>`;
        case "quote": return `<blockquote>${hl(b.x)}</blockquote>`;
        case "tip": return `<aside class="tip"><b>Tip</b>${hl(b.x)}</aside>`;
        case "ul": return `<ul>${b.items.map(x => `<li>${links ? autoLink(x) : hl(x)}</li>`).join("")}</ul>`;
        case "table": return `<div class="scroll"><table><thead><tr>${b.rows[0].map(c => `<th>${esc(c)}</th>`).join("")}</tr></thead>
          <tbody>${b.rows.slice(1).map(r => `<tr>${r.map(c => `<td>${/^[★☆]+$/.test(c) ? `<span class="stars">${"★".repeat((c.match(/★/g) || []).length)}<span>${"★".repeat((c.match(/☆/g) || []).length)}</span></span>` : esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
        case "flow": return `<ol class="flow">${b.steps.map(([t, sub]) => `<li><b>${esc(t)}</b>${sub.length ? `<ul>${sub.map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}</li>`).join("")}</ol>`;
        default: return "";
      }
    }).join("");
  }
  const articleText = a => [a.title, a.lead, ...a.blocks.flatMap(b => b.x ? [b.x] : b.items || (b.rows || []).flat() || [])].join(" ").toLowerCase();

  function renderGuideNav(current) {
    const q = (state.guideQuery || "").toLowerCase();
    let hits = 0;
    const html = GUIDE.map(s => {
      const arts = s.articles.filter(x => !q || articleText(x).includes(q));
      hits += arts.length;
      return arts.length ? `<div class="gn-sec"><h3>${esc(s.section)}</h3>${arts.map(x => {
        const n = q ? articleText(x).split(q).length - 1 : 0;
        return `<button type="button" data-guide="${x.id}" aria-current="${x.id === current ? "page" : "false"}">${esc(x.title)}${n ? ` <span class="chip-n">${n}</span>` : ""}</button>`;
      }).join("")}</div>` : "";
    }).join("");
    $("#guideNavList").innerHTML = html || `<p class="muted">Nothing matches “${esc(state.guideQuery)}”.</p>`;
    return hits;
  }

  const guideArticle = id => GUIDE.flatMap(s => s.articles).find(a => a.id === id);

  function renderGuidePage() {
    const a = guideArticle(state.guideId) || GUIDE[0]?.articles[0];
    if (!a) { $("#guideArticle").innerHTML = "<p>No guide loaded.</p>"; return; }
    state.guideId = a.id;
    renderGuideNav(a.id);
    $("#guideSelect").innerHTML = GUIDE.map(s => `<optgroup label="${esc(s.section)}">${s.articles.map(x =>
      `<option value="${x.id}"${x.id === a.id ? " selected" : ""}>${esc(x.title)}</option>`).join("")}</optgroup>`).join("");
    const sim = Object.keys(SIM_GUIDE).find(k => SIM_GUIDE[k] === a.id);
    const n = sim ? all().filter(r => r.filmSimulation === sim).length : 0;
    const from = state.guideFrom && byId(state.guideFrom);
    const base = sim && baseFor(sim);
    $("#guideArticle").innerHTML = `${from ? `<p class="back"><button type="button" class="linkish" data-open="${esc(from.id)}">← Back to ${esc(from.name)}</button></p>` : ""}
      <h1>${hl(a.title)}</h1>${a.lead ? `<p class="lead">${hl(a.lead)}</p>` : ""}${renderBlocks(a.blocks, true)}
      ${base ? `<p><button type="button" class="btn" data-open="${base.id}">Open the ${esc(base.name)} recipe</button></p>` : ""}
      ${sim ? `<p><button type="button" class="btn btn-primary" data-sim-recipes="${esc(sim)}">See ${n} recipe${n === 1 ? "" : "s"} using ${esc(simLabel(sim))}</button></p>` : ""}`;
    history.replaceState(null, "", `#${a.id}`);
  }

  function openGuide(id) {
    state.guideId = id;
    if ($("#detail").open) {
      const fav = $("#detailBody [data-fav]");
      state.guideFrom = fav ? fav.dataset.fav : null;
      $("#detail").close();
    } else if (!$("#viewGuide").hidden) { /* moving within the guide: keep the back link */ }
    else state.guideFrom = null;
    showView("guide");
  }

  // ── Rendering ───────────────────────────────────────────────
  function render() {
    const list = filtered();
    const total = all().length;
    $("#count").textContent = list.length === total
      ? `${total} recipe${total === 1 ? "" : "s"}`
      : `Showing ${list.length} of ${total}`;

    $("#grid").innerHTML = list.length ? list.map(r => `
      <article class="card" tabindex="0" role="button" data-open="${esc(r.id)}" aria-label="Open ${esc(r.name)}">
        ${art(r)}</div>
        <button type="button" class="icon-btn fav" data-fav="${esc(r.id)}" aria-pressed="${state.favs.has(r.id)}"
          aria-label="${state.favs.has(r.id) ? "Remove from" : "Add to"} favourites">${state.favs.has(r.id) ? "★" : "☆"}</button>
        <div class="card-body">
          <h2 class="card-title"><span>${esc(r.name)}</span>${pill(r)}</h2>
          <p class="card-meta">${esc([simLabel(r.filmSimulation), (r.cameras || [])[0] || r.sensor, r.collection].filter(Boolean).join(" · "))}</p>
          ${r.tagline || r.bestFor ? `<p class="card-meta clamp">${esc(r.tagline || r.bestFor)}</p>` : ""}
          ${(r.tags || []).length ? `<div class="card-tags">${r.tags.map(t => `<span class="tag">${esc(t)}</span>`).join("")}</div>` : ""}
        </div>
      </article>`).join("")
      : `<div class="empty">No recipes match. Try clearing a filter.</div>`;
  }

  function openDetail(id, { push = true } = {}) {
    const r = byId(id);
    if (!r) return;
    const cam = (r.cameras || [])[0] || "this camera";
    const term = (label, k) => {
      const g = k === "filmSimulation" ? SIM_GUIDE[r.filmSimulation] : TERM_GUIDE[k];
      return g ? `<button type="button" class="term" data-guide="${esc(g)}" title="What is ${esc(label)}?">${esc(label)}</button>` : esc(label);
    };
    const row = (label, v, k) => isSet(v) ? `<div><dt>${term(label, k)}</dt><dd>${esc(v)}</dd></div>`
      : `<div><dt>${term(label, k)}</dt><dd class="unset">${lacks(r, k) ? `Not on ${esc(cam).replace(/-/g, "\u2011")}` : "—"}</dd></div>`;
    const rows = TEMPLATE.map(([k, label]) => row(label, settingValue(r, k), k)).join("")
      + EXTRAS.map(([k, label]) => isSet(settingValue(r, k)) ? row(label, settingValue(r, k), k) : "").join("");
    const section = (title, body) => body ? `<div class="detail-section"><h3>${title}</h3>${body}</div>` : "";
    const para = t => t ? `<p class="prose">${esc(t)}</p>` : "";
    const ul = (items, cls = "") => (items || []).length ? `<ul class="${cls}">${items.map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : "";
    const chips = items => (items || []).length ? `<div class="card-tags">${items.map(x => `<span class="tag">${esc(x)}</span>`).join("")}</div>` : "";
    const stars = v => { const n = Math.max(0, Math.min(5, Math.round(Number(v)) || 0));
      return `<span class="stars" aria-label="${n} out of 5">${"★".repeat(n)}<span>${"★".repeat(5 - n)}</span></span>`; };
    const starTable = rowsIn => !Array.isArray(rowsIn) ? "" : `<div class="star-grid">${rowsIn.filter(Array.isArray).map(([k, n]) => `<div><span>${esc(k)}</span>${stars(n)}</div>`).join("")}</div>`;
    const listBlock = o => o ? `<p>${esc(o.intro)}</p>${ul(o.points)}${o.outro ? `<p>${esc(o.outro)}</p>` : ""}` : "";
    const guideId = r.guide || SIM_GUIDE[r.filmSimulation];
    const character = [["Color", r.palette], ["Contrast", r.contrast], ["Character", r.character]].filter(([, v]) => (v || []).length);
    const profile = r.profile ? Object.entries(r.profile) : [];
    const credit = r.community ? `Shared by <a href="#u/${esc(r.community.username)}">${esc(r.community.name)}</a>`
      : r.origin === "adapted" && r.credit
      ? `Recipe by ${/^https?:\/\/[^\s"'<>]+$/i.test(r.creditUrl || "") ? `<a href="${esc(r.creditUrl)}" target="_blank" rel="noopener nofollow">${esc(r.credit)}</a>` : esc(r.credit)}`
      : r.author ? `By ${esc(r.author)}` : "";

    $("#detailBody").innerHTML = `
      ${hero(r)}
        <button type="button" class="icon-btn fav-big" data-fav="${esc(r.id)}" aria-pressed="${state.favs.has(r.id)}" aria-label="Favourite">${state.favs.has(r.id) ? "★" : "☆"}</button>
        <button type="button" class="icon-btn" data-close aria-label="Close">×</button>
      </div>
      ${gallery(r)}
      <div class="detail-content">
        <h2>${esc(r.name)} ${pill(r)}</h2>
        <p class="detail-sub">${[r.collection ? `${esc(r.collection)} collection` : "", credit, esc(r.sensor)].filter(Boolean).join(" · ")}</p>
        ${r.tagline ? `<p class="tagline">${esc(r.tagline)}</p>` : ""}
        ${r.base ? `<p class="base-note">This is a <b>base recipe</b>: ${esc(simLabel(r.filmSimulation))} straight out of the camera, with every tone adjustment at 0 and white balance on Auto. The other recipes are built on top of it.</p>` : ""}
        ${simNote(r)}
        ${!r.base && baseFor(r.filmSimulation) ? `<p class="built-on">Built on <button type="button" class="linkish" data-open="${baseFor(r.filmSimulation).id}">${esc(baseFor(r.filmSimulation).name)}</button></p>` : ""}
        ${isIdea(r) ? `<p class="idea-note">This recipe is an idea: its look is described below, but its settings haven't been written yet. Tap <b>Write the settings</b> to work them out on your camera and save them as a draft.</p>` : ""}
        ${isDrafted(r) ? `<p class="drafted-note"><b>Drafted starting point.</b> These settings were worked out from the look described below and the ${esc(simLabel(r.filmSimulation))} base. They haven't been tested on a camera yet: shoot a few frames, then tap <b>Test and adjust</b> to save your version.${r.draftWhy ? `<span class="why">${esc(r.draftWhy)}</span>` : ""}</p>` : ""}
        <dl class="settings">${rows}</dl>
        ${compatNote(r)}
        <p class="body-note">${esc(BODY_NOTE)}${bodyLine(r) ? `: <b>${esc(bodyLine(r))}</b>` : "."}</p>
        ${section("Lenses Used", (r.lenses || []).length ? chips(r.lenses) + para(r.lensNote) : "")}
        ${section("Adjustments", para(r.adjustments))}
        ${section("Field Notes", para(r.notes))}
        ${character.length || profile.length ? `<div class="detail-section"><h3>The look</h3>
          ${profile.length ? `<p class="profile">${profile.map(([k, v]) => `<span><small>${esc(k)}</small>${esc(v)}</span>`).join("")}</p>` : ""}
          <div class="cols">${character.map(([k, v]) => `<div><h4>${esc(k)}</h4>${ul(v)}</div>`).join("")}</div></div>` : ""}
        ${section("Mood", chips(r.tags))}
        ${section("Best for", (r.goodFor || []).length ? chips(r.goodFor) : para(r.bestFor))}
        ${section("Best light", (r.lighting || []).length ? starTable(r.lighting) : "")}
        ${(r.strengths || []).length || (r.avoid || []).length ? `<div class="detail-section cols">
          ${(r.strengths || []).length ? `<div><h3>Strengths</h3>${ul(r.strengths)}</div>` : ""}
          ${(r.avoid || []).length ? `<div><h3>Not ideal for</h3>${ul(r.avoid)}${para(r.avoidNote)}</div>` : ""}</div>` : ""}
        ${section("Compared with the base simulation", listBlock(r.compare))}
        ${section("How to shoot it", listBlock(r.howto))}
        ${section("Ratings", (r.ratings || []).length ? starTable(r.ratings) : "")}
        ${(r.story || []).length ? `<details class="story"><summary>The story behind it</summary>${renderBlocks(r.story)}</details>` : ""}
        ${guideId ? `<p class="guide-link"><button type="button" class="linkish" data-guide="${esc(guideId)}">${r.base ? "Read the full profile" : `About ${esc(simLabel(r.filmSimulation))}`} in the Guide →</button></p>` : ""}
      </div>
      <div class="modal-actions">
        <button type="button" class="btn btn-primary" data-copy-text="${esc(r.id)}">Copy settings</button>
        ${r.draft ? "" : `<button type="button" class="btn" data-share="${esc(r.id)}">Copy link</button>`}
        <span class="spacer"></span>
        ${window.CookBook && CookBook.detailActions ? CookBook.detailActions(r) : ""}
        ${r.draft ? `<button type="button" class="btn" data-edit="${esc(r.id)}">Edit draft</button>` : `<button type="button" class="btn" data-duplicate="${esc(r.id)}">${isIdea(r) ? "Write the settings" : isDrafted(r) ? "Test and adjust" : "Use as starting point"}</button>`}
      </div>`;
    const dlg = $("#detail");
    if (!dlg.open) dlg.showModal();
    dlg.scrollTop = 0;
    if (push && !r.draft) history.replaceState(null, "", `#${encodeURIComponent(r.id)}`);
  }

  function closeDetail() {
    $("#detail").close();
  }

  // ── Editor ──────────────────────────────────────────────────
  function openEditor(recipe = null, { asCopy = false } = {}) {
    state.editingId = recipe && !asCopy ? recipe.id : null;
    $("#editorTitle").textContent = state.editingId ? "Edit draft" : "New recipe";
    const del = $("#deleteDraftBtn");
    del.hidden = !state.editingId;
    delete del.dataset.armed;
    del.textContent = "Delete draft";
    const r = recipe ? { ...recipe, ...(asCopy ? { name: recipe.concept ? recipe.name : `${recipe.name} (my version)`, origin: "adapted", credit: recipe.credit || recipe.author || "" } : {}) } : { origin: "original" };
    if (asCopy && recipe.concept) {
      const b = baseFor(recipe.filmSimulation);
      if (b) SETTING_KEYS.forEach(k => { if (r[k] === undefined && b[k] !== undefined) r[k] = b[k]; });
    }
    if (asCopy) { delete r.concept; delete r.drafted; delete r.draftWhy; delete r.base; delete r.guide; if (recipe.base) r.name = `${simLabel(recipe.filmSimulation)}: my recipe`; }
    // fields the form doesn't edit: carry them into the draft
    const CARRY = ["collection", "tagline", "palette", "contrast", "character", "goodFor", "lighting", "strengths", "avoid",
      "avoidNote", "lensNote", "compare", "howto", "ratings", "story", "profile"];
    state.carry = Object.fromEntries(CARRY.filter(k => r[k] !== undefined).map(k => [k, r[k]]));

    $("#editorFields").innerHTML = FIELDS.map(f => {
      if (f.group) return `<div class="group-title">${esc(f.group)}${f.note ? `<span>${esc(f.note)}</span>` : ""}</div>`;
      const cams = r.cameras || [];
      const v = f.key === "body" ? (cams[0] || "")
        : f.key === "otherCameras" ? cams.slice(1).join(", ")
        : f.list ? (r[f.key] || []).join(", ") : (r[f.key] ?? "");
      if (f.type === "lenses") return lensPicker(r.lenses || []);
      if (f.type === "bodies") return bodiesPicker(cams.slice(1));
      if (f.type === "photos") return `<div class="full photo-field">
        <div class="photo-strip" id="photoStrip"></div>
        <label class="drop" id="photoDrop">
          <input type="file" id="photoInput" accept="image/*" multiple class="vh">
          <b>Upload photos</b><span>Drop images here or tap to choose. They're resized and kept in this browser.</span>
        </label>
        <div class="photo-url"><input type="text" id="photoUrl" placeholder="…or add one by link or path, e.g. images/harbour.jpg" aria-label="Photo link or path">
        <button type="button" class="btn" id="photoUrlAdd">Add</button></div>
      </div>`;
      const attrs = `name="${f.key}"${f.req ? " required" : ""}${f.ph ? ` placeholder="${esc(f.ph)}"` : ""}`;
      let input;
      if (f.type === "body") {
        input = `<select ${attrs}><option value="">—</option>${bodyOptions(v)}</select>`;
      } else if (f.type === "select") {
        input = `<select ${attrs}>${f.options.map(o =>
          `<option value="${esc(o)}"${String(v) === o ? " selected" : ""}>${esc(f.labels?.[o] ?? (o || "—"))}</option>`).join("")}${
          v && !f.options.includes(String(v)) ? `<option value="${esc(v)}" selected>${esc(v)}</option>` : ""}</select>`;
      } else if (f.type === "datalist") {
        input = `<input type="text" ${attrs} list="dl-${f.key}" value="${esc(v)}" autocomplete="off">
          <datalist id="dl-${f.key}">${f.options.map(o => `<option value="${esc(o)}">`).join("")}</datalist>`;
      } else if (f.type === "textarea") {
        input = `<textarea ${attrs}>${esc(v)}</textarea>`;
      } else if (f.type === "number") {
        // A dropdown of the camera's own steps, each with its sign, so negatives can be picked on any phone keyboard.
        const step = f.step || 1, vals = [];
        for (let n = f.min; n <= f.max + 1e-9; n += step) vals.push(Math.round(n * 10) / 10);
        const cur = v === "" || v === null ? "" : String(Number(v));
        const odd = cur !== "" && !vals.map(String).includes(cur) ? `<option value="${esc(cur)}" selected>${esc(signed(Number(cur)))}</option>` : "";
        input = `<select ${attrs} class="num-select"><option value="">—</option>${odd}${vals.map(n =>
          `<option value="${n}"${String(n) === cur ? " selected" : ""}>${signed(n)}</option>`).join("")}</select>`;
      } else {
        input = `<input type="${f.type || "text"}" ${attrs} value="${esc(v)}">`;
      }
      return `<label class="${f.full ? "full" : ""}"><span class="${f.req ? "req" : ""}">${esc(f.label)}</span>${input}</label>`;
    }).join("");
    state.editPhotos = photosOf(r);
    const ef = $("#editorForm"), main = myBodies().map(b => b.name).find(findBody);
    if (main && !ef.body.value && !(r.cameras || []).length && !r.sensor) {
      ef.body.value = main;
      ef.body.dispatchEvent(new Event("input", { bubbles: true }));   // fills sensor and processor
    }
    setTimeout(applyBodyLimits);
    renderPhotoStrip();
    updatePreview();
    $("#editor").showModal();
  }

  function renderPhotoStrip() {
    const list = state.editPhotos;
    $("#photoStrip").innerHTML = list.map((ref, i) => {
      const u = photoSrc(ref);
      return `<div class="ph${i === 0 ? " is-cover" : ""}">
        ${u ? `<img src="${esc(u)}" alt="Photo ${i + 1}">` : `<span class="ph-missing">Not available</span>`}
        ${i === 0 ? '<span class="cover-tag">Cover</span>' : `<button type="button" class="ph-btn ph-cover" data-ph-cover="${i}">Make cover</button>`}
        <button type="button" class="ph-btn ph-del" data-ph-del="${i}" aria-label="Remove photo ${i + 1}">×</button>
      </div>`;
    }).join("");
    $("#downloadPhotosBtn").hidden = !list.some(PhotoStore.isLocal);
  }

  async function addPhotoFiles(files) {
    const imgs = [...files].filter(f => f.type.startsWith("image/") || /\.(heic|heif|jpe?g|png|webp)$/i.test(f.name));
    if (!imgs.length) return toast("Those files aren't images");
    toast(`Adding ${imgs.length} photo${imgs.length === 1 ? "" : "s"}…`);
    let failed = 0;
    const epoch = identityEpoch;
    for (const f of imgs) {
      if (epoch !== identityEpoch) return;
      try { const ref = await PhotoStore.add(f); if (epoch !== identityEpoch) return; state.editPhotos.push(ref); renderPhotoStrip(); }
      catch { failed++; }
    }
    toast(failed ? `${failed} photo${failed === 1 ? "" : "s"} couldn't be read` : "Photos added");
  }

  // Name local photos for export: images/<recipe-id>-<n>.jpg
  const exportName = (id, i) => `images/${id}-${i + 1}.jpg`;

  function lensPicker(current) {
    const kit = myLenses().map(l => l.name);
    const inKit = n => kit.some(k => k.toLowerCase() === n.toLowerCase());
    const others = current.filter(n => !inKit(n));
    const chosen = new Set(current.map(n => n.toLowerCase()));
    return `<div class="full lens-pick">
      <span class="lp-label">Lenses Used</span>
      ${kit.length ? `<div class="lens-chips">${kit.map(n => `<label class="lchip"><input type="checkbox" name="lenses" value="${esc(n)}"${chosen.has(n.toLowerCase()) ? " checked" : ""}><span>${esc(n)}</span></label>`).join("")}</div>`
        : `<p class="lp-empty">Add your lenses in <button type="button" class="linkish" data-goto-lenses>My gear</button> to pick them here with one tap.</p>`}
      <input type="text" name="lensesOther" placeholder="${kit.length ? "Other lenses (comma separated)" : "Lenses (comma separated)"}" value="${esc(others.join(", "))}" aria-label="Other lenses">
    </div>`;
  }

  // "Also works on": tick boxes for every body, grouped by sensor, your cameras first.
  function bodiesPicker(current) {
    const chosen = new Set(current.map(c => (findBody(c) || { model: c }).model.toLowerCase()));
    const box = m => `<label class="lchip"><input type="checkbox" name="otherCameras" value="${esc(m)}"${chosen.has(m.toLowerCase()) ? " checked" : ""}><span>${esc(m)}</span></label>`;
    const owned = myBodies().map(b => b.name).filter(findBody);
    const unknown = current.filter(c => !findBody(c));
    const group = (label, models) => models.length ? `<div class="bp-group"><span class="bp-label">${esc(label)}</span><div class="lens-chips">${models.map(box).join("")}</div></div>` : "";
    return `<details class="full body-pick"${current.length ? " open" : ""}>
      <summary><span class="lp-label">Also works on</span> <span class="bp-count">${current.length ? `${current.length} selected` : "Tap to choose cameras"}</span></summary>
      ${group("Your cameras", owned)}
      ${SENSOR_GROUPS.map(g => group(g.sensor, g.bodies.map(([m]) => m).filter(m => !owned.includes(m)))).join("")}
      ${group("Other", unknown)}
    </details>`;
  }

  function applyBodyLimits() {
    const f = $("#editorForm");
    const limited = LIMITED_SENSORS.has(f.sensor.value);
    ["grainEffect", "grainSize", "colorChromeEffect", "colorChromeFxBlue", "clarity"].forEach(k => {
      const el = f[k]; if (!el) return;
      el.disabled = limited;
      if (limited) el.value = "";
      el.title = limited ? "Not available on this camera" : "";
      el.closest("label").classList.toggle("is-off", limited);
    });
  }

  function updatePreview() {
    const f = $("#editorForm");
    const sim = f.filmSimulation.value;
    $("#editorPreview").innerHTML = `${FilmBox.render(sim, { wb: f.whiteBalance.value, iso: f.iso.value })}
      <p><b>${esc(simLabel(sim))}</b><br>${esc(FilmBox.ABOUT[baseSim(sim)] || "")}</p>`;
  }

  function readEditor() {
    const form = $("#editorForm");
    const data = new FormData(form);
    const r = {};
    FIELDS.forEach(f => {
      if (!f.key || ["body", "otherCameras", "lenses", "photos"].includes(f.key)) return;
      const raw = (data.get(f.key) ?? "").toString().trim();
      if (raw === "") return;
      if (f.list) r[f.key] = raw.split(",").map(s => s.trim()).filter(Boolean);
      else if (f.type === "number") r[f.key] = Number(raw);
      else r[f.key] = raw;
    });
    if (state.editPhotos.length) {
      r.image = state.editPhotos[0];
      if (state.editPhotos.length > 1) r.photos = state.editPhotos.slice(1);
    }
    const list = v => (v ?? "").toString().split(",").map(x => x.trim()).filter(Boolean);
    const cameras = [data.get("body"), ...data.getAll("otherCameras")].filter(Boolean);
    if (cameras.length) r.cameras = [...new Set(cameras)];
    const lenses = [...data.getAll("lenses"), ...list(data.get("lensesOther"))];
    if (lenses.length) r.lenses = [...new Set(lenses)];
    // Sensor/processor that just repeat the body's defaults needn't be stored.
    const b = findBody(r.cameras?.[0]);
    if (b && r.sensor === b.sensor) delete r.sensor;
    if (b && r.processor === b.processor) delete r.processor;
    return r;
  }

  function uniqueId(name) {
    const base = slug(name) || "recipe";
    let id = base, n = 2;
    while (all().some(r => r.id === id && r.id !== state.editingId)) id = `${base}-${n++}`;
    return id;
  }

  function saveDraft() {
    const form = $("#editorForm");
    if (!form.reportValidity()) return false;
    const r = { ...state.carry, ...readEditor(), updatedAt: Date.now() };
    r.id = state.editingId || uniqueId(r.name);
    const i = state.drafts.findIndex(d => d.id === r.id);
    if (i >= 0) state.drafts[i] = r; else state.drafts.unshift(r);
    save(LS_DRAFTS, state.drafts);
    $("#editor").close();
    buildFilters(); render();
    pruneDraftPhotos();
    toast("Draft saved in this browser");
    return true;
  }

  function pruneDraftPhotos() {
    // Legacy storage shares one photo database across accounts. Do not prune
    // it from one account's draft list: that could destroy another's photos.
    PhotoStore.setReferences(state.drafts.flatMap(photosOf));
  }

  function recipeAsCode(r) {
    const { draft, ...clean } = r;
    if (!clean.id) clean.id = uniqueId(clean.name);
    const body = Object.entries(clean).map(([k, v]) => `    ${k}: ${JSON.stringify(v)}`).join(",\n");
    return `  {\n${body}\n  },`;
  }

  // ── Events ──────────────────────────────────────────────────
  ["#search", "#filterSim", "#filterSensor", "#filterBody", "#filterStatus", "#sort"].forEach(s =>
    $(s).addEventListener("input", render));
  $("#filterSim").addEventListener("input", renderGuide);

  $("#sims").addEventListener("click", e => {
    const b = e.target.closest("[data-sim]");
    if (!b) return;
    const sel = $("#filterSim");
    sel.value = sel.value === b.dataset.sim ? "" : b.dataset.sim;
    renderGuide(); render();
    if (sel.value) $("#count").scrollIntoView({ behavior: "smooth", block: "start" });
  });

  $("#tagbar").addEventListener("click", e => {
    const b = e.target.closest("[data-coll]");
    if (!b) return;
    state.collection = b.dataset.coll;
    $("#tagbar").querySelectorAll("[data-coll]").forEach(x => x.setAttribute("aria-pressed", x === b));
    renderCollInfo(); render();
  });

  function toggleFav(id) {
    state.favs.has(id) ? state.favs.delete(id) : state.favs.add(id);
    save(LS_FAVS, [...state.favs]);
    render();
    if ($("#detail").open) openDetail(id, { push: false });
  }

  document.addEventListener("click", e => {
    const t = e.target.closest("[data-fav],[data-open],[data-close],[data-copy-text],[data-share],[data-edit],[data-duplicate],[data-home]");
    if (!t) return;
    const d = t.dataset;
    if (d.fav) { e.stopPropagation(); toggleFav(d.fav); }
    else if (d.open) openDetail(d.open);
    else if ("close" in d) t.closest("dialog").close();
    else if (d.copyText) copy(recipeAsText(byId(d.copyText)), "Settings copied");
    else if (d.share) copy(`${location.href.split("#")[0]}#${encodeURIComponent(d.share)}`, "Link copied");
    else if (d.edit) { closeDetail(); openEditor(byId(d.edit)); }
    else if (d.duplicate) { closeDetail(); openEditor(byId(d.duplicate), { asCopy: true }); }
    else if ("home" in d) { e.preventDefault(); window.scrollTo({ top: 0, behavior: "smooth" }); }
  });

  $("#grid").addEventListener("keydown", e => {
    if ((e.key === "Enter" || e.key === " ") && e.target.matches("[data-open]")) {
      e.preventDefault(); openDetail(e.target.dataset.open);
    }
  });

  // Click on the backdrop closes a dialog.
  document.querySelectorAll("dialog").forEach(dlg => dlg.addEventListener("click", e => {
    if (e.target === dlg) dlg.close();
  }));
  $("#detail").addEventListener("close", () => {
    if (location.hash) history.replaceState(null, "", location.pathname + location.search);
  });

  $("#newRecipeBtn").addEventListener("click", () => openEditor());

  // Photo uploads in the editor
  const fieldsEl = $("#editorFields");
  fieldsEl.addEventListener("change", e => {
    if (e.target.id === "photoInput") { addPhotoFiles(e.target.files); e.target.value = ""; }
  });
  fieldsEl.addEventListener("dragover", e => {
    const d = e.target.closest("#photoDrop");
    if (d) { e.preventDefault(); d.classList.add("over"); }
  });
  fieldsEl.addEventListener("dragleave", e => { e.target.closest("#photoDrop")?.classList.remove("over"); });
  fieldsEl.addEventListener("drop", e => {
    const d = e.target.closest("#photoDrop");
    if (!d) return;
    e.preventDefault(); d.classList.remove("over");
    addPhotoFiles(e.dataTransfer.files);
  });
  fieldsEl.addEventListener("click", e => {
    const t = e.target.closest("[data-ph-del],[data-ph-cover],#photoUrlAdd");
    if (!t) return;
    if (t.id === "photoUrlAdd") {
      const inp = $("#photoUrl"), v = inp.value.trim();
      if (!v) return inp.focus();
      if (!PhotoStore.src(v)) return toast("Use a web link (https://…) or a path like images/photo.jpg");
      state.editPhotos.push(v); inp.value = "";
    } else if (t.dataset.phDel) {
      state.editPhotos.splice(+t.dataset.phDel, 1);
    } else {
      const [p] = state.editPhotos.splice(+t.dataset.phCover, 1);
      state.editPhotos.unshift(p);
    }
    renderPhotoStrip();
  });
  fieldsEl.addEventListener("keydown", e => {
    if (e.key === "Enter" && e.target.id === "photoUrl") { e.preventDefault(); $("#photoUrlAdd").click(); }
  });
  $("#downloadPhotosBtn").addEventListener("click", async () => {
    const id = state.editingId || uniqueId($("#editorForm").name.value || "recipe");
    let i = 0;
    for (const ref of state.editPhotos) {
      if (PhotoStore.isLocal(ref)) {
        try {
          const url = URL.createObjectURL(await PhotoStore.blob(ref));
          const a = Object.assign(document.createElement("a"), { href: url, download: exportName(id, i).split("/")[1] });
          document.body.append(a); a.click(); a.remove();
          setTimeout(() => URL.revokeObjectURL(url), 4000);
        } catch { toast("Downloads aren't allowed here"); return; }
      }
      i++;
    }
  });

  // Gallery on the recipe page
  $("#detailBody").addEventListener("click", e => {
    const t = e.target.closest("[data-photo]");
    if (!t) return;
    const img = $("#heroImg");
    img.src = t.querySelector("img").src;
    img.alt = img.alt.replace(/photo \d+/, `photo ${+t.dataset.photo + 1}`);
    $("#detailBody").querySelectorAll("[data-photo]").forEach(b => b.setAttribute("aria-pressed", b === t));
  });
  $("#editorForm").addEventListener("change", e => {
    if (e.target.name !== "otherCameras") return;
    const n = $("#editorForm").querySelectorAll("[name=otherCameras]:checked").length;
    $("#editorForm .bp-count").textContent = n ? `${n} selected` : "Tap to choose cameras";
  });
  $("#editorForm").addEventListener("input", e => {
    if (["filmSimulation", "whiteBalance", "iso"].includes(e.target.name)) updatePreview();
    if (e.target.name === "body") {
      const b = findBody(e.target.value), f = $("#editorForm");
      if (b) { f.sensor.value = b.sensor; f.processor.value = b.processor || ""; }
    }
    if (["body", "sensor"].includes(e.target.name)) applyBodyLimits();
  });
  $("#editorForm").addEventListener("submit", e => { e.preventDefault(); saveDraft(); });
  $("#copyCodeBtn").addEventListener("click", () => {
    if (!$("#editorForm").reportValidity()) return;
    const r = { ...state.carry, ...readEditor() };
    r.id = state.editingId || uniqueId(r.name);
    const refs = photosOf(r);
    const hasLocal = refs.some(PhotoStore.isLocal);
    const paths = refs.map((ref, i) => PhotoStore.isLocal(ref) ? exportName(r.id, i) : ref);
    delete r.image; delete r.photos;
    if (paths.length) { r.image = paths[0]; if (paths.length > 1) r.photos = paths.slice(1); }
    copy(recipeAsCode(r), hasLocal ? "Code copied. Use Download photos and put them in the images folder" : "Code copied — paste it into recipes.js");
  });
  $("#deleteDraftBtn").addEventListener("click", () => {
    const btn = $("#deleteDraftBtn");
    if (!state.editingId) return;
    if (!btn.dataset.armed) {
      btn.dataset.armed = "1";
      btn.textContent = "Click again to delete";
      return;
    }
    state.drafts = state.drafts.filter(d => d.id !== state.editingId);
    state.deleted = [...state.deleted.filter(t => t.id !== state.editingId && Date.now() - t.at < 90 * 864e5), { id: state.editingId, at: Date.now() }];
    save(LS_DELETED, state.deleted);
    save(LS_DRAFTS, state.drafts);
    pruneDraftPhotos();
    $("#editor").close();
    buildFilters(); render();
    toast("Draft deleted");
  });

  document.querySelectorAll("[data-view]").forEach(b => b.addEventListener("click", () => showView(b.dataset.view, { fromTab: true })));
  document.addEventListener("click", e => {
    const g = e.target.closest("[data-guide]");
    if (g) { openGuide(g.dataset.guide); return; }
    const sr = e.target.closest("[data-sim-recipes]");
    if (sr) {
      showView("recipes");
      const sim = sr.dataset.simRecipes;
      $("#search").value = "";
      $("#filterSim").value = baseSim(sim); renderGuide(); render();
      $("#count").scrollIntoView({ block: "start" });
    }
  });
  $("#guideSelect").addEventListener("change", e => openGuide(e.target.value));
  $("#guideSearch").addEventListener("input", e => {
    state.guideQuery = e.target.value.trim();
    const hits = renderGuideNav(state.guideId);
    // jump to the first matching article if the current one doesn't match
    const cur = guideArticle(state.guideId);
    if (state.guideQuery.length > 1 && hits && cur && !articleText(cur).includes(state.guideQuery.toLowerCase())) {
      const first = $("#guideNavList [data-guide]");
      if (first) { state.guideId = first.dataset.guide; }
    }
    renderGuidePage();
    const m = $("#guideArticle mark");
    if (m) m.scrollIntoView({ block: "center" });
  });
  $("#bodyForm").addEventListener("submit", e => {
    e.preventDefault();
    const sel = $("#bodyInput");
    if (!sel.value) return sel.focus();
    addBody(sel.value, $("#bodyNote").value.trim());
    sel.value = ""; $("#bodyNote").value = "";
  });
  $("#lensForm").addEventListener("submit", e => {
    e.preventDefault();
    const t = $("#lensInput");
    if (!t.value.trim()) return t.focus();
    addLenses(t.value, $("#lensNote").value.trim());
    t.value = ""; $("#lensNote").value = ""; t.focus();
  });
  $("#lensInput").addEventListener("keydown", e => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); $("#lensForm").requestSubmit(); }
  });
  const gearClick = e => {
    const t = e.target.closest("button");
    if (!t) return;
    const d = t.dataset;
    if (d.lensEdit) { state.editingLens = d.lensEdit; renderLenses(); $(".lens.editing input").focus(); }
    else if ("lensCancel" in d) { state.editingLens = null; renderLenses(); }
    else if (d.lensSave) {
      const li = t.closest("li"), g = state.lenses.find(x => x.id === d.lensSave);
      const nameEl = li.querySelector("[data-lens-name]");
      renameLens(d.lensSave, nameEl ? nameEl.value.trim() : g && g.name, li.querySelector("[data-lens-note]").value.trim());
    } else if (d.lensRemove) {
      if (!d.armed) { d.armed = "1"; t.textContent = "Tap to confirm"; return; }
      const g = state.lenses.find(x => x.id === d.lensRemove);
      state.lenses = state.lenses.filter(l => l.id !== d.lensRemove);
      saveLenses(); renderLenses();
      if (g && isBody(g)) buildFilters();
      toast(g && isBody(g) ? "Camera removed" : "Lens removed");
    } else if (d.bodyMain) {
      const g = state.lenses.find(x => x.id === d.bodyMain);
      state.lenses = [g, ...state.lenses.filter(x => x !== g)];
      saveLenses(); renderLenses(); buildFilters();
      toast(`${g.name} is now your main camera`);
    } else if (d.lensRecipes) {
      showView("recipes");
      $("#search").value = d.lensRecipes; render();
      $("#count").scrollIntoView({ block: "start" });
    } else if (d.bodyRecipes) {
      showView("recipes");
      $("#search").value = "";
      buildFilters();
      $("#filterBody").value = d.bodyRecipes; render();
      $("#count").scrollIntoView({ block: "start" });
    }
  };
  const gearKeys = e => {
    if (e.key === "Enter" && e.target.matches("[data-lens-name],[data-lens-note]")) e.target.closest("li").querySelector("[data-lens-save]").click();
    if (e.key === "Escape" && state.editingLens) { e.preventDefault(); state.editingLens = null; renderLenses(); }
  };
  ["#bodyList", "#lensList"].forEach(id => { $(id).addEventListener("click", gearClick); $(id).addEventListener("keydown", gearKeys); });
  $("#copyLensesBtn").addEventListener("click", () => copy(gearAsText(), "Gear list copied"));
  document.addEventListener("click", e => {
    if (e.target.closest("[data-goto-lenses]")) { $("#editor").close(); showView("gear"); $("#lensInput").focus(); }
    if (e.target.closest("[data-goto-about]")) { e.preventDefault(); showView("about"); scrollTo(0, 0); }
  });

  function openFromHash() {
    const id = decodeURIComponent(location.hash.slice(1));
    if (/access_token=|error=/.test(id)) return;   // sign-in callback, handled by the community module
    if (window.CookBook && CookBook.route && CookBook.route(location.hash)) return;
    if (id === "about") { showView("about"); return scrollTo(0, 0); }
    if (id === "gear" || id === "lenses") return showView("gear");
    if (id.startsWith("g-") && guideArticle(id)) return openGuide(id);
    if (id && byId(id)) openDetail(id, { push: false });
  }
  window.addEventListener("hashchange", openFromHash);

  // ── API for community-ui.js ─────────────────────────────────
  window.CookBook = Object.assign(window.CookBook || {}, {
    state, all, byId, esc, toast, copy, showView, openDetail, closeDetail, buildFilters, render,
    simLabel, photosOf, bodyOptions, KEYS: { favs: LS_FAVS, drafts: LS_DRAFTS, lenses: LS_LENSES, deleted: LS_DELETED },
    accountStore,
    switchAccount(uid) {
      const next = AccountData.scopeFor(uid);
      if (next === accountScope) return;
      identityEpoch++;
      for (const dialog of document.querySelectorAll("dialog[open]")) dialog.close();
      state.editingId = null; state.editPhotos = []; state.carry = {};
      document.getElementById("editorForm").reset();
      // Clear rendered private content before switching scopes.
      for (const id of ["detailBody", "editorFields", "editorPreview", "bodyList", "lensList"]) {
        document.getElementById(id).replaceChildren();
      }
      accountScope = next;
      state.community = [];
      const d = accountStore.snapshot(next);
      this.setLocal({ favs: d.favourites, drafts: d.drafts, lenses: d.lenses, deleted: d.deleted });
      if (storageWarning) toast("Browser storage is unavailable. Export your work before leaving.");
    },
    // Replace local data after a sync, without triggering another sync.
    setLocal({ favs, drafts, lenses, deleted }) {
      const quiet = (k, v) => accountStore.write(accountScope, k, v);
      if (favs) { state.favs = new Set(favs); quiet(LS_FAVS, favs); }
      if (drafts) { state.drafts = drafts; quiet(LS_DRAFTS, drafts); }
      if (lenses) { state.lenses = lenses; quiet(LS_LENSES, lenses); gearCount(); if (!$("#viewGear").hidden) renderLenses(); }
      if (deleted) { state.deleted = deleted; quiet(LS_DELETED, deleted); }
      if (drafts) PhotoStore.setReferences([...state.drafts.flatMap(photosOf), ...state.editPhotos]).then(render);
      buildFilters(); render();
    },
    setCommunity(list) { state.community = list; buildFilters(); render(); }
  });
  // A live getter. (Object.assign above would copy a getter's value once, which
  // froze the scope at "guest" and sent every member's sync to the guest data.)
  Object.defineProperty(window.CookBook, "accountScope", { get: () => accountScope, enumerable: true, configurable: true });

  // ── Start ───────────────────────────────────────────────────
  buildFilters();
  render();
  // Uploaded photos load asynchronously; re-render once they're ready.
  PhotoStore.setReferences(state.drafts.flatMap(photosOf)).then(() => {
    render();
    if ($("#detail").open) openFromHash();
    pruneDraftPhotos();
  });
  gearCount();
  openFromHash();
})();
