-- 20260113152000_create_waiting_list.sql
-- Create waiting_list (tenant-aware) + RLS (safe/additive)

create extension if not exists pgcrypto;

-- =========================
-- waiting_list
-- =========================
create table if not exists public.waiting_list (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  area_id uuid null references public.restaurant_areas(id) on delete set null,

  reservation_date date not null,
  reservation_time text null, -- "HH:MM" (string for now, consistent with your app patterns)

  name text not null,
  phone text null,
  pax int not null default 1 check (pax > 0),

  status text not null default 'pending'
    check (status in ('pending','confirmed','seated','cancelled','no_show')),

  notes text null,

  created_by uuid null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Indexes for the exact query you showed (date filter) + per-tenant scans
create index if not exists waiting_list_restaurant_date_idx
  on public.waiting_list (restaurant_id, reservation_date);

create index if not exists waiting_list_restaurant_status_idx
  on public.waiting_list (restaurant_id, status);

-- =========================
-- RLS
-- =========================
alter table public.waiting_list enable row level security;

-- Drop+create (Postgres does NOT support "create policy if not exists")
drop policy if exists waiting_list_select_member on public.waiting_list;
drop policy if exists waiting_list_write_member on public.waiting_list;

create policy waiting_list_select_member
on public.waiting_list
for select to authenticated
using (
  exists (
    select 1
    from public.restaurant_members rm
    where rm.restaurant_id = waiting_list.restaurant_id
      and (rm.user_id = auth.uid() or rm.auth_user_id = auth.uid())
  )
);

create policy waiting_list_write_member
on public.waiting_list
for all to authenticated
using (
  exists (
    select 1
    from public.restaurant_members rm
    where rm.restaurant_id = waiting_list.restaurant_id
      and (rm.user_id = auth.uid() or rm.auth_user_id = auth.uid())
  )
)
with check (
  exists (
    select 1
    from public.restaurant_members rm
    where rm.restaurant_id = waiting_list.restaurant_id
      and (rm.user_id = auth.uid() or rm.auth_user_id = auth.uid())
  )
);
