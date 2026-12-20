// Supabase Edge Function entry point for the upload gateway (see handler.mjs).
// Deploy:  supabase functions deploy media-upload --no-verify-jwt
//   (the handler verifies the member's session itself with auth.getUser(),
//   which also works with the new publishable/secret API keys)
// Secrets: ALLOWED_ORIGINS = comma-separated site origins, for example
//   https://obscuraexmachina999.github.io  (set with `supabase secrets set`).
// SUPABASE_URL and the API keys are provided by Supabase automatically.
import { createClient } from "npm:@supabase/supabase-js@2";
import { createHandler } from "./handler.mjs";

const env = (name: string) => Deno.env.get(name) ?? "";
const named = (name: string) => { try { return JSON.parse(env(name) || "{}").default ?? ""; } catch { return ""; } };

const url = env("SUPABASE_URL");
// New keys first; the legacy anon/service_role keys stop working at the end of 2026.
const publicKey = named("SUPABASE_PUBLISHABLE_KEYS") || env("SUPABASE_ANON_KEY");
const secretKey = named("SUPABASE_SECRET_KEYS") || env("SUPABASE_SERVICE_ROLE_KEY");
if (!url || !publicKey || !secretKey) throw new Error("media-upload: Supabase URL or API keys missing");

const noSession = { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false };
const adminClient = createClient(url, secretKey, { auth: noSession });

const handler = createHandler({
  userClient: (authorization: string) =>
    createClient(url, publicKey, { auth: noSession, global: { headers: { Authorization: authorization } } }),
  adminClient,
  allowedOrigins: env("ALLOWED_ORIGINS").split(",").map((s) => s.trim()).filter(Boolean),
  log: (...args: unknown[]) => console.log("media-upload:", ...args),
});
// JACB_TEST_PORT is only set by tests/functions/run.sh; Supabase uses the default.
const testPort = Number(env("JACB_TEST_PORT"));
if (testPort) Deno.serve({ port: testPort, hostname: "127.0.0.1" }, handler);
else Deno.serve(handler);
