# Media hardening: remediation and verification plans

- **Scope:** the four items raised in the documentation review of release
  candidate `e6bfd45`.
- **Status (updated in the final pre-staging round):** plans 1–4 are **built
  and tested locally** on `claude/pre-production` (migration
  `202612220001_media_hardening.sql`, the `media-sign` and `media-janitor`
  functions, quotas in `media-upload`, `tools/backup/`, `supabase/rollback/`,
  `tools/check-config.mjs` and `tools/make-staging.mjs`). Nothing is deployed.
  Each still needs its staging rows to pass. See section 12 of
  `docs/REMEDIATION-REPORT.md` for what was built and what is still assumed.
  The plan text below is kept as approved; notes marked **Built:** say where
  the code differs.
- **Facts these plans rely on (checked 2026-12-20):**
  - The live project `fhmbhxqaiqarkytpuxgt` is on the **free plan** and runs
    **Postgres 17**. The local test database is now Postgres 17 as well, and
    CI runs a PostgreSQL 17 job.
  - The organisation has one project, so a second free project is available
    for staging.
  - Supabase Storage source (`src/http/routes/operations.ts`) names the
    operations these plans use: `storage.object.sign`,
    `storage.object.sign_many`, `storage.object.list`,
    `storage.object.get_authenticated` and `storage.object.delete_many`.
  - Supabase docs:
    - Database backups never include Storage files.
    - Free projects get no dashboard backups.
    - Operation-aware policy helpers exist: `storage.allow_only_operation()`
      and `storage.allow_any_operation()`.

Every plan below keeps today's behaviour for members: the same pages, the same
images and the same upload flow. None needs a paid plan.

---

## Plan 1: server-enforced signed URL expiry

### Finding (corrects the earlier report)

`e6bfd45` lets anyone who can see a file **create their own signed URL for
it, with any lifetime**. The read policy `media: read visible files` grants
`SELECT`, and Storage uses `SELECT` to decide who may sign. The expiry is
whatever the caller asks for. For example, a visitor can run
`createSignedUrls([path], 315360000)` and get a 10-year link to a visible feed
photo, and that link keeps working after a moderator hides the post.

The report and checklist said such links last "up to 1 hour". That's true only
for links the site itself creates (`SIGN_SECONDS = 3600`), not for a
determined visitor. The docs are corrected in this commit. The fix is below.

### Remediation

1. **Migration: no signing from the browser.** Replace `media: read visible
   files` with policies that exclude the signing operations for every client
   role:
   - **Owners and admins:** can list, read and delete their own files, so
     account deletion and `clearMedia` keep working.
   - **Everyone, for visible files:** can read them with a session
     (`storage.object.get_authenticated`).
   - **Nobody** (`anon` or `authenticated`) passes when the operation is
     `storage.object.sign` or `storage.object.sign_many`.

   Every policy uses `storage.allow_any_operation()`, so it works however the
   operation name is written.
2. **New Edge Function `media-sign`.** It takes `POST {paths: [...]}`, up to
   100 per call.
   - It checks visibility **as the caller**, with a new `media_visible_many()`
     RPC run with the caller's session or the publishable key. That's the
     same rule as today.
   - It signs only the allowed paths, with the secret key and a **fixed
     server-side lifetime**. Proposed: 15 minutes; it's your decision. The
     caller can't choose the lifetime.
   - It uses the same CORS, origin checks and `--no-verify-jwt` model as
     `media-upload`.
3. **Site.** `signMedia()` calls `media-sign` instead of `createSignedUrls`.
   The cache, the early re-sign, and dropping links on account change all
   stay. `RESIGN_BEFORE_MS` follows the new lifetime.
4. **Demo backend** mirrors `media-sign`.
5. **Emergency revocation (break-glass, documented only).** Signed URLs are
   JWTs signed by the project's JWT secret. Rotating it kills every
   outstanding link, but under the legacy secret it also signs every member
   out. Verify on staging whether links are signed by the new signing keys
   after that separate migration. Don't do that migration as part of this
   release.

