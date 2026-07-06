# WePAX Mobile Operating System

Stato: canonico operativo
Area: WePAX Mobile / Nora Mobile / Nora Desktop
Ultimo aggiornamento: 2026-06-04
Repository: MasterPro-73/reservio
Branch: main

## Scopo

Questo documento definisce la direzione mobile di WePAX.

WePAX non deve essere solo una piattaforma desktop adattata male al telefono.

WePAX deve funzionare bene sia da desktop sia da mobile, con logiche diverse quando serve.

Desktop e mobile devono usare lo stesso ristorante, gli stessi permessi, le stesse API sicure e gli stessi dati reali.

Il mobile non deve duplicare il sistema.

Il mobile deve rendere più rapido il lavoro durante il servizio.

Regola canonica aggiornata:

- su desktop e PC resta il sistema operativo WePAX completo;
- su telefono l’esperienza installabile deve aprire Nora Mobile;
- Nora Mobile deve dare accesso alle funzioni operative in modalità mobile;
- il telefono non deve installare il sistema operativo completo;
- il telefono non deve aprire automaticamente pagine desktop compresse;
- quando una funzione non ha ancora una superficie mobile pronta, Nora deve guidare l’utente dentro la shell mobile senza fingere che la pagina sia già adatta al telefono.

## Visione prodotto

WePAX desktop è il ponte di comando.

WePAX mobile non è la copia piccola del ponte di comando.

Nora Mobile è il direttore tascabile.

Il desktop resta il posto giusto per lavoro ampio, controllo, configurazioni, tabelle, storico e gestione completa.

Il mobile deve servire quando il ristoratore o lo staff sono in movimento, hanno poco tempo e devono capire subito cosa guardare, cosa aprire e cosa confermare.

La PWA installabile da telefono deve quindi portare direttamente a Nora Mobile.

Il Mobile Hub può restare come pagina ponte interna e ingresso rapido, ma non è il cuore dell’app installata sul telefono.

## Regola principale

Mobile non significa comprimere il desktop.

Mobile significa:

- lista;
- scheda;
- azione;
- conferma.

Su desktop sono adatti:

- dashboard;
- tabelle;
- pannelli laterali;
- filtri estesi;
- split view;
- viste dense;
- controlli amministrativi completi.

Su mobile sono adatti:

- liste leggibili;
- card operative;
- schede sintetiche;
- bottom sheet;
- drawer;
- action bar sticky;
- pulsanti grandi;
- conferme chiare;
- pochi dati alla volta;
- nessuno scroll orizzontale ingestibile;
- nessun pannello laterale desktop obbligatorio.

## Regola desktop e mobile

Ogni nuova UI WePAX deve nascere con attenzione reale sia desktop sia mobile.

Non basta che una pagina non si rompa su telefono.

Una pagina è accettabile su mobile solo se:

- le azioni principali sono visibili senza fatica;
- i pulsanti sono grandi e leggibili;
- le informazioni critiche hanno contrasto chiaro;
- lo stato operativo è subito riconoscibile;
- non richiede zoom;
- non richiede scroll orizzontale;
- non usa tabelle larghe come unica forma di lettura;
- non nasconde azioni importanti dentro layout desktop;
- le azioni sensibili hanno conferma.

## Colori e leggibilità

Il tema scuro può restare utile dove serve concentrazione o controllo.

Il mobile operativo, però, deve essere leggibile anche durante il servizio, con luce variabile, telefono in mano e poco tempo.

Gli elementi importanti devono saltare subito all’occhio:

- richieste nuove;
- urgenze;
- tavoli occupati;
- tavoli liberi;
- prenotazioni in arrivo;
- ritardi;
- anomalie;
- richiami da fare;
- HACCP mancante;
- servizio da aprire o chiudere;
- azioni che richiedono conferma.

Il colore non deve essere solo estetico.

Il colore deve aiutare il ristoratore a decidere cosa guardare prima.

## Palette mobile approvata

Per il blocco Mobile Hub / Nora Mobile è stata approvata una direzione chiara, proprietaria e leggibile.

Riferimento operativo:

- topbar blu WePAX;
- fondo chiaro;
- card bianche o molto leggere;
- testo scuro leggibile;
- accenti verdi/blu per azioni e stato;
- avatar Nora riconoscibile;
- logo WePAX pulito negli header;
- nessun effetto da gestionale pesante;
- nessun rumore visivo inutile.

Il mobile deve sembrare uno strumento operativo moderno, non una dashboard compressa.

## Priorità mobile operative

La trasformazione mobile non va fatta tutta insieme.

Va fatta una pagina alla volta, partendo dalle aree più utili durante il servizio.

Priorità:

1. Prenotazioni oggi
2. Tavoli / plan rapido
3. Cockpit live
4. Nora
5. Registro telefonate / richiami
6. Eventi / richieste
7. HACCP
8. Inizio servizio / fine servizio
9. Clienti essenziali

## Mobile Hub

Il Mobile Hub è una pagina ponte interna da telefono.

Route attuale:

- `/admin/mobile`.

La scelta prudente è restare dentro l’area admin esistente, usare lo stesso login e non aprire scorciatoie pubbliche.

Il Mobile Hub contiene accessi rapidi verso aree operative già governate.

Il Mobile Hub non è il sistema operativo completo installato sul telefono.

Il Mobile Hub non è la destinazione principale della PWA installabile.

La PWA mobile deve aprire direttamente Nora Mobile:

- `/admin/mobile/nora`.

Può contenere:

- Oggi;
- Prenotazioni;
- Tavoli;
- Nora;
- Eventi;
- Clienti;
- HACCP;
- Richiami / Telefonate;
- Servizio.

Il Mobile Hub non sostituisce il desktop.

Deve essere l’ingresso rapido per chi lavora dal telefono.

## Navigazione Mobile

Stato: shell mobile condivisa V1 con drawer operativo aggiunta e ingresso `Giornata` per piano giorno.

Obiettivo:

evitare che ogni superficie mobile resti isolata e permettere al ristoratore di passare rapidamente tra Nora, Giornata, Oggi, Tavoli, Sala, Eventi, Clienti, HACCP, Servizio e Richiami senza aprire una sidebar desktop compressa.

Forma corretta:

- navigazione orizzontale scrollabile;
- drawer `Menu` con tutte le superfici mobile-ready;
- tab leggibili;
- stato attivo visibile;
- descrizione breve per ogni voce del drawer;
- nessun `restaurant_id` o dato tecnico nel client;
- nessuna azione sensibile;
- nessun salvataggio;
- nessun menu amministrativo completo.

Regola:

la navigazione mobile e un accesso operativo, non un secondo sistema desktop. Se una pagina non ha ancora superficie mobile-ready, non va aggiunta come scorciatoia finta.

Il drawer mobile deve sostituire l'idea di sidebar desktop su telefono:

- apre Hub, Nora, Giornata, Oggi, Tavoli, Sala, Eventi, Clienti, HACCP, Servizio e Richiami;
- non legge dati del ristorante;
- non scrive nulla;
- non espone route desktop dense;
- serve solo a muoversi piu velocemente durante il servizio.

