# Menu del Locale / Piano Pubblicazione V1

## Stato
- Step: `N.menu.local.public.plan.1`
- Stato: piano chiuso; step schema `N.menu.local.public.schema.1` chiuso con migration e normalizzatori.
- Data: 2026-05-15
- Repo: `MasterPro-73/reservio`, branch `main`
- Regola madre: un menu non e mai pubblico solo perche esiste. Diventa pubblico solo dopo azione esplicita di pubblicazione.

## Stato Reale Del Repo
- Tabella attuale: `public.restaurant_menus`.
- Campi attuali principali: `restaurant_id`, `name`, `kind`, `logo_text`, `logo_image`, `season`, `note`, `sections`, `source_file_name`, `source_file_id`, `status`, `source`.
- Stati attuali: `draft`, `published`, `archived`.
- Lo stato attuale `published` non basta per il pubblico cliente futuro: resta compatibile, ma va affiancato da `publication_status`.
- Esistono ora a schema `publication_status`, `public_token`, `public_slug` e campi audit pubblicazione. Non esistono ancora route pubbliche menu, QR runtime o API pubblica menu.
- Gli allegati originali in `restaurant_files` sono privati e non devono diventare pubblici automaticamente.

## Stati Di Pubblicazione
- Campo futuro: `publication_status`.
- Valori canonici:
- `draft`: bozza interna, ancora in lavorazione. Visibile al cliente: no.
- `ready`: pronta e controllata, ma non pubblicata. Visibile al cliente: no.
- `published`: carta pubblica attiva. Visibile al cliente: si.
- `paused`: temporaneamente sospesa. Visibile al cliente: no.
- `archived`: storica, non piu usata. Visibile al cliente: no.
- Regola: solo `publication_status = 'published'` abilita il pubblico. Nessun altro stato apre contenuti cliente.

## Campi Schema V1
- Aggiunti a `restaurant_menus` con `N.menu.local.public.schema.1`:
- `publication_status text not null default 'draft'`
- `public_slug text null`
- `public_token text null`
- `published_at timestamptz null`
- `unpublished_at timestamptz null`
- `last_publication_check_at timestamptz null`
- `publication_warnings jsonb not null default '[]'::jsonb`
- `publication_blockers jsonb not null default '[]'::jsonb`
- `public_version integer not null default 1`
- Vincoli applicati:
- check su `publication_status in ('draft','ready','published','paused','archived')`
- unique parziale su `public_token` quando non nullo/vuoto
- unique parziale su `(restaurant_id, public_slug)` quando `public_slug` non nullo/vuoto
- index su `(publication_status, public_token)`
- index su `(restaurant_id, publication_status, updated_at desc)`
- Regola compatibilita: i menu con `status='archived'` partono con `publication_status='archived'`; gli altri restano `draft` salvo scelta esplicita admin futura.

## Checklist Pubblicazione
- Una carta puo diventare pubblica solo se supera una checklist minima.
- Bloccanti:
- `restaurant_id` valido.
- nome menu presente.
- almeno una sezione pubblicabile.
- almeno una voce pubblicabile.
- nessuna voce pubblica con nome vuoto.
- nessuna sezione pubblica vuota.
- `public_token` presente.
- `public_slug` generato o confermato quando si usa link bello.
- azione esplicita di pubblicazione da owner/admin/manager.
- nessun allegato privato esposto nel contenuto pubblico.
- Avvisi non bloccanti:
- allergeni mancanti.
- foto mancanti.
- descrizioni mancanti.
- prezzi da controllare.
- prezzo assente quando esiste una nota chiara tipo "prezzi al banco" o "chiedere al personale".
- Nota prodotto: non bloccare la pubblicazione per foto o allergeni mancanti, ma mostrarli come avvisi interni.

