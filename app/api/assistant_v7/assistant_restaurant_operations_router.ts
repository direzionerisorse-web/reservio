import {
  getRestaurantOperationsCoreTopicText,
  matchRestaurantOperationsTopicsFromText,
  type RestaurantOperationsTopicKey,
} from "./assistant_restaurant_operations_core";

function normalizeText(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

const HARD_NEGATIVE_HINTS = [
  "prenota",
  "prenotazione",
  "sposta prenotazione",
  "annulla prenotazione",
  "modifica prenotazione",
  "apri prenotazioni",
  "vai a",
  "apri la pagina",
  "apri il modulo",
  "chi sei",
  "come puoi aiutarmi",
  "stai imparando",
  "noti miglioramenti",
];

const RESTAURANT_OPERATIONS_POSITIVE_HINTS = [
  "ristorazione",
  "ristorante",
  "gestione del locale",
  "gestire il locale",
  "gestire un ristorante",
  "cucina",
  "pass",
  "food cost",
  "menu engineering",
  "marginalita",
  "margine",
  "scorte",
  "riordini",
  "fornitori",
  "magazzino",
  "turni",
  "copertura staff",
  "costo lavoro",
  "coperti",
  "rotazione tavoli",
  "evento",
  "banchetto",
  "delivery",
  "asporto",
  "briefing",
  "debrief",
  "passaggio consegne",
  "haccp",
  "allergeni",
  "recensioni",
  "reputazione",
  "formazione staff",
];

const BROAD_RESTAURANT_KNOWLEDGE_HINTS = [
  "tutto di ristorazione",
  "sapere tutto di ristorazione",
  "conoscere la ristorazione",
  "esperta di ristorazione",
  "ai ristorazione",
  "intelligenza ristorazione",
];

export function isRestaurantOperationsKnowledgeRequest(
  message: string,
): boolean {
  const normalized = normalizeText(message);

  const hasBroadRequest = BROAD_RESTAURANT_KNOWLEDGE_HINTS.some((hint) =>
    normalized.includes(normalizeText(hint)),
  );
  if (hasBroadRequest) return true;

  const matchedTopics = matchRestaurantOperationsTopicsFromText(message);
  if (matchedTopics.length > 0) return true;

  const hasPositive = RESTAURANT_OPERATIONS_POSITIVE_HINTS.some((hint) =>
    normalized.includes(normalizeText(hint)),
  );
  if (hasPositive) return true;

  const hasHardNegative = HARD_NEGATIVE_HINTS.some((hint) =>
    normalized.includes(normalizeText(hint)),
  );
  if (hasHardNegative) return false;

  const genericOperationalHints = [
    "locale",
    "sala",
    "cucina",
    "staff",
    "turno",
    "clienti",
    "tavoli",
    "servizio",
    "costi",
  ];

  const score = genericOperationalHints.reduce((acc, hint) => {
    return normalized.includes(normalizeText(hint)) ? acc + 1 : acc;
  }, 0);

  return score >= 3;
}

export function pickRestaurantOperationsTopics(
  message: string,
): RestaurantOperationsTopicKey[] {
  const directMatches = matchRestaurantOperationsTopicsFromText(message);
  if (directMatches.length > 0) {
    return directMatches;
  }

  const normalized = normalizeText(message);
  const broadRequest = BROAD_RESTAURANT_KNOWLEDGE_HINTS.some((hint) =>
    normalized.includes(normalizeText(hint)),
  );

  if (broadRequest) {
    return [
      "kitchen_pass_coordination",
      "menu_engineering_margin",
      "food_cost_waste",
      "purchasing_inventory_reorders",
      "labor_staffing_turns",
      "service_capacity_revenue",
      "events_banqueting",
      "shift_management_handover",
      "training_leadership",
    ];
  }

  const fallbackTopics = new Set<RestaurantOperationsTopicKey>();

  if (
    normalized.includes("ristorazione") ||
    normalized.includes("ristorante") ||
    normalized.includes("locale")
  ) {
    fallbackTopics.add("shift_management_handover");
    fallbackTopics.add("service_capacity_revenue");
    fallbackTopics.add("training_leadership");
  }

  if (
    normalized.includes("costi") ||
    normalized.includes("margine") ||
    normalized.includes("prezzo")
  ) {
    fallbackTopics.add("menu_engineering_margin");
    fallbackTopics.add("food_cost_waste");
  }

  if (
    normalized.includes("staff") ||
    normalized.includes("turno") ||
    normalized.includes("squadra")
  ) {
    fallbackTopics.add("labor_staffing_turns");
    fallbackTopics.add("shift_management_handover");
  }

  if (
    normalized.includes("evento") ||
    normalized.includes("gruppo") ||
    normalized.includes("banchetto")
  ) {
    fallbackTopics.add("events_banqueting");
  }

  if (fallbackTopics.size === 0) {
    fallbackTopics.add("shift_management_handover");
    fallbackTopics.add("service_capacity_revenue");
    fallbackTopics.add("labor_staffing_turns");
  }

  return Array.from(fallbackTopics);
}

export function buildRestaurantOperationsKnowledgeBlock(
  message: string,
): string {
  if (!isRestaurantOperationsKnowledgeRequest(message)) {
    return "";
  }

  const topics = pickRestaurantOperationsTopics(message);
  const topicText = getRestaurantOperationsCoreTopicText(topics);

  if (!topicText) {
    return "";
  }

  return `CONOSCENZA_OPERATIVA_RISTORANTE_WEPAX
Usa questa base quando la richiesta riguarda mestiere ristorativo generale: cucina, pass, menu, margini, food cost, scorte, staff, turni, eventi, delivery, reputazione, briefing o gestione del locale.
Questa base e pratica e non normativa: non inventare obblighi di legge, CCNL, HACCP o procedure ufficiali se non sono presenti in fonti/procedure del tenant.
Quando hai dati WePAX o standard del ristorante, quelli prevalgono sul sapere generale.
Quando mancano numeri reali, ragiona da ristoratore ma dichiara cosa va verificato nel locale.
Riporta sempre il sapere generale al tenant: cosa controllare adesso, cosa presidiare nel turno, cosa lasciare vivo per dopo.

${topicText}`.trim();
}
