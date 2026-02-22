-- staff_day_presets: preset rapidi per reparto (multi-tenant)
-- 2030 hardening: ops_departments may not exist in this migration chain (replay/db pull)

do $$
begin
  -- 1) Create table (two variants: with FK to ops_departments if available)
  if to_regclass('public.ops_departments') is not null then
    execute $sql$
      create table if not exists public.staff_day_presets (
        id uuid primary key default gen_random_uuid(),
        restaurant_id uuid not null references public.restaurants(id) on delete cascade,
        dept_id uuid null references public.ops_departments(id) on delete cascade,
        name text not null,
        default_start time not null default '18:00'::time,
        default_end time not null default '23:00'::time,
        default_area_id uuid null references public.restaurant_areas(id) on delete set null,
        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now()
      )
    $sql$;
  else
    execute $sql$
      create table if not exists public.staff_day_presets (
        id uuid primary key default gen_random_uuid(),
        restaurant_id uuid not null references public.restaurants(id) on delete cascade,
        dept_id uuid null,
        name text not null,
        default_start time not null default '18:00'::time,
        default_end time not null default '23:00'::time,
        default_area_id uuid null references public.restaurant_areas(id) on delete set null,
        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now()
      )
    $sql$;
  end if;

  -- 2) Indexes
  execute $sql$
    create index if not exists staff_day_presets_restaurant_id_idx
      on public.staff_day_presets (restaurant_id)
  $sql$;

  execute $sql$
    create index if not exists staff_day_presets_restaurant_dept_idx
      on public.staff_day_presets (restaurant_id, dept_id)
  $sql$;

  -- evita duplicati per reparto nello stesso ristorante
  execute $sql$
    create unique index if not exists staff_day_presets_unique_restaurant_dept
      on public.staff_day_presets (restaurant_id, dept_id)
      where dept_id is not null
  $sql$;

  -- 3) updated_at helper (se già ce l’hai, ignora)
  if not exists (select 1 from pg_proc where proname='touch_updated_at') then
    create or replace function public.touch_updated_at()
    returns trigger language plpgsql as $fn$
    begin
      new.updated_at = now();
      return new;
    end
    $fn$;
  end if;

  -- drop trigger fails if table missing, but table is created above; still keep as execute
  execute 'drop trigger if exists staff_day_presets_touch_updated_at on public.staff_day_presets';
  execute $sql$
    create trigger staff_day_presets_touch_updated_at
    before update on public.staff_day_presets
    for each row execute function public.touch_updated_at()
  $sql$;

  -- 4) RLS
  execute 'alter table public.staff_day_presets enable row level security';

  -- 5) Policies (membership-gated)
  execute 'drop policy if exists staff_day_presets_select on public.staff_day_presets';
  execute $sql$
    create policy staff_day_presets_select
    on public.staff_day_presets
    for select
    using (public.is_restaurant_member(restaurant_id))
  $sql$;

  execute 'drop policy if exists staff_day_presets_write on public.staff_day_presets';
  execute $sql$
    create policy staff_day_presets_write
    on public.staff_day_presets
    for all
    using (public.is_restaurant_member(restaurant_id))
    with check (public.is_restaurant_member(restaurant_id))
  $sql$;

end $$;
