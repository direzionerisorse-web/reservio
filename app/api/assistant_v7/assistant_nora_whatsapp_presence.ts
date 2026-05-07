import type { NoraIntentionCoreDecision } from "./assistant_nora_intention_core";
import type { NoraMemoryClaimFinalAudit } from "./assistant_nora_memory_claim_contract";
import type { NoraOperationalAnswerGrounding } from "./assistant_operational_answer_grounding";

export type NoraWhatsAppPresenceMode =
  | "off"
  | "warm_ack"
  | "operational_push"
  | "calm_support"
  | "system_action";

export type NoraWhatsAppPresencePolicy = {
  shouldUse: true;
  version: "N.human.whatsapp_presence.1";
  mode: NoraWhatsAppPresenceMode;
  reason: string;
  emoji: string | null;
  canDecorateFinalAnswer: boolean;
  maxEmojiCount: number;
  mustStayProfessional: boolean;
  forbiddenWhen: string[];
  promptBlock: string;
  summary: string;
};

export type NoraWhatsAppPresenceFinalAudit = {
  shouldUse: true;
  version: "N.human.whatsapp_presence.final.1";
  mode: NoraWhatsAppPresenceMode;
  applied: boolean;
  reason: string;
  emoji: string | null;
  blockedByAnswer: boolean;
  finalAnswer: string;
  summary: string;
};

