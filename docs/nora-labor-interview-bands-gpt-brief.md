# Nora Labor Interview Bands GPT Brief

## Purpose
Use this brief to ask GPT for an import-ready candidate pack for `N.labor.negotiation.1`.

This pack supports hiring interviews: it gives realistic ranges so the restaurant owner can speak credibly with a candidate without promising a definitive payslip.

## Corrections Required Before Import
The previous candidate pack is useful, but before WePAX import it must be normalized:

- use level codes exactly as DB values: `qa`, `qb`, `1`, `2`, `3`, `4`, `5`, `6s`, `6`, `7`
- use `valid_from = 2025-06-01` for the currently active FIPE general table band on 2026-04-22
- use `valid_to = 2026-05-31` for that band, because the next reviewed FIPE general table date is `2026-06-01`
- use `source_key = SRC-FIPE-TAB-2024`
- keep all rows `review_status = draft`
- keep `confidence = candidate` unless a human explicitly decides to promote to `practice_band`
- do not write "consulente" as the first answer to the candidate; use it only as "non promettere il cedolino definitivo"
- keep compensation levers separate from bands; they are candidate strategy notes, not net-pay truth

## Prompt For GPT

```text
Preparami un pack import-ready per WePAX/Nora `N.labor.negotiation.1`.

Obiettivo:
creare fasce realistiche da colloquio per pubblici esercizi / ristorazione, utili al titolare per rispondere al candidato senza promettere un netto definitivo.

Contesto WePAX:
- tabella DB: public.labor_interview_bands
- fonte lordo governata: SRC-FIPE-TAB-2024
- data corrente progetto: 2026-04-22
- la decorrenza FIPE attiva oggi è 2025-06-01
- valid_to per questa fascia: 2026-05-31
- livelli DB ammessi: qa, qb, 1, 2, 3, 4, 5, 6s, 6, 7
- orari richiesti: 20, 30, 40
- review_status deve restare draft
- confidence deve restare candidate
- non devi inventare cedolini definitivi
- puoi usare le fasce low/mid/high già candidate, ma normalizza campi e note per WePAX

Prepara due file:

1. labor_interview_bands_import_candidate.csv
Campi esatti:
- band_key
- contract_family
- level_code
- hours_per_week
- schedule_label
- valid_from
- valid_to
- gross_monthly_table
- net_low_monthly
- net_mid_monthly
- net_high_monthly
- employer_cost_low_monthly
- employer_cost_mid_monthly
- employer_cost_high_monthly
- net_expected_variance_pct
- employer_cost_expected_variance_pct
- confidence
- reference_method
- source_key
- parameter_key
- assumptions_json
- notes_missing
- candidate_phrase
- not_to_promise_line
- use_context
- review_status

Regole:
- band_key stabile, per esempio `LIB-PE-CONFCOM-2025-06-L4-40H`
- contract_family = pubblici_esercizi_confcommercio
- source_key = SRC-FIPE-TAB-2024
- parameter_key vuoto o null finché i parametri costo/netto non sono reviewed
- assumptions_json deve essere JSON valido
- use_context = interview
- review_status = draft
- confidence = candidate
- candidate_phrase deve aiutare il ristoratore a parlare bene:
  "Indicativamente siamo in questa fascia..."
  Non deve partire con "devo chiedere al consulente"
- not_to_promise_line deve dire cosa non promettere:
  "Non promettere il netto scritto in cedolino; prometti una fascia indicativa"

2. labor_interview_bands_import_notes.md
Deve spiegare:
- metodo usato
- quali dati sono da reference case
- quali dati sono interpolati
- perché 30h ha confidenza più bassa
- come Nora deve usare la fascia in colloquio
- come Nora deve evitare di sembrare incompetente
- quando fermarsi: firma contratto, cedolino definitivo, agevolazioni speciali, caso fiscale personale

Non includere SQL. Voglio CSV e note.
```

## WePAX Import Policy
- Candidate rows can be imported as `draft`.
- Nora production views read only `reviewed` rows with confidence `practice_band`, `governed_estimate`, or `consultant_validated`.
- Promotion from `candidate` to `practice_band` is a product/business decision, not payroll truth.
- `practice_band` means: useful interview range, visible assumptions, not a definitive payslip.