## Handoff Nora Mobile

Stato: handoff prompt mobile V1 aggiunto e pushato.

Obiettivo:

quando una superficie mobile apre Nora con un prompt operativo, il prompt non deve viaggiare nella query string dell'URL.

Regole:

- le superfici mobile salvano il prompt operativo in `sessionStorage` del browser;
- l'URL verso Nora Mobile contiene solo un id temporaneo di handoff;
- Nora Mobile legge il prompt, lo porta nel campo input e pulisce l'URL;
- il vecchio parametro `prompt` resta letto solo come fallback compatibile;
- dati operativi come note cliente, telefono, email, riepiloghi chiamata o dati di servizio non devono diventare URL copiabili;
- l'handoff non scrive DB, non invia messaggi, non crea memoria e non cambia tenant.

## Azioni Di Revisione Mobile

Stato: prime azioni mobile confermate aggiunte su Richiami, Oggi e Tavoli.

Regole:

- le azioni sensibili da telefono devono usare pannelli di conferma leggibili, non prompt nativi del browser;
- quando il backend richiede motivo o nota, la UI mobile deve raccoglierli prima della chiamata API;
- `Risolto` su Richiami senza collegamenti richiede nota esito;
- `Ignora` su Richiami richiede motivo obbligatorio;
- `Segna arrivata` su Oggi richiede conferma mobile prima di registrare l'arrivo;
- `Tutti seduti` su Tavoli richiede conferma mobile prima di aggiornare il segnale sala;
- le scritture restano su API admin tenant-safe e auditabili;
- nessuna azione mobile crea automaticamente clienti, prenotazioni, eventi o messaggi.

## Mobile Hub V0

Il Mobile Hub V0 è stato creato e chiuso.

Obiettivo raggiunto:

dare al ristoratore e allo staff un ingresso rapido, leggibile e operativo da telefono.

Il Mobile Hub V0 deve continuare a fare poche cose e farle bene:

- mostrare card grandi;
- aprire pagine già esistenti;
- evitare funzioni nuove non ancora governate;
- non duplicare logica;
- non ripetere la navigazione mobile condivisa dentro la pagina Hub;
- non mostrare ricerche finte o controlli non collegati a una funzione reale;
- non introdurre scorciatoie sensibili;
- rispettare il login esistente;
- restare dentro i permessi già governati;
- mostrare il ristorante attivo;
- non mostrare UUID o dati tecnici;
- non confondere il ristoratore con voci non pronte.

Card operative del primo blocco:

- Giornata;
- Oggi;
- Prenotazioni;
- Tavoli;
- Nora;
- Richiami;
- Eventi;
- Clienti;
- HACCP;
- Servizio.

Per il primo blocco le card restano collegamenti rapidi a pagine esistenti o aree operative già presenti.

Esempi:

- Giornata -> `/admin/mobile/day`;
- Prenotazioni / Oggi -> `/admin/mobile/today`;
- Tavoli -> `/admin/mobile/tables`;
- Cockpit / Sala live -> `/admin/mobile/live`;
- Richiami -> `/admin/mobile/phone-calls`;
- Eventi -> `/admin/mobile/events`;
- Clienti -> `/admin/mobile/customers`;
- HACCP -> `/admin/mobile/haccp`;
- Servizio -> `/admin/mobile/service`;
- Inizio servizio -> `/admin/mobile/service`;
- Fine servizio -> `/admin/mobile/service`;
- Nora -> `/admin/mobile/nora`.

## Giornata Mobile / Prenotazioni Ed Eventi Insieme

Stato: superficie mobile-ready V1 aggiunta.

Route:

- `/admin/mobile/day`.

Obiettivo:

permettere al ristoratore di leggere da telefono una data operativa intera, con prenotazioni e feste nello stesso quadro, senza aprire due moduli separati.

Cosa mostra:

- selezione giorno rapida: oggi, domani o data specifica;
- totale persone, numero prenotazioni, numero feste e cose da sistemare;
- riepilogo per aree con persone, prenotazioni, feste e orari;
- riepilogo per orari con persone, aree coinvolte, prenotazioni e feste;
- agenda unica ordinata per orario con prenotazioni ed eventi;
- per ogni riga: nome, tipo, orario, area, persone, tavolo o menu quando disponibili, stato e primo controllo;
- dettaglio mobile che rimanda alla scheda corretta in Oggi o Eventi;
- azione `Organizza` verso Nora Mobile con handoff sicuro, basata sui dati reali caricati.

Regole:

- la pagina legge una API admin server-side dedicata;
- il client passa solo la data e non invia `restaurant_id`;
- il tenant viene risolto dalla sessione e dal ristorante attivo;
- la API legge prenotazioni ed eventi della stessa data con filtro server-side;
- la vista non crea prenotazioni, non crea eventi, non conferma preventivi, non assegna tavoli e non invia messaggi;
- Nora riceve un riepilogo operativo per organizzare sala e accoglienza, ma non deve dichiarare salvataggi;
- i dettagli restano nelle superfici mobili governate: Oggi per prenotazioni, Eventi per richieste/feste.

## Oggi Mobile / Prenotazioni Oggi

Stato: superficie mobile-ready V1 aggiunta.

Route:

- `/admin/mobile/today`.

Obiettivo:

permettere al ristoratore di aprire da telefono le prenotazioni del giorno scelto senza comprimere la pagina desktop.

Cosa mostra:

- riepilogo prenotazioni, coperti, conferme mancanti, prenotazioni senza tavolo e lista attesa;
- selezione giorno rapida: oggi, domani o data specifica;
- riepilogo per aree e orari, con numero prenotazioni e coperti;
- ricerca per nome, telefono, area, note e stato;
- filtri rapidi: tutte, da confermare, prossime, senza tavolo, con note;
- card leggibili con orario, cliente, telefono, coperti, tavolo, area e problema principale;
- dettaglio full-screen/bottom sheet con sintesi Nora, dati servizio, note, dati mancanti e azioni rapide.

Regole:

- la pagina legge una API admin server-side dedicata;
- il client non invia `restaurant_id`;
- il tenant viene risolto dalla sessione e dal ristorante attivo;
- la data scelta viene passata alla API, che filtra server-side le prenotazioni del tenant;
- il link agli eventi dello stesso giorno apre `/admin/mobile/events?date=...`, senza passare tenant dal client;
- `Segna arrivata` registra solo `checked_in_at` dopo conferma esplicita;
- il check-in mobile non cambia stato, non crea clienti, non assegna tavoli e non invia messaggi;
- le altre azioni rapide restano prudenti: chiamata telefonica e passaggio a Nora Mobile con prompt operativo;
- se una parte secondaria dei dati non e disponibile, la pagina mostra il problema senza aprire dati cross-tenant o scorciatoie insicure.

## Tavoli Mobile / Sala Rapida

Stato: superficie mobile-ready V1 aggiunta.

Route:

- `/admin/mobile/tables`.

Obiettivo:

permettere al ristoratore di controllare la sala dal telefono senza aprire la planimetria desktop.

Cosa mostra:

- riepilogo tavoli totali, liberi, occupati, da controllare e prenotazioni senza tavolo;
- ricerca per tavolo, area, cliente e note;
- filtri rapidi: tutti, liberi, occupati, da controllare, senza tavolo;
- filtri per area;
- card tavolo leggibili con stato, area, capienza, prenotazione collegata, note importanti e segnali di attenzione;
- dettaglio bottom sheet con sintesi Nora, dati sala, prenotazione collegata, note e azioni prudenti.

Regole:

- la pagina legge una API admin server-side dedicata;
- il client non invia `restaurant_id`;
- il tenant viene risolto dalla sessione e dal ristorante attivo;
- `Tutti seduti` registra solo `fully_seated` e `fully_seated_at` dopo conferma esplicita;
- se il tavolo risulta libero/non attivo e senza prenotazione collegata, il segnale non viene forzato;
- la V1 non sposta tavoli, non assegna prenotazioni e non libera tavoli;
- le azioni rapide restano prudenti: aprire `Oggi` o passare a Nora Mobile con prompt operativo;
- la planimetria desktop resta il posto corretto per modifiche visuali, drag/drop e gestione avanzata.

## Sala Live Mobile / Priorita Servizio

Stato: superficie mobile-ready V1 aggiunta, con deep link operativi verso dettagli Oggi/Tavoli.

Route:

- `/admin/mobile/live`.

Obiettivo:

dare al ristoratore una lista breve delle priorita vive del servizio, senza aprire il cockpit desktop.

Cosa mostra:

- riepilogo priorita aperte, urgenze, tavoli occupati, tavoli liberi e lista attesa;
- ricerca per cliente, tavolo o nota;
- filtri rapidi: tutto, urgente, da seguire, promemoria;
- card priorita per tavoli occupati troppo a lungo, tavoli bloccati, prenotazioni senza tavolo, conferme mancanti, note cliente e lista attesa;
- dettaglio bottom sheet con spiegazione operativa, severita, link alla superficie corretta e prompt Nora;
- quando la priorita contiene un tavolo o una prenotazione reale, il link apre direttamente il dettaglio mobile corrispondente in `Tavoli` o `Oggi`.

Regole:

- la pagina legge una API admin server-side dedicata;
- il client non invia `restaurant_id`;
- il tenant viene risolto dalla sessione e dal ristorante attivo;
- la V1 non modifica tavoli, prenotazioni o clienti;
- le azioni rapide aprono `Tavoli`, `Oggi` o Nora Mobile;
- il focus su tavolo/prenotazione viene applicato solo dopo che la pagina target ha caricato dati tenant-scoped; se il record non e presente, non si apre nulla;
- il cockpit desktop resta il posto per analisi ampia, pannelli e viste dense.

## Eventi Mobile / Richieste E Preventivi

Stato: superficie mobile-ready V1 aggiunta.

Route:

- `/admin/mobile/events`.

Obiettivo:

permettere al ristoratore di controllare da telefono le richieste evento e preventivo senza aprire la board desktop.

Cosa mostra:

- riepilogo richieste totali, da richiamare, in lavorazione, confermate e passate da chiudere;
- selezione giorno rapida: oggi, domani o data specifica;
- ricerca per cliente, telefono, email, tipo evento e messaggio;
- filtri rapidi: tutte, da richiamare, in lavorazione, confermate, passate;
- riepilogo del giorno per aree e orari, con totale persone;
- card richiesta con cliente, tipo evento, data, ora, persone, stato, menu collegato quando presente e prossima azione;
- dettaglio bottom sheet con sintesi Nora, dati richiesta, menu/preventivo indicativo quando presente, dati mancanti, messaggio cliente e contatti rapidi.

Regole:

- la pagina legge una API admin server-side dedicata;
- il client non invia `restaurant_id`;
- il tenant viene risolto dalla sessione e dal ristorante attivo;
- menu e preventivo indicativo arrivano da `event_inquiries.meta`/dati collegati del tenant, non da testo inventato nel client;
- il filtro data viene applicato server-side sulla richiesta evento del tenant;
- il link alle prenotazioni dello stesso giorno apre `/admin/mobile/today?date=...`, senza passare tenant dal client;
- la V1 non cambia stato, non crea eventi, non prepara preventivi salvati e non invia messaggi;
- le azioni rapide restano prudenti: chiamata, WhatsApp, email o passaggio a Nora Mobile con prompt operativo;
- le schede evento e i preventivi restano governati dal modulo desktop/Event Quote finche non esiste un tool mobile confermato.

## Clienti Mobile / Rubrica Essenziale

Stato: superficie mobile-ready V1 aggiunta.

Route:

- `/admin/mobile/customers`.

Obiettivo:

permettere al ristoratore di trovare rapidamente un cliente da telefono, leggere contatti, note e storico essenziale, senza aprire la pagina desktop clienti.

Cosa mostra:

- riepilogo clienti caricati, clienti con storico, contatti mancanti e clienti con note;
- ricerca per nome, telefono, email, note e tag;
- filtri rapidi: tutti, con note, prossimi, contatto mancante, marketing;
- card cliente leggibili con nome, contatto principale, prossima prenotazione, storico, note e dati mancanti;
- dettaglio bottom sheet con contatti, storico essenziale, note, tag e azioni manuali;
- azioni prudenti: chiama, WhatsApp, email, chiedi a Nora, apri scheda desktop completa.

Regole:

- la pagina legge una API admin server-side dedicata;
- il client non invia `restaurant_id`;
- il tenant viene risolto dalla sessione e dal ristorante attivo;
- la V1 non crea clienti, non modifica dati, non invia messaggi e non salva memoria;
- contatto WhatsApp/email resta apertura manuale del canale, non invio automatico WePAX;
- Nora puo riassumere cosa ricordare prima di contattare il cliente, ma non inventa preferenze o storico;
- il prompt verso Nora non deve portare in query string note cliente, email o telefono completi.

## HACCP Mobile / Controlli Del Giorno

Stato: superficie mobile-ready V1 aggiunta.

Route:

- `/admin/mobile/haccp`.

Obiettivo:

permettere al ristoratore di controllare da telefono il quadro HACCP del giorno senza aprire la pagina desktop completa.

Cosa mostra:

- data operativa;
- riepilogo asset, controlli mancanti, criticita e risposte reparto;
- stato checklist apertura e chiusura;
- temperature asset con evidenza di mancanti e fuori range;
- pulizie del giorno con evidenza di mancanti o anomalie;
- dettaglio bottom sheet per temperatura o pulizia;
- azioni prudenti verso Nora Mobile o pagina HACCP completa.

Regole:

- la pagina legge una API admin server-side dedicata;
- il client non invia `restaurant_id`;
- il tenant viene risolto dalla sessione e dal ristorante attivo;
- la V1 non salva temperature, checklist, pulizie o invii reparto;
- le scritture restano nella pagina HACCP completa o in futuri tool reali confermati;
- Nora Mobile puo aiutare a decidere cosa controllare prima, ma non dichiara HACCP chiuso senza salvataggio reale.

## Servizio Mobile / Apertura E Chiusura

