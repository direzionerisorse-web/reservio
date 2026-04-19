# WEPAX / RESERVIO

## Prompt Unico Di Continuazione Nora

Usa questo prompt per riprendere il lavoro Nora in un altro terminale senza perdere continuita.

### Contesto stabile
- Progetto: WePAX / Reservio
- Tenant test reale: `64291b96-82e5-4c7f-a5d2-4b2a10e06eaf`
- Timezone progetto: `Europe/Rome`
- Branch principale: `main`
- Fonte canonica interna: `docs/nora-operational-master.md`
- Ultimo commit Nora pushato noto: `4fc9e6d`

### Direzione vera del ramo
- Nora deve diventare AI proprietaria di WePAX e del singolo ristorante
- Nora non deve sembrare un chatbot generico
- Nora deve conoscere sempre meglio:
- WePAX come sistema operativo del ristorante
- il locale dentro il suo tenant
- i moduli vivi e i loro collegamenti
- il lavoro aperto tra uno scambio e il successivo
- la traiettoria verso Director 2050

### Regole ferree vive
- Uno step alla volta
- Prima verificare cosa esiste gia davvero
- Patch minima
- Niente refactor distruttivi
- No cast bugiardi
- Fail-closed sempre
- Nessun cross-tenant leak
- Linguaggio da ristoratore, non da sviluppatore
- Prima check mirati sull'area toccata
- Prima lint/typecheck mirati, poi full lint/build quando il blocco e pronto
- I check finali vanno passati all'utente come comandi pronti
- Push solo dopo verde scritto dall'utente
- Non scegliere piu micro-step di poco peso solo per avanzare a piccoli tick
- Preferire step seri anche grandi, con confine chiaro, verifica reale e chiusura completa

### Stato Nora gia chiuso
- continuita breve allargata con intento, priorita, micro-obiettivo e ultima direzione
- continuita breve usata anche nelle corsie locali di follow-up e recovery
- continuita client usata anche per non cadere troppo presto nei docs
- continuita client ora capace di proteggere meglio il filo operativo anche quando l'utente cambia schermata o modulo tra uno scambio e il successivo
- continuita client ora usata anche per ribilanciare la priorita operativa se la schermata nuova rischia di leggere male un follow-up breve
- continuita client ora usata anche per riseminare un task agenda coerente tra setup, staff, prenotazioni e tavoli quando il follow-up breve continua il blocco aperto
- continuita client ora arricchita anche con snapshot operativo strutturato leggero del blocco aperto, utile per step, vincoli, prossima azione e rischio vivo
- shaping finale Nora ora usa anche questo snapshot operativo per risposte piu aderenti al blocco aperto, non solo per il routing
- snapshot operativo Nora ora traccia anche se il blocco aperto avanza o si incarta, cosi il tono finale puo stringere meglio sul collo di bottiglia vivo
- se il blocco aperto risulta fermo o incartato e il nuovo messaggio e solo un follow-up breve, Nora puo ora deviare localmente su una manovra di sblocco piu decisa senza allargarsi ad altro
- la manovra di sblocco ora distingue meglio setup, staff e prenotazioni e non lascia che Director rubi il binario operativo quando serve solo come regia
- la priorita Nora puo ora usare anche uno snapshot operativo client forte per riprendersi il blocco vivo del locale
- se il blocco aperto ha nodo pendente, prossima mossa e domini protetti, un follow-up corto non cade piu facilmente in docs o generico
- il bias task-state espone ora anche nodo da chiudere prima e domini da non mischiare
- il lead task-state apre ora prima dal punto bloccante, poi dalla prossima mossa utile
- Nora ha ora anche una memoria operativa locale server-side corta per conversazione, usata solo come fallback quando il client arriva piu scarico
- questa memoria locale puo derivare continuita anche dal task state e tiene un movimento leggero del blocco: advancing, stalled, stuck
- Nora separa ora meglio anche la memoria DB del giorno:
- continuita operativa vera
- storico operativo del giorno
- briefing e debrief rientrano di nuovo nella corsia giusta di continuita
- Nora puo ora promuovere in modo fail-closed alcuni rischi del giorno dentro il grounding operativo, senza trasformare tutto lo storico in continuita
- Nora distingue ora se quel rischio promosso dal diario del giorno resta rinforzo operativo o diventa vera regia del turno
- la modalita `turn_regia` scatta solo quando il rischio del diario batte il live, e urgente su live non urgente, oppure il live e stabile/neutro e il diario mostra un rischio ancora vivo
- quando il live ha gia una priorita specifica forte, la memoria del giorno resta `reinforcement` e non ribalta focus o priorita
- Nora riceve ora una bussola temporale operativa:
- breve termine: cosa sbloccare o proteggere adesso
- presente del turno: cosa presidiare mentre il locale lavora
- futuro utile: cosa lasciare pronto per consegna, follow-up, evento, turno o controllo successivo
- il prompt block `NORA_TEMPORAL_OPERATIONAL_INTELLIGENCE` entra nel payload Nora e deve aiutare la risposta a sembrare piu umana, continua e da direttrice operativa del locale
- contesto nativo WePAX introdotto nel prompt Nora
- dominio vivo WePAX mappato meglio tra:
- `system_setup`
- `front_of_house`
- `operations`
- `haccp`
- `events`
- `docs`
- `director`
- `analytics`
- setup del locale separato meglio dall'operativita del turno
- agenda e task state setup riallineati sul topic `setup`

