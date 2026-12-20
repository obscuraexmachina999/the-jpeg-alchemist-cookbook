// Runs the real Edge Function entry points (supabase/functions/*/index.ts)
// under Deno, with the pinned supabase-js, against a fake Supabase HTTP server
// that records every request. Proves the wiring of all three functions:
//   media-upload  session checked with Supabase Auth, can_post as the member,
//                 quota reserved/committed with the secret key, clean bytes stored
//   media-sign    visibility decided as the caller, URLs signed by the server
//                 with a fixed 15-minute lifetime the caller can't change
//   media-janitor secret key required, report by default, moves only listed
//                 paths that are still orphans, never deletes
// and that a function refuses to start with missing or crossed configuration.
// Run with tests/functions/run.sh.
import http from "node:http";
import { spawn } from "node:child_process";
import fs from "node:fs";

const DENO = process.env.DENO || "deno";
const ROOT = new URL("../../", import.meta.url).pathname;
const UID = "11111111-2222-4333-8444-555555555555";
const VISIBLE = `${UID}/feed/0b0b0b0b-0000-4000-8000-000000000001.jpg`;
const PRIVATE = `${UID}/feed/0b0b0b0b-0000-4000-8000-000000000002.jpg`;
const ORPHAN = `${UID}/feed/0b0b0b0b-0000-4000-8000-000000000003.jpg`;
const seen = [];
let quotaAnswer = "ok";
const json = (res, status, data) => { res.writeHead(status, { "content-type": "application/json" }); res.end(JSON.stringify(data)); };
const mock = http.createServer((req, res) => {
  const chunks = [];
  req.on("data", c => chunks.push(c));
  req.on("end", () => {
    const body = Buffer.concat(chunks), auth = req.headers.authorization || "", apikey = req.headers.apikey || "";
    let parsed = null; try { parsed = JSON.parse(body.toString()); } catch {}
    seen.push({ method: req.method, url: req.url, auth, apikey, type: req.headers["content-type"], body, json: parsed });
    const u = req.url;
    if (u.startsWith("/auth/v1/user")) {
      if (auth === "Bearer good-member" || auth === "Bearer banned-member") return json(res, 200, { id: UID, aud: "authenticated", role: "authenticated" });
      return json(res, 401, { code: 401, msg: "invalid JWT" });
    }
    if (u.startsWith("/rest/v1/rpc/can_post")) return json(res, 200, auth === "Bearer good-member");
    if (u.startsWith("/rest/v1/rpc/media_reserve_upload")) return apikey === "sb_secret_test" ? json(res, 200, quotaAnswer) : json(res, 401, { message: "no" });
    if (u.startsWith("/rest/v1/rpc/media_commit_upload") || u.startsWith("/rest/v1/rpc/media_release_upload")) return json(res, 200, null);
    if (u.startsWith("/rest/v1/rpc/media_visible_many")) {
      if (auth === "Bearer expired-member") return json(res, 401, { code: "PGRST301", message: "JWT expired" });
      const names = (parsed && parsed.p_names) || [];
      const member = auth === "Bearer good-member";          // the owner sees everything of theirs
      return json(res, 200, names.filter(n => member ? true : n === VISIBLE));
    }
    if (u.startsWith("/rest/v1/rpc/media_orphans")) return apikey === "sb_secret_test" ? json(res, 200, [{ name: ORPHAN, bytes: 1234, created_at: "2026-12-01T00:00:00Z" }]) : json(res, 401, {});
    if (u.startsWith("/rest/v1/rpc/media_not_public")) return json(res, 200, [{ name: ORPHAN }, { name: PRIVATE }]);
    if (u.startsWith("/storage/v1/object/sign/media")) {
      if (apikey !== "sb_secret_test") return json(res, 403, { message: "signing needs the secret key in this mock" });
      return json(res, 200, parsed.paths.map(p => ({ path: p, signedURL: `/object/sign/media/${p}?token=exp${parsed.expiresIn}`, error: null })));
    }
    if (u === "/storage/v1/object/move") return apikey === "sb_secret_test" ? json(res, 200, { message: "Successfully moved" }) : json(res, 403, {});
    if (u.startsWith("/storage/v1/object/media/")) return json(res, 200, { Key: "media/" + u.split("/storage/v1/object/media/")[1], Id: "x" });
    json(res, 404, { message: "not mocked " + u });
  });
});
await new Promise(r => mock.listen(0, "127.0.0.1", r));
const base = `http://127.0.0.1:${mock.address().port}`;
const keys = { SUPABASE_URL: base, SUPABASE_PUBLISHABLE_KEYS: JSON.stringify({ default: "sb_publishable_test" }),
  SUPABASE_SECRET_KEYS: JSON.stringify({ default: "sb_secret_test" }), SUPABASE_ANON_KEY: "legacy-anon", SUPABASE_SERVICE_ROLE_KEY: "legacy-service" };

