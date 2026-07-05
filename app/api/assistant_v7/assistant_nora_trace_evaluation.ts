import type { NoraMemoryDecayPolicy } from "./assistant_nora_memory_decay_policy";
import type { NoraMemoryGovernance } from "./assistant_nora_memory_governance";
import type { NoraMemoryIdentity } from "./assistant_nora_memory_identity";
import type { NoraMemoryRecallPolicy } from "./assistant_nora_memory_recall_policy";

// Boundary: Trace Evaluation classifies trace evidence; it does not grant
// memory authority, claims, writes, or visible truth without Memory Model/tool gates.

export type NoraTraceCategory =
  | "ricordo_operativo"
  | "preferenza_locale"
  | "decisione_aperta"
  | "fonte_esterna"
  | "dato_numerico"
  | "regola_regolata"
  | "contesto_sessione"
  | "rumore";

export type NoraTraceFreshness =
  | "fresh"
  | "soft_session"
  | "stale_verify"
  | "expired_block"
  | "persistent_protected";

export type NoraTraceEligibility =
  | "persistent_candidate"
  | "session_only"
  | "blocked";

export type NoraTraceRecallMode =
  | "use_now"
  | "use_as_context"
  | "keep_background"
  | "verify_before_use"
  | "block_recall";

export type NoraTraceEvaluation = {
  shouldUse: true;
  version: "N.trace.evaluation.1";
  category: NoraTraceCategory;
  freshness: NoraTraceFreshness;
  eligibility: NoraTraceEligibility;
  recallMode: NoraTraceRecallMode;
  canUseInAnswer: boolean;
  canBecomePersistent: boolean;
  mustVerifyBeforeUse: boolean;
  reason: string;
  promptBlock: string;
  summary: string;
};

function categoryFromIdentity(kind: NoraMemoryIdentity["kind"]): NoraTraceCategory {
  switch (kind) {
    case "operational_memory":
      return "ricordo_operativo";
    case "local_preference":
    case "user_correction_preference":
      return "preferenza_locale";
    case "open_decision":
      return "decisione_aperta";
    case "external_source":
      return "fonte_esterna";
    case "numeric_data":
      return "dato_numerico";
    case "regulated_rule":
      return "regola_regolata";
    case "session_context":
      return "contesto_sessione";
    case "discardable_noise":
    default:
      return "rumore";
  }
}

function eligibilityFromGovernance(governance: NoraMemoryGovernance): NoraTraceEligibility {
  if (governance.allowPersistentWrite) return "persistent_candidate";

  switch (governance.mode) {
    case "regulated_review_only":
    case "source_external_only":
    case "discard_noise":
      return "blocked";
    case "allow_persistent_candidate":
      return "persistent_candidate";
    case "food_cost_guarded":
    case "session_only":
    default:
      return "session_only";
  }
}

function buildPromptBlock(trace: Omit<NoraTraceEvaluation, "promptBlock">) {
  return [
    "NORA_TRACE_EVALUATION_V1",
    `- category: ${trace.category}`,
    `- freshness: ${trace.freshness}`,
    `- eligibility: ${trace.eligibility}`,
    `- recall_mode: ${trace.recallMode}`,
    `- can_use_in_answer: ${trace.canUseInAnswer ? "yes" : "no"}`,
    `- can_become_persistent: ${trace.canBecomePersistent ? "yes" : "no"}`,
    `- must_verify_before_use: ${trace.mustVerifyBeforeUse ? "yes" : "no"}`,
    `- reason: ${trace.reason}`,
    "- Regola: questa e la decisione consolidata su identity, governance, decay e recall. Non trattare quei sotto-stadi come autorita separate.",
    "- Usa la traccia solo se recall_mode e use_now o use_as_context e non richiede verifica bloccante.",
    "- Se eligibility e persistent_candidate, non dire che e memoria finche il writer non salva e verifica davvero.",
    "- Se category e fonte_esterna, dato_numerico o regola_regolata, resta prudente e verifica prima di usarla come base.",
    "- Il messaggio corrente e i dati live vincono sempre su questa traccia.",
  ].join("\n");
}

export function buildNoraTraceEvaluation(args: {
  identity: NoraMemoryIdentity;
  governance: NoraMemoryGovernance;
  recallPolicy: NoraMemoryRecallPolicy;
  decayPolicy: NoraMemoryDecayPolicy;
}): NoraTraceEvaluation {
  const category = categoryFromIdentity(args.identity.kind);
  const freshness = args.decayPolicy.mode;
  const eligibility = eligibilityFromGovernance(args.governance);
  const recallMode = args.recallPolicy.mode;
  const mustVerifyBeforeUse =
    args.decayPolicy.mustAskOrVerifyIfUsed ||
    args.recallPolicy.mode === "verify_before_use" ||
    category === "fonte_esterna" ||
    category === "dato_numerico" ||
    category === "regola_regolata";
  const canUseInAnswer =
    (recallMode === "use_now" || recallMode === "use_as_context") &&
    freshness !== "expired_block" &&
    !mustVerifyBeforeUse;
  const canBecomePersistent = eligibility === "persistent_candidate";
  const reason = [
    `identity=${args.identity.kind}`,
    `governance=${args.governance.mode}`,
    `decay=${args.decayPolicy.mode}`,
    `recall=${args.recallPolicy.mode}`,
  ].join(" ");

  const traceWithoutPrompt: Omit<NoraTraceEvaluation, "promptBlock"> = {
    shouldUse: true,
    version: "N.trace.evaluation.1",
    category,
    freshness,
    eligibility,
    recallMode,
    canUseInAnswer,
    canBecomePersistent,
    mustVerifyBeforeUse,
    reason,
    summary: `trace_evaluation:${category}:${freshness}:${eligibility}:${recallMode}`,
  };

  return {
    ...traceWithoutPrompt,
    promptBlock: buildPromptBlock(traceWithoutPrompt),
  };
}