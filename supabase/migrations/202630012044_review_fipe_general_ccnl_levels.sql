-- N.labor.levels.review.1
-- Promote only the FIPE general CCNL level rows after the FIPE tables PDF is reviewed/citable.
-- This unlocks governed gross monthly table values, not employer cost or net salary.

begin;

do $$
declare
  source_ready_count integer;
  general_rows_count integer;
  invalid_rows_count integer;
begin
  select count(*)
  into source_ready_count
  from public.regulated_sources
  where source_key = 'SRC-FIPE-TAB-2024'
    and review_status = 'reviewed'
    and citable = true
    and storage_path = 'storage://regulated-sources/fipe/2024/tabelle_retributive_ccnl_2024.pdf'
    and file_hash_sha256 = '3036F5978D0E4C7DDC7D7F8BE7A38B9D3072F87EDF3C521CD8796F7973D3497E';

  if source_ready_count <> 1 then
    raise exception 'N.labor.levels.review.1 expected reviewed/citable SRC-FIPE-TAB-2024 source, found %', source_ready_count;
  end if;

  select count(*)
  into general_rows_count
  from public.labor_ccnl_levels
  where source_key = 'SRC-FIPE-TAB-2024'
    and table_variant = 'general'
    and sector = 'pubblici esercizi'
    and level_code in ('qa','qb','1','2','3','4','5','6s','6','7')
    and valid_from in ('2024-06-01','2025-06-01','2026-06-01','2027-06-01','2027-12-01');

  if general_rows_count <> 50 then
    raise exception 'N.labor.levels.review.1 expected 50 FIPE general level rows, found %', general_rows_count;
  end if;

  select count(*)
  into invalid_rows_count
  from public.labor_ccnl_levels
  where source_key = 'SRC-FIPE-TAB-2024'
    and table_variant = 'general'
    and (
      monthly_base_pay is null
      or contingency is null
      or monthly_total is null
      or round(monthly_base_pay + contingency + coalesce(edr, 0) + coalesce(other_fixed_items, 0), 2) <> monthly_total
      or page_reference is null
      or page_reference not ilike 'FIPE Tabelle retributive 2024%'
    );

  if invalid_rows_count <> 0 then
    raise exception 'N.labor.levels.review.1 found % invalid FIPE general level rows', invalid_rows_count;
  end if;
end $$;

update public.labor_ccnl_levels
set
  review_status = 'reviewed',
  updated_at = now(),
  notes = concat_ws(
    E'\n',
    nullif(notes, ''),
    'N.labor.levels.review.1: general FIPE table row reviewed against SRC-FIPE-TAB-2024. This row may be used for governed gross monthly table values only; employer cost and net salary require separate reviewed parameters.'
  )
where source_key = 'SRC-FIPE-TAB-2024'
  and table_variant = 'general';

commit;
