# WEPAX / RESERVIO

## Prompt Unico Di Continuazione Nora
> Nota canonica 2026-07-05: questo file resta un prompt di ripresa e archivio cronologico. Per il comportamento stabile di Nora usare prima `docs/nora-operating-contract.md`. Nuove eccezioni puntuali vanno consolidate in un principio del contratto, non aggiunte qui come appendice infinita.

Usa questo prompt per riprendere il lavoro Nora in un altro terminale senza perdere continuita.

### Contesto stabile
- Progetto: WePAX / Reservio
- Tenant test reale: `64291b96-82e5-4c7f-a5d2-4b2a10e06eaf`
- Timezone progetto: `Europe/Rome`
- Branch principale: `main`
- Fonte canonica interna: `docs/nora-operational-master.md`
- Ultimo commit Nora pushato noto: `860473a`
- Ultimo commit main noto al passaggio: `0eaa3e8`
- Ultimo commit reale noto: `0eaa3e8 feat(mobile): focus event and customer details`
- Ultimo commit reale PWA foundation: `04429f5 feat(mobile): add installable pwa foundation`
- Ultimo commit mobile noto: `037b1d3 feat(mobile): add nora install instructions`
- Step corrente: `N.events.admin.connected-event-menu-flow.1`
- Quadro strategico globale aggiornato: `C:\Users\Pc2\Downloads\WEPAX_Quadro_Strategico_Unico_V3_2026-04-21.docx`

### Aggiornamento 2026-06-02 - Richiami Mobile / Azioni Revisione Confermate

### Aggiornamento 2026-06-07 - Mobile / Giornata Operativa Unificata

- Step chiuso localmente, da controllare: `N.mobile.day.unified-ops.1`.
- Nuova route mobile-ready: `/admin/mobile/day`.
- Nuova API admin mobile tenant-safe: `/api/admin/mobile/day`.
- La API risolve il ristorante attivo server-side e il client passa solo `date`.
- `Giornata` mostra prenotazioni ed eventi/feste della stessa data in un quadro unico.
- Mostra totale persone, prenotazioni, feste, cose da sistemare, riepilogo per aree, riepilogo per orari e agenda ordinata.
- Ogni riga apre il dettaglio mobile reale: Oggi per prenotazioni, Eventi per richieste/feste.
- Nora Mobile ha azione `Giornata` e navigazione sicura verso `/admin/mobile/day?date=...`.
- Mobile Hub e nav mobile includono `Giornata`.
- Nessuna scrittura, nessun nuovo `restaurant_id` client-side, nessuna creazione prenotazione/evento e nessun invio.

Prossimo step prudente:

- controlli mirati su `day` API/pagina/nav e poi valutare se estendere la stessa logica a un vero writer mobile confermato per nuova prenotazione o nuovo evento.

### Aggiornamento 2026-06-07 - Nora Mobile / Bozza Evento Con Opzioni Reali

- Step chiuso localmente, da controllare: `N.mobile.nora.event-draft-real-options.1`.
- Nuova API mobile: `/api/admin/mobile/event-draft`.
- La API e tenant-safe: il ristorante attivo viene risolto server-side e il client passa solo `date`.
- La bozza `Nuovo evento` in Nora Mobile usa aree reali, orari da slot/fasce reali e menu attivi da `restaurant_event_menus`.
- Gli orari mostrano disponibilita, capienza e prenotati, considerando prenotazioni confermate e richieste evento gia presenti nella data.
- Il prompt `Prepara con Nora` include area, menu, prezzi e prime portate quando disponibili.
- `Apri Eventi` porta alla data scelta su `/admin/mobile/events?date=...`.
- Nessun salvataggio, nessuna creazione richiesta/preventivo/cliente/messaggio e nessun invio.

Prossimo step prudente:

- decidere se costruire un writer mobile confermato per registrare davvero la richiesta evento, oppure rifinire prima il percorso desktop Eventi per ridurre le schermate scollegate.

### Aggiornamento 2026-06-15 - Nora / Continuita Conversazionale Mobile

- Step chiuso localmente, da controllare: `N.nora.mobile-thread-continuity.1`.
- Il tipo sorgente `mobile_nora` e ora accettato da `assistant_nora_prompt.ts`, `assistant_ui_context.ts`, `route.ts` e `4_operations.ts`.
- Nora Mobile mantiene un `sessionId` stabile nella sessione PWA.
- Nora Mobile legge/scrive un `clientThreadState` in `sessionStorage` per ristorante e lo invia a `/api/assistant_v7`.
- Il thread state mobile contiene ultimo turno, intento, priorita, micro-obiettivo, prossima mossa e snapshot operativo derivato dalla meta assistant.
- Reset e pulizia chat mobile cancellano anche lo stato thread.
- Nessun DB/schema, nessun provider, nessuna action sensibile.

Prossimo step prudente:

- fare una seconda passata sulla memoria Nora desktop/server: persistenza reale dei turni conversazionali, ranking recall per app/moduli, e test regression su domande brevi consecutive.

### Aggiornamento 2026-06-15 - Nora / Memoria Turni Recenti Server

- Step chiuso localmente, da controllare: `N.nora.server-recent-turn-memory.1`.
- Nuovo helper: `app/api/assistant_v7/assistant_nora_conversation_turn_memory.ts`.
- Nuovo kind memoria: `nora_recent_conversation_turn`.
- Nuova migration: `supabase/migrations/20260615120000_ops_memory_nora_recent_turn_kind.sql`.
- A fine risposta ragionata Nora prova a salvare un turno recente solo se ha segnali operativi utili.
- Il salvataggio passa da `ops_memory_jobs` e poi da `ops_memory_items`, con `restaurant_id` obbligatorio, dedup e soft-fail.
- `assistant_memory_context.ts` include il nuovo kind nella memoria di continuita e lo ranka come traccia recente di conversazione.
- Questa memoria serve a riprendere il filo dopo refresh/PWA/server restart; non va presentata al ristoratore come regola salvata.

Prossimo step prudente:

- estendere la stessa disciplina ai rami deterministici principali che escono prima del modello, poi aggiungere casi regression su conferme brevi, correzioni e cambio dominio netto.

### Aggiornamento 2026-06-15 - Nora / Memoria Turni Deterministici

- Step chiuso localmente, da controllare: `N.nora.deterministic-turn-memory.1`.
- `3_groq_and_rag.ts` ora chiama la memoria breve recente anche nei principali rami deterministici che rispondono senza LLM.
- Copertura inclusa: comandi diretti, agenda, follow-up staff, chiarimenti/recovery, stato oggi, prenotazioni, risposte operative dirette, lavoro/staff, verifica web, task state, snapshot recovery, cheap/fallback, aree e provider mancante.
- Nessuna nuova migration, nessun provider, nessuna action sensibile, nessun nuovo salvataggio operativo.
- Il meta espone solo audit tecnico; Nora non deve dire al ristoratore che ha salvato una memoria.

Prossimo step prudente:

- aggiungere regression mirate sui turni brevi consecutivi: conferma, correzione, "continua" e cambio dominio netto.

### Aggiornamento 2026-06-15 - Nora / Regression Continuita Turni Brevi

- Step chiuso localmente, da controllare: `N.nora.short-turn-continuity-regression.1`.
- `assistant_conversation_continuity.ts` ora riconosce `continua` e `ok continua` come seguito breve quando esiste un tema vivo.
- `assistant_conversation_continuity_probe.ts` passa a `N.continuity.rehearsal.2`.
- Nuovi casi probe: conferma da recent turn/snapshot, correzione, `versione cliente`, e `apri tavoli` come cambio dominio esplicito che non deve restare agganciato al preventivo/evento precedente.
- Probe locale eseguita: `N.continuity.rehearsal.2`, verdict `pass`, 15 casi passati, 0 warning.
- Nessun DB/schema, UI, provider, writer o action sensibile.

Prossimo step prudente:

- dopo verde, valutare se aggiungere test runtime veri su route `/api/assistant_v7` o passare a un blocco operativo mobile/eventi con writer confermato.

- Step chiuso e pushato: `N.mobile.phone-calls.review-actions.1`.
- Commit finale reale: `8ba82f6 feat(mobile): confirm phone call review actions`.
- La vista mobile `Richiami` sostituisce prompt/confirm nativi con pannello mobile di conferma.
- `Risolto` richiede nota esito quando la chiamata non ha cliente, prenotazione o evento collegato.
- `Ignora` richiede motivo obbligatorio.
- Il salvataggio usa la API admin reale `/api/admin/phone-calls/[id]`, tenant-safe e con audit `admin_review_updated`.
- Nessun automatismo su clienti, prenotazioni, eventi o messaggi.

### Aggiornamento 2026-06-02 - Oggi Mobile / Check-In Arrivi

- Step chiuso e pushato: `N.mobile.today.checkin-action.1`.
- Commit finale reale: `2b1af23 feat(mobile): add today arrival check-in action`.
- La vista mobile `Oggi` aggiunge l'azione reale `Segna arrivata`.
- L'azione usa una route admin mobile dedicata, tenant-safe: il client non passa `restaurant_id`.
- La route accetta solo prenotazioni del ristorante attivo, del giorno corrente in `Europe/Rome`, non annullate, non completate e non in lista attesa.
- La scrittura modifica solo `checked_in_at`: non cambia stato, non crea clienti, non assegna tavoli e non invia messaggi.
- La UI usa pannello di conferma mobile prima della scrittura.
- Per ora l'azione e riservata a `owner`, `admin` e `manager`.

### Aggiornamento 2026-06-02 - Tavoli Mobile / Tutti Seduti

- Step chiuso e pushato: `N.mobile.tables.fully-seated-action.1`.
- Commit finale reale: `cba40b6 feat(mobile): add table fully seated action`.
- La vista mobile `Tavoli` aggiunge l'azione reale `Tutti seduti` / `Togli tutti seduti`.
- L'azione usa una route admin mobile dedicata, tenant-safe: il client non passa `restaurant_id`.
- La scrittura modifica solo `fully_seated`, `fully_seated_at` e `updated_at` sul tavolo del ristorante attivo.
- La route registra evento `fully_seated_on` o `fully_seated_off` su `table_events`.
- Se il tavolo risulta libero/non attivo e senza prenotazione collegata, non forza il segnale e chiede controllo sala.
- Nessuna assegnazione tavolo, checkout, prenotazione, cliente o messaggio viene modificato.

### Aggiornamento 2026-06-03 - Sala Live Mobile / Deep Link Operativi

- Step chiuso e pushato: `N.mobile.live.deep-links.1`.
- Commit finale reale: `a62b739 feat(mobile): deep link live priorities`.
- Il drawer operativo mobile e stato chiuso e pushato.
- Sala live mobile ora puo aprire direttamente il dettaglio corretto in `Tavoli` o `Oggi` quando la priorita contiene un tavolo o una prenotazione reale.
- Le priorita tavolo aprono `/admin/mobile/tables?table=...`.
- Le priorita prenotazione aprono `/admin/mobile/today?reservation=...`.
- Il focus viene applicato solo dopo il fetch tenant-scoped della pagina target; se l'elemento non esiste nei dati del tenant attivo non viene aperto nulla.
- Nessuna scrittura, nessun `restaurant_id` dal client e nessuna azione sensibile automatica.

### Aggiornamento 2026-06-03 - Servizio Mobile / Issue Operative Cliccabili

- Step chiuso e pushato: `N.mobile.service.issue-links.1`.
- Commit finale reale: `4ef88c8 feat(mobile): add service issue links`.
- `Servizio` mobile riceve issue operative tipizzate dalla API admin mobile.
- Le issue mostrano label, tono, azione e link alla superficie corretta.
- Prenotazioni da controllare aprono `Oggi`; tavoli da controllare aprono `Tavoli`; HACCP apre `HACCP` con data e filtro quando serve.
- La UI resta read-only: nessuna apertura/chiusura salvata, nessuna memoria scritta, nessuna modifica a tavoli, prenotazioni o HACCP.
- Il client non passa `restaurant_id`; le issue derivano solo da query server-side tenant-scoped.

### Aggiornamento 2026-06-03 - Nora Mobile / Navigazione Query-Safe

- Step chiuso e pushato: `N.mobile.nora.safe-query-navigation.1`.
- Commit finale reale: `f5245fd feat(mobile): preserve safe nora navigation query`.
- Nora Mobile accetta solo target interni e mobile-ready.
- La whitelist conserva query sicure e validate:
  `reservation` su Oggi, `table` su Tavoli, `date/filter` su HACCP e `date` su Servizio.
- I mapping da desktop a mobile per HACCP e start/end servizio conservano la data quando presente.
- `Servizio` mobile legge `?date=` e carica il quadro della data richiesta.
- Query non previste, URL esterni, `//...` e route desktop non mobile-ready restano bloccati.

### Aggiornamento 2026-06-03 - Mobile / Focus Eventi E Clienti

- Step chiuso e pushato: `N.mobile.focus.events-customers.1`.
- Commit finale reale: `0eaa3e8 feat(mobile): focus event and customer details`.
- `Eventi` mobile legge `?inquiry=...` e apre il dettaglio richiesta se esiste nella lista tenant-scoped.
- `Clienti` mobile legge `?customer=...` e apre il dettaglio cliente se esiste nella lista tenant-scoped.
- Nora Mobile conserva questi focus solo su route mobile-ready e con id validati.
- I target desktop noti `/admin/customers?...` e `/admin/events/...` vengono rimappati su mobile quando contengono un id sicuro.
- Nessuna scrittura, invio, modifica cliente, creazione evento o preventivo automatico.

### Aggiornamento 2026-06-04 - Nora Mobile / Quadro Comandi Operativo

- Step chiuso e pushato: `N.mobile.nora.command-surface-polish.1`.
- Commit finale reale: `a0cbd55 feat(mobile): add nora command surface`.
- Nora Mobile aggiunge un quadro `Comandi rapidi`.
- I comandi con superficie mobile pronta aprono Oggi, Tavoli, Sala live, Servizio, Eventi e Clienti.
- `Accoglienza check-in` apre Oggi, dove il check-in resta azione reale confermata.
- `Nuova prenotazione` e `Nuovo evento` restano flussi guidati dentro Nora: raccolgono dati e preparano la prossima mossa, senza salvare o creare automaticamente.
- I vecchi chip rapidi sono ridotti a richieste conversazionali generiche.

### Aggiornamento 2026-06-04 - Nora Mobile / Bozza Prenotazione Guidata

- Step chiuso e pushato: `N.mobile.nora.reservation-draft.1`.
- Commit finale reale: `2f790bb feat(mobile): add nora reservation draft`.
- `Nuova prenotazione` apre una bozza mobile dentro Nora, non un prompt generico immediato.
- La bozza raccoglie nome, telefono, data, ora, coperti, preferenza tavolo/area e note.
- Mostra riepilogo e dati mancanti prima di passare la traccia a Nora.
- `Prepara con Nora` chiede a Nora la prossima mossa e il controllo dei dati, senza salvare.
- Per questo invio Nora Mobile forza `autoCreateReservations=false`.
- `Apri Oggi` porta alla vista mobile prenotazioni per verificare il quadro reale.
- Nessuna API nuova, nessun `restaurant_id` dal client, nessuna prenotazione/cliente creati, nessun messaggio inviato.

### Aggiornamento 2026-06-04 - Nora Mobile / Bozza Evento Guidata

- Step chiuso e pushato: `N.mobile.nora.event-draft.1`.
- Commit finale reale: `da8d062 feat(mobile): add nora event draft`.
- `Nuovo evento` apre una bozza mobile dentro Nora, non un prompt generico immediato.
- La bozza raccoglie cliente, contatto, data, ora, persone, tipo evento, budget se noto e note.
- Mostra riepilogo e dati mancanti prima di passare la traccia a Nora.
- `Prepara con Nora` chiede a Nora la prossima mossa, i dati mancanti e il controllo prudente su evento/preventivo, senza salvare.
- `Apri Eventi` porta alla vista mobile richieste evento per verificare il quadro reale.
- Nessuna API nuova, nessun `restaurant_id` dal client, nessun evento/preventivo/cliente creato, nessun messaggio inviato.

### Aggiornamento 2026-06-04 - Nora Mobile / Command Center Senza Duplicazioni

- Step chiuso e pushato: `N.mobile.nora.command-center-dedupe.1`.
- Commit finale reale: `5fa71b5 feat(mobile): focus nora command center`.
- Il Mobile Hub non mostra piu la nav condivisa e non mostra piu la ricerca finta.
- Il Mobile Hub resta ingresso pulito con Nora in evidenza e aree mobile.
- Nora Mobile non duplica piu i moduli dentro il blocco comandi.
- Il blocco `Comandi rapidi` diventa `Azioni Nora`.
- Azioni Nora: nuova prenotazione, nuovo evento, segna arrivo, priorita adesso, segnale tavolo, briefing servizio, messaggio cliente e nota servizio.
- Gli accessi ai moduli restano nella nav condivisa/drawer.
- Nessuna API nuova, nessun DB/schema, nessun nuovo `restaurant_id` client-side.

### Aggiornamento 2026-06-04 - Nora Mobile / Prenotazione Guidata Con Opzioni Reali

- Step chiuso localmente, da controllare: `N.mobile.nora.reservation-real-options.1`.
- Aggiunta API admin mobile `/api/admin/mobile/reservation-draft`.
- La API risolve il ristorante attivo server-side e il client passa solo la data.
- La bozza nuova prenotazione mobile carica aree reali da `restaurant_areas`.
- Gli orari non sono piu campo libero: sono select con slot reali, disponibilita, prenotati/capienza e stato.
- La logica legge `restaurant_settings`, `time_slots` e prenotazioni confermate del giorno, con tolleranza coerente al desktop.
- Se non ci sono slot configurati per quel giorno, usa fasce pranzo/cena come fallback prudente e mostra avviso.
- Nessuna prenotazione viene salvata, nessun cliente creato e nessun messaggio inviato.

Prossimo step prudente:

- controlli mirati su Nora Mobile e sulla nuova API; poi decidere se aggiungere salvataggio confermato mobile o completare altri campi desktop mancanti.

### Aggiornamento 2026-06-04 - Eventi Admin / Menu Reali E Totale Ospiti

- Step chiuso localmente, da controllare: `N.events.admin.real-menu-guest-total.1`.
- Il salvataggio `Nuovo preventivo` non scrive piu `guests_total` su `event_inquiries`.
- Il database calcola `guests_total` da `adults + children`.
- Il salvataggio admin valorizza `dedupe_key` server-side con chiave `admin:<uuid>`.
- Se il ristoratore compila solo `Persone totali`, quel totale viene trattato come adulti per richiesta e calcolo menu indicativo.
- `/api/events/manage` risolve il ristorante attivo server-side per lista e creazione richiesta.
- Il form `/admin/events/new` carica i menu reali salvati in `restaurant_event_menus` tramite la API admin menu eventi.
- Aggiunta `/api/events/options`: l'ora evento nel nuovo preventivo diventa select basata su slot reali/fasce reali del ristorante per la data scelta, non input libero.
- Se non ci sono menu salvati o la libreria non e leggibile, il form lo mostra senza usare finte basi.

Prossimo step prudente:

- controlli mirati su creazione nuovo preventivo evento e su caricamento menu salvati; poi proseguire con scheda evento/preventivo o mobile eventi usando solo strumenti reali.

### Aggiornamento 2026-06-04 - Eventi Admin / Flusso Menu Collegato

- Step chiuso localmente, da controllare: `N.events.admin.connected-event-menu-flow.1`.
- `/admin/events/new` passa a `/api/events/manage` una snapshot strutturata del menu scelto dalla libreria reale: template id, nome, target, prezzi, note, portate, adulti/bambini e totale indicativo.
- `/api/events/manage` resta tenant-safe con `restaurant_id` risolto server-side, salva la snapshot in `event_inquiries.meta` e crea `event_menus` collegato alla richiesta quando un menu e presente.
- `/admin/events/manage/[id]` usa `event_menus` come sorgente primaria e `meta.event_menu` come fallback visibile "Menu da preventivo".
- Agenda Eventi e mobile Eventi mostrano il menu/preventivo indicativo dove disponibile.
- La GET della scheda evento recupera l'ordine di servizio collegato; non deve piu restituire sempre `service_order_id: null`.
- Se la conferma non riesce ad agganciare l'ordine di servizio, la API restituisce errore operativo invece di lasciare la scheda apparentemente pronta.
- La PATCH stato evento risolve il tenant dalla richiesta lato server; il `restaurant_id` passato dal client, se presente, serve solo a bloccare mismatch.
- L'hub Eventi deve spiegare il percorso unico: richiesta/preventivo registrato, dati completati, conferma, scheda evento, ordine di servizio.
- Eventi Mobile ora ha selezione oggi/domani/data specifica, filtro data server-side, riepilogo aree/orari/persone e link alle prenotazioni dello stesso giorno.
- Oggi Mobile ora usa `?date=...`, permette oggi/domani/data specifica, riepiloga aree/orari/coperti e linka agli eventi/feste dello stesso giorno.
- Regola nuova: un menu selezionato in fase preventivo non deve restare solo dentro `message`; deve diventare dato strutturato e, quando possibile, menu operativo collegato alla scheda.

### Aggiornamento 2026-06-03 - Navigazione Mobile / Drawer Operativo

- Step chiuso e pushato: `N.mobile.navigation.drawer.1`.
- Commit finale reale: `d3f09ca feat(mobile): add operational navigation drawer`.
- `MobileQuickNav` mantiene la barra orizzontale rapida e aggiunge un drawer `Menu`.
- Il drawer mostra Hub, Nora, Oggi, Tavoli, Sala, Eventi, Clienti, HACCP, Servizio e Richiami.
- Ogni voce ha descrizione operativa, icona e stato attivo.
- Il drawer non legge DB, non scrive dati, non passa `restaurant_id` e non apre pagine desktop.
- Serve a evitare una sidebar desktop compressa e a rendere le superfici mobile meno isolate.

### Aggiornamento 2026-06-02 - Nora Mobile / Prompt Handoff Sicuro

- Step chiuso e pushato: `N.mobile.nora-prompt-handoff.1`.
- Commit finale reale: `a6d94c9 feat(mobile): secure nora prompt handoff`.
- Obiettivo: sostituire i prompt operativi in query string verso Nora Mobile con handoff temporaneo in `sessionStorage`.
- L'URL verso Nora deve contenere solo un id temporaneo, non dati cliente, note, telefono, email, riepiloghi chiamata o dettagli servizio.
- Nora Mobile legge il prompt dal browser, lo porta nel campo input e pulisce l'URL.
- Il vecchio parametro `prompt` resta fallback compatibile, non percorso primario.
- Nessuna scrittura DB, nessuna memoria, nessun invio messaggi e nessun cambio tenant.

Prossimo step prudente:

- controlli mirati su tutte le superfici mobile che aprono Nora.

### Aggiornamento 2026-06-02 - Clienti Mobile / Rubrica Essenziale

- Step chiuso e pushato: `N.mobile.customers.essential-surface.1`.
- Commit finale reale: `2003e50 feat(mobile): add customers surface`.
- Obiettivo: aggiungere una superficie mobile-ready per Clienti, con ricerca, contatti, note e storico essenziale leggibili da telefono.
- La V1 deve restare read-only sui dati cliente: nessuna creazione, modifica, cancellazione, invio messaggi o memoria salvata automaticamente.
- API admin mobile tenant-safe: il client non passa `restaurant_id`, il ristorante viene risolto server-side.
- Nora Mobile puo aprire Clienti e ricevere prompt contestuale sul cliente, ma deve restare prudente e non inventare storico o preferenze.

Prossimo step prudente:

- controlli mirati su Clienti mobile e poi chiusura/push dello step se verde.

### Aggiornamento 2026-06-02 - Navigazione Mobile / Shell Operativa

- Step chiuso e pushato: `N.mobile.navigation.shell.1`.
- Commit finale reale: `51c55ab feat(mobile): add shared navigation shell`.
- Nuovo componente condiviso `MobileQuickNav`.
- La navigazione mobile espone Hub, Nora, Oggi, Tavoli, Sala, Eventi, Clienti, HACCP, Servizio e Richiami.
- Agganciata a Mobile Hub, Nora Mobile e a tutte le superfici mobile-ready gia presenti.
- La navigazione non legge DB, non scrive dati, non passa `restaurant_id` e non apre funzioni desktop non mobile-ready.
- Serve a evitare che il ristoratore resti bloccato in una singola superficie mobile o debba tornare sempre indietro al browser.

Prossimo step prudente:

- controlli mirati e poi valutare clienti essenziali mobile oppure prime azioni confermate sulle superfici gia pronte.

### Aggiornamento 2026-06-01 - Servizio Mobile / Apertura E Chiusura

- Step chiuso e pushato: `N.mobile.service.surface.1`.
- Commit finale reale: `849041b feat(mobile): add service surface`.
- Nuova route mobile-ready `/admin/mobile/service`.
- Nuova API admin `/api/admin/mobile/service`, tenant-safe: il client non passa `restaurant_id`, il ristorante viene risolto dalla sessione e dal ristorante attivo.
- Il Mobile Hub manda `Servizio` alla nuova vista mobile.
- Nora Mobile mappa `/admin/service/start`, `/admin/service/end`, `/admin/ops/briefing` e `/admin/ops/debrief` verso `/admin/mobile/service`.
- La pagina mostra data operativa, KPI rapidi, apertura, chiusura, issue operative, note servizio e link a Oggi, Tavoli, Sala live, HACCP e Nora.
- La V1 e prudente: non crea turni, non salva apertura, non salva chiusura e non scrive memoria.
- Le scritture restano nei flussi completi `/admin/service/start` e `/admin/service/end` o in futuri tool reali confermati.

Prossimo step prudente:

- controlli mirati e poi valutare sidebar mobile oppure una prima azione confermata su una superficie mobile gia pronta.

### Aggiornamento 2026-06-01 - HACCP Mobile / Controlli Del Giorno

- Step chiuso e pushato: `N.mobile.haccp.surface.1`.
- Commit finale reale: `82b26a5 feat(mobile): add haccp daily surface`.
- Nuova route mobile-ready `/admin/mobile/haccp`.
- Nuova API admin `/api/admin/mobile/haccp`, tenant-safe: il client non passa `restaurant_id`, il ristorante viene risolto dalla sessione e dal ristorante attivo.
- Il Mobile Hub manda `HACCP` alla nuova vista mobile, non alla pagina desktop.
- Nora Mobile mappa `/admin/haccp` verso `/admin/mobile/haccp`.
- La pagina mostra data operativa, KPI rapidi, checklist apertura/chiusura, temperature asset, pulizie del giorno, criticita, mancanti e dettaglio bottom sheet.
- La V1 e prudente: non salva temperature, checklist, pulizie o invii reparto.
- Le azioni da telefono restano guidate: passaggio a Nora Mobile o apertura della pagina HACCP completa per le scritture governate.

Prossimo step prudente:

- controlli mirati e poi valutare sidebar mobile, Inizio/Fine servizio mobile o azioni confermate su superfici gia pronte.

### Aggiornamento 2026-06-01 - Eventi Mobile / Richieste E Preventivi

- Step chiuso e pushato: `N.mobile.events.inquiries.surface.1`.
- Commit finale reale: `d8c3f37 feat(mobile): add event inquiries surface`.
- Nuova route mobile-ready `/admin/mobile/events`.
- Nuova API admin `/api/admin/mobile/events`, tenant-safe: il client non passa `restaurant_id`, il ristorante viene risolto dalla sessione e dal ristorante attivo.
- Il Mobile Hub manda `Eventi` alla nuova vista mobile, non alla board desktop.
- Nora Mobile mappa `/admin/events` e `/admin/events/inquiries` verso `/admin/mobile/events`.
- La pagina mostra KPI rapidi, ricerca, filtri stato, card richieste, dettaglio bottom sheet, sintesi Nora, dati richiesta, dati mancanti, messaggio cliente e contatti rapidi.
- La V1 e prudente: non cambia stato, non crea eventi, non prepara preventivi salvati e non invia messaggi.
- Le azioni da telefono restano manuali o guidate: chiamata, WhatsApp, email e passaggio a Nora Mobile con prompt operativo.

Prossimo step prudente:

- valutare azioni confermate per Event Quote, sidebar mobile o altra superficie mobile-ready.

### Aggiornamento 2026-06-01 - Sala Live Mobile / Priorita Servizio

- Step chiuso e pushato: `N.mobile.cockpit.live.surface.1`.
- Commit finale reale: `464c172 feat(mobile): add live service priorities`.
- Nuova route mobile-ready `/admin/mobile/live`.
- Nuova API admin `/api/admin/mobile/live`, tenant-safe: il client non passa `restaurant_id`, il ristorante viene risolto dalla sessione e dal ristorante attivo.
- Il Mobile Hub manda `Sala live` alla nuova vista mobile.
- Nora Mobile mappa `/admin/cockpit-live` verso `/admin/mobile/live`.
- La pagina mostra KPI rapidi, ricerca, filtri severita, card priorita, dettaglio bottom sheet, link a `Tavoli`/`Oggi` e prompt Nora.
- Le priorita includono tavoli occupati troppo a lungo, tavoli bloccati, prenotazioni senza tavolo, conferme mancanti, note cliente e lista attesa.
- La V1 e read-only: non modifica tavoli, prenotazioni o clienti.

Prossimo step prudente:

- valutare Eventi mobile o azioni Nora confermate su sala/prenotazioni.

### Aggiornamento 2026-06-01 - Tavoli Mobile / Sala Rapida

- Step chiuso e pushato: `N.mobile.tables.quick-plan.1`.
- Commit finale reale: `fd8bded feat(mobile): add quick tables surface`.
- Nuova route mobile-ready `/admin/mobile/tables`.
- Nuova API admin `/api/admin/mobile/tables`, tenant-safe: il client non passa `restaurant_id`, il ristorante viene risolto dalla sessione e dal ristorante attivo.
- Il Mobile Hub manda `Tavoli` alla nuova vista mobile.
- Nora Mobile mappa `open_tables` e `/admin/tables/advanced-page` verso `/admin/mobile/tables`.
- La pagina mostra KPI rapidi, ricerca, filtri stato, filtri area, card tavoli, prenotazioni senza tavolo, dettaglio bottom sheet, sintesi Nora, dati sala, prenotazione collegata, note e segnali di attenzione.
- La V1 e read-only sui tavoli: non sposta, non assegna, non libera; apre `Oggi` o passa a Nora Mobile con prompt operativo.

Prossimo step prudente:

- controlli mirati e poi valutare Cockpit live mobile oppure azioni Nora realmente confermate su sala/prenotazioni.

### Aggiornamento 2026-06-01 - Oggi Mobile / Prenotazioni Oggi

- Step chiuso e pushato: `N.mobile.today.reservations.surface.1`.
- Commit finale reale: `b3461d8 feat(mobile): add today reservations surface`.
- Nuova route mobile-ready `/admin/mobile/today`.
- Nuova API admin `/api/admin/mobile/today`, tenant-safe: il client non passa `restaurant_id`, il ristorante viene risolto dalla sessione e dal ristorante attivo.
- Il Mobile Hub manda `Prenotazioni` alla nuova vista mobile.
- Nora Mobile mappa `/admin/prenotazioni` e `/admin/reservations/oggi` verso `/admin/mobile/today`.
- La pagina mostra KPI rapidi, ricerca, filtri, card prenotazioni, lista attesa, dettaglio bottom sheet, sintesi Nora, dati mancanti, note e azioni prudenti.
- La V1 e read-only sulle prenotazioni: permette chiamata telefonica e passaggio a Nora Mobile con prompt operativo, senza salvare o modificare automaticamente.

Prossimo step prudente:

- controlli mirati e poi valutare Tavoli / plan rapido mobile o un polish runtime Nora collegato alle prenotazioni di oggi.

### Aggiornamento 2026-06-01 - Richiami Mobile / Registro Telefonate Leggero

- Step chiuso e pushato: `N.mobile.phone-calls.light-surface.1`.
- Commit finale reale: `9803d53 feat(mobile): add lightweight calls surface`.
- Nuova route mobile-ready `/admin/mobile/phone-calls`.
- Il Mobile Hub apre `Richiami` su `/admin/mobile/phone-calls`.
- Nora Mobile mappa eventuali navigazioni verso `/admin/phone-calls` sulla route mobile, invece di bloccare o aprire una schermata desktop.
- Nora Mobile legge il parametro `prompt` e precompila l'input, cosi da poter partire da una nota operativa da dettare senza registrare audio lato server.
- La pagina mobile usa le API admin phone esistenti, senza `restaurant_id` dal client.
- La pagina mostra lista, ricerca, chip rapidi, dettaglio bottom sheet, sintesi, dati mancanti, dati rilevati, audio firmato se disponibile, trascrizione e azioni prudenti.
- Nessun PBX, nessun centralino, nessuna risposta telefonica Nora, nessuna registrazione audio server-side, nessun automatismo su clienti/prenotazioni/eventi.