## Regole Sezioni E Voci Pubbliche
- La V1 conserva `sections` JSONB.
- Finche non ci sono campi strutturati `is_visible`, `is_available` e `is_archived`, il pubblico deve derivare in modo prudente:
- se una sezione non ha titolo leggibile o non ha voci leggibili, non esce.
- se una voce non ha nome leggibile, non esce.
- se una voce ha immagine, l'immagine viene mostrata solo se e gia sicura per uso pubblico secondo strategia allegati.
- Step successivo consigliato per editor: introdurre nel normalizzatore campi item/section futuri:
- `isVisible`
- `isAvailable`
- `isArchived`
- `description`
- `publicNote`
- `publicImageId`
- Regola pubblica futura:
- sezione visibile solo con `section.is_visible = true`.
- voce visibile solo con `item.is_visible = true`, `item.is_available = true`, `item.is_archived = false`.

## Link Pubblici
- Link bello, da comunicare:
- `/r/[restaurantSlug]/menu`
- `/r/[restaurantSlug]/menu/[menuSlug]`
- Esempi:
- `/r/solstitium/menu`
- `/r/solstitium/menu/carta-estiva`
- `/r/solstitium/menu/cocktail`
- Uso: sito, Instagram, WhatsApp, Google Business, bio.
- Link tokenizzato, da QR:
- `/m/[publicToken]`
- Esempio: `/m/AbC93xKp`
- Uso: QR stampato o rigenerabile.
- Regole:
- la rotta admin non deve mai essere link pubblico.
- la rotta eventi/preventivi non deve mai diventare link menu locale.
- il QR punta solo a una rotta pubblica menu.
- `public_token` deve essere revocabile e rigenerabile.
- `public_slug` deve essere leggibile ma non autorizza da solo la pubblicazione.

## API Pubblica Fail-Closed
- Route candidata:
- `GET /api/public/menu/[token]`
- oppure server action/data loader dedicato a `/m/[publicToken]`.
- La lettura pubblica deve riuscire solo se:
- `publication_status = 'published'`
- `status <> 'archived'`
- `public_token` valido.
- ristorante attivo.
- menu valido per data corrente se in futuro esistono `valid_from` / `valid_to`.
- La query pubblica non deve usare membership admin.
- La risposta pubblica non deve includere:
- `source_file_id`
- `source_file_name`
- allegati originali
- storage path privati
- signed URL admin
- meta interne
- campi di audit
- dati di altri tenant
- Se manca anche una condizione, rispondere fail-closed.

## Pagine Pubbliche E Messaggi Cliente
- Percorsi candidati:
- `/m/[publicToken]`
- `/r/[restaurantSlug]/menu`
- `/r/[restaurantSlug]/menu/[menuSlug]`
- Per token inesistente o non valido:
- Titolo: `Menu non disponibile`
- Testo: `Il link non e valido o non e piu attivo.`
- Per menu sospeso o non pubblicato:
- Titolo: `Menu momentaneamente non disponibile`
- Testo: `Il locale sta aggiornando la carta. Chiedi al personale la versione aggiornata.`
- Per menu pubblicato ma senza voci pubblicabili:
- Titolo: `Menu in aggiornamento`
- Testo: `La carta sara disponibile a breve.`
- Codice HTTP consigliato: `404` per token inesistente, non pubblicato o sospeso, cosi non si rivela troppo.
- UI: pagina gentile, niente errore tecnico, niente admin, niente redirect all'admin.

## Azioni Admin
- Stati visibili al gestore:
- `Bozza`
- `Pronta da pubblicare`
- `Pubblicata`
- `Sospesa`
- `Archiviata`
- Azioni per stato:
- Bozza: `Anteprima`, `Segna pronta`
- Pronta: `Pubblica`, `Anteprima`
- Pubblicata: `Copia link`, `Prepara QR`, `Anteprima cliente`, `Sospendi`
- Sospesa: `Ripubblica`, `Anteprima interna`
- Archiviata: `Duplica`, `Ripristina`
- Non usare `Non pubblicare` come azione principale su una bozza.
- Quando e pubblicata, usare `Sospendi`.
- Quando e sospesa, usare `Ripubblica`.
- `Prepara QR` non deve pubblicare automaticamente.

