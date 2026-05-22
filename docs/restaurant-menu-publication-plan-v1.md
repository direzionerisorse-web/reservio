# Menu del Locale / Piano Pubblicazione V1

## Aggiornamento operativo: import voci strutturate
- `N.menu.local.import.structured-items.1`: la lettura file deve provare a separare nome voce, descrizione/dettagli, prezzo e informazioni specifiche.
- `N.menu.local.import.quality-pass.1`: la lettura deve correggere sezioni evidenti e ridurre duplicati quando nome/prezzo indicano la stessa voce.
- `N.menu.local.import.wine-quality-pass.2`: pass vini per prezzo minimo prudente, cantine riconosciute e abbinamenti fuori dal nome.
- `N.menu.local.review.wine-fields.1`: la review Carta vini deve mostrare dettagli separati sotto il nome per correzione rapida.
- Il principio vale per vini, bevande, cocktail, pietanze, dessert e listini: niente parser pensati solo per un singolo PDF.
- Vini: nome vino corto, cantina/dettagli/abbinamento separati quando leggibili.
- Pietanze/cocktail/bevande: nome corto e ingredienti o composizione in descrizione.
- Le sezioni devono essere riconosciute con prudenza: parole generiche come `di mare` o `di terra` non devono spostare una voce in Pizzeria.
- Il testo visibile deve essere ripulito da pipe, stelle, separatori grafici e parole allergeni duplicate.
- `N.menu.local.compose.sections-from-archive.1`: la carta deve poter essere composta velocemente aggiungendo blocchi interi dall'Archivio piatti.
- `N.menu.local.guided-publishing-flow.1`: la pagina deve avere una guida operativa che indica il prossimo passo, anche prima dell'integrazione piena con Nora.
- `N.menu.local.guided-publishing-flow.1-fix`: il flusso guidato deve essere percepibile; la CTA dalla lista carte apre direttamente il selettore dei blocchi da archivio.
- `N.menu.local.guided-menu-orientation.1`: anche lista carte, archivio e popup nuova voce devono spiegare cosa fare senza dipendere dalla memoria dell'utente.
- `N.menu.local.quick-compose.1`: la review deve separare chiaramente blocchi interi da archivio e voci singole, per velocizzare la composizione.
- `N.wepax.guided-operations-layer.1`: il Menu del Locale e il primo pilota del layer guida trasversale, con mappa pagina condivisa con Nora.
- Primo runtime guida: nella review, il box `Guida rapida` deve mostrare stato, percorso, checklist e azioni rapide senza rumore tecnico.
- Orientamento generale: le pagine Menu devono mostrare micro-istruzioni operative brevi, coerenti con Nora e con la pubblicazione fail-closed.
- Composizione veloce: la sidebar review deve offrire `Aggiungi blocco pronto`, mentre le sezioni devono offrire `Voce singola`.
- Review final usability pass: `Guida rapida` porta in alto blocco pronto, salvataggio e preparazione pubblicazione; il riepilogo lettura file resta chiuso come dettaglio.
- Cards list cleanup: in `Le mie carte` le bozze restano normali, la carta pubblicata e piu chiara e i banner di prossimo passaggio non appesantiscono ogni card.
- Quality pass import: le righe di primi, secondi, dessert, pizzeria, impasti e servizio possono correggere la sezione corrente quando il PDF e ambiguo.
- Quality pass fix: se la sezione corrente e Pizzeria, ingredienti tipici o formaggi non devono spostare la voce in Secondi/Dessert.
- Wine quality pass: sotto 4 euro in carta vini e probabile rumore; il vino resta bozza con nome/cantina/dettagli da verificare.
- Wine review fields: cantina, annata, zona, dettagli e abbinamento devono essere visibili nella riga quando disponibili.
- Recovery rows: le righe scartate dal parser possono essere recuperate manualmente in review scegliendo la sezione, ma non vengono mai aggiunte automaticamente.
- Recovery rows fix: il recupero deve mostrare testo leggibile e proporre la sezione piu probabile, senza togliere controllo al ristoratore.
- Wine recovery fix: cantine sarde e vitigni devono guidare la sezione suggerita senza confondere produttore, nome vino e abbinamento.
- Wine table parser: se il PDF vini ha intestazioni parallele, la lettura deve raggruppare per colonna prima del parser, con fallback prudente.
- Wine recovery dedupe: il recupero manuale non deve mostrare righe gia importate nella carta principale.
- Recovery collapse: le righe dubbie devono restare chiuse di default per non appesantire la review.
- Nessuna nuova tabella, migration, API pubblica o dipendenza in questo step.
- `N.menu.local.admin.archive-card.1` chiuso verde: archiviazione soft con conferma e rimozione dalla lista operativa.

## Stato
- Step base: `N.menu.local.public.plan.1` chiuso.
- Stato schema: `N.menu.local.public.schema.1` chiuso.
- Stato API admin: `N.menu.local.public.actions.1` chiuso verde.
- Stato UI admin: `N.menu.local.public.admin_ui.1` chiuso verde.
- Stato runtime pubblico: esistente e funzionante.
- Stato UI pubblica finale V1: `N.menu.local.public.ui.2-final` chiuso verde.
- Stato azione WhatsApp pubblica: `N.menu.local.public.ui.whatsapp.1` chiuso verde.
- Stato strumenti admin link pubblico: `N.menu.local.public.admin_ui.2` chiuso verde.
- Stato link stabile pubblico: `N.menu.local.public.stable_url.1` chiuso verde.
- Stato QR menu lato admin: `N.menu.local.public.qr.1` chiuso verde.
- Data ultimo aggiornamento: 2026-05-21.
- Repo: `MasterPro-73/reservio`, branch `main`.
- Regola madre: un menu non e mai pubblico solo perche esiste. Diventa pubblico solo dopo azione esplicita di pubblicazione e solo se la scrittura DB passa davvero.
- Regola vademecum: ogni funzione operativa chiusa deve aggiornare `docs/cosa-fa-il-sistema.md`, descrivendo cosa fa per il ristoratore, come arrivarci, dove cliccare e cosa si puo chiedere a Nora quando rilevante.

