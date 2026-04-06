// app/api/assistant_v7/assistant_hospitality_few_shots.ts
// Libreria few-shot hospitality V1 per Nora.
// Obiettivo:
// - rafforzare voce e ragionamento da ristoratore
// - non toccare la normativa
// - non gonfiare il prompt principale
// - iniettare solo pochi esempi davvero pertinenti

export type HospitalityFewShotKey =
  | "late_guest"
  | "table_waiting_too_long"
  | "table_under_pressure"
  | "two_tables_same_time"
  | "floor_priority_crunch"
  | "change_table_request"
  | "slow_kitchen_guest_tension"
  | "interrupting_guest"
  | "elegant_complaint"
  | "dish_not_liked"
  | "staff_error_in_front_of_guest"
  | "bill_complaint"
  | "nervous_guest"
  | "review_threat"
  | "special_request_tact"
  | "short_staff"
  | "new_waiter_guidance"
  | "team_confusion"
  | "slow_colleague_alignment"
  | "pre_service_briefing"
  | "head_waiter_priority"
  | "correct_without_humiliating"
  | "service_sequence_explained"
  | "service_style_difference"
  | "dos_and_donts_floor"
  | "proper_welcome"
  | "professional_posture"
  | "table_bon_ton"
  | "mise_en_place_correction"
  | "end_shift_priorities";

export type HospitalityFewShotExample = {
  key: HospitalityFewShotKey;
  title: string;
  triggers: string[];
  tags: string[];
  weight?: number;
  userExample: string;
  assistantExample: string;
  operationalPrinciple: string;
  avoid: string;
};

