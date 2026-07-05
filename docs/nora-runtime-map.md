# Nora Runtime Map

Stato: mappa attuale, non cronologia  
Ultimo aggiornamento: 2026-07-05  
Scopo: descrivere chi decide cosa nel runtime Nora, quali blocchi entrano nel prompt e quali debiti tecnici restano aperti con condizione di chiusura.

## Regola Di Lettura

Questa mappa fotografa lo stato corrente del codice. Non registra come ci siamo arrivati. Le decisioni storiche restano in `docs/nora-runtime-consolidation-audit.md` e nei log di continuita.

Quando questa mappa e in conflitto con documenti cronologici, prevalgono:

1. codice runtime reale;
2. `docs/nora-operating-contract.md`;
3. questa mappa;
4. audit e archivi storici.

## Runtime Attuale

### 1. Ingresso Turno

File principali:

- `app/api/assistant_v7/3_groq_and_rag.ts`
- `app/api/assistant_v7/4_operations.ts`
- `app/api/assistant_v7/route.ts`

Responsabilita:

- normalizza messaggio, contesto UI, sessione e ristorante;
- risolve `restaurant_id` server-side quando servono dati/scritture;
- prepara contesto memoria, task state, flow attivo, segnali operational/director e prompt runtime;
- decide se rispondere da ramo deterministico o arrivare al modello.

Vincolo:

- nessun modulo a valle puo dichiarare salvataggi, invii o conferme se il writer/tool reale non ha confermato.

### 2. Precedenza Del Turno

Fonte primaria prompt:

- `NORA_TURN_INTENT_RESOLVER_V1`
- file: `app/api/assistant_v7/assistant_nora_turn_intent_resolver.ts`

Responsabilita:

- classifica il turno corrente prima di memoria, pagina, flow e modello;
- ordine: comando operativo esplicito, navigazione esplicita, correzione dichiarata, dominio corrente forte, continuazione/trasformazione, flow attivo, nuovo tema non chiaro;
- decide `breaksContinuity`, `requiresTool`, `requiresConfirmation`, `actionLabel`.

Blocchi non piu fonte primaria:

- `NORA_INTENT_PRIORITY_LANE_V1` resta calcolato per compatibilita/audit, ma non entra nel prompt principale.
- `assistant_nora_request_arbitrator.ts` non ha promptBlock proprio nel payload principale.

Confine con request arbitrator:

- `assistant_nora_request_arbitrator.ts` alimenta `NORA_REASONING_CORE` nel right hemisphere runtime;
- serve a postura ragionativa, dominio vincente, segnali proattivi e flow interpretation;
- non deve ribaltare la precedenza del Turn Intent Resolver.

### 3. Stato Conversazionale

Fonte primaria prompt:

- `NORA_CONVERSATION_STATE_V1`
- file: `app/api/assistant_v7/assistant_nora_conversation_state.ts`

Responsabilita:

- espone al modello un solo stato di lavoro breve: `live_goal`, `live_domain`, `live_posture`, `missing_data`, `last_turn_snapshot`;
- usa Domain Working Memory, Intention Memory e Conversation Continuity come fonti interne;
- non e memoria stabile e non e fonte di verita.

Blocchi rimossi dal prompt:

- `NORA_DOMAIN_WORKING_MEMORY_V1`
- `NORA_INTENTION_MEMORY_V1`

Stato dei vecchi helper:

- `assistant_nora_domain_working_memory.ts` resta fonte dati interna per dominio/postura/missing slots;
- `assistant_nora_intention_memory.ts` resta fonte dati interna per follow-up WhatsApp/rubrica e synthetic previous message;
- entrambi non costruiscono piu promptBlock consumati dal runtime principale.

### 4. Memoria

Contratto prompt di tier/autorita:

- `NORA_MEMORY_MODEL_V1`
- file: `app/api/assistant_v7/assistant_nora_memory_model.ts`

Responsabilita:

- classifica la memoria in tre livelli: contesto di turno, candidato governato, memoria tenant verificata;
- decide se la memoria puo guidare risposta, diventare persistente o essere dichiarata al ristoratore.

Confine:

- Memory Model decide tier, autorita e permessi visibili della memoria;
- se Trace Evaluation e Memory Model sembrano in tensione, il tier/authority del Memory Model e i truth/tool gate vincono su claim, salvataggi e risposta visibile.

Contratto prompt di valutazione traccia:

- `NORA_TRACE_EVALUATION_V1`
- file: `app/api/assistant_v7/assistant_nora_trace_evaluation.ts`

Responsabilita:

