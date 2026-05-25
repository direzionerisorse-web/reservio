# Voice Lab Continuation Prompt Pack

Stato: solo laboratorio  
Area: Nora Voice / Local TTS Lab  
Step: N.voice.local.lab.36  
Runtime: non approvato  
Produzione: non approvata  
Default: disabilitato  
Ultimo aggiornamento: 2026-05-25  
Ultimo commit noto prima dello step: `db64fa0 docs(nora): add voice lab canonical status snapshot`

## Scopo

Questo documento contiene i prompt canonici di continuità per riprendere il lavoro sul laboratorio voce Nora in nuove chat o con Codex quando torna disponibile.

Serve per evitare dispersione, ricostruzioni incomplete e ritorni su candidati già sospesi o esclusi.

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

## Perimetro stabile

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

## Prompt canonico per nuova chat

Copiare il testo seguente in una nuova chat quando serve continuare il lavoro con ChatGPT.

### Testo da copiare

Siamo sul progetto WePAX / Reservio.

Tu sei la cabina di regia tecnica insieme a me. Codex e Claude possono essere non operativi o intermittenti, quindi lavoriamo noi passo passo con patch minime, controlli mirati e comandi PowerShell chiari.

Repository:  
MasterPro-73/reservio

Branch:  
main

Cartella locale:  
C:\Users\Pc2\Desktop\WEPAX\reservio-restored

Tenant test reale:  
64291b96-82e5-4c7f-a5d2-4b2a10e06eaf

Timezone:  
Europe/Rome

Area corrente:  
Nora Voice / Local TTS Lab

Ultimo commit reale pushato noto:  
db64fa0 docs(nora): add voice lab canonical status snapshot

Stato recente:  
Abbiamo chiuso e pushato:

- 3372b70 docs(nora): check piper italian voice alternatives
- de96945 docs(nora): check local free non-piper voice candidates
- d51a9cd docs(nora): add local voice candidate decision matrix
- db64fa0 docs(nora): add voice lab canonical status snapshot

File aggiunti/aggiornati principali:

- tools/nora-tts-lab/PIPER_ITALIAN_ALTERNATIVE_VOICE_CHECK.md
- tools/nora-tts-lab/LOCAL_FREE_NON_PIPER_VOICE_CANDIDATE_CHECK.md
- tools/nora-tts-lab/LOCAL_VOICE_CANDIDATE_DECISION_MATRIX.md
- tools/nora-tts-lab/VOICE_LAB_CANONICAL_STATUS_SNAPSHOT.md
- tools/nora-tts-lab/README.md

Perimetro stabile:

- docs-only;
- lab-only;
- non runtime;
- non produzione;
- nessun audio/modello/binario nel repo;
- asset fuori repo;
- no voice cloning;
- no imitazione voce reale;
- nessun provider cloud a pagamento;
- default disabled;
- fail-closed.

Regola collaborazione:

Quando si modifica un file, dammi sempre:

1. comando per creare/aprire il file;
2. file intero completo da incollare;
3. controlli mirati;
4. commit e push solo dopo controlli verdi.

Niente patch spezzate Ctrl+F salvo mia richiesta esplicita.

Regole:

- nessun runtime;
- nessuna installazione;
- nessun download;
- nessuna API key;
- nessun provider cloud;
- nessun billing;
- nessuna carta;
- controlli mirati prima di commit;
- dopo ogni patch: npm run nora:tts:lint, scansione Markdown, commit, push, git status, git log -1.

Regola npm:

- NON usare npm audit fix;
- NON usare npm audit fix --force;
- NON usare npm install generico se non serve;
- preferire npm ci --no-audit --no-fund;
- se si corrompe un singolo pacchetto:
  - Remove-Item -Recurse -Force node_modules\nome-pacchetto
  - npm install --no-save nome-pacchetto@versione --no-audit --no-fund

Stato voce:

- Piper/Paola baseline tecnica ma robotica/fredda/stancante/non finale.
- Piper/Riccardo candidato debole, x_low, solo riferimento documentale.
- Kokoro/if_sara candidato debole, testato in sandbox esterna ma non adatto a Nora.
- MaryTTS ramo futuro da verificare, non scaricato/non installato.
- eSpeak NG baseline robotica, non candidato premium.
- CML-TTS / YourTTS riferimento ricerca sospeso.
- MMS / Meta multilingual sospeso.
- Cloud a pagamento sospeso.
- Modelli non commerciali esclusi.
- Voice cloning escluso.

Prossimo step consigliato:  
N.voice.local.lab.36 — Voice Lab Continuation Prompt Pack

Obiettivo:  
preparare un prompt canonico di continuazione per nuove chat e un blocco sintetico da dare a Codex quando torna disponibile, includendo ultimo commit noto, stato candidati, regole stabili e prossima direzione.

Prima di continuare dammi questi comandi:

- cd C:\Users\Pc2\Desktop\WEPAX\reservio-restored
- git status
- git pull --ff-only
- git log -1 --oneline