Prossimo step prudente:

- controlli mirati e poi scegliere una seconda superficie mobile-ready oppure tornare a Event Quote polish runtime.

### Aggiornamento 2026-06-01 - Nora Proactive Router

- Step chiuso e pushato: `N.nora.proactive.router.1`.
- Commit finale reale: `860473a feat(nora): add proactive router signal`.
- Nuovo `assistant_nora_proactive_router.ts`, agganciato in `assistant_right_hemisphere_runtime.ts` dopo il reasoning core.
- Il router ammette al massimo un suggerimento proattivo, solo se arriva da segnali reali gia caricati nel runtime: reasoning core, Director, segnali operativi o memoria tenant.
- Viene soppresso quando ci sono flow attivi, task state, pending action, reset, correzioni, navigazione, conferme dirette, WhatsApp, richieste regolate, lavoro non source-backed o confini verita attivi.
- Non legge DB, non scrive memoria, non invia messaggi, non crea record e non notifica.
- Meta aggiunti: `noraProactiveRouterVersion`, `noraProactiveRouterUsed`, `noraProactiveRouterCategory`, `noraProactiveRouterReason`, `noraProactiveRouterSuppressedReason`.

### Aggiornamento 2026-06-01 - Nora Final Truth Gate

- Step chiuso e pushato: `N.nora.final.truth.gate.1`.
- Commit finale reale: `431c1ff feat(nora): add final truth gate`.
- Nuovo `assistant_nora_final_truth_gate.ts`, agganciato in `buildReply` dopo `assistant_nora_final_voice_guard.ts`.
- Controlla la risposta finale visibile e ammorbidisce claim non provati su salvataggio, invio, pubblicazione, conferma o azione completata.
- Non sostituisce i writer: se un'azione e davvero avvenuta, il router/writer deve passare meta coerenti (`saved`, `writeApplied`, `externalSendApplied`, `sent`, `published`, `confirmed`, id creato o applicazione reale).
- Non modifica frasi prudenti come "non ho inviato", "da confermare" o "serve conferma".
- Meta reply aggiunti: `noraFinalTruthGateVersion`, `noraFinalTruthGateChanged`, `noraFinalTruthGateReasons`, `noraFinalTruthGateBlockedClaims`.

### Aggiornamento 2026-06-01 - Nora Training Foundation / Eval Suite

- Step chiuso e pushato: `N.nora.training-and-canon-sync.1`.
- Commit finale reale: `d58ff01 docs(nora): add training eval foundation`.
- Creati `docs/nora-training/README.md`, `nora-style-dataset-v0.jsonl`, `nora-eval-cases-v0.jsonl` e `nora-tool-result-examples-v0.jsonl`.
- Scopo: fondazione sicura per stile, eval e futuri esempi con risultato tool.
- Non abilita fine-tuning, non modifica runtime, non chiama provider, non introduce API e non cambia comportamento prodotto.
- Regola: il dataset non e fonte di verita operativa; Nora non deve imparare da esempi con dati inventati, salvataggi finti, invii finti o azioni dichiarate senza tool result.
- Fine-tuning non approvato: se mai verra valutato, sara solo `Nora Style Fine-Tune`, non `Nora Brain Fine-Tune`.

### Aggiornamento 2026-05-30 - Nora Canon Foundation / Brain Runtime Wiring

- Blocco chiuso e pushato su `main`.
- Commit finale reale: `63a33f6 feat(nora): wire canon foundation through right hemisphere runtime`.
- Step chiuso: `N.nora.canon.foundation.runtime.wire.1`.
- Typecheck passato con `npm run typecheck`.

Catena runtime Nora Brain:

```text
docs/nora.canon.md
  -> assistant_nora_identity.ts
  -> assistant_nora_prompt_layer_registry.ts
  -> assistant_nora_request_arbitrator.ts
  -> assistant_nora_reasoning_core.ts
  -> assistant_right_hemisphere_runtime.ts
  -> 3_groq_and_rag.ts
```

Regole operative confermate:

- Il canon guida Nora ma non viene incollato intero nel prompt.
- Identity e reasoning core entrano in `promptRagBlocks`.
- Registry, arbitrator e reasoning core producono meta audit leggibili.
- `3_groq_and_rag.ts` non deve diventare deposito di blocchi prompt lunghi.
- Per nuovi layer Nora Brain usare prima `assistant_right_hemisphere_runtime.ts`.
- Quando si espongono meta usati da `buildRightHemispherePromptPayloadMeta`, dichiarare chiavi esplicite nel return object; evitare solo spread generici `Record<string, string>` se poi le chiavi devono essere lette dal `ReturnType`.
- Nora resta deterministic-first, tenant-safe, fail-closed e con Groq solo come turbo linguistico.

Prossimo step:

- aggiornare canonici con `N.nora.canon.docs.sync.1`.
- non riaprire runtime salvo bug reale o test mirato.

### Aggiornamento 2026-05-29 - Mobile Hub / Nora Mobile / Nora Desktop Align

- Blocco chiuso e pushato su `main`.
- Mobile Hub presente in `/admin/mobile`.
- Nora Mobile presente in `/admin/mobile/nora`.
- Brand header mobile WePAX rifinito con asset puliti e wordmark ottimizzato.
- Nora Desktop alleggerita e allineata alla direzione mobile.
- Chat body desktop più chiaro.
- Controlli header desktop compatti.
- Esperienza più coerente tra telefono e desktop.
- Nessuna nuova API sensibile.
- Nessuna nuova azione automatica dichiarata.
- Nessun cambio ruoli DB.
- Nessuna scorciatoia fuori login.
- Ultimo commit reale noto: `48a8977 fix(nora): refine desktop compact controls`.

Step chiusi:

- `N.mobile.brand.header.final.1`
- `N.desktop.nora.visual.align.1`
- `N.desktop.nora.chatbody.light.1`
- `N.desktop.nora.controls.compact.1`
- `N.desktop.nora.controls.compact.2`

Step corrente:

- `N.mobile.nora.desktop.canon.update.1`

Prossimo blocco prudente dopo i canonici:

- `N.mobile.next.runtime-polish.1`

### Aggiornamento 2026-05-29 - Nora Mobile Voice Runtime Bridge

- Blocco chiuso e pushato su `main`.
- Step chiuso: `N.mobile.nora.voice-runtime-bridge.1`.
- Commit finale reale: `f37981f feat(mobile): bridge nora mobile voice runtime`.

Nora Mobile ora non è più solo una shell dimostrativa.

Risultato:

- input testuale reale;
- invio reale verso `/api/assistant_v7`;
- microfono reale collegato al runtime voce esistente;
- trascrizione browser/runtime in italiano verso input;
- `inputMode` `voice` quando la richiesta nasce dal microfono;
- context `source: "mobile_nora"`;
- rimossi telefono ed emoji finti;
- nessuna telefonia;
- nessuna registrazione audio;
- nessun salvataggio audio;
- nessuna nuova API;
- nessun DB;
- nessun cambio ruoli o permessi.

Prossimo step prudente:

- `N.mobile.nora.voice-runtime-polish.2`

Obiettivo prossimo:

- verifica reale da telefono;
- rifinitura stato microfono;
- fallback browser non supportato;
- eventuale valutazione autosend controllato dopo trascrizione, solo se utile e senza fingere telefonia.

### Aggiornamento 2026-05-29 - Mobile PWA Foundation / Nora Mobile Entry

- Fondazione PWA chiusa e pushata su `main`.
- Commit foundation reale: `04429f5 feat(mobile): add installable pwa foundation`.
- Step foundation chiuso: `N.mobile.pwa.foundation.1`.
- Step corrente: `N.mobile.pwa.nora-entry-mobile-guard.2`.

Direzione corretta:

- WePAX completo resta il sistema operativo del ristorante da desktop e PC.
- Sul telefono non si installa il sistema operativo completo.
- Sul telefono si installa Nora Mobile.
- Nora Mobile è l’ingresso operativo da telefono.
- Mobile Hub resta pagina ponte interna, non destinazione principale della PWA installabile.
- Nora Mobile non deve duplicare Nora Desktop.
- Nora Mobile deve aprire funzioni operative solo in esperienza mobile-ready.
- Se una funzione non ha ancora una superficie mobile pronta, Nora resta nella shell mobile e guida il ristoratore passo passo.
- Nessuna pagina desktop densa deve essere aperta automaticamente dentro la PWA mobile.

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

Patch corrente:

- `app/manifest.ts` deve presentare l’esperienza installabile come Nora Mobile.
- `start_url` deve puntare a `/admin/mobile/nora`.
- `scope` deve restare nel perimetro mobile admin.
- `app/admin/mobile/nora/page.tsx` deve bloccare navigazioni automatiche verso pagine desktop non mobile-ready.
- Il messaggio visibile ammesso quando una pagina desktop viene bloccata è:
  “Da telefono ti tengo su Nora, così non apro una schermata desktop poco comoda. Posso guidarti qui, passo passo.”

Prossimo passo dopo chiusura e controlli:

- verificare build;
- pushare lo step;
- poi valutare `N.mobile.pwa.install-instructions.2` oppure una prima superficie mobile-ready collegata da Nora.

### Aggiornamento 2026-05-30 - Nora Mobile Install Instructions

- Blocco chiuso e pushato su `main`.
- Commit finale reale: `037b1d3 feat(mobile): add nora install instructions`.
- Step chiuso: `N.mobile.pwa.install-instructions.2`.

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
- Mobile Hub: ponte interno.
- Nora Mobile non duplica Nora Desktop.
- Le funzioni operative aperte da Nora Mobile devono essere mobile-ready.
- Se una funzione non è ancora pronta da telefono, Nora resta nella shell mobile e guida il ristoratore.
- Nessuna pagina desktop densa va aperta automaticamente dentro la PWA mobile.

Prossimo passo consigliato:

- verificare da telefono reale la voce “Aggiungi Nora al telefono”;
- provare aggiunta a schermata Home da iPhone/Safari e Android/Chrome;
- poi scegliere tra:
  - `N.mobile.nora.runtime-polish.3`;
  - prima superficie mobile-ready collegata da Nora;
  - rifinitura Mobile Hub come ponte interno.

### Aggiornamento 2026-05-29 - Nora Mobile Voice Controls / Spoken Replies / Reduce Mode

- Blocco chiuso e pushato su `main`.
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
- Nora Mobile deve aprire funzioni operative solo in esperienza mobile-ready.
- Se una funzione non ha ancora superficie mobile pronta, Nora resta nella shell mobile e guida il ristoratore.

File consolidati:

- `app/admin/mobile/nora/page.tsx`
- `app/admin/mobile/nora/useNoraMobileVoiceRuntime.ts`

Prossimo step canonico:

- `N.mobile.pwa.nora-entry-mobile-guard.2`

### Direzione vera del ramo
- Nora deve diventare AI proprietaria di WePAX e del singolo ristorante
- Nora non deve sembrare un chatbot generico
- Nora e AI nativa proprietaria: deve vivere dentro pagine, dati, azioni, memoria, procedure e moduli WePAX, non sopra il sistema come widget separato
- Director e il direttore digitale: governa priorita, rischi, audit, livelli di autonomia, spiegazioni e prossime mosse
- WePAX deve puntare a postura enterprise futura: interfaccia pulita, azioni rapide, moduli collegati, autonomia configurabile e conoscenza verticale della ristorazione
- Il guardrail serve a proteggere azioni reali sensibili; non deve diventare freno alle azioni interne sicure
- Nora deve dire la verita: usare dati reali del sistema, del ristorante, memoria/procedure tenant o fonti reali; se manca la base, non inventa e indica come recuperarla
- Nora deve conoscere sempre meglio:
- WePAX come sistema operativo del ristorante
- il locale dentro il suo tenant
- i moduli vivi e i loro collegamenti
- il lavoro aperto tra uno scambio e il successivo
- la traiettoria verso Director 2050
- La direzione Nora non cancella la roadmap globale: dopo Nora proprietaria AI, WePAX va ripreso come sistema operativo del ristorante su Enterprise 2030 + Director 2050

### Quadro globale WePAX da tenere vivo
- WePAX non e un gestionale generico: e il sistema operativo del ristorante
- Enterprise 2030: stabilita, sicurezza, multi-tenant rigoroso, moduli operativi reali, Assistant contestuale, Docs vive e base Director-ready
- Director 2050: memoria operativa, previsione, suggerimenti intelligenti, explainability, action queue e automazioni controllate
- Nora Brain AI deve diventare direttrice operativa digitale del singolo ristorante: pensa, ragiona, consiglia, agisce, ricorda, prevede, anticipa e crea, ma sempre tenant-safe, deterministic-first e fontata dove serve
- Nora deve conoscere e usare mestiere ristorativo reale: sala, cucina, accoglienza, bon ton, mise en place, tipologie di servizio, menu, food cost, riordini, staff, eventi, clienti, procedure interne e fonti governate quando la materia e regolata
- Ordine conoscenza Nora: dato reale WePAX del tenant, procedura/memoria del ristorante, fonte governata, sapere ristorativo generale, domanda mirata per dato mancante
- Autonomia corretta: aprire schermate, preparare, precompilare, salvare bozze interne e lanciare controlli senza passaggi inutili; chiedere conferma solo quando si toccano cliente, prezzo, allergeni, disponibilita, pubblicazione, invii esterni, cancellazioni o dati sensibili
- Dopo la fase Nora proprietaria, non aprire feature isolate: riprendere la roadmap globale in ordine operativo
- Front of House: unificazione prenotazioni/reservations e riduzione duplicazioni UI/naming
- Operations/Service/HACCP: lettura Director di apertura/chiusura, payload strutturati, controlli persistiti, stampa, pulizie/sanificazioni, etichette/scadenze e registro mensile
- Director 2050: card piu leggibili per fase reale del turno, action queue utile, meno rumore, memoria, service flows e segnali vivi
- AI Docs: guide vere per moduli/wizard/procedure collegate ai controlli reali
- Memory/Forecast: carryover/follow-up/payload strutturati, Service Radar, Forecast Engine, heatmap e funnel
- POS Bridge / Multi-POS Foundation V1: nuovo blocco strategico post-Nora per collegare POS/casse multiple a un modello unico WePAX. Guida: `docs/pos-bridge-multi-pos-foundation-v1.md`
- WePAX MCP Strategy V1: nuovo blocco canonico per usare MCP come protocollo controllato tra Nora, Director, Codex/Claude, GitHub, Vercel, documentazione, canonici e log. Guida: `docs/wepax-mcp-strategy-v1.md`
- MCP non e il cervello del sistema: WePAX resta deterministic-first, tenant-first e fail-closed; Nora resta assistente operativa nativa; Director resta livello decisionale/spiegabile; Groq o altri modelli esterni restano solo turbo linguistico
- Roadmap MCP ufficiale: prima Developer MCP V1 per ridurre errori di sviluppo e perdita di contesto; poi WePAX Read-Only MCP V1 per letture operative tenant-safe; solo dopo WePAX Action MCP V1 con conferma, audit e permessi minimi
- Vietato MCP: shell generica, SQL libero da modello, secrets/token/service role key esposti, modifiche senza conferma, bypass RLS/tenant logic, backend parallelo o duplicazione delle API WePAX
- Confine Nora Ristorante / Studio Ufficio: guida canonica `docs/wepax-ai-assistants-boundary-v1.md`. Nora resta direttrice operativa digitale del ristorante dentro WePAX; un futuro `Studio` / `Assistente Ufficio` sara separato per email, documenti, PDF, Excel, preventivi, contratti, scadenze, fornitori, pagamenti, file personali e calendario. Nora non deve leggere liberamente l'ufficio personale; Studio non deve scrivere o leggere liberamente il DB operativo del ristorante. Collaborazione futura solo tramite ponte controllato con payload minimo, `restaurant_id`, permessi, audit e conferma per azioni sensibili o cross-system. Nessun runtime Studio, UI, email/file/calendar o DB nuovo finche non viene deciso esplicitamente.
- WePAX Guided Operations Layer V1: nuovo blocco canonico per guidare l'utente dentro ogni pagina e dare a Nora la stessa mappa operativa della UI. Guida: `docs/wepax-guided-operations-layer-v1.md`
- Ogni pagina importante deve spiegare prossimo passo, stato, cosa manca, azioni sicure e azioni sensibili. Nora deve usare questa mappa per guidare senza inventare salvataggi, pubblicazioni, conferme allergeni, invii o memoria.
- Menu del Locale e primo pilota: import, controllo voci, sezione da archivio, salvataggio bozza, preparazione pubblicazione e QR stabile.
- Nora Phone Receptionist / Centralino AI: nuovo blocco strategico post-memoria Nora da accodare come `N.voice.phone_receptionist.1`; Nora dovra poter rispondere al telefono del ristorante, usare memoria e regole tenant, raccogliere prenotazioni semplici, richieste feste/preventivi e modifiche, creando audit collegato a prenotazioni, eventi o pagina audit chiamate
- Vincoli Phone Receptionist: informativa/consenso registrazione e trascrizione, fallback umano, azioni automatiche solo con regole certe e disponibilita WePAX reale, audit audio/testo/azione, niente prezzi o promesse feste inventate, costo telefonico inevitabile per numero/SIP/minuti/server anche se trascrizione/estrazione/audit possono essere proprietari
- Nora Voice / Local TTS Lab: riferimento separato in `tools/nora-tts-lab/README.md` e `tools/nora-tts-lab/VOICE_LAB_CANONICAL_STATUS_SNAPSHOT.md`. Non confondere con Nora operativa: e solo laboratorio locale TTS, senza runtime, produzione, clienti, assistant_v7, widget, WhatsApp, telefonia, DB, modelli/audio/binari nel repository. Stato ultimo noto: Paola baseline tecnica non finale, Kokoro/if_sara non adatta, Aurora comprensibile ma troppo rilassata e non adatta a Nora operativa.
- Futuro stabile: menu locale, Marketing AI, Procurement/Suppliers e comunicazione operativa interna solo dopo i blocchi core vivi
- Backlog post-Nora: `W.communication.1` / `Director.ops.inbox.1`, sistema proprietario WePAX di comunicazione interna, non clone chat generica
- Componenti desiderati: Ops Inbox tenant-safe, card azionabili, stati, destinatari/reparti, priorita, presa in carico, avvisi, criticita, riordini, link sicuri fornitori e notifiche web dove possibile
- Obiettivo: evitare API WhatsApp/SMS a pagamento per comunicazioni interne; usare canali esterni solo per clienti/fornitori fuori WePAX quando serve raggiungerli davvero
- Visione confermata il 2026-04-24: modulo ufficiale `Centro Comunicazioni` / `ops_communications`, event-first e non chat-first, collegato ai moduli veri del ristorante
- Moduli sorgente previsti nella visione: Riordini, HACCP, Prenotazioni, Eventi, Service Orders, Director alerts, Briefing / Debrief
- Guardrail futuri confermati: non fare clone WhatsApp, non mischiare task e comunicazione, `source_module/source_entity_*` sempre autorevoli, tenant-safe con `restaurant_id` ovunque, Nora/Director prima in lettura/riassunto e solo dopo in eventuale generazione
- Visione futura confermata anche per la surface staff: proprieta/manager con accesso completo a WePAX; staff operativo con login dedicato e interfaccia Nora installabile/PWA molto piu stretta, centrata su comunicazioni, riordini, HACCP, event/service orders e lavoro del giorno
- Questa surface staff non deve essere una Nora identica al proprietario: stessa infrastruttura, ma permessi, tono, ingressi e azioni diverse per ruolo
- Calcoli futuri da tenere in traiettoria Nora:
- CCNL/costo assunzione: costo azienda, netto in busta, contributi, periodo di prova, 13a/14a, ferie, malattia, busta paga e qualsiasi livello richiesto richiedono fonti/versioni governate o consulente/procedura tenant; nessun livello va hardcoded
- Menu/food cost: ricette, ingredienti, grammature, resa/scarto, porzioni, prezzo vendita, margine, tabelle e file scaricabili vanno gestiti con dati reali del tenant o input utente
- Regola di ripartenza: leggere master globale WePAX + master Nora + passo alto attuale; leggere solo Nora rischia di perdere il cantiere globale

### Regole ferree vive
- Uno step alla volta
- Prima verificare cosa esiste gia davvero
- Patch minima
- Niente refactor distruttivi
- No cast bugiardi
- Fail-closed sempre
- Nessun cross-tenant leak
- Linguaggio da ristoratore, non da sviluppatore
- Risposte al proprietario: frasi naturali, punteggiatura pulita e a capo nei riepiloghi operativi; evitare muri di testo
- Turni staff: usare i nomi reali solo rispettando figura e reparto; un commis/runner/bar/pass non diventa responsabile sala, il buco resta esplicito
- Non esporre parole interne come `roster`: dire personale, squadra, nomi del locale o turni
- Non esporre `blocco unico`: dire fascia serale, fascia principale, parte principale del servizio o giorno specifico
- MCP: non implementare runtime Nora o dipendenze applicative senza analisi separata; eventuali tool WePAX seguono `DBRaw -> normalize -> UI safe`, `restaurant_id` obbligatorio, tenant-first e fail-closed
- Se il proprietario chiede di farlo nei turni e il sistema ha la proposta Nora, Nora deve portarla nel planner: righe sicure scrivibili, righe dubbie da confermare, niente risposta rassegnata
- Prima check mirati sull'area toccata
- Prima lint/typecheck mirati, poi full lint/build quando il blocco e pronto
- I check finali vanno passati all'utente come comandi pronti
- Push solo dopo verde scritto dall'utente
- Non scegliere piu micro-step di poco peso solo per avanzare a piccoli tick
- Preferire step seri anche grandi, con confine chiaro, verifica reale e chiusura completa
- Usare sempre i WePAX AI Guardians come lenti di revisione: Nora Voice Guardian, Tenant Safety Guardian, Refactor Architect, UI Noise Reducer, Runtime Truth Checker, Test Commander
- File Intelligence: non upload passivo. Lettura, comprensione, proposta, conferma, azione, allegato tracciato
- Non tutto cio che contiene menu deve finire nei menu eventi; menu a la carte, carta vini, cocktail, aperitivi, buffet, caffetteria e listini del locale vanno verso il futuro Menu del Locale, non forzati in `restaurant_event_menus`
- Niente `Vai a Eventi` automatico quando `message.meta?.noraFileImport` esiste
- Registro step aperti/sospesi: fonte principale in `docs/nora-operational-master.md`, sezione `Registro Step Aperti, Sospesi E Non Conclusi`. Ogni step lasciato a meta va segnato li con stato, criterio di chiusura e prossimo punto, prima di aprire un altro filone grande.
- `N.nora.memory-growth-engine.1` chiuso e pushato dopo il provider-learning: nuovo motore centrale di apprendimento Nora in `assistant_nora_memory_growth_engine.ts`, agganciato pre-model e post-model in `3_groq_and_rag.ts`.
- Obiettivo `N.nora.memory-growth-engine.1`: classificare cosa Nora puo imparare da conversazioni, azioni, correzioni, provider, esiti, scheduler e lavoro operativo, con decisioni `discard`, `session_only`, `suggested`, `persistent_candidate`, `verify_first`, `goal_candidate`.
- Vincoli memoria crescita: `restaurant_id` obbligatorio, no cross-tenant, fail-closed, niente memoria libera su norme, privacy, HACCP legale, CCNL, prezzi, allergeni, pagamenti, food cost o dati sensibili.
- Nota `N.nora.memory-growth-engine.1`: nessuna nuova tabella e nessun addestramento modello; le uscite provider possono diventare solo stile astratto, i controlli futuri diventano solo `goal_candidate` finche il ristoratore non conferma uno scheduler reale.
- `N.nora.voice.human_cleanup.1` chiuso e pushato: nuovo guardiano finale `assistant_nora_final_voice_guard.ts`, agganciato in `buildReply`, ripulisce aperture da chatbot, chiusure generiche e parole interne nelle risposte visibili senza cambiare dati, azioni o promesse operative.
- `N.nora.memory.preference-recall.1` chiuso e pushato: `assistant_memory_context.ts` recupera separatamente preferenze/correzioni Nora salvate senza `service_date`, filtrate per `restaurant_id`, e le porta nei blocchi `NORA_STYLE_MEMORY`, `NORA_LOCAL_PREFERENCES` e `NORA_RECENT_CORRECTIONS`.
- `N.nora.memory.answer-influence-and-do-first.1` chiuso e pushato: nuovo `assistant_nora_memory_answer_influence.ts`, agganciato a `3_groq_and_rag.ts` e `assistant_unified_tutor_context.ts`, fa pesare stile/preferenze/correzioni nella risposta con meta audit; le pagine/azioni interne sicure riconosciute dal router operativo passano prima del modello quando non c'e continuita o chiarimento attivo da proteggere.
- `N.nora.memory.response-contract.1` chiuso e pushato: nuovo `assistant_nora_memory_response_contract.ts`, agganciato a `3_groq_and_rag.ts`, trasforma stile/preferenze/correzioni salvate in contratto pre-model e controllo finale post-model. Serve a far pesare davvero la memoria nella risposta visibile: niente apertura generica, niente frasi vietate, niente cambio binario verso teoria/food cost/manualistica se il ristoratore ha chiesto un'azione o un preventivo/evento.
- `N.nora.memory.recall-ranking.1` chiuso e pushato: `assistant_memory_context.ts` ordina memorie utili per messaggio corrente, dominio, freschezza, data servizio, correzioni Nora e decisioni persistenti; `assistant_unified_tutor_context.ts` passa il messaggio al ranking e `3_groq_and_rag.ts` espone `memoryRecallRankSummary` nei meta/audit. Serve a far salire prima le memorie davvero pertinenti e a ridurre rumore vecchio o generico.
- `N.nora.memory.feedback-loop.1` chiuso e pushato: nuovo `assistant_nora_feedback_loop.ts`, agganciato a `3_groq_and_rag.ts`, usa la correzione corrente e l'ultima risposta Nora per farle riconoscere errori concreti, scusarsi in modo breve e ripartire dal compito operativo senza promettere salvataggi non verificati.
- `N.nora.memory.quality-gate.1` chiuso e pushato: nuovo `assistant_nora_memory_quality_gate.ts`, agganciato a `3_groq_and_rag.ts`, fa da soglia qualita quando memorie/preferenze/correzioni sono attive. Il prompt obbliga Nora a usare la memoria nel modo visibile; il controllo finale rimuove aperture generiche, parole interne e chiusure deboli, senza inventare dati o promettere salvataggi.
- `N.nora.memory.use-policy.1` chiuso e pushato: nuovo `assistant_nora_memory_use_policy.ts`, agganciato a `3_groq_and_rag.ts`, decide se Nora puo applicare una memoria, deve dare priorita a una correzione recente, deve chiedere verifica per memoria vecchia/non approvata o deve fermarsi davanti a segnali conflittuali.
- Incluso nello stesso blocco: il parser promemoria riconosce anche `mi ricordi...`, per evitare che una richiesta esplicita tipo `mi ricordi tra 10 minuti di preparare un preventivo` venga trattata come semplice continuazione del preventivo.
- Fix runtime promemoria: niente polling ogni 5 minuti. Per promemoria entro 7 giorni Nora salva `ops_scheduled_actions` e, se `QSTASH_TOKEN`/`UPSTASH_QSTASH_TOKEN` e `SCHEDULED_ACTIONS_SECRET`/`CRON_SECRET` sono configurati, programma QStash delayed delivery verso `/api/jobs/scheduled-actions/run-one`. Telegram resta reale solo se chat id tenant e bot token server sono configurati. Il runner legge il chat id anche da `restaurant_ai_config.notify_channels.telegram.chat_id`, formato usato dal pannello live.
- Fix runtime promemoria successivo: QStash puo arrivare correttamente a `/run-one` ma il ristoratore non vede nulla se il runner scrive solo `ops_director_notifications`. Alla scadenza un promemoria deve aprire anche una `ops_director_cards` visibile nel Centro Direzione; Telegram resta separato e non deve usare un chat id globale non tenant-safe.
- Fix flusso promemoria successivo: "tra 2 minuti" non deve diventare 5 minuti; se il ristoratore corregge prima della conferma ("ho detto 2 minuti"), Nora deve restare nel promemoria pendente, aggiornare l'orario e poi salvare con `confermo`. Il gestore promemoria deve passare prima dei goal generici quando esiste `scheduledReminderAction`.
- Fix runtime promemoria verificato su produzione: QStash chiamava il runner, ma il job restava `queued` con errore `ops_memory_items_visibility_check` per `visibility=internal`. Usare `visibility=ops` per `nora_operational_reminder`. `/run-one` deve rispondere HTTP 500 quando il runner ritorna `ok:false`, cosi QStash puo ritentare.
- Polish promemoria: salvare e usare testi visibili professionali (`displayTitle`/`displayBody`) per Nora, Telegram, memoria e Director. Esempio: `Preventivo da mandare a William`, non `Follow-up preventivo / che devo mandare...`. Il Centro Direzione ora deve aggiornarsi periodicamente quando la pagina e aperta.
- UX promemoria: se `scheduledReminder.pendingConfirmation=true`, il widget mostra il pulsante `Conferma promemoria`, che invia `confermo`. Rimane valida anche la conferma vocale, perche passa dallo stesso testo.
- Recovery scheduler promemoria: alla conferma Nora deve salvare nel `result` del job l'esito dell'aggancio QStash (`qstash`, `delivery_plan`, `delivery_scheduled_at`). Quando il ristoratore chiede lo stato, Nora puo recuperare fino a tre promemoria gia scaduti rimasti `queued`/`failed`, filtrati per `restaurant_id`, usando lo stesso runner server-side. Non e polling e non sostituisce QStash.
- `N.nora.intent.new-intent-guard.1` chiuso e pushato: `assistant_conversation_continuity.ts` protegge le nuove intenzioni esplicite da continuita errata. Promemoria, navigazione e nuove richieste operative chiare non vengono piu assorbite dal tema precedente.
- `N.nora.intent.priority-lane.1` chiuso e pushato: nuovo `assistant_nora_intent_priority_lane.ts`, agganciato a `3_groq_and_rag.ts`, chiarisce al cervello quando una nuova intenzione esplicita deve vincere su memoria e contesto precedente. Include ordini di servizio: `voglio fare un ordine di servizio` apre/prepara il flusso e chiede solo la consegna mancante, invece di produrre un briefing generico.
- `N.events.quote.service-order-proactivity.1` chiuso e pushato: quando Nora resta su preventivo/evento, `assistant_nora_event_quote_continuity.ts` prepara anche una bozza interna ordine di servizio, collegata al flow e salvabile solo dopo conferma tramite writer esistente.
- `N.events.quote.service-order-draft-update.1` chiuso e pushato: `assistant_service_order_prepare_actions.ts` aggiorna la bozza ordine di servizio pendente se durante il preventivo cambiano data, persone, menu, allergeni, prezzo o note cliente; non crea una nuova bozza e non salva senza conferma.
- `N.events.quote.service-order-tenant-departments-areas.1` chiuso e pushato: bozze ordine di servizio e bozze da preventivo/evento leggono i reparti reali da `ops_departments` e le aree reali da `restaurant_areas`, filtrati per `restaurant_id`, e usano fallback generico solo se il locale non espone reparti o aree leggibili.
- `N.events.quote.engine.v1` chiuso localmente e da controllare: nuovo `assistant_event_quote_engine.ts`, agganciato in `4_operations.ts`, legge `event_inquiries` del tenant per richieste aperte `new/contacted`, prepara quadro preventivi o pacchetto preventivo per una richiesta riconosciuta, con bozza messaggio cliente non inviata, campi mancanti e conferme obbligatorie. Non cambia status, non invia, non crea preventivo ufficiale, non inventa prezzi/allergeni/disponibilita. Se piu richieste combaciano, Nora chiede quale usare invece di scegliere a caso. Il pacchetto legge anche pochi hint da `ops_memory_items`, sempre filtrati per `restaurant_id`, solo come promemoria morbidi su eventi/follow-up/ordine interno/menu-prezzo; non scrive memoria e non trasforma preferenze in regole. Quando seleziona una richiesta precisa prepara anche `serviceOrderPreparedAction` usando reparti tenant e area richiesta, ma il writer salva solo dopo conferma. Il polish corrente resta nel prossimo push corposo, non come micro-push.
- `N.events.quote.runtime-polish.1` chiuso localmente: il motore preventivi ora conserva nel flow le candidate mostrate quando Nora deve disambiguare una richiesta evento; una risposta naturale tipo "la seconda" seleziona la candidata corrispondente dopo nuova lettura tenant-safe delle richieste aperte. Il pacchetto preventivo include priorita operativa, freschezza della richiesta, checklist campi da verificare e prossime mosse consigliate. Nessun invio, cambio stato o creazione automatica.
- `N.phone.step2.integration-apply.1` chiuso e pushato: base Registro Telefonate senza UI, con migration `phone_call_audits`/`phone_call_audit_events`, webhook provider-agnostic, API admin tenant-safe, `restaurant_members` e URL audio firmati server-side. Non e ancora runtime Nora telefonico e non modifica clienti/prenotazioni/eventi automaticamente.
- `N.phone.step2.rls-hardening.1` chiuso e pushato: nuova migration restringe scritture dirette DB sul registro telefonate ai ruoli `owner`, `admin`, `manager`, lasciando `service_role` alle API/webhook server e lettura tenant-safe ai membri.
- `N.phone.step2.runtime-smoke-and-canonical-close.1` chiuso localmente come smoke statico/canonico: `recording_storage_path` del Registro Telefonate e accettato e firmato solo sotto prefisso `<restaurant_id>/...`, senza URL assoluti o traversal. Verificato staticamente: webhook fail-closed senza secret, `call-ended` idempotente, `transcription` 404 se chiamata inesistente, API admin senza `restaurant_id` client, `recording_external_url` non esposto, audio solo firmato e nessun automatismo su clienti/prenotazioni/eventi.
- `N.phone.ui.register.v1` chiuso localmente: nuova pagina `/admin/phone-calls`, accessibile dalla dashboard admin, con elenco chiamate, filtri rapidi, dettaglio, box Nora, cosa fare ora, audio firmato, riepilogo, trascrizione espandibile, dati rilevati, dati mancanti, collegamenti esistenti, timeline audit tenant-scoped e revisione manuale stato. Desktop split-view; mobile lista principale e dettaglio full-screen con action bar sticky. La UI usa solo API admin tenant-safe, non passa `restaurant_id`, non crea clienti/prenotazioni/eventi e non introduce runtime Nora telefonico. `Ignorata` richiede motivo; `Risolta` senza collegamenti richiede nota; `Collegata` richiede collegamento reale.
- `N.phone.bridge.android-test.1` chiuso localmente: nuova route `/api/phone/android-bridge/call-ended` per test passivo con smartphone Android/SIM reale. Il device manda solo token dedicato e dati chiamata; `restaurant_id` viene risolto server-side dal canale telefonico, con env Android solo come fallback test. Salva chiamate senza audio/trascrizione, registra audit, marca perse/rifiutate come `missed_call`, nessuna risposta Nora e nessun automatismo su clienti/prenotazioni/eventi.
- `N.phone.channel-config.v1` chiuso localmente: nuova tabella `restaurant_phone_channels`, API admin `GET/POST /api/admin/phone-channels` e resolver `phone-channel-resolver.server.ts`. Ogni canale telefonico e mappato server-side a un `restaurant_id`, con provider, numero/canale/device, secret hashato e stato `test/active/paused/disabled`; i webhook non devono piu portare `restaurant_id`. Il bridge Android usa questo layer come provider `android_test`, con fallback env solo per bootstrapping/test.
- `N.ops.scheduled-actions.qstash-delivery.1` chiuso e pushato: niente cron frequente; promemoria entro 7 giorni via QStash delayed delivery verso `/api/jobs/scheduled-actions/run-one`; Vercel production/preview contiene QStash Marketplace e produzione ha `APP_BASE_URL`, `SCHEDULED_ACTIONS_SECRET` e Telegram. Checker locale: `scripts/check-reminder-delivery-env.mjs`.
- Fix da verificare sul prossimo deploy: dopo il primo test reale Nora ha salvato il promemoria interno ma QStash ha rifiutato l'aggancio. Il runtime deve usare `QSTASH_URL` del Marketplace se presente e pubblicare a `/v2/publish/<destination-url>` con destinazione pubblica WePAX; log server non sensibili indicano status/reason se QStash rifiuta.
- `W.legacy.inprogress3.concept-recovery.1` chiuso localmente: archivio storico `INPROGRESS3-GPT - Copia.zip` letto solo come fonte concettuale, senza importare codice/file. Guida canonica: `docs/legacy-inprogress3-concept-recovery-v1.md`. Idee recuperabili: Event Quote Engine, Table Stay Timer, Print Center, QR Preview Safe Page, Weather Operational Signals, PWA Staff Mode. Vietato recuperare hardcode, chiavi, tenant-less, restore client-side, localStorage security e JS all-in-one.
- Step aperti principali da non dimenticare: `N.nora.service-orders.actor-audit.1`, `N.nora.service-orders.dispatch-send.1`, `N.sources.official.1`, `N.voice.phone_receptionist.1`, `POS.bridge.foundation.1`, `N.events.quote.engine.v1`, `N.cockpit.table-stay-signals.v1`, `W.ops.print-center.v1`, `N.weather.operational-signals.v1`, `W.staff.pwa-mode.v1`.
- Nota env promemoria: il repo ora censisce `.env.example` e `scripts/check-reminder-delivery-env.mjs`. Produzione Vercel e linkata a `reservios-projects/reservio` e contiene `APP_BASE_URL`, `SCHEDULED_ACTIONS_SECRET`, QStash Marketplace (`QSTASH_TOKEN`, `QSTASH_URL`, signing keys) e Telegram. Se `vercel env pull` scrive `QSTASH_TOKEN=""` in locale, e un placeholder sensibile: verificare con `npx vercel env ls production` e usare il checker locale, che lo riconosce se vede anche le chiavi QStash correlate.

