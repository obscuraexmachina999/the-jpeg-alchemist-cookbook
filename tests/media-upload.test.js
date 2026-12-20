"use strict";
// Upload gateway (supabase/functions/media-upload): metadata stripping and the
// request handler, with fake Supabase clients. Nothing here talks to Supabase.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const os = require("node:os");

const DIR = path.join(__dirname, "..", "supabase", "functions", "media-upload");
const load = () => Promise.all([import(path.join(DIR, "strip.mjs")), import(path.join(DIR, "handler.mjs"))]);
const fixture = name => new Uint8Array(fs.readFileSync(path.join(__dirname, name)));
const has = (bytes, text) => Buffer.from(bytes).includes(Buffer.from(text));
const SECRETS = ["LeakyCam", "Model X", "Secret Person", "secret comment", "Exif\0\0", "xmpmeta", "GPS"];

// Independent check with Pillow when it's installed: the cleaned file still
// opens as an image, and Pillow finds no EXIF, XMP or text metadata in it.
function pillow(bytes) {
  try { execFileSync("python3", ["-c", "import PIL"], { stdio: "ignore" }); } catch { return null; }
  const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "jacb-")), "img");
  fs.writeFileSync(f, bytes);
  const out = execFileSync("python3", ["-I", "-c", `
import sys, json
from PIL import Image
i = Image.open(sys.argv[1]); i.load()
print(json.dumps({"size": i.size, "exif": len(i.getexif()), "info": sorted(k for k in i.info if k in ("exif","xmp","XML:com.adobe.xmp","comment","Author","icc_profile"))}))`, f]);
  return JSON.parse(out);
}

for (const [name, type] of [["fixtures/meta.jpg", "jpeg"], ["e2e/fixtures/gps.jpg", "jpeg"], ["fixtures/meta.png", "png"], ["fixtures/meta.webp", "webp"]]) {
  test(`strip removes every metadata block from ${name}`, async () => {
    const [{ strip }] = await load();
    const input = fixture(name);
    assert.ok(SECRETS.some(s => has(input, s)), "fixture should carry metadata");
    const out = strip(input);
    assert.equal(out.type, type);
    assert.ok(out.removed.length > 0, "something was removed");
    for (const s of SECRETS) assert.ok(!has(out.bytes, s), `${s} left in ${name}`);
    assert.deepEqual(strip(out.bytes).removed, [], "stripping twice finds nothing more");
    const check = pillow(out.bytes);
    if (check) {
      assert.equal(check.exif, 0, "Pillow sees no EXIF");
      assert.deepEqual(check.info, [], "Pillow sees no XMP, text or comment");
      assert.ok(check.size[0] > 0 && check.size[1] > 0, "still a readable image");
    }
  });
}

test("JPEG colour profile and JFIF header are kept", async () => {
  const [{ strip }] = await load();
  const icc = new Uint8Array([0xff, 0xe2, 0x00, 0x10, ...Buffer.from("ICC_PROFILE\0"), 1, 1]);
  const src = fixture("fixtures/meta.jpg");
  const withIcc = new Uint8Array([...src.subarray(0, 2), ...icc, ...src.subarray(2)]);
  const out = strip(withIcc).bytes;
  assert.ok(has(out, "ICC_PROFILE") && has(out, "JFIF"));
});

test("files that aren't well-formed images are refused", async () => {
  const [{ strip, StripError }] = await load();
  const cases = {
    "text renamed .jpg": Buffer.from("<script>alert(1)</script>"),
    "SVG": Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'),
    "truncated JPEG": fixture("fixtures/meta.jpg").subarray(0, 200),
    "PNG without IEND": fixture("fixtures/meta.png").subarray(0, 100),
    "WebP without image data": (() => { const b = Buffer.alloc(30); b.write("RIFF"); b.writeUInt32LE(22, 4); b.write("WEBP", 8); b.write("EXIF", 12); b.writeUInt32LE(10, 16); return b; })(),
    "empty": Buffer.alloc(0),
  };
  for (const [label, bytes] of Object.entries(cases)) assert.throws(() => strip(bytes), StripError, label);
});

test("data hidden after the end of an image is dropped", async () => {
  const [{ strip }] = await load();
  const jpg = fixture("fixtures/meta.jpg");
  const out = strip(new Uint8Array([...jpg, ...Buffer.from("APPENDED-SECRET")]));
  assert.ok(!has(out.bytes, "APPENDED-SECRET"));
  assert.ok(out.removed.includes("data after end of image"));
});

// ── Handler ──────────────────────────────────────────────────────────────
const UID = "11111111-2222-4333-8444-555555555555";
function fakes({ user = { id: UID }, canPost = true, uploadError = null, quota = "ok", quotaError = null } = {}) {
  const stored = [], seen = {}, adminRpc = [];
  return {
    stored, seen, adminRpc,
    userClient: auth => ({
      auth: { getUser: async token => { seen.token = token; seen.auth = auth; return user ? { data: { user }, error: null } : { data: { user: null }, error: { message: "bad jwt" } }; } },
      rpc: async name => { seen.rpc = name; return { data: canPost, error: null }; }
    }),
    adminClient: {
      rpc: async (name, args) => { adminRpc.push([name, args]); return name === "media_reserve_upload" ? { data: quotaError ? null : quota, error: quotaError } : { data: null, error: null }; },
      storage: { from: bucket => ({ upload: async (p, bytes, opts) => { stored.push({ bucket, path: p, bytes, opts }); return { error: uploadError }; } }) }
    }
  };
}
const req = (body, headers = {}, method = "POST") => new Request("https://x.supabase.co/functions/v1/media-upload", {
  method, body: method === "POST" ? body : undefined,
  headers: { authorization: "Bearer user-token", "x-jacb-folder": "feed", origin: "https://site.example", ...headers }
});

