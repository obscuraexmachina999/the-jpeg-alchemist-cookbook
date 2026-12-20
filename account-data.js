/* Local account boundaries and sync decision rules. No server requests here. */
(function (root) {
  "use strict";
  const GUEST = "guest";
  const KEYS = ["fsr:favourites", "fsr:drafts", "fsr:lenses", "fsr:deleted"];
  const fields = ["favourites", "drafts", "lenses", "deleted"];
  const scopeFor = uid => uid ? "user:" + uid : GUEST;
  const keyFor = (scope, key) => "fsr:v2:" + scope + ":" + key;
  const empty = () => ({ favourites: [], drafts: [], lenses: [], deleted: [] });
  function data(value) {
    return Object.fromEntries(fields.map(k => [k, Array.isArray(value && value[k]) ? value[k] : []]));
  }
  function equal(a, b) {
    function stable(v) {
      if (Array.isArray(v)) return v.map(stable);
      if (v && typeof v === "object") return Object.fromEntries(Object.keys(v).sort().map(k => [k, stable(v[k])]));
      return v;
    }
    return JSON.stringify(stable(data(a))) === JSON.stringify(stable(data(b)));
  }
  function make(storage, warn = () => {}) {
    const memory = new Map();
    function get(key) {
      if (memory.has(key)) return memory.get(key);
      try { return storage.getItem(key); } catch { warn(); return null; }
    }
    function put(key, value) {
      memory.set(key, value);
      try { storage.setItem(key, value); return true; } catch { warn(); return false; }
    }
    function remove(key) {
      memory.set(key, null);
      try { storage.removeItem(key); return true; } catch { warn(); return false; }
    }
    function read(scope, key, fallback) {
      try { const v = JSON.parse(get(keyFor(scope, key))); return v ?? fallback; } catch { return fallback; }
    }
    function write(scope, key, value) { return put(keyFor(scope, key), JSON.stringify(value)); }
    // Old unscoped data is copied only into the scope identified by the old
    // sync marker. Legacy bytes remain as recovery evidence; never auto-import
    // guest or unknown data into a member's account.
    function migrate(scope) {
      if (read(scope, "migrated", false)) return;
      const owner = get("fsr:syncUser");
      if (scope !== scopeFor(owner)) { write(scope, "migrated", true); return; }
      let any = false;
      for (const key of KEYS) {
        if (get(keyFor(scope, key)) !== null) continue;
        const raw = get(key);
        if (raw !== null) { put(keyFor(scope, key), raw); any = true; }
      }
      if (any && scope !== GUEST) write(scope, "dirty", true);
      write(scope, "migrated", true);
    }
    function snapshot(scope) {
      migrate(scope);
      return data(Object.fromEntries(fields.map((f, i) => [f, read(scope, KEYS[i], [])])));
    }
    function clear(scope) {
      let ok = true;
      for (const k of [...KEYS, "dirty", "base", "recoveries"]) if (!remove(keyFor(scope, k))) ok = false;
      // Explicit clearing must not resurrect legacy content next visit.
      if (scope === scopeFor(get("fsr:syncUser"))) {
        for (const k of KEYS) if (!remove(k)) ok = false;
      }
      if (!write(scope, "migrated", true)) ok = false;
      return ok;
    }
    return { read, write, snapshot, clear };
  }
  // A dirty browser may write ONLY against the exact server version it read.
  // Unknown bases or divergent server versions stop until the owner resolves
  // the conflict. Equal data needs no write, even for legacy migrations.
  function decide({ local, remote, dirty, base }) {
    if (equal(local, remote)) return "match";
    if (!dirty) return "pull";
    const revision = remote ? remote.updated_at : null;
    return base && base.known && base.revision === revision ? "push" : "conflict";
  }
  const api = { GUEST, KEYS, scopeFor, empty, data, equal, make, decide };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.AccountData = api;
})(typeof window === "undefined" ? globalThis : window);
