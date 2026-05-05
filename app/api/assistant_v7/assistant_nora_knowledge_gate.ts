// app/api/assistant_v7/assistant_nora_knowledge_gate.ts
// Gate dedicato alle richieste di conoscenza, consigli e ricerca operativa Nora.

import {
  isGeneralKnowledgeResearchRequest,
  isWebSupportedKnowledgeOrAdviceRequest,
} from "./assistant_nora_web_answer";

type NoraKnowledgeGateDecision = {
  shouldReachModel: boolean;
  reason: string;
  matchedLane: "general_knowledge" | "web_supported_advice" | "blocked";
};

function isReservationFlowTypeForKnowledgeGate(flowType: unknown): boolean {
  const value = String(flowType || "")
    .trim()
    .toLowerCase();

  return (
    value === "create_reservation" ||
    value === "confirm_reservation_update" ||
    value === "confirm_reservation_cancel" ||
    value === "select_reservation_to_modify" ||
    value === "select_reservation_to_cancel" ||
    value === "confirm_duplicate_reservation_create" ||
    value.includes("reservation")
  );
}

export function buildNoraKnowledgeGateDecision(args: {
  userMessage: string;
  taskStateDetourShieldActive: boolean;
  activeFlowType?: unknown;
}): NoraKnowledgeGateDecision {
  const generalKnowledge = isGeneralKnowledgeResearchRequest(args.userMessage);
  const webSupportedAdvice = isWebSupportedKnowledgeOrAdviceRequest(
    args.userMessage,
  );
  const reservationFlowActive = isReservationFlowTypeForKnowledgeGate(
    args.activeFlowType,
  );

  if (args.taskStateDetourShieldActive) {
    return {
      shouldReachModel: false,
      reason: "task_state_detour_shield_active",
      matchedLane: "blocked",
    };
  }

  if (reservationFlowActive) {
    return {
      shouldReachModel: false,
      reason: "reservation_flow_active",
      matchedLane: "blocked",
    };
  }

  if (webSupportedAdvice) {
    return {
      shouldReachModel: true,
      reason: "web_supported_knowledge_or_advice_request",
      matchedLane: "web_supported_advice",
    };
  }

  if (generalKnowledge) {
    return {
      shouldReachModel: true,
      reason: "general_knowledge_research_request",
      matchedLane: "general_knowledge",
    };
  }

  return {
    shouldReachModel: false,
    reason: "no_knowledge_gate_match",
    matchedLane: "blocked",
  };
}