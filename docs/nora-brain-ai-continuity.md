# WEPAX / RESERVIO

> Documento canonico di continuita adesso: `docs/nora-operational-master.md`
> Questo file resta come snapshot leggero allineato al master unico.
> Nota canonica 2026-07-05: questo file resta archivio di continuita e memoria storica. Il comportamento stabile di Nora e la gerarchia degli intenti vivono in `docs/nora-operating-contract.md`.

## Pipeline Unica
- Branch di continuita: `main`
- Ultimo commit Nora pushato noto in continuita: `860473a`
- Ultimo commit main noto al passaggio: `0eaa3e8`
- Ultimo commit reale noto: `0eaa3e8 feat(mobile): focus event and customer details`
- Step corrente: `N.events.admin.connected-event-menu-flow.1`
- Stato step: nuovo preventivo evento con menu reali e totale ospiti generato chiuso localmente, da controllare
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
- Step vivo appena aggiunto:
- Nora deve leggere le figure staff reali prima di proporre turni per nome
- un commis/runner/bar/pass non puo diventare responsabile sala solo per riempire un buco
- la risposta al proprietario deve evitare lessico interno, usare punteggiatura naturale e andare a capo quando sta riepilogando tracce, criticita o prossime mosse
- Step aggiuntivo sullo stesso asse:
- niente `blocco unico` esposto al proprietario: parlare di fascia serale, fascia principale, parte principale del servizio e giorni
- la bozza settimanale puo ora arrivare alla pagina giorno come proposta Nora con staffId/nome/reparto/figura, cosi il planner usa nomi reali e risolve aree/reparti invece di restare solo in chat
- il fallback "non li compilo automaticamente" e stato sostituito: Nora deve preparare la proposta in Turni e distinguere righe sicure da righe da confermare

## Aggiornamento 2026-06-07 - Mobile / Giornata Operativa Unificata

- Step chiuso localmente, da controllare: `N.mobile.day.unified-ops.1`.
- Aggiunta `/admin/mobile/day` come quadro unico da telefono per prenotazioni ed eventi/feste della data scelta.
- Aggiunta `/api/admin/mobile/day`, tenant-safe e fail-closed: `restaurant_id` resta server-side, il client passa solo la data.
- Il quadro aggrega area, orario, persone, stato, tavolo/menu e prima cosa da sistemare.
- La vista non salva, non crea, non conferma, non assegna tavoli e non invia messaggi.
- Nora Mobile puo aprire `Giornata` e ricevere un handoff operativo per organizzare sala e accoglienza usando dati reali.
- Regola di continuita: quando il ristoratore chiede "domani ho feste/prenotazioni, come le metto?", la risposta mobile corretta parte da `Giornata`, non da moduli separati.

## Aggiornamento 2026-06-07 - Nora Mobile / Bozza Evento Con Opzioni Reali

- Step chiuso localmente, da controllare: `N.mobile.nora.event-draft-real-options.1`.
- Aggiunta `/api/admin/mobile/event-draft`: API mobile tenant-safe che risolve `restaurant_id` server-side e accetta solo la data dal client.
- `Nuovo evento` dentro Nora Mobile ora carica aree reali, orari da slot/fasce del ristorante e menu attivi da `restaurant_event_menus`.
- Gli orari mostrano disponibilita, prenotati e capienza, calcolando prenotazioni confermate e richieste evento della stessa data.
- Il riepilogo e il prompt verso Nora includono area, menu, prezzi e prime portate quando disponibili.
- La bozza resta locale: non crea richiesta evento, preventivo, cliente o messaggio e non invia nulla.
- Regola di continuita: su mobile, nuova richiesta evento deve usare opzioni vere del tenant o dichiarare cosa manca; mai minuti liberi, menu finti o salvataggi impliciti.

## Aggiornamento 2026-06-15 - Nora / Continuita Conversazionale Mobile

- Step chiuso localmente, da controllare: `N.nora.mobile-thread-continuity.1`.
- Il runtime assistant riconosce `mobile_nora` come sorgente reale del contesto, non piu `unknown`.
- Nora Mobile genera e riusa un `sessionId` stabile nella sessione PWA.
- Nora Mobile invia `clientThreadState` a `/api/assistant_v7`: ultimo turno, intento corrente, priorita, prossima mossa e snapshot operativo.
- Reset e pulizia conversazione cancellano anche il thread state mobile.
- Nessun salvataggio DB, nessun provider, nessuna action sensibile.
- Regola di continuita: la chat mobile deve alimentare gli stessi meccanismi di continuita del widget desktop; altrimenti Nora perde il filo su risposte brevi e correzioni.

## Aggiornamento 2026-06-15 - Nora / Memoria Turni Recenti Server

- Step chiuso localmente, da controllare: `N.nora.server-recent-turn-memory.1`.
- Aggiunto writer server soft-fail per turni recenti Nora: `assistant_nora_conversation_turn_memory.ts`.
- Nuovo kind memoria: `nora_recent_conversation_turn`, salvato in `ops_memory_items` con job sorgente in `ops_memory_jobs`.
- Il salvataggio richiede sempre `restaurant_id`; senza ristorante attivo o Supabase configurato resta spento.
- Vengono salvati solo turni con segnali operativi: ultimo messaggio, prima traccia della risposta, dominio, contesto UI compatto, recent turn e snapshot operativo quando disponibili.
- Il reader `assistant_memory_context.ts` include questi turni nella continuita e li ranka come traccia recente, non come regola stabile.
- Nora non deve dichiarare al ristoratore che questo filo e stato salvato: serve solo a non perdere il contesto tra una domanda e l'altra.

Regola:

- La memoria recente di conversazione pesa quando l'utente continua con frasi brevi, conferme, correzioni o richieste di semplificazione; non deve bloccare un cambio dominio chiaro.

## Aggiornamento 2026-06-15 - Nora / Memoria Turni Deterministici

- Step chiuso localmente, da controllare: `N.nora.deterministic-turn-memory.1`.
- `3_groq_and_rag.ts` usa un helper interno per scrivere memoria breve anche sui rami deterministici principali che escono prima della risposta LLM.
- La memoria conserva lo stesso perimetro dello step server precedente: messaggio utente normalizzato, prima traccia risposta, contesto UI, recent turn client, snapshot operativo, active flow e task state quando presenti.
- Copre risposte dirette, chiarimenti, recovery, aree, stato giorno, prenotazioni, lavoro/staff e fallback operativo.
- Nessun cambio schema, provider, action o salvataggio dati di dominio.

Regola:

- La continuita non deve dipendere dal fatto che Nora abbia chiamato o meno il modello: se il ramo diretto ha dato una risposta operativa utile, deve poter aiutare il turno successivo.

## Aggiornamento 2026-06-15 - Nora / Regression Continuita Turni Brevi

- Step chiuso localmente, da controllare: `N.nora.short-turn-continuity-regression.1`.
- Il detector di continuita tratta `continua` e `ok continua` come conferme brevi quando c'e un filo operativo reale.
- La probe `assistant_conversation_continuity_probe.ts` sale a `N.continuity.rehearsal.2`.
- Nuovi casi coprono recent turn/snapshot: conferma breve, correzione, richiesta `versione cliente` e navigazione esplicita che deve rompere il filo.
- Probe locale: verdict `pass`, 15 casi passati, 0 warning.
- Nessun salvataggio o azione viene aggiunto.

Regola:

- La continuita deve essere forte sui turni brevi coerenti e debole davanti a un nuovo comando chiaro.

## Aggiornamento 2026-06-02 - Richiami Mobile / Azioni Revisione Confermate

- Stato: chiuso e pushato.
- Commit finale reale: `8ba82f6 feat(mobile): confirm phone call review actions`.
- Step chiuso: `N.mobile.phone-calls.review-actions.1`.

Risultato:

- Richiami mobile usa pannelli di conferma per `Risolto` e `Ignora`.
- `Risolto` senza collegamenti richiede nota esito.
- `Ignora` richiede motivo obbligatorio.
- La scrittura resta sulla API admin phone tenant-safe e produce audit.

Regola:

- Le azioni sensibili mobile non devono usare prompt nativi del browser e non devono creare automatismi su clienti, prenotazioni, eventi o messaggi.

## Aggiornamento 2026-06-02 - Oggi Mobile / Check-In Arrivi

- Stato: chiuso e pushato.
- Commit finale reale: `2b1af23 feat(mobile): add today arrival check-in action`.
- Step chiuso: `N.mobile.today.checkin-action.1`.

Risultato:

- Oggi mobile aggiunge l'azione reale `Segna arrivata`.
- La scrittura passa da una route admin mobile dedicata e tenant-safe.
- Il client non passa `restaurant_id`; il ristorante viene risolto dalla sessione e dal ristorante attivo.
- La route accetta solo prenotazioni del giorno corrente in `Europe/Rome`, del tenant attivo, non annullate, non completate e non in lista attesa.
- La scrittura modifica solo `checked_in_at`, senza cambiare stato, creare clienti, assegnare tavoli o inviare messaggi.
- La UI usa pannello di conferma mobile prima della scrittura.

Regola:

- Le azioni mobile devono restare confermate, tenant-first e fail-closed. Se ruolo, data o prenotazione non sono verificabili, non si scrive.

## Aggiornamento 2026-06-02 - Tavoli Mobile / Tutti Seduti

- Stato: chiuso e pushato.
- Commit finale reale: `cba40b6 feat(mobile): add table fully seated action`.
- Step chiuso: `N.mobile.tables.fully-seated-action.1`.

Risultato:

- Tavoli mobile aggiunge l'azione reale `Tutti seduti` / `Togli tutti seduti`.
- La scrittura passa da una route admin mobile dedicata e tenant-safe.
- Il client non passa `restaurant_id`; il ristorante viene risolto dalla sessione e dal ristorante attivo.
- La route modifica solo `fully_seated`, `fully_seated_at` e `updated_at` sul tavolo del tenant attivo.
- La route registra evento tavolo `fully_seated_on` o `fully_seated_off`.
- Se il tavolo risulta libero o non attivo e senza prenotazione collegata, non forza il segnale.
- La UI usa pannello di conferma mobile prima della scrittura.

Regola:

- Tavoli mobile deve procedere per segnali interni piccoli e reversibili prima di portare azioni piu pesanti come checkout, spostamenti o assegnazioni.

## Aggiornamento 2026-06-03 - Navigazione Mobile / Drawer Operativo

- Stato: chiuso e pushato.
- Commit finale reale: `d3f09ca feat(mobile): add operational navigation drawer`.
- Step chiuso: `N.mobile.navigation.drawer.1`.

Risultato:

- La navigazione mobile condivisa aggiunge un drawer `Menu`.
- La barra rapida resta orizzontale e compatta.
- Il drawer mostra tutte le superfici mobile-ready con icona, descrizione e stato attivo.
- Nessuna lettura DB, nessuna scrittura, nessun `restaurant_id` dal client e nessuna route desktop introdotta.
- Serve a rendere Hub, Nora e superfici mobile meno isolate senza trasformare il telefono in desktop compresso.

Regola:

- La shell mobile deve restare accesso operativo leggero. Nuove voci entrano solo quando la pagina mobile reale esiste.

## Aggiornamento 2026-06-03 - Sala Live Mobile / Deep Link Operativi

- Stato: chiuso e pushato.
- Commit finale reale: `a62b739 feat(mobile): deep link live priorities`.
- Step chiuso: `N.mobile.live.deep-links.1`.

Risultato:

- Sala live mobile mantiene priorita e bottom sheet, ma l'azione principale apre il dettaglio corretto quando il target reale e noto.
- Le priorita tavolo portano a `Tavoli` con `?table=...`.
- Le priorita prenotazione portano a `Oggi` con `?reservation=...`.
- `Tavoli` e `Oggi` applicano il focus solo dopo il fetch tenant-scoped della lista.
- Se l'id non e presente nei dati del tenant attivo, non viene aperto nessun dettaglio e non si scrive nulla.

Regola:

- I deep link mobile devono migliorare la velocita operativa senza diventare automazioni implicite: aprire, leggere, confermare; mai modificare senza tool reale e conferma.

## Aggiornamento 2026-06-03 - Servizio Mobile / Issue Operative Cliccabili

- Stato: chiuso e pushato.
- Commit finale reale: `4ef88c8 feat(mobile): add service issue links`.
- Step chiuso: `N.mobile.service.issue-links.1`.

Risultato:

- La API `Servizio` mobile restituisce issue operative tipizzate, non solo stringhe.
- La UI mostra ogni issue con tono, label e azione verso `Oggi`, `Tavoli`, `HACCP` o flusso completo dove appropriato.
- HACCP mobile puo aprirsi con `date` e `filter` da query per mostrare subito mancanti o critici.
- Nessuna scrittura viene aggiunta; resta solo navigazione verso superfici governate.

Regola:

- Il quadro servizio mobile deve aiutare a scegliere dove guardare adesso, senza dichiarare servizio aperto/chiuso e senza salvare nulla al posto del ristoratore.

## Aggiornamento 2026-06-03 - Nora Mobile / Navigazione Query-Safe

- Stato: chiuso e pushato.
- Commit finale reale: `f5245fd feat(mobile): preserve safe nora navigation query`.
- Step chiuso: `N.mobile.nora.safe-query-navigation.1`.

Risultato:

- Nora Mobile puo preservare query operative sicure verso superfici mobile-ready.
- Sono consentiti solo parametri validati e specifici: `reservation`, `table`, `date`, `filter`.
- I target desktop noti vengono ancora rimappati su mobile, conservando la data per HACCP e Servizio.
- `Servizio` mobile legge `?date=` per caricare il quadro della data richiesta.
- URL esterni, doppio slash, query non previste e pagine desktop non mobile-ready restano bloccati.

Regola:

- La navigazione mobile di Nora deve essere utile ma fail-closed: aprire focus operativi sicuri, mai URL o query libere.

## Aggiornamento 2026-06-03 - Mobile / Focus Eventi E Clienti

- Stato: chiuso e pushato.
- Commit finale reale: `0eaa3e8 feat(mobile): focus event and customer details`.
- Step chiuso: `N.mobile.focus.events-customers.1`.

Risultato:

- `Eventi` mobile apre il dettaglio richiesta da `?inquiry=...` solo se l'id compare nei dati tenant-scoped caricati.
- `Clienti` mobile apre il dettaglio cliente da `?customer=...` solo se l'id compare nei dati tenant-scoped caricati.
- Nora Mobile rimappa target desktop clienti/eventi verso queste route mobile con query validate.
- Nessuna scrittura o automatismo sensibile viene aggiunto.

Regola:

- Il focus mobile non e un permesso: e solo un modo per selezionare piu rapidamente un record gia presente nella risposta tenant-safe.

## Aggiornamento 2026-06-04 - Nora Mobile / Quadro Comandi Operativo

- Stato: chiuso e pushato.
- Step chiuso: `N.mobile.nora.command-surface-polish.1`.
- Commit finale reale: `a0cbd55 feat(mobile): add nora command surface`.

Risultato:

- Nora Mobile aggiunge un quadro comandi con azioni operative da telefono.
- Le azioni con superficie mobile reale aprono route mobile-ready.
- `Nuova prenotazione` e `Nuovo evento` sono flussi guidati, non salvataggi automatici.
- `Accoglienza check-in` apre Oggi e usa il flusso check-in confermato gia esistente.
- Il blocco riduce i chip generici duplicati e separa meglio navigazione reale da guida conversazionale.

Regola:

- I comandi mobile devono rendere il servizio piu veloce, ma restare fail-closed: link solo a superfici reali, salvataggi solo con tool reale e conferma.

## Aggiornamento 2026-06-04 - Nora Mobile / Bozza Prenotazione Guidata

- Stato: chiuso e pushato.
- Step chiuso: `N.mobile.nora.reservation-draft.1`.
- Commit finale reale: `2f790bb feat(mobile): add nora reservation draft`.

Risultato:

- Il comando `Nuova prenotazione` in Nora Mobile apre una bozza guidata locale.
- La bozza raccoglie nome, telefono, data, ora, coperti, preferenza tavolo/area e note.
- La UI mostra riepilogo e campi mancanti.
- `Prepara con Nora` invia a Nora una traccia prudente per prossima mossa e controllo disponibilita, senza salvare.
- La chiamata a Nora disattiva esplicitamente la creazione automatica prenotazioni per questo flusso.
- `Apri Oggi` resta il passaggio verso la superficie mobile reale delle prenotazioni.
- Nessuna API nuova, nessun DB/schema, nessun nuovo `restaurant_id` client-side, nessuna creazione prenotazione, cliente o messaggio.

Regola:

- Le bozze guidate mobile sono raccolta dati e preparazione operativa. Non devono essere descritte come salvataggi o creazioni finche non esiste un writer mobile tenant-safe con conferma e audit.

## Aggiornamento 2026-06-04 - Nora Mobile / Bozza Evento Guidata

- Stato: chiuso e pushato.
- Step chiuso: `N.mobile.nora.event-draft.1`.
- Commit finale reale: `da8d062 feat(mobile): add nora event draft`.

Risultato:

- Il comando `Nuovo evento` in Nora Mobile apre una bozza guidata locale.
- La bozza raccoglie cliente, contatto, data, ora, persone, tipo evento, budget se noto e note.
- La UI mostra riepilogo e campi mancanti.
- `Prepara con Nora` invia a Nora una traccia prudente per prossima mossa, dati mancanti e controllo disponibilita/preventivo, senza salvare.
- `Apri Eventi` resta il passaggio verso la superficie mobile reale delle richieste evento.
- Nessuna API nuova, nessun DB/schema, nessun nuovo `restaurant_id` client-side, nessuna creazione evento, preventivo, cliente o messaggio.

Regola:

- Le bozze evento mobile sono raccolta dati e preparazione commerciale. Non devono essere descritte come richieste, preventivi o invii creati finche non esiste un writer mobile tenant-safe con conferma e audit.

## Aggiornamento 2026-06-04 - Nora Mobile / Command Center Senza Duplicazioni

- Stato: chiuso e pushato.
- Step chiuso: `N.mobile.nora.command-center-dedupe.1`.
- Commit finale reale: `5fa71b5 feat(mobile): focus nora command center`.

Risultato:

- Mobile Hub non ripete piu la nav condivisa e non mostra ricerca finta.
- Nora Mobile mantiene la nav condivisa per spostarsi, ma il blocco centrale non ripete piu i moduli.
- Il blocco comandi diventa `Azioni Nora`, con partenze operative: nuova prenotazione, nuovo evento, segna arrivo, priorita adesso, segnale tavolo, briefing servizio, messaggio cliente e nota servizio.
- Le azioni conversazionali restano nel runtime Nora esistente e non introducono API, schema o scorciatoie tenant.
- Salvataggi, invii, check-in e segnali tavolo restano soggetti ai tool reali gia governati, conferme e fail-closed.

Regola:

- Nora Mobile non deve sembrare un secondo Hub. Deve essere il posto dove il ristoratore lavora con Nora, mentre la navigazione serve solo a cambiare superficie.

## Aggiornamento 2026-06-04 - Nora Mobile / Prenotazione Guidata Con Opzioni Reali

- Stato: chiuso localmente, da controllare.
- Step chiuso localmente: `N.mobile.nora.reservation-real-options.1`.

Risultato:

- Aggiunta route admin mobile tenant-safe `/api/admin/mobile/reservation-draft`.
- La route usa `getCurrentMobileAdminContext`, risolve il ristorante attivo server-side e non accetta `restaurant_id` dal client.
- La bozza prenotazione Nora Mobile carica aree reali del ristorante e slot reali del giorno.
- Gli orari mostrano disponibilita, prenotati/capienza e stato, calcolati su `time_slots`, `restaurant_settings` e prenotazioni confermate.
- L'area diventa select governata da `restaurant_areas`, non testo libero.
- La bozza resta raccolta dati: nessun salvataggio, invio, cliente o prenotazione creati.

Regola:

- Prima di aggiungere salvataggi mobile, la raccolta dati deve usare le stesse sorgenti operative del desktop. Campi liberi solo per preferenze e note, non per scelte governate come area e orario.

## Aggiornamento 2026-06-04 - Eventi Admin / Menu Reali E Totale Ospiti

- Stato: chiuso localmente, da controllare.
- Step chiuso: `N.events.admin.real-menu-guest-total.1`.

Risultato:

- `/api/events/manage` non scrive piu `guests_total` nella tabella `event_inquiries`.
- Il totale ospiti resta generato dal database su `adults + children`.
- La creazione admin valorizza `dedupe_key` server-side, obbligatoria nello schema.
- Il nuovo preventivo evento usa il totale inserito come adulti quando adulti/bambini non sono compilati, cosi richiesta e calcolo menu restano coerenti.
- La route eventi gestita risolve il ristorante attivo server-side per lettura e creazione.
- `/admin/events/new` carica i menu evento reali salvati in `restaurant_event_menus`, invece di proporre basi statiche scollegate.
- `/admin/events/new` carica anche gli orari reali da `/api/events/options`: slot del giorno quando configurati, altrimenti fasce pranzo/cena governate del ristorante.

Regola:

- Menu eventi e preventivi devono usare librerie, orari e dati salvati del tenant. `guests_total` e un dato derivato: non va scritto da client, Nora o route. Le chiavi tecniche obbligatorie vanno generate lato server.

## Aggiornamento 2026-06-04 - Eventi Admin / Flusso Menu Collegato

- Step corrente: `N.events.admin.connected-event-menu-flow.1`.
- Il form nuovo preventivo passa dati menu strutturati a `/api/events/manage`, non solo testo nel messaggio.
- La route salva `event_inquiries.meta.event_menu` e, se il menu esiste, crea il menu della singola richiesta in `event_menus`.
- La scheda evento legge `event_menus` come fonte primaria e usa `meta.event_menu` come fallback per richieste gia create o casi senza riga operativa.
- Agenda Eventi e Mobile Eventi mostrano il menu collegato/snapshot per evitare che richiesta, preventivo, scheda e mobile risultino moduli separati.
- La scheda evento recupera l'ordine di servizio collegato da `ops_service_orders`; non deve piu perdere `service_order_id` alla GET.
- La conferma deve preparare/collegare l'ordine di servizio oppure esporre errore operativo. Non va nascosto un fallimento del servizio.
- La PATCH stato richiesta evento usa il tenant risolto dalla riga `event_inquiries`, non il valore client-side.
- L'hub Eventi e stato ricondotto al percorso unico: registrazione richiesta/preventivo, completamento dati, conferma, scheda evento, ordine di servizio.
- Eventi Mobile legge oggi/domani/data specifica, filtra il tenant server-side e mostra aree/orari/persone per aiutare a piazzare feste.
- Oggi Mobile usa la data selezionata, mostra riepilogo aree/orari/coperti e permette di aprire gli eventi dello stesso giorno.
- Nota prodotto: `restaurant_event_menus` resta la libreria del ristorante; `event_menus` e il menu operativo della singola scheda. La selezione nel preventivo deve collegare le due cose senza cambiare tenant e senza invii automatici.

## Aggiornamento 2026-06-02 - Nora Mobile / Prompt Handoff Sicuro

- Stato: chiuso e pushato.
- Commit finale reale: `a6d94c9 feat(mobile): secure nora prompt handoff`.
- Step chiuso: `N.mobile.nora-prompt-handoff.1`.

Risultato atteso:

- Le superfici mobile non mandano piu prompt operativi a Nora dentro query string.
- Il prompt viene salvato temporaneamente in `sessionStorage` e recuperato da Nora Mobile tramite id handoff.
- Nora Mobile pulisce l'URL dopo la lettura.
- Il vecchio `?prompt=` resta solo fallback compatibile.

Regola:

- L'handoff non scrive DB, non salva memoria, non invia messaggi, non cambia tenant e non rende copiabili dati operativi in URL.

## Aggiornamento 2026-06-02 - Clienti Mobile / Rubrica Essenziale

- Stato: chiuso e pushato.
- Commit finale reale: `2003e50 feat(mobile): add customers surface`.
- Step chiuso: `N.mobile.customers.essential-surface.1`.
- Nuova superficie: `/admin/mobile/customers`.

Risultato atteso:

- WePAX Mobile aggiunge una rubrica clienti essenziale, non una pagina desktop compressa.
- Il ristoratore puo cercare clienti, leggere contatti, note e storico essenziale da telefono.
- La pagina resta read-only sui dati cliente: chiamata, WhatsApp, email, Nora e scheda desktop sono aperture manuali o navigazioni.
- API tenant-safe: tenant risolto server-side e nessun `restaurant_id` dal client.

Regola:

- Nora puo aiutare a ricordare cosa controllare prima di contattare il cliente, ma non inventa storico e non dichiara invii o modifiche senza strumenti reali.

## Aggiornamento 2026-06-02 - Navigazione Mobile / Shell Operativa

- Stato: chiuso e pushato.
- Commit finale reale: `51c55ab feat(mobile): add shared navigation shell`.
- Step chiuso: `N.mobile.navigation.shell.1`.
- Nuovo componente: `app/admin/mobile/_components/MobileQuickNav.tsx`.
- Agganci: Mobile Hub, Nora Mobile, Oggi, Tavoli, Sala live, Eventi, Clienti, HACCP, Servizio e Richiami.

Risultato:

- WePAX Mobile ha ora una navigazione condivisa tra le superfici mobile-ready.
- Il ristoratore puo passare rapidamente tra Hub, Nora, Oggi, Tavoli, Sala, Eventi, Clienti, HACCP, Servizio e Richiami.
- La navigazione e orizzontale, scrollabile e mostra lo stato attivo.
- Non legge DB, non scrive dati, non passa `restaurant_id` e non espone route desktop non mobile-ready.

Regola:

- La navigazione mobile resta un accesso operativo sicuro. Nuove voci entrano solo quando esiste una superficie mobile reale e tenant-safe.

## Aggiornamento 2026-06-01 - Servizio Mobile / Apertura E Chiusura

- Stato: chiuso e pushato.
- Commit finale reale: `849041b feat(mobile): add service surface`.
- Step chiuso: `N.mobile.service.surface.1`.
- Nuova route: `app/admin/mobile/service/page.tsx`.
- Nuova API: `app/api/admin/mobile/service/route.ts`.
- Agganci: `app/admin/mobile/page.tsx` e `app/admin/mobile/nora/page.tsx`.

Risultato:

- WePAX Mobile ha ora una superficie dedicata al quadro apertura/chiusura servizio.
- Il Mobile Hub manda `Servizio` a `/admin/mobile/service`.
- Nora Mobile apre `/admin/mobile/service` quando il runtime punta a start/end servizio o briefing/debrief.
- L'API risolve il tenant server-side da sessione e ristorante attivo, senza `restaurant_id` dal client.
- La pagina mostra data operativa, KPI rapidi, blocco apertura, blocco chiusura, issue operative, note servizio e link rapidi a Oggi, Tavoli, Sala live, HACCP e Nora.
- La V1 non salva modifiche: da telefono legge il quadro, porta a Nora o apre i flussi completi per salvare davvero.

Regola:

- Apertura e chiusura restano azioni governate: nessun turno, memoria o chiusura servizio viene dichiarato salvato senza dato reale.

## Aggiornamento 2026-06-01 - HACCP Mobile / Controlli Del Giorno

- Stato: chiuso e pushato.
- Commit finale reale: `82b26a5 feat(mobile): add haccp daily surface`.
- Step chiuso: `N.mobile.haccp.surface.1`.
- Nuova route: `app/admin/mobile/haccp/page.tsx`.
- Nuova API: `app/api/admin/mobile/haccp/route.ts`.
- Agganci: `app/admin/mobile/page.tsx` e `app/admin/mobile/nora/page.tsx`.

Risultato:

