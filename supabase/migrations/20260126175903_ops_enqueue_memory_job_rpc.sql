-- ops_enqueue_memory_job_rpc
-- Crea un job "queued" in ops_memory_jobs e ritorna l'id
-- Sicurezza: richiede utente autenticato + membership sul ristorante

begin;

create or replace function public.ops_enqueue_memory_job(
  p_restaurant_id uuid,
  p_source_type text default 'manual',
  p_source_ref text default null
)
returns uuid
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_job_id uuid;
  v_source_type text;
  v_source_ref text;
begin
  if p_restaurant_id is null then
    raise exception 'p_restaurant_id is required';
  end if;

  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;

  -- usa la tua helper già presente (customers_rls_saas) per evitare RLS recursion
  if not public.is_restaurant_member(p_restaurant_id) then
    raise exception 'not a member of restaurant %', p_restaurant_id;
  end if;

  v_source_type := coalesce(nullif(btrim(p_source_type), ''), 'manual');
  v_source_ref  := nullif(btrim(p_source_ref), '');

  insert into public.ops_memory_jobs (
    restaurant_id,
    source_type,
    source_ref,
    status,
    created_by_auth_user_id,
    created_at,
    updated_at
  )
  values (
    p_restaurant_id,
    v_source_type,
    v_source_ref,
    'queued',
    auth.uid(),
    now(),
    now()
  )
  returning id into v_job_id;

  return v_job_id;
end;
$$;

-- Permessi (Supabase standard)
revoke all on function public.ops_enqueue_memory_job(uuid, text, text) from public;
grant execute on function public.ops_enqueue_memory_job(uuid, text, text) to authenticated;

commit;
