# Prompt Per Altro Terminale - Verifica Director Notifier / Secrets

Contesto progetto WePAX / Reservio su Supabase.

Stato gia verificato:
- Il database Free era stato saturato da `cron.job_run_details`.
- Causa reale: due job DB cron Director legacy fallivano ogni 2 minuti:
  - `director-engine-every-2m`
  - `director-notifier-every-2m`
- Errore confermato: `ERROR: schema "net" does not exist` su `net.http_post(...)`.
- I due job sono gia stati rimossi manualmente.
- Verifica attuale di `cron.job`:
  - resta solo `reset-table-occupancy-6am`
  - `active = true`
  - `schedule = 0 6 * * *`
  - `command = select reset_table_occupancy();`
- Non ripristinare `pg_net` e non ricreare cron DB con `net.http_post`.
- Patch locale aggiunta dopo verifica: `app/api/notify/director/route.ts` ora richiede `x-director-secret` valido oppure sessione utente con membership sul tenant prima di usare il service role; `app/api/ops/rules/run/route.ts` passa `x-director-secret` quando `DIRECTOR_NOTIFIER_SECRET` e configurato.
- Fix Telegram aggiunto: se la Edge Supabase non ha ancora `TELEGRAM_CHAT_ID`/`BOTFATHER_CHAT_ID`, le route gateway Next `notifier/test` e `notifier-run` possono passare `BOTFATHER_CHAT_ID`/`TELEGRAM_CHAT_ID` da Vercel tramite header server-to-server `x-telegram-chat-id`; la Edge lo accetta solo dopo `x-director-secret` valido.

Migration/local history:
- La guardrail migration locale e ora in coda alla history:
  - `supabase/migrations/202630012054_unschedule_legacy_director_pg_net_crons.sql`
- Motivo: la prima versione `20260423120000...` cadeva prima di migration gia presenti sul remoto (`202607...`, `202630...`) e causava divergenza nella lista Supabase.
- Prima di fare `supabase db push`, eseguire `supabase migration list` e verificare che non compaiano piu remote-only/local-only duplicate dopo `20260422130300`.
- Se la lista mostra solo la nuova `202630012054` come local-only in fondo, il push e coerente. Se mostra altre divergenze, fermarsi.

Obiettivo del terminale:
1. Verificare integrazione Director notifier senza usare cron DB legacy.
2. Verificare secrets Next/Edge.
3. Verificare che `ops-director-notifier` risponda correttamente in debug/test.
4. Verificare tenant safety: ogni chiamata deve avere `restaurantId` esplicito o membership guard.
5. Annotare eventuali env mancanti o mismatch.

File vivi da leggere prima:
- `supabase/config.toml`
- `supabase/functions/ops-director-notifier/index.ts`
- `supabase/functions/ops-director-engine/index.ts`
- `app/api/director/notifier-run/route.ts`
- `app/api/director/notifier/test/route.ts`
- `app/api/notify/director/route.ts`
- `app/api/ops/rules/run/route.ts`
- `app/admin/director/lab/page.tsx`
- `app/admin/cockpit-live/page.tsx`

Secret/env da controllare:
- Next/Vercel:
  - `NEXT_PUBLIC_SUPABASE_URL`
  - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
  - `SUPABASE_SERVICE_ROLE_KEY`
  - `DIRECTOR_NOTIFIER_SECRET`
  - eventuale `SUPABASE_URL`
- Supabase Edge Function `ops-director-notifier`:
  - `DIRECTOR_NOTIFIER_SECRET`
  - `SUPABASE_URL`
  - `SUPABASE_SERVICE_ROLE_KEY`
  - `TELEGRAM_BOT_TOKEN` o `BOTFATHER_TOKEN`
  - opzionale ma consigliato: `TELEGRAM_CHAT_ID` o `BOTFATHER_CHAT_ID`
  - eventuali fallback dev `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`
- DB/config tenant:
  - `restaurant_ai_config.notify_channels`
  - `restaurant_ai_config.telegram_chat_id` o `restaurant_members.telegram_chat_id`
  - eventuale `director_phone` / WhatsApp config

Verifiche SQL iniziali:
```sql
select jobid, jobname, active, schedule, command
from cron.job
order by jobid;
```

```sql
select *
from cron.job
where jobname in (
  'director-engine-every-2m',
  'director-notifier-every-2m'
);
```

```sql
select count(*) as rows,
       pg_size_pretty(pg_total_relation_size('cron.job_run_details')) as size
from cron.job_run_details;
```

```sql
select extname
from pg_extension
where extname in ('pg_cron', 'pg_net');
```

Atteso:
- nessun job Director legacy;
- `cron.job_run_details` stabile/bassa;
- `pg_net` non necessario.

Test integrazione consigliati:
- Da app autenticata, usare Director Lab se disponibile: `/admin/director/lab`.
- Testare route Next:
  - `GET /api/director/notifier/test?restaurantId=<RID>&debug=1&force=1`
  - `GET /api/director/notifier-run?restaurantId=<RID>&debug=1&force=1`
- Testare anche `POST /api/notify/director`:
  - da browser autenticato deve passare solo per membri del tenant;
  - da runner server-side deve passare con header `x-director-secret`;
  - senza sessione e senza secret deve tornare 401/403.
- Se si testa direttamente Edge Function, inviare header:
  - `x-director-secret: <DIRECTOR_NOTIFIER_SECRET>`
  - query `restaurantId=<RID>&debug=1&force=1`
- Se risposta 401 o `director_notifier_unauthorized`: mismatch `DIRECTOR_NOTIFIER_SECRET` tra Next e Edge.
- Se risposta indica `has_token=true` ma `has_chat=false`: il bot token esiste, ma manca il chat id nella Edge/DB. Dopo questo fix, se `BOTFATHER_CHAT_ID` e presente in Vercel e la Edge aggiornata e deployata, il test via Next deve ricevere `has_chat=true`; in alternativa usare l'`onboarding_url` Telegram per salvare il chat id in `restaurant_ai_config.notify_channels`.
- Se risposta indica canali mancanti: verificare `restaurant_ai_config.notify_channels`, `TELEGRAM_CHAT_ID`/`BOTFATHER_CHAT_ID` e chat id Telegram del tenant.
- Se non ci sono card da notificare, creare/verificare una `ops_director_cards` aperta solo su tenant di test, oppure usare modalita `force=1` dove supportata.

Vincoli:
- Patch minima.
- Niente refactor distruttivo.
- Non toccare home, login, middleware o routing host-aware.
- Non creare nuovi cron DB con `net.http_post`.
- Non disabilitare `reset-table-occupancy-6am`.
- Qualsiasi scheduler futuro deve passare da app/Edge con secret e tenant esplicito, non da `pg_net`.

Output richiesto dal terminale:
- Stato migration list prima/dopo eventuale push.
- Stato cron job e `cron.job_run_details`.
- Stato secrets: presenti/mancanti/mismatch, senza stampare valori.
- Esito route `notifier/test` e/o `notifier-run`.
- File eventualmente toccati.
- Proposta minima se serve correggere integrazione.