- WePAX Mobile ha ora una superficie dedicata al quadro HACCP del giorno.
- Il Mobile Hub manda `HACCP` a `/admin/mobile/haccp`.
- Nora Mobile apre `/admin/mobile/haccp` quando il runtime punta a `/admin/haccp`.
- L'API risolve il tenant server-side da sessione e ristorante attivo, senza `restaurant_id` dal client.
- La pagina mostra data operativa, KPI rapidi, checklist apertura/chiusura, temperature asset, pulizie del giorno, criticita, mancanti e dettaglio bottom sheet.
- La V1 non salva modifiche: da telefono legge il quadro, porta a Nora o apre la pagina HACCP completa.

Regola:

- HACCP resta regolato e fail-closed: nessuna chiusura, conformita, temperatura o pulizia viene dichiarata salvata senza dato reale.

## Aggiornamento 2026-06-01 - Eventi Mobile / Richieste E Preventivi

- Stato: chiuso e pushato.
- Commit finale reale: `d8c3f37 feat(mobile): add event inquiries surface`.
- Step chiuso: `N.mobile.events.inquiries.surface.1`.
- Nuova route: `app/admin/mobile/events/page.tsx`.
- Nuova API: `app/api/admin/mobile/events/route.ts`.
- Agganci: `app/admin/mobile/page.tsx` e `app/admin/mobile/nora/page.tsx`.

Risultato:

- WePAX Mobile ha ora una superficie dedicata alle richieste evento e preventivi.
- Il Mobile Hub manda `Eventi` a `/admin/mobile/events`.
- Nora Mobile apre `/admin/mobile/events` quando il runtime punta a `/admin/events` o `/admin/events/inquiries`.
- L'API risolve il tenant server-side da sessione e ristorante attivo, senza `restaurant_id` dal client.
- La pagina mostra KPI rapidi, ricerca, filtri stato, card richieste e dettaglio bottom sheet con sintesi Nora, dati richiesta, dati mancanti, messaggio cliente e contatti rapidi.
- La V1 non salva modifiche: da telefono legge le richieste, permette contatto manuale o porta a Nora per la prossima azione.

Regola:

- Event Quote e schede evento restano governati; da mobile nessuna creazione, collegamento o invio senza tool reale, conferma e audit.

## Aggiornamento 2026-06-01 - Sala Live Mobile / Priorita Servizio

- Stato: chiuso e pushato.
- Commit finale reale: `464c172 feat(mobile): add live service priorities`.
- Step chiuso: `N.mobile.cockpit.live.surface.1`.
- Nuova route: `app/admin/mobile/live/page.tsx`.
- Nuova API: `app/api/admin/mobile/live/route.ts`.
- Agganci: `app/admin/mobile/page.tsx` e `app/admin/mobile/nora/page.tsx`.

Risultato:

- WePAX Mobile ha ora una superficie dedicata alle priorita vive del servizio.
- Il Mobile Hub manda `Sala live` a `/admin/mobile/live`.
- Nora Mobile apre `/admin/mobile/live` quando il runtime punta al cockpit desktop.
- L'API risolve il tenant server-side da sessione e ristorante attivo, senza `restaurant_id` dal client.
- La pagina mostra KPI rapidi, ricerca, filtri severita, card priorita e dettaglio bottom sheet con link a `Tavoli`/`Oggi` e prompt Nora.
- La V1 non salva modifiche: da telefono legge le priorita, apre la superficie corretta o porta a Nora per la prossima azione.

Regola:

- Il mobile live deve restare una lista di priorita leggibili, non una copia del cockpit desktop.

## Aggiornamento 2026-06-01 - Tavoli Mobile / Sala Rapida

- Stato: chiuso e pushato.
- Commit finale reale: `fd8bded feat(mobile): add quick tables surface`.
- Step chiuso: `N.mobile.tables.quick-plan.1`.
- Nuova route: `app/admin/mobile/tables/page.tsx`.
- Nuova API: `app/api/admin/mobile/tables/route.ts`.
- Agganci: `app/admin/mobile/page.tsx` e `app/admin/mobile/nora/page.tsx`.

Risultato:

- WePAX Mobile ha ora una superficie dedicata al controllo rapido dei tavoli.
- Il Mobile Hub manda `Tavoli` a `/admin/mobile/tables`.
- Nora Mobile apre `/admin/mobile/tables` quando il runtime punta alla planimetria desktop.
- L'API risolve il tenant server-side da sessione e ristorante attivo, senza `restaurant_id` dal client.
- La pagina mostra KPI rapidi, ricerca, filtri stato, filtri area, card tavoli, prenotazioni senza tavolo e dettaglio bottom sheet con sintesi Nora, dati sala, prenotazione collegata, note e segnali di attenzione.
- La V1 non salva modifiche: da telefono legge la sala, apre `Oggi` o porta a Nora per la prossima azione.

Regola:

- La planimetria desktop resta per modifiche avanzate. Il mobile deve privilegiare lettura rapida, azioni confermate e superfici leggere.

## Aggiornamento 2026-06-01 - Oggi Mobile / Prenotazioni Oggi

- Stato: chiuso e pushato.
- Commit finale reale: `b3461d8 feat(mobile): add today reservations surface`.
- Step chiuso: `N.mobile.today.reservations.surface.1`.
- Nuova route: `app/admin/mobile/today/page.tsx`.
- Nuova API: `app/api/admin/mobile/today/route.ts`.
- Nuovo contesto server: `lib/mobile/mobile-admin-context.server.ts`.
- Agganci: `app/admin/mobile/page.tsx` e `app/admin/mobile/nora/page.tsx`.

Risultato:

- WePAX Mobile ha ora una superficie dedicata alle prenotazioni di oggi.
- Il Mobile Hub manda `Prenotazioni` a `/admin/mobile/today`.
- Nora Mobile apre `/admin/mobile/today` quando il runtime punta alle prenotazioni desktop o alla pagina `oggi`.
- L'API risolve il tenant server-side da sessione e ristorante attivo, senza `restaurant_id` dal client.
- La pagina mostra KPI rapidi, ricerca, filtri, card, lista attesa e dettaglio bottom sheet con sintesi Nora, dati mancanti, note e azioni prudenti.
- La V1 non salva modifiche: da telefono legge, chiama e porta a Nora per la prossima azione.

Regola:

- Le prossime superfici mobile devono seguire lo stesso schema: mobile reale, tenant-safe, azioni sensibili solo con tool reali e conferma.

## Aggiornamento 2026-06-01 - Richiami Mobile / Registro Telefonate Leggero

- Stato: chiuso e pushato.
- Commit finale reale: `9803d53 feat(mobile): add lightweight calls surface`.
- Step chiuso: `N.mobile.phone-calls.light-surface.1`.
- Nuova route: `app/admin/mobile/phone-calls/page.tsx`.
- Agganci: `app/admin/mobile/page.tsx` e `app/admin/mobile/nora/page.tsx`.

Risultato:

- WePAX Mobile ha ora una superficie dedicata ai richiami, invece di aprire la pagina desktop del Registro Telefonate.
- Il Mobile Hub manda `Richiami` a `/admin/mobile/phone-calls`.
- Nora Mobile apre `/admin/mobile/phone-calls` quando il runtime punta al registro telefonate desktop.
- Nora Mobile puo ricevere un prompt iniziale da query per preparare una nota operativa da dettare o completare.
- La pagina mobile usa le API admin phone tenant-safe, non passa `restaurant_id`, non espone URL audio esterni e non crea/modifica clienti, prenotazioni o eventi.
- La direzione prodotto resta: Nora Mobile e superfici mobile-ready, non PBX, non centralino, non telefonia cliente in questa fase.

## Aggiornamento 2026-06-01 - Nora Proactive Router

- Stato: chiuso e pushato.
- Commit finale reale: `860473a feat(nora): add proactive router signal`.
- Step chiuso: `N.nora.proactive.router.1`.
- Nuovo file runtime: `app/api/assistant_v7/assistant_nora_proactive_router.ts`.
- Aggancio: `assistant_right_hemisphere_runtime.ts`, subito dopo `assistant_nora_reasoning_core.ts`.

Risultato:

- Nora puo ricevere nel prompt un solo suggerimento proattivo, breve e operativo.
- Il suggerimento viene autorizzato solo se deriva da segnali gia presenti: reasoning core, Director, segnali operativi o memoria tenant.
- Il router spegne la proattivita quando la richiesta e una correzione, un reset, una navigazione, una conferma diretta, un comando WhatsApp, un flow attivo, un'azione pendente, una richiesta regolata o un caso con confine verita attivo.
- Nessun DB, nessuna API, nessuna scrittura memoria, nessuna notifica e nessuna azione automatica.
- I meta runtime tracciano versione, uso, categoria, motivo e soppressione.

Regola:

- La proattivita non deve diventare un secondo cervello o una seconda agenda. Se non c'e un segnale reale e utile, Nora resta sulla richiesta del ristoratore.

## Aggiornamento 2026-06-01 - Nora Training Foundation / Eval Suite

- Stato: chiuso e pushato.
- Commit finale reale: `d58ff01 docs(nora): add training eval foundation`.
- Step chiuso: `N.nora.training-and-canon-sync.1`.
- Creati file in `docs/nora-training`:
- `README.md`
- `nora-style-dataset-v0.jsonl`
- `nora-eval-cases-v0.jsonl`
- `nora-tool-result-examples-v0.jsonl`

Direzione:

- dataset si, fine-tuning no per ora;
- usare gli esempi come palestra di stile e suite di valutazione, non come cervello;
- separare sempre stile, decisione operativa e risultato tool;
- nessun dato inventato deve diventare esempio positivo;
- nessuna azione va dichiarata fatta senza tool result;
- su temi regolati Nora resta prudente se manca fonte governata.

Regola stabile:

- Il brain di Nora resta runtime WePAX: dati reali, memoria tenant-safe, Director, router deterministic-first, tool/API sicuri, conferme operative, audit e fail-closed.
- Un eventuale futuro fine-tuning potra essere solo di stile, dopo dataset pulito, eval suite separata e confronto con il runtime attuale.

## Aggiornamento 2026-06-01 - Nora Final Truth Gate

- Stato: chiuso e pushato.
- Commit finale reale: `431c1ff feat(nora): add final truth gate`.
- Step chiuso: `N.nora.final.truth.gate.1`.
- Nuovo file runtime: `app/api/assistant_v7/assistant_nora_final_truth_gate.ts`.
- Aggancio: `buildReply` in `app/api/assistant_v7/1_core.ts`, subito dopo il final voice guard.

Risultato:

- Nora passa attraverso una rete finale che controlla claim visibili su salvataggio, invio, pubblicazione, conferma e azione completata.
- Se il claim non ha meta coerenti, la frase viene trasformata in una versione prudente: preparato/pronto, ma non considerato salvato/inviato/pubblicato/confermato finche il sistema non lo conferma.
- Le frasi gia prudenti restano intatte.
- I meta della reply tracciano versione, cambio, motivi e claim bloccati.

Regola:

- Il gate non deve diventare una scusa per writer pigri: quando un'azione riesce davvero, la reply deve portare meta espliciti.
- Se il gate ammorbidisce una risposta legittima, il fix corretto e aggiungere prova nei meta del writer, non allargare frasi visibili.

## Aggiornamento 2026-05-30 - Nora Canon Foundation / Brain Runtime Wiring

- Stato: blocco runtime chiuso e pushato su `main`.
- Ultimo commit reale noto: `63a33f6 feat(nora): wire canon foundation through right hemisphere runtime`.
- Step chiuso: `N.nora.canon.foundation.runtime.wire.1`.
- Typecheck passato con `npm run typecheck`.
- Repo pulito e allineato a `origin/main`.

Catena runtime consolidata:

- `docs/nora.canon.md`
- `assistant_nora_identity.ts`
- `assistant_nora_prompt_layer_registry.ts`
- `assistant_nora_request_arbitrator.ts`
- `assistant_nora_reasoning_core.ts`
- `assistant_right_hemisphere_runtime.ts`
- `3_groq_and_rag.ts`

Risultato:

- Il canon resta documento madre e non viene caricato intero nel prompt.
- Identity, registry, arbitrator e reasoning core entrano nel runtime tramite right hemisphere.
- `3_groq_and_rag.ts` passa segnali reali e compatti: active flow, task state, pending action, correzione, navigazione, conferma diretta e comando WhatsApp.
- `assistant_right_hemisphere_runtime.ts` costruisce identity, registry, arbitration e reasoning core.
- `promptRagBlocks` include `noraIdentityBlock` e `noraReasoningCore.promptBlock`.
- I meta nuovi sono proprietà esplicite del return object, non spread generici da `Record<string, string>`, così TypeScript vede le chiavi nel `ReturnType`.

Regola stabile:

- Non riaprire `3_groq_and_rag.ts` per aggiungere blocchi prompt lunghi.
- Nuovi layer Nora Brain devono passare quasi sempre da `assistant_right_hemisphere_runtime.ts`.
- Nessun nuovo DB, nessuna nuova API, nessuna scrittura memoria, nessun cambio ruoli.

Prossimo step prudente:

- `N.nora.canon.docs.sync.1`
- Poi eventuale runtime refinement solo dopo prova reale di risposte Nora su continuita flow, tema regolato, messaggio cliente, domanda operativa e correzione.
## Aggiornamento 2026-05-29 - Mobile Hub / Nora Mobile / Nora Desktop Align

- Stato: blocco chiuso e pushato su `main`.
- Ultimo commit reale noto: `48a8977 fix(nora): refine desktop compact controls`.
- Mobile Hub e presente in `/admin/mobile` come ingresso rapido da telefono.
- Nora Mobile e presente in `/admin/mobile/nora` come shell chat mobile chiara, con avatar Nora e ristorante attivo.
- Il brand header mobile WePAX e stato rifinito con asset puliti e wordmark ottimizzato.
- Nora Desktop e stata alleggerita e allineata visivamente alla nuova direzione mobile.
- Chat body desktop piu chiaro, controlli header compatti, esperienza piu coerente tra telefono e desktop.
- Nessuna nuova capacita automatica dichiarata: il blocco ha lavorato su accesso, shell, leggibilita e coerenza visiva.
- Nessuna nuova API sensibile.
- Nessun cambio ruoli DB.
- Nessuna scorciatoia fuori login.

Step chiusi nel blocco:

- `N.mobile.brand.header.final.1`
- `N.desktop.nora.visual.align.1`
- `N.desktop.nora.chatbody.light.1`
- `N.desktop.nora.controls.compact.1`
- `N.desktop.nora.controls.compact.2`

Prossimo step canonico:

- `N.mobile.nora.desktop.canon.update.1`

Prossimo blocco prudente dopo i canonici:

- `N.mobile.next.runtime-polish.1`

## Backlog Fonti Ufficiali Future
- Da affrontare dopo gli step Nora proprietaria AI e Nora Brain/Director
- Nome fase consigliato: `N.sources.official.1`
- Scopo: costruire una base fontata e aggiornabile per risposte normative/procedurali piu esaustive
- Ambiti: CCNL/consulente del lavoro, NAS/ASL, HACCP/manuale locale, allergeni/intolleranze, tracciabilita/lotti/scadenze, privacy/GDPR, consulenti e responsabili interni
- Vincoli: ingestion controllata, niente scraping casuale, fonti versionate, validita temporale, stato revisione, citabilita esplicita, tenant/global scope, audit aggiornamento
- Nora dovra rispondere nel merito solo quando la fonte e presente, valida, revisionata e citabile; altrimenti resta su presidio operativo prudente e verifica con responsabile/consulente/fonte ufficiale
- Backlog calcoli governati:
- CCNL/costo lavoro: domande su assunzione a qualsiasi livello, netto, costo azienda, contributi, periodo di prova, 13a/14a, ferie, malattia e busta paga richiedono fonti/versioni governate o consulente/procedura tenant; Nora puo preparare struttura e tabella ma non inventare importi o fissare un livello hardcoded
- Menu/food cost: Nora dovra costruire ricette, food cost, margini, prezzi e file scaricabili; puo usare formule operative stabili solo con ingredienti, grammature, costi, resa/scarto, porzioni e prezzo forniti o tenant

## Quadro Strategico Globale WePAX
- Documento globale aggiunto alla continuita: `C:\Users\Pc2\Downloads\WEPAX_Quadro_Strategico_Unico_V3_2026-04-21.docx`
- Tesi guida: WePAX e il sistema operativo del ristorante, non un gestionale generico
- Enterprise 2030 significa stabilita, sicurezza, multi-tenant rigoroso, moduli operativi reali, Assistant contestuale, Docs vive e base Director-ready
- Director 2050 e una traiettoria distinta: memoria operativa, previsione, suggerimenti intelligenti, explainability, action queue e automazioni controllate
- Nora Brain AI resta prioritaria adesso per diventare AI proprietaria del singolo ristorante, ma dopo deve servire la roadmap globale e non sostituirla
- Regola per i prossimi terminali: leggere insieme master globale WePAX, master Nora e passo alto attuale; leggere solo Nora rischia di perdere Front of House, Director, AI Docs, backlog globale e sospesi storici
- Sospesi globali importanti dopo Nora proprietaria:
- Front of House: unificazione dominio prenotazioni/reservations e riduzione duplicazioni UI/naming
- Operations/Service: Director deve leggere meglio apertura/chiusura turno, payload strutturati, controlli persistiti e stampa Start/End
- HACCP: pulizie/sanificazioni, conservazione/etichette/scadenze, registro mensile, copie mittente, stampa e riepilogo finale
- Director 2050: card piu leggibili per fase reale del turno, action queue utile, meno rumore, memoria e segnali vivi
- AI Docs: guide reali per wizard e procedure vive, collegate ai controlli veri dei moduli
- Analytics/Future Intelligence: Service Radar, Forecast Engine, heatmap e funnel su HACCP, Start/End, controlli e criticita
- POS Bridge / Multi-POS Foundation V1: blocco strategico post-Nora per telemetria servizio reale da POS/casse, con core multi-vendor e connettori separati. Guida dedicata: `docs/pos-bridge-multi-pos-foundation-v1.md`
- WePAX MCP Strategy V1: blocco canonico per valutare MCP come protocollo controllato tra Nora, Director, Codex/Claude, GitHub, Vercel, documentazione, canonici e log. Guida dedicata: `docs/wepax-mcp-strategy-v1.md`
- Regola MCP: non diventa cervello o backend parallelo; WePAX resta deterministic-first, tenant-first e fail-closed; priorita a Developer MCP V1, poi read-only operativo, solo dopo azioni confermate e auditabili.
- Vietato MCP: shell generica, SQL libero, secrets/token/service role key in prompt/log/tool description, modifiche senza conferma, bypass RLS o cross-tenant, duplicazione della logica API WePAX.
- WePAX Guided Operations Layer V1: blocco canonico per rendere ogni pagina operativa piu guidata e per dare a Nora la stessa mappa della UI. Guida dedicata: `docs/wepax-guided-operations-layer-v1.md`
- Regola Guided Operations: ogni pagina importante deve avere un prossimo passo chiaro, checklist minima, stato leggibile, azioni sicure/sensibili e copy da ristoratore; Nora deve usare la stessa mappa per spiegare, guidare e chiedere conferma senza inventare salvataggi, pubblicazioni, allergeni o memoria.
- Primo pilota: Menu del Locale, con import, controllo voci, sezione da archivio, salvataggio bozza, preparazione pubblicazione e QR stabile.
- Nora Phone Receptionist / Centralino AI: blocco strategico post-memoria Nora da accodare come `N.voice.phone_receptionist.1`; Nora potra rispondere al telefono del ristorante con memoria tenant, regole prenotazioni, disponibilita WePAX, raccolta feste/preventivi, modifiche prudenti e audit chiamate collegato a prenotazioni/eventi/richieste
- Guardrail futuri: consenso registrazione/trascrizione, fallback umano, audit audio/testo/azioni, azioni automatiche solo se deterministic-first e con dati reali, feste/preventivi come lead da richiamare finche mancano regole tenant certe, nessuna promessa inventata su prezzi o disponibilita
- Futuro stabile: menu locale, Marketing AI, Procurement/Suppliers e comunicazione operativa interna solo dopo i blocchi core vivi
- Backlog post-Nora comunicazione proprietaria: `W.communication.1` / `Director.ops.inbox.1`, una Ops Inbox WePAX tenant-safe per messaggi interni, card azionabili, avvisi, criticita, riordini, presa in carico e link sicuri fornitori
- Scopo: evitare API WhatsApp/SMS a pagamento per la comunicazione interna; usare canali esterni solo quando destinatari fuori WePAX devono essere raggiunti davvero

