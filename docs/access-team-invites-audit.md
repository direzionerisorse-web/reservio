# Accessi, Team, Ruoli e Inviti

Stato: audit operativo
Area: WePAX Accessi / Team / Permessi
Ultimo aggiornamento: 2026-05-28
Repository: MasterPro-73/reservio
Branch: main

## Scopo

Questo documento fotografa lo stato reale del sistema accessi, team, ruoli e inviti di WePAX.

Serve a decidere con ordine come dare accesso al personale senza aprire tutto il sistema a tutti.

Regola principale:

prima capire, poi decidere, poi patchare.

Non vanno inventati ruoli o permessi se il repository non li supporta davvero.

Non va rotto il login esistente.

Non va aperto nessun dato tra ristoranti diversi.

## Stato repo verificato

Ultimo stato locale comunicato:

- main pulito;
- origin/main allineato;
- typecheck verde;
- build verde;
- ultimo commit noto del blocco ruoli: f717924 fix(auth): use central restaurant selection role mapping.

Nota storica:

il primo canonico mobile risultava troncato nel repo ed è stato completato con commit correttivo insieme al blocco documentale accessi.

## File verificati

File principali verificati:

- app/admin/settings/page.tsx;
- app/api/admin/members/upsert/route.ts;
- app/api/join/accept/route.ts;
- app/api/team/route.ts;
- app/join/page.tsx;
- app/login/pageInner.tsx;
- app/admin/select-restaurant/page.tsx;
- app/admin/layout.tsx;
- components/AdminSidebar.tsx;
- lib/auth/role-permissions.ts;
- docs/mobile-operating-system.md.

## Stato reale ruoli

La pagina impostazioni dichiarava storicamente questi ruoli:

- owner;
- director;
- manager;
- admin;
- staff;
- waiter.

Le API principali sono state riallineate alla mappa centrale ruoli.

I ruoli DB supportati restano:

- owner;
- admin;
- manager;
- staff.

Quindi la decisione prudente attuale è:

- director non viene introdotto come ruolo DB reale;
- direttore viene trattato come manager;
- waiter non viene introdotto come ruolo DB reale;
- cameriere, sala e operatore vengono trattati come staff;
- eventuali profili più fini per sala/reparto verranno valutati più avanti senza rompere i ruoli DB.

## Problema principale

Non conviene costruire Nora Mobile, una sidebar filtrata o permessi complessi finché i ruoli non sono governati da una fonte centrale.

Il rischio è creare una UI che mostra ruoli o accessi che poi il backend non salva, non riconosce o normalizza in modo diverso.

Il rischio pratico è questo:

- il titolare sceglie un ruolo in UI;
- il backend lo trasforma in un altro ruolo;
- il personale entra con permessi non chiari;
- Nora o la sidebar mostrano funzioni incoerenti;
- le API restano non protette o protette con ruoli diversi;
- il sistema diventa difficile da governare.

## Flusso invito reale

Esiste un flusso invito reale.

La pagina pubblica di accettazione è:

- app/join/page.tsx.

Il backend di accettazione è:

- app/api/join/accept/route.ts.

Il flusso attuale è:

1. il link contiene un token;
2. la pagina legge il token dall’URL;
3. la pagina chiama /api/join/accept;
4. se l’utente non è loggato, viene mandato al login;
5. dopo il login può riaprire o continuare il link;
6. il backend controlla il token in restaurant_member_invites;
7. il backend controlla stato invito e scadenza;
8. il backend verifica la sessione Supabase;
9. il backend controlla che l’email invitata coincida con l’utente loggato;
10. il backend crea o aggiorna restaurant_members;
11. il membro viene collegato con auth_user_id e user_id;
12. l’invito viene segnato come accettato.

Questo flusso va preservato.

## Tabelle coinvolte

Tabelle coinvolte o richiamate dal codice:

- restaurant_members;
- restaurant_member_invites.

Campi importanti usati dal flusso invito:

- restaurant_id;
- full_name;
- email;
- role;
- phone;
- telegram_chat_id;
- token;
- status;
- expires_at;
- accepted_at;
- accepted_auth_user_id.

Campi importanti usati su restaurant_members:

- restaurant_id;
- auth_user_id;
- user_id;
- role;
- email;
- full_name;
- phone;
- telegram_chat_id.

## Regola identità

Ogni persona che accede a WePAX deve avere un proprio account.

Non bisogna condividere un unico accesso tra camerieri, staff o responsabili.

Motivi:

- tracciabilità;
- sicurezza;
- responsabilità sulle azioni;
- permessi differenziati;
- audit futuro;
- protezione dati clienti;
- riduzione errori durante il servizio.

## Regola ristorante attivo

Un utente può appartenere a uno o più ristoranti.

Il sistema deve sempre sapere quale ristorante è attivo prima di mostrare o modificare dati.

Regole:

- lato admin non fidarsi del solo client;
- risolvere il ristorante lato server quando serve;
- verificare membership reale;
- impedire accesso se manca ristorante attivo;
- nessun dato cross-tenant;
- nessuna API admin sensibile deve fidarsi di un restaurant_id libero passato dal client.

## Mappa ruoli proposta

Questa è la proposta logica da discutere e poi trasformare in permessi reali.

## Owner

Ruolo: titolare / proprietario.

Deve poter accedere a tutto.

Può:

- vedere dashboard;
- gestire prenotazioni;
- gestire tavoli;
- gestire eventi;
- gestire clienti;
- gestire staff;
- gestire inviti;
- gestire impostazioni;
- gestire aree;
- vedere analytics;
- usare Director;
- usare Nora;
- vedere HACCP;
- aprire e chiudere servizio;
- vedere documenti e manuale;
- modificare menu;
- vedere registro telefonate;
- gestire configurazioni pubbliche;
- gestire dati legali;
- vedere e modificare permessi.

## Admin

Ruolo: amministratore operativo alto.

Può accedere quasi a tutto.

Può:

- gestire team e inviti;
- gestire impostazioni operative;
- gestire prenotazioni;
- gestire tavoli;
- gestire eventi;
- gestire clienti;
- gestire staff;
- vedere analytics;
- usare Director;
- usare Nora;
- gestire HACCP;
- aprire e chiudere servizio;
- gestire menu;
- vedere registro telefonate.

Da valutare se può modificare:

- dati legali;
- ownership;
- configurazioni proprietario;
- impostazioni estremamente sensibili.

## Manager

Ruolo: direttore operativo / responsabile.

È il ruolo giusto per chi gestisce il servizio.

Può:

- vedere dashboard operativa;
- vedere prenotazioni;
- creare e modificare prenotazioni;
- controllare tavoli;
- usare cockpit live;
- gestire check-in;
- gestire eventi e richieste;
- vedere clienti essenziali;
- usare Nora;
- usare Director operativo;
- gestire HACCP;
- aprire e chiudere servizio;
- vedere staff operativo;
- vedere turni se necessari;
- vedere registro telefonate e richiami;
- preparare messaggi cliente.

Non dovrebbe poter:

- modificare dati legali;
- modificare configurazioni profonde;
- gestire billing;
- cancellare ristorante;
- cambiare ownership;
- vedere impostazioni tecniche;
- aprire accessi troppo ampi senza regola chiara.

## Staff

Ruolo: personale operativo generico.

Può:

- vedere prenotazioni di oggi;
- vedere tavoli;
- usare check-in se autorizzato;
- vedere cockpit live limitato;
- vedere richiami assegnati;
- vedere eventi del giorno se utili al servizio;
- usare Nora con permessi limitati;
- compilare o consultare HACCP se previsto;
- vedere inizio e fine servizio solo per le parti operative assegnate;
- vedere clienti solo in forma essenziale quando serve al servizio.

Non dovrebbe poter:

- vedere impostazioni;
- vedere analytics economiche;
- gestire team;
- invitare membri;
- modificare permessi;
- modificare dati legali;
- vedere configurazioni pubbliche avanzate;
- esportare dati sensibili;
- cancellare prenotazioni senza conferma o permesso;
- confermare eventi o preventivi economici se non autorizzato.

## Waiter

Ruolo: cameriere / sala.

Questo ruolo ha senso nel prodotto, ma oggi non viene introdotto come ruolo DB reale.

Se verrà introdotto davvero, dovrà essere un ruolo operativo molto limitato.

Può:

- vedere prenotazioni di oggi;
- vedere tavoli e stato sala;
- segnare arrivo o check-in se autorizzato;
- vedere note operative essenziali;
- vedere allergie o note servizio quando collegate alla prenotazione;
- usare Nora Mobile per domande operative;
- preparare messaggi ma non inviarli automaticamente se sensibili;
- vedere richieste assegnate al servizio.

Non dovrebbe poter:

- vedere impostazioni;
- vedere analytics;
- vedere clienti completi;
- vedere dati legali;
- gestire team;
- invitare membri;
- gestire eventi o preventivi economici;
- modificare menu;
- modificare prezzi;
- cancellare prenotazioni;
- chiudere servizio;
- modificare HACCP salvo compilazioni assegnate;
- vedere dati di altri reparti non necessari.

Decisione prudente attuale:

waiter resta per ora un profilo operativo da ricondurre a staff, non un ruolo DB.

## Director

Il ruolo director ha senso come linguaggio operativo, ma non viene introdotto come ruolo DB reale.

Decisione prudente attuale:

usare manager come ruolo tecnico per Direttore e mostrare eventualmente Manager / Direttore in UI.

Vantaggi:

- patch più semplice;
- nessuna migrazione ruoli;
- minore rischio;
- coerente con backend attuale;
- non rompe login e inviti.

Svantaggi:

- meno precisione tra manager e direttore.

Eventuale introduzione futura di director reale richiede:

- aggiornare API membri;
- aggiornare API inviti;
- aggiornare eventuali check permessi;
- aggiornare RLS se presenti;
- aggiornare UI;
- verificare dati esistenti;
- testare login e inviti.

## Waiter come ruolo reale

Il ruolo waiter ha senso operativo per il mobile e per la sala.

Ma oggi non viene introdotto subito come ruolo backend reale.

Opzione A: non usare ancora waiter come ruolo DB.

Usare staff come ruolo tecnico e distinguere il cameriere in futuro con permessi o profilo reparto.

Vantaggi:

- zero rotture immediate;
- compatibile con API attuali;
- consente di partire subito con accesso limitato staff.

Svantaggi:

- meno precisione tra staff generico e cameriere.

Opzione B: introdurre waiter come ruolo reale in futuro.

Richiede:

- aggiornare API membri;
- aggiornare API inviti;
- aggiornare pagina join;
- aggiornare UI impostazioni;
- aggiornare sidebar;
- aggiornare eventuali middleware o guard;
- aggiornare controlli server;
- verificare dati esistenti.

Vantaggi:

- perfetto per mobile sala;
- permessi più naturali.

Svantaggi:

- richiede più lavoro;
- rischio di rompere flusso inviti se fatto male.

Scelta prudente attuale:

prima consolidare mappa permessi centrale, guard e sidebar; poi decidere se waiter resta profilo operativo sopra staff oppure diventa ruolo DB reale.

## Aggiornamento 2026-05-28 — mappa ruoli centrale

Stato: chiuso e pushato su main.

Blocco chiuso:

N.access.role-map.integration.safe.1

File centrale:

- lib/auth/role-permissions.ts.

Ruoli DB supportati:

- owner;
- admin;
- manager;
- staff.

Alias operativi governati:

- proprietario -> owner;
- titolare -> owner;
- amministratore -> admin;
- director -> manager;
- direttore -> manager;
- responsabile -> manager;
- waiter -> staff;
- cameriere -> staff;
- sala -> staff;
- operatore -> staff.

Funzioni centrali disponibili:

- normalizeRole;
- roleLabel;
- roleRank;
- hasAtLeastRole;
- hasPermission;
- canAccessRoute;
- canManageTeam;
- canManageSettings;
- canUseOperationalNora;
- mapRoleToAppRole;
- isElevatedRole;
- isServiceRole;
- listRolePermissions.

Commit consolidati:

- 2623fcb feat(auth): add central role permission map;
- 68e51cc fix(auth): normalize team api roles;
- e4987bc fix(auth): normalize join invite roles;
- 332fbc6 fix(auth): normalize member upsert roles;
- 4264281 fix(auth): use central login role mapping;
- f717924 fix(auth): use central restaurant selection role mapping.

File consolidati:

- lib/auth/role-permissions.ts;
- app/api/team/route.ts;
- app/api/join/accept/route.ts;
- app/api/admin/members/upsert/route.ts;
- app/login/pageInner.tsx;
- app/admin/select-restaurant/page.tsx.

Risultato operativo:

- la mappa centrale ruoli e permessi vive in lib/auth/role-permissions.ts;
- app/api/team/route.ts usa normalizeRole e isElevatedRole;
- app/api/join/accept/route.ts usa normalizeRole centrale;
- app/api/admin/members/upsert/route.ts usa normalizeRole centrale;
- app/login/pageInner.tsx usa mapRoleToAppRole centrale;
- app/admin/select-restaurant/page.tsx usa mapRoleToAppRole centrale;
- sono state rimosse normalizzazioni locali duplicate;
- non sono stati introdotti nuovi ruoli DB;
- non è stato introdotto director come ruolo DB reale;
- non è stato introdotto waiter come ruolo DB reale;
- non è stata modificata la UI impostazioni in questo blocco;
- non è stata modificata la sidebar in questo blocco;
- non è stato introdotto Mobile Hub in questo blocco.

Controlli finali comunicati:

- npm run typecheck verde;
- npm run build verde;
- git status clean;
- origin/main allineato.

## Aggiornamento 2026-05-28 — bonifica settings e globals

Stato: chiuso e pushato su main.

Commit:

- 96fd469 fix(settings): clean accessibility and editor warnings.

File consolidati:

- app/admin/settings/page.tsx;
- app/globals.css.

Risultato:

- pannello Problems pulito;
- accessibilità campi sistemata in app/admin/settings/page.tsx;
- warning/editor/Edge Tools risolti;
- progress bar senza inline style;
- CSS consolidato in app/globals.css;
- lint mirato verde;
- typecheck verde;
- build verde;
- repo pulito.

Nota importante:

app/admin/settings/page.tsx e app/globals.css sono file delicati.

Non riaprire questi file dentro step ruoli/accessi se non con micro-patch dedicata, diff letto prima del commit, lint mirato, typecheck e build quando necessario.

## Pagine e accessi proposti

## Owner e admin

Sempre visibili a owner e admin:

- /admin;
- /admin/admin-dashboard;
- /admin/settings;
- /admin/areas;
- /admin/director;
- /admin/calendar;
- /admin/prenotazioni;
- /admin/reservations;
- /admin/reservations/manage;
- /admin/checkin;
- /admin/tables/advanced-page;
- /admin/cockpit-live;
- /admin/events;
- /admin/menu;
- /admin/reorders;
- /admin/customers;
- /admin/staff;
- /admin/staff/hub;
- /admin/staff/schedule;
- /admin/analytics;
- /admin/ai-analytics;
- /admin/docs;
- /admin/service/start;
- /admin/service/end;
- /admin/haccp;
- /admin/ops-audio.

## Manager

Visibili a manager:

- /admin;
- /admin/admin-dashboard;
- /admin/director;
- /admin/calendar;
- /admin/prenotazioni;
- /admin/reservations;
- /admin/reservations/manage;
- /admin/checkin;
- /admin/tables/advanced-page;
- /admin/cockpit-live;
- /admin/events;
- /admin/menu;
- /admin/reorders;
- /admin/customers;
- /admin/staff/hub;
- /admin/staff/schedule;
- /admin/docs;
- /admin/service/start;
- /admin/service/end;
- /admin/haccp.

Da valutare per manager:

- /admin/analytics;
- /admin/ai-analytics;
- /admin/settings;
- /admin/areas;
- /admin/staff;
- /admin/ops-audio.

## Staff

Visibili a staff:

- /admin/prenotazioni;
- /admin/checkin;
- /admin/tables/advanced-page;
- /admin/cockpit-live;
- /admin/events;
- /admin/customers;
- /admin/service/start;
- /admin/service/end;
- /admin/haccp;
- /admin/docs.

Da valutare caso per caso:

- /admin/calendar;
- /admin/reservations/manage;
- /admin/menu;
- /admin/reorders.

## Waiter

Se introdotto come ruolo reale o profilo operativo, visibili a waiter:

- /admin/prenotazioni;
- /admin/checkin;
- /admin/tables/advanced-page;
- /admin/cockpit-live;
- /admin/docs.

Da valutare per waiter:

- /admin/customers;
- /admin/events;
- /admin/haccp;
- /admin/service/start;
- /admin/service/end.

## Nora per ruolo

Nora deve rispettare i permessi dell’utente.

Non basta nascondere una pagina dalla sidebar.

Se un cameriere chiede a Nora di fare un’azione non consentita, Nora deve rispondere in modo operativo.

Esempio:

Non posso fare questa modifica dal tuo accesso.
Posso però prepararti il riepilogo da far confermare a un responsabile.

## Nora owner e admin

Può:

- leggere stato completo;
- suggerire decisioni;
- preparare azioni;
- avviare modifiche sensibili con conferma;
- gestire team e configurazioni se previsto.

## Nora manager

Può:

- leggere stato servizio;
- gestire prenotazioni;
- gestire tavoli;
- gestire eventi operativi;
- coordinare staff;
- gestire HACCP;
- preparare messaggi;
- aprire e chiudere servizio con conferma.

## Nora staff

Può:

- leggere stato limitato;
- cercare prenotazioni di oggi;
- vedere tavoli;
- aiutare con check-in;
- preparare note operative;
- segnalare problemi;
- chiedere conferma al responsabile per azioni sensibili.

## Nora waiter

Può:

- vedere sala;
- vedere prenotazioni arrivo;
- controllare tavoli;
- leggere note servizio;
- segnalare criticità;
- preparare messaggi o richieste interne.

Non deve poter modificare dati sensibili senza conferma di ruolo superiore.

## Sidebar e navigazione

La sidebar desktop attuale non deve essere l’unico sistema di navigazione mobile.

Per desktop può restare una sidebar.

Per mobile serve una logica diversa:

Mobile Hub, poi sezione, poi scheda, poi azione.

La sidebar deve essere filtrata per ruolo.

Ma filtrare solo la sidebar non basta.

Le route devono avere guard server e client adeguati.

Le API devono controllare i permessi.

## Guard minimi necessari

Per ogni area protetta servono tre livelli.

## 1. Navigazione

Non mostrare voci non consentite.

## 2. Pagina

Se l’utente apre manualmente una route non consentita, mostrare blocco gentile.

Esempio:

Non hai accesso a questa sezione.
Puoi tornare alle attività del servizio.

## 3. API

Bloccare sempre lato server le azioni non autorizzate.

Questo è il livello più importante.

## Regola per API admin

Le API admin sensibili devono:

- identificare utente da Supabase Auth;
- risolvere membership reale;
- risolvere restaurant_id lato server o verificarlo contro membership;
- controllare ruolo;
- bloccare se ruolo insufficiente;
- non fidarsi di dati client;
- fallire chiuse;
- non mostrare dettagli di altri tenant.

## Cosa non fare ora

Non fare ora:

- PBX proprietario;
- Asterisk;
- richiesta vocale pubblica cliente;
- Nora Mobile completa;
- refactor massivo auth;
- cambio ruoli DB senza audit;
- sidebar mobile completa;
- permessi granulari su tutto in un colpo solo;
- modifiche larghe su app/admin/settings/page.tsx;
- modifiche larghe su app/globals.css.

## Stato tecnico attuale

Mappa centrale ruoli:

- creata.

Integrazione API/team/login/select restaurant:

- chiusa.

UI impostazioni:

- bonificata per accessibilità/editor warnings;
- non riallineata ai ruoli nel blocco role-map;
- da trattare solo con step dedicato e micro-patch.

Sidebar:

- non ancora filtrata per ruolo.

Guard route:

- non ancora introdotti in modo centralizzato.

API sensibili:

- non ancora tutte protette con permessi granulari centralizzati.

Mobile Hub:

- non ancora introdotto.

Nora Mobile:

- non ancora introdotta.

## Strategia prudente proposta

Step successivi consigliati:

1. mantenere lib/auth/role-permissions.ts come fonte centrale;
2. evitare nuove normalizzazioni locali dei ruoli;
3. valutare una prima guard route leggera;
4. valutare sidebar filtrata per ruolo solo dopo avere letto bene AdminSidebar;
5. proteggere API sensibili una alla volta;
6. non introdurre director o waiter come ruoli DB senza nuovo audit;
7. non costruire Mobile Hub prima di guard e permessi più maturi;
8. non toccare settings/globals senza step dedicato.

## Decisione provvisoria raccomandata

Ruoli tecnici attuali:

- owner = titolare;
- admin = amministratore alto;
- manager = direttore / responsabile operativo;
- staff = personale operativo limitato.

Ruoli non introdotti come DB:

- waiter;
- director.

In UI si può mostrare:

- Manager / Direttore.

Senza salvare director come ruolo separato.

Per il cameriere, valutare:

- Staff di sala;

oppure, in futuro:

- waiter come ruolo reale.

Ma solo dopo aver aggiornato API, inviti, guard, sidebar, permessi e test.

## Criterio finale

Il personale deve vedere solo ciò che serve davvero per lavorare.

Non deve vedere il retrobottega gestionale.

Il titolare e la direzione devono mantenere il controllo.

Il mobile deve diventare operativo, non amministrativo.

Nora deve rispettare gli stessi confini.
