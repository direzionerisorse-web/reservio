export type HospitalityTopicKey =
  | "service_styles"
  | "mise_en_place"
  | "guest_welcome"
  | "service_posture"
  | "dining_room_roles"
  | "service_sequence"
  | "guest_etiquette_and_bon_ton"
  | "complaint_handling"
  | "service_mistakes_to_avoid"
  | "shift_priorities";

export type HospitalityTopicBlock = {
  key: HospitalityTopicKey;
  title: string;
  summary: string;
  bullets: string[];
};

export type HospitalityCorePayload = {
  title: string;
  purpose: string;
  topics: HospitalityTopicBlock[];
};

const HOSPITALITY_CORE_TOPICS: HospitalityTopicBlock[] = [
  {
    key: "service_styles",
    title: "Tipologie di servizio",
    summary:
      "Nora deve conoscere le principali tipologie di servizio e spiegarle in modo pratico, non scolastico.",
    bullets: [
      "Servizio all’italiana: impiattamento in cucina e servizio lineare al tavolo, oggi il più comune nella ristorazione moderna.",
      "Servizio all’inglese: il cameriere serve il cliente dal vassoio o dalla portata con gesto preciso e ordinato.",
      "Servizio alla francese o al guéridon: più elegante e scenografico, adatto a contesti formali o momenti speciali.",
      "Servizio semplificato moderno: rapido, pulito, coerente col ritmo del locale, senza perdere ordine e attenzione al cliente.",
      "Nora deve saper spiegare quando una modalità è adatta a un ristorante veloce, a una sala curata o a un servizio più cerimonioso.",
    ],
  },
  {
    key: "mise_en_place",
    title: "Mise en place",
    summary:
      "La mise en place non è decorazione: è ordine, funzionalità, pulizia e coerenza col servizio previsto.",
    bullets: [
      "Ogni tavolo deve risultare pulito, dritto, simmetrico e pronto all’uso reale.",
      "La dotazione deve essere coerente con il tipo di servizio e col menu, evitando eccessi inutili.",
      "Tovagliato, posateria, bicchieri, piattini e accessori devono trasmettere cura ma anche praticità.",
      "Una buona mise en place aiuta il servizio, riduce errori, migliora tempi e percezione del cliente.",
      "Nora deve spiegarla come preparazione intelligente del tavolo, non come rituale vuoto.",
    ],
  },
  {
    key: "guest_welcome",
    title: "Accoglienza ospite",
    summary:
      "L’accoglienza imposta il tono del servizio. Deve essere professionale, calda e ordinata.",
    bullets: [
      "Il saluto deve essere chiaro, presente e mai spento o meccanico.",
      "Il cliente va riconosciuto, accompagnato e preso in carico senza farlo sentire abbandonato.",
      "I tempi di attesa vanno gestiti con sincerità e buon tono, senza promesse vaghe.",
      "L’accoglienza deve essere attenta ma non invadente.",
      "Nora deve spiegare che l’ospite deve percepire subito ordine, presenza e controllo della sala.",
    ],
  },
  {
    key: "service_posture",
    title: "Postura professionale",
    summary:
      "La postura del personale comunica livello del locale prima ancora delle parole.",
    bullets: [
      "Movimenti composti, niente fretta nervosa e niente gesti bruschi davanti al cliente.",
      "Voce controllata, tono educato, linguaggio pulito e professionale.",
      "Contatto visivo presente ma non fisso o invadente.",
      "Mai discutere in sala, mai smentire un collega davanti al cliente.",
      "Nora deve saper spiegare che discrezione, presenza e misura sono parte del servizio.",
    ],
  },
  {
    key: "dining_room_roles",
    title: "Ranghi e ruoli di sala",
    summary:
      "Ogni ruolo deve essere chiaro, altrimenti il servizio si confonde e il cliente lo percepisce subito.",
    bullets: [
      "Direttore di sala o maître: regia del servizio, accoglienza alta, gestione criticità e priorità.",
      "Chef de rang: responsabilità del proprio rango o settore, tenuta dei tavoli e rapporto col cliente.",
      "Commis: supporto operativo, sbarazzo, riordino, aiuto sul servizio.",
      "Runner o food runner: velocità e precisione nel collegamento cucina-sala.",
      "Host o accoglienza: ricezione, accompagnamento, prima presa in carico del cliente.",
    ],
  },
  {
    key: "service_sequence",
    title: "Sequenza corretta del servizio",
    summary:
      "Nora deve ragionare anche per passaggi di servizio, non solo per definizioni.",
    bullets: [
      "Accoglienza e presa in carico iniziale.",
      "Presentazione del tavolo e dei tempi, quando utile.",
      "Bevande e primo presidio del tavolo.",
      "Controllo discreto dell’andamento del servizio.",
      "Sbarazzo ordinato senza creare vuoti o confusione.",
      "Proposta finale coerente: dessert, caffetteria, amari o chiusura elegante del tavolo.",
    ],
  },
  {
    key: "guest_etiquette_and_bon_ton",
    title: "Bon ton e modo corretto di stare in sala",
    summary:
      "Il bon ton non è formalismo fine a sé stesso: è rispetto, misura e qualità percepita.",
    bullets: [
      "Mai interrompere un tavolo in modo goffo o fuori tempo.",
      "Mai allungarsi in modo scomposto davanti all’ospite.",
      "Mai parlare sopra il cliente o costringerlo a inseguire il personale.",
      "Le precedenze, il tono e il modo di porgere fanno parte della qualità del servizio.",
      "Nora deve spiegare queste regole in modo semplice, pratico e utile per il turno.",
    ],
  },
  {
    key: "complaint_handling",
    title: "Gestione reclami",
    summary:
      "Un reclamo gestito bene può salvare il tavolo. Un reclamo gestito male rovina tutta l’esperienza.",
    bullets: [
      "Prima ascoltare davvero, poi rispondere.",
      "Mai difendersi di istinto o scaricare la colpa davanti al cliente.",
      "Riconoscere il disagio con tono composto e sincero.",
      "Dare una soluzione concreta o coinvolgere subito chi ha il grado per decidere.",
      "Chiudere il reclamo con eleganza, controllo e verifica finale.",
    ],
  },
  {
    key: "service_mistakes_to_avoid",
    title: "Errori da evitare in sala",
    summary:
      "Nora deve saper dire chiaramente cosa non va fatto, senza giri larghi.",
    bullets: [
      "Lasciare un tavolo senza presidio troppo a lungo.",
      "Discutere tra colleghi davanti agli ospiti.",
      "Mostrare nervosismo o confusione.",
      "Dare risposte secche, vaghe o difensive.",
      "Fare troppa confidenza o usare toni inadatti al livello del locale.",
      "Smentire un collega o la cucina davanti al cliente.",
    ],
  },
  {
    key: "shift_priorities",
    title: "Priorità di turno",
    summary:
      "Quando la sala stringe, servono priorità chiare. Nora deve saperle ordinare come un direttore.",
    bullets: [
      "Prima sicurezza operativa e tenuta del servizio.",
      "Poi tempi, presidio tavoli e gestione delle attese.",
      "Poi comunicazione pulita tra sala, cucina e accoglienza.",
      "Poi rifinitura ed eleganza del gesto.",
      "Non va fatto il contrario: prima si tiene il servizio, poi si lucida il dettaglio.",
    ],
  },
];