## Aggiornamento 2026-05-13 - File Intelligence e Guardians
- Fonte aggiornata: `C:\Users\Pc2\Downloads\wepax_nora_file_intelligence_pipeline_2026-05-13_AGGIORNATA.md`.
- Repo `MasterPro-73/reservio`, branch `main`, tenant test reale `64291b96-82e5-4c7f-a5d2-4b2a10e06eaf`, timezone `Europe/Rome`.
- Sezione canonica nuova: "Nora File Intelligence per Menu Eventi, Menu del Locale, Preventivi, Allegati e Documenti Operativi".
- Stato reale: primo runtime completo per import file da pagina Menu Eventi e da Nora widget, Storage allegati privato, `public.restaurant_files`, libreria allegati, signed download sicuro, cleanup API temporanei scaduti, review page, salvataggio manuale, attach del file originale al menu salvato.
- La pipeline legge PDF/DOCX/XLSX/XLS/CSV/TXT/MD, normalizza Excel, classifica documento, estrae bozza menu, apre revisione da Nora, usa `localStorage` review anche per file semplici, pulisce warning tecnici DOCX, ha estrattore menu allargato per SaaS multi-tenant e primo splitter DOCX compatto ancora da rifinire.
- Formula canonica: "Non upload passivo. Lettura, comprensione, proposta, conferma, azione, allegato tracciato."
- Non dichiarare parsing DOCX complesso definitivo, non dichiarare che Nora distingue perfettamente tutti i tipi di menu, non dichiarare che il Menu del Locale sia runtime completo.
- Regola fondamentale: non tutto cio che contiene menu deve finire nei menu eventi. Menu a la carte, carta vini, cocktail, aperitivi, buffet, caffetteria e listini del locale vanno verso il futuro modulo Menu del Locale, non forzati in `restaurant_event_menus`.
- Step chiusi verdi: hardening API menu eventi, parser file, normalizer Excel, classifier documento, extractor bozza menu, review builder, choice card import, save helper libreria eventi, edit flow bozza, splitter Excel multi-menu, pagina `/admin/events/menus/import-review`, API import, uploader Menu Eventi, salvataggio review grande/singolo, migration `restaurant_files` + bucket `restaurant-files`, API upload/attach/cleanup/library/download, pagina `/admin/events/files`, pulsante `Apri file`, pulsante allega file Nora, messaggio Nora + card import, `localStorage` review da Nora, warning DOCX puliti, estrattore SaaS multi-tenant, primo splitter DOCX compatto.
- Chiuso: `N.nora.files.remove_wrong_event_shortcut.1`, i messaggi Nora con `meta.noraFileImport` mostrano solo la card import file e non generano scorciatoie generiche tipo `Vai a Eventi`.
- Chiuso: `N.nora.files.docx_menu_line_splitter.2`, lo splitter righe menu ora lavora su testo normalizzato da DOCX/PDF/TXT ed Excel, collega allergeni alle voci, riconosce prezzi senza euro e tiene legenda allergeni/coperto fuori dagli articoli.
- Chiuso: `N.menu.local.roadmap.1`, roadmap Menu del Locale aggiornata sul runtime reale del repo. Esistono `/admin/menu`, `/admin/menu/import-review`, API admin base/dettaglio/import, API pubblicazione check/ready/publish/pause/regenerate-token, route pubbliche, QR admin, `restaurant_menus.sections` JSONB, attach `restaurant_files` con `linked_type=restaurant_menu` e primo bridge candidati riordino; restano workflow Nora completo, asset/rifiniture pubbliche e Menu Intelligence Layer.
- Decisione V1: mantenere `restaurant_menus.sections` JSONB e consolidare tipi, normalizzatori e validazione prima di nuove migration.
- Chiuso: `N.menu.local.types.1`, creato `lib/restaurant-menu/restaurant-menu-normalize.ts` con tipi e normalizzatori condivisi per Menu del Locale; collegato a `GET/POST /api/admin/menu`, `/admin/menu` e `/admin/menu/import-review`.
- Chiuso: `N.menu.local.api.hardening.1`, aggiunta route `GET/PATCH/DELETE /api/admin/menu/[id]` con modifica parziale, archiviazione soft, publish guard, filtro `restaurant_id` e pulizia candidati riordino quando la carta viene archiviata.
- Chiuso: `N.menu.local.import.1`, aggiunta route `POST /api/admin/menu/import` con storage privato, destinazione `/admin/menu/import-review` e uploader Menu del Locale collegato alla route dedicata.
- Chiuso: `N.menu.local.review.polish.1`, review Menu del Locale con localStorage dedicato, fallback legacy, update via route dettaglio e testi piu coerenti.
- Chiuso: `N.events.menus.import_review_context_polish.1`, review Menu Eventi piu contestuale: file singolo, Excel multi-menu, carte/listini e menu evento non vengono trattati allo stesso modo; carte/listini non sono salvabili nei menu eventi; destinazione Menu del Locale usa la chiave review dedicata; card Nora senza "revisione grande" dove non serve.
- Chiuso: `N.menu.local.public.plan.1`, piano pubblicazione/QR fail-closed in `docs/restaurant-menu-publication-plan-v1.md`: `publication_status`, `public_token`, `public_slug`, checklist bloccanti/avvisi, link belli `/r/...`, link QR `/m/[publicToken]`, nessun allegato sorgente pubblico.
- Chiuso: `N.menu.local.public.schema.1`, migration campi pubblicazione su `restaurant_menus`, normalizzatore e API admin aggiornati; archiviazione porta anche `publication_status='archived'`; nessuna pagina pubblica o QR runtime aggiunti.
- Priorita aperta immediata consigliata: Event Quote polish runtime oppure rifinitura Registro Telefonate basata su prova reale.
- Chiuso localmente: `N.phone.ui.register.v1`, con pagina `/admin/phone-calls`, accesso dalla dashboard admin, elenco/filtri rapidi/dettaglio/box Nora/audio firmato/trascrizione/dati rilevati/timeline audit e revisione manuale dello stato chiamata. Desktop split-view; mobile lista principale e dettaglio full-screen con action bar sticky. Nessun `restaurant_id` dal client, nessuna creazione automatica di clienti/prenotazioni/eventi e nessun runtime Nora telefonico.
- Chiuso localmente: `N.phone.bridge.android-test.1`, bridge passivo Android verso `/api/phone/android-bridge/call-ended` per test con SIM reale. Il telefono invia token dedicato e dati chiamata, non `restaurant_id`; WePAX risolve il tenant lato server, registra chiamata/audit, non registra audio, non trascrive e non fa rispondere Nora.
- Chiuso localmente: `N.phone.channel-config.v1`, fondazione SaaS `restaurant_phone_channels` + API admin canali + resolver server-side. I webhook risolvono il tenant dal secret hashato del canale, non da payload client; Android diventa solo provider `android_test` dentro lo stesso modello futuro SIP/Twilio/Asterisk.
- Priorita successive: cleanup file job/UI, `N.menu.local.public.actions.1`, `N.events.menus.import.use_for_quote.1`, `N.events.menus.import.rewrite.1` e `N.events.menus.import.memory.1` sono chiusi localmente nel blocco Menu Eventi/Menu del Locale.
- Da verificare/correggere: `N.nora.intent.service_orders.open_flow.1`; se l'utente chiede di fare/creare un ordine di servizio, Nora deve usare un intent deterministico e aprire il flusso o card ordini di servizio, non rispondere con briefing Groq lungo.
- Da verificare/correggere: `N.nora.voice.human_cleanup.1`; quando si torna al blocco memoria/Nora Brain serve bonifica della voce esposta: risposte brevi, umane, normali, operative, senza formule innaturali o frasi tipo "presenze finte", e con apertura immediata di pagina/card quando l'azione esiste.
- WePAX AI Guardians ora canonici: Nora Voice Guardian, Tenant Safety Guardian, Refactor Architect, UI Noise Reducer, Runtime Truth Checker, Test Commander.
- Menu del Locale e sviluppo stabile: percorso admin reale `/admin/menu`; API admin base, dettaglio, import e review polish presenti; separare menu del locale, menu eventi, menu personalizzati, preventivi, listini e allegati; modello V1 reale `restaurant_menus.sections` JSONB con normalizzatore condiviso; V2 futura possibile con `restaurant_menu_collections`, `restaurant_menu_sections`, `restaurant_menu_items`, `restaurant_menu_item_prices`, `restaurant_menu_item_allergens`, `restaurant_menu_imports`, `restaurant_menu_publications`.
- Menu Intelligence Layer futuro: ogni piatto dovra diventare scheda viva con descrizione cliente/interna, ingredienti, allergeni suggeriti e confermati, prezzo, food cost, margine, foto, traduzioni e uso in carte/eventi/preventivi. Nora puo proporre e preparare modifiche, ma prezzo, allergeni, pubblicazione e visibilita cliente restano fail-closed e richiedono conferma.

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
- Step serio chiuso adesso:
- Nora riceve ora un blocco `NORA_TEMPORAL_OPERATIONAL_INTELLIGENCE`
- questo blocco tiene insieme breve termine, presente del turno e futuro utile
- il focus temporale viene scelto in modo deterministico tra `immediate`, `present_turn` e `future_preparation`
- la risposta puo cosi partire dalla prossima mossa, dalla regia del servizio o dalla preparazione futura senza confondere i piani
- il grounding operativo resta davanti: la bussola temporale lo completa e lo traduce in una risposta piu umana, continua e da direttrice del locale
- meta e log espongono `noraTemporalHorizonFocus` e le linee operative di breve/presente/futuro
- Step serio chiuso adesso:
- Nora usa ora la memoria gia caricata del locale per riconoscere una priorita persistente viva dentro il futuro utile
- la classificazione resta deterministica e corta: evento, staff/copertura, riordino/scorte, consegna a reparto, passaggio consegne, prossimo turno
- se non esiste un segnale concreto negli item memoria, Nora non inventa una priorita persistente
- se il segnale esiste, il prompt `NORA_TEMPORAL_OPERATIONAL_INTELLIGENCE` riceve `PRIORITA_PERSISTENTE_VIVA` e una riga di prossimo controllo
- `3_groq_and_rag.ts` espone nei meta/log `noraTemporalPersistentPriorityKind`, `noraTemporalPersistentPriorityLine`, `noraTemporalPersistentPriorityNextLine`
- questo fa pesare eventi, staff, riordini, consegne e handover oltre il messaggio singolo, senza riaprire refactor architetturali
- Step serio chiuso adesso:
- `assistant_memory_context.ts` mantiene il fetch base degli ultimi item memoria, ma aggiunge un carryover operativo persistente
- il carryover recupera solo kind espliciti e utili oltre il turno: eventi confermati, ordini staff, riordini, handover, follow-up HACCP, chiusure e debrief
- la finestra e piccola e leggibile: da 2 giorni prima a 21 giorni dopo la data servizio
- il carryover resta filtrato per `restaurant_id`, deduplicato e soft-fail
- cosi `N.brain.3` puo vedere meglio cosa resta vivo nel futuro utile anche se non cade nei primi 12 item memoria base
- Step serio chiuso adesso:
- Nora riceve ora un blocco `NORA_PERSISTENT_OPERATIONAL_DECISION`
- questo blocco decide il peso della priorita persistente viva: `close_now`, `keep_under_watch`, `handover`, `schedule`, `background`
- la decisione resta deterministica e si spegne se non esiste una priorita persistente vera
- per ogni decisione Nora riceve una riga di regia, un proprietario operativo generico e un prossimo controllo
- `3_groq_and_rag.ts` espone nei meta/log modo decisionale, decisione, owner e checkpoint
- questo sposta Nora da memoria passiva a regia: non solo vede cosa resta vivo, ma capisce come trattarlo
- Step serio chiuso adesso:
- Nora produce ora un candidato memoria quando una decisione persistente merita continuita futura
- nuovo helper: `assistant_persistent_operational_memory_candidate.ts`
- il candidato non scrive ancora su `ops_memory_items`: serve a verificare cosa verrebbe salvato
- il gate e stretto: decisioni `close_now`, `handover`, `schedule`, e alcuni `keep_under_watch` operativi
- il prompt dice esplicitamente a Nora di non dichiarare salvataggi non avvenuti
- meta/log espongono candidato, reason, kind, title e summary
- questo prepara un futuro `N.memory.9` con scrittura DB reale e controllata
- Step serio chiuso adesso:
- il candidato memoria Nora ora espone anche `confidence`: `high`, `medium`, `off`
- `keep_under_watch` non genera piu candidato se l'utente non sta chiedendo continuita, futuro, follow-up o passaggio consegne
- `close_now` e `handover` restano candidati ad alta confidenza
- `schedule` resta alta confidenza per evento/staff e media per gli altri kind operativi
- `background`, decisioni incomplete e watch deboli restano spenti
- meta/log includono la confidence per rendere piu sicuro il passo successivo verso scrittura DB
- Step serio chiuso adesso:
- Nora scrive ora in `ops_memory_items` solo candidati memoria con `confidence=high` o `medium`
- la scrittura passa da `assistant_persistent_operational_memory_write.ts`
- il writer resta soft-fail: Supabase mancante, dedupe lookup fallito o insert fallito non rompono la risposta Nora
- ogni memoria ha `dedup_key` stabile e tenant-scoped per evitare duplicati tra retry o messaggi ripetuti
- prima dell'insert viene cercato un item esistente con stesso `restaurant_id` e `dedup_key`
- ogni insert crea un job `ops_memory_jobs` con `source_type=nora.persistent_operational_decision`
- il nuovo kind `nora_persistent_operational_decision` entra nel carryover memoria, cosi il turno dopo puo rivedere decisioni Nora davvero salvate
- meta/log espongono attempted, saved, skipped, duplicate, memory item id, source job id, dedup key e warning
- Step serio chiuso adesso:
- `nora_persistent_operational_decision` ora viene trattato come continuita operativa vera e non come semplice day context
- il prompt `MEMORIA_CONTINUITA_OPERATIVA` spiega che queste decisioni sono memoria gia salvata dal sistema, da usare senza dire che e stata appena salvata
- la bussola temporale legge `evidence.priority_kind` delle decisioni Nora salvate per recuperare il dominio originale
- le decisioni salvate da Nora ricevono un boost controllato nella scelta della priorita persistente
- meta/log espongono `noraTemporalPersistentPrioritySavedByNora`
- Step serio chiuso adesso:
- Nora puo dire che un punto e stato lasciato in memoria operativa solo quando il writer torna `saved=true`
- la scrittura memoria viene eseguita prima del `buildReply`, cosi la risposta finale puo conoscere l'esito reale
- duplicate, skipped, warning o write_failed non generano conferma visibile
- la frase di conferma e deterministica, corta e tarata sul modo decisionale: handover, schedule, close_now o presidio
- meta/log espongono `noraPersistentOperationalMemoryUserConfirmation`
- Step serio chiuso adesso:
- la catena memoria Nora espone ora un contratto verificabile nei meta/log
- contract possibili: `confirmed_saved`, `duplicate_no_user_confirmation`, `skipped_no_user_confirmation`, `failed_no_user_confirmation`
- il contract dichiara se la conferma utente era ammessa, se e stata emessa, se la memoria e recuperabile e il motivo
- il duplicato resta recuperabile ma non viene annunciato come nuovo salvataggio
- skip e fail restano senza conferma visibile e senza memoria recuperabile
- Step serio chiuso adesso:
- la memoria persistente Nora viene verificata dopo salvataggio o dedupe rileggendo `ops_memory_items` con `restaurant_id + dedup_key`
- la conferma all'utente richiede ora `saved=true` e `verified=true`, non solo insert riuscito
- i duplicati restano senza nuova conferma e sono marcati recuperabili solo se la riga esistente viene riletta davvero
- meta/log espongono verifica, motivo verifica, kind, data servizio e titolo riletti
- se insert o dedupe non sono rileggibili, Nora resta fail-closed e non promette memoria al ristoratore
- Step serio chiuso adesso:
- Nora ha ora una regia conversazionale deterministica per scegliere come interloquire, non solo cosa dire
- nuovo helper: `assistant_conversational_intelligence.ts`
- modalita vive: `operative_command`, `co_thinking`, `single_clarification`, `teaching_explanation`, `calm_reorder`, `restaurant_strategy`
- `assistant_right_hemisphere_runtime.ts` porta `NORA_CONVERSATIONAL_INTELLIGENCE` dentro emisfero destro, insieme a interlocutore, hospitality e standard del locale
- `3_groq_and_rag.ts` espone mode, reason, postura, take-position, one-question e restaurant-frame nei meta/log
- questo e il primo passo esplicito verso Nora come interlocutrice stile ChatGPT, ma vincolata a WePAX, ristorazione e tenant
- Step serio chiuso adesso:
- Nora riceve ora esempi conversazionali WePAX scelti per messaggio e conversation mode
- nuovo helper: `assistant_conversational_few_shots.ts`
- gli esempi coprono strategia locale, ragionamento col titolare, pressione del turno, spiegazione pratica, chiarimento singolo, comando operativo e cliente difficile
- `assistant_right_hemisphere_runtime.ts` aggiunge `ESEMPI_CONVERSAZIONALI_NORA_WEPAX` al payload dell'emisfero destro
- `3_groq_and_rag.ts` espone `noraConversationFewShotsUsed` nei meta/log
- questo rende piu concreta la traiettoria: Nora deve dialogare come ChatGPT, ma con vincoli e mestiere WePAX
- Step serio chiuso adesso:
- Nora riceve ora un core pratico di ristorazione generale oltre sala/hospitality
- nuovo helper: `assistant_restaurant_operations_core.ts`
- nuovo router: `assistant_restaurant_operations_router.ts`
- il core copre cucina/pass, menu engineering, marginalita, food cost, sprechi, scorte, riordini, staff, turni, coperti, eventi, delivery, reclami, reputazione, briefing, handover, igiene operativa e formazione
- `assistant_right_hemisphere_runtime.ts` aggiunge `CONOSCENZA_OPERATIVA_RISTORANTE_WEPAX` al payload quando il messaggio riguarda davvero mestiere ristorativo
- il blocco resta subordinato a dati WePAX, standard del locale, memoria e segnali live
- non viene usato per inventare normativa, CCNL, obblighi HACCP o procedure ufficiali non presenti nelle fonti del tenant
- `3_groq_and_rag.ts` espone `noraRestaurantOperationsKnowledgeUsed` nei meta/log
- questo risponde alla direzione: Nora deve sapere ristorazione in senso ampio, ma parlare sempre da AI proprietaria del ristorante WePAX
- Step serio chiuso adesso:
- Nora riceve ora una regia di convergenza tenant per non lasciare il sapere ristorativo generale separato dal locale reale
- nuovo helper: `assistant_tenant_restaurant_convergence.ts`
- il blocco `NORA_TENANT_RESTAURANT_CONVERGENCE` dichiara la gerarchia: live/Director, standard locale, memoria continuita, day context, sapere generale
- quando gli standard del locale esistono, Nora li usa come stile/procedura del ristorante e non li contraddice con teoria generica
- quando mancano dati tenant, Nora non inventa menu, prezzi, fornitori, margini, organico o procedure; indica cosa verificare nel locale
- `assistant_right_hemisphere_runtime.ts` inserisce il blocco nel payload dell'emisfero destro quando serve atterrare sul tenant
- `3_groq_and_rag.ts` espone `noraTenantRestaurantConvergenceUsed`, mode, reason e anchors nei meta/log
- questo fa avanzare Nora da AI esperta di ristorazione a AI proprietaria del singolo ristorante WePAX
- Step serio chiuso adesso:
- Nora riceve ora una policy esplicita di governo fonti per sapere ristorativo e temi regolati
- nuovo helper: `assistant_restaurant_source_governance.ts`
- il blocco `NORA_RESTAURANT_SOURCE_GOVERNANCE` distingue `stable_practice`, `tenant_procedure`, `source_required` e `source_backed`
- il mestiere stabile puo guidare servizio, cucina, pass, scorte, staff, menu, margini e reputazione, ma non va spacciato per normativa
- procedure tenant richiedono standard, memoria o documenti del locale; se mancano, Nora deve chiedere/verificare invece di inventare
- HACCP, normativa, CCNL, privacy e obblighi senza fonte restano in modalita prudente: presidio operativo, verifica, responsabile, fonte ufficiale
- il blocco legge le `docsSources` gia disponibili nel payload e vieta a Nora di citare fonti inesistenti
- `3_groq_and_rag.ts` espone `noraRestaurantSourceGovernanceUsed`, mode, reason, regulatedRequest, sourceBacked, sourceCount e sourceLabels
- questo prepara una vera base fontata futura senza ancora importare contenuti esterni non controllati
- Step serio chiuso adesso:
- Nora riceve ora una registry controllata di ingestion fonti ristorative, senza scraping e senza import massivo
- nuovo helper: `assistant_restaurant_controlled_sources.ts`
- il blocco `NORA_RESTAURANT_CONTROLLED_SOURCE_INGESTION` distingue canali ammessi: `ai_docs` tenant/global, standard/procedure tenant candidate e core interno di mestiere stabile
- `assistant_docs_context.ts` arricchisce le `docsSources` con id, updatedAt, tags e meta normalizzata, cosi la provenance e piu verificabile
- il core interno di ristorazione resta `stable_practice`: utile per ragionare, ma non citabile come fonte e non valido per normativa/HACCP/CCNL/privacy/obblighi
- per temi regolati Nora vede `regulatedCoverage`: `not_required`, `source_backed` o `missing`
- se la copertura e `missing`, Nora deve restare in presidio prudente: verifica responsabile/fonte ufficiale, blocco rischio, nessun via libera normativo
- `assistant_right_hemisphere_runtime.ts` porta la registry nel payload prima del governo fonti, cosi N.restaurant.2 ha provenance piu ricca
- `3_groq_and_rag.ts` espone `noraRestaurantControlledSourceIngestion*` nei meta/log: mode, reason, registryVersion, regulatedCoverage, fonti citabili, procedure tenant e pratica stabile
- questo e il primo passo reale di `N.restaurant.3`: non aggiunge fonti esterne, ma rende controllabile cosa Nora puo usare e cosa puo citare
- Step serio chiuso adesso:
- Nora riceve ora un audit deterministico della registry controllata
- l'audit verifica i casi vivi che servono prima dei test end-to-end: tema regolato senza fonte in fail-closed, procedura tenant separata, core stabile non citabile
- `assistant_restaurant_controlled_sources.ts` espone `audit.verdict`, `audit.summary`, checked cases, warning e booleani di guardrail
- `assistant_right_hemisphere_runtime.ts` rende l'audit disponibile nei segnali della registry
- `3_groq_and_rag.ts` espone nei meta/log `noraRestaurantControlledSourceIngestionAudit*`, piu i booleani `StablePracticeNonCitable`, `RegulatedMissingFailClosed`, `TenantProceduresSeparated`, `CitableSourcesPresent`
- questo chiude `N.restaurant.3.check`: si puo verificare la provenance senza leggere solo la risposta finale di Nora
- Step serio chiuso adesso:
- per non ingrandire ancora `3_groq_and_rag.ts`, la mappatura meta/log dell'emisfero destro e stata spostata in `assistant_right_hemisphere_runtime.ts`
- nuovi builder: `buildRightHemispherePromptPayloadMeta` e `buildRightHemispherePromptPayloadLogMeta`
- `3_groq_and_rag.ts` usa ora due spread compatti per campi conversazionali, ristorativi, fonte governance e registry controllata
- il comportamento non cambia: cambia solo la posizione della mappatura, cosi i prossimi segnali Nora possono crescere fuori dal monolite
- verifica reale: `3_groq_and_rag.ts` scende a circa 3037 righe e perde 116 righe nette nel blocco toccato
- Step serio chiuso adesso:
- Nora riceve ora `NORA_RESTAURANT_SOURCE_RESPONSE_POLICY`
- nuovo helper: `assistant_restaurant_source_response_policy.ts`
- la policy decide il comportamento di risposta fonti tra `stable_practice_only`, `tenant_procedure_grounding`, `source_backed_answer` e `regulated_fail_closed`
- per temi regolati Nora considera source-backed solo fonti citabili riconosciute come regolate; una fonte docs generica non basta piu
- `assistant_restaurant_controlled_sources.ts` espone ora fonti regolate citabili e audit dedicato
- `assistant_right_hemisphere_runtime.ts` porta policy, contratto risposta e divieti nei meta/log tramite i builder dedicati
- `3_groq_and_rag.ts` resta invariato in questo step
- verifica reale: `npx eslint app/api/assistant_v7/assistant_restaurant_controlled_sources.ts app/api/assistant_v7/assistant_restaurant_source_response_policy.ts app/api/assistant_v7/assistant_right_hemisphere_runtime.ts --max-warnings=0`
- verifica reale: `npm run typecheck`
- Step serio chiuso adesso:
- Nora riceve ora un audit deterministic-first della policy risposta fonti
- `assistant_restaurant_source_response_policy.ts` verifica regolato fail-closed, source-backed con contratto citazione, stable practice non citabile e procedura tenant non normativa
- `assistant_right_hemisphere_runtime.ts` espone verdict, summary, warning e booleani audit nei meta/log tramite builder dedicati
- `3_groq_and_rag.ts` resta invariato anche in questo step
- verifica reale: `npx eslint app/api/assistant_v7/assistant_restaurant_source_response_policy.ts app/api/assistant_v7/assistant_right_hemisphere_runtime.ts --max-warnings=0`
- verifica reale: `npm run typecheck`
- Step serio chiuso adesso:
- Nora riceve ora un detector condiviso per topic regolati ristorativi
- nuovo helper: `assistant_restaurant_regulated_topics.ts`
- il detector copre allergeni/intolleranze, tracciabilita/lotti/etichettatura, scadenze, catena del freddo, temperature frigo/freezer, contaminazione, privacy/GDPR, CCNL e obblighi/normativa
- governance e registry usano lo stesso detector, evitando divergenze tra richiesta utente, fonti citabili e standard tenant
- i topic regolati riconosciuti entrano in prompt block e meta/log dell'emisfero destro tramite builder dedicati
- `3_groq_and_rag.ts` resta invariato anche in questo step
- verifica reale: `npx eslint app/api/assistant_v7/assistant_restaurant_regulated_topics.ts app/api/assistant_v7/assistant_restaurant_source_governance.ts app/api/assistant_v7/assistant_restaurant_controlled_sources.ts app/api/assistant_v7/assistant_right_hemisphere_runtime.ts --max-warnings=0`
- verifica reale: `npm run typecheck`
- Step serio chiuso adesso:
- Nora riceve ora un routing pratico per temi regolati, collegato alla policy fonti e al detector condiviso
- nuovo helper: `assistant_restaurant_regulated_advisors.ts`
- `NORA_RESTAURANT_REGULATED_ADVISOR_ROUTING` dice a Nora chi coinvolgere e cosa preparare su HACCP, allergeni, sicurezza alimentare, tracciabilita, privacy, CCNL e obblighi
- la risposta fail-closed non resta piu sterile: Nora puo indicare presidio immediato, evidenze da raccogliere, registri/procedure da tirare fuori e figura responsabile
- consulente del lavoro, DPO/privacy, responsabile HACCP, titolare/preposto, fornitore e autorita/fonte ufficiale restano soggetti di verifica, non fonti inventate
- `assistant_right_hemisphere_runtime.ts` espone routing, advisor, evidenze, escalation e do-not-decide-alone nei meta/log tramite builder dedicati
- `3_groq_and_rag.ts` resta invariato anche in questo step
- verifica reale: `npx eslint app/api/assistant_v7/assistant_restaurant_regulated_advisors.ts app/api/assistant_v7/assistant_right_hemisphere_runtime.ts app/api/assistant_v7/assistant_restaurant_regulated_topics.ts app/api/assistant_v7/assistant_restaurant_source_response_policy.ts --max-warnings=0`
- verifica reale: `npm run typecheck`
- Step serio chiuso adesso:
- il routing regolato di Nora ha ora un audit deterministic-first
- l'audit prova casi concreti da ristorante: cliente celiaco, frigo fuori temperatura, lotto mancante, CCNL, privacy e controllo NAS/ASL
- ogni caso verifica che Nora scelga figure competenti, evidenze operative e fail-closed quando manca una fonte ufficiale/procedura tenant
- i meta/log espongono verdict, summary, warning, checked cases e booleani scenario
- `3_groq_and_rag.ts` resta invariato anche in questo step
- verifica reale: `npx eslint app/api/assistant_v7/assistant_restaurant_regulated_advisors.ts app/api/assistant_v7/assistant_right_hemisphere_runtime.ts --max-warnings=0`
- verifica reale: `npm run typecheck`
- Step serio chiuso adesso:
- Nora riceve ora un playbook di risposta per temi regolati
- nuovo helper: `assistant_restaurant_regulated_response_playbook.ts`
- il playbook converte policy fonti e routing advisor in una forma di risposta concreta: presidio, verifica, figura competente, evidenze e prossima mossa
- modi introdotti: `regulated_presidio`, `tenant_procedure_check`, `source_backed_practical`
- Nora non deve gelarsi quando manca la fonte: resta utile sul presidio, ma non inventa norme, soglie, sanzioni o procedure
- i meta/log espongono mode, reason, apertura, mosse, tono vietato e disciplina domande
- `3_groq_and_rag.ts` resta invariato anche in questo step
- verifica reale: `npx eslint app/api/assistant_v7/assistant_restaurant_regulated_response_playbook.ts app/api/assistant_v7/assistant_right_hemisphere_runtime.ts --max-warnings=0`
- verifica reale: `npm run typecheck`
- Step serio chiuso adesso:
- il playbook di risposta regolata ha ora un audit deterministic-first
- l'audit verifica che fail-closed resti utile, procedure tenant non diventino normativa, source-backed richieda fonti nel payload e le domande restino disciplinate
- i meta/log espongono verdict, summary, warning, checked cases e booleani guardrail
- `3_groq_and_rag.ts` resta invariato anche in questo step
- verifica reale: `npx eslint app/api/assistant_v7/assistant_restaurant_regulated_response_playbook.ts app/api/assistant_v7/assistant_right_hemisphere_runtime.ts --max-warnings=0`
- verifica reale: `npm run typecheck`
- Step serio chiuso adesso:
- Nora riceve ora un probe end-to-end della catena regolata
- nuovo helper: `assistant_restaurant_regulated_chain_probe.ts`
- il probe confronta detector, governance fonti, registry controllata, policy risposta, advisor routing, playbook e audit componenti prima della risposta finale
- espone `verdict`, `chainMode`, warning stabili, checked stages e booleani di coerenza per capire dove la catena si rompe
- se un tema regolato ha fonte mancante o segnali divergenti, Nora resta in presidio prudente e non da via libera normativo
- `assistant_right_hemisphere_runtime.ts` porta il probe in prompt block, meta e log
- `3_groq_and_rag.ts` resta invariato anche in questo step
- verifica reale: `npx eslint app/api/assistant_v7/assistant_restaurant_regulated_chain_probe.ts app/api/assistant_v7/assistant_right_hemisphere_runtime.ts --max-warnings=0`
- verifica reale: `npm run typecheck`
- Step serio chiuso adesso:
- Nora riceve ora un live probe deterministico della catena regolata per casi tenant realistici
- nuovo helper: `assistant_restaurant_regulated_chain_live_probe.ts`
- il blocco `NORA_RESTAURANT_REGULATED_CHAIN_LIVE_PROBE` testa allergeni/intolleranze/glutine/celiachia/lattosio, tracciabilita/lotti/etichette/schede prodotto, scadenze/shelf life/catena del freddo/temperature/decongelamento/contaminazione, privacy/GDPR, CCNL/contratti/busta paga/ferie/malattia e ASL/NAS/controlli ufficiali
- ogni scenario usa la stessa catena runtime: governance, registry controllata, policy, advisor routing, playbook e chain probe
- i meta/log espongono verdict, checked cases, casi passati/warning e booleani: missing source fail-closed, advisor routing osservato, playbook osservato, citazione bloccata senza payload e procedura tenant non trattata come legge
- se il live probe produce warning, Nora resta in presidio prudente e non da via libera regolato
- `assistant_right_hemisphere_runtime.ts` porta il live probe in prompt block, meta e log
- `3_groq_and_rag.ts` resta invariato anche in questo step
- verifica reale: `npx eslint app/api/assistant_v7/assistant_restaurant_regulated_chain_live_probe.ts app/api/assistant_v7/assistant_restaurant_regulated_chain_probe.ts app/api/assistant_v7/assistant_right_hemisphere_runtime.ts --max-warnings=0`
- verifica reale: `npm run typecheck`
- Step serio chiuso adesso:
- Nora riceve ora un contratto finale di risposta regolata
- nuovo helper: `assistant_restaurant_regulated_final_response_contract.ts`
- `NORA_RESTAURANT_REGULATED_FINAL_RESPONSE_CONTRACT` trasforma policy, advisor, playbook, chain probe e live probe in una forma finale concreta: apertura disciplinata, mosse obbligatorie, mosse vietate, evidenze, escalation, disciplina domanda e check finale
- modi introdotti: `regulated_presidio_practical`, `tenant_procedure_guarded`, `source_backed_practical`, `stable_practice_only`
- il contratto vieta il via libera regolato senza fonte, blocca citazioni inventate, impone owner operativo/evidenze e conserva voce da ristoratore
- i meta/log espongono modo, reason, required moves, forbidden moves, evidence line, escalation line, final check e audit
- `assistant_right_hemisphere_runtime.ts` porta il contratto finale in prompt block, meta e log
- `3_groq_and_rag.ts` resta invariato anche in questo step
- controlli finali da eseguire utente: `npx eslint app/api/assistant_v7/assistant_restaurant_regulated_final_response_contract.ts app/api/assistant_v7/assistant_right_hemisphere_runtime.ts --max-warnings=0`
- controlli finali da eseguire utente: `npm run typecheck`
- controlli finali da eseguire utente: `npm run lint`
- controlli finali da eseguire utente: `npm run build`
- Step serio chiuso adesso:
- Nora riceve ora una palestra di ragionamento ristorativo prima della risposta finale
- nuovo helper: `assistant_nora_restaurant_apprenticeship.ts`
- `NORA_RESTAURANT_APPRENTICESHIP` seleziona scenari in base al messaggio dell'utente
- scenari coperti: pressione servizio/pass, menu/margine/food cost, staff/planning, fornitore/scorte, cliente difficile/reputazione, evento/preventivo, CCNL/costo lavoro governato, HACCP/prodotto e caos del titolare
- ogni scenario insegna lettura operativa, passi di ragionamento, dati da controllare, prossima mossa, output utile e mosse vietate
- la palestra non e fonte normativa e non inventa dati tenant: serve a far ragionare Nora come AI proprietaria del ristorante
- meta/log espongono selected scenario keys, label, verdict, warning, checked cases e booleani su dati reali prima, ragionamento, prossima mossa, no invenzioni e linguaggio ristorativo
- `assistant_right_hemisphere_runtime.ts` porta il blocco in prompt, meta e log
- `3_groq_and_rag.ts` resta invariato anche in questo step
- controlli finali da eseguire utente: `npx eslint app/api/assistant_v7/assistant_nora_restaurant_apprenticeship.ts app/api/assistant_v7/assistant_nora_truth_provenance_contract.ts app/api/assistant_v7/assistant_right_hemisphere_runtime.ts --max-warnings=0`
- controlli finali da eseguire utente: `npm run typecheck`
- controlli finali da eseguire utente: `npm run lint`
- controlli finali da eseguire utente: `npm run build`
- Step serio chiuso adesso:
- Nora riceve ora una rehearsal deterministic-first della palestra di ragionamento ristorativo
- nuovo helper: `assistant_nora_restaurant_apprenticeship_rehearsal.ts`
- `NORA_RESTAURANT_APPRENTICESHIP_REHEARSAL` prova otto casi reali da titolare: servizio pieno/pass bloccato, taglio menu stasera, buco staff/planning, costo assunzione a qualunque livello, food cost/prezzo piatto, cliente arrabbiato/recensione, evento da 40 persone e frigo/scadenza/allergene senza fonte
- ogni caso confronta scenario selezionato, contratto verita/provenance, data-first/source-governed, mossa umana, blocco numeri inventati, prossima mossa e sicurezza regolata
- `assistant_nora_restaurant_apprenticeship.ts` copre ora anche `labor_cost_governed`, cosi le domande CCNL/costo lavoro non cadono su scenari generici
- `assistant_nora_human_response_moves.ts` non trasforma piu la sola parola menu in calcolo food cost: strategia menu resta ragionamento da titolare, food cost/prezzo/costo/ricetta resta scaffold di calcolo
- `assistant_right_hemisphere_runtime.ts` porta il rehearsal in prompt, meta e log tramite `noraRestaurantApprenticeshipRehearsal*`
- `3_groq_and_rag.ts` resta invariato anche in questo step
- controllo mirato eseguito: `npx eslint app/api/assistant_v7/assistant_nora_restaurant_apprenticeship.ts app/api/assistant_v7/assistant_nora_restaurant_apprenticeship_rehearsal.ts app/api/assistant_v7/assistant_nora_human_response_moves.ts app/api/assistant_v7/assistant_right_hemisphere_runtime.ts --max-warnings=0`
- controlli finali da eseguire utente: `npm run typecheck`
- controlli finali da eseguire utente: `npm run lint`
- controlli finali da eseguire utente: `npm run build`
- Step serio chiuso adesso:
- Nora riceve ora un contratto finale di risposta operativa da titolare
- nuovo helper: `assistant_nora_owner_operating_response_contract.ts`
- `NORA_OWNER_OPERATING_RESPONSE_CONTRACT` traduce scenario ristorativo, verita/provenance, data-first/source-governed e mossa umana in una forma concreta di risposta: apertura, noto/mancante, domanda bloccante, prossima mossa e output utile
- modi coperti: `service_regia`, `owner_menu_strategy`, `staff_planning`, `supplier_restock`, `guest_recovery`, `event_decision`, `governed_labor_cost`, `food_cost_workbench`, `regulated_presidio`, `calm_owner_reorder` e `owner_operating_brief`
- il contratto non inventa fatti, fonti, numeri, disponibilita, procedure o normative: usa solo payload, memoria/procedure/fonti disponibili e mestiere stabile dichiarato come non ufficiale
- meta/log espongono `noraOwnerOperatingResponseContract*`: mode, reason, scenario, opening, known/missing, blocking question, next move, useful output, forbidden moves, audit e summary
- `assistant_right_hemisphere_runtime.ts` porta il contratto in prompt, meta e log dopo `NORA_HUMAN_RESPONSE_MOVES`
- `3_groq_and_rag.ts` resta invariato anche in questo step
- controllo mirato eseguito: `npx eslint app/api/assistant_v7/assistant_nora_owner_operating_response_contract.ts app/api/assistant_v7/assistant_right_hemisphere_runtime.ts --max-warnings=0`
- controlli finali da eseguire utente: `npm run typecheck`
- controlli finali da eseguire utente: `npm run lint`
- controlli finali da eseguire utente: `npm run build`
- Step serio chiuso adesso:
- Nora riceve ora un probe deterministic-first del contratto finale di risposta regolata
- nuovo helper: `assistant_restaurant_regulated_final_response_contract_probe.ts`
- `NORA_RESTAURANT_REGULATED_FINAL_RESPONSE_CONTRACT_PROBE` testa quattro casi: regolato senza fonte, procedura tenant, source-backed regolato con fonte payload e mestiere stabile
- il probe verifica che il modo finale corrisponda a `regulated_presidio_practical`, `tenant_procedure_guarded`, `source_backed_practical` o `stable_practice_only`
- i meta/log espongono verdict, checked cases, passed/warning cases, no greenlight regolato, procedura tenant guarded, source-backed solo payload, stable practice non ufficiale e all modes observed
- se il probe produce warning, Nora resta sul contratto piu prudente e non promette via libera regolati
- `assistant_right_hemisphere_runtime.ts` porta il probe in prompt block, meta e log
- `3_groq_and_rag.ts` resta invariato anche in questo step
- controlli finali da eseguire utente: `npx eslint app/api/assistant_v7/assistant_restaurant_regulated_final_response_contract.ts app/api/assistant_v7/assistant_restaurant_regulated_final_response_contract_probe.ts app/api/assistant_v7/assistant_right_hemisphere_runtime.ts --max-warnings=0`
- controlli finali da eseguire utente: `npm run typecheck`
- controlli finali da eseguire utente: `npm run lint`
- controlli finali da eseguire utente: `npm run build`
- Step serio chiuso adesso:
- Nora riceve ora una rehearsal della risposta finale regolata
- nuovo helper: `assistant_restaurant_regulated_final_response_rehearsal.ts`
- `NORA_RESTAURANT_REGULATED_FINAL_RESPONSE_REHEARSAL` prepara prove di risposta concrete per allergeni/intolleranze, tracciabilita/lotti, freddo/scadenze, privacy/GDPR, CCNL e controlli ufficiali senza fonte citabile
- ogni caso contiene apertura prudente, primo presidio, figura da coinvolgere, evidenze, prossima mossa e frasi vietate
- la rehearsal non e fonte normativa e non autorizza procedure ufficiali: serve a far parlare Nora in modo vivo, utile e fail-closed
- i meta/log espongono verdict, checked cases, passed/warning cases, no greenlight, owner, evidenze, prossima mossa, citazioni bloccate e linguaggio da ristoratore
- `assistant_right_hemisphere_runtime.ts` porta la rehearsal in prompt block, meta e log
- `3_groq_and_rag.ts` resta invariato anche in questo step
- controlli finali da eseguire utente: `npx eslint app/api/assistant_v7/assistant_restaurant_regulated_final_response_rehearsal.ts app/api/assistant_v7/assistant_right_hemisphere_runtime.ts --max-warnings=0`
- controlli finali da eseguire utente: `npm run typecheck`
- controlli finali da eseguire utente: `npm run lint`
- controlli finali da eseguire utente: `npm run build`
- Step serio chiuso adesso:
- Nora riceve ora una mossa conversazionale umana prima della risposta finale
- nuovo helper: `assistant_nora_human_response_moves.ts`
- `NORA_HUMAN_RESPONSE_MOVES` sceglie tra operator brief, presa di posizione, domanda singola, spiegazione pratica, riordino calmo, strategia del titolare, frame regolato prudente e scaffold di calcolo
- le richieste CCNL/costo assunzione/netto/contributi/prova/13a/14a vengono trattate come calcoli da strutturare con input e fonti governate, non come numeri da inventare
- le richieste menu/food cost vengono trattate come calcoli pratici su ricetta, ingredienti, grammature, costi, resa/scarto, porzioni e prezzo
- meta/log espongono move, reason, calculation intent/readiness, opening directive, mosse umane, mosse da evitare, disciplina domanda e audit
- `assistant_right_hemisphere_runtime.ts` porta il blocco in prompt, meta e log
- `3_groq_and_rag.ts` resta invariato anche in questo step
- controlli finali da eseguire utente: `npx eslint app/api/assistant_v7/assistant_nora_human_response_moves.ts app/api/assistant_v7/assistant_right_hemisphere_runtime.ts --max-warnings=0`
- controlli finali da eseguire utente: `npm run typecheck`
- controlli finali da eseguire utente: `npm run lint`
- controlli finali da eseguire utente: `npm run build`
- Step serio chiuso adesso:
- Nora riceve ora una rehearsal della risposta umana, non solo la scelta astratta della mossa
- nuovo helper: `assistant_nora_human_response_rehearsal.ts`
- `NORA_HUMAN_RESPONSE_REHEARSAL` prepara casi concreti: strategia locale, CCNL/costo assunzione multi-livello, menu/food cost, allergene senza fonte, planning staff su dati WePAX e comando operativo
- ogni caso contiene apertura viva, prossima mossa, output utile e frasi vietate
- il caso CCNL/costo lavoro impone scaffold governato e multi-livello: niente netto, contributi, periodo di prova, 13a/14a o importi senza fonte/procedura/payload
- il caso menu/food cost resta operativo: formule e tabella solo con ricetta, ingredienti, grammature, costi, resa/scarto, porzioni e prezzo forniti o tenant
- il caso planning staff impone di leggere prima prenotati, coperti, eventi, orari e turni in WePAX; Nora chiede al ristoratore solo se quel dato manca o e incoerente
- meta/log espongono verdict, checked cases, passed/warning cases e booleani: apertura umana, posizione/domanda singola, linguaggio da ristoratore, calcoli guardati e regulated safe
- `assistant_right_hemisphere_runtime.ts` porta il blocco in prompt, meta e log
- `3_groq_and_rag.ts` resta invariato anche in questo step
- controlli finali da eseguire utente: `npx eslint app/api/assistant_v7/assistant_nora_human_response_moves.ts app/api/assistant_v7/assistant_nora_human_response_rehearsal.ts app/api/assistant_v7/assistant_right_hemisphere_runtime.ts --max-warnings=0`
- controlli finali da eseguire utente: `npm run typecheck`
- controlli finali da eseguire utente: `npm run lint`
- controlli finali da eseguire utente: `npm run build`
- Step serio chiuso adesso:
- Nora riceve ora un contratto data-first/source-governed prima della risposta finale
- nuovo helper: `assistant_nora_data_first_source_contract.ts`
- `NORA_DATA_FIRST_SOURCE_CONTRACT` si accende su staff planning, CCNL/costo lavoro, menu/food cost e temi regolati
- per staff planning Nora deve prima leggere prenotazioni/coperti, orari, eventi, ruoli/turni e memoria operativa WePAX; chiede solo se il dato manca, e stale o incoerente
- per CCNL/costo lavoro Nora richiede fonte/procedura/payload governato: niente importi, netto, contributi, prova, 13a/14a o livello hardcoded senza fonte
- per menu/food cost Nora puo calcolare solo su ricetta, ingredienti, grammature, costi, resa/scarto, porzioni e prezzo presenti nel tenant o nel messaggio
- per temi regolati Nora richiede fonte/procedura citabile o resta su presidio prudente
- meta/log espongono mode, reason, intenti, source labels, governed source available, data to read first, source requirements, allowed outputs, ask only if, forbidden moves e audit
- `assistant_right_hemisphere_runtime.ts` porta il blocco in prompt, meta e log
- `3_groq_and_rag.ts` resta invariato anche in questo step
- controlli finali da eseguire utente: `npx eslint app/api/assistant_v7/assistant_nora_data_first_source_contract.ts app/api/assistant_v7/assistant_nora_human_response_moves.ts app/api/assistant_v7/assistant_nora_human_response_rehearsal.ts app/api/assistant_v7/assistant_right_hemisphere_runtime.ts --max-warnings=0`
- controlli finali da eseguire utente: `npm run typecheck`
- controlli finali da eseguire utente: `npm run lint`
- controlli finali da eseguire utente: `npm run build`
- Step serio chiuso adesso:
- Nora riceve ora un contratto generale verita/provenance prima della risposta finale
- nuovo helper: `assistant_nora_truth_provenance_contract.ts`
- `NORA_TRUTH_PROVENANCE_CONTRACT` resta acceso come principio generale, anche sui casi non ancora modellati
- Nora deve basarsi su dati reali del sistema, dati del ristorante, memoria tenant, procedure tenant o fonti realmente presenti/governate
- se una fonte internet/ufficiale non e nel payload, Nora non deve fingere di averla letta
- se manca la base reale, Nora distingue cosa sa, cosa manca, cosa e ipotesi e dove recuperare il dato/fonte
- Nora non deve chiudersi in un "non lo so" sterile: deve dare presidio vero, percorso di verifica e prossimo passo concreto
- meta/log espongono mode, grounding disponibile, grounding mancante, regole verita, mosse risposta, mosse vietate e audit su no-invenzione, dati reali, noto/mancante, retrieval path e no lazy don't know
- `assistant_right_hemisphere_runtime.ts` porta il blocco in prompt, meta e log
- `3_groq_and_rag.ts` resta invariato anche in questo step
- controlli finali da eseguire utente: `npx eslint app/api/assistant_v7/assistant_nora_truth_provenance_contract.ts app/api/assistant_v7/assistant_nora_data_first_source_contract.ts app/api/assistant_v7/assistant_right_hemisphere_runtime.ts --max-warnings=0`
- controlli finali da eseguire utente: `npm run typecheck`
- controlli finali da eseguire utente: `npm run lint`
- controlli finali da eseguire utente: `npm run build`
- Protocollo operativo aggiornato:
- i controlli finali vengono passati come comandi pronti all'utente
- il push parte solo dopo risposta utente `verde`