## QR
- `Prepara QR` e separato da `Pubblica`.
- Il QR puo essere preparato prima della pubblicazione.
- Se il menu non e `published`, il QR apre la pagina pubblica ma mostra `Menu momentaneamente non disponibile`.
- Il QR usa `/m/[publicToken]`.
- Rigenerare token deve invalidare il QR precedente.
- Copia link e QR devono mostrare chiaramente se il menu e pubblicato o no, senza promettere visibilita cliente se non lo e.

## Allegati Pubblici
- Distinguere tre categorie.
- File sorgenti privati:
- DOCX importato.
- Excel listino.
- PDF menu originale.
- file allegato da Nora.
- Regola: sempre privati, mai pubblici automaticamente.
- Immagini piatti pubblicabili:
- foto piatto.
- foto cocktail.
- foto bottiglia.
- Devono essere marcate esplicitamente per uso pubblico menu.
- Schema futuro consigliato su `restaurant_files` o tabella dedicata:
- `linked_type = 'restaurant_menu_item'`
- `purpose = 'menu_item_photo'`
- `status = 'attached'`
- `public_usage = 'menu_public'`
- PDF stampabile generato da WePAX:
- puo diventare pubblico solo se generato dai dati gia pubblicati.
- non puo essere il file privato caricato in origine.
- Fino allo schema pubblico allegati, la pagina pubblica deve ignorare allegati e immagini non approvati.

## API Admin Future
- `POST /api/admin/menu/[id]/publication/check`
- esegue checklist e restituisce `blockers`, `warnings`, `canPublish`.
- non cambia stato.
- `POST /api/admin/menu/[id]/publication/ready`
- porta `publication_status` a `ready` se non ci sono bloccanti gravi.
- `POST /api/admin/menu/[id]/publication/publish`
- richiede owner/admin/manager.
- rigenera token se manca.
- valida slug.
- salva `publication_status='published'`, `published_at`, `last_publication_check_at`, `publication_warnings`, `publication_blockers`.
- se ci sono blocker, fallisce e non pubblica.
- `POST /api/admin/menu/[id]/publication/pause`
- salva `publication_status='paused'`, `unpublished_at`.
- `POST /api/admin/menu/[id]/publication/regenerate-token`
- genera nuovo token, incrementa `public_version`, rende vecchio QR non valido.
- `GET /api/admin/menu/[id]/publication/qr`
- puo preparare dati QR senza pubblicare.

## Relazione Con `status`
- `status` attuale resta campo editoriale/archivio V1.
- `publication_status` diventa il campo autorevole per il pubblico.
- Regole:
- se `status='archived'`, allora `publication_status` deve essere `archived` o comunque non pubblico.
- se `publication_status='published'`, `status` non deve essere `archived`.
- non usare solo `status='published'` per decidere visibilita cliente.
- nel prossimo refactor UI, etichettare meglio `status` o ridurlo a `draft/archived` quando `publication_status` prende il comando.

## Prossimi Step Implementativi
1. `N.menu.local.public.schema.1`
- chiuso con migration per campi pubblicazione su `restaurant_menus`;
- chiuso con aggiornamento tipi normalizzatore e select API admin;
- nessuna pagina pubblica ancora.
2. `N.menu.local.public.actions.1`
- API admin check/ready/publish/pause/token;
- checklist fail-closed;
- nessun QR visibile se manca token.
3. `N.menu.local.public.runtime.1`
- route `/m/[publicToken]` e API/data loader pubblico;
- pagina gentile 404 per non pubblicato/sospeso/inesistente;
- nessun allegato privato.
4. `N.menu.local.public.admin_ui.1`
- pulsanti Pubblica, Sospendi, Ripubblica, Prepara QR, Copia link, Anteprima cliente;
- avvisi e bloccanti da ristoratore.
5. `N.menu.local.public.assets.1`
- strategia immagini pubbliche piatti/cocktail/vini;
- mai file sorgenti privati.

## Regole Da Non Violare
- Nessun menu pubblico solo perche esiste.
- Nessuna bozza pubblica.
- Nessun allegato privato pubblico.
- Nessuna rotta admin condivisa come link cliente.
- Nessuna rotta eventi/preventivi usata per Menu del Locale.
- Nessun claim UI tipo "pubblicato" se la scrittura DB o la checklist fallisce.
- Fail-closed sempre.
