-- Fresh install: run this whole file once. It is the base schema followed by
-- verbatim copies of every file in supabase/migrations/, in order.
-- Live project: don't rerun this file. Apply only the migrations it hasn't had
-- yet, in order, on staging first (see supabase/migrations/README.md).
-- ═══════════════════════════════════════════════════════════════════════
--  JPEG Alchemist CookBook: database schema for Supabase
--
--  Run this once in your Supabase project: Dashboard → SQL Editor → New
--  query → paste this whole file → Run. It is safe to run again; it only
--  creates what's missing and replaces functions and policies.
--
--  What it sets up:
--    profiles          one per account: username, About me, avatar, banner, theme
--    profile_links     the link-tree on each profile
--    user_data         synced drafts, favourites and lens list (private)
--    shared_recipes    recipes members publish for everyone
--    feed_posts        the image timeline, with feed_likes and feed_comments
--    thumbs            thumbs up on comments, threads, replies and shared recipes
--    forum_*           categories, threads and replies (incl. "Places to shoot")
--    reports           content reports for moderation / takedown requests
--    media bucket      public image storage; each user writes only to their own folder
--
--  Security model: Row Level Security on every table. Anyone can read public
--  content; only signed-in, non-banned users can post; people can only change
--  their own things; moderation flags can only be changed by admins through
--  the moderate() function. Make yourself admin after signing up:
--    update public.profiles set is_admin = true where username = 'your_name';
-- ═══════════════════════════════════════════════════════════════════════

create extension if not exists citext;
create extension if not exists pgcrypto;

-- ── Helpers ─────────────────────────────────────────────────────────────

create table if not exists public.profiles (
  id                uuid primary key references auth.users (id) on delete cascade,
  username          citext not null unique check (username ~ '^[A-Za-z0-9_]{3,24}$'),
  display_name      text check (char_length(display_name) <= 60),
  bio               text check (char_length(bio) <= 1500),
  camera            text check (char_length(camera) <= 60),
  location          text check (char_length(location) <= 80),
  avatar_path       text check (char_length(avatar_path) <= 300),
  banner_path       text check (char_length(banner_path) <= 300),
  theme             text not null default 'midnight'
                    check (theme in ('midnight', 'darkroom', 'velvia', 'chrome', 'acros', 'astia')),
  is_admin          boolean not null default false,
  is_banned         boolean not null default false,
  terms_version     text,
  accepted_terms_at timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and is_admin);
$$;

create or replace function public.can_post() returns boolean
language sql stable security definer set search_path = public as $$
  select auth.uid() is not null
     and exists (select 1 from public.profiles where id = auth.uid() and not is_banned);
$$;

-- Stamp the author and timestamps server-side so they can't be spoofed.
create or replace function public.stamp_author() returns trigger
language plpgsql set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    new.author_id := auth.uid();
    new.created_at := now();
  else
    -- author_id can't be changed by users (no column grant); it may only become
    -- null when the author's account is deleted.
    if new.author_id is not null then new.author_id := old.author_id; end if;
    new.created_at := old.created_at;
  end if;
  return new;
end $$;

-- Simple flood protection: one new row per author per N seconds (tg_argv[0]).
create or replace function public.rate_limit() returns trigger
language plpgsql security definer set search_path = public as $$
declare recent boolean;
begin
  execute format('select exists (select 1 from %I.%I where author_id = $1 and created_at > now() - $2::interval)',
                 tg_table_schema, tg_table_name)
    into recent using auth.uid(), (tg_argv[0] || ' seconds');
  if recent then
    raise exception 'You''re posting too fast. Please wait a few seconds and try again.' using errcode = 'P0001';
  end if;
  return new;
end $$;

create or replace function public.touch_updated() returns trigger
language plpgsql as $$ begin new.updated_at := now(); return new; end $$;

-- Set edited_at when the user-written text changes (not on counter or moderation updates).
create or replace function public.mark_edited() returns trigger
language plpgsql as $$
declare a jsonb := to_jsonb(old); b jsonb := to_jsonb(new);
begin
  if a->'title' is distinct from b->'title' or a->'body' is distinct from b->'body'
     or a->'caption' is distinct from b->'caption' then
    new.edited_at := now();
  end if;
  return new;
end $$;

-- ── Profiles ────────────────────────────────────────────────────────────

-- Create a profile automatically when someone signs up. The sign-up form
-- passes username, terms_version and accepted_terms in the user metadata.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  wanted text := new.raw_user_meta_data ->> 'username';
  name text;
  n int := 0;
begin
  if wanted is null or wanted !~ '^[A-Za-z0-9_]{3,24}$' then
    wanted := 'user_' || substr(replace(new.id::text, '-', ''), 1, 8);
  end if;
  name := wanted;
  while exists (select 1 from public.profiles where username = name::citext) loop
    n := n + 1;
    name := left(wanted, 20) || '_' || n;
  end loop;
  insert into public.profiles (id, username, display_name, terms_version, accepted_terms_at)
  values (new.id, name, nullif(left(coalesce(new.raw_user_meta_data ->> 'display_name', ''), 60), ''),
          new.raw_user_meta_data ->> 'terms_version',
          case when (new.raw_user_meta_data ->> 'accepted_terms') = 'true' then now() end);
  insert into public.user_data (user_id) values (new.id) on conflict do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

drop trigger if exists profiles_touch on public.profiles;
create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated();

