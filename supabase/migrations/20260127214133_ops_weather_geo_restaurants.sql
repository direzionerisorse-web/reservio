-- Adds geo coordinates to restaurants for SaaS-ready weather integration
-- No manual per-restaurant config in code.

alter table public.restaurants
  add column if not exists geo_lat numeric,
  add column if not exists geo_lon numeric,
  add column if not exists geo_source text,
  add column if not exists geo_updated_at timestamptz;

-- Optional: basic guardrails
alter table public.restaurants
  drop constraint if exists restaurants_geo_lat_range,
  drop constraint if exists restaurants_geo_lon_range;

alter table public.restaurants
  add constraint restaurants_geo_lat_range
    check (geo_lat is null or (geo_lat >= -90 and geo_lat <= 90)),
  add constraint restaurants_geo_lon_range
    check (geo_lon is null or (geo_lon >= -180 and geo_lon <= 180));

create index if not exists restaurants_geo_idx
  on public.restaurants (geo_lat, geo_lon);

create index if not exists restaurants_geo_updated_idx
  on public.restaurants (geo_updated_at desc);
