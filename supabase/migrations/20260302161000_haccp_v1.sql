-- supabase/migrations/20260302160000_haccp_v1.sql
-- HACCP v1 (Enterprise 2030): Temperature + Conservazione/Scadenze + Pulizie/Sanificazioni + Checklist Operative
-- Multi-tenant, membership-first, fail-closed, RLS everywhere
-- NOTE: progettato per log giornalieri e audit trail (no delete in pratica: usiamo is_active/archiviazione)

begin;

-- 0) Extensions (uuid)
create extension if not exists pgcrypto;

-- 1) Helpers: updated_at trigger
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 2) HACCP: Assets (frigoriferi, freezer, abbattitore, banco frigo, ecc.)
create table if not exists public.haccp_assets (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null,
  asset_type text not null,               -- 'fridge' | 'freezer' | 'blast_chiller' | 'hot_holding' | 'other'
  label text not null,                    -- es: "Frigo 1", "Freezer Pesce", "Banco Frigo Bar"
  location text null,                     -- es: "Cucina", "Bar", "Magazzino"
  serial_number text null,
  min_temp_c numeric null,                -- soglia interna (se impostata)
  max_temp_c numeric null,                -- soglia interna (se impostata)
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists haccp_assets_restaurant_idx on public.haccp_assets (restaurant_id);
create index if not exists haccp_assets_active_idx on public.haccp_assets (restaurant_id, is_active);

drop trigger if exists trg_haccp_assets_updated_at on public.haccp_assets;
create trigger trg_haccp_assets_updated_at
before update on public.haccp_assets
for each row execute function public.set_updated_at();

alter table public.haccp_assets
  drop constraint if exists haccp_assets_asset_type_check;
alter table public.haccp_assets
  add constraint haccp_assets_asset_type_check
  check (asset_type in ('fridge','freezer','blast_chiller','hot_holding','other'));

-- 3) HACCP: Temperature logs (registri temperature)
create table if not exists public.haccp_temperature_logs (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null,
  asset_id uuid not null references public.haccp_assets(id) on delete restrict,
  measured_at timestamptz not null,        -- quando è stata rilevata
  temperature_c numeric not null,          -- valore rilevato
  method text null,                        -- 'manual' | 'probe' | 'sensor' (se in futuro)
  notes text null,                         -- note / azioni correttive
  corrective_action text null,             -- azione correttiva sintetica
  recorded_by uuid null,                   -- auth.uid() (best effort)
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists haccp_temp_logs_restaurant_measured_idx
  on public.haccp_temperature_logs (restaurant_id, measured_at desc);

create index if not exists haccp_temp_logs_asset_measured_idx
  on public.haccp_temperature_logs (asset_id, measured_at desc);

drop trigger if exists trg_haccp_temp_logs_updated_at on public.haccp_temperature_logs;
create trigger trg_haccp_temp_logs_updated_at
before update on public.haccp_temperature_logs
for each row execute function public.set_updated_at();

-- Vincolo "ragionevole" (evita errori assurdi). Modifica se vuoi.
alter table public.haccp_temperature_logs
  drop constraint if exists haccp_temperature_logs_range_check;
alter table public.haccp_temperature_logs
  add constraint haccp_temperature_logs_range_check
  check (temperature_c >= -60 and temperature_c <= 140);

-- 4) HACCP: Scadenze / conservazione (lotti e date)
-- Questo copre: scadenze, lotto, data apertura, data preparazione, conservazione (frigo/freezer), note.
create table if not exists public.haccp_storage_items (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null,
  item_name text not null,                 -- es: "Mozzarella", "Salsa pomodoro", "Tonno"
  storage_type text not null,              -- 'fridge' | 'freezer' | 'dry' | 'other'
  asset_id uuid null references public.haccp_assets(id) on delete set null, -- se legato a un frigo/freezer specifico
  lot_code text null,
  supplier text null,
  received_on date null,                   -- data ricezione
  prepared_on date null,                   -- data preparazione
  opened_on date null,                     -- data apertura
  expiry_on date null,                     -- scadenza
  discard_on date null,                    -- data entro cui eliminare (utile per "aperto il ...")
  quantity_text text null,                 -- es: "2 kg", "1 vaschetta"
  notes text null,
  is_active boolean not null default true, -- false = archiviato/finito
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists haccp_storage_items_restaurant_idx on public.haccp_storage_items (restaurant_id);
create index if not exists haccp_storage_items_expiry_idx on public.haccp_storage_items (restaurant_id, expiry_on);
create index if not exists haccp_storage_items_discard_idx on public.haccp_storage_items (restaurant_id, discard_on);
create index if not exists haccp_storage_items_active_idx on public.haccp_storage_items (restaurant_id, is_active);

drop trigger if exists trg_haccp_storage_items_updated_at on public.haccp_storage_items;
create trigger trg_haccp_storage_items_updated_at
before update on public.haccp_storage_items
for each row execute function public.set_updated_at();

alter table public.haccp_storage_items
  drop constraint if exists haccp_storage_items_storage_type_check;
alter table public.haccp_storage_items
  add constraint haccp_storage_items_storage_type_check
  check (storage_type in ('fridge','freezer','dry','other'));

-- 5) HACCP: Pulizie / sanificazioni (piano e registri)
create table if not exists public.haccp_cleaning_areas (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null,
  area_name text not null,                 -- es: "Cucina", "Bagni", "Banco Bar", "Magazzino"
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists haccp_cleaning_areas_restaurant_idx on public.haccp_cleaning_areas (restaurant_id);
create index if not exists haccp_cleaning_areas_active_idx on public.haccp_cleaning_areas (restaurant_id, is_active);

drop trigger if exists trg_haccp_cleaning_areas_updated_at on public.haccp_cleaning_areas;
create trigger trg_haccp_cleaning_areas_updated_at
before update on public.haccp_cleaning_areas
for each row execute function public.set_updated_at();

create table if not exists public.haccp_cleaning_tasks (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null,
  area_id uuid not null references public.haccp_cleaning_areas(id) on delete restrict,
  task_name text not null,                 -- es: "Sanifica banco lavoro", "Pulizia frigo guarnizioni"
  frequency text not null,                 -- 'daily'|'weekly'|'monthly'|'on_demand'
  preferred_time text null,                -- es: "apertura" | "chiusura" | "dopo servizio"
  product_used text null,                  -- detergente/disinfettante
  method text null,                        -- come farla
  requires_note boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists haccp_cleaning_tasks_restaurant_idx on public.haccp_cleaning_tasks (restaurant_id);
create index if not exists haccp_cleaning_tasks_area_idx on public.haccp_cleaning_tasks (area_id);
create index if not exists haccp_cleaning_tasks_active_idx on public.haccp_cleaning_tasks (restaurant_id, is_active);

drop trigger if exists trg_haccp_cleaning_tasks_updated_at on public.haccp_cleaning_tasks;
create trigger trg_haccp_cleaning_tasks_updated_at
before update on public.haccp_cleaning_tasks
for each row execute function public.set_updated_at();

alter table public.haccp_cleaning_tasks
  drop constraint if exists haccp_cleaning_tasks_frequency_check;
alter table public.haccp_cleaning_tasks
  add constraint haccp_cleaning_tasks_frequency_check
  check (frequency in ('daily','weekly','monthly','on_demand'));

create table if not exists public.haccp_cleaning_logs (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null,
  task_id uuid not null references public.haccp_cleaning_tasks(id) on delete restrict,
  performed_on date not null,              -- giorno (utile per registri)
  performed_at timestamptz null,           -- timestamp se lo vuoi
  ok boolean not null default true,
  note text null,
  performed_by uuid null,                  -- auth uid best-effort
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- evita doppi: stessa task nello stesso giorno
  constraint haccp_cleaning_logs_unique_per_day unique (task_id, performed_on)
);

create index if not exists haccp_cleaning_logs_restaurant_day_idx
  on public.haccp_cleaning_logs (restaurant_id, performed_on desc);

drop trigger if exists trg_haccp_cleaning_logs_updated_at on public.haccp_cleaning_logs;
create trigger trg_haccp_cleaning_logs_updated_at
before update on public.haccp_cleaning_logs
for each row execute function public.set_updated_at();

-- 6) HACCP: Checklist operative (Apertura / Chiusura / Ricevimento merce / Conservazione)
-- Template (tenant o global). Runs = esecuzioni giornaliere.
create table if not exists public.haccp_checklists (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid null,                 -- null = template globale (opzionale)
  code text not null,                      -- es: 'opening', 'closing', 'receiving', 'storage'
  title text not null,                     -- es: "Checklist Apertura"
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint haccp_checklists_code_unique unique (restaurant_id, code)
);

create index if not exists haccp_checklists_restaurant_idx on public.haccp_checklists (restaurant_id);
create index if not exists haccp_checklists_active_idx on public.haccp_checklists (restaurant_id, is_active);

drop trigger if exists trg_haccp_checklists_updated_at on public.haccp_checklists;
create trigger trg_haccp_checklists_updated_at
before update on public.haccp_checklists
for each row execute function public.set_updated_at();

create table if not exists public.haccp_checklist_items (
  id uuid primary key default gen_random_uuid(),
  checklist_id uuid not null references public.haccp_checklists(id) on delete cascade,
  item_order int not null default 1,
  label text not null,                     -- es: "Controlla temperature frighi", "Lavaggio mani + DPI"
  requires_note boolean not null default false,
  is_critical boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists haccp_checklist_items_checklist_idx on public.haccp_checklist_items (checklist_id, item_order);

drop trigger if exists trg_haccp_checklist_items_updated_at on public.haccp_checklist_items;
create trigger trg_haccp_checklist_items_updated_at
before update on public.haccp_checklist_items
for each row execute function public.set_updated_at();

create table if not exists public.haccp_checklist_runs (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null,
  checklist_id uuid not null references public.haccp_checklists(id) on delete restrict,
  run_date date not null,                  -- data locale (Europe/Rome gestita lato app)
  status text not null default 'open',     -- open|completed|cancelled
  completed_at timestamptz null,
  completed_by uuid null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint haccp_checklist_runs_unique unique (restaurant_id, checklist_id, run_date)
);

create index if not exists haccp_checklist_runs_restaurant_date_idx
  on public.haccp_checklist_runs (restaurant_id, run_date desc);

alter table public.haccp_checklist_runs
  drop constraint if exists haccp_checklist_runs_status_check;
alter table public.haccp_checklist_runs
  add constraint haccp_checklist_runs_status_check
  check (status in ('open','completed','cancelled'));

drop trigger if exists trg_haccp_checklist_runs_updated_at on public.haccp_checklist_runs;
create trigger trg_haccp_checklist_runs_updated_at
before update on public.haccp_checklist_runs
for each row execute function public.set_updated_at();

create table if not exists public.haccp_checklist_run_items (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null,
  run_id uuid not null references public.haccp_checklist_runs(id) on delete cascade,
  item_id uuid not null references public.haccp_checklist_items(id) on delete restrict,
  ok boolean null,                         -- null finché non compilato
  note text null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint haccp_run_items_unique unique (run_id, item_id)
);

create index if not exists haccp_checklist_run_items_run_idx on public.haccp_checklist_run_items (run_id);
create index if not exists haccp_checklist_run_items_restaurant_idx on public.haccp_checklist_run_items (restaurant_id);

drop trigger if exists trg_haccp_checklist_run_items_updated_at on public.haccp_checklist_run_items;
create trigger trg_haccp_checklist_run_items_updated_at
before update on public.haccp_checklist_run_items
for each row execute function public.set_updated_at();

-- 7) RLS: enable everywhere
alter table public.haccp_assets enable row level security;
alter table public.haccp_temperature_logs enable row level security;
alter table public.haccp_storage_items enable row level security;
alter table public.haccp_cleaning_areas enable row level security;
alter table public.haccp_cleaning_tasks enable row level security;
alter table public.haccp_cleaning_logs enable row level security;
alter table public.haccp_checklists enable row level security;
alter table public.haccp_checklist_items enable row level security;
alter table public.haccp_checklist_runs enable row level security;
alter table public.haccp_checklist_run_items enable row level security;

-- 8) RLS Policies (membership-first, fail-closed)
-- NOTE: usiamo restaurant_members(auth_user_id, restaurant_id)