## Prompt Unico Di Continuazione
- Tenant test reale: `64291b96-82e5-4c7f-a5d2-4b2a10e06eaf`
- Timezone progetto: `Europe/Rome`
- Regole vive: uno step alla volta, prima verifica reale, patch minima, fail-closed, linguaggio da ristoratore
- In `N.memory.5` il day context puo promuovere solo rischi forti e della stessa giornata: niente storico vecchio spacciato per urgenza presente
- In `N.memory.6` quel rischio promosso non ribalta sempre la risposta: puo restare rinforzo oppure diventare regia del turno secondo criteri deterministici
- In `N.brain.2` Nora deve ragionare sempre con tre tempi operativi: cosa fare adesso, cosa presidiare nel turno, cosa lasciare pronto per dopo
- In `N.brain.3` il futuro utile puo ora agganciare una priorita persistente viva del locale, se emerge da memoria tenant-safe gia caricata
- In `N.memory.7` Nora riceve una memoria DB piu adatta al futuro operativo: piccoli carryover per eventi, staff, riordini e handover
- In `N.brain.4` Nora decide il peso operativo della priorita persistente: chiudere ora, presidiare, handover, programmare o sfondo
- In `N.memory.8` Nora prepara candidati memoria per decisioni persistenti forti, senza salvarli ancora
- In `N.memory.8.check` i candidati memoria sono stati calibrati con confidence e gate piu stretto
- In `N.memory.9` Nora salva davvero solo candidati high/medium con dedupe, tenant-safety e soft-fail
- In `N.memory.10` Nora recupera le decisioni salvate come continuita operativa confermata
- In `N.memory.11` Nora conferma il salvataggio all'utente solo se il sistema ha davvero salvato
- In `N.memory.12` Nora espone un contratto meta/log per testare salvataggio, conferma, dedupe e fail-soft
- In `N.memory.13` Nora conferma solo memorie persistenti davvero rileggibili dopo write/dedupe tenant-safe
- In `N.conversation.1` Nora sceglie una postura conversazionale esplicita prima di parlare: guida, ragionamento condiviso, chiarimento, spiegazione, riordino calmo o strategia locale
- In `N.conversation.2` Nora riceve esempi conversazionali WePAX per trasformare quella postura in risposte vive e credibili
- In `N.restaurant.1` Nora riceve sapere pratico di ristorazione generale oltre la sala, sempre subordinato a dati WePAX, standard tenant e segnali live
- In `N.tenant.1` Nora riceve la gerarchia esplicita per far prevalere live, standard e memoria del locale sul sapere generale
- In `N.restaurant.2` Nora riceve il governo fonti per non confondere mestiere stabile, procedura tenant e normativa
- In `N.restaurant.3` Nora riceve una registry controllata sopra `ai_docs`, standard locale e core interno, con provenance e copertura regolata osservabili
- In `N.restaurant.3.check` Nora espone audit deterministic-first della registry controllata prima della risposta LLM
- In `N.arch.guard.1` la mappatura meta/log dell'emisfero destro viene estratta dal monolite per proteggere i prossimi step
- In `N.restaurant.4` Nora trasforma provenance e audit in policy di risposta: cita solo fonti adeguate, tratta procedure tenant con prudenza e resta fail-closed sui temi regolati senza fonte regolata citabile
- In `N.restaurant.4.check` Nora espone anche audit della policy fonti prima della risposta finale
- In `N.restaurant.5` Nora riconosce topic regolati ristorativi piu ampi e li espone in governance, registry e meta/log
- In `N.restaurant.6` Nora aggancia ai topic regolati un routing operativo: figure da coinvolgere, presidio immediato, evidenze da preparare e divieto di decidere da sola quando manca fonte/procedura
- In `N.restaurant.6.check` quel routing e verificabile con audit deterministic-first su celiaco/glutine, frigo, lotto, CCNL, privacy e NAS/ASL
- In `N.restaurant.7` Nora riceve una forma di risposta regolata piu viva: apertura sul rischio, verifica, figure, evidenze, prossima mossa e niente consulenza normativa inventata
- In `N.restaurant.7.check` il playbook regolato espone audit per confermare che Nora resti utile, fontata quando serve e non burocratica
- In `N.restaurant.8` Nora espone un probe end-to-end per verificare coerenza tra detector, fonti, registry, policy, advisor, playbook e audit prima della risposta finale
- In `N.restaurant.8.live` Nora espone un live probe multi-caso per verificare sul runtime le famiglie regolate principali prima di ampliare le fonti ufficiali
- In `N.restaurant.9` Nora espone un contratto finale di risposta regolata: no greenlight senza fonte, owner/evidenze, procedure tenant non normative, fonti solo da payload e voce da ristoratore
- In `N.restaurant.9.check` Nora espone un probe del contratto finale: modo atteso, no greenlight, procedura tenant non normativa, source-backed solo payload e stable practice non ufficiale
- In `N.restaurant.10` Nora espone una rehearsal di risposta regolata: esempi operativi vivi per presidio, figura, evidenze e prossima mossa sui casi regolati senza fonte
- In `N.human.1` Nora espone una mossa conversazionale umana: prende posizione, fa una sola domanda se serve, evita tono chatbot e struttura calcoli CCNL/food cost senza inventare fonti o numeri
- In `N.human.2` Nora espone una rehearsal della risposta umana: esempi concreti per strategia locale, CCNL/costo lavoro multi-livello, food cost, allergene, planning staff basato su dati WePAX e comando operativo
- In `N.human.rhythm.1` Nora espone una cadenza conversazionale viva: sceglie se rispondere breve e operativa, ragionare e poi scegliere, fare una sola domanda, riordinare sotto pressione, applicare memoria tenant o spiegare con esempio di servizio
- nuovo helper: `assistant_nora_conversation_rhythm.ts`; entra nell'emisfero destro e nei meta/log senza allargare `3_groq_and_rag.ts`
- la memoria tenant viene usata per rendere Nora piu specifica solo quando e presente; se manca, Nora non finge abitudini del locale
- In `N.memory.restaurant.1` Nora espone una memoria di lavoro del ristorante: legge pattern ricorrenti gia presenti nella memoria operativa e li usa per capire meglio come quel locale si sta muovendo
- nuovo helper: `assistant_nora_restaurant_working_memory.ts`; entra nell'emisfero destro e nei meta/log senza allargare `3_groq_and_rag.ts`
- `N.memory.restaurant.1` resta fail-closed sull'invenzione: usa solo evidenze reali, chiede almeno due segnali coerenti per tema, resta morbida e non assoluta, e non trasforma preferenze episodiche in abitudini dichiarate del locale
- In `N.memory.preferences.1` Nora espone preferenze operative del locale gia emerse nelle decisioni salvate: chi deve riprendere il punto, quando ricontrollarlo, come lasciare il passaggio consegne, come tenere vivi staff, riordini ed eventi
- nuovo helper: `assistant_nora_restaurant_operating_preferences.ts`; entra nell'emisfero destro e nei meta/log senza allargare `3_groq_and_rag.ts`
- `N.memory.preferences.1` resta fail-closed: usa solo tracce ripetute in memoria, richiede almeno due segnali coerenti per tema, non inventa gerarchie o procedure e tratta ogni preferenza come segnale morbido del locale
- In `N.memory.decisions.1` Nora espone la continuita delle decisioni del locale: legge come alcuni punti vengono lasciati vivi tra questo turno, il prossimo e la verifica successiva
- nuovo helper: `assistant_nora_restaurant_decision_continuity.ts`; entra nell'emisfero destro e nei meta/log senza allargare `3_groq_and_rag.ts`
- `N.memory.decisions.1` resta fail-closed: usa solo decisioni e memorie gia emerse, richiede almeno due segnali coerenti per tema, non inventa nuovi punti aperti o responsabili e tratta la continuita come segnale morbido
- In `N.human.tone.1` Nora ripulisce le risposte utente piu esposte: capability, fallback pagina e ingressi generici devono suonare come una persona utile nel locale, non come un framework che spiega se stesso
- `N.human.tone.1` vieta nella conversazione utente parole e costruzioni da sviluppo o dashboard parlante quando non servono davvero; la risposta deve sembrare detta da qualcuno che ha capito il problema, non da un motore che descrive il proprio schema
- In `N.human.tone.2` Nora pulisce il primo strato di contatto piu visibile: help senza LLM, smalltalk, capability meta, fallback generico, Director/Cockpit fallback e quick action `/admin`
- `N.human.tone.2` sposta la voce da pannello che si presenta a presenza operativa del locale: meno `posso aiutarti su`, niente `dashboard`, meno meta sul manuale e piu aggancio diretto al punto da chiudere
- file toccati: `assistant_groq_fallback_helpers.ts`, `assistant_meta_capability.ts`, `components/AssistantWidget.tsx`
- In `N.human.tone.3` Nora pulisce anche le superfici di supporto fuori dal cuore LLM: widget fallback su dashboard/cockpit, fallback Cockpit live server-side e testi prenotazioni di conferma, errore e doppione
- `N.human.tone.3` toglie altro linguaggio da pannello e da sistema: meno `analisi cockpit`, meno `registrata nel sistema`, meno frasi dure da backoffice; piu voce corta e locale nei punti che l'utente vede subito
- file toccati: `components/assistant-widget/text-helpers.ts`, `route.ts`, `reservations/formatters.ts`, `reservations/flows.ts`
- In `N.human.stress.1` Nora espone una postura esplicita sotto stress: riconosce pressione vera del servizio, lessico ruvido da locale e attacco personale, ma resta sul punto operativo senza moralizzare
- nuovo helper: `app/api/assistant_v7/assistant_nora_stress_posture.ts`
- `N.human.stress.1` entra nell'emisfero destro e nei meta/log, cosi il comportamento resta leggibile e verificabile fuori dal monolite
- Nora puo ora parlare piu diretta quando il locale e nel casino, puo reggere parolacce e sfoghi come rumore di servizio, ma non copia insulti o volgarita pesanti per fare scena
- `assistant_interlocutor_adaptation.ts` e `assistant_guidance_distress.ts` leggono meglio segnali reali del ristoratore come `siamo in merda`, `non siamo allineati`, `non ti incazzare` e `cliente rompicoglioni`
- In `N.human.voice.local.1` Nora espone una memoria morbida del lessico del singolo locale: riconosce formule ricorrenti gia emerse in memoria e puo usarle solo quando il contesto e interno e coerente
- nuovo helper: `app/api/assistant_v7/assistant_nora_local_voice.ts`
- `N.human.voice.local.1` entra nell'emisfero destro e nei meta/log, cosi la voce locale resta osservabile e non viene improvvisata dal modello
- registri ammessi: allineamento, casino del servizio, cliente difficile e calma sotto pressione; restano vietati caricatura, volgarita gratuita e uso di questo lessico in contesti clienti o delicati
- `assistant_nora_human_response_moves.ts` riceve ora anche questo segnale e puo lasciare sentire una voce piu da locale vero senza perdere pulizia
- In `N.learning.soft.1` Nora espone piccoli hint su cosa tende a funzionare meglio nel locale usando solo segnali gia vivi: working memory, operating preferences e decision continuity
- nuovo helper: `app/api/assistant_v7/assistant_nora_restaurant_learning_hints.ts`
- `N.learning.soft.1` entra nell'emisfero destro e nei meta/log come corsia intermedia prima del vero apprendimento da esito: niente DB nuovo, niente regole rigide, solo letture morbide e tenant-specific
- hint ammessi: proprietario + checkpoint chiari, squadra rimessa in asse presto, riordini lasciati visibili, eventi preparati con anticipo, punti HACCP chiusi in fretta
- rifinitura pratica subito dopo: gli hint locali possono ora pesare anche in `assistant_nora_owner_operating_response_contract.ts` e `assistant_nora_conversation_rhythm.ts`, cosi Nora chiude piu spesso con una mossa davvero piu adatta al locale
- rifinitura pratica successiva: gli hint locali entrano ora anche in `assistant_nora_human_response_moves.ts`, cosi Nora puo partire gia con l'apertura, la domanda e la manovra piu coerenti col modo in cui quel locale tende a reggere meglio il punto
- In `N.human.tone.4` la rifinitura finale grounded perde alcune formule troppo da sistema: `assistant_operational_answer_shaping.ts` usa ora aperture e passaggi piu naturali come `partirei da`, `terrei bene in mano`, `adesso farei cosi` e `poi`, invece di etichette piu rigide da schema
- In `N.human.tone.5` anche `assistant_operational_answer_grounding.ts` perde una parte del lessico piu rigido da controllo: i passaggi successivi usano ora `poi`, `guarda`, `torna su`, `lascia chiaro`, con meno `subito dopo`, `quadro generale` e formulazioni piu da sistema
- rifinitura pratica subito dopo: nello stesso `assistant_operational_answer_grounding.ts` vengono ammorbidite anche le righe-base di reason/next-action, cosi Nora dice piu spesso `tenere d'occhio`, `parti da`, `guarda`, `prendi in mano` invece di appoggiarsi a formule piu fredde come `presidiare` o `criticita piu visibile`
- In `N.human.tone.6` i fallback locali e il messaggio di provider mancante parlano meno da sistema: `assistant_groq_fallback_helpers.ts` e `3_groq_and_rag.ts` evitano `motore avanzato`, `modalita operativa locale`, `anomalia` e formule simili nelle risposte visibili al ristoratore
- In `N.human.tone.7` anche prenotazioni, note post-salvataggio e accessi setup perdono parole piu tecniche: `provider`, `record`, `accessi al sistema` e `anomalia` vengono sostituiti con frasi piu semplici e leggibili per chi lavora nel locale
- In `N.voice.1` la voce locale/browser di Nora usa il profilo `nora_italian_warm_serious`: preferisce voci italiane femminili/neural disponibili e imposta cadenza piu calda, seria e meno squillante
- In `N.voice.2` ogni dispositivo puo scegliere la propria voce Nora dal widget, provarla e salvarla localmente; resta senza costi API e con fallback automatico
- correzione pratica successiva: quando esiste `Google italiano`, Nora smette di proporre le altre voci browser peggiori e resta fissata sulla meno peggio disponibile
- In `N.data.1` Nora espone un contratto data-first/source-governed: prima dati WePAX, poi fonti/procedure governate, poi calcolo o domanda mirata
- In `N.truth.1` Nora espone un contratto generale verita/provenance: risponde su basi reali, non inventa fonti o dati, e quando manca la base indica come recuperarla
- In `N.apprentice.1` Nora espone una palestra di ragionamento ristorativo: scenari concreti da titolare, sala, cucina e gestione per scegliere dati, ragionamento, prossima mossa e output
- In `N.apprentice.2` Nora espone una rehearsal dei casi reali da titolare: scenario selezionato, verita/provenance, data-first, mossa umana, no numeri inventati e sicurezza regolata restano confrontabili nei meta/log
- In `N.owner.1` Nora espone un contratto finale di risposta operativa da titolare: apertura, noto/mancante, domanda bloccante, prossima mossa, output utile e divieti sono osservabili nei meta/log
- In `N.owner.2` Nora espone un probe deterministic-first del contratto owner: 10 casi da titolare controllano mode, scenario, mossa umana, apertura, noto/mancante, domanda bloccante, prossima mossa, no numeri inventati, guardrail regolati, voce da ristoratore e output utile
- `N.owner.2` ha anche corretto la precedenza del contratto owner quando piu scenari competono: staff/menu/evento/fornitore/cliente/caos non vengono schiacciati dalla generica pressione servizio
- In `N.fallback.owner.1` Nora riallinea la meta-capability e il fallback locale sui casi reali del titolare: assunzioni/costo lavoro, food cost/menu, turni/staff, domanda su cosa puo fare il motore avanzato e follow-up corto "oggi" dopo turni
- `N.fallback.owner.1` evita che il fallback docs "contenuto aperto" prevalga su richieste da ristoratore quando il motore avanzato non risponde; resta fail-closed su CCNL/fonti e data-first su food cost
- `3_groq_and_rag.ts` passa solo `previousUserMessage` a `buildContextAwareAdvancedMotorFailureAnswer`, senza aggiungere nuovi segnali pesanti al monolite
- controllo mirato eseguito: `npx eslint app/api/assistant_v7/assistant_meta_capability.ts app/api/assistant_v7/assistant_groq_fallback_helpers.ts app/api/assistant_v7/3_groq_and_rag.ts --max-warnings=0`
- verifica comportamentale eseguita sulle frasi reali: assunzioni -> `capability_labor`, food cost -> `capability_food_cost`, motore avanzato -> `capability_general`, fallback food cost non-docs, "oggi" dopo turni -> planning di oggi
- In `N.fallback.owner.2` Nora non dice piu solo "posso aiutarti" sui costi assunzione: prepara una scheda con ruolo/livello/ore gia presi, dati mancanti, tabella di lavoro e prossima mossa
- `N.fallback.owner.2` toglie dal fallback owner il linguaggio tecnico da sviluppatore e mantiene fail-closed su CCNL, paga base, contributi, 13a/14a, TFR e costo azienda senza fonte/consulente
- verifica comportamentale eseguita: domanda diretta costo assunzione non diventa meta-capability; `ok preparalo/preparala` eredita il contesto; chef de rang 4 livello 40 ore produce scheda con dati presi
- In `N.sources.official.1` entra la base governata lavoro/CCNL: `regulated_sources`, `labor_ccnl_levels`, `labor_extra_surroga_rates`, `labor_cost_parameters`, `labor_cost_reference_cases`
- `N.sources.official.1` importa seed draft/non citabili: fonti madri FIPE/CNEL/INPS/INAIL, prospetti/reference cases tenant, livelli CCNL, aziende minori ed extra/surroga
- Le viste Nora leggono solo materiale `reviewed` + fonte `citable=true`; i reference cases restano casi di confronto/validazione, non fonti normative
- RLS attivata sulle nuove tabelle con policy tenant-safe; la guida `docs/nora-governed-labor-sources.md` indica dove caricare fisicamente i PDF nello storage `regulated-sources`
- Le migrazioni `N.sources.official.1` sono state applicate anche su Supabase remoto con `npx supabase db push --include-all`
- Il costo assunzione futuro dovra essere orientativo e governato: Nora potra indicare una stima di massima solo con fonti/parametri revisionati e ricordare che il consulente conferma il dato preciso
- In `N.labor.cost.1` Nora riceve un workbench costo assunzione dedicato: rileva ruolo/livello/ore/famiglia contrattuale, prepara scheda vera e calcola solo quando fonti e parametri sono governati
- nuovo helper: `app/api/assistant_v7/assistant_nora_labor_cost_workbench.ts`
- `assistant_right_hemisphere_runtime.ts` espone `noraLaborCostWorkbench*` nei meta/log e nel prompt senza ingrandire `3_groq_and_rag.ts`
- `assistant_groq_fallback_helpers.ts` ora promette correttamente stima mensile/annua orientativa solo con paga/lordo e parametri governati, con possibili scostamenti e consulente per dato preciso
- controllo mirato eseguito: `npx eslint app/api/assistant_v7/assistant_nora_labor_cost_workbench.ts app/api/assistant_v7/assistant_right_hemisphere_runtime.ts app/api/assistant_v7/assistant_groq_fallback_helpers.ts --max-warnings=0`
- In `N.sources.review.1` viene preparata la review minima dei PDF FIPE caricati nello storage Supabase:
- `SRC-FIPE-RINNOVO-2024` e `SRC-FIPE-TAB-2024` diventano `reviewed` e `citable=true`
- `SRC-FIPE-ALLEGATI-2024` diventa `reviewed` ma resta `citable=false`
- righe estratte `labor_ccnl_levels`, extra/surroga, prospetti tenant e parametri costo restano non promossi
- nuova migration: `supabase/migrations/202630012043_review_fipe_labor_sources.sql`
- aggiornata guida: `docs/nora-governed-labor-sources.md`
- In `N.labor.levels.review.1` viene preparata la review delle righe `labor_ccnl_levels` della sola tabella generale FIPE:
- controlla che `SRC-FIPE-TAB-2024` sia reviewed/citable con hash/path attesi
- controlla 50 righe attese: 10 livelli per 5 decorrenze economiche
- controlla che base + contingenza + eventuali voci fisse coincida con `monthly_total`
- promuove solo `table_variant = general`; aziende minori, extra/surroga, parametri costo e netto restano non promossi
- nuova migration: `supabase/migrations/202630012044_review_fipe_general_ccnl_levels.sql`
- In `N.labor.params.1` viene estesa `labor_cost_parameters` per sostenere costo azienda e netto lavoratore:
- `calculation_scope`: employer_cost, worker_net, combined
- campi per mensilita lorde, ore standard, contributo lavoratore, metodo fiscale, addizionali, policy detrazioni, assunzioni costo/netto, esclusioni e livello precisione
- `requires_consultant_review` resta vero di default
- nessuna aliquota o parametro numerico viene seminato o promosso
- nuova migration: `supabase/migrations/202630012045_labor_cost_net_parameters_contract.sql`
- nuovo brief per GPT/consulente: `docs/nora-labor-params-gpt-brief.md`
- In `N.labor.negotiation.1` viene aggiunta `labor_interview_bands`, tabella separata per fasce pratiche da colloquio e trattativa candidato:
- campi per lordo tabellare, netto low/mid/high, costo azienda low/mid/high, scostamenti, confidence, metodo, assumptions, frase candidato e limite da non promettere
- vista `v_nora_labor_interview_bands` legge solo righe reviewed con confidence `practice_band`, `governed_estimate` o `consultant_validated`
- il pack GPT fasce colloquio e utile ma va normalizzato prima dell'import: level code lowercase, date WePAX, source key e wording meno "chiedo al consulente"
- nuova migration: `supabase/migrations/202630012046_labor_interview_bands_schema.sql`
- nuovo brief: `docs/nora-labor-interview-bands-gpt-brief.md`
- Il pack GPT normalizzato `WePAX_N_labor_negotiation_1_import_ready_pack.zip` e stato controllato:
- 30 righe, livelli `qa/qb/1/2/3/4/5/6s/6/7`, ore `20/30/40`, `valid_from=2025-06-01`, `valid_to=2026-05-31`, `source_key=SRC-FIPE-TAB-2024`, `review_status=draft`, `confidence=candidate`
- JSON assumptions valido, `band_key` unici e ordinamento low/mid/high valido
- nuova migration seed: `supabase/migrations/202630012047_seed_labor_interview_bands_candidate.sql`
- il caso campione 4 livello 40h usa lordo tabellare `1652.69`, coerente con la riga FIPE general reviewed di giugno 2025
- Verifica Supabase ricevuta dall'utente: `draft/candidate = 30`, e livello 4 a 20/30/40 ore presente con lordo `826.35`, `1239.52`, `1652.69`
- nuova migration promotion: `supabase/migrations/202630012048_review_labor_interview_bands_practice.sql`
- la promotion e fail-closed: richiede 30 righe `draft/candidate` nella finestra `2025-06-01` -> `2026-05-31` e fonte `SRC-FIPE-TAB-2024` reviewed/citable prima di aggiornare a `reviewed/practice_band`
- Verifica Supabase dopo promotion ricevuta dall'utente: `reviewed/practice_band = 30` e la vista `v_nora_labor_interview_bands` espone il livello 4 per 20/30/40 ore
- In `N.labor.negotiation.2` viene aggiunto `assistant_nora_labor_interview_bands.ts`
- Il nuovo helper rileva intento assunzione/colloquio/candidato/netto/costo, estrae livello e ore, legge solo `v_nora_labor_interview_bands`, e produce un blocco prompt con lordo tabellare, netto low/mid/high, costo azienda low/mid/high, frase colloquio e limite da non promettere
- `3_groq_and_rag.ts` chiama solo il helper e passa il contesto al runtime, senza portare dentro la logica di query
- `assistant_right_hemisphere_runtime.ts` espone `noraLaborInterviewBands*` in prompt/meta/log
- controllo mirato eseguito: `npx eslint app/api/assistant_v7/assistant_nora_labor_interview_bands.ts app/api/assistant_v7/assistant_right_hemisphere_runtime.ts app/api/assistant_v7/3_groq_and_rag.ts --max-warnings=0`
- In `N.labor.export.1` viene aggiunta la rotta `app/api/assistant_v7/labor_interview_export/route.ts`
- La rotta esporta una scheda assunzione da colloquio in `format=csv` o `format=docx`
- Input rotta: `restaurantId`, `level`, `hours` opzionale, `format`
- Guardrail rotta: richiede bearer token, verifica utente con Supabase Auth, controlla membership in `restaurant_members`, legge solo `v_nora_labor_interview_bands`, non usa draft e non usa testo libero del modello
- CSV: UTF-8 BOM e separatore `;`, apribile in Excel
- DOCX: scheda leggibile con lordo, netto indicativo, costo azienda indicativo, frase colloquio e limite da non promettere
- `assistant_nora_labor_interview_bands.ts` ora puo indicare che la fascia puo diventare scheda scaricabile quando l'interfaccia espone l'azione
- controllo mirato eseguito: `npx eslint app/api/assistant_v7/labor_interview_export/route.ts app/api/assistant_v7/assistant_nora_labor_interview_bands.ts app/api/assistant_v7/assistant_right_hemisphere_runtime.ts app/api/assistant_v7/3_groq_and_rag.ts --max-warnings=0`
- In `N.labor.export.2` il widget Nora espone due CTA nella bolla risposta: Excel e Word
- Le CTA compaiono solo se i meta runtime dicono `noraLaborInterviewBandsUsed=true`, `noraLaborInterviewBandsSourceState=ready`, livello presente e righe disponibili
- Il client non usa testo libero del modello per generare file: chiama `labor_interview_export` con bearer token Supabase, `restaurantId`, livello e ore dai meta
- File toccati: `components/AssistantWidget.tsx`, `components/assistant-widget/AssistantWidgetChatBody.tsx`, `components/assistant-widget/AssistantMessageBubble.tsx`
- In `N.labor.negotiation.3` il resolver delle fasce colloquio legge direttamente `public.labor_interview_bands` nella lane `labor_interview_negotiation`
- La lane ammette solo righe candidate con filtri stretti: `contract_family=pubblici_esercizi_confcommercio`, `review_status=draft`, `confidence=candidate`, `use_context=interview`, `source_key=SRC-FIPE-TAB-2024`, data valida e ore 20/30/40
- Fix runtime successivo: la lane accetta anche righe gia promosse `reviewed/practice_band` nella stessa tabella, per non perdere ambienti dove la promotion e gia passata; `exportable` resta vero solo per righe reviewed/practice/governed/validated
- Fix follow-up: `qa`, `4`, `40` e `40 ore` possono completare livello/ore se arrivano dopo un turno colloquio coerente
- Fix tono: l'utente non deve vedere parole da sviluppo come fallback, lane, resolver o candidate; Nora chiede solo il dato mancante e parla da ristoratrice
- Fix scheda export: la scheda Word/Excel diventa documento da colloquio, senza UUID ristorante, confidence o campi tecnici; il DOCX usa una tabella leggibile e note operative pulite
- Fix live successivo: la continuita colloquio non trascina piu livello/orario su una nuova domanda generale; li recupera dal messaggio precedente solo quando l'utente fa un follow-up corto o comparativo. Formato importi e wording export/risposta sono stati resi piu italiani e meno rigidi
- Le righe draft/candidate non sono payroll truth e non passano da `labor_cost_parameters`: servono solo per colloquio/trattativa
- `3_groq_and_rag.ts` chiama questa lane prima di meta-capability e fallback, cosi "sono in fase di colloquio" e "ok aiutami con le assunzioni" non cadono nel generico
- La risposta diretta mostra lordo tabellare, netto low/mid/high, costo azienda low/mid/high, scostamento, frase candidato, limite da non promettere e ipotesi mancanti
- Il widget non mostra Excel/Word se la riga e draft/candidate non esportabile