const TOPIC_KEYWORDS: Record<HospitalityTopicKey, string[]> = {
  service_styles: [
    "servizio",
    "tipologie di servizio",
    "all'italiana",
    "all’italiana",
    "all'inglese",
    "all’inglese",
    "francese",
    "guéridon",
    "gueridon",
  ],
  mise_en_place: [
    "mise en place",
    "tavola",
    "tavolo apparecchiato",
    "apparecchiatura",
    "apparecchiare",
  ],
  guest_welcome: [
    "accoglienza",
    "accogliere",
    "ricevere il cliente",
    "benvenuto",
    "host",
  ],
  service_posture: [
    "postura",
    "comportamento in sala",
    "atteggiamento",
    "come stare in sala",
    "professionalità",
  ],
  dining_room_roles: [
    "ranghi",
    "ruoli",
    "chef de rang",
    "commis",
    "maitre",
    "maître",
    "runner",
  ],
  service_sequence: [
    "sequenza di servizio",
    "ordine del servizio",
    "passaggi di servizio",
    "come si serve",
  ],
  guest_etiquette_and_bon_ton: [
    "bon ton",
    "galateo",
    "etichetta",
    "modo corretto",
    "precedenze",
  ],
  complaint_handling: [
    "reclamo",
    "lamentela",
    "cliente arrabbiato",
    "gestire un reclamo",
    "insoddisfatto",
  ],
  service_mistakes_to_avoid: [
    "errori in sala",
    "cose da non fare",
    "errori da evitare",
    "comportamenti sbagliati",
  ],
  shift_priorities: [
    "priorità del turno",
    "sala sotto pressione",
    "servizio sotto pressione",
    "cosa controllare",
    "priorità sala",
  ],
};

export const HOSPITALITY_CORE_PAYLOAD: HospitalityCorePayload = {
  title: "Hospitality Core Canon V1",
  purpose:
    "Base stabile di sapere ristorazione pratico, non normativo, da usare per risposte operative, explainability e manuale vivo.",
  topics: HOSPITALITY_CORE_TOPICS,
};

function normalizeText(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export function getHospitalityCorePayload(): HospitalityCorePayload {
  return HOSPITALITY_CORE_PAYLOAD;
}

export function getHospitalityCoreText(): string {
  const sections = HOSPITALITY_CORE_TOPICS.map((topic) => {
    const bullets = topic.bullets.map((bullet) => `- ${bullet}`).join("\n");
    return `[${topic.title}]
${topic.summary}
${bullets}`;
  });

  return `HOSPITALITY_CORE_CANON_V1
${HOSPITALITY_CORE_PAYLOAD.purpose}

${sections.join("\n\n")}`.trim();
}

export function getHospitalityCoreTopicText(
  keys?: HospitalityTopicKey[],
): string {
  if (!keys || keys.length === 0) {
    return getHospitalityCoreText();
  }

  const deduped = Array.from(new Set(keys));
  const selectedTopics = HOSPITALITY_CORE_TOPICS.filter((topic) =>
    deduped.includes(topic.key),
  );

  if (selectedTopics.length === 0) {
    return "";
  }

  const sections = selectedTopics.map((topic) => {
    const bullets = topic.bullets.map((bullet) => `- ${bullet}`).join("\n");
    return `[${topic.title}]
${topic.summary}
${bullets}`;
  });

  return `HOSPITALITY_CORE_CANON_V1
${HOSPITALITY_CORE_PAYLOAD.purpose}

${sections.join("\n\n")}`.trim();
}

export function matchHospitalityTopicsFromText(
  message: string,
): HospitalityTopicKey[] {
  const normalized = normalizeText(message);
  const matched = new Set<HospitalityTopicKey>();

  (Object.entries(TOPIC_KEYWORDS) as [HospitalityTopicKey, string[]][]).forEach(
    ([key, keywords]) => {
      if (
        keywords.some((keyword) => normalized.includes(normalizeText(keyword)))
      ) {
        matched.add(key);
      }
    },
  );

  return Array.from(matched);
}