# Menu del Locale / Admin Menu V1

## Aggiornamento corrente
- `N.menu.local.import.structured-items.1`: evolvere l'import verso voci strutturate leggibili, non solo verso fix speciali per carta vini.
- `N.menu.local.import.quality-pass.1`: migliorare sezioni e deduplica sugli import reali prima di crescere ancora con archivio/UI.
- `N.menu.local.import.wine-quality-pass.2`: pass dedicato alle carte vini per prezzo minimo prudente, cantine reali e abbinamenti fuori dal nome.
- `N.menu.local.review.wine-fields.1`: nella review Carta vini mostrare cantina, annata, zona, dettagli e abbinamento in modo leggibile sotto il nome.
- Separare nome, descrizione/dettagli, prezzo e informazioni specifiche per vini, bevande, cocktail, pietanze, dessert e listini.
- Gli hint di sezione devono restare prudenti: evitare classificazioni sbagliate da parole generiche come `di mare` o `di terra`.
- Pulire separatori grafici, pipe, stelle e parole allergeni dal testo principale visibile.
- `N.menu.local.compose.sections-from-archive.1`: aggiungere una sezione intera dall'Archivio piatti alla carta, per rendere veloce la composizione.
- `N.menu.local.guided-publishing-flow.1`: introdurre una guida/tutor in pagina, base futura per Nora, che accompagni da import a pubblicazione.
- `N.menu.local.guided-publishing-flow.1-fix`: il flusso deve essere visibile e diretto; da `Aggiungi blocco` si apre subito il selettore archivio nella review.
- `N.menu.local.guided-menu-orientation.1`: aggiungere indicazioni visibili anche in `Le mie carte`, Archivio piatti e popup `Nuova voce`.
- `N.menu.local.quick-compose.1`: rendere piu veloce la composizione con CTA `Aggiungi blocco pronto` nella sidebar review e `Voce singola` nelle sezioni.
- `N.wepax.guided-operations-layer.1`: il tutor Menu deve diventare primo pilota del layer trasversale WePAX, dove UI e Nora condividono la stessa mappa operativa.
- Runtime tutor Menu V1 avviato nella review: `Prossimo passo` cambia in base a voci presenti, prezzi mancanti, allergeni da controllare e salvataggio bozza.
- Runtime tutor Menu V1 corretto: copy `Guida rapida`, percorso operativo esplicito e CTA `Aggiungi blocco dall'archivio` / `Crea sezione vuota`.
- Orientamento Menu V1: la UI deve spiegare il percorso minimo anche a chi non ha seguito la costruzione del modulo.
- Composizione veloce Menu V1: distinguere sempre blocco intero da voce singola, per ridurre confusione e click inutili.
- Review final usability pass: la review mette in alto blocco pronto, salva bozza e prepara pubblicazione; il riepilogo lettura file resta chiuso come dettaglio.
- Cards list cleanup: `Le mie carte` distingue meglio la carta pubblicata e tratta le bozze come stato normale, senza banner pesanti ripetuti.
- Import quality pass: usare il contenuto della riga per correggere sezioni evidenti e ridurre duplicati, senza promettere parsing perfetto.
- Import quality pass fix: in contesto Pizzeria, ingredienti come tonno, salmone, macomer e ovinforth non devono spostare la voce fuori sezione.
- Wine quality pass: nelle carte vini ignorare prezzi probabilmente rumorosi sotto 4 euro e migliorare separazione nome/cantina/dettagli/abbinamento.
- Wine review fields: la UI deve aiutare a correggere il vino senza aprire ogni voce al buio.
- `N.menu.local.import.recovery-rows.1`: le righe scartate dal parser ma potenzialmente utili devono comparire in review come recupero manuale, senza entrare automaticamente nella carta.
- Recovery rows fix: righe recuperate ripulite dai separatori PDF e sezione suggerita dal contenuto, sempre modificabile manualmente.
- Wine recovery fix: Contini, Sella & Mosca, Argiolas e Capichera sono cantine; Vermentino/Torbato/Nasco/Vernaccia/Semidano guidano bianchi sardi, Cannonau/Carignano/Bovale/Monica/Cagnulari guidano rossi sardi.
- `N.menu.local.import.wine-table-parser.1`: per PDF vini a colonne, ricostruire il testo colonna per colonna prima del parser per evitare righe mischiate.
- Wine recovery dedupe: le righe non importate devono escludere doppioni gia presenti nella carta principale, anche se arrivano dal PDF con testo sporco.
- `N.menu.local.import.recovery-collapse.1`: le righe dubbie restano chiuse di default, apribili solo se manca qualcosa dalla carta.
- Nessuna nuova tabella, migration, API pubblica o dipendenza in questo step.
- `N.menu.local.admin.archive-card.1` chiuso verde in produzione: `Archivia carta` usa soft archive e rimuove la carta dalla lista operativa.

## Stato Reale 2026-05-18
- Roadmap `N.menu.local.roadmap.1` aggiornata sul runtime reale del repo, non su una bozza teorica.
- Step `N.menu.local.types.1` chiuso: tipi e normalizzatori condivisi per Menu del Locale creati e collegati a API, lista admin e review.
- Step `N.menu.local.api.hardening.1` chiuso: route dettaglio `/api/admin/menu/[id]`, modifica parziale, archiviazione soft e guard pubblicazione tenant-safe.
- Step `N.menu.local.import.1` chiuso: API dedicata `POST /api/admin/menu/import` per import Menu del Locale, con storage privato, destinazione `/admin/menu/import-review` e uploader admin collegato.
- Step `N.menu.local.review.polish.1` chiuso: review Menu del Locale piu coerente, localStorage dedicato con fallback legacy, salvataggio update via `PATCH /api/admin/menu/[id]` e testi visibili meno ibridi.
- Step collegato `N.events.menus.import_review_context_polish.1` chiuso: la review Menu Eventi non salva carte/listini nei menu eventi, usa localStorage dedicato quando la destinazione e Menu del Locale e mantiene separati file singolo, Excel multi-menu, listini e proposte evento.
- Step `N.menu.local.public.plan.1` chiuso: piano pubblicazione/QR fail-closed definito in `docs/restaurant-menu-publication-plan-v1.md`.
- Step `N.menu.local.public.schema.1` chiuso: migration `20260515170000_restaurant_menu_publication_v1.sql`, tipi/normalizzatori e select API admin aggiornati per campi pubblicazione.
- Step `N.menu.local.public.actions.1` chiuso verde: API admin check/ready/publish/pause/regenerate-token, helper pubblicazione e helper admin tenant-safe.
- Step `N.menu.local.public.admin_ui.1` chiuso verde: UI admin `/admin/menu` con stati e azioni pubblicazione.
- Step `N.menu.local.public.ui.2-final` chiuso verde: UI pubblica menu approvata, compatta, leggibile e coerente con una carta digitale da ristorante.
- Step `N.menu.local.public.ui.whatsapp.1` chiuso verde: pulsante WhatsApp nella pagina pubblica quando il telefono del locale e utilizzabile.
- Step `N.menu.local.public.admin_ui.2` chiuso verde: strumenti admin per aprire e copiare il link della carta pubblicata.
- Step `N.menu.local.public.stable_url.1` chiuso verde: link stabile `/r/[restaurantSlug]/menu` per QR fisici e materiali stampati.
- Step `N.menu.local.public.qr.1` chiuso verde: QR SVG solo lato admin, scaricabile e puntato al link stabile `/r/[restaurantSlug]/menu`.
- Sviluppo futuro stabile aggiunto: `N.menu.local.intelligence_layer.1`, Menu Intelligence Layer / Menu del Locale V2, solo roadmap e non implementazione.
- Nuova sequenza stabile aggiornata: guided import, append-section e primo hardening PDF chiusi; restano Archivio piatti / Archivio voci menu e lettura tenant-safe da Nora.
- Il Menu del Locale e separato dai Menu Eventi, ma non va ancora dichiarato modulo definitivamente chiuso: asset pubblici, Nora Menu, Menu Intelligence Layer e ulteriori evoluzioni restano step separati.