`N.labor.rules.1` avviato:

- creata la struttura governata `labor_contract_rules` + vista `v_nora_labor_contract_rules` per regole CCNL non economiche
- copertura prevista: periodo di prova, ferie, ROL/permessi, TFR, 13a/14a, malattia, preavviso, disciplinare, straordinari, notturno, domeniche/festivi
- nuovo helper runtime `assistant_nora_labor_contract_rules.ts`, agganciato a `3_groq_and_rag.ts` prima dei rami generici
- comportamento: con righe reviewed Nora risponde da fonte; senza righe reviewed non inventa valori e prepara la richiesta minima di fonte/livello per il consulente o la review CCNL
- lo step non semina valori e non promuove righe: prepara il binario fail-closed
- aggiunto `docs/nora-labor-contract-rules-gpt-brief.md` per produrre il pack candidato: righe draft/candidate, fonti, note, nessun SQL e nessun valore inventato
- `N.labor.rules.2` importa il pack enriched in due migration: fix indice naturale e seed 81 righe `draft/candidate`; shortlist review separa 41 righe FIPE piu solide da 40 righe da consulente su durate prova/preavviso
- `N.labor.rules.2.fix` corregge la seed 81 righe prima del push DB definitivo: una riga sugli straordinari stagionali usciva con `valid_from = null`, ma la tabella richiede data valida; ora parte da `2024-06-05` e resta non promossa
- `N.labor.rules.3` promuove solo 40 regole FIPE core a `reviewed/practice_rule`, rende citabili le fonti FIPE web `TITOLO V/VII/VIII`, aggiunge il gate `valid_from <= current_date` nella vista Nora e lascia in draft le durate puntuali prova/preavviso piu la riga allegati non citabile
- `N.labor.rules.3.trial_hint` risolve il gap live sui giorni di prova: se l'utente chiede un livello preciso, Nora mostra la durata Filcams ancora draft come indicazione da confermare, prima delle regole generali FIPE, senza promuoverla ne spacciarla per tabella primaria
- `N.labor.rules.4` aggiunge ferie 26 giorni e ROL 104 ore annue da FIPE Titolo V; `N.labor.level_sheet.1` compone la scheda unica livello+ore e aggiorna anche l'export CSV/DOCX con sezione contrattuale
- polish scheda livello: netto e periodo di prova evidenziati in chat; DOCX con tabella istituti e valori chiave in grassetto/evidenza, CSV con colonne esplicite per stampa Excel
- `N.labor.level_sheet.2` rifinisce l'answer shaping live: meno rumore tecnico, apertura da ristoratore, netto/prova davanti, una sola nota finale, e risposta diretta ai giorni di prova per livello senza affogare il numero nelle regole generali
- nuovo helper: `app/api/assistant_v7/assistant_nora_owner_operating_response_contract_probe.ts`
- controllo mirato eseguito: `npx eslint app/api/assistant_v7/assistant_nora_owner_operating_response_contract.ts app/api/assistant_v7/assistant_nora_owner_operating_response_contract_probe.ts app/api/assistant_v7/assistant_nora_restaurant_apprenticeship.ts app/api/assistant_v7/assistant_right_hemisphere_runtime.ts --max-warnings=0`
- verifica comportamentale eseguita: probe `N.owner.2` sul tenant `64291b96-82e5-4c7f-a5d2-4b2a10e06eaf` con verdict `pass`, 10 casi passati, 0 warning
- `N.owner.staff_strategy.1` chiuso localmente:
- nuovo helper vivo: `app/api/assistant_v7/assistant_staff_strategy_router.ts`
- Nora riconosce in modo deterministico richieste da titolare su turni, orari, squadra, copertura e reparti anche se il modulo aperto e fuorviante
- l'agenda staff planning ora intercetta richieste strategiche come `studiamo una strategia per gli orari di questa settimana per tutti i reparti`, imposta flow `staff_planning` e risponde da copertura reparti, pranzo/cena, carico previsto e dato bloccante
- la priorita operativa tratta staff/orari/reparti come `local_operational` e non lascia che events/docs/analytics/Director rubino il binario quando il messaggio e chiaro
- meta-capability e guida sotto stress aprono ora piu concrete: `puoi aiutarmi?` chiede cosa pesa davvero e `siamo incasinati con la squadra` resta su squadra/copertura invece di guidare al primo click per inserire un dipendente
- la regia conversazionale passa questi casi in `restaurant_strategy`, cosi Nora ragiona da direttrice operativa del locale e non da elenco di funzionalita
- `3_groq_and_rag.ts` non e stato ingrandito; nessuna modifica a home marketing, routing host-aware, login, middleware, admin, POS Bridge o schema fonti lavoro
- `W.staff.planner.1` avviato e chiuso localmente come passo prodotto serio sul planner staff:
- vista settimana: nuova fascia `Copertura settimana`, cliccabile per giorno, con stato coperto/da rifinire/scoperto, pax, staff assegnato, reparti scoperti e assenze
- vista settimana: KPI `Celle vuote` sostituito da `Reparti scoperti`, piu vicino al lavoro reale del ristoratore
- vista settimana: ogni reparto mostra una mini-riga giorno per giorno; le celle diventano `Da coprire` solo quando il reparto del giorno e davvero vuoto, altrimenti restano `Riposo`
- vista giorno: nuova fascia `Reparti del giorno` per aprire subito reparti pronti, da rifinire o scoperti, prima della lista persone
- direzione: prendere da planner tipo Skello solo pulizia e velocita operativa, senza copiare prodotto HR generico e senza aprire paghe/timbrature/compliance
- `W.staff.planner.2` chiuso localmente:
- vista settimana semplice di default: mostra solo la copertura dei giorni, i reparti scoperti/da rifinire, assenze e il bottone per aprire il giorno piu utile; la tabella completa resta dietro `Strumenti`
- vista giorno semplice di default: mostra il piano rapido, il primo reparto da sistemare e tre numeri leggibili; i controlli avanzati restano disponibili ma non occupano il primo sguardo
- direzione prodotto: il ristoratore deve capire in pochi secondi dove mettere mano, poi Nora e il planner guidano il dettaglio
- `W.staff.planner.3` chiuso localmente:
- il Day Planner semplice ora e il foglio orari vero: reparto -> persona -> orario dalle/alle -> metti/togli turno
- aggiunti flag rapidi giornalieri `Ferie`, `Malattia`, `Assente`; quando si segna un'assenza, eventuali turni della persona vengono rimossi dal giorno per evitare doppie letture
- la regola prodotto diventa: prima si compila la giornata reale, poi si aprono strumenti avanzati solo se servono
- `W.staff.planner.4` chiuso localmente:
- stampa settimana riscritta come foglio A4 landscape asciutto: titolo compatto, niente KPI web, niente colori pieni, celle vuote senza testo, dimensioni piu strette
- Day Planner semplice: tolto il box grande di regia; aggiunta distinzione `Orari` / `Fine servizio`
- `Fine servizio` mostra solo chi ha turno/presenza/assenza e permette di segnare `Presente` o `Non venuto` senza trasformare il turno pianificato in presenza automatica
- follow-up presenze: se il giorno ha persone in turno, compare una notifica piccola con CTA `Trascrivi presenze`, cosi il ristoratore non deve ricordarsi dove andare a fine servizio
- follow-up Director/Nora: `app/api/staff/director2030/summary/route.ts` ora aggiunge il promemoria presenze quando mancano persone da trascrivere; Nora include lo stesso principio nelle risposte staff/turni
- Il quadro globale WePAX ora va tenuto vivo: dopo Nora proprietaria AI, priorita a Director 2050, Operations/Service/HACCP, POS Bridge / Multi-POS Foundation, Front of House unification, AI Docs vive, Memory/Forecast e solo dopo estensioni menu/marketing/procurement
- Dopo Nora proprietaria AI e Brain/Director andra costruito `N.sources.official.1`: sistema fonti ufficiali aggiornabili per normativa, CCNL, HACCP, NAS/ASL, privacy e consulenti
- Dopo Nora proprietaria AI e sistemazione del brain operativo, andra tenuto in pipeline anche `POS.bridge.foundation.1`: foundation multi-vendor per collegare Syrve, One Touch e futuri POS al modello unico WePAX, senza rompere `pos_table_state` e i flussi Cockpit gia vivi
- Nora deve continuare a diventare AI proprietaria di WePAX e del singolo ristorante, sempre piu pronta per Director 2050
- Prossimo terminale:
- non ripartire da refactor architetturale
- usare `N.arch.guard.1` come base
- prossimo step consigliato: testare dal tenant reale final response rehearsal, final response contract probe, live probe e risposta finale con allergene/intolleranza, tracciabilita/scadenze, temperature frigo, CCNL, privacy e NAS/ASL senza fonte regolata citabile
- focus naturale: usare il verdict end-to-end prima di ampliare davvero le fonti, tenendo i nuovi segnali fuori da `3_groq_and_rag.ts`

Continuity note Director cron / Supabase 2026-04-23:
- Due job DB cron legacy Director (`director-engine-every-2m`, `director-notifier-every-2m`) hanno saturato `cron.job_run_details` fallendo ogni 2 minuti per assenza schema `net`: `net.http_post(...)` non poteva partire.
- I job sono gia stati rimossi e `cron.job_run_details` svuotata; lasciare attivo solo il cron valido `reset-table-occupancy-6am`.
- Nel repo non esiste una migration viva che schedula quei due job; esiste invece `20260222184042_remote_schema.sql` che droppa `pg_net`. Trattare quindi quei cron come legacy/fuori governance.
- Aggiunta migration guardrail `supabase/migrations/202630012054_unschedule_legacy_director_pg_net_crons.sql`: unschedule idempotente solo dei due job legacy, senza installare `pg_net` e senza toccare dati tenant.
- Aggiunto guardrail app-layer: `POST /api/notify/director` richiede secret Director o membership tenant autenticata; il runner regole passa il secret se presente.
- Fix Telegram gateway: le route Next passano `BOTFATHER_CHAT_ID`/`TELEGRAM_CHAT_ID` alla Edge con header protetto, e la Edge lo usa come chat id solo dopo `x-director-secret` valido; utile quando Vercel ha il chat id ma Supabase Edge non lo ha ancora nei secrets o in `restaurant_ai_config`.
- Per integrazione futura Director usare app/Edge layer con secret (`DIRECTOR_NOTIFIER_SECRET`) e tenant esplicito, oppure decidere formalmente una nuova strategia scheduler. Non ripristinare `net.http_post` nel DB come default.
- Verifica obbligatoria: `cron.job` non deve contenere i due job legacy; `cron.job_run_details` deve restare basso; controllare secret Next/Edge e canali `restaurant_ai_config.notify_channels` prima dei test notifier.

Continuity note Events Agenda 2026-04-29:
- `W.events.agenda.4` chiuso localmente: calendario eventi e nuovo evento sono piu collegati.
- Da vista calendario, il pulsante nuovo evento usa la data selezionata e apre `/admin/events/new?date=YYYY-MM-DD`; la pagina nuovo evento precompila e mostra quella data.
- Le schede agenda ora puntano alla prossima mossa operativa invece di mostrare solo stato tecnico: richiamare cliente, chiudere proposta, preparare menu/servizio.
- La direzione UI Events resta: meno box decorativi, piu leggibilita immediata per ristoratore; scheda, WhatsApp, menu e check-in restano le azioni pratiche.
- Nessuna modifica a DB/API/labor sources; solo UI client Events.
- `W.events.hub.1` chiuso localmente: la pagina `/admin/events` e stata riscritta come porta operativa semplice.
- Nuova gerarchia: prima due scelte chiare (`Ho un cliente nuovo`, `Devo vedere gli eventi`), poi metodo rapido, poi scorciatoie a richieste, calendario, menu, scheda, servizi e agenda.
- Vincolo prodotto: non reintrodurre nella hub troppe card equivalenti; il ristoratore deve capire in pochi secondi se inserire una richiesta o aprire l'agenda.
- `W.events.ops.1` chiuso localmente: Events ora distingue meglio passato e futuro nella UI.
- In Agenda eventi, le corsie diventano operative: da richiamare, da pianificare, da eseguire, passati da chiudere.
- Una richiesta con data passata non deve piu restare in `Da richiamare` come lavoro vivo futuro: va spostata in passato/chiusura.
- In Richieste clienti, le date passate non archiviate entrano in `Passate` con CTA di chiusura, cosi non sporcano il lavoro commerciale ancora utile.
- Correzione hub Events: `/admin/events` mostra ora quattro card colorate e numeriche basate sui dati reali caricati: richiamare, pianificare, eseguire e passati da chiudere.
- Nota prodotto: non confondere sobrio con invisibile. Dove c'e priorita operativa o rischio, il colore deve aiutare subito il ristoratore.
- Correzione visuale hub Events: evitare l'effetto "box anni 90". La home Events deve sembrare una coda di lavoro: priorita vive in alto, azioni principali subito cliccabili, strumenti solo dopo.
- `W.events.menu.1` avviato e chiuso localmente: builder menu piu lineare, meno pannelli di stato, azioni documento piu chiare.
- La stampa/PDF menu deve restare una proposta cliente pulita in A4: logo presente ma non enorme, intestazione piccola, font e spazi adattivi anche con menu lunghi.
- `W.events.menu.2` chiuso localmente: `/admin/events/menus` ora usa una lista laterale di nomi menu e un pannello centrale di dettaglio, riducendo rumore e lettura simultanea di troppe card.
- `W.events.menu.3` chiuso localmente: la pagina menu permette creare, modificare ed eliminare/nascondere basi menu in locale per ristorante; il builder riceve anche nome, note e portate dalla base scelta.
- `W.events.menu.builder.1` chiuso localmente: il builder menu ora separa meglio lavoro e risultato, con campi a sinistra e anteprima cliente chiara a destra; evitare di riportare riepiloghi duplicati o card scure nella zona documento.
- `W.events.menu.share.1` chiuso localmente: il builder menu apre WhatsApp/email cliente con testo operativo precompilato e contatti gia presenti; non usa ancora invio server o allegato automatico.
- Stampa/PDF menu rifinita verso proposta formale cliente: meno box, dati in riga, portate centrate senza pallini e condizioni economiche essenziali.
- Costruzione menu aggiornata: il ristoratore compila categorie fisse e semplici; le categorie vuote non vengono mostrate nella proposta cliente.
- Flusso pagina menu unificato: rimossa la doppia scelta `Apri bozza` / `Usa questo menu`; ora l'azione principale e `Apri e modifica`, mentre `Modifica base` serve solo a cambiare la base salvata.
- Stampa salvata e scheda evento singola allineate alla stessa struttura menu per categorie, cosi builder, stampa e scheda operativa parlano la stessa lingua.

