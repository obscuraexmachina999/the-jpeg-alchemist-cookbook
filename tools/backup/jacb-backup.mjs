#!/usr/bin/env node
// JACB backup tool: encrypted media backups, checksum verification, guarded
// restores, and encryption of database dump files. Runs on the owner's own
// computer with Node 20+. Never stores keys or passphrases.
//
//   node tools/backup/jacb-backup.mjs media-backup  --url <SUPABASE_URL> --out <new dir>
//   node tools/backup/jacb-backup.mjs verify        --in <dir> [--url <SUPABASE_URL>]
//   node tools/backup/jacb-backup.mjs media-restore --in <dir> --url <SUPABASE_URL> --confirm-project <ref>
//   node tools/backup/jacb-backup.mjs encrypt-file  --in <file> --out <file.enc>
//   node tools/backup/jacb-backup.mjs decrypt-file  --in <file.enc> --out <file>
//   node tools/backup/jacb-backup.mjs prune         --dir <folder of backups> [--days 30] [--yes]
//
// Environment:
//   JACB_BACKUP_PASSPHRASE  required for everything except prune (≥ 12 characters).
//                           Set it with `read -rs JACB_BACKUP_PASSPHRASE; export JACB_BACKUP_PASSPHRASE`
//                           so it isn't saved in shell history.
//   SUPABASE_SECRET_KEY     the project's secret key, for media-backup, verify --url
//                           and media-restore. Same advice: read -rs.
//
// Safety rules (docs/MEDIA-HARDENING-PLANS.md, plans 3 and 4):
//   * Everything written is encrypted except SHA256SUMS (hashes of the
//     encrypted files) and SUMMARY.txt (date, project ref, counts).
//   * A restore never overwrites an existing file.
//   * A production backup is never restored into any other project (no
//     production data in staging), and restoring into production needs
//     JACB_ALLOW_PRODUCTION_RESTORE=restore-production-media as well.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { pathToFileURL } from "node:url";
import { encrypt, decrypt, newSalt, sha256, checkPassphrase, BackupCryptoError } from "./crypto.mjs";
import { MEDIA_PATH, PRODUCTION_REF, projectRef } from "../../supabase/functions/_shared/config.mjs";

export const BUCKETS = ["media", "media-quarantine"];
const FILE_LABEL = "jacb-file";

export class UsageError extends Error {}

function args(argv) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith("--")) {
      const k = a.slice(2);
      if (["yes"].includes(k)) out[k] = true;
      else { if (i + 1 >= argv.length) throw new UsageError(`--${k} needs a value`); (out[k] ??= []).push(argv[++i]); }
    } else out._.push(a);
  }
  const one = (k, required = true) => { const v = out[k]; if (!v) { if (required) throw new UsageError(`--${k} is required`); return undefined; } return v[v.length - 1]; };
  return { cmd: out._[0], one, many: (k) => out[k] || [], flag: (k) => !!out[k] };
}

const pass = (env) => checkPassphrase(env.JACB_BACKUP_PASSPHRASE || "");
function secret(env) {
  const k = env.SUPABASE_SECRET_KEY || "";
  if (!k) throw new UsageError("Set SUPABASE_SECRET_KEY (the project's secret key) in the environment.");
  if (k.startsWith("sb_publishable_")) throw new UsageError("SUPABASE_SECRET_KEY holds a publishable key; the secret key is needed.");
  return k;
}
const cleanUrl = (u) => { if (!/^https?:\/\/[^/]+\/?$/.test(u || "")) throw new UsageError("--url must be the project URL, e.g. https://<ref>.supabase.co"); return u.replace(/\/$/, ""); };
const encPath = (p) => p.split("/").map(encodeURIComponent).join("/");

function storage(url, key, fetchImpl) {
  const h = { apikey: key, Authorization: `Bearer ${key}` };
  return {
    async list(bucket, prefix) {
      const all = [];
      for (let offset = 0; ; offset += 1000) {
        const r = await fetchImpl(`${url}/storage/v1/object/list/${encodeURIComponent(bucket)}`, { method: "POST",
          headers: { ...h, "Content-Type": "application/json" }, body: JSON.stringify({ prefix, limit: 1000, offset, sortBy: { column: "name", order: "asc" } }) });
        if (r.status === 400 || r.status === 404) { const t = await r.text(); if (/not.?found/i.test(t)) return all; throw new Error(`list ${bucket}/${prefix}: ${r.status} ${t}`); }
        if (!r.ok) throw new Error(`list ${bucket}/${prefix}: ${r.status} ${await r.text()}`);
        const rows = await r.json();
        all.push(...rows);
        if (rows.length < 1000) return all;
      }
    },
    async download(bucket, p) {
      const r = await fetchImpl(`${url}/storage/v1/object/${encodeURIComponent(bucket)}/${encPath(p)}`, { headers: h });
      if (!r.ok) throw new Error(`download ${bucket}/${p}: ${r.status}`);
      return { bytes: Buffer.from(await r.arrayBuffer()), type: r.headers.get("content-type") || "application/octet-stream" };
    },
    async upload(bucket, p, bytes, type) {
      const r = await fetchImpl(`${url}/storage/v1/object/${encodeURIComponent(bucket)}/${encPath(p)}`, { method: "POST",
        headers: { ...h, "Content-Type": type, "x-upsert": "false", "cache-control": "max-age=3600" }, body: bytes });
      if (r.ok) return "restored";
      const t = await r.text();
      if (r.status === 409 || /exists|Duplicate/i.test(t)) return "exists";
      throw new Error(`upload ${bucket}/${p}: ${r.status} ${t}`);
    },
  };
}

