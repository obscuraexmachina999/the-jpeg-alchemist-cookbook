# Rollback scripts (privacy-preserving)

These are **not migrations**: nothing runs them automatically. They implement
tier 3 of the rollback in `docs/STAGING-DEPLOYMENT.md` ("Rolling back"),
which is a last resort that needs the owner's explicit decision. Rehearse
them on staging first (checklist rows E2–E4).

| File | What it does |
|---|---|
| `tier3-make-media-public.sql` | Makes the `media` bucket public again so the old site can show photos. **Refuses** (and changes nothing) while any file a signed-out visitor couldn't see is still in the bucket: hidden posts' photos, replaced avatars, orphans. Quarantine those first with `media-janitor` (`report-not-public`, then `quarantine` with `"reason": "not-public"`). Locks `storage.objects` while it checks, so nothing can slip in between the check and the switch. |
| `tier3-optional-direct-uploads.sql` | Optional, separate decision: lets the old site upload straight to Storage again. **This reopens browser-only metadata removal** (the old site still strips EXIF in the browser, but a hostile client could skip it). Leave uploads off unless they're needed. |
| `tier3-reprivatise.sql` | Rolls forward again: bucket private, direct uploads off. Then restore quarantined files with `media-janitor` mode `restore`. |

The default rollback is **tier 2**: revert the site and keep the bucket
private. Photos are unavailable but nothing is exposed, and no SQL is needed.
