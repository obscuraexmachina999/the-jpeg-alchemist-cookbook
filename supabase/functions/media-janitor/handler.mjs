// media-janitor: finds unreferenced media and moves files to and from the
// private `media-quarantine` bucket. It never deletes anything.
//
//   POST /functions/v1/media-janitor
//   apikey: <secret key>            (server-to-server only; browsers refused)
//   body: {"mode": "report"}                                      ← the default
//         {"mode": "report-not-public"}                           (tier-3 rollback prep)
//         {"mode": "quarantine", "reason": "orphan"|"not-public", "paths": [...]}
//         {"mode": "restore", "paths": [...]}
//
// Report modes only read. Quarantine and restore need an explicit list of at
// most 100 paths (normally copied from a report). Quarantine re-checks every
// path against the database at that moment and skips anything that's no
// longer an orphan (or no longer invisible to visitors). Purging the
// quarantine is a manual, reviewed step (docs/STAGING-DEPLOYMENT.md).
import { MEDIA_PATH, sameSecret } from "../_shared/config.mjs";

export const MAX_MOVES = 100;
const MAX_BODY = 32 * 1024;
const QUARANTINE = "media-quarantine";

/**
 * @param {{ adminClient: any, secretKeys: string[], log?: (...args: any[]) => void }} options
 * @returns {(req: Request) => Promise<Response>}
 */
export function createJanitorHandler({ adminClient, secretKeys, log = () => {} }) {
  const keys = (secretKeys || []).filter(Boolean);
  if (!keys.length) throw new Error("media-janitor: no secret key configured");
  return async function handle(req) {
    const reply = (status, body) => new Response(JSON.stringify(body, null, 1), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
    if (req.method !== "POST") return reply(405, { error: "POST only." });
    // Never from a web page: no CORS, and a request that carries an Origin is refused.
    if (req.headers.get("origin")) return reply(403, { error: "Not callable from a browser." });
    const key = req.headers.get("apikey") || "";
    if (!keys.some((k) => sameSecret(key, k))) return reply(401, { error: "The secret key is required (apikey header)." });

    const text = await req.text().catch(() => "");
    if (text.length > MAX_BODY) return reply(413, { error: "Request too large." });
    let body = {};
    if (text.trim()) { try { body = JSON.parse(text); } catch { return reply(400, { error: "Invalid JSON." }); } }
    const mode = body.mode || "report";

    if (mode === "report") {
      const graceHours = body.graceHours === undefined ? 24 : Number(body.graceHours);
      if (!Number.isFinite(graceHours) || graceHours < 1) return reply(400, { error: "graceHours must be at least 1." });
      const limit = Math.min(Math.max(1, Number(body.limit) || 500), 5000);
      const { data, error } = await adminClient.rpc("media_orphans", { p_grace: `${graceHours} hours`, p_limit: limit });
      if (error) { log("orphan report failed", error.message); return reply(500, { error: "Report failed." }); }
      const items = data || [];
      log("report", items.length, "orphans");
      return reply(200, { mode, graceHours, count: items.length, bytes: items.reduce((n, r) => n + Number(r.bytes || 0), 0),
        items: items.map((r) => ({ path: r.name, bytes: Number(r.bytes || 0), createdAt: r.created_at })) });
    }
    if (mode === "report-not-public") {
      const limit = Math.min(Math.max(1, Number(body.limit) || 1000), 5000);
      const { data, error } = await adminClient.rpc("media_not_public", { p_limit: limit });
      if (error) { log("not-public report failed", error.message); return reply(500, { error: "Report failed." }); }
      return reply(200, { mode, count: (data || []).length, items: (data || []).map((r) => r.name) });
    }
    if (mode !== "quarantine" && mode !== "restore") return reply(400, { error: `Unknown mode: ${mode}` });

    const paths = body.paths;
    if (!Array.isArray(paths) || !paths.length) return reply(400, { error: "An explicit \"paths\" list is required." });
    if (paths.length > MAX_MOVES) return reply(400, { error: `At most ${MAX_MOVES} paths per request.` });
    const bad = paths.filter((p) => typeof p !== "string" || !MEDIA_PATH.test(p));
    if (bad.length) return reply(400, { error: "Some paths aren't media paths.", bad });

    let eligible = paths, skipped = [];
    let from = "media", to = QUARANTINE;
    if (mode === "quarantine") {
      const reason = body.reason || "orphan";
      let current;
      if (reason === "orphan") {
        const { data, error } = await adminClient.rpc("media_orphans", { p_grace: `${Math.max(1, Number(body.graceHours) || 24)} hours`, p_limit: 5000 });
        if (error) { log("orphan check failed", error.message); return reply(500, { error: "Check failed; nothing moved." }); }
        current = new Set((data || []).map((r) => r.name));
      } else if (reason === "not-public") {
        const { data, error } = await adminClient.rpc("media_not_public", { p_limit: 5000 });
        if (error) { log("not-public check failed", error.message); return reply(500, { error: "Check failed; nothing moved." }); }
        current = new Set((data || []).map((r) => r.name));
      } else return reply(400, { error: `Unknown reason: ${reason}` });
      eligible = paths.filter((p) => current.has(p));
      skipped = paths.filter((p) => !current.has(p));
    } else { from = QUARANTINE; to = "media"; }

    const moved = [], failed = [];
    for (const p of eligible) {
      const { error } = await adminClient.storage.from(from).move(p, p, { destinationBucket: to });
      if (error) { failed.push({ path: p, error: error.message }); log(mode, "failed", p, error.message); }
      else { moved.push(p); log(mode, "moved", p, from, "->", to); }
    }
    return reply(failed.length ? 207 : 200, { mode, moved, skipped, failed });
  };
}
