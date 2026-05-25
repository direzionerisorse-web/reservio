# Nora TTS Lab V1

Laboratorio locale per validare il canale voce di Nora.

Questo modulo non è collegato al runtime reale di Nora, non è pensato per il cliente finale e non definisce la voce ufficiale di Nora.

## Obiettivo

Verificare un bridge TTS astratto con provider disattivati o locali:

- `disabled`: default, Nora resta testuale.
- `mock`: genera un WAV silenzioso valido per test e CI.
- `piper_local`: usa Piper locale se binario, modello e config sono presenti.
- `future_custom` / `future_external`: segnaposto non attivi.

## Regole

- Default sempre `disabled`.
- Nessun fallback mascherato.
- Nessuna API esterna.
- Nessuna clonazione di voci reali.
- Piper locale è solo laboratorio tecnico.
- Se Piper non è configurato, il provider fallisce in modo chiaro.
- Il file WAV non viene eliminato dopo la sintesi in questa V1.

## Variabili ambiente

```txt
NORA_TTS_PROVIDER=disabled | mock | piper_local
NORA_TTS_OUTPUT_DIR=opzionale
NORA_TTS_PIPER_BINARY=percorso binario piper
NORA_TTS_PIPER_MODEL=percorso modello .onnx
NORA_TTS_PIPER_CONFIG=percorso config .json
```

## Script npm

Il laboratorio può essere controllato anche dagli script del progetto.

Lint mirato:

```bash
npm run nora:tts:lint
```

---

## Guide operative locali

Il laboratorio voce di Nora è pensato solo per test locali controllati.

Non abilita la voce in produzione e non collega Nora a clienti, WhatsApp, telefonate, widget pubblico o assistant_v7.

Guide disponibili:

