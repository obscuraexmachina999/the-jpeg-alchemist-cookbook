# Tests

Nothing here talks to the live Supabase project.

| Suite | Run | Needs | What it covers |
|---|---|---|---|
| Unit (offline) | `node --test tests/*.test.js` | Node 20+ | Account data scoping and sync decisions, conditional (compare-and-swap) sync writes, account switches during sync, recipe cleaning and media-path rules, storage clean-up before account deletion, and that the browser's recipe limits match the database. Also run by `.github/workflows/validate.yml`. |
| Database | `bash tests/db/run.sh` | Local Postgres 15+ reachable as `postgres` (`PGHOST`) | Row-level security, grants, triggers and validation: checks run on a fresh install (`supabase/schema.sql`) and on an upgrade (`origin/main` schema, then `supabase/migrations/*` in order, applied twice). Also confirms both end with identical policies, functions and constraints, and that `schema.sql` holds an exact copy of every migration. |
| Browser | `bash tests/e2e/run.sh` | Node, Playwright with Chromium, Python 3 (static server) | Demo-mode community flows (sign-up, profiles, feed, forum, likes, reports, moderation, sync, export, account deletion), My gear, camera pickers, signed setting dropdowns, admin-only tools, and security regressions (hostile shared recipes, outside images, `javascript:` links, EXIF stripping), account isolation (guest and members, switching, sign-out and clearing, local download, no CSP violations), at desktop and phone sizes. |

`tests/db/stub.sql` stands in for the parts of Supabase the schema relies on
(`auth.uid()`, the `anon` and `authenticated` roles, and the storage tables).
It's a close model, not Supabase itself, so the live project still needs the
manual checks in `docs/REMEDIATION-REPORT.md`.
