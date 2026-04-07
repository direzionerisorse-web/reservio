import type { ParsedIntent } from "./2_nlp_and_parsing";
import type { RecoveryPolicy } from "./assistant_recovery_policy";
import type { UnderstandingState } from "./assistant_understanding_core";

export type ResponseStrategyKind =
  | "direct_answer"
  | "guided_question"
  | "guided_menu"
  | "repair_reply"
  | "local_howto"
  | "reservation_flow"
  | "overview";

export type ResponseStrategy = {
  kind: ResponseStrategyKind;
  reason: string;
};

export function buildResponseStrategy(args: {
  understandingState: UnderstandingState;
  recoveryPolicy: RecoveryPolicy;
  parsed?: ParsedIntent | null;
}): ResponseStrategy {
  const parsedType = String(args.parsed?.type || "").trim().toLowerCase();
  const { understandingState, recoveryPolicy } = args;

  if (understandingState.kind === "reservation_action") {
    return {
      kind: "reservation_flow",
      reason: understandingState.reason,
    };
  }

  if (understandingState.kind === "repair_needed") {
    return {
      kind: "repair_reply",
      reason: understandingState.reason,
    };
  }

  if (
    understandingState.kind === "local_blocker" ||
    understandingState.kind === "local_howto"
  ) {
    return {
      kind: "local_howto",
      reason: understandingState.reason,
    };
  }

  if (
    understandingState.kind === "guided_help" ||
    understandingState.kind === "ambiguous_request"
  ) {
    return {
      kind:
        understandingState.topic === "unknown" ? "guided_menu" : "guided_question",
      reason: understandingState.reason,
    };
  }

  if (
    understandingState.kind === "overview_request" &&
    !recoveryPolicy.forbidTodayStatus
  ) {
    return {
      kind: "overview",
      reason: understandingState.reason,
    };
  }

  if (
    recoveryPolicy.forceGuidedClarification &&
    (parsedType === "check_status" || parsedType === "check_today_status")
  ) {
    return {
      kind: "guided_question",
      reason: "recovery_policy_blocks_status_fallback",
    };
  }

  return {
    kind: "direct_answer",
    reason: understandingState.reason,
  };
}
