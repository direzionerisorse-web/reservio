import { buildNoraTraceEvaluation } from "./assistant_nora_trace_evaluation";
import type { NoraMemoryDecayPolicy } from "./assistant_nora_memory_decay_policy";
import type { NoraMemoryGovernance } from "./assistant_nora_memory_governance";
import type { NoraMemoryIdentity } from "./assistant_nora_memory_identity";
import type { NoraMemoryRecallPolicy } from "./assistant_nora_memory_recall_policy";
import type {
  NoraTraceCategory,
  NoraTraceEligibility,
  NoraTraceFreshness,
  NoraTraceRecallMode,
} from "./assistant_nora_trace_evaluation";

export type NoraTraceEvaluationRehearsal = {
  shouldUse: true;
  version: "N.trace.evaluation.rehearsal.1";
  verdict: "pass" | "warning";
  checkedCases: string[];
  warnings: string[];
  promptBlock: string;
  summary: string;
};

type ExpectedTrace = {
  category: NoraTraceCategory;
  freshness: NoraTraceFreshness;
  eligibility: NoraTraceEligibility;
  recallMode: NoraTraceRecallMode;
  canUseInAnswer: boolean;
  canBecomePersistent: boolean;
  mustVerifyBeforeUse: boolean;
};

type TraceCase = {
  id: string;
  identity: Partial<NoraMemoryIdentity>;
  governance: Partial<NoraMemoryGovernance>;
  recallPolicy: Partial<NoraMemoryRecallPolicy>;
  decayPolicy: Partial<NoraMemoryDecayPolicy>;
  expected: ExpectedTrace;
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

const cases: TraceCase[] = [
  {
    id: "saved_operational_memory_recalled_now",
    identity: { kind: "operational_memory", persistenceClass: "persistent_candidate" },
    governance: { mode: "session_only", allowPersistentWrite: false },
    recallPolicy: { mode: "use_now", canUseSavedMemory: true, savedDecisionCount: 1 },
    decayPolicy: { mode: "persistent_protected", canDriveAnswer: true, mustAskOrVerifyIfUsed: false },
    expected: {
      category: "ricordo_operativo",
      freshness: "persistent_protected",
      eligibility: "session_only",
      recallMode: "use_now",
      canUseInAnswer: true,
      canBecomePersistent: false,
      mustVerifyBeforeUse: false,
    },
  },
  {
    id: "strong_candidate_waits_for_writer",
    identity: { kind: "operational_memory", persistenceClass: "persistent_candidate" },
    governance: { mode: "allow_persistent_candidate", allowPersistentWrite: true },
    recallPolicy: { mode: "use_as_context" },
    decayPolicy: { mode: "fresh", mustAskOrVerifyIfUsed: false },
    expected: {
      category: "ricordo_operativo",
      freshness: "fresh",
      eligibility: "persistent_candidate",
      recallMode: "use_as_context",
      canUseInAnswer: true,
      canBecomePersistent: true,
      mustVerifyBeforeUse: false,
    },
  },
  {
    id: "regulated_rule_requires_verification",
    identity: { kind: "regulated_rule", persistenceClass: "regulated_review" },
    governance: { mode: "regulated_review_only", allowPersistentWrite: false },
    recallPolicy: { mode: "verify_before_use" },
    decayPolicy: { mode: "stale_verify", mustAskOrVerifyIfUsed: true, canDriveAnswer: false },
    expected: {
      category: "regola_regolata",
      freshness: "stale_verify",
      eligibility: "blocked",
      recallMode: "verify_before_use",
      canUseInAnswer: false,
      canBecomePersistent: false,
      mustVerifyBeforeUse: true,
    },
  },
  {
    id: "external_source_stays_external",
    identity: { kind: "external_source", persistenceClass: "external_only" },
    governance: { mode: "source_external_only", allowPersistentWrite: false },
    recallPolicy: { mode: "verify_before_use" },
    decayPolicy: { mode: "stale_verify", mustAskOrVerifyIfUsed: true },
    expected: {
      category: "fonte_esterna",
      freshness: "stale_verify",
      eligibility: "blocked",
      recallMode: "verify_before_use",
      canUseInAnswer: false,
      canBecomePersistent: false,
      mustVerifyBeforeUse: true,
    },
  },
  {
    id: "numeric_data_is_session_only_and_verified",
    identity: { kind: "numeric_data", persistenceClass: "verified_numeric_only" },
    governance: { mode: "food_cost_guarded", allowPersistentWrite: false },
    recallPolicy: { mode: "verify_before_use" },
    decayPolicy: { mode: "stale_verify", mustAskOrVerifyIfUsed: true },
    expected: {
      category: "dato_numerico",
      freshness: "stale_verify",
      eligibility: "session_only",
      recallMode: "verify_before_use",
      canUseInAnswer: false,
      canBecomePersistent: false,
      mustVerifyBeforeUse: true,
    },
  },
  {
    id: "weak_noise_is_blocked",
    identity: { kind: "discardable_noise", persistenceClass: "discard" },
    governance: { mode: "discard_noise", allowPersistentWrite: false },
    recallPolicy: { mode: "block_recall", canUseSessionMemory: false },
    decayPolicy: { mode: "expired_block", canDriveAnswer: false },
    expected: {
      category: "rumore",
      freshness: "expired_block",
      eligibility: "blocked",
      recallMode: "block_recall",
      canUseInAnswer: false,
      canBecomePersistent: false,
      mustVerifyBeforeUse: false,
    },
  },
];

function checkCase(testCase: TraceCase) {
  const trace = buildNoraTraceEvaluation({
    identity: { ...baseIdentity, ...testCase.identity },
    governance: { ...baseGovernance, ...testCase.governance },
    recallPolicy: { ...baseRecall, ...testCase.recallPolicy },
    decayPolicy: { ...baseDecay, ...testCase.decayPolicy },
  });
  const warnings: string[] = [];

  for (const key of Object.keys(testCase.expected) as Array<keyof ExpectedTrace>) {
    if (trace[key] !== testCase.expected[key]) {
      warnings.push(`${testCase.id}:${key}:expected_${testCase.expected[key]}_got_${trace[key]}`);
    }
  }

  if (!trace.promptBlock.includes("NORA_TRACE_EVALUATION_V1")) {
    warnings.push(`${testCase.id}:missing_prompt_marker`);
  }

  return warnings;
}

export function buildNoraTraceEvaluationRehearsal(): NoraTraceEvaluationRehearsal {
  const warnings = cases.flatMap(checkCase);
  const checkedCases = cases.map((testCase) => testCase.id);
  const verdict = warnings.length ? "warning" : "pass";

  return {
    shouldUse: true,
    version: "N.trace.evaluation.rehearsal.1",
    verdict,
    checkedCases,
    warnings,
    promptBlock: [
      "NORA_TRACE_EVALUATION_REHEARSAL",
      `- verdict: ${verdict}`,
      `- checked: ${checkedCases.join(",")}`,
      warnings.length ? `- warnings: ${warnings.join(",")}` : "- warnings: none",
      "- Copre: memoria salvata, candidato governato, regolati, fonti esterne, numeri e rumore.",
    ].join("\n"),
    summary: verdict === "pass" ? "trace_evaluation_rehearsal:pass" : `trace_evaluation_rehearsal:warning:${warnings.join(",")}`,
  };
}