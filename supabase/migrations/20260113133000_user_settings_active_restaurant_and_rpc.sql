-- 20260113133000_user_settings_active_restaurant_and_rpc.sql
-- Fix login loop: add active_restaurant_id + add RPC set_active_restaurant (demo-proof)

create extension if not exists pgcrypto;

-- 1) Column expected by frontend
alter table public.user_settings
  add column if not exists active_restaurant_id uuid;

create index if not exists user_settings_active_restaurant_id_idx
  on public.user_settings (active_restaurant_id);

-- 2) RPC used by frontend: /rest/v1/rpc/set_active_restaurant
-- Accepts a restaurant_id; if invalid/not a member, falls back to first membership.
create or replace function public.set_active_restaurant(restaurant_id uuid default null)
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

  rid := restaurant_id;

  -- If passed rid is null/invalid/not member, pick first restaurant from membership
  if rid is null
     or not exists (select 1 from public.restaurants r where r.id = rid)
     or not exists (select 1 from public.restaurant_members rm where rm.restaurant_id = rid and rm.user_id = uid)
  then
    select rm.restaurant_id
      into rid
    from public.restaurant_members rm
    where rm.user_id = uid
    order by rm.created_at asc
    limit 1;
  end if;

  if rid is null then
    return jsonb_build_object('ok', false, 'error', 'no_restaurant_membership');
  end if;

  -- Upsert user_settings
  insert into public.user_settings (user_id, restaurant_id, active_restaurant_id, prefs, settings, locale)
  values (uid, rid, rid, '{}'::jsonb, '{}'::jsonb, 'it')
  on conflict (user_id)
  do update set
    restaurant_id = excluded.restaurant_id,
    active_restaurant_id = excluded.active_restaurant_id,
    updated_at = now();

  return jsonb_build_object('ok', true, 'active_restaurant_id', rid);
end $$;

grant execute on function public.set_active_restaurant(uuid) to authenticated;
