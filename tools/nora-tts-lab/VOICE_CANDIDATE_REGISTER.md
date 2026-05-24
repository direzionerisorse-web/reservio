# Registro candidati voce Nora

Stato: solo laboratorio
Area: Nora Voice / Local TTS Lab
Runtime: non approvato
Produzione: non approvata
Default: disabilitato
Ultimo aggiornamento: 2026-05-24

## Scopo

Questo registro serve a tenere traccia dei possibili candidati voce o provider per Nora.

Il registro non approva nessuna voce per runtime o produzione.

Serve solo per documentare:

- quale provider o voce è stato valutato;
- se è locale o cloud;
- quali limiti di licenza ha;
- se richiede account o pagamento;
- se i dati restano governabili;
- se audio, modelli e asset restano fuori dal repository;
- quale decisione provvisoria è stata presa.

## Regola principale

Ogni voce candidata parte sempre da questo stato:

- solo laboratorio;
- non runtime;
- non produzione;
- default disabilitato;
- fail-closed.

Nessuna voce può essere collegata a:

- clienti;
- WhatsApp;
- telefonate;
- widget pubblico;
- assistant_v7;
- database;
- Supabase;
- route di produzione.

## Regole repository

Nel repository non devono mai entrare:

- audio generati;
- modelli vocali;
- pesi modello;
- binari vocali;
- credenziali provider;
- cache;
- ambienti virtuali;
- asset scaricati;
- cartelle sandbox locali.

Gli asset voce devono restare sempre fuori dal repository, per esempio:

`C:\Users\Pc2\Desktop\WEPAX-local-assets\nora-voice-...`

## Stati possibili

Usare uno di questi stati per ogni candidato:

- da_valutare;
- in_test_lab;
- scartato;
- sospeso;
- baseline_tecnica;
- riferimento_confronto;
- candidato_interessante.

Nota importante: `candidato_interessante` non significa approvato per runtime.

Significa solo che il candidato può meritare un test A/B successivo nel laboratorio.

## Criteri minimi di valutazione

Ogni candidato deve essere valutato almeno su questi punti:

1. Naturalezza della voce. Deve sembrare adatta a Nora, non una voce generica da annuncio automatico.
2. Chiarezza dell'italiano. Deve essere comprensibile su frasi operative reali.
3. Pause e respiro. Deve reggere frasi brevi e segmentate senza accelerare troppo.
4. Intonazione. Deve poter comunicare conferma, avviso, dubbio gentile e istruzione pratica.
5. Fatica di ascolto. Non deve risultare stancante dopo vari ascolti.
6. Termini da ristorante. Deve pronunciare bene parole come coperti, pax, prenotazione, tavolo, sala, cucina, HACCP, area bimbi, fascia oraria, inizio servizio e fine servizio.
7. Licenza. La licenza deve essere chiara prima di qualsiasi valutazione seria.
8. Confini dati. Deve essere chiaro se testi/audio escono dal computer locale o vengono inviati a un provider.

## Modello scheda candidato

Campi da usare per ogni nuova voce/provider:

- candidate_id
- provider
- voice_name
- language
- type
- local_or_cloud
- license_status
- commercial_use_possible
- data_boundary
- requires_account
- requires_payment
- model_or_audio_in_repo
- runtime_integration
- status
- reason
- next_action

## Candidati registrati

### Candidato 001 — Piper / Paola

- candidate_id: voice-001
- provider: Piper
- voice_name: it_IT-paola-medium
- language: italiano
- type: TTS locale
- local_or_cloud: locale
- license_status: da verificare prima di qualsiasi uso commerciale reale
- commercial_use_possible: non deciso
- data_boundary: locale, se usato solo nella sandbox esterna
- requires_account: no
- requires_payment: no
- model_or_audio_in_repo: no
- runtime_integration: no
- status: baseline_tecnica
- reason: comprensibile e utile come baseline locale, ma ancora robotica, fredda, stancante e non adatta come voce finale di Nora
- next_action: mantenere come riferimento tecnico per confronti A/B, senza promozione runtime

