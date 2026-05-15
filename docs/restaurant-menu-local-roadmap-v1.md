# Menu del Locale / Admin Menu V1

## Stato Reale 2026-05-15
- Roadmap `N.menu.local.roadmap.1` aggiornata sul runtime reale del repo, non su una bozza teorica.
- Step `N.menu.local.types.1` chiuso: tipi e normalizzatori condivisi per Menu del Locale creati e collegati a API, lista admin e review.
- Step `N.menu.local.api.hardening.1` chiuso: route dettaglio `/api/admin/menu/[id]`, modifica parziale, archiviazione soft e guard pubblicazione tenant-safe.
- Step `N.menu.local.import.1` chiuso: API dedicata `POST /api/admin/menu/import` per import Menu del Locale, con storage privato, destinazione `/admin/menu/import-review` e uploader admin collegato.
- Step `N.menu.local.review.polish.1` chiuso: review Menu del Locale piu coerente, localStorage dedicato con fallback legacy, salvataggio update via `PATCH /api/admin/menu/[id]` e testi visibili meno ibridi.
- Step collegato `N.events.menus.import_review_context_polish.1` chiuso: la review Menu Eventi non salva carte/listini nei menu eventi, usa localStorage dedicato quando la destinazione e Menu del Locale e mantiene separati file singolo, Excel multi-menu, listini e proposte evento.
- Step `N.menu.local.public.plan.1` chiuso: piano pubblicazione/QR fail-closed definito in `docs/restaurant-menu-publication-plan-v1.md`.
- Step `N.menu.local.public.schema.1` chiuso: migration `20260515170000_restaurant_menu_publication_v1.sql`, tipi/normalizzatori e select API admin aggiornati per campi pubblicazione.
- Il Menu del Locale e separato dai Menu Eventi, ma non va ancora dichiarato runtime completo.
- Esistono gia:
- pagina admin `/admin/menu`;
- pagina review `/admin/menu/import-review`;
- API tenant-safe `GET /api/admin/menu` e `POST /api/admin/menu`;
- migration `public.restaurant_menus` con `sections` JSONB;
- `restaurant_files.linked_type` gia esteso a `restaurant_menu`;
- attach del file originale al menu salvato;
- primo bridge verso i riordini tramite `restaurant_reorder_item_candidates`.
- normalizzatore condiviso `lib/restaurant-menu/restaurant-menu-normalize.ts` per kind, status, sezioni, voci, allergeni, tag, note, immagini e righe DB.
- route dettaglio `GET/PATCH/DELETE /api/admin/menu/[id]` con filtro `restaurant_id`, ruoli owner/admin/manager per scrittura, archiviazione soft e pulizia candidati riordino quando la carta viene archiviata.
- API import dedicata `POST /api/admin/menu/import`, separata semanticamente da menu eventi, con path storage `restaurant_menu_import`, payload review per Menu del Locale e localStorage review esistente.
- Review Menu del Locale con chiave dedicata `wepax:restaurant-menu-import-review:v1`, fallback alla chiave storica, salvataggio nuovo via `POST /api/admin/menu` e aggiornamento esistente via `PATCH /api/admin/menu/[id]`.
- Non esistono ancora:
- pagina pubblica menu/QR;
- API pubbliche per menu pubblicati;
- archiviazione esplicita da UI;
- modello normalizzato `restaurant_menu_items`;
- workflow Nora completo che salva nel Menu del Locale dopo conferma.

## Decisione Architetturale V1
- La V1 reale non deve essere rifatta subito con nuove tabelle.
- Per ora si mantiene `restaurant_menus.sections` JSONB come modello editoriale V1.
- Prima di nuove migration serve consolidare:
- tipi TypeScript condivisi;
- normalizzatori DBRaw -> UI safe;
- validazione profonda server-side di sezioni, voci, prezzi, allergeni, note e immagini;
- azioni admin piccole e chiare: salva, pubblica/non pubblicare, archivia;
- collegamento sicuro a `restaurant_files`;
- bridge Nora solo con conferma utente.
- Il modello completo a tabelle separate resta V2, da aprire quando servono pubblicazione avanzata, traduzioni, QR, varianti, disponibilita live, allergeni normalizzati e food cost serio.