Il modulo Menu del Locale non e dichiarato definitivamente chiuso: restano step futuri separati per rifiniture admin, asset pubblici, Nora Menu, Menu Intelligence Layer / Menu del Locale V2 ed evoluzioni successive.

## Stato reale del repo
- Tabella attuale: `public.restaurant_menus`.
- Modello V1: `restaurant_menus.sections` JSONB.
- `publication_status` e il campo autorevole per il pubblico.
- `status` resta campo editoriale/archivio.
- Esistono API admin per controllo, preparazione, pubblicazione, sospensione e rigenerazione link.
- Esiste UI admin in `/admin/menu` per usare le azioni di pubblicazione.
- Esistono runtime pubblico tokenizzato `/m/[publicToken]` e runtime pubblico stabile `/r/[restaurantSlug]/menu`.
- Esiste QR SVG lato admin, scaricabile e puntato al link stabile `/r/[restaurantSlug]/menu`.
- Esiste import Menu del Locale con scelta guidata, preview leggibile e primo merge operativo su carta esistente: utile su PDF reali, ma non ancora parser PDF definitivo per layout grafici complessi.
- Gli allegati originali in `restaurant_files` sono privati e non devono diventare pubblici automaticamente.

## Runtime pubblico esistente
File consolidati:
- `app/api/public/menu/[token]/route.ts`
- `app/m/[token]/page.tsx`
- `app/m/[token]/PublicMenuClient.tsx`
- `app/api/public/restaurants/[slug]/menu/route.ts`
- `app/r/[slug]/menu/page.tsx`

Regole confermate:
- pagina pubblica tokenizzata su `/m/[token]`;
- pagina pubblica stabile su `/r/[restaurantSlug]/menu`;
- lettura pubblica solo se la carta e pubblicata;
- token non valido, slug non valido o carta non disponibile con pagina gentile `Carta non disponibile`;
- nessun allegato originale pubblico;
- nessun token o dato tecnico visibile al cliente;
- bottone `Prenota un tavolo` verso `/r/[slug]`;
- pulsante `WhatsApp` mostrato solo se il numero pubblico del locale e utilizzabile;
- nessun QR nella pagina cliente: il QR e solo lato admin.

## Commit rilevanti
- `d6189a1` docs(menu): define public menu publication plan
- `b3f7c32` feat(menu): add public publication schema
- `7fdf68d` feat(menu): add publication helper
- `50ef393` feat(menu): expose publication patch type
- `ca5ca9a` feat(menu): add admin menu access helper
- `4adb705` fix(menu): keep publication db errors operational
- `84fb019` feat(menu): add publication check action
- `35f6eea` feat(menu): add publication ready action
- `f0de256` feat(menu): add publication publish action
- `7695ea1` feat(menu): add publication pause action
- `12b0ebb` feat(menu): add publication token regeneration action
- `15adac4` feat(menu): add admin publication controls
- `4819265e` fix(menu): align public menu header with horizontal logo
- `6184a194` feat(menu): add admin public link tools
- `0dbb6a76` feat(menu): add whatsapp action to public menu
- `175c050` fix(menu): allow stable public menu slug source
- `a056415` feat(menu): add stable qr svg helper
- `8c1ad96` fix(menu): keep qr function patterns intact
- `0b916f2` feat(menu): show stable qr svg in admin menu

## Stati di pubblicazione
- `draft`: bozza interna. Visibile al cliente: no.
- `ready`: pronta e controllata, ma non pubblicata. Visibile al cliente: no.
- `published`: carta pubblica attiva. Visibile al cliente: si, tramite runtime pubblico.
- `paused`: temporaneamente sospesa. Visibile al cliente: no.
- `archived`: storica/non usata. Visibile al cliente: no.
- Regola: solo `publication_status = 'published'` abilita il pubblico. Nessun altro stato apre contenuti cliente.

## Admin Publication Actions V1
Step chiuso verde: `N.menu.local.public.actions.1`.

File consolidati:
- `lib/restaurant-menu/restaurant-menu-publication.ts`
- `lib/restaurant-menu/restaurant-menu-admin-access.ts`
- `app/api/admin/menu/[id]/publication/check/route.ts`
- `app/api/admin/menu/[id]/publication/ready/route.ts`
- `app/api/admin/menu/[id]/publication/publish/route.ts`
- `app/api/admin/menu/[id]/publication/pause/route.ts`
- `app/api/admin/menu/[id]/publication/regenerate-token/route.ts`

Regole implementate:
- sessione e membership obbligatorie;
- scrittura solo `owner/admin/manager`;
- `restaurant_id` obbligatorio;
- errori DB non esposti grezzi;
- `check` salva avvisi/bloccanti ma non cambia `publication_status`;
- `ready` blocca carte archiviate;
- `publish` blocca carte archiviate, usa checklist fail-closed, genera token/slug e ritenta su duplicati;
- `pause` blocca carte archiviate e non cancella token;
- `regenerate-token` cambia solo token/versione e non pubblica.

## Admin UI Pubblicazione V1
Aggiunto nella UI admin `/admin/menu`:
- stati visibili: `Bozza`, `Pronta`, `Pubblicata`, `Sospesa`, `Archiviata`;
- azioni: `Controlla carta`, `Segna pronta`, `Pubblica`, `Sospendi`, `Rigenera link`;
- messaggi operativi: `Da sistemare`, `Da controllare`;
- nessun termine tecnico visibile tipo warning/blocker/payload/token/runtime/status;
- aggiornamento UI solo dopo risposta API riuscita con menu aggiornato.

## Link stabile pubblico e QR lato admin
- `/r/[restaurantSlug]/menu` apre la carta pubblicata valida del ristorante.
- `/m/[publicToken]` resta link tokenizzato e revocabile.
- Il QR fisico usa `/r/[restaurantSlug]/menu`.
- Il QR compare solo lato admin, su carta pubblicata e link stabile pronto.
- Il QR non viene mostrato nella pagina cliente.