### Tests

- **Database:**
  - extend `tests/db/stub.sql` with an `allow_any_operation()` stand-in driven
    by a setting;
  - checks: signing refused for visitors, members, owners and admins;
  - checks: owners can still list and delete their files;
  - checks: `media_visible_many()` returns only the visible subset.
- **Unit and Deno integration (`media-sign`):**
  - a lifetime sent by the client is ignored;
  - invisible paths are refused;
  - batches over 100 are refused;
  - a hidden post can't be signed;
  - a banned admin is refused;
  - other origins are refused.
- **Browser (`media-privacy`):**
  - a direct `createSignedUrls` call is refused;
  - links from `media-sign` carry an expiry no longer than the cap.
- **Staging checklist rows (new C13–C15):**
  - C13: decode a link's token and confirm its lifetime (`exp − iat`) is no
    more than the cap;
  - C14: a 10-year `createSignedUrls` call from the console is refused;
  - C15: hide a post, then confirm its last link dies within the cap.

### Cost and risk

- **Cost:** one function call per page of images. The free plan includes
  500,000 calls a month.
- **Risk:** a larger request on every page load. The signing cache keeps
  repeat calls low.

---

## Plan 2: per-account upload quotas and orphaned-media clean-up

### Findings

- **No upload quota.** The gateway checks `can_post()` and the 5 MB file
  limit, but not how many files or bytes an account stores. The free plan
  has **1 GB of Storage in total**, so one account could fill it and stop
  everyone else's uploads.
- **Orphaned files** (stored but referenced by nothing) are created when:
  - an admin deletes another member's post (the site only removes files for
    the author);
  - the best-effort `removeMedia()` calls fail or the tab closes (they aren't
    awaited);
  - `shareRecipe` fails after uploading;
  - someone calls the gateway directly without posting.

  Orphans are private (only the owner and admins can see them), so this is
  about storage and data minimisation, not exposure.

### Remediation

1. **Quota check in the gateway.**
   - A `security definer` function, `media_upload_allowed(uid, bytes)`,
     executable **only by `service_role`**, counts the account's objects
     under `<uid>/`:
     - in the last hour and the last day, from `created_at`;
     - in total size, from `metadata->>'size'` (confirm that field name on
       staging).
   - The gateway calls it before storing. If it says no, the gateway returns
     **429** with `Retry-After` and a friendly message, and stores nothing.
   - Proposed limits, for your decision: 30 uploads an hour, 150 a day,
     **50 MB per account**, and a project-wide stop at 900 MB.
   - Two uploads at the same moment can each pass the check, so the overshoot
     is at most a few files. That's acceptable; a reservation table would be
     needed to make it exact.
2. **Orphan finder.**
   - `media_orphans(grace interval, max int)`, `service_role` only, lists
     objects in `media` older than a **24-hour grace period** that aren't:
     - any profile's current avatar or banner;
     - in any feed post's `images`, **hidden posts included**, so moderation
       appeals still have the evidence;
     - in any shared recipe's `photos`.
3. **Janitor (`media-janitor` Edge Function)**, callable only with the secret
   key on the `apikey` header, in three stages:
   - **a. Report only:** lists orphans, counts and bytes. Run this first, on
     staging and then on live.
   - **b. Move to trash:** moves orphans into a private bucket, `media-trash`,
     that has no policies at all.
   - **c. Purge:** deletes trash older than **7 days**, through the Storage
     API, never SQL.

   You run it by hand at first (curl). It can be scheduled later with
   `pg_cron` and `pg_net`, keeping the secret key in Vault as Supabase
   recommends. Both are free.
4. **Account deletion stays immediate.** The deletion flow also empties the
   member's folder in `media-trash`, and the database's "files remain" check
   covers both buckets.

