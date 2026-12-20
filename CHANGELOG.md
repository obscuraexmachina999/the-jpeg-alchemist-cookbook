# Changelog

## Pre-production (branch `claude/pre-production`, not yet merged or deployed)

Includes the independent Codex remediation (phases 1 and 2), reconciled with
the earlier hardening, private media with server-side metadata removal, and
the final pre-staging hardening. Before merging, the five files in
`supabase/migrations/` and the three Edge Functions need rolling out in the
order given in `docs/STAGING-DEPLOYMENT.md` (not filename order), staging
first. Then work through `docs/LIVE-AUTH-VERIFICATION-CHECKLIST.md`.

### Final pre-staging remediation (baseline `ced3ac7`)
- **Photo links last 15 minutes, set by the server.** Browsers can no longer
  sign photo links themselves, at any role. A new `media-sign` function checks
  what the visitor may see and signs for exactly 15 minutes. The site refreshes
  links before they expire.
- **Upload quotas:** 30 photos an hour, 150 a day, 50 MB per account, and a
  900 MB ceiling for the whole project. They're checked atomically on the
  server, so parallel uploads can't get past them. Over the limit, the upload
  is refused with a clear message and nothing is stored.
- **Orphaned photos are reported, never deleted automatically.** A new
  owner-only `media-janitor` function reports them, and can move named files
  into a private `media-quarantine` bucket and back. Deleting an account also
  clears its quarantined files.
- **Encrypted backups:** `tools/backup/` makes encrypted, checksummed backups
  of the database and of photos, verifies them, and restores without
  overwriting. A production backup can never be restored into staging.
  Restore drill on PostgreSQL 17 in `tests/backup/db-drill.sh`.
- **Privacy-preserving rollback scripts** in `supabase/rollback/`: making
  photos public again is refused while any hidden or unused photo remains.
- **Staging isolation:** the functions refuse to start with missing, wildcard
  or cross-environment origins. `tools/check-config.mjs` (run in CI as
  `config-guard`) and `tools/make-staging.mjs` keep staging and production
  configuration apart. Staging must use a different origin from the live
  site (a free GitHub organization, or localhost).
- Edge Functions pin `@supabase/supabase-js` 2.120.1. `supabase/config.toml`
  keeps JWT verification off; each function checks the caller itself.
- Database tests now run on PostgreSQL 17 (as live), locally and in a new CI
  job, including the documented rollout order.
- **Prepared, not applied:** the live switch to the publishable API key, as a
  separate patch in `docs/changes/publishable-key/`.
- Docs: Resend's free tier now supports three verified domains, so staging
  can have its own sending subdomain. The remediation report (section 12),
  staging guide, checklist (new rows C13–C15, B11–B14, E1–E4, I-1 to I-9),
  plans and READMEs are updated.

### Documentation review of `e6bfd45` (docs only)
- New `docs/MEDIA-HARDENING-PLANS.md`:
  - four plans: server-enforced signed URL expiry; upload quotas and orphan
    clean-up; offline backups and a privacy-preserving rollback; complete
    staging isolation;
  - staging prerequisites listed separately from production blockers.
- Corrected:
  - the signed URL lifetime claim;
  - the API key deadline wording, now matching Supabase's current guide;
  - the backup step (the free plan has no dashboard backups);
  - the rollback, which now has tiers and doesn't make photos public by
    default.

### Private photos and server-side metadata removal
- Photos are private. The `media` bucket is no longer public; the site shows
  photos through signed links that last an hour. Links are signed in batches,
  refreshed before they expire, and forgotten when the account changes.
- Photos from a hidden post or recipe, replaced avatars and uploads never
  posted can't be fetched by visitors or other members. The owner and admins
  still see them; banned admins don't.
- Uploads go through a new Edge Function, `media-upload`. It checks the
  member's session and posting rights. It checks the real file type
  (JPEG/PNG/WebP), so SVG, text or disguised files are refused. It strips
  EXIF, GPS, XMP, IPTC, comments and text chunks without re-encoding, keeping
  colour profiles. Members can no longer write to storage directly.
- Uploads no longer set a one-year cache lifetime.
- New docs: `docs/STAGING-DEPLOYMENT.md` (rollout order and rollback) and
  `docs/LIVE-AUTH-VERIFICATION-CHECKLIST.md` (replaces
  `docs/requirements/LIVE-AUTH-TESTING.md`).
- New tests:
  - unit tests for metadata stripping and the gateway;
  - a Deno integration run of the real function;
  - 16 database `media:` checks;
  - the browser suite `media-privacy`;
  - a CI job, `upload-gateway`.

### Accounts and sync (Codex phases 1 and 2)
- Each member's drafts, favourites and gear are cached separately in the
  browser, apart from the guest's. Signing in no longer mixes in the guest's
  data or another member's.
