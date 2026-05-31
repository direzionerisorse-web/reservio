import type {
  NoraReasoningCoreOutput,
  NoraReasoningMode,
} from "./assistant_nora_reasoning_core";

/**
 * Deterministic router for Nora's proactive hint.
 *
 * It does not read or write data, does not create actions, and does not
 * invent priorities. It only decides whether one already-grounded signal is
 * allowed to reach the language model as a short contextual suggestion.
 */

export type NoraProactiveRouterInput = {
  userMessage: string;
  restaurantId?: string | null;
  activeFlowType?: string | null;
  taskStateActive?: boolean;
  pendingAction?: string | null;
  isResetIntent?: boolean;
  isCorrectionIntent?: boolean;
  isNavigationCommand?: boolean;
  isDirectConfirmation?: boolean;
  whatsappCommandDetected?: boolean;
  regulatedRequest?: boolean;
  laborTopicDetected?: boolean;
  sourceBacked?: boolean;
  directorContextUsed?: boolean;
  operationalSignalsUsed?: boolean;
  memoryContextCount?: number;
  memoryDayContextCount?: number;
  reasoningCore: NoraReasoningCoreOutput;
};

export type NoraProactiveRouterCategory =
  | "reasoning_core"
  | "director"
  | "operational_signal"
  | "restaurant_memory"
  | "none";

export type NoraProactiveRouterOutput = {
  version: "nora_proactive_router_v1";
  shouldUse: boolean;
  category: NoraProactiveRouterCategory;
  suggestion: string | null;
  reason: string;
  suppressedReason: string | null;
  promptBlock: string;
};

function safeText(input: unknown, max = 220): string {
  return String(input ?? "")
    .trim()
    .replace(/\s+/g, " ")
    .slice(0, Math.max(0, max));
}

function isOpenOperationalProbe(message: string): boolean {
  const text = safeText(message, 260).toLowerCase();

  if (!text) return true;

  return [
    "quadro",
    "situazione",
    "priorit",
    "cosa devo",
    "cosa faccio",
    "oggi",
    "stasera",
    "servizio",
    "apertura",
    "chiusura",
    "briefing",
    "debrief",
    "controll",
    "nora",
  ].some((token) => text.includes(token));
}

function isProtectedReasoningMode(mode: NoraReasoningMode): boolean {
  return (
    mode === "protect_truth" ||
    mode === "repair_and_reframe" ||
    mode === "navigate_and_open" ||
    mode === "continue_flow"
  );
}

function resolveSuppression(input: NoraProactiveRouterInput): string | null {
  if (!safeText(input.restaurantId, 80)) return "missing_restaurant_context";
  if (input.isResetIntent) return "reset_intent";
  if (input.isCorrectionIntent) return "correction_intent";
  if (input.isNavigationCommand) return "navigation_command";
  if (input.isDirectConfirmation) return "direct_confirmation";
  if (input.whatsappCommandDetected) return "external_message_command";
  if (safeText(input.activeFlowType, 120)) return "active_flow";
  if (input.taskStateActive) return "task_state_active";
  if (safeText(input.pendingAction, 140)) return "pending_action";
  if (input.regulatedRequest) return "regulated_request";
  if (input.laborTopicDetected && !input.sourceBacked) {
    return "labor_topic_without_source";
  }
  if (input.reasoningCore.truthBoundaryActive) return "truth_boundary_active";
  if (isProtectedReasoningMode(input.reasoningCore.mode)) {
    return `reasoning_mode_${input.reasoningCore.mode}`;
  }
  if (!isOpenOperationalProbe(input.userMessage)) {
    return "not_open_operational_probe";
  }

  return null;
}

function resolveSuggestion(input: NoraProactiveRouterInput): {
  category: NoraProactiveRouterCategory;
  suggestion: string | null;
} {
  const reasoningSignal = safeText(input.reasoningCore.proactiveSignal, 220);
  if (input.reasoningCore.isProactive && reasoningSignal) {
    return {
      category: "reasoning_core",
      suggestion: reasoningSignal,
    };
  }

  if (input.directorContextUsed) {
    return {
      category: "director",
      suggestion:
        "C'e un segnale operativo aperto nel Centro Direzione: vale la pena guardarlo prima di allargare il lavoro.",
    };
  }

  if (input.operationalSignalsUsed) {
    return {
      category: "operational_signal",
      suggestion:
        "C'e un segnale operativo aperto: prima chiudiamo quello, poi passiamo al resto.",
    };
  }

  if (
    (input.memoryContextCount ?? 0) > 0 ||
    (input.memoryDayContextCount ?? 0) > 0
  ) {
    return {
      category: "restaurant_memory",
      suggestion:
        "Ho un contesto del locale collegato a questa richiesta: lo uso come appoggio, senza trasformarlo in certezza assoluta.",
    };
  }

  return {
    category: "none",
    suggestion: null,
  };
}

function buildPromptBlock(args: {
  shouldUse: boolean;
  category: NoraProactiveRouterCategory;
  suggestion: string | null;
  suppressedReason: string | null;
}): string {
  if (!args.shouldUse || !args.suggestion) {
    return "";
  }

  return [
    "NORA_PROACTIVE_ROUTER:",
    "Stato: autorizzato.",
    `Categoria: ${args.category}`,
    `Suggerimento ammesso: ${args.suggestion}`,
    "Regole:",
    "- massimo un solo accenno proattivo, breve e operativo;",
    "- non aprire un secondo tema se la risposta principale richiede gia una decisione;",
    "- non dire che hai salvato, inviato, collegato, creato o notificato;",
    "- non chiedere conferma per il suggerimento se non stai preparando un'azione sensibile;",
    "- se il suggerimento appesantisce la risposta, omettilo.",
  ].join("\n");
}

export function buildNoraProactiveRouter(
  input: NoraProactiveRouterInput,
): NoraProactiveRouterOutput {
  const suppressedReason = resolveSuppression(input);
  const resolved = suppressedReason
    ? { category: "none" as const, suggestion: null }
    : resolveSuggestion(input);

  const shouldUse = !!resolved.suggestion && !suppressedReason;
  const reason = [
    `reasoning_mode=${input.reasoningCore.mode}`,
    `reasoning_proactive=${String(input.reasoningCore.isProactive)}`,
    `director=${String(!!input.directorContextUsed)}`,
    `operational_signal=${String(!!input.operationalSignalsUsed)}`,
    `category=${resolved.category}`,
  ].join("; ");

  return {
    version: "nora_proactive_router_v1",
    shouldUse,
    category: resolved.category,
    suggestion: shouldUse ? resolved.suggestion : null,
    reason,
    suppressedReason,
    promptBlock: buildPromptBlock({
      shouldUse,
      category: resolved.category,
      suggestion: resolved.suggestion,
      suppressedReason,
    }),
  };
}