## Nuova sequenza operativa Menu del Locale

### 1. N.menu.local.import.guided-destination.1
Flusso guidato prudente dopo upload file.

Obiettivo:
quando il ristoratore carica un PDF, Word, Excel, foto o vecchio listino, WePAX deve chiedere cosa vuole farne.

Esempio UI futura:

```txt
Hai caricato: PIZZE.pdf

Cosa vuoi farne?
```

Azioni:
- Aggiungi alla carta pubblica;
- Crea una nuova carta;
- Tieni solo come bozza;
- Scarta file.

Regola storica:
prima della chiusura di `N.menu.local.import.append-section.1`, non promettere merge automatico. Usare copy prudente tipo:

```txt
Apri revisione per controllare le voci e prepararle per la carta.
```

Ora che `N.menu.local.import.append-section.1` e chiuso, il copy puo dire che le voci vengono preparate nella carta esistente solo dopo revisione e salvataggio, senza promettere parsing perfetto, allergeni definitivi o pubblicazione automatica.

### 1b. N.menu.local.import.readable-preview.1
Preview leggibile dopo upload, con review lavorabile.

Stato reale:
- upload Menu del Locale mostra voci/sezioni lette invece di una classificazione tecnica;
- review separa meglio nomi, prezzi e descrizioni;
- allergeni solo suggeriti e sempre da controllare;
- limite noto sui PDF grafici a colonne: lettura buona ma non perfetta.

Regola:
- non considerare la lettura PDF come fonte definitiva;
- non pubblicare o aggiornare la carta cliente senza revisione e conferma;
- non promettere pubblicazione automatica, allergeni definitivi o parsing perfetto.

### 1c. N.menu.local.import.pdf-layout-hardening.1
Hardening leggero della lettura PDF grafici.

Stato: chiuso operativo V1.

Commit:
- `229feed` fix(menu): keep pizza import service rows
- `9b44a6e` fix(menu): treat import info rows as informational

Risultato:
- supplementi, impasti e aggiunte non vengono persi;
- righe come integrale, multicereale, premium, affumicati o mozzarella aggiuntiva vengono raccolte in `Impasti e aggiunte`;
- servizio/coperto viene raccolto in `Servizio e informazioni`;
- legenda allergeni viene raccolta in `Informazioni allergeni`;
- queste informazioni restano modificabili nella review;
- la review tratta queste sezioni come contenuto informativo, non come voci vendibili con prezzo mancante;
- la checklist pubblicazione non usa le sezioni informative per segnalare prezzi/allergeni/descrizioni mancanti;
- gli hint di sezione sono stati ristretti per non scambiare ingredienti per categorie;
- nessuna nuova API, migration o dipendenza.

Limiti:
- non e ancora Archivio piatti;
- non normalizza allergeni in tabella dedicata;
- non rende definitiva la lettura di tutti i PDF grafici;
- il ristoratore deve comunque controllare prima di salvare o pubblicare.

### 1d. N.menu.local.import.wine-layout-hardening.1
Hardening mirato per carta vini.

Stato: previsto come fix operativo su caso reale.

Risultato atteso:
- se il documento e classificato come `wine_list`, la lettura usa sezioni da carta vini e non categorie food;
- `Bollicine`, `Bianchi di Sardegna`, `Bianchi nazionali`, `Rossi di Sardegna`, `Rossi nazionali`, `Rosati` e `Vini dolci` devono restare sezioni principali quando presenti;
- termini dentro le descrizioni di abbinamento, come aperitivo, primi piatti, mare, pasticceria o dessert, non devono creare sezioni `Antipasti`, `Primi`, `Pizzeria` o `Dessert`;
- preview uploader e pagina di review devono ricevere la stessa struttura coerente;
- nessuna modifica DB, migration, API pubblica o dipendenza.

Regola:
- la carta vini importata resta una bozza controllabile;
- Nora/WePAX non promettono prezzi o categorie definitivi senza conferma del ristoratore;
- non usare copy tecnico in UI.

### 2. N.menu.local.import.append-section.1
Aggiunta reale delle voci importate dentro una sezione della carta esistente.

Stato: chiuso operativo V1.

Commit:
- `431f443` fix(menu): append imports to existing menu

Caso reale:

```txt
PDF Pizze caricato
↓
scelta carta pubblica esistente
↓
revisione voci
↓
PATCH carta esistente se sufficiente
↓
Voci salvate nella carta esistente dopo conferma.
```

Risultato:
- la review usa `destination=public-card`;
- carica la carta target via `menuId` quando presente;
- altrimenti sceglie prudenzialmente una carta pubblicata/food se disponibile;
- accoda le voci importate nelle sezioni compatibili, es. Pizze/Pizzeria;
- usa la `PATCH /api/admin/menu/[id]` esistente;
- nessuna nuova API, migration o dipendenza.

Limiti:
- non e ancora Archivio piatti;
- non fa deduplica semantica forte;
- non consente ancora una selezione guidata avanzata della sezione target prima del merge;
- i PDF grafici restano da controllare manualmente.

### 2b. N.menu.local.review.final-usability-pass.1
Review carta pulita e veloce.

Stato: chiuso operativo V1.

Risultato:
- la `Guida rapida` mostra subito le azioni principali: aggiungi blocco pronto, salva bozza, prepara pubblicazione e nuova sezione vuota;
- il ristoratore distingue blocco intero da archivio e voce singola dentro la sezione;
- il riepilogo lettura file e note import resta apribile, ma non occupa la parte principale della review;
- le righe dubbie restano chiuse di default;
- nessuna modifica a parser, DB, migration, API pubblica o dipendenza.

### 2c. N.menu.local.cards-list.cleanup.1
Lista `Le mie carte` piu leggibile.

Stato: chiuso operativo V1.

Risultato:
- le bozze restano leggere e non vengono trattate come problema;
- la carta pubblicata ha tono piu riconoscibile e link pubblico leggibile;
- il prossimo passaggio e integrato nello stato della card, senza banner gialli ripetuti;
- archiviazione invariata;
- nessuna modifica a parser, DB, migration, API pubblica o dipendenza.