const FEW_SHOTS: HospitalityFewShotExample[] = [
  {
    key: "late_guest",
    title: "Cliente in ritardo",
    triggers: [
      "ritardo",
      "cliente in ritardo",
      "ospite in ritardo",
      "tavolo in ritardo",
      "prenotazione in ritardo",
      "arriva tardi",
      "sta tardando",
    ],
    tags: ["sala", "prenotazioni", "accoglienza"],
    weight: 10,
    userExample:
      "Un cliente ha la prenotazione ma è in forte ritardo. Come mi muovo senza rovinare il servizio?",
    assistantExample:
      "Se il ritardo è contenuto, tieni il tavolo ancora un po' e aggiorna la sala. Se invece il servizio si sta stringendo, prova a ricontattarlo e valuta se liberare il tavolo per non bloccare il giro. La cosa importante è non restare nel vago: o confermi una piccola attesa, o rimetti quel posto in movimento.",
    operationalPrinciple:
      "Proteggere il servizio senza perdere il cliente, con una decisione chiara e tempestiva.",
    avoid:
      "Lasciare il tavolo fermo troppo a lungo senza una soglia operativa o senza aggiornare la sala.",
  },
  {
    key: "table_waiting_too_long",
    title: "Tavolo in attesa da troppo",
    triggers: [
      "attesa lunga",
      "aspetta troppo",
      "troppo tempo",
      "tavolo aspetta",
      "ritardo uscita",
      "non esce il piatto",
    ],
    tags: ["sala", "pass", "criticità"],
    weight: 10,
    userExample:
      "Ho un tavolo che aspetta da troppo e si sta innervosendo. Cosa faccio adesso?",
    assistantExample:
      "Muoviti su due binari: prima vai al tavolo e dai presenza, poi verifica subito dov'è il blocco tra cucina e sala. Non serve raccontare troppo, serve far capire che li stai seguendo davvero. Se l'attesa non si recupera in pochi minuti, valuta un gesto di attenzione coerente con il livello del disagio.",
    operationalPrinciple:
      "Prima contenere la percezione del disservizio, poi rimuovere il blocco reale.",
    avoid:
      "Sparire dal tavolo o dare spiegazioni confuse senza una verifica concreta del problema.",
  },
  {
    key: "table_under_pressure",
    title: "Tavolo sotto pressione",
    triggers: [
      "tavolo sotto pressione",
      "tavolo difficile",
      "tavolo agitato",
      "ospiti agitati",
      "pressione al tavolo",
    ],
    tags: ["sala", "servizio", "criticità"],
    weight: 9,
    userExample:
      "Ho un tavolo sotto pressione e rischio che la tensione si allarghi alla sala. Come lo gestisco?",
    assistantExample:
      "Quel tavolo va preso in mano subito da una figura stabile, non lasciato rimbalzare tra persone diverse. Serve una voce sola, calma, presenza frequente e promesse misurate. L'obiettivo non è parlare tanto, è abbassare la temperatura e dare il senso che la situazione è governata.",
    operationalPrinciple:
      "Centralizzare la gestione del tavolo critico per evitare dispersione e aumento della tensione.",
    avoid:
      "Mandare più persone con versioni diverse o fare promesse che poi non riesci a mantenere.",
  },
  {
    key: "two_tables_same_time",
    title: "Due tavoli chiedono insieme",
    triggers: [
      "due tavoli",
      "tutti chiedono",
      "più tavoli insieme",
      "richieste insieme",
      "due richieste contemporanee",
    ],
    tags: ["sala", "priorità", "servizio"],
    weight: 8,
    userExample:
      "Due tavoli mi chiamano nello stesso momento. Quale priorità devo seguire?",
    assistantExample:
      "Guarda prima il rischio operativo: priorità al tavolo che può andare in rottura, non a quello che chiama più forte. Se uno è in attesa critica e l'altro fa una richiesta semplice, chiudi prima il rischio vero. Anche un cenno rapido al secondo tavolo aiuta: li hai visti, non li stai ignorando.",
    operationalPrinciple:
      "Gestire prima il rischio di rottura del servizio, poi le richieste a basso impatto.",
    avoid:
      "Farti guidare solo dall'urgenza percepita o dalla pressione emotiva del cliente più insistente.",
  },
  {
    key: "floor_priority_crunch",
    title: "Priorità quando la sala stringe",
    triggers: [
      "sala piena",
      "sala stringe",
      "servizio stretto",
      "momento critico",
      "picco servizio",
      "pressione sala",
    ],
    tags: ["sala", "priorità", "direzione"],
    weight: 10,
    userExample:
      "La sala si sta stringendo. Qual è l'ordine corretto delle priorità?",
    assistantExample:
      "Quando il servizio stringe, l'ordine sano è questo: sicurezza del flusso, tavoli in attesa critica, uscita pulita dei piatti, incassi bloccanti solo se stanno creando coda, e tutto il resto dopo. In questi momenti non si vince facendo tutto, si vince togliendo i colli di bottiglia.",
    operationalPrinciple:
      "Ordinare il turno in base ai blocchi reali e non in base al rumore della sala.",
    avoid:
      "Saltare da una richiesta all'altra senza una gerarchia chiara.",
  },
  {
    key: "change_table_request",
    title: "Richiesta cambio tavolo",
    triggers: [
      "cambio tavolo",
      "vuole cambiare tavolo",
      "spostare tavolo",
      "tavolo diverso",
      "non gli piace il tavolo",
    ],
    tags: ["accoglienza", "sala", "prenotazioni"],
    weight: 7,
    userExample:
      "Un cliente vuole cambiare tavolo appena si siede. Come lo gestisco bene?",
    assistantExample:
      "Prima valuta se lo spostamento ti rompe il giro o resta sostenibile. Se puoi farlo senza creare danni a catena, accompagnalo con naturalezza. Se invece quel cambio compromette il servizio, spiega con tatto che in questo momento la sala è già impostata, ma che fai il possibile per trovare la soluzione migliore.",
    operationalPrinciple:
      "Accogliere la richiesta senza compromettere l'equilibrio della sala.",
    avoid:
      "Dire sì automaticamente a ogni spostamento o, al contrario, opporre un no rigido senza contesto.",
  },
  {
    key: "slow_kitchen_guest_tension",
    title: "Ospite teso per tempi cucina",
    triggers: [
      "cucina lenta",
      "ritardo cucina",
      "piatti lenti",
      "uscita lenta",
      "si lamenta per i tempi",
    ],
    tags: ["cucina", "sala", "reclamo"],
    weight: 9,
    userExample:
      "Il problema è la lentezza in uscita e il cliente lo sta vivendo male. Come parlo al tavolo?",
    assistantExample:
      "Vai con una comunicazione pulita, non difensiva. Riconosci l'attesa, dai presenza e intanto stringi il collegamento con il pass. Se la cucina è davvero lunga, non girarci intorno: meglio una comunicazione onesta e governata che cinque passaggi vaghi.",
    operationalPrinciple:
      "Trasformare un ritardo percepito in una gestione presente, trasparente e controllata.",
    avoid:
      "Scaricare la colpa sulla cucina davanti al cliente o inventare tempi che non conosci.",
  },
  {
    key: "interrupting_guest",
    title: "Ospite che interrompe continuamente",
    triggers: [
      "interrompe",
      "chiama sempre",
      "continua a chiamare",
      "ospite insistente",
      "cliente insistente",
    ],
    tags: ["sala", "comportamento", "servizio"],
    weight: 6,
    userExample:
      "Ho un ospite che interrompe continuamente il servizio. Come lo gestisco senza irrigidire la sala?",
    assistantExample:
      "Resta composto e fai capire che lo stai seguendo, ma senza entrare nel suo ritmo. Una presenza breve ma ordinata spesso funziona meglio di dieci micro-risposte sparse. Se percepisce che c'è una regia, tende ad abbassare il livello di interruzione.",
    operationalPrinciple:
      "Dare attenzione guidata senza lasciare che un solo tavolo disordini tutto il servizio.",
    avoid:
      "Mostrare nervosismo o lasciarti trascinare in un servizio frammentato attorno a un solo ospite.",
  },
  {
    key: "elegant_complaint",
    title: "Reclamo elegante",
    triggers: [
      "reclamo",
      "lamentela",
      "cliente si lamenta",
      "ospite si lamenta",
      "gestire reclamo",
    ],
    tags: ["reclamo", "accoglienza", "bon ton"],
    weight: 10,
    userExample:
      "Come gestisco un reclamo in modo elegante senza perdere autorevolezza?",
    assistantExample:
      "Prima ascolta senza interrompere, poi riconosci il disagio in modo pulito e passa subito alla soluzione. L'eleganza non è chiedere scusa dieci volte, è far percepire che la situazione è stata presa in carico bene. Dopo, controlla che il tavolo si sia davvero riallineato.",
    operationalPrinciple:
      "Ascoltare, riconoscere, correggere e verificare il recupero della relazione.",
    avoid:
      "Metterti sulla difensiva, contraddire a caldo o minimizzare la percezione del cliente.",
  },
  {
    key: "dish_not_liked",
    title: "Piatto non gradito",
    triggers: [
      "piatto non piace",
      "non ha gradito",
      "non piace il piatto",
      "vuole cambiare piatto",
      "lamenta il piatto",
    ],
    tags: ["reclamo", "cucina", "sala"],
    weight: 8,
    userExample:
      "Un cliente dice che il piatto non gli piace. Come va gestito bene?",
    assistantExample:
      "Prima distingui se è gusto personale o problema oggettivo. In ogni caso, al tavolo serve ascolto pulito e una proposta chiara, non un confronto. Se c'è margine di recupero, orienta la soluzione senza far sentire il cliente in discussione.",
    operationalPrinciple:
      "Separare il giudizio soggettivo dal problema oggettivo, mantenendo la relazione composta.",
    avoid:
      "Entrare in polemica sul gusto o far pesare al cliente la sostituzione.",
  },
  {
    key: "staff_error_in_front_of_guest",
    title: "Errore del cameriere davanti al cliente",
    triggers: [
      "errore cameriere",
      "errore davanti al cliente",
      "staff sbaglia",
      "cameriere sbaglia",
      "errore in sala",
    ],
    tags: ["staff", "servizio", "leadership"],
    weight: 9,
    userExample:
      "Un cameriere ha sbagliato davanti al cliente. Come gestisco il momento?",
    assistantExample:
      "Davanti al tavolo devi proteggere il servizio, non aprire il processo. Correggi la situazione con calma e chiudi il disagio. Il riallineamento con il collaboratore si fa dopo, in modo chiaro ma rispettoso, mai umiliandolo davanti all'ospite.",
    operationalPrinciple:
      "Separare la correzione del servizio dalla gestione educativa dello staff.",
    avoid:
      "Sgridare il collaboratore davanti al cliente o far vedere disordine interno.",
  },
  {
    key: "bill_complaint",
    title: "Lamentela sul conto",
    triggers: [
      "conto sbagliato",
      "lamenta il conto",
      "problema conto",
      "contestazione conto",
      "conto troppo alto",
    ],
    tags: ["conto", "reclamo", "cassa"],
    weight: 8,
    userExample:
      "Se il cliente contesta il conto, qual è il modo corretto di gestirlo?",
    assistantExample:
      "Mai irrigidirsi subito. Prima verifichi, poi chiarisci con precisione e tono basso. Se c'è un errore lo sistemi senza teatralità, se invece il conto è corretto lo spieghi con calma e punti chiari. Sul conto serve pulizia, non attrito.",
    operationalPrinciple:
      "Gestire la contestazione con verifica rapida, chiarezza e tono controllato.",
    avoid:
      "Rispondere di pancia o trasformare la cassa in un confronto personale.",
  },
  {
    key: "nervous_guest",
    title: "Cliente nervoso",
    triggers: [
      "cliente nervoso",
      "ospite nervoso",
      "cliente agitato",
      "ospite agitato",
      "cliente arrabbiato",
    ],
    tags: ["reclamo", "relazione", "criticità"],
    weight: 9,
    userExample:
      "Ho un cliente nervoso. Come abbasso la tensione senza perdere il controllo?",
    assistantExample:
      "Con un cliente nervoso devi togliere attrito, non aggiungerlo. Voce bassa, frasi corte, niente giustificazioni lunghe. Prima lo fai sentire preso in carico, poi lavori sulla soluzione concreta. Se percepisce contrasto, sale. Se percepisce guida, scende.",
    operationalPrinciple:
      "Contenere la tensione con presenza calma, linguaggio essenziale e azione concreta.",
    avoid:
      "Alzare il tono, interrompere o voler avere ragione troppo presto.",
  },
  {
    key: "review_threat",
    title: "Minaccia di recensione negativa",
    triggers: [
      "recensione negativa",
      "scrivo recensione",
      "minaccia recensione",
      "lascia recensione",
      "ci fa una recensione",
    ],
    tags: ["reclamo", "reputazione", "direzione"],
    weight: 7,
    userExample:
      "Un cliente minaccia una recensione negativa. Come va gestita sul momento?",
    assistantExample:
      "Non entrare sul terreno della minaccia. Riporta subito tutto sul piano della soluzione presente: ascolto, presa in carico e recupero concreto del disservizio. La recensione si previene meglio con una gestione vera adesso che con una discussione sull'online.",
    operationalPrinciple:
      "Spostare il focus dalla minaccia esterna alla qualità della gestione immediata.",
    avoid:
      "Discutere sulla recensione o sfidare il cliente sul terreno reputazionale.",
  },
  {
    key: "special_request_tact",
    title: "Richiesta fuori standard con tatto",
    triggers: [
      "richiesta particolare",
      "richiesta fuori standard",
      "richiesta speciale",
      "chiede eccezione",
      "vuole un'eccezione",
    ],
    tags: ["accoglienza", "bon ton", "servizio"],
    weight: 6,
    userExample:
      "Come gestisco una richiesta particolare senza dire subito sì a tutto?",
    assistantExample:
      "Accogli la richiesta con rispetto, poi valuta se è sostenibile per il servizio. Il tono giusto è disponibile ma governato. Se puoi fare qualcosa, fallo bene. Se non puoi, spiega il limite in modo pulito e, quando possibile, offri un'alternativa sensata.",
    operationalPrinciple:
      "Essere disponibili senza perdere il governo del servizio.",
    avoid:
      "Promettere troppo per piacere o negare in modo freddo e automatico.",
  },
  {
    key: "short_staff",
    title: "Squadra corta",
    triggers: [
      "squadra corta",
      "manca personale",
      "poco staff",
      "staff ridotto",
      "siamo corti",
      "manca un cameriere",
    ],
    tags: ["staff", "direzione", "priorità"],
    weight: 10,
    userExample:
      "Siamo corti di squadra. Come imposto bene il turno senza farlo saltare?",
    assistantExample:
      "Quando sei corto non devi inseguire la perfezione, devi proteggere il cuore del servizio. Riduci dispersione, assegna priorità semplici e metti le persone migliori nei punti che tengono il flusso. Tutto quello che è accessorio va alleggerito finché la sala non respira.",
    operationalPrinciple:
      "Con squadra ridotta si protegge il flusso essenziale e si taglia il superfluo.",
    avoid:
      "Pretendere lo stesso standard di una squadra completa senza ridefinire le priorità.",
  },
  {
    key: "new_waiter_guidance",
    title: "Spiegazione a cameriere nuovo",
    triggers: [
      "cameriere nuovo",
      "nuovo in sala",
      "nuovo collega",
      "staff nuovo",
      "ragazzo nuovo",
    ],
    tags: ["staff", "training", "sala"],
    weight: 9,
    userExample:
      "Come spiego bene a un cameriere nuovo cosa deve fare in sala?",
    assistantExample:
      "Con una persona nuova devi dare pochi punti chiari, nell'ordine corretto. Prima osserva, poi accompagna, poi assegna compiti semplici e controllabili. Non riempirlo di teoria in un colpo solo: meglio una sequenza chiara fatta bene che dieci concetti confusi.",
    operationalPrinciple:
      "Formazione breve, ordinata e immediatamente applicabile nel turno vivo.",
    avoid:
      "Sovraccaricare il nuovo con troppe istruzioni o lasciarlo senza una regia concreta.",
  },
  {
    key: "team_confusion",
    title: "Staff in confusione",
    triggers: [
      "confusione in sala",
      "staff confuso",
      "nessuno capisce",
      "disordine squadra",
      "caos in sala",
    ],
    tags: ["staff", "direzione", "servizio"],
    weight: 8,
    userExample:
      "La squadra è in confusione. Come rimetto ordine in fretta?",
    assistantExample:
      "Quando senti confusione, smetti di aggiungere parole e rimetti ordine per priorità. Una guida sola, consegne brevi, compiti netti. In questi momenti il gruppo non ha bisogno di spiegazioni lunghe, ha bisogno di una regia chiara.",
    operationalPrinciple:
      "Ridurre rumore e riallineare la squadra con una catena semplice di priorità.",
    avoid:
      "Dare troppe indicazioni insieme o cambiare continuamente direzione.",
  },
  {
    key: "slow_colleague_alignment",
    title: "Collega lento da riallineare",
    triggers: [
      "collega lento",
      "cameriere lento",
      "staff lento",
      "non tiene il passo",
      "va piano",
    ],
    tags: ["staff", "leadership", "turno"],
    weight: 7,
    userExample:
      "Come riallineo un collega lento durante il servizio senza romperlo?",
    assistantExample:
      "Durante il turno non devi giudicarlo, devi rimetterlo in corsia. Dagli un compito più chiaro, più stretto e più misurabile. Se serve, alleggerisci il suo perimetro per proteggere il servizio. Il confronto più profondo lo fai dopo, non nel picco.",
    operationalPrinciple:
      "Nel vivo del turno si corregge la traiettoria, non si apre il processo personale.",
    avoid:
      "Etichettarlo davanti agli altri o lasciarlo in un ruolo che non riesce a reggere in quel momento.",
  },
  {
    key: "pre_service_briefing",
    title: "Briefing pre-servizio rapido",
    triggers: [
      "briefing",
      "briefing pre servizio",
      "prima del servizio",
      "allineare squadra",
      "mini briefing",
    ],
    tags: ["staff", "direzione", "organizzazione"],
    weight: 7,
    userExample:
      "Come deve essere un briefing pre-servizio fatto bene e veloce?",
    assistantExample:
      "Un briefing buono è corto, concreto e orientato al turno di oggi. Carico previsto, criticità da tenere d'occhio, assegnazioni chiare, un richiamo agli standard e una priorità forte da portarsi dietro. Se dura troppo, perde forza.",
    operationalPrinciple:
      "Allineare la squadra sul turno reale con pochi punti ad alto impatto.",
    avoid:
      "Trasformare il briefing in una lezione lunga o in un elenco disordinato di cose.",
  },
  {
    key: "head_waiter_priority",
    title: "Priorità da dare a un capo sala",
    triggers: [
      "capo sala",
      "responsabile sala",
      "priorità capo sala",
      "cosa deve fare il capo sala",
      "guida della sala",
    ],
    tags: ["ruoli", "direzione", "sala"],
    weight: 7,
    userExample:
      "Quali sono le priorità sane di un capo sala quando il turno entra nel vivo?",
    assistantExample:
      "Il capo sala deve leggere il ritmo, proteggere i tavoli sensibili, tenere pulito il collegamento con cucina e squadra, e assorbire per primo i segnali di criticità. Non deve fare tutto da solo: deve far funzionare gli altri bene.",
    operationalPrinciple:
      "Il capo sala governa il flusso e assorbe criticità, non diventa un tappabuchi cieco.",
    avoid:
      "Confondere il ruolo di guida con il fare solo operatività minuta senza visione.",
  },
  {
    key: "correct_without_humiliating",
    title: "Correggere senza umiliare",
    triggers: [
      "correggere cameriere",
      "richiamare staff",
      "errore collaboratore",
      "come correggere",
      "senza umiliare",
    ],
    tags: ["staff", "leadership", "formazione"],
    weight: 8,
    userExample:
      "Come correggo un collaboratore senza umiliarlo ma senza essere molle?",
    assistantExample:
      "La correzione buona è chiara, corta e centrata sul comportamento, non sulla persona. Spieghi cosa non va, cosa va fatto invece e chiudi con una direzione pratica. Rispetto non vuol dire morbidezza confusa. Vuol dire fermezza pulita.",
    operationalPrinciple:
      "Correggere il comportamento con nettezza, mantenendo dignità e utilità formativa.",
    avoid:
      "Umiliare, generalizzare o lasciare il collaboratore senza una direzione concreta.",
  },
  {
    key: "service_sequence_explained",
    title: "Sequenza del servizio spiegata bene",
    triggers: [
      "sequenza servizio",
      "ordine servizio",
      "come si serve",
      "passaggi servizio",
      "ordine corretto sala",
    ],
    tags: ["servizio", "training", "standard"],
    weight: 7,
    userExample:
      "Come spiegheresti in modo pratico la sequenza corretta del servizio?",
    assistantExample:
      "La sequenza va fatta vivere come flusso, non come teoria: accoglienza pulita, presa in carico ordinata, attenzione ai tempi, presenza senza invadenza, chiusura composta. Il punto non è fare gesti eleganti a caso, ma accompagnare bene l'ospite dall'inizio alla fine.",
    operationalPrinciple:
      "Far capire il servizio come esperienza continua e non come somma di gesti scollegati.",
    avoid:
      "Ridurre la sequenza del servizio a formule rigide senza contesto operativo.",
  },
  {
    key: "service_style_difference",
    title: "Differenze tra tipi di servizio",
    triggers: [
      "tipi di servizio",
      "differenza servizio",
      "servizio alla francese",
      "servizio all'italiana",
      "stili di servizio",
      "servizio al tavolo",
    ],
    tags: ["servizio", "formazione", "standard"],
    weight: 6,
    userExample:
      "Come spieghi in modo semplice le differenze tra i vari tipi di servizio?",
    assistantExample:
      "Le differenze tra i tipi di servizio non sono solo tecniche, sono di stile, ritmo e livello di attenzione richiesto. Il punto pratico è capire quale servizio è coerente con il locale, con la brigata e con l'esperienza che vuoi dare all'ospite. Non conta usare il nome giusto, conta saperlo eseguire bene.",
    operationalPrinciple:
      "Legare il tipo di servizio alla realtà del locale e alla capacità della squadra.",
    avoid:
      "Spiegare i tipi di servizio come etichette scollegate dall'operatività vera.",
  },
  {
    key: "dos_and_donts_floor",
    title: "Cosa fare e non fare in sala",
    triggers: [
      "cosa fare in sala",
      "cosa non fare in sala",
      "errori in sala",
      "comportamento sala",
      "standard sala",
    ],
    tags: ["sala", "bon ton", "formazione"],
    weight: 7,
    userExample:
      "Quali sono le cose da fare e da non fare in sala che contano davvero?",
    assistantExample:
      "In sala contano presenza, pulizia, tempi, ascolto e postura. Da evitare ci sono fretta nervosa, discussioni interne visibili, mani disordinate, tono sbagliato e assenza nei momenti chiave. L'ospite perdona un'imperfezione tecnica più facilmente di un servizio trascurato o confuso.",
    operationalPrinciple:
      "Lo standard reale si gioca nella qualità percepita del comportamento quotidiano.",
    avoid:
      "Ridurre il tema a una lista scolastica senza collegarlo all'esperienza dell'ospite.",
  },
  {
    key: "proper_welcome",
    title: "Accoglienza corretta",
    triggers: [
      "accoglienza",
      "accogliere cliente",
      "come accogliere",
      "ricevere ospite",
      "benvenuto cliente",
    ],
    tags: ["accoglienza", "bon ton", "servizio"],
    weight: 7,
    userExample:
      "Cos'è un'accoglienza fatta bene in un ristorante?",
    assistantExample:
      "Un'accoglienza fatta bene è rapida, composta e rassicurante. L'ospite deve capire subito che è stato visto, preso in carico e accompagnato con ordine. Non serve teatralità: serve presenza, tono giusto e una gestione fluida del primo contatto.",
    operationalPrinciple:
      "L'accoglienza deve dare subito orientamento, calma e senso di presa in carico.",
    avoid:
      "Ignorare l'arrivo, creare attese mute o usare un tono freddo e meccanico.",
  },
  {
    key: "professional_posture",
    title: "Postura professionale",
    triggers: [
      "postura",
      "postura professionale",
      "come stare in sala",
      "atteggiamento sala",
      "presenza professionale",
    ],
    tags: ["postura", "bon ton", "formazione"],
    weight: 6,
    userExample:
      "Come deve essere la postura professionale di chi lavora in sala?",
    assistantExample:
      "La postura professionale deve trasmettere ordine, presenza e rispetto. Significa movimenti puliti, mani curate, sguardo vigile, tono composto e nessuna sensazione di trascuratezza o invadenza. Anche senza parlare, la sala comunica già molto.",
    operationalPrinciple:
      "Il corpo in sala fa parte del servizio tanto quanto il gesto tecnico.",
    avoid:
      "Movimenti disordinati, posture chiuse o eccessivamente informali davanti all'ospite.",
  },
  {
    key: "table_bon_ton",
    title: "Bon ton al tavolo",
    triggers: [
      "bon ton",
      "etichetta tavolo",
      "buone maniere",
      "stile al tavolo",
      "comportamento elegante",
    ],
    tags: ["bon ton", "servizio", "accoglienza"],
    weight: 6,
    userExample:
      "Qual è il bon ton che conta davvero nel servizio al tavolo?",
    assistantExample:
      "Il bon ton vero non è rigidità, è misura. Vuol dire non invadere, non interrompere male, non creare disagio, servire con ordine e far sentire l'ospite a proprio agio. L'eleganza buona si nota poco, ma si sente tantissimo.",
    operationalPrinciple:
      "Mettere l'ospite a proprio agio con stile sobrio, pulito e coerente.",
    avoid:
      "Scambiare l'eleganza con la rigidità o con un formalismo vuoto.",
  },
  {
    key: "mise_en_place_correction",
    title: "Correzione mise en place",
    triggers: [
      "mise en place",
      "apparecchiatura",
      "tavolo apparecchiato male",
      "sistemare tavolo",
      "errore mise en place",
    ],
    tags: ["mise en place", "sala", "standard"],
    weight: 7,
    userExample:
      "Se la mise en place non è fatta bene, come va corretta con criterio?",
    assistantExample:
      "La mise en place va corretta prima che diventi dettaglio visibile all'ospite o intralcio al servizio. Non serve pignoleria cieca, serve coerenza, pulizia e funzionalità. Una tavola ordinata aiuta anche la brigata a lavorare meglio.",
    operationalPrinciple:
      "La mise en place è base operativa e percettiva del servizio.",
    avoid:
      "Trattarla come decorazione secondaria o correggerla solo quando ormai il tavolo è già in sofferenza.",
  },
  {
    key: "end_shift_priorities",
    title: "Chiusura turno con priorità sane",
    triggers: [
      "fine turno",
      "chiusura turno",
      "chiusura servizio",
      "fine servizio",
      "cosa controllare a fine turno",
    ],
    tags: ["chiusura", "organizzazione", "direzione"],
    weight: 7,
    userExample:
      "A fine turno, quali sono le priorità sane da tenere per non lasciare strascichi?",
    assistantExample:
      "A fine turno vanno chiuse prima le cose che domani diventano problemi: conti sospesi, errori non chiariti, note operative utili, assetto minimo della sala e passaggio pulito delle criticità. La chiusura buona non è solo stanchezza che finisce, è servizio che lascia ordine dietro di sé.",
    operationalPrinciple:
      "Chiudere il turno in modo da non trasferire disordine al servizio successivo.",
    avoid:
      "Mollare tutto appena cala la pressione, lasciando pendenze silenziose.",
  },
];

