-- Adds service_date to public.service_shift_checkins with safe backfill and indexes.

begin;

alter table if exists public.service_shift_checkins
  add column if not exists service_date date;

-- Backfill service_date from whatever similar column exists, without ever referencing missing columns.
do $$
declare
  has_shift_date boolean;
  has_service_date boolean;
  has_day boolean;
  has_date boolean;
  has_checkin_at boolean;
  has_created_at boolean;
begin
  select exists(
    select 1 from information_schema.columns
    where table_schema='public' and table_name='service_shift_checkins' and column_name='shift_date'
  ) into has_shift_date;

  select exists(
    select 1 from information_schema.columns
    where table_schema='public' and table_name='service_shift_checkins' and column_name='service_date'
  ) into has_service_date;

  select exists(
    select 1 from information_schema.columns
    where table_schema='public' and table_name='service_shift_checkins' and column_name='day'
  ) into has_day;

  select exists(
    select 1 from information_schema.columns
    where table_schema='public' and table_name='service_shift_checkins' and column_name='date'
  ) into has_date;

  select exists(
    select 1 from information_schema.columns
    where table_schema='public' and table_name='service_shift_checkins' and column_name='checkin_at'
  ) into has_checkin_at;

  select exists(
    select 1 from information_schema.columns
    where table_schema='public' and table_name='service_shift_checkins' and column_name='created_at'
  ) into has_created_at;

  if has_service_date then
    -- Priority: shift_date -> day -> date -> checkin_at -> created_at
    if has_shift_date then
      execute 'update public.service_shift_checkins
               set service_date = (shift_date::date)
               where service_date is null and shift_date is not null';
    end if;

    if has_day then
      execute 'update public.service_shift_checkins
               set service_date = (day::date)
               where service_date is null and day is not null';
    end if;

    if has_date then
      execute 'update public.service_shift_checkins
               set service_date = (date::date)
               where service_date is null and date is not null';
    end if;

    if has_checkin_at then
      execute 'update public.service_shift_checkins
               set service_date = ((checkin_at at time zone ''UTC'')::date)
               where service_date is null and checkin_at is not null';
    end if;

    if has_created_at then
      execute 'update public.service_shift_checkins
               set service_date = ((created_at at time zone ''UTC'')::date)
               where service_date is null and created_at is not null';
    end if;
  end if;
end $$;

-- Index for day lookups
create index if not exists service_shift_checkins_restaurant_service_date_idx
  on public.service_shift_checkins (restaurant_id, service_date);

-- Helpful index for staff daily lookups
create index if not exists service_shift_checkins_staff_service_date_idx
  on public.service_shift_checkins (staff_id, service_date);

commit;