function normalizeText(value: unknown) {
  return String(value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function hasEmoji(text: string) {
  return /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(text);
}

function answerLooksUnsafeForEmoji(answer: string) {
  const text = normalizeText(answer);
  if (!text) return true;

  return /\b(da verificare|non posso|non riesco|errore|fallito|attenzione|critico|urgente|haccp|ccnl|privacy|gdpr|nas|asl|allergeni|fonte mancante|salvataggio confermato|memoria operativa)\b/.test(
    text,
  );
}

function firstVisibleLine(answer: string) {
  return String(answer || "")
    .split(/\n+/)
    .map((line) => line.trim())
    .find(Boolean);
}

function appendEmojiToFirstLine(answer: string, emoji: string) {
  const lines = String(answer || "").split("\n");
  const index = lines.findIndex((line) => line.trim());
  if (index < 0) return answer;

  const line = lines[index].trimEnd();
  if (!line || hasEmoji(line)) return answer;
  if (/^[-*]\s/.test(line) || /^#{1,6}\s/.test(line)) return answer;
  if (line.length > 140) return answer;

  lines[index] = `${line} ${emoji}`;
  return lines.join("\n").trim();
}

function buildPromptBlock(policy: Omit<NoraWhatsAppPresencePolicy, "promptBlock">) {
  return [
    "NORA_WHATSAPP_PRESENCE_V1",
    `- mode: ${policy.mode}`,
    `- reason: ${policy.reason}`,
    `- emoticon: ${policy.emoji || "none"}`,
    `- puo_usarla_in_risposta: ${policy.canDecorateFinalAnswer ? "si" : "no"}`,
    `- massimo_emoticon: ${policy.maxEmojiCount}`,
    `- professionale: ${policy.mustStayProfessional ? "si" : "no"}`,
    `- vietata_quando: ${policy.forbiddenWhen.join(",")}`,
    "- Regola: emoticon stile WhatsApp solo come micro-segnale umano, mai come decorazione fissa.",
    "- Usane al massimo una, di tono leggero, solo se la risposta e operativa, semplice e non regolata.",
    "- Niente emoticon su normative, HACCP, privacy, CCNL, fonti mancanti, errori, memoria/salvataggi o numeri incerti.",
  ].join("\n");
}

export function buildNoraWhatsAppPresencePolicy(args: {
  intention: NoraIntentionCoreDecision;
  operationalAnswerGrounding: NoraOperationalAnswerGrounding;
  memoryClaimFinalAudit?: NoraMemoryClaimFinalAudit | null;
  isReservationIntentNow?: boolean;
}) {
  const intention = args.intention;
  const forbiddenWhen = [
    "regulated_topics",
    "missing_sources",
    "unsafe_calculations",
    "errors_or_failures",
    "memory_or_save_claims",
  ];
  const regulatedOrSensitive =
    intention.regulated ||
    intention.kind === "regulated_guidance" ||
    intention.kind === "source_research" ||
    intention.domain === "labor_ccnl" ||
    intention.domain === "haccp_food_safety" ||
    intention.domain === "privacy_legal" ||
    intention.domain === "public_exercise_compliance" ||
    intention.kind === "food_cost" ||
    intention.missingSlots.length > 0;
  const memoryClaimSensitive =
    !!args.memoryClaimFinalAudit?.canSaySavedNow ||
    args.memoryClaimFinalAudit?.mode === "recall_existing";

  let mode: NoraWhatsAppPresenceMode = "off";
  let reason = "sensitive_or_not_needed";
  let emoji: string | null = null;

  if (!regulatedOrSensitive && !memoryClaimSensitive) {
    if (intention.kind === "system_action" || args.isReservationIntentNow) {
      mode = "system_action";
      reason = "direct_action_ready";
      emoji = "👍";
    } else if (args.operationalAnswerGrounding.shouldUse) {
      mode = "operational_push";
      reason = "operational_answer_can_sound_warmer";
      emoji = "👌";
    } else if (intention.kind === "repair") {
      mode = "calm_support";
      reason = "repair_needs_soft_presence";
      emoji = "🙂";
    } else if (intention.kind === "operational_advice") {
      mode = "warm_ack";
      reason = "owner_advice_can_use_light_ack";
      emoji = "👍";
    }
  }

  const policyWithoutPrompt: Omit<NoraWhatsAppPresencePolicy, "promptBlock"> = {
    shouldUse: true,
    version: "N.human.whatsapp_presence.1",
    mode,
    reason,
    emoji,
    canDecorateFinalAnswer: mode !== "off" && !!emoji,
    maxEmojiCount: mode === "off" ? 0 : 1,
    mustStayProfessional: true,
    forbiddenWhen,
    summary: `whatsapp_presence:${mode}:${reason}`,
  };

  return {
    ...policyWithoutPrompt,
    promptBlock: buildPromptBlock(policyWithoutPrompt),
  };
}

export function applyNoraWhatsAppPresenceToFinalAnswer(args: {
  answer: string;
  policy: NoraWhatsAppPresencePolicy;
}): NoraWhatsAppPresenceFinalAudit {
  const raw = String(args.answer || "").trim();
  const firstLine = firstVisibleLine(raw) || "";
  const blockedByAnswer =
    hasEmoji(raw) ||
    !firstLine ||
    answerLooksUnsafeForEmoji(raw) ||
    /^[-*]\s/.test(firstLine) ||
    firstLine.length > 140;

  if (
    !args.policy.canDecorateFinalAnswer ||
    !args.policy.emoji ||
    blockedByAnswer
  ) {
    return {
      shouldUse: true,
      version: "N.human.whatsapp_presence.final.1",
      mode: args.policy.mode,
      applied: false,
      reason: blockedByAnswer ? "answer_not_suitable" : args.policy.reason,
      emoji: args.policy.emoji,
      blockedByAnswer,
      finalAnswer: raw,
      summary: `whatsapp_presence_final:off:${blockedByAnswer ? "answer_not_suitable" : args.policy.reason}`,
    };
  }

  const finalAnswer = appendEmojiToFirstLine(raw, args.policy.emoji);
  const applied = finalAnswer !== raw;

  return {
    shouldUse: true,
    version: "N.human.whatsapp_presence.final.1",
    mode: args.policy.mode,
    applied,
    reason: applied ? args.policy.reason : "first_line_not_suitable",
    emoji: args.policy.emoji,
    blockedByAnswer: false,
    finalAnswer,
    summary: `whatsapp_presence_final:${applied ? "applied" : "off"}:${args.policy.reason}`,
  };
}
