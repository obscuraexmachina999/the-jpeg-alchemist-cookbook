// media-sign: the only way to get a viewable URL for a file in the private
// `media` bucket once migration 202612220001 stops browsers signing directly.
//
//   POST /functions/v1/media-sign
//   Authorization: Bearer <member's session token>   (omit when signed out)
//   body: {"paths": ["<uid>/<folder>/<name>.<ext>", ...]}   (≤ 100)
//   → 200 {"expiresIn": 900, "urls": [{"path", "signedUrl"}], "denied": [...]}
//
// Who may see what is decided by the database (media_visible_many), called
// with the caller's own credentials, so the rule is the same one the storage
// policies use. The URL lifetime is fixed here: the caller can't choose it.
import { cors, MEDIA_PATH } from "../_shared/config.mjs";

export const SIGN_SECONDS = 15 * 60;
export const MAX_PATHS = 100;
const MAX_BODY = 16 * 1024;

/**
 * @param {{ userClient: (authorization: string) => any, adminClient: any, allowedOrigins: string[],
 *   log?: (...args: any[]) => void }} options
 * @returns {(req: Request) => Promise<Response>}
 */
export function createSignHandler({ userClient, adminClient, allowedOrigins, log = () => {} }) {
  if (!Array.isArray(allowedOrigins) || !allowedOrigins.length) throw new Error("media-sign: allowedOrigins required");
  return async function handle(req) {
    const origin = req.headers.get("origin") || "";
    const headers = { ...cors(origin, allowedOrigins), "Cache-Control": "no-store" };
    const reply = (status, body) => new Response(JSON.stringify(body), { status, headers: { ...headers, "Content-Type": "application/json" } });

    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers });
    if (req.method !== "POST") return reply(405, { error: "Method not allowed." });
    if (origin && !allowedOrigins.includes(origin)) return reply(403, { error: "This site isn't allowed to load photos." });

    const text = await req.text().catch(() => "");
    if (text.length > MAX_BODY) return reply(413, { error: "Too many photos at once." });
    let paths;
    try { paths = JSON.parse(text).paths; } catch { return reply(400, { error: "Expected {\"paths\": [...]}." }); }
    if (!Array.isArray(paths)) return reply(400, { error: "Expected {\"paths\": [...]}." });
    if (paths.length > MAX_PATHS) return reply(413, { error: `At most ${MAX_PATHS} photos at once.` });
    const wanted = [...new Set(paths.filter((p) => typeof p === "string" && MEDIA_PATH.test(p)))];
    if (!wanted.length) return reply(200, { expiresIn: SIGN_SECONDS, urls: [], denied: paths.filter((p) => typeof p === "string") });

    // Visibility as the caller: the session token when signed in; otherwise
    // the request runs with the project's public key (a visitor).
    const auth = req.headers.get("authorization") || "";
    const client = userClient(/^Bearer\s+\S+$/i.test(auth) ? auth : "");
    const { data: visible, error: ruleError, status: ruleStatus } = await client.rpc("media_visible_many", { p_names: wanted });
    if (ruleError) {
      if (ruleStatus === 401 || /^PGRST30/.test(ruleError.code || "")) return reply(401, { error: "Please sign in again." });
      log("visibility check failed", ruleError.message);
      return reply(500, { error: "Couldn't load photos. Please try again." });
    }
    const allowed = wanted.filter((p) => (visible || []).includes(p));
    const denied = paths.filter((p) => typeof p === "string" && !allowed.includes(p));
    if (!allowed.length) return reply(200, { expiresIn: SIGN_SECONDS, urls: [], denied });

    const { data, error } = await adminClient.storage.from("media").createSignedUrls(allowed, SIGN_SECONDS);
    if (error) { log("signing failed", error.message); return reply(500, { error: "Couldn't load photos. Please try again." }); }
    const urls = [];
    for (const d of data || []) {
      if (d && d.signedUrl && !d.error && allowed.includes(d.path)) urls.push({ path: d.path, signedUrl: d.signedUrl });
      else if (d && d.path) denied.push(d.path);
    }
    return reply(200, { expiresIn: SIGN_SECONDS, urls, denied });
  };
}
