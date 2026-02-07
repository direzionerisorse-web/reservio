-- 20260101090000_create_reservations_base.sql
-- Prereq: reservations table for fresh DEMO databases (safe/additive).

create extension if not exists pgcrypto;

create table if not exists public.reservations (
  id uuid primary key default gen_random_uuid(),

  restaurant_id uuid null,

  -- guest info
  name text null,
  phone text null,
  email text null,

  -- booking info
  date text null,       -- YYYY-MM-DD (string for compatibility with existing code)
  time text null,       -- HH:MM
  pax int not null default 2,

  status text not null default 'pending',
  area text null,

  table_number bigint null,
  customer_id uuid null,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists reservations_restaurant_id_idx
  on public.reservations (restaurant_id);

create index if not exists reservations_date_time_idx
  on public.reservations (restaurant_id, date, time);

create index if not exists reservations_customer_id_idx
  on public.reservations (customer_id);
