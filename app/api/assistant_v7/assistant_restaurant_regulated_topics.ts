export type NoraRestaurantRegulatedTopicKey =
  | "haccp"
  | "allergens"
  | "food_safety"
  | "traceability"
  | "privacy"
  | "labor_contract"
  | "legal_obligation";

export type NoraRestaurantRegulatedTopicDetection = {
  detected: boolean;
  labels: string[];
  keys: NoraRestaurantRegulatedTopicKey[];
};

type RegulatedTopicDefinition = {
  key: NoraRestaurantRegulatedTopicKey;
  label: string;
  hints: string[];
};

const REGULATED_TOPIC_DEFINITIONS: RegulatedTopicDefinition[] = [
  {
    key: "haccp",
    label: "HACCP",
    hints: [
      "haccp",
      "autocontrollo",
      "manuale haccp",
      "piano haccp",
      "registro haccp",
      "abbattitore",
    ],
  },
  {
    key: "allergens",
    label: "allergeni/intolleranze",
    hints: [
      "allergene",
      "allergeni",
      "allergia",
      "allergie",
      "intolleranza",
      "intolleranze",
      "glutine",
      "celiachia",
      "celiaco",
      "lattosio",
    ],
  },
  {
    key: "food_safety",
    label: "sicurezza alimentare",
    hints: [
      "sicurezza alimentare",
      "temperatura frigo",
      "temperatura freezer",
      "temperatura congelatore",
      "catena del freddo",
      "conservazione alimenti",
      "contaminazione",
      "contaminazione crociata",
      "scadenza",
      "scadenze",
      "shelf life",
      "decongelamento",
      "scongelamento",
    ],
  },
  {
    key: "traceability",
    label: "tracciabilita alimentare",
    hints: [
      "tracciabilita",
      "tracciabilita alimentare",
      "lotto",
      "lotti",
      "rintracciabilita",
      "etichettatura",
      "scheda prodotto",
      "scheda tecnica",
    ],
  },
  {
    key: "privacy",
    label: "privacy/GDPR",
    hints: ["privacy", "gdpr", "dati personali", "consenso privacy", "consenso verificato", "campagna marketing", "telefono e email", "contatti clienti"],
  },
  {
    key: "labor_contract",
    label: "CCNL/contratti lavoro",
    hints: [
      "ccnl",
      "contratto",
      "busta paga",
      "licenziamento",
      "assunzione",
      "straordinario",
      "ferie",
      "permesso",
      "malattia",
    ],
  },
  {
    key: "legal_obligation",
    label: "normativa/obblighi",
    hints: [
      "normativa",
      "norme",
      "legge",
      "obbligo",
      "obbligatorio",
      "sanzione",
      "asl",
      "nas",
      "ispettore",
      "controllo ufficiale",
    ],
  },
];

export function normalizeRestaurantRegulatedText(value: string): string {
  return String(value || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export function detectNoraRestaurantRegulatedTopics(
  value: string,
): NoraRestaurantRegulatedTopicDetection {
  const text = normalizeRestaurantRegulatedText(value);
  if (!text) {
    return { detected: false, labels: [], keys: [] };
  }

  const matched = REGULATED_TOPIC_DEFINITIONS.filter((topic) =>
    topic.hints.some((hint) =>
      text.includes(normalizeRestaurantRegulatedText(hint)),
    ),
  );

  return {
    detected: matched.length > 0,
    labels: matched.map((topic) => topic.label),
    keys: matched.map((topic) => topic.key),
  };
}
