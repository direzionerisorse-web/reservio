# Menu Pubblico V1 / Foglio Aggiornamenti

## Contesto
- Repository: `MasterPro-73/reservio`
- Branch: `main`
- Progetto locale: `C:\Users\Pc2\Desktop\WEPAX\reservio-restored`
- Produzione: `app.wepax.it`

Questo file allinea il lavoro reale fatto sul Menu del Locale. Non e un prompt runtime e non deve essere importato nel codice.

## Regole stabili
- patch minima;
- tenant-first;
- fail-closed;
- `restaurant_id` sempre dove serve;
- nessun cross-tenant leak;
- linguaggio da ristoratore, non da sviluppatore;
- niente termini tecnici visibili in UI;
- niente dipendenze nuove se non richieste;
- non toccare `assistant_v7`, `package.json`, migration o runtime non richiesti.
- ogni funzione operativa chiusa deve aggiornare `docs/cosa-fa-il-sistema.md`, spiegando cosa fa per il ristoratore, come arrivarci, dove cliccare e cosa si puo chiedere a Nora quando rilevante.

## Stato consolidato Menu Pubblico V1
Il Menu del Locale ora ha:
- schema pubblicazione;
- helper pubblicazione;
- API admin fail-closed;
- UI admin per controllare, preparare, pubblicare, sospendere e rigenerare link;
- runtime pubblico tokenizzato `/m/[publicToken]`;
- runtime pubblico stabile `/r/[restaurantSlug]/menu`;
- UI pubblica menu approvata;
- pulsante WhatsApp pubblico se il numero del locale e utilizzabile;
- strumenti admin per aprire e copiare il link stabile;
- QR SVG lato admin, scaricabile e puntato al link stabile.

Il modulo Menu del Locale non e chiuso definitivamente: restano asset pubblici, Nora Menu, Menu Intelligence Layer e successive evoluzioni.

## Step chiusi principali

### N.menu.local.import.structured-items.1
Normalizzazione import piu generale per distinguere meglio nome voce, descrizione/dettagli, prezzo e informazioni specifiche.

Regole:
- non deve essere un fix solo per vini;
- deve valere anche per bevande, cocktail, pietanze, dessert e listini;
- il nome della voce deve restare corto e leggibile;
- ingredienti, uvaggi, cantina, abbinamenti e dettagli devono stare in descrizione, tag o campi dedicati quando disponibili;
- gli hint di sezione non devono essere troppo larghi: parole come `di mare` o `di terra` non bastano per classificare una voce come pizzeria;
- separatori grafici, pipe, stelle e parole allergeni non devono sporcare il testo principale della voce;
- nessun dato letto dal file e considerato definitivo senza revisione manuale;
- nessuna nuova tabella, migration, API pubblica o dipendenza in questo step.

### N.menu.local.import.quality-pass.1
Pass di qualita sugli import reali prima di crescere ancora con UI e archivio.

Obiettivo:
- ridurre sezioni sbagliate quando il PDF mette una voce nel blocco precedente;
- riconoscere meglio primi, secondi, dessert, pizzeria, impasti e servizio a partire dal testo della riga;
- mantenere le pizze con ingredienti come `pasta sfoglia` in Pizzeria, non in Primi;
- deduplicare voci quasi uguali nella stessa sezione quando nome e prezzo coincidono o una voce contiene l'altra;
- migliorare l'archivio a monte senza cambiare schema, API pubbliche o promesse di lettura perfetta.

Regole:
- l'import resta una bozza da controllare;
- nessun allergene o prezzo diventa definitivo senza revisione;
- patch minima sul parser condiviso;
- nessuna nuova dipendenza.

Fix successivo:
- nelle carte pizza, ingredienti come tonno, salmone, macomer e ovinforth non devono spostare la voce in Secondi o Dessert se la sezione corrente e Pizzeria;
- `tonno` e `salmone` da soli non bastano piu per classificare una riga come Secondi;
- `macomer` e `ovinforth` sono trattati come ingredienti/formaggi, non come prova di Dessert.

### N.menu.local.import.wine-quality-pass.2
Pass dedicato alla carta vini.

Obiettivo:
- ridurre prezzi falsi letti come `1,00 euro` nelle carte vini;
- ampliare le cantine riconosciute dai PDF reali;
- separare meglio nome vino, cantina, dettagli e abbinamento;
- tenere gli abbinamenti fuori dal nome della voce;
- ripulire denominazioni e frammenti tipo `vino da` quando restano appesi al nome;
- non dichiarare la lettura vini definitiva: resta bozza da controllare.

Regole:
- niente nuove API o schema;
- prezzo vino sotto 4 euro viene ignorato come probabile rumore;
- deduplica e parsing restano prudenti.

### N.menu.local.review.wine-fields.1
Rendere la review della Carta vini piu leggibile senza cambiare il parser.

Obiettivo:
- quando la carta e di tipo `Carta vini`, ogni riga deve mostrare nome vino, prezzo e dettagli separati;
- cantina, annata, zona, dettagli e abbinamento devono essere leggibili sotto il nome;
- il ristoratore deve capire cosa correggere senza aprire ogni voce al buio;
- nessuna nuova tabella, migration o API;
- resta bozza da controllare prima di pubblicazione.

### N.menu.local.import.recovery-rows.1
Recupero controllato delle righe scartate dal parser.

Obiettivo:
- mostrare in review le righe non importate ma potenzialmente utili;
- non inserirle automaticamente nella carta;
- permettere al ristoratore di scegliere la sezione e aggiungerle come voce;
- permettere di ignorarle;
- conservare approccio fail-closed.

Regole:
- solo righe UI-safe e limitate;
- nessuna pubblicazione automatica;
- nessuna nuova API pubblica, schema o dipendenza;
- una riga recuperata resta da controllare prima di salvare o pubblicare.

Fix successivo:
- le righe recuperate devono essere mostrate con testo ripulito dai separatori del PDF;
- la sezione suggerita deve usare il contenuto della riga quando possibile, senza partire sempre dalla prima sezione;
- la scelta resta comunque manuale e modificabile dal ristoratore.

Nota carta vini reale:
- cantine come Contini, Sella & Mosca, Argiolas e Capichera non sono nomi vino;
- Vermentino, Torbato, Nasco, Vernaccia e Semidano orientano verso bianchi sardi quando il produttore e sardo;
- Cannonau, Carignano, Bovale, Monica e Cagnulari orientano verso rossi sardi;
- Bollicine deve restare per segnali forti come Prosecco, Champagne, Brut, Cuvee, Cartizze o Valdobbiadene, non come fallback generale.

### N.menu.local.import.wine-table-parser.1
Lettura PDF carta vini per colonne quando la pagina contiene intestazioni parallele.

