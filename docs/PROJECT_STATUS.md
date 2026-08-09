# Stato progetto

Verificato il 2026-08-09.

| Voce | Stato |
|---|---|
| Repository | `MasterPro-73/reservio` |
| Branch locale | `codex/simplify-event-menu-flow` |
| Baseline applicativa | `624501da22a3c5c4d8a234365560d5203f618835` |
| Baseline remota `origin/main` | da verificare alla creazione PR |
| Stack | Next.js 15, React 18, TypeScript, Supabase |
| CI definita | lint, typecheck e build su push/PR |
| Ultima CI remota verde osservata | PR #6, 2026-08-02 |
| Copertura baseline applicativa | CI remota verde sullo stesso SHA |
| Lavoro corrente | flusso unico cliente → evento → aree → menu → scheda |
| Sicurezza corrente | membership DB autorevole, dati pubblici minimizzati, tenant verificato |
| Collaudo locale | creazione idempotente, multi-area e menu collegato verificati nel browser |

Il flusso Eventi parte ora da sidebar, cliente o menu e converge sullo stesso wizard. La
migrazione di integrita resta locale finche la PR non viene approvata: nessuna migration
remota o distribuzione e stata eseguita.
