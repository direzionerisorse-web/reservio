import type { UnderstandingState } from "./assistant_understanding_core";

export type RecoveryPolicy = {
  forbidTodayStatus: boolean;
  forbidDocsFallback: boolean;
  forbidPageContextLanguage: boolean;
  keepTopicSticky: boolean;
  forceGuidedClarification: boolean;
};

export function buildRecoveryPolicy(
  understandingState: UnderstandingState,
): RecoveryPolicy {
  const softRecoveryKinds = new Set([
    "repair_needed",
    "guided_help",
    "ambiguous_request",
    "needs_clarification",
    "local_howto",
    "local_blocker",
  ]);

  const forbidHardFallbacks = softRecoveryKinds.has(understandingState.kind);

  return {
    forbidTodayStatus:
      forbidHardFallbacks || understandingState.kind === "local_howto",
    forbidDocsFallback:
      forbidHardFallbacks || understandingState.kind === "repair_needed",
    forbidPageContextLanguage: forbidHardFallbacks,
    keepTopicSticky:
      understandingState.keepTopicSticky ||
      understandingState.kind === "repair_needed",
    forceGuidedClarification:
      understandingState.needsClarification ||
      understandingState.kind === "guided_help",
  };
}
