-- Roll forward after a tier-3 rollback: media private again, direct uploads
-- off (the state migrations 202612210002 and 202612220001 leave). Then move
-- quarantined files back with media-janitor mode "restore".
begin;
update storage.buckets set public = false where id = 'media';
drop policy if exists "media: upload to own folder" on storage.objects;
drop policy if exists "media: replace own files" on storage.objects;
commit;
