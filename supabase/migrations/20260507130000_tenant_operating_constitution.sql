-- 20260507130000_tenant_operating_constitution.sql
-- N.tenant.standards.1
-- Costituzione operativa del locale: standard approvati, versioni,
-- revisioni e coda conflitti tenant-safe.
--
-- Regola prodotto:
-- Lo standard approvato non viene mai sovrascritto dalla memoria vissuta.
-- La memoria puo alzare una bandiera; il titolare decide sempre.

create extension if not exists pgcrypto;

-- ============================================================
-- Updated-at helper dedicato, per non dipendere da helper globali.
-- ============================================================
create or replace function public.set_tenant_operating_constitution_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ============================================================
-- 1. Costituzioni operative
-- ============================================================
create table if not exists public.tenant_operating_constitutions (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,

  version integer not null default 1 check (version > 0),
  status text not null default 'draft'
    check (status in ('draft', 'published', 'archived')),

  title text not null default 'Costituzione operativa del locale',
  summary text null,

  approved_by uuid null references auth.users(id),
  approved_at timestamptz null,
  archived_at timestamptz null,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint tenant_operating_constitutions_publish_requires_approval
    check (
      status <> 'published'
      or (approved_by is not null and approved_at is not null)
    ),
  constraint tenant_operating_constitutions_archive_requires_time
    check (status <> 'archived' or archived_at is not null)
);

create unique index if not exists tenant_operating_constitutions_restaurant_version_uidx
  on public.tenant_operating_constitutions (restaurant_id, version);

-- Una sola costituzione published per tenant. Draft e archived possono essere piu di una.
create unique index if not exists tenant_operating_constitutions_one_published_per_tenant_uidx
  on public.tenant_operating_constitutions (restaurant_id)
  where status = 'published';

create unique index if not exists tenant_operating_constitutions_id_restaurant_uidx
  on public.tenant_operating_constitutions (id, restaurant_id);

create index if not exists tenant_operating_constitutions_restaurant_status_idx
  on public.tenant_operating_constitutions (restaurant_id, status);

drop trigger if exists tenant_operating_constitutions_updated_at
  on public.tenant_operating_constitutions;

create trigger tenant_operating_constitutions_updated_at
  before update on public.tenant_operating_constitutions
  for each row
  execute function public.set_tenant_operating_constitution_updated_at();

-- ============================================================
-- 2. Principi della costituzione
-- ============================================================
create table if not exists public.tenant_operating_constitution_items (
  id uuid primary key default gen_random_uuid(),
  constitution_id uuid not null,
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,

  area text not null
    check (area in (
      'identita_servizio',
      'cliente_e_sala',
      'squadra_e_ruoli',
      'qualita_compromessi',
      'menu_e_costi',
      'eventi_comunicazione',
      'controlli_sensibili'
    )),

  priority integer not null default 50,
  rule_text text not null,
  exceptions text null,
  severity text not null default 'standard'
    check (severity in ('bloccante', 'importante', 'standard', 'preferenza')),

  active boolean not null default true,
  notes text null,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint tenant_operating_constitution_items_constitution_fk
    foreign key (constitution_id, restaurant_id)
    references public.tenant_operating_constitutions (id, restaurant_id)
    on delete cascade
);

create unique index if not exists tenant_operating_constitution_items_id_restaurant_uidx
  on public.tenant_operating_constitution_items (id, restaurant_id);

create index if not exists tenant_operating_constitution_items_constitution_idx
  on public.tenant_operating_constitution_items (constitution_id, area, priority);

create index if not exists tenant_operating_constitution_items_restaurant_idx
  on public.tenant_operating_constitution_items (restaurant_id, active);

drop trigger if exists tenant_operating_constitution_items_updated_at
  on public.tenant_operating_constitution_items;

create trigger tenant_operating_constitution_items_updated_at
  before update on public.tenant_operating_constitution_items
  for each row
  execute function public.set_tenant_operating_constitution_updated_at();

