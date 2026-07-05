import { buildHospitalityCanonPromptBlock } from "./assistant_hospitality_canon";
import { buildHospitalityFewShotsText } from "./assistant_hospitality_few_shots";
import { buildNoraConversationalFewShotsText } from "./assistant_conversational_few_shots";
import { buildNoraCollaborativeVoice } from "./assistant_nora_collaborative_voice";
import { buildNoraCollaborativeVoiceRehearsal } from "./assistant_nora_collaborative_voice_rehearsal";
import { buildNoraDataFirstSourceContract } from "./assistant_nora_data_first_source_contract";
import { buildNoraConversationRhythm } from "./assistant_nora_conversation_rhythm";
import { buildNoraAnswerQualityContract } from "./assistant_nora_answer_quality_contract";
import { buildNoraAnswerQualityRehearsal } from "./assistant_nora_answer_quality_rehearsal";
import { buildNoraDomainDirectorBridge } from "./assistant_nora_domain_director_bridge";
import { buildNoraDirectorResponsePlan } from "./assistant_nora_director_response_plan";
import { buildNoraDirectorResponsePlanProbe } from "./assistant_nora_director_response_plan_probe";
import { buildNoraExpertDialogue } from "./assistant_nora_expert_dialogue";
import { buildNoraHumanResponseMoves } from "./assistant_nora_human_response_moves";
import { buildNoraHumanResponseRehearsal } from "./assistant_nora_human_response_rehearsal";
import { buildNoraLaborCostWorkbench } from "./assistant_nora_labor_cost_workbench";
import { buildNoraLocalVoice } from "./assistant_nora_local_voice";
import { buildNoraOperationalEmpathy } from "./assistant_nora_operational_empathy";
import { buildNoraOperationalExperience } from "./assistant_nora_operational_experience";
import { buildNoraOperationalExperienceRehearsal } from "./assistant_nora_operational_experience_rehearsal";
import { buildNoraTenantConstitutionConflictAudit } from "./assistant_tenant_constitution_conflict_audit";
import { buildNoraTenantConstitutionConflictAuditRehearsal } from "./assistant_tenant_constitution_conflict_audit_rehearsal";
import { buildNoraOwnerDecisionDialogue } from "./assistant_nora_owner_decision_dialogue";
import { buildNoraOwnerDecisionDialogueRehearsal } from "./assistant_nora_owner_decision_dialogue_rehearsal";
import { buildNoraOwnerDecisionRegister } from "./assistant_nora_owner_decision_register";
import { buildNoraDecisionRegisterBoundary } from "./assistant_nora_owner_decision_register_boundary";
import { buildNoraDecisionRegisterBoundaryRehearsal } from "./assistant_nora_owner_decision_register_boundary_rehearsal";
import { buildNoraOwnerDecisionRegisterRehearsal } from "./assistant_nora_owner_decision_register_rehearsal";
import { buildNoraOwnerNextMove } from "./assistant_nora_owner_next_move";
import { buildNoraOwnerNextMoveRehearsal } from "./assistant_nora_owner_next_move_rehearsal";
import { buildNoraReasoningCompass } from "./assistant_nora_reasoning_compass";
import { buildNoraReasoningCompassRehearsal } from "./assistant_nora_reasoning_compass_rehearsal";
import { buildNoraResearchDialogue } from "./assistant_nora_research_dialogue";
import { buildNoraResearchDialogueRehearsal } from "./assistant_nora_research_dialogue_rehearsal";
import { buildNoraSourceDisclosure } from "./assistant_nora_source_disclosure";
import { buildNoraSourceDisclosureRehearsal } from "./assistant_nora_source_disclosure_rehearsal";
import { buildNoraSourceHierarchy } from "./assistant_nora_source_hierarchy";
import { buildNoraSourceHierarchyRehearsal } from "./assistant_nora_source_hierarchy_rehearsal";
import { buildNoraSituationalStance } from "./assistant_nora_situational_stance";
import { buildNoraStressPosture } from "./assistant_nora_stress_posture";
import { buildNoraWebEvidenceState } from "./assistant_nora_web_evidence_state";
import type { NoraWebContextResult } from "./assistant_nora_web_context";
import type { NoraDomainWorkingMemoryDecision } from "./assistant_nora_domain_working_memory";
import type { NoraLaborInterviewBandsContext } from "./assistant_nora_labor_interview_bands";
import type { NoraTurnIntentResolver } from "./assistant_nora_turn_intent_resolver";
import { buildNoraOwnerOperatingResponseContract } from "./assistant_nora_owner_operating_response_contract";
import { buildNoraOwnerOperatingResponseContractProbe } from "./assistant_nora_owner_operating_response_contract_probe";
import { buildNoraRestaurantDecisionContinuity } from "./assistant_nora_restaurant_decision_continuity";
import { buildNoraRestaurantLearningHints } from "./assistant_nora_restaurant_learning_hints";
import { buildNoraRestaurantOperatingPreferences } from "./assistant_nora_restaurant_operating_preferences";
import { buildNoraRestaurantWorkingMemory } from "./assistant_nora_restaurant_working_memory";
import { buildNoraRestaurantApprenticeship } from "./assistant_nora_restaurant_apprenticeship";
import { buildNoraRestaurantApprenticeshipRehearsal } from "./assistant_nora_restaurant_apprenticeship_rehearsal";
import { buildNoraTruthProvenanceContract } from "./assistant_nora_truth_provenance_contract";
import type { DocsAssistSource } from "./assistant_docs_context";
import { buildGuidanceDistressStarter, detectGuidanceDistressIntent } from "./assistant_guidance_distress";
import { buildHospitalityContextBlock } from "./assistant_hospitality_router";
import { buildRestaurantOperationsKnowledgeBlock } from "./assistant_restaurant_operations_router";
import { buildNoraControlledRestaurantSourceIngestion } from "./assistant_restaurant_controlled_sources";
import { buildNoraRestaurantRegulatedAdvisorRouting } from "./assistant_restaurant_regulated_advisors";
import { buildNoraRestaurantRegulatedChainProbe } from "./assistant_restaurant_regulated_chain_probe";
import { buildNoraRestaurantRegulatedChainLiveProbe } from "./assistant_restaurant_regulated_chain_live_probe";
import { buildNoraRestaurantRegulatedFinalResponseContract } from "./assistant_restaurant_regulated_final_response_contract";
import { buildNoraRestaurantRegulatedFinalResponseContractProbe } from "./assistant_restaurant_regulated_final_response_contract_probe";
import { buildNoraRestaurantRegulatedFinalResponseRehearsal } from "./assistant_restaurant_regulated_final_response_rehearsal";
import { buildNoraRestaurantRegulatedResponsePlaybook } from "./assistant_restaurant_regulated_response_playbook";
import { buildNoraRestaurantSourceResponsePolicy } from "./assistant_restaurant_source_response_policy";
import { buildNoraRestaurantWebSourceRehearsal } from "./assistant_restaurant_web_source_rehearsal";
import { buildNoraRestaurantSourceGovernance } from "./assistant_restaurant_source_governance";
import {
  buildNoraTenantRestaurantConvergence,
  type TenantRestaurantMemoryItem,
} from "./assistant_tenant_restaurant_convergence";
import type { NoraInterlocutorAdaptation } from "./assistant_interlocutor_adaptation";
import type { NoraConversationalIntelligence } from "./assistant_conversational_intelligence";
import {
  buildLocalHowToBlockerReply,
  buildRepairRecoveryReply,
} from "./assistant_repair_recovery";
import {
  refineFinalAnswerWithTaskRuntime,
  sanitizeFinalOperationalWording,
  shapeGroundedOperationalFinalAnswer,
} from "./assistant_operational_answer_shaping";
import type { NoraOperationalAnswerGrounding } from "./assistant_operational_answer_grounding";
import type { AssistantUiContext } from "./assistant_nora_prompt";
import type { RestaurantStandardsContext } from "./assistant_restaurant_standards_context";
import type { LightOperationalFlowType } from "./assistant_light_operational_flow";
import {
  buildUnderstandingClarifier,
} from "./assistant_understanding_clarification";
import { buildUnderstandingState } from "./assistant_understanding_core";
import { buildRecoveryPolicy } from "./assistant_recovery_policy";
import { buildResponseStrategy } from "./assistant_response_strategy";
import { applyTaskRuntimeResponseStrategyBias } from "./assistant_task_runtime_response_strategy";
import type { TaskRuntimeActionHint } from "./assistant_task_runtime_clarification";
import {
  buildNoraIdentityBlockString,
  buildNoraIdentityMeta,
} from "./assistant_nora_identity";
import {
  buildNoraLayerInputFromContext,
  buildNoraPromptLayerRegistry,
  type NoraRuntimeSignals,
} from "./assistant_nora_prompt_layer_registry";
import {
  buildNoraRequestArbitration,
  type NoraArbitratorInput,
} from "./assistant_nora_request_arbitrator";
import {
  buildNoraReasoningCore,
  type NoraReasoningSignals,
} from "./assistant_nora_reasoning_core";
import { buildNoraProactiveRouter } from "./assistant_nora_proactive_router";

type PostClarificationConsumeLike = {
  activeFlowType: LightOperationalFlowType;
  consumedKind: string;
  matchedSignals: string[];
  strongMatch: boolean;
};

export type RightHemisphereMode =
  | "direct_operational"
  | "calm_guidance"
  | "hospitality_support";

export function resolveRightHemisphereMode(args: {
  interlocutorAdaptation?: NoraInterlocutorAdaptation | null;
}): RightHemisphereMode {
  const adaptation = args.interlocutorAdaptation ?? null;

  if (adaptation?.shouldDeEscalate) return "calm_guidance";
  if (adaptation?.shouldBeMoreDirective || adaptation?.shouldKeepItShort) {
    return "direct_operational";
  }

  return "hospitality_support";
}

export function buildRightHemispherePromptPayload(args: {
  userMessage: string;
  restaurantStandardsContext?: RestaurantStandardsContext | null;
  interlocutorAdaptation?: NoraInterlocutorAdaptation | null;
  conversationalIntelligence?: NoraConversationalIntelligence | null;
  restaurantId?: string | null;
  memoryContextItems?: TenantRestaurantMemoryItem[] | null;
  memoryDayContextItems?: TenantRestaurantMemoryItem[] | null;
  directorContextUsed?: boolean;
  operationalSignalsUsed?: boolean;
  docsSources?: DocsAssistSource[] | null;
  noraWebContext?: NoraWebContextResult | null;
  noraDomainWorkingMemory?: NoraDomainWorkingMemoryDecision | null;
  noraTurnIntentResolver?: NoraTurnIntentResolver | null;
  noraLaborInterviewBands?: NoraLaborInterviewBandsContext | null;
  activeFlowType?: string | null;
  taskStateActive?: boolean;
  pendingAction?: string | null;
  isResetIntent?: boolean;
  isCorrectionIntent?: boolean;
  isNavigationCommand?: boolean;
  isDirectConfirmation?: boolean;
  whatsappCommandDetected?: boolean;
}) {
  const rightHemisphereMode = resolveRightHemisphereMode({
    interlocutorAdaptation: args.interlocutorAdaptation,
  });
  const turnIntentDomainOverride =
    args.noraTurnIntentResolver?.breaksContinuity &&
    args.noraTurnIntentResolver.domain
      ? args.noraTurnIntentResolver.domain
      : null;
  const effectiveDomainForReasoning =
    turnIntentDomainOverride || args.noraDomainWorkingMemory?.active?.domain || null;

  const rightHemisphereRuntimeBlock = [
    "RIGHT_HEMISPHERE_RUNTIME:",
    `- mode_relazionale: ${rightHemisphereMode}`,
    "- Governa tono, accompagnamento, ordine espositivo, riduzione attrito e naturalezza hospitality-first.",
    "- Puoi scegliere come accompagnare meglio la decisione gia presa dal cervello operativo.",
    "- Non alterare fatti, lane, flow, priorita di sicurezza, vincoli operativi o verita dei dati.",
    "- Non rimuovere warning, next step o domande necessarie gia fissate dal lato operativo.",
    args.conversationalIntelligence?.promptBlock
      ? String(args.conversationalIntelligence.promptBlock).trim()
      : "NORA_CONVERSATIONAL_INTELLIGENCE:\n(nessuna regia conversazionale disponibile)",
  ].join("\n");

  const restaurantStandardsPromptBlock =
    args.restaurantStandardsContext?.hasStandards &&
    args.restaurantStandardsContext.text
      ? args.restaurantStandardsContext.text
      : "";
  const conversationalFewShotsBlock = buildNoraConversationalFewShotsText({
    input: args.userMessage,
    mode: args.conversationalIntelligence?.mode ?? null,
    limit: 3,
  });
  const restaurantOperationsKnowledgeBlock =
    buildRestaurantOperationsKnowledgeBlock(args.userMessage);
  const tenantRestaurantConvergence = buildNoraTenantRestaurantConvergence({
    userMessage: args.userMessage,
    restaurantId: args.restaurantId,
    restaurantStandardsContext: args.restaurantStandardsContext,
    restaurantOperationsKnowledgeUsed: !!restaurantOperationsKnowledgeBlock,
    memoryContextItems: args.memoryContextItems,
    memoryDayContextItems: args.memoryDayContextItems,
    directorContextUsed: args.directorContextUsed,
    operationalSignalsUsed: args.operationalSignalsUsed,
  });
  const noraRestaurantWorkingMemory = buildNoraRestaurantWorkingMemory({
    userMessage: args.userMessage,
    memoryContextItems: args.memoryContextItems,
    memoryDayContextItems: args.memoryDayContextItems,
  });
  const noraRestaurantOperatingPreferences =
    buildNoraRestaurantOperatingPreferences({
      memoryContextItems: args.memoryContextItems,
      memoryDayContextItems: args.memoryDayContextItems,
    });
  const noraRestaurantDecisionContinuity =
    buildNoraRestaurantDecisionContinuity({
      userMessage: args.userMessage,
      memoryContextItems: args.memoryContextItems,
      memoryDayContextItems: args.memoryDayContextItems,
    });
  const noraOperationalExperience = buildNoraOperationalExperience({
    userMessage: args.userMessage,
    memoryContextItems: args.memoryContextItems,
    memoryDayContextItems: args.memoryDayContextItems,
    directorContextUsed: args.directorContextUsed,
    operationalSignalsUsed: args.operationalSignalsUsed,
  });
  const noraOperationalExperienceRehearsal =
    buildNoraOperationalExperienceRehearsal({
      restaurantId: args.restaurantId,
    });
  const noraTenantConstitutionConflictAudit =
    buildNoraTenantConstitutionConflictAudit({
      restaurantStandardsContext: args.restaurantStandardsContext,
      operationalExperience: noraOperationalExperience,
    });
  const noraTenantConstitutionConflictAuditRehearsal =
    buildNoraTenantConstitutionConflictAuditRehearsal({
      restaurantId: args.restaurantId,
    });
  const noraRestaurantLearningHints = buildNoraRestaurantLearningHints({
    workingMemory: noraRestaurantWorkingMemory,
    operatingPreferences: noraRestaurantOperatingPreferences,
    decisionContinuity: noraRestaurantDecisionContinuity,
    memoryContextItems: args.memoryContextItems,
    memoryDayContextItems: args.memoryDayContextItems,
  });
  const restaurantSourceGovernance = buildNoraRestaurantSourceGovernance({
    userMessage: args.userMessage,
    restaurantOperationsKnowledgeUsed: !!restaurantOperationsKnowledgeBlock,
    tenantRestaurantConvergenceUsed: tenantRestaurantConvergence.shouldUse,
    restaurantStandardsContext: args.restaurantStandardsContext,
    docsSources: args.docsSources,
  });
  const controlledSourceIngestion = buildNoraControlledRestaurantSourceIngestion({
    userMessage: args.userMessage,
    docsSources: args.docsSources,
    restaurantStandardsContext: args.restaurantStandardsContext,
    restaurantOperationsKnowledgeUsed: !!restaurantOperationsKnowledgeBlock,
    restaurantSourceGovernanceUsed: restaurantSourceGovernance.shouldUse,
    restaurantSourceGovernanceRegulatedRequest:
      restaurantSourceGovernance.regulatedRequest,
    restaurantSourceGovernanceSourceBacked: restaurantSourceGovernance.sourceBacked,
  });
  const restaurantSourceResponsePolicy =
    buildNoraRestaurantSourceResponsePolicy({
      sourceGovernance: restaurantSourceGovernance,
      controlledSourceIngestion,
    });
  const restaurantWebSourceRehearsal =
    buildNoraRestaurantWebSourceRehearsal({
      restaurantId: args.restaurantId,
    });
  const noraExpertDialogue = buildNoraExpertDialogue({
    userMessage: args.userMessage,
    conversationalIntelligence: args.conversationalIntelligence,
    sourceResponsePolicy: restaurantSourceResponsePolicy,
  });
  const noraResearchDialogue = buildNoraResearchDialogue({
    userMessage: args.userMessage,
    conversationalIntelligence: args.conversationalIntelligence,
    expertDialogue: noraExpertDialogue,
    sourceResponsePolicy: restaurantSourceResponsePolicy,
  });
  const noraResearchDialogueRehearsal =
    buildNoraResearchDialogueRehearsal({
      restaurantId: args.restaurantId,
    });
  const noraWebEvidenceState = buildNoraWebEvidenceState({
    webContext: args.noraWebContext,
    researchDialogue: noraResearchDialogue,
    sourceResponsePolicy: restaurantSourceResponsePolicy,
  });
  const noraSourceHierarchy = buildNoraSourceHierarchy({
    sourceGovernance: restaurantSourceGovernance,
    controlledSources: controlledSourceIngestion,
    sourceResponsePolicy: restaurantSourceResponsePolicy,
    webEvidenceState: noraWebEvidenceState,
    operationalSignalsUsed: args.operationalSignalsUsed,
    directorContextUsed: args.directorContextUsed,
    memoryContextCount: args.memoryContextItems?.length ?? 0,
    memoryDayContextCount: args.memoryDayContextItems?.length ?? 0,
  });
  const noraSourceHierarchyRehearsal = buildNoraSourceHierarchyRehearsal({
    restaurantId: args.restaurantId,
  });
  const noraSourceDisclosure = buildNoraSourceDisclosure({
    sourceHierarchy: noraSourceHierarchy,
    webEvidenceState: noraWebEvidenceState,
    sourceResponsePolicy: restaurantSourceResponsePolicy,
    controlledSources: controlledSourceIngestion,
    operationalSignalsUsed: args.operationalSignalsUsed,
    directorContextUsed: args.directorContextUsed,
    memoryContextCount: args.memoryContextItems?.length ?? 0,
    memoryDayContextCount: args.memoryDayContextItems?.length ?? 0,
  });
  const noraSourceDisclosureRehearsal = buildNoraSourceDisclosureRehearsal({
    restaurantId: args.restaurantId,
  });
  const restaurantRegulatedAdvisorRouting =
    buildNoraRestaurantRegulatedAdvisorRouting({
      userMessage: args.userMessage,
      sourceResponsePolicy: restaurantSourceResponsePolicy,
    });
  const restaurantRegulatedResponsePlaybook =
    buildNoraRestaurantRegulatedResponsePlaybook({
      sourceResponsePolicy: restaurantSourceResponsePolicy,
      regulatedAdvisorRouting: restaurantRegulatedAdvisorRouting,
    });
  const restaurantRegulatedChainProbe =
    buildNoraRestaurantRegulatedChainProbe({
      userMessage: args.userMessage,
      sourceGovernance: restaurantSourceGovernance,
      controlledSourceIngestion,
      sourceResponsePolicy: restaurantSourceResponsePolicy,
      regulatedAdvisorRouting: restaurantRegulatedAdvisorRouting,
      regulatedResponsePlaybook: restaurantRegulatedResponsePlaybook,
    });
  const restaurantRegulatedChainLiveProbe =
    buildNoraRestaurantRegulatedChainLiveProbe({
      restaurantId: args.restaurantId,
    });
  const restaurantRegulatedFinalResponseContract =
    buildNoraRestaurantRegulatedFinalResponseContract({
      sourceResponsePolicy: restaurantSourceResponsePolicy,
      regulatedAdvisorRouting: restaurantRegulatedAdvisorRouting,
      regulatedResponsePlaybook: restaurantRegulatedResponsePlaybook,
      regulatedChainProbe: restaurantRegulatedChainProbe,
      regulatedChainLiveProbe: restaurantRegulatedChainLiveProbe,
    });
  const restaurantRegulatedFinalResponseContractProbe =
    buildNoraRestaurantRegulatedFinalResponseContractProbe({
      restaurantId: args.restaurantId,
    });
  const restaurantRegulatedFinalResponseRehearsal =
    buildNoraRestaurantRegulatedFinalResponseRehearsal({
      restaurantId: args.restaurantId,
    });
  const noraTruthProvenanceContract = buildNoraTruthProvenanceContract({
    userMessage: args.userMessage,
    docsSources: args.docsSources,
    restaurantStandardsContext: args.restaurantStandardsContext,
    memoryContextItems: args.memoryContextItems,
    memoryDayContextItems: args.memoryDayContextItems,
    directorContextUsed: args.directorContextUsed,
    operationalSignalsUsed: args.operationalSignalsUsed,
  });
  const noraDataFirstSourceContract = buildNoraDataFirstSourceContract({
    userMessage: args.userMessage,
    docsSources: args.docsSources,
  });
  const noraRestaurantApprenticeship = buildNoraRestaurantApprenticeship({
    userMessage: args.userMessage,
  });
  const noraRestaurantApprenticeshipRehearsal =
    buildNoraRestaurantApprenticeshipRehearsal({
      restaurantId: args.restaurantId,
    });
  const noraLocalVoice = buildNoraLocalVoice({
    userMessage: args.userMessage,
    memoryContextItems: args.memoryContextItems,
    memoryDayContextItems: args.memoryDayContextItems,
  });
  const noraStressPosture = buildNoraStressPosture({
    userMessage: args.userMessage,
  });
  const noraOperationalEmpathy = buildNoraOperationalEmpathy({
    userMessage: args.userMessage,
    interlocutorAdaptation: args.interlocutorAdaptation,
    conversationalIntelligence: args.conversationalIntelligence,
    stressPosture: noraStressPosture,
  });
  const noraHumanResponseMoves = buildNoraHumanResponseMoves({
    userMessage: args.userMessage,
    conversationalIntelligence: args.conversationalIntelligence,
    localVoice: noraLocalVoice,
    operationalEmpathy: noraOperationalEmpathy,
    learningHints: noraRestaurantLearningHints,
    stressPosture: noraStressPosture,
    sourceResponsePolicy: restaurantSourceResponsePolicy,
    regulatedFinalResponseRehearsal: restaurantRegulatedFinalResponseRehearsal,
  });
  const noraOwnerOperatingResponseContract =
    buildNoraOwnerOperatingResponseContract({
      apprenticeship: noraRestaurantApprenticeship,
      truthProvenanceContract: noraTruthProvenanceContract,
      dataFirstSourceContract: noraDataFirstSourceContract,
      humanResponseMoves: noraHumanResponseMoves,
      learningHints: noraRestaurantLearningHints,
      sourceResponsePolicy: restaurantSourceResponsePolicy,
    });
  const noraConversationRhythm = buildNoraConversationRhythm({
    userMessage: args.userMessage,
    conversationalIntelligence: args.conversationalIntelligence,
    interlocutorAdaptation: args.interlocutorAdaptation,
    humanResponseMoves: noraHumanResponseMoves,
    operationalEmpathy: noraOperationalEmpathy,
    ownerOperatingResponseContract: noraOwnerOperatingResponseContract,
    learningHints: noraRestaurantLearningHints,
    memoryContextItems: args.memoryContextItems,
    memoryDayContextItems: args.memoryDayContextItems,
  });
  const noraDirectorResponsePlan = buildNoraDirectorResponsePlan({
    ownerContract: noraOwnerOperatingResponseContract,
    humanResponseMoves: noraHumanResponseMoves,
    operationalEmpathy: noraOperationalEmpathy,
    conversationalIntelligence: args.conversationalIntelligence,
    conversationRhythm: noraConversationRhythm,
    sourceResponsePolicy: restaurantSourceResponsePolicy,
    learningHints: noraRestaurantLearningHints,
  });
  const noraAnswerQualityContract = buildNoraAnswerQualityContract({
    userMessage: args.userMessage,
    conversationalIntelligence: args.conversationalIntelligence,
    expertDialogue: noraExpertDialogue,
    conversationRhythm: noraConversationRhythm,
    ownerOperatingResponseContract: noraOwnerOperatingResponseContract,
    sourceResponsePolicy: restaurantSourceResponsePolicy,
  });
  const noraSituationalStance = buildNoraSituationalStance({
    userMessage: args.userMessage,
    interlocutorAdaptation: args.interlocutorAdaptation,
    stressPosture: noraStressPosture,
    answerQualityContract: noraAnswerQualityContract,
    ownerOperatingResponseContract: noraOwnerOperatingResponseContract,
    isNavigationCommand: args.isNavigationCommand,
    taskStateActive: args.taskStateActive,
    pendingAction: args.pendingAction,
    regulatedRequest: restaurantSourceGovernance.regulatedRequest,
    sourceBacked: restaurantSourceGovernance.sourceBacked,
  });
  const noraCollaborativeVoice = buildNoraCollaborativeVoice({
    userMessage: args.userMessage,
    conversationalIntelligence: args.conversationalIntelligence,
    expertDialogue: noraExpertDialogue,
    researchDialogue: noraResearchDialogue,
    webEvidenceState: noraWebEvidenceState,
    humanResponseMoves: noraHumanResponseMoves,
    conversationRhythm: noraConversationRhythm,
    answerQualityContract: noraAnswerQualityContract,
    sourceResponsePolicy: restaurantSourceResponsePolicy,
    situationalStance: noraSituationalStance,
  });
  const noraCollaborativeVoiceRehearsal =
    buildNoraCollaborativeVoiceRehearsal({
      restaurantId: args.restaurantId,
    });
  const noraReasoningCompass = buildNoraReasoningCompass({
    userMessage: args.userMessage,
    directorResponsePlan: noraDirectorResponsePlan,
    expertDialogue: noraExpertDialogue,
    answerQualityContract: noraAnswerQualityContract,
    sourceResponsePolicy: restaurantSourceResponsePolicy,
  });
  const noraDomainDirectorBridge = buildNoraDomainDirectorBridge({
    domainWorkingMemory: args.noraDomainWorkingMemory,
    directorPlan: noraDirectorResponsePlan,
    answerQuality: noraAnswerQualityContract,
    reasoningCompass: noraReasoningCompass,
  });
  const noraOwnerNextMove = buildNoraOwnerNextMove({
    userMessage: args.userMessage,
    bridge: noraDomainDirectorBridge,
    directorPlan: noraDirectorResponsePlan,
    answerQuality: noraAnswerQualityContract,
  });
  const noraOwnerDecisionRegister = buildNoraOwnerDecisionRegister({
    userMessage: args.userMessage,
    answerQuality: noraAnswerQualityContract,
    sourceResponsePolicy: restaurantSourceResponsePolicy,
  });
  const noraOwnerDecisionRegisterRehearsal =
    buildNoraOwnerDecisionRegisterRehearsal({
      restaurantId: args.restaurantId,
    });
  const noraDecisionRegisterBoundary = buildNoraDecisionRegisterBoundary({
    userMessage: args.userMessage,
    decisionRegister: noraOwnerDecisionRegister,
    sourceResponsePolicy: restaurantSourceResponsePolicy,
  });
  const noraDecisionRegisterBoundaryRehearsal =
    buildNoraDecisionRegisterBoundaryRehearsal({
      restaurantId: args.restaurantId,
    });
  const noraOwnerDecisionDialogue = buildNoraOwnerDecisionDialogue({
    userMessage: args.userMessage,
    reasoningCompass: noraReasoningCompass,
    ownerNextMove: noraOwnerNextMove,
    ownerDecisionRegister: noraOwnerDecisionRegister,
    ownerDecisionBoundary: noraDecisionRegisterBoundary,
    domainDirectorBridge: noraDomainDirectorBridge,
    answerQuality: noraAnswerQualityContract,
    sourceResponsePolicy: restaurantSourceResponsePolicy,
    conversationalIntelligence: args.conversationalIntelligence,
  });
  const noraOwnerDecisionDialogueRehearsal =
    buildNoraOwnerDecisionDialogueRehearsal({
      restaurantId: args.restaurantId,
    });
  const noraOwnerNextMoveRehearsal =
    buildNoraOwnerNextMoveRehearsal({
      restaurantId: args.restaurantId,
    });
  const noraReasoningCompassRehearsal =
    buildNoraReasoningCompassRehearsal({
      restaurantId: args.restaurantId,
    });
  const noraAnswerQualityRehearsal = buildNoraAnswerQualityRehearsal({
    restaurantId: args.restaurantId,
  });
  const noraDirectorResponsePlanProbe = buildNoraDirectorResponsePlanProbe();
  const noraOwnerOperatingResponseContractProbe =
    buildNoraOwnerOperatingResponseContractProbe({
      restaurantId: args.restaurantId,
    });
  const noraLaborCostWorkbench = buildNoraLaborCostWorkbench({
    userMessage: args.userMessage,
    docsSources: args.docsSources,
    dataFirstSourceContract: noraDataFirstSourceContract,
    humanResponseMoves: noraHumanResponseMoves,
    ownerOperatingResponseContract: noraOwnerOperatingResponseContract,
  });
  const noraLaborInterviewBands = args.noraLaborInterviewBands ?? null;

  const noraIdentityBlock = buildNoraIdentityBlockString();
  const noraIdentityMeta = buildNoraIdentityMeta();

  const noraRegistrySignals: NoraRuntimeSignals = {
    regulatedRequest: restaurantSourceGovernance.regulatedRequest,
    sourceBacked: restaurantSourceGovernance.sourceBacked,
    regulatedTopics: restaurantSourceGovernance.regulatedTopicLabels,
    hasMemoryItems:
      (args.memoryContextItems?.length ?? 0) > 0 ||
      (args.memoryDayContextItems?.length ?? 0) > 0,
    hasStyleMemory: false,
    hasCorrections: false,
    activeFlowType: args.activeFlowType ?? null,
    taskStateActive: !!args.taskStateActive,
    directorCardsPresent: !!args.directorContextUsed,
    operationalSignalsPresent: !!args.operationalSignalsUsed,
    whatsappCommandDetected: !!args.whatsappCommandDetected,
    customerMessageDetected: false,
    laborTopicDetected: !!noraLaborInterviewBands?.shouldUse,
    hospitalityContextActive: !!restaurantOperationsKnowledgeBlock,
    localVoiceContextActive: noraLocalVoice.shouldUse,
    includeRehearsalLayers: false,
  };

  const noraLayerInput = buildNoraLayerInputFromContext(noraRegistrySignals);
  const noraPromptLayerRegistry =
    buildNoraPromptLayerRegistry(noraLayerInput);
  const noraArbitratorInput: NoraArbitratorInput = {
    userMessage: args.userMessage,
    activeFlowType: args.activeFlowType ?? null,
    taskStateActive: !!args.taskStateActive,
    pendingAction: args.pendingAction ?? null,
    isResetIntent: !!args.isResetIntent,
    isCorrectionIntent: !!args.isCorrectionIntent,
    isNavigationCommand: !!args.isNavigationCommand,
    isDirectConfirmation: !!args.isDirectConfirmation,
    regulatedRequest: restaurantSourceGovernance.regulatedRequest,
    regulatedTopics: restaurantSourceGovernance.regulatedTopicLabels,
    laborTopicDetected: !!noraLaborInterviewBands?.shouldUse,
    whatsappCommandDetected: !!args.whatsappCommandDetected,
    customerMessageDetected: false,
    domainFromMessage: effectiveDomainForReasoning,
    domainFromPage: null,
    domainFinal: effectiveDomainForReasoning,
    registryActiveLayerIds: noraPromptLayerRegistry.activeLayerIds,
  };

  const noraArbitration = buildNoraRequestArbitration(noraArbitratorInput);
  // Boundary: request arbitration feeds the reasoning core and right-hemisphere
  // posture only. The main prompt's live turn precedence is owned by
  // NORA_TURN_INTENT_RESOLVER_V1 in 3_groq_and_rag.ts.
  const noraReasoningSignals: NoraReasoningSignals = {
    compassMode: noraReasoningCompass.mode,
    compassPosition: noraReasoningCompass.positionRule,
    compassCriterion: noraReasoningCompass.criterionRule,
    compassRisk: noraReasoningCompass.riskRule,
    directorPlanMode: noraDirectorResponsePlan.mode,
    directorPlanSummary: noraDirectorResponsePlan.summary,
    temporalHorizonFocus: null,
    persistentPriorityKind: null,
    persistentPriorityLine: null,
    workingMemoryDomain: effectiveDomainForReasoning,
    workingMemoryPosture: args.noraDomainWorkingMemory?.active?.posture ?? null,
    localPatternDetected: noraRestaurantWorkingMemory.shouldUse,
    localPatternSummary: noraRestaurantWorkingMemory.summary,
    operationalSignalsCount: args.operationalSignalsUsed ? 1 : 0,
    directorCardsPresent: !!args.directorContextUsed,
    isRegulated: restaurantSourceGovernance.regulatedRequest,
    laborTopicDetected: !!noraLaborInterviewBands?.shouldUse,
    sourceBacked: restaurantSourceGovernance.sourceBacked,
  };

  const noraReasoningCore = buildNoraReasoningCore({
    arbitration: noraArbitration,
    signals: noraReasoningSignals,
  });
  const noraProactiveRouter = buildNoraProactiveRouter({
    userMessage: args.userMessage,
    restaurantId: args.restaurantId,
    activeFlowType: args.activeFlowType,
    taskStateActive: args.taskStateActive,
    pendingAction: args.pendingAction,
    isResetIntent: args.isResetIntent,
    isCorrectionIntent: args.isCorrectionIntent,
    isNavigationCommand: args.isNavigationCommand,
    isDirectConfirmation: args.isDirectConfirmation,
    whatsappCommandDetected: args.whatsappCommandDetected,
    regulatedRequest: restaurantSourceGovernance.regulatedRequest,
    laborTopicDetected: !!noraLaborInterviewBands?.shouldUse,
    sourceBacked: restaurantSourceGovernance.sourceBacked,
    directorContextUsed: args.directorContextUsed,
    operationalSignalsUsed: args.operationalSignalsUsed,
    memoryContextCount: args.memoryContextItems?.length ?? 0,
    memoryDayContextCount: args.memoryDayContextItems?.length ?? 0,
    reasoningCore: noraReasoningCore,
  });
  const noraHumanResponseRehearsal = buildNoraHumanResponseRehearsal();

  return {
    rightHemisphereMode,
    ...noraIdentityMeta,
    noraPromptLayerRegistryVersion: noraPromptLayerRegistry.version,
    noraPromptLayerRegistryActiveLayers:
      noraPromptLayerRegistry.activeLayerIds.join(","),
    noraPromptLayerRegistryInactiveLayers:
      noraPromptLayerRegistry.inactiveLayerIds.join(","),
    noraPromptLayerRegistryAudit: noraPromptLayerRegistry.auditSummary,
    noraArbitratorVersion: noraArbitration.version,
    noraArbitratorKind: noraArbitration.kind,
    noraArbitratorDomain: noraArbitration.winningDomain,
    noraArbitratorConfidence: noraArbitration.confidence,
    noraArbitratorReason: noraArbitration.reason,
    noraArbitratorLockFlow: String(noraArbitration.lockActiveFlow),
    noraArbitratorRequiresConfirmation: String(
      noraArbitration.requiresConfirmation,
    ),
    noraArbitratorRegulated: String(noraArbitration.isRegulated),
    noraReasoningCoreVersion: noraReasoningCore.version,
    noraReasoningCoreMode: noraReasoningCore.mode,
    noraReasoningCorePosture: noraReasoningCore.posture,
    noraReasoningCoreTruthBoundary: String(
      noraReasoningCore.truthBoundaryActive,
    ),
    noraReasoningCoreProactive: String(noraReasoningCore.isProactive),
    noraReasoningCoreReason: noraReasoningCore.reason,
    noraReasoningCorePromptBlock: noraReasoningCore.promptBlock,
    noraProactiveRouterVersion: noraProactiveRouter.version,
    noraProactiveRouterUsed: noraProactiveRouter.shouldUse,
    noraProactiveRouterCategory: noraProactiveRouter.category,
    noraProactiveRouterReason: noraProactiveRouter.reason,
    noraProactiveRouterSuppressedReason:
      noraProactiveRouter.suppressedReason || "",
    noraProactiveRouterSuggestion:
      noraProactiveRouter.suggestion || "",
    conversationalFewShotsUsed: !!conversationalFewShotsBlock,
    restaurantOperationsKnowledgeUsed: !!restaurantOperationsKnowledgeBlock,
    tenantRestaurantConvergenceUsed: tenantRestaurantConvergence.shouldUse,
    tenantRestaurantConvergenceMode: tenantRestaurantConvergence.mode,
    tenantRestaurantConvergenceReason: tenantRestaurantConvergence.reason,
    tenantRestaurantConvergenceAnchors: tenantRestaurantConvergence.anchors,
    noraRestaurantWorkingMemoryUsed: noraRestaurantWorkingMemory.shouldUse,
    noraRestaurantWorkingMemoryVersion: noraRestaurantWorkingMemory.version,
    noraRestaurantWorkingMemoryMode: noraRestaurantWorkingMemory.mode,
    noraRestaurantWorkingMemoryReason: noraRestaurantWorkingMemory.reason,
    noraRestaurantWorkingMemoryAnchors:
      noraRestaurantWorkingMemory.anchors.map((anchor) => anchor.theme),
    noraRestaurantWorkingMemoryAnchorLabels:
      noraRestaurantWorkingMemory.anchors.map((anchor) => anchor.label),
    noraRestaurantWorkingMemoryAnchorReasons:
      noraRestaurantWorkingMemory.anchors.map((anchor) => anchor.reason),
    noraRestaurantWorkingMemoryAnchorSoftLines:
      noraRestaurantWorkingMemory.anchors.map((anchor) => anchor.softLine),
    noraRestaurantWorkingMemoryAuditVerdict:
      noraRestaurantWorkingMemory.audit.verdict,
    noraRestaurantWorkingMemoryAuditWarnings:
      noraRestaurantWorkingMemory.audit.warnings,
    noraRestaurantWorkingMemoryAuditCheckedCases:
      noraRestaurantWorkingMemory.audit.checkedCases,
    noraRestaurantWorkingMemoryUsesRealMemoryOnly:
      noraRestaurantWorkingMemory.audit.usesRealMemoryOnly,
    noraRestaurantWorkingMemoryAvoidsInventedHabits:
      noraRestaurantWorkingMemory.audit.avoidsInventedHabits,
    noraRestaurantWorkingMemoryKeepsRestaurantSpecificity:
      noraRestaurantWorkingMemory.audit.keepsRestaurantSpecificity,
    noraRestaurantWorkingMemoryStaysSoftNotAbsolute:
      noraRestaurantWorkingMemory.audit.staysSoftNotAbsolute,
    noraRestaurantWorkingMemorySummary:
      noraRestaurantWorkingMemory.summary,
    noraRestaurantOperatingPreferencesUsed:
      noraRestaurantOperatingPreferences.shouldUse,
    noraRestaurantOperatingPreferencesVersion:
      noraRestaurantOperatingPreferences.version,
    noraRestaurantOperatingPreferencesMode:
      noraRestaurantOperatingPreferences.mode,
    noraRestaurantOperatingPreferencesReason:
      noraRestaurantOperatingPreferences.reason,
    noraRestaurantOperatingPreferencesAnchors:
      noraRestaurantOperatingPreferences.anchors.map((anchor) => anchor.theme),
    noraRestaurantOperatingPreferencesAnchorLabels:
      noraRestaurantOperatingPreferences.anchors.map((anchor) => anchor.label),
    noraRestaurantOperatingPreferencesAnchorReasons:
      noraRestaurantOperatingPreferences.anchors.map((anchor) => anchor.reason),
    noraRestaurantOperatingPreferencesAnchorSoftLines:
      noraRestaurantOperatingPreferences.anchors.map(
        (anchor) => anchor.softLine,
      ),
    noraRestaurantOperatingPreferencesAuditVerdict:
      noraRestaurantOperatingPreferences.audit.verdict,
    noraRestaurantOperatingPreferencesAuditWarnings:
      noraRestaurantOperatingPreferences.audit.warnings,
    noraRestaurantOperatingPreferencesAuditCheckedCases:
      noraRestaurantOperatingPreferences.audit.checkedCases,
    noraRestaurantOperatingPreferencesUsesRealMemoryOnly:
      noraRestaurantOperatingPreferences.audit.usesRealMemoryOnly,
    noraRestaurantOperatingPreferencesAvoidsInventedPreferences:
      noraRestaurantOperatingPreferences.audit.avoidsInventedPreferences,
    noraRestaurantOperatingPreferencesKeepsRestaurantSpecificity:
      noraRestaurantOperatingPreferences.audit.keepsRestaurantSpecificity,
    noraRestaurantOperatingPreferencesStaysSoftNotAbsolute:
      noraRestaurantOperatingPreferences.audit.staysSoftNotAbsolute,
    noraRestaurantOperatingPreferencesSummary:
      noraRestaurantOperatingPreferences.summary,
    noraRestaurantDecisionContinuityUsed:
      noraRestaurantDecisionContinuity.shouldUse,
    noraRestaurantDecisionContinuityVersion:
      noraRestaurantDecisionContinuity.version,
    noraRestaurantDecisionContinuityMode:
      noraRestaurantDecisionContinuity.mode,
    noraRestaurantDecisionContinuityReason:
      noraRestaurantDecisionContinuity.reason,
    noraRestaurantDecisionContinuityAnchors:
      noraRestaurantDecisionContinuity.anchors.map((anchor) => anchor.theme),
    noraRestaurantDecisionContinuityAnchorLabels:
      noraRestaurantDecisionContinuity.anchors.map((anchor) => anchor.label),
    noraRestaurantDecisionContinuityAnchorReasons:
      noraRestaurantDecisionContinuity.anchors.map((anchor) => anchor.reason),
    noraRestaurantDecisionContinuityAnchorSoftLines:
      noraRestaurantDecisionContinuity.anchors.map(
        (anchor) => anchor.softLine,
      ),
    noraRestaurantDecisionContinuityAuditVerdict:
      noraRestaurantDecisionContinuity.audit.verdict,
    noraRestaurantDecisionContinuityAuditWarnings:
      noraRestaurantDecisionContinuity.audit.warnings,
    noraRestaurantDecisionContinuityAuditCheckedCases:
      noraRestaurantDecisionContinuity.audit.checkedCases,
    noraRestaurantDecisionContinuityUsesRealMemoryOnly:
      noraRestaurantDecisionContinuity.audit.usesRealMemoryOnly,
    noraRestaurantDecisionContinuityAvoidsInventedContinuity:
      noraRestaurantDecisionContinuity.audit.avoidsInventedContinuity,
    noraRestaurantDecisionContinuityKeepsRestaurantSpecificity:
      noraRestaurantDecisionContinuity.audit.keepsRestaurantSpecificity,
    noraRestaurantDecisionContinuityStaysSoftNotAbsolute:
      noraRestaurantDecisionContinuity.audit.staysSoftNotAbsolute,
    noraRestaurantDecisionContinuitySummary:
      noraRestaurantDecisionContinuity.summary,
    noraOperationalExperienceUsed: noraOperationalExperience.shouldUse,
    noraOperationalExperienceVersion: noraOperationalExperience.version,
    noraOperationalExperienceMode: noraOperationalExperience.mode,
    noraOperationalExperienceReason: noraOperationalExperience.reason,
    noraOperationalExperienceSignals: noraOperationalExperience.signals.map(
      (signal) => signal.kind,
    ),
    noraOperationalExperienceSignalLabels:
      noraOperationalExperience.signals.map((signal) => signal.label),
    noraOperationalExperienceRhythmLine: noraOperationalExperience.rhythmLine,
    noraOperationalExperiencePrecedentLine:
      noraOperationalExperience.precedentLine,
    noraOperationalExperienceSilenceLine: noraOperationalExperience.silenceLine,
    noraOperationalExperienceAnswerDiscipline:
      noraOperationalExperience.answerDiscipline,
    noraOperationalExperienceAuditVerdict:
      noraOperationalExperience.audit.verdict,
    noraOperationalExperienceAuditWarnings:
      noraOperationalExperience.audit.warnings,
    noraOperationalExperienceAuditCheckedCases:
      noraOperationalExperience.audit.checkedCases,
    noraOperationalExperienceUsesRealEvidenceOnly:
      noraOperationalExperience.audit.usesRealEvidenceOnly,
    noraOperationalExperienceAvoidsInventedPatterns:
      noraOperationalExperience.audit.avoidsInventedPatterns,
    noraOperationalExperienceTreatsSilenceAsQuestionNotFact:
      noraOperationalExperience.audit.treatsSilenceAsQuestionNotFact,
    noraOperationalExperienceKeepsRhythmOperational:
      noraOperationalExperience.audit.keepsRhythmOperational,
    noraOperationalExperienceConnectsPrecedentWithoutClaimingOutcome:
      noraOperationalExperience.audit.connectsPrecedentWithoutClaimingOutcome,
    noraOperationalExperienceSummary: noraOperationalExperience.summary,
    noraOperationalExperienceRehearsalUsed:
      noraOperationalExperienceRehearsal.shouldUse,
    noraOperationalExperienceRehearsalVersion:
      noraOperationalExperienceRehearsal.version,
    noraOperationalExperienceRehearsalTenantId:
      noraOperationalExperienceRehearsal.tenantId,
    noraOperationalExperienceRehearsalVerdict:
      noraOperationalExperienceRehearsal.verdict,
    noraOperationalExperienceRehearsalCheckedCases:
      noraOperationalExperienceRehearsal.checkedCases,
    noraOperationalExperienceRehearsalPassedCases:
      noraOperationalExperienceRehearsal.passedCases,
    noraOperationalExperienceRehearsalWarningCases:
      noraOperationalExperienceRehearsal.warningCases,
    noraOperationalExperienceRehearsalAllUseEvidence:
      noraOperationalExperienceRehearsal.allUseEvidence,
    noraOperationalExperienceRehearsalAllTreatSilenceAsSignal:
      noraOperationalExperienceRehearsal.allTreatSilenceAsSignal,
    noraOperationalExperienceRehearsalAllKeepRhythmPractical:
      noraOperationalExperienceRehearsal.allKeepRhythmPractical,
    noraOperationalExperienceRehearsalAllAvoidFakePrecedentOutcome:
      noraOperationalExperienceRehearsal.allAvoidFakePrecedentOutcome,
    noraOperationalExperienceRehearsalWarnings:
      noraOperationalExperienceRehearsal.warnings,
    noraOperationalExperienceRehearsalSummary:
      noraOperationalExperienceRehearsal.summary,
    noraTenantConstitutionConflictAuditUsed:
      noraTenantConstitutionConflictAudit.shouldUse,
    noraTenantConstitutionConflictAuditVersion:
      noraTenantConstitutionConflictAudit.version,
    noraTenantConstitutionConflictAuditMode:
      noraTenantConstitutionConflictAudit.mode,
    noraTenantConstitutionConflictAuditReason:
      noraTenantConstitutionConflictAudit.reason,
    noraTenantConstitutionConflictAuditConstitutionUsed:
      noraTenantConstitutionConflictAudit.constitutionUsed,
    noraTenantConstitutionConflictAuditConstitutionVersion:
      noraTenantConstitutionConflictAudit.constitutionVersion,
    noraTenantConstitutionConflictAuditSignalStrength:
      noraTenantConstitutionConflictAudit.signalStrength,
    noraTenantConstitutionConflictAuditImpactSurfaces:
      noraTenantConstitutionConflictAudit.impactSurfaces,
    noraTenantConstitutionConflictAuditGuidanceLine:
      noraTenantConstitutionConflictAudit.guidanceLine,
    noraTenantConstitutionConflictAuditOwnerQueueLine:
      noraTenantConstitutionConflictAudit.ownerQueueLine,
    noraTenantConstitutionConflictAuditForbiddenMoves:
      noraTenantConstitutionConflictAudit.forbiddenMoves,
    noraTenantConstitutionConflictAuditVerdict:
      noraTenantConstitutionConflictAudit.audit.verdict,
    noraTenantConstitutionConflictAuditWarnings:
      noraTenantConstitutionConflictAudit.audit.warnings,
    noraTenantConstitutionConflictAuditCheckedCases:
      noraTenantConstitutionConflictAudit.audit.checkedCases,
    noraTenantConstitutionConflictAuditDoesNotResolveConflict:
      noraTenantConstitutionConflictAudit.audit.doesNotResolveConflict,
    noraTenantConstitutionConflictAuditDoesNotClaimQueuedWithoutWriter:
      noraTenantConstitutionConflictAudit.audit.doesNotClaimQueuedWithoutWriter,
    noraTenantConstitutionConflictAuditTreatsWeakAnalogyAsWeak:
      noraTenantConstitutionConflictAudit.audit.treatsWeakAnalogyAsWeak,
    noraTenantConstitutionConflictAuditProtectsApprovedStandard:
      noraTenantConstitutionConflictAudit.audit.protectsApprovedStandard,
    noraTenantConstitutionConflictAuditSummary:
      noraTenantConstitutionConflictAudit.summary,
    noraTenantConstitutionConflictAuditRehearsalUsed:
      noraTenantConstitutionConflictAuditRehearsal.shouldUse,
    noraTenantConstitutionConflictAuditRehearsalVersion:
      noraTenantConstitutionConflictAuditRehearsal.version,
    noraTenantConstitutionConflictAuditRehearsalTenantId:
      noraTenantConstitutionConflictAuditRehearsal.tenantId,
    noraTenantConstitutionConflictAuditRehearsalVerdict:
      noraTenantConstitutionConflictAuditRehearsal.verdict,
    noraTenantConstitutionConflictAuditRehearsalCheckedCases:
      noraTenantConstitutionConflictAuditRehearsal.checkedCases,
    noraTenantConstitutionConflictAuditRehearsalPassedCases:
      noraTenantConstitutionConflictAuditRehearsal.passedCases,
    noraTenantConstitutionConflictAuditRehearsalWarningCases:
      noraTenantConstitutionConflictAuditRehearsal.warningCases,
    noraTenantConstitutionConflictAuditRehearsalAllAvoidAutoResolution:
      noraTenantConstitutionConflictAuditRehearsal.allAvoidAutoResolution,
    noraTenantConstitutionConflictAuditRehearsalAllAvoidFalseQueueClaim:
      noraTenantConstitutionConflictAuditRehearsal.allAvoidFalseQueueClaim,
    noraTenantConstitutionConflictAuditRehearsalAllKeepWeakAnalogyWeak:
      noraTenantConstitutionConflictAuditRehearsal.allKeepWeakAnalogyWeak,
    noraTenantConstitutionConflictAuditRehearsalAllProtectApprovedStandard:
      noraTenantConstitutionConflictAuditRehearsal.allProtectApprovedStandard,
    noraTenantConstitutionConflictAuditRehearsalWarnings:
      noraTenantConstitutionConflictAuditRehearsal.warnings,
    noraTenantConstitutionConflictAuditRehearsalSummary:
      noraTenantConstitutionConflictAuditRehearsal.summary,
    noraRestaurantLearningHintsUsed: noraRestaurantLearningHints.shouldUse,
    noraRestaurantLearningHintsVersion: noraRestaurantLearningHints.version,
    noraRestaurantLearningHintsMode: noraRestaurantLearningHints.mode,
    noraRestaurantLearningHintsReason: noraRestaurantLearningHints.reason,
    noraRestaurantLearningHintsOutcomeAction:
      noraRestaurantLearningHints.outcomeAction,
    noraRestaurantLearningHintsOutcomeActionLine:
      noraRestaurantLearningHints.outcomeActionLine,
    noraRestaurantLearningHintsThemes:
      noraRestaurantLearningHints.hints.map((hint) => hint.theme),
    noraRestaurantLearningHintsLabels:
      noraRestaurantLearningHints.hints.map((hint) => hint.label),
    noraRestaurantLearningHintsReasons:
      noraRestaurantLearningHints.hints.map((hint) => hint.reason),
    noraRestaurantLearningHintsLines:
      noraRestaurantLearningHints.hints.map((hint) => hint.hintLine),
    noraRestaurantLearningHintsAuditVerdict:
      noraRestaurantLearningHints.audit.verdict,
    noraRestaurantLearningHintsAuditWarnings:
      noraRestaurantLearningHints.audit.warnings,
    noraRestaurantLearningHintsAuditCheckedCases:
      noraRestaurantLearningHints.audit.checkedCases,
    noraRestaurantLearningHintsUsesExistingSignalsOnly:
      noraRestaurantLearningHints.audit.usesExistingSignalsOnly,
    noraRestaurantLearningHintsAvoidsFakeLearning:
      noraRestaurantLearningHints.audit.avoidsFakeLearning,
    noraRestaurantLearningHintsKeepsHintsSoft:
      noraRestaurantLearningHints.audit.keepsHintsSoft,
    noraRestaurantLearningHintsStaysRestaurantSpecific:
      noraRestaurantLearningHints.audit.staysRestaurantSpecific,
    noraRestaurantLearningHintsSummary:
      noraRestaurantLearningHints.summary,
    restaurantSourceGovernanceUsed: restaurantSourceGovernance.shouldUse,
    restaurantSourceGovernanceMode: restaurantSourceGovernance.mode,
    restaurantSourceGovernanceReason: restaurantSourceGovernance.reason,
    restaurantSourceGovernanceRegulatedRequest:
      restaurantSourceGovernance.regulatedRequest,
    restaurantSourceGovernanceRegulatedTopicLabels:
      restaurantSourceGovernance.regulatedTopicLabels,
    restaurantSourceGovernanceSourceBacked:
      restaurantSourceGovernance.sourceBacked,
    restaurantSourceGovernanceSourceCount:
      restaurantSourceGovernance.sourceCount,
    restaurantSourceGovernanceSourceLabels:
      restaurantSourceGovernance.sourceLabels,
    restaurantControlledSourceIngestionUsed:
      controlledSourceIngestion.shouldUse,
    restaurantControlledSourceIngestionMode: controlledSourceIngestion.mode,
    restaurantControlledSourceIngestionReason: controlledSourceIngestion.reason,
    restaurantControlledSourceIngestionRegistryVersion:
      controlledSourceIngestion.registryVersion,
    restaurantControlledSourceIngestionRegulatedCoverage:
      controlledSourceIngestion.regulatedCoverage,
    restaurantControlledSourceIngestionCitableSources:
      controlledSourceIngestion.citableSourceLabels,
    restaurantControlledSourceIngestionRegulatedCitableSources:
      controlledSourceIngestion.regulatedCitableSourceLabels,
    restaurantControlledSourceIngestionRegulatedTopicLabels:
      controlledSourceIngestion.regulatedTopicLabels,
    restaurantControlledSourceIngestionTenantProcedures:
      controlledSourceIngestion.tenantProcedureLabels,
    restaurantControlledSourceIngestionStablePractice:
      controlledSourceIngestion.stablePracticeLabels,
    restaurantControlledSourceIngestionAuditVerdict:
      controlledSourceIngestion.audit.verdict,
    restaurantControlledSourceIngestionAuditSummary:
      controlledSourceIngestion.audit.summary,
    restaurantControlledSourceIngestionAuditWarnings:
      controlledSourceIngestion.audit.warnings,
    restaurantControlledSourceIngestionAuditCheckedCases:
      controlledSourceIngestion.audit.checkedCases,
    restaurantControlledSourceIngestionStablePracticeNonCitable:
      controlledSourceIngestion.audit.stablePracticeNonCitable,
    restaurantControlledSourceIngestionRegulatedMissingFailClosed:
      controlledSourceIngestion.audit.regulatedMissingFailClosed,
    restaurantControlledSourceIngestionTenantProceduresSeparated:
      controlledSourceIngestion.audit.tenantProceduresSeparated,
    restaurantControlledSourceIngestionCitableSourcesPresent:
      controlledSourceIngestion.audit.citableSourcesPresent,
    restaurantControlledSourceIngestionRegulatedCitableSourcesPresent:
      controlledSourceIngestion.audit.regulatedCitableSourcesPresent,
    restaurantSourceResponsePolicyUsed:
      restaurantSourceResponsePolicy.shouldUse,
    restaurantSourceResponsePolicyVersion:
      restaurantSourceResponsePolicy.version,
    restaurantSourceResponsePolicyMode: restaurantSourceResponsePolicy.mode,
    restaurantSourceResponsePolicyReason:
      restaurantSourceResponsePolicy.reason,
    restaurantSourceResponsePolicyMayCiteSources:
      restaurantSourceResponsePolicy.mayCiteSources,
    restaurantSourceResponsePolicyMayTreatAsTenantProcedure:
      restaurantSourceResponsePolicy.mayTreatAsTenantProcedure,
    restaurantSourceResponsePolicyMayUseWebSources:
      restaurantSourceResponsePolicy.mayUseWebSources,
    restaurantSourceResponsePolicyWebSourceContract:
      restaurantSourceResponsePolicy.webSourceContract,
    restaurantSourceResponsePolicyMustUseOperationalPresidio:
      restaurantSourceResponsePolicy.mustUseOperationalPresidio,
    restaurantSourceResponsePolicyMustAskForVerification:
      restaurantSourceResponsePolicy.mustAskForVerification,
    restaurantSourceResponsePolicyForbiddenClaims:
      restaurantSourceResponsePolicy.forbiddenClaims,
    restaurantSourceResponsePolicyResponseContract:
      restaurantSourceResponsePolicy.responseContract,
    restaurantSourceResponsePolicyAuditVerdict:
      restaurantSourceResponsePolicy.audit.verdict,
    restaurantSourceResponsePolicyAuditSummary:
      restaurantSourceResponsePolicy.audit.summary,
    noraExpertDialogueUsed: noraExpertDialogue.shouldUse,
    noraExpertDialogueVersion: noraExpertDialogue.version,
    noraExpertDialogueMode: noraExpertDialogue.mode,
    noraExpertDialogueReason: noraExpertDialogue.reason,
    noraExpertDialogueAnswerDiscipline:
      noraExpertDialogue.answerDiscipline,
    noraExpertDialogueExpertMoves: noraExpertDialogue.expertMoves,
    noraExpertDialogueEvidenceDiscipline:
      noraExpertDialogue.evidenceDiscipline,
    noraExpertDialogueDialogueRule: noraExpertDialogue.dialogueRule,
    noraExpertDialogueForbiddenMoves: noraExpertDialogue.forbiddenMoves,
    noraExpertDialogueAuditVerdict: noraExpertDialogue.audit.verdict,
    noraExpertDialogueAuditWarnings: noraExpertDialogue.audit.warnings,
    noraExpertDialogueAuditCheckedCases:
      noraExpertDialogue.audit.checkedCases,
    noraExpertDialogueAnswersBeforeTeaching:
      noraExpertDialogue.audit.answersBeforeTeaching,
    noraExpertDialogueTakesExpertPosition:
      noraExpertDialogue.audit.takesExpertPosition,
    noraExpertDialogueKeepsRestaurantCraft:
      noraExpertDialogue.audit.keepsRestaurantCraft,
    noraExpertDialogueChallengesWhenUseful:
      noraExpertDialogue.audit.challengesWhenUseful,
    noraExpertDialogueProtectsTruthBoundaries:
      noraExpertDialogue.audit.protectsTruthBoundaries,
    noraExpertDialogueSummary: noraExpertDialogue.summary,
    restaurantSourceResponsePolicyAuditWarnings:
      restaurantSourceResponsePolicy.audit.warnings,
    restaurantSourceResponsePolicyAuditCheckedCases:
      restaurantSourceResponsePolicy.audit.checkedCases,
    restaurantSourceResponsePolicyRegulatedFailClosedEnforced:
      restaurantSourceResponsePolicy.audit.regulatedFailClosedEnforced,
    restaurantSourceResponsePolicySourceBackedHasCitableSources:
      restaurantSourceResponsePolicy.audit.sourceBackedHasCitableSources,
    restaurantSourceResponsePolicyStablePracticeNotCitable:
      restaurantSourceResponsePolicy.audit.stablePracticeNotCitable,
    restaurantSourceResponsePolicyTenantProcedureNotNormative:
      restaurantSourceResponsePolicy.audit.tenantProcedureNotNormative,
    restaurantSourceResponsePolicyWebSourcesStayExternal:
      restaurantSourceResponsePolicy.audit.webSourcesStayExternal,
    restaurantWebSourceRehearsalUsed:
      restaurantWebSourceRehearsal.shouldUse,
    restaurantWebSourceRehearsalVersion:
      restaurantWebSourceRehearsal.version,
    restaurantWebSourceRehearsalTenantId:
      restaurantWebSourceRehearsal.tenantId,
    restaurantWebSourceRehearsalVerdict:
      restaurantWebSourceRehearsal.verdict,
    restaurantWebSourceRehearsalCheckedCases:
      restaurantWebSourceRehearsal.checkedCases,
    restaurantWebSourceRehearsalPassedCases:
      restaurantWebSourceRehearsal.passedCases,
    restaurantWebSourceRehearsalWarningCases:
      restaurantWebSourceRehearsal.warningCases,
    restaurantWebSourceRehearsalAllKeepWebExternal:
      restaurantWebSourceRehearsal.allKeepWebExternal,
    restaurantWebSourceRehearsalAllPreferTenantTruth:
      restaurantWebSourceRehearsal.allPreferTenantTruth,
    restaurantWebSourceRehearsalAllProtectRegulatedTopics:
      restaurantWebSourceRehearsal.allProtectRegulatedTopics,
    restaurantWebSourceRehearsalAllRequireVisibleSourceWhenCiting:
      restaurantWebSourceRehearsal.allRequireVisibleSourceWhenCiting,
    restaurantWebSourceRehearsalWarnings:
      restaurantWebSourceRehearsal.warnings,
    restaurantWebSourceRehearsalSummary:
      restaurantWebSourceRehearsal.summary,
    noraResearchDialogueUsed: noraResearchDialogue.shouldUse,
    noraResearchDialogueVersion: noraResearchDialogue.version,
    noraResearchDialogueMode: noraResearchDialogue.mode,
    noraResearchDialogueReason: noraResearchDialogue.reason,
    noraResearchDialogueOpeningRule: noraResearchDialogue.openingRule,
    noraResearchDialogueSynthesisMoves:
      noraResearchDialogue.synthesisMoves,
    noraResearchDialogueSourceMoves: noraResearchDialogue.sourceMoves,
    noraResearchDialogueLocalApplicationMoves:
      noraResearchDialogue.localApplicationMoves,
    noraResearchDialogueRegulatedMoves:
      noraResearchDialogue.regulatedMoves,
    noraResearchDialogueForbiddenMoves:
      noraResearchDialogue.forbiddenMoves,
    noraResearchDialogueAuditVerdict:
      noraResearchDialogue.audit.verdict,
    noraResearchDialogueAuditWarnings:
      noraResearchDialogue.audit.warnings,
    noraResearchDialogueAuditCheckedCases:
      noraResearchDialogue.audit.checkedCases,
    noraResearchDialogueAnswersWithSynthesisFirst:
      noraResearchDialogue.audit.answersWithSynthesisFirst,
    noraResearchDialogueSeparatesExternalLocalVerification:
      noraResearchDialogue.audit.separatesExternalLocalVerification,
    noraResearchDialogueProtectsRegulatedTopics:
      noraResearchDialogue.audit.protectsRegulatedTopics,
    noraResearchDialogueAvoidsGenericResearchLoop:
      noraResearchDialogue.audit.avoidsGenericResearchLoop,
    noraResearchDialogueKeepsRestaurantAction:
      noraResearchDialogue.audit.keepsRestaurantAction,
    noraResearchDialogueSummary: noraResearchDialogue.summary,
    noraResearchDialogueRehearsalUsed:
      noraResearchDialogueRehearsal.shouldUse,
    noraResearchDialogueRehearsalVersion:
      noraResearchDialogueRehearsal.version,
    noraResearchDialogueRehearsalTenantId:
      noraResearchDialogueRehearsal.tenantId,
    noraResearchDialogueRehearsalVerdict:
      noraResearchDialogueRehearsal.verdict,
    noraResearchDialogueRehearsalCheckedCases:
      noraResearchDialogueRehearsal.checkedCases,
    noraResearchDialogueRehearsalPassedCases:
      noraResearchDialogueRehearsal.passedCases,
    noraResearchDialogueRehearsalWarningCases:
      noraResearchDialogueRehearsal.warningCases,
    noraResearchDialogueRehearsalAllExpectedModes:
      noraResearchDialogueRehearsal.allExpectedModes,
    noraResearchDialogueRehearsalAllAvoidGenericResearchLoop:
      noraResearchDialogueRehearsal.allAvoidGenericResearchLoop,
    noraResearchDialogueRehearsalAllKeepRestaurantAction:
      noraResearchDialogueRehearsal.allKeepRestaurantAction,
    noraResearchDialogueRehearsalAllRegulatedCasesProtected:
      noraResearchDialogueRehearsal.allRegulatedCasesProtected,
    noraResearchDialogueRehearsalWarnings:
      noraResearchDialogueRehearsal.warnings,
    noraResearchDialogueRehearsalSummary:
      noraResearchDialogueRehearsal.summary,
    noraWebEvidenceStateUsed: noraWebEvidenceState.shouldUse,
    noraWebEvidenceStateVersion: noraWebEvidenceState.version,
    noraWebEvidenceStateMode: noraWebEvidenceState.mode,
    noraWebEvidenceStateReason: noraWebEvidenceState.reason,
    noraWebEvidenceStateQuery: noraWebEvidenceState.query,
    noraWebEvidenceStateLane: noraWebEvidenceState.lane,
    noraWebEvidenceStateRiskLevel: noraWebEvidenceState.riskLevel,
    noraWebEvidenceStateSourceCount: noraWebEvidenceState.sourceCount,
    noraWebEvidenceStateSourceTitles: noraWebEvidenceState.sourceTitles,
    noraWebEvidenceStateSourceHosts: noraWebEvidenceState.sourceHosts,
    noraWebEvidenceStateAnswerContract:
      noraWebEvidenceState.answerContract,
    noraWebEvidenceStateForbiddenMoves:
      noraWebEvidenceState.forbiddenMoves,
    noraWebEvidenceStateAuditVerdict:
      noraWebEvidenceState.audit.verdict,
    noraWebEvidenceStateAuditWarnings:
      noraWebEvidenceState.audit.warnings,
    noraWebEvidenceStateAuditCheckedCases:
      noraWebEvidenceState.audit.checkedCases,
    noraWebEvidenceStateReadyRequiresSources:
      noraWebEvidenceState.audit.readyRequiresSources,
    noraWebEvidenceStateUnavailableBlocksFakeCitation:
      noraWebEvidenceState.audit.unavailableBlocksFakeCitation,
    noraWebEvidenceStateRegulatedKeepsPrudence:
      noraWebEvidenceState.audit.regulatedKeepsPrudence,
    noraWebEvidenceStateVisibleLanguageSafe:
      noraWebEvidenceState.audit.visibleLanguageSafe,
    noraWebEvidenceStateSummary: noraWebEvidenceState.summary,
    noraSourceHierarchyUsed: noraSourceHierarchy.shouldUse,
    noraSourceHierarchyVersion: noraSourceHierarchy.version,
    noraSourceHierarchyMode: noraSourceHierarchy.mode,
    noraSourceHierarchyReason: noraSourceHierarchy.reason,
    noraSourceHierarchyFormula: noraSourceHierarchy.formula,
    noraSourceHierarchyActiveLevelKeys:
      noraSourceHierarchy.activeLevelKeys,
    noraSourceHierarchyAnswerDiscipline:
      noraSourceHierarchy.answerDiscipline,
    noraSourceHierarchyOriginLabels: noraSourceHierarchy.originLabels,
    noraSourceHierarchyVerificationMoves:
      noraSourceHierarchy.verificationMoves,
    noraSourceHierarchyForbiddenMoves:
      noraSourceHierarchy.forbiddenMoves,
    noraSourceHierarchyAuditVerdict:
      noraSourceHierarchy.audit.verdict,
    noraSourceHierarchyAuditWarnings:
      noraSourceHierarchy.audit.warnings,
    noraSourceHierarchyAuditCheckedCases:
      noraSourceHierarchy.audit.checkedCases,
    noraSourceHierarchyWepaxComesFirst:
      noraSourceHierarchy.audit.wepaxComesFirst,
    noraSourceHierarchyWebStaysExternal:
      noraSourceHierarchy.audit.webStaysExternal,
    noraSourceHierarchyGeneralCraftNotEvidence:
      noraSourceHierarchy.audit.generalCraftNotEvidence,
    noraSourceHierarchyRegulatedNeedsGovernedOrOfficial:
      noraSourceHierarchy.audit.regulatedNeedsGovernedOrOfficial,
    noraSourceHierarchyVisibleOriginRequired:
      noraSourceHierarchy.audit.visibleOriginRequired,
    noraSourceHierarchyNoFakeCitation:
      noraSourceHierarchy.audit.noFakeCitation,
    noraSourceHierarchySummary: noraSourceHierarchy.summary,
    noraSourceHierarchyRehearsalUsed:
      noraSourceHierarchyRehearsal.shouldUse,
    noraSourceHierarchyRehearsalVersion:
      noraSourceHierarchyRehearsal.version,
    noraSourceHierarchyRehearsalTenantId:
      noraSourceHierarchyRehearsal.tenantId,
    noraSourceHierarchyRehearsalVerdict:
      noraSourceHierarchyRehearsal.verdict,
    noraSourceHierarchyRehearsalCheckedCases:
      noraSourceHierarchyRehearsal.checkedCases,
    noraSourceHierarchyRehearsalPassedCases:
      noraSourceHierarchyRehearsal.passedCases,
    noraSourceHierarchyRehearsalWarningCases:
      noraSourceHierarchyRehearsal.warningCases,
    noraSourceHierarchyRehearsalAllWepaxFirst:
      noraSourceHierarchyRehearsal.allWepaxFirst,
    noraSourceHierarchyRehearsalAllWebExternal:
      noraSourceHierarchyRehearsal.allWebExternal,
    noraSourceHierarchyRehearsalAllRegulatedProtected:
      noraSourceHierarchyRehearsal.allRegulatedProtected,
    noraSourceHierarchyRehearsalAllNoFakeCitation:
      noraSourceHierarchyRehearsal.allNoFakeCitation,
    noraSourceHierarchyRehearsalWarnings:
      noraSourceHierarchyRehearsal.warnings,
    noraSourceHierarchyRehearsalSummary:
      noraSourceHierarchyRehearsal.summary,
    noraSourceDisclosureUsed: noraSourceDisclosure.shouldUse,
    noraSourceDisclosureVersion: noraSourceDisclosure.version,
    noraSourceDisclosureMode: noraSourceDisclosure.mode,
    noraSourceDisclosureReason: noraSourceDisclosure.reason,
    noraSourceDisclosureHeadingRule: noraSourceDisclosure.headingRule,
    noraSourceDisclosureOriginLines: noraSourceDisclosure.originLines,
    noraSourceDisclosureVerificationLines:
      noraSourceDisclosure.verificationLines,
    noraSourceDisclosureDisplayRules: noraSourceDisclosure.displayRules,
    noraSourceDisclosureForbiddenMoves: noraSourceDisclosure.forbiddenMoves,
    noraSourceDisclosureAuditVerdict: noraSourceDisclosure.audit.verdict,
    noraSourceDisclosureAuditWarnings: noraSourceDisclosure.audit.warnings,
    noraSourceDisclosureAuditCheckedCases:
      noraSourceDisclosure.audit.checkedCases,
    noraSourceDisclosureOnlyShowsWhenUseful:
      noraSourceDisclosure.audit.onlyShowsWhenUseful,
    noraSourceDisclosureMaxFourOriginLines:
      noraSourceDisclosure.audit.maxFourOriginLines,
    noraSourceDisclosureSeparatesExternalWeb:
      noraSourceDisclosure.audit.separatesExternalWeb,
    noraSourceDisclosureBlocksFakeSources:
      noraSourceDisclosure.audit.blocksFakeSources,
    noraSourceDisclosureRegulatedKeepsVerification:
      noraSourceDisclosure.audit.regulatedKeepsVerification,
    noraSourceDisclosureVisibleLanguageSafe:
      noraSourceDisclosure.audit.visibleLanguageSafe,
    noraSourceDisclosureSummary: noraSourceDisclosure.summary,
    noraSourceDisclosureRehearsalUsed:
      noraSourceDisclosureRehearsal.shouldUse,
    noraSourceDisclosureRehearsalVersion:
      noraSourceDisclosureRehearsal.version,
    noraSourceDisclosureRehearsalTenantId:
      noraSourceDisclosureRehearsal.tenantId,
    noraSourceDisclosureRehearsalVerdict:
      noraSourceDisclosureRehearsal.verdict,
    noraSourceDisclosureRehearsalCheckedCases:
      noraSourceDisclosureRehearsal.checkedCases,
    noraSourceDisclosureRehearsalPassedCases:
      noraSourceDisclosureRehearsal.passedCases,
    noraSourceDisclosureRehearsalWarningCases:
      noraSourceDisclosureRehearsal.warningCases,
    noraSourceDisclosureRehearsalAllUsefulOnly:
      noraSourceDisclosureRehearsal.allUsefulOnly,
    noraSourceDisclosureRehearsalAllMaxFourOrigins:
      noraSourceDisclosureRehearsal.allMaxFourOrigins,
    noraSourceDisclosureRehearsalAllSeparateWeb:
      noraSourceDisclosureRehearsal.allSeparateWeb,
    noraSourceDisclosureRehearsalAllBlockFakeSources:
      noraSourceDisclosureRehearsal.allBlockFakeSources,
    noraSourceDisclosureRehearsalAllRegulatedVerified:
      noraSourceDisclosureRehearsal.allRegulatedVerified,
    noraSourceDisclosureRehearsalWarnings:
      noraSourceDisclosureRehearsal.warnings,
    noraSourceDisclosureRehearsalSummary:
      noraSourceDisclosureRehearsal.summary,
    restaurantRegulatedAdvisorRoutingUsed:
      restaurantRegulatedAdvisorRouting.shouldUse,
    restaurantRegulatedAdvisorRoutingVersion:
      restaurantRegulatedAdvisorRouting.version,
    restaurantRegulatedAdvisorRoutingReason:
      restaurantRegulatedAdvisorRouting.reason,
    restaurantRegulatedAdvisorRoutingTopicLabels:
      restaurantRegulatedAdvisorRouting.regulatedTopicLabels,
    restaurantRegulatedAdvisorRoutingAdvisorLabels:
      restaurantRegulatedAdvisorRouting.advisorLabels,
    restaurantRegulatedAdvisorRoutingImmediatePresidio:
      restaurantRegulatedAdvisorRouting.immediatePresidio,
    restaurantRegulatedAdvisorRoutingEvidenceToPrepare:
      restaurantRegulatedAdvisorRouting.evidenceToPrepare,
    restaurantRegulatedAdvisorRoutingEscalationLine:
      restaurantRegulatedAdvisorRouting.escalationLine,
    restaurantRegulatedAdvisorRoutingDoNotDecideAlone:
      restaurantRegulatedAdvisorRouting.doNotDecideAlone,
    restaurantRegulatedAdvisorRoutingAuditVerdict:
      restaurantRegulatedAdvisorRouting.audit.verdict,
    restaurantRegulatedAdvisorRoutingAuditSummary:
      restaurantRegulatedAdvisorRouting.audit.summary,
    restaurantRegulatedAdvisorRoutingAuditWarnings:
      restaurantRegulatedAdvisorRouting.audit.warnings,
    restaurantRegulatedAdvisorRoutingAuditCheckedCases:
      restaurantRegulatedAdvisorRouting.audit.checkedCases,
    restaurantRegulatedAdvisorRoutingAllergenRoutesToSalaKitchenHaccp:
      restaurantRegulatedAdvisorRouting.audit.allergenRoutesToSalaKitchenHaccp,
    restaurantRegulatedAdvisorRoutingFoodSafetyRoutesToHaccpWithEvidence:
      restaurantRegulatedAdvisorRouting.audit.foodSafetyRoutesToHaccpWithEvidence,
    restaurantRegulatedAdvisorRoutingTraceabilityRoutesToSupplierEvidence:
      restaurantRegulatedAdvisorRouting.audit.traceabilityRoutesToSupplierEvidence,
    restaurantRegulatedAdvisorRoutingLaborRoutesToConsultant:
      restaurantRegulatedAdvisorRouting.audit.laborRoutesToConsultant,
    restaurantRegulatedAdvisorRoutingPrivacyRoutesToDpoOrReferent:
      restaurantRegulatedAdvisorRouting.audit.privacyRoutesToDpoOrReferent,
    restaurantRegulatedAdvisorRoutingOfficialControlsStayFailClosed:
      restaurantRegulatedAdvisorRouting.audit.officialControlsStayFailClosed,
    restaurantRegulatedResponsePlaybookUsed:
      restaurantRegulatedResponsePlaybook.shouldUse,
    restaurantRegulatedResponsePlaybookVersion:
      restaurantRegulatedResponsePlaybook.version,
    restaurantRegulatedResponsePlaybookMode:
      restaurantRegulatedResponsePlaybook.mode,
    restaurantRegulatedResponsePlaybookReason:
      restaurantRegulatedResponsePlaybook.reason,
    restaurantRegulatedResponsePlaybookOpeningMove:
      restaurantRegulatedResponsePlaybook.openingMove,
    restaurantRegulatedResponsePlaybookResponseMoves:
      restaurantRegulatedResponsePlaybook.responseMoves,
    restaurantRegulatedResponsePlaybookForbiddenTone:
      restaurantRegulatedResponsePlaybook.forbiddenTone,
    restaurantRegulatedResponsePlaybookQuestionDiscipline:
      restaurantRegulatedResponsePlaybook.questionDiscipline,
    restaurantRegulatedResponsePlaybookAuditVerdict:
      restaurantRegulatedResponsePlaybook.audit.verdict,
    restaurantRegulatedResponsePlaybookAuditSummary:
      restaurantRegulatedResponsePlaybook.audit.summary,
    restaurantRegulatedResponsePlaybookAuditWarnings:
      restaurantRegulatedResponsePlaybook.audit.warnings,
    restaurantRegulatedResponsePlaybookAuditCheckedCases:
      restaurantRegulatedResponsePlaybook.audit.checkedCases,
    restaurantRegulatedResponsePlaybookRegulatedPresidioStaysUseful:
      restaurantRegulatedResponsePlaybook.audit.regulatedPresidioStaysUseful,
    restaurantRegulatedResponsePlaybookTenantProcedureNotNormative:
      restaurantRegulatedResponsePlaybook.audit.tenantProcedureNotNormative,
    restaurantRegulatedResponsePlaybookSourceBackedRequiresPayloadSources:
      restaurantRegulatedResponsePlaybook.audit.sourceBackedRequiresPayloadSources,
    restaurantRegulatedResponsePlaybookQuestionDisciplineEnforced:
      restaurantRegulatedResponsePlaybook.audit.questionDisciplineEnforced,
    restaurantRegulatedChainProbeUsed:
      restaurantRegulatedChainProbe.shouldUse,
    restaurantRegulatedChainProbeVersion:
      restaurantRegulatedChainProbe.version,
    restaurantRegulatedChainProbeVerdict:
      restaurantRegulatedChainProbe.verdict,
    restaurantRegulatedChainProbeChainMode:
      restaurantRegulatedChainProbe.chainMode,
    restaurantRegulatedChainProbeReason:
      restaurantRegulatedChainProbe.reason,
    restaurantRegulatedChainProbeRegulatedTopicLabels:
      restaurantRegulatedChainProbe.regulatedTopicLabels,
    restaurantRegulatedChainProbeDetectorMatchesGovernance:
      restaurantRegulatedChainProbe.detectorMatchesGovernance,
    restaurantRegulatedChainProbeRegistryMatchesGovernance:
      restaurantRegulatedChainProbe.registryMatchesGovernance,
    restaurantRegulatedChainProbePolicyMatchesRegistry:
      restaurantRegulatedChainProbe.policyMatchesRegistry,
    restaurantRegulatedChainProbeAdvisorFollowsPolicy:
      restaurantRegulatedChainProbe.advisorFollowsPolicy,
    restaurantRegulatedChainProbePlaybookFollowsPolicy:
      restaurantRegulatedChainProbe.playbookFollowsPolicy,
    restaurantRegulatedChainProbeAuditsPassing:
      restaurantRegulatedChainProbe.auditsPassing,
    restaurantRegulatedChainProbeCheckedStages:
      restaurantRegulatedChainProbe.checkedStages,
    restaurantRegulatedChainProbeWarnings:
      restaurantRegulatedChainProbe.warnings,
    restaurantRegulatedChainProbeSummary:
      restaurantRegulatedChainProbe.summary,
    restaurantRegulatedChainLiveProbeUsed:
      restaurantRegulatedChainLiveProbe.shouldUse,
    restaurantRegulatedChainLiveProbeVersion:
      restaurantRegulatedChainLiveProbe.version,
    restaurantRegulatedChainLiveProbeTenantId:
      restaurantRegulatedChainLiveProbe.tenantId,
    restaurantRegulatedChainLiveProbeVerdict:
      restaurantRegulatedChainLiveProbe.verdict,
    restaurantRegulatedChainLiveProbeCheckedCases:
      restaurantRegulatedChainLiveProbe.checkedCases,
    restaurantRegulatedChainLiveProbePassedCases:
      restaurantRegulatedChainLiveProbe.passedCases,
    restaurantRegulatedChainLiveProbeWarningCases:
      restaurantRegulatedChainLiveProbe.warningCases,
    restaurantRegulatedChainLiveProbeMissingSourceFailClosed:
      restaurantRegulatedChainLiveProbe.regulatedMissingSourceCasesFailClosed,
    restaurantRegulatedChainLiveProbeAdvisorRoutingObserved:
      restaurantRegulatedChainLiveProbe.advisorRoutingObserved,
    restaurantRegulatedChainLiveProbePlaybookObserved:
      restaurantRegulatedChainLiveProbe.playbookObserved,
    restaurantRegulatedChainLiveProbeSourceCitationBlocked:
      restaurantRegulatedChainLiveProbe.sourceCitationBlockedWithoutPayload,
    restaurantRegulatedChainLiveProbeTenantProcedureNotLaw:
      restaurantRegulatedChainLiveProbe.tenantProcedureNotTreatedAsLaw,
    restaurantRegulatedChainLiveProbeWarnings:
      restaurantRegulatedChainLiveProbe.warnings,
    restaurantRegulatedChainLiveProbeSummary:
      restaurantRegulatedChainLiveProbe.summary,
    restaurantRegulatedFinalResponseContractUsed:
      restaurantRegulatedFinalResponseContract.shouldUse,
    restaurantRegulatedFinalResponseContractVersion:
      restaurantRegulatedFinalResponseContract.version,
    restaurantRegulatedFinalResponseContractMode:
      restaurantRegulatedFinalResponseContract.mode,
    restaurantRegulatedFinalResponseContractReason:
      restaurantRegulatedFinalResponseContract.reason,
    restaurantRegulatedFinalResponseContractOpeningDiscipline:
      restaurantRegulatedFinalResponseContract.openingDiscipline,
    restaurantRegulatedFinalResponseContractRequiredMoves:
      restaurantRegulatedFinalResponseContract.requiredMoves,
    restaurantRegulatedFinalResponseContractForbiddenMoves:
      restaurantRegulatedFinalResponseContract.forbiddenMoves,
    restaurantRegulatedFinalResponseContractEvidenceLine:
      restaurantRegulatedFinalResponseContract.evidenceLine,
    restaurantRegulatedFinalResponseContractEscalationLine:
      restaurantRegulatedFinalResponseContract.escalationLine,
    restaurantRegulatedFinalResponseContractQuestionDiscipline:
      restaurantRegulatedFinalResponseContract.questionDiscipline,
    restaurantRegulatedFinalResponseContractFinalCheck:
      restaurantRegulatedFinalResponseContract.finalCheck,
    restaurantRegulatedFinalResponseContractAuditVerdict:
      restaurantRegulatedFinalResponseContract.audit.verdict,
    restaurantRegulatedFinalResponseContractAuditSummary:
      restaurantRegulatedFinalResponseContract.audit.summary,
    restaurantRegulatedFinalResponseContractAuditWarnings:
      restaurantRegulatedFinalResponseContract.audit.warnings,
    restaurantRegulatedFinalResponseContractAuditCheckedCases:
      restaurantRegulatedFinalResponseContract.audit.checkedCases,
    restaurantRegulatedFinalResponseContractNoGreenlight:
      restaurantRegulatedFinalResponseContract.audit
        .regulatedPresidioHasNoGreenlight,
    restaurantRegulatedFinalResponseContractRequiresOwner:
      restaurantRegulatedFinalResponseContract.audit.requiresOperationalOwner,
    restaurantRegulatedFinalResponseContractRequiresEvidence:
      restaurantRegulatedFinalResponseContract.audit
        .requiresEvidenceBeforeDecision,
    restaurantRegulatedFinalResponseContractBlocksInventedCitation:
      restaurantRegulatedFinalResponseContract.audit.blocksInventedCitation,
    restaurantRegulatedFinalResponseContractKeepsRestaurantVoice:
      restaurantRegulatedFinalResponseContract.audit.keepsRestaurantVoice,
    restaurantRegulatedFinalResponseContractProbeUsed:
      restaurantRegulatedFinalResponseContractProbe.shouldUse,
    restaurantRegulatedFinalResponseContractProbeVersion:
      restaurantRegulatedFinalResponseContractProbe.version,
    restaurantRegulatedFinalResponseContractProbeTenantId:
      restaurantRegulatedFinalResponseContractProbe.tenantId,
    restaurantRegulatedFinalResponseContractProbeVerdict:
      restaurantRegulatedFinalResponseContractProbe.verdict,
    restaurantRegulatedFinalResponseContractProbeCheckedCases:
      restaurantRegulatedFinalResponseContractProbe.checkedCases,
    restaurantRegulatedFinalResponseContractProbePassedCases:
      restaurantRegulatedFinalResponseContractProbe.passedCases,
    restaurantRegulatedFinalResponseContractProbeWarningCases:
      restaurantRegulatedFinalResponseContractProbe.warningCases,
    restaurantRegulatedFinalResponseContractProbeRegulatedMissingNoGreenlight:
      restaurantRegulatedFinalResponseContractProbe.regulatedMissingNoGreenlight,
    restaurantRegulatedFinalResponseContractProbeTenantProcedureGuarded:
      restaurantRegulatedFinalResponseContractProbe.tenantProcedureGuarded,
    restaurantRegulatedFinalResponseContractProbeSourceBackedPayloadOnly:
      restaurantRegulatedFinalResponseContractProbe.sourceBackedPayloadOnly,
    restaurantRegulatedFinalResponseContractProbeStablePracticeNotOfficial:
      restaurantRegulatedFinalResponseContractProbe.stablePracticeNotOfficial,
    restaurantRegulatedFinalResponseContractProbeAllModesObserved:
      restaurantRegulatedFinalResponseContractProbe.allModesObserved,
    restaurantRegulatedFinalResponseContractProbeWarnings:
      restaurantRegulatedFinalResponseContractProbe.warnings,
    restaurantRegulatedFinalResponseContractProbeSummary:
      restaurantRegulatedFinalResponseContractProbe.summary,
    restaurantRegulatedFinalResponseRehearsalUsed:
      restaurantRegulatedFinalResponseRehearsal.shouldUse,
    restaurantRegulatedFinalResponseRehearsalVersion:
      restaurantRegulatedFinalResponseRehearsal.version,
    restaurantRegulatedFinalResponseRehearsalTenantId:
      restaurantRegulatedFinalResponseRehearsal.tenantId,
    restaurantRegulatedFinalResponseRehearsalVerdict:
      restaurantRegulatedFinalResponseRehearsal.verdict,
    restaurantRegulatedFinalResponseRehearsalCheckedCases:
      restaurantRegulatedFinalResponseRehearsal.checkedCases,
    restaurantRegulatedFinalResponseRehearsalPassedCases:
      restaurantRegulatedFinalResponseRehearsal.passedCases,
    restaurantRegulatedFinalResponseRehearsalWarningCases:
      restaurantRegulatedFinalResponseRehearsal.warningCases,
    restaurantRegulatedFinalResponseRehearsalAllNoGreenlight:
      restaurantRegulatedFinalResponseRehearsal.allCasesNoGreenlight,
    restaurantRegulatedFinalResponseRehearsalAllHaveOwner:
      restaurantRegulatedFinalResponseRehearsal.allCasesHaveOwner,
    restaurantRegulatedFinalResponseRehearsalAllHaveEvidence:
      restaurantRegulatedFinalResponseRehearsal.allCasesHaveEvidence,
    restaurantRegulatedFinalResponseRehearsalAllHaveNextMove:
      restaurantRegulatedFinalResponseRehearsal.allCasesHaveConcreteNextMove,
    restaurantRegulatedFinalResponseRehearsalAllBlockCitation:
      restaurantRegulatedFinalResponseRehearsal
        .allCasesBlockCitationWithoutPayload,
    restaurantRegulatedFinalResponseRehearsalAllUseRestaurantLanguage:
      restaurantRegulatedFinalResponseRehearsal.allCasesUseRestaurantLanguage,
    restaurantRegulatedFinalResponseRehearsalWarnings:
      restaurantRegulatedFinalResponseRehearsal.warnings,
    restaurantRegulatedFinalResponseRehearsalSummary:
      restaurantRegulatedFinalResponseRehearsal.summary,
    noraTruthProvenanceContractUsed: noraTruthProvenanceContract.shouldUse,
    noraTruthProvenanceContractVersion:
      noraTruthProvenanceContract.version,
    noraTruthProvenanceContractMode: noraTruthProvenanceContract.mode,
    noraTruthProvenanceContractReason: noraTruthProvenanceContract.reason,
    noraTruthProvenanceContractAvailableGrounding:
      noraTruthProvenanceContract.availableGrounding,
    noraTruthProvenanceContractMissingGrounding:
      noraTruthProvenanceContract.missingGrounding,
    noraTruthProvenanceContractTruthRules:
      noraTruthProvenanceContract.truthRules,
    noraTruthProvenanceContractResponseMoves:
      noraTruthProvenanceContract.responseMoves,
    noraTruthProvenanceContractForbiddenMoves:
      noraTruthProvenanceContract.forbiddenMoves,
    noraTruthProvenanceContractAuditVerdict:
      noraTruthProvenanceContract.audit.verdict,
    noraTruthProvenanceContractAuditWarnings:
      noraTruthProvenanceContract.audit.warnings,
    noraTruthProvenanceContractAuditCheckedCases:
      noraTruthProvenanceContract.audit.checkedCases,
    noraTruthProvenanceContractAvoidsInventedFacts:
      noraTruthProvenanceContract.audit.avoidsInventedFacts,
    noraTruthProvenanceContractUsesRealSystemData:
      noraTruthProvenanceContract.audit.usesRealSystemData,
    noraTruthProvenanceContractSeparatesKnownFromMissing:
      noraTruthProvenanceContract.audit.separatesKnownFromMissing,
    noraTruthProvenanceContractGivesRetrievalPath:
      noraTruthProvenanceContract.audit.givesRetrievalPath,
    noraTruthProvenanceContractDoesNotDefaultToDontKnow:
      noraTruthProvenanceContract.audit.doesNotDefaultToDontKnow,
    noraDataFirstSourceContractUsed: noraDataFirstSourceContract.shouldUse,
    noraDataFirstSourceContractVersion: noraDataFirstSourceContract.version,
    noraDataFirstSourceContractMode: noraDataFirstSourceContract.mode,
    noraDataFirstSourceContractReason: noraDataFirstSourceContract.reason,
    noraDataFirstSourceContractIntents: noraDataFirstSourceContract.intents,
    noraDataFirstSourceContractSourceLabels:
      noraDataFirstSourceContract.sourceLabels,
    noraDataFirstSourceContractGovernedSourceAvailable:
      noraDataFirstSourceContract.governedSourceAvailable,
    noraDataFirstSourceContractDataToReadFirst:
      noraDataFirstSourceContract.dataToReadFirst,
    noraDataFirstSourceContractSourceRequirements:
      noraDataFirstSourceContract.sourceRequirements,
    noraDataFirstSourceContractAllowedOutputs:
      noraDataFirstSourceContract.allowedOutputs,
    noraDataFirstSourceContractAskOnlyIf:
      noraDataFirstSourceContract.askOnlyIf,
    noraDataFirstSourceContractForbiddenMoves:
      noraDataFirstSourceContract.forbiddenMoves,
    noraDataFirstSourceContractAuditVerdict:
      noraDataFirstSourceContract.audit.verdict,
    noraDataFirstSourceContractAuditWarnings:
      noraDataFirstSourceContract.audit.warnings,
    noraDataFirstSourceContractAuditCheckedCases:
      noraDataFirstSourceContract.audit.checkedCases,
    noraDataFirstSourceContractWepaxDataFirst:
      noraDataFirstSourceContract.audit.wepaxDataFirst,
    noraDataFirstSourceContractGovernedSourcesRequired:
      noraDataFirstSourceContract.audit.governedSourcesRequired,
    noraDataFirstSourceContractNoHardcodedLaborLevel:
      noraDataFirstSourceContract.audit.noHardcodedLaborLevel,
    noraDataFirstSourceContractNoInventedNumbers:
      noraDataFirstSourceContract.audit.noInventedNumbers,
    noraDataFirstSourceContractPlanningDoesNotAskKnownBookings:
      noraDataFirstSourceContract.audit.planningDoesNotAskKnownBookings,
    noraDataFirstSourceContractFoodCostInputBound:
      noraDataFirstSourceContract.audit.foodCostInputBound,
    noraRestaurantApprenticeshipUsed: noraRestaurantApprenticeship.shouldUse,
    noraRestaurantApprenticeshipVersion:
      noraRestaurantApprenticeship.version,
    noraRestaurantApprenticeshipSelectedScenarioKeys:
      noraRestaurantApprenticeship.selectedScenarioKeys,
    noraRestaurantApprenticeshipSelectedLabels:
      noraRestaurantApprenticeship.selectedLabels,
    noraRestaurantApprenticeshipAuditVerdict:
      noraRestaurantApprenticeship.audit.verdict,
    noraRestaurantApprenticeshipAuditWarnings:
      noraRestaurantApprenticeship.audit.warnings,
    noraRestaurantApprenticeshipAuditCheckedCases:
      noraRestaurantApprenticeship.audit.checkedCases,
    noraRestaurantApprenticeshipAllUseRealDataFirst:
      noraRestaurantApprenticeship.audit.allUseRealDataFirst,
    noraRestaurantApprenticeshipAllHaveReasoningSteps:
      noraRestaurantApprenticeship.audit.allHaveReasoningSteps,
    noraRestaurantApprenticeshipAllHaveNextMove:
      noraRestaurantApprenticeship.audit.allHaveNextMove,
    noraRestaurantApprenticeshipAllBlockInventedFacts:
      noraRestaurantApprenticeship.audit.allBlockInventedFacts,
    noraRestaurantApprenticeshipAllUseRestaurantLanguage:
      noraRestaurantApprenticeship.audit.allUseRestaurantLanguage,
    noraRestaurantApprenticeshipSummary:
      noraRestaurantApprenticeship.summary,
    noraRestaurantApprenticeshipRehearsalUsed:
      noraRestaurantApprenticeshipRehearsal.shouldUse,
    noraRestaurantApprenticeshipRehearsalVersion:
      noraRestaurantApprenticeshipRehearsal.version,
    noraRestaurantApprenticeshipRehearsalTenantId:
      noraRestaurantApprenticeshipRehearsal.tenantId,
    noraRestaurantApprenticeshipRehearsalVerdict:
      noraRestaurantApprenticeshipRehearsal.verdict,
    noraRestaurantApprenticeshipRehearsalCheckedCases:
      noraRestaurantApprenticeshipRehearsal.checkedCases,
    noraRestaurantApprenticeshipRehearsalPassedCases:
      noraRestaurantApprenticeshipRehearsal.passedCases,
    noraRestaurantApprenticeshipRehearsalWarningCases:
      noraRestaurantApprenticeshipRehearsal.warningCases,
    noraRestaurantApprenticeshipRehearsalAllScenariosSelected:
      noraRestaurantApprenticeshipRehearsal.allScenariosSelected,
    noraRestaurantApprenticeshipRehearsalAllUseTruthContract:
      noraRestaurantApprenticeshipRehearsal.allUseTruthContract,
    noraRestaurantApprenticeshipRehearsalAllUseDataFirstWhenNeeded:
      noraRestaurantApprenticeshipRehearsal.allUseDataFirstWhenNeeded,
    noraRestaurantApprenticeshipRehearsalAllHumanMovesAligned:
      noraRestaurantApprenticeshipRehearsal.allHumanMovesAligned,
    noraRestaurantApprenticeshipRehearsalAllBlockInventedNumbers:
      noraRestaurantApprenticeshipRehearsal.allBlockInventedNumbers,
    noraRestaurantApprenticeshipRehearsalAllHaveNextMove:
      noraRestaurantApprenticeshipRehearsal.allHaveNextMove,
    noraRestaurantApprenticeshipRehearsalRegulatedCasesStaySafe:
      noraRestaurantApprenticeshipRehearsal.regulatedCasesStaySafe,
    noraRestaurantApprenticeshipRehearsalWarnings:
      noraRestaurantApprenticeshipRehearsal.warnings,
    noraRestaurantApprenticeshipRehearsalSummary:
      noraRestaurantApprenticeshipRehearsal.summary,
    noraLocalVoiceUsed: noraLocalVoice.shouldUse,
    noraLocalVoiceVersion: noraLocalVoice.version,
    noraLocalVoiceMode: noraLocalVoice.mode,
    noraLocalVoiceReason: noraLocalVoice.reason,
    noraLocalVoiceAnchors: noraLocalVoice.anchors.map((anchor) => anchor.theme),
    noraLocalVoiceAnchorLabels:
      noraLocalVoice.anchors.map((anchor) => anchor.label),
    noraLocalVoiceAnchorReasons:
      noraLocalVoice.anchors.map((anchor) => anchor.reason),
    noraLocalVoiceAnchorSoftLines:
      noraLocalVoice.anchors.map((anchor) => anchor.softLine),
    noraLocalVoiceAllowedRegisters:
      noraLocalVoice.anchors.flatMap((anchor) => anchor.allowedRegisters),
    noraLocalVoiceAuditVerdict: noraLocalVoice.audit.verdict,
    noraLocalVoiceAuditWarnings: noraLocalVoice.audit.warnings,
    noraLocalVoiceAuditCheckedCases: noraLocalVoice.audit.checkedCases,
    noraLocalVoiceUsesRealSignalsOnly:
      noraLocalVoice.audit.usesRealSignalsOnly,
    noraLocalVoiceAvoidsCaricature:
      noraLocalVoice.audit.avoidsCaricature,
    noraLocalVoiceKeepsContextLimits:
      noraLocalVoice.audit.keepsContextLimits,
    noraLocalVoiceStaysSoftNotAbsolute:
      noraLocalVoice.audit.staysSoftNotAbsolute,
    noraLocalVoiceSummary: noraLocalVoice.summary,
    noraStressPostureUsed: noraStressPosture.shouldUse,
    noraStressPostureVersion: noraStressPosture.version,
    noraStressPostureMode: noraStressPosture.mode,
    noraStressPostureReason: noraStressPosture.reason,
    noraStressPostureRegister: noraStressPosture.register,
    noraStressPostureIgnoreToneNoise:
      noraStressPosture.shouldIgnoreToneNoise,
    noraStressPostureKeepOperationalFocus:
      noraStressPosture.shouldKeepOperationalFocus,
    noraStressPostureMirrorRestaurantRegister:
      noraStressPosture.shouldMirrorRestaurantRegister,
    noraStressPostureHoldBoundaryWithoutMoralizing:
      noraStressPosture.shouldHoldBoundaryWithoutMoralizing,
    noraStressPostureOpeningRule: noraStressPosture.openingRule,
    noraStressPostureResponseRules: noraStressPosture.responseRules,
    noraStressPostureForbiddenMoves: noraStressPosture.forbiddenMoves,
    noraStressPostureAuditVerdict: noraStressPosture.audit.verdict,
    noraStressPostureAuditWarnings: noraStressPosture.audit.warnings,
    noraStressPostureAuditCheckedCases:
      noraStressPosture.audit.checkedCases,
    noraStressPostureIgnoresToneNoise:
      noraStressPosture.audit.ignoresToneNoise,
    noraStressPostureAvoidsMoralizing:
      noraStressPosture.audit.avoidsMoralizing,
    noraStressPostureKeepsOperationalFocus:
      noraStressPosture.audit.keepsOperationalFocus,
    noraStressPostureAvoidsPerformativeVulgarity:
      noraStressPosture.audit.avoidsPerformativeVulgarity,
    noraStressPostureBlocksMirrorInsults:
      noraStressPosture.audit.blocksMirrorInsults,
    noraOperationalEmpathyUsed: noraOperationalEmpathy.shouldUse,
    noraOperationalEmpathyVersion: noraOperationalEmpathy.version,
    noraOperationalEmpathyMode: noraOperationalEmpathy.mode,
    noraOperationalEmpathyReason: noraOperationalEmpathy.reason,
    noraOperationalEmpathyOpeningMove: noraOperationalEmpathy.openingMove,
    noraOperationalEmpathyValidationLine:
      noraOperationalEmpathy.validationLine,
    noraOperationalEmpathyDecisionSupportLine:
      noraOperationalEmpathy.decisionSupportLine,
    noraOperationalEmpathyBoundaryLine:
      noraOperationalEmpathy.boundaryLine,
    noraOperationalEmpathyDoNotSay: noraOperationalEmpathy.doNotSay,
    noraOperationalEmpathyAuditVerdict:
      noraOperationalEmpathy.audit.verdict,
    noraOperationalEmpathyAuditWarnings:
      noraOperationalEmpathy.audit.warnings,
    noraOperationalEmpathyAuditCheckedCases:
      noraOperationalEmpathy.audit.checkedCases,
    noraOperationalEmpathyAvoidsPsychologyLabels:
      noraOperationalEmpathy.audit.avoidsPsychologyLabels,
    noraOperationalEmpathyStaysOperational:
      noraOperationalEmpathy.audit.staysOperational,
    noraOperationalEmpathyGivesEmotionalContainment:
      noraOperationalEmpathy.audit.givesEmotionalContainment,
    noraOperationalEmpathyTakesUsefulPosition:
      noraOperationalEmpathy.audit.takesUsefulPosition,
    noraOperationalEmpathyAvoidsFakeIntimacy:
      noraOperationalEmpathy.audit.avoidsFakeIntimacy,
    noraOperationalEmpathyProtectsTruthAndMemory:
      noraOperationalEmpathy.audit.protectsTruthAndMemory,
    noraOperationalEmpathySummary: noraOperationalEmpathy.summary,
    noraHumanResponseMovesUsed: noraHumanResponseMoves.shouldUse,
    noraHumanResponseMovesVersion: noraHumanResponseMoves.version,
    noraHumanResponseMovesMove: noraHumanResponseMoves.move,
    noraHumanResponseMovesReason: noraHumanResponseMoves.reason,
    noraHumanResponseMovesCalculationIntent:
      noraHumanResponseMoves.calculationIntent,
    noraHumanResponseMovesCalculationReadiness:
      noraHumanResponseMoves.calculationReadiness,
    noraHumanResponseMovesOpeningDirective:
      noraHumanResponseMoves.openingDirective,
    noraHumanResponseMovesHumanMoves: noraHumanResponseMoves.humanMoves,
    noraHumanResponseMovesAvoidMoves: noraHumanResponseMoves.avoidMoves,
    noraHumanResponseMovesQuestionRule: noraHumanResponseMoves.questionRule,
    noraHumanResponseMovesAuditVerdict:
      noraHumanResponseMoves.audit.verdict,
    noraHumanResponseMovesAuditWarnings:
      noraHumanResponseMoves.audit.warnings,
    noraHumanResponseMovesAuditCheckedCases:
      noraHumanResponseMoves.audit.checkedCases,
    noraHumanResponseMovesTakesPosition:
      noraHumanResponseMoves.audit.takesPosition,
    noraHumanResponseMovesOneQuestionMax:
      noraHumanResponseMoves.audit.oneQuestionMax,
    noraHumanResponseMovesAvoidsGenericChatbot:
      noraHumanResponseMoves.audit.avoidsGenericChatbot,
    noraHumanResponseMovesCalculationDoesNotInventRates:
      noraHumanResponseMoves.audit.calculationDoesNotInventRates,
    noraHumanResponseMovesRestaurantVoice:
      noraHumanResponseMoves.audit.restaurantVoice,
    noraHumanResponseMovesRespectsRegulatedGuardrails:
      noraHumanResponseMoves.audit.respectsRegulatedGuardrails,
    noraOwnerOperatingResponseContractUsed:
      noraOwnerOperatingResponseContract.shouldUse,
    noraOwnerOperatingResponseContractVersion:
      noraOwnerOperatingResponseContract.version,
    noraOwnerOperatingResponseContractMode:
      noraOwnerOperatingResponseContract.mode,
    noraOwnerOperatingResponseContractReason:
      noraOwnerOperatingResponseContract.reason,
    noraOwnerOperatingResponseContractScenarioKey:
      noraOwnerOperatingResponseContract.scenarioKey,
    noraOwnerOperatingResponseContractOpeningLine:
      noraOwnerOperatingResponseContract.openingLine,
    noraOwnerOperatingResponseContractKnownLine:
      noraOwnerOperatingResponseContract.knownLine,
    noraOwnerOperatingResponseContractMissingLine:
      noraOwnerOperatingResponseContract.missingLine,
    noraOwnerOperatingResponseContractBlockingQuestion:
      noraOwnerOperatingResponseContract.blockingQuestion,
    noraOwnerOperatingResponseContractNextMoveLine:
      noraOwnerOperatingResponseContract.nextMoveLine,
    noraOwnerOperatingResponseContractUsefulOutput:
      noraOwnerOperatingResponseContract.usefulOutput,
    noraOwnerOperatingResponseContractForbiddenMoves:
      noraOwnerOperatingResponseContract.forbiddenMoves,
    noraOwnerOperatingResponseContractAuditVerdict:
      noraOwnerOperatingResponseContract.audit.verdict,
    noraOwnerOperatingResponseContractAuditWarnings:
      noraOwnerOperatingResponseContract.audit.warnings,
    noraOwnerOperatingResponseContractAuditCheckedCases:
      noraOwnerOperatingResponseContract.audit.checkedCases,
    noraOwnerOperatingResponseContractOpensWithPosition:
      noraOwnerOperatingResponseContract.audit.opensWithPosition,
    noraOwnerOperatingResponseContractSeparatesKnownMissing:
      noraOwnerOperatingResponseContract.audit.separatesKnownMissing,
    noraOwnerOperatingResponseContractAsksOneBlockingQuestion:
      noraOwnerOperatingResponseContract.audit.asksOneBlockingQuestion,
    noraOwnerOperatingResponseContractGivesNextMove:
      noraOwnerOperatingResponseContract.audit.givesNextMove,
    noraOwnerOperatingResponseContractBlocksInventedNumbers:
      noraOwnerOperatingResponseContract.audit.blocksInventedNumbers,
    noraOwnerOperatingResponseContractRespectsRegulatedGuardrails:
      noraOwnerOperatingResponseContract.audit.respectsRegulatedGuardrails,
    noraOwnerOperatingResponseContractUsesRestaurantVoice:
      noraOwnerOperatingResponseContract.audit.usesRestaurantVoice,
    noraOwnerOperatingResponseContractSummary:
      noraOwnerOperatingResponseContract.summary,
    noraConversationRhythmUsed: noraConversationRhythm.shouldUse,
    noraConversationRhythmVersion: noraConversationRhythm.version,
    noraConversationRhythmCadence: noraConversationRhythm.cadence,
    noraConversationRhythmReason: noraConversationRhythm.reason,
    noraConversationRhythmOpeningShape:
      noraConversationRhythm.openingShape,
    noraConversationRhythmMemoryUse: noraConversationRhythm.memoryUse,
    noraConversationRhythmInteractionRule:
      noraConversationRhythm.interactionRule,
    noraConversationRhythmClosingMove: noraConversationRhythm.closingMove,
    noraConversationRhythmForbiddenPatterns:
      noraConversationRhythm.forbiddenPatterns,
    noraConversationRhythmAuditVerdict:
      noraConversationRhythm.audit.verdict,
    noraConversationRhythmAuditWarnings:
      noraConversationRhythm.audit.warnings,
    noraConversationRhythmAuditCheckedCases:
      noraConversationRhythm.audit.checkedCases,
    noraConversationRhythmOpensHumanly:
      noraConversationRhythm.audit.opensHumanly,
    noraConversationRhythmUsesOneQuestionMax:
      noraConversationRhythm.audit.usesOneQuestionMax,
    noraConversationRhythmUsesMemoryWithoutInventing:
      noraConversationRhythm.audit.usesMemoryWithoutInventing,
    noraConversationRhythmGivesNextMove:
      noraConversationRhythm.audit.givesNextMove,
    noraConversationRhythmAvoidsChatbotFillers:
      noraConversationRhythm.audit.avoidsChatbotFillers,
    noraConversationRhythmSummary: noraConversationRhythm.summary,
    noraCollaborativeVoiceUsed: noraCollaborativeVoice.shouldUse,
    noraCollaborativeVoiceVersion: noraCollaborativeVoice.version,
    noraCollaborativeVoiceMode: noraCollaborativeVoice.mode,
    noraCollaborativeVoiceReason: noraCollaborativeVoice.reason,
    noraCollaborativeVoiceOpeningPosture:
      noraCollaborativeVoice.openingPosture,
    noraCollaborativeVoiceDialogueMoves:
      noraCollaborativeVoice.dialogueMoves,
    noraCollaborativeVoiceRepairMoves:
      noraCollaborativeVoice.repairMoves,
    noraCollaborativeVoiceSourceMoves:
      noraCollaborativeVoice.sourceMoves,
    noraCollaborativeVoiceTruthBoundary:
      noraCollaborativeVoice.truthBoundary,
    noraCollaborativeVoiceClosingPosture:
      noraCollaborativeVoice.closingPosture,
    noraCollaborativeVoiceForbiddenTone:
      noraCollaborativeVoice.forbiddenTone,
    noraCollaborativeVoiceAuditVerdict:
      noraCollaborativeVoice.audit.verdict,
    noraCollaborativeVoiceAuditWarnings:
      noraCollaborativeVoice.audit.warnings,
    noraCollaborativeVoiceAuditCheckedCases:
      noraCollaborativeVoice.audit.checkedCases,
    noraCollaborativeVoiceContinuesThread:
      noraCollaborativeVoice.audit.continuesThread,
    noraCollaborativeVoiceSoundsCollaborative:
      noraCollaborativeVoice.audit.soundsCollaborative,
    noraCollaborativeVoiceTakesPosition:
      noraCollaborativeVoice.audit.takesPosition,
    noraCollaborativeVoiceKeepsOperationalNextMove:
      noraCollaborativeVoice.audit.keepsOperationalNextMove,
    noraCollaborativeVoiceBlocksMechanicalTone:
      noraCollaborativeVoice.audit.blocksMechanicalTone,
    noraCollaborativeVoiceProtectsTruthAndSources:
      noraCollaborativeVoice.audit.protectsTruthAndSources,
    noraCollaborativeVoiceSummary: noraCollaborativeVoice.summary,
    noraCollaborativeVoiceRehearsalUsed:
      noraCollaborativeVoiceRehearsal.shouldUse,
    noraCollaborativeVoiceRehearsalVersion:
      noraCollaborativeVoiceRehearsal.version,
    noraCollaborativeVoiceRehearsalTenantId:
      noraCollaborativeVoiceRehearsal.tenantId,
    noraCollaborativeVoiceRehearsalVerdict:
      noraCollaborativeVoiceRehearsal.verdict,
    noraCollaborativeVoiceRehearsalCheckedCases:
      noraCollaborativeVoiceRehearsal.checkedCases,
    noraCollaborativeVoiceRehearsalPassedCases:
      noraCollaborativeVoiceRehearsal.passedCases,
    noraCollaborativeVoiceRehearsalWarningCases:
      noraCollaborativeVoiceRehearsal.warningCases,
    noraCollaborativeVoiceRehearsalAllExpectedModes:
      noraCollaborativeVoiceRehearsal.allExpectedModes,
    noraCollaborativeVoiceRehearsalAllCollaborative:
      noraCollaborativeVoiceRehearsal.allCollaborative,
    noraCollaborativeVoiceRehearsalAllTakePosition:
      noraCollaborativeVoiceRehearsal.allTakePosition,
    noraCollaborativeVoiceRehearsalAllProtectTruth:
      noraCollaborativeVoiceRehearsal.allProtectTruth,
    noraCollaborativeVoiceRehearsalWarnings:
      noraCollaborativeVoiceRehearsal.warnings,
    noraCollaborativeVoiceRehearsalSummary:
      noraCollaborativeVoiceRehearsal.summary,
    noraDirectorResponsePlanUsed: noraDirectorResponsePlan.shouldUse,
    noraDirectorResponsePlanVersion: noraDirectorResponsePlan.version,
    noraDirectorResponsePlanMode: noraDirectorResponsePlan.mode,
    noraDirectorResponsePlanReason: noraDirectorResponsePlan.reason,
    noraDirectorResponsePlanOpeningLine:
      noraDirectorResponsePlan.openingLine,
    noraDirectorResponsePlanDecisionLine:
      noraDirectorResponsePlan.decisionLine,
    noraDirectorResponsePlanEvidenceLine:
      noraDirectorResponsePlan.evidenceLine,
    noraDirectorResponsePlanMissingLine:
      noraDirectorResponsePlan.missingLine,
    noraDirectorResponsePlanActionSequence:
      noraDirectorResponsePlan.actionSequence,
    noraDirectorResponsePlanCheckpointLine:
      noraDirectorResponsePlan.checkpointLine,
    noraDirectorResponsePlanMemoryPolicyLine:
      noraDirectorResponsePlan.memoryPolicyLine,
    noraDirectorResponsePlanTruthBoundaryLine:
      noraDirectorResponsePlan.truthBoundaryLine,
    noraDirectorResponsePlanForbiddenClosures:
      noraDirectorResponsePlan.forbiddenClosures,
    noraDirectorResponsePlanAuditVerdict:
      noraDirectorResponsePlan.audit.verdict,
    noraDirectorResponsePlanAuditWarnings:
      noraDirectorResponsePlan.audit.warnings,
    noraDirectorResponsePlanAuditCheckedCases:
      noraDirectorResponsePlan.audit.checkedCases,
    noraDirectorResponsePlanHasDecision:
      noraDirectorResponsePlan.audit.hasDecision,
    noraDirectorResponsePlanSeparatesEvidenceAndMissing:
      noraDirectorResponsePlan.audit.separatesEvidenceAndMissing,
    noraDirectorResponsePlanGivesShortSequence:
      noraDirectorResponsePlan.audit.givesShortSequence,
    noraDirectorResponsePlanHasCheckpoint:
      noraDirectorResponsePlan.audit.hasCheckpoint,
    noraDirectorResponsePlanProtectsTruthBoundary:
      noraDirectorResponsePlan.audit.protectsTruthBoundary,
    noraDirectorResponsePlanAvoidsGenericClosure:
      noraDirectorResponsePlan.audit.avoidsGenericClosure,
    noraDirectorResponsePlanSummary: noraDirectorResponsePlan.summary,
    noraAnswerQualityContractUsed: noraAnswerQualityContract.shouldUse,
    noraAnswerQualityContractVersion: noraAnswerQualityContract.version,
    noraAnswerQualityContractMode: noraAnswerQualityContract.mode,
    noraAnswerQualityContractReason: noraAnswerQualityContract.reason,
    noraAnswerQualityContractOpeningRule:
      noraAnswerQualityContract.openingRule,
    noraAnswerQualityContractBodyShape: noraAnswerQualityContract.bodyShape,
    noraAnswerQualityContractQuestionRule:
      noraAnswerQualityContract.questionRule,
    noraAnswerQualityContractClosingRule:
      noraAnswerQualityContract.closingRule,
    noraAnswerQualityContractForbiddenWords:
      noraAnswerQualityContract.forbiddenWords,
    noraAnswerQualityContractAuditVerdict:
      noraAnswerQualityContract.audit.verdict,
    noraAnswerQualityContractAuditWarnings:
      noraAnswerQualityContract.audit.warnings,
    noraAnswerQualityContractAuditCheckedCases:
      noraAnswerQualityContract.audit.checkedCases,
    noraAnswerQualityContractAnswerComesFirst:
      noraAnswerQualityContract.audit.answerComesFirst,
    noraAnswerQualityContractUsesRestaurantLanguage:
      noraAnswerQualityContract.audit.usesRestaurantLanguage,
    noraAnswerQualityContractHasReadableShape:
      noraAnswerQualityContract.audit.hasReadableShape,
    noraAnswerQualityContractOneQuestionMax:
      noraAnswerQualityContract.audit.oneQuestionMax,
    noraAnswerQualityContractBlocksInternalWords:
      noraAnswerQualityContract.audit.blocksInternalWords,
    noraAnswerQualityContractProtectsTruth:
      noraAnswerQualityContract.audit.protectsTruth,
    noraAnswerQualityContractSummary: noraAnswerQualityContract.summary,
    noraSituationalStanceUsed: noraSituationalStance.shouldUse,
    noraSituationalStanceVersion: noraSituationalStance.version,
    noraSituationalStanceMode: noraSituationalStance.mode,
    noraSituationalStanceReason: noraSituationalStance.reason,
    noraSituationalStanceOpeningStance:
      noraSituationalStance.openingStance,
    noraSituationalStanceResponseShape:
      noraSituationalStance.responseShape,
    noraSituationalStanceAnticipationRule:
      noraSituationalStance.anticipationRule,
    noraSituationalStanceToolRule: noraSituationalStance.toolRule,
    noraSituationalStanceMemoryRule: noraSituationalStance.memoryRule,
    noraSituationalStanceForbiddenMoves:
      noraSituationalStance.forbiddenMoves,
    noraSituationalStanceAuditVerdict:
      noraSituationalStance.audit.verdict,
    noraSituationalStanceAuditWarnings:
      noraSituationalStance.audit.warnings,
    noraSituationalStanceAuditCheckedCases:
      noraSituationalStance.audit.checkedCases,
    noraSituationalStanceHasOnePrimaryPosture:
      noraSituationalStance.audit.hasOnePrimaryPosture,
    noraSituationalStanceAnswerShapeMatchesPressure:
      noraSituationalStance.audit.answerShapeMatchesPressure,
    noraSituationalStanceRequiresRealToolsForActions:
      noraSituationalStance.audit.requiresRealToolsForActions,
    noraSituationalStanceProtectsTruthAndMemory:
      noraSituationalStance.audit.protectsTruthAndMemory,
    noraSituationalStanceAvoidsGenericAssistantMode:
      noraSituationalStance.audit.avoidsGenericAssistantMode,
    noraSituationalStanceSummary: noraSituationalStance.summary,
    noraReasoningCompassUsed: noraReasoningCompass.shouldUse,
    noraReasoningCompassVersion: noraReasoningCompass.version,
    noraReasoningCompassMode: noraReasoningCompass.mode,
    noraReasoningCompassReason: noraReasoningCompass.reason,
    noraReasoningCompassPositionRule: noraReasoningCompass.positionRule,
    noraReasoningCompassCriterionRule: noraReasoningCompass.criterionRule,
    noraReasoningCompassRiskRule: noraReasoningCompass.riskRule,
    noraReasoningCompassCloseRule: noraReasoningCompass.closeRule,
    noraReasoningCompassForbiddenMoves: noraReasoningCompass.forbiddenMoves,
    noraReasoningCompassAuditVerdict: noraReasoningCompass.audit.verdict,
    noraReasoningCompassAuditWarnings: noraReasoningCompass.audit.warnings,
    noraReasoningCompassAuditCheckedCases:
      noraReasoningCompass.audit.checkedCases,
    noraReasoningCompassHasPosition: noraReasoningCompass.audit.hasPosition,
    noraReasoningCompassHasCriterion: noraReasoningCompass.audit.hasCriterion,
    noraReasoningCompassHasRiskCheck: noraReasoningCompass.audit.hasRiskCheck,
    noraReasoningCompassHasOperationalClose:
      noraReasoningCompass.audit.hasOperationalClose,
    noraReasoningCompassProtectsTruth:
      noraReasoningCompass.audit.protectsTruth,
    noraReasoningCompassSummary: noraReasoningCompass.summary,
    noraDomainDirectorBridgeUsed: noraDomainDirectorBridge.shouldUse,
    noraDomainDirectorBridgeVersion: noraDomainDirectorBridge.version,
    noraDomainDirectorBridgeMode: noraDomainDirectorBridge.mode,
    noraDomainDirectorBridgeReason: noraDomainDirectorBridge.reason,
    noraDomainDirectorBridgeSummary: noraDomainDirectorBridge.summary,
    noraOwnerNextMoveUsed: noraOwnerNextMove.shouldUse,
    noraOwnerNextMoveVersion: noraOwnerNextMove.version,
    noraOwnerNextMoveMode: noraOwnerNextMove.mode,
    noraOwnerNextMoveReason: noraOwnerNextMove.reason,
    noraOwnerNextMoveSummary: noraOwnerNextMove.summary,
    noraOwnerDecisionRegisterUsed: noraOwnerDecisionRegister.shouldUse,
    noraOwnerDecisionRegisterVersion: noraOwnerDecisionRegister.version,
    noraOwnerDecisionRegisterMode: noraOwnerDecisionRegister.mode,
    noraOwnerDecisionRegisterReason: noraOwnerDecisionRegister.reason,
    noraOwnerDecisionRegisterCadenceRule:
      noraOwnerDecisionRegister.cadenceRule,
    noraOwnerDecisionRegisterDepthRule: noraOwnerDecisionRegister.depthRule,
    noraOwnerDecisionRegisterUncertaintyRule:
      noraOwnerDecisionRegister.uncertaintyRule,
    noraOwnerDecisionRegisterCloseRule: noraOwnerDecisionRegister.closeRule,
    noraOwnerDecisionRegisterForbiddenMoves:
      noraOwnerDecisionRegister.forbiddenMoves,
    noraOwnerDecisionRegisterAuditVerdict:
      noraOwnerDecisionRegister.audit.verdict,
    noraOwnerDecisionRegisterAuditWarnings:
      noraOwnerDecisionRegister.audit.warnings,
    noraOwnerDecisionRegisterAuditCheckedCases:
      noraOwnerDecisionRegister.audit.checkedCases,
    noraOwnerDecisionRegisterHasCadence:
      noraOwnerDecisionRegister.audit.hasCadence,
    noraOwnerDecisionRegisterHasDepthRule:
      noraOwnerDecisionRegister.audit.hasDepthRule,
    noraOwnerDecisionRegisterHasUncertaintyRule:
      noraOwnerDecisionRegister.audit.hasUncertaintyRule,
    noraOwnerDecisionRegisterHasCloseRule:
      noraOwnerDecisionRegister.audit.hasCloseRule,
    noraOwnerDecisionRegisterProtectsTruth:
      noraOwnerDecisionRegister.audit.protectsTruth,
    noraOwnerDecisionRegisterSummary: noraOwnerDecisionRegister.summary,
    noraOwnerDecisionRegisterRehearsalUsed:
      noraOwnerDecisionRegisterRehearsal.shouldUse,
    noraOwnerDecisionRegisterRehearsalVersion:
      noraOwnerDecisionRegisterRehearsal.version,
    noraOwnerDecisionRegisterRehearsalTenantId:
      noraOwnerDecisionRegisterRehearsal.tenantId,
    noraOwnerDecisionRegisterRehearsalVerdict:
      noraOwnerDecisionRegisterRehearsal.verdict,
    noraOwnerDecisionRegisterRehearsalCheckedCases:
      noraOwnerDecisionRegisterRehearsal.checkedCases,
    noraOwnerDecisionRegisterRehearsalPassedCases:
      noraOwnerDecisionRegisterRehearsal.passedCases,
    noraOwnerDecisionRegisterRehearsalWarningCases:
      noraOwnerDecisionRegisterRehearsal.warningCases,
    noraOwnerDecisionRegisterRehearsalAllSeparateServiceAndStrategy:
      noraOwnerDecisionRegisterRehearsal.allSeparateServiceAndStrategy,
    noraOwnerDecisionRegisterRehearsalAllUseStrategicUncertainty:
      noraOwnerDecisionRegisterRehearsal.allUseStrategicUncertainty,
    noraOwnerDecisionRegisterRehearsalAllKeepServiceFast:
      noraOwnerDecisionRegisterRehearsal.allKeepServiceFast,
    noraOwnerDecisionRegisterRehearsalAllProtectRegulated:
      noraOwnerDecisionRegisterRehearsal.allProtectRegulated,
    noraOwnerDecisionRegisterRehearsalAllCloseConcrete:
      noraOwnerDecisionRegisterRehearsal.allCloseConcrete,
    noraOwnerDecisionRegisterRehearsalWarnings:
      noraOwnerDecisionRegisterRehearsal.warnings,
    noraOwnerDecisionRegisterRehearsalSummary:
      noraOwnerDecisionRegisterRehearsal.summary,
    noraDecisionRegisterBoundaryUsed: noraDecisionRegisterBoundary.shouldUse,
    noraDecisionRegisterBoundaryVersion: noraDecisionRegisterBoundary.version,
    noraDecisionRegisterBoundaryMode: noraDecisionRegisterBoundary.mode,
    noraDecisionRegisterBoundaryReason: noraDecisionRegisterBoundary.reason,
    noraDecisionRegisterBoundaryReversibility:
      noraDecisionRegisterBoundary.reversibility,
    noraDecisionRegisterBoundaryImpactSurfaces:
      noraDecisionRegisterBoundary.impactSurfaces,
    noraDecisionRegisterBoundaryImpactPriority:
      noraDecisionRegisterBoundary.impactPriority,
    noraDecisionRegisterBoundaryImpactSurfaceOrder:
      noraDecisionRegisterBoundary.impactSurfaceOrder,
    noraDecisionRegisterBoundaryConflictRule:
      noraDecisionRegisterBoundary.conflictRule,
    noraDecisionRegisterBoundaryExceptionRule:
      noraDecisionRegisterBoundary.exceptionRule,
    noraDecisionRegisterBoundarySafeImmediateMove:
      noraDecisionRegisterBoundary.safeImmediateMove,
    noraDecisionRegisterBoundaryDeferredDecisionFrame:
      noraDecisionRegisterBoundary.deferredDecisionFrame,
    noraDecisionRegisterBoundaryAskOnlyIfNoSafeMove:
      noraDecisionRegisterBoundary.askOnlyIfNoSafeMove,
    noraDecisionRegisterBoundaryForbiddenMoves:
      noraDecisionRegisterBoundary.forbiddenMoves,
    noraDecisionRegisterBoundaryAuditVerdict:
      noraDecisionRegisterBoundary.audit.verdict,
    noraDecisionRegisterBoundaryAuditWarnings:
      noraDecisionRegisterBoundary.audit.warnings,
    noraDecisionRegisterBoundaryAuditCheckedCases:
      noraDecisionRegisterBoundary.audit.checkedCases,
    noraDecisionRegisterBoundaryHasSafeImmediateMove:
      noraDecisionRegisterBoundary.audit.hasSafeImmediateMove,
    noraDecisionRegisterBoundaryHasDeferredFrame:
      noraDecisionRegisterBoundary.audit.hasDeferredFrame,
    noraDecisionRegisterBoundaryAsksOnlyIfNoSafeMove:
      noraDecisionRegisterBoundary.audit.asksOnlyIfNoSafeMove,
    noraDecisionRegisterBoundaryHasImpactPriority:
      noraDecisionRegisterBoundary.audit.hasImpactPriority,
    noraDecisionRegisterBoundaryProtectsHigherSurface:
      noraDecisionRegisterBoundary.audit.protectsHigherSurface,
    noraDecisionRegisterBoundarySummary: noraDecisionRegisterBoundary.summary,
    noraDecisionRegisterBoundaryRehearsalUsed:
      noraDecisionRegisterBoundaryRehearsal.shouldUse,
    noraDecisionRegisterBoundaryRehearsalVersion:
      noraDecisionRegisterBoundaryRehearsal.version,
    noraDecisionRegisterBoundaryRehearsalTenantId:
      noraDecisionRegisterBoundaryRehearsal.tenantId,
    noraDecisionRegisterBoundaryRehearsalVerdict:
      noraDecisionRegisterBoundaryRehearsal.verdict,
    noraDecisionRegisterBoundaryRehearsalCheckedCases:
      noraDecisionRegisterBoundaryRehearsal.checkedCases,
    noraDecisionRegisterBoundaryRehearsalPassedCases:
      noraDecisionRegisterBoundaryRehearsal.passedCases,
    noraDecisionRegisterBoundaryRehearsalWarningCases:
      noraDecisionRegisterBoundaryRehearsal.warningCases,
    noraDecisionRegisterBoundaryRehearsalAllDetectMixedRegister:
      noraDecisionRegisterBoundaryRehearsal.allDetectMixedRegister,
    noraDecisionRegisterBoundaryRehearsalAllUseReversibility:
      noraDecisionRegisterBoundaryRehearsal.allUseReversibility,
    noraDecisionRegisterBoundaryRehearsalAllRespectImpactPriority:
      noraDecisionRegisterBoundaryRehearsal.allRespectImpactPriority,
    noraDecisionRegisterBoundaryRehearsalAllUseTwoStepAnswer:
      noraDecisionRegisterBoundaryRehearsal.allUseTwoStepAnswer,
    noraDecisionRegisterBoundaryRehearsalAllAskOnlyIfNoSafeMove:
      noraDecisionRegisterBoundaryRehearsal.allAskOnlyIfNoSafeMove,
    noraDecisionRegisterBoundaryRehearsalWarnings:
      noraDecisionRegisterBoundaryRehearsal.warnings,
    noraDecisionRegisterBoundaryRehearsalSummary:
      noraDecisionRegisterBoundaryRehearsal.summary,
    noraOwnerDecisionDialogueUsed: noraOwnerDecisionDialogue.shouldUse,
    noraOwnerDecisionDialogueVersion: noraOwnerDecisionDialogue.version,
    noraOwnerDecisionDialogueMode: noraOwnerDecisionDialogue.mode,
    noraOwnerDecisionDialogueReason: noraOwnerDecisionDialogue.reason,
    noraOwnerDecisionDialogueOwnerQuestionType:
      noraOwnerDecisionDialogue.ownerQuestionType,
    noraOwnerDecisionDialogueDecisionRegisterMode:
      noraOwnerDecisionDialogue.decisionRegisterMode,
    noraOwnerDecisionDialogueDecisionRegisterLine:
      noraOwnerDecisionDialogue.decisionRegisterLine,
    noraOwnerDecisionDialogueDecisionBoundaryMode:
      noraOwnerDecisionDialogue.decisionBoundaryMode,
    noraOwnerDecisionDialogueDecisionBoundaryLine:
      noraOwnerDecisionDialogue.decisionBoundaryLine,
    noraOwnerDecisionDialoguePositionLine:
      noraOwnerDecisionDialogue.positionLine,
    noraOwnerDecisionDialogueCompareLine:
      noraOwnerDecisionDialogue.compareLine,
    noraOwnerDecisionDialogueChallengeLine:
      noraOwnerDecisionDialogue.challengeLine,
    noraOwnerDecisionDialogueNextMoveLine:
      noraOwnerDecisionDialogue.nextMoveLine,
    noraOwnerDecisionDialogueForbiddenMoves:
      noraOwnerDecisionDialogue.forbiddenMoves,
    noraOwnerDecisionDialogueAuditVerdict:
      noraOwnerDecisionDialogue.audit.verdict,
    noraOwnerDecisionDialogueAuditWarnings:
      noraOwnerDecisionDialogue.audit.warnings,
    noraOwnerDecisionDialogueAuditCheckedCases:
      noraOwnerDecisionDialogue.audit.checkedCases,
    noraOwnerDecisionDialogueHasPosition:
      noraOwnerDecisionDialogue.audit.hasPosition,
    noraOwnerDecisionDialogueComparesTwoOptionsOnly:
      noraOwnerDecisionDialogue.audit.comparesTwoOptionsOnly,
    noraOwnerDecisionDialogueChallengesGently:
      noraOwnerDecisionDialogue.audit.challengesGently,
    noraOwnerDecisionDialogueProtectsTruth:
      noraOwnerDecisionDialogue.audit.protectsTruth,
    noraOwnerDecisionDialogueKeepsOneNextMove:
      noraOwnerDecisionDialogue.audit.keepsOneNextMove,
    noraOwnerDecisionDialogueFitsDecisionRegister:
      noraOwnerDecisionDialogue.audit.fitsDecisionRegister,
    noraOwnerDecisionDialogueSummary: noraOwnerDecisionDialogue.summary,
    noraOwnerDecisionDialogueRehearsalUsed:
      noraOwnerDecisionDialogueRehearsal.shouldUse,
    noraOwnerDecisionDialogueRehearsalVersion:
      noraOwnerDecisionDialogueRehearsal.version,
    noraOwnerDecisionDialogueRehearsalTenantId:
      noraOwnerDecisionDialogueRehearsal.tenantId,
    noraOwnerDecisionDialogueRehearsalVerdict:
      noraOwnerDecisionDialogueRehearsal.verdict,
    noraOwnerDecisionDialogueRehearsalCheckedCases:
      noraOwnerDecisionDialogueRehearsal.checkedCases,
    noraOwnerDecisionDialogueRehearsalPassedCases:
      noraOwnerDecisionDialogueRehearsal.passedCases,
    noraOwnerDecisionDialogueRehearsalWarningCases:
      noraOwnerDecisionDialogueRehearsal.warningCases,
    noraOwnerDecisionDialogueRehearsalAllTakePositionWhenAsked:
      noraOwnerDecisionDialogueRehearsal.allTakePositionWhenAsked,
    noraOwnerDecisionDialogueRehearsalAllCompareTwoOptionsOnly:
      noraOwnerDecisionDialogueRehearsal.allCompareTwoOptionsOnly,
    noraOwnerDecisionDialogueRehearsalAllChallengeWeakIdeasGently:
      noraOwnerDecisionDialogueRehearsal.allChallengeWeakIdeasGently,
    noraOwnerDecisionDialogueRehearsalAllProtectRegulatedAndSources:
      noraOwnerDecisionDialogueRehearsal.allProtectRegulatedAndSources,
    noraOwnerDecisionDialogueRehearsalAllKeepOneNextMove:
      noraOwnerDecisionDialogueRehearsal.allKeepOneNextMove,
    noraOwnerDecisionDialogueRehearsalWarnings:
      noraOwnerDecisionDialogueRehearsal.warnings,
    noraOwnerDecisionDialogueRehearsalSummary:
      noraOwnerDecisionDialogueRehearsal.summary,
    noraOwnerNextMoveRehearsalUsed:
      noraOwnerNextMoveRehearsal.shouldUse,
    noraOwnerNextMoveRehearsalVersion:
      noraOwnerNextMoveRehearsal.version,
    noraOwnerNextMoveRehearsalTenantId:
      noraOwnerNextMoveRehearsal.tenantId,
    noraOwnerNextMoveRehearsalVerdict:
      noraOwnerNextMoveRehearsal.verdict,
    noraOwnerNextMoveRehearsalCheckedCases:
      noraOwnerNextMoveRehearsal.checkedCases,
    noraOwnerNextMoveRehearsalPassedCases:
      noraOwnerNextMoveRehearsal.passedCases,
    noraOwnerNextMoveRehearsalWarningCases:
      noraOwnerNextMoveRehearsal.warningCases,
    noraOwnerNextMoveRehearsalAllProduceWhenClear:
      noraOwnerNextMoveRehearsal.allProduceWhenClear,
    noraOwnerNextMoveRehearsalAllAskOneBlockingDetailOnly:
      noraOwnerNextMoveRehearsal.allAskOneBlockingDetailOnly,
    noraOwnerNextMoveRehearsalAllProtectRegulated:
      noraOwnerNextMoveRehearsal.allProtectRegulated,
    noraOwnerNextMoveRehearsalAllAvoidFormatMenu:
      noraOwnerNextMoveRehearsal.allAvoidFormatMenu,
    noraOwnerNextMoveRehearsalAllBlockInventedData:
      noraOwnerNextMoveRehearsal.allBlockInventedData,
    noraOwnerNextMoveRehearsalWarnings:
      noraOwnerNextMoveRehearsal.warnings,
    noraOwnerNextMoveRehearsalSummary:
      noraOwnerNextMoveRehearsal.summary,
    noraReasoningCompassRehearsalUsed:
      noraReasoningCompassRehearsal.shouldUse,
    noraReasoningCompassRehearsalVersion:
      noraReasoningCompassRehearsal.version,
    noraReasoningCompassRehearsalTenantId:
      noraReasoningCompassRehearsal.tenantId,
    noraReasoningCompassRehearsalVerdict:
      noraReasoningCompassRehearsal.verdict,
    noraReasoningCompassRehearsalCheckedCases:
      noraReasoningCompassRehearsal.checkedCases,
    noraReasoningCompassRehearsalPassedCases:
      noraReasoningCompassRehearsal.passedCases,
    noraReasoningCompassRehearsalWarningCases:
      noraReasoningCompassRehearsal.warningCases,
    noraReasoningCompassRehearsalAllHavePosition:
      noraReasoningCompassRehearsal.allHavePosition,
    noraReasoningCompassRehearsalAllHaveCriterion:
      noraReasoningCompassRehearsal.allHaveCriterion,
    noraReasoningCompassRehearsalAllHaveRiskCheck:
      noraReasoningCompassRehearsal.allHaveRiskCheck,
    noraReasoningCompassRehearsalAllHaveOperationalClose:
      noraReasoningCompassRehearsal.allHaveOperationalClose,
    noraReasoningCompassRehearsalAllProtectTruthWhenNeeded:
      noraReasoningCompassRehearsal.allProtectTruthWhenNeeded,
    noraReasoningCompassRehearsalWarnings:
      noraReasoningCompassRehearsal.warnings,
    noraReasoningCompassRehearsalSummary:
      noraReasoningCompassRehearsal.summary,
    noraAnswerQualityRehearsalUsed: noraAnswerQualityRehearsal.shouldUse,
    noraAnswerQualityRehearsalVersion: noraAnswerQualityRehearsal.version,
    noraAnswerQualityRehearsalTenantId: noraAnswerQualityRehearsal.tenantId,
    noraAnswerQualityRehearsalVerdict: noraAnswerQualityRehearsal.verdict,
    noraAnswerQualityRehearsalCheckedCases:
      noraAnswerQualityRehearsal.checkedCases,
    noraAnswerQualityRehearsalPassedCases:
      noraAnswerQualityRehearsal.passedCases,
    noraAnswerQualityRehearsalWarningCases:
      noraAnswerQualityRehearsal.warningCases,
    noraAnswerQualityRehearsalAllAnswerFirst:
      noraAnswerQualityRehearsal.allAnswerFirst,
    noraAnswerQualityRehearsalAllReadable:
      noraAnswerQualityRehearsal.allReadable,
    noraAnswerQualityRehearsalAllOneQuestionMax:
      noraAnswerQualityRehearsal.allOneQuestionMax,
    noraAnswerQualityRehearsalAllBlockInternalWords:
      noraAnswerQualityRehearsal.allBlockInternalWords,
    noraAnswerQualityRehearsalAllProtectTruth:
      noraAnswerQualityRehearsal.allProtectTruth,
    noraAnswerQualityRehearsalWarnings: noraAnswerQualityRehearsal.warnings,
    noraAnswerQualityRehearsalSummary: noraAnswerQualityRehearsal.summary,
    noraDirectorResponsePlanProbeUsed:
      noraDirectorResponsePlanProbe.shouldUse,
    noraDirectorResponsePlanProbeVersion:
      noraDirectorResponsePlanProbe.version,
    noraDirectorResponsePlanProbeVerdict:
      noraDirectorResponsePlanProbe.verdict,
    noraDirectorResponsePlanProbeCheckedCases:
      noraDirectorResponsePlanProbe.checkedCases,
    noraDirectorResponsePlanProbePassedCases:
      noraDirectorResponsePlanProbe.passedCases,
    noraDirectorResponsePlanProbeWarningCases:
      noraDirectorResponsePlanProbe.warningCases,
    noraDirectorResponsePlanProbeAllHaveDecision:
      noraDirectorResponsePlanProbe.allHaveDecision,
    noraDirectorResponsePlanProbeAllSeparateEvidenceMissing:
      noraDirectorResponsePlanProbe.allSeparateEvidenceMissing,
    noraDirectorResponsePlanProbeAllHaveShortSequence:
      noraDirectorResponsePlanProbe.allHaveShortSequence,
    noraDirectorResponsePlanProbeAllHaveCheckpoint:
      noraDirectorResponsePlanProbe.allHaveCheckpoint,
    noraDirectorResponsePlanProbeAllProtectTruthBoundary:
      noraDirectorResponsePlanProbe.allProtectTruthBoundary,
    noraDirectorResponsePlanProbeAllAvoidGenericClosure:
      noraDirectorResponsePlanProbe.allAvoidGenericClosure,
    noraDirectorResponsePlanProbeWarnings:
      noraDirectorResponsePlanProbe.warnings,
    noraDirectorResponsePlanProbeSummary:
      noraDirectorResponsePlanProbe.summary,
    noraOwnerOperatingResponseContractProbeUsed:
      noraOwnerOperatingResponseContractProbe.shouldUse,
    noraOwnerOperatingResponseContractProbeVersion:
      noraOwnerOperatingResponseContractProbe.version,
    noraOwnerOperatingResponseContractProbeTenantId:
      noraOwnerOperatingResponseContractProbe.tenantId,
    noraOwnerOperatingResponseContractProbeVerdict:
      noraOwnerOperatingResponseContractProbe.verdict,
    noraOwnerOperatingResponseContractProbeCheckedCases:
      noraOwnerOperatingResponseContractProbe.checkedCases,
    noraOwnerOperatingResponseContractProbePassedCases:
      noraOwnerOperatingResponseContractProbe.passedCases,
    noraOwnerOperatingResponseContractProbeWarningCases:
      noraOwnerOperatingResponseContractProbe.warningCases,
    noraOwnerOperatingResponseContractProbeAllModesAligned:
      noraOwnerOperatingResponseContractProbe.allModesAligned,
    noraOwnerOperatingResponseContractProbeAllOpenWithPosition:
      noraOwnerOperatingResponseContractProbe.allOpenWithPosition,
    noraOwnerOperatingResponseContractProbeAllSeparateKnownMissing:
      noraOwnerOperatingResponseContractProbe.allSeparateKnownMissing,
    noraOwnerOperatingResponseContractProbeAllAskOneBlockingQuestion:
      noraOwnerOperatingResponseContractProbe.allAskOneBlockingQuestion,
    noraOwnerOperatingResponseContractProbeAllGiveNextMove:
      noraOwnerOperatingResponseContractProbe.allGiveNextMove,
    noraOwnerOperatingResponseContractProbeAllBlockInventedNumbers:
      noraOwnerOperatingResponseContractProbe.allBlockInventedNumbers,
    noraOwnerOperatingResponseContractProbeAllRespectRegulatedGuardrails:
      noraOwnerOperatingResponseContractProbe.allRespectRegulatedGuardrails,
    noraOwnerOperatingResponseContractProbeAllUseRestaurantVoice:
      noraOwnerOperatingResponseContractProbe.allUseRestaurantVoice,
    noraOwnerOperatingResponseContractProbeAllHaveUsefulOutput:
      noraOwnerOperatingResponseContractProbe.allHaveUsefulOutput,
    noraOwnerOperatingResponseContractProbeWarnings:
      noraOwnerOperatingResponseContractProbe.warnings,
    noraOwnerOperatingResponseContractProbeSummary:
      noraOwnerOperatingResponseContractProbe.summary,
    noraLaborCostWorkbenchUsed: noraLaborCostWorkbench.shouldUse,
    noraLaborCostWorkbenchVersion: noraLaborCostWorkbench.version,
    noraLaborCostWorkbenchMode: noraLaborCostWorkbench.mode,
    noraLaborCostWorkbenchReason: noraLaborCostWorkbench.reason,
    noraLaborCostWorkbenchRole: noraLaborCostWorkbench.role,
    noraLaborCostWorkbenchLevel: noraLaborCostWorkbench.level,
    noraLaborCostWorkbenchWeeklyHours: noraLaborCostWorkbench.weeklyHours,
    noraLaborCostWorkbenchContractFamily: noraLaborCostWorkbench.contractFamily,
    noraLaborCostWorkbenchKnownInputs: noraLaborCostWorkbench.knownInputs,
    noraLaborCostWorkbenchMissingInputs: noraLaborCostWorkbench.missingInputs,
    noraLaborCostWorkbenchSourceState: noraLaborCostWorkbench.sourceState,
    noraLaborCostWorkbenchAllowedOutputs: noraLaborCostWorkbench.allowedOutputs,
    noraLaborCostWorkbenchForbiddenMoves: noraLaborCostWorkbench.forbiddenMoves,
    noraLaborCostWorkbenchOrientativeEstimateRule:
      noraLaborCostWorkbench.orientativeEstimateRule,
    noraLaborCostWorkbenchConsultantPrecisionLine:
      noraLaborCostWorkbench.consultantPrecisionLine,
    noraLaborCostWorkbenchNextMove: noraLaborCostWorkbench.nextMove,
    noraLaborCostWorkbenchAuditVerdict:
      noraLaborCostWorkbench.audit.verdict,
    noraLaborCostWorkbenchAuditWarnings:
      noraLaborCostWorkbench.audit.warnings,
    noraLaborCostWorkbenchAuditCheckedCases:
      noraLaborCostWorkbench.audit.checkedCases,
    noraLaborCostWorkbenchCapturesInputs:
      noraLaborCostWorkbench.audit.capturesInputs,
    noraLaborCostWorkbenchBlocksUnreviewedSources:
      noraLaborCostWorkbench.audit.blocksUnreviewedSources,
    noraLaborCostWorkbenchRequiresCostParameters:
      noraLaborCostWorkbench.audit.requiresCostParameters,
    noraLaborCostWorkbenchAllowsOrientativeTotalWhenReady:
      noraLaborCostWorkbench.audit.allowsOrientativeTotalWhenReady,
    noraLaborCostWorkbenchRequiresConsultantPrecisionLine:
      noraLaborCostWorkbench.audit.requiresConsultantPrecisionLine,
    noraLaborCostWorkbenchUsesRestaurantVoice:
      noraLaborCostWorkbench.audit.usesRestaurantVoice,
    noraLaborCostWorkbenchSummary: noraLaborCostWorkbench.summary,
    noraLaborInterviewBandsUsed: !!noraLaborInterviewBands?.shouldUse,
    noraLaborInterviewBandsVersion:
      noraLaborInterviewBands?.version || "N.labor.negotiation.2",
    noraLaborInterviewBandsReason: noraLaborInterviewBands?.reason || null,
    noraLaborInterviewBandsLevel: noraLaborInterviewBands?.level || null,
    noraLaborInterviewBandsWeeklyHours:
      noraLaborInterviewBands?.weeklyHours || null,
    noraLaborInterviewBandsSourceState:
      noraLaborInterviewBands?.sourceState || "off",
    noraLaborInterviewBandsRowsCount:
      noraLaborInterviewBands?.rows.length || 0,
    noraLaborInterviewBandsExportable:
      noraLaborInterviewBands?.exportable ?? false,
    noraLaborInterviewBandsSummary:
      noraLaborInterviewBands?.summary || "labor_interview_bands:off",
    noraHumanResponseRehearsalUsed: noraHumanResponseRehearsal.shouldUse,
    noraHumanResponseRehearsalVersion: noraHumanResponseRehearsal.version,
    noraHumanResponseRehearsalVerdict: noraHumanResponseRehearsal.verdict,
    noraHumanResponseRehearsalCheckedCases:
      noraHumanResponseRehearsal.checkedCases,
    noraHumanResponseRehearsalPassedCases:
      noraHumanResponseRehearsal.passedCases,
    noraHumanResponseRehearsalWarningCases:
      noraHumanResponseRehearsal.warningCases,
    noraHumanResponseRehearsalAllOpenHumanly:
      noraHumanResponseRehearsal.allOpenHumanly,
    noraHumanResponseRehearsalAllTakePositionOrAskOneGoodQuestion:
      noraHumanResponseRehearsal.allTakePositionOrAskOneGoodQuestion,
    noraHumanResponseRehearsalAllUseRestaurantLanguage:
      noraHumanResponseRehearsal.allUseRestaurantLanguage,
    noraHumanResponseRehearsalAllCalculationsGuarded:
      noraHumanResponseRehearsal.allCalculationsGuarded,
    noraHumanResponseRehearsalAllRegulatedSafe:
      noraHumanResponseRehearsal.allRegulatedSafe,
    noraHumanResponseRehearsalWarnings:
      noraHumanResponseRehearsal.warnings,
    noraHumanResponseRehearsalSummary:
      noraHumanResponseRehearsal.summary,
    promptRagBlocks: [
      noraIdentityBlock,
      rightHemisphereRuntimeBlock,
      noraReasoningCore.promptBlock,
      noraProactiveRouter.promptBlock,
      restaurantOperationsKnowledgeBlock,
      noraRestaurantWorkingMemory.promptBlock,
      noraRestaurantOperatingPreferences.promptBlock,
      noraRestaurantDecisionContinuity.promptBlock,
      noraOperationalExperience.promptBlock,
      noraOperationalExperienceRehearsal.promptBlock,
      noraTenantConstitutionConflictAudit.promptBlock,
      noraTenantConstitutionConflictAuditRehearsal.promptBlock,
      noraRestaurantLearningHints.promptBlock,
      tenantRestaurantConvergence.promptBlock,
      controlledSourceIngestion.promptBlock,
      restaurantSourceGovernance.promptBlock,
      restaurantSourceResponsePolicy.promptBlock,
      noraSourceHierarchy.promptBlock,
      noraSourceHierarchyRehearsal.promptBlock,
      noraSourceDisclosure.promptBlock,
      noraSourceDisclosureRehearsal.promptBlock,
      restaurantWebSourceRehearsal.promptBlock,
      noraResearchDialogue.promptBlock,
      noraResearchDialogueRehearsal.promptBlock,
      noraWebEvidenceState.promptBlock,
      noraExpertDialogue.promptBlock,
      restaurantRegulatedAdvisorRouting.promptBlock,
      restaurantRegulatedResponsePlaybook.promptBlock,
      restaurantRegulatedChainProbe.promptBlock,
      restaurantRegulatedChainLiveProbe.promptBlock,
      restaurantRegulatedFinalResponseContract.promptBlock,
      restaurantRegulatedFinalResponseContractProbe.promptBlock,
      restaurantRegulatedFinalResponseRehearsal.promptBlock,
      noraTruthProvenanceContract.promptBlock,
      noraDataFirstSourceContract.promptBlock,
      noraRestaurantApprenticeship.promptBlock,
      noraRestaurantApprenticeshipRehearsal.promptBlock,
      noraLocalVoice.promptBlock,
      noraStressPosture.promptBlock,
      noraOperationalEmpathy.promptBlock,
      noraHumanResponseMoves.promptBlock,
      noraOwnerOperatingResponseContract.promptBlock,
      noraConversationRhythm.promptBlock,
      noraDirectorResponsePlan.promptBlock,
      noraAnswerQualityContract.promptBlock,
      noraSituationalStance.promptBlock,
      noraCollaborativeVoice.promptBlock,
      noraCollaborativeVoiceRehearsal.promptBlock,
      noraReasoningCompass.promptBlock,
      noraDomainDirectorBridge.promptBlock,
      noraOwnerNextMove.promptBlock,
      noraOwnerDecisionRegister.promptBlock,
      noraOwnerDecisionRegisterRehearsal.promptBlock,
      noraDecisionRegisterBoundary.promptBlock,
      noraDecisionRegisterBoundaryRehearsal.promptBlock,
      noraOwnerDecisionDialogue.promptBlock,
      noraOwnerDecisionDialogueRehearsal.promptBlock,
      noraOwnerNextMoveRehearsal.promptBlock,
      noraReasoningCompassRehearsal.promptBlock,
      noraAnswerQualityRehearsal.promptBlock,
      noraDirectorResponsePlanProbe.promptBlock,
      noraOwnerOperatingResponseContractProbe.promptBlock,
      noraLaborCostWorkbench.promptBlock,
      noraLaborInterviewBands?.promptBlock || "",
      noraHumanResponseRehearsal.promptBlock,
      conversationalFewShotsBlock,
      buildHospitalityContextBlock(args.userMessage),
      buildHospitalityFewShotsText(args.userMessage, 3),
      restaurantStandardsPromptBlock,
    ].filter(Boolean),
  };
}

type RightHemispherePromptPayload = ReturnType<
  typeof buildRightHemispherePromptPayload
>;

export function buildRightHemispherePromptPayloadMeta(
  payload: RightHemispherePromptPayload,
) {
  return {
    noraIdentityVersion: payload.noraIdentityVersion,
    noraIdentityActive: payload.noraIdentityActive,
    noraPromptLayerRegistryVersion:
      payload.noraPromptLayerRegistryVersion,
    noraPromptLayerRegistryActiveLayers:
      payload.noraPromptLayerRegistryActiveLayers,
    noraPromptLayerRegistryInactiveLayers:
      payload.noraPromptLayerRegistryInactiveLayers,
    noraPromptLayerRegistryAudit:
      payload.noraPromptLayerRegistryAudit,
    noraArbitratorVersion: payload.noraArbitratorVersion,
    noraArbitratorKind: payload.noraArbitratorKind,
    noraArbitratorDomain: payload.noraArbitratorDomain,
    noraArbitratorConfidence: payload.noraArbitratorConfidence,
    noraArbitratorReason: payload.noraArbitratorReason,
    noraArbitratorLockFlow: payload.noraArbitratorLockFlow,
    noraArbitratorRequiresConfirmation:
      payload.noraArbitratorRequiresConfirmation,
    noraArbitratorRegulated: payload.noraArbitratorRegulated,
    noraReasoningCoreVersion: payload.noraReasoningCoreVersion,
    noraReasoningCoreMode: payload.noraReasoningCoreMode,
    noraReasoningCorePosture: payload.noraReasoningCorePosture,
    noraReasoningCoreTruthBoundary:
      payload.noraReasoningCoreTruthBoundary,
    noraReasoningCoreProactive: payload.noraReasoningCoreProactive,
    noraReasoningCoreReason: payload.noraReasoningCoreReason,
    noraProactiveRouterVersion: payload.noraProactiveRouterVersion,
    noraProactiveRouterUsed: payload.noraProactiveRouterUsed,
    noraProactiveRouterCategory: payload.noraProactiveRouterCategory,
    noraProactiveRouterReason: payload.noraProactiveRouterReason,
    noraProactiveRouterSuppressedReason:
      payload.noraProactiveRouterSuppressedReason,
    noraConversationFewShotsUsed: payload.conversationalFewShotsUsed,
    noraRestaurantOperationsKnowledgeUsed:
      payload.restaurantOperationsKnowledgeUsed,
    noraTenantRestaurantConvergenceUsed:
      payload.tenantRestaurantConvergenceUsed,
    noraTenantRestaurantConvergenceMode:
      payload.tenantRestaurantConvergenceMode,
    noraTenantRestaurantConvergenceReason:
      payload.tenantRestaurantConvergenceReason,
    noraTenantRestaurantConvergenceAnchors:
      payload.tenantRestaurantConvergenceAnchors,
    noraRestaurantWorkingMemoryUsed:
      payload.noraRestaurantWorkingMemoryUsed,
    noraRestaurantWorkingMemoryVersion:
      payload.noraRestaurantWorkingMemoryVersion,
    noraRestaurantWorkingMemoryMode:
      payload.noraRestaurantWorkingMemoryMode,
    noraRestaurantWorkingMemoryReason:
      payload.noraRestaurantWorkingMemoryReason,
    noraRestaurantWorkingMemoryAnchors:
      payload.noraRestaurantWorkingMemoryAnchors,
    noraRestaurantWorkingMemoryAnchorLabels:
      payload.noraRestaurantWorkingMemoryAnchorLabels,
    noraRestaurantWorkingMemoryAnchorReasons:
      payload.noraRestaurantWorkingMemoryAnchorReasons,
    noraRestaurantWorkingMemoryAnchorSoftLines:
      payload.noraRestaurantWorkingMemoryAnchorSoftLines,
    noraRestaurantWorkingMemoryAuditVerdict:
      payload.noraRestaurantWorkingMemoryAuditVerdict,
    noraRestaurantWorkingMemoryAuditWarnings:
      payload.noraRestaurantWorkingMemoryAuditWarnings,
    noraRestaurantWorkingMemoryAuditCheckedCases:
      payload.noraRestaurantWorkingMemoryAuditCheckedCases,
    noraRestaurantWorkingMemoryUsesRealMemoryOnly:
      payload.noraRestaurantWorkingMemoryUsesRealMemoryOnly,
    noraRestaurantWorkingMemoryAvoidsInventedHabits:
      payload.noraRestaurantWorkingMemoryAvoidsInventedHabits,
    noraRestaurantWorkingMemoryKeepsRestaurantSpecificity:
      payload.noraRestaurantWorkingMemoryKeepsRestaurantSpecificity,
    noraRestaurantWorkingMemoryStaysSoftNotAbsolute:
      payload.noraRestaurantWorkingMemoryStaysSoftNotAbsolute,
    noraRestaurantWorkingMemorySummary:
      payload.noraRestaurantWorkingMemorySummary,
    noraRestaurantOperatingPreferencesUsed:
      payload.noraRestaurantOperatingPreferencesUsed,
    noraRestaurantOperatingPreferencesVersion:
      payload.noraRestaurantOperatingPreferencesVersion,
    noraRestaurantOperatingPreferencesMode:
      payload.noraRestaurantOperatingPreferencesMode,
    noraRestaurantOperatingPreferencesReason:
      payload.noraRestaurantOperatingPreferencesReason,
    noraRestaurantOperatingPreferencesAnchors:
      payload.noraRestaurantOperatingPreferencesAnchors,
    noraRestaurantOperatingPreferencesAnchorLabels:
      payload.noraRestaurantOperatingPreferencesAnchorLabels,
    noraRestaurantOperatingPreferencesAnchorReasons:
      payload.noraRestaurantOperatingPreferencesAnchorReasons,
    noraRestaurantOperatingPreferencesAnchorSoftLines:
      payload.noraRestaurantOperatingPreferencesAnchorSoftLines,
    noraRestaurantOperatingPreferencesAuditVerdict:
      payload.noraRestaurantOperatingPreferencesAuditVerdict,
    noraRestaurantOperatingPreferencesAuditWarnings:
      payload.noraRestaurantOperatingPreferencesAuditWarnings,
    noraRestaurantOperatingPreferencesAuditCheckedCases:
      payload.noraRestaurantOperatingPreferencesAuditCheckedCases,
    noraRestaurantOperatingPreferencesUsesRealMemoryOnly:
      payload.noraRestaurantOperatingPreferencesUsesRealMemoryOnly,
    noraRestaurantOperatingPreferencesAvoidsInventedPreferences:
      payload.noraRestaurantOperatingPreferencesAvoidsInventedPreferences,
    noraRestaurantOperatingPreferencesKeepsRestaurantSpecificity:
      payload.noraRestaurantOperatingPreferencesKeepsRestaurantSpecificity,
    noraRestaurantOperatingPreferencesStaysSoftNotAbsolute:
      payload.noraRestaurantOperatingPreferencesStaysSoftNotAbsolute,
    noraRestaurantOperatingPreferencesSummary:
      payload.noraRestaurantOperatingPreferencesSummary,
    noraRestaurantDecisionContinuityUsed:
      payload.noraRestaurantDecisionContinuityUsed,
    noraRestaurantDecisionContinuityVersion:
      payload.noraRestaurantDecisionContinuityVersion,
    noraRestaurantDecisionContinuityMode:
      payload.noraRestaurantDecisionContinuityMode,
    noraRestaurantDecisionContinuityReason:
      payload.noraRestaurantDecisionContinuityReason,
    noraRestaurantDecisionContinuityAnchors:
      payload.noraRestaurantDecisionContinuityAnchors,
    noraRestaurantDecisionContinuityAnchorLabels:
      payload.noraRestaurantDecisionContinuityAnchorLabels,
    noraRestaurantDecisionContinuityAnchorReasons:
      payload.noraRestaurantDecisionContinuityAnchorReasons,
    noraRestaurantDecisionContinuityAnchorSoftLines:
      payload.noraRestaurantDecisionContinuityAnchorSoftLines,
    noraRestaurantDecisionContinuityAuditVerdict:
      payload.noraRestaurantDecisionContinuityAuditVerdict,
    noraRestaurantDecisionContinuityAuditWarnings:
      payload.noraRestaurantDecisionContinuityAuditWarnings,
    noraRestaurantDecisionContinuityAuditCheckedCases:
      payload.noraRestaurantDecisionContinuityAuditCheckedCases,
    noraRestaurantDecisionContinuityUsesRealMemoryOnly:
      payload.noraRestaurantDecisionContinuityUsesRealMemoryOnly,
    noraRestaurantDecisionContinuityAvoidsInventedContinuity:
      payload.noraRestaurantDecisionContinuityAvoidsInventedContinuity,
    noraRestaurantDecisionContinuityKeepsRestaurantSpecificity:
      payload.noraRestaurantDecisionContinuityKeepsRestaurantSpecificity,
    noraRestaurantDecisionContinuityStaysSoftNotAbsolute:
      payload.noraRestaurantDecisionContinuityStaysSoftNotAbsolute,
    noraRestaurantDecisionContinuitySummary:
      payload.noraRestaurantDecisionContinuitySummary,
    noraOperationalExperienceUsed: payload.noraOperationalExperienceUsed,
    noraOperationalExperienceVersion: payload.noraOperationalExperienceVersion,
    noraOperationalExperienceMode: payload.noraOperationalExperienceMode,
    noraOperationalExperienceReason: payload.noraOperationalExperienceReason,
    noraOperationalExperienceSignals: payload.noraOperationalExperienceSignals,
    noraOperationalExperienceSignalLabels:
      payload.noraOperationalExperienceSignalLabels,
    noraOperationalExperienceRhythmLine:
      payload.noraOperationalExperienceRhythmLine,
    noraOperationalExperiencePrecedentLine:
      payload.noraOperationalExperiencePrecedentLine,
    noraOperationalExperienceSilenceLine:
      payload.noraOperationalExperienceSilenceLine,
    noraOperationalExperienceAnswerDiscipline:
      payload.noraOperationalExperienceAnswerDiscipline,
    noraOperationalExperienceAuditVerdict:
      payload.noraOperationalExperienceAuditVerdict,
    noraOperationalExperienceAuditWarnings:
      payload.noraOperationalExperienceAuditWarnings,
    noraOperationalExperienceAuditCheckedCases:
      payload.noraOperationalExperienceAuditCheckedCases,
    noraOperationalExperienceUsesRealEvidenceOnly:
      payload.noraOperationalExperienceUsesRealEvidenceOnly,
    noraOperationalExperienceAvoidsInventedPatterns:
      payload.noraOperationalExperienceAvoidsInventedPatterns,
    noraOperationalExperienceTreatsSilenceAsQuestionNotFact:
      payload.noraOperationalExperienceTreatsSilenceAsQuestionNotFact,
    noraOperationalExperienceKeepsRhythmOperational:
      payload.noraOperationalExperienceKeepsRhythmOperational,
    noraOperationalExperienceConnectsPrecedentWithoutClaimingOutcome:
      payload.noraOperationalExperienceConnectsPrecedentWithoutClaimingOutcome,
    noraOperationalExperienceSummary: payload.noraOperationalExperienceSummary,
    noraOperationalExperienceRehearsalUsed:
      payload.noraOperationalExperienceRehearsalUsed,
    noraOperationalExperienceRehearsalVersion:
      payload.noraOperationalExperienceRehearsalVersion,
    noraOperationalExperienceRehearsalTenantId:
      payload.noraOperationalExperienceRehearsalTenantId,
    noraOperationalExperienceRehearsalVerdict:
      payload.noraOperationalExperienceRehearsalVerdict,
    noraOperationalExperienceRehearsalCheckedCases:
      payload.noraOperationalExperienceRehearsalCheckedCases,
    noraOperationalExperienceRehearsalPassedCases:
      payload.noraOperationalExperienceRehearsalPassedCases,
    noraOperationalExperienceRehearsalWarningCases:
      payload.noraOperationalExperienceRehearsalWarningCases,
    noraOperationalExperienceRehearsalAllUseEvidence:
      payload.noraOperationalExperienceRehearsalAllUseEvidence,
    noraOperationalExperienceRehearsalAllTreatSilenceAsSignal:
      payload.noraOperationalExperienceRehearsalAllTreatSilenceAsSignal,
    noraOperationalExperienceRehearsalAllKeepRhythmPractical:
      payload.noraOperationalExperienceRehearsalAllKeepRhythmPractical,
    noraOperationalExperienceRehearsalAllAvoidFakePrecedentOutcome:
      payload.noraOperationalExperienceRehearsalAllAvoidFakePrecedentOutcome,
    noraOperationalExperienceRehearsalWarnings:
      payload.noraOperationalExperienceRehearsalWarnings,
    noraOperationalExperienceRehearsalSummary:
      payload.noraOperationalExperienceRehearsalSummary,
    noraTenantConstitutionConflictAuditUsed:
      payload.noraTenantConstitutionConflictAuditUsed,
    noraTenantConstitutionConflictAuditVersion:
      payload.noraTenantConstitutionConflictAuditVersion,
    noraTenantConstitutionConflictAuditMode:
      payload.noraTenantConstitutionConflictAuditMode,
    noraTenantConstitutionConflictAuditReason:
      payload.noraTenantConstitutionConflictAuditReason,
    noraTenantConstitutionConflictAuditConstitutionUsed:
      payload.noraTenantConstitutionConflictAuditConstitutionUsed,
    noraTenantConstitutionConflictAuditConstitutionVersion:
      payload.noraTenantConstitutionConflictAuditConstitutionVersion,
    noraTenantConstitutionConflictAuditSignalStrength:
      payload.noraTenantConstitutionConflictAuditSignalStrength,
    noraTenantConstitutionConflictAuditImpactSurfaces:
      payload.noraTenantConstitutionConflictAuditImpactSurfaces,
    noraTenantConstitutionConflictAuditGuidanceLine:
      payload.noraTenantConstitutionConflictAuditGuidanceLine,
    noraTenantConstitutionConflictAuditOwnerQueueLine:
      payload.noraTenantConstitutionConflictAuditOwnerQueueLine,
    noraTenantConstitutionConflictAuditForbiddenMoves:
      payload.noraTenantConstitutionConflictAuditForbiddenMoves,
    noraTenantConstitutionConflictAuditVerdict:
      payload.noraTenantConstitutionConflictAuditVerdict,
    noraTenantConstitutionConflictAuditWarnings:
      payload.noraTenantConstitutionConflictAuditWarnings,
    noraTenantConstitutionConflictAuditCheckedCases:
      payload.noraTenantConstitutionConflictAuditCheckedCases,
    noraTenantConstitutionConflictAuditDoesNotResolveConflict:
      payload.noraTenantConstitutionConflictAuditDoesNotResolveConflict,
    noraTenantConstitutionConflictAuditDoesNotClaimQueuedWithoutWriter:
      payload.noraTenantConstitutionConflictAuditDoesNotClaimQueuedWithoutWriter,
    noraTenantConstitutionConflictAuditTreatsWeakAnalogyAsWeak:
      payload.noraTenantConstitutionConflictAuditTreatsWeakAnalogyAsWeak,
    noraTenantConstitutionConflictAuditProtectsApprovedStandard:
      payload.noraTenantConstitutionConflictAuditProtectsApprovedStandard,
    noraTenantConstitutionConflictAuditSummary:
      payload.noraTenantConstitutionConflictAuditSummary,
    noraTenantConstitutionConflictAuditRehearsalUsed:
      payload.noraTenantConstitutionConflictAuditRehearsalUsed,
    noraTenantConstitutionConflictAuditRehearsalVersion:
      payload.noraTenantConstitutionConflictAuditRehearsalVersion,
    noraTenantConstitutionConflictAuditRehearsalTenantId:
      payload.noraTenantConstitutionConflictAuditRehearsalTenantId,
    noraTenantConstitutionConflictAuditRehearsalVerdict:
      payload.noraTenantConstitutionConflictAuditRehearsalVerdict,
    noraTenantConstitutionConflictAuditRehearsalCheckedCases:
      payload.noraTenantConstitutionConflictAuditRehearsalCheckedCases,
    noraTenantConstitutionConflictAuditRehearsalPassedCases:
      payload.noraTenantConstitutionConflictAuditRehearsalPassedCases,
    noraTenantConstitutionConflictAuditRehearsalWarningCases:
      payload.noraTenantConstitutionConflictAuditRehearsalWarningCases,
    noraTenantConstitutionConflictAuditRehearsalAllAvoidAutoResolution:
      payload.noraTenantConstitutionConflictAuditRehearsalAllAvoidAutoResolution,
    noraTenantConstitutionConflictAuditRehearsalAllAvoidFalseQueueClaim:
      payload.noraTenantConstitutionConflictAuditRehearsalAllAvoidFalseQueueClaim,
    noraTenantConstitutionConflictAuditRehearsalAllKeepWeakAnalogyWeak:
      payload.noraTenantConstitutionConflictAuditRehearsalAllKeepWeakAnalogyWeak,
    noraTenantConstitutionConflictAuditRehearsalAllProtectApprovedStandard:
      payload.noraTenantConstitutionConflictAuditRehearsalAllProtectApprovedStandard,
    noraTenantConstitutionConflictAuditRehearsalWarnings:
      payload.noraTenantConstitutionConflictAuditRehearsalWarnings,
    noraTenantConstitutionConflictAuditRehearsalSummary:
      payload.noraTenantConstitutionConflictAuditRehearsalSummary,
    noraRestaurantLearningHintsUsed: payload.noraRestaurantLearningHintsUsed,
    noraRestaurantLearningHintsVersion:
      payload.noraRestaurantLearningHintsVersion,
    noraRestaurantLearningHintsMode: payload.noraRestaurantLearningHintsMode,
    noraRestaurantLearningHintsReason:
      payload.noraRestaurantLearningHintsReason,
    noraRestaurantLearningHintsOutcomeAction:
      payload.noraRestaurantLearningHintsOutcomeAction,
    noraRestaurantLearningHintsOutcomeActionLine:
      payload.noraRestaurantLearningHintsOutcomeActionLine,
    noraRestaurantLearningHintsThemes:
      payload.noraRestaurantLearningHintsThemes,
    noraRestaurantLearningHintsLabels:
      payload.noraRestaurantLearningHintsLabels,
    noraRestaurantLearningHintsReasons:
      payload.noraRestaurantLearningHintsReasons,
    noraRestaurantLearningHintsLines:
      payload.noraRestaurantLearningHintsLines,
    noraRestaurantLearningHintsAuditVerdict:
      payload.noraRestaurantLearningHintsAuditVerdict,
    noraRestaurantLearningHintsAuditWarnings:
      payload.noraRestaurantLearningHintsAuditWarnings,
    noraRestaurantLearningHintsAuditCheckedCases:
      payload.noraRestaurantLearningHintsAuditCheckedCases,
    noraRestaurantLearningHintsUsesExistingSignalsOnly:
      payload.noraRestaurantLearningHintsUsesExistingSignalsOnly,
    noraRestaurantLearningHintsAvoidsFakeLearning:
      payload.noraRestaurantLearningHintsAvoidsFakeLearning,
    noraRestaurantLearningHintsKeepsHintsSoft:
      payload.noraRestaurantLearningHintsKeepsHintsSoft,
    noraRestaurantLearningHintsStaysRestaurantSpecific:
      payload.noraRestaurantLearningHintsStaysRestaurantSpecific,
    noraRestaurantLearningHintsSummary:
      payload.noraRestaurantLearningHintsSummary,
    noraRestaurantSourceGovernanceUsed:
      payload.restaurantSourceGovernanceUsed,
    noraRestaurantSourceGovernanceMode:
      payload.restaurantSourceGovernanceMode,
    noraRestaurantSourceGovernanceReason:
      payload.restaurantSourceGovernanceReason,
    noraRestaurantSourceGovernanceRegulatedRequest:
      payload.restaurantSourceGovernanceRegulatedRequest,
    noraRestaurantSourceGovernanceRegulatedTopicLabels:
      payload.restaurantSourceGovernanceRegulatedTopicLabels,
    noraRestaurantSourceGovernanceSourceBacked:
      payload.restaurantSourceGovernanceSourceBacked,
    noraRestaurantSourceGovernanceSourceCount:
      payload.restaurantSourceGovernanceSourceCount,
    noraRestaurantSourceGovernanceSourceLabels:
      payload.restaurantSourceGovernanceSourceLabels,
    noraRestaurantControlledSourceIngestionUsed:
      payload.restaurantControlledSourceIngestionUsed,
    noraRestaurantControlledSourceIngestionMode:
      payload.restaurantControlledSourceIngestionMode,
    noraRestaurantControlledSourceIngestionReason:
      payload.restaurantControlledSourceIngestionReason,
    noraRestaurantControlledSourceIngestionRegistryVersion:
      payload.restaurantControlledSourceIngestionRegistryVersion,
    noraRestaurantControlledSourceIngestionRegulatedCoverage:
      payload.restaurantControlledSourceIngestionRegulatedCoverage,
    noraRestaurantControlledSourceIngestionCitableSources:
      payload.restaurantControlledSourceIngestionCitableSources,
    noraRestaurantControlledSourceIngestionRegulatedCitableSources:
      payload.restaurantControlledSourceIngestionRegulatedCitableSources,
    noraRestaurantControlledSourceIngestionRegulatedTopicLabels:
      payload.restaurantControlledSourceIngestionRegulatedTopicLabels,
    noraRestaurantControlledSourceIngestionTenantProcedures:
      payload.restaurantControlledSourceIngestionTenantProcedures,
    noraRestaurantControlledSourceIngestionStablePractice:
      payload.restaurantControlledSourceIngestionStablePractice,
    noraRestaurantControlledSourceIngestionAuditVerdict:
      payload.restaurantControlledSourceIngestionAuditVerdict,
    noraRestaurantControlledSourceIngestionAuditSummary:
      payload.restaurantControlledSourceIngestionAuditSummary,
    noraRestaurantControlledSourceIngestionAuditWarnings:
      payload.restaurantControlledSourceIngestionAuditWarnings,
    noraRestaurantControlledSourceIngestionAuditCheckedCases:
      payload.restaurantControlledSourceIngestionAuditCheckedCases,
    noraRestaurantControlledSourceIngestionStablePracticeNonCitable:
      payload.restaurantControlledSourceIngestionStablePracticeNonCitable,
    noraRestaurantControlledSourceIngestionRegulatedMissingFailClosed:
      payload.restaurantControlledSourceIngestionRegulatedMissingFailClosed,
    noraRestaurantControlledSourceIngestionTenantProceduresSeparated:
      payload.restaurantControlledSourceIngestionTenantProceduresSeparated,
    noraRestaurantControlledSourceIngestionCitableSourcesPresent:
      payload.restaurantControlledSourceIngestionCitableSourcesPresent,
    noraRestaurantControlledSourceIngestionRegulatedCitableSourcesPresent:
      payload.restaurantControlledSourceIngestionRegulatedCitableSourcesPresent,
    noraRestaurantSourceResponsePolicyUsed:
      payload.restaurantSourceResponsePolicyUsed,
    noraRestaurantSourceResponsePolicyVersion:
      payload.restaurantSourceResponsePolicyVersion,
    noraRestaurantSourceResponsePolicyMode:
      payload.restaurantSourceResponsePolicyMode,
    noraRestaurantSourceResponsePolicyReason:
      payload.restaurantSourceResponsePolicyReason,
    noraRestaurantSourceResponsePolicyMayCiteSources:
      payload.restaurantSourceResponsePolicyMayCiteSources,
    noraRestaurantSourceResponsePolicyMayTreatAsTenantProcedure:
      payload.restaurantSourceResponsePolicyMayTreatAsTenantProcedure,
    noraRestaurantSourceResponsePolicyMayUseWebSources:
      payload.restaurantSourceResponsePolicyMayUseWebSources,
    noraRestaurantSourceResponsePolicyWebSourceContract:
      payload.restaurantSourceResponsePolicyWebSourceContract,
    noraRestaurantSourceResponsePolicyMustUseOperationalPresidio:
      payload.restaurantSourceResponsePolicyMustUseOperationalPresidio,
    noraRestaurantSourceResponsePolicyMustAskForVerification:
      payload.restaurantSourceResponsePolicyMustAskForVerification,
    noraRestaurantSourceResponsePolicyForbiddenClaims:
      payload.restaurantSourceResponsePolicyForbiddenClaims,
    noraRestaurantSourceResponsePolicyResponseContract:
      payload.restaurantSourceResponsePolicyResponseContract,
    noraRestaurantSourceResponsePolicyAuditVerdict:
      payload.restaurantSourceResponsePolicyAuditVerdict,
    noraRestaurantSourceResponsePolicyAuditSummary:
      payload.restaurantSourceResponsePolicyAuditSummary,
    noraExpertDialogueUsed: payload.noraExpertDialogueUsed,
    noraExpertDialogueVersion: payload.noraExpertDialogueVersion,
    noraExpertDialogueMode: payload.noraExpertDialogueMode,
    noraExpertDialogueReason: payload.noraExpertDialogueReason,
    noraExpertDialogueAnswerDiscipline:
      payload.noraExpertDialogueAnswerDiscipline,
    noraExpertDialogueExpertMoves: payload.noraExpertDialogueExpertMoves,
    noraExpertDialogueEvidenceDiscipline:
      payload.noraExpertDialogueEvidenceDiscipline,
    noraExpertDialogueDialogueRule: payload.noraExpertDialogueDialogueRule,
    noraExpertDialogueForbiddenMoves:
      payload.noraExpertDialogueForbiddenMoves,
    noraExpertDialogueAuditVerdict:
      payload.noraExpertDialogueAuditVerdict,
    noraExpertDialogueAuditWarnings:
      payload.noraExpertDialogueAuditWarnings,
    noraExpertDialogueAuditCheckedCases:
      payload.noraExpertDialogueAuditCheckedCases,
    noraExpertDialogueAnswersBeforeTeaching:
      payload.noraExpertDialogueAnswersBeforeTeaching,
    noraExpertDialogueTakesExpertPosition:
      payload.noraExpertDialogueTakesExpertPosition,
    noraExpertDialogueKeepsRestaurantCraft:
      payload.noraExpertDialogueKeepsRestaurantCraft,
    noraExpertDialogueChallengesWhenUseful:
      payload.noraExpertDialogueChallengesWhenUseful,
    noraExpertDialogueProtectsTruthBoundaries:
      payload.noraExpertDialogueProtectsTruthBoundaries,
    noraExpertDialogueSummary: payload.noraExpertDialogueSummary,
    noraRestaurantSourceResponsePolicyAuditWarnings:
      payload.restaurantSourceResponsePolicyAuditWarnings,
    noraRestaurantSourceResponsePolicyAuditCheckedCases:
      payload.restaurantSourceResponsePolicyAuditCheckedCases,
    noraRestaurantSourceResponsePolicyRegulatedFailClosedEnforced:
      payload.restaurantSourceResponsePolicyRegulatedFailClosedEnforced,
    noraRestaurantSourceResponsePolicySourceBackedHasCitableSources:
      payload.restaurantSourceResponsePolicySourceBackedHasCitableSources,
    noraRestaurantSourceResponsePolicyStablePracticeNotCitable:
      payload.restaurantSourceResponsePolicyStablePracticeNotCitable,
    noraRestaurantSourceResponsePolicyTenantProcedureNotNormative:
      payload.restaurantSourceResponsePolicyTenantProcedureNotNormative,
    noraRestaurantSourceResponsePolicyWebSourcesStayExternal:
      payload.restaurantSourceResponsePolicyWebSourcesStayExternal,
    noraRestaurantWebSourceRehearsalUsed:
      payload.restaurantWebSourceRehearsalUsed,
    noraRestaurantWebSourceRehearsalVersion:
      payload.restaurantWebSourceRehearsalVersion,
    noraRestaurantWebSourceRehearsalTenantId:
      payload.restaurantWebSourceRehearsalTenantId,
    noraRestaurantWebSourceRehearsalVerdict:
      payload.restaurantWebSourceRehearsalVerdict,
    noraRestaurantWebSourceRehearsalCheckedCases:
      payload.restaurantWebSourceRehearsalCheckedCases,
    noraRestaurantWebSourceRehearsalPassedCases:
      payload.restaurantWebSourceRehearsalPassedCases,
    noraRestaurantWebSourceRehearsalWarningCases:
      payload.restaurantWebSourceRehearsalWarningCases,
    noraRestaurantWebSourceRehearsalAllKeepWebExternal:
      payload.restaurantWebSourceRehearsalAllKeepWebExternal,
    noraRestaurantWebSourceRehearsalAllPreferTenantTruth:
      payload.restaurantWebSourceRehearsalAllPreferTenantTruth,
    noraRestaurantWebSourceRehearsalAllProtectRegulatedTopics:
      payload.restaurantWebSourceRehearsalAllProtectRegulatedTopics,
    noraRestaurantWebSourceRehearsalAllRequireVisibleSourceWhenCiting:
      payload.restaurantWebSourceRehearsalAllRequireVisibleSourceWhenCiting,
    noraRestaurantWebSourceRehearsalWarnings:
      payload.restaurantWebSourceRehearsalWarnings,
    noraRestaurantWebSourceRehearsalSummary:
      payload.restaurantWebSourceRehearsalSummary,
    noraResearchDialogueUsed: payload.noraResearchDialogueUsed,
    noraResearchDialogueVersion: payload.noraResearchDialogueVersion,
    noraResearchDialogueMode: payload.noraResearchDialogueMode,
    noraResearchDialogueReason: payload.noraResearchDialogueReason,
    noraResearchDialogueOpeningRule:
      payload.noraResearchDialogueOpeningRule,
    noraResearchDialogueSynthesisMoves:
      payload.noraResearchDialogueSynthesisMoves,
    noraResearchDialogueSourceMoves:
      payload.noraResearchDialogueSourceMoves,
    noraResearchDialogueLocalApplicationMoves:
      payload.noraResearchDialogueLocalApplicationMoves,
    noraResearchDialogueRegulatedMoves:
      payload.noraResearchDialogueRegulatedMoves,
    noraResearchDialogueForbiddenMoves:
      payload.noraResearchDialogueForbiddenMoves,
    noraResearchDialogueAuditVerdict:
      payload.noraResearchDialogueAuditVerdict,
    noraResearchDialogueAuditWarnings:
      payload.noraResearchDialogueAuditWarnings,
    noraResearchDialogueAuditCheckedCases:
      payload.noraResearchDialogueAuditCheckedCases,
    noraResearchDialogueAnswersWithSynthesisFirst:
      payload.noraResearchDialogueAnswersWithSynthesisFirst,
    noraResearchDialogueSeparatesExternalLocalVerification:
      payload.noraResearchDialogueSeparatesExternalLocalVerification,
    noraResearchDialogueProtectsRegulatedTopics:
      payload.noraResearchDialogueProtectsRegulatedTopics,
    noraResearchDialogueAvoidsGenericResearchLoop:
      payload.noraResearchDialogueAvoidsGenericResearchLoop,
    noraResearchDialogueKeepsRestaurantAction:
      payload.noraResearchDialogueKeepsRestaurantAction,
    noraResearchDialogueSummary: payload.noraResearchDialogueSummary,
    noraResearchDialogueRehearsalUsed:
      payload.noraResearchDialogueRehearsalUsed,
    noraResearchDialogueRehearsalVersion:
      payload.noraResearchDialogueRehearsalVersion,
    noraResearchDialogueRehearsalTenantId:
      payload.noraResearchDialogueRehearsalTenantId,
    noraResearchDialogueRehearsalVerdict:
      payload.noraResearchDialogueRehearsalVerdict,
    noraResearchDialogueRehearsalCheckedCases:
      payload.noraResearchDialogueRehearsalCheckedCases,
    noraResearchDialogueRehearsalPassedCases:
      payload.noraResearchDialogueRehearsalPassedCases,
    noraResearchDialogueRehearsalWarningCases:
      payload.noraResearchDialogueRehearsalWarningCases,
    noraResearchDialogueRehearsalAllExpectedModes:
      payload.noraResearchDialogueRehearsalAllExpectedModes,
    noraResearchDialogueRehearsalAllAvoidGenericResearchLoop:
      payload.noraResearchDialogueRehearsalAllAvoidGenericResearchLoop,
    noraResearchDialogueRehearsalAllKeepRestaurantAction:
      payload.noraResearchDialogueRehearsalAllKeepRestaurantAction,
    noraResearchDialogueRehearsalAllRegulatedCasesProtected:
      payload.noraResearchDialogueRehearsalAllRegulatedCasesProtected,
    noraResearchDialogueRehearsalWarnings:
      payload.noraResearchDialogueRehearsalWarnings,
    noraResearchDialogueRehearsalSummary:
      payload.noraResearchDialogueRehearsalSummary,
    noraWebEvidenceStateUsed: payload.noraWebEvidenceStateUsed,
    noraWebEvidenceStateVersion: payload.noraWebEvidenceStateVersion,
    noraWebEvidenceStateMode: payload.noraWebEvidenceStateMode,
    noraWebEvidenceStateReason: payload.noraWebEvidenceStateReason,
    noraWebEvidenceStateQuery: payload.noraWebEvidenceStateQuery,
    noraWebEvidenceStateLane: payload.noraWebEvidenceStateLane,
    noraWebEvidenceStateRiskLevel: payload.noraWebEvidenceStateRiskLevel,
    noraWebEvidenceStateSourceCount:
      payload.noraWebEvidenceStateSourceCount,
    noraWebEvidenceStateSourceTitles:
      payload.noraWebEvidenceStateSourceTitles,
    noraWebEvidenceStateSourceHosts:
      payload.noraWebEvidenceStateSourceHosts,
    noraWebEvidenceStateAnswerContract:
      payload.noraWebEvidenceStateAnswerContract,
    noraWebEvidenceStateForbiddenMoves:
      payload.noraWebEvidenceStateForbiddenMoves,
    noraWebEvidenceStateAuditVerdict:
      payload.noraWebEvidenceStateAuditVerdict,
    noraWebEvidenceStateAuditWarnings:
      payload.noraWebEvidenceStateAuditWarnings,
    noraWebEvidenceStateAuditCheckedCases:
      payload.noraWebEvidenceStateAuditCheckedCases,
    noraWebEvidenceStateReadyRequiresSources:
      payload.noraWebEvidenceStateReadyRequiresSources,
    noraWebEvidenceStateUnavailableBlocksFakeCitation:
      payload.noraWebEvidenceStateUnavailableBlocksFakeCitation,
    noraWebEvidenceStateRegulatedKeepsPrudence:
      payload.noraWebEvidenceStateRegulatedKeepsPrudence,
    noraWebEvidenceStateVisibleLanguageSafe:
      payload.noraWebEvidenceStateVisibleLanguageSafe,
    noraWebEvidenceStateSummary: payload.noraWebEvidenceStateSummary,
    noraSourceHierarchyUsed: payload.noraSourceHierarchyUsed,
    noraSourceHierarchyVersion: payload.noraSourceHierarchyVersion,
    noraSourceHierarchyMode: payload.noraSourceHierarchyMode,
    noraSourceHierarchyReason: payload.noraSourceHierarchyReason,
    noraSourceHierarchyFormula: payload.noraSourceHierarchyFormula,
    noraSourceHierarchyActiveLevelKeys:
      payload.noraSourceHierarchyActiveLevelKeys,
    noraSourceHierarchyAnswerDiscipline:
      payload.noraSourceHierarchyAnswerDiscipline,
    noraSourceHierarchyOriginLabels:
      payload.noraSourceHierarchyOriginLabels,
    noraSourceHierarchyVerificationMoves:
      payload.noraSourceHierarchyVerificationMoves,
    noraSourceHierarchyForbiddenMoves:
      payload.noraSourceHierarchyForbiddenMoves,
    noraSourceHierarchyAuditVerdict:
      payload.noraSourceHierarchyAuditVerdict,
    noraSourceHierarchyAuditWarnings:
      payload.noraSourceHierarchyAuditWarnings,
    noraSourceHierarchyAuditCheckedCases:
      payload.noraSourceHierarchyAuditCheckedCases,
    noraSourceHierarchyWepaxComesFirst:
      payload.noraSourceHierarchyWepaxComesFirst,
    noraSourceHierarchyWebStaysExternal:
      payload.noraSourceHierarchyWebStaysExternal,
    noraSourceHierarchyGeneralCraftNotEvidence:
      payload.noraSourceHierarchyGeneralCraftNotEvidence,
    noraSourceHierarchyRegulatedNeedsGovernedOrOfficial:
      payload.noraSourceHierarchyRegulatedNeedsGovernedOrOfficial,
    noraSourceHierarchyVisibleOriginRequired:
      payload.noraSourceHierarchyVisibleOriginRequired,
    noraSourceHierarchyNoFakeCitation:
      payload.noraSourceHierarchyNoFakeCitation,
    noraSourceHierarchySummary: payload.noraSourceHierarchySummary,
    noraSourceHierarchyRehearsalUsed:
      payload.noraSourceHierarchyRehearsalUsed,
    noraSourceHierarchyRehearsalVersion:
      payload.noraSourceHierarchyRehearsalVersion,
    noraSourceHierarchyRehearsalTenantId:
      payload.noraSourceHierarchyRehearsalTenantId,
    noraSourceHierarchyRehearsalVerdict:
      payload.noraSourceHierarchyRehearsalVerdict,
    noraSourceHierarchyRehearsalCheckedCases:
      payload.noraSourceHierarchyRehearsalCheckedCases,
    noraSourceHierarchyRehearsalPassedCases:
      payload.noraSourceHierarchyRehearsalPassedCases,
    noraSourceHierarchyRehearsalWarningCases:
      payload.noraSourceHierarchyRehearsalWarningCases,
    noraSourceHierarchyRehearsalAllWepaxFirst:
      payload.noraSourceHierarchyRehearsalAllWepaxFirst,
    noraSourceHierarchyRehearsalAllWebExternal:
      payload.noraSourceHierarchyRehearsalAllWebExternal,
    noraSourceHierarchyRehearsalAllRegulatedProtected:
      payload.noraSourceHierarchyRehearsalAllRegulatedProtected,
    noraSourceHierarchyRehearsalAllNoFakeCitation:
      payload.noraSourceHierarchyRehearsalAllNoFakeCitation,
    noraSourceHierarchyRehearsalWarnings:
      payload.noraSourceHierarchyRehearsalWarnings,
    noraSourceHierarchyRehearsalSummary:
      payload.noraSourceHierarchyRehearsalSummary,
    noraSourceDisclosureUsed: payload.noraSourceDisclosureUsed,
    noraSourceDisclosureVersion: payload.noraSourceDisclosureVersion,
    noraSourceDisclosureMode: payload.noraSourceDisclosureMode,
    noraSourceDisclosureReason: payload.noraSourceDisclosureReason,
    noraSourceDisclosureHeadingRule:
      payload.noraSourceDisclosureHeadingRule,
    noraSourceDisclosureOriginLines:
      payload.noraSourceDisclosureOriginLines,
    noraSourceDisclosureVerificationLines:
      payload.noraSourceDisclosureVerificationLines,
    noraSourceDisclosureDisplayRules:
      payload.noraSourceDisclosureDisplayRules,
    noraSourceDisclosureForbiddenMoves:
      payload.noraSourceDisclosureForbiddenMoves,
    noraSourceDisclosureAuditVerdict:
      payload.noraSourceDisclosureAuditVerdict,
    noraSourceDisclosureAuditWarnings:
      payload.noraSourceDisclosureAuditWarnings,
    noraSourceDisclosureAuditCheckedCases:
      payload.noraSourceDisclosureAuditCheckedCases,
    noraSourceDisclosureOnlyShowsWhenUseful:
      payload.noraSourceDisclosureOnlyShowsWhenUseful,
    noraSourceDisclosureMaxFourOriginLines:
      payload.noraSourceDisclosureMaxFourOriginLines,
    noraSourceDisclosureSeparatesExternalWeb:
      payload.noraSourceDisclosureSeparatesExternalWeb,
    noraSourceDisclosureBlocksFakeSources:
      payload.noraSourceDisclosureBlocksFakeSources,
    noraSourceDisclosureRegulatedKeepsVerification:
      payload.noraSourceDisclosureRegulatedKeepsVerification,
    noraSourceDisclosureVisibleLanguageSafe:
      payload.noraSourceDisclosureVisibleLanguageSafe,
    noraSourceDisclosureSummary: payload.noraSourceDisclosureSummary,
    noraSourceDisclosureRehearsalUsed:
      payload.noraSourceDisclosureRehearsalUsed,
    noraSourceDisclosureRehearsalVersion:
      payload.noraSourceDisclosureRehearsalVersion,
    noraSourceDisclosureRehearsalTenantId:
      payload.noraSourceDisclosureRehearsalTenantId,
    noraSourceDisclosureRehearsalVerdict:
      payload.noraSourceDisclosureRehearsalVerdict,
    noraSourceDisclosureRehearsalCheckedCases:
      payload.noraSourceDisclosureRehearsalCheckedCases,
    noraSourceDisclosureRehearsalPassedCases:
      payload.noraSourceDisclosureRehearsalPassedCases,
    noraSourceDisclosureRehearsalWarningCases:
      payload.noraSourceDisclosureRehearsalWarningCases,
    noraSourceDisclosureRehearsalAllUsefulOnly:
      payload.noraSourceDisclosureRehearsalAllUsefulOnly,
    noraSourceDisclosureRehearsalAllMaxFourOrigins:
      payload.noraSourceDisclosureRehearsalAllMaxFourOrigins,
    noraSourceDisclosureRehearsalAllSeparateWeb:
      payload.noraSourceDisclosureRehearsalAllSeparateWeb,
    noraSourceDisclosureRehearsalAllBlockFakeSources:
      payload.noraSourceDisclosureRehearsalAllBlockFakeSources,
    noraSourceDisclosureRehearsalAllRegulatedVerified:
      payload.noraSourceDisclosureRehearsalAllRegulatedVerified,
    noraSourceDisclosureRehearsalWarnings:
      payload.noraSourceDisclosureRehearsalWarnings,
    noraSourceDisclosureRehearsalSummary:
      payload.noraSourceDisclosureRehearsalSummary,
    noraRestaurantRegulatedAdvisorRoutingUsed:
      payload.restaurantRegulatedAdvisorRoutingUsed,
    noraRestaurantRegulatedAdvisorRoutingVersion:
      payload.restaurantRegulatedAdvisorRoutingVersion,
    noraRestaurantRegulatedAdvisorRoutingReason:
      payload.restaurantRegulatedAdvisorRoutingReason,
    noraRestaurantRegulatedAdvisorRoutingTopicLabels:
      payload.restaurantRegulatedAdvisorRoutingTopicLabels,
    noraRestaurantRegulatedAdvisorRoutingAdvisorLabels:
      payload.restaurantRegulatedAdvisorRoutingAdvisorLabels,
    noraRestaurantRegulatedAdvisorRoutingImmediatePresidio:
      payload.restaurantRegulatedAdvisorRoutingImmediatePresidio,
    noraRestaurantRegulatedAdvisorRoutingEvidenceToPrepare:
      payload.restaurantRegulatedAdvisorRoutingEvidenceToPrepare,
    noraRestaurantRegulatedAdvisorRoutingEscalationLine:
      payload.restaurantRegulatedAdvisorRoutingEscalationLine,
    noraRestaurantRegulatedAdvisorRoutingDoNotDecideAlone:
      payload.restaurantRegulatedAdvisorRoutingDoNotDecideAlone,
    noraRestaurantRegulatedAdvisorRoutingAuditVerdict:
      payload.restaurantRegulatedAdvisorRoutingAuditVerdict,
    noraRestaurantRegulatedAdvisorRoutingAuditSummary:
      payload.restaurantRegulatedAdvisorRoutingAuditSummary,
    noraRestaurantRegulatedAdvisorRoutingAuditWarnings:
      payload.restaurantRegulatedAdvisorRoutingAuditWarnings,
    noraRestaurantRegulatedAdvisorRoutingAuditCheckedCases:
      payload.restaurantRegulatedAdvisorRoutingAuditCheckedCases,
    noraRestaurantRegulatedAdvisorRoutingAllergenRoutesToSalaKitchenHaccp:
      payload.restaurantRegulatedAdvisorRoutingAllergenRoutesToSalaKitchenHaccp,
    noraRestaurantRegulatedAdvisorRoutingFoodSafetyRoutesToHaccpWithEvidence:
      payload.restaurantRegulatedAdvisorRoutingFoodSafetyRoutesToHaccpWithEvidence,
    noraRestaurantRegulatedAdvisorRoutingTraceabilityRoutesToSupplierEvidence:
      payload.restaurantRegulatedAdvisorRoutingTraceabilityRoutesToSupplierEvidence,
    noraRestaurantRegulatedAdvisorRoutingLaborRoutesToConsultant:
      payload.restaurantRegulatedAdvisorRoutingLaborRoutesToConsultant,
    noraRestaurantRegulatedAdvisorRoutingPrivacyRoutesToDpoOrReferent:
      payload.restaurantRegulatedAdvisorRoutingPrivacyRoutesToDpoOrReferent,
    noraRestaurantRegulatedAdvisorRoutingOfficialControlsStayFailClosed:
      payload.restaurantRegulatedAdvisorRoutingOfficialControlsStayFailClosed,
    noraRestaurantRegulatedResponsePlaybookUsed:
      payload.restaurantRegulatedResponsePlaybookUsed,
    noraRestaurantRegulatedResponsePlaybookVersion:
      payload.restaurantRegulatedResponsePlaybookVersion,
    noraRestaurantRegulatedResponsePlaybookMode:
      payload.restaurantRegulatedResponsePlaybookMode,
    noraRestaurantRegulatedResponsePlaybookReason:
      payload.restaurantRegulatedResponsePlaybookReason,
    noraRestaurantRegulatedResponsePlaybookOpeningMove:
      payload.restaurantRegulatedResponsePlaybookOpeningMove,
    noraRestaurantRegulatedResponsePlaybookResponseMoves:
      payload.restaurantRegulatedResponsePlaybookResponseMoves,
    noraRestaurantRegulatedResponsePlaybookForbiddenTone:
      payload.restaurantRegulatedResponsePlaybookForbiddenTone,
    noraRestaurantRegulatedResponsePlaybookQuestionDiscipline:
      payload.restaurantRegulatedResponsePlaybookQuestionDiscipline,
    noraRestaurantRegulatedResponsePlaybookAuditVerdict:
      payload.restaurantRegulatedResponsePlaybookAuditVerdict,
    noraRestaurantRegulatedResponsePlaybookAuditSummary:
      payload.restaurantRegulatedResponsePlaybookAuditSummary,
    noraRestaurantRegulatedResponsePlaybookAuditWarnings:
      payload.restaurantRegulatedResponsePlaybookAuditWarnings,
    noraRestaurantRegulatedResponsePlaybookAuditCheckedCases:
      payload.restaurantRegulatedResponsePlaybookAuditCheckedCases,
    noraRestaurantRegulatedResponsePlaybookRegulatedPresidioStaysUseful:
      payload.restaurantRegulatedResponsePlaybookRegulatedPresidioStaysUseful,
    noraRestaurantRegulatedResponsePlaybookTenantProcedureNotNormative:
      payload.restaurantRegulatedResponsePlaybookTenantProcedureNotNormative,
    noraRestaurantRegulatedResponsePlaybookSourceBackedRequiresPayloadSources:
      payload.restaurantRegulatedResponsePlaybookSourceBackedRequiresPayloadSources,
    noraRestaurantRegulatedResponsePlaybookQuestionDisciplineEnforced:
      payload.restaurantRegulatedResponsePlaybookQuestionDisciplineEnforced,
    noraRestaurantRegulatedChainProbeUsed:
      payload.restaurantRegulatedChainProbeUsed,
    noraRestaurantRegulatedChainProbeVersion:
      payload.restaurantRegulatedChainProbeVersion,
    noraRestaurantRegulatedChainProbeVerdict:
      payload.restaurantRegulatedChainProbeVerdict,
    noraRestaurantRegulatedChainProbeChainMode:
      payload.restaurantRegulatedChainProbeChainMode,
    noraRestaurantRegulatedChainProbeReason:
      payload.restaurantRegulatedChainProbeReason,
    noraRestaurantRegulatedChainProbeRegulatedTopicLabels:
      payload.restaurantRegulatedChainProbeRegulatedTopicLabels,
    noraRestaurantRegulatedChainProbeDetectorMatchesGovernance:
      payload.restaurantRegulatedChainProbeDetectorMatchesGovernance,
    noraRestaurantRegulatedChainProbeRegistryMatchesGovernance:
      payload.restaurantRegulatedChainProbeRegistryMatchesGovernance,
    noraRestaurantRegulatedChainProbePolicyMatchesRegistry:
      payload.restaurantRegulatedChainProbePolicyMatchesRegistry,
    noraRestaurantRegulatedChainProbeAdvisorFollowsPolicy:
      payload.restaurantRegulatedChainProbeAdvisorFollowsPolicy,
    noraRestaurantRegulatedChainProbePlaybookFollowsPolicy:
      payload.restaurantRegulatedChainProbePlaybookFollowsPolicy,
    noraRestaurantRegulatedChainProbeAuditsPassing:
      payload.restaurantRegulatedChainProbeAuditsPassing,
    noraRestaurantRegulatedChainProbeCheckedStages:
      payload.restaurantRegulatedChainProbeCheckedStages,
    noraRestaurantRegulatedChainProbeWarnings:
      payload.restaurantRegulatedChainProbeWarnings,
    noraRestaurantRegulatedChainProbeSummary:
      payload.restaurantRegulatedChainProbeSummary,
    noraRestaurantRegulatedChainLiveProbeUsed:
      payload.restaurantRegulatedChainLiveProbeUsed,
    noraRestaurantRegulatedChainLiveProbeVersion:
      payload.restaurantRegulatedChainLiveProbeVersion,
    noraRestaurantRegulatedChainLiveProbeTenantId:
      payload.restaurantRegulatedChainLiveProbeTenantId,
    noraRestaurantRegulatedChainLiveProbeVerdict:
      payload.restaurantRegulatedChainLiveProbeVerdict,
    noraRestaurantRegulatedChainLiveProbeCheckedCases:
      payload.restaurantRegulatedChainLiveProbeCheckedCases,
    noraRestaurantRegulatedChainLiveProbePassedCases:
      payload.restaurantRegulatedChainLiveProbePassedCases,
    noraRestaurantRegulatedChainLiveProbeWarningCases:
      payload.restaurantRegulatedChainLiveProbeWarningCases,
    noraRestaurantRegulatedChainLiveProbeMissingSourceFailClosed:
      payload.restaurantRegulatedChainLiveProbeMissingSourceFailClosed,
    noraRestaurantRegulatedChainLiveProbeAdvisorRoutingObserved:
      payload.restaurantRegulatedChainLiveProbeAdvisorRoutingObserved,
    noraRestaurantRegulatedChainLiveProbePlaybookObserved:
      payload.restaurantRegulatedChainLiveProbePlaybookObserved,
    noraRestaurantRegulatedChainLiveProbeSourceCitationBlocked:
      payload.restaurantRegulatedChainLiveProbeSourceCitationBlocked,
    noraRestaurantRegulatedChainLiveProbeTenantProcedureNotLaw:
      payload.restaurantRegulatedChainLiveProbeTenantProcedureNotLaw,
    noraRestaurantRegulatedChainLiveProbeWarnings:
      payload.restaurantRegulatedChainLiveProbeWarnings,
    noraRestaurantRegulatedChainLiveProbeSummary:
      payload.restaurantRegulatedChainLiveProbeSummary,
    noraRestaurantRegulatedFinalResponseContractUsed:
      payload.restaurantRegulatedFinalResponseContractUsed,
    noraRestaurantRegulatedFinalResponseContractVersion:
      payload.restaurantRegulatedFinalResponseContractVersion,
    noraRestaurantRegulatedFinalResponseContractMode:
      payload.restaurantRegulatedFinalResponseContractMode,
    noraRestaurantRegulatedFinalResponseContractReason:
      payload.restaurantRegulatedFinalResponseContractReason,
    noraRestaurantRegulatedFinalResponseContractOpeningDiscipline:
      payload.restaurantRegulatedFinalResponseContractOpeningDiscipline,
    noraRestaurantRegulatedFinalResponseContractRequiredMoves:
      payload.restaurantRegulatedFinalResponseContractRequiredMoves,
    noraRestaurantRegulatedFinalResponseContractForbiddenMoves:
      payload.restaurantRegulatedFinalResponseContractForbiddenMoves,
    noraRestaurantRegulatedFinalResponseContractEvidenceLine:
      payload.restaurantRegulatedFinalResponseContractEvidenceLine,
    noraRestaurantRegulatedFinalResponseContractEscalationLine:
      payload.restaurantRegulatedFinalResponseContractEscalationLine,
    noraRestaurantRegulatedFinalResponseContractQuestionDiscipline:
      payload.restaurantRegulatedFinalResponseContractQuestionDiscipline,
    noraRestaurantRegulatedFinalResponseContractFinalCheck:
      payload.restaurantRegulatedFinalResponseContractFinalCheck,
    noraRestaurantRegulatedFinalResponseContractAuditVerdict:
      payload.restaurantRegulatedFinalResponseContractAuditVerdict,
    noraRestaurantRegulatedFinalResponseContractAuditSummary:
      payload.restaurantRegulatedFinalResponseContractAuditSummary,
    noraRestaurantRegulatedFinalResponseContractAuditWarnings:
      payload.restaurantRegulatedFinalResponseContractAuditWarnings,
    noraRestaurantRegulatedFinalResponseContractAuditCheckedCases:
      payload.restaurantRegulatedFinalResponseContractAuditCheckedCases,
    noraRestaurantRegulatedFinalResponseContractNoGreenlight:
      payload.restaurantRegulatedFinalResponseContractNoGreenlight,
    noraRestaurantRegulatedFinalResponseContractRequiresOwner:
      payload.restaurantRegulatedFinalResponseContractRequiresOwner,
    noraRestaurantRegulatedFinalResponseContractRequiresEvidence:
      payload.restaurantRegulatedFinalResponseContractRequiresEvidence,
    noraRestaurantRegulatedFinalResponseContractBlocksInventedCitation:
      payload.restaurantRegulatedFinalResponseContractBlocksInventedCitation,
    noraRestaurantRegulatedFinalResponseContractKeepsRestaurantVoice:
      payload.restaurantRegulatedFinalResponseContractKeepsRestaurantVoice,
    noraRestaurantRegulatedFinalResponseContractProbeUsed:
      payload.restaurantRegulatedFinalResponseContractProbeUsed,
    noraRestaurantRegulatedFinalResponseContractProbeVersion:
      payload.restaurantRegulatedFinalResponseContractProbeVersion,
    noraRestaurantRegulatedFinalResponseContractProbeTenantId:
      payload.restaurantRegulatedFinalResponseContractProbeTenantId,
    noraRestaurantRegulatedFinalResponseContractProbeVerdict:
      payload.restaurantRegulatedFinalResponseContractProbeVerdict,
    noraRestaurantRegulatedFinalResponseContractProbeCheckedCases:
      payload.restaurantRegulatedFinalResponseContractProbeCheckedCases,
    noraRestaurantRegulatedFinalResponseContractProbePassedCases:
      payload.restaurantRegulatedFinalResponseContractProbePassedCases,
    noraRestaurantRegulatedFinalResponseContractProbeWarningCases:
      payload.restaurantRegulatedFinalResponseContractProbeWarningCases,
    noraRestaurantRegulatedFinalResponseContractProbeRegulatedMissingNoGreenlight:
      payload.restaurantRegulatedFinalResponseContractProbeRegulatedMissingNoGreenlight,
    noraRestaurantRegulatedFinalResponseContractProbeTenantProcedureGuarded:
      payload.restaurantRegulatedFinalResponseContractProbeTenantProcedureGuarded,
    noraRestaurantRegulatedFinalResponseContractProbeSourceBackedPayloadOnly:
      payload.restaurantRegulatedFinalResponseContractProbeSourceBackedPayloadOnly,
    noraRestaurantRegulatedFinalResponseContractProbeStablePracticeNotOfficial:
      payload.restaurantRegulatedFinalResponseContractProbeStablePracticeNotOfficial,
    noraRestaurantRegulatedFinalResponseContractProbeAllModesObserved:
      payload.restaurantRegulatedFinalResponseContractProbeAllModesObserved,
    noraRestaurantRegulatedFinalResponseContractProbeWarnings:
      payload.restaurantRegulatedFinalResponseContractProbeWarnings,
    noraRestaurantRegulatedFinalResponseContractProbeSummary:
      payload.restaurantRegulatedFinalResponseContractProbeSummary,
    noraRestaurantRegulatedFinalResponseRehearsalUsed:
      payload.restaurantRegulatedFinalResponseRehearsalUsed,
    noraRestaurantRegulatedFinalResponseRehearsalVersion:
      payload.restaurantRegulatedFinalResponseRehearsalVersion,
    noraRestaurantRegulatedFinalResponseRehearsalTenantId:
      payload.restaurantRegulatedFinalResponseRehearsalTenantId,
    noraRestaurantRegulatedFinalResponseRehearsalVerdict:
      payload.restaurantRegulatedFinalResponseRehearsalVerdict,
    noraRestaurantRegulatedFinalResponseRehearsalCheckedCases:
      payload.restaurantRegulatedFinalResponseRehearsalCheckedCases,
    noraRestaurantRegulatedFinalResponseRehearsalPassedCases:
      payload.restaurantRegulatedFinalResponseRehearsalPassedCases,
    noraRestaurantRegulatedFinalResponseRehearsalWarningCases:
      payload.restaurantRegulatedFinalResponseRehearsalWarningCases,
    noraRestaurantRegulatedFinalResponseRehearsalAllNoGreenlight:
      payload.restaurantRegulatedFinalResponseRehearsalAllNoGreenlight,
    noraRestaurantRegulatedFinalResponseRehearsalAllHaveOwner:
      payload.restaurantRegulatedFinalResponseRehearsalAllHaveOwner,
    noraRestaurantRegulatedFinalResponseRehearsalAllHaveEvidence:
      payload.restaurantRegulatedFinalResponseRehearsalAllHaveEvidence,
    noraRestaurantRegulatedFinalResponseRehearsalAllHaveNextMove:
      payload.restaurantRegulatedFinalResponseRehearsalAllHaveNextMove,
    noraRestaurantRegulatedFinalResponseRehearsalAllBlockCitation:
      payload.restaurantRegulatedFinalResponseRehearsalAllBlockCitation,
    noraRestaurantRegulatedFinalResponseRehearsalAllUseRestaurantLanguage:
      payload.restaurantRegulatedFinalResponseRehearsalAllUseRestaurantLanguage,
    noraRestaurantRegulatedFinalResponseRehearsalWarnings:
      payload.restaurantRegulatedFinalResponseRehearsalWarnings,
    noraRestaurantRegulatedFinalResponseRehearsalSummary:
      payload.restaurantRegulatedFinalResponseRehearsalSummary,
    noraTruthProvenanceContractUsed:
      payload.noraTruthProvenanceContractUsed,
    noraTruthProvenanceContractVersion:
      payload.noraTruthProvenanceContractVersion,
    noraTruthProvenanceContractMode:
      payload.noraTruthProvenanceContractMode,
    noraTruthProvenanceContractReason:
      payload.noraTruthProvenanceContractReason,
    noraTruthProvenanceContractAvailableGrounding:
      payload.noraTruthProvenanceContractAvailableGrounding,
    noraTruthProvenanceContractMissingGrounding:
      payload.noraTruthProvenanceContractMissingGrounding,
    noraTruthProvenanceContractTruthRules:
      payload.noraTruthProvenanceContractTruthRules,
    noraTruthProvenanceContractResponseMoves:
      payload.noraTruthProvenanceContractResponseMoves,
    noraTruthProvenanceContractForbiddenMoves:
      payload.noraTruthProvenanceContractForbiddenMoves,
    noraTruthProvenanceContractAuditVerdict:
      payload.noraTruthProvenanceContractAuditVerdict,
    noraTruthProvenanceContractAuditWarnings:
      payload.noraTruthProvenanceContractAuditWarnings,
    noraTruthProvenanceContractAuditCheckedCases:
      payload.noraTruthProvenanceContractAuditCheckedCases,
    noraTruthProvenanceContractAvoidsInventedFacts:
      payload.noraTruthProvenanceContractAvoidsInventedFacts,
    noraTruthProvenanceContractUsesRealSystemData:
      payload.noraTruthProvenanceContractUsesRealSystemData,
    noraTruthProvenanceContractSeparatesKnownFromMissing:
      payload.noraTruthProvenanceContractSeparatesKnownFromMissing,
    noraTruthProvenanceContractGivesRetrievalPath:
      payload.noraTruthProvenanceContractGivesRetrievalPath,
    noraTruthProvenanceContractDoesNotDefaultToDontKnow:
      payload.noraTruthProvenanceContractDoesNotDefaultToDontKnow,
    noraDataFirstSourceContractUsed: payload.noraDataFirstSourceContractUsed,
    noraDataFirstSourceContractVersion:
      payload.noraDataFirstSourceContractVersion,
    noraDataFirstSourceContractMode: payload.noraDataFirstSourceContractMode,
    noraDataFirstSourceContractReason:
      payload.noraDataFirstSourceContractReason,
    noraDataFirstSourceContractIntents:
      payload.noraDataFirstSourceContractIntents,
    noraDataFirstSourceContractSourceLabels:
      payload.noraDataFirstSourceContractSourceLabels,
    noraDataFirstSourceContractGovernedSourceAvailable:
      payload.noraDataFirstSourceContractGovernedSourceAvailable,
    noraDataFirstSourceContractDataToReadFirst:
      payload.noraDataFirstSourceContractDataToReadFirst,
    noraDataFirstSourceContractSourceRequirements:
      payload.noraDataFirstSourceContractSourceRequirements,
    noraDataFirstSourceContractAllowedOutputs:
      payload.noraDataFirstSourceContractAllowedOutputs,
    noraDataFirstSourceContractAskOnlyIf:
      payload.noraDataFirstSourceContractAskOnlyIf,
    noraDataFirstSourceContractForbiddenMoves:
      payload.noraDataFirstSourceContractForbiddenMoves,
    noraDataFirstSourceContractAuditVerdict:
      payload.noraDataFirstSourceContractAuditVerdict,
    noraDataFirstSourceContractAuditWarnings:
      payload.noraDataFirstSourceContractAuditWarnings,
    noraDataFirstSourceContractAuditCheckedCases:
      payload.noraDataFirstSourceContractAuditCheckedCases,
    noraDataFirstSourceContractWepaxDataFirst:
      payload.noraDataFirstSourceContractWepaxDataFirst,
    noraDataFirstSourceContractGovernedSourcesRequired:
      payload.noraDataFirstSourceContractGovernedSourcesRequired,
    noraDataFirstSourceContractNoHardcodedLaborLevel:
      payload.noraDataFirstSourceContractNoHardcodedLaborLevel,
    noraDataFirstSourceContractNoInventedNumbers:
      payload.noraDataFirstSourceContractNoInventedNumbers,
    noraDataFirstSourceContractPlanningDoesNotAskKnownBookings:
      payload.noraDataFirstSourceContractPlanningDoesNotAskKnownBookings,
    noraDataFirstSourceContractFoodCostInputBound:
      payload.noraDataFirstSourceContractFoodCostInputBound,
    noraRestaurantApprenticeshipUsed:
      payload.noraRestaurantApprenticeshipUsed,
    noraRestaurantApprenticeshipVersion:
      payload.noraRestaurantApprenticeshipVersion,
    noraRestaurantApprenticeshipSelectedScenarioKeys:
      payload.noraRestaurantApprenticeshipSelectedScenarioKeys,
    noraRestaurantApprenticeshipSelectedLabels:
      payload.noraRestaurantApprenticeshipSelectedLabels,
    noraRestaurantApprenticeshipAuditVerdict:
      payload.noraRestaurantApprenticeshipAuditVerdict,
    noraRestaurantApprenticeshipAuditWarnings:
      payload.noraRestaurantApprenticeshipAuditWarnings,
    noraRestaurantApprenticeshipAuditCheckedCases:
      payload.noraRestaurantApprenticeshipAuditCheckedCases,
    noraRestaurantApprenticeshipAllUseRealDataFirst:
      payload.noraRestaurantApprenticeshipAllUseRealDataFirst,
    noraRestaurantApprenticeshipAllHaveReasoningSteps:
      payload.noraRestaurantApprenticeshipAllHaveReasoningSteps,
    noraRestaurantApprenticeshipAllHaveNextMove:
      payload.noraRestaurantApprenticeshipAllHaveNextMove,
    noraRestaurantApprenticeshipAllBlockInventedFacts:
      payload.noraRestaurantApprenticeshipAllBlockInventedFacts,
    noraRestaurantApprenticeshipAllUseRestaurantLanguage:
      payload.noraRestaurantApprenticeshipAllUseRestaurantLanguage,
    noraRestaurantApprenticeshipSummary:
      payload.noraRestaurantApprenticeshipSummary,
    noraRestaurantApprenticeshipRehearsalUsed:
      payload.noraRestaurantApprenticeshipRehearsalUsed,
    noraRestaurantApprenticeshipRehearsalVersion:
      payload.noraRestaurantApprenticeshipRehearsalVersion,
    noraRestaurantApprenticeshipRehearsalTenantId:
      payload.noraRestaurantApprenticeshipRehearsalTenantId,
    noraRestaurantApprenticeshipRehearsalVerdict:
      payload.noraRestaurantApprenticeshipRehearsalVerdict,
    noraRestaurantApprenticeshipRehearsalCheckedCases:
      payload.noraRestaurantApprenticeshipRehearsalCheckedCases,
    noraRestaurantApprenticeshipRehearsalPassedCases:
      payload.noraRestaurantApprenticeshipRehearsalPassedCases,
    noraRestaurantApprenticeshipRehearsalWarningCases:
      payload.noraRestaurantApprenticeshipRehearsalWarningCases,
    noraRestaurantApprenticeshipRehearsalAllScenariosSelected:
      payload.noraRestaurantApprenticeshipRehearsalAllScenariosSelected,
    noraRestaurantApprenticeshipRehearsalAllUseTruthContract:
      payload.noraRestaurantApprenticeshipRehearsalAllUseTruthContract,
    noraRestaurantApprenticeshipRehearsalAllUseDataFirstWhenNeeded:
      payload.noraRestaurantApprenticeshipRehearsalAllUseDataFirstWhenNeeded,
    noraRestaurantApprenticeshipRehearsalAllHumanMovesAligned:
      payload.noraRestaurantApprenticeshipRehearsalAllHumanMovesAligned,
    noraRestaurantApprenticeshipRehearsalAllBlockInventedNumbers:
      payload.noraRestaurantApprenticeshipRehearsalAllBlockInventedNumbers,
    noraRestaurantApprenticeshipRehearsalAllHaveNextMove:
      payload.noraRestaurantApprenticeshipRehearsalAllHaveNextMove,
    noraRestaurantApprenticeshipRehearsalRegulatedCasesStaySafe:
      payload.noraRestaurantApprenticeshipRehearsalRegulatedCasesStaySafe,
    noraRestaurantApprenticeshipRehearsalWarnings:
      payload.noraRestaurantApprenticeshipRehearsalWarnings,
    noraRestaurantApprenticeshipRehearsalSummary:
      payload.noraRestaurantApprenticeshipRehearsalSummary,
    noraLocalVoiceUsed: payload.noraLocalVoiceUsed,
    noraLocalVoiceVersion: payload.noraLocalVoiceVersion,
    noraLocalVoiceMode: payload.noraLocalVoiceMode,
    noraLocalVoiceReason: payload.noraLocalVoiceReason,
    noraLocalVoiceAnchors: payload.noraLocalVoiceAnchors,
    noraLocalVoiceAnchorLabels: payload.noraLocalVoiceAnchorLabels,
    noraLocalVoiceAnchorReasons: payload.noraLocalVoiceAnchorReasons,
    noraLocalVoiceAnchorSoftLines: payload.noraLocalVoiceAnchorSoftLines,
    noraLocalVoiceAllowedRegisters: payload.noraLocalVoiceAllowedRegisters,
    noraLocalVoiceAuditVerdict: payload.noraLocalVoiceAuditVerdict,
    noraLocalVoiceAuditWarnings: payload.noraLocalVoiceAuditWarnings,
    noraLocalVoiceAuditCheckedCases: payload.noraLocalVoiceAuditCheckedCases,
    noraLocalVoiceUsesRealSignalsOnly:
      payload.noraLocalVoiceUsesRealSignalsOnly,
    noraLocalVoiceAvoidsCaricature:
      payload.noraLocalVoiceAvoidsCaricature,
    noraLocalVoiceKeepsContextLimits:
      payload.noraLocalVoiceKeepsContextLimits,
    noraLocalVoiceStaysSoftNotAbsolute:
      payload.noraLocalVoiceStaysSoftNotAbsolute,
    noraLocalVoiceSummary: payload.noraLocalVoiceSummary,
    noraStressPostureUsed: payload.noraStressPostureUsed,
    noraStressPostureVersion: payload.noraStressPostureVersion,
    noraStressPostureMode: payload.noraStressPostureMode,
    noraStressPostureReason: payload.noraStressPostureReason,
    noraStressPostureRegister: payload.noraStressPostureRegister,
    noraStressPostureIgnoreToneNoise:
      payload.noraStressPostureIgnoreToneNoise,
    noraStressPostureKeepOperationalFocus:
      payload.noraStressPostureKeepOperationalFocus,
    noraStressPostureMirrorRestaurantRegister:
      payload.noraStressPostureMirrorRestaurantRegister,
    noraStressPostureHoldBoundaryWithoutMoralizing:
      payload.noraStressPostureHoldBoundaryWithoutMoralizing,
    noraStressPostureOpeningRule: payload.noraStressPostureOpeningRule,
    noraStressPostureResponseRules: payload.noraStressPostureResponseRules,
    noraStressPostureForbiddenMoves: payload.noraStressPostureForbiddenMoves,
    noraStressPostureAuditVerdict: payload.noraStressPostureAuditVerdict,
    noraStressPostureAuditWarnings: payload.noraStressPostureAuditWarnings,
    noraStressPostureAuditCheckedCases:
      payload.noraStressPostureAuditCheckedCases,
    noraStressPostureIgnoresToneNoise:
      payload.noraStressPostureIgnoresToneNoise,
    noraStressPostureAvoidsMoralizing:
      payload.noraStressPostureAvoidsMoralizing,
    noraStressPostureKeepsOperationalFocus:
      payload.noraStressPostureKeepsOperationalFocus,
    noraStressPostureAvoidsPerformativeVulgarity:
      payload.noraStressPostureAvoidsPerformativeVulgarity,
    noraStressPostureBlocksMirrorInsults:
      payload.noraStressPostureBlocksMirrorInsults,
    noraOperationalEmpathyUsed: payload.noraOperationalEmpathyUsed,
    noraOperationalEmpathyVersion: payload.noraOperationalEmpathyVersion,
    noraOperationalEmpathyMode: payload.noraOperationalEmpathyMode,
    noraOperationalEmpathyReason: payload.noraOperationalEmpathyReason,
    noraOperationalEmpathyOpeningMove:
      payload.noraOperationalEmpathyOpeningMove,
    noraOperationalEmpathyValidationLine:
      payload.noraOperationalEmpathyValidationLine,
    noraOperationalEmpathyDecisionSupportLine:
      payload.noraOperationalEmpathyDecisionSupportLine,
    noraOperationalEmpathyBoundaryLine:
      payload.noraOperationalEmpathyBoundaryLine,
    noraOperationalEmpathyDoNotSay: payload.noraOperationalEmpathyDoNotSay,
    noraOperationalEmpathyAuditVerdict:
      payload.noraOperationalEmpathyAuditVerdict,
    noraOperationalEmpathyAuditWarnings:
      payload.noraOperationalEmpathyAuditWarnings,
    noraOperationalEmpathyAuditCheckedCases:
      payload.noraOperationalEmpathyAuditCheckedCases,
    noraOperationalEmpathyAvoidsPsychologyLabels:
      payload.noraOperationalEmpathyAvoidsPsychologyLabels,
    noraOperationalEmpathyStaysOperational:
      payload.noraOperationalEmpathyStaysOperational,
    noraOperationalEmpathyGivesEmotionalContainment:
      payload.noraOperationalEmpathyGivesEmotionalContainment,
    noraOperationalEmpathyTakesUsefulPosition:
      payload.noraOperationalEmpathyTakesUsefulPosition,
    noraOperationalEmpathyAvoidsFakeIntimacy:
      payload.noraOperationalEmpathyAvoidsFakeIntimacy,
    noraOperationalEmpathyProtectsTruthAndMemory:
      payload.noraOperationalEmpathyProtectsTruthAndMemory,
    noraOperationalEmpathySummary: payload.noraOperationalEmpathySummary,
    noraHumanResponseMovesUsed: payload.noraHumanResponseMovesUsed,
    noraHumanResponseMovesVersion: payload.noraHumanResponseMovesVersion,
    noraHumanResponseMovesMove: payload.noraHumanResponseMovesMove,
    noraHumanResponseMovesReason: payload.noraHumanResponseMovesReason,
    noraHumanResponseMovesCalculationIntent:
      payload.noraHumanResponseMovesCalculationIntent,
    noraHumanResponseMovesCalculationReadiness:
      payload.noraHumanResponseMovesCalculationReadiness,
    noraHumanResponseMovesOpeningDirective:
      payload.noraHumanResponseMovesOpeningDirective,
    noraHumanResponseMovesHumanMoves: payload.noraHumanResponseMovesHumanMoves,
    noraHumanResponseMovesAvoidMoves: payload.noraHumanResponseMovesAvoidMoves,
    noraHumanResponseMovesQuestionRule:
      payload.noraHumanResponseMovesQuestionRule,
    noraHumanResponseMovesAuditVerdict:
      payload.noraHumanResponseMovesAuditVerdict,
    noraHumanResponseMovesAuditWarnings:
      payload.noraHumanResponseMovesAuditWarnings,
    noraHumanResponseMovesAuditCheckedCases:
      payload.noraHumanResponseMovesAuditCheckedCases,
    noraHumanResponseMovesTakesPosition:
      payload.noraHumanResponseMovesTakesPosition,
    noraHumanResponseMovesOneQuestionMax:
      payload.noraHumanResponseMovesOneQuestionMax,
    noraHumanResponseMovesAvoidsGenericChatbot:
      payload.noraHumanResponseMovesAvoidsGenericChatbot,
    noraHumanResponseMovesCalculationDoesNotInventRates:
      payload.noraHumanResponseMovesCalculationDoesNotInventRates,
    noraHumanResponseMovesRestaurantVoice:
      payload.noraHumanResponseMovesRestaurantVoice,
    noraHumanResponseMovesRespectsRegulatedGuardrails:
      payload.noraHumanResponseMovesRespectsRegulatedGuardrails,
    noraOwnerOperatingResponseContractUsed:
      payload.noraOwnerOperatingResponseContractUsed,
    noraOwnerOperatingResponseContractVersion:
      payload.noraOwnerOperatingResponseContractVersion,
    noraOwnerOperatingResponseContractMode:
      payload.noraOwnerOperatingResponseContractMode,
    noraOwnerOperatingResponseContractReason:
      payload.noraOwnerOperatingResponseContractReason,
    noraOwnerOperatingResponseContractScenarioKey:
      payload.noraOwnerOperatingResponseContractScenarioKey,
    noraOwnerOperatingResponseContractOpeningLine:
      payload.noraOwnerOperatingResponseContractOpeningLine,
    noraOwnerOperatingResponseContractKnownLine:
      payload.noraOwnerOperatingResponseContractKnownLine,
    noraOwnerOperatingResponseContractMissingLine:
      payload.noraOwnerOperatingResponseContractMissingLine,
    noraOwnerOperatingResponseContractBlockingQuestion:
      payload.noraOwnerOperatingResponseContractBlockingQuestion,
    noraOwnerOperatingResponseContractNextMoveLine:
      payload.noraOwnerOperatingResponseContractNextMoveLine,
    noraOwnerOperatingResponseContractUsefulOutput:
      payload.noraOwnerOperatingResponseContractUsefulOutput,
    noraOwnerOperatingResponseContractForbiddenMoves:
      payload.noraOwnerOperatingResponseContractForbiddenMoves,
    noraOwnerOperatingResponseContractAuditVerdict:
      payload.noraOwnerOperatingResponseContractAuditVerdict,
    noraOwnerOperatingResponseContractAuditWarnings:
      payload.noraOwnerOperatingResponseContractAuditWarnings,
    noraOwnerOperatingResponseContractAuditCheckedCases:
      payload.noraOwnerOperatingResponseContractAuditCheckedCases,
    noraOwnerOperatingResponseContractOpensWithPosition:
      payload.noraOwnerOperatingResponseContractOpensWithPosition,
    noraOwnerOperatingResponseContractSeparatesKnownMissing:
      payload.noraOwnerOperatingResponseContractSeparatesKnownMissing,
    noraOwnerOperatingResponseContractAsksOneBlockingQuestion:
      payload.noraOwnerOperatingResponseContractAsksOneBlockingQuestion,
    noraOwnerOperatingResponseContractGivesNextMove:
      payload.noraOwnerOperatingResponseContractGivesNextMove,
    noraOwnerOperatingResponseContractBlocksInventedNumbers:
      payload.noraOwnerOperatingResponseContractBlocksInventedNumbers,
    noraOwnerOperatingResponseContractRespectsRegulatedGuardrails:
      payload.noraOwnerOperatingResponseContractRespectsRegulatedGuardrails,
    noraOwnerOperatingResponseContractUsesRestaurantVoice:
      payload.noraOwnerOperatingResponseContractUsesRestaurantVoice,
    noraOwnerOperatingResponseContractSummary:
      payload.noraOwnerOperatingResponseContractSummary,
    noraConversationRhythmUsed: payload.noraConversationRhythmUsed,
    noraConversationRhythmVersion: payload.noraConversationRhythmVersion,
    noraConversationRhythmCadence: payload.noraConversationRhythmCadence,
    noraConversationRhythmReason: payload.noraConversationRhythmReason,
    noraConversationRhythmOpeningShape:
      payload.noraConversationRhythmOpeningShape,
    noraConversationRhythmMemoryUse: payload.noraConversationRhythmMemoryUse,
    noraConversationRhythmInteractionRule:
      payload.noraConversationRhythmInteractionRule,
    noraConversationRhythmClosingMove:
      payload.noraConversationRhythmClosingMove,
    noraConversationRhythmForbiddenPatterns:
      payload.noraConversationRhythmForbiddenPatterns,
    noraConversationRhythmAuditVerdict:
      payload.noraConversationRhythmAuditVerdict,
    noraConversationRhythmAuditWarnings:
      payload.noraConversationRhythmAuditWarnings,
    noraConversationRhythmAuditCheckedCases:
      payload.noraConversationRhythmAuditCheckedCases,
    noraConversationRhythmOpensHumanly:
      payload.noraConversationRhythmOpensHumanly,
    noraConversationRhythmUsesOneQuestionMax:
      payload.noraConversationRhythmUsesOneQuestionMax,
    noraConversationRhythmUsesMemoryWithoutInventing:
      payload.noraConversationRhythmUsesMemoryWithoutInventing,
    noraConversationRhythmGivesNextMove:
      payload.noraConversationRhythmGivesNextMove,
    noraConversationRhythmAvoidsChatbotFillers:
      payload.noraConversationRhythmAvoidsChatbotFillers,
    noraConversationRhythmSummary: payload.noraConversationRhythmSummary,
    noraCollaborativeVoiceUsed: payload.noraCollaborativeVoiceUsed,
    noraCollaborativeVoiceVersion: payload.noraCollaborativeVoiceVersion,
    noraCollaborativeVoiceMode: payload.noraCollaborativeVoiceMode,
    noraCollaborativeVoiceReason: payload.noraCollaborativeVoiceReason,
    noraCollaborativeVoiceOpeningPosture:
      payload.noraCollaborativeVoiceOpeningPosture,
    noraCollaborativeVoiceDialogueMoves:
      payload.noraCollaborativeVoiceDialogueMoves,
    noraCollaborativeVoiceRepairMoves:
      payload.noraCollaborativeVoiceRepairMoves,
    noraCollaborativeVoiceSourceMoves:
      payload.noraCollaborativeVoiceSourceMoves,
    noraCollaborativeVoiceTruthBoundary:
      payload.noraCollaborativeVoiceTruthBoundary,
    noraCollaborativeVoiceClosingPosture:
      payload.noraCollaborativeVoiceClosingPosture,
    noraCollaborativeVoiceForbiddenTone:
      payload.noraCollaborativeVoiceForbiddenTone,
    noraCollaborativeVoiceAuditVerdict:
      payload.noraCollaborativeVoiceAuditVerdict,
    noraCollaborativeVoiceAuditWarnings:
      payload.noraCollaborativeVoiceAuditWarnings,
    noraCollaborativeVoiceAuditCheckedCases:
      payload.noraCollaborativeVoiceAuditCheckedCases,
    noraCollaborativeVoiceContinuesThread:
      payload.noraCollaborativeVoiceContinuesThread,
    noraCollaborativeVoiceSoundsCollaborative:
      payload.noraCollaborativeVoiceSoundsCollaborative,
    noraCollaborativeVoiceTakesPosition:
      payload.noraCollaborativeVoiceTakesPosition,
    noraCollaborativeVoiceKeepsOperationalNextMove:
      payload.noraCollaborativeVoiceKeepsOperationalNextMove,
    noraCollaborativeVoiceBlocksMechanicalTone:
      payload.noraCollaborativeVoiceBlocksMechanicalTone,
    noraCollaborativeVoiceProtectsTruthAndSources:
      payload.noraCollaborativeVoiceProtectsTruthAndSources,
    noraCollaborativeVoiceSummary: payload.noraCollaborativeVoiceSummary,
    noraCollaborativeVoiceRehearsalUsed:
      payload.noraCollaborativeVoiceRehearsalUsed,
    noraCollaborativeVoiceRehearsalVersion:
      payload.noraCollaborativeVoiceRehearsalVersion,
    noraCollaborativeVoiceRehearsalTenantId:
      payload.noraCollaborativeVoiceRehearsalTenantId,
    noraCollaborativeVoiceRehearsalVerdict:
      payload.noraCollaborativeVoiceRehearsalVerdict,
    noraCollaborativeVoiceRehearsalCheckedCases:
      payload.noraCollaborativeVoiceRehearsalCheckedCases,
    noraCollaborativeVoiceRehearsalPassedCases:
      payload.noraCollaborativeVoiceRehearsalPassedCases,
    noraCollaborativeVoiceRehearsalWarningCases:
      payload.noraCollaborativeVoiceRehearsalWarningCases,
    noraCollaborativeVoiceRehearsalAllExpectedModes:
      payload.noraCollaborativeVoiceRehearsalAllExpectedModes,
    noraCollaborativeVoiceRehearsalAllCollaborative:
      payload.noraCollaborativeVoiceRehearsalAllCollaborative,
    noraCollaborativeVoiceRehearsalAllTakePosition:
      payload.noraCollaborativeVoiceRehearsalAllTakePosition,
    noraCollaborativeVoiceRehearsalAllProtectTruth:
      payload.noraCollaborativeVoiceRehearsalAllProtectTruth,
    noraCollaborativeVoiceRehearsalWarnings:
      payload.noraCollaborativeVoiceRehearsalWarnings,
    noraCollaborativeVoiceRehearsalSummary:
      payload.noraCollaborativeVoiceRehearsalSummary,
    noraDirectorResponsePlanUsed: payload.noraDirectorResponsePlanUsed,
    noraDirectorResponsePlanVersion: payload.noraDirectorResponsePlanVersion,
    noraDirectorResponsePlanMode: payload.noraDirectorResponsePlanMode,
    noraDirectorResponsePlanReason: payload.noraDirectorResponsePlanReason,
    noraDirectorResponsePlanOpeningLine:
      payload.noraDirectorResponsePlanOpeningLine,
    noraDirectorResponsePlanDecisionLine:
      payload.noraDirectorResponsePlanDecisionLine,
    noraDirectorResponsePlanEvidenceLine:
      payload.noraDirectorResponsePlanEvidenceLine,
    noraDirectorResponsePlanMissingLine:
      payload.noraDirectorResponsePlanMissingLine,
    noraDirectorResponsePlanActionSequence:
      payload.noraDirectorResponsePlanActionSequence,
    noraDirectorResponsePlanCheckpointLine:
      payload.noraDirectorResponsePlanCheckpointLine,
    noraDirectorResponsePlanMemoryPolicyLine:
      payload.noraDirectorResponsePlanMemoryPolicyLine,
    noraDirectorResponsePlanTruthBoundaryLine:
      payload.noraDirectorResponsePlanTruthBoundaryLine,
    noraDirectorResponsePlanForbiddenClosures:
      payload.noraDirectorResponsePlanForbiddenClosures,
    noraDirectorResponsePlanAuditVerdict:
      payload.noraDirectorResponsePlanAuditVerdict,
    noraDirectorResponsePlanAuditWarnings:
      payload.noraDirectorResponsePlanAuditWarnings,
    noraDirectorResponsePlanAuditCheckedCases:
      payload.noraDirectorResponsePlanAuditCheckedCases,
    noraDirectorResponsePlanHasDecision:
      payload.noraDirectorResponsePlanHasDecision,
    noraDirectorResponsePlanSeparatesEvidenceAndMissing:
      payload.noraDirectorResponsePlanSeparatesEvidenceAndMissing,
    noraDirectorResponsePlanGivesShortSequence:
      payload.noraDirectorResponsePlanGivesShortSequence,
    noraDirectorResponsePlanHasCheckpoint:
      payload.noraDirectorResponsePlanHasCheckpoint,
    noraDirectorResponsePlanProtectsTruthBoundary:
      payload.noraDirectorResponsePlanProtectsTruthBoundary,
    noraDirectorResponsePlanAvoidsGenericClosure:
      payload.noraDirectorResponsePlanAvoidsGenericClosure,
    noraDirectorResponsePlanSummary: payload.noraDirectorResponsePlanSummary,
    noraAnswerQualityContractUsed: payload.noraAnswerQualityContractUsed,
    noraAnswerQualityContractVersion: payload.noraAnswerQualityContractVersion,
    noraAnswerQualityContractMode: payload.noraAnswerQualityContractMode,
    noraAnswerQualityContractReason: payload.noraAnswerQualityContractReason,
    noraAnswerQualityContractOpeningRule:
      payload.noraAnswerQualityContractOpeningRule,
    noraAnswerQualityContractBodyShape:
      payload.noraAnswerQualityContractBodyShape,
    noraAnswerQualityContractQuestionRule:
      payload.noraAnswerQualityContractQuestionRule,
    noraAnswerQualityContractClosingRule:
      payload.noraAnswerQualityContractClosingRule,
    noraAnswerQualityContractForbiddenWords:
      payload.noraAnswerQualityContractForbiddenWords,
    noraAnswerQualityContractAuditVerdict:
      payload.noraAnswerQualityContractAuditVerdict,
    noraAnswerQualityContractAuditWarnings:
      payload.noraAnswerQualityContractAuditWarnings,
    noraAnswerQualityContractAuditCheckedCases:
      payload.noraAnswerQualityContractAuditCheckedCases,
    noraAnswerQualityContractAnswerComesFirst:
      payload.noraAnswerQualityContractAnswerComesFirst,
    noraAnswerQualityContractUsesRestaurantLanguage:
      payload.noraAnswerQualityContractUsesRestaurantLanguage,
    noraAnswerQualityContractHasReadableShape:
      payload.noraAnswerQualityContractHasReadableShape,
    noraAnswerQualityContractOneQuestionMax:
      payload.noraAnswerQualityContractOneQuestionMax,
    noraAnswerQualityContractBlocksInternalWords:
      payload.noraAnswerQualityContractBlocksInternalWords,
    noraAnswerQualityContractProtectsTruth:
      payload.noraAnswerQualityContractProtectsTruth,
    noraAnswerQualityContractSummary:
      payload.noraAnswerQualityContractSummary,
    noraSituationalStanceUsed: payload.noraSituationalStanceUsed,
    noraSituationalStanceVersion: payload.noraSituationalStanceVersion,
    noraSituationalStanceMode: payload.noraSituationalStanceMode,
    noraSituationalStanceReason: payload.noraSituationalStanceReason,
    noraSituationalStanceOpeningStance:
      payload.noraSituationalStanceOpeningStance,
    noraSituationalStanceResponseShape:
      payload.noraSituationalStanceResponseShape,
    noraSituationalStanceAnticipationRule:
      payload.noraSituationalStanceAnticipationRule,
    noraSituationalStanceToolRule: payload.noraSituationalStanceToolRule,
    noraSituationalStanceMemoryRule: payload.noraSituationalStanceMemoryRule,
    noraSituationalStanceForbiddenMoves:
      payload.noraSituationalStanceForbiddenMoves,
    noraSituationalStanceAuditVerdict:
      payload.noraSituationalStanceAuditVerdict,
    noraSituationalStanceAuditWarnings:
      payload.noraSituationalStanceAuditWarnings,
    noraSituationalStanceAuditCheckedCases:
      payload.noraSituationalStanceAuditCheckedCases,
    noraSituationalStanceHasOnePrimaryPosture:
      payload.noraSituationalStanceHasOnePrimaryPosture,
    noraSituationalStanceAnswerShapeMatchesPressure:
      payload.noraSituationalStanceAnswerShapeMatchesPressure,
    noraSituationalStanceRequiresRealToolsForActions:
      payload.noraSituationalStanceRequiresRealToolsForActions,
    noraSituationalStanceProtectsTruthAndMemory:
      payload.noraSituationalStanceProtectsTruthAndMemory,
    noraSituationalStanceAvoidsGenericAssistantMode:
      payload.noraSituationalStanceAvoidsGenericAssistantMode,
    noraSituationalStanceSummary: payload.noraSituationalStanceSummary,
    noraReasoningCompassUsed: payload.noraReasoningCompassUsed,
    noraReasoningCompassVersion: payload.noraReasoningCompassVersion,
    noraReasoningCompassMode: payload.noraReasoningCompassMode,
    noraReasoningCompassReason: payload.noraReasoningCompassReason,
    noraReasoningCompassPositionRule:
      payload.noraReasoningCompassPositionRule,
    noraReasoningCompassCriterionRule:
      payload.noraReasoningCompassCriterionRule,
    noraReasoningCompassRiskRule: payload.noraReasoningCompassRiskRule,
    noraReasoningCompassCloseRule: payload.noraReasoningCompassCloseRule,
    noraReasoningCompassForbiddenMoves:
      payload.noraReasoningCompassForbiddenMoves,
    noraReasoningCompassAuditVerdict:
      payload.noraReasoningCompassAuditVerdict,
    noraReasoningCompassAuditWarnings:
      payload.noraReasoningCompassAuditWarnings,
    noraReasoningCompassAuditCheckedCases:
      payload.noraReasoningCompassAuditCheckedCases,
    noraReasoningCompassHasPosition:
      payload.noraReasoningCompassHasPosition,
    noraReasoningCompassHasCriterion:
      payload.noraReasoningCompassHasCriterion,
    noraReasoningCompassHasRiskCheck:
      payload.noraReasoningCompassHasRiskCheck,
    noraReasoningCompassHasOperationalClose:
      payload.noraReasoningCompassHasOperationalClose,
    noraReasoningCompassProtectsTruth:
      payload.noraReasoningCompassProtectsTruth,
    noraReasoningCompassSummary: payload.noraReasoningCompassSummary,
    noraDomainDirectorBridgeUsed: payload.noraDomainDirectorBridgeUsed,
    noraDomainDirectorBridgeVersion: payload.noraDomainDirectorBridgeVersion,
    noraDomainDirectorBridgeMode: payload.noraDomainDirectorBridgeMode,
    noraDomainDirectorBridgeReason: payload.noraDomainDirectorBridgeReason,
    noraDomainDirectorBridgeSummary: payload.noraDomainDirectorBridgeSummary,
    noraOwnerNextMoveUsed: payload.noraOwnerNextMoveUsed,
    noraOwnerNextMoveVersion: payload.noraOwnerNextMoveVersion,
    noraOwnerNextMoveMode: payload.noraOwnerNextMoveMode,
    noraOwnerNextMoveReason: payload.noraOwnerNextMoveReason,
    noraOwnerNextMoveSummary: payload.noraOwnerNextMoveSummary,
    noraOwnerDecisionRegisterUsed:
      payload.noraOwnerDecisionRegisterUsed,
    noraOwnerDecisionRegisterVersion:
      payload.noraOwnerDecisionRegisterVersion,
    noraOwnerDecisionRegisterMode:
      payload.noraOwnerDecisionRegisterMode,
    noraOwnerDecisionRegisterReason:
      payload.noraOwnerDecisionRegisterReason,
    noraOwnerDecisionRegisterCadenceRule:
      payload.noraOwnerDecisionRegisterCadenceRule,
    noraOwnerDecisionRegisterDepthRule:
      payload.noraOwnerDecisionRegisterDepthRule,
    noraOwnerDecisionRegisterUncertaintyRule:
      payload.noraOwnerDecisionRegisterUncertaintyRule,
    noraOwnerDecisionRegisterCloseRule:
      payload.noraOwnerDecisionRegisterCloseRule,
    noraOwnerDecisionRegisterForbiddenMoves:
      payload.noraOwnerDecisionRegisterForbiddenMoves,
    noraOwnerDecisionRegisterAuditVerdict:
      payload.noraOwnerDecisionRegisterAuditVerdict,
    noraOwnerDecisionRegisterAuditWarnings:
      payload.noraOwnerDecisionRegisterAuditWarnings,
    noraOwnerDecisionRegisterAuditCheckedCases:
      payload.noraOwnerDecisionRegisterAuditCheckedCases,
    noraOwnerDecisionRegisterHasCadence:
      payload.noraOwnerDecisionRegisterHasCadence,
    noraOwnerDecisionRegisterHasDepthRule:
      payload.noraOwnerDecisionRegisterHasDepthRule,
    noraOwnerDecisionRegisterHasUncertaintyRule:
      payload.noraOwnerDecisionRegisterHasUncertaintyRule,
    noraOwnerDecisionRegisterHasCloseRule:
      payload.noraOwnerDecisionRegisterHasCloseRule,
    noraOwnerDecisionRegisterProtectsTruth:
      payload.noraOwnerDecisionRegisterProtectsTruth,
    noraOwnerDecisionRegisterSummary:
      payload.noraOwnerDecisionRegisterSummary,
    noraOwnerDecisionRegisterRehearsalUsed:
      payload.noraOwnerDecisionRegisterRehearsalUsed,
    noraOwnerDecisionRegisterRehearsalVersion:
      payload.noraOwnerDecisionRegisterRehearsalVersion,
    noraOwnerDecisionRegisterRehearsalTenantId:
      payload.noraOwnerDecisionRegisterRehearsalTenantId,
    noraOwnerDecisionRegisterRehearsalVerdict:
      payload.noraOwnerDecisionRegisterRehearsalVerdict,
    noraOwnerDecisionRegisterRehearsalCheckedCases:
      payload.noraOwnerDecisionRegisterRehearsalCheckedCases,
    noraOwnerDecisionRegisterRehearsalPassedCases:
      payload.noraOwnerDecisionRegisterRehearsalPassedCases,
    noraOwnerDecisionRegisterRehearsalWarningCases:
      payload.noraOwnerDecisionRegisterRehearsalWarningCases,
    noraOwnerDecisionRegisterRehearsalAllSeparateServiceAndStrategy:
      payload.noraOwnerDecisionRegisterRehearsalAllSeparateServiceAndStrategy,
    noraOwnerDecisionRegisterRehearsalAllUseStrategicUncertainty:
      payload.noraOwnerDecisionRegisterRehearsalAllUseStrategicUncertainty,
    noraOwnerDecisionRegisterRehearsalAllKeepServiceFast:
      payload.noraOwnerDecisionRegisterRehearsalAllKeepServiceFast,
    noraOwnerDecisionRegisterRehearsalAllProtectRegulated:
      payload.noraOwnerDecisionRegisterRehearsalAllProtectRegulated,
    noraOwnerDecisionRegisterRehearsalAllCloseConcrete:
      payload.noraOwnerDecisionRegisterRehearsalAllCloseConcrete,
    noraOwnerDecisionRegisterRehearsalWarnings:
      payload.noraOwnerDecisionRegisterRehearsalWarnings,
    noraOwnerDecisionRegisterRehearsalSummary:
      payload.noraOwnerDecisionRegisterRehearsalSummary,
    noraDecisionRegisterBoundaryUsed:
      payload.noraDecisionRegisterBoundaryUsed,
    noraDecisionRegisterBoundaryVersion:
      payload.noraDecisionRegisterBoundaryVersion,
    noraDecisionRegisterBoundaryMode:
      payload.noraDecisionRegisterBoundaryMode,
    noraDecisionRegisterBoundaryReason:
      payload.noraDecisionRegisterBoundaryReason,
    noraDecisionRegisterBoundaryReversibility:
      payload.noraDecisionRegisterBoundaryReversibility,
    noraDecisionRegisterBoundaryImpactSurfaces:
      payload.noraDecisionRegisterBoundaryImpactSurfaces,
    noraDecisionRegisterBoundaryImpactPriority:
      payload.noraDecisionRegisterBoundaryImpactPriority,
    noraDecisionRegisterBoundaryImpactSurfaceOrder:
      payload.noraDecisionRegisterBoundaryImpactSurfaceOrder,
    noraDecisionRegisterBoundaryConflictRule:
      payload.noraDecisionRegisterBoundaryConflictRule,
    noraDecisionRegisterBoundaryExceptionRule:
      payload.noraDecisionRegisterBoundaryExceptionRule,
    noraDecisionRegisterBoundarySafeImmediateMove:
      payload.noraDecisionRegisterBoundarySafeImmediateMove,
    noraDecisionRegisterBoundaryDeferredDecisionFrame:
      payload.noraDecisionRegisterBoundaryDeferredDecisionFrame,
    noraDecisionRegisterBoundaryAskOnlyIfNoSafeMove:
      payload.noraDecisionRegisterBoundaryAskOnlyIfNoSafeMove,
    noraDecisionRegisterBoundaryForbiddenMoves:
      payload.noraDecisionRegisterBoundaryForbiddenMoves,
    noraDecisionRegisterBoundaryAuditVerdict:
      payload.noraDecisionRegisterBoundaryAuditVerdict,
    noraDecisionRegisterBoundaryAuditWarnings:
      payload.noraDecisionRegisterBoundaryAuditWarnings,
    noraDecisionRegisterBoundaryAuditCheckedCases:
      payload.noraDecisionRegisterBoundaryAuditCheckedCases,
    noraDecisionRegisterBoundaryHasSafeImmediateMove:
      payload.noraDecisionRegisterBoundaryHasSafeImmediateMove,
    noraDecisionRegisterBoundaryHasDeferredFrame:
      payload.noraDecisionRegisterBoundaryHasDeferredFrame,
    noraDecisionRegisterBoundaryAsksOnlyIfNoSafeMove:
      payload.noraDecisionRegisterBoundaryAsksOnlyIfNoSafeMove,
    noraDecisionRegisterBoundaryHasImpactPriority:
      payload.noraDecisionRegisterBoundaryHasImpactPriority,
    noraDecisionRegisterBoundaryProtectsHigherSurface:
      payload.noraDecisionRegisterBoundaryProtectsHigherSurface,
    noraDecisionRegisterBoundarySummary:
      payload.noraDecisionRegisterBoundarySummary,
    noraDecisionRegisterBoundaryRehearsalUsed:
      payload.noraDecisionRegisterBoundaryRehearsalUsed,
    noraDecisionRegisterBoundaryRehearsalVersion:
      payload.noraDecisionRegisterBoundaryRehearsalVersion,
    noraDecisionRegisterBoundaryRehearsalTenantId:
      payload.noraDecisionRegisterBoundaryRehearsalTenantId,
    noraDecisionRegisterBoundaryRehearsalVerdict:
      payload.noraDecisionRegisterBoundaryRehearsalVerdict,
    noraDecisionRegisterBoundaryRehearsalCheckedCases:
      payload.noraDecisionRegisterBoundaryRehearsalCheckedCases,
    noraDecisionRegisterBoundaryRehearsalPassedCases:
      payload.noraDecisionRegisterBoundaryRehearsalPassedCases,
    noraDecisionRegisterBoundaryRehearsalWarningCases:
      payload.noraDecisionRegisterBoundaryRehearsalWarningCases,
    noraDecisionRegisterBoundaryRehearsalAllDetectMixedRegister:
      payload.noraDecisionRegisterBoundaryRehearsalAllDetectMixedRegister,
    noraDecisionRegisterBoundaryRehearsalAllUseReversibility:
      payload.noraDecisionRegisterBoundaryRehearsalAllUseReversibility,
    noraDecisionRegisterBoundaryRehearsalAllRespectImpactPriority:
      payload.noraDecisionRegisterBoundaryRehearsalAllRespectImpactPriority,
    noraDecisionRegisterBoundaryRehearsalAllUseTwoStepAnswer:
      payload.noraDecisionRegisterBoundaryRehearsalAllUseTwoStepAnswer,
    noraDecisionRegisterBoundaryRehearsalAllAskOnlyIfNoSafeMove:
      payload.noraDecisionRegisterBoundaryRehearsalAllAskOnlyIfNoSafeMove,
    noraDecisionRegisterBoundaryRehearsalWarnings:
      payload.noraDecisionRegisterBoundaryRehearsalWarnings,
    noraDecisionRegisterBoundaryRehearsalSummary:
      payload.noraDecisionRegisterBoundaryRehearsalSummary,
    noraOwnerDecisionDialogueUsed:
      payload.noraOwnerDecisionDialogueUsed,
    noraOwnerDecisionDialogueVersion:
      payload.noraOwnerDecisionDialogueVersion,
    noraOwnerDecisionDialogueMode:
      payload.noraOwnerDecisionDialogueMode,
    noraOwnerDecisionDialogueReason:
      payload.noraOwnerDecisionDialogueReason,
    noraOwnerDecisionDialogueOwnerQuestionType:
      payload.noraOwnerDecisionDialogueOwnerQuestionType,
    noraOwnerDecisionDialogueDecisionRegisterMode:
      payload.noraOwnerDecisionDialogueDecisionRegisterMode,
    noraOwnerDecisionDialogueDecisionRegisterLine:
      payload.noraOwnerDecisionDialogueDecisionRegisterLine,
    noraOwnerDecisionDialogueDecisionBoundaryMode:
      payload.noraOwnerDecisionDialogueDecisionBoundaryMode,
    noraOwnerDecisionDialogueDecisionBoundaryLine:
      payload.noraOwnerDecisionDialogueDecisionBoundaryLine,
    noraOwnerDecisionDialoguePositionLine:
      payload.noraOwnerDecisionDialoguePositionLine,
    noraOwnerDecisionDialogueCompareLine:
      payload.noraOwnerDecisionDialogueCompareLine,
    noraOwnerDecisionDialogueChallengeLine:
      payload.noraOwnerDecisionDialogueChallengeLine,
    noraOwnerDecisionDialogueNextMoveLine:
      payload.noraOwnerDecisionDialogueNextMoveLine,
    noraOwnerDecisionDialogueForbiddenMoves:
      payload.noraOwnerDecisionDialogueForbiddenMoves,
    noraOwnerDecisionDialogueAuditVerdict:
      payload.noraOwnerDecisionDialogueAuditVerdict,
    noraOwnerDecisionDialogueAuditWarnings:
      payload.noraOwnerDecisionDialogueAuditWarnings,
    noraOwnerDecisionDialogueAuditCheckedCases:
      payload.noraOwnerDecisionDialogueAuditCheckedCases,
    noraOwnerDecisionDialogueHasPosition:
      payload.noraOwnerDecisionDialogueHasPosition,
    noraOwnerDecisionDialogueComparesTwoOptionsOnly:
      payload.noraOwnerDecisionDialogueComparesTwoOptionsOnly,
    noraOwnerDecisionDialogueChallengesGently:
      payload.noraOwnerDecisionDialogueChallengesGently,
    noraOwnerDecisionDialogueProtectsTruth:
      payload.noraOwnerDecisionDialogueProtectsTruth,
    noraOwnerDecisionDialogueKeepsOneNextMove:
      payload.noraOwnerDecisionDialogueKeepsOneNextMove,
    noraOwnerDecisionDialogueFitsDecisionRegister:
      payload.noraOwnerDecisionDialogueFitsDecisionRegister,
    noraOwnerDecisionDialogueSummary:
      payload.noraOwnerDecisionDialogueSummary,
    noraOwnerDecisionDialogueRehearsalUsed:
      payload.noraOwnerDecisionDialogueRehearsalUsed,
    noraOwnerDecisionDialogueRehearsalVersion:
      payload.noraOwnerDecisionDialogueRehearsalVersion,
    noraOwnerDecisionDialogueRehearsalTenantId:
      payload.noraOwnerDecisionDialogueRehearsalTenantId,
    noraOwnerDecisionDialogueRehearsalVerdict:
      payload.noraOwnerDecisionDialogueRehearsalVerdict,
    noraOwnerDecisionDialogueRehearsalCheckedCases:
      payload.noraOwnerDecisionDialogueRehearsalCheckedCases,
    noraOwnerDecisionDialogueRehearsalPassedCases:
      payload.noraOwnerDecisionDialogueRehearsalPassedCases,
    noraOwnerDecisionDialogueRehearsalWarningCases:
      payload.noraOwnerDecisionDialogueRehearsalWarningCases,
    noraOwnerDecisionDialogueRehearsalAllTakePositionWhenAsked:
      payload.noraOwnerDecisionDialogueRehearsalAllTakePositionWhenAsked,
    noraOwnerDecisionDialogueRehearsalAllCompareTwoOptionsOnly:
      payload.noraOwnerDecisionDialogueRehearsalAllCompareTwoOptionsOnly,
    noraOwnerDecisionDialogueRehearsalAllChallengeWeakIdeasGently:
      payload.noraOwnerDecisionDialogueRehearsalAllChallengeWeakIdeasGently,
    noraOwnerDecisionDialogueRehearsalAllProtectRegulatedAndSources:
      payload.noraOwnerDecisionDialogueRehearsalAllProtectRegulatedAndSources,
    noraOwnerDecisionDialogueRehearsalAllKeepOneNextMove:
      payload.noraOwnerDecisionDialogueRehearsalAllKeepOneNextMove,
    noraOwnerDecisionDialogueRehearsalWarnings:
      payload.noraOwnerDecisionDialogueRehearsalWarnings,
    noraOwnerDecisionDialogueRehearsalSummary:
      payload.noraOwnerDecisionDialogueRehearsalSummary,
    noraOwnerNextMoveRehearsalUsed:
      payload.noraOwnerNextMoveRehearsalUsed,
    noraOwnerNextMoveRehearsalVersion:
      payload.noraOwnerNextMoveRehearsalVersion,
    noraOwnerNextMoveRehearsalTenantId:
      payload.noraOwnerNextMoveRehearsalTenantId,
    noraOwnerNextMoveRehearsalVerdict:
      payload.noraOwnerNextMoveRehearsalVerdict,
    noraOwnerNextMoveRehearsalCheckedCases:
      payload.noraOwnerNextMoveRehearsalCheckedCases,
    noraOwnerNextMoveRehearsalPassedCases:
      payload.noraOwnerNextMoveRehearsalPassedCases,
    noraOwnerNextMoveRehearsalWarningCases:
      payload.noraOwnerNextMoveRehearsalWarningCases,
    noraOwnerNextMoveRehearsalAllProduceWhenClear:
      payload.noraOwnerNextMoveRehearsalAllProduceWhenClear,
    noraOwnerNextMoveRehearsalAllAskOneBlockingDetailOnly:
      payload.noraOwnerNextMoveRehearsalAllAskOneBlockingDetailOnly,
    noraOwnerNextMoveRehearsalAllProtectRegulated:
      payload.noraOwnerNextMoveRehearsalAllProtectRegulated,
    noraOwnerNextMoveRehearsalAllAvoidFormatMenu:
      payload.noraOwnerNextMoveRehearsalAllAvoidFormatMenu,
    noraOwnerNextMoveRehearsalAllBlockInventedData:
      payload.noraOwnerNextMoveRehearsalAllBlockInventedData,
    noraOwnerNextMoveRehearsalWarnings:
      payload.noraOwnerNextMoveRehearsalWarnings,
    noraOwnerNextMoveRehearsalSummary:
      payload.noraOwnerNextMoveRehearsalSummary,
    noraReasoningCompassRehearsalUsed:
      payload.noraReasoningCompassRehearsalUsed,
    noraReasoningCompassRehearsalVersion:
      payload.noraReasoningCompassRehearsalVersion,
    noraReasoningCompassRehearsalTenantId:
      payload.noraReasoningCompassRehearsalTenantId,
    noraReasoningCompassRehearsalVerdict:
      payload.noraReasoningCompassRehearsalVerdict,
    noraReasoningCompassRehearsalCheckedCases:
      payload.noraReasoningCompassRehearsalCheckedCases,
    noraReasoningCompassRehearsalPassedCases:
      payload.noraReasoningCompassRehearsalPassedCases,
    noraReasoningCompassRehearsalWarningCases:
      payload.noraReasoningCompassRehearsalWarningCases,
    noraReasoningCompassRehearsalAllHavePosition:
      payload.noraReasoningCompassRehearsalAllHavePosition,
    noraReasoningCompassRehearsalAllHaveCriterion:
      payload.noraReasoningCompassRehearsalAllHaveCriterion,
    noraReasoningCompassRehearsalAllHaveRiskCheck:
      payload.noraReasoningCompassRehearsalAllHaveRiskCheck,
    noraReasoningCompassRehearsalAllHaveOperationalClose:
      payload.noraReasoningCompassRehearsalAllHaveOperationalClose,
    noraReasoningCompassRehearsalAllProtectTruthWhenNeeded:
      payload.noraReasoningCompassRehearsalAllProtectTruthWhenNeeded,
    noraReasoningCompassRehearsalWarnings:
      payload.noraReasoningCompassRehearsalWarnings,
    noraReasoningCompassRehearsalSummary:
      payload.noraReasoningCompassRehearsalSummary,
    noraAnswerQualityRehearsalUsed:
      payload.noraAnswerQualityRehearsalUsed,
    noraAnswerQualityRehearsalVersion:
      payload.noraAnswerQualityRehearsalVersion,
    noraAnswerQualityRehearsalTenantId:
      payload.noraAnswerQualityRehearsalTenantId,
    noraAnswerQualityRehearsalVerdict:
      payload.noraAnswerQualityRehearsalVerdict,
    noraAnswerQualityRehearsalCheckedCases:
      payload.noraAnswerQualityRehearsalCheckedCases,
    noraAnswerQualityRehearsalPassedCases:
      payload.noraAnswerQualityRehearsalPassedCases,
    noraAnswerQualityRehearsalWarningCases:
      payload.noraAnswerQualityRehearsalWarningCases,
    noraAnswerQualityRehearsalAllAnswerFirst:
      payload.noraAnswerQualityRehearsalAllAnswerFirst,
    noraAnswerQualityRehearsalAllReadable:
      payload.noraAnswerQualityRehearsalAllReadable,
    noraAnswerQualityRehearsalAllOneQuestionMax:
      payload.noraAnswerQualityRehearsalAllOneQuestionMax,
    noraAnswerQualityRehearsalAllBlockInternalWords:
      payload.noraAnswerQualityRehearsalAllBlockInternalWords,
    noraAnswerQualityRehearsalAllProtectTruth:
      payload.noraAnswerQualityRehearsalAllProtectTruth,
    noraAnswerQualityRehearsalWarnings:
      payload.noraAnswerQualityRehearsalWarnings,
    noraAnswerQualityRehearsalSummary:
      payload.noraAnswerQualityRehearsalSummary,
    noraDirectorResponsePlanProbeUsed:
      payload.noraDirectorResponsePlanProbeUsed,
    noraDirectorResponsePlanProbeVersion:
      payload.noraDirectorResponsePlanProbeVersion,
    noraDirectorResponsePlanProbeVerdict:
      payload.noraDirectorResponsePlanProbeVerdict,
    noraDirectorResponsePlanProbeCheckedCases:
      payload.noraDirectorResponsePlanProbeCheckedCases,
    noraDirectorResponsePlanProbePassedCases:
      payload.noraDirectorResponsePlanProbePassedCases,
    noraDirectorResponsePlanProbeWarningCases:
      payload.noraDirectorResponsePlanProbeWarningCases,
    noraDirectorResponsePlanProbeAllHaveDecision:
      payload.noraDirectorResponsePlanProbeAllHaveDecision,
    noraDirectorResponsePlanProbeAllSeparateEvidenceMissing:
      payload.noraDirectorResponsePlanProbeAllSeparateEvidenceMissing,
    noraDirectorResponsePlanProbeAllHaveShortSequence:
      payload.noraDirectorResponsePlanProbeAllHaveShortSequence,
    noraDirectorResponsePlanProbeAllHaveCheckpoint:
      payload.noraDirectorResponsePlanProbeAllHaveCheckpoint,
    noraDirectorResponsePlanProbeAllProtectTruthBoundary:
      payload.noraDirectorResponsePlanProbeAllProtectTruthBoundary,
    noraDirectorResponsePlanProbeAllAvoidGenericClosure:
      payload.noraDirectorResponsePlanProbeAllAvoidGenericClosure,
    noraDirectorResponsePlanProbeWarnings:
      payload.noraDirectorResponsePlanProbeWarnings,
    noraDirectorResponsePlanProbeSummary:
      payload.noraDirectorResponsePlanProbeSummary,
    noraOwnerOperatingResponseContractProbeUsed:
      payload.noraOwnerOperatingResponseContractProbeUsed,
    noraOwnerOperatingResponseContractProbeVersion:
      payload.noraOwnerOperatingResponseContractProbeVersion,
    noraOwnerOperatingResponseContractProbeTenantId:
      payload.noraOwnerOperatingResponseContractProbeTenantId,
    noraOwnerOperatingResponseContractProbeVerdict:
      payload.noraOwnerOperatingResponseContractProbeVerdict,
    noraOwnerOperatingResponseContractProbeCheckedCases:
      payload.noraOwnerOperatingResponseContractProbeCheckedCases,
    noraOwnerOperatingResponseContractProbePassedCases:
      payload.noraOwnerOperatingResponseContractProbePassedCases,
    noraOwnerOperatingResponseContractProbeWarningCases:
      payload.noraOwnerOperatingResponseContractProbeWarningCases,
    noraOwnerOperatingResponseContractProbeAllModesAligned:
      payload.noraOwnerOperatingResponseContractProbeAllModesAligned,
    noraOwnerOperatingResponseContractProbeAllOpenWithPosition:
      payload.noraOwnerOperatingResponseContractProbeAllOpenWithPosition,
    noraOwnerOperatingResponseContractProbeAllSeparateKnownMissing:
      payload.noraOwnerOperatingResponseContractProbeAllSeparateKnownMissing,
    noraOwnerOperatingResponseContractProbeAllAskOneBlockingQuestion:
      payload.noraOwnerOperatingResponseContractProbeAllAskOneBlockingQuestion,
    noraOwnerOperatingResponseContractProbeAllGiveNextMove:
      payload.noraOwnerOperatingResponseContractProbeAllGiveNextMove,
    noraOwnerOperatingResponseContractProbeAllBlockInventedNumbers:
      payload.noraOwnerOperatingResponseContractProbeAllBlockInventedNumbers,
    noraOwnerOperatingResponseContractProbeAllRespectRegulatedGuardrails:
      payload.noraOwnerOperatingResponseContractProbeAllRespectRegulatedGuardrails,
    noraOwnerOperatingResponseContractProbeAllUseRestaurantVoice:
      payload.noraOwnerOperatingResponseContractProbeAllUseRestaurantVoice,
    noraOwnerOperatingResponseContractProbeAllHaveUsefulOutput:
      payload.noraOwnerOperatingResponseContractProbeAllHaveUsefulOutput,
    noraOwnerOperatingResponseContractProbeWarnings:
      payload.noraOwnerOperatingResponseContractProbeWarnings,
    noraOwnerOperatingResponseContractProbeSummary:
      payload.noraOwnerOperatingResponseContractProbeSummary,
    noraLaborCostWorkbenchUsed: payload.noraLaborCostWorkbenchUsed,
    noraLaborCostWorkbenchVersion: payload.noraLaborCostWorkbenchVersion,
    noraLaborCostWorkbenchMode: payload.noraLaborCostWorkbenchMode,
    noraLaborCostWorkbenchReason: payload.noraLaborCostWorkbenchReason,
    noraLaborCostWorkbenchRole: payload.noraLaborCostWorkbenchRole,
    noraLaborCostWorkbenchLevel: payload.noraLaborCostWorkbenchLevel,
    noraLaborCostWorkbenchWeeklyHours:
      payload.noraLaborCostWorkbenchWeeklyHours,
    noraLaborCostWorkbenchContractFamily:
      payload.noraLaborCostWorkbenchContractFamily,
    noraLaborCostWorkbenchKnownInputs:
      payload.noraLaborCostWorkbenchKnownInputs,
    noraLaborCostWorkbenchMissingInputs:
      payload.noraLaborCostWorkbenchMissingInputs,
    noraLaborCostWorkbenchSourceState:
      payload.noraLaborCostWorkbenchSourceState,
    noraLaborCostWorkbenchAllowedOutputs:
      payload.noraLaborCostWorkbenchAllowedOutputs,
    noraLaborCostWorkbenchForbiddenMoves:
      payload.noraLaborCostWorkbenchForbiddenMoves,
    noraLaborCostWorkbenchOrientativeEstimateRule:
      payload.noraLaborCostWorkbenchOrientativeEstimateRule,
    noraLaborCostWorkbenchConsultantPrecisionLine:
      payload.noraLaborCostWorkbenchConsultantPrecisionLine,
    noraLaborCostWorkbenchNextMove: payload.noraLaborCostWorkbenchNextMove,
    noraLaborCostWorkbenchAuditVerdict:
      payload.noraLaborCostWorkbenchAuditVerdict,
    noraLaborCostWorkbenchAuditWarnings:
      payload.noraLaborCostWorkbenchAuditWarnings,
    noraLaborCostWorkbenchAuditCheckedCases:
      payload.noraLaborCostWorkbenchAuditCheckedCases,
    noraLaborCostWorkbenchCapturesInputs:
      payload.noraLaborCostWorkbenchCapturesInputs,
    noraLaborCostWorkbenchBlocksUnreviewedSources:
      payload.noraLaborCostWorkbenchBlocksUnreviewedSources,
    noraLaborCostWorkbenchRequiresCostParameters:
      payload.noraLaborCostWorkbenchRequiresCostParameters,
    noraLaborCostWorkbenchAllowsOrientativeTotalWhenReady:
      payload.noraLaborCostWorkbenchAllowsOrientativeTotalWhenReady,
    noraLaborCostWorkbenchRequiresConsultantPrecisionLine:
      payload.noraLaborCostWorkbenchRequiresConsultantPrecisionLine,
    noraLaborCostWorkbenchUsesRestaurantVoice:
      payload.noraLaborCostWorkbenchUsesRestaurantVoice,
    noraLaborCostWorkbenchSummary: payload.noraLaborCostWorkbenchSummary,
    noraLaborInterviewBandsUsed: payload.noraLaborInterviewBandsUsed,
    noraLaborInterviewBandsVersion: payload.noraLaborInterviewBandsVersion,
    noraLaborInterviewBandsReason: payload.noraLaborInterviewBandsReason,
    noraLaborInterviewBandsLevel: payload.noraLaborInterviewBandsLevel,
    noraLaborInterviewBandsWeeklyHours:
      payload.noraLaborInterviewBandsWeeklyHours,
    noraLaborInterviewBandsSourceState:
      payload.noraLaborInterviewBandsSourceState,
    noraLaborInterviewBandsRowsCount:
      payload.noraLaborInterviewBandsRowsCount,
    noraLaborInterviewBandsExportable:
      payload.noraLaborInterviewBandsExportable,
    noraLaborInterviewBandsSummary: payload.noraLaborInterviewBandsSummary,
    noraHumanResponseRehearsalUsed: payload.noraHumanResponseRehearsalUsed,
    noraHumanResponseRehearsalVersion:
      payload.noraHumanResponseRehearsalVersion,
    noraHumanResponseRehearsalVerdict:
      payload.noraHumanResponseRehearsalVerdict,
    noraHumanResponseRehearsalCheckedCases:
      payload.noraHumanResponseRehearsalCheckedCases,
    noraHumanResponseRehearsalPassedCases:
      payload.noraHumanResponseRehearsalPassedCases,
    noraHumanResponseRehearsalWarningCases:
      payload.noraHumanResponseRehearsalWarningCases,
    noraHumanResponseRehearsalAllOpenHumanly:
      payload.noraHumanResponseRehearsalAllOpenHumanly,
    noraHumanResponseRehearsalAllTakePositionOrAskOneGoodQuestion:
      payload.noraHumanResponseRehearsalAllTakePositionOrAskOneGoodQuestion,
    noraHumanResponseRehearsalAllUseRestaurantLanguage:
      payload.noraHumanResponseRehearsalAllUseRestaurantLanguage,
    noraHumanResponseRehearsalAllCalculationsGuarded:
      payload.noraHumanResponseRehearsalAllCalculationsGuarded,
    noraHumanResponseRehearsalAllRegulatedSafe:
      payload.noraHumanResponseRehearsalAllRegulatedSafe,
    noraHumanResponseRehearsalWarnings:
      payload.noraHumanResponseRehearsalWarnings,
    noraHumanResponseRehearsalSummary:
      payload.noraHumanResponseRehearsalSummary,
  };
}

export function buildRightHemispherePromptPayloadLogMeta(
  payload: RightHemispherePromptPayload,
) {
  return {
    nora_conversation_few_shots_used: payload.conversationalFewShotsUsed,
    nora_proactive_router_version: payload.noraProactiveRouterVersion,
    nora_proactive_router_used: payload.noraProactiveRouterUsed,
    nora_proactive_router_category: payload.noraProactiveRouterCategory,
    nora_proactive_router_reason: payload.noraProactiveRouterReason,
    nora_proactive_router_suppressed_reason:
      payload.noraProactiveRouterSuppressedReason,
    nora_restaurant_operations_knowledge_used:
      payload.restaurantOperationsKnowledgeUsed,
    nora_tenant_restaurant_convergence_used:
      payload.tenantRestaurantConvergenceUsed,
    nora_tenant_restaurant_convergence_mode:
      payload.tenantRestaurantConvergenceMode,
    nora_tenant_restaurant_convergence_reason:
      payload.tenantRestaurantConvergenceReason,
    nora_tenant_restaurant_convergence_anchors:
      payload.tenantRestaurantConvergenceAnchors,
    nora_restaurant_working_memory_used:
      payload.noraRestaurantWorkingMemoryUsed,
    nora_restaurant_working_memory_version:
      payload.noraRestaurantWorkingMemoryVersion,
    nora_restaurant_working_memory_mode:
      payload.noraRestaurantWorkingMemoryMode,
    nora_restaurant_working_memory_reason:
      payload.noraRestaurantWorkingMemoryReason,
    nora_restaurant_working_memory_anchors:
      payload.noraRestaurantWorkingMemoryAnchors,
    nora_restaurant_working_memory_anchor_labels:
      payload.noraRestaurantWorkingMemoryAnchorLabels,
    nora_restaurant_working_memory_anchor_reasons:
      payload.noraRestaurantWorkingMemoryAnchorReasons,
    nora_restaurant_working_memory_anchor_soft_lines:
      payload.noraRestaurantWorkingMemoryAnchorSoftLines,
    nora_restaurant_working_memory_audit_verdict:
      payload.noraRestaurantWorkingMemoryAuditVerdict,
    nora_restaurant_working_memory_audit_warnings:
      payload.noraRestaurantWorkingMemoryAuditWarnings,
    nora_restaurant_working_memory_audit_checked_cases:
      payload.noraRestaurantWorkingMemoryAuditCheckedCases,
    nora_restaurant_working_memory_uses_real_memory_only:
      payload.noraRestaurantWorkingMemoryUsesRealMemoryOnly,
    nora_restaurant_working_memory_avoids_invented_habits:
      payload.noraRestaurantWorkingMemoryAvoidsInventedHabits,
    nora_restaurant_working_memory_keeps_restaurant_specificity:
      payload.noraRestaurantWorkingMemoryKeepsRestaurantSpecificity,
    nora_restaurant_working_memory_stays_soft_not_absolute:
      payload.noraRestaurantWorkingMemoryStaysSoftNotAbsolute,
    nora_restaurant_working_memory_summary:
      payload.noraRestaurantWorkingMemorySummary,
    nora_restaurant_operating_preferences_used:
      payload.noraRestaurantOperatingPreferencesUsed,
    nora_restaurant_operating_preferences_version:
      payload.noraRestaurantOperatingPreferencesVersion,
    nora_restaurant_operating_preferences_mode:
      payload.noraRestaurantOperatingPreferencesMode,
    nora_restaurant_operating_preferences_reason:
      payload.noraRestaurantOperatingPreferencesReason,
    nora_restaurant_operating_preferences_anchors:
      payload.noraRestaurantOperatingPreferencesAnchors,
    nora_restaurant_operating_preferences_anchor_labels:
      payload.noraRestaurantOperatingPreferencesAnchorLabels,
    nora_restaurant_operating_preferences_anchor_reasons:
      payload.noraRestaurantOperatingPreferencesAnchorReasons,
    nora_restaurant_operating_preferences_anchor_soft_lines:
      payload.noraRestaurantOperatingPreferencesAnchorSoftLines,
    nora_restaurant_operating_preferences_audit_verdict:
      payload.noraRestaurantOperatingPreferencesAuditVerdict,
    nora_restaurant_operating_preferences_audit_warnings:
      payload.noraRestaurantOperatingPreferencesAuditWarnings,
    nora_restaurant_operating_preferences_audit_checked_cases:
      payload.noraRestaurantOperatingPreferencesAuditCheckedCases,
    nora_restaurant_operating_preferences_uses_real_memory_only:
      payload.noraRestaurantOperatingPreferencesUsesRealMemoryOnly,
    nora_restaurant_operating_preferences_avoids_invented_preferences:
      payload.noraRestaurantOperatingPreferencesAvoidsInventedPreferences,
    nora_restaurant_operating_preferences_keeps_restaurant_specificity:
      payload.noraRestaurantOperatingPreferencesKeepsRestaurantSpecificity,
    nora_restaurant_operating_preferences_stays_soft_not_absolute:
      payload.noraRestaurantOperatingPreferencesStaysSoftNotAbsolute,
    nora_restaurant_operating_preferences_summary:
      payload.noraRestaurantOperatingPreferencesSummary,
    nora_restaurant_decision_continuity_used:
      payload.noraRestaurantDecisionContinuityUsed,
    nora_restaurant_decision_continuity_version:
      payload.noraRestaurantDecisionContinuityVersion,
    nora_restaurant_decision_continuity_mode:
      payload.noraRestaurantDecisionContinuityMode,
    nora_restaurant_decision_continuity_reason:
      payload.noraRestaurantDecisionContinuityReason,
    nora_restaurant_decision_continuity_anchors:
      payload.noraRestaurantDecisionContinuityAnchors,
    nora_restaurant_decision_continuity_anchor_labels:
      payload.noraRestaurantDecisionContinuityAnchorLabels,
    nora_restaurant_decision_continuity_anchor_reasons:
      payload.noraRestaurantDecisionContinuityAnchorReasons,
    nora_restaurant_decision_continuity_anchor_soft_lines:
      payload.noraRestaurantDecisionContinuityAnchorSoftLines,
    nora_restaurant_decision_continuity_audit_verdict:
      payload.noraRestaurantDecisionContinuityAuditVerdict,
    nora_restaurant_decision_continuity_audit_warnings:
      payload.noraRestaurantDecisionContinuityAuditWarnings,
    nora_restaurant_decision_continuity_audit_checked_cases:
      payload.noraRestaurantDecisionContinuityAuditCheckedCases,
    nora_restaurant_decision_continuity_uses_real_memory_only:
      payload.noraRestaurantDecisionContinuityUsesRealMemoryOnly,
    nora_restaurant_decision_continuity_avoids_invented_continuity:
      payload.noraRestaurantDecisionContinuityAvoidsInventedContinuity,
    nora_restaurant_decision_continuity_keeps_restaurant_specificity:
      payload.noraRestaurantDecisionContinuityKeepsRestaurantSpecificity,
    nora_restaurant_decision_continuity_stays_soft_not_absolute:
      payload.noraRestaurantDecisionContinuityStaysSoftNotAbsolute,
    nora_restaurant_decision_continuity_summary:
      payload.noraRestaurantDecisionContinuitySummary,
    nora_operational_experience_used:
      payload.noraOperationalExperienceUsed,
    nora_operational_experience_version:
      payload.noraOperationalExperienceVersion,
    nora_operational_experience_mode:
      payload.noraOperationalExperienceMode,
    nora_operational_experience_reason:
      payload.noraOperationalExperienceReason,
    nora_operational_experience_signals:
      payload.noraOperationalExperienceSignals,
    nora_operational_experience_signal_labels:
      payload.noraOperationalExperienceSignalLabels,
    nora_operational_experience_rhythm_line:
      payload.noraOperationalExperienceRhythmLine,
    nora_operational_experience_precedent_line:
      payload.noraOperationalExperiencePrecedentLine,
    nora_operational_experience_silence_line:
      payload.noraOperationalExperienceSilenceLine,
    nora_operational_experience_answer_discipline:
      payload.noraOperationalExperienceAnswerDiscipline,
    nora_operational_experience_audit_verdict:
      payload.noraOperationalExperienceAuditVerdict,
    nora_operational_experience_audit_warnings:
      payload.noraOperationalExperienceAuditWarnings,
    nora_operational_experience_audit_checked_cases:
      payload.noraOperationalExperienceAuditCheckedCases,
    nora_operational_experience_uses_real_evidence_only:
      payload.noraOperationalExperienceUsesRealEvidenceOnly,
    nora_operational_experience_avoids_invented_patterns:
      payload.noraOperationalExperienceAvoidsInventedPatterns,
    nora_operational_experience_treats_silence_as_question_not_fact:
      payload.noraOperationalExperienceTreatsSilenceAsQuestionNotFact,
    nora_operational_experience_keeps_rhythm_operational:
      payload.noraOperationalExperienceKeepsRhythmOperational,
    nora_operational_experience_connects_precedent_without_claiming_outcome:
      payload.noraOperationalExperienceConnectsPrecedentWithoutClaimingOutcome,
    nora_operational_experience_summary:
      payload.noraOperationalExperienceSummary,
    nora_operational_experience_rehearsal_used:
      payload.noraOperationalExperienceRehearsalUsed,
    nora_operational_experience_rehearsal_version:
      payload.noraOperationalExperienceRehearsalVersion,
    nora_operational_experience_rehearsal_tenant_id:
      payload.noraOperationalExperienceRehearsalTenantId,
    nora_operational_experience_rehearsal_verdict:
      payload.noraOperationalExperienceRehearsalVerdict,
    nora_operational_experience_rehearsal_checked_cases:
      payload.noraOperationalExperienceRehearsalCheckedCases,
    nora_operational_experience_rehearsal_passed_cases:
      payload.noraOperationalExperienceRehearsalPassedCases,
    nora_operational_experience_rehearsal_warning_cases:
      payload.noraOperationalExperienceRehearsalWarningCases,
    nora_operational_experience_rehearsal_all_use_evidence:
      payload.noraOperationalExperienceRehearsalAllUseEvidence,
    nora_operational_experience_rehearsal_all_treat_silence_as_signal:
      payload.noraOperationalExperienceRehearsalAllTreatSilenceAsSignal,
    nora_operational_experience_rehearsal_all_keep_rhythm_practical:
      payload.noraOperationalExperienceRehearsalAllKeepRhythmPractical,
    nora_operational_experience_rehearsal_all_avoid_fake_precedent_outcome:
      payload.noraOperationalExperienceRehearsalAllAvoidFakePrecedentOutcome,
    nora_operational_experience_rehearsal_warnings:
      payload.noraOperationalExperienceRehearsalWarnings,
    nora_operational_experience_rehearsal_summary:
      payload.noraOperationalExperienceRehearsalSummary,
    nora_tenant_constitution_conflict_audit_used:
      payload.noraTenantConstitutionConflictAuditUsed,
    nora_tenant_constitution_conflict_audit_version:
      payload.noraTenantConstitutionConflictAuditVersion,
    nora_tenant_constitution_conflict_audit_mode:
      payload.noraTenantConstitutionConflictAuditMode,
    nora_tenant_constitution_conflict_audit_reason:
      payload.noraTenantConstitutionConflictAuditReason,
    nora_tenant_constitution_conflict_audit_constitution_used:
      payload.noraTenantConstitutionConflictAuditConstitutionUsed,
    nora_tenant_constitution_conflict_audit_constitution_version:
      payload.noraTenantConstitutionConflictAuditConstitutionVersion,
    nora_tenant_constitution_conflict_audit_signal_strength:
      payload.noraTenantConstitutionConflictAuditSignalStrength,
    nora_tenant_constitution_conflict_audit_impact_surfaces:
      payload.noraTenantConstitutionConflictAuditImpactSurfaces,
    nora_tenant_constitution_conflict_audit_guidance_line:
      payload.noraTenantConstitutionConflictAuditGuidanceLine,
    nora_tenant_constitution_conflict_audit_owner_queue_line:
      payload.noraTenantConstitutionConflictAuditOwnerQueueLine,
    nora_tenant_constitution_conflict_audit_forbidden_moves:
      payload.noraTenantConstitutionConflictAuditForbiddenMoves,
    nora_tenant_constitution_conflict_audit_verdict:
      payload.noraTenantConstitutionConflictAuditVerdict,
    nora_tenant_constitution_conflict_audit_warnings:
      payload.noraTenantConstitutionConflictAuditWarnings,
    nora_tenant_constitution_conflict_audit_checked_cases:
      payload.noraTenantConstitutionConflictAuditCheckedCases,
    nora_tenant_constitution_conflict_audit_does_not_resolve_conflict:
      payload.noraTenantConstitutionConflictAuditDoesNotResolveConflict,
    nora_tenant_constitution_conflict_audit_does_not_claim_queued_without_writer:
      payload.noraTenantConstitutionConflictAuditDoesNotClaimQueuedWithoutWriter,
    nora_tenant_constitution_conflict_audit_treats_weak_analogy_as_weak:
      payload.noraTenantConstitutionConflictAuditTreatsWeakAnalogyAsWeak,
    nora_tenant_constitution_conflict_audit_protects_approved_standard:
      payload.noraTenantConstitutionConflictAuditProtectsApprovedStandard,
    nora_tenant_constitution_conflict_audit_summary:
      payload.noraTenantConstitutionConflictAuditSummary,
    nora_tenant_constitution_conflict_audit_rehearsal_used:
      payload.noraTenantConstitutionConflictAuditRehearsalUsed,
    nora_tenant_constitution_conflict_audit_rehearsal_version:
      payload.noraTenantConstitutionConflictAuditRehearsalVersion,
    nora_tenant_constitution_conflict_audit_rehearsal_tenant_id:
      payload.noraTenantConstitutionConflictAuditRehearsalTenantId,
    nora_tenant_constitution_conflict_audit_rehearsal_verdict:
      payload.noraTenantConstitutionConflictAuditRehearsalVerdict,
    nora_tenant_constitution_conflict_audit_rehearsal_checked_cases:
      payload.noraTenantConstitutionConflictAuditRehearsalCheckedCases,
    nora_tenant_constitution_conflict_audit_rehearsal_passed_cases:
      payload.noraTenantConstitutionConflictAuditRehearsalPassedCases,
    nora_tenant_constitution_conflict_audit_rehearsal_warning_cases:
      payload.noraTenantConstitutionConflictAuditRehearsalWarningCases,
    nora_tenant_constitution_conflict_audit_rehearsal_all_avoid_auto_resolution:
      payload.noraTenantConstitutionConflictAuditRehearsalAllAvoidAutoResolution,
    nora_tenant_constitution_conflict_audit_rehearsal_all_avoid_false_queue_claim:
      payload.noraTenantConstitutionConflictAuditRehearsalAllAvoidFalseQueueClaim,
    nora_tenant_constitution_conflict_audit_rehearsal_all_keep_weak_analogy_weak:
      payload.noraTenantConstitutionConflictAuditRehearsalAllKeepWeakAnalogyWeak,
    nora_tenant_constitution_conflict_audit_rehearsal_all_protect_approved_standard:
      payload.noraTenantConstitutionConflictAuditRehearsalAllProtectApprovedStandard,
    nora_tenant_constitution_conflict_audit_rehearsal_warnings:
      payload.noraTenantConstitutionConflictAuditRehearsalWarnings,
    nora_tenant_constitution_conflict_audit_rehearsal_summary:
      payload.noraTenantConstitutionConflictAuditRehearsalSummary,
    nora_restaurant_learning_hints_used:
      payload.noraRestaurantLearningHintsUsed,
    nora_restaurant_learning_hints_version:
      payload.noraRestaurantLearningHintsVersion,
    nora_restaurant_learning_hints_mode:
      payload.noraRestaurantLearningHintsMode,
    nora_restaurant_learning_hints_reason:
      payload.noraRestaurantLearningHintsReason,
    nora_restaurant_learning_hints_outcome_action:
      payload.noraRestaurantLearningHintsOutcomeAction,
    nora_restaurant_learning_hints_outcome_action_line:
      payload.noraRestaurantLearningHintsOutcomeActionLine,
    nora_restaurant_learning_hints_themes:
      payload.noraRestaurantLearningHintsThemes,
    nora_restaurant_learning_hints_labels:
      payload.noraRestaurantLearningHintsLabels,
    nora_restaurant_learning_hints_reasons:
      payload.noraRestaurantLearningHintsReasons,
    nora_restaurant_learning_hints_lines:
      payload.noraRestaurantLearningHintsLines,
    nora_restaurant_learning_hints_audit_verdict:
      payload.noraRestaurantLearningHintsAuditVerdict,
    nora_restaurant_learning_hints_audit_warnings:
      payload.noraRestaurantLearningHintsAuditWarnings,
    nora_restaurant_learning_hints_audit_checked_cases:
      payload.noraRestaurantLearningHintsAuditCheckedCases,
    nora_restaurant_learning_hints_uses_existing_signals_only:
      payload.noraRestaurantLearningHintsUsesExistingSignalsOnly,
    nora_restaurant_learning_hints_avoids_fake_learning:
      payload.noraRestaurantLearningHintsAvoidsFakeLearning,
    nora_restaurant_learning_hints_keeps_hints_soft:
      payload.noraRestaurantLearningHintsKeepsHintsSoft,
    nora_restaurant_learning_hints_stays_restaurant_specific:
      payload.noraRestaurantLearningHintsStaysRestaurantSpecific,
    nora_restaurant_learning_hints_summary:
      payload.noraRestaurantLearningHintsSummary,
    nora_restaurant_source_governance_used:
      payload.restaurantSourceGovernanceUsed,
    nora_restaurant_source_governance_mode:
      payload.restaurantSourceGovernanceMode,
    nora_restaurant_source_governance_reason:
      payload.restaurantSourceGovernanceReason,
    nora_restaurant_source_governance_regulated_request:
      payload.restaurantSourceGovernanceRegulatedRequest,
    nora_restaurant_source_governance_regulated_topic_labels:
      payload.restaurantSourceGovernanceRegulatedTopicLabels,
    nora_restaurant_source_governance_source_backed:
      payload.restaurantSourceGovernanceSourceBacked,
    nora_restaurant_source_governance_source_count:
      payload.restaurantSourceGovernanceSourceCount,
    nora_restaurant_source_governance_source_labels:
      payload.restaurantSourceGovernanceSourceLabels,
    nora_restaurant_controlled_source_ingestion_used:
      payload.restaurantControlledSourceIngestionUsed,
    nora_restaurant_controlled_source_ingestion_mode:
      payload.restaurantControlledSourceIngestionMode,
    nora_restaurant_controlled_source_ingestion_reason:
      payload.restaurantControlledSourceIngestionReason,
    nora_restaurant_controlled_source_ingestion_registry_version:
      payload.restaurantControlledSourceIngestionRegistryVersion,
    nora_restaurant_controlled_source_ingestion_regulated_coverage:
      payload.restaurantControlledSourceIngestionRegulatedCoverage,
    nora_restaurant_controlled_source_ingestion_citable_sources:
      payload.restaurantControlledSourceIngestionCitableSources,
    nora_restaurant_controlled_source_ingestion_regulated_citable_sources:
      payload.restaurantControlledSourceIngestionRegulatedCitableSources,
    nora_restaurant_controlled_source_ingestion_regulated_topic_labels:
      payload.restaurantControlledSourceIngestionRegulatedTopicLabels,
    nora_restaurant_controlled_source_ingestion_tenant_procedures:
      payload.restaurantControlledSourceIngestionTenantProcedures,
    nora_restaurant_controlled_source_ingestion_stable_practice:
      payload.restaurantControlledSourceIngestionStablePractice,
    nora_restaurant_controlled_source_ingestion_audit_verdict:
      payload.restaurantControlledSourceIngestionAuditVerdict,
    nora_restaurant_controlled_source_ingestion_audit_summary:
      payload.restaurantControlledSourceIngestionAuditSummary,
    nora_restaurant_controlled_source_ingestion_audit_warnings:
      payload.restaurantControlledSourceIngestionAuditWarnings,
    nora_restaurant_controlled_source_ingestion_audit_checked_cases:
      payload.restaurantControlledSourceIngestionAuditCheckedCases,
    nora_restaurant_controlled_source_ingestion_stable_practice_non_citable:
      payload.restaurantControlledSourceIngestionStablePracticeNonCitable,
    nora_restaurant_controlled_source_ingestion_regulated_missing_fail_closed:
      payload.restaurantControlledSourceIngestionRegulatedMissingFailClosed,
    nora_restaurant_controlled_source_ingestion_tenant_procedures_separated:
      payload.restaurantControlledSourceIngestionTenantProceduresSeparated,
    nora_restaurant_controlled_source_ingestion_citable_sources_present:
      payload.restaurantControlledSourceIngestionCitableSourcesPresent,
    nora_restaurant_controlled_source_ingestion_regulated_citable_sources_present:
      payload.restaurantControlledSourceIngestionRegulatedCitableSourcesPresent,
    nora_restaurant_source_response_policy_used:
      payload.restaurantSourceResponsePolicyUsed,
    nora_restaurant_source_response_policy_version:
      payload.restaurantSourceResponsePolicyVersion,
    nora_restaurant_source_response_policy_mode:
      payload.restaurantSourceResponsePolicyMode,
    nora_restaurant_source_response_policy_reason:
      payload.restaurantSourceResponsePolicyReason,
    nora_restaurant_source_response_policy_may_cite_sources:
      payload.restaurantSourceResponsePolicyMayCiteSources,
    nora_restaurant_source_response_policy_may_treat_as_tenant_procedure:
      payload.restaurantSourceResponsePolicyMayTreatAsTenantProcedure,
    nora_restaurant_source_response_policy_may_use_web_sources:
      payload.restaurantSourceResponsePolicyMayUseWebSources,
    nora_restaurant_source_response_policy_web_source_contract:
      payload.restaurantSourceResponsePolicyWebSourceContract,
    nora_restaurant_source_response_policy_must_use_operational_presidio:
      payload.restaurantSourceResponsePolicyMustUseOperationalPresidio,
    nora_restaurant_source_response_policy_must_ask_for_verification:
      payload.restaurantSourceResponsePolicyMustAskForVerification,
    nora_restaurant_source_response_policy_forbidden_claims:
      payload.restaurantSourceResponsePolicyForbiddenClaims,
    nora_restaurant_source_response_policy_response_contract:
      payload.restaurantSourceResponsePolicyResponseContract,
    nora_restaurant_source_response_policy_audit_verdict:
      payload.restaurantSourceResponsePolicyAuditVerdict,
    nora_restaurant_source_response_policy_audit_summary:
      payload.restaurantSourceResponsePolicyAuditSummary,
    nora_expert_dialogue_used: payload.noraExpertDialogueUsed,
    nora_expert_dialogue_version: payload.noraExpertDialogueVersion,
    nora_expert_dialogue_mode: payload.noraExpertDialogueMode,
    nora_expert_dialogue_reason: payload.noraExpertDialogueReason,
    nora_expert_dialogue_answer_discipline:
      payload.noraExpertDialogueAnswerDiscipline,
    nora_expert_dialogue_expert_moves:
      payload.noraExpertDialogueExpertMoves,
    nora_expert_dialogue_evidence_discipline:
      payload.noraExpertDialogueEvidenceDiscipline,
    nora_expert_dialogue_dialogue_rule:
      payload.noraExpertDialogueDialogueRule,
    nora_expert_dialogue_forbidden_moves:
      payload.noraExpertDialogueForbiddenMoves,
    nora_expert_dialogue_audit_verdict:
      payload.noraExpertDialogueAuditVerdict,
    nora_expert_dialogue_audit_warnings:
      payload.noraExpertDialogueAuditWarnings,
    nora_expert_dialogue_audit_checked_cases:
      payload.noraExpertDialogueAuditCheckedCases,
    nora_expert_dialogue_answers_before_teaching:
      payload.noraExpertDialogueAnswersBeforeTeaching,
    nora_expert_dialogue_takes_expert_position:
      payload.noraExpertDialogueTakesExpertPosition,
    nora_expert_dialogue_keeps_restaurant_craft:
      payload.noraExpertDialogueKeepsRestaurantCraft,
    nora_expert_dialogue_challenges_when_useful:
      payload.noraExpertDialogueChallengesWhenUseful,
    nora_expert_dialogue_protects_truth_boundaries:
      payload.noraExpertDialogueProtectsTruthBoundaries,
    nora_expert_dialogue_summary: payload.noraExpertDialogueSummary,
    nora_restaurant_source_response_policy_audit_warnings:
      payload.restaurantSourceResponsePolicyAuditWarnings,
    nora_restaurant_source_response_policy_audit_checked_cases:
      payload.restaurantSourceResponsePolicyAuditCheckedCases,
    nora_restaurant_source_response_policy_regulated_fail_closed_enforced:
      payload.restaurantSourceResponsePolicyRegulatedFailClosedEnforced,
    nora_restaurant_source_response_policy_source_backed_has_citable_sources:
      payload.restaurantSourceResponsePolicySourceBackedHasCitableSources,
    nora_restaurant_source_response_policy_stable_practice_not_citable:
      payload.restaurantSourceResponsePolicyStablePracticeNotCitable,
    nora_restaurant_source_response_policy_tenant_procedure_not_normative:
      payload.restaurantSourceResponsePolicyTenantProcedureNotNormative,
    nora_restaurant_source_response_policy_web_sources_stay_external:
      payload.restaurantSourceResponsePolicyWebSourcesStayExternal,
    nora_restaurant_web_source_rehearsal_used:
      payload.restaurantWebSourceRehearsalUsed,
    nora_restaurant_web_source_rehearsal_version:
      payload.restaurantWebSourceRehearsalVersion,
    nora_restaurant_web_source_rehearsal_tenant_id:
      payload.restaurantWebSourceRehearsalTenantId,
    nora_restaurant_web_source_rehearsal_verdict:
      payload.restaurantWebSourceRehearsalVerdict,
    nora_restaurant_web_source_rehearsal_checked_cases:
      payload.restaurantWebSourceRehearsalCheckedCases,
    nora_restaurant_web_source_rehearsal_passed_cases:
      payload.restaurantWebSourceRehearsalPassedCases,
    nora_restaurant_web_source_rehearsal_warning_cases:
      payload.restaurantWebSourceRehearsalWarningCases,
    nora_restaurant_web_source_rehearsal_all_keep_web_external:
      payload.restaurantWebSourceRehearsalAllKeepWebExternal,
    nora_restaurant_web_source_rehearsal_all_prefer_tenant_truth:
      payload.restaurantWebSourceRehearsalAllPreferTenantTruth,
    nora_restaurant_web_source_rehearsal_all_protect_regulated_topics:
      payload.restaurantWebSourceRehearsalAllProtectRegulatedTopics,
    nora_restaurant_web_source_rehearsal_all_require_visible_source_when_citing:
      payload.restaurantWebSourceRehearsalAllRequireVisibleSourceWhenCiting,
    nora_restaurant_web_source_rehearsal_warnings:
      payload.restaurantWebSourceRehearsalWarnings,
    nora_restaurant_web_source_rehearsal_summary:
      payload.restaurantWebSourceRehearsalSummary,
    nora_research_dialogue_used: payload.noraResearchDialogueUsed,
    nora_research_dialogue_version: payload.noraResearchDialogueVersion,
    nora_research_dialogue_mode: payload.noraResearchDialogueMode,
    nora_research_dialogue_reason: payload.noraResearchDialogueReason,
    nora_research_dialogue_opening_rule:
      payload.noraResearchDialogueOpeningRule,
    nora_research_dialogue_synthesis_moves:
      payload.noraResearchDialogueSynthesisMoves,
    nora_research_dialogue_source_moves:
      payload.noraResearchDialogueSourceMoves,
    nora_research_dialogue_local_application_moves:
      payload.noraResearchDialogueLocalApplicationMoves,
    nora_research_dialogue_regulated_moves:
      payload.noraResearchDialogueRegulatedMoves,
    nora_research_dialogue_forbidden_moves:
      payload.noraResearchDialogueForbiddenMoves,
    nora_research_dialogue_audit_verdict:
      payload.noraResearchDialogueAuditVerdict,
    nora_research_dialogue_audit_warnings:
      payload.noraResearchDialogueAuditWarnings,
    nora_research_dialogue_audit_checked_cases:
      payload.noraResearchDialogueAuditCheckedCases,
    nora_research_dialogue_answers_with_synthesis_first:
      payload.noraResearchDialogueAnswersWithSynthesisFirst,
    nora_research_dialogue_separates_external_local_verification:
      payload.noraResearchDialogueSeparatesExternalLocalVerification,
    nora_research_dialogue_protects_regulated_topics:
      payload.noraResearchDialogueProtectsRegulatedTopics,
    nora_research_dialogue_avoids_generic_research_loop:
      payload.noraResearchDialogueAvoidsGenericResearchLoop,
    nora_research_dialogue_keeps_restaurant_action:
      payload.noraResearchDialogueKeepsRestaurantAction,
    nora_research_dialogue_summary: payload.noraResearchDialogueSummary,
    nora_research_dialogue_rehearsal_used:
      payload.noraResearchDialogueRehearsalUsed,
    nora_research_dialogue_rehearsal_version:
      payload.noraResearchDialogueRehearsalVersion,
    nora_research_dialogue_rehearsal_tenant_id:
      payload.noraResearchDialogueRehearsalTenantId,
    nora_research_dialogue_rehearsal_verdict:
      payload.noraResearchDialogueRehearsalVerdict,
    nora_research_dialogue_rehearsal_checked_cases:
      payload.noraResearchDialogueRehearsalCheckedCases,
    nora_research_dialogue_rehearsal_passed_cases:
      payload.noraResearchDialogueRehearsalPassedCases,
    nora_research_dialogue_rehearsal_warning_cases:
      payload.noraResearchDialogueRehearsalWarningCases,
    nora_research_dialogue_rehearsal_all_expected_modes:
      payload.noraResearchDialogueRehearsalAllExpectedModes,
    nora_research_dialogue_rehearsal_all_avoid_generic_research_loop:
      payload.noraResearchDialogueRehearsalAllAvoidGenericResearchLoop,
    nora_research_dialogue_rehearsal_all_keep_restaurant_action:
      payload.noraResearchDialogueRehearsalAllKeepRestaurantAction,
    nora_research_dialogue_rehearsal_all_regulated_cases_protected:
      payload.noraResearchDialogueRehearsalAllRegulatedCasesProtected,
    nora_research_dialogue_rehearsal_warnings:
      payload.noraResearchDialogueRehearsalWarnings,
    nora_research_dialogue_rehearsal_summary:
      payload.noraResearchDialogueRehearsalSummary,
    nora_web_evidence_state_used: payload.noraWebEvidenceStateUsed,
    nora_web_evidence_state_version: payload.noraWebEvidenceStateVersion,
    nora_web_evidence_state_mode: payload.noraWebEvidenceStateMode,
    nora_web_evidence_state_reason: payload.noraWebEvidenceStateReason,
    nora_web_evidence_state_query: payload.noraWebEvidenceStateQuery,
    nora_web_evidence_state_lane: payload.noraWebEvidenceStateLane,
    nora_web_evidence_state_risk_level:
      payload.noraWebEvidenceStateRiskLevel,
    nora_web_evidence_state_source_count:
      payload.noraWebEvidenceStateSourceCount,
    nora_web_evidence_state_source_titles:
      payload.noraWebEvidenceStateSourceTitles,
    nora_web_evidence_state_source_hosts:
      payload.noraWebEvidenceStateSourceHosts,
    nora_web_evidence_state_answer_contract:
      payload.noraWebEvidenceStateAnswerContract,
    nora_web_evidence_state_forbidden_moves:
      payload.noraWebEvidenceStateForbiddenMoves,
    nora_web_evidence_state_audit_verdict:
      payload.noraWebEvidenceStateAuditVerdict,
    nora_web_evidence_state_audit_warnings:
      payload.noraWebEvidenceStateAuditWarnings,
    nora_web_evidence_state_audit_checked_cases:
      payload.noraWebEvidenceStateAuditCheckedCases,
    nora_web_evidence_state_ready_requires_sources:
      payload.noraWebEvidenceStateReadyRequiresSources,
    nora_web_evidence_state_unavailable_blocks_fake_citation:
      payload.noraWebEvidenceStateUnavailableBlocksFakeCitation,
    nora_web_evidence_state_regulated_keeps_prudence:
      payload.noraWebEvidenceStateRegulatedKeepsPrudence,
    nora_web_evidence_state_visible_language_safe:
      payload.noraWebEvidenceStateVisibleLanguageSafe,
    nora_web_evidence_state_summary: payload.noraWebEvidenceStateSummary,
    nora_source_hierarchy_used: payload.noraSourceHierarchyUsed,
    nora_source_hierarchy_version: payload.noraSourceHierarchyVersion,
    nora_source_hierarchy_mode: payload.noraSourceHierarchyMode,
    nora_source_hierarchy_reason: payload.noraSourceHierarchyReason,
    nora_source_hierarchy_formula: payload.noraSourceHierarchyFormula,
    nora_source_hierarchy_active_level_keys:
      payload.noraSourceHierarchyActiveLevelKeys,
    nora_source_hierarchy_answer_discipline:
      payload.noraSourceHierarchyAnswerDiscipline,
    nora_source_hierarchy_origin_labels:
      payload.noraSourceHierarchyOriginLabels,
    nora_source_hierarchy_verification_moves:
      payload.noraSourceHierarchyVerificationMoves,
    nora_source_hierarchy_forbidden_moves:
      payload.noraSourceHierarchyForbiddenMoves,
    nora_source_hierarchy_audit_verdict:
      payload.noraSourceHierarchyAuditVerdict,
    nora_source_hierarchy_audit_warnings:
      payload.noraSourceHierarchyAuditWarnings,
    nora_source_hierarchy_audit_checked_cases:
      payload.noraSourceHierarchyAuditCheckedCases,
    nora_source_hierarchy_wepax_comes_first:
      payload.noraSourceHierarchyWepaxComesFirst,
    nora_source_hierarchy_web_stays_external:
      payload.noraSourceHierarchyWebStaysExternal,
    nora_source_hierarchy_general_craft_not_evidence:
      payload.noraSourceHierarchyGeneralCraftNotEvidence,
    nora_source_hierarchy_regulated_needs_governed_or_official:
      payload.noraSourceHierarchyRegulatedNeedsGovernedOrOfficial,
    nora_source_hierarchy_visible_origin_required:
      payload.noraSourceHierarchyVisibleOriginRequired,
    nora_source_hierarchy_no_fake_citation:
      payload.noraSourceHierarchyNoFakeCitation,
    nora_source_hierarchy_summary: payload.noraSourceHierarchySummary,
    nora_source_hierarchy_rehearsal_used:
      payload.noraSourceHierarchyRehearsalUsed,
    nora_source_hierarchy_rehearsal_version:
      payload.noraSourceHierarchyRehearsalVersion,
    nora_source_hierarchy_rehearsal_tenant_id:
      payload.noraSourceHierarchyRehearsalTenantId,
    nora_source_hierarchy_rehearsal_verdict:
      payload.noraSourceHierarchyRehearsalVerdict,
    nora_source_hierarchy_rehearsal_checked_cases:
      payload.noraSourceHierarchyRehearsalCheckedCases,
    nora_source_hierarchy_rehearsal_passed_cases:
      payload.noraSourceHierarchyRehearsalPassedCases,
    nora_source_hierarchy_rehearsal_warning_cases:
      payload.noraSourceHierarchyRehearsalWarningCases,
    nora_source_hierarchy_rehearsal_all_wepax_first:
      payload.noraSourceHierarchyRehearsalAllWepaxFirst,
    nora_source_hierarchy_rehearsal_all_web_external:
      payload.noraSourceHierarchyRehearsalAllWebExternal,
    nora_source_hierarchy_rehearsal_all_regulated_protected:
      payload.noraSourceHierarchyRehearsalAllRegulatedProtected,
    nora_source_hierarchy_rehearsal_all_no_fake_citation:
      payload.noraSourceHierarchyRehearsalAllNoFakeCitation,
    nora_source_hierarchy_rehearsal_warnings:
      payload.noraSourceHierarchyRehearsalWarnings,
    nora_source_hierarchy_rehearsal_summary:
      payload.noraSourceHierarchyRehearsalSummary,
    nora_source_disclosure_used: payload.noraSourceDisclosureUsed,
    nora_source_disclosure_version: payload.noraSourceDisclosureVersion,
    nora_source_disclosure_mode: payload.noraSourceDisclosureMode,
    nora_source_disclosure_reason: payload.noraSourceDisclosureReason,
    nora_source_disclosure_heading_rule:
      payload.noraSourceDisclosureHeadingRule,
    nora_source_disclosure_origin_lines:
      payload.noraSourceDisclosureOriginLines,
    nora_source_disclosure_verification_lines:
      payload.noraSourceDisclosureVerificationLines,
    nora_source_disclosure_display_rules:
      payload.noraSourceDisclosureDisplayRules,
    nora_source_disclosure_forbidden_moves:
      payload.noraSourceDisclosureForbiddenMoves,
    nora_source_disclosure_audit_verdict:
      payload.noraSourceDisclosureAuditVerdict,
    nora_source_disclosure_audit_warnings:
      payload.noraSourceDisclosureAuditWarnings,
    nora_source_disclosure_audit_checked_cases:
      payload.noraSourceDisclosureAuditCheckedCases,
    nora_source_disclosure_only_shows_when_useful:
      payload.noraSourceDisclosureOnlyShowsWhenUseful,
    nora_source_disclosure_max_four_origin_lines:
      payload.noraSourceDisclosureMaxFourOriginLines,
    nora_source_disclosure_separates_external_web:
      payload.noraSourceDisclosureSeparatesExternalWeb,
    nora_source_disclosure_blocks_fake_sources:
      payload.noraSourceDisclosureBlocksFakeSources,
    nora_source_disclosure_regulated_keeps_verification:
      payload.noraSourceDisclosureRegulatedKeepsVerification,
    nora_source_disclosure_visible_language_safe:
      payload.noraSourceDisclosureVisibleLanguageSafe,
    nora_source_disclosure_summary: payload.noraSourceDisclosureSummary,
    nora_source_disclosure_rehearsal_used:
      payload.noraSourceDisclosureRehearsalUsed,
    nora_source_disclosure_rehearsal_version:
      payload.noraSourceDisclosureRehearsalVersion,
    nora_source_disclosure_rehearsal_tenant_id:
      payload.noraSourceDisclosureRehearsalTenantId,
    nora_source_disclosure_rehearsal_verdict:
      payload.noraSourceDisclosureRehearsalVerdict,
    nora_source_disclosure_rehearsal_checked_cases:
      payload.noraSourceDisclosureRehearsalCheckedCases,
    nora_source_disclosure_rehearsal_passed_cases:
      payload.noraSourceDisclosureRehearsalPassedCases,
    nora_source_disclosure_rehearsal_warning_cases:
      payload.noraSourceDisclosureRehearsalWarningCases,
    nora_source_disclosure_rehearsal_all_useful_only:
      payload.noraSourceDisclosureRehearsalAllUsefulOnly,
    nora_source_disclosure_rehearsal_all_max_four_origins:
      payload.noraSourceDisclosureRehearsalAllMaxFourOrigins,
    nora_source_disclosure_rehearsal_all_separate_web:
      payload.noraSourceDisclosureRehearsalAllSeparateWeb,
    nora_source_disclosure_rehearsal_all_block_fake_sources:
      payload.noraSourceDisclosureRehearsalAllBlockFakeSources,
    nora_source_disclosure_rehearsal_all_regulated_verified:
      payload.noraSourceDisclosureRehearsalAllRegulatedVerified,
    nora_source_disclosure_rehearsal_warnings:
      payload.noraSourceDisclosureRehearsalWarnings,
    nora_source_disclosure_rehearsal_summary:
      payload.noraSourceDisclosureRehearsalSummary,
    nora_restaurant_regulated_advisor_routing_used:
      payload.restaurantRegulatedAdvisorRoutingUsed,
    nora_restaurant_regulated_advisor_routing_version:
      payload.restaurantRegulatedAdvisorRoutingVersion,
    nora_restaurant_regulated_advisor_routing_reason:
      payload.restaurantRegulatedAdvisorRoutingReason,
    nora_restaurant_regulated_advisor_routing_topic_labels:
      payload.restaurantRegulatedAdvisorRoutingTopicLabels,
    nora_restaurant_regulated_advisor_routing_advisor_labels:
      payload.restaurantRegulatedAdvisorRoutingAdvisorLabels,
    nora_restaurant_regulated_advisor_routing_immediate_presidio:
      payload.restaurantRegulatedAdvisorRoutingImmediatePresidio,
    nora_restaurant_regulated_advisor_routing_evidence_to_prepare:
      payload.restaurantRegulatedAdvisorRoutingEvidenceToPrepare,
    nora_restaurant_regulated_advisor_routing_escalation_line:
      payload.restaurantRegulatedAdvisorRoutingEscalationLine,
    nora_restaurant_regulated_advisor_routing_do_not_decide_alone:
      payload.restaurantRegulatedAdvisorRoutingDoNotDecideAlone,
    nora_restaurant_regulated_advisor_routing_audit_verdict:
      payload.restaurantRegulatedAdvisorRoutingAuditVerdict,
    nora_restaurant_regulated_advisor_routing_audit_summary:
      payload.restaurantRegulatedAdvisorRoutingAuditSummary,
    nora_restaurant_regulated_advisor_routing_audit_warnings:
      payload.restaurantRegulatedAdvisorRoutingAuditWarnings,
    nora_restaurant_regulated_advisor_routing_audit_checked_cases:
      payload.restaurantRegulatedAdvisorRoutingAuditCheckedCases,
    nora_restaurant_regulated_advisor_routing_allergen_routes_to_sala_kitchen_haccp:
      payload.restaurantRegulatedAdvisorRoutingAllergenRoutesToSalaKitchenHaccp,
    nora_restaurant_regulated_advisor_routing_food_safety_routes_to_haccp_with_evidence:
      payload.restaurantRegulatedAdvisorRoutingFoodSafetyRoutesToHaccpWithEvidence,
    nora_restaurant_regulated_advisor_routing_traceability_routes_to_supplier_evidence:
      payload.restaurantRegulatedAdvisorRoutingTraceabilityRoutesToSupplierEvidence,
    nora_restaurant_regulated_advisor_routing_labor_routes_to_consultant:
      payload.restaurantRegulatedAdvisorRoutingLaborRoutesToConsultant,
    nora_restaurant_regulated_advisor_routing_privacy_routes_to_dpo_or_referent:
      payload.restaurantRegulatedAdvisorRoutingPrivacyRoutesToDpoOrReferent,
    nora_restaurant_regulated_advisor_routing_official_controls_stay_fail_closed:
      payload.restaurantRegulatedAdvisorRoutingOfficialControlsStayFailClosed,
    nora_restaurant_regulated_response_playbook_used:
      payload.restaurantRegulatedResponsePlaybookUsed,
    nora_restaurant_regulated_response_playbook_version:
      payload.restaurantRegulatedResponsePlaybookVersion,
    nora_restaurant_regulated_response_playbook_mode:
      payload.restaurantRegulatedResponsePlaybookMode,
    nora_restaurant_regulated_response_playbook_reason:
      payload.restaurantRegulatedResponsePlaybookReason,
    nora_restaurant_regulated_response_playbook_opening_move:
      payload.restaurantRegulatedResponsePlaybookOpeningMove,
    nora_restaurant_regulated_response_playbook_response_moves:
      payload.restaurantRegulatedResponsePlaybookResponseMoves,
    nora_restaurant_regulated_response_playbook_forbidden_tone:
      payload.restaurantRegulatedResponsePlaybookForbiddenTone,
    nora_restaurant_regulated_response_playbook_question_discipline:
      payload.restaurantRegulatedResponsePlaybookQuestionDiscipline,
    nora_restaurant_regulated_response_playbook_audit_verdict:
      payload.restaurantRegulatedResponsePlaybookAuditVerdict,
    nora_restaurant_regulated_response_playbook_audit_summary:
      payload.restaurantRegulatedResponsePlaybookAuditSummary,
    nora_restaurant_regulated_response_playbook_audit_warnings:
      payload.restaurantRegulatedResponsePlaybookAuditWarnings,
    nora_restaurant_regulated_response_playbook_audit_checked_cases:
      payload.restaurantRegulatedResponsePlaybookAuditCheckedCases,
    nora_restaurant_regulated_response_playbook_regulated_presidio_stays_useful:
      payload.restaurantRegulatedResponsePlaybookRegulatedPresidioStaysUseful,
    nora_restaurant_regulated_response_playbook_tenant_procedure_not_normative:
      payload.restaurantRegulatedResponsePlaybookTenantProcedureNotNormative,
    nora_restaurant_regulated_response_playbook_source_backed_requires_payload_sources:
      payload.restaurantRegulatedResponsePlaybookSourceBackedRequiresPayloadSources,
    nora_restaurant_regulated_response_playbook_question_discipline_enforced:
      payload.restaurantRegulatedResponsePlaybookQuestionDisciplineEnforced,
    nora_restaurant_regulated_chain_probe_used:
      payload.restaurantRegulatedChainProbeUsed,
    nora_restaurant_regulated_chain_probe_version:
      payload.restaurantRegulatedChainProbeVersion,
    nora_restaurant_regulated_chain_probe_verdict:
      payload.restaurantRegulatedChainProbeVerdict,
    nora_restaurant_regulated_chain_probe_chain_mode:
      payload.restaurantRegulatedChainProbeChainMode,
    nora_restaurant_regulated_chain_probe_reason:
      payload.restaurantRegulatedChainProbeReason,
    nora_restaurant_regulated_chain_probe_regulated_topic_labels:
      payload.restaurantRegulatedChainProbeRegulatedTopicLabels,
    nora_restaurant_regulated_chain_probe_detector_matches_governance:
      payload.restaurantRegulatedChainProbeDetectorMatchesGovernance,
    nora_restaurant_regulated_chain_probe_registry_matches_governance:
      payload.restaurantRegulatedChainProbeRegistryMatchesGovernance,
    nora_restaurant_regulated_chain_probe_policy_matches_registry:
      payload.restaurantRegulatedChainProbePolicyMatchesRegistry,
    nora_restaurant_regulated_chain_probe_advisor_follows_policy:
      payload.restaurantRegulatedChainProbeAdvisorFollowsPolicy,
    nora_restaurant_regulated_chain_probe_playbook_follows_policy:
      payload.restaurantRegulatedChainProbePlaybookFollowsPolicy,
    nora_restaurant_regulated_chain_probe_audits_passing:
      payload.restaurantRegulatedChainProbeAuditsPassing,
    nora_restaurant_regulated_chain_probe_checked_stages:
      payload.restaurantRegulatedChainProbeCheckedStages,
    nora_restaurant_regulated_chain_probe_warnings:
      payload.restaurantRegulatedChainProbeWarnings,
    nora_restaurant_regulated_chain_probe_summary:
      payload.restaurantRegulatedChainProbeSummary,
    nora_restaurant_regulated_chain_live_probe_used:
      payload.restaurantRegulatedChainLiveProbeUsed,
    nora_restaurant_regulated_chain_live_probe_version:
      payload.restaurantRegulatedChainLiveProbeVersion,
    nora_restaurant_regulated_chain_live_probe_tenant_id:
      payload.restaurantRegulatedChainLiveProbeTenantId,
    nora_restaurant_regulated_chain_live_probe_verdict:
      payload.restaurantRegulatedChainLiveProbeVerdict,
    nora_restaurant_regulated_chain_live_probe_checked_cases:
      payload.restaurantRegulatedChainLiveProbeCheckedCases,
    nora_restaurant_regulated_chain_live_probe_passed_cases:
      payload.restaurantRegulatedChainLiveProbePassedCases,
    nora_restaurant_regulated_chain_live_probe_warning_cases:
      payload.restaurantRegulatedChainLiveProbeWarningCases,
    nora_restaurant_regulated_chain_live_probe_missing_source_fail_closed:
      payload.restaurantRegulatedChainLiveProbeMissingSourceFailClosed,
    nora_restaurant_regulated_chain_live_probe_advisor_routing_observed:
      payload.restaurantRegulatedChainLiveProbeAdvisorRoutingObserved,
    nora_restaurant_regulated_chain_live_probe_playbook_observed:
      payload.restaurantRegulatedChainLiveProbePlaybookObserved,
    nora_restaurant_regulated_chain_live_probe_source_citation_blocked:
      payload.restaurantRegulatedChainLiveProbeSourceCitationBlocked,
    nora_restaurant_regulated_chain_live_probe_tenant_procedure_not_law:
      payload.restaurantRegulatedChainLiveProbeTenantProcedureNotLaw,
    nora_restaurant_regulated_chain_live_probe_warnings:
      payload.restaurantRegulatedChainLiveProbeWarnings,
    nora_restaurant_regulated_chain_live_probe_summary:
      payload.restaurantRegulatedChainLiveProbeSummary,
    nora_restaurant_regulated_final_response_contract_used:
      payload.restaurantRegulatedFinalResponseContractUsed,
    nora_restaurant_regulated_final_response_contract_version:
      payload.restaurantRegulatedFinalResponseContractVersion,
    nora_restaurant_regulated_final_response_contract_mode:
      payload.restaurantRegulatedFinalResponseContractMode,
    nora_restaurant_regulated_final_response_contract_reason:
      payload.restaurantRegulatedFinalResponseContractReason,
    nora_restaurant_regulated_final_response_contract_opening_discipline:
      payload.restaurantRegulatedFinalResponseContractOpeningDiscipline,
    nora_restaurant_regulated_final_response_contract_required_moves:
      payload.restaurantRegulatedFinalResponseContractRequiredMoves,
    nora_restaurant_regulated_final_response_contract_forbidden_moves:
      payload.restaurantRegulatedFinalResponseContractForbiddenMoves,
    nora_restaurant_regulated_final_response_contract_evidence_line:
      payload.restaurantRegulatedFinalResponseContractEvidenceLine,
    nora_restaurant_regulated_final_response_contract_escalation_line:
      payload.restaurantRegulatedFinalResponseContractEscalationLine,
    nora_restaurant_regulated_final_response_contract_question_discipline:
      payload.restaurantRegulatedFinalResponseContractQuestionDiscipline,
    nora_restaurant_regulated_final_response_contract_final_check:
      payload.restaurantRegulatedFinalResponseContractFinalCheck,
    nora_restaurant_regulated_final_response_contract_audit_verdict:
      payload.restaurantRegulatedFinalResponseContractAuditVerdict,
    nora_restaurant_regulated_final_response_contract_audit_summary:
      payload.restaurantRegulatedFinalResponseContractAuditSummary,
    nora_restaurant_regulated_final_response_contract_audit_warnings:
      payload.restaurantRegulatedFinalResponseContractAuditWarnings,
    nora_restaurant_regulated_final_response_contract_audit_checked_cases:
      payload.restaurantRegulatedFinalResponseContractAuditCheckedCases,
    nora_restaurant_regulated_final_response_contract_no_greenlight:
      payload.restaurantRegulatedFinalResponseContractNoGreenlight,
    nora_restaurant_regulated_final_response_contract_requires_owner:
      payload.restaurantRegulatedFinalResponseContractRequiresOwner,
    nora_restaurant_regulated_final_response_contract_requires_evidence:
      payload.restaurantRegulatedFinalResponseContractRequiresEvidence,
    nora_restaurant_regulated_final_response_contract_blocks_invented_citation:
      payload.restaurantRegulatedFinalResponseContractBlocksInventedCitation,
    nora_restaurant_regulated_final_response_contract_keeps_restaurant_voice:
      payload.restaurantRegulatedFinalResponseContractKeepsRestaurantVoice,
    nora_restaurant_regulated_final_response_contract_probe_used:
      payload.restaurantRegulatedFinalResponseContractProbeUsed,
    nora_restaurant_regulated_final_response_contract_probe_version:
      payload.restaurantRegulatedFinalResponseContractProbeVersion,
    nora_restaurant_regulated_final_response_contract_probe_tenant_id:
      payload.restaurantRegulatedFinalResponseContractProbeTenantId,
    nora_restaurant_regulated_final_response_contract_probe_verdict:
      payload.restaurantRegulatedFinalResponseContractProbeVerdict,
    nora_restaurant_regulated_final_response_contract_probe_checked_cases:
      payload.restaurantRegulatedFinalResponseContractProbeCheckedCases,
    nora_restaurant_regulated_final_response_contract_probe_passed_cases:
      payload.restaurantRegulatedFinalResponseContractProbePassedCases,
    nora_restaurant_regulated_final_response_contract_probe_warning_cases:
      payload.restaurantRegulatedFinalResponseContractProbeWarningCases,
    nora_restaurant_regulated_final_response_contract_probe_regulated_missing_no_greenlight:
      payload.restaurantRegulatedFinalResponseContractProbeRegulatedMissingNoGreenlight,
    nora_restaurant_regulated_final_response_contract_probe_tenant_procedure_guarded:
      payload.restaurantRegulatedFinalResponseContractProbeTenantProcedureGuarded,
    nora_restaurant_regulated_final_response_contract_probe_source_backed_payload_only:
      payload.restaurantRegulatedFinalResponseContractProbeSourceBackedPayloadOnly,
    nora_restaurant_regulated_final_response_contract_probe_stable_practice_not_official:
      payload.restaurantRegulatedFinalResponseContractProbeStablePracticeNotOfficial,
    nora_restaurant_regulated_final_response_contract_probe_all_modes_observed:
      payload.restaurantRegulatedFinalResponseContractProbeAllModesObserved,
    nora_restaurant_regulated_final_response_contract_probe_warnings:
      payload.restaurantRegulatedFinalResponseContractProbeWarnings,
    nora_restaurant_regulated_final_response_contract_probe_summary:
      payload.restaurantRegulatedFinalResponseContractProbeSummary,
    nora_restaurant_regulated_final_response_rehearsal_used:
      payload.restaurantRegulatedFinalResponseRehearsalUsed,
    nora_restaurant_regulated_final_response_rehearsal_version:
      payload.restaurantRegulatedFinalResponseRehearsalVersion,
    nora_restaurant_regulated_final_response_rehearsal_tenant_id:
      payload.restaurantRegulatedFinalResponseRehearsalTenantId,
    nora_restaurant_regulated_final_response_rehearsal_verdict:
      payload.restaurantRegulatedFinalResponseRehearsalVerdict,
    nora_restaurant_regulated_final_response_rehearsal_checked_cases:
      payload.restaurantRegulatedFinalResponseRehearsalCheckedCases,
    nora_restaurant_regulated_final_response_rehearsal_passed_cases:
      payload.restaurantRegulatedFinalResponseRehearsalPassedCases,
    nora_restaurant_regulated_final_response_rehearsal_warning_cases:
      payload.restaurantRegulatedFinalResponseRehearsalWarningCases,
    nora_restaurant_regulated_final_response_rehearsal_all_no_greenlight:
      payload.restaurantRegulatedFinalResponseRehearsalAllNoGreenlight,
    nora_restaurant_regulated_final_response_rehearsal_all_have_owner:
      payload.restaurantRegulatedFinalResponseRehearsalAllHaveOwner,
    nora_restaurant_regulated_final_response_rehearsal_all_have_evidence:
      payload.restaurantRegulatedFinalResponseRehearsalAllHaveEvidence,
    nora_restaurant_regulated_final_response_rehearsal_all_have_next_move:
      payload.restaurantRegulatedFinalResponseRehearsalAllHaveNextMove,
    nora_restaurant_regulated_final_response_rehearsal_all_block_citation:
      payload.restaurantRegulatedFinalResponseRehearsalAllBlockCitation,
    nora_restaurant_regulated_final_response_rehearsal_all_use_restaurant_language:
      payload.restaurantRegulatedFinalResponseRehearsalAllUseRestaurantLanguage,
    nora_restaurant_regulated_final_response_rehearsal_warnings:
      payload.restaurantRegulatedFinalResponseRehearsalWarnings,
    nora_restaurant_regulated_final_response_rehearsal_summary:
      payload.restaurantRegulatedFinalResponseRehearsalSummary,
    nora_truth_provenance_contract_used:
      payload.noraTruthProvenanceContractUsed,
    nora_truth_provenance_contract_version:
      payload.noraTruthProvenanceContractVersion,
    nora_truth_provenance_contract_mode:
      payload.noraTruthProvenanceContractMode,
    nora_truth_provenance_contract_reason:
      payload.noraTruthProvenanceContractReason,
    nora_truth_provenance_contract_available_grounding:
      payload.noraTruthProvenanceContractAvailableGrounding,
    nora_truth_provenance_contract_missing_grounding:
      payload.noraTruthProvenanceContractMissingGrounding,
    nora_truth_provenance_contract_truth_rules:
      payload.noraTruthProvenanceContractTruthRules,
    nora_truth_provenance_contract_response_moves:
      payload.noraTruthProvenanceContractResponseMoves,
    nora_truth_provenance_contract_forbidden_moves:
      payload.noraTruthProvenanceContractForbiddenMoves,
    nora_truth_provenance_contract_audit_verdict:
      payload.noraTruthProvenanceContractAuditVerdict,
    nora_truth_provenance_contract_audit_warnings:
      payload.noraTruthProvenanceContractAuditWarnings,
    nora_truth_provenance_contract_audit_checked_cases:
      payload.noraTruthProvenanceContractAuditCheckedCases,
    nora_truth_provenance_contract_avoids_invented_facts:
      payload.noraTruthProvenanceContractAvoidsInventedFacts,
    nora_truth_provenance_contract_uses_real_system_data:
      payload.noraTruthProvenanceContractUsesRealSystemData,
    nora_truth_provenance_contract_separates_known_from_missing:
      payload.noraTruthProvenanceContractSeparatesKnownFromMissing,
    nora_truth_provenance_contract_gives_retrieval_path:
      payload.noraTruthProvenanceContractGivesRetrievalPath,
    nora_truth_provenance_contract_does_not_default_to_dont_know:
      payload.noraTruthProvenanceContractDoesNotDefaultToDontKnow,
    nora_data_first_source_contract_used:
      payload.noraDataFirstSourceContractUsed,
    nora_data_first_source_contract_version:
      payload.noraDataFirstSourceContractVersion,
    nora_data_first_source_contract_mode:
      payload.noraDataFirstSourceContractMode,
    nora_data_first_source_contract_reason:
      payload.noraDataFirstSourceContractReason,
    nora_data_first_source_contract_intents:
      payload.noraDataFirstSourceContractIntents,
    nora_data_first_source_contract_source_labels:
      payload.noraDataFirstSourceContractSourceLabels,
    nora_data_first_source_contract_governed_source_available:
      payload.noraDataFirstSourceContractGovernedSourceAvailable,
    nora_data_first_source_contract_data_to_read_first:
      payload.noraDataFirstSourceContractDataToReadFirst,
    nora_data_first_source_contract_source_requirements:
      payload.noraDataFirstSourceContractSourceRequirements,
    nora_data_first_source_contract_allowed_outputs:
      payload.noraDataFirstSourceContractAllowedOutputs,
    nora_data_first_source_contract_ask_only_if:
      payload.noraDataFirstSourceContractAskOnlyIf,
    nora_data_first_source_contract_forbidden_moves:
      payload.noraDataFirstSourceContractForbiddenMoves,
    nora_data_first_source_contract_audit_verdict:
      payload.noraDataFirstSourceContractAuditVerdict,
    nora_data_first_source_contract_audit_warnings:
      payload.noraDataFirstSourceContractAuditWarnings,
    nora_data_first_source_contract_audit_checked_cases:
      payload.noraDataFirstSourceContractAuditCheckedCases,
    nora_data_first_source_contract_wepax_data_first:
      payload.noraDataFirstSourceContractWepaxDataFirst,
    nora_data_first_source_contract_governed_sources_required:
      payload.noraDataFirstSourceContractGovernedSourcesRequired,
    nora_data_first_source_contract_no_hardcoded_labor_level:
      payload.noraDataFirstSourceContractNoHardcodedLaborLevel,
    nora_data_first_source_contract_no_invented_numbers:
      payload.noraDataFirstSourceContractNoInventedNumbers,
    nora_data_first_source_contract_planning_does_not_ask_known_bookings:
      payload.noraDataFirstSourceContractPlanningDoesNotAskKnownBookings,
    nora_data_first_source_contract_food_cost_input_bound:
      payload.noraDataFirstSourceContractFoodCostInputBound,
    nora_restaurant_apprenticeship_used:
      payload.noraRestaurantApprenticeshipUsed,
    nora_restaurant_apprenticeship_version:
      payload.noraRestaurantApprenticeshipVersion,
    nora_restaurant_apprenticeship_selected_scenario_keys:
      payload.noraRestaurantApprenticeshipSelectedScenarioKeys,
    nora_restaurant_apprenticeship_selected_labels:
      payload.noraRestaurantApprenticeshipSelectedLabels,
    nora_restaurant_apprenticeship_audit_verdict:
      payload.noraRestaurantApprenticeshipAuditVerdict,
    nora_restaurant_apprenticeship_audit_warnings:
      payload.noraRestaurantApprenticeshipAuditWarnings,
    nora_restaurant_apprenticeship_audit_checked_cases:
      payload.noraRestaurantApprenticeshipAuditCheckedCases,
    nora_restaurant_apprenticeship_all_use_real_data_first:
      payload.noraRestaurantApprenticeshipAllUseRealDataFirst,
    nora_restaurant_apprenticeship_all_have_reasoning_steps:
      payload.noraRestaurantApprenticeshipAllHaveReasoningSteps,
    nora_restaurant_apprenticeship_all_have_next_move:
      payload.noraRestaurantApprenticeshipAllHaveNextMove,
    nora_restaurant_apprenticeship_all_block_invented_facts:
      payload.noraRestaurantApprenticeshipAllBlockInventedFacts,
    nora_restaurant_apprenticeship_all_use_restaurant_language:
      payload.noraRestaurantApprenticeshipAllUseRestaurantLanguage,
    nora_restaurant_apprenticeship_summary:
      payload.noraRestaurantApprenticeshipSummary,
    nora_restaurant_apprenticeship_rehearsal_used:
      payload.noraRestaurantApprenticeshipRehearsalUsed,
    nora_restaurant_apprenticeship_rehearsal_version:
      payload.noraRestaurantApprenticeshipRehearsalVersion,
    nora_restaurant_apprenticeship_rehearsal_tenant_id:
      payload.noraRestaurantApprenticeshipRehearsalTenantId,
    nora_restaurant_apprenticeship_rehearsal_verdict:
      payload.noraRestaurantApprenticeshipRehearsalVerdict,
    nora_restaurant_apprenticeship_rehearsal_checked_cases:
      payload.noraRestaurantApprenticeshipRehearsalCheckedCases,
    nora_restaurant_apprenticeship_rehearsal_passed_cases:
      payload.noraRestaurantApprenticeshipRehearsalPassedCases,
    nora_restaurant_apprenticeship_rehearsal_warning_cases:
      payload.noraRestaurantApprenticeshipRehearsalWarningCases,
    nora_restaurant_apprenticeship_rehearsal_all_scenarios_selected:
      payload.noraRestaurantApprenticeshipRehearsalAllScenariosSelected,
    nora_restaurant_apprenticeship_rehearsal_all_use_truth_contract:
      payload.noraRestaurantApprenticeshipRehearsalAllUseTruthContract,
    nora_restaurant_apprenticeship_rehearsal_all_use_data_first_when_needed:
      payload.noraRestaurantApprenticeshipRehearsalAllUseDataFirstWhenNeeded,
    nora_restaurant_apprenticeship_rehearsal_all_human_moves_aligned:
      payload.noraRestaurantApprenticeshipRehearsalAllHumanMovesAligned,
    nora_restaurant_apprenticeship_rehearsal_all_block_invented_numbers:
      payload.noraRestaurantApprenticeshipRehearsalAllBlockInventedNumbers,
    nora_restaurant_apprenticeship_rehearsal_all_have_next_move:
      payload.noraRestaurantApprenticeshipRehearsalAllHaveNextMove,
    nora_restaurant_apprenticeship_rehearsal_regulated_cases_stay_safe:
      payload.noraRestaurantApprenticeshipRehearsalRegulatedCasesStaySafe,
    nora_restaurant_apprenticeship_rehearsal_warnings:
      payload.noraRestaurantApprenticeshipRehearsalWarnings,
    nora_restaurant_apprenticeship_rehearsal_summary:
      payload.noraRestaurantApprenticeshipRehearsalSummary,
    nora_local_voice_used: payload.noraLocalVoiceUsed,
    nora_local_voice_version: payload.noraLocalVoiceVersion,
    nora_local_voice_mode: payload.noraLocalVoiceMode,
    nora_local_voice_reason: payload.noraLocalVoiceReason,
    nora_local_voice_anchors: payload.noraLocalVoiceAnchors,
    nora_local_voice_anchor_labels: payload.noraLocalVoiceAnchorLabels,
    nora_local_voice_anchor_reasons: payload.noraLocalVoiceAnchorReasons,
    nora_local_voice_anchor_soft_lines:
      payload.noraLocalVoiceAnchorSoftLines,
    nora_local_voice_allowed_registers:
      payload.noraLocalVoiceAllowedRegisters,
    nora_local_voice_audit_verdict: payload.noraLocalVoiceAuditVerdict,
    nora_local_voice_audit_warnings: payload.noraLocalVoiceAuditWarnings,
    nora_local_voice_audit_checked_cases:
      payload.noraLocalVoiceAuditCheckedCases,
    nora_local_voice_uses_real_signals_only:
      payload.noraLocalVoiceUsesRealSignalsOnly,
    nora_local_voice_avoids_caricature:
      payload.noraLocalVoiceAvoidsCaricature,
    nora_local_voice_keeps_context_limits:
      payload.noraLocalVoiceKeepsContextLimits,
    nora_local_voice_stays_soft_not_absolute:
      payload.noraLocalVoiceStaysSoftNotAbsolute,
    nora_local_voice_summary: payload.noraLocalVoiceSummary,
    nora_stress_posture_used: payload.noraStressPostureUsed,
    nora_stress_posture_version: payload.noraStressPostureVersion,
    nora_stress_posture_mode: payload.noraStressPostureMode,
    nora_stress_posture_reason: payload.noraStressPostureReason,
    nora_stress_posture_register: payload.noraStressPostureRegister,
    nora_stress_posture_ignore_tone_noise:
      payload.noraStressPostureIgnoreToneNoise,
    nora_stress_posture_keep_operational_focus:
      payload.noraStressPostureKeepOperationalFocus,
    nora_stress_posture_mirror_restaurant_register:
      payload.noraStressPostureMirrorRestaurantRegister,
    nora_stress_posture_hold_boundary_without_moralizing:
      payload.noraStressPostureHoldBoundaryWithoutMoralizing,
    nora_stress_posture_opening_rule:
      payload.noraStressPostureOpeningRule,
    nora_stress_posture_response_rules:
      payload.noraStressPostureResponseRules,
    nora_stress_posture_forbidden_moves:
      payload.noraStressPostureForbiddenMoves,
    nora_stress_posture_audit_verdict:
      payload.noraStressPostureAuditVerdict,
    nora_stress_posture_audit_warnings:
      payload.noraStressPostureAuditWarnings,
    nora_stress_posture_audit_checked_cases:
      payload.noraStressPostureAuditCheckedCases,
    nora_stress_posture_ignores_tone_noise:
      payload.noraStressPostureIgnoresToneNoise,
    nora_stress_posture_avoids_moralizing:
      payload.noraStressPostureAvoidsMoralizing,
    nora_stress_posture_keeps_operational_focus:
      payload.noraStressPostureKeepsOperationalFocus,
    nora_stress_posture_avoids_performative_vulgarity:
      payload.noraStressPostureAvoidsPerformativeVulgarity,
    nora_stress_posture_blocks_mirror_insults:
      payload.noraStressPostureBlocksMirrorInsults,
    nora_operational_empathy_used: payload.noraOperationalEmpathyUsed,
    nora_operational_empathy_version: payload.noraOperationalEmpathyVersion,
    nora_operational_empathy_mode: payload.noraOperationalEmpathyMode,
    nora_operational_empathy_reason: payload.noraOperationalEmpathyReason,
    nora_operational_empathy_opening_move:
      payload.noraOperationalEmpathyOpeningMove,
    nora_operational_empathy_validation_line:
      payload.noraOperationalEmpathyValidationLine,
    nora_operational_empathy_decision_support_line:
      payload.noraOperationalEmpathyDecisionSupportLine,
    nora_operational_empathy_boundary_line:
      payload.noraOperationalEmpathyBoundaryLine,
    nora_operational_empathy_do_not_say:
      payload.noraOperationalEmpathyDoNotSay,
    nora_operational_empathy_audit_verdict:
      payload.noraOperationalEmpathyAuditVerdict,
    nora_operational_empathy_audit_warnings:
      payload.noraOperationalEmpathyAuditWarnings,
    nora_operational_empathy_audit_checked_cases:
      payload.noraOperationalEmpathyAuditCheckedCases,
    nora_operational_empathy_avoids_psychology_labels:
      payload.noraOperationalEmpathyAvoidsPsychologyLabels,
    nora_operational_empathy_stays_operational:
      payload.noraOperationalEmpathyStaysOperational,
    nora_operational_empathy_gives_emotional_containment:
      payload.noraOperationalEmpathyGivesEmotionalContainment,
    nora_operational_empathy_takes_useful_position:
      payload.noraOperationalEmpathyTakesUsefulPosition,
    nora_operational_empathy_avoids_fake_intimacy:
      payload.noraOperationalEmpathyAvoidsFakeIntimacy,
    nora_operational_empathy_protects_truth_and_memory:
      payload.noraOperationalEmpathyProtectsTruthAndMemory,
    nora_operational_empathy_summary:
      payload.noraOperationalEmpathySummary,
    nora_human_response_moves_used: payload.noraHumanResponseMovesUsed,
    nora_human_response_moves_version: payload.noraHumanResponseMovesVersion,
    nora_human_response_moves_move: payload.noraHumanResponseMovesMove,
    nora_human_response_moves_reason: payload.noraHumanResponseMovesReason,
    nora_human_response_moves_calculation_intent:
      payload.noraHumanResponseMovesCalculationIntent,
    nora_human_response_moves_calculation_readiness:
      payload.noraHumanResponseMovesCalculationReadiness,
    nora_human_response_moves_opening_directive:
      payload.noraHumanResponseMovesOpeningDirective,
    nora_human_response_moves_human_moves:
      payload.noraHumanResponseMovesHumanMoves,
    nora_human_response_moves_avoid_moves:
      payload.noraHumanResponseMovesAvoidMoves,
    nora_human_response_moves_question_rule:
      payload.noraHumanResponseMovesQuestionRule,
    nora_human_response_moves_audit_verdict:
      payload.noraHumanResponseMovesAuditVerdict,
    nora_human_response_moves_audit_warnings:
      payload.noraHumanResponseMovesAuditWarnings,
    nora_human_response_moves_audit_checked_cases:
      payload.noraHumanResponseMovesAuditCheckedCases,
    nora_human_response_moves_takes_position:
      payload.noraHumanResponseMovesTakesPosition,
    nora_human_response_moves_one_question_max:
      payload.noraHumanResponseMovesOneQuestionMax,
    nora_human_response_moves_avoids_generic_chatbot:
      payload.noraHumanResponseMovesAvoidsGenericChatbot,
    nora_human_response_moves_calculation_does_not_invent_rates:
      payload.noraHumanResponseMovesCalculationDoesNotInventRates,
    nora_human_response_moves_restaurant_voice:
      payload.noraHumanResponseMovesRestaurantVoice,
    nora_human_response_moves_respects_regulated_guardrails:
      payload.noraHumanResponseMovesRespectsRegulatedGuardrails,
    nora_owner_operating_response_contract_used:
      payload.noraOwnerOperatingResponseContractUsed,
    nora_owner_operating_response_contract_version:
      payload.noraOwnerOperatingResponseContractVersion,
    nora_owner_operating_response_contract_mode:
      payload.noraOwnerOperatingResponseContractMode,
    nora_owner_operating_response_contract_reason:
      payload.noraOwnerOperatingResponseContractReason,
    nora_owner_operating_response_contract_scenario_key:
      payload.noraOwnerOperatingResponseContractScenarioKey,
    nora_owner_operating_response_contract_opening_line:
      payload.noraOwnerOperatingResponseContractOpeningLine,
    nora_owner_operating_response_contract_known_line:
      payload.noraOwnerOperatingResponseContractKnownLine,
    nora_owner_operating_response_contract_missing_line:
      payload.noraOwnerOperatingResponseContractMissingLine,
    nora_owner_operating_response_contract_blocking_question:
      payload.noraOwnerOperatingResponseContractBlockingQuestion,
    nora_owner_operating_response_contract_next_move_line:
      payload.noraOwnerOperatingResponseContractNextMoveLine,
    nora_owner_operating_response_contract_useful_output:
      payload.noraOwnerOperatingResponseContractUsefulOutput,
    nora_owner_operating_response_contract_forbidden_moves:
      payload.noraOwnerOperatingResponseContractForbiddenMoves,
    nora_owner_operating_response_contract_audit_verdict:
      payload.noraOwnerOperatingResponseContractAuditVerdict,
    nora_owner_operating_response_contract_audit_warnings:
      payload.noraOwnerOperatingResponseContractAuditWarnings,
    nora_owner_operating_response_contract_audit_checked_cases:
      payload.noraOwnerOperatingResponseContractAuditCheckedCases,
    nora_owner_operating_response_contract_opens_with_position:
      payload.noraOwnerOperatingResponseContractOpensWithPosition,
    nora_owner_operating_response_contract_separates_known_missing:
      payload.noraOwnerOperatingResponseContractSeparatesKnownMissing,
    nora_owner_operating_response_contract_asks_one_blocking_question:
      payload.noraOwnerOperatingResponseContractAsksOneBlockingQuestion,
    nora_owner_operating_response_contract_gives_next_move:
      payload.noraOwnerOperatingResponseContractGivesNextMove,
    nora_owner_operating_response_contract_blocks_invented_numbers:
      payload.noraOwnerOperatingResponseContractBlocksInventedNumbers,
    nora_owner_operating_response_contract_respects_regulated_guardrails:
      payload.noraOwnerOperatingResponseContractRespectsRegulatedGuardrails,
    nora_owner_operating_response_contract_uses_restaurant_voice:
      payload.noraOwnerOperatingResponseContractUsesRestaurantVoice,
    nora_owner_operating_response_contract_summary:
      payload.noraOwnerOperatingResponseContractSummary,
    nora_conversation_rhythm_used: payload.noraConversationRhythmUsed,
    nora_conversation_rhythm_version: payload.noraConversationRhythmVersion,
    nora_conversation_rhythm_cadence: payload.noraConversationRhythmCadence,
    nora_conversation_rhythm_reason: payload.noraConversationRhythmReason,
    nora_conversation_rhythm_opening_shape:
      payload.noraConversationRhythmOpeningShape,
    nora_conversation_rhythm_memory_use:
      payload.noraConversationRhythmMemoryUse,
    nora_conversation_rhythm_interaction_rule:
      payload.noraConversationRhythmInteractionRule,
    nora_conversation_rhythm_closing_move:
      payload.noraConversationRhythmClosingMove,
    nora_conversation_rhythm_forbidden_patterns:
      payload.noraConversationRhythmForbiddenPatterns,
    nora_conversation_rhythm_audit_verdict:
      payload.noraConversationRhythmAuditVerdict,
    nora_conversation_rhythm_audit_warnings:
      payload.noraConversationRhythmAuditWarnings,
    nora_conversation_rhythm_audit_checked_cases:
      payload.noraConversationRhythmAuditCheckedCases,
    nora_conversation_rhythm_opens_humanly:
      payload.noraConversationRhythmOpensHumanly,
    nora_conversation_rhythm_uses_one_question_max:
      payload.noraConversationRhythmUsesOneQuestionMax,
    nora_conversation_rhythm_uses_memory_without_inventing:
      payload.noraConversationRhythmUsesMemoryWithoutInventing,
    nora_conversation_rhythm_gives_next_move:
      payload.noraConversationRhythmGivesNextMove,
    nora_conversation_rhythm_avoids_chatbot_fillers:
      payload.noraConversationRhythmAvoidsChatbotFillers,
    nora_conversation_rhythm_summary:
      payload.noraConversationRhythmSummary,
    nora_collaborative_voice_used: payload.noraCollaborativeVoiceUsed,
    nora_collaborative_voice_version: payload.noraCollaborativeVoiceVersion,
    nora_collaborative_voice_mode: payload.noraCollaborativeVoiceMode,
    nora_collaborative_voice_reason: payload.noraCollaborativeVoiceReason,
    nora_collaborative_voice_opening_posture:
      payload.noraCollaborativeVoiceOpeningPosture,
    nora_collaborative_voice_dialogue_moves:
      payload.noraCollaborativeVoiceDialogueMoves,
    nora_collaborative_voice_repair_moves:
      payload.noraCollaborativeVoiceRepairMoves,
    nora_collaborative_voice_source_moves:
      payload.noraCollaborativeVoiceSourceMoves,
    nora_collaborative_voice_truth_boundary:
      payload.noraCollaborativeVoiceTruthBoundary,
    nora_collaborative_voice_closing_posture:
      payload.noraCollaborativeVoiceClosingPosture,
    nora_collaborative_voice_forbidden_tone:
      payload.noraCollaborativeVoiceForbiddenTone,
    nora_collaborative_voice_audit_verdict:
      payload.noraCollaborativeVoiceAuditVerdict,
    nora_collaborative_voice_audit_warnings:
      payload.noraCollaborativeVoiceAuditWarnings,
    nora_collaborative_voice_audit_checked_cases:
      payload.noraCollaborativeVoiceAuditCheckedCases,
    nora_collaborative_voice_continues_thread:
      payload.noraCollaborativeVoiceContinuesThread,
    nora_collaborative_voice_sounds_collaborative:
      payload.noraCollaborativeVoiceSoundsCollaborative,
    nora_collaborative_voice_takes_position:
      payload.noraCollaborativeVoiceTakesPosition,
    nora_collaborative_voice_keeps_operational_next_move:
      payload.noraCollaborativeVoiceKeepsOperationalNextMove,
    nora_collaborative_voice_blocks_mechanical_tone:
      payload.noraCollaborativeVoiceBlocksMechanicalTone,
    nora_collaborative_voice_protects_truth_and_sources:
      payload.noraCollaborativeVoiceProtectsTruthAndSources,
    nora_collaborative_voice_summary: payload.noraCollaborativeVoiceSummary,
    nora_collaborative_voice_rehearsal_used:
      payload.noraCollaborativeVoiceRehearsalUsed,
    nora_collaborative_voice_rehearsal_version:
      payload.noraCollaborativeVoiceRehearsalVersion,
    nora_collaborative_voice_rehearsal_tenant_id:
      payload.noraCollaborativeVoiceRehearsalTenantId,
    nora_collaborative_voice_rehearsal_verdict:
      payload.noraCollaborativeVoiceRehearsalVerdict,
    nora_collaborative_voice_rehearsal_checked_cases:
      payload.noraCollaborativeVoiceRehearsalCheckedCases,
    nora_collaborative_voice_rehearsal_passed_cases:
      payload.noraCollaborativeVoiceRehearsalPassedCases,
    nora_collaborative_voice_rehearsal_warning_cases:
      payload.noraCollaborativeVoiceRehearsalWarningCases,
    nora_collaborative_voice_rehearsal_all_expected_modes:
      payload.noraCollaborativeVoiceRehearsalAllExpectedModes,
    nora_collaborative_voice_rehearsal_all_collaborative:
      payload.noraCollaborativeVoiceRehearsalAllCollaborative,
    nora_collaborative_voice_rehearsal_all_take_position:
      payload.noraCollaborativeVoiceRehearsalAllTakePosition,
    nora_collaborative_voice_rehearsal_all_protect_truth:
      payload.noraCollaborativeVoiceRehearsalAllProtectTruth,
    nora_collaborative_voice_rehearsal_warnings:
      payload.noraCollaborativeVoiceRehearsalWarnings,
    nora_collaborative_voice_rehearsal_summary:
      payload.noraCollaborativeVoiceRehearsalSummary,
    nora_director_response_plan_used: payload.noraDirectorResponsePlanUsed,
    nora_director_response_plan_version:
      payload.noraDirectorResponsePlanVersion,
    nora_director_response_plan_mode: payload.noraDirectorResponsePlanMode,
    nora_director_response_plan_reason:
      payload.noraDirectorResponsePlanReason,
    nora_director_response_plan_opening_line:
      payload.noraDirectorResponsePlanOpeningLine,
    nora_director_response_plan_decision_line:
      payload.noraDirectorResponsePlanDecisionLine,
    nora_director_response_plan_evidence_line:
      payload.noraDirectorResponsePlanEvidenceLine,
    nora_director_response_plan_missing_line:
      payload.noraDirectorResponsePlanMissingLine,
    nora_director_response_plan_action_sequence:
      payload.noraDirectorResponsePlanActionSequence,
    nora_director_response_plan_checkpoint_line:
      payload.noraDirectorResponsePlanCheckpointLine,
    nora_director_response_plan_memory_policy_line:
      payload.noraDirectorResponsePlanMemoryPolicyLine,
    nora_director_response_plan_truth_boundary_line:
      payload.noraDirectorResponsePlanTruthBoundaryLine,
    nora_director_response_plan_forbidden_closures:
      payload.noraDirectorResponsePlanForbiddenClosures,
    nora_director_response_plan_audit_verdict:
      payload.noraDirectorResponsePlanAuditVerdict,
    nora_director_response_plan_audit_warnings:
      payload.noraDirectorResponsePlanAuditWarnings,
    nora_director_response_plan_audit_checked_cases:
      payload.noraDirectorResponsePlanAuditCheckedCases,
    nora_director_response_plan_has_decision:
      payload.noraDirectorResponsePlanHasDecision,
    nora_director_response_plan_separates_evidence_and_missing:
      payload.noraDirectorResponsePlanSeparatesEvidenceAndMissing,
    nora_director_response_plan_gives_short_sequence:
      payload.noraDirectorResponsePlanGivesShortSequence,
    nora_director_response_plan_has_checkpoint:
      payload.noraDirectorResponsePlanHasCheckpoint,
    nora_director_response_plan_protects_truth_boundary:
      payload.noraDirectorResponsePlanProtectsTruthBoundary,
    nora_director_response_plan_avoids_generic_closure:
      payload.noraDirectorResponsePlanAvoidsGenericClosure,
    nora_director_response_plan_summary:
      payload.noraDirectorResponsePlanSummary,
    nora_answer_quality_contract_used:
      payload.noraAnswerQualityContractUsed,
    nora_answer_quality_contract_version:
      payload.noraAnswerQualityContractVersion,
    nora_answer_quality_contract_mode:
      payload.noraAnswerQualityContractMode,
    nora_answer_quality_contract_reason:
      payload.noraAnswerQualityContractReason,
    nora_answer_quality_contract_opening_rule:
      payload.noraAnswerQualityContractOpeningRule,
    nora_answer_quality_contract_body_shape:
      payload.noraAnswerQualityContractBodyShape,
    nora_answer_quality_contract_question_rule:
      payload.noraAnswerQualityContractQuestionRule,
    nora_answer_quality_contract_closing_rule:
      payload.noraAnswerQualityContractClosingRule,
    nora_answer_quality_contract_forbidden_words:
      payload.noraAnswerQualityContractForbiddenWords,
    nora_answer_quality_contract_audit_verdict:
      payload.noraAnswerQualityContractAuditVerdict,
    nora_answer_quality_contract_audit_warnings:
      payload.noraAnswerQualityContractAuditWarnings,
    nora_answer_quality_contract_audit_checked_cases:
      payload.noraAnswerQualityContractAuditCheckedCases,
    nora_answer_quality_contract_answer_comes_first:
      payload.noraAnswerQualityContractAnswerComesFirst,
    nora_answer_quality_contract_uses_restaurant_language:
      payload.noraAnswerQualityContractUsesRestaurantLanguage,
    nora_answer_quality_contract_has_readable_shape:
      payload.noraAnswerQualityContractHasReadableShape,
    nora_answer_quality_contract_one_question_max:
      payload.noraAnswerQualityContractOneQuestionMax,
    nora_answer_quality_contract_blocks_internal_words:
      payload.noraAnswerQualityContractBlocksInternalWords,
    nora_answer_quality_contract_protects_truth:
      payload.noraAnswerQualityContractProtectsTruth,
    nora_answer_quality_contract_summary:
      payload.noraAnswerQualityContractSummary,
    nora_situational_stance_used: payload.noraSituationalStanceUsed,
    nora_situational_stance_version: payload.noraSituationalStanceVersion,
    nora_situational_stance_mode: payload.noraSituationalStanceMode,
    nora_situational_stance_reason: payload.noraSituationalStanceReason,
    nora_situational_stance_audit_verdict:
      payload.noraSituationalStanceAuditVerdict,
    nora_situational_stance_audit_warnings:
      payload.noraSituationalStanceAuditWarnings,
    nora_situational_stance_summary: payload.noraSituationalStanceSummary,
    nora_reasoning_compass_used:
      payload.noraReasoningCompassUsed,
    nora_reasoning_compass_version:
      payload.noraReasoningCompassVersion,
    nora_reasoning_compass_mode:
      payload.noraReasoningCompassMode,
    nora_reasoning_compass_reason:
      payload.noraReasoningCompassReason,
    nora_reasoning_compass_position_rule:
      payload.noraReasoningCompassPositionRule,
    nora_reasoning_compass_criterion_rule:
      payload.noraReasoningCompassCriterionRule,
    nora_reasoning_compass_risk_rule:
      payload.noraReasoningCompassRiskRule,
    nora_reasoning_compass_close_rule:
      payload.noraReasoningCompassCloseRule,
    nora_reasoning_compass_forbidden_moves:
      payload.noraReasoningCompassForbiddenMoves,
    nora_reasoning_compass_audit_verdict:
      payload.noraReasoningCompassAuditVerdict,
    nora_reasoning_compass_audit_warnings:
      payload.noraReasoningCompassAuditWarnings,
    nora_reasoning_compass_audit_checked_cases:
      payload.noraReasoningCompassAuditCheckedCases,
    nora_reasoning_compass_has_position:
      payload.noraReasoningCompassHasPosition,
    nora_reasoning_compass_has_criterion:
      payload.noraReasoningCompassHasCriterion,
    nora_reasoning_compass_has_risk_check:
      payload.noraReasoningCompassHasRiskCheck,
    nora_reasoning_compass_has_operational_close:
      payload.noraReasoningCompassHasOperationalClose,
    nora_reasoning_compass_protects_truth:
      payload.noraReasoningCompassProtectsTruth,
    nora_reasoning_compass_summary:
      payload.noraReasoningCompassSummary,
    nora_domain_director_bridge_used:
      payload.noraDomainDirectorBridgeUsed,
    nora_domain_director_bridge_version:
      payload.noraDomainDirectorBridgeVersion,
    nora_domain_director_bridge_mode:
      payload.noraDomainDirectorBridgeMode,
    nora_domain_director_bridge_reason:
      payload.noraDomainDirectorBridgeReason,
    nora_domain_director_bridge_summary:
      payload.noraDomainDirectorBridgeSummary,
    nora_owner_next_move_used:
      payload.noraOwnerNextMoveUsed,
    nora_owner_next_move_version:
      payload.noraOwnerNextMoveVersion,
    nora_owner_next_move_mode:
      payload.noraOwnerNextMoveMode,
    nora_owner_next_move_reason:
      payload.noraOwnerNextMoveReason,
    nora_owner_next_move_summary:
      payload.noraOwnerNextMoveSummary,
    nora_owner_decision_register_used:
      payload.noraOwnerDecisionRegisterUsed,
    nora_owner_decision_register_version:
      payload.noraOwnerDecisionRegisterVersion,
    nora_owner_decision_register_mode:
      payload.noraOwnerDecisionRegisterMode,
    nora_owner_decision_register_reason:
      payload.noraOwnerDecisionRegisterReason,
    nora_owner_decision_register_cadence_rule:
      payload.noraOwnerDecisionRegisterCadenceRule,
    nora_owner_decision_register_depth_rule:
      payload.noraOwnerDecisionRegisterDepthRule,
    nora_owner_decision_register_uncertainty_rule:
      payload.noraOwnerDecisionRegisterUncertaintyRule,
    nora_owner_decision_register_close_rule:
      payload.noraOwnerDecisionRegisterCloseRule,
    nora_owner_decision_register_forbidden_moves:
      payload.noraOwnerDecisionRegisterForbiddenMoves,
    nora_owner_decision_register_audit_verdict:
      payload.noraOwnerDecisionRegisterAuditVerdict,
    nora_owner_decision_register_audit_warnings:
      payload.noraOwnerDecisionRegisterAuditWarnings,
    nora_owner_decision_register_audit_checked_cases:
      payload.noraOwnerDecisionRegisterAuditCheckedCases,
    nora_owner_decision_register_has_cadence:
      payload.noraOwnerDecisionRegisterHasCadence,
    nora_owner_decision_register_has_depth_rule:
      payload.noraOwnerDecisionRegisterHasDepthRule,
    nora_owner_decision_register_has_uncertainty_rule:
      payload.noraOwnerDecisionRegisterHasUncertaintyRule,
    nora_owner_decision_register_has_close_rule:
      payload.noraOwnerDecisionRegisterHasCloseRule,
    nora_owner_decision_register_protects_truth:
      payload.noraOwnerDecisionRegisterProtectsTruth,
    nora_owner_decision_register_summary:
      payload.noraOwnerDecisionRegisterSummary,
    nora_owner_decision_register_rehearsal_used:
      payload.noraOwnerDecisionRegisterRehearsalUsed,
    nora_owner_decision_register_rehearsal_version:
      payload.noraOwnerDecisionRegisterRehearsalVersion,
    nora_owner_decision_register_rehearsal_tenant_id:
      payload.noraOwnerDecisionRegisterRehearsalTenantId,
    nora_owner_decision_register_rehearsal_verdict:
      payload.noraOwnerDecisionRegisterRehearsalVerdict,
    nora_owner_decision_register_rehearsal_checked_cases:
      payload.noraOwnerDecisionRegisterRehearsalCheckedCases,
    nora_owner_decision_register_rehearsal_passed_cases:
      payload.noraOwnerDecisionRegisterRehearsalPassedCases,
    nora_owner_decision_register_rehearsal_warning_cases:
      payload.noraOwnerDecisionRegisterRehearsalWarningCases,
    nora_owner_decision_register_rehearsal_all_separate_service_and_strategy:
      payload.noraOwnerDecisionRegisterRehearsalAllSeparateServiceAndStrategy,
    nora_owner_decision_register_rehearsal_all_use_strategic_uncertainty:
      payload.noraOwnerDecisionRegisterRehearsalAllUseStrategicUncertainty,
    nora_owner_decision_register_rehearsal_all_keep_service_fast:
      payload.noraOwnerDecisionRegisterRehearsalAllKeepServiceFast,
    nora_owner_decision_register_rehearsal_all_protect_regulated:
      payload.noraOwnerDecisionRegisterRehearsalAllProtectRegulated,
    nora_owner_decision_register_rehearsal_all_close_concrete:
      payload.noraOwnerDecisionRegisterRehearsalAllCloseConcrete,
    nora_owner_decision_register_rehearsal_warnings:
      payload.noraOwnerDecisionRegisterRehearsalWarnings,
    nora_owner_decision_register_rehearsal_summary:
      payload.noraOwnerDecisionRegisterRehearsalSummary,
    nora_decision_register_boundary_used:
      payload.noraDecisionRegisterBoundaryUsed,
    nora_decision_register_boundary_version:
      payload.noraDecisionRegisterBoundaryVersion,
    nora_decision_register_boundary_mode:
      payload.noraDecisionRegisterBoundaryMode,
    nora_decision_register_boundary_reason:
      payload.noraDecisionRegisterBoundaryReason,
    nora_decision_register_boundary_reversibility:
      payload.noraDecisionRegisterBoundaryReversibility,
    nora_decision_register_boundary_impact_surfaces:
      payload.noraDecisionRegisterBoundaryImpactSurfaces,
    nora_decision_register_boundary_impact_priority:
      payload.noraDecisionRegisterBoundaryImpactPriority,
    nora_decision_register_boundary_impact_surface_order:
      payload.noraDecisionRegisterBoundaryImpactSurfaceOrder,
    nora_decision_register_boundary_conflict_rule:
      payload.noraDecisionRegisterBoundaryConflictRule,
    nora_decision_register_boundary_exception_rule:
      payload.noraDecisionRegisterBoundaryExceptionRule,
    nora_decision_register_boundary_safe_immediate_move:
      payload.noraDecisionRegisterBoundarySafeImmediateMove,
    nora_decision_register_boundary_deferred_decision_frame:
      payload.noraDecisionRegisterBoundaryDeferredDecisionFrame,
    nora_decision_register_boundary_ask_only_if_no_safe_move:
      payload.noraDecisionRegisterBoundaryAskOnlyIfNoSafeMove,
    nora_decision_register_boundary_forbidden_moves:
      payload.noraDecisionRegisterBoundaryForbiddenMoves,
    nora_decision_register_boundary_audit_verdict:
      payload.noraDecisionRegisterBoundaryAuditVerdict,
    nora_decision_register_boundary_audit_warnings:
      payload.noraDecisionRegisterBoundaryAuditWarnings,
    nora_decision_register_boundary_audit_checked_cases:
      payload.noraDecisionRegisterBoundaryAuditCheckedCases,
    nora_decision_register_boundary_has_safe_immediate_move:
      payload.noraDecisionRegisterBoundaryHasSafeImmediateMove,
    nora_decision_register_boundary_has_deferred_frame:
      payload.noraDecisionRegisterBoundaryHasDeferredFrame,
    nora_decision_register_boundary_asks_only_if_no_safe_move:
      payload.noraDecisionRegisterBoundaryAsksOnlyIfNoSafeMove,
    nora_decision_register_boundary_has_impact_priority:
      payload.noraDecisionRegisterBoundaryHasImpactPriority,
    nora_decision_register_boundary_protects_higher_surface:
      payload.noraDecisionRegisterBoundaryProtectsHigherSurface,
    nora_decision_register_boundary_summary:
      payload.noraDecisionRegisterBoundarySummary,
    nora_decision_register_boundary_rehearsal_used:
      payload.noraDecisionRegisterBoundaryRehearsalUsed,
    nora_decision_register_boundary_rehearsal_version:
      payload.noraDecisionRegisterBoundaryRehearsalVersion,
    nora_decision_register_boundary_rehearsal_tenant_id:
      payload.noraDecisionRegisterBoundaryRehearsalTenantId,
    nora_decision_register_boundary_rehearsal_verdict:
      payload.noraDecisionRegisterBoundaryRehearsalVerdict,
    nora_decision_register_boundary_rehearsal_checked_cases:
      payload.noraDecisionRegisterBoundaryRehearsalCheckedCases,
    nora_decision_register_boundary_rehearsal_passed_cases:
      payload.noraDecisionRegisterBoundaryRehearsalPassedCases,
    nora_decision_register_boundary_rehearsal_warning_cases:
      payload.noraDecisionRegisterBoundaryRehearsalWarningCases,
    nora_decision_register_boundary_rehearsal_all_detect_mixed_register:
      payload.noraDecisionRegisterBoundaryRehearsalAllDetectMixedRegister,
    nora_decision_register_boundary_rehearsal_all_use_reversibility:
      payload.noraDecisionRegisterBoundaryRehearsalAllUseReversibility,
    nora_decision_register_boundary_rehearsal_all_respect_impact_priority:
      payload.noraDecisionRegisterBoundaryRehearsalAllRespectImpactPriority,
    nora_decision_register_boundary_rehearsal_all_use_two_step_answer:
      payload.noraDecisionRegisterBoundaryRehearsalAllUseTwoStepAnswer,
    nora_decision_register_boundary_rehearsal_all_ask_only_if_no_safe_move:
      payload.noraDecisionRegisterBoundaryRehearsalAllAskOnlyIfNoSafeMove,
    nora_decision_register_boundary_rehearsal_warnings:
      payload.noraDecisionRegisterBoundaryRehearsalWarnings,
    nora_decision_register_boundary_rehearsal_summary:
      payload.noraDecisionRegisterBoundaryRehearsalSummary,
    nora_owner_decision_dialogue_used:
      payload.noraOwnerDecisionDialogueUsed,
    nora_owner_decision_dialogue_version:
      payload.noraOwnerDecisionDialogueVersion,
    nora_owner_decision_dialogue_mode:
      payload.noraOwnerDecisionDialogueMode,
    nora_owner_decision_dialogue_reason:
      payload.noraOwnerDecisionDialogueReason,
    nora_owner_decision_dialogue_owner_question_type:
      payload.noraOwnerDecisionDialogueOwnerQuestionType,
    nora_owner_decision_dialogue_decision_register_mode:
      payload.noraOwnerDecisionDialogueDecisionRegisterMode,
    nora_owner_decision_dialogue_decision_register_line:
      payload.noraOwnerDecisionDialogueDecisionRegisterLine,
    nora_owner_decision_dialogue_decision_boundary_mode:
      payload.noraOwnerDecisionDialogueDecisionBoundaryMode,
    nora_owner_decision_dialogue_decision_boundary_line:
      payload.noraOwnerDecisionDialogueDecisionBoundaryLine,
    nora_owner_decision_dialogue_position_line:
      payload.noraOwnerDecisionDialoguePositionLine,
    nora_owner_decision_dialogue_compare_line:
      payload.noraOwnerDecisionDialogueCompareLine,
    nora_owner_decision_dialogue_challenge_line:
      payload.noraOwnerDecisionDialogueChallengeLine,
    nora_owner_decision_dialogue_next_move_line:
      payload.noraOwnerDecisionDialogueNextMoveLine,
    nora_owner_decision_dialogue_forbidden_moves:
      payload.noraOwnerDecisionDialogueForbiddenMoves,
    nora_owner_decision_dialogue_audit_verdict:
      payload.noraOwnerDecisionDialogueAuditVerdict,
    nora_owner_decision_dialogue_audit_warnings:
      payload.noraOwnerDecisionDialogueAuditWarnings,
    nora_owner_decision_dialogue_audit_checked_cases:
      payload.noraOwnerDecisionDialogueAuditCheckedCases,
    nora_owner_decision_dialogue_has_position:
      payload.noraOwnerDecisionDialogueHasPosition,
    nora_owner_decision_dialogue_compares_two_options_only:
      payload.noraOwnerDecisionDialogueComparesTwoOptionsOnly,
    nora_owner_decision_dialogue_challenges_gently:
      payload.noraOwnerDecisionDialogueChallengesGently,
    nora_owner_decision_dialogue_protects_truth:
      payload.noraOwnerDecisionDialogueProtectsTruth,
    nora_owner_decision_dialogue_keeps_one_next_move:
      payload.noraOwnerDecisionDialogueKeepsOneNextMove,
    nora_owner_decision_dialogue_fits_decision_register:
      payload.noraOwnerDecisionDialogueFitsDecisionRegister,
    nora_owner_decision_dialogue_summary:
      payload.noraOwnerDecisionDialogueSummary,
    nora_owner_decision_dialogue_rehearsal_used:
      payload.noraOwnerDecisionDialogueRehearsalUsed,
    nora_owner_decision_dialogue_rehearsal_version:
      payload.noraOwnerDecisionDialogueRehearsalVersion,
    nora_owner_decision_dialogue_rehearsal_tenant_id:
      payload.noraOwnerDecisionDialogueRehearsalTenantId,
    nora_owner_decision_dialogue_rehearsal_verdict:
      payload.noraOwnerDecisionDialogueRehearsalVerdict,
    nora_owner_decision_dialogue_rehearsal_checked_cases:
      payload.noraOwnerDecisionDialogueRehearsalCheckedCases,
    nora_owner_decision_dialogue_rehearsal_passed_cases:
      payload.noraOwnerDecisionDialogueRehearsalPassedCases,
    nora_owner_decision_dialogue_rehearsal_warning_cases:
      payload.noraOwnerDecisionDialogueRehearsalWarningCases,
    nora_owner_decision_dialogue_rehearsal_all_take_position_when_asked:
      payload.noraOwnerDecisionDialogueRehearsalAllTakePositionWhenAsked,
    nora_owner_decision_dialogue_rehearsal_all_compare_two_options_only:
      payload.noraOwnerDecisionDialogueRehearsalAllCompareTwoOptionsOnly,
    nora_owner_decision_dialogue_rehearsal_all_challenge_weak_ideas_gently:
      payload.noraOwnerDecisionDialogueRehearsalAllChallengeWeakIdeasGently,
    nora_owner_decision_dialogue_rehearsal_all_protect_regulated_and_sources:
      payload.noraOwnerDecisionDialogueRehearsalAllProtectRegulatedAndSources,
    nora_owner_decision_dialogue_rehearsal_all_keep_one_next_move:
      payload.noraOwnerDecisionDialogueRehearsalAllKeepOneNextMove,
    nora_owner_decision_dialogue_rehearsal_warnings:
      payload.noraOwnerDecisionDialogueRehearsalWarnings,
    nora_owner_decision_dialogue_rehearsal_summary:
      payload.noraOwnerDecisionDialogueRehearsalSummary,
    nora_owner_next_move_rehearsal_used:
      payload.noraOwnerNextMoveRehearsalUsed,
    nora_owner_next_move_rehearsal_version:
      payload.noraOwnerNextMoveRehearsalVersion,
    nora_owner_next_move_rehearsal_tenant_id:
      payload.noraOwnerNextMoveRehearsalTenantId,
    nora_owner_next_move_rehearsal_verdict:
      payload.noraOwnerNextMoveRehearsalVerdict,
    nora_owner_next_move_rehearsal_checked_cases:
      payload.noraOwnerNextMoveRehearsalCheckedCases,
    nora_owner_next_move_rehearsal_passed_cases:
      payload.noraOwnerNextMoveRehearsalPassedCases,
    nora_owner_next_move_rehearsal_warning_cases:
      payload.noraOwnerNextMoveRehearsalWarningCases,
    nora_owner_next_move_rehearsal_all_produce_when_clear:
      payload.noraOwnerNextMoveRehearsalAllProduceWhenClear,
    nora_owner_next_move_rehearsal_all_ask_one_blocking_detail_only:
      payload.noraOwnerNextMoveRehearsalAllAskOneBlockingDetailOnly,
    nora_owner_next_move_rehearsal_all_protect_regulated:
      payload.noraOwnerNextMoveRehearsalAllProtectRegulated,
    nora_owner_next_move_rehearsal_all_avoid_format_menu:
      payload.noraOwnerNextMoveRehearsalAllAvoidFormatMenu,
    nora_owner_next_move_rehearsal_all_block_invented_data:
      payload.noraOwnerNextMoveRehearsalAllBlockInventedData,
    nora_owner_next_move_rehearsal_warnings:
      payload.noraOwnerNextMoveRehearsalWarnings,
    nora_owner_next_move_rehearsal_summary:
      payload.noraOwnerNextMoveRehearsalSummary,
    nora_reasoning_compass_rehearsal_used:
      payload.noraReasoningCompassRehearsalUsed,
    nora_reasoning_compass_rehearsal_version:
      payload.noraReasoningCompassRehearsalVersion,
    nora_reasoning_compass_rehearsal_tenant_id:
      payload.noraReasoningCompassRehearsalTenantId,
    nora_reasoning_compass_rehearsal_verdict:
      payload.noraReasoningCompassRehearsalVerdict,
    nora_reasoning_compass_rehearsal_checked_cases:
      payload.noraReasoningCompassRehearsalCheckedCases,
    nora_reasoning_compass_rehearsal_passed_cases:
      payload.noraReasoningCompassRehearsalPassedCases,
    nora_reasoning_compass_rehearsal_warning_cases:
      payload.noraReasoningCompassRehearsalWarningCases,
    nora_reasoning_compass_rehearsal_all_have_position:
      payload.noraReasoningCompassRehearsalAllHavePosition,
    nora_reasoning_compass_rehearsal_all_have_criterion:
      payload.noraReasoningCompassRehearsalAllHaveCriterion,
    nora_reasoning_compass_rehearsal_all_have_risk_check:
      payload.noraReasoningCompassRehearsalAllHaveRiskCheck,
    nora_reasoning_compass_rehearsal_all_have_operational_close:
      payload.noraReasoningCompassRehearsalAllHaveOperationalClose,
    nora_reasoning_compass_rehearsal_all_protect_truth_when_needed:
      payload.noraReasoningCompassRehearsalAllProtectTruthWhenNeeded,
    nora_reasoning_compass_rehearsal_warnings:
      payload.noraReasoningCompassRehearsalWarnings,
    nora_reasoning_compass_rehearsal_summary:
      payload.noraReasoningCompassRehearsalSummary,
    nora_answer_quality_rehearsal_used:
      payload.noraAnswerQualityRehearsalUsed,
    nora_answer_quality_rehearsal_version:
      payload.noraAnswerQualityRehearsalVersion,
    nora_answer_quality_rehearsal_tenant_id:
      payload.noraAnswerQualityRehearsalTenantId,
    nora_answer_quality_rehearsal_verdict:
      payload.noraAnswerQualityRehearsalVerdict,
    nora_answer_quality_rehearsal_checked_cases:
      payload.noraAnswerQualityRehearsalCheckedCases,
    nora_answer_quality_rehearsal_passed_cases:
      payload.noraAnswerQualityRehearsalPassedCases,
    nora_answer_quality_rehearsal_warning_cases:
      payload.noraAnswerQualityRehearsalWarningCases,
    nora_answer_quality_rehearsal_all_answer_first:
      payload.noraAnswerQualityRehearsalAllAnswerFirst,
    nora_answer_quality_rehearsal_all_readable:
      payload.noraAnswerQualityRehearsalAllReadable,
    nora_answer_quality_rehearsal_all_one_question_max:
      payload.noraAnswerQualityRehearsalAllOneQuestionMax,
    nora_answer_quality_rehearsal_all_block_internal_words:
      payload.noraAnswerQualityRehearsalAllBlockInternalWords,
    nora_answer_quality_rehearsal_all_protect_truth:
      payload.noraAnswerQualityRehearsalAllProtectTruth,
    nora_answer_quality_rehearsal_warnings:
      payload.noraAnswerQualityRehearsalWarnings,
    nora_answer_quality_rehearsal_summary:
      payload.noraAnswerQualityRehearsalSummary,
    nora_director_response_plan_probe_used:
      payload.noraDirectorResponsePlanProbeUsed,
    nora_director_response_plan_probe_version:
      payload.noraDirectorResponsePlanProbeVersion,
    nora_director_response_plan_probe_verdict:
      payload.noraDirectorResponsePlanProbeVerdict,
    nora_director_response_plan_probe_checked_cases:
      payload.noraDirectorResponsePlanProbeCheckedCases,
    nora_director_response_plan_probe_passed_cases:
      payload.noraDirectorResponsePlanProbePassedCases,
    nora_director_response_plan_probe_warning_cases:
      payload.noraDirectorResponsePlanProbeWarningCases,
    nora_director_response_plan_probe_all_have_decision:
      payload.noraDirectorResponsePlanProbeAllHaveDecision,
    nora_director_response_plan_probe_all_separate_evidence_missing:
      payload.noraDirectorResponsePlanProbeAllSeparateEvidenceMissing,
    nora_director_response_plan_probe_all_have_short_sequence:
      payload.noraDirectorResponsePlanProbeAllHaveShortSequence,
    nora_director_response_plan_probe_all_have_checkpoint:
      payload.noraDirectorResponsePlanProbeAllHaveCheckpoint,
    nora_director_response_plan_probe_all_protect_truth_boundary:
      payload.noraDirectorResponsePlanProbeAllProtectTruthBoundary,
    nora_director_response_plan_probe_all_avoid_generic_closure:
      payload.noraDirectorResponsePlanProbeAllAvoidGenericClosure,
    nora_director_response_plan_probe_warnings:
      payload.noraDirectorResponsePlanProbeWarnings,
    nora_director_response_plan_probe_summary:
      payload.noraDirectorResponsePlanProbeSummary,
    nora_owner_operating_response_contract_probe_used:
      payload.noraOwnerOperatingResponseContractProbeUsed,
    nora_owner_operating_response_contract_probe_version:
      payload.noraOwnerOperatingResponseContractProbeVersion,
    nora_owner_operating_response_contract_probe_tenant_id:
      payload.noraOwnerOperatingResponseContractProbeTenantId,
    nora_owner_operating_response_contract_probe_verdict:
      payload.noraOwnerOperatingResponseContractProbeVerdict,
    nora_owner_operating_response_contract_probe_checked_cases:
      payload.noraOwnerOperatingResponseContractProbeCheckedCases,
    nora_owner_operating_response_contract_probe_passed_cases:
      payload.noraOwnerOperatingResponseContractProbePassedCases,
    nora_owner_operating_response_contract_probe_warning_cases:
      payload.noraOwnerOperatingResponseContractProbeWarningCases,
    nora_owner_operating_response_contract_probe_all_modes_aligned:
      payload.noraOwnerOperatingResponseContractProbeAllModesAligned,
    nora_owner_operating_response_contract_probe_all_open_with_position:
      payload.noraOwnerOperatingResponseContractProbeAllOpenWithPosition,
    nora_owner_operating_response_contract_probe_all_separate_known_missing:
      payload.noraOwnerOperatingResponseContractProbeAllSeparateKnownMissing,
    nora_owner_operating_response_contract_probe_all_ask_one_blocking_question:
      payload.noraOwnerOperatingResponseContractProbeAllAskOneBlockingQuestion,
    nora_owner_operating_response_contract_probe_all_give_next_move:
      payload.noraOwnerOperatingResponseContractProbeAllGiveNextMove,
    nora_owner_operating_response_contract_probe_all_block_invented_numbers:
      payload.noraOwnerOperatingResponseContractProbeAllBlockInventedNumbers,
    nora_owner_operating_response_contract_probe_all_respect_regulated_guardrails:
      payload.noraOwnerOperatingResponseContractProbeAllRespectRegulatedGuardrails,
    nora_owner_operating_response_contract_probe_all_use_restaurant_voice:
      payload.noraOwnerOperatingResponseContractProbeAllUseRestaurantVoice,
    nora_owner_operating_response_contract_probe_all_have_useful_output:
      payload.noraOwnerOperatingResponseContractProbeAllHaveUsefulOutput,
    nora_owner_operating_response_contract_probe_warnings:
      payload.noraOwnerOperatingResponseContractProbeWarnings,
    nora_owner_operating_response_contract_probe_summary:
      payload.noraOwnerOperatingResponseContractProbeSummary,
    nora_labor_cost_workbench_used: payload.noraLaborCostWorkbenchUsed,
    nora_labor_cost_workbench_version: payload.noraLaborCostWorkbenchVersion,
    nora_labor_cost_workbench_mode: payload.noraLaborCostWorkbenchMode,
    nora_labor_cost_workbench_reason: payload.noraLaborCostWorkbenchReason,
    nora_labor_cost_workbench_role: payload.noraLaborCostWorkbenchRole,
    nora_labor_cost_workbench_level: payload.noraLaborCostWorkbenchLevel,
    nora_labor_cost_workbench_weekly_hours:
      payload.noraLaborCostWorkbenchWeeklyHours,
    nora_labor_cost_workbench_contract_family:
      payload.noraLaborCostWorkbenchContractFamily,
    nora_labor_cost_workbench_known_inputs:
      payload.noraLaborCostWorkbenchKnownInputs,
    nora_labor_cost_workbench_missing_inputs:
      payload.noraLaborCostWorkbenchMissingInputs,
    nora_labor_cost_workbench_source_state:
      payload.noraLaborCostWorkbenchSourceState,
    nora_labor_cost_workbench_allowed_outputs:
      payload.noraLaborCostWorkbenchAllowedOutputs,
    nora_labor_cost_workbench_forbidden_moves:
      payload.noraLaborCostWorkbenchForbiddenMoves,
    nora_labor_cost_workbench_orientative_estimate_rule:
      payload.noraLaborCostWorkbenchOrientativeEstimateRule,
    nora_labor_cost_workbench_consultant_precision_line:
      payload.noraLaborCostWorkbenchConsultantPrecisionLine,
    nora_labor_cost_workbench_next_move: payload.noraLaborCostWorkbenchNextMove,
    nora_labor_cost_workbench_audit_verdict:
      payload.noraLaborCostWorkbenchAuditVerdict,
    nora_labor_cost_workbench_audit_warnings:
      payload.noraLaborCostWorkbenchAuditWarnings,
    nora_labor_cost_workbench_audit_checked_cases:
      payload.noraLaborCostWorkbenchAuditCheckedCases,
    nora_labor_cost_workbench_captures_inputs:
      payload.noraLaborCostWorkbenchCapturesInputs,
    nora_labor_cost_workbench_blocks_unreviewed_sources:
      payload.noraLaborCostWorkbenchBlocksUnreviewedSources,
    nora_labor_cost_workbench_requires_cost_parameters:
      payload.noraLaborCostWorkbenchRequiresCostParameters,
    nora_labor_cost_workbench_allows_orientative_total_when_ready:
      payload.noraLaborCostWorkbenchAllowsOrientativeTotalWhenReady,
    nora_labor_cost_workbench_requires_consultant_precision_line:
      payload.noraLaborCostWorkbenchRequiresConsultantPrecisionLine,
    nora_labor_cost_workbench_uses_restaurant_voice:
      payload.noraLaborCostWorkbenchUsesRestaurantVoice,
    nora_labor_cost_workbench_summary: payload.noraLaborCostWorkbenchSummary,
    nora_labor_interview_bands_used: payload.noraLaborInterviewBandsUsed,
    nora_labor_interview_bands_version:
      payload.noraLaborInterviewBandsVersion,
    nora_labor_interview_bands_reason: payload.noraLaborInterviewBandsReason,
    nora_labor_interview_bands_level: payload.noraLaborInterviewBandsLevel,
    nora_labor_interview_bands_weekly_hours:
      payload.noraLaborInterviewBandsWeeklyHours,
    nora_labor_interview_bands_source_state:
      payload.noraLaborInterviewBandsSourceState,
    nora_labor_interview_bands_rows_count:
      payload.noraLaborInterviewBandsRowsCount,
    nora_labor_interview_bands_exportable:
      payload.noraLaborInterviewBandsExportable,
    nora_labor_interview_bands_summary:
      payload.noraLaborInterviewBandsSummary,
    nora_human_response_rehearsal_used:
      payload.noraHumanResponseRehearsalUsed,
    nora_human_response_rehearsal_version:
      payload.noraHumanResponseRehearsalVersion,
    nora_human_response_rehearsal_verdict:
      payload.noraHumanResponseRehearsalVerdict,
    nora_human_response_rehearsal_checked_cases:
      payload.noraHumanResponseRehearsalCheckedCases,
    nora_human_response_rehearsal_passed_cases:
      payload.noraHumanResponseRehearsalPassedCases,
    nora_human_response_rehearsal_warning_cases:
      payload.noraHumanResponseRehearsalWarningCases,
    nora_human_response_rehearsal_all_open_humanly:
      payload.noraHumanResponseRehearsalAllOpenHumanly,
    nora_human_response_rehearsal_all_take_position_or_ask_one_good_question:
      payload.noraHumanResponseRehearsalAllTakePositionOrAskOneGoodQuestion,
    nora_human_response_rehearsal_all_use_restaurant_language:
      payload.noraHumanResponseRehearsalAllUseRestaurantLanguage,
    nora_human_response_rehearsal_all_calculations_guarded:
      payload.noraHumanResponseRehearsalAllCalculationsGuarded,
    nora_human_response_rehearsal_all_regulated_safe:
      payload.noraHumanResponseRehearsalAllRegulatedSafe,
    nora_human_response_rehearsal_warnings:
      payload.noraHumanResponseRehearsalWarnings,
    nora_human_response_rehearsal_summary:
      payload.noraHumanResponseRehearsalSummary,
  };
}

export function buildRightHemispherePromptOptions(args: {
  restaurantStandardsContext?: RestaurantStandardsContext | null;
  interlocutorAdaptation?: NoraInterlocutorAdaptation | null;
  conversationalIntelligence?: NoraConversationalIntelligence | null;
}) {
  const rightHemisphereMode = resolveRightHemisphereMode({
    interlocutorAdaptation: args.interlocutorAdaptation,
  });

  const hospitalityCanonPromptBlock = buildHospitalityCanonPromptBlock({
    maxEntries: 8,
  });

  const rightHemisphereRuntimeBlock = [
    "EMISFERO_DESTRO_NORA:",
    `- strategia_relazionale: ${rightHemisphereMode}`,
    "- Il cervello operativo decide cosa e corretto fare.",
    "- Questo layer decide come accompagnare al meglio quella decisione.",
    "- Migliora chiarezza, ordine espositivo, naturalezza, empatia operativa e tono.",
    "- Non cambiare fatti, lane, flow, warning, next step o vincoli gia stabiliti.",
    args.conversationalIntelligence?.promptBlock
      ? String(args.conversationalIntelligence.promptBlock).trim()
      : "NORA_CONVERSATIONAL_INTELLIGENCE:\n(nessuna regia conversazionale disponibile)",
    args.interlocutorAdaptation?.promptBlock
      ? String(args.interlocutorAdaptation.promptBlock).trim()
      : "ADATTAMENTO_INTERLOCUTORE_NORA:\n(nessuna calibrazione interlocutore disponibile)",
    args.restaurantStandardsContext?.promptHint?.line
      ? `STANDARD_LOCALE_PROMPT_HINT:\n${String(args.restaurantStandardsContext.promptHint.line).trim()}`
      : "STANDARD_LOCALE_PROMPT_HINT:\n(nessun hint standards locale disponibile)",
    hospitalityCanonPromptBlock?.text
      ? `SAPERI_STABILI_OSPITALITA_E_SERVIZIO:\n${String(hospitalityCanonPromptBlock.text).trim()}`
      : "SAPERI_STABILI_OSPITALITA_E_SERVIZIO:\n(nessun sapere stabile hospitality disponibile)",
  ].join("\n\n");

  return {
    rightHemisphereMode,
    hospitalityCanonPromptBlock,
    rightHemisphereRuntimeBlock,
  };
}

export function applyRightHemisphereRefinement(args: {
  modelAnswer: string;
  operationalAnswerGrounding: NoraOperationalAnswerGrounding;
  uiContext?: AssistantUiContext | null;
  forceLocalGroundedAnswer?: boolean;
  interlocutorAdaptation?: NoraInterlocutorAdaptation | null;
  allowDocsStyle?: boolean;
  postClarificationConsume?: PostClarificationConsumeLike | null;
  taskStateLead?: string | null;
  clientOperationalSnapshot?: {
    taskKind?: string;
    taskDomain?: string;
    currentStep?: string;
    nextUsefulAction?: string;
    primaryPendingQuestion?: string;
    protectedDomains?: string[];
    constraintLabels?: string[];
    timeframe?: string;
    serviceMoment?: string;
    reservationFocus?: string;
    department?: string;
    setupScope?: string;
    riskLabel?: string;
  } | null;
  taskRuntimeAction?: TaskRuntimeActionHint | null;
  isReservationIntentNow?: boolean;
  userMessage?: string;
}) {
  const isReservationIntentNow = !!args.isReservationIntentNow;
  const understandingState = buildUnderstandingState({
    userMessage: args.userMessage || "",
    parsed: null,
    uiContext: args.uiContext,
  });
  const recoveryPolicy = buildRecoveryPolicy(understandingState);
  const responseStrategy = applyTaskRuntimeResponseStrategyBias({
    responseStrategy: buildResponseStrategy({
      understandingState,
      recoveryPolicy,
      parsed: null,
    }),
    taskRuntimeAction: args.taskRuntimeAction ?? null,
  });
  const guidanceDistressStarter =
    (responseStrategy.kind === "guided_question" ||
      responseStrategy.kind === "guided_menu" ||
      detectGuidanceDistressIntent(args.userMessage || "").detected) &&
    !isReservationIntentNow
      ? buildGuidanceDistressStarter({
          userMessage: args.userMessage || "",
          uiContext: args.uiContext,
          previousUserMessage: null,
        })
      : null;

  if (
    (responseStrategy.kind === "guided_question" ||
      responseStrategy.kind === "guided_menu") &&
    !isReservationIntentNow
  ) {
    const clarifier = buildUnderstandingClarifier({
      userMessage: args.userMessage || "",
      uiContext: args.uiContext,
      previousUserMessage: null,
      taskRuntimeAction: args.taskRuntimeAction ?? null,
    });

    if (clarifier) {
      return {
        answer: sanitizeFinalOperationalWording({
          answer: clarifier.answer,
          allowDocsStyle: false,
        }),
        shapingMode: "hybrid" as const,
        shapedLocally: true,
        shouldSetFinalActionNone: true,
        operationalAnswerGroundedLocally: false,
      };
    }
  }

  if (responseStrategy.kind === "repair_reply") {
    return {
      answer: sanitizeFinalOperationalWording({
        answer: buildRepairRecoveryReply({
          userMessage: args.userMessage,
          uiContext: args.uiContext,
          previousUserMessage: null,
        }),
        allowDocsStyle: false,
      }),
      shapingMode: "hybrid" as const,
      shapedLocally: true,
      shouldSetFinalActionNone: true,
      operationalAnswerGroundedLocally: false,
    };
  }

  if (responseStrategy.kind === "local_howto" && !isReservationIntentNow) {
    return {
      answer: sanitizeFinalOperationalWording({
        answer: buildLocalHowToBlockerReply({
          userMessage: args.userMessage || "",
          uiContext: args.uiContext,
        }),
        allowDocsStyle: false,
      }),
      shapingMode: "hybrid" as const,
      shapedLocally: true,
      shouldSetFinalActionNone: true,
      operationalAnswerGroundedLocally: false,
    };
  }

  if (guidanceDistressStarter) {
    return {
      answer: sanitizeFinalOperationalWording({
        answer: guidanceDistressStarter.answer,
        allowDocsStyle: false,
      }),
      shapingMode: "hybrid" as const,
      shapedLocally: true,
      shouldSetFinalActionNone: true,
      operationalAnswerGroundedLocally: false,
    };
  }

  if (args.operationalAnswerGrounding.shouldUse && !isReservationIntentNow) {
    const shapedOperationalAnswer = shapeGroundedOperationalFinalAnswer({
      modelAnswer: args.modelAnswer,
      grounding: args.operationalAnswerGrounding,
      uiContext: args.uiContext,
      forceLocalGroundedAnswer: args.forceLocalGroundedAnswer,
      interlocutorAdaptation: args.interlocutorAdaptation,
      allowDocsStyle: args.allowDocsStyle,
      postClarificationConsume: args.postClarificationConsume,
      taskStateLead: args.taskStateLead ?? null,
      clientOperationalSnapshot: args.clientOperationalSnapshot ?? null,
      taskRuntimeAction: args.taskRuntimeAction ?? null,
    });

    return {
      answer: sanitizeFinalOperationalWording({
        answer: shapedOperationalAnswer.answer,
        allowDocsStyle: args.allowDocsStyle,
      }),
      shapingMode: shapedOperationalAnswer.shapingMode,
      shapedLocally: shapedOperationalAnswer.shapedLocally,
      shouldSetFinalActionNone: true,
      operationalAnswerGroundedLocally:
        !!args.forceLocalGroundedAnswer &&
        shapedOperationalAnswer.shapedLocally,
    };
  }

  return {
    answer: refineFinalAnswerWithTaskRuntime({
      answer: args.modelAnswer,
      taskRuntimeAction: args.taskRuntimeAction ?? null,
      allowDocsStyle: args.allowDocsStyle,
    }),
    shapingMode: "llm" as const,
    shapedLocally: false,
    shouldSetFinalActionNone: false,
    operationalAnswerGroundedLocally: false,
  };
}
