# Requirement: private media delivery

**Status:** built and verified locally (December 2026); **not yet deployed or
tested on Supabase**. Staging steps: `docs/STAGING-DEPLOYMENT.md`. Live checks:
section C of `docs/LIVE-AUTH-VERIFICATION-CHECKLIST.md`.

What was built:
- `supabase/migrations/202612210001_media_read_policy.sql` adds
  `public.media_visible()` and the `media: read visible files` policy.
- `supabase/migrations/202612210002_private_media_and_upload_gateway.sql`
  makes the bucket private.
- The site (`community.js`) uses signed URLs, signed in batches of 100 with a
  1-hour expiry. URLs are refreshed 10 minutes before they expire and dropped
  when the account changes. `getPublicUrl` and the one-year `cacheControl` are
  gone.
- The demo backend mirrors the same rule.

Tests: 16 `media:` database checks in `tests/db`, plus the browser suite
`tests/e2e/media-privacy.js`.

Differences from the plan below:
- A banned member's current avatar, banner and unhidden posts stay visible,
  because banning doesn't hide content.
- Signed URLs already issued stay valid until they expire. Since migration
  `202612220001_media_hardening.sql`, only the `media-sign` Edge Function can
  sign `media` files, always for 15 minutes; the browser can't sign them
  directly at any role (plan 1 in `docs/MEDIA-HARDENING-PLANS.md`). At
  `e6bfd45` any viewer could sign a visible file for any lifetime. The fix
  counts as done only once checklist rows C13 and C14 pass on staging.
- `img-src https:` in the CSP isn't tightened yet.

The original requirement follows.

## Why it's still open

Member uploads (avatars, banners, feed photos, shared-recipe photos) live in
the Supabase Storage bucket `media`, which is **public**. Public downloads skip
Storage's row-level security entirely. So:

- An image from a post that a moderator hides stays viewable by anyone who
  already has its URL.
- Uploaded images can be fetched directly from Storage by anyone who learns
  the path. Paths are random UUIDs, which makes guessing unlikely but doesn't
  make the images private.
- Deleting an account removes the files (the app empties the member's folder
  before the account RPC runs). Until then the files are public, and CDN copies
  may linger for the cache lifetime (`cacheControl: 31536000`).

What this branch *does* already guarantee: the database only stores canonical
paths (`<uid>/<avatar|banner|feed|recipes>/<file>.<jpg|jpeg|png|webp>`) inside
the author's own folder, and the site only turns those paths into URLs. No
third-party image URLs are stored or loaded. Both checks run in the database
(policies plus the `validate_media_refs` triggers) and in the site
(`CommunitySafety.mediaPath`).

## What has to be built

1. **Private bucket.** Set `media` to `public = false` in a migration, run on
   staging first.
2. **Read policy on `storage.objects`** that follows the parent's visibility:
   - avatars and banners: anyone, unless the profile is banned (owner and admins always);
   - feed images: anyone while the post is visible; owner and admins otherwise;
   - shared-recipe photos: the same, against `shared_recipes.is_hidden`.

   Visitors need the `anon` role for public content.
3. **Signed URLs in the site.** Replace `getPublicUrl` in `Community.mediaUrl`
   with batched `createSignedUrls` calls (one per page of results). Cache the
   URLs per signed-in account and refresh them before they expire. Clear the
   cache when the account changes (`Community.onIdentityChange`).
4. **Expiry and caching.** Use short expiries (for example 1 hour), and stop
   setting a one-year `cacheControl` on uploads.
5. **Existing data.** No data migration is needed: rows already store paths,
   not URLs. Check that no legacy row stores a full URL:
   `select id from feed_posts where exists (select 1 from unnest(images) i where i like 'http%');`
   and the same for `profiles.avatar_path`, `banner_path` and `shared_recipes.photos`.
6. **Demo backend.** Add `createSignedUrls` so the browser tests keep working.
7. **CSP.** `img-src` already allows `https:`. Tighten it to the project origin
   once local draft previews no longer need wider access.

## Acceptance tests (staging)

| # | Check | Expected |
|---|---|---|
| 1 | Open a public feed post's image URL in a private window after the post is hidden | 400/403 once the signed URL expires; a new signed URL can't be made by a visitor |
| 2 | Visitor requests a signed URL for another member's hidden post image | Refused |
| 3 | Admin views a hidden post | Images load |
| 4 | Owner views their own hidden post | Images load |
| 5 | Delete an account, then request any of its old paths | 404 |
| 6 | Feed with 20 posts | One batched signing request, not one per image |
| 7 | Leave a page open past the expiry | Images refresh without a reload |
| 8 | Switch account in the same tab | No signed URL from the previous account is reused |

Add database checks for the new storage read policy to `tests/db`, and browser
checks for the demo backend to `tests/e2e`.