### 3. N.menu.local.items-library.1
Archivio piatti / Archivio voci menu.

Stato: aperto in V1 prudente, senza migration immediata.

Idea:
WePAX non deve trattare ogni vecchio PDF, Word, Excel o foto come una nuova carta. Deve poter trasformare le singole voci in elementi riutilizzabili.

Esempio:

```txt
Carico PDF Pizze
↓
WePAX legge le pizze
↓
le voci finiscono in Archivio piatti, categoria Pizze
↓
poi il ristoratore puo usarle in carta pubblica, menu eventi, preventivi, menu del giorno o degustazione
```

Linguaggio UI futuro:
- Archivio piatti;
- Archivio voci menu;
- Aggiungi alla carta;
- Aggiungi alla sezione;
- Usa in menu del giorno;
- Usa in menu eventi;
- Da controllare;
- Pronta;
- Pubblicata.

Funzioni future:
- elenco voci per categoria;
- filtri per categoria;
- ricerca piatto;
- aggiunta manuale voce;
- import da file verso archivio;
- selezione multipla;
- aggiungi alla carta pubblica;
- aggiungi a menu eventi/preventivi;
- drag semplice o checkbox;
- stato voce: da controllare / pronta / pubblicata;
- prezzi e allergeni sempre controllabili prima della pubblicazione.

Prima implementazione prudente:
- sezione admin `Archivio voci` dentro `/admin/menu`;
- vista derivata dalle carte gia salvate in `restaurant_menus.sections`;
- ricerca per piatto, ingrediente o informazione;
- filtro per sezione;
- prezzo, note e allergeni visibili quando presenti;
- impasti, aggiunte, servizio/coperto e legenda allergeni restano recuperabili come informazioni;
- link alla carta sorgente per correggere la voce;
- chiusa di default per non appesantire la pagina principale.

Esito UX:
- la vista derivata non deve restare come elenco grande sempre visibile;
- la direzione migliore e una pagina/sezione dedicata oppure una selezione dentro `Aggiungi voce`;
- il modello serio richiede archivio DB multi-tenant, cosi Nora potra leggere, proporre e preparare modifiche senza manipolare direttamente JSON di carta.

Decisione operativa:
questo step e strutturale e va progettato prima di aprire uno schema dedicato.

Nota repo:
- la vecchia tabella `menu_items` non e automaticamente il nuovo Archivio piatti;
- il modello V1 reale resta `restaurant_menus.sections` JSONB;
- l'Archivio piatti futuro dovra essere separato, tenant-first e collegabile alle carte esistenti senza duplicare logica pubblicazione.
- ChefLogic/ChefLog e prodotti simili restano solo ispirazione di logica prodotto, non fonte di layout, testi o struttura WePAX.

Regole future:
- gli allergeni suggeriti non sono allergeni confermati;
- una voce importata non diventa pubblica senza revisione;
- una voce in Archivio non implica presenza nella carta pubblica;
- ogni uso in carta, evento o preventivo deve essere tracciabile.

### 3b. N.menu.local.items-db.1
Archivio voci multi-tenant vero.

Stato: migration applicata su Supabase remoto; archivio DB disponibile.

Scelta:
- `restaurant_menus.sections` resta lo snapshot della carta;
- `restaurant_menu_items` diventa la fonte riutilizzabile delle schede vive;
- `restaurant_menu_item_usages` collega una voce a carta, evento, preventivo o QR;
- `restaurant_menu_item_audit_logs` registra modifiche sensibili e future azioni Nora.

Migration:
- `supabase/migrations/202630012055_restaurant_menu_items_v1.sql`;
- `supabase/migrations/202630012056_restaurant_menu_items_pipeline_alignment.sql`;
- solo DB schema/RLS;
- nessuna API runtime ancora;
- nessuna modifica alla pubblicazione esistente.

Verifica 2026-05-21:
- SQL remoto conferma `restaurant_menu_items`, `restaurant_menu_item_usages` e `restaurant_menu_item_audit_logs`;
- `npx supabase migration list` conferma `202630012055` e `202630012056` allineate tra locale e remoto;
- l'Archivio piatti usa quindi DB dedicato reale;
- `restaurant_menus.sections` resta snapshot editoriale/pubblicabile;
- i tipi Supabase generati non risultano ancora riallineati con queste tabelle, ma il runtime archivio non e bloccato.

Allineamento Pipeline Menu V1:
- `menu_cards` del documento storico corrisponde concettualmente a `restaurant_menus`;
- `menu_items` del documento storico corrisponde concettualmente a `restaurant_menu_items`, ma non alla vecchia tabella storica `menu_items`;
- allergeni EU in jsonb object boolean, non array libero;
- disponibilita separata da pubblicazione e archiviazione;
- eventi collegati via usages;
- stampa briefing servizio come futuro step a bassa priorita dopo A-C;
- pattern API futuro: errori operativi puliti, niente stack trace in produzione.

Perche non basta la vecchia `menu_items`:
- non ha descrizione cliente/interna;
- non separa allergeni suggeriti e confermati;
- non traccia fonte file/carta/sezione;
- non supporta traduzioni, foto, stato revisione, food cost, usi o audit;
- non e adatta al Menu Intelligence Layer.

Regole schema:
- ogni tabella ha `restaurant_id`;
- RLS tenant-first;
- scrittura limitata a owner/admin/manager;
- niente shell, SQL libero o azioni Nora senza conferma;
- output UI sempre da ristoratore;
- dati pubblici solo da snapshot pubblicati e approvati.

Uso V1:
- `Aggiungi voce` deve poter aprire una scelta da archivio;
- pagina dedicata Archivio piatti con tipologie a sinistra e voci a destra;
- import file puo creare voci `to_review`;
- aggiunta a una carta copia uno snapshot dentro `restaurant_menus.sections` e registra usage.

