-- Community hardening, phase 2 (Codex patch, reconciled with
-- 202612180001_pre_production_hardening.sql, which runs first).
-- Apply to a disposable staging project first. No data deletion or bucket flip.
-- Reconciliation notes (search for "Reconciled"):
--   * profile and storage-update policies keep the folder checks from 202612180001;
--   * report throttling stays in report_limits() (202612180001), now serialised
--     with an advisory lock; the separate limit_reports trigger is not added;
--   * new trigger functions are not callable through the API.
-- IMPORTANT: can_post() and accept_terms() name the current terms version.
-- When legal.js `version` changes, ship a migration that updates both.
begin;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = auth.uid() and is_admin and not is_banned);
$$;

create or replace function public.can_post() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = auth.uid() and not is_banned
    and terms_version = '2026-12-17' and accepted_terms_at is not null);
$$;

create or replace function public.accept_terms(p_version text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Not signed in' using errcode = '42501'; end if;
  if p_version is distinct from '2026-12-17' then raise exception 'Unsupported terms version'; end if;
  update public.profiles set terms_version = p_version, accepted_terms_at = now() where id = auth.uid();
end $$;
revoke all on function public.accept_terms(text) from public, anon;
grant execute on function public.accept_terms(text) to authenticated;

-- Reconciled: keeps the avatar/banner folder checks from 202612180001.
drop policy if exists "edit own profile" on public.profiles;
create policy "edit own profile" on public.profiles for update
  using (id = auth.uid() and public.can_post())
  with check (id = auth.uid() and public.can_post()
              and public.owns_media_path(avatar_path, 'avatar') and public.owns_media_path(banner_path, 'banner'));
drop policy if exists "edit own links" on public.profile_links;
create policy "edit own links" on public.profile_links for update
  using (user_id = auth.uid() and public.can_post()) with check (user_id = auth.uid() and public.can_post());

drop policy if exists "likes are public" on public.feed_likes;
create policy "likes are public" on public.feed_likes for select using (
  public.is_admin() or exists (select 1 from public.feed_posts p where p.id = feed_likes.post_id and not p.is_hidden));
drop policy if exists "like posts" on public.feed_likes;
create policy "like posts" on public.feed_likes for insert with check (
  public.can_post() and exists (select 1 from public.feed_posts p where p.id = feed_likes.post_id and not p.is_hidden));

drop policy if exists "read visible comments" on public.feed_comments;
create policy "read visible comments" on public.feed_comments for select using (
  public.is_admin() or (
    (not is_hidden or author_id = auth.uid()) and exists
      (select 1 from public.feed_posts p where p.id = feed_comments.post_id and not p.is_hidden)));

drop policy if exists "read visible replies" on public.forum_posts;
create policy "read visible replies" on public.forum_posts for select using (
  public.is_admin() or (
    (not is_hidden or author_id = auth.uid()) and exists
      (select 1 from public.forum_threads t where t.id = forum_posts.thread_id and not t.is_hidden)));
drop policy if exists "edit own replies" on public.forum_posts;
create policy "edit own replies" on public.forum_posts for update using (
  author_id = auth.uid() and public.can_post() and exists
    (select 1 from public.forum_threads t where t.id = forum_posts.thread_id and not t.is_hidden and not t.is_locked))
  with check (author_id = auth.uid() and public.can_post() and exists
    (select 1 from public.forum_threads t where t.id = forum_posts.thread_id and not t.is_hidden and not t.is_locked));

create or replace function public.thumb_target_ok(p_type text, p_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select case p_type
    when 'comment' then exists (select 1 from public.feed_comments c join public.feed_posts p on p.id = c.post_id
      where c.id = p_id and not c.is_hidden and not p.is_hidden)
    when 'thread' then exists (select 1 from public.forum_threads where id = p_id and not is_hidden)
    when 'reply' then exists (select 1 from public.forum_posts r join public.forum_threads t on t.id = r.thread_id
      where r.id = p_id and not r.is_hidden and not t.is_hidden)
    when 'recipe' then exists (select 1 from public.shared_recipes where id = p_id and not is_hidden)
    else false end;
$$;
revoke all on function public.thumb_target_ok(text, uuid) from public;
grant execute on function public.thumb_target_ok(text, uuid) to anon, authenticated;
drop policy if exists "thumbs are public" on public.thumbs;
create policy "thumbs are public" on public.thumbs for select using (
  public.is_admin() or public.thumb_target_ok(target_type, target_id));

-- Serialize same-author posting checks; the trigger's volatile queries observe
-- prior commits at READ COMMITTED. Test concurrent requests on staging.
create or replace function public.rate_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare recent boolean;
begin
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text || ':' || tg_table_name, 0));
  execute format('select exists (select 1 from %I.%I where author_id = $1 and created_at > clock_timestamp() - $2::interval)',
    tg_table_schema, tg_table_name) into recent using auth.uid(), (tg_argv[0] || ' seconds');
  if recent then raise exception 'You''re posting too fast. Please wait a few seconds and try again.' using errcode = 'P0001'; end if;
  return new;
