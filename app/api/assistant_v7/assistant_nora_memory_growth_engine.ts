import type { NoraCorrectionCapture } from "./assistant_nora_correction_capture";
import type { NoraProviderStyleLearningCandidate } from "./assistant_nora_provider_learning";
import type { NoraPersistentOperationalMemoryCandidate } from "./assistant_persistent_operational_memory_candidate";

export type NoraMemoryGrowthDecision =
  | "discard"
  | "session_only"
  | "suggested"
  | "persistent_candidate"
  | "verify_first"
  | "goal_candidate";

export type NoraMemoryGrowthItem = {
  source:
    | "user_correction"
    | "operational_decision"
    | "provider_style"
    | "goal_signal"
    | "conversation";
  decision: NoraMemoryGrowthDecision;
  reason: string;
  confidence: "high" | "medium" | "low" | "off";
  memoryKind: string | null;
  title: string | null;
};

export type NoraMemoryGrowthEngine = {
  shouldUse: true;
  version: "N.nora.memory-growth-engine.1";
  stage: "pre_model" | "post_model";
  primaryDecision: NoraMemoryGrowthDecision;
  persistentCandidateCount: number;
  verifyFirstCount: number;
  goalCandidateCount: number;
  sessionOnlyCount: number;
  discardCount: number;
  items: NoraMemoryGrowthItem[];
  promptBlock: string;
  summary: string;
};

function compactText(value: unknown, max = 280) {
  return String(value || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, Math.max(0, max));
}