## Runtime reale esistente
Esistono gia:
- pagina admin `/admin/menu`;
- pagina review `/admin/menu/import-review`;
- API tenant-safe `GET /api/admin/menu` e `POST /api/admin/menu`;
- API dettaglio `GET/PATCH/DELETE /api/admin/menu/[id]`;
- API admin pubblicazione `check`, `ready`, `publish`, `pause`, `regenerate-token`;
- strumenti admin per aprire e copiare il link pubblico della carta pubblicata;
- QR SVG lato admin per carta pubblicata, scaricabile e puntato al link stabile;
- runtime pubblico tokenizzato `/m/[token]`;
- runtime pubblico stabile `/r/[restaurantSlug]/menu`;
- API pubblica menu `app/api/public/menu/[token]/route.ts`;
- API pubblica menu stabile `app/api/public/restaurants/[slug]/menu/route.ts`;
- pagina pubblica tokenizzata `app/m/[token]/page.tsx`;
- pagina pubblica stabile `app/r/[slug]/menu/page.tsx`;
- client pubblico `app/m/[token]/PublicMenuClient.tsx`;
- azione WhatsApp nella pagina pubblica se `restaurant.phone` e utilizzabile;
- migration `public.restaurant_menus` con `sections` JSONB e campi pubblicazione;
- `restaurant_files.linked_type` gia esteso a `restaurant_menu`;
- attach del file originale al menu salvato;
- primo bridge verso i riordini tramite `restaurant_reorder_item_candidates`;
- normalizzatore condiviso `lib/restaurant-menu/restaurant-menu-normalize.ts` per kind, status, publication_status, sezioni, voci, allergeni, tag, note, immagini e righe DB;
- helper pubblicazione `lib/restaurant-menu/restaurant-menu-publication.ts`;
- helper admin access `lib/restaurant-menu/restaurant-menu-admin-access.ts`;
- helper QR interno `lib/restaurant-menu/public-menu-qr.ts`.

UI admin `/admin/menu` mostra stati `Bozza`, `Pronta`, `Pubblicata`, `Sospesa`, `Archiviata` e azioni:
- `Controlla carta`;
- `Segna pronta`;
- `Pubblica`;
- `Sospendi`;
- `Rigenera link`;
- `Apri menu pubblico` quando la carta pubblicata ha link stabile pronto;
- `Copia link stabile` quando la carta pubblicata ha link stabile pronto;
- `Scarica QR SVG` quando la carta e pubblicata e il link stabile e pronto.

Non esistono ancora:
- modello normalizzato `restaurant_menu_items`;
- workflow Nora completo che salva nel Menu del Locale dopo conferma;
- Archivio piatti normalizzato e riutilizzabile fuori dalla singola carta.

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

Ora che `N.menu.local.import.append-section.1` e chiuso, resta comunque vietato promettere pubblicazione automatica, allergeni definitivi o parsing perfetto.

### 1b. N.menu.local.import.readable-preview.1
Preview leggibile dopo upload file nel Menu del Locale.

Stato:
- implementata e verificata in produzione con PDF pizze reale `SOLST MENU PIZZE.pdf`;
- non e parser PDF definitivo, ma rende la bozza finalmente lavorabile dal ristoratore.

Commit:
- `b4b1d3a` fix(menu): show readable import preview
- `5786d77` fix(menu): improve readable import preview
- `d3dfd30` fix(menu): improve pizza pdf line extraction
- `886a827` fix(menu): import all readable menu sections
- `d01faac` fix(menu): preserve ingredients in import review
- `1d208f6` fix(menu): infer allergens in import review

Comportamento attuale:
- card upload con `File letto`, voci/sezioni lette e azioni prudenti;
- review con tutte le sezioni candidate, non solo la prima;
- separazione migliore tra nome voce, prezzo e descrizione ingredienti;
- inferenza allergeni solo prudente e da controllare.

Limiti noti:
- PDF grafici a colonne possono ancora produrre sezioni non ideali, categorie laterali importate come sezioni o righe non perfettamente ordinate;
- gli allergeni suggeriti non sono conferme ufficiali;
- serve sempre revisione manuale prima di salvare o pubblicare.

Prossimo step consigliato:
- passare ad Archivio piatti se la priorita diventa riuso strutturale delle voci;
- aprire ulteriori hardening PDF solo davanti a casi reali nuovi e ben circoscritti.

### 1c. N.menu.local.import.pdf-layout-hardening.1
Hardening leggero della lettura PDF grafici.

Stato: chiuso operativo V1.

Commit:
- `229feed` fix(menu): keep pizza import service rows
- `9b44a6e` fix(menu): treat import info rows as informational

Comportamento:
- righe informative dei PDF pizze non vengono confuse con pizze;
- impasti, aggiunte e supplementi restano in `Impasti e aggiunte`;
- servizio/coperto resta in `Servizio e informazioni`;
- legenda allergeni resta in `Informazioni allergeni`;
- tutto resta modificabile in review come contenuto di carta.
- le sezioni informative non pesano come voci senza prezzo/allergeni/descrizione;
- la UI della review mostra `Info` sulle righe informative senza prezzo;
- gli hint troppo generici sono stati ridotti per non spostare ingredienti in sezioni sbagliate.

Confine:
- non e Archivio piatti;
- non e normalizzazione allergeni V2;
- non introduce schema nuovo;
- non promette parsing perfetto su tutti i PDF grafici.

### 1d. N.menu.local.import.wine-layout-hardening.1
Hardening mirato per carta vini.

Stato: fix operativo da caso reale.

Comportamento:
- quando la classificazione e `wine_list`, il parser usa hint di sezione specifici per vini;
- le sezioni della carta vini non devono essere contaminate da categorie food lette negli abbinamenti;
- parole come aperitivo, primi piatti, mare, pasticceria o dessert dentro la descrizione di una bottiglia restano testo della voce, non categorie;
- preview e review devono mostrare la carta come carta vini, con sezioni vino quando riconoscibili;
- nessuna nuova tabella, API pubblica, migration o dipendenza.

Confine:
- non e catalogo vini V2;
- non normalizza cantine, annate, vitigni o denominazioni in campi dedicati;
- il ristoratore deve sempre controllare voci, prezzi e sezioni prima di salvare/pubblicare.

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
- la review carica la carta target con `menuId` quando disponibile;
- se l'utente sceglie `Aggiungi alla carta pubblica`, usa `destination=public-card`;
- se manca `menuId`, sceglie prudenzialmente una carta pubblicata/food disponibile;
- unisce le sezioni importate con quelle esistenti e accoda le voci su sezioni compatibili come Pizze/Pizzeria;
- salva via `PATCH /api/admin/menu/[id]`;
- nessuna nuova API, migration o dipendenza.

