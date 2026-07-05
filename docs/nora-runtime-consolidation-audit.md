# Nora Runtime Consolidation Audit

Data: 2026-07-05
Stato: audit di consolidamento iniziale
Mappa runtime attuale: `docs/nora-runtime-map.md`.

## Diagnosi

Il problema non e la mancanza di regole. Il problema e l'accumulo cronologico di regole puntuali.

Sintomi osservati:

- `docs/nora-brain-ai-continuity.md` e `docs/nora-prompt-unico-continuazione.md` sono diventati log storici.
- Molti bug sono stati corretti come eccezioni locali: no-show, navigazione, presenza staff, final presence, stance, voice binding.
- Il runtime ha molti stadi deterministici che possono classificare male prima del modello.
- Verita operativa, memoria, continuita e tono sono spesso descritti nello stesso livello.
- La rehearsal cresce, ma rischia di mascherare la complessita invece di ridurla.

## Categorie Consolidate

### Verita / Tool / Sicurezza

Include:

- tenant safety;
- `restaurant_id` server-side;
- fail-closed;
- niente salvataggi/invii/conferme finti;
- action sensibili confermate;
- dati live sopra memoria e modello.

Da tenere separata dalla voce.

### Intent Routing

Include:

- comando esplicito;
- navigazione;
- no-show;
- staff/presenza;
- evento/preventivo;
- prenotazione;
- correzione;
- continuazione breve.

Decisione: serve un'unica gerarchia di precedenza. I detector possono restare modulari, ma devono rispondere a quella gerarchia.

### Continuita

Include:

- recent turn;
- active flow;
- task state;
- snapshot mobile/client;
- conferme brevi.

Decisione: la continuita deve essere subordinata al messaggio corrente quando questo contiene un nuovo dominio operativo.

### Memoria

Include:

- breve conversazionale;
- preferenze locali;
- procedure tenant;
- standard governati;
- fonti web/governate.

Decisione: separare sempre memoria come supporto, memoria come preferenza e memoria governata.

### Voce / Postura

Include:

- final presence gate;
- situational stance;
- collaborative voice;
- tono da ristoratore;
- gestione frustrazione.

Decisione: lo stile non deve cambiare la verita operativa. Puo solo rendere la risposta leggibile e umana.

## Duplicazioni Da Eliminare Progressivamente

- No-show break e navigation break sono casi dello stesso principio: comando esplicito vince sulla continuita.
- Staff presence guard e reservation dominance sono casi dello stesso principio: dominio corrente esplicito vince sul flow precedente.
- Final presence, collaborative voice e prompt tone dovrebbero condividere un solo contratto voce.
- Memory claim, memory governance e memory identity dovrebbero puntare allo stesso contratto memoria.

## Piano Tecnico Prudente

### Fase 1 - Contratto Canonico

Fatto in questo step:

- creato `docs/nora-operating-contract.md`;
- creato questo audit;
- segnato i documenti cronologici come archivio, non sorgente primaria;
- aggiunto al prompt runtime un contratto compatto di precedenza intento.

### Fase 2 - Diagnostica Dei 10 Casi Reali

Da fare prima di nuove feature Nora:

- raccogliere 5-10 conversazioni reali dove Nora sbaglia;
- per ogni caso indicare stadio di rottura:
  - detector intento;
  - continuita;
  - task state;
  - prompt LLM;
  - tool mancante;
  - truth/final gate;
  - UI/handoff;
- correggere il livello che rompe, non quello piu comodo.

### Fase 3 - Router Unico Di Precedenza

Obiettivo:

- creare una sola funzione di decisione primaria con output leggibile:
  - `primaryIntent`;
  - `domain`;
  - `shouldBreakContinuity`;
  - `shouldRespectActiveFlow`;
  - `requiresTool`;
  - `requiresConfirmation`;
  - `reason`.

Vincolo:

- non aggiungere un nuovo stadio sopra gli altri;
- sostituire gradualmente detector sparsi.

### Fase 4 - Prompt Snello

Obiettivo:

- tenere nel prompt modello solo:
  - identita;
  - verita/sicurezza;
  - gerarchia intenti;
  - voce;
  - formato risposta;
- spostare storia, changelog e pipeline nei documenti archivio.

## Criterio Di Successo

Nora migliora quando:

- un nuovo bug viene spiegato da un principio esistente;
- il fix riduce rami speciali invece di aumentarli;
- la rehearsal cresce lentamente;
- il prompt operativo resta breve;
- il ristoratore vede meno domande inutili e piu mosse corrette.

### Fase 2A - Modello Memoria V1

Fatto in questo step:

- introdotto `NORA_MEMORY_MODEL_V1` come contratto runtime sopra i sotto-controlli memoria esistenti;
- aggiunta rehearsal `N.memory.model.rehearsal.1` per coprire contesto di turno, candidato governato, memoria verificata e riferimento regolato;
- aggiunto audit `noraMemoryModel*` / `nora_memory_model_*` per leggere nei log quale livello memoria ha governato il turno;
- chiarito che identity, governance, recall, decay, claim, use, quality e growth sono sotto-controlli dello stesso modello, non sistemi concorrenti.

