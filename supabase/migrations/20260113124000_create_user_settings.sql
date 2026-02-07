-- 20260113124000_create_user_settings.sql
-- Needed by /admin bootstrap (safe/additive)

create extension if not exists pgcrypto;

create table if not exists public.user_settings (
  user_id uuid primary key,
  restaurant_id uuid null references public.restaurants(id) on delete set null,
  prefs jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.user_settings enable row level security;

-- Policies (drop then create, rerunnable)
drop policy if exists us_select_own on public.user_settings;
create policy us_select_own
on public.user_settings
for select to authenticated
using (user_id = auth.uid());

drop policy if exists us_insert_own on public.user_settings;
create policy us_insert_own
on public.user_settings
for insert to authenticated
with check (user_id = auth.uid());

drop policy if exists us_update_own on public.user_settings;
create policy us_update_own
on public.user_settings
for update to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

drop policy if exists us_delete_own on public.user_settings;
create policy us_delete_own
on public.user_settings
for delete to authenticated
using (user_id = auth.uid());