### Tests

- **Database:**
  - quota counts and limits;
  - orphan detection, including the hidden-post, current-avatar,
    replaced-avatar and grace-period edge cases;
  - only `service_role` can run either function.
- **Unit and Deno integration:**
  - the gateway returns 429 and stores nothing when over quota;
  - the janitor does nothing in report mode, then moves and purges in the
    right order;
  - the janitor refuses calls without the secret key.
- **Staging checklist rows (new B11–B14):**
  - B11: exceed the hourly limit and get a 429 with a friendly message;
  - B12: create an orphan by having an admin delete a member's post; the
    report lists it after the grace period;
  - B13: move to trash, and confirm visitors, the owner and admins can't
    fetch the file;
  - B14: purge after 7 days (shorten the setting on staging), then delete an
    account that has trash and confirm both buckets are empty.

### Cost and risk

- **Cost:** none on the free plan.
- **Risk:** a wrong orphan rule could move a file that's still in use. That's
  why there's a report-only stage, a 7-day trash and the restore steps in
  plan 3.

---

## Plan 3: recoverable media backups and privacy-preserving rollback

### Findings

- **The rollout guide's backup step was wrong for this project.** The free
  plan has no **Database → Backups**, and database backups never contain
  Storage files. Corrected in this commit.
- **The current rollback isn't privacy-preserving.** Its SQL makes the
  bucket public again. That would expose:
  - every hidden post's photos;
  - replaced avatars;
  - orphans, to anyone holding a path;

  and it would reopen direct uploads, which skip server-side metadata
  removal.
- **Retention.** The Privacy Policy (`legal.js`) says backups are kept
  "typically up to 30 days". Any backup we make has to follow that, or the
  policy has to change, which needs a terms-version migration.

### Remediation: backups (owner-run, offline, no cost)

1. **Database:** `supabase db dump` three times: roles (`--role-only`),
   schema, and data (`--data-only`). This needs the Supabase CLI, Docker, and
   the project's database password. The dump must use Postgres 17 tools.
2. **Storage files:**
   - list every object in `media`, with its path, size and SHA-256, into a
     **manifest**;
   - download the files with a small script that uses the secret key from an
     environment variable (to be added under `tools/`, never in the site).
   - Or use the S3-compatible endpoint with temporary S3 access keys, revoking
     them straight after.
3. **Encrypt and keep offline:**
   - encrypt the archive with `age`, or a 7-Zip archive with AES-256;
   - keep it on your own computer or an external drive, not cloud storage;
   - name each archive by date and delete it after **30 days**, so files of
     deleted members are gone within the period the Privacy Policy promises.
4. **When:**
   - before migration 4 on production;
   - before the first live janitor purge;
   - weekly while the community is small.
