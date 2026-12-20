-- Private media, step 2 of 2, and server-side metadata removal.
-- ONLY apply after BOTH of these are live (see docs/STAGING-DEPLOYMENT.md):
--   1. the media-upload Edge Function (supabase/functions/media-upload), and
--   2. the site version that loads images through signed URLs and uploads
--      through that function.
-- Applied earlier, the old site can't show images or upload.
--
-- * The media bucket becomes private: files can only be fetched with a signed
--   URL, and only someone allowed by "media: read visible files" can sign one.
-- * Members can no longer write to storage directly. Every upload goes
--   through the media-upload function, which checks the file's real type,
--   strips EXIF/GPS/XMP/IPTC metadata and stores the clean copy with the
--   service key (which bypasses these policies). Members can still list and
--   delete their own files (account deletion relies on that).
-- Rollback: docs/STAGING-DEPLOYMENT.md, "Rolling back".
begin;

update storage.buckets set public = false where id = 'media';

drop policy if exists "media: upload to own folder" on storage.objects;
drop policy if exists "media: replace own files" on storage.objects;

commit;
