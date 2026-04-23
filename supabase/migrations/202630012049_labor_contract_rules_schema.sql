-- N.labor.rules.1
-- Governed structure for non-payroll CCNL labor rules.
-- These rows are contractual rules for hiring conversations and owner operations,
-- separate from compensation bands and definitive payroll calculations.

begin;

create table if not exists public.labor_contract_rules (
  id uuid primary key default gen_random_uuid(),
  rule_key text not null,
  contract_family text not null,
  ccnl_name text,
  sector text,
  rule_type text not null,
  level_code text,
  employment_shape text,
  applies_to_role text,
  valid_from date not null,
  valid_to date,
  rule_label text not null,
  rule_value_text text,
  duration_days_min integer,
  duration_days_max integer,
  duration_months numeric(6,2),
  accrual_value numeric(10,4),
  accrual_unit text,
  paid boolean,
  source_key text not null,
  article_reference text,
  page_reference text,
  notes text,
  owner_phrase text,
  not_to_decide_line text,
  use_context text not null default 'labor_rule',
  confidence text not null default 'candidate',
  review_status text not null default 'draft' check (review_status in ('draft','reviewed','expired','superseded')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists labor_contract_rules_rule_key_uidx
  on public.labor_contract_rules(rule_key);

create unique index if not exists labor_contract_rules_natural_uidx
  on public.labor_contract_rules(
    contract_family,
    rule_type,
    coalesce(level_code, ''),
    coalesce(employment_shape, ''),
    coalesce(valid_from, date '1900-01-01')
  );

create index if not exists labor_contract_rules_lookup_idx
  on public.labor_contract_rules(
    contract_family,
    rule_type,
    level_code,
    review_status,
    valid_from,
    valid_to
  );

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'labor_contract_rules_type_chk'
      and conrelid = 'public.labor_contract_rules'::regclass
  ) then
    alter table public.labor_contract_rules
      add constraint labor_contract_rules_type_chk
      check (
        rule_type in (
          'trial_period',
          'paid_leave',
          'rol_permits',
          'holiday',
          'tfr',
          'thirteenth_month',
          'fourteenth_month',
          'sick_leave',
          'notice_period',
          'disciplinary',
          'overtime',
          'night_work',
          'sunday_holiday_work',
          'other'
        )
      );
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'labor_contract_rules_confidence_chk'
      and conrelid = 'public.labor_contract_rules'::regclass
  ) then
    alter table public.labor_contract_rules
      add constraint labor_contract_rules_confidence_chk
      check (confidence in ('candidate', 'practice_rule', 'governed_rule', 'consultant_validated'));
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'labor_contract_rules_duration_chk'
      and conrelid = 'public.labor_contract_rules'::regclass
  ) then
    alter table public.labor_contract_rules
      add constraint labor_contract_rules_duration_chk
      check (
        duration_days_min is null
        or duration_days_max is null
        or duration_days_min <= duration_days_max
      );
  end if;
end $$;

create or replace view public.v_nora_labor_contract_rules
with (security_invoker = true) as
select r.*
from public.labor_contract_rules r
join public.regulated_sources s on s.source_key = r.source_key
where r.review_status = 'reviewed'
  and s.review_status = 'reviewed'
  and s.citable = true
  and r.confidence in ('practice_rule', 'governed_rule', 'consultant_validated')
  and r.use_context = 'labor_rule'
  and (r.valid_to is null or r.valid_to >= current_date)
  and (s.valid_to is null or s.valid_to >= current_date);

alter table public.labor_contract_rules enable row level security;

drop policy if exists labor_contract_rules_select_governed on public.labor_contract_rules;
create policy labor_contract_rules_select_governed
  on public.labor_contract_rules
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.regulated_sources s
      where s.source_key = labor_contract_rules.source_key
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

comment on table public.labor_contract_rules is
  'Governed CCNL labor rules such as trial period, leave, TFR, 13th/14th month, sick leave, notice and disciplinary rules. Separate from compensation bands and payroll calculations.';
comment on column public.labor_contract_rules.rule_type is
  'Rule family: trial_period, paid_leave, rol_permits, holiday, tfr, thirteenth_month, fourteenth_month, sick_leave, notice_period, disciplinary, overtime, night_work, sunday_holiday_work or other.';
comment on column public.labor_contract_rules.rule_value_text is
  'Human-readable reviewed rule text. Nora may surface it only through governed views.';
comment on column public.labor_contract_rules.owner_phrase is
  'Plain restaurant-owner wording for explaining the rule without legal overstatement.';
comment on column public.labor_contract_rules.not_to_decide_line is
  'Boundary line for what the owner should not decide alone without consultant/source confirmation.';

commit;
