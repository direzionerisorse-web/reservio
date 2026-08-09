# Decisioni approvate

| Decisione | Conseguenza |
|---|---|
| WePAX resta un repository e prodotto separato | Nessuna condivisione implicita di codice, dati o deploy con Solstitium/Pizza Manager |
| Supabase e servizi esterni sono configurati via ambiente | Nessun segreto nei file tracciati o nei report |
| La CI minima e `lint + typecheck + build` | Una baseline non e verde senza tutti e tre i gate |
| Gli asset applicativi importabili risiedono in `public` | La CI respinge import locali di immagini da TS/TSX |
| Le modifiche Nora richiedono verifiche mirate | Le suite specifiche si aggiungono alla CI, non la sostituiscono |
| Le operazioni produzione richiedono autorizzazione esplicita | Review e sviluppo locale non implicano deploy o accesso dati reali |
| Le route AI operative devono autorizzare utente e tenant prima delle query | Nessun fallback non filtrato; le query usano sempre `restaurant_id` |
| Le tabelle learning sono additive rispetto al pannello live | `42P01`, `42703` e `PGRST205` producono learning vuoto, non dati live simulati |
| AI Analytics usa superfici chiare e card leggibili | Il redesign resta confinato alla pagina e non modifica il sidebar globale |
| Eventi usa un solo percorso guidato da cliente o menu | Cliente, data/persone, aree multiple, menu e riepilogo convergono su `/admin/events/new` |
| Le richieste evento sono tenant-safe e idempotenti | Cliente, template e aree sono validati sul ristorante; la creazione atomica deduplica i retry |
| Le aree evento multiple vivono nella tabella di collegamento | La scheda mostra i nomi operativi e conserva `preferred_area_id` solo come compatibilita primaria |
