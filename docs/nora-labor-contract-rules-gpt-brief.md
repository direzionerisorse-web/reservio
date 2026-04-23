# Nora Labor Contract Rules GPT Brief

## Purpose
Use this brief to prepare a candidate import pack for `N.labor.rules.1`.

The pack is for non-payroll CCNL rules used by Nora during hiring, owner operations and labor-rule questions. It is not a payroll calculation pack and it must not become production truth without review.

## Scope
Target table:

```text
public.labor_contract_rules
```

Runtime view:

```text
public.v_nora_labor_contract_rules
```

Contract family:

```text
pubblici_esercizi_confcommercio
```

Primary source candidates already registered in WePAX:

- `SRC-FIPE-RINNOVO-2024`
- `SRC-FIPE-TAB-2024`
- `SRC-FIPE-ALLEGATI-2024`
- `SRC-CNEL-ARCHIVIO-CCNL`

Important: if the source material does not support a value clearly, write `MANCANTE` or `DA_CONFERMARE_CONSULENTE`. Do not infer days, accruals, disciplinary steps, notice periods or treatment rules from memory.

## Rule Families
Prepare candidate rows only for rule families actually supported by the provided source documents:

- `trial_period`: periodo di prova
- `paid_leave`: ferie
- `rol_permits`: ROL / permessi
- `holiday`: festività
- `tfr`: TFR
- `thirteenth_month`: tredicesima
- `fourteenth_month`: quattordicesima
- `sick_leave`: malattia
- `notice_period`: preavviso
- `disciplinary`: sanzioni disciplinari / procedimento disciplinare
- `overtime`: straordinari
- `night_work`: lavoro notturno
- `sunday_holiday_work`: domeniche e festivi
- `other`: solo se serve e con motivazione chiara

## Prompt For GPT

```text
Preparami un pack import-ready candidato per WePAX/Nora `N.labor.rules.1`.

Obiettivo:
estrarre regole CCNL non economiche per pubblici esercizi / ristorazione Confcommercio, così Nora può rispondere su periodo di prova, ferie, ROL/permessi, TFR, 13ª/14ª, malattia, preavviso, sanzioni disciplinari, straordinari, notturno e domeniche/festivi senza inventare.

Contesto WePAX:
- tabella DB: public.labor_contract_rules
- vista runtime: public.v_nora_labor_contract_rules
- contract_family = pubblici_esercizi_confcommercio
- livelli DB ammessi: qa, qb, 1, 2, 3, 4, 5, 6s, 6, 7
- review_status deve restare draft
- confidence deve restare candidate
- use_context = labor_rule
- le righe diventano utilizzabili da Nora solo dopo review_status=reviewed e confidence practice_rule/governed_rule/consultant_validated
- non devi inventare valori: se una fonte non basta, scrivi MANCANTE o DA_CONFERMARE_CONSULENTE
- non usare memoria generale: usa solo i documenti/fonte forniti

Prepara tre file.

1. labor_contract_rules_candidate.csv
Campi esatti:
- rule_key
- contract_family
- ccnl_name
- sector
- rule_type
- level_code
- employment_shape
- applies_to_role
- valid_from
- valid_to
- rule_label
- rule_value_text
- duration_days_min
- duration_days_max
- duration_months
- accrual_value
- accrual_unit
- paid
- source_key
- article_reference
- page_reference
- notes
- owner_phrase
- not_to_decide_line
- use_context
- confidence
- review_status

Regole CSV:
- `rule_key` stabile, per esempio `LCR-PE-CONFCOM-2024-TRIAL-L4`
- `contract_family = pubblici_esercizi_confcommercio`
- `review_status = draft`
- `confidence = candidate`
- `use_context = labor_rule`
- `source_key` deve essere una fonte WePAX già registrata o una fonte candidata da elencare nel secondo file
- `rule_type` deve essere uno dei valori ammessi dalla tabella
- se una regola vale per tutti i livelli, lascia `level_code` vuoto/null
- se una regola cambia per livello, crea righe separate per livello
- `duration_days_min/max` solo quando la fonte parla chiaramente di giorni
- `duration_months` solo quando la fonte parla chiaramente di mesi
- `accrual_value/accrual_unit` solo per maturazioni esplicite
- `owner_phrase` deve essere naturale, da ristoratore
- `not_to_decide_line` deve dire cosa non promettere o non decidere senza consulente/fonte

2. labor_contract_rules_sources.csv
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

3. labor_contract_rules_import_notes.md
Deve spiegare:
- metodo di estrazione
- quali articoli/pagine sono stati usati
- quali regole sono certe
- quali regole sono candidate
- quali punti restano MANCANTE o DA_CONFERMARE_CONSULENTE
- come Nora deve rispondere quando una riga è reviewed
- come Nora deve rispondere quando una riga non è reviewed
- domande secche da mandare al consulente del lavoro per validazione

Output richiesto:
- zip con i 3 file
- nessun SQL
- nessuna riga reviewed
- nessun valore inventato
- separa chiaramente certo / mancante / ipotesi / da consulente
```

## WePAX Import Policy
- Candidate rows can be imported only as `draft`.
- Candidate rows must keep `confidence = candidate`.
- Nora can use rows from `v_nora_labor_contract_rules` only after review.
- Review requires source/page/article verification and, where needed, labor-consultant confirmation.
- `practice_rule` means useful owner-operational rule, not legal advice.
- `governed_rule` means source-reviewed rule with provenance.
- `consultant_validated` means reviewed by the labor consultant or equivalent tenant-approved procedure.

## Runtime Behavior
When a reviewed row exists, Nora should answer with:

- the rule in restaurant-owner language
- level/role applicability
- source/article/page if present
- what not to decide alone
- final consultant check for contracts, disciplinary steps or payroll-sensitive consequences

When no reviewed row exists, Nora must not invent. She should say:

- the topic is recognized
- the row is not yet reviewed in WePAX
- the minimum missing item: level, source, article/page or consultant confirmation
- the next practical step for the owner
