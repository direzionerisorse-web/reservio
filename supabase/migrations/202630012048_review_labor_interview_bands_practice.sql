-- N.labor.negotiation.1
-- Promote checked candidate interview bands to practice bands.
-- Practice bands are usable in hiring conversations, not definitive payroll truth.

begin;

do $$
declare
  candidate_count integer;
  source_ready boolean;
begin
  select count(*)
    into candidate_count
  from public.labor_interview_bands
  where source_key = 'SRC-FIPE-TAB-2024'
    and contract_family = 'pubblici_esercizi_confcommercio'
    and valid_from = date '2025-06-01'
    and valid_to = date '2026-05-31'
    and review_status = 'draft'
    and confidence = 'candidate'
    and use_context = 'interview';

  if candidate_count <> 30 then
    raise exception 'Expected 30 draft/candidate labor interview bands, found %', candidate_count;
  end if;

  select exists (
    select 1
    from public.regulated_sources
    where source_key = 'SRC-FIPE-TAB-2024'
      and review_status = 'reviewed'
      and citable = true
      and (valid_to is null or valid_to >= current_date)
  )
    into source_ready;

  if source_ready is not true then
    raise exception 'Source SRC-FIPE-TAB-2024 is not reviewed/citable';
  end if;
end $$;

update public.labor_interview_bands
set
  review_status = 'reviewed',
  confidence = 'practice_band',
  updated_at = now()
where source_key = 'SRC-FIPE-TAB-2024'
  and contract_family = 'pubblici_esercizi_confcommercio'
  and valid_from = date '2025-06-01'
  and valid_to = date '2026-05-31'
  and review_status = 'draft'
  and confidence = 'candidate'
  and use_context = 'interview';

commit;
