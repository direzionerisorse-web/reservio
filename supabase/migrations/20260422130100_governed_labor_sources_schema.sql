-- WePAX Governed Labor Final Import Pack
-- 001_schema_governed_sources.sql
-- Base schema for N.sources.official.1 and preparatory tables for N.labor.cost.1
-- Notes:
-- - public. explicit everywhere
-- - source_key is the stable human-readable link key
-- - all initial seeds are expected to be draft
-- - Nora reads only reviewed + citable authoritative rows through dedicated views

create extension if not exists pgcrypto;

create table if not exists public.regulated_sources (
  id uuid primary key default gen_random_uuid(),
  source_key text not null,
  title text not null,
  subject_area text not null,
  sector text,
  issuer text,
  document_type text not null,
  version text,
  publication_date date,
  valid_from date,
  valid_to date,
  jurisdiction text not null default 'IT',
  tenant_scope text not null default 'global' check (tenant_scope in ('global','tenant')),
  tenant_id uuid,
  source_url text,
  storage_path text,
  file_name text,
  file_hash_sha256 text,
  contract_family text,
  review_status text not null default 'draft' check (review_status in ('draft','reviewed','expired','superseded')),
  citable boolean not null default false,
  uploaded_by uuid,
  reviewed_by uuid,
  reviewed_at timestamptz,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists regulated_sources_source_key_uidx
  on public.regulated_sources(source_key);

create unique index if not exists regulated_sources_file_hash_sha256_uidx
  on public.regulated_sources(file_hash_sha256)
  where file_hash_sha256 is not null;

create index if not exists regulated_sources_scope_idx
  on public.regulated_sources(tenant_scope, tenant_id, review_status, citable);

create table if not exists public.labor_ccnl_levels (
  id uuid primary key default gen_random_uuid(),
  source_id uuid references public.regulated_sources(id) on delete restrict,
  source_key text not null,
  table_variant text not null check (table_variant in ('general','aziende_minori')),
  ccnl_name text not null,
  sector text,
  level_code text not null,
  level_label text,
  typical_roles text,
  monthly_base_pay numeric(12,2),
  contingency numeric(12,2),
  edr numeric(12,2),
  other_fixed_items numeric(12,2),
  monthly_total numeric(12,2),
  months_count smallint,
  weekly_hours_standard numeric(6,2),
  trial_period text,
  valid_from date not null,
  valid_to date,
  page_reference text,
  notes text,
  review_status text not null default 'draft' check (review_status in ('draft','reviewed','expired','superseded')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists labor_ccnl_levels_source_key_idx
  on public.labor_ccnl_levels(source_key);

create unique index if not exists labor_ccnl_levels_natural_uidx
  on public.labor_ccnl_levels(source_key, sector, level_code, valid_from, table_variant);

create index if not exists labor_ccnl_levels_lookup_idx
  on public.labor_ccnl_levels(ccnl_name, sector, level_code, review_status, valid_from, valid_to);

create table if not exists public.labor_extra_surroga_rates (
  id uuid primary key default gen_random_uuid(),
  source_id uuid references public.regulated_sources(id) on delete restrict,
  source_key text not null,
  rate_type text not null,
  ccnl_name text not null,
  sector text,
  level_code text not null,
  level_label text,
  hourly_compensation_gross numeric(12,2),
  valid_from date not null,
  valid_to date,
  page_reference text,
  notes text,
  review_status text not null default 'draft' check (review_status in ('draft','reviewed','expired','superseded')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists labor_extra_surroga_rates_natural_uidx
  on public.labor_extra_surroga_rates(source_key, sector, level_code, valid_from, rate_type);

create index if not exists labor_extra_surroga_rates_lookup_idx
  on public.labor_extra_surroga_rates(source_key, sector, level_code, review_status, valid_from, valid_to);

create table if not exists public.labor_cost_parameters (
  id uuid primary key default gen_random_uuid(),
  source_id uuid references public.regulated_sources(id) on delete restrict,
  source_key text,
  parameter_set_name text not null,
  applies_to_sector text,
  applies_to_contract_type text,
  contract_family text,
  employer_contribution_rate numeric(9,6),
  inail_rate numeric(9,6),
  tfr_rate numeric(9,6),
  thirteenth_month boolean,
  fourteenth_month boolean,
  other_costs jsonb,
  valid_from date,
  valid_to date,
  review_status text not null default 'draft' check (review_status in ('draft','reviewed','expired','superseded')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists labor_cost_parameters_natural_uidx
  on public.labor_cost_parameters(parameter_set_name, coalesce(contract_family, ''), coalesce(applies_to_sector, ''), coalesce(applies_to_contract_type, ''), coalesce(valid_from, date '1900-01-01'));

create table if not exists public.labor_cost_reference_cases (
  id uuid primary key default gen_random_uuid(),
  case_key text not null,
  source_id uuid references public.regulated_sources(id) on delete restrict,
  source_key text not null,
  case_title text not null,
  contract_family text,
  contract_applied_label text,
  level_code text,
  weekly_hours_assumed numeric(6,2),
  employment_shape text,
  source_kind text,
  tenant_id uuid,
  review_status text not null default 'draft' check (review_status in ('draft','reviewed','expired','superseded')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists labor_cost_reference_cases_case_key_uidx
  on public.labor_cost_reference_cases(case_key);

create index if not exists labor_cost_reference_cases_source_key_idx
  on public.labor_cost_reference_cases(source_key, review_status);

create or replace view public.v_nora_regulated_sources
with (security_invoker = true) as
select s.*
from public.regulated_sources s
where s.review_status = 'reviewed'
  and s.citable = true
  and (s.valid_to is null or s.valid_to >= current_date);

create or replace view public.v_nora_labor_ccnl_levels
with (security_invoker = true) as
select l.*
from public.labor_ccnl_levels l
join public.regulated_sources s on s.source_key = l.source_key
where l.review_status = 'reviewed'
  and s.review_status = 'reviewed'
  and s.citable = true
  and (l.valid_to is null or l.valid_to >= current_date)
  and (s.valid_to is null or s.valid_to >= current_date);

create or replace view public.v_nora_labor_extra_surroga_rates
with (security_invoker = true) as
select r.*
from public.labor_extra_surroga_rates r
join public.regulated_sources s on s.source_key = r.source_key
where r.review_status = 'reviewed'
  and s.review_status = 'reviewed'
  and s.citable = true
  and (r.valid_to is null or r.valid_to >= current_date)
  and (s.valid_to is null or s.valid_to >= current_date);

create or replace view public.v_nora_labor_cost_parameters
with (security_invoker = true) as
select p.*
from public.labor_cost_parameters p
left join public.regulated_sources s on s.source_key = p.source_key
where p.review_status = 'reviewed'
  and (
    p.source_key is null
    or (
      s.review_status = 'reviewed'
      and s.citable = true
      and (s.valid_to is null or s.valid_to >= current_date)
      )
    );

alter table public.regulated_sources enable row level security;
alter table public.labor_ccnl_levels enable row level security;
alter table public.labor_extra_surroga_rates enable row level security;
alter table public.labor_cost_parameters enable row level security;
alter table public.labor_cost_reference_cases enable row level security;

drop policy if exists regulated_sources_select_governed on public.regulated_sources;
create policy regulated_sources_select_governed
  on public.regulated_sources
  for select
  to authenticated
  using (
    tenant_scope = 'global'
    or (
      tenant_scope = 'tenant'
      and tenant_id is not null
      and public.is_restaurant_member(tenant_id)
    )
  );

drop policy if exists labor_ccnl_levels_select_governed on public.labor_ccnl_levels;
create policy labor_ccnl_levels_select_governed
  on public.labor_ccnl_levels
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.regulated_sources s
      where s.source_key = labor_ccnl_levels.source_key
        and (
          s.tenant_scope = 'global'
          or (
            s.tenant_scope = 'tenant'
            and s.tenant_id is not null
            and public.is_restaurant_member(s.tenant_id)
          )
        )
    )
  );

drop policy if exists labor_extra_surroga_rates_select_governed on public.labor_extra_surroga_rates;
create policy labor_extra_surroga_rates_select_governed
  on public.labor_extra_surroga_rates
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.regulated_sources s
      where s.source_key = labor_extra_surroga_rates.source_key
        and (
          s.tenant_scope = 'global'
          or (
            s.tenant_scope = 'tenant'
            and s.tenant_id is not null
            and public.is_restaurant_member(s.tenant_id)
          )
        )
    )
  );

drop policy if exists labor_cost_parameters_select_governed on public.labor_cost_parameters;
create policy labor_cost_parameters_select_governed
  on public.labor_cost_parameters
  for select
  to authenticated
  using (
    source_key is null
    or exists (
      select 1
      from public.regulated_sources s
      where s.source_key = labor_cost_parameters.source_key
        and (
          s.tenant_scope = 'global'
          or (
            s.tenant_scope = 'tenant'
            and s.tenant_id is not null
            and public.is_restaurant_member(s.tenant_id)
          )
        )
    )
  );

drop policy if exists labor_cost_reference_cases_select_governed on public.labor_cost_reference_cases;
create policy labor_cost_reference_cases_select_governed
  on public.labor_cost_reference_cases
  for select
  to authenticated
  using (
    tenant_id is not null
    and public.is_restaurant_member(tenant_id)
  );

-- Reference cases are intentionally kept outside Nora's authoritative citation views.
-- They may be used later for reviewed validation/comparison flows only.