Stato: superficie mobile-ready V1 aggiunta, con issue operative cliccabili.

Route:

- `/admin/mobile/service`.

Obiettivo:

permettere al ristoratore di controllare da telefono cosa manca prima dell'apertura e cosa resta prima della chiusura, senza comprimere i wizard desktop.

Cosa mostra:

- data operativa;
- KPI rapidi su prenotazioni, coperti, tavoli occupati e cose da controllare;
- blocco `Preparare apertura` con prossima mossa e issue operative cliccabili;
- blocco `Chiudere turno` con prossima mossa e issue operative cliccabili;
- eventuale turno gia registrato e note servizio;
- link rapidi a Oggi, Tavoli, Sala live, HACCP e Nora Mobile;
- apertura diretta della superficie corretta per le issue: Oggi per prenotazioni, Tavoli per sala, HACCP con data e filtro per controlli mancanti o critici;
- apertura delle pagine complete di inizio/fine servizio quando serve salvare davvero.

Regole:

- la pagina legge una API admin server-side dedicata;
- il client non invia mai `restaurant_id`;
- il tenant viene risolto dalla sessione e dal ristorante attivo;
- la V1 non crea shift, non salva apertura, non salva chiusura e non scrive memoria;
- le issue sono calcolate server-side e non contengono `restaurant_id`;
- i salvataggi restano nei flussi completi `/admin/service/start` e `/admin/service/end` o in futuri tool reali confermati;
- Nora Mobile puo guidare la prossima mossa, ma non dichiara servizio aperto o chiuso senza prova di salvataggio reale.

## Nora Mobile

Nora Mobile è la shell mobile dedicata di Nora dentro WePAX.

Route attuale:

- `/admin/mobile/nora`.

Nora Mobile non è un secondo gestionale.

Nora Mobile è la destinazione principale dell’app installabile da telefono.

Deve essere una scorciatoia intelligente per:

- usare azioni Nora da telefono senza cercare pagine nel desktop;
- avviare una nuova prenotazione con una bozza guidata mobile, senza salvataggio automatico;
- avviare una nuova richiesta evento con una bozza guidata mobile, senza salvataggio automatico;
- iniziare un check-in/arrivo cliente da frase guidata, agendo solo quando il match e sicuro;
- chiedere priorita immediate durante il servizio;
- aggiornare o preparare segnali tavolo solo dentro flussi reali e prudenti;
- preparare briefing servizio, messaggi cliente e note operative senza inviare o salvare automaticamente;
- aprire l'accoglienza/check-in sulla superficie mobile `Oggi`;
- leggere lo stato del ristorante;
- vedere prenotazioni di oggi;
- controllare tavoli;
- preparare prenotazioni con conferma;
- modificare prenotazioni con conferma;
- cercare clienti;
- segnare check-in quando il flusso è sicuro;
- preparare messaggi;
- vedere richiami o telefonate da gestire;
- aprire pagine operative quando serve;
- guidare l’utente durante il servizio.

Nora Mobile deve usare le stesse regole del sistema principale.

Continuita conversazionale:

- Nora Mobile deve inviare al runtime assistant una sessione stabile e un filo conversazionale breve;
- il filo contiene ultimo messaggio, risposta Nora, intento, priorita e prossima mossa quando disponibili;
- risposte brevi del ristoratore come `ok`, `fallo`, `piu semplice`, `versione cliente` o `continua` devono restare agganciate al tema appena aperto;
- reset e pulizia della conversazione azzerano anche il filo mobile;
- il contesto `mobile_nora` e una sorgente reale del runtime, non deve essere trattato come `unknown`.
- il runtime server puo salvare una traccia breve dei turni recenti utili in `ops_memory_items`, sempre filtrata per ristorante attivo, per riprendere il filo dopo refresh o riapertura PWA;
- questa traccia non e una regola stabile del locale e Nora non deve dichiararla come salvataggio al ristoratore.

Non deve avere scorciatoie non autorizzate.

Non deve mostrare dati tecnici al ristoratore.

Non deve promettere azioni salvate se non sono state davvero salvate.

Quando Nora Mobile deve aprire una funzione operativa, la destinazione deve essere adatta al telefono.

Regola di navigazione mobile:

- aprire superfici mobile-ready quando esistono;
- non aprire automaticamente pagine desktop dense dentro la PWA mobile;
- non comprimere tabelle, pannelli laterali o dashboard desktop dentro il telefono;
- non duplicare in Nora le stesse liste di moduli gia presenti nel drawer o nel Mobile Hub;
- Hub, nav e Nora devono avere ruoli separati: Hub ingresso, nav spostamento, Nora lavoro operativo;
- conservare solo query operative validate sulle superfici mobile-ready, per esempio data HACCP/Servizio, filtro HACCP, prenotazione su Oggi, tavolo su Tavoli, richiesta su Eventi o cliente su Clienti;
- se la superficie mobile non esiste ancora, Nora deve restare nella shell mobile e guidare il ristoratore passo passo;
- nuova prenotazione da Nora Mobile usa una bozza locale con nome, telefono, data, ora, coperti, preferenze e note, poi Nora prepara il controllo successivo senza salvare;
- nuovo evento da Nora Mobile usa una bozza locale con cliente, contatto, data, ora, persone, area reale, menu evento reale, tipo evento, budget e note, poi Nora prepara il controllo successivo senza salvare;
- le azioni sensibili restano sempre confermate prima del salvataggio.

## Nora Mobile / Bozza Prenotazione

Stato: bozza guidata V1 con aree e orari reali aggiunta localmente.

Obiettivo:

permettere al ristoratore di raccogliere una nuova prenotazione da telefono senza aprire pagine desktop dense e senza fingere un salvataggio.

Cosa mostra:

- pannello `Bozza prenotazione` dentro Nora Mobile;
- campi per nome cliente, telefono, data, coperti, area, orario, tavolo/preferenza e note;
- aree selezionabili caricate dalle aree reali del ristorante;
- orari selezionabili caricati dagli slot reali del giorno, con disponibilita e prenotati/capienza;
- riepilogo leggibile dei dati raccolti;
- avviso sui dati essenziali mancanti;
- azione `Prepara con Nora` per chiedere la prossima mossa;
- azione `Apri Oggi` per controllare il quadro reale delle prenotazioni.

Regole:

- la bozza resta locale nel browser;
- legge solo opzioni operative tramite API admin mobile tenant-safe;
- il client passa solo la data e non passa `restaurant_id`;
- area e orario non sono testo libero: derivano da dati reali del ristorante;
- non scrive DB;
- non chiama API di creazione prenotazione;
- non crea clienti, prenotazioni, messaggi o preventivi;
- Nora puo indicare cosa manca e dove controllare, ma non deve dichiarare prenotazione creata;
- il salvataggio futuro richiedera tool mobile reale, tenant server-side, conferma e audit.

## Nora Mobile / Bozza Evento

Stato: bozza guidata V2 con aree, orari e menu reali aggiunta localmente.

Obiettivo:

permettere al ristoratore di raccogliere una richiesta evento da telefono senza aprire pagine desktop dense e senza fingere creazione di evento, preventivo o messaggio.