Obiettivo:
- evitare che una riga orizzontale mescoli Bollicine, Bianchi di Sardegna, Bianchi nazionali, Rossi di Sardegna e Rossi nazionali;
- ricostruire il testo colonna per colonna prima del parser vini;
- mantenere nomi vino, cantine, uvaggi/zone, abbinamenti e prezzi nella sezione corretta;
- ridurre la necessita di recupero manuale delle righe non importate.

Regole:
- nessuna nuova dipendenza;
- nessuna API pubblica o schema;
- parsing ancora bozza da controllare, non verita definitiva;
- fallback invariato per PDF non riconosciuti come tabella vini a colonne.

Fix successivo:
- il blocco `Righe non importate` non deve riproporre righe gia importate nella carta principale;
- quando il PDF produce righe di recupero sporche ma il vino e gia presente, la riga va nascosta dal recupero;
- il recupero resta solo rete di sicurezza per voci realmente escluse.

### N.menu.local.import.recovery-collapse.1
Il recupero manuale delle righe dubbie non deve sporcare la review principale.

Obiettivo:
- mostrare la carta importata come contenuto principale;
- tenere le righe dubbie chiuse di default;
- aprire il dettaglio solo con azione esplicita del ristoratore;
- usare copy chiaro: `Righe dubbie tenute fuori`, non linguaggio tecnico.

Regole:
- nessuna riga dubbia entra automaticamente nella carta;
- il recupero resta disponibile se manca qualcosa;
- niente nuove API, schema o dipendenze.

### N.menu.local.compose.sections-from-archive.1
Composizione veloce della carta usando blocchi interi dall'Archivio piatti.

Obiettivo:
- il ristoratore non deve aggiungere sempre una voce alla volta;
- deve poter aggiungere una sezione intera gia salvata, per esempio Pizzeria, Cocktail, Bollicine, Dessert, Impasti e aggiunte;
- la sezione aggiunta resta nella carta come bozza da controllare prima di salvare/pubblicare;
- se una sezione compatibile esiste gia, le voci vengono accodate invece di creare confusione con sezioni duplicate.

Regole:
- nessuna pubblicazione automatica;
- prezzi, descrizioni e allergeni restano da controllare;
- nessuna nuova tabella o migration nello step V1;
- usare solo archivio tenant-safe gia disponibile.

### N.menu.local.guided-publishing-flow.1
Tutor operativo nella pagina Menu del Locale, da costruire come evoluzione successiva.

Obiettivo:
- guidare dall'importazione alla pubblicazione senza trasformare la pagina in un pannello complicato;
- mostrare il prossimo passo consigliato;
- aiutare a scegliere tra caricare file, creare sezione, aggiungere blocco da archivio, controllare prezzi/allergeni, preparare pubblicazione;
- preparare il terreno per Nora, ma funzionare anche senza chat AI.

Copy guida:
- linguaggio da ristoratore;
- niente termini tecnici;
- niente promesse di pubblicazione automatica;
- fail-closed quando mancano prezzi, allergeni, tenant o conferme.

Collegamento trasversale:
- guida generale: `docs/wepax-guided-operations-layer-v1.md`;
- il Menu del Locale e il primo pilota del Guided Operations Layer;
- la stessa mappa deve essere comprensibile dalla UI e da Nora;
- Nora deve poter spiegare cosa fare nella pagina senza promettere salvataggi, pubblicazioni o conferme non avvenute.

Runtime V1 avviato:
- nella review Menu del Locale il box `Prossimo passo` non e piu statico;
- legge numero voci, prezzi mancanti, allergeni da controllare e stato salvataggio;
- propone azioni rapide: sezione da archivio, sezione vuota, salva bozza, anteprima;
- resta prudente: non promette pubblicazione, allergeni confermati o aggiornamento del menu pubblico.

### N.menu.local.guided-publishing-flow.1-fix
Rendere il flusso guidato percepibile come percorso operativo, non come bottone nascosto.

Decisioni:
- dalla lista carte, `Aggiungi blocco` apre la review e mostra subito il selettore dei blocchi da archivio;
- nella review il box diventa `Guida rapida` con percorso esplicito: aggiungi blocchi, controlla prezzi/allergeni, salva bozza, prepara pubblicazione;
- copy principale: `Aggiungi blocco dall'archivio` e `Crea sezione vuota`;
- il selettore parla di blocchi interi come Pizze, Cocktail, Dessert o Vini;
- nessuna pubblicazione automatica e nessuna modifica di schema.

### N.menu.local.guided-menu-orientation.1
Orientamento visibile nelle pagine Menu per chi non conosce il flusso.

Decisioni:
- la pagina `Le mie carte` deve spiegare in modo breve il percorso: carica/crea, controlla, completa con archivio, pubblica;
- l'Archivio piatti deve spiegare ricostruisci, controlla e riusa;
- il popup `Nuova voce` deve chiarire che la prima scelta e cercare nell'archivio, poi creare a mano solo se la voce non esiste;
- la guida deve restare UI-safe, breve e in linguaggio da ristoratore;
- Nora dovra in futuro conoscere lo stesso percorso per spiegare la pagina senza inventare azioni o promettere pubblicazioni.

### N.menu.local.quick-compose.1
Composizione piu veloce della carta dalla review.

Decisioni:
- la colonna sinistra della review deve avere una sezione `Composizione veloce`;
- l'azione primaria e `Aggiungi blocco pronto`, cioe una categoria intera dall'Archivio piatti;
- `Crea sezione vuota` resta disponibile, ma come scelta secondaria;
- dentro ogni sezione il comando deve dire `Voce singola`, per distinguere la riga singola dal blocco intero;
- la guida rapida usa azioni piu grandi e descrittive: blocco dall'archivio oppure sezione vuota;
- nessuna nuova API, schema o pubblicazione automatica.

### N.menu.local.review.final-usability-pass.1
Pass finale di usabilita della review Menu del Locale.

Decisioni:
- la pagina review deve sembrare una pagina da ristoratore, non un laboratorio di import;
- `Guida rapida` mette in alto le azioni operative: `Aggiungi blocco pronto`, `Salva bozza`, `Prepara pubblicazione` e `Nuova sezione vuota`;
- `Aggiungi blocco pronto` indica una categoria intera dall'Archivio piatti, mentre `Voce singola` resta dentro ogni sezione;
- il riepilogo lettura file resta disponibile ma chiuso come dettaglio, per non sporcare la carta principale;
- le righe dubbie restano chiuse di default e funzionano solo come rete di sicurezza;
- nessun parser, DB, migration, API pubblica o dipendenza toccati.

### N.menu.local.cards-list.cleanup.1
Pulizia leggera della lista `Le mie carte`.

