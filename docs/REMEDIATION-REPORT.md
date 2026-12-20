# JACB pre-production remediation report

- **Branch:** `claude/pre-production`, based on `main` at `c6626cb` (the live site).
- **Status:** ready for independent review. Not merged, not deployed. The
  production database was not changed. The only contact with it was one
  read-only run of Supabase's security advisor.

## 1. Repository consolidation

| Item | Result |
|---|---|
| Branches reviewed | `main` (live) and `claude/awesome-feynman-py58d4`. The working branch was one commit ahead (`f90147f`, email templates and Resend guide). Everything else on it was already merged through #1–#8. No other branches or open pull requests. |
| Email templates and Resend guide | Kept (`f90147f`) and corrected (`bf1a3b5`). |
| Codex remediation patch | **Not supplied yet, so not incorporated.** Once supplied, apply it on this branch and rerun both test suites. |
| Conflicts | None. All work is linear on top of `main`, and no existing feature was removed. |

## 2. Commits on this branch

| Commit | Change |
|---|---|
| `f90147f` | Branded auth email templates and the Resend setup checklist |
| `bf1a3b5` | Email guide: confirmation stays on; removed the bulk-confirm SQL and the advice to add testers to the Supabase team |
| `598ad5c` | Database hardening (`supabase/pre-production-hardening.sql`, appended to `schema.sql`) and database tests |
| `d1c5ff6` | Client-side fixes and the browser test suites |
| `6c80875` | Supabase security advisor clean-up and more database tests |
| branch head | This report and `CHANGELOG.md` |

## 3. Findings and fixes

Severity reflects the impact on a small public community site.

| # | Finding | Severity | Fix | Verified by |
|---|---|---|---|---|
| 1 | A member could set their avatar or banner, or a feed post's images, to any URL. Every visitor's browser would then load it from an outside server (IP logging, unmoderated images). `mediaUrl()` also passed `http(s)` values straight through. | High | The database requires paths inside the member's own folder (`<user id>/<avatar\|banner\|feed\|recipes>/<file>`). The client ignores anything else. | DB checks: external URL, another member's file, path traversal, wrong folder. Browser: planted outside images trigger 0 outside requests. |
| 2 | A shared recipe's "Link to original" was rendered with only HTML escaping, so a `javascript:` URL ran script in the browser of whoever tapped it. | High | The server only accepts `http(s)` links. The client only renders `http(s)` links, for shared recipes and drafts alike. | DB check, plus a browser check that no `javascript:` link is rendered. |
| 3 | Star ratings were written unescaped into `aria-label`, allowing attribute injection (e.g. `onmouseover`). Negative values crashed the recipe page. | High | The client clamps ratings to whole numbers 0–5. The server only accepts `[label, 0–5]` pairs. | Browser checks on shared recipes and on drafts. The same suite run against `main` crashes with `RangeError`. |
| 4 | Shared recipes had no server-side validation beyond "JSON object under 100 KB". | Medium | `valid_recipe()` constraint: known fields only, types, numeric ranges, list sizes, the rating format, credit link scheme, and image URLs inside the author's folder. All 110 built-in recipes pass. The client also cleans shared recipes before display. | 11 DB checks, plus the hostile-recipe browser test. |
| 5 | Suspended members could still edit their profile (bio, username, avatar), edit links, and replace files in storage. | Medium | `can_post()` added to the profile and link update rules and to the storage update rule. | DB checks. |
| 6 | Replies under a hidden thread, and comments under a hidden post, stayed readable through the API. | Medium | The read rules now require the parent to be visible to the reader. | DB checks. |
| 7 | Reports had no throttling or duplicate check. | Low–Med | 5 per 10 minutes, 30 per day, one open report per member per item. | DB checks. |
| 8 | Synced favourites, gear and deleted-draft lists had no size limit. | Low | Size caps added. | DB check. |
| 9 | Hidden posts could still be liked. Replies in locked threads could still be edited. | Low | Rules tightened. | DB checks. |
| 10 | An admin could suspend another admin. | Low | `moderate()` refuses. | DB check. |
| 11 | Supabase advisor: mutable search paths on 4 functions; trigger functions callable through the API. | Low | Search paths pinned. EXECUTE revoked on trigger functions, which still fire. | DB checks, and a query confirming every project function pins its search path. |