### File chiave vivi del ramo Nora adesso
- `app/api/assistant_v7/assistant_nora_prompt.ts`
- `app/api/assistant_v7/assistant_operational_priority.ts`
- `app/api/assistant_v7/assistant_task_agenda.ts`
- `app/api/assistant_v7/assistant_task_state.ts`
- `app/api/assistant_v7/3_groq_and_rag.ts`
- `app/api/assistant_v7/4_operations.ts`
- `components/AssistantWidget.tsx`
- `docs/nora-operational-master.md`
- `docs/nora-brain-ai-continuity.md`

### Prossimo focus consigliato
- tenere fermo per ora `N.arch.1`
- rinforzare Nora come AI proprietaria WePAX senza allargare pesantemente il runtime
- far evolvere Nora da sola continuita di blocco a scelta piu intenzionale della manovra di sblocco quando il task resta fermo
- spingere memoria/continuita piu persistente oltre snapshot breve e task-state locale
- separare meglio continuita locale conversazione e memoria operativa del giorno
- dopo `N.memory.6`, il prossimo passo utile e testare casi vivi Nora/Director e poi spingere priorita persistenti piu proprietarie del singolo locale senza riaprire l'alleggerimento architetturale
- dopo `N.brain.2`, il passo successivo utile e collegare meglio priorita persistenti e futuro operativo: eventi, staff, riordini, consegne e memoria del turno dopo
- migliorare il riaggancio tra:
- setup
- staff
- prenotazioni
- director
- evitare che il pathname o il modulo aperto schiaccino una continuita operativa piu utile
- riaprire `N.arch.1` solo dopo un altro passo reale lato intelligenza Nora
- prima estrazione gia fatta: recovery snapshot, prompt blocks client e bias locali spostati in `assistant_client_operational_continuity.ts`
- seconda estrazione gia fatta: prompt/context helpers e meta blocks spostati in `assistant_groq_context_blocks.ts`
- terza estrazione gia fatta: hardening prenotazioni spostato in `assistant_groq_reservation_hardening.ts`
- quarta estrazione gia fatta: fallback helper spostati in `assistant_groq_fallback_helpers.ts`
- dopo questo alleggerimento il focus consigliato torna sull'intelligenza Nora, non su altri tagli immediati

### Istruzione operativa per il prossimo terminale
- rileggi solo i file chiave vivi
- verifica cosa esiste gia davvero
- scegli uno step serio utile e chiudilo end-to-end
- prompt operativo da tenere vivo: Nora deve rispondere sempre come AI proprietaria del ristorante che tiene insieme breve termine, presente del turno e futuro utile; non basta rispondere al messaggio isolato
- aggiorna sempre:
- `docs/nora-operational-master.md`
- `docs/nora-brain-ai-continuity.md`
- questo file di prompt unico di continuazione