### Canonico 2026-05-15 - Riordini, Reparti e Foglio Acquisti Digitale
- Il link reparto esterno e `/rd/[token]`: serve al reparto per compilare cosa manca.
- Il link acquisti esterno e `/ra/[token]`: deve aprire solo la lista acquisti digitale, non l'admin e non la pagina stampa.
- WhatsApp/Telegram per il foglio acquisti devono inviare solo link `/ra/[token]`. Non devono mandare `/admin/reorders`, `/admin/reorders#purchase-sheet` o `/admin/reorders/print?mode=purchase`.
- `/admin/reorders/print?mode=purchase` e solo stampa intenzionale, non modulo digitale e non link da condividere.
- `/ra/[token]` deve essere essenziale: categorie espandibili, articoli, quantita aggregate, reparti richiedenti, spunta acquistato, note inline, stato aggiornato in tempo reale verso la pagina admin.
- Il foglio acquisti non e storico: mostra solo il giorno/servizio corrente. Storico riordini e storico articolo restano separati.
- La pagina admin `/admin/reorders` e centro di controllo, non destinazione per chi riceve il link su WhatsApp.
- Se il flusso rimanda a tutto il sistema o alla stampa, lo step non e chiuso.

### Canonico 2026-05-13 - Nora File Intelligence
- Fonte aggiornata: `C:\Users\Pc2\Downloads\wepax_nora_file_intelligence_pipeline_2026-05-13_AGGIORNATA.md`
- Repo: `MasterPro-73/reservio`; branch: `main`; tenant test reale: `64291b96-82e5-4c7f-a5d2-4b2a10e06eaf`; timezone: `Europe/Rome`
- Sezione canonica da mantenere: "Nora File Intelligence per Menu Eventi, Menu del Locale, Preventivi, Allegati e Documenti Operativi"
- Stato reale: import file da pagina Menu Eventi, import file da Nora widget, Storage allegati privato, `public.restaurant_files`, libreria allegati, signed download sicuro, cleanup API temporanei scaduti, review page, salvataggio manuale, attach del file originale al menu salvato
- Parsing supportato: PDF, DOCX, XLSX, XLS, CSV, TXT, MD; normalizzazione Excel; classificazione documento; estrazione bozza menu; revisione apribile da Nora; `localStorage` review anche per file semplici; warning DOCX tecnici puliti; estrattore menu allargato per SaaS multi-tenant; primo splitter DOCX compatto ancora da rifinire
- Non dire che il parsing DOCX complesso e definitivo; non dire che Nora distingue perfettamente ogni tipo menu; non dire che Menu del Locale e gia runtime completo
- Runtime pagina Menu Eventi: `/admin/events/menus` -> `POST /api/admin/events/menus/import` -> Storage + `restaurant_files` temporary -> parse/normalize/classify/extract/review -> bozza diretta o `/admin/events/menus/import-review` -> conferma -> `restaurant_event_menus` -> attach file originale
- Runtime Nora widget: allega file -> `POST /api/admin/events/menus/import` -> messaggio Nora + card import -> destinazione eventi con `wepax:event-menu-import-review:v1` e `/admin/events/menus/import-review`, destinazione Menu del Locale con `wepax:restaurant-menu-import-review:v1` e `/admin/menu/import-review` -> salvataggio solo su conferma utente
- Runtime allegati: `/admin/events/files` -> `GET /api/admin/restaurant-files` -> `Apri file` -> `GET /api/admin/restaurant-files/download` -> signed URL breve
- Step chiusi verdi: hardening API menu eventi, parser PDF/DOCX/XLSX/XLS/CSV/TXT/MD, normalizer Excel, classifier, extractor, review builder, choice card import, save helper eventi, edit flow bozza, splitter Excel multi-menu, pagina review, API import, uploader Menu Eventi, salvataggio review grande/singolo, migration `restaurant_files` + bucket, API upload/attach/cleanup/library/download, pagina allegati, pulsante `Apri file`, pulsante allega Nora, messaggio Nora + card import, localStorage review da Nora, warning DOCX puliti, estrattore SaaS multi-tenant, primo splitter DOCX compatto, guard widget import file senza scorciatoia `Vai a Eventi`, splitter righe menu rafforzato su DOCX/PDF/TXT/Excel normalizzati
- Roadmap Menu del Locale aggiornata il 2026-05-15 in `docs/restaurant-menu-local-roadmap-v1.md`.
- `N.menu.local.roadmap.1` e chiuso come disegno architetturale V1: esistono gia `/admin/menu`, `/admin/menu/import-review`, `GET/POST /api/admin/menu`, `restaurant_menus.sections` JSONB, attach `restaurant_files` con `linked_type=restaurant_menu` e primo bridge candidati riordino.
- `N.menu.local.types.1` e chiuso: `lib/restaurant-menu/restaurant-menu-normalize.ts` contiene tipi e normalizzatori condivisi per sezioni/voci/prezzi/allergeni/note, collegati a API, `/admin/menu` e `/admin/menu/import-review`.
- `N.menu.local.api.hardening.1` e chiuso: `GET/PATCH/DELETE /api/admin/menu/[id]`, modifica parziale, archiviazione soft, publish guard e pulizia candidati riordino su archivio.
- `N.menu.local.import.1` e chiuso: `POST /api/admin/menu/import` importa carta/listino verso `/admin/menu/import-review`, con storage privato e uploader Menu del Locale collegato alla route dedicata.
- `N.menu.local.review.polish.1` e chiuso: review Menu del Locale con localStorage dedicato, fallback legacy, update via route dettaglio e testi piu coerenti da ristoratore.
- Menu del Locale non e ancora runtime completo: API/route pubbliche/QR admin sono presenti; restano archiviazione UI completa, rifiniture asset pubblici e workflow Nora completo con salvataggio confermato.
- Decisione V1: mantenere `restaurant_menus.sections` JSONB; tipi, API hardening, import dedicato e review polish sono chiusi prima di nuove migration.
- `N.events.menus.import_review_context_polish.1` e chiuso: review Menu Eventi con destinazione corretta Menu del Locale vs Eventi, localStorage coerente, niente salvataggio di carte/listini nei menu eventi e card Nora senza "revisione grande" dove non serve.
- `N.menu.local.public.plan.1` e chiuso: piano pubblicazione/QR fail-closed in `docs/restaurant-menu-publication-plan-v1.md`; un menu non e pubblico solo perche esiste, serve azione esplicita e `publication_status='published'`.
- `N.menu.local.public.schema.1` e chiuso: migration campi pubblicazione, token, slug, audit e `public_version`; normalizzatore/API admin leggono i campi; archiviazione porta anche `publication_status='archived'`; nessun runtime pubblico aggiunto.
- Priorita 1 `N.menu.local.public.actions.1` chiusa localmente: API admin check/ready/publish/pause/token con checklist fail-closed gia presenti e verificate staticamente nel repo reale.
- Pattern da tenere nel disegno futuro: menu aggiornabile in tempo reale, QR pubblico, link condivisibile, foto, allergeni strutturati, lingue/traduzioni, sezioni multiple, disponibilita, nascondi/mostra voce, prezzi multipli, varianti, stampa, menu stagionali, pranzo/cena/asporto, vini, cocktail, caffetteria, dessert, bambini e Nora per modifiche rapide.
- Menu Intelligence Layer futuro: WePAX deve trattare il menu come archivio operativo vivo, non come solo QR. Schede piatto con ingredienti, allergeni suggeriti/confermati, prezzo, food cost, margine, foto e traduzioni; Nora puo aiutare a creare/modificare, ma prezzo, allergeni, pubblicazione e visibilita cliente richiedono conferma.
- Benchmark prodotto `N.menu.local.product_benchmark.1`: Menumal e prodotti simili solo come ispirazione di pattern, senza copiare UI, testi, brand, codice o struttura.
- Priorita 2 `N.events.files.cleanup_job.1` chiusa localmente: job protetto da `SCHEDULED_ACTIONS_SECRET`/`CRON_SECRET` in `app/api/jobs/restaurant-files/cleanup/route.ts`, batch piccolo, solo `temporary` scaduti, report finale.
- Priorita 3 `N.events.files.cleanup_ui.1` chiusa localmente: `/admin/events/files` ha controllo scaduti e pulizia reale; enforcement ruolo owner/admin/manager resta lato API.
- `N.events.menus.import.use_for_quote.1` chiuso localmente: Nora puo usare un menu evento importato/salvato per aprire una bozza preventivo nel builder Eventi; il gestore libreria menu passa prima del motore preventivi generico sulle frasi menu-specifiche, seleziona fail-closed se piu menu combaciano e mantiene `builderTarget` nel flow. Nessun preventivo ufficiale o invio cliente viene creato: prezzo, disponibilita, allergeni e menu cliente restano da confermare.
- `N.events.menus.import.rewrite.1` chiuso localmente: nuovo `assistant_event_menu_rewrite.ts`, agganciato in `4_operations.ts`, prepara versioni cliente, email, WhatsApp, interna/staff e stampabile da `restaurant_event_menus` tenant-safe. Usa il menu gia selezionato nel flow o match per nome; se piu menu combaciano chiede scelta numerica. Non invia WhatsApp/email, non crea preventivi ufficiali e lascia prezzo, disponibilita e allergeni da confermare.
- `N.events.menus.import.memory.1` chiuso localmente: migration `20260527120000_ops_memory_event_menu_file_kinds.sql` e helper `event-menu-operational-memory.server.ts` aggiungono memoria operativa tenant-safe e soft-fail per import/salvataggi Menu Eventi e Menu del Locale, uso menu per bozza preventivo, riscritture, Excel multi-menu, attach file e cleanup temporanei. Scrive solo eventi operativi con `restaurant_id`, dedup e `visibility=ops`; non salva dati cliente inutili e non fa promesse visibili di memoria al ristoratore.
- Coperto localmente dentro `N.nora.intent.priority-lane.1`: frasi come "voglio fare un ordine di servizio" colpiscono il flusso deterministico ordini di servizio e chiedono la consegna mancante, non un briefing lungo.
- `N.nora.voice.human_cleanup.1` e chiuso; resta lavoro futuro su singole risposte strane o flussi che devono agire di piu, ma non come sospeso dello step finale voice guard.
- `N.nora.memory.answer-continuity.1` chiuso: guardiano preventivi/eventi in `assistant_nora_event_quote_continuity.ts`, agganciato a `4_operations.ts` e `3_groq_and_rag.ts`. Quando il titolare continua con frasi brevi su un preventivo, Nora resta su cliente/evento/preventivo, non scivola su food cost generico, riporta alla bozza/builder evento se presente e distingue sempre preparato/da confermare/invio non eseguito.
- `N.nora.chat-provider-router.1` chiuso: router provider chat in `assistant_chat_provider_router.ts`, usato da `3_groq_and_rag.ts`. Ordine configurabile con `NORA_CHAT_PROVIDER_ORDER`, default `groq,gemini`; Groq usa `GROQ_API_KEY`, Gemini usa `GEMINI_API_KEY` o `GOOGLE_API_KEY`. Nessuna promessa di costo zero nel codice: Nora prova solo provider configurati, passa al successivo se uno fallisce e torna ai fallback locali se nessun provider e disponibile.
- `N.nora.provider-style-learning.1` chiuso: Nora distilla dai provider chat solo pattern astratti di stile/lingua/struttura risposta tramite `assistant_nora_provider_learning.ts` e li salva in `ops_memory_items` come `nora_style_preference` solo se tenant-safe, deduplicati e verificati. Non salva testo grezzo provider, prompt, dati cliente, norme, allergeni, prezzi, pagamenti, HACCP, CCNL, food cost o decisioni operative; non annuncia al ristoratore di aver imparato da un provider.
- Menu del Locale: `/admin/menu` e `/admin/menu/import-review` sono gia presenti; tipi menu reali V1: `food`, `tasting`, `daily`, `wine`, `cocktail`, `beverage`, `dessert`, `price_list`, `custom`; V2 futura possibile con `restaurant_menu_collections`, `restaurant_menu_sections`, `restaurant_menu_items`, `restaurant_menu_item_prices`, `restaurant_menu_item_allergens`, `restaurant_menu_imports`, `restaurant_menu_publications`.
- Frase Nora futura consentita: "Questo non sembra un menu eventi: sembra la carta del locale. Ti propongo di salvarla nel Menu del Locale."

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
- Nora aggancia ora alla bussola temporale anche una priorita persistente viva, quando la memoria tenant-safe gia caricata mostra evento, staff/copertura, riordino/scorte, consegna a reparto, passaggio consegne o prossimo turno
- questa priorita persistente entra come `PRIORITA_PERSISTENTE_VIVA` e resta fail-closed: se il segnale non c'e, Nora non inventa futuro operativo
- meta/log espongono `noraTemporalPersistentPriorityKind`, `noraTemporalPersistentPriorityLine`, `noraTemporalPersistentPriorityNextLine`
- la memoria DB caricata da Nora ora include anche un carryover operativo breve per kind persistenti: eventi confermati, ordini staff, riordini, handover, follow-up HACCP, chiusure e debrief
- il carryover guarda da 2 giorni prima a 21 giorni dopo la data servizio, resta filtrato per tenant e fallisce senza rompere la risposta
- Nora riceve ora anche una policy decisionale per priorita persistenti: `close_now`, `keep_under_watch`, `handover`, `schedule`, `background`
- questa policy entra come `NORA_PERSISTENT_OPERATIONAL_DECISION` e serve a far decidere a Nora se chiudere, presidiare, lasciare in consegna, programmare o tenere sullo sfondo
- Nora produce ora anche un candidato memoria per decisioni persistenti forti, tramite `NORA_PERSISTENT_OPERATIONAL_MEMORY_CANDIDATE`
- in `N.memory.8` il candidato non scriveva ancora DB e Nora non doveva dire all'utente che qualcosa era stato salvato
- il candidato memoria ora espone `confidence` e spegne i `keep_under_watch` senza intento esplicito di continuita/futuro
- Nora scrive ora davvero in `ops_memory_items` solo candidati high/medium, con dedupe stabile e soft-fail
- il salvataggio reale passa da `assistant_persistent_operational_memory_write.ts` e non deve rompere la risposta Nora in caso di errore
- il nuovo kind `nora_persistent_operational_decision` rientra nel carryover memoria, cosi Nora puo rivedere decisioni operative salvate nei turni successivi
- `nora_persistent_operational_decision` ora viene trattato come continuita operativa vera, non come storico generico del giorno
- la bussola temporale recupera il dominio della decisione Nora salvata da `evidence.priority_kind`
- meta/log mostrano quando una priorita persistente arriva da memoria Nora gia salvata
- Nora puo confermare all'utente una memoria lasciata viva solo dopo esito reale `saved=true` e `verified=true`
- duplicate, skipped, warning o write_failed non devono mai produrre promessa visibile di salvataggio
- meta/log espongono ora un contract di verifica per salvataggio, duplicato, skip e fail-soft della memoria Nora
- la memoria persistente Nora viene verificata dopo write o dedupe rileggendo `ops_memory_items` con `restaurant_id + dedup_key`
- meta/log espongono anche esito verifica, motivo, kind, data servizio e titolo riletti
- Nora riceve ora una regia conversazionale esplicita per scegliere se guidare, ragionare con l'utente, chiedere un chiarimento, spiegare, riordinare il caos o leggere il ristorante tenant come sistema
- `NORA_CONVERSATIONAL_INTELLIGENCE` entra nell'emisfero destro e deve farla interloquire come presenza intelligente, non solo rispondere bene
- Nora riceve ora anche few-shot conversazionali WePAX scelti per messaggio e postura: strategia locale, ragionamento col titolare, crisi di turno, spiegazione pratica, chiarimento singolo, comando operativo e cliente difficile
- `ESEMPI_CONVERSAZIONALI_NORA_WEPAX` entra nel payload dell'emisfero destro prima degli esempi hospitality classici
- Nora riceve ora anche un core pratico di ristorazione generale oltre sala/hospitality: cucina/pass, menu, margini, food cost, scorte, staff, eventi, delivery, reputazione, briefing, handover e formazione
- `CONOSCENZA_OPERATIVA_RISTORANTE_WEPAX` entra nel payload dell'emisfero destro solo quando la richiesta riguarda davvero mestiere ristorativo
- questo sapere resta subordinato a dati WePAX, standard del locale, memoria e segnali live, e non deve inventare normativa, CCNL, obblighi HACCP o procedure ufficiali
- Nora riceve ora anche una regia di convergenza tenant: live/Director, standard del locale e memoria operativa prevalgono sul sapere ristorativo generale
- `NORA_TENANT_RESTAURANT_CONVERGENCE` entra nel payload quando serve atterrare il sapere sul singolo locale
- Nora riceve ora anche un governo fonti ristorative: mestiere stabile, procedura tenant, fonte richiesta o fonte disponibile
- `NORA_RESTAURANT_SOURCE_GOVERNANCE` entra nel payload per impedire che Nora presenti pratica generale come normativa o procedura ufficiale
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
- `app/api/assistant_v7/assistant_restaurant_operations_core.ts`
- `app/api/assistant_v7/assistant_restaurant_operations_router.ts`
- `app/api/assistant_v7/3_groq_and_rag.ts`
- `app/api/assistant_v7/4_operations.ts`
- `components/AssistantWidget.tsx`
- `docs/nora-operational-master.md`
- `docs/nora-brain-ai-continuity.md`

### Prossimo focus consigliato
- prossimo step operativo consigliato: Event Quote polish runtime oppure collegamenti manuali piu ricchi nel Registro Telefonate, perche `N.menu.local.public.actions.1` risulta gia chiuso nel repo reale e `N.phone.ui.register.v1` e chiuso localmente.
- contesto Menu del Locale: le API admin check/ready/publish/pause/token, route pubbliche e QR admin sono gia presenti; non duplicarle.
- metodo se si torna sul Menu: partire da `docs/restaurant-menu-publication-plan-v1.md`, poi leggere `restaurant_menus`, `lib/restaurant-menu/restaurant-menu-normalize.ts`, `app/api/admin/menu/[id]/route.ts` e le route publication reali.
- dopo: controlli mirati sui file toccati, poi `npm run typecheck`, poi `npm run build`, poi commit/push solo con verde e conferma
- poi: cleanup file job/UI, `N.menu.local.public.actions.1` e UI Registro Telefonate sono gia chiusi localmente; scegliere Event Quote polish runtime o rifinitura Registro Telefonate solo se emerge un dettaglio reale.
- non riaprire sezioni gia chiuse se non c'e un bug reale

### Istruzione operativa per il prossimo terminale
- rileggi prima i tre canonici aggiornati:
- `docs/nora-operational-master.md`
- `docs/nora-brain-ai-continuity.md`
- `docs/nora-prompt-unico-continuazione.md`
- poi rileggi solo i file chiave vivi
- verifica cosa esiste gia davvero
- scegli uno step serio utile e chiudilo end-to-end
- prompt operativo da tenere vivo: Nora deve rispondere sempre come AI proprietaria del ristorante che tiene insieme breve termine, presente del turno e futuro utile; non basta rispondere al messaggio isolato
- non riaprire `N.arch.1` adesso: il prossimo passo reale e Event Quote polish runtime o rifinitura Registro Telefonate basata su prova reale.
- prossimo focus consigliato:
- Event Quote polish runtime oppure rifinitura Registro Telefonate da prova reale
- non duplicare le API pubblicazione Menu del Locale gia presenti
- tenere protetta la separazione Menu del Locale / Menu Eventi / Preventivi
- non ampliare davvero le fonti ufficiali prima di una fase dedicata
- mantenere fail-closed, tenant-safe, deterministic-first
- non toccare home marketing, routing host-aware, login, middleware o admin salvo richiesta esplicita
- aggiorna sempre:
- `docs/nora-operational-master.md`
- `docs/nora-brain-ai-continuity.md`
- `docs/nora-prompt-unico-continuazione.md`
- questo file di prompt unico di continuazione

### Prompt pronto per ripartire
Riparti su WePAX / Reservio in `main`.

Prima di toccare codice, rileggi come canonici aggiornati:
- `docs/nora-operational-master.md`
- `docs/nora-brain-ai-continuity.md`
- `docs/nora-prompt-unico-continuazione.md`

Contesto fisso:
- tenant test: `64291b96-82e5-4c7f-a5d2-4b2a10e06eaf`
- timezone: `Europe/Rome`
- ultimo commit Nora pushato noto: `b2ba0f4`
- ultimo commit main noto al passaggio: `0c38f15`
- quadro strategico globale: `C:\Users\Pc2\Downloads\WEPAX_Quadro_Strategico_Unico_V3_2026-04-21.docx`

Direzione viva:
- Nora non deve sembrare un chatbot generico
- Nora deve diventare AI proprietaria WePAX del singolo ristorante
- linguaggio da ristoratore
- fail-closed, tenant-safe, deterministic-first
- Nora deve ragionare su breve termine, presente del turno e futuro utile

