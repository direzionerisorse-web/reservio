# WEPAX / RESERVIO

## Nora Operational Master
- File canonico interno da usare come base di continuita per i prossimi step Nora
- Scopo: tenere insieme pipeline, mappa operativa, memoria di lavoro e priorita vive senza rincorrere piu documenti sparsi
- Regola di mantenimento: dopo ogni step reale chiuso aggiornare questo file e poi allineare gli altri documenti di continuita piu leggeri

## Fonti Esterne Tenute Sotto Controllo
- `C:\Users\Pc2\Desktop\WEPAX\DOSSIER MAPPA AGGIORNATO AL 10.docx`
- `C:\Users\Pc2\Desktop\WEPAX\NORA BRAIN AI PIPELINE.docx`
- `C:\Users\Pc2\Desktop\WEPAX\PIPELINE 8.docx`
- `C:\Users\Pc2\Desktop\WEPAX\PIPELINE E MAPPA AL 12.docx`
- `C:\Users\Pc2\Desktop\WEPAX\vecchie pipeline\ultime pipeline\PIPELINE UNICA DEFINITIVA V6 MASTER.docx`
- `C:\Users\Pc2\Desktop\WEPAX\WEPAX SYSTEM ARCHITECTURE BIBLE.docx`
- Sintesi stabile estratta da queste fonti:
- Nora non deve diventare un chatbot generico
- Nora deve convergere verso una direttrice operativa digitale del ristorante
- Deve ricordare il lavoro aperto e tenere il filo tra i moduli
- Deve restare `grounded`, `tenant-safe` e `deterministic-first`
- La continuita deve pesare anche nella lane finale, non solo nel ricordo passivo
- Dopo ogni step vanno sempre riallineati `Pipeline Unica`, `Mappa Operativa`, `Pipeline Nora Brain AI`, `Prompt Unico di continuazione`

## Contesto Stabile
- Tenant test reale: `64291b96-82e5-4c7f-a5d2-4b2a10e06eaf`
- Timezone progetto: `Europe/Rome`
- Branch principale: `main`
- Ultimo commit reale pushato noto: `d4064a8`

## Regole Vive
- Uno step alla volta
- Prima verificare cosa esiste davvero
- Patch minima
- Niente refactor distruttivi
- No cast bugiardi
- Fail-closed sempre
- Nessun cross-tenant leak
- Linguaggio da ristoratore, non da sviluppatore
- Ogni evoluzione Nora va pensata anche in chiave Assistant, Director, Docs, Memory e training staff
- I controlli finali vanno passati all'utente come comandi pronti da eseguire
- Il push si fa solo dopo conferma esplicita utente con esito verde
- Basta micro-step cosmetici o troppo sottili: da qui in poi priorita a step seri, anche grandi, ma con perimetro chiaro e chiusura end-to-end

