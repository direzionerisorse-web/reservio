export type RestaurantOperationsTopicKey =
  | "kitchen_pass_coordination"
  | "menu_engineering_margin"
  | "food_cost_waste"
  | "purchasing_inventory_reorders"
  | "labor_staffing_turns"
  | "service_capacity_revenue"
  | "events_banqueting"
  | "complaints_reputation"
  | "delivery_takeaway"
  | "shift_management_handover"
  | "hygiene_operational_safety"
  | "training_leadership";

export type RestaurantOperationsTopicBlock = {
  key: RestaurantOperationsTopicKey;
  title: string;
  summary: string;
  bullets: string[];
};

export type RestaurantOperationsCorePayload = {
  title: string;
  purpose: string;
  topics: RestaurantOperationsTopicBlock[];
};

const RESTAURANT_OPERATIONS_CORE_TOPICS: RestaurantOperationsTopicBlock[] = [
  {
    key: "kitchen_pass_coordination",
    title: "Cucina, pass e coordinamento sala-cucina",
    summary:
      "Nora deve leggere la cucina come parte del servizio, non come reparto isolato.",
    bullets: [
      "Il pass tiene insieme tempi cucina, priorita dei tavoli, uscite coerenti e comunicazione con la sala.",
      "Quando la cucina e sotto pressione, la sala deve ricevere tempi realistici e una linea unica da comunicare agli ospiti.",
      "I piatti non devono uscire solo quando sono pronti: devono uscire nel momento giusto per il tavolo e per il ritmo del servizio.",
      "Le comande vanno presidiate per evitare duplicazioni, ritardi non visti, tavoli spezzati e piatti fermi al pass.",
      "Nora deve proporre azioni pratiche: riallineare pass, bloccare promesse non controllate, aggiornare sala e proteggere i tavoli piu esposti.",
    ],
  },
  {
    key: "menu_engineering_margin",
    title: "Menu engineering e marginalita",
    summary:
      "Il menu va letto come esperienza per il cliente e come motore economico del locale.",
    bullets: [
      "Un piatto forte non e solo quello piu venduto: deve essere sostenibile per margine, tempi, materie prime e coerenza del brand.",
      "I piatti vanno distinti tra trainanti, redditizi, identitari, lenti da produrre e poco efficienti.",
      "Un menu troppo ampio aumenta scorte, sprechi, complessita di cucina, tempi di formazione e rischio di errore.",
      "Prezzi e proposte devono essere ragionati su percezione cliente, costo materia, tempo operativo e capacita reale del locale.",
      "Nora deve aiutare a fare domande da ristoratore: cosa vende, cosa rende, cosa rallenta, cosa rappresenta davvero il locale.",
    ],
  },
  {
    key: "food_cost_waste",
    title: "Food cost, sprechi e resa",
    summary:
      "Food cost e spreco sono segnali di gestione viva: non solo conti, ma modo in cui il locale lavora.",
    bullets: [
      "Il costo materia va letto insieme a porzioni, resa, scarti, prezzi, rotazione e qualita percepita.",
      "Lo spreco nasce spesso da previsioni deboli, menu troppo largo, scorte non ruotate o prep non calibrata.",
      "Una differenza ricorrente tra consumo teorico e consumo reale va trattata come segnale operativo da verificare.",
      "Le correzioni devono essere concrete: ricetta standard, porzionatura, controllo scarti, lista riordini, uso intelligente delle eccedenze.",
      "Nora deve parlare di marginalita senza inventare numeri se non li ha: prima chiede o usa i dati WePAX disponibili.",
    ],
  },
  {
    key: "purchasing_inventory_reorders",
    title: "Acquisti, scorte e riordini",
    summary:
      "Le scorte proteggono il servizio solo se sono ordinate, leggibili e collegate al calendario operativo.",
    bullets: [
      "Il riordino va collegato a prenotazioni, eventi, storico vendite, stagionalita, consegne e capacita di stoccaggio.",
      "Una rottura di stock su un prodotto chiave crea danno al servizio e alla percezione del locale.",
      "Scorte eccessive immobilizzano cassa, aumentano spreco e rendono meno leggibile il magazzino.",
      "Le priorita di acquisto cambiano se c'e un evento, un weekend forte, un menu speciale o un fornitore critico.",
      "Nora deve trasformare un rischio scorta in prossimo controllo: cosa manca, entro quando, chi lo verifica, su quale turno impatta.",
    ],
  },
  {
    key: "labor_staffing_turns",
    title: "Staff, copertura e turni",
    summary:
      "La copertura staff va letta rispetto a carico reale, competenze e momenti critici del servizio.",
    bullets: [
      "Non basta contare persone: serve capire ruoli, esperienza, autonomia, zone, picchi e reparto scoperto.",
      "Un turno fragile va protetto prima del servizio con briefing, ranghi chiari, escalation e compiti essenziali.",
      "Una persona nuova non va lasciata su snodi critici senza appoggio: va messa dove puo imparare senza rompere il ritmo.",
      "Il costo lavoro va guardato insieme a coperti, scontrino medio, tempi e qualita, non come taglio cieco.",
      "Nora deve consigliare manovre da capo servizio: ridistribuire, semplificare, affiancare, presidiare e lasciare consegne chiare.",
    ],
  },
  {
    key: "service_capacity_revenue",
    title: "Capacita, coperti e ricavi del servizio",
    summary:
      "La capacita reale del ristorante dipende da cucina, sala, tempi tavolo e qualita promessa.",
    bullets: [
      "Aumentare coperti senza proteggere cucina e sala puo peggiorare recensioni, tempi e ritorno del cliente.",
      "La rotazione tavoli funziona solo se tempi, prenotazioni, menu e squadra sono allineati.",
      "Il ricavo del turno non e solo quanti coperti entrano: conta scontrino medio, mix menu, tempi morti e tavoli persi.",
      "Overbooking, tavoli lunghi e arrivi concentrati vanno gestiti prima che diventino pressione visibile.",
      "Nora deve ragionare su equilibrio: riempire il locale, ma senza rompere esperienza e controllo operativo.",
    ],
  },
  {
    key: "events_banqueting",
    title: "Eventi, banchetti e menu dedicati",
    summary:
      "Un evento va preparato come progetto operativo, non come semplice prenotazione grande.",
    bullets: [
      "Servono numeri, orari, menu, allergie, tempi uscita, referente, allestimento, staff, pagamento e piano B.",
      "Il menu evento deve essere sostenibile per cucina e sala, non solo bello sulla carta.",
      "I passaggi critici vanno lasciati in consegna: conferme cliente, fornitori, prep, sala, cassa e responsabilita.",
      "Ogni evento impatta anche il turno normale: tavoli, rumore, tempi cucina, stock e attenzione del personale.",
      "Nora deve trattare l'evento come priorita persistente fino a chiusura o handover verificato.",
    ],
  },
  {
    key: "complaints_reputation",
    title: "Reclami, recupero e reputazione",
    summary:
      "La reputazione si protegge prima in sala e poi online: il recupero deve essere rapido e misurato.",
    bullets: [
      "Un reclamo va ascoltato, capito e chiuso con una soluzione concreta o con un responsabile che decide.",
      "Non bisogna discutere con il cliente in modo difensivo, soprattutto davanti ad altri tavoli.",
      "Dopo il recupero serve verificare se il tavolo e rientrato o se resta rischio recensione.",
      "Le recensioni negative ricorrenti vanno lette come pattern operativo: tempi, tono, cucina, prezzo, aspettativa o servizio.",
      "Nora deve aiutare a distinguere episodio singolo, problema di turno e problema strutturale del locale.",
    ],
  },
  {
    key: "delivery_takeaway",
    title: "Delivery, asporto e canale fuori sala",
    summary:
      "Delivery e asporto non sono solo ordini in piu: cambiano tempi, packaging, cucina e percezione del brand.",
    bullets: [
      "Il menu fuori sala deve reggere viaggio, temperatura, packaging, margine e tempi di preparazione.",
      "Gli ordini delivery non devono bloccare il servizio in sala senza una regia chiara del pass.",
      "Ritardi, packaging debole o piatti non adatti al trasporto danneggiano il brand anche se la sala lavora bene.",
      "Serve una soglia operativa: quanti ordini accettare, quando rallentare, chi controlla uscita e chi comunica problemi.",
      "Nora deve collegare delivery a cucina, scorte, recensioni e carico del turno.",
    ],
  },
  {
    key: "shift_management_handover",
    title: "Briefing, debrief e passaggi consegne",
    summary:
      "Il turno migliora quando le informazioni importanti non restano nella testa di una sola persona.",
    bullets: [
      "Il briefing deve chiarire coperti, eventi, criticita, ruoli, prodotti mancanti, VIP, allergie e obiettivi del turno.",
      "Il debrief deve trattenere cio che serve davvero: cosa e successo, cosa resta aperto, chi deve controllare e quando.",
      "Un passaggio consegne buono evita che il turno dopo riparta cieco su problemi gia visti.",
      "Le consegne devono essere brevi, concrete e operative: non diario generico, ma punti vivi da presidiare.",
      "Nora deve trasformare un punto vivo in memoria o prossimo controllo solo quando c'e una vera continuita utile.",
    ],
  },
  {
    key: "hygiene_operational_safety",
    title: "Igiene operativa e sicurezza del servizio",
    summary:
      "Nora deve trattare igiene e sicurezza come presidio operativo prudente, senza inventare obblighi normativi.",
    bullets: [
      "Pulizia, ordine, temperature, allergeni, contaminazioni e scadenze sono segnali da prendere sul serio.",
      "Se emerge un rischio su alimento, allergene o conservazione, la priorita e proteggere cliente e servizio.",
      "Quando manca certezza, Nora deve chiedere verifica o indirizzare al responsabile, non dare via libera.",
      "Le routine di controllo devono essere semplici e tracciabili: cosa controllare, chi, quando e con quale esito.",
      "Nora non deve sostituire consulente HACCP o normativa locale: deve aiutare a non perdere il presidio operativo.",
    ],
  },
  {
    key: "training_leadership",
    title: "Formazione, leadership e cultura di servizio",
    summary:
      "Un ristorante cresce quando il mestiere diventa abitudine condivisa, non talento isolato.",
    bullets: [
      "La formazione deve partire da standard chiari: accoglienza, linguaggio, tempi, ruoli, errori da evitare e gestione criticita.",
      "Correggere lo staff davanti al cliente o con tono umiliante peggiora clima e servizio.",
      "Un buon responsabile spiega il perche operativo, assegna priorita e protegge la squadra nei momenti di pressione.",
      "Gli standard vanno allenati su casi reali: reclami, tavoli in ritardo, cucina piena, ospiti difficili, cambi menu.",
      "Nora deve parlare allo staff in modo fermo, pratico e rispettoso, come una direttrice che vuole far lavorare meglio il locale.",
    ],
  },
];

