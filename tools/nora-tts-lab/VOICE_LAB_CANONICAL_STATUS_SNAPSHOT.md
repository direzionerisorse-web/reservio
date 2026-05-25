# Voice Lab Canonical Status Snapshot

Stato: solo laboratorio  
Area: Nora Voice / Local TTS Lab  
Step: N.voice.local.lab.35  
Runtime: non approvato  
Produzione: non approvata  
Default: disabilitato  
Ultimo aggiornamento: 2026-05-25  
Ultimo commit noto al riallineamento Codex: `b8d40b3 docs(nora): record aurora first listening result`

## Scopo

Questo documento è lo snapshot canonico aggiornato del laboratorio voce Nora dopo gli step 32, 33 e 34.

Aggiornamento Codex 2026-05-25:

- i file di passaggio esterni ricevuti contengono snapshot storici coerenti ma non tutti aggiornati allo stato reale del repository;
- il repository reale contiene gia i passi successivi fino alla ricerca e al primo ascolto di Aurora;
- questo documento resta lo snapshot canonico compatto, mentre `README.md` indicizza i documenti operativi completi del laboratorio;
- prima di qualunque nuovo step Voice Lab va verificato sempre `git status`, `git log -1 --oneline` e lo stato reale di `tools/nora-tts-lab`.

Serve per dare continuità a:

- chat successive;
- lavoro con Codex quando disponibile;
- controllo dello stato dei candidati voce;
- decisioni future sul laboratorio TTS;
- prevenzione di ritorni indietro su candidati già sospesi o esclusi.

Questo documento non approva nessuna voce per Nora.

Questo documento non autorizza:

- download di modelli;
- installazioni;
- generazione audio;
- integrazione runtime;
- uso in produzione;
- uso su clienti reali;
- uso in telefonia, WhatsApp, widget pubblico o assistant_v7;
- uso di API key;
- uso di provider cloud;
- attivazione di billing;
- uso di carte o crediti;
- voice cloning;
- imitazione di voci reali.

## Perimetro stabile del laboratorio

Il laboratorio Nora Voice resta:

- docs-only;
- lab-only;
- non runtime;
- non produzione;
- default disabled;
- fail-closed.

Regole invarianti:

- nessun audio nel repository;
- nessun modello voce nel repository;
- nessun binario nel repository;
- nessun segreto nel repository;
- asset sempre fuori repo;
- nessun collegamento ad assistant_v7;
- nessun collegamento al widget pubblico;
- nessun collegamento a WhatsApp;
- nessun collegamento alla telefonia;
- nessun provider cloud a pagamento finché la policy resta sospesa;
- nessuna clonazione vocale;
- nessuna imitazione di voce reale.

## Stato recente consolidato

### Aggiornamento Aurora

Commit recenti rilevati nel repository reale:

- `70b171a docs(nora): add voice lab candidate watchlist`;
- `8ef0e40 docs(nora): register aurora piper candidate`;
- `7a51e54 docs(nora): add aurora local asset setup plan`;
- `b8d40b3 docs(nora): record aurora first listening result`.

File consolidati:

- `tools/nora-tts-lab/VOICE_LAB_CANDIDATE_WATCHLIST.md`;
- `tools/nora-tts-lab/AURORA_PIPER_CANDIDATE_NOTE.md`;
- `tools/nora-tts-lab/AURORA_LOCAL_ASSET_SETUP_PLAN.md`;
- `tools/nora-tts-lab/AURORA_FIRST_LISTENING_RESULT.md`;
- `tools/nora-tts-lab/README.md`.

Decisione:

- Aurora e stata verificata solo come candidata di laboratorio;
- gli asset e l'audio restano fuori repository;
- il primo ascolto la valuta comprensibile ma troppo rilassata;
- Aurora non e adatta a Nora operativa;
- Aurora non e runtime;
- Aurora non e produzione;
- Aurora resta solo confronto di laboratorio.

### Step 32

Nome:

`N.voice.local.lab.32 — Piper Italian Alternative Voice Documentation Check`

Commit:

`3372b70 docs(nora): check piper italian voice alternatives`

File consolidati:

- `tools/nora-tts-lab/PIPER_ITALIAN_ALTERNATIVE_VOICE_CHECK.md`;
- `tools/nora-tts-lab/README.md`.

Decisione:

- Piper/Paola resta baseline tecnica;
- Piper/Riccardo resta riferimento documentale debole;
- non è stata trovata una terza voce italiana Piper stock promettente;
- nessun download;
- nessuna installazione;
- nessun audio;
- nessun runtime;
- nessuna produzione.

### Step 33

Nome:

`N.voice.local.lab.33 — Local Free Non-Piper Voice Candidate Documentation Check`

Commit:

`de96945 docs(nora): check local free non-piper voice candidates`

File consolidati:

- `tools/nora-tts-lab/LOCAL_FREE_NON_PIPER_VOICE_CANDIDATE_CHECK.md`;
- `tools/nora-tts-lab/README.md`.

Decisione:

- MaryTTS resta ramo documentale secondario;
- eSpeak NG resta baseline robotica, non voce candidata;
- CML-TTS / YourTTS resta riferimento ricerca non prioritario;
- MMS resta sospeso;
- modelli non commerciali restano esclusi;
- nessuna voce non Piper promossa;
- nessun download;
- nessuna installazione;
- nessun audio;
- nessun runtime;
- nessuna produzione.

### Step 34

Nome:

`N.voice.local.lab.34 — Local Voice Candidate Decision Matrix`

Commit:

`d51a9cd docs(nora): add local voice candidate decision matrix`

File consolidati:

- `tools/nora-tts-lab/LOCAL_VOICE_CANDIDATE_DECISION_MATRIX.md`;
- `tools/nora-tts-lab/README.md`.

Decisione:

- creata matrice unica dei candidati voce;
- nessun candidato approvato per runtime;
- nessun candidato approvato per produzione;
- Piper/Paola baseline tecnica;
- Piper/Riccardo candidato debole;
- Kokoro/if_sara candidato debole;
- MaryTTS futuro da verificare;
- eSpeak NG baseline robotica;
- CML-TTS / YourTTS sospeso;
- MMS sospeso;
- cloud a pagamento sospeso;
- modelli non commerciali esclusi;
- voice cloning escluso.

## Stato candidati voce

### Piper / Paola

Stato:

- baseline tecnica;
- non voce finale;
- non runtime;
- non produzione.

Motivo:

- funziona localmente;
- già testata fuori repo;
- comprensibile;
- utile come riferimento tecnico;
- troppo robotica, fredda e stancante per Nora finale.

Decisione canonica:

- mantenere come baseline tecnica;
- non promuovere;
- non usare in produzione.

### Piper / Riccardo

Stato:

- candidato documentale debole;
- non testato;
- non scaricato;
- non runtime;
- non produzione.

Motivo:

- qualità dichiarata `x_low`;
- poco promettente per voce operativa premium;
- utile solo come riferimento storico/documentale.

Decisione canonica:

- non scaricare;
- non testare ora;
- non promuovere.

### Kokoro / if_sara

Stato:

- candidato debole;
- testato in sandbox esterna;
- non runtime;
- non produzione.

Motivo:

- italiano comprensibile;
- voce percepita anziana, impostata e stanca;
- non adatta a Nora operativa;
- non superiore in modo utile a Piper/Paola.

Decisione canonica:

- non promuovere;
- mantenere solo come riferimento comparativo di laboratorio.
- non investire oltre come candidato forte;
- mantenere solo come confronto lab.

### Aurora / kirys79 piper_italiano

Stato:

- candidata ascoltata solo in laboratorio esterno;
- non runtime;
- non produzione;
- non voce finale.

Motivo:

- comprensibile;
- licenza indicata `cc-by-4.0` da ricontrollare prima di qualunque uso oltre laboratorio;
- compatibile con il ramo Piper;
- primo ascolto percepito troppo rilassato;
- energia operativa insufficiente per Nora.

Decisione canonica:

- non promuovere;
- mantenere solo come confronto di laboratorio;
- nessun collegamento ad assistant_v7, widget, telefonia, WhatsApp o produzione.

### MaryTTS

Stato:

- futuro da verificare;
- candidato documentale secondario;
- non scaricato;
- non installato;
- non runtime;
- non produzione.

Motivo:

- motore storico locale;
- licenza motore leggibile;
- qualità italiana e pacchetti voce da verificare separatamente;
- non pronto per micro-step pratico.

Decisione canonica:

- tenere in lista;
- non scaricare;
- non installare;
- non testare ora.

### eSpeak NG

Stato:

- baseline robotica;
- non candidato premium;
- non runtime;
- non produzione.

Motivo:

- locale e compatto;
- utile come minimo tecnico;
- qualità probabilmente troppo robotica;
- licenza da valutare con prudenza prima di qualunque uso reale.

Decisione canonica:

- tenere come confronto tecnico;
- non promuovere a voce Nora.

### CML-TTS / YourTTS

Stato:

- riferimento di ricerca;
- candidato sospeso;
- non runtime;
- non produzione.

Motivo:

- potenzialmente interessante come ricerca;
- non è una voce pronta;
- richiede gestione modelli/dataset;
- non coerente con il laboratorio pratico attuale.

Decisione canonica:

- non scaricare;
- non addestrare;
- non generare audio;
- non integrare.

### MMS / Meta multilingual

