// Backup tooling (tools/backup): encryption, checksum verification, and the
// restore guards, against a fake Supabase Storage server. Offline.
const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const load = () => Promise.all([import("../tools/backup/crypto.mjs"), import("../tools/backup/jacb-backup.mjs")]);
const PASS = "correct horse battery staple";
const env = (extra = {}) => ({ JACB_BACKUP_PASSPHRASE: PASS, SUPABASE_SECRET_KEY: "sb_secret_test", ...extra });
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), "jacb-backup-test-"));
const UID = "11111111-2222-4333-8444-555555555555";
const quiet = () => {};

// A tiny Storage server: buckets of { path: { bytes, type } }.
function fakeStorage(buckets) {
  const requests = [];
  const server = http.createServer((req, res) => {
    const chunks = []; req.on("data", c => chunks.push(c)); req.on("end", () => {
      const body = Buffer.concat(chunks);
      requests.push({ method: req.method, url: req.url, apikey: req.headers.apikey, upsert: req.headers["x-upsert"] });
      if (req.headers.apikey !== "sb_secret_test") { res.writeHead(401); return res.end("{}"); }
      let m = /^\/storage\/v1\/object\/list\/([^/]+)$/.exec(req.url);
      if (m && req.method === "POST") {
        const b = buckets[decodeURIComponent(m[1])]; if (!b) { res.writeHead(400); return res.end('{"error":"Bucket not found"}'); }
        const { prefix, limit, offset } = JSON.parse(body);
        const entries = new Map();
        for (const [p, f] of Object.entries(b)) {
          if (prefix && !p.startsWith(prefix + "/")) continue;
          const rest = prefix ? p.slice(prefix.length + 1) : p, name = rest.split("/")[0];
          entries.set(name, rest.includes("/") ? { name, id: null } : { name, id: "id-" + p, metadata: { size: f.bytes.length } });
        }
        res.writeHead(200, { "content-type": "application/json" });
        return res.end(JSON.stringify([...entries.values()].sort((a, b) => a.name.localeCompare(b.name)).slice(offset, offset + limit)));
      }
      m = /^\/storage\/v1\/object\/([^/]+)\/(.+)$/.exec(req.url);
      if (m) {
        const bucket = decodeURIComponent(m[1]), p = m[2].split("/").map(decodeURIComponent).join("/");
        if (req.method === "GET") { const f = buckets[bucket]?.[p]; if (!f) { res.writeHead(404); return res.end(); } res.writeHead(200, { "content-type": f.type }); return res.end(f.bytes); }
        if (req.method === "POST") {
          buckets[bucket] ??= {};
          if (buckets[bucket][p]) { res.writeHead(409); return res.end('{"error":"Duplicate","message":"The resource already exists"}'); }
          buckets[bucket][p] = { bytes: body, type: req.headers["content-type"] }; res.writeHead(200); return res.end("{}");
        }
      }
      res.writeHead(404); res.end();
    });
  });
  return new Promise(r => server.listen(0, "127.0.0.1", () => r({ server, url: `http://127.0.0.1:${server.address().port}`, requests, buckets })));
}
const sample = () => ({
  media: {
    [`${UID}/avatar/a1.jpg`]: { bytes: Buffer.from("avatar-bytes-SECRET-FACE"), type: "image/jpeg" },
    [`${UID}/feed/f1.png`]: { bytes: Buffer.from("feed-bytes"), type: "image/png" },
    [`${UID}/feed/f2.webp`]: { bytes: Buffer.alloc(70000, 7), type: "image/webp" },
  },
  "media-quarantine": { [`${UID}/feed/q1.jpg`]: { bytes: Buffer.from("quarantined"), type: "image/jpeg" } },
});

test("crypto: round trip, wrong passphrase, tampering and swapping are all caught", async () => {
  const [{ encrypt, decrypt, newSalt }] = await load();
  const salt = newSalt();
  const a = encrypt(Buffer.from("hello"), PASS, { salt, label: "a" });
  assert.equal(decrypt(a, PASS, { label: "a" }).toString(), "hello");
  assert.throws(() => decrypt(a, "wrong passphrase!!", { label: "a" }), /Decryption failed/);
  const t = Buffer.from(a); t[t.length - 20] ^= 1;
  assert.throws(() => decrypt(t, PASS, { label: "a" }), /Decryption failed/, "altered ciphertext");
  assert.throws(() => decrypt(a, PASS, { label: "b" }), /Decryption failed/, "file swapped under another name");
  assert.throws(() => decrypt(Buffer.from("not a backup at all"), PASS), /bad header/);
  assert.throws(() => encrypt(Buffer.from("x"), "short"), /at least 12/);
  assert.notDeepEqual(encrypt(Buffer.from("same"), PASS, { salt }), encrypt(Buffer.from("same"), PASS, { salt }), "fresh nonce every time");
});

