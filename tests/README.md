# Tests

Nothing here talks to the live Supabase project.

| Suite | Run | Needs | What it covers |
|---|---|---|---|
| Unit (offline) | `node --test tests/*.test.js` | Node 20+ | Photo metadata stripping for JPEG, PNG and WebP fixtures in `tests/fixtures/` (cross-checked with Pillow when installed), and the upload gateway's rules with fake clients, including quota reservations (429/507, fail-closed, release on failure). The functions' shared configuration (origins, keys, environment crossovers). The backup tools against a fake Storage server (encryption, no plain text on disk, checksum and tamper detection, no-overwrite restores, the production guard, pruning). The staging guards (`tools/check-config.mjs`, `tools/make-staging.mjs`, and the prepared publishable-key change). Also account data scoping and sync decisions, conditional (compare-and-swap) sync writes, account switches during sync, recipe cleaning and media-path rules, storage clean-up before account deletion, and that the browser's recipe limits match the database. Also run by `.github/workflows/validate.yml`. |
| Database | `bash tests/db/run.sh` | Local **PostgreSQL 17** (as live; 15+ works) reachable as `postgres` (`PGHOST`, `PGPORT`) | Row-level security, grants, triggers and validation: checks run on a fresh install (`supabase/schema.sql`) and on an upgrade (`origin/main` schema, then `supabase/migrations/*` in order, applied twice). Also confirms both end with identical policies, functions and constraints, and that `schema.sql` holds an exact copy of every migration. Includes: signing refused for every role, `media_visible_many`, the quarantine bucket, upload quotas (with a 40-thread concurrency check), orphan reports, and the tier-3 rollback scripts in `supabase/rollback/`. CI runs it on a PostgreSQL 17 service container. |
| Backup restore drill | `bash tests/backup/db-drill.sh` | PostgreSQL 17 server and client (`pg_dump`, `psql`), Node | Dumps a filled test database, encrypts it with `tools/backup`, checks the encrypted file holds no readable data and that a tampered copy is refused, verifies the checksum, restores into an empty database and compares every table's rows and contents, policies and functions. Also in CI. |
| Edge Functions | `bash tests/functions/run.sh` | Deno 2 (`DENO=` to point at a binary; skipped if missing) | Runs the real `index.ts` of `media-upload`, `media-sign` and `media-janitor` against a fake Supabase server: sessions, `can_post` as the member, quota reservations, 15-minute signing only of visible paths, the janitor's secret-key check, report-only default and re-checked quarantine, and each function refusing to start on a bad configuration. Also run by CI with `deno check`. |
| Browser | `bash tests/e2e/run.sh` | Node, Playwright with Chromium, Python 3 (static server) | Demo-mode community flows (sign-up, profiles, feed, forum, likes, reports, moderation, sync, export, account deletion), My gear, camera pickers, signed setting dropdowns, admin-only tools, and security regressions (hostile shared recipes, outside images, `javascript:` links, EXIF stripping), account isolation (guest and members, switching, sign-out and clearing, local download, no CSP violations), and media privacy (signed URLs only, hidden-post images, direct uploads refused, gateway uploads), at desktop and phone sizes. |

`tests/db/stub.sql` stands in for the parts of Supabase the schema relies on
(`auth.uid()`, the `anon`, `authenticated` and `service_role` roles, the storage tables, and Storage's operation helpers copied verbatim from supabase/storage).
It's a close model, not Supabase itself, so the live project still needs the
manual checks in `docs/LIVE-AUTH-VERIFICATION-CHECKLIST.md`.

To get PostgreSQL 17 without a system package, the `@embedded-postgres/linux-x64`
npm package (17.x) ships a server; the matching client tools come from the
PGDG `postgresql-client-17` package. Point `PGHOST`/`PGPORT` at it.