// Every file in a bucket, walking folders (Storage lists one level at a time).
async function walk(st, bucket) {
  const files = [], pending = [""], seen = new Set();
  while (pending.length) {
    const prefix = pending.pop();
    if (seen.has(prefix)) throw new Error("Storage listing loops");
    seen.add(prefix);
    for (const row of await st.list(bucket, prefix)) {
      if (!row || typeof row.name !== "string" || !row.name || row.name.includes("/")) throw new Error("Unexpected storage listing");
      const full = prefix ? `${prefix}/${row.name}` : row.name;
      if (row.id == null) pending.push(full);
      else files.push({ path: full, size: Number(row.metadata?.size ?? -1) });
    }
  }
  return files.sort((a, b) => a.path.localeCompare(b.path));
}

const writePrivate = (file, data) => fs.writeFileSync(file, data, { mode: 0o600, flag: "wx" });

function sums(dir) {
  const out = [];
  const add = (rel) => out.push(`${sha256(fs.readFileSync(path.join(dir, rel)))}  ${rel}`);
  add("manifest.enc");
  if (fs.existsSync(path.join(dir, "objects"))) for (const f of fs.readdirSync(path.join(dir, "objects")).sort()) add(`objects/${f}`);
  return out.join("\n") + "\n";
}

export async function mediaBackup({ url, out, env, fetchImpl = fetch, log = console.log }) {
  url = cleanUrl(url);
  const passphrase = pass(env), key = secret(env), salt = newSalt();
  if (fs.existsSync(out) && fs.readdirSync(out).length) throw new UsageError(`${out} already exists and isn't empty.`);
  fs.mkdirSync(path.join(out, "objects"), { recursive: true, mode: 0o700 });
  fs.chmodSync(out, 0o700);
  const st = storage(url, key, fetchImpl), objects = [];
  for (const bucket of BUCKETS) {
    for (const f of await walk(st, bucket)) {
      const { bytes, type } = await st.download(bucket, f.path);
      const blob = crypto.randomUUID() + ".enc";
      writePrivate(path.join(out, "objects", blob), encrypt(bytes, passphrase, { salt, label: blob }));
      objects.push({ bucket, path: f.path, size: bytes.length, sha256: sha256(bytes), contentType: type, blob });
    }
  }
  const manifest = { format: 1, kind: "media", createdAt: new Date().toISOString(), projectRef: projectRef(url) || "local", url, objects };
  writePrivate(path.join(out, "manifest.enc"), encrypt(Buffer.from(JSON.stringify(manifest)), passphrase, { salt, label: "manifest" }));
  writePrivate(path.join(out, "SHA256SUMS"), sums(out));
  const bytes = objects.reduce((n, o) => n + o.size, 0);
  writePrivate(path.join(out, "SUMMARY.txt"), [`JACB media backup`, `created: ${manifest.createdAt}`, `project: ${manifest.projectRef}`,
    `files: ${objects.length} (${BUCKETS.map((b) => `${b}: ${objects.filter((o) => o.bucket === b).length}`).join(", ")})`, `bytes: ${bytes}`,
    `Encrypted with AES-256-GCM (scrypt key). Delete this backup within 30 days (Privacy Policy).`, ""].join("\n"));
  log(`backed up ${objects.length} files (${bytes} bytes) to ${out}`);
  return manifest;
}

export function readManifest(dir, passphrase) {
  const m = JSON.parse(decrypt(fs.readFileSync(path.join(dir, "manifest.enc")), passphrase, { label: "manifest" }).toString());
  if (m.format !== 1 || m.kind !== "media" || !Array.isArray(m.objects)) throw new Error("Unknown manifest format");
  return m;
}