Decisioni:
- non cambiare il comportamento delle bozze: una bozza e normale e non va trattata come errore;
- non cambiare l'archiviazione, gia sufficiente per questo passaggio;
- rendere la carta pubblicata piu distinguibile senza aggiungere rumore;
- spostare il prossimo passaggio dentro lo stato della card, evitando banner gialli pesanti su ogni bozza;
- mantenere azioni semplici: modifica carta, aggiungi blocco, importa altre voci, link/QR quando pubblicata;
- nessun parser, DB, migration, API pubblica o dipendenza toccati.

### N.menu.local.admin.archive-card.1
Azione admin per togliere una carta salvata dalla lista operativa.

Regole:
- usare archiviazione soft, non cancellazione fisica;
- azione visibile come `Archivia carta`;
- conferma utente obbligatoria;
- `restaurant_id` obbligatorio via guard API;
- dopo archiviazione la carta non resta nella lista delle carte operative;
- `Ricomincia` resta distinto: pulisce la revisione locale, non archivia una carta salvata.

### N.menu.local.public.actions.1
API admin pubblicazione chiuse verdi.

Commit principali:
- `50ef393` feat(menu): expose publication patch type
- `ca5ca9a` feat(menu): add admin menu access helper
- `4adb705` fix(menu): keep publication db errors operational
- `84fb019` feat(menu): add publication check action
- `35f6eea` feat(menu): add publication ready action
- `f0de256` feat(menu): add publication publish action
- `7695ea1` feat(menu): add publication pause action
- `12b0ebb` feat(menu): add publication token regeneration action

### N.menu.local.public.admin_ui.1
UI admin pubblicazione chiusa verde.

Commit:
- `15adac4` feat(menu): add admin publication controls

File:
- `app/admin/menu/page.tsx`

### N.menu.local.public.ui.2-final
UI pubblica menu finale chiusa verde.

Commit:
- `4819265e` fix(menu): align public menu header with horizontal logo

File:
- `app/m/[token]/PublicMenuClient.tsx`

### N.menu.local.public.ui.whatsapp.1
Azione WhatsApp nella pagina pubblica chiusa verde.

Commit:
- `0dbb6a76` feat(menu): add whatsapp action to public menu

File:
- `app/m/[token]/PublicMenuClient.tsx`

### N.menu.local.public.admin_ui.2
Strumenti admin per aprire e copiare il link pubblico chiusi verdi.

Commit:
- `6184a194` feat(menu): add admin public link tools

File:
- `app/admin/menu/page.tsx`

### N.menu.local.public.stable_url.1
Link stabile pubblico del Menu del Locale chiuso verde.

Commit:
- `175c050` fix(menu): allow stable public menu slug source

File:
- `app/api/public/restaurants/[slug]/menu/route.ts`
- `app/r/[slug]/menu/page.tsx`
- `app/m/[token]/PublicMenuClient.tsx`

Risultato:
- `/r/[restaurantSlug]/menu` apre la carta pubblicata valida del locale;
- se non esiste carta pubblicata valida, mostra `Carta non disponibile`;
- `/m/[publicToken]` resta link tecnico e revocabile;
- il QR fisico deve usare il link stabile.

### N.menu.local.public.qr.slug_payload.1
Slug ristorante disponibile nel payload admin menu e link stabile visibile in admin.

Commit:
- `15dc24a` feat(menu): expose restaurant slug for stable admin link
- `1f7f508` feat(menu): show stable public menu link in admin

File:
- `app/api/admin/menu/route.ts`
- `app/admin/menu/page.tsx`

### N.menu.local.public.qr.1
QR fisico del Menu del Locale lato admin chiuso verde.

Commit:
- `a056415` feat(menu): add stable qr svg helper
- `8c1ad96` fix(menu): keep qr function patterns intact
- `0b916f2` feat(menu): show stable qr svg in admin menu

File:
- `lib/restaurant-menu/public-menu-qr.ts`
- `app/admin/menu/page.tsx`

Risultato:
- QR SVG generato solo lato admin;
- QR visibile sulla carta pubblicata;
- QR scaricabile come SVG;
- QR puntato sempre a `/r/[restaurantSlug]/menu`;
- il QR apre correttamente il Menu del Locale;
- nessun uso di `/m/[publicToken]` come destinazione del QR fisico;
- nessuna modifica alla pagina cliente;
- nessuna nuova API;
- nessuna migration;
- nessuna dipendenza esterna.

Controlli:
- `npm run lint -- "lib/restaurant-menu/public-menu-qr.ts" "app/admin/menu/page.tsx"` verde;
- `npm run typecheck` verde;
- deploy produzione verificato su `app.wepax.it/admin/menu`.

## Runtime pubblico esistente
- `app/api/public/menu/[token]/route.ts`
- `app/m/[token]/page.tsx`
- `app/m/[token]/PublicMenuClient.tsx`
- `app/api/public/restaurants/[slug]/menu/route.ts`
- `app/r/[slug]/menu/page.tsx`

Regole:
- lettura pubblica solo per carta pubblicata;
- pagina gentile se carta non disponibile;
- niente allegati originali pubblici;
- niente dati interni visibili al cliente;
- link stabile per QR fisico: `/r/[restaurantSlug]/menu`.

## Azioni admin disponibili
- `Controlla carta`
- `Segna pronta`
- `Pubblica`
- `Sospendi`
- `Rigenera link`
- `Apri menu pubblico`
- `Copia link stabile`
- `Scarica QR SVG`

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
Preview leggibile dopo upload Menu del Locale.

Commit principali:
- `b4b1d3a` fix(menu): show readable import preview
- `5786d77` fix(menu): improve readable import preview
- `d3dfd30` fix(menu): improve pizza pdf line extraction
- `886a827` fix(menu): import all readable menu sections
- `d01faac` fix(menu): preserve ingredients in import review
- `1d208f6` fix(menu): infer allergens in import review

Risultato reale:
- dopo upload in contesto Menu del Locale, la UI non deve piu mostrare come informazione principale `Documento da controllare` o `affidabilita bassa`;
- la card mostra `File letto`, prime voci lette, sezioni individuate e azioni prudenti;
- la pagina `/admin/menu/import-review` usa tutte le sezioni/candidate lette, non solo la prima;
- nomi, prezzi e ingredienti vengono separati meglio quando il PDF contiene righe menu leggibili;
- gli allergeni vengono suggeriti in modo prudente da ingredienti evidenti, restando da controllare dal ristoratore.

Stato reale:
- chiuso come miglioramento operativo utile, ma non come parser PDF definitivo;
- su PDF grafici a colonne/categorie laterali, la lettura puo ancora creare sezioni improprie o non leggere tutto perfettamente;
- il ristoratore deve sempre controllare voci, prezzi, descrizioni e allergeni prima di salvare o pubblicare.

