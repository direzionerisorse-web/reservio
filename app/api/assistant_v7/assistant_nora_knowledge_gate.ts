// app/api/assistant_v7/assistant_nora_knowledge_gate.ts
// Gate dedicato alle richieste di conoscenza, consigli e ricerca operativa Nora.

import {
  isGeneralKnowledgeResearchRequest,
  isWebSupportedKnowledgeOrAdviceRequest,
} from "./assistant_nora_web_answer";

export type NoraKnowledgeGateDecision = {
  shouldReachModel: boolean;
  reason: string;
  matchedLane: "general_knowledge" | "web_supported_advice" | "blocked";
};

function normalizeKnowledgeGateText(value: unknown) {
  return String(value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\w\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function isReservationFlowTypeForKnowledgeGate(flowType: unknown): boolean {
  const value = normalizeKnowledgeGateText(flowType);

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

function isSoftOperationalFlowForKnowledgeGate(flowType: unknown): boolean {
  const value = normalizeKnowledgeGateText(flowType);

  if (!value) return true;

  return (
    value === "generic_operational_support" ||
    value === "operational_followup_timeframe" ||
    value === "event_operational_support" ||
    value === "service_orders_operational_support" ||
    value === "staff_planning_light" ||
    value === "unknown"
  );
}

function isStrongKnowledgeAdviceRequest(message: string): boolean {
  const text = normalizeKnowledgeGateText(message);

  if (!text) return false;

  const adviceSignals =
    /\b(mi dai|dammi|idee|consigli|consiglio|suggerimenti|strategia|strategie|migliorare|come posso|come faccio|buone pratiche|best practice|accoglienza|hospitality|ospitalita|bon ton|customer care|recensione|recensioni|marketing|fidelizzazione|esperienza cliente)\b/.test(
      text,
    );

  const restaurantTopicSignals =
    /\b(cliente|clienti|ristorante|locale|sala|servizio|staff|cameriere|tavolo|tavoli|prenotazioni|eventi|menu|bar|pizzeria|accoglienza)\b/.test(
      text,
    );

  return adviceSignals && restaurantTopicSignals;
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

  if (reservationFlowActive) {
    return {
      shouldReachModel: false,
      reason: "reservation_flow_active",
      matchedLane: "blocked",
    };
  }

  const strongKnowledgeAdvice = isStrongKnowledgeAdviceRequest(
    args.userMessage,
  );
  const softOperationalFlow = isSoftOperationalFlowForKnowledgeGate(
    args.activeFlowType,
  );

  if (
    args.taskStateDetourShieldActive &&
    !(strongKnowledgeAdvice && softOperationalFlow)
  ) {
    return {
      shouldReachModel: false,
      reason: "task_state_detour_shield_active",
      matchedLane: "blocked",
    };
  }

  if (webSupportedAdvice) {
    return {
      shouldReachModel: true,
      reason:
        args.taskStateDetourShieldActive && softOperationalFlow
          ? "web_supported_advice_soft_flow_override"
          : "web_supported_knowledge_or_advice_request",
      matchedLane: "web_supported_advice",
    };
  }

  if (generalKnowledge || strongKnowledgeAdvice) {
    return {
      shouldReachModel: true,
      reason:
        args.taskStateDetourShieldActive && softOperationalFlow
          ? "general_knowledge_soft_flow_override"
          : "general_knowledge_research_request",
      matchedLane: "general_knowledge",
    };
  }

  return {
    shouldReachModel: false,
    reason: "no_knowledge_gate_match",
    matchedLane: "blocked",
  };
}

export function buildNoraKnowledgeAnswerStyleBlock(args: {
  decision: NoraKnowledgeGateDecision;
  userMessage: string;
}) {
  if (!args.decision.shouldReachModel) return "";

  const asksForWebSupport =
    args.decision.matchedLane === "web_supported_advice";

  return [
    "NORA_KNOWLEDGE_ADVICE_MODE:",
    "- L'utente sta chiedendo idee, consigli, conoscenza operativa o miglioramento del locale.",
    "- Rispondi direttamente con una prima proposta utile: non chiedere prima il formato finale.",
    "- Usa linguaggio naturale da ristoratore: pratico, concreto, umano, senza tono scolastico.",
    "- Organizza la risposta in blocchi semplici e applicabili al ristorante.",
    "- Proponi azioni reali, esempi di frasi, checklist o piccoli standard operativi quando aiutano.",
    "- Se manca un dettaglio, fai al massimo una domanda finale, dopo aver già dato una risposta utile.",
    "- Non usare parole o note tecniche rivolte allo sviluppo.",
    asksForWebSupport
      ? "- Se il web è disponibile, usalo come supporto esterno, ma dai priorità ai dati interni del locale, alla memoria operativa, al manuale e ai segnali WePAX."
      : "- Se non serve web esplicito, lavora con competenza operativa e buon senso da direzione di sala.",
    "",
    "ESEMPIO_DI_POSTURA:",
    "Per una richiesta come idee moderne per migliorare l'accoglienza clienti, rispondi subito con proposte divise per momenti: prima dell'arrivo, ingresso, attesa, tavolo, dopo visita. Poi proponi eventualmente di trasformarle in checklist staff o standard del locale.",
  ]
    .filter(Boolean)
    .join("\n");
}