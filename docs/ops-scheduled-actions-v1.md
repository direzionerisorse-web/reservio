# WePAX Scheduled Actions V1

## Scopo

`ops_scheduled_actions` e la coda generica per azioni operative programmate.

Serve a dare a Nora e Director una base comune per:
- ripristinare disponibilita o prezzi Menu dopo un tempo definito;
- creare promemoria operativi;
- preparare follow-up staff, eventi, riordini o telefono;
- eseguire azioni differite solo quando sono arrivate alla scadenza.

## Regole

- Tenant-safe: ogni riga ha `restaurant_id`.
- Fail-closed: se manca DB, secret, payload o target, l'azione non viene eseguita.
- No Supabase DB cron con `pg_net`.
- Esecuzione tramite route applicativa protetta: `/api/jobs/scheduled-actions/run`.
- Secret: `SCHEDULED_ACTIONS_SECRET`, fallback `CRON_SECRET`.
- Ogni action type deve essere esplicito e gestito da codice.
- Le azioni non supportate falliscono senza inventare comportamenti.

## Action type attivi

`menu.restore_item_fields.v1`

Ripristina campi di `restaurant_menu_items`:
- `price_label`;
- `price_amount`;
- `status`;
- `availability_status`.

Uso iniziale:
- "Nora, metti la bistecca terminata per 12 ore";
- "Nora, porta il calice a 6 euro oggi";
- "Nora, nascondi il tiramisu per stasera".

Dopo conferma, Nora:
1. applica subito la modifica;
2. salva nella coda il ripristino con i valori precedenti;
3. il job protetto esegue il ripristino alla scadenza;
4. il ripristino scrive audit come `system`.

`reminder.create.v1`

Crea un promemoria operativo interno alla scadenza.

Uso iniziale:
- "Nora, ricordami domani di richiamare Mario";
- "Nora, ricordami alle 18 di controllare i riordini";
- "Nora, tra 2 ore ricordami di rimettere la bistecca disponibile".

Dopo conferma, Nora:
1. salva una scheduled action;
2. alla scadenza il job crea una riga in `ops_memory_items` con `kind=nora_operational_reminder`;
3. crea anche una riga in `ops_director_notifications` con `channel=in_app`;
4. non invia Telegram, push, email o WhatsApp se quel canale non e collegato.

## Canali di comunicazione

Lo scheduler decide cosa deve accadere e quando. Il canale decide come il ristoratore viene avvisato.

Canale attivo in V1:
- `in_app`: promemoria interno WePAX/Director/Nora.

Canali futuri:
- `telegram`: utile per titolare o responsabile anche a sistema chiuso;
- `web_push`: notifica browser/app;
- `email`: riepiloghi o promemoria meno urgenti;
- `whatsapp_business`: solo quando esiste integrazione Business API reale.

Regola:
- Nora puo dire "promemoria salvato" solo dopo insert riuscito;
- Nora puo dire "notifica inviata" solo quando il provider esterno risponde davvero;
- se il sistema e chiuso, V1 non suona ancora sul telefono: serve delivery esterno.

## Attivazione cron

La route esiste ma non va attivata con leggerezza.

Opzione consigliata quando si decide:

```json
{
  "path": "/api/jobs/scheduled-actions/run",
  "schedule": "*/15 * * * *"
}
```

Prima di attivarla:
- applicare la migration;
- configurare `SCHEDULED_ACTIONS_SECRET` o `CRON_SECRET`;
- provare `dry=1`;
- controllare che non ci siano job DB legacy con `pg_net`.

## Controlli manuali

Dry run:

```powershell
Invoke-RestMethod "https://app.wepax.it/api/jobs/scheduled-actions/run?dry=1&limit=10" -Headers @{ Authorization = "Bearer <secret>" }
```

Esecuzione:

```powershell
Invoke-RestMethod "https://app.wepax.it/api/jobs/scheduled-actions/run?limit=10" -Headers @{ Authorization = "Bearer <secret>" }
```

## Estensioni future

Action type futuri possibili:
- `staff.followup.v1`;
- `reorder.check_return.v1`;
- `event.followup.v1`;
- `phone.call_review_due.v1`;
- `menu.republish_check.v1`.

Ogni nuovo type deve dichiarare:
- tabella target;
- campi modificabili;
- idempotenza;
- audit;
- cosa vede il ristoratore;
- cosa Nora puo dire solo dopo conferma reale.
