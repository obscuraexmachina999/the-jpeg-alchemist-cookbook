-- ── Thumbs up ───────────────────────────────────────────────────────────
-- Thumbs up on feed comments, forum threads, forum replies and shared recipes.
-- (Photo posts in the feed use feed_likes, shown as a thumbs up too.)
-- Safe to run more than once. Also included in schema.sql.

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