Decisione:

- Baseline tecnica di laboratorio.
- Non approvata per runtime.
- Non approvata per produzione.

### Candidato 002 — Kokoro / if_sara

- candidate_id: voice-002
- provider: Kokoro
- voice_name: if_sara
- language: italiano
- type: TTS locale/sandbox esterna
- local_or_cloud: locale nella sandbox testata
- license_status: da verificare prima di qualsiasi uso commerciale reale
- commercial_use_possible: non deciso
- data_boundary: locale, se usato solo nella sandbox esterna
- requires_account: no per il test locale eseguito
- requires_payment: no per il test locale eseguito
- model_or_audio_in_repo: no
- runtime_integration: no
- status: riferimento_confronto
- reason: forse più comprensibile in alcuni passaggi, ma percepita come voce anziana, impostata, stanca e poco adatta al carattere operativo di Nora
- next_action: non investire oltre salvo confronto marginale; non promuovere a candidata forte

Decisione:

- Riferimento di confronto.
- Non candidata forte.
- Non approvata per runtime.
- Non approvata per produzione.

### Candidato 003 — Azure Speech / voce italiana da selezionare

- candidate_id: voice-003
- provider: Microsoft Azure Speech
- voice_name: da_selezionare
- language: italiano
- type: TTS cloud governato
- local_or_cloud: cloud
- license_status: da verificare su contratto/tenant Azure prima di qualsiasi uso reale
- commercial_use_possible: da verificare
- data_boundary: esterno; richiede verifica privacy, regione, retention e trattamento dati
- requires_account: sì
- requires_payment: sì
- model_or_audio_in_repo: no
- runtime_integration: no
- status: candidato_interessante
- reason: provider enterprise governabile, documentazione ufficiale sulle lingue e sulle voci, possibile qualità superiore rispetto ai test locali attuali
- next_action: verificare voci italiane disponibili, costi, regione dati, condizioni di utilizzo e possibilità di test con frasi non sensibili

Decisione:

- Ammesso solo a valutazione documentale.
- Nessun test audio finché non sono chiari costi, licenza e confini dati.
- Non approvato per runtime.
- Non approvato per produzione.

### Candidato 004 — Google Cloud Text-to-Speech / Chirp 3 HD

- candidate_id: voice-004
- provider: Google Cloud Text-to-Speech
- voice_name: Chirp_3_HD_o_voce_italiana_da_selezionare
- language: italiano
- type: TTS cloud governato
- local_or_cloud: cloud
- license_status: da verificare su contratto Google Cloud prima di qualsiasi uso reale
- commercial_use_possible: da verificare
- data_boundary: esterno; richiede verifica privacy, regione, retention e trattamento dati
- requires_account: sì
- requires_payment: sì
- model_or_audio_in_repo: no
- runtime_integration: no
- status: candidato_interessante
- reason: provider strutturato, documentazione ufficiale su voci supportate e possibile uso di SSML per pause e formattazione; utile per capire se il problema principale è la voce o la composizione del parlato
- next_action: verificare voci italiane reali, qualità su frasi operative Nora, costo per caratteri e possibilità di usare testi non sensibili nel lab

Decisione:

- Ammesso solo a valutazione documentale.
- Può diventare candidato A/B se governance e costi sono chiari.
- Non approvato per runtime.
- Non approvato per produzione.

### Candidato 005 — ElevenLabs / voce italiana da selezionare

- candidate_id: voice-005
- provider: ElevenLabs
- voice_name: da_selezionare
- language: italiano
- type: TTS cloud
- local_or_cloud: cloud
- license_status: da verificare su piano, termini e uso commerciale prima di qualsiasi uso reale
- commercial_use_possible: da verificare
- data_boundary: esterno; richiede verifica privacy, retention, data usage e impostazioni account
- requires_account: sì
- requires_payment: probabilmente sì per test seri
- model_or_audio_in_repo: no
- runtime_integration: no
- status: candidato_interessante
- reason: qualità vocale potenzialmente alta e supporto italiano dichiarato, utile come confronto qualitativo massimo rispetto alle voci locali
- next_action: verificare piano, privacy, uso commerciale, disattivazione training se prevista, e selezionare solo voci stock senza cloning

