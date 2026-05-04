// app/api/assistant_v7/assistant_nora_web_context.ts
// Runtime fail-closed per il contesto web di Nora.
// Questo file NON finge ricerche web: prepara la corsia, decide quando servirebbe
// e restituisce un contesto sicuro solo se in futuro sarà collegato un provider reale.

import {
  detectNoraWebKnowledgePolicy,
  type NoraWebKnowledgeLane,
} from "./assistant_nora_web_policy";

export type NoraWebPreferredSourceType =
  | "official"
  | "authoritative"
  | "hospitality_practice"
  | "public_info"
  | "none";

export type NoraWebRiskLevel = "low" | "medium" | "high";

export type NoraWebNeedDecision = {
  shouldUseWeb: boolean;
  lane: NoraWebKnowledgeLane;
  reason: string | null;
  query: string | null;
  preferredSourceType: NoraWebPreferredSourceType;
  riskLevel: NoraWebRiskLevel;
};

export type NoraWebSourceMeta = {
  title: string;
  url?: string;
  sourceType?: NoraWebPreferredSourceType;
};

export type NoraWebContextResult = {
  used: boolean;
  unavailable: boolean;
  contextText: string;
  sources: NoraWebSourceMeta[];
  reason: string | null;
  query: string | null;
  lane: "off" | "needed_but_unavailable" | "internal_provider";
  policyLane: NoraWebKnowledgeLane;
  riskLevel: NoraWebRiskLevel;
  latencyMs: number;
};

