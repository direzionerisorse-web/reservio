// app/api/assistant_v7/assistant_brain_core.ts
// Nora Brain Foundation V1
// Primo layer centrale di decisione proprietaria Nora.
// Non sostituisce ancora tutti i router esistenti,
// ma fornisce una decisione unica e leggibile da usare come regia del turno.

import type { ParsedIntent } from "./2_nlp_and_parsing";
import type { AssistantUiContext } from "./assistant_nora_prompt";
import type { NoraOperationalSignals } from "./assistant_operational_signals";
import {
  isOperationalLocalIntent,
  isOperationalSituationalQuestion,
  isProceduralIntent,
} from "./assistant_operational_context";
import {
  resolveOperationalKnowledgePriority,
  type OperationalKnowledgePriority,
} from "./assistant_operational_priority";
import { isReservationIntentForDeterministicRouting } from "./assistant_operational_router";
import { detectReservationHardOverride } from "./assistant_reservation_hard_override";

export type NoraBrainLane =
  | "reservation"
  | "local_operational"
  | "director_operational"
  | "memory_continuity"
  | "docs_help"
  | "general";

export type NoraBrainDecisionType =
  | "reservation_flow_continuation"
  | "reservation_intent"
  | "operational_situational"
  | "director_overview"
  | "memory_continuity"
  | "procedural_docs"
  | "generic";

export type NoraBrainDecision = {
  decisionType: NoraBrainDecisionType;
  lane: NoraBrainLane;
  operationalPriority: OperationalKnowledgePriority | null;
  operationalSituationalQuestion: boolean;
  shouldRespectActiveFlow: boolean;
  shouldSuppressReservationDominance: boolean;
  shouldPreferOperationalReply: boolean;
  primaryReason: string;
  reasonFlags: string[];
};

function normalizeUserMessage(userMessage: string) {
  return String(userMessage || "").trim().toLowerCase();
}

function hasReservationDraftPatch(parsed: ParsedIntent) {
  return (
    !!parsed?.reservationDraft &&
    typeof parsed.reservationDraft === "object" &&
    Object.keys(parsed.reservationDraft).length > 0
  );
}

function isReservationFlowType(activeFlowType: string) {
  return (
    activeFlowType === "create_reservation" ||
    activeFlowType === "confirm_reservation_update" ||
    activeFlowType === "confirm_reservation_cancel" ||
    activeFlowType === "select_reservation_to_modify" ||
    activeFlowType === "select_reservation_to_cancel" ||
    activeFlowType === "confirm_duplicate_reservation_create" ||
    activeFlowType.includes("reservation")
  );
}

function isStaffPlanningFlowType(activeFlowType: string) {
  return activeFlowType === "staff_planning";
}

function isOnStaffSchedule(uiContext?: AssistantUiContext | null) {
  const pathname = String(uiContext?.pathname || "").trim().toLowerCase();
  const pageKey = String(uiContext?.pageKey || "").trim().toLowerCase();
  const moduleKey = String(uiContext?.moduleKey || "").trim().toLowerCase();

  return (
    pathname.includes("/admin/staff/schedule") ||
    pageKey === "admin__staff__schedule" ||
    moduleKey === "staff_schedule"
  );
}

function looksLikeStrongStaffPlanningContinuation(args: {
  userMessage: string;
  activeFlowType: string;
  uiContext?: AssistantUiContext | null;
}) {
  const msg = normalizeUserMessage(args.userMessage);
  if (!msg) return false;

  const hasStaffingContext =
    isStaffPlanningFlowType(args.activeFlowType) || isOnStaffSchedule(args.uiContext);

  if (!hasStaffingContext) return false;

  const staffingDomain =
    /\b(turni|turno|staff|squadra|copertura|reparto|cucina|sala|bar|accoglienza|ruoli|persone)\b/.test(
      msg,
    ) ||
    /\b\d{1,2}\s*-\s*\d{1,2}\b/.test(msg) ||
    /\bdalle?\s+\d{1,2}(?::\d{2})?\s+(?:alle?|a)\s+\d{1,2}(?::\d{2})?\b/.test(msg);

  const repairOrExecution =
    /^\s*(anzi\b|no intendevo\b|non\b|ok\b|vai\b|procedi\b|preparali\b|impostali\b|falli\b)/i.test(
      msg,
    ) ||
    /\bcambia(re|mo)? reparto\b/.test(msg) ||
    /\bper tutti quell[io] della\b/.test(msg) ||
    /\bpreparali per\b/.test(msg) ||
    /\bcrea i turni\b/.test(msg) ||
    /\bfai i turni\b/.test(msg);

  return staffingDomain || repairOrExecution;
}

