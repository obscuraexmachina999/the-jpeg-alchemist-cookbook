# Live authentication and media verification checklist

Run this on **staging** first, after every step in
`docs/STAGING-DEPLOYMENT.md`, including migrations 4 and 5. After production rollout,
repeat the rows marked **Live**, using disposable accounts.

Everything here needs a real Supabase project, real email and a real browser.
None of it has been run yet: the automated suites use the demo backend and a
local Postgres.

For every row, record the date, the tester, the browser and device, and
pass/fail with notes. Don't paste keys, passwords or email addresses into the
notes.

## Preconditions

- [ ] Staging set up as in `docs/STAGING-DEPLOYMENT.md` steps 1–6.
  Under **Storage** both `media` and `media-quarantine` show **private**.
- [ ] All three functions deployed (`media-upload`, `media-sign`,
      `media-janitor`) and the step 4 smoke test passes.
- [ ] The staging site was built with `tools/make-staging.mjs`, and
      `node tools/check-config.mjs --expect staging --dir <build>` prints OK.
- [ ] Custom SMTP connected for staging (its own verified Resend domain or
      subdomain, or the I10 alternative). The four templates
      are pasted in (`supabase/EMAIL-SETUP.md`).
- [ ] **Confirm email** and **Secure email change** are on. Site URL and Redirect
      URLs are set to the staging site.
- [ ] `config.js` uses the staging **publishable** key (`sb_publishable_…`).
      The CSP `connect-src` names the staging project.
- [ ] Two outside test inboxes, an iPhone with Safari, a desktop browser, and
      `exiftool` on a computer.
- [ ] One admin account and three test members: **A**, **B**, and **S** (to be
      suspended).

## A. Accounts and email

| # | Required | Live | Flow | Steps | Expected |
|---|---|---|---|---|---|
| A1 | ✔ | ✔ | Sign-up | Sign up with outside address 1 | Branded "Confirm your email" arrives within a minute, not in spam. The link signs you in on the site, and `?code=` is removed from the URL. The profile exists and the terms are recorded. |
| A2 | ✔ | | Unconfirmed sign-in | Sign in before confirming | A clear "confirm your email" message, and no session. |
| A3 | ✔ | | Link reuse | Open the confirmation link a second time | It fails gracefully, with no error page. |
| A4 | ✔ | ✔ | Password reset | Use "Forgot password" | Branded email. The link opens the set-password form. The new password works and the old one doesn't. |
| A5 | ✔ | | Email change | Change to outside address 2 | Both addresses get an email. The change happens only after confirmation. |
| A6 | | | Invite | Invite someone from the dashboard | Branded invite. The member sets a password and accepts the terms. |
| A7 | ✔ | | Terms gate | Set a member's `terms_version` to an old value, then sign in | The terms bar shows. Posting, profile edits and **uploads (the gateway returns 403)** are refused until the member accepts, and work afterwards. |
| A8 | ✔ | | Suspension | Admin suspends S | S can't post, edit, or **upload (403 from the gateway)**. S can still read, report and export. |
| A9 | ✔ | | Shared device | A signs in, makes a draft and signs out; then B signs in | B never sees A's drafts, gear, favourites or **signed image URLs**. "Sign out and clear cached account data" removes A's copy. |
| A10 | ✔ | | Two tabs | Sign out in one tab | The other tab drops to guest on its next action, with no writes as the old member. |
| A11 | ✔ | | Sync conflict | Edit on two devices, with one offline | A conflict message appears; nothing is silently overwritten. |
| A12 | ✔ | | Export | Account → Export | The file holds only the member's own data. |
| A13 | ✔ | ✔ | Account deletion | Delete a member who has avatar, feed and recipe photos | Their Storage folder is emptied first, then the account is removed. Their old paths return 400/404 when signed or fetched. They can't sign in. |
| A14 | | | Rate limits | Send 6 reports in 10 minutes; post twice quickly | Friendly limit messages. |
| A15 | | | Email rate limit | Exceed the email limit | Supabase's limit message shows, with no crash. |
| A16 | | | Leaked passwords | (If enabled) sign up with a known-breached password | Refused with a clear message. |

## B. Upload gateway and metadata removal