Regola:
- non promettere archivio piatti aggiornato, pubblicazione automatica o allergeni definitivi;
- non dichiarare `N.menu.local.import.readable-preview.1` come parser perfetto;
- se il browser mostra una vecchia revisione, pulire localStorage o rifare upload: la review usa il payload salvato al momento dell'upload.

Prossimo hardening tecnico consigliato, separato:
- `N.menu.local.import.pdf-layout-hardening.1`: migliorare lettura PDF grafici a coordinate, colonne, categorie laterali, nomi in grassetto e ingredienti/prezzi separati.

### 1c. N.menu.local.import.pdf-layout-hardening.1
Hardening leggero della lettura PDF grafici.

Commit:
- `229feed` fix(menu): keep pizza import service rows
- `9b44a6e` fix(menu): treat import info rows as informational

Risultato reale:
- le righe informative dei PDF pizze non vengono confuse con pizze;
- righe come impasti, aggiunte, integrale, multicereale, premium o affumicati restano recuperabili nella sezione `Impasti e aggiunte`;
- servizio e coperto restano recuperabili nella sezione `Servizio e informazioni`;
- la legenda allergeni resta recuperabile nella sezione `Informazioni allergeni`;
- le voci principali restano separate dalle righe informative;
- le sezioni informative non vengono piu contate come voci problematiche senza prezzo/allergeni/descrizione;
- la review mostra le righe informative senza badge forte `Prezzo mancante`;
- gli hint troppo larghi come `formaggi` o `dolce` non spostano piu ingredienti dentro sezioni sbagliate;
- nessuna nuova API, DB, migration o dipendenza.

Regola:
- queste righe non sono rumore da buttare, ma contenuto informativo modificabile dal ristoratore;
- non sono ancora Archivio piatti o schede voce normalizzate;
- restano da controllare manualmente prima di salvare/pubblicare.

### 1d. N.menu.local.import.wine-layout-hardening.1
Hardening mirato per carta vini.

Risultato:
- quando il file viene classificato come `wine_list`, il parser usa sezioni dedicate alla carta vini;
- intestazioni come `Bollicine`, `Bianchi di Sardegna`, `Bianchi nazionali`, `Rossi di Sardegna`, `Rossi nazionali`, `Rosati` e `Vini dolci` restano sezioni vino;
- parole presenti negli abbinamenti, come aperitivo, primi piatti, mare, pasticceria o dessert, non devono spostare le bottiglie in categorie food;
- preview e review devono restare coerenti con la natura della carta caricata;
- nessuna nuova API, DB, migration o dipendenza.

Regola:
- la lettura della carta vini resta una bozza da controllare;
- non promettere categorizzazione perfetta o pubblicazione automatica;
- mantenere linguaggio da ristoratore e niente dettagli tecnici in UI.

### 2. N.menu.local.import.append-section.1
Aggiunta reale delle voci importate dentro una sezione della carta esistente.

Commit:
- `431f443` fix(menu): append imports to existing menu

Caso reale:

```txt
PDF Pizze caricato
↓
scelta carta pubblica esistente
↓
review con merge prudente sulla carta esistente
↓
revisione voci
↓
PATCH carta esistente se sufficiente
↓
Voci salvate nella carta esistente dopo conferma.
```

Risultato reale:
- la review riconosce `destination=public-card`;
- se possibile carica la carta esistente tramite `menuId`;
- in assenza di `menuId`, usa una carta pubblicata/food come target prudente;
- unisce le sezioni importate con quelle gia presenti, accodando le voci su sezioni compatibili come Pizze/Pizzeria;
- salva via `PATCH /api/admin/menu/[id]`;
- non introduce nuove API, DB, migration o dipendenze;
- mantiene revisione manuale prima del salvataggio.

Regola:
- lo step e chiuso come merge operativo V1 su `restaurant_menus.sections`;
- non e ancora Archivio piatti;
- non promettere allergeni definitivi o parsing PDF perfetto;
- se la carta e pubblicata, le modifiche salvate aggiornano la carta esistente, ma restano da controllare con il flusso pubblicazione/checklist esistente;
- per selezione manuale avanzata della sezione o deduplica forte, aprire step separato.

### 3. N.menu.local.items-library.1
Archivio piatti / Archivio voci menu.

Stato: aperto in V1 prudente.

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
- derivata dalle carte gia salvate in `restaurant_menus.sections`;
- mostra piatti, prezzi, descrizioni, allergeni suggeriti, impasti, aggiunte, servizio e informazioni allergeni;
- include ricerca e filtro per sezione;
- apre la carta sorgente per la modifica;
- resta chiusa di default per non appesantire la pagina principale;
- non crea ancora una tabella archivio dedicata.

Esito UX:
- la vista derivata e utile come prova, ma se aperta sulla pagina principale diventa troppo rumorosa;
- il prodotto reale deve spostare l'archivio in un punto dedicato o dentro il flusso `Aggiungi voce`;
- per una SaaS multi-tenant e per Nora serve un DB dedicato, non solo una lista derivata dal JSON della carta.

Decisione operativa:
questo step resta strutturale e va evoluto con progettazione V1.1 prima di ogni migration.

Ricognizione utile:
- esiste `menu_items` nello schema storico, ma e troppo povera per l'Archivio piatti moderno;
- non riusare `menu_items` senza audit separato;
- V1 resta `restaurant_menus.sections` JSONB;
- Archivio piatti futuro dovra essere tenant-first, fail-closed e collegabile a `restaurant_files`, `restaurant_menus`, Menu Eventi, preventivi e riordini.
- riferimento prodotto: ChefLogic/ChefLog resta solo ispirazione concettuale; WePAX deve restare proprio, collegato a Nora, Director e workflow del ristorante.

Output atteso dello step:
- V1 runtime derivata dalle carte esistenti;
- decisione schema V1.1;
- confine con `restaurant_menus.sections`;
- flusso "dalla review alla libreria";
- regole allergeni suggeriti vs confermati;
- UX minima admin;
- nessuna migration finche lo schema non e approvato.

### 3b. N.menu.local.items-db.1
Archivio voci multi-tenant vero.

Stato: migration applicata su Supabase remoto; archivio DB disponibile.

Decisione tecnica proposta:
- non riusare la vecchia tabella `menu_items`;
- mantenere `restaurant_menus.sections` come snapshot editoriale/pubblicabile della carta;
- creare un archivio DB dedicato per le schede vive;
- usare una tabella separata per gli utilizzi della voce nelle carte, eventi e preventivi.

Tabelle proposte:
- `restaurant_menu_items`: scheda viva della voce;
- `restaurant_menu_item_usages`: dove quella voce viene usata;
- `restaurant_menu_item_audit_logs`: audit per azioni sensibili e future azioni Nora.

