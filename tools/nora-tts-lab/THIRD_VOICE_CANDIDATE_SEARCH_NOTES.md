# Note ricerca terza voce candidata

Stato: solo laboratorio
Area: Nora Voice / Local TTS Lab
Runtime: non approvato
Produzione: non approvata
Default: disabilitato
Ultimo aggiornamento: 2026-05-24

## Scopo

Questo documento registra la prossima direzione sicura dopo i primi test reali di ascolto sulle voci locali.

L'obiettivo è cercare e documentare una terza voce o un terzo provider candidato per Nora, senza modificare il runtime, senza collegare nulla alla produzione e senza aggiungere asset vocali al repository.

Questo file è solo documentazione.

## Stato attuale

### Piper / Paola

Piper con voce it_IT-paola-medium resta la baseline tecnica stabile del laboratorio locale.

Risultato emerso dal primo mini batch reale:

- voce comprensibile;
- pronuncia accettabile ma migliorabile;
- tono ancora robotico;
- resa fredda;
- ascolto stancante;
- non adatta come voce finale di Nora.

Decisione:

- tenere come baseline tecnica di laboratorio;
- non approvare per runtime;
- non approvare per produzione.

### Kokoro / if_sara

Kokoro con voce if_sara resta un riferimento di confronto, ma non è candidata forte.

Risultato emerso dal confronto:

- in alcuni passaggi può risultare più comprensibile;
- non gestisce ancora bene pause, respiro e intonazione;
- percezione troppo anziana, impostata o stanca per Nora;
- non trasmette ancora il tono operativo desiderato.

Decisione:

- tenere come voce di confronto;
- non promuovere a voce finale;
- non approvare per runtime;
- non approvare per produzione.

## Decisione corrente

Nessuna voce testata è approvata per runtime o produzione.

Il lavoro sulla voce di Nora resta confinato al laboratorio locale.

Nessun output vocale deve essere collegato a:

- clienti;
- WhatsApp;
- telefonate;
- widget pubblico;
- assistant_v7;
- database;
- Supabase;
- route di produzione.

## Direzione consigliata

La prossima mossa utile è cercare e documentare una terza voce candidata.

La terza voce deve essere valutata solo se rispetta queste regole:

- laboratorio locale o perimetro di test chiaramente governato;
- nessun voice cloning;
- nessuna imitazione di persone reali;
- nessuna licenza ambigua;
- nessun flusso dati esterno nascosto;
- nessun upload automatico di testi o audio;
- nessun file modello committato;
- nessun audio generato committato;
- nessuna integrazione runtime;
- nessuna integrazione produzione.

## Criteri di valutazione

La terza voce candidata deve essere valutata su frasi operative da ristorante, non su demo generiche.

Criteri principali:

1. Italiano naturale.
2. Gestione delle pause.
3. Intonazione.
4. Fatica di ascolto.
5. Pronuncia dei termini del ristorante.
6. Licenza e governance.

Termini da testare:

- coperti;
- pax;
- prenotazione;
- tavolo;
- sala;
- cucina;
- HACCP;
- area bimbi;
- fascia oraria;
- inizio servizio;
- fine servizio.

## Prossimo file consigliato

Prima di generare nuovi audio, conviene creare o aggiornare il registro dei candidati.

File:

tools/nora-tts-lab/VOICE_CANDIDATE_REGISTER.md

Scopo:

- elencare possibili provider o voci candidate;
- registrare note su licenza;
- distinguere locale/cloud;
- segnare se audio e modelli restano fuori repo;
- indicare se il candidato è scartato, sospeso o ammesso a test di laboratorio.

## Linea di sicurezza

Finché una voce non viene promossa con una decisione documentata successiva, ogni candidato resta:

- solo laboratorio;
- non runtime;
- non produzione;
- default disabilitato;
- fail-closed.

## Regole repository

Non committare mai:

- audio generati;
- pesi modello;
- binari vocali;
- credenziali di provider esterni;
- ambienti sandbox locali;
- cartelle cache;
- asset scaricati.

Gli asset voce devono restare sempre fuori dal repository.

## Raccomandazione attuale

Non conviene forzare Piper / Paola o Kokoro / if_sara verso la produzione.

Per ora vanno usate solo come riferimenti di confronto.

La prossima mossa seria è individuare una terza voce candidata, provarla con lo stesso pacchetto A/B e registrare i risultati nel template di ascolto prima di qualsiasi decisione runtime.
