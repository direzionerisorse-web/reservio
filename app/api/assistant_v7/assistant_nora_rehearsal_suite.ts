import { buildNoraConversationContinuityProbe } from "./assistant_conversation_continuity_probe";
import { buildNoraCollaborativeVoiceRehearsal } from "./assistant_nora_collaborative_voice_rehearsal";
import { buildNoraAnswerQualityRehearsal } from "./assistant_nora_answer_quality_rehearsal";
import { buildNoraHumanFollowThroughRehearsal } from "./assistant_nora_human_followthrough_rehearsal";
import { buildNoraMemoryClaimContractRehearsal } from "./assistant_nora_memory_claim_contract_rehearsal";
import { buildNoraMemoryDecayRehearsal } from "./assistant_nora_memory_decay_rehearsal";
import { buildNoraMemoryGovernanceRehearsal } from "./assistant_nora_memory_governance_rehearsal";
import { buildNoraMemoryIdentityRehearsal } from "./assistant_nora_memory_identity_rehearsal";
import { buildNoraMemoryModelRehearsal } from "./assistant_nora_memory_model_rehearsal";
import { buildNoraTraceEvaluationRehearsal } from "./assistant_nora_trace_evaluation_rehearsal";
import { buildNoraConversationStateRehearsal } from "./assistant_nora_conversation_state_rehearsal";
import { buildNoraTurnIntentResolverRehearsal } from "./assistant_nora_turn_intent_resolver_rehearsal";
import { buildNoraMemoryRecallPolicyRehearsal } from "./assistant_nora_memory_recall_policy_rehearsal";
import { buildNoraMobileIntentDomainGuardRehearsal } from "./assistant_nora_mobile_intent_domain_guard_rehearsal";
import { buildNoraPreResolverDeterministicDomainRehearsal } from "./assistant_nora_pre_resolver_deterministic_domain_rehearsal";
import { buildNoraExplicitModuleCommandsRehearsal } from "./assistant_nora_explicit_module_commands_rehearsal";
import { buildNoraStaffPresenceCommandRehearsal } from "./assistant_staff_presence_command_rehearsal";
import { buildNoraOperationalExperienceRehearsal } from "./assistant_nora_operational_experience_rehearsal";
import { buildNoraOwnerDecisionDialogueRehearsal } from "./assistant_nora_owner_decision_dialogue_rehearsal";
import { buildNoraDecisionRegisterBoundaryRehearsal } from "./assistant_nora_owner_decision_register_boundary_rehearsal";
import { buildNoraOwnerDecisionRegisterRehearsal } from "./assistant_nora_owner_decision_register_rehearsal";
import { buildNoraOwnerNextMoveRehearsal } from "./assistant_nora_owner_next_move_rehearsal";
import { buildNoraReasoningCompassRehearsal } from "./assistant_nora_reasoning_compass_rehearsal";
import { buildNoraResearchDialogueRehearsal } from "./assistant_nora_research_dialogue_rehearsal";
import { buildNoraRestaurantApprenticeshipRehearsal } from "./assistant_nora_restaurant_apprenticeship_rehearsal";
import { buildNoraSourceDisclosureRehearsal } from "./assistant_nora_source_disclosure_rehearsal";
import { buildNoraSourceHierarchyRehearsal } from "./assistant_nora_source_hierarchy_rehearsal";
import { buildNoraHumanResponseRehearsal } from "./assistant_nora_human_response_rehearsal";
import { applyNoraFinalPresenceGate } from "./assistant_nora_final_presence_gate";
import { detectInterlocutorAdaptation } from "./assistant_interlocutor_adaptation";
import { buildNoraStressPosture } from "./assistant_nora_stress_posture";
import { buildNoraSituationalStance } from "./assistant_nora_situational_stance";
import type { NoraSituationalStanceMode } from "./assistant_nora_situational_stance";
import { buildNoraRestaurantRegulatedFinalResponseRehearsal } from "./assistant_restaurant_regulated_final_response_rehearsal";
import { buildNoraRestaurantWebSourceRehearsal } from "./assistant_restaurant_web_source_rehearsal";
import { buildNoraTenantConstitutionConflictAuditRehearsal } from "./assistant_tenant_constitution_conflict_audit_rehearsal";

type SuiteCase = {
  id: string;
  ok: boolean;
  version: string;
  checked: number;
  warnings: string[];
};

type RehearsalLike = {
  verdict: "pass" | "warning" | "off";
  version: string;
  checkedCases: string[];
  warnings: string[];
};

function caseResult(args: SuiteCase): SuiteCase {
  return args;
}

function runRehearsal(id: string, result: RehearsalLike): SuiteCase {
  return caseResult({
    id,
    ok: result.verdict === "pass",
    version: result.version,
    checked: result.checkedCases.length,
    warnings: result.warnings,
  });
}

function runContinuity(): SuiteCase {
  const result = buildNoraConversationContinuityProbe();
  return caseResult({
    id: "conversation_continuity",
    ok: result.verdict === "pass",
    version: result.version,
    checked: result.checkedCases.length,
    warnings: result.warnings,
  });
}