Migration:
- `supabase/migrations/202630012055_restaurant_menu_items_v1.sql`;
- `supabase/migrations/202630012056_restaurant_menu_items_pipeline_alignment.sql`;
- crea solo schema, RLS, indici e commenti;
- non cambia runtime pubblico;
- non modifica `restaurant_menus.sections`.

Verifica 2026-05-21:
- SQL remoto conferma le tabelle `restaurant_menu_items`, `restaurant_menu_item_usages` e `restaurant_menu_item_audit_logs`;
- `npx supabase migration list` mostra `202630012055` e `202630012056` presenti sia in locale sia in remoto;
- l'Archivio piatti salva quindi nel DB dedicato, non solo nel JSON della carta;
- `restaurant_menus.sections` resta lo snapshot della carta pubblicabile;
- `lib/supabase/database.types.ts` non risulta ancora rigenerato con le nuove tabelle, ma le route archivio usano accesso Supabase non tipizzato e non sono bloccate da questo disallineamento.

Integrazione da `WePAX_Modulo_Menu_Pipeline_V1.docx`:
- non adottare i nomi generici `menu_cards/menu_items`: il repo reale usa `restaurant_menus` e `restaurant_menu_items`;
- allergeni come oggetto jsonb con i 14 codici EU: `gluten`, `crustaceans`, `eggs`, `fish`, `peanuts`, `soybeans`, `milk`, `nuts`, `celery`, `mustard`, `sesame`, `sulphites`, `lupin`, `molluscs`;
- disponibilita operativa separata dallo stato editoriale: `available`, `unavailable`, `sold_out`, `seasonal`;
- soft delete/archiviazione come default operativo;
- briefing stampabile servizio come step futuro;
- collegamento eventi tramite `restaurant_menu_item_usages`, non tabella parallela non integrata;
- Nora non certifica allergeni: comunica dati inseriti/confermati dal gestore e invita alla verifica cucina per allergie gravi.

Campi chiave `restaurant_menu_items`:
- `id`, `restaurant_id`;
- `name`, `category`, `kind`;
- `description_customer`, `description_internal`;
- `ingredients` jsonb;
- `allergens_suggested` jsonb;
- `allergens_confirmed` jsonb;
- `allergens_reviewed_at`, `allergens_reviewed_by`;
- `price_label`, `price_amount`, `currency`;
- `food_cost_amount`, `margin_amount`, `margin_percent`;
- `photo_mode`: `none`, `real`, `enhanced`, `illustrative`;
- `image_file_id`;
- `status`: `to_review`, `ready`, `published`, `hidden`, `archived`;
- `source_file_id`, `source_menu_id`, `source_section_title`, `source_item_id`;
- `translations` jsonb;
- `meta` jsonb;
- `created_by`, `updated_by`, `created_at`, `updated_at`, `archived_at`.

Campi chiave `restaurant_menu_item_usages`:
- `id`, `restaurant_id`, `item_id`;
- `target_type`: `restaurant_menu`, `event_menu`, `event_quote`, `daily_menu`, `tasting_menu`, `public_qr`;
- `target_id`;
- `restaurant_menu_id`;
- `section_id`, `section_title`;
- `position`;
- `visibility`: `draft`, `visible`, `hidden`, `archived`;
- `snapshot` jsonb per conservare cosa e stato pubblicato/usato in quel momento;
- audit base.

Regole:
- `restaurant_id` obbligatorio ovunque;
- RLS per membership tenant;
- scrittura solo owner/admin/manager;
- nessun accesso cross-tenant;
- allergeni suggeriti e confermati sempre separati;
- prezzo, allergeni, pubblicazione e visibilita cliente richiedono audit;
- Nora puo leggere e preparare, ma le modifiche reali passano da conferma.

Primo uso runtime consigliato:
- pagina o tab dedicata Archivio piatti, non elenco enorme in `/admin/menu`;
- dentro `Aggiungi voce`, permettere `Scegli da archivio`;
- quando si usa una voce in una carta V1, copiarla nello snapshot `restaurant_menus.sections` e registrare anche l'uso in `restaurant_menu_item_usages`;
- non cambiare automaticamente carte pubblicate senza conferma.

Primo runtime read-only:
- `GET /api/admin/menu/items`;
- usa accesso admin Menu tenant-safe;
- legge solo `restaurant_menu_items` del `restaurant_id` corrente;
- supporta filtri `q`, `category`, `status`, `availability`, `limit`;
- output normalizzato e UI-safe;
- nessuna write action, nessuna pubblicazione, nessuna modifica a `restaurant_menus.sections`.

Prima UI dedicata:
- `/admin/menu/items`;
- pagina separata da `Le mie carte`, per non appesantire la gestione carte;
- categorie a sinistra, voci a destra;
- ricerca, filtro stato e lettura allergeni/prezzo/disponibilita;
- read-only: nessuna modifica DB in questo step.

Primo popolamento controllato:
- `POST /api/admin/menu/items?action=sync-from-menus`;
- pulsante `Aggiorna da carte` in `/admin/menu/items`;
- legge `restaurant_menus.sections` esistenti e crea voci `to_review` in `restaurant_menu_items`;
- registra usage `restaurant_menu` in `restaurant_menu_item_usages`;
- non modifica le carte esistenti;
- non pubblica nulla;
- allergeni dedotti finiscono in `allergens_suggested`, non in `allergens_confirmed`.

Ricostruzione controllata archivio:
- `POST /api/admin/menu/items?action=rebuild-from-menus`;
- pulsante `Ricostruisci da carte` con conferma esplicita;
- archivia solo le voci archivio generate da `restaurant_menus.sections` del tenant corrente;
- archivia i relativi usage;
- ricrea l'archivio dalle carte salvate usando i normalizzatori correnti;
- non modifica `restaurant_menus.sections`;
- non tocca voci create manualmente o da fonti future diverse;
- non pubblica nulla.

Rifinitura lettura archivio:
- contatori `Da controllare`, `Senza prezzo`, `Allergeni da confermare`;
- badge separati per allergeni confermati e allergeni suggeriti;
- prezzo mancante mostrato come dato da controllare, non come errore tecnico.

API dettaglio/modifica voce:
- `GET /api/admin/menu/items/[id]`;
- `PATCH /api/admin/menu/items/[id]`;
- modifica solo la scheda archivio, non le carte pubblicate;
- audit automatico per prezzo, allergeni, stato e disponibilita;
- resta vietato usare questa API per pubblicare o cambiare visibilita cliente senza step dedicato.

