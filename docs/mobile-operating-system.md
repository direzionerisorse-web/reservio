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

Route consigliata per il primo blocco:

- /admin/mobile.

Route alternative da valutare solo dopo:

- /m;
- /m/nora.

Per ora la scelta più prudente è partire da /admin/mobile, perché resta dentro l’area admin esistente, usa lo stesso login e non apre scorciatoie pubbliche.

Il Mobile Hub può contenere:

- Oggi;
- Prenotazioni;
- Tavoli;
- Nora;
- Eventi;
- HACCP;
- Richiami / Telefonate;
- Servizio.

Il Mobile Hub non deve sostituire il desktop.

Deve essere l’ingresso rapido per chi lavora dal telefono.

## Mobile Hub V0

Il primo runtime mobile non deve essere Nora completa.

Il primo runtime mobile consigliato è un Mobile Hub V0 leggero.

Obiettivo:

dare al ristoratore e allo staff un ingresso rapido, leggibile e operativo da telefono.

Il Mobile Hub V0 deve fare poche cose e farle bene:

- mostrare card grandi;
- aprire pagine già esistenti;
- evitare funzioni nuove non ancora governate;
- non duplicare logica;
- non introdurre nuove API;
- non accettare restaurant_id dal client;
- rispettare il login esistente;
- restare dentro i permessi già governati.

Card consigliate per V0:

- Oggi;
- Prenotazioni;
- Tavoli;
- Nora;
- Richiami;
- Eventi;
- HACCP;
- Servizio.

Per V0 le card possono essere semplici collegamenti a pagine esistenti.

Esempi:

- Prenotazioni -> /admin/prenotazioni oppure /admin/reservations/oggi;
- Tavoli -> /admin/tables/advanced-page;
- Cockpit / Oggi -> /admin/cockpit-live;
- Richiami -> /admin/phone-calls;
- Eventi -> /admin/events;
- HACCP -> /admin/haccp;
- Inizio servizio -> /admin/service/start;
- Fine servizio -> /admin/service/end.

Nora può comparire come card, ma la sua esperienza mobile dedicata va costruita in un blocco successivo.

## Nora Mobile

Nora Mobile deve essere una shell mobile separata, simile a una chat operativa, ma dentro WePAX.

Possibili route future:

- /admin/mobile/nora;
- /m/nora.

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

## Differenza tra Mobile Hub e Nora Mobile

Mobile Hub è l’ingresso operativo rapido.

Nora Mobile è l’assistente operativo dentro quell’ingresso.

Mobile Hub risponde alla domanda:

dove devo andare subito?

Nora Mobile risponde alla domanda:

cosa devo fare adesso?

Per questo ordine consigliato:

1. Mobile Hub V0;
2. accessi rapidi alle pagine esistenti;
3. prima card Nora;
4. poi shell Nora Mobile dedicata;
5. poi azioni assistite da Nora con conferma.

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

Prima di costruire Nora Mobile o Mobile Hub è stato necessario verificare il sistema accessi.

Il blocco accessi, team, ruoli e inviti è stato trattato nel documento:

- docs/access-team-invites-audit.md.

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

## Stato tecnico aggiornato al 2026-05-28

Blocco mobile canonico:

- creato;
- completato dopo correzione del documento iniziale troncato.

Blocco accessi:

- completato;
- documentato;
- pushato su main.

Mappa ruoli centrale:

- creata in lib/auth/role-permissions.ts;
- integrata in API team;
- integrata in inviti;
- integrata in members upsert;
- integrata nel login;
- integrata nella scelta ristorante.

Controlli comunicati:

- npm run typecheck verde;
- npm run build verde;
- git status clean;
- origin/main allineato.

Ultimi commit rilevanti:

- 2623fcb feat(auth): add central role permission map;
- 68e51cc fix(auth): normalize team api roles;
- e4987bc fix(auth): normalize join invite roles;
- 332fbc6 fix(auth): normalize member upsert roles;
- 4264281 fix(auth): use central login role mapping;
- f717924 fix(auth): use central restaurant selection role mapping;
- 456343f docs(access): record central role map integration.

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

