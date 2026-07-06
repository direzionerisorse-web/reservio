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

Regola domini a valle:

- qualunque modulo che mantiene un proprio concetto di dominio corrente deve, dopo `NORA_TURN_INTENT_RESOLVER_V1`, leggere il dominio dal resolver oppure riallinearsi esplicitamente quando `breaksContinuity=true`;
- nessun dominio calcolato prima del resolver e' definitivo se il resolver rompe continuita;
- se il dominio riallineato alimenta continuita o memoria del turno, deve essere propagato anche allo snapshot/turn memory usato dal turno successivo.
- i rami deterministici pre-resolver non possono leggere `NORA_TURN_INTENT_RESOLVER_V1`: devono dichiarare un dominio deterministico centrale prima di scrivere continuita/memoria, oppure cadere esplicitamente su conversation;
- task agenda, rubrica, flow prenotazione e final reservation hardening non possono consumare comandi espliciti del turno corrente come navigazione modulo, no-show o presenza staff; questi comandi devono vincere sul flow aperto e su `isReservationIntentNow`.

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

**Stato reale (corretto 2026-07-05): la memoria NON e ancora una fonte unica.**
Nel prompt principale entrano oggi **8 blocchi memoria diretti**, divisi in 2 livelli di gerarchia consolidata + 6 blocchi applicativi ancora indipendenti (debito dichiarato, vedi D1-bis sotto).

Livello di gerarchia (consolidato):

- `NORA_MEMORY_MODEL_V1` - file: `app/api/assistant_v7/assistant_nora_memory_model.ts`
  - decide tier (contesto di turno / candidato governato / memoria tenant verificata), autorita e permessi visibili;
- `NORA_TRACE_EVALUATION_V1` - file: `app/api/assistant_v7/assistant_nora_trace_evaluation.ts`
  - classifica la traccia corrente (`category`, `freshness`, `eligibility`, `recall_mode`);
  - **non autorizza da sola claim, salvataggi, scritture o verita visibile** - quella decisione resta di Memory Model + Claim Contract.

Blocchi applicativi ancora diretti nel prompt (debito dichiarato, non ancora sotto-controlli interni):

- `NORA_MEMORY_CLAIM_CONTRACT_V1`
- `NORA_MEMORY_ANSWER_INFLUENCE_V1`
- `NORA_MEMORY_USE_POLICY_V1`
- `NORA_MEMORY_RESPONSE_CONTRACT_V1`
- `NORA_MEMORY_QUALITY_GATE_V1`
- `NORA_MEMORY_GROWTH_ENGINE_V1`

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

### 7. Provider Chat E Telemetria AI

File principali:

- `app/api/assistant_v7/assistant_chat_provider_router.ts`
- `app/api/assistant_v7/assistant_ai_usage_cost.ts`
- `app/api/assistant_v7/3_groq_and_rag.ts`

Responsabilita:

- il router chat sceglie solo provider configurati nell'ordine `NORA_CHAT_PROVIDER_ORDER` e fa failover tra Groq e Gemini quando disponibili;
- ogni provider ha timeout esplicito e registra gli attempt tecnici;
- la telemetria AI estrae token usage dal raw provider e stima il costo USD quando esiste un listino noto o configurato via env;
- `interaction_logs.context` riceve provider, modello, token input/output/totali, prezzo input/output per milione, costo input/output, costo stimato totale e sorgente prezzo.

Confine:

- questa telemetria non entra nel prompt, non decide cosa Nora deve dire e non autorizza azioni;
- i prezzi hardcoded sono solo stime operative per modelli Groq noti, aggiornabili con env override; il prezzo usato viene salvato nel log del turno, cosi il costo storico non dipende dal listino corrente;
- per provider/modelli senza prezzo noto, Nora registra i token se disponibili ma lascia il costo `null` con sorgente `unknown`.
## Conteggio Blocchi Prompt Vivi

Questa sezione va aggiornata a ogni consolidamento futuro. Il numero che conta e' quello verificato con `rg` sul call-site reale, non il numero di concetti nominati nella documentazione.

### Conteggio Attuale 2026-07-05 (corretto)

Prompt principale in `3_groq_and_rag.ts`:

- blocchi/segmenti diretti prima del right hemisphere: 34 voci candidate, filtrate con `.filter(Boolean)`;
- include 1 blocco primario per precedenza turno: `NORA_TURN_INTENT_RESOLVER_V1`;
- include 1 blocco primario per stato conversazionale: `NORA_CONVERSATION_STATE_V1`;
- include **8 blocchi memoria diretti**: `NORA_MEMORY_MODEL_V1`, `NORA_TRACE_EVALUATION_V1` (gerarchia consolidata) + `CLAIM_CONTRACT`, `ANSWER_INFLUENCE`, `USE_POLICY`, `RESPONSE_CONTRACT`, `QUALITY_GATE`, `GROWTH_ENGINE` (debito dichiarato).

Right hemisphere `promptRagBlocks`:

