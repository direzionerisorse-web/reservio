\# Nora Voice Lab — Strategia pause e segmenti locali



Questa nota serve per studiare come migliorare pause, ritmo e respirazione della voce locale di Nora.



Non abilita la voce in produzione.

Non collega Nora a clienti, WhatsApp, telefonate, widget pubblico o assistant\_v7.

Non modifica runtime, database o Supabase.

Non genera audio da committare nel repository.



L'obiettivo è capire se la voce `it\_IT-paola-medium` migliora quando il testo viene diviso in segmenti più piccoli.



\## Diagnosi attuale



La voce `it\_IT-paola-medium` è comprensibile, ma può risultare:



\- leggermente robotica;

\- piatta nell'intonazione;

\- poco naturale nelle pause;

\- troppo continua quando legge frasi lunghe;

\- più chiara quando legge frasi brevi e testo normalizzato.



Il problema principale non è solo la voce.

È anche il modo in cui il testo viene mandato al motore TTS.



\## Regola principale



Per il laboratorio voce, una frase lunga non deve essere considerata automaticamente un singolo audio.



Prima di generare l'audio, il testo può essere pensato come una sequenza di segmenti brevi.



\## Esempio base



Testo meno adatto:



La zona ristorante è quasi piena, ti consiglio di controllare anche fronte bar perché tra le venti e le ventuno la sala è già molto carica.



Testo più adatto:



Segmento 1:

La zona ristorante è quasi piena.



Segmento 2:

Ti consiglio di controllare anche la zona fronte bar.



Segmento 3:

Tra le venti e le ventuno, la sala è già molto carica.



\## Perché segmentare



Segmentare può aiutare a:



\- evitare frasi troppo lunghe;

\- simulare pause più naturali;

\- ridurre l'effetto robotico;

\- migliorare comprensione;

\- rendere Nora più calma;

\- evitare letture affannate;

\- migliorare frasi operative e chiarimenti.



\## Segmenti consigliati



Un segmento dovrebbe essere:



\- breve;

\- chiaro;

\- autonomo;

\- senza troppe virgole;

\- senza più concetti insieme;

\- adatto a essere letto ad alta voce.



Esempio buono:



Ho controllato.



Esempio buono:



La zona ristorante è quasi piena.



Esempio buono:



Ti consiglio di proporre le ventuno.



Esempio meno buono:



Ho controllato la zona ristorante ed è quasi piena, quindi ti consiglio di proporre le ventuno perché la fascia delle venti è già molto carica.



\## Pause suggerite



In laboratorio si possono immaginare pause diverse tra segmenti.



Esempio:



\- pausa breve: tra due frasi collegate;

\- pausa media: prima di un consiglio operativo;

\- pausa lunga: prima di una domanda o conferma importante.



Esempio con pause logiche:



Segmento 1:

Ho controllato.



Pausa breve.



Segmento 2:

La zona ristorante è quasi piena.



Pausa media.



Segmento 3:

Ti consiglio di proporre le ventuno.



\## Casi in cui segmentare sempre



Segmentare sempre quando il testo contiene:



\- più di un consiglio;

\- un avviso e una soluzione;

\- una criticità e una domanda;

\- numeri importanti;

\- orari;

\- conferme operative;

\- frasi con "ma", "però", "quindi";

\- messaggi sensibili o empatici.



\## Prenotazioni



Testo unico:



La prenotazione è possibile, ma la fascia delle venti è già carica, quindi ti consiglio di proporre le ventuno.



Segmenti:



La prenotazione è possibile.



La fascia delle venti è già carica.



Ti consiglio di proporre le ventuno.



\## Tavoli



Testo unico:



Il tavolo trentotto risulta disponibile, ma prima di assegnarlo controllerei se ci sono altre prenotazioni collegate.



Segmenti:



Il tavolo trentotto risulta disponibile.



Prima di assegnarlo, controllerei se ci sono altre prenotazioni collegate.



\## Criticità sala



Testo unico:



Vedo una criticità tra le venti e le ventuno, perché la sala è già molto carica e rischiamo di concentrare troppi arrivi.



Segmenti:



Vedo una criticità tra le venti e le ventuno.



La sala è già molto carica.



Rischiamo di concentrare troppi arrivi.



\## Eventi e feste



Testo unico:



La richiesta evento è interessante, però prima di confermare serve capire se vogliono aperitivo, cena servita o buffet.



Segmenti:



La richiesta evento è interessante.



Prima di confermare, serve capire il tipo di servizio.



Aperitivo, cena servita o buffet.



\## HACCP



Testo unico:



Vedo una criticità HACCP da controllare, ma non chiuderei il servizio senza una conferma del responsabile.



Segmenti:



Vedo una criticità HACCP da controllare.



Non chiuderei il servizio senza una conferma del responsabile.



\## Empatia operativa



Testo unico:



Il cliente ha aspettato troppo, quindi conviene scusarsi subito e dare una soluzione concreta senza allungare troppo la spiegazione.



Segmenti:



Il cliente ha aspettato troppo.



Conviene scusarsi subito.



Poi dare una soluzione concreta, senza allungare troppo la spiegazione.



\## Domande e chiarimenti



Testo unico:



Su questo punto non sono sicura, mi confermi a quale giorno ti riferisci?



Segmenti:



Su questo punto non sono sicura.



Mi confermi a quale giorno ti riferisci?



\## Strategia futura solo laboratorio



In futuro, solo nel laboratorio locale, si potrà valutare una strategia più avanzata:



1\. dividere il testo in segmenti;

2\. generare un file `.wav` per ogni segmento;

3\. inserire silenzi brevi tra i segmenti;

4\. creare un file audio finale composto;

5\. salvare tutto fuori dal repository.



Questa strategia non deve entrare nel runtime senza una decisione architetturale separata.



\## Cosa non fare



Non committare audio generati.



Non committare modelli voce.



Non committare binari Piper.



Non collegare la segmentazione a clienti reali.



Non collegare la segmentazione a telefonate.



Non collegare la segmentazione al widget pubblico.



Non collegare la segmentazione ad assistant\_v7.



Non usare questa strategia per voice cloning.



Non imitare persone reali.



\## Test manuale consigliato



Con Piper locale configurato, generare prima una frase unica:



npm run nora:tts:speak -- "La zona ristorante è quasi piena, ti consiglio di controllare anche fronte bar perché tra le venti e le ventuno la sala è già molto carica."



Poi generare i segmenti separati:



npm run nora:tts:speak -- "La zona ristorante è quasi piena."



npm run nora:tts:speak -- "Ti consiglio di controllare anche la zona fronte bar."



npm run nora:tts:speak -- "Tra le venti e le ventuno, la sala è già molto carica."



Ascoltare se i segmenti separati risultano più naturali.



\## Criteri di valutazione



Durante il confronto, segnare:



\- se la frase unica sembra affannata;

\- se i segmenti separati migliorano la comprensione;

\- se le pause sembrano più naturali;

\- se il tono è meno robotico;

\- se il messaggio resta chiaro;

\- se la voce sembra più calma;

\- se serve una futura composizione audio con silenzi.



\## Decisione attuale



La segmentazione resta solo una strategia di laboratorio.



Non è ancora una funzione di Nora.



Non entra nel runtime.



Non entra in produzione.



Non viene collegata a clienti o telefonate.



Serve solo a capire se Paola può migliorare con testo più respirato.

