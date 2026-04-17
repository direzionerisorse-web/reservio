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
- `C:\Users\Pc2\Desktop\WEPAX\vecchie pipeline\ultime pipeline\PIPELINE UNICA DEFINITIVA V6 MASTER.docx`
- `C:\Users\Pc2\Desktop\WEPAX\WEPAX SYSTEM ARCHITECTURE BIBLE.docx`
- Sintesi stabile estratta da queste fonti:
- Nora non deve diventare un chatbot generico
- Nora deve convergere verso una direttrice operativa digitale del ristorante
- Deve ricordare il lavoro aperto e tenere il filo tra i moduli
- Deve restare `grounded`, `tenant-safe` e `deterministic-first`
- La continuita deve pesare anche nella lane finale, non solo nel ricordo passivo
- Dopo ogni step vanno sempre riallineati `Pipeline Unica`, `Mappa Operativa`, `Pipeline Nora Brain AI`, `Prompt Unico di continuazione`

## Contesto Stabile
- Tenant test reale: `64291b96-82e5-4c7f-a5d2-4b2a10e06eaf`
- Timezone progetto: `Europe/Rome`
- Branch principale: `main`
- Ultimo commit reale pushato noto: `8717a65`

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
- `661234a` Nora: humanize fallback guidance and add continuity master
- `9ba0eed` Nora: add short continuity memory across turns
- `37fd950` Nora: restyle assistant widget 2050
- Step locale appena chiuso:
- restyling completo Nora UI 2050
- bolla Nora stile chat reale, non piu box tecnico
- header, body e composer piu hospitality-premium
- tipografia Nora piu leggibile e meno robotica
- Prossimo step operativo:
- memoria Nora piu ampia e piu umana oltre il filo corto gia attivo

## Mappa Operativa
- Area Nora gia rinforzata:
- few-shot hospitality con voce da direttrice operativa vera
- training staff e lettura del turno piu utili
- fallback dashboard e staff meno freddi e piu orientati all'azione
- continuita corta tra ultimo messaggio utente, risposta Nora e modulo aperto
- UI Nora 2050 piu leggibile, piu calda e piu conversazionale
- Gap adesso piu importante:
- memoria conversazionale piu ampia e priorita persistenti oltre il filo breve
- Gap subito dopo:
- tuning fine del nuovo look 2050 Nora dopo prova reale su widget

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
- `N.memory.2` Memoria operativa piu larga con priorita, intent e filo aperto tra moduli
- Fase successiva consigliata:
- Nora deve ricordare meglio:
- priorita appena aperta
- intento operativo in corso
- schermata o modulo gia coinvolto
- ultimo micro-obiettivo dichiarato dall'utente
- Fase dopo ancora:
- `N.ui.2050.2` Ritocchi visuali reali dopo prova sul widget e su casi vivi

## Step Nora Aperto Ora
- Nome blocco: `N.memory.2`
- Obiettivo: fare in modo che Nora non perda il filo operativo dopo uno o due scambi e non riparta ogni volta da zero
- Bersagli:
- priorita operativa corrente
- intento dell'utente
- continuita tra modulo aperto e richiesta successiva
- recupero corto ma utile di ultimo obiettivo e ultimo consiglio dato
- Criterio di riuscita:
- Nora evita di fare domande gia risolte un messaggio prima
- Nora riprende meglio il lavoro aperto
- Nora sembra piu presente e meno stateless
- Passo tecnico appena entrato:
- verificare dove vive oggi il thread state breve
- estendere senza allargare il runtime in modo distruttivo
- tenere separati memoria breve, few-shot, sapere operativo e fallback
- Implementazione locale in corso su questo step:
- il widget salva ora anche intento corrente, priorita aperta, micro-obiettivo e ultima direzione Nora
- il server legge questi segnali solo se freschi e li usa come continuita breve fail-closed
- il brain riceve un blocco corto di continuita operativa client senza trasformarlo in memoria pesante
- la continuita client puo anche spostare Nora fuori da docs/generico quando il filo operativo vivo basta gia

## Prompt Unico Di Continuazione
- Nora deve sembrare sempre meno un bot e sempre piu una presenza operativa affidabile
- Quando mancano fonti forti, non deve gelarsi: deve restare utile, contestuale e guidare bene il prossimo passo
- La UI di Nora deve tenere il verde ristoratore e dare a Nora una grammatica visiva da chat umana elegante
- Il prossimo step tecnico da eseguire e memoria/continuita piu ampia, non un altro refactor UI grosso
- In `N.memory.2` la memoria breve deve restare corta, fail-closed e separata da sapere stabile, docs, few-shot e normativa
- Dopo il push si passa a ritocchi mirati del look 2050 solo se emergono da uso reale