Ponte review carta/archivio:
- nella pagina `/admin/menu/import-review`, il modale `Aggiungi voce` puo cercare nell'Archivio piatti;
- la voce scelta viene copiata come snapshot nella sezione corrente di `restaurant_menus.sections`;
- prezzo, descrizione e allergeni restano da controllare prima del salvataggio;
- la review offre ingressi rapidi a `Carica file` e `Archivio piatti`;
- nessuna modifica DB, migration o pubblicazione automatica.

Rifinitura carta vini:
- in creazione/review carta vini, gli abbinamenti letti dal file non devono restare attaccati al nome del vino;
- campi vino da mantenere separati quando riconoscibili: nome, cantina, annata, uvaggio/descrizione, abbinamento e prezzo;
- se il PDF non espone uvaggio, cantina o annata in modo chiaro, lasciare il campo da completare manualmente invece di inventare;
- nel sync verso Archivio piatti, le carte vini alimentano voci `wine` e conservano i dettagli vino nello snapshot.
- l'Archivio deve mostrare le voci vino in modo leggibile anche se alcune voci sincronizzate in precedenza contengono ancora testo sporco;
- non riscrivere o cancellare dati gia salvati senza uno step esplicito di ricostruzione archivio.
- il rebuild non puo correggere bene una carta gia salvata con righe sporche: prima va migliorata la lettura import PDF;
- il parser `wine_list` deve scartare righe che sono solo abbinamenti e tagliare frasi di abbinamento prima del nome.
- per `wine_list` usare un estrattore dedicato: le righe con prezzo sono voci, le righe senza prezzo sono continuazioni/dettagli o rumore;
- non usare il parser food generico per creare voci vino da frasi di abbinamento.
- se il classificatore non assegna `wine_list` ma il testo contiene sezioni vino, denominazioni/vitigni e prezzi, l'estrazione deve comunque usare il ramo `wine_list`.
- la normalizzazione vini deve evitare ripetizioni tra nome, cantina, dettagli e abbinamento: lo stile del vino resta nel nome quando serve, mentre cantina, uvaggio/zona e abbinamento restano campi/note separati;
- quando una riga vino arriva gia etichettata (`Cantina:`, `Uvaggio/zona:`, `Dettagli:`, `Abbinamento:`), la review e l'Archivio devono tagliare il nome prima dell'etichetta invece di riusare indici calcolati sulla stringa sporca;
- la preview uploader deve mostrare testo leggibile da ristoratore e non etichette tecniche interne come `Cantina:` o `Abbinamento:`;
- quando un PDF vini espone vere colonne, l'estrazione PDF deve preservare separatori di colonna e il parser `wine_list` deve leggere nome/stile, cantina, uvaggio-zona, abbinamento e prezzo dalla riga tabellare;
- se il PDF spezza il nome del vino su una riga senza prezzo prima della riga tabellare, quella riga va usata come prefisso del nome e non scartata;
- la ricerca prezzo non deve troncare le righe vini lunghe prima del prezzo finale: molte carte vini hanno abbinamenti lunghi e prezzo in fondo riga;
- nella review carta vini, la nota non deve essere riempita con il fallback generico dei pezzi dopo il nome: cantina e abbinamento restano campi separati;
- in Archivio piatti, la vista vini deve evitare descrizioni duplicate generate da `Abbinamento:` o dalla cantina gia mostrata.
- `Informazioni allergeni`, legende e condizioni non devono diventare voci prodotto nell'Archivio piatti durante sync o rebuild;
- `rebuild-from-menus` deve ricostruire solo da voci collegate alle carte del tenant, senza filtri JSON fragili e senza accesso cross-tenant.

Regola:
- Archivio piatti e carta pubblicabile restano separati;
- aggiungere da archivio non aggiorna automaticamente il cliente finale;
- la propagazione bidirezionale archivio/carte resta uno step futuro dedicato.

### N.menu.local.archive.cleanup.1
Pulizia operativa dell'Archivio piatti / voci.

Obiettivo:
- rendere chiaro che l'Archivio piatti e un archivio DB reale alimentato dalle carte salvate;
- aiutare il ristoratore a cercare, filtrare, controllare prezzo/allergeni e riconoscere possibili doppioni;
- non cancellare o fondere automaticamente voci simili;
- mantenere distinto `Aggiorna da carte` da `Ricostruisci da carte`;
- non promettere che la modifica dell'archivio aggiorni automaticamente la carta pubblica.

Regole:
- nessun parser, DB, migration, API pubblica o dipendenza in questo step;
- niente cancellazioni automatiche;
- i possibili doppioni sono solo segnali di lettura;
- `Nuova voce` manuale resta collegata alla carta/review finche non esiste una creazione diretta della scheda archivio.

### N.menu.local.archive.readiness-and-nora-read.1
Archivio piatti piu utile per controllo, modifica prudente e lettura Nora.

Decisioni:
- Nora puo leggere `restaurant_menu_items` in modo tenant-safe e rispondere su voci, prezzi mancanti, allergeni da confermare e stato di controllo;
- la lettura Nora e solo read-only: non cambia prezzi, allergeni, visibilita cliente, pubblicazione o carte salvate;
- la checklist pubblicazione usa avvisi piu chiari con conteggio per prezzi, allergeni, descrizioni e foto;
- prezzi, allergeni e descrizioni restano avvisi non bloccanti in questo step;
- `/admin/menu/items` permette di aprire `Modifica scheda` e aggiornare nome, categoria, descrizione cliente, prezzo, stato, disponibilita e allergeni confermati;
- la modifica usa `PATCH /api/admin/menu/items/[id]`, quindi resta tenant-safe e mantiene audit per prezzo, allergeni, stato e disponibilita;
- la modifica della scheda archivio non aggiorna automaticamente `restaurant_menus.sections` e non cambia cosa vede il cliente;
- nessuna nuova migration, nessun parser, nessuna API pubblica e nessuna dipendenza toccati.

### N.menu.local.archive.manage-and-use.1
Archivio piatti operativo per creazione manuale, riuso in carta e controllo doppioni.

Decisioni:
- `/admin/menu/items` permette di creare una nuova voce direttamente in Archivio piatti;
- la nuova voce nasce `Da controllare`, non entra in nessuna carta e non diventa pubblica;
- la pagina Archivio offre un ingresso `Usa in carta` verso la review, dove voce singola e blocco intero vengono copiati nella carta come snapshot;
- l'aggiunta alla carta resta una copia da controllare: nessun legame live con la scheda archivio;
- i possibili doppioni sono filtrabili e controllabili manualmente;
- nessuna fusione, cancellazione o merge automatico dei doppioni;
- nessuna azione Nora di scrittura, nessuna pubblicazione automatica, nessuna nuova migration, nessun parser e nessuna dipendenza toccati.

### N.menu.local.nora.prepare-actions.1
Nora prepara azioni Menu/Archivio senza scrivere dati.

