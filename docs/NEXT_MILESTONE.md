# Prossima milestone

## Baseline verificabile di `main`

Obiettivo unico: rendere lo SHA corrente di `main` una baseline riproducibile e verde prima
di altre modifiche prodotto.

Done when:

1. installazione pulita con la versione Node usata in CI;
2. `npm run lint`, `npm run typecheck` e `npm run build` verdi;
3. test Nora pertinenti alle aree modificate verdi;
4. secret scan e controllo degli artefatti locali completati;
5. workflow GitHub verde sullo stesso SHA locale;
6. rischi o dipendenze esterne residue registrati senza valori sensibili.

Fuori ambito: nuove feature, deploy, migrazioni produzione e modifiche agli altri repository.
