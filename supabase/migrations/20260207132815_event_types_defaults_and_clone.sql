-- SaaS defaults for event types + per-tenant clone function
-- Additive and safe.

-- 1) Global defaults catalog (no restaurant_id)
create table if not exists public.event_types_default (
  code text primary key,
  label_it text not null,
  label_en text null,
  label_fr text null,
  label_es text null,
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- updated_at trigger (best-effort: only if helper exists)
do $$
begin
  if not exists (
    select 1 from pg_trigger where tgname = 'trg_event_types_default_updated_at'
  ) then
    create trigger trg_event_types_default_updated_at
    before update on public.event_types_default
    for each row
    execute function public.set_updated_at();
  end if;
exception
  when undefined_function then
    null;
end $$;

-- 2) Seed defaults (idempotent)
-- NOTE: Postgres does NOT escape single quotes with backslash when standard_conforming_strings is ON.
-- Use doubled single quotes inside strings (e.g. d''année).
insert into public.event_types_default (code, label_it, label_en, label_fr, label_es, sort_order, is_active)
values
  ('birthday',    'Compleanno',            'Birthday',            'Anniversaire',           'Cumpleaños',        10, true),
  ('graduation',  'Laurea',                'Graduation',          'Diplôme',                'Graduación',        20, true),
  ('wedding',     'Matrimonio',            'Wedding',             'Mariage',                'Boda',              30, true),
  ('baptism',     'Battesimo',             'Baptism',             'Baptême',                'Bautizo',           40, true),
  ('communion',   'Comunione',             'Communion',           'Communion',              'Comunión',          50, true),
  ('school_end',  'Fine anno scolastico',  'School year end',     'Fin d''année scolaire',  'Fin de curso',      60, true),
  ('company',     'Cena aziendale',        'Company dinner',      'Dîner d''entreprise',     'Cena de empresa',   70, true),
  ('other',       'Altro',                 'Other',               'Autre',                  'Otro',             999, true)
on conflict (code) do update
set
  label_it = excluded.label_it,
  label_en = excluded.label_en,
  label_fr = excluded.label_fr,
  label_es = excluded.label_es,
  sort_order = excluded.sort_order,
  is_active = excluded.is_active;

-- 3) RLS for defaults: read-only for public, manage by restaurant members is optional (but defaults are global)
alter table public.event_types_default enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies where schemaname='public' and tablename='event_types_default' and policyname='event_types_default_public_read'
  ) then
    create policy event_types_default_public_read
      on public.event_types_default
      for select
      using (is_active = true);
  end if;
end $$;

-- Note: we intentionally don't add write policies here to keep defaults protected.
-- Admin editing defaults can be implemented later via service role or explicit policy.

-- 4) Clone function: copies defaults into per-tenant event_types if missing
create or replace function public.clone_event_types_defaults(p_restaurant_id uuid)
returns int
language plpgsql
security definer
as $$
declare
  v_inserted int := 0;
begin
  if p_restaurant_id is null then
    return 0;
  end if;

  insert into public.event_types (restaurant_id, code, label_it, label_en, label_fr, label_es, sort_order, is_active)
  select
    p_restaurant_id,
    d.code,
    d.label_it,
    d.label_en,
    d.label_fr,
    d.label_es,
    d.sort_order,
    d.is_active
  from public.event_types_default d
  where d.is_active = true
    and not exists (
      select 1
      from public.event_types t
      where t.restaurant_id = p_restaurant_id
        and t.code = d.code
    );

  get diagnostics v_inserted = row_count;
  return v_inserted;
end;
$$;

-- Grant execute to authenticated (optional). If you prefer only service-role usage, remove this.
grant execute on function public.clone_event_types_defaults(uuid) to authenticated;
