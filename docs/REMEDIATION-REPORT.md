# JACB pre-production remediation report (consolidated)

- **Branch:** `claude/pre-production`. It's based on `main` at `c6626cb`, which
  is the live site.
- **Status:** the consolidated candidate was approved in independent review,
  and GitHub Actions passed on `8458155`. Since then, phase 3 (section 10)
  added private media and server-side metadata removal. Held again for
  Meredith's independent review. Section 11 records the documentation review
  of `e6bfd45`: four hardening plans and the corrections that came from it. Nothing is merged or deployed. The production database was not
  changed: the only contact was one read-only run of Supabase's security
  advisor, in phase 1. No domain was bought or configured.
- **Sources consolidated:**
  1. The pre-production hardening on this branch.
  2. The independent Codex remediation patch (`jacb-remediation-phase2.patch`),
     which covers Codex phases 1 and 2.
  3. Phase 3: private media delivery and the upload gateway (section 10).

## 1. How the Codex patch was integrated

| Step | Commit | Notes |
|---|---|---|
| Patch applied **unmodified** to `main` (`c6626cb`) | `70c887e` | `git apply` was clean. This commit is the reference copy of what Codex supplied. |
| Merged into `claude/pre-production`, with reconciliation | `bdbdff2` | Three text conflicts (`README.md`, `community.js`, `community-ui.js`), plus the semantic overlaps listed below. |
| This report | branch head | See the compare link for the hash. |

To review the reconciliation on its own, run `git diff 70c887e bdbdff2`. That
shows everything this branch adds on top of the Codex patch.

### 1a. Taken from Codex as supplied
- Account-scoped local data (`account-data.js`).
- Compare-and-swap sync, the conflict stop, "Download local drafts" and "Use
  server copy" with a recovery copy.
- Identity checks across async uploads, posts, shares and syncs.
- Photo store limited to the current account's draft references, with
  automatic pruning disabled.
- Storage clean-up before account deletion: paginated and recursive, failing
  closed (`CommunitySafety.clearMedia`).
- The Content Security Policy in `index.html`.
- Banned admins lose admin powers. Posting needs the current terms. Likes and
  📸 follow parent visibility. No reply edits in hidden threads. Per-author
  posting locks.
- `delete_my_account()` refuses while files remain.
- Media-reference triggers.
- The GitHub Actions workflow running the offline tests.
- Codex's 19 unit tests, and its phase 1 and 2 notes, kept unchanged
  apart from a pointer at the top.

### 1b. Overlaps resolved (both sides' protections kept)

| Area | This branch had | Codex had | Result |
|---|---|---|---|
| Recipe cleaning in the browser | `cleanRecipe()` in `community-ui.js` | `CommunitySafety.recipe()` | One cleaner, Codex's. Its limits were changed to match the database (`valid_recipe`): text ≤ 2,000, lists ≤ 30 × 200, ratings label ≤ 60, settings within camera ranges. It keeps `fallback` and `seeAlso` (Codex dropped them, which would have lost a shared recipe's "fallback simulation" and "see also" lines). Null fields are skipped. For display only, it keeps the valid entries of a partly malformed list. All 110 built-in recipes pass strict mode unchanged. |
| Media paths in the browser | Strict regex: 4 folders, image extensions | `CommunitySafety.mediaPath`: any subfolder, any extension | Codex's function with the strict rule, matching `owns_media_path()` in the database. |
| Shared-recipe images | Whitelisted URLs in `recipe.image/photos` | Paths from the `photos` column only | Codex's approach. It's cleaner, and the database already checks `photos`. |
| Profile update policy | Avatar must be in `avatar/`, banner in `banner/` | Ownership only, by trigger | Both checks kept. |
| Storage update policy | Owner, not suspended | Owner, can post | Owner, can post, **and** stays in one of the four folders. |
| Report throttling | `report_limits`: no duplicate open report, 5 per 10 minutes, 30 per day | Second trigger `limit_reports`: 5 per minute, 30 per day, advisory lock | One trigger: this branch's rules plus Codex's advisory lock. The `limit_reports` trigger is dropped. |
| 📸 visibility check | Revoked from visitors | Granted to visitors (its read policy needs it) | Codex's grant. It only answers true or false. |
| Migrations | `pre-production-hardening.sql`, appended to `schema.sql` | `supabase/migrations/…community_hardening.sql`, with "never rerun schema" | Both now in `supabase/migrations/`, in order. `schema.sql` holds exact copies for fresh installs, and the test run fails if a copy goes stale. |

