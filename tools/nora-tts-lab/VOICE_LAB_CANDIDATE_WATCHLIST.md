\# Voice Lab Candidate Watchlist



Stato: solo laboratorio  

Area: Nora Voice / Local TTS Lab  

Step: N.voice.local.lab.37  

Runtime: non approvato  

Produzione: non approvata  

Default: disabilitato  

Ultimo aggiornamento: 2026-05-25  

Ultimo commit noto prima dello step: `628d595 docs(nora): add voice lab continuation prompt pack`



\## Scopo



Questo documento chiude il blocco documentale Nora Voice Lab con una watchlist leggera dei possibili candidati futuri.



Non è una shortlist approvata.



Non è una lista di voci da scaricare.



Non è una lista di provider da provare subito.



Serve solo per tenere ordinata la futura ricerca, evitando di ripartire ogni volta da zero.



Questo documento non autorizza:



\- download di modelli;

\- installazioni;

\- generazione audio;

\- integrazione runtime;

\- uso in produzione;

\- uso su clienti reali;

\- uso in telefonia, WhatsApp, widget pubblico o assistant\_v7;

\- uso di API key;

\- uso di provider cloud;

\- attivazione di billing;

\- uso di carte o crediti;

\- voice cloning;

\- imitazione di voci reali.



\## Perimetro stabile



Il laboratorio Nora Voice resta:



\- docs-only;

\- lab-only;

\- non runtime;

\- non produzione;

\- default disabled;

\- fail-closed.



Regole invarianti:



\- nessun audio nel repository;

\- nessun modello voce nel repository;

\- nessun binario nel repository;

\- nessun segreto nel repository;

\- asset sempre fuori repo;

\- nessun collegamento ad assistant\_v7;

\- nessun collegamento al widget pubblico;

\- nessun collegamento a WhatsApp;

\- nessun collegamento alla telefonia;

\- nessun provider cloud a pagamento finché la policy resta sospesa;

\- nessuna clonazione vocale;

\- nessuna imitazione di voce reale.



\## Criteri per riaprire un candidato



Un candidato può essere riaperto solo se rispetta almeno questi criteri:



\- licenza leggibile;

\- uso commerciale non escluso;

\- nessun obbligo di voice cloning;

\- nessuna imitazione di voce reale;

\- possibilità di test fuori repo;

\- nessun asset da committare;

\- nessun segreto da committare;

\- nessun billing obbligatorio;

\- nessuna carta obbligatoria;

\- qualità potenzialmente superiore a Piper/Paola;

\- italiano comprensibile;

\- prospettiva di voce non stancante.



Un candidato resta chiuso o sospeso se:



\- licenza non commerciale;

\- licenza ambigua;

\- richiede account a pagamento;

\- richiede carta;

\- richiede billing;

\- richiede clonazione vocale;

\- imita una persona reale;

\- impone audio, modello o binario nel repository;

\- spinge verso runtime prima della governance;

\- non migliora davvero l’esperienza rispetto a Piper/Paola.



\## Watchlist sintetica



| Pista futura | Stato | Motivo | Cosa non fare |

| --- | --- | --- | --- |

| Nuove voci Piper italiane stock | Da osservare | Potrebbero apparire modelli italiani migliori di Paola/Riccardo | Non scaricare senza controllo licenza |

| Fork Piper italiani | Prudenza alta | Possono contenere modelli utili ma licenza/dataset spesso non chiari | Non usare senza model card completa |

| MaryTTS italiano | Da verificare | Ramo locale storico, utile se emergono voci italiane decenti | Non installare ora |

| eSpeak NG | Solo confronto tecnico | Utile come baseline robotica, non voce premium | Non promuovere a Nora |

| Coqui/XTTS o simili | Escluso salvo cambio licenza | Spesso legato a licenze non commerciali o voice cloning | Non usare per Nora |

| CML-TTS / YourTTS | Ricerca sospesa | Interessante ma complesso, non pronto | Non scaricare dataset/modelli |

| MMS / Meta multilingual | Sospeso | Riferimento ricerca, non voce pronta Nora | Non integrare |

| Provider cloud free tier | Sospeso | Free tier spesso porta account, carta o billing indiretto | Non aprire account |

| Provider cloud a pagamento | Sospeso | Richiede governance costi/dati/account | Non attivare billing |

| Voci open dataset italiane | Da osservare | Potrebbero servire in futuro se licenza chiara | Non addestrare ora |

| Modelli non commerciali | Escluso | Incompatibili con SaaS operativo | Non usare |

| Voice cloning | Escluso | Non coerente con identità e sicurezza Nora | Non testare |

| Voci reali imitate | Escluso | Rischio legale, etico e reputazionale | Non proporre |



\## Priorità future



\### Priorità 1: voci locali con licenza chiara



Da osservare solo se emergono:



\- voce italiana già pronta;

\- licenza compatibile;

\- nessun obbligo di account;

\- nessun billing;

\- qualità superiore a Piper/Paola;

\- modello e config gestibili fuori repo;

\- nessuna clonazione.



Stato:



\- da osservare;

\- non attivo;

\- non runtime;

\- non produzione.



\### Priorità 2: voci Piper migliori



Da osservare solo se appaiono nuove voci italiane Piper stock o model card affidabili.



Condizioni minime:



\- voce italiana;

\- qualità almeno `medium`;

\- licenza chiara;

\- dataset chiaro;

\- download facoltativo solo in step futuro;

\- asset fuori repo.



Stato:



\- da osservare;

\- non scaricare ora;

\- non testare ora.



\### Priorità 3: sandbox locale esterna



Possibile solo se viene trovato un candidato serio.



Regole:



\- sandbox fuori dal repository;

