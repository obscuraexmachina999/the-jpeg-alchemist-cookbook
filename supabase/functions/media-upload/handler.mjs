// The upload gateway: the only way a member's photo gets into the `media`
// bucket once migration 202612210002 has removed direct uploads.
//
//   POST /functions/v1/media-upload
//   Authorization: Bearer <member's session token>
//   X-JACB-Folder: avatar | banner | feed | recipes
//   body: the image bytes (≤ 5 MB)
//   → 200 { path }  |  4xx/5xx { error }
//
// It checks the member (session and can_post), checks the file's real type
// from its bytes, strips metadata (strip.mjs), and stores the clean copy at
// <uid>/<folder>/<random>.<ext> with the service client. Dependencies are
// passed in, so the same code runs in Deno (index.ts) and in Node tests.
import { strip, StripError } from "./strip.mjs";

export const FOLDERS = ["avatar", "banner", "feed", "recipes"];
export const MAX_BYTES = 5 * 1024 * 1024;   // same as the bucket's file_size_limit
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

function cors(origin, allowed) {
  const ok = !allowed.length || allowed.includes(origin);
  return {
    "Access-Control-Allow-Origin": ok && origin ? origin : (allowed[0] || "*"),
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info, x-jacb-folder",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
  };
}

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
  return async function handle(req) {
    const origin = req.headers.get("origin") || "";
    const headers = cors(origin, allowedOrigins);
    const reply = (status, body) => new Response(JSON.stringify(body), { status, headers: { ...headers, "Content-Type": "application/json" } });

    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers });
    if (req.method !== "POST") return reply(405, { error: "Method not allowed." });
    if (allowedOrigins.length && origin && !allowedOrigins.includes(origin)) return reply(403, { error: "This site isn't allowed to upload." });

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
    const { error: uploadError } = await adminClient.storage.from("media")
      .upload(path, clean.bytes, { contentType: clean.mime, upsert: false, cacheControl: "3600" });
    if (uploadError) { log("upload failed", uploadError.message); return reply(500, { error: "Upload failed. Please try again." }); }
    log("stored", path, clean.removed.length ? clean.removed.join(", ") : "no metadata");
    return reply(200, { path, type: clean.mime, removed: clean.removed.length });
  };
}