### 1c. Defects found in the Codex patch and fixed

| # | Defect | Effect | Fix | Proof |
|---|---|---|---|---|
| C1 | `app.js` declared `get accountScope()` inside `Object.assign(...)`. That copies the getter's value once, so `CookBook.accountScope` stayed `"guest"` forever. | **Signed-in members never synced.** The sync guard `current(uid)` was always false, and sync markers were written to the guest scope. Codex's unit tests don't load `app.js`, so they passed. | Replaced with `Object.defineProperty` (a live getter). | New `tests/e2e/accounts.js`: against `70c887e`, 12 of its 34 checks fail (6 per screen size), starting with "member A gets their own scope". On this branch, 34/34 pass. |
| C2 | The new CSP has no `data:` in `connect-src`, but `PhotoStore.blob()` used `fetch()` on `data:` photo URLs. These are the fallback when IndexedDB is unavailable. | Sharing a draft with such photos would fail. | Decode `data:` URLs directly. | Code review. The fallback path is hard to trigger in Chromium, so it isn't covered by an automated test. |
| C3 | Applied after this branch's migration, the Codex migration **replaced** the stricter policies. | Avatars could be saved from any of the member's folders, stored files could be moved out of the upload folders, and two report throttles were stacked. | See 1b. | DB suite against "hardening + Codex migration as supplied": 6 checks fail. On this branch, none. |

## 2. Commits on this branch

| Commit | Change |
|---|---|
| `f90147f` | Branded auth email templates and the Resend setup checklist |
| `bf1a3b5` | Email guide: confirmation stays on. Removed the bulk-confirm SQL and the advice to add testers to the Supabase team. |
| `598ad5c` | Database hardening and database tests |
| `d1c5ff6` | Client-side fixes and the browser test suites |
| `6c80875` | Supabase advisor clean-up |
| `477fcd9` | Changelog and first remediation report |
| `70c887e` | Codex patch, as supplied, on `main` |
| `bdbdff2` | Merge and reconciliation (section 1) |
| branch head | This report |

## 3. Findings fixed (all sources)

| # | Finding | Source | Verified by |
|---|---|---|---|
| 1 | Avatars, banners and feed images could point at outside servers | this branch, Codex | DB checks; browser: 0 outside requests |
| 2 | `javascript:` link through "Link to original" | this branch | DB and browser checks |
| 3 | Star-rating attribute injection and a page crash | this branch | Browser checks (crashes on `main`) |
| 4 | No server-side recipe validation | this branch | 11 DB checks, plus unit tests showing the browser limits equal the database's |
| 5 | Suspended members could edit their profile and links and replace files | this branch, Codex | DB checks |
| 6 | Hidden parents leaked replies, comments, likes and 📸 | this branch, Codex | DB checks for each |
| 7 | No report throttling, and races on limits | this branch, Codex (lock) | DB checks |
| 8 | Unbounded synced lists | this branch | DB check |
| 9 | Likes on hidden posts; reply edits in locked or hidden threads | this branch, Codex | DB checks |
| 10 | An admin could ban an admin; a banned admin kept powers | this branch, Codex | DB checks |
| 11 | Advisor: mutable search paths; trigger functions callable through the API | this branch | DB checks |
| 12 | Guest and member local data mixed on shared browsers; sync could overwrite newer server data, or write to the wrong account after a switch | Codex (plus fix C1) | Unit tests; browser suite `accounts`; DB checks of the conditional write |
| 13 | Account deletion left nested or paginated files behind; the server deleted the account even with files remaining | Codex | Unit tests; DB checks |
| 14 | Posting without accepting the current terms | Codex | DB checks |
| 15 | Unescaped `data-guide` attributes; no CSP | Codex | Code review; browser: no CSP violations in any flow |