## Perche Serve
- Un ristorante SaaS multi-tenant non ha solo menu eventi.
- Il locale puo avere carta a la carte, carta vini, cocktail, aperitivi, buffet, tapas, taglieri, stuzzichini, finger food, caffetteria, dessert, gelateria, pizzeria, sushi, burger/street food, fine dining, degustazioni, menu bambini, listini stagionali, menu pranzo, menu cena, delivery e asporto.
- Nora deve leggere un file e proporre la destinazione giusta: Menu del Locale, Menu Eventi, preventivo, listino o allegato operativo.

## Regola Canonica
- Non tutto cio che contiene menu deve finire nei menu eventi.
- Un menu del locale non va salvato in `restaurant_event_menus` solo perche contiene portate e prezzi.
- Formula File Intelligence: non upload passivo. Lettura, comprensione, proposta, conferma, azione, allegato tracciato.
- Ogni azione che pubblica, invia o cambia dati importanti richiede conferma dell'utente.
- Nessuna pagina pubblica deve esporre dati se il menu non e pubblicato esplicitamente.
- Un menu non e mai pubblico solo perche esiste: serve `publication_status='published'` dopo azione esplicita.

## Confini Modulo
- Menu del Locale: carta reale del ristorante, aggiornata e riusabile nel servizio ordinario.
- Menu Eventi: pacchetti, proposte evento, banchetti, cerimonie, formule gruppo e offerte per richieste cliente.
- Menu personalizzati: varianti create per un cliente, una data o una richiesta specifica.
- Preventivi: proposta commerciale con prezzi, condizioni, caparra, validita e testo cliente.
- Listini: materiali prezzi non ancora trasformati in menu operativo.
- Allegati: file originali tracciati in `restaurant_files`, privati e tenant-safe.

## Runtime Admin Esistente
- `/admin/menu`: libreria carte/menu del locale, import file, creazione manuale, stampa/PDF, bozze salvate.
- `/admin/menu/import-review`: revisione grande, sezioni e voci modificabili, prezzi, allergeni, note, immagini, salvataggio in `restaurant_menus`.
- `GET /api/admin/menu`: lista menu del locale per tenant.
- `POST /api/admin/menu`: crea o aggiorna menu, collega eventuale file origine, sincronizza candidati riordino.
- Tabella reale: `restaurant_menus` con `name`, `kind`, `logo_text`, `logo_image`, `season`, `note`, `sections`, `source_file_*`, `status`, `source`.
- Stati reali: `draft`, `published`, `archived`.
- Kind reali: `food`, `tasting`, `daily`, `wine`, `cocktail`, `beverage`, `dessert`, `price_list`, `custom`.

## Debiti V1 Da Chiudere Prima Di Crescere
- `sections` ora passa da normalizzatore condiviso; gli errori per casi limite possono essere rifiniti ancora, ma la route dettaglio e presente.
- La pagina review contiene ancora molta logica client: dopo i tipi condivisi, estrarre solo se serve per ridurre complessita reale.
- Il salvataggio dalla review usa `POST /api/admin/menu` per nuove carte e `PATCH /api/admin/menu/[id]` quando aggiorna una carta esistente.
- Il localStorage della review ha ora chiave dedicata e fallback legacy: lo step futuro potra rimuovere il fallback solo dopo una finestra di stabilizzazione.
- La pagina `/admin/menu` riusa ancora il componente uploader eventi con `context="restaurant"`, ma chiama la route dedicata Menu del Locale.
- Non esiste ancora menu pubblico: niente QR/link cliente finche non c'e un publish flow fail-closed.

## RLS e Tenant Safety
- `restaurant_id` obbligatorio su ogni tabella.
- `select` solo membri del ristorante.
- `insert/update/delete` solo `owner/admin/manager`.
- Nessuna query globale non filtrata.
- `service_role` solo server-side e solo dopo guard sessione + membership.
- Fail-closed se mancano tenant, sessione, membership, ruolo o contesto.
- Allegati leggibili solo con membership e signed download.
- Public menu futuro: leggibile solo se `status=published` e se il ristorante/menu sono esplicitamente pubblicabili.

