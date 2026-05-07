import type { NoraIntentionCoreDecision } from "./assistant_nora_intention_core";
import type {
  NoraMemoryClaimContract,
  NoraMemoryClaimFinalAudit,
} from "./assistant_nora_memory_claim_contract";
import type { NoraOperationalAnswerGrounding } from "./assistant_operational_answer_grounding";

export type NoraHumanFollowThroughMode =
  | "off"
  | "warm_opening"
  | "ready_trace"
  | "tighten_focus"
  | "calm_repair"
  | "system_action";

export type NoraHumanFollowThroughPolicy = {
  shouldUse: true;
  version: "N.human.followthrough.1";
  mode: NoraHumanFollowThroughMode;
  reason: string;
  leadLine: string | null;
  canShapeFinalAnswer: boolean;
  mustNotChangeFacts: boolean;
  blockedWhen: string[];
  promptBlock: string;
  summary: string;
};

export type NoraHumanFollowThroughFinalAudit = {
  shouldUse: true;
  version: "N.human.followthrough.final.1";
  mode: NoraHumanFollowThroughMode;
  applied: boolean;
  reason: string;
  leadLine: string | null;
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

function firstVisibleLine(answer: string) {
  return String(answer || "")
    .split(/\n+/)
    .map((line) => line.trim())
    .find(Boolean);
}

function answerAlreadyHasHumanLead(answer: string) {
  const firstLine = normalizeText(firstVisibleLine(answer) || "");
  return /^(ok|ci sono|ti preparo|io qui|ferm(iamoci|ati)|partirei|procedo|perfetto|allora)\b/.test(
    firstLine,
  );
}

function answerLooksUnsafeForHumanLead(answer: string) {
  const text = normalizeText(answer);
  if (!text) return true;

  return /\b(da verificare|non posso|non riesco|errore|fallito|attenzione|critico|urgente|haccp|ccnl|privacy|gdpr|nas|asl|allergeni|fonte mancante|salvataggio confermato|memoria operativa|ho salvato|mi ricordo|me lo ricordo)\b/.test(
    text,
  );
}

function prependLeadLine(answer: string, leadLine: string) {
  const raw = String(answer || "").trim();
  if (!raw) return raw;
  return `${leadLine}\n${raw}`.trim();
}

function buildPromptBlock(
  policy: Omit<NoraHumanFollowThroughPolicy, "promptBlock">,
) {
  return [
    "NORA_HUMAN_FOLLOWTHROUGH_V1",
    `- mode: ${policy.mode}`,
    `- reason: ${policy.reason}`,
    `- apertura_consentita: ${policy.leadLine || "none"}`,
    `- puo_plasmare_risposta: ${policy.canShapeFinalAnswer ? "si" : "no"}`,
    `- non_cambia_fatti: ${policy.mustNotChangeFacts ? "si" : "no"}`,
    `- spegni_quando: ${policy.blockedWhen.join(",")}`,
    "- Regola: la frase iniziale serve solo a rendere Nora piu presente e naturale.",
    "- Non aggiungere dati, memoria, fonti, calcoli, promesse o azioni.",
    "- Se il tema e regolato, numerico incerto, fonte mancante o memoria/salvataggio, non usare aperture colloquiali.",
    "- Se l'obiettivo e chiaro, Nora puo aprire corta e poi produrre: checklist, traccia, piano, messaggio o prossima mossa.",
  ].join("\n");
}

export function buildNoraHumanFollowThroughPolicy(args: {
  intention: NoraIntentionCoreDecision;
  operationalAnswerGrounding: NoraOperationalAnswerGrounding;
  memoryClaimContract: NoraMemoryClaimContract;
  isReservationIntentNow?: boolean;
}): NoraHumanFollowThroughPolicy {
  const intention = args.intention;
  const blockedWhen = [
    "regulated_topics",
    "missing_sources",
    "uncertain_numbers",
    "memory_or_save_claims",
    "errors_or_critical_warnings",
  ];
  const sensitive =
    intention.regulated ||
    intention.kind === "regulated_guidance" ||
    intention.kind === "source_research" ||
    intention.kind === "food_cost" ||
    intention.needsSources ||
    intention.missingSlots.length > 0 ||
    args.memoryClaimContract.canSaySavedNow ||
    args.memoryClaimContract.canSayRecallExisting ||
    args.memoryClaimContract.mode === "verify_before_claim";

  let mode: NoraHumanFollowThroughMode = "off";
  let reason = "sensitive_or_not_needed";
  let leadLine: string | null = null;

  if (!sensitive) {
    if (intention.kind === "repair") {
      mode = "calm_repair";
      reason = "repair_needs_human_reset";
      leadLine = "Fermiamoci un secondo:";
    } else if (intention.kind === "system_action" || args.isReservationIntentNow) {
      mode = "system_action";
      reason = "direct_action_needs_clear_owner_line";
      leadLine = "Ok, procedo cosi:";
    } else if (args.operationalAnswerGrounding.shouldUse) {
      mode = "tighten_focus";
      reason = "grounded_operational_answer_should_start_decisive";
      leadLine = "Io qui starei corta:";
    } else if (intention.kind === "operational_advice") {
      mode = "ready_trace";
      reason = "clear_owner_goal_can_receive_first_draft";
      leadLine = "Ti preparo una prima traccia:";
    } else if (intention.detected) {
      mode = "warm_opening";
      reason = "safe_detected_goal_can_use_warm_opening";
      leadLine = "Ok, ci sono:";
    }
  }

  const policyWithoutPrompt: Omit<
    NoraHumanFollowThroughPolicy,
    "promptBlock"
  > = {
    shouldUse: true,
    version: "N.human.followthrough.1",
    mode,
    reason,
    leadLine,
    canShapeFinalAnswer: mode !== "off" && !!leadLine,
    mustNotChangeFacts: true,
    blockedWhen,
    summary: `human_followthrough:${mode}:${reason}`,
  };

  return {
    ...policyWithoutPrompt,
    promptBlock: buildPromptBlock(policyWithoutPrompt),
  };
}

export function applyNoraHumanFollowThroughToFinalAnswer(args: {
  answer: string;
  policy: NoraHumanFollowThroughPolicy;
  memoryClaimFinalAudit: NoraMemoryClaimFinalAudit;
}): NoraHumanFollowThroughFinalAudit {
  const raw = String(args.answer || "").trim();
  const firstLine = firstVisibleLine(raw) || "";
  const blockedByAnswer =
    !firstLine ||
    /^[-*]\s/.test(firstLine) ||
    firstLine.length > 150 ||
    answerAlreadyHasHumanLead(raw) ||
    answerLooksUnsafeForHumanLead(raw) ||
    args.memoryClaimFinalAudit.canSaySavedNow ||
    args.memoryClaimFinalAudit.canSayRecallExisting ||
    args.memoryClaimFinalAudit.originalHadRiskyClaim;

  if (
    !args.policy.canShapeFinalAnswer ||
    !args.policy.leadLine ||
    blockedByAnswer
  ) {
    return {
      shouldUse: true,
      version: "N.human.followthrough.final.1",
      mode: args.policy.mode,
      applied: false,
      reason: blockedByAnswer ? "answer_not_suitable" : args.policy.reason,
      leadLine: args.policy.leadLine,
      blockedByAnswer,
      finalAnswer: raw,
      summary: `human_followthrough_final:off:${blockedByAnswer ? "answer_not_suitable" : args.policy.reason}`,
    };
  }

  const finalAnswer = prependLeadLine(raw, args.policy.leadLine);
  const applied = finalAnswer !== raw;

  return {
    shouldUse: true,
    version: "N.human.followthrough.final.1",
    mode: args.policy.mode,
    applied,
    reason: applied ? args.policy.reason : "lead_not_applied",
    leadLine: args.policy.leadLine,
    blockedByAnswer: false,
    finalAnswer,
    summary: `human_followthrough_final:${applied ? "applied" : "off"}:${args.policy.reason}`,
  };
}