export async function verify({ dir, url, env, fetchImpl = fetch, log = console.log }) {
  const passphrase = pass(env), problems = [];
  const expected = fs.readFileSync(path.join(dir, "SHA256SUMS"), "utf8");
  if (expected !== sums(dir)) problems.push("SHA256SUMS doesn't match the encrypted files (missing, extra or changed files)");
  const m = readManifest(dir, passphrase);
  for (const o of m.objects) {
    try {
      const plain = decrypt(fs.readFileSync(path.join(dir, "objects", o.blob)), passphrase, { label: o.blob });
      if (plain.length !== o.size || sha256(plain) !== o.sha256) problems.push(`checksum mismatch: ${o.bucket}/${o.path}`);
    } catch (e) { problems.push(`${o.bucket}/${o.path}: ${e.message}`); }
  }
  const report = { files: m.objects.length, problems, createdAt: m.createdAt, projectRef: m.projectRef };
  if (url) {
    const st = storage(cleanUrl(url), secret(env), fetchImpl);
    const live = new Set(), inBackup = new Set(m.objects.map((o) => `${o.bucket}/${o.path}`));
    for (const b of BUCKETS) for (const f of await walk(st, b)) live.add(`${b}/${f.path}`);
    report.liveFiles = live.size;
    report.missingFromBackup = [...live].filter((x) => !inBackup.has(x)).length;
    report.missingFromLive = [...inBackup].filter((x) => !live.has(x)).length;
  }
  log(problems.length ? `VERIFY FAILED (${problems.length} problems)\n` + problems.join("\n") : `verified ${m.objects.length} files: checksums match`);
  return report;
}

export async function mediaRestore({ dir, url, confirm, env, buckets = BUCKETS, fetchImpl = fetch, log = console.log }) {
  url = cleanUrl(url);
  const passphrase = pass(env), key = secret(env);
  const target = projectRef(url) || "local";
  if (confirm !== target) throw new UsageError(`--confirm-project must be the target project's ref (${target}).`);
  const m = readManifest(dir, passphrase);
  if (m.projectRef === PRODUCTION_REF && target !== PRODUCTION_REF)
    throw new UsageError("Refusing to restore a production backup into another project: production data never goes into staging.");
  if (target === PRODUCTION_REF && env.JACB_ALLOW_PRODUCTION_RESTORE !== "restore-production-media")
    throw new UsageError("Restoring into production also needs JACB_ALLOW_PRODUCTION_RESTORE=restore-production-media.");
  const st = storage(url, key, fetchImpl), result = { restored: 0, exists: 0, skipped: 0 };
  for (const o of m.objects) {
    if (!buckets.includes(o.bucket) || !BUCKETS.includes(o.bucket) || !MEDIA_PATH.test(o.path)) { result.skipped++; continue; }
    const plain = decrypt(fs.readFileSync(path.join(dir, "objects", o.blob)), passphrase, { label: o.blob });
    if (sha256(plain) !== o.sha256) throw new Error(`checksum mismatch before restore: ${o.bucket}/${o.path}`);
    result[await st.upload(o.bucket, o.path, plain, o.contentType)]++;
  }
  log(`restore into ${target}: ${result.restored} restored, ${result.exists} already there (not overwritten), ${result.skipped} skipped`);
  return result;
}

export function encryptFile({ input, output, env }) {
  const passphrase = pass(env);
  writePrivate(output, encrypt(fs.readFileSync(input), passphrase, { label: FILE_LABEL }));
  return sha256(fs.readFileSync(output));
}
export function decryptFile({ input, output, env }) {
  writePrivate(output, decrypt(fs.readFileSync(input), pass(env), { label: FILE_LABEL }));
}

// Lists (and with --yes deletes) backup folders older than `days`, judged by
// SUMMARY.txt's "created:" line. Only folders this tool wrote are considered.
export function prune({ dir, days = 30, yes = false, now = Date.now(), log = console.log }) {
  const old = [];
  for (const name of fs.readdirSync(dir)) {
    const f = path.join(dir, name, "SUMMARY.txt");
    if (!fs.existsSync(f)) continue;
    const m = /created: (\S+)/.exec(fs.readFileSync(f, "utf8"));
    if (m && now - Date.parse(m[1]) > days * 86400000) old.push(path.join(dir, name));
  }
  for (const o of old) { log((yes ? "deleting " : "would delete ") + o); if (yes) fs.rmSync(o, { recursive: true }); }
  if (!yes && old.length) log("Run again with --yes to delete them.");
  return old;
}

export async function main(argv, env = process.env) {
  const a = args(argv);
  switch (a.cmd) {
    case "media-backup": return mediaBackup({ url: a.one("url"), out: a.one("out"), env });
    case "verify": { const r = await verify({ dir: a.one("in"), url: a.one("url", false), env }); if (r.problems.length) process.exitCode = 1; console.log(JSON.stringify({ ...r, problems: r.problems.length })); return r; }
    case "media-restore": return mediaRestore({ dir: a.one("in"), url: a.one("url"), confirm: a.one("confirm-project"), env, buckets: a.many("bucket").length ? a.many("bucket") : BUCKETS });
    case "encrypt-file": console.log("sha256 of encrypted file:", encryptFile({ input: a.one("in"), output: a.one("out"), env })); return;
    case "decrypt-file": return decryptFile({ input: a.one("in"), output: a.one("out"), env });
    case "prune": return prune({ dir: a.one("dir"), days: Number(a.one("days", false) || 30), yes: a.flag("yes") });
    default: throw new UsageError("Commands: media-backup, verify, media-restore, encrypt-file, decrypt-file, prune (see the top of this file)");
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).catch((e) => {
    console.error(e instanceof UsageError || e instanceof BackupCryptoError ? e.message : e.stack || e.message);
    process.exit(e instanceof UsageError ? 2 : 1);
  });
}
