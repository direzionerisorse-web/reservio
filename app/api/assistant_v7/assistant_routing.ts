export type RagGateReason =
  | "director_sufficient"
  | "memory_sufficient"
  | "local_context_sufficient"
  | "docs_preferred"
  | "explicit_explanation_request"
  | "knowledge_gap"
  | "fallback_safety";

export type RagGateDecision = {
  useRag: boolean;
  useDocs: boolean;
  useDirector: boolean;
  useMemory: boolean;
  reason: RagGateReason;
  confidence: number;
};

export type RoutingUiContextLike = {
  pathname?: string | null;
  pageKey?: string | null;
  moduleKey?: string | null;
  source?: string | null;
  inputMode?: string | null;
};

export type RoutingTodayOperationalStatusLike = {
  totalReservations?: number | null;
  totalGuests?: number | null;
  occupiedTables?: number | null;
  waitingCount?: number | null;
  areas?: unknown[] | null;
  issues?: unknown[] | null;
};

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  if (value < 0) return 0;
  if (value > 1) return 1;
  return value;
}

export function isExplicitExplanationRequest(message: string): boolean {
  const m = String(message || "").toLowerCase().trim();
  const hints = [
    "spiegami meglio",
    "approfondisci",
    "approfondimento",
    "fammi capire meglio",
    "dammi più contesto",
    "dammi più dettagli",
    "fammi esempi",
    "fai esempi",
    "quali strategie",
    "strategie",
    "consigli",
    "idee per",
    "differenza tra",
  ];
  return hints.some((x) => m.includes(x));
}

export function isOperationalLocalIntent(
  parsed: { type?: string | null } | null | undefined,
  message: string,
  ui?: RoutingUiContextLike | null,
): boolean {
  const type = String(parsed?.type || "").toLowerCase();
  const m = String(message || "").toLowerCase().trim();
  const pageKey = String(ui?.pageKey || "").toLowerCase().trim();
  const moduleKey = String(ui?.moduleKey || "").toLowerCase().trim();
  const pathname = String(ui?.pathname || "").toLowerCase().trim();

  const typeHits = [
    "check_status",
    "check_today_status",
    "area_status",
    "area_query",
  ];

  if (typeHits.includes(type)) return true;

  const hints = [
    "come siamo messi oggi",
    "quanti coperti abbiamo",
    "ci sono criticità",
    "che succede in cucina",
    "ci sono ordini da consegnare",
    "fammi il punto del turno",
    "situazione di oggi",
    "situazione operativa",
    "servizio di oggi",
    "turno di oggi",
    "oggi",
    "adesso",
    "ora",
  ];

  if (hints.some((x) => m.includes(x))) return true;

  const operationalPages = [
    "cockpit_live",
    "service_start",
    "service_end",
    "reorders",
    "ops_briefing",
    "ops_debrief",
  ];

  if (
    operationalPages.includes(pageKey) ||
    operationalPages.includes(moduleKey) ||
    pathname.includes("/cockpit-live") ||
    pathname.includes("/service/start") ||
    pathname.includes("/service/end")
  ) {
    return true;
  }

  return false;
}

export function isProceduralIntent(
  parsed: { type?: string | null } | null | undefined,
  message: string,
  ui?: RoutingUiContextLike | null,
): boolean {
  const type = String(parsed?.type || "").toLowerCase();
  const m = String(message || "").toLowerCase().trim();
  const source = String(ui?.source || "").toLowerCase().trim();

  if (source === "docs") return true;

  const typeHits = ["help"];
  if (typeHits.includes(type)) return true;

  const hints = [
    "come si fa",
    "come faccio",
    "procedura",
    "spiegami",
    "spiega",
    "manuale",
    "istruzioni",
    "passaggi",
    "step",
    "come uso",
    "haccp",
    "apertura sala",
    "chiusura sala",
    "come gestiamo",
  ];

  return hints.some((x) => m.includes(x));
}

