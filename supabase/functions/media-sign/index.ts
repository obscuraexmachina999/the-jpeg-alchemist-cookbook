// Supabase Edge Function entry point for media-sign (see handler.mjs): the
// only way to get a viewable URL for private media, with a fixed 15-minute
// lifetime. Deploy: supabase functions deploy media-sign
//   (verify_jwt = false in supabase/config.toml: visitors call it signed out,
//   and the database decides visibility with the caller's own credentials).
// Secrets: ALLOWED_ORIGINS (required; the same value as media-upload).
import { createClient } from "npm:@supabase/supabase-js@2.120.1";
import { loadConfig } from "../_shared/config.mjs";
import { createSignHandler } from "./handler.mjs";

const cfg = loadConfig((name: string) => Deno.env.get(name) ?? "");
const noSession = { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false };
const adminClient = createClient(cfg.url, cfg.secretKey, { auth: noSession });

const handler = createSignHandler({
  // Signed in: the member's session token. Signed out: no Authorization
  // header, so the request runs as a visitor with the public key.
  userClient: (authorization: string) =>
    createClient(cfg.url, cfg.publicKey, { auth: noSession, global: { headers: authorization ? { Authorization: authorization } : {} } }),
  adminClient,
  allowedOrigins: cfg.allowedOrigins,
  log: (...args: unknown[]) => console.log("media-sign:", ...args),
});
const testPort = Number(Deno.env.get("JACB_TEST_PORT"));
if (testPort) Deno.serve({ port: testPort, hostname: "127.0.0.1" }, handler);
else Deno.serve(handler);
