-- ── Pre-production hardening ─────────────────────────────────────────────
-- Migration 1 of 2. Upgrades a project set up with the schema on main
-- (including thumbs up). Safe to run more than once. Also appended to
-- schema.sql, so a fresh install gets the same result.
--
--  1. Media paths must point into the owner's own storage folder
--     (avatars, banners, feed images, shared-recipe photos and recipe image URLs).
--  2. Suspended members can't edit their profile, links, replies or stored files.
--  3. Shared recipes are validated on the server (fields, types, ranges, links).
--  4. Reports are throttled, and the same open report can't be filed twice.
--  5. Size caps on synced favourites, gear and deleted-draft lists.
--  6. Replies and comments of hidden threads and posts are hidden with them.
--  7. No likes on hidden posts; no edits to replies in locked threads.
--  8. Admins can't suspend other admins.
-- Existing rows are not rechecked (constraints are added NOT VALID); new and
-- changed rows must pass.

-- 1. Media ownership ------------------------------------------------------

-- A storage path the current user owns: "<their id>/<folder>/<file>".
create or replace function public.owns_media_path(p text, folder text default null) returns boolean
language sql stable as $$
  select p is null or (
    p ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/(avatar|banner|feed|recipes)/[A-Za-z0-9_-]{1,80}\.(jpg|jpeg|png|webp)$'
    and split_part(p, '/', 1) = auth.uid()::text
    and (folder is null or split_part(p, '/', 2) = folder));
$$;

create or replace function public.owns_media_paths(ps text[], folder text) returns boolean
language sql stable as $$
  select coalesce(bool_and(public.owns_media_path(x, folder) and x is not null), true) from unnest(ps) x;
$$;

drop policy if exists "edit own profile" on public.profiles;
create policy "edit own profile" on public.profiles for update
  using (id = auth.uid() and public.can_post())
  with check (id = auth.uid() and public.owns_media_path(avatar_path, 'avatar')
              and public.owns_media_path(banner_path, 'banner'));

drop policy if exists "create posts" on public.feed_posts;
create policy "create posts" on public.feed_posts for insert
  with check (public.can_post() and public.owns_media_paths(images, 'feed'));

drop policy if exists "share recipes" on public.shared_recipes;
create policy "share recipes" on public.shared_recipes for insert
  with check (public.can_post() and public.owns_media_paths(photos, 'recipes'));
drop policy if exists "edit own recipes" on public.shared_recipes;
create policy "edit own recipes" on public.shared_recipes for update
  using (author_id = auth.uid() and public.can_post())
  with check (author_id = auth.uid() and public.owns_media_paths(photos, 'recipes'));

-- 2. Suspended members ----------------------------------------------------

drop policy if exists "edit own links" on public.profile_links;
create policy "edit own links" on public.profile_links for update
  using (user_id = auth.uid() and public.can_post()) with check (user_id = auth.uid());

drop policy if exists "media: upload to own folder" on storage.objects;
create policy "media: upload to own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text
              and (storage.foldername(name))[2] in ('avatar', 'banner', 'feed', 'recipes')
              and public.can_post());
drop policy if exists "media: replace own files" on storage.objects;
create policy "media: replace own files" on storage.objects for update to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text and public.can_post())
  with check (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);

-- 3. Server-side recipe validation ----------------------------------------

create or replace function public.valid_recipe(r jsonb, owner uuid) returns boolean
language plpgsql immutable as $$
declare
  k text; v jsonb; x jsonb;
  texts  text[] := array['id','name','filmSimulation','collection','tagline','guide','whiteBalance','dynamicRange',
                         'iso','exposureCompensation','bestFor','adjustments','notes','origin','avoidNote','draftWhy',
                         'grainEffect','grainSize','colorChromeEffect','colorChromeFxBlue','fallback','sensor','processor',
                         'monochromaticColor','dRangePriority','credit','creditUrl','image','lensNote'];
  lists  text[] := array['cameras','lenses','tags','palette','contrast','goodFor','strengths','avoid','character','seeAlso','photos'];
  pairs  text[] := array['lighting','ratings'];
  blocks text[] := array['profile','compare','howto','story'];
  flags  text[] := array['base','concept','drafted'];
  nums   jsonb := '{"wbShiftRed":[-9,9],"wbShiftBlue":[-9,9],"highlight":[-2,4],"shadow":[-2,4],"color":[-4,4],
                    "sharpness":[-4,4],"clarity":[-5,5],"noiseReduction":[-4,4],"updatedAt":[0,1e14]}';
  img    text := '^https://[A-Za-z0-9.-]+/storage/v1/object/public/media/' || owner::text || '/recipes/[A-Za-z0-9_-]{1,80}\.(jpg|jpeg|png|webp)$';