alter table public.profiles enable row level security;
revoke all on public.profiles from anon, authenticated;
grant select (id, username, display_name, bio, camera, location, avatar_path, banner_path, theme,
              is_admin, is_banned, created_at) on public.profiles to anon, authenticated;
grant update (username, display_name, bio, camera, location, avatar_path, banner_path, theme)
  on public.profiles to authenticated;

drop policy if exists "profiles are public" on public.profiles;
create policy "profiles are public" on public.profiles for select using (true);
drop policy if exists "edit own profile" on public.profiles;
create policy "edit own profile" on public.profiles for update
  using (id = auth.uid()) with check (id = auth.uid());

-- ── Link tree ───────────────────────────────────────────────────────────

create table if not exists public.profile_links (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles (id) on delete cascade,
  label      text not null check (char_length(label) between 1 and 60),
  url        text not null check (char_length(url) <= 500 and url ~* '^https?://[^\s]+$'),
  position   int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists profile_links_user on public.profile_links (user_id, position);

create or replace function public.limit_links() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.user_id := auth.uid();
  if (select count(*) from public.profile_links where user_id = new.user_id) >= 25 then
    raise exception 'A profile can have up to 25 links.' using errcode = 'P0001';
  end if;
  return new;
end $$;
drop trigger if exists profile_links_limit on public.profile_links;
create trigger profile_links_limit before insert on public.profile_links
  for each row execute function public.limit_links();

alter table public.profile_links enable row level security;
revoke all on public.profile_links from anon, authenticated;
grant select on public.profile_links to anon, authenticated;
grant insert (label, url, position), update (label, url, position), delete on public.profile_links to authenticated;
drop policy if exists "links are public" on public.profile_links;
create policy "links are public" on public.profile_links for select using (true);
drop policy if exists "add own links" on public.profile_links;
create policy "add own links" on public.profile_links for insert with check (public.can_post());
drop policy if exists "edit own links" on public.profile_links;
create policy "edit own links" on public.profile_links for update using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "delete own links" on public.profile_links;
create policy "delete own links" on public.profile_links for delete using (user_id = auth.uid());

-- ── Synced personal data (private) ─────────────────────────────────────

create table if not exists public.user_data (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  favourites jsonb not null default '[]' check (jsonb_typeof(favourites) = 'array'),
  drafts     jsonb not null default '[]' check (jsonb_typeof(drafts) = 'array' and pg_column_size(drafts) < 2000000),
  lenses     jsonb not null default '[]' check (jsonb_typeof(lenses) = 'array'),
  deleted    jsonb not null default '[]' check (jsonb_typeof(deleted) = 'array'),
  updated_at timestamptz not null default now()
);
-- (for projects set up with an earlier version of this file)
alter table public.user_data add column if not exists deleted jsonb not null default '[]';
drop trigger if exists user_data_touch on public.user_data;
create trigger user_data_touch before update on public.user_data
  for each row execute function public.touch_updated();

alter table public.user_data enable row level security;
revoke all on public.user_data from anon, authenticated;
grant select, insert (user_id, favourites, drafts, lenses, deleted), update (favourites, drafts, lenses, deleted) on public.user_data to authenticated;
drop policy if exists "own data only" on public.user_data;
create policy "own data only" on public.user_data for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ── Shared recipes ──────────────────────────────────────────────────────

create table if not exists public.shared_recipes (
  id              uuid primary key default gen_random_uuid(),
  author_id       uuid references public.profiles (id) on delete cascade,
  source_id       text not null check (char_length(source_id) <= 120),
  name            text not null check (char_length(name) between 1 and 80),
  film_simulation text check (char_length(film_simulation) <= 40),
  recipe          jsonb not null check (jsonb_typeof(recipe) = 'object' and pg_column_size(recipe) < 100000),
  photos          text[] not null default '{}' check (coalesce(array_length(photos, 1), 0) <= 8),
  is_hidden       boolean not null default false,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (author_id, source_id)
);
create index if not exists shared_recipes_recent on public.shared_recipes (created_at desc);

drop trigger if exists shared_recipes_author on public.shared_recipes;
create trigger shared_recipes_author before insert or update on public.shared_recipes
  for each row execute function public.stamp_author();
drop trigger if exists shared_recipes_touch on public.shared_recipes;
create trigger shared_recipes_touch before update on public.shared_recipes
  for each row execute function public.touch_updated();
drop trigger if exists shared_recipes_rate on public.shared_recipes;
create trigger shared_recipes_rate before insert on public.shared_recipes
  for each row execute function public.rate_limit('10');

alter table public.shared_recipes enable row level security;
revoke all on public.shared_recipes from anon, authenticated;
grant select on public.shared_recipes to anon, authenticated;
grant insert (source_id, name, film_simulation, recipe, photos),
      update (name, film_simulation, recipe, photos), delete on public.shared_recipes to authenticated;
drop policy if exists "read visible recipes" on public.shared_recipes;
create policy "read visible recipes" on public.shared_recipes for select
  using (not is_hidden or author_id = auth.uid() or public.is_admin());
drop policy if exists "share recipes" on public.shared_recipes;
create policy "share recipes" on public.shared_recipes for insert with check (public.can_post());
drop policy if exists "edit own recipes" on public.shared_recipes;
create policy "edit own recipes" on public.shared_recipes for update
  using (author_id = auth.uid() and public.can_post()) with check (author_id = auth.uid());
drop policy if exists "delete own recipes" on public.shared_recipes;
create policy "delete own recipes" on public.shared_recipes for delete using (author_id = auth.uid());

-- ── Timeline feed ───────────────────────────────────────────────────────

create table if not exists public.feed_posts (
  id            uuid primary key default gen_random_uuid(),
  author_id     uuid references public.profiles (id) on delete cascade,
  caption       text not null default '' check (char_length(caption) <= 2200),
  images        text[] not null check (coalesce(array_length(images, 1), 0) between 1 and 4),
  recipe_ref    text check (char_length(recipe_ref) <= 120),
  recipe_name   text check (char_length(recipe_name) <= 80),
  like_count    int not null default 0,
  comment_count int not null default 0,
  is_hidden     boolean not null default false,
  created_at    timestamptz not null default now(),
  edited_at     timestamptz
);
create index if not exists feed_recent on public.feed_posts (created_at desc);
create index if not exists feed_author on public.feed_posts (author_id, created_at desc);

create table if not exists public.feed_likes (
  post_id    uuid not null references public.feed_posts (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

create table if not exists public.feed_comments (
  id         uuid primary key default gen_random_uuid(),
  post_id    uuid not null references public.feed_posts (id) on delete cascade,
  author_id  uuid references public.profiles (id) on delete cascade,
  body       text not null check (char_length(body) between 1 and 1000),
  is_hidden  boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists feed_comments_post on public.feed_comments (post_id, created_at);

drop trigger if exists feed_posts_author on public.feed_posts;
create trigger feed_posts_author before insert or update on public.feed_posts
  for each row execute function public.stamp_author();
drop trigger if exists feed_posts_edited on public.feed_posts;
create trigger feed_posts_edited before update on public.feed_posts
  for each row execute function public.mark_edited();
drop trigger if exists feed_posts_rate on public.feed_posts;
create trigger feed_posts_rate before insert on public.feed_posts
  for each row execute function public.rate_limit('20');
drop trigger if exists feed_comments_author on public.feed_comments;
create trigger feed_comments_author before insert or update on public.feed_comments
  for each row execute function public.stamp_author();
drop trigger if exists feed_comments_rate on public.feed_comments;
create trigger feed_comments_rate before insert on public.feed_comments
  for each row execute function public.rate_limit('5');

create or replace function public.feed_counts() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_table_name = 'feed_likes' then
    update public.feed_posts set like_count = (select count(*) from public.feed_likes where post_id = coalesce(new.post_id, old.post_id))
      where id = coalesce(new.post_id, old.post_id);
  else
    update public.feed_posts set comment_count = (select count(*) from public.feed_comments where post_id = coalesce(new.post_id, old.post_id) and not is_hidden)
      where id = coalesce(new.post_id, old.post_id);
  end if;
  return null;
end $$;
drop trigger if exists feed_likes_count on public.feed_likes;
create trigger feed_likes_count after insert or delete on public.feed_likes
  for each row execute function public.feed_counts();
drop trigger if exists feed_comments_count on public.feed_comments;
create trigger feed_comments_count after insert or delete or update of is_hidden on public.feed_comments
  for each row execute function public.feed_counts();

create or replace function public.like_self() returns trigger
language plpgsql as $$ begin new.user_id := auth.uid(); return new; end $$;
drop trigger if exists feed_likes_self on public.feed_likes;
create trigger feed_likes_self before insert on public.feed_likes
  for each row execute function public.like_self();

alter table public.feed_posts enable row level security;
alter table public.feed_likes enable row level security;
alter table public.feed_comments enable row level security;
revoke all on public.feed_posts, public.feed_likes, public.feed_comments from anon, authenticated;
grant select on public.feed_posts, public.feed_likes, public.feed_comments to anon, authenticated;
grant insert (caption, images, recipe_ref, recipe_name), update (caption, recipe_ref, recipe_name), delete
  on public.feed_posts to authenticated;
grant insert (post_id), delete on public.feed_likes to authenticated;
grant insert (post_id, body), delete on public.feed_comments to authenticated;

drop policy if exists "read visible posts" on public.feed_posts;
create policy "read visible posts" on public.feed_posts for select
  using (not is_hidden or author_id = auth.uid() or public.is_admin());
drop policy if exists "create posts" on public.feed_posts;
create policy "create posts" on public.feed_posts for insert with check (public.can_post());
drop policy if exists "edit own posts" on public.feed_posts;
create policy "edit own posts" on public.feed_posts for update
  using (author_id = auth.uid() and public.can_post()) with check (author_id = auth.uid());
drop policy if exists "delete own posts" on public.feed_posts;
create policy "delete own posts" on public.feed_posts for delete using (author_id = auth.uid() or public.is_admin());

drop policy if exists "likes are public" on public.feed_likes;
create policy "likes are public" on public.feed_likes for select using (true);
drop policy if exists "like posts" on public.feed_likes;
create policy "like posts" on public.feed_likes for insert with check (public.can_post());
drop policy if exists "unlike" on public.feed_likes;
create policy "unlike" on public.feed_likes for delete using (user_id = auth.uid());

drop policy if exists "read visible comments" on public.feed_comments;
create policy "read visible comments" on public.feed_comments for select
  using (not is_hidden or author_id = auth.uid() or public.is_admin());
drop policy if exists "comment" on public.feed_comments;
create policy "comment" on public.feed_comments for insert with check (
  public.can_post() and exists (select 1 from public.feed_posts p where p.id = post_id and not p.is_hidden));
drop policy if exists "delete own comments" on public.feed_comments;
create policy "delete own comments" on public.feed_comments for delete using (
  author_id = auth.uid() or public.is_admin()
  or exists (select 1 from public.feed_posts p where p.id = post_id and p.author_id = auth.uid()));

-- ── Forum ───────────────────────────────────────────────────────────────

create table if not exists public.forum_categories (
  id          text primary key check (id ~ '^[a-z0-9-]{2,40}$'),
  name        text not null,
  description text not null default '',
  position    int not null default 0,
  kind        text not null default 'discussion' check (kind in ('discussion', 'places')),
  admin_only  boolean not null default false
);

insert into public.forum_categories (id, name, description, position, kind, admin_only) values
  ('announcements', 'Announcements', 'News and updates about the CookBook.', 0, 'discussion', true),
  ('recipe-talk', 'Recipe talk', 'Share tweaks, compare recipes and ask how a look was made.', 1, 'discussion', false),
  ('places', 'Places to shoot', 'Locations with photographic value: where, when the light is best, and what to bring.', 2, 'places', false),
  ('critique', 'Show & critique', 'Post your shots and get friendly, useful feedback.', 3, 'discussion', false),
  ('gear', 'Gear & lenses', 'Bodies, lenses, adapters and everything in the bag.', 4, 'discussion', false),
  ('help', 'Help & questions', 'Stuck on a setting or the app? Ask here.', 5, 'discussion', false),
  ('general', 'General', 'Everything else photographic.', 6, 'discussion', false)
on conflict (id) do nothing;

create table if not exists public.forum_threads (
  id              uuid primary key default gen_random_uuid(),
  category_id     text not null references public.forum_categories (id),
  author_id       uuid references public.profiles (id) on delete set null,
  title           text not null check (char_length(title) between 3 and 140),
  body            text not null check (char_length(body) between 1 and 10000),
  place_name      text check (char_length(place_name) <= 100),
  place_region    text check (char_length(place_region) <= 100),
  place_best_time text check (char_length(place_best_time) <= 100),
  place_map_url   text check (char_length(place_map_url) <= 500 and place_map_url ~* '^https?://[^\s]+$'),
  reply_count     int not null default 0,
  last_post_at    timestamptz not null default now(),
  is_pinned       boolean not null default false,
  is_locked       boolean not null default false,
  is_hidden       boolean not null default false,
  created_at      timestamptz not null default now(),
  edited_at       timestamptz
);
create index if not exists forum_threads_cat on public.forum_threads (category_id, is_pinned desc, last_post_at desc);

create table if not exists public.forum_posts (
  id         uuid primary key default gen_random_uuid(),
  thread_id  uuid not null references public.forum_threads (id) on delete cascade,
  author_id  uuid references public.profiles (id) on delete set null,
  body       text not null check (char_length(body) between 1 and 10000),
  is_hidden  boolean not null default false,
  created_at timestamptz not null default now(),
  edited_at  timestamptz
);
create index if not exists forum_posts_thread on public.forum_posts (thread_id, created_at);

drop trigger if exists forum_threads_author on public.forum_threads;
create trigger forum_threads_author before insert or update on public.forum_threads
  for each row execute function public.stamp_author();
drop trigger if exists forum_threads_rate on public.forum_threads;
create trigger forum_threads_rate before insert on public.forum_threads
  for each row execute function public.rate_limit('30');
drop trigger if exists forum_posts_author on public.forum_posts;
create trigger forum_posts_author before insert or update on public.forum_posts
  for each row execute function public.stamp_author();
drop trigger if exists forum_posts_rate on public.forum_posts;
create trigger forum_posts_rate before insert on public.forum_posts
  for each row execute function public.rate_limit('10');

drop trigger if exists forum_threads_edited on public.forum_threads;
create trigger forum_threads_edited before update on public.forum_threads
  for each row execute function public.mark_edited();
drop trigger if exists forum_posts_edited on public.forum_posts;
create trigger forum_posts_edited before update on public.forum_posts
  for each row execute function public.mark_edited();

create or replace function public.thread_counts() returns trigger
language plpgsql security definer set search_path = public as $$
declare t uuid := coalesce(new.thread_id, old.thread_id);
begin
  update public.forum_threads set
    reply_count = (select count(*) from public.forum_posts where thread_id = t and not is_hidden),
    last_post_at = greatest(created_at, coalesce((select max(created_at) from public.forum_posts where thread_id = t and not is_hidden), created_at))
  where id = t;
  return null;
end $$;
drop trigger if exists forum_posts_count on public.forum_posts;
create trigger forum_posts_count after insert or delete or update of is_hidden on public.forum_posts
  for each row execute function public.thread_counts();

alter table public.forum_categories enable row level security;
alter table public.forum_threads enable row level security;
alter table public.forum_posts enable row level security;
revoke all on public.forum_categories, public.forum_threads, public.forum_posts from anon, authenticated;
grant select on public.forum_categories, public.forum_threads, public.forum_posts to anon, authenticated;
grant insert (category_id, title, body, place_name, place_region, place_best_time, place_map_url),
      update (title, body, place_name, place_region, place_best_time, place_map_url), delete
  on public.forum_threads to authenticated;
grant insert (thread_id, body), update (body), delete on public.forum_posts to authenticated;

drop policy if exists "categories are public" on public.forum_categories;
create policy "categories are public" on public.forum_categories for select using (true);

drop policy if exists "read visible threads" on public.forum_threads;
create policy "read visible threads" on public.forum_threads for select
  using (not is_hidden or author_id = auth.uid() or public.is_admin());
drop policy if exists "start threads" on public.forum_threads;
create policy "start threads" on public.forum_threads for insert with check (
  public.can_post() and exists (select 1 from public.forum_categories c
                                where c.id = category_id and (not c.admin_only or public.is_admin())));
drop policy if exists "edit own threads" on public.forum_threads;
create policy "edit own threads" on public.forum_threads for update
  using (author_id = auth.uid() and public.can_post() and not is_locked) with check (author_id = auth.uid());
drop policy if exists "delete own threads" on public.forum_threads;
create policy "delete own threads" on public.forum_threads for delete using (author_id = auth.uid() or public.is_admin());

drop policy if exists "read visible replies" on public.forum_posts;
create policy "read visible replies" on public.forum_posts for select
  using (not is_hidden or author_id = auth.uid() or public.is_admin());
drop policy if exists "reply" on public.forum_posts;
create policy "reply" on public.forum_posts for insert with check (
  public.can_post() and exists (select 1 from public.forum_threads t
                                where t.id = thread_id and not t.is_locked and not t.is_hidden));
drop policy if exists "edit own replies" on public.forum_posts;
create policy "edit own replies" on public.forum_posts for update
  using (author_id = auth.uid() and public.can_post()) with check (author_id = auth.uid());
drop policy if exists "delete own replies" on public.forum_posts;
create policy "delete own replies" on public.forum_posts for delete using (author_id = auth.uid() or public.is_admin());

-- ── Thumbs up ───────────────────────────────────────────────────────────
-- Thumbs up on feed comments, forum threads, forum replies and shared recipes.
-- (Photo posts in the feed use feed_likes, shown as a thumbs up too.)

create table if not exists public.thumbs (
  target_type text not null check (target_type in ('comment', 'thread', 'reply', 'recipe')),
  target_id   uuid not null,
  user_id     uuid not null references public.profiles (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (target_type, target_id, user_id)
);
create index if not exists thumbs_user on public.thumbs (user_id, target_type);

alter table public.feed_comments  add column if not exists thumbs_count int not null default 0;
alter table public.forum_threads  add column if not exists thumbs_count int not null default 0;
alter table public.forum_posts    add column if not exists thumbs_count int not null default 0;
alter table public.shared_recipes add column if not exists thumbs_count int not null default 0;

-- Only visible things can get a thumbs up.
create or replace function public.thumb_target_ok(p_type text, p_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select case p_type
    when 'comment' then exists (select 1 from public.feed_comments  where id = p_id and not is_hidden)
    when 'thread'  then exists (select 1 from public.forum_threads  where id = p_id and not is_hidden)
    when 'reply'   then exists (select 1 from public.forum_posts    where id = p_id and not is_hidden)
    when 'recipe'  then exists (select 1 from public.shared_recipes where id = p_id and not is_hidden)
    else false end;
$$;
revoke all on function public.thumb_target_ok(text, uuid) from public;
grant execute on function public.thumb_target_ok(text, uuid) to anon, authenticated;

drop trigger if exists thumbs_self on public.thumbs;
create trigger thumbs_self before insert on public.thumbs
  for each row execute function public.like_self();

-- Keep each item's thumbs_count up to date.
create or replace function public.thumb_counts() returns trigger
language plpgsql security definer set search_path = public as $$
declare tt text := coalesce(new.target_type, old.target_type); ti uuid := coalesce(new.target_id, old.target_id);
        n int := (select count(*) from public.thumbs where target_type = tt and target_id = ti);
begin
  case tt
    when 'comment' then update public.feed_comments  set thumbs_count = n where id = ti;
    when 'thread'  then update public.forum_threads  set thumbs_count = n where id = ti;
    when 'reply'   then update public.forum_posts    set thumbs_count = n where id = ti;
    when 'recipe'  then update public.shared_recipes set thumbs_count = n where id = ti;
  end case;
  return null;
end $$;
drop trigger if exists thumbs_count on public.thumbs;
create trigger thumbs_count after insert or delete on public.thumbs
  for each row execute function public.thumb_counts();

-- Remove thumbs when the thing they were on is deleted.
create or replace function public.thumbs_cleanup() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  delete from public.thumbs where target_type = tg_argv[0] and target_id = old.id;
  return null;
end $$;
drop trigger if exists feed_comments_thumbs_cleanup on public.feed_comments;
create trigger feed_comments_thumbs_cleanup after delete on public.feed_comments
  for each row execute function public.thumbs_cleanup('comment');
drop trigger if exists forum_threads_thumbs_cleanup on public.forum_threads;
create trigger forum_threads_thumbs_cleanup after delete on public.forum_threads
  for each row execute function public.thumbs_cleanup('thread');
drop trigger if exists forum_posts_thumbs_cleanup on public.forum_posts;
create trigger forum_posts_thumbs_cleanup after delete on public.forum_posts
  for each row execute function public.thumbs_cleanup('reply');
drop trigger if exists shared_recipes_thumbs_cleanup on public.shared_recipes;
create trigger shared_recipes_thumbs_cleanup after delete on public.shared_recipes
  for each row execute function public.thumbs_cleanup('recipe');

alter table public.thumbs enable row level security;
revoke all on public.thumbs from anon, authenticated;
grant select on public.thumbs to anon, authenticated;
grant insert (target_type, target_id), delete on public.thumbs to authenticated;
drop policy if exists "thumbs are public" on public.thumbs;
create policy "thumbs are public" on public.thumbs for select using (true);
drop policy if exists "give thumbs up" on public.thumbs;
create policy "give thumbs up" on public.thumbs for insert
  with check (public.can_post() and public.thumb_target_ok(target_type, target_id));
drop policy if exists "take back thumbs up" on public.thumbs;
create policy "take back thumbs up" on public.thumbs for delete using (user_id = auth.uid());

-- ── Reports and moderation ──────────────────────────────────────────────

create table if not exists public.reports (
  id          uuid primary key default gen_random_uuid(),
  reporter_id uuid references auth.users (id) on delete set null,
  target_type text not null check (target_type in ('thread', 'reply', 'post', 'comment', 'recipe', 'profile')),
  target_id   uuid not null,
  reason      text not null check (reason in ('spam', 'harassment', 'illegal', 'copyright', 'nudity', 'privacy', 'other')),
  details     text check (char_length(details) <= 2000),
  created_at  timestamptz not null default now(),
  resolved_at timestamptz,
  resolution  text check (char_length(resolution) <= 500)
);

create or replace function public.report_self() returns trigger
language plpgsql as $$ begin new.reporter_id := auth.uid(); new.created_at := now(); return new; end $$;
drop trigger if exists reports_self on public.reports;
create trigger reports_self before insert on public.reports
  for each row execute function public.report_self();

alter table public.reports enable row level security;
revoke all on public.reports from anon, authenticated;
grant insert (target_type, target_id, reason, details) on public.reports to authenticated;
grant select on public.reports to authenticated;
drop policy if exists "file reports" on public.reports;
create policy "file reports" on public.reports for insert with check (auth.uid() is not null);
drop policy if exists "admins read reports" on public.reports;
create policy "admins read reports" on public.reports for select using (public.is_admin());

-- Admin-only moderation. Actions: hide, unhide, lock, unlock, pin, unpin (threads),
-- ban, unban (profiles), resolve (reports; note goes in p_note).
create or replace function public.moderate(p_type text, p_id uuid, p_action text, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Not allowed' using errcode = '42501'; end if;
  if p_type = 'report' and p_action = 'resolve' then
    update public.reports set resolved_at = now(), resolution = left(p_note, 500) where id = p_id;
  elsif p_type = 'profile' and p_action in ('ban', 'unban') then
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

-- Record acceptance of a new version of the Terms.
create or replace function public.accept_terms(p_version text) returns void
language sql security definer set search_path = public as $$
  update public.profiles set terms_version = left(p_version, 20), accepted_terms_at = now() where id = auth.uid();
$$;
revoke all on function public.accept_terms(text) from public, anon;
grant execute on function public.accept_terms(text) to authenticated;

-- The signed-in user's own consent record (not public).
create or replace function public.my_terms() returns table (terms_version text, accepted_terms_at timestamptz)
language sql stable security definer set search_path = public as $$
  select terms_version, accepted_terms_at from public.profiles where id = auth.uid();
$$;
revoke all on function public.my_terms() from public, anon;
grant execute on function public.my_terms() to authenticated;

-- Right to erasure: deletes the account and everything that cascades from it.
-- Forum threads and replies stay but lose their author ("[deleted]").
-- The app removes the user's uploaded files from storage before calling this.
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = public, auth as $$
begin
  if auth.uid() is null then raise exception 'Not signed in' using errcode = '42501'; end if;
  delete from auth.users where id = auth.uid();
end $$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- ── Image storage ───────────────────────────────────────────────────────
-- One public bucket. Files live under "<user id>/...", and only that user can
-- write, replace or delete them. Max 5 MB, JPEG/PNG/WebP only.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "media: upload to own folder" on storage.objects;
create policy "media: upload to own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text and public.can_post());
drop policy if exists "media: replace own files" on storage.objects;
create policy "media: replace own files" on storage.objects for update to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "media: delete own files" on storage.objects;
create policy "media: delete own files" on storage.objects for delete to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "media: list own files" on storage.objects;
create policy "media: list own files" on storage.objects for select to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);

-- >>> migrations/202612180001_pre_production_hardening.sql (verbatim copy; edit the migration file, then re-copy)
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
-- <<< end migrations/202612180001_pre_production_hardening.sql

-- >>> migrations/202612190001_community_hardening.sql (verbatim copy; edit the migration file, then re-copy)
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
-- <<< end migrations/202612190001_community_hardening.sql

-- >>> migrations/202612210001_media_read_policy.sql (verbatim copy; edit the migration file, then re-copy)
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
-- <<< end migrations/202612210001_media_read_policy.sql

-- >>> migrations/202612210002_private_media_and_upload_gateway.sql (verbatim copy; edit the migration file, then re-copy)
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
-- <<< end migrations/202612210002_private_media_and_upload_gateway.sql

-- >>> migrations/202612220001_media_hardening.sql (verbatim copy; edit the migration file, then re-copy)
-- Media hardening (pre-staging round).
-- ROLLOUT ORDER: apply after 202612210001 and BEFORE deploying the new
-- functions and site, and before 202612210002 (the new functions call
-- media_visible_many and media_reserve_upload). It's additive for the site on
-- main: that site shows photos by public URL and never signs, and the bucket
-- stays public until 202612210002. The filename sorts after 202612210002
-- because it was written later; tests/db/run.sh checks both orders.
--
-- 1. Server-enforced signed URL lifetime. Browsers can no longer sign media
--    URLs themselves (Storage's sign operations fail row-level security for
--    anon and authenticated). The media-sign Edge Function checks visibility
--    as the caller with media_visible_many() and signs with the secret key and
--    a fixed 15-minute lifetime. Owners and visitors still list, read and
--    delete exactly what they could before.
-- 2. Atomic per-account upload quotas. media_reserve_upload() runs under an
--    advisory lock, so concurrent uploads can't both pass the same check.
--    Called only by the media-upload function (service_role).
-- 3. Orphan detection and a private quarantine bucket. media_orphans() lists
--    unreferenced files; media_not_public() lists files a visitor couldn't
--    see (for the tier-3 rollback). Both are service_role only. Nothing here
--    deletes or moves a file: the media-janitor function does, and only when
--    asked (report-only by default).
--
-- Needs Storage's operation helpers (storage.allow_any_operation), present on
-- current Supabase Storage. The migration stops with an error if they're missing.
begin;

do $$ begin
  if to_regprocedure('storage.allow_any_operation(text[])') is null then
    raise exception 'storage.allow_any_operation() is missing: this Storage version is too old for 202612220001';
  end if;
end $$;

-- ── Visibility, split so the visitor rule can be used on its own ─────────
-- What anyone (signed in or not) may see: a current avatar or banner, or an
-- image of a post or recipe that isn't hidden.
create or replace function public.media_public(p_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select case
    when p_name is null then false
    when split_part(p_name, '/', 2) in ('avatar', 'banner') then exists (
      select 1 from public.profiles where avatar_path = p_name or banner_path = p_name)
    when split_part(p_name, '/', 2) = 'feed' then exists (
      select 1 from public.feed_posts where images @> array[p_name] and not is_hidden)
    when split_part(p_name, '/', 2) = 'recipes' then exists (
      select 1 from public.shared_recipes where photos @> array[p_name] and not is_hidden)
    else false
  end;
$$;
revoke all on function public.media_public(text) from public, anon, authenticated;

-- Same answers as 202612210001: the owner and (unbanned) admins always.
create or replace function public.media_visible(p_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select case
    when p_name is null then false
    when split_part(p_name, '/', 1) = auth.uid()::text then true
    when public.is_admin() then true
    else public.media_public(p_name)
  end;
$$;
revoke all on function public.media_visible(text) from public;
grant execute on function public.media_visible(text) to anon, authenticated;

-- The subset of up to 100 paths the caller may see. media-sign calls this
-- with the caller's own credentials, so auth.uid() is the caller.
create or replace function public.media_visible_many(p_names text[]) returns setof text
language plpgsql stable security definer set search_path = '' as $$
begin
  if coalesce(array_length(p_names, 1), 0) > 100 then
    raise exception 'At most 100 paths at a time' using errcode = '22023';
  end if;
  return query select distinct n from unnest(p_names) n where public.media_visible(n);
end $$;
revoke all on function public.media_visible_many(text[]) from public;
grant execute on function public.media_visible_many(text[]) to anon, authenticated;

-- ── 1. No signing from the browser ───────────────────────────────────────
drop policy if exists "media: read visible files" on storage.objects;
create policy "media: read visible files" on storage.objects for select to anon, authenticated
  using (bucket_id = 'media' and public.media_visible(name)
         and not storage.allow_any_operation(array['storage.object.sign', 'storage.object.sign_many', 'storage.object.sign_upload_url']));

-- ── 3a. Quarantine bucket: private, no uploads, owners may list and delete
--        their own quarantined files (so account deletion can empty it).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media-quarantine', 'media-quarantine', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = false;
drop policy if exists "media-quarantine: owners list own files" on storage.objects;
create policy "media-quarantine: owners list own files" on storage.objects for select to authenticated
  using (bucket_id = 'media-quarantine' and split_part(name, '/', 1) = auth.uid()::text
         and not storage.allow_any_operation(array['storage.object.sign', 'storage.object.sign_many', 'storage.object.sign_upload_url']));
drop policy if exists "media-quarantine: owners delete own files" on storage.objects;
create policy "media-quarantine: owners delete own files" on storage.objects for delete to authenticated
  using (bucket_id = 'media-quarantine' and split_part(name, '/', 1) = auth.uid()::text);

-- Account deletion: files must be gone from both buckets first.
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Not signed in' using errcode = '42501'; end if;
  if exists (select 1 from storage.objects where bucket_id in ('media', 'media-quarantine')
    and split_part(name, '/', 1) = auth.uid()::text) then
    raise exception 'Uploaded files remain. Retry account deletion.';
  end if;
  delete from auth.users where id = auth.uid();
end $$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- ── 2. Atomic upload quotas ──────────────────────────────────────────────
create table if not exists public.media_upload_reservations (
  path       text primary key,
  user_id    uuid not null references auth.users (id) on delete cascade,
  bytes      bigint not null check (bytes > 0 and bytes <= 5242880),
  status     text not null default 'pending' check (status in ('pending', 'stored')),
  created_at timestamptz not null default now()
);
create index if not exists media_upload_reservations_user on public.media_upload_reservations (user_id, created_at);
alter table public.media_upload_reservations enable row level security;   -- no policies: service_role only
revoke all on public.media_upload_reservations from public, anon, authenticated;

-- The limits, in one place. Changing them is a reviewed migration.
create or replace function public.media_quota_limits() returns table
  (per_hour int, per_day int, account_bytes bigint, project_bytes bigint)
language sql immutable set search_path = '' as $$
  select 30, 150, 50::bigint * 1024 * 1024, 900::bigint * 1024 * 1024;
$$;
revoke all on function public.media_quota_limits() from public, anon, authenticated;

-- Returns 'ok' (and records a pending reservation) or the limit that was hit:
-- 'per_hour' | 'per_day' | 'account_bytes' | 'project_bytes'.
-- One global transaction lock serialises every reservation, so the counts
-- and the insert can't interleave between concurrent requests.
create or replace function public.media_reserve_upload(p_uid uuid, p_path text, p_bytes bigint) returns text
language plpgsql security definer set search_path = '' as $$
declare
  lim record; n_hour int; n_day int; acct bigint; proj bigint;
begin
  if p_uid is null or p_path is null or split_part(p_path, '/', 1) <> p_uid::text
     or split_part(p_path, '/', 2) not in ('avatar', 'banner', 'feed', 'recipes')
     or p_bytes is null or p_bytes <= 0 or p_bytes > 5242880 then
    raise exception 'Invalid upload reservation' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('jacb:media-quota', 0));
  select * into lim from public.media_quota_limits();
  -- Forget abandoned reservations (an upload takes seconds) and old history.
  delete from public.media_upload_reservations
   where (status = 'pending' and created_at < now() - interval '15 minutes')
      or created_at < now() - interval '2 days';
  select count(*) filter (where created_at > now() - interval '1 hour'),
         count(*) filter (where created_at > now() - interval '1 day')
    into n_hour, n_day
    from public.media_upload_reservations where user_id = p_uid;
  if n_hour >= lim.per_hour then return 'per_hour'; end if;
  if n_day >= lim.per_day then return 'per_day'; end if;
  select coalesce(sum((metadata ->> 'size')::bigint), 0) into acct
    from storage.objects where bucket_id = 'media' and split_part(name, '/', 1) = p_uid::text;
  acct := acct + coalesce((select sum(bytes) from public.media_upload_reservations
                            where user_id = p_uid and status = 'pending'), 0);
  if acct + p_bytes > lim.account_bytes then return 'account_bytes'; end if;
  select coalesce(sum((metadata ->> 'size')::bigint), 0) into proj from storage.objects;
  proj := proj + coalesce((select sum(bytes) from public.media_upload_reservations where status = 'pending'), 0);
  if proj + p_bytes > lim.project_bytes then return 'project_bytes'; end if;
  insert into public.media_upload_reservations (path, user_id, bytes) values (p_path, p_uid, p_bytes);
  return 'ok';
end $$;

-- After the file is stored (its size now counts through storage.objects).
create or replace function public.media_commit_upload(p_path text) returns void
language sql security definer set search_path = '' as $$
  update public.media_upload_reservations set status = 'stored' where path = p_path;
$$;
-- After a failed store: the attempt doesn't count.
create or replace function public.media_release_upload(p_path text) returns void
language sql security definer set search_path = '' as $$
  delete from public.media_upload_reservations where path = p_path and status = 'pending';
$$;

-- ── 3b. Orphans and the visitor-invisible set ────────────────────────────
-- Files in `media` older than the grace period that nothing references: not a
-- current avatar or banner, not in any feed post (hidden ones included, for
-- moderation appeals), not in any shared recipe, and not mid-upload.
create or replace function public.media_orphans(p_grace interval default interval '24 hours', p_limit int default 500)
returns table (name text, bytes bigint, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if p_grace is null or p_grace < interval '1 hour' then
    raise exception 'Grace period must be at least 1 hour' using errcode = '22023';
  end if;
  return query
    select o.name, coalesce((o.metadata ->> 'size')::bigint, 0), o.created_at
      from storage.objects o
     where o.bucket_id = 'media'
       and o.created_at < now() - p_grace
       and not exists (select 1 from public.profiles p where p.avatar_path = o.name or p.banner_path = o.name)
       and not exists (select 1 from public.feed_posts f where f.images @> array[o.name])
       and not exists (select 1 from public.shared_recipes r where r.photos @> array[o.name])
       and not exists (select 1 from public.media_upload_reservations u where u.path = o.name and u.status = 'pending')
     order by o.created_at
     limit greatest(1, least(coalesce(p_limit, 500), 5000));
end $$;

-- Files a signed-out visitor couldn't see (tier-3 rollback quarantines these
-- before the bucket may be made public; see supabase/rollback/).
create or replace function public.media_not_public(p_limit int default 1000)
returns table (name text)
language sql stable security definer set search_path = '' as $$
  select o.name from storage.objects o
   where o.bucket_id = 'media' and not public.media_public(o.name)
   order by o.name
   limit greatest(1, least(coalesce(p_limit, 1000), 5000));
$$;

do $$
declare f text;
begin
  foreach f in array array['public.media_reserve_upload(uuid, text, bigint)', 'public.media_commit_upload(text)',
    'public.media_release_upload(text)', 'public.media_orphans(interval, int)', 'public.media_not_public(int)'] loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;

commit;
-- <<< end migrations/202612220001_media_hardening.sql
