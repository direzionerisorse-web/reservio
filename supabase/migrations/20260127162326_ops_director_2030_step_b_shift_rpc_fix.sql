begin;

create or replace function public.ops_get_or_create_shift_today(
  p_restaurant_id uuid,
  p_shift_name text default 'Shift di oggi'
)
returns uuid
language plpgsql
security definer
as $$
declare
  v_shift_id uuid;
  v_today date := (now() at time zone 'Europe/Rome')::date;
begin
  -- Find existing shift for today
  select s.id into v_shift_id
  from public.service_shifts s
  where s.restaurant_id = p_restaurant_id
    and s.service_date = v_today
  order by s.created_at desc
  limit 1;

  if v_shift_id is not null then
    return v_shift_id;
  end if;

  -- Create minimal shift row
  insert into public.service_shifts (restaurant_id, service_date, label, created_at, updated_at)
  values (p_restaurant_id, v_today, p_shift_name, now(), now())
  returning id into v_shift_id;

  return v_shift_id;
end;
$$;

revoke all on function public.ops_get_or_create_shift_today(uuid, text) from public;
grant execute on function public.ops_get_or_create_shift_today(uuid, text) to service_role;

commit;