Obiettivo prossimo:

- ridurre progressivamente file e prompt block duplicati fondendo i controlli che restano sotto lo stesso tier memoria, senza perdere truth gate e writer verificato.

### Fase 2B - Trace Evaluation V1

Fatto in questo step:

- introdotto `assistant_nora_trace_evaluation.ts` come adattatore reale sopra identity, governance, recall e decay;
- introdotta `assistant_nora_trace_evaluation_rehearsal.ts` con casi consolidati su memoria salvata, candidato governato, regolati, fonti esterne, numeri e rumore;
- il prompt runtime non riceve piu i blocchi separati `NORA_MEMORY_IDENTITY`, `NORA_MEMORY_GOVERNANCE`, `NORA_MEMORY_RECALL_POLICY` e `NORA_MEMORY_DECAY` con le relative rehearsal;
- al loro posto riceve `NORA_TRACE_EVALUATION_V1` e `NORA_TRACE_EVALUATION_REHEARSAL`;
- i vecchi helper restano calcolati per logica, truth gate e audit fino alla fusione completa.

Riduzione ottenuta:

- da 8 blocchi prompt memoria classificativi a 2 blocchi consolidati;
- nessun writer, schema, provider, tenant boundary o claim di memoria modificato.

Correzione audit 2026-07-05:

- la riduzione riguarda identity, governance, recall e decay;
- `claim contract`, `answer influence`, `use policy`, `response contract`, `quality gate` e `growth engine` restano prompt-block diretti nel main prompt;
- quindi la memoria non e ancora una sola fonte prompt completa: e consolidata sul tier e sulla trace evaluation, ma resta da consolidare la famiglia applicativa memoria.

### Fase 2C - Conversation State V1

Fatto in questo step:

- introdotto `assistant_nora_conversation_state.ts` come adapter sopra Intention Core, Domain Working Memory, Intention Memory e Conversation Continuity;
- introdotta `assistant_nora_conversation_state_rehearsal.ts` con casi su presenza staff che rompe una prenotazione viva, follow-up rubrica e dominio regolato;
- il prompt runtime non riceve piu i blocchi separati `NORA_DOMAIN_WORKING_MEMORY_V1` e `NORA_INTENTION_MEMORY_V1`;
- al loro posto riceve `NORA_CONVERSATION_STATE_V1`, con dominio vivo, obiettivo vivo, postura, dati mancanti, snapshot e precedenza del messaggio corrente;
- i vecchi helper restano calcolati per compatibilita, follow-up specifici, truth gate e audit.

Riduzione ottenuta:

- da 2 blocchi prompt di stato breve a 1 blocco consolidato;
- nessun writer, schema, provider, tenant boundary o azione sensibile modificata.

### Fase 3A - Turn Intent Resolver V1

Fatto in questo step:

- introdotto `assistant_nora_turn_intent_resolver.ts` come resolver unico di precedenza del turno;
- introdotta `assistant_nora_turn_intent_resolver_rehearsal.ts` con casi su no-show, presenza staff, navigazione clienti, follow-up rubrica/WhatsApp, versione cliente e dominio food cost;
- il prompt runtime riceve `NORA_TURN_INTENT_RESOLVER_V1` come fonte primaria di gerarchia intento;
- controllo call-site: `request_arbitrator` non ha un promptBlock proprio nel payload principale; viene usato in `assistant_right_hemisphere_runtime.ts` per alimentare `NORA_REASONING_CORE`, quindi resta posture/reasoning a valle e non fonte primaria concorrente;
- il vecchio `NORA_INTENT_PRIORITY_LANE_V1` resta calcolato per audit/compatibilita, ma non viene piu inserito nel prompt modello;
- Domain Working Memory e Intention Memory non costruiscono piu promptBlock non consumati: restano dati interni per Conversation State e follow-up specifici.

Riduzione ottenuta:

- un solo blocco prompt per la precedenza del turno;
- meno lavoro morto nei due helper di stato breve;
- nessun writer, schema, provider, tenant boundary o azione sensibile modificata.

### Fase 2D - Memory Runtime Boundary Audit

Fatto in questo step:

- verificato con `rg` che `NORA_MEMORY_MODEL_V1` e `NORA_TRACE_EVALUATION_V1` sono complementari, non equivalenti;
- scritto il confine: Memory Model decide tier/autorita/permessi visibili, Trace Evaluation classifica l'evidenza della singola traccia;
- verificato che sei moduli memoria applicativi entrano ancora nel prompt principale: claim contract, answer influence, use policy, response contract, quality gate e growth engine;
- aggiornato `docs/nora-runtime-map.md` per dichiarare questo come debito reale, non come shadow-mode.

Prossimo obiettivo:

- fondere i sei prompt-block applicativi in un unico contratto memoria runtime o trasformarli in audit/shadow, mantenendo rehearsal su claim, uso, qualita, risposta finale e growth candidate.