Stato reale da assumere come base:
- aggiornamento dominante 2026-05-13: File Intelligence reale per Menu Eventi, allegati e Nora widget; questo supera i vecchi focus come prossimo step operativo
- se ci sono indicazioni storiche successive su memoria/voce/restaurant, tenerle come storico gia chiuso o backlog, non come prossimo step
- prossimo step reale consigliato: Event Quote polish runtime oppure rifinitura Registro Telefonate da prova reale; `N.menu.local.public.actions.1` e gia presente e chiuso nel repo reale
- la pipeline File Intelligence e reale ma non definitiva: DOCX complessi ancora da rifinire, classificazione menu non perfetta, Menu del Locale non ancora runtime completo
- `N.arch.1` resta fermo volutamente
- `N.memory.5` ha promosso rischi forti del day context nel grounding operativo
- `N.memory.6` ha distinto `reinforcement` e `turn_regia`
- `N.brain.2` ha introdotto `NORA_TEMPORAL_OPERATIONAL_INTELLIGENCE`
- `N.brain.3` ha collegato priorita persistenti vive al futuro utile di Nora
- `N.memory.7` ha aggiunto un carryover DB breve per memoria persistente operativa
- `N.brain.4` ha introdotto la policy decisionale sulle priorita persistenti
- `N.memory.8` ha introdotto candidati memoria per decisioni persistenti, senza scrittura DB automatica
- `N.memory.8.check` ha calibrato i candidati con confidence e gate piu stretto
- `N.memory.9` ha introdotto la scrittura DB reale dei candidati high/medium, deduplicata e soft-fail
- `N.memory.10` ha spostato il recupero delle decisioni Nora salvate nella continuita operativa vera
- `N.memory.11` ha introdotto conferma utente solo dopo salvataggio memoria riuscito
- `N.memory.12` ha introdotto contract meta/log per testare conferma, duplicate, skip e fail-soft
- `N.memory.13` ha introdotto verifica post-write/read-after-dedupe prima di considerare recuperabile una memoria persistente
- `N.conversation.1` ha introdotto regia conversazionale deterministica per scegliere come Nora deve interloquire
- `N.conversation.2` ha introdotto few-shot conversazionali WePAX selezionati per postura e messaggio
- `N.restaurant.1` ha introdotto sapere operativo ristorazione generale oltre hospitality/sala, subordinato a dati WePAX e tenant
- `N.tenant.1` ha introdotto la regia di convergenza tenant tra live, standard, memoria e sapere generale
- `N.restaurant.2` ha introdotto il governo fonti per sapere ristorativo, procedure tenant e temi regolati
- `N.restaurant.3` ha introdotto una registry controllata sopra `ai_docs`, standard/procedure tenant e core interno di mestiere stabile, senza scraping o import massivo
- `N.restaurant.3.check` ha introdotto audit deterministic-first della registry: stabile non citabile, regolato senza fonte fail-closed, procedure tenant separate
- `N.arch.guard.1` ha spostato la mappatura meta/log dell'emisfero destro fuori da `3_groq_and_rag.ts`, usando builder dedicati nel runtime
- `N.restaurant.4` ha introdotto una policy di risposta fonti: source-backed solo con fonti citabili adeguate, temi regolati fail-closed se manca fonte regolata citabile
- `N.restaurant.4.check` ha introdotto audit deterministic-first della policy fonti: fail-closed regolato, source-backed citabile, stable practice non citabile, procedura tenant non normativa
- `N.restaurant.5` ha introdotto un detector condiviso per topic regolati ristorativi: allergeni/intolleranze, tracciabilita, scadenze, catena del freddo, temperature, contaminazione, privacy/GDPR, CCNL e obblighi
- `N.restaurant.6` ha introdotto un routing operativo per temi regolati: figure da coinvolgere, presidio immediato, evidenze da preparare e divieto di trattare consulenti/autorita come fonti inventate
- `N.restaurant.6.check` ha introdotto audit deterministic-first del routing regolato: celiaco/glutine, frigo, lotto, CCNL, privacy e NAS/ASL sono scenari verificabili nei meta/log
- `N.restaurant.7` ha introdotto un playbook di risposta regolata: Nora apre dal presidio, poi verifica/fonte/procedura, figura competente, evidenze e prossima mossa
- `N.restaurant.7.check` ha introdotto audit deterministic-first del playbook: fail-closed utile, procedura tenant non normativa, fonti solo da payload e disciplina domande
- `N.restaurant.8` ha introdotto un probe end-to-end della catena regolata: detector, governance fonti, registry, policy, advisor, playbook e audit componenti devono restare coerenti
- `N.restaurant.8.live` ha introdotto un live probe multi-caso della catena regolata: allergeni/intolleranze/glutine/celiachia/lattosio, tracciabilita/lotti/etichette/schede prodotto, scadenze/shelf life/catena del freddo/temperature/decongelamento/contaminazione, privacy/GDPR, CCNL e ASL/NAS restano osservabili prima di ampliare le fonti
- `Guide.global.1` ha riallineato le guide al quadro strategico WePAX globale: Enterprise 2030, Director 2050, sospesi Front of House, Operations/Service/HACCP, AI Docs, Memory/Forecast e moduli futuri
- `N.restaurant.9` ha introdotto un contratto finale di risposta regolata: no greenlight senza fonte, owner/evidenze, procedure tenant non normative, source-backed solo da payload e voce da ristoratore
- `N.restaurant.9.check` ha introdotto un probe del contratto finale: verifica regolato senza fonte, procedura tenant, source-backed regolato e mestiere stabile prima della risposta finale
- `N.restaurant.10` ha introdotto una rehearsal della risposta finale regolata: prove concrete, vive e fail-closed per allergeni, tracciabilita, freddo/scadenze, privacy, CCNL e controlli ufficiali senza fonte citabile
- `N.human.1` ha introdotto una mossa conversazionale umana: Nora sceglie come aprire, prende posizione, fa al massimo una domanda bloccante, evita tono chatbot e struttura richieste CCNL/food cost senza inventare fonti, aliquote o prezzi
- `N.human.2` ha introdotto una rehearsal della risposta umana: esempi concreti di apertura viva, prossima mossa, output utile e frasi vietate su strategia locale, CCNL/costo lavoro multi-livello, menu/food cost, allergeni, planning staff basato su dati WePAX e comando operativo
- `N.human.rhythm.1` ha introdotto `assistant_nora_conversation_rhythm.ts`: Nora sceglie la cadenza viva della risposta (breve-azione, ragionamento-scelta, una domanda-poi decisione, riordino calmo, memoria-applicazione, spiegazione con esempio di servizio)
- `N.human.rhythm.1` entra nei prompt dell'emisfero destro e nei meta/log senza modificare `3_groq_and_rag.ts`; blocca formule da assistente generico, familiarita inventata e domande finte
- `N.memory.restaurant.1` ha introdotto `assistant_nora_restaurant_working_memory.ts`: Nora puo leggere pattern ricorrenti gia presenti nella memoria operativa del locale e usarli come segnali morbidi su come quel ristorante sta lavorando
- `N.memory.restaurant.1` entra nei prompt dell'emisfero destro e nei meta/log senza modificare `3_groq_and_rag.ts`; usa solo evidenze reali, richiede almeno due segnali coerenti per tema, e vieta di trasformare segnali deboli in abitudini inventate
- `N.memory.preferences.1` ha introdotto `assistant_nora_restaurant_operating_preferences.ts`: Nora puo leggere preferenze operative ricorrenti gia visibili nelle decisioni e memorie del locale, come proprietario chiaro, prossimo controllo, passaggio consegne, coperture, riordini ed eventi
- `N.memory.preferences.1` entra nei prompt dell'emisfero destro e nei meta/log senza modificare `3_groq_and_rag.ts`; usa solo tracce ripetute in memoria, richiede almeno due segnali coerenti per tema, e vieta di irrigidire o inventare procedure del locale
- `N.memory.decisions.1` ha introdotto `assistant_nora_restaurant_decision_continuity.ts`: Nora puo leggere come il locale si porta dietro le decisioni vive tra adesso, turno dopo e prossima verifica, con proprietario, checkpoint e punti aperti leggibili
- `N.memory.decisions.1` entra nei prompt dell'emisfero destro e nei meta/log senza modificare `3_groq_and_rag.ts`; usa solo decisioni e memorie gia emerse, richiede almeno due segnali coerenti per tema, e vieta di inventare nuove priorita o responsabilita
- `N.human.tone.1` ha ripulito il linguaggio utente piu esposto: capability answers, fallback di pagina e risposte generiche devono suonare vive, corte e naturali; niente frasi da framework, niente dashboard che parla, niente inglesismi tecnici gratuiti
- `N.human.tone.2` ha ripulito anche il primo contatto piu visibile: help senza LLM, smalltalk, capability meta, fallback generico, fallback Director/Cockpit e quick action `/admin`
- obiettivo chiuso nello step: Nora deve attaccare piu dal punto operativo e meno da formule tipo `posso aiutarti su...`, `dashboard` o spiegazioni meta sul manuale
- file toccati nello step: `app/api/assistant_v7/assistant_groq_fallback_helpers.ts`, `app/api/assistant_v7/assistant_meta_capability.ts`, `components/AssistantWidget.tsx`
- `N.human.tone.3` ha ripulito un secondo strato di superfici visibili: widget fallback su dashboard/cockpit, fallback Cockpit live server-side e testi prenotazioni di conferma, errore e doppione
- obiettivo chiuso nello step: meno frasi da pannello o backoffice (`analisi cockpit`, `registrata nel sistema`, formulazioni rigide da selezione/annullo), piu voce corta e locale nei messaggi di supporto
- file toccati nello step: `components/assistant-widget/text-helpers.ts`, `app/api/assistant_v7/route.ts`, `app/api/assistant_v7/reservations/formatters.ts`, `app/api/assistant_v7/reservations/flows.ts`
- correzione pratica successiva: eliminare anche espressioni rigide o da schema mentale Nora tipo `collo di bottiglia`, `quadro operativo aperto`, `direttrice operativa digitale` quando nella voce utente suonano artificiali
- linea viva confermata: Nora deve parlare come una persona capace dentro il locale, non come un sistema che descrive il proprio framework
- `N.human.stress.1` ha introdotto `assistant_nora_stress_posture.ts`: Nora regge meglio stress, parolacce e tono duro del locale senza moralizzare, senza fare la vittima e senza scadere in volgarita da scena
- `N.human.stress.1` entra nell'emisfero destro e nei meta/log senza toccare `3_groq_and_rag.ts`; Nora distingue pressione di servizio, lessico ruvido da ristorazione vera e attacco personale, e resta sempre sul punto operativo
- detector monte rinforzati: `assistant_interlocutor_adaptation.ts` e `assistant_guidance_distress.ts` leggono meglio espressioni reali come `siamo in merda`, `non siamo allineati`, `non ti incazzare` e `cliente rompicoglioni`
- `N.human.voice.local.1` ha introdotto `assistant_nora_local_voice.ts`: Nora puo assorbire il lessico vero del singolo locale solo se quel linguaggio esiste gia in memoria e torna piu volte
- `N.human.voice.local.1` entra nell'emisfero destro e nei meta/log senza toccare `3_groq_and_rag.ts`; registri ammessi e morbidi: allineamento, casino del servizio, cliente difficile, calma sotto pressione
- guardrail vivi: niente macchietta, niente volgarita gratuita, niente trascinamento di questa voce su clienti o messaggi delicati; `assistant_nora_human_response_moves.ts` la usa solo quando il contesto lo regge
- `N.learning.soft.1` ha introdotto `assistant_nora_restaurant_learning_hints.ts`: Nora inizia a leggere anche cosa tende a funzionare meglio nel locale, usando solo memoria di lavoro, preferenze operative e continuita delle decisioni gia vive
- `N.learning.soft.1` entra nell'emisfero destro e nei meta/log senza DB nuovo e senza toccare `3_groq_and_rag.ts`; hint morbidi ammessi: proprietario + checkpoint chiari, squadra rimessa in asse presto, riordini visibili, eventi preparati prima, punti HACCP chiusi in fretta
- non e ancora apprendimento da esito finale: e una corsia intermedia che rende Nora piu proprietaria del locale prima di aprire il learning loop vero
- rifinitura pratica subito dopo: questi hint locali pesano ora anche nella `next move` e nel ritmo finale della risposta, quindi Nora non li porta solo nei meta ma li usa di piu nella chiusura operativa quando coerenti
- rifinitura pratica successiva: questi hint locali pesano ora anche in `assistant_nora_human_response_moves.ts`, quindi Nora puo aprire, chiedere e impostare la manovra gia in modo piu coerente con il modo in cui quel locale tende a lavorare meglio
- `N.human.tone.4` ha ripulito anche la rifinitura finale grounded in `assistant_operational_answer_shaping.ts`: meno formule stock tipo `la priorita adesso e`, `il primo punto da tenere in mano bene`, `fai cosi` e `impostazione immediata`, piu chiusure e passaggi brevi da parlato naturale
- `N.human.tone.5` ha ripulito anche il grounding operativo in `assistant_operational_answer_grounding.ts`: meno `subito dopo`, `quadro generale` e frasi da controllo rigido, piu passaggi naturali da servizio vivo come `poi`, `guarda`, `torna su` e `lascia chiaro`
- rifinitura pratica subito dopo: nello stesso grounding operativo sono state alleggerite anche le ragioni e le prossime mosse base, con meno parole come `presidiare` o `criticita piu visibile` e piu parlato naturale tipo `tenere d'occhio`, `parti da`, `guarda`, `prendi in mano`
- `N.human.tone.6` ha ripulito fallback e messaggio di provider mancante: `assistant_groq_fallback_helpers.ts` e `3_groq_and_rag.ts` parlano meno di motore/modalita/anomalia e piu di cosa Nora puo ancora fare per aiutare il locale in quel momento
- `N.human.tone.7` ha ripulito altri testi visibili su prenotazioni e accessi: meno `provider`, `record`, `accessi al sistema`, `anomalia`; piu lingua semplice da ristoratore, senza cambiare logica o dati
- `N.voice.1` ha introdotto il profilo voce `nora_italian_warm_serious` in `lib/voice/localVoiceRuntime.ts`: preferenza per voci italiane femminili/neural, parlato piu lento, piu caldo e piu serio sui runtime browser/local
- `N.voice.2` ha introdotto selettore voce per dispositivo nel widget: voci disponibili dal browser, scelta manuale, prova voce e salvataggio locale senza costi API
- correzione pratica successiva: se il browser ha `Google italiano`, Nora propone solo quella e non mostra piu le altre voci locali peggiori
- `N.data.1` ha introdotto un contratto data-first/source-governed: planning staff legge prima prenotazioni/coperti/eventi/ruoli/memoria WePAX, CCNL/costo lavoro richiede fonti o procedure governate, food cost calcola solo da input o dati tenant reali
- `N.truth.1` ha introdotto un contratto generale verita/provenance: Nora risponde su dati/fonti reali, distingue noto/mancante/ipotesi, non inventa fonti o numeri e non si ferma a "non lo so" senza percorso di recupero
- `N.apprentice.1` ha introdotto una palestra di ragionamento ristorativo: scenari selezionati su servizio/pass, menu/margine, staff, fornitori, cliente, eventi, HACCP, CCNL/costo lavoro governato e caos del titolare
- `N.apprentice.2` ha introdotto una rehearsal proprietaria dei casi reali da titolare: servizio pieno/pass bloccato, taglio menu, staff/planning, costo assunzione a qualunque livello, food cost/prezzo piatto, cliente arrabbiato, evento da 40 persone e frigo/scadenza/allergene senza fonte
- `N.owner.1` ha introdotto un contratto finale di risposta operativa da titolare: apertura con posizione, noto/mancante, domanda bloccante, prossima mossa, output utile e divieti osservabili
- `N.owner.2` ha introdotto un probe deterministic-first del contratto owner: 10 casi da titolare verificano servizio/pass, menu, staff, fornitore, cliente, evento, costo lavoro, food cost, HACCP/allergene e caos operativo
- `N.owner.2` ha corretto la precedenza del contratto owner quando piu scenari competono: staff/menu/evento/fornitore/cliente/caos non devono cadere nel modo generico `service_regia`
- `N.fallback.owner.1` ha corretto i fallback emersi nello scambio reale Nora/titolare: assunzioni/costo lavoro, food cost/menu, turni/staff, domanda su cosa puo fare il motore avanzato e follow-up corto "oggi" dopo turni
- `N.fallback.owner.1` impedisce al fallback docs "contenuto aperto" di prevalere su richieste da ristoratore quando il motore avanzato non risponde; CCNL resta fail-closed e food cost resta data-first
- verifica comportamentale eseguita: "assunzioni" -> `capability_labor`, "food cost" -> `capability_food_cost`, "motore avanzato su cosa puo rispondere" -> `capability_general`, fallback food cost non-docs, "oggi" dopo turni -> planning di oggi
- `N.fallback.owner.2` ha corretto il caso "quanto mi costa assumere un 4 livello? / ok preparalo / chef de rang 4 livello 40 ore / ok preparala": Nora prepara una scheda assunzione con dati presi, dati mancanti, tabella e prossima mossa
- `N.fallback.owner.2` evita linguaggio tecnico da sviluppatore nel fallback owner e non cita il motore avanzato quando deve parlare al ristoratore
- `N.fallback.owner.2` resta fail-closed: senza paga base/tabella CCNL o dato del consulente non inventa costo azienda, netto, contributi, 13a/14a, TFR o prova
- `N.sources.official.1` ha introdotto schema e seed governati per fonti lavoro/CCNL: fonti madri, livelli CCNL, aziende minori, extra/surroga, parametri costo e reference cases
- tutti i seed di `N.sources.official.1` sono `draft` e non citabili; Nora legge solo viste `reviewed` + `citable=true`
- le migrazioni `N.sources.official.1` sono state applicate anche su Supabase remoto con `npx supabase db push --include-all`
- nuovo doc vivo: `docs/nora-governed-labor-sources.md`, con ordine import, path storage PDF e regole per stima orientativa/costo preciso consulente
- `N.labor.cost.1` ha introdotto il workbench costo assunzione: Nora rileva ruolo/livello/ore/famiglia contrattuale, prepara scheda vera, non usa draft come verita e calcola solo con fonti/parametri governati
- nuovo helper vivo: `app/api/assistant_v7/assistant_nora_labor_cost_workbench.ts`
- `assistant_right_hemisphere_runtime.ts` espone `noraLaborCostWorkbench*` in prompt/meta/log senza ingrandire `3_groq_and_rag.ts`
- `assistant_groq_fallback_helpers.ts` ora prepara una scheda assunzione piu concreta e promette stima orientativa mensile/annua solo quando paga/lordo e parametri sono governati, con scostamenti possibili e consulente per il dato preciso
- controllo mirato eseguito: `npx eslint app/api/assistant_v7/assistant_nora_labor_cost_workbench.ts app/api/assistant_v7/assistant_right_hemisphere_runtime.ts app/api/assistant_v7/assistant_groq_fallback_helpers.ts --max-warnings=0`
- `N.sources.review.1` prepara la review minima delle fonti FIPE caricate nello storage: rinnovo e tabelle reviewed/citable, allegati reviewed/non-citable, righe livello e parametri costo ancora chiusi
- nuova migration viva: `supabase/migrations/202630012043_review_fipe_labor_sources.sql`
- `docs/nora-governed-labor-sources.md` documenta ora l'ordine import e la separazione tra fonte PDF reviewed e righe strutturate ancora draft
- `N.labor.levels.review.1` prepara la review delle righe tabella generale FIPE: 50 righe `labor_ccnl_levels` general reviewed dopo controllo fonte, count e somma base/contingenza/totale
- nuova migration viva: `supabase/migrations/202630012044_review_fipe_general_ccnl_levels.sql`
- aziende minori, extra/surroga, parametri costo, costo azienda e netto lavoratore restano fuori finche non avranno parametri governati
- `N.labor.params.1` estende `labor_cost_parameters` per costo azienda e netto lavoratore senza seminare numeri: scope calcolo, mensilita, ore, contributo lavoratore, metodo fiscale, addizionali, detrazioni, assunzioni, esclusioni, precisione e review consulente
- nuova migration viva: `supabase/migrations/202630012045_labor_cost_net_parameters_contract.sql`
- nuovo brief GPT/consulente: `docs/nora-labor-params-gpt-brief.md`
- `N.labor.negotiation.1` introduce una corsia distinta per il colloquio di assunzione: Nora deve poter dare fasce realistiche di netto e costo azienda utili alla trattativa, senza spacciarle per cedolino definitivo
- nuova migration viva: `supabase/migrations/202630012046_labor_interview_bands_schema.sql`
- nuova tabella `labor_interview_bands`: livello, ore, lordo tabellare, netto low/mid/high, costo azienda low/mid/high, scostamenti attesi, confidence, frase da dire al candidato e limite da non promettere
- nuova vista `v_nora_labor_interview_bands`: Nora legge solo righe `reviewed`, `use_context='interview'` e confidence `practice_band`, `governed_estimate` o `consultant_validated`
- nuovo brief GPT: `docs/nora-labor-interview-bands-gpt-brief.md`, per normalizzare le fasce colloquio candidate prima dell'import
- il pack GPT `WePAX_Fasce_Colloquio_Pubblici_Esercizi_Candidate_Pack.zip` e utile ma non va importato com'e: va allineato a `valid_from=2025-06-01`, `valid_to=2026-05-31`, `source_key=SRC-FIPE-TAB-2024`, livelli minuscoli `qa/qb`, frasi WePAX e `review_status=draft`
- il pack GPT normalizzato `WePAX_N_labor_negotiation_1_import_ready_pack.zip` e stato controllato e convertito in seed migration: `supabase/migrations/202630012047_seed_labor_interview_bands_candidate.sql`
- il seed importa 30 righe `draft/candidate`: livelli `qa/qb/1/2/3/4/5/6s/6/7`, ore `20/30/40`, fonte `SRC-FIPE-TAB-2024`, finestra `2025-06-01` -> `2026-05-31`
- controllo locale seed: JSON assumptions valido, `band_key` unici, low/mid/high ordinati; campione livello 4 full time con lordo `1652.69`
- verifica Supabase ricevuta: 30 righe `draft/candidate`; livello 4 presente su 20/30/40 ore con lordo `826.35`, `1239.52`, `1652.69`
- nuova migration promotion: `supabase/migrations/202630012048_review_labor_interview_bands_practice.sql`
- la promotion aggiorna a `reviewed/practice_band` solo se trova le 30 righe candidate e la fonte `SRC-FIPE-TAB-2024` e reviewed/citable
- verifica Supabase dopo promotion ricevuta: `reviewed/practice_band = 30`; `v_nora_labor_interview_bands` espone livello 4 per 20/30/40 ore con netto e costo azienda
- `N.labor.negotiation.2` collega Nora alla vista governata tramite nuovo helper `app/api/assistant_v7/assistant_nora_labor_interview_bands.ts`
- il helper rileva intento assunzione/colloquio/candidato/netto/costo, estrae livello e ore, legge solo `v_nora_labor_interview_bands`, e produce un blocco prompt con fascia concreta
- `3_groq_and_rag.ts` chiama il helper e passa `noraLaborInterviewBands` al runtime
- `assistant_right_hemisphere_runtime.ts` espone prompt/meta/log `noraLaborInterviewBands*`
- controllo mirato eseguito: `npx eslint app/api/assistant_v7/assistant_nora_labor_interview_bands.ts app/api/assistant_v7/assistant_right_hemisphere_runtime.ts app/api/assistant_v7/3_groq_and_rag.ts --max-warnings=0`
- `N.labor.export.1` aggiunge la rotta `app/api/assistant_v7/labor_interview_export/route.ts`
- la rotta esporta scheda assunzione da colloquio in CSV apribile con Excel o DOCX apribile con Word
- parametri rotta: `restaurantId`, `level`, `hours` opzionale, `format=csv|docx`
- guardrail rotta: bearer token, Supabase Auth, membership `restaurant_members`, lettura solo da `v_nora_labor_interview_bands`, nessun draft, nessun testo libero del modello
- CSV: BOM UTF-8 e separatore `;`; DOCX: scheda colloquio con lordo, netto indicativo, costo azienda indicativo, frase candidato e limite da non promettere
- `assistant_nora_labor_interview_bands.ts` segnala nel prompt che la fascia puo diventare scheda scaricabile quando l'interfaccia espone l'azione
- controllo mirato eseguito: `npx eslint app/api/assistant_v7/labor_interview_export/route.ts app/api/assistant_v7/assistant_nora_labor_interview_bands.ts app/api/assistant_v7/assistant_right_hemisphere_runtime.ts app/api/assistant_v7/3_groq_and_rag.ts --max-warnings=0`
- `N.labor.export.2` collega il widget Nora alla rotta export gia governata
- la bolla Nora mostra pulsanti `Excel` e `Word` solo quando i meta runtime della risposta hanno fascia pronta: `noraLaborInterviewBandsUsed=true`, `sourceState=ready`, livello presente e righe disponibili
- il download usa bearer token Supabase e parametri dai meta (`restaurantId`, livello, ore), non testo libero del modello
- file toccati: `components/AssistantWidget.tsx`, `components/assistant-widget/AssistantWidgetChatBody.tsx`, `components/assistant-widget/AssistantMessageBubble.tsx`
- `N.labor.negotiation.3` corregge il gap runtime: richieste di colloquio/assunzione/retribuzione non devono cadere nel fallback prudenziale se esistono fasce candidate
- nuovo comportamento: lane `labor_interview_negotiation`, lettura diretta di `public.labor_interview_bands` con `draft/candidate`, `use_context=interview`, `source_key=SRC-FIPE-TAB-2024`, contract family Confcommercio e data valida
- fix runtime: la lane legge anche `reviewed/practice_band` dalla stessa tabella se il DB ha gia ricevuto la promotion; le righe draft restano non esportabili, le righe reviewed/practice possono attivare export
- fix continuita: livello secco e ore nude dopo un messaggio colloquio completano il resolver invece di cadere nel fallback generico
- fix tono: nella risposta visibile niente gergo tecnico (`fallback`, `lane`, `resolver`, `candidate`); Nora parla da ristoratrice e chiede solo livello o ore quando mancano
- fix export: scheda Word/Excel pulita e impaginata meglio, senza ID ristorante o campi tecnici; tabella fasce, frase candidato e verifiche finali in linguaggio da titolare
- fix live successivo: se dopo un caso 4 livello/40 ore l'utente apre una domanda generale sulle retribuzioni, Nora non deve riusare automaticamente quei dati; li porta avanti solo in follow-up corti tipo "40", "qa", "e a 30 ore?". Importi e DOCX usano formato italiano e frasi meno rigide
- queste righe restano separate dal payroll definitivo: niente `labor_cost_parameters`, niente cedolino promesso, niente fonte production; sono fasce operative da colloquio
- `3_groq_and_rag.ts` chiama il resolver prima di meta-capability/fallback e mantiene continuita dal messaggio precedente
- risposta desiderata: fascia costo azienda low/mid/high, fascia netto low/mid/high, lordo tabellare, scostamento, frase candidato, limite da non promettere e ipotesi mancanti, con tono da ristoratore
- `N.labor.rules.1` crea il binario governato per regole CCNL non economiche: nuova migration `202630012049_labor_contract_rules_schema.sql`, tabella `labor_contract_rules`, vista `v_nora_labor_contract_rules`, helper `assistant_nora_labor_contract_rules.ts` e micro-aggancio in `3_groq_and_rag.ts`
- copertura prevista: periodo di prova, ferie, ROL/permessi, TFR, 13a/14a, malattia, preavviso, disciplinare, straordinari, notturno, domeniche/festivi
- per ora nessun valore e nessuna promotion: se manca una riga reviewed Nora non inventa giorni/regole, ma chiede livello/fonte minima e prepara la scheda da verificare
- nuovo brief `docs/nora-labor-contract-rules-gpt-brief.md`: prepara pack candidato CSV per `labor_contract_rules`, CSV fonti e note import, con `review_status=draft`, `confidence=candidate` e obbligo di scrivere MANCANTE/DA_CONFERMARE_CONSULENTE se la fonte non basta
- `N.labor.rules.2`: migration `202630012050_labor_contract_rules_unique_fix.sql`, seed `202630012051_seed_labor_contract_rules_candidate.sql` da pack enriched, 81 righe draft/candidate; shortlist review in `docs/nora-labor-contract-rules-review-shortlist.md`
- nuovo helper vivo: `app/api/assistant_v7/assistant_nora_owner_operating_response_contract_probe.ts`
- Backlog futuro: Nora dovra avere una base di fonti ufficiali/procedure tenant aggiornata e governata, non prompt statici, per rispondere in modo corretto ed esaustivo sui temi regolati quando la fonte e presente e valida
- Dopo Nora proprietaria AI, riprendere WePAX come sistema operativo del ristorante: Director 2050, Operations/Service/HACCP, POS Bridge / Multi-POS Foundation, Front of House unification, AI Docs vive, Memory/Forecast, poi menu/marketing/procurement
- Step futuro da non aprire ora: `POS.bridge.foundation.1`, con migration additive, canonical POS model, connector interface, mapping tavoli, live state, timeline, pressione reparti, matching prenotazione/tavolo/check-in/ordine e primo connector reale Syrve sopra infrastruttura multi-vendor
- nuovo helper vivo: `app/api/assistant_v7/assistant_temporal_operational_intelligence.ts`
- nuovo helper vivo: `app/api/assistant_v7/assistant_persistent_operational_decision.ts`
- nuovo helper vivo: `app/api/assistant_v7/assistant_persistent_operational_memory_candidate.ts`
- nuovo helper vivo: `app/api/assistant_v7/assistant_persistent_operational_memory_write.ts`
- `3_groq_and_rag.ts` passa la bussola temporale nel payload Nora e nei meta/log, inclusi i meta della priorita persistente
- `3_groq_and_rag.ts` passa anche la decisione persistente nel payload Nora e nei meta/log
- `3_groq_and_rag.ts` passa anche il candidato memoria nel payload Nora e nei meta/log
- `3_groq_and_rag.ts` espone anche la confidence del candidato memoria
- `3_groq_and_rag.ts` scrive la memoria candidata dopo risposta riuscita solo se high/medium e logga esito write/duplicate/warning
- `3_groq_and_rag.ts` ora conosce l'esito write prima del reply e allega conferma solo se `saved=true` e `verified=true`
- `3_groq_and_rag.ts` espone ora anche contract, confirmationAllowed, confirmationEmitted, recoverable e reason
- `3_groq_and_rag.ts` espone ora anche verifica post-write, motivo verifica, kind/data/titolo riletti
- `3_groq_and_rag.ts` espone ora anche mode/reason/postura della regia conversazionale Nora
- `3_groq_and_rag.ts` espone ora anche `noraConversationFewShotsUsed`
- `3_groq_and_rag.ts` espone ora anche `noraRestaurantOperationsKnowledgeUsed`
- `3_groq_and_rag.ts` espone ora anche `noraTenantRestaurantConvergenceUsed`, mode, reason e anchors
- `3_groq_and_rag.ts` espone ora anche `noraRestaurantSourceGovernanceUsed`, mode, reason, regulatedRequest, sourceBacked, sourceCount e sourceLabels
- `3_groq_and_rag.ts` riceve dai builder runtime anche `noraRestaurantControlledSourceIngestion*`: mode, reason, registryVersion, regulatedCoverage, fonti citabili, fonti regolate citabili, procedure tenant candidate e pratica stabile
- `3_groq_and_rag.ts` riceve dai builder runtime anche audit registry: verdict, summary, warnings, checked cases e booleani dei guardrail
- `3_groq_and_rag.ts` riceve dai builder runtime anche `noraRestaurantSourceResponsePolicy*`: mode, reason, contratto risposta, divieti e gate su citazione/procedura/verifica
- `3_groq_and_rag.ts` riceve dai builder runtime anche audit policy fonti: verdict, summary, warnings, checked cases e booleani guardrail
- `3_groq_and_rag.ts` riceve dai builder runtime anche le label dei topic regolati riconosciuti da governance e registry
- `3_groq_and_rag.ts` riceve dai builder runtime anche `noraRestaurantRegulatedAdvisorRouting*`: figure da coinvolgere, presidio immediato, evidenze, escalation e do-not-decide-alone
- `3_groq_and_rag.ts` riceve dai builder runtime anche audit del routing regolato: verdict, summary, warning, checked cases e booleani scenario
- `3_groq_and_rag.ts` riceve dai builder runtime anche `noraRestaurantRegulatedResponsePlaybook*`: mode, apertura, mosse risposta, tono vietato e disciplina domande
- `3_groq_and_rag.ts` riceve dai builder runtime anche audit del playbook regolato: verdict, summary, warning, checked cases e booleani guardrail
- `3_groq_and_rag.ts` riceve dai builder runtime anche `noraRestaurantRegulatedChainProbe*`: verdict, chain mode, warning, checked stages e booleani di coerenza end-to-end
- `3_groq_and_rag.ts` riceve dai builder runtime anche `noraRestaurantRegulatedChainLiveProbe*`: verdict, tenant id, checked cases, passed/warning cases, fail-closed missing source, advisor routing observed, playbook observed, source citation blocked e tenant procedure not law
- `3_groq_and_rag.ts` riceve dai builder runtime anche `noraRestaurantRegulatedFinalResponseContract*`: mode, mosse obbligatorie, divieti, evidenze, escalation, check finale e audit del contratto risposta regolata
- `3_groq_and_rag.ts` riceve dai builder runtime anche `noraRestaurantRegulatedFinalResponseContractProbe*`: verdict, checked cases, passed/warning cases, no greenlight, tenant procedure guarded, source-backed payload-only, stable practice non ufficiale e all modes observed
- `3_groq_and_rag.ts` riceve dai builder runtime anche `noraRestaurantRegulatedFinalResponseRehearsal*`: verdict, checked cases, no greenlight, owner, evidenze, prossima mossa, citazioni bloccate e linguaggio da ristoratore
- `3_groq_and_rag.ts` riceve dai builder runtime anche `noraHumanResponseMoves*`: move, reason, calculation intent/readiness, opening directive, mosse umane, mosse da evitare, disciplina domanda e audit
- `3_groq_and_rag.ts` riceve dai builder runtime anche `noraHumanResponseRehearsal*`: verdict, checked cases, apertura umana, posizione/domanda singola, linguaggio ristoratore, calcoli guardati e regulated safe
- `3_groq_and_rag.ts` riceve dai builder runtime anche `noraDataFirstSourceContract*`: mode, intenti, dati WePAX da leggere prima, requisiti fonte, output ammessi, condizioni per chiedere chiarimenti e audit no-invenzione
- `3_groq_and_rag.ts` riceve dai builder runtime anche `noraTruthProvenanceContract*`: mode, grounding disponibile/mancante, regole verita, mosse risposta, mosse vietate e audit provenance
- `3_groq_and_rag.ts` riceve dai builder runtime anche `noraRestaurantApprenticeship*`: scenari selezionati, audit, dati da controllare, passi di ragionamento, prossima mossa e mosse vietate
- `3_groq_and_rag.ts` riceve dai builder runtime anche `noraRestaurantApprenticeshipRehearsal*`: tenant, verdict, casi controllati, pass/warning, scenari selezionati, truth contract, data-first, mosse umane, blocco numeri inventati, prossima mossa e sicurezza regolata
- `3_groq_and_rag.ts` riceve dai builder runtime anche `noraOwnerOperatingResponseContract*`: mode, scenario, opening, known/missing, domanda bloccante, prossima mossa, output utile, divieti, audit e summary
- `3_groq_and_rag.ts` riceve dai builder runtime anche `noraOwnerOperatingResponseContractProbe*`: verdict, tenant, casi, pass/warning, all modes aligned, no numeri inventati, guardrail regolati, voce ristoratore e summary
- `3_groq_and_rag.ts` passa ora `previousUserMessage` a `buildContextAwareAdvancedMotorFailureAnswer` per dare continuita ai fallback locali su follow-up corti come "oggi"
- `3_groq_and_rag.ts` non deve piu ospitare direttamente la mappatura lunga di questi meta/log: usa `buildRightHemispherePromptPayloadMeta` e `buildRightHemispherePromptPayloadLogMeta`
- nuovo helper vivo: `app/api/assistant_v7/assistant_conversational_intelligence.ts`
- nuovo helper vivo: `app/api/assistant_v7/assistant_conversational_few_shots.ts`
- nuovo helper vivo: `app/api/assistant_v7/assistant_restaurant_operations_core.ts`
- nuovo router vivo: `app/api/assistant_v7/assistant_restaurant_operations_router.ts`
- nuovo helper vivo: `app/api/assistant_v7/assistant_tenant_restaurant_convergence.ts`
- nuovo helper vivo: `app/api/assistant_v7/assistant_restaurant_source_governance.ts`
- nuovo helper vivo: `app/api/assistant_v7/assistant_restaurant_controlled_sources.ts`
- nuovo helper vivo: `app/api/assistant_v7/assistant_restaurant_source_response_policy.ts`
- nuovo helper vivo: `app/api/assistant_v7/assistant_restaurant_regulated_topics.ts`
- nuovo helper vivo: `app/api/assistant_v7/assistant_restaurant_regulated_advisors.ts`
- nuovo helper vivo: `app/api/assistant_v7/assistant_restaurant_regulated_response_playbook.ts`
- nuovo helper vivo: `app/api/assistant_v7/assistant_restaurant_regulated_chain_probe.ts`
- nuovo helper vivo: `app/api/assistant_v7/assistant_restaurant_regulated_chain_live_probe.ts`
- nuovo helper vivo: `app/api/assistant_v7/assistant_restaurant_regulated_final_response_contract.ts`
- nuovo helper vivo: `app/api/assistant_v7/assistant_restaurant_regulated_final_response_contract_probe.ts`
- nuovo helper vivo: `app/api/assistant_v7/assistant_restaurant_regulated_final_response_rehearsal.ts`
- nuovo helper vivo: `app/api/assistant_v7/assistant_nora_human_response_moves.ts`
- nuovo helper vivo: `app/api/assistant_v7/assistant_nora_human_response_rehearsal.ts`
- nuovo helper vivo: `app/api/assistant_v7/assistant_nora_data_first_source_contract.ts`
- nuovo helper vivo: `app/api/assistant_v7/assistant_nora_truth_provenance_contract.ts`
- nuovo helper vivo: `app/api/assistant_v7/assistant_nora_restaurant_apprenticeship.ts`
- nuovo helper vivo: `app/api/assistant_v7/assistant_nora_restaurant_apprenticeship_rehearsal.ts`
- nuovo helper vivo: `app/api/assistant_v7/assistant_nora_owner_operating_response_contract.ts`
- `assistant_docs_context.ts` arricchisce le fonti `ai_docs` con id, updatedAt, tags e meta normalizzata per provenance piu ricca
- `assistant_memory_context.ts` carica ora anche carryover persistente tenant-safe per eventi/staff/riordini/handover
- `assistant_memory_context.ts` include ora anche `nora_persistent_operational_decision` nel carryover
- `assistant_memory_context.ts` tratta ora `nora_persistent_operational_decision` come continuita operativa
- `assistant_temporal_operational_intelligence.ts` legge ora `evidence.priority_kind` dalle decisioni Nora salvate
- `N.owner.staff_strategy.1` aggiunge `app/api/assistant_v7/assistant_staff_strategy_router.ts`
- Nora deve riconoscere richieste strategiche su turni/orari/squadra/reparti anche se il modulo aperto e events, docs, analytics o Director
- esempi protetti: `puoi aiutarmi?`, `come puoi aiutarmi?`, `studiamo una strategia per gli orari di questa settimana per tutti i reparti`, `siamo incasinati con la squadra`, `organizzami i turni della settimana`, `devo coprire sala cucina bar e accoglienza`
- per staff/orari/reparti Nora parte da squadra della settimana, copertura reparti, pranzo/cena, prenotazioni/coperti/eventi, disponibilita persone e vincoli; non deve partire dal modulo aperto se fuorviante
- `puoi aiutarmi?` deve aprire concreto e umano: cosa pesa adesso tra prenotazioni, sala, squadra, cucina, clienti, evento o conti; poi mettere in ordine il casino piu urgente
- lo step non tocca `3_groq_and_rag.ts`, home marketing, routing host-aware, login, middleware, admin, POS Bridge o schema fonti lavoro
- `W.staff.planner.1` ha migliorato la UI staff senza schema nuovo:
- settimana: `Copertura settimana` cliccabile, stato giorno coperto/da rifinire/scoperto, KPI `Reparti scoperti`, mini-lettura reparto per giorno e celle `Da coprire` solo dove il reparto e davvero vuoto
- giorno: `Reparti del giorno` sopra la lista persone per aprire subito reparti pronti, da rifinire o scoperti
- tenere la direzione: planner pulito e veloce stile prodotto operativo, non clone HR generico

