# WEPAX / RESERVIO
# Nora Staff Planning
# Run Sheet Venerdi 2026-04-10 / Sabato 2026-04-11

Tenant test:

- `64291b96-82e5-4c7f-a5d2-4b2a10e06eaf`

Timezone:

- `Europe/Rome`

Riferimento generale:

- [staff-planning-consolidation-test-pack.md](/C:/Users/Pc2/Desktop/WEPAX/reservio-restored/docs/staff-planning-consolidation-test-pack.md)

## Date da testare

1. Venerdi `2026-04-10`
2. Sabato `2026-04-11`

## Obiettivo pratico

Capire su due giornate forti:

- dove Nora ha gia un piano solido
- dove resta in fallback locale
- quali reparti hanno nodi aperti
- se l'applicazione della bozza resta davvero revisionabile

## Sequenza per ogni data

1. Aprire `/admin/staff/day/[date]`
2. Annotare i valori del `Quadro Nora`
3. Aprire `Preview Nora` su tutti i reparti principali
4. Provare `Applica bozza Nora` almeno su un reparto con turni gia presenti e uno senza turni
5. Verificare l'effetto di `Non sovrascrivere`
6. Annotare blocker, fallback e mismatch

## Focus Venerdi 2026-04-10

Controlli prioritari:

- T1. Giorno con draft Nora gia presente
- T4. Reparto con assegnazioni gia presenti
- T8. Conferma di applicazione leggibile
- T9. Coerenza Quadro Nora vs reparti

Esito atteso:

- il venerdi dovrebbe aiutare a vedere se Nora regge su un giorno operativo forte ma non ancora il piu stressato
- il quadro dovrebbe essere credibile reparto per reparto
- la conferma applicazione deve spiegare con chiarezza cosa scrive e cosa salta

Scheda compilazione:

```txt
Data: 2026-04-10
Piano gia pronto:
Da rifinire qui:
Base solo interna:
Con nodi aperti:
Pronti da chiudere:
Reparti aperti in preview:
Reparti con draft backend-first:
Reparti con fallback locale:
Reparti con blocker:
T1:
T4:
T8:
T9:
Note:
```

## Focus Sabato 2026-04-11

Controlli prioritari:

- T1. Giorno con draft Nora gia presente
- T5. Reparto con fallback controllato
- T6. Area portata dal contratto Nora
- T7. Reparto con nodi aperti
- T8. Conferma di applicazione leggibile
- T9. Coerenza Quadro Nora vs reparti

Esito atteso:

- il sabato deve mostrare il comportamento nei punti di massima pressione
- se il contratto Nora e davvero solido, qui devono emergere chiaramente i reparti pronti e quelli ancora deboli
- eventuali blocker devono comparire senza essere nascosti da preview troppo ottimistiche

Scheda compilazione:

```txt
Data: 2026-04-11
Piano gia pronto:
Da rifinire qui:
Base solo interna:
Con nodi aperti:
Pronti da chiudere:
Reparti aperti in preview:
Reparti con draft backend-first:
Reparti con fallback locale:
Reparti con blocker:
T1:
T5:
T6:
T7:
T8:
T9:
Note:
```

## Cosa conta davvero a fine run

Se venerdi `2026-04-10` e sabato `2026-04-11` mostrano:

- numeri coerenti nel `Quadro Nora`
- preview leggibili
- fallback visibili e non opachi
- apply flow controllato
- blocker reali ma espliciti

allora `staff_planning` e abbastanza consolidato da non richiedere altro hardening immediato.

Se invece sabato resta molto in `Base solo interna` o `Da rifinire qui`, conviene fare ancora un ultimo giro sul dominio prima di aprire `planned vs actual`.

## Chiusura tecnica del blocco

Prima di considerare chiuso il consolidamento, eseguire sempre:

- `npm run lint`
- `npm run typecheck`
