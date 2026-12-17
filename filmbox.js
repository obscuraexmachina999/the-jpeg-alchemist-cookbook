/*
 * Film-box tiles: a colour-block "film packaging" icon for each film
 * simulation, in the style of the camera's film simulation menu.
 * The tile shows the recipe's own white balance and ISO.
 */
window.FilmBox = (() => {
  "use strict";

  const G = "#4caf50";   // menu green
  const B = "#1d1de6";   // menu blue

  // top: WB band · sq: white square · mid: name band segments · line: stripe · bot: ISO band
  // s = font size (% of tile width) · f = "serif" | "bold" · sub = small suffix
  const BOXES = {
    "Provia": { top: G, sq: 1, mid: [{ bg: B, ink: "#fff", t: "PROVIA" }], line: "#d8c34a", bot: "#000" },
    "Velvia": { top: G, sq: 1, mid: [{ bg: B, w: 18 }, { bg: "#f3f3f3", ink: "#000", t: "Velvia", f: "bold" }], bot: G },
    "Astia": { top: G, sq: 1, edge: "#c2323c", mid: [{ bg: "#ab8b58", ink: "#111", t: "ASTIA" }], bot: B },
    "Classic Chrome": { top: "#e4772c", mid: [{ bg: "#111", ink: "#e4772c", t: "CLASSIC CHROME", s: 9, f: "bold" }], chev: 1, bot: "#e4772c", botInk: "#000" },
    "Forte Chrome": { top: "#1a1a1a", mid: [{ bg: "#d4322b", ink: "#fff", t: "FORTE", sub: "CHROME", f: "bold", s: 15, stack: 1 }], line: "#f2b134", bot: "#1a1a1a", botInk: "#f2b134" },
    "Reala Ace": { top: G, sq: 1, mid: [{ bg: "#c8102e", ink: "#fff", t: "REALA", sub: "ACE" }], line: "#f3f3f3", bot: "#000" },
    "Pro Neg Hi": { top: G, sq: 1, mid: [{ bg: "#000", ink: "#c9a45a", t: "PRO", sub: "Neg.", f: "bold" }, { bg: "#a88a5a", ink: "#000", t: "Hi", w: 42 }], line: "#a8326e", bot: "#000" },
    "Pro Neg Std": { top: G, sq: 1, mid: [{ bg: "#000", ink: "#fff", t: "PRO", sub: "Neg.", f: "serif" }, { bg: "#9b9b9b", ink: "#000", t: "Std", f: "serif", w: 42 }], line: "#a8326e", bot: "#000" },
    "Classic Neg": { top: G, mid: [{ bg: G, ink: "#e9d23c", t: "CLASSIC", sub: "Neg.", f: "narrow" }], line: "rainbow", bot: G },
    "Nostalgic Neg": { top: "#2f5d4c", mid: [{ bg: "#e7a03a", ink: "#3a2412", t: "NOSTALGIC", sub: "Neg.", s: 13, f: "serif" }], line: "#3a2412", bot: "#3a2412", botInk: "#f1d8b0" },
    "Eterna": { top: "#000", mid: [{ bg: "#000", ink: "#fff", t: "ETERNA", f: "serif" }], line: "#e4772c", edge: "#e4772c", bot: "#ececec", botInk: "#000" },
    "Eterna Bleach Bypass": { top: "#000", mid: [{ bg: "#000", ink: "#fff", t: "ETERNA", sub: "BLEACH BYPASS", f: "serif", s: 14, stack: 1 }], line: "#9a9a9a", edge: "#9a9a9a", bot: "#bdbdbd", botInk: "#000" },
    "Acros": { top: G, mid: [{ bg: "#8e8e8e", ink: "#111", t: "ACROS", sub: "STD", f: "bold" }], edge: "#111", bot: "#8e8e8e", botInk: "#111" },
    "Monochrome": { top: G, mid: [{ bg: "#8e8e8e", ink: "#111", t: "MONO", sub: "STD", f: "bold" }], edge: "#111", bot: "#8e8e8e", botInk: "#111" },
    "Sepia": { top: "#6b4a2b", mid: [{ bg: "#d9bf94", ink: "#3b2a1a", t: "SEPIA", f: "serif" }], line: "#3b2a1a", bot: "#3b2a1a", botInk: "#e6d1ac" }
  };

  const ABOUT = {
    "Provia": "The all-rounder. Balanced, natural colour that suits almost any subject.",
    "Velvia": "Vivid, saturated colour with punchy contrast. Built for landscapes.",
    "Astia": "Soft contrast and kind skin tones, while skies and greenery stay colourful.",
    "Classic Chrome": "Muted colour and firm shadows, with a documentary, magazine-print feel.",
    "Forte Chrome": "The newest simulation (X-T6): intense colour and strong contrast, for flowers, sunsets and bold scenes.",
    "Reala Ace": "True-to-life colour with crisp contrast, like a modern negative film.",
    "Pro Neg Hi": "Portrait film with a touch more contrast, for flat or uncontrolled light.",
    "Pro Neg Std": "The softest colour portrait look, with smooth skin tones for controlled light.",
    "Classic Neg": "Hard contrast and distinctive colour shifts, like everyday snapshot film.",
    "Nostalgic Neg": "Amber-tinted highlights and rich shadows, like 1970s colour prints.",
    "Eterna": "Cinema-inspired: low saturation and very gentle tones that protect detail.",
    "Eterna Bleach Bypass": "Desaturated and contrasty, inspired by the film-lab technique.",
    "Acros": "Black and white with deep blacks, fine detail and its own grain character.",
    "Monochrome": "Straight black and white, with optional yellow, red or green filter.",
    "Sepia": "Warm, brown-toned monochrome."
  };

  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // "Fluorescent 1" -> "FL1", "5200K" -> "5200K", "" -> "AUTO"
  function wbLabel(wb) {
    const v = String(wb || "").trim();
    if (!v || /^auto/i.test(v)) return /white/i.test(v) ? "AUTO W" : /ambi/i.test(v) ? "AUTO A" : "AUTO";
    const k = v.match(/(\d{4,5})\s*K/i);
    if (k) return `${k[1]}K`;
    const map = [[/daylight|sun|fine/i, "DAY"], [/shade/i, "SHADE"], [/incandescent|tungsten/i, "INC"], [/under\s*water/i, "UW"]];
    for (const [re, label] of map) if (re.test(v)) return label;
    const fl = v.match(/fluor\w*\s*(\d)/i);
    if (fl) return `FL${fl[1]}`;
    return v.split(/\s+/)[0].toUpperCase().slice(0, 6);
  }

  // "Auto, up to 6400" -> {auto:true, n:"6400"} ; "ISO 400" -> {n:"400"}
  function isoLabel(iso) {
    const v = String(iso || "");
    const nums = v.match(/\d{3,5}/g);
    const auto = !v || /auto/i.test(v);
    return { auto, n: nums ? nums[nums.length - 1] : auto ? "" : v.slice(0, 5) };
  }

  // "Acros +R" -> base "Acros" with "R" in place of "STD"
  function split(sim) {
    const m = /^(.*) \+(Ye|R|G)$/.exec(sim || "");
    return m ? [m[1], m[2]] : [sim, null];
  }

  function tint(sim) {
    sim = split(sim)[0];
    const b = BOXES[sim];
    return b ? (b.mid[b.mid.length - 1].bg === G ? G : b.mid[0].bg) : "#555";
  }

  function render(sim, { wb, iso, label } = {}) {
    const [base, filter] = split(sim);
    sim = base;
    let b = BOXES[sim];
    if (b && filter) b = { ...b, mid: b.mid.map(m => ({ ...m, sub: filter })) };
    b = b || { top: "#444", mid: [{ bg: "#222", ink: "#fff", t: String(sim || "?").toUpperCase(), s: 11 }], bot: "#000" };
    const topInk = b.topInk || "#fff";
    const botInk = b.botInk || "#fff";
    const i = isoLabel(iso);
    const segs = b.mid.map(m => `
      <span class="fb-seg${m.f ? ` fb-${m.f}` : ""}${m.stack ? " fb-stack" : ""}" style="background:${m.bg};color:${m.ink || "#fff"};${m.w ? `flex:0 0 ${m.w}%;` : ""}--s:${m.s || 17}">
        ${m.t ? `<span>${esc(m.t)}${m.sub ? `<small>${esc(m.sub)}</small>` : ""}</span>` : ""}
      </span>`).join("");
    const line = b.line === "rainbow"
      ? "background:linear-gradient(90deg,#3d8fd6 0 35%,#3d8fd6,#e9d23c,#e0532d,#b0308a)"
      : b.line ? `background:${b.line}` : "";
    return `
      <div class="fbox" role="img" aria-label="${esc(label || `${sim} film box`)}">
        <div class="fb-top" style="background:${b.top};color:${topInk}">
          ${b.sq ? '<span class="fb-sq"></span>' : ""}
          <span class="fb-wb"><small>WB</small>${esc(wbLabel(wb))}</span>
        </div>
        ${b.edge ? `<div class="fb-line fb-thin" style="background:${b.edge}"></div>` : ""}
        <div class="fb-mid${b.chev ? " fb-chev" : ""}" style="background:${b.chev ? b.top : b.mid[0].bg}">${segs}</div>
        ${line ? `<div class="fb-line" style="${line}"></div>` : ""}
        <div class="fb-bot" style="background:${b.bot};color:${botInk}">
          <span class="fb-iso"><small>ISO${i.auto && i.n ? "<br>AUTO" : ""}</small>${esc(i.n || (i.auto ? "AUTO" : ""))}</span>
        </div>
      </div>`;
  }

  return { render, tint, ABOUT, SIMS: Object.keys(BOXES) };
})();