## Prompt sintetico per Codex

Copiare questo blocco a Codex quando torna disponibile, prima di chiedergli qualunque modifica sul laboratorio voce.

### Testo da copiare

Contesto WePAX / Reservio — Nora Voice / Local TTS Lab.

Repo:  
MasterPro-73/reservio

Branch:  
main

Cartella locale utente:  
C:\Users\Pc2\Desktop\WEPAX\reservio-restored

Ultimo commit noto:  
db64fa0 docs(nora): add voice lab canonical status snapshot

Perimetro assoluto:

- docs-only;
- lab-only;
- non runtime;
- non produzione;
- non scaricare modelli;
- non installare pacchetti;
- non generare audio;
- non inserire asset, modelli o binari nel repository;
- nessuna API key;
- nessun provider cloud;
- nessun billing;
- nessuna carta;
- nessun voice cloning;
- nessuna imitazione di voce reale;
- asset voce solo fuori repo;
- default disabled;
- fail-closed.

Regola file:

Quando modifichi un file, restituisci file intero o patch chiara solo se richiesto.  
Per questa fase preferire file interi e patch minime.

Stato consolidato:

- Piper/Paola: baseline tecnica, comprensibile ma robotica/fredda/stancante, non finale.
- Piper/Riccardo: candidato debole documentale, qualità x_low.
- Kokoro/if_sara: candidato debole; test locale in sandbox esterna riuscito, ma voce percepita anziana/impostata/stanca.
- MaryTTS: ramo futuro da verificare, non scaricato/installato.
- eSpeak NG: baseline robotica, non candidato premium.
- CML-TTS/YourTTS: riferimento ricerca sospeso.
- MMS/Meta multilingual: sospeso.
- Cloud a pagamento: sospeso.
- Modelli non commerciali: esclusi.
- Voice cloning: escluso.

File recenti importanti:

- tools/nora-tts-lab/PIPER_ITALIAN_ALTERNATIVE_VOICE_CHECK.md
- tools/nora-tts-lab/LOCAL_FREE_NON_PIPER_VOICE_CANDIDATE_CHECK.md
- tools/nora-tts-lab/LOCAL_VOICE_CANDIDATE_DECISION_MATRIX.md
- tools/nora-tts-lab/VOICE_LAB_CANONICAL_STATUS_SNAPSHOT.md
- tools/nora-tts-lab/README.md

Controlli richiesti dopo ogni modifica docs-only:

- npm run nora:tts:lint
- scansione Markdown: contare i blocchi con tre backtick nei file `.md` di `tools/nora-tts-lab` e verificare che siano pari.
- commit solo dopo controlli verdi.

## Stato operativo da ricordare

Il laboratorio non sta cercando di “mettere una voce a Nora” subito.

Sta costruendo una base governata per decidere in futuro, senza sporcare runtime, produzione o repository con asset pesanti.

Decisione attuale:

- nessuna voce è approvata;
- nessuna voce è runtime-ready;
- nessuna voce è production-ready;
- Piper/Paola è solo baseline tecnica;
- la direzione cloud a pagamento resta sospesa;
- la direzione locale/gratuita resta possibile ma prudente;
- il voice cloning resta escluso.

## Prossima direzione dopo questo pack

Dopo questo prompt pack, il prossimo step naturale può essere:

`N.voice.local.lab.37 — Voice Lab Candidate Watchlist`

Obiettivo:

- creare una watchlist leggera per eventuali candidati futuri;
- non fare ricerca web pesante;
- non scaricare nulla;
- non installare nulla;
- non generare audio;
- classificare solo possibili piste future;
- mantenere esclusioni e sospensioni già decise.

## Regole collaborazione confermate

Quando si modifica un file:

- dare sempre comando per creare/aprire file;
- dare sempre file intero completo da incollare;
- niente patch spezzate Ctrl+F salvo richiesta esplicita;
- dopo il file, dare controlli mirati;
- dopo controlli verdi, dare commit e push;
- dopo push, verificare `git status` e `git log -1 --oneline`.

## Comandi standard

Prima di iniziare:

- `cd C:\Users\Pc2\Desktop\WEPAX\reservio-restored`
- `git status`
- `git pull --ff-only`
- `git log -1 --oneline`

Dopo modifiche docs-only:

- `npm run nora:tts:lint`
- scansione Markdown;
- `git status`;
- `git diff -- <file1> <file2>`.

Commit previsto per questo step:

- `git add tools/nora-tts-lab/VOICE_LAB_CONTINUATION_PROMPT_PACK.md tools/nora-tts-lab/README.md`
- `git commit -m "docs(nora): add voice lab continuation prompt pack"`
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

- prompt pack creato;
- continuità per nuove chat preparata;
- blocco Codex preparato;
- nessuna voce promossa;
- nessun asset aggiunto;
- nessun runtime toccato;
- nessuna produzione toccata.