File Nora vivi da verificare subito:
- `app/api/assistant_v7/3_groq_and_rag.ts`
- `app/api/assistant_v7/assistant_staff_strategy_router.ts`
- `app/api/assistant_v7/assistant_temporal_operational_intelligence.ts`
- `app/api/assistant_v7/assistant_operational_answer_grounding.ts`
- `app/api/assistant_v7/assistant_memory_context.ts`
- `app/api/assistant_v7/assistant_unified_tutor_context.ts`
- `app/api/assistant_v7/assistant_brain_core.ts`
- `app/api/assistant_v7/assistant_nora_prompt.ts`
- `app/api/assistant_v7/assistant_restaurant_operations_core.ts`
- `app/api/assistant_v7/assistant_restaurant_operations_router.ts`
- `app/api/assistant_v7/assistant_tenant_restaurant_convergence.ts`
- `app/api/assistant_v7/assistant_restaurant_source_governance.ts`
- `app/api/assistant_v7/assistant_restaurant_controlled_sources.ts`
- `app/api/assistant_v7/assistant_restaurant_source_response_policy.ts`
- `app/api/assistant_v7/assistant_restaurant_regulated_topics.ts`
- `app/api/assistant_v7/assistant_restaurant_regulated_advisors.ts`
- `app/api/assistant_v7/assistant_restaurant_regulated_response_playbook.ts`
- `app/api/assistant_v7/assistant_restaurant_regulated_chain_probe.ts`
- `app/api/assistant_v7/assistant_restaurant_regulated_chain_live_probe.ts`
- `app/api/assistant_v7/assistant_restaurant_regulated_final_response_contract.ts`
- `app/api/assistant_v7/assistant_restaurant_regulated_final_response_contract_probe.ts`
- `app/api/assistant_v7/assistant_restaurant_regulated_final_response_rehearsal.ts`
- `app/api/assistant_v7/assistant_nora_human_response_moves.ts`
- `app/api/assistant_v7/assistant_nora_human_response_rehearsal.ts`
- `app/api/assistant_v7/assistant_nora_data_first_source_contract.ts`
- `app/api/assistant_v7/assistant_nora_truth_provenance_contract.ts`
- `app/api/assistant_v7/assistant_nora_restaurant_apprenticeship.ts`
- `app/api/assistant_v7/assistant_meta_capability.ts`
- `app/api/assistant_v7/assistant_groq_fallback_helpers.ts`
- `supabase/migrations/20260422130100_governed_labor_sources_schema.sql`
- `supabase/migrations/20260422130200_governed_labor_sources_seed_reference_cases.sql`
- `supabase/migrations/20260422130300_governed_labor_sources_seed_levels.sql`
- `docs/nora-governed-labor-sources.md`

Regole vive:
- uno step alla volta
- prima verifica reale
- step serio lato intelligenza Nora, non microstep cosmetico
- niente refactor distruttivi
- aggiorna sempre i 3 file di continuita a fine step
- non toccare home marketing, routing host-aware, login, middleware o admin salvo richiesta esplicita
- i controlli finali vanno passati all'utente come comandi
- push solo dopo `verde` scritto dall'utente

Prossimo focus consigliato:
- non riaprire alleggerimento architetturale
- testare in Nora dal tenant reale: `quanto mi costa assumere un 4 livello 40 ore`, `che netto prende`, `e se lo faccio a 30 ore?`
- verificare meta/log `noraLaborInterviewBands*`: used, sourceState `ready`, rowsCount, level, weeklyHours
- se Nora non usa bene il dato, rafforzare risposta finale/fallback su fasce colloquio senza toccare il DB
- testare UI/assistant action gia collegata alla rotta export CSV/DOCX: livello e ore arrivano dalla fascia trovata, non da testo inventato
- testare ora anche la lane candidate: `nora quanto mi costa un cameriere chef de rang 4° livello a 40 ore?`, `sono in fase di colloquio, aiutami con le retribuzioni`, `ok aiutami con le assunzioni`
- tenere separati: fonte CCNL reviewed, parametri netto/costo, fasce colloquio pratiche, cedolino definitivo
- Nota DB `N.labor.rules.2`: se `supabase db push` lasciava `labor_contract_rules` a zero, la causa corretta localmente era una riga seed sugli straordinari stagionali con `valid_from = null`; la migration `202630012051_seed_labor_contract_rules_candidate.sql` ora usa `2024-06-05` su quella riga
- Prossimo stato DB preparato: `N.labor.rules.3` promuove 40 regole FIPE core e lascia in bozza le durate esatte di prova/preavviso; Nora potra rispondere su regole generali lavoro ma non inventare durate tabellari non validate
- Fix live da tenere: per domande tipo "4 livello quanti giorni di prova", Nora puo dare i giorni solo come indicazione da confermare da riga Filcams draft, e deve dire che prima della lettera di assunzione serve conferma consulente/tabella primaria
- Nuovo focus vivo: `N.labor.level_sheet.1` deve rispondere a "preparami la scheda di un 6 livello 40 ore" con una scheda unica: lordo/netto/costo, giorni prova, ferie 26 giorni, ROL 104 ore, 13a/14a lordo tabellare, TFR, malattia e maggiorazioni principali; export Word/Excel deve contenere anche questi istituti
- Polish attuale: nella scheda, netto e giorni prova devono essere messi in evidenza; DOCX deve essere stampabile e piu pulito, con tabella retribuzione e tabella istituti
- Polish live chiuso in `N.labor.level_sheet.2`: la risposta scheda livello ora e piu corta e concreta, evita linguaggio da sviluppo, mette subito netto/prova e lascia solo una nota prudenziale finale; la domanda secca sui giorni di prova risponde prima col numero
- Nora deve evitare la risposta debole "chiedo al consulente" come blocco quotidiano: in colloquio deve dare una forchetta onesta e usabile, con ipotesi e scostamento, e riservare la conferma consulente al cedolino o al contratto finale
- dopo questo tornare a memoria Nora, palestra, addestramento e sviluppo memoria sempre piu umana come richiesto
- nuovo focus vivo lato voce/prodotto: dopo `N.human.stress.1` il passo naturale e `N.human.voice.local.1`, cioe far apprendere a Nora il lessico reale del singolo locale in modo morbido, tenant-specific e non caricaturale
- passo naturale dopo questo: tornare su memoria/apprendimento vero, cioe Nora che capisce non solo come parla il locale ma anche quali formule, scelte e letture poi funzionano davvero nel ristorante
- passo naturale dopo questo: `N.learning.1` vero e proprio, cioe iniziare a collegare suggerimento Nora, punto lasciato vivo e verifica dell'esito, ma solo con perimetro stretto e senza gonfiare runtime o DB prima del necessario
- confrontare meta/log human response rehearsal, human response moves, final response rehearsal, final response contract probe, final response contract, live probe, chain probe, audit routing, audit playbook e risposta finale prima di ampliare davvero le fonti
- dopo evidenza reale, tornare ai casi eventi/staff/riordini/consegne/memoria del turno dopo o aprire solo il disegno governato di `N.sources.official.1`
- vincolo operativo: non ingrandire `3_groq_and_rag.ts`; creare o usare file collegati per nuovi segnali Nora
- backlog da non dimenticare: `N.sources.official.1` dopo Nora proprietaria AI + Brain/Director, con ingestion controllata, provenance, versione, valid_from/valid_to, revisione, citabilita e refresh delle fonti ufficiali/tenant
- nota staff planning viva: dopo `W.staff.planner.2`, la UI staff deve restare prima semplice e poi potente. Settimana = scegli il giorno messo peggio; giorno = sistema il reparto aperto. Tabella completa, preset, stampa, copia, modelli e pannelli Nora lunghi sono strumenti avanzati, non il primo impatto.
- dopo `W.staff.planner.3`, il Day Planner semplice deve restare un foglio orari: persona, dalle, alle, metti/togli turno, ferie, malattia, assente. Evitare di rimettere davanti capability, KPI o procedure prima della compilazione reale.
- dopo `W.staff.planner.4`, non reintrodurre stampa web schiacciata su A4. La stampa deve essere un foglio asciutto; la presenza reale si fa in `Fine servizio`, non automaticamente quando si pianifica un turno.
- se ci sono turni nel giorno, mantenere visibile una notifica piccola per `Trascrivi presenze`; deve essere promemoria operativo, non un pannello Nora o KPI.
- Director/Nora devono ricordare lo stesso concetto: se ci sono turni e mancano presenze, a fine servizio va fatto il passaggio `Trascrivi presenze`; non dire mai che il turno pianificato significa presenza reale.

Prima mossa:
- rileggi i 3 canonici aggiornati
- tieni presente anche il quadro globale WePAX appena integrato
- verifica i file vivi Nora
- proponi e chiudi il prossimo step serio lato intelligenza Nora

Nota integrazione Director/Supabase del 2026-04-23:
- Fatto verificato: saturazione DB Free causata da `cron.job_run_details`, riempita da due cron Director legacy ogni 2 minuti: `director-engine-every-2m` e `director-notifier-every-2m`.
- Errore reale: `schema "net" does not exist` su `net.http_post(...)`; quindi mancava `pg_net/net`, ma il repo attuale non lo considera dipendenza viva (`20260222184042_remote_schema.sql` droppa `pg_net`).
- Stato ricevuto: i due job sono gia rimossi/disattivati e la tabella run details e stata svuotata; resta solo `reset-table-occupancy-6am`.
- Patch minima presente: `supabase/migrations/202630012054_unschedule_legacy_director_pg_net_crons.sql`, guardrail idempotente che unschedule-a solo quei due job se ricompaiono.
- Patch app-layer presente: `POST /api/notify/director` e protetta da `x-director-secret` o membership tenant; `app/api/ops/rules/run/route.ts` inoltra il secret se configurato.
- Fix Telegram presente: gateway Next legge `BOTFATHER_CHAT_ID`/`TELEGRAM_CHAT_ID` e lo passa alla Edge con header protetto; `app/api/notify/director` usa anche `BOTFATHER_TOKEN` come alias del bot token. Se il test mostra `has_token=true` e `has_chat=false`, deployare sia Next sia Edge o salvare il chat id in Supabase/tenant.
- Non reintrodurre i cron DB Director con `net.http_post` senza decisione esplicita. Se Director va schedulato, preferire Vercel Cron/scheduler esterno verso route/Edge protette da `DIRECTOR_NOTIFIER_SECRET` e con `restaurantId` esplicito.
- File da verificare quando si testa l'integrazione: `supabase/functions/ops-director-engine/index.ts`, `supabase/functions/ops-director-notifier/index.ts`, `app/api/director/notifier-run/route.ts`, `app/api/director/notifier/test/route.ts`, `app/api/notify/director/route.ts`, `supabase/config.toml`.
- Query di controllo: `select * from cron.job where jobname in ('director-engine-every-2m','director-notifier-every-2m');` deve tornare 0 righe; controllare anche dimensione e count di `cron.job_run_details`.

Nota Events Agenda del 2026-04-29:
- Step `W.events.agenda.4` chiuso localmente.
- Files toccati: `app/admin/events/manage/page.tsx`, `app/admin/events/new/page.tsx`.
- Calendario eventi: creare un nuovo evento dalla vista calendario porta la data selezionata in query (`/admin/events/new?date=YYYY-MM-DD`).
- Nuovo evento: la data arrivata dal calendario viene precompilata e mostrata al ristoratore.
- Schede agenda: ridotte ombre/gradienti e resa piu operativa la lettura, con prossima mossa visibile (`Richiamare`, `Chiudere proposta`, `Preparare menu e servizio`).
- Non sono state toccate API, DB, home marketing, login, middleware o routing host-aware.
- Step `W.events.hub.1` chiuso localmente.
- File toccato: `app/admin/events/page.tsx`.
- La hub Events ora parte da due scelte operative e non da molte card tutte uguali: cliente nuovo oppure agenda eventi.
- Mantieni questa direzione: pochi percorsi chiari, colori sobri, niente gradienti pesanti, linguaggio da ristoratore.
- Step `W.events.ops.1` chiuso localmente.
- Files toccati: `app/admin/events/manage/page.tsx`, `app/admin/events/inquiries/page.tsx`, `app/admin/events/page.tsx`.
- Regola viva: nella UI Events la data prevista viene prima dello status commerciale. Se la data e passata, la richiesta non deve stare in `Da richiamare` o `Da pianificare`, ma in `Passati da chiudere`.
- Corsie agenda attese: richiamare, pianificare, eseguire, chiudere passato.
- Correzione hub: `/admin/events` deve mostrare segnali colorati e numerici subito visibili. Il ristoratore non deve leggere tutte le card per capire il lavoro aperto.
- Correzione visuale hub: non usare box tutti equivalenti con bordi decorativi. Struttura attesa: priorita numeriche in alto, due scelte principali, strumenti secondari sotto; colore solo per dire urgenza/corsia operativa.
- Dopo `W.events.menu.1`, mantenere il builder menu come flusso da banco: cliente, menu, prezzi, documento. Evitare ritorno a troppe card/stati.
- PDF/stampa menu: A4 compatto, logo controllato, niente frasi di sviluppo o rumore, titolo cliente piccolo e leggibile.
- Dopo `W.events.menu.2`, la pagina lista menu deve restare selettore: menu a sinistra, dettaglio al centro. Non reintrodurre griglie di menu completi che obbligano il ristoratore a leggere tutto insieme.
- Dopo `W.events.menu.3`, le basi menu sono gestibili dal ristoratore. Nuovo/modifica/elimina devono restare semplici e senza passaggi da sviluppatore; il builder deve ricevere la base scelta completa.
- Dopo `W.events.menu.builder.1`, il builder deve restare `compila a sinistra, guarda il documento cliente a destra`. La destra non e una dashboard: e la proposta leggibile da stampare o mandare.
- Dopo `W.events.menu.share.1`, WhatsApp/email nel builder sono invii assistiti: testo pronto e contatto cliente, ma niente promessa di allegato automatico finche non esiste un canale server governato.
- Per stampa/PDF menu, non tornare a stile gestionale: deve essere proposta formale per cliente, sobria, centrata, senza pallini e senza box inutili.
- Per costruzione menu, mantenere categorie compilabili per riga e nascondere quelle vuote nella proposta cliente; evitare lista unica generica che obbliga il sistema a indovinare.
- Per il flusso menu, evitare la doppia lingua `bozza`/`usa`: il lavoro vero passa da `Apri e modifica`; la modifica base e solo per aggiornare la base riutilizzabile.
- Se si toccano stampa salvata o scheda evento, mantenerle allineate al builder: menu per categorie, categorie vuote invisibili, proposta cliente formale e scheda evento leggibile per lavoro reale.

Nota Nora Outcome Learning del 2026-05-01:
- Step chiuso localmente: `N.learning.outcome.1`.
- Obiettivo: Nora inizia a collegare memoria, decisioni ed esiti operativi gia presenti per capire cosa tende a funzionare nel locale, senza fingere apprendimento autonomo non verificato.
- File toccati:
- `app/api/assistant_v7/assistant_nora_restaurant_learning_hints.ts`
- `app/api/assistant_v7/assistant_right_hemisphere_runtime.ts`
- `app/api/assistant_v7/assistant_nora_human_response_moves.ts`
- `docs/nora-operational-master.md`
- `docs/nora-brain-ai-continuity.md`
- `docs/nora-prompt-unico-continuazione.md`
- `docs/nora-governed-labor-sources.md`
- Comportamento nuovo:
- il builder learning legge anche `memoryContextItems` e `memoryDayContextItems`
- se trova punti chiusi con responsabile/checkpoint, genera `close_with_evidence`
- se trova punti riaperti, rimasti aperti o in ritardo, genera `watch_before_it_slips`
- se trova handover dopo azione verificata, genera `handover_after_action`
- il prompt block diventa `N.learning.outcome.1` solo quando questi segnali esistono davvero
- le mosse umane Nora usano questi segnali per chiudere con evidenza, presidiare prima dello slittamento e lasciare consegne piu pulite
- il builder espone ora anche `outcomeAction` e `outcomeActionLine` nei meta/log
- `outcomeAction` puo essere `close_with_evidence`, `put_under_watch`, `handover_cleanly` o `none`
- owner contract e ritmo conversazionale usano `outcomeActionLine` come prossima mossa quando disponibile
- Vincoli:
- non dire al ristoratore che Nora "ha imparato"
- non inventare abitudini o procedure del locale
- il live del turno resta davanti
- nessun cambio DB/schema/fonti, nessun POS Bridge, nessun Supabase hardening, nessuna UI Events/Admin
- Controllo eseguito: `git diff --check`
- Controlli consigliati all'utente: `npx eslint app/api/assistant_v7/assistant_nora_restaurant_learning_hints.ts app/api/assistant_v7/assistant_right_hemisphere_runtime.ts app/api/assistant_v7/assistant_nora_human_response_moves.ts --max-warnings=0` e poi il typecheck/build abituale.

Nota Nora Staff Locale del 2026-05-01:
- Step chiuso localmente: `N.staff.local_roster.1`.
- Input reale corretto:
- `voglio preparare i turni dello staff`
- `tutta la settimana`
- `base standard`
- `solo la sera`
- `ok fallo pure`
- `usa i nomi del personale cosi ci capiamo meglio`
- Comportamento atteso ora: Nora non ripete una bozza tecnica senza persone. Se legge il personale attivo, nomina le persone del locale come base da distribuire sui giorni; se non legge nomi, dice che prima vanno agganciati i nomi del personale.
- Follow-up nello stesso step: se ha nomi, Nora prepara anche una prima traccia settimanale `weeklyRosterPlan` con `Lun`-`Dom`, nomi, ruolo e fascia oraria, sempre candidata e da confermare.
- La risposta live puo mostrare solo i primi giorni della traccia per non diventare un muro, ma deve far capire che Nora sta ragionando con il personale vero del locale.
- File toccati:
- `app/api/assistant_v7/assistant_staff_planning_task_bridge.ts`
- `app/api/assistant_v7/assistant_task_state.ts`
- `docs/nora-operational-master.md`
- `docs/nora-brain-ai-continuity.md`
- `docs/nora-prompt-unico-continuazione.md`
- `docs/nora-governed-labor-sources.md`
- Vincoli:
- la lista staff settimanale non significa presenza vera
- la prima traccia settimanale non significa turno scritto
- non scrivere turni automaticamente
- non dire `dining_room`, `kitchen`, `hosting` al ristoratore
- non dire "0 persone" quando il punto vero e che mancano nomi o giorno preciso
- prossimo test utile: ripetere il flow staff serale settimanale e verificare che Nora apra da personale, nomi, ruoli senza nome e prossima mossa giorno-per-giorno
- Verifiche eseguite: `npx eslint app/api/assistant_v7/assistant_staff_planning_task_bridge.ts app/api/assistant_v7/assistant_task_state.ts --max-warnings=0`; `git diff --check`.

Nota Nora Human Presence del 2026-05-01:
- Step chiuso localmente: `N.human.presence.1`.
- Obiettivo: Nora deve parlare piu come una persona presente nel locale e meno come un assistente che compone sezioni.
- File toccati:
- `app/api/assistant_v7/assistant_nora_conversation_rhythm.ts`
- `app/api/assistant_v7/assistant_task_state.ts`
- `app/api/assistant_v7/assistant_operational_answer_shaping.ts`
- `docs/nora-operational-master.md`
- `docs/nora-brain-ai-continuity.md`
- `docs/nora-prompt-unico-continuazione.md`
- Comportamento nuovo:
- rhythm version `N.human.presence.1`
- nuovo campo prompt `PRESENZA_NORA`
- nuove `REGOLE_PARLATO_NATURALE`
- Nora puo usare frasi come `io farei cosi`, `qui non allargherei`, `aspetta, prima chiudiamo questo`
- staff lead piu umano: `Ok, il pezzo e chiaro...`
- shaping finale pulisce `baseline`, `dining_room`, `kitchen`, `hosting`, `0 gia assegnati`
- Vincoli:
- non cambiare fatti, fonti o guardrail
- non inventare confidenza o memoria del locale
- non fare tono call-center
- non dire `perfetto` a ogni passaggio
- Verifiche eseguite: `npx eslint app/api/assistant_v7/assistant_nora_conversation_rhythm.ts app/api/assistant_v7/assistant_task_state.ts app/api/assistant_v7/assistant_operational_answer_shaping.ts --max-warnings=0`; `git diff --check`.

Nota Nora Operational Empathy del 2026-05-01:
- Step chiuso localmente: `N.empathy.operational.1`.
- Obiettivo: Nora deve sembrare piu umana perche capisce come stare nel lavoro del locale, non perche aggiunge frasi morbide.
- File toccati:
- `app/api/assistant_v7/assistant_nora_operational_empathy.ts`
- `app/api/assistant_v7/assistant_right_hemisphere_runtime.ts`
- `app/api/assistant_v7/assistant_nora_human_response_moves.ts`
- `app/api/assistant_v7/assistant_nora_conversation_rhythm.ts`
- `docs/nora-operational-master.md`
- `docs/nora-brain-ai-continuity.md`
- `docs/nora-prompt-unico-continuazione.md`
- `docs/nora-governed-labor-sources.md`
- Comportamento nuovo:
- nuovo blocco prompt `NORA_OPERATIONAL_EMPATHY`
- modalita vive: `steady_companion`, `overload_containment`, `doubt_to_decision`, `friction_repair`, `action_confidence`, `local_belonging`
- Nora trasforma dubbio, pressione, attrito o richiesta di appartenenza al locale in una postura operativa verificabile
- human moves e conversation rhythm ricevono apertura, validazione, supporto decisionale, confine di verita e divieti di linguaggio
- Vincoli:
- niente psicologia o diagnosi emotive
- niente intimita finta
- niente "capisco perfettamente"
- niente abitudini del locale inventate
- non cambiare fonti, DB, planner write, labor source, POS Bridge o schema Supabase
- Controlli consigliati: `npx eslint app/api/assistant_v7/assistant_nora_operational_empathy.ts app/api/assistant_v7/assistant_right_hemisphere_runtime.ts app/api/assistant_v7/assistant_nora_human_response_moves.ts app/api/assistant_v7/assistant_nora_conversation_rhythm.ts --max-warnings=0`; `git diff --check`.

Nota Nora Director Response Plan del 2026-05-01:
- Step chiuso localmente: `N.director.response_plan.1`.
- Obiettivo: far uscire Nora meno vaga e piu direttrice, con un piano finale che ordina decisione, prove, mancante, azioni e checkpoint.
- File toccati:
- `app/api/assistant_v7/assistant_nora_director_response_plan.ts`
- `app/api/assistant_v7/assistant_nora_director_response_plan_probe.ts`
- `app/api/assistant_v7/assistant_right_hemisphere_runtime.ts`
- `docs/nora-operational-master.md`
- `docs/nora-brain-ai-continuity.md`
- `docs/nora-prompt-unico-continuazione.md`
- `docs/nora-governed-labor-sources.md`
- Comportamento nuovo:
- nuovo blocco prompt `NORA_DIRECTOR_RESPONSE_PLAN`
- nuova probe `NORA_DIRECTOR_RESPONSE_PLAN_PROBE`
- modalita vive: `execute_now`, `decide_with_owner`, `contain_and_sequence`, `protect_truth`, `keep_watch`, `handover_cleanly`, `local_strategy`
- Nora deve chiudere con 2-3 passi, checkpoint e confine di verita invece di una frase generica
- la probe verifica staff/esecuzione, tema regolato, pressione, strategia locale, punto da presidiare e handover
- Vincoli:
- non aggiunge dati, fonti, memoria o salvataggi
- non tocca `3_groq_and_rag.ts`
- non cambia DB/schema/labor/POS/UI
- Controlli consigliati: `npx eslint app/api/assistant_v7/assistant_nora_director_response_plan.ts app/api/assistant_v7/assistant_nora_director_response_plan_probe.ts app/api/assistant_v7/assistant_right_hemisphere_runtime.ts --max-warnings=0`; `git diff --check`.

Nota Nora Conversation Continuity Rehearsal del 2026-05-05:
- Step chiuso localmente: `N.continuity.rehearsal.1`.
- File creato:
- `app/api/assistant_v7/assistant_conversation_continuity_probe.ts`
- File modificati:
- `app/api/assistant_v7/3_groq_and_rag.ts`
- `docs/nora-operational-master.md`
- `docs/nora-brain-ai-continuity.md`
- `docs/nora-prompt-unico-continuazione.md`
- `docs/nora-governed-labor-sources.md`
- Comportamento nuovo:
- Nora ha una rehearsal deterministica per la continuita conversazionale breve.
- La rehearsal usa il coordinatore reale e verifica 8 casi vivi: stampabile in Settings, fonti sul tema attivo, WhatsApp, navigazione esplicita a impostazioni/calendario, versione cliente, correzione premium, conferma senza tema attivo.
- Il flusso reale espone nei meta `conversationContinuation*` e `noraConversationContinuityProbe*`.
- Il prompt riceve `NORA_CONVERSATION_CONTINUITY_REHEARSAL` per far pesare la verifica anche nella risposta finale.
- Vincoli:
- `3_groq_and_rag.ts` resta orchestratore, senza nuova logica di continuita al suo interno.
- non toccare UI, DB, planner write, fonti lavoro, POS Bridge o schema Supabase.
- non indebolire la protezione anagrafica: se un follow-up breve ha tema vivo, non deve diventare nome/indirizzo/descrizione del locale.
- navigazione esplicita sempre ammessa quando il ristoratore dice chiaramente `apri` o `vai`.
- Verifiche eseguite:
- probe locale `N.continuity.rehearsal.1`: verdict `pass`, 8 casi passati, 0 warning.
- `node --max-old-space-size=4096 .\node_modules\eslint\bin\eslint.js app/api/assistant_v7/assistant_conversation_continuity_probe.ts app/api/assistant_v7/3_groq_and_rag.ts --max-warnings=0`
- `npm run typecheck`
- Prossimo test utile: provare nel tenant reale una sequenza accoglienza/web -> `stampabile`, `con fonti`, `messaggio WhatsApp`, poi in `/admin/settings` verificare che `si fai la checklist` non venga letto come anagrafica.

Nota Nora Expert Dialogue del 2026-05-05:
- Step chiuso localmente: `N.expert.dialogue.1`.
- File creato:
- `app/api/assistant_v7/assistant_nora_expert_dialogue.ts`
- File modificato:
- `app/api/assistant_v7/assistant_right_hemisphere_runtime.ts`
- Canonici aggiornati:
- `docs/nora-operational-master.md`
- `docs/nora-brain-ai-continuity.md`
- `docs/nora-prompt-unico-continuazione.md`
- `docs/nora-governed-labor-sources.md`
- Comportamento nuovo:
- Nora ha una lente da esperta per il colloquio: `direct_expert_answer`, `owner_counsel`, `practical_training`, `challenge_weak_assumption`, `source_bound_expert`.
- Questa lente dice a Nora quando rispondere secca, quando consigliare il titolare, quando formare con esempi pratici, quando correggere un'ipotesi rischiosa e quando restare vincolata a dati/fonti.
- Il blocco entra nel prompt come `NORA_EXPERT_DIALOGUE` e nei meta/log come `noraExpertDialogue*`.
- Non aggiunge dati o fonti: migliora ragionamento, postura e qualita della risposta.
- Verifica funzionale locale:
- `Mi conviene stringere il menu stasera?` -> `owner_counsel`, pass.
- `Spiegami bene come fare briefing allo staff` -> `practical_training`, pass.
- `Secondo me posso saltare il briefing tanto siamo pochi` -> `challenge_weak_assumption`, pass.
- `Cliente celiaco senza scheda allergeni aggiornata: posso servire?` -> `source_bound_expert`, pass.
- Verifiche eseguite:
- `node --max-old-space-size=4096 .\node_modules\eslint\bin\eslint.js app/api/assistant_v7/assistant_nora_expert_dialogue.ts app/api/assistant_v7/assistant_right_hemisphere_runtime.ts --max-warnings=0`
- `node --max-old-space-size=4096 .\node_modules\typescript\bin\tsc -p tsconfig.json --noEmit`
- Vincoli:
- non toccare UI, DB/schema, fonti lavoro, POS Bridge, planner write o Supabase hardening.
- `3_groq_and_rag.ts` non e stato toccato da questo step.
- Prossimo test utile: tenant reale con domande aperte da titolare tipo `tu cosa faresti?`, `spiegami come lo alleno allo staff`, `secondo me posso saltarlo`, e tema regolato senza fonte.

Nota Nora Answer Quality Contract del 2026-05-05:
- Step chiuso localmente: `N.answer.quality.1`.
- File creato:
- `app/api/assistant_v7/assistant_nora_answer_quality_contract.ts`
- File modificato:
- `app/api/assistant_v7/assistant_right_hemisphere_runtime.ts`
- Canonici aggiornati:
- `docs/nora-operational-master.md`
- `docs/nora-brain-ai-continuity.md`
- `docs/nora-prompt-unico-continuazione.md`
- `docs/nora-governed-labor-sources.md`
- Comportamento nuovo:
- Nora riceve un contratto di qualita della risposta finale: risposta prima della spiegazione, forma leggibile, una sola domanda se serve, linguaggio del locale e nessuna parola interna.
- Modalita: `answer_first`, `owner_counsel`, `practical_training`, `regulated_presidio`, `single_missing_data`.
- Il prompt riceve `NORA_ANSWER_QUALITY_CONTRACT`; meta/log espongono `noraAnswerQualityContract*`.
- Le risposte finali devono evitare parole interne come `builder`, `debug`, `runtime`, `fallback`, `intent`, `router`, `flow`, `task state`, `LLM`, `RAG`, `payload`, `baseline`, `source state`, `lane`.
- Vincoli:
- non toccare UI, DB/schema, fonti lavoro, POS Bridge, planner write o Supabase hardening.
- `3_groq_and_rag.ts` non e stato toccato da questo step.
- Controlli: non eseguiti da Codex per rispettare la nuova regola. Dare sempre all'utente i comandi lint/typecheck/git; proseguire solo dopo `verde`.
- Prossimo test utile: tenant reale con domande tipo `dimmi cosa faresti`, `spiegamelo al mio staff`, `mi manca un dato`, `posso servire senza scheda?`, verificando risposta breve, leggibile e senza parole interne.