- Sync writes only against the server version it last read, using a
  conditional update on `updated_at`. When both sides changed, it stops and
  says so instead of overwriting. New: "Download local drafts (JSON)" and
  "Use server copy" (which keeps a recovery copy first).
- An account change cancels uploads, posts, shares and syncs that are in
  flight, so nothing is written to the wrong account.
- "Sign out and clear cached account data" clears only that member's cache.
- Account deletion empties the member's storage folder (all pages, nested
  folders) before deleting the account. The database refuses deletion while
  files remain.
- Local photos only load for the drafts of the current account. Automatic
  pruning of the shared photo store is off, so one account can't delete
  another's photos.
- A Content Security Policy (scripts from this site only; connections only to
  this site and the Supabase project).
- Fixed in the patch during integration: the account scope was frozen at
  "guest" (`Object.assign` copied a getter's value), so no member's data ever
  synced. Now a live property, with a browser regression suite.
- Fixed in the patch during integration: under the new CSP, photos stored inline
  (when a browser has no IndexedDB) couldn't be read for sharing.

### Database (Codex phase 2, reconciled)
- Suspended admins lose admin powers.
- Posting, profile and link edits, and storage replacement need the current
  terms accepted. `accept_terms()` accepts only the current version.
- Hidden posts and threads also hide their likes and 📸. No reply edits in
  hidden threads.
- Per-author locks make the posting interval hold under parallel requests.
  Report throttling is serialised per reporter.
- Media-reference triggers on profiles, feed posts and shared recipes, as a
  second line behind the policies.
- Kept from the earlier hardening where the patch was looser: folder checks on
  avatars, banners and replaced files. One report throttle, 5 per 10 minutes
  (not the patch's 5 per minute).

### Security
- Media ownership enforced in the database. Avatars, banners, feed images and
  shared-recipe photos must be files in the member's own storage folder.
  Before this, a member could point them at outside servers, which would log
  visitors' IP addresses and get around moderation.
- The site only loads images from member storage paths. It no longer follows
  arbitrary `http(s)` addresses stored in profiles or posts.
- Shared recipes are validated on the server: only known fields, with correct
  types and ranges, star ratings 0–5, `http(s)` credit links, and image URLs
  that point into the author's own folder.
- Fixed a `javascript:` link injection through a recipe's "Link to original".
- Fixed attribute injection and a page crash through star ratings.
- Shared recipes are cleaned to known fields before display (one shared
  cleaner, `community-safety.js`, with the same limits as the database), so
  malformed data can't break the recipe page.
- Suspended members can no longer edit their profile or links, or replace
  stored files.
- Reports are throttled (5 per 10 minutes, 30 per day), and the same open
  report can't be filed twice.
- Size caps on synced favourites, gear and deleted-draft lists.
- Replies and comments under hidden threads and posts are hidden with them.
- Hidden posts can't be liked, and replies in locked threads can't be edited.
- Admins can't suspend other admins.
- Supabase advisor clean-up: search paths are pinned on our functions, and
  trigger functions can't be called through the API.

### Email
- Branded templates for sign-up confirmation, password reset, email change and
  invitation, plus a Resend setup checklist (`supabase/EMAIL-SETUP.md`).
- Email confirmation stays on in production. Removed earlier interim advice to
  switch it off, bulk-confirm accounts, or add testers to the Supabase team.

### Tests
- Unit (offline, `node --test`): 27 tests (Codex's 19, plus 8 that keep browser
  and database rules in step). A GitHub Actions workflow runs them on every push.
- `tests/db`: database checks on a fresh install and on the upgrade from
  `main` through the migrations, applied twice. The run also confirms both paths
  end with identical rules, and that `schema.sql` holds exact copies of the
  migrations.
- `tests/e2e`: eight browser suites at desktop and phone sizes, including
  security regressions, EXIF stripping, data export and account isolation.

## 2026-12-17 (live)
- Likes, shown as 📸, on feed posts, comments, forum threads, forum replies and
  shared recipes (#8).
- Recipe settings picked from signed dropdowns (−2 … +4), because the iPhone
  number keypad has no minus key (#8).
- Recipe form explains sharing. Copy as code is shown to admins only (#8).
- My gear tab with cameras and lenses; camera dropdowns everywhere (#7).

## 2026-12-16 (live)
- Fixed the feed loading forever by naming the author relationship (#6).
- Community connected to Supabase (#5).
- GitHub Pages serving fix (`.nojekyll`) (#4).
- Repository renamed; setup examples updated (#3).
- Terms: the app is free and donations are voluntary (#2).
- First release: recipes, guide, film boxes, accounts, feed, forum, profiles
  and legal pages (#1).