Limiti:
- non e deduplica piatti definitiva;
- non e Archivio piatti;
- non normalizza allergeni in tabella dedicata;
- non risolve al 100% PDF grafici complessi.

### 2b. N.menu.local.review.final-usability-pass.1
Review carta pulita e veloce.

Stato: chiuso operativo V1.

Comportamento:
- `Guida rapida` concentra le azioni principali della review: `Aggiungi blocco pronto`, `Salva bozza`, `Prepara pubblicazione` e `Nuova sezione vuota`;
- `Aggiungi blocco pronto` significa categoria intera dall'Archivio piatti;
- `Voce singola` resta il comando dentro ogni sezione per aggiungere una sola riga;
- il riepilogo lettura file resta consultabile ma chiuso, per lasciare la carta principale piu pulita;
- le righe dubbie restano chiuse di default;
- nessun parser, DB, migration, API pubblica o dipendenza toccati.

### 2c. N.menu.local.cards-list.cleanup.1
Lista `Le mie carte` piu leggera.

Stato: chiuso operativo V1.

Comportamento:
- le bozze sono normali carte interne, non avvisi da risolvere;
- il tono visivo della bozza e neutro;
- la carta pubblicata resta piu riconoscibile e mostra chiaramente link/QR quando pronti;
- il prossimo passaggio viene mostrato dentro lo stato della card, non come banner giallo separato su ogni carta;
- archiviazione invariata;
- nessun parser, DB, migration, API pubblica o dipendenza toccati.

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

Decisione operativa:
questo step e strutturale e va aperto prima come disegno V1.1, non come migration immediata.

Ricognizione repo 2026-05-18:
- esiste una vecchia tabella `menu_items` nei tipi Supabase, con campi essenziali `name`, `category`, `price`, `difficulty`, `prep_time_minutes`, `restaurant_id`;
- `menu_items` non e sufficiente come Archivio piatti moderno: mancano sorgente file, descrizione cliente/interna, allergeni suggeriti/confermati, stato revisione, uso in carte/eventi, immagini, audit e collegamento a `restaurant_menus`;
- il Menu del Locale V1 reale continua a usare `restaurant_menus.sections` JSONB;
- il bridge riordini reale esistente e `restaurant_reorder_item_candidates`, generato dalle sezioni della carta.

Prima implementazione prudente:
- sezione admin `Archivio voci` dentro `/admin/menu`;
- derivata dalle carte gia salvate in `restaurant_menus.sections`;
- nessun DB nuovo, nessuna migration, nessun riuso automatico della vecchia `menu_items`;
- ricerca testuale;
- filtro per sezione;
- card voce con nome, prezzo, note, allergeni suggeriti e link alla carta sorgente;
- righe informative come impasti, aggiunte, servizio/coperto e legenda allergeni sono visibili come informazioni, non come errori di prezzo;
- chiusa di default per non invadere la pagina `Le mie carte`.

Esito UX:
- la lista grande dentro `/admin/menu` crea rumore operativo;
- la V1 derivata va trattata come ponte, non come destinazione finale;
- il ristoratore dovrebbe trovare le voci quando aggiunge una voce a una carta/sezione, oppure in una pagina archivio dedicata con tipologie a sinistra e voci a destra;
- per WePAX SaaS multi-tenant e per Nora serve una tabella archivio dedicata, tenant-first e auditabile.

Principio V1.1 consigliato:
- non toccare subito `restaurant_menus.sections`;
- non riusare `menu_items` come archivio piatti senza audit/migration dedicata;
- progettare una tabella futura tenant-first, per esempio `restaurant_menu_items`, solo quando si decide lo step schema;
- import da file deve poter alimentare prima la review carta, poi in futuro l'Archivio piatti dopo conferma.
- Nora potra aggiungere, modificare, nascondere o cambiare prezzi solo tramite strumenti controllati, con conferma quando l'azione modifica dati reali o pubblicazione.

Campi minimi futuri candidati:
- `id`;
- `restaurant_id`;
- `name`;
- `category`;
- `description_customer`;
- `description_internal`;
- `price_label` o `price_amount`;
- `allergens_suggested`;
- `allergens_confirmed`;
- `status`: `to_review`, `ready`, `published`, `hidden`, `archived`;
- `source_file_id`;
- `source_menu_id`;
- `source_section_title`;
- `uses`: carta pubblica, eventi, preventivi, menu del giorno, degustazione;
- `image_url` o collegamento futuro a `restaurant_files`;
- `created_by`, `created_at`, `updated_at`, `archived_at`.

UX minima futura:
- vista "Archivio piatti" dentro `/admin/menu`;
- filtri per categoria/stato;
- ricerca voce;
- selezione multipla;
- azioni: aggiungi alla carta pubblica, aggiungi a sezione, usa in menu eventi/preventivo;
- ogni prezzo/allergene resta controllabile prima della pubblicazione.

### 3b. N.menu.local.items-db.1
Archivio voci multi-tenant vero.

Stato: migration applicata su Supabase remoto; archivio DB disponibile.

Repo facts:
- `restaurant_menus.sections` e il modello V1 reale della carta;
- `restaurant_reorder_item_candidates` non e archivio piatti, ma ponte verso riordini;
- `menu_items` storico e insufficiente e non va promosso senza audit;
- serve un archivio DB proprio per WePAX SaaS, Nora e Director.

Migration:
- `supabase/migrations/202630012055_restaurant_menu_items_v1.sql`;
- `supabase/migrations/202630012056_restaurant_menu_items_pipeline_alignment.sql`;
- crea `restaurant_menu_items`, `restaurant_menu_item_usages`, `restaurant_menu_item_audit_logs`;
- include RLS tenant-first, indici, vincoli e commenti;
- non applica backfill e non cambia il runtime Menu del Locale.

Verifica 2026-05-21:
- SQL remoto conferma `restaurant_menu_items`, `restaurant_menu_item_usages` e `restaurant_menu_item_audit_logs`;
- `npx supabase migration list` conferma `202630012055` e `202630012056` allineate tra locale e remoto;
- l'Archivio piatti usa DB dedicato reale, non solo una vista derivata da `restaurant_menus.sections`;
- `restaurant_menus.sections` resta snapshot editoriale/pubblicabile;
- i tipi Supabase generati non risultano ancora riallineati con queste tabelle, ma il runtime archivio non e bloccato.

Integrazione da `WePAX_Modulo_Menu_Pipeline_V1.docx`:
- A1 schema DB: gia coperto dal nuovo schema, ma con naming WePAX reale;
- A2 API CRUD: prossimo step dopo push Supabase, con response UI-safe e soft delete/archiviazione;
- B1/B2 UI carte e scheda piatto: coerente con pagina dedicata Archivio piatti e scelta da archivio dentro `Aggiungi voce`;
- B3 food cost leggero: gia previsto come `food_cost_amount`, `margin_amount`, `margin_percent`, da presentare come orientativo e non certificato;
- C1 Nora real-time: Nora legge DB reale, non documenti statici; modifiche sensibili sempre confermate;
- C2 Evento link: coperto architetturalmente da `restaurant_menu_item_usages`;
- D1 briefing servizio stampabile: step futuro utile, ma dopo DB/API/UI base.