function normalizeText(value: unknown) {
  return compactText(value, 1600)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\p{N}\s:;.,!?-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function hasAny(text: string, terms: string[]) {
  return terms.some((term) => text.includes(normalizeText(term)));
}

function detectsGoalCandidate(userMessage: string) {
  const text = normalizeText(userMessage);
  if (!text) return null;

  const hasTrigger = hasAny(text, [
    "ogni giorno",
    "ogni mattina",
    "ogni sera",
    "ogni lunedi",
    "quando",
    "se ",
    "entro",
    "alle",
    "piu di",
    "resta fermo",
    "manca",
    "mancano",
  ]);
  const hasAction = hasAny(text, [
    "controlla",
    "verifica",
    "avvisami",
    "preparami",
    "prepara",
    "fammi il punto",
    "tieni d occhio",
    "tienimi aggiornato",
  ]);
  const hasDomain = hasAny(text, [
    "servizio",
    "prenotazioni",
    "tavoli",
    "preventivo",
    "evento",
    "staff",
    "turni",
    "riordini",
    "haccp",
    "menu",
    "piatto",
    "cliente",
  ]);

  if (!hasTrigger || !hasAction || !hasDomain) return null;

  return {
    source: "goal_signal" as const,
    decision: "goal_candidate" as const,
    reason: "owner_message_contains_background_goal_signal",
    confidence: "medium" as const,
    memoryKind: "ops_scheduled_action_candidate",
    title: "Possibile controllo Nora da programmare",
  };
}

function correctionItem(
  correction?: NoraCorrectionCapture | null,
): NoraMemoryGrowthItem | null {
  if (!correction?.shouldUse) return null;

  if (correction.blockedRegulated) {
    return {
      source: "user_correction",
      decision: "verify_first",
      reason: "correction_touches_regulated_or_sensitive_topic",
      confidence: "medium",
      memoryKind: correction.memoryKind,
      title: correction.title,
    };
  }

  if (correction.decision === "persistent_candidate") {
    return {
      source: "user_correction",
      decision: "persistent_candidate",
      reason: correction.reason,
      confidence: correction.confidence === "high" ? "high" : "medium",
      memoryKind: correction.memoryKind,
      title: correction.title,
    };
  }

  if (correction.decision === "session_only" || correction.decision === "suggested") {
    return {
      source: "user_correction",
      decision: correction.decision,
      reason: correction.reason,
      confidence: correction.confidence === "off" ? "off" : "low",
      memoryKind: correction.memoryKind,
      title: correction.title,
    };
  }

  return {
    source: "user_correction",
    decision: "discard",
    reason: correction.reason,
    confidence: "off",
    memoryKind: correction.memoryKind,
    title: correction.title,
  };
}

function operationalDecisionItem(
  candidate?: NoraPersistentOperationalMemoryCandidate | null,
): NoraMemoryGrowthItem | null {
  if (!candidate) return null;

  if (candidate.shouldRemember) {
    return {
      source: "operational_decision",
      decision: "persistent_candidate",
      reason: candidate.reason,
      confidence: candidate.confidence,
      memoryKind: candidate.memoryKind,
      title: candidate.title,
    };
  }

  return {
    source: "operational_decision",
    decision: candidate.reason === "no_persistent_decision" ? "discard" : "session_only",
    reason: candidate.reason,
    confidence: "off",
    memoryKind: candidate.memoryKind,
    title: candidate.title,
  };
}

function providerStyleItem(
  candidate?: NoraProviderStyleLearningCandidate | null,
): NoraMemoryGrowthItem | null {
  if (!candidate?.shouldUse) return null;

  if (candidate.blockedRegulated) {
    return {
      source: "provider_style",
      decision: "verify_first",
      reason: candidate.reason,
      confidence: "medium",
      memoryKind: "nora_style_preference",
      title: candidate.title,
    };
  }

  if (candidate.shouldPersist) {
    return {
      source: "provider_style",
      decision: "persistent_candidate",
      reason: candidate.reason,
      confidence: "medium",
      memoryKind: "nora_style_preference",
      title: candidate.title,
    };
  }

  return {
    source: "provider_style",
    decision: "discard",
    reason: candidate.reason,
    confidence: "off",
    memoryKind: "nora_style_preference",
    title: candidate.title,
  };
}

function primaryDecision(items: NoraMemoryGrowthItem[]): NoraMemoryGrowthDecision {
  if (items.some((item) => item.decision === "verify_first")) return "verify_first";
  if (items.some((item) => item.decision === "goal_candidate")) return "goal_candidate";
  if (items.some((item) => item.decision === "persistent_candidate")) {
    return "persistent_candidate";
  }
  if (items.some((item) => item.decision === "suggested")) return "suggested";
  if (items.some((item) => item.decision === "session_only")) return "session_only";
  return "discard";
}

function countDecision(items: NoraMemoryGrowthItem[], decision: NoraMemoryGrowthDecision) {
  return items.filter((item) => item.decision === decision).length;
}

function buildPromptBlock(args: {
  stage: NoraMemoryGrowthEngine["stage"];
  decision: NoraMemoryGrowthDecision;
  items: NoraMemoryGrowthItem[];
}) {
  const lines = args.items
    .slice(0, 8)
    .map((item) => {
      return `- ${item.source}: ${item.decision} (${item.reason})`;
    });

  return [
    "NORA_MEMORY_GROWTH_ENGINE_V1",
    `- stage: ${args.stage}`,
    `- primary_decision: ${args.decision}`,
    "- Regola: Nora puo autoalimentare memoria solo se il segnale e classificato, tenant-safe e verificabile.",
    "- Non salvare come verita libera: norme, privacy, HACCP legale, CCNL, prezzi, allergeni, pagamenti, food cost, dati sensibili o previsioni non verificate.",
    "- Le uscite provider diventano al massimo stile astratto, mai testo grezzo o verita del locale.",
    "- Se emerge un controllo futuro, trattalo come goal candidate e richiedi conferma prima di creare scheduler.",
    ...lines,
  ].join("\n");
}

export function buildNoraMemoryGrowthEngine(args: {
  stage: NoraMemoryGrowthEngine["stage"];
  restaurantId: string | null;
  userMessage: string;
  correctionCapture?: NoraCorrectionCapture | null;
  persistentCandidate?: NoraPersistentOperationalMemoryCandidate | null;
  providerStyleCandidate?: NoraProviderStyleLearningCandidate | null;
}): NoraMemoryGrowthEngine {
  if (!compactText(args.restaurantId, 80)) {
    const items: NoraMemoryGrowthItem[] = [
      {
        source: "conversation",
        decision: "discard",
        reason: "missing_restaurant_id",
        confidence: "off",
        memoryKind: null,
        title: null,
      },
    ];

    return {
      shouldUse: true,
      version: "N.nora.memory-growth-engine.1",
      stage: args.stage,
      primaryDecision: "discard",
      persistentCandidateCount: 0,
      verifyFirstCount: 0,
      goalCandidateCount: 0,
      sessionOnlyCount: 0,
      discardCount: 1,
      items,
      promptBlock: buildPromptBlock({
        stage: args.stage,
        decision: "discard",
        items,
      }),
      summary: `Memory growth ${args.stage}: discard; restaurant_id mancante.`,
    };
  }

  const items = [
    correctionItem(args.correctionCapture),
    operationalDecisionItem(args.persistentCandidate),
    providerStyleItem(args.providerStyleCandidate),
    detectsGoalCandidate(args.userMessage),
  ].filter(Boolean) as NoraMemoryGrowthItem[];

  const normalizedItems = items.length
    ? items
    : [
        {
          source: "conversation" as const,
          decision: "discard" as const,
          reason: "no_learning_signal",
          confidence: "off" as const,
          memoryKind: null,
          title: null,
        },
      ];

  const decision = primaryDecision(normalizedItems);

  return {
    shouldUse: true,
    version: "N.nora.memory-growth-engine.1",
    stage: args.stage,
    primaryDecision: decision,
    persistentCandidateCount: countDecision(normalizedItems, "persistent_candidate"),
    verifyFirstCount: countDecision(normalizedItems, "verify_first"),
    goalCandidateCount: countDecision(normalizedItems, "goal_candidate"),
    sessionOnlyCount: countDecision(normalizedItems, "session_only"),
    discardCount: countDecision(normalizedItems, "discard"),
    items: normalizedItems,
    promptBlock: buildPromptBlock({
      stage: args.stage,
      decision,
      items: normalizedItems,
    }),
    summary: compactText(
      `Memory growth ${args.stage}: ${decision}; segnali ${normalizedItems.length}.`,
      220,
    ),
  };
}
