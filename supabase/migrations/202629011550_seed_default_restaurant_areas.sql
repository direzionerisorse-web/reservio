-- 1) Funzione: garantisce aree fisiche base per un ristorante
create or replace function public.ensure_default_restaurant_areas(p_restaurant_id uuid)
returns void
language plpgsql
security definer
as $$
declare
  v_name text;
begin
  if p_restaurant_id is null then
    return;
  end if;

  -- elenco aree "fisiche" base (puoi aggiungerne altre in futuro)
  for v_name in
    select * from unnest(array[
      'RISTORANTE',
      'FRONTE BAR',
      'AREA BIMBI',
      'RETRO BIMBI'
    ]::text[])
  loop
    insert into public.restaurant_areas (id, restaurant_id, name, created_at, updated_at)
    select gen_random_uuid(), p_restaurant_id, v_name, now(), now()
    where not exists (
      select 1
      from public.restaurant_areas a
      where a.restaurant_id = p_restaurant_id
        and lower(a.name) = lower(v_name)
    );
  end loop;
end;
$$;

-- 2) Backfill: per TUTTI i ristoranti già presenti (robusto: prende id da più tabelle)
do $$
declare
  r record;
begin
  -- raccogli restaurant_id da più fonti senza rompere se qualche tabella non esiste
  create temp table if not exists tmp_rids(restaurant_id uuid) on commit drop;

  insert into tmp_rids(restaurant_id)
  select restaurant_id from public.restaurant_areas where restaurant_id is not null;

  -- ops_departments (solo se esiste)
  if to_regclass('public.ops_departments') is not null then
    execute 'insert into tmp_rids(restaurant_id)
             select restaurant_id from public.ops_departments where restaurant_id is not null';
  end if;

  -- staff_people (solo se esiste)
  if to_regclass('public.staff_people') is not null then
    execute 'insert into tmp_rids(restaurant_id)
             select restaurant_id from public.staff_people where restaurant_id is not null';
  end if;

  -- service_shifts (solo se esiste)
  if to_regclass('public.service_shifts') is not null then
    execute 'insert into tmp_rids(restaurant_id)
             select restaurant_id from public.service_shifts where restaurant_id is not null';
  end if;

  -- reservations (solo se esiste)
  if to_regclass('public.reservations') is not null then
    execute 'insert into tmp_rids(restaurant_id)
             select restaurant_id from public.reservations where restaurant_id is not null';
  end if;

  for r in
    select distinct restaurant_id from tmp_rids where restaurant_id is not null
  loop
    perform public.ensure_default_restaurant_areas(r.restaurant_id);
  end loop;
end;
$$;