- consolida identity, governance, recall e decay in una valutazione unica;
- espone `category`, `freshness`, `eligibility`, `recall_mode`;
- valuta l'evidenza della traccia corrente dentro il tier memoria, senza decidere da sola claim, scrittura o autorita visibile.

Sotto-controlli ancora vivi:

- memory identity;
- memory governance;
- recall policy;
- decay policy;
- claim contract;
- use policy;
- response contract;
- quality gate;
- growth engine.

Prompt-block memoria ancora vivi:

- `NORA_MEMORY_MODEL_V1`;
- `NORA_TRACE_EVALUATION_V1`;
- `NORA_MEMORY_CLAIM_CONTRACT_V1`;
- `NORA_MEMORY_ANSWER_INFLUENCE_V1`;
- `NORA_MEMORY_USE_POLICY_V1`;
- `NORA_MEMORY_RESPONSE_CONTRACT_V1`;
- `NORA_MEMORY_QUALITY_GATE_V1`;
- `NORA_MEMORY_GROWTH_ENGINE_V1`.

Stato reale:

- memory identity, governance, recall e decay non entrano piu come blocchi prompt diretti;
- claim, answer influence, use policy, response contract, quality gate e growth engine entrano ancora nel prompt principale e sono debito dichiarato, non audit-only.

### 5. Right Hemisphere Runtime

File:

- `app/api/assistant_v7/assistant_right_hemisphere_runtime.ts`

Responsabilita:

- compone postura, tono, conoscenza ristorativa, fonti, regulated response, owner dialogue e voce Nora;
- produce `promptRagBlocks` aggiunti al prompt principale;
- calcola `request_arbitrator` e lo passa a `NORA_REASONING_CORE`.

Confine:

- puo raffinare modo, postura, cautela, fonte e prossima mossa;
- non deve sovrascrivere precedenza turno, truth gate, tenant boundary o tool confirmation.

### 6. Truth / Tool / Scritture

Fonti:

- writer server-side esistenti;
- tool reali collegati ai moduli;
- guardrail truth/final response;
- safe log/audit.

Regola:

- il modello puo proporre, spiegare, preparare o chiedere conferma;
- solo writer/tool confermati possono trasformare una proposta in azione fatta.

## Conteggio Blocchi Prompt Vivi

Questa sezione va aggiornata a ogni consolidamento futuro.

### Conteggio Attuale 2026-07-05

Prompt principale in `3_groq_and_rag.ts`:

- blocchi/segmenti diretti prima del right hemisphere: 34 voci candidate, filtrate con `.filter(Boolean)`;
- include 1 blocco primario per precedenza turno: `NORA_TURN_INTENT_RESOLVER_V1`;
- include 1 blocco primario per stato conversazionale: `NORA_CONVERSATION_STATE_V1`;
- include 1 contratto di tier/autorita memoria: `NORA_MEMORY_MODEL_V1`;
- include 1 contratto di valutazione traccia: `NORA_TRACE_EVALUATION_V1`;
- include ancora 6 prompt-block memoria applicativi: claim contract, answer influence, use policy, response contract, quality gate e growth engine.

Right hemisphere `promptRagBlocks`:

- circa 63 voci candidate, filtrate a valle;
- include `NORA_REASONING_CORE`, proactive router, conoscenza ristorativa, source/web stack, regulated stack, voce/postura, owner/dialogue e rehearsal correlate.

Blocchi consolidati da tenere sotto controllo:

- Precedenza turno: 1 fonte prompt primaria.
- Stato conversazionale breve: 1 fonte prompt primaria.
- Memoria tier/autorita: 1 contratto prompt.
- Trace evaluation memoria: 1 contratto prompt.
- Famiglia memoria completa: 8 prompt-block diretti ancora vivi.

Blocchi rimossi o non piu consumati nel prompt principale:

- `NORA_DOMAIN_WORKING_MEMORY_V1`;
- `NORA_INTENTION_MEMORY_V1`;
- `NORA_INTENT_PRIORITY_LANE_V1`;
- `NORA_MEMORY_IDENTITY` come blocco diretto;
- `NORA_MEMORY_GOVERNANCE` come blocco diretto;
- `NORA_MEMORY_RECALL_POLICY` come blocco diretto;
- `NORA_MEMORY_DECAY` come blocco diretto.

## Debiti Dichiarati

### D1 - Domain Working Memory E Intention Memory Ancora Vive

Stato:

- restano calcolate come fonti interne per Conversation State;
- non producono piu promptBlock consumati dal runtime principale.

Condizione di chiusura:

- Conversation State copre con rehearsal tutti i casi oggi dipendenti da quei helper, inclusi rubrica/WhatsApp, missing slots, postura dominio, dominio corrente e synthetic previous message;
- nessun call-site usa piu direttamente `noraDomainWorkingMemory.active` o `noraIntentionMemoryDecision.syntheticPreviousUserMessage` per comportamenti non coperti da Conversation State;
- a quel punto i due helper possono essere fusi o ridotti a funzioni interne del Conversation State.

### D2 - Request Arbitrator Ancora Influenza Reasoning Core

Stato:

- non e fonte prompt primaria di precedenza;
- alimenta `NORA_REASONING_CORE` nel right hemisphere runtime.

Condizione di chiusura:

- `NORA_REASONING_CORE` riceve esplicitamente anche l'output del Turn Intent Resolver, oppure il Reasoning Core dichiara nei test che non puo ribaltare `breaksContinuity`, `requiresTool` e `kind` del resolver;
- aggiunta rehearsal che verifica conflitti tra TurnIntentResolver e RequestArbitrator.

### D3 - Right Hemisphere Runtime Ha Molti Prompt Blocks

Stato:

- circa 63 voci candidate in `promptRagBlocks`;
- molte sono voce, source/web, regulated, owner/dialogue e rehearsal.

Condizione di chiusura:

- ogni famiglia right-hemisphere ha un contratto primario e sotto-controlli interni;
- source/web stack viene consolidato in un numero ridotto di blocchi primari;
- rehearsal resta nel test suite quando possibile e non viene sempre mandata al modello.

### D4 - Source/Web/Research Stack Non Ancora Consolidato

Stato:

- include source hierarchy, disclosure, web evidence, research dialogue, controlled sources, source governance, regulated response e vari probe;
- e il prossimo fronte naturale dopo memoria/intento.

Condizione di chiusura:

- esiste un solo contratto prompt primario per fonti/ricerca con sotto-controlli interni;
- quota/fallback/provider/cache sono audit e non autorita concorrenti nel prompt;
- rehearsal copre: richiesta web esplicita, tema regolato, fonte mancante, fonte tenant governata, citazione/disclosure, fallback provider.

### D5 - Prompt Principale Ancora Largo

Stato:

- il prompt principale usa molte direttive e blocchi storici;
- le famiglie consolidate hanno ridotto conflitti, ma non ancora volume totale.

Condizione di chiusura:

- conteggio blocchi principali scende o resta stabile dopo ogni consolidamento;
- nessuna nuova feature Nora aggiunge un blocco prompt se puo essere un sotto-controllo di un contratto esistente;
- `docs/nora-runtime-map.md` aggiorna il conteggio a ogni step.

### D6 - Famiglia Memoria Applicativa Ancora Prompt-Heavy

Stato:

- `NORA_MEMORY_MODEL_V1` governa il tier e l'autorita memoria;
- `NORA_TRACE_EVALUATION_V1` valuta la traccia corrente;
- `NORA_MEMORY_CLAIM_CONTRACT_V1`, `NORA_MEMORY_ANSWER_INFLUENCE_V1`, `NORA_MEMORY_USE_POLICY_V1`, `NORA_MEMORY_RESPONSE_CONTRACT_V1`, `NORA_MEMORY_QUALITY_GATE_V1` e `NORA_MEMORY_GROWTH_ENGINE_V1` entrano ancora direttamente nel prompt principale.

Condizione di chiusura:

- claim, answer influence, use policy, response contract, quality gate e growth engine vengono fusi in un unico contratto memoria runtime oppure resi audit/shadow senza promptBlock diretto;
- la suite copre conflitti tra tier memoria, trace evaluation, claim visibile, uso risposta, qualita finale e growth candidate;
- il conteggio prompt passa da 8 blocchi memoria diretti a un contratto primario piu eventuali audit non esposti al modello.

### D7 - Confine Memory Model / Trace Evaluation Da Regressare

Stato:

- il confine e scritto nel codice e in questa mappa;
- manca una rehearsal mirata sui conflitti tra trace evidence e tier authority.

Condizione di chiusura:

- aggiungere casi rehearsal dove Trace Evaluation suggerisce uso possibile ma Memory Model blocca claim/scrittura, e viceversa;
- verificare che claim, writer e risposta visibile rispettino sempre Memory Model, truth gate e tool confirmation.

## Prossimo Fronte Consigliato

Prima priorita tecnica non urgente ma coerente:

- consolidare la famiglia Source/Web/Research.

Metodo richiesto:

1. mappare call-site e promptBlock reali;
2. scegliere un contratto primario;
3. lasciare i vecchi moduli in shadow/audit;
4. spostare rehearsal fuori dal prompt quando non serve al modello;
5. aggiornare questa mappa con nuovo conteggio.
