import { buildNoraMemoryModel } from "./assistant_nora_memory_model";
import type { NoraMemoryClaimContract } from "./assistant_nora_memory_claim_contract";
import type { NoraMemoryDecayPolicy } from "./assistant_nora_memory_decay_policy";
import type { NoraMemoryGovernance } from "./assistant_nora_memory_governance";
import type { NoraMemoryIdentity } from "./assistant_nora_memory_identity";
import type { NoraMemoryRecallPolicy } from "./assistant_nora_memory_recall_policy";
import type { NoraPersistentOperationalMemoryCandidate } from "./assistant_persistent_operational_memory_candidate";

export type NoraMemoryModelRehearsal = {
  shouldUse: true;
  version: "N.memory.model.rehearsal.1";
  verdict: "pass" | "warning";
  checkedCases: string[];
  warnings: string[];
  promptBlock: string;
  summary: string;
};

const baseIdentity: NoraMemoryIdentity = {
  shouldUse: true,
  version: "N.memory.identity.1",
  kind: "session_context",
  persistenceClass: "session_only",
  reason: "test",
  identityLine: "test",
  truthBoundaryLine: "test",
  promptBlock: "",
  summary: "test",
};

const baseGovernance: NoraMemoryGovernance = {
  shouldUse: true,
  version: "N.memory.governance.1",
  mode: "session_only",
  allowPersistentWrite: false,
  reason: "test",
  memoryIdentityKind: "session_context",
  memoryIdentityClass: "session_only",
  memoryLine: "test",
  visibleBoundaryLine: "test",
  promptBlock: "",
  summary: "test",
};

const baseRecall: NoraMemoryRecallPolicy = {
  shouldUse: true,
  version: "N.memory.recall_policy.1",
  mode: "use_as_context",
  reason: "test",
  canUseSavedMemory: false,
  canUseSessionMemory: true,
  mustAvoidRecallClaim: true,
  recallLine: "test",
  boundaryLine: "test",
  savedDecisionCount: 0,
  continuityItemCount: 1,
  promptBlock: "",
  summary: "test",
};

const baseDecay: NoraMemoryDecayPolicy = {
  shouldUse: true,
  version: "N.memory.decay.1",
  mode: "soft_session",
  reason: "test",
  freshnessDays: 0,
  savedDecisionCount: 0,
  continuityItemCount: 1,
  canDriveAnswer: true,
  mustAskOrVerifyIfUsed: false,
  mustAvoidFutureClaim: true,
  decayLine: "test",
  boundaryLine: "test",
  promptBlock: "",
  summary: "test",
};

const baseClaim: NoraMemoryClaimContract = {
  shouldUse: true,
  version: "N.memory.claim_contract.1",
  mode: "use_quietly",
  reason: "test",
  canSaySavedNow: false,
  canSayRecallExisting: false,
  canSayKeepAlive: false,
  mustAvoidLearningClaim: true,
  mustAvoidPermanentPromise: true,
  visibleLine: "test",
  promptBlock: "",
  summary: "test",
};

const baseCandidate: NoraPersistentOperationalMemoryCandidate = {
  shouldRemember: false,
  reason: "test",
  confidence: "off",
  memoryKind: null,
  priorityKind: null,
  decisionMode: null,
  title: null,
  summary: null,
  details: null,
  facts: [],
  promptBlock: "",
};

export function buildNoraMemoryModelRehearsal(): NoraMemoryModelRehearsal {
  const warnings: string[] = [];
  const checkedCases = [
    "turn_context_does_not_claim_memory",
    "governed_candidate_cannot_drive_answer_before_writer",
    "verified_memory_can_drive_when_recall_and_fresh",
    "regulated_reference_requires_verification",
  ];

  const turn = buildNoraMemoryModel({
    identity: baseIdentity,
    governance: baseGovernance,
    recallPolicy: baseRecall,
    decayPolicy: baseDecay,
    claimContract: baseClaim,
    candidate: baseCandidate,
  });
  if (turn.tier !== "turn_context" || turn.canClaimMemory) {
    warnings.push("turn_context_contract_failed");
  }

  const candidate = buildNoraMemoryModel({
    identity: {
      ...baseIdentity,
      kind: "operational_memory",
      persistenceClass: "persistent_candidate",
    },
    governance: {
      ...baseGovernance,
      mode: "allow_persistent_candidate",
      allowPersistentWrite: true,
      memoryIdentityKind: "operational_memory",
      memoryIdentityClass: "persistent_candidate",
    },
    recallPolicy: baseRecall,
    decayPolicy: baseDecay,
    claimContract: baseClaim,
    candidate: {
      ...baseCandidate,
      shouldRemember: true,
      confidence: "medium",
      memoryKind: "nora_persistent_operational_decision",
      title: "Decisione operativa",
      summary: "Da verificare con writer",
    },
  });
  if (candidate.tier !== "governed_candidate" || candidate.canDriveAnswer) {
    warnings.push("governed_candidate_contract_failed");
  }

  const verified = buildNoraMemoryModel({
    identity: {
      ...baseIdentity,
      kind: "operational_memory",
      persistenceClass: "persistent_candidate",
    },
    governance: baseGovernance,
    recallPolicy: {
      ...baseRecall,
      mode: "use_now",
      canUseSavedMemory: true,
      mustAvoidRecallClaim: false,
      savedDecisionCount: 1,
    },
    decayPolicy: {
      ...baseDecay,
      mode: "persistent_protected",
      savedDecisionCount: 1,
      canDriveAnswer: true,
      mustAvoidFutureClaim: false,
    },
    claimContract: {
      ...baseClaim,
      mode: "recall_existing",
      canSayRecallExisting: true,
      mustAvoidPermanentPromise: false,
    },
    candidate: baseCandidate,
  });
  if (verified.tier !== "verified_restaurant_memory" || !verified.canDriveAnswer) {
    warnings.push("verified_memory_contract_failed");
  }

  const regulated = buildNoraMemoryModel({
    identity: {
      ...baseIdentity,
      kind: "regulated_rule",
      persistenceClass: "regulated_review",
    },
    governance: {
      ...baseGovernance,
      mode: "regulated_review_only",
      memoryIdentityKind: "regulated_rule",
      memoryIdentityClass: "regulated_review",
    },
    recallPolicy: {
      ...baseRecall,
      mode: "verify_before_use",
      canUseSessionMemory: true,
      mustAvoidRecallClaim: true,
    },
    decayPolicy: {
      ...baseDecay,
      mode: "stale_verify",
      canDriveAnswer: false,
      mustAskOrVerifyIfUsed: true,
    },
    claimContract: {
      ...baseClaim,
      mode: "verify_before_claim",
    },
    candidate: baseCandidate,
  });
  if (!regulated.mustVerifyBeforeUse || regulated.canClaimMemory) {
    warnings.push("regulated_reference_contract_failed");
  }

  const verdict = warnings.length ? "warning" : "pass";

  return {
    shouldUse: true,
    version: "N.memory.model.rehearsal.1",
    verdict,
    checkedCases,
    warnings,
    promptBlock: [
      "NORA_MEMORY_MODEL_REHEARSAL",
      `- verdict: ${verdict}`,
      `- checked: ${checkedCases.join(",")}`,
      warnings.length ? `- warnings: ${warnings.join(",")}` : "- warnings: none",
      "- Copre: turno, candidato governato, memoria verificata, riferimento regolato.",
    ].join("\n"),
    summary: verdict === "pass" ? "memory_model_rehearsal:pass" : `memory_model_rehearsal:warning:${warnings.join(",")}`,
  };
}