Cosa mostra:

- pannello `Bozza evento` dentro Nora Mobile;
- campi per cliente, contatto, data, ora, persone, area, menu, tipo evento, budget se noto e note;
- aree selezionabili caricate dalle aree reali del ristorante;
- orari selezionabili caricati dagli slot/fasce reali del ristorante, con disponibilita che considera prenotazioni confermate e richieste evento dello stesso giorno;
- menu selezionabili caricati dalla libreria `restaurant_event_menus` del ristorante;
- riepilogo leggibile dei dati raccolti;
- avviso sui dati essenziali mancanti;
- azione `Prepara con Nora` per chiedere la prossima mossa;
- azione `Apri Eventi` per controllare il quadro reale delle richieste evento nella data scelta.

Regole:

- la bozza resta locale nel browser;
- legge solo opzioni operative tramite API admin mobile tenant-safe;
- il client passa solo la data e non passa `restaurant_id`;
- area, orario e menu non sono testo libero: derivano da dati reali del ristorante;
- non scrive DB;
- non chiama API di creazione evento o preventivo;
- non crea clienti, richieste evento, preventivi o messaggi;
- Nora puo indicare cosa manca e dove controllare, ma non deve dichiarare evento o preventivo creato;
- il salvataggio futuro richiedera tool mobile reale, tenant server-side, conferma e audit.

## Nora Mobile Voice Runtime Bridge

Stato: chiuso e pushato.
Data chiusura: 2026-05-29.
Commit finale reale: `f37981f feat(mobile): bridge nora mobile voice runtime`.

Lo step `N.mobile.nora.voice-runtime-bridge.1` ha collegato Nora Mobile alla voce reale senza introdurre telefonia finta.

Risultato operativo:

- Nora Mobile non è più solo una shell statica;
- rimossa l’icona telefono non collegata a telefonata reale;
- rimossa l’icona emoji non utile;
- aggiunto microfono reale nella barra di input;
- riusato il runtime voce esistente in `lib/voice/localVoiceRuntime.ts`;
- supportato SpeechRecognition / webkitSpeechRecognition quando disponibile;
- trascrizione in italiano verso input Nora Mobile;
- input testuale reale;
- invio reale verso `/api/assistant_v7`;
- context con `source: "mobile_nora"`;
- `inputMode` coerente `text` / `voice`;
- header `x-restaurant-id` e `x-tenant-id`;
- fallback prudente se il microfono non è disponibile:
  `Il microfono non è disponibile su questo browser. Puoi scrivere a Nora.`;
- nessuna registrazione audio;
- nessun file audio salvato;
- nessuna nuova API;
- nessuna modifica DB;
- nessun cambio ruoli o permessi.

File consolidati:

- `app/admin/mobile/nora/page.tsx`;
- `app/admin/mobile/nora/useNoraMobileVoiceRuntime.ts`.

Prossimo step consigliato:

- `N.mobile.nora.voice-runtime-polish.2`, con verifica reale da telefono e rifinitura UX microfono.

## Nora Mobile Voice Controls / Spoken Replies / Reduce Mode

Stato: chiuso e pushato.
Data chiusura: 2026-05-29.
Commit reali:

- `519bb5e fix(mobile): refine nora voice controls`;
- `db947cd feat(mobile): add nora spoken replies and reduce mode`;
- `9008dc3 fix(mobile): improve nora speech recognition capture`.

Risultato operativo:

- ripristinato menu tre puntini in Nora Mobile;
- aggiunta possibilità di spegnere il microfono;
- aggiunta modalità `Solo lettura`;
- aggiunta modalità `Leggi e ascolta`;
- aggiunto comando `Ferma voce`;
- aggiunto comando `Riduci Nora`;
- Nora Mobile può rispondere a voce quando il browser/runtime lo consente;
- il microfono browser resta disponibile solo dove realmente supportato;
- test reale da browser mobile ha mostrato che la trascrizione voce non è affidabile su tutti i dispositivi/browser;
- quando il microfono non è disponibile, Nora deve restare chiara e far continuare l’utente in scrittura.

Decisione operativa:

- non introdurre ora registrazione audio lato server;
- non introdurre ora worker di trascrizione;
- non salvare audio;
- non promettere input vocale dove il browser non lo consente;
- mantenere la voce come funzione prudente e progressiva;
- portare il prossimo lavoro sulla base mobile installabile.

File consolidati:

- `app/admin/mobile/nora/page.tsx`;
- `app/admin/mobile/nora/useNoraMobileVoiceRuntime.ts`.

Prossimo step consigliato:

- `N.mobile.pwa.foundation.1`, per preparare WePAX Mobile come superficie installabile, prudente, login-safe e coerente con Mobile Hub / Nora Mobile.

## Brand mobile WePAX

Il blocco brand mobile è stato chiuso.

Il logo storico `public/brand/wepax-director-ai-new-logo.png` resta utile come immagine ampia di brand, ma non è adatto come logo piccolo da header mobile.

Per mobile/header sono stati preparati asset più puliti:

- simbolo WePAX centrato;
- wordmark WePAX orizzontale;
- resa più leggibile in spazi piccoli;
- nessun ritaglio brutto del logo completo;
- nessun effetto blocco nero pesante.

La testata mobile deve comunicare subito:

- identità WePAX;
- ristorante attivo;
- accesso rapido a Nora;
- contesto operativo chiaro.

## Nora Desktop Align

Il blocco Nora Desktop Align è stato chiuso.

Obiettivo raggiunto:

allineare Nora desktop alla nuova esperienza mobile senza trasformare il desktop in mobile.

Risultato operativo:

- shell desktop più chiara;
- chat body più leggero;
- controlli compatti;
- header meno rumoroso;
- maggiore coerenza con Nora Mobile;
- esperienza più pulita e meno “widget incollato”.

Nora desktop resta adatta al lavoro più ampio.

Nora mobile resta adatta al servizio rapido da telefono.

Le due esperienze devono sembrare sorelle, non due prodotti diversi.

## Differenza tra Mobile Hub e Nora Mobile

Mobile Hub è l’ingresso operativo rapido.

Nora Mobile è l’assistente operativo dentro quell’ingresso.

Mobile Hub risponde alla domanda:

dove devo andare subito?

Nora Mobile risponde alla domanda:

cosa devo fare adesso?

Ordine di maturazione aggiornato:

1. canonico mobile creato;
2. accessi, ruoli e inviti verificati;
3. Mobile Hub V0 creato;
4. card operative collegate;
5. brand header mobile rifinito;
6. Nora Mobile dedicata creata;
7. Nora desktop alleggerita e allineata;
8. prossime rifiniture: verifica reale da telefono e piccoli miglioramenti operativi;
9. solo dopo, nuove azioni assistite da Nora con conferma.

## Azioni sensibili

Ogni azione sensibile deve richiedere conferma chiara.

Esempi:

- creare prenotazione;
- modificare prenotazione;
- cancellare prenotazione;
- segnare no-show;
- cambiare tavolo;
- confermare evento;
- annullare evento;
- modificare prezzo;
- pubblicare menu;
- modificare allergeni;
- chiudere servizio;
- registrare non conformità HACCP;
- inviare messaggi a clienti o staff;
- cambiare disponibilità pubblica;
- archiviare dati operativi.