### Reviewed with no change needed
- **Account isolation:** synced data, posts, replies, threads, likes and files of other members can't be read (where private), changed or deleted. Covered by DB checks.
- **Admin privileges:** `is_admin`, `is_banned` and consent columns can't be set by members (no column grant). Moderation is only through `moderate()`, which checks `is_admin()`. Admins can't suspend themselves.
- **Rendering of user text:** posts, comments, bios and forum messages are escaped before links and @mentions are added. No issue found.
- **Upload restrictions:** the bucket allows 5 MB, JPEG, PNG and WebP. Members write only to their own folder (now also only to the four known subfolders), and only while not suspended.
- **Metadata stripping:** the app re-encodes every photo through a canvas before upload, which removes EXIF data including GPS. Verified with a test photo carrying camera and GPS EXIF.
- **Account deletion and data export:** deletion removes the profile, links, sync data, shared recipes, posts, comments, likes and 📸, and keeps forum threads as "Deleted account". The export holds every section and no other member's IDs or email addresses. Covered by the browser suite (demo backend) and DB checks.

## 4. Test results (run on this branch, 2026-12-20)

| Suite | Command | Result |
|---|---|---|
| Database, fresh install | `bash tests/db/run.sh` | 127/127 passed |
| Database, upgrade from `main` + hardening (run twice) | same | 127/127 passed. Fresh and upgrade have identical policies, functions and constraints. |
| Database, new checks against `main` without hardening | manual | 29 of the new checks fail, as expected. This confirms they detect the original issues. |
| Browser (desktop 1280×900 and phone 390×844 / 375×760) | `bash tests/e2e/run.sh` | community 52, gear 38, camera pickers 6, signed settings 7, likes 13, admin tools 13, security 28: **157/157 passed** |
| Browser security suite against `main` | manual | Fails: the recipe page crashes on a planted rating, and the hostile recipe can't open. |

Known flake: the community browser suite timed out once on a slow run and passed on rerun.

## 5. Needs live configuration or manual verification

These can't be done or proven from the repository. The database steps change
production, so they are left for the owner after review.

1. **Run `supabase/pre-production-hardening.sql`** in the Supabase SQL editor before merging this branch. It's safe to run twice. Afterwards, check that an avatar upload, a feed post, sharing a recipe, a report and a 📸 still work on the live site.
2. **Existing rows aren't rechecked.** The new constraints are `NOT VALID`. A member whose current avatar or banner path doesn't pass the new rule can't save profile changes until they replace or remove that image. Avatars uploaded through the app already pass. To list anything that wouldn't pass today, run `select id from shared_recipes where not valid_recipe(recipe, author_id);` (read-only).
3. **Custom SMTP (Resend)** is required before public registration. Without it, Supabase only emails members of the project team, so anyone else's sign-up can't be confirmed. Follow `supabase/EMAIL-SETUP.md` once the domain exists, then test sign-up, reset, email change and invitation with a non-team address.
4. **Leaked-password protection** is off (Authentication → Passwords). Turn it on if the plan allows.
5. **Unknown function `public.rls_auto_enable()`** exists in the live database but not in this repository. It's `SECURITY DEFINER` and callable through the API. Find out where it came from (it may be Supabase-provided) before deciding whether to revoke access to it.
6. **One account is stuck unconfirmed.** @Blueyedmama5 signed up on 2026-12-17 while email couldn't be delivered. Leave it until SMTP works; they can then sign up again to get a new link.

## 6. Remaining risks and decisions

- **Public media bucket.** All member images are public by design. Hidden posts' images stay reachable by direct URL until deleted, and account deletion removes files from the browser before deleting the account, so a dropped connection can leave files behind. Signed URLs would close this, but they need a private bucket, URL refreshes and a migration of existing paths. That's a product decision, not a quick fix.
- **Uploads that bypass the app.** EXIF stripping happens in the browser, so anyone calling the storage API directly can upload a photo with GPS data intact. A server-side fix needs an Edge Function or storage hook to re-encode uploads.
- **`citext` extension in the public schema** (advisor warning). Moving it is disruptive, and the risk is low. Left as is.
- **Demo mode doesn't apply the server rules.** The browser tests prove the client handles bad data. The rules themselves are proven by the database suite against a Supabase-like stub, not against Supabase.

## 7. Verified vs. assumed

**Verified here:** every database rule above, on local Postgres 16 with a Supabase stub (fresh and upgrade paths); every client behaviour above, in Chromium at desktop and phone sizes; that the new tests fail against `main`; the live project's advisor output.

**Assumed, not tested:**
- That live Supabase behaves the same as the stub for `auth.uid()`, roles and storage policies.
- That the branded templates work with the live sign-in flow. They use the same `{{ .ConfirmationURL }}` as Supabase's defaults, but no email has been sent through Resend yet.
- That an unconfirmed member gets a new confirmation link by signing up again once SMTP works.
- That Resend's free plan covers the launch. As understood: 3,000 emails a month, 100 a day, one sending domain. Confirm on Resend's pricing page.
- Behaviour in Safari and Firefox. Only Chromium was tested; phone sizes were emulated, not real iOS.
