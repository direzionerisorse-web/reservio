import { buildNoraTurnIntentResolver } from "./assistant_nora_turn_intent_resolver";
import type { NoraTurnIntentKind } from "./assistant_nora_turn_intent_resolver";
import type { ParsedIntent } from "./2_nlp_and_parsing";
import type { NoraConversationContinuationDecision } from "./assistant_conversation_continuity";
import type { NoraDirectUserCommandDecision } from "./assistant_nora_direct_user_command";
import type { NoraConversationState } from "./assistant_nora_conversation_state";
import type { NoraIntentionCoreDecision } from "./assistant_nora_intention_core";

type RehearsalResult = {
  shouldUse: true;
  verdict: "pass" | "warning";
  version: "N.turn_intent.resolver.rehearsal.1";
  checkedCases: string[];
  warnings: string[];
  summary: string;
};

function direct(
  overrides?: Partial<NoraDirectUserCommandDecision>,
): NoraDirectUserCommandDecision {
  return {
    detected: false,
    kind: null,
    answer: "",
    action: { type: "none" },
    recipientName: null,
    phone: null,
    needsContactLookup: false,
    sourceUserMessage: null,
    reason: "no_direct_command",
    promptBlock: "",
    ...overrides,
  };
}

function continuation(
  overrides?: Partial<NoraConversationContinuationDecision>,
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

function state(overrides?: Partial<NoraConversationState>): NoraConversationState {
  return {
    version: "N.conversation_state.1",
    shouldUse: true,
    liveGoal: "preparare preventivo evento",
    liveDomain: "general",
    livePosture: null,
    missingData: [],
    lastTurnSnapshot: "tema precedente: evento e preventivo",
    shouldBreakForCurrentIntent: false,
    shouldRespectCurrentIntent: true,
    sourceBoundaries: [],
    promptBlock: "NORA_CONVERSATION_STATE_V1",
    reason: "rehearsal",
    summary: "rehearsal",
    ...overrides,
  };
}

function core(overrides?: Partial<NoraIntentionCoreDecision>): NoraIntentionCoreDecision {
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
    nextAction: "rispondi",
    reason: "rehearsal",
    promptBlock: "",
    ...overrides,
  };
}

const cases: Array<{
  id: string;
  message: string;
  expectedKind: NoraTurnIntentKind;
  expectedBreak: boolean;
  expectedDomain?: NoraConversationState["liveDomain"];
  parsed?: Partial<ParsedIntent>;
  direct?: Partial<NoraDirectUserCommandDecision>;
  continuation?: Partial<NoraConversationContinuationDecision>;
  state?: Partial<NoraConversationState>;
  core?: Partial<NoraIntentionCoreDecision>;
  activeFlowType?: string | null;
}> = [
  {
    id: "no_show_beats_correction",
    message: "segna no show Rossi",
    expectedKind: "explicit_operational_command",
    expectedBreak: true,
    continuation: { kind: "correction", shouldContinue: true },
  },
  {
    id: "staff_presence_beats_reservation_context",
    message: "mi segni presente oggi William, dalle 17 alle 02",
    expectedKind: "explicit_operational_command",
    expectedBreak: true,
    state: { liveDomain: "reservations" },
  },
  {
    id: "navigation_beats_recent_event_thread",
    message: "apri clienti",
    expectedKind: "explicit_navigation",
    expectedBreak: true,
    expectedDomain: "customers",
    parsed: { type: "open_section", targetSection: "customers" } as Partial<ParsedIntent>,
    continuation: { shouldContinue: true, kind: "customer_version" },
  },
  {
    id: "address_book_followup_is_operational_command",
    message: "prendilo dalla rubrica",
    expectedKind: "explicit_operational_command",
    expectedBreak: true,
    direct: {
      detected: true,
      kind: "open_whatsapp",
      needsContactLookup: true,
      reason: "address_book_lookup_requested",
    },
  },
  {
    id: "customer_version_keeps_topic",
    message: "versione cliente",
    expectedKind: "continuation_or_transformation",
    expectedBreak: false,
    continuation: {
      shouldContinue: true,
      kind: "customer_version",
      activeTopicLabel: "evento e preventivo",
    },
  },
  {
    id: "strong_current_domain_breaks_previous_topic",
    message: "fammi un menu degustazione con food cost",
    expectedKind: "strong_domain_signal",
    expectedBreak: true,
    state: { liveDomain: "restaurant_operations", shouldBreakForCurrentIntent: true },
    core: {
      detected: true,
      kind: "food_cost",
      domain: "food_cost_menu",
      goalLabel: "preparare menu degustazione con food cost",
      reason: "food_cost_menu_signal",
    },
  },
];

export function buildNoraTurnIntentResolverRehearsal(): RehearsalResult {
  const warnings: string[] = [];

  for (const item of cases) {
    const result = buildNoraTurnIntentResolver({
      userMessage: item.message,
      parsed: item.parsed as ParsedIntent | undefined,
      directUserCommand: direct(item.direct),
      conversationContinuation: continuation(item.continuation),
      conversationState: state(item.state),
      intentionCore: core(item.core),
      activeFlowType: item.activeFlowType,
    });

    if (result.kind !== item.expectedKind) {
      warnings.push(`${item.id}:expected_${item.expectedKind}_got_${result.kind}`);
    }
    if (result.breaksContinuity !== item.expectedBreak) {
      warnings.push(`${item.id}:break_${result.breaksContinuity}`);
    }
    if (item.expectedDomain && result.domain !== item.expectedDomain) {
      warnings.push(`${item.id}:expected_domain_${item.expectedDomain}_got_${result.domain}`);
    }
  }

  return {
    shouldUse: true,
    verdict: warnings.length ? "warning" : "pass",
    version: "N.turn_intent.resolver.rehearsal.1",
    checkedCases: cases.map((item) => item.id),
    warnings,
    summary: warnings.length
      ? `Turn intent resolver warnings: ${warnings.join(", ")}`
      : "Turn Intent Resolver applica una precedenza unica tra comandi, navigazione, correzione, dominio forte e continuita.",
  };
}
