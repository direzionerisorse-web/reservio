# Supabase locale isolato per WePAX

Questo workdir serve esclusivamente ai test locali dei flussi core. Non usa la
directory `supabase/` canonica, non contiene link a progetti remoti e non salva
chiavi o password. Le fixture sono finte e coprono due tenant distinti.

## Avvio e reset

Da PowerShell, nella root del repository:

```powershell
$env:WEPAX_LOCAL_TEST_PASSWORD = '<password-locale-temporanea-di-almeno-12-caratteri>'
.\tools\local-supabase\scripts\Invoke-LocalSupabase.ps1 Validate
.\tools\local-supabase\scripts\Invoke-LocalSupabase.ps1 Start
.\tools\local-supabase\scripts\Invoke-LocalSupabase.ps1 Reset
.\tools\local-supabase\scripts\Invoke-LocalSupabase.ps1 Test
```

Account creati dal reset:

- `owner-a@wepax.local` — owner del tenant A;
- `staff-a@wepax.local` — staff del tenant A;
- `owner-b@wepax.local` — owner del tenant B.

Tutti usano la password presente soltanto in `WEPAX_LOCAL_TEST_PASSWORD` nel
processo corrente. Per avviare Next.js con le sole variabili locali:

```powershell
.\tools\local-supabase\scripts\Start-LocalApp.ps1
```

Per fermare soltanto questo stack, conservandone i volumi locali:

```powershell
.\tools\local-supabase\scripts\Invoke-LocalSupabase.ps1 Stop
```

Il guard rifiuta `project-ref`, URL non loopback, override di collegamento e i
flag `--linked`, `--db-url`, `--all`, `--include-all`, `--no-backup`, `--debug`.
Ogni invocazione CLI disabilita inoltre la telemetria nel solo processo figlio.
