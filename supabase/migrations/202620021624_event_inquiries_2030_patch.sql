-- 202602201624_event_inquiries_2030_patch.sql
-- D1 / Enterprise 2030 patch:
-- - Membership detector: supporta user_id e/o auth_user_id (fail-closed)
-- - event_inquiries: campi anti-spam leggeri + dedupe_key + meta
-- - policy public insert: honeypot vuoto + source coerente

-- ============================================================
-- 1) Membership detector (patch 2030)
-- ============================================================
create or replace function public.is_restaurant_member(rid uuid, uid uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  t regclass;
  ok boolean;
  has_user_id boolean;
  has_auth_user_id boolean;
begin
  if rid is null or uid is null then
    return false;
  end if;

  -- 1) restaurant_members
  t := to_regclass('public.restaurant_members');
  if t is not null then
    select exists(
      select 1 from pg_attribute
      where attrelid = t and attname = 'user_id' and attisdropped = false
    ) into has_user_id;

    select exists(
      select 1 from pg_attribute
      where attrelid = t and attname = 'auth_user_id' and attisdropped = false
    ) into has_auth_user_id;

    if has_user_id and has_auth_user_id then
      execute format(
        'select exists(select 1 from %s where restaurant_id = $1 and (user_id = $2 or auth_user_id = $2))',
        t
      ) into ok using rid, uid;
      return coalesce(ok, false);
    elsif has_user_id then
      execute format(
        'select exists(select 1 from %s where restaurant_id = $1 and user_id = $2)',
        t
      ) into ok using rid, uid;
      return coalesce(ok, false);
    elsif has_auth_user_id then
      execute format(
        'select exists(select 1 from %s where restaurant_id = $1 and auth_user_id = $2)',
        t
      ) into ok using rid, uid;
      return coalesce(ok, false);
    else
      return false;
    end if;
  end if;

  -- 2) restaurant_users
  t := to_regclass('public.restaurant_users');
  if t is not null then
    select exists(select 1 from pg_attribute where attrelid = t and attname = 'user_id' and attisdropped = false)
      into has_user_id;
    select exists(select 1 from pg_attribute where attrelid = t and attname = 'auth_user_id' and attisdropped = false)
      into has_auth_user_id;

    if has_user_id and has_auth_user_id then
      execute format(
        'select exists(select 1 from %s where restaurant_id = $1 and (user_id = $2 or auth_user_id = $2))',
        t
      ) into ok using rid, uid;
      return coalesce(ok, false);
    elsif has_user_id then
      execute format(
        'select exists(select 1 from %s where restaurant_id = $1 and user_id = $2)',
        t
      ) into ok using rid, uid;
      return coalesce(ok, false);
    elsif has_auth_user_id then
      execute format(
        'select exists(select 1 from %s where restaurant_id = $1 and auth_user_id = $2)',
        t
      ) into ok using rid, uid;
      return coalesce(ok, false);
    else
      return false;
    end if;
  end if;

  -- 3) restaurant_staff
  t := to_regclass('public.restaurant_staff');
  if t is not null then
    select exists(select 1 from pg_attribute where attrelid = t and attname = 'user_id' and attisdropped = false)
      into has_user_id;
    select exists(select 1 from pg_attribute where attrelid = t and attname = 'auth_user_id' and attisdropped = false)
      into has_auth_user_id;

    if has_user_id and has_auth_user_id then
      execute format(
        'select exists(select 1 from %s where restaurant_id = $1 and (user_id = $2 or auth_user_id = $2))',
        t
      ) into ok using rid, uid;
      return coalesce(ok, false);
    elsif has_user_id then
      execute format(
        'select exists(select 1 from %s where restaurant_id = $1 and user_id = $2)',
        t
      ) into ok using rid, uid;
      return coalesce(ok, false);
    elsif has_auth_user_id then
      execute format(
        'select exists(select 1 from %s where restaurant_id = $1 and auth_user_id = $2)',
        t
      ) into ok using rid, uid;
      return coalesce(ok, false);
    else
      return false;
    end if;
  end if;

  -- 4) restaurant_memberships
  t := to_regclass('public.restaurant_memberships');
  if t is not null then
    select exists(select 1 from pg_attribute where attrelid = t and attname = 'user_id' and attisdropped = false)
      into has_user_id;
    select exists(select 1 from pg_attribute where attrelid = t and attname = 'auth_user_id' and attisdropped = false)
      into has_auth_user_id;

    if has_user_id and has_auth_user_id then
      execute format(
        'select exists(select 1 from %s where restaurant_id = $1 and (user_id = $2 or auth_user_id = $2))',
        t
      ) into ok using rid, uid;
      return coalesce(ok, false);
    elsif has_user_id then
      execute format(
        'select exists(select 1 from %s where restaurant_id = $1 and user_id = $2)',
        t
      ) into ok using rid, uid;
      return coalesce(ok, false);
    elsif has_auth_user_id then
      execute format(
        'select exists(select 1 from %s where restaurant_id = $1 and auth_user_id = $2)',
        t
      ) into ok using rid, uid;
      return coalesce(ok, false);
    else
      return false;
    end if;
  end if;

  return false;
end;
$$;

-- ============================================================
-- 2) event_inquiries: colonne anti-spam + dedupe + meta
-- ============================================================
alter table public.event_inquiries
  add column if not exists source text null;

alter table public.event_inquiries
  add column if not exists honeypot text null;

alter table public.event_inquiries
  add column if not exists ip_hash text null;

alter table public.event_inquiries
  add column if not exists ua_hash text null;

alter table public.event_inquiries
  add column if not exists dedupe_key text null;

alter table public.event_inquiries
  add column if not exists meta jsonb not null default '{}'::jsonb;

-- Dedupe: (restaurant_id, dedupe_key) unico se dedupe_key presente
create unique index if not exists event_inquiries_dedupe_unique
  on public.event_inquiries (restaurant_id, dedupe_key)
  where dedupe_key is not null;

-- ============================================================
-- 3) Policy public insert: honeypot deve essere vuoto
--    + source coerente (se presente)
-- ============================================================
drop policy if exists "event_inquiries_public_insert" on public.event_inquiries;
create policy "event_inquiries_public_insert"
on public.event_inquiries
for insert
to anon, authenticated
with check (
  guests_total > 0
  and restaurant_id is not null
  and (honeypot is null or btrim(honeypot) = '')
  and (source is null or btrim(source) = '' or source = 'public_form')
);

-- (member policy già ok nella migration originale, non serve ritoccarla qui)