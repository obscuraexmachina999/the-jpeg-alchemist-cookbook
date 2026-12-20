# Requirement: server-side removal of photo metadata (EXIF/GPS)

**Status:** option A (upload gateway) built and verified locally (December
2026); **not yet deployed or tested on Supabase**. Staging steps:
`docs/STAGING-DEPLOYMENT.md`. Live checks: section B of
`docs/LIVE-AUTH-VERIFICATION-CHECKLIST.md`.

What was built:
- `supabase/functions/media-upload/`:
  - `strip.mjs` strips metadata at the byte level, with no re-encoding.
  - `handler.mjs` checks the session, `can_post()`, size, folder, origin and
    the real file type.
  - `index.ts` is the Deno entry point.
- Migration `202612210002` removes members' direct insert/update on Storage,
  so the gateway is the only way in.

Tests:
- `tests/media-upload.test.js`: 12 tests, cross-checked with Pillow.
- `tests/functions/run.sh`: the real function under Deno against a fake
  Supabase, 13 checks.
- `tests/db` (direct upload refused) and `tests/e2e/media-privacy.js`.

On the fixtures, `exiftool` found 10–11 metadata tags before stripping and
none after. The pixels are unchanged.

The original requirement follows.

## What is verified today

The site redraws every photo on a canvas and re-encodes it as JPEG before it
uploads it (`PhotoStore.compress`). This drops all EXIF, including GPS.
`tests/e2e/security.js` uploads a JPEG that carries camera make and GPS tags
and confirms none of them survive, at desktop and phone sizes.

## Why it's still open

That protection exists only in the browser. The Storage insert policy lets a
signed-in, non-suspended member write `image/jpeg`, `image/png` or
`image/webp` (up to 5 MB) straight into their own folder through the API, skipping
the site. A file uploaded that way keeps whatever metadata it has, including GPS
coordinates, and is then publicly served (see `MEDIA-PRIVACY.md`). The
database can't inspect file contents.

## What has to be built

Choose one and record the decision:

**A. Upload gateway (recommended).** An Edge Function accepts the upload,
checks the caller's session and `can_post()`, verifies the type from the file's
magic bytes, and strips metadata, then writes to `<uid>/<folder>/<uuid>.<ext>`
with the service role. Then remove the `authenticated` insert and update
policies on `storage.objects`, so the function is the only way in. To strip:
- JPEG: drop APP1 (EXIF/XMP), APP13 (IPTC) and COM segments. Keep APP0/JFIF, and
  APP2 (ICC) if colour matters.
- PNG: drop `eXIf`, `tEXt`, `zTXt`, `iTXt` and `tIME` chunks.
- WebP: drop the `EXIF` and `XMP ` chunks and clear the matching flags in the `VP8X` header.

  Byte-level stripping avoids re-encoding and keeps quality. Re-encoding with a
  WASM image library is the alternative.

**B. Quarantine and scrub.** Uploads land in a private `incoming` bucket. A
database webhook or queue runs a function that strips metadata and moves the
file into `media`. The app waits for the move before saving the path.

Either way:
- Keep the site's canvas re-encoding as the first line of defence.
- Reject anything whose magic bytes don't match its declared type.
- Log rejections without storing the file.

## Acceptance tests (staging)

| # | Check | Expected |
|---|---|---|
| 1 | Upload `tests/e2e/fixtures/gps.jpg` directly with `supabase-js` `storage.upload` as a member | Refused (option A), or stored only after scrubbing (option B) |
| 2 | Download the stored file and run `exiftool` | No GPS, Make, Model, serial or XMP fields |
| 3 | A PNG with an `eXIf` chunk and a WebP with an `EXIF` chunk | Metadata removed |
| 4 | A text file renamed `.jpg` | Rejected |
| 5 | A suspended member, or one without accepted terms | Rejected |
| 6 | Uploads through the site still work | Avatar, banner, feed and recipe photos upload as before |