## 4. Test results (run on the branch head, 2026-12-20)

| Suite | Command | Result |
|---|---|---|
| JavaScript syntax | `node --check` on every root and test JS file | all pass |
| Unit (offline) | `node --test tests/*.test.js` | **27/27 passed** (Codex's 19, plus 8 new) |
| Database, fresh install | `bash tests/db/run.sh` | **172/172 passed** |
| Database, upgrade (`main` schema, then both migrations, applied twice) | same | **172/172 passed**. Policies, functions and constraints are identical to the fresh install, and `schema.sql` holds exact copies of both migrations. |
| Database, hardening + Codex migration as supplied | manual | 6 fail, as expected (see C3) |
| Database, `main` + this branch's migration only | manual | 21 fail, as expected (these are the Codex rules and the reconciled storage-folder check) |
| Browser, desktop 1280×900 and phone 390×844 | `bash tests/e2e/run.sh` | community 52, gear 38, camera pickers 6, signed settings 7, likes 13, admin tools 13, security 28, accounts 34: **191/191 passed** |
| Browser `accounts` suite against `70c887e` (Codex as supplied) | manual | 12 of 34 fail (see C1) |

Browser test changes needed by the Codex design:
- The test reads now use the new per-account keys (`fsr:v2:<scope>:<key>`).
- The seeds that run before first load still use the old keys, so the move
  of old data to the new keys is exercised too.
- The database setup now accepts the current terms for its test members.
- Media rejections now come from the new trigger, so those checks match its
  error message instead of the policy's.

## 5. Behaviour changes to tell testers about

- **Drafts made while signed out stay with the guest.** They no longer move
  into the account on sign-in, and there's no import button yet. Members who
  want them in their account should recreate them, or keep using them signed
  out.
- **Members must accept the current terms before posting.** Anyone whose
  `terms_version` isn't `2026-12-17` sees the terms bar and can't post until
  they accept. The query to find them is in `supabase/migrations/README.md`.
- **A sync conflict now stops instead of merging.** When the same account is
  changed on two devices, the member sees a message. They can download their
  local copy or use the server copy.
- **"Download photos" in the recipe form** is now shown to everyone, not only
  admins, because local photos aren't in the JSON download.

## 6. Live configuration and manual steps (owner, after review)

1. **Rollout.** Follow `docs/STAGING-DEPLOYMENT.md`. In order:
   - the four migrations;
   - the `media-upload` Edge Function;
   - the site;
   - migration 4 last.

   Do it on a staging project first, then live. Don't rerun the whole
   `schema.sql` on live.
1a. **API keys (deadline).** Supabase supports legacy `anon`/`service_role`
   keys only until the end of 2026, with no exact day given. `config.js` must switch to the publishable key
   (`sb_publishable_…`) before then. Test it on staging first.
2. **CSP.** `index.html` pins `connect-src` to the live Supabase project. A
   staging site needs its own value. GitHub Pages can't send headers, so
   `frame-ancestors` (clickjacking protection) needs a host that can, or
   Cloudflare in front.
3. **Custom SMTP (Resend)** before public registration: see
   `supabase/EMAIL-SETUP.md`.
4. **Leaked-password protection:** turn it on if the plan allows.
5. **Unknown `public.rls_auto_enable()`:** it's in live but not in this
   repository. Identify it before revoking access.
6. **@Blueyedmama5** is unconfirmed. Resolve this once SMTP works.
7. **Terms version** is written in three places: `legal.js` and two database
   functions. A change to the terms needs a new migration.

## 7. Remaining requirements (documented separately)

| Requirement | Document | Status |
|---|---|---|
| Private media delivery (private bucket, visibility-aware read policy, signed URLs) | `docs/requirements/MEDIA-PRIVACY.md` | Built and verified locally (phase 3). Not deployed. |
| Server-side EXIF/GPS removal (upload gateway) | `docs/requirements/SERVER-SIDE-EXIF.md` | Built and verified locally (phase 3). Not deployed. |
| Live authentication and media verification (staging, with real inboxes) | `docs/LIVE-AUTH-VERIFICATION-CHECKLIST.md` | Not run |

## 8. Other risks

- **Old data.** Browsers that used the old builds may already hold mixed local
  data. Codex's migration moves it only into the account recorded by the old
  sync marker. It can't undo earlier mixing.
- **Shared photo database.** Local photos from all accounts still share one
  IndexedDB store on a device (the pruning that could delete another account's
  photos is off). A per-account photo store is future work.
- **`citext` in the public schema** (advisor warning). Low risk; left as is.
- **Demo mode doesn't apply the server rules.** Server rules are proven by the
  database suite against a Supabase stub, not against Supabase itself.

## 9. Verified vs assumed

**Verified here:**
- Every database rule above, on local Postgres 16 with a Supabase stub, on
  both the fresh-install and upgrade paths.
- Every browser behaviour above, in Chromium at desktop and phone sizes.
- The Codex unit tests and the new ones.
- That the new tests fail on the versions they guard against.

**Assumed, not tested:**
- That live Supabase matches the stub: `auth.uid()`, roles, storage
  policies, `storage.foldername`, and how Storage's `list()` reports folders
  (`id: null`), which `clearMedia` relies on.
- That compare-and-swap on `updated_at` behaves on live as in the tests. The
  database side (the `user_data_touch` trigger, and a stale revision changing
  nothing) is checked locally. Whether the timestamp text survives the round
  trip through PostgREST unchanged isn't.
- That the email templates and the PKCE redirect flows work with Resend. No
  email has been sent.
- That a CSP set with a `<meta>` tag behaves the same in Safari and Firefox.
  Only Chromium was tested, and phone sizes were emulated, not real devices.
- That Resend's free plan covers launch. As understood: 3,000 emails a month
  and 100 a day. Confirm on Resend's pricing page.
- ~~That the GitHub Actions workflow passes on GitHub.~~ Confirmed: "Validate"
  passed on `8458155`. The new `upload-gateway` job is unproven until this
  push runs.

## 10. Phase 3: private media and server-side metadata removal

Requested after the review approved the consolidated candidate. Nothing in this
phase has been deployed. The live database and storage weren't touched.

### What was built

| Part | Files |
|---|---|
| Read rule: owner and admins always; everyone else only while the file is a current avatar/banner or belongs to a visible post or recipe | `supabase/migrations/202612210001_media_read_policy.sql` (`media_visible()`, policy `media: read visible files`, GIN and partial indexes) |
| Private bucket; no direct member uploads or replacements | `supabase/migrations/202612210002_private_media_and_upload_gateway.sql` |
| Upload gateway (Edge Function, Deno) | `supabase/functions/media-upload/`: `index.ts` (entry point), `handler.mjs` (session, `can_post()`, origin, folder, 5 MB cap, storage write with the secret key), `strip.mjs` (type check by magic bytes; metadata removal at the byte level for JPEG, PNG and WebP) |
| Site | `community.js`: uploads go through `functions.invoke("media-upload")`. Signed URLs are made in batches of 100, last 1 hour, are re-signed 10 minutes before expiry, and are dropped on an account change. `getPublicUrl` and the one-year `cacheControl` are gone. |
| Demo backend | `demo-backend.js` mirrors the read rule, `createSignedUrls` and the gateway's responses. Direct uploads are refused. |
| Docs | `docs/STAGING-DEPLOYMENT.md` (order and rollback) and `docs/LIVE-AUTH-VERIFICATION-CHECKLIST.md` (42 rows: accounts, gateway, private media, devices and keys). Requirement docs, READMEs and the CHANGELOG are updated. |

What the stripper keeps and drops:

| Format | Kept | Dropped |
|---|---|---|
| JPEG | JFIF (APP0), ICC colour profile (APP2), Adobe (APP14) | EXIF/XMP (APP1), IPTC (APP13), other APPn, comments, and anything after the end-of-image marker |
| PNG | Image and colour chunks | `eXIf`, `tEXt`, `zTXt`, `iTXt`, `tIME` |
| WebP | Image data | `EXIF` and `XMP ` chunks. The VP8X flags are cleared and the RIFF size is recomputed. |

Malformed or unsupported files are refused (415) and nothing is stored: text,
SVG, truncated JPEG, PNG without `IEND`, WebP without image data.

### Test results (2026-12-20, this branch)

| Suite | Result |
|---|---|
| Unit (`node --test tests/*.test.js`) | 39/39 pass (12 new: stripping all four fixtures, cross-checked with Pillow; ICC/JFIF kept; malformed files refused; gateway rules with fake clients) |
| Gateway integration (`tests/functions/run.sh`, Deno 2.9) | 13/13 pass. The real `index.ts` against a fake Supabase: session checked with the publishable key, `can_post` run as the member, storage written with the secret key, clean bytes stored. Banned (403), forged token (401), bad folder (400), SVG (415) and other origin (403) are all refused with nothing stored. `deno check` passes. |
| Database (`tests/db/run.sh`, Postgres 16) | 0 failures on both fresh install and upgrade. Policies, functions and constraints are identical; the schema copy check passes. 16 new `media:` checks, and the storage checks now confirm direct upload and replacement are refused and the bucket is private. |
| Browser (`tests/e2e/run.sh`, Chromium, desktop and phone) | All 9 suites pass: community 52, gear 38, camera-pickers 6, signed-settings 7, likes 13, admin-tools 13, security 28, accounts 34, **media-privacy 40 (new)** |
| exiftool on fixtures (before → after) | `meta.jpg` 11 → 0, `gps.jpg` 10 → 1 (the remaining tag is the file name), `meta.png` 11 → 0, `meta.webp` 11 → 0. Pillow confirms the pixels are identical. |

### Verified vs assumed (phase 3)

**Verified here:**
- The read rule in Postgres with the storage stub.
- The stripper on real files, checked by Pillow and exiftool.
- The real function code under Deno against a fake HTTP Supabase.
- The site against the demo backend in Chromium.
- That the bundled supabase-js `functions.invoke` sends the member's token.

**Assumed, not tested:**
- That Supabase Storage applies `media: read visible files` when signing, the
  same way the stub does.
- That the Edge runtime serves `index.ts` unchanged (`npm:` import, provided
  `SUPABASE_*` variables).
- That `--no-verify-jwt` plus `auth.getUser(token)` is accepted with the new
  publishable/secret keys.
- That signed URLs work under the current CSP in Safari and Firefox.
- That migration 4 on a bucket with existing files leaves those files intact.
  It only flips the bucket's `public` flag and drops two policies.

All of the above are covered by `docs/LIVE-AUTH-VERIFICATION-CHECKLIST.md`.

### Risks and limits

1. **Legacy API key deadline (high).** Supabase supports legacy `anon` keys
   only until the end of 2026, with no exact day given (corrected wording; see
   `docs/STAGING-DEPLOYMENT.md` section 0). The live `config.js` uses one. Switch to the publishable key,
   and test it on staging first (checklist D3).
2. **Rollout order (high).** Migration 4 before the new site is live breaks
   images and uploads on the old site. It's marked in the migration header,
   the migrations README and the staging guide, and a rollback is given.
3. **Signed URL lifetime isn't enforced by the server.** *(Corrected after
   documentation review; the original text said "up to an hour".)* Links the
   site makes last 1 hour, but anyone who can see a file can sign their own
   link with any lifetime, and it survives hiding. Production blocker. Fix:
   plan 1 in `docs/MEDIA-HARDENING-PLANS.md`.