- `SETUP_GUIDE.md` — configurazione generale del laboratorio voce locale.
- `PIPER_LOCAL_SETUP.md` — perimetro sicuro per usare Piper locale e gestire gli asset voce fuori dal repository.
- `PIPER_LOCAL_SMOKE_TEST.md` — controlli pratici per verificare Piper locale senza toccare runtime o produzione.
- `VOICE_QUALITY_NOTES.md` — frasi e criteri per valutare pronuncia italiana, tono operativo e qualità della voce locale.
- `ITALIAN_SAMPLE_PHRASES.md` — frasi operative italiane pronte per testare pronuncia, numeri, orari, tono e casi reali da ristorante.
- `SPOKEN_TEXT_NORMALIZATION.md` — regole per trasformare testo da chat/schermata in testo più naturale da leggere a voce.
- `PAOLA_AB_SAMPLE_TESTS.md` — coppie A/B per confrontare testo grezzo e testo parlato con la voce `it_IT-paola-medium`.
- `LOCAL_PAUSE_SEGMENT_STRATEGY.md` — note per studiare pause, ritmo e segmentazione audio nel laboratorio locale.
- `FEMALE_VOICE_ALTERNATIVES.md` — note su Paola, alternative femminili, criteri di licenza e valutazione futura di Kokoro come candidato locale.
- `KOKORO_LOCAL_SANDBOX.md` — perimetro sicuro per valutare Kokoro in una sandbox Python esterna al repository.
- `KOKORO_VS_PAOLA_LISTENING_NOTES.md` — first lab-only listening notes comparing Kokoro / if_sara and Piper / Paola.
- `SPOKEN_SEGMENT_COMPOSITION.md` — lab-only notes for splitting Nora answers into short spoken segments with controlled pauses.
- `SPOKEN_AB_SEGMENT_TESTS.md` — lab-only A/B phrase pack comparing raw, spoken-optimized, and pause-segmented Nora text.
- `LOCAL_AUDIO_TEST_MATRIX.md` — lab-only matrix for tracking local audio tests by provider, voice, phrase version, output file, notes, and score.
- `EXTERNAL_AB_GENERATION_CHECKLIST.md` — checklist solo laboratorio per generare campioni audio A/B fuori dal repository senza committare output o asset.
- `LOCAL_AB_LISTENING_RESULTS.md` — risultati reali del primo mini batch A/B Paola/Kokoro e template per futuri ascolti, senza audio o asset nel repository.
- [Note ricerca terza voce candidata](./THIRD_VOICE_CANDIDATE_SEARCH_NOTES.md) — note solo laboratorio per cercare una terza voce/provider candidata dopo i test Piper/Paola e Kokoro/if_sara.
- [Registro candidati voce Nora](./VOICE_CANDIDATE_REGISTER.md) — registro solo laboratorio per tracciare provider, voce, licenza, confini dati, stato e prossima azione dei candidati voce.
- [Shortlist terza voce candidata Nora](./THIRD_CANDIDATE_SHORTLIST.md) — shortlist solo laboratorio dei provider/voce da valutare dopo Piper/Paola e Kokoro/if_sara, senza runtime o asset nel repository.
- [Checklist governance provider cloud Nora Voice](./CLOUD_PROVIDER_GOVERNANCE_CHECKLIST.md) — checklist solo laboratorio per verificare account, costi, licenza, privacy, retention, confini dati e cartella output esterna prima di qualsiasi test audio con provider cloud.
- [Policy candidati voce cloud a pagamento Nora Voice](./PAID_CLOUD_CANDIDATES_POLICY.md) — policy solo laboratorio per sospendere provider cloud che richiedono billing, carta, piano a consumo, credito cloud o rischio di addebito.
- [Direzione candidati voce gratuiti e locali Nora Voice](./FREE_LOCAL_VOICE_CANDIDATE_DIRECTION.md) — note solo laboratorio per orientare la ricerca futura verso voci locali o gratuite, senza billing, senza carta, senza voice cloning e senza asset nel repository.
- [Note ricerca candidati voce locali e gratuiti Nora Voice](./LOCAL_FREE_VOICE_CANDIDATE_RESEARCH_NOTES.md) — note solo laboratorio sui rami locali/gratuiti da valutare dopo la sospensione cloud, inclusi Piper alternative, MaryTTS, eSpeak NG e MMS come riferimento non commerciale sospeso.
- [Snapshot continuità Nora Voice Lab](./VOICE_LAB_CONTINUATION_SNAPSHOT.md) — riepilogo solo laboratorio dello stato corrente, degli ultimi commit, delle decisioni chiuse, dei candidati sospesi e del prossimo step consigliato.
- [Controllo documentale voci italiane alternative Piper](./PIPER_ITALIAN_ALTERNATIVE_VOICE_CHECK.md) — verifica solo laboratorio sulle voci italiane Piper alternative a Paola, senza download, installazioni, audio, runtime o produzione.
- [Controllo documentale candidati voce locali gratuiti non Piper](./LOCAL_FREE_NON_PIPER_VOICE_CANDIDATE_CHECK.md) — verifica solo laboratorio su MaryTTS, eSpeak NG, CML-TTS/YourTTS, MMS e modelli locali non commerciali, senza download, installazioni, audio, runtime o produzione.
- [Matrice decisionale candidati voce locali Nora](./LOCAL_VOICE_CANDIDATE_DECISION_MATRIX.md) — matrice solo laboratorio con stato di Piper/Paola, Piper/Riccardo, Kokoro, MaryTTS, eSpeak NG, CML-TTS/YourTTS, MMS, cloud sospeso, modelli non commerciali e voice cloning.
- [Snapshot canonico stato Nora Voice Lab](./VOICE_LAB_CANONICAL_STATUS_SNAPSHOT.md) — snapshot solo laboratorio dopo gli step 32, 33 e 34, con stato candidati, commit noti, regole stabili e prossima direzione.
- [Prompt pack continuità Nora Voice Lab](./VOICE_LAB_CONTINUATION_PROMPT_PACK.md) — prompt canonico per nuove chat e blocco sintetico per Codex, con stato candidati, ultimo commit noto, regole stabili e perimetro docs-only.
- [Watchlist candidati voce Nora Voice Lab](./VOICE_LAB_CANDIDATE_WATCHLIST.md) — watchlist leggera dei candidati futuri da osservare, con criteri di riapertura, esclusioni e prossima fase di ricerca web governata.
- [Nota candidata Aurora Piper](./AURORA_PIPER_CANDIDATE_NOTE.md) — registrazione solo laboratorio della voce Aurora da `kirys79/piper_italiano`, candidata prioritaria da verificare fuori repo prima di qualunque test pratico.
- [Piano asset locali Aurora](./AURORA_LOCAL_ASSET_SETUP_PLAN.md) — piano solo laboratorio per eventuali asset Aurora fuori repository, senza download o runtime autorizzati dal documento.
- [Primo ascolto Aurora](./AURORA_FIRST_LISTENING_RESULT.md) — esito del primo ascolto locale esterno: comprensibile ma troppo rilassata, non adatta a Nora operativa, non runtime e non produzione.

Regole stabili:

- provider disattivato di default;
- nessun asset audio o modello voce nel repository;
- nessun segreto committato;
- nessun collegamento al runtime;
- nessun collegamento ad assistant_v7;
- nessun collegamento al widget pubblico;
- nessun collegamento a WhatsApp o telefonate;
- fail-closed sempre.