-- Assets
drop policy if exists "haccp_assets_select" on public.haccp_assets;
create policy "haccp_assets_select"
on public.haccp_assets for select
using (
  exists (
    select 1 from public.restaurant_members rm
    where rm.restaurant_id = haccp_assets.restaurant_id
      and rm.auth_user_id = auth.uid()
  )
);

drop policy if exists "haccp_assets_insert" on public.haccp_assets;
create policy "haccp_assets_insert"
on public.haccp_assets for insert
with check (
  exists (
    select 1 from public.restaurant_members rm
    where rm.restaurant_id = haccp_assets.restaurant_id
      and rm.auth_user_id = auth.uid()
  )
);

drop policy if exists "haccp_assets_update" on public.haccp_assets;
create policy "haccp_assets_update"
on public.haccp_assets for update
using (
  exists (
    select 1 from public.restaurant_members rm
    where rm.restaurant_id = haccp_assets.restaurant_id
      and rm.auth_user_id = auth.uid()
  )
)
with check (
  exists (
    select 1 from public.restaurant_members rm
    where rm.restaurant_id = haccp_assets.restaurant_id
      and rm.auth_user_id = auth.uid()
  )
);

-- Temperature logs
drop policy if exists "haccp_temp_select" on public.haccp_temperature_logs;
create policy "haccp_temp_select"
on public.haccp_temperature_logs for select
using (
  exists (
    select 1 from public.restaurant_members rm
    where rm.restaurant_id = haccp_temperature_logs.restaurant_id
      and rm.auth_user_id = auth.uid()
  )
);

