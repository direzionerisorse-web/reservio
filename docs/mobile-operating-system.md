# WePAX Mobile Operating System

Stato: canonico operativo
Area: WePAX Mobile / Nora Mobile
Ultimo aggiornamento: 2026-05-28
Repository: MasterPro-73/reservio
Branch: main

## Scopo

Questo documento definisce la direzione mobile di WePAX.

WePAX non deve essere solo una piattaforma desktop adattata male al telefono.

WePAX deve funzionare bene sia da desktop sia da mobile, con logiche diverse quando serve.

Desktop e mobile devono usare lo stesso ristorante, gli stessi permessi, le stesse API tenant-safe e gli stessi dati reali.

Il mobile non deve duplicare il sistema.

Il mobile deve rendere più rapido il lavoro durante il servizio.

## Visione prodotto

WePAX desktop è il ponte di comando.

WePAX mobile è lo strumento operativo da sala.

Nora mobile è il direttore tascabile.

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

Il tema scuro va bene.

Il tema scuro deve però avere contrasto operativo forte.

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

In futuro può essere creata una sezione mobile dedicata.

Possibili route:

- /admin/mobile
- /m

Il Mobile Hub può contenere:

- Oggi
- Prenotazioni
- Tavoli
- Nora
- Eventi
- HACCP
- Richiami / Telefonate

Il Mobile Hub non deve sostituire il desktop.

Deve essere l’ingresso rapido per chi lavora dal telefono.

## Nora Mobile

Nora Mobile deve essere una shell mobile separata, simile a una chat operativa, ma dentro WePAX.

Possibili route:

- /admin/mobile/nora
- /m/nora

Nora Mobile non deve essere un secondo gestionale.

Deve essere una scorciatoia intelligente per:

- leggere lo stato del ristorante;
- vedere prenotazioni di oggi;
- controllare tavoli;
- creare prenotazioni con conferma;
- modificare prenotazioni con conferma;
- cercare clienti;
- segnare check-in;
- preparare messaggi;
- vedere richiami o telefonate da gestire;
- aprire pagine operative quando serve;
- guidare l’utente durante il servizio.

Nora Mobile deve usare le stesse API e gli stessi permessi del sistema principale.

Non deve avere scorciatoie non autorizzate.

Non deve accettare restaurant_id dal client per operazioni admin sensibili.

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
- registrare non conformità HACCP.

La conferma deve essere breve, leggibile e operativa.

Deve mostrare cosa succederà prima di salvare.

## Tenant safety

Tutte le route admin devono restare tenant-safe.

Regole:

- restaurant_id lato server quando serve;
- nessun restaurant_id accettato dal client nelle API admin sensibili;
- nessun cross-tenant leak;
- controlli permessi prima delle azioni;
- fail-closed;
- dati minimi necessari;
- nessun fallback che mostri dati di altri ristoranti;
- nessuna azione se il ristorante attivo non è verificato.

## Auth, ruoli e inviti

Prima di costruire Nora Mobile o Mobile Hub va verificato il sistema accessi.

Domande da chiudere:

- ogni persona accede con email e password propria?
- il titolare invita i membri?
- esiste un flusso invito completo?
- come viene accettato un invito?
- restaurant_members usa auth_user_id, user_id o entrambi?
- user_settings.active_restaurant_id è ancora usato?
- come viene scelto il ristorante attivo se un utente appartiene a più ristoranti?
- quali ruoli sono realmente supportati dalle API?
- quali ruoli sono visibili nella UI?
- ci sono ruoli dichiarati ma non accettati dalle API?
- quali permessi ha ciascun ruolo?

I ruoli non vanno inventati.

Prima si verifica il repo reale.

Poi si decide la mappa ruoli definitiva.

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

## Pagina pubblica prenotazione / preventivo

La pagina pubblica resta prioritaria.

Deve essere migliorata non solo esteticamente, ma anche come esperienza e conversione.

Obiettivi:

- mobile-first reale;
- percorso più chiaro;
- meno attrito;
- disponibilità leggibile;
- conferma chiara;
- privacy e marketing comprensibili;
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
- step successivo;
- spiegazioni da sviluppatore.

Nei file pubblici e nelle UI deve esserci solo testo utile all’utente finale.

Le spiegazioni tecniche restano in chat, nei commit o nei documenti tecnici interni quando servono.

## Strategia di avanzamento

Non rendere tutto mobile in un unico colpo.

Sequenza consigliata:

1. creare questo canonico;
2. fare audit accessi, ruoli e inviti;
3. scegliere una prima pagina operativa mobile;
4. applicare patch minima;
5. controllare lint, typecheck e build quando serve;
6. verificare runtime reale;
7. preparare riepilogo per Codex quando torna operativo.

## Primo blocco dopo questo canonico

Prossimo step consigliato:

N.access.team.invites.audit.1 — Verifica accessi, ruoli e inviti.

Obiettivo:

capire e documentare come titolare, direttore, admin, manager, staff e cameriere accedono davvero a WePAX.

Non patchare ruoli prima dell’audit.

Non inventare flussi auth.

Non rompere login esistente.
