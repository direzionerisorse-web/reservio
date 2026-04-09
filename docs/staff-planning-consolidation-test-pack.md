# WEPAX / RESERVIO
# Nora Staff Planning Consolidation V1

Aggiornato al `2026-04-08`

## Scopo

Validare il consolidamento del dominio `staff_planning` dopo:

- task state unico
- draft Nora strutturale
- planner backend-first con fallback locale
- conferma esplicita prima dell'applicazione
- quadro Nora leggibile per il ristoratore

Questo test pack serve a verificare affidabilita reale, non solo typecheck.

## Controlli finali tecnici

Prima di chiudere un blocco di consolidamento eseguire sempre:

- `npm run lint`
- `npm run typecheck`

## Scope

Pagine da usare:

- `/admin/staff/schedule`
- `/admin/staff/day/[date]`

Tenant test:

- `64291b96-82e5-4c7f-a5d2-4b2a10e06eaf`

Timezone:

- `Europe/Rome`

## Cosa osservare

Nel day planner controllare sempre:

- `Quadro Nora`
- preview `Preview Nora`
- pannello `Conferma Applicazione Nora`
- note `Bozza Nora reparto-first` o `Bozza Nora - fallback ruolo compatibile`

## Lettura rapida del Quadro Nora

- `Piano gia pronto`: reparti dove il planner usa il flow Nora strutturale
- `Da rifinire qui`: flow Nora presente ma non pienamente risolto sul planner
- `Base solo interna`: bozza locale, senza draft strutturale utile
- `Con nodi aperti`: reparti con vincoli ancora aperti
- `Pronti da chiudere`: reparti con bozza applicabile

## Regole di esito

Un test e considerato `OK` se:

- il reparto giusto riceve la proposta
- le persone sono coerenti con reparto o fallback controllato esplicito
- gli orari non degradano a `00:00-00:00`
- l'area viene portata quando Nora la conosce
- `safe apply` salta le righe gia presenti
- la conferma Nora spiega cosa scrive e cosa salta

Un test e considerato `KO` se:

- Nora propone persone di reparto sbagliato senza motivo esplicito
- il planner applica righe non viste in conferma
- il draft backend viene perso senza motivo e tutto ricade in locale
- i blocker non emergono in preview
- il quadro Nora racconta una situazione diversa da quella che il reparto mostra

## Casi di test

### T1. Giorno con draft Nora gia presente

Obiettivo:

- verificare il path `Piano gia pronto`

Passi:

1. Aprire una data dove esiste gia un flow `staff_planning` attivo per quel giorno.
2. Entrare in `/admin/staff/day/[date]`.
3. Aprire almeno due reparti con `Preview Nora`.

Atteso:

- `Quadro Nora` mostra almeno `1` su `Piano gia pronto`
- nella preview del reparto compare il blocker informativo `Fonte: flow attivo Nora strutturale.`
- la proposta usa `staffId` coerenti e non dipende solo dal nome
- se il flow porta area o reparto, il planner li usa

### T2. Giorno senza draft Nora strutturale

Obiettivo:

- verificare il fallback locale puro

Passi:

1. Aprire una data senza flow `staff_planning` attivo coerente.
2. Entrare in `/admin/staff/day/[date]`.
3. Aprire `Preview Nora` su reparti con staff disponibile.

Atteso:

- `Quadro Nora` mostra reparti in `Base solo interna`
- la preview esiste comunque se il planner ha abbastanza dati locali
- non compaiono riferimenti a flow strutturale

### T3. Flow presente ma non pienamente risolto

Obiettivo:

- verificare `Da rifinire qui`

Passi:

1. Usare un giorno dove il flow Nora esiste ma alcune persone non si risolvono sul planner.
2. Aprire il reparto relativo.

Atteso:

- `Quadro Nora` incrementa `Da rifinire qui`
- nella preview compare il blocker `fallback locale`
- la proposta non fallisce in modo silenzioso
- il reparto riceve comunque una bozza locale coerente

### T4. Reparto con assegnazioni gia presenti

Obiettivo:

- verificare `safe apply`

Passi:

1. Inserire almeno una riga turno valida in Turno 1 per un reparto.
2. Lasciare `Non sovrascrivere` attivo.
3. Aprire la conferma `Applica bozza Nora`.

Atteso:

- la conferma mostra righe `salta`
- il testo spiega `Saltato per safe apply: turno gia presente.`
- dopo conferma le righe esistenti restano intatte

### T5. Reparto con fallback controllato

Obiettivo:

- verificare che il fallback sia visibile e non nascosto

Passi:

1. Usare un reparto con poco staff diretto e almeno una persona `NO_DEPT` compatibile.
2. Aprire `Preview Nora`.

Atteso:

- compaiono chip `fallback controllato`
- il motivo e leggibile
- `sourceDetail` e visibile nella preview o nella conferma
- il fallback non pesca persone incompatibili

### T6. Area portata dal contratto Nora

Obiettivo:

- verificare `areaId` end-to-end

Passi:

1. Usare un caso in cui esiste assegnazione gia presente con area o regola area univoca per ruolo.
2. Aprire preview Nora.
3. Confermare l'applicazione su una riga senza turno attuale.

Atteso:

- la preview indica `area preset`
- la riga scritta eredita `area_id` coerente
- non compare `Nessuna area preset` se l'area era risolvibile dal contratto

### T7. Reparto con nodi aperti

Obiettivo:

- verificare blocker reali

Passi:

1. Usare un reparto con personale insufficiente o orari/area mancanti.
2. Aprire `Preview Nora`.

Atteso:

- `Quadro Nora` incrementa `Con nodi aperti`
- i blocker sono leggibili e specifici
- la bozza non nasconde i buchi

### T8. Conferma di applicazione leggibile

Obiettivo:

- verificare revisione esplicita prima della scrittura

Passi:

1. Cliccare `Applica bozza Nora`.
2. Leggere il pannello di conferma.

Atteso:

- mostra `righe da scrivere`
- mostra `saltate`
- mostra `fallback`
- mostra `buchi residui`
- per ogni persona mostra ruolo, blocco, copertura e fascia oraria

### T9. Coerenza Quadro Nora vs reparti

Obiettivo:

- verificare che il quadro sintetico non menta

Passi:

1. Contare manualmente i reparti in preview backend-first.
2. Confrontare con `Piano gia pronto`.
3. Ripetere per `Da rifinire qui`, `Base solo interna`, `Con nodi aperti`.

Atteso:

- i numeri del quadro coincidono con i reparti reali mostrati in pagina

## Tracciamento esiti

Per ogni data testata annotare:

- data
- reparti testati
- valori del `Quadro Nora`
- esiti `OK` o `KO` per T1-T9
- note su mismatch o casi dubbi

Formato suggerito:

```txt
Data:
Reparti:
Piano gia pronto:
Da rifinire qui:
Base solo interna:
Con nodi aperti:
Pronti da chiudere:
T1:
T2:
T3:
T4:
T5:
T6:
T7:
T8:
T9:
Note:
```

## Exit criteria del blocco

Possiamo considerare `G.staff_planning.consolidation.V1` sufficientemente chiuso se:

- T1-T4 passano in modo stabile
- T5-T7 non mostrano fallback opachi o scritture deboli
- T8 rende l'applicazione Nora revisionabile davvero
- T9 conferma che il `Quadro Nora` racconta il giorno senza disallineamenti

Se questi criteri tengono, il dominio `staff_planning` e pronto per il passo successivo.