function looksLikeReservationCorrectionOrFollowUp(
  parsed: ParsedIntent,
  userMessage: string,
) {
  const msg = normalizeUserMessage(userMessage);

  const correctionLike =
    /^\s*(non\b|anzi\b|correggo\b|no aspetta\b|aspetta\b)/i.test(msg) ||
    msg === "sì" ||
    msg === "si" ||
    msg === "ok" ||
    msg === "confermo" ||
    msg === "procedi" ||
    msg === "vai" ||
    msg === "annulla" ||
    msg === "cancella" ||
    msg === "la prima" ||
    msg === "la seconda" ||
    msg === "la terza" ||
    /^\d+$/.test(msg);

  return hasReservationDraftPatch(parsed) || correctionLike;
}

function looksLikeExplicitNavigationRequest(userMessage: string) {
  const msg = normalizeUserMessage(userMessage);

  if (!msg) return false;

  return /\b(apri|aprimi|vai|portami|mostrami|fammi vedere|entra|naviga)\b/.test(
    msg,
  );
}

function looksLikeStrongSituationalOperationalRequest(userMessage: string) {
  const msg = normalizeUserMessage(userMessage);

  if (!msg) return false;

  const situationalPatterns = [
    /\bcosa devo fare adesso\b/,
    /\bqual[’']?e la prossima cosa utile\b/,
    /\bqual[’']?e la criticit[aà]\b/,
    /\bdove serve attenzione\b/,
    /\bcosa manca\b/,
    /\bcosa controllare\b/,
    /\bcosa devo controllare\b/,
    /\bdove intervenire\b/,
    /\bcome siamo messi\b/,
    /\bdove siamo scoperti\b/,
    /\bche devo fare qui\b/,
    /\bcosa fare qui\b/,
    /\bin questa pagina\b/,
    /\bqui\b/,
    /\badesso\b/,
    /\bora\b/,
    /\boggi\b/,
  ];

  return situationalPatterns.some((pattern) => pattern.test(msg));
}

function pushOperationalSignalReasonFlags(
  reasonFlags: string[],
  operationalSignals?: NoraOperationalSignals | null,
) {
  if (!operationalSignals) return;

  if (operationalSignals.serviceLoad === "busy") {
    reasonFlags.push("service_load_busy");
  } else if (operationalSignals.serviceLoad === "critical") {
    reasonFlags.push("service_load_critical");
  }

  if (
    operationalSignals.areaPressure.some(
      (area) => area.level === "high" || area.level === "medium",
    )
  ) {
    reasonFlags.push("area_pressure_present");
  }

  if (operationalSignals.areaPressure.some((area) => area.level === "high")) {
    reasonFlags.push("area_pressure_high");
  }

  if (
    operationalSignals.waitingPressure === "medium" ||
    operationalSignals.waitingPressure === "high"
  ) {
    reasonFlags.push("waiting_pressure_present");
  }

  if (
    operationalSignals.specialNotesPressure === "medium" ||
    operationalSignals.specialNotesPressure === "high"
  ) {
    reasonFlags.push("special_notes_pressure_present");
  }

  if (operationalSignals.openIssues.length > 0) {
    reasonFlags.push("open_issues_present");
  }
}

export function decideNoraBrainDecision(args: {
  parsed: ParsedIntent;
  userMessage: string;
  uiContext?: AssistantUiContext | null;
  activeFlowType?: string | null;
  operationalSignals?: NoraOperationalSignals | null;
  clientRecentTurn?: {
    lastModuleKey?: string;
    lastPageKey?: string;
    currentIntent?: string;
    currentPriority?: string;
    lastMicroGoal?: string;
    lastRecommendedNextStep?: string;
  } | null;
  clientOperationalSnapshot?: {
    flowType?: string;
    agendaKind?: string;
    agendaTopic?: string;
    taskKind?: string;
    taskDomain?: string;
    motionState?: string;
    motionTurns?: number;
    currentStep?: string;
    nextUsefulAction?: string;
    primaryPendingQuestion?: string;
    protectedDomains?: string[];
    constraintLabels?: string[];
    timeframe?: string;
    serviceMoment?: string;
    reservationFocus?: string;
    department?: string;
    setupScope?: string;
    riskLabel?: string;
  } | null;
}): NoraBrainDecision {
  const parsed = args.parsed;
  const userMessage = String(args.userMessage || "");
  const uiContext = args.uiContext ?? null;
  const activeFlowType = String(args.activeFlowType || "")
    .trim()
    .toLowerCase();
  const operationalSignals = args.operationalSignals ?? null;

  const reasonFlags: string[] = [];

  const operationalSituationalQuestion = isOperationalSituationalQuestion(
    parsed,
    userMessage,
    uiContext,
  );

  const operationalPriorityDecision = resolveOperationalKnowledgePriority({
    parsed,
    userMessage,
    uiContext,
    clientRecentTurn: args.clientRecentTurn ?? null,
    clientOperationalSnapshot: args.clientOperationalSnapshot ?? null,
  });

  const isOperationalLocal = isOperationalLocalIntent(
    parsed,
    userMessage,
    uiContext,
  );

  const isProcedural = isProceduralIntent(parsed, userMessage, uiContext);

  const reservationIntent = isReservationIntentForDeterministicRouting(
    parsed,
    userMessage,
  );
  const reservationHardOverride = detectReservationHardOverride({
    userMessage,
    parsed,
  });

  const hasActiveReservationFlow = isReservationFlowType(activeFlowType);
  const reservationFollowUpLike = looksLikeReservationCorrectionOrFollowUp(
    parsed,
    userMessage,
  );
  const explicitNavigationRequest = looksLikeExplicitNavigationRequest(
    userMessage,
  );
  const strongSituationalOperationalRequest =
    looksLikeStrongSituationalOperationalRequest(userMessage);
  const strongStaffPlanningContinuation = looksLikeStrongStaffPlanningContinuation({
    userMessage,
    activeFlowType,
    uiContext,
  });

  const shouldForceOperationalOverProcedural =
    isOperationalLocal || operationalSituationalQuestion;

  pushOperationalSignalReasonFlags(reasonFlags, operationalSignals);

  if (hasActiveReservationFlow) {
    reasonFlags.push("active_reservation_flow_present");
  }

  if (explicitNavigationRequest) {
    reasonFlags.push("explicit_navigation_request");
  }

  if (strongSituationalOperationalRequest) {
    reasonFlags.push("strong_situational_operational_request");
  }

  if (strongStaffPlanningContinuation) {
    reasonFlags.push("strong_staff_planning_continuation");
  }

  if (isOperationalLocal) {
    reasonFlags.push("operational_local_detected");
  }

  if (isProcedural) {
    reasonFlags.push("procedural_detected");
  }

  if (shouldForceOperationalOverProcedural && isProcedural) {
    reasonFlags.push("procedural_subordinated_to_operational_context");
  }

  if (strongStaffPlanningContinuation) {
    if (hasActiveReservationFlow) {
      reasonFlags.push("suppresses_active_reservation_dominance");
    }

    return {
      decisionType: "memory_continuity",
      lane: "memory_continuity",
      operationalPriority: operationalPriorityDecision.priority,
      operationalSituationalQuestion: false,
      shouldRespectActiveFlow: isStaffPlanningFlowType(activeFlowType),
      shouldSuppressReservationDominance: true,
      shouldPreferOperationalReply: true,
      primaryReason: "staff_planning_task_shield",
      reasonFlags,
    };
  }

  const shouldSituationallyOverrideReservationFlow =
    operationalSituationalQuestion &&
    strongSituationalOperationalRequest &&
    !reservationFollowUpLike;

  if (shouldSituationallyOverrideReservationFlow) {
    reasonFlags.push("operational_situational_question");
    reasonFlags.push("situational_arbitration_wins");

    if (hasActiveReservationFlow) {
      reasonFlags.push("suppresses_active_reservation_dominance");
    }

    if (explicitNavigationRequest) {
      reasonFlags.push("navigation_request_subordinated_to_operational_need");
    }

    if (operationalPriorityDecision.priority === "director_first") {
      reasonFlags.push("director_priority");
      return {
        decisionType: "director_overview",
        lane: "director_operational",
        operationalPriority: operationalPriorityDecision.priority,
        operationalSituationalQuestion: true,
        shouldRespectActiveFlow: false,
        shouldSuppressReservationDominance: true,
        shouldPreferOperationalReply: true,
        primaryReason: hasActiveReservationFlow
          ? "situational_question_overrides_active_reservation_flow"
          : "situational_question_prefers_director_operational_view",
        reasonFlags,
      };
    }

    reasonFlags.push("local_operational_priority");
    return {
      decisionType: "operational_situational",
      lane: "local_operational",
      operationalPriority: operationalPriorityDecision.priority,
      operationalSituationalQuestion: true,
      shouldRespectActiveFlow: false,
      shouldSuppressReservationDominance: true,
      shouldPreferOperationalReply: true,
      primaryReason: hasActiveReservationFlow
        ? "situational_question_overrides_active_reservation_flow"
        : operationalSignals
          ? "situational_question_prefers_local_operational_view_with_live_signals"
          : "situational_question_prefers_local_operational_view",
      reasonFlags,
    };
  }

  if (hasActiveReservationFlow && reservationFollowUpLike) {
    reasonFlags.push("active_reservation_flow");
    reasonFlags.push("reservation_followup_like");
    return {
      decisionType: "reservation_flow_continuation",
      lane: "reservation",
      operationalPriority: operationalPriorityDecision.priority,
      operationalSituationalQuestion: false,
      shouldRespectActiveFlow: true,
      shouldSuppressReservationDominance: false,
      shouldPreferOperationalReply: false,
      primaryReason: "active_reservation_flow_should_continue",
      reasonFlags,
    };
  }

  if (reservationHardOverride.shouldOverride) {
    reasonFlags.push("reservation_hard_override");
    reasonFlags.push(`reservation_hard_override_reason:${reservationHardOverride.reason}`);
    if (reservationHardOverride.kind) {
      reasonFlags.push(`reservation_hard_override_kind:${reservationHardOverride.kind}`);
    }

    return {
      decisionType: "reservation_intent",
      lane: "reservation",
      operationalPriority: operationalPriorityDecision.priority,
      operationalSituationalQuestion: false,
      shouldRespectActiveFlow: false,
      shouldSuppressReservationDominance: false,
      shouldPreferOperationalReply: false,
      primaryReason: "explicit_reservation_intent_overrides_situational_lane",
      reasonFlags,
    };
  }

  if (operationalSituationalQuestion) {
    reasonFlags.push("operational_situational_question");

    if (hasActiveReservationFlow) {
      reasonFlags.push("suppresses_active_reservation_dominance");
    }

    if (explicitNavigationRequest) {
      reasonFlags.push("navigation_request_subordinated_to_operational_need");
    }

    if (operationalPriorityDecision.priority === "director_first") {
      reasonFlags.push("director_priority");
      return {
        decisionType: "director_overview",
        lane: "director_operational",
        operationalPriority: operationalPriorityDecision.priority,
        operationalSituationalQuestion: true,
        shouldRespectActiveFlow: false,
        shouldSuppressReservationDominance: true,
        shouldPreferOperationalReply: true,
        primaryReason: hasActiveReservationFlow
          ? "situational_question_overrides_active_reservation_flow"
          : "situational_question_prefers_director_operational_view",
        reasonFlags,
      };
    }

    reasonFlags.push("local_operational_priority");
    return {
      decisionType: "operational_situational",
      lane: "local_operational",
      operationalPriority: operationalPriorityDecision.priority,
      operationalSituationalQuestion: true,
      shouldRespectActiveFlow: false,
      shouldSuppressReservationDominance: true,
      shouldPreferOperationalReply: true,
      primaryReason: hasActiveReservationFlow
        ? "situational_question_overrides_active_reservation_flow"
        : operationalSignals
          ? "situational_question_prefers_local_operational_view_with_live_signals"
          : "situational_question_prefers_local_operational_view",
      reasonFlags,
    };
  }

  if (reservationIntent) {
    reasonFlags.push("reservation_intent");
    return {
      decisionType: "reservation_intent",
      lane: "reservation",
      operationalPriority: operationalPriorityDecision.priority,
      operationalSituationalQuestion: false,
      shouldRespectActiveFlow: false,
      shouldSuppressReservationDominance: false,
      shouldPreferOperationalReply: false,
      primaryReason: "reservation_request_detected",
      reasonFlags,
    };
  }

  if (operationalPriorityDecision.priority === "memory_first") {
    reasonFlags.push("memory_continuity");
    return {
      decisionType: "memory_continuity",
      lane: "memory_continuity",
      operationalPriority: operationalPriorityDecision.priority,
      operationalSituationalQuestion: false,
      shouldRespectActiveFlow: false,
      shouldSuppressReservationDominance: false,
      shouldPreferOperationalReply: true,
      primaryReason: "memory_continuity_priority",
      reasonFlags,
    };
  }

  if (operationalPriorityDecision.priority === "director_first") {
    reasonFlags.push("director_overview");
    return {
      decisionType: "director_overview",
      lane: "director_operational",
      operationalPriority: operationalPriorityDecision.priority,
      operationalSituationalQuestion: false,
      shouldRespectActiveFlow: false,
      shouldSuppressReservationDominance: false,
      shouldPreferOperationalReply: true,
      primaryReason: "director_operational_priority",
      reasonFlags,
    };
  }

  if (isOperationalLocal) {
    reasonFlags.push("local_operational");
    return {
      decisionType: "operational_situational",
      lane: "local_operational",
      operationalPriority: operationalPriorityDecision.priority,
      operationalSituationalQuestion: false,
      shouldRespectActiveFlow: false,
      shouldSuppressReservationDominance: false,
      shouldPreferOperationalReply: true,
      primaryReason: operationalSignals
        ? "local_operational_context_is_enough_with_live_signals"
        : "local_operational_context_is_enough",
      reasonFlags,
    };
  }

  if (isProcedural) {
    reasonFlags.push("procedural_docs");
    return {
      decisionType: "procedural_docs",
      lane: "docs_help",
      operationalPriority: operationalPriorityDecision.priority,
      operationalSituationalQuestion: false,
      shouldRespectActiveFlow: false,
      shouldSuppressReservationDominance: false,
      shouldPreferOperationalReply: false,
      primaryReason: "procedural_or_docs_request",
      reasonFlags,
    };
  }

  if (explicitNavigationRequest) {
    reasonFlags.push("generic_navigation_without_stronger_operational_need");
  }

  reasonFlags.push("generic_fallback");
  return {
    decisionType: "generic",
    lane: "general",
    operationalPriority: operationalPriorityDecision.priority,
    operationalSituationalQuestion: false,
    shouldRespectActiveFlow: false,
    shouldSuppressReservationDominance: false,
    shouldPreferOperationalReply: false,
    primaryReason: "generic_fallback",
    reasonFlags,
  };
}
