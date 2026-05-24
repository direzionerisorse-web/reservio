# Snapshot continuità Nora Voice Lab

Stato: solo laboratorio
Area: Nora Voice / Local TTS Lab
Runtime: non approvato
Produzione: non approvata
Default: disabilitato
Ultimo aggiornamento: 2026-05-24

## Scopo

Questo documento registra lo stato corrente del laboratorio voce di Nora dopo la chiusura degli step su governance cloud, sospensione dei provider a pagamento, direzione locale/gratuita e ricerca documentale sui candidati locali.

Il documento serve per continuità tra chat, Codex, Claude o altri strumenti di supporto.

Il documento non abilita nessuna voce.

Il documento non approva nessuna voce per runtime o produzione.

Il documento non autorizza download, installazioni, audio, API key, provider cloud, modelli o integrazioni.

## Stato repository ultimo noto

Repository: MasterPro-73/reservio

Branch: main

Cartella locale: C:\Users\Pc2\Desktop\WEPAX\reservio-restored

Ultimo commit reale pushato noto prima di questo snapshot: f92ba70 docs(nora): add local free voice candidate research notes

Stato repo atteso prima di proseguire:

- working tree clean;
- main allineato a origin/main.

## Perimetro intoccabile

Nora Voice resta:

- solo laboratorio;
- docs-only;
- lab-only;
- non runtime;
- non produzione;
- non collegata a clienti;
- non collegata a WhatsApp;
- non collegata a telefonate;
- non collegata al widget pubblico;
- non collegata ad assistant_v7;
- senza database;
- senza Supabase;
- senza provider cloud attivi;
- senza API key;
- senza billing;
- senza carta di pagamento;
- senza voice cloning;
- senza imitazione di persone reali;
- default disabled;
- fail-closed.

Nel repository non devono entrare:

- audio;
- modelli voce;
- pesi modello;
- binari;
- cache;
- ambienti virtuali;
- dataset;
- campioni vocali;
- credenziali;
- API key;
- output generati;
- cartelle sandbox locali.

Gli asset voce devono restare sempre fuori repository.

## Step recenti chiusi

### Pulizia Markdown TTS Lab

Commit finale blocco: 8fa4dcc docs(nora): repair remaining tts lab markdown files

Risultato:

- cartella tools/nora-tts-lab ripulita;
- nessun file Markdown sporco o troncato;
- nessun code fence dispari;
- nessun wrapper PowerShell dentro i contenuti;
- nessun Set-Content o New-Item nei file Markdown;
- lint lab verde;
- scansione Markdown verde.

### N.voice.local.lab.27 — Cloud Provider Governance Checklist

Commit: 4e4c60c docs(nora): add cloud voice provider governance checklist

File: tools/nora-tts-lab/CLOUD_PROVIDER_GOVERNANCE_CHECKLIST.md

Decisione:

- prima di qualsiasi test cloud serve checklist governance;
- nessun test cloud autorizzato solo perché un provider è in shortlist;
- nessuna API key;
- nessun audio;
- nessun runtime;
- nessuna produzione.

### N.voice.local.lab.28 — Suspend Paid Cloud Voice Candidates

Commit: 5672964 docs(nora): suspend paid cloud voice candidates

File: tools/nora-tts-lab/PAID_CLOUD_CANDIDATES_POLICY.md

Regola: Se si paga, si sospende.

Provider sospesi:

- Azure Speech;
- Google Cloud Text-to-Speech / Chirp 3 HD;
- ElevenLabs;
- OpenAI Audio / Realtime.

Motivo:

- billing;
- carta;
- costi;
- API key;
- retention;
- confini dati;
- governance non desiderata in questa fase.

### N.voice.local.lab.29 — Free / Local Voice Candidate Direction Notes

Commit: 1ad1fdc docs(nora): add free local voice candidate direction

File: tools/nora-tts-lab/FREE_LOCAL_VOICE_CANDIDATE_DIRECTION.md

Regola: Locale o gratuito prima. A pagamento solo se deciso esplicitamente più avanti.

Decisione:

- cercare solo voci locali o gratuite;
- nessun billing;
- nessuna carta;
- nessun voice cloning;
- licenza da verificare;
- asset sempre fuori repository.

### N.voice.local.lab.30 — Local Free Voice Candidate Research Notes

Commit: f92ba70 docs(nora): add local free voice candidate research notes

File: tools/nora-tts-lab/LOCAL_FREE_VOICE_CANDIDATE_RESEARCH_NOTES.md

Rami documentati:

- Piper alternative italiane;
- MaryTTS;
- eSpeak NG;
- MMS TTS italiano come riferimento sospeso/non commerciale.

