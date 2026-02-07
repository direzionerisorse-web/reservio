-- Add service_date to service_shift_checkins (if missing) + backfill from similar columns (if present)
do $$
begin
  -- 1) add column if missing
  if not exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'service_shift_checkins'
      and column_name = 'service_date'
  ) then
    alter table public.service_shift_checkins
      add column service_date date;
  end if;

  -- 2) backfill service_date from existing "date-like" columns (first match wins)
  -- shift_date
  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'service_shift_checkins'
      and column_name = 'shift_date'
  ) then
    execute $q$
      update public.service_shift_checkins
      set service_date = shift_date::date
      where service_date is null and shift_date is not null
    $q$;
  end if;

  -- service_day
  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'service_shift_checkins'
      and column_name = 'service_day'
  ) then
    execute $q$
      update public.service_shift_checkins
      set service_date = service_day::date
      where service_date is null and service_day is not null
    $q$;
  end if;

  -- date
  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'service_shift_checkins'
      and column_name = 'date'
  ) then
    execute $q$
      update public.service_shift_checkins
      set service_date = date::date
      where service_date is null and date is not null
    $q$;
  end if;

  -- day
  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'service_shift_checkins'
      and column_name = 'day'
  ) then
    execute $q$
      update public.service_shift_checkins
      set service_date = day::date
      where service_date is null and day is not null
    $q$;
  end if;

  -- 3) index (helps day lookups)
  execute $q$
    create index if not exists service_shift_checkins_restaurant_service_date_idx
    on public.service_shift_checkins (restaurant_id, service_date)
  $q$;

end $$;
