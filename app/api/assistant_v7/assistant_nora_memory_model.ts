import type { NoraMemoryClaimContract } from "./assistant_nora_memory_claim_contract";
import type { NoraMemoryDecayPolicy } from "./assistant_nora_memory_decay_policy";
import type { NoraMemoryGovernance } from "./assistant_nora_memory_governance";
import type { NoraMemoryIdentity } from "./assistant_nora_memory_identity";
import type { NoraMemoryRecallPolicy } from "./assistant_nora_memory_recall_policy";
import type { NoraPersistentOperationalMemoryCandidate } from "./assistant_persistent_operational_memory_candidate";

// Boundary: Memory Model owns tier/authority decisions; Trace Evaluation only
// labels the current trace evidence that feeds those decisions.

export type NoraMemoryModelTier =
  | "turn_context"
  | "governed_candidate"
  | "verified_restaurant_memory";

export type NoraMemoryModelDecision = {
  shouldUse: true;
  version: "N.memory.model.1";
  tier: NoraMemoryModelTier;
  reason: string;
  canDriveAnswer: boolean;
  canWritePersistentMemory: boolean;
  canClaimMemory: boolean;
  mustVerifyBeforeUse: boolean;
  memoryAuthorityLine: string;
  subsystemMapLine: string;
  promptBlock: string;
  summary: string;
};

function authorityLineFor(tier: NoraMemoryModelTier) {
  switch (tier) {
    case "verified_restaurant_memory":
      return "Memoria stabile del locale: puo guidare la risposta solo se pertinente, fresca o verificata, e non contro dati live o comando corrente.";
    case "governed_candidate":
      return "Candidato governato: puo preparare un salvataggio o una preferenza, ma non puo essere dichiarato memoria finche il writer non verifica.";
    case "turn_context":
    default:
      return "Contesto di turno: serve a continuare il lavoro aperto, non a creare regole del locale o bloccare nuovi domini.";
  }
}

function resolveTier(args: {
  identity: NoraMemoryIdentity;
  governance: NoraMemoryGovernance;
  recallPolicy: NoraMemoryRecallPolicy;
  decayPolicy: NoraMemoryDecayPolicy;
  claimContract: NoraMemoryClaimContract;
  candidate: NoraPersistentOperationalMemoryCandidate;
}): { tier: NoraMemoryModelTier; reason: string } {
  if (
    args.claimContract.canSayRecallExisting &&
    args.recallPolicy.canUseSavedMemory &&
    args.recallPolicy.savedDecisionCount > 0 &&
    args.decayPolicy.mode !== "expired_block"
  ) {
    return {
      tier: "verified_restaurant_memory",
      reason: "saved_memory_recall_allowed",
    };
  }

  if (
    args.governance.allowPersistentWrite ||
    args.candidate.shouldRemember ||
    args.identity.persistenceClass === "persistent_candidate"
  ) {
    return {
      tier: "governed_candidate",
      reason: `candidate_under_governance:${args.governance.reason}`,
    };
  }

  return {
    tier: "turn_context",
    reason: `session_or_background:${args.identity.kind}:${args.recallPolicy.mode}`,
  };
}

function buildPromptBlock(decision: Omit<NoraMemoryModelDecision, "promptBlock">) {
  return [
    "NORA_MEMORY_MODEL_V1",
    `- tier: ${decision.tier}`,
    `- reason: ${decision.reason}`,
    `- can_drive_answer: ${decision.canDriveAnswer ? "yes" : "no"}`,
    `- can_write_persistent_memory: ${decision.canWritePersistentMemory ? "yes" : "no"}`,
    `- can_claim_memory: ${decision.canClaimMemory ? "yes" : "no"}`,
    `- must_verify_before_use: ${decision.mustVerifyBeforeUse ? "yes" : "no"}`,
    `- authority: ${decision.memoryAuthorityLine}`,
    `- subsystem_map: ${decision.subsystemMapLine}`,
    "- Regola: identity, governance, recall, decay, claim, use e quality sono sotto-controlli dello stesso modello memoria, non autorita concorrenti.",
    "- Il messaggio corrente e i dati live vincono sempre sulla memoria.",
    "- Se il tier e turn_context, usa il filo solo per continuazioni brevi e correzioni compatibili.",
    "- Se il tier e governed_candidate, non promettere salvataggio o apprendimento prima della verifica del writer.",
    "- Se il tier e verified_restaurant_memory, usala con pertinenza e senza presentarla come nuovo salvataggio.",
  ].join("\n");
}

export function buildNoraMemoryModel(args: {
  identity: NoraMemoryIdentity;
  governance: NoraMemoryGovernance;
  recallPolicy: NoraMemoryRecallPolicy;
  decayPolicy: NoraMemoryDecayPolicy;
  claimContract: NoraMemoryClaimContract;
  candidate: NoraPersistentOperationalMemoryCandidate;
}): NoraMemoryModelDecision {
  const resolved = resolveTier(args);
  const canClaimMemory =
    args.claimContract.canSaySavedNow || args.claimContract.canSayRecallExisting;
  const canWritePersistentMemory =
    args.governance.allowPersistentWrite && args.candidate.shouldRemember;
  const mustVerifyBeforeUse =
    args.decayPolicy.mustAskOrVerifyIfUsed ||
    args.recallPolicy.mode === "verify_before_use" ||
    args.governance.mode === "regulated_review_only" ||
    args.governance.mode === "source_external_only" ||
    args.governance.mode === "food_cost_guarded";
  const canDriveAnswer =
    resolved.tier === "verified_restaurant_memory"
      ? args.decayPolicy.canDriveAnswer
      : resolved.tier === "governed_candidate"
        ? false
        : args.recallPolicy.canUseSessionMemory && !mustVerifyBeforeUse;

  const decisionWithoutPrompt: Omit<NoraMemoryModelDecision, "promptBlock"> = {
    shouldUse: true,
    version: "N.memory.model.1",
    tier: resolved.tier,
    reason: resolved.reason,
    canDriveAnswer,
    canWritePersistentMemory,
    canClaimMemory,
    mustVerifyBeforeUse,
    memoryAuthorityLine: authorityLineFor(resolved.tier),
    subsystemMapLine:
      "identity=classifica, governance=autorizza o blocca scrittura, recall=decide uso, decay=freschezza, claim=parole visibili, use/quality=applicazione finale.",
    summary: `memory_model:${resolved.tier}:${resolved.reason}`,
  };

  return {
    ...decisionWithoutPrompt,
    promptBlock: buildPromptBlock(decisionWithoutPrompt),
  };
}