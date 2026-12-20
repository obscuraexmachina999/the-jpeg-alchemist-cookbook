-- Private media, step 1 of 2: who may read (and so sign a URL for) a file.
-- Additive and safe with the current site: while the bucket is still public,
-- this policy changes nothing anyone sees. Apply before deploying the site
-- version that uses signed URLs, because signing needs this read permission.
--
-- A file in the media bucket is readable by:
--   * its owner (first folder = their user id) and admins (not banned), always;
--   * everyone, while it's in use by something visible:
--       avatar/ and banner/  - the current avatar or banner of a profile
--       feed/                - an image of a feed post that isn't hidden
--       recipes/             - a photo of a shared recipe that isn't hidden
-- Uploaded-but-unused files, hidden posts' and recipes' images, and replaced
-- avatars are readable only by their owner and admins.
begin;

create or replace function public.media_visible(p_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select case
    when p_name is null then false
    when split_part(p_name, '/', 1) = auth.uid()::text then true
    when public.is_admin() then true
    when split_part(p_name, '/', 2) in ('avatar', 'banner') then exists (
      select 1 from public.profiles where avatar_path = p_name or banner_path = p_name)
    when split_part(p_name, '/', 2) = 'feed' then exists (
      select 1 from public.feed_posts where images @> array[p_name] and not is_hidden)
    when split_part(p_name, '/', 2) = 'recipes' then exists (
      select 1 from public.shared_recipes where photos @> array[p_name] and not is_hidden)
    else false
  end;
$$;
revoke all on function public.media_visible(text) from public;
grant execute on function public.media_visible(text) to anon, authenticated;

create index if not exists feed_posts_images_gin on public.feed_posts using gin (images);
create index if not exists shared_recipes_photos_gin on public.shared_recipes using gin (photos);
create index if not exists profiles_avatar_path on public.profiles (avatar_path) where avatar_path is not null;
create index if not exists profiles_banner_path on public.profiles (banner_path) where banner_path is not null;

-- Replaces "list own files": owners still see (and can list and delete) all of
-- their own files through media_visible().
drop policy if exists "media: list own files" on storage.objects;
drop policy if exists "media: read visible files" on storage.objects;
create policy "media: read visible files" on storage.objects for select to anon, authenticated
  using (bucket_id = 'media' and public.media_visible(name));

commit;