drop policy if exists "haccp_temp_insert" on public.haccp_temperature_logs;
create policy "haccp_temp_insert"
on public.haccp_temperature_logs for insert
with check (
  exists (
    select 1 from public.restaurant_members rm
    where rm.restaurant_id = haccp_temperature_logs.restaurant_id
      and rm.auth_user_id = auth.uid()
  )
);

drop policy if exists "haccp_temp_update" on public.haccp_temperature_logs;
create policy "haccp_temp_update"
on public.haccp_temperature_logs for update
using (
  exists (
    select 1 from public.restaurant_members rm
    where rm.restaurant_id = haccp_temperature_logs.restaurant_id
      and rm.auth_user_id = auth.uid()
  )
)
with check (
  exists (
    select 1 from public.restaurant_members rm
    where rm.restaurant_id = haccp_temperature_logs.restaurant_id
      and rm.auth_user_id = auth.uid()
  )
);

-- Storage items
drop policy if exists "haccp_storage_select" on public.haccp_storage_items;
create policy "haccp_storage_select"
on public.haccp_storage_items for select
using (
  exists (
    select 1 from public.restaurant_members rm
    where rm.restaurant_id = haccp_storage_items.restaurant_id
      and rm.auth_user_id = auth.uid()
  )
);

drop policy if exists "haccp_storage_insert" on public.haccp_storage_items;
create policy "haccp_storage_insert"
on public.haccp_storage_items for insert
with check (
  exists (
    select 1 from public.restaurant_members rm
    where rm.restaurant_id = haccp_storage_items.restaurant_id
      and rm.auth_user_id = auth.uid()
  )
);