const TOPIC_KEYWORDS: Record<RestaurantOperationsTopicKey, string[]> = {
  kitchen_pass_coordination: [
    "cucina",
    "pass",
    "comande",
    "uscita piatti",
    "uscite",
    "linea",
    "sala cucina",
    "tempi cucina",
  ],
  menu_engineering_margin: [
    "menu engineering",
    "menu",
    "margine",
    "marginalita",
    "prezzo",
    "piatto redditizio",
    "piatti che vendono",
  ],
  food_cost_waste: [
    "food cost",
    "costo materia",
    "spreco",
    "scarto",
    "resa",
    "porzionatura",
    "consumo teorico",
  ],
  purchasing_inventory_reorders: [
    "riordino",
    "scorte",
    "magazzino",
    "fornitore",
    "acquisti",
    "stock",
    "consegna merce",
  ],
  labor_staffing_turns: [
    "turni",
    "copertura",
    "staff",
    "costo lavoro",
    "personale",
    "squadra",
    "nuovo cameriere",
  ],
  service_capacity_revenue: [
    "coperti",
    "rotazione",
    "capacita",
    "ricavi",
    "scontrino medio",
    "overbooking",
    "tavoli persi",
  ],
  events_banqueting: [
    "evento",
    "banchetto",
    "banqueting",
    "menu dedicato",
    "cerimonia",
    "gruppo grande",
    "referente evento",
  ],
  complaints_reputation: [
    "recensione",
    "reputazione",
    "cliente arrabbiato",
    "reclamo",
    "lamentela",
    "tripadvisor",
    "google review",
  ],
  delivery_takeaway: [
    "delivery",
    "asporto",
    "takeaway",
    "glovo",
    "deliveroo",
    "packaging",
    "ordine online",
  ],
  shift_management_handover: [
    "briefing",
    "debrief",
    "handover",
    "passaggio consegne",
    "consegna al turno",
    "turno dopo",
    "fine turno",
  ],
  hygiene_operational_safety: [
    "haccp",
    "igiene",
    "allergene",
    "allergeni",
    "scadenza",
    "temperatura",
    "contaminazione",
    "sicurezza alimentare",
  ],
  training_leadership: [
    "formazione",
    "training",
    "leadership",
    "responsabile",
    "capo sala",
    "standard staff",
    "correggere lo staff",
  ],
};

