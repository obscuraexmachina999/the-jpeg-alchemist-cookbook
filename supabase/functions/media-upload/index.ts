// Supabase Edge Function entry point for the upload gateway (see handler.mjs).
// Deploy: supabase functions deploy media-upload
//   supabase/config.toml sets verify_jwt = false for this function: the
//   handler verifies the member's session itself with auth.getUser() and
//   checks can_post(), which also works with the new publishable/secret keys.
// Secrets: ALLOWED_ORIGINS = comma-separated site origins (required; checked
//   by _shared/config.mjs, so the function won't start if it's missing or
//   crosses between staging and production).
// SUPABASE_URL and the API keys are provided by Supabase automatically.
import { createClient } from "npm:@supabase/supabase-js@2.120.1";
import { loadConfig } from "../_shared/config.mjs";
import { createHandler } from "./handler.mjs";

const cfg = loadConfig((name: string) => Deno.env.get(name) ?? "");
const noSession = { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false };
const adminClient = createClient(cfg.url, cfg.secretKey, { auth: noSession });

const handler = createHandler({
  userClient: (authorization: string) =>
    createClient(cfg.url, cfg.publicKey, { auth: noSession, global: { headers: { Authorization: authorization } } }),
  adminClient,
  allowedOrigins: cfg.allowedOrigins,
  log: (...args: unknown[]) => console.log("media-upload:", ...args),
});
// JACB_TEST_PORT is only set by tests/functions/run.sh; Supabase uses the default.
const testPort = Number(Deno.env.get("JACB_TEST_PORT"));
if (testPort) Deno.serve({ port: testPort, hostname: "127.0.0.1" }, handler);
else Deno.serve(handler);
