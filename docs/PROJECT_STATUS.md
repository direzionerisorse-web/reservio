# Stato progetto

Verificato il 2026-08-02.

| Voce | Stato |
|---|---|
| Repository | `MasterPro-73/reservio` |
| Branch locale | `main` |
| Baseline applicativa | `c975f53fa7a835497c9f8d6f87dfc5f5de74197e` |
| Baseline remota `origin/main` | `c975f53fa7a835497c9f8d6f87dfc5f5de74197e` |
| Stack | Next.js 15, React 18, TypeScript, Supabase |
| CI definita | lint, typecheck e build su push/PR |
| Ultima CI remota verde osservata | PR #6, 2026-08-02 |
| Copertura baseline applicativa | CI remota verde sullo stesso SHA |
| Ultima PR | #6 `fix/modernize-ai-analytics`, squash merge `c975f53` |
| AI Analytics | Route operational tenant-safe e layout moderno verificati in locale e CI |

Il prodotto contiene funzioni operative di ristorazione e l'assistente Nora. Il repository
usa Supabase e servizi esterni configurati tramite ambiente; i valori locali restano esclusi
dal controllo versione.
