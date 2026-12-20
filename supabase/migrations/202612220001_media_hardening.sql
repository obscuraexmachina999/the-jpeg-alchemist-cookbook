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
