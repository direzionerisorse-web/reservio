# Regole permanenti

## Confini

- Lavora solo in questo repository salvo autorizzazione esplicita.
- Non leggere o modificare ambienti di produzione, DNS o deploy senza autorizzazione.
- Non stampare, salvare o committare segreti; usa solo placeholder negli esempi.
- Non modificare file applicativi durante attivita dichiarate documentali o di review.

## Coordinamento

- Prima di scrivere, verifica branch, `git status --short` e proprieta dei file.
- Ogni agente deve avere proprieta file non sovrapposte; il coordinatore integra i risultati.
- Dopo 10 minuti senza output, richiedi un checkpoint con modifiche, file, verifiche, residui e blocker.
- Dopo 15 minuti senza CPU o I/O utile, interrompi solo il processo o agente bloccato e conserva il lavoro.
- Non eseguire comandi duplicati o suite concorrenti sullo stesso runtime.
- Non annullare modifiche non proprie e non usare reset distruttivi.

## Verifica

- Usa test a imbuto: controllo mirato, lint/typecheck, test di modulo, build, quindi suite ampia.
- Esegui un solo comando lungo per volta e distingui timeout, prompt, PATH e processo bloccato.
- Non dichiarare PASS senza comando, SHA o workflow verificabile.
- Prima di stage o commit esegui `git diff --check`, secret scan e revisione dei file non tracciati.

## Handoff

- Dopo ogni PR aggiorna `docs/PROJECT_STATUS.md` e `docs/TEST_MATRIX.md`, sostituisci
  `docs/NEXT_MILESTONE.md` e aggiungi a `docs/DECISIONS.md` solo decisioni definitive.
- Modifica `AGENTS.md` solo quando cambia una regola permanente.
- Il report finale deve essere massimo 30 righe e riportare esito, test, file, SHA/PR e blocker.
- Non fare commit, push, merge o deploy se non richiesto esplicitamente.
