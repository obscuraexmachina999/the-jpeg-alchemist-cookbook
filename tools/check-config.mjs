#!/usr/bin/env node
/*
 * Checks a copy of the site before it is published, so a staging build can't
 * talk to the live project and the live site can't point at staging.
 *
 *   node tools/check-config.mjs --expect production [--dir .]
 *   node tools/check-config.mjs --expect staging    --dir <staging build>
 *
 * It reads config.js and index.html, never contacts any server, and exits 1
 * with a list of problems if anything is wrong.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import vm from "node:vm";

export const PRODUCTION_REF = "fhmbhxqaiqarkytpuxgt";
export const PRODUCTION_SITE = "https://obscuraexmachina999.github.io/the-jpeg-alchemist-cookbook/";
// Every repository of this account shares one origin (and one localStorage),
// so staging must live on a different origin: another account or organization,
// or localhost.
export const PRODUCTION_ORIGIN = "https://obscuraexmachina999.github.io";
const NOINDEX = /<meta\s+name="robots"\s+content="[^"]*noindex[^"]*"/i;

export function readConfig(source) {
  const sandbox = { window: {} };
  vm.runInNewContext(source, sandbox, { timeout: 1000 });
  const cfg = sandbox.window.CB_CONFIG;
  if (!cfg || typeof cfg !== "object") throw new Error("config.js does not set window.CB_CONFIG");
  return cfg;
}

export function refOf(url) {
  const m = /^https:\/\/([a-z0-9]{20})\.supabase\.co$/.exec(String(url || "").replace(/\/+$/, ""));
  return m ? m[1] : null;
}

function jwtPayload(key) {
  try {
    const part = key.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(Buffer.from(part, "base64").toString("utf8"));
  } catch { return null; }
}

/** Problems with the key alone (any environment). */
export function keyProblems(key, ref) {
  const k = String(key || "");
  if (!k) return ["supabaseAnonKey is empty"];
  if (/^sb_secret_/.test(k)) return ["supabaseAnonKey is a SECRET key: remove it now and rotate it in the dashboard"];
  if (/^sb_publishable_[A-Za-z0-9_-]{20,}$/.test(k)) return [];
  if (/^eyJ/.test(k)) {
    const p = jwtPayload(k);
    if (!p) return ["supabaseAnonKey looks like a JWT but can't be read"];
    const out = [];
    if (p.role !== "anon") out.push(`supabaseAnonKey has role "${p.role}"; only the anon key belongs in config.js (rotate the key if it was ever published)`);
    if (ref && p.ref !== ref) out.push(`supabaseAnonKey belongs to project ${p.ref}, but supabaseUrl is project ${ref}`);
    return out;
  }
  return ["supabaseAnonKey is not a publishable or anon key (placeholder?)"];
}

function cspConnect(html) {
  const m = /http-equiv="Content-Security-Policy"\s+content="([^"]*)"/i.exec(html);
  if (!m) return null;
  const d = m[1].split(";").map((s) => s.trim()).find((s) => s.startsWith("connect-src"));
  return d ? d.split(/\s+/).slice(1) : [];
}

/** The files the site serves: what make-staging copies and what is scanned. */
export const SITE_FILES = (dir) => readdirSync(dir).filter((f) =>
  f === "index.html" || f === "styles.css" || (f.endsWith(".js") && statSync(join(dir, f)).isFile()));

export function checkSite(dir, expect) {
  if (expect !== "production" && expect !== "staging") throw new Error("--expect must be production or staging");
  const problems = [];
  let cfg;
  try { cfg = readConfig(readFileSync(join(dir, "config.js"), "utf8")); }
  catch (e) { return [`config.js: ${e.message}`]; }
  const html = readFileSync(join(dir, "index.html"), "utf8");

  if (cfg.demo) problems.push("demo is on: the site would use the pretend backend");
  const ref = refOf(cfg.supabaseUrl);
  if (!ref) problems.push(`supabaseUrl "${cfg.supabaseUrl}" is not a https://<ref>.supabase.co address`);
  problems.push(...keyProblems(cfg.supabaseAnonKey, ref));

  const connect = cspConnect(html);
  if (!connect) problems.push("index.html has no Content-Security-Policy connect-src");
  else {
    const remote = connect.filter((s) => s !== "'self'");
    if (ref && !remote.includes(`https://${ref}.supabase.co`)) problems.push(`CSP connect-src does not allow https://${ref}.supabase.co`);
    const extra = remote.filter((s) => s !== `https://${ref}.supabase.co`);
    if (extra.length) problems.push(`CSP connect-src allows other hosts: ${extra.join(" ")}`);
  }

  // Every Supabase project named anywhere in the served files.
  const named = new Set();
  for (const f of SITE_FILES(dir)) {
    if (f.startsWith("demo-backend")) continue;
    for (const m of readFileSync(join(dir, f), "utf8").matchAll(/https:\/\/([a-z0-9]{20})\.supabase\.co/g)) named.add(`${m[1]} (${f})`);
  }
  const others = [...named].filter((n) => !n.startsWith(ref + " "));
  if (others.length) problems.push(`site files name another Supabase project: ${others.join(", ")}`);

  const siteUrl = String(cfg.siteUrl || "");
  if (expect === "production") {
    if (ref && ref !== PRODUCTION_REF) problems.push(`supabaseUrl is project ${ref}, not the live project`);
    if (siteUrl !== PRODUCTION_SITE) problems.push(`siteUrl is "${siteUrl}", not ${PRODUCTION_SITE}`);
    if (NOINDEX.test(html)) problems.push("index.html carries a noindex tag (a staging build?)");
  } else {
    if (ref === PRODUCTION_REF) problems.push("staging points at the LIVE project");
    if (siteUrl === "" || siteUrl.startsWith(PRODUCTION_ORIGIN + "/") || siteUrl === PRODUCTION_ORIGIN) problems.push(`siteUrl "${siteUrl}" must be a staging address on a different origin from the live site`);
    if (!/^https:\/\//.test(siteUrl) && !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//.test(siteUrl)) problems.push("siteUrl must be https (or http://localhost)");
    if (!NOINDEX.test(html)) problems.push('index.html lacks <meta name="robots" content="noindex, nofollow">');
    for (const f of SITE_FILES(dir)) {
      if (readFileSync(join(dir, f), "utf8").includes(PRODUCTION_REF)) problems.push(`${f} mentions the live project ref`);
    }
  }
  return problems;
}

function main(argv) {
  const arg = (n) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : undefined; };
  const expect = arg("--expect"), dir = arg("--dir") || ".";
  let problems;
  try { problems = checkSite(dir, expect); }
  catch (e) { console.error(`check-config: ${e.message}`); return 2; }
  if (problems.length) {
    console.error(`check-config (${expect}, ${dir}): ${problems.length} problem(s)`);
    for (const p of problems) console.error(`  - ${p}`);
    return 1;
  }
  console.log(`check-config (${expect}, ${dir}): OK`);
  return 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] || "").href) process.exitCode = main(process.argv.slice(2));