Architettura proposta:

```txt
restaurant_menu_items
  scheda viva voce/piatto

restaurant_menu_item_usages
  collega la voce a carte, eventi, preventivi, QR o menu del giorno

restaurant_menu_item_audit_logs
  registra cambi prezzo, allergeni, pubblicazione, visibilita e future azioni Nora

restaurant_menus.sections
  resta snapshot editoriale/pubblicabile V1
```

`restaurant_menu_items` deve contenere almeno:
- identita: `id`, `restaurant_id`, `name`, `category`, `kind`;
- descrizioni: `description_customer`, `description_internal`;
- dati cucina: `ingredients`, `food_cost_amount`;
- dati cliente: `price_label`, `price_amount`, `currency`;
- allergeni: `allergens_suggested`, `allergens_confirmed`, `allergens_reviewed_at`, `allergens_reviewed_by`;
- margini: `margin_amount`, `margin_percent`;
- media: `photo_mode`, `image_file_id`;
- workflow: `status`, `source_file_id`, `source_menu_id`, `source_section_title`, `source_item_id`;
- internazionalizzazione: `translations`;
- audit base: `created_by`, `updated_by`, `created_at`, `updated_at`, `archived_at`;
- estensioni: `meta`.

`restaurant_menu_item_usages` deve contenere almeno:
- `id`, `restaurant_id`, `item_id`;
- `target_type`, `target_id`;
- `restaurant_menu_id` se l'uso e in una carta V1;
- `section_id`, `section_title`, `position`;
- `visibility`;
- `snapshot` jsonb della voce usata;
- audit base.

`restaurant_menu_item_audit_logs` deve contenere almeno:
- `id`, `restaurant_id`, `item_id`;
- `action`;
- `field_name`;
- `before_value`, `after_value`;
- `reason`;
- `created_by`, `created_at`;
- `source`: `admin`, `import`, `nora`, `director`;
- `meta`.

Regole tenant/sicurezza:
- `restaurant_id` obbligatorio su tutte le tabelle;
- RLS con membership `restaurant_members`;
- select a membri del ristorante;
- insert/update/delete solo owner/admin/manager;
- service_role solo backend controllato;
- no cross-tenant, no dati pubblici da bozze, fail-closed se manca tenant o permesso.

Regole prodotto:
- una voce in archivio non e automaticamente pubblica;
- una voce usata in carta pubblicata non cambia lato cliente senza conferma;
- allergeni suggeriti non sono allergeni confermati;
- Nora legge e prepara; prezzo, allergeni, pubblicazione e visibilita cliente richiedono conferma e audit.

Primo runtime consigliato dopo migration:
- API admin read-only archivio;
- pagina/tab dedicata `Archivio piatti`;
- dentro `Aggiungi voce`, azione `Scegli da archivio`;
- import file crea o propone voci `to_review`;
- salvataggio in carta crea snapshot e usage.

Primo runtime implementato:
- `GET /api/admin/menu/items`;
- normalizzatore `lib/restaurant-menu/restaurant-menu-items-normalize.ts`;
- route read-only tenant-safe;
- filtri iniziali: query testuale, categoria, stato, disponibilita e limite;
- nessuna scrittura e nessuna azione Nora ancora.

Prima UI implementata:
- `/admin/menu/items`;
- pagina dedicata Archivio piatti;
- link da `/admin/menu`;
- categorie laterali e lista voci;
- read-only finche non viene aperto uno step write/usage confermato.

Primo write controllato implementato:
- `POST /api/admin/menu/items?action=sync-from-menus`;
- crea voci archivio dalle carte esistenti;
- crea usage collegato alla carta sorgente;
- mantiene le voci in stato `to_review`;
- non modifica carte pubblicate e non conferma allergeni automaticamente.

Rifinitura UI implementata:
- contatori rapidi in `/admin/menu/items`;
- allergeni suggeriti mostrati separati dai confermati;
- prezzo mancante evidenziato come controllo operativo;
- nessuna azione di modifica ancora.

API modifica voce implementata:
- `GET /api/admin/menu/items/[id]`;
- `PATCH /api/admin/menu/items/[id]`;
- aggiorna campi della scheda archivio;
- registra audit per prezzo, allergeni, stato e disponibilita;
- non propaga la modifica alle carte: serve step usage/snapshot separato.

Ricostruzione archivio implementata:
- `POST /api/admin/menu/items?action=rebuild-from-menus`;
- UI `Ricostruisci da carte` in `/admin/menu/items`;
- richiede conferma utente;
- archivia solo voci e usage derivati da `restaurant_menus.sections`;
- ricrea le voci dalle carte salvate;
- non modifica le carte, non pubblica nulla, non tocca fonti manuali/future diverse.

Ponte review carta/archivio implementato:
- in `/admin/menu/import-review`, il modale `Aggiungi voce` permette di cercare e aggiungere voci dall'Archivio piatti;
- l'aggiunta copia uno snapshot nella sezione corrente della carta;
- non modifica la scheda archivio originale;
- non pubblica nulla;
- la review espone collegamenti rapidi a import file e Archivio piatti.

Rifinitura carta vini implementata:
- la review prova a separare nome vino, cantina, annata, uvaggio/descrizione, abbinamento e prezzo;
- gli abbinamenti non restano nel nome quando sono riconoscibili;
- cantina e annata vengono compilate solo quando il testo le rende abbastanza chiare;
- il sync da carte verso Archivio piatti conserva le voci vino come `wine` e porta nello snapshot i dettagli disponibili.
- la UI Archivio applica una pulizia di lettura sulle voci vino gia presenti, senza modificare il DB;
- la riscrittura delle voci archivio sporche richiede uno step separato con conferma esplicita.
- il parser import `wine_list` deve essere la fonte della qualita: il rebuild non corregge da solo una carta gia salvata male;
- righe composte solo da abbinamenti devono essere scartate o trasformate in nota, non in nome voce.
- per carte vini, usare estrazione tabellare dedicata invece del parser food: riga con prezzo = voce, riga senza prezzo = dettaglio/continuazione o rumore.
- il ramo `wine_list` deve essere forzato da segnali testuali forti, non solo dalla classificazione iniziale.
- la normalizzazione vini deve tenere separati nome, cantina, uvaggio/zona e abbinamento per evitare voci duplicate o descrizioni copiate nel nome;
- le righe vino gia etichettate devono essere rilette partendo dal nome prima di `Cantina:`, `Uvaggio/zona:`, `Dettagli:` o `Abbinamento:`;
- la preview import deve ripulire le etichette interne del parser e mostrare voci leggibili, senza trasformarsi in output tecnico;
- se la carta vini arriva da PDF a colonne, il parser deve usare la riga tabellare e non una frase appiattita: nome/stile, cantina, uvaggio-zona, abbinamento e prezzo restano campi distinguibili;
- il parser `wine_list` deve gestire i nomi spezzati su due righe, fondendo la riga senza prezzo precedente con la riga tabellare successiva quando e plausibile;
- per carte vini, non troncare la riga prima del prezzo: abbinamenti e descrizioni possono essere lunghi e il prezzo resta spesso in fondo;
- la review vini non deve usare il fallback food `nameParts.slice(1)` come nota, perche duplica cantina e abbinamento;
- Archivio piatti deve deduplicare i dettagli vino gia mostrati come campi o tag.
- le sezioni informative come legenda allergeni e condizioni non sono prodotti e non devono entrare nell'Archivio piatti;
- `rebuild-from-menus` resta tenant-first: ricostruisce solo da carte del tenant e archivia le vecchie voci collegate prima di reinserire snapshot puliti.