Runtime read-only V1:
- `GET /api/admin/menu/items` e la prima API di lettura Archivio piatti;
- non espone UUID tecnici inutili lato UI oltre agli id necessari per azioni future;
- non consente modifiche;
- filtra sempre per tenant via accesso admin Menu.

UI read-only V1:
- `/admin/menu/items`;
- accessibile da `/admin/menu` tramite `Archivio piatti`;
- lista dedicata, non incorporata nella pagina principale;
- nessuna promessa di modifica o pubblicazione.

Popolamento iniziale:
- `Aggiorna da carte` crea archivio dalle carte gia salvate;
- e una write action controllata, visibile e richiesta dall'utente;
- non cambia `restaurant_menus.sections`;
- non rende pubblica nessuna voce;
- i dati importati restano `Da controllare`.

Ricostruzione controllata:
- `Ricostruisci da carte` deve richiedere conferma esplicita;
- archivia le voci archivio generate da carte per il tenant corrente;
- ricrea le voci da `restaurant_menus.sections` con la logica di parsing piu recente;
- non cancella carte, non pubblica nulla, non tocca voci manuali/future non derivate da carte.

Rifinitura UX archivio:
- la pagina evidenzia quante voci sono da controllare;
- mostra prezzi mancanti;
- distingue allergeni suggeriti da allergeni confermati;
- il linguaggio resta operativo da ristoratore.

API voce archivio:
- endpoint dettaglio/modifica `GET/PATCH /api/admin/menu/items/[id]`;
- patch tenant-safe e solo per ruoli autorizzati;
- audit per campi sensibili;
- non aggiorna automaticamente `restaurant_menus.sections`;
- non implica pubblicazione.

Ponte review carta/archivio:
- in `/admin/menu/import-review`, `Aggiungi voce` deve permettere `Scegli da archivio`;
- la voce d'archivio viene copiata nella carta come snapshot, non collegata live;
- il ristoratore deve controllare prezzo, descrizione e allergeni prima di salvare;
- la pagina deve offrire un ingresso chiaro a `Carica file`, senza duplicare l'uploader se non serve;
- nessuna pubblicazione automatica.

Rifinitura carta vini:
- la review deve trattare i vini come voci con campi propri: nome, cantina, annata, uvaggio/descrizione, abbinamento e prezzo;
- abbinamenti come "ottimo con", "si sposa bene con", "ideale per" non devono far parte del nome;
- la descrizione del vino puo contenere uvaggio o denominazione, non deve essere riempita forzatamente con l'abbinamento;
- se cantina, annata o uvaggio non sono leggibili, restano da compilare;
- lo step non introduce nuova tabella vini dedicata.
- lo storico gia sincronizzato male non va cancellato o riscritto senza conferma: serve eventualmente uno step dedicato `rebuild archive`.
- se la carta salvata e gia sporca, il rebuild riproduce lo sporco: il fix prioritario e nel parser import `wine_list`.
- il parser `wine_list` deve essere dedicato e tabellare: creare voci solo da righe con prezzo, usando le righe senza prezzo come continuazioni o dettagli.
- l'import deve forzare il ramo `wine_list` quando trova sezioni vino + denominazioni/vitigni + prezzi, anche se il classificatore resta incerto.
- la normalizzazione vini deve ridurre le ripetizioni: lo stile commerciale puo restare nel nome, ma cantina, uvaggio/zona e abbinamento non devono essere duplicati come nome voce;
- se una voce vino contiene gia etichette come `Cantina:` o `Abbinamento:`, la normalizzazione deve prendere il nome prima dell'etichetta e non ricomporlo con parti descrittive;
- la card preview dopo upload non deve mostrare etichette tecniche interne: deve restare una lettura semplice della carta per il ristoratore;
- per i PDF vini tabellari, la priorita e mantenere le colonne durante l'estrazione PDF e non ricostruire i campi da una frase appiattita;
- le righe senza prezzo immediatamente prima di una riga vino con prezzo possono essere prefissi del nome, quindi vanno fuse con la riga tabellare se coerenti;
- il riconoscimento prezzo deve leggere abbastanza testo da raggiungere il prezzo finale nelle righe vino lunghe;
- per i vini, non usare il fallback descrizione food per popolare la nota: nome, cantina, uvaggio/zona e abbinamento devono restare distinti;
- l'Archivio deve mostrare una lettura pulita dei vini, senza duplicare abbinamento o cantina nella descrizione.
- `Informazioni allergeni`, legende e condizioni sono contenuto informativo della carta, non prodotti da sincronizzare nell'Archivio piatti;
- la ricostruzione archivio deve operare solo sulle voci collegate alle carte del tenant e restare fail-closed.

### 3c. N.menu.local.archive.cleanup.1
Archivio piatti piu leggibile.

Stato: chiuso operativo V1.

Risultato:
- la pagina chiarisce che l'archivio e alimentato dalle carte salvate e non modifica automaticamente la carta pubblica;
- ricerca, filtri e contatori aiutano a controllare voci, prezzi e allergeni;
- i possibili doppioni vengono segnalati senza fondere o cancellare dati;
- `Aggiorna da carte` e `Ricostruisci da carte` restano azioni distinte;
- nessun parser, DB, migration, API pubblica o dipendenza toccati.

### 3d. N.menu.local.archive.readiness-and-nora-read.1
Archivio piatti pronto per controllo operativo e lettura Nora.

Stato: chiuso operativo V1.

Risultato:
- Nora legge l'Archivio piatti dal DB dedicato con filtro tenant e senza scrivere dati;
- Nora puo indicare voci, prezzi mancanti, allergeni da confermare e voci da controllare;
- Nora non modifica prezzi, allergeni, pubblicazione, visibilita cliente o carte pubblicate senza uno step di conferma dedicato;
- la checklist pubblicazione mostra avvisi con conteggio per prezzi, allergeni, descrizioni e foto;
- prezzi, allergeni e descrizioni restano avvisi non bloccanti;
- la pagina `/admin/menu/items` ha una scheda di modifica controllata per voce archivio;
- la modifica usa l'endpoint esistente `PATCH /api/admin/menu/items/[id]` e non aggiorna automaticamente le carte salvate o il menu pubblico;
- nessuna migration, nessun parser, nessuna API pubblica e nessuna dipendenza toccati.

