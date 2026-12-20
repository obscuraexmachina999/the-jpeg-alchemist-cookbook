-- Tier-3 rollback (last resort, owner's explicit decision): make the media
-- bucket public again for the old site. See supabase/rollback/README.md.
-- Refuses while any file a signed-out visitor couldn't see is still in the
-- bucket. Changes nothing if it refuses.
begin;
-- No uploads, moves or deletes while we check and switch.
lock table storage.objects in share mode;
do $$
declare n int;
begin
  select count(*) into n from storage.objects o
   where o.bucket_id = 'media' and not public.media_public(o.name);
  if n > 0 then
    raise exception 'Refusing to make media public: % file(s) that visitors must not see are still in the bucket. Quarantine them first (media-janitor report-not-public, then quarantine with reason not-public).', n;
  end if;
end $$;
update storage.buckets set public = true where id = 'media';
commit;