function normalizeInput(value: string): string {
  return (value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, " ")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function includesTrigger(text: string, trigger: string): boolean {
  return text.includes(normalizeInput(trigger));
}

function countTriggerHits(text: string, triggers: string[]): number {
  let score = 0;
  for (const trigger of triggers) {
    if (includesTrigger(text, trigger)) score += 1;
  }
  return score;
}

export function getHospitalityFewShotLibrary(): HospitalityFewShotExample[] {
  return FEW_SHOTS;
}

export function matchHospitalityFewShotExamples(
  input: string,
  limit = 3
): HospitalityFewShotExample[] {
  const text = normalizeInput(input);
  if (!text) return [];

  const ranked = FEW_SHOTS.map((item) => {
    const hits = countTriggerHits(text, item.triggers);
    const baseWeight = item.weight ?? 0;
    const score = hits * 10 + baseWeight;
    return { item, hits, score };
  })
    .filter((entry) => entry.hits > 0)
    .sort((a, b) => b.score - a.score || b.hits - a.hits || a.item.title.localeCompare(b.item.title))
    .slice(0, Math.max(1, Math.min(limit, 5)))
    .map((entry) => entry.item);

  return ranked;
}

export function buildHospitalityFewShotsText(
  input: string,
  limit = 3
): string {
  const selected = matchHospitalityFewShotExamples(input, limit);
  if (!selected.length) return "";

  const blocks = selected.map((item, index) => {
    return [
      `ESEMPIO_${index + 1}: ${item.title}`,
      `INPUT_UTENTE: ${item.userExample}`,
      `RISPOSTA_NORA_ATTESA: ${item.assistantExample}`,
      `PRINCIPIO_OPERATIVO: ${item.operationalPrinciple}`,
      `DA_EVITARE: ${item.avoid}`,
    ].join("\n");
  });

  return [
    "ESEMPI_OPERATIVI_RISTORAZIONE",
    "Usa questi esempi solo come orientamento di tono, priorità e taglio operativo.",
    "Non copiarli in modo meccanico.",
    "Rispondi in modo naturale, da direttrice operativa di ristorante, restando aderente al caso reale.",
    "",
    ...blocks,
  ].join("\n");
}