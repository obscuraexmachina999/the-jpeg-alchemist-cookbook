# Database migrations

Each file here is one reviewed change to the database, applied in filename order, except that `202612220001` goes before `202612210002` on an existing project (see below).
`supabase/schema.sql` ends with exact copies of all of them, so a **new** project
only needs `schema.sql`. `tests/db/run.sh` fails if a copy goes out of date.

| File | What it does |
|---|---|
| `202612180001_pre_production_hardening.sql` | Media paths must be the member's own upload folders; suspended members can't edit or upload; shared recipes validated on the server; report throttling; size caps on synced lists; hidden parents hide replies and comments; no likes on hidden posts; no reply edits in locked threads; admins can't suspend admins; advisor clean-up. |
| `202612190001_community_hardening.sql` | From the independent (Codex) review, reconciled with the file above: banned admins lose admin powers; posting needs the **current** terms accepted; parent visibility also applies to likes and 📸; no reply edits in hidden threads; per-author posting locks; reports serialised per reporter; account deletion refused while uploaded files remain; media-reference triggers on profiles, feed posts and shared recipes. |
| `202612210001_media_read_policy.sql` | Private media, step 1: `media_visible()` and the `media: read visible files` policy (owner and admins always; others only while the file is a current avatar or banner, or belongs to a visible post or recipe). Additive: changes nothing while the bucket is public. |
| `202612210002_private_media_and_upload_gateway.sql` | Private media, step 2: makes the bucket private and removes members' direct upload and replace policies, so every upload goes through the `media-upload` Edge Function. **Apply only after the function and the new site are live.** |
| `202612220001_media_hardening.sql` | Final pre-staging round: forbids signing `media` files from the browser (only the `media-sign` Edge Function signs, for 15 minutes); `media_visible_many()` for batch checks; the private `media-quarantine` bucket; upload quotas reserved atomically by `media-upload` (30 an hour, 150 a day, 50 MB per account, 900 MB per project); report-only orphan and not-public lists for `media-janitor`. Stops without changes if Storage lacks its operation helpers. **Rollout order: after `202612210001` and before the functions, the new site and `202612210002`** (the new functions need it; the site on `main` is unaffected). `tests/db/run.sh` checks this order as well as filename order. |

## Applying to the live project

Nothing here has been run on the live project. When the branch has been reviewed:

The full order, including the Edge Function and the site, is in
`docs/STAGING-DEPLOYMENT.md`. In short:

1. Take a backup. The free plan has no dashboard backups, and database backups never include Storage files: use `tools/backup/db-backup.sh` and `tools/backup/jacb-backup.mjs media-backup` (encrypted, checksummed; see section 7 of `docs/STAGING-DEPLOYMENT.md`).
2. Run the files, in order, on a **staging** Supabase project made from the
   same `main` schema first. Then work through
   `docs/LIVE-AUTH-VERIFICATION-CHECKLIST.md`.
3. Before running them on the live project, check that every member who should
   be able to post has accepted the current terms. Members who haven't will
   see the terms bar and can't post until they accept:

   ```sql
   select username, terms_version, accepted_terms_at from public.profiles
   where terms_version is distinct from '2026-12-17' or accepted_terms_at is null;
   ```

4. Run the files on the live project in the SQL editor, one at a time, in
   this order (not filename order): `202612180001`, `202612190001`,
   `202612210001`, `202612220001`. All are safe to run twice, and the site on
   `main` keeps working. Then deploy the three functions and the new site,
   check uploads and images work, and only then run `202612210002`. Run
   before the new site is live, it breaks image display and uploads on the
   old one.

Don't rerun the whole of `schema.sql` on the live project: use the migrations.

## When the Terms version changes

`can_post()` and `accept_terms()` in `202612190001` name the terms version
(`2026-12-17`). When `version` in `legal.js` changes, add a new migration that
updates both functions to the new version, and copy it into `schema.sql`.