Decisioni:

- MMS TTS italiano non è candidato operativo perché la licenza risulta non commerciale;
- eSpeak NG può restare solo riferimento tecnico, non voce Nora;
- MaryTTS va verificato solo se emerge una voce italiana con licenza chiara;
- Piper alternative italiane è il ramo documentale più prudente da verificare.

## Stato voce attuale

### Piper / Paola

Stato: baseline_tecnica

Valutazione:

- comprensibile;
- pronuncia accettabile ma migliorabile;
- robotica;
- fredda;
- stancante;
- troppo chatbot;
- non voce finale.

Decisione:

- mantenere come baseline tecnica;
- non promuovere a runtime;
- non promuovere a produzione.

### Kokoro / if_sara

Stato: riferimento_confronto

Valutazione:

- italiano e pronuncia accettabili;
- poca pausa;
- poca intonazione;
- poca respirazione;
- percepita anziana;
- impostata;
- stanca;
- non abbastanza adatta a Nora.

Decisione:

- non candidata forte;
- non investire oltre salvo confronto marginale;
- non promuovere a runtime;
- non promuovere a produzione.

### Cloud a pagamento

Stato: sospeso

Decisione:

- non attivare billing;
- non inserire carta;
- non creare API key cloud;
- non generare audio cloud;
- non inviare testi a provider esterni;
- non procedere salvo nuova decisione esplicita.

### Ricerca futura

Ammesso solo:

- ricerca documentale;
- candidati locali;
- candidati gratuiti;
- nessun billing;
- nessuna carta;
- nessun voice cloning;
- licenza verificabile;
- sandbox esterna;
- asset fuori repository.

## Candidati o rami documentati

### voice-007 — Piper alternative italiane

Stato: da_valutare

Motivo:

- ramo locale già conosciuto;
- possibile ricerca di voci italiane alternative a Paola;
- priorità documentale più alta rispetto agli altri rami.

Vincoli:

- verificare licenza voce per voce;
- nessun download ora;
- nessun audio ora;
- nessun asset nel repo.

### voice-008 — MaryTTS

Stato: da_valutare

Motivo:

- TTS locale storico;
- possibile voce italiana da verificare;
- licenze voce da controllare separatamente.

Vincoli:

- nessuna installazione ora;
- priorità bassa/media;
- qualità forse datata.

### voice-009 — eSpeak NG

Stato: riferimento_tecnico_possibile

Motivo:

- locale;
- leggero;
- molte lingue.

Vincoli:

- probabilmente troppo robotico;
- non voce Nora;
- possibile uso solo come riferimento tecnico minimo.

### voice-010 — MMS TTS italiano

Stato: sospeso_non_commerciale

Motivo:

- licenza non commerciale;
- non coerente con traiettoria WePAX potenzialmente commerciale.

Decisione:

- non scaricare;
- non testare;
- non proseguire salvo cambio licenza ufficiale.

## Controlli obbligatori dopo ogni patch lab

Lint mirato:

- npm run nora:tts:lint

Scansione Markdown:

- usare la scansione PowerShell standard già consolidata nella chat;
- risultato atteso: nessun output;
- verificare linee minime;
- verificare code fences pari;
- verificare assenza wrapper PowerShell;
- verificare assenza Set-Content nei contenuti;
- verificare assenza New-Item nei contenuti.

Nota importante:

Questo file non include direttamente il codice PowerShell della scansione per evitare che i tre backtick usati nella regex della scansione rompano i code fences Markdown.

## Regola collaborazione

Quando si modifica un file, fornire sempre il file completo da incollare.

Non fornire patch parziali o blocchi Ctrl+F salvo richiesta esplicita.

## Prossimo step consigliato

Non installare nulla.

Non scaricare nulla.

Non generare audio.

Prossimo step consigliato: N.voice.local.lab.32 — Piper Italian Alternative Voice Documentation Check

Obiettivo:

- verificare documentazione sulle eventuali voci italiane Piper alternative a Paola;
- verificare licenza della singola voce;
- verificare se sono voci stock;
- verificare se sono scaricabili senza account, carta o billing;
- nessun download;
- nessun audio;
- nessuna integrazione;
- solo documento di ricerca.

## Linea finale

Nora Voice non ha ancora una voce finale.

Il laboratorio ha ora una direzione prudente:

- prima locale e gratuito;
- mai billing involontario;
- mai voice cloning;
- mai asset nel repository;
- mai runtime senza decisione esplicita.

Ogni avanzamento deve restare piccolo, verificabile e reversibile.