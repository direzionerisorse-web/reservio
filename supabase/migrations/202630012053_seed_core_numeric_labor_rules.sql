-- N.labor.rules.4
-- Add reviewed numeric rules needed for owner-level hiring sheets.
-- Source: reviewed/citable FIPE official web text, Titolo V.

begin;

do $$
declare
  source_ready boolean;
begin
  select exists (
    select 1
    from public.regulated_sources
    where source_key = 'SRC-FIPE-TITOLO-V-2025'
      and review_status = 'reviewed'
      and citable = true
  )
    into source_ready;

  if source_ready is not true then
    raise exception 'N.labor.rules.4 requires SRC-FIPE-TITOLO-V-2025 reviewed/citable';
  end if;
end $$;

insert into public.labor_contract_rules (
  rule_key,
  contract_family,
  ccnl_name,
  sector,
  rule_type,
  level_code,
  employment_shape,
  applies_to_role,
  valid_from,
  valid_to,
  rule_label,
  rule_value_text,
  duration_days_min,
  duration_days_max,
  duration_months,
  accrual_value,
  accrual_unit,
  paid,
  source_key,
  article_reference,
  page_reference,
  notes,
  owner_phrase,
  not_to_decide_line,
  use_context,
  confidence,
  review_status
)
values
  (
    'LCR-PE-CONFCOM-2024-HOL-ANNUAL-26D',
    'pubblici_esercizi_confcommercio',
    'CCNL Pubblici Esercizi, Ristorazione Collettiva e Commerciale e Turismo',
    'pubblici_esercizi_ristorazione_turismo',
    'holiday',
    null,
    null,
    null,
    '2024-06-05',
    '2027-12-31',
    'Ferie: misura annua di 26 giorni',
    'Tutto il personale ha diritto ad un periodo di ferie nella misura di ventisei giorni; la settimana lavorativa, qualunque sia la distribuzione dell’orario settimanale, viene considerata di sei giornate.',
    26,
    26,
    null,
    null,
    null,
    true,
    'SRC-FIPE-TITOLO-V-2025',
    'Art. 134, commi 1-2',
    'FIPE sito, TITOLO V – RAPPORTO DI LAVORO, Art. 134',
    'Fonte ufficiale FIPE testuale. La misura è annua e il computo usa settimana convenzionale di sei giornate.',
    'Per la scheda assunzione puoi indicare 26 giorni annui di ferie, con computo su settimana convenzionale di sei giornate.',
    'Non trasformare i 26 giorni in un conteggio residuo individuale senza calendario, presenze e gestione paghe.',
    'labor_rule',
    'practice_rule',
    'reviewed'
  ),
  (
    'LCR-PE-CONFCOM-2024-ROL-ANNUAL-104H',
    'pubblici_esercizi_confcommercio',
    'CCNL Pubblici Esercizi, Ristorazione Collettiva e Commerciale e Turismo',
    'pubblici_esercizi_ristorazione_turismo',
    'rol_permits',
    null,
    null,
    null,
    '2024-06-05',
    '2027-12-31',
    'ROL/riduzione orario: 104 ore annue',
    'Ferma restando la durata dell’orario settimanale normale, viene concordata una riduzione dell’orario annuale pari a 104 ore.',
    null,
    null,
    null,
    104,
    'ore_anno',
    true,
    'SRC-FIPE-TITOLO-V-2025',
    'Art. 114, comma 1',
    'FIPE sito, TITOLO V – RAPPORTO DI LAVORO, Art. 114',
    'Fonte ufficiale FIPE testuale. Gli stabilimenti balneari hanno regola separata a 108 ore e non sono inclusi in questa riga.',
    'Per la scheda assunzione del comparto generale puoi indicare 104 ore annue di ROL/riduzione orario.',
    'Non applicare questa riga agli stabilimenti balneari o a casi con disciplina territoriale/aziendale diversa senza verifica.',
    'labor_rule',
    'practice_rule',
    'reviewed'
  )
on conflict (rule_key) do update set
  contract_family = excluded.contract_family,
  ccnl_name = excluded.ccnl_name,
  sector = excluded.sector,
  rule_type = excluded.rule_type,
  level_code = excluded.level_code,
  employment_shape = excluded.employment_shape,
  applies_to_role = excluded.applies_to_role,
  valid_from = excluded.valid_from,
  valid_to = excluded.valid_to,
  rule_label = excluded.rule_label,
  rule_value_text = excluded.rule_value_text,
  duration_days_min = excluded.duration_days_min,
  duration_days_max = excluded.duration_days_max,
  duration_months = excluded.duration_months,
  accrual_value = excluded.accrual_value,
  accrual_unit = excluded.accrual_unit,
  paid = excluded.paid,
  source_key = excluded.source_key,
  article_reference = excluded.article_reference,
  page_reference = excluded.page_reference,
  notes = excluded.notes,
  owner_phrase = excluded.owner_phrase,
  not_to_decide_line = excluded.not_to_decide_line,
  use_context = excluded.use_context,
  confidence = excluded.confidence,
  review_status = excluded.review_status,
  updated_at = now();

do $$
declare
  numeric_rules_count integer;
begin
  select count(*)
    into numeric_rules_count
  from public.labor_contract_rules
  where rule_key in (
    'LCR-PE-CONFCOM-2024-HOL-ANNUAL-26D',
    'LCR-PE-CONFCOM-2024-ROL-ANNUAL-104H'
  )
    and review_status = 'reviewed'
    and confidence = 'practice_rule';

  if numeric_rules_count <> 2 then
    raise exception 'N.labor.rules.4 expected 2 reviewed numeric rules, found %', numeric_rules_count;
  end if;
end $$;

commit;