Stato:

- sospeso;
- riferimento documentale;
- non runtime;
- non produzione.

Motivo:

- interessante ma non pronto per Nora;
- licenza/uso da non semplificare;
- complessità non utile ora.

Decisione canonica:

- mantenere sospeso;
- nessuna azione pratica.

### Cloud a pagamento

Stato:

- sospeso;
- non runtime;
- non produzione.

Motivo:

- richiede governance costi, account, dati e retention;
- policy attuale sospende billing, carta e crediti;
- non coerente con fase locale/gratuita.

Decisione canonica:

- non usare;
- non aprire account;
- non inserire API key;
- non generare audio cloud.

### Modelli non commerciali

Stato:

- esclusi;
- non runtime;
- non produzione.

Motivo:

- incompatibili con WePAX come SaaS operativo;
- non adatti a uso cliente o commerciale.

Decisione canonica:

- non usare;
- non testare come candidati Nora.

### Voice cloning

Stato:

- escluso;
- non runtime;
- non produzione.

Motivo:

- Nora deve avere identità propria;
- non deve imitare persone reali;
- rischio legale, etico e reputazionale non coerente con WePAX.

Decisione canonica:

- non usare;
- non testare;
- non proporre.

## Stato operativo finale

Nessuna voce è approvata per Nora.

Nessuna voce è pronta per runtime.

Nessuna voce è pronta per produzione.

Il laboratorio ha oggi questi riferimenti:

- Piper/Paola: baseline tecnica;
- Piper/Riccardo: candidato debole;
- Kokoro/if_sara: candidato debole;
- MaryTTS: futuro da verificare;
- eSpeak NG: baseline robotica;
- CML-TTS / YourTTS: sospeso;
- MMS: sospeso;
- cloud a pagamento: sospeso;
- modelli non commerciali: esclusi;
- voice cloning: escluso.

## Direzione consigliata

La direzione consigliata è:

- non forzare una voce finale;
- non confondere test tecnico con approvazione prodotto;
- continuare solo con documentazione ordinata;
- generare audio solo quando esiste un candidato sensato;
- mantenere asset fuori repo;
- mantenere runtime disabilitato;
- mantenere produzione intoccata;
- evitare provider con billing finché la policy resta sospesa;
- evitare modelli non commerciali;
- evitare voice cloning.

## Prossimo step consigliato

Prossimo step consigliato:

`N.voice.local.lab.36 — Voice Lab Continuation Prompt Pack`

Obiettivo:

- preparare un prompt canonico di continuazione per nuove chat;
- preparare un blocco sintetico da dare a Codex quando torna disponibile;
- includere ultimo commit noto;
- includere stato dei candidati;
- includere regole di collaborazione;
- includere prossima direzione;
- nessun download;
- nessuna installazione;
- nessun audio;
- nessun runtime;
- nessuna produzione.

## Regole collaborazione confermate

Quando si modifica un file:

- dare sempre comando per aprire/creare file;
- dare sempre file intero completo da incollare;
- niente patch spezzate Ctrl+F salvo richiesta esplicita;
- dopo il file, dare controlli mirati;
- dopo controlli verdi, dare commit e push;
- dopo push, verificare `git status` e `git log -1 --oneline`.

## Comandi di verifica standard

Prima di iniziare un nuovo step:

- `git status`
- `git pull --ff-only`
- `git log -1 --oneline`

Dopo una modifica docs-only nel laboratorio voce:

- `npm run nora:tts:lint`
- scansione Markdown dei file `.md` in `tools/nora-tts-lab`;
- `git status`;
- `git diff` sui file modificati.

Commit standard per questo step:

- `git add tools/nora-tts-lab/VOICE_LAB_CANONICAL_STATUS_SNAPSHOT.md tools/nora-tts-lab/README.md`
- `git commit -m "docs(nora): add voice lab canonical status snapshot"`
- `git push`
- `git status`
- `git log -1 --oneline`

## Regole stabili confermate

- solo laboratorio;
- solo documentazione;
- default disabled;
- fail-closed;
- nessun runtime;
- nessuna produzione;
- nessun provider cloud;
- nessun billing;
- nessuna carta;
- nessuna API key;
- nessun audio nel repository;
- nessun modello nel repository;
- nessun binario nel repository;
- asset sempre fuori repo;
- nessun voice cloning;
- nessuna imitazione di voce reale;
- nessun collegamento ad assistant_v7;
- nessun collegamento al widget pubblico;
- nessun collegamento a WhatsApp;
- nessun collegamento alla telefonia.

## Stato finale

- snapshot canonico creato;
- stato candidati consolidato;
- nessuna voce promossa;
- nessun asset aggiunto;
- nessun runtime toccato;
- nessuna produzione toccata.