\- nessun asset nel repo;

\- nessuna modifica runtime;

\- nessuna produzione;

\- nessun collegamento a clienti;

\- nessun collegamento a telefonia o WhatsApp.



Stato:



\- possibile in futuro;

\- non attiva ora.



\### Priorità 4: cloud governato



Riapribile solo se cambia la policy.



Prima di qualunque test cloud servono:



\- checklist governance;

\- costo massimo;

\- account controllato;

\- assenza di rischio addebito imprevisto;

\- gestione dati chiara;

\- retention chiara;

\- contratto/licenza chiari;

\- nessuna esposizione di dati cliente reali.



Stato:



\- sospeso;

\- non usare ora.



\## Piste escluse stabilmente



\### Voice cloning



Escluso.



Motivo:



\- Nora deve avere identità propria;

\- non deve imitare persone reali;

\- rischio legale, etico e reputazionale non coerente con WePAX.



\### Modelli non commerciali



Esclusi.



Motivo:



\- WePAX è SaaS operativo;

\- Nora può avere uso commerciale;

\- licenze non commerciali non sono compatibili con il prodotto.



\### Provider con billing obbligatorio



Sospesi.



Motivo:



\- la policy corrente esclude carta, billing e rischio addebito.



\### Asset voce nel repository



Esclusi.



Motivo:



\- il repository deve restare leggero;

\- niente audio;

\- niente modelli;

\- niente binari;

\- niente asset voce.



\## Stato dei candidati già noti



\### Piper/Paola



Stato:



\- baseline tecnica;

\- non finale.



Motivo:



\- comprensibile ma robotica, fredda e stancante.



\### Piper/Riccardo



Stato:



\- candidato debole.



Motivo:



\- qualità `x\_low`.



\### Kokoro/if\_sara



Stato:



\- candidato debole.



Motivo:



\- comprensibile ma percepita anziana, impostata e stanca.



\### MaryTTS



Stato:



\- futuro da verificare.



Motivo:



\- ramo locale storico, qualità italiana da verificare.



\### eSpeak NG



Stato:



\- baseline robotica.



Motivo:



\- utile tecnicamente ma inadatto come voce premium.



\### CML-TTS / YourTTS



Stato:



\- ricerca sospesa.



Motivo:



\- interessante ma troppo complesso e non pronto.



\### MMS



Stato:



\- sospeso.



Motivo:



\- riferimento multilingue, non voce pronta Nora.



\### Cloud a pagamento



Stato:



\- sospeso.



Motivo:



\- billing e governance.



\### Modelli non commerciali



Stato:



\- esclusi.



Motivo:



\- incompatibili con SaaS operativo.



\## Decisione finale del blocco documentale



Con questo documento il blocco documentale Nora Voice Lab può fermarsi.



Non servono altri documenti preparatori prima della ricerca web.



La prossima fase, se decisa, deve essere una ricerca web governata e selettiva, non un nuovo accumulo di file.



\## Prossima fase consigliata



Prossima fase:



`N.voice.search.1 — Italian Voice Candidate Web Scout`



Obiettivo:



\- cercare sul web candidati voce italiani/locali o free;

\- verificare solo fonti affidabili;

\- annotare licenza;

\- annotare se richiede account/carta/billing;

\- annotare se è locale/cloud;

\- annotare se è commerciale/non commerciale;

\- annotare se richiede voice cloning;

\- selezionare solo candidati degni di ulteriori controlli.



Regole:



\- nessun download;

\- nessuna installazione;

\- nessun audio;

\- nessuna API key;

\- nessun account;

\- nessuna carta;

\- nessun billing;

\- nessun runtime;

\- nessuna produzione.



\## Regole collaborazione confermate



Quando si modifica un file:



\- dare sempre comando per creare/aprire file;

\- dare sempre file intero completo da incollare;

\- niente patch spezzate Ctrl+F salvo richiesta esplicita;

\- dopo il file, dare controlli mirati;

\- dopo controlli verdi, dare commit e push;

\- dopo push, verificare `git status` e `git log -1 --oneline`.



\## Comandi standard



Prima di iniziare:



\- `cd C:\\Users\\Pc2\\Desktop\\WEPAX\\reservio-restored`

\- `git status`

\- `git pull --ff-only`

\- `git log -1 --oneline`



Dopo modifiche docs-only:



\- `npm run nora:tts:lint`

\- scansione Markdown;

\- `git status`;

\- `git diff -- <file1> <file2>`.



Commit previsto per questo step:



\- `git add tools/nora-tts-lab/VOICE\_LAB\_CANDIDATE\_WATCHLIST.md tools/nora-tts-lab/README.md`

\- `git commit -m "docs(nora): add voice lab candidate watchlist"`

\- `git push`

\- `git status`

\- `git log -1 --oneline`



\## Regole stabili confermate



\- solo laboratorio;

\- solo documentazione;

\- default disabled;

\- fail-closed;

\- nessun runtime;

\- nessuna produzione;

\- nessun provider cloud;

\- nessun billing;

\- nessuna carta;

\- nessuna API key;

\- nessun audio nel repository;

\- nessun modello nel repository;

\- nessun binario nel repository;

\- asset sempre fuori repo;

\- nessun voice cloning;

\- nessuna imitazione di voce reale;

\- nessun collegamento ad assistant\_v7;

\- nessun collegamento al widget pubblico;

\- nessun collegamento a WhatsApp;

\- nessun collegamento alla telefonia.



\## Stato finale



\- watchlist creata;

\- blocco documentale Nora Voice Lab chiudibile;

\- nessuna voce promossa;

\- nessun asset aggiunto;

\- nessun runtime toccato;

\- nessuna produzione toccata.