- circa 63 voci candidate, filtrate a valle;
- include `NORA_REASONING_CORE`, proactive router, conoscenza ristorativa, source/web stack, regulated stack, voce/postura, owner/dialogue e rehearsal correlate.

Blocchi consolidati da tenere sotto controllo (fonte prompt primaria unica, verificata):

- Precedenza turno: 1 fonte prompt primaria.
- Stato conversazionale breve: 1 fonte prompt primaria.

Blocchi NON ancora consolidati (piu' di 1 fonte prompt diretta sullo stesso dominio):

- **Memoria: 8 fonti prompt dirette** (obiettivo dichiarato: ridurre a 2, vedi D1-bis).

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

### D1-bis - Memoria: 6 Blocchi Applicativi Ancora Diretti Nel Prompt

Stato:

- `NORA_MEMORY_MODEL_V1` e `NORA_TRACE_EVALUATION_V1` formano la gerarchia consolidata (tier + valutazione traccia);
- `Claim Contract`, `Answer Influence`, `Use Policy`, `Response Contract`, `Quality Gate`, `Growth Engine` restano 6 blocchi prompt diretti separati, non ancora sotto-controlli interni di Memory Model;
- rischio noto: ognuno dei 6 puo emettere un giudizio autonomo sulla stessa traccia (es. Use Policy dice "usala ora" mentre Quality Gate dice "verificala prima") senza un arbitro esplicito tra loro, la stessa classe di rischio gia' vista su Conversation State e su Turn Intent/Request Arbitrator.

Condizione di chiusura (specifica, non generica):

- per ciascuno dei 6 blocchi, verificato con `rg` il call-site reale in `3_groq_and_rag.ts` e mappato l'input che riceve oggi;
- deciso per ciascuno se e': (a) un sotto-controllo che Memory Model puo assorbire come funzione interna, oppure (b) una responsabilita' genuinamente distinta che resta come blocco separato con un motivo scritto (come il Claim Contract e' stato tenuto distinto dalla Trace Evaluation);
- i blocchi classificati (a) vengono fusi dentro `assistant_nora_memory_model.ts` e il loro promptBlock rimosso dal prompt principale, seguendo lo stesso pattern gia' fatto per Identity/Governance/Recall/Decay;
- i blocchi classificati (b) restano, ma con un ordine di precedenza esplicito scritto una sola volta (non dedotto dall'ordine di chiamata nel codice) su cosa vince in caso di giudizi discordanti sulla stessa traccia;
- rehearsal aggiunta che verifica specificamente i casi di conflitto tra i blocchi rimasti, non solo il comportamento di ciascuno preso singolarmente;
- chiuso quando il conteggio "Memoria: fonti prompt dirette" in questa mappa scende da 8 a un numero uguale al numero di blocchi classificati (b) piu 1 (Memory Model).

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
- e il prossimo fronte naturale dopo memoria/intento;
- **nota da applicare fin dal primo giro, per la lezione di D1-bis**: non presumere il conteggio blocchi dai nomi dei moduli documentati. Verificare con `rg` sul call-site reale in `3_groq_and_rag.ts` e in `assistant_right_hemisphere_runtime.ts` PRIMA di scrivere quanti blocchi diretti esistono oggi, esattamente come fatto per la memoria.

Condizione di chiusura:

- esiste un solo contratto prompt primario per fonti/ricerca con sotto-controlli interni;
- quota/fallback/provider/cache sono audit e non autorita concorrenti nel prompt;
- rehearsal copre: richiesta web esplicita, tema regolato, fonte mancante, fonte tenant governata, citazione/disclosure, fallback provider;
- il conteggio blocchi diretti verificato con `rg` (non presunto) e' documentato in questa mappa prima e dopo il consolidamento.

### D5 - Prompt Principale Ancora Largo

Stato:

- il prompt principale usa molte direttive e blocchi storici;
- le famiglie consolidate hanno ridotto conflitti, ma non ancora volume totale.

Condizione di chiusura:

- conteggio blocchi principali scende o resta stabile dopo ogni consolidamento;
- nessuna nuova feature Nora aggiunge un blocco prompt se puo essere un sotto-controllo di un contratto esistente;
- `docs/nora-runtime-map.md` aggiorna il conteggio a ogni step, verificato con `rg`, non dedotto dai nomi dei moduli.

## Prossimo Fronte Consigliato

Prima priorita tecnica non urgente ma coerente:

- chiudere D1-bis (i 6 blocchi memoria applicativi), perche' e' debito appena scoperto sulla stessa famiglia appena toccata;
- poi consolidare la famiglia Source/Web/Research (D4), applicando fin dal primo giro la verifica `rg` prima di qualunque conteggio dichiarato.

Metodo richiesto (invariato, rinforzato dalla lezione D1-bis):

1. mappare call-site e promptBlock reali con `rg`, prima di scrivere qualunque numero nella mappa;
2. scegliere un contratto primario;
3. lasciare i vecchi moduli in shadow/audit;
4. spostare rehearsal fuori dal prompt quando non serve al modello;
5. aggiornare questa mappa con nuovo conteggio verificato, non presunto.
