-- N.labor.rules.3
-- Promote only FIPE core contract-rule rows that are ready for Nora runtime.
-- Secondary-source trial durations, secondary-source notice durations and
-- non-citable allegati remain draft/candidate.

begin;

do $$
declare
  web_sources_count integer;
  candidate_count integer;
begin
  select count(*)
    into web_sources_count
  from public.regulated_sources
  where source_key in (
      'SRC-FIPE-TITOLO-V-2025',
      'SRC-FIPE-TITOLO-VII-2025',
      'SRC-FIPE-TITOLO-VIII-2025'
    )
    and document_type = 'official_web_text'
    and tenant_scope = 'global'
    and contract_family = 'pubblici_esercizi_confcommercio';

  if web_sources_count <> 3 then
    raise exception 'N.labor.rules.3 expected 3 FIPE official web-text sources, found %', web_sources_count;
  end if;

  select count(*)
    into candidate_count
  from public.labor_contract_rules
  where contract_family = 'pubblici_esercizi_confcommercio'
    and source_key in (
      'SRC-FIPE-RINNOVO-2024',
      'SRC-FIPE-TITOLO-V-2025',
      'SRC-FIPE-TITOLO-VII-2025',
      'SRC-FIPE-TITOLO-VIII-2025'
    )
    and review_status = 'draft'
    and confidence = 'candidate'
    and use_context = 'labor_rule';

  if candidate_count <> 40 then
    raise exception 'N.labor.rules.3 expected 40 FIPE core draft/candidate rules, found %', candidate_count;
  end if;
end $$;

update public.regulated_sources
set
  review_status = 'reviewed',
  citable = true,
  reviewed_at = coalesce(reviewed_at, now()),
  updated_at = now(),
  notes = concat_ws(
    E'\n',
    nullif(notes, ''),
    'N.labor.rules.3: FIPE official web text source reviewed for non-payroll labor-rule runtime. Secondary summaries and tabular durations remain separately gated.'
  )
where source_key in (
  'SRC-FIPE-TITOLO-V-2025',
  'SRC-FIPE-TITOLO-VII-2025',
  'SRC-FIPE-TITOLO-VIII-2025'
);

update public.labor_contract_rules
set
  review_status = 'reviewed',
  confidence = 'practice_rule',
  updated_at = now()
where contract_family = 'pubblici_esercizi_confcommercio'
  and source_key in (
    'SRC-FIPE-RINNOVO-2024',
    'SRC-FIPE-TITOLO-V-2025',
    'SRC-FIPE-TITOLO-VII-2025',
    'SRC-FIPE-TITOLO-VIII-2025'
  )
  and review_status = 'draft'
  and confidence = 'candidate'
  and use_context = 'labor_rule';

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
  and r.valid_from <= current_date
  and (r.valid_to is null or r.valid_to >= current_date)
  and (s.valid_from is null or s.valid_from <= current_date)
  and (s.valid_to is null or s.valid_to >= current_date);

do $$
declare
  promoted_count integer;
  still_draft_count integer;
begin
  select count(*)
    into promoted_count
  from public.labor_contract_rules
  where contract_family = 'pubblici_esercizi_confcommercio'
    and source_key in (
      'SRC-FIPE-RINNOVO-2024',
      'SRC-FIPE-TITOLO-V-2025',
      'SRC-FIPE-TITOLO-VII-2025',
      'SRC-FIPE-TITOLO-VIII-2025'
    )
    and review_status = 'reviewed'
    and confidence = 'practice_rule'
    and use_context = 'labor_rule';

  if promoted_count <> 40 then
    raise exception 'N.labor.rules.3 expected 40 promoted FIPE core rules, found %', promoted_count;
  end if;

  select count(*)
    into still_draft_count
  from public.labor_contract_rules
  where contract_family = 'pubblici_esercizi_confcommercio'
    and review_status = 'draft'
    and confidence = 'candidate'
    and use_context = 'labor_rule';

  if still_draft_count <> 41 then
    raise exception 'N.labor.rules.3 expected 41 rules to remain draft/candidate, found %', still_draft_count;
  end if;
end $$;

commit;
