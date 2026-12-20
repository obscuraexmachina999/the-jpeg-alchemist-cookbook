-- OPTIONAL tier-3 step, a separate decision: lets the old site upload straight
-- to Storage again. This reopens a gap: metadata removal becomes browser-only.
-- Same rules as before 202612210002 (own folder, the four upload folders,
-- can_post()). Undo with tier3-reprivatise.sql.
begin;
drop policy if exists "media: upload to own folder" on storage.objects;
create policy "media: upload to own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text
              and (storage.foldername(name))[2] in ('avatar', 'banner', 'feed', 'recipes')
              and public.can_post());
commit;
