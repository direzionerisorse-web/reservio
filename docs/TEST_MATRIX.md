# Matrice test

Verificata il 2026-08-09 per il flusso Eventi/Menu.

| Area | Comando/gate | Ultimo risultato verificabile | Stato |
|---|---|---|---|
| Dipendenze | `npm ci --legacy-peer-deps` | Gate CI configurato | Non rieseguito |
| Lint mirato | `npx eslint` sui file Eventi/API modificati | exit code 0 | PASS |
| Tipi | `npm run typecheck` | exit code 0 | PASS |
| Build | `npm run build` con ambiente Supabase locale | 138 pagine, exit code 0 | PASS |
| CI remota | workflow `CI` | da eseguire sulla nuova PR | PENDING |
| Nora TTS | `npm run nora:tts:test` | Script presente nel manifest | Da eseguire se coinvolto |
| Nora rehearsal | `npm run nora:rehearsal` | Script presente nel manifest | Da eseguire se coinvolto |
| Documenti canonici | scansione pattern token sui cinque file | `0` corrispondenze il 2026-07-19 | PASS |
| AI operational | browser locale owner tenant A | HTTP 200, dati live, polling/realtime attivi | PASS |
| Console browser | Chrome DevTools sulla pagina AI Analytics | Nessun errore Console dopo login e caricamento | PASS |
| Core booking | `npm run test:core-booking` | 9/9 | PASS |
| Event input/security | `npx tsx --test lib/events/manage-input.test.ts lib/security/api-tenant-boundaries.test.ts` | 9/9 | PASS |
| Core booking/Telegram | test mirati core booking | 13/13 | PASS |
| SQL Eventi | migrazione su Supabase locale + RPC ripetuta in transazione | 1 record, retry deduplicato, rollback | PASS |
| pgTAP locale | `supabase test db --local` | exit 0, nessun file pgTAP rilevato | NOTESTS |
| Browser desktop | cliente → wizard → due aree → menu → scheda | dati persistiti, Console 0, Network 200 | PASS |
| Responsive | viewport 768x1024 e 390x844 | nessun overflow, aree/menu visibili | PASS |
| Isolamento bundle | scansione `.next` del project ref remoto | 0 corrispondenze | PASS |

Regola di promozione: la PR deve riportare comando, esito, SHA e link CI. Il reset completo
da zero resta bloccato da migrazioni storiche fuori ordine, documentate nella milestone.