## Relazione con `restaurant_files`
- Il file originale resta in bucket privato `restaurant-files`.
- Durante import iniziale: `status=temporary`.
- Dopo salvataggio menu locale: `status=attached`, `linked_type=restaurant_menu`, `linked_id=restaurant_menus.id`.
- Nessun link pubblico permanente al file originale.
- Nora non deve dire "salvato" se il salvataggio o l'attach falliscono.

## Modello V2 Candidato
- `restaurant_menu_collections`: collezione/carta del locale.
- `restaurant_menu_sections`: sezioni ordinate della carta.
- `restaurant_menu_items`: voci menu.
- `restaurant_menu_item_prices`: prezzi multipli per voce, formato, taglia, calice/bottiglia, pranzo/cena.
- `restaurant_menu_item_allergens`: allergeni e note alimentari normalizzate.
- `restaurant_menu_imports`: tracciamento import, review, fonte file e stato conferma.
- `restaurant_menu_publications`: slug, QR, stato pubblicazione, lingue e visibilita.
- La V2 non deve essere aperta finche la V1 non ha tipi, validazione, admin actions e pubblicazione minima stabili.

## API V1 Da Fare Ora
- `POST /api/admin/menu/import/confirm`: salva bozza confermata e collega file originale.

## Pubblico Futuro
- Guida canonica: `docs/restaurant-menu-publication-plan-v1.md`.
- Link bello da comunicare: `/r/[restaurantSlug]/menu` e `/r/[restaurantSlug]/menu/[menuSlug]`.
- Link breve da QR: `/m/[publicToken]`.
- Il pubblico deve vedere solo menu con `publication_status='published'`, niente admin, niente allegati privati, niente bozze.
- QR e link condivisibile richiedono token/slug controllati, ma `Prepara QR` non pubblica automaticamente.
- Se token inesistente, menu sospeso, non pubblicato o senza voci pubblicabili: fail-closed con pagina gentile e nessun errore tecnico.
- La rotta admin non deve mai essere link pubblico.
- La rotta eventi/preventivi non deve mai diventare link Menu del Locale.
- File sorgenti privati, DOCX, Excel, PDF importati e allegati Nora non diventano mai pubblici automaticamente.

## UI Admin
- Linguaggio visibile da ristoratore, senza parole tecniche come runtime, payload, parser, debug, canonici o builder.
- Azioni principali:
- importa file;
- controlla bozza;
- salva nella carta del locale;
- pubblica/non pubblicare;
- archivia;
- prepara stampa;
- usa come base per preventivo;
- proponi articoli per riordini.
- Non mettere funzioni pubbliche finte: distinguere "bozza salvata", "pubblicata" e "pronta da controllare".
- Stati pubblicazione futuri visibili: Bozza, Pronta da pubblicare, Pubblicata, Sospesa, Archiviata.
- Azioni pubblicazione future: Pubblica, Sospendi, Ripubblica, Prepara QR, Copia link, Anteprima cliente.

## Flusso Nora
```txt
Nora legge file
↓
classifica come menu del locale / carta vini / cocktail / eventi / preventivo
↓
se menu del locale:
  propone la revisione in /admin/menu/import-review
  chiede conferma prima di salvare
  salva in restaurant_menus
  collega restaurant_files
  prepara eventuali candidati riordino
↓
se menu eventi:
  apre /admin/events/menus/import-review
  salva in restaurant_event_menus
↓
se preventivo:
  apre builder preventivo/event inquiry
```

Frase Nora ammessa:

```txt
Questo non sembra un menu eventi: sembra la carta del locale.
Ti propongo di salvarla nel Menu del Locale.
```

Card consentite:
- Apri Menu del Locale
- Controlla carta
- Salva nella carta del locale
- Tieni come listino
- Usa per preventivo evento
- Annulla