La conferma deve essere breve, leggibile e operativa.

Deve mostrare cosa succederà prima di salvare.

Nora non deve dichiarare che qualcosa è stato fatto se ha solo preparato una proposta.

## Sicurezza del ristorante attivo

Tutte le route admin devono restare sicure per il ristorante attivo.

Regole:

- il ristorante attivo va risolto lato sistema;
- nessuna scorciatoia non autorizzata;
- nessun dato di altri ristoranti;
- controlli permessi prima delle azioni;
- comportamento prudente se manca contesto;
- dati minimi necessari;
- nessun fallback che mostri dati di altri ristoranti;
- nessuna azione se il ristorante attivo non è verificato.

## Auth, ruoli e inviti

Prima di costruire Nora Mobile o Mobile Hub è stato necessario verificare il sistema accessi.

Il blocco accessi, team, ruoli e inviti è stato trattato nel documento:

- `docs/access-team-invites-audit.md`.

Risultato del blocco accessi:

- mappa ruoli centrale creata;
- ruoli DB supportati confermati;
- normalizzazioni locali duplicate ridotte;
- login allineato alla mappa centrale;
- scelta ristorante allineata alla mappa centrale;
- API team allineata alla mappa centrale;
- API inviti allineata alla mappa centrale;
- API members upsert allineata alla mappa centrale;
- director non introdotto come ruolo DB reale;
- waiter non introdotto come ruolo DB reale.

Ruoli tecnici attuali:

- owner;
- admin;
- manager;
- staff.

Alias operativi governati:

- titolare -> owner;
- proprietario -> owner;
- amministratore -> admin;
- direttore -> manager;
- responsabile -> manager;
- cameriere -> staff;
- sala -> staff;
- operatore -> staff.

Decisione prudente attuale:

- manager resta il ruolo tecnico per Direttore;
- staff resta il ruolo tecnico per personale operativo e sala;
- waiter e director possono restare parole operative o etichette UI, ma non ruoli DB finché non viene fatto un nuovo audit.

## Stato aggiornato al 2026-05-29

Blocco mobile canonico:

- creato;
- completato dopo correzione del documento iniziale troncato;
- ora riallineato al blocco Mobile Hub / Nora Mobile / Nora Desktop Align.

Blocco accessi:

- completato;
- documentato;
- pushato su main.

Mappa ruoli centrale:

- creata in `lib/auth/role-permissions.ts`;
- integrata in API team;
- integrata in inviti;
- integrata in members upsert;
- integrata nel login;
- integrata nella scelta ristorante.

Mobile Hub:

- creato in `/admin/mobile`;
- alleggerito per uso da telefono;
- reso indipendente dalla sidebar admin desktop;
- collegato alle principali aree operative;
- rifinito con header brand WePAX;
- mostra il ristorante attivo.

Nora Mobile:

- creata in `/admin/mobile/nora`;
- impostata come shell chat mobile chiara;
- dotata di avatar Nora;
- allineata al ristorante attivo;
- pensata come esperienza rapida da servizio.

Brand mobile:

- creati asset puliti per mobile/header;
- rifinito il wordmark WePAX;
- evitato uso del logo completo tagliato male negli spazi piccoli.

Nora desktop:

- allineata visivamente alla direzione mobile;
- chat body alleggerito;
- controlli header compattati;
- esperienza più coerente con Nora Mobile.

Controlli comunicati nel blocco:

- controlli mirati passati nei singoli step;
- git status clean;
- origin/main allineato.

Ultimi commit rilevanti del blocco mobile/Nora:

- `c226008 feat(mobile): add admin mobile hub`;
- `2413e4c fix(mobile): render mobile hub without admin sidebar`;
- `9f4b2da feat(mobile): add nora mobile shell`;
- `18564e3 fix(mobile): use optimized wepax wordmark image`;
- `d90c057 fix(nora): align desktop visual shell with mobile`;
- `4464b96 fix(nora): lighten desktop chat body`;
- `68e5993 fix(nora): compact desktop header controls`;
- `48a8977 fix(nora): refine desktop compact controls`.

Ultimo commit reale noto:

- `51c55ab feat(mobile): add shared navigation shell`.

## Registro Telefonate

Il Registro Telefonate resta un valore interno leggero.

Non procediamo ora con PBX proprietario o Asterisk.

Non procediamo ora con richiesta vocale pubblica cliente.

Motivo:

- il PBX è pesante rispetto al valore immediato;
- la richiesta vocale pubblica perde senso se il cliente deve comunque inserire nome, telefono e consenso;
- il form pubblico dà disponibilità, dati puliti e conferma immediata.

Il Registro Telefonate deve aiutare il ristoratore a gestire:

- chiamate ricevute;
- richiami da fare;
- note operative;
- collegamento a cliente o prenotazione;
- priorità;
- azione successiva.

## Richiami Mobile

Step chiuso localmente: `N.mobile.phone-calls.light-surface.1`.

Route mobile:

- `/admin/mobile/phone-calls`.

Decisione:

- da telefono non si apre piu la pagina desktop del Registro Telefonate;
- il Mobile Hub apre una superficie leggera chiamata `Richiami`;
- Nora Mobile puo portare a questa superficie quando la destinazione e il registro telefonate;
- la pagina mobile usa le API admin tenant-safe gia esistenti e non passa `restaurant_id` dal client;
- il registro resta interno: non e centralino, non e PBX, non e risposta telefonica Nora.

Cosa deve fare:

- mostrare richiami da controllare, perse ed eventi in chip semplici;
- cercare nome, numero o nota;
- aprire il dettaglio in bottom sheet;
- far richiamare con `tel:` quando il numero esiste;
- mostrare sintesi, dati mancanti, dati rilevati e trascrizione;
- permettere solo revisione prudente: risolto o ignorato con motivo dove serve;
- mandare il ristoratore a Nora Mobile per dettare una nota o farsi guidare.

Regola:

- se una funzione mobile non e pronta, Nora resta nella shell mobile e guida il ristoratore;
- se una superficie mobile-ready esiste, Nora puo aprirla;
- non introdurre registrazione audio server-side o telefonia cliente senza step dedicato.

## Pagina pubblica prenotazione / preventivo

La pagina pubblica resta prioritaria.

Deve essere migliorata non solo esteticamente, ma anche come esperienza e conversione.

Obiettivi:

- mobile-first reale;
- percorso più chiaro;
- meno attrito;
- disponibilità leggibile;
- richiesta evento/preventivo più elegante;
- nessuna sensazione da gestionale;
- tono da ristorante vero.

## Linguaggio

Tutti i testi visibili al ristoratore devono usare linguaggio operativo da ristorante.

Evitare termini tecnici.

Evitare:

- debug;
- builder;
- runtime;
- pipeline;
- modulo tecnico;
- endpoint;
- payload;
- tenant;
- refactor;
- spiegazioni da sviluppatore.

Nei file pubblici e nelle UI deve esserci solo testo utile all’utente finale.