Decisioni:
- Nora intercetta richieste operative su Archivio/Menu come cambio prezzo, conferma allergeni, nascondi voce e aggiungi alla carta;
- Nora cerca la voce in `restaurant_menu_items` con filtro tenant e prepara una proposta leggibile;
- se ci sono piu voci possibili, Nora chiede di scegliere invece di preparare una modifica ambigua;
- la proposta resta separata dall'applicazione: leggere, proporre, confermare e applicare sono passaggi distinti;
- in questo step Nora non scrive su DB, non cambia prezzi, non conferma allergeni, non nasconde voci e non aggiunge nulla alla carta;
- se arriva una conferma, Nora registra che la conferma e ricevuta ma non applica ancora la modifica;
- nessuna API pubblica, migration, parser, package o pubblicazione automatica toccati.

### N.menu.local.availability.do-first.1
Nora intercetta disponibilita e visibilita Menu/Archivio in linguaggio da servizio.

Decisioni:
- Nora capisce frasi come "bistecca terminata", "rimetti disponibile la margherita" o "nascondi il tiramisu" anche se il ristoratore non cita menu, carta o archivio;
- Nora cerca la voce in `restaurant_menu_items` con filtro `restaurant_id`;
- se trova una sola voce sicura, prepara la modifica `availability_status`/`status` e chiede conferma;
- dopo conferma, applica davvero la modifica in Archivio e scrive audit tramite il flusso gia esistente;
- se trova piu candidate, chiede quale usare invece di aggiornare una voce ambigua;
- se non trova la voce, chiede il nome preciso o rimanda alla creazione voce;
- richieste temporanee come "per stasera" o "fino a domani" salvano il ripristino automatico quando la scadenza e chiara;
- nessuna nuova migration, nessun parser PDF, nessuna pubblicazione automatica e nessuna dipendenza toccati.

### N.menu.local.price.do-first.1
Nora intercetta cambi prezzo Menu/Archivio in linguaggio da ristoratore.

Decisioni:
- Nora capisce frasi come "porta la margherita a 8 euro", "il calice di vermentino oggi costa 6 euro" o "aumenta il tiramisu a 7,50";
- non serve citare esplicitamente menu, carta o archivio se la frase contiene una modifica prezzo chiara;
- Nora cerca la voce in `restaurant_menu_items` con filtro `restaurant_id`;
- se trova una sola voce sicura, prepara la modifica `price_label`/`price_amount` e chiede conferma;
- dopo conferma, applica davvero il prezzo in Archivio e scrive audit tramite il flusso gia esistente;
- se trova piu candidate, chiede quale usare;
- se manca il prezzo o la voce non e sicura, non scrive nulla;
- richieste temporanee come "oggi" o "per stasera" salvano il ripristino automatico quando la scadenza e chiara;
- nessuna nuova migration, nessun parser PDF, nessuna pubblicazione automatica e nessuna dipendenza toccati.

### N.ops.scheduled-actions.foundation.1
Coda generica per azioni operative programmate.

Decisioni:
- nuova tabella `ops_scheduled_actions` per azioni differite tenant-safe;
- route protetta `/api/jobs/scheduled-actions/run` per eseguire job scaduti;
- niente `pg_net`, niente cron DB, niente schedule dentro Supabase;
- secret supportati: `SCHEDULED_ACTIONS_SECRET` oppure fallback `CRON_SECRET`;
- primo action type: `menu.restore_item_fields.v1`;
- quando Nora applica prezzo/disponibilita/stato temporanei, salva anche il ripristino con i valori precedenti se la scadenza e chiara;
- il ripristino scrive audit `restaurant_menu_item_audit_logs` con source `system`;
- nuovo action type: `reminder.create.v1`, per creare promemoria interni WePAX/Director/Nora alla scadenza;
- step `N.ops.scheduled-actions.telegram-delivery.1`: se Telegram e collegato al ristorante, il job prova anche l'invio Telegram reale dei promemoria scaduti e registra `sent`/`failed`;
- step `N.ops.scheduled-actions.status-read.1`: Nora legge gli ultimi promemoria e spiega stato, scadenza, tentativi, errore eventuale ed esito Telegram;
- step `N.ops.scheduled-actions.cancel-reminder.1`: Nora annulla un promemoria ancora in attesa quando la richiesta individua un solo target;
- step `N.ops.scheduled-actions.operational-followups.1`: Nora salva follow-up operativi classificati per eventi/preventivi, riordini, staff, HACCP e notifiche usando la stessa coda;
- step `N.ops.scheduled-actions.director-carryover.1`: i follow-up elaborati entrano nella memoria/carryover Director come priorita vive;
- step `N.ops.scheduled-actions.open-summary.1`: Nora sintetizza cosa resta da presidiare per area, inclusi errori job e Telegram falliti;
- step `N.ops.scheduled-actions.open-summary-actions.1`: Nora filtra il quadro per area e propone la prima mossa operativa;
- Web Push, email e WhatsApp restano step delivery separati;
- il cron Vercel non viene ancora aggiunto a `vercel.json`: va attivato solo dopo migration applicata e prova `dry=1`.

### N.menu.local.event-quote-bridge.1
Archivio/Menu del Locale come base controllata per preventivi e menu evento.

Decisioni:
- Nora puo leggere `restaurant_menu_items` e preparare una base per preventivo o menu evento;
- la base viene aperta nel builder Eventi con voci candidate, note prudenziali e controllo manuale;
- nessun menu evento viene salvato automaticamente;
- nessun preventivo viene creato automaticamente;
- nessuna voce della carta del locale viene collegata live al menu evento;
- il bridge intercetta solo richieste che citano Archivio/Menu del Locale come base per preventivo/evento;
- se mancano voci sicure, Nora chiede categoria o nome preciso invece di inventare;
- restano separati Menu Locale, Menu Eventi, preventivi, listini e allegati;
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

## Sviluppo futuro stabile: Menu Intelligence Layer / Menu del Locale V2
Il menu dovra evolvere da semplice carta pubblica a archivio operativo intelligente dei piatti, collegato a Nora, Director, eventi, preventivi, allergeni, traduzioni, food cost, foto e pubblicazione fail-closed.

Principio prodotto:
- ChefLogic/ChefLog e prodotti simili confermano che il mercato si muove verso menu AI, allergeni, traduzioni, foto e food cost;
- WePAX non deve copiarli: deve collegare queste logiche a prenotazioni, eventi, preventivi, sala, QR, Nora, Director, clienti, allergeni, marginalita e operativita;
- il menu non e un gestionale QR isolato, ma un organo vivo del sistema operativo del ristorante.

Ogni piatto dovra poter diventare una scheda viva con:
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