-- ============================================================
-- 3. Revisioni approvate
-- ============================================================
create table if not exists public.tenant_operating_constitution_revisions (
  id uuid primary key default gen_random_uuid(),
  constitution_id uuid not null,
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,

  version_from integer not null check (version_from > 0),
  version_to integer not null check (version_to > 0),

  changed_area text null
    check (
      changed_area is null
      or changed_area in (
        'identita_servizio',
        'cliente_e_sala',
        'squadra_e_ruoli',
        'qualita_compromessi',
        'menu_e_costi',
        'eventi_comunicazione',
        'controlli_sensibili'
      )
    ),
  changed_item_id uuid null,

  diff_summary text not null,
  reason text null,
  triggered_by text not null
    check (triggered_by in ('titolare', 'nora_conflict', 'onboarding', 'system')),

  approved_by uuid not null references auth.users(id),
  approved_at timestamptz not null default now(),

  created_at timestamptz not null default now(),

  constraint tenant_operating_constitution_revisions_version_progression
    check (version_to > version_from),
  constraint tenant_operating_constitution_revisions_constitution_fk
    foreign key (constitution_id, restaurant_id)
    references public.tenant_operating_constitutions (id, restaurant_id)
    on delete cascade,
  constraint tenant_operating_constitution_revisions_item_fk
    foreign key (changed_item_id, restaurant_id)
    references public.tenant_operating_constitution_items (id, restaurant_id)
    on delete set null (changed_item_id)
);

create index if not exists tenant_operating_constitution_revisions_constitution_idx
  on public.tenant_operating_constitution_revisions (constitution_id, approved_at desc);

create index if not exists tenant_operating_constitution_revisions_restaurant_idx
  on public.tenant_operating_constitution_revisions (restaurant_id, approved_at desc);

-- ============================================================
-- 4. Conflitti Nora: coda di revisione del titolare
-- ============================================================
create table if not exists public.tenant_operating_constitution_conflicts (
  id uuid primary key default gen_random_uuid(),
  constitution_id uuid not null,
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  item_id uuid null,

  conflict_summary text not null,
  memory_signal text null,
  standard_rule text null,
  impact_surface text[] not null default '{}'::text[],
  reversibility text null
    check (
      reversibility is null
      or reversibility in (
        'quick_reversible',
        'shift_limited',
        'trace_leaving',
        'structural',
        'unknown'
      )
    ),

  status text not null default 'open'
    check (status in ('open', 'acknowledged', 'resolved', 'dismissed')),

  resolution text null
    check (
      resolution is null
      or resolution in (
        'confirmed',
        'exception_added',
        'constitution_updated',
        'dismissed'
      )
    ),
  resolution_notes text null,
  resolved_by uuid null references auth.users(id),
  resolved_at timestamptz null,

  detected_at timestamptz not null default now(),
  session_context text null,
  created_at timestamptz not null default now(),

  constraint tenant_operating_constitution_conflicts_constitution_fk
    foreign key (constitution_id, restaurant_id)
    references public.tenant_operating_constitutions (id, restaurant_id)
    on delete cascade,
  constraint tenant_operating_constitution_conflicts_item_fk
    foreign key (item_id, restaurant_id)
    references public.tenant_operating_constitution_items (id, restaurant_id)
    on delete set null (item_id),
  constraint tenant_operating_constitution_conflicts_resolution_state
    check (
      (status in ('open', 'acknowledged') and resolution is null and resolved_at is null)
      or
      (status = 'resolved' and resolution in ('confirmed', 'exception_added', 'constitution_updated') and resolved_by is not null and resolved_at is not null)
      or
      (status = 'dismissed' and resolution = 'dismissed' and resolved_by is not null and resolved_at is not null)
    )
);

create index if not exists tenant_operating_constitution_conflicts_open_idx
  on public.tenant_operating_constitution_conflicts (restaurant_id, status, detected_at desc);

create index if not exists tenant_operating_constitution_conflicts_constitution_idx
  on public.tenant_operating_constitution_conflicts (constitution_id, status);

-- ============================================================
-- RLS tenant-safe.
-- Lettura: membri del locale.
-- Scrittura gestionale: owner/admin.
-- Insert conflitti: membri del locale o service role; la risoluzione resta owner/admin.
-- ============================================================
alter table public.tenant_operating_constitutions enable row level security;
alter table public.tenant_operating_constitution_items enable row level security;
alter table public.tenant_operating_constitution_revisions enable row level security;
alter table public.tenant_operating_constitution_conflicts enable row level security;

drop policy if exists tenant_operating_constitutions_select_member
  on public.tenant_operating_constitutions;
drop policy if exists tenant_operating_constitutions_write_owner_admin
  on public.tenant_operating_constitutions;

create policy tenant_operating_constitutions_select_member
  on public.tenant_operating_constitutions
  for select
  to authenticated
  using (public.is_restaurant_member(restaurant_id));

