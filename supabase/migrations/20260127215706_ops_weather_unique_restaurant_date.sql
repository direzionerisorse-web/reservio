-- Ensure weather_integration supports UPSERT on (restaurant_id, date)
-- 2030 hardening: do not fail if table does not exist in this migration chain.

do $$
begin
  if to_regclass('public.weather_integration') is not null then

    -- Unique constraint (only if missing)
    if not exists (
      select 1
      from pg_constraint
      where conname = 'weather_integration_restaurant_date_unique'
        and conrelid = 'public.weather_integration'::regclass
    ) then
      alter table public.weather_integration
        add constraint weather_integration_restaurant_date_unique
        unique (restaurant_id, date);
    end if;

    -- Optional index (safe)
    execute 'create index if not exists weather_integration_restaurant_date_idx
             on public.weather_integration (restaurant_id, date)';
  else
    raise notice 'Skipping: public.weather_integration does not exist (yet).';
  end if;
end $$;

