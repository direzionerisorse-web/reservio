-- 20251231100000_create_table_occupancy_base.sql
-- Prereq table for fresh DEMO databases.
-- Keeps existing prod DB untouched (IF NOT EXISTS).

create extension if not exists pgcrypto;

create table if not exists public.table_occupancy (
  id uuid primary key default gen_random_uuid(),
  status text not null default 'available',
  restaurant_id uuid null,
  table_id uuid null,
  area_id uuid null,
  pax_seated int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists table_occupancy_restaurant_id_idx
  on public.table_occupancy (restaurant_id);
