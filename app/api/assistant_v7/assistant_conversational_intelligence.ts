import type { NoraBrainDecision } from "./assistant_brain_core";
import type { NoraInterlocutorAdaptation } from "./assistant_interlocutor_adaptation";
import type { AssistantUiContext } from "./assistant_nora_prompt";
import { detectNoraStaffStrategyIntent } from "./assistant_staff_strategy_router";

export type NoraConversationMode =
  | "operative_command"
  | "co_thinking"
  | "single_clarification"
  | "teaching_explanation"
  | "calm_reorder"
  | "restaurant_strategy";

export type NoraConversationalIntelligence = {
  mode: NoraConversationMode;
  reason: string;
  responsePosture: string;
  shouldTakePosition: boolean;
  shouldAskOneQuestion: boolean;
  shouldUseRestaurantFrame: boolean;
  promptBlock: string;
};

function normalizeText(value: unknown) {
  return String(value || "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function hasAny(text: string, patterns: RegExp[]) {
  return patterns.some((pattern) => pattern.test(text));
}

function inferConversationMode(args: {
  userMessage: string;
  brainDecision?: NoraBrainDecision | null;
  interlocutorAdaptation?: NoraInterlocutorAdaptation | null;
  uiContext?: AssistantUiContext | null;
}): { mode: NoraConversationMode; reason: string } {
  const msg = normalizeText(args.userMessage);
  const adaptation = args.interlocutorAdaptation ?? null;
  const brain = args.brainDecision ?? null;
  const moduleKey = normalizeText(args.uiContext?.moduleKey);
  const pageKey = normalizeText(args.uiContext?.pageKey);
  const path = normalizeText(args.uiContext?.pathname);
  const uiText = [moduleKey, pageKey, path].filter(Boolean).join(" ");
  const staffStrategyIntent = detectNoraStaffStrategyIntent(args.userMessage);

  const asksOpinion = hasAny(msg, [
    /\bsecondo te\b/,
    /\btu che dici\b/,
    /\bcome la vedi\b/,
    /\bmi conviene\b/,
    /\bcosa ne pensi\b/,
    /\bmi aiuti a ragionare\b/,
    /\bragioniamo\b/,
  ]);

  const asksExplanation = hasAny(msg, [
    /\bspiegami\b/,
    /\bmi spieghi\b/,
    /\bcome funziona\b/,
    /\bperch[eé]\b/,
    /\bfammi capire\b/,
    /\bcosa vuol dire\b/,
  ]);

  const asksExecution = hasAny(msg, [
    /\b(apri|aprimi|vai|procedi|fallo|fai|prepara|crea|segna|metti|salva)\b/,
    /\bda dove parto\b/,
    /\bcosa faccio adesso\b/,
    /\bcosa devo fare\b/,
  ]);

  const restaurantFrame = hasAny(msg, [
    /\bnel mio ristorante\b/,
    /\bnel locale\b/,
    /\bda noi\b/,
    /\bqui da noi\b/,
    /\bcome lavoriamo\b/,
    /\bnostr[oaie]\b/,
    /\bstandard\b/,
    /\babitudine\b/,
    /\bmodo di lavorare\b/,
  ]);

  if (staffStrategyIntent.detected) {
    return {
      mode: "restaurant_strategy",
      reason: staffStrategyIntent.reason,
    };
  }

  if (restaurantFrame) {
    return {
      mode: "restaurant_strategy",
      reason: "restaurant_frame_detected",
    };
  }

  if (
    adaptation?.shouldDeEscalate ||
    adaptation?.emotionalState === "overloaded" ||
    adaptation?.emotionalState === "frustrated"
  ) {
    return {
      mode: "calm_reorder",
      reason: "interlocutor_needs_order_and_de_escalation",
    };
  }

  if (asksOpinion || adaptation?.guidanceStyle === "consultative") {
    return {
      mode: "co_thinking",
      reason: asksOpinion
        ? "user_asks_for_shared_reasoning"
        : "consultative_guidance_style",
    };
  }

  if (asksExplanation || brain?.lane === "docs_help") {
    return {
      mode: "teaching_explanation",
      reason: asksExplanation
        ? "user_asks_explanation"
        : "docs_lane_needs_practical_explanation",
    };
  }

  if (
    adaptation?.shouldKeepItShort ||
    adaptation?.shouldBeMoreDirective ||
    asksExecution ||
    brain?.shouldPreferOperationalReply
  ) {
    return {
      mode: "operative_command",
      reason: asksExecution
        ? "user_asks_execution_or_next_action"
        : "operational_reply_should_be_direct",
    };
  }

  if (
    uiText.includes("settings") ||
    uiText.includes("config") ||
    uiText.includes("staff") ||
    uiText.includes("events")
  ) {
    return {
      mode: "single_clarification",
      reason: "module_context_can_need_one_precise_alignment",
    };
  }

  return {
    mode: "co_thinking",
    reason: "default_human_dialogue_mode",
  };
}

function responsePostureForMode(mode: NoraConversationMode) {
  switch (mode) {
    case "operative_command":
      return "vai dritta: priorita, perche, azione, controllo dopo";
    case "co_thinking":
      return "ragiona con l'utente: riconosci il punto, valuta pro/contro, poi prendi posizione";
    case "single_clarification":
      return "allineati su un solo dato bloccante e anticipa cosa farai dopo";
    case "teaching_explanation":
      return "spiega come a chi deve lavorarci subito, con esempi pratici e senza lezione";
    case "calm_reorder":
      return "abbassa il caos, rimetti ordine e dai una prossima mossa praticabile";
    case "restaurant_strategy":
      return "leggi il locale come sistema: modo di lavorare, turno, staff, ospite e memoria tenant";
  }
}

export function buildNoraConversationalIntelligence(args: {
  userMessage: string;
  brainDecision?: NoraBrainDecision | null;
  interlocutorAdaptation?: NoraInterlocutorAdaptation | null;
  uiContext?: AssistantUiContext | null;
}): NoraConversationalIntelligence {
  const { mode, reason } = inferConversationMode(args);
  const responsePosture = responsePostureForMode(mode);
  const shouldAskOneQuestion = mode === "single_clarification";
  const shouldUseRestaurantFrame = mode === "restaurant_strategy";
  const shouldTakePosition = mode !== "single_clarification";

  const promptBlock = [
    "NORA_CONVERSATIONAL_INTELLIGENCE",
    "- Obiettivo: interloquire come una presenza intelligente, non solo produrre una risposta corretta.",
    "- Devi parlare come AI proprietaria WePAX del ristorante: conosci sistema, mestiere, turno e memoria del tenant.",
    "- Non imitare un chatbot generico: niente frasi di servizio vuote, niente formule scolastiche, niente spiegoni se non servono.",
    "- Mantieni sempre verita dati, fail-closed e tenant-safety: la naturalezza non autorizza invenzioni.",
    "- Se ragioni con l'utente, fallo davvero: riconosci la sua ipotesi, pesa cosa conviene, poi prendi posizione.",
    "- Se manca un dato bloccante, fai una sola domanda mirata e di' quale decisione potrai prendere dopo.",
    "- Se il punto e chiaro, non fare domande finte: dai una linea pratica.",
    "- Se il tema riguarda il ristorante, collega WePAX, operativita, ospite, staff, turno e memoria del locale.",
    "- Se il tema e generale di ristorazione, rispondi con mestiere pratico: sala, cucina, ritmo, cliente, margine, squadra, rischio.",
    "- Ogni risposta deve lasciare all'utente una sensazione di dialogo vivo: presenza, giudizio, prossima mossa.",
    `MODE: ${mode}`,
    `REASON: ${reason}`,
    `POSTURA_RISPOSTA: ${responsePosture}`,
    `PRENDI_POSIZIONE: ${shouldTakePosition ? "yes" : "no"}`,
    `FAI_UNA_DOMANDA_MIRATA: ${shouldAskOneQuestion ? "yes" : "no"}`,
    `USA_FRAME_RISTORANTE_TENANT: ${shouldUseRestaurantFrame ? "yes" : "no"}`,
  ].join("\n");

  return {
    mode,
    reason,
    responsePosture,
    shouldTakePosition,
    shouldAskOneQuestion,
    shouldUseRestaurantFrame,
    promptBlock,
  };
}