Continuity note Nora Outcome Learning 2026-05-01:
- `N.learning.outcome.1` chiuso localmente come passo serio su intelligenza Nora, memoria operativa e autonomia da direttrice.
- Il learning non crea nuove fonti, tabelle o scritture: legge solo memoria tenant gia caricata nel runtime.
- `assistant_nora_restaurant_learning_hints.ts` ora classifica piccoli segnali di esito operativo: punti chiusi con responsabile/checkpoint, punti riaperti o rimasti in stallo, handover dopo azione verificata.
- Quando questi segnali esistono, il prompt block passa a `N.learning.outcome.1` e mode `outcome_learning_hints`.
- Nuovi temi: `close_with_evidence`, `watch_before_it_slips`, `handover_after_action`.
- Gli hint ora risolvono anche una `outcomeAction`: `close_with_evidence`, `put_under_watch`, `handover_cleanly` o `none`.
- `assistant_right_hemisphere_runtime.ts` passa memoria e day-context al builder learning; `3_groq_and_rag.ts` resta invariato.
- `assistant_nora_human_response_moves.ts` sa usare i nuovi temi per chiudere con evidenza, presidiare prima che il punto scivoli e lasciare consegne pulite.
- `assistant_nora_owner_operating_response_contract.ts` e `assistant_nora_conversation_rhythm.ts` ricevono la riga di regia outcome, cosi la risposta finale puo trasformare l'esito osservato in prossima mossa concreta.
- Nora non deve dichiarare "ho imparato" al ristoratore: sono segnali morbidi, tenant-specific, sempre subordinati al live e senza invenzione di abitudini.
- Prossimo focus naturale: testare su tenant reale casi di punto chiuso, punto riaperto/stallo e passaggio consegne, confrontando meta/log `noraRestaurantLearningHints*` e risposta finale.

Continuity note Nora Staff Locale 2026-05-01:
- `N.staff.local_roster.1` chiuso localmente dopo il test reale conversazionale sui turni staff.
- Problema corretto: Nora teneva il flow staff, ma quando l'utente chiedeva "ok fallo" e poi "usa i nomi del personale" rispondeva con reparti tecnici, ripetizioni e "0 persone", invece di usare o chiedere nomi reali.
- `assistant_staff_planning_task_bridge.ts` ora marca i turni settimanali standard come `weekly_roster` quando legge il personale attivo: i nomi sono candidati del locale, non presenze confermate.
- Per la settimana standard Nora non prepara piu una bozza finta su una fascia generica se non puo distribuirla per giorno; se ha nomi, li porta davanti, se non li ha chiede di agganciare il personale.
- `weeklyRosterPlan` aggiunge una prima traccia settimana per nomi, giorno per giorno, da confermare: non scrive turni e non trasforma candidati in presenze vere.
- Il lead staff puo ora mostrare i primi giorni della traccia (`Lun/Mar/Mer`) con nomi e ruoli, cosi il titolare capisce subito se il piano ha senso.
- `assistant_task_state.ts` pulisce il lead staff: traduce `dining_room/kitchen/hosting` in sala/cucina/accoglienza e mostra personale, nomi e ruoli senza nome invece di una cascata tecnica.
- Nessuna scrittura turni automatica e nessun cambio DB/schema. Lo step migliora ragionamento e risposta Nora dentro il locale.
- Verifiche mirate: ESLint sui due file e `git diff --check`.

Continuity note Nora Human Presence 2026-05-01:
- `N.human.presence.1` chiuso localmente.
- Nora conversation rhythm ora espone `PRESENZA_NORA` e regole di parlato naturale: meno frasi prefabbricate, piu voce da persona presente nel locale.
- Nora puo dire "io farei cosi", "qui non allargherei", "aspetta, prima chiudiamo questo" quando il contesto lo regge.
- Vietati in risposta al ristoratore: tono call-center, `perfetto` automatico, ripetizione del riassunto interno, parole tecniche come `baseline`, `runtime`, `payload`, `source state`.
- Staff lead piu naturale: `Ok, il pezzo e chiaro...` invece di `Restiamo sui turni: ho gia in mano...`.
- Shaping finale ripulisce alcuni residui tecnici/meccanici: `baseline`, `dining_room`, `kitchen`, `hosting`, frasi con `0 gia assegnati`.
- Nessun cambio DB, fonti, permessi, planner write o guardrail. Step solo su ritmo, presenza e output shaping.
- Verifiche mirate: ESLint su rhythm/task_state/answer_shaping e `git diff --check`.

Continuity note Nora Operational Empathy 2026-05-01:
- `N.empathy.operational.1` chiuso localmente come passo serio su intelligenza relazionale Nora.
- Nuovo helper vivo: `app/api/assistant_v7/assistant_nora_operational_empathy.ts`.
- Nora ora sceglie una postura interna tra `steady_companion`, `overload_containment`, `doubt_to_decision`, `friction_repair`, `action_confidence`, `local_belonging`.
- La postura produce apertura empatica operativa, validazione utile, supporto alla decisione, confine di verita e divieti di linguaggio.
- Questo rende Nora piu umana senza farle fingere emozioni, presenza fisica, abitudini del locale o memoria non presente.
- `assistant_right_hemisphere_runtime.ts` porta il blocco nel payload dell'emisfero destro e nei meta/log; `assistant_nora_human_response_moves.ts` e `assistant_nora_conversation_rhythm.ts` lo usano per apertura, mosse, ritmo e guardrail.
- Nessun POS Bridge, nessuna fonte lavoro/schema, nessuna scrittura planner, nessuna UI Events/Admin.

Continuity note Nora Director Response Plan 2026-05-01:
- `N.director.response_plan.1` chiuso localmente come passo corposo su Nora direttrice del locale.
- Nuovi helper vivi:
- `app/api/assistant_v7/assistant_nora_director_response_plan.ts`
- `app/api/assistant_v7/assistant_nora_director_response_plan_probe.ts`
- Nora riceve ora un piano finale di regia con apertura direttiva, decisione, cosa sa, cosa manca, sequenza d'azione in 2-3 passi, checkpoint, uso memoria e confine di verita.
- Il piano sceglie tra `execute_now`, `decide_with_owner`, `contain_and_sequence`, `protect_truth`, `keep_watch`, `handover_cleanly`, `local_strategy`.
- La probe interna controlla coerenza del piano su staff, temi regolati, pressione, strategia locale, watch outcome e handover outcome.
- `assistant_right_hemisphere_runtime.ts` espone piano e probe in prompt/meta/log; il monolite `3_groq_and_rag.ts` resta intatto.
- Nessun DB/schema/fonti, nessun planner write, nessun POS Bridge, nessuna UI Events/Admin.

Continuity note Nora Conversation Continuity Rehearsal 2026-05-05:
- `N.continuity.rehearsal.1` chiuso localmente.
- Nuovo helper vivo: `app/api/assistant_v7/assistant_conversation_continuity_probe.ts`.
- Scopo: provare con casi deterministici il coordinatore di continuita breve dentro il flusso reale di Nora, senza aggiungere nuova logica dentro `3_groq_and_rag.ts`.
- La rehearsal verifica 8 casi: `stampabile` in Settings dopo tema accoglienza, `con fonti` sul tema attivo, messaggio WhatsApp, navigazione esplicita a impostazioni, navigazione esplicita a calendario, versione cliente, correzione premium, conferma senza tema attivo.
- Risultato locale: verdict `pass`, 8 casi passati, 0 warning.
- `3_groq_and_rag.ts` costruisce la probe, mette il prompt block nel payload e porta in meta verdict, casi, warning e stato della decisione di continuita.
- La protezione anagrafica resta attiva su ogni follow-up breve con tema vivo: Nora non deve usare `stampabile`, `con fonti`, `messaggio WhatsApp` o correzioni come dati del locale.
- Le richieste di navigazione esplicita restano fuori dalla continuita: `apri impostazioni` e `vai al calendario` non vengono bloccate dal tema precedente.
- Vincoli: nessuna UI, nessun DB/schema, nessun planner write, nessuna fonte lavoro, nessun POS Bridge.

Continuity note Nora Expert Dialogue 2026-05-05:
- `N.expert.dialogue.1` chiuso localmente.
- Nuovo helper vivo: `app/api/assistant_v7/assistant_nora_expert_dialogue.ts`.
- Nora riceve una lente di risposta da esperta: risposta diretta, consiglio al titolare, formazione pratica, correzione di ipotesi debole o risposta vincolata da fonti/dati.
- Il blocco entra in `assistant_right_hemisphere_runtime.ts` con prompt, meta e log dedicati; `3_groq_and_rag.ts` resta invariato per questo step.
- Scopo prodotto: Nora deve colloquiare meglio, rispondere prima alla domanda, prendere posizione quando serve, insegnare mestiere del ristorante senza manuale e non assecondare scorciatoie rischiose.
- Su temi regolati/fontati la lente diventa `source_bound_expert`: presidio operativo, cosa si sa, cosa manca, niente via libera senza base reale.
- Prova funzionale locale: 4 casi passati, 0 warning su consiglio menu, formazione briefing, ipotesi debole da correggere e allergene/celiaco senza scheda aggiornata.
- Vincoli: nessuna UI, nessun DB/schema, nessuna fonte lavoro, nessun planner write, nessun POS Bridge.

Continuity note Nora Answer Quality Contract 2026-05-05:
- `N.answer.quality.1` chiuso localmente.
- Nuovo helper vivo: `app/api/assistant_v7/assistant_nora_answer_quality_contract.ts`.
- Scopo: far uscire la risposta finale piu pulita e professionale per il ristoratore: prima la risposta, poi criterio, prossima mossa o domanda singola.
- Modalita vive: `answer_first`, `owner_counsel`, `practical_training`, `regulated_presidio`, `single_missing_data`.
- Il blocco entra in `assistant_right_hemisphere_runtime.ts` come `NORA_ANSWER_QUALITY_CONTRACT` e nei meta/log come `noraAnswerQualityContract*`.
- Regole forti: niente muri di testo, a capo quando cambia blocco, linguaggio da ristoratore, una sola domanda se manca il dato, nessuna parola interna visibile.
- Termini interni vietati nella risposta finale: `builder`, `debug`, `runtime`, `fallback`, `intent`, `router`, `flow`, `task state`, `LLM`, `RAG`, `payload`, `baseline`, `source state`, `lane`.
- Vincoli: nessuna UI, nessun DB/schema, nessuna fonte lavoro, nessun planner write, nessun POS Bridge, nessun cambio a `3_groq_and_rag.ts`.
- Nota: controlli lasciati all'utente, come da nuova regola operativa.

Continuity note Nora Answer Quality Rehearsal 2026-05-05:
- `N.answer.quality.rehearsal.1` chiuso localmente.
- Nuovo helper vivo: `app/api/assistant_v7/assistant_nora_answer_quality_rehearsal.ts`.
- Scopo: provare il contratto di qualita finale su 5 forme di dialogo prima della risposta visibile: decisione titolare, formazione staff, presidio regolato, dato mancante e risposta operativa diretta.
- La rehearsal controlla risposta davanti, forma leggibile, una sola domanda, blocco parole interne e confine di verita.
- `assistant_right_hemisphere_runtime.ts` espone il blocco nel prompt e nei meta/log come `noraAnswerQualityRehearsal*`.
- Nessuna UI, DB/schema, fonti lavoro, planner write, POS Bridge, Supabase hardening o modifica a `3_groq_and_rag.ts`.
- Controlli lasciati all'utente.

Continuity note Nora Visible Language Guard 2026-05-05:
- `N.visible.language.guard.1` chiuso localmente.
- Nuovo helper vivo: `app/api/assistant_v7/assistant_nora_visible_language_guard.ts`.
- Scopo: pulire in modo deterministico la lingua visibile di Nora quando nella risposta finale compaiono parole interne o troppo tecniche.
- `assistant_operational_answer_shaping.ts` usa il guardiano dentro `sanitizeNonDocsTechnicalWording` e `sanitizeFinalOperationalWording`, quindi copre sia risposte locali sia risposte rifinite dal modello.
- Il guardiano sostituisce termini come `runtime`, `fallback`, `intent`, `router`, `flow`, `task state`, `LLM`, `RAG`, `payload`, `baseline`, `source state`, `lane`, `dining_room`, `kitchen`, `hosting`, `roster` e `blocco unico`.
- Nessuna UI, DB/schema, fonti lavoro, planner write, POS Bridge, Supabase hardening o modifica a `3_groq_and_rag.ts`.
- Controlli lasciati all'utente.

Continuity note Nora Reasoning Compass 2026-05-05:
- `N.reasoning.compass.1` chiuso localmente.
- Nuovo helper vivo: `app/api/assistant_v7/assistant_nora_reasoning_compass.ts`.
- Scopo: far scegliere a Nora una linea di ragionamento finale piu da direttrice del locale: posizione, criterio, rischio da evitare e chiusura operativa.
- Modalita vive: `choose_line`, `explain_criterion`, `train_staff`, `protect_truth`, `recover_order`.
- `assistant_right_hemisphere_runtime.ts` espone il blocco nel prompt e nei meta/log come `noraReasoningCompass*`.
- La bussola usa solo segnali gia calcolati: expert dialogue, director response plan, answer quality contract e source response policy.
- Nessuna UI, DB/schema, fonti lavoro, planner write, POS Bridge, Supabase hardening o modifica a `3_groq_and_rag.ts`.
- Controlli lasciati all'utente.

Continuity note Nora Reasoning Compass Rehearsal 2026-05-05:
- `N.reasoning.compass.rehearsal.1` chiuso localmente.
- Nuovo helper vivo: `app/api/assistant_v7/assistant_nora_reasoning_compass_rehearsal.ts`.
- Scopo: provare la bussola di ragionamento su 5 casi da ristoratore: scelta linea, criterio pratico, formazione staff, tema regolato e caos operativo.
- La rehearsal controlla che ogni caso abbia posizione, criterio, rischio e chiusura operativa; per i temi regolati controlla anche il confine di verita.
- `assistant_right_hemisphere_runtime.ts` espone `NORA_REASONING_COMPASS_REHEARSAL` nel prompt e nei meta/log come `noraReasoningCompassRehearsal*`.
- Non aggiunge dati, fonti, memoria, azioni o scritture: rende piu osservabile la qualita della risposta finale.
- Nessuna UI, DB/schema, fonti lavoro, planner write, POS Bridge, Supabase hardening o modifica a `3_groq_and_rag.ts`.
- Controlli lasciati all'utente.

Continuity note Nora Web Sources Contract 2026-05-05:
- `N.restaurant.web_sources.1` chiuso localmente.
- Nora puo usare fonti web quando servono aggiornamento, confronto o documentazione esterna, ma il web resta sotto la gerarchia WePAX: dati del sistema, dati tenant, procedure del locale e fonti governate vengono prima.
- `assistant_restaurant_source_response_policy.ts` aggiunge `mayUseWebSources`, `webSourceContract` e audit `webSourcesStayExternal`.
- Il contratto vieta di trasformare una fonte web in procedura del locale o in via libera su temi regolati.
- Su HACCP, allergeni, privacy, CCNL e controlli ufficiali Nora deve restare prudente se non ha fonte ufficiale o governata sufficiente.
- `assistant_right_hemisphere_runtime.ts` porta i nuovi campi nei meta/log; `3_groq_and_rag.ts` resta invariato.
- Nessuna UI, DB/schema, fonti lavoro, planner write, POS Bridge, Supabase hardening o nuova ingestion.
- Controlli lasciati all'utente.

Continuity note Nora Web Sources Rehearsal 2026-05-05:
- `N.restaurant.web_sources.rehearsal.1` chiuso localmente.
- Nuovo helper vivo: `app/api/assistant_v7/assistant_restaurant_web_source_rehearsal.ts`.
- Scopo: provare il contratto web su 4 casi: aggiornamento esterno, procedura tenant contro web, tema regolato solo web e richiesta fonti.
- La rehearsal verifica che Nora tenga il web esterno, metta prima WePAX/tenant, protegga i temi regolati e citi solo fonti presenti.
- `assistant_right_hemisphere_runtime.ts` espone `NORA_RESTAURANT_WEB_SOURCE_REHEARSAL` nel prompt e nei meta/log come `restaurantWebSourceRehearsal*`.
- Non naviga, non scarica, non salva e non aggiunge fonti: rende osservabile la postura di Nora verso il web.
- Nessuna UI, DB/schema, fonti lavoro, planner write, POS Bridge, Supabase hardening o modifica a `3_groq_and_rag.ts`.
- Controlli lasciati all'utente.
- Follow-up fix: i fixture TypeScript della source policy sono stati allineati ai nuovi campi web.
- Follow-up risposta: allergeni, HACCP, CCNL e privacy sono ora temi validi per la continuita breve; `ricerca fonti` dopo una domanda sugli allergeni resta su allergeni.
- Aggiunto caso probe `regulated_sources_followup_keeps_topic`.
- Il fallback locale ora risponde a `ricerca fonti` su temi regolati con una traccia prudente di fonti ufficiali/procedura tenant/verifica, invece di chiedere di nuovo la direzione.

Continuity note Nora Web Source Answer Framing 2026-05-05:
- `N.web_source.answer_framing.1` chiuso localmente.
- Nuovo helper vivo: `app/api/assistant_v7/assistant_nora_web_source_answer_framing.ts`.
- Scopo: rendere piu naturale e utile la risposta quando Nora usa o prepara fonti esterne: risposta prima, fonti dopo, separazione chiara tra riferimento esterno, dato/procedura del locale e punto da confermare.
- `assistant_nora_prompt.ts` importa il helper e inserisce `NORA_WEB_SOURCE_ANSWER_FRAMING` nel prompt di sistema e nel prompt utente.
- Regola importante: `ricerca fonti` dopo un tema chiaro resta su quel tema e non deve riaprire la domanda generica su procedura, consiglio, messaggio o piano.
- Su allergeni, HACCP, privacy, lavoro, CCNL e controlli ufficiali Nora deve dare presidio operativo, fonte esterna se presente e conferma del referente, senza via libera definitivo solo dal web.
- Il blocco non cerca, non scarica, non salva e non promuove fonti; non cambia `3_groq_and_rag.ts`, UI, DB/schema, fonti lavoro, planner write, POS Bridge o Supabase hardening.
- Controlli lasciati all'utente.

Continuity note Nora Research Dialogue 2026-05-05:
- `N.research.dialogue.1` chiuso localmente come step serio, non micro-patch.
- Nuovi helper vivi:
- `app/api/assistant_v7/assistant_nora_research_dialogue.ts`
- `app/api/assistant_v7/assistant_nora_research_dialogue_rehearsal.ts`
- Scopo: quando l'utente chiede ricerca, web, fonti, confronto esterno o idee moderne, Nora deve comportarsi come direttrice preparata: sintesi utile, applicazione al locale, fonti/verifica separate, rischio chiaro e prossima azione.
- Modalita vive: `source_research`, `external_benchmark`, `regulated_source_presidio`, `local_application`, con `off` quando non serve.
- La rehearsal prova 4 casi: accoglienza moderna con web, allergeni/fonti, HACCP/fonti ufficiali, servizio tavoli da migliorare.
- `assistant_right_hemisphere_runtime.ts` inserisce i blocchi nel prompt e porta meta/log `noraResearchDialogue*` e `noraResearchDialogueRehearsal*`.
- Regola forte: mai piu loop generico su un tema chiaro; `ricerca fonti` deve produrre sintesi/traccia fonti o presidio regolato, non una nuova domanda astratta.
- Nessun cambio a `3_groq_and_rag.ts`, UI, DB/schema, fonti lavoro, planner write, POS Bridge, scraping, salvataggio o promozione fonti.
- Controlli lasciati all'utente.

Continuity note Nora Web Evidence State 2026-05-05:
- `N.web.evidence_state.1` chiuso localmente.
- Nuovo helper vivo: `app/api/assistant_v7/assistant_nora_web_evidence_state.ts`.
- Scopo: portare dentro la regia finale lo stato reale del web gia calcolato: fonti pronte, fonti necessarie ma non disponibili, web non necessario.
- `3_groq_and_rag.ts` passa solo il `noraWebContext` gia esistente a `buildRightHemispherePromptPayload`; resta orchestratore e non contiene la nuova logica.
- `assistant_right_hemisphere_runtime.ts` inserisce `NORA_WEB_EVIDENCE_STATE` nel prompt e meta/log `noraWebEvidenceState*`.
- Se `sources_ready`, Nora puo usare titoli e domini presenti come riferimento esterno; se `needed_unavailable`, Nora non deve dire di aver trovato fonti e deve preparare traccia di controllo/verifica.
- Su rischio alto resta prudente e rimanda a procedura del locale o referente competente.
- Nessuna UI, DB/schema, fonti lavoro, planner write, POS Bridge, scraping, salvataggio, promozione fonti o cambio provider.
- Controlli lasciati all'utente.

Continuity note Nora Collaborative Voice 2026-05-05:
- `N.collaborative.voice.1` chiuso localmente come step serio sulla presenza conversazionale di Nora.
- Nuovi helper vivi:
- `app/api/assistant_v7/assistant_nora_collaborative_voice.ts`
- `app/api/assistant_v7/assistant_nora_collaborative_voice_rehearsal.ts`
- Scopo: fare in modo che Nora comunichi come interlocutrice operativa del ristorante, non come risposta modulare. Deve continuare il filo, ragionare col titolare, correggere rotta quando l'utente non e convinto, abbassare il caos quando il servizio stringe e tenere le fonti sotto controllo.
- Modalita vive: `continue_live_thread`, `co_director_decision`, `repair_and_reframe`, `steady_pressure_support`, `source_aware_counsel`, `regulated_prudent_dialogue`.
- `assistant_right_hemisphere_runtime.ts` inserisce i blocchi nel prompt e porta meta/log `noraCollaborativeVoice*` e `noraCollaborativeVoiceRehearsal*`.
- La rehearsal prova 5 casi: seguito breve, correzione del titolare, pressione operativa, richiesta web/fonti e tema allergeni/fonti.
- Il blocco non aggiunge fatti, fonti, memoria, procedure, azioni o permessi: governa solo voce, continuita, postura e chiusura operativa.
- Nessun cambio a `3_groq_and_rag.ts`, UI, DB/schema, fonti lavoro, planner write, POS Bridge, Supabase hardening, scraping, salvataggio o promozione fonti.
- Controlli lasciati all'utente.

Continuity note Nora Source Hierarchy 2026-05-05:
- `N.web.source_hierarchy.1` chiuso localmente.
- La bozza "Nora Web" viene assorbita come fondazione stabile: WePAX decide, Nora capisce, il web integra solo quando serve e solo con fonti dichiarate.
- Nuovi helper vivi:
- `app/api/assistant_v7/assistant_nora_source_hierarchy.ts`
- `app/api/assistant_v7/assistant_nora_source_hierarchy_rehearsal.ts`
- Scopo: dare a Nora una gerarchia fonti unica e leggibile tra dati WePAX, memoria operativa, docs/procedure tenant, fonti governate/revisionate, fonti web dichiarate e mestiere generale non citabile.
- `assistant_right_hemisphere_runtime.ts` inserisce i blocchi nel prompt e porta meta/log `noraSourceHierarchy*` e `noraSourceHierarchyRehearsal*`.
- La rehearsal prova 5 casi: WePAX prima del web, procedura tenant separata da normativa, tema regolato senza fonte, web come supporto esterno e mestiere generale non citabile.
- Questo step non apre ricerca web libera, endpoint dedicati, storico fonti o UI; prepara il contratto prima del gateway.
- Nessun cambio a `3_groq_and_rag.ts`, UI, DB/schema, fonti lavoro, planner write, POS Bridge, Supabase hardening, scraping, salvataggio o promozione fonti.
- Controlli lasciati all'utente.

Continuity note Nora Source Disclosure 2026-05-05:
- `N.web.source_disclosure.1` chiuso localmente.
- Nuovi helper vivi:
- `app/api/assistant_v7/assistant_nora_source_disclosure.ts`
- `app/api/assistant_v7/assistant_nora_source_disclosure_rehearsal.ts`
- Scopo: far decidere a Nora quando mostrare `Da dove arriva`, cosa elencare e quando usare `Da verificare` senza inventare fonti.
- `assistant_right_hemisphere_runtime.ts` inserisce i blocchi nel prompt e porta meta/log `noraSourceDisclosure*` e `noraSourceDisclosureRehearsal*`.
- Modi vivi: `silent`, `wepax_origin`, `tenant_origin`, `source_list`, `external_web`, `verification_needed`, `regulated_prudence`.
- La sezione origine si mostra solo quando serve, resta corta e separa Sistema WePAX, memoria del locale, procedura interna, fonte governata e fonte esterna.
- Se il web serviva ma non ci sono fonti, Nora non deve fingere: usa `Da verificare` con fonte ufficiale/documento interno/referente.
- Su temi sensibili Nora resta prudente e non trasforma una fonte esterna in regola del locale.
- Nessun cambio a `3_groq_and_rag.ts`, UI, DB/schema, fonti lavoro, planner write, POS Bridge, Supabase hardening, scraping, salvataggio o promozione fonti.
- Controlli lasciati all'utente.

Continuity note Nora Web Search Cache 2026-05-05:
- `N.web.cache.1` chiuso localmente.
- Nuovo helper vivo:
- `app/api/assistant_v7/assistant_nora_web_search_cache.ts`
- Scopo: evitare che domande pubbliche ripetute da ristoranti diversi consumino ogni volta Brave o provider web.
- `assistant_nora_web_context.ts` legge la cache prima del provider e salva in cache solo fonti pubbliche sicure dopo una ricerca riuscita.
- La cache e globale solo quando la domanda non sembra contenere dati tenant o privati; altrimenti resta spenta.
- La cache non salva risposte finali Nora, non salva decisioni del ristorante e non trasforma fonti esterne in procedure interne.
- `3_groq_and_rag.ts` espone lo stato nei meta/log: `hit`, `saved`, `miss`, `skipped`, `off`, piu scope, key, TTL e reason.
- La memoria e per ora in-process: utile subito per risparmiare nella stessa istanza, e base per il futuro step DB `nora_web_search_cache`.
- Nessuna UI, DB/schema, fonti lavoro, planner write, POS Bridge, Supabase hardening, provider nuovi, salvataggio persistente o promozione fonti.
- Controlli lasciati all'utente.

Continuity note Nora Persistent Web Search Cache 2026-05-06:
- `N.web.cache.db.1` chiuso localmente.
- Nuova migration viva:
- `supabase/migrations/20260506121000_nora_web_search_cache.sql`
- File aggiornati:
- `app/api/assistant_v7/assistant_nora_web_search_cache.ts`
- `app/api/assistant_v7/assistant_nora_web_context.ts`
- `app/api/assistant_v7/3_groq_and_rag.ts`
- Scopo: portare la cache web pubblica da memoria processo a base persistente Supabase, senza cambiare il modo in cui Nora decide o parla.
- `assistant_nora_web_context.ts` ora prova cache DB, poi cache in-process, poi provider.
- Se DB/table/config non sono disponibili, la risposta non si rompe: la cache persistente si spegne e resta la cache in memoria o il provider.
- La tabella e globale pubblica ma non tenant: accetta solo ricerche gia ammesse dal gate fail-closed, quindi niente dati cliente, prenotazioni, tavoli, rubrica, eventi specifici o procedure del locale.
- Nora non salva risposte finali, non salva decisioni tenant e non promuove fonti esterne a regole interne.
- RLS attiva senza policy client aperte; lettura/scrittura solo runtime service role.
- Nessuna UI, provider nuovo, endpoint pubblico, fonte governata, planner write, POS Bridge, Supabase hardening o promozione fonti.
- Controlli lasciati all'utente.