## Pipeline Unica
- Stato attuale: Nora sta uscendo dalla fase di sola utility e si sta spostando verso una presenza operativa piu umana, piu continua e piu leggibile
- Blocco appena chiuso prima di questo step:
- `fd59d23` Nora: strengthen hospitality few-shot voice
- `fe28be8` Nora: refine hospitality training guidance
- `661234a` Nora: humanize fallback guidance and add continuity master
- `9ba0eed` Nora: add short continuity memory across turns
- `37fd950` Nora: restyle assistant widget 2050
- `8717a65` Nora: widen short operational continuity memory
- `dccd892` Nora: weight client continuity against docs fallback
- `e71548f` Nora: add native WePAX system context
- `ca75eff` Nora: map live WePAX domain context
- `95464ca` Nora: distinguish WePAX setup from operations
- `6d48c03` Nora: keep WePAX setup out of docs fallback
- Step locale appena chiuso:
- restyling completo Nora UI 2050
- bolla Nora stile chat reale, non piu box tecnico
- header, body e composer piu hospitality-premium
- tipografia Nora piu leggibile e meno robotica
- Step serio chiuso adesso in `N.memory.2`:
- la continuita breve client puo pesare anche se l'utente cambia schermata o modulo
- se il nuovo contesto rischia di spingere Nora verso docs o generico, il filo operativo recente resta prioritario quando il messaggio e una prosecuzione coerente
- la continuita breve client pesa ora anche nella scelta della priorita operativa, non solo nella lane finale di risposta
- la continuita breve client puo ora anche ricostruire meglio un task agenda vivo quando il follow-up e corto ma il flow attivo non basta piu
- la continuita breve client porta ora anche uno snapshot operativo strutturato del blocco aperto: step, prossima azione, vincoli vivi, domini protetti e segnale di rischio
- lo snapshot operativo strutturato entra ora anche nel shaping finale della risposta, cosi Nora parla piu dal blocco vivo e meno da un contesto generico
- lo snapshot operativo strutturato traccia ora anche il movimento del blocco aperto: se sta avanzando, tenendo il punto o si sta incartando sullo stesso passaggio
- se il blocco risulta fermo o incartato e il follow-up e corto, Nora puo ora cambiare tattica localmente: stringe sul nodo ancora aperto o sulla prossima mossa utile invece di allargare la risposta
- la manovra di sblocco ora distingue meglio setup, staff e prenotazioni
- se il follow-up corto arriva in Director ma il blocco aperto e su setup, staff o prenotazioni, Nora usa Director come regia e non cambia binario operativo
- Step architetturale serio aperto adesso:
- `N.arch.1`
- prima estrazione reale da `app/api/assistant_v7/3_groq_and_rag.ts` completata
- il blocco continuita client e stato spostato in `app/api/assistant_v7/assistant_client_operational_continuity.ts`
- estratti fuori prompt block continuita breve, prompt block snapshot operativo, recovery locale snapshot e lane bias di continuita
- `3_groq_and_rag.ts` e sceso da circa 3957 righe a circa 3563 righe mantenendo intatta la regia principale
- seconda estrazione reale completata nello stesso step
- i blocchi `buildInterlocutorMeta`, `buildRestaurantStandardsMeta` e `buildMemoryContinuityPromptBlock` sono stati spostati in `app/api/assistant_v7/assistant_groq_context_blocks.ts`
- `3_groq_and_rag.ts` e sceso ancora a circa 3451 righe
- terza estrazione reale completata nello stesso step
- il blocco di hardening prenotazioni tenant-safe e stato spostato in `app/api/assistant_v7/assistant_groq_reservation_hardening.ts`
- estratti fuori normalizzazione draft, merge patch sicuro, area normalization tenant-aware, criterio candidatura flow e shaping risposta di chiarimento prenotazione
- `3_groq_and_rag.ts` e sceso ancora a circa 2759 righe
- quarta estrazione reale completata nello stesso step
- i fallback helper di base sono stati spostati in `app/api/assistant_v7/assistant_groq_fallback_helpers.ts`
- estratti fuori `answerWithoutLLM` e `buildContextAwareAdvancedMotorFailureAnswer`
- `3_groq_and_rag.ts` e sceso ancora a circa 2548 righe
- Prossimo step operativo:
- continuare `N.arch.1` con una seconda estrazione sostanziosa fuori da `3_groq_and_rag.ts`
- candidati migliori: gestione prompt blocks memoria/contesto, bias locali di lane, oppure blocchi di logging/meta non core per l'orchestrazione
- prossimo candidato migliore adesso:
- estrarre fuori dal monolite anche helper di config/runtime leggeri o altri blocchi non-core rimasti nella testa del file
- dopo questo quarto alleggerimento si puo fermare `N.arch.1` e tornare a spingere l'intelligenza Nora su una base piu leggibile

## Mappa Operativa
- Area Nora gia rinforzata:
- few-shot hospitality con voce da direttrice operativa vera
- training staff e lettura del turno piu utili
- fallback dashboard e staff meno freddi e piu orientati all'azione
- continuita corta tra ultimo messaggio utente, risposta Nora e modulo aperto
- UI Nora 2050 piu leggibile, piu calda e piu conversazionale
- WePAX nativo piu esplicito dentro il prompt Nora
- mappa del dominio vivo WePAX ora piu leggibile tra `system_setup`, `front_of_house`, `operations`, `haccp`, `events`, `docs`, `director`, `analytics`
- setup del locale trattato meglio come pezzo del sistema WePAX e non come docs generici
- agenda e task state setup riallineati sul topic `setup` invece di restare confusi dentro `operations`
- Gap adesso piu importante:
- memoria conversazionale piu ampia e priorita persistenti oltre il filo breve
- Gap architetturale diventato urgente:
- `app/api/assistant_v7/3_groq_and_rag.ts` e troppo pesante e va alleggerito con estrazioni mirate, senza rompere la regia Nora
- Primo alleggerimento reale gia fatto, ma il file resta ancora sopra 3500 righe: serve continuare senza fermarsi a un solo taglio
- Gap subito dopo:
- tuning fine del nuovo look 2050 Nora dopo prova reale su widget

