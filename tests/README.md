# Tests

Nothing here talks to the live Supabase project.

| Suite | Run | Needs | What it covers |
|---|---|---|---|
| Database | `bash tests/db/run.sh` | Local Postgres 15+ reachable as `postgres` (`PGHOST`) | Row-level security, grants, triggers and validation in `supabase/schema.sql`: 115 checks, run on a fresh install and on an upgrade from `origin/main` plus `supabase/pre-production-hardening.sql`. Also confirms both end with identical policies, functions and constraints. |
| Browser | `bash tests/e2e/run.sh` | Node, Playwright with Chromium, Python 3 (static server) | Demo-mode community flows (sign-up, profiles, feed, forum, likes, reports, moderation, sync, export, account deletion), My gear, camera pickers, signed setting dropdowns, admin-only tools, and security regressions (hostile shared recipes, outside images, `javascript:` links, EXIF stripping), at desktop and phone sizes. |

`tests/db/stub.sql` stands in for the parts of Supabase the schema relies on
(`auth.uid()`, the `anon` and `authenticated` roles, and the storage tables).
It's a close model, not Supabase itself, so the live project still needs the
manual checks in `docs/REMEDIATION-REPORT.md`.
