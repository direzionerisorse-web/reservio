-- 20260113093000_demo_core_tables.sql
-- Demo Core Tables (safe/additive). No drops (except policies). Works on empty-ish DB.

create extension if not exists pgcrypto;

-- =========================
-- restaurant_areas
-- =========================
create table if not exists public.restaurant_areas (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  name text not null,
  sort_order int not null default 0,
  theme text null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists restaurant_areas_restaurant_id_idx
  on public.restaurant_areas (restaurant_id);

-- =========================
-- restaurant_tables
-- =========================
create table if not exists public.restaurant_tables (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  area_id uuid null references public.restaurant_areas(id) on delete set null,
  table_number int null,
  table_label text not null,
  capacity int not null default 2,
  is_active boolean not null default true,
  is_unavailable boolean not null default false,
  unavailable_reason text null,
  x real null,
  y real null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists restaurant_tables_restaurant_id_idx
  on public.restaurant_tables (restaurant_id);

create index if not exists restaurant_tables_area_id_idx
  on public.restaurant_tables (area_id);

create unique index if not exists restaurant_tables_unique_number_per_restaurant_idx
  on public.restaurant_tables (restaurant_id, table_number)
  where table_number is not null;

-- =========================
-- table_occupancy (ensure columns exist + indexes)
-- =========================
alter table public.table_occupancy
  add column if not exists reservation_id uuid;

alter table public.table_occupancy
  add column if not exists guest_name text;

alter table public.table_occupancy
  add column if not exists reserved_time text;

alter table public.table_occupancy
  add column if not exists checked_in_at timestamptz;

-- Ensure defaults
alter table public.table_occupancy
  alter column status set default 'available';

alter table public.table_occupancy
  alter column pax_seated set default 0;

-- Add indexes now that table_id exists
create unique index if not exists table_occupancy_unique_table_idx
  on public.table_occupancy (table_id);

create index if not exists table_occupancy_status_idx
  on public.table_occupancy (restaurant_id, status);

-- =========================
-- table_events (audit log of changes)
-- =========================
create table if not exists public.table_events (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  table_id uuid not null references public.restaurant_tables(id) on delete cascade,
  area_id uuid null references public.restaurant_areas(id) on delete set null,
  event_type text not null,
  payload jsonb not null default '{}'::jsonb,
  created_by uuid null,
  created_at timestamptz not null default now()
);

create index if not exists table_events_restaurant_id_idx
  on public.table_events (restaurant_id);

create index if not exists table_events_table_id_idx
  on public.table_events (table_id);

-- =========================
-- notification_logs (audit notifications)
-- =========================
create table if not exists public.notification_logs (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  channel text not null,
  recipient text not null,
  template text null,
  status text not null default 'queued'
    check (status in ('queued','sent','failed','skipped')),
  error text null,
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists notification_logs_restaurant_id_idx
  on public.notification_logs (restaurant_id);

create index if not exists notification_logs_status_idx
  on public.notification_logs (restaurant_id, status);

-- =========================
-- staff (mansioni + auditing AI later)
-- =========================
create table if not exists public.staff_members (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  full_name text not null,
  phone text null,
  email text null,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists staff_members_restaurant_id_idx
  on public.staff_members (restaurant_id);

create table if not exists public.staff_roles (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  role_name text not null,
  created_at timestamptz not null default now()
);

create index if not exists staff_roles_restaurant_id_idx
  on public.staff_roles (restaurant_id);

create table if not exists public.staff_assignments (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  staff_id uuid not null references public.staff_members(id) on delete cascade,
  role_id uuid not null references public.staff_roles(id) on delete cascade,
  starts_at timestamptz null,
  ends_at timestamptz null,
  notes text null,
  created_at timestamptz not null default now()
);

create index if not exists staff_assignments_restaurant_id_idx
  on public.staff_assignments (restaurant_id);

create table if not exists public.staff_audit_logs (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  actor_user_id uuid null,
  action text not null,
  target_table text null,
  target_id uuid null,
  ai_model text null,
  ai_reason text null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists staff_audit_logs_restaurant_id_idx
  on public.staff_audit_logs (restaurant_id);

-- =========================
-- RLS: enable + policies using restaurant_members.user_id
-- =========================
alter table public.restaurant_areas enable row level security;
alter table public.restaurant_tables enable row level security;
alter table public.table_occupancy enable row level security;
alter table public.table_events enable row level security;
alter table public.notification_logs enable row level security;
alter table public.staff_members enable row level security;
alter table public.staff_roles enable row level security;
alter table public.staff_assignments enable row level security;
alter table public.staff_audit_logs enable row level security;

-- =========================
-- Policies (Postgres has NO "CREATE POLICY IF NOT EXISTS")
-- So we drop then create (safe + rerunnable)
-- =========================

-- restaurant_areas
drop policy if exists ra_select_member on public.restaurant_areas;
create policy ra_select_member
on public.restaurant_areas
for select to authenticated
using (
  exists (
    select 1
    from public.restaurant_members rm
    where rm.restaurant_id = restaurant_areas.restaurant_id
      and rm.user_id = auth.uid()
  )
);

-- restaurant_tables
drop policy if exists rt_select_member on public.restaurant_tables;
create policy rt_select_member
on public.restaurant_tables
for select to authenticated
using (
  exists (
    select 1
    from public.restaurant_members rm
    where rm.restaurant_id = restaurant_tables.restaurant_id
      and rm.user_id = auth.uid()
  )
);

-- table_occupancy (select)
drop policy if exists to_select_member on public.table_occupancy;
create policy to_select_member
on public.table_occupancy
for select to authenticated
using (
  exists (
    select 1
    from public.restaurant_members rm
    where rm.restaurant_id = table_occupancy.restaurant_id
      and rm.user_id = auth.uid()
  )
);

-- table_occupancy (write) - demo-friendly, tighten later
drop policy if exists to_write_member on public.table_occupancy;
create policy to_write_member
on public.table_occupancy
for all to authenticated
using (
  exists (
    select 1
    from public.restaurant_members rm
    where rm.restaurant_id = table_occupancy.restaurant_id
      and rm.user_id = auth.uid()
  )
)
with check (
  exists (
    select 1
    from public.restaurant_members rm
    where rm.restaurant_id = table_occupancy.restaurant_id
      and rm.user_id = auth.uid()
  )
);
