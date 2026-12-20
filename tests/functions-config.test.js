// Shared Edge Function configuration (supabase/functions/_shared/config.mjs):
// the staging/production isolation rules and key loading. Offline.
const test = require("node:test");
const assert = require("node:assert/strict");
const load = () => import("../supabase/functions/_shared/config.mjs");
const PROD = "https://fhmbhxqaiqarkytpuxgt.supabase.co";
const STAGING = "https://abcdefghijklmnopqrst.supabase.co";

test("origins: required, exact origins only, no wildcards", async () => {
  const { parseOrigins } = await load();
  assert.throws(() => parseOrigins("", STAGING), /not set/);
  assert.throws(() => parseOrigins("*", STAGING), /wildcards/);
  assert.throws(() => parseOrigins("https://*.github.io", STAGING), /wildcards/);
  assert.throws(() => parseOrigins("https://x.github.io/path", STAGING), /not an origin/);
  assert.throws(() => parseOrigins("http://x.example", STAGING), /not an origin/, "plain http only for localhost");
  assert.deepEqual(parseOrigins(" https://a.example , http://localhost:8000 ", STAGING), ["https://a.example", "http://localhost:8000"]);
});

test("origins: production accepts only the production site; staging never accepts it", async () => {
  const { parseOrigins, PRODUCTION_ORIGIN } = await load();
  assert.deepEqual(parseOrigins(PRODUCTION_ORIGIN, PROD), [PRODUCTION_ORIGIN]);
  assert.throws(() => parseOrigins("http://localhost:8000", PROD), /production project accepts only/);
  assert.throws(() => parseOrigins(`${PRODUCTION_ORIGIN},https://staging.example`, PROD), /production project accepts only/);
  assert.throws(() => parseOrigins(PRODUCTION_ORIGIN, STAGING), /staging project must not accept/);
  assert.deepEqual(parseOrigins("https://me.github.io", STAGING), ["https://me.github.io"]);
});

test("keys: new keys preferred, legacy accepted, missing refused", async () => {
  const { loadConfig } = await load();
  const env = o => n => o[n] || "";
  const both = { SUPABASE_URL: STAGING, ALLOWED_ORIGINS: "https://s.example",
    SUPABASE_PUBLISHABLE_KEYS: '{"default":"sb_publishable_x"}', SUPABASE_SECRET_KEYS: '{"default":"sb_secret_x"}',
    SUPABASE_ANON_KEY: "legacy-anon", SUPABASE_SERVICE_ROLE_KEY: "legacy-service" };
  let c = loadConfig(env(both));
  assert.equal(c.publicKey, "sb_publishable_x"); assert.equal(c.secretKey, "sb_secret_x");
  assert.deepEqual(c.secretKeys, ["sb_secret_x", "legacy-service"]);
  c = loadConfig(env({ ...both, SUPABASE_PUBLISHABLE_KEYS: "", SUPABASE_SECRET_KEYS: "not json" }));
  assert.equal(c.publicKey, "legacy-anon"); assert.equal(c.secretKey, "legacy-service");
  assert.throws(() => loadConfig(env({ ...both, SUPABASE_SECRET_KEYS: "", SUPABASE_SERVICE_ROLE_KEY: "" })), /keys missing/);
  assert.throws(() => loadConfig(env({ ...both, ALLOWED_ORIGINS: "" })), /not set/);
  assert.deepEqual(loadConfig(env({ ...both, ALLOWED_ORIGINS: "" }), { needOrigins: false }).allowedOrigins, []);
});

test("secret comparison and media paths", async () => {
  const { sameSecret, MEDIA_PATH, projectRef } = await load();
  assert.ok(sameSecret("sb_secret_x", "sb_secret_x"));
  assert.ok(!sameSecret("sb_secret_x", "sb_secret_y"));
  assert.ok(!sameSecret("", ""), "an empty key never matches");
  assert.ok(!sameSecret("sb_secret_x", "sb_secret_xx"));
  assert.ok(MEDIA_PATH.test("11111111-2222-4333-8444-555555555555/feed/abc-1.jpg"));
  for (const bad of ["../x.jpg", "11111111-2222-4333-8444-555555555555/other/a.jpg", "11111111-2222-4333-8444-555555555555/feed/a.svg", "https://x/y.jpg", "11111111-2222-4333-8444-555555555555/feed/../a.jpg"])
    assert.ok(!MEDIA_PATH.test(bad), bad);
  assert.equal(projectRef(PROD), "fhmbhxqaiqarkytpuxgt");
  assert.equal(projectRef("http://127.0.0.1:5000"), "");
});
