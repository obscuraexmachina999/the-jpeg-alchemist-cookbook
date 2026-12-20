# Staging deployment guide

How to stand up a **staging** copy of JACB from `claude/pre-production`, verify
it, and later roll the same steps out to production. Nothing in this repository
has been deployed: every step below is for the owner to run, in order.

- **Staging** is a separate Supabase project plus a separate copy of the site.
  It never shares a database, keys or accounts with the live project.
- **Production** steps are listed at the end so the order is reviewed in
  advance. Don't run them until staging has passed
  `docs/LIVE-AUTH-VERIFICATION-CHECKLIST.md` and the branch has been approved.

## 0. Before anything: the API key deadline

*Checked against Supabase's guide "Migrating to publishable and secret API
keys" and "JWT Signing Keys" on 2026-12-20.*

What Supabase says:

- **Deadline.** The legacy `anon` and `service_role` keys "keep working until
  the end of 2026". Supabase gives no exact day or hour, so don't rely on 31
  December itself. Treat the live switch as due **as soon as staging confirms
  it**: on 2026-12-20 that leaves 11 days.
- **Both key sets work at the same time.** Creating the new keys (**Settings →
  API Keys → Publishable and secret API keys → Create new API keys**) is safe,
  and the legacy keys keep working alongside them. Clients can be swapped one
  at a time.
- **Turning legacy keys off is a separate step, and reversible.** You do it in
  the same page, only after checking nothing still uses them (Supabase gives
  no automatic usage check). They can be turned back on.
- **Mapping:**
  - `anon` → publishable key (`sb_publishable_…`), for the browser;
  - `service_role` → secret key (`sb_secret_…`), for Edge Functions only.
- **New keys aren't JWTs.**
  - Edge Functions can't use the platform's `verify_jwt` check with them. The
    function must be deployed with JWT verification off and check the caller
    itself. All three functions do: `verify_jwt = false` is stored in
    `supabase/config.toml`, and each checks the caller in its own code.
  - A new key must not be sent as `Authorization: Bearer` to Edge Functions.
    The bundled supabase-js (`vendor/supabase.js`, version 2.120.1) already
    leaves it out for function calls, and sends it only as `apikey`.
- **Moving JWT signing keys off the legacy JWT secret is a separate, optional
  migration.** It isn't needed to meet the deadline. Don't combine it with this
  rollout.

What it means here:

- The live site's `config.js` still holds the legacy `anon` JWT.
- If the switch is missed, sign-in, the feed, the forum and sync stop working.
  The offline recipe browser keeps working.
- Nothing else in this repository holds a key: no CI secrets, no app builds,
  no webhooks. Before turning the legacy keys off, also check the live
  dashboard for Database Webhooks or `pg_net` jobs. I haven't inspected those;
  they'd need the secret key on the `apikey` header. The
  Edge Functions aren't deployed yet, and they read the new keys first
  (`SUPABASE_PUBLISHABLE_KEYS` / `SUPABASE_SECRET_KEYS`, under the name
  `default`).

Steps:

1. In the live project, create the new keys (above). This changes nothing for
   current visitors.
2. On **staging**, put the staging publishable key in `config.js` and run
   checklist rows A1, A4, B1, C1 and D3.
3. Once those pass, the live fix is a one-line `config.js` change on `main`.
   It is prepared, not applied, in `docs/changes/publishable-key/` (a patch
   for `main` plus its own README). It's independent of the rest of this
   release and needs its own approval. Release it before the end of 2026, even
   if the media rollout is still in review.
4. Later, after a few days of normal traffic and the webhook check above, turn
   off the legacy keys in the live project.

Never put a secret key (`sb_secret_…` or `service_role`) in `config.js`, the
repository, an issue or a chat.

## 1. What you need

- A second Supabase project for staging. The free plan allows two active
  projects and the organization has one, so this costs nothing.
