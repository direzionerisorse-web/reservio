-- 20260129120000_add_service_date_to_service_shift_checkins.sql
-- Add service_date to service_shift_checkins with schema-proof backfill + indexes

begin;

-- 1) Add column if missing
alter table if exists public.service_shift_checkins
  add column if not exists service_date date;

-- 2) Backfill from "similar" columns if they exist (priority order)
do $$
declare
  col text;
begin
  -- Priority list: date-like columns that might already exist
  foreach col in array array[
    'service_date',
    'shift_date',
    'service_day',
    'day',
    'date',
    'checkin_date'
  ]
  loop
    -- If the column exists and it's not the new one itself, try to backfill
    if col <> 'service_date' and exists (
      select 1
      from information_schema.columns
      where table_schema = 'public'
        and table_name = 'service_shift_checkins'
        and column_name = col
    ) then
      execute format(
        'update public.service_shift_checkins
           set service_date = coalesce(service_date, (%1$I)::date)
         where service_date is null
           and %1$I is not null;',
        col
      );
    end if;
  end loop;

  -- Backfill from timestamp columns if present
  if exists (
    select 1 from information_schema.columns
    where table_schema='public' and table_name='service_shift_checkins' and column_name='checked_in_at'
  ) then
    execute '
      update public.service_shift_checkins
         set service_date = coalesce(service_date, checked_in_at::date)
       where service_date is null
         and checked_in_at is not null;';
  end if;

  if exists (
    select 1 from information_schema.columns
    where table_schema='public' and table_name='service_shift_checkins' and column_name='created_at'
  ) then
    execute '
      update public.service_shift_checkins
         set service_date = coalesce(service_date, created_at::date)
       where service_date is null
         and created_at is not null;';
  end if;

  -- Backfill via join with service_shifts if checkins has service_shift_id or shift_id
  if exists (
    select 1 from information_schema.columns
    where table_schema='public' and table_name='service_shift_checkins' and column_name='service_shift_id'
  ) and exists (
    select 1 from information_schema.columns
    where table_schema='public' and table_name='service_shifts' and column_name='service_date'
  ) then
    execute '
      update public.service_shift_checkins c
         set service_date = coalesce(c.service_date, s.service_date)
        from public.service_shifts s
       where c.service_date is null
         and c.service_shift_id is not null
         and s.id = c.service_shift_id
         and s.service_date is not null;';
  end if;

  if exists (
    select 1 from information_schema.columns
    where table_schema='public' and table_name='service_shift_checkins' and column_name='shift_id'
  ) and exists (
    select 1 from information_schema.columns
    where table_schema='public' and table_name='service_shifts' and column_name='service_date'
  ) then
    execute '
      update public.service_shift_checkins c
         set service_date = coalesce(c.service_date, s.service_date)
        from public.service_shifts s
       where c.service_date is null
         and c.shift_id is not null
         and s.id = c.shift_id
         and s.service_date is not null;';
  end if;

end $$;

-- 3) Indexes (schema-proof: if restaurant_id exists create composite index, otherwise date-only)
do $$
begin
  -- 2030 hardening: table may not exist in this migration chain (replay/db pull)
  if to_regclass('public.service_shift_checkins') is null then
    raise notice 'Skipping indexes: public.service_shift_checkins does not exist (yet).';
    return;
  end if;

  if exists (
    select 1 from information_schema.columns
    where table_schema='public' and table_name='service_shift_checkins' and column_name='restaurant_id'
  ) then
    execute 'create index if not exists service_shift_checkins_restaurant_date_idx
             on public.service_shift_checkins (restaurant_id, service_date);';
  else
    execute 'create index if not exists service_shift_checkins_service_date_idx
             on public.service_shift_checkins (service_date);';
  end if;

  -- Optional helpful index for lookups by assignment, if present
  if exists (
    select 1 from information_schema.columns
    where table_schema='public' and table_name='service_shift_checkins' and column_name='assignment_id'
  ) then
    execute 'create index if not exists service_shift_checkins_assignment_date_idx
             on public.service_shift_checkins (assignment_id, service_date);';
  end if;
end $$;

commit;
