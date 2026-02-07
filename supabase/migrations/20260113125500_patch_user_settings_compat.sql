-- 20260113125500_patch_user_settings_compat.sql
-- Make user_settings compatible with different payload shapes and DEMO resets.

create extension if not exists pgcrypto;

-- Add commonly-used columns (safe/additive)
alter table public.user_settings
  add column if not exists id uuid default gen_random_uuid();

alter table public.user_settings
  add column if not exists auth_user_id uuid;

alter table public.user_settings
  add column if not exists settings jsonb not null default '{}'::jsonb;

alter table public.user_settings
  add column if not exists locale text not null default 'it';

-- Autofill + sanitize (fix missing user_id and invalid restaurant_id from old storage)
create or replace function public.user_settings_autofill()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  -- If client didn't send user_id, use current auth user
  if new.user_id is null then
    new.user_id := auth.uid();
  end if;

  -- Keep auth_user_id aligned (some code uses one or the other)
  if new.auth_user_id is null then
    new.auth_user_id := new.user_id;
  end if;

  -- Accept either "prefs" or "settings"
  if new.prefs is null then
    new.prefs := coalesce(new.settings, '{}'::jsonb);
  end if;
  if new.settings is null then
    new.settings := coalesce(new.prefs, '{}'::jsonb);
  end if;

  -- If restaurant_id points to a non-existing restaurant (old PROD id), null it
  if new.restaurant_id is not null then
    if not exists (select 1 from public.restaurants r where r.id = new.restaurant_id) then
      new.restaurant_id := null;
    end if;
  end if;

  -- timestamps
  if new.created_at is null then
    new.created_at := now();
  end if;
  new.updated_at := now();

  return new;
end $$;

drop trigger if exists trg_user_settings_autofill on public.user_settings;
create trigger trg_user_settings_autofill
before insert or update
on public.user_settings
for each row
execute function public.user_settings_autofill();