Regole future:
- Nora potra aiutare con richieste come `aggiungimi aragosta a 120 euro`, `cambiami il prezzo del tagliere`, `nascondi questo piatto`, `aggiungi allergeni`, `prepara un menu festa da 35 euro`, ma con conferma per prezzo, pubblicazione, allergeni e visibilita cliente;
- allergeni fail-closed: Nora puo suggerire, il ristorante conferma;
- traduzioni assistite, non fredde, con stato da controllare o approvata;
- foto distinte tra reale, migliorata e illustrativa, evitando promesse visive ingannevoli verso il cliente;
- Director potra usare food cost, margine e popolarita per suggerimenti spiegabili e tenant-safe.

Regola guida:
`WePAX decide. Nora capisce. Il modello esterno rifinisce.`

## Pipeline operativa confermata
1. `N.menu.local.archive.readiness-and-nora-read.1` - chiuso operativo V1: Nora legge l'Archivio piatti tenant-safe, checklist piu chiara, scheda dettaglio/modifica controllata, nessuna scrittura Nora e nessuna pubblicazione automatica.
2. `N.menu.local.archive.manage-and-use.1` - chiuso operativo V1: crea nuova voce direttamente in Archivio, aggiungi voce o blocco da Archivio alla carta, gestisci doppioni manualmente, nessun merge automatico, aggiunta alla carta come snapshot e non come legame live.
3. `N.menu.local.nora.prepare-actions.1` - chiuso operativo V1: Nora prepara modifiche Menu/Archivio, propone cambi prezzo, allergeni, nascondi e aggiungi a carta; conferma obbligatoria prima di scrivere; nessuna applicazione reale in questo step.
4. `N.menu.local.event-quote-bridge.1` - chiuso operativo V1: usare Archivio/Menu come base per preventivi e menu evento, senza scorciatoie tra Menu Locale e Menu Eventi.
5. `N.menu.local.reorder-bridge.2` - chiuso operativo V1: collegamento menu -> ingredienti/listini/riordino tramite candidati gia generati da carte/listini, lettura Nora tenant-safe, apertura Riordini per conferma manuale di articolo, quantita e reparto; nessun ordine automatico e nessun invio a fornitori.
6. `N.menu.local.public.assets.1` - chiuso operativo V1 prudente: Archivio piatti espone lo stato foto della scheda (`nessuna foto`, `foto reale`, `foto migliorata`, `immagine illustrativa`), salvato via API item detail; la carta pubblica continua a mostrare solo immagini gia presenti nelle sezioni della carta, senza upload strutturato nuovo, senza migration e senza promesse visive automatiche.
7. `N.menu.local.nora.apply-confirmed-actions.1` - chiuso operativo V1: Nora applica dopo conferma esplicita cambio prezzo, allergeni confermati, voce nascosta/non disponibile e disponibilita della voce in Archivio piatti; le route pubbliche applicano gli override tenant-safe delle voci collegate alla carta, quindi prezzo e disponibilita aggiornati non richiedono una nuova pubblicazione della carta. Nessuna pubblicazione automatica, nessun invio cliente e nessun ordine fornitore.
8. `N.menu.local.nora.create-archive-item.1` - chiuso operativo V1: Nora crea una nuova voce in Archivio piatti solo dopo conferma esplicita, con prezzo facoltativo, categoria/tipo prudente e stato `Da controllare`; la nuova voce non entra automaticamente nella carta pubblica.
9. `N.menu.local.nora.archive-review-screen.1` - chiuso operativo V1: quando Nora prepara modifiche o nuove voci di Archivio, apre la pagina Archivio piatti sulla scheda corretta o sul modulo precompilato; dopo conferma e scrittura reale riapre la scheda creata/modificata per controllo, senza pubblicazione automatica.
10. `N.menu.local.nora.add-archive-item-to-card.1` - chiuso operativo V1: Nora cerca la voce in Archivio e apre la review della carta pubblica con la voce aggiunta come snapshot da controllare; se la voce manca, prepara prima la creazione in Archivio e dopo conferma puo aprire la review con quella voce. Nessun salvataggio carta o pubblicazione automatica.
11. `N.menu.local.nora.reduce-menu-action-friction.1` - chiuso operativo V1: Nora risponde in modo piu operativo e meno procedurale, apre subito la schermata corretta quando l'azione e sicura, conserva l'intenzione originale e indica il prossimo click utile; conferma obbligatoria resta per prezzo, allergeni, visibilita, disponibilita e pubblicazione.
12. `N.menu.local.nora.save-draft-after-card-insert.1` - chiuso operativo V1: quando Nora inserisce una voce Archivio nella review e la carta non e pubblicata, la bozza viene salvata automaticamente come passaggio interno; se la carta e gia pubblicata, niente autosalvataggio per evitare modifiche cliente non confermate. Nessuna pubblicazione automatica.
13. `N.system.nora-director.operational-autonomy-foundation.1` - chiuso canonico: Nora diventa operatrice controllata, Director diventa governo/supervisione, il ristoratore decide il livello di autonomia; azioni interne sicure automatiche, conferma rapida per dati sensibili, autonomia autorizzata come sviluppo futuro.
14. `N.menu.local.nora.autonomous-draft-and-publication-flow.1` - chiuso operativo V1 prudente: dopo inserimento Nora e salvataggio automatico di una bozza non pubblicata, la review lancia anche il controllo pubblicazione e mostra cosa manca o se la carta puo essere preparata; nessuna pubblicazione automatica.
15. `N.nora.sidebar-navigation-gap.1` - chiuso operativo: prima verifica di quanto gia esistente, poi allineamento della navigazione Nora ai target reali della sidebar, inclusi Menu, Archivio piatti, Riordini, Clienti, Staff Hub, Turni, Audio AI, HACCP e Manuale. `Marketing` resta fuori finche manca la route admin reale. Solo apertura schermate, nessuna modifica dati.

Nota:
- `N.menu.local.public.checklist.2` resta possibile, ma non guida la prossima sequenza finche il flusso Archivio/Nora/bridge non e consolidato.

## Fonti esterne riallineate
Materiali storici consultati e da usare solo se coerenti con il repo reale:
- `wepax_nora_file_intelligence_pipeline_2026-05-13_AGGIORNATA.md`: utile per File Intelligence, distinzione Menu Eventi/Menu Locale, splitter DOCX e principio "non tutto cio che contiene menu va negli eventi";
- `wepax_nora_documento_unico_codex_2026-05-12.md`: utile per regole Nora, linguaggio operativo e continuita, ma precedente al consolidamento Menu del Locale;
- `WePAX_Menu_Locale_Architecture_V1.docx`: utile come ispirazione V2 su schede piatto, allergeni, disponibilita, foto e Nora; non va applicato come schema V1 immediato perche il repo ha scelto V1 su `restaurant_menus.sections` JSONB.