4. **No upload rate limit in the gateway.** Posting rate limits apply to posts,
   not to raw uploads. Supabase's function limits apply. Uploads that are never
   posted stay private and count against the owner's storage. A clean-up job
   for orphans is future work.
5. **Banned members' content** stays visible (current avatar, banner, unhidden
   posts). Moderators hide content separately. This differs from the original
   requirement, which suggested hiding banned profiles' images.
6. **Orientation.** The site's canvas re-encode already applies rotation, so
   app uploads are unaffected. A file sent straight to the gateway loses its
   EXIF orientation tag and may display rotated.
7. **Listing.** Anyone can list the files they're allowed to read, which means
   only visible files. Listing reveals nothing they couldn't already see.
8. **Advisor.** Supabase's security advisor will flag `media_visible()` as a
   SECURITY DEFINER function callable by `anon`. That's intended: it returns
   only a boolean for a path, and the caller must already know the path.
9. **CSP `img-src https:`** is still wide, because local draft previews use it.
   Tightening it is future work.
10. **Not tested on real Supabase.** See "Assumed" above. Staging must pass the
    checklist before production.

## 11. Documentation review of `e6bfd45`: findings and plans

The review asked for plans on four items, a correction of the API key
deadline wording, and a split between staging prerequisites and production
blockers. The plans are in `docs/MEDIA-HARDENING-PLANS.md`. No code, schema
or infrastructure changed in this step. The only production contact was a
read-only lookup of the project's plan and Postgres version through the
Supabase connector.

