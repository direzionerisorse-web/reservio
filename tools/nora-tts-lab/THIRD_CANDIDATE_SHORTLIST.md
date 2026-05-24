# Shortlist terza voce candidata Nora

Stato: solo laboratorio
Area: Nora Voice / Local TTS Lab
Runtime: non approvato
Produzione: non approvata
Default: disabilitato
Ultimo aggiornamento: 2026-05-24

## Scopo

Questo documento registra una prima shortlist prudente di provider o voci candidate da valutare dopo i test locali su Piper / Paola e Kokoro / if_sara.

Questo file non approva nessuna voce per runtime o produzione.

Serve solo per decidere quali candidati meritano eventualmente un test A/B successivo, sempre fuori dal repository e sempre dentro un perimetro governato.

## Decisione di partenza

Le voci già testate restano così:

- voice-001 — Piper / Paola: baseline tecnica, utile per confronto, non voce finale.
- voice-002 — Kokoro / if_sara: riferimento di confronto, non candidata forte.

Nessuna voce è approvata per runtime, produzione, clienti, WhatsApp, telefonate, widget pubblico, assistant_v7, database o Supabase.

## Criterio della shortlist

Un candidato può entrare in shortlist solo se può essere valutato senza rompere queste regole:

- nessun audio nel repository;
- nessun modello nel repository;
- nessun binario nel repository;
- nessuna credenziale nel repository;
- nessuna integrazione runtime;
- nessuna integrazione produzione;
- nessun voice cloning;
- nessuna imitazione di voce reale;
- licenza da verificare prima di qualsiasi uso commerciale;
- confini dati chiari prima di qualsiasi test reale con testi sensibili.

## Shortlist prudente

### voice-003 — Azure Speech / voce italiana da selezionare

Stato: candidato_interessante.

Motivo: provider enterprise governabile, documentazione ufficiale sulle lingue e sulle voci, possibile qualità superiore rispetto ai test locali attuali.

Prima di qualsiasi test verificare:

- voci italiane disponibili;
- costi;
- regione dati;
- retention;
- condizioni di utilizzo;
- possibilità di test con frasi non sensibili.

Decisione provvisoria: ammesso solo a valutazione documentale. Nessun test audio finché non sono chiari costi, licenza e confini dati.

### voice-004 — Google Cloud Text-to-Speech / Chirp 3 HD

Stato: candidato_interessante.

Motivo: provider strutturato, documentazione ufficiale sulle voci supportate e possibile uso di SSML per pause e formattazione.

Prima di qualsiasi test verificare:

- voci italiane reali;
- qualità su frasi operative Nora;
- costo per caratteri;
- privacy;
- regione dati;
- uso di testi non sensibili nel lab.

Decisione provvisoria: può diventare candidato A/B se governance e costi sono chiari.

### voice-005 — ElevenLabs / voce italiana da selezionare

Stato: candidato_interessante.

Motivo: qualità vocale potenzialmente alta e supporto italiano dichiarato, utile come confronto qualitativo massimo rispetto alle voci locali.

Prima di qualsiasi test verificare:

- piano;
- privacy;
- uso commerciale;
- retention;
- data usage;
- disattivazione training se prevista;
- uso esclusivo di voci stock senza cloning.

Decisione provvisoria: ammesso solo a valutazione documentale. Nessun voice cloning. Nessuna imitazione di persone reali. Nessun testo sensibile nei test.

### voice-006 — OpenAI Audio / Realtime TTS

Stato: sospeso.

Motivo: candidato tecnicamente interessante, ma apre scenari realtime più ampi rispetto al semplice TTS lab.

Decisione provvisoria: non prioritario per il prossimo test A/B. Da tenere come opzione futura governata.

## Candidati esclusi o non prioritari

### Coqui XTTS-v2

Stato: escluso_per_ora.

Motivo: la licenza del modello XTTS-v2 risulta non commerciale e non è adatta alla direzione WePAX se l'obiettivo futuro può essere commerciale.

Decisione: non usare per Nora salvo nuova licenza ufficiale compatibile e verificata.

### Modelli orientati al voice cloning

Stato: escluso_per_ora.

Motivo: molti modelli moderni puntano su cloning o imitazione voce, direzione non compatibile con le regole attuali del laboratorio Nora.

Decisione: valutare solo voci stock, con licenza chiara e senza imitazione di persona reale.

## Ordine consigliato di valutazione

Ordine prudente:

1. Google Cloud Text-to-Speech / Chirp 3 HD.
2. Azure Speech.
3. ElevenLabs.
4. OpenAI Audio / Realtime solo più avanti.

## Regola per eventuale test A/B

Prima di generare audio con un nuovo candidato bisogna documentare:

- provider;
- voce scelta;
- piano/account;
- costo stimato;
- licenza;
- uso commerciale;
- regione dati;
- retention;
- training opt-out o data usage;
- testi usati;
- cartella esterna output;
- conferma nessun asset nel repo.

## Cartella esterna consigliata

Ogni output audio o asset deve restare fuori repository.

Esempio:

C:\Users\Pc2\Desktop\WEPAX-local-assets\nora-voice-third-candidates\

## Decisione finale di questo step

La shortlist è solo documentale.

Nessun candidato viene promosso a runtime.

Nessun candidato viene promosso a produzione.

Il prossimo passo utile è aggiornare il registro candidati voce con questi candidati, mantenendo lo stato prudente e senza generare audio.