Le spiegazioni tecniche restano in chat, nei commit o nei documenti interni quando servono.

## Strategia di avanzamento

Non rendere tutto mobile in un unico colpo.

Sequenza aggiornata:

1. canonico mobile creato;
2. audit accessi, ruoli e inviti chiuso;
3. mappa ruoli centrale creata e integrata;
4. Mobile Hub V0 creato;
5. card operative collegate alle pagine esistenti;
6. Nora Mobile dedicata creata;
7. brand header mobile rifinito;
8. Nora desktop allineata visivamente;
9. controlli compatti desktop rifiniti;
10. canonici riallineati al blocco chiuso;
11. prossima fase: prova reale da telefono e rifiniture leggere;
12. solo dopo, azioni assistite Nora più profonde con conferma.

## Prossimo blocco consigliato

Prossimo blocco consigliato:

`N.mobile.next.runtime-polish.1`

Obiettivo:

fare una rifinitura prudente dopo prova reale da telefono, senza introdurre nuove azioni sensibili.

Perimetro consigliato:

- provare `/admin/mobile` da telefono reale;
- provare `/admin/mobile/nora` da telefono reale;
- verificare leggibilità di header, card, pulsanti e spaziature;
- verificare che il ristorante attivo sia sempre chiaro;
- correggere solo piccoli attriti visivi o operativi;
- non aggiungere nuove API;
- non aggiungere nuove azioni automatiche;
- non modificare ruoli DB;
- non modificare permessi;
- non duplicare logica desktop;
- mantenere Nora sincera su ciò che può preparare e ciò che può salvare davvero.

Controlli consigliati per il blocco:

- `git diff --check`;
- lint mirato sui file toccati;
- `npm run typecheck`;
- `npm run build` solo quando il blocco è pronto.

## Cosa non fare ora

Non fare ora:

- PBX proprietario;
- Asterisk;
- richiesta vocale pubblica cliente;
- cambio ruoli DB;
- director come ruolo DB;
- waiter come ruolo DB;
- refactor massivo auth;
- sidebar mobile completa;
- permessi granulari su tutto in un colpo solo;
- nuove API sensibili non necessarie;
- riscrittura di settings;
- riscrittura di globals;
- invii automatici a clienti o staff;
- azioni Nora senza conferma;
- PWA pubblica non governata;
- scorciatoie fuori login.

## Criterio finale

WePAX Mobile deve aiutare il ristoratore durante il servizio.

Se una funzione mobile aumenta confusione, densità o rischio operativo, non va fatta in quella forma.

Se una funzione mobile rende più chiaro cosa guardare, cosa fare e cosa confermare, allora va nella direzione giusta.

## Identità ristorante su mobile

WePAX Mobile e Nora Mobile devono mostrare sempre il ristorante attivo.

Motivo:

un titolare, amministratore o manager può avere accesso a più ristoranti.

La UI mobile deve quindi rendere chiaro quale locale è collegato in quel momento, prima di qualunque azione operativa.

Questo vale soprattutto per:

- Mobile Hub;
- Nora Mobile;
- card Direttore;
- messaggi operativi;
- azioni assistite;
- conferme prima del salvataggio.

Regole:

- mostrare il nome del ristorante attivo nel Mobile Hub;
- mostrare il nome del ristorante attivo nella testata di Nora Mobile;
- mostrare il nome del ristorante attivo nelle conferme di azioni sensibili, quando serve;
- non mostrare UUID o dati tecnici;
- usare fallback prudente solo se il nome non è disponibile;
- se il ristorante attivo non è verificato, non permettere azioni sensibili;
- in futuro, se l’utente ha più ristoranti, prevedere cambio ristorante esplicito e confermato;
- non accettare scorciatoie che possano portare a dati di altri ristoranti.

Copy consigliato:

- “Solstitium · ristorante attivo”;
- “Nora · Solstitium”;
- “Stai lavorando su Solstitium”;
- “Tocca per cambiare ristorante” solo quando il cambio è davvero supportato.

## Nora Mobile come app installabile

Nora Mobile deve essere l’esperienza installabile da telefono.

Il sistema operativo WePAX completo resta pensato per desktop e PC.

Sul telefono non si installa il sistema operativo completo.

Sul telefono si installa Nora Mobile, con accesso alle sue funzioni operative in forma mobile.

Direzione attuale:

- PWA installabile;
- icona WePAX/Nora;
- theme color coerente con palette mobile proprietaria;
- splash screen pulito;
- ingresso diretto da `/admin/mobile/nora`;
- Mobile Hub disponibile come ponte interno su `/admin/mobile`;
- nessuna scorciatoia pubblica non governata;
- accesso sempre vincolato a login, membership, ruolo e ristorante attivo;
- nessun service worker;
- nessuna cache offline;
- nessuna promessa da app nativa;
- nessuna apertura automatica di pagine desktop dentro la shell mobile.

Regola:

l’icona sul telefono non equivale a permesso permanente.

Se un manager perde accesso al ristorante, l’app può restare installata sul telefono, ma l’accesso ai dati deve essere negato.

Blocchi futuri consigliati:

- `N.mobile.pwa.nora-entry-mobile-guard.2`
- `N.mobile.pwa.install-instructions.2`
- `N.mobile.access.revoke.audit.1`
- `N.mobile.access.revoke.hardening.1`

## PWA Foundation / Nora Mobile Entry

Stato: chiuso lato fondazione tecnica e in rifinitura verso ingresso Nora.

Data aggiornamento: 2026-05-29.

Commit foundation reale:

- `04429f5 feat(mobile): add installable pwa foundation`.

Step collegato:

- `N.mobile.pwa.foundation.1`;
- `N.mobile.pwa.nora-entry-mobile-guard.2`.

Risultato fondazione:

- `app/layout.tsx` dichiara manifest, Apple Web App, icone e theme color;
- `app/manifest.ts` genera `/manifest.webmanifest`;
- la PWA usa `display: standalone`;
- nessun service worker;
- nessuna cache offline;
- nessuna nuova API;
- nessuna modifica DB;
- nessun cambio ruoli;
- nessuna scorciatoia fuori login.

Correzione canonica:

la PWA mobile non deve installare il sistema operativo WePAX completo.

La PWA mobile deve aprire Nora Mobile.

Regola finale:

- desktop e PC: WePAX sistema operativo completo;
- telefono: Nora Mobile installabile;
- Mobile Hub: pagina ponte interna;
- funzioni operative: solo superfici mobile-ready o guida dentro Nora;
- nessuna apertura automatica di pagine desktop dense nella PWA mobile;
- nessuna promessa offline o app nativa se non esiste davvero.

Comportamento atteso:

quando Nora Mobile riceve una destinazione desktop non ancora ottimizzata per telefono, deve restare dentro Nora e guidare il ristoratore.

Copy operativo ammesso:

“Da telefono ti tengo su Nora, così non apro una schermata desktop poco comoda. Posso guidarti qui, passo passo.”

Questo messaggio è ammesso perché spiega il limite operativo senza usare termini tecnici.

## Nora Mobile Install Instructions

