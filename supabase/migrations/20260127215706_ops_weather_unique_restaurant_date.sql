-- Ensure weather_integration supports UPSERT on (restaurant_id, date)

alter table public.weather_integration
  add constraint weather_integration_restaurant_date_unique
  unique (restaurant_id, date);

-- Optional but useful index for reads by restaurant+date range
create index if not exists weather_integration_restaurant_date_idx
  on public.weather_integration (restaurant_id, date);
