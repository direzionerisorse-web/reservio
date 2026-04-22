# Nora Labor Parameters GPT Brief

## Purpose
Use this brief to ask GPT for a governed data pack for `N.labor.params.1`.

The goal is not to get a final legal/payroll answer from GPT. The goal is to get an orderly candidate pack that WePAX/Codex can import only after human or labor-consultant review.

## Prompt For GPT

```text
Sto preparando per WePAX/Nora una base governata per calcolare:
- costo azienda orientativo
- netto stimato del lavoratore
- ipotesi e scostamenti
- conferma finale del consulente del lavoro

Contesto:
- settore: pubblici esercizi / ristorazione
- fonte CCNL già governata per lordo tabellare: FIPE Tabelle retributive CCNL 2024
- livelli tabella generale già estratti e reviewed in WePAX
- NON devi inventare aliquote, contributi, INAIL, detrazioni o netto
- se un dato non è certo o richiede consulente, scrivi MANCANTE o DA_CONFERMARE_CONSULENTE

Mi serve un pack candidato, non verità di produzione.

Prepara questi file:

1. labor_cost_parameters_candidate.csv
Campi:
- parameter_key
- parameter_set_name
- calculation_scope
- applies_to_sector
- applies_to_contract_type
- contract_family
- valid_from
- valid_to
- gross_months_count
- standard_weekly_hours
- employer_contribution_rate
- inail_rate
- tfr_rate
- thirteenth_month
- fourteenth_month
- employee_contribution_rate
- income_tax_method
- regional_additional_tax_rate
- municipal_additional_tax_rate
- detractions_policy
- employer_cost_assumptions_json
- net_pay_assumptions_json
- excluded_items_json
- estimate_precision
- requires_consultant_review
- source_key
- review_status
- notes

Regole:
- calculation_scope può essere solo employer_cost, worker_net o combined
- estimate_precision può essere solo draft_assumption, governed_estimate o consultant_validated
- review_status deve restare draft se non c'è validazione consulente
- requires_consultant_review deve essere true salvo dato validato dal consulente
- usa null/MANCANTE dove manca una fonte certa
- JSON deve essere valido

2. labor_cost_parameters_sources.csv
Campi:
- source_key
- source_type
- issuer_or_owner
- source_url_or_document
- what_it_supports
- what_it_does_not_support
- review_status_recommended
- citable_recommended
- notes

3. labor_net_pay_assumptions_readme.md
Deve spiegare:
- quali dati servono per stimare il netto
- quali dati dipendono dal lavoratore
- quali dati dipendono da regione/comune
- quali dati dipendono dal consulente
- quali voci vanno escluse dalla stima se mancano
- come Nora deve parlare al ristoratore: numero utile, ma dichiarando ipotesi e scostamenti

4. validation_questions_for_labor_consultant.md
Lista secca di domande da mandare al consulente:
- aliquote contributive azienda per settore/contratto
- aliquota contributiva lavoratore
- gestione INAIL
- TFR/ratei
- 13a/14a
- addizionali/detrazioni per netto
- gestione part-time/full-time
- eventuali agevolazioni
- margine di scostamento accettabile per stima orientativa

Output richiesto:
- zip con i 4 file
- nessun dato inventato
- separa chiaramente: certo / mancante / ipotesi / da consulente
```

## Import Policy
- Do not import candidate rows as `reviewed`.
- Do not let Nora use `draft_assumption` as final truth.
- `governed_estimate` can power an indicative estimate only with visible assumptions and scostamenti.
- `consultant_validated` is the only state that can be treated as close to definitive, still with source/version/date.

