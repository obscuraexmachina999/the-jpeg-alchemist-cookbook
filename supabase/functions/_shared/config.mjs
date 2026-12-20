// Shared, dependency-free configuration for the JACB Edge Functions.
// Loaded by every index.ts; tested in Node (tests/functions-config.test.js).
//
// Fails closed: a function refuses to start when its configuration is missing
// or crosses between staging and production (see docs/MEDIA-HARDENING-PLANS.md,
// plan 4, "staging isolation").

export const PRODUCTION_REF = "fhmbhxqaiqarkytpuxgt";
export const PRODUCTION_ORIGIN = "https://obscuraexmachina999.github.io";

export class ConfigError extends Error {}

const named = (raw) => {
  if (!raw) return "";
  try { const v = JSON.parse(raw); return typeof v?.default === "string" ? v.default : ""; } catch { return ""; }
};

// The project ref from a Supabase URL (https://<ref>.supabase.co), or "" for
// anything else (local test servers).
export function projectRef(url) {
  const m = /^https:\/\/([a-z0-9]{20})\.supabase\.co\/?$/.exec(url || "");
  return m ? m[1] : "";
}

// ALLOWED_ORIGINS: comma-separated origins (scheme://host[:port], no path).
// Required. No wildcards. Plain http only for localhost, and never for the
// production project. The production project accepts only the production site;
// any other project (staging) must not list the production site.
export function parseOrigins(raw, supabaseUrl) {
  const list = String(raw || "").split(",").map((s) => s.trim()).filter(Boolean);
  if (!list.length) throw new ConfigError("ALLOWED_ORIGINS is not set");
  const ref = projectRef(supabaseUrl);
  const isProduction = ref === PRODUCTION_REF;
  for (const o of list) {
    if (o.includes("*")) throw new ConfigError(`ALLOWED_ORIGINS: wildcards aren't allowed (${o})`);
    const local = /^http:\/\/(localhost|127\.0\.0\.1)(:\d{1,5})?$/.test(o);
    const https = /^https:\/\/[a-z0-9.-]+(:\d{1,5})?$/.test(o);
    if (!local && !https) throw new ConfigError(`ALLOWED_ORIGINS: not an origin (${o})`);
    if (isProduction && o !== PRODUCTION_ORIGIN) throw new ConfigError(`ALLOWED_ORIGINS: the production project accepts only ${PRODUCTION_ORIGIN} (got ${o})`);
    if (ref && !isProduction && o === PRODUCTION_ORIGIN) throw new ConfigError("ALLOWED_ORIGINS: a staging project must not accept the production site");
  }
  return list;
}

// Keys provided by Supabase. New-format keys first; the legacy JWT keys are
// supported by Supabase until the end of 2026.
export function loadConfig(get, { needOrigins = true } = {}) {
  const url = get("SUPABASE_URL") || "";
  const publicKey = named(get("SUPABASE_PUBLISHABLE_KEYS")) || get("SUPABASE_ANON_KEY") || "";
  const secretKey = named(get("SUPABASE_SECRET_KEYS")) || get("SUPABASE_SERVICE_ROLE_KEY") || "";
  // Every secret the janitor will accept as proof the caller is the owner.
  const secretKeys = [named(get("SUPABASE_SECRET_KEYS")), get("SUPABASE_SERVICE_ROLE_KEY")].filter(Boolean);
  if (!url || !publicKey || !secretKey) throw new ConfigError("Supabase URL or API keys missing");
  const allowedOrigins = needOrigins ? parseOrigins(get("ALLOWED_ORIGINS"), url) : [];
  return { url, publicKey, secretKey, secretKeys, allowedOrigins, ref: projectRef(url) };
}

export function cors(origin, allowed, headers = "authorization, apikey, content-type, x-client-info") {
  const ok = allowed.includes(origin);
  return {
    "Access-Control-Allow-Origin": ok ? origin : allowed[0],
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": headers,
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
  };
}

// Constant-time comparison for secrets.
export function sameSecret(a, b) {
  const x = new TextEncoder().encode(String(a)), y = new TextEncoder().encode(String(b));
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0 && x.length > 0;
}

// The canonical media path, as the database and the site define it.
export const MEDIA_PATH = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/(avatar|banner|feed|recipes)\/[A-Za-z0-9_-]{1,80}\.(jpg|jpeg|png|webp)$/;
