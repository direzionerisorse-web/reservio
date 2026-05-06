import type { MemoryContextItem } from "./assistant_memory_context";
import type { NoraMemoryGovernance } from "./assistant_nora_memory_governance";
import type { NoraMemoryIdentity } from "./assistant_nora_memory_identity";

export type NoraMemoryRecallMode =
  | "use_now"
  | "use_as_context"
  | "keep_background"
  | "verify_before_use"
  | "block_recall";

export type NoraMemoryRecallPolicy = {
  shouldUse: true;
  version: "N.memory.recall_policy.1";
  mode: NoraMemoryRecallMode;
  reason: string;
  canUseSavedMemory: boolean;
  canUseSessionMemory: boolean;
  mustAvoidRecallClaim: boolean;
  recallLine: string;
  boundaryLine: string;
  savedDecisionCount: number;
  continuityItemCount: number;
  promptBlock: string;
  summary: string;
};

function safeLower(value: unknown) {
  return String(value || "").trim().toLowerCase();
}

function includesAny(text: string, tokens: string[]) {
  return tokens.some((token) => text.includes(token));
}

function isRecallRequest(userMessage?: string | null) {
  const text = safeLower(userMessage);
  if (!text) return false;

  return includesAny(text, [
    "ricord",
    "avevamo",
    "cosa resta",
    "resta vivo",
    "resta aperto",
    "riprend",
    "continua",
    "non perdere",
    "turno dopo",
    "prossimo turno",
    "passaggio consegne",
    "dove eravamo",
  ]);
}

function countSavedNoraDecisions(items: MemoryContextItem[]) {
  return (items || []).filter(
    (item) =>
      safeLower(item.kind) === "nora_persistent_operational_decision" &&
      (item.title || item.summary || item.details),
  ).length;
}

function countContinuityItems(items: MemoryContextItem[]) {
  return (items || []).filter((item) => item.title || item.summary || item.details)
    .length;
}

function lineFor(mode: NoraMemoryRecallMode) {
  switch (mode) {
    case "use_now":
      return "Usa la memoria adesso: il proprietario sta riprendendo un punto vivo o il sistema vede una continuita salvata coerente.";
    case "use_as_context":
      return "Usa la memoria come contesto leggero: aiuta il tono e la continuita, ma non deve guidare tutta la risposta.";
    case "keep_background":
      return "Tieni la memoria sullo sfondo: esiste un segnale, ma il presente del locale resta davanti.";
    case "verify_before_use":
      return "Prima di usare la memoria, verifica il dato o chiedi conferma se serve: non trattarla come certezza stabile.";
    case "block_recall":
    default:
      return "Non richiamare questa memoria nella risposta: rischia di creare confusione o una certezza non fondata.";
  }
}

function boundaryFor(mode: NoraMemoryRecallMode) {
  switch (mode) {
    case "use_now":
      return "Puoi riprendere il punto, ma senza dire che lo hai appena salvato.";
    case "use_as_context":
      return "Non aprire la risposta con 'mi ricordo' se il sistema non sta richiamando una memoria salvata e pertinente.";
    case "keep_background":
      return "Se non serve al prossimo passo, non nominarla.";
    case "verify_before_use":
      return "Numeri, preferenze non salvate, fonti esterne e regole regolate richiedono conferma o fonte valida.";
    case "block_recall":
    default:
      return "Non inventare ricordi, abitudini del locale, fonti o dati mancanti.";
  }
}