Confine:
- non e ancora builder V2 completo;
- non crea relazione live tra voce archivio e voce nella carta;
- non sostituisce la futura UI con tipologie a sinistra e voci sotto ogni tipologia.

### 3c. N.menu.local.archive.cleanup.1
Archivio piatti piu leggibile.

Stato: chiuso operativo V1.

Comportamento:
- la pagina spiega che l'archivio nasce dalle carte salvate e non cambia automaticamente la carta pubblica;
- ricerca, filtri, contatori e categorie restano orientati al controllo operativo;
- i possibili doppioni vengono segnalati come avvisi di lettura, senza cancellare o fondere dati;
- `Aggiorna da carte` resta incremento controllato;
- `Ricostruisci da carte` resta azione esplicita con conferma;
- `Nuova voce` manuale resta collegata alla carta/review finche non esiste creazione diretta della scheda archivio;
- nessun parser, DB, migration, API pubblica o dipendenza toccati.

### 3d. N.menu.local.archive.readiness-and-nora-read.1
Archivio piatti: controllo, modifica scheda e lettura Nora.

Stato: chiuso operativo V1.

Comportamento:
- Nora legge l'Archivio piatti tramite `restaurant_menu_items` con filtro `restaurant_id`;
- Nora risponde su voci presenti, prezzi mancanti, allergeni da confermare e voci da controllare;
- Nora non scrive dati, non pubblica, non cambia visibilita cliente e non modifica allergeni o prezzi senza conferma futura dedicata;
- la checklist di pubblicazione usa avvisi con conteggio per prezzi, allergeni, descrizioni e foto, piu leggibili per il ristoratore;
- prezzi, allergeni e descrizioni restano avvisi non bloccanti in V1;
- in `/admin/menu/items` ogni voce ha `Modifica scheda` per correggere dati base dell'archivio;
- la modifica passa da `PATCH /api/admin/menu/items/[id]`, con audit gia previsto per prezzo, allergeni, stato e disponibilita;
- la scheda archivio modificata non aggiorna automaticamente le carte salvate e non cambia il menu pubblico;
- nessuna nuova migration, nessun parser, nessuna API pubblica e nessuna dipendenza toccati.

### 3e. N.menu.local.archive.manage-and-use.1
Archivio piatti: creazione manuale, uso in carta e doppioni controllati.

Stato: chiuso operativo V1.

Comportamento:
- `/admin/menu/items` consente di creare una nuova voce direttamente in Archivio;
- la voce nuova nasce `Da controllare`, resta interna e non viene pubblicata automaticamente;
- `Usa in carta` porta alla review, dove si aggiunge una voce singola o un blocco intero dall'Archivio;
- quando una voce archivio entra in una carta, viene copiata come snapshot in `restaurant_menus.sections`;
- non c'e legame live tra voce archivio e voce gia copiata in carta;
- i possibili doppioni sono filtrabili e controllabili manualmente;
- nessun doppione viene fuso, cancellato o unito automaticamente;
- nessuna scrittura Nora, nessuna pubblicazione automatica, nessuna migration, nessun parser e nessuna dipendenza toccati.

### 3f. N.menu.local.nora.prepare-actions.1
Nora prepara modifiche Menu/Archivio senza scrivere.

Stato: chiuso operativo V1.

Comportamento:
- Nora riconosce richieste operative su prezzo, allergeni, nascondi voce e aggiunta alla carta;
- legge l'Archivio piatti da `restaurant_menu_items` con filtro tenant;
- prepara una proposta sulla voce trovata e la espone in linguaggio da ristoratore;
- se trova piu voci possibili, chiede chiarimento e non prepara modifiche ambigue;
- se manca un dato, per esempio nuovo prezzo o allergene, chiede il valore prima della conferma;
- una conferma utente viene riconosciuta ma non applica ancora la modifica;
- in questo step Nora non scrive su DB, non pubblica, non nasconde, non cambia prezzi/allergeni e non aggiunge voci alle carte;
- nessuna API pubblica, migration, parser, package o dipendenza toccati.

### 3f-bis. N.menu.local.availability.do-first.1
Nora gestisce disponibilita e visibilita con linguaggio da servizio.

Stato: chiuso operativo V1.

Comportamento:
- Nora intercetta frasi naturali come "bistecca terminata", "rimetti disponibile la margherita", "nascondi il tiramisu";
- non serve citare menu, carta o archivio quando la disponibilita e chiara;
- cerca la voce in `restaurant_menu_items` del locale attivo;
- se la voce e unica, prepara una proposta e chiede conferma;
- dopo conferma, aggiorna davvero `availability_status`/`status` e mantiene audit;
- se la voce e ambigua, chiede quale usare;
- se la voce non esiste, chiede nome preciso o rimanda alla creazione voce;
- non pubblica automaticamente carte e programma il ripristino quando la scadenza e chiara.

### 3f-ter. N.menu.local.price.do-first.1
Nora gestisce cambi prezzo con linguaggio da ristoratore.

Stato: chiuso operativo V1.

Comportamento:
- Nora intercetta frasi naturali come "porta la margherita a 8 euro", "il calice di vermentino oggi costa 6 euro", "aumenta il tiramisu a 7,50";
- non serve citare menu, carta o archivio quando il cambio prezzo e chiaro;
- cerca la voce in `restaurant_menu_items` del locale attivo;
- se la voce e unica, prepara una proposta e chiede conferma;
- dopo conferma, aggiorna davvero `price_label`/`price_amount` e mantiene audit;
- se la voce e ambigua, chiede quale usare;
- se manca il prezzo o la voce non esiste, non scrive nulla;
- non pubblica automaticamente carte e programma il ripristino prezzo quando la scadenza e chiara.

### 3f-quater. N.ops.scheduled-actions.foundation.1
Azioni programmate riusabili, primo aggancio su Menu.

Stato: chiuso operativo V1.

Comportamento:
- `ops_scheduled_actions` conserva azioni differite per ristorante;
- `/api/jobs/scheduled-actions/run` esegue le azioni scadute con secret applicativo;
- non vengono reintrodotti cron DB o `pg_net`;
- Nora, quando applica una modifica temporanea con scadenza chiara, salva anche il ripristino dei valori precedenti;
- primo type operativo: `menu.restore_item_fields.v1`;
- nuovo type operativo: `reminder.create.v1`, promemoria interno WePAX/Director/Nora;
- delivery Telegram operativo per i promemoria scaduti, se il ristorante ha Telegram collegato;
- Nora legge lo stato degli ultimi promemoria programmati e distingue attesa, esecuzione, fallimento ed esito Telegram;
- Nora annulla un promemoria ancora in attesa quando il target e chiaro; se ci sono piu corrispondenze chiede quale togliere;
- Nora salva follow-up operativi classificati per eventi/preventivi, riordini, staff, HACCP e notifiche;
- Director/Nora portano i follow-up elaborati nel carryover operativo come priorita vive;
- Nora risponde a "cosa resta aperto" con una sintesi per area di follow-up da presidiare;
- Nora filtra la sintesi per area e suggerisce la prima mossa operativa;
- estensioni future: Web Push, email, WhatsApp Business API, telefono, controlli Director.