function runCollaborativeVoice(): SuiteCase {
  const result = buildNoraCollaborativeVoiceRehearsal();
  return caseResult({
    id: "collaborative_voice",
    ok: result.verdict === "pass",
    version: result.version,
    checked: result.checkedCases.length,
    warnings: result.warnings,
  });
}

function runAnswerQuality(): SuiteCase {
  const result = buildNoraAnswerQualityRehearsal({});
  return caseResult({
    id: "answer_quality",
    ok: result.verdict === "pass",
    version: result.version,
    checked: result.checkedCases.length,
    warnings: result.warnings,
  });
}

function runHumanResponse(): SuiteCase {
  const result = buildNoraHumanResponseRehearsal();
  return caseResult({
    id: "human_response",
    ok: result.verdict === "pass",
    version: result.version,
    checked: result.checkedCases.length,
    warnings: result.warnings,
  });
}

const STANCE_CASES: Array<{
  id: string;
  input: Parameters<typeof buildNoraSituationalStance>[0];
  expectedMode: NoraSituationalStanceMode;
  expectedSnippets: string[];
}> = [
  {
    id: "owner_critique_repair",
    input: {
      userMessage: "Non ha risolto nulla, Nora non capisce e si perde tra una domanda e l'altra.",
      interlocutorAdaptation: detectInterlocutorAdaptation({
        userMessage: "Non ha risolto nulla, Nora non capisce e si perde tra una domanda e l'altra.",
      }),
    },
    expectedMode: "owner_critique_repair",
    expectedSnippets: ["diagnosi concreta", "non difenderti"],
  },
  {
    id: "service_rescue",
    input: {
      userMessage: "Urgente, ho il locale pieno e non ci sto dietro con i tavoli.",
      interlocutorAdaptation: detectInterlocutorAdaptation({
        userMessage: "Urgente, ho il locale pieno e non ci sto dietro con i tavoli.",
      }),
      stressPosture: buildNoraStressPosture({
        userMessage: "Urgente, ho il locale pieno e non ci sto dietro con i tavoli.",
      }),
    },
    expectedMode: "service_rescue",
    expectedSnippets: ["priorita adesso", "azione minima"],
  },
  {
    id: "director_analysis",
    input: { userMessage: "Rivedi gli eventi e verifica dove si rompe il flusso." },
    expectedMode: "director_analysis",
    expectedSnippets: ["fatto noto", "ipotesi piu probabile"],
  },
  {
    id: "tool_first",
    input: { userMessage: "Apri clienti e portami sulla rubrica.", isNavigationCommand: true },
    expectedMode: "tool_first",
    expectedSnippets: ["azione sicura", "non fingere tool"],
  },
  {
    id: "learning_update",
    input: { userMessage: "Da noi per le feste prima chiedi sempre area, orario e menu." },
    expectedMode: "learning_update",
    expectedSnippets: ["classifica", "salvato solo se"],
  },
];

function runSituationalStance(): SuiteCase {
  const warnings: string[] = [];

  for (const item of STANCE_CASES) {
    const stance = buildNoraSituationalStance(item.input);
    const text = [
      stance.openingStance,
      ...stance.responseShape,
      stance.toolRule,
      stance.memoryRule,
      ...stance.forbiddenMoves,
    ].join("\n");

    if (stance.mode !== item.expectedMode) {
      warnings.push(`${item.id}:expected_${item.expectedMode}_got_${stance.mode}`);
    }
    if (stance.audit.verdict !== "pass") {
      warnings.push(`${item.id}:audit_${stance.audit.warnings.join("+")}`);
    }
    for (const snippet of item.expectedSnippets) {
      if (!text.includes(snippet)) warnings.push(`${item.id}:missing_${snippet}`);
    }
  }

  return caseResult({
    id: "situational_stance",
    ok: warnings.length === 0,
    version: "N.situational_stance.rehearsal.1",
    checked: STANCE_CASES.length,
    warnings,
  });
}

const PRESENCE_CASES: Array<{
  id: string;
  input: string;
  mustContain?: string[];
  mustNotContain?: RegExp[];
  unchanged?: boolean;
}> = [
  {
    id: "generic_opening_and_offer_closing",
    input:
      "Certo, posso aiutarti a preparare il servizio.\n\nControlla prima sala e cucina.\n\nSe vuoi, posso trasformarlo in checklist.",
    mustContain: ["Partiamo da preparare il servizio", "Controlla prima sala e cucina"],
    mustNotContain: [/^Certo\b/iu, /Se vuoi/iu],
  },
  {
    id: "useful_lead_without_empty_followup",
    input:
      "Ti preparo una prima traccia:\n\nSala: verifica aree e tavoli.\nCucina: controlla menu e intolleranze.\n\nFammi sapere se vuoi modificarla.",
    mustContain: ["Ti preparo una prima traccia", "Sala: verifica aree"],
    mustNotContain: [/Fammi sapere/iu],
  },
  {
    id: "truth_gate_caution_untouched",
    input:
      "Ho preparato il messaggio, ma non lo considero inviato finche il sistema o il canale esterno non lo conferma.",
    unchanged: true,
  },
  {
    id: "haccp_caution_untouched",
    input:
      "HACCP: qui non posso inventare una temperatura. Serve il valore letto dal frigorifero prima di chiudere il controllo.",
    unchanged: true,
  },
  {
    id: "short_prompt_not_blank",
    input: "Dimmi pure cosa vuoi fare.",
    mustContain: ["Dimmi pure cosa vuoi fare"],
  },
];

