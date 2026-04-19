# WEPAX / RESERVIO

> Documento canonico di continuita adesso: `docs/nora-operational-master.md`
> Questo file resta come snapshot leggero allineato al master unico.

## Pipeline Unica
- Branch di continuita: `main`
- Ultimo commit Nora pushato noto in continuita: `4fc9e6d`
- Step corrente: `N.memory.6`
- Stato step: chiuso localmente lato intelligenza Nora, con scelta fail-closed tra rischio del giorno come rinforzo e rischio del giorno come regia del turno
- Protocollo di esecuzione aggiornato:
- non lavorare piu per micro-step troppo sottili
- privilegiare step seri, anche grandi, con obiettivo leggibile e chiusura vera
- File vivi confermati:
- `components/AssistantWidget.tsx`
- `app/api/assistant_v7/4_operations.ts`
- `app/api/assistant_v7/3_groq_and_rag.ts`
- `app/api/assistant_v7/assistant_nora_prompt.ts`
- `app/api/assistant_v7/assistant_operational_priority.ts`
- `app/api/assistant_v7/assistant_task_agenda.ts`
- `app/api/assistant_v7/assistant_task_state.ts`

## Mappa Operativa
- Obiettivo del blocco: far perdere meno spesso il filo operativo a Nora tra uno scambio e il successivo
- Continuita breve ora rinforzata su:
- intento corrente
- priorita operativa aperta
- ultimo micro-obiettivo dichiarato
- ultima direzione gia data da Nora
- setup WePAX del locale separato meglio dall'operativita del turno
- dominio vivo WePAX piu leggibile per Nora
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
- Se l'utente cambia schermata o modulo ma il messaggio e un follow-up corto e coerente, la continuita breve puo ancora proteggere il filo operativo aperto
- Questo vale soprattutto quando il nuovo contesto rischia di far rientrare Nora nei docs, nell'analytics o in una lettura troppo generica
- La continuita breve puo ora pesare anche nella scelta della priorita operativa di base, cosi il brain non si fa guidare troppo presto dalla schermata nuova
- La continuita breve puo ora anche seminare di nuovo un'agenda operativa coerente se il follow-up corto arriva dopo cambio modulo e il flow attivo non basta a proteggere il lavoro aperto
- Il client porta ora anche uno snapshot operativo leggero del blocco aperto con step, prossima azione, domanda pendente, vincoli e rischio, separato da docs e sapere stabile
- Questo snapshot puo aiutare sia il prompt Nora sia il riaggancio di agenda e priorita quando il follow-up e corto ma il blocco resta vivo
- Questo snapshot puo ora aiutare anche la forma finale della risposta, cosi Nora non solo resta nel blocco giusto ma ci parla con piu precisione operativa
- Lo snapshot traccia ora anche il movimento del blocco nel tempo con stato leggero di avanzamento o stallo, utile per capire quando Nora deve stringere il focus invece di allargarsi
- Se lo snapshot segnala un blocco fermo o incartato e arriva un follow-up breve, Nora puo ora usare questo segnale anche per cambiare strategia locale di risposta e riportare l'attenzione sul nodo pendente o sulla prossima azione utile
- Questa manovra locale ora distingue meglio i domini:
- setup: non salta su altro modulo finche il pezzo aperto non si chiude
- staff: resta sulla squadra e, se il follow-up passa in Director, tratta Director solo come regia
- prenotazioni: resta sulle prenotazioni aperte e usa Director solo per leggere la pressione del turno
- Debito tecnico ormai esplicito:
- `app/api/assistant_v7/3_groq_and_rag.ts` e arrivato a circa 3957 righe e non puo continuare a crescere come orchestratore monolitico
- il prossimo step serio puo e deve essere uno switch architetturale di alleggerimento con estrazioni piccole ma sostanziose
- Prima estrazione reale fatta:
- nuovo file: `app/api/assistant_v7/assistant_client_operational_continuity.ts`
- spostati fuori dal monolite i blocchi di continuita client che non erano core orchestrator
- `app/api/assistant_v7/3_groq_and_rag.ts` sceso a circa 3563 righe
- Seconda estrazione reale fatta:
- nuovo file: `app/api/assistant_v7/assistant_groq_context_blocks.ts`
- spostati fuori dal monolite meta interlocutore, meta standards e prompt block della memory continuity
- `app/api/assistant_v7/3_groq_and_rag.ts` sceso a circa 3451 righe
- Terza estrazione reale fatta:
- nuovo file: `app/api/assistant_v7/assistant_groq_reservation_hardening.ts`
- spostato fuori dal monolite il blocco di hardening prenotazioni deterministic-first e tenant-safe
- `app/api/assistant_v7/3_groq_and_rag.ts` sceso a circa 2759 righe
- Quarta estrazione reale fatta:
- nuovo file: `app/api/assistant_v7/assistant_groq_fallback_helpers.ts`
- spostati fuori dal monolite i fallback helper non-core del motore
- `app/api/assistant_v7/3_groq_and_rag.ts` sceso a circa 2548 righe
- Nora riceve ora anche un contesto nativo WePAX con dominio del momento e mappa operativa collegata
- setup del locale e agenda/task state sono stati riallineati sul topic `setup`
- Step serio chiuso adesso:
- la priorita Nora usa ora anche lo snapshot operativo forte del client come continuita proprietaria del singolo locale
- se il blocco aperto ha step, nodo pendente, prossima mossa o domini protetti, un follow-up corto puo tenere il binario locale senza cadere in docs o generico
- se il blocco aperto e su operations e il contesto e di regia, Director viene usato come regia del locale e non come deviazione dal lavoro vivo
- il bias task-state porta ora nel prompt anche il nodo da chiudere prima e i domini da non mischiare
- il lead di continuita task-state parte ora prima dalla domanda bloccante e poi dalla mossa utile
- Step serio chiuso adesso:
- Nora salva ora anche una memoria operativa locale breve della conversazione, keyed su `restaurantId::sessionId`
- questa memoria puo riempire i buchi quando il client non rimanda piu tutto il blocco aperto ma la conversazione e ancora fresca
- la memoria locale deriva snapshot anche dal `taskState`, cosi la continuita non dipende solo dal browser
- il merge con il client resta fail-closed: i segnali freschi del client restano davanti, la memoria locale entra solo come fallback
- la memoria locale tiene anche un segnale leggero di movimento del blocco: `advancing`, `stalled`, `stuck`
- Step serio chiuso adesso:
- la memoria DB del giorno viene ora divisa in:
- continuita operativa vera
- day context operativo secondario
- la lane memory e il relativo prompt block leggono ora solo la continuita vera
- briefing e debrief tornano disponibili dentro la continuita e non vengono piu filtrati via dal fetch
- il day context resta disponibile ma separato, cosi Nora non tratta piu tutto il passato come stesso tipo di memoria
- Step serio chiuso adesso:
- la memoria del giorno puo ora promuovere un rischio operativo presente solo quando vede segnali forti e ancora vivi della stessa giornata
- la promozione e piccola e deterministica: non allarga il runtime e non trasforma tutto lo storico in continuita
- alert HACCP, override sensibili e alcune criticita del giorno possono ora entrare nel grounding come motivo, rischio e prossima mossa
- il live del turno resta davanti: la memoria promossa non scavalca un quadro gia urgente e gia chiaro
- Step serio chiuso adesso:
- Nora distingue ora se il rischio promosso dal diario del giorno e solo `reinforcement` oppure vera `turn_regia`
- `turn_regia` scatta solo con criteri stretti: rischio piu forte del live, rischio urgente su live non urgente, oppure live stabile/neutro con rischio del giorno ancora vivo
- quando il live ha gia una priorita specifica e leggibile, il day context resta rinforzo operativo e non ribalta focus o priorita
- la modalita viene passata nel prompt grounding e nei meta/log come `memoryDayRiskGroundingMode`
- questo rende verificabile se Nora sta usando il diario come nota di presidio o come primo punto di regia del turno
- Protocollo operativo aggiornato:
- i controlli finali vengono passati come comandi pronti all'utente
- il push parte solo dopo risposta utente `verde`

## Prompt Unico Di Continuazione
- Tenant test reale: `64291b96-82e5-4c7f-a5d2-4b2a10e06eaf`
- Timezone progetto: `Europe/Rome`
- Regole vive: uno step alla volta, prima verifica reale, patch minima, fail-closed, linguaggio da ristoratore
- In `N.memory.5` il day context puo promuovere solo rischi forti e della stessa giornata: niente storico vecchio spacciato per urgenza presente
- In `N.memory.6` quel rischio promosso non ribalta sempre la risposta: puo restare rinforzo oppure diventare regia del turno secondo criteri deterministici
- Nora deve continuare a diventare AI proprietaria di WePAX e del singolo ristorante, sempre piu pronta per Director 2050