drop policy if exists "haccp_storage_update" on public.haccp_storage_items;
create policy "haccp_storage_update"
on public.haccp_storage_items for update
using (
  exists (
    select 1 from public.restaurant_members rm
    where rm.restaurant_id = haccp_storage_items.restaurant_id
      and rm.auth_user_id = auth.uid()
  )
)
with check (
  exists (
    select 1 from public.restaurant_members rm
    where rm.restaurant_id = haccp_storage_items.restaurant_id
      and rm.auth_user_id = auth.uid()
  )
);

-- Cleaning areas/tasks/logs
drop policy if exists "haccp_cleaning_areas_select" on public.haccp_cleaning_areas;
create policy "haccp_cleaning_areas_select"
on public.haccp_cleaning_areas for select
using (
  exists (
    select 1 from public.restaurant_members rm
    where rm.restaurant_id = haccp_cleaning_areas.restaurant_id
      and rm.auth_user_id = auth.uid()
  )
);

drop policy if exists "haccp_cleaning_areas_write" on public.haccp_cleaning_areas;
create policy "haccp_cleaning_areas_write"
on public.haccp_cleaning_areas for insert
with check (
  exists (
    select 1 from public.restaurant_members rm
    where rm.restaurant_id = haccp_cleaning_areas.restaurant_id
      and rm.auth_user_id = auth.uid()
  )
);

drop policy if exists "haccp_cleaning_areas_update" on public.haccp_cleaning_areas;
create policy "haccp_cleaning_areas_update"
on public.haccp_cleaning_areas for update
using (
  exists (
    select 1 from public.restaurant_members rm
    where rm.restaurant_id = haccp_cleaning_areas.restaurant_id
      and rm.auth_user_id = auth.uid()
  )
)
with check (
  exists (
    select 1 from public.restaurant_members rm
    where rm.restaurant_id = haccp_cleaning_areas.restaurant_id
      and rm.auth_user_id = auth.uid()
  )
);

