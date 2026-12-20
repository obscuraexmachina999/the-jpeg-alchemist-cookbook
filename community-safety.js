/* Shared, pure community safety helpers. Also used by offline tests. */
(function(root) {
  "use strict";
  const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const object = v => v !== null && typeof v === "object" && !Array.isArray(v);
  const str = v => typeof v === "string" && v.length <= 12000;
  const list = (v, check = str) => Array.isArray(v) && v.length <= 100 && v.every(check);
  const scalar = v => str(v) || (typeof v === "number" && Number.isFinite(v));
  const textFields = "name filmSimulation grainEffect grainSize colorChromeEffect colorChromeFxBlue whiteBalance dynamicRange exposureCompensation sensor processor monochromaticColor dRangePriority iso notes adjustments tagline bestFor avoidNote lensNote credit".split(" ");
  const numbers = "wbShiftRed wbShiftBlue highlight shadow color sharpness clarity noiseReduction".split(" ");
  const lists = "cameras lenses tags palette contrast character goodFor strengths avoid".split(" ");
  const stars = v => list(v, x => Array.isArray(x) && x.length === 2 && str(x[0]) && Number.isInteger(x[1]) && x[1] >= 0 && x[1] <= 5);
  const narrative = v => object(v) && ["intro", "outro"].every(k => !own(v,k) || str(v[k])) && (!own(v,"points") || list(v.points));
  const block = v => object(v) && (
    (["h","p","quote","tip"].includes(v.t) && str(v.x)) ||
    (v.t === "ul" && list(v.items)) ||
    (v.t === "table" && list(v.rows, x => list(x)) && v.rows.length > 0) ||
    (v.t === "flow" && list(v.steps, x => Array.isArray(x) && x.length === 2 && str(x[0]) && list(x[1])))
  );
  function recipe(input, strict = false) {
    if (!object(input)) throw new Error("Invalid shared recipe.");
    const out = {};
    function copy(k, check, transform = v => v) {
      if (!own(input,k)) return;
      if (check(input[k])) out[k] = transform(input[k]);
      else if (strict) throw new Error("Invalid recipe field: " + k);
    }
    for (const k of textFields) copy(k, str);
    for (const k of numbers) copy(k, scalar);
    for (const k of lists) copy(k, v => list(v));
    for (const k of ["lighting","ratings"]) copy(k, stars);
    for (const k of ["compare","howto"]) copy(k, narrative, v => Object.fromEntries(["intro","points","outro"].filter(k=>own(v,k)).map(k=>[k,v[k]])));
    copy("story", v => list(v,block), v => v.map(b => Object.fromEntries(["t","x","items","rows","steps"].filter(k=>own(b,k)).map(k=>[k,b[k]]))));
    copy("profile", v => object(v) && Object.keys(v).length <= 20 && Object.entries(v).every(([k,x]) => str(k) && str(x)));
    copy("creditUrl", v => typeof v === "string" && /^https?:\/\/[^\s]+$/.test(v) && v.length <= 500);
    copy("guide", v => typeof v === "string" && /^g-[a-z0-9-]+$/.test(v));
    // Never copy internal flags, community metadata, arbitrary markup or image URLs.
    return out;
  }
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
    if (!demo && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\//i.test(path)) return "";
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
