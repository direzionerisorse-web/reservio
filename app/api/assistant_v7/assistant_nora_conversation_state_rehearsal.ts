import type { AssistantUiContext } from "./assistant_nora_prompt";
import type { NoraConversationContinuationDecision } from "./assistant_conversation_continuity";
import type { NoraDomainWorkingMemoryDecision } from "./assistant_nora_domain_working_memory";
import type { NoraIntentionCoreDecision } from "./assistant_nora_intention_core";
import type { NoraIntentionMemoryDecision } from "./assistant_nora_intention_memory";
import {
  alignNoraConversationStateWithTurnIntent,
  buildNoraConversationState,
} from "./assistant_nora_conversation_state";

type RehearsalResult = {
  shouldUse: boolean;
  verdict: "pass" | "warning" | "off";
  version: "N.conversation_state.rehearsal.1";
  checkedCases: string[];
  warnings: string[];
  summary: string;
};

function core(
  overrides: Partial<NoraIntentionCoreDecision>,
): NoraIntentionCoreDecision {
  return {
    detected: false,
    kind: "unknown",
    domain: "general",
    goalLabel: "",
    sourceUserMessage: "",
    shouldReachModel: true,
    shouldProtectFromLocalDetours: false,
    needsSources: false,
    regulated: false,
    missingSlots: [],
    nextAction: "rispondi al messaggio corrente",
    reason: "rehearsal",
    promptBlock: "",
    ...overrides,
  };
}

function domainMemory(
  active: NoraDomainWorkingMemoryDecision["active"],
): NoraDomainWorkingMemoryDecision {
  return {
    active,
    promptBlock: active ? "NORA_DOMAIN_WORKING_MEMORY_V1" : "",
    reason: active ? "rehearsal_active" : "rehearsal_empty",
  };
}

function intentionMemory(
  active: NoraIntentionMemoryDecision["active"],
): NoraIntentionMemoryDecision {
  return {
    active,
    syntheticPreviousUserMessage: null,
    promptBlock: active ? "NORA_INTENTION_MEMORY_V1" : "",
    reason: active ? "rehearsal_active" : "rehearsal_empty",
  };
}

function continuation(
  overrides: Partial<NoraConversationContinuationDecision>,
): NoraConversationContinuationDecision {
  return {
    shouldContinue: false,
    confidence: "low",
    kind: "unknown",
    activeTopicLabel: null,
    explicitNewIntentBreak: false,
    protectedFromSetup: false,
    protectedFromNavigation: false,
    promptBlock: "",
    suggestedLocalAnswer: null,
    reasons: [],
    ...overrides,
  };
}

function ui(pathname: string): AssistantUiContext {
  return {
    source: "widget",
    pathname,
    pageKey: pathname.split("/").filter(Boolean).at(-1) || "home",
    moduleKey: "admin",
    inputMode: "text",
  };
}

const now = new Date().toISOString();