| # | Required | Live | Check | Steps | Expected |
|---|---|---|---|---|---|
| B1 | ✔ | ✔ | Uploads through the site | As A, set an avatar and a banner, post to the feed with 2 photos, and share a recipe with a photo | All succeed. DevTools → Network shows `POST …/functions/v1/media-upload` returning 200 with `{"path":"<uid>/<folder>/<uuid>.jpg",…}`. There's no `…/storage/v1/object/media/…` upload request. |
| B2 | ✔ | ✔ | Direct upload refused | Signed in as A, in the site's console: `const c = supabase.createClient(CB_CONFIG.supabaseUrl, CB_CONFIG.supabaseAnonKey); const id = (await c.auth.getUser()).data.user.id; (await c.storage.from('media').upload(id + '/feed/x.jpg', new Blob(['x'], {type: 'image/jpeg'}))).error` | A row-level security error. Nothing appears in Storage. (The client shares the page's saved session.) |
| B3 | ✔ | ✔ | EXIF/GPS gone | Upload `tests/e2e/fixtures/gps.jpg` and `tests/fixtures/meta.jpg` **directly to the gateway** (curl below), then download the stored files from the dashboard and run `exiftool -a -G1 <file>` on each | Only file and JFIF/ICC/basic image tags remain. No GPS, Make, Model, serial number, XMP, IPTC or comment. The response's `removed` lists what was stripped. |
| B4 | ✔ | | PNG and WebP | The same for `tests/fixtures/meta.png` and `meta.webp` | No eXIf, tEXt, iTXt, EXIF or XMP chunks remain. The image still opens. |
| B5 | ✔ | | Wrong type | Send a text file, an SVG, and a text file renamed `.jpg` | 415 every time, and nothing stored. |
| B6 | ✔ | | Too big | Send a 6 MB file | 413, and nothing stored. |
| B7 | ✔ | | Bad folder | Send `X-JACB-Folder: ../x` | 400. |
| B8 | ✔ | ✔ | No session / forged session | Send no `Authorization` header, then send a made-up token | 401 both times. |
| B9 | ✔ | | Other origin | Send `Origin: https://example.com` | 403, and the preflight carries no `Access-Control-Allow-Origin` for it. |
| B10 | ✔ | | Function logs | Edge Functions → media-upload → Logs | "stored …" for B1/B3, "rejected …" for B5. No file contents or tokens appear in the logs. |
| B11 | ✔ | | Hourly quota | As a fresh member, upload 31 small images through the gateway in a loop (curl below) | 30 succeed; the 31st returns 429 with `Retry-After: 3600` and `"limit":"per_hour"`. Nothing is stored for the 31st. |
| B12 | ✔ | | Concurrent quota | Run the same loop as 40 parallel requests (`xargs -P 40`) for a fresh member | Exactly 30 succeed and 10 get 429. Never more than 30. |
| B13 | ✔ | | Account size | Upload ~4.9 MB images until refused | Refused with 507 and `"limit":"account_bytes"` before the member passes 50 MB. |
| B14 | ✔ | | Janitor reports only | Call `media-janitor` with `{"mode":"report"}` (secret key, staging guide section 7) after B1–B13 | The gateway-only uploads from B3/B11 older than 24 hours are listed (use `"graceHours":1` to see them sooner). **Nothing moves or disappears.** Calling it with an `Origin` header, or without the secret key, is refused (403/401). |

Direct gateway call (use the member's access token from DevTools →
Application → Local Storage → `sb-<ref>-auth-token` → `access_token`; don't
save it anywhere):

```bash
curl -s -X POST https://<ref>.supabase.co/functions/v1/media-upload \
  -H "Authorization: Bearer $TOKEN" -H "apikey: <publishable key>" \
  -H "Origin: https://<staging-site-origin>" -H "X-JACB-Folder: feed" \
  -H "Content-Type: image/jpeg" --data-binary @tests/fixtures/meta.jpg
```

