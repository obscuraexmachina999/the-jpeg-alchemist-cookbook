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

Supabase's legacy `anon` and `service_role` keys **stop working at the end of
2026** ([Supabase docs](https://supabase.com/docs/guides/getting-started/migrating-to-new-api-keys)).
The live site's `config.js` uses the legacy `anon` key. To avoid an outage:

1. In the live project, go to **Settings → API Keys → Publishable and secret
   API keys** and create the new keys if they don't exist yet. This is safe:
   the legacy keys keep working alongside them.
2. On **staging**, put the publishable key (`sb_publishable_…`) in `config.js`
   and run the whole checklist. The bundled supabase-js has to work with the
   new key format, and that hasn't been tested yet.
3. Once it passes, change `config.js` on `main` to the publishable key before
   31 December 2026. The upload gateway already prefers the new keys
   (`supabase/functions/media-upload/index.ts`).

Never put a secret key (`sb_secret_…` or `service_role`) in `config.js`, the
repository, an issue or a chat.

## 1. What you need

- A second Supabase project for staging (the free plan allows two).
- The [Supabase CLI](https://supabase.com/docs/guides/cli), signed in
  (`supabase login`), to deploy the Edge Function.
- A place to serve the staging site over HTTPS. Pick one:
  - **A second GitHub repository** (for example `jacb-staging`) with Pages
    turned on. Push this branch's files to it. You need this for real-phone
    testing.
  - **Your computer:** `python3 -m http.server 8000` in a checkout of the
    branch, then open `http://localhost:8000/`. This is fine for desktop
    checks; email links will point to `localhost`.
- Resend (or another SMTP provider) for real email, following
  `supabase/EMAIL-SETUP.md`. A staging sending domain or subdomain is fine.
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

   **Not yet:** `202612210002_private_media_and_upload_gateway.sql` (step 6).
3. Check:
   - **Storage → media** is still **public** at this point.
   - **Database → Policies** shows `media: read visible files` on
     `storage.objects`.

(A brand-new project can instead run this branch's `schema.sql` once, which
already includes every migration. Use that only for throwaway projects.
Staging should follow the production path above.)

## 3. Configure Auth on staging

- **Authentication → URL Configuration:** set Site URL to the staging site's
  address, and add the same address under Redirect URLs.
- **Authentication → Providers → Email:** turn **Confirm email** on and
  **Secure email change** on.
- **Authentication → SMTP:** connect Resend, and paste the four templates from
  `supabase/email-templates/` with the subjects in `supabase/EMAIL-SETUP.md`.
- **Authentication → Passwords:** turn on leaked-password protection if the
  plan allows.

## 4. Deploy the upload gateway (Edge Function) to staging

From a checkout of `claude/pre-production`:

```bash
supabase link --project-ref <staging-project-ref>
supabase secrets set ALLOWED_ORIGINS=https://<staging-site-origin>
supabase functions deploy media-upload --no-verify-jwt
```

- **Origin, not URL.** `ALLOWED_ORIGINS` is the scheme and host only, with no
  path. For example `https://yourname.github.io`, or `http://localhost:8000`
  for a local copy.
- **Why `--no-verify-jwt`.** The function checks the member's session itself,
  with Supabase Auth (`auth.getUser`). The platform's own JWT check doesn't
  understand the new API keys.
- **Keys.** `SUPABASE_URL` and the keys are provided to the function
  automatically. Don't set them by hand.

Smoke test:

```bash
curl -i -X OPTIONS https://<staging-ref>.supabase.co/functions/v1/media-upload \
  -H "Origin: https://<staging-site-origin>"
# expect 204 with Access-Control-Allow-Origin: https://<staging-site-origin>
curl -i -X POST https://<staging-ref>.supabase.co/functions/v1/media-upload \
  -H "Origin: https://<staging-site-origin>" -H "X-JACB-Folder: feed" --data-binary @tests/fixtures/meta.jpg
# expect 401 {"error":"Please sign in first."}
```

## 5. Point the staging site at the staging project

Make these changes in the **staging copy only**, never on `main`:

- In `config.js`:
  - `supabaseUrl` is the staging project URL.
  - `supabaseAnonKey` is the staging **publishable** key. If the new key
    misbehaves, use the anon key and record that.
  - `siteUrl` is the staging site address.
- In `index.html`: in the Content Security Policy, change the
  `https://fhmbhxqaiqarkytpuxgt.supabase.co` in `connect-src` to the staging
  project URL.

Open the staging site with DevTools open. Check:
- No Content Security Policy errors in the console.
- Feed images load from `…/storage/v1/object/sign/media/…` URLs, not from
  `…/object/public/…`.

## 6. Make media private and gateway-only (staging)

Only once steps 4 and 5 are live, run
`supabase/migrations/202612210002_private_media_and_upload_gateway.sql`.

Then check:
- **Storage → media** shows **private**.
- An avatar upload and a feed post with photos still work (they now go
  through the gateway).
- Opening an old `…/object/public/media/…` URL no longer returns the image.

## 7. Verify

Work through `docs/LIVE-AUTH-VERIFICATION-CHECKLIST.md` on staging and record
each result. Every row marked **Required** must pass.

Also run the automated suites from the branch (none of them touch Supabase):

```bash
node --test tests/*.test.js          # unit, incl. metadata stripping
bash tests/functions/run.sh          # gateway under Deno (needs Deno 2)
bash tests/db/run.sh                 # database rules (needs local Postgres)
bash tests/e2e/run.sh                # browser suites (needs Playwright)
```

## 8. Production rollout (after approval only)

The same order as staging. Production has members, so take care with each step:

1. **Backup:** Database → Backups (or `pg_dump`), plus a list of Storage files.
2. **Terms check:** run the query in `supabase/migrations/README.md`. Members
   without the current terms can't post until they accept them.
3. **Migrations 1–3** on live, one at a time (`…180001`, `…190001`, `…210001`).
   The site keeps working exactly as before: the bucket is still public.
4. **Deploy the gateway** to live:

   ```bash
   supabase link --project-ref fhmbhxqaiqarkytpuxgt
   supabase secrets set ALLOWED_ORIGINS=https://obscuraexmachina999.github.io
   supabase functions deploy media-upload --no-verify-jwt
   ```

   Then run the curl smoke test from step 4 against the live URL.
5. **Merge `claude/pre-production` into `main`.** GitHub Pages publishes the
   new site. Hard-refresh, then check:
   - feed images load through signed URLs;
   - a test upload works through the gateway.
6. **Migration 4** (`…210002`) on live. Re-run the "media" and "upload" rows
   of the checklist on live with a disposable account.
7. **Watch** for 24 hours: Edge Function logs (Edge Functions → media-upload →
   Logs) and Storage errors.

## Rolling back

- **Site:** revert the merge commit on `main` (or re-deploy the previous
  commit). If migration 4 has been applied, also run the SQL below. The old
  site needs a public bucket and direct uploads.
- **Migration 4** (makes the bucket public and allows direct uploads again,
  with the same rules as before):

  ```sql
  begin;
  update storage.buckets set public = true where id = 'media';
  drop policy if exists "media: upload to own folder" on storage.objects;
  create policy "media: upload to own folder" on storage.objects for insert to authenticated
    with check (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text
                and (storage.foldername(name))[2] in ('avatar', 'banner', 'feed', 'recipes')
                and public.can_post());
  drop policy if exists "media: replace own files" on storage.objects;
  create policy "media: replace own files" on storage.objects for update to authenticated
    using (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text and public.can_post())
    with check (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text
                and (storage.foldername(name))[2] in ('avatar', 'banner', 'feed', 'recipes') and public.can_post());
  commit;
  ```

- **Migration 3:** harmless to leave in place. To remove it, drop the policy
  `media: read visible files` and recreate `media: list own files` from the
  base schema.
- **Edge Function:** `supabase functions delete media-upload`. Only do this
  after rolling back migration 4, or uploads stop working.
- **Migrations 1–2** have no automatic rollback. Restore from the backup taken
  in step 1 if needed.
