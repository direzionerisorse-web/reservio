-- N.labor.negotiation.1
-- Governed structure for interview/negotiation compensation bands.
-- These bands are operational ranges for hiring conversations, not definitive payslips.

begin;

create table if not exists public.labor_interview_bands (
  id uuid primary key default gen_random_uuid(),
  band_key text not null,
  contract_family text not null,
  level_code text not null,
  hours_per_week numeric(6,2) not null,
  schedule_label text,
  valid_from date not null,
  valid_to date,
  gross_monthly_table numeric(12,2),
  net_low_monthly numeric(12,2),
  net_mid_monthly numeric(12,2),
  net_high_monthly numeric(12,2),
  employer_cost_low_monthly numeric(12,2),
  employer_cost_mid_monthly numeric(12,2),
  employer_cost_high_monthly numeric(12,2),
  net_expected_variance_pct numeric(6,2),
  employer_cost_expected_variance_pct numeric(6,2),
  confidence text not null default 'candidate',
  reference_method text,
  source_key text,
  parameter_key text,
  assumptions jsonb not null default '{}'::jsonb,
  notes_missing text,
  candidate_phrase text,
  not_to_promise_line text,
  use_context text not null default 'interview',
  review_status text not null default 'draft' check (review_status in ('draft','reviewed','expired','superseded')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists labor_interview_bands_band_key_uidx
  on public.labor_interview_bands(band_key);

create unique index if not exists labor_interview_bands_natural_uidx
  on public.labor_interview_bands(
    contract_family,
    level_code,
    hours_per_week,
    coalesce(valid_from, date '1900-01-01')
  );

create index if not exists labor_interview_bands_lookup_idx
  on public.labor_interview_bands(
    contract_family,
    level_code,
    hours_per_week,
    review_status,
    valid_from,
    valid_to
  );

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'labor_interview_bands_confidence_chk'
      and conrelid = 'public.labor_interview_bands'::regclass
  ) then
    alter table public.labor_interview_bands
      add constraint labor_interview_bands_confidence_chk
      check (confidence in ('candidate', 'practice_band', 'governed_estimate', 'consultant_validated'));
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'labor_interview_bands_values_chk'
      and conrelid = 'public.labor_interview_bands'::regclass
  ) then
    alter table public.labor_interview_bands
      add constraint labor_interview_bands_values_chk
      check (
        hours_per_week > 0
        and (net_low_monthly is null or net_mid_monthly is null or net_low_monthly <= net_mid_monthly)
        and (net_mid_monthly is null or net_high_monthly is null or net_mid_monthly <= net_high_monthly)
        and (employer_cost_low_monthly is null or employer_cost_mid_monthly is null or employer_cost_low_monthly <= employer_cost_mid_monthly)
        and (employer_cost_mid_monthly is null or employer_cost_high_monthly is null or employer_cost_mid_monthly <= employer_cost_high_monthly)
      );
  end if;
end $$;

create or replace view public.v_nora_labor_interview_bands
with (security_invoker = true) as
select b.*
from public.labor_interview_bands b
join public.regulated_sources s on s.source_key = b.source_key
where b.review_status = 'reviewed'
  and s.review_status = 'reviewed'
  and s.citable = true
  and b.confidence in ('practice_band', 'governed_estimate', 'consultant_validated')
  and b.use_context = 'interview'
  and (b.valid_to is null or b.valid_to >= current_date)
  and (s.valid_to is null or s.valid_to >= current_date);

alter table public.labor_interview_bands enable row level security;

drop policy if exists labor_interview_bands_select_governed on public.labor_interview_bands;
create policy labor_interview_bands_select_governed
  on public.labor_interview_bands
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.regulated_sources s
      where s.source_key = labor_interview_bands.source_key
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

comment on table public.labor_interview_bands is
  'Interview compensation bands for hiring negotiation. They provide useful ranges for colloquio/trattativa, not definitive payroll truth.';
comment on column public.labor_interview_bands.confidence is
  'candidate, practice_band, governed_estimate, or consultant_validated. Nora can use only reviewed practice/governed/validated bands.';
comment on column public.labor_interview_bands.candidate_phrase is
  'Suggested wording for the owner to speak credibly with a candidate without promising a definitive net salary.';
comment on column public.labor_interview_bands.not_to_promise_line is
  'Boundary line: what the owner should avoid promising in interview.';

commit;