Nota Nora Answer Quality Rehearsal del 2026-05-05:
- Step chiuso localmente: `N.answer.quality.rehearsal.1`.
- File creato:
- `app/api/assistant_v7/assistant_nora_answer_quality_rehearsal.ts`
- File modificato:
- `app/api/assistant_v7/assistant_right_hemisphere_runtime.ts`
- Canonici aggiornati:
- `docs/nora-operational-master.md`
- `docs/nora-brain-ai-continuity.md`
- `docs/nora-prompt-unico-continuazione.md`
- `docs/nora-governed-labor-sources.md`
- Comportamento nuovo:
- Nora riceve una rehearsal del contratto di qualita finale, con 5 casi: titolare chiede consiglio, formazione staff, tema regolato senza fonte certa, dato mancante e domanda operativa semplice.
- Il prompt riceve `NORA_ANSWER_QUALITY_REHEARSAL`; meta/log espongono `noraAnswerQualityRehearsal*`.
- La rehearsal non aggiunge conoscenza: verifica solo che le forme previste spingano Nora a rispondere davanti, scrivere leggibile, chiedere al massimo un dato, evitare parole interne e proteggere la verita.
- Vincoli:
- non toccare UI, DB/schema, fonti lavoro, POS Bridge, planner write o Supabase hardening.
- `3_groq_and_rag.ts` non e stato toccato da questo step.
- Controlli: non eseguiti da Codex. Dare all'utente i comandi e proseguire solo dopo `verde`.

Nota Nora Visible Language Guard del 2026-05-05:
- Step chiuso localmente: `N.visible.language.guard.1`.
- File creato:
- `app/api/assistant_v7/assistant_nora_visible_language_guard.ts`
- File modificato:
- `app/api/assistant_v7/assistant_operational_answer_shaping.ts`
- Canonici aggiornati:
- `docs/nora-operational-master.md`
- `docs/nora-brain-ai-continuity.md`
- `docs/nora-prompt-unico-continuazione.md`
- `docs/nora-governed-labor-sources.md`
- Comportamento nuovo:
- Nora ha un guardiano deterministicamente applicato alla lingua finale visibile.
- Il guardiano ripulisce parole interne e termini troppo tecnici sostituendoli con parole da ristoratore.
- Viene applicato nella rifinitura finale gia esistente, senza toccare orchestratore, UI o dati.
- Vincoli:
- non toccare UI, DB/schema, fonti lavoro, POS Bridge, planner write o Supabase hardening.
- `3_groq_and_rag.ts` non e stato toccato da questo step.
- Controlli: non eseguiti da Codex. Dare all'utente i comandi e proseguire solo dopo `verde`.

Nota Nora Reasoning Compass del 2026-05-05:
- Step chiuso localmente: `N.reasoning.compass.1`.
- File creato:
- `app/api/assistant_v7/assistant_nora_reasoning_compass.ts`
- File modificato:
- `app/api/assistant_v7/assistant_right_hemisphere_runtime.ts`
- Canonici aggiornati:
- `docs/nora-operational-master.md`
- `docs/nora-brain-ai-continuity.md`
- `docs/nora-prompt-unico-continuazione.md`
- `docs/nora-governed-labor-sources.md`
- Comportamento nuovo:
- Nora riceve una bussola di ragionamento finale per rispondere da direttrice del locale: posizione, criterio, rischio e chiusura operativa.
- Modalita: `choose_line`, `explain_criterion`, `train_staff`, `protect_truth`, `recover_order`.
- Il prompt riceve `NORA_REASONING_COMPASS`; meta/log espongono `noraReasoningCompass*`.
- Non aggiunge dati o fonti: usa solo i segnali gia presenti nel runtime dell'emisfero destro.
- Vincoli:
- non toccare UI, DB/schema, fonti lavoro, POS Bridge, planner write o Supabase hardening.
- `3_groq_and_rag.ts` non e stato toccato da questo step.
- Controlli: non eseguiti da Codex. Dare all'utente i comandi e proseguire solo dopo `verde`.

Nota Nora Reasoning Compass Rehearsal del 2026-05-05:
- Step chiuso localmente: `N.reasoning.compass.rehearsal.1`.
- File creato:
- `app/api/assistant_v7/assistant_nora_reasoning_compass_rehearsal.ts`
- File modificato:
- `app/api/assistant_v7/assistant_right_hemisphere_runtime.ts`
- Canonici aggiornati:
- `docs/nora-operational-master.md`
- `docs/nora-brain-ai-continuity.md`
- `docs/nora-prompt-unico-continuazione.md`
- `docs/nora-governed-labor-sources.md`
- Comportamento nuovo:
- Nora riceve una rehearsal della bussola di ragionamento finale, con 5 casi: scelta linea del titolare, spiegazione del criterio, formazione staff, presidio regolato e riordino del caos.
- Il prompt riceve `NORA_REASONING_COMPASS_REHEARSAL`; meta/log espongono `noraReasoningCompassRehearsal*`.
- La rehearsal controlla posizione, criterio, rischio, chiusura operativa e confine di verita quando serve.
- Non aggiunge dati, fonti o azioni: aiuta Nora a ragionare meglio prima della risposta visibile.
- Vincoli:
- non toccare UI, DB/schema, fonti lavoro, POS Bridge, planner write o Supabase hardening.
- `3_groq_and_rag.ts` non e stato toccato da questo step.
- Controlli: non eseguiti da Codex. Dare all'utente i comandi e proseguire solo dopo `verde`.

Nota Nora Web Sources Contract del 2026-05-05:
- Step chiuso localmente: `N.restaurant.web_sources.1`.
- File modificati:
- `app/api/assistant_v7/assistant_restaurant_source_response_policy.ts`
- `app/api/assistant_v7/assistant_right_hemisphere_runtime.ts`
- Canonici aggiornati:
- `docs/nora-operational-master.md`
- `docs/nora-brain-ai-continuity.md`
- `docs/nora-prompt-unico-continuazione.md`
- `docs/nora-governed-labor-sources.md`
- Comportamento nuovo:
- Nora puo usare il web come fonte esterna per aggiornamento, confronto o documentazione, ma non come verita automatica del locale.
- La gerarchia resta: dati WePAX, dati tenant, procedure del locale e fonti governate prima; web dopo.
- `NORA_RESTAURANT_SOURCE_RESPONSE_POLICY` passa a `N.restaurant.web_sources.1` e porta `CONTRATTO_FONTI_WEB` nel prompt.
- Meta/log espongono `restaurantSourceResponsePolicyMayUseWebSources`, `restaurantSourceResponsePolicyWebSourceContract` e `restaurantSourceResponsePolicyWebSourcesStayExternal`.
- Vincoli:
- non toccare UI, DB/schema, fonti lavoro, POS Bridge, planner write o Supabase hardening.
- non creare ingestion web o scraping casuale.
- `3_groq_and_rag.ts` non e stato toccato da questo step.
- Controlli: non eseguiti da Codex. Dare all'utente i comandi e proseguire solo dopo `verde`.

Nota Nora Web Sources Rehearsal del 2026-05-05:
- Step chiuso localmente: `N.restaurant.web_sources.rehearsal.1`.
- File creato:
- `app/api/assistant_v7/assistant_restaurant_web_source_rehearsal.ts`
- File modificato:
- `app/api/assistant_v7/assistant_right_hemisphere_runtime.ts`
- Follow-up file modificati nello stesso step:
- `app/api/assistant_v7/assistant_nora_director_response_plan_probe.ts`
- `app/api/assistant_v7/assistant_restaurant_regulated_response_playbook.ts`
- `app/api/assistant_v7/assistant_conversation_continuity.ts`
- `app/api/assistant_v7/assistant_conversation_continuity_probe.ts`
- `app/api/assistant_v7/assistant_groq_fallback_helpers.ts`
- Canonici aggiornati:
- `docs/nora-operational-master.md`
- `docs/nora-brain-ai-continuity.md`
- `docs/nora-prompt-unico-continuazione.md`
- `docs/nora-governed-labor-sources.md`
- Comportamento nuovo:
- Nora riceve una rehearsal del contratto web: aggiornamento esterno, procedura tenant diversa dal web, tema regolato solo web e richiesta di fonti.
- Il prompt riceve `NORA_RESTAURANT_WEB_SOURCE_REHEARSAL`; meta/log espongono `restaurantWebSourceRehearsal*`.
- La rehearsal controlla web esterno, verita tenant davanti, protezione dei temi regolati e citazione solo di fonti presenti.
- Non naviga, non scarica e non salva fonti: e una prova di comportamento, non ingestion.
- Fix typecheck: i fixture che costruiscono `NoraRestaurantSourceResponsePolicy` includono ora `mayUseWebSources`, `webSourceContract` e `webSourcesStayExternal`.
- Fix risposta reale: `ricerca fonti` dopo `sugli allergeni` non deve chiedere di nuovo la direzione; deve continuare sul tema allergeni e preparare una traccia fonti prudente.
- La continuita breve ora riconosce temi regolati come allergeni/intolleranze, HACCP, CCNL e privacy.
- Vincoli:
- non toccare UI, DB/schema, fonti lavoro, POS Bridge, planner write o Supabase hardening.
- non creare scraping casuale o fonti web persistite.
- `3_groq_and_rag.ts` non e stato toccato da questo step.
- Controlli: non eseguiti da Codex. Dare all'utente i comandi e proseguire solo dopo `verde`.

Nota Nora Web Source Answer Framing del 2026-05-05:
- Step chiuso localmente: `N.web_source.answer_framing.1`.
- File creato:
- `app/api/assistant_v7/assistant_nora_web_source_answer_framing.ts`
- File modificato:
- `app/api/assistant_v7/assistant_nora_prompt.ts`
- Canonici aggiornati:
- `docs/nora-operational-master.md`
- `docs/nora-brain-ai-continuity.md`
- `docs/nora-prompt-unico-continuazione.md`
- `docs/nora-governed-labor-sources.md`
- Comportamento nuovo:
- Nora riceve `NORA_WEB_SOURCE_ANSWER_FRAMING` per rispondere meglio quando usa fonti esterne o quando l'utente chiede ricerca fonti.
- La risposta deve partire dal contenuto utile, poi citare o indicare fonti e controlli.
- Se le fonti non sono disponibili, Nora non deve fingere: prepara cosa controllare e con chi confermare.
- `ricerca fonti` dopo un tema chiaro, per esempio allergeni, deve continuare quel tema e non chiedere di nuovo la categoria della risposta.
- Su temi regolati separa riferimento esterno, procedura del locale e conferma del referente competente.
- Vincoli:
- nessuna UI, DB/schema, fonti lavoro, planner write, POS Bridge, Supabase hardening, scraping, salvataggio o promozione fonti.
- `3_groq_and_rag.ts` non e stato toccato da questo step.
- Controlli: non eseguiti da Codex. Dare all'utente i comandi e proseguire solo dopo `verde`.

Nota Nora Research Dialogue del 2026-05-05:
- Step chiuso localmente: `N.research.dialogue.1`.
- File creati:
- `app/api/assistant_v7/assistant_nora_research_dialogue.ts`
- `app/api/assistant_v7/assistant_nora_research_dialogue_rehearsal.ts`
- File modificato:
- `app/api/assistant_v7/assistant_right_hemisphere_runtime.ts`
- Canonici aggiornati:
- `docs/nora-operational-master.md`
- `docs/nora-brain-ai-continuity.md`
- `docs/nora-prompt-unico-continuazione.md`
- `docs/nora-governed-labor-sources.md`
- Comportamento nuovo:
- Nora riceve una regia ricerca/fonti per domande con web, fonti, idee moderne, confronto esterno e temi regolati.
- Il prompt riceve `NORA_RESEARCH_DIALOGUE` e `NORA_RESEARCH_DIALOGUE_REHEARSAL`.
- Meta/log espongono `noraResearchDialogue*` e `noraResearchDialogueRehearsal*`.
- La risposta deve aprire con sintesi utile, poi fonti/verifica, poi applicazione al locale e mossa pratica.
- Su allergeni, HACCP, privacy, CCNL, lavoro e controlli ufficiali deve usare presidio regolato: fonte esterna separata dalla procedura locale e conferma del referente.
- La rehearsal controlla 4 casi reali per evitare loop di domanda generica e per tenere sempre azione da ristorante.
- Vincoli:
- nessuna UI, DB/schema, fonti lavoro, planner write, POS Bridge, Supabase hardening, scraping, salvataggio o promozione fonti.
- `3_groq_and_rag.ts` non e stato toccato da questo step.
- Controlli: non eseguiti da Codex. Dare all'utente i comandi e proseguire solo dopo `verde`.

Nota Nora Web Evidence State del 2026-05-05:
- Step chiuso localmente: `N.web.evidence_state.1`.
- File creato:
- `app/api/assistant_v7/assistant_nora_web_evidence_state.ts`
- File modificati:
- `app/api/assistant_v7/assistant_right_hemisphere_runtime.ts`
- `app/api/assistant_v7/3_groq_and_rag.ts`
- Canonici aggiornati:
- `docs/nora-operational-master.md`
- `docs/nora-brain-ai-continuity.md`
- `docs/nora-prompt-unico-continuazione.md`
- `docs/nora-governed-labor-sources.md`
- Comportamento nuovo:
- Nora riceve `NORA_WEB_EVIDENCE_STATE`, che distingue fonti web pronte, web necessario ma non disponibile, web non necessario e stato spento.
- Se ci sono fonti, la regia porta titoli e domini disponibili; se non ci sono, blocca citazioni finte e prepara una traccia di verifica.
- Su temi sensibili mantiene prudenza, procedura del locale e referente competente.
- `3_groq_and_rag.ts` passa solo il `noraWebContext` gia calcolato: non contiene nuova logica di ricerca o risposta.
- Vincoli:
- nessuna UI, DB/schema, fonti lavoro, planner write, POS Bridge, Supabase hardening, scraping, salvataggio, promozione fonti o cambio provider.
- Controlli: non eseguiti da Codex. Dare all'utente i comandi e proseguire solo dopo `verde`.

Nota Nora Collaborative Voice del 2026-05-05:
- Step chiuso localmente: `N.collaborative.voice.1`.
- File creati:
- `app/api/assistant_v7/assistant_nora_collaborative_voice.ts`
- `app/api/assistant_v7/assistant_nora_collaborative_voice_rehearsal.ts`
- File modificato:
- `app/api/assistant_v7/assistant_right_hemisphere_runtime.ts`
- Canonici aggiornati:
- `docs/nora-operational-master.md`
- `docs/nora-brain-ai-continuity.md`
- `docs/nora-prompt-unico-continuazione.md`
- `docs/nora-governed-labor-sources.md`
- Comportamento nuovo:
- Nora riceve `NORA_COLLABORATIVE_VOICE` per parlare come presenza operativa del locale: continua il filo, ragiona col titolare, prende posizione e chiude con un passo concreto.
- Il prompt riceve anche `NORA_COLLABORATIVE_VOICE_REHEARSAL`, con casi su seguito breve, correzione, pressione del servizio, ricerca web e allergeni/fonti.
- Meta/log espongono `noraCollaborativeVoice*` e `noraCollaborativeVoiceRehearsal*`.
- Se l'utente dice `verde`, `ok`, `continua`, `prepara` o corregge il tono/formato, Nora deve restare nel tema attivo e non riaprire una scelta astratta.
- Se ci sono web/fonti, Nora le usa come supporto esterno; se mancano, non finge. Su allergeni, HACCP, privacy, CCNL e temi sensibili resta prudente.
- Vincoli:
- nessuna UI, DB/schema, fonti lavoro, planner write, POS Bridge, Supabase hardening, scraping, salvataggio o promozione fonti.
- `3_groq_and_rag.ts` non e stato toccato da questo step.
- Controlli: non eseguiti da Codex. Dare all'utente i comandi e proseguire solo dopo `verde`.

Nota Nora Source Hierarchy del 2026-05-05:
- Step chiuso localmente: `N.web.source_hierarchy.1`.
- File creati:
- `app/api/assistant_v7/assistant_nora_source_hierarchy.ts`
- `app/api/assistant_v7/assistant_nora_source_hierarchy_rehearsal.ts`
- File modificato:
- `app/api/assistant_v7/assistant_right_hemisphere_runtime.ts`
- Canonici aggiornati:
- `docs/nora-operational-master.md`
- `docs/nora-brain-ai-continuity.md`
- `docs/nora-prompt-unico-continuazione.md`
- `docs/nora-governed-labor-sources.md`
- Comportamento nuovo:
- Nora riceve `NORA_SOURCE_HIERARCHY` con la formula: WePAX decide, Nora capisce, il web integra solo quando serve e solo con fonti dichiarate.
- La gerarchia fonti ora e esplicita: dati WePAX, memoria operativa, docs/procedure interne, fonti governate, fonti web dichiarate, mestiere generale non citabile.
- Il prompt riceve anche `NORA_SOURCE_HIERARCHY_REHEARSAL`; meta/log espongono `noraSourceHierarchy*` e `noraSourceHierarchyRehearsal*`.
- Su domande con dati del locale, Nora deve usare WePAX prima del web. Su fonti esterne deve dichiarare l'origine. Su temi sensibili resta prudente senza fonte governata, ufficiale o referente competente.
- Vincoli:
- nessun gateway web, scraping, salvataggio, promozione fonti, UI, DB/schema, fonti lavoro, planner write, POS Bridge o Supabase hardening.
- `3_groq_and_rag.ts` non e stato toccato da questo step.
- Controlli: non eseguiti da Codex. Dare all'utente i comandi e proseguire solo dopo `verde`.

Nota Nora Source Disclosure del 2026-05-05:
- Step chiuso localmente: `N.web.source_disclosure.1`.
- File creati:
- `app/api/assistant_v7/assistant_nora_source_disclosure.ts`
- `app/api/assistant_v7/assistant_nora_source_disclosure_rehearsal.ts`
- File modificato:
- `app/api/assistant_v7/assistant_right_hemisphere_runtime.ts`
- Canonici aggiornati:
- `docs/nora-operational-master.md`
- `docs/nora-brain-ai-continuity.md`
- `docs/nora-prompt-unico-continuazione.md`
- `docs/nora-governed-labor-sources.md`
- Comportamento nuovo:
- Nora riceve `NORA_SOURCE_DISCLOSURE` per decidere se mostrare `Da dove arriva`, con massimo poche righe e solo quando serve davvero.
- Origini possibili: Sistema WePAX, memoria del locale, manuale/procedura interna, fonte governata o revisionata, fonte esterna dichiarata.
- Se non ha una fonte certa usa `Da verificare`, non inventa titoli, enti, date o link.
- Su web e fonti esterne separa sempre riferimento esterno e decisione/procedura del locale.
- Su temi regolati o sensibili mantiene conferma da fonte ufficiale/governata o referente competente.
- Il prompt riceve anche `NORA_SOURCE_DISCLOSURE_REHEARSAL`; meta/log espongono `noraSourceDisclosure*`.
- Vincoli:
- nessun gateway web, scraping, salvataggio, promozione fonti, UI, DB/schema, fonti lavoro, planner write, POS Bridge o Supabase hardening.
- `3_groq_and_rag.ts` non e stato toccato da questo step.
- Controlli: non eseguiti da Codex. Dare all'utente i comandi e proseguire solo dopo `verde`.

Nota Nora Web Search Cache del 2026-05-05:
- Step chiuso localmente: `N.web.cache.1`.
- File creato:
- `app/api/assistant_v7/assistant_nora_web_search_cache.ts`
- File modificati:
- `app/api/assistant_v7/assistant_nora_web_context.ts`
- `app/api/assistant_v7/3_groq_and_rag.ts`
- Canonici aggiornati:
- `docs/nora-operational-master.md`
- `docs/nora-brain-ai-continuity.md`
- `docs/nora-prompt-unico-continuazione.md`
- `docs/nora-governed-labor-sources.md`
- Comportamento nuovo:
- Nora prova a riusare fonti web pubbliche gia cercate prima di chiamare Brave/provider.
- La cache e globale solo per domande pubbliche sicure e non tenant-specifiche.
- Se la domanda contiene segnali del singolo locale, clienti, prenotazioni, tavoli, eventi, rubrica o dati privati, la cache resta spenta.
- La cache salva solo fonti normalizzate e contesto fonte, non la risposta finale del modello e non decisioni del ristorante.
- `3_groq_and_rag.ts` espone nei meta/log `noraWebCacheStatus`, `noraWebCacheScope`, `noraWebCacheKey`, `noraWebCacheTtlMs`, `noraWebCacheReason`.
- Stati: `hit`, `saved`, `miss`, `skipped`, `off`.
- Vincoli:
- nessuna UI, DB/schema, provider nuovi, planner write, POS Bridge, Supabase hardening, salvataggio persistente o promozione fonti.
- La futura versione seria con Supabase potra usare tabella `nora_web_search_cache`, query hash, TTL per ambito e audit consumo provider.
- Controlli: non eseguiti da Codex. Dare all'utente i comandi e proseguire solo dopo `verde`.

Nota Nora Persistent Web Search Cache del 2026-05-06:
- Step chiuso localmente: `N.web.cache.db.1`.
- File creato:
- `supabase/migrations/20260506121000_nora_web_search_cache.sql`
- File modificati:
- `app/api/assistant_v7/assistant_nora_web_search_cache.ts`
- `app/api/assistant_v7/assistant_nora_web_context.ts`
- `app/api/assistant_v7/3_groq_and_rag.ts`
- Canonici aggiornati:
- `docs/nora-operational-master.md`
- `docs/nora-brain-ai-continuity.md`
- `docs/nora-prompt-unico-continuazione.md`
- `docs/nora-governed-labor-sources.md`
- Comportamento nuovo:
- Nora puo riusare fonti web pubbliche salvate in Supabase prima di chiamare Brave/provider.
- Ordine runtime: cache DB, cache in-process, provider.
- Se la cache DB non esiste, non e configurata o fallisce, Nora continua senza bloccare la risposta.
- La tabella e solo globale pubblica: niente dati tenant, niente clienti, niente prenotazioni, niente decisioni o procedure del ristorante.
- La cache salva fonti normalizzate e scadenza, non risposte finali Nora.
- RLS resta chiusa lato client; accesso solo runtime service role.
- Vincoli:
- nessuna UI, endpoint pubblico, provider nuovo, fonte governata, promozione fonti, planner write, POS Bridge o Supabase hardening.
- Controlli: non eseguiti da Codex. Dare all'utente i comandi e proseguire solo dopo `verde`.

Nota Nora Web Knowledge Candidates del 2026-05-06:
- Step chiuso localmente: `N.web.knowledge_candidate.1`.
- File creato:
- `app/api/assistant_v7/assistant_nora_web_knowledge_candidate.ts`
- Migration creata:
- `supabase/migrations/20260506123000_nora_web_knowledge_candidates.sql`
- File modificati:
- `app/api/assistant_v7/assistant_nora_web_context.ts`
- `app/api/assistant_v7/3_groq_and_rag.ts`
- Canonici aggiornati:
- `docs/nora-operational-master.md`
- `docs/nora-brain-ai-continuity.md`
- `docs/nora-prompt-unico-continuazione.md`
- `docs/nora-governed-labor-sources.md`
- Comportamento nuovo:
- Dopo una ricerca web pubblica riuscita, Nora puo salvare un candidato revisionabile con fonti, topic, dominio, rischio e tipo pacco fonte.
- Il candidato puo nascere anche da cache hit, cosi una fonte pubblica gia riusata viene messa in coda review senza richiamare il provider.
- Il salvataggio candidato e soft-fail: se DB o tabella mancano, Nora continua.
- La risposta visibile non cambia: niente parole tecniche al ristoratore e nessuna promessa di conoscenza salvata.
- Vincoli:
- il candidato non e regola del locale, non e fonte governata, non e payroll/CCNL truth, non e procedura tenant e non e risposta finale Nora.
- nessuna UI, endpoint pubblico, provider nuovo, promozione fonti, planner write, POS Bridge o Supabase hardening.
- Controlli: non eseguiti da Codex. Dare all'utente i comandi e proseguire solo dopo `verde`.

Nota Nora Web Provider Quota del 2026-05-06:
- Step chiuso localmente: `N.web.provider_quota.1`.
- File creato:
- `app/api/assistant_v7/assistant_nora_web_provider_quota.ts`
- Migration creata:
- `supabase/migrations/20260506124500_nora_web_provider_usage.sql`
- File modificati:
- `app/api/assistant_v7/assistant_nora_web_provider_router.ts`
- `app/api/assistant_v7/assistant_nora_web_context.ts`
- Canonici aggiornati:
- `docs/nora-operational-master.md`
- `docs/nora-brain-ai-continuity.md`
- `docs/nora-prompt-unico-continuazione.md`
- `docs/nora-governed-labor-sources.md`
- Comportamento nuovo:
- Prima di chiamare un provider web, Nora controlla soglie mensili opzionali.
- Dopo una chiamata reale registra uso provider in `nora_web_provider_usage`.
- Se Brave e oltre quota, il router puo provare il provider successivo in `NORA_WEB_PROVIDER_ORDER`.
- Se nessun provider e disponibile, Nora non finge fonti e resta prudente.
- Env opzionali:
- `NORA_WEB_PROVIDER_QUOTA_ENABLED=false`
- `NORA_WEB_MONTHLY_GLOBAL_LIMIT=...`
- `NORA_WEB_BRAVE_MONTHLY_LIMIT=...`
- `NORA_WEB_TAVILY_MONTHLY_LIMIT=...`
- `NORA_WEB_GEMINI_MONTHLY_LIMIT=...`
- `NORA_WEB_SERPER_MONTHLY_LIMIT=...`
- Vincoli:
- la tabella salva solo hash query e metadati provider, non domanda grezza, dati tenant, clienti, prenotazioni o risposte finali.
- nessuna UI, endpoint pubblico, provider nuovo, fonte governata, promozione fonti, planner write, POS Bridge o Supabase hardening.
- Controlli: non eseguiti da Codex. Dare all'utente i comandi e proseguire solo dopo `verde`.

Nota Nora Web Provider Fallbacks del 2026-05-06:
- Step chiuso localmente: `N.web.providers.1`.
- File modificati:
- `app/api/assistant_v7/assistant_nora_web_providers.ts`
- `app/api/assistant_v7/assistant_nora_web_provider_router.ts`
- Canonici aggiornati:
- `docs/nora-operational-master.md`
- `docs/nora-brain-ai-continuity.md`
- `docs/nora-prompt-unico-continuazione.md`
- `docs/nora-governed-labor-sources.md`
- Comportamento nuovo:
- Tavily, Serper e Gemini non sono piu solo predisposti: hanno chiamate provider reali.
- Brave resta primario.
- Tavily usa `https://api.tavily.com/search` con `TAVILY_API_KEY`.
- Serper usa `https://google.serper.dev/search` con `SERPER_API_KEY`.
- Gemini usa `generateContent` con `google_search` grounding e `GEMINI_API_KEY` o `GOOGLE_API_KEY`.
- Il router non inventa fonti: se provider spento, senza chiave, oltre quota o senza fonti, passa al successivo.
- Env consigliato:
- `NORA_WEB_PROVIDER_ORDER=brave,tavily,serper,gemini`
- `NORA_WEB_TAVILY_ENABLED=true`
- `NORA_WEB_SERPER_ENABLED=true`
- `NORA_WEB_GEMINI_ENABLED=false` finche non si decide di usarlo davvero.
- Vincoli:
- nessuna UI, endpoint pubblico, fonte governata, promozione fonti, planner write, POS Bridge o Supabase hardening.
- Controlli: non eseguiti da Codex. Dare all'utente i comandi e proseguire solo dopo `verde`.

Nota Nora Checklist Follow-up Settings Guard del 2026-05-06:
- Step chiuso localmente: `N.continuity.settings_followup.1`, poi allargato a `N.continuity.cross_context_followup.1`.
- File modificati:
- `app/api/assistant_v7/3_groq_and_rag.ts`
- `app/api/assistant_v7/assistant_conversation_continuity_probe.ts`
- Canonici aggiornati:
- `docs/nora-operational-master.md`
- `docs/nora-brain-ai-continuity.md`
- `docs/nora-prompt-unico-continuazione.md`
- `docs/nora-governed-labor-sources.md`
- Comportamento nuovo:
- Se Nora e su `/admin/settings` e l'utente fa un seguito breve come `si fai checklist` dopo un tema operativo vivo, la pagina Impostazioni non deve trascinarla su anagrafica/setup.
- La regola ora vale in qualunque contesto: checklist/formato, fonti, correzione, versione staff/cliente o WhatsApp continuano il tema vivo e non la pagina aperta.
- La continuita protetta spegne le uscite locali di agenda/task-state per queste trasformazioni e lascia arrivare la richiesta al modello con il tema attivo.
- Le conferme pure restano piu prudenti per non rompere i flussi guidati veri.
- Casi coperti in rehearsal: `settings_checklist_followup_keeps_topic`, `cross_page_checklist_followup_keeps_topic`.
- Vincoli:
- nessuna UI, provider web, DB/schema, fonte governata, promozione fonti, planner write, POS Bridge o Supabase hardening.
- Controlli: non eseguiti da Codex. Dare all'utente i comandi e proseguire solo dopo `verde`.

Nota Nora Direct User Commands del 2026-05-06:
- Step chiuso localmente: `N.direct.command.1`, poi esteso a `N.direct.command.rubrica.1`.
- File creato:
- `app/api/assistant_v7/assistant_nora_direct_user_command.ts`
- `app/api/assistant_v7/assistant_nora_contact_lookup.ts`
- File modificato:
- `app/api/assistant_v7/3_groq_and_rag.ts`
- Canonici aggiornati:
- `docs/nora-operational-master.md`
- `docs/nora-brain-ai-continuity.md`
- `docs/nora-prompt-unico-continuazione.md`
- `docs/nora-governed-labor-sources.md`
- Comportamento nuovo:
- I comandi espliciti del ristoratore devono passare prima del contesto pagina.
- Primo guard: WhatsApp. Frasi come `mi apri un messaggio whatsapp per William` non sono setup, non sono procedura e non sono richiesta fonti.
- Se c'e il numero, Nora prepara `open_whatsapp`; se manca, chiede solo il numero o il contatto corretto.
- Se il seguito e `prendilo dalla rubrica`, Nora cerca il nome nel tenant corrente su `customers`, senza uscire dal comando WhatsApp.
- Esiti: contatto unico con telefono -> apre WhatsApp; piu omonimi -> chiede quale; nessun telefono -> chiede solo il numero.
- Se il messaggio dopo corregge Nora con `non sto configurando`, il guard recupera il comando WhatsApp precedente e ripara.
- Vincoli:
- nessuna UI, invio automatico, provider web, DB/schema, fonte governata, planner write, POS Bridge o Supabase hardening.
- Controlli: non eseguiti da Codex. Dare all'utente i comandi e proseguire solo dopo `verde`.

Nota Nora Intention Memory del 2026-05-06:
- Step chiuso localmente: `N.intention.memory.1`.
- File creato:
- `app/api/assistant_v7/assistant_nora_intention_memory.ts`
- File modificati:
- `app/api/assistant_v7/assistant_nora_direct_user_command.ts`
- `app/api/assistant_v7/3_groq_and_rag.ts`
- Canonici aggiornati:
- `docs/nora-operational-master.md`
- `docs/nora-brain-ai-continuity.md`
- `docs/nora-prompt-unico-continuazione.md`
- `docs/nora-governed-labor-sources.md`
- Comportamento nuovo:
- Nora salva una memoria corta dell'obiettivo vivo, non solo dell'ultima frase.
- Primo caso vivo: `aprire WhatsApp per X`; salva destinatario, dato mancante `phone`, prossima mossa e messaggio sorgente.
- Se l'utente poi dice `prendilo dalla rubrica`, `cercalo nei contatti` o manda solo il numero, Nora continua quell'obiettivo.
- Il prompt runtime riceve `NORA_INTENTION_MEMORY_V1`, cosi la memoria intenzionale pesa anche quando la risposta passa dal modello.
- Vincoli:
- memoria in-process, tenant/session scoped, TTL breve; nessuna UI, DB/schema, invio automatico, provider web, fonte governata, planner write, POS Bridge o Supabase hardening.
- Controlli: non eseguiti da Codex. Dare all'utente i comandi e proseguire solo dopo `verde`.