create policy tenant_operating_constitutions_write_owner_admin
  on public.tenant_operating_constitutions
  for all
  to authenticated
  using (
    exists (
      select 1
      from public.restaurant_members rm
      where rm.restaurant_id = tenant_operating_constitutions.restaurant_id
        and (rm.auth_user_id = auth.uid() or rm.user_id = auth.uid())
        and rm.role in ('owner', 'admin')
    )
  )
  with check (
    exists (
      select 1
      from public.restaurant_members rm
      where rm.restaurant_id = tenant_operating_constitutions.restaurant_id
        and (rm.auth_user_id = auth.uid() or rm.user_id = auth.uid())
        and rm.role in ('owner', 'admin')
    )
  );

drop policy if exists tenant_operating_constitution_items_select_member
  on public.tenant_operating_constitution_items;
drop policy if exists tenant_operating_constitution_items_write_owner_admin
  on public.tenant_operating_constitution_items;

create policy tenant_operating_constitution_items_select_member
  on public.tenant_operating_constitution_items
  for select
  to authenticated
  using (public.is_restaurant_member(restaurant_id));

create policy tenant_operating_constitution_items_write_owner_admin
  on public.tenant_operating_constitution_items
  for all
  to authenticated
  using (
    exists (
      select 1
      from public.restaurant_members rm
      where rm.restaurant_id = tenant_operating_constitution_items.restaurant_id
        and (rm.auth_user_id = auth.uid() or rm.user_id = auth.uid())
        and rm.role in ('owner', 'admin')
    )
  )
  with check (
    exists (
      select 1
      from public.restaurant_members rm
      where rm.restaurant_id = tenant_operating_constitution_items.restaurant_id
        and (rm.auth_user_id = auth.uid() or rm.user_id = auth.uid())
        and rm.role in ('owner', 'admin')
    )
  );

drop policy if exists tenant_operating_constitution_revisions_select_member
  on public.tenant_operating_constitution_revisions;
drop policy if exists tenant_operating_constitution_revisions_insert_owner_admin
  on public.tenant_operating_constitution_revisions;

create policy tenant_operating_constitution_revisions_select_member
  on public.tenant_operating_constitution_revisions
  for select
  to authenticated
  using (public.is_restaurant_member(restaurant_id));

create policy tenant_operating_constitution_revisions_insert_owner_admin
  on public.tenant_operating_constitution_revisions
  for insert
  to authenticated
  with check (
    exists (
      select 1
      from public.restaurant_members rm
      where rm.restaurant_id = tenant_operating_constitution_revisions.restaurant_id
        and (rm.auth_user_id = auth.uid() or rm.user_id = auth.uid())
        and rm.role in ('owner', 'admin')
    )
  );

drop policy if exists tenant_operating_constitution_conflicts_select_member
  on public.tenant_operating_constitution_conflicts;
drop policy if exists tenant_operating_constitution_conflicts_insert_member
  on public.tenant_operating_constitution_conflicts;
drop policy if exists tenant_operating_constitution_conflicts_update_owner_admin
  on public.tenant_operating_constitution_conflicts;

create policy tenant_operating_constitution_conflicts_select_member
  on public.tenant_operating_constitution_conflicts
  for select
  to authenticated
  using (public.is_restaurant_member(restaurant_id));

create policy tenant_operating_constitution_conflicts_insert_member
  on public.tenant_operating_constitution_conflicts
  for insert
  to authenticated
  with check (public.is_restaurant_member(restaurant_id));

create policy tenant_operating_constitution_conflicts_update_owner_admin
  on public.tenant_operating_constitution_conflicts
  for update
  to authenticated
  using (
    exists (
      select 1
      from public.restaurant_members rm
      where rm.restaurant_id = tenant_operating_constitution_conflicts.restaurant_id
        and (rm.auth_user_id = auth.uid() or rm.user_id = auth.uid())
        and rm.role in ('owner', 'admin')
    )
  )
  with check (
    exists (
      select 1
      from public.restaurant_members rm
      where rm.restaurant_id = tenant_operating_constitution_conflicts.restaurant_id
        and (rm.auth_user_id = auth.uid() or rm.user_id = auth.uid())
        and rm.role in ('owner', 'admin')
    )
  );

comment on table public.tenant_operating_constitutions is
  'Versioned tenant operating constitution. Only one published constitution per restaurant is allowed.';

comment on table public.tenant_operating_constitution_items is
  'Approved operating principles by restaurant area, with severity and declared exceptions.';

comment on table public.tenant_operating_constitution_revisions is
  'Audit trail for approved constitution changes. Nora must not write here without owner approval.';

comment on table public.tenant_operating_constitution_conflicts is
  'Owner review queue for tensions between approved standards and lived operational memory. Nora signals; owner resolves.';