drop policy if exists "haccp_cleaning_tasks_select" on public.haccp_cleaning_tasks;
create policy "haccp_cleaning_tasks_select"
on public.haccp_cleaning_tasks for select
using (
  exists (
    select 1 from public.restaurant_members rm
    where rm.restaurant_id = haccp_cleaning_tasks.restaurant_id
      and rm.auth_user_id = auth.uid()
  )
);

drop policy if exists "haccp_cleaning_tasks_insert" on public.haccp_cleaning_tasks;
create policy "haccp_cleaning_tasks_insert"
on public.haccp_cleaning_tasks for insert
with check (
  exists (
    select 1 from public.restaurant_members rm
    where rm.restaurant_id = haccp_cleaning_tasks.restaurant_id
      and rm.auth_user_id = auth.uid()
  )
);

drop policy if exists "haccp_cleaning_tasks_update" on public.haccp_cleaning_tasks;
create policy "haccp_cleaning_tasks_update"
on public.haccp_cleaning_tasks for update
using (
  exists (
    select 1 from public.restaurant_members rm
    where rm.restaurant_id = haccp_cleaning_tasks.restaurant_id
      and rm.auth_user_id = auth.uid()
  )
)
with check (
  exists (
    select 1 from public.restaurant_members rm
    where rm.restaurant_id = haccp_cleaning_tasks.restaurant_id
      and rm.auth_user_id = auth.uid()
  )
);

drop policy if exists "haccp_cleaning_logs_select" on public.haccp_cleaning_logs;
create policy "haccp_cleaning_logs_select"
on public.haccp_cleaning_logs for select
using (
  exists (
    select 1 from public.restaurant_members rm
    where rm.restaurant_id = haccp_cleaning_logs.restaurant_id
      and rm.auth_user_id = auth.uid()
  )
);

drop policy if exists "haccp_cleaning_logs_insert" on public.haccp_cleaning_logs;
create policy "haccp_cleaning_logs_insert"
on public.haccp_cleaning_logs for insert
with check (
  exists (
    select 1 from public.restaurant_members rm
    where rm.restaurant_id = haccp_cleaning_logs.restaurant_id
      and rm.auth_user_id = auth.uid()
  )
);

drop policy if exists "haccp_cleaning_logs_update" on public.haccp_cleaning_logs;
create policy "haccp_cleaning_logs_update"
on public.haccp_cleaning_logs for update
using (
  exists (
    select 1 from public.restaurant_members rm
    where rm.restaurant_id = haccp_cleaning_logs.restaurant_id
      and rm.auth_user_id = auth.uid()
  )
)
with check (
  exists (
    select 1 from public.restaurant_members rm
    where rm.restaurant_id = haccp_cleaning_logs.restaurant_id
      and rm.auth_user_id = auth.uid()
  )
);

-- Checklists templates:
-- tenant template: solo membri
-- global template (restaurant_id null): leggibile da membri (per partire), scrivibile SOLO service/admin (opzionale: qui la lasciamo read-only per tutti)
drop policy if exists "haccp_checklists_select" on public.haccp_checklists;
create policy "haccp_checklists_select"
on public.haccp_checklists for select
using (
  (restaurant_id is null) OR
  exists (
    select 1 from public.restaurant_members rm
    where rm.restaurant_id = haccp_checklists.restaurant_id
      and rm.auth_user_id = auth.uid()
  )
);

drop policy if exists "haccp_checklists_write_tenant" on public.haccp_checklists;
create policy "haccp_checklists_write_tenant"
on public.haccp_checklists for insert
with check (
  restaurant_id is not null AND
  exists (
    select 1 from public.restaurant_members rm
    where rm.restaurant_id = haccp_checklists.restaurant_id
      and rm.auth_user_id = auth.uid()
  )
);

drop policy if exists "haccp_checklists_update_tenant" on public.haccp_checklists;
create policy "haccp_checklists_update_tenant"
on public.haccp_checklists for update
using (
  restaurant_id is not null AND
  exists (
    select 1 from public.restaurant_members rm
    where rm.restaurant_id = haccp_checklists.restaurant_id
      and rm.auth_user_id = auth.uid()
  )
)
with check (
  restaurant_id is not null AND
  exists (
    select 1 from public.restaurant_members rm
    where rm.restaurant_id = haccp_checklists.restaurant_id
      and rm.auth_user_id = auth.uid()
  )
);

