# WEPAX / RESERVIO

> Documento canonico di continuita adesso: `docs/nora-operational-master.md`
> Questo file resta come snapshot leggero allineato al master unico.

## Pipeline Unica
- Branch di continuita: `main`
- Ultimo commit reale noto in continuita: `8717a65`
- Step corrente: `N.memory.2`
- Stato step: avanzato, con memoria breve allargata senza refactor distruttivi
- File vivi confermati:
- `components/AssistantWidget.tsx`
- `app/api/assistant_v7/4_operations.ts`
- `app/api/assistant_v7/3_groq_and_rag.ts`

## Mappa Operativa
- Obiettivo del blocco: far perdere meno spesso il filo operativo a Nora tra uno scambio e il successivo
- Continuita breve ora rinforzata su:
- intento corrente
- priorita operativa aperta
- ultimo micro-obiettivo dichiarato
- ultima direzione gia data da Nora
- Vincoli confermati:
- memoria breve separata da sapere stabile, few-shot, docs e normativa
- lettura fail-closed dei segnali client
- nessun allargamento pesante del runtime

## Pipeline Nora Brain AI / Continuità
- Il widget salva ora una memoria breve piu utile del semplice ultimo messaggio
- Il layer operativo recupera questi segnali solo se sono freschi
- Le corsie locali di follow-up e recovery riprendono il filo gia aperto invece di ripartire da zero
- Il brain riceve un blocco corto di continuita operativa client come bias leggero, non come memoria pesante
- Se il contesto operativo vivo basta gia, questa continuita puo pesare anche contro una caduta prematura nei docs o nel generico
- Prossimo punto da valutare dopo verifica reale:
- capire se serve una passata mirata sulla qualita del riaggancio tra moduli diversi, soprattutto staff, director e prenotazioni

## Prompt Unico Di Continuazione
- Tenant test reale: `64291b96-82e5-4c7f-a5d2-4b2a10e06eaf`
- Timezone progetto: `Europe/Rome`
- Regole vive: uno step alla volta, prima verifica reale, patch minima, fail-closed, linguaggio da ristoratore
- In `N.memory.2` la memoria deve restare corta, utile e operativa: niente memoria pesante travestita, niente miscela tra contesto vivo e sapere stabile