Stato: chiuso e pushato.

Data chiusura: 2026-05-30.

Commit finale reale:

- `037b1d3 feat(mobile): add nora install instructions`.

Step chiuso:

- `N.mobile.pwa.install-instructions.2`.

Risultato operativo:

- Nora Mobile espone nel menu tre puntini la voce “Aggiungi Nora al telefono”;
- la voce apre un pannello interno alla shell mobile;
- il pannello spiega come aggiungere Nora alla schermata Home;
- su iPhone indica Safari, Condividi e “Aggiungi a schermata Home”;
- su Android indica Chrome, menu e “Installa app” o “Aggiungi a schermata Home”;
- il testo non parla di PWA, service worker, cache, app nativa o termini tecnici;
- il testo chiarisce che Nora resta protetta e richiede accesso al locale e connessione;
- nessuna nuova API;
- nessun DB;
- nessun cambio ruoli;
- nessuna scorciatoia fuori login;
- nessuna promessa offline.

Regola confermata:

sul telefono non si installa il sistema operativo completo WePAX.

Sul telefono si aggiunge Nora Mobile.

Copy operativo approvato:

- “Aggiungi Nora al telefono”
- “Così apri Nora dalla schermata Home, senza cercare ogni volta il sito.”
- “Nora resta protetta: per usarla servono accesso al locale e connessione.”

Prossimo step consigliato:

- verificare da telefono reale che la voce sia chiara e leggibile;
- provare aggiunta a schermata Home su iPhone/Safari e Android/Chrome;
- solo dopo valutare una prima superficie mobile-ready collegata da Nora.

## Director Cards come messaggi Nora Mobile

Le card Direttore su mobile non devono sembrare pannelli da dashboard compressi.

Su Nora Mobile devono poter arrivare come messaggi operativi.

Esempio:

Nora

Sala quasi piena

Hai 54 coperti su 60 disponibili.

Alle 20:30 hai 3 prenotazioni ravvicinate e 1 tavolo da liberare.

Ti consiglio:

1. bloccare nuove prenotazioni online dopo le 20:15;
2. spostare eventuali richieste alle 21:15;
3. avvisare la sala di preparare Tavolo 12 e Tavolo 14.

Azioni:

- Mostra dettagli
- Applica suggerimento

Regole:

- prima fase in lettura;
- nessuna azione automatica senza conferma;
- messaggi brevi;
- linguaggio da ristoratore;
- spiegazione concreta del rischio;
- pulsanti chiari;
- conferma obbligatoria per azioni sensibili;
- sempre legato al ristorante attivo.

Blocco futuro consigliato:

`N.mobile.director.cards.1`

## Nora Mobile Final Presence Gate V1 - 2026-07-02
- Step collegato: `N.nora.final-presence-gate.v1`.
- Le risposte Nora in mobile ereditano il gate finale di presenza applicato in `buildReply`.
- Effetto visibile: meno chiusure generiche da assistente quando la risposta contiene gia una mossa operativa utile.
- Vincoli mobile invariati: nessun salvataggio finto, nessun invio finto, nessun `restaurant_id` client-side, nessuna apertura di funzioni non reali.

## Nora Mobile Situational Stance V1 - 2026-07-02
- Step collegato: `N.nora.situational-stance.v1`.
- Anche da mobile Nora eredita la postura situazionale del runtime: servizio urgente, tool-first, riparazione critica, analisi o apprendimento.
- Vincoli invariati: mobile apre solo superfici reali o guida dentro Nora; nessun salvataggio/invio finto.

## Nora Mobile Collaborative Voice Stance Binding V1 - 2026-07-02
- Step collegato: `N.nora.collaborative-voice-stance-binding.v1`.
- Da mobile, la voce di Nora eredita direttamente la postura situazionale: comando reale, servizio urgente, critica, analisi o apprendimento non restano solo meta tecnici.
- Vincoli invariati: nessun salvataggio/invio finto, nessun tool inventato, nessuna pagina mobile non reale promessa.

## Nora Mobile Rehearsal Suite Core V1 - 2026-07-02
- Step collegato: `N.nora.rehearsal-suite-core.v1`.
- Nora Mobile eredita la stessa suite di regressione del runtime: continuita, postura, voce, qualita, risposta umana e presenza finale.
- Effetto pratico: una critica dal telefono come `Nora non capisce` o `non ha risolto` deve attivare riparazione concreta, non una risposta generica.
- Vincoli invariati: mobile apre solo superfici reali o guida dentro Nora; nessun salvataggio/invio finto, nessun tool inventato, nessun `restaurant_id` client-side.

## Nora Mobile Rehearsal Suite Expanded V1 - 2026-07-03
- Step collegato: `N.nora.rehearsal-suite-expanded.v1`.
- Da mobile Nora eredita la suite estesa: 25 pilastri e 150 controlli su memoria, fonti, data-first, decisioni, apprendistato ristorante e temi regolati.
- Effetto pratico: richieste naturali da telefono su staff, servizio, HACCP, eventi, memoria o fonti devono restare operative e prudenti, senza fingere salvataggi, invii, conferme o strumenti non presenti.
- Vincoli invariati: mobile apre solo superfici reali o guida dentro Nora; nessun `restaurant_id` client-side, nessuna action sensibile senza conferma.

## Nora Mobile Intent Domain Guard V1 - 2026-07-03
- Step collegato: `N.mobile.nora.intent-domain-guard.v1`.
- Se il ristoratore scrive da telefono una frase come `mi aggiungi William presente oggi` o `mi segni presente oggi William, dalle 17 alle 02`, Nora Mobile la tratta come presenza staff/turno, non come prenotazione cliente.
- Nora prepara l'intake corretto: per staff prende nome/giorno/fascia quando presenti e chiede solo ruolo/reparto se manca; per prenotazioni chiede ora, coperti e telefono solo quando il dominio e davvero prenotazione.
- Il salvataggio prenotazione da mobile resta bloccato finche non esiste un writer mobile tenant-safe con conferma e audit.

## Aggiornamento 2026-07-05 - Nora Mobile / Gerarchia Intenti

- Nora Mobile segue la gerarchia unica degli intenti descritta in `docs/nora-operating-contract.md`.
- Un comando operativo chiaro dato da telefono vince su chip selezionati, pagina aperta, flow precedente e memoria recente.
- Esempio: `mi segni presente oggi William, dalle 17 alle 02` deve essere letto come presenza staff, non come nuova prenotazione o evento solo perche il contesto precedente era quello.
- La continuita resta utile per `ok`, `continua`, `fallo`, `versione cliente` e correzioni, ma solo quando il messaggio non apre un dominio operativo nuovo.

## Aggiornamento 2026-07-06 - Presenza staff da Nora Mobile

Nora Mobile puo preparare una presenza staff da comando naturale e salvarla solo dopo conferma esplicita. Il flusso corretto e: comando del ristoratore, riepilogo Nora, conferma, scrittura server-side su turno e presenza reale. Se il comando non ha dati univoci, Nora resta nella shell mobile e chiede il dato mancante invece di aprire pagine desktop dense o fingere salvataggi.
