# WEPAX / RESERVIO

## Nora Operational Master
- File canonico interno da usare come base di continuita per i prossimi step Nora
- Mappa runtime attuale: `docs/nora-runtime-map.md`
- Scopo: tenere insieme pipeline, mappa operativa, memoria di lavoro e priorita vive senza rincorrere piu documenti sparsi
- Regola di mantenimento: dopo ogni step reale chiuso aggiornare questo file e poi allineare gli altri documenti di continuita piu leggeri

## Fonti Esterne Tenute Sotto Controllo
- `C:\Users\Pc2\Desktop\WEPAX\DOSSIER MAPPA AGGIORNATO AL 10.docx`
- `C:\Users\Pc2\Desktop\WEPAX\NORA BRAIN AI PIPELINE.docx`
- `C:\Users\Pc2\Desktop\WEPAX\PIPELINE 8.docx`
- `C:\Users\Pc2\Desktop\WEPAX\PIPELINE E MAPPA AL 12.docx`
- `C:\Users\Pc2\Desktop\WEPAX\vecchie pipeline\ultime pipeline\PIPELINE UNICA DEFINITIVA V6 MASTER.docx`
- `C:\Users\Pc2\Desktop\WEPAX\WEPAX SYSTEM ARCHITECTURE BIBLE.docx`
- `C:\Users\Pc2\Downloads\WEPAX_Quadro_Strategico_Unico_V3_2026-04-21.docx`
- Sintesi stabile estratta da queste fonti:
- Nora non deve diventare un chatbot generico
- Nora deve convergere verso una direttrice operativa digitale del ristorante
- Nora e l'AI nativa proprietaria di WePAX e del singolo ristorante: non una chat aggiunta al gestionale, ma intelligenza operativa integrata nei moduli, nelle pagine, nei dati e nelle azioni
- Director e il direttore digitale del sistema: governa priorita, rischi, audit, autonomia, spiegazioni e traiettoria operativa
- WePAX deve avere postura enterprise futura, non gestionale anni 2020: UI pulita, azioni immediate, moduli collegati, autonomia configurabile, tenant-first e conoscenza verticale della ristorazione
- Il guardrail non e freno di prodotto: serve a proteggere dati, cliente, prezzo, allergeni, disponibilita, messaggi, pubblicazioni e azioni esterne; sulle azioni interne sicure Nora deve ridurre passaggi e agire davvero
- Deve ricordare il lavoro aperto e tenere il filo tra i moduli
- Deve restare `grounded`, `tenant-safe` e `deterministic-first`
- La continuita deve pesare anche nella lane finale, non solo nel ricordo passivo
- Dopo ogni step vanno sempre riallineati `Pipeline Unica`, `Mappa Operativa`, `Pipeline Nora Brain AI`, `Prompt Unico di continuazione`
- Quadro strategico globale 2026-04-21:
- WePAX non e un semplice gestionale: e il sistema operativo del ristorante
- Enterprise 2030 e la traiettoria di stabilita, sicurezza, multi-tenant rigoroso, moduli operativi reali, Assistant contestuale, Docs vive e base Director-ready
- Director 2050 e traiettoria distinta: memoria operativa, previsione, suggerimenti intelligenti, explainability, action queue e automazioni controllate
- Nora Brain AI e il ramo che trasforma l'assistente in direttrice operativa digitale, ma non sostituisce la roadmap globale: la interpreta, la guida e la serve
- Nora deve crescere come AI verticale ristorativa: sala, cucina, accoglienza, bon ton, mise en place, servizio, menu, food cost, riordini, staff, eventi, clienti, procedure tenant e fonti governate quando la materia e regolata
- Priorita conoscenza Nora: dato reale WePAX del tenant, procedura/memoria del ristorante, fonte governata, sapere ristorativo generale, poi domanda mirata per il dato mancante
- Regola pratica futura: leggere sempre insieme master globale WePAX, master Nora e passo alto attuale; se si legge solo Nora si migliora il brain ma si rischia di perdere Front of House, Director, AI Docs, backlog globale e sospesi storici

## Contesto Stabile
- Tenant test reale: `64291b96-82e5-4c7f-a5d2-4b2a10e06eaf`
- Timezone progetto: `Europe/Rome`
- Branch principale: `main`
- Ultimo commit Nora pushato noto: `860473a`
- Ultimo commit main noto al momento del passaggio: `0eaa3e8`
- Ultimo commit reale noto: `0eaa3e8 feat(mobile): focus event and customer details`
- Ultimo commit PWA foundation noto: `04429f5 feat(mobile): add installable pwa foundation`
- Ultimo commit mobile noto: `037b1d3 feat(mobile): add nora install instructions`
- Step corrente: `N.events.admin.connected-event-menu-flow.1`

## Regole Vive
- Uno step alla volta
- Prima verificare cosa esiste davvero
- Patch minima
- Niente refactor distruttivi
- No cast bugiardi
- Fail-closed sempre
- Nessun cross-tenant leak
- Linguaggio da ristoratore, non da sviluppatore
- Quando parla al proprietario, Nora deve usare punteggiatura leggibile, frasi naturali e a capo nei riepiloghi operativi; niente muri di testo quando sta proponendo tracce, criticita o prossime mosse
- Nei turni staff Nora deve rispettare figure e gerarchie reali del locale: un commis, runner, barman o pass non va promosso a responsabile sala; se manca una figura adatta, il ruolo resta scoperto e va dichiarato
- La parola interna `roster` non deve comparire nelle risposte al proprietario: usare personale, squadra, nomi del locale o turni
- La dicitura `blocco unico` non va esposta al proprietario: nei turni usare fascia serale, fascia principale, parte principale del servizio o giorno specifico
- Quando il planner turni ha strumenti Nora disponibili, Nora non deve dire che non puo compilare: deve preparare la proposta nel planner con nomi, reparti, aree e figure reali, lasciando da confermare solo le righe dubbie
- Nora deve dire la verita: basarsi su dati reali del sistema, dati reali del ristorante, memoria tenant, procedure tenant o fonti realmente presenti/governate; quando manca una base reale non inventa e indica il percorso concreto per recuperarla
- Ogni evoluzione Nora va pensata anche in chiave Assistant, Director, Docs, Memory e training staff
- I controlli finali vanno passati all'utente come comandi pronti da eseguire
- Il push si fa solo dopo conferma esplicita utente con esito verde
- Basta micro-step cosmetici o troppo sottili: da qui in poi priorita a step seri, anche grandi, ma con perimetro chiaro e chiusura end-to-end
- Regola File Intelligence: non upload passivo. Lettura, comprensione, proposta, conferma, azione, allegato tracciato
- Non tutto cio che contiene menu deve finire nei menu eventi: un menu a la carte, carta vini, cocktail, aperitivi, buffet, caffetteria o listino del locale deve andare verso il futuro modulo Menu del Locale, non essere forzato in `restaurant_event_menus`
- Niente `Vai a Eventi` automatico quando il messaggio Nora riguarda import file

## Aggiornamento 2026-06-07 - Mobile / Giornata Operativa Unificata

- Stato: chiuso localmente, da controllare.
- Step chiuso localmente: `N.mobile.day.unified-ops.1`.

Risultato:

- Aggiunta superficie mobile-ready `/admin/mobile/day`.
- Aggiunta API admin mobile `/api/admin/mobile/day`, tenant-safe: il client passa solo la data, il ristorante viene risolto server-side.
- La vista `Giornata` legge insieme prenotazioni ed eventi/feste della data scelta.
- Il quadro mostra totale persone, prenotazioni, feste, cose da sistemare, riepilogo per aree, riepilogo per orari e agenda unica ordinata.
- Ogni riga rimanda alla superficie mobile corretta: `Oggi` per prenotazioni, `Eventi` per richieste/feste.
- Nora Mobile aggiunge l'azione `Giornata` e puo aprire `/admin/mobile/day` come target mobile sicuro, conservando solo `date` validata.
- Mobile Hub e drawer condiviso includono `Giornata`.
- Nessuna scrittura, nessun `restaurant_id` client-side, nessuna creazione prenotazione/evento, nessuna conferma preventivo e nessun invio messaggi.

Regola:

- Quando il ristoratore deve piazzare feste e prenotazioni per oggi/domani/data, il telefono deve partire da `Giornata`: una lettura unica per area e orario. I moduli separati restano per il dettaglio e per le azioni governate.

## Aggiornamento 2026-06-07 - Nora Mobile / Bozza Evento Con Opzioni Reali

- Stato: chiuso localmente, da controllare.
- Step chiuso localmente: `N.mobile.nora.event-draft-real-options.1`.

Risultato:

- Aggiunta API admin mobile `/api/admin/mobile/event-draft`, tenant-safe e fail-closed.
- Il client passa solo `date`; `restaurant_id` viene risolto server-side dal contesto mobile admin.
- La bozza `Nuovo evento` dentro Nora Mobile carica aree reali da `restaurant_areas`.
- Gli orari non sono input libero: arrivano dagli slot/fasce del ristorante e mostrano disponibilita, prenotati e capienza.
- La disponibilita evento mobile considera prenotazioni confermate e richieste evento gia presenti nella stessa data.
- La bozza carica menu reali attivi da `restaurant_event_menus`.
- Il riepilogo e il prompt verso Nora includono area, menu, prezzi e prime portate quando disponibili.
- `Apri Eventi` conserva la data scelta verso `/admin/mobile/events?date=...`.
- Nessuna creazione evento, preventivo, cliente o messaggio; nessun salvataggio automatico.

Regola:

- Nora Mobile puo raccogliere una richiesta evento con dati reali del ristorante, ma finche manca un writer mobile confermato deve restare bozza locale e preparazione della prossima mossa. Non deve chiamare questa azione "evento creato" o "preventivo salvato".

## Aggiornamento 2026-06-15 - Nora / Continuita Conversazionale Mobile

- Stato: chiuso localmente, da controllare.
- Step chiuso localmente: `N.nora.mobile-thread-continuity.1`.

Risultato:

- Il contesto `mobile_nora` ora e riconosciuto dal runtime assistant invece di essere degradato a `unknown`.
- Nora Mobile mantiene un `sessionId` stabile per la sessione browser/PWA.
- Nora Mobile invia a `/api/assistant_v7` `clientThreadState`, come gia fa il widget desktop.
- Lo stato inviato contiene ultimo messaggio utente, prima riga utile della risposta Nora, intento corrente, priorita, prossima mossa e snapshot operativo quando presente.
- Il backend puo quindi usare la continuita gia esistente in `4_operations.ts`, `assistant_conversation_continuity.ts`, `assistant_local_operational_memory.ts` e task state anche da telefono.
- Reset e pulizia conversazione azzerano anche lo stato thread mobile.
- Nessun DB/schema, nessun provider nuovo, nessun salvataggio operativo e nessuna action sensibile aggiunta.

Regola:

- La memoria di Nora non deve dipendere solo dallo stato volatile server-side. Le superfici chat devono passare un filo conversazionale breve e tenant-safe, cosi una richiesta corta come "ok", "fallo", "piu semplice", "versione cliente" o "continua" resta agganciata al lavoro appena aperto.

## Aggiornamento 2026-06-15 - Nora / Memoria Turni Recenti Server

- Stato: chiuso localmente, da controllare.
- Step chiuso localmente: `N.nora.server-recent-turn-memory.1`.

Risultato:

- Aggiunto helper server `assistant_nora_conversation_turn_memory.ts`.
- Nora salva in `ops_memory_items` solo turni recenti con segnali operativi utili, usando il nuovo kind `nora_recent_conversation_turn`.
- Il salvataggio e tenant-safe: `restaurant_id` e obbligatorio server-side, `session_id` resta solo evidenza del filo, nessun dato cliente viene usato per azioni esterne.
- Ogni turno crea prima un job in `ops_memory_jobs`, poi un item deduplicato per ristorante, sessione, dominio, ora e messaggio.
- Il reader memoria include `nora_recent_conversation_turn` nella continuita operativa e lo pesa nel ranking recall per dominio.
- La memoria turno serve a riprendere il filo dopo refresh, PWA riaperta o restart server; non e una regola stabile del locale e Nora non deve dire al ristoratore che l'ha salvata.
- Aggiunta migration `20260615120000_ops_memory_nora_recent_turn_kind.sql` per estendere il constraint dei kind memoria.

Regola:

- Nora puo usare i turni recenti come memoria breve persistente, ma deve considerarli tracce di lavoro aperto, non verita definitive. Se il messaggio corrente cambia davvero dominio, vince il messaggio corrente; se e breve o di conferma, il filo recente aiuta a non ricominciare da capo.

## Aggiornamento 2026-06-15 - Nora / Memoria Turni Deterministici

- Stato: chiuso localmente, da controllare.
- Step chiuso localmente: `N.nora.deterministic-turn-memory.1`.

Risultato:

- I principali rami deterministici di `assistant_v7` che rispondono prima del modello alimentano ora la stessa memoria breve dei turni recenti.
- Copertura: mappa capacita Nora, comandi diretti, agenda task, follow-up staff, chiarimenti/recovery, stato oggi, controlli prenotazione, follow-up prenotazione, risposte operative dirette, lavoro/staff, verifica web esplicita, continuazione task state, snapshot recovery, cheap reply, fallback operativo, aree e provider mancante.
- La scrittura resta tenant-safe e soft-fail: `restaurant_id` obbligatorio, nessuna action sensibile, nessun salvataggio operativo verso clienti/prenotazioni/eventi, nessuna nuova migration.
- Il meta di risposta registra solo audit tecnico del tentativo di memoria; Nora non deve dire al ristoratore che ha salvato una regola.

Regola:

- Anche quando Nora risponde da un ramo veloce senza LLM, deve lasciare una traccia breve coerente del turno se ci sono segnali operativi utili. Questo evita che conferme brevi, correzioni o richieste come "continua" ripartano da zero.

## Aggiornamento 2026-06-15 - Nora / Regression Continuita Turni Brevi

- Stato: chiuso localmente, da controllare.
- Step chiuso localmente: `N.nora.short-turn-continuity-regression.1`.

Risultato:

- `assistant_conversation_continuity.ts` riconosce ora `continua` e `ok continua` come conferme brevi, solo quando esiste un tema operativo vivo.
- `assistant_conversation_continuity_probe.ts` passa a `N.continuity.rehearsal.2`.
- La probe aggiunge casi su recent turn/snapshot: conferma breve, correzione, versione cliente e cambio dominio esplicito.
- Il cambio dominio netto, per esempio `apri tavoli`, resta libero di interrompere il tema precedente anche se esiste memoria recente evento/preventivo.
- Verifica funzionale locale: probe `N.continuity.rehearsal.2` con verdict `pass`, 15 casi passati, 0 warning.
- Nessun DB/schema, provider, UI, writer, salvataggio operativo o action sensibile.

Regola:

- La memoria recente deve aiutare Nora su frasi corte come `continua`, `ok continua`, correzioni e trasformazioni della risposta; non deve pero diventare un blocco quando il ristoratore chiede chiaramente una nuova pagina o un nuovo dominio.

## Aggiornamento 2026-06-03 - Sala Live Mobile / Deep Link Operativi

- Stato: chiuso e pushato.
- Step chiuso: `N.mobile.live.deep-links.1`.
- Commit finale reale: `a62b739 feat(mobile): deep link live priorities`.

Risultato:

- La navigazione mobile con drawer e stata chiusa e pushata.
- Sala live mobile mantiene la lista priorita, ma quando conosce il target reale apre direttamente il dettaglio corretto in `Tavoli` o `Oggi`.
- Le priorita su tavoli bloccati, tavoli occupati a lungo e note collegate aprono `/admin/mobile/tables?table=...`.
- Le priorita su prenotazioni senza tavolo o conferme mancanti aprono `/admin/mobile/today?reservation=...`.
- `Tavoli` e `Oggi` leggono solo l'id di focus dalla query e aprono il pannello se l'elemento esiste nella lista tenant-scoped gia caricata.
- Nessuna scrittura, nessun `restaurant_id` dal client, nessun collegamento automatico e nessuna azione sensibile introdotta.

Regola:

- I link mobile possono portare il ristoratore al dettaglio giusto, ma non devono trasformarsi in azioni implicite. Se il target non e presente nei dati del tenant attivo, la pagina resta fail-closed e non apre nulla.

## Aggiornamento 2026-06-03 - Servizio Mobile / Issue Operative Cliccabili

- Stato: chiuso e pushato.
- Step chiuso: `N.mobile.service.issue-links.1`.
- Commit finale reale: `4ef88c8 feat(mobile): add service issue links`.

Risultato:

- `Servizio` mobile trasforma le cose da controllare in issue operative tipizzate lato API.
- Ogni issue espone label, destinazione, azione e tono, senza passare `restaurant_id` dal client.
- Le issue su prenotazioni aprono `Oggi`, quelle sui tavoli aprono `Tavoli`, quelle HACCP aprono `HACCP` con data e filtro quando disponibile.
- La pagina resta read-only: non crea shift, non salva apertura, non salva chiusura, non scrive memoria e non modifica prenotazioni, tavoli o HACCP.
- Nora riceve ancora solo un riepilogo prudente delle issue, non un comando di salvataggio.

Regola:

- Le issue operative mobile possono guidare alla superficie corretta, ma la scrittura resta nei flussi completi o in futuri tool reali confermati.

## Aggiornamento 2026-06-03 - Nora Mobile / Navigazione Query-Safe

- Stato: chiuso e pushato.
- Step chiuso: `N.mobile.nora.safe-query-navigation.1`.
- Commit finale reale: `f5245fd feat(mobile): preserve safe nora navigation query`.

Risultato:

- Nora Mobile continua a bloccare route desktop dense e URL non interni.
- La whitelist mobile ora conserva solo query sicure sulle superfici mobile-ready:
  `reservation` per Oggi, `table` per Tavoli, `date/filter` per HACCP e `date` per Servizio.
- Le query vengono validate e ricostruite, non inoltrate alla cieca.
- I mapping desktop governati verso mobile conservano la data quando serve, per esempio HACCP e start/end servizio.
- `Servizio` mobile legge `?date=` in modo prudente, come gia fa HACCP per data/filtro.

Regola:

- Nora Mobile puo aprire una superficie mobile-ready con focus operativo, ma non deve aprire URL arbitrari, route desktop dense o query non previste.

## Aggiornamento 2026-06-03 - Mobile / Focus Eventi E Clienti

- Stato: chiuso e pushato.
- Step chiuso: `N.mobile.focus.events-customers.1`.
- Commit finale reale: `0eaa3e8 feat(mobile): focus event and customer details`.

Risultato:

- `Eventi` mobile legge `?inquiry=...` e apre il dettaglio della richiesta se presente nella lista tenant-scoped.
- `Clienti` mobile legge `?customer=...` e apre il dettaglio cliente se presente nella lista tenant-scoped.
- Nora Mobile conserva questi focus solo come query validate su superfici mobile-ready.
- I target desktop noti verso clienti/eventi vengono rimappati verso mobile con focus quando contengono un id sicuro.
- Nessuna scrittura, invio, creazione evento, modifica cliente o preventivo automatico.

Regola:

- I focus mobile servono ad arrivare prima al dettaglio giusto; se il record non e presente nei dati del ristorante attivo, non si apre nulla.

## Aggiornamento 2026-06-04 - Nora Mobile / Quadro Comandi Operativo

- Stato: chiuso e pushato.
- Step chiuso: `N.mobile.nora.command-surface-polish.1`.
- Commit finale reale: `a0cbd55 feat(mobile): add nora command surface`.

Risultato:

- Nora Mobile aggiunge un quadro `Comandi rapidi` con azioni operative da telefono.
- Le azioni con superficie mobile reale aprono direttamente Oggi, Tavoli, Sala live, Servizio, Eventi e Clienti.
- `Accoglienza check-in` apre Oggi, dove il check-in usa il flusso reale confermato gia esistente.
- `Nuova prenotazione` e `Nuovo evento` restano flussi guidati dentro Nora: raccolgono dati e preparano la prossima mossa, ma non salvano nulla senza tool reale e conferma.
- I vecchi chip rapidi restano ridotti a richieste conversazionali generiche, per evitare duplicazioni con il quadro comandi.

Regola:

- Un comando rapido mobile puo aprire una superficie reale o guidare una raccolta dati; non deve fingere salvataggi, creazioni o invii se non esiste un tool reale confermato.

## Aggiornamento 2026-06-04 - Nora Mobile / Bozza Prenotazione Guidata

- Stato: chiuso e pushato.
- Step chiuso: `N.mobile.nora.reservation-draft.1`.
- Commit finale reale: `2f790bb feat(mobile): add nora reservation draft`.

Risultato:

- `Nuova prenotazione` in Nora Mobile apre una bozza guidata dentro la shell, invece di inviare subito un prompt generico.
- La bozza raccoglie nome cliente, telefono, data, ora, coperti, preferenza tavolo/area e note.
- La UI mostra riepilogo e dati mancanti prima di passare la traccia a Nora.
- `Prepara con Nora` invia a Nora solo una richiesta di prossima mossa: controllo disponibilita, dati mancanti e prudenza operativa.
- L'invio della bozza forza `autoCreateReservations=false`, cosi il runtime non puo trasformare questa raccolta in creazione automatica.
- `Apri Oggi` porta alla superficie mobile prenotazioni per controllare il quadro reale.
- La bozza resta locale nel browser: nessuna API nuova, nessun `restaurant_id` client-side, nessuna creazione prenotazione, nessun cliente creato e nessun messaggio inviato.

Regola:

- La raccolta mobile puo preparare meglio il lavoro, ma il salvataggio di una nuova prenotazione richiede un tool reale governato e conferma esplicita. Finche quel tool mobile non esiste, Nora deve dire cosa manca e dove controllare, non dichiarare prenotazioni create.

## Aggiornamento 2026-06-04 - Nora Mobile / Bozza Evento Guidata

- Stato: chiuso e pushato.
- Step chiuso: `N.mobile.nora.event-draft.1`.
- Commit finale reale: `da8d062 feat(mobile): add nora event draft`.

Risultato:

- `Nuovo evento` in Nora Mobile apre una bozza guidata dentro la shell, invece di inviare subito un prompt generico.
- La bozza raccoglie cliente, contatto, data, ora, persone, tipo evento, budget se noto e note.
- La UI mostra riepilogo e dati mancanti prima di passare la traccia a Nora.
- `Prepara con Nora` invia a Nora solo una richiesta di prossima mossa: controllo disponibilita, dati mancanti e prudenza su evento/preventivo.
- `Apri Eventi` porta alla superficie mobile richieste evento per controllare il quadro reale.
- La bozza resta locale nel browser: nessuna API nuova, nessun `restaurant_id` client-side, nessun evento creato, nessun preventivo creato e nessun messaggio inviato.

Regola:

- La raccolta evento mobile puo preparare il lavoro commerciale, ma non crea richieste, eventi, preventivi o invii. Il salvataggio futuro richiede tool mobile tenant-safe, conferma esplicita e audit.

## Aggiornamento 2026-06-04 - Nora Mobile / Command Center Senza Duplicazioni

- Stato: chiuso e pushato.
- Step chiuso: `N.mobile.nora.command-center-dedupe.1`.
- Commit finale reale: `5fa71b5 feat(mobile): focus nora command center`.

Risultato:

- Il Mobile Hub non mostra piu anche la navigazione mobile condivisa e la ricerca finta: resta ingresso pulito con Nora in evidenza e aree mobile.
- Nora Mobile non ripete piu le stesse card dei moduli dentro `Comandi rapidi`.
- Il blocco centrale diventa `Azioni Nora`: nuova prenotazione, nuovo evento, segna arrivo, priorita adesso, segnale tavolo, briefing servizio, messaggio cliente e nota servizio.
- Le azioni non sono link duplicati: sono partenze operative per Nora, con salvataggi e invii ancora governati da tool reali, conferme e fail-closed.
- Gli accessi ai moduli restano nella navigazione mobile condivisa/drawer.

Regola:

- Hub, nav e Nora devono avere ruoli diversi: Hub = ingresso, nav = spostamento, Nora = lavoro operativo. Evitare liste duplicate di moduli dentro Nora se non aggiungono una mossa reale.

## Aggiornamento 2026-06-04 - Nora Mobile / Prenotazione Guidata Con Opzioni Reali

- Stato: chiuso localmente, da controllare.
- Step chiuso localmente: `N.mobile.nora.reservation-real-options.1`.

Risultato:

- La bozza `Nuova prenotazione` in Nora Mobile non usa piu orario e area come campi liberi.
- Aggiunta API admin mobile `/api/admin/mobile/reservation-draft`, tenant-safe: il client passa solo la data, il ristorante viene risolto server-side.
- La API legge `restaurant_areas`, `restaurant_settings`, `time_slots` e prenotazioni confermate del giorno per il ristorante attivo.
- Gli orari mobile sono select con disponibilita, prenotati/capienza e stato, coerenti con la logica desktop di slot e overbooking tolerance.
- Le aree mobile sono select popolate dalle aree reali del ristorante.
- Se mancano slot configurati per il giorno, la API usa le fasce pranzo/cena di `restaurant_settings` e mostra avviso prudente.
- La bozza resta non salvata: nessuna creazione prenotazione, nessun cliente creato, nessun messaggio inviato.

Regola:

- Le funzioni guidate mobile non devono essere campi finti. Quando una scelta esiste gia nel desktop come dato governato del ristorante, la versione mobile deve usare lo stesso dato reale, server-side e tenant-safe.

## Aggiornamento 2026-06-04 - Eventi Admin / Menu Reali E Totale Ospiti

- Stato: chiuso localmente, da controllare.
- Step chiuso: `N.events.admin.real-menu-guest-total.1`.

Risultato:

- Il salvataggio `Nuovo preventivo` non scrive piu `guests_total` su `event_inquiries`.
- `guests_total` resta colonna generata dal database da `adults + children`, coerente con la migration eventi.
- Il salvataggio admin valorizza `dedupe_key` con chiave tecnica `admin:<uuid>`, obbligatoria nello schema `event_inquiries`.
- Se il ristoratore compila solo `Persone totali`, il sistema tratta quel numero come adulti per la richiesta e per il calcolo indicativo del menu, evitando totale zero.
- La route `/api/events/manage` risolve il ristorante attivo server-side e non accetta piu `restaurant_id` dal body per la creazione richiesta evento.
- Il select `Menu preimpostato` in `/admin/events/new` carica i menu reali salvati in `restaurant_event_menus` tramite la API admin menu eventi.
- Aggiunta route `/api/events/options`: il campo `Ora` del nuovo preventivo carica slot reali del ristorante per la data scelta, con disponibilita, prenotati/capienza e stato.
- L'ora evento non e piu input libero con minuti arbitrari; se mancano slot configurati per il giorno, usa le fasce pranzo/cena del ristorante con passo governato.
- Se non esistono menu evento salvati o la libreria non e leggibile, il form lo mostra chiaramente invece di fingere basi pronte.

Regola:

- Gli eventi devono collegarsi alla libreria reale dei menu evento salvati e agli orari reali del ristorante. I totali ospiti generati dal database non vanno scritti dal client o dalle route: si scrivono adulti e bambini, poi il database calcola `guests_total`. Le colonne obbligatorie di idempotenza/dedupe vanno sempre valorizzate server-side.

## Aggiornamento 2026-06-04 - Eventi Admin / Flusso Menu Collegato

- Stato: chiuso localmente, da verificare e pushare.
- Step corrente: `N.events.admin.connected-event-menu-flow.1`.

Risultato:

- Il nuovo preventivo admin non lascia piu il menu scelto solo dentro il testo della richiesta.
- `/admin/events/new` invia a `/api/events/manage` l'istantanea strutturata del menu scelto dalla libreria `restaurant_event_menus`: id template, nome, target, prezzi, note, portate e totale indicativo.
- `/api/events/manage` continua a risolvere `restaurant_id` lato server e salva l'istantanea in `event_inquiries.meta`.
- Se nel preventivo c'e un menu, la route crea anche il menu operativo collegato in `event_menus` con stesso `restaurant_id` e `inquiry_id`.
- La scheda evento usa prima `event_menus`; se manca, legge il fallback `meta.event_menu` come "Menu da preventivo", cosi la richiesta non risulta scollegata.
- Agenda Eventi e Eventi Mobile espongono nome menu e preventivo indicativo dove disponibili.
- La conferma di una richiesta deve rendere recuperabile l'ordine di servizio anche dopo reload della scheda; la GET della scheda non deve azzerare `service_order_id`.
- Se la conferma non riesce a collegare l'ordine di servizio, la API deve restituire errore operativo invece di mostrare tutto come pronto.
- La PATCH stato richiesta evento risolve il `restaurant_id` dalla richiesta lato server; un eventuale `restaurant_id` client e solo controllo di coerenza e non fonte di verita.
- L'hub Eventi deve presentare un percorso unico: nuovo preventivo/richiesta, completamento dati, conferma, scheda evento, ordine di servizio. Niente ingressi ambigui tipo scheda separata che non chiariscono cosa viene salvato.
- Eventi Mobile e Oggi Mobile devono permettere lettura semplice di oggi/domani/data specifica.
- Eventi Mobile filtra server-side le richieste del giorno e mostra aree/orari/persone, con link alle prenotazioni dello stesso giorno.
- Oggi Mobile usa davvero `?date=...`, mostra aree/orari/coperti e collega agli eventi/feste dello stesso giorno.

Regola:

- La libreria menu del ristorante (`restaurant_event_menus`), la richiesta evento (`event_inquiries`) e il menu della singola scheda (`event_menus`) devono restare collegati. Un menu scelto nel preventivo non deve sparire in una nota testuale.
- Eventi non deve sembrare un insieme di moduli ministeriali: ogni ingresso deve dire se registra una richiesta/preventivo, lavora una scheda esistente, gestisce la libreria menu o apre un ordine di servizio.

## Blocco Nora Canon Foundation / Brain Runtime Wiring

- Stato: chiuso e pushato.
- Data chiusura: 2026-05-30.
- Commit finale reale: `63a33f6 feat(nora): wire canon foundation through right hemisphere runtime`.

Step chiuso:

- `N.nora.canon.foundation.runtime.wire.1`

Risultato operativo:

- Nora ha ora una catena runtime piu ordinata:
  `canon -> identity -> registry -> arbitrator -> reasoning core -> right hemisphere runtime -> groq pipeline`.
- `docs/nora.canon.md` resta il patto madre e non viene caricato intero nel prompt.
- `assistant_nora_identity.ts` distilla l'identita stabile di Nora.
- `assistant_nora_prompt_layer_registry.ts` decide quali layer sono attivi.
- `assistant_nora_request_arbitrator.ts` assegna tipo richiesta, dominio vincente e continuita del flow.
- `assistant_nora_reasoning_core.ts` coordina la prossima mossa operativa.
- `assistant_right_hemisphere_runtime.ts` e il punto corretto di aggancio dei blocchi Nora Brain.
- `3_groq_and_rag.ts` passa solo segnali reali e compatti al right hemisphere runtime.
- Typecheck passato con `npm run typecheck`.

File consolidati:

- `docs/nora.canon.md`
- `app/api/assistant_v7/assistant_nora_identity.ts`
- `app/api/assistant_v7/assistant_nora_prompt_layer_registry.ts`
- `app/api/assistant_v7/assistant_nora_request_arbitrator.ts`
- `app/api/assistant_v7/assistant_nora_reasoning_core.ts`
- `app/api/assistant_v7/assistant_right_hemisphere_runtime.ts`
- `app/api/assistant_v7/3_groq_and_rag.ts`

Regola futura:

- Non aggiungere nuovi blocchi lunghi direttamente in `3_groq_and_rag.ts`.
- I blocchi Nora Brain vanno composti in `assistant_right_hemisphere_runtime.ts`.
- `3_groq_and_rag.ts` deve restare orchestratore, passare segnali reali e ricevere payload compatti.
- Se i meta devono essere letti dal `ReturnType`, dichiarare le chiavi esplicitamente nel return object e non solo tramite spread da `Record<string, string>`.

## Blocco Nora Training Foundation / Eval Suite

- Stato: chiuso e pushato.
- Data chiusura: 2026-06-01.
- Commit finale reale: `d58ff01 docs(nora): add training eval foundation`.

Step chiuso:

- `N.nora.training-and-canon-sync.1`

Risultato operativo:

- Creata la cartella `docs/nora-training`.
- Aggiunti `README.md`, `nora-style-dataset-v0.jsonl`, `nora-eval-cases-v0.jsonl` e `nora-tool-result-examples-v0.jsonl`.
- Il materiale serve solo come fondazione documentale per stile, valutazione e futuri esempi con risultato tool.
- Non abilita fine-tuning, non modifica il runtime, non chiama provider e non diventa fonte di verita operativa.
- Gli esempi style restano prudenti: niente dati inventati, niente salvataggi finti, niente invii finti, una sola domanda bloccante quando manca un dato.
- Gli esempi tool result distinguono il caso in cui Nora puo dichiarare un'azione fatta solo dopo un risultato esplicito del sistema.

Regola futura:

- Prima di valutare un fine-tuning servono almeno 100 esempi style puliti, 50 eval case separati, tool result examples distinti e confronto con il runtime attuale.
- Un eventuale fine-tuning potra essere solo `Nora Style Fine-Tune`, non `Nora Brain Fine-Tune`.
- Il brain resta nel runtime WePAX: dati reali, memoria tenant-safe, Director, router deterministic-first, tool/API, conferme, audit e fail-closed.

## Blocco Nora Final Truth Gate

- Stato: chiuso e pushato.
- Data chiusura: 2026-06-01.
- Commit finale reale: `431c1ff feat(nora): add final truth gate`.

Step chiuso:

- `N.nora.final.truth.gate.1`

Risultato operativo:

- Nuovo `assistant_nora_final_truth_gate.ts`, agganciato in `buildReply` dopo il final voice guard.
- Il gate controlla la risposta finale visibile e intercetta claim espliciti non provati su salvataggio, invio, pubblicazione, conferma o azione completata.
- Se nei meta della risposta non c'e un segnale coerente (`saved`, `writeApplied`, `externalSendApplied`, `sent`, `published`, `confirmed`, id creato o applicazione reale), Nora ammorbidisce la frase invece di dichiarare un falso successo.
- Il gate non modifica frasi prudenti tipo "non ho inviato", "da confermare", "serve conferma", "resta da salvare" o "non lo considero inviato".
- I meta della reply espongono versione, cambiamento, motivi e claim bloccati.

Regola futura:

- I router e i writer devono continuare a passare meta espliciti quando un'azione e davvero riuscita; il final truth gate e l'ultima rete, non sostituisce tool/API, audit o controlli DB.
- Se una frase legittima viene ammorbidita per mancanza di meta, correggere il writer o il meta della reply, non disattivare il gate.

## Blocco Nora Proactive Router

- Stato: chiuso e pushato.
- Data chiusura: 2026-06-01.
- Commit finale reale: `860473a feat(nora): add proactive router signal`.

Step chiuso:

- `N.nora.proactive.router.1`

Risultato operativo:

- Aggiunto `assistant_nora_proactive_router.ts`, helper deterministico e senza side effect.
- Il router autorizza al massimo un suggerimento proattivo breve quando esiste un segnale reale gia presente nel runtime: reasoning core, Director, segnali operativi o memoria tenant.
- Il suggerimento entra nel prompt solo se non ci sono flow attivi, azioni pendenti, conferme dirette, reset, correzioni, navigazione, comandi WhatsApp, richieste regolate o confini verita attivi.
- Il router non legge DB, non scrive memoria, non invia notifiche, non crea record e non dichiara azioni completate.
- `assistant_right_hemisphere_runtime.ts` espone meta audit: versione, uso, categoria, motivo e motivo di soppressione.

Regola futura:

- La proattivita di Nora deve restare agganciata a segnali reali e tenant-safe. Se non c'e un segnale concreto, Nora risponde alla richiesta e basta.
- La proattivita non deve diventare rumore: massimo un accenno, mai una seconda agenda quando il ristoratore sta gia chiedendo un'azione precisa.

## Blocco Oggi Mobile / Check-In Arrivi

- Stato: chiuso e pushato.
- Data chiusura locale: 2026-06-02.
- Commit finale reale: `2b1af23 feat(mobile): add today arrival check-in action`.

Step chiuso:

- `N.mobile.today.checkin-action.1`

Risultato operativo:

- Aggiunta azione reale `Segna arrivata` nella vista mobile `/admin/mobile/today`.
- L'azione usa una route admin mobile dedicata e tenant-safe: il client non invia `restaurant_id`, il ristorante viene risolto server-side.
- La route accetta solo prenotazioni del ristorante attivo, del giorno corrente in `Europe/Rome`, non annullate, non completate e non in lista attesa.
- La scrittura modifica solo `checked_in_at`, coerente con il check-in esistente: non cambia stato, non crea clienti, non assegna tavoli e non invia messaggi.
- La UI mobile usa un pannello di conferma leggibile prima della scrittura.
- L'azione e permessa solo a ruoli operativi alti (`owner`, `admin`, `manager`) finche non viene deciso esplicitamente di abilitarla allo staff.

Regola futura:

- Le prime azioni mobile devono restare piccole ma reali: una modifica alla volta, conferma chiara, tenant server-side, nessun dato tecnico nel client e fail-closed se prenotazione, ruolo o giorno non sono verificabili.

## Blocco Tavoli Mobile / Tutti Seduti

- Stato: chiuso e pushato.
- Data chiusura locale: 2026-06-02.
- Commit finale reale: `cba40b6 feat(mobile): add table fully seated action`.

Step chiuso:

- `N.mobile.tables.fully-seated-action.1`

Risultato operativo:

- Aggiunta azione reale `Tutti seduti` / `Togli tutti seduti` nella vista mobile `/admin/mobile/tables`.
- L'azione usa una route admin mobile dedicata e tenant-safe: il client non invia `restaurant_id`, il ristorante viene risolto server-side.
- La scrittura modifica solo `table_occupancy.fully_seated`, `fully_seated_at` e `updated_at`.
- La route registra evento su `table_events` con `fully_seated_on` o `fully_seated_off`.
- Se il tavolo risulta libero o non attivo e senza prenotazione collegata, l'azione fallisce chiusa e chiede controllo sala.
- La UI mobile usa un pannello di conferma leggibile prima della scrittura.
- Nessuna assegnazione tavolo, checkout, modifica prenotazione, cliente o messaggio viene eseguita da questa azione.

Regola futura:

- Su Tavoli mobile continuare con azioni piccole e reversibili prima di assegnazioni o checkout: segnali sala interni, conferma UI, audit e tenant server-side.

## Blocco Navigazione Mobile / Drawer Operativo

- Stato: chiuso e pushato.
- Data chiusura: 2026-06-03.
- Commit finale reale: `d3f09ca feat(mobile): add operational navigation drawer`.

Step chiuso:

- `N.mobile.navigation.drawer.1`

Risultato operativo:

- `MobileQuickNav` mantiene la barra rapida orizzontale ma aggiunge un drawer mobile `Menu`.
- Il drawer mostra Hub, Nora, Oggi, Tavoli, Sala, Eventi, Clienti, HACCP, Servizio e Richiami con descrizioni operative e stato attivo.
- Il drawer non legge DB, non scrive dati, non passa `restaurant_id` e non apre route desktop non mobile-ready.
- Il drawer blocca lo scroll del body mentre e aperto e si chiude quando l'utente sceglie una voce.
- La barra rapida resta piu compatta: Hub e le prime aree operative restano visibili subito, le altre sono nel menu completo.

Regola futura:

- La navigazione mobile deve restare una shell operativa da telefono, non una sidebar desktop compressa. Nuove voci entrano solo quando esiste una superficie mobile reale e tenant-safe.

## Blocco Richiami Mobile / Registro Telefonate Leggero

- Stato: chiuso e pushato.
- Data chiusura locale: 2026-06-01.
- Commit finale reale: `9803d53 feat(mobile): add lightweight calls surface`.

Step chiuso:

- `N.mobile.phone-calls.light-surface.1`

Risultato operativo:

- Aggiunta la superficie mobile-ready `/admin/mobile/phone-calls`.
- Il Mobile Hub apre ora `Richiami` su `/admin/mobile/phone-calls`, non su una pagina desktop o clienti generica.
- Nora Mobile traduce la navigazione verso `/admin/phone-calls` nella superficie mobile `/admin/mobile/phone-calls`.
- Nora Mobile puo ricevere un prompt precompilato via query `prompt`, utile per aprire una nota operativa dettata dal telefono senza registrare audio server-side.
- La pagina mobile legge le API admin phone gia esistenti, senza passare `restaurant_id` dal client.
- La UI mobile mostra chip rapidi, ricerca, lista richiami, dettaglio bottom sheet, sintesi Nora, dati mancanti, dati rilevati, audio firmato se disponibile, trascrizione, azioni `Richiama`, `Dettalo a Nora`, `Risolto`, `Ignora`.
- Nessun PBX, nessun centralino, nessuna risposta telefonica Nora, nessuna registrazione audio server-side e nessuna modifica automatica a clienti/prenotazioni/eventi.

Regola futura:

- Il Registro Telefonate resta valore interno leggero. La priorita mobile e Nora Mobile piu superfici mobile-ready una alla volta, non telefonia cliente.
- Se una funzione ha una superficie mobile pronta, Nora Mobile puo aprirla; se non esiste, Nora resta nella shell e guida il ristoratore.

## Blocco Oggi Mobile / Prenotazioni Oggi

- Stato: chiuso e pushato.
- Data chiusura locale: 2026-06-01.
- Commit finale reale: `b3461d8 feat(mobile): add today reservations surface`.

Step chiuso:

- `N.mobile.today.reservations.surface.1`

Risultato operativo:

- Aggiunta la superficie mobile-ready `/admin/mobile/today` per le prenotazioni di oggi.
- Il Mobile Hub apre `Prenotazioni` su `/admin/mobile/today`, non sulla pagina desktop.
- Nora Mobile traduce navigazioni verso `/admin/prenotazioni` e `/admin/reservations/oggi` nella nuova superficie mobile.
- Aggiunta API admin server-side `/api/admin/mobile/today`, con tenant risolto da sessione e ristorante attivo.
- Il client non invia `restaurant_id`.
- La pagina mostra KPI rapidi, ricerca, filtri, card prenotazioni, lista attesa, dettaglio bottom sheet, sintesi Nora, dati mancanti, note e azioni prudenti.
- La V1 non modifica prenotazioni: permette chiamata telefonica e passaggio a Nora Mobile con prompt operativo.

Regola futura:

- Le superfici mobile devono continuare a nascere una alla volta, con API tenant-safe e senza comprimere pagine desktop.
- Azioni sensibili su prenotazioni, tavoli o clienti restano dietro tool reali, conferma e audit.

## Blocco Tavoli Mobile / Sala Rapida

- Stato: chiuso e pushato.
- Data chiusura locale: 2026-06-01.
- Commit finale reale: `fd8bded feat(mobile): add quick tables surface`.

Step chiuso:

- `N.mobile.tables.quick-plan.1`

Risultato operativo:

- Aggiunta la superficie mobile-ready `/admin/mobile/tables` per il controllo rapido della sala.
- Il Mobile Hub apre `Tavoli` su `/admin/mobile/tables`, non sulla planimetria desktop.
- Nora Mobile traduce `open_tables` e navigazioni verso `/admin/tables/advanced-page` nella superficie mobile.
- Aggiunta API admin server-side `/api/admin/mobile/tables`, con tenant risolto da sessione e ristorante attivo.
- Il client non invia `restaurant_id`.
- La pagina mostra KPI rapidi, ricerca, filtri stato, filtri area, card tavoli, prenotazioni senza tavolo, dettaglio bottom sheet, sintesi Nora, dati sala, prenotazione collegata, note e segnali di attenzione.
- La V1 non sposta tavoli, non assegna prenotazioni e non libera tavoli: permette lettura operativa, apertura di `Oggi` e passaggio a Nora Mobile con prompt prudente.

Regola futura:

- La planimetria desktop resta il posto delle modifiche avanzate. Da mobile si aggiungono prima superfici operative leggibili, poi eventuali azioni solo quando esistono tool reali, conferma e audit.

## Blocco Sala Live Mobile / Priorita Servizio

- Stato: chiuso e pushato.
- Data chiusura locale: 2026-06-01.
- Commit finale reale: `464c172 feat(mobile): add live service priorities`.

Step chiuso:

- `N.mobile.cockpit.live.surface.1`

Risultato operativo:

- Aggiunta la superficie mobile-ready `/admin/mobile/live` per le priorita vive del servizio.
- Il Mobile Hub apre `Sala live` su `/admin/mobile/live`, non sul cockpit desktop.
- Nora Mobile traduce navigazioni verso `/admin/cockpit-live` nella superficie mobile.
- Aggiunta API admin server-side `/api/admin/mobile/live`, con tenant risolto da sessione e ristorante attivo.
- Il client non invia `restaurant_id`.
- La pagina mostra KPI rapidi, ricerca, filtri severita, card priorita, dettaglio bottom sheet, link a `Tavoli`/`Oggi` e prompt Nora.
- La V1 non modifica tavoli, prenotazioni o clienti: serve per capire cosa guardare prima e passare alla superficie corretta.

Regola futura:

- Il cockpit desktop resta per analisi ampia. Da telefono si mostrano priorita azionabili, poche e leggibili, con Nora come supporto operativo e non come automazione silenziosa.

## Blocco Eventi Mobile / Richieste E Preventivi

- Stato: chiuso e pushato.
- Data chiusura locale: 2026-06-01.
- Commit finale reale: `d8c3f37 feat(mobile): add event inquiries surface`.

Step chiuso:

- `N.mobile.events.inquiries.surface.1`

Risultato operativo:

- Aggiunta la superficie mobile-ready `/admin/mobile/events` per richieste evento e preventivi.
- Il Mobile Hub apre `Eventi` su `/admin/mobile/events`, non sulla board desktop.
- Nora Mobile traduce navigazioni verso `/admin/events` e `/admin/events/inquiries` nella superficie mobile.
- Aggiunta API admin server-side `/api/admin/mobile/events`, con tenant risolto da sessione e ristorante attivo.
- Il client non invia `restaurant_id`.
- La pagina mostra KPI rapidi, ricerca, filtri stato, card richieste, dettaglio bottom sheet, dati mancanti, messaggio cliente e contatti rapidi.
- La V1 non cambia stato, non crea eventi, non prepara preventivi salvati e non invia messaggi: permette contatto manuale e passaggio a Nora Mobile con prompt prudente.

Regola futura:

- Event Quote e schede evento restano governati. Da mobile si puo leggere e preparare la prossima mossa; scritture e invii richiedono tool reali, conferma e audit.

## Blocco HACCP Mobile / Controlli Del Giorno

- Stato: chiuso e pushato.
- Data chiusura locale: 2026-06-01.
- Commit finale reale: `82b26a5 feat(mobile): add haccp daily surface`.

Step chiuso:

- `N.mobile.haccp.surface.1`

Risultato operativo:

- Aggiunta la superficie mobile-ready `/admin/mobile/haccp` per il quadro HACCP del giorno.
- Il Mobile Hub apre `HACCP` su `/admin/mobile/haccp`, non sulla pagina desktop.
- Nora Mobile traduce navigazioni verso `/admin/haccp` nella superficie mobile.
- Aggiunta API admin server-side `/api/admin/mobile/haccp`, con tenant risolto da sessione e ristorante attivo.
- Il client non invia `restaurant_id`.
- La pagina mostra data operativa, KPI rapidi, stato checklist apertura/chiusura, temperature asset, pulizie del giorno, criticita, mancanti e dettaglio bottom sheet.
- La V1 non salva temperature, checklist, pulizie o invii reparto: permette lettura operativa, passaggio a Nora Mobile e apertura della pagina HACCP completa.

Regola futura:

- HACCP resta area regolata: Nora puo aiutare a capire priorita e cosa registrare, ma non dichiara chiusure o conformita se non esiste un salvataggio reale e verificabile.

## Blocco Servizio Mobile / Apertura E Chiusura

- Stato: chiuso e pushato.
- Data chiusura locale: 2026-06-01.
- Commit finale reale: `849041b feat(mobile): add service surface`.

Step chiuso:

- `N.mobile.service.surface.1`

Risultato operativo:

- Aggiunta la superficie mobile-ready `/admin/mobile/service` per il quadro apertura/chiusura servizio.
- Il Mobile Hub apre `Servizio` su `/admin/mobile/service`.
- Nora Mobile traduce navigazioni verso `/admin/service/start`, `/admin/service/end`, `/admin/ops/briefing` e `/admin/ops/debrief` nella superficie mobile.
- Aggiunta API admin server-side `/api/admin/mobile/service`, con tenant risolto da sessione e ristorante attivo.
- Il client non invia `restaurant_id`.
- La pagina mostra data operativa, KPI rapidi, turno registrato se presente, blocco apertura, blocco chiusura, issue operative, note servizio e link rapidi a Oggi, Tavoli, Sala live, HACCP e Nora.
- La V1 non crea shift, non salva apertura, non salva chiusura e non scrive memoria: permette lettura operativa, passaggio a Nora Mobile e apertura dei flussi completi.

Regola futura:

- Apertura e chiusura restano azioni governate: Nora puo guidare la prossima mossa, ma non dichiara servizio aperto o chiuso se non esiste un salvataggio reale e verificabile.

## Blocco Navigazione Mobile / Shell Operativa

- Stato: chiuso e pushato.
- Data chiusura locale: 2026-06-02.
- Commit finale reale: `51c55ab feat(mobile): add shared navigation shell`.

Step chiuso:

- `N.mobile.navigation.shell.1`

Risultato operativo:

- Aggiunta una navigazione mobile condivisa per le superfici mobile-ready.
- La navigazione espone Hub, Nora, Oggi, Tavoli, Sala, Eventi, Clienti, HACCP, Servizio e Richiami.
- La navigazione e orizzontale, scrollabile e mostra lo stato attivo.
- Agganciata a Mobile Hub, Nora Mobile e alle pagine mobile Oggi, Tavoli, Sala live, Eventi, Clienti, HACCP, Servizio e Richiami.
- Non legge DB, non scrive dati, non passa `restaurant_id`, non apre funzioni desktop non mobile-ready.

Regola futura:

- Le nuove superfici mobile si aggiungono alla navigazione solo quando hanno route mobile reale e comportamento tenant-safe.

## Blocco Clienti Mobile / Rubrica Essenziale

- Stato: chiuso e pushato.
- Data apertura locale: 2026-06-02.
- Commit finale reale: `2003e50 feat(mobile): add customers surface`.

Step chiuso:

- `N.mobile.customers.essential-surface.1`

Obiettivo operativo:

- Aggiungere una superficie mobile-ready per la rubrica clienti essenziale.
- Dare al ristoratore da telefono ricerca, contatti, note e storico essenziale senza comprimere la pagina desktop clienti.
- Restare read-only lato dati cliente nella V1: chiamata, WhatsApp, email, Nora e apertura scheda completa sono azioni manuali o navigazioni, non scritture automatiche.

Regole:

- API admin mobile tenant-safe con tenant risolto server-side.
- Il client non deve inviare `restaurant_id`.
- Nessuna creazione, modifica o cancellazione clienti nella V1.
- Nora puo preparare un promemoria operativo sul cliente, ma non inventa preferenze o storico.

## Blocco Nora Mobile / Prompt Handoff Sicuro

- Stato: chiuso e pushato.
- Data apertura locale: 2026-06-02.
- Commit finale reale: `a6d94c9 feat(mobile): secure nora prompt handoff`.

Step chiuso:

- `N.mobile.nora-prompt-handoff.1`

Obiettivo operativo:

- Eliminare i prompt operativi in chiaro dagli URL `admin/mobile/nora`.
- Usare handoff temporaneo in `sessionStorage` per passare da superfici mobile a Nora Mobile.
- Mantenere fallback compatibile per vecchi link `?prompt=`.

Regole:

- L'handoff non scrive DB, non salva memoria, non invia messaggi e non cambia tenant.
- L'URL verso Nora deve contenere al massimo un id temporaneo.
- Nora Mobile legge il prompt, lo mette nel campo input e pulisce l'URL.
- Dati cliente, note, telefono, email, riepiloghi chiamata e dati di servizio non devono restare in query string.

## Blocco Richiami Mobile / Azioni Revisione Confermate

- Stato: chiuso e pushato.
- Data apertura locale: 2026-06-02.
- Commit finale reale: `8ba82f6 feat(mobile): confirm phone call review actions`.

Step chiuso:

- `N.mobile.phone-calls.review-actions.1`

Risultato operativo:

- La vista mobile `Richiami` non usa piu prompt/confirm nativi del browser per chiudere o ignorare una chiamata.
- `Risolto` apre un pannello di conferma mobile; se la chiamata non ha collegamenti, la nota esito e obbligatoria.
- `Ignora` apre un pannello di conferma mobile con motivo obbligatorio.
- Il salvataggio continua a usare la API admin reale `/api/admin/phone-calls/[id]`, con tenant ricavato server-side e audit `admin_review_updated`.
- Nessuna creazione automatica di clienti, prenotazioni o eventi.

Regola futura:

- Le azioni mobile sensibili devono usare conferme in UI, non prompt del browser, e devono appoggiarsi solo a API/tool reali tenant-safe.

## Blocco Mobile Hub / Nora Mobile / Nora Desktop Align

- Stato: chiuso e pushato.
- Data canonica di riallineamento: 2026-05-29.
- Ultimo commit reale noto del blocco: `48a8977 fix(nora): refine desktop compact controls`.

Step chiusi:

- `N.mobile.brand.header.final.1`
- `N.desktop.nora.visual.align.1`
- `N.desktop.nora.chatbody.light.1`
- `N.desktop.nora.controls.compact.1`
- `N.desktop.nora.controls.compact.2`

Risultato operativo:

- Mobile Hub presente in `/admin/mobile`.
- Nora Mobile presente in `/admin/mobile/nora`.
- Mobile Hub alleggerito per uso da telefono.
- Nora Mobile impostata come shell chat chiara, con avatar Nora e ristorante attivo.
- Brand header mobile rifinito con asset WePAX puliti.
- Nora Desktop allineata visivamente alla direzione mobile.
- Chat body desktop alleggerito.
- Controlli desktop compattati.
- Esperienza mobile e desktop più coerente, senza introdurre nuove azioni automatiche.
- Nessuna nuova API sensibile introdotta in questo blocco.
- Nessun cambio ruoli DB.
- Nessuna scorciatoia fuori login.

Commit rilevanti del blocco:

- `c226008 feat(mobile): add admin mobile hub`
- `2413e4c fix(mobile): render mobile hub without admin sidebar`
- `9f4b2da feat(mobile): add nora mobile shell`
- `18564e3 fix(mobile): use optimized wepax wordmark image`
- `d90c057 fix(nora): align desktop visual shell with mobile`
- `4464b96 fix(nora): lighten desktop chat body`
- `68e5993 fix(nora): compact desktop header controls`
- `48a8977 fix(nora): refine desktop compact controls`

## Blocco Nora Mobile Voice Runtime Bridge

- Stato: chiuso e pushato.
- Data chiusura: 2026-05-29.
- Commit finale reale: `f37981f feat(mobile): bridge nora mobile voice runtime`.

Step chiuso:

- `N.mobile.nora.voice-runtime-bridge.1`

Risultato operativo:

- Nora Mobile ora usa input reale e invio reale verso `/api/assistant_v7`;
- il microfono mobile non è decorativo: riusa il runtime voce già presente nella Nora desktop;
- il parlato viene trascritto in italiano e portato nell’input;
- la richiesta mantiene `inputMode` coerente `voice` quando arriva da microfono;
- rimossi telefono ed emoji finti dalla UI mobile;
- nessuna telefonia AI introdotta;
- nessuna registrazione audio;
- nessuna nuova API sensibile;
- nessuna modifica DB/Supabase;
- nessun cambio ruoli;
- tenant safety mantenuta tramite ristorante attivo e header coerenti.

File consolidati:

- `app/admin/mobile/nora/page.tsx`;
- `app/admin/mobile/nora/useNoraMobileVoiceRuntime.ts`.

Regola futura:

Non riaprire questo step salvo bug reale.  
La telefonia resta un modulo separato futuro e non va confusa con il microfono browser/runtime di Nora Mobile.

Prossimo step canonico:

- `N.mobile.nora.desktop.canon.update.1`

Prossimo blocco operativo prudente dopo i canonici:

- `N.mobile.next.runtime-polish.1`

## Blocco Mobile PWA Foundation / Nora Mobile Entry

- Stato: fondazione PWA chiusa e pushata; ingresso Nora Mobile in rifinitura.
- Data canonica: 2026-05-29.
- Commit foundation reale: `04429f5 feat(mobile): add installable pwa foundation`.

Step collegati:

- `N.mobile.pwa.foundation.1`
- `N.mobile.pwa.nora-entry-mobile-guard.2`

Direzione corretta:

- WePAX completo resta pensato per desktop e PC.
- Sul telefono non si installa il sistema operativo completo.
- Sul telefono si installa Nora Mobile.
- Nora Mobile deve aprire funzioni operative solo in esperienza mobile-ready.
- Mobile Hub resta pagina ponte interna, non destinazione principale della PWA installabile.
- Le pagine desktop dense non devono essere aperte automaticamente dentro la PWA mobile.
- Se una funzione non ha ancora una superficie mobile pronta, Nora resta nella shell mobile e guida il ristoratore passo passo.

Risultato foundation:

- `app/layout.tsx` dichiara manifest, Apple Web App, icone e theme color.
- `app/manifest.ts` genera `/manifest.webmanifest`.
- `display` è `standalone`.
- nessun service worker;
- nessuna cache offline;
- nessuna nuova API;
- nessun DB;
- nessun cambio ruoli;
- nessuna scorciatoia fuori login.

Rifinitura corrente:

- `app/manifest.ts` deve presentare l’esperienza installabile come Nora Mobile, non come sistema operativo completo.
- `start_url` deve puntare a `/admin/mobile/nora`.
- `scope` deve restare nel perimetro mobile admin.
- `app/admin/mobile/nora/page.tsx` deve impedire la navigazione automatica verso pagine desktop non mobile-ready.
- Il messaggio al ristoratore deve essere operativo e semplice, senza termini tecnici.

Regola di prodotto:

Nora Mobile non è una copia della Nora desktop.

Nora Mobile è l’ingresso operativo da telefono.

Nora Desktop resta adatta al lavoro più ampio.

Le due esperienze devono condividere dati, regole, permessi e ristorante attivo, ma non devono forzare lo stesso layout.

Prossimo step consigliato dopo chiusura:

- `N.mobile.pwa.install-instructions.2`, solo dopo verifica che l’app installata apra Nora Mobile.

## Blocco Nora Mobile Install Instructions

- Stato: chiuso e pushato.
- Data chiusura: 2026-05-30.
- Commit finale reale: `037b1d3 feat(mobile): add nora install instructions`.

Step chiuso:

- `N.mobile.pwa.install-instructions.2`

Risultato operativo:

- Nora Mobile espone nel menu tre puntini la voce “Aggiungi Nora al telefono”.
- La voce apre un pannello interno alla shell mobile.
- Il pannello spiega come aggiungere Nora alla schermata Home.
- Su iPhone indica Safari, Condividi e “Aggiungi a schermata Home”.
- Su Android indica Chrome, menu e “Installa app” o “Aggiungi a schermata Home”.
- Il testo evita termini tecnici e non parla al ristoratore di PWA, service worker, cache o app nativa.
- Il testo chiarisce che Nora resta protetta e richiede accesso al locale e connessione.
- Nessuna nuova API.
- Nessun DB.
- Nessun cambio ruoli.
- Nessuna scorciatoia fuori login.
- Nessuna promessa offline.

Regola confermata:

- Desktop e PC: WePAX sistema operativo completo.
- Telefono: Nora Mobile installabile.
- Mobile Hub: ponte interno, non cuore dell’app installata.
- Funzioni operative mobile: solo superfici mobile-ready o guida dentro Nora.
- Pagine desktop dense: non aperte automaticamente dentro Nora Mobile.

Prossimo step consigliato:

- prova reale da telefono della voce “Aggiungi Nora al telefono”;
- verifica installazione da iPhone/Safari e Android/Chrome;
- poi scegliere una prima superficie mobile-ready collegata da Nora oppure una rifinitura runtime mobile.

## Blocco Nora Mobile Voice Controls / Spoken Replies / Reduce Mode

- Stato: chiuso e pushato.
- Data chiusura: 2026-05-29.
- Commit reali:
  - `519bb5e fix(mobile): refine nora voice controls`
  - `db947cd feat(mobile): add nora spoken replies and reduce mode`
  - `9008dc3 fix(mobile): improve nora speech recognition capture`

Step chiusi:

- `N.mobile.nora.voice-controls-refine.2`
- `N.mobile.nora.voice-output-and-reduce.3`
- `N.mobile.nora.speech-recognition-capture.4`

Risultato operativo:

- Nora Mobile ha menu tre puntini ripristinato.
- Nora Mobile consente di spegnere il microfono.
- Nora Mobile consente modalità `Solo lettura`.
- Nora Mobile consente modalità `Leggi e ascolta`.
- Nora Mobile consente `Ferma voce`.
- Nora Mobile consente `Riduci Nora`.
- Nora Mobile può leggere a voce le risposte quando il runtime/browser lo consente.
- Il microfono browser resta supportato solo dove realmente disponibile.
- Il test reale su dispositivo/browser mobile ha mostrato che la trascrizione browser non è affidabile ovunque.
- Quando il microfono non è disponibile, Nora deve restare utilizzabile in scrittura.

Decisione di prodotto:

- Non introdurre adesso registrazione audio lato server.
- Non introdurre adesso worker di trascrizione.
- Non salvare file audio.
- Non trasformare il microfono mobile in telefonia.
- Non promettere input vocale dove il browser non lo consente.
- Spostare il lavoro successivo sulla base mobile installabile/PWA.
- La PWA mobile deve aprire Nora Mobile, non il sistema operativo completo.
- Le funzioni aperte da Nora Mobile devono essere mobile-ready oppure restare guidate dentro la shell Nora.

File consolidati:

- `app/admin/mobile/nora/page.tsx`
- `app/admin/mobile/nora/useNoraMobileVoiceRuntime.ts`

Prossimo step canonico:

- `N.mobile.pwa.nora-entry-mobile-guard.2`

## Registro Step Aperti, Sospesi E Non Conclusi
- Regola di lavoro: se uno step non viene chiuso nello stesso blocco, va segnato qui con stato, file coinvolti, criterio di chiusura e prossimo punto. Quando lo step viene chiuso, spostarlo o marcarlo chiuso nel relativo capitolo canonico.
- Regola anti-oblio: non aprire un nuovo filone grande senza prima chiudere, pushare o registrare come sospeso il filone precedente.
- Step chiuso e pushato: `N.ops.scheduled-actions.qstash-delivery.1`.
- Stato: controlli locali passati, QStash installato su Vercel production/preview e push confermato.
- Chiusura locale: rimosso il cron frequente da `vercel.json`; `assistant_scheduled_reminders.ts` programma QStash delayed delivery per promemoria entro 7 giorni, con una sola chiamata futura a `/api/jobs/scheduled-actions/run-one`. Produzione Vercel `reservios-projects/reservio` contiene `APP_BASE_URL`, `SCHEDULED_ACTIONS_SECRET`, QStash Marketplace e Telegram. `scripts/check-reminder-delivery-env.mjs` verifica la base senza stampare segreti e riconosce i placeholder sensibili Vercel.
- Fix runtime da verificare: dopo primo test reale, QStash risultava configurato ma l'aggancio veniva rifiutato. `assistant_scheduled_reminders.ts` ora usa `QSTASH_URL` del Marketplace quando presente, pubblica verso la destinazione WePAX pubblica e registra log server non sensibili se QStash rifiuta la programmazione.
- Fix runtime in corso: il test reale successivo ha mostrato che QStash chiama `run-one`, ma il Centro Direzione non mostrava nulla perche il runner scriveva memoria/notifica interna e non una `ops_director_cards`. Il runner ora deve aprire una Director Card alla scadenza e non deve usare chat id Telegram globali non tenant-safe.
- Fix flusso in corso: un test reale ha mostrato che "tra 2 minuti" veniva arrotondato a 5 minuti e la correzione "ho detto 2 minuti" veniva presa dal gestore goal generico. Il parser promemoria ora accetta minuti da 1 in su, il gestore promemoria precede i goal quando c'e un promemoria pendente e una correzione oraria aggiorna il promemoria invece di perdere il flusso.
- Fix runtime verificato su DB produzione: il job QStash partiva ma falliva su `ops_memory_items_visibility_check` per `visibility=internal`. I promemoria devono scrivere `visibility=ops`. Inoltre `/run-one` deve restituire HTTP 500 quando `runScheduledActionById` torna `ok:false`, altrimenti QStash considera consegnato un job fallito.
- Polish operativo in corso: promemoria/follow-up devono salvare `displayTitle`/`displayBody` leggibili da ristoratore e riusati da Nora, Telegram, memoria e Director. Il Centro Direzione deve aggiornarsi in modo leggero mentre la pagina e aperta, senza costringere il ristoratore a ricaricare manualmente per vedere una card appena scaduta.
- UX promemoria in corso: quando Nora prepara un promemoria e chiede conferma, il widget deve mostrare un pulsante `Conferma promemoria` oltre alla conferma testuale/vocale. Il pulsante invia `confermo` e riusa lo stesso flusso governato.
- Recovery scheduler in corso: alla conferma del promemoria Nora deve salvare nel job anche l'esito dell'aggancio QStash. Se il ristoratore chiede lo stato e trova promemoria gia scaduti rimasti in `queued`/`failed`, Nora puo recuperarne fino a tre tramite runner server-side, sempre filtrando per `restaurant_id`; non e polling e non sostituisce QStash.
- Step docs-only chiuso localmente: `W.legacy.inprogress3.concept-recovery.1`.
- Stato: archivio `INPROGRESS3-GPT - Copia.zip` letto come fonte concettuale, senza importare codice o file nel repo.
- Chiusura locale: nuovo canonico `docs/legacy-inprogress3-concept-recovery-v1.md` registra cosa recuperare come idee WePAX: Event Quote Engine, Table Stay Timer, Print Center, QR Preview Safe Page, Weather Operational Signals e PWA Staff Mode. Scartati hardcode, chiavi, tenant-less, localStorage/security, restore client-side e codice all-in-one.
- Prossimo punto consigliato da quel recupero storico: `N.events.quote.engine.v1`, ma solo dopo chiusura/verifica del deploy promemoria e senza scavalcare i sospesi gia registrati.
- Step chiuso e pushato: `N.nora.memory-growth-engine.1`.
- Stato: controlli locali passati e push confermato.
- Obiettivo: motore centrale di apprendimento Nora che classifica cosa puo imparare da conversazioni, azioni, correzioni, provider, esiti, scheduler e lavoro operativo.
- Decisioni attese: `discard`, `session_only`, `suggested`, `persistent_candidate`, `verify_first`, `goal_candidate`.
- Vincoli: tenant-safe, `restaurant_id` obbligatorio, niente cross-tenant, fail-closed, nessuna memoria libera su norme, privacy, HACCP legale, CCNL, prezzi, allergeni, pagamenti, food cost o dati sensibili.
- Chiusura locale: nuovo `assistant_nora_memory_growth_engine.ts`, aggancio pre-model e post-model in `3_groq_and_rag.ts`, prompt block dedicato e meta di audit per decisione primaria, candidati persistenti, segnali da verificare, goal candidate, session-only e discard.
- Nota: il motore non crea tabelle, non scrive memoria direttamente e non addestra modelli. Coordina segnali gia governati: correzioni titolare, decisioni operative persistenti, distillazione astratta dello stile provider e possibili goal futuri. Le scritture restano nei writer esistenti e devono essere verificate prima di promettere memoria al ristoratore.
- Step chiuso localmente prodotto: `N.menu.local.public.actions.1`.
- Stato: presente nel repo reale e verificato staticamente.
- Chiusura locale: API admin `check`, `ready`, `publish`, `pause` e `regenerate-token` sono presenti sotto `app/api/admin/menu/[id]/publication/*`, condividono helper `restaurant-menu-publication.ts` e accesso admin tenant-safe `restaurant-menu-admin-access.ts`, filtrano sempre `restaurant_id`, richiedono membership owner/admin/manager, salvano checklist bloccanti/avvisi, bloccano carte archiviate, pubblicano solo con azione esplicita e `publication_status='published'`, rigenerano token con retry su duplicati e non espongono allegati sorgente privati. UI admin e route pubbliche `/m/[token]` e `/r/[slug]/menu` gia presenti; QR resta solo lato admin.
- Step chiuso localmente File Intelligence: `N.events.files.cleanup_job.1`.
- Stato: job protetto per pulizia file temporanei scaduti aggiunto.
- Chiusura locale: nuova route `app/api/jobs/restaurant-files/cleanup/route.ts`, protetta da `SCHEDULED_ACTIONS_SECRET` o fallback `CRON_SECRET`, supporta `dryRun/dry` e `limit`, usa batch piccolo, legge solo `restaurant_files.status='temporary'` scaduti, elimina da Storage `restaurant-files`, marca il record con RPC tenant-aware `restaurant_file_mark_deleted` usando sempre il `restaurant_id` della riga e restituisce report finale. Non tocca `attached`, `archived` o `deleted`.
- Step chiuso localmente File Intelligence: `N.events.files.cleanup_ui.1`.
- Stato: UI dry-run e pulizia temporanei scaduti aggiunta alla libreria allegati.
- Chiusura locale: `/admin/events/files` ora espone controllo scaduti e pulizia reale tramite `POST /api/admin/restaurant-files/cleanup`; l'API resta protetta da sessione, membership e ruolo owner/admin/manager, filtra sempre il `restaurant_id` del locale e condivide la stessa funzione server del job.
- Step chiuso localmente eventi/preventivi: `N.events.menus.import.use_for_quote.1`.
- Stato: menu evento importato/salvato ora usabile in modo governato per preparare una bozza preventivo nel builder Eventi.
- Chiusura locale: Nora legge `restaurant_event_menus` filtrato per `restaurant_id`, intercetta le richieste menu-specifiche prima del motore preventivi generico, seleziona il menu solo se il match e univoco, chiede scelta numerica se piu menu sono compatibili, porta nel builder voci/prezzi/coperti e conserva `builderTarget` nel flow per continuare il preventivo senza perdere contesto. La bozza resta non ufficiale: nessun preventivo creato, nessun invio cliente, prezzo/disponibilita/allergeni/menu cliente sempre da confermare.
- Step chiuso localmente: `N.events.quote.engine.v1`.
- Stato: controlli del primo blocco passati e push precedente gia fatto; questo polish memoria/target resta nel prossimo push corposo, non come micro-push.
- Chiusura locale: nuovo `assistant_event_quote_engine.ts`, agganciato in `4_operations.ts`, legge richieste reali da `event_inquiries` filtrate per `restaurant_id` e stati aperti, prepara riepilogo preventivi aperti o pacchetto preventivo per una richiesta riconosciuta, con bozza messaggio cliente non inviata, campi mancanti e conferme obbligatorie. Naviga alla scheda evento o alla lista richieste senza cambiare stati, senza inviare messaggi e senza inventare prezzi/allergeni/disponibilita. Se piu richieste combaciano con la frase del ristoratore, Nora non seleziona arbitrariamente e chiede quale usare.
- Step chiuso localmente eventi/preventivi: `N.events.quote.runtime-polish.1`.
- Chiusura locale: il motore preventivi mantiene nel flow le candidate mostrate quando deve scegliere una richiesta evento; se il ristoratore risponde con una scelta naturale tipo "la seconda", Nora riapre la stessa lista tenant-scoped e prepara il pacchetto solo sulla richiesta corrispondente. Il pacchetto espone anche priorita operativa, campi verificabili, stato di freschezza della richiesta e prossime mosse consigliate, sempre senza invio esterno, senza cambio stato e senza creazione automatica di preventivi, clienti o eventi.
- Estensione locale stesso blocco: il pacchetto preventivo legge anche pochi hint da `ops_memory_items`, filtrati per `restaurant_id` e kind governati, per riportare memoria evento/follow-up/ordine interno/menu-prezzo come promemoria morbido. Nessuna memoria viene scritta, nessuna preferenza diventa regola rigida e prezzo/disponibilita/allergeni restano da confermare.
- Estensione ordine di servizio: quando seleziona una richiesta evento precisa, l'engine prepara anche `serviceOrderPreparedAction` nel flow, con reparti attivi da `ops_departments` e area della richiesta se agganciabile a `restaurant_areas`. Il writer esistente salva solo dopo conferma del ristoratore; nessun invio staff automatico.
- Vincoli: `restaurant_id` obbligatorio, DB obbligatorio, fail-closed se manca tenant o lettura sicura, nessun preventivo ufficiale creato, nessun invio esterno, nessun cambio `event_inquiries.status`, nessuna creazione automatica cliente/prenotazione/evento.
- Step chiuso localmente eventi/preventivi: `N.events.menus.import.rewrite.1`.
- Stato: Nora puo preparare riscritture governate da menu evento importati/salvati.
- Chiusura locale: nuovo gestore deterministico `assistant_event_menu_rewrite.ts`, agganciato prima della libreria menu nel router operativo. Legge solo `restaurant_event_menus` filtrata per `restaurant_id`, usa il menu gia selezionato nel flow o cerca per nome, chiede scelta numerica se piu menu combaciano e prepara versioni cliente, email, WhatsApp, interna/staff e stampabile. Non invia WhatsApp/email, non crea preventivi ufficiali, non conferma prezzo/disponibilita/allergeni e non salva testi come definitivi.
- Step chiuso localmente memoria file/eventi: `N.events.menus.import.memory.1`.
- Stato: memoria operativa soft-fail e tenant-safe aggiunta alla pipeline Menu Eventi/Menu del Locale.
- Chiusura locale: nuova migration `20260527120000_ops_memory_event_menu_file_kinds.sql` estende `ops_memory_items_kind_check` ai kind file/menu; nuovo helper `event-menu-operational-memory.server.ts` scrive in `ops_memory_items` con `restaurant_id`, `visibility=ops`, dedup stabile, redazione bassa, fonte/evidenza e senza bloccare il flusso se la memoria non e disponibile. Coperti import Menu Eventi, import Menu del Locale, salvataggio Menu Eventi, salvataggio Menu del Locale, uso menu per bozza preventivo, preferenze di riscrittura, Excel multi-menu, attach file e cleanup temporanei. Nessun dato cliente inutile, nessuna promessa visibile di memoria al ristoratore.
- Step chiuso e pushato: `N.nora.voice.human_cleanup.1`.
- Stato: controlli locali passati e push confermato.
- Chiusura locale: nuovo guardiano finale `assistant_nora_final_voice_guard.ts`, agganciato in `buildReply` per coprire risposte modello, fallback e ritorni deterministici anticipati. Ripulisce aperture da chatbot, frasi di chiusura generiche e parole interne gia mappate dal visible language guard, senza cambiare dati, azioni o promesse operative.
- Step chiuso e pushato: `N.nora.memory.preference-recall.1`.
- Stato: controlli locali passati e push confermato.
- Chiusura locale: `assistant_memory_context.ts` recupera ora in modo separato le preferenze/correzioni Nora salvate senza `service_date`, sempre filtrate per `restaurant_id`, e le porta nei blocchi `NORA_STYLE_MEMORY`, `NORA_LOCAL_PREFERENCES` e `NORA_RECENT_CORRECTIONS` senza dipendere dalla data del servizio.
- Step chiuso e pushato: `N.nora.memory.answer-influence-and-do-first.1`.
- Stato: controlli locali passati e push confermato.
- Chiusura locale: nuovo `assistant_nora_memory_answer_influence.ts`, agganciato a `3_groq_and_rag.ts` e `assistant_unified_tutor_context.ts`, fa pesare in modo esplicito stile, preferenze locali e correzioni recenti nella risposta finale, con meta di audit. Il router operativo ora lascia passare prima le pagine/azioni interne sicure gia riconosciute, invece di far spiegare Nora quando puo aprire o preparare il flusso reale.
- Step chiuso e pushato: `N.nora.memory.response-contract.1`.
- Stato: controlli locali passati e push confermato.
- Chiusura locale: nuovo `assistant_nora_memory_response_contract.ts`, agganciato a `3_groq_and_rag.ts`, trasforma preferenze/correzioni salvate in un contratto di risposta pre-model e in un controllo finale post-model. Se Nora ha memoria di stile, preferenze locali o correzioni recenti, deve aprire sul punto operativo chiesto, evitare frasi vietate, non cambiare binario verso teoria/food cost/manualistica se non richiesto e non nominare memoria o blocchi tecnici nella risposta visibile.
- Step chiuso e pushato: `N.nora.memory.recall-ranking.1`.
- Stato: controlli locali passati e push confermato.
- Chiusura locale: `assistant_memory_context.ts` ora ordina memorie di continuita, memoria del giorno e preferenze Nora con score prudente basato su dominio del messaggio, overlap testuale, freschezza, data servizio, correzioni Nora e decisioni persistenti; `assistant_unified_tutor_context.ts` passa il messaggio corrente al ranking e `3_groq_and_rag.ts` espone audit `memoryRecallRankSummary`.
- Step chiuso e pushato: `N.nora.memory.feedback-loop.1`.
- Stato: controlli locali passati e push confermato.
- Chiusura locale: nuovo `assistant_nora_feedback_loop.ts`, agganciato a `3_groq_and_rag.ts`, collega la correzione del titolare all'ultima risposta di Nora. Quando Nora e stata troppo tecnica, fredda, generica, fuori tema o si e limitata a spiegare invece di agire, il prompt e il controllo finale le fanno riconoscere l'errore in una frase breve, scusarsi senza giustificarsi e ripartire dal compito operativo. Non promette memoria o salvataggi se il writer non li ha verificati.
- Step chiuso e pushato: `N.nora.memory.quality-gate.1`.
- Stato: controlli locali passati e push confermato.
- Chiusura locale: nuovo `assistant_nora_memory_quality_gate.ts`, agganciato a `3_groq_and_rag.ts`, aggiunge una soglia qualita specifica per memorie, preferenze e correzioni Nora. Quando la memoria e attiva, il prompt impone che la risposta faccia pesare davvero correzioni e preferenze; il controllo finale rimuove aperture generiche, parole interne e chiusure deboli tipo `fammi sapere`, e aggiunge una prossima mossa pratica solo quando non altera fatti, salvataggi o azioni reali.
- Step chiuso e pushato: `N.nora.memory.use-policy.1`.
- Stato: controlli locali passati e push confermato.
- Chiusura locale: nuovo `assistant_nora_memory_use_policy.ts`, agganciato a `3_groq_and_rag.ts`, decide come usare la memoria recuperata: applicare memoria approvata, dare priorita a correzioni recenti, chiedere verifica se la memoria e vecchia/non approvata, oppure non scegliere a caso se emergono segnali conflittuali. Il controllo finale ammorbidisce frasi troppo assolute su memorie non verificate, senza inventare nuove regole o dire che qualcosa e stato salvato.
- Incluso nello stesso blocco: `assistant_scheduled_reminders.ts` riconosce anche richieste naturali tipo `mi ricordi tra 10 minuti...`, cosi un promemoria esplicito non viene assorbito dal contesto precedente del preventivo/evento.
- Step chiuso e pushato: `N.nora.intent.new-intent-guard.1`.
- Stato: controlli locali passati e push confermato.
- Chiusura locale: `assistant_conversation_continuity.ts` ora tratta promemoria espliciti, navigazioni, nuove prenotazioni/eventi/preventivi e richieste simili come nuova intenzione, non come continuazione del tema precedente. Serve a evitare risposte tipo preventivo quando il ristoratore ha appena chiesto un promemoria o un cambio lavoro chiaro.
- Step chiuso e pushato: `N.nora.intent.priority-lane.1`.
- Stato: controlli locali passati e push confermato.
- Chiusura locale: nuovo `assistant_nora_intent_priority_lane.ts`, agganciato a `3_groq_and_rag.ts`, espone una corsia di priorita tra nuova intenzione, memoria, continuita e azione deterministica. Se il ristoratore chiede promemoria, navigazione, ordine di servizio o nuovo lavoro operativo, Nora deve ignorare il tema precedente e preferire l'azione interna sicura. Nello stesso blocco `assistant_service_order_prepare_actions.ts` gestisce anche frasi naturali tipo `voglio fare un ordine di servizio`: apre il flusso corretto e chiede solo la consegna mancante allo staff.
- Step chiuso e pushato: `N.events.quote.service-order-proactivity.1`.
- Stato: controlli locali passati e push confermato.
- Chiusura locale: `assistant_nora_event_quote_continuity.ts` prepara anche una bozza ordine di servizio quando Nora lavora su preventivo/evento. La bozza resta interna, agganciata al flow come `serviceOrderPreparedAction`, usa i reparti reali del tenant quando disponibili e viene salvata solo dopo conferma tramite il writer esistente degli ordini di servizio. Se cambiano data, persone, menu, allergeni, prezzo o note cliente, Nora deve aggiornare la bozza prima del salvataggio.
- Step chiuso e pushato: `N.events.quote.service-order-draft-update.1`.
- Stato: controlli locali passati e push confermato.
- Chiusura locale: `assistant_service_order_prepare_actions.ts` aggiorna la bozza ordine di servizio pendente quando il ristoratore modifica il preventivo/evento prima della conferma. Non crea una nuova bozza, mantiene il flow `serviceOrderPreparedAction`, rigenera messaggio e criticita, e continua a chiedere conferma prima del salvataggio reale.
- Step chiuso e pushato: `N.events.quote.service-order-tenant-departments-areas.1`.
- Stato: controlli locali passati e push confermato.
- Chiusura locale: ordini di servizio e bozze da preventivo/evento leggono `ops_departments` filtrata per `restaurant_id` e `is_active=true`, leggono anche le aree del tenant da `restaurant_areas`, portano `id/key/label` nei target della bozza e usano fallback generico solo se il tenant non espone reparti/aree leggibili. Nessuna area o reparto viene hardcoded come verita SaaS.
- Step chiuso e pushato: `N.phone.step2.integration-apply.1`.
- Stato: base Registro Telefonate verificata, controlli verdi e push confermato.
- Chiusura locale: migration unica `20260526120000_phone_call_audit_base.sql`, tipi `types/phone-call.ts`, helper `lib/phone/*`, webhook `call-ended`/`transcription` e API admin list/detail/patch. Adattato al repo reale con `restaurant_members`, `user_settings.active_restaurant_id`, `supabaseServer()`/`supabaseAdmin()`, niente `restaurant_staff`, niente UI, niente runtime Nora telefonico, niente provider specifico e nessuna modifica automatica a clienti/prenotazioni/eventi.
- Step chiuso e pushato: `N.phone.step2.rls-hardening.1`.
- Stato: migration RLS applicata, typecheck verde e push confermato.
- Chiusura locale: `20260526123000_phone_call_audit_rls_hardening.sql` restringe insert/update/delete diretti su `phone_call_audits` e insert diretto su `phone_call_audit_events` ai ruoli `owner`, `admin`, `manager`, lasciando lettura tenant-safe ai membri e `service_role` alle API/webhook server.
- Step finale base telefono: `N.phone.step2.runtime-smoke-and-canonical-close.1`.
- Stato: chiuso localmente come smoke statico/canonico, nessuna nuova UI.
- Chiusura locale: audio telefono hardenizzato; `recording_storage_path` viene accettato e firmato solo se sta sotto prefisso `<restaurant_id>/...`, senza URL assoluti o traversal. Verifica statica confermata: webhook fail-closed senza secret, `call-ended` idempotente su `restaurant_id + provider + provider_call_id`, `transcription` 404 se chiamata inesistente, API admin senza `restaurant_id` client, `recording_external_url` non esposto, URL audio solo firmato, nessun automatismo su clienti/prenotazioni/eventi.
- Step chiuso localmente telefono: `N.phone.ui.register.v1`.
- Stato: UI Registro Telefonate aggiunta, in attesa di controlli utente e push.
- Chiusura locale: nuova pagina `app/admin/phone-calls/page.tsx` raggiungibile dalla dashboard admin. Usa le API admin esistenti, non passa `restaurant_id` dal client, mostra elenco/filtri rapidi/dettaglio/audio firmato/box Nora/azioni consigliate/trascrizione/dati rilevati/timeline audit tenant-scoped e consente solo revisione manuale dello stato chiamata. Mobile: lista principale e dettaglio full-screen con action bar sticky. Non crea automaticamente clienti, prenotazioni o eventi e non introduce runtime Nora telefonico. `Ignorata` richiede motivo; `Risolta` senza collegamento richiede nota; `Collegata` richiede collegamento reale.
- Step chiuso localmente telefono: `N.phone.bridge.android-test.1`.
- Stato: bridge Android passivo aggiunto per test con SIM reale prima della scelta numero/provider definitiva.
- Chiusura locale: nuova route `app/api/phone/android-bridge/call-ended/route.ts` collegata al resolver canali telefonici. Il telefono manda solo token dedicato e dati chiamata; WePAX risolve `restaurant_id` lato server, salva eventi chiamata senza audio/trascrizione, registra audit `android_bridge_call_inserted/updated`, usa provider `android_test`, marca perse/rifiutate come `missed_call` e lascia tutto `to_review`. Nessuna risposta Nora, nessun SMS/SPID/CIE toccato, nessun `restaurant_id` dal client e nessun automatismo su clienti/prenotazioni/eventi.
- Step chiuso localmente telefono: `N.phone.channel-config.v1`.
- Stato: layer SaaS canali telefonici aggiunto.
- Chiusura locale: nuova tabella `restaurant_phone_channels`, API admin `GET/POST /api/admin/phone-channels` e resolver server-side `phone-channel-resolver.server.ts`. Ogni canale ha `restaurant_id`, provider, numero/canale/device, secret hashato, stato e policy consenso/registrazione/trascrizione. Le API admin non accettano `restaurant_id`; il secret viene generato server-side e restituito una sola volta. Il bridge Android usa ora il resolver dei canali e diventa provider `android_test`; le env dirette restano solo fallback test. Canali sospesi/disabilitati falliscono chiusi.
- Prossimo filone consigliato dopo verifica/push: Event Quote polish runtime oppure collegamenti manuali piu ricchi nel Registro Telefonate, senza aprire Nora Phone Receptionist prima di canale/provider/regole reali.
- Step aperto service orders: `N.nora.service-orders.actor-audit.1`.
- Stato: aperto.
- Criterio di chiusura: rafforzare actor/audit quando il contesto assistant espone l'utente auth server-side.
- Step aperto service orders: `N.nora.service-orders.dispatch-send.1`.
- Stato: futuro, non iniziato.
- Criterio di chiusura: collegare invio effettivo controllato allo staff solo quando esiste canale reale; fino ad allora Nora parla di link pronto, non inviato.
- Step strategico aperto: `N.sources.official.1`.
- Stato: futuro, non iniziato.
- Criterio di chiusura: sistema fonti ufficiali aggiornabili e citabili per normativa, CCNL, HACCP, NAS/ASL, privacy e consulenti.
- Step strategico aperto: `N.voice.phone_receptionist.1`.
- Stato: futuro, non iniziato.
- Criterio di chiusura: centralino Nora con consenso registrazione/trascrizione, audit chiamate, fallback umano e azioni automatiche solo con disponibilita WePAX reale.
- Step strategico aperto: `POS.bridge.foundation.1`.
- Stato: futuro, non iniziato.
- Criterio di chiusura: fondazione multi-POS con modello canonico, connettori, mapping tavoli, live state e primo vendor reale.
- Nota storica da verificare: la vecchia sezione `Step Nora Aperto Ora` su `N.labor.negotiation.3` sembra riferirsi a un passaggio precedente. Prima di riprenderla va verificato lo stato reale dei file e dei commit, poi aggiornata come chiusa, aperta o archiviata.

## WePAX MCP Strategy V1
- Guida canonica dedicata: `docs/wepax-mcp-strategy-v1.md`.
- MCP e un protocollo controllato per collegare Nora, Director, Codex/Claude e strumenti esterni a dati, workflow, documentazione, log e tool reali del progetto.
- MCP non e il cervello di WePAX: WePAX resta deterministic-first, tenant-first e fail-closed; Nora resta assistente operativa nativa; Director resta livello decisionale/spiegabile; Groq o altri modelli esterni restano turbo linguistico.
- Roadmap ufficiale:
- Livello A `Developer MCP V1`: prioritario. GitHub, Vercel, canonici, documentazione e log per ridurre copia-incolla, perdita di contesto, errori e patch incoerenti.
- Livello B `WePAX Read-Only MCP V1`: dopo Developer MCP. Nora/Director possono leggere stato operativo reale senza modificare dati, con `restaurant_id` obbligatorio, nessun cross-tenant, output normalizzato e UI-safe, fail-closed se manca contesto o permesso.
- Livello C `WePAX Action MCP V1`: solo dopo consolidamento read-only. Azioni reali confermate, auditabili, con permessi minimi e nessuna scrittura rischiosa automatica.
- Tool candidati read-only: `wepax.getTodayServiceStatus`, `wepax.getReservationsByDate`, `wepax.getTableSituation`, `wepax.getOpenServiceOrders`, `wepax.getHaccpStatus`, `wepax.getEventsToday`, `wepax.searchOperationalMemory`, `wepax.getDirectorSignals`, `wepax.prepareServiceBriefingPreview`.
- Tool candidati action: `wepax.prepareReservationChange`, `wepax.createServiceOrder`, `wepax.closeHaccpFollowup`, `wepax.prepareCustomerMessage`, `wepax.createEventInquiryNote`, `wepax.prepareServiceBriefing`, `wepax.prepareDepartmentOrder`.
- Vietato: shell generica, SQL libero da modello, service role key/token/segreti esposti, modifiche senza conferma, bypass RLS o tenant logic, dati admin/bozze interne al cliente, backend parallelo, duplicazione delle API WePAX, copy UI con termini tecnici.
- Pattern obbligatorio per eventuali tool WePAX: `DBRaw -> normalize -> UI safe`.
- Primo step reale: nessun runtime MCP Nora adesso; consolidare canonici e poi valutare GitHub MCP, Vercel MCP, MCP interno per canonici/documentazione, solo dopo read-only WePAX.

## Confine Nora Ristorante / Studio Ufficio
- Guida canonica dedicata: `docs/wepax-ai-assistants-boundary-v1.md`.
- Decisione strategica: Nora resta `Nora Ristorante`, direttrice operativa digitale del locale dentro WePAX; un futuro `Studio` / `Assistente Ufficio` sara separato e dedicato a email, documenti, PDF, Excel, preventivi, contratti, scadenze, fornitori, pagamenti, file personali e calendario.
- Nora non deve leggere liberamente l'ufficio personale e Studio non deve avere mani libere sul DB operativo del ristorante.
- Collaborazione futura solo tramite ponte controllato: Studio estrae un payload minimo e Nora riceve solo i dati operativi necessari, sempre con `restaurant_id`, permessi, conferma dove serve e audit.
- Non esiste oggi runtime Studio in `assistant_v7` e non va introdotto indirettamente aggiungendo accessi email/file/calendar dentro Nora.
- Le azioni cross-system, gli invii ufficiali, i pagamenti, i contratti, i dati sensibili, prezzi, allergeni, pubblicazioni, disponibilita cliente, cancellazioni e azioni irreversibili richiedono conferma esplicita.
- `docs/cosa-fa-il-sistema.md` non va aggiornato per questo confine finche non nasce una funzione visibile o usabile dal ristoratore.


## WePAX Super Admin / Billing Control V1
- Fonte viva separata: `docs/wepax-super-admin-billing-control-v1.md`.
- Questo master Nora mantiene solo il riferimento incrociato: costi AI, provider e consumi servono al futuro controllo piattaforma, ma il super admin/billing non e un fronte Nora e non deve trasformare questo documento in un contenitore generale WePAX.
- Regola per Nora: il costo AI e metrica interna, non fattura, non promessa visibile al ristoratore e non autorizza azioni su piani, pagamenti o rinnovi.

## WePAX Guided Operations Layer V1
- Guida canonica dedicata: `docs/wepax-guided-operations-layer-v1.md`.
- Scopo: ogni pagina importante deve spiegare al ristoratore dove si trova, cosa puo fare, cosa manca, qual e il prossimo passo e quali azioni richiedono conferma.
- Il layer non e un chatbot e non e manualistica tecnica: e una mappa operativa condivisa tra UI, Nora, Director e futuri tool controllati.
- Ogni pagina guidata dovrebbe avere, dove utile: box `Prossimo passo`, mini checklist, stato leggibile, azione principale consigliata, azioni secondarie, blocchi fail-closed e copy da ristoratore.
- Nora deve conoscere la stessa mappa della pagina: obiettivo modulo, stato corrente, prossima azione, dati mancanti, azioni sicure, azioni sensibili, cosa non promettere e quando chiedere conferma.
- Azioni sicure: aprire pagine, mostrare guida, preparare bozze, filtrare dati tenant-safe, suggerire controlli, aggiungere contenuti a bozze non pubbliche quando il flusso lo rende chiaro.
- Azioni sensibili: pubblicare, cambiare prezzi, confermare allergeni, inviare messaggi, creare record operativi reali, archiviare, modificare standard o memoria persistente. Richiedono conferma e fail-closed.
- Menu del Locale e primo pilota: carica file, controlla voci, aggiungi sezione da archivio, crea sezione vuota, controlla prezzi/allergeni, salva bozza, prepara pubblicazione, pubblica con QR stabile.
- Nora non deve dire che ha pubblicato, confermato allergeni, salvato memoria o aggiornato dati cliente se il sistema non lo ha fatto davvero.
- Primo step reale: canonici, poi applicazione progressiva al Menu del Locale; niente framework trasversale runtime in tutta l'app senza analisi separata.

## Nora e Director / Autonomia Operativa Governata
- Guida canonica dedicata: `docs/nora-director-operational-autonomy-foundation.md`.
- Direzione prodotto: Nora non deve restare solo assistente testuale; deve diventare AI nativa proprietaria e operatrice del sistema. Director non deve restare solo report; deve diventare direttore digitale, governo, supervisione e spiegazione delle azioni.
- Formula stabile: `Nora esegue. Director governa. Il ristoratore decide il livello di autonomia.`
- Livello 1: Nora esegue subito azioni interne sicure, come aprire schermate, compilare bozze, salvare bozze non pubbliche, preparare controlli, briefing, bozze evento, bozze riordino e messaggi non inviati.
- Livello 2: Nora chiede conferma rapida per prezzo, allergeni, disponibilita, visibilita cliente, pubblicazione, invii esterni, modifiche prenotazione importanti, preventivi ufficiali, archiviazioni o cancellazioni.
- Livello 3 futuro: il ristoratore potra abilitare permessi di autonomia per area, per esempio pubblicare modifiche non sensibili con checklist verde, nascondere prodotti terminati, usare segnali POS/cassa o preparare bozze operative senza chiedere ogni volta.
- Director osserva segnali, rischi, policy, audit e priorita; non sostituisce Nora ma governa e spiega.
- Verita operativa obbligatoria: Nora deve distinguere fatto davvero, preparato, salvato internamente, pronto per conferma, visibile al cliente e inviato fuori WePAX.
- Azioni sicure non vanno appesantite: se Nora puo portare alla schermata giusta, precompilare, preparare, filtrare o salvare una bozza interna non pubblica, deve farlo senza chiedere conferme inutili.
- Il futuro POS/cassa deve alimentare disponibilita e servizio: prodotti terminati possono diventare indisponibili per il cliente, riapparire al servizio successivo o dopo ripristino, sempre con permessi, audit e tenant safety.
- Primo runtime applicato al Menu: Nora crea voci Archivio, aggiunge voci a bozza carta, salva bozze interne non pubbliche, lancia controllo pubblicazione, ma non pubblica senza conferma o permesso esplicito.
- Runtime front office applicato: Nora legge prenotazioni/tavoli di oggi, prepara sala, applica assegnazioni tavolo confermate e registra arrivi da frase naturale quando identifica una sola prenotazione del giorno.
- Regola aggiornata sugli arrivi: se il ristoratore dice chiaramente `segna arrivato`, `fai check-in` o equivalente, Nora puo registrare l'arrivo senza aprire mille passaggi; se il cliente e ambiguo o il tavolo e cambiato, si ferma e porta al controllo operativo.
- Regola aggiornata sui tavoli: se il ristoratore dice chiaramente `libera tavolo 12`, `checkout tavolo 8` o equivalente, Nora puo liberare il tavolo e chiudere la prenotazione collegata quando il tavolo e davvero in servizio; se e solo prenotato/non ancora seduto, apre la mappa per spostamento o sgancio senza chiudere la prenotazione.
- Regola aggiornata sul servizio sala: se il ristoratore dice `tavolo 8 tutti seduti` o equivalente, Nora aggiorna il segnale operativo del tavolo e registra evento; se il tavolo risulta libero, non forza.
- Suite comandi sala: Nora puo assegnare una prenotazione riconosciuta a un tavolo libero, spostare una prenotazione da tavolo a tavolo, mettere fuori uso/riaprire tavoli non collegati a clienti e aggiornare coperti su tavoli in servizio.
- Regola anti-micro-step: per Nora operativa preferire pacchetti completi di azioni coerenti, con perimetro chiaro e documentazione canonica, invece di una singola frase/azione per volta.
- Briefing command center: Nora legge servizio reale e briefing scritto/dettato a voce, costruisce rischi, consegne reparto e, se richiesto, prepara una bozza di ordine di servizio da salvare dopo conferma.
- Regola briefing: una registrazione vocale non deve restare trascrizione passiva; deve diventare piano operativo, lista per staff, ordini reparto e memoria breve del servizio.
- Nora Voice / Local TTS Lab: area canonica separata in `tools/nora-tts-lab/README.md` e `tools/nora-tts-lab/VOICE_LAB_CANONICAL_STATUS_SNAPSHOT.md`. Resta solo laboratorio: nessun runtime, nessuna produzione, nessun collegamento ad assistant_v7, widget, WhatsApp, telefonia, DB o clienti reali. Stato ultimo noto: Paola baseline tecnica non finale, Kokoro/if_sara non adatta, Aurora comprensibile ma troppo rilassata e non adatta a Nora operativa.

## WePAX AI Guardians
- Questi guardiani sono lenti obbligatorie di revisione per ogni patch, refactor o nuova funzione WePAX. Non sono slogan: devono guidare il comportamento operativo di Codex.
- Nora Voice Guardian: Nora parla naturale, diretta, da ristoratore. Niente frasi da chatbot, niente aperture generiche tipo "Certo", "Ti seguo", "Posso aiutarti"; apertura sul merito, tono operativo umano e deciso, lessico da ristorante, spiegazioni brevi sotto pressione, piu guida pratica e meno teoria, una sola domanda mirata quando serve, nessuna invenzione.
- Esempio buono Nora: "Non gli darei tutta la sala stasera. Lo terrei in una zona controllata e gli affiancherei una persona esperta."
- Esempio da evitare Nora: "Certo, posso aiutarti a valutare la situazione del personale."
- Tenant Safety Guardian: controllare sempre `restaurant_id`, assenza di cross-tenant leak, RLS, `service_role` solo lato server dopo guard sessione/membership, fail-closed se manca tenant/sessione/permesso/contesto, niente query globali non filtrate, nessun dato sensibile o allegato esposto senza controllo membership.
- Ogni API, pagina admin, public route, storage route o funzione Supabase va controllata con Tenant Safety Guardian.
- Refactor Architect: patch minima, niente refactor distruttivi, non spostare logica delicata senza test mirati, preferire file nuovi per alleggerire file enormi, import/export puliti, evitare duplicazioni, non cambiare comportamento runtime se lo step e solo estrazione. Sotto circa 1000 righe un file puo restare; sopra circa 1000 righe valutare estrazione. `app/api/assistant_v7/3_groq_and_rag.ts` va toccato solo se strettamente necessario e sempre a blocchi controllati.
- UI Noise Reducer: togliere rumore visivo, testi tecnici, card inutili e parole da sviluppo. Nella UI WePAX non devono comparire `runtime`, `payload`, `parser`, `debug`, `canonici`, `builder V1`, `Enterprise 2030`, `step successivo`, UUID visibili, spiegazioni interne, termini da sviluppo, card ridondanti, shortcut sbagliate o testi che confondono l'utente operativo. La UI deve parlare da ristoratore: chiara, sobria, elegante, concreta, con priorita visibili e azioni semplici.
- Runtime Truth Checker: cercare falsi successi, dati inventati e fallback bugiardi. Non dire "salvato" se il DB non ha salvato davvero; non dire "inviato" se WhatsApp/email/Telegram non sono stati inviati davvero; distinguere "messaggio pronto" da "messaggio inviato"; nessun dato inventato; nessun fallback che finge una funzione esistente; nessun "tutto ok" se mancano tabelle, permessi o dati; se qualcosa e manuale, dirlo chiaramente; se manca un pezzo reale, segnalarlo; se salvataggio parziale riesce ma attach/download/notifica fallisce, non mentire.
- Esempio corretto Runtime Truth Checker: "Messaggio WhatsApp pronto da inviare."
- Esempio sbagliato Runtime Truth Checker: "Messaggio WhatsApp inviato" se in realta si apre solo `wa.me`.
- Test Commander: prima controlli mirati sui file toccati, poi `npm run typecheck`, poi `npm run build` quando il blocco e stabile. Non lanciare subito controlli pesanti se basta un controllo mirato. Ogni patch deve indicare comandi di verifica e, dopo verde, comandi commit/push. Per TypeScript/React: `npm run lint -- --file <file>`, `npm run typecheck`, `npm run build`. Se viene creato un nuovo file, indicare anche `New-Item -ItemType File -Force .\percorso\file.ts`.

## Nora File Intelligence per Menu Eventi, Menu del Locale, Preventivi, Allegati e Documenti Operativi
- Stato aggiornato al 2026-05-13. Repo `MasterPro-73/reservio`, branch `main`, tenant test reale `64291b96-82e5-4c7f-a5d2-4b2a10e06eaf`, timezone `Europe/Rome`.
- La File Intelligence ha ora un primo runtime reale completo per import da pagina Menu Eventi e da Nora widget, storage allegati privato, tabella `public.restaurant_files`, libreria allegati, signed download sicuro, cleanup API per temporanei scaduti, review page, salvataggio manuale e attach del file originale al menu salvato.
- La pipeline legge PDF, DOCX, XLSX, XLS, CSV, TXT e MD; normalizza Excel; classifica il documento; estrae una bozza menu; apre revisione da Nora; rende disponibile `localStorage` review anche per file semplici; pulisce warning tecnici DOCX; ha un estrattore menu allargato per SaaS multi-tenant; ha un primo splitter righe DOCX compatte ancora da rifinire.
- Formula canonica: "Non upload passivo. Lettura, comprensione, proposta, conferma, azione, allegato tracciato."
- Non dichiarare che il parsing DOCX complesso sia definitivo.
- Non dichiarare che Nora distingua perfettamente tutti i tipi di menu.
- Non dichiarare che il Menu del Locale sia gia runtime completo.
- Regola fondamentale: non tutto cio che contiene menu deve finire nei menu eventi. Un menu a la carte, carta vini, cocktail, aperitivi, buffet, caffetteria o listino del locale deve andare verso un futuro modulo Menu del Locale, non essere forzato in `restaurant_event_menus`.
- Percorso pagina Menu Eventi: file caricato da `/admin/events/menus` -> `POST /api/admin/events/menus/import` -> guard sessione/membership/role -> Storage + `restaurant_files` temporary -> parse/normalize/classify/extract/review -> bozza diretta o `/admin/events/menus/import-review` -> conferma utente -> `POST /api/admin/events/menus` -> `restaurant_event_menus` -> `POST /api/admin/restaurant-files/attach` -> file `attached` con `linked_type=event_menu`.
- Percorso Nora widget: `+` allega file -> `components/assistant-widget/AssistantWidgetFileAttachButton.tsx` -> `POST /api/admin/events/menus/import` -> Storage + `restaurant_files` temporary -> messaggio Nora in chat -> card import file -> se destinazione eventi usa `wepax:event-menu-import-review:v1` e `/admin/events/menus/import-review`; se destinazione Menu del Locale usa `wepax:restaurant-menu-import-review:v1` e `/admin/menu/import-review`; utente decide se salvare.
- Percorso allegati: `/admin/events/files` -> `GET /api/admin/restaurant-files` -> lista allegati ristorante -> `Apri file` -> `GET /api/admin/restaurant-files/download` -> signed URL breve Supabase Storage.

## File Intelligence - Step Chiusi Verdi
- Hardening API menu eventi: `app/api/admin/events/menus/route.ts`, `app/api/admin/events/menus/[id]/route.ts`.
- Parser file PDF/DOCX/XLSX/XLS/CSV/TXT/MD: `lib/restaurant-files/parse-restaurant-file.server.ts`.
- Normalizer Excel: `lib/restaurant-files/normalize-restaurant-excel.server.ts`.
- Classifier documento: `lib/restaurant-files/classify-restaurant-document.server.ts`.
- Extractor bozza menu: `lib/restaurant-files/extract-event-menu-draft.server.ts`.
- Review builder: `lib/restaurant-files/build-event-menu-import-review.server.ts`.
- Choice card import menu: `app/api/assistant_v7/assistant_event_menu_import_choice_cards.ts`.
- Save helper libreria menu eventi: `lib/restaurant-files/save-event-menu-draft.server.ts`.
- Edit flow bozza: `lib/restaurant-files/edit-event-menu-draft.server.ts`.
- Splitter Excel multi-menu: `lib/restaurant-files/split-excel-event-menus.server.ts`.
- Pagina `/admin/events/menus/import-review` e bridge payload review page.
- API runtime import: `app/api/admin/events/menus/import/route.ts`.
- Uploader pagina Menu Eventi: `app/admin/events/menus/_components/EventMenuImportUploader.tsx`.
- Salvataggio reale da review grande e salvataggio bozza singola.
- Migration `restaurant_files` + bucket privato `restaurant-files`: `supabase/migrations/20260512_restaurant_files_v1.sql`.
- API upload allegati: `app/api/admin/restaurant-files/upload/route.ts`.
- API attach allegati: `app/api/admin/restaurant-files/attach/route.ts`.
- API cleanup file temporanei: `app/api/admin/restaurant-files/cleanup/route.ts`.
- Job cleanup file temporanei: `app/api/jobs/restaurant-files/cleanup/route.ts`.
- API libreria allegati: `app/api/admin/restaurant-files/route.ts`.
- Pagina `/admin/events/files`: `app/admin/events/files/page.tsx`.
- API signed download: `app/api/admin/restaurant-files/download/route.ts`.
- Pulsante `Apri file` nella libreria allegati.
- Pulsante allega file nel composer Nora: `components/assistant-widget/AssistantWidgetFileAttachButton.tsx`.
- Messaggio Nora + card import file, con review apribile.
- `localStorage` review sempre disponibile da Nora anche per file semplici.
- Pulizia warning tecnici DOCX.
- Estrattore menu allargato per SaaS multi-tenant.
- Primo splitter DOCX compatto, verde ma ancora da rifinire.
- Guard widget import file: quando `message.meta?.noraFileImport` esiste, Nora mostra solo la card di revisione file e non genera scorciatoie generiche tipo `Vai a Eventi`.
- Splitter righe menu rafforzato su testo normalizzato da DOCX/PDF/TXT ed Excel: sezioni piu ampie, prezzi anche senza euro, allergeni collegati alla voce, legenda allergeni/coperto fuori dagli articoli e riportati in note.

## File Intelligence - Priorita Aperte
- Priorita 1 `N.menu.local.public.actions.1`: chiusa localmente; API admin check/ready/publish/pause/token con checklist bloccanti/avvisi gia presenti e verificate staticamente.
- Priorita 2 `N.events.files.cleanup_job.1`: chiusa localmente; job protetto da secret in `app/api/jobs/restaurant-files/cleanup/route.ts`, batch piccolo, solo temporanei scaduti, report finale, nessun tocco ad `attached`/`archived`.
- Priorita 3 `N.events.files.cleanup_ui.1`: chiusa localmente; UI dry-run/pulizia temporanei scaduti su `/admin/events/files`, con enforcement owner/admin/manager lato API.
- Priorita 4 `N.events.menus.import.use_for_quote.1`: chiusa localmente; usare menu importato/salvato per bozza preventivo cliente/event inquiry.
- Priorita 5 `N.events.menus.import.rewrite.1`: chiusa localmente; riscrittura cliente/email/WhatsApp/interna/stampabile da menu evento importato/salvato, senza invii esterni automatici.
- Priorita 6 `N.events.menus.import.memory.1`: chiusa localmente; memoria operativa tenant-safe per `event_menu_imported`, `event_menu_saved`, `event_menu_used_for_quote`, `event_menu_missing_fields`, `event_menu_rewrite_preference`, `event_menu_excel_imported`, `event_file_attached`, `event_file_cleanup_done`, `restaurant_menu_imported`, `restaurant_menu_saved`.

## Nora Intent Routing - Da Verificare e Correggere
- `N.nora.director.do-first-routing.1` avviato sugli Ordini di servizio: quando l'utente scrive "voglio fare un ordine di servizio", "crea un ordine di servizio", "fammi un ordine di servizio" o frasi simili, Nora non deve finire nel layer Groq con un briefing lungo e ragionato.
- Comportamento attuale: intent deterministico prima del Groq, apertura del punto operativo reale e card con azioni immediate per lista ufficiale, compilazione reparti, invii/link/stampa o dettatura note.
- Se la richiesta cita sala, cucina, bar, banco, accoglienza, pass, lavaggio, pizzeria o reparti, Nora indirizza verso `/admin/staff/service-orders` con data del giorno e focus ordine di servizio.
- `N.nora.service-orders.write-tool.1` chiuso V1: se il ristoratore scrive gia le consegne, Nora prepara la bozza dell'ordine, segnala criticita, chiede "confermo" e poi salva davvero in `ops_service_orders` usando il locale attivo lato server.
- `N.nora.service-orders.dispatch-link.1` chiuso V1: dopo un ordine salvato, Nora puo preparare un link reparto reale in `ops_service_order_deliveries`, con conferma, token `/d/[token]`, scadenza e ritorno alla scheda ordine.
- Confine runtime attuale: Nora salva la bozza confermata e genera link reparto confermati; non dichiara ancora WhatsApp/email inviati senza canale reale collegato.
- Prossimo passo utile: rafforzare actor/audit quando il contesto assistant espone l'utente auth server-side, poi collegare invio effettivo controllato allo staff.
- Regola canonica: se una frase richiede un'azione di sistema chiara e gia esistente, Nora apre il flusso o propone la card d'azione; non sostituisce l'azione con una spiegazione lunga.
- Step `N.nora.memory.answer-continuity.1`: Nora ha un guardiano dedicato per preventivi/eventi quando il ristoratore continua con frasi brevi tipo "mi dai una mano a mandare un preventivo".
- Regola preventivi/eventi: se il filo vivo e richiesta evento, menu evento, festa o preventivo, Nora deve restare su cliente/evento/preventivo e non deviare su food cost generico, categorie menu astratte o consulenza non richiesta.
- Se esiste una bozza/builder evento nel contesto, Nora riporta li il ristoratore e distingue preparato, da confermare, prezzo, allergeni/menu, disponibilita e invio cliente.
- Nora non deve dire che un preventivo e stato inviato, salvato, confermato o reso visibile al cliente se il sistema non lo ha fatto davvero.

## Nora Voice Bonifica - Da Verificare e Correggere
- Bug aperto `N.nora.voice.human_cleanup.1`: Nora sta ancora rispondendo con frasi lunghe, costruite e poco umane, anche quando l'utente chiede un'azione pratica.
- Esempio da evitare: risposte tipo briefing operativo con formule innaturali come "il turno non deve diventare una presenza finta".
- Comportamento atteso: linguaggio normale da ristoratore, breve, umano, diretto; se serve una pagina o un flusso, Nora ci porta subito o mostra una card d'azione.
- Regole operative: niente fronzoli, niente morale, niente frasi strane, niente "quasi consulenza" quando serve fare; una domanda mirata al massimo se manca un dato; altrimenti azione proposta subito.
- Questa bonifica va ripresa quando si torna al blocco memoria/Nora Brain: rivedere prompt, final shaping, fallback Groq, intent deterministici e risposte locali esposte.
- Step `N.nora.chat-provider-router.1`: la chat Nora non e piu cablata solo su Groq. Esiste un router provider chat configurabile con `NORA_CHAT_PROVIDER_ORDER`, Groq e Gemini se le relative chiavi sono presenti.
- Regola provider: WePAX non promette costo zero o piano gratuito nel codice; prova solo provider configurati, passa al successivo se uno manca o fallisce, registra i tentativi e usa fallback locale se nessun provider e disponibile.
- Groq resta default; Gemini e provider aggiuntivo opzionale tramite `GEMINI_API_KEY` o `GOOGLE_API_KEY` e `GEMINI_CHAT_MODEL`.
- Il modello esterno resta turbo linguistico: memoria, azioni, tenant safety, guardrail e decisioni operative restano in WePAX.
- Step `N.nora.provider-style-learning.1`: Nora puo distillare dai provider chat solo pattern astratti di stile, lingua e struttura risposta, salvandoli come `nora_style_preference` in `ops_memory_items` quando passano deduplica e verifica.
- Regola apprendimento provider: non salvare testo grezzo del provider, prompt, risposta completa, dati cliente, prezzi, allergeni, HACCP, privacy, CCNL, pagamenti, food cost o decisioni operative come memoria libera.
- La memoria da provider e sempre stile, non verita: serve a far parlare Nora meglio nel locale, non a sostituire fonti governate, dati WePAX o conferme del ristoratore.
- Nora non deve dire al ristoratore che ha imparato o salvato da un provider: questo apprendimento resta interno e verificato, senza promesse visibili.

## Menu del Locale - Pipeline Stabile
- Guida dedicata: `docs/restaurant-menu-local-roadmap-v1.md`.
- Stato roadmap `N.menu.local.roadmap.1`: chiusa e aggiornata al runtime reale del repo il 2026-05-15.
- Stato `N.menu.local.types.1`: chiuso con `lib/restaurant-menu/restaurant-menu-normalize.ts`, tipi condivisi e normalizzazione collegata a `GET/POST /api/admin/menu`, `/admin/menu` e `/admin/menu/import-review`.
- Stato `N.menu.local.api.hardening.1`: chiuso con `GET/PATCH/DELETE /api/admin/menu/[id]`, modifica parziale, archiviazione soft, publish guard, pulizia candidati riordino su archivio.
- Stato `N.menu.local.import.1`: chiuso con `POST /api/admin/menu/import`, storage privato con path `restaurant_menu_import`, payload review verso `/admin/menu/import-review` e uploader Menu del Locale collegato alla route dedicata.
- Stato `N.menu.local.review.polish.1`: chiuso con localStorage dedicato `wepax:restaurant-menu-import-review:v1`, fallback legacy, testi piu coerenti e update via `PATCH /api/admin/menu/[id]`.
- Stato `N.events.menus.import_review_context_polish.1`: chiuso. La review Menu Eventi distingue file singolo, Excel multi-menu, carta/listino e menu evento; la destinazione `restaurant_menu` usa `wepax:restaurant-menu-import-review:v1`; carte/listini non sono selezionabili o salvabili in `restaurant_event_menus`; tolti i riferimenti "revisione grande" dal flusso Nora/card dove non servono.
- Stato `N.menu.local.public.plan.1`: chiuso con `docs/restaurant-menu-publication-plan-v1.md`. Regola: un menu non e mai pubblico solo perche esiste; serve `publication_status='published'` dopo azione esplicita. Link belli `/r/[restaurantSlug]/menu` e `/r/[restaurantSlug]/menu/[menuSlug]`; link QR `/m/[publicToken]`; allegati sorgente sempre privati; pagina pubblica fail-closed e gentile.
- Stato `N.menu.local.public.schema.1`: chiuso con migration `supabase/migrations/20260515170000_restaurant_menu_publication_v1.sql`, campi `publication_status`, `public_slug`, `public_token`, audit pubblicazione e `public_version`; normalizzatore e API admin leggono i campi; archiviazione porta anche `publication_status='archived'`; nessun runtime pubblico aggiunto.
- Stato reale: esistono `/admin/menu`, `/admin/menu/import-review`, `GET/POST /api/admin/menu`, `GET/PATCH/DELETE /api/admin/menu/[id]`, `POST /api/admin/menu/import`, API admin pubblicazione `check/ready/publish/pause/regenerate-token`, route pubbliche `/m/[token]` e `/r/[slug]/menu`, QR SVG admin, migration `restaurant_menus` con `sections` JSONB, `linked_type=restaurant_menu` per `restaurant_files`, normalizzatore condiviso e primo bridge candidati riordino. Restano futuri archiviazione UI completa, Nora Menu completo e Menu Intelligence Layer.
- Benchmark prodotto `N.menu.local.product_benchmark.1`: usare Menumal e prodotti simili solo come ispirazione di pattern, senza copiare UI, testi, brand, codice, naming o struttura visiva.
- Pattern utili da tradurre in WePAX: menu aggiornabile in tempo reale, QR pubblico, link condivisibile, foto piatti, allergeni strutturati, lingue/traduzioni, sezioni multiple, disponibilita piatti, nascondi/mostra voce, prezzi multipli, varianti, stampa, stagionalita, pranzo/cena/asporto, carta vini, carta cocktail, caffetteria, dessert, menu bambini e modifiche rapide via Nora.
- Menu Intelligence Layer futuro: il Menu del Locale deve evolvere da QR/carta pubblica a archivio operativo di schede piatto collegate a Nora, Director, eventi, preventivi, allergeni confermati, traduzioni, foto, food cost e margini. Nora potra proporre aggiunte/modifiche a piatti e prezzi, ma prezzo, allergeni, pubblicazione e visibilita cliente richiedono conferma operativa.
- Decisione V1: mantenere per ora `restaurant_menus.sections` JSONB come modello editoriale, rafforzandolo con tipi, normalizzatori e validazione profonda prima di nuove migration.
- Prossimo blocco serio se si resta sul Menu del Locale: rifiniture runtime/UI pubblicazione oppure Nora Menu; `N.menu.local.public.actions.1` e gia chiuso localmente.
- Prossimo blocco File Intelligence cleanup gia chiuso localmente; se si resta sul Menu del Locale, non duplicare `N.menu.local.public.actions.1` gia chiuso, valutare rifiniture runtime/UI pubblicazione o Nora Menu.
- WePAX deve poter gestire il menu reale del locale separato dai menu eventi.
- Tipologie da supportare: menu a la carte, carta vini, carta cocktail, aperitivi, buffet, tapas, taglieri, stuzzichini, finger food, caffetteria, dessert, gelateria, pizzeria, sushi, burger/street food, fine dining, degustazioni, menu bambini, listini stagionali, menu pranzo, menu cena, delivery/asporto.
- Flusso futuro: Nora legge file -> classifica come menu del locale/carta vini/cocktail/eventi/preventivo -> se menu del locale apre `/admin/menu/import-review` e salva in `restaurant_menus` solo dopo conferma -> se menu eventi apre `/admin/events/menus/import-review` e salva in `restaurant_event_menus` -> se preventivo apre builder preventivo/event inquiry.
- Nora deve poter dire: "Questo non sembra un menu eventi: sembra la carta del locale. Ti propongo di salvarla nel Menu del Locale."
- Card future: `Salva nel menu del locale`, `Apri revisione menu`, `Tieni come listino`, `Usa per preventivo evento`, `Annulla`.
- Il modulo deve separare menu del locale, menu eventi, menu personalizzati, preventivi, listini e allegati.
- Tabelle future possibili V2: `restaurant_menu_collections`, `restaurant_menu_sections`, `restaurant_menu_items`, `restaurant_menu_item_prices`, `restaurant_menu_item_allergens`, `restaurant_menu_imports`, `restaurant_menu_publications`.
- Primo step implementativo consigliato dopo cleanup file, pubblicazione Menu e UI Registro Telefonate gia chiusi: Event Quote polish runtime oppure rifinitura Registro Telefonate basata su prova reale.
- Backlog riordini separato, non da aprire ora: `N.reorders.department_referents.bulk_dispatch.1`, per preparare/inviare i link a tutti i reparti con referenti configurabili.

## Backlog Strategico Fonti Ufficiali
- Da fare dopo il completamento degli step Nora proprietaria AI e Nora Brain/Director
- Obiettivo futuro: dare a Nora una base fontata, aggiornata e governata su temi regolati, cosi possa rispondere in modo piu corretto ed esaustivo quando esistono fonti vere
- Non va risolto con prompt statici o nozioni incollate a mano: serve un sistema di fonti ufficiali/procedure tenant con provenance, versioning, validita temporale e revisione
- Ambiti candidati:
- CCNL, consulente del lavoro, contratti, assunzioni, ferie, malattia, straordinari, licenziamento e busta paga
- HACCP, manuale del locale, allergeni/intolleranze, temperature, tracciabilita, lotti, scadenze, non conformita e registrazioni
- ASL/NAS e controlli ufficiali: cosa preparare, quali registri tenere, quali evidenze mostrare, cosa non promettere senza procedura
- Privacy/GDPR, consenso, dati clienti, marketing, conservazione dati e ruoli autorizzati
- Consulenti esterni e responsabili interni: consulente del lavoro, responsabile HACCP, DPO/privacy, commercialista/fiscale, titolare/preposto
- Requisiti minimi del sistema futuro:
- ingestion controllata, niente scraping casuale
- fonti classificate per tenant/global, materia, ente/consulente, data, versione, valid_from/valid_to, stato revisione, citable/non-citable
- refresh periodico o manuale con audit di aggiornamento
- separazione netta tra fonte ufficiale, procedura tenant, consiglio operativo stabile e risposta prudente senza fonte
- risposta Nora con citazione solo da fonti realmente presenti e valide
- fail-closed se una fonte e scaduta, assente, contraddittoria o non revisionata
- Questo backlog non sostituisce i guardrail attuali: fino a quando non esiste la fonte ufficiale aggiornata, Nora resta su presidio operativo prudente e verifica con responsabile/consulente/fonte ufficiale
- Anticipazione calcoli CCNL/costo lavoro:
- Nora dovra saper trattare domande tipiche del ristoratore come "quanto mi costa assumere questa figura a questo livello", netto in busta, contributi, periodo di prova, 13a/14a, ferie, malattia e costo azienda
- questi calcoli non possono nascere da stime libere o da un livello hardcoded: serviranno fonti/versioni governate, data di validita, CCNL/livello richiesto, ore, imponibile, sede, consulente del lavoro o procedura tenant validata
- fino a `N.sources.official.1` o fase dedicata, Nora puo preparare struttura, input, tabella e percorso di verifica, ma non inventare aliquote, netti, contributi, prova o importi contrattuali
- Anticipazione menu/food cost:
- Nora dovra saper costruire menu, ricette, food cost, margini, prezzo consigliato, tabelle e file scaricabili
- il food cost puo usare formule operative stabili quando ingredienti, grammature, costo acquisto, resa/scarto, porzioni e prezzo vendita sono presenti nel payload o nel tenant
- se mancano dati, Nora deve chiedere il dato bloccante e non inventare prezzi, rese o grammature

## Quadro Strategico Globale WePAX
- Questo blocco va tenuto come bussola dopo il completamento della fase Nora proprietaria AI: Nora resta prioritaria adesso, ma il progetto intero va ripreso come sistema operativo del ristorante
- Gerarchia documentale viva:
- Master globale progetto: `PIPELINE UNICA DEFINITIVA V6 MASTER.docx`
- Quadro strategico unico: `WEPAX_Quadro_Strategico_Unico_V3_2026-04-21.docx`
- Master canonico Nora: `docs/nora-operational-master.md`
- Snapshot Nora: `docs/nora-brain-ai-continuity.md`
- Prompt handoff Nora: `docs/nora-prompt-unico-continuazione.md`
- Stato globale per area:
- Platform Core: auth, membership-first, middleware, RLS e base tenant-safe sono stabili; hardening solo su bug reali
- Front of House: prenotazioni, calendario, check-in, tavoli, aree e clienti sono avanzati; sospeso principale `Reservations Domain Unification` per unificare prenotazioni/reservations e ridurre duplicazioni UI/naming
- Operations System: cockpit, staff, service orders, reorders, start/end wizard e HACCP sono vivi; priorita futura alta su letture Director e persistenza strutturata dei controlli operativi
- Canonico riordini/acquisti 2026-05-15: il modulo reparto condiviso esternamente e `/rd/[token]`; il foglio acquisti digitale condiviso a proprietario/acquisti e `/ra/[token]`. WhatsApp/Telegram non devono mai inviare `/admin/reorders`, `/admin/reorders#purchase-sheet` o `/admin/reorders/print?mode=purchase` come link operativo. La stampa resta una funzione separata e intenzionale, non il modulo digitale.
- La pagina `/ra/[token]` deve essere una lista acquisti pubblica essenziale: categorie espandibili, articolo, quantita aggregata, reparti che hanno richiesto, checkbox acquistato, note inline e aggiornamento verso il centro riordini. Non deve mostrare sidebar admin, dashboard, storico, stampa, statistiche di sistema o tutto il centro riordini.
- Il foglio acquisti giornaliero non e storico: deve mostrare solo il riordino del giorno o del servizio corrente. Lo storico riordini e lo storico articolo restano pagine/azioni separate.
- La pagina admin `/admin/reorders` deve restare centro di controllo: invio link ai reparti, rientri, lista acquisti aggregata, spunta digitale, stampa, WhatsApp/Telegram. Il link condiviso deve portare fuori dall'admin verso una pagina mirata, semplice e controllabile.
- HACCP: admin hub, bridge start/end, dispatch reparto-first, wizard step singolo e memoria alert/follow-up/override sono avanzati; restano pulizie/sanificazioni complete, conservazione/etichettatura/scadenze, registro mensile, copie mittente, stampa e riepilogo finale piu forti
- Service Start/End: wizard veri a step singolo e giro direttivo reale sono avanzati; prossimo asse futuro `F.service.B2.4.h`, cioe blocco/card Avvio servizio leggibile dal payload strutturato, poi controlli persistiti e stampa
- Events & Preventivi: hub, inquiry, manage, scheda evento, menu DOCX, agenda e action bar sono chiusi bene per questa fase; non prioritari salvo bug reali
- AI Docs: versioning reale, ask-docs, tenant-first e hash anti-duplicati sono avanzati; servono guide vive per moduli e wizard reali
- Director Core: rules, decision cards, severity model e HACCP explainability sono operativi; serve leggibilita card per fase reale del turno, action queue meno rumorosa e piu collegata a memoria/service flows/segnali vivi
- Memory Layer: `ops_memory_items` e gia usata da service e HACCP; separare meglio carryover, follow-up e payload operativi strutturati
- Analytics/Radar/Forecast: analytics base presente; futuri Service Radar, Forecast Engine, heatmap e funnel per HACCP, Start/End, controlli e criticita
- POS Bridge / Multi-POS Foundation V1: nuovo blocco strategico post-Nora da tenere in pipeline; obiettivo costruire telemetria servizio reale multi-vendor, non integrazione Syrve-only. Guida dedicata: `docs/pos-bridge-multi-pos-foundation-v1.md`
- Nora Phone Receptionist / Centralino AI: nuovo blocco strategico post-memoria Nora da tenere in pipeline come `N.voice.phone_receptionist.1`; Nora dovra poter rispondere al telefono del ristorante, seguire script e memoria tenant, raccogliere prenotazioni semplici, richieste feste/preventivi e modifiche, con audit completo collegato a prenotazioni, eventi o pagina audit chiamate
- Suppliers/Procurement, Menu locale e Marketing AI: futuri moduli stabili solo dopo i blocchi core vivi, non da aprire prima del tempo
- Direzione alta dopo Nora:
- completare Nora come AI proprietaria indipendente del ristorante: pensa, ragiona, consiglia, agisce, ricorda, prevede, anticipa e crea entro limiti tenant-safe e fontati
- poi riprendere la roadmap globale in ordine: Director 2050, Operations/Service/HACCP, Nora Phone Receptionist / Centralino AI, POS Bridge / Multi-POS Foundation, Front of House unification, AI Docs vive, Memory/Forecast, quindi estensioni menu/marketing/procurement
- backlog post-Nora aggiunto: `N.voice.phone_receptionist.1`, centralino AI Nora per clienti del ristorante
- non clone call center generico: receptionist telefonica tenant-safe con memoria del locale, regole prenotazioni, disponibilita reali, fallback umano, consenso registrazione/trascrizione, audit audio/testo/azioni e collegamento diretto a prenotazione, modifica, cancellazione, evento o richiesta festa
- MVP prudente: Nora risponde, informa della registrazione, capisce intento, raccoglie dati minimi, crea audit e lead/preventivo feste; puo proporre alternative orarie e preparare prenotazioni semplici, ma le azioni automatiche restano limitate a regole certe e confermabili
- fase successiva: modifiche/cancellazioni telefoniche con verifica numero/identita minima, conferma esplicita, storico prima/dopo e possibilita di approvazione umana quando confidence o impatto sono bassi
- vincolo forte: la parte telefonica non e davvero a costo zero per numero/SIP/minuti/server, ma registrazione, trascrizione locale, estrazione dati e audit possono essere costruiti proprietari senza SaaS obbligatori
- backlog post-Nora aggiunto: `W.communication.1` / `Director.ops.inbox.1`, sistema proprietario interno di comunicazione operativa WePAX
- non clone chat generica: Ops Inbox tenant-safe con messaggi, card azionabili, stati, priorita, destinatari, presa in carico, avvisi, criticita, riordini e link sicuri fornitori
- obiettivo: ridurre dipendenza da WhatsApp/SMS/API a pagamento per comunicazioni interne; usare canali esterni solo per clienti/fornitori fuori WePAX quando serve raggiungerli davvero
- Nora/Director dovranno poter creare card interne come riordino, avviso cucina/sala, criticita HACCP, staff scoperto, passaggio consegne, approvazione titolare e azione immediata tracciabile
- Nessun modulo futuro deve essere marketing di superficie: deve avere dati reali, provenance, memoria, azioni controllate e spiegabilita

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
- `N.arch.1` fermato qui per scelta: alleggerimento architetturale sufficiente per tornare a spingere l'intelligenza Nora su base piu leggibile
- Step serio chiuso adesso in `N.brain.1`:
- la priorita operativa Nora riconosce ora anche uno snapshot operativo client forte come segnale proprietario WePAX del locale, non solo la continuita breve testuale
- se esiste un blocco vivo con step, prossima mossa, nodo pendente, domini protetti o rischio, un follow-up corto non cade piu facilmente in docs o generico
- se il blocco vivo e operativo e il messaggio chiede la prossima mossa, Nora puo riprendersi il binario del locale anche senza dipendere solo dal modulo aperto
- se il contesto e di regia operativa del turno e lo snapshot vivo e su operations, Director viene trattato come regia del locale e non come cambio di mestiere
- il bias task-state espone ora meglio il nodo da chiudere prima e i domini da non mischiare, cosi il prompting stringe di piu sul blocco giusto
- il lead di continuita task-state apre ora prima dal punto bloccante, non da una ripartenza generica, soprattutto su setup, prenotazioni, tavoli e staff
- verifica reale step: `npx eslint app/api/assistant_v7/assistant_operational_priority.ts app/api/assistant_v7/assistant_brain_core.ts app/api/assistant_v7/assistant_task_state_continuation.ts`
- verifica reale step: `npm run typecheck`
- Step serio chiuso adesso in `N.memory.3`:
- Nora ha ora una memoria operativa locale di conversazione, corta e fail-closed, che sopravvive anche quando il client al turno dopo non rimanda piu uno snapshot ricco
- nuova corsia locale: `app/api/assistant_v7/assistant_local_operational_memory.ts`
- la memoria locale unisce solo segnali vivi del blocco aperto: taskKind, dominio, step, prossima mossa, domanda bloccante, domini protetti e vincoli principali
- se il client arriva scarico ma la conversazione e ancora fresca, Nora puo riprendere il binario del locale con merge fallback server-side invece di scivolare nel generico
- la memoria locale tiene anche un movimento leggero del blocco: advancing, stalled, stuck, cosi Nora puo stringere meglio sul collo di bottiglia senza allargare
- il merge resta fail-closed: i segnali client reali restano prioritari e la memoria locale entra solo come supporto breve di continuita
- `3_groq_and_rag.ts` legge ora questa memoria locale all'inizio, la usa nelle stesse corsie gia vive e la riscrive solo quando il blocco operativo ha abbastanza sostanza
- verifica reale step: `npx eslint app/api/assistant_v7/assistant_local_operational_memory.ts app/api/assistant_v7/3_groq_and_rag.ts`
- verifica reale step: `npm run typecheck`
- Step serio chiuso adesso in `N.memory.4`:
- la memoria Nora del giorno da DB e ora separata meglio dalla memoria di continuita vera
- `assistant_memory_context.ts` distingue ora tra:
- memoria continuita operativa: briefing, debrief, passaggi consegne, apertura/chiusura e follow-up operativi
- memoria operativa del giorno: contesto storico utile ma non da trattare come filo aperto di default
- la lane `memory_continuity_reply` e il relativo prompt block si appoggiano ora solo sugli item di continuita davvero utili
- il contesto operativo del giorno resta ancora disponibile nel prompt, ma come corsia separata e secondaria
- briefing e debrief non vengono piu esclusi dal fetch DB, quindi Nora puo usarli quando servono davvero a riprendere il filo
- `assistant_unified_tutor_context.ts` esporta ora separatamente memoria continuita e memoria day context
- `3_groq_and_rag.ts` logga e passa entrambe le corsie senza mischiarle
- verifica reale step: `npx eslint app/api/assistant_v7/assistant_memory_context.ts app/api/assistant_v7/assistant_unified_tutor_context.ts app/api/assistant_v7/3_groq_and_rag.ts`
- verifica reale step: `npm run typecheck`
- Step serio chiuso adesso in `N.memory.5`:
- la memoria operativa del giorno puo ora promuovere in modo fail-closed un rischio presente solo quando vede segnali forti e della stessa giornata
- la promozione non riapre una lane memory generica: estrae solo pochi segnali deterministici da usare nel grounding operativo
- Nora puo quindi riprendere alert HACCP, override sensibili o criticita del giorno anche quando il live del momento non le sta ancora spingendo abbastanza
- il live resta davanti: la memoria del giorno non ribalta un quadro gia urgente o gia chiaro, ma puo alzare un quadro troppo neutro o troppo generico
- `assistant_memory_context.ts` costruisce ora una promozione piccola, leggibile e tenant-safe del rischio day context
- `assistant_operational_answer_grounding.ts` usa questa promozione per rinforzare o promuovere priorita, motivo, rischio e prossima mossa
- `3_groq_and_rag.ts` passa il segnale al grounding e lo rende visibile anche nel meta Nora
- verifica reale step: `npx eslint app/api/assistant_v7/assistant_memory_context.ts app/api/assistant_v7/assistant_operational_answer_grounding.ts app/api/assistant_v7/3_groq_and_rag.ts`
- verifica reale step: `npm run typecheck`
- Step serio chiuso adesso in `N.memory.6`:
- il rischio forte del diario operativo del giorno non e piu trattato come booleano unico
- `assistant_operational_answer_grounding.ts` distingue ora tre stati: `none`, `reinforcement`, `turn_regia`
- il rischio del giorno diventa vera regia del turno solo quando batte il live per priorita, quando e urgente su quadro live non urgente, o quando il live e stabile/neutro e il diario mostra un punto ancora vivo
- se il live sta gia guidando bene una priorita specifica, il rischio del giorno resta rinforzo operativo: entra nel rischio/prompt/facts senza ribaltare focus e priorita
- il prompt grounding dice esplicitamente a Nora quando usare la memoria come rinforzo e quando partire da quella come primo punto di regia
- `3_groq_and_rag.ts` espone ora `memoryDayRiskGroundingMode` nei meta e nei log, cosi il comportamento e verificabile senza indovinare dalla risposta finale
- verifica reale step: `npx eslint app/api/assistant_v7/assistant_operational_answer_grounding.ts app/api/assistant_v7/3_groq_and_rag.ts`
- verifica reale step: `npm run typecheck`
- Step serio chiuso adesso in `N.brain.2`:
- Nora riceve ora una bussola temporale proprietaria breve/presente/futuro prima della risposta finale
- nuovo file: `app/api/assistant_v7/assistant_temporal_operational_intelligence.ts`
- la bussola decide in modo deterministico se il focus della risposta deve partire da `immediate`, `present_turn` o `future_preparation`
- la risposta operativa viene orientata su tre tempi:
- breve termine: cosa sbloccare o proteggere adesso
- presente del turno: cosa presidiare mentre il locale lavora
- futuro utile: cosa lasciare pronto per consegna, follow-up, evento, turno o controllo successivo
- `3_groq_and_rag.ts` passa il prompt block `NORA_TEMPORAL_OPERATIONAL_INTELLIGENCE` dentro il payload Nora e logga `noraTemporalHorizonFocus` con le tre linee operative
- questo non sostituisce il grounding operativo: lo completa, cosi Nora parla meno da risposta isolata e piu da direttrice che tiene il filo tra adesso, servizio vivo e dopo
- verifica reale step: `npx eslint app/api/assistant_v7/assistant_temporal_operational_intelligence.ts app/api/assistant_v7/3_groq_and_rag.ts --max-warnings=0`
- verifica reale step: `npm run typecheck`
- Step serio chiuso adesso in `N.brain.3`:
- Nora ora distingue dentro la bussola temporale anche una priorita persistente viva del locale, quando la memoria gia caricata mostra segnali concreti
- la priorita persistente viene classificata in modo deterministico e fail-closed tra: evento, staff/copertura, riordino/scorte, consegna a reparto, passaggio consegne, prossimo turno
- Nora non trasforma questi segnali in urgenze inventate: li usa per non far cadere dal turno cio che deve restare vivo oltre il messaggio
- il futuro utile non e piu solo generico: se esiste un evento, un riordino, una consegna, un ordine staff o un handover, la risposta riceve una linea concreta di prossimo controllo
- `assistant_temporal_operational_intelligence.ts` legge ora anche gli item memoria continuita + day context gia tenant-safe e produce `PRIORITA_PERSISTENTE_VIVA`
- `3_groq_and_rag.ts` passa questi item alla bussola temporale ed espone nei meta/log `noraTemporalPersistentPriorityKind`, `noraTemporalPersistentPriorityLine`, `noraTemporalPersistentPriorityNextLine`
- verifica reale step: `npx eslint app/api/assistant_v7/assistant_temporal_operational_intelligence.ts app/api/assistant_v7/3_groq_and_rag.ts --max-warnings=0`
- verifica reale step: `npm run typecheck`
- Step serio chiuso adesso in `N.memory.7`:
- la memoria DB caricata per Nora non resta piu solo sugli ultimi item fino alla data servizio
- `assistant_memory_context.ts` mantiene il fetch base invariato, ma aggiunge una finestra carryover piccola e deterministica per memoria persistente operativa
- la finestra guarda da 2 giorni prima a 21 giorni dopo la data servizio, solo per kind esplicitamente operativi: eventi confermati, ordini staff, riordini, handover, follow-up HACCP, chiusure e debrief
- il carryover resta tenant-safe per `restaurant_id`, soft-fail e deduplicato con il fetch base
- se il carryover fallisce, Nora continua con la memoria base senza rompere la risposta
- `N.brain.3` puo ora vedere meglio eventi/staff/riordini/consegne/passaggi consegne anche quando non rientrano nei primi 12 item base
- verifica reale step: `npx eslint app/api/assistant_v7/assistant_memory_context.ts app/api/assistant_v7/assistant_temporal_operational_intelligence.ts app/api/assistant_v7/3_groq_and_rag.ts --max-warnings=0`
- verifica reale step: `npm run typecheck`
- Step serio chiuso adesso in `N.brain.4`:
- Nora non si limita piu a vedere una priorita persistente viva: ora riceve anche una decisione di regia sul peso da darle
- nuovo helper: `app/api/assistant_v7/assistant_persistent_operational_decision.ts`
- la decisione resta deterministica e fail-closed: se non c'e priorita persistente viva, il blocco non entra nel prompt
- modi decisionali introdotti: `close_now`, `keep_under_watch`, `handover`, `schedule`, `background`
- Nora puo distinguere se un evento va programmato, se staff/riordino/consegna vanno presidiati, se un handover va lasciato al turno dopo, o se un punto resta solo sfondo
- `3_groq_and_rag.ts` passa il prompt block `NORA_PERSISTENT_OPERATIONAL_DECISION` nel payload e logga modo, decisione, proprietario operativo e prossimo controllo
- verifica reale step: `npx eslint app/api/assistant_v7/assistant_persistent_operational_decision.ts app/api/assistant_v7/3_groq_and_rag.ts --max-warnings=0`
- verifica reale step: `npm run typecheck`
- Step serio chiuso adesso in `N.memory.8`:
- Nora non scrive ancora nuova memoria DB in automatico: prima produce un candidato memoria esplicito, verificabile e fail-closed
- nuovo helper: `app/api/assistant_v7/assistant_persistent_operational_memory_candidate.ts`
- il candidato si accende solo su decisioni persistenti forti: `close_now`, `handover`, `schedule`, oppure `keep_under_watch` per evento/staff/riordino
- se la decisione e `background`, debole o senza linee operative, il candidato resta spento
- il prompt block `NORA_PERSISTENT_OPERATIONAL_MEMORY_CANDIDATE` chiarisce che nulla e ancora stato salvato e vieta a Nora di dire all'utente che ha salvato qualcosa
- `3_groq_and_rag.ts` passa il candidato nel payload e lo espone in meta/log con reason, kind, title e summary
- questo prepara il salvataggio reale di `N.memory.9` senza rischiare subito memoria rumorosa o auto-salvataggi non controllati
- verifica reale step: `npx eslint app/api/assistant_v7/assistant_persistent_operational_memory_candidate.ts app/api/assistant_v7/assistant_persistent_operational_decision.ts app/api/assistant_v7/3_groq_and_rag.ts --max-warnings=0`
- verifica reale step: `npm run typecheck`
- Step serio chiuso adesso in `N.memory.8.check`:
- il candidato memoria Nora e stato calibrato prima della scrittura DB reale
- `keep_under_watch` non basta piu da solo: serve anche un intento utente di continuita/futuro/passaggio consegne per evitare falsi positivi
- il candidato espone ora `confidence`: `high`, `medium`, `off`
- `close_now` e `handover` restano candidati forti
- `schedule` e forte per evento/staff e medio per gli altri kind operativi
- `background`, decisioni incomplete o watch deboli restano spenti
- `3_groq_and_rag.ts` espone la confidence in meta/log accanto a reason, kind e title
- verifica reale step: `npx eslint app/api/assistant_v7/assistant_persistent_operational_memory_candidate.ts app/api/assistant_v7/3_groq_and_rag.ts --max-warnings=0`
- verifica reale step: `npm run typecheck`
- Step serio chiuso adesso in `N.memory.9`:
- Nora scrive ora davvero in `ops_memory_items` solo i candidati memoria persistente ad alta/media confidenza
- nuovo helper vivo: `app/api/assistant_v7/assistant_persistent_operational_memory_write.ts`
- la scrittura e tenant-scoped, deterministic-first e soft-fail: se Supabase manca o fallisce, la risposta Nora non si rompe
- ogni memoria Nora usa `dedup_key` stabile per evitare duplicati su stesso ristorante, data servizio, kind, modo decisionale, titolo e sintesi
- prima dell'insert Nora cerca gia una memoria con lo stesso `dedup_key`; se esiste, salta la scrittura e marca `duplicate`
- ogni scrittura crea anche un job `ops_memory_jobs` con `source_type=nora.persistent_operational_decision`, coerente con gli altri writer memoria operativa
- la memoria salvata usa `kind=nora_persistent_operational_decision`, `category=operations`, `source=nora`, `visibility=internal`, `scope=restaurant`, confidence numerica e importance prudente
- l'evidence porta solo dati operativi compatti: sessione, messaggio utente, reason/confidence candidato, modo decisionale, owner/checkpoint e bussola temporale
- `assistant_memory_context.ts` include questo kind nel carryover persistente, cosi Nora puo riprenderlo nei turni successivi senza inventare
- `3_groq_and_rag.ts` espone in meta/log esito write, duplicate, id memoria, job id, dedup key e warning
- verifica reale step: `npx eslint app/api/assistant_v7/assistant_persistent_operational_memory_write.ts app/api/assistant_v7/assistant_memory_context.ts app/api/assistant_v7/3_groq_and_rag.ts --max-warnings=0`
- verifica reale step: `npm run typecheck`
- Step serio chiuso adesso in `N.memory.10`:
- la memoria Nora salvata non resta piu nel day context generico: `nora_persistent_operational_decision` entra nella continuita operativa vera
- il prompt `MEMORIA_CONTINUITA_OPERATIVA` chiarisce che le decisioni Nora presenti sono memoria gia salvata dal sistema, non un salvataggio appena avvenuto
- la bussola temporale legge ora l'evidence delle decisioni Nora salvate e recupera il `priority_kind` originale: evento, staff, riordino, consegna, handover o prossimo turno
- le decisioni Nora salvate ricevono un boost deterministico nella scelta della priorita persistente, senza inventare urgenze
- il prompt temporale dice a Nora di trattare una decisione salvata come continuita confermata dal sistema, non come nuovo salvataggio da promettere all'utente
- `3_groq_and_rag.ts` espone nei meta/log `noraTemporalPersistentPrioritySavedByNora`, cosi il recupero e verificabile
- verifica reale step: `npx eslint app/api/assistant_v7/assistant_memory_context.ts app/api/assistant_v7/assistant_temporal_operational_intelligence.ts app/api/assistant_v7/3_groq_and_rag.ts --max-warnings=0`
- verifica reale step: `npm run typecheck`
- Step serio chiuso adesso in `N.memory.11`:
- Nora puo confermare al ristoratore una memoria lasciata viva solo dopo esito reale `saved=true`
- la scrittura dei candidati memoria e stata anticipata prima di `buildReply`, cosi la risposta finale puo conoscere l'esito del writer
- se il writer salva davvero, Nora aggiunge una frase breve da ristoratore: memoria operativa del locale, prossimo controllo, passaggio consegne o presidio
- se il writer salta, trova duplicato o fallisce soft, Nora non promette nessun salvataggio
- `assistant_persistent_operational_memory_write.ts` espone una frase deterministica di conferma basata sul modo decisionale
- `3_groq_and_rag.ts` porta `noraPersistentOperationalMemoryUserConfirmation` in meta/log
- la conferma non sostituisce la risposta operativa: viene aggiunta solo come nota finale sobria e solo quando non e gia presente una frase sulla memoria operativa
- verifica reale step: `npx eslint app/api/assistant_v7/assistant_persistent_operational_memory_write.ts app/api/assistant_v7/3_groq_and_rag.ts --max-warnings=0`
- verifica reale step: `npm run typecheck`
- Step serio chiuso adesso in `N.memory.12`:
- Nora espone ora un contratto end-to-end verificabile per salvataggio, conferma, duplicato, skip e fallimento soft della memoria persistente
- `assistant_persistent_operational_memory_write.ts` aggiunge `buildNoraPersistentOperationalMemoryUserConfirmationAudit`
- il contratto distingue `confirmed_saved`, `duplicate_no_user_confirmation`, `skipped_no_user_confirmation`, `failed_no_user_confirmation`
- ogni esito dichiara se la conferma utente era ammessa, se e stata emessa, se la memoria e recuperabile e il motivo operativo
- `3_groq_and_rag.ts` porta in meta/log contract, allowed, emitted, recoverable e reason
- questo permette test reali su casi vivi senza leggere solo la risposta: saved deve confermare, duplicate deve restare recuperabile ma non annunciato come nuovo salvataggio, skipped/failed non devono confermare
- verifica reale step: `npx eslint app/api/assistant_v7/assistant_persistent_operational_memory_write.ts app/api/assistant_v7/3_groq_and_rag.ts --max-warnings=0`
- verifica reale step: `npm run typecheck`
- Step serio chiuso adesso in `N.memory.13`:
- Nora non considera piu sufficiente l'esito insert per promettere memoria al ristoratore: dopo salvataggio o duplicato rilegge `ops_memory_items` con `restaurant_id + dedup_key`
- `assistant_persistent_operational_memory_write.ts` aggiunge verifica post-write tenant-safe con esito `verified`, motivo verifica, kind, data servizio e titolo riletti
- la frase di conferma al ristoratore e ammessa solo quando `saved=true` e `verified=true`
- un duplicato resta recuperabile solo se la riga esistente e stata riletta davvero; altrimenti resta fail-closed senza nuova promessa
- `3_groq_and_rag.ts` espone in meta/log verifica, motivo, kind/data/titolo riletti, cosi il test distingue insert, dedupe e recuperabilita reale
- verifica reale step: `npx eslint app/api/assistant_v7/assistant_persistent_operational_memory_write.ts app/api/assistant_v7/3_groq_and_rag.ts --max-warnings=0`
- Step serio chiuso adesso in `N.conversation.1`:
- Nora riceve ora una regia conversazionale deterministica per parlare come interlocutrice viva, non solo come generatore di risposta corretta
- nuovo helper: `app/api/assistant_v7/assistant_conversational_intelligence.ts`
- la regia distingue `operative_command`, `co_thinking`, `single_clarification`, `teaching_explanation`, `calm_reorder`, `restaurant_strategy`
- il blocco `NORA_CONVERSATIONAL_INTELLIGENCE` entra nell'emisfero destro e nel payload prompt, insieme a tono, interlocutore, hospitality e standard del locale
- Nora puo ora decidere quando ragionare con l'utente, quando prendere posizione, quando chiedere una sola domanda mirata, quando spiegare e quando leggere il ristorante come sistema tenant
- meta/log espongono mode, reason, postura risposta, take-position, one-question e restaurant-frame per verificare il comportamento senza giudicare solo a occhio
- verifica reale step: `npx eslint app/api/assistant_v7/assistant_conversational_intelligence.ts app/api/assistant_v7/assistant_right_hemisphere_runtime.ts app/api/assistant_v7/3_groq_and_rag.ts --max-warnings=0`
- Step serio chiuso adesso in `N.conversation.2`:
- Nora riceve esempi conversazionali WePAX non solo hospitality: strategia del ristorante, dubbio del titolare, crisi di turno, spiegazione pratica, chiarimento singolo, comando operativo e cliente difficile
- nuovo helper: `app/api/assistant_v7/assistant_conversational_few_shots.ts`
- gli esempi vengono scelti in base al messaggio e alla modalita di `NORA_CONVERSATIONAL_INTELLIGENCE`
- `assistant_right_hemisphere_runtime.ts` inserisce `ESEMPI_CONVERSAZIONALI_NORA_WEPAX` nel payload dell'emisfero destro prima degli esempi hospitality tradizionali
- `3_groq_and_rag.ts` espone `noraConversationFewShotsUsed` nei meta/log, cosi e verificabile quando Nora riceve esempi di dialogo vivo
- questo step spinge Nora verso dialogo stile ChatGPT, ma tenuto dentro WePAX, ristorazione concreta, dati reali e tenant
- verifica reale step: `npx eslint app/api/assistant_v7/assistant_conversational_few_shots.ts app/api/assistant_v7/assistant_conversational_intelligence.ts app/api/assistant_v7/assistant_right_hemisphere_runtime.ts app/api/assistant_v7/3_groq_and_rag.ts --max-warnings=0`
- Step serio chiuso adesso in `N.restaurant.1`:
- Nora riceve ora un sapere operativo pratico di ristorazione piu ampio della sola sala/hospitality
- nuovo helper: `app/api/assistant_v7/assistant_restaurant_operations_core.ts`
- nuovo router: `app/api/assistant_v7/assistant_restaurant_operations_router.ts`
- la base copre cucina/pass, menu engineering, marginalita, food cost, sprechi, scorte, riordini, staff, turni, coperti, eventi, delivery, reclami, reputazione, briefing, handover, igiene operativa e formazione
- il blocco `CONOSCENZA_OPERATIVA_RISTORANTE_WEPAX` entra nel payload dell'emisfero destro solo quando la richiesta riguarda davvero mestiere ristorativo o conoscenza ampia di ristorazione
- il sapere resta pratico e non normativo: non inventa leggi, CCNL, HACCP ufficiale o obblighi se non presenti in fonti/procedure del tenant
- quando esistono dati WePAX, standard del locale, memoria o segnali live, questi restano davanti al sapere generale
- `3_groq_and_rag.ts` espone `noraRestaurantOperationsKnowledgeUsed` nei meta/log, cosi e verificabile quando Nora usa il nuovo blocco
- verifica reale step: `npx eslint app/api/assistant_v7/assistant_restaurant_operations_core.ts app/api/assistant_v7/assistant_restaurant_operations_router.ts app/api/assistant_v7/assistant_right_hemisphere_runtime.ts app/api/assistant_v7/3_groq_and_rag.ts --max-warnings=0`
- verifica reale step: `npm run typecheck`
- Step serio chiuso adesso in `N.tenant.1`:
- Nora riceve ora una regia esplicita di convergenza tra sapere ristorativo generale e ristorante tenant
- nuovo helper: `app/api/assistant_v7/assistant_tenant_restaurant_convergence.ts`
- il blocco `NORA_TENANT_RESTAURANT_CONVERGENCE` entra nel payload quando la risposta deve atterrare sul singolo locale, soprattutto se si usa il core ristorazione generale
- la gerarchia diventa esplicita: segnali live/Director > standard del locale > memoria continuita > day context > sapere generale di ristorazione
- se ci sono standard/procedure del locale, Nora li tratta come fonte di coerenza operativa e non li contraddice con teoria generale
- se mancano dati tenant, Nora non inventa menu, prezzi, fornitori, margini, organico o procedure: indica cosa verificare nel locale
- la risposta deve tradurre sempre il sapere generale in tenant: controllo adesso, presidio del turno o cosa lasciare vivo per dopo
- `3_groq_and_rag.ts` espone `noraTenantRestaurantConvergenceUsed`, mode, reason e anchors nei meta/log
- verifica reale step: `npx eslint app/api/assistant_v7/assistant_tenant_restaurant_convergence.ts app/api/assistant_v7/assistant_right_hemisphere_runtime.ts app/api/assistant_v7/3_groq_and_rag.ts --max-warnings=0`
- verifica reale step: `npm run typecheck`
- Step serio chiuso adesso in `N.restaurant.2`:
- Nora riceve ora una policy esplicita di governo fonti per sapere ristorativo, procedure tenant e temi regolati
- nuovo helper: `app/api/assistant_v7/assistant_restaurant_source_governance.ts`
- il blocco `NORA_RESTAURANT_SOURCE_GOVERNANCE` distingue tra: mestiere stabile, procedura tenant, richiesta che richiede fonte, risposta source-backed
- Nora puo usare mestiere stabile su servizio, cucina, pass, scorte, staff, menu, margini e reputazione, ma non deve presentarlo come legge o procedura ufficiale
- procedure tenant richiedono standard, memoria o documenti del locale; se mancano, Nora deve chiedere/verificare invece di inventare
- normativa, HACCP, CCNL, privacy e obblighi richiedono fonte documentale o procedura tenant esplicita; senza fonte Nora resta prudente e propone solo presidio operativo
- il blocco usa le `docsSources` gia presenti nel payload quando disponibili e non cita fonti inesistenti
- `3_groq_and_rag.ts` espone `noraRestaurantSourceGovernanceUsed`, mode, reason, regulatedRequest, sourceBacked, sourceCount e sourceLabels nei meta/log
- verifica reale step: `npx eslint app/api/assistant_v7/assistant_restaurant_source_governance.ts app/api/assistant_v7/assistant_right_hemisphere_runtime.ts app/api/assistant_v7/3_groq_and_rag.ts --max-warnings=0`
- verifica reale step: `npm run typecheck`
- Step serio chiuso adesso in `N.restaurant.3`:
- Nora riceve ora una registry di ingestion controllata per fonti ristorative e procedure tenant, senza scraping e senza import massivo
- nuovo helper: `app/api/assistant_v7/assistant_restaurant_controlled_sources.ts`
- il blocco `NORA_RESTAURANT_CONTROLLED_SOURCE_INGESTION` entra nel payload dell'emisfero destro insieme a sapere ristorativo, convergenza tenant e governo fonti
- la registry distingue canali ammessi: `ai_docs` tenant/global recuperati nel payload, standard/procedure tenant derivate dai docs, core interno di mestiere stabile
- il core interno `Restaurant Operations Core Canon V1` e marcato come `stable_practice`, utile per ragionare ma non citabile come fonte
- le fonti `ai_docs` ora portano provenance piu ricca verso Nora: id, updatedAt, tags e meta normalizzata, oltre a titolo/sezione/scope/versione
- gli standard/procedure tenant restano candidati non citabili se non arrivano come fonte documentale esplicita; Nora deve usarli come coerenza operativa del locale, non come normativa
- i temi regolati distinguono `regulated_coverage`: `not_required`, `source_backed` o `missing`
- se il tema e regolato e la copertura e `missing`, Nora resta in presidio prudente: verifica, responsabile/fonte ufficiale, blocco rischio, nessun via libera normativo
- `assistant_right_hemisphere_runtime.ts` espone mode, reason, registryVersion, regulatedCoverage, fonti citabili, procedure tenant candidate e pratica stabile
- `3_groq_and_rag.ts` porta gli stessi segnali nei meta/log come `noraRestaurantControlledSourceIngestion*`
- verifica reale step: `npx eslint app/api/assistant_v7/assistant_restaurant_controlled_sources.ts app/api/assistant_v7/assistant_docs_context.ts app/api/assistant_v7/assistant_right_hemisphere_runtime.ts app/api/assistant_v7/3_groq_and_rag.ts --max-warnings=0`
- verifica reale step: `npm run typecheck`
- Step serio chiuso adesso in `N.restaurant.3.check`:
- Nora riceve ora un audit deterministico della registry controllata prima della risposta LLM
- l'audit verifica tre promesse vive: pratica stabile non citabile, tema regolato senza fonte in fail-closed, procedure tenant separate dalle fonti citabili
- `assistant_restaurant_controlled_sources.ts` espone `audit.verdict`, `checkedCases`, warning e booleani di guardrail
- `assistant_right_hemisphere_runtime.ts` porta l'audit nei segnali osservabili della registry
- `3_groq_and_rag.ts` espone nei meta/log `noraRestaurantControlledSourceIngestionAudit*`, `StablePracticeNonCitable`, `RegulatedMissingFailClosed`, `TenantProceduresSeparated` e `CitableSourcesPresent`
- questo consente di validare casi vivi HACCP/allergeni senza fonte, procedura locale e mestiere stabile senza giudicare solo dalla risposta testuale
- verifica reale step: `npx eslint app/api/assistant_v7/assistant_restaurant_controlled_sources.ts app/api/assistant_v7/assistant_right_hemisphere_runtime.ts app/api/assistant_v7/3_groq_and_rag.ts --max-warnings=0`
- verifica reale step: `npm run typecheck`
- Step serio chiuso adesso in `N.arch.guard.1`:
- per rispettare il vincolo di non ingrandire `3_groq_and_rag.ts`, la mappatura meta/log dell'emisfero destro e stata spostata nel runtime dedicato
- `assistant_right_hemisphere_runtime.ts` espone ora `buildRightHemispherePromptPayloadMeta` e `buildRightHemispherePromptPayloadLogMeta`
- `3_groq_and_rag.ts` usa due spread compatti invece di mantenere nel monolite tutti i campi conversazionali, ristorativi, governo fonti e registry controllata
- effetto locale: `3_groq_and_rag.ts` scende a circa 3037 righe e perde 116 righe nette sul blocco toccato
- questo non cambia comportamento Nora: cambia solo dove vivono i campi osservabili, cosi i prossimi segnali possono crescere fuori dal monolite
- verifica reale step: `npx eslint app/api/assistant_v7/assistant_right_hemisphere_runtime.ts app/api/assistant_v7/3_groq_and_rag.ts --max-warnings=0`
- verifica reale step: `npm run typecheck`
- Step serio chiuso adesso in `N.restaurant.4`:
- Nora riceve ora una policy deterministica di risposta sopra provenance, governo fonti e audit registry
- nuovo helper: `app/api/assistant_v7/assistant_restaurant_source_response_policy.ts`
- il blocco `NORA_RESTAURANT_SOURCE_RESPONSE_POLICY` trasforma i segnali di fonti in comportamento verificabile: stable practice, procedura tenant, risposta source-backed o fail-closed regolato
- per temi regolati non basta piu avere una fonte docs qualunque: serve una fonte citabile riconosciuta come regolata, altrimenti `regulated_coverage` resta `missing`
- la registry espone ora anche `regulatedCitableSourceLabels` e audit `regulatedCitableSourcesPresent`
- se il tema e HACCP/CCNL/privacy/obblighi e manca fonte regolata citabile, Nora deve usare solo presidio operativo prudente: blocco rischio, verifica, responsabile/fonte ufficiale, nessun via libera
- i meta/log dell'emisfero destro espongono `noraRestaurantSourceResponsePolicy*` tramite i builder dedicati; `3_groq_and_rag.ts` non e stato toccato
- verifica reale step: `npx eslint app/api/assistant_v7/assistant_restaurant_controlled_sources.ts app/api/assistant_v7/assistant_restaurant_source_response_policy.ts app/api/assistant_v7/assistant_right_hemisphere_runtime.ts --max-warnings=0`
- verifica reale step: `npm run typecheck`
- Step serio chiuso adesso in `N.restaurant.4.check`:
- Nora riceve ora un audit deterministico della policy di risposta fonti, prima della risposta LLM
- l'audit verifica quattro promesse vive: regolato fail-closed applicato, source-backed con contratto di citazione, stable practice non citabile, procedura tenant non normativa
- `assistant_restaurant_source_response_policy.ts` espone `audit.verdict`, `checkedCases`, warning e booleani dei guardrail della risposta
- `assistant_right_hemisphere_runtime.ts` porta l'audit nei meta/log tramite i builder dedicati
- `3_groq_and_rag.ts` non e stato modificato, confermando il vincolo di tenerlo leggero
- verifica reale step: `npx eslint app/api/assistant_v7/assistant_restaurant_source_response_policy.ts app/api/assistant_v7/assistant_right_hemisphere_runtime.ts --max-warnings=0`
- verifica reale step: `npm run typecheck`
- Step serio chiuso adesso in `N.restaurant.5`:
- Nora riconosce ora meglio i topic regolati ristorativi prima del governo fonti
- nuovo helper: `app/api/assistant_v7/assistant_restaurant_regulated_topics.ts`
- il riconoscimento non dipende piu solo da parole strette come `HACCP` o `allergeni`: include anche allergene/allergia/intolleranza, tracciabilita, lotti, etichettatura, scadenze, catena del freddo, temperature frigo/freezer, decongelamento, contaminazione, privacy/GDPR, CCNL/contratti e obblighi/normativa
- `assistant_restaurant_source_governance.ts` usa il detector condiviso e porta `regulatedTopicLabels` nel prompt block
- `assistant_restaurant_controlled_sources.ts` usa lo stesso detector per fonti e standard tenant, cosi una fonte generica non copre temi regolati se non e riconosciuta come regolata
- `assistant_right_hemisphere_runtime.ts` espone topic regolati in meta/log tramite i builder dedicati
- `3_groq_and_rag.ts` non e stato modificato
- verifica reale step: `npx eslint app/api/assistant_v7/assistant_restaurant_regulated_topics.ts app/api/assistant_v7/assistant_restaurant_source_governance.ts app/api/assistant_v7/assistant_restaurant_controlled_sources.ts app/api/assistant_v7/assistant_right_hemisphere_runtime.ts --max-warnings=0`
- verifica reale step: `npm run typecheck`
- Step serio chiuso adesso in `N.restaurant.6`:
- Nora riceve ora un routing operativo per temi regolati: non solo fail-closed, ma chi coinvolgere e cosa preparare
- nuovo helper: `app/api/assistant_v7/assistant_restaurant_regulated_advisors.ts`
- il blocco `NORA_RESTAURANT_REGULATED_ADVISOR_ROUTING` mappa HACCP, allergeni, sicurezza alimentare, tracciabilita, privacy, CCNL e obblighi verso figure operative corrette
- Nora puo indicare responsabile HACCP, titolare/preposto, responsabile sala/cucina, consulente del lavoro, referente privacy/DPO, fornitore o fonte ufficiale/autorita secondo il caso
- NAS/ASL non vengono trattati come consulenti o fonti inventate: sono autorita/controlli ufficiali e richiedono preparazione, registri e fonte/procedura reale
- la risposta resta prudente sui temi regolati senza fonte, ma ora e piu utile: cosa fermare, chi chiamare, quali evidenze raccogliere, cosa registrare
- `assistant_right_hemisphere_runtime.ts` aggancia routing, advisor, presidio immediato, evidenze ed escalation nei meta/log tramite builder dedicati
- `3_groq_and_rag.ts` non e stato modificato
- verifica reale step: `npx eslint app/api/assistant_v7/assistant_restaurant_regulated_advisors.ts app/api/assistant_v7/assistant_right_hemisphere_runtime.ts app/api/assistant_v7/assistant_restaurant_regulated_topics.ts app/api/assistant_v7/assistant_restaurant_source_response_policy.ts --max-warnings=0`
- verifica reale step: `npm run typecheck`
- Step serio chiuso adesso in `N.restaurant.6.check`:
- il routing operativo dei temi regolati espone ora un audit deterministic-first prima della risposta LLM
- l'audit prova casi pratici: cliente celiaco/glutine, frigo fuori temperatura, lotto mancante, CCNL/ferie/malattia/busta paga, privacy dati cliente, NAS/ASL/controllo ufficiale
- i casi verificano che Nora coinvolga le figure corrette, chieda evidenze operative e resti fail-closed sui controlli ufficiali senza inventare fonti
- `assistant_restaurant_regulated_advisors.ts` espone `audit.verdict`, warning, checked cases e booleani per ogni scenario
- `assistant_right_hemisphere_runtime.ts` porta l'audit nei meta/log tramite builder dedicati
- `3_groq_and_rag.ts` non e stato modificato
- verifica reale step: `npx eslint app/api/assistant_v7/assistant_restaurant_regulated_advisors.ts app/api/assistant_v7/assistant_right_hemisphere_runtime.ts --max-warnings=0`
- verifica reale step: `npm run typecheck`
- Step serio chiuso adesso in `N.restaurant.7`:
- Nora riceve ora un playbook di risposta regolata, non solo policy e routing
- nuovo helper: `app/api/assistant_v7/assistant_restaurant_regulated_response_playbook.ts`
- il blocco `NORA_RESTAURANT_REGULATED_RESPONSE_PLAYBOOK` trasforma policy fonti e advisor routing in una forma di risposta viva da ristoratore
- sui temi regolati Nora deve aprire dal presidio pratico, poi verifica/fonte/procedura, poi figura da coinvolgere, evidenze da preparare e prossima mossa utile
- il playbook distingue `regulated_presidio`, `tenant_procedure_check` e `source_backed_practical`
- Nora evita tono burocratico freddo, promesse normative, soglie inventate, sanzioni inventate o consulenze mascherate
- resta utile anche in fail-closed: non rifiuto secco, ma presidio operativo prudente
- `assistant_right_hemisphere_runtime.ts` aggancia playbook, mode, apertura, mosse, tono vietato e disciplina domande nei meta/log tramite builder dedicati
- `3_groq_and_rag.ts` non e stato modificato
- verifica reale step: `npx eslint app/api/assistant_v7/assistant_restaurant_regulated_response_playbook.ts app/api/assistant_v7/assistant_right_hemisphere_runtime.ts --max-warnings=0`
- verifica reale step: `npm run typecheck`
- Step serio chiuso adesso in `N.restaurant.7.check`:
- il playbook di risposta regolata espone ora un audit deterministic-first
- l'audit verifica quattro promesse vive: presidio regolato utile e non rifiuto secco, procedura tenant non normativa, fonte citabile solo da payload, disciplina delle domande
- `assistant_restaurant_regulated_response_playbook.ts` espone `audit.verdict`, summary, warning, checked cases e booleani di guardrail
- `assistant_right_hemisphere_runtime.ts` porta l'audit nei meta/log tramite builder dedicati
- questo rende testabile se Nora sta usando il playbook come risposta viva da ristoratore e non come blocco burocratico o consulenza inventata
- `3_groq_and_rag.ts` non e stato modificato
- verifica reale step: `npx eslint app/api/assistant_v7/assistant_restaurant_regulated_response_playbook.ts app/api/assistant_v7/assistant_right_hemisphere_runtime.ts --max-warnings=0`
- verifica reale step: `npm run typecheck`
- Step serio chiuso adesso in `N.restaurant.8`:
- Nora riceve ora un probe end-to-end della catena regolata, non solo audit separati
- nuovo helper: `app/api/assistant_v7/assistant_restaurant_regulated_chain_probe.ts`
- il blocco `NORA_RESTAURANT_REGULATED_CHAIN_PROBE` verifica detector, governance fonti, registry controllata, policy risposta, advisor routing, playbook e audit componenti
- la catena produce `verdict`, `chainMode`, warning stabili e booleani di coerenza: detector/governance, registry/governance, policy/registry, advisor/policy, playbook/policy, audit
- se il verdict e warning, Nora deve restare su presidio prudente e non dare via libera regolato
- `assistant_right_hemisphere_runtime.ts` aggancia il probe nei prompt block e nei meta/log tramite builder dedicati
- `3_groq_and_rag.ts` non e stato modificato
- verifica reale step: `npx eslint app/api/assistant_v7/assistant_restaurant_regulated_chain_probe.ts app/api/assistant_v7/assistant_right_hemisphere_runtime.ts --max-warnings=0`
- verifica reale step: `npm run typecheck`
- Step serio chiuso adesso in `N.restaurant.8.live`:
- Nora espone ora un live probe deterministico della catena regolata, pensato per testare il tenant reale prima di ampliare fonti ufficiali
- nuovo helper: `app/api/assistant_v7/assistant_restaurant_regulated_chain_live_probe.ts`
- il blocco `NORA_RESTAURANT_REGULATED_CHAIN_LIVE_PROBE` prova sei famiglie vive: allergeni/intolleranze/glutine/celiachia/lattosio, tracciabilita/lotti/etichette/schede prodotto, scadenze/shelf life/catena del freddo/temperature/decongelamento/contaminazione, privacy/GDPR, CCNL/contratti/busta paga/ferie/malattia, normativa/obblighi/sanzioni/ASL/NAS
- ogni caso passa dalla stessa composizione runtime: governance fonti, registry controllata, policy risposta, advisor routing, playbook e chain probe
- il live probe espone `verdict`, `checkedCases`, casi passati/warning e booleani osservabili: missing source fail-closed, advisor con owner/evidenze, playbook pratico, citazioni bloccate senza payload, procedure tenant non trattate come legge
- se il live probe vede warning, Nora deve restare su presidio prudente e non dare via libera regolato
- `assistant_right_hemisphere_runtime.ts` aggancia prompt block, meta e log del live probe tramite builder dedicati
- `3_groq_and_rag.ts` non e stato modificato
- verifica reale step: `npx eslint app/api/assistant_v7/assistant_restaurant_regulated_chain_live_probe.ts app/api/assistant_v7/assistant_restaurant_regulated_chain_probe.ts app/api/assistant_v7/assistant_right_hemisphere_runtime.ts --max-warnings=0`
- verifica reale step: `npm run typecheck`
- Step serio chiuso adesso in `N.restaurant.9`:
- Nora riceve ora un contratto finale di risposta regolata, sopra policy, advisor, playbook, chain probe e live probe
- nuovo helper: `app/api/assistant_v7/assistant_restaurant_regulated_final_response_contract.ts`
- il blocco `NORA_RESTAURANT_REGULATED_FINAL_RESPONSE_CONTRACT` traduce la catena regolata in forma finale di risposta: apertura disciplinata, mosse obbligatorie, mosse vietate, evidenze, escalation, disciplina della domanda e check finale
- modi introdotti: `regulated_presidio_practical`, `tenant_procedure_guarded`, `source_backed_practical`, `stable_practice_only`
- sui temi regolati senza fonte, Nora riceve un vincolo finale esplicito: aprire dal rischio pratico, non dare via libera, indicare figura competente, preparare evidenze e chiudere con una mossa concreta
- sulle procedure tenant, Nora deve chiarire il confine tra standard del locale e normativa
- sulle risposte source-backed, Nora deve usare solo fonti presenti nel payload
- il contratto espone audit deterministic-first: no greenlight regolato, owner operativo richiesto, evidenze prima della decisione, citazioni inventate bloccate e voce da ristoratore
- `assistant_right_hemisphere_runtime.ts` aggancia prompt block, meta e log del contratto finale tramite builder dedicati
- `3_groq_and_rag.ts` non e stato modificato
- controlli finali da eseguire utente: `npx eslint app/api/assistant_v7/assistant_restaurant_regulated_final_response_contract.ts app/api/assistant_v7/assistant_right_hemisphere_runtime.ts --max-warnings=0`
- controlli finali da eseguire utente: `npm run typecheck`
- controlli finali da eseguire utente: `npm run lint`
- controlli finali da eseguire utente: `npm run build`
- Step serio chiuso adesso in `N.restaurant.9.check`:
- Nora espone ora un probe deterministic-first del contratto finale di risposta regolata
- nuovo helper: `app/api/assistant_v7/assistant_restaurant_regulated_final_response_contract_probe.ts`
- il blocco `NORA_RESTAURANT_REGULATED_FINAL_RESPONSE_CONTRACT_PROBE` costruisce quattro scenari: regolato senza fonte citabile, procedura tenant non normativa, source-backed regolato con fonte nel payload e mestiere stabile non ufficiale
- il probe verifica che il contratto finale scelga il modo giusto tra `regulated_presidio_practical`, `tenant_procedure_guarded`, `source_backed_practical` e `stable_practice_only`
- espone `verdict`, checked cases, casi passati/warning e booleani osservabili: no greenlight sul regolato senza fonte, procedura tenant guarded, source-backed solo payload, stable practice non ufficiale e tutti i modi osservati
- se il probe vede warning, Nora deve restare sulla forma piu prudente e non promettere via libera regolati
- `assistant_right_hemisphere_runtime.ts` aggancia prompt block, meta e log del probe tramite builder dedicati
- `3_groq_and_rag.ts` non e stato modificato
- controlli finali da eseguire utente: `npx eslint app/api/assistant_v7/assistant_restaurant_regulated_final_response_contract.ts app/api/assistant_v7/assistant_restaurant_regulated_final_response_contract_probe.ts app/api/assistant_v7/assistant_right_hemisphere_runtime.ts --max-warnings=0`
- controlli finali da eseguire utente: `npm run typecheck`
- controlli finali da eseguire utente: `npm run lint`
- controlli finali da eseguire utente: `npm run build`
- Step serio chiuso adesso in `N.restaurant.10`:
- Nora riceve ora una rehearsal della risposta finale regolata, non solo audit o contratto astratto
- nuovo helper: `app/api/assistant_v7/assistant_restaurant_regulated_final_response_rehearsal.ts`
- il blocco `NORA_RESTAURANT_REGULATED_FINAL_RESPONSE_REHEARSAL` prepara sei prove di risposta da ristoratore sui casi senza fonte citabile: allergeni/intolleranze, tracciabilita/lotti, freddo/scadenze, privacy/GDPR, CCNL e controlli NAS/ASL
- ogni prova contiene apertura, prima mossa, figura da coinvolgere, evidenze da preparare, prossima mossa e frasi vietate
- la rehearsal resta fail-closed: non e fonte normativa, non e procedura ufficiale e non autorizza via libera; serve a far parlare Nora in modo vivo, utile e prudente
- espone `verdict`, checked cases, casi passati/warning e booleani osservabili: no greenlight, owner, evidenze, prossima mossa, citazioni bloccate e linguaggio da ristoratore
- `assistant_right_hemisphere_runtime.ts` aggancia prompt block, meta e log della rehearsal tramite builder dedicati
- `3_groq_and_rag.ts` non e stato modificato
- controlli finali da eseguire utente: `npx eslint app/api/assistant_v7/assistant_restaurant_regulated_final_response_rehearsal.ts app/api/assistant_v7/assistant_right_hemisphere_runtime.ts --max-warnings=0`
- controlli finali da eseguire utente: `npm run typecheck`
- controlli finali da eseguire utente: `npm run lint`
- controlli finali da eseguire utente: `npm run build`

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
- priorita Nora ora piu proprietaria sul singolo locale quando esiste gia un blocco operativo vivo con prossima mossa o domanda bloccante
- continuita task-state ora parla piu da direttrice operativa del locale: prima nodo da chiudere, poi passo utile, senza riaprire panoramiche piatte
- Nora puo ora tenere il filo del singolo locale anche se al turno dopo manca parte della continuita client, finche la conversazione resta fresca e coerente
- la continuita non vive piu solo nel browser: esiste anche una memoria locale server-side corta che protegge il blocco operativo vivo
- la memoria DB del giorno non pesa piu come continuita indistinta: continuita vera e memoria del giorno sono ora due strati separati
- briefing, debrief e passaggi consegne rientrano ora nella corsia giusta di continuita operativa
- la promozione del rischio day context ora ha una modalita esplicita: rinforzo quando il live e gia leggibile, regia di turno solo quando il rischio e piu forte o il live e troppo neutro
- Nora ora ha anche una bussola temporale di risposta: adesso, turno in corso e futuro utile, cosi puo guidare meglio senza perdersi in risposta singola
- la bussola temporale ora aggancia anche priorita persistenti vive da memoria: eventi, staff, riordini, consegne, handover e prossimo turno
- la memoria DB ora porta a Nora un carryover operativo breve per eventi/staff/riordini/handover oltre il taglio base degli ultimi item
- Nora ora decide anche che peso operativo dare alla priorita persistente: chiudere, presidiare, consegnare, programmare o lasciare sullo sfondo
- Nora produce candidati memoria espliciti per decisioni persistenti forti; da `N.memory.9` quelli calibrati possono anche essere salvati in DB
- il gate dei candidati memoria ora distingue alta/media confidenza e spegne i presidi deboli senza intento di continuita
- Nora ora puo salvare davvero in memoria DB solo quei candidati calibrati, con dedupe e soft-fail
- Nora puo ora recuperare le decisioni salvate come continuita vera e non come semplice storico del giorno
- Nora puo ora confermare il salvataggio solo quando il sistema ha scritto davvero la memoria
- Nora espone ora un contratto verificabile per capire se conferma, duplicato, skip o fallimento stanno rispettando la policy
- Nora ora conferma una memoria persistente solo se il writer riesce anche a rileggerla per `restaurant_id + dedup_key`
- Nora ora ha una prima regia conversazionale esplicita: non solo tono umano, ma scelta del tipo di dialogo da tenere con il ristoratore
- Nora ora riceve anche esempi conversazionali WePAX selezionati sulla postura del dialogo, non solo esempi di sala/hospitality
- Nora ora ha anche una base di mestiere ristorativo piu ampia: cucina, pass, menu, margini, scorte, staff, eventi, delivery, reputazione, briefing e gestione del locale
- Nora ora ha una regia di convergenza tenant che fa prevalere live, standard e memoria del locale sul sapere generale
- Nora ora ha anche un governo fonti: distingue mestiere stabile, procedura tenant, fonte richiesta e fonte disponibile
- Nora ora ha anche una policy di risposta fonti: non basta avere docs generici per rispondere su temi regolati, serve fonte regolata citabile oppure Nora resta in presidio prudente
- Nora ora espone anche un audit della policy fonti per capire se la risposta sta rispettando citazioni, fail-closed regolato, stable practice e procedure tenant
- Nora ora riconosce topic regolati ristorativi piu larghi: allergeni/intolleranze, tracciabilita, scadenze, catena del freddo, temperature frigo/freezer e contaminazione entrano nel fail-closed quando mancano fonti adeguate
- Nora ora ha anche un probe end-to-end per vedere se tutta la catena regolata resta coerente prima della risposta finale
- Nora ora ha anche un live probe ripetibile della catena regolata su casi concreti del tenant: allergeni, tracciabilita, freddo/scadenze, privacy, CCNL e controlli ufficiali senza fonte citabile
- Nora ora ha anche un contratto finale di risposta regolata, cosi il presidio prudente diventa forma di risposta viva e verificabile e non solo policy interna
- Nora ora ha anche un probe del contratto finale che controlla sui casi vivi se la forma finale resta corretta: regolato senza fonte, procedura tenant, source-backed e mestiere stabile
- Nora ora ha anche una rehearsal di risposta regolata viva: apertura, presidio, figura, evidenze e prossima mossa sui casi regolati principali senza fonte citabile
- Gap adesso piu importante:
- provare dal tenant reale una chiamata Nora su ciascuna famiglia regolata e confrontare live probe, chain probe, audit routing, audit playbook e risposta finale
- verificare che senza fonte regolata citabile Nora resti utile ma prudente: presidio, responsabile, evidenze, verifica e nessun via libera normativo
- dopo questa evidenza si potra tornare a casi vivi memoria/Director: evento, staff, riordino, consegna, handover e domande strategiche del ristoratore
- Gap architetturale diventato urgente:
- `app/api/assistant_v7/3_groq_and_rag.ts` e troppo pesante e va alleggerito con estrazioni mirate, senza rompere la regia Nora
- Primo alleggerimento reale gia fatto e fermato consapevolmente a questo punto: per ora priorita all'intelligenza Nora, non a un nuovo taglio del monolite
- Gap subito dopo:
- memoria conversazionale piu ampia e piu persistente oltre snapshot breve e task-state locale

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
- `N.labor.negotiation.3` Lane colloquio candidate: usare le fasce draft/candidate per trattativa, separate dal payroll definitivo
- Fase successiva consigliata:
- testare dal tenant reale risposta Nora su costo/netto colloquio livello 4/3 a 40 ore e follow-up 30 ore
- Nora deve ricordare meglio:
- priorita appena aperta
- intento operativo in corso
- schermata o modulo gia coinvolto
- ultimo micro-obiettivo dichiarato dall'utente
- Nora deve consolidare ancora meglio:
- quando restare in regia Director
- quando restare nel blocco locale del ristorante
- quando chiudere prima il nodo bloccante senza riaprire orientamenti larghi
- Nora deve separare ancora meglio:
- memoria locale di conversazione
- memoria operativa del giorno da DB
- stato vivo del task
- segnali live del turno
- Nora deve imparare ancora meglio:
- quando il passato serve solo come sfondo del giorno
- quando il passato e davvero continuita utile da riprendere
- Nora deve capire sempre meglio anche cosa e WePAX come sistema del locale:
- setup del prodotto
- dominio operativo vivo
- collegamenti tra moduli
- priorita strutturale verso Director 2050
- Fase dopo ancora:
- `N.ui.2050.2` Ritocchi visuali reali dopo prova sul widget e su casi vivi
- Fase futura dopo Nora proprietaria AI + Brain/Director:
- `N.sources.official.1` Sistema fonti ufficiali aggiornabili per normativa, CCNL, HACCP, NAS/ASL, privacy e consulenti
- questa fase dovra permettere risposte piu esaustive solo quando la fonte e presente, valida, revisionata e citabile
- `N.voice.phone_receptionist.1` Nora Phone Receptionist / Centralino AI: numero SIP/centralino, consenso registrazione/trascrizione, memoria tenant del ristorante, script intenti, disponibilita WePAX, prenotazioni semplici, richieste feste/preventivi, modifiche prudenti, audit chiamate e collegamento diretto a prenotazioni/eventi/richieste
- prima fase consigliata: audit assistito e prenotazioni semplici deterministic-first; feste e preventivi sempre come lead da richiamare finche non esistono regole tenant certe
- `POS.bridge.foundation.1` Sistema POS Bridge / Multi-POS Foundation V1: registry integrazioni, canonical model, connector interface, mapping tavoli, live state, timeline, pressione reparti e matching prenotazione/tavolo/check-in/ordine. Primo vendor reale Syrve, ma sopra infrastruttura multi-vendor. Guida: `docs/pos-bridge-multi-pos-foundation-v1.md`
- Quadro globale futuro:
- dopo Nora proprietaria AI, riprendere la roadmap WePAX come sistema operativo del ristorante: Director 2050, Operations/Service/HACCP, Nora Phone Receptionist / Centralino AI, POS Bridge / Multi-POS Foundation, Front of House unification, AI Docs vive, Memory/Forecast e solo poi menu/marketing/procurement

## Step Nora Aperto Ora
- Nome blocco: `N.labor.negotiation.3`
- Obiettivo: evitare che richieste di colloquio/assunzione cadano nel fallback prudenziale; leggere `labor_interview_bands` draft/candidate solo nella lane `labor_interview_negotiation`
- Stato: chiuso localmente, non pushato
- Bersagli:
- non riaprire il refactor grande `N.arch.1`
- non toccare routing, middleware, login, home marketing o admin
- non fare browsing, scraping o import esterno casuale
- non generare export da testo libero del modello
- non interrogare tabelle draft o non governate
- non esportare se l'utente non e membro del ristorante richiesto
- non trattare `practice_band` come cedolino o promessa scritta
- Criterio di riuscita:
- rilevare intenti `labor_interview_negotiation`: colloquio, assunzione, retribuzione, quanto mi costa, netto, fascia, livello, 20/30/40 ore, chef de rang/cameriere/sala/cucina
- mantenere continuita dal messaggio precedente quando l'utente apre il contesto colloquio e poi chiede costo/netto
- leggere direttamente `public.labor_interview_bands` con filtri: `contract_family=pubblici_esercizi_confcommercio`, `review_status=draft`, `confidence=candidate`, `use_context=interview`, `source_key=SRC-FIPE-TAB-2024`, finestra valida corrente
- non leggere `labor_cost_parameters` e non trattare queste righe come payroll definitivo
- rispondere con lordo tabellare, netto low/mid/high, costo azienda low/mid/high, scostamento, frase candidato, limite da non promettere e ipotesi mancanti
- se manca livello o ore, chiedere solo il dato minimo senza cadere nel fallback generico
- Implementazione locale chiusa in questo step:
- nuova rotta `app/api/assistant_v7/labor_interview_export/route.ts`
- `assistant_nora_labor_interview_bands.ts` segnala che la fascia puo diventare scheda scaricabile quando l'interfaccia espone l'azione
- aggiornata guida `docs/nora-governed-labor-sources.md`
- aggiornati i tre documenti di continuita
- controllo mirato eseguito: `npx eslint app/api/assistant_v7/labor_interview_export/route.ts app/api/assistant_v7/assistant_nora_labor_interview_bands.ts app/api/assistant_v7/assistant_right_hemisphere_runtime.ts app/api/assistant_v7/3_groq_and_rag.ts --max-warnings=0`
- `components/AssistantWidget.tsx` scarica la scheda usando il token Supabase corrente e la rotta governata
- `components/assistant-widget/AssistantWidgetChatBody.tsx` mostra le CTA solo con `noraLaborInterviewBandsUsed=true`, `sourceState=ready`, `rowsCount>0` e livello presente
- `components/assistant-widget/AssistantMessageBubble.tsx` supporta piu CTA azionabili nella bolla Nora, con pulsanti Excel e Word
- Implementazione locale chiusa in questo step:
- `assistant_nora_labor_interview_bands.ts` diventa resolver dedicato `N.labor.negotiation.3`, legge candidate rows `draft/candidate` e produce risposta diretta fail-closed
- Fix runtime successivo: il resolver accetta anche righe gia promosse `reviewed/practice_band` dalla stessa tabella, per coprire DB dove la promotion e stata applicata; `exportable=true` solo per righe reviewed/practice/governed/validated
- Fix follow-up: livello secco (`qa`, `4`) e ore nude (`20`, `30`, `40`) restano nella lane colloquio quando arrivano dopo un passaggio coerente
- Fix tono: risposta utente senza gergo tecnico come fallback, lane, resolver o candidate; Nora parla da ristoratrice e chiede solo il dato mancante
- Fix scheda export: DOCX/CSV ripuliti da UUID ristorante, confidence e rumore tecnico; DOCX impaginato con tabella unica, frase per il candidato e note di verifica in linguaggio naturale
- Fix live successivo: una richiesta generale tipo "sono in fase di colloquio, mi aiuti con le retribuzioni?" non deve ereditare automaticamente l'ultimo livello/orario; il carryover di livello/ore vale solo per follow-up corti o comparativi. Numeri e scheda usano formato italiano e fraseggio meno rigido
- `3_groq_and_rag.ts` chiama il resolver prima di meta-capability/fallback, cosi la lane colloquio non viene schiacciata dal prudenziale generico
- `assistant_right_hemisphere_runtime.ts` espone anche `noraLaborInterviewBandsExportable`
- `components/assistant-widget/AssistantWidgetChatBody.tsx` non mostra Excel/Word quando la fascia e draft/candidate non esportabile

Step serio aperto in `N.labor.rules.1`:

- nuova migration `supabase/migrations/202630012049_labor_contract_rules_schema.sql`
- nuova tabella `labor_contract_rules` per regole CCNL non economiche: periodo di prova, ferie, ROL/permessi, TFR, 13a/14a, malattia, preavviso, disciplinare, straordinari, notturno, domeniche/festivi
- nuova vista `v_nora_labor_contract_rules`, gated su fonte reviewed/citable, riga reviewed, `confidence` practice/governed/consultant e `use_context='labor_rule'`
- nuovo helper `app/api/assistant_v7/assistant_nora_labor_contract_rules.ts`
- `3_groq_and_rag.ts` aggancia il helper con risposta deterministica: se la regola reviewed esiste, Nora la usa; se manca, non inventa giorni o regole e chiede fonte/livello minimo
- nessun seed numerico o normativo e nessuna promotion: questo step crea il binario governato, non popola ancora periodi prova, ferie, TFR o sanzioni
- nuovo brief `docs/nora-labor-contract-rules-gpt-brief.md` per generare un candidate pack senza inventare valori; output atteso CSV regole, CSV fonti e note import

`N.labor.rules.2` preparato localmente:

- nuova migration `supabase/migrations/202630012050_labor_contract_rules_unique_fix.sql` per rendere importabili piu clausole nella stessa famiglia regola
- nuova migration `supabase/migrations/202630012051_seed_labor_contract_rules_candidate.sql`
- pack importato: `N_labor_rules_1_external_enriched.zip`, 81 righe tutte `draft/candidate`
- nuove fonti esterne inserite solo come `draft` e `citable=false`, senza toccare fonti FIPE gia presenti
- nuova shortlist `docs/nora-labor-contract-rules-review-shortlist.md`: 41 righe FIPE piu vicine alla review, 40 righe da consulente per durate prova/preavviso
- Prossimo passo consigliato:
- test tenant reale: `nora quanto mi costa un cameriere chef de rang 4° livello a 40 ore?`, `sono in fase di colloquio, aiutami con le retribuzioni`, `ok aiutami con le assunzioni`, `e se lo faccio a 30 ore?`

## Prompt Unico Di Continuazione
- Nora deve sembrare sempre meno un bot e sempre piu una presenza operativa affidabile
- Quando mancano fonti forti, non deve gelarsi: deve restare utile, contestuale e guidare bene il prossimo passo
- La UI di Nora deve tenere il verde ristoratore e dare a Nora una grammatica visiva da chat umana elegante
- Lo step appena chiuso affina quando il rischio promosso del giorno resta semplice rinforzo e quando diventa vera regia di turno
- In `N.memory.5` memoria continuita e memoria del giorno restano separate, corte e fail-closed, ma il day context puo promuovere solo segnali forti della stessa giornata
- In `N.memory.6` questa promozione ha ora una modalita esplicita: `reinforcement` o `turn_regia`
- In `N.brain.2` Nora riceve un prompt operativo temporale: breve termine, presente del turno, futuro utile
- In `N.brain.3` Nora aggancia al futuro utile una priorita persistente viva quando la memoria del locale mostra eventi, staff, riordini, consegne o passaggi consegne
- In `N.memory.7` la memoria caricata include ora un carryover operativo breve e tenant-safe per far vedere a Nora priorita che attraversano il turno
- In `N.brain.4` Nora riceve una policy decisionale per scegliere se chiudere, presidiare, consegnare, programmare o lasciare sullo sfondo una priorita persistente
- In `N.memory.8` Nora produce candidati memoria per decisioni persistenti forti, ma non scrive ancora DB
- In `N.memory.8.check` questi candidati sono stati calibrati con confidence e gate piu stretto
- In `N.memory.9` Nora scrive davvero in DB solo candidati calibrati high/medium, deduplicati e tenant-safe
- In `N.memory.10` Nora recupera le decisioni salvate come continuita operativa confermata dal sistema
- In `N.memory.11` Nora conferma all'utente la memoria lasciata viva solo dopo `saved=true`
- In `N.memory.12` Nora espone un contratto meta/log per test end-to-end di salvataggio, conferma, dedupe e recupero
- In `N.memory.13` Nora conferma solo memorie persistenti rileggibili dopo write/dedupe per `restaurant_id + dedup_key`
- In `N.conversation.1` Nora riceve una regia conversazionale esplicita per scegliere come interloquire, non solo cosa rispondere
- In `N.conversation.2` Nora riceve few-shot conversazionali WePAX per dare carne, postura e ritmo al dialogo vivo
- In `N.restaurant.1` Nora riceve un core pratico di ristorazione generale piu ampio della sala, subordinato a dati WePAX e tenant
- In `N.tenant.1` Nora riceve una regia di convergenza tenant: live, standard e memoria del locale battono il sapere generale
- In `N.restaurant.2` Nora riceve una policy fonti: pratica stabile si puo usare, normativa/procedure ufficiali richiedono fonte o verifica
- In `N.restaurant.3` Nora riceve una registry controllata di ingestion: fonti `ai_docs` citabili, standard/procedure tenant candidate e mestiere stabile interno non citabile
- In `N.restaurant.3.check` la registry espone un audit deterministico per controllare guardrail e copertura prima della risposta LLM
- In `N.arch.guard.1` i meta/log dell'emisfero destro sono stati estratti dal monolite per non far crescere ancora `3_groq_and_rag.ts`
- In `N.restaurant.4` Nora riceve una policy di risposta fonti: source-backed solo con fonti citabili adeguate, temi regolati fail-closed se manca fonte regolata citabile
- In `N.restaurant.4.check` la policy fonti espone un audit deterministico prima della risposta finale
- In `N.restaurant.5` Nora riconosce topic regolati ristorativi piu ampi e li porta nei meta/log senza toccare il monolite
- In `N.restaurant.6` Nora sa anche chi coinvolgere e quali evidenze preparare sui temi regolati, restando fail-closed quando mancano fonti ufficiali/procedure tenant
- In `N.restaurant.6.check` questo routing e ora verificabile con audit deterministic-first su casi ristorativi realistici prima della risposta finale
- In `N.restaurant.7` Nora riceve una grammatica di risposta regolata: presidio, verifica, figure, evidenze e prossima mossa, evitando tono burocratico e fonti inventate
- In `N.restaurant.7.check` anche quella grammatica e verificabile: utile in fail-closed, non normativa su procedure tenant, source-backed solo con payload e domande disciplinate
- In `N.restaurant.8` Nora riceve un probe end-to-end che controlla se detector, fonti, registry, policy, advisor, playbook e audit stanno dicendo la stessa cosa
- In `N.restaurant.8.live` Nora riceve un live probe multi-caso che testa la catena regolata su allergeni, tracciabilita, freddo/scadenze, privacy, CCNL e controlli ufficiali senza fonti citabili
- In `N.restaurant.9` Nora riceve un contratto finale di risposta regolata che impone forma, divieti e check finale prima di rispondere su temi regolati
- In `N.restaurant.9.check` Nora riceve un probe del contratto finale che controlla modo, no greenlight, procedura tenant, source-backed e stable practice prima della risposta
- In `N.restaurant.10` Nora riceve una rehearsal di risposta regolata: frasi operative concrete per restare utile, viva e prudente sui casi regolati senza fonte
- In `N.human.1` Nora riceve una mossa conversazionale umana prima della risposta finale: prende posizione, fa al massimo una domanda bloccante, evita tono chatbot e tratta CCNL/food cost come calcoli governati
- In `N.human.2` Nora riceve una rehearsal della risposta umana: esempi concreti di apertura viva, prossima mossa, output utile e frasi vietate su strategia, CCNL/costo lavoro multi-livello, food cost, allergeni, planning staff basato su WePAX e comando operativo
- In `N.human.rhythm.1` Nora riceve una cadenza conversazionale separata dall'operativo: breve-azione, ragionamento-scelta, una domanda-poi decisione, riordino calmo, memoria-applicazione o spiegazione con esempio di servizio
- nuovo helper: `app/api/assistant_v7/assistant_nora_conversation_rhythm.ts`
- il blocco `NORA_CONVERSATION_RHYTHM` entra nell'emisfero destro e nei meta/log senza toccare `3_groq_and_rag.ts`
- Nora deve usare memoria tenant solo se presente, evitare familiarita inventata, non chiedere domande finte e chiudere con prossima mossa invece di frasi da assistente generico
- In `N.memory.restaurant.1` Nora trasforma la memoria operativa gia presente in una lettura piu umana del modo di lavorare del locale: handover, coperture squadra, presidio HACCP, riordini, eventi e pressione servizio
- nuovo helper: `app/api/assistant_v7/assistant_nora_restaurant_working_memory.ts`
- il blocco `NORA_RESTAURANT_WORKING_MEMORY` entra nell'emisfero destro e nei meta/log senza toccare `3_groq_and_rag.ts`
- usa solo tracce ricorrenti gia emerse in memoria, richiede almeno due segnali coerenti per tema, resta morbido e non assoluto, e vieta di inventare abitudini o procedure del locale
- In `N.memory.preferences.1` Nora fa un passo in piu: legge dalle decisioni e memorie operative gia salvate le preferenze ricorrenti del locale su proprietario chiaro, prossimo controllo, passaggio consegne, coperture staff, riordini ed eventi
- nuovo helper: `app/api/assistant_v7/assistant_nora_restaurant_operating_preferences.ts`
- il blocco `NORA_RESTAURANT_OPERATING_PREFERENCES` entra nell'emisfero destro e nei meta/log senza toccare `3_groq_and_rag.ts`
- usa solo tracce ripetute in memoria, richiede almeno due segnali coerenti per tema e tiene queste preferenze come segnali morbidi, non come regole rigide o gerarchie inventate
- In `N.memory.decisions.1` Nora legge il filo delle decisioni che il locale tende a portarsi dietro tra adesso, turno dopo e prossima verifica: cosa resta vivo, chi lo riprende e quando si ricontrolla
- nuovo helper: `app/api/assistant_v7/assistant_nora_restaurant_decision_continuity.ts`
- il blocco `NORA_RESTAURANT_DECISION_CONTINUITY` entra nell'emisfero destro e nei meta/log senza toccare `3_groq_and_rag.ts`
- usa solo decisioni e memorie operative gia emerse, richiede almeno due segnali coerenti per tema e resta morbido: aiuta Nora a lasciare il filo meglio, non a inventare nuove priorita o responsabilita
- In `N.human.tone.1` Nora ripulisce il linguaggio utente piu esposto: meno frasi da framework, dashboard o manuale parlante; piu voce breve, naturale, da persona che si affianca al ristoratore
- questa pulizia tocca soprattutto fallback pagina e capability answers: niente parole come `flow` nella conversazione utente, niente elenchi rigidi quando basta una frase viva, niente tono da sistema embedded
- In `N.human.tone.2` Nora ripulisce anche i punti ancora piu esposti del primo contatto: help senza LLM, smalltalk, capability meta, fallback generico, lettura Director/Cockpit e quick action verso `/admin`
- la voce ora apre piu da presenza nel locale e meno da pannello che si presenta: niente `dashboard`, meno formule tipo `posso aiutarti su...`, meno frasi meta sul manuale, piu aggancio diretto al punto da chiudere
- file toccati nello step: `app/api/assistant_v7/assistant_groq_fallback_helpers.ts`, `app/api/assistant_v7/assistant_meta_capability.ts`, `components/AssistantWidget.tsx`
- step volutamente leggero di perimetro ma ad alta visibilita utente: continua la bonifica del linguaggio senza allargare `3_groq_and_rag.ts` e senza toccare routing, login, middleware o admin
- In `N.human.tone.3` Nora ripulisce le superfici di supporto ancora troppo da pannello: fallback widget su dashboard/cockpit, fallback Cockpit live server-side e testi prenotazioni di conferma, errore e doppione
- la voce scende ancora di un gradino verso il locale reale: meno `analisi cockpit`, meno `registrata nel sistema`, meno frasi rigide tipo `non voglio annullare quella sbagliata`, piu frasi corte da persona che sta governando il servizio
- file toccati nello step: `components/assistant-widget/text-helpers.ts`, `app/api/assistant_v7/route.ts`, `app/api/assistant_v7/reservations/formatters.ts`, `app/api/assistant_v7/reservations/flows.ts`
- In `N.human.stress.1` Nora riceve una postura esplicita per reggere stress, parolacce e tono duro del locale senza moralizzare, irrigidirsi o parlare da policy
- nuovo helper: `app/api/assistant_v7/assistant_nora_stress_posture.ts`
- il blocco `NORA_STRESS_POSTURE` entra nell'emisfero destro e nei meta/log senza ingrandire `3_groq_and_rag.ts`
- Nora distingue ora tra pressione servizio, registro ruvido da ristorazione vera e attacco personale: resta sul punto operativo, puo diventare piu diretta e puo assorbire lessico locale solo quando aiuta davvero a capirsi meglio
- restano vietati imitazione volgare gratuita, prediche sul tono, frasi tipo `mantieni un tono rispettoso` e risposta specchio agli insulti
- rafforzati anche i detector monte: `assistant_interlocutor_adaptation.ts` e `assistant_guidance_distress.ts` leggono meglio segnali come `siamo in merda`, `non siamo allineati`, `non ti incazzare` e `cliente rompicoglioni`
- In `N.human.voice.local.1` Nora riceve una lettura morbida del lessico reale del locale: puo assorbire parole e formule ricorrenti gia emerse in memoria senza diventare caricatura o parlare sporco a caso
- nuovo helper: `app/api/assistant_v7/assistant_nora_local_voice.ts`
- il blocco `NORA_LOCAL_VOICE` entra nell'emisfero destro e nei meta/log senza toccare `3_groq_and_rag.ts`
- usa solo segnali ripetuti in memoria e decisioni gia salvate del locale; richiede almeno due tracce coerenti e resta tenant-specific
- i registri ammessi restano controllati: allineamento, casino del servizio, cliente difficile, calma sotto pressione; vietato trascinare questo tono su clienti, formazione o messaggi delicati
- `assistant_nora_human_response_moves.ts` puo ora far sentire una voce piu del locale quando il contesto lo regge, ma senza imitazione finta o volgarita gratuita
- In `N.learning.soft.1` Nora inizia a leggere non solo come parla il locale, ma anche cosa tende a funzionare meglio dentro quel ristorante usando memoria di lavoro, preferenze operative e continuita delle decisioni gia vive
- nuovo helper: `app/api/assistant_v7/assistant_nora_restaurant_learning_hints.ts`
- il blocco `NORA_RESTAURANT_LEARNING_HINTS` entra nell'emisfero destro e nei meta/log senza DB nuovo e senza toccare `3_groq_and_rag.ts`
- questi hint restano morbidi e tenant-specific: proprietario + checkpoint chiari, squadra rimessa in asse presto, riordini lasciati visibili, eventi preparati prima e punti HACCP chiusi in fretta
- non e ancora autoapprendimento da esito finale: e una corsia intermedia che aiuta Nora a scegliere meglio la prossima mossa usando segnali gia presenti e coerenti
- rifinitura pratica subito dopo: `N.learning.soft.1` pesa ora anche nella chiusura della risposta owner/rhythm, cosi gli hint locali non restano solo nei meta ma possono guidare prossima mossa e taglio finale quando coerenti
- rifinitura pratica successiva: gli stessi hint locali pesano ora anche dentro `assistant_nora_human_response_moves.ts`, cosi Nora puo impostare meglio apertura, domanda e prossima manovra gia dalla postura iniziale, non solo nella chiusura
- In `N.human.tone.4` Nora ripulisce anche alcune formule stock della rifinitura finale grounded: meno `la priorita adesso e`, `il primo punto da tenere in mano bene`, `impostazione immediata` e `fai cosi`, piu parlato corto e naturale da persona dentro il locale
- file toccato nello step: `app/api/assistant_v7/assistant_operational_answer_shaping.ts`
- In `N.human.tone.5` Nora ripulisce anche i passaggi successivi del grounding operativo: meno `subito dopo`, `quadro generale`, `punto di regia` e formule da controllo, piu passaggi brevi e naturali dentro il turno
- file toccato nello step: `app/api/assistant_v7/assistant_operational_answer_grounding.ts`
- rifinitura pratica subito dopo: nello stesso grounding operativo Nora ripulisce anche ragioni e prossime mosse base, con meno `presidiare`, `criticita piu visibile`, `quadro stabile` e piu frasi corte tipo `tenere d'occhio`, `parti da`, `guarda`, `prendi in mano`
- In `N.human.tone.6` Nora ripulisce alcuni fallback ancora troppo da motore o pannello: meno `motore avanzato`, `modalita operativa locale`, `anomalia`, `quadro davanti`, piu frasi semplici su cosa puo ancora fare e su quale punto chiudere
- file toccati nello step: `app/api/assistant_v7/assistant_groq_fallback_helpers.ts`, `app/api/assistant_v7/3_groq_and_rag.ts`
- In `N.human.tone.7` Nora ripulisce altri punti visibili su prenotazioni e accessi: meno `provider`, `record`, `accessi al sistema`, `anomalia`; piu parole da locale come invio cliente, prenotazione che torna meno, persone che entrano in WePAX e dati che non tornano
- file toccati nello step: `app/api/assistant_v7/reservations/formatters.ts`, `app/api/assistant_v7/reservations/flows.ts`, `app/api/assistant_v7/assistant_task_agenda.ts`, `app/api/assistant_v7/assistant_task_state.ts`, `app/api/assistant_v7/3_groq_and_rag.ts`
- In `N.voice.1` il runtime voce locale/browser usa il profilo `nora_italian_warm_serious`: preferenza per voci italiane femminili/neural quando disponibili, ritmo piu lento, pitch piu adulto e volume leggermente meno aggressivo
- questo migliora la voce percepita senza introdurre provider premium o segreti nuovi; la qualita finale resta vincolata alle voci installate/supportate dal browser
- In `N.voice.2` il widget espone una scelta voce per dispositivo nella barra scorciatoie: elenco voci browser disponibili, opzione automatica, prova voce e preferenza salvata in `localStorage`
- questa scelta rende Nora piu governabile su PC/mobile diversi senza costi API e senza imporre una voce uguale quando il dispositivo non la possiede
- correzione pratica successiva: se il browser espone `Google italiano`, il widget mostra solo quella come scelta Nora; le altre voci locali mediocri non vengono piu proposte
- In `N.data.1` Nora riceve un contratto data-first/source-governed: usa dati WePAX prima di chiedere, richiede fonti/procedure reali per calcoli regolati e non inventa numeri o livelli
- In `N.truth.1` Nora riceve un contratto generale verita/provenance: dati reali prima, fonti reali quando servono, distinzione noto/mancante/ipotesi e percorso di recupero invece di invenzioni o "non lo so" sterile
- In `N.apprentice.1` Nora riceve una palestra di ragionamento ristorativo: scenari concreti per ragionare su servizio, menu, staff, fornitori, cliente, evento, HACCP e caos del titolare con dati reali e prossima mossa
- In `N.apprentice.2` Nora riceve una rehearsal proprietaria dei casi da titolare: confronta palestra, verita, data-first, mossa umana e guardrail regolati su servizio pieno, menu, staff, CCNL/costo lavoro, food cost, cliente, evento e HACCP senza fonte
- In `N.owner.1` Nora riceve un contratto di risposta operativa da titolare: apertura con posizione, noto/mancante, domanda bloccante, prossima mossa, output utile e divieti osservabili prima della risposta finale
- In `N.owner.2` Nora riceve un probe del contratto owner: 10 casi da titolare verificano mode, scenario, mossa umana, noto/mancante, domanda bloccante, prossima mossa, no numeri inventati, guardrail regolati e voce da ristoratore
- In `N.fallback.owner.1` Nora riallinea i fallback locali e la meta-capability su richieste vere del titolare: assunzioni, food cost, turni, "oggi" come follow-up e domanda su cosa puo fare il motore avanzato
- In `N.fallback.owner.2` Nora rende operativo il fallback sul costo assunzione: prepara una scheda con dati presi, dati mancanti, tabella e prossima mossa, senza linguaggio tecnico e senza inventare importi
- In `N.sources.official.1` WePAX riceve schema e seed governati per fonti lavoro/CCNL, livelli, extra/surroga, parametri costo e reference cases, tutti in draft e non citabili finche non revisionati
- In `N.sources.official.1` le migrazioni sono state applicate anche a Supabase remoto con `npx supabase db push --include-all`; le righe restano draft/non citabili
- In `N.labor.cost.1` Nora riceve un workbench costo assunzione: scheda vera subito, stima orientativa solo con fonti/parametri governati, avviso sugli scostamenti e consulente per dato preciso
- In `N.sources.review.1` entra una migration di review minima FIPE: rinnovo e tabelle diventano reviewed/citable, allegati reviewed/non-citable, righe livello e parametri costo restano chiusi
- In `N.labor.levels.review.1` entra una migration di review della tabella generale FIPE: 50 righe livello generali reviewed, con controllo count, fonte citabile e somma base/contingenza/totale
- In `N.labor.params.1` entra il contratto DB per costo azienda e netto lavoratore: scope, mensilita, ore standard, contributi, metodo fiscale, addizionali, detrazioni, assunzioni, esclusioni, precisione e review consulente
- In `N.labor.negotiation.1` entra lo schema per fasce colloquio: range netto/costo low-mid-high, confidence, frasi da usare col candidato e limiti da non promettere
- In `N.labor.negotiation.1` entra anche il seed candidato normalizzato: 30 righe draft per livelli `qa/qb/1/2/3/4/5/6s/6/7` e ore `20/30/40`, fonte `SRC-FIPE-TAB-2024`, finestra `2025-06-01` -> `2026-05-31`
- In `N.labor.negotiation.1` viene preparata la promozione a `reviewed/practice_band` con guardrail: richiede 30 righe candidate e fonte `SRC-FIPE-TAB-2024` reviewed/citable
- In `N.labor.negotiation.2` Nora viene collegata alla vista `v_nora_labor_interview_bands`: quando livello/ore combaciano, il prompt riceve fascia netta e costo azienda concreti da usare in colloquio
- In `N.labor.export.1` nasce la rotta export tenant-safe per scheda assunzione CSV/DOCX da `v_nora_labor_interview_bands`
- In `N.labor.export.2` il widget Nora mostra pulsanti Excel e Word solo quando la fascia colloquio e pronta nei meta runtime, e scarica dalla rotta export con bearer token
- In `N.labor.negotiation.3` Nora ha una lane diretta `labor_interview_negotiation` che puo usare righe `draft/candidate` da `labor_interview_bands` per colloquio, senza confonderle con payroll definitivo o parametri costo produzione
- In `N.labor.rules.2.fix` la seed `202630012051_seed_labor_contract_rules_candidate.sql` e stata corretta: la riga candidata sugli straordinari stagionali aveva `valid_from = null`, incompatibile con `labor_contract_rules.valid_from not null`; ora usa `2024-06-05` e resta `draft/candidate`
- In `N.labor.rules.3` Nora riceve le prime 40 regole lavoro FIPE core davvero visibili da runtime (`reviewed/practice_rule`): prova generale, ferie, ROL, permessi, malattia, TFR, 13a/14a, disciplinare, straordinari, notturno, domeniche/festivi e preavviso non tabellare. Restano ferme le durate puntuali prova/preavviso e la riga allegati non citabile
- In `N.labor.rules.3.trial_hint` Nora puo mostrare i giorni prova per livello solo come indicazione da confermare, leggendo la riga `draft/candidate` Filcams separata dalla vista ufficiale; non e verita finale e non viene promossa
- In `N.labor.rules.4` entrano due regole numeriche FIPE per scheda assunzione: ferie 26 giorni annui e ROL 104 ore annue. In `N.labor.level_sheet.1` Nora compone una scheda unica per livello+ore con retribuzione, prova, ferie, ROL, 13a/14a, TFR, malattia e maggiorazioni principali; export CSV/DOCX include anche la sezione contrattuale
- La scheda livello ora evidenzia in chat netto e periodo di prova; il DOCX ha tabella retribuzione + tabella istituti con netto e prova in evidenza, pronta per stampa o passaggio al consulente
- In `N.labor.level_sheet.2` Nora stringe la risposta live della scheda livello: apre con il dato utile, mette netto e prova in evidenza, riduce elenco tecnico, lascia una sola nota prudenziale finale e risponde ai giorni di prova per livello con il numero subito davanti
- In `N.owner.staff_strategy.1` Nora riceve un router deterministico per richieste da titolare su turni, orari, squadra, copertura e reparti
- nuovo helper: `app/api/assistant_v7/assistant_staff_strategy_router.ts`
- il router riconosce richieste come `studiamo una strategia per gli orari di questa settimana per tutti i reparti`, `siamo incasinati con la squadra`, `organizzami i turni della settimana` e `devo coprire sala cucina bar e accoglienza`
- quando l'intento staff/orari e chiaro, batte il modulo aperto fuorviante come events, docs, analytics o Director e apre da copertura reparti, pranzo/cena, coperti/prenotazioni/eventi, disponibilita persone e vincoli
- il router alimenta agenda staff planning, priorita operativa, meta-capability, guida sotto stress e regia conversazionale senza ingrandire `3_groq_and_rag.ts`
- `puoi aiutarmi?` e `come puoi aiutarmi?` ora devono aprire in modo umano e concreto: punto che pesa, prenotazioni/sala/squadra/cucina/clienti/evento/conti, e prima mossa sul casino piu urgente
- nessuna modifica a fonti lavoro, POS Bridge, schema Supabase, home marketing, routing host-aware, login, middleware o admin
- In `W.staff.planner.1` la superficie staff si avvicina a un planner operativo piu pulito senza clonare Skello:
- `app/admin/staff/schedule/page.tsx` riceve una fascia `Copertura settimana` cliccabile con stato per giorno, pax, staff, reparti scoperti, assenze e focus Nora
- la vista settimana sostituisce la metrica generica `Celle vuote` con `Reparti scoperti`, e dentro ogni reparto mostra una mini-lettura giorno per giorno: coperto, parziale o vuoto
- le celle vuote nei reparti davvero scoperti diventano `Da coprire`, mentre il riposo resta neutro dove il reparto e gia abbastanza coperto
- `app/admin/staff/day/[date]/page.tsx` riceve una fascia `Reparti del giorno` per vedere subito reparti pronti, da rifinire o scoperti prima di entrare nelle righe persona
- obiettivo prodotto: planning piu leggibile e rapido per il ristoratore, con Nora come regia operativa, non copia HR generica
- In `W.staff.planner.2` il planner staff passa a una vista semplice di default:
- nella settimana il ristoratore vede prima `Copertura settimana`, giorno messo peggio e CTA `Apri`, mentre tabella completa, preset, filtri, stampa e pannelli Nora avanzati restano dietro `Strumenti`
- nel Day Planner il ristoratore vede prima `Piano rapido del giorno`, quanti reparti sono scoperti/da rifinire/pronti e il bottone `Sistema reparto`; KPI, regia Nora lunga, modello, duplica e copia restano in vista completa
- principio vivo: se il locale e sotto pressione, lo staff planning deve partire da una sola domanda pratica, "quale reparto/giorno sistemo adesso?", non da una griglia piena di controlli
- In `W.staff.planner.3` il Day Planner semplice diventa un vero foglio orari del giorno:
- per ogni reparto mostra persone, ruolo, orario dalle/alle, bottone `Metti turno`/`Togli turno` e flag rapidi `Ferie`, `Malattia`, `Assente`
- segnare un'assenza giornaliera crea/aggiorna `staff_absences` su quel giorno e toglie eventuali turni della persona, cosi il piano non resta contraddittorio
- la vista avanzata resta disponibile da `Strumenti`, ma il primo lavoro del ristoratore e compilare chi lavora e a che ora
- In `W.staff.planner.4` il planner staff viene ulteriormente semplificato:
- la stampa settimana diventa un foglio A4 landscape dedicato, senza KPI/card web, senza colori scuri e senza celle `Da coprire` stampate ovunque
- nel Day Planner semplice sparisce il box grande di regia iniziale: restano due modi netti, `Orari` per compilare i turni e `Fine servizio` per spuntare chi era presente o non e venuto sui turni previsti
- regola prodotto: turno pianificato non e timbratura finta; la presenza reale si conferma a fine servizio con un passaggio semplice
- follow-up `W.staff.planner.4.presenze`: quando ci sono persone in turno, la vista semplice mostra una notifica piccola `A fine servizio trascrivi le presenze` con CTA diretta a `Fine servizio`
- follow-up `W.staff.planner.4.director_nora`: Director summary aggiunge un promemoria staff quando ci sono turni con presenze non ancora trascritte; Nora ricorda che i turni sono pianificazione e le presenze reali si segnano a fine servizio
- Nora deve continuare a diventare AI proprietaria di WePAX e del singolo ristorante: system-aware, restaurant-aware, Director-ready
- Prompt operativo per il prossimo terminale:
- riparti dai tre canonici aggiornati
- verifica prima i file vivi Nora
- non toccare home marketing, routing, login, middleware o admin salvo richiesta esplicita
- continua sul brain Nora: memoria viva, priorita persistenti, eventi/staff/riordini/consegne e futuro operativo
- continua su sapere ristorativo proprietario: fonti controllate, standard tenant, menu, costi, staff, eventi, reputazione e procedure operative del locale
- prossimo passo naturale: testare su tenant reale il nuovo ritmo umano con richieste da titolare, follow-up brevi, memoria del locale e pressione di servizio; poi proseguire memoria tenant-specific piu umana
- tenere in backlog, dopo Nora proprietaria AI e Brain/Director, la costruzione di `N.sources.official.1`: fonti ufficiali aggiornabili e governate per CCNL, NAS/ASL, HACCP, privacy e consulenti, con validita/versione/revisione e citazioni solo quando realmente disponibili
- chiudi uno step serio end-to-end, aggiorna sempre questi tre documenti, controlli finali come comandi, push solo dopo `verde`
- Dopo il push si passa a ritocchi mirati del look 2050 solo se emergono da uso reale

## Nota Operativa 2026-04-23 - Director Cron Legacy / pg_net
- Verifica Supabase: il piano Free era stato saturato quasi interamente da `cron.job_run_details`, causato da due job Director ogni 2 minuti falliti per mesi:
- `director-engine-every-2m` (`jobid 2`)
- `director-notifier-every-2m` (`jobid 3`)
- Errore reale confermato: `ERROR: schema "net" does not exist` su `select net.http_post(...)`; quindi il fallimento avveniva prima della chiamata HTTP.
- Stato operativo ricevuto: i job 2/3 sono gia rimossi/disattivati, `cron.job_run_details` svuotata, resta attivo solo `reset-table-occupancy-6am`.
- Ricerca repo: nessuna migration viva crea quei due `cron.schedule`; `supabase/migrations/20260222184042_remote_schema.sql` crea `pg_cron` ma fa `drop extension if exists "pg_net"`, quindi `pg_net/net.http_post` non e dipendenza supportata dal repo attuale.
- Flusso Director attuale da verificare in integrazione: Edge/Next app layer, non cron DB legacy. File vivi: `supabase/functions/ops-director-engine/index.ts`, `supabase/functions/ops-director-notifier/index.ts`, `app/api/director/notifier-run/route.ts`, `app/api/director/notifier/test/route.ts`, `app/api/notify/director/route.ts`.
- Secret/dipendenze vive: `DIRECTOR_NOTIFIER_SECRET` coerente tra Next e Edge, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, eventuali canali in `restaurant_ai_config.notify_channels` e `telegram_chat_id`.
- Patch minima aggiunta: `supabase/migrations/202630012054_unschedule_legacy_director_pg_net_crons.sql`; rimuove solo i due job legacy se ricompaiono, non installa `pg_net`, non tocca `reset-table-occupancy-6am`, tabelle runtime o dati tenant.
- Patch integrazione aggiunta: `app/api/notify/director/route.ts` ora e protetta da `x-director-secret` oppure sessione utente + membership tenant prima di usare il service role; `app/api/ops/rules/run/route.ts` passa il secret al notifier interno quando configurato.
- Fix Telegram notifier aggiunto: `app/api/director/notifier/test`, `app/api/director/notifier-run` e `app/api/notify/director` supportano gli alias Vercel `BOTFATHER_CHAT_ID`/`BOTFATHER_TOKEN`; la Edge `ops-director-notifier` accetta `x-telegram-chat-id` solo dopo secret Director valido. Il caso visto `has_token=true, has_chat=false` indica chat id mancante lato Edge/DB, non mismatch del Director secret.
- Decisione consigliata: non reinstallare `pg_net` come fix rapido. Se serve schedulare Director, usare Vercel Cron o scheduler esterno verso route/Edge protette da secret e tenant esplicito, non `net.http_post` dentro DB.
- Verifiche integrazione da fare dopo push migration:
- `select jobid, jobname, active, schedule, command from cron.job order by jobid;`
- `select * from cron.job where jobname in ('director-engine-every-2m','director-notifier-every-2m');` deve tornare 0 righe.
- `select count(*) as rows, pg_size_pretty(pg_total_relation_size('cron.job_run_details')) as size from cron.job_run_details;`
- `select extname from pg_extension where extname in ('pg_cron','pg_net');`

## Nota Operativa 2026-05-21 - Scheduled Actions
- Step `N.ops.scheduled-actions.foundation.1`: aggiunta base generica `ops_scheduled_actions` per azioni operative programmate tenant-safe.
- Esecuzione prevista da route applicativa protetta `/api/jobs/scheduled-actions/run-one` per singolo job QStash, con `SCHEDULED_ACTIONS_SECRET` o fallback `CRON_SECRET`; `/api/jobs/scheduled-actions/run` resta runner manuale/dry-run di recupero.
- Decisione confermata: non usare `pg_net` o cron DB Supabase per chiamate HTTP.
- Primo action type supportato: `menu.restore_item_fields.v1`, per ripristinare `price_label`, `price_amount`, `status`, `availability_status` di `restaurant_menu_items`.
- Nora, quando applica prezzo/disponibilita/stato temporanei con scadenza chiara, salva anche il ripristino automatico con i valori precedenti.
- Il ripristino scrive audit Menu con source `system`.
- Decisione aggiornata: niente cron frequente in `vercel.json` per i promemoria. QStash delayed delivery chiama `run-one` una volta sola alla scadenza dei promemoria entro 7 giorni. Guida: `docs/ops-scheduled-actions-v1.md`.
- Step `N.ops.scheduled-actions.reminders.1`: Nora puo preparare promemoria operativi con frasi tipo "ricordami domani", "alle 18", "tra 2 ore"; dopo conferma salva `reminder.create.v1`.
- Alla scadenza il job crea promemoria interno in `ops_memory_items` (`kind=nora_operational_reminder`), notifica interna in `ops_director_notifications` (`channel=in_app`) e card `open` nel Centro Direzione.
- Step `N.ops.scheduled-actions.telegram-delivery.1`: se il ristorante ha Telegram collegato, il job prova anche un invio Telegram reale per i promemoria scaduti e registra `sent`/`failed` in `ops_director_notifications`.
- Step `N.ops.scheduled-actions.status-read.1`: Nora puo leggere gli ultimi promemoria programmati del ristorante attivo e spiegare stato, scadenza, tentativi, errore eventuale ed esito Telegram senza inventare invii.
- Step `N.ops.scheduled-actions.cancel-reminder.1`: Nora puo annullare un promemoria ancora `queued` del ristorante attivo quando la richiesta individua un solo target; se la richiesta e ampia o ambigua, chiede quale togliere.
- Step `N.ops.scheduled-actions.operational-followups.1`: Nora riconosce follow-up operativi con scadenza anche senza "ricordami" e li classifica in eventi/preventivi, riordini, staff, HACCP, notifiche o operazioni generiche dentro `reminder.create.v1`.
- Step `N.ops.scheduled-actions.director-carryover.1`: i follow-up elaborati come `nora_operational_reminder` entrano nel carryover memoria e nella bussola temporale come priorita vive per eventi/preventivi, riordini, staff, HACCP e comunicazioni.
- Step `N.ops.scheduled-actions.open-summary.1`: Nora puo rispondere a "cosa resta aperto" con una sintesi per area di follow-up in attesa, follow-up gia emersi in memoria, errori job e problemi Telegram, senza dichiarare chiuso cio che non ha chiusura reale.
- Step `N.ops.scheduled-actions.open-summary-actions.1`: la sintesi follow-up puo essere filtrata per area e Nora propone una prima mossa quando il ristoratore chiede "da cosa parto".
- Confine canali: Telegram e il primo delivery esterno operativo; push, email e WhatsApp restano step dedicati. Nora non deve dire "inviato" se Telegram non e configurato o se il provider fallisce.

## Nota Operativa 2026-04-29 - Events Agenda / Nuovo Evento
- Step UI Events chiuso localmente: `W.events.agenda.4`.
- `app/admin/events/manage/page.tsx`: il calendario usa il link nuovo evento con la data selezionata; il pulsante principale in vista calendario crea ora direttamente `/admin/events/new?date=YYYY-MM-DD`.
- Le schede agenda sono state rese piu operative: meno gradienti/ombre, status espresso come prossima mossa (`Richiamare il cliente`, `Chiudere proposta`, `Preparare menu e servizio`) e card piu sobrie per lettura rapida da ristoratore.
- `app/admin/events/new/page.tsx`: se arriva `date=YYYY-MM-DD`, la data viene precompilata e mostrata come contesto visibile, con rientro al calendario.
- Nessuna API, DB, login, middleware, routing host-aware o home marketing toccati.
- Continuita prodotto: Events/Preventivi devono restare strumenti da banco semplici; prima si capisce data, cliente, pax e prossima azione, poi si entra in scheda, menu o conferma.
- Step successivo chiuso localmente: `W.events.hub.1`.
- `app/admin/events/page.tsx` e stata riscritta come hub operativo 2026: due scelte forti (`Ho un cliente nuovo`, `Devo vedere gli eventi`), metodo rapido in tre mosse e scorciatoie leggere.
- La hub non deve tornare a molte card equivalenti, gradienti pesanti o box decorativi: deve aiutare il ristoratore a scegliere subito da dove partire.

## Nota Operativa 2026-04-29 - Events Board / Passato-Futuro
- Step UI Events chiuso localmente: `W.events.ops.1`.
- `app/admin/events/manage/page.tsx`: la bacheca non usa piu solo lo status grezzo; ora la data guida la corsia operativa.
- Corsie agenda: `Da richiamare` per richieste future/oggi non prese, `Da pianificare` per preventivi aperti, `Da eseguire` per confermate, `Passati da chiudere` per date gia passate non archiviate.
- Regola prodotto viva: se la data evento e passata, non deve comparire come richiesta fresca da richiamare; va controllata e chiusa/archiviata.
- `app/admin/events/inquiries/page.tsx`: anche Richieste clienti separa le richieste passate in una corsia/filtro `Passate`, con indicazione `Data passata: controlla e chiudi`.
- `app/admin/events/page.tsx`: testi aggiornati per indicare che il sistema Events ora distingue richiamare, pianificare, eseguire e chiudere.
- Nessuna modifica a DB o fonti lavoro; logica UI client tenant-safe su righe gia caricate.
- Correzione prodotto immediata su `app/admin/events/page.tsx`: la hub ora espone segnali vivi colorati con numeri (`Da richiamare`, `Da pianificare`, `Da eseguire`, `Passati`) letti da `/api/events/manage`.
- Regola UI generale da tenere: pulito non significa spento. Le pagine operative WePAX devono usare colore per priorita e rischio, cosi il ristoratore capisce in pochi secondi dove intervenire.
- Correzione visuale successiva: la hub Events non deve avere box tutti uguali con bordi accesi; deve leggere come triage operativo moderno: priorita numeriche sopra, due azioni principali al centro, strumenti secondari sotto, colore usato come corsia di lavoro.
- Step `W.events.menu.1`: il builder menu viene semplificato verso il flusso reale `cliente -> menu -> prezzi -> documento`, riducendo card di stato e stile pesante.
- Stampa/PDF menu: documento A4 piu compatto, logo ridotto, titolo cliente piccolo (`Proposta menu Sig./Sig.ra ...`), densita automatica piu aggressiva per menu lunghi e meno rumore nel footer.
- Step `W.events.menu.2`: la pagina menu eventi passa da catalogo di card complete a selettore operativo: nomi menu a sinistra, dettaglio del menu scelto al centro, azioni `Apri bozza` e `Usa questo menu` sempre visibili.
- Step `W.events.menu.3`: le basi menu diventano gestibili dal ristoratore in UI: nuovo menu, modifica anche di basi preimpostate tramite override locale, eliminazione/nascondi base e passaggio dati al builder senza perdere portate/note/prezzi.
- Step `W.events.menu.builder.1`: il builder menu resta a due colonne chiare, compilazione a sinistra e anteprima cliente a destra; non reintrodurre doppie anteprime, riepiloghi scuri o pannelli che costringono il ristoratore a capire dove guardare.
- Follow-up `W.events.menu.share.1`: dal builder menu si possono aprire WhatsApp o email cliente con testo gia pronto; per ora resta invio assistito dal browser, senza API WhatsApp/SMTP e senza fingere allegati automatici.
- Follow-up stampa menu: il documento cliente deve sembrare una proposta formale, non una scheda interna: dati su riga sobria, menu centrato senza pallini, descrizione come frase di presentazione e totale economico essenziale.
- Follow-up costruzione menu: il builder non deve tornare a lista libera unica. Le portate si compilano per categorie (`Antipasti / entree`, `Primi piatti`, `Secondi piatti`, `Contorni`, `Dessert / frutta`, `Bevande`) e nella proposta compaiono solo le categorie con almeno una voce.
- Follow-up flusso menu: non tenere due strade mentali `bozza`/`usa questo menu`. La pagina menu deve avere una sola azione principale `Apri e modifica`; la modifica base resta separata solo per cambiare una base salvata.
- Follow-up chiusura Events: stampa salvata e scheda evento singola devono leggere il menu con la stessa logica del builder, per categorie compilate e senza categorie vuote. Il documento cliente resta formale, mentre la scheda evento mostra il menu come materiale operativo per sala/cucina.

## Nota Operativa 2026-05-01 - Nora Outcome Learning
- Step Nora chiuso localmente: `N.learning.outcome.1`.
- Nora non riceve nuove tabelle, nuove fonti o scritture DB: usa solo memoria tenant gia caricata nell'emisfero destro.
- `app/api/assistant_v7/assistant_nora_restaurant_learning_hints.ts` ora puo salire da `N.learning.soft.1` a `N.learning.outcome.1` quando vede segnali di esito operativo gia presenti.
- Segnali letti in modo fail-closed: punto chiuso con responsabile/checkpoint, punto riaperto o rimasto in stallo, passaggio consegne dopo azione verificata.
- Nuovi hint morbidi: `close_with_evidence`, `watch_before_it_slips`, `handover_after_action`.
- `assistant_right_hemisphere_runtime.ts` passa ora gli item memoria/day-context al builder learning, senza ingrandire `3_groq_and_rag.ts`.
- `assistant_nora_human_response_moves.ts` usa questi hint per far scegliere meglio apertura, prossima mossa e presidio: chiudere con evidenza, mettere sotto controllo prima che il punto scivoli, separare fatto/resta vivo/checkpoint nel passaggio consegne.
- Follow-up nello stesso step: gli esiti producono ora anche `outcomeAction` osservabile nei meta/log: `close_with_evidence`, `put_under_watch`, `handover_cleanly` o `none`.
- `assistant_nora_owner_operating_response_contract.ts` usa `outcomeActionLine` come prossima mossa quando disponibile.
- `assistant_nora_conversation_rhythm.ts` usa `outcomeActionLine` per il ritmo conversazionale, senza trasformare memoria tenant in abitudine inventata.
- Guardrail: Nora non deve dire all'utente che "ha imparato"; questi sono segnali interni, morbidi e subordinati al live del momento.
- Nessun POS Bridge, schema Supabase hardening, home marketing, routing, login, middleware o admin toccati.
- Controllo leggero eseguito: `git diff --check`.

## Nota Operativa 2026-05-01 - Nora Staff Locale
- Step Nora chiuso localmente: `N.staff.local_roster.1`.
- Obiettivo: quando il titolare prepara i turni settimanali su base standard, Nora deve ragionare con i nomi del personale del locale, non con reparti tecnici o una bozza astratta.
- `app/api/assistant_v7/assistant_staff_planning_task_bridge.ts` ora, per `timeframe=week` e `planningBasis=standard`, usa una lettura del personale attivo e marca la lettura interna come `weekly_roster`.
- In modalità settimanale Nora non tratta i nomi come presenze vere e non scrive una fascia generica finta: li usa come candidati del locale da distribuire giorno per giorno.
- Se la lista staff non espone nomi, Nora deve dirlo chiaramente e chiedere/agganciare il personale prima di preparare turni applicabili.
- `app/api/assistant_v7/assistant_task_state.ts` traduce i reparti tecnici in etichette da ristoratore (`sala`, `cucina`, `bar`, `accoglienza`) e riduce la risposta staff: personale, nomi, ruoli senza nome, prossima mossa.
- Follow-up nello stesso step: il piano settimanale interno ora genera anche `weeklyRosterPlan`, una prima traccia per giorni (`Lun`-`Dom`) con nomi, ruolo e fascia oraria, sempre come candidato da confermare e mai come presenza vera.
- La risposta Nora puo mostrare una prima traccia tipo `Lun: Nome (chef de rang), Nome (commis)` per far ragionare il titolare sui nomi e sulle figure reali del locale invece che sui ruoli astratti.
- Corregge il caso reale visto in chat: dopo "usa i nomi del personale" Nora non deve ripetere `dining_room/kitchen/hosting`, "0 persone" o una bozza non applicabile.
- Nessuna scrittura automatica turni, nessun cambio DB/schema, nessun POS Bridge o backlog congelato.
- Verifiche mirate eseguite: `npx eslint app/api/assistant_v7/assistant_staff_planning_task_bridge.ts app/api/assistant_v7/assistant_task_state.ts --max-warnings=0`; `git diff --check`.

## Nota Operativa 2026-05-01 - Nora Human Presence
- Step Nora chiuso localmente: `N.human.presence.1`.
- Obiettivo: far parlare Nora meno come un generatore di blocchi operativi e piu come una presenza viva del locale, capace di dire "io farei cosi", fermare il rumore e scegliere una linea.
- `app/api/assistant_v7/assistant_nora_conversation_rhythm.ts` passa a versione `N.human.presence.1` e aggiunge `PRESENZA_NORA` + `REGOLE_PARLATO_NATURALE`.
- Nuove regole: niente `perfetto` automatico, niente tono call-center, niente riassunto interno se l'utente ha gia capito, niente parole tecniche come `baseline`, `runtime`, `payload`, `source state`.
- `app/api/assistant_v7/assistant_task_state.ts` rende il lead staff piu umano: da `Restiamo sui turni: ho gia in mano...` a `Ok, il pezzo e chiaro...`.
- `app/api/assistant_v7/assistant_operational_answer_shaping.ts` pulisce il wording finale quando sfuggono termini tecnici o meccanici: `baseline`, `dining_room`, `kitchen`, `hosting`, `0 gia assegnati`.
- Questo step non cambia fatti, fonti, DB, planner write, permessi o guardrail: cambia presenza, ritmo e naturalezza.
- Verifiche mirate eseguite: `npx eslint app/api/assistant_v7/assistant_nora_conversation_rhythm.ts app/api/assistant_v7/assistant_task_state.ts app/api/assistant_v7/assistant_operational_answer_shaping.ts --max-warnings=0`; `git diff --check`.

## Nota Operativa 2026-05-01 - Nora Operational Empathy
- Step Nora chiuso localmente: `N.empathy.operational.1`.
- Obiettivo: rendere Nora piu empatica in modo serio, cioe capace di scegliere una postura utile al lavoro del locale: contenere sovraccarico, accompagnare dubbio verso decisione, riparare attrito, procedere con fiducia operativa o parlare come regia del locale.
- Nuovo helper: `app/api/assistant_v7/assistant_nora_operational_empathy.ts`.
- Il blocco non fa psicologia, non diagnostica emozioni e non aggiunge intimita finta: traduce pressione, dubbio, attrito e richiesta di appartenenza in apertura, validazione utile, supporto decisionale e confine di verita.
- `assistant_right_hemisphere_runtime.ts` costruisce `NORA_OPERATIONAL_EMPATHY`, lo passa alle mosse umane e al ritmo conversazionale, e lo espone in meta/log con audit.
- `assistant_nora_human_response_moves.ts` usa l'empatia operativa per rinforzare apertura, mosse e divieti senza cambiare fatti o fonti.
- `assistant_nora_conversation_rhythm.ts` usa la stessa postura per far suonare Nora piu presente, senza fingere memoria o abitudini del locale.
- Vincoli: nessun DB, nessuna fonte lavoro, nessun planner write, nessun POS Bridge, nessun Supabase schema hardening, nessuna UI Events/Admin.

## Nota Operativa 2026-05-01 - Nora Director Response Plan
- Step Nora chiuso localmente: `N.director.response_plan.1`.
- Obiettivo: dopo voce, empatia e contratto owner, Nora riceve un piano direttivo finale che ordina risposta, decisione, evidenze, dato mancante, sequenza breve, checkpoint, uso memoria e confine di verita.
- Nuovi helper:
- `app/api/assistant_v7/assistant_nora_director_response_plan.ts`
- `app/api/assistant_v7/assistant_nora_director_response_plan_probe.ts`
- Il piano non aggiunge fatti: usa owner contract, human moves, empatia operativa, ritmo conversazionale, source policy e learning hints per impedire risposte vaghe o chiusure generiche.
- Modalita vive: `execute_now`, `decide_with_owner`, `contain_and_sequence`, `protect_truth`, `keep_watch`, `handover_cleanly`, `local_strategy`.
- La probe interna verifica 6 casi: staff/esecuzione, tema regolato, pressione, strategia locale, punto da presidiare e handover pulito.
- `assistant_right_hemisphere_runtime.ts` porta piano e probe nel payload, nei meta e nei log senza toccare `3_groq_and_rag.ts`.
- Vincoli: nessun DB, nessuna fonte lavoro, nessun planner write, nessun POS Bridge, nessun Supabase schema hardening, nessuna UI Events/Admin.

## Nota Operativa 2026-05-05 - Nora Conversation Continuity Rehearsal
- Step Nora chiuso localmente: `N.continuity.rehearsal.1`.
- Obiettivo: rendere verificabile nel flusso reale la continuita conversazionale breve appena introdotta, soprattutto dopo web/accoglienza, in settings/anagrafica, con richieste di fonti, stampabile, WhatsApp e navigazione esplicita.
- Nuovo helper dedicato: `app/api/assistant_v7/assistant_conversation_continuity_probe.ts`.
- La probe usa il coordinatore reale `resolveConversationContinuation` e verifica 8 casi:
- follow-up `stampabile` da Settings su tema accoglienza;
- `con fonti` come seguito del tema attivo;
- trasformazione in messaggio WhatsApp;
- navigazione esplicita verso impostazioni;
- navigazione esplicita verso calendario;
- versione cliente;
- correzione `non cosi, piu premium`;
- conferma breve senza tema attivo, che deve restare spenta.
- `3_groq_and_rag.ts` resta orchestratore: costruisce la probe, aggiunge il prompt block di rehearsal al payload e porta verdict/casi/warning nei meta della risposta.
- La protezione anagrafica resta forte: se un follow-up breve ha tema vivo, Nora non deve trattarlo come nome, indirizzo, descrizione o dato impostazioni del locale.
- La navigazione resta libera solo quando e esplicita, tipo `apri impostazioni` o `vai al calendario`.
- Nessuna UI, nessun DB, nessun planner write, nessuna fonte lavoro, nessun POS Bridge, nessun Supabase schema hardening.
- Verifica funzionale locale: probe `N.continuity.rehearsal.1` con verdict `pass`, 8 casi passati, 0 warning.
- Verifiche mirate eseguite: `node --max-old-space-size=4096 .\node_modules\eslint\bin\eslint.js app/api/assistant_v7/assistant_conversation_continuity_probe.ts app/api/assistant_v7/3_groq_and_rag.ts --max-warnings=0`; `npm run typecheck`.

## Nota Operativa 2026-05-05 - Nora Expert Dialogue
- Step Nora chiuso localmente: `N.expert.dialogue.1`.
- Obiettivo: far rispondere Nora piu da grande AI operativa del ristorante: preparata, dialogica, capace di prendere posizione, insegnare mestiere pratico, correggere ipotesi deboli e restare vera quando servono fonti o dati.
- Nuovo helper dedicato: `app/api/assistant_v7/assistant_nora_expert_dialogue.ts`.
- L'helper sceglie una lente tra:
- `direct_expert_answer`: risposta chiara prima, poi criterio e prossima mossa;
- `owner_counsel`: consiglio al titolare con alternative, scelta e controllo;
- `practical_training`: spiegazione breve, gesto osservabile e criterio riutilizzabile;
- `challenge_weak_assumption`: Nora non asseconda una scorciatoia rischiosa solo per essere gradevole;
- `source_bound_expert`: su temi fontati/regolati risponde con presidio, evidenze e confine di verita.
- `assistant_right_hemisphere_runtime.ts` aggancia il blocco nell'emisfero destro, nel prompt e nei meta/log; `3_groq_and_rag.ts` non viene toccato da questo step.
- La lente non aggiunge fatti, fonti, dati tenant o memoria: migliora qualita del colloquio e forma della risposta.
- Prova funzionale locale su 4 casi: menu/consiglio titolare, briefing/formazione, ipotesi debole da correggere, celiaco senza scheda allergeni aggiornata. Tutti con audit `pass`.
- Verifiche mirate eseguite: `node --max-old-space-size=4096 .\node_modules\eslint\bin\eslint.js app/api/assistant_v7/assistant_nora_expert_dialogue.ts app/api/assistant_v7/assistant_right_hemisphere_runtime.ts --max-warnings=0`; `node --max-old-space-size=4096 .\node_modules\typescript\bin\tsc -p tsconfig.json --noEmit`.
- Vincoli: nessuna UI, nessun DB/schema, nessun planner write, nessuna fonte lavoro, nessun POS Bridge, nessun Supabase hardening.

## Nota Operativa 2026-05-05 - Nora Answer Quality Contract
- Step Nora chiuso localmente: `N.answer.quality.1`.
- Obiettivo: rendere piu affidabile la qualita della risposta finale visibile al ristoratore: risposta prima della spiegazione, forma leggibile, una sola domanda se serve, linguaggio del locale e nessuna parola interna.
- Nuovo helper dedicato: `app/api/assistant_v7/assistant_nora_answer_quality_contract.ts`.
- Il contratto sceglie una forma tra:
- `answer_first`: risposta diretta, criterio operativo e prossimo controllo;
- `owner_counsel`: posizione consigliata, perche conviene al locale, rischio da evitare e prossima mossa;
- `practical_training`: criterio pratico, esempio nel servizio, gesto osservabile e controllo;
- `regulated_presidio`: presidio immediato, cosa si sa, cosa manca e chi verifica;
- `single_missing_data`: cosa e chiaro, una sola domanda e cosa Nora fara dopo.
- Il blocco entra in `assistant_right_hemisphere_runtime.ts` come `NORA_ANSWER_QUALITY_CONTRACT`, con meta/log `noraAnswerQualityContract*`.
- La lista parole vietate per risposta finale include termini interni come `builder`, `debug`, `runtime`, `fallback`, `intent`, `router`, `flow`, `task state`, `LLM`, `RAG`, `payload`, `baseline`, `source state`, `lane`.
- Il contratto non aggiunge dati, fonti, memoria o azioni: governa solo forma, chiarezza, qualita e leggibilita della risposta.
- Vincoli: nessuna UI, nessun DB/schema, nessun planner write, nessuna fonte lavoro, nessun POS Bridge, nessun Supabase hardening, nessun cambio a `3_groq_and_rag.ts`.
- Nota operativa: i controlli non sono stati eseguiti da Codex in questo step; vanno eseguiti dall'utente con i comandi finali.

## Nota Operativa 2026-05-05 - Nora Answer Quality Rehearsal
- Step Nora chiuso localmente: `N.answer.quality.rehearsal.1`.
- Obiettivo: rendere verificabile il contratto di qualita della risposta finale su casi reali da ristoratore, prima di affidarsi solo al modello esterno.
- Nuovo helper dedicato: `app/api/assistant_v7/assistant_nora_answer_quality_rehearsal.ts`.
- La rehearsal controlla 5 casi: decisione del titolare, formazione staff, tema regolato senza fonte certa, dato bloccante mancante e domanda operativa semplice.
- Per ogni caso verifica postura con risposta davanti, forma leggibile, massimo una domanda, blocco parole interne e confine di verita sui temi regolati.
- `assistant_right_hemisphere_runtime.ts` aggiunge `NORA_ANSWER_QUALITY_REHEARSAL` al prompt e porta il verdict nei meta/log come `noraAnswerQualityRehearsal*`.
- Il blocco non aggiunge dati, fonti, memoria, azioni o scritture: e solo una prova interna di qualita finale.
- Vincoli: nessuna UI, nessun DB/schema, nessun planner write, nessuna fonte lavoro, nessun POS Bridge, nessun Supabase hardening, nessun cambio a `3_groq_and_rag.ts`.
- Nota operativa: controlli non eseguiti da Codex; restano da eseguire dall'utente con i comandi finali.

## Nota Operativa 2026-05-05 - Nora Visible Language Guard
- Step Nora chiuso localmente: `N.visible.language.guard.1`.
- Obiettivo: rendere deterministica la pulizia del linguaggio visibile, cosi Nora non affida solo al prompt il divieto di parole interne.
- Nuovo helper dedicato: `app/api/assistant_v7/assistant_nora_visible_language_guard.ts`.
- `assistant_operational_answer_shaping.ts` applica il guardiano nella pulizia finale della risposta, sia sulle risposte locali sia sulle risposte rifinite dal modello.
- Il guardiano sostituisce termini interni con parole comprensibili da ristoratore: sistema, richiesta, percorso, punto aperto, fonti disponibili, dati disponibili, sala, cucina, accoglienza, personale e fascia principale.
- Il blocco non cambia fatti, fonti, dati tenant, routing, memoria, azioni o decisioni: agisce solo sulla lingua finale visibile.
- Vincoli: nessuna UI, nessun DB/schema, nessun planner write, nessuna fonte lavoro, nessun POS Bridge, nessun Supabase hardening, nessun cambio a `3_groq_and_rag.ts`.
- Nota operativa: controlli non eseguiti da Codex; restano da eseguire dall'utente con i comandi finali.

## Nota Operativa 2026-05-05 - Nora Reasoning Compass
- Step Nora chiuso localmente: `N.reasoning.compass.1`.
- Obiettivo: far ragionare Nora in risposta finale come direttrice del locale: posizione, criterio, rischio e chiusura pratica, non solo testo pulito.
- Nuovo helper dedicato: `app/api/assistant_v7/assistant_nora_reasoning_compass.ts`.
- La bussola sceglie tra `choose_line`, `explain_criterion`, `train_staff`, `protect_truth` e `recover_order`.
- Il blocco usa segnali gia presenti: expert dialogue, director response plan, answer quality contract e source response policy.
- `assistant_right_hemisphere_runtime.ts` aggiunge `NORA_REASONING_COMPASS` al prompt e porta il verdict nei meta/log come `noraReasoningCompass*`.
- Il blocco non aggiunge dati, fonti, memoria, azioni o scritture: ordina solo il ragionamento visibile di Nora.
- Vincoli: nessuna UI, nessun DB/schema, nessun planner write, nessuna fonte lavoro, nessun POS Bridge, nessun Supabase hardening, nessun cambio a `3_groq_and_rag.ts`.
- Nota operativa: controlli non eseguiti da Codex; restano da eseguire dall'utente con i comandi finali.

## Nota Operativa 2026-05-05 - Nora Reasoning Compass Rehearsal
- Step Nora chiuso localmente: `N.reasoning.compass.rehearsal.1`.
- Obiettivo: rendere verificabile la bussola di ragionamento finale su casi da titolare: scelta linea, criterio operativo, formazione staff, presidio regolato e riordino del caos.
- Nuovo helper dedicato: `app/api/assistant_v7/assistant_nora_reasoning_compass_rehearsal.ts`.
- La rehearsal controlla posizione, criterio, rischio, chiusura operativa e confine di verita quando serve.
- `assistant_right_hemisphere_runtime.ts` aggiunge `NORA_REASONING_COMPASS_REHEARSAL` al prompt e porta il verdict nei meta/log come `noraReasoningCompassRehearsal*`.
- Il blocco non aggiunge dati, fonti, memoria, azioni o scritture: prova solo la qualita del ragionamento visibile.
- Vincoli: nessuna UI, DB/schema, planner write, fonti lavoro, POS Bridge, Supabase hardening, nessun cambio a `3_groq_and_rag.ts`.
- Nota operativa: controlli non eseguiti da Codex; restano da eseguire dall'utente con i comandi finali.

## Nota Operativa 2026-05-05 - Nora Web Sources Contract
- Step Nora chiuso localmente: `N.restaurant.web_sources.1`.
- Obiettivo: recepire che Nora puo collegarsi al web e usare fonti esterne, ma senza scavalcare WePAX, dati del tenant, procedure del locale o fonti governate.
- `app/api/assistant_v7/assistant_restaurant_source_response_policy.ts` passa a `N.restaurant.web_sources.1` e aggiunge `mayUseWebSources`, `webSourceContract` e audit `webSourcesStayExternal`.
- Il contratto dice che il web serve per aggiornamento, confronto o documentazione esterna; una fonte web resta esterna e non diventa procedura del locale.
- Su temi regolati o sensibili Nora deve preferire fonti ufficiali, responsabili competenti e fonti governate; se la fonte web non basta, resta prudente e lo dice in modo semplice.
- `assistant_right_hemisphere_runtime.ts` espone i nuovi campi nei meta/log senza toccare `3_groq_and_rag.ts`.
- Nessuna UI, DB/schema, planner write, POS Bridge, Supabase hardening o nuova ingestion.
- Nota operativa: controlli non eseguiti da Codex; restano da eseguire dall'utente con i comandi finali.

## Nota Operativa 2026-05-05 - Nora Web Sources Rehearsal
- Step Nora chiuso localmente: `N.restaurant.web_sources.rehearsal.1`.
- Obiettivo: rendere verificabile il nuovo uso del web su casi concreti: confronto aggiornato, conflitto con procedura tenant, tema regolato solo web e richiesta esplicita di fonti.
- Nuovo helper dedicato: `app/api/assistant_v7/assistant_restaurant_web_source_rehearsal.ts`.
- La rehearsal controlla che il web resti fonte esterna, che dati WePAX/tenant vengano prima, che i temi regolati restino protetti e che Nora citi solo fonti realmente presenti.
- `assistant_right_hemisphere_runtime.ts` aggiunge `NORA_RESTAURANT_WEB_SOURCE_REHEARSAL` al prompt e porta il verdict nei meta/log come `restaurantWebSourceRehearsal*`.
- Il blocco non naviga, non scarica, non salva e non aggiunge fonti: prova solo il comportamento.
- Vincoli: nessuna UI, DB/schema, planner write, POS Bridge, Supabase hardening, scraping o nuova ingestion; nessun cambio a `3_groq_and_rag.ts`.
- Nota operativa: controlli non eseguiti da Codex; restano da eseguire dall'utente con i comandi finali.
- Follow-up fix nello stesso step: aggiunti i nuovi campi web nei fixture tipizzati di `assistant_nora_director_response_plan_probe.ts` e `assistant_restaurant_regulated_response_playbook.ts`.
- Follow-up risposta reale: `assistant_conversation_continuity.ts` riconosce allergeni, HACCP, CCNL e privacy come temi attivi; `ricerca fonti` dopo `sugli allergeni` resta sul tema invece di ripetere la domanda di direzione.
- `assistant_conversation_continuity_probe.ts` aggiunge il caso `regulated_sources_followup_keeps_topic`.
- `assistant_groq_fallback_helpers.ts` evita il loop su temi regolati: se arriva `ricerca fonti` su allergeni/HACCP/privacy/CCNL, Nora prepara una traccia fonti prudente e separa fonte ufficiale, procedura del locale e consiglio operativo.

## Nota Operativa 2026-05-05 - Nora Web Source Answer Framing
- Step Nora chiuso localmente: `N.web_source.answer_framing.1`.
- Obiettivo: far rispondere Nora meglio quando l'utente chiede fonti, ricerca web o aggiornamento esterno: risposta utile prima, fonti dopo, senza giri generici.
- Nuovo helper dedicato: `app/api/assistant_v7/assistant_nora_web_source_answer_framing.ts`.
- `assistant_nora_prompt.ts` aggiunge il blocco `NORA_WEB_SOURCE_ANSWER_FRAMING` sia al prompt di sistema sia al prompt utente.
- Comportamento atteso:
- se il web ha fonti, Nora sintetizza cosa indicano e lo traduce in azione pratica per il locale;
- se il web non ha fonti utilizzabili, Nora non finge e prepara una traccia di controllo;
- se l'utente dice `ricerca fonti` dopo un tema chiaro, Nora continua quel tema invece di chiedere di nuovo la direzione;
- su allergeni, HACCP, privacy, lavoro, CCNL e controlli ufficiali separa riferimento esterno, procedura del locale e conferma del referente competente.
- Il blocco vieta parole interne visibili come `runtime web`, `provider web`, `corsia policy`, `payload sources`, `source-backed`, `lane web`, `fallback web` e `contesto web verificato`.
- Nessuna UI, DB/schema, fonti lavoro, planner write, POS Bridge, Supabase hardening, scraping, salvataggio o promozione fonti.
- `3_groq_and_rag.ts` non e stato toccato da questo step.
- Nota operativa: controlli non eseguiti da Codex; restano da eseguire dall'utente con i comandi finali.

## Nota Operativa 2026-05-05 - Nora Research Dialogue
- Step Nora chiuso localmente: `N.research.dialogue.1`.
- Obiettivo: fare un salto piu serio nella qualita di Nora quando l'utente chiede ricerca, fonti, web, confronto esterno o idee moderne. Nora non deve piu fermarsi a "posso cercare": deve sintetizzare, applicare al locale, separare fonti e verifiche, e chiudere con una mossa utile.
- Nuovi helper dedicati:
- `app/api/assistant_v7/assistant_nora_research_dialogue.ts`
- `app/api/assistant_v7/assistant_nora_research_dialogue_rehearsal.ts`
- `assistant_right_hemisphere_runtime.ts` aggancia `NORA_RESEARCH_DIALOGUE` e `NORA_RESEARCH_DIALOGUE_REHEARSAL` nel payload dell'emisfero destro e nei meta/log.
- Modalita vive:
- `source_research`: richiesta esplicita di fonti, web o aggiornamento;
- `external_benchmark`: confronto esterno su accoglienza, servizio, sala, cliente, reclami o idee moderne;
- `regulated_source_presidio`: allergeni, HACCP, privacy, CCNL, lavoro, controlli ufficiali o temi sensibili con richiesta fonti/verifica;
- `local_application`: consiglio al titolare da applicare al singolo locale.
- La regia impone: sintesi prima dei link, fonti esterne separate dalla procedura del locale, azione pratica finale e nessun loop di domande generiche quando il tema e gia chiaro.
- La rehearsal controlla 4 casi concreti: idee moderne per accoglienza cercando web, fonti sugli allergeni, fonti ufficiali HACCP e miglioramento servizio tavoli.
- Il blocco non cerca, non scarica, non salva, non promuove fonti e non cambia verita tenant: ordina solo la risposta e rende verificabile il comportamento.
- Nessuna UI, DB/schema, fonti lavoro, planner write, POS Bridge, Supabase hardening, scraping o nuova ingestion.
- `3_groq_and_rag.ts` non e stato toccato da questo step.
- Nota operativa: controlli non eseguiti da Codex; restano da eseguire dall'utente con i comandi finali.

## Nota Operativa 2026-05-05 - Nora Web Evidence State
- Step Nora chiuso localmente: `N.web.evidence_state.1`.
- Obiettivo: rendere la regia finale consapevole dello stato reale delle fonti web gia calcolate dal sistema, non solo delle regole generiche di ricerca.
- Nuovo helper dedicato: `app/api/assistant_v7/assistant_nora_web_evidence_state.ts`.
- `3_groq_and_rag.ts` resta orchestratore: passa a `buildRightHemispherePromptPayload` il `noraWebContext` gia esistente, senza aggiungere logica nuova nel monolite.
- `assistant_right_hemisphere_runtime.ts` costruisce `NORA_WEB_EVIDENCE_STATE`, lo inserisce nel prompt e lo espone nei meta/log come `noraWebEvidenceState*`.
- Modalita vive:
- `sources_ready`: fonti esterne presenti, con numero fonti, titoli e domini disponibili;
- `needed_unavailable`: il web serviva ma non ci sono fonti utilizzabili, quindi Nora non deve fingere citazioni;
- `not_needed`: il web e ammesso ma non serve per quella risposta;
- `off`: nessuna regia web necessaria.
- Il contratto blocca citazioni finte, separa fonti esterne e procedura del locale, mantiene prudenza sui temi sensibili e vieta parole interne nella risposta visibile.
- Il blocco non cerca, non scarica, non salva, non promuove e non cambia provider: legge solo lo stato web gia calcolato.
- Nessuna UI, DB/schema, fonti lavoro, planner write, POS Bridge, Supabase hardening, scraping o nuova ingestion.
- Nota operativa: controlli non eseguiti da Codex; restano da eseguire dall'utente con i comandi finali.

## Nota Operativa 2026-05-05 - Nora Collaborative Voice
- Step Nora chiuso localmente: `N.collaborative.voice.1`.
- Obiettivo: far comunicare Nora piu come una grande AI operativa del ristorante, presente e collaborativa: capisce il filo, parla con il titolare, prende posizione, corregge rotta e chiude con una mossa utile.
- Nuovi helper dedicati:
- `app/api/assistant_v7/assistant_nora_collaborative_voice.ts`
- `app/api/assistant_v7/assistant_nora_collaborative_voice_rehearsal.ts`
- `assistant_right_hemisphere_runtime.ts` aggancia `NORA_COLLABORATIVE_VOICE` e `NORA_COLLABORATIVE_VOICE_REHEARSAL` nel prompt e porta meta/log `noraCollaborativeVoice*`.
- Modalita vive: `continue_live_thread`, `co_director_decision`, `repair_and_reframe`, `steady_pressure_support`, `source_aware_counsel`, `regulated_prudent_dialogue`.
- La rehearsal prova 5 casi concreti: `verde, continua`, risposta che non convince, pressione del servizio, web/fonti per accoglienza e allergeni/fonti.
- Il blocco non aggiunge dati, fonti, memoria, procedure, azioni o autorizzazioni; governa solo voce, continuita e relazione.
- Nessuna UI, DB/schema, fonti lavoro, planner write, POS Bridge, Supabase hardening, scraping, salvataggio o promozione fonti.
- `3_groq_and_rag.ts` non e stato toccato da questo step.
- Nota operativa: controlli non eseguiti da Codex; restano da eseguire dall'utente con i comandi finali.

## Nota Operativa 2026-05-05 - Nora Source Hierarchy
- Step Nora chiuso localmente: `N.web.source_hierarchy.1`.
- Obiettivo: incorporare la roadmap "Nora Web" come fondazione stabile, senza aprire ancora gateway web, UI o storico fonti.
- Formula guida inserita nel prompt: "WePAX decide. Nora capisce. Il web integra solo quando serve e solo con fonti dichiarate."
- Nuovi helper dedicati:
- `app/api/assistant_v7/assistant_nora_source_hierarchy.ts`
- `app/api/assistant_v7/assistant_nora_source_hierarchy_rehearsal.ts`
- `assistant_right_hemisphere_runtime.ts` aggancia `NORA_SOURCE_HIERARCHY` e `NORA_SOURCE_HIERARCHY_REHEARSAL` nel prompt e porta meta/log `noraSourceHierarchy*`.
- Gerarchia fonti resa esplicita:
- dati reali WePAX del ristorante;
- memoria operativa WePAX gia tracciata;
- manuali, standard e procedure interne del locale;
- fonti governate o revisionate;
- fonti web pubbliche dichiarate;
- conoscenza generale e mestiere stabile di Nora solo come supporto.
- La gerarchia impone che dati WePAX/tenant e procedure del locale vengano prima del web; il web resta fonte esterna e non diventa procedura, obbligo, fonte governata o via libera su temi sensibili.
- La rehearsal prova 5 casi: dato WePAX contro web, procedura tenant, regolato senza fonte, fonti web esterne e mestiere generale non citabile.
- Nessun gateway web, scraping, salvataggio, promozione fonti, UI, DB/schema, fonti lavoro, planner write, POS Bridge o Supabase hardening.
- `3_groq_and_rag.ts` non e stato toccato da questo step.
- Nota operativa: controlli non eseguiti da Codex; restano da eseguire dall'utente con i comandi finali.

## Nota Operativa 2026-05-05 - Nora Source Disclosure
- Step Nora chiuso localmente: `N.web.source_disclosure.1`.
- Obiettivo: rendere stabile e naturale il modo in cui Nora mostra le origini della risposta quando servono fonti, web, procedure interne o verifica, senza appesantire le risposte semplici.
- Nuovi helper dedicati:
- `app/api/assistant_v7/assistant_nora_source_disclosure.ts`
- `app/api/assistant_v7/assistant_nora_source_disclosure_rehearsal.ts`
- `assistant_right_hemisphere_runtime.ts` aggancia `NORA_SOURCE_DISCLOSURE` e `NORA_SOURCE_DISCLOSURE_REHEARSAL` nel prompt e porta meta/log `noraSourceDisclosure*`.
- Comportamento nuovo:
- Nora mostra `Da dove arriva` solo quando e utile: dati WePAX, memoria del locale, procedura interna, fonte governata o fonte esterna realmente presente.
- Se manca una fonte certa, usa `Da verificare` invece di inventare citazioni.
- Le fonti web restano sempre esterne e separate da procedura o decisione del locale.
- Su allergeni, HACCP, privacy, lavoro, CCNL e temi sensibili mantiene presidio prudente, fonte ufficiale/governata o referente competente.
- La sezione fonti resta corta: massimo poche righe, leggibili da ristoratore, senza parole interne.
- Nessun gateway web, scraping, salvataggio, promozione fonti, UI, DB/schema, fonti lavoro, planner write, POS Bridge o Supabase hardening.
- `3_groq_and_rag.ts` non e stato toccato da questo step.
- Nota operativa: controlli non eseguiti da Codex; restano da eseguire dall'utente con i comandi finali.

## Nota Operativa 2026-05-05 - Nora Web Search Cache
- Step Nora chiuso localmente: `N.web.cache.1`.
- Obiettivo: ridurre consumo Brave/provider quando piu ristoranti fanno la stessa ricerca pubblica o la stessa domanda gia cercata.
- Nuovo helper dedicato:
- `app/api/assistant_v7/assistant_nora_web_search_cache.ts`
- `assistant_nora_web_context.ts` ora controlla una cache interna prima di chiamare il provider web.
- La cache e globale solo per ricerche pubbliche sicure: hospitality, marketing, HACCP/CCNL/privacy come domanda generale, ristorazione, servizio, accoglienza, benchmark e buone pratiche.
- Se la richiesta sembra del singolo locale, contiene segnali tenant, clienti, prenotazioni, tavoli, rubrica, calendario, evento o dati privati, la cache si spegne fail-closed.
- La cache salva solo fonti web normalizzate e contesto sorgente, non risposte finali del modello e non decisioni tenant.
- TTL iniziali in memoria processo:
- lavoro/CCNL/privacy: circa 30 giorni;
- HACCP: circa 90 giorni;
- hospitality/servizio: circa 90 giorni;
- marketing/reputation: circa 30 giorni;
- eventi/menu: circa 60 giorni;
- generale: circa 14 giorni.
- `3_groq_and_rag.ts` resta orchestratore: espone nei meta/log `noraWebCacheStatus`, `noraWebCacheScope`, `noraWebCacheKey`, `noraWebCacheTtlMs`, `noraWebCacheReason`.
- Stati attesi: `hit`, `saved`, `miss`, `skipped`, `off`.
- Questo step non aggiunge DB, Supabase schema, UI, provider nuovi o salvataggio persistente: prepara il comportamento anti-spreco prima della futura tabella `nora_web_search_cache`.
- Nessun POS Bridge, nessun planner write, nessuna promozione fonti, nessun consolidamento automatico come regola del locale.
- Nota operativa: controlli non eseguiti da Codex; restano da eseguire dall'utente con i comandi finali.

## Nota Operativa 2026-05-06 - Nora Persistent Web Search Cache
- Step Nora chiuso localmente: `N.web.cache.db.1`.
- Obiettivo: rendere la cache web pubblica riutilizzabile anche dopo riavvio runtime, cosi la stessa ricerca pubblica fatta da piu ristoranti non consuma ogni volta Brave/provider.
- Nuova migration:
- `supabase/migrations/20260506121000_nora_web_search_cache.sql`
- File aggiornati:
- `app/api/assistant_v7/assistant_nora_web_search_cache.ts`
- `app/api/assistant_v7/assistant_nora_web_context.ts`
- `app/api/assistant_v7/3_groq_and_rag.ts`
- La tabella `nora_web_search_cache` e globale e contiene solo fonti web pubbliche normalizzate: query normalizzata, provider, ambito policy, rischio, fonti, scadenza, stato review.
- RLS e attiva e non vengono aperte policy client: la scrittura/lettura passa solo da service role runtime.
- Il runtime prova prima la cache DB, poi la cache in memoria, poi il provider. Se la tabella manca, Supabase non e configurato o la scrittura fallisce, Nora continua fail-soft con cache in-process o provider.
- Restano vietati salvataggio di risposte finali Nora, dati tenant, clienti, prenotazioni, decisioni del ristorante, procedure interne e fonti private.
- Nessuna UI, provider nuovo, endpoint pubblico, promozione fonti, POS Bridge, planner write o Supabase hardening.
- Nota operativa: controlli non eseguiti da Codex; restano da eseguire dall'utente con i comandi finali.

## Nota Operativa 2026-05-06 - Nora Web Knowledge Candidates
- Step Nora chiuso localmente: `N.web.knowledge_candidate.1`.
- Obiettivo: trasformare una ricerca web pubblica riuscita in materiale ordinato da revisionare, senza farla diventare automaticamente conoscenza interna o regola del locale.
- Nuovo helper dedicato:
- `app/api/assistant_v7/assistant_nora_web_knowledge_candidate.ts`
- Nuova migration:
- `supabase/migrations/20260506123000_nora_web_knowledge_candidates.sql`
- `assistant_nora_web_context.ts` prova a salvare un candidato quando esistono fonti web pubbliche reali, sia da provider sia da cache.
- La tabella `nora_web_knowledge_candidates` contiene pacchi fonte: topic, dominio, corsia, rischio, tipo candidato, titoli/link/sintesi fonti e stato `candidate`.
- Nessuna risposta finale Nora viene salvata come verita; nessuna fonte esterna viene promossa; nessuna procedura tenant viene creata.
- `3_groq_and_rag.ts` resta orchestratore e aggiunge solo meta/log: `noraWebKnowledgeCandidateStatus`, `noraWebKnowledgeCandidateKey`, `noraWebKnowledgeCandidateReason`.
- Se Supabase o la tabella non sono disponibili, il candidato fallisce in modo morbido e Nora continua con cache/provider.
- Nessuna UI, endpoint pubblico, provider nuovo, fonte governata, promozione fonti, POS Bridge, planner write o Supabase hardening.
- Nota operativa: controlli non eseguiti da Codex; restano da eseguire dall'utente con i comandi finali.

## Nota Operativa 2026-05-06 - Nora Web Provider Quota
- Step Nora chiuso localmente: `N.web.provider_quota.1`.
- Obiettivo: evitare consumo incontrollato di Brave/provider quando cache e candidati non bastano.
- Nuovo helper dedicato:
- `app/api/assistant_v7/assistant_nora_web_provider_quota.ts`
- Nuova migration:
- `supabase/migrations/20260506124500_nora_web_provider_usage.sql`
- `assistant_nora_web_provider_router.ts` controlla la quota prima di chiamare il provider e registra solo i tentativi reali.
- Quote opzionali da env:
- `NORA_WEB_PROVIDER_QUOTA_ENABLED=false` per spegnere il guardrail;
- `NORA_WEB_MONTHLY_GLOBAL_LIMIT=...` per limite globale mensile;
- `NORA_WEB_BRAVE_MONTHLY_LIMIT=...`, `NORA_WEB_TAVILY_MONTHLY_LIMIT=...`, `NORA_WEB_GEMINI_MONTHLY_LIMIT=...`, `NORA_WEB_SERPER_MONTHLY_LIMIT=...` per limite provider.
- Se un provider supera quota, il router passa al provider successivo configurato in `NORA_WEB_PROVIDER_ORDER`; se nessuno e disponibile, Nora resta prudente senza fingere fonti.
- La tabella `nora_web_provider_usage` salva provider, mese, dominio, corsia, rischio, hash query, esito, conteggio risultati e latenza; non salva domanda grezza, dati tenant o contenuti cliente.
- Se Supabase o la tabella non sono disponibili, resta un contatore runtime in memoria e Nora non si blocca.
- Nessuna UI, endpoint pubblico, provider nuovo, fonte governata, promozione fonti, POS Bridge, planner write o Supabase hardening.
- Nota operativa: controlli non eseguiti da Codex; restano da eseguire dall'utente con i comandi finali.

## Nota Operativa 2026-05-06 - Nora Web Provider Fallbacks
- Step Nora chiuso localmente: `N.web.providers.1`.
- Obiettivo: rendere reali i provider gia previsti dal router, cosi Nora non dipende solo da Brave quando cache/quota/provider primario non bastano.
- File aggiornati:
- `app/api/assistant_v7/assistant_nora_web_providers.ts`
- `app/api/assistant_v7/assistant_nora_web_provider_router.ts`
- Provider reali:
- Brave Search API come primario;
- Tavily Search API come fallback leggero per ricerche AI-ready;
- Serper Google Search API come fallback tecnico/Google SERP;
- Gemini grounding con Google Search come opzione speciale, usata solo se abilitata e con chiave presente.
- Il router continua a non fingere fonti: se il provider e spento, senza chiave, oltre quota o senza fonti utilizzabili, passa al successivo o torna prudente.
- Env principali: `BRAVE_SEARCH_API_KEY`, `TAVILY_API_KEY`, `SERPER_API_KEY`, `GEMINI_API_KEY` o `GOOGLE_API_KEY`.
- Env di ordine consigliato: `NORA_WEB_PROVIDER_ORDER=brave,tavily,serper,gemini`.
- Gemini resta opzionale e va tenuto sotto quota: produce fonti da grounding, non deve sostituire WePAX, cache, fonti governate o review interna.
- Nessuna UI, endpoint pubblico, fonte governata, promozione fonti, POS Bridge, planner write o Supabase hardening.
- Nota operativa: controlli non eseguiti da Codex; restano da eseguire dall'utente con i comandi finali.

## Nota Operativa 2026-05-06 - Nora Checklist Follow-up Settings Guard
- Step Nora chiuso localmente: `N.continuity.settings_followup.1`, poi allargato a `N.continuity.cross_context_followup.1`.
- Obiettivo: correggere il caso reale in cui Nora, su `/admin/settings`, dopo una richiesta web/accoglienza utile rispondeva a `si fai checklist` come se mancassero dati di anagrafica locale, e rendere la protezione valida su qualunque pagina.
- File aggiornati:
- `app/api/assistant_v7/3_groq_and_rag.ts`
- `app/api/assistant_v7/assistant_conversation_continuity_probe.ts`
- La continuita breve resta proprietaria: se esiste un tema operativo attivo e il seguito chiede checklist, formato, fonti, correzione, versione staff/cliente o WhatsApp, Nora continua il tema e non si fa guidare dal contesto pagina.
- `3_groq_and_rag.ts` resta orchestratore: aggiunge solo uno shield locale per non far uscire agenda/task-state prima del modello quando la continuita protetta e una trasformazione del tema vivo.
- Le conferme pure restano piu prudenti, cosi i veri flussi operativi possono ancora usare il task-state quando serve.
- La probe aggiunge i casi `settings_checklist_followup_keeps_topic` e `cross_page_checklist_followup_keeps_topic`.
- Nessuna UI, provider web, DB/schema, promozione fonti, planner write, POS Bridge o Supabase hardening.
- Nota operativa: controlli non eseguiti da Codex; restano da eseguire dall'utente con i comandi finali.

## Nota Operativa 2026-05-06 - Nora Direct User Commands
- Step Nora chiuso localmente: `N.direct.command.1`, poi esteso a `N.direct.command.rubrica.1`.
- Obiettivo: far rispettare a Nora i comandi chiari del ristoratore prima del contesto pagina, partendo dal caso reale `mi apri un messaggio whatsapp per William`.
- Nuovo helper dedicato:
- `app/api/assistant_v7/assistant_nora_direct_user_command.ts`
- `app/api/assistant_v7/assistant_nora_contact_lookup.ts`
- File orchestratore aggiornato:
- `app/api/assistant_v7/3_groq_and_rag.ts`
- Il guard riconosce comandi espliciti WhatsApp come apri/aprimi/prepara/scrivi/manda/invia/contatta + WhatsApp.
- Se nel messaggio c'e un numero, Nora restituisce azione `open_whatsapp` con `wa.me`.
- Se manca il numero, Nora chiede solo il numero o il contatto corretto, senza menu procedura/fonti/setup.
- Se l'utente risponde `prendilo dalla rubrica`, Nora resta sul comando WhatsApp precedente e cerca il contatto in `customers` del tenant corrente.
- Se trova un solo contatto con telefono, apre WhatsApp; se trova piu omonimi, chiede quale usare; se non trova telefono, chiede solo il numero.
- Se il messaggio successivo corregge una lettura sbagliata tipo `non sto configurando`, Nora riprende il comando WhatsApp precedente e ripara in modo naturale.
- Il guard passa prima di agenda/task-state locali, cosi la pagina aperta non schiaccia un comando chiaro.
- Nessuna UI, DB/schema, provider web, invio automatico, planner write, POS Bridge o Supabase hardening.
- Nota operativa: controlli non eseguiti da Codex; restano da eseguire dall'utente con i comandi finali.

## Nota Operativa 2026-05-06 - Nora Intention Memory
- Step Nora chiuso localmente: `N.intention.memory.1`.
- Obiettivo: smettere di mettere toppe su singole frasi e dare a Nora una memoria corta dell'obiettivo vivo del proprietario.
- Nuovo helper dedicato:
- `app/api/assistant_v7/assistant_nora_intention_memory.ts`
- File aggiornati:
- `app/api/assistant_v7/assistant_nora_direct_user_command.ts`
- `app/api/assistant_v7/3_groq_and_rag.ts`
- La memoria intenzionale e tenant/session scoped, TTL breve, fail-soft e in-process.
- Per ora memorizza l'obiettivo diretto `aprire WhatsApp per X`, il destinatario, il dato mancante `phone`, la prossima mossa e il messaggio sorgente.
- Se l'utente dopo scrive `prendilo dalla rubrica`, `cercalo nei contatti` o manda solo il numero, Nora continua l'obiettivo vivo invece di ricadere in menu, setup o chiarimenti generici.
- Il prompt runtime riceve un blocco `NORA_INTENTION_MEMORY_V1`, cosi anche le risposte modellate possono rispettare l'intenzione viva.
- La memoria si svuota quando l'azione e completata; non salva dati lunghi, risposte finali, dati tenant sensibili oltre il minimo operativo gia nella sessione.
- Nessuna UI, DB/schema, provider web, invio automatico, planner write, POS Bridge o Supabase hardening.
- Nota operativa: controlli non eseguiti da Codex; restano da eseguire dall'utente con i comandi finali.

## Nota Operativa 2026-05-06 - Nora Intention Core
- Step Nora chiuso localmente: `N.intent.core.1`.
- Obiettivo: espandere la memoria intenzionale a tutto il sistema e ai domini veri del ristorante, evitando toppe su singole frasi.
- Nuovo helper dedicato:
- `app/api/assistant_v7/assistant_nora_intention_core.ts`
- File aggiornati:
- `app/api/assistant_v7/assistant_nora_intention_memory.ts`
- `app/api/assistant_v7/3_groq_and_rag.ts`
- Il core classifica l'intenzione viva prima delle uscite locali: consiglio operativo, tema regolato, food cost, ricerca fonti, azione di sistema, riparazione.
- Domini iniziali: hospitality/servizio, operations, food cost/menu, CCNL/lavoro, HACCP/sicurezza alimentare, privacy/GDPR, adempimenti pubblici esercizi, clienti/rubrica, prenotazioni, staff, WePAX system.
- Se l'intenzione e chiara, il core protegge da menu astratti, setup/pagina aperta e task-state non pertinenti.
- Il prompt runtime riceve `NORA_INTENTION_CORE_V1`; la memoria corta riceve obiettivi vivi anche fuori WhatsApp.
- Temi regolati e adempimenti restano prudenti: dati WePAX prima, fonti esterne/generate separate, conferma professionale quando serve.
- Food cost resta fail-closed sui dati: Nora puo dare struttura, formula e richiesta mirata dei dati mancanti, ma non inventa costi, grammature o margini.
- Nessuna UI, DB/schema, provider web nuovo, invio automatico, planner write, POS Bridge o Supabase hardening.
- Nota operativa: controlli non eseguiti da Codex; restano da eseguire dall'utente con i comandi finali.

## Nota Operativa 2026-05-06 - Nora Intention Reply Posture
- Step Nora chiuso localmente: `N.intent.reply.1`.
- Obiettivo: trasformare l'intenzione viva in postura concreta di risposta, cosi Nora non e solo protetta dai detour ma parla con una regia coerente.
- Nuovo helper dedicato:
- `app/api/assistant_v7/assistant_nora_intention_reply.ts`
- File aggiornato:
- `app/api/assistant_v7/3_groq_and_rag.ts`
- Posture iniziali:
- `operational_director` per consigli, servizio, accoglienza, staff, marketing e operativita;
- `regulated_advisor` per norme, CCNL, HACCP, privacy e adempimenti;
- `food_cost_controller` per food cost, menu, margini e prezzi;
- `source_researcher` per ricerca fonti;
- `system_operator` per azioni WePAX;
- `empathetic_repair` per correzioni e fraintendimenti.
- Il prompt runtime riceve `NORA_INTENTION_REPLY_POSTURE_V1` con forma risposta, cosa fare, cosa evitare e chiusura utile.
- Food cost continua a non inventare costi, rese, grammature o margini.
- Temi regolati continuano a separare dati WePAX, fonti esterne e verifica professionale.
- Nessuna UI, DB/schema, provider web nuovo, fonte governata, invio automatico, planner write, POS Bridge o Supabase hardening.
- Nota operativa: controlli non eseguiti da Codex; restano da eseguire dall'utente con i comandi finali.

## Nota Operativa 2026-05-06 - Nora Domain Working Memory
- Step Nora chiuso localmente: `N.domain.memory.1`.
- Obiettivo: dare a Nora una memoria di lavoro del dominio vivo, non solo una memoria corta della singola intenzione.
- Nuovo helper dedicato:
- `app/api/assistant_v7/assistant_nora_domain_working_memory.ts`
- File orchestratore aggiornato:
- `app/api/assistant_v7/3_groq_and_rag.ts`
- La memoria e in-process, tenant/session scoped, TTL breve e fail-soft.
- Conserva area viva, tipo lavoro, postura, obiettivi recenti, confini di fonte/prudenza, dati mancanti e forma risposta utile.
- Il prompt runtime riceve `NORA_DOMAIN_WORKING_MEMORY_V1`.
- Regola: Nora usa questa memoria come tavolo di lavoro conversazionale, non come fonte di verita.
- Se il seguito e breve o sporco, Nora continua l'area viva prima di chiedere categorie astratte.
- Temi regolati e food cost restano fail-closed: nessuna certezza senza fonte/base affidabile, nessun numero inventato.
- Nessuna UI, DB/schema, provider web nuovo, fonte governata, cache DB, invio automatico, planner write, POS Bridge o Supabase hardening.
- Nota operativa: controlli non eseguiti da Codex; restano da eseguire dall'utente con i comandi finali.

## Nota Operativa 2026-05-06 - Nora Domain Director Bridge
- Step Nora chiuso localmente: `N.domain.director_bridge.1`.
- Obiettivo: collegare la memoria di dominio alla regia alta della risposta, cosi Nora non lavora a moduli separati.
- Nuovo helper dedicato:
- `app/api/assistant_v7/assistant_nora_domain_director_bridge.ts`
- File aggiornati:
- `app/api/assistant_v7/assistant_right_hemisphere_runtime.ts`
- `app/api/assistant_v7/3_groq_and_rag.ts`
- Il bridge riceve memoria di dominio, piano direttore, contratto qualita risposta e bussola di ragionamento.
- Il prompt runtime riceve `NORA_DOMAIN_DIRECTOR_BRIDGE_V1`.
- Se esiste un'area viva, qualita, regia e ragionamento devono restare coerenti con quell'area e con i suoi confini.
- Modi iniziali: continuita dominio, presidio regolato, food cost workbench, seguito fonti, consiglio operativo al titolare.
- La regola forte: se i blocchi tirano in direzioni diverse, prevale l'area viva con i confini di verita.
- Il bridge non aggiunge dati, non rende vere fonti esterne, non promuove regole e non salva memoria persistente.
- Nessuna UI, DB/schema, provider web nuovo, fonte governata, cache DB, invio automatico, planner write, POS Bridge o Supabase hardening.
- Nota operativa: controlli non eseguiti da Codex; restano da eseguire dall'utente con i comandi finali.

## Nota Operativa 2026-05-06 - Nora Owner Next Move
- Step Nora chiuso localmente: `N.owner.next_move.1`.
- Obiettivo: rendere Nora piu proattiva quando l'obiettivo e chiaro, scegliendo che cosa produrre invece di chiedere sempre formato o categorie.
- Nuovo helper dedicato:
- `app/api/assistant_v7/assistant_nora_owner_next_move.ts`
- File aggiornato:
- `app/api/assistant_v7/assistant_right_hemisphere_runtime.ts`
- La mossa usa domain director bridge, piano direttore e contratto qualita risposta.
- Il prompt runtime riceve `NORA_OWNER_NEXT_MOVE_V1`.
- Modi iniziali: output pronto, singolo dato bloccante, verifica fonti, presidio e sequenza, calcolo quando pronto, azione di sistema.
- Regola prodotto: se l'obiettivo e chiaro, Nora produce una prima versione utile prima di chiedere preferenze.
- Su output operativi come checklist, messaggi, procedure o piani brevi, Nora non deve aprire menu astratti.
- Su fonti, regolati e food cost restano i confini: non inventa fonti, non da via libera, non calcola con numeri mancanti.
- Nessuna UI, DB/schema, provider web nuovo, fonte governata, cache DB, invio automatico, planner write, POS Bridge o Supabase hardening.
- Nota operativa: controlli non eseguiti da Codex; restano da eseguire dall'utente con i comandi finali.

## Nota Operativa 2026-05-06 - Nora Owner Next Move Rehearsal
- Step Nora chiuso localmente: `N.owner.next_move.rehearsal.1`.
- Obiettivo: proteggere la proattivita di Nora con casi deterministici, evitando regressioni verso menu/formati astratti.
- Nuovo helper dedicato:
- `app/api/assistant_v7/assistant_nora_owner_next_move_rehearsal.ts`
- File aggiornato:
- `app/api/assistant_v7/assistant_right_hemisphere_runtime.ts`
- La rehearsal controlla casi reali: idee accoglienza, checklist follow-up, fonti allergeni, food cost senza numeri, WhatsApp e adempimenti pubblici esercizi.
- Il prompt runtime riceve `NORA_OWNER_NEXT_MOVE_REHEARSAL`.
- Criteri: produrre quando l'obiettivo e chiaro, chiedere un solo dato bloccante, proteggere regolati, evitare menu formato, bloccare dati inventati.
- Non aggiunge dati, fonti, memoria persistente o azioni: verifica solo la scelta della prossima mossa.
- Nessuna UI, DB/schema, provider web nuovo, fonte governata, cache DB, invio automatico, planner write, POS Bridge o Supabase hardening.
- Nota operativa: controlli non eseguiti da Codex; restano da eseguire dall'utente con i comandi finali.

## Nota Operativa 2026-05-06 - Nora Memory Governance
- Step Nora chiuso localmente: `N.memory.governance.1`.
- Obiettivo: governare cosa puo diventare memoria stabile, cosa resta solo conversazione e cosa va bloccato.
- Nuovo helper dedicato:
- `app/api/assistant_v7/assistant_nora_memory_governance.ts`
- File aggiornato:
- `app/api/assistant_v7/3_groq_and_rag.ts`
- Il governo memoria riceve memoria di dominio e candidato di memoria persistente.
- Il prompt runtime riceve `NORA_MEMORY_GOVERNANCE_V1`.
- Il candidato persistente viene applicato solo se il governo memoria consente il write.
- Modi iniziali: candidato persistente ammesso, solo sessione, regolato da review, fonte esterna, food cost guardato, rumore da scartare.
- Regola forte: Nora non deve dire che ha salvato o imparato qualcosa se non c'e conferma verificata dal sistema.
- Fonti esterne, normative, food cost senza dati e segnali deboli non diventano memoria stabile del locale.
- Nessuna UI, DB/schema, provider web nuovo, fonte governata, cache DB, invio automatico, planner write, POS Bridge o Supabase hardening.
- Nota operativa: controlli non eseguiti da Codex; restano da eseguire dall'utente con i comandi finali.

## Nota Operativa 2026-05-06 - Nora Memory Governance Rehearsal
- Step Nora chiuso localmente: `N.memory.governance.rehearsal.1`.
- Obiettivo: rendere verificabile il governo memoria prima che una traccia arrivi al salvataggio persistente.
- Nuovo helper dedicato:
- `app/api/assistant_v7/assistant_nora_memory_governance_rehearsal.ts`
- File aggiornato:
- `app/api/assistant_v7/3_groq_and_rag.ts`
- Il prompt runtime riceve `NORA_MEMORY_GOVERNANCE_REHEARSAL`.
- Casi controllati: candidato operativo forte, tema regolato, fonte esterna, food cost senza input verificati, tema solo sessione, rumore debole.
- Controlli della rehearsal:
- regolati bloccati;
- fonti esterne bloccate come memoria stabile;
- food cost guardato finche non ci sono dati reali;
- solo candidati persistenti forti possono passare;
- nessun falso annuncio di salvataggio.
- La rehearsal non aggiunge dati, fonti, memoria o azioni: controlla solo il contratto di governo memoria.
- Nessuna UI, DB/schema, provider web nuovo, fonte governata, cache DB, invio automatico, planner write, POS Bridge o Supabase hardening.
- Nota operativa: controlli non eseguiti da Codex; restano da eseguire dall'utente con i comandi finali.

## Backlog Governato Post-Memoria Nora - Admin Menu Food Cost Workspace
- Stato: da fare dopo chiusura memoria Nora e dopo la pipeline gia prevista su Director UI/master.
- Commit suggerito futuro: `feat(menu): add admin menu food cost workspace`.
- Route target: `/admin/menu`.
- File pagina target: `app/admin/menu/page.tsx`.
- Motivo: la sidebar risulta gia avere la voce Menu, ma la pagina admin reale manca o non e collegata correttamente. Esiste anche una vecchia pagina Menu con dati finti/hardcoded e UI pubblica/carrello: non usarla come base del modulo admin.
- Prima di patchare verificare:
- `app/menu/page.tsx`
- `app/admin/menu/page.tsx`
- eventuali route group
- componenti collegati alla vecchia pagina Menu
- configurazione sidebar/admin navigation
- se `/admin/menu` e gia linkato dalla sidebar
- Se `/admin/menu` e linkato ma manca la page, creare `app/admin/menu/page.tsx`.
- Se una pagina demo e scollegata, non cancellarla alla cieca: segnalarla nel report finale.
- Se una pagina demo confligge con `/admin/menu`, sostituirla con il nuovo modulo admin.
- Regole stabili:
- linguaggio UI da ristoratore, non da sviluppatore;
- niente diciture visibili come debug, builder, provider, endpoint, raw, runtime, JSON, mock, demo;
- tenant-first: letture/scritture con `restaurant_id`;
- fail-closed, TypeScript strict, no cast bugiardi;
- pattern `DBRaw -> normalize -> UI-safe` dove si leggono dati DB;
- patch minima ma seria, file nuovi dove utile, non gonfiare file grandi;
- niente Gemini;
- nessun dato finto salvato come reale;
- se mancano tabelle DB, creare migration Supabase ordinata;
- non rompere sidebar, routing admin o pagine pubbliche;
- UI pulita, professionale, poco rumorosa.
- Nome modulo: Menu.
- Sottotitolo operativo: Gestione menu, ricette, materie prime e margini.
- Scopo: modulo admin per cucina, pizzeria, bar, cocktail bar e banqueting, con creazione menu, ricette/prodotti vendibili, materie prime, calcolo food cost, margine, prezzo consigliato, collegamento futuro ai riordini e predisposizione futura ricerca prezzi mercato Brave/Tavily/Serper senza Gemini.
- Tab previste:
- Situazione
- Materie prime
- Ricette
- Menu
- Riordini collegati
- Prezzi mercato
- V1 richiesta:
- pagina admin `/admin/menu`;
- layout coerente con WePAX admin;
- tab interne leggibili;
- dashboard con numero ricette, materie prime, food cost medio, ricette sopra soglia, margine medio, menu attivi, materie prime da controllare;
- stato vuoto gentile se tabelle mancanti;
- CRUD base materie prime;
- CRUD base ricette;
- composizione ricetta con ingredienti e quantita;
- CRUD base menu;
- composizione menu con ricette/prodotti;
- calcolo costo ricetta, food cost %, margine lordo, prezzo consigliato;
- predisposizione collegamento riordini;
- nessuna ricerca online obbligatoria nella V1.
- Reparti operativi: cucina, pizzeria, bar, cocktail_bar, banqueting.
- In UI mostrare: Cucina, Pizzeria, Bar, Cocktail bar, Banqueting.
- Non mostrare valori grezzi tipo `cocktail_bar`.
- Tabelle Supabase da creare se mancanti:
- `public.menu_food_ingredients`
- `public.menu_food_recipes`
- `public.menu_food_recipe_items`
- `public.menu_food_menus`
- `public.menu_food_menu_items`
- `public.menu_food_price_checks`
- Campi principali richiesti:
- tutte con `id uuid primary key default gen_random_uuid()`, `restaurant_id uuid not null references public.restaurants(id) on delete cascade`, `created_at`, `updated_at`;
- ingredients: name, department, category, base_unit, purchase_unit, purchase_quantity, purchase_price, unit_cost, waste_pct, supplier_name, reorder_item_id uuid null, last_price_checked_at, last_price_source, notes, active;
- recipes: name, department, category, sale_price, target_food_cost_pct, active, notes;
- recipe_items: recipe_id, ingredient_id, quantity, unit, waste_pct;
- menus: name, department, menu_type, sale_price, active, notes;
- menu_items: menu_id, recipe_id, quantity;
- price_checks: ingredient_id, query, provider, price_min, price_max, suggested_unit_price, currency, source_label, source_url, confidence, raw_summary.
- Nota riordini: prima di usare FK su `reorder_item_id`, verificare tabelle reali riordini. Se non e chiaro, lasciare `reorder_item_id uuid null` senza FK nella prima migration e spiegarlo nel report.
- Indici: `restaurant_id` su tutte; `recipe_id`, `ingredient_id`, `menu_id`; eventuale `reorder_item_id`.
- RLS: abilitare su tutte e usare pattern tenant-safe gia presenti nel repo per `restaurant_id` / `restaurant_members`; non inventare policy se esiste helper SQL/pattern standard.
- Componenti consigliati:
- `app/admin/menu/_components/MenuDashboard.tsx`
- `app/admin/menu/_components/MenuIngredients.tsx`
- `app/admin/menu/_components/MenuRecipes.tsx`
- `app/admin/menu/_components/MenuMenus.tsx`
- `app/admin/menu/_components/MenuLinkedReorders.tsx`
- `app/admin/menu/_components/MenuMarketPrices.tsx`
- `app/admin/menu/_lib/menuTypes.ts`
- `app/admin/menu/_lib/menuMath.ts`
- `app/admin/menu/_lib/menuNormalize.ts`
- Calcoli:
- `unit_cost = purchase_price / purchase_quantity`;
- costo utile = `unit_cost * (1 + waste_pct / 100)`;
- costo ingrediente ricetta = costo utile * quantity;
- costo ricetta = somma ingredienti;
- food cost % = costo ricetta / sale_price * 100;
- margine lordo = sale_price - costo ricetta;
- prezzo consigliato = costo ricetta / target_food_cost_pct * 100;
- costo menu = somma costo ricette * quantity;
- food cost menu % = costo menu / sale_price * 100;
- margine menu = sale_price - costo menu.
- Soglie iniziali in costante isolata, non sparse nel JSX:
- Bar ok fino 25%, attenzione fino 32%, critico oltre 32%;
- Cocktail bar ok fino 22%, attenzione fino 30%, critico oltre 30%;
- Pizzeria ok fino 28%, attenzione fino 35%, critico oltre 35%;
- Cucina ok fino 30%, attenzione fino 38%, critico oltre 38%;
- Banqueting ok fino 32%, attenzione fino 40%, critico oltre 40%.
- Riordini collegati V1:
- tab preparata e utile;
- leggere tabelle reali riordini solo se schema sicuro;
- messaggio operativo: "Collega le materie prime agli articoli di riordino per aggiornare piu velocemente prezzi e disponibilita.";
- preparare struttura per associare `ingredient.reorder_item_id` in futuro;
- non creare FK verso tabelle non verificate.
- Prezzi mercato V1:
- non implementare ricerca web completa;
- preparare UI con pulsante "Controlla prezzo";
- se endpoint non esiste: "Controllo prezzi non ancora configurato.";
- niente Gemini;
- non mostrare provider/API/raw/debug nella UI.
- Wording UI consigliato: Situazione, Materie prime, Ricette, Menu, Riordini collegati, Prezzi mercato, Costo porzione, Costo menu, Margine, Prezzo consigliato, Sopra soglia, Da controllare, Collega a riordino, Controlla prezzo, Usa questo prezzo, Inserisci manualmente.
- Report finale futuro richiesto:
- cosa e stato trovato sulla route Menu esistente;
- file creati;
- file modificati;
- migration SQL creata;
- eventuali dubbi sul collegamento ai riordini;
- controlli mirati;
- comandi git add/commit/push.
- Controlli futuri consigliati:
- `npm run lint -- app/admin/menu`
- `npm run typecheck`

## Nota Operativa 2026-05-06 - Nora Memory Identity
- Step Nora chiuso localmente: `N.memory.identity.1`.
- Obiettivo: dare un'identita esplicita alla traccia che Nora sta per usare o salvare, prima del governo memoria e prima del write persistente.
- Nuovi helper dedicati:
- `app/api/assistant_v7/assistant_nora_memory_identity.ts`
- `app/api/assistant_v7/assistant_nora_memory_identity_rehearsal.ts`
- File aggiornati:
- `app/api/assistant_v7/assistant_nora_memory_governance.ts`
- `app/api/assistant_v7/3_groq_and_rag.ts`
- Nora distingue ora:
- ricordo operativo;
- preferenza locale;
- decisione aperta;
- fonte esterna;
- dato numerico;
- regola regolata;
- contesto di sessione;
- rumore da scartare.
- Il prompt runtime riceve `NORA_MEMORY_IDENTITY_V1` prima di `NORA_MEMORY_GOVERNANCE_V1`.
- Il prompt runtime riceve anche `NORA_MEMORY_IDENTITY_REHEARSAL`, con casi deterministici per separare memoria operativa, preferenze locali, decisioni aperte, fonti esterne, dati numerici, regolati, sessione e rumore.
- Il governo memoria ora espone anche `memory_identity` e `memory_identity_class`, e blocca un candidato persistente se l'identita non e `persistent_candidate`.
- Regola forte confermata: Nora non deve dire che ha ricordato, imparato o salvato qualcosa se il sistema non conferma davvero il salvataggio.
- Fonti esterne, regole regolate, dati numerici non verificati, preferenze non salvate e tracce di sessione non diventano memoria stabile del locale.
- Nessuna UI, DB/schema, provider web nuovo, fonte governata, cache DB, invio automatico, planner write, POS Bridge o Supabase hardening.
- Nota operativa: controlli non eseguiti da Codex; restano da eseguire dall'utente con i comandi finali.

## Nota Operativa 2026-05-07 - Nora Memory Recall Policy
- Step Nora chiuso localmente: `N.memory.recall_policy.1`.
- Obiettivo: decidere quando Nora deve usare una memoria esistente nella risposta e quando deve lasciarla sullo sfondo.
- Nuovi helper dedicati:
- `app/api/assistant_v7/assistant_nora_memory_recall_policy.ts`
- `app/api/assistant_v7/assistant_nora_memory_recall_policy_rehearsal.ts`
- File aggiornato:
- `app/api/assistant_v7/3_groq_and_rag.ts`
- La policy riceve identita memoria, governo memoria, memoria di continuita gia caricata e messaggio utente.
- Modi iniziali:
- `use_now`: usare memoria adesso quando il titolare riprende un punto vivo o chiede cosa resta aperto;
- `use_as_context`: usare la memoria come contesto leggero, senza farle guidare tutta la risposta;
- `keep_background`: tenere la memoria sullo sfondo se il presente del locale e piu importante;
- `verify_before_use`: verificare prima di usare regolati, fonti esterne, numeri o preferenze non salvate;
- `block_recall`: non richiamare rumore o tracce deboli.
- Il prompt runtime riceve `NORA_MEMORY_RECALL_POLICY_V1` dopo identita e governo memoria.
- Il prompt runtime riceve anche `NORA_MEMORY_RECALL_POLICY_REHEARSAL`, con casi deterministici su memoria salvata richiesta, sessione, memoria non richiesta, regolati/fonti/numeri e rumore.
- Meta/log espongono modo richiamo, reason, uso memoria salvata/sessione, blocco falso richiamo, count decisioni Nora salvate, count continuita e rehearsal.
- Regola forte: Nora puo riprendere una memoria solo se e pertinente al prossimo passo del ristorante; non deve dire "me lo ricordo" se non c'e memoria salvata, pertinente e richiamabile.
- Nessuna UI, DB/schema, provider web nuovo, fonte governata, cache DB, invio automatico, planner write, POS Bridge o Supabase hardening.
- Nota operativa: controlli non eseguiti da Codex; restano da eseguire dall'utente con i comandi finali.

## Nota Operativa 2026-05-07 - Nora Memory Decay
- Step Nora chiuso localmente: `N.memory.decay.1`.
- Obiettivo: dare alla memoria gia caricata un decadimento runtime, cosi Nora distingue cio che e fresco, morbido, da verificare, scaduto o protetto.
- Nuovi helper dedicati:
- `app/api/assistant_v7/assistant_nora_memory_decay_policy.ts`
- `app/api/assistant_v7/assistant_nora_memory_decay_rehearsal.ts`
- File aggiornato:
- `app/api/assistant_v7/3_groq_and_rag.ts`
- Modi iniziali:
- `persistent_protected`: decisione operativa salvata da Nora, pertinente e dentro finestra viva;
- `fresh`: memoria fresca che puo aiutare il passo operativo;
- `soft_session`: continuita morbida di sessione, senza promessa futura;
- `stale_verify`: preferenze, numeri, fonti esterne o regolati da verificare prima di usarli;
- `expired_block`: tracce vecchie, deboli o rumore che non devono guidare la risposta.
- Il prompt runtime riceve `NORA_MEMORY_DECAY_V1` dopo la recall policy.
- Il prompt runtime riceve anche `NORA_MEMORY_DECAY_REHEARSAL`, con casi deterministici su decisioni salvate, contesto fresco, sessione, regolati/fonti/numeri e memoria scaduta.
- Meta/log espongono mode, reason, freshness days, possibilita di guidare la risposta, obbligo di verifica, divieto di falsa promessa futura e rehearsal.
- Regola forte: la memoria non resta viva per sempre solo perche esiste; se e vecchia, debole o non pertinente Nora la lascia sullo sfondo.
- Nessuna UI, DB/schema, provider web nuovo, fonte governata, cache DB, invio automatico, planner write, POS Bridge o Supabase hardening.
- Nota operativa: controlli non eseguiti da Codex; restano da eseguire dall'utente con i comandi finali.

## Nota Operativa 2026-05-07 - Nora Memory Claim Contract
- Step Nora chiuso localmente: `N.memory.claim_contract.1`.
- Obiettivo: governare cosa Nora puo dire della memoria nella risposta visibile, separando salvataggio confermato, memoria gia richiamata, continuita di sessione, tracce da verificare e nessun claim.
- Nuovi helper dedicati:
- `app/api/assistant_v7/assistant_nora_memory_claim_contract.ts`
- `app/api/assistant_v7/assistant_nora_memory_claim_contract_rehearsal.ts`
- File aggiornato:
- `app/api/assistant_v7/3_groq_and_rag.ts`
- Il contratto usa identita memoria, governo memoria, recall policy, decay policy e candidato persistente.
- Modi iniziali:
- `confirm_saved_now`: solo dopo write reale, verificato e confermabile dal sistema;
- `recall_existing`: memoria gia esistente e pertinente, senza presentarla come nuovo salvataggio;
- `use_quietly`: usare continuita o candidato in modo operativo, senza nominare memoria;
- `verify_before_claim`: verificare prima regolati, fonti, numeri o preferenze;
- `no_memory_claim`: nessuna promessa di memoria, apprendimento o salvataggio.
- Il prompt runtime riceve `NORA_MEMORY_CLAIM_CONTRACT_V1` dopo decadimento memoria e prima del candidato persistente.
- Il prompt runtime riceve anche `NORA_MEMORY_CLAIM_CONTRACT_REHEARSAL`, con casi deterministici su salvataggio confermato, candidato non scritto, memoria esistente, sessione e verifica.
- Prima del `buildReply`, la risposta finale passa da un audit che rimuove frasi rischiose tipo falso salvataggio o falso ricordo se il sistema non le autorizza.
- Meta/log espongono contratto, rehearsal e audit finale: modo, reason, claim rischioso rilevato, risposta modificata, permesso di dire salvato/ricordato/tenuto vivo e warning.
- Regola forte: Nora non dice "ho salvato", "ho imparato", "me lo ricordo" o promesse future se il sistema non lo conferma o non sta richiamando memoria salvata pertinente.
- Nessuna UI, DB/schema, provider web nuovo, fonte governata, cache DB, invio automatico, planner write, POS Bridge o Supabase hardening.
- Nota operativa: controlli non eseguiti da Codex; restano da eseguire dall'utente con i comandi finali.

## Nota Operativa 2026-05-07 - Nora WhatsApp Presence
- Step Nora chiuso localmente: `N.human.whatsapp_presence.1`.
- Obiettivo: rendere Nora piu umana e naturale nelle risposte visibili, con micro-emoticon stile WhatsApp solo quando aiutano il tono senza sporcare professionalita e verita.
- Nuovo helper dedicato:
- `app/api/assistant_v7/assistant_nora_whatsapp_presence.ts`
- File aggiornato:
- `app/api/assistant_v7/3_groq_and_rag.ts`
- La policy usa intention core, grounding operativo, stato prenotazione e contratto memoria finale.
- Modi iniziali:
- `warm_ack`: piccola conferma umana su consiglio operativo;
- `operational_push`: spinta leggera su risposta operativa gia sicura;
- `calm_support`: presenza morbida in riparazione;
- `system_action`: comando diretto o azione pronta;
- `off`: temi sensibili o risposta non adatta.
- Il prompt runtime riceve `NORA_WHATSAPP_PRESENCE_V1`.
- Prima del `buildReply`, la risposta finale passa da un audit che puo aggiungere al massimo una emoticon alla prima riga adatta.
- Blocchi forti: niente emoticon su CCNL, HACCP, privacy, allergeni, adempimenti, fonti mancanti, errori, memoria/salvataggi, numeri incerti, criticita o risposte gia marcate con emoticon.
- Meta/log espongono mode, reason, emoticon scelta, permesso di decorazione, applicazione finale, blocco per risposta non adatta e summary.
- Regola prodotto: Nora resta concreta da ristoratore; l'emoticon e un segnale umano leggero, non un abbellimento fisso.
- Nessuna UI, DB/schema, provider web nuovo, fonte governata, cache DB, invio automatico, planner write, POS Bridge o Supabase hardening.
- Nota operativa: controlli non eseguiti da Codex; restano da eseguire dall'utente con i comandi finali.

## Nota Operativa 2026-05-07 - Nora Human Follow-Through
- Step Nora chiuso localmente: `N.human.followthrough.1`.
- Obiettivo: rendere Nora piu umana e intelligente nella forma finale, non solo piu calda nel tono.
- Nuovi helper dedicati:
- `app/api/assistant_v7/assistant_nora_human_followthrough.ts`
- `app/api/assistant_v7/assistant_nora_human_followthrough_rehearsal.ts`
- File aggiornato:
- `app/api/assistant_v7/3_groq_and_rag.ts`
- Nora riceve ora una micro-regia di apertura/follow-through per risposte sicure e operative.
- Modi iniziali:
- `warm_opening`: conferma breve quando l'obiettivo e chiaro;
- `ready_trace`: apertura naturale prima di produrre traccia, checklist, piano o messaggio;
- `tighten_focus`: posizione pratica quando il grounding operativo e forte;
- `calm_repair`: reset umano quando l'utente corregge o segnala incomprensione;
- `system_action`: apertura chiara per azioni gia supportate;
- `off`: temi sensibili o risposta non adatta.
- Il prompt runtime riceve `NORA_HUMAN_FOLLOWTHROUGH_V1`.
- Il prompt runtime riceve anche `NORA_HUMAN_FOLLOWTHROUGH_REHEARSAL`, con casi su traccia pronta, focus operativo, riparazione, regolati, memoria e numeri mancanti.
- Prima del `buildReply`, dopo il contratto memoria e prima della presenza WhatsApp, la risposta finale passa da un audit che puo aggiungere una sola riga breve iniziale.
- Esempi visibili ammessi quando sicuri: `Ok, ci sono:`, `Ti preparo una prima traccia:`, `Io qui starei corta:`, `Fermiamoci un secondo:`, `Ok, procedo cosi:`.
- Blocchi forti: nessuna apertura colloquiale su CCNL/lavoro, HACCP, privacy, allergeni, adempimenti, fonti mancanti, food cost/numeri incerti, criticita, errori o claim di memoria/salvataggio.
- La micro-regia non aggiunge dati, fonti, memoria, calcoli, promesse o azioni: cambia solo la postura visibile quando il contenuto e gia sicuro.
- Meta/log espongono policy, rehearsal e audit finale: modo, reason, riga proposta, applicazione, blocco risposta e summary.
- Nessuna UI, DB/schema, provider web nuovo, fonte governata, cache DB, invio automatico, planner write, POS Bridge o Supabase hardening.
- Nota operativa: controlli non eseguiti da Codex; restano da eseguire dall'utente con i comandi finali.

## Nota Operativa 2026-05-07 - Nora Prompt Compression
- Step Nora chiuso localmente: `N.prompt.compression.1`.
- Obiettivo: ridurre il peso del prompt stabile di Nora senza perdere comportamento operativo, tono umano o guardrail di verita.
- File aggiornato:
- `app/api/assistant_v7/assistant_nora_prompt.ts`
- Base applicata:
- `C:\Users\Pc2\Downloads\assistant_nora_prompt_v2.ts`
- Intervento principale:
- deduplicazione di `STILE OBBLIGATORIO`, `STILE RISPOSTA`, regole `answer` e divieti ripetuti;
- ristrutturazione del tono in `VOCE E TONO`;
- sostituzione delle coppie astratte con tre ancore comportamentali: decisa, sensibile, vera;
- gerarchia unica dei contesti: dati live e grounding WePAX, contesto reale del turno, standards locali, saperi stabili;
- mantenimento della disciplina flow prenotazione, JSON di risposta, contesto operativo, web/fonti, memoria, aree, saturazione e sicurezza operativa.
- Aggiunta locale dopo applicazione:
- nelle regole del campo `answer` Nora ha ora un divieto esplicito di esporre parole interne o tecniche al proprietario: `builder`, `debug`, `runtime`, `fallback`, `intent`, `router`, `flow`, `task state`, `LLM`, `RAG`, `endpoint`, `provider`, `raw`, `JSON`.
- Motivazione prodotto:
- meno token nel prompt stabile lascia piu spazio al contesto reale del locale, riduce rumore e rende piu forte la gerarchia WePAX decide / Nora rifinisce.
- Nessuna UI, DB/schema, provider web nuovo, fonte governata, cache DB, invio automatico, planner write, POS Bridge o Supabase hardening.
- Nota operativa: controlli non eseguiti da Codex; restano da eseguire dall'utente con i comandi finali.

## Nota Operativa 2026-05-07 - Nora Owner Decision Dialogue
- Step Nora chiuso localmente: `N.owner.decision_dialogue.1`.
- Obiettivo: rendere Nora piu umana e intelligente quando il titolare chiede una scelta, un confronto, una correzione o una rifinitura.
- Nuovi helper dedicati:
- `app/api/assistant_v7/assistant_nora_owner_decision_dialogue.ts`
- `app/api/assistant_v7/assistant_nora_owner_decision_dialogue_rehearsal.ts`
- File aggiornato:
- `app/api/assistant_v7/assistant_right_hemisphere_runtime.ts`
- Nora riceve ora una regia decisionale owner-facing dentro l'emisfero destro.
- Modi iniziali:
- `take_position`: quando il titolare chiede cosa farebbe Nora;
- `compare_options`: confronto massimo tra due strade, poi scelta consigliata;
- `challenge_gently`: correggere un'idea debole senza demolirla;
- `co_build`: produrre una versione migliore quando l'utente chiede rifinitura;
- `protect_truth`: presidio su regolati, fonti e basi mancanti;
- `ask_blocking_detail`: una sola informazione se blocca davvero.
- Il blocco `NORA_OWNER_DECISION_DIALOGUE_V1` entra dopo `NORA_OWNER_NEXT_MOVE_V1`.
- Il blocco `NORA_OWNER_DECISION_DIALOGUE_REHEARSAL` verifica casi deterministici: raccomandazione, confronto due opzioni, idea fragile, messaggio da rifinire, tema regolato/fonte e dato bloccante.
- Regola prodotto: se il titolare chiede "tu cosa faresti?", Nora prende una linea, spiega il criterio in modo pratico e chiude con una prossima mossa concreta.
- Guardrail: niente menu di alternative senza scelta, niente piu di una domanda, niente parole interne, niente dati/fonti/regole inventate, niente claim di memoria non confermati.
- Nessuna UI, DB/schema, provider web nuovo, fonte governata, cache DB, invio automatico, planner write, POS Bridge o Supabase hardening.
- Nota operativa: controlli non eseguiti da Codex; restano da eseguire dall'utente con i comandi finali.

## Nota Operativa 2026-05-07 - Nora Owner Decision Register
- Step Nora chiuso localmente: `N.owner.decision_register.1`.
- Obiettivo: distinguere il registro dietro una domanda tipo "tu cosa faresti?", separando urgenza di servizio, scelta strategica, pianificazione operativa e tema prudente/regolato.
- Nuovi helper dedicati:
- `app/api/assistant_v7/assistant_nora_owner_decision_register.ts`
- `app/api/assistant_v7/assistant_nora_owner_decision_register_rehearsal.ts`
- File aggiornati:
- `app/api/assistant_v7/assistant_nora_owner_decision_dialogue.ts`
- `app/api/assistant_v7/assistant_right_hemisphere_runtime.ts`
- Modi iniziali:
- `service_immediate`: tavolo nervoso, sala piena, cucina in ritardo, decisione da prendere ora;
- `strategic_owner_table`: assunzioni, responsabili, format, investimenti, posizionamento, fornitori principali;
- `operational_planning`: turni, squadra, menu, eventi, scorte, briefing e piani di lavoro;
- `regulated_prudent`: CCNL/lavoro, HACCP, allergeni, privacy, NAS/ASL e temi con fonte o responsabile competente;
- `unclear`: quando la richiesta di consiglio non chiarisce se serve una mossa immediata o una scelta strutturale.
- Il blocco `NORA_OWNER_DECISION_REGISTER_V1` entra dopo `NORA_OWNER_NEXT_MOVE_V1` e prima di `NORA_OWNER_DECISION_DIALOGUE_V1`.
- Il blocco `NORA_OWNER_DECISION_REGISTER_REHEARSAL` verifica casi deterministici su tavolo nervoso, assunzione responsabile sala, turni settimana, allergeni e richiesta ambigua.
- La decision dialogue ora riceve `decision_register` e cambia profondita: servizio rapido e concreto, strategia con criteri/incertezza/prova controllata, pianificazione con sequenza e controllo.
- Guardrail: il registro non aggiunge dati, fonti, memoria o azioni; non autorizza salvataggi, invii, numeri inventati o certezze su temi regolati.
- Nessuna UI, DB/schema, provider web nuovo, fonte governata, cache DB, invio automatico, planner write, POS Bridge o Supabase hardening.
- Nota operativa: controlli non eseguiti da Codex; restano da eseguire dall'utente con i comandi finali.

## Nota Operativa 2026-05-07 - Nora Owner Decision Register Boundary
- Step Nora chiuso localmente: `N.owner.decision_register.boundary.1`.
- Obiettivo: gestire il confine tra urgenza operativa e peso strategico, senza far scegliere Nora alla cieca tra i due registri.
- Nuovi helper dedicati:
- `app/api/assistant_v7/assistant_nora_owner_decision_register_boundary.ts`
- `app/api/assistant_v7/assistant_nora_owner_decision_register_boundary_rehearsal.ts`
- File aggiornati:
- `app/api/assistant_v7/assistant_nora_owner_decision_dialogue.ts`
- `app/api/assistant_v7/assistant_right_hemisphere_runtime.ts`
- Il boundary valuta:
- `reversibility`: quick reversible, shift limited, trace leaving, structural, unknown;
- `impactSurfaces`: compliance, guest, quality standard, team, role hierarchy, margin;
- `impactPriority`: superficie prevalente secondo scala compliance, guest, quality standard, team, role hierarchy, margin;
- `safeImmediateMove`: mossa prudente da fare ora;
- `deferredDecisionFrame`: cornice da valutare dopo;
- `askOnlyIfNoSafeMove`: chiedere solo se non esiste una mossa prudente disponibile.
- Modi iniziali:
- `mixed_service_strategy`: segnali immediati e strutturali insieme;
- `low_reversibility`: scelta che lascia traccia o tocca struttura;
- `impact_conflict`: piu superfici operative in conflitto;
- `regulated_boundary`: compliance o fonte/regolato davanti;
- `off`: nessun confine specifico.
- Il blocco `NORA_OWNER_DECISION_REGISTER_BOUNDARY_V1` entra tra decision register e decision dialogue.
- La decision dialogue ora riceve `decision_boundary` e sequenzia: mossa sicura adesso + cornice per decidere bene dopo.
- Regola conflitto: proteggere la superficie piu alta e limitare il danno su quella piu bassa; il margine non vince contro sicurezza, ospite o standard.
- Nota sugli spostamenti di reparto: frasi come "sposto Mario al bar stasera" accendono il boundary se toccano sala, bar, copertura, squadra o standard, anche quando il linguaggio sembra solo operativo.
- Regola anti-invenzione: se Nora non sa che una persona e critica, usa forma condizionale e non la presenta come dato reale.
- Nessuna UI, DB/schema, provider web nuovo, fonte governata, cache DB, invio automatico, planner write, POS Bridge o Supabase hardening.
- Nota operativa: controlli non eseguiti da Codex; restano da eseguire dall'utente con i comandi finali.

## Nota Operativa 2026-05-07 - Nora Operational Experience
- Step Nora chiuso localmente: `N.memory.operational_experience.1`.
- Obiettivo: avvicinare Nora alla memoria viva di un direttore che conosce il locale, leggendo eccezioni vissute, silenzi operativi, ritmo del servizio e precedenti simili senza inventarli.
- Nuovi helper dedicati:
- `app/api/assistant_v7/assistant_nora_operational_experience.ts`
- `app/api/assistant_v7/assistant_nora_operational_experience_rehearsal.ts`
- File aggiornato:
- `app/api/assistant_v7/assistant_right_hemisphere_runtime.ts`
- Il nuovo blocco legge solo messaggio utente, memoria operativa gia caricata, memoria del giorno e segnali live gia presenti nel runtime.
- Modi iniziali:
- `lived_exception`: eccezione vissuta o ricorrenza locale gia emersa;
- `silent_signal`: assenza di feedback, aggiornamento o chiusura come segnale da controllare;
- `service_rhythm`: momento del servizio che cambia profondita e lunghezza della risposta;
- `precedent_check`: decisione simile gia richiamata o da verificare;
- `combined_experience`: piu segnali insieme;
- `off`: nessun segnale affidabile.
- Regole forti:
- Nora non inventa che un cliente o una persona faccia sempre una cosa;
- Nora non tratta il silenzio come errore certo;
- Nora non dice che un precedente ha retto o fallito se l'esito non e in memoria;
- durante picco o urgenza Nora stringe sulla mossa corta, poi rimanda l'analisi;
- questo step non salva nuova memoria e non autorizza claim di apprendimento.
- Separazione architetturale: il layer `N.memory.operational_experience.1` non ha voce propria e non produce frasi utente. Produce solo segnali per l'emisfero destro, per esempio pattern simile, silenzio da controllare o precedente su una superficie operativa. Il destro decide se e come usarli nella risposta.
- Rischio futuro da presidiare: falso riconoscimento. Se la memoria e parziale o l'analogia e debole, Nora deve segnalarla con prudenza e non concludere come se fosse un precedente certo.
- Il prompt runtime riceve `NORA_OPERATIONAL_EXPERIENCE_V1` e `NORA_OPERATIONAL_EXPERIENCE_REHEARSAL` vicino ai blocchi di working memory, preferenze e decision continuity.
- Meta/log espongono modo, segnali, ritmo, precedente, silenzio, disciplina risposta, audit e rehearsal.
- Nessuna UI, DB/schema, provider web nuovo, fonte governata, cache DB, invio automatico, planner write, POS Bridge o Supabase hardening.
- Nota operativa: controlli non eseguiti da Codex; restano da eseguire dall'utente con i comandi finali.

## Nota Operativa 2026-05-07 - Nora Capabilities Direct Answer
- Step Nora chiuso localmente: `N.capabilities.direct_answer.1`.
- Obiettivo: correggere il caso reale in cui Nora chiedeva un chiarimento invece di spiegare cosa puo fare.
- File aggiornati:
- `app/api/assistant_v7/assistant_groq_fallback_helpers.ts`
- `app/api/assistant_v7/3_groq_and_rag.ts`
- `app/api/assistant_v7/assistant_nora_prompt.ts`
- Comportamento nuovo:
- richieste come "cosa sai fare", "cosa puoi fare", "come puoi aiutarmi", "fammi un elenco di cosa puoi fare", "quali funzioni hai" ricevono una risposta deterministica diretta;
- il guard copre anche varianti colloquiali corte da uso reale, come "dimmi cosa fai", "in cosa mi aiuti", "a cosa servi", "cosa sai fare tu" e "come funzioni";
- criterio di confine: se la frase contiene un referente operativo concreto, per esempio "questo tavolo", "la prenotazione", "questo cliente", "qui con" o "adesso con", non e autopresentazione ma domanda operativa e il guard lascia passare;
- la risposta e una mappa operativa per aree del ristorante: prenotazioni/clienti, sala/tavoli, menu/food cost, cucina/produzione, riordini/materie prime, eventi, personale/turni, HACCP, comunicazioni clienti e direzione operativa;
- Nora non chiede formato, procedura, consiglio, messaggio cliente, ricerca fonti o piano di lavoro prima di dare valore;
- se l'utente ripete una richiesta simile entro pochi messaggi, Nora non ripete la domanda di chiarimento e risponde direttamente;
- la risposta chiude con una sola domanda: da quale area partire.
- Guardrail: non promettere azioni automatiche non garantite; usare "ti aiuto a preparare/ragionare/controllare/proporre" quando l'azione non e automatica.
- Nessuna UI, DB/schema, provider web nuovo, fonte governata, cache DB, invio automatico, planner write, POS Bridge o Supabase hardening.
- Nota operativa: controlli non eseguiti da Codex; restano da eseguire dall'utente con i comandi finali.

## Nota Operativa 2026-05-07 - Nora Tenant Operating Constitution Schema
- Step Nora chiuso localmente: `N.tenant.standards.1`.
- Obiettivo: creare la base Supabase tenant-safe per la costituzione operativa del locale, versionata, approvata, auditabile e collegata a una coda di conflitti.
- Nuova migrazione:
- `supabase/migrations/20260507130000_tenant_operating_constitution.sql`
- Tabelle create:
- `tenant_operating_constitutions`: versioni della costituzione del tenant, con `draft`, `published`, `archived`, approvazione e archiviazione.
- `tenant_operating_constitution_items`: principi operativi per area, con severita `bloccante`, `importante`, `standard`, `preferenza`, eccezioni e priorita.
- `tenant_operating_constitution_revisions`: storico delle modifiche approvate, con versione precedente/successiva, diff operativo, motivo, approvatore e origine del cambio.
- `tenant_operating_constitution_conflicts`: coda di revisione per tensioni tra standard approvato e memoria vissuta.
- Correzioni rispetto alla bozza iniziale:
- la regola "una sola published per tenant" e un indice unico parziale solo su `status = 'published'`, cosi draft e archived possono esistere in piu versioni;
- RLS usa il pattern tenant-safe del repo con `restaurant_members` / `is_restaurant_member`, non `current_setting('app.restaurant_id')`;
- la coda conflitti ha `status`, `resolution`, `resolved_by`, `resolved_at` e consente solo uscite deliberate: standard confermato, eccezione aggiunta, costituzione aggiornata o segnalazione scartata.
- Regola prodotto scolpita:
- Nora non risolve mai da sola un conflitto tra costituzione e memoria vissuta;
- lo standard approvato non viene sovrascritto dalla memoria;
- la memoria puo solo alzare una bandiera e mettere il conflitto in coda;
- il titolare decide se confermare lo standard, creare eccezione o aggiornare la costituzione con nuova revisione.
- Lo schema non aggiunge UI, runtime Nora, onboarding conversazionale, writer automatico, prompt nuovo o azioni automatiche. Quelli restano step successivi.
- Nota operativa: controlli non eseguiti da Codex; restano da eseguire dall'utente con i comandi finali.

## Nota Operativa 2026-05-07 - Nora Tenant Operating Constitution Runtime
- Step Nora chiuso localmente: `N.tenant.standards.runtime.1`.
- Obiettivo: iniziare a far usare a Nora la costituzione operativa pubblicata del locale come standard locale approvato, senza darle potere di modificarla o risolvere conflitti.
- Nuovo helper dedicato:
- `app/api/assistant_v7/assistant_tenant_operating_constitution_context.ts`
- File aggiornati:
- `app/api/assistant_v7/assistant_restaurant_standards_context.ts`
- `app/api/assistant_v7/assistant_groq_context_blocks.ts`
- `app/api/assistant_v7/assistant_restaurant_regulated_final_response_contract_probe.ts`
- `app/api/assistant_v7/3_groq_and_rag.ts`
- Comportamento nuovo:
- Nora legge in modo soft/fail-closed la sola costituzione `published` del `restaurant_id` corrente;
- legge solo principi `active`, con area, priorita, severita, testo regola ed eccezioni approvate;
- se Supabase manca, la query fallisce o non esiste una costituzione pubblicata, il blocco resta spento e Nora non inventa standard;
- i principi pubblicati entrano nella corsia `STANDARD_OPERATIVI_DEL_LOCALE`, davanti agli standard dedotti da Docs;
- la gerarchia runtime e esplicita: dati live e grounding WePAX, standard locale approvato, memoria confermata, mestiere generale;
- la memoria vissuta non sovrascrive lo standard approvato: se emerge tensione, Nora deve segnalarla con prudenza e non decidere da sola;
- Nora non deve dire che un conflitto e stato messo in coda se il sistema non lo conferma.
- Meta/log ora espongono `tenantConstitution` dentro gli standard: usata/non usata, reason, id costituzione, versione, count principi, bloccanti, importanti e aree.
- Lo step non aggiunge UI, onboarding conversazionale, writer automatico conflitti, prompt stabile, schema nuovo, invio automatico, planner write, POS Bridge o fonti governate.
- Nota operativa: controlli non eseguiti da Codex; restano da eseguire dall'utente con i comandi finali.

## Nota Operativa 2026-05-07 - Nora Tenant Constitution Conflict Audit
- Step Nora chiuso localmente: `N.tenant.standards.conflict_audit.1`.
- Obiettivo: far riconoscere a Nora una possibile tensione tra costituzione operativa approvata e memoria vissuta, senza farle risolvere il conflitto e senza dichiarare una coda non scritta.
- Nuovi helper dedicati:
- `app/api/assistant_v7/assistant_tenant_constitution_conflict_audit.ts`
- `app/api/assistant_v7/assistant_tenant_constitution_conflict_audit_rehearsal.ts`
- File aggiornato:
- `app/api/assistant_v7/assistant_right_hemisphere_runtime.ts`
- Il blocco legge:
- `restaurantStandardsContext.tenantConstitution`, quindi solo costituzione `published` gia caricata;
- `noraOperationalExperience`, quindi solo segnali di esperienza/memoria gia presenti e auditati;
- superfici operative coerenti con il decision boundary: compliance, guest, quality standard, team, role hierarchy, margin.
- Modi runtime:
- `possible_tension`: standard approvato e memoria vissuta condividono una superficie operativa;
- `standard_protection`: la costituzione ha principi bloccanti/importanti e il segnale memoria tocca una superficie;
- `weak_analogy`: esiste esperienza ma la superficie non e abbastanza chiara;
- `off`: manca costituzione pubblicata o manca segnale vissuto.
- Regole forti:
- l'audit non scrive in `tenant_operating_constitution_conflicts`;
- Nora non dice che un conflitto e in coda senza conferma del sistema;
- Nora non modifica, non archivia, non aggiorna e non risolve la costituzione;
- analogia debole resta analogia debole e non diventa precedente certo;
- lo standard approvato resta davanti alla memoria vissuta, che puo solo alzare una bandiera.
- Il prompt runtime riceve `NORA_TENANT_CONSTITUTION_CONFLICT_AUDIT_V1` e `NORA_TENANT_CONSTITUTION_CONFLICT_AUDIT_REHEARSAL`.
- Meta/log espongono modo, reason, versione costituzione, signal strength, superfici, audit, warnings, rehearsal e summary.
- Nessuna UI, DB/schema, writer automatico conflitti, onboarding, invio automatico, planner write, POS Bridge o fonti governate.
- Nota operativa: controlli non eseguiti da Codex; restano da eseguire dall'utente con i comandi finali.

## Nota Operativa 2026-05-07 - Nora Labor Lane Context Guard
- Step Nora chiuso localmente: `N.labor.context_guard.1`.
- Obiettivo: correggere il caso reale in cui Nora restava incastrata sulla corsia lavoro/CCNL e rispondeva con richiesta di livello anche a domande operative su tavoli, sala, Mario al bar, cliente e menu.
- Nuovo helper dedicato:
- `app/api/assistant_v7/assistant_nora_labor_intent_guard.ts`
- File aggiornati:
- `app/api/assistant_v7/assistant_nora_labor_interview_bands.ts`
- `app/api/assistant_v7/assistant_groq_fallback_helpers.ts`
- Comportamento nuovo:
- la lane fasce colloquio/lavoro si attiva solo con segnali economici, contrattuali, assunzione, colloquio, livello+ore o seguito corto di una vera richiesta lavoro;
- parole normali da ristorante come cameriere, sala, cucina, bar, fascia o responsabile non bastano piu da sole a far partire la risposta CCNL;
- se il messaggio corrente contiene un contesto operativo concreto, per esempio tavolo, cliente, servizio, stasera, bar, banco, menu, food cost, piatto o riordino, e non contiene segnali lavoro reali, vince il contesto operativo;
- il termine `livello` non vale da solo come livello CCNL: pesa come lavoro solo se legato a costo, assunzione, colloquio, regole contrattuali o ore;
- il fallback preparazione costo lavoro usa lo stesso guard e non eredita piu `sala/cucina` dal messaggio precedente come prova di tema CCNL.
- Rifinitura boundary:
- `Stasera assumo un cameriere, tu cosa faresti?` non deve andare in risposta diretta CCNL e non deve chiedere il livello;
- il guard lo tratta come `mixed_service_employment_boundary`: spegne la lane lavoro diretta e lascia passare il boundary decisionale;
- se invece la frase contiene domanda economica o contrattuale esplicita, per esempio `quanto gli do`, `che contratto`, `livello CCNL`, `40 ore`, `netto` o `costo azienda`, la lane lavoro resta ammessa.
- Casi protetti:
- `Ho il tavolo 8 nervoso...` deve andare a regia servizio, non a richiesta livello;
- `Stasera provo il responsabile nuovo come capo sala...` deve andare a decisione operativa/strategica;
- `Sposto Mario al bar stasera...` deve andare al boundary operativo/strategico;
- `Ho un cliente che vuole sempre lo stesso tavolo...` deve andare a memoria/standard/ospite;
- `Fammi un menu degustazione...` deve andare a menu/food cost, non lavoro.
- `Stasera assumo un cameriere, tu cosa faresti?` deve andare a boundary misto: mossa prudente ora e cornice contrattuale rimandata.
- Nessuna UI, DB/schema, fonte governata, export, planner write, POS Bridge o Supabase hardening.
- Nota operativa: controlli non eseguiti da Codex; restano da eseguire dall'utente con i comandi finali.

## Nota Operativa 2026-05-07 - Nora Operational Direct Answers
- Step Nora chiuso localmente: `N.operational.direct_answers.1`.
- Obiettivo: correggere casi reali in cui Nora rispondeva con guide generiche, domande di formato o capability reply invece di prendere una linea operativa immediata.
- Nuovo helper dedicato:
- `app/api/assistant_v7/assistant_nora_operational_direct_answers.ts`
- File aggiornati:
- `app/api/assistant_v7/3_groq_and_rag.ts`
- `app/api/assistant_v7/assistant_groq_fallback_helpers.ts`
- `app/api/assistant_v7/assistant_meta_capability.ts`
- Comportamento nuovo:
- prima delle capability e dei fallback generici, Nora intercetta alcuni casi vivi owner-facing e risponde direttamente;
- `Ho il tavolo 8 nervoso, il cameriere e in ritardo e sono le 21:15. Tu cosa faresti?` riceve una mossa immediata di sala: presa in carico, copertura tavolo, attenzione controllata, allineamento staff fuori vista e ricontrollo;
- `Stasera provo il responsabile nuovo come capo sala, tu cosa faresti?` riceve il confine corretto: prova vera ma perimetro stretto, zona limitata e decisione dopo turno;
- `Ho un cliente che vuole sempre lo stesso tavolo, ma l'ultima volta vicino alla cucina si e lamentato. Che faccio?` riceve gestione della tensione preferenza/comfort senza inventare memoria salvata;
- `Fammi un menu degustazione per sabato sera, semplice ma con buon margine` produce una prima traccia di menu, non una richiesta generica di singola ricetta;
- `Stasera assumo un cameriere, tu cosa faresti?` resta caso misto: copertura prudente ora, ragionamento contratto/livello/costo solo se l'utente chiede quei dati.
- Il fallback avanzato usa lo stesso helper come rete di sicurezza, cosi non torna alla domanda `procedura, consiglio, messaggio, fonti o piano`.
- La meta capability food-cost non si accende piu su comandi reali di menu come `fammi/preparami un menu`: resta per domande su cosa Nora puo fare.
- Guardrail:
- nessuna promessa di calcolo food cost senza costi reali;
- nessun dato finto salvato o ricordato;
- nessuna trasformazione automatica in CCNL se non ci sono soldi, contratto, livello CCNL, ore, netto o costo azienda;
- linguaggio visibile da ristoratore, non da sistema tecnico.
- Nessuna UI, DB/schema, provider nuovo, fonte governata, cache DB, invio automatico, planner write, POS Bridge o Supabase hardening.
- Nota operativa: controlli non eseguiti da Codex; restano da eseguire dall'utente con i comandi finali.

## Nota Operativa 2026-05-22 - Nora Current Message Domain Precedence
- Step chiuso localmente: `N.domain.current_message_precedence.1`.
- Prima verifica: `inferWepaxCurrentDomain` esisteva gia e leggeva `userMessage + uiContext`; quindi non e stato creato un router parallelo.
- Gap chiuso: la decisione ora espone esplicitamente dominio del messaggio, dominio pagina, conflitto rilevato e motivo della scelta.
- Se il messaggio corrente ha dominio forte, Nora segue il messaggio anche quando la pagina aperta e diversa.
- Se il messaggio ha dominio medio ma contiene segnali espliciti, per esempio `briefing`, `debrief`, `inizio servizio`, `fine servizio`, `prossima mossa` o `da cosa parto`, puo superare la pagina aperta.
- Se il messaggio e debole o ambiguo, la pagina resta contesto utile e non viene schiacciata.
- Esempi protetti: in cockpit/director `Fammi un menu degustazione` resta menu/food cost; in prenotazioni `Ho il tavolo 8 nervoso` resta sala/front of house; in HACCP una richiesta cliente non deve diventare HACCP salvo segnali espliciti.
- Nessuna UI, DB/schema, migration, provider, cache o scrittura dati.
- Nota operativa: controlli non eseguiti da Codex; restano da eseguire dall'utente con i comandi finali.

## Nota Operativa 2026-05-22 - Nora Sidebar Navigation Gap
- Step chiuso localmente: `N.nora.sidebar-navigation-gap.1`.
- Prima verifica: i canonici autorizzavano gia Nora ad aprire schermate come azione sicura; il codice aveva gia `navigateTo`, parser sezioni e mappa widget/sidebar, ma non tutti i target della sidebar erano coperti lato server.
- Comportamento nuovo: Nora apre in modo deterministico le aree admin principali quando il ristoratore chiede `apri`, `portami`, `vai` o `mostrami`.
- Target allineati: Menu, Archivio piatti, Riordini, Clienti, Staff Hub, Turni, Audio AI, HACCP, Manuale, Impostazioni, Aree, Director, Centro di Controllo, Analytics e AI Analytics.
- Gap verificato: `Marketing` e presente in sidebar/config, ma manca `app/admin/marketing`; resta da aprire come step pagina reale prima di renderlo target Nora.
- La navigazione resta azione sicura: non salva, non invia, non pubblica e non modifica dati.
- Nessuna UI, DB/schema, provider, migration, package o azione sensibile.
- Nota operativa: controlli non eseguiti da Codex; restano da eseguire dall'utente con i comandi finali.

## Nota Operativa 2026-05-22 - Guided Ops Sala, Prenotazioni E Check-in
- Step chiusi localmente: `N.guided-ops.tables-room-readiness.1` e `N.guided-ops.reservations-checkin.1`.
- Prima verifica: esistevano gia pagine vive per Gestione tavoli, Prenotazioni oggi e Check-in & Reception; esisteva gia anche la navigazione Nora verso tavoli/prenotazioni/check-in.
- Comportamento UI nuovo:
- Gestione tavoli mostra una guida breve con prossimo passo, prenotazioni senza tavolo, tavoli occupati, prenotati/in arrivo e indisponibili;
- Prenotazioni oggi mostra prossimo passo, riepilogo operativo e pulsanti rapidi verso check-in e assegnazione tavoli;
- Check-in mostra il controllo utile per arrivo cliente, QR, tavolo e note.
- Comportamento Nora nuovo:
- quando il task prenotazioni riguarda `oggi`, Nora porta alla vista operativa `/admin/prenotazioni` invece della gestione generica;
- check-in e clienti sono riconosciuti come superfici valide del dominio prenotazioni anche nella continuita task.
- Vincoli:
- nessuna nuova API, DB/schema, migration, invio cliente, modifica automatica prenotazione o automazione tavolo fuori dai controlli gia presenti;
- le azioni sensibili restano sui flussi pagina esistenti.
- Nota operativa: controlli non eseguiti da Codex; restano da eseguire dall'utente con i comandi finali.

## Nota Operativa 2026-05-22 - Nora Front Office Autonomy Engine
- Step chiuso localmente: `N.nora.frontoffice.autonomy-engine.1`.
- Cambio di rotta: Nora non si limita piu ad aprire pagine o spiegare la guida quando il ristoratore chiede di preparare sala, tavoli, arrivi o check-in.
- Nuovo helper runtime:
- `app/api/assistant_v7/assistant_frontoffice_autonomy.ts`
- Integrazione:
- `app/api/assistant_v7/4_operations.ts`
- Comportamento nuovo:
- Nora legge dati tenant reali di oggi da prenotazioni e `table_occupancy`;
- costruisce un quadro operativo con prenotazioni, check-in, tavoli liberi/occupati e note da passare alla sala;
- prepara una proposta di assegnazione tavoli per prenotazioni senza tavolo, rispettando capienza e area quando possibile;
- espone una scelta rapida `Applica proposta`;
- su conferma esplicita aggiorna davvero `reservations.table_number` e il tavolo con `status=reserved`, `current_reservation_id` e `guests_count`;
- se nel frattempo la prenotazione o il tavolo sono cambiati, non forza la riga e manda al controllo in mappa tavoli.
- Confine autonomia:
- questa e un'azione interna di sala, non visibile al cliente;
- non invia messaggi, non modifica clienti, non cancella prenotazioni, non pubblica dati e non crea schema;
- la conferma serve solo per applicare la proposta, non per leggere e preparare.
- Nota operativa: controlli non eseguiti da Codex; restano da eseguire dall'utente con i comandi finali.

## Nota Operativa 2026-05-25 - Nora User Correction & Style Preference Capture V1
- Step chiuso localmente: `N.memory.C1`.
- Obiettivo: far intercettare a Nora correzioni e preferenze espresse dal titolare, prima di espandere ancora la command suite operativa.
- Nuovo helper vivo:
- `app/api/assistant_v7/assistant_nora_correction_capture.ts`
- File aggiornati:
- `app/api/assistant_v7/assistant_persistent_operational_memory_write.ts`
- `app/api/assistant_v7/assistant_memory_context.ts`
- `app/api/assistant_v7/assistant_nora_memory_identity.ts`
- `app/api/assistant_v7/assistant_nora_memory_governance.ts`
- `app/api/assistant_v7/3_groq_and_rag.ts`
- `app/api/assistant_v7/route.ts`
- Comportamento nuovo:
- Nora riconosce messaggi come `non usare termini tecnici`, `da noi si fa cosi`, `per le feste prima chiedi questi dati`, `quando rispondi ai clienti sii piu empatica` e `questa cosa salvala come regola`;
- classifica la traccia in tono, stile, preferenza locale, procedura, frase vietata, standard risposta cliente, regola eventi, standard servizio, nota di sessione o rumore;
- decide `session_only`, `suggested`, `persistent_candidate` o `discard_noise`;
- salva solo candidati persistenti chiari e permessi in `ops_memory_items`, con `restaurant_id`, `dedup_key`, `visibility=ops`, `scope=restaurant`, confidence, importance ed `evidence.status=approved`;
- verifica sempre il salvataggio rileggendo `ops_memory_items` per `restaurant_id + dedup_key` prima di consentire una frase di conferma al ristoratore;
- recupera queste memorie in blocchi separati e piccoli: `NORA_STYLE_MEMORY`, `NORA_LOCAL_PREFERENCES`, `NORA_RECENT_CORRECTIONS`.
- Dopo test runtime, la cattura e stata agganciata anche a livello route per coprire risposte operative che escono prima del ramo Groq.
- `ops_memory_jobs.source_ref` riceve un UUID stabile derivato dalla dedup key; la dedup completa resta su `ops_memory_items.dedup_key`.
- Guardrail:
- nessuna tabella `nora_memory_log`;
- nessuna memoria cross-tenant;
- nessuna autoalimentazione da risposte generate da Nora: la cattura usa solo il messaggio utente;
- preferenze ambigue restano di sessione o suggerite, non diventano regole definitive;
- norme, privacy, HACCP legale, CCNL, fiscalita, allergeni, prezzi e food cost restano fuori dalle regole libere;
- se il DB rifiuta i nuovi kind o il salvataggio fallisce, Nora non deve dire che lo ricordera.
- Migration aggiunta:
- `supabase/migrations/20260525120000_ops_memory_nora_correction_kinds.sql`
- Estende `ops_memory_items_kind_check` ai kind Nora C1 e mantiene la scrittura runtime lato server/service_role, tenant-safe e deduplicata.
- Test runtime locale su tenant test: tre correzioni (`non usare termini tecnici`, regola feste, `non aprire con certo`) hanno prodotto `saved=true`, `verified=true`, `verification=verified_by_dedup_key`.
- Controlli: non eseguiti da Codex. Dare all'utente i comandi e proseguire solo dopo `verde`.

## Nota Operativa 2026-05-25 - Nora Operations Command Suite V1
- Step chiuso localmente: `N.nora.operations.command-suite.1`.
- Obiettivo: consolidare i comandi sala/servizio gia vivi in una command suite piu leggibile, senza creare backend parallelo.
- Nuovo helper:
- `app/api/assistant_v7/assistant_nora_operations_command_suite.ts`
- File aggiornati:
- `app/api/assistant_v7/assistant_frontoffice_autonomy.ts`
- `app/api/assistant_v7/assistant_service_briefing_command_center.ts`
- `app/api/assistant_v7/assistant_service_order_prepare_actions.ts`
- Comportamento nuovo:
- Nora restituisce gli esiti operativi distinguendo `Fatto davvero`, `Preparato`, `Da confermare`, `Non posso farlo adesso`, `Criticita` e `Prossima mossa`;
- il briefing servizio legge anche gli ordini di servizio aperti del giorno in `ops_service_orders`, filtrati per `restaurant_id` e `service_date`;
- quando esistono ordini aperti, Nora li considera nel quadro del servizio invece di preparare consegne come se il giorno fosse vuoto;
- le proposte tavoli restano preparate finche il ristoratore non conferma `applica proposta`;
- gli ordini di servizio restano bozze preparate finche il ristoratore non conferma il salvataggio;
- dopo salvataggio reale, Nora dichiara `Fatto davvero` solo per l'ordine effettivamente scritto e apre la scheda.
- Guardrail:
- nessuna azione cliente/pubblica;
- nessun invio esterno;
- nessun cambio prezzo, allergeni o disponibilita cliente;
- nessuna migration o nuovo schema;
- tenant-safety tramite `restaurant_id` obbligatorio su letture e scritture esistenti;
- se manca locale attivo o salvataggio reale, Nora non dichiara l'azione fatta.
- Controlli: non eseguiti da Codex. Dare all'utente i comandi e proseguire solo dopo `verde`.

## Nota Operativa 2026-05-25 - Nora Goals, Triggers & Background Work Foundation
- Step chiuso localmente: `N.nora.agentic-goals.1`.
- Obiettivo: dare a Nora una prima base reale per lavorare in background con obiettivi visibili, senza creare una tabella parallela e senza azioni nascoste.
- Base riusata:
- `ops_scheduled_actions`;
- route protetta `/api/jobs/scheduled-actions/run`;
- `ops_memory_items`;
- `ops_director_notifications`.
- Nuovo helper:
- `app/api/assistant_v7/assistant_nora_agentic_goals.ts`
- File aggiornati:
- `app/api/assistant_v7/4_operations.ts`
- `lib/ops-scheduled-actions.server.ts`
- `docs/ops-scheduled-actions-v1.md`
- Comportamento nuovo:
- Nora riconosce richieste come `ogni giorno alle 16 controlla il servizio serale`, `ogni mattina controlla tavoli critici`, `ogni lunedi fammi il punto sui riordini`;
- prepara un controllo programmato con obiettivo, area, tipo controllo, ricorrenza, orario, autonomia e visibilita;
- salva solo dopo conferma del ristoratore;
- usa `action_type=nora.goal.check.v1` dentro `ops_scheduled_actions`;
- alla scadenza il job crea memoria operativa `nora_operational_reminder` e notifica interna Director/Nora;
- i goal ricorrenti si riprogrammano con idempotenza e limite massimo;
- Nora puo leggere lo stato dei controlli automatici programmati.
- Guardrail:
- `restaurant_id` obbligatorio;
- nessun goal nascosto: il goal e riga visibile in `ops_scheduled_actions`;
- niente invii esterni;
- niente azioni cliente/pubbliche;
- niente prezzi, allergeni, disponibilita cliente, pubblicazioni, cancellazioni o azioni irreversibili senza conferma;
- se il salvataggio fallisce, Nora non dice che il controllo e programmato;
- se il job fallisce, resta `failed` e non viene dichiarato completato.
- Nessuna migration o package aggiunti.
- Controlli: non eseguiti da Codex. Dare all'utente i comandi e proseguire solo dopo `verde`.

## Nota Operativa 2026-05-25 - Nora Service Readiness Goal V1
- Step chiuso localmente: `N.nora.agentic-goals.service-readiness.1`.
- Obiettivo: rendere il primo goal agentico non generico ma verticale sul servizio.
- File aggiornato:
- `lib/ops-scheduled-actions.server.ts`
- `docs/ops-scheduled-actions-v1.md`
- Comportamento nuovo:
- quando un goal `nora.goal.check.v1` ha `triggerKind=service_readiness_check`, il worker legge dati reali del servizio;
- legge prenotazioni del giorno, coperti, check-in, tavoli occupati/fuori uso e ordini di servizio aperti;
- produce una memoria `nora_operational_reminder` con criticita e prossima mossa;
- produce una notifica interna Director/Nora con lo stesso report;
- se il goal e ricorrente, continua a riprogrammare la prossima esecuzione con idempotenza.
- Guardrail:
- nessun invio esterno;
- nessuna assegnazione tavoli automatica;
- nessuna creazione ordine di servizio automatica;
- nessuna promessa di notifica esterna;
- se le letture falliscono, il report dice che il controllo va recuperato e il job resta tracciato.
- Nessuna migration o package aggiunti.
- Controlli: non eseguiti da Codex. Dare all'utente i comandi e proseguire solo dopo `verde`.

## Nota Operativa 2026-05-25 - Nora Event Quote Follow-up Goal V1
- Step chiuso localmente: `N.nora.agentic-goals.event-followup.1`.
- Obiettivo: aggiungere un secondo goal verticale sugli eventi/preventivi, cosi la parte agentica non resta limitata al servizio.
- File aggiornati:
- `app/api/assistant_v7/assistant_nora_agentic_goals.ts`
- `lib/ops-scheduled-actions.server.ts`
- `docs/ops-scheduled-actions-v1.md`
- Comportamento nuovo:
- Nora riconosce anche obiettivi condizionali tipo `se un preventivo festa resta fermo piu di 24 ore`;
- se non c'e orario esplicito ma c'e una soglia/condizione, prepara un controllo giornaliero alle 09:00;
- quando un goal `nora.goal.check.v1` ha `triggerKind=event_followup_check`, il worker legge `event_inquiries`;
- segnala richieste aperte, richieste ferme da almeno 24 ore, richieste nuove e preventivi da seguire;
- produce memoria e notifica interna con prime richieste da riguardare e prossima mossa.
- Guardrail:
- nessun invio WhatsApp/email automatico;
- nessun cambio status richiesta evento;
- nessuna creazione preventivo automatica;
- nessuna promessa cliente;
- tenant-safety su `restaurant_id`.
- Nessuna migration o package aggiunti.
- Controlli: non eseguiti da Codex. Dare all'utente i comandi e proseguire solo dopo `verde`.

## Nota Operativa 2026-07-02 - Nora Knowledge Page V1
- Step chiuso localmente: `N.nora.knowledge-page.v1`.
- Obiettivo: dare al ristoratore una pagina chiara per vedere cosa Nora puo gia usare come conoscenza del locale, senza confonderla con un writer di memoria.
- File creati:
- `app/api/admin/knowledge/route.ts`
- `app/admin/knowledge/page.tsx`
- File aggiornato:
- `components/AdminSidebar.tsx`
- Fonti lette:
- `ops_memory_items` per memorie operative Nora filtrate sul tenant;
- `ai_docs` per Manuale interno attivo filtrato sul tenant.
- Comportamento nuovo:
- `/admin/knowledge` mostra memorie Nora e Manuale interno in una vista unica, filtrabile per testo, area e tipo;
- la sidebar admin espone la voce `Conoscenza` accanto al Manuale;
- `/api/admin/knowledge` risolve il locale attivo server-side tramite membership e ruolo, poi legge solo dati con `restaurant_id` del locale;
- la pagina espone conteggi, fonte, categoria, data aggiornamento, fiducia/peso quando presenti e note di guardrail;
- la pagina e solo lettura: non modifica memorie, documenti, standard, costituzione, dati cliente o dati operativi.
- Guardrail:
- nessun `restaurant_id` client-side;
- fail-closed se manca accesso, Supabase admin o lettura DB;
- nessuna migration e nessun package;
- Nora non deve dire che una nuova regola e salvata solo perche compare o non compare nella Knowledge Page;
- writer, cancellazioni, regole sensibili, norme, prezzi, allergeni e autonomia restano in superfici governate e confermate.
- Nota tecnica: V1 non legge ancora tabelle costituzione/standard governati non presenti nei tipi generati; l'aggancio va fatto solo dopo allineamento schema/types.
- Controlli eseguiti da Codex: lint mirato, `npm run typecheck`, `git diff --check`, `npm run build`.

## Nota Operativa 2026-07-02 - Nora Memory Reactivity Cache V1
- Step chiuso localmente: `N.nora.memory-reactivity-cache.v1`.
- Obiettivo: rendere Nora piu veloce e continua nei turni ravvicinati senza cambiare schema, provider o regole di autonomia.
- File aggiornati:
- `app/api/assistant_v7/assistant_memory_context.ts`
- `app/api/assistant_v7/route.ts`
- Comportamento nuovo:
- il reader memoria di Nora usa una cache in-process breve, tenant-safe e bounded per `restaurant_id + service_date`;
- la cache dura 15 secondi, conserva al massimo 80 chiavi e restituisce copie difensive degli item;
- vengono cacheate solo letture memoria completate dopo il merge di memorie Nora, turni recenti, preferenze e carryover operativo;
- errori Supabase, mancanza tenant o mancanza service date continuano a fallire spenti e non vengono trasformati in memoria cacheata;
- richieste consecutive della stessa sessione o PWA evitano riletture ripetute dello stesso contesto memoria e Nora resta piu reattiva quando il ristoratore scrive `ok`, `continua`, corregge o chiede una versione diversa;
- la route assistant riconosce `Conoscenza`, `Conoscenza del locale`, `memoria` e `memoria Nora` come target sicuri verso `/admin/knowledge`;
- `/admin/knowledge` viene riconosciuta come modulo `knowledge`, cosi il contesto pagina non ricade su generico admin.
- Guardrail:
- nessun `restaurant_id` client-side;
- nessuna nuova memoria inventata;
- nessuna action sensibile, invio, salvataggio operativo o conferma cliente;
- TTL corto per non nascondere a lungo nuove correzioni o memorie appena salvate;
- la cache accelera la lettura del contesto, non cambia la gerarchia: messaggio corrente e dati reali restano prioritari.
- Riferimento di prodotto: lo step segue la direzione delle piattaforme AI attuali su cache di contesto stabile e riduzione del lavoro ripetuto, applicata localmente senza introdurre dipendenze o lock-in.

## Nota Operativa 2026-07-02 - Nora Provider Timeout Failover V1
- Step chiuso localmente: `N.nora.provider-timeout-failover.v1`.
- Obiettivo: allineare Nora alla postura AI attuale su reattivita e resilienza: un provider lento non deve far sembrare Nora bloccata.
- File aggiornato:
- `app/api/assistant_v7/assistant_chat_provider_router.ts`
- Comportamento nuovo:
- ogni chiamata chat provider usa un timeout esplicito tramite `AbortController`;
- timeout default: 14 secondi per provider;
- il timeout e configurabile con `NORA_CHAT_PROVIDER_TIMEOUT_MS` e viene clampato tra 3 e 45 secondi;
- se un provider configurato va in timeout o fallisce, il router registra errore, latenza e timeout negli attempts e prova il provider successivo nell'ordine configurato;
- il failover resta nel router provider, senza cambiare orchestratore, prompt, memoria, tool o UI;
- se nessun provider risponde, Nora continua a usare il fallback gia esistente del runtime invece di dichiarare azioni non fatte.
- Guardrail:
- nessun provider nuovo;
- nessun cambio modello forzato;
- nessuna action sensibile;
- nessun dato tenant nel client;
- nessun salvataggio operativo;
- il timeout migliora reattivita e diagnostica, ma non cambia la gerarchia: dati reali, memoria tenant, strumenti reali e conferme restano prioritari.
- Riferimento di prodotto: le linee moderne su AI operativa privilegiano latenza controllata, streaming/failover, cache del contesto stabile e tool reali; questo step chiude la parte failover senza introdurre dipendenze nuove.

## Nora Provider Attempts Preservation V1 - 2026-07-02
- Step chiuso localmente: `N.nora.provider-attempts-preservation.v1`.
- Chiusura: il router chat conserva gli attempt anche quando tutti i provider falliscono, tramite `NoraChatProviderError`; `3_groq_and_rag.ts` recupera gli attempt nel catch e li lascia nel meta tecnico del fallback.
- Vincoli: nessun provider nuovo, nessun modello forzato, nessuna UI, nessun DB/schema, nessun dato tenant client-side, nessuna action sensibile e nessun salvataggio operativo.
- Regola: la failure provider resta fail-closed e non autorizza Nora a dichiarare azioni fatte; gli attempt sono audit tecnico, non linguaggio esposto al ristoratore.

## Nora No-Show Continuity Break V1 - 2026-07-02
- Step chiuso localmente: `N.nora.no-show-continuity-break.v1`.
- Bug verificato: con un tema vivo evento/preventivo, una frase come `segna no show Rossi` veniva trattata come correzione breve perche conteneva `no`, rischiando di restare agganciata al preventivo invece di aprire un nuovo intento operativo prenotazioni/sala.
- Chiusura: `assistant_conversation_continuity.ts` riconosce i comandi no-show (`segna/marca/metti/chiudi/registra no show`) come nuovo intento operativo e non come correzione di continuita.
- Regression: `assistant_conversation_continuity_probe.ts` passa a `N.continuity.rehearsal.3` e aggiunge `no_show_command_breaks_topic`.
- Vincoli: nessuna UI, DB/schema, provider, writer, invio, salvataggio operativo o action sensibile nuova; il bugfix decide solo se continuare il tema o lasciare passare il comando corrente.

## Nora Navigation Continuity Break V1 - 2026-07-02
- Step chiuso localmente: `N.nora.navigation-continuity-break.v1`.
- Bug verificato: con un tema vivo evento/preventivo, `apri clienti` poteva essere letto come trasformazione `versione cliente` e restare agganciato alla risposta precedente invece di aprire la rubrica.
- Chiusura: il detector di continuita riconosce la navigazione verso moduli reali come nuovo intento esplicito anche quando il nome del modulo contiene parole usate nei trasformatori conversazionali.
- Target coperti: Giornata, Oggi, Prenotazioni, Tavoli, Sala live, Clienti/Rubrica, Eventi/Preventivi, Staff/Turni, Riordini, Menu, HACCP, Servizio, Richiami/Telefonate, Conoscenza/Memoria, Manuale, Impostazioni, Director, Analytics e Ordini.
- Regression: `assistant_conversation_continuity_probe.ts` passa a `N.continuity.rehearsal.4` e aggiunge navigazione Clienti e Conoscenza dopo recent turn evento/preventivo.
- Vincoli: nessuna UI, DB/schema, provider, writer, invio, salvataggio operativo o action sensibile nuova; il bugfix decide solo se continuare il tema o lasciare passare la navigazione corrente.

## Nora Final Presence Gate V1 - 2026-07-02
- Step chiuso localmente: `N.nora.final-presence-gate.v1`.
- Obiettivo: rendere la risposta finale di Nora meno da chatbot e piu operativa, senza affidarsi solo al prompt.
- File creati:
- `app/api/assistant_v7/assistant_nora_final_presence_gate.ts`
- `app/api/assistant_v7/assistant_nora_final_presence_gate_rehearsal.ts`
- File aggiornato:
- `app/api/assistant_v7/1_core.ts`
- Comportamento nuovo:
- dopo voice guard e truth gate, `buildReply` applica un gate finale di presenza umana;
- il gate rimuove aperture e chiusure generiche come `Certo`, `Se vuoi posso...`, `Fammi sapere se vuoi...` e `Dimmi pure...` quando la risposta contiene gia contenuto operativo utile;
- il gate ammorbidisce alcune formule meccaniche come `non sono in grado` e `non ho accesso`, senza cambiare la verita operativa;
- il gate non aggiunge fatti, non inventa memoria, non dichiara azioni fatte, non salva, non invia e non conferma;
- le cautele del truth gate, HACCP, allergeni, privacy, CCNL, errori e contenuti critici restano protetti.
- Regression viva: `N.final.presence_gate.rehearsal.1`.
- Vincoli: nessuna UI, DB/schema, provider, tool, writer, invio, salvataggio operativo, action sensibile o dato tenant client-side.

## Nora Situational Stance V1 - 2026-07-02
- Step chiuso localmente: `N.nora.situational-stance.v1`.
- Obiettivo: trasformare i pezzi gia presenti di Nora in un pilastro piu verificabile: prima di scrivere, Nora sceglie la postura del turno corrente.
- Fonti/prodotto considerate: pratiche moderne per agenti AI operativi basate su tool reali, guardrail, memoria separata, tracing/meta ed eval/rehearsal continue; applicate senza introdurre provider o dipendenze nuove.
- File creati:
- `app/api/assistant_v7/assistant_nora_situational_stance.ts`
- `app/api/assistant_v7/assistant_nora_situational_stance_rehearsal.ts`
- File aggiornato:
- `app/api/assistant_v7/assistant_right_hemisphere_runtime.ts`
- Comportamento nuovo:
- Nora classifica la postura corrente in `service_rescue`, `owner_critique_repair`, `director_analysis`, `tool_first`, `learning_update` o `steady_operator`;
- la postura viene inserita nei prompt RAG finali, nei meta e nei log tecnici;
- una critica del titolare non viene trattata come rumore: Nora deve rispondere con diagnosi concreta e correzione operativa, non con difesa o frase generica;
- un turno urgente viene trattato come soccorso operativo: priorita, rischio, azione minima e controllo dopo;
- una richiesta di analisi viene trattata da Director: fatto noto, ipotesi, rischio e verifica;
- una richiesta di azione usa solo tool/navigazioni reali o guida nella shell senza fingere salvataggi;
- una preferenza locale viene distinta da regola stabile e non viene dichiarata salvata senza writer confermato.
- Regression viva: `N.situational_stance.rehearsal.1`.
- Vincoli: nessuna UI, DB/schema, provider, writer, invio, salvataggio operativo, action sensibile o dato tenant client-side.

## Nora Collaborative Voice Stance Binding V1 - 2026-07-02
- Step chiuso localmente: `N.nora.collaborative-voice-stance-binding.v1`.
- Obiettivo: trasformare `N.nora.situational-stance.v1` in pilastro effettivo della voce finale, non solo in contesto di prompt.
- File aggiornati:
- `app/api/assistant_v7/assistant_nora_collaborative_voice.ts`
- `app/api/assistant_v7/assistant_nora_collaborative_voice_rehearsal.ts`
- `app/api/assistant_v7/assistant_right_hemisphere_runtime.ts`
- Comportamento nuovo:
- `buildNoraCollaborativeVoice` riceve `situationalStance` dal runtime;
- `owner_critique_repair` guida la voce su `repair_and_reframe`;
- `service_rescue` guida la voce su `steady_pressure_support`;
- `tool_first` guida la voce su `tool_grounded_action`;
- `learning_update` guida la voce su `learning_alignment`;
- `director_analysis` guida la voce su `co_director_decision`;
- la rehearsal collaborativa copre ora 8 casi, inclusi critica titolare, azione reale e apprendimento locale.
- Guardrail:
- regulated/source mode vincono ancora su stance quando ci sono temi sensibili o fonti governate;
- nessuna azione, memoria, salvataggio, invio o conferma viene dichiarata senza prova di sistema;
- nessun provider, DB/schema, UI, writer o action sensibile nuovo.
- Regression viva: `N.collaborative.voice.rehearsal.1` con stance binding.

## Nora Rehearsal Suite Core V1 - 2026-07-02
- Step chiuso localmente: `N.nora.rehearsal-suite-core.v1`.
- Obiettivo: trasformare i pilastri di Nora in una barriera unica, ripetibile e leggibile prima di proseguire con nuove capacita.
- File creati:
- `app/api/assistant_v7/assistant_nora_rehearsal_suite.ts`
- File aggiornati:
- `package.json`
- `app/api/assistant_v7/assistant_nora_human_response_rehearsal.ts`
- `app/api/assistant_v7/assistant_nora_situational_stance.ts`
- Comportamento nuovo:
- nuovo comando `npm run nora:rehearsal`;
- la suite verifica insieme continuita conversazionale, postura situazionale, voce collaborativa, qualita risposta, risposta umana e gate finale di presenza;
- la prima esecuzione ha trovato un difetto reale nel pilastro `human_response`: il caso CCNL/costo lavoro non parlava abbastanza da ristoratore e il planning staff non apriva in modo abbastanza umano;
- il controllo ha poi evidenziato che `owner_critique_repair` non riconosceva bene frasi naturali come `Nora non capisce`, `non ha risolto` e `si perde`;
- il classificatore di postura ora riconosce anche queste varianti come critica del titolare e passa a riparazione operativa.
- Risultato locale: `npm run nora:rehearsal` verde con 47 controlli, 6 pilastri passati e 0 warning.
- Vincoli: nessuna UI, DB/schema, provider, writer, invio, salvataggio operativo, action sensibile o dato tenant client-side.

## Nora Rehearsal Suite Expanded V1 - 2026-07-03
- Step chiuso localmente: `N.nora.rehearsal-suite-expanded.v1`.
- Obiettivo: trasformare la suite Nora da barriera base a controllo strutturale dei pilastri AI proprietari.
- File aggiornati:
- `app/api/assistant_v7/assistant_nora_rehearsal_suite.ts`
- `app/api/assistant_v7/assistant_nora_restaurant_apprenticeship.ts`
- `app/api/assistant_v7/assistant_nora_data_first_source_contract.ts`
- `app/api/assistant_v7/assistant_nora_human_response_moves.ts`
- `app/api/assistant_v7/assistant_restaurant_regulated_topics.ts`
- rehearsal di memoria, fonti, decisioni titolare, web source, temi regolati e tenant constitution.
- Comportamento nuovo:
- `npm run nora:rehearsal` copre ora 25 pilastri e 150 controlli;
- entrano nella suite memoria governance/claim/identity/recall/decay, follow-through umano, esperienza operativa, apprendistato ristorante, reasoning compass, decisioni titolare, ricerca, gerarchia fonti, disclosure, web source, risposta regolata e conflitti con standard tenant;
- la suite ha intercettato e chiuso gap reali su staff-planning data-first, HACCP, marketing/privacy senza consenso verificato, gerarchia fonti web, claim di memoria e protezione degli standard approvati;
- l'apprendistato ristorante blocca piu esplicitamente dati inventati su prenotazioni, coperti, comande, turni, staff, temperature, lotti, schede e procedure;
- Nora riconosce meglio frasi operative naturali come `mi manca uno in sala, come sposto il planning per domani?` come planning staff data-first.
- Risultato locale: `npm run nora:rehearsal` verde con 150 controlli, 25 pilastri passati e 0 warning.
- Vincoli: nessuna UI, DB/schema, provider, writer, invio, salvataggio operativo, action sensibile o dato tenant client-side.

## Nora Mobile Intent Domain Guard V1 - 2026-07-03
- Step chiuso localmente: `N.mobile.nora.intent-domain-guard.v1`.
- Obiettivo: correggere il comportamento visto su Nora Mobile quando il ristoratore scrive una richiesta libera tipo `mi aggiungi William presente oggi` o `mi segni presente oggi William, dalle 17 alle 02`.
- File creati:
- `app/api/assistant_v7/assistant_nora_mobile_intent_domain_guard_rehearsal.ts`
- File aggiornati:
- `app/api/assistant_v7/assistant_operational_router.ts`
- `app/api/assistant_v7/3_groq_and_rag.ts`
- `app/api/assistant_v7/assistant_nora_rehearsal_suite.ts`
- `app/admin/mobile/nora/page.tsx`
- Comportamento nuovo:
- Nora Mobile non tenta piu creazione automatica prenotazioni sui messaggi liberi: `autoCreateReservations` default diventa `false` nella shell mobile;
- il fallback prenotazione mobile non risponde piu con placeholder tipo `partiamo subito sulla richiesta`;
- una richiesta libera di nuova prenotazione da telefono diventa intake guidato solo quando contiene segnali chiari di prenotazione, cliente, tavolo, coperti o contatto; prende nome/data se li capisce, dichiara che non salva al buio e fa una sola domanda utile;
- da mobile l'action per nuova prenotazione incompleta non apre il form desktop denso `/admin/reservations/manage`;
- protegge casi naturali come `mi aggiungi william presente oggi` o `mi segni presente oggi william, dalle 17 alle 02`: se il linguaggio e presenza staff, Nora non li trasforma in prenotazioni cliente.
- Regression viva: `N.mobile.intent_domain_guard.rehearsal.2`, agganciata a `npm run nora:rehearsal`.
- Risultato locale: suite Nora verde con 157 controlli, 26 pilastri passati e 0 warning.
- Vincoli: nessuna API nuova, DB/schema, provider, writer, salvataggio prenotazione, cliente creato, invio messaggio o dato tenant client-side nuovo.

## Nora Architecture Consolidation V1 - 2026-07-05

- Stato: chiuso localmente, da controllare.
- Step chiuso localmente: `N.nora.architecture-consolidation.v1`.
- Nuovo canonico compatto: `docs/nora-operating-contract.md`.
- Nuovo audit di semplificazione: `docs/nora-runtime-consolidation-audit.md`.
- `docs/nora-brain-ai-continuity.md` e `docs/nora-prompt-unico-continuazione.md` restano archivi storici/di ripresa, non sorgenti primarie del comportamento runtime.
- La gerarchia stabile diventa: comando operativo corrente > azione sensibile > correzione dichiarata > continuazione breve > flow attivo coerente > contesto pagina > memoria recente > formulazione LLM.
- Il runtime Nora include un contratto compatto di precedenza intento per evitare che pagina, memoria o flow precedente vincano su un nuovo comando chiaro.
- La rehearsal suite va usata come regressione del contratto, non come motivo per aggiungere eccezioni infinite.
- Prossimo passo consigliato: diagnosticare 5-10 conversazioni reali fallite e segnare il livello di rottura prima di aggiungere nuove regole.

## Nora Memory Model Consolidation V1 - 2026-07-05

- Stato: chiuso localmente, da controllare.
- Step chiuso localmente: `N.nora.memory-model-consolidation.v1`.
- File creati:
  - `app/api/assistant_v7/assistant_nora_memory_model.ts`
  - `app/api/assistant_v7/assistant_nora_memory_model_rehearsal.ts`
- File aggiornati:
  - `app/api/assistant_v7/3_groq_and_rag.ts`
  - `app/api/assistant_v7/assistant_nora_rehearsal_suite.ts`
  - `docs/nora-operating-contract.md`
  - `docs/nora-runtime-consolidation-audit.md`
  - `docs/cosa-fa-il-sistema.md`
- Risultato: i moduli memoria esistenti vengono ricondotti a un modello unico a tre livelli: `turn_context`, `governed_candidate`, `verified_restaurant_memory`.
- Il runtime inserisce `NORA_MEMORY_MODEL_V1` prima dei sotto-controlli identity/governance/recall/decay/claim/use/quality/growth, cosi il modello riceve una gerarchia e non una sequenza di autorita concorrenti.
- La suite Nora include `N.memory.model.rehearsal.1`, che controlla contesto di turno, candidato non ancora verificato, memoria salvata richiamabile e riferimento regolato da verificare.
- Meta/audit nuovi: `noraMemoryModel*` e `nora_memory_model_*` per diagnosi runtime.
- Vincoli: nessuna tabella, migration, writer, provider, salvataggio, invio, nuova autonomia o dato tenant client-side. `restaurant_id` resta server-side nei writer gia esistenti.

## Nora Trace Evaluation Consolidation V1 - 2026-07-05

- Stato: chiuso localmente, da controllare.
- Step chiuso localmente: `N.nora.trace-evaluation-consolidation.v1`.
- File creati:
  - `app/api/assistant_v7/assistant_nora_trace_evaluation.ts`
  - `app/api/assistant_v7/assistant_nora_trace_evaluation_rehearsal.ts`
- File aggiornati:
  - `app/api/assistant_v7/3_groq_and_rag.ts`
  - `app/api/assistant_v7/assistant_nora_rehearsal_suite.ts`
  - `docs/nora-operating-contract.md`
  - `docs/nora-runtime-consolidation-audit.md`
  - `docs/cosa-fa-il-sistema.md`
- Risultato: identity, governance, recall e decay restano calcolati, ma il prompt modello riceve una sola valutazione consolidata `NORA_TRACE_EVALUATION_V1` piu una rehearsal consolidata, non otto blocchi separati.
- La suite Nora include `N.trace.evaluation.rehearsal.1`; i vecchi rehearsal restano nella suite per copertura finche il merge completo non rimuove i helper originali.
- Meta/audit nuovi: `noraTraceEvaluation*` e `nora_trace_evaluation_*`.
- Vincoli: nessuna tabella, migration, writer, provider, salvataggio, invio, nuova autonomia o dato tenant client-side.

## Aggiornamento 2026-07-05 - Nora / Conversation State Consolidato

- Stato: chiuso localmente, da controllare.
- Step chiuso localmente: `N.nora.conversation-state-consolidation.v1`.

Risultato:

- Aggiunto `assistant_nora_conversation_state.ts` come stato di lavoro breve unico di Nora.
- Lo stato consolida obiettivo vivo, dominio vivo, postura operativa, dati mancanti e ultimo snapshot breve.
- Il prompt modello riceve `NORA_CONVERSATION_STATE_V1` al posto dei blocchi separati `NORA_DOMAIN_WORKING_MEMORY_V1` e `NORA_INTENTION_MEMORY_V1`.
- Domain Working Memory e Intention Memory restano calcolati dietro per compatibilita, follow-up rubrica, audit e migrazione prudente.
- Aggiunta rehearsal `conversation_state` alla suite Nora.
- Nessun writer, schema, provider, tool esterno, salvataggio operativo o action sensibile modificato.

Regola:

- Lo stato conversazionale e un tavolo di lavoro, non memoria stabile e non fonte di verita. Se il ristoratore chiede un nuovo comando chiaro, per esempio staff/presenza mentre prima si parlava di prenotazioni, il nuovo comando vince.

## Aggiornamento 2026-07-05 - Nora / Turn Intent Resolver

- Stato: chiuso localmente, da controllare.
- Step chiuso localmente: `N.nora.turn-intent-resolver.v1`.

Risultato:

- Aggiunto `assistant_nora_turn_intent_resolver.ts` come gerarchia unica del turno.
- Il resolver decide prima di memoria, pagina e modello se il messaggio e comando operativo, navigazione, correzione, dominio forte, continuazione o tema non chiaro.
- Casi protetti: `segna no show Rossi` resta comando operativo; `apri clienti` resta navigazione; `mi segni presente oggi William` resta staff/presenza; `versione cliente` resta trasformazione solo quando c'e un tema vivo.
- Il prompt modello riceve `NORA_TURN_INTENT_RESOLVER_V1` e non riceve piu `NORA_INTENT_PRIORITY_LANE_V1`.
- Confine scritto: `request_arbitrator` resta supporto right-hemisphere/Reasoning Core a valle; non ha promptBlock proprio di precedenza e non deve ribaltare il Turn Intent Resolver.
- `assistant_nora_domain_working_memory.ts` e `assistant_nora_intention_memory.ts` non costruiscono piu promptBlock non consumati; restano fonti dati interne per Conversation State e follow-up specifici.
- Aggiunta rehearsal `turn_intent_resolver` alla suite Nora.
- Nessun writer, schema, provider, tool esterno, salvataggio operativo o action sensibile modificato.

Regola:

- Nora deve classificare prima il tipo di turno e solo dopo usare continuita, memoria o pagina. Il vecchio tema non puo vincere su un comando corrente chiaro.

## Aggiornamento 2026-07-05 - Nora / Memory Runtime Boundary Audit

- Stato: chiuso localmente, da controllare.
- Step chiuso localmente: `N.nora.memory-runtime-boundary-audit.v1`.

Risultato:

- Verificato con `rg` il prompt runtime reale della famiglia memoria.
- `NORA_MEMORY_MODEL_V1` resta il contratto che decide tier, autorita e permessi visibili della memoria.
- `NORA_TRACE_EVALUATION_V1` resta il contratto che classifica la traccia corrente (`category`, `freshness`, `eligibility`, `recall_mode`) e non autorizza da solo claim, scritture o verita visibile.
- Confermato debito reale: claim contract, answer influence, use policy, response contract, quality gate e growth engine entrano ancora direttamente nel prompt principale.
- Aggiornati mappa runtime, operating contract e audit per dire che la memoria e consolidata su tier/trace, ma non ancora su tutta la famiglia applicativa.

Regola:

- Se trace evaluation e memory model sembrano in tensione, vincono Memory Model, dati live, truth gate e tool confirmation. Il prossimo consolidamento memoria deve ridurre gli 8 prompt-block diretti della famiglia memoria, non aggiungerne altri.

## Aggiornamento 2026-07-05 - Nora / Runtime Map D1-bis

- Stato: chiuso localmente, da controllare.
- Step chiuso localmente: `N.nora.runtime-map-memory-d1-bis.v1`.

Risultato:

- `docs/nora-runtime-map.md` dichiara in apertura della sezione memoria che la memoria non e ancora una fonte unica: 8 blocchi prompt diretti, non 2.
- Aggiunto debito `D1-bis` sui 6 blocchi applicativi memoria ancora diretti nel prompt: claim contract, answer influence, use policy, response contract, quality gate e growth engine.
- La condizione di chiusura ora richiede, per ciascuno dei 6 blocchi, una decisione esplicita: assorbibile in Memory Model oppure responsabilita distinta con precedenza scritta.
- Il fronte Source/Web/Research deve partire con conteggio verificato via `rg` sui call-site reali, non dedotto dai nomi dei moduli.

Regola:

- Da questo punto ogni conteggio di blocchi prompt in mappa deve essere verificato con `rg` prima di essere scritto.
## Aggiornamento 2026-07-05 - Nora / Navigation Domain Resolver

- Stato: chiuso localmente, da controllare.
- Step chiuso localmente: `N.nora.turn-intent-navigation-domain.v1`.

Risultato:

- Test diagnostico locale sul Turn Intent Resolver ha trovato che `apri clienti` rompeva correttamente la continuita, ma manteneva come dominio il tema precedente (`events`) invece del target navigato (`customers`).
- Aggiunta mappa `navigationDomain` nel resolver: navigazioni esplicite verso clienti, prenotazioni, eventi, staff, HACCP, menu/food cost, sala/servizio e sistema WePAX ricevono un dominio coerente col target.
- Rafforzata la rehearsal `turn_intent_resolver`: il caso `navigation_beats_recent_event_thread` ora controlla anche il dominio atteso `customers`, non solo kind e continuity break.
- Nessun writer, schema, provider, salvataggio, invio o action sensibile modificato.

Regola:

- Quando il ristoratore chiede una navigazione esplicita, il dominio primario deve seguire il target della navigazione, non il tema conversazionale precedente.
## Aggiornamento 2026-07-05 - Nora / Turn Intent Downstream Domain

- Stato: chiuso localmente, da controllare.
- Step chiuso localmente: `N.nora.turn-intent-downstream-domain.v1`.

Risultato:

- Verificato lo Stadio 1 su comandi operativi espliciti con filo precedente eventi: `segna no show Rossi` e check-in vanno in `reservations`, presenza staff va in `staff` e non ereditano il dominio stantio.
- Verificato `directUserCommand`: oggi copre solo WhatsApp/rubrica, quindi `domain=customers` e coerente per quel ramo.
- Verificato il consumo a valle: Conversation State viene calcolato prima del resolver, mentre Right Hemisphere usava ancora Domain Working Memory come dominio di reasoning.
- Passato `noraTurnIntentResolver` al Right Hemisphere payload e usato come override di `domainFromMessage`, `domainFinal` e `workingMemoryDomain` solo quando il resolver rompe la continuita e ha un dominio esplicito.
- Nessun writer, schema, provider, salvataggio, invio o action sensibile modificato.

Regola:

- Quando Turn Intent Resolver rompe la continuita, anche il reasoning laterale deve leggere il dominio del turno corrente, non il dominio della memoria di lavoro precedente.
## Aggiornamento 2026-07-05 - Nora / Conversation State Turn Intent Alignment

- Stato: chiuso localmente, da controllare.
- Step chiuso localmente: `N.nora.conversation-state-turn-intent-alignment.v1`.

Risultato:

- Verificato con simulazione locale che, prima di questo fix, lo stesso prompt poteva contenere `NORA_CONVERSATION_STATE_V1` su evento/preventivo e `NORA_TURN_INTENT_RESOLVER_V1` su `customers` per un turno come `apri clienti`.
- Aggiunto `alignNoraConversationStateWithTurnIntent`: Conversation State viene calcolato prima per dare contesto al resolver, poi viene riallineato se il resolver rompe la continuita e dichiara un dominio corrente.
- Nel prompt finale, quando il turno corrente vince, `ConversationState` non espone piu il dominio precedente come dominio vivo; conserva il tema precedente solo nello snapshot breve.
- Rafforzata la rehearsal `conversation_state` con il caso `navigation_break_aligns_state_to_turn_intent`.
- Nessun writer, schema, provider, salvataggio, invio o action sensibile modificato.

Regola:

- Turn Intent Resolver resta la fonte primaria della precedenza del turno. Conversation State puo dare contesto al resolver, ma prima del prompt finale deve essere coerente col dominio del turno corrente quando la continuita viene rotta.

## Aggiornamento 2026-07-05 - Nora / Turn Intent Domain Persistence

- Stato: chiuso localmente, da controllare.
- Step chiuso localmente: `N.nora.turn-intent-domain-persistence.v1`.

Risultato:

- Verificato che il riallineamento del prompt corrente non bastava da solo a garantire il turno successivo: `writeLocalOperationalMemory` e `writeNoraRecentConversationTurnMemorySoft` inferivano ancora il dominio da messaggio, UI e snapshot client, senza ricevere il dominio finale del Turn Intent Resolver.
- Aggiunti `turnIntentDomain` e `turnIntentActionLabel` alla memoria operativa locale: quando `breaksContinuity=true`, il dominio del resolver diventa la priorita della continuita locale e dello snapshot soft del turno.
- Aggiunto `turnIntentDomain` al writer persistente soft dei recent conversation turn: quando il resolver rompe continuita, il dedup/domain della memoria recente usa il dominio finale del resolver prima di cadere sull'inferenza testuale.
- Aggiornata `docs/nora-runtime-map.md` con la regola architetturale: ogni consumer del dominio corrente deve leggere il resolver o riallinearsi dopo il resolver; se alimenta memoria/continuita, deve propagare il dominio riallineato al turno successivo.
- Nota aggiornata: i rami deterministici pre-resolver restano fuori dal resolver per ordine di pipeline, ma dal passo `N.nora.pre-resolver-deterministic-domain-mapping.v1` non restano piu a sola inferenza messaggio/UI; passano dal mapper centrale pre-resolver o cadono su `conversation`.

Regola:

- `NORA_TURN_INTENT_RESOLVER_V1` non deve vincere solo nel prompt del turno corrente. Quando rompe la continuita, il suo dominio deve propagarsi anche alla memoria locale/persistente usata dal turno successivo; i rami pre-resolver usano il mapper deterministico centrale per non ereditare domini stantii.

## Aggiornamento 2026-07-05 - Nora / Pre-Resolver Deterministic Domain Mapping

- Stato: chiuso localmente, da controllare.
- Step chiuso localmente: `N.nora.pre-resolver-deterministic-domain-mapping.v1`.

Risultato:

- Mappati i rami deterministici che escono prima del modello e usano `rememberDeterministicConversationTurn`: capability, direct command, task agenda, follow-up staff, response strategy, status/aree, reservation follow-up, staff/labor, web verification, mobile intake, task continuation, snapshot recovery, fallback e missing provider.
- Non sono state aggiunte 27 micro-patch: il punto unico e' il helper `rememberDeterministicConversationTurn`, che ora classifica il dominio pre-resolver da `reason`, `activeFlowType`, `operationalPriority` e `taskState`.
- I rami con dominio noto propagano ora il dominio alla memoria locale e al writer soft dei recent conversation turn: `staff`, `front_office`, `research`, `events`, `menu`, `haccp`, `reorders`, `operations`.
- I rami generici o meta non restano appesi al dominio precedente: cadono esplicitamente su `conversation`.
- Caso reale del secondo tipo trovato e coperto: mobile staff presence (`mobile_staff_presence_intake_preempt_continuity` / `mobile_staff_presence_intake`) preempta la continuita prima del resolver e ora scrive dominio `staff`, evitando di restare su prenotazioni/eventi.
- Aggiornata `docs/nora-runtime-map.md`: i rami pre-resolver devono dichiarare un dominio deterministico centrale o cadere su `conversation`.

Regola:

- Se un ramo deterministico risponde prima del resolver, non puo lasciare la memoria del turno successivo a inferenza implicita o al dominio precedente. Deve passare dal mapper pre-resolver centrale oppure dichiarare esplicitamente perche resta conversazionale.

## Aggiornamento 2026-07-05 - Nora / Pre-Resolver Domain Rehearsal

- Stato: chiuso localmente, da controllare.
- Step chiuso localmente: `N.nora.pre-resolver-domain-rehearsal.v1`.

Risultato:

- Verificato che il fix `N.nora.pre-resolver-deterministic-domain-mapping.v1` aveva corretto il runtime ma non aveva ancora una rehearsal dedicata: il conteggio restava 177/30.
- Estratto il mapper pre-resolver in `assistant_nora_pre_resolver_deterministic_domain.ts`, cosi runtime e rehearsal usano la stessa funzione.
- Aggiunta `assistant_nora_pre_resolver_deterministic_domain_rehearsal.ts` alla suite Nora.
- Caso critico protetto: `mobile_staff_presence_intake_preempt_continuity` con flow precedente prenotazione deve produrre dominio `staff`, non `front_office` e non dominio stantio.
- Altri casi coperti: prenotazione mobile -> `front_office`, verifica web -> `research`, area/status -> `front_office`, capability generica -> `conversation`.
- Risultato locale: `npm run nora:rehearsal` verde con 182 controlli, 31 pilastri passati e 0 warning.

Regola:

- Ogni fix di dominio/continuita che introduce un nuovo caso reale deve avere una rehearsal che sposti il conteggio o deve dichiarare esplicitamente che il caso e stato assorbito da una rehearsal esistente.

## Aggiornamento 2026-07-06 - Nora / AI Usage Cost Telemetry

- Stato: chiuso localmente, da controllare.
- Step chiuso localmente: `N.nora.ai-usage-cost-telemetry.v1`.

Risultato:

- Verificato nel repo reale che il router provider chat esiste gia: `assistant_chat_provider_router.ts` supporta Groq e Gemini configurabili con `NORA_CHAT_PROVIDER_ORDER`, timeout per provider e failover sugli attempt.
- Aggiunto `assistant_ai_usage_cost.ts`: estrae token usage dai raw provider compatibili OpenAI/Groq e Gemini (`usageMetadata`) e costruisce meta tecnici coerenti.
- `3_groq_and_rag.ts` registra ora in reply meta e in `interaction_logs.context`: provider, modello, prompt tokens, completion tokens, total tokens, prezzo input/output per milione, costo input/output, costo stimato USD e sorgente prezzo.
- Le stime prezzo note sono limitate ai modelli Groq verificati sul listino ufficiale il 2026-07-06: Llama 3.1 8B Instant, Llama 3.3 70B Versatile, GPT OSS 20B/120B, Llama 4 Scout e Qwen3 32B.
- Per Gemini e per modelli non riconosciuti, Nora registra i token se presenti ma lascia costo `null` finche non viene configurato un prezzo via env. Quando un prezzo viene usato, il valore viene storicizzato nel log del turno per non ricalcolare il passato col listino corrente.
- Env override supportati: `NORA_AI_PRICE_<PROVIDER>_<MODEL>_INPUT_USD_PER_MILLION`, `NORA_AI_PRICE_<PROVIDER>_<MODEL>_OUTPUT_USD_PER_MILLION`, oppure fallback generico per provider.
- Nessuna migrazione: la telemetria usa il JSON esistente di `interaction_logs.context` e resta best-effort/fail-soft.
- Nessuna UI, writer, provider nuovo, salvataggio operativo, invio, prompt authority o action sensibile aggiunta.

Regola:

- Nora puo appoggiarsi a provider esterni per linguaggio e ragionamento, ma WePAX deve misurarne uso, costo e affidabilita. Il provider non e la memoria, non e la verita operativa e non autorizza azioni: resta un motore sostituibile dentro una regia tenant-safe.
## Aggiornamento 2026-07-06 - Nora / Explicit Mobile Command Runtime Guard

- Stato: chiuso localmente, da controllare.
- Step chiuso localmente: `N.nora.explicit-mobile-command-runtime-guard.v1`.

Risultato:

- Bug reale visto su Nora Mobile: `mi segni presente oggi William dalle 17 alle 02` veniva ancora consumato come prenotazione; `apri clienti` finiva nella ricerca rubrica; `segna no show Rossi` poteva essere catturato dalla rubrica; `apri eventi` restava sul flusso clienti.
- Causa: rehearsal isolate verdi, ma i rami runtime deterministici pre/post brain (`reservation follow-up`, `task agenda`, `customer directory`) potevano ancora consumare il messaggio prima del comportamento desiderato.
- Aggiunto `assistant_nora_explicit_module_commands.ts` come guard centrale per comandi espliciti: navigazione moduli, no-show e presenza staff.
- `assistant_task_agenda.ts` ora non consuma navigazioni esplicite, no-show o presenza staff come continuazione agenda.
- `4_operations.ts` non lascia piu alla rubrica i comandi espliciti e risponde deterministicamente alle navigazioni modulo, usando target mobile quando Nora e in mobile.
- `3_groq_and_rag.ts` non lascia piu che un flow attivo di prenotazione consumi una presenza staff mobile come follow-up prenotazione.
- Aggiunta rehearsal `explicit_module_commands`: copre William presenza staff, `apri clienti`, `segna no show Rossi`, `apri eventi` e agenda clienti precedente che non deve consumare eventi/no-show.
- Nessun writer, schema, provider, salvataggio, invio o action sensibile aggiunta.

Regola:

- Un comando esplicito del turno corrente vince sui flow aperti, sulla rubrica e sull'agenda. I rami deterministici locali devono rispettare lo stesso confine del Turn Intent Resolver, non aggirarlo.

## Aggiornamento 2026-07-06 - Nora / Explicit Mobile Command Runtime Guard follow-up

- Stato: chiuso localmente, da controllare dopo deploy.
- Step chiuso localmente: `N.nora.explicit-mobile-command-runtime-guard.v2`.

Risultato:

- Test reale del ristoratore: `mi segni presente oggi William dalle 17 alle 02` veniva ancora riscritto come prenotazione perche il final reservation hardening interpretava `segna + oggi + alle 17` come bozza cliente.
- Chiusura: `3_groq_and_rag.ts` ora calcola il comando esplicito prima di `isReservationIntentNow`; presenza staff e no-show escludono la corsia prenotazione anche nella fase finale.
- Test reale del ristoratore: `segna no show Rossi` non finisce piu nel fallback generico `Dimmi il punto...`; Nora porta a Oggi/prenotazioni per scegliere la scheda corretta e confermare il no-show, senza marcare nulla al buio.
- `assistant_nora_explicit_module_commands.ts` ora restituisce anche answer/action per no-show e presenza staff, non solo una classificazione muta.
- Rehearsal `explicit_module_commands` estesa: presenza staff William riconosciuta anche senza contesto mobile perfetto, no-show con azione mobile verso `/admin/mobile/today` e senza fallback generico.

Regola:

- Il parser prenotazione puo restare ampio, ma non puo vincere su un comando esplicito gia classificato come staff/no-show. Il comando operativo del turno corrente va calcolato prima di qualunque hardening finale che potrebbe riscrivere la risposta.

## Aggiornamento 2026-07-06 - Nora Mobile / Staff Presence Confirmed Write

- Stato: chiuso localmente, da controllare dopo deploy.
- Step chiuso localmente: `N.mobile.staff-presence-confirmed-write.v1`.

Risultato:

- Nora Mobile ora ha un tool reale per la presenza staff: quando il ristoratore scrive una frase come `mi segni presente oggi William dalle 17 alle 02`, Nora estrae nome, giorno e fascia, cerca la persona in `staff_people` nel tenant attivo e prepara una conferma.
- La scrittura avviene solo dopo conferma esplicita (`si, conferma presenza`): crea/recupera il `service_shift` del giorno, crea o aggiorna l'assegnazione in `service_shift_assignments` e registra la presenza in `service_shift_checkins`.
- Fail-closed: senza `restaurantId`, senza DB admin, senza staff univoco o senza giorno/fascia, Nora non scrive e chiede il dato mancante.
- Nessun messaggio inviato, nessun dato cross-tenant, nessuna presenza salvata al primo comando non confermato.
- Aggiunta rehearsal `staff_presence_command`: protegge estrazione `William`, giorno, `17:00-02:00` e blocco su fascia mancante.

Regola:

- Le presenze staff sono azioni operative reali: Nora puo prepararle quando ha dati e tool reali, ma deve chiedere conferma prima della scrittura. Il turno pianificato e la presenza reale restano concetti distinti.
