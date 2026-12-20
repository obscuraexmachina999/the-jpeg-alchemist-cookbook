"use strict";
// Keeps the browser's recipe and media rules in step with the database
// (public.valid_recipe and public.owns_media_path in supabase/migrations/).
const { test } = require("node:test");
const assert = require("node:assert/strict");
const S = require("../community-safety");
const BUILT_IN = require("./db/builtin-recipes.json");
const uid = "12345678-abcd-abcd-abcd-123456789abc";

test("every built-in recipe can be shared unchanged, apart from internal fields", () => {
  const internal = new Set(["id", "collection", "origin", "base", "concept", "drafted", "draftWhy"]);
  assert.equal(BUILT_IN.length, 110);
  for (const r of BUILT_IN) {
    const out = S.recipe(r, true);
    const kept = Object.fromEntries(Object.entries(r).filter(([k]) => !internal.has(k)));
    assert.deepEqual(out, kept, r.id);
  }
});
test("fallback simulation and see-also links survive sharing", () => {
  const out = S.recipe({ name: "X", fallback: "Classic Chrome", seeAlso: ["provia-base"] }, true);
  assert.deepEqual(out, { name: "X", fallback: "Classic Chrome", seeAlso: ["provia-base"] });
});
test("unset (null) fields don't block sharing", () => {
  assert.deepEqual(S.recipe({ name: "X", highlight: null, notes: null }, true), { name: "X" });
});
test("settings outside the camera's range are refused, as in the database", () => {
  assert.throws(() => S.recipe({ highlight: 99 }, true), /highlight/);
  assert.throws(() => S.recipe({ wbShiftRed: "+3" }, true), /wbShiftRed/);
  assert.deepEqual(S.recipe({ highlight: 99, shadow: -1.5 }), { shadow: -1.5 });
});
test("text and list sizes match the database limits", () => {
  assert.throws(() => S.recipe({ notes: "x".repeat(2001) }, true), /notes/);
  assert.throws(() => S.recipe({ tags: Array(31).fill("t") }, true), /tags/);
  assert.throws(() => S.recipe({ tags: ["x".repeat(201)] }, true), /tags/);
  assert.throws(() => S.recipe({ ratings: [["x".repeat(61), 3]] }, true), /ratings/);
  assert.deepEqual(S.recipe({ notes: "x".repeat(2000) }, true), { notes: "x".repeat(2000) });
});
test("credit links refuse quotes and angle brackets", () => {
  assert.deepEqual(S.recipe({ creditUrl: 'https://a.b/"><img src=x>' }), {});
  assert.deepEqual(S.recipe({ creditUrl: "https://a.b/look" }), { creditUrl: "https://a.b/look" });
});
test("media paths must be one of the four upload folders and an image file", () => {
  for (const ok of ["avatar", "banner", "feed", "recipes"]) assert.equal(S.mediaPath(`${uid}/${ok}/a.jpg`, "https://p.co"), `${uid}/${ok}/a.jpg`);
  for (const bad of [`${uid}/other/a.jpg`, `${uid}/feed/a.svg`, `${uid}/feed/a.html`, `${uid}/feed/sub/a.jpg`, `${uid}/a.jpg`])
    assert.equal(S.mediaPath(bad, "https://p.co"), "", bad);
});
test("display keeps the valid entries of a partly malformed list; sharing refuses it", () => {
  const bad = { ratings: [["Everyday", 4], ["Street", "x"], ["Night", -3]], tags: ["film", {}, "soft"] };
  assert.deepEqual(S.recipe(bad), { ratings: [["Everyday", 4]], tags: ["film", "soft"] });
  assert.throws(() => S.recipe(bad, true), /Invalid recipe field/);
});