Files uploaded this way are stored but not posted. Delete them afterwards
(Storage → media → A's folder) or delete account A at the end.

## C. Private media delivery

| # | Required | Live | Check | Steps | Expected |
|---|---|---|---|---|---|
| C1 | ✔ | ✔ | Signed URLs only | Open the feed as a visitor (private window) | Images load from `…/storage/v1/object/sign/media/…?token=…`. No request goes to `…/object/public/…`. |
| C2 | ✔ | ✔ | Old public URLs dead | Open `https://<ref>.supabase.co/storage/v1/object/public/media/<any feed path>` | 400 "Bucket not found" or a similar refusal, with no image. |
| C3 | ✔ | | Batched signing | Load a feed with 20 posts | One or two `POST …/functions/v1/media-sign` requests, not one per image, and no `…/object/sign/media` request from the browser. |
| C4 | ✔ | ✔ | Hidden post | As admin, hide a post with photos. As a visitor, reload, then in the console run `(await supabase.createClient(CB_CONFIG.supabaseUrl, CB_CONFIG.supabaseAnonKey).functions.invoke('media-sign', {body: {paths: ['<path>']}})).data` | The image isn't shown, and the path comes back in `denied`. A signed URL copied before hiding keeps working until it expires (at most 15 minutes). |
| C5 | ✔ | | Owner and admin | Owner, then admin, view the hidden post | The images load for both. |
| C6 | ✔ | | Unhide | Admin unhides the post | Visitors see the images again after reloading. |
| C7 | ✔ | | Hidden recipe | The same as C4 for a shared recipe's photo | Refused for visitors. |
| C8 | ✔ | | Unposted upload | Upload via the gateway (B3) without posting; as B, try to sign that path | Refused. |
| C9 | ✔ | | Replaced avatar | A changes avatar; a visitor signs the **old** avatar path | Refused. The new one works. |
| C10 | ✔ | | Expiry | Leave a page open for over 15 minutes, then scroll or navigate | Images refresh without a reload. An old signed URL opened directly returns 400 "Token expired" or similar. |
| C11 | ✔ | | Account switch | A views the feed, signs out, B signs in in the same tab | No URL signed for A is reused (Network shows fresh signing). |
| C12 | ✔ | | Banned admin | Ban an admin account; with it, sign a hidden post's path | Refused. |
| C13 | ✔ | ✔ | Fixed lifetime | As a visitor, sign a visible path through `media-sign` (console call in C4), adding `expiresIn: 315360000` to the body; then decode the URL's `token` in the console: `JSON.parse(atob(new URL(url).searchParams.get('token').split('.')[1]))` | `expiresIn` is 900, and the token's `exp` is 900 seconds after `iat`. The request body can't change it. |
| C14 | ✔ | ✔ | Direct signing refused, every role | As a visitor, member A (own file), another member, and an admin: `(await supabase.createClient(CB_CONFIG.supabaseUrl, CB_CONFIG.supabaseAnonKey).storage.from('media').createSignedUrls(['<visible path>'], 315360000))` and `createSignedUrl('<visible path>', 315360000)` | Refused for every role (an error, no URL). This proves Storage sets the operation name that migration 5's policy relies on. **If any role gets a URL, stop: P2 is not fixed on this platform.** |
| C15 | ✔ | | Quarantine is private | Put a test file of A's into `media-quarantine` with the janitor (E3). From the console, as A, then B, then an admin, then a visitor: `.storage.from('media-quarantine').list('<A uid>/feed')` and `.createSignedUrl('<path>', 60)` | Only A can list it, and only in A's own folder. **Nobody can sign it**, A included. B, the admin and visitors see nothing. A can still delete it (account deletion relies on this). |

## D. Browser, device and keys

| # | Required | Live | Check | Steps | Expected |
|---|---|---|---|---|---|
| D1 | ✔ | ✔ | CSP | Run A1–A13, B1 and C1 with DevTools open | No Content Security Policy violations. |
| D2 | ✔ | | iPhone Safari | A1, A4, A9, A13, B1 (avatar from Photos) and C1 on a real iPhone | The same results. Photos taken on the iPhone upload correctly, the right way up. |
| D3 | ✔ | ✔ | New API keys | Confirm `config.js` uses `sb_publishable_…`, then run A1, A4, B1 and C1 | Everything works with the new key. Production must switch **before the end of 2026**; Supabase gives no exact day. Turning off the legacy keys afterwards is a separate, reversible step. |
| D4 | ✔ | | No secrets in the site | View source of `config.js` and search the repo for `sb_secret_` and `service_role` | Only the publishable key appears, and no secret keys. |

## E. Backups and rollback (staging only)

| # | Required | Live | Check | Steps | Expected |
|---|---|---|---|---|---|
| E1 | ✔ | | Backup and restore drill | Staging guide section 7: take the database and media backups, `verify --url`, delete one test photo in the dashboard, `media-restore`; restore the database backup into a scratch project or local Postgres with `db-restore.sh` | `verify` reports every file OK. The media restore brings back only the deleted file ("exists" for the rest). The restored database's row counts match. Searching the backup folder for a known username or caption finds nothing (it's encrypted). |
| E2 | ✔ | | Tier-2 rollback | Revert the staging site to the previous build, keeping the bucket private | The site works apart from member photos. No photo is fetchable by a public URL. |
| E3 | ✔ | | Tier-3 rehearsal | Hide a post with photos. Run `supabase/rollback/tier3-make-media-public.sql`; then janitor `report-not-public`, `quarantine` with `"reason":"not-public"` and those paths; run the script again | The first run refuses ("Refusing to make media public: N file(s)…") and changes nothing. After quarantine it succeeds; the hidden post's photos are **not** fetchable by public URL, visible ones are. |
| E4 | ✔ | | Roll forward | Run `tier3-reprivatise.sql`, then janitor `restore` with the quarantined paths, then rebuild the current staging site | The bucket is private again, direct uploads are refused (B2), and the hidden post's photos are back for the owner and admins. |

