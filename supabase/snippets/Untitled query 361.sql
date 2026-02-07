create or replace function public.ops_enqueue_memory_job(
  p_restaurant_id uuid,
  p_source_type text default 'manual',
  p_source_ref uuid default null
) returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_job_id uuid;
  v_source_type text;
begin
  if p_restaurant_id is null then
    raise exception 'p_restaurant_id is required';
  end if;

  v_source_type := coalesce(nullif(btrim(p_source_type), ''), 'manual');

  insert into public.ops_memory_jobs (
    restaurant_id,
    source_type,
    source_ref,
    status,
    attempts,
    created_at,
    updated_at
  ) values (
    p_restaurant_id,
    v_source_type,
    p_source_ref,
    'queued',
    0,
    now(),
    now()
  )
  returning id into v_job_id;

  return v_job_id;
end;
$$;
