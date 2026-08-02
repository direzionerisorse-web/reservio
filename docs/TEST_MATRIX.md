# Matrice test

Verificata il 2026-08-02 per PR #6.

| Area | Comando/gate | Ultimo risultato verificabile | Stato |
|---|---|---|---|
| Dipendenze | `npm ci --legacy-peer-deps` | Gate CI configurato | Non rieseguito |
| Lint | `npm run lint` | Incluso nel run CI su `ec34fb9` | PASS via CI |
| Tipi | `npm run typecheck` | Incluso nel run CI su `ec34fb9` | PASS via CI |
| Build | `npm run build` | Incluso nel run CI su `ec34fb9` | PASS via CI |
| CI remota | workflow `CI` | Run `29328735141`, SHA `ec34fb9`, 2026-07-14 | PASS |
| Nora TTS | `npm run nora:tts:test` | Script presente nel manifest | Da eseguire se coinvolto |
| Nora rehearsal | `npm run nora:rehearsal` | Script presente nel manifest | Da eseguire se coinvolto |
| Documenti canonici | scansione pattern token sui cinque file | `0` corrispondenze il 2026-07-19 | PASS |
| AI operational | browser locale owner tenant A | HTTP 200, dati live, polling/realtime attivi | PASS |
| Console browser | Chrome DevTools sulla pagina AI Analytics | Nessun errore Console dopo login e caricamento | PASS |
| Core booking | `npm run test:core-booking` | 9/9 | PASS |
| Build locale | `npm run build` | 138 pagine generate, exit code 0 | PASS |
| CI post-merge | workflow `CI` su PR #6 | build PASS | PASS |

Regola di promozione: una futura PR deve riportare comando, esito, SHA e link CI. Il commit
documentale locale richiede la propria verifica dopo il push.
