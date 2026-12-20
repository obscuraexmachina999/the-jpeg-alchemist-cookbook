// Staging isolation guards: tools/check-config.mjs and tools/make-staging.mjs.
// Offline; works on temporary copies of the site.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { execFileSync } = require("node:child_process");

const ROOT = path.join(__dirname, "..");
const load = () => Promise.all([import("../tools/check-config.mjs"), import("../tools/make-staging.mjs")]);
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), "jacb-cfg-"));
const STAGING_REF = "abcdefghijklmnopqrst";
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const jwt = (payload) => `${b64({ alg: "HS256", typ: "JWT" })}.${b64(payload)}.c2ln`;
const STAGING_KEY = jwt({ iss: "supabase", ref: STAGING_REF, role: "anon" });

function copySite() {
  const dir = tmp();
  for (const f of fs.readdirSync(ROOT)) if (f === "index.html" || f === "styles.css" || f.endsWith(".js")) fs.copyFileSync(path.join(ROOT, f), path.join(dir, f));
  return dir;
}
const setConfig = (dir, edit) => {
  const p = path.join(dir, "config.js");
  fs.writeFileSync(p, edit(fs.readFileSync(p, "utf8")));
};

test("the checkout passes the production check and fails the staging check", async () => {
  const [{ checkSite }] = await load();
  assert.deepStrictEqual(checkSite(ROOT, "production"), []);
  const s = checkSite(ROOT, "staging");
  assert.ok(s.some((p) => p.includes("LIVE project")));
  assert.ok(s.some((p) => p.includes("noindex")));
});

test("production check catches dangerous keys and mismatches", async () => {
  const [{ checkSite, PRODUCTION_REF }] = await load();
  const cases = [
    [(c) => c.replace(/supabaseAnonKey: "[^"]*"/, 'supabaseAnonKey: "sb_secret_abcdefghijklmnopqrstuvwxyz"'), "SECRET key"],
    [(c) => c.replace(/supabaseAnonKey: "[^"]*"/, `supabaseAnonKey: "${jwt({ ref: PRODUCTION_REF, role: "service_role" })}"`), 'role "service_role"'],
    [(c) => c.replace(/supabaseAnonKey: "[^"]*"/, `supabaseAnonKey: "${STAGING_KEY}"`), "belongs to project"],
    [(c) => c.replace(/supabaseAnonKey: "[^"]*"/, 'supabaseAnonKey: "YOUR-ANON-KEY"'), "placeholder"],
    [(c) => c.replace("demo: false", "demo: true"), "demo is on"],
    [(c) => c.replace(/siteUrl: "[^"]*"/, 'siteUrl: "https://example.org/"'), "siteUrl is"],
    [(c) => c.replace(PRODUCTION_REF + ".supabase", STAGING_REF + ".supabase"), "not the live project"],
  ];
  for (const [edit, expect] of cases) {
    const dir = copySite();
    setConfig(dir, edit);
    const problems = checkSite(dir, "production");
    assert.ok(problems.some((p) => p.includes(expect)), `${expect}: ${JSON.stringify(problems)}`);
  }
  // CSP that allows an extra host, and a noindex tag on production
  const dir = copySite();
  const ip = path.join(dir, "index.html");
  fs.writeFileSync(ip, fs.readFileSync(ip, "utf8").replace("connect-src 'self'", "connect-src 'self' https://evil.example").replace("<title>", '<meta name="robots" content="noindex, nofollow"><title>'));
  const problems = checkSite(dir, "production");
  assert.ok(problems.some((p) => p.includes("other hosts")));
  assert.ok(problems.some((p) => p.includes("noindex")));
});

test("the publishable-key change passes the production check on main", async () => {
  const [{ checkSite }] = await load();
  const dir = copySite();
  const patch = fs.readFileSync(path.join(ROOT, "docs/changes/publishable-key/0001-switch-to-publishable-key.patch"), "utf8");
  const key = /^\+\s*supabaseAnonKey: "(sb_publishable_[^"]+)"/m.exec(patch);
  assert.ok(key, "patch sets a publishable key");
  assert.match(patch, /^\+\+\+ b\/config\.js$/m);
  assert.strictEqual((patch.match(/^\+\+\+ /gm) || []).length, 1, "patch touches config.js only");
  setConfig(dir, (c) => c.replace(/supabaseAnonKey: "[^"]*"/, `supabaseAnonKey: "${key[1]}"`));
  assert.deepStrictEqual(checkSite(dir, "production"), []);
});

test("make-staging builds an isolated copy that passes the staging check", async () => {
  const [{ checkSite }, { makeStaging }] = await load();
  const out = path.join(tmp(), "site");
  makeStaging({ url: `https://${STAGING_REF}.supabase.co`, key: STAGING_KEY, site: "https://jacb-staging.github.io/cookbook/", out });
  assert.deepStrictEqual(checkSite(out, "staging"), []);
  const html = fs.readFileSync(path.join(out, "index.html"), "utf8");
  assert.match(html, /noindex/);
  assert.match(html, new RegExp(`connect-src 'self' https://${STAGING_REF}\\.supabase\\.co;`));
  assert.ok(!fs.existsSync(path.join(out, "supabase")), "server code is not copied");
  assert.ok(!fs.existsSync(path.join(out, "tests")) && !fs.existsSync(path.join(out, "docs")));
  assert.ok(fs.existsSync(path.join(out, "vendor/supabase.js")) && fs.existsSync(path.join(out, "fonts")));
  // the checkout is untouched
  assert.deepStrictEqual(checkSite(ROOT, "production"), []);
  // and it works as a command
  const out2 = path.join(tmp(), "site");
  execFileSync(process.execPath, [path.join(ROOT, "tools/make-staging.mjs"), "--url", `https://${STAGING_REF}.supabase.co`, "--key", "sb_publishable_abcdefghijklmnopqrstuv", "--site", "http://localhost:8000/", "--out", out2]);
  execFileSync(process.execPath, [path.join(ROOT, "tools/check-config.mjs"), "--expect", "staging", "--dir", out2]);
});

test("make-staging refuses the live project, the live origin and secret keys", async () => {
  const [{ PRODUCTION_REF }, { makeStaging }] = await load();
  const good = { url: `https://${STAGING_REF}.supabase.co`, key: STAGING_KEY, site: "https://jacb-staging.github.io/cookbook/" };
  const refuse = (over, msg) => assert.throws(() => makeStaging({ ...good, out: path.join(tmp(), "s"), ...over }), msg);
  refuse({ url: `https://${PRODUCTION_REF}.supabase.co` }, /LIVE project/);
  refuse({ site: "https://obscuraexmachina999.github.io/jacb-staging/" }, /live site's origin/);
  refuse({ key: "sb_secret_abcdefghijklmnopqrstuvwxyz" }, /SECRET/);
  refuse({ key: jwt({ ref: STAGING_REF, role: "service_role" }) }, /service_role/);
  refuse({ key: jwt({ ref: "zzzzzzzzzzzzzzzzzzzz", role: "anon" }) }, /belongs to project/);
  refuse({ site: "http://staging.example.org/" }, /https/);
  refuse({ out: tmp() }, /already exists/);
});
