-- 1) Funzione: crea (se manca) restaurant_areas con lo stesso nome dei reparti
create or replace function public.sync_department_areas(p_restaurant_id uuid default null)
returns void
language plpgsql
security definer
as $$
begin
  insert into public.restaurant_areas (id, restaurant_id, name, created_at, updated_at)
  select
    gen_random_uuid(),
    d.restaurant_id,
    d.name,
    now(),
    now()
  from public.ops_departments d
  where (p_restaurant_id is null or d.restaurant_id = p_restaurant_id)
    and coalesce(d.name, '') <> ''
    and coalesce(d.is_active, true) = true
    and not exists (
      select 1
      from public.restaurant_areas a
      where a.restaurant_id = d.restaurant_id
        and lower(a.name) = lower(d.name)
    );
end;
$$;

-- 2) Trigger function: quando crei/modifichi un reparto, assicura l’area omonima
create or replace function public.trg_sync_department_area()
returns trigger
language plpgsql
security definer
as $$
begin
  -- se il reparto non è attivo o non ha nome, non faccio nulla
  if coalesce(new.name, '') = '' then
    return new;
  end if;

  -- crea area se manca
  perform public.sync_department_areas(new.restaurant_id);

  return new;
end;
$$;

-- 3) Trigger su ops_departments (2030 replay-safe)
do $$
begin
  if to_regclass('public.ops_departments') is null then
    raise notice 'Skipping: public.ops_departments does not exist (yet).';
    return;
  end if;

  -- Drop + recreate trigger safely (drop trigger fails if table is missing, hence guard above)
  execute 'drop trigger if exists ops_departments_sync_area on public.ops_departments';

  execute $sql$
    create trigger ops_departments_sync_area
    after insert or update of name, is_active
    on public.ops_departments
    for each row
    execute function public.trg_sync_department_area()
  $sql$;

  -- 4) Backfill iniziale: sync per tutti i ristoranti
  perform public.sync_department_areas(null);
end $$;