-- 20260113140000_fix_set_active_restaurant_rpc.sql
-- Fix login loop: user_settings.active_restaurant_id + RPC set_active_restaurant with param p_restaurant_id

create extension if not exists pgcrypto;

-- Column expected by frontend
alter table public.user_settings
  add column if not exists active_restaurant_id uuid;

create index if not exists user_settings_active_restaurant_id_idx
  on public.user_settings (active_restaurant_id);

-- IMPORTANT:
-- Postgres cannot rename function parameter via CREATE OR REPLACE
-- so we DROP and recreate with param name p_restaurant_id (what frontend sends)
drop function if exists public.set_active_restaurant(uuid);
drop function if exists public.set_active_restaurant(json);
drop function if exists public.set_active_restaurant(jsonb);

create function public.set_active_restaurant(p_restaurant_id uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare uid uuid;
declare rid uuid;
begin
  uid := auth.uid();
  if uid is null then
    return jsonb_build_object('ok', false, 'error', 'not_authenticated');
  end if;

  rid := p_restaurant_id;

  -- If null/invalid/not a member => pick first membership restaurant
  if rid is null
     or not exists (select 1 from public.restaurants r where r.id = rid)
     or not exists (
       select 1
       from public.restaurant_members rm
       where rm.restaurant_id = rid
         and (rm.user_id = uid or rm.auth_user_id = uid)
     )
  then
    select rm.restaurant_id
      into rid
    from public.restaurant_members rm
    where (rm.user_id = uid or rm.auth_user_id = uid)
    order by rm.created_at asc nulls last
    limit 1;
  end if;

  if rid is null then
    return jsonb_build_object('ok', false, 'error', 'no_restaurant_membership');
  end if;

  -- Upsert user_settings with active restaurant
  insert into public.user_settings (user_id, restaurant_id, active_restaurant_id, prefs)
  values (uid, rid, rid, '{}'::jsonb)
  on conflict (user_id)
  do update set
    restaurant_id = excluded.restaurant_id,
    active_restaurant_id = excluded.active_restaurant_id,
    updated_at = now();

  return jsonb_build_object('ok', true, 'active_restaurant_id', rid);
end $$;

grant execute on function public.set_active_restaurant(uuid) to authenticated;
