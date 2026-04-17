# WEPAX / RESERVIO

> Documento canonico di continuita adesso: `docs/nora-operational-master.md`
> Questo file resta come snapshot leggero, ma la sorgente principale da aggiornare a ogni step Nora e il master unico.

## Pipeline Unica
- Branch di continuità: `main`
- Ultimo commit reale noto in continuità: `6096c80`
- Step corrente: `G.nora.H1.2` Hospitality Few-Shot Library V1
- Stato step: avanzato, seconda passata mirata sui few-shot ad alto valore
- File vivo confermato: `app/api/assistant_v7/assistant_hospitality_few_shots.ts`
- Runtime agganciato confermato: `app/api/assistant_v7/assistant_right_hemisphere_runtime.ts`

## Mappa Operativa
- Obiettivo del blocco: alzare la voce Nora verso una direttrice operativa vera, senza allargare il runtime
- Casi rifiniti in questa passata:
- `table_under_pressure`
- `elegant_complaint`
- `new_waiter_guidance`
- `head_waiter_priority`
- `correct_without_humiliating`
- `service_sequence_explained`
- Seconda micro-passata già chiusa su training staff e lettura del turno:
- `table_waiting_too_long`
- `pre_service_briefing`
- `dos_and_donts_floor`
- `proper_welcome`
- Criterio usato: più regia di sala, più utilità da pre-turno, più valore per explainability e training staff
- Vincoli confermati: sapere operativo separato dai few-shot, niente normativa, patch minima, nessun refactor

## Pipeline Nora Brain AI / Continuità
- Nora continua a usare i few-shot come orientamento di voce, ordine mentale e sensibilità operativa
- Nessun allargamento del perimetro runtime o del meccanismo di matching
- Focus attuale: esempi più naturali, più pratici e più credibili in pressione sala
- Stato dopo questa passata: coperti anche ingresso turno, briefing, attesa lunga e standard base di sala
- Step aperto nuovo: riduzione dei fallback freddi su widget Nora quando manca una fonte manuale forte
- Obiettivo di questo giro: Nora deve restare utile e umana anche quando il manuale non basta, soprattutto su dashboard e area staff
- Prossimo punto da valutare dopo verifica: eventuale terza passata solo se emergono gap reali su explainability Director o casi di coaching staff ancora freddi

## Prompt Unico Di Continuazione
- Tenant test reale: `64291b96-82e5-4c7f-a5d2-4b2a10e06eaf`
- Timezone progetto: `Europe/Rome`
- Regole vive: uno step alla volta, prima verifica reale, patch minima, fail-closed, linguaggio da ristoratore
- Chiusura attesa di questo step: check mirati sull'area Nora, poi lint verde prima di qualsiasi push
