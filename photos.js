/*
 * Photo uploads for recipe drafts.
 * Uploaded photos are resized in the browser and kept in IndexedDB on the
 * visitor's device. A recipe refers to one as "idb:<id>". If IndexedDB is
 * unavailable, a smaller copy is stored inline as a data: URL instead.
 */
window.PhotoStore = (() => {
  "use strict";
  const DB = "fsr-photos", STORE = "photos";
  const urls = new Map();   // id -> object URL
  let dbp = null, generation = 0;
  let allowed = new Set();

  function open() {
    if (!dbp) dbp = new Promise((resolve, reject) => {
      try {
        const req = indexedDB.open(DB, 1);
        req.onupgradeneeded = () => req.result.createObjectStore(STORE);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      } catch (e) { reject(e); }
    });
    return dbp;
  }

  async function run(mode, fn) {
    const db = await open();
    return new Promise((resolve, reject) => {
      const t = db.transaction(STORE, mode);
      const req = fn(t.objectStore(STORE));
      t.oncomplete = () => resolve(req && req.result);
      t.onerror = () => reject(t.error);
    });
  }

  async function decode(file) {
    try { return await createImageBitmap(file, { imageOrientation: "from-image" }); }
    catch {
      const url = URL.createObjectURL(file);
      try {
        const img = new Image();
        img.src = url;
        await img.decode();
        return img;
      } finally { URL.revokeObjectURL(url); }
    }
  }

  // Resize so the long edge is at most `max` px, re-encode as JPEG.
  async function compress(file, max, quality) {
    const img = await decode(file);
    const w = img.width, h = img.height;
    const k = Math.min(1, max / Math.max(w, h));
    const c = document.createElement("canvas");
    c.width = Math.round(w * k); c.height = Math.round(h * k);
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    if (img.close) img.close();
    return new Promise((resolve, reject) =>
      c.toBlob(b => (b ? resolve(b) : reject(new Error("Could not encode image"))), "image/jpeg", quality));
  }

  const toDataUrl = blob => new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(fr.result);
    fr.onerror = () => reject(fr.error);
    fr.readAsDataURL(blob);
  });

  const newId = () => `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

  // Returns a photo reference to store on the recipe.
  async function add(file) {
    const epoch = generation;
    const blob = await compress(file, 2000, 0.85);
    if (epoch !== generation) throw new Error("Account changed; reopen your draft.");
    const id = newId();
    try {
      await run("readwrite", s => s.put(blob, id));
      if (epoch !== generation) throw new Error("Account changed; reopen your draft.");
      allowed.add(id);
      urls.set(id, URL.createObjectURL(blob));
      return `idb:${id}`;
    } catch {
      if (epoch !== generation) throw new Error("Account changed; reopen your draft.");
      const ref = await toDataUrl(await compress(file, 1200, 0.75));
      if (epoch !== generation) throw new Error("Account changed; reopen your draft.");
      return ref;
    }
  }

  // The old database contains blobs from many local profiles. Only expose
  // object URLs for IDs referenced by the currently active profile.
  async function setReferences(refs) {
    const epoch = ++generation;
    const next = new Set(refs.filter(r => typeof r === "string" && r.startsWith("idb:")).map(r => r.slice(4)));
    for (const [id, url] of urls) if (!next.has(id)) { URL.revokeObjectURL(url); urls.delete(id); }
    allowed = next;
    try {
      const missing = [...next].filter(id => !urls.has(id));
      for (const id of missing) {
        const value = await run("readonly", s => s.get(id));
        if (epoch !== generation) return;
        if (value && allowed.has(id) && !urls.has(id)) urls.set(id, URL.createObjectURL(value));
      }
    } catch { /* No IndexedDB: inline photos still work. */ }
  }

  const isLocal = ref => /^idb:|^data:image\//.test(ref || "");

  // A URL usable in src/background-image, or "" if the reference is unusable.
  function src(ref) {
    if (!ref) return "";
    if (ref.startsWith("idb:")) return allowed.has(ref.slice(4)) ? urls.get(ref.slice(4)) || "" : "";
    if (/^data:image\/(jpeg|png|webp|gif);base64,[\w+/=]+$/.test(ref)) return ref;
    if (/^https?:\/\//i.test(ref) || /^[\w./-]+$/.test(ref)) return ref;
    return "";
  }

  async function blob(ref) {
    if (ref.startsWith("idb:")) {
      const id = ref.slice(4), epoch = generation;
      if (!allowed.has(id)) return null;
      const value = await run("readonly", s => s.get(id));
      return epoch === generation && allowed.has(id) ? value : null;
    }
    // Decode inline photos here: the page's Content Security Policy doesn't let fetch() read data: URLs.
    const m = /^data:(image\/(?:jpeg|png|webp|gif));base64,([\w+/=]+)$/.exec(ref);
    if (m) return new Blob([Uint8Array.from(atob(m[2]), c => c.charCodeAt(0))], { type: m[1] });
    return (await fetch(ref)).blob();
  }

  return { add, setReferences, src, isLocal, blob, compress };
})();
