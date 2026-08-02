# Prossima milestone

## Baseline post-merge di `main`

Obiettivo unico: mantenere la baseline post-merge riproducibile e verde.

Done when:

1. `npm run lint`, `npm run typecheck` e `npm run build` verdi;
2. test core pertinenti verdi;
3. secret scan e working tree verificati senza `.agents/` in stage;
4. rischi o dipendenze esterne residue registrati senza valori sensibili;
5. nessuna nuova modifica prodotto fuori scope.

Fuori ambito: nuove feature, deploy, migrazioni produzione e modifiche agli altri repository.
