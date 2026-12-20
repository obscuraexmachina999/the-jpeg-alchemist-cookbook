// Runs the real Edge Function entry point (supabase/functions/media-upload/index.ts)
// under Deno, with the real supabase-js, against a fake Supabase HTTP server
// that records every request. Proves the wiring: the member's session is
// checked with Supabase Auth, can_post runs as the member, and the clean file
// is stored with the secret key. Run with tests/functions/run.sh.
import http from "node:http";
import { spawn } from "node:child_process";
import fs from "node:fs";
import assert from "node:assert/strict";

const DENO = process.env.DENO || "deno";
const ROOT = new URL("../../", import.meta.url).pathname;
const UID = "11111111-2222-4333-8444-555555555555";
const seen = [];
const mock = http.createServer((req, res) => {
  const chunks = [];
  req.on("data", c => chunks.push(c));
  req.on("end", () => {
    const body = Buffer.concat(chunks), auth = req.headers.authorization || "", apikey = req.headers.apikey || "";
    seen.push({ method: req.method, url: req.url, auth, apikey, type: req.headers["content-type"], body });
    const json = (status, data) => { res.writeHead(status, { "content-type": "application/json" }); res.end(JSON.stringify(data)); };
    if (req.url.startsWith("/auth/v1/user")) {
      if (auth === "Bearer good-member" || auth === "Bearer banned-member") return json(200, { id: UID, aud: "authenticated", role: "authenticated", email: "m@example.com" });
      return json(401, { code: 401, msg: "invalid JWT" });
    }
    if (req.url.startsWith("/rest/v1/rpc/can_post")) return json(200, auth === "Bearer good-member");
    if (req.url.startsWith("/storage/v1/object/media/")) return json(200, { Key: "media/" + req.url.split("/storage/v1/object/media/")[1], Id: "x" });
    json(404, { message: "not mocked " + req.url });
  });
});
await new Promise(r => mock.listen(0, "127.0.0.1", r));
const base = `http://127.0.0.1:${mock.address().port}`;
const fnPort = 8000 + Math.floor(Math.random() * 900);

const deno = spawn(DENO, ["run", "--quiet", "--allow-net", "--allow-env", "--allow-read", "--no-prompt", ROOT + "supabase/functions/media-upload/index.ts"], {
  env: { ...process.env, NO_COLOR: "1", SUPABASE_URL: base, JACB_TEST_PORT: String(fnPort),
    SUPABASE_PUBLISHABLE_KEYS: JSON.stringify({ default: "sb_publishable_test" }), SUPABASE_SECRET_KEYS: JSON.stringify({ default: "sb_secret_test" }),
    SUPABASE_ANON_KEY: "legacy-anon", SUPABASE_SERVICE_ROLE_KEY: "legacy-service", ALLOWED_ORIGINS: "https://site.example" },
  stdio: ["ignore", "pipe", "pipe"] });
let log = "";
deno.stdout.on("data", d => log += d); deno.stderr.on("data", d => log += d);
const fnUrl = `http://127.0.0.1:${fnPort}/`;
const results = [];
const check = (ok, msg) => { results.push([ok, msg]); console.log((ok ? "PASS " : "FAIL ") + msg); };
try {
  for (let i = 0; i < 120; i++) { try { await fetch(fnUrl, { method: "OPTIONS" }); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
  const jpg = fs.readFileSync(ROOT + "tests/fixtures/meta.jpg");
  const post = (token, folder = "feed", body = jpg) => fetch(fnUrl, { method: "POST", body,
    headers: { authorization: "Bearer " + token, "x-jacb-folder": folder, origin: "https://site.example", "content-type": "image/jpeg" } });

  const pre = await fetch(fnUrl, { method: "OPTIONS", headers: { origin: "https://site.example" } });
  check(pre.status === 204 && pre.headers.get("access-control-allow-origin") === "https://site.example", "preflight allows the site origin");

  let r = await post("good-member");
  const ok = await r.json();
  check(r.status === 200 && new RegExp(`^${UID}/feed/[0-9a-f-]{36}\\.jpg$`).test(ok.path), "member upload accepted: " + JSON.stringify(ok));
  const authCall = seen.find(s => s.url.startsWith("/auth/v1/user"));
  check(authCall && authCall.auth === "Bearer good-member" && authCall.apikey === "sb_publishable_test", "session checked with Supabase Auth using the publishable key");
  const rpc = seen.find(s => s.url.startsWith("/rest/v1/rpc/can_post"));
  check(rpc && rpc.auth === "Bearer good-member", "can_post runs as the member (their row-level security)");
  const store = seen.find(s => s.url.startsWith("/storage/v1/object/media/"));
  check(store && store.apikey === "sb_secret_test" && store.url.endsWith(ok.path), "file stored with the secret key at the returned path");
  const stored = store ? store.body : Buffer.alloc(0);
  check(stored.length > 0 && !["LeakyCam", "Secret Person", "secret comment", "Exif\0\0", "xmpmeta"].some(s => stored.includes(Buffer.from(s))), "stored bytes carry no EXIF, XMP or comment");
  check(store && /image\/jpeg/.test(store.type || ""), "stored with the detected content type");

  const before = seen.filter(s => s.url.startsWith("/storage/")).length;
  r = await post("banned-member"); check(r.status === 403, "suspended / no-terms member refused (403)");
  r = await post("forged-token"); check(r.status === 401, "invalid session refused (401)");
  r = await post("good-member", "../../other"); check(r.status === 400, "unknown folder refused (400)");
  r = await post("good-member", "feed", Buffer.from("<svg/>")); check(r.status === 415, "non-image refused (415)");
  r = await fetch(fnUrl, { method: "POST", body: jpg, headers: { authorization: "Bearer good-member", "x-jacb-folder": "feed", origin: "https://evil.example" } });
  check(r.status === 403, "other website refused (403)");
  check(seen.filter(s => s.url.startsWith("/storage/")).length === before, "nothing stored for refused requests");
} catch (e) {
  check(false, "error: " + e.message + "\n" + log);
} finally {
  deno.kill(); mock.close();
}
const failed = results.filter(r => !r[0]).length;
console.log(failed ? `${failed} FAILED` : "ALL PASSED");
process.exit(failed ? 1 : 0);
