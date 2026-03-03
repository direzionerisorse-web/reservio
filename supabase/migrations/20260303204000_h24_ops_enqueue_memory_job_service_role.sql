-- H2.4: ops_enqueue_memory_job - allow service_role enqueue under FORCE RLS
-- Fix mirato: mantiene signature + DEFAULT esistenti, cambia solo guard.
-- Regola: service_role bypass, authenticated membership-first.

do $$
begin
  -- Drop exact signature (idempotent)
  execute 'drop function if exists public.ops_enqueue_memory_job(uuid, text, text);';
end $$;

create function public.ops_enqueue_memory_job(
  p_restaurant_id uuid,
  p_source_type text default 'manual'::text,
  p_source_ref text default null::text
)
returns uuid
language plpgsql
security definer
set search_path to 'public', 'auth'
as $function$
declare
  v_id uuid;
  v_source_ref uuid;
begin
  if p_restaurant_id is null then
    raise exception 'restaurant_id required' using errcode='22004';
  end if;

  -- ✅ service_role bypass: cron/worker must enqueue even with FORCE RLS
  if auth.role() = 'service_role' then
    v_source_ref := null;

    if p_source_ref is not null and btrim(p_source_ref) <> '' then
      begin
        v_source_ref := p_source_ref::uuid;
      exception when others then
        v_source_ref := null;
      end;
    end if;

    insert into public.ops_memory_jobs (
      restaurant_id, source_type, source_ref, status, created_at, updated_at
    )
    values (
      p_restaurant_id,
      coalesce(nullif(btrim(p_source_type), ''), 'manual'),
      v_source_ref,
      'queued',
      now(),
      now()
    )
    returning id into v_id;

    return v_id;
  end if;

  -- ✅ authenticated: membership-first (fail-closed)
  if not public.is_restaurant_member(p_restaurant_id) then
    raise exception 'not a member of restaurant %', p_restaurant_id using errcode='42501';
  end if;

  v_source_ref := null;

  if p_source_ref is not null and btrim(p_source_ref) <> '' then
    begin
      v_source_ref := p_source_ref::uuid;
    exception when others then
      v_source_ref := null;
    end;
  end if;

  insert into public.ops_memory_jobs (
    restaurant_id, source_type, source_ref, status, created_at, updated_at
  )
  values (
    p_restaurant_id,
    coalesce(nullif(btrim(p_source_type), ''), 'manual'),
    v_source_ref,
    'queued',
    now(),
    now()
  )
  returning id into v_id;

  return v_id;
end;
$function$;

-- Grants (idempotent)
revoke all on function public.ops_enqueue_memory_job(uuid, text, text) from public;
grant execute on function public.ops_enqueue_memory_job(uuid, text, text) to authenticated, service_role;