export function isBroadKnowledgeIntent(
  parsed: { type?: string | null } | null | undefined,
  message: string,
): boolean {
  const type = String(parsed?.type || "").toLowerCase();
  const m = String(message || "").toLowerCase().trim();

  const hints = [
    "consigli",
    "strategie",
    "come migliorare",
    "ridurre attese",
    "idee per",
    "differenza tra",
    "spiegami meglio",
    "approfondisci",
    "fammi capire meglio",
  ];

  if (hints.some((x) => m.includes(x))) return true;

  return type === "generic";
}

export function computeTodayContextDensity(
  todayStatus?: RoutingTodayOperationalStatusLike | null,
): number {
  if (!todayStatus) return 0;

  let density = 0;
  if ((todayStatus.totalReservations ?? 0) > 0) density += 0.35;
  if ((todayStatus.totalGuests ?? 0) > 0) density += 0.2;
  if ((todayStatus.occupiedTables ?? 0) > 0) density += 0.2;
  if ((todayStatus.waitingCount ?? 0) > 0) density += 0.1;
  if ((todayStatus.areas?.length ?? 0) > 0) density += 0.1;
  if ((todayStatus.issues?.length ?? 0) > 0) density += 0.05;

  return clamp01(density);
}

export function buildContextSufficiencyScore(input: {
  hasPageContext: boolean;
  hasTodayContext: boolean;
  hasDirectorContext: boolean;
  hasMemoryContext: boolean;
  hasDocsCandidates: boolean;
  isOperationalLocal: boolean;
  isProcedural: boolean;
}): number {
  let score = 0;

  if (input.hasPageContext) score += 0.15;
  if (input.hasTodayContext) score += 0.2;
  if (input.hasDirectorContext) score += 0.25;
  if (input.hasMemoryContext) score += 0.15;
  if (input.hasDocsCandidates && input.isProcedural) score += 0.2;
  if (input.isOperationalLocal) score += 0.1;

  return clamp01(score);
}

export function decideKnowledgeRouting(input: {
  message: string;
  pageKey?: string | null;
  moduleKey?: string | null;
  parsedIntent?: { type?: string | null } | null;
  hasDirectorContext: boolean;
  hasMemoryContext: boolean;
  hasDocsCandidates: boolean;
  todayContextDensity?: number;
}): RagGateDecision {
  const parsed = input.parsedIntent ?? null;
  const message = String(input.message || "");
  const uiLike: RoutingUiContextLike | null = {
    pathname: "",
    pageKey: String(input.pageKey || ""),
    moduleKey: String(input.moduleKey || ""),
    source: "unknown",
    inputMode: "text",
  };

  const isOperationalLocal = isOperationalLocalIntent(parsed, message, uiLike);
  const isProcedural = isProceduralIntent(parsed, message, uiLike);
  const isBroadKnowledge = isBroadKnowledgeIntent(parsed, message);
  const explicitExplanation = isExplicitExplanationRequest(message);
  const todayContextDensity = clamp01(Number(input.todayContextDensity || 0));

  if (
    isOperationalLocal &&
    (input.hasDirectorContext || input.hasMemoryContext || todayContextDensity > 0)
  ) {
    return {
      useRag: false,
      useDocs: false,
      useDirector: input.hasDirectorContext,
      useMemory: input.hasMemoryContext,
      reason: input.hasDirectorContext
        ? "director_sufficient"
        : input.hasMemoryContext
          ? "memory_sufficient"
          : "local_context_sufficient",
      confidence: 0.9,
    };
  }

  if (isProcedural && input.hasDocsCandidates) {
    return {
      useRag: false,
      useDocs: true,
      useDirector: false,
      useMemory: false,
      reason: "docs_preferred",
      confidence: 0.9,
    };
  }

  if (explicitExplanation || isBroadKnowledge) {
    return {
      useRag: true,
      useDocs: input.hasDocsCandidates,
      useDirector: input.hasDirectorContext,
      useMemory: input.hasMemoryContext,
      reason: explicitExplanation
        ? "explicit_explanation_request"
        : "knowledge_gap",
      confidence: explicitExplanation ? 0.8 : 0.65,
    };
  }

  return {
    useRag: true,
    useDocs: input.hasDocsCandidates,
    useDirector: input.hasDirectorContext,
    useMemory: input.hasMemoryContext,
    reason: "fallback_safety",
    confidence: 0.55,
  };
}