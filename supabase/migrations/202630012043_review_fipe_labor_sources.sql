-- N.sources.review.1
-- Promote only the physically uploaded and hash-verified FIPE mother sources.
-- This does not promote extracted CCNL level rows or labor cost parameters.

begin;

do $$
declare
  verified_sources_count integer;
begin
  select count(*)
  into verified_sources_count
  from public.regulated_sources
  where (
    source_key = 'SRC-FIPE-RINNOVO-2024'
    and storage_path = 'storage://regulated-sources/fipe/2024/rinnovo_ccnl_pubblici_esercizi_2024.pdf'
    and file_hash_sha256 = 'B133DCCA1351C72309389E53EEEA21CB9B0459C82736423749206D6F11235C43'
  )
  or (
    source_key = 'SRC-FIPE-TAB-2024'
    and storage_path = 'storage://regulated-sources/fipe/2024/tabelle_retributive_ccnl_2024.pdf'
    and file_hash_sha256 = '3036F5978D0E4C7DDC7D7F8BE7A38B9D3072F87EDF3C521CD8796F7973D3497E'
  )
  or (
    source_key = 'SRC-FIPE-ALLEGATI-2024'
    and storage_path = 'storage://regulated-sources/fipe/2024/allegati_ccnl_2024.pdf'
    and file_hash_sha256 = 'B110BDFC1155247EC26CF206CA36493245853398A319AE403902EA695FFC8B60'
  );

  if verified_sources_count <> 3 then
    raise exception 'N.sources.review.1 expected 3 hash-verified FIPE sources, found %', verified_sources_count;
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
    'N.sources.review.1: PDF uploaded to governed storage and hash/path verified; citable as FIPE mother source. Extracted level rows and cost parameters remain separately gated.'
  )
where source_key in ('SRC-FIPE-RINNOVO-2024', 'SRC-FIPE-TAB-2024');

update public.regulated_sources
set
  review_status = 'reviewed',
  citable = false,
  reviewed_at = coalesce(reviewed_at, now()),
  updated_at = now(),
  notes = concat_ws(
    E'\n',
    nullif(notes, ''),
    'N.sources.review.1: PDF uploaded to governed storage and hash/path verified; kept non-citable until a specific Nora use case needs allegati/profili accessori.'
  )
where source_key = 'SRC-FIPE-ALLEGATI-2024';

commit;
