# Menu del Locale / Admin Menu V1

## Stato
- Roadmap stabile, runtime V1 avviato.
- Migration V1 `restaurant_menus` applicabile quando il deploy viene promosso.
- Non forzare file a la carte, carta vini, cocktail, aperitivi, buffet, caffetteria o listini dentro `restaurant_event_menus`.
- Obiettivo: preparare il modulo WePAX per gestire il menu reale del locale, separato da menu eventi, preventivi e allegati.

## Perche Serve
- Un ristorante SaaS multi-tenant non ha solo menu eventi.
- Il locale puo avere carta a la carte, carta vini, cocktail, aperitivi, buffet, tapas, taglieri, stuzzichini, finger food, caffetteria, dessert, gelateria, pizzeria, sushi, burger/street food, fine dining, degustazioni, menu bambini, listini stagionali, menu pranzo, menu cena, delivery e asporto.
- Nora deve leggere un file e capire dove indirizzarlo: Menu del Locale, Menu Eventi, preventivo, listino o allegato operativo.

## Benchmark Prodotto Futuro
- `N.menu.local.product_benchmark.1`: Benchmark Menu Digitale moderno per WePAX.
- Menumal e prodotti simili possono ispirare solo pattern di prodotto: non copiare UI, testi, brand, codice, naming o struttura visiva.
- Obiettivo: tradurre i pattern utili dei menu digitali moderni dentro WePAX, con linguaggio da ristoratore e separazione netta dai Menu Eventi.
- Pattern da considerare: menu aggiornabile in tempo reale, QR menu pubblico, link condivisibile, foto piatti, allergeni strutturati, lingue/traduzioni, sezioni multiple, disponibilita piatti, nascondi/mostra voce, prezzi multipli, varianti, menu stampabile, menu stagionali, menu pranzo/cena/asporto, carta vini, carta cocktail, caffetteria, dessert, menu bambini.
- Nora deve poter aiutare con modifiche rapide in linguaggio naturale: cambiare prezzo, nascondere una voce, aggiungere allergeni, proporre traduzione, preparare stampa, aggiornare pubblicazione o QR.
- Ogni azione che pubblica, invia o cambia dati importanti richiede conferma dell'utente.

## Regola Canonica
- Non tutto cio che contiene menu deve finire nei menu eventi.
- Un menu del locale non va salvato in `restaurant_event_menus` solo perche contiene portate e prezzi.
- Formula File Intelligence: non upload passivo. Lettura, comprensione, proposta, conferma, azione, allegato tracciato.
- Le voci di listino identificate nel Menu del Locale dovranno poter alimentare i riordini/reparti: non aprire questo cantiere finche il salvataggio menu e la separazione eventi non sono chiusi, ma non progettare listini come dato isolato.

## Confini Modulo
- Menu del Locale: carta reale del ristorante, aggiornata e riusabile nel servizio ordinario.
- Menu Eventi: pacchetti, proposte evento, banchetti, cerimonie, formule gruppo e offerte per richieste cliente.
- Menu personalizzati: varianti create per un cliente, una data o una richiesta specifica.
- Preventivi: proposta commerciale con prezzi, condizioni, caparra, validita e testo cliente.
- Listini: materiali prezzi non ancora trasformati in menu operativo.
- Allegati: file originali tracciati in `restaurant_files`, privati e tenant-safe.

## Percorsi Candidati
- Preferito: `/admin/menu`.
- Alternativa: `/admin/restaurant-menu`.
- Review import futura: `/admin/menu/import-review`.
- Non riusare `/admin/events/menus/import-review` per menu del locale, salvo ponte temporaneo esplicito e dichiarato.

## Modello DB Candidato Completo
- `restaurant_menu_collections`: collezione/carta del locale.
- `restaurant_menu_sections`: sezioni ordinate della carta.
- `restaurant_menu_items`: voci menu.
- `restaurant_menu_item_prices`: prezzi multipli per voce, formato, taglia, calice/bottiglia, pranzo/cena.
- `restaurant_menu_item_allergens`: allergeni e note alimentari normalizzate.
- `restaurant_menu_imports`: tracciamento import, review, fonte file e stato conferma.

## Modello DB V1 Semplice
- `restaurant_menus`: testata menu/carta.
- `restaurant_menu_items`: sezioni e voci in una struttura semplice.
- Questa V1 e sufficiente se il primo obiettivo e salvare carte lette da file senza costruire ancora pricing avanzato, varianti e allergeni normalizzati.

## Campi Candidati `restaurant_menus`
- `id`
- `restaurant_id`
- `name`
- `kind`
- `service_context`
- `status`
- `source`
- `source_file_id`
- `notes`
- `meta`
- `created_by`
- `created_at`
- `updated_at`

## Kind Candidati
- `alacarte`
- `wine`
- `cocktail`
- `beverage`
- `aperitif`
- `buffet`
- `tapas`
- `sharing_boards`
- `coffee_bar`
- `dessert`
- `pizzeria`
- `sushi`
- `kids`
- `fine_dining`
- `tasting`
- `delivery`
- `takeaway`
- `seasonal`
- `other`

## Campi Candidati `restaurant_menu_items`
- `id`
- `restaurant_id`
- `menu_id`
- `section_name`
- `name`
- `description`
- `price`
- `price_label`
- `allergens`
- `is_frozen`
- `is_visible`
- `sort_order`
- `meta`
- `created_at`
- `updated_at`

## RLS e Tenant Safety
- `restaurant_id` obbligatorio su ogni tabella.
- `select` solo membri del ristorante.
- `insert/update/delete` solo `owner/admin/manager`.
- Nessuna query globale non filtrata.
- `service_role` solo server-side e solo dopo guard sessione + membership.
- Fail-closed se mancano tenant, sessione, membership, ruolo o contesto.
- Allegati leggibili solo con membership e signed download.