5. **Restore drill (staging, using staging's own data):** back up, then
   delete a test member's files and a table's rows, then restore. Compare the
   manifest's SHA-256 values and row counts. Production data never goes into
   staging (see plan 4).

### Remediation: rollback in tiers (replaces the single "make it public again" step)

| Tier | When | Action | Privacy effect |
|---|---|---|---|
| 0 | The function misbehaves | Redeploy the previous `media-upload`/`media-sign` from the previous commit (`supabase functions deploy`) | None |
| 1 | The new site misbehaves after a later release | Revert `main` to the previous release that already uses signed URLs. The bucket stays private. | None |
| 2 | The new site misbehaves during **this** first rollout | Revert the site **and keep the bucket private**. The old site shows no member photos and can't upload. The rest of the site works. Fix forward. | None. Photos are unavailable, not exposed. **Recommended default.** |
| 3 | Last resort, only on your explicit decision | 1. Run a quarantine script that moves every file a visitor couldn't see (hidden posts, replaced avatars, orphans) into a private `media-quarantine` bucket. 2. Make `media` public. 3. Leave direct uploads **off**, or turn them back on knowing metadata removal is then browser-only. | Only already-visible photos become public by path. |

The tier-3 quarantine script needs building, with a dry-run mode, and it must
be rehearsed on staging.

**Built:** the dry run is `media-janitor` mode `report-not-public`; the move
is mode `quarantine` with `"reason": "not-public"` and an explicit list of
paths; the switch is `supabase/rollback/tier3-make-media-public.sql`, which
refuses while any visitor-invisible file remains. The database suite runs all
three rollback scripts.

### Tests

- **Database:** a check that after tier-3 quarantine, nothing left in `media`
  is invisible to a visitor.
- **Staging checklist rows (new E1–E4):**
  - E1: back up and restore, with matching manifest hashes and row counts;
  - E2: tier-2 rollback, where no photo is exposed and the old site still
    works apart from photos;
  - E3: tier-3 rehearsal, where hidden-post photos are not publicly
    fetchable after the bucket is made public;
  - E4: roll forward again, with the quarantined files restored.

---

## Plan 4: complete staging isolation

### Requirement

Nothing done on staging can read, write, email or authenticate against
production, and production data never reaches staging.

### Controls

| # | Control | How |
|---|---|---|
| I1 | Separate Supabase project | A second **free** project in the same organisation. A different project ref, keys, database password and JWT secret. |
| I2 | No production data | Build staging from the **schema only**, then add synthetic test accounts. Either a schema-only dump of production (`supabase db dump`, no `--data-only`), which also captures live-only objects such as `rls_auto_enable()` (preferred), or `main`'s `schema.sql` (your decision). Never restore a production data dump into staging. |
| I3 | Separate keys | Staging uses only staging's publishable and secret keys. Production keys never appear in the staging site, CLI session or shell history. Use `supabase link` per project, and check `supabase projects list` before every command. |
| I4 | Separate site | A separate **public** GitHub repository with Pages **in a different GitHub account or free organization**, or a local server. (Correction: a second repository in the same account is served from the same origin, `https://obscuraexmachina999.github.io`, so it would share saved sessions and data with the live site and fail I6. The tools refuse it.) Pages for a private repository needs a paid GitHub plan, which the spending hold rules out. The staging copy's `config.js` and CSP `connect-src` name only staging. It never merges back into this repository. |
| I5 | Guard against leaks into production | **Built:** `tools/check-config.mjs`, run by CI's `config-guard` job. A CI check that fails if `main`'s `config.js` or `index.html` names any Supabase project other than `fhmbhxqaiqarkytpuxgt`, or has `demo: true`. |
| I6 | Separate origins | Staging function `ALLOWED_ORIGINS` = the staging origin only. Production's never lists staging. |
| I7 | Separate Auth URLs | Staging's Site URL and Redirect URLs are the staging site only. Production's lists never include staging or `localhost`. |
| I8 | Sign-ups closed by default | Staging **Allow new users to sign up** stays off except during the A1 test window, because a public staging site can be found. Testers are invited. |
| I9 | Not indexed | The staging copy adds `<meta name="robots" content="noindex">`, in the staging copy only. **Built:** `tools/make-staging.mjs` adds it, and the staging check requires it. |
| I10 | Email | Staging must not send from the production sender identity without your decision. **Update:** Resend's free tier now supports **three verified domains** (per your confirmation; the earlier "one domain" was from memory and is withdrawn). Options, all free: (a) **recommended:** staging sends from its own verified subdomain (for example `staging.<your domain>`), with a distinct sender name and a "[STAGING]" subject prefix, kept apart from production's domain; this needs a domain you already control, so don't buy one under the spending hold; (b) staging uses the production domain with a distinct sender name and "[STAGING]" prefix; (c) staging uses Supabase's built-in email, which reaches team members only, and the external-inbox rows run on production with disposable accounts after launch. |
| I11 | Separate tooling access | Tools that can reach Supabase (the CLI, the dashboard, and the Supabase connector this assistant uses, which currently sees the production project) are pointed at the staging project for staging work. I'll make no calls against production; the only production call so far was a read-only lookup of plan and project metadata on 2026-12-20. |
| I12 | Free-plan pausing | Free projects pause after about a week without activity. Resume staging from the dashboard before each test session; this doesn't affect production. |

### Verification (new staging checklist rows I-1 to I-6)

- **I-1:** load the staging site with DevTools open. Every request goes to the
  staging ref or the site itself, with none to `fhmbhxqaiqarkytpuxgt`.
- **I-2:** call the **production** function from the staging origin. 403.
- **I-3:** sign in to production with a staging account. "Invalid login".
- **I-4:** staging emails link only to the staging site.
- **I-5:** the CI guard fails on a branch that points `config.js` at staging.
- **I-6:** `select count(*) from auth.users` on staging shows only synthetic
  accounts.

---

## What has to happen before staging vs before production

### Staging prerequisites (before any staging deployment)

| # | Item | Who | Cost |
|---|---|---|---|
| S1 | Approve this commit after review | You / reviewer | — |
| S2 | Decide which plans are built **before** staging, so staging tests the final code. Recommended: plans 1 and 2 and the tier-3 quarantine script. This is security remediation inside the freeze, and needs your approval. | You | — |
| S3 | Create the second free Supabase project (I1) | You | Free |
| S4 | Staging site hosting: a public repository with Pages in a separate free GitHub organization, or local (I4) | You | Free |
| S5 | Supabase CLI and Docker on your computer, for deploys and `db dump` | You | Free |
| S6 | Create the publishable and secret keys on staging (and on production, which is harmless) | You | Free |
| S7 | Choose the staging schema source (I2) | You | — |
| S8 | Decide on staging email (I10); Resend's free tier covers a staging subdomain | You | Free |
| S9 | Test identities: invited inboxes, an iPhone, `exiftool` | You | Free |
| S10 | **Done in code.** Small hardening: pin `npm:@supabase/supabase-js@2.120.1` in `media-upload` (tested version; it currently floats on `@2`), and add `supabase/config.toml` with `verify_jwt = false` so a deploy without the flag can't break uploads | Me, after approval | — |
| S11 | **Done:** 0 failures on PostgreSQL 17.12, and a CI job. Re-run the database suite on **Postgres 17**, which live runs (the local runs used 16) | Me, after approval | — |
| S12 | Isolation controls I1–I12 in place, and I-1 to I-6 passing before any testers are invited | You, then me | — |

### Production release blockers (all must be cleared before launch)

| # | Blocker | Why |
|---|---|---|
| P1 | **Legacy API key switch on the live `config.js` before the end of 2026.** This is independent of this release, can ship first, and needs its own approval. | Time-critical: community features stop when legacy keys stop |
| P2 | Plan 1 (server-enforced signed URL expiry) built, reviewed and passing on staging | Without it, hiding or deleting can't stop a viewer's self-made long-lived link |
| P3 | Plan 2 upload quotas built and passing on staging. The janitor at least in report-only mode. | One account could fill the free plan's 1 GB |
| P4 | Plan 3: a backup taken, the restore drill passed on staging, and tier-2/tier-3 rollback rehearsed | Migration 4 and purges need a tested way back that doesn't expose photos |
| P5 | Every **Required** checklist row passes on staging, including the new rows above | Real Supabase behaviour is still assumed |
| P6 | Identify `public.rls_auto_enable()` on live (carried over) | An unknown privileged function |
| P7 | Independent review of the final commit, including the new code | Quality gate |
| P8 | Your explicit authorisation for each production step: migrations, function deploys, the merge to `main`, migration 4 | Directive |

**Not blockers** (tracked): the CSP `img-src https:` tightening;
`frame-ancestors`, which needs a host that can send headers; and scheduling
the janitor with `pg_cron`.