### 3e. N.menu.local.archive.manage-and-use.1
Archivio piatti operativo per creazione manuale e riuso controllato.

Stato: chiuso operativo V1.

Risultato:
- si puo creare una nuova voce direttamente in Archivio piatti da `/admin/menu/items`;
- la voce nuova resta `Da controllare` e non viene pubblicata o aggiunta a una carta automaticamente;
- dalla pagina Archivio si entra nella review con `Usa in carta`;
- nella review, voce singola e blocco da Archivio vengono copiati dentro `restaurant_menus.sections` come snapshot;
- non esiste legame live tra scheda archivio e carta salvata;
- i possibili doppioni sono filtrabili per controllo manuale;
- nessun doppione viene fuso, cancellato o unito automaticamente;
- nessuna azione Nora di scrittura, nessuna pubblicazione automatica, nessuna migration, nessun parser e nessuna dipendenza toccati.

### 3f. N.menu.local.nora.prepare-actions.1
Nora prepara modifiche Menu/Archivio senza applicarle.

Stato: chiuso operativo V1.

Risultato:
- Nora riconosce richieste come cambiare prezzo, confermare allergeni, nascondere una voce o aggiungerla alla carta;
- legge `restaurant_menu_items` tenant-safe e prepara una proposta sulla voce corretta;
- se la voce e ambigua o mancante, chiede chiarimento e non prepara una modifica rischiosa;
- ogni proposta dichiara che non e stato scritto nulla;
- la conferma utente viene tenuta separata dall'applicazione reale;
- in questo step non esistono scritture Nora su DB, pubblicazione automatica o aggiornamento cliente;
- nessuna API pubblica, migration, parser, package o dipendenza toccati.

### 3f-bis. N.menu.local.availability.do-first.1
Nora gestisce disponibilita e visibilita con linguaggio operativo.

Stato: chiuso operativo V1.

Risultato:
- Nora riconosce richieste naturali da servizio come "bistecca terminata", "rimetti disponibile la margherita" o "nascondi il tiramisu";
- non serve citare esplicitamente menu, carta o archivio se la frase contiene una modifica chiara di disponibilita/visibilita;
- cerca la voce in `restaurant_menu_items` con filtro tenant;
- se trova una sola voce sicura, prepara la modifica e chiede conferma;
- dopo conferma, aggiorna davvero la scheda archivio e registra audit tramite il flusso esistente;
- non pubblica automaticamente nuove carte;
- richieste come "per stasera" o "fino a domani" vengono applicate come stato immediato e salvano il ripristino automatico quando la scadenza e chiara.

### 3f-ter. N.menu.local.price.do-first.1
Nora gestisce cambi prezzo con linguaggio operativo.

Stato: chiuso operativo V1.

Risultato:
- Nora riconosce richieste naturali come "porta la margherita a 8 euro", "il calice di vermentino oggi costa 6 euro" o "aumenta il tiramisu a 7,50";
- non serve citare esplicitamente menu, carta o archivio se la frase contiene un cambio prezzo chiaro;
- cerca la voce in `restaurant_menu_items` con filtro tenant;
- se trova una sola voce sicura, prepara la modifica e chiede conferma;
- dopo conferma, aggiorna davvero `price_label`/`price_amount` e registra audit tramite il flusso esistente;
- non pubblica automaticamente nuove carte;
- richieste come "oggi" o "per stasera" vengono applicate come prezzo immediato e salvano il ripristino automatico quando la scadenza e chiara.

### 3f-quater. N.ops.scheduled-actions.foundation.1
Coda generica per azioni programmate, primo uso sul Menu.

Stato: chiuso operativo V1.

Risultato:
- nuova base `ops_scheduled_actions` per azioni differite tenant-safe e riusabili;
- route protetta `/api/jobs/scheduled-actions/run`;
- nessun cron DB con `pg_net`;
- primo type supportato: `menu.restore_item_fields.v1`;
- prezzo, disponibilita e stato temporanei possono salvare il ripristino automatico con i valori precedenti;
- nuovo type supportato: `reminder.create.v1`, promemoria interno WePAX/Director/Nora;
- delivery Telegram reale aggiunto per i promemoria scaduti quando il ristorante ha Telegram collegato;
- Nora puo leggere lo stato degli ultimi promemoria e spiegare se sono in attesa, eseguiti, falliti o inviati via Telegram;
- Nora puo annullare un promemoria ancora in attesa se la richiesta e chiara e tenant-safe;
- Nora puo salvare follow-up operativi classificati su eventi/preventivi, riordini, staff, HACCP e notifiche;
- i follow-up elaborati entrano nel carryover Director/Nora come priorita vive leggibili;
- Nora puo sintetizzare cosa resta da presidiare per area, con errori job e Telegram falliti;
- Nora puo filtrare la sintesi per area e proporre da quale punto partire;
- Web Push, email e WhatsApp restano step delivery separati;
- il cron Vercel resta da attivare solo dopo migration e prova dry-run.

### 3g. N.menu.local.event-quote-bridge.1
Archivio/Menu come base per preventivi e menu evento.

Stato: chiuso operativo V1.

Risultato:
- Nora puo usare l'Archivio piatti come base per preparare una bozza di preventivo/menu evento;
- la bozza viene aperta nel builder Eventi con voci candidate e note di controllo;
- non viene scritto nulla in `restaurant_event_menus`;
- non viene creato nessun preventivo automaticamente;
- l'Archivio/Menu del Locale resta sorgente di partenza, non collegamento live;
- la richiesta deve citare Archivio/Menu del Locale come base per preventivo o evento;
- se non trova voci sicure, Nora chiede chiarimento;
- nessuna API pubblica, migration, parser, package o dipendenza toccati.

### 4. N.menu.local.items-library.nora-read.1
Nora deve poter leggere l'Archivio piatti in modo tenant-safe.