## I. Staging isolation

Rows I-1 to I-6 are plan 4's verification rows; I-7 to I-9 cover the new
tools.

| # | Required | Live | Check | Steps | Expected |
|---|---|---|---|---|---|
| I-1 | ✔ | | Only staging is contacted | Load the staging site with DevTools → Network open and use it | Every request goes to the staging ref or the site itself; none to `fhmbhxqaiqarkytpuxgt`. |
| I-2 | ✔ | | Live functions refuse staging | `curl` the **live** `media-sign` with `Origin: https://<staging-site-origin>` (once the live functions exist) | 403. Likewise the staging function with `Origin: https://obscuraexmachina999.github.io`: 403. |
| I-3 | ✔ | | Separate accounts | Sign in to production with a staging account | "Invalid login". |
| I-4 | ✔ | | Separate email | Trigger A1 on staging | The email comes from the staging sender, with `[STAGING]` in the subject, and links only to the staging site. |
| I-5 | ✔ | | CI guard | On a scratch branch (not pushed anywhere shared), point `config.js` at staging and run `node tools/check-config.mjs --expect production` | It fails, naming the project. (CI's `config-guard` job runs the same check on every push.) |
| I-6 | ✔ | | No production data | `select count(*) from auth.users` on staging | Only synthetic accounts. |
| I-7 | ✔ | | Different origin | Open the staging site | Its origin is not `https://obscuraexmachina999.github.io`; signing in there doesn't sign you in on the live site. |
| I-8 | ✔ | | Not indexed | View source of the staging `index.html` | `<meta name="robots" content="noindex, nofollow">`, a `[STAGING]` title, and no mention of `fhmbhxqaiqarkytpuxgt`. |
| I-9 | ✔ | | Backups stay put | Try `media-restore` of a production backup into staging (any backup whose `SUMMARY.txt` names the live ref) | Refused ("Refusing to restore a production backup into another project") before any file is decrypted or uploaded. |

## Sign-off

- **Staging:** every **Required** row passes.
- **Live:** after rollout, every **Live** row passes with disposable accounts.
  Then delete those accounts (A13 does this).
- Record failures in an issue. Leave out keys, tokens and email addresses.

## Known limits (accepted for launch unless the reviewer says otherwise)

- **Signed URLs already issued** keep working until they expire, at most 15
  minutes, including after a post is hidden. Production blocker P2 (links of
  any lifetime made from the browser) is fixed in code by migration 5 and
  `media-sign`, and passes the local tests. It counts as fixed only once
  C13 and C14 pass on staging.
- **Visitors can call `media-sign`.** It only signs what the caller may see,
  in batches of up to 100. Supabase's function invocation limits apply.
- **Banned members' content.** The current avatar and banner of a banned member,
  and their unhidden posts, stay visible: banning doesn't hide content.
  Moderators hide content separately.
- **Upload quotas** (30 an hour, 150 a day, 50 MB per account, 900 MB per
  project) are enforced atomically in the database. A file deleted by its
  owner frees its bytes immediately; its hourly and daily counts reset with
  time.
- **Orphaned files are reported, not removed.** Quarantine is manual and
  reversible; deleting anything from `media-quarantine` is a manual dashboard
  step, after a backup.
