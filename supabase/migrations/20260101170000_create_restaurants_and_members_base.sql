-- 20260101170000_create_restaurants_and_members_base.sql
-- Prereq for fresh DEMO DB: restaurants + restaurant_members (safe/additive).

create extension if not exists pgcrypto;

create table if not exists public.restaurants (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'Demo Restaurant',
  slug text null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.restaurant_members (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  auth_user_id uuid not null,
  role text not null default 'owner',
  created_at timestamptz not null default now()
);

create index if not exists restaurant_members_restaurant_id_idx
  on public.restaurant_members (restaurant_id);

create index if not exists restaurant_members_auth_user_id_idx
  on public.restaurant_members (auth_user_id);

create unique index if not exists restaurant_members_unique_idx
  on public.restaurant_members (restaurant_id, auth_user_id);