### Corrections made

| What was wrong | Correct | Where fixed |
|---|---|---|
| "Signed URLs stay valid for up to an hour after hiding" | Only the site's own links are capped. Any viewer can sign a visible file with any lifetime. **Now production blocker P2.** | Section 10 risk 3, checklist known limits and C4, `MEDIA-PRIVACY.md` |
| "Legacy keys stop working at the end of 2026 … before 31 December 2026" | Supabase: legacy keys "keep working until the end of 2026", with no exact day. Both key sets work together; turning legacy keys off is a separate, reversible step; new keys need `verify_jwt` off for functions and aren't sent as Bearer to functions (the bundled supabase-js 2.120.1 handles this). The JWT signing-key migration is separate and not required. | `STAGING-DEPLOYMENT.md` section 0, README, checklist D3, this report |
| "Backup: Database → Backups" | The project is on the free plan: no dashboard backups, and database backups never include Storage files. Use `db dump` plus a Storage manifest and an offline copy. | `STAGING-DEPLOYMENT.md` production step 1, `supabase/migrations/README.md` |
| Rollback = make the bucket public again | That exposes hidden and orphaned photos. A tiered rollback was added; the default keeps the bucket private. | `STAGING-DEPLOYMENT.md` "Rolling back" |

### New facts

- **Plan and version.** The live project is on the free plan, Postgres 17.
  The local database suite ran on 16, so a re-run on 17 is a staging
  prerequisite.
- **Orphaned files** come from four places:
  - admin deletions of other members' posts (only authors' files are
    removed);
  - unawaited, best-effort clean-ups;
  - a failed `shareRecipe` after its uploads;
  - direct gateway calls.
- **The free plan has 1 GB of Storage in total**, so an upload quota is a
  production blocker.
- **The Privacy Policy** promises backups "typically up to 30 days". Offline
  media backups must be deleted within 30 days.
- **The gateway's supabase-js import floats** on `@2`; the tested version is
  2.120.1. Pinning it is a staging prerequisite.

### Summary

- **Staging prerequisites:** S1–S12.
- **Production release blockers:** P1–P8. The time-critical one is P1, the
  live key switch before the end of 2026. It's independent of this release.

Both lists are in `docs/MEDIA-HARDENING-PLANS.md`.