## Relazione con `restaurant_files`
- Il file originale resta in bucket privato `restaurant-files`.
- Durante import iniziale: `status=temporary`.
- Dopo salvataggio menu locale: `status=attached`, `linked_type` futuro candidato `restaurant_menu`, `linked_id=restaurant_menus.id`.
- Se `linked_type` non supporta ancora `restaurant_menu`, serve migration esplicita prima del runtime reale.
- Nessun link pubblico permanente.

## API Future
- `GET /api/admin/menu`: lista menu del locale.
- `POST /api/admin/menu`: crea menu/carta.
- `GET /api/admin/menu/[id]`: dettaglio.
- `PATCH /api/admin/menu/[id]`: modifica.
- `DELETE /api/admin/menu/[id]`: archivia o elimina secondo policy.
- `POST /api/admin/menu/import`: legge file e prepara bozza.
- `POST /api/admin/menu/import/confirm`: salva bozza confermata e collega file originale.

## UI Future
- `/admin/menu`: libreria carte/menu del locale.
- `/admin/menu/import-review`: revisione grande prima del salvataggio.
- Azioni principali:
- importa file;
- controlla bozza;
- salva nel menu del locale;
- tieni come listino;
- usa per preventivo evento;
- archivia;
- apri file originale.
- Linguaggio visibile da ristoratore, senza parole tecniche come runtime, payload, parser, debug, canonici o builder.

## Flusso Nora Futuro
```txt
Nora legge file
↓
classifica come menu del locale / carta vini / cocktail / eventi / preventivo
↓
se menu del locale:
  apre /admin/menu/import-review
  salva in restaurant_menus + restaurant_menu_items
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

Card future:
- Salva nel menu del locale
- Apri revisione menu
- Tieni come listino
- Usa per preventivo evento
- Annulla

## Interazione con Eventi e Preventivi
- Un menu del locale puo essere usato come base per un preventivo evento, ma non diventa automaticamente menu eventi.
- Un menu eventi puo derivare da una carta del locale, ma deve avere target, condizioni e prezzi coerenti con evento o gruppo.
- Preventivo cliente e menu operativo restano oggetti diversi.

## Prossimo Blocco Architettura
- `N.menu.local.architecture.1`: progettare il modulo Menu del Locale prima di aggiungere nuove migration.
- Output atteso: roadmap Menu del Locale, schema DB V1/V2 proposto, API admin/public previste, pagine admin previste, pagine pubbliche previste, collegamento con `restaurant_files`, collegamento con Nora, collegamento con eventi/preventivi, collegamento futuro con riordino/ingredienti.
- Nessuna migration immediata in questa fase, salvo richiesta esplicita.
- Il blocco deve restare tenant-safe e fail-closed: niente menu pubblico se non esiste una carta pubblicata, niente letture tra tenant, niente uso automatico di file o listini senza conferma.

## Primo Step Implementativo Consigliato
- `N.menu.local.architecture.1`
- Decidere roadmap, V1/V2, API, pagine e pubblicazione prima dello schema.
- Dopo conferma architetturale: `N.menu.local.schema.1`.
- Se V1 semplice: migration additive per `restaurant_menus` e `restaurant_menu_items`, RLS tenant-safe, indici su `restaurant_id/status/kind`.
- Aggiornare `restaurant_files.linked_type` per supportare `restaurant_menu`.
- Non toccare subito Nora widget o import Eventi.

## Piano V1
1. `N.menu.local.product_benchmark.1`: benchmark prodotto da pattern moderni, senza copiare prodotti esterni.
2. `N.menu.local.architecture.1`: roadmap, DB V1/V2, API, pagine, pubblicazione, Nora, eventi/preventivi e riordino futuro.
3. `N.menu.local.schema.1`: schema V1 + RLS + linked type allegati. Avviato con `restaurant_menus`.
4. `N.menu.local.types.1`: tipi TS e normalizzatori DBRaw -> UI safe.
5. `N.menu.local.api.1`: CRUD server-side tenant-safe. Avviato con `GET/POST /api/admin/menu`.
6. `N.menu.local.page.1`: pagina `/admin/menu` sobria e operativa.
7. `N.menu.local.import.1`: API import dedicata.
8. `N.menu.local.review.1`: pagina `/admin/menu/import-review`.
9. `N.menu.local.nora.1`: Nora propone la destinazione corretta senza forzare Eventi.
10. `N.menu.local.quote_bridge.1`: usa carta/menu come base per preventivo evento.
11. `N.menu.local.reorder_bridge.1`: collega le voci listino/articoli riconosciuti ai riordini di reparto senza inventare FK; prima leggere le tabelle reali `ops_reorder_deliveries` e il modello riordini disponibile. Chiuso con tabella candidati separata, divisione Cucina/Pizzeria/Ingredienti comuni/Bar/Sala, conferma/ignora in riordini e prompt Nora solo su articoli da verificare.
12. `N.reorders.purchase_sheet.digital_link.1`: chiudere il foglio acquisti digitale separato dall'admin. WhatsApp/Telegram devono aprire solo `/ra/[token]`, una pagina pubblica essenziale con lista acquisti, categorie espandibili, quantita, reparti, spunta e note. La stampa `/admin/reorders/print?mode=purchase` resta solo stampa intenzionale e non deve essere condivisa come modulo.

## Vincoli Vivi
- Patch minima.
- Nessun refactor distruttivo.
- Nessuna migration finche non viene aperto lo step schema.
- `restaurant_id` ovunque.
- Tenant-safe e fail-closed.
- DBRaw -> normalize -> UI safe.
- Nessun salvataggio dichiarato senza verifica DB reale.
- Nessun testo tecnico nella UI.
