# WePAX Mobile Operating System

Stato: canonico operativo
Area: WePAX Mobile / Nora Mobile / Nora Desktop
Ultimo aggiornamento: 2026-05-29
Repository: MasterPro-73/reservio
Branch: main

## Scopo

Questo documento definisce la direzione mobile di WePAX.

WePAX non deve essere solo una piattaforma desktop adattata male al telefono.

WePAX deve funzionare bene sia da desktop sia da mobile, con logiche diverse quando serve.

Desktop e mobile devono usare lo stesso ristorante, gli stessi permessi, le stesse API sicure e gli stessi dati reali.

Il mobile non deve duplicare il sistema.

Il mobile deve rendere più rapido il lavoro durante il servizio.

## Visione prodotto

WePAX desktop è il ponte di comando.

WePAX mobile è lo strumento operativo da sala.

Nora mobile è il direttore tascabile.

Il desktop resta il posto giusto per lavoro ampio, controllo, configurazioni, tabelle, storico e gestione completa.

Il mobile deve servire quando il ristoratore o lo staff sono in movimento, hanno poco tempo e devono capire subito cosa guardare, cosa aprire e cosa confermare.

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

Il Mobile Hub è l’ingresso rapido da telefono.

Route attuale:

- `/admin/mobile`.

La scelta prudente è restare dentro l’area admin esistente, usare lo stesso login e non aprire scorciatoie pubbliche.

Il Mobile Hub contiene accessi rapidi verso aree operative già governate.

Può contenere:

- Oggi;
- Prenotazioni;
- Tavoli;
- Nora;
- Eventi;
- HACCP;
- Richiami / Telefonate;
- Servizio.

Il Mobile Hub non sostituisce il desktop.

Deve essere l’ingresso rapido per chi lavora dal telefono.

## Mobile Hub V0

Il Mobile Hub V0 è stato creato e chiuso.

Obiettivo raggiunto:

dare al ristoratore e allo staff un ingresso rapido, leggibile e operativo da telefono.

Il Mobile Hub V0 deve continuare a fare poche cose e farle bene:

- mostrare card grandi;
- aprire pagine già esistenti;
- evitare funzioni nuove non ancora governate;
- non duplicare logica;
- non introdurre scorciatoie sensibili;
- rispettare il login esistente;
- restare dentro i permessi già governati;
- mostrare il ristorante attivo;
- non mostrare UUID o dati tecnici;
- non confondere il ristoratore con voci non pronte.

Card operative del primo blocco:

- Oggi;
- Prenotazioni;
- Tavoli;
- Nora;
- Richiami;
- Eventi;
- HACCP;
- Servizio.

Per il primo blocco le card restano collegamenti rapidi a pagine esistenti o aree operative già presenti.

Esempi:

- Prenotazioni -> `/admin/prenotazioni`;
- Tavoli -> `/admin/tables/advanced-page`;
- Cockpit / Oggi -> `/admin/cockpit-live`;
- Richiami -> `/admin/phone-calls`;
- Eventi -> `/admin/events`;
- HACCP -> `/admin/haccp`;
- Inizio servizio -> `/admin/service/start`;
- Fine servizio -> `/admin/service/end`;
- Nora -> `/admin/mobile/nora`.

## Nora Mobile

Nora Mobile è la shell mobile dedicata di Nora dentro WePAX.

Route attuale:

- `/admin/mobile/nora`.

Nora Mobile non è un secondo gestionale.

Deve essere una scorciatoia intelligente per:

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

Non deve avere scorciatoie non autorizzate.

Non deve mostrare dati tecnici al ristoratore.

Non deve promettere azioni salvate se non sono state davvero salvate.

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

- `48a8977 fix(nora): refine desktop compact controls`.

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

WePAX Mobile deve poter evolvere in esperienza installabile da telefono.

Direzione consigliata futura:

- PWA installabile;
- icona WePAX/Nora;
- theme color coerente con palette mobile proprietaria;
- splash screen pulito;
- ingresso consigliato da `/admin/mobile`;
- nessuna scorciatoia pubblica non governata;
- accesso sempre vincolato a login, membership, ruolo e ristorante attivo.

Regola:

l’icona sul telefono non equivale a permesso permanente.

Se un manager perde accesso al ristorante, l’app può restare installata sul telefono, ma l’accesso ai dati deve essere negato.

Blocchi futuri consigliati:

- `N.mobile.pwa.install.1`
- `N.mobile.access.revoke.audit.1`
- `N.mobile.access.revoke.hardening.1`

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
