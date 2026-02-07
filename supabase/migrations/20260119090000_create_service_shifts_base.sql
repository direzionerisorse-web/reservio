-- 20260119090000_create_service_shifts_base
-- Base table required by ops_audio (shift_id FK)

BEGIN;

create extension if not exists pgcrypto;

create table if not exists public.service_shifts (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,

  -- minimal fields (extend later if needed)
  service_date date,
  time_start time,
  time_end time,
  title text,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists service_shifts_restaurant_id_idx
  on public.service_shifts (restaurant_id);

COMMIT;
