"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const A = require("../account-data");
function storage(seed = {}) {
  const values = new Map(Object.entries(seed));
  return { getItem: k => values.get(k) ?? null, setItem: (k, v) => values.set(k, v), removeItem: k => values.delete(k) };
}
const d = name => ({ ...A.empty(), drafts: [{ id: name, name }] });
test("guest and two account scopes have independent data", () => {
  const s = A.make(storage({ "fsr:drafts": JSON.stringify(d("guest").drafts) }));
  assert.deepEqual(s.snapshot("guest"), d("guest"));
  for (const user of ["user:alice", "user:bob"]) assert.deepEqual(s.snapshot(user), A.empty());
  s.write("user:alice", "fsr:drafts", d("private A").drafts);
  assert.deepEqual(s.snapshot("user:alice"), d("private A"));
  assert.deepEqual(s.snapshot("user:bob"), A.empty());
  assert.deepEqual(s.snapshot("guest"), d("guest"));
});
test("legacy account drafts only migrate to the recorded prior account", () => {
  const raw = storage({ "fsr:syncUser": "alice", "fsr:drafts": JSON.stringify(d("legacy A").drafts) });
  const s = A.make(raw);
  assert.deepEqual(s.snapshot("guest"), A.empty());
  assert.deepEqual(s.snapshot("user:bob"), A.empty());
  assert.deepEqual(s.snapshot("user:alice"), d("legacy A"));
  assert.equal(s.read("user:alice", "dirty", false), true);
  assert.equal(s.read("user:bob", "dirty", false), false);
  assert.equal(s.read("user:alice", "base", null), null);
});
test("explicit account clearing does not resurrect legacy drafts or touch guest / other members", () => {
  const raw = storage({ "fsr:syncUser": "alice", "fsr:drafts": JSON.stringify(d("legacy A").drafts) });
  const s = A.make(raw);
  s.snapshot("user:alice");
  s.write("user:alice", "recoveries", [d("old")]);
  s.write("user:bob", "fsr:drafts", d("private B").drafts);
  s.clear("user:alice");
  const reopened = A.make(raw);
  assert.deepEqual(reopened.snapshot("user:alice"), A.empty());
  assert.deepEqual(reopened.read("user:alice", "recoveries", []), []);
  assert.deepEqual(reopened.snapshot("user:bob"), d("private B"));
});
test("a storage write failure is reported; this session retains isolated in-memory values", () => {
  let warned = 0;
  const s = A.make({ getItem: () => null, setItem: () => { throw new Error("quota"); }, removeItem: () => {} }, () => warned++);
  assert.equal(s.write("user:alice", "fsr:drafts", d("unsaved A").drafts), false);
  assert.deepEqual(s.snapshot("user:alice"), d("unsaved A"));
  assert.deepEqual(s.snapshot("user:bob"), A.empty());
  assert.ok(warned);
});
test("a clean browser loads server data; dirty unknown baseline conflicts rather than uploading", () => {
  const remote = { ...d("server"), updated_at: "r1" };
  assert.equal(A.decide({ local: A.empty(), remote, dirty: false, base: null }), "pull");
  assert.equal(A.decide({ local: d("legacy A"), remote, dirty: true, base: null }), "conflict");
});
test("a stale server revision is never overwritten, even after repeated attempts", () => {
  const remote = { ...d("newer on server"), updated_at: "r2" };
  const args = { local: d("older local"), remote, dirty: true, base: { known: true, revision: "r1" } };
  assert.equal(A.decide(args), "conflict");
  assert.equal(A.decide(args), "conflict");
});
test("only a dirty browser with exactly the same server revision can push", () => {
  const remote = { ...d("server"), updated_at: "r1" };
  assert.equal(A.decide({ local: d("edited"), remote, dirty: true, base: { known: true, revision: "r1" } }), "push");
  assert.equal(A.decide({ local: d("edited"), remote: null, dirty: true, base: { known: true, revision: null } }), "push");
  assert.equal(A.decide({ local: d("edited"), remote: null, dirty: true, base: { known: true, revision: "r1" } }), "conflict");
});
test("identical data never triggers a needless write; object order does not matter", () => {
  assert.equal(A.decide({ local: d("same"), remote: { ...d("same"), updated_at: "r2" }, dirty: true }), "match");
  assert.equal(A.equal({ drafts: [{ name: "test", id: "a" }] }, { drafts: [{ id: "a", name: "test" }] }), true);
});
