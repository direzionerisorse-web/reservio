import type { AssistantUiContext } from "./assistant_nora_prompt";
import type { NoraConversationContinuationDecision } from "./assistant_conversation_continuity";
import type { NoraDomainWorkingMemoryDecision } from "./assistant_nora_domain_working_memory";
import type { NoraIntentionCoreDecision } from "./assistant_nora_intention_core";
import type { NoraIntentionMemoryDecision } from "./assistant_nora_intention_memory";

export type NoraConversationStateDomain =
  | "hospitality_service"
  | "restaurant_operations"
  | "food_cost_menu"
  | "labor_ccnl"
  | "haccp_food_safety"
  | "privacy_legal"
  | "public_exercise_compliance"
  | "customers"
  | "reservations"
  | "staff"
  | "wepax_system"
  | "general"
  | "unknown";

export type NoraConversationState = {
  version: "N.conversation_state.1";
  shouldUse: boolean;
  liveGoal: string | null;
  liveDomain: NoraConversationStateDomain;
  livePosture: string | null;
  missingData: string[];
  lastTurnSnapshot: string | null;
  shouldBreakForCurrentIntent: boolean;
  shouldRespectCurrentIntent: boolean;
  sourceBoundaries: string[];
  promptBlock: string;
  reason: string;
  summary: string;
};