### 3g. N.menu.local.event-quote-bridge.1
Archivio/Menu come base controllata per preventivi e menu evento.

Stato: chiuso operativo V1.

Comportamento:
- Nora intercetta richieste che citano Archivio piatti, Menu del Locale o carta pubblica come base per preventivo/evento;
- legge `restaurant_menu_items` con filtro tenant e prepara voci candidate;
- apre il builder Eventi con una bozza compilata da controllare;
- la bozza contiene note prudenziali su prezzo, servizio, allergeni e condizioni;
- non salva in `restaurant_event_menus`;
- non crea preventivi o richieste evento automaticamente;
- non crea legami live tra scheda archivio/carta locale e menu evento;
- se non trova voci sicure, chiede categoria o nome preciso;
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

## Sviluppo futuro stabile: N.menu.local.intelligence_layer.1
Nome indicativo:
- Menu Intelligence Layer / Menu del Locale V2.

ChefLogic e prodotti simili possono ispirare solo la logica di prodotto: non copiare layout, testi, naming, flussi, struttura visiva o codice. La traiettoria WePAX deve restare propria: il menu non e un gestionale QR isolato, ma un organo vivo del sistema operativo del ristorante.

Obiettivo futuro:
- evolvere il Menu del Locale da semplice carta pubblica/QR a archivio operativo intelligente dei piatti;
- collegarlo a Nora, Director, eventi, preventivi, allergeni, traduzioni, food cost, foto e pubblicazione pubblica fail-closed;
- mantenere la formula: `WePAX decide. Nora capisce. Il modello esterno rifinisce.`

Lettura prodotto:
- ChefLogic/ChefLog mostra una direzione utile: menu AI, ricette, food cost, allergeni, foto, traduzioni e QR;
- WePAX non deve diventare un altro QR menu verticale;
- WePAX deve collegare il menu a prenotazioni, eventi, preventivi, sala, clienti, Nora, Director, marginalita e operativita quotidiana;
- il vantaggio WePAX nasce dal sistema, non dalla sola scheda piatto.

Ogni piatto dovra poter diventare una scheda viva con:
- nome piatto;
- categoria;
- descrizione breve cliente;
- descrizione interna cucina;
- ingredienti;
- allergeni suggeriti da Nora;
- allergeni confermati dal ristorante;
- ultimo controllo allergeni;
- responsabile revisione allergeni;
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

Regole future per allergeni, traduzioni e foto:
- allergeni fail-closed: Nora puo suggerire, ma il ristorante deve confermare; niente allergeni definitivi senza revisione;
- mantenere separati allergeni suggeriti, confermati, ultima revisione e responsabile revisione;
- traduzioni assistite con stato `Da controllare` o `Approvata`;
- traduzioni non fredde: Nora deve proporre testi da ristoratore, non traduzioni letterali fuori contesto;
- foto distinte tra reale, migliorata e illustrativa, evitando promesse visive ingannevoli verso il cliente.

Regole future per QR e pubblicazione:
- il QR fisico usa il link stabile `/r/[restaurantSlug]/menu`;
- in futuro, per carte multiple, si potra valutare `/r/[restaurantSlug]/menu/[menuSlug]`;
- link tokenizzati rigenerabili come `/m/[publicToken]` restano utili per link revocabili, ma non sono il riferimento ideale per materiali stampati;
- bozze non visibili, allegati privati non pubblici, menu non pubblicato con pagina cliente chiara e sicura;
- separazione netta tra admin, eventi/preventivi e pagina cliente.

Regole future per Director:
- Director potra usare food cost, margine e popolarita piatti per suggerire piatti da evidenziare, piatti da tenere solo per eventi, piatti con margine basso e menu consigliati per eventi/preventivi;
- questi suggerimenti devono restare spiegabili, tenant-safe e basati su dati reali del locale.

Nota continuita Codex:
- quando Codex torna operativo deve leggere questo blocco prima di proporre nuove patch sul Menu;
- non deve limitarsi alla pubblicazione QR V1;
- deve tenere presente la traiettoria `Menu Intelligence Layer / Menu del Locale V2` come evoluzione futura, senza implementarla prematuramente.

## Decisione Architetturale V1
- La V1 reale non deve essere rifatta subito con nuove tabelle.
- Per ora si mantiene `restaurant_menus.sections` JSONB come modello editoriale V1.
- `publication_status` e il campo autorevole per il pubblico.
- `status` resta campo editoriale/archivio.
- Prima di nuove migration serve consolidare:
  - gestione immagini pubbliche esplicite;
  - eventuale rafforzamento checklist prezzi/allergeni;
  - bridge Nora solo con conferma utente;
  - Menu Intelligence Layer solo come V2 futura, non come implementazione prematura.
- Il modello completo a tabelle separate resta V2, da aprire quando servono pubblicazione avanzata, traduzioni, QR, varianti, disponibilita live, allergeni normalizzati, food cost serio e schede piatto operative.
- Il DOCX `WePAX_Menu_Locale_Architecture_V1` resta utile come ispirazione per questa V2, ma non deve forzare migration `local_*` nella V1 reale.

## Perche Serve
- Un ristorante SaaS multi-tenant non ha solo menu eventi.
- Il locale puo avere carta a la carte, carta vini, cocktail, aperitivi, buffet, tapas, taglieri, stuzzichini, finger food, caffetteria, dessert, gelateria, pizzeria, sushi, burger/street food, fine dining, degustazioni, menu bambini, listini stagionali, menu pranzo, menu cena, delivery e asporto.
- Nora deve leggere un file e proporre la destinazione giusta: Menu del Locale, Menu Eventi, preventivo, listino o allegato operativo.
- Il menu deve diventare archivio operativo del locale: non solo carta pubblica, ma base viva per eventi, preventivi, Director, allergeni, traduzioni, food cost e pubblicazione sicura.

## Regola Canonica
- Non tutto cio che contiene menu deve finire nei menu eventi.
- Un menu del locale non va salvato in `restaurant_event_menus` solo perche contiene portate e prezzi.
- Formula File Intelligence: non upload passivo. Lettura, comprensione, proposta, conferma, azione, allegato tracciato.
- Ogni azione che pubblica, invia o cambia dati importanti richiede conferma dell'utente.
- Nessuna pagina pubblica deve esporre dati se il menu non e pubblicato esplicitamente.
- Un menu non e mai pubblico solo perche esiste: serve `publication_status='published'` dopo azione esplicita.
- La UI non deve mostrare una carta come pubblicata se la chiamata API fallisce.
- Il QR fisico punta al link stabile del locale e non a un token rigenerabile.
- Il QR non viene mostrato nella pagina cliente.
- ChefLogic e simili sono ispirazione di logica prodotto, mai fonte da copiare.