Decisione:

- Ammesso solo a valutazione documentale.
- Nessun voice cloning.
- Nessuna imitazione di persone reali.
- Nessun testo sensibile nei test.
- Non approvato per runtime.
- Non approvato per produzione.

### Candidato 006 — OpenAI Audio / Realtime TTS

- candidate_id: voice-006
- provider: OpenAI API
- voice_name: voce_da_selezionare
- language: italiano
- type: TTS / realtime audio cloud
- local_or_cloud: cloud
- license_status: da verificare su API terms e piano prima di qualsiasi uso reale
- commercial_use_possible: da verificare
- data_boundary: esterno; richiede verifica privacy, retention, data controls e trattamento dati API
- requires_account: sì
- requires_payment: sì
- model_or_audio_in_repo: no
- runtime_integration: no
- status: sospeso
- reason: candidato tecnicamente interessante, ma va trattato separatamente perché può aprire scenari realtime più ampi rispetto al semplice TTS lab
- next_action: non testare ora; rivalutare solo dopo aver chiuso shortlist TTS semplice e confini dati

Decisione:

- Non prioritario per il prossimo test A/B.
- Da tenere come opzione futura governata.
- Non approvato per runtime.
- Non approvato per produzione.

## Candidati esclusi o sospesi

### Coqui XTTS-v2

- candidate_id: excluded-coqui-xtts-v2
- provider: Coqui
- voice_name: XTTS-v2
- language: multilingua
- type: TTS / voice cloning
- local_or_cloud: locale o self-hosted, secondo setup
- license_status: non commerciale per il modello XTTS-v2
- commercial_use_possible: no, salvo nuova licenza ufficiale compatibile e verificata
- data_boundary: dipende dal setup
- requires_account: dipende dal setup
- requires_payment: dipende dal setup
- model_or_audio_in_repo: no
- runtime_integration: no
- status: scartato
- reason: licenza non compatibile con una traiettoria WePAX potenzialmente commerciale e rischio di spostare il laboratorio verso voice cloning
- next_action: non usare per Nora salvo cambio licenza ufficiale, verificato e documentato

Decisione:

- Escluso dalla shortlist operativa.
- Non approvato per runtime.
- Non approvato per produzione.

### Modelli orientati al voice cloning

- candidate_id: excluded-local-cloning-models
- provider: vari
- voice_name: vari
- language: variabile
- type: voice cloning / imitazione voce
- local_or_cloud: variabile
- license_status: variabile
- commercial_use_possible: non valutato
- data_boundary: variabile
- requires_account: variabile
- requires_payment: variabile
- model_or_audio_in_repo: no
- runtime_integration: no
- status: scartato
- reason: la direzione voice cloning o imitazione voce non è compatibile con le regole attuali del laboratorio Nora
- next_action: valutare solo voci stock, con licenza chiara e senza imitazione di persone reali

Decisione:

- Non usare modelli orientati al voice cloning.

## Prossima azione consigliata

Prima di generare nuovi audio, scegliere un solo candidato tra:

- voice-003 — Azure Speech
- voice-004 — Google Cloud Text-to-Speech / Chirp 3 HD
- voice-005 — ElevenLabs

Poi documentare prima del test:

- provider;
- voce scelta;
- piano/account;
- costo stimato;
- licenza;
- uso commerciale;
- regione dati;
- retention;
- training opt-out / data usage;
- testi usati;
- cartella esterna output;
- conferma nessun asset nel repo.

## Linea finale

Finché non esiste una decisione successiva, scritta e verificata, nessuna voce è approvata per Nora runtime o produzione.

Il registro resta solo laboratorio.