Nota Nora Intention Core del 2026-05-06:
- Step chiuso localmente: `N.intent.core.1`.
- File creato:
- `app/api/assistant_v7/assistant_nora_intention_core.ts`
- File modificati:
- `app/api/assistant_v7/assistant_nora_intention_memory.ts`
- `app/api/assistant_v7/3_groq_and_rag.ts`
- Canonici aggiornati:
- `docs/nora-operational-master.md`
- `docs/nora-brain-ai-continuity.md`
- `docs/nora-prompt-unico-continuazione.md`
- `docs/nora-governed-labor-sources.md`
- Comportamento nuovo:
- Nora classifica l'intenzione prima del contesto pagina: consiglio operativo, tema regolato, food cost, ricerca fonti, azione di sistema, riparazione.
- Domini iniziali: hospitality/servizio, operations, food cost/menu, CCNL/lavoro, HACCP/allergeni/sicurezza alimentare, privacy/GDPR, adempimenti pubblici esercizi, clienti/rubrica, prenotazioni, staff, sistema WePAX.
- Se l'intenzione e chiara, protegge la richiesta da menu astratti, task-state non pertinenti e setup/pagina aperta.
- Il prompt runtime riceve `NORA_INTENTION_CORE_V1`.
- La memoria intenzionale corta puo salvare obiettivi vivi anche fuori WhatsApp.
- Vincoli:
- food cost e normative restano fail-closed; nessuna UI, DB/schema, provider nuovo, fonte governata, planner write, POS Bridge o Supabase hardening.
- Controlli: non eseguiti da Codex. Dare all'utente i comandi e proseguire solo dopo `verde`.

Nota Nora Intention Reply Posture del 2026-05-06:
- Step chiuso localmente: `N.intent.reply.1`.
- File creato:
- `app/api/assistant_v7/assistant_nora_intention_reply.ts`
- File modificato:
- `app/api/assistant_v7/3_groq_and_rag.ts`
- Canonici aggiornati:
- `docs/nora-operational-master.md`
- `docs/nora-brain-ai-continuity.md`
- `docs/nora-prompt-unico-continuazione.md`
- `docs/nora-governed-labor-sources.md`
- Comportamento nuovo:
- L'intention core ora genera anche una postura di risposta.
- Posture: direttrice operativa, consulente prudente, controller food cost, ricercatrice fonti, operatrice WePAX, riparazione empatica.
- Il prompt runtime riceve forma risposta, cosa fare, cosa evitare e chiusura utile.
- Obiettivo: Nora parla in modo piu assertivo, empatico e intenzionale, non solo piu protetto dai fallback.
- Vincoli:
- nessuna UI, DB/schema, provider nuovo, fonte governata, invio automatico, planner write, POS Bridge o Supabase hardening.
- Controlli: non eseguiti da Codex. Dare all'utente i comandi e proseguire solo dopo `verde`.

Nota Nora Domain Working Memory del 2026-05-06:
- Step chiuso localmente: `N.domain.memory.1`.
- File creato:
- `app/api/assistant_v7/assistant_nora_domain_working_memory.ts`
- File modificato:
- `app/api/assistant_v7/3_groq_and_rag.ts`
- Canonici aggiornati:
- `docs/nora-operational-master.md`
- `docs/nora-brain-ai-continuity.md`
- `docs/nora-prompt-unico-continuazione.md`
- `docs/nora-governed-labor-sources.md`
- Comportamento nuovo:
- Nora costruisce una memoria di lavoro breve del dominio vivo: area, intenzione, postura, obiettivi recenti, confini, dati mancanti e forma utile.
- Il prompt runtime riceve `NORA_DOMAIN_WORKING_MEMORY_V1`.
- Questo serve per continuita mentale: se l'utente continua con frasi corte, Nora resta sul tavolo giusto invece di chiedere menu astratti.
- La memoria non e una fonte di verita e non puo sostituire WePAX, manuali, fonti governate o dati reali.
- Vincoli:
- in-process, tenant/session scoped, TTL breve; nessuna UI, DB/schema, provider nuovo, fonte governata, cache DB, planner write, POS Bridge o Supabase hardening.
- Controlli: non eseguiti da Codex. Dare all'utente i comandi e proseguire solo dopo `verde`.

Nota Nora Domain Director Bridge del 2026-05-06:
- Step chiuso localmente: `N.domain.director_bridge.1`.
- File creato:
- `app/api/assistant_v7/assistant_nora_domain_director_bridge.ts`
- File modificati:
- `app/api/assistant_v7/assistant_right_hemisphere_runtime.ts`
- `app/api/assistant_v7/3_groq_and_rag.ts`
- Canonici aggiornati:
- `docs/nora-operational-master.md`
- `docs/nora-brain-ai-continuity.md`
- `docs/nora-prompt-unico-continuazione.md`
- `docs/nora-governed-labor-sources.md`
- Comportamento nuovo:
- La memoria di dominio viene passata anche all'emisfero destro.
- Il bridge allinea area viva, piano direttore, qualita risposta e bussola di ragionamento.
- Nora deve restare coerente: se il tema vivo e food cost, ragiona per margine e dati; se e regolato, presidia; se e operativo, prende posizione.
- Il blocco `NORA_DOMAIN_DIRECTOR_BRIDGE_V1` non aggiunge dati, fonti o memoria persistente: impedisce solo che la risposta si scomponga.
- Vincoli:
- nessuna UI, DB/schema, provider nuovo, fonte governata, cache DB, invio automatico, planner write, POS Bridge o Supabase hardening.
- Controlli: non eseguiti da Codex. Dare all'utente i comandi e proseguire solo dopo `verde`.

Nota Nora Owner Next Move del 2026-05-06:
- Step chiuso localmente: `N.owner.next_move.1`.
- File creato:
- `app/api/assistant_v7/assistant_nora_owner_next_move.ts`
- File modificato:
- `app/api/assistant_v7/assistant_right_hemisphere_runtime.ts`
- Canonici aggiornati:
- `docs/nora-operational-master.md`
- `docs/nora-brain-ai-continuity.md`
- `docs/nora-prompt-unico-continuazione.md`
- `docs/nora-governed-labor-sources.md`
- Comportamento nuovo:
- Nora riceve una mossa primaria: produrre output pronto, chiedere un solo dato, verificare fonti, presidiare, impostare calcolo o agire nel sistema.
- Se la richiesta e chiara, deve produrre una prima versione utile invece di chiedere subito il formato.
- Esempi attesi: checklist, messaggio cliente, procedura staff, piano breve, formula food cost, controllo fonte.
- Vincoli:
- non autorizza invii/salvataggi automatici, non inventa dati o fonti, non cambia UI, DB/schema, provider, fonti governate o planner write.
- Controlli: non eseguiti da Codex. Dare all'utente i comandi e proseguire solo dopo `verde`.

Nota Nora Owner Next Move Rehearsal del 2026-05-06:
- Step chiuso localmente: `N.owner.next_move.rehearsal.1`.
- File creato:
- `app/api/assistant_v7/assistant_nora_owner_next_move_rehearsal.ts`
- File modificato:
- `app/api/assistant_v7/assistant_right_hemisphere_runtime.ts`
- Canonici aggiornati:
- `docs/nora-operational-master.md`
- `docs/nora-brain-ai-continuity.md`
- `docs/nora-prompt-unico-continuazione.md`
- `docs/nora-governed-labor-sources.md`
- Comportamento nuovo:
- L'emisfero destro riceve una rehearsal della prossima mossa.
- Casi: idee accoglienza, checklist follow-up, fonti allergeni, food cost senza numeri, WhatsApp, adempimento pubblico esercizio.
- Serve a impedire regressioni verso menu astratti quando Nora puo gia produrre una prima risposta utile.
- Vincoli:
- non aggiunge dati, fonti, memoria, azioni, UI, DB/schema, provider, fonti governate o planner write.
- Controlli: non eseguiti da Codex. Dare all'utente i comandi e proseguire solo dopo `verde`.

Nota Nora Memory Governance del 2026-05-06:
- Step chiuso localmente: `N.memory.governance.1`.
- File creato:
- `app/api/assistant_v7/assistant_nora_memory_governance.ts`
- File modificato:
- `app/api/assistant_v7/3_groq_and_rag.ts`
- Canonici aggiornati:
- `docs/nora-operational-master.md`
- `docs/nora-brain-ai-continuity.md`
- `docs/nora-prompt-unico-continuazione.md`
- `docs/nora-governed-labor-sources.md`
- Comportamento nuovo:
- Nora governa il passaggio da memoria di conversazione a candidato persistente.
- Se il tema e regolato, fonte esterna, food cost senza dati o segnale debole, il write persistente viene bloccato.
- Se il candidato e ammesso, resta comunque valido solo dopo salvataggio verificato dal sistema.
- Il prompt runtime riceve `NORA_MEMORY_GOVERNANCE_V1`.
- Vincoli:
- nessuna UI, DB/schema, provider nuovo, fonte governata, cache DB, invio automatico, planner write, POS Bridge o Supabase hardening.
- Controlli: non eseguiti da Codex. Dare all'utente i comandi e proseguire solo dopo `verde`.

Nota Nora Memory Governance Rehearsal del 2026-05-06:
- Step chiuso localmente: `N.memory.governance.rehearsal.1`.
- File creato:
- `app/api/assistant_v7/assistant_nora_memory_governance_rehearsal.ts`
- File modificato:
- `app/api/assistant_v7/3_groq_and_rag.ts`
- Canonici aggiornati:
- `docs/nora-operational-master.md`
- `docs/nora-brain-ai-continuity.md`
- `docs/nora-prompt-unico-continuazione.md`
- `docs/nora-governed-labor-sources.md`
- Comportamento nuovo:
- Nora riceve una rehearsal del governo memoria.
- Casi controllati: candidato operativo forte, tema regolato, fonte esterna, food cost senza input verificati, tema solo sessione, rumore debole.
- Serve a impedire memoria stabile indebita e falsi annunci di salvataggio.
- Vincoli:
- non aggiunge dati, fonti, memoria, azioni, UI, DB/schema, provider, fonti governate o planner write.
- Controlli: non eseguiti da Codex. Dare all'utente i comandi e proseguire solo dopo `verde`.

Nota Backlog Futuro Admin Menu del 2026-05-06:
- Da fare solo dopo chiusura memoria Nora e dopo pipeline Director UI/master.
- Obiettivo: creare pagina admin reale `Menu` su `/admin/menu`, file `app/admin/menu/page.tsx`.
- Prima verificare vecchia route Menu, sidebar/admin navigation, eventuali route group e componenti esistenti.
- Non usare come base una vecchia pagina pubblica/demo con dati hardcoded, carrello o `menuItems` finti.
- Se vecchia pagina e fuori admin e non usata, lasciarla e segnalarla; se confligge con `/admin/menu`, sostituirla.
- Modulo: Menu.
- Sottotitolo: Gestione menu, ricette, materie prime e margini.
- Tab: Situazione, Materie prime, Ricette, Menu, Riordini collegati, Prezzi mercato.
- V1:
- layout coerente admin WePAX;
- dashboard ricette, materie prime, food cost medio, ricette sopra soglia, margine medio, menu attivi, materie prime da controllare;
- stato vuoto gentile se tabelle assenti;
- CRUD base materie prime, ricette, menu;
- composizione ricette con ingredienti/quantita;
- composizione menu con ricette/prodotti;
- calcolo costo ricetta, food cost %, margine lordo, prezzo consigliato, costo menu;
- predisposizione riordini senza FK inventate;
- UI prezzi mercato con "Controlla prezzo" e messaggio "Controllo prezzi non ancora configurato." se manca endpoint.
- Tabelle Supabase se mancanti: `menu_food_ingredients`, `menu_food_recipes`, `menu_food_recipe_items`, `menu_food_menus`, `menu_food_menu_items`, `menu_food_price_checks`.
- Usare RLS tenant-safe con `restaurant_id` e pattern repo; no policy inventate se esiste helper/pattern.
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
- Regole: UI da ristoratore, no termini tecnici visibili, tenant-first, fail-closed, TS strict, no cast bugiardi, `DBRaw -> normalize -> UI-safe`, niente Gemini, niente dati finti salvati, non rompere sidebar o pagine pubbliche.
- Commit futuro suggerito: `feat(menu): add admin menu food cost workspace`.
- Controlli futuri: `npm run lint -- app/admin/menu`, `npm run typecheck`.

Nota Nora Memory Identity del 2026-05-06:
- Step chiuso localmente: `N.memory.identity.1`.
- File creati:
- `app/api/assistant_v7/assistant_nora_memory_identity.ts`
- `app/api/assistant_v7/assistant_nora_memory_identity_rehearsal.ts`
- File modificati:
- `app/api/assistant_v7/assistant_nora_memory_governance.ts`
- `app/api/assistant_v7/3_groq_and_rag.ts`
- Canonici aggiornati:
- `docs/nora-operational-master.md`
- `docs/nora-brain-ai-continuity.md`
- `docs/nora-prompt-unico-continuazione.md`
- `docs/nora-governed-labor-sources.md`
- Comportamento nuovo:
- Nora classifica il tipo di memoria prima del governo memoria: ricordo operativo, preferenza locale, decisione aperta, fonte esterna, dato numerico, regola regolata, sessione o rumore.
- Il blocco `NORA_MEMORY_IDENTITY_V1` entra prima di `NORA_MEMORY_GOVERNANCE_V1`.
- Il blocco `NORA_MEMORY_IDENTITY_REHEARSAL` controlla casi deterministici per evitare memoria stabile indebita e falsi annunci di salvataggio.
- Il governo memoria riceve `memory_identity` e `memory_identity_class`; un candidato persistente passa solo se la classe e `persistent_candidate`.
- Regola confermata: Nora parla di salvataggio solo dopo conferma reale del sistema.
- Vincoli:
- nessuna UI, DB/schema, provider nuovo, fonte governata, cache DB, invio automatico, planner write, POS Bridge o Supabase hardening.
- Controlli: non eseguiti da Codex. Dare all'utente i comandi e proseguire solo dopo `verde`.

Nota Nora Memory Recall Policy del 2026-05-07:
- Step chiuso localmente: `N.memory.recall_policy.1`.
- File creati:
- `app/api/assistant_v7/assistant_nora_memory_recall_policy.ts`
- `app/api/assistant_v7/assistant_nora_memory_recall_policy_rehearsal.ts`
- File modificato:
- `app/api/assistant_v7/3_groq_and_rag.ts`
- Canonici aggiornati:
- `docs/nora-operational-master.md`
- `docs/nora-brain-ai-continuity.md`
- `docs/nora-prompt-unico-continuazione.md`
- `docs/nora-governed-labor-sources.md`
- Comportamento nuovo:
- Nora decide quando usare memoria esistente nella risposta: usarla subito, usarla come contesto, tenerla sullo sfondo, verificarla prima o bloccarla.
- La decisione usa identita memoria, governo memoria, memoria di continuita gia caricata e messaggio utente.
- Il blocco `NORA_MEMORY_RECALL_POLICY_V1` entra nel prompt runtime dopo identita/governo memoria.
- Il blocco `NORA_MEMORY_RECALL_POLICY_REHEARSAL` controlla che Nora usi memoria salvata solo se pertinente, non confonda sessione con memoria stabile, verifichi regolati/fonti/numeri e blocchi rumore.
- Regola confermata: Nora non deve dire "me lo ricordo" o equivalenti se non c'e memoria salvata, pertinente e richiamabile.
- Vincoli:
- nessuna UI, DB/schema, provider nuovo, fonte governata, cache DB, invio automatico, planner write, POS Bridge o Supabase hardening.
- Controlli: non eseguiti da Codex. Dare all'utente i comandi e proseguire solo dopo `verde`.

Nota Nora Memory Decay del 2026-05-07:
- Step chiuso localmente: `N.memory.decay.1`.
- File creati:
- `app/api/assistant_v7/assistant_nora_memory_decay_policy.ts`
- `app/api/assistant_v7/assistant_nora_memory_decay_rehearsal.ts`
- File modificato:
- `app/api/assistant_v7/3_groq_and_rag.ts`
- Canonici aggiornati:
- `docs/nora-operational-master.md`
- `docs/nora-brain-ai-continuity.md`
- `docs/nora-prompt-unico-continuazione.md`
- `docs/nora-governed-labor-sources.md`
- Comportamento nuovo:
- Nora assegna alla memoria richiamabile uno stato di vita: protetta, fresca, morbida di sessione, da verificare o scaduta/bloccata.
- La policy usa identita memoria, recall policy, memoria di continuita gia caricata e data di servizio.
- Il blocco `NORA_MEMORY_DECAY_V1` entra nel prompt runtime dopo la recall policy.
- Il blocco `NORA_MEMORY_DECAY_REHEARSAL` controlla che Nora non usi memoria vecchia o debole come base, non trasformi sessione in promessa futura e verifichi regolati/fonti/numeri.
- Regola confermata: Nora puo usare memoria viva e pertinente, ma non deve dire o far intendere che una traccia resta valida per sempre.
- Vincoli:
- nessuna UI, DB/schema, provider nuovo, fonte governata, cache DB, invio automatico, planner write, POS Bridge o Supabase hardening.
- Controlli: non eseguiti da Codex. Dare all'utente i comandi e proseguire solo dopo `verde`.

Nota Nora Memory Claim Contract del 2026-05-07:
- Step chiuso localmente: `N.memory.claim_contract.1`.
- File creati:
- `app/api/assistant_v7/assistant_nora_memory_claim_contract.ts`
- `app/api/assistant_v7/assistant_nora_memory_claim_contract_rehearsal.ts`
- File modificato:
- `app/api/assistant_v7/3_groq_and_rag.ts`
- Canonici aggiornati:
- `docs/nora-operational-master.md`
- `docs/nora-brain-ai-continuity.md`
- `docs/nora-prompt-unico-continuazione.md`
- `docs/nora-governed-labor-sources.md`
- Comportamento nuovo:
- Nora riceve un contratto esplicito su cosa puo dire della memoria: salvataggio confermato, memoria esistente, uso silenzioso, verifica o nessun claim.
- Il blocco `NORA_MEMORY_CLAIM_CONTRACT_V1` entra nel prompt runtime dopo il decadimento memoria.
- Il blocco `NORA_MEMORY_CLAIM_CONTRACT_REHEARSAL` controlla che falsi salvataggi, falsi ricordi e falsi "ho imparato" restino bloccati.
- Prima del `buildReply`, un audit finale rimuove dalla risposta eventuali frasi di memoria non autorizzate dal sistema.
- Regola confermata: Nora non deve mai dire che ha salvato, imparato o ricordera qualcosa se il sistema non lo conferma; se usa solo continuita, parla del lavoro del locale, non della memoria.
- Vincoli:
- nessuna UI, DB/schema, provider nuovo, fonte governata, cache DB, invio automatico, planner write, POS Bridge o Supabase hardening.
- Controlli: non eseguiti da Codex. Dare all'utente i comandi e proseguire solo dopo `verde`.

Nota Nora WhatsApp Presence del 2026-05-07:
- Step chiuso localmente: `N.human.whatsapp_presence.1`.
- File creato:
- `app/api/assistant_v7/assistant_nora_whatsapp_presence.ts`
- File modificato:
- `app/api/assistant_v7/3_groq_and_rag.ts`
- Canonici aggiornati:
- `docs/nora-operational-master.md`
- `docs/nora-brain-ai-continuity.md`
- `docs/nora-prompt-unico-continuazione.md`
- `docs/nora-governed-labor-sources.md`
- Comportamento nuovo:
- Nora puo usare una sola emoticon leggera stile WhatsApp quando la risposta e operativa, sicura e non sensibile.
- Il blocco `NORA_WHATSAPP_PRESENCE_V1` entra nel prompt runtime.
- L'audit finale aggiunge l'emoticon solo alla prima riga adatta, mai in modo automatico su ogni risposta.
- Blocchi: regolati, CCNL, HACCP, privacy, allergeni, adempimenti, fonti mancanti, errori, memoria/salvataggi, criticita e numeri incerti.
- Obiettivo: piu presenza umana, senza diventare chat generica o perdere tono da direttrice operativa del locale.
- Vincoli:
- nessuna UI, DB/schema, provider nuovo, fonte governata, cache DB, invio automatico, planner write, POS Bridge o Supabase hardening.
- Controlli: non eseguiti da Codex. Dare all'utente i comandi e proseguire solo dopo `verde`.

Nota Nora Human Follow-Through del 2026-05-07:
- Step chiuso localmente: `N.human.followthrough.1`.
- File creati:
- `app/api/assistant_v7/assistant_nora_human_followthrough.ts`
- `app/api/assistant_v7/assistant_nora_human_followthrough_rehearsal.ts`
- File modificato:
- `app/api/assistant_v7/3_groq_and_rag.ts`
- Canonici aggiornati:
- `docs/nora-operational-master.md`
- `docs/nora-brain-ai-continuity.md`
- `docs/nora-prompt-unico-continuazione.md`
- `docs/nora-governed-labor-sources.md`
- Comportamento nuovo:
- Nora riceve una micro-regia umana per aprire risposte operative sicure in modo piu naturale.
- Modi: apertura calda, traccia pronta, focus operativo, riparazione calma, azione sistema, spento.
- Il prompt runtime riceve `NORA_HUMAN_FOLLOWTHROUGH_V1`.
- Il prompt runtime riceve anche `NORA_HUMAN_FOLLOWTHROUGH_REHEARSAL`.
- Dopo il contratto memoria e prima della presenza WhatsApp, un audit finale puo aggiungere una sola riga iniziale breve, per esempio `Ok, ci sono:` o `Ti preparo una prima traccia:`.
- Blocchi:
- niente apertura colloquiale su CCNL, HACCP, privacy, allergeni, adempimenti, fonti mancanti, numeri incerti, food cost senza dati, errori, criticita o claim di memoria/salvataggio.
- La regia non aggiunge dati, fonti, memoria, calcoli, promesse o azioni: cambia solo la postura quando la risposta e gia sicura.
- Vincoli:
- nessuna UI, DB/schema, provider nuovo, fonte governata, cache DB, invio automatico, planner write, POS Bridge o Supabase hardening.
- Controlli: non eseguiti da Codex. Dare all'utente i comandi e proseguire solo dopo `verde`.

Nota Nora Prompt Compression del 2026-05-07:
- Step chiuso localmente: `N.prompt.compression.1`.
- File modificato:
- `app/api/assistant_v7/assistant_nora_prompt.ts`
- Base applicata:
- `C:\Users\Pc2\Downloads\assistant_nora_prompt_v2.ts`
- Canonici aggiornati:
- `docs/nora-operational-master.md`
- `docs/nora-brain-ai-continuity.md`
- `docs/nora-prompt-unico-continuazione.md`
- `docs/nora-governed-labor-sources.md`
- Comportamento nuovo:
- il prompt stabile Nora e stato compresso rimuovendo ripetizioni tra stile, answer e divieti;
- il tono vive ora in `VOCE E TONO`;
- le formule astratte sono sostituite da ancore operative: decisa, sensibile, vera;
- la prevalenza dei contesti e piu netta: dati live e grounding WePAX, contesto reale del turno, standards locali, saperi stabili.
- Aggiunta di sicurezza:
- nel campo `answer` Nora non deve esporre termini interni/tecnici come builder, debug, runtime, fallback, intent, router, flow, task state, LLM, RAG, endpoint, provider, raw o JSON.
- Motivo:
- meno token nel prompt stabile significa piu spazio per contesto reale, memoria, fonti e segnali live senza annacquare le istruzioni iniziali.
- Vincoli:
- nessuna UI, DB/schema, provider nuovo, fonte governata, cache DB, invio automatico, planner write, POS Bridge o Supabase hardening.
- Controlli: non eseguiti da Codex. Dare all'utente i comandi e proseguire solo dopo `verde`.

Nota Nora Owner Decision Dialogue del 2026-05-07:
- Step chiuso localmente: `N.owner.decision_dialogue.1`.
- File creati:
- `app/api/assistant_v7/assistant_nora_owner_decision_dialogue.ts`
- `app/api/assistant_v7/assistant_nora_owner_decision_dialogue_rehearsal.ts`
- File modificato:
- `app/api/assistant_v7/assistant_right_hemisphere_runtime.ts`
- Canonici aggiornati:
- `docs/nora-operational-master.md`
- `docs/nora-brain-ai-continuity.md`
- `docs/nora-prompt-unico-continuazione.md`
- `docs/nora-governed-labor-sources.md`
- Comportamento nuovo:
- Nora ha una regia decisionale per il dialogo con il titolare.
- Se il titolare chiede cosa farebbe Nora, Nora prende posizione e non scarica tre alternative generiche.
- Se chiede un confronto, Nora resta su massimo due strade e poi sceglie.
- Se propone un'idea debole, Nora dice cosa regge e cosa correggere senza demolirla.
- Se chiede di rifinire, Nora produce una prima versione utile.
- Su regolati, fonti, food cost/numeri mancanti e dati bloccanti, Nora resta prudente e chiede una sola cosa quando serve.
- Il prompt runtime riceve `NORA_OWNER_DECISION_DIALOGUE_V1` e `NORA_OWNER_DECISION_DIALOGUE_REHEARSAL`.
- Vincoli:
- nessuna UI, DB/schema, provider nuovo, fonte governata, cache DB, invio automatico, planner write, POS Bridge o Supabase hardening.
- Controlli: non eseguiti da Codex. Dare all'utente i comandi e proseguire solo dopo `verde`.

Nota Nora Owner Decision Register del 2026-05-07:
- Step chiuso localmente: `N.owner.decision_register.1`.
- File creati:
- `app/api/assistant_v7/assistant_nora_owner_decision_register.ts`
- `app/api/assistant_v7/assistant_nora_owner_decision_register_rehearsal.ts`
- File modificati:
- `app/api/assistant_v7/assistant_nora_owner_decision_dialogue.ts`
- `app/api/assistant_v7/assistant_right_hemisphere_runtime.ts`
- Canonici aggiornati:
- `docs/nora-operational-master.md`
- `docs/nora-brain-ai-continuity.md`
- `docs/nora-prompt-unico-continuazione.md`
- `docs/nora-governed-labor-sources.md`
- Comportamento nuovo:
- Nora distingue il registro decisionale prima di rifinire la risposta.
- Se e servizio immediato, risponde corta e concreta: cosa fare adesso, chi guarda, controllo rapido.
- Se e scelta strategica, ragiona con criteri, rischi, incertezza utile, segnali mancanti e scelta consigliata.
- Se e pianificazione operativa, trasforma la scelta in sequenza breve con reparto/persona e controllo.
- Se e regolato o fontato, resta prudente e separa presidio operativo da verifica competente.
- Se la richiesta e troppo ambigua, chiede una sola cosa: e una decisione per adesso o una scelta piu strutturale?
- Il prompt runtime riceve `NORA_OWNER_DECISION_REGISTER_V1` e `NORA_OWNER_DECISION_REGISTER_REHEARSAL`.
- Vincoli:
- nessuna UI, DB/schema, provider nuovo, fonte governata, cache DB, invio automatico, planner write, POS Bridge o Supabase hardening.
- Controlli: non eseguiti da Codex. Dare all'utente i comandi e proseguire solo dopo `verde`.

Nota Nora Owner Decision Register Boundary del 2026-05-07:
- Step chiuso localmente: `N.owner.decision_register.boundary.1`.
- File creati:
- `app/api/assistant_v7/assistant_nora_owner_decision_register_boundary.ts`
- `app/api/assistant_v7/assistant_nora_owner_decision_register_boundary_rehearsal.ts`
- File modificati:
- `app/api/assistant_v7/assistant_nora_owner_decision_dialogue.ts`
- `app/api/assistant_v7/assistant_right_hemisphere_runtime.ts`
- Canonici aggiornati:
- `docs/nora-operational-master.md`
- `docs/nora-brain-ai-continuity.md`
- `docs/nora-prompt-unico-continuazione.md`
- `docs/nora-governed-labor-sources.md`
- Comportamento nuovo:
- Nora intercetta decisioni miste tra urgenza del servizio e peso strutturale.
- Valuta reversibilita, superfici d'impatto, superficie prioritaria, regola conflitto, mossa sicura immediata e cornice decisionale rimandata.
- Se esiste una mossa prudente, Nora non chiede chiarimenti: la propone e poi spiega cosa osservare dopo.
- Gli spostamenti di persone tra sala/bar/cucina nel turno sono un segnale di possibile peso strutturale se possono toccare ospite, standard, squadra o copertura.
- Se non sa che una persona e critica, non lo inventa: usa una formula condizionale.
- La scala di protezione e: compliance, guest, quality standard, team, role hierarchy, margin.
- Il prompt runtime riceve `NORA_OWNER_DECISION_REGISTER_BOUNDARY_V1` e `NORA_OWNER_DECISION_REGISTER_BOUNDARY_REHEARSAL`.
- Vincoli:
- nessuna UI, DB/schema, provider nuovo, fonte governata, cache DB, invio automatico, planner write, POS Bridge o Supabase hardening.
- Controlli: non eseguiti da Codex. Dare all'utente i comandi e proseguire solo dopo `verde`.

Nota Nora Operational Experience del 2026-05-07:
- Step chiuso localmente: `N.memory.operational_experience.1`.
- File creati:
- `app/api/assistant_v7/assistant_nora_operational_experience.ts`
- `app/api/assistant_v7/assistant_nora_operational_experience_rehearsal.ts`
- File modificato:
- `app/api/assistant_v7/assistant_right_hemisphere_runtime.ts`
- Canonici aggiornati:
- `docs/nora-operational-master.md`
- `docs/nora-brain-ai-continuity.md`
- `docs/nora-prompt-unico-continuazione.md`
- `docs/nora-governed-labor-sources.md`
- Comportamento nuovo:
- Nora riceve una lente di esperienza operativa: eccezione vissuta, silenzio da presidiare, ritmo del servizio e precedente simile.
- Usa solo memoria gia caricata e messaggio corrente; non crea nuove abitudini, non salva nulla e non dice di aver imparato.
- Il layer non ha voce propria: non produce frasi visibili e non genera output diretto. Passa solo segnali al destro, che decide se e come usarli.
- Se il riconoscimento e solo analogia debole, Nora deve segnalarlo con prudenza e non concludere come se fosse un precedente certo.
- Durante picco o urgenza stringe sulla mossa immediata; a servizio piu respirato puo aprire ragionamento e verifica.
- Se manca un aggiornamento, non colpevolizza: propone controllo leggero.
- Se il precedente non ha esito in memoria, Nora non inventa che sia andato bene o male.
- Il prompt runtime riceve `NORA_OPERATIONAL_EXPERIENCE_V1` e `NORA_OPERATIONAL_EXPERIENCE_REHEARSAL`.
- Vincoli:
- nessuna UI, DB/schema, provider nuovo, fonte governata, cache DB, invio automatico, planner write, POS Bridge o Supabase hardening.
- Controlli: non eseguiti da Codex. Dare all'utente i comandi e proseguire solo dopo `verde`.

Nota Nora Capabilities Direct Answer del 2026-05-07:
- Step chiuso localmente: `N.capabilities.direct_answer.1`.
- File modificati:
- `app/api/assistant_v7/assistant_groq_fallback_helpers.ts`
- `app/api/assistant_v7/3_groq_and_rag.ts`
- `app/api/assistant_v7/assistant_nora_prompt.ts`
- Canonici aggiornati:
- `docs/nora-operational-master.md`
- `docs/nora-brain-ai-continuity.md`
- `docs/nora-prompt-unico-continuazione.md`
- `docs/nora-governed-labor-sources.md`
- Comportamento nuovo:
- Nora risponde direttamente alle richieste "cosa puoi fare", "come puoi aiutarmi", "fammi un elenco", "quali funzioni hai" e simili.
- Il guard include anche varianti colloquiali corte da uso reale, per esempio "dimmi cosa fai", "in cosa mi aiuti", "a cosa servi", "cosa sai fare tu" e "come funzioni".
- Criterio di confine: "cosa fai?" senza contesto e autopresentazione; "cosa fai con questo tavolo/la prenotazione/questo cliente" e operativo e non deve attivare la mappa capacita.
- Non chiede se l'utente vuole procedura, consiglio, messaggio cliente, ricerca fonti o piano di lavoro.
- Se la richiesta viene ripetuta entro pochi messaggi, Nora non ripete una domanda di chiarimento.
- La risposta stabile e una mappa operativa per aree del ristorante e chiude con una sola domanda su quale area aprire.
- Vincoli:
- nessuna UI, DB/schema, provider nuovo, fonte governata, cache DB, invio automatico, planner write, POS Bridge o Supabase hardening.
- Controlli: non eseguiti da Codex. Dare all'utente i comandi e proseguire solo dopo `verde`.