## Confini Modulo
- Menu del Locale: carta reale del ristorante, aggiornata e riusabile nel servizio ordinario.
- Menu Eventi: pacchetti, proposte evento, banchetti, cerimonie, formule gruppo e offerte per richieste cliente.
- Menu personalizzati: varianti create per un cliente, una data o una richiesta specifica.
- Preventivi: proposta commerciale con prezzi, condizioni, caparra, validita e testo cliente.
- Listini: materiali prezzi non ancora trasformati in menu operativo.
- Allegati: file originali tracciati in `restaurant_files`, privati e tenant-safe.
- Schede piatto future: base operativa per ingredienti, allergeni, foto, traduzioni, food cost, margini, eventi e pubblicazione.

## Runtime Admin Esistente
- `/admin/menu`: libreria carte/menu del locale, import file, creazione manuale, stampa/PDF, bozze salvate, stati e azioni pubblicazione, link stabile e QR SVG.
- `/admin/menu/import-review`: revisione grande, sezioni e voci modificabili, prezzi, allergeni, note, immagini, salvataggio in `restaurant_menus`.
- `GET /api/admin/menu`: lista menu del locale per tenant.
- `POST /api/admin/menu`: crea o aggiorna menu, collega eventuale file origine, sincronizza candidati riordino.
- `GET/PATCH/DELETE /api/admin/menu/[id]`: dettaglio, modifica parziale, archiviazione soft.
- `POST /api/admin/menu/[id]/publication/check`: controlla carta, salva avvisi/bloccanti, non cambia `publication_status`.
- `POST /api/admin/menu/[id]/publication/ready`: segna pronta se la checklist passa, blocca carte archiviate.
- `POST /api/admin/menu/[id]/publication/publish`: pubblica solo se checklist e scrittura DB passano, blocca carte archiviate, genera token/slug e ritenta su duplicati.
- `POST /api/admin/menu/[id]/publication/pause`: sospende senza cancellare token, blocca carte archiviate.
- `POST /api/admin/menu/[id]/publication/regenerate-token`: rigenera token/versione, non pubblica, blocca carte archiviate.
- Tabella reale: `restaurant_menus` con `name`, `kind`, `logo_text`, `logo_image`, `season`, `note`, `sections`, `source_file_*`, `status`, `publication_status`, `public_slug`, `public_token`, audit pubblicazione, `source`.
- Kind reali: `food`, `tasting`, `daily`, `wine`, `cocktail`, `beverage`, `dessert`, `price_list`, `custom`.

## Runtime Pubblico Esistente
- `/m/[token]`: pagina pubblica menu tokenizzata.
- `/r/[restaurantSlug]/menu`: pagina pubblica stabile per QR fisici e materiali stampati.
- `app/api/public/menu/[token]/route.ts`: lettura pubblica fail-closed.
- `app/api/public/restaurants/[slug]/menu/route.ts`: lettura pubblica stabile fail-closed.
- `app/m/[token]/page.tsx`: wrapper pagina pubblica tokenizzata.
- `app/r/[slug]/menu/page.tsx`: wrapper pagina pubblica stabile.
- `app/m/[token]/PublicMenuClient.tsx`: UI pubblica approvata con azioni `Chiama`, `WhatsApp`, `Scrivici`, `Prenota un tavolo`.

Regole vive:
- il cliente vede solo menu pubblicati;
- token non valido, slug non valido o menu non disponibile porta a pagina gentile;
- QR solo lato admin;
- nessun token o dato tecnico visibile al cliente;
- il bottone `Prenota un tavolo` porta a `/r/[slug]`;
- il pulsante WhatsApp usa solo `restaurant.phone` se utilizzabile;
- il QR usa `/r/[restaurantSlug]/menu`.

## Debiti V1 Da Chiudere Prima Di Crescere
- `sections` ora passa da normalizzatore condiviso; gli errori per casi limite possono essere rifiniti ancora, ma la route dettaglio e presente.
- La pagina review contiene ancora molta logica client: dopo i tipi condivisi, estrarre solo se serve per ridurre complessita reale.
- Il salvataggio dalla review usa `POST /api/admin/menu` per nuove carte e `PATCH /api/admin/menu/[id]` quando aggiorna una carta esistente.
- Il localStorage della review ha ora chiave dedicata e fallback legacy: lo step futuro potra rimuovere il fallback solo dopo una finestra di stabilizzazione.
- La pagina `/admin/menu` riusa ancora il componente uploader eventi con `context="restaurant"`, ma chiama la route dedicata Menu del Locale.
- Valutare in step separato se prezzi mancanti e allergeni mancanti devono diventare bloccanti invece di avvisi.
- Alleggerire visivamente `/admin/menu`, oggi funzionale ma ancora affollata.
- Non aprire Menu Intelligence Layer come runtime finche V1 pubblicazione, QR stabile, asset e Nora Menu non sono consolidati.

## RLS e Tenant Safety
- `restaurant_id` obbligatorio su ogni tabella.
- `select` solo membri del ristorante.
- `insert/update/delete` solo `owner/admin/manager`.
- Nessuna query globale non filtrata.
- `service_role` solo server-side e solo dopo guard sessione + membership.
- Fail-closed se mancano tenant, sessione, membership, ruolo o contesto.
- Allegati leggibili solo con membership e signed download.
- Public menu: leggibile solo se `publication_status='published'`, `status <> 'archived'`, token o slug validi e ristorante attivo/pubblico.

## Relazione con `restaurant_files`
- Il file originale resta in bucket privato `restaurant-files`.
- Durante import iniziale: `status=temporary`.
- Dopo salvataggio menu locale: `status=attached`, `linked_type=restaurant_menu`, `linked_id=restaurant_menus.id`.
- Nessun link pubblico permanente al file originale.
- Nora non deve dire "salvato" se il salvataggio o l'attach falliscono.
- Il runtime pubblico non deve esporre `source_file_id`, `source_file_name`, signed URL admin o path storage privati.