-- Checklist items: access via checklist select
drop policy if exists "haccp_checklist_items_select" on public.haccp_checklist_items;
create policy "haccp_checklist_items_select"
on public.haccp_checklist_items for select
using (
  exists (
    select 1
    from public.haccp_checklists c
    where c.id = haccp_checklist_items.checklist_id
      and (
        c.restaurant_id is null OR
        exists (
          select 1 from public.restaurant_members rm
          where rm.restaurant_id = c.restaurant_id
            and rm.auth_user_id = auth.uid()
        )
      )
  )
);

drop policy if exists "haccp_checklist_items_write_tenant" on public.haccp_checklist_items;
create policy "haccp_checklist_items_write_tenant"
on public.haccp_checklist_items for insert
with check (
  exists (
    select 1
    from public.haccp_checklists c
    where c.id = haccp_checklist_items.checklist_id
      and c.restaurant_id is not null
      and exists (
        select 1 from public.restaurant_members rm
        where rm.restaurant_id = c.restaurant_id
          and rm.auth_user_id = auth.uid()
      )
  )
);

drop policy if exists "haccp_checklist_items_update_tenant" on public.haccp_checklist_items;
create policy "haccp_checklist_items_update_tenant"
on public.haccp_checklist_items for update
using (
  exists (
    select 1
    from public.haccp_checklists c
    where c.id = haccp_checklist_items.checklist_id
      and c.restaurant_id is not null
      and exists (
        select 1 from public.restaurant_members rm
        where rm.restaurant_id = c.restaurant_id
          and rm.auth_user_id = auth.uid()
      )
  )
)
with check (
  exists (
    select 1
    from public.haccp_checklists c
    where c.id = haccp_checklist_items.checklist_id
      and c.restaurant_id is not null
      and exists (
        select 1 from public.restaurant_members rm
        where rm.restaurant_id = c.restaurant_id
          and rm.auth_user_id = auth.uid()
      )
  )
);

-- Checklist runs / run items (sempre tenant)
drop policy if exists "haccp_runs_select" on public.haccp_checklist_runs;
create policy "haccp_runs_select"
on public.haccp_checklist_runs for select
using (
  exists (
    select 1 from public.restaurant_members rm
    where rm.restaurant_id = haccp_checklist_runs.restaurant_id
      and rm.auth_user_id = auth.uid()
  )
);

drop policy if exists "haccp_runs_insert" on public.haccp_checklist_runs;
create policy "haccp_runs_insert"
on public.haccp_checklist_runs for insert
with check (
  exists (
    select 1 from public.restaurant_members rm
    where rm.restaurant_id = haccp_checklist_runs.restaurant_id
      and rm.auth_user_id = auth.uid()
  )
);

drop policy if exists "haccp_runs_update" on public.haccp_checklist_runs;
create policy "haccp_runs_update"
on public.haccp_checklist_runs for update
using (
  exists (
    select 1 from public.restaurant_members rm
    where rm.restaurant_id = haccp_checklist_runs.restaurant_id
      and rm.auth_user_id = auth.uid()
  )
)
with check (
  exists (
    select 1 from public.restaurant_members rm
    where rm.restaurant_id = haccp_checklist_runs.restaurant_id
      and rm.auth_user_id = auth.uid()
  )
);

drop policy if exists "haccp_run_items_select" on public.haccp_checklist_run_items;
create policy "haccp_run_items_select"
on public.haccp_checklist_run_items for select
using (
  exists (
    select 1 from public.restaurant_members rm
    where rm.restaurant_id = haccp_checklist_run_items.restaurant_id
      and rm.auth_user_id = auth.uid()
  )
);

drop policy if exists "haccp_run_items_insert" on public.haccp_checklist_run_items;
create policy "haccp_run_items_insert"
on public.haccp_checklist_run_items for insert
with check (
  exists (
    select 1 from public.restaurant_members rm
    where rm.restaurant_id = haccp_checklist_run_items.restaurant_id
      and rm.auth_user_id = auth.uid()
  )
);

drop policy if exists "haccp_run_items_update" on public.haccp_checklist_run_items;
create policy "haccp_run_items_update"
on public.haccp_checklist_run_items for update
using (
  exists (
    select 1 from public.restaurant_members rm
    where rm.restaurant_id = haccp_checklist_run_items.restaurant_id
      and rm.auth_user_id = auth.uid()
  )
)
with check (
  exists (
    select 1 from public.restaurant_members rm
    where rm.restaurant_id = haccp_checklist_run_items.restaurant_id
      and rm.auth_user_id = auth.uid()
  )
);

commit;