Stato: prima lettura read-only chiusa in `N.menu.local.archive.readiness-and-nora-read.1`; restano futuri usi guidati, conferme e modifiche operative.

Nora dovra consultare:
- nome voce;
- categoria;
- descrizione cliente;
- descrizione interna;
- prezzo;
- allergeni suggeriti;
- allergeni confermati;
- stato voce: da controllare / pronta / pubblicata;
- uso: carta pubblica / eventi / preventivi / menu del giorno / degustazione;
- criticita: prezzo mancante, allergeni non confermati, descrizione assente.

Casi d'uso futuri:
- `Nora, aggiungimi le pizze alla carta pubblica`;
- `Nora, prepara un menu del giorno`;
- `Nora, crea un menu festa da 35 euro`;
- `Nora, controlla quali voci non hanno prezzo`;
- `Nora, quali piatti posso usare per un menu bambini?`;
- `Nora, nascondi questo piatto dalla carta`;
- `Nora, cambia il prezzo del tagliere`.

Regola fail-closed:
Nora puo leggere, proporre e preparare. Per azioni sensibili deve chiedere conferma operativa:
- prezzo;
- allergeni;
- pubblicazione;
- visibilita cliente;
- eliminazione/nascondi voce;
- aggiunta alla carta pubblica;
- uso in preventivi/eventi.

Decisione operativa:
prima si chiude il binario principale:

```txt
N.menu.local.import.guided-destination.1
↓
N.menu.local.import.append-section.1
↓
poi Archivio piatti
↓
poi Nora legge Archivio piatti
```

## Checklist Pubblicazione
Una carta puo diventare pubblica solo se supera una checklist minima.

Bloccanti attuali:
- ristorante valido;
- carta selezionata;
- nome menu presente;
- carta non archiviata;
- almeno una sezione leggibile;
- almeno una voce leggibile;
- nessuna sezione pubblicabile vuota;
- nessuna voce pubblicabile con nome vuoto;
- nessun riferimento a file privati nel contenuto pubblico;
- azione esplicita di pubblicazione da ruolo autorizzato;
- token e slug pubblici generati o confermati.

Avvisi attuali non bloccanti:
- allergeni mancanti, mostrati con conteggio;
- foto mancanti, mostrate con conteggio;
- descrizioni mancanti, mostrate con conteggio;
- prezzi mancanti o da controllare, mostrati con conteggio.

Nota futura: valutare in blocco separato se prezzi mancanti e allergeni mancanti debbano diventare bloccanti invece di semplici avvisi.

## Sviluppo futuro stabile: Menu Intelligence Layer / Menu del Locale V2
ChefLogic e prodotti simili possono ispirare solo la logica di prodotto: non copiare layout, testi, naming, flussi, struttura visiva o codice. La traiettoria WePAX deve restare propria: il menu non e un gestionale QR isolato, ma un organo vivo del sistema operativo del ristorante.

Obiettivo futuro:
- evolvere il Menu del Locale da semplice carta pubblica/QR a archivio operativo intelligente dei piatti;
- collegarlo a Nora, Director, eventi, preventivi, allergeni, traduzioni, food cost, foto e pubblicazione pubblica fail-closed;
- mantenere la formula: `WePAX decide. Nora capisce. Il modello esterno rifinisce.`

Principio prodotto:
- ChefLogic/ChefLog e prodotti simili sono forti sul menu come contenuto gastronomico;
- WePAX deve essere piu forte perche collega il menu al sistema ristorante: prenotazioni, eventi, preventivi, sala, QR, Nora, Director, clienti, allergeni, marginalita e operativita;
- non copiare layout, copy, naming o flussi: prendere il principio e renderlo WePAX.

Scheda viva piatto futura:
- nome piatto;
- categoria;
- descrizione breve cliente;
- descrizione interna cucina;
- ingredienti;
- allergeni suggeriti da Nora;
- allergeni confermati dal ristorante;
- ultimo controllo allergeni e responsabile revisione;
- prezzo vendita;
- food cost stimato;
- margine stimato;
- foto reale, foto migliorata, foto illustrativa o nessuna foto;
- traduzioni assistite con stato da controllare o approvata;
- stato bozza, pronto, pubblicato o nascosto;
- uso in carta ristorante, menu eventi, preventivi e QR pubblico.

Regole future per Nora:
- Nora potra aiutare con richieste come `aggiungimi aragosta a 120 euro`, `cambiami il prezzo del tagliere`, `nascondi questo piatto`, `aggiungi allergeni`, `aggiorna la descrizione del piatto`, `prepara un menu festa da 35 euro`;
- ogni modifica sensibile a prezzo, pubblicazione, allergeni o visibilita cliente deve richiedere conferma operativa;
- se la carta e pubblicata, Nora non deve aggiornare cio che vede il cliente senza conferma esplicita;
- niente scorciatoie verso Menu Eventi quando il contenuto appartiene al Menu del Locale.

Regole future per allergeni:
- Nora puo suggerire allergeni, ma non dichiararli definitivi;
- il ristorante deve confermare gli allergeni prima dell'uso pubblico;
- mantenere separati allergeni suggeriti e allergeni confermati;
- tracciare ultima revisione e responsabile quando il dato diventa operativo.

Regole future per traduzioni e foto:
- lingua madre italiana;
- inglese, francese, tedesco, spagnolo e portoghese possono essere generate o rifinite da Nora;
- ogni traduzione resta `da controllare` finche non viene approvata;
- foto reale, foto migliorata e foto illustrativa devono essere distinguibili;
- evitare promesse visive ingannevoli verso il cliente.

Regole future per Director:
- Director potra usare food cost, margine e popolarita piatti per suggerire piatti da evidenziare, piatti da tenere solo per eventi, piatti con margine basso e menu consigliati per eventi/preventivi;
- ogni suggerimento deve essere spiegabile, tenant-safe e basato su dati reali.

## Pipeline Operativa Confermata
1. `N.menu.local.archive.readiness-and-nora-read.1` - chiuso operativo V1: Nora legge l'Archivio piatti tenant-safe, checklist piu chiara, scheda dettaglio/modifica controllata, nessuna scrittura Nora e nessuna pubblicazione automatica.
2. `N.menu.local.archive.manage-and-use.1` - chiuso operativo V1: crea nuova voce direttamente in Archivio, aggiungi voce o blocco da Archivio alla carta, gestisci doppioni manualmente, nessun merge automatico, aggiunta alla carta come snapshot e non come legame live.
3. `N.menu.local.nora.prepare-actions.1` - chiuso operativo V1: Nora prepara modifiche Menu/Archivio, propone cambi prezzo, allergeni, nascondi e aggiungi a carta; conferma obbligatoria prima di scrivere; nessuna applicazione reale in questo step.
4. `N.menu.local.event-quote-bridge.1` - chiuso operativo V1: usare Archivio/Menu come base per preventivi e menu evento, senza scorciatoie tra Menu Locale e Menu Eventi.
5. `N.menu.local.reorder-bridge.2` - chiuso operativo V1: collegamento menu -> ingredienti/listini/riordino tramite candidati gia generati da carte/listini, lettura Nora tenant-safe, apertura Riordini per conferma manuale di articolo, quantita e reparto; nessun ordine automatico e nessun invio a fornitori.
6. `N.menu.local.public.assets.1` - chiuso operativo V1 prudente: Archivio piatti espone lo stato foto della scheda (`nessuna foto`, `foto reale`, `foto migliorata`, `immagine illustrativa`), salvato via API item detail; la carta pubblica continua a mostrare solo immagini gia presenti nelle sezioni della carta, senza upload strutturato nuovo, senza migration e senza promesse visive automatiche.
7. `N.menu.local.nora.apply-confirmed-actions.1` - chiuso operativo V1: Nora applica dopo conferma esplicita cambio prezzo, allergeni confermati, voce nascosta/non disponibile e disponibilita della voce in Archivio piatti; le route pubbliche applicano gli override tenant-safe delle voci collegate alla carta, quindi prezzo e disponibilita aggiornati non richiedono una nuova pubblicazione della carta. Nessuna pubblicazione automatica, nessun invio cliente e nessun ordine fornitore.
8. `N.menu.local.nora.create-archive-item.1` - chiuso operativo V1: Nora crea una nuova voce in Archivio piatti solo dopo conferma esplicita, con prezzo facoltativo, categoria/tipo prudente e stato `Da controllare`; la nuova voce non entra automaticamente nella carta pubblica.
9. `N.menu.local.nora.archive-review-screen.1` - chiuso operativo V1: Nora porta il ristoratore nella schermata reale dell'Archivio piatti per controllare la scheda o la nuova voce precompilata; l'applicazione resta dopo conferma, con ritorno alla scheda creata/modificata e nessuna pubblicazione automatica.
10. `N.menu.local.nora.add-archive-item-to-card.1` - chiuso operativo V1: Nora aggiunge una voce Archivio alla review della carta come copia da controllare; se non la trova, apre prima la creazione Archivio e dopo conferma puo proseguire verso la review. Nessun salvataggio carta o pubblicazione automatica.
11. `N.menu.local.nora.reduce-menu-action-friction.1` - chiuso operativo V1: meno passaggi e meno testo procedurale nelle azioni Menu; Nora apre subito la schermata utile e indica il prossimo click, mantenendo conferme obbligatorie per dati sensibili e pubblicazione.
12. `N.menu.local.nora.save-draft-after-card-insert.1` - chiuso operativo V1: l'inserimento Nora di una voce Archivio in una carta non pubblicata salva gia la bozza interna; sulle carte pubblicate resta necessario controllo manuale per non cambiare il cliente senza conferma. Nessuna pubblicazione automatica.
13. `N.system.nora-director.operational-autonomy-foundation.1` - chiuso canonico: Nora esegue, Director governa, il ristoratore decide il livello di autonomia; le azioni interne sicure possono essere automatiche, le azioni sensibili richiedono conferma o permesso esplicito.
14. `N.menu.local.nora.autonomous-draft-and-publication-flow.1` - chiuso operativo V1 prudente: dopo salvataggio automatico di una bozza Menu non pubblicata, Nora fa partire il controllo pubblicazione e mostra subito cosa manca; pubblicazione sempre manuale/confermata.
15. `N.nora.sidebar-navigation-gap.1` - chiuso operativo: Nora usa la mappa reale sidebar per aprire Menu, Archivio piatti, Riordini, Clienti, Staff Hub, Turni, Audio AI, HACCP e Manuale quando il ristoratore lo chiede. `Marketing` resta fuori finche manca la route admin reale. Solo navigazione sicura, nessuna scrittura.

Nota:
- `N.menu.local.public.checklist.2` resta possibile, ma non guida la prossima sequenza finche il flusso Archivio/Nora/bridge non e consolidato.

## Note Su Documenti Storici
I documenti esterni del 2026-05-12/13 restano utili per la traiettoria prodotto, ma non superano il repo reale:
- la File Intelligence conferma che Menu Eventi e Menu del Locale devono restare separati;
- il documento unico Nora conferma deterministic-first, linguaggio da ristoratore e no azioni dichiarate senza DB reale;
- il DOCX `WePAX_Menu_Locale_Architecture_V1` va letto come ispirazione V2, non come migration V1: la V1 reale usa `restaurant_menus.sections` JSONB.

## Regole Da Non Violare
- Nessun menu pubblico solo perche esiste.
- Nessuna bozza pubblica.
- Nessun allegato privato pubblico.
- Nessuna rotta admin condivisa come link cliente.
- Nessuna rotta eventi/preventivi usata per Menu del Locale.
- Nessun claim UI tipo pubblicato se la scrittura DB o la checklist fallisce.
- Fail-closed sempre.
- Nessun QR nella pagina cliente.
- Non dichiarare chiuso tutto il modulo Menu finche restano aperti asset, Nora Menu, Menu Intelligence Layer e successive evoluzioni.
