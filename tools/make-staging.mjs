#!/usr/bin/env node
/*
 * Builds a staging copy of the site in a new folder, pointed at a staging
 * Supabase project. The checkout itself is never changed.
 *
 *   node tools/make-staging.mjs --url https://<staging-ref>.supabase.co \
 *     --key <staging publishable or anon key> \
 *     --site https://<staging-org>.github.io/<repo>/ --out ../jacb-staging-site
 *
 * It copies only the files the site serves, rewrites config.js and the
 * Content-Security-Policy, adds a noindex tag, and then runs the staging
 * check from check-config.mjs. It refuses the live project, the live
 * site's origin and secret keys, and an --out folder that already exists.
 */
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { PRODUCTION_ORIGIN, PRODUCTION_REF, SITE_FILES, checkSite, keyProblems, refOf } from "./check-config.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const DIRS = ["fonts", "images", "vendor"];

export function makeStaging({ url, key, site, out, root = ROOT }) {
  const ref = refOf(url);
  if (!ref) throw new Error("--url must be https://<ref>.supabase.co");
  if (ref === PRODUCTION_REF) throw new Error("--url is the LIVE project; staging needs its own project");
  const kp = keyProblems(key, ref);
  if (kp.length) throw new Error(kp.join("; "));
  let siteUrl;
  try { siteUrl = new URL(site); } catch { throw new Error("--site must be a full address ending in /"); }
  if (siteUrl.origin === PRODUCTION_ORIGIN) throw new Error(`--site shares the live site's origin (${PRODUCTION_ORIGIN}); use another account, organization or localhost`);
  const local = siteUrl.protocol === "http:" && ["localhost", "127.0.0.1"].includes(siteUrl.hostname);
  if (siteUrl.protocol !== "https:" && !local) throw new Error("--site must be https (or http://localhost)");
  if (!siteUrl.pathname.endsWith("/")) throw new Error("--site must end in /");
  if (!out) throw new Error("--out is required");
  if (existsSync(out)) throw new Error(`${out} already exists; choose a new folder`);

  mkdirSync(out, { recursive: true });
  for (const f of SITE_FILES(root)) cpSync(join(root, f), join(out, f));
  for (const d of DIRS) if (existsSync(join(root, d))) cpSync(join(root, d), join(out, d), { recursive: true });

  const origin = `https://${ref}.supabase.co`;
  writeFileSync(join(out, "config.js"),
`/* STAGING build made by tools/make-staging.mjs. Do not publish to the live site. */
window.CB_CONFIG = {
  supabaseUrl: ${JSON.stringify(origin)},
  supabaseAnonKey: ${JSON.stringify(key)},
  siteUrl: ${JSON.stringify(siteUrl.href)},
  demo: false
};
`);
  let html = readFileSync(join(out, "index.html"), "utf8");
  const before = html;
  html = html.replace(/(connect-src 'self') https:\/\/[a-z0-9]{20}\.supabase\.co/, `$1 ${origin}`);
  if (html === before) throw new Error("could not find the CSP connect-src in index.html");
  html = html.replace(/<title>/, '<meta name="robots" content="noindex, nofollow">\n  <title>[STAGING] ');
  writeFileSync(join(out, "index.html"), html);

  const problems = checkSite(out, "staging");
  if (problems.length) throw new Error(`staging build failed its check:\n  - ${problems.join("\n  - ")}`);
  return out;
}

function main(argv) {
  const arg = (n) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : undefined; };
  try {
    const out = makeStaging({ url: arg("--url"), key: arg("--key"), site: arg("--site"), out: arg("--out") });
    console.log(`Staging site written to ${out} (check-config staging: OK)`);
    return 0;
  } catch (e) { console.error(`make-staging: ${e.message}`); return 1; }
}

if (import.meta.url === pathToFileURL(process.argv[1] || "").href) process.exitCode = main(process.argv.slice(2));
