-- Add current weather snapshot fields (avoid reserved keyword CURRENT_TIME)
-- 2030 hardening: do not fail if table does not exist in this migration chain.

do $$
begin
  if to_regclass('public.weather_integration') is not null then

    alter table public.weather_integration
      add column if not exists current_temperature numeric;

    alter table public.weather_integration
      add column if not exists current_weather_code text;

    alter table public.weather_integration
      add column if not exists current_observed_at timestamptz;

    create index if not exists weather_integration_restaurant_date2_idx
      on public.weather_integration (restaurant_id, date);

  else
    raise notice 'Skipping: public.weather_integration does not exist (yet).';
  end if;
end $$;