function compactText(value: unknown, max = 260) {
  return String(value || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

function unique(values: Array<string | null | undefined>, max: number) {
  const result: string[] = [];
  for (const value of values) {
    const text = compactText(value, 140);
    if (!text || result.includes(text)) continue;
    result.push(text);
    if (result.length >= max) break;
  }
  return result;
}

function inferDomain(args: {
  intentionCore: NoraIntentionCoreDecision;
  domainWorkingMemory: NoraDomainWorkingMemoryDecision;
  intentionMemory: NoraIntentionMemoryDecision;
}): NoraConversationStateDomain {
  if (args.intentionCore.detected) return args.intentionCore.domain;
  if (args.domainWorkingMemory.active?.domain) {
    return args.domainWorkingMemory.active.domain;
  }
  const intentionDomain = compactText(args.intentionMemory.active?.domain, 80);
  if (intentionDomain === "customers") return "customers";
  if (intentionDomain === "reservations") return "reservations";
  if (intentionDomain === "staff") return "staff";
  if (intentionDomain === "wepax_system") return "wepax_system";
  return "unknown";
}

function inferGoal(args: {
  intentionCore: NoraIntentionCoreDecision;
  domainWorkingMemory: NoraDomainWorkingMemoryDecision;
  intentionMemory: NoraIntentionMemoryDecision;
}) {
  if (args.intentionCore.detected) return compactText(args.intentionCore.goalLabel);
  if (args.intentionMemory.active?.goalLabel) {
    return compactText(args.intentionMemory.active.goalLabel);
  }
  return compactText(args.domainWorkingMemory.active?.goalLabels?.at(-1)) || null;
}

function inferSourceBoundaries(args: {
  intentionCore: NoraIntentionCoreDecision;
  domainWorkingMemory: NoraDomainWorkingMemoryDecision;
}) {
  const boundaries = [
    ...(args.domainWorkingMemory.active?.sourceSignals || []),
    args.intentionCore.regulated ? "tema regolato: serve prudenza" : null,
    args.intentionCore.needsSources ? "fonti solo se realmente disponibili" : null,
    args.intentionCore.domain === "food_cost_menu"
      ? "food cost: numeri solo da dati reali"
      : null,
  ];
  return unique(boundaries, 5);
}

function buildLastTurnSnapshot(args: {
  uiContext?: AssistantUiContext | null;
  conversationContinuation: NoraConversationContinuationDecision;
}) {
  const uiParts = [
    args.uiContext?.pageKey,
    args.uiContext?.moduleKey,
    args.uiContext?.pathname,
  ];
  const context = unique(uiParts, 3).join(" | ");
  const topic = compactText(args.conversationContinuation.activeTopicLabel, 160);
  const kind = args.conversationContinuation.shouldContinue
    ? args.conversationContinuation.kind
    : "";

  return unique(
    [
      topic ? `tema precedente: ${topic}` : null,
      kind ? `seguito: ${kind}` : null,
      context ? `contesto UI: ${context}` : null,
    ],
    3,
  ).join(" | ");
}

function buildPromptBlock(state: Omit<NoraConversationState, "promptBlock">) {
  if (!state.shouldUse) return "";

  return [
    "NORA_CONVERSATION_STATE_V1",
    `- Dominio vivo: ${state.liveDomain}`,
    state.liveGoal ? `- Obiettivo vivo: ${state.liveGoal}` : "",
    state.livePosture ? `- Postura operativa: ${state.livePosture}` : "",
    state.missingData.length
      ? `- Dati mancanti: ${state.missingData.join(", ")}`
      : "",
    state.lastTurnSnapshot
      ? `- Ultimo snapshot breve: ${state.lastTurnSnapshot}`
      : "",
    state.sourceBoundaries.length
      ? `- Confini: ${state.sourceBoundaries.join(" | ")}`
      : "",
    state.shouldBreakForCurrentIntent
      ? "- Precedenza: il messaggio corrente contiene un nuovo intento operativo; non restare agganciata al tema precedente."
      : "- Precedenza: usa questo stato solo se il messaggio corrente e compatibile con il lavoro aperto.",
    "- Regola: questo e stato di lavoro, non memoria stabile e non fonte di verita.",
    "- Regola: dati live, tool reali, tenant e conferme sensibili vincono sempre.",
    "- Regola: se manca un dato, chiedi solo il dato davvero bloccante.",
  ]
    .filter(Boolean)
    .join("\n");
}

export function buildNoraConversationState(args: {
  uiContext?: AssistantUiContext | null;
  intentionCore: NoraIntentionCoreDecision;
  domainWorkingMemory: NoraDomainWorkingMemoryDecision;
  intentionMemory: NoraIntentionMemoryDecision;
  conversationContinuation: NoraConversationContinuationDecision;
}): NoraConversationState {
  const liveDomain = inferDomain(args);
  const liveGoal = inferGoal(args);
  const missingData = unique(
    [
      ...args.intentionCore.missingSlots,
      ...(args.domainWorkingMemory.active?.missingSlots || []),
      ...(args.intentionMemory.active?.missingSlots || []),
    ],
    5,
  );
  const sourceBoundaries = inferSourceBoundaries(args);
  const lastTurnSnapshot = buildLastTurnSnapshot(args) || null;
  const shouldBreakForCurrentIntent =
    args.conversationContinuation.explicitNewIntentBreak ||
    (args.intentionCore.detected &&
      args.intentionCore.domain !== "general" &&
      !args.conversationContinuation.shouldContinue);
  const shouldUse =
    !!liveGoal ||
    liveDomain !== "unknown" ||
    missingData.length > 0 ||
    !!lastTurnSnapshot ||
    sourceBoundaries.length > 0;

  const stateWithoutPrompt: Omit<NoraConversationState, "promptBlock"> = {
    version: "N.conversation_state.1",
    shouldUse,
    liveGoal,
    liveDomain,
    livePosture:
      compactText(args.domainWorkingMemory.active?.posture, 120) || null,
    missingData,
    lastTurnSnapshot,
    shouldBreakForCurrentIntent,
    shouldRespectCurrentIntent: true,
    sourceBoundaries,
    reason: shouldBreakForCurrentIntent
      ? "current_intent_precedence"
      : args.conversationContinuation.shouldContinue
        ? "compatible_conversation_continuation"
        : shouldUse
          ? "live_work_state_available"
          : "no_live_conversation_state",
    summary: [
      liveDomain,
      liveGoal ? `goal:${liveGoal}` : "",
      missingData.length ? `missing:${missingData.join(",")}` : "",
      shouldBreakForCurrentIntent ? "current_intent_wins" : "",
    ]
      .filter(Boolean)
      .join(" | "),
  };

  return {
    ...stateWithoutPrompt,
    promptBlock: buildPromptBlock(stateWithoutPrompt),
  };
}
export function alignNoraConversationStateWithTurnIntent(args: {
  state: NoraConversationState;
  turnIntent: {
    kind: string;
    domain: NoraConversationStateDomain | null;
    actionLabel: string | null;
    breaksContinuity: boolean;
    summary: string;
  };
}): NoraConversationState {
  if (!args.turnIntent.breaksContinuity || !args.turnIntent.domain) {
    return args.state;
  }

  const lastTurnSnapshot = unique(
    [
      args.state.lastTurnSnapshot,
      args.state.liveGoal ? `tema precedente sospeso: ${args.state.liveGoal}` : null,
      `turn intent: ${args.turnIntent.summary}`,
    ],
    3,
  ).join(" | ");

  const stateWithoutPrompt: Omit<NoraConversationState, "promptBlock"> = {
    ...args.state,
    shouldUse: true,
    liveDomain: args.turnIntent.domain,
    liveGoal: compactText(args.turnIntent.actionLabel, 120) || null,
    livePosture: null,
    missingData: [],
    lastTurnSnapshot: lastTurnSnapshot || null,
    shouldBreakForCurrentIntent: true,
    shouldRespectCurrentIntent: true,
    reason: "turn_intent_resolver_precedence",
    summary: [
      args.turnIntent.domain,
      args.turnIntent.actionLabel ? `action:${args.turnIntent.actionLabel}` : "",
      "current_intent_wins",
    ]
      .filter(Boolean)
      .join(" | "),
  };

  return {
    ...stateWithoutPrompt,
    promptBlock: buildPromptBlock(stateWithoutPrompt),
  };
}
