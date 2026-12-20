"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const AccountData = require("../account-data");

async function harness() {
  const rows = new Map([["alice", { ...AccountData.empty(), user_id: "alice", updated_at: "r1" }], ["bob", { ...AccountData.empty(), user_id: "bob", updated_at: "rB" }]]);
  let session = { user: { id: "alice" } }, callback, beforeWrite, sequence = 1;
  const operations = [];
  const sb = {
    auth: {
      onAuthStateChange(fn) { callback = fn; },
      async getSession() { return { data: { session }, error: null }; },
      async signOut() { session = null; callback("SIGNED_OUT", session); return { error: null }; }
    },
    from(table) {
      let mode = "select", values, filters = {};
      const q = {
        select() { return q; }, update(v) { mode = "update"; values = v; return q; },
        insert(v) { mode = "insert"; values = v; return q; },
        eq(k, v) { filters[k] = v; return q; },
        async maybeSingle() {
          if (table === "profiles") return { data: { id: filters.id }, error: null };
          if (mode === "update" && beforeWrite) { const fn = beforeWrite; beforeWrite = null; await fn(); }
          const row = rows.get(filters.user_id);
          operations.push({ mode, filters: { ...filters } });
          if (mode === "update") {
            if (!row || row.updated_at !== filters.updated_at || session?.user.id !== filters.user_id)
              return { data: null, error: null };
            Object.assign(row, values, { updated_at: "new" + ++sequence });
          }
          return { data: row ? { ...row } : null, error: null };
        },
        async single() {
          operations.push({ mode, user: values.user_id });
          if (rows.has(values.user_id)) return { error: { message: "duplicate key" } };
          rows.set(values.user_id, { ...values, updated_at: "new" + ++sequence });
          return { data: rows.get(values.user_id), error: null };
        }
      };
      return q;
    }
  };
  const window = { CB_CONFIG: { supabaseUrl: "https://test.invalid", supabaseAnonKey: "fake" }, supabase: { createClient: () => sb } };
  const context = { window, AccountData, URLSearchParams, location: { search: "", origin: "http://localhost", pathname: "/", hash: "" },
    history: { replaceState() {} }, setTimeout: () => {}, console };
  vm.runInNewContext(fs.readFileSync(require.resolve("../community.js"), "utf8"), context);
  const C = window.Community, identities = [];
  C.onIdentityChange = uid => identities.push(uid);
  await C.init();
  return { C, rows, operations, identities, intercept(fn) { beforeWrite = fn; },
    switchTo(id) { session = id ? { user: { id } } : null; callback(id ? "SIGNED_IN" : "SIGNED_OUT", session); } };
}
test("conditional database update includes the exact user and revision", async () => {
  const h = await harness();
  const revision = await h.C.pushData("alice", { drafts: [{ name: "a" }] }, "r1");
  assert.equal(revision, h.rows.get("alice").updated_at);
  assert.deepEqual(h.operations[0].filters, { user_id: "alice", updated_at: "r1" });
  assert.deepEqual(h.rows.get("bob").drafts, []);
});
test("a concurrent server change fails the compare-and-swap, never falls back to insert", async () => {
  const h = await harness();
  h.intercept(() => { h.rows.get("alice").updated_at = "r2"; h.rows.get("alice").drafts = [{ name: "newer" }]; });
  await assert.rejects(h.C.pushData("alice", { drafts: [{ name: "stale" }] }, "r1"), /conflict/);
  assert.equal(h.rows.get("alice").drafts[0].name, "newer");
  assert.equal(h.operations.length, 1);
});
test("a session change during sync rejects the old user's request and never writes the new account", async () => {
  const h = await harness();
  h.intercept(() => h.switchTo("bob"));
  await assert.rejects(h.C.pushData("alice", { drafts: [{ name: "private A" }] }, "r1"), /Account changed/);
  assert.deepEqual(h.rows.get("bob").drafts, []);
  assert.deepEqual(h.rows.get("alice").drafts, []);
  assert.deepEqual(h.identities, ["alice", "bob"]);
  await assert.rejects(h.C.pullData("alice"), /Account changed/);
});
test("a duplicate first insert refuses to overwrite an existing server row", async () => {
  const h = await harness();
  await assert.rejects(h.C.pushData("alice", { drafts: [{ name: "old" }] }, null), /duplicate key/);
  assert.deepEqual(h.rows.get("alice").drafts, []);
  assert.equal(h.operations.length, 1);
});