export function buildNoraConversationStateRehearsal(): RehearsalResult {
  const warnings: string[] = [];

  const staffBreak = buildNoraConversationState({
    uiContext: ui("/admin/reservations"),
    intentionCore: core({
      detected: true,
      kind: "system_action",
      domain: "staff",
      goalLabel: "segnare William presente oggi dalle 17 alle 02",
      sourceUserMessage: "mi segni presente oggi William, dalle 17 alle 02",
    }),
    domainWorkingMemory: domainMemory({
      domain: "reservations",
      kind: "operational_advice",
      posture: "system_operator",
      goalLabels: ["completare nuova prenotazione"],
      sourceSignals: [],
      missingSlots: ["phone"],
      regulated: false,
      needsSources: false,
      answerShape: ["chiedi il dato mancante"],
      lastUserMessage: "mi aggiungi William presente oggi",
      createdAt: now,
      updatedAt: now,
      expiresAt: Date.now() + 60000,
    }),
    intentionMemory: intentionMemory(null),
    conversationContinuation: continuation({
      activeTopicLabel: "prenotazione guidata",
      explicitNewIntentBreak: true,
      reasons: ["staff_command_breaks_reservation_flow"],
    }),
  });
  if (staffBreak.liveDomain !== "staff") warnings.push("staff_break_domain");
  if (!staffBreak.shouldBreakForCurrentIntent) warnings.push("staff_break_missing");
  if (!staffBreak.promptBlock.includes("messaggio corrente contiene un nuovo intento")) {
    warnings.push("staff_break_prompt_precedence");
  }

  const followUp = buildNoraConversationState({
    uiContext: ui("/admin/customers"),
    intentionCore: core({ sourceUserMessage: "prendilo dalla rubrica" }),
    domainWorkingMemory: domainMemory(null),
    intentionMemory: intentionMemory({
      kind: "open_whatsapp",
      domain: "customers",
      goalLabel: "aprire WhatsApp per Rossi",
      recipientName: "Rossi",
      sourceUserMessage: "manda un WhatsApp a Rossi",
      missingSlots: ["phone"],
      nextAction: "lookup_contact",
      reason: "rehearsal",
      createdAt: now,
      updatedAt: now,
      expiresAt: Date.now() + 60000,
    }),
    conversationContinuation: continuation({
      shouldContinue: true,
      confidence: "high",
      kind: "content_refinement",
      activeTopicLabel: "WhatsApp a Rossi",
    }),
  });
  if (followUp.liveDomain !== "customers") warnings.push("followup_domain");
  if (followUp.shouldBreakForCurrentIntent) warnings.push("followup_wrong_break");
  if (!followUp.missingData.includes("phone")) warnings.push("followup_missing_phone");

  const haccp = buildNoraConversationState({
    uiContext: ui("/admin/haccp"),
    intentionCore: core({
      detected: true,
      kind: "regulated_guidance",
      domain: "haccp_food_safety",
      goalLabel: "controllare una procedura HACCP",
      sourceUserMessage: "verifica HACCP temperature",
      needsSources: true,
      regulated: true,
    }),
    domainWorkingMemory: domainMemory(null),
    intentionMemory: intentionMemory(null),
    conversationContinuation: continuation({}),
  });
  if (!haccp.sourceBoundaries.length) warnings.push("haccp_boundaries_missing");
  if (!haccp.promptBlock.includes("fonti solo se realmente disponibili")) {
    warnings.push("haccp_prompt_sources_missing");
  }


  const staleEventState = buildNoraConversationState({
    uiContext: ui("/admin/events"),
    intentionCore: core({ sourceUserMessage: "apri clienti" }),
    domainWorkingMemory: domainMemory({
      domain: "restaurant_operations",
      kind: "operational_advice",
      posture: "system_operator",
      goalLabels: ["preparare preventivo evento"],
      sourceSignals: [],
      missingSlots: [],
      regulated: false,
      needsSources: false,
      answerShape: ["continua evento"],
      lastUserMessage: "versione cliente",
      createdAt: now,
      updatedAt: now,
      expiresAt: Date.now() + 60000,
    }),
    intentionMemory: intentionMemory(null),
    conversationContinuation: continuation({
      shouldContinue: true,
      confidence: "high",
      kind: "customer_version",
      activeTopicLabel: "evento e preventivo",
    }),
  });
  const navigationBreakAligned = alignNoraConversationStateWithTurnIntent({
    state: staleEventState,
    turnIntent: {
      kind: "explicit_navigation",
      domain: "customers",
      actionLabel: "customers",
      breaksContinuity: true,
      summary: "turn_intent:explicit_navigation|domain:customers|action:customers|breaks_continuity",
    },
  });
  if (navigationBreakAligned.liveDomain !== "customers") {
    warnings.push("navigation_break_domain_not_aligned");
  }
  if (!navigationBreakAligned.shouldBreakForCurrentIntent) {
    warnings.push("navigation_break_precedence_missing");
  }
  if (!navigationBreakAligned.promptBlock.includes("Dominio vivo: customers")) {
    warnings.push("navigation_break_prompt_domain_missing");
  }

  const checkedCases = [
    "staff_presence_breaks_reservation_context",
    "address_book_followup_keeps_live_goal",
    "regulated_domain_keeps_source_boundaries",
    "navigation_break_aligns_state_to_turn_intent",
  ];

  return {
    shouldUse: true,
    verdict: warnings.length ? "warning" : "pass",
    version: "N.conversation_state.rehearsal.1",
    checkedCases,
    warnings,
    summary: warnings.length
      ? `conversation_state warnings: ${warnings.join(", ")}`
      : "Conversation State consolida dominio, obiettivo, dati mancanti e snapshot senza bloccare nuovi intenti espliciti.",
  };
}
