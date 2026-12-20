// The upload gateway: the only way a member's photo gets into the `media`
// bucket once migration 202612210002 has removed direct uploads.
//
//   POST /functions/v1/media-upload
//   Authorization: Bearer <member's session token>
//   X-JACB-Folder: avatar | banner | feed | recipes
//   body: the image bytes (≤ 5 MB)
//   → 200 { path }  |  4xx/5xx { error }
//   429/507 when the account's upload quota is used up (202612220001)
//
// It checks the member (session and can_post), checks the file's real type
// from its bytes, strips metadata (strip.mjs), and stores the clean copy at
// <uid>/<folder>/<random>.<ext> with the service client. Dependencies are
// passed in, so the same code runs in Deno (index.ts) and in Node tests.
import { strip, StripError } from "./strip.mjs";
import { cors as sharedCors } from "../_shared/config.mjs";

export const FOLDERS = ["avatar", "banner", "feed", "recipes"];
export const MAX_BYTES = 5 * 1024 * 1024;   // same as the bucket's file_size_limit
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

const cors = (origin, allowed) => sharedCors(origin, allowed, "authorization, apikey, content-type, x-client-info, x-jacb-folder");

// What the member sees when a quota (media_reserve_upload) says no.
export const QUOTA = {
  per_hour: [429, "You've uploaded a lot of photos in the last hour. Please try again later.", 3600],
  per_day: [429, "You've reached today's photo upload limit. Please try again tomorrow.", 86400],
  account_bytes: [507, "Your photo storage is full (50 MB). Delete some posts or photos to make room.", 0],
  project_bytes: [507, "Photo uploads are paused while we make room. Please try again later.", 0],
};

// Reads the body but gives up as soon as it passes `max` bytes.
async function readCapped(req, max) {
  if (!req.body) return new Uint8Array(0);
  const reader = req.body.getReader(), parts = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.length;
    if (total > max) { await reader.cancel().catch(() => {}); return null; }
    parts.push(value);
  }
  const out = new Uint8Array(total);
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}

/**
 * @param {{ userClient: (authorization: string) => any, adminClient: any, allowedOrigins?: string[],
 *   maxBytes?: number, newId?: () => string, log?: (...args: any[]) => void }} options
 * @returns {(req: Request) => Promise<Response>}
 */
export function createHandler({ userClient, adminClient, allowedOrigins = [], maxBytes = MAX_BYTES,
  newId = () => crypto.randomUUID(), log = () => {} }) {
  if (!Array.isArray(allowedOrigins) || !allowedOrigins.length) throw new Error("media-upload: allowedOrigins required");
  return async function handle(req) {
    const origin = req.headers.get("origin") || "";
    const headers = cors(origin, allowedOrigins);
    const reply = (status, body) => new Response(JSON.stringify(body), { status, headers: { ...headers, "Content-Type": "application/json" } });

    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers });
    if (req.method !== "POST") return reply(405, { error: "Method not allowed." });
    if (origin && !allowedOrigins.includes(origin)) return reply(403, { error: "This site isn't allowed to upload." });

    const auth = req.headers.get("authorization") || "";
    if (!/^Bearer\s+\S+$/i.test(auth)) return reply(401, { error: "Please sign in first." });
    const folder = req.headers.get("x-jacb-folder") || "";
    if (!FOLDERS.includes(folder)) return reply(400, { error: "Unknown upload folder." });
    if (Number(req.headers.get("content-length")) > maxBytes) return reply(413, { error: "That image is too large (5 MB at most)." });

    // Who is this? Verified by Supabase Auth, not just decoded.
    const client = userClient(auth);
    const { data: who, error: authError } = await client.auth.getUser(auth.replace(/^Bearer\s+/i, ""));
    const uid = who && who.user && who.user.id;
    if (authError || !uid || !UUID.test(uid)) return reply(401, { error: "Please sign in again." });
    // Same rule as every posting policy: not suspended, current terms accepted.
    const { data: allowed, error: ruleError } = await client.rpc("can_post");
    if (ruleError) { log("can_post failed", ruleError.message); return reply(500, { error: "Couldn't check your account. Please try again." }); }
    if (allowed !== true) return reply(403, { error: "Your account can't upload right now (suspended, or the current terms aren't accepted yet)." });

    const bytes = await readCapped(req, maxBytes);
    if (bytes === null) return reply(413, { error: "That image is too large (5 MB at most)." });
    let clean;
    try { clean = strip(bytes); }
    catch (e) {
      if (e instanceof StripError) { log("rejected", uid, folder, e.message); return reply(415, { error: e.message }); }
      throw e;
    }

    const path = `${uid}/${folder}/${newId()}.${clean.ext}`;
    // Quota: checked and recorded atomically in the database before storing.
    const { data: quota, error: quotaError } = await adminClient.rpc("media_reserve_upload",
      { p_uid: uid, p_path: path, p_bytes: clean.bytes.length });
    if (quotaError) { log("quota check failed", quotaError.message); return reply(500, { error: "Couldn't check your upload allowance. Please try again." }); }
    if (quota !== "ok") {
      const [status, message, retry] = QUOTA[quota] || [429, "Upload limit reached. Please try again later.", 3600];
      log("quota", uid, quota);
      const res = reply(status, { error: message, limit: quota });
      if (retry) res.headers.set("Retry-After", String(retry));
      return res;
    }
    const { error: uploadError } = await adminClient.storage.from("media")
      .upload(path, clean.bytes, { contentType: clean.mime, upsert: false, cacheControl: "3600" });
    if (uploadError) {
      log("upload failed", uploadError.message);
      const { error: releaseError } = await adminClient.rpc("media_release_upload", { p_path: path });
      if (releaseError) log("release failed", path, releaseError.message);
      return reply(500, { error: "Upload failed. Please try again." });
    }
    const { error: commitError } = await adminClient.rpc("media_commit_upload", { p_path: path });
    if (commitError) log("commit failed (counted until it expires)", path, commitError.message);
    log("stored", path, clean.removed.length ? clean.removed.join(", ") : "no metadata");
    return reply(200, { path, type: clean.mime, removed: clean.removed.length });
  };
}