Sequenza consigliata aggiornata:

1. creare canonico mobile;
2. fare audit accessi, ruoli e inviti;
3. creare e integrare mappa ruoli centrale;
4. registrare lo stato nei documenti;
5. creare Mobile Hub V0;
6. collegare card a pagine operative esistenti;
7. verificare mobile reale da telefono;
8. solo dopo costruire Nora Mobile dedicata;
9. poi introdurre azioni assistite da Nora con conferma;
10. preparare riepilogo per Codex quando torna operativo.

## Prossimo blocco consigliato

Prossimo step consigliato:

N.mobile.hub.v0

Obiettivo:

creare un ingresso mobile leggero in /admin/mobile, senza introdurre nuove API e senza duplicare il sistema.

Perimetro consigliato:

- nuova pagina /admin/mobile;
- card grandi e leggibili;
- link verso pagine esistenti;
- nessuna nuova logica sensibile;
- nessuna modifica a Nora runtime;
- nessuna modifica a permessi DB;
- nessuna modifica a settings;
- nessuna modifica a globals salvo necessità reale e dedicata;
- niente restaurant_id passato dal client;
- nessuna scorciatoia non autorizzata.

Card minime consigliate:

- Oggi;
- Prenotazioni;
- Tavoli;
- Nora;
- Richiami;
- Eventi;
- HACCP;
- Servizio.

Controlli consigliati per il blocco:

- git diff --check;
- lint mirato sulla nuova pagina;
- npm run typecheck;
- npm run build se il blocco è pronto.

## Cosa non fare ora

Non fare ora:

- Nora Mobile completa;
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
- riscrittura di globals.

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
- non accettare restaurant_id dal client per operazioni admin sensibili.

Copy consigliato:

- “Solstitium · ristorante attivo”;
- “Nora · Solstitium”;
- “Stai lavorando su Solstitium”;
- “Tocca per cambiare ristorante” solo quando il cambio è davvero supportato.

Step futuro consigliato:

```txt
N.mobile.identity.restaurant-context.runtime.1
```

Obiettivo runtime:

- leggere il nome del ristorante attivo dal contesto già esistente;
- mostrarlo in /admin/mobile;
- mostrarlo in /admin/mobile/nora;
- mostrarlo nelle conferme operative quando l’azione può impattare un locale specifico;
- usare fallback “ristorante attivo” se il nome non è disponibile;
- non creare nuove API se il dato è già disponibile lato store/context;
- non introdurre azioni sensibili nuove;
- mantenere comportamento tenant-safe e fail-closed.

## Nora Mobile come app installabile

WePAX Mobile deve poter evolvere in esperienza installabile da telefono.

Direzione consigliata:

- PWA installabile;
- icona WePAX/Nora;
- theme color coerente con palette mobile proprietaria;
- splash screen pulito;
- ingresso consigliato da /admin/mobile;
- nessuna scorciatoia pubblica non governata;
- accesso sempre vincolato a login, membership, ruolo e ristorante attivo.

Regola:

l’icona sul telefono non equivale a permesso permanente.

Se un manager perde accesso al ristorante, l’app può restare installata sul telefono, ma l’accesso ai dati deve essere negato.

Step futuri consigliati:

```txt
N.mobile.pwa.install.1
N.mobile.access.revoke.audit.1
N.mobile.access.revoke.hardening.1
```

## Director Cards come messaggi Nora Mobile

Le card Direttore su mobile non devono sembrare pannelli da dashboard compressi.

Su Nora Mobile devono poter arrivare come messaggi operativi.

Esempio:

```txt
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
```

Regole:

- prima fase read-only;
- nessuna azione automatica senza conferma;
- messaggi brevi;
- linguaggio da ristoratore;
- spiegazione concreta del rischio;
- pulsanti chiari;
- conferma obbligatoria per azioni sensibili;
- sempre tenant-safe;
- sempre legato al ristorante attivo.

Step futuro consigliato:

```txt
N.mobile.director.cards.1
```