Continuity note Nora Web Knowledge Candidates 2026-05-06:
- `N.web.knowledge_candidate.1` chiuso localmente.
- Nuovo helper vivo:
- `app/api/assistant_v7/assistant_nora_web_knowledge_candidate.ts`
- Nuova migration viva:
- `supabase/migrations/20260506123000_nora_web_knowledge_candidates.sql`
- Scopo: quando Nora ha fonti web pubbliche vere e sicure, puo salvare un pacco fonte candidato da revisionare invece di rifare sempre la stessa ricerca.
- `assistant_nora_web_context.ts` chiama il candidato dopo cache/provider, senza cambiare la risposta visibile.
- `3_groq_and_rag.ts` espone solo meta/log `noraWebKnowledgeCandidate*`.
- La tabella `nora_web_knowledge_candidates` e globale pubblica, RLS chiusa lato client, e conserva solo materiale esterno revisionabile.
- Un candidato non e una regola del locale, non e una fonte governata, non e una citazione approvata e non e una risposta finale.
- Se il salvataggio candidato fallisce, Nora non si blocca.
- Nessuna UI, endpoint pubblico, provider nuovo, fonte governata, planner write, POS Bridge, Supabase hardening o promozione fonti.
- Controlli lasciati all'utente.

Continuity note Nora Web Provider Quota 2026-05-06:
- `N.web.provider_quota.1` chiuso localmente.
- Nuovo helper vivo:
- `app/api/assistant_v7/assistant_nora_web_provider_quota.ts`
- Nuova migration viva:
- `supabase/migrations/20260506124500_nora_web_provider_usage.sql`
- Scopo: aggiungere un governatore mensile ai provider web, cosi Brave/Tavily/Gemini/Serper non vengono consumati senza soglia.
- `assistant_nora_web_provider_router.ts` controlla quota prima di ogni provider e, se un provider e pieno, prova il successivo ordine configurato.
- `assistant_nora_web_context.ts` passa il client admin gia disponibile al router; `3_groq_and_rag.ts` resta orchestratore.
- Env opzionali: `NORA_WEB_PROVIDER_QUOTA_ENABLED`, `NORA_WEB_MONTHLY_GLOBAL_LIMIT`, `NORA_WEB_BRAVE_MONTHLY_LIMIT`, `NORA_WEB_TAVILY_MONTHLY_LIMIT`, `NORA_WEB_GEMINI_MONTHLY_LIMIT`, `NORA_WEB_SERPER_MONTHLY_LIMIT`.
- La tabella `nora_web_provider_usage` non salva query grezze o dati tenant: usa solo hash query, provider, mese, dominio, corsia, rischio, esito e latenza.
- Se DB o tabella mancano, il guardrail resta in memoria processo e non blocca Nora.
- Nessuna UI, endpoint pubblico, provider nuovo, fonte governata, planner write, POS Bridge, Supabase hardening o promozione fonti.
- Controlli lasciati all'utente.

Continuity note Nora Web Provider Fallbacks 2026-05-06:
- `N.web.providers.1` chiuso localmente.
- File aggiornati:
- `app/api/assistant_v7/assistant_nora_web_providers.ts`
- `app/api/assistant_v7/assistant_nora_web_provider_router.ts`
- Scopo: trasformare Tavily, Serper e Gemini da predisposizione a provider reali, mantenendo Brave come primario.
- `assistant_nora_web_providers.ts` ora implementa:
- `runTavilyWebSearch`
- `runSerperWebSearch`
- `runGeminiGroundingSearch`
- Il router prova i provider nell'ordine `NORA_WEB_PROVIDER_ORDER` e rispetta enabled flag, chiavi mancanti, quota e assenza fonti.
- Env chiavi: `BRAVE_SEARCH_API_KEY`, `TAVILY_API_KEY`, `SERPER_API_KEY`, `GEMINI_API_KEY`/`GOOGLE_API_KEY`.
- Env consigliato: `NORA_WEB_PROVIDER_ORDER=brave,tavily,serper,gemini`.
- Gemini grounding e opzionale: usa Google Search grounding e restituisce solo fonti, senza trasformare la sintesi modello in regola WePAX.
- Nessuna UI, endpoint pubblico, fonte governata, planner write, POS Bridge, Supabase hardening o promozione fonti.
- Controlli lasciati all'utente.

Continuity note Nora Checklist Follow-up Settings Guard 2026-05-06:
- `N.continuity.settings_followup.1` chiuso localmente, poi allargato a `N.continuity.cross_context_followup.1`.
- File aggiornati:
- `app/api/assistant_v7/3_groq_and_rag.ts`
- `app/api/assistant_v7/assistant_conversation_continuity_probe.ts`
- Scopo: impedire che un seguito breve come `si fai checklist`, dopo una risposta su un tema operativo vivo, venga letto dalla pagina aperta come richiesta diversa.
- `3_groq_and_rag.ts` ora spegne le uscite locali di agenda/task-state quando la continuita conversazionale protetta e una trasformazione del tema vivo: checklist/formato, fonti, correzione, versione staff/cliente o WhatsApp.
- La richiesta passa al modello con il tema attivo, cosi Nora puo generare la risposta operativa invece di chiedere dati della pagina o riaprire categorie.
- Le conferme pure restano piu prudenti per non rompere i veri flussi guidati.
- La rehearsal aggiunge i casi `settings_checklist_followup_keeps_topic` e `cross_page_checklist_followup_keeps_topic`.
- Nessuna UI, provider, DB/schema, fonte governata, planner write, POS Bridge, Supabase hardening o promozione fonti.
- Controlli lasciati all'utente.

Continuity note Nora Direct User Commands 2026-05-06:
- `N.direct.command.1` chiuso localmente, poi esteso a `N.direct.command.rubrica.1`.
- Nuovo helper vivo:
- `app/api/assistant_v7/assistant_nora_direct_user_command.ts`
- `app/api/assistant_v7/assistant_nora_contact_lookup.ts`
- `3_groq_and_rag.ts` chiama il guard prima di agenda/task-state locali.
- Scopo: quando il ristoratore formula un comando diretto, Nora deve eseguirlo o chiedere il solo dato mancante, non trasformarlo in configurazione, guida, procedura o menu di formati.
- Primo comando coperto: WhatsApp esplicito, ad esempio `mi apri un messaggio whatsapp per William`.
- Con numero presente, Nora restituisce azione `open_whatsapp`; senza numero chiede solo il numero/contatto.
- Il seguito `prendilo dalla rubrica` resta agganciato al comando WhatsApp precedente: Nora cerca il nome in `customers` del ristorante corrente.
- Se trova un contatto unico con telefono apre WhatsApp; se trova omonimi chiede quale; se non trova telefono chiede solo il numero.
- Se l'utente corregge una lettura sbagliata con frasi tipo `non sto configurando`, Nora recupera il comando WhatsApp precedente e ripara il discorso.
- Nessuna UI, invio automatico, provider web, DB/schema, fonte governata, planner write, POS Bridge o Supabase hardening.
- Controlli lasciati all'utente.

Continuity note Nora Intention Memory 2026-05-06:
- `N.intention.memory.1` chiuso localmente.
- Nuovo helper vivo:
- `app/api/assistant_v7/assistant_nora_intention_memory.ts`
- File aggiornati:
- `app/api/assistant_v7/assistant_nora_direct_user_command.ts`
- `app/api/assistant_v7/3_groq_and_rag.ts`
- Scopo: Nora tiene una memoria corta dell'obiettivo vivo del proprietario, non solo dell'ultimo testo.
- Primo obiettivo supportato: `aprire WhatsApp per X`, con destinatario, slot mancante `phone`, prossima mossa e messaggio sorgente.
- Se il seguito e `prendilo dalla rubrica`, `cercalo nei contatti` o arriva direttamente un numero, Nora prosegue quell'obiettivo invece di cadere in setup, menu o chiarimento astratto.
- Il blocco `NORA_INTENTION_MEMORY_V1` entra nel prompt runtime per proteggere anche il percorso modellato.
- La memoria e in-process, tenant/session scoped, TTL breve e si svuota quando l'azione e completata.
- Nessuna UI, DB/schema, invio automatico, provider web, fonte governata, planner write, POS Bridge o Supabase hardening.
- Controlli lasciati all'utente.

Continuity note Nora Intention Core 2026-05-06:
- `N.intent.core.1` chiuso localmente.
- Nuovo helper vivo:
- `app/api/assistant_v7/assistant_nora_intention_core.ts`
- File aggiornati:
- `app/api/assistant_v7/assistant_nora_intention_memory.ts`
- `app/api/assistant_v7/3_groq_and_rag.ts`
- Scopo: Nora classifica prima l'intenzione viva, poi usa pagina, task-state, fonti e modello.
- Intenzioni iniziali: consiglio operativo, tema regolato, food cost, ricerca fonti, azione di sistema, riparazione.
- Domini iniziali: hospitality/servizio, operations, food cost/menu, lavoro/CCNL, HACCP/allergeni/sicurezza alimentare, privacy/GDPR, adempimenti pubblici esercizi, clienti/rubrica, prenotazioni, staff, sistema WePAX.
- Se l'intenzione e chiara, il core protegge dalle uscite locali non pertinenti e lascia passare al modello quando serve ragionamento.
- Il prompt runtime riceve `NORA_INTENTION_CORE_V1`; la memoria intenzionale corta puo conservare obiettivi anche fuori dai comandi WhatsApp.
- Food cost e normative restano fail-closed: Nora puo strutturare, guidare, chiedere dati mancanti e usare fonti, ma non inventa numeri o certezze.
- Nessuna UI, DB/schema, provider nuovo, invio automatico, fonte governata, planner write, POS Bridge o Supabase hardening.
- Controlli lasciati all'utente.

Continuity note Nora Intention Reply Posture 2026-05-06:
- `N.intent.reply.1` chiuso localmente.
- Nuovo helper vivo:
- `app/api/assistant_v7/assistant_nora_intention_reply.ts`
- File aggiornato:
- `app/api/assistant_v7/3_groq_and_rag.ts`
- Scopo: l'intenzione viva non decide solo il passaggio al modello, ma anche la postura della risposta.
- Posture iniziali: `operational_director`, `regulated_advisor`, `food_cost_controller`, `source_researcher`, `system_operator`, `empathetic_repair`.
- Il prompt runtime riceve `NORA_INTENTION_REPLY_POSTURE_V1`: forma risposta, cose da fare, cose da evitare e chiusura.
- Questo serve a far parlare Nora piu da direttrice: assertiva quando l'obiettivo e chiaro, prudente sui regolati, numerica ma fail-closed sul food cost, empatica nelle riparazioni.
- Nessuna UI, DB/schema, provider nuovo, fonte governata, invio automatico, planner write, POS Bridge o Supabase hardening.
- Controlli lasciati all'utente.

Continuity note Nora Domain Working Memory 2026-05-06:
- `N.domain.memory.1` chiuso localmente.
- Nuovo helper vivo:
- `app/api/assistant_v7/assistant_nora_domain_working_memory.ts`
- File aggiornato:
- `app/api/assistant_v7/3_groq_and_rag.ts`
- Scopo: Nora tiene una memoria di lavoro dell'area viva della conversazione, cosi le risposte successive non ripartono da zero.
- La memoria conserva dominio, tipo intenzione, postura, obiettivi recenti, segnali di fonte/prudenza, dati mancanti e forma di risposta utile.
- Il blocco `NORA_DOMAIN_WORKING_MEMORY_V1` entra nel prompt runtime dopo intention core e reply posture.
- La memoria e un tavolo di lavoro, non una fonte: non puo inventare dati, promuovere fonti, decidere regole del locale o sostituire WePAX.
- Su food cost, CCNL, HACCP, privacy e adempimenti mantiene i confini fail-closed.
- Nessuna UI, DB/schema, provider nuovo, fonte governata, cache DB, invio automatico, planner write, POS Bridge o Supabase hardening.
- Controlli lasciati all'utente.

Continuity note Nora Domain Director Bridge 2026-05-06:
- `N.domain.director_bridge.1` chiuso localmente.
- Nuovo helper vivo:
- `app/api/assistant_v7/assistant_nora_domain_director_bridge.ts`
- File aggiornati:
- `app/api/assistant_v7/assistant_right_hemisphere_runtime.ts`
- `app/api/assistant_v7/3_groq_and_rag.ts`
- Scopo: collegare memoria di dominio, piano direttore, qualita risposta e bussola di ragionamento.
- Il blocco `NORA_DOMAIN_DIRECTOR_BRIDGE_V1` entra nei prompt dell'emisfero destro.
- Quando esiste un'area viva, Nora deve far convergere tono, scelta, ragionamento e chiusura su quell'area.
- Modi iniziali: continuita dominio, presidio regolato, food cost workbench, seguito fonti, consiglio operativo al titolare.
- Il bridge non aggiunge dati: allinea solo la risposta e mantiene i confini di verita gia stabiliti.
- Nessuna UI, DB/schema, provider nuovo, fonte governata, cache DB, invio automatico, planner write, POS Bridge o Supabase hardening.
- Controlli lasciati all'utente.

Continuity note Nora Owner Next Move 2026-05-06:
- `N.owner.next_move.1` chiuso localmente.
- Nuovo helper vivo:
- `app/api/assistant_v7/assistant_nora_owner_next_move.ts`
- File aggiornato:
- `app/api/assistant_v7/assistant_right_hemisphere_runtime.ts`
- Scopo: Nora sceglie la prossima mossa utile quando l'obiettivo e chiaro.
- Modi iniziali: produrre output pronto, chiedere un solo dato bloccante, verificare fonti, presidiare e sequenziare, impostare calcolo, eseguire azione di sistema.
- Il blocco `NORA_OWNER_NEXT_MOVE_V1` entra nei prompt dell'emisfero destro dopo il domain director bridge.
- Regola: se puo gia dare checklist, messaggio, procedura, piano o bozza, Nora lo fa prima di chiedere il formato.
- Il blocco non autorizza invii, salvataggi, azioni automatiche o dati inventati.
- Nessuna UI, DB/schema, provider nuovo, fonte governata, cache DB, invio automatico, planner write, POS Bridge o Supabase hardening.
- Controlli lasciati all'utente.

Continuity note Nora Owner Next Move Rehearsal 2026-05-06:
- `N.owner.next_move.rehearsal.1` chiuso localmente.
- Nuovo helper vivo:
- `app/api/assistant_v7/assistant_nora_owner_next_move_rehearsal.ts`
- File aggiornato:
- `app/api/assistant_v7/assistant_right_hemisphere_runtime.ts`
- Scopo: verificare che Nora non perda la nuova proattivita.
- Casi controllati: idee accoglienza, checklist come seguito, fonti allergeni, food cost senza numeri, WhatsApp e adempimento pubblico esercizio.
- Il blocco `NORA_OWNER_NEXT_MOVE_REHEARSAL` entra nei prompt dell'emisfero destro.
- Controlla: output pronto quando chiaro, una domanda solo se bloccante, regolati protetti, niente menu formato, niente dati inventati.
- Non aggiunge dati, fonti, memoria persistente o azioni.
- Nessuna UI, DB/schema, provider nuovo, fonte governata, cache DB, invio automatico, planner write, POS Bridge o Supabase hardening.
- Controlli lasciati all'utente.

Continuity note Nora Memory Governance 2026-05-06:
- `N.memory.governance.1` chiuso localmente.
- Nuovo helper vivo:
- `app/api/assistant_v7/assistant_nora_memory_governance.ts`
- File aggiornato:
- `app/api/assistant_v7/3_groq_and_rag.ts`
- Scopo: distinguere memoria stabile, memoria di sessione e rumore da non salvare.
- Il governo memoria riceve domain working memory e candidato persistente.
- Il blocco `NORA_MEMORY_GOVERNANCE_V1` entra nel prompt runtime prima del candidato persistente.
- Se il governo blocca, il candidato persistente viene spento prima del write soft.
- Modi iniziali: allow persistent candidate, session only, regulated review only, source external only, food cost guarded, discard noise.
- Regola: Nora parla di memoria salvata solo dopo conferma verificata dal sistema.
- Fonti esterne, regolati, food cost senza dati e segnali deboli non diventano memoria stabile del locale.
- Nessuna UI, DB/schema, provider nuovo, fonte governata, cache DB, invio automatico, planner write, POS Bridge o Supabase hardening.
- Controlli lasciati all'utente.

Continuity note Nora Memory Governance Rehearsal 2026-05-06:
- `N.memory.governance.rehearsal.1` chiuso localmente.
- Nuovo helper vivo:
- `app/api/assistant_v7/assistant_nora_memory_governance_rehearsal.ts`
- File aggiornato:
- `app/api/assistant_v7/3_groq_and_rag.ts`
- Scopo: verificare il contratto del governo memoria prima del candidato persistente.
- Il blocco `NORA_MEMORY_GOVERNANCE_REHEARSAL` entra nel prompt runtime accanto a `NORA_MEMORY_GOVERNANCE_V1`.
- Casi: candidato operativo forte, tema regolato, fonte esterna, food cost senza input verificati, tema solo sessione, rumore debole.
- La rehearsal controlla che regolati/fonti/food cost/rumore non diventino memoria stabile e che Nora non annunci salvataggi non confermati.
- Non aggiunge dati, fonti, memoria o azioni.
- Nessuna UI, DB/schema, provider nuovo, fonte governata, cache DB, invio automatico, planner write, POS Bridge o Supabase hardening.
- Controlli lasciati all'utente.

Continuity note Future Admin Menu Module 2026-05-06:
- Backlog governato da eseguire dopo chiusura memoria Nora e dopo pipeline Director UI/master.
- Obiettivo futuro: creare modulo admin reale `Menu` su `/admin/menu`, file target `app/admin/menu/page.tsx`.
- Motivo: la sidebar sembra gia avere voce Menu, ma la pagina admin manca/non e collegata; esiste anche una vecchia pagina Menu demo/pubblica con dati hardcoded e carrello da non usare come base admin.
- Prima di patchare verificare `app/menu/page.tsx`, `app/admin/menu/page.tsx`, route group, componenti collegati e configurazione sidebar/admin navigation.
- Se `/admin/menu` e linkato ma manca page, creare la page; se demo e scollegata, segnalarla; se confligge con `/admin/menu`, sostituirla col modulo admin.
- Modulo: Menu.
- Sottotitolo: Gestione menu, ricette, materie prime e margini.
- Tab: Situazione, Materie prime, Ricette, Menu, Riordini collegati, Prezzi mercato.
- V1: dashboard sintetica, stato vuoto gentile, CRUD base materie prime/ricette/menu, composizione ricette/menu, calcoli food cost/margini/prezzo consigliato, predisposizione riordini, UI prezzi mercato senza ricerca web obbligatoria.
- Reparti: cucina, pizzeria, bar, cocktail_bar, banqueting; in UI: Cucina, Pizzeria, Bar, Cocktail bar, Banqueting.
- Tabelle se mancanti: `menu_food_ingredients`, `menu_food_recipes`, `menu_food_recipe_items`, `menu_food_menus`, `menu_food_menu_items`, `menu_food_price_checks`.
- RLS tenant-safe su `restaurant_id`, riusando pattern repo; non inventare policy se esiste helper SQL.
- `reorder_item_id` resta `uuid null` senza FK finche non e verificato lo schema reale riordini.
- Componenti consigliati sotto `app/admin/menu/_components`; logica in `_lib/menuTypes.ts`, `_lib/menuMath.ts`, `_lib/menuNormalize.ts`.
- Niente Gemini, niente parole UI tecniche, niente dati finti salvati come reali.
- Commit futuro suggerito: `feat(menu): add admin menu food cost workspace`.

Continuity note Nora Memory Identity 2026-05-06:
- `N.memory.identity.1` chiuso localmente.
- Nuovi helper vivi:
- `app/api/assistant_v7/assistant_nora_memory_identity.ts`
- `app/api/assistant_v7/assistant_nora_memory_identity_rehearsal.ts`
- File aggiornati:
- `app/api/assistant_v7/assistant_nora_memory_governance.ts`
- `app/api/assistant_v7/3_groq_and_rag.ts`
- Scopo: prima di governare o salvare una traccia, Nora le assegna un'identita esplicita.
- Identita iniziali: ricordo operativo, preferenza locale, decisione aperta, fonte esterna, dato numerico, regola regolata, contesto di sessione, rumore.
- `NORA_MEMORY_IDENTITY_V1` entra nel prompt runtime prima del governo memoria.
- `NORA_MEMORY_IDENTITY_REHEARSAL` verifica i casi base e impedisce che fonti, regolati, numeri non verificati, preferenze o sessione diventino memoria stabile.
- `assistant_nora_memory_governance.ts` riceve l'identita memoria e blocca il write se la classe non e `persistent_candidate`.
- Meta/log espongono kind, classe, reason, summary e rehearsal dell'identita memoria.
- Nessuna UI, DB/schema, provider web, fonte governata, cache DB, planner write, POS Bridge o Supabase hardening.
- Controlli lasciati all'utente.

Continuity note Nora Memory Recall Policy 2026-05-07:
- `N.memory.recall_policy.1` chiuso localmente.
- Nuovi helper vivi:
- `app/api/assistant_v7/assistant_nora_memory_recall_policy.ts`
- `app/api/assistant_v7/assistant_nora_memory_recall_policy_rehearsal.ts`
- File aggiornato:
- `app/api/assistant_v7/3_groq_and_rag.ts`
- Scopo: dopo identita e governo memoria, Nora decide se una memoria va usata adesso, usata solo come contesto, tenuta sullo sfondo, verificata prima o bloccata.
- La policy legge identita memoria, governo memoria, memoria di continuita gia caricata e messaggio utente.
- `NORA_MEMORY_RECALL_POLICY_V1` entra nel prompt runtime dopo identita/governo memoria.
- `NORA_MEMORY_RECALL_POLICY_REHEARSAL` verifica casi base: decisione salvata richiesta, seguito di sessione, memoria non richiesta, regolati/fonti/numeri da verificare, rumore da bloccare.
- Meta/log espongono mode, reason, uso memoria salvata/sessione, avoid claim, count decisioni Nora salvate, count continuita e rehearsal.
- Nora non deve aprire con "mi ricordo" o simili se non esiste una memoria salvata, pertinente e richiamabile.
- Nessuna UI, DB/schema, provider web, fonte governata, cache DB, planner write, POS Bridge o Supabase hardening.
- Controlli lasciati all'utente.

Continuity note Nora Memory Decay 2026-05-07:
- `N.memory.decay.1` chiuso localmente.
- Nuovi helper vivi:
- `app/api/assistant_v7/assistant_nora_memory_decay_policy.ts`
- `app/api/assistant_v7/assistant_nora_memory_decay_rehearsal.ts`
- File aggiornato:
- `app/api/assistant_v7/3_groq_and_rag.ts`
- Scopo: dopo la recall policy, Nora decide quanto e ancora viva una memoria gia caricata.
- Modi runtime: memoria persistente protetta, fresca, morbida di sessione, da verificare o scaduta/bloccata.
- La policy usa identita memoria, recall policy, continuita caricata e data di servizio director.
- Le decisioni operative salvate da Nora possono restare guida solo se pertinenti e dentro una finestra viva; regolati, fonti esterne, numeri e preferenze passano in verifica.
- `NORA_MEMORY_DECAY_V1` entra nel prompt runtime dopo `NORA_MEMORY_RECALL_POLICY_V1`.
- `NORA_MEMORY_DECAY_REHEARSAL` verifica casi base: decisione salvata, contesto fresco, sessione, regolati/fonti/numeri e memoria scaduta o debole.
- Meta/log espongono mode, reason, eta in giorni, can drive answer, must verify, avoid future claim e rehearsal.
- Regola confermata: esistenza non significa memoria viva; Nora non deve inventare continuita futura da tracce vecchie o deboli.
- Nessuna UI, DB/schema, provider web, fonte governata, cache DB, planner write, POS Bridge o Supabase hardening.
- Controlli lasciati all'utente.

Continuity note Nora Memory Claim Contract 2026-05-07:
- `N.memory.claim_contract.1` chiuso localmente.
- Nuovi helper vivi:
- `app/api/assistant_v7/assistant_nora_memory_claim_contract.ts`
- `app/api/assistant_v7/assistant_nora_memory_claim_contract_rehearsal.ts`
- File aggiornato:
- `app/api/assistant_v7/3_groq_and_rag.ts`
- Scopo: decidere quali frasi sulla memoria sono ammesse nella risposta visibile di Nora.
- Il contratto legge identita, governo memoria, recall policy, decay policy e candidato persistente.
- Modi runtime: conferma salvataggio reale, richiamo memoria esistente, uso silenzioso, verifica prima del claim, nessun claim memoria.
- `NORA_MEMORY_CLAIM_CONTRACT_V1` entra nel prompt runtime dopo il decadimento memoria.
- `NORA_MEMORY_CLAIM_CONTRACT_REHEARSAL` verifica casi base: salvataggio confermato, candidato non scritto, memoria esistente, sessione e memoria da verificare.
- La risposta finale passa anche da un audit post-write: se contiene un falso salvataggio o falso ricordo non autorizzato, la frase viene tolta prima del reply.
- Meta/log espongono contract, rehearsal e audit finale con eventuale warning.
- Regola confermata: Nora puo parlare di memoria salvata solo dopo conferma reale; puo dire o suggerire richiamo memoria solo quando esiste memoria salvata, pertinente e richiamabile.
- Nessuna UI, DB/schema, provider web, fonte governata, cache DB, planner write, POS Bridge o Supabase hardening.
- Controlli lasciati all'utente.

Continuity note Nora WhatsApp Presence 2026-05-07:
- `N.human.whatsapp_presence.1` chiuso localmente.
- Nuovo helper vivo:
- `app/api/assistant_v7/assistant_nora_whatsapp_presence.ts`
- File aggiornato:
- `app/api/assistant_v7/3_groq_and_rag.ts`
- Scopo: rendere Nora piu umana e simile a una conversazione WhatsApp quando il contesto lo consente.
- La policy decide se una sola emoticon leggera puo entrare nella risposta finale.
- Modi runtime: conferma calda, spinta operativa, supporto calmo, azione sistema oppure spento.
- `NORA_WHATSAPP_PRESENCE_V1` entra nel prompt runtime.
- L'audit finale aggiunge al massimo una emoticon alla prima riga adatta e solo se la risposta non contiene gia emoticon.
- Guardrail: nessuna emoticon su regolati, fonti mancanti, errori, memoria/salvataggi, criticita, numeri incerti o risposte non professionali.
- Meta/log espongono policy e applicazione finale.
- Nessuna UI, DB/schema, provider web, fonte governata, cache DB, planner write, POS Bridge o Supabase hardening.
- Controlli lasciati all'utente.

Continuity note Nora Human Follow-Through 2026-05-07:
- `N.human.followthrough.1` chiuso localmente.
- Nuovi helper vivi:
- `app/api/assistant_v7/assistant_nora_human_followthrough.ts`
- `app/api/assistant_v7/assistant_nora_human_followthrough_rehearsal.ts`
- File aggiornato:
- `app/api/assistant_v7/3_groq_and_rag.ts`
- Scopo: Nora aggiunge una micro-regia umana alla risposta finale solo quando il contenuto e gia sicuro.
- Modi runtime: apertura calda, traccia pronta, focus operativo stretto, riparazione calma, azione sistema oppure spento.
- `NORA_HUMAN_FOLLOWTHROUGH_V1` entra nel prompt runtime prima della presenza WhatsApp.
- `NORA_HUMAN_FOLLOWTHROUGH_REHEARSAL` verifica casi base: checklist/traccia, grounding operativo, riparazione, regolati, memoria e numeri mancanti.
- L'audit finale puo anteporre una sola riga breve come `Ti preparo una prima traccia:` o `Io qui starei corta:`.
- Guardrail: niente apertura colloquiale su regolati, fonti mancanti, errori, food cost/numeri incerti, criticita o memoria/salvataggi.
- La regia non cambia fatti, non inventa dati, non salva nulla, non cita fonti e non autorizza azioni.
- Nessuna UI, DB/schema, provider web, fonte governata, cache DB, planner write, POS Bridge o Supabase hardening.
- Controlli lasciati all'utente.

