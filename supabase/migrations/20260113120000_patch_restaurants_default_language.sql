-- 20260113120000_patch_restaurants_default_language.sql
-- Compatibility patch for DEMO/legacy code expecting restaurants.default_language

alter table public.restaurants
  add column if not exists default_language text not null default 'it';

-- (opzionale ma utile: evita futuri "missing column" simili in UI)
alter table public.restaurants
  add column if not exists timezone text not null default 'Europe/Rome';

alter table public.restaurants
  add column if not exists brand_name text null;

alter table public.restaurants
  add column if not exists logo_url text null;
