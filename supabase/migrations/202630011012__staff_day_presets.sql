-- staff_day_presets: preset rapidi per reparto (multi-tenant)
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
);

create index if not exists staff_day_presets_restaurant_id_idx
  on public.staff_day_presets (restaurant_id);

create index if not exists staff_day_presets_restaurant_dept_idx
  on public.staff_day_presets (restaurant_id, dept_id);

-- evita duplicati per reparto nello stesso ristorante
create unique index if not exists staff_day_presets_unique_restaurant_dept
  on public.staff_day_presets (restaurant_id, dept_id)
  where dept_id is not null;

-- updated_at helper (se già ce l’hai, ignora)
do $$
begin
  if not exists (select 1 from pg_proc where proname='touch_updated_at') then
    create or replace function public.touch_updated_at()
    returns trigger language plpgsql as $fn$
    begin
      new.updated_at = now();
      return new;
    end
    $fn$;
  end if;
end $$;

drop trigger if exists staff_day_presets_touch_updated_at on public.staff_day_presets;
create trigger staff_day_presets_touch_updated_at
before update on public.staff_day_presets
for each row execute function public.touch_updated_at();

-- RLS
alter table public.staff_day_presets enable row level security;

-- Adatta a tua funzione membership (qui uso is_restaurant_member come nel tuo progetto)
drop policy if exists staff_day_presets_select on public.staff_day_presets;
create policy staff_day_presets_select
on public.staff_day_presets
for select
using (public.is_restaurant_member(restaurant_id));

drop policy if exists staff_day_presets_write on public.staff_day_presets;
create policy staff_day_presets_write
on public.staff_day_presets
for all
using (public.is_restaurant_member(restaurant_id))
with check (public.is_restaurant_member(restaurant_id));
