/* Shared, pure community safety helpers. Also used by offline tests. */
(function(root) {
  "use strict";
  const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const object = v => v !== null && typeof v === "object" && !Array.isArray(v);
  // Limits match public.valid_recipe() in the database, so a recipe the browser
  // accepts for sharing is one the database accepts too.
  const str = v => typeof v === "string" && v.length <= 2000;
  const item = v => typeof v === "string" && v.length <= 200;
  const list = (v, check = item, max = 30) => Array.isArray(v) && v.length <= max && v.every(check);
  const textFields = "name filmSimulation grainEffect grainSize colorChromeEffect colorChromeFxBlue whiteBalance dynamicRange exposureCompensation sensor processor monochromaticColor dRangePriority iso notes adjustments tagline bestFor avoidNote lensNote credit fallback".split(" ");
  const ranges = { wbShiftRed: [-9, 9], wbShiftBlue: [-9, 9], highlight: [-2, 4], shadow: [-2, 4], color: [-4, 4],
    sharpness: [-4, 4], clarity: [-5, 5], noiseReduction: [-4, 4] };
  const lists = "cameras lenses tags palette contrast character goodFor strengths avoid seeAlso".split(" ");
  const stars = v => list(v, x => Array.isArray(x) && x.length === 2 && typeof x[0] === "string" && x[0].length <= 60 && Number.isInteger(x[1]) && x[1] >= 0 && x[1] <= 5, 20);
  const narrative = v => object(v) && ["intro", "outro"].every(k => !own(v,k) || str(v[k])) && (!own(v,"points") || list(v.points, str))
    && JSON.stringify(v).length <= 20000;
  const block = v => object(v) && (
    (["h","p","quote","tip"].includes(v.t) && str(v.x)) ||
    (v.t === "ul" && list(v.items, str)) ||
    (v.t === "table" && list(v.rows, x => list(x, str)) && v.rows.length > 0) ||
    (v.t === "flow" && list(v.steps, x => Array.isArray(x) && x.length === 2 && str(x[0]) && list(x[1], str)))
  );
  function recipe(input, strict = false) {
    if (!object(input)) throw new Error("Invalid shared recipe.");
    const out = {};
    function copy(k, check, transform = v => v) {
      if (!own(input,k) || input[k] == null) return;   // unset fields are fine (the database skips nulls too)
      if (check(input[k])) out[k] = transform(input[k]);
      else if (strict) throw new Error("Invalid recipe field: " + k);
    }
    for (const k of textFields) copy(k, str);
    for (const [k, [lo, hi]] of Object.entries(ranges)) copy(k, v => typeof v === "number" && v >= lo && v <= hi);
    for (const k of lists) copy(k, v => list(v));
    for (const k of ["lighting","ratings"]) copy(k, stars);
    // Display only: from an old or malformed list, keep the entries that are valid.
    if (!strict) for (const k of [...lists, "lighting", "ratings"]) {
      if (own(out, k) || !Array.isArray(input[k])) continue;
      const good = input[k].filter(x => (k === "lighting" || k === "ratings") ? stars([x]) : item(x)).slice(0, k === "lighting" || k === "ratings" ? 20 : 30);
      if (good.length) out[k] = good;
    }
    for (const k of ["compare","howto"]) copy(k, narrative, v => Object.fromEntries(["intro","points","outro"].filter(k=>own(v,k)).map(k=>[k,v[k]])));
    copy("story", v => list(v, block, 100) && JSON.stringify(v).length <= 20000, v => v.map(b => Object.fromEntries(["t","x","items","rows","steps"].filter(k=>own(b,k)).map(k=>[k,b[k]]))));
    copy("profile", v => object(v) && Object.keys(v).length <= 20 && Object.entries(v).every(([k,x]) => str(k) && str(x)));
    copy("creditUrl", v => typeof v === "string" && /^https?:\/\/[^\s"'<>]+$/i.test(v) && v.length <= 500);
    copy("guide", v => typeof v === "string" && /^g-[a-z0-9-]+$/.test(v));
    // Never copy internal flags, community metadata, arbitrary markup or image URLs.
    return out;
  }
  const MEDIA = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/(avatar|banner|feed|recipes)\/[A-Za-z0-9_-]{1,80}\.(jpg|jpeg|png|webp)$/;
  function mediaPath(value, origin, demo = false) {
    if (typeof value !== "string") return "";
    if (demo && /^seed:\d+$/.test(value)) return value;
    let path = value;
    const prefix = String(origin || "").replace(/\/$/, "") + "/storage/v1/object/public/media/";
    if (path.startsWith("https://")) {
      if (!prefix.startsWith("https://") || !path.startsWith(prefix)) return "";
      path = path.slice(prefix.length);
    }
    if (!/^[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+(?:\.[a-zA-Z0-9_-]+)?)+$/.test(path)) return "";
    // Same rule as public.owns_media_path(): <uuid>/<avatar|banner|feed|recipes>/<name>.<image ext>
    if (!demo && !MEDIA.test(path)) return "";
    return path;
  }
  async function clearMedia(bucket, uid, assertIdentity, pageSize = 100) {
    const files = [], pending = [uid], visited = new Set();
    const must = r => { if (r.error) throw new Error(r.error.message || "Storage operation failed"); return r.data; };
    while (pending.length) {
      const prefix = pending.pop();
      if (visited.has(prefix)) throw new Error("Unexpected storage directory");
      visited.add(prefix);
      for (let offset = 0;; offset += pageSize) {
        assertIdentity(uid);
        const rows = must(await bucket.list(prefix, { limit: pageSize, offset, sortBy: { column: "name", order: "asc" } }));
        assertIdentity(uid);
        if (!Array.isArray(rows)) throw new Error("Invalid storage listing");
        for (const row of rows) {
          if (typeof row.name !== "string" || !row.name || row.name.includes("/") || row.name === "." || row.name === "..") throw new Error("Unexpected storage filename");
          const full = prefix + "/" + row.name;
          if (row.id == null) pending.push(full); else files.push(full);
        }
        if (rows.length < pageSize) break;
      }
    }
    for (let i = 0; i < files.length; i += pageSize) {
      assertIdentity(uid);
      must(await bucket.remove(files.slice(i,i+pageSize)));
      assertIdentity(uid);
    }
  }
  const api = { recipe, mediaPath, clearMedia };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.CommunitySafety = api;
})(typeof window !== "undefined" ? window : globalThis);
