# WEPAX / RESERVIO

## Nora Operational Master
- File canonico interno da usare come base di continuita per i prossimi step Nora
- Scopo: tenere insieme pipeline, mappa operativa, memoria di lavoro e priorita vive senza rincorrere piu documenti sparsi
- Regola di mantenimento: dopo ogni step reale chiuso aggiornare questo file e poi allineare gli altri documenti di continuita piu leggeri

## Fonti Esterne Tenute Sotto Controllo
- `C:\Users\Pc2\Desktop\WEPAX\DOSSIER MAPPA AGGIORNATO AL 10.docx`
- `C:\Users\Pc2\Desktop\WEPAX\NORA BRAIN AI PIPELINE.docx`
- `C:\Users\Pc2\Desktop\WEPAX\PIPELINE 8.docx`
- `C:\Users\Pc2\Desktop\WEPAX\PIPELINE E MAPPA AL 12.docx`
- `C:\Users\Pc2\Desktop\WEPAX\WEPAX SYSTEM ARCHITECTURE BIBLE.docx`
- Sintesi stabile estratta da queste fonti:
- Nora non deve diventare un chatbot generico
- Nora deve convergere verso una direttrice operativa digitale del ristorante
- Deve ricordare il lavoro aperto e tenere il filo tra i moduli
- Deve restare `grounded`, `tenant-safe` e `deterministic-first`
- Dopo ogni step vanno sempre riallineati `Pipeline Unica`, `Mappa Operativa`, `Pipeline Nora Brain AI`, `Prompt Unico di continuazione`

## Contesto Stabile
- Tenant test reale: `64291b96-82e5-4c7f-a5d2-4b2a10e06eaf`
- Timezone progetto: `Europe/Rome`
- Branch principale: `main`
- Ultimo commit reale gia pushato noto prima di questo step: `fe28be8`

## Regole Vive
- Uno step alla volta
- Prima verificare cosa esiste davvero
- Patch minima
- Niente refactor distruttivi
- No cast bugiardi
- Fail-closed sempre
- Nessun cross-tenant leak
- Linguaggio da ristoratore, non da sviluppatore
- Ogni evoluzione Nora va pensata anche in chiave Assistant, Director, Docs, Memory e training staff

## Pipeline Unica
- Stato attuale: Nora sta uscendo dalla fase di sola utility e si sta spostando verso una presenza operativa piu umana, piu continua e piu leggibile
- Blocco appena chiuso prima di questo step:
- `fd59d23` Nora: strengthen hospitality few-shot voice
- `fe28be8` Nora: refine hospitality training guidance
- Step locale appena lavorato e pronto a chiusura:
- umanizzazione dei fallback quando il manuale non basta
- riduzione delle risposte fredde su dashboard e area staff
- preparazione della continuita master in file unico interno al repo

## Mappa Operativa
- Area Nora gia rinforzata:
- few-shot hospitality con voce da direttrice operativa vera
- training staff e lettura del turno piu utili
- fallback dashboard e staff meno freddi e piu orientati all'azione
- Gap adesso piu importante:
- memoria conversazionale e continuita del filo tra moduli e schermate
- Gap subito dopo:
- restyling UI Nora 2050 con tipografia piu leggibile, meno robotica e presenza visiva piu alta

## Pipeline Nora Brain AI
- Obiettivo di identita:
- passare da assistente operativo migliorato a direttrice operativa digitale del ristorante
- Capacita chiave da spingere adesso:
- ricordare il lavoro aperto
- tenere il filo tra moduli
- leggere carico reale e pressione operativa
- spiegare il rischio in modo comprensibile
- proporre manovre sensate senza inventare
- Fase corrente:
- `N.human.1` Umanizzazione fallback e primo recupero contestuale
- Fase successiva consigliata:
- `N.memory.1` Memoria di continuita corta tra messaggi e schermata aperta
- Fase dopo ancora:
- `N.ui.2050.1` Restyling Nora con font piu leggibile, tono visivo meno robotico e look moderno 2050

## Step Nora Aperto Ora
- Nome blocco: `N.memory.1`
- Obiettivo: evitare che Nora risponda come se ogni messaggio partisse da zero
- Bersagli:
- memoria locale della conversazione recente
- priorita e focus dell'ultimo scambio
- continuita tra dashboard, staff, prenotazioni e director quando il filo e gia aperto
- Criterio di riuscita:
- Nora riprende il lavoro aperto invece di ricadere in fallback generici
- Nora fa meno domande inutili quando il contesto e gia abbastanza chiaro
- Nora mantiene tono naturale e guida pratica
- Passo tecnico appena entrato:
- il widget salva l'ultimo scambio utile nel thread state
- il server puo riusarlo come continuita corta se perde il passato runtime
- il cervello Nora riceve il vero previous user message invece di leggere il messaggio corrente come se fosse gia passato

## Prompt Unico Di Continuazione
- Nora deve sembrare sempre meno un bot e sempre piu una presenza operativa affidabile
- Quando mancano fonti forti, non deve gelarsi: deve restare utile, contestuale e guidare bene il prossimo passo
- Il prossimo step tecnico da eseguire e memoria/continuita, non ancora redesign grafico
- Il redesign UI 2050 resta in coda immediata dopo la memoria, con focus su leggibilita, font e riduzione del tono robotico