function normalizeNoraWebText(value: unknown) {
  return String(value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\w\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function hasAny(text: string, needles: string[]) {
  return needles.some((needle) => text.includes(needle));
}

function buildCompactQuery(args: {
  userMessage?: string | null;
  currentDomain?: string | null;
}) {
  const userMessage = String(args.userMessage || "").trim();
  const currentDomain = String(args.currentDomain || "").trim();

  if (!userMessage && !currentDomain) return null;

  const base = [userMessage, currentDomain].filter(Boolean).join(" ").trim();

  return base.replace(/\s+/g, " ").slice(0, 220);
}

function inferPreferredSourceType(args: {
  normalizedText: string;
  lane: NoraWebKnowledgeLane;
}): NoraWebPreferredSourceType {
  const { normalizedText, lane } = args;

  if (
    hasAny(normalizedText, [
      "ccnl",
      "inps",
      "inail",
      "ispettorato",
      "ministero",
      "privacy",
      "gdpr",
      "garante",
      "haccp",
      "asl",
      "legge",
      "normativa",
      "obbligo",
      "sanzione",
      "contratto",
      "malattia",
      "ferie",
      "rol",
      "tfr",
      "preavviso",
      "periodo di prova",
      "licenziamento",
      "disciplinare",
    ])
  ) {
    return "official";
  }

  if (lane === "web_verify") return "authoritative";

  if (
    hasAny(normalizedText, [
      "accoglienza",
      "servizio",
      "sala",
      "bon ton",
      "ospitalita",
      "cliente arrabbiato",
      "cliente nervoso",
      "reclamo",
      "recensione negativa",
      "whatsapp cliente",
      "comunicazione cliente",
      "maitre",
      "direttore di sala",
      "staff",
      "briefing",
      "debrief",
    ])
  ) {
    return "hospitality_practice";
  }

  if (lane === "web_research" || lane === "web_enrich") {
    return "public_info";
  }

  return "none";
}

function inferRiskLevel(args: {
  normalizedText: string;
  lane: NoraWebKnowledgeLane;
}): NoraWebRiskLevel {
  const { normalizedText, lane } = args;

  if (
    hasAny(normalizedText, [
      "legge",
      "legale",
      "normativa",
      "privacy",
      "gdpr",
      "ccnl",
      "inps",
      "inail",
      "ispettorato",
      "asl",
      "haccp normativa",
      "sanzione",
      "obbligo",
      "licenziamento",
      "disciplinare",
      "malattia",
      "tfr",
      "preavviso",
    ])
  ) {
    return "high";
  }

  if (lane === "web_verify") return "medium";

  if (lane === "web_research") return "medium";

  return "low";
}

function isClearlyLiveRestaurantDataRequest(normalizedText: string) {
  const liveDataSignals = [
    "quante prenotazioni",
    "prenotazioni ho",
    "prenotazioni abbiamo",
    "stasera",
    "oggi",
    "domani",
    "coperti",
    "tavoli occupati",
    "tavoli liberi",
    "check in",
    "checkin",
    "arrivi",
    "eventi di oggi",
    "turno di oggi",
    "fine servizio",
    "inizio servizio",
    "riordini aperti",
    "ordini di servizio",
    "calendario",
    "rubrica clienti",
  ];

  const internalSignals = [
    "wepax",
    "nora",
    "director",
    "prenotazione",
    "prenotazioni",
    "tavolo",
    "tavoli",
    "cliente",
    "clienti",
    "evento",
    "eventi",
    "preventivo",
    "preventivi",
    "servizio",
    "turno",
    "haccp",
  ];

  return hasAny(normalizedText, liveDataSignals) && hasAny(normalizedText, internalSignals);
}

export function detectNoraWebNeed(args: {
  userMessage?: string | null;
  currentDomain?: string | null;
}): NoraWebNeedDecision {
  const normalizedText = normalizeNoraWebText(
    `${args.userMessage || ""} ${args.currentDomain || ""}`,
  );

  const policy = detectNoraWebKnowledgePolicy({
    userMessage: args.userMessage,
    currentDomain: args.currentDomain,
  });

  if (!normalizedText) {
    return {
      shouldUseWeb: false,
      lane: policy.lane,
      reason: null,
      query: null,
      preferredSourceType: "none",
      riskLevel: "low",
    };
  }

  if (isClearlyLiveRestaurantDataRequest(normalizedText)) {
    return {
      shouldUseWeb: false,
      lane: "native_first",
      reason:
        "La richiesta sembra riguardare dati vivi del locale: devono prevalere WePAX, memoria, Director e dati tenant.",
      query: null,
      preferredSourceType: "none",
      riskLevel: "low",
    };
  }

  const shouldUseWeb =
    policy.lane === "web_verify" ||
    policy.lane === "web_research" ||
    policy.lane === "web_enrich";

  return {
    shouldUseWeb,
    lane: policy.lane,
    reason: shouldUseWeb ? policy.reason : null,
    query: shouldUseWeb
      ? buildCompactQuery({
          userMessage: args.userMessage,
          currentDomain: args.currentDomain,
        })
      : null,
    preferredSourceType: inferPreferredSourceType({
      normalizedText,
      lane: policy.lane,
    }),
    riskLevel: inferRiskLevel({
      normalizedText,
      lane: policy.lane,
    }),
  };
}

export function buildNoraWebContextText(args: {
  decision: NoraWebNeedDecision;
  providerAvailable: boolean;
  sources?: NoraWebSourceMeta[];
}) {
  const sources = args.sources || [];

  if (!args.decision.shouldUseWeb) {
    return "";
  }

  if (!args.providerAvailable) {
    return [
      "CONTESTO_WEB_NORA",
      "- Stato: web utile ma non disponibile in runtime.",
      `- Corsia policy: ${args.decision.lane}`,
      `- Motivo: ${args.decision.reason || "non specificato"}`,
      `- Tipo fonte attesa: ${args.decision.preferredSourceType}`,
      `- Rischio risposta: ${args.decision.riskLevel}`,
      "- Disciplina: non fingere fonti web, non citare risultati non letti, usa solo fonti interne disponibili.",
      "- Se la domanda richiede aggiornamento normativo o fonte ufficiale e il dato interno non basta, rispondi con prudenza e indica che serve verifica su fonte aggiornata.",
    ].join("\n");
  }

  if (sources.length === 0) {
    return [
      "CONTESTO_WEB_NORA",
      "- Stato: provider web disponibile, ma nessuna fonte utilizzabile è stata restituita.",
      `- Corsia policy: ${args.decision.lane}`,
      `- Motivo: ${args.decision.reason || "non specificato"}`,
      "- Disciplina: non inventare risultati. Usa contesto interno e segnala prudenza se la risposta dipende da fonti aggiornate.",
    ].join("\n");
  }

  return [
    "CONTESTO_WEB_NORA",
    "- Stato: fonti web disponibili.",
    `- Corsia policy: ${args.decision.lane}`,
    `- Motivo: ${args.decision.reason || "non specificato"}`,
    `- Tipo fonte attesa: ${args.decision.preferredSourceType}`,
    `- Rischio risposta: ${args.decision.riskLevel}`,
    "- Fonti:",
    ...sources.map((source, index) => {
      const title = source.title || `Fonte ${index + 1}`;
      const sourceType = source.sourceType ? ` — ${source.sourceType}` : "";
      const url = source.url ? ` — ${source.url}` : "";
      return `  ${index + 1}. ${title}${sourceType}${url}`;
    }),
  ].join("\n");
}

export async function fetchNoraWebContext(args: {
  userMessage?: string | null;
  currentDomain?: string | null;
}): Promise<NoraWebContextResult> {
  const startedAt = Date.now();

  const decision = detectNoraWebNeed({
    userMessage: args.userMessage,
    currentDomain: args.currentDomain,
  });

  if (!decision.shouldUseWeb) {
    return {
      used: false,
      unavailable: false,
      contextText: "",
      sources: [],
      reason: decision.reason,
      query: decision.query,
      lane: "off",
      policyLane: decision.lane,
      riskLevel: decision.riskLevel,
      latencyMs: Date.now() - startedAt,
    };
  }

  // Per ora non esiste un provider web reale nel progetto.
  // Questo è intenzionale: vietato fingere ricerche o fonti.
  const providerAvailable = false;

  const contextText = buildNoraWebContextText({
    decision,
    providerAvailable,
    sources: [],
  });

  return {
    used: false,
    unavailable: true,
    contextText,
    sources: [],
    reason: decision.reason,
    query: decision.query,
    lane: "needed_but_unavailable",
    policyLane: decision.lane,
    riskLevel: decision.riskLevel,
    latencyMs: Date.now() - startedAt,
  };
}

export function compactNoraWebSourcesForMeta(sources: NoraWebSourceMeta[]) {
  return sources.map((source) => ({
    title: source.title,
    url: source.url || null,
    sourceType: source.sourceType || null,
  }));
}