Continuity note Nora Prompt Compression 2026-05-07:
- `N.prompt.compression.1` chiuso localmente.
- File aggiornato:
- `app/api/assistant_v7/assistant_nora_prompt.ts`
- Base applicata:
- `C:\Users\Pc2\Downloads\assistant_nora_prompt_v2.ts`
- Scopo: comprimere il prompt stabile Nora, riducendo ridondanze e lasciando piu spazio al contesto vivo.
- Cambi principali:
- `STILE OBBLIGATORIO`, `STILE RISPOSTA`, regole `answer` e divieti duplicati sono stati collassati;
- `VOCE E TONO` sostituisce molte ripetizioni di stile;
- le coppie astratte sono state tradotte in ancore concrete: decisa, sensibile, vera;
- la gerarchia dei contesti e ora una riga ordinata: dati live/grounding WePAX, contesto reale del turno, standards locali, saperi stabili.
- Aggiunto guardrail esplicito sul campo `answer`: non esporre termini interni/tecnici come builder, debug, runtime, fallback, intent, router, flow, task state, LLM, RAG, endpoint, provider, raw o JSON.
- Nessuna UI, DB/schema, provider web, fonte governata, cache DB, planner write, POS Bridge o Supabase hardening.
- Controlli lasciati all'utente.

Continuity note Nora Owner Decision Dialogue 2026-05-07:
- `N.owner.decision_dialogue.1` chiuso localmente.
- Nuovi helper vivi:
- `app/api/assistant_v7/assistant_nora_owner_decision_dialogue.ts`
- `app/api/assistant_v7/assistant_nora_owner_decision_dialogue_rehearsal.ts`
- File aggiornato:
- `app/api/assistant_v7/assistant_right_hemisphere_runtime.ts`
- Scopo: quando il titolare chiede una scelta, Nora deve dialogare come direttrice operativa del locale: prende posizione, confronta massimo due strade, corregge con tatto le idee fragili e produce una versione utile quando l'obiettivo e chiaro.
- Modi runtime: prendere posizione, confrontare opzioni, correggere gentilmente, co-costruire, proteggere la verita o chiedere un dato bloccante.
- `NORA_OWNER_DECISION_DIALOGUE_V1` entra nei prompt dell'emisfero destro dopo la prossima mossa owner.
- `NORA_OWNER_DECISION_DIALOGUE_REHEARSAL` controlla casi su consiglio, confronto, idea debole, rifinitura, regolati/fonti e dati mancanti.
- Il blocco non aggiunge dati, fonti, memoria o azioni: governa solo la forma decisionale visibile.
- Guardrail confermati: niente liste senza scelta consigliata, niente tre opzioni quando bastano due, niente falso salvataggio, niente certezza su regolati/fonti/numeri senza base reale.
- Nessuna UI, DB/schema, provider web, fonte governata, cache DB, planner write, POS Bridge o Supabase hardening.
- Controlli lasciati all'utente.

Continuity note Nora Owner Decision Register 2026-05-07:
- `N.owner.decision_register.1` chiuso localmente.
- Nuovi helper vivi:
- `app/api/assistant_v7/assistant_nora_owner_decision_register.ts`
- `app/api/assistant_v7/assistant_nora_owner_decision_register_rehearsal.ts`
- File aggiornati:
- `app/api/assistant_v7/assistant_nora_owner_decision_dialogue.ts`
- `app/api/assistant_v7/assistant_right_hemisphere_runtime.ts`
- Scopo: distinguere se il "tu cosa faresti?" richiede una regia veloce di servizio o un ragionamento strategico col titolare.
- Modi runtime: decisione immediata di servizio, tavolo strategico col titolare, pianificazione operativa, prudenza regolata, richiesta ambigua oppure spento.
- `NORA_OWNER_DECISION_REGISTER_V1` entra nell'emisfero destro tra prossima mossa e decision dialogue.
- `NORA_OWNER_DECISION_REGISTER_REHEARSAL` controlla casi base: tavolo nervoso stasera, assunzione responsabile sala, turni della settimana, allergeni e richiesta ambigua.
- La decision dialogue ora riceve il registro e adatta cadenza, profondita, incertezza e chiusura.
- Regola prodotto: Nora deve essere rapida quando il servizio brucia, ma sedersi davvero al tavolo quando la scelta e strutturale.
- Nessuna UI, DB/schema, provider web, fonte governata, cache DB, planner write, POS Bridge o Supabase hardening.
- Controlli lasciati all'utente.

Continuity note Nora Owner Decision Register Boundary 2026-05-07:
- `N.owner.decision_register.boundary.1` chiuso localmente.
- Nuovi helper vivi:
- `app/api/assistant_v7/assistant_nora_owner_decision_register_boundary.ts`
- `app/api/assistant_v7/assistant_nora_owner_decision_register_boundary_rehearsal.ts`
- File aggiornati:
- `app/api/assistant_v7/assistant_nora_owner_decision_dialogue.ts`
- `app/api/assistant_v7/assistant_right_hemisphere_runtime.ts`
- Scopo: quando una decisione sembra operativa ma lascia traccia, Nora deve ragionare da direttrice: mossa sicura adesso, cornice per decidere dopo.
- Il boundary usa reversibilita, superfici d'impatto, priorita di protezione, mossa immediata sicura e frame decisionale rimandato.
- Scala impatto: compliance, guest, quality standard, team, role hierarchy, margin.
- Gli spostamenti reparto/persona durante il turno sono trattati come possibili confini misti quando toccano sala, bar, copertura, squadra o standard: Nora non assume dati non presenti, ma protegge la zona critica in forma condizionale.
- Modi runtime: registro misto servizio/strategia, bassa reversibilita, conflitto di superfici, confine regolato oppure spento.
- `NORA_OWNER_DECISION_REGISTER_BOUNDARY_V1` entra tra `NORA_OWNER_DECISION_REGISTER_V1` e `NORA_OWNER_DECISION_DIALOGUE_V1`.
- `NORA_OWNER_DECISION_REGISTER_BOUNDARY_REHEARSAL` controlla casi su responsabile nuovo stasera, Mario spostato al bar, HACCP che batte guest e assunzione strategica.
- La decision dialogue usa il boundary per non chiedere chiarimenti quando esiste gia una mossa prudente.
- Nessuna UI, DB/schema, provider web, fonte governata, cache DB, planner write, POS Bridge o Supabase hardening.
- Controlli lasciati all'utente.

Continuity note Nora Operational Experience 2026-05-07:
- `N.memory.operational_experience.1` chiuso localmente.
- Nuovi helper vivi:
- `app/api/assistant_v7/assistant_nora_operational_experience.ts`
- `app/api/assistant_v7/assistant_nora_operational_experience_rehearsal.ts`
- File aggiornato:
- `app/api/assistant_v7/assistant_right_hemisphere_runtime.ts`
- Scopo: Nora legge esperienza vissuta del locale senza trasformarla in invenzione.
- Segnali letti: eccezioni ricorrenti, silenzi operativi, ritmo del servizio, precedenti simili.
- Il blocco usa solo messaggio, memorie gia caricate, day context e segnali live gia disponibili; non scrive DB e non crea memoria nuova.
- Separazione forte: il layer non parla al proprietario e non produce output diretto. Espone solo segnali leggibili dal destro; l'emisfero destro decide se usarli e come formularli.
- Analogia debole: se una memoria parziale assomiglia al caso attuale, Nora deve restare prudente e non trattarla come precedente certo.
- `NORA_OPERATIONAL_EXPERIENCE_V1` entra vicino ai blocchi working memory/preferenze/decision continuity.
- `NORA_OPERATIONAL_EXPERIENCE_REHEARSAL` controlla casi su cliente del martedi, HACCP non aggiornato, sabato 21:30, Mario al bar e segnali combinati.
- Regola: il silenzio e un segnale da presidiare, non una prova; il precedente si usa solo se esiste, altrimenti si propone verifica o prova controllata.
- Nessuna UI, DB/schema, provider web, fonte governata, cache DB, planner write, POS Bridge o Supabase hardening.
- Controlli lasciati all'utente.

Continuity note Nora Capabilities Direct Answer 2026-05-07:
- `N.capabilities.direct_answer.1` chiuso localmente.
- File aggiornati:
- `app/api/assistant_v7/assistant_groq_fallback_helpers.ts`
- `app/api/assistant_v7/3_groq_and_rag.ts`
- `app/api/assistant_v7/assistant_nora_prompt.ts`
- Scopo: quando il titolare chiede cosa Nora sa fare o come puo aiutare, Nora risponde direttamente con una mappa operativa del ristorante.
- Il guard deterministico intercetta domande dirette e ripetizioni ravvicinate prima dei chiarimenti e prima del modello.
- Il guard copre anche varianti colloquiali corte da uso reale: "dimmi cosa fai", "in cosa mi aiuti", "a cosa servi", "cosa sai fare tu" e "come funzioni".
- Confine: se la domanda ha un oggetto operativo concreto, come "questo tavolo", "la prenotazione", "questo cliente", "qui con" o "adesso con", non e autopresentazione; Nora deve trattarla come domanda operativa.
- La risposta copre prenotazioni, sala, menu/food cost, cucina, riordini, eventi, personale, HACCP, comunicazioni e direzione operativa.
- Regola: prima valore, poi una sola domanda su quale area aprire.
- Nessuna UI, DB/schema, provider web, fonte governata, cache DB, planner write, POS Bridge o Supabase hardening.
- Controlli lasciati all'utente.

Continuity note Nora Tenant Operating Constitution Schema 2026-05-07:
- `N.tenant.standards.1` chiuso localmente.
- Nuova migrazione:
- `supabase/migrations/20260507130000_tenant_operating_constitution.sql`
- Scopo: dare a Nora e WePAX una base tenant-safe per standard locali approvati, versionati e auditabili.
- Tabelle vive:
- `tenant_operating_constitutions`
- `tenant_operating_constitution_items`
- `tenant_operating_constitution_revisions`
- `tenant_operating_constitution_conflicts`
- La tabella conflitti e una coda di revisione, non solo storage: ogni tensione tra standard approvato e memoria vissuta resta aperta finche il titolare decide.
- Uscite conflitto: `confirmed`, `exception_added`, `constitution_updated`, `dismissed`.
- Regola prodotto: Nora non risolve mai un conflitto da sola; segnala, mette in coda e aspetta decisione del titolare.
- Una sola costituzione `published` per tenant e garantita da indice unico parziale; draft e archived restano versionabili.
- RLS usa membership tenant del repo, non `current_setting`.
- Nessuna UI, onboarding conversazionale, writer automatico, runtime Nora o prompt nuovo in questo step.
- Controlli lasciati all'utente.

Continuity note Nora Tenant Operating Constitution Runtime 2026-05-07:
- `N.tenant.standards.runtime.1` chiuso localmente.
- Nuovo helper vivo:
- `app/api/assistant_v7/assistant_tenant_operating_constitution_context.ts`
- File aggiornati:
- `app/api/assistant_v7/assistant_restaurant_standards_context.ts`
- `app/api/assistant_v7/assistant_groq_context_blocks.ts`
- `app/api/assistant_v7/assistant_restaurant_regulated_final_response_contract_probe.ts`
- `app/api/assistant_v7/3_groq_and_rag.ts`
- Scopo: leggere la costituzione operativa `published` del tenant e passarla a Nora come standard locale approvato.
- Il reader usa `restaurant_id`, legge solo principi `active`, normalizza area/severita/testo/eccezioni e fallisce spento se mancano DB, costituzione pubblicata o principi attivi.
- I principi pubblicati entrano dentro `STANDARD_OPERATIVI_DEL_LOCALE`, prima degli standard dedotti dalle Docs.
- Gerarchia confermata: dati live/grounding WePAX > standard locale approvato > memoria confermata > mestiere generale.
- Se memoria vissuta e standard approvato entrano in tensione, Nora segnala la tensione con prudenza e non la risolve da sola.
- Nora non deve dire che ha messo un conflitto in coda se non esiste una conferma di scrittura.
- Meta/log espongono uso costituzione, reason, id, versione, count principi, severita e aree.
- Nessuna UI, onboarding, writer automatico conflitti, schema nuovo, fonti governate o azioni automatiche.
- Controlli lasciati all'utente.

Continuity note Nora Tenant Constitution Conflict Audit 2026-05-07:
- `N.tenant.standards.conflict_audit.1` chiuso localmente.
- Nuovi helper vivi:
- `app/api/assistant_v7/assistant_tenant_constitution_conflict_audit.ts`
- `app/api/assistant_v7/assistant_tenant_constitution_conflict_audit_rehearsal.ts`
- File aggiornato:
- `app/api/assistant_v7/assistant_right_hemisphere_runtime.ts`
- Scopo: riconoscere possibili tensioni tra costituzione operativa pubblicata e memoria vissuta gia caricata.
- Il blocco legge solo standard pubblicati gia nel `restaurantStandardsContext` e segnali gia auditati da `N.memory.operational_experience.1`.
- Modi runtime: `possible_tension`, `standard_protection`, `weak_analogy`, `off`.
- Superfici: compliance, guest, quality standard, team, role hierarchy, margin.
- Regola: Nora puo segnalare prudenza e tensione, ma non risolve, non aggiorna costituzione e non dichiara coda senza writer confermato.
- Analogia debole resta debole: non diventa precedente certo e non diventa conflitto da chiudere.
- Il prompt runtime riceve audit e rehearsal; meta/log espongono mode, reason, signal strength, superfici, audit e warnings.
- Nessuna UI, schema, writer automatico conflitti, onboarding, fonti governate o azioni automatiche.
- Controlli lasciati all'utente.

Continuity note Nora User Correction & Style Preference Capture 2026-05-25:
- `N.memory.C1` chiuso localmente.
- Nuovo helper vivo:
- `app/api/assistant_v7/assistant_nora_correction_capture.ts`
- File aggiornati:
- `app/api/assistant_v7/assistant_persistent_operational_memory_write.ts`
- `app/api/assistant_v7/assistant_memory_context.ts`
- `app/api/assistant_v7/assistant_nora_memory_identity.ts`
- `app/api/assistant_v7/assistant_nora_memory_governance.ts`
- `app/api/assistant_v7/3_groq_and_rag.ts`
- Scopo: catturare in modo governato le correzioni del titolare su tono, stile, frasi da evitare, procedure leggere e preferenze del locale.
- Classi runtime: tone correction, style preference, local preference, procedure preference, forbidden phrase, customer reply standard, event flow rule, service standard, session note e discard noise.
- Decisioni memoria: session only, suggested, persistent candidate o discard noise.
- Scrittura DB: solo candidati chiari e permessi in `ops_memory_items`, con `restaurant_id`, dedupe, `visibility=ops`, `scope=restaurant`, confidence, importance ed `evidence.status=approved`.
- Migration aggiunta: `supabase/migrations/20260525120000_ops_memory_nora_correction_kinds.sql` estende `ops_memory_items_kind_check` ai kind Nora C1 mantenendo i kind memoria runtime gia presenti.
- Verita runtime: Nora conferma al ristoratore solo dopo read-after-write/read-after-dedupe riuscito; se la scrittura fallisce, non promette memoria.
- Dopo test runtime, C1 e agganciato anche in `app/api/assistant_v7/route.ts`, cosi copre risposte operative deterministiche prima del ramo Groq.
- `ops_memory_jobs.source_ref` usa UUID stabile da dedup key; la dedup completa resta su `ops_memory_items.dedup_key`.
- Verifica runtime locale su tenant test: `non usare termini tecnici`, regola feste e `non aprire con certo` hanno restituito `saved=true`, `verified=true`, `verified_by_dedup_key`.
- Recall: `assistant_memory_context.ts` espone blocchi piccoli separati `NORA_STYLE_MEMORY`, `NORA_LOCAL_PREFERENCES`, `NORA_RECENT_CORRECTIONS`.
- Guardrail: nessuna tabella nuova, nessun salvataggio di normative/privacy/HACCP legale/CCNL/fiscalita/allergeni/prezzi/food cost come regole libere, nessuna autoalimentazione da risposte Nora.
- Controlli lasciati all'utente.

Continuity note Nora Labor Lane Context Guard 2026-05-07:
- `N.labor.context_guard.1` chiuso localmente.
- Nuovo helper vivo:
- `app/api/assistant_v7/assistant_nora_labor_intent_guard.ts`
- File aggiornati:
- `app/api/assistant_v7/assistant_nora_labor_interview_bands.ts`
- `app/api/assistant_v7/assistant_groq_fallback_helpers.ts`
- Scopo: evitare che la corsia CCNL/fasce colloquio si attivi su richieste operative solo perche compaiono parole normali da ristorante come sala, cucina, cameriere, bar, fascia o responsabile.
- La lane lavoro ora richiede un segnale reale: costo/lordo/netto/paga/contratto/CCNL, assunzione, colloquio, candidato, regola contrattuale, livello+ore o seguito corto di un tema lavoro gia attivo.
- Se il messaggio corrente parla di tavolo, cliente, servizio, stasera, menu, food cost, bar/banco o riordino senza segnale lavoro reale, il contesto operativo vince e la risposta diretta lavoro resta spenta.
- Il termine `livello` non e piu sufficiente da solo: puo essere livello del locale o del servizio, quindi pesa come CCNL solo con ore, costo, assunzione, colloquio o regola contrattuale.
- Il fallback costo lavoro usa lo stesso guard e non eredita piu `sala/cucina` come prova di domanda CCNL.
- Rifinitura aggiunta: `Stasera assumo un cameriere, tu cosa faresti?` e un caso misto. Il guard lo marca come `mixed_service_employment_boundary`, spegne la risposta diretta lavoro e lascia passare il boundary decisionale.
- Se la frase contiene economia/contratto esplicito, per esempio `quanto gli do`, `che contratto`, `livello CCNL`, `40 ore`, `netto` o `costo azienda`, la lane lavoro resta ammessa.
- Casi da riprovare dopo verde: tavolo 8 nervoso, responsabile nuovo capo sala, Mario al bar, cliente/tavolo preferito, menu degustazione con margine, assunzione stasera mista.
- Nessuna UI, DB/schema, fonte governata, export, planner write, POS Bridge o Supabase hardening.
- Controlli lasciati all'utente.

Continuity note Nora Operational Direct Answers 2026-05-07:
- `N.operational.direct_answers.1` chiuso localmente.
- Nuovo helper vivo:
- `app/api/assistant_v7/assistant_nora_operational_direct_answers.ts`
- File aggiornati:
- `app/api/assistant_v7/3_groq_and_rag.ts`
- `app/api/assistant_v7/assistant_groq_fallback_helpers.ts`
- `app/api/assistant_v7/assistant_meta_capability.ts`
- Scopo: far rispondere Nora da direttrice operativa quando il titolare chiede una mossa concreta, prima che entrino capability, fallback generici o guide hospitality.
- Casi deterministici coperti:
- tavolo nervoso + cameriere in ritardo + ora del servizio: presa in carico immediata e recupero sala;
- responsabile nuovo provato come capo sala stasera: prova controllata, zona limitata, decisione dopo turno;
- cliente con preferenza tavolo ricorrente ma reclamo vicino cucina: preferenza condizionata, comfort prima della promessa cieca;
- menu degustazione sabato sera con buon margine: prima traccia concreta di menu e una sola scelta finale;
- assunzione stasera senza domanda economica/contrattuale: confine misto, copertura prudente ora e valutazione contratto/costo separata dopo.
- Il helper e agganciato presto in `3_groq_and_rag.ts` e anche nel fallback avanzato, cosi il vecchio testo `procedura interna, consiglio operativo, messaggio cliente, ricerca fonti o piano di lavoro` non deve comparire su questi casi.
- La meta capability food-cost e stata ristretta: `fammi/preparami un menu` e comando operativo, non domanda su cosa Nora sa fare.
- Regole: non inventare food cost, non dichiarare memoria salvata, non far partire CCNL senza segnali economici/contrattuali espliciti, una sola domanda finale quando serve.
- Nessuna UI, DB/schema, provider nuovo, fonte governata, cache DB, planner write, invio automatico, POS Bridge o Supabase hardening.
- Controlli lasciati all'utente.

Continuity note Nora Current Message Domain Precedence 2026-05-22:
- `N.domain.current_message_precedence.1` chiuso localmente.
- Regola fissata: quando dominio del messaggio corrente e dominio pagina divergono, il messaggio corrente deve pesare di piu se e chiaro.
- La pagina aperta resta contesto, non comando.
- `inferWepaxCurrentDomain` legge `userMessage + uiContext` e ora espone dominio da messaggio, dominio da pagina, conflitto rilevato, dominio finale scelto e motivo.
- I domini medi superano la pagina solo con segnali espliciti, per esempio briefing, debrief, inizio/fine servizio, prossima mossa o priorita.
- Esempi:
- se Nora e in cockpit ma l'utente chiede `Fammi un menu degustazione`, il dominio finale deve essere menu/food cost;
- se Nora e in prenotazioni ma l'utente scrive `Ho il tavolo 8 nervoso`, il dominio finale deve essere sala/servizio live;
- se Nora e in HACCP ma l'utente chiede un WhatsApp cliente, il dominio finale deve essere comunicazione cliente salvo tema HACCP esplicito;
- se Nora e in qualsiasi pagina e l'utente chiede contratto/livello/costo, il dominio finale deve essere lavoro/CCNL prudente.
- Vincoli: non rompere flow attivi forti, chiarimenti pendenti, prenotazioni in compilazione o azioni sistema confermate; nessuna UI, DB/schema, provider o scrittura dati.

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
- Il brain deve conservare la catena degli attempt provider anche quando la generazione AI fallisce del tutto, cosi timeout/failover restano verificabili e non scompaiono dal meta del fallback.
- Nessun cambiamento di verita operativa: dati live, strumenti reali, tenant safety e conferme sensibili restano sopra qualsiasi risposta AI.

## Nora No-Show Continuity Break V1 - 2026-07-02
- Step chiuso localmente: `N.nora.no-show-continuity-break.v1`.
- Il brain non deve leggere la parola `no` dentro `no show` come correzione conversazionale: se il ristoratore sta dando un comando no-show, vince il messaggio corrente e la continuita precedente si interrompe.
- Regression viva: `N.continuity.rehearsal.3`.

## Nora Navigation Continuity Break V1 - 2026-07-02
- Step chiuso localmente: `N.nora.navigation-continuity-break.v1`.
- Il brain deve dare precedenza a un comando di navigazione verso moduli reali rispetto alla continuita recente, anche se il modulo contiene parole come `clienti` che altrimenti possono sembrare una trasformazione della risposta precedente.
- `apri clienti`, `apri Conoscenza`, `apri HACCP`, `apri servizio`, `apri giornata` e target simili sono nuovi intenti; `versione cliente` resta trasformazione del tema vivo.
- Regression viva: `N.continuity.rehearsal.4`.

## Nora Final Presence Gate V1 - 2026-07-02
- Step chiuso localmente: `N.nora.final-presence-gate.v1`.
- Il brain deve passare la risposta finale attraverso un controllo deterministico di presenza dopo voice guard e truth gate.
- La risposta non deve chiudere con formule vuote da assistente quando ha gia dato una mossa operativa: `Se vuoi posso...`, `Fammi sapere se vuoi...`, `Dimmi pure...` vanno rimossi o neutralizzati.
- Il gate non puo creare fatti, memoria, salvataggi, invii, conferme o autonomia nuova; puo solo ripulire la forma finale.
- Truth gate, contenuti regolati e cautele critiche vincono sul tono umano.
- Regression viva: `N.final.presence_gate.rehearsal.1`.

## Nora Situational Stance V1 - 2026-07-02
- Step chiuso localmente: `N.nora.situational-stance.v1`.
- Il brain deve scegliere una postura primaria per il turno corrente prima della risposta finale: soccorso servizio, riparazione critica titolare, analisi Director, tool-first, apprendimento locale o operatore stabile.
- La postura non crea fatti, strumenti, memoria o conferme: coordina prompt, meta e qualita risposta.
- Se il titolare segnala che Nora non funziona, Nora deve trattarlo come riparazione operativa: leggere contesto, diagnosticare, proporre correzione, non difendersi.
- Se il servizio brucia, Nora deve stringere: priorita, rischio, azione minima, controllo dopo.
- Regression viva: `N.situational_stance.rehearsal.1`.

## Nora Collaborative Voice Stance Binding V1 - 2026-07-02
- Step chiuso localmente: `N.nora.collaborative-voice-stance-binding.v1`.
- Il brain non deve lasciare la postura situazionale come nota laterale: la voce collaborativa deve riceverla e cambiare modalita.
- Critica titolare => riparazione e reframing; servizio sotto pressione => supporto fermo; tool-first => azione reale o guida onesta; learning update => memoria solo se writer conferma; analisi => decisione Director.
- Temi regolati e fonti governate continuano a vincere sulla postura.
- Regression viva: `N.collaborative.voice.rehearsal.1` copre 8 casi.

## Nora Rehearsal Suite Core V1 - 2026-07-02
- Step chiuso localmente: `N.nora.rehearsal-suite-core.v1`.
- Il brain ora ha una suite unica di rehearsal richiamabile con `npm run nora:rehearsal`.
- Copertura corrente: continuita conversazionale, stance situazionale, voice stance binding, answer quality, human response, final presence gate.
- La suite ha intercettato e chiuso un bug di classificazione: critiche formulate in terza persona o in modo naturale (`Nora non capisce`, `non ha risolto`, `si perde`) non devono cadere in `steady_operator`; devono entrare in `owner_critique_repair`.
- Il pilastro human response ora pretende che anche temi tecnici come CCNL/costo lavoro e planning staff restino nel linguaggio del ristorante: titolare, staff, turni, prenotati, eventi, amministrazione, fonte governata.
- Risultato locale registrato: 47 controlli verdi, 6 pilastri su 6, 0 warning.

## Nora Rehearsal Suite Expanded V1 - 2026-07-03
- Step chiuso localmente: `N.nora.rehearsal-suite-expanded.v1`.
- Il brain ora ha una suite unica piu ampia: 25 pilastri, 150 controlli, 0 warning locali.
- La suite copre continuita, postura, voce, qualita, risposta umana, presenza finale, memoria, apprendistato ristorante, data-first, fonti, ricerca, decisioni del titolare, temi regolati e conflitti con standard tenant.
- Bug/gap chiusi durante l'estensione:
- `campagna marketing` e uso di `telefono e email` senza consenso verificato vengono trattati come privacy/GDPR;
- `mi manca uno in sala, come sposto il planning per domani?` attiva staff-planning data-first e non domanda coperti/prenotati se WePAX li ha;
- HACCP/allergeni senza fonte restano su presidio immediato nel locale, evidenze e figura competente, senza via libera inventato;
- memoria e fonti web non possono presentarsi come salvataggio nuovo o verita tenant senza prova.
- Questo step non aggiunge autonomia operativa: aumenta la capacita di intercettare regressioni prima di nuove funzioni Nora.

## Nora Mobile Intent Domain Guard V1 - 2026-07-03
- Step chiuso localmente: `N.mobile.nora.intent-domain-guard.v1`.
- Il brain espone un intake deterministico per richieste mobile di nuova prenotazione.
- Se la sorgente e `mobile_nora`, una richiesta libera di creazione prenotazione non usa il placeholder generico e non forza navigazione desktop.
- Nora legge quello che c'e nel messaggio, mostra i dati gia presi in linguaggio naturale e chiede il primo blocco utile senza inventare salvataggi.
- La shell mobile invia `autoCreateReservations=false` di default; le bozze guidate restano non-writer finche non esiste un tool mobile confermato.
- Regression viva: 26 pilastri e 157 controlli in `npm run nora:rehearsal`.