end $$;

create index if not exists reports_reporter_created on public.reports (reporter_id, created_at desc);
-- Reconciled: one throttle, not two. report_limits() from 202612180001 keeps its
-- rules (no duplicate open report; 5 per 10 minutes; 30 per day) and gains the
-- per-reporter advisory lock, so parallel requests can't slip past the count.
create or replace function public.report_limits() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Not signed in' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text || ':reports', 0));
  if exists (select 1 from public.reports where reporter_id = auth.uid() and target_type = new.target_type
             and target_id = new.target_id and resolved_at is null) then
    raise exception 'You''ve already reported this. We''ll take a look.' using errcode = 'P0001';
  end if;
  if (select count(*) from public.reports where reporter_id = auth.uid() and created_at > clock_timestamp() - interval '10 minutes') >= 5
     or (select count(*) from public.reports where reporter_id = auth.uid() and created_at > clock_timestamp() - interval '1 day') >= 30 then
    raise exception 'You''ve sent a lot of reports. Please wait a while before sending more.' using errcode = 'P0001';
  end if;
  return new;
end $$;
drop trigger if exists reports_throttle on public.reports;
drop function if exists public.limit_reports();

drop policy if exists "media: replace own files" on storage.objects;
-- Reconciled: a replaced file must also stay in one of the four upload folders.
create policy "media: replace own files" on storage.objects for update to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text and public.can_post())
  with check (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text
              and (storage.foldername(name))[2] in ('avatar', 'banner', 'feed', 'recipes') and public.can_post());

-- Don't delete auth records while their uploaded objects remain; use Storage
-- API to remove actual files, rather than deleting storage metadata in SQL.
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Not signed in' using errcode = '42501'; end if;
  if exists (select 1 from storage.objects where bucket_id = 'media'
    and split_part(name, '/', 1) = auth.uid()::text) then
    raise exception 'Uploaded files remain. Retry account deletion.';
  end if;
  delete from auth.users where id = auth.uid();
end $$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
-- Validate user-provided image references, not the existing stored rows.
-- This does NOT make the bucket private.
create or replace function public.owned_media_paths(paths text[], owner_id uuid) returns boolean
language sql immutable set search_path = '' as $$
  select not exists (
    select 1 from unnest(paths) p
    where p is null or owner_id is null or split_part(p, '/', 1) <> owner_id::text
      or p !~ '^[0-9a-fA-F-]+/[A-Za-z0-9_-]+(/[A-Za-z0-9_-]+)*[.](jpg|jpeg|png|webp)$'
  );
$$;
create or replace function public.validate_media_refs() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_table_name = 'profiles' then
    if not public.owned_media_paths(array_remove(array[new.avatar_path, new.banner_path], null), new.id) then
      raise exception 'Invalid profile media reference';
    end if;
  elsif tg_table_name = 'feed_posts' then
    if not public.owned_media_paths(new.images, new.author_id) then raise exception 'Invalid post media reference'; end if;
  elsif tg_table_name = 'shared_recipes' then
    if not public.owned_media_paths(new.photos, new.author_id) then raise exception 'Invalid recipe media reference'; end if;
  end if;
  return new;
end $$;
drop trigger if exists validate_profile_media on public.profiles;
create trigger validate_profile_media before insert or update of avatar_path, banner_path on public.profiles
  for each row execute function public.validate_media_refs();
drop trigger if exists validate_post_media on public.feed_posts;
create trigger validate_post_media before insert or update of images on public.feed_posts
  for each row execute function public.validate_media_refs();
drop trigger if exists validate_recipe_media on public.shared_recipes;
create trigger validate_recipe_media before insert or update of photos on public.shared_recipes
  for each row execute function public.validate_media_refs();
-- Reconciled: trigger functions aren't API endpoints (as in 202612180001).
revoke execute on function public.report_limits(), public.validate_media_refs(), public.rate_limit()
  from public, anon, authenticated;
commit;