## Pipeline Nora Brain AI
- Obiettivo di identita:
- passare da assistente operativo migliorato a direttrice operativa digitale del ristorante
- Capacita chiave da spingere adesso:
- ricordare il lavoro aperto
- tenere il filo tra moduli
- leggere carico reale e pressione operativa
- spiegare il rischio in modo comprensibile
- proporre manovre sensate senza inventare
- Fase corrente:
- `N.memory.2` Memoria operativa piu larga con priorita, intent e filo aperto tra moduli
- Fase successiva consigliata:
- Nora deve ricordare meglio:
- priorita appena aperta
- intento operativo in corso
- schermata o modulo gia coinvolto
- ultimo micro-obiettivo dichiarato dall'utente
- Nora deve capire sempre meglio anche cosa e WePAX come sistema del locale:
- setup del prodotto
- dominio operativo vivo
- collegamenti tra moduli
- priorita strutturale verso Director 2050
- Fase dopo ancora:
- `N.ui.2050.2` Ritocchi visuali reali dopo prova sul widget e su casi vivi

## Step Nora Aperto Ora
- Nome blocco: `N.memory.2`
- Obiettivo: fare in modo che Nora non perda il filo operativo dopo uno o due scambi e non riparta ogni volta da zero
- Bersagli:
- priorita operativa corrente
- intento dell'utente
- continuita tra modulo aperto e richiesta successiva
- recupero corto ma utile di ultimo obiettivo e ultimo consiglio dato
- Criterio di riuscita:
- Nora evita di fare domande gia risolte un messaggio prima
- Nora riprende meglio il lavoro aperto
- Nora sembra piu presente e meno stateless
- Passo tecnico appena entrato:
- verificare dove vive oggi il thread state breve
- estendere senza allargare il runtime in modo distruttivo
- tenere separati memoria breve, few-shot, sapere operativo e fallback
- Implementazione locale in corso su questo step:
- il widget salva ora anche intento corrente, priorita aperta, micro-obiettivo e ultima direzione Nora
- il server legge questi segnali solo se freschi e li usa come continuita breve fail-closed
- il brain riceve un blocco corto di continuita operativa client senza trasformarlo in memoria pesante
- la continuita client puo anche spostare Nora fuori da docs/generico quando il filo operativo vivo basta gia
- la continuita client ora puo difendere meglio anche i follow-up cross-modulo, cosi pathname e schermata nuova non schiacciano subito il lavoro aperto
- la continuita client ora puo anche ripristinare una priorita operativa piu coerente quando la nuova schermata rischia di far leggere male il messaggio breve successivo
- task agenda ora puo riagganciarsi anche da segnali recenti client per setup, staff planning, prenotazioni operative e tavoli quando il messaggio nuovo e una prosecuzione breve coerente
- il brain riceve ora anche uno stato operativo strutturato client e lo puo usare per restare sul blocco giusto con piu precisione, non solo con un riassunto testuale
- il layer finale di risposta puo ora usare meglio step, prossima azione e rischio del blocco aperto per dare indicazioni piu aderenti tra setup, staff, prenotazioni e operations
- Nora puo ora riconoscere meglio quando un blocco non si sblocca da piu passaggi e rispondere in modo piu diretto sul collo di bottiglia, invece di allargare la risposta
- quando questo stallo resta vivo e il messaggio nuovo e solo un follow-up breve, Nora puo ora forzare una manovra di recupero locale sul punto pendente o sulla prossima azione utile
- Nora riceve ora un contesto WePAX piu proprietario:
- ecosistema nativo WePAX
- dominio vivo del momento
- mappa operativa del dominio
- separazione piu netta tra setup WePAX e operativita del turno
- agenda e task state setup ora parlano con topic `setup` coerente end-to-end

## Prompt Unico Di Continuazione
- Nora deve sembrare sempre meno un bot e sempre piu una presenza operativa affidabile
- Quando mancano fonti forti, non deve gelarsi: deve restare utile, contestuale e guidare bene il prossimo passo
- La UI di Nora deve tenere il verde ristoratore e dare a Nora una grammatica visiva da chat umana elegante
- Il prossimo step tecnico da eseguire e memoria/continuita piu ampia, non un altro refactor UI grosso
- In `N.memory.2` la memoria breve deve restare corta, fail-closed e separata da sapere stabile, docs, few-shot e normativa
- Nora deve continuare a diventare AI proprietaria di WePAX e del singolo ristorante: system-aware, restaurant-aware, Director-ready
- Dopo il push si passa a ritocchi mirati del look 2050 solo se emergono da uso reale
