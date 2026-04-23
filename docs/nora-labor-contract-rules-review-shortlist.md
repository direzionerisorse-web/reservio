# Nora Labor Contract Rules Review Shortlist

## Scope
- Step: `N.labor.rules.2`
- Pack source: `N_labor_rules_1_external_enriched.zip`
- Seed migration: `supabase/migrations/202630012051_seed_labor_contract_rules_candidate.sql`
- Status: all imported rows remain `review_status = draft` and `confidence = candidate`.

## Technical Validation
- Candidate rows: 81
- Duplicate `rule_key`: none found
- Invalid `rule_type`: none found
- Invalid `level_code`: none found
- Invalid `confidence`: none found
- Invalid `review_status`: none found

## Review Split
Rows that look closer to review because they are anchored to FIPE official source text:

- `disciplinary`: 2
- `fourteenth_month`: 2
- `holiday`: 6
- `night_work`: 2
- `notice_period`: 4
- `overtime`: 3
- `paid_leave`: 4
- `rol_permits`: 1
- `sick_leave`: 6
- `sunday_holiday_work`: 2
- `tfr`: 3
- `thirteenth_month`: 1
- `trial_period`: 5

Total closer-to-review rows: 41.

Rows that must stay in draft until consultant or primary-table verification:

- `notice_period`: 30
- `trial_period`: 10

Total consultant-check rows: 40.

## Recommended Promotion Order
1. Review/promote official FIPE web source rows first:
   - `SRC-FIPE-TITOLO-V-2025`
   - `SRC-FIPE-TITOLO-VII-2025`
   - `SRC-FIPE-TITOLO-VIII-2025`
2. Promote only rows whose source, article and text are directly verified.
3. Keep all `SRC-FILCAMS-SINTESI-2025` trial-duration rows in draft until the primary CCNL table or consultant confirms them.
4. Keep all `SRC-LEXPLAIN-PREAVVISO-2023` notice-duration rows in draft until the primary CCNL table or consultant confirms them.

## Runtime Rule
Nora must not use draft/candidate rows as final contract truth. Until rows are promoted into `v_nora_labor_contract_rules`, she can only say that the topic is recognized and the rule is not yet reviewed inside WePAX.

## N.labor.rules.3 Promotion
- Migration: `supabase/migrations/202630012052_review_labor_contract_rules_fipe_core.sql`
- Promoted: 40 FIPE core rows from `SRC-FIPE-RINNOVO-2024`, `SRC-FIPE-TITOLO-V-2025`, `SRC-FIPE-TITOLO-VII-2025`, `SRC-FIPE-TITOLO-VIII-2025`
- Source promotion: FIPE official web-text sources `TITOLO V/VII/VIII` become `reviewed/citable`; `SRC-FIPE-RINNOVO-2024` was already reviewed/citable.
- Held back: 40 secondary-source rows for exact trial/notice durations plus 1 `SRC-FIPE-ALLEGATI-2024` seasonal-overtime accessory row, for 41 rows still `draft/candidate`.
- Guardrail added: `v_nora_labor_contract_rules` now requires `r.valid_from <= current_date`, so future-dated rules do not appear early.
- Runtime hint: level-specific trial durations may be read from `SRC-FILCAMS-SINTESI-2025` only as non-final guidance when the user asks for a concrete level. They are not promoted into the authoritative Nora view.
- `N.labor.rules.4`: FIPE Titolo V numeric additions reviewed for sheet use: annual holidays/ferie 26 days (`Art. 134`) and ROL 104 annual hours (`Art. 114`).