function resolveRecall(args: {
  memoryIdentity: NoraMemoryIdentity;
  memoryGovernance: NoraMemoryGovernance;
  continuityItems: MemoryContextItem[];
  userMessage?: string | null;
}): {
  mode: NoraMemoryRecallMode;
  reason: string;
  canUseSavedMemory: boolean;
  canUseSessionMemory: boolean;
  mustAvoidRecallClaim: boolean;
} {
  const recallRequested = isRecallRequest(args.userMessage);
  const savedDecisionCount = countSavedNoraDecisions(args.continuityItems);
  const hasContinuity = countContinuityItems(args.continuityItems) > 0;
  const identityKind = args.memoryIdentity.kind;
  const governanceMode = args.memoryGovernance.mode;

  if (
    identityKind === "regulated_rule" ||
    governanceMode === "regulated_review_only"
  ) {
    return {
      mode: "verify_before_use",
      reason: "regulated_memory_requires_review",
      canUseSavedMemory: false,
      canUseSessionMemory: true,
      mustAvoidRecallClaim: true,
    };
  }

  if (
    identityKind === "external_source" ||
    governanceMode === "source_external_only"
  ) {
    return {
      mode: "verify_before_use",
      reason: "external_source_not_internal_memory",
      canUseSavedMemory: false,
      canUseSessionMemory: true,
      mustAvoidRecallClaim: true,
    };
  }

  if (
    identityKind === "numeric_data" ||
    governanceMode === "food_cost_guarded"
  ) {
    return {
      mode: "verify_before_use",
      reason: "numeric_memory_needs_verified_inputs",
      canUseSavedMemory: false,
      canUseSessionMemory: true,
      mustAvoidRecallClaim: true,
    };
  }

  if (identityKind === "discardable_noise" || governanceMode === "discard_noise") {
    return {
      mode: "block_recall",
      reason: "discardable_or_weak_memory",
      canUseSavedMemory: false,
      canUseSessionMemory: false,
      mustAvoidRecallClaim: true,
    };
  }

  if (recallRequested && savedDecisionCount > 0) {
    return {
      mode: "use_now",
      reason: "owner_recall_request_with_saved_decision",
      canUseSavedMemory: true,
      canUseSessionMemory: true,
      mustAvoidRecallClaim: false,
    };
  }

  if (recallRequested && hasContinuity) {
    return {
      mode: "use_now",
      reason: "owner_recall_request_with_continuity",
      canUseSavedMemory: savedDecisionCount > 0,
      canUseSessionMemory: true,
      mustAvoidRecallClaim: savedDecisionCount === 0,
    };
  }

  if (
    identityKind === "operational_memory" ||
    governanceMode === "allow_persistent_candidate"
  ) {
    return {
      mode: "use_as_context",
      reason: "current_operational_memory_candidate",
      canUseSavedMemory: savedDecisionCount > 0,
      canUseSessionMemory: true,
      mustAvoidRecallClaim: true,
    };
  }

  if (identityKind === "open_decision" || identityKind === "session_context") {
    return {
      mode: "use_as_context",
      reason: `session_recall:${identityKind}`,
      canUseSavedMemory: savedDecisionCount > 0,
      canUseSessionMemory: true,
      mustAvoidRecallClaim: true,
    };
  }

  if (identityKind === "local_preference") {
    return {
      mode: "verify_before_use",
      reason: "local_preference_not_yet_saved",
      canUseSavedMemory: false,
      canUseSessionMemory: true,
      mustAvoidRecallClaim: true,
    };
  }

  if (hasContinuity) {
    return {
      mode: "keep_background",
      reason: "continuity_available_but_not_requested",
      canUseSavedMemory: savedDecisionCount > 0,
      canUseSessionMemory: false,
      mustAvoidRecallClaim: true,
    };
  }

  return {
    mode: "block_recall",
    reason: "no_relevant_memory_to_recall",
    canUseSavedMemory: false,
    canUseSessionMemory: false,
    mustAvoidRecallClaim: true,
  };
}

function buildPromptBlock(policy: Omit<NoraMemoryRecallPolicy, "promptBlock">) {
  return [
    "NORA_MEMORY_RECALL_POLICY_V1",
    `- mode: ${policy.mode}`,
    `- reason: ${policy.reason}`,
    `- saved_decision_count: ${policy.savedDecisionCount}`,
    `- continuity_item_count: ${policy.continuityItemCount}`,
    `- can_use_saved_memory: ${policy.canUseSavedMemory ? "yes" : "no"}`,
    `- can_use_session_memory: ${policy.canUseSessionMemory ? "yes" : "no"}`,
    `- avoid_recall_claim: ${policy.mustAvoidRecallClaim ? "yes" : "no"}`,
    `- Richiamo: ${policy.recallLine}`,
    `- Confine: ${policy.boundaryLine}`,
    "- Regola: usa memoria esistente solo quando aiuta il prossimo passo del ristorante.",
    "- Se il presente e piu forte della memoria, il presente resta davanti.",
    "- Non dire 'me lo ricordo' o simili se la memoria non e salvata, pertinente e richiamabile.",
  ].join("\n");
}

export function buildNoraMemoryRecallPolicy(args: {
  memoryIdentity: NoraMemoryIdentity;
  memoryGovernance: NoraMemoryGovernance;
  continuityItems?: MemoryContextItem[] | null;
  userMessage?: string | null;
}): NoraMemoryRecallPolicy {
  const continuityItems = Array.isArray(args.continuityItems)
    ? args.continuityItems
    : [];
  const resolved = resolveRecall({
    memoryIdentity: args.memoryIdentity,
    memoryGovernance: args.memoryGovernance,
    continuityItems,
    userMessage: args.userMessage ?? null,
  });
  const savedDecisionCount = countSavedNoraDecisions(continuityItems);
  const continuityItemCount = countContinuityItems(continuityItems);
  const policyWithoutPrompt: Omit<NoraMemoryRecallPolicy, "promptBlock"> = {
    shouldUse: true,
    version: "N.memory.recall_policy.1",
    mode: resolved.mode,
    reason: resolved.reason,
    canUseSavedMemory: resolved.canUseSavedMemory,
    canUseSessionMemory: resolved.canUseSessionMemory,
    mustAvoidRecallClaim: resolved.mustAvoidRecallClaim,
    recallLine: lineFor(resolved.mode),
    boundaryLine: boundaryFor(resolved.mode),
    savedDecisionCount,
    continuityItemCount,
    summary: `memory_recall_policy:${resolved.mode}:${resolved.reason}`,
  };

  return {
    ...policyWithoutPrompt,
    promptBlock: buildPromptBlock(policyWithoutPrompt),
  };
}