test("media backup: everything encrypted, nothing identifying in plain text, verify passes", async () => {
  const [, tool] = await load();
  const st = await fakeStorage(sample());
  const dir = path.join(tmp(), "b1");
  try {
    const m = await tool.mediaBackup({ url: st.url, out: dir, env: env(), log: quiet });
    assert.equal(m.objects.length, 4);
    assert.deepEqual(m.objects.map(o => o.bucket).sort(), ["media", "media", "media", "media-quarantine"]);
    // Only encrypted blobs, the checksum list and a summary are on disk.
    const files = fs.readdirSync(dir).sort();
    assert.deepEqual(files, ["SHA256SUMS", "SUMMARY.txt", "manifest.enc", "objects"]);
    for (const f of [...fs.readdirSync(path.join(dir, "objects")).map(x => path.join("objects", x)), "manifest.enc", "SHA256SUMS", "SUMMARY.txt"]) {
      const raw = fs.readFileSync(path.join(dir, f));
      for (const s of [UID, "avatar", "SECRET-FACE", "feed-bytes"]) assert.ok(!raw.includes(Buffer.from(s)), `${f} leaks ${s}`);
    }
    if (process.platform !== "win32") assert.equal(fs.statSync(dir).mode & 0o777, 0o700, "backup folder is private");
    const r = await tool.verify({ dir, url: st.url, env: env(), log: quiet });
    assert.deepEqual(r.problems, []);
    assert.equal(r.liveFiles, 4); assert.equal(r.missingFromBackup, 0); assert.equal(r.missingFromLive, 0);
    await assert.rejects(tool.mediaBackup({ url: st.url, out: dir, env: env(), log: quiet }), /isn't empty/, "never overwrites a backup");
    assert.ok(st.requests.every(q => q.method !== "DELETE"), "backup never deletes");
  } finally { st.server.close(); }
});

test("verify: a changed, missing or swapped file is reported", async () => {
  const [, tool] = await load();
  const st = await fakeStorage(sample());
  const dir = path.join(tmp(), "b2");
  try {
    await tool.mediaBackup({ url: st.url, out: dir, env: env(), log: quiet });
    const blobs = fs.readdirSync(path.join(dir, "objects")).sort();
    // Swap two encrypted files and fix SHA256SUMS to match, as an attacker might: GCM still catches it.
    const [x, y] = blobs.map(b => path.join(dir, "objects", b));
    const bx = fs.readFileSync(x), by = fs.readFileSync(y); fs.writeFileSync(x, by); fs.writeFileSync(y, bx);
    let r = await tool.verify({ dir, env: env(), log: quiet });
    assert.ok(r.problems.some(p => /SHA256SUMS/.test(p)), "checksum list catches the change");
    assert.ok(r.problems.filter(p => /Decryption failed/.test(p)).length === 2, "authenticated encryption catches the swap");
    fs.writeFileSync(x, bx); fs.writeFileSync(y, by);
    fs.rmSync(path.join(dir, "objects", blobs[2]));
    r = await tool.verify({ dir, env: env(), log: quiet });
    assert.ok(r.problems.length >= 2, "a missing file is reported");
    await assert.rejects(tool.verify({ dir, env: env({ JACB_BACKUP_PASSPHRASE: "a different passphrase" }), log: quiet }), /Decryption failed/);
  } finally { st.server.close(); }
});

test("restore: into an empty project, never overwrites, checks the target", async () => {
  const [, tool] = await load();
  const src = await fakeStorage(sample());
  const dir = path.join(tmp(), "b3");
  const dst = await fakeStorage({ media: { [`${UID}/feed/f1.png`]: { bytes: Buffer.from("NEWER"), type: "image/png" } } });
  try {
    await tool.mediaBackup({ url: src.url, out: dir, env: env(), log: quiet });
    await assert.rejects(tool.mediaRestore({ dir, url: dst.url, confirm: "abcdefghijklmnopqrst", env: env(), log: quiet }), /confirm-project/);
    const r = await tool.mediaRestore({ dir, url: dst.url, confirm: "local", env: env(), log: quiet });
    assert.deepEqual(r, { restored: 3, exists: 1, skipped: 0 });
    assert.equal(dst.buckets.media[`${UID}/feed/f1.png`].bytes.toString(), "NEWER", "existing file not overwritten");
    assert.deepEqual(dst.buckets.media[`${UID}/avatar/a1.jpg`].bytes, Buffer.from("avatar-bytes-SECRET-FACE"));
    assert.deepEqual(dst.buckets["media-quarantine"][`${UID}/feed/q1.jpg`].bytes, Buffer.from("quarantined"), "quarantine restored to quarantine");
    assert.ok(dst.requests.filter(q => q.method === "POST" && /object\/media/.test(q.url)).every(q => q.upsert === "false"));
    const only = await fakeStorage({});
    try {
      const r2 = await tool.mediaRestore({ dir, url: only.url, confirm: "local", env: env(), buckets: ["media-quarantine"], log: quiet });
      assert.deepEqual(r2, { restored: 1, exists: 0, skipped: 3 });
    } finally { only.server.close(); }
  } finally { src.server.close(); dst.server.close(); }
});

test("restore guards: production data never goes to staging; production needs explicit permission", async () => {
  const [{ encrypt, newSalt }, tool] = await load();
  const dir = path.join(tmp(), "b4"); fs.mkdirSync(path.join(dir, "objects"), { recursive: true });
  const salt = newSalt();
  const write = ref => fs.writeFileSync(path.join(dir, "manifest.enc"), encrypt(Buffer.from(JSON.stringify({ format: 1, kind: "media", projectRef: ref, objects: [] })), PASS, { salt, label: "manifest" }));
  write("fhmbhxqaiqarkytpuxgt");
  await assert.rejects(tool.mediaRestore({ dir, url: "https://abcdefghijklmnopqrst.supabase.co", confirm: "abcdefghijklmnopqrst", env: env(), log: quiet }), /never goes into staging/);
  await assert.rejects(tool.mediaRestore({ dir, url: "http://127.0.0.1:9", confirm: "local", env: env(), log: quiet }), /never goes into staging/);
  await assert.rejects(tool.mediaRestore({ dir, url: "https://fhmbhxqaiqarkytpuxgt.supabase.co", confirm: "fhmbhxqaiqarkytpuxgt", env: env(), log: quiet }), /JACB_ALLOW_PRODUCTION_RESTORE/);
  await assert.rejects(tool.mediaRestore({ dir, url: "https://x.supabase.co", confirm: "x", env: env({ SUPABASE_SECRET_KEY: "sb_publishable_oops" }), log: quiet }), /publishable key/);
  await assert.rejects(tool.mediaBackup({ url: "https://x.supabase.co/path", out: path.join(dir, "n"), env: env(), log: quiet }), /project URL/);
});

test("restore skips anything that isn't a canonical media path", async () => {
  const [{ encrypt, newSalt }, tool] = await load();
  const dir = path.join(tmp(), "b5"); fs.mkdirSync(path.join(dir, "objects"), { recursive: true });
  const salt = newSalt();
  const objects = ["../../etc/passwd", `${UID}/other/x.jpg`, `${UID}/feed/x.svg`].map((p, i) => {
    const blob = `b${i}.enc`; fs.writeFileSync(path.join(dir, "objects", blob), encrypt(Buffer.from("x"), PASS, { salt, label: blob }));
    return { bucket: "media", path: p, size: 1, sha256: "", contentType: "image/jpeg", blob };
  });
  fs.writeFileSync(path.join(dir, "manifest.enc"), encrypt(Buffer.from(JSON.stringify({ format: 1, kind: "media", projectRef: "local", objects })), PASS, { salt, label: "manifest" }));
  const dst = await fakeStorage({});
  try {
    const r = await tool.mediaRestore({ dir, url: dst.url, confirm: "local", env: env(), log: quiet });
    assert.deepEqual(r, { restored: 0, exists: 0, skipped: 3 });
    assert.equal(dst.requests.length, 0);
  } finally { dst.server.close(); }
});

test("file encryption for database dumps, and retention pruning", async () => {
  const [, tool] = await load();
  const d = tmp();
  fs.writeFileSync(path.join(d, "data.sql"), "COPY public.profiles ... secret rows");
  tool.encryptFile({ input: path.join(d, "data.sql"), output: path.join(d, "data.sql.enc"), env: env() });
  assert.ok(!fs.readFileSync(path.join(d, "data.sql.enc")).includes(Buffer.from("secret rows")));
  assert.throws(() => tool.encryptFile({ input: path.join(d, "data.sql"), output: path.join(d, "data.sql.enc"), env: env() }), /EEXIST/, "never overwrites");
  tool.decryptFile({ input: path.join(d, "data.sql.enc"), output: path.join(d, "out.sql"), env: env() });
  assert.equal(fs.readFileSync(path.join(d, "out.sql"), "utf8"), "COPY public.profiles ... secret rows");
  // prune: only folders this tool wrote, older than the limit; dry run unless --yes
  const root = tmp();
  for (const [name, days] of [["old", 40], ["new", 3]]) {
    fs.mkdirSync(path.join(root, name));
    fs.writeFileSync(path.join(root, name, "SUMMARY.txt"), `created: ${new Date(Date.now() - days * 86400000).toISOString()}\n`);
  }
  fs.mkdirSync(path.join(root, "unrelated"));
  assert.deepEqual(tool.prune({ dir: root, log: quiet }).map(p => path.basename(p)), ["old"]);
  assert.ok(fs.existsSync(path.join(root, "old")), "dry run deletes nothing");
  tool.prune({ dir: root, yes: true, log: quiet });
  assert.deepEqual(fs.readdirSync(root).sort(), ["new", "unrelated"]);
});
