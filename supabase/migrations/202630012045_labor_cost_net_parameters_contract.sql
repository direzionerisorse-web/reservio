-- N.labor.params.1
-- Extend governed labor parameters for employer cost and worker net-pay estimates.
-- This migration adds structure only. It does not seed rates or promote any parameter.

begin;

alter table public.labor_cost_parameters
  add column if not exists parameter_key text,
  add column if not exists calculation_scope text,
  add column if not exists gross_months_count numeric(6,2),
  add column if not exists standard_weekly_hours numeric(6,2),
  add column if not exists employee_contribution_rate numeric(9,6),
  add column if not exists income_tax_method text,
  add column if not exists regional_additional_tax_rate numeric(9,6),
  add column if not exists municipal_additional_tax_rate numeric(9,6),
  add column if not exists detractions_policy text,
  add column if not exists employer_cost_assumptions jsonb not null default '{}'::jsonb,
  add column if not exists net_pay_assumptions jsonb not null default '{}'::jsonb,
  add column if not exists excluded_items jsonb not null default '[]'::jsonb,
  add column if not exists estimate_precision text,
  add column if not exists requires_consultant_review boolean not null default true,
  add column if not exists reviewed_by uuid,
  add column if not exists reviewed_at timestamptz;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'labor_cost_parameters_calculation_scope_chk'
      and conrelid = 'public.labor_cost_parameters'::regclass
  ) then
    alter table public.labor_cost_parameters
      add constraint labor_cost_parameters_calculation_scope_chk
      check (
        calculation_scope is null
        or calculation_scope in ('employer_cost', 'worker_net', 'combined')
      );
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'labor_cost_parameters_estimate_precision_chk'
      and conrelid = 'public.labor_cost_parameters'::regclass
  ) then
    alter table public.labor_cost_parameters
      add constraint labor_cost_parameters_estimate_precision_chk
      check (
        estimate_precision is null
        or estimate_precision in ('draft_assumption', 'governed_estimate', 'consultant_validated')
      );
  end if;
end $$;

create unique index if not exists labor_cost_parameters_parameter_key_uidx
  on public.labor_cost_parameters(parameter_key)
  where parameter_key is not null;

create index if not exists labor_cost_parameters_scope_review_idx
  on public.labor_cost_parameters(calculation_scope, contract_family, review_status, valid_from, valid_to);

comment on column public.labor_cost_parameters.parameter_key is
  'Stable key for governed labor cost/net parameter sets.';
comment on column public.labor_cost_parameters.calculation_scope is
  'employer_cost, worker_net, or combined. Reviewed employer cost and net salary require explicit scoped parameters.';
comment on column public.labor_cost_parameters.employer_cost_assumptions is
  'Structured assumptions for employer-cost estimates: contribution base, INAIL handling, TFR/ratei, months, exclusions and consultant notes.';
comment on column public.labor_cost_parameters.net_pay_assumptions is
  'Structured assumptions for worker net-pay estimates: employee contributions, tax method, detractions, addizionali, family-load assumptions and exclusions.';
comment on column public.labor_cost_parameters.excluded_items is
  'Items intentionally excluded from the estimate, such as overtime, allowances, bonuses, absences, local variables or unreviewed consultant rules.';
comment on column public.labor_cost_parameters.estimate_precision is
  'draft_assumption, governed_estimate, or consultant_validated. Nora must surface this level when producing cost/net estimates.';
comment on column public.labor_cost_parameters.requires_consultant_review is
  'True when the parameter set cannot be treated as definitive payroll or employer-cost truth without labor consultant review.';

commit;