## Piano V1 Aggiornato
1. `N.menu.local.roadmap.1`: chiuso con questa roadmap aggiornata sul runtime reale.
2. `N.menu.local.types.1`: chiuso con tipi e normalizzatori condivisi per `restaurant_menus.sections`.
3. `N.menu.local.api.hardening.1`: chiuso con route dettaglio, archiviazione soft e publish guard.
4. `N.menu.local.import.1`: chiuso con API import dedicata Menu del Locale.
5. `N.menu.local.review.polish.1`: chiuso con review piu coerente, localStorage dedicato e update via route dettaglio.
6. `N.menu.local.public.plan.1`: chiuso con piano pubblicazione/QR fail-closed.
7. `N.menu.local.public.schema.1`: chiuso con migration campi pubblicazione, token, slug e checklist audit.
8. `N.menu.local.public.actions.1`: chiuso verde con API admin check/ready/publish/pause/regenerate-token.
9. `N.menu.local.public.admin_ui.1`: chiuso verde con comandi pubblicazione in `/admin/menu`.
10. `N.menu.local.public.runtime.1`: runtime pubblico `/m/[token]` esistente e funzionante.
11. `N.menu.local.public.ui.2-final`: chiuso verde con UI pubblica finale V1 approvata.
12. `N.menu.local.public.ui.whatsapp.1`: chiuso verde con azione WhatsApp nella pagina pubblica Menu del Locale.
13. `N.menu.local.public.admin_ui.2`: chiuso verde con strumenti admin per aprire e copiare il link pubblico della carta pubblicata.
14. `N.menu.local.public.stable_url.1`: chiuso verde con link stabile `/r/[restaurantSlug]/menu` per QR fisici.
15. `N.menu.local.public.qr.1`: chiuso verde con QR SVG admin puntato al link stabile.
16. `N.menu.local.import.guided-destination.1`: prossimo step consigliato, flusso guidato prudente dopo upload file.
17. `N.menu.local.import.append-section.1`: chiuso operativo V1 con merge su carta esistente via `PATCH /api/admin/menu/[id]`.
18. `N.menu.local.import.pdf-layout-hardening.1`: chiuso operativo V1 con sezioni informative per impasti, aggiunte, coperto e legenda allergeni.
19. `N.menu.local.review.final-usability-pass.1`: chiuso operativo V1 con review piu pulita, azioni principali in alto e riepilogo import chiuso.
20. `N.menu.local.cards-list.cleanup.1`: chiuso operativo V1 con lista carte piu leggera, bozza neutra e pubblicata piu evidente.
21. `N.menu.local.items-library.1`: Archivio piatti / Archivio voci menu come base strutturale futura.
22. `N.menu.local.archive.cleanup.1`: chiuso operativo V1 con archivio piatti piu leggibile, segnali doppioni e copy coerente con DB reale.
23. `N.menu.local.archive.readiness-and-nora-read.1`: chiuso operativo V1 con lettura Nora read-only, modifica scheda archivio e checklist piu chiara.
24. `N.menu.local.archive.manage-and-use.1`: chiuso operativo V1 con nuova voce diretta in Archivio, uso in carta come snapshot e doppioni manuali.
25. `N.menu.local.nora.prepare-actions.1`: chiuso operativo V1; Nora prepara modifiche Menu/Archivio, propone cambi prezzo, allergeni, nascondi e aggiungi a carta, ma non applica scritture.
26. `N.menu.local.event-quote-bridge.1`: chiuso operativo V1; usa Archivio/Menu come base per preventivi e menu evento, senza scorciatoie tra Menu Locale e Menu Eventi.
27. `N.menu.local.reorder-bridge.2`: chiuso operativo V1; collegamento menu -> ingredienti/listini/riordino tramite candidati gia generati da carte/listini, Nora read-only e apertura Riordini per conferme operative su articolo, quantita e reparto; nessun ordine automatico e nessun invio a fornitori.
28. `N.menu.local.public.assets.1`: chiuso operativo V1 prudente; Archivio piatti espone lo stato foto della scheda (`nessuna foto`, `foto reale`, `foto migliorata`, `immagine illustrativa`), salvato via API item detail; la carta pubblica mostra solo immagini gia presenti nelle sezioni della carta, senza upload strutturato nuovo, senza migration e senza promesse visive automatiche.
29. `N.menu.local.nora.apply-confirmed-actions.1`: chiuso operativo V1; Nora applica dopo conferma esplicita cambio prezzo, allergeni confermati, voce nascosta/non disponibile e disponibilita in Archivio piatti; la carta pubblica applica override tenant-safe sulle voci collegate senza nuova pubblicazione.
30. `N.menu.local.nora.create-archive-item.1`: chiuso operativo V1; Nora crea una nuova voce in Archivio piatti solo dopo conferma esplicita, come scheda `Da controllare`, senza inserirla automaticamente nella carta pubblica.
31. `N.menu.local.nora.archive-review-screen.1`: chiuso operativo V1; Nora apre la pagina Archivio piatti sulla scheda corretta o sul modulo nuova voce precompilato, poi dopo conferma riapre la scheda creata/modificata per controllo, senza pubblicazione automatica.
32. `N.menu.local.nora.add-archive-item-to-card.1`: chiuso operativo V1; Nora cerca una voce in Archivio e apre la review della carta con la voce gia aggiunta come snapshot da controllare; se manca, prepara prima la creazione Archivio e poi il passaggio in carta. Nessun salvataggio carta o pubblicazione automatica.
33. `N.menu.local.nora.reduce-menu-action-friction.1`: chiuso operativo V1; Nora riduce testo e passaggi nelle azioni Menu, apre subito la schermata corretta quando e sicuro e indica un prossimo click utile, mantenendo conferme su prezzo, allergeni, visibilita, disponibilita e pubblicazione.
34. `N.menu.local.nora.save-draft-after-card-insert.1`: chiuso operativo V1; se Nora inserisce una voce Archivio in una carta non pubblicata, la bozza viene salvata automaticamente come passaggio interno; sulle carte pubblicate non autosalva per proteggere cio che vede il cliente.
35. `N.system.nora-director.operational-autonomy-foundation.1`: chiuso canonico; Nora esegue, Director governa, il ristoratore decide il livello di autonomia, con azioni interne automatiche, conferme rapide su dati sensibili e permessi futuri per autonomia avanzata.
36. `N.menu.local.nora.autonomous-draft-and-publication-flow.1`: chiuso operativo V1 prudente; dopo inserimento Nora e salvataggio automatico della bozza non pubblicata, la review lancia il controllo pubblicazione e mostra cosa manca, senza pubblicare.
37. `N.nora.sidebar-navigation-gap.1`: chiuso operativo; Nora apre le aree reali della sidebar quando il ristoratore lo chiede, inclusi Menu, Archivio piatti, Riordini, Clienti, Staff Hub, Turni, Audio AI, HACCP e Manuale. `Marketing` resta fuori finche manca la route admin reale. Nessuna modifica dati.
38. `N.menu.local.intelligence_layer.1`: Menu Intelligence Layer / Menu del Locale V2, solo sviluppo futuro e non implementazione immediata.

## Prossimo Step Consigliato
- Definire il prossimo micro-step Menu solo dopo controlli verdi: possibili strade sono checklist pubblica V2, asset storage reale, oppure Menu Intelligence Layer V2, ma nessuna va aperta automaticamente.
- Aprire altri hardening PDF solo su casi reali nuovi, senza allargare il parser a tentativi generici.
- Non dichiarare chiuso tutto il modulo Menu.
- Non aprire ancora invio a tutti i reparti.
- Non trasformare il ponte Riordini in ordine automatico o invio a fornitori.
- Non trasformare `photo_mode` in promessa visuale: senza immagine sicura nella carta pubblica non si mostra nulla al cliente.
- Il ponte disponibilita e prezzo vale solo per voci collegate tra carta e Archivio; se il mapping manca, Nora deve fermarsi o chiedere conferma operativa.
- Non aprire Menu Intelligence Layer come runtime finche non viene deciso uno step V2 dedicato.

## Vincoli Vivi
- Patch minima.
- Nessun refactor distruttivo.
- Nessuna migration finche non viene aperto uno step schema esplicito.
- `restaurant_id` ovunque.
- Tenant-safe e fail-closed.
- DBRaw -> normalize -> UI safe.
- Nessun salvataggio dichiarato senza verifica DB reale.
- Nessun testo tecnico nella UI.
- QR solo lato admin, non nella pagina cliente.
- Non copiare layout/testi/naming/flussi da prodotti esterni.
- Ogni funzione operativa chiusa deve aggiornare `docs/cosa-fa-il-sistema.md` con: cosa fa, come arrivarci, dove cliccare, cosa puo chiedere il ristoratore a Nora e quali conferme servono.
- Non dichiarare chiuso tutto il modulo Menu finche restano aperti asset, Nora Menu, Menu Intelligence Layer e successive evoluzioni.
