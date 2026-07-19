# Decisioni approvate

| Decisione | Conseguenza |
|---|---|
| WePAX resta un repository e prodotto separato | Nessuna condivisione implicita di codice, dati o deploy con Solstitium/Pizza Manager |
| Supabase e servizi esterni sono configurati via ambiente | Nessun segreto nei file tracciati o nei report |
| La CI minima e `lint + typecheck + build` | Una baseline non e verde senza tutti e tre i gate |
| Gli asset applicativi importabili risiedono in `public` | La CI respinge import locali di immagini da TS/TSX |
| Le modifiche Nora richiedono verifiche mirate | Le suite specifiche si aggiungono alla CI, non la sostituiscono |
| Le operazioni produzione richiedono autorizzazione esplicita | Review e sviluppo locale non implicano deploy o accesso dati reali |