- The [Supabase CLI](https://supabase.com/docs/guides/cli), signed in
  (`supabase login`), to deploy the Edge Functions. Database backups
  (`supabase db dump`) also need Docker running.
- Node 20 or later, to build the staging site and run the backup tools.
- A place to serve the staging site, **on a different origin from the live
  site**. Every repository under `obscuraexmachina999.github.io` shares the live
  site's origin, and with it the browser's saved sessions and data and the
  functions' allowed origins. So a second repository in the *same* account
  is not isolated, and the tools refuse it. Pick one:
  - **A free GitHub organization** (for example `jacb-staging`, giving
    `https://jacb-staging.github.io/`), with a public repository and Pages
    turned on. Free. You need this for real-phone testing.
  - **Your computer:** `python3 -m http.server 8000` in the built staging
    folder, then open `http://localhost:8000/`. This is fine for desktop
    checks; email links will point to `localhost`.
- Email for staging (row I10 in `docs/MEDIA-HARDENING-PLANS.md`). Resend's free
  tier now allows **three verified domains**, so staging can send from its own
  verified subdomain (for example `staging.<your domain>`) at no cost, kept
  apart from the production sender. That needs a domain you already control:
  don't buy one under the spending hold. Without one, use the options in I10.
  Templates and subjects are in `supabase/EMAIL-SETUP.md`.
- Two test inboxes outside the Supabase team, and an iPhone.

## 2. Create the staging database

In the staging project's **SQL Editor**:

1. Rebuild what production has today: paste and run `supabase/schema.sql` from
   **`main`** (`git show origin/main:supabase/schema.sql`). This gives staging
   the live schema, so the migrations are tested the way production will get
   them.
2. Run these migrations, **one at a time, in this order**. Each is safe to run
   twice:
   1. `supabase/migrations/202612180001_pre_production_hardening.sql`
   2. `supabase/migrations/202612190001_community_hardening.sql`
   3. `supabase/migrations/202612210001_media_read_policy.sql`
   4. `supabase/migrations/202612220001_media_hardening.sql`. This goes
      **before** `202612210002`, although its name sorts later: the new
      functions need it, and it changes nothing for the site on `main`
      (public URLs, no signing; the bucket is still public). It:
      - forbids signing `media` files from the browser, so every link comes
        from `media-sign` and lasts 15 minutes;
      - adds upload quotas, checked atomically on the server: 30 uploads an
        hour, 150 a day, 50 MB per account, and a 900 MB project ceiling (the
        free plan has 1 GB);
      - adds the private `media-quarantine` bucket and the orphan reports used
        by `media-janitor`.

      It stops with an error, changing nothing, if the project's Storage
      lacks the `storage.allow_any_operation` helper. If that happens, stop
      and report it: don't edit the migration.

   **Not yet:** `202612210002_private_media_and_upload_gateway.sql` (step 6).
3. Check:
   - **Storage → media** is still **public** at this point.
   - **Database → Policies** shows `media: read visible files` on
     `storage.objects`.
   - **Storage → media-quarantine** exists and is **private**.

Staging never gets a copy of production data. The backup tools refuse to
restore a production backup anywhere but production (section 7).

(A brand-new project can instead run this branch's `schema.sql` once, which
already includes every migration. Use that only for throwaway projects.
Staging should follow the production path above.)

## 3. Configure Auth on staging

- **Authentication → URL Configuration:** set Site URL to the staging site's
  address, and add the same address under Redirect URLs. Never add the live
  site's address here.
- **Authentication → Providers → Email:** turn **Confirm email** on and
  **Secure email change** on.
- **Authentication → SMTP:** connect the staging sender (section 1), and paste
  the four templates from `supabase/email-templates/` with the subjects in
  `supabase/EMAIL-SETUP.md`. Prefix the subjects with `[STAGING]`.
- **Authentication → Passwords:** turn on leaked-password protection if the
  plan allows.

## 4. Deploy the Edge Functions to staging

There are three functions:

| Function | Who calls it | What it does |
|---|---|---|
| `media-upload` | Signed-in members, from the site | Removes photo metadata on the server, enforces upload quotas, stores the file. |
| `media-sign` | Everyone, from the site | Returns 15-minute signed links for the files the caller may see. The only way to sign `media` files. |
| `media-janitor` | Only you, with the secret key, from a terminal | Reports orphaned files; moves files you name into the private `media-quarantine` bucket and back. Never deletes. |

From a checkout of `claude/pre-production`:

```bash
supabase link --project-ref <staging-project-ref>
supabase secrets set ALLOWED_ORIGINS=https://<staging-site-origin>
supabase functions deploy media-upload
supabase functions deploy media-sign
supabase functions deploy media-janitor
```

- **No `--no-verify-jwt` flag needed.** `supabase/config.toml` stores
  `verify_jwt = false` for all three, so every deploy keeps it. Each function
  checks the caller itself: a Supabase Auth session (`media-upload`), the
  database's visibility rule run with the caller's own credentials
  (`media-sign`), or the secret key (`media-janitor`).
- **Origin, not URL.** `ALLOWED_ORIGINS` is the scheme and host only, with no
  path: for example `https://jacb-staging.github.io`, or
  `http://localhost:8000`. The functions **refuse to start** if it is missing,
  has a wildcard, or crosses environments (staging listing the live origin, or
  the live project listing anything else).
- **Keys.** `SUPABASE_URL` and the keys are provided to the functions
  automatically. Don't set them by hand.
- **Dependency.** The functions use `@supabase/supabase-js` pinned to 2.120.1,
  the same version the site bundles.

Smoke test:

```bash
F=https://<staging-ref>.supabase.co/functions/v1
O="Origin: https://<staging-site-origin>"
curl -i -X OPTIONS $F/media-upload -H "$O"
# expect 204 with Access-Control-Allow-Origin: https://<staging-site-origin>
curl -i -X POST $F/media-upload -H "$O" -H "X-JACB-Folder: feed" --data-binary @tests/fixtures/meta.jpg
# expect 401 {"error":"Please sign in first."}
curl -i -X POST $F/media-sign -H "$O" -H "Content-Type: application/json" -d '{"paths":[]}'
# expect 200 {"expiresIn":900,"urls":[],"denied":[]}
curl -i -X POST $F/media-sign -H "Origin: https://example.org" -d '{"paths":[]}'
# expect 403
curl -i -X POST $F/media-janitor -d '{}'
# expect 401 (no secret key)
```

## 5. Build the staging site

Don't edit files by hand. From the branch checkout:

```bash
node tools/make-staging.mjs \
  --url https://<staging-ref>.supabase.co \
  --key <staging publishable key> \
  --site https://<staging-site-origin>/<path>/ \
  --out ../jacb-staging-site
```

It copies only the files the site serves (no `supabase/`, `docs/` or `tests/`)
into a new folder, writes a staging `config.js`, points the Content Security
Policy at the staging project, and adds a `noindex` tag and a `[STAGING]`
title. It refuses the live project, the live site's origin, secret keys, and a
key from another project. It finishes by running the staging check, which you
can rerun at any time:

```bash
node tools/check-config.mjs --expect staging --dir ../jacb-staging-site
```

Publish that folder (push it to the staging repository, or serve it locally).
The checkout itself is unchanged and still passes
`node tools/check-config.mjs --expect production`, which CI runs on every push
(`config-guard`).

Open the staging site with DevTools open. Check:
- No Content Security Policy errors in the console.
- Feed images load from `…/storage/v1/object/sign/media/…` URLs, not from
  `…/object/public/…`.

## 6. Make media private and gateway-only (staging)

Only once steps 4 and 5 are live, run
`supabase/migrations/202612210002_private_media_and_upload_gateway.sql`
(private bucket, uploads only through `media-upload`).

Then check:
- **Storage → media** and **Storage → media-quarantine** show **private**.
- An avatar upload and a feed post with photos still work.
- Opening an old `…/object/public/media/…` URL no longer returns the image.

## 7. Backups, restore drill and the janitor (staging first)

Everything here runs on your computer. Plain-text data never touches the
disk outside a private temporary folder, and nothing is uploaded anywhere.
Keep backups for at most 30 days (the Privacy Policy says "typically up to 30
days").

Set the passphrase and key without saving them in shell history:

```bash
read -rs JACB_BACKUP_PASSPHRASE; export JACB_BACKUP_PASSPHRASE   # 12+ characters; store it in your password manager
read -rs SUPABASE_SECRET_KEY; export SUPABASE_SECRET_KEY         # the project's secret key (sb_secret_…)
```

**Database** (needs Docker for `supabase db dump`):

```bash
tools/backup/db-backup.sh ~/jacb-backups/db-$(date +%F) <ref> --linked
```

It writes `roles.sql.enc`, `schema.sql.enc`, `data.sql.enc`, `SHA256SUMS` and
`SUMMARY.txt`. To restore (staging, or production only after a decision):

```bash
tools/backup/db-restore.sh ~/jacb-backups/db-2026-12-20 <target ref|local> "<database URL>"
```

It checks the checksums first and refuses a production backup going anywhere
else. Restoring into production also needs
`JACB_ALLOW_PRODUCTION_RESTORE=restore-production-db`.

**Media** (database backups never include Storage files):

```bash
node tools/backup/jacb-backup.mjs media-backup --url https://<ref>.supabase.co --out ~/jacb-backups/media-$(date +%F)
node tools/backup/jacb-backup.mjs verify --in ~/jacb-backups/media-2026-12-20 --url https://<ref>.supabase.co
node tools/backup/jacb-backup.mjs media-restore --in ~/jacb-backups/media-2026-12-20 --url https://<ref>.supabase.co --confirm-project <ref>
node tools/backup/jacb-backup.mjs prune --dir ~/jacb-backups --days 30          # lists; add --yes to delete
```

Each file is encrypted (AES-256-GCM, key from the passphrase with scrypt), as
is the list of file names. `verify` checks every checksum, decrypts every file
and, with `--url`, compares against the live bucket. A restore never
overwrites an existing file, and has the same production guard
(`JACB_ALLOW_PRODUCTION_RESTORE=restore-production-media`).

**Restore drill on staging (checklist E1):** upload a few photos, take both
backups, delete a test file, restore, and check the file is back and nothing
else changed.

**Orphaned media (report-only):**

```bash
curl -s -X POST https://<ref>.supabase.co/functions/v1/media-janitor \
  -H "apikey: $SUPABASE_SECRET_KEY" -H "Content-Type: application/json" -d '{"mode":"report"}'
```

It lists files more than 24 hours old that no profile, post or recipe
references. Nothing moves unless you send `{"mode":"quarantine","reason":"orphan","paths":[…]}`
with the exact paths, each re-checked first; `{"mode":"restore","paths":[…]}`
moves them back. There is no delete mode. Deleting from `media-quarantine` is a
manual step in the dashboard, after a backup, on your decision.

## 8. Verify

Work through `docs/LIVE-AUTH-VERIFICATION-CHECKLIST.md` on staging and record
each result. Every row marked **Required** must pass.

Also run the automated suites from the branch (none of them touch Supabase):

```bash
node --test tests/*.test.js          # unit, incl. metadata stripping, config guard, backup tools
bash tests/functions/run.sh          # the three functions under Deno (needs Deno 2)
bash tests/db/run.sh                 # database rules (needs local PostgreSQL 17)
bash tests/backup/db-drill.sh        # encrypted dump, restore and compare (PostgreSQL 17)
bash tests/e2e/run.sh                # browser suites (needs Playwright)
```

## 9. Production rollout (after approval only)

The same order as staging. Production has members, so take care with each step:

1. **Backup.** The live project is on the **free plan, which has no dashboard
   backups**, and database backups never include Storage files. Take both
   backups from section 7 and run `verify` on the media backup. Keep them
   offline and encrypted.
2. **Terms check:** run the query in `supabase/migrations/README.md`. Members
   without the current terms can't post until they accept them.
3. **Migrations 1, 2, 3 and 5** on live, one at a time, in this order:
   `…180001`, `…190001`, `…210001`, `…220001`. The site keeps working
   exactly as before: the bucket is still public and the old site never signs.
4. **Deploy the functions** to live:

   ```bash
   supabase link --project-ref fhmbhxqaiqarkytpuxgt
   supabase secrets set ALLOWED_ORIGINS=https://obscuraexmachina999.github.io
   supabase functions deploy media-upload
   supabase functions deploy media-sign
   supabase functions deploy media-janitor
   ```

   Then run the smoke test from step 4 against the live URL and origin.
5. **Merge `claude/pre-production` into `main`.** CI's `config-guard` must be
   green. GitHub Pages publishes the new site. Hard-refresh, then check:
   - feed images load through signed URLs;
   - a test upload works through the gateway.
6. **Migration 4** (`…210002`) on live. Re-run the "media" and "upload" rows
   of the checklist on live with a disposable account.
7. **Watch** for 24 hours: Edge Function logs (Edge Functions → each function
   → Logs) and Storage errors.

## Rolling back

> **Read first.** The rollback is tiered and privacy-preserving (plan 3 in
> `docs/MEDIA-HARDENING-PLANS.md`). **The default is tier 2**: revert the site
> and keep the bucket private. Photos are unavailable but never exposed, and no
> SQL is needed. Tier 3 makes media public again and needs your explicit
> decision.

- **Tier 1, a function misbehaves:** redeploy the previous version of that
  function. The site and database stay as they are.
- **Tier 2, the default:** revert the merge commit on `main`. The old site
  can't show photos from the private bucket, and since migration 5 it can't
  sign them either. Photos are unavailable; nothing is exposed.
- **Tier 3, only on your decision:** the scripts in `supabase/rollback/`
  (rehearse on staging first, checklist E2–E4):
  1. `media-janitor` `report-not-public`, then `quarantine` with
     `"reason": "not-public"` for the listed paths;
  2. `tier3-make-media-public.sql`, which **refuses** while any file a
     visitor couldn't see is still in the bucket;
  3. only if uploads must work on the old site, and as a separate decision,
     `tier3-optional-direct-uploads.sql`. This reopens browser-only
     metadata removal.

  To roll forward again, run `tier3-reprivatise.sql`, then `media-janitor`
  `restore` for the quarantined paths.
- **Migration 5:** harmless to leave in place under tiers 1–3. The old site
  never signs and doesn't use the quota table or functions.
- **Migration 3:** harmless to leave in place. To remove it, drop the policy
  `media: read visible files` and recreate `media: list own files` from the
  base schema.
- **Edge Functions:** `supabase functions delete <name>`. Only do this after
  a tier-3 rollback, or uploads and photos stop working.
- **Migrations 1–2** have no automatic rollback. Restore from the backup taken
  in step 1 if needed.