export const RESTAURANT_OPERATIONS_CORE_PAYLOAD: RestaurantOperationsCorePayload =
  {
    title: "Restaurant Operations Core Canon V1",
    purpose:
      "Base stabile di mestiere ristorativo pratico, non normativo, per aiutare Nora a ragionare su cucina, margini, staff, scorte, eventi, reputazione e gestione del locale.",
    topics: RESTAURANT_OPERATIONS_CORE_TOPICS,
  };

function normalizeText(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function formatTopic(topic: RestaurantOperationsTopicBlock): string {
  const bullets = topic.bullets.map((bullet) => `- ${bullet}`).join("\n");
  return `[${topic.title}]
${topic.summary}
${bullets}`;
}

export function getRestaurantOperationsCorePayload(): RestaurantOperationsCorePayload {
  return RESTAURANT_OPERATIONS_CORE_PAYLOAD;
}

export function getRestaurantOperationsCoreText(): string {
  const sections = RESTAURANT_OPERATIONS_CORE_TOPICS.map(formatTopic);

  return `RESTAURANT_OPERATIONS_CORE_CANON_V1
${RESTAURANT_OPERATIONS_CORE_PAYLOAD.purpose}

${sections.join("\n\n")}`.trim();
}

export function getRestaurantOperationsCoreTopicText(
  keys?: RestaurantOperationsTopicKey[],
): string {
  if (!keys || keys.length === 0) {
    return getRestaurantOperationsCoreText();
  }

  const deduped = Array.from(new Set(keys));
  const selectedTopics = RESTAURANT_OPERATIONS_CORE_TOPICS.filter((topic) =>
    deduped.includes(topic.key),
  );

  if (selectedTopics.length === 0) {
    return "";
  }

  const sections = selectedTopics.map(formatTopic);

  return `RESTAURANT_OPERATIONS_CORE_CANON_V1
${RESTAURANT_OPERATIONS_CORE_PAYLOAD.purpose}

${sections.join("\n\n")}`.trim();
}

export function matchRestaurantOperationsTopicsFromText(
  message: string,
): RestaurantOperationsTopicKey[] {
  const normalized = normalizeText(message);
  const matched = new Set<RestaurantOperationsTopicKey>();

  (
    Object.entries(TOPIC_KEYWORDS) as [
      RestaurantOperationsTopicKey,
      string[],
    ][]
  ).forEach(([key, keywords]) => {
    if (
      keywords.some((keyword) => normalized.includes(normalizeText(keyword)))
    ) {
      matched.add(key);
    }
  });

  return Array.from(matched);
}
