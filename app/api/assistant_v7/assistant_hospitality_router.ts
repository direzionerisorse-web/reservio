import {
  getHospitalityCoreTopicText,
  matchHospitalityTopicsFromText,
  type HospitalityTopicKey,
} from "./assistant_hospitality_core";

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
  "oggi quanti coperti",
  "stato del turno",
  "dimmi la situazione di oggi",
  "chi sei",
  "come puoi aiutarmi",
  "stai imparando",
  "noti miglioramenti",
];

const HOSPITALITY_POSITIVE_HINTS = [
  "mise en place",
  "bon ton",
  "galateo",
  "accoglienza",
  "servizio al tavolo",
  "tipologie di servizio",
  "all'italiana",
  "all’italiana",
  "all'inglese",
  "all’inglese",
  "francese",
  "guéridon",
  "gueridon",
  "chef de rang",
  "commis",
  "maître",
  "maitre",
  "runner",
  "postura",
  "reclamo",
  "cliente insoddisfatto",
  "cose da non fare in sala",
  "errori in sala",
  "come stare in sala",
  "priorità del turno",
  "servizio vino",
  "accogliere un tavolo",
  "come si serve",
];

export function isHospitalityKnowledgeRequest(message: string): boolean {
  const normalized = normalizeText(message);

  const hasPositive = HOSPITALITY_POSITIVE_HINTS.some((hint) =>
    normalized.includes(normalizeText(hint)),
  );

  if (hasPositive) return true;

  const matchedTopics = matchHospitalityTopicsFromText(message);
  if (matchedTopics.length > 0) return true;

  const hasHardNegative = HARD_NEGATIVE_HINTS.some((hint) =>
    normalized.includes(normalizeText(hint)),
  );

  if (hasHardNegative) return false;

  const genericHospitalityHints = [
    "sala",
    "cameriere",
    "servizio",
    "cliente",
    "tavolo",
    "accogliere",
    "staff",
  ];

  const score = genericHospitalityHints.reduce((acc, hint) => {
    return normalized.includes(normalizeText(hint)) ? acc + 1 : acc;
  }, 0);

  return score >= 2;
}

export function pickHospitalityTopics(message: string): HospitalityTopicKey[] {
  const directMatches = matchHospitalityTopicsFromText(message);
  if (directMatches.length > 0) {
    return directMatches;
  }

  const normalized = normalizeText(message);
  const fallbackTopics = new Set<HospitalityTopicKey>();

  if (
    normalized.includes("sala") ||
    normalized.includes("servizio") ||
    normalized.includes("tavolo")
  ) {
    fallbackTopics.add("shift_priorities");
    fallbackTopics.add("service_sequence");
    fallbackTopics.add("service_posture");
  }

  if (
    normalized.includes("staff") ||
    normalized.includes("ruoli") ||
    normalized.includes("ranghi")
  ) {
    fallbackTopics.add("dining_room_roles");
    fallbackTopics.add("service_posture");
  }

  if (
    normalized.includes("cliente") ||
    normalized.includes("accoglienza") ||
    normalized.includes("ospite")
  ) {
    fallbackTopics.add("guest_welcome");
    fallbackTopics.add("guest_etiquette_and_bon_ton");
  }

  return Array.from(fallbackTopics);
}

export function buildHospitalityContextBlock(message: string): string {
  if (!isHospitalityKnowledgeRequest(message)) {
    return "";
  }

  const topics = pickHospitalityTopics(message);
  const topicText = getHospitalityCoreTopicText(topics);

  if (!topicText) {
    return "";
  }

  return `CONOSCENZA_OPERATIVA_RISTORAZIONE
Usa questa base solo se la richiesta riguarda davvero servizio, sala, accoglienza, postura, ruoli, bon ton, reclami o standard pratici di ristorazione.
Non usare questa sezione per inventare regole normative, contratti o obblighi di legge.
Parla come una direttrice operativa di ristorante, in modo concreto e leggibile.

${topicText}`.trim();
}