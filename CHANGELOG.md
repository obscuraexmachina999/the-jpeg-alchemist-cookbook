# Changelog

## Pre-production (branch `claude/pre-production`, not yet merged or deployed)

Needs `supabase/pre-production-hardening.sql` run on the live project before
merging. See `docs/REMEDIATION-REPORT.md`.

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
- Shared recipes are cleaned to known fields before display, so malformed
  data can't break the recipe page.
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
- `tests/db`: 127 database checks, run on a fresh install and on the upgrade
  from `main`. The run also confirms both paths end with identical rules.
- `tests/e2e`: seven browser suites (157 checks) at desktop and phone sizes,
  including new security regressions, EXIF stripping and data export.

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
