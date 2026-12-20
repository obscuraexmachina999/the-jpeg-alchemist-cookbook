// Supabase Edge Function entry point for media-janitor (see handler.mjs).
// Report-only by default; moves files to/from the private quarantine bucket
// only for an explicit list; never deletes. Server-to-server: the caller must
// send the project's secret key in the apikey header.
// Deploy: supabase functions deploy media-janitor   (verify_jwt = false in
//   supabase/config.toml, because new secret keys aren't JWTs; the handler
//   checks the key itself).
import { createClient } from "npm:@supabase/supabase-js@2.120.1";
import { loadConfig } from "../_shared/config.mjs";
import { createJanitorHandler } from "./handler.mjs";

const cfg = loadConfig((name: string) => Deno.env.get(name) ?? "", { needOrigins: false });
const adminClient = createClient(cfg.url, cfg.secretKey,
  { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });

const handler = createJanitorHandler({
  adminClient,
  secretKeys: cfg.secretKeys,
  log: (...args: unknown[]) => console.log("media-janitor:", ...args),
});
const testPort = Number(Deno.env.get("JACB_TEST_PORT"));
if (testPort) Deno.serve({ port: testPort, hostname: "127.0.0.1" }, handler);
else Deno.serve(handler);