const procs = [];
const BASE_PORT = 20000 + Math.floor(Math.random() * 20000);
let log = "";
function start(fn, env) {
  const port = BASE_PORT + procs.length;
  const p = spawn(DENO, ["run", "--quiet", "--allow-net", "--allow-env", "--allow-read", "--no-prompt", ROOT + `supabase/functions/${fn}/index.ts`], {
    env: { ...process.env, NO_COLOR: "1", JACB_TEST_PORT: String(port), ...keys, ...env }, stdio: ["ignore", "pipe", "pipe"] });
  let out = ""; p.stdout.on("data", d => { out += d; log += d; }); p.stderr.on("data", d => { out += d; log += d; });
  procs.push(p);
  return { url: `http://127.0.0.1:${port}/`, proc: p, output: () => out };
}
async function ready(url) { for (let i = 0; i < 120; i++) { try { await fetch(url, { method: "OPTIONS" }); return true; } catch { await new Promise(r => setTimeout(r, 500)); } } return false; }
const exited = p => new Promise(r => { if (p.exitCode !== null) r(p.exitCode); else p.on("exit", r); setTimeout(() => r("running"), 20000); });

const results = [];
const check = (ok, msg) => { results.push([ok, msg]); console.log((ok ? "PASS " : "FAIL ") + msg); };
const SITE = "https://site.example";
try {
  const up = start("media-upload", { ALLOWED_ORIGINS: SITE });
  const sign = start("media-sign", { ALLOWED_ORIGINS: SITE });
  const jan = start("media-janitor", {});
  for (const f of [up, sign, jan]) await ready(f.url);

  // ── media-upload ──
  const jpg = fs.readFileSync(ROOT + "tests/fixtures/meta.jpg");
  const post = (token, folder = "feed", body = jpg, origin = SITE) => fetch(up.url, { method: "POST", body,
    headers: { authorization: "Bearer " + token, "x-jacb-folder": folder, origin, "content-type": "image/jpeg" } });
  const pre = await fetch(up.url, { method: "OPTIONS", headers: { origin: SITE } });
  check(pre.status === 204 && pre.headers.get("access-control-allow-origin") === SITE, "upload: preflight allows the site origin");
  let r = await post("good-member");
  const ok = await r.json();
  check(r.status === 200 && new RegExp(`^${UID}/feed/[0-9a-f-]{36}\\.jpg$`).test(ok.path), "upload: member upload accepted");
  const authCall = seen.find(s => s.url.startsWith("/auth/v1/user"));
  check(authCall && authCall.auth === "Bearer good-member" && authCall.apikey === "sb_publishable_test", "upload: session checked with Supabase Auth using the publishable key");
  check(seen.find(s => s.url.startsWith("/rest/v1/rpc/can_post"))?.auth === "Bearer good-member", "upload: can_post runs as the member");
  const reserve = seen.find(s => s.url.startsWith("/rest/v1/rpc/media_reserve_upload"));
  check(reserve && reserve.apikey === "sb_secret_test" && reserve.json.p_uid === UID && reserve.json.p_path === ok.path, "upload: quota reserved with the secret key for this member and path");
  const store = seen.find(s => s.url.startsWith("/storage/v1/object/media/"));
  check(store && store.apikey === "sb_secret_test" && store.url.endsWith(ok.path), "upload: file stored with the secret key at the returned path");
  check(reserve && store && reserve.json.p_bytes === store.body.length, "upload: quota counts the stored (clean) size");
  check(seen.findIndex(s => s === reserve) < seen.findIndex(s => s === store), "upload: quota reserved before storing");
  check(seen.some(s => s.url.startsWith("/rest/v1/rpc/media_commit_upload") && s.json.p_path === ok.path), "upload: reservation committed after storing");
  const stored = store ? store.body : Buffer.alloc(0);
  check(stored.length > 0 && !["LeakyCam", "Secret Person", "secret comment", "Exif\0\0", "xmpmeta"].some(s => stored.includes(Buffer.from(s))), "upload: stored bytes carry no EXIF, XMP or comment");
  const before = seen.filter(s => s.url.startsWith("/storage/")).length;
  r = await post("banned-member"); check(r.status === 403, "upload: suspended / no-terms member refused (403)");
  r = await post("forged-token"); check(r.status === 401, "upload: invalid session refused (401)");
  r = await post("good-member", "../../other"); check(r.status === 400, "upload: unknown folder refused (400)");
  r = await post("good-member", "feed", Buffer.from("<svg/>")); check(r.status === 415, "upload: non-image refused (415)");
  r = await post("good-member", "feed", jpg, "https://evil.example"); check(r.status === 403, "upload: other website refused (403)");
  quotaAnswer = "per_hour";
  r = await post("good-member"); check(r.status === 429 && r.headers.get("retry-after") === "3600", "upload: over the hourly quota refused (429, Retry-After)");
  quotaAnswer = "account_bytes";
  r = await post("good-member"); check(r.status === 507, "upload: account storage full refused (507)");
  quotaAnswer = "ok";
  check(seen.filter(s => s.url.startsWith("/storage/")).length === before, "upload: nothing stored for refused requests");

  // ── media-sign ──
  const signReq = (paths, token, origin = SITE, extra = {}) => fetch(sign.url, { method: "POST", body: JSON.stringify({ paths, ...extra }),
    headers: { "content-type": "application/json", origin, ...(token ? { authorization: "Bearer " + token } : {}) } });
  const callsBefore = seen.length;
  r = await signReq([VISIBLE, PRIVATE], null, SITE, { expiresIn: 315360000 });
  let s1 = await r.json();
  check(r.status === 200 && s1.urls.length === 1 && s1.urls[0].path === VISIBLE && s1.denied.includes(PRIVATE), "sign: a visitor gets only the visible file");
  const vis = seen.slice(callsBefore).find(s => s.url.startsWith("/rest/v1/rpc/media_visible_many"));
  check(vis && vis.apikey === "sb_publishable_test" && vis.auth !== "Bearer sb_secret_test", "sign: a visitor's visibility is checked with the public key, not the secret key");
  const signCall = seen.slice(callsBefore).find(s => s.url.startsWith("/storage/v1/object/sign/media"));
  check(signCall && signCall.json.expiresIn === 900, "sign: lifetime fixed at 900 seconds (15 minutes), client's 10-year request ignored");
  check(s1.expiresIn === 900 && /token=exp900/.test(s1.urls[0].signedUrl) && s1.urls[0].signedUrl.startsWith(base + "/storage/v1/object/sign/media/"), "sign: URL comes from Storage's signing endpoint");
  check(signCall && signCall.json.paths.length === 1, "sign: only allowed paths are sent for signing");
  check(r.headers.get("cache-control") === "no-store", "sign: responses aren't cached");
  r = await signReq([VISIBLE, PRIVATE], "good-member"); s1 = await r.json();
  const memberVis = seen.filter(s => s.url.startsWith("/rest/v1/rpc/media_visible_many")).pop();
  check(r.status === 200 && s1.urls.length === 2 && memberVis.auth === "Bearer good-member", "sign: the owner gets their private file, checked with their own token");
  r = await signReq([VISIBLE], "expired-member"); check(r.status === 401, "sign: an expired session gets 401, not a visitor's answer");
  r = await signReq(Array.from({ length: 101 }, (_, i) => `${UID}/feed/x${i}.jpg`), null); check(r.status === 413, "sign: more than 100 paths refused");
  const n = seen.length;
  r = await signReq(["../../etc/passwd", "https://evil.example/x.jpg", `${UID}/other/x.jpg`], null); s1 = await r.json();
  check(r.status === 200 && s1.urls.length === 0 && seen.length === n, "sign: malformed paths are refused without touching Supabase");
  r = await signReq([VISIBLE], null, "https://evil.example"); check(r.status === 403, "sign: other website refused (403)");
  r = await fetch(sign.url, { method: "POST", body: "nope", headers: { origin: SITE } }); check(r.status === 400, "sign: bad JSON refused (400)");

  // ── media-janitor ──
  const janReq = (body, key = "sb_secret_test", headers = {}) => fetch(jan.url, { method: "POST", body: body === undefined ? "" : JSON.stringify(body),
    headers: { "content-type": "application/json", ...(key ? { apikey: key } : {}), ...headers } });
  r = await janReq({}, null); check(r.status === 401, "janitor: no key refused (401)");
  r = await janReq({}, "sb_publishable_test"); check(r.status === 401, "janitor: the public key is refused (401)");
  r = await janReq({}, "sb_secret_test", { origin: SITE }); check(r.status === 403, "janitor: browser requests refused (403)");
  const movesBefore = seen.filter(s => s.url === "/storage/v1/object/move").length;
  r = await janReq(undefined); let j = await r.json();
  check(r.status === 200 && j.mode === "report" && j.count === 1 && j.items[0].path === ORPHAN, "janitor: report is the default and lists orphans");
  check(seen.filter(s => s.url === "/storage/v1/object/move").length === movesBefore, "janitor: report moves nothing");
  r = await janReq({ mode: "quarantine" }); check(r.status === 400, "janitor: quarantine without an explicit list refused");
  r = await janReq({ mode: "purge", paths: [ORPHAN] }); check(r.status === 400, "janitor: there is no delete/purge mode");
  r = await janReq({ mode: "quarantine", paths: [ORPHAN, VISIBLE] }); j = await r.json();
  const moves = seen.filter(s => s.url === "/storage/v1/object/move").slice(movesBefore);
  check(r.status === 200 && j.moved.length === 1 && j.moved[0] === ORPHAN && j.skipped[0] === VISIBLE, "janitor: only paths that are still orphans are moved");
  check(moves.length === 1 && moves[0].json.bucketId === "media" && moves[0].json.destinationBucket === "media-quarantine" && moves[0].json.sourceKey === ORPHAN && moves[0].json.destinationKey === ORPHAN, "janitor: moved into the private quarantine bucket under the same path");
  r = await janReq({ mode: "restore", paths: [ORPHAN] }); j = await r.json();
  const back = seen.filter(s => s.url === "/storage/v1/object/move").pop();
  check(r.status === 200 && back.json.bucketId === "media-quarantine" && back.json.destinationBucket === "media", "janitor: restore moves a file back");
  r = await janReq({ mode: "report-not-public" }); j = await r.json();
  check(r.status === 200 && j.count === 2, "janitor: lists files visitors can't see (tier-3 rollback preparation)");
  check(!seen.some(s => s.method === "DELETE" || s.url.includes("/object/remove")), "janitor: no request ever deletes a file");

  // ── configuration fails closed ──
  const bad = [
    ["media-upload", { ALLOWED_ORIGINS: "" }, "ALLOWED_ORIGINS is not set"],
    ["media-sign", { ALLOWED_ORIGINS: "*" }, "wildcards"],
    ["media-upload", { SUPABASE_URL: "https://fhmbhxqaiqarkytpuxgt.supabase.co", ALLOWED_ORIGINS: "http://localhost:8000" }, "production project accepts only"],
    ["media-sign", { SUPABASE_URL: "https://abcdefghijklmnopqrst.supabase.co", ALLOWED_ORIGINS: "https://obscuraexmachina999.github.io" }, "staging project must not accept"],
    ["media-janitor", { SUPABASE_SECRET_KEYS: "", SUPABASE_SERVICE_ROLE_KEY: "" }, "keys missing"],
  ];
  for (const [fn, env, msg] of bad) {
    const f = start(fn, env);
    const code = await exited(f.proc);
    check(code !== "running" && code !== 0 && f.output().includes(msg), `config: ${fn} refuses to start (${msg})`);
  }
} catch (e) {
  check(false, "error: " + e.message + "\n" + log);
} finally {
  procs.forEach(p => { try { p.kill(); } catch {} }); mock.close();
}
const failed = results.filter(r => !r[0]).length;
console.log(failed ? `${failed} FAILED` : "ALL PASSED");
process.exit(failed ? 1 : 0);