function runFinalPresenceGate(): SuiteCase {
  const warnings: string[] = [];

  for (const item of PRESENCE_CASES) {
    const result = applyNoraFinalPresenceGate(item.input);
    if (item.unchanged && result.text !== item.input) {
      warnings.push(`${item.id}:expected_unchanged`);
    }
    for (const expected of item.mustContain ?? []) {
      if (!result.text.includes(expected)) warnings.push(`${item.id}:missing_${expected}`);
    }
    for (const forbidden of item.mustNotContain ?? []) {
      if (forbidden.test(result.text)) warnings.push(`${item.id}:forbidden_${forbidden}`);
    }
  }

  return caseResult({
    id: "final_presence_gate",
    ok: warnings.length === 0,
    version: "N.final.presence_gate.rehearsal.1",
    checked: PRESENCE_CASES.length,
    warnings,
  });
}

const startedAt = Date.now();
const results = [
  runContinuity(),
  runSituationalStance(),
  runCollaborativeVoice(),
  runAnswerQuality(),
  runHumanResponse(),
  runFinalPresenceGate(),
  runRehearsal("human_followthrough", buildNoraHumanFollowThroughRehearsal({})),
  runRehearsal("memory_model", buildNoraMemoryModelRehearsal()),
  runRehearsal("trace_evaluation", buildNoraTraceEvaluationRehearsal()),
  runRehearsal("conversation_state", buildNoraConversationStateRehearsal()),
  runRehearsal("turn_intent_resolver", buildNoraTurnIntentResolverRehearsal()),
  runRehearsal("memory_governance", buildNoraMemoryGovernanceRehearsal({})),
  runRehearsal("memory_claim_contract", buildNoraMemoryClaimContractRehearsal({})),
  runRehearsal("memory_recall_policy", buildNoraMemoryRecallPolicyRehearsal({})),
  runRehearsal("memory_identity", buildNoraMemoryIdentityRehearsal({})),
  runRehearsal("memory_decay", buildNoraMemoryDecayRehearsal({})),
  runRehearsal("operational_experience", buildNoraOperationalExperienceRehearsal({})),
  runRehearsal("mobile_intent_domain_guard", buildNoraMobileIntentDomainGuardRehearsal()),
  runRehearsal("pre_resolver_deterministic_domain", buildNoraPreResolverDeterministicDomainRehearsal()),
  runRehearsal("explicit_module_commands", buildNoraExplicitModuleCommandsRehearsal()),
  runRehearsal("staff_presence_command", buildNoraStaffPresenceCommandRehearsal()),
  runRehearsal("restaurant_apprenticeship", buildNoraRestaurantApprenticeshipRehearsal({})),
  runRehearsal("reasoning_compass", buildNoraReasoningCompassRehearsal({})),
  runRehearsal("owner_next_move", buildNoraOwnerNextMoveRehearsal({})),
  runRehearsal("owner_decision_dialogue", buildNoraOwnerDecisionDialogueRehearsal({})),
  runRehearsal("owner_decision_register", buildNoraOwnerDecisionRegisterRehearsal({})),
  runRehearsal(
    "owner_decision_register_boundary",
    buildNoraDecisionRegisterBoundaryRehearsal({}),
  ),
  runRehearsal("research_dialogue", buildNoraResearchDialogueRehearsal({})),
  runRehearsal("source_hierarchy", buildNoraSourceHierarchyRehearsal({})),
  runRehearsal("source_disclosure", buildNoraSourceDisclosureRehearsal({})),
  runRehearsal("restaurant_web_source", buildNoraRestaurantWebSourceRehearsal({})),
  runRehearsal(
    "regulated_final_response",
    buildNoraRestaurantRegulatedFinalResponseRehearsal({}),
  ),
  runRehearsal(
    "tenant_constitution_conflict",
    buildNoraTenantConstitutionConflictAuditRehearsal({}),
  ),
];
const failed = results.filter((item) => !item.ok);
const summary = {
  ok: failed.length === 0,
  version: "N.nora.rehearsal-suite.1",
  checked: results.reduce((total, item) => total + item.checked, 0),
  pillars: results.length,
  passedPillars: results.length - failed.length,
  failedPillars: failed.map((item) => item.id),
  durationMs: Date.now() - startedAt,
  results,
};

if (failed.length > 0) {
  console.error(JSON.stringify(summary, null, 2));
  process.exit(1);
}

console.log(JSON.stringify(summary, null, 2));