test("gateway stores a clean copy in the member's own folder", async () => {
  const [, { createHandler }] = await load();
  const f = fakes();
  const res = await createHandler({ ...f, allowedOrigins: ["https://site.example"], newId: () => "abc" })(req(fixture("fixtures/meta.jpg")));
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.path, `${UID}/feed/abc.jpg`);
  assert.equal(f.seen.token, "user-token", "session verified with Supabase Auth");
  assert.equal(f.seen.rpc, "can_post");
  assert.equal(f.stored.length, 1);
  assert.equal(f.stored[0].bucket, "media");
  assert.equal(f.stored[0].opts.upsert, false);
  assert.equal(f.stored[0].opts.contentType, "image/jpeg");
  for (const s of SECRETS) assert.ok(!has(f.stored[0].bytes, s), `${s} stored`);
  assert.equal(res.headers.get("access-control-allow-origin"), "https://site.example");
});

test("gateway uses the real type, not the claimed one", async () => {
  const [, { createHandler }] = await load();
  const f = fakes();
  const res = await createHandler({ ...f, allowedOrigins: ["https://site.example"], newId: () => "p" })(req(fixture("fixtures/meta.png"), { "content-type": "image/jpeg" }));
  assert.equal((await res.json()).path, `${UID}/feed/p.png`);
  assert.equal(f.stored[0].opts.contentType, "image/png");
});

test("gateway refuses, and stores nothing, when it should", async () => {
  const [, { createHandler, MAX_BYTES }] = await load();
  const jpg = fixture("fixtures/meta.jpg");
  const cases = [
    ["no session", req(jpg, { authorization: "" }), {}, 401],
    ["invalid session", req(jpg), { user: null }, 401],
    ["suspended or terms not accepted", req(jpg), { canPost: false }, 403],
    ["unknown folder", req(jpg, { "x-jacb-folder": "../other" }), {}, 400],
    ["not an image", req(Buffer.from("hello")), {}, 415],
    ["too large", req(new Uint8Array(MAX_BYTES + 1)), {}, 413],
    ["other website", req(jpg, { origin: "https://evil.example" }), {}, 403],
    ["wrong method", req(null, {}, "GET"), {}, 405],
  ];
  for (const [label, request, opts, status] of cases) {
    const f = fakes(opts);
    const res = await createHandler({ ...f, allowedOrigins: ["https://site.example"] })(request);
    assert.equal(res.status, status, label);
    assert.equal(f.stored.length, 0, `${label}: nothing stored`);
    assert.ok((await res.json()).error, `${label}: explains why`);
  }
});

test("gateway answers the browser's CORS preflight", async () => {
  const [, { createHandler }] = await load();
  const res = await createHandler({ ...fakes(), allowedOrigins: ["https://site.example"] })(req(null, {}, "OPTIONS"));
  assert.equal(res.status, 204);
  assert.match(res.headers.get("access-control-allow-headers"), /x-jacb-folder/);
});

test("a storage failure is reported, not hidden", async () => {
  const [, { createHandler }] = await load();
  const f = fakes({ uploadError: { message: "boom" } });
  const res = await createHandler({ ...f, allowedOrigins: ["https://site.example"], newId: () => "z" })(req(fixture("fixtures/meta.jpg")));
  assert.equal(res.status, 500);
  assert.deepEqual(f.adminRpc.map(r => r[0]), ["media_reserve_upload", "media_release_upload"], "a failed store doesn't count against the quota");
});

test("gateway reserves quota before storing and confirms after", async () => {
  const [, { createHandler }] = await load();
  const f = fakes();
  const res = await createHandler({ ...f, allowedOrigins: ["https://site.example"], newId: () => "q" })(req(fixture("fixtures/meta.jpg")));
  assert.equal(res.status, 200);
  assert.deepEqual(f.adminRpc.map(r => r[0]), ["media_reserve_upload", "media_commit_upload"]);
  const [, args] = f.adminRpc[0];
  assert.equal(args.p_uid, UID);
  assert.equal(args.p_path, `${UID}/feed/q.jpg`);
  assert.equal(args.p_bytes, f.stored[0].bytes.length, "quota counts the stored (clean) size");
});

test("gateway refuses over-quota uploads and stores nothing", async () => {
  const [, { createHandler }] = await load();
  for (const [quota, status, retry] of [["per_hour", 429, "3600"], ["per_day", 429, "86400"], ["account_bytes", 507, null], ["project_bytes", 507, null]]) {
    const f = fakes({ quota });
    const res = await createHandler({ ...f, allowedOrigins: ["https://site.example"] })(req(fixture("fixtures/meta.jpg")));
    assert.equal(res.status, status, quota);
    assert.equal(res.headers.get("retry-after"), retry, quota);
    const body = await res.json();
    assert.equal(body.limit, quota);
    assert.ok(body.error.length > 10);
    assert.equal(f.stored.length, 0, `${quota}: nothing stored`);
  }
  const f = fakes({ quotaError: { message: "db down" } });
  const res = await createHandler({ ...f, allowedOrigins: ["https://site.example"] })(req(fixture("fixtures/meta.jpg")));
  assert.equal(res.status, 500, "fails closed when the quota can't be checked");
  assert.equal(f.stored.length, 0);
});

test("gateway refuses to start without allowed origins (fails closed)", async () => {
  const [, { createHandler }] = await load();
  assert.throws(() => createHandler({ ...fakes() }), /allowedOrigins/);
  assert.throws(() => createHandler({ ...fakes(), allowedOrigins: [] }), /allowedOrigins/);
});
