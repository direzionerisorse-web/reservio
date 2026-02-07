begin;

create or replace function public.ops_get_or_create_shift_today(
  p_restaurant_id uuid,
  p_shift_name text default 'Shift di oggi'
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_today date := (now() at time zone 'Europe/Rome')::date;
  v_shift_id uuid;
begin
  /*
    Idempotent + race-safe:
    - Unique constraint: (restaurant_id, service_date)
    - Single atomic upsert returns the row id in both cases.
    - We preserve the provided label if the existing one is null/empty.
  */

  insert into public.service_shifts (
    restaurant_id,
    service_date,
    label,
    created_at,
    updated_at
  )
  values (
    p_restaurant_id,
    v_today,
    nullif(btrim(p_shift_name), ''),
    now(),
    now()
  )
  on conflict (restaurant_id, service_date)
  do update set
    label = coalesce(
      nullif(public.service_shifts.label, ''),
      excluded.label
    ),
    updated_at = now()
  returning id into v_shift_id;

  return v_shift_id;
end;
$$;

revoke all on function public.ops_get_or_create_shift_today(uuid, text) from public;
grant execute on function public.ops_get_or_create_shift_today(uuid, text) to service_role;

commit;