## Interazione Con Eventi E Preventivi
- Un menu del locale puo essere usato come base per un preventivo evento, ma non diventa automaticamente menu eventi.
- Un menu eventi puo derivare da una carta del locale, ma deve avere target, condizioni e prezzi coerenti con evento o gruppo.
- Preventivo cliente e menu operativo restano oggetti diversi.
- Il bridge quote deve copiare una proposta controllabile, non collegare in modo opaco dati vivi della carta.

## Interazione Con Riordini E Acquisti
- Il bridge V1 con `restaurant_reorder_item_candidates` e avviato.
- Le voci riconosciute dalla carta possono diventare candidati per riordino reparto solo dopo conferma/ignora.
- Non inventare FK verso riordini finche il modello reale dei riordini non viene letto nello step dedicato.
- Futuro `N.reorders.department_referents.bulk_dispatch.1`: invio/preparazione link a tutti i reparti con referente configurabile. Resta fuori da questo step; utile, ma da fare dopo i blocchi Menu/Nora piu seri.

## Benchmark Prodotto Futuro
- `N.menu.local.product_benchmark.1`: benchmark Menu Digitale moderno per WePAX.
- Menumal e prodotti simili possono ispirare solo pattern di prodotto: non copiare UI, testi, brand, codice, naming o struttura visiva.
- Pattern da considerare: menu aggiornabile, QR menu pubblico, link condivisibile, foto piatti, allergeni strutturati, lingue/traduzioni, sezioni multiple, disponibilita piatti, nascondi/mostra voce, prezzi multipli, varianti, menu stampabile, stagionalita, pranzo/cena/asporto, carta vini, carta cocktail, caffetteria, dessert, menu bambini.
- Nora deve poter aiutare con modifiche rapide in linguaggio naturale: cambiare prezzo, nascondere una voce, aggiungere allergeni, proporre traduzione, preparare stampa, aggiornare pubblicazione o QR.

## Piano V1 Aggiornato
1. `N.menu.local.roadmap.1`: chiuso con questa roadmap aggiornata sul runtime reale.
2. `N.menu.local.types.1`: chiuso con tipi e normalizzatori condivisi per `restaurant_menus.sections`.
3. `N.menu.local.api.hardening.1`: chiuso con route dettaglio, archiviazione soft e publish guard.
4. `N.menu.local.import.1`: chiuso con API import dedicata Menu del Locale.
5. `N.menu.local.review.polish.1`: chiuso con review piu coerente, localStorage dedicato e update via route dettaglio.
6. `N.menu.local.public.plan.1`: chiuso con piano pubblicazione/QR fail-closed.
7. `N.menu.local.public.schema.1`: chiuso con migration campi pubblicazione, token, slug e checklist audit.
8. `N.menu.local.public.actions.1`: API admin check/ready/publish/pause/token.
9. `N.menu.local.public.runtime.1`: route pubblica `/m/[publicToken]`, pagina gentile e nessun allegato privato.
10. `N.menu.local.public.admin_ui.1`: pulsanti Pubblica, Sospendi, Ripubblica, Prepara QR, Copia link, Anteprima cliente.
11. `N.menu.local.nora.1`: Nora classifica, propone, chiede conferma e salva nel Menu del Locale senza scorciatoie Eventi.
12. `N.menu.local.quote_bridge.1`: usa carta/menu come base controllata per preventivo evento.
13. `N.menu.local.reorder_bridge.2`: completa conferma candidati ingredienti/listino verso riordini.

## Prossimo Step Consigliato
- Aprire `N.menu.local.public.actions.1`.
- Obiettivo consigliato: API admin check/ready/publish/pause/token con checklist fail-closed, senza implementare ancora pagina pubblica.
- Non implementare ancora menu pubblico senza azioni admin e checklist.
- Non aprire ancora invio a tutti i reparti.

## Vincoli Vivi
- Patch minima.
- Nessun refactor distruttivo.
- Nessuna migration finche non viene aperto uno step schema esplicito.
- `restaurant_id` ovunque.
- Tenant-safe e fail-closed.
- DBRaw -> normalize -> UI safe.
- Nessun salvataggio dichiarato senza verifica DB reale.
- Nessun testo tecnico nella UI.
