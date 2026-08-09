# Prossima milestone

## Rendere riproducibile il reset Supabase da zero

Obiettivo unico: correggere l'ordinamento e le dipendenze delle migrazioni storiche senza
alterare i dati o le policy approvate del flusso Eventi.

Done when:

1. `supabase db reset` locale completa tutte le migrazioni in ordine;
2. dipendenze Service Orders, AI docs, HACCP, telefono ed Eventi hanno prerequisiti espliciti;
3. la migrazione Eventi `202630012058` si applica senza interventi manuali;
4. pgTAP contiene almeno una suite reale e non termina con `NOTESTS`;
5. lint, typecheck, test e build restano verdi.

Fuori ambito: nuove feature UI, deploy, migrazioni produzione e modifiche agli altri repository.