Nota Nora Tenant Operating Constitution Schema del 2026-05-07:
- Step chiuso localmente: `N.tenant.standards.1`.
- File creato:
- `supabase/migrations/20260507130000_tenant_operating_constitution.sql`
- Canonici aggiornati:
- `docs/nora-operational-master.md`
- `docs/nora-brain-ai-continuity.md`
- `docs/nora-prompt-unico-continuazione.md`
- `docs/nora-governed-labor-sources.md`
- Comportamento/schema nuovo:
- base Supabase per costituzione operativa del locale: costituzioni, principi, revisioni e conflitti;
- una sola versione `published` per tenant tramite indice unico parziale;
- principi per area con severita e eccezioni approvate;
- revisioni con diff, motivo, approvatore, versione precedente/successiva e origine del cambio;
- conflitti come coda di revisione owner-facing con status e resolution.
- Regola prodotto:
- lo standard approvato non viene sovrascritto dalla memoria vissuta;
- Nora non risolve mai un conflitto da sola;
- Nora segnala la tensione e il titolare decide: conferma standard, aggiunge eccezione, aggiorna costituzione o scarta.
- Vincoli:
- nessuna UI, onboarding conversazionale, writer automatico, runtime Nora, prompt nuovo, invio automatico, planner write, POS Bridge o Supabase schema hardening generico.
- Controlli: non eseguiti da Codex. Dare all'utente i comandi e proseguire solo dopo `verde`.

Nota Nora Tenant Operating Constitution Runtime del 2026-05-07:
- Step chiuso localmente: `N.tenant.standards.runtime.1`.
- File creato:
- `app/api/assistant_v7/assistant_tenant_operating_constitution_context.ts`
- File modificati:
- `app/api/assistant_v7/assistant_restaurant_standards_context.ts`
- `app/api/assistant_v7/assistant_groq_context_blocks.ts`
- `app/api/assistant_v7/assistant_restaurant_regulated_final_response_contract_probe.ts`
- `app/api/assistant_v7/3_groq_and_rag.ts`
- Canonici aggiornati:
- `docs/nora-operational-master.md`
- `docs/nora-brain-ai-continuity.md`
- `docs/nora-prompt-unico-continuazione.md`
- `docs/nora-governed-labor-sources.md`
- Comportamento nuovo:
- Nora prova a caricare la costituzione operativa pubblicata del tenant, usando solo `restaurant_id` e solo principi attivi;
- se manca DB, manca costituzione `published` o non ci sono principi attivi, il contesto resta spento;
- i principi approvati entrano nella corsia degli standard locali con severita, area, regola ed eccezioni;
- la costituzione pubblicata viene trattata come standard locale approvato dal titolare, prima della memoria e del mestiere generale ma dopo dati live/grounding WePAX;
- la memoria vissuta puo alzare una bandiera, non sovrascrivere lo standard.
- Regola forte:
- Nora non risolve da sola un conflitto tra standard e memoria e non dice che lo ha messo in coda se il writer non lo conferma.
- Vincoli:
- nessuna UI, onboarding conversazionale, writer conflitti, schema nuovo, prompt stabile, invio automatico, planner write, POS Bridge o fonti governate.
- Controlli: non eseguiti da Codex. Dare all'utente i comandi e proseguire solo dopo `verde`.

Nota Nora Tenant Constitution Conflict Audit del 2026-05-07:
- Step chiuso localmente: `N.tenant.standards.conflict_audit.1`.
- File creati:
- `app/api/assistant_v7/assistant_tenant_constitution_conflict_audit.ts`
- `app/api/assistant_v7/assistant_tenant_constitution_conflict_audit_rehearsal.ts`
- File modificato:
- `app/api/assistant_v7/assistant_right_hemisphere_runtime.ts`
- Canonici aggiornati:
- `docs/nora-operational-master.md`
- `docs/nora-brain-ai-continuity.md`
- `docs/nora-prompt-unico-continuazione.md`
- `docs/nora-governed-labor-sources.md`
- Comportamento nuovo:
- Nora riceve un audit di tensione tra costituzione pubblicata e memoria vissuta;
- l'audit usa solo standard pubblicati gia caricati e segnali esperienza gia presenti;
- classifica la tensione in possibile tensione, protezione standard, analogia debole o spento;
- espone superfici impatto: compliance, guest, quality standard, team, role hierarchy, margin;
- passa prompt e rehearsal all'emisfero destro.
- Regola forte:
- questo step non scrive conflitti in DB, non apre code e non risolve conflitti;
- Nora non deve dire che un conflitto e in coda senza conferma del sistema;
- memoria vissuta puo alzare bandiera, ma non sovrascrive la costituzione approvata.
- Vincoli:
- nessuna UI, schema, writer automatico conflitti, onboarding, prompt stabile, invio automatico, planner write, POS Bridge o fonti governate.
- Controlli: non eseguiti da Codex. Dare all'utente i comandi e proseguire solo dopo `verde`.

Nota Nora Labor Lane Context Guard del 2026-05-07:
- Step chiuso localmente: `N.labor.context_guard.1`.
- File creato:
- `app/api/assistant_v7/assistant_nora_labor_intent_guard.ts`
- File modificati:
- `app/api/assistant_v7/assistant_nora_labor_interview_bands.ts`
- `app/api/assistant_v7/assistant_groq_fallback_helpers.ts`
- Canonici aggiornati:
- `docs/nora-operational-master.md`
- `docs/nora-brain-ai-continuity.md`
- `docs/nora-prompt-unico-continuazione.md`
- `docs/nora-governed-labor-sources.md`
- Comportamento nuovo:
- la lane lavoro/colloquio non si accende piu solo per parole da ristorante come sala, cucina, cameriere, bar, fascia o responsabile;
- servono segnali reali di lavoro: costo, lordo, netto, paga, contratto, CCNL, assunzione, colloquio, candidato, regola contrattuale, livello+ore o seguito corto di un tema lavoro gia attivo;
- se la richiesta corrente e operativa, per esempio tavolo nervoso, responsabile nuovo stasera, Mario al bar, cliente/tavolo preferito o menu degustazione, il guard spegne la risposta diretta CCNL;
- il termine `livello` non basta da solo, perche puo indicare livello del locale o del servizio;
- il fallback costo lavoro usa lo stesso criterio e non eredita piu sala/cucina dal messaggio precedente.
- Rifinitura:
- `Stasera assumo un cameriere, tu cosa faresti?` non va trattata come CCNL puro;
- il guard la classifica come confine misto servizio/assunzione, spegne la risposta diretta lavoro e lascia passare il boundary decisionale;
- se invece l'utente chiede esplicitamente soldi, contratto, livello CCNL, ore, netto o costo azienda, la corsia lavoro puo rispondere.
- Vincoli:
- nessuna UI, DB/schema, fonte governata, export, planner write, POS Bridge o Supabase hardening.
- Controlli: non eseguiti da Codex. Dare all'utente i comandi e proseguire solo dopo `verde`.

Nota Nora Operational Direct Answers del 2026-05-07:
- Step chiuso localmente: `N.operational.direct_answers.1`.
- File creato:
- `app/api/assistant_v7/assistant_nora_operational_direct_answers.ts`
- File modificati:
- `app/api/assistant_v7/3_groq_and_rag.ts`
- `app/api/assistant_v7/assistant_groq_fallback_helpers.ts`
- `app/api/assistant_v7/assistant_meta_capability.ts`
- Canonici aggiornati:
- `docs/nora-operational-master.md`
- `docs/nora-brain-ai-continuity.md`
- `docs/nora-prompt-unico-continuazione.md`
- `docs/nora-governed-labor-sources.md`
- Comportamento nuovo:
- Nora ha una corsia deterministica per risposte operative vive owner-facing prima di capability e fallback generici;
- su tavolo nervoso con cameriere in ritardo e orario di servizio, Nora deve dare la sequenza immediata di recupero sala;
- su responsabile nuovo provato come capo sala stasera, Nora deve sequenziare prova controllata ora e valutazione dopo turno;
- su cliente che vuole sempre lo stesso tavolo ma si e lamentato vicino cucina, Nora deve proteggere comfort e standard senza promettere memoria o salvare finti dati;
- su menu degustazione con buon margine, Nora deve proporre una traccia concreta e chiedere solo la scelta bloccante carne/pesce/vegetariano;
- su `Stasera assumo un cameriere, tu cosa faresti?`, Nora deve trattare il caso come confine misto: copertura prudente ora, contratto/livello/costo solo se richiesti esplicitamente.
- Il fallback avanzato usa lo stesso helper come rete di sicurezza.
- `assistant_meta_capability.ts` non classifica piu i comandi concreti di menu come capability food-cost.
- Vincoli:
- nessuna UI, DB/schema, provider nuovo, fonte governata, cache DB, invio automatico, planner write, POS Bridge o Supabase hardening;
- nessun calcolo food cost inventato, nessuna memoria salvata dichiarata, nessun CCNL senza segnali economici/contrattuali veri.
- Controlli: non eseguiti da Codex. Dare all'utente i comandi e proseguire solo dopo `verde`.

Nota Nora Current Message Domain Precedence del 2026-05-22:
- `N.domain.current_message_precedence.1` chiuso localmente.
- Problema: il dominio pagina/modulo e utile ma puo dominare troppo quando l'utente fa una richiesta chiara su un altro ambito del ristorante.
- Regola attiva:
- messaggio corrente > pagina aperta, quando divergono e il messaggio e chiaro;
- pagina aperta = contesto;
- messaggio corrente = comando operativo;
- se il messaggio e ambiguo o corto, allora la pagina aiuta a sciogliere il contesto;
- se il messaggio e chiaro, Nora segue il dominio del messaggio.
- Evoluzione tecnica chiusa:
- `inferWepaxCurrentDomain` legge `userMessage + uiContext`;
- espone dominio messaggio, dominio pagina, conflitto, motivo e dominio finale;
- i domini medi superano la pagina solo con segnali espliciti come briefing, debrief, inizio/fine servizio, prossima mossa o priorita.
- Esempi:
- cockpit + `Fammi un menu degustazione` => menu/food cost;
- prenotazioni + `Ho il tavolo 8 nervoso` => sala/servizio live;
- HACCP + `Scrivimi un messaggio WhatsApp al cliente` => comunicazione cliente, salvo HACCP esplicito;
- qualunque pagina + `Che contratto faccio a un cameriere?` => lavoro/CCNL prudente.
- Vincoli:
- fail-closed, tenant-safe, nessun dato inventato, nessuna UI;
- non schiacciare flow attivi forti, prenotazioni in compilazione, chiarimenti pendenti o azioni sistema confermate;
- nuova logica in file dedicato, `3_groq_and_rag.ts` resta orchestratore.

Nota Guided Ops Sala, Prenotazioni E Check-in del 2026-05-22:
- Step chiusi localmente: `N.guided-ops.tables-room-readiness.1` e `N.guided-ops.reservations-checkin.1`.
- Gestione tavoli ora ha guida operativa breve: prossimo passo, occupati, prenotati/in arrivo, indisponibili e prenotazioni senza tavolo.
- Prenotazioni oggi ora ha prossimo passo e accessi rapidi a check-in e assegnazione tavoli.
- Check-in & Reception ora chiarisce il controllo d'arrivo: QR, tavolo e note cliente.
- Nora deve usare queste pagine come superfici operative reali: per `oggi` nelle prenotazioni porta a `/admin/prenotazioni`; per check-in resta su `/admin/checkin`; per tavoli porta a `/admin/tables/advanced-page`.
- Vincoli: nessuna nuova scrittura automatica prenotazione, nessun invio cliente, nessuna API nuova, nessun DB/schema/migration.
- Controlli: non eseguiti da Codex. Dare all'utente i comandi e proseguire solo dopo `verde`.

Nota Nora Front Office Autonomy Engine del 2026-05-22:
- Step chiuso localmente: `N.nora.frontoffice.autonomy-engine.1`.
- Nora ora ha un primo motore operativo sala/prenotazioni/check-in:
- richieste come `prepara la sala per stasera`, `sistema i tavoli`, `assegna i tavoli`, `chi arriva adesso`, `briefing accoglienza` non devono finire in sola guida pagina;
- Nora legge prenotazioni e tavoli reali del tenant per la giornata;
- costruisce quadro operativo, note sala e proposta tavoli per prenotazioni senza tavolo;
- se il ristoratore dice `applica proposta`, Nora prova ad aggiornare davvero prenotazione e tavolo;
- se trova collisioni o dati cambiati, non forza e manda alla mappa tavoli.
- Confine:
- azione interna e reversibile sul lavoro di sala;
- nessun messaggio cliente, nessuna cancellazione, nessuna modifica cliente, nessuna migration;
- conferma richiesta per applicare, non per preparare.
- Controlli: non eseguiti da Codex. Dare all'utente i comandi e proseguire solo dopo `verde`.

Nota Nora Front Office Arrival Action del 2026-05-22:
- Step chiuso localmente: `N.nora.frontoffice.arrival-action.1`.
- Nora puo registrare arrivi reali da frase naturale:
- `segna arrivato Rossi`;
- `fai check-in al tavolo 12`;
- `e arrivato il cliente delle 20:00`.
- Comportamento:
- cerca solo prenotazioni di oggi del tenant attivo;
- se identifica una sola prenotazione non ancora arrivata, aggiorna `checked_in_at`;
- se la prenotazione ha un tavolo assegnato e il tavolo e coerente, aggiorna anche il tavolo a occupato;
- se il cliente e ambiguo o il tavolo e gia legato ad altro, non forza e apre check-in o mappa tavoli.
- Regola di prodotto: quando il ristoratore chiede esplicitamente di segnare l'arrivo, Nora agisce; non trasforma l'azione in spiegazione.
- Controlli: non eseguiti da Codex. Dare all'utente i comandi e proseguire solo dopo `verde`.

Nota Nora Front Office Table Release Action del 2026-05-22:
- Step chiuso localmente: `N.nora.frontoffice.table-release-action.1`.
- Nora puo liberare tavoli reali da frase naturale:
- `libera tavolo 12`;
- `fai checkout tavolo 8`;
- `chiudi il tavolo 5`.
- Comportamento:
- cerca solo il tavolo nel tenant attivo;
- se il tavolo e in servizio, aggiorna `table_occupancy` a libero;
- se esiste una prenotazione collegata in servizio, la chiude come completata;
- registra evento checkout tavolo da Nora;
- se il tavolo e solo prenotato/non ancora seduto, non chiude la prenotazione e apre la mappa tavoli.
- Regola di prodotto: checkout/liberazione tavolo numerato e azione operativa esplicita, quindi Nora deve farla quando i dati sono coerenti.
- Controlli: non eseguiti da Codex. Dare all'utente i comandi e proseguire solo dopo `verde`.

Nota Nora Front Office Fully Seated Action del 2026-05-22:
- Step chiuso localmente: `N.nora.frontoffice.fully-seated-action.1`.
- Nora puo aggiornare il segnale tutto seduto da frase naturale:
- `tavolo 8 tutti seduti`;
- `segna tutti seduti tavolo 12`;
- `togli seduti dal tavolo 4`.
- Comportamento:
- cerca solo il tavolo nel tenant attivo;
- aggiorna `fully_seated` e `fully_seated_at`;
- registra evento tavolo da Nora;
- se il tavolo risulta libero e senza prenotazione, non forza e apre la mappa tavoli.
- Regola di prodotto: durante il servizio Nora deve poter aggiornare stato sala con comandi brevi e naturali.
- Controlli: non eseguiti da Codex. Dare all'utente i comandi e proseguire solo dopo `verde`.

Nota Nora Front Office Floor Command Suite del 2026-05-22:
- Step chiuso localmente: `N.nora.frontoffice.floor-command-suite.1`.
- Questo step accorpa comandi sala reali, non micro-funzioni isolate.
- Nora puo eseguire:
- `metti Rossi al tavolo 12`;
- `sposta tavolo 8 al tavolo 14`;
- `tavolo 6 fuori uso`;
- `riapri tavolo 6`;
- `tavolo 8 siamo in 5`.
- Comportamento:
- assegna prenotazioni di oggi solo se il match e unico;
- sposta la prenotazione collegata da un tavolo sorgente a un tavolo destinazione libero;
- libera il tavolo precedente quando sposta;
- non sovrascrive un tavolo collegato ad altra prenotazione;
- non mette fuori uso tavoli con cliente/prenotazione collegata;
- aggiorna coperti solo su tavoli non liberi/in servizio;
- registra eventi tavolo da Nora quando cambia stato sala.
- Regola di prodotto: i prossimi step Nora devono essere corposi, con piu azioni coerenti chiuse insieme e aggiornamento canonici/vademecum.
- Controlli: non eseguiti da Codex. Dare all'utente i comandi e proseguire solo dopo `verde`.

Nota Nora Front Office Service Briefing Command Center del 2026-05-22:
- Step chiuso localmente: `N.nora.frontoffice.service-briefing-command-center.1`.
- Nora prepara il briefing del servizio leggendo dati reali del giorno:
- prenotazioni;
- coperti;
- tavoli;
- check-in;
- note cliente;
- tavoli fuori uso/occupati;
- picchi orari.
- Nora accetta anche briefing dettati a voce tramite `uiContext.inputMode=voice`.
- Esempi:
- `Nora, preparami il servizio di stasera`;
- `Nora, questo e il briefing: tavolo 8 nervoso, cucina attenta sui secondi`;
- `Nora, dal briefing crea gli ordini per sala e cucina`;
- `Nora, fammi la lista da dare ai ragazzi`.
- Comportamento:
- non fa un riassunto passivo;
- estrae rischi operativi;
- divide consegne per Sala, Accoglienza, Cucina, Bar, Pass e Pizzeria;
- se richiesto, prepara una bozza ordine di servizio usando il flusso esistente `ops_service_orders`;
- il salvataggio dell'ordine resta su conferma esplicita.
- File aggiunto:
- `app/api/assistant_v7/assistant_service_briefing_command_center.ts`.
- File modificati:
- `app/api/assistant_v7/4_operations.ts`;
- `docs/cosa-fa-il-sistema.md`;
- `docs/nora-operational-master.md`;
- `docs/nora-prompt-unico-continuazione.md`;
- `docs/wepax-guided-operations-layer-v1.md`.
- Controlli: non eseguiti da Codex. Dare all'utente i comandi e proseguire solo dopo `verde`.

Nota Nora User Correction & Style Preference Capture V1 del 2026-05-25:
- Step chiuso localmente: `N.memory.C1`.
- File creato:
- `app/api/assistant_v7/assistant_nora_correction_capture.ts`
- File modificati:
- `app/api/assistant_v7/assistant_persistent_operational_memory_write.ts`
- `app/api/assistant_v7/assistant_memory_context.ts`
- `app/api/assistant_v7/assistant_nora_memory_identity.ts`
- `app/api/assistant_v7/assistant_nora_memory_governance.ts`
- `app/api/assistant_v7/3_groq_and_rag.ts`
- `app/api/assistant_v7/route.ts`
- Canonici aggiornati:
- `docs/nora-operational-master.md`
- `docs/nora-prompt-unico-continuazione.md`
- `docs/nora-brain-ai-continuity.md`
- `docs/cosa-fa-il-sistema.md`
- Comportamento nuovo:
- Nora intercetta correzioni e preferenze del titolare sul modo di parlare e lavorare;
- classifica tone correction, style preference, local preference, procedure preference, forbidden phrase, customer reply standard, event flow rule, service standard, session only note o discard noise;
- decide session only, suggested, persistent candidate o discard noise;
- salva solo preferenze chiare e permesse in `ops_memory_items`, non in nuove tabelle;
- usa `restaurant_id` obbligatorio, `dedup_key`, `visibility=ops`, `scope=restaurant`, confidence, importance ed `evidence.status=approved`;
- verifica il salvataggio con read-after-write/read-after-dedupe prima di consentire la conferma visibile;
- recupera le preferenze in blocchi separati: `NORA_STYLE_MEMORY`, `NORA_LOCAL_PREFERENCES`, `NORA_RECENT_CORRECTIONS`.
- Aggancio route-level aggiunto dopo test runtime: anche le risposte deterministiche che non passano da Groq eseguono C1 e ricevono meta `noraCorrectionCapture*`.
- `ops_memory_jobs.source_ref` usa un UUID stabile derivato dalla dedup key; `ops_memory_items.dedup_key` mantiene la dedup completa.
- Runtime verificato localmente sul tenant test: tre casi C1 hanno salvato e verificato memoria (`saved=true`, `verified=true`, `verified_by_dedup_key`).
- Migration aggiunta:
- `supabase/migrations/20260525120000_ops_memory_nora_correction_kinds.sql`

Nota Nora Operations Command Suite V1 del 2026-05-25:
- Step chiuso localmente: `N.nora.operations.command-suite.1`.
- File creato:
- `app/api/assistant_v7/assistant_nora_operations_command_suite.ts`
- File modificati:
- `app/api/assistant_v7/assistant_frontoffice_autonomy.ts`
- `app/api/assistant_v7/assistant_service_briefing_command_center.ts`
- `app/api/assistant_v7/assistant_service_order_prepare_actions.ts`
- Canonici aggiornati:
- `docs/nora-operational-master.md`
- `docs/nora-prompt-unico-continuazione.md`
- `docs/wepax-guided-operations-layer-v1.md`
- `docs/cosa-fa-il-sistema.md`
- Comportamento nuovo:
- Nora usa un contratto risposta operativo comune per distinguere fatto davvero, preparato, da confermare, impossibile/bloccato, criticita e prossima mossa;
- la suite sala continua a usare i comandi gia vivi: assegnazione tavoli, spostamento, fuori uso/riapertura, coperti, check-in, checkout e tutto seduto;
- il briefing legge anche ordini di servizio aperti del giorno su `ops_service_orders`, sempre filtrati per `restaurant_id` e `service_date`;
- gli ordini gia aperti entrano nel quadro del servizio, cosi Nora non tratta il turno come se non esistessero consegne precedenti;
- le proposte restano preparate finche il ristoratore conferma; il salvataggio ordine viene dichiarato solo dopo write reale.
- Nessuna migration, nessun package, nessun invio cliente/staff, nessuna azione pubblica.

Nota Nora Goals, Triggers & Background Work Foundation del 2026-05-25:
- Step chiuso localmente: `N.nora.agentic-goals.1`.
- File creato:
- `app/api/assistant_v7/assistant_nora_agentic_goals.ts`
- File modificati:
- `app/api/assistant_v7/4_operations.ts`
- `lib/ops-scheduled-actions.server.ts`
- `docs/ops-scheduled-actions-v1.md`
- `docs/nora-operational-master.md`
- `docs/nora-prompt-unico-continuazione.md`
- `docs/cosa-fa-il-sistema.md`
- Comportamento nuovo:
- Nora intercetta controlli ricorrenti o futuri come `ogni giorno alle 16 controlla il servizio serale`, `ogni mattina controlla prenotazioni senza note`, `ogni lunedi fammi il punto sui riordini`;
- prepara un goal owner-visible con obiettivo, area, tipo controllo, orario, ricorrenza e autonomia;
- salva solo dopo conferma in `ops_scheduled_actions` con `action_type=nora.goal.check.v1`;
- il worker protetto esegue il goal alla scadenza, crea memoria operativa `nora_operational_reminder` e notifica interna `ops_director_notifications`;
- se il goal e ricorrente, programma la prossima esecuzione con idempotenza e limite massimo;
- Nora puo rispondere su quali controlli automatici sono programmati.
- Guardrail:
- nessun goal nascosto;
- nessun invio esterno;
- nessuna azione pubblica/cliente;
- prezzo, allergeni, disponibilita cliente, pubblicazione, cancellazioni e azioni irreversibili restano da confermare;
- se salvataggio o job falliscono, Nora non dichiara il goal salvato o completato.
- Nessuna migration, nessun package.

Nota Nora Service Readiness Goal V1 del 2026-05-25:
- Step chiuso localmente: `N.nora.agentic-goals.service-readiness.1`.
- File modificati:
- `lib/ops-scheduled-actions.server.ts`
- `docs/ops-scheduled-actions-v1.md`
- `docs/nora-operational-master.md`
- `docs/nora-prompt-unico-continuazione.md`
- Comportamento nuovo:
- i goal `nora.goal.check.v1` con `triggerKind=service_readiness_check` non scrivono piu solo controllo generico;
- alla scadenza leggono prenotazioni, coperti, check-in, tavoli occupati/fuori uso e ordini di servizio aperti del giorno;
- creano memoria operativa e notifica interna con criticita e prossima mossa;
- restano interni e non applicano azioni su sala, clienti, ordini o invii senza conferma.
- Nessuna migration, nessun package, nessun invio esterno.

Nota Nora Event Quote Follow-up Goal V1 del 2026-05-25:
- Step chiuso localmente: `N.nora.agentic-goals.event-followup.1`.
- File modificati:
- `app/api/assistant_v7/assistant_nora_agentic_goals.ts`
- `lib/ops-scheduled-actions.server.ts`
- `docs/ops-scheduled-actions-v1.md`
- `docs/nora-operational-master.md`
- `docs/nora-prompt-unico-continuazione.md`
- `docs/cosa-fa-il-sistema.md`
- Comportamento nuovo:
- Nora gestisce anche goal condizionali su preventivi/eventi, per esempio `se un preventivo festa resta fermo piu di 24 ore`;
- in assenza di orario esplicito, ma con soglia/condizione, propone controllo giornaliero alle 09:00;
- il worker legge `event_inquiries` per il tenant e segnala richieste ferme da almeno 24 ore, nuove richieste e preventivi da seguire;
- crea memoria operativa e notifica interna con prime richieste da riguardare e prossima mossa.
- Nessuna migration, nessun package, nessun invio WhatsApp/email, nessun cambio status e nessuna creazione preventivo automatica.
- Estende `ops_memory_items_kind_check` ai kind `nora_style_preference`, `nora_local_preference`, `nora_procedure_preference`, `nora_forbidden_phrase` e conserva i kind memoria gia usati dal runtime.
- Guardrail:
- se manca tenant o Supabase, o il DB rifiuta il kind, il salvataggio resta spento e Nora non dice "me lo ricordero";
- preferenze ambigue restano sessione/suggerimento;
- non salvare norme, privacy, HACCP legale, CCNL, fiscalita, allergeni, prezzi o food cost come regole libere;
- nessuna autoalimentazione da testo generato da Nora.
- Nessun package, UI nuova o push.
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

## Nota Operativa 2026-07-02 - Nora Provider Attempts Preservation V1
- Step chiuso localmente: `N.nora.provider-attempts-preservation.v1`.
- Obiettivo: quando tutti i provider chat falliscono o vanno in timeout, Nora non deve perdere la diagnostica dei tentativi appena eseguiti.
- File aggiornati:
- `app/api/assistant_v7/assistant_chat_provider_router.ts`
- `app/api/assistant_v7/3_groq_and_rag.ts`
- Comportamento nuovo:
- il router chat lancia un errore tipizzato `NoraChatProviderError` con gli attempt provider allegati;
- il runtime principale recupera quegli attempt anche nel catch di failure totale;
- il meta tecnico puo quindi mantenere provider, modello, errore, latenza e timeout anche quando Nora usa il fallback operativo;
- nessun provider nuovo, nessun cambio modello, nessuna UI, nessun DB/schema, nessuna action sensibile e nessun salvataggio operativo.
- Regola: la diagnostica dei provider non deve uscire nel testo finale al ristoratore; serve a rendere Nora piu osservabile, reattiva e correggibile senza inventare azioni completate.

## Nota Operativa 2026-07-02 - Nora No-Show Continuity Break V1
- Step chiuso localmente: `N.nora.no-show-continuity-break.v1`.
- Obiettivo: evitare che comandi operativi no-show vengano assorbiti come correzioni del turno precedente.
- File aggiornati:
- `app/api/assistant_v7/assistant_conversation_continuity.ts`
- `app/api/assistant_v7/assistant_conversation_continuity_probe.ts`
- Comportamento nuovo:
- `segna no show Rossi`, `marca no show ...`, `metti no_show ...`, `chiudi noshow ...` e varianti simili rompono la continuita del tema precedente;
- questi comandi non generano piu `correction_request` nel detector di continuita;
- la probe `N.continuity.rehearsal.3` copre il caso con recent turn evento/preventivo attivo.
- Guardrail: nessun salvataggio no-show automatico aggiunto; Nora deve comunque usare solo strumenti reali e conferme dove il flusso operativo lo richiede.

## Nota Operativa 2026-07-02 - Nora Navigation Continuity Break V1
- Step chiuso localmente: `N.nora.navigation-continuity-break.v1`.
- Nora non deve confondere `apri clienti` con `versione cliente` quando esiste un preventivo/evento appena trattato.
- Le richieste `apri/portami/vai/mostrami/fammi vedere` verso moduli reali rompono la continuita del tema precedente e devono lasciare passare la navigazione corrente.
- Restano follow-up validi frasi come `versione cliente`, `per il cliente`, `messaggio WhatsApp`, `piu semplice`, `stampabile` quando non contengono un verbo di navigazione verso un modulo.
- Regression viva: `N.continuity.rehearsal.4`.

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

## Nota Operativa 2026-07-02 - Nora Rehearsal Suite Core V1
- Step chiuso localmente: `N.nora.rehearsal-suite-core.v1`.
- Da questo punto `npm run nora:rehearsal` e il controllo sintetico principale dei pilastri Nora: continuita, postura, voce, qualita, umanita della risposta e gate finale.
- La suite deve restare severa: se trova una frase troppo generica, un aggancio di continuita sbagliato o una postura non riconosciuta, si corregge il comportamento o la prova, non si abbassa il gate.
- Correzione applicata: frasi del titolare come `Nora non capisce`, `non ha risolto` e `si perde` devono attivare riparazione operativa, non risposta steady generica.
- Guardrail invariato: la suite non autorizza Nora a salvare, inviare, confermare o inventare dati; serve a rendere i pilastri regressivi e verificabili.

## Nota Operativa 2026-07-03 - Nora Rehearsal Suite Expanded V1
- Step chiuso localmente: `N.nora.rehearsal-suite-expanded.v1`.
- Da questo punto `npm run nora:rehearsal` non controlla solo la forma della risposta: copre 25 pilastri Nora e 150 casi.
- I pilastri aggiunti includono memoria governata, claim di memoria, identita memoria, decay/recall, follow-through umano, apprendistato ristorante, reasoning, decisioni del titolare, ricerca, fonti web, disclosure, risposta regolata e conflitto con standard tenant.
- La suite deve restare severa: quando trova un gap si corregge il pilastro reale o la prova specifica, non si trasforma Nora in risposta permissiva.
- Correzioni operative chiuse: staff-planning riconosciuto anche da linguaggio naturale del ristoratore, HACCP resta presidio prudente nel locale, marketing senza consenso verificato entra nel perimetro privacy/GDPR, web e fonti esterne restano sotto dati WePAX/procedure tenant.
- Guardrail invariato: nessuna azione, memoria, salvataggio, invio, conferma o dato tenant viene inventato dalla suite.

## Nota Operativa 2026-07-03 - Nora Mobile Intent Domain Guard V1
- Step chiuso localmente: `N.mobile.nora.intent-domain-guard.v1`.
- Nora Mobile non deve trattare ogni frase con `aggiungi` come prenotazione: prima deve distinguere dominio staff/presenza, prenotazione, evento o altro lavoro operativo.
- Caso guida: `mi aggiungi William presente oggi` o `mi segni presente oggi William, dalle 17 alle 02` e presenza staff/turno, non prenotazione cliente. Nora deve prendere William, giorno e fascia quando presenti, chiedere solo ruolo/reparto se manca, e non parlare di coperti o telefono.
- Da mobile, se manca un writer confermato, Nora non salva e non apre il form desktop denso; resta nella shell o guida verso superfici mobile reali.
- Regression viva dentro `npm run nora:rehearsal`: `N.mobile.intent_domain_guard.rehearsal.2`.
