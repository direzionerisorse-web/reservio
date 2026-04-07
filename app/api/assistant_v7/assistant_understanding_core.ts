import type { ParsedIntent } from "./2_nlp_and_parsing";
import type { ActiveFlow } from "./1_core";
import type { AssistantUiContext } from "./assistant_nora_prompt";
import { detectGuidanceDistressIntent } from "./assistant_guidance_distress";
import {
  detectLocalHowToBlocker,
  detectRepairRecoveryIntent,
} from "./assistant_repair_recovery";
import { buildThreadLockDecision } from "./assistant_thread_lock";
import { detectUnderstandingGap } from "./assistant_understanding_clarification";
import { isReservationIntentForDeterministicRouting } from "./assistant_operational_router";

export type UnderstandingTopic =
  | "staff"
  | "reservations"
  | "service"
  | "operations"
  | "unknown";

export type UnderstandingStateKind =
  | "reservation_action"
  | "local_blocker"
  | "local_howto"
  | "repair_needed"
  | "guided_help"
  | "overview_request"
  | "ambiguous_request"
  | "needs_clarification"
  | "understood_action";

export type UnderstandingConfidence = "high" | "medium" | "low";

export type UnderstandingState = {
  kind: UnderstandingStateKind;
  confidence: UnderstandingConfidence;
  topic: UnderstandingTopic;
  needsClarification: boolean;
  keepTopicSticky: boolean;
  reason: string;
};

function normalizeUnderstandingCoreText(input: unknown) {
  return String(input || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function inferTopic(text: string): UnderstandingTopic {
  if (/\bstaff\b|\bsquadra\b|\bdipendent/i.test(text) || /\bcamerier/i.test(text)) {
    return "staff";
  }
  if (/\bprenot/i.test(text) || /\bcliente\b/.test(text) || /\btavol/i.test(text)) {
    return "reservations";
  }
  if (
    /\bservizio\b|\bturno\b|\bsala\b|\bcucina\b|\bhaccp\b|\bbriefing\b|\bdebrief\b/.test(
      text,
    )
  ) {
    return "service";
  }
  if (
    /\boperativ/i.test(text) ||
    /\bblocco operativo\b/.test(text) ||
    /\bmodulo\b/.test(text)
  ) {
    return "operations";
  }
  return "unknown";
}

function isStickyLocalHowToFollowUp(text: string, topic: UnderstandingTopic) {
  if (topic === "unknown") return false;

  return (
    /\bguidami\b/.test(text) ||
    /\baiutami\b/.test(text) ||
    /\bmi guidi\b/.test(text) ||
    /\bdal primo click\b/.test(text) ||
    /\bte l ho gia detto\b/.test(text) ||
    /\bda li\b/.test(text)
  );
}

export function buildUnderstandingState(args: {
  userMessage: string;
  previousUserMessage?: string | null;
  parsed?: ParsedIntent | null;
  uiContext?: AssistantUiContext | null;
  activeFlowType?: string | null;
  activeFlow?: ActiveFlow | null;
}): UnderstandingState {
  const currentText = normalizeUnderstandingCoreText(args.userMessage);
  const previousText = normalizeUnderstandingCoreText(args.previousUserMessage);
  const mergedText = [currentText, previousText].filter(Boolean).join(" ");
  const parsedType = String(args.parsed?.type || "").trim().toLowerCase();

  const topic = inferTopic(mergedText || currentText);
  const repairNeeded = detectRepairRecoveryIntent(currentText);
  const localBlocker = detectLocalHowToBlocker(currentText);
  const guidanceHelp = detectGuidanceDistressIntent(currentText);
  const understandingGap = detectUnderstandingGap({
    userMessage: currentText,
    parsed: args.parsed,
    uiContext: args.uiContext,
  });
  const threadLock = buildThreadLockDecision({
    userMessage: currentText,
    previousUserMessage: previousText,
    parsed: args.parsed,
    uiContext: args.uiContext,
    activeFlow:
      args.activeFlow ||
      (args.activeFlowType
        ? ({ type: args.activeFlowType, step: 1, data: {} } as ActiveFlow)
        : null),
  });

  const metaRelationalRepair =
    /\bsenza incazzarti\b/.test(currentText) ||
    /\bperche inventi\b/.test(currentText) ||
    /\bconosci solo questi termini\b/.test(currentText) ||
    /\bmi stai rispondendo altro\b/.test(currentText);

  if (isReservationIntentForDeterministicRouting(args.parsed as ParsedIntent, currentText)) {
    return {
      kind: "reservation_action",
      confidence: "high",
      topic: "reservations",
      needsClarification: false,
      keepTopicSticky: false,
      reason: "deterministic_reservation_action",
    };
  }

  if (localBlocker.detected) {
    return {
      kind: "local_blocker",
      confidence: "high",
      topic,
      needsClarification: false,
      keepTopicSticky: true,
      reason: localBlocker.reason,
    };
  }

  if (repairNeeded.detected || metaRelationalRepair) {
    return {
      kind: "repair_needed",
      confidence: "medium",
      topic,
      needsClarification: true,
      keepTopicSticky: true,
      reason: repairNeeded.detected
        ? repairNeeded.reason
        : "meta_relational_repair_signal_detected",
    };
  }

  if (threadLock.detected) {
    return {
      kind:
        threadLock.kind === "draft_locked_reservation_followup"
          ? "reservation_action"
          : threadLock.kind === "topic_locked_staff_howto"
            ? "local_howto"
            : "repair_needed",
      confidence: "medium",
      topic,
      needsClarification: threadLock.kind !== "draft_locked_reservation_followup",
      keepTopicSticky: true,
      reason: threadLock.reason,
    };
  }

  if (isStickyLocalHowToFollowUp(currentText, topic)) {
    return {
      kind: topic === "staff" || topic === "reservations" ? "local_howto" : "guided_help",
      confidence: "medium",
      topic,
      needsClarification: true,
      keepTopicSticky: true,
      reason: "sticky_local_howto_followup_detected",
    };
  }

  if (
    understandingGap.detected &&
    (understandingGap.kind === "staff_add_clarification" ||
      understandingGap.kind === "local_action_clarification")
  ) {
    return {
      kind:
        topic === "staff" ? "local_howto" : "needs_clarification",
      confidence: "medium",
      topic,
      needsClarification: true,
      keepTopicSticky: true,
      reason: understandingGap.reason,
    };
  }

  if (guidanceHelp.detected) {
    return {
      kind: "guided_help",
      confidence: "medium",
      topic,
      needsClarification: true,
      keepTopicSticky: topic !== "unknown",
      reason: guidanceHelp.reason,
    };
  }

  if (
    parsedType === "check_today_status" ||
    /\bsituazione oggi\b|\bsituazione di oggi\b|\bcome stiamo procedendo\b|\bcome siamo messi\b/.test(
      currentText,
    )
  ) {
    return {
      kind: "overview_request",
      confidence: "high",
      topic: topic === "unknown" ? "operations" : topic,
      needsClarification: false,
      keepTopicSticky: false,
      reason: "overview_request_detected",
    };
  }

  if (understandingGap.detected) {
    return {
      kind: "ambiguous_request",
      confidence: "low",
      topic,
      needsClarification: true,
      keepTopicSticky: topic !== "unknown",
      reason: understandingGap.reason,
    };
  }

  return {
    kind: "understood_action",
    confidence: "medium",
    topic,
    needsClarification: false,
    keepTopicSticky: false,
    reason: "understanding_state_default",
  };
}
