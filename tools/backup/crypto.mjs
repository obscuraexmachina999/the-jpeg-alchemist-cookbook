// Encryption for JACB backups: AES-256-GCM with a key derived from a
// passphrase by scrypt. Node's built-in crypto only; no dependencies.
//
// File format (every .enc file):
//   "JACBENC1" (8 bytes) | salt (16) | nonce (12) | ciphertext | GCM tag (16)
// The key is scrypt(passphrase, salt, N=2^15, r=8, p=1) → 32 bytes. One
// backup run uses one salt, so the slow derivation happens once per run.
// The header and a caller-chosen label (for media: the blob's name) are
// authenticated as additional data, so a file can't be swapped for another
// or altered without decryption failing.
import crypto from "node:crypto";

export const MAGIC = Buffer.from("JACBENC1");
const SCRYPT = { N: 1 << 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const HEADER = MAGIC.length + 16 + 12;

export class BackupCryptoError extends Error {}

export function checkPassphrase(pass) {
  if (typeof pass !== "string" || pass.length < 12) throw new BackupCryptoError("The backup passphrase must be at least 12 characters.");
  return pass;
}

const cache = new Map();
export function deriveKey(pass, salt) {
  checkPassphrase(pass);
  // Cache per (passphrase, salt): never reuse a key derived from another passphrase.
  const id = crypto.createHash("sha256").update(salt).update("\0").update(pass).digest("hex");
  if (!cache.has(id)) cache.set(id, crypto.scryptSync(pass, salt, 32, SCRYPT));
  return cache.get(id);
}

export function newSalt() { return crypto.randomBytes(16); }

export function encrypt(plain, pass, { salt = newSalt(), label = "" } = {}) {
  const key = deriveKey(pass, salt), nonce = crypto.randomBytes(12);
  const header = Buffer.concat([MAGIC, salt, nonce]);
  const c = crypto.createCipheriv("aes-256-gcm", key, nonce);
  c.setAAD(Buffer.concat([header, Buffer.from(label)]));
  const body = Buffer.concat([c.update(plain), c.final()]);
  return Buffer.concat([header, body, c.getAuthTag()]);
}

export function decrypt(blob, pass, { label = "" } = {}) {
  if (!Buffer.isBuffer(blob) || blob.length < HEADER + 16 || !blob.subarray(0, MAGIC.length).equals(MAGIC))
    throw new BackupCryptoError("Not a JACB backup file (bad header).");
  const salt = blob.subarray(8, 24), nonce = blob.subarray(24, 36);
  const key = deriveKey(pass, salt);
  const d = crypto.createDecipheriv("aes-256-gcm", key, nonce);
  d.setAAD(Buffer.concat([blob.subarray(0, HEADER), Buffer.from(label)]));
  d.setAuthTag(blob.subarray(blob.length - 16));
  try { return Buffer.concat([d.update(blob.subarray(HEADER, blob.length - 16)), d.final()]); }
  catch { throw new BackupCryptoError("Decryption failed: wrong passphrase, or the file was altered or swapped."); }
}

export const sha256 = (buf) => crypto.createHash("sha256").update(buf).digest("hex");