begin
  if r is null or jsonb_typeof(r) <> 'object' then return false; end if;
  for k, v in select * from jsonb_each(r) loop
    if jsonb_typeof(v) = 'null' then continue; end if;
    if k = any(texts) then
      if jsonb_typeof(v) <> 'string' or char_length(v #>> '{}') > 2000 then return false; end if;
    elsif k = any(lists) then
      if jsonb_typeof(v) <> 'array' or jsonb_array_length(v) > 30 then return false; end if;
      for x in select * from jsonb_array_elements(v) loop
        if jsonb_typeof(x) <> 'string' or char_length(x #>> '{}') > 200 then return false; end if;
      end loop;
    elsif k = any(pairs) then
      if jsonb_typeof(v) <> 'array' or jsonb_array_length(v) > 20 then return false; end if;
      for x in select * from jsonb_array_elements(v) loop
        if jsonb_typeof(x) <> 'array' or jsonb_array_length(x) <> 2
           or jsonb_typeof(x->0) <> 'string' or char_length(x->>0) > 60
           or jsonb_typeof(x->1) <> 'number' or (x->>1)::numeric not in (0, 1, 2, 3, 4, 5) then return false; end if;
      end loop;
    elsif k = any(blocks) then
      if jsonb_typeof(v) not in ('object', 'array') or char_length(v::text) > 20000 then return false; end if;
    elsif k = any(flags) then
      if jsonb_typeof(v) <> 'boolean' then return false; end if;
    elsif nums ? k then
      if jsonb_typeof(v) <> 'number' or (v #>> '{}')::numeric < (nums->k->>0)::numeric
         or (v #>> '{}')::numeric > (nums->k->>1)::numeric then return false; end if;
    else
      return false;   -- unknown field
    end if;
  end loop;
  if char_length(coalesce(r->>'name', '')) not between 1 and 80 then return false; end if;
  if r ? 'creditUrl' and jsonb_typeof(r->'creditUrl') = 'string'
     and (r->>'creditUrl') <> '' and (r->>'creditUrl') !~* '^https?://[^\s"''<>]+$' then return false; end if;
  if r ? 'image' and jsonb_typeof(r->'image') = 'string' and (r->>'image') !~ img then return false; end if;
  if jsonb_typeof(r->'photos') = 'array' then
    for x in select * from jsonb_array_elements(r->'photos') loop
      if (x #>> '{}') !~ img then return false; end if;
    end loop;
  end if;
  return true;
end $$;

alter table public.shared_recipes drop constraint if exists shared_recipes_valid;
alter table public.shared_recipes add constraint shared_recipes_valid
  check (public.valid_recipe(recipe, author_id)) not valid;

-- 4. Report throttling -----------------------------------------------------

create or replace function public.report_limits() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from public.reports where reporter_id = auth.uid() and target_type = new.target_type
             and target_id = new.target_id and resolved_at is null) then
    raise exception 'You''ve already reported this. We''ll take a look.' using errcode = 'P0001';
  end if;
  if (select count(*) from public.reports where reporter_id = auth.uid() and created_at > now() - interval '10 minutes') >= 5
     or (select count(*) from public.reports where reporter_id = auth.uid() and created_at > now() - interval '1 day') >= 30 then
    raise exception 'You''ve sent a lot of reports. Please wait a while before sending more.' using errcode = 'P0001';
  end if;
  return new;
end $$;
drop trigger if exists reports_limits on public.reports;
create trigger reports_limits before insert on public.reports
  for each row execute function public.report_limits();

-- 5. Size caps on synced lists ---------------------------------------------

alter table public.user_data drop constraint if exists user_data_sizes;
alter table public.user_data add constraint user_data_sizes check (
  pg_column_size(favourites) < 100000 and pg_column_size(lenses) < 100000 and pg_column_size(deleted) < 200000) not valid;

-- 6. Hidden threads and posts hide their replies and comments --------------
-- (Row-level security on the parent table applies inside these subqueries.)

drop policy if exists "read visible replies" on public.forum_posts;
create policy "read visible replies" on public.forum_posts for select
  using (public.is_admin() or author_id = auth.uid()
         or (not is_hidden and exists (select 1 from public.forum_threads t where t.id = thread_id)));

drop policy if exists "read visible comments" on public.feed_comments;
create policy "read visible comments" on public.feed_comments for select
  using (public.is_admin() or author_id = auth.uid()
         or (not is_hidden and exists (select 1 from public.feed_posts p where p.id = post_id)));

-- 7. Likes and locked threads ----------------------------------------------

drop policy if exists "like posts" on public.feed_likes;
create policy "like posts" on public.feed_likes for insert with check (
  public.can_post() and exists (select 1 from public.feed_posts p where p.id = post_id and not p.is_hidden));

drop policy if exists "edit own replies" on public.forum_posts;
create policy "edit own replies" on public.forum_posts for update
  using (author_id = auth.uid() and public.can_post()
         and exists (select 1 from public.forum_threads t where t.id = thread_id and not t.is_locked))
  with check (author_id = auth.uid());

-- 8. Admins can't suspend other admins ------------------------------------

create or replace function public.moderate(p_type text, p_id uuid, p_action text, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Not allowed' using errcode = '42501'; end if;
  if p_type = 'report' and p_action = 'resolve' then
    update public.reports set resolved_at = now(), resolution = left(p_note, 500) where id = p_id;
  elsif p_type = 'profile' and p_action in ('ban', 'unban') then
    if exists (select 1 from public.profiles where id = p_id and is_admin) then
      raise exception 'Admins can''t be suspended. Remove their admin role first.' using errcode = '42501';
    end if;
    update public.profiles set is_banned = (p_action = 'ban') where id = p_id and id <> auth.uid();
  elsif p_action in ('hide', 'unhide') then
    case p_type
      when 'thread'  then update public.forum_threads  set is_hidden = (p_action = 'hide') where id = p_id;
      when 'reply'   then update public.forum_posts    set is_hidden = (p_action = 'hide') where id = p_id;
      when 'post'    then update public.feed_posts     set is_hidden = (p_action = 'hide') where id = p_id;
      when 'comment' then update public.feed_comments  set is_hidden = (p_action = 'hide') where id = p_id;
      when 'recipe'  then update public.shared_recipes set is_hidden = (p_action = 'hide') where id = p_id;
      else raise exception 'Unknown type %', p_type;
    end case;
  elsif p_type = 'thread' and p_action in ('lock', 'unlock') then
    update public.forum_threads set is_locked = (p_action = 'lock') where id = p_id;
  elsif p_type = 'thread' and p_action in ('pin', 'unpin') then
    update public.forum_threads set is_pinned = (p_action = 'pin') where id = p_id;
  else
    raise exception 'Unknown action % for %', p_action, p_type;
  end if;
end $$;
revoke all on function public.moderate(text, uuid, text, text) from public, anon;
grant execute on function public.moderate(text, uuid, text, text) to authenticated;

-- 9. Supabase security advisor clean-up ------------------------------------
-- Pin the search path on small helper and trigger functions.
alter function public.touch_updated() set search_path = public;
alter function public.mark_edited() set search_path = public;
alter function public.like_self() set search_path = public;
alter function public.report_self() set search_path = public;
alter function public.owns_media_path(text, text) set search_path = public;
alter function public.owns_media_paths(text[], text) set search_path = public;
alter function public.valid_recipe(jsonb, uuid) set search_path = public;
-- Trigger functions only run as triggers; nobody needs to call them through the API.
-- (Triggers still fire: Postgres doesn't check EXECUTE when a trigger runs.)
revoke execute on function public.handle_new_user(), public.limit_links(), public.rate_limit(), public.feed_counts(),
  public.thread_counts(), public.thumb_counts(), public.thumbs_cleanup(), public.report_limits(),
  public.touch_updated(), public.mark_edited(), public.like_self(), public.report_self(), public.stamp_author()
  from public, anon, authenticated;
-- thumb_target_ok: 202612190001 grants it to anon and authenticated again,
-- because its "thumbs are public" read policy calls it for visitors too.
revoke execute on function public.thumb_target_ok(text, uuid) from public, anon;
