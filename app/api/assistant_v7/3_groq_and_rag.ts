// app/api/assistant_v7/3_groq_and_rag.ts
// Cervello AI avanzato + RAG per WePax ULTRA OPERATOR v7
// SERVER-ONLY: usa service role, niente supabase client-side.

import { createClient } from "@supabase/supabase-js";
import {
  detectInterlocutorAdaptation,
  type NoraInterlocutorAdaptation,
} from "./assistant_interlocutor_adaptation";

import {
  AssistantAction,
  ReservationDraft,
  buildReply,
  conversationState,
  getActiveFlow,
  isLightOperationalFlowType,
  setActiveFlow,
  notificationManager,
  safeLogInteraction,
} from "./1_core";

import {
  ParsedIntent,
  parseReservationFollowUpLikeMessage,
  parseUserMessageHeuristics,
} from "./2_nlp_and_parsing";
import { buildAssistantRoutingLogMeta } from "./assistant_logging";

import { decideNoraBrainDecision } from "./assistant_brain_core";
import {
  buildNoraConversationalIntelligence,
} from "./assistant_conversational_intelligence";

import {
  buildOperationalAnswerGrounding,
  type NoraOperationalAnswerGrounding,
} from "./assistant_operational_answer_grounding";
import {
  buildNoraTemporalOperationalIntelligence,
} from "./assistant_temporal_operational_intelligence";
import {
  buildNoraPersistentOperationalDecision,
} from "./assistant_persistent_operational_decision";
import {
  buildNoraPersistentOperationalMemoryCandidate,
} from "./assistant_persistent_operational_memory_candidate";
import { buildNoraCorrectionCapture } from "./assistant_nora_correction_capture";
import { buildNoraMemoryIdentity } from "./assistant_nora_memory_identity";
import {
  buildNoraMemoryIdentityRehearsal,
} from "./assistant_nora_memory_identity_rehearsal";
import { buildNoraMemoryRecallPolicy } from "./assistant_nora_memory_recall_policy";
import {
  buildNoraMemoryRecallPolicyRehearsal,
} from "./assistant_nora_memory_recall_policy_rehearsal";
import { buildNoraMemoryDecayPolicy } from "./assistant_nora_memory_decay_policy";
import {
  buildNoraMemoryDecayRehearsal,
} from "./assistant_nora_memory_decay_rehearsal";
import {
  applyNoraMemoryClaimContractToFinalAnswer,
  buildNoraMemoryClaimContract,
} from "./assistant_nora_memory_claim_contract";
import {
  buildNoraMemoryClaimContractRehearsal,
} from "./assistant_nora_memory_claim_contract_rehearsal";
import {
  applyNoraWhatsAppPresenceToFinalAnswer,
  buildNoraWhatsAppPresencePolicy,
} from "./assistant_nora_whatsapp_presence";
import {
  answerLooksOffTopicForEventQuote,
  buildNoraEventQuoteContinuityGuard,
} from "./assistant_nora_event_quote_continuity";
import {
  buildNoraProviderStyleLearningCandidate,
} from "./assistant_nora_provider_learning";
import { buildNoraMemoryGrowthEngine } from "./assistant_nora_memory_growth_engine";
import { buildNoraMemoryModel } from "./assistant_nora_memory_model";
import {
  alignNoraConversationStateWithTurnIntent,
  buildNoraConversationState,
} from "./assistant_nora_conversation_state";
import { buildNoraTraceEvaluation } from "./assistant_nora_trace_evaluation";
import { buildNoraTraceEvaluationRehearsal } from "./assistant_nora_trace_evaluation_rehearsal";
import { buildNoraConversationStateRehearsal } from "./assistant_nora_conversation_state_rehearsal";
import { buildNoraMemoryAnswerInfluence } from "./assistant_nora_memory_answer_influence";
import {
  applyNoraMemoryResponseContractToFinalAnswer,
  buildNoraMemoryResponseContract,
} from "./assistant_nora_memory_response_contract";
import {
  applyNoraMemoryQualityGateToFinalAnswer,
  buildNoraMemoryQualityGate,
} from "./assistant_nora_memory_quality_gate";
import {
  applyNoraMemoryUsePolicyToFinalAnswer,
  buildNoraMemoryUsePolicy,
} from "./assistant_nora_memory_use_policy";
import { buildNoraIntentPriorityLane } from "./assistant_nora_intent_priority_lane";
import { buildNoraTurnIntentResolver } from "./assistant_nora_turn_intent_resolver";
import { buildNoraTurnIntentResolverRehearsal } from "./assistant_nora_turn_intent_resolver_rehearsal";
import { inferPreResolverDeterministicTurnDomain } from "./assistant_nora_pre_resolver_deterministic_domain";
import {
  classifyExplicitModuleCommand,
  isExplicitNoShowCommand,
  isExplicitStaffPresenceCommand,
} from "./assistant_nora_explicit_module_commands";
import {
  applyNoraFeedbackLoopToFinalAnswer,
  buildNoraFeedbackLoop,
} from "./assistant_nora_feedback_loop";
import {
  applyNoraHumanFollowThroughToFinalAnswer,
  buildNoraHumanFollowThroughPolicy,
} from "./assistant_nora_human_followthrough";
import {
  buildNoraHumanFollowThroughRehearsal,
} from "./assistant_nora_human_followthrough_rehearsal";
import {
  applyNoraMemoryGovernanceToPersistentCandidate,
  buildNoraMemoryGovernance,
} from "./assistant_nora_memory_governance";
import { buildNoraMemoryGovernanceRehearsal } from "./assistant_nora_memory_governance_rehearsal";
import {
  buildNoraPersistentOperationalMemoryConfirmationLine,
  buildNoraPersistentOperationalMemoryUserConfirmationAudit,
  buildNoraCorrectionCaptureConfirmationLine,
  writeNoraCorrectionCaptureMemorySoft,
  writeNoraPersistentOperationalMemoryCandidateSoft,
  writeNoraProviderStyleLearningMemorySoft,
} from "./assistant_persistent_operational_memory_write";

import {
  ModelPlannedReply,
  safeParseModelReply,
  normalizeModelAction,
} from "./assistant_model_output";
import {
  sanitizeUiContext,
  compactUiContextForMeta,
  elapsedMs,
} from "./assistant_ui_context";

import { compactDirectorContextForMeta } from "./assistant_director_context";

import {
  buildTodayStatusReply,
  getTodayOperationalStatus,
} from "./assistant_today_status";

import {
  buildOperationalFallbackReply,
  buildMobileReservationIntakeReply,
  buildMobileStaffPresenceIntakeReply,
  buildReservationContextAction,
  buildReservationOperationalCheckReply,
  isMobileNoraContext,
  isMobileStaffPresenceRequest,
  isReservationIntentForDeterministicRouting,
  resolveOperationalNextAction,
} from "./assistant_operational_router";

import {
  buildSystemPromptForGroq,
  buildUserPromptForGroq,
  type AssistantUiContext,
} from "./assistant_nora_prompt";
import {
  buildOperationalDayMemoryRiskPromotion,
  pickLatestServiceStartMemorySummary,
  type MemoryContextItem,
} from "./assistant_memory_context";

import {
  readLocalOperationalVoiceMemory,
  writeLocalOperationalVoiceMemory,
} from "./assistant_operational_voice_memory";

import {
  readLocalInterlocutorMemory,
  writeLocalInterlocutorMemory,
} from "./assistant_interlocutor_memory";

import {
  buildRestaurantStandardsContext,
  type RestaurantStandardsContext,
} from "./assistant_restaurant_standards_context";
import {
  fetchTenantOperatingConstitutionContext,
} from "./assistant_tenant_operating_constitution_context";

import { fetchUnifiedTutorContext } from "./assistant_unified_tutor_context";

import {
  createGroqEmbedding,
} from "./assistant_groq_runtime";

import {
  callNoraChat,
  getNoraChatProviderErrorAttempts,
  getNoraChatProviderPlan,
  hasConfiguredNoraChatProvider,
} from "./assistant_chat_provider_router";
import { buildNoraAiUsageCostMeta } from "./assistant_ai_usage_cost";

import {
  buildGroundedOperationalNaturalAnswer,
} from "./assistant_operational_answer_shaping";
import {
  answerWithoutLLM,
  buildNoraCapabilitiesSelfPresentationAnswer,
  buildContextAwareAdvancedMotorFailureAnswer,
  shouldAnswerNoraCapabilitiesQuestion,
} from "./assistant_groq_fallback_helpers";
import { buildNoraOperationalDirectAnswer } from "./assistant_nora_operational_direct_answers";
import {
  buildInterlocutorMeta,
  buildMemoryContinuityPromptBlock,
  buildRestaurantStandardsMeta,
} from "./assistant_groq_context_blocks";
import {
  buildClientOperationalContinuityPromptBlock,
  buildClientOperationalLaneBias,
  buildClientOperationalSnapshotPromptBlock,
  buildClientOperationalSnapshotRecoveryDecision,
} from "./assistant_client_operational_continuity";
import {
  mergeOperationalContinuitySignals,
  readLocalOperationalMemory,
  writeLocalOperationalMemory,
} from "./assistant_local_operational_memory";
import {
  writeNoraRecentConversationTurnMemorySoft,
} from "./assistant_nora_conversation_turn_memory";
import {
  type AreaFromDB,
  buildReservationHardeningAnswer,
  cleanReservationMergePatch,
  getCustomerFacingAreaNames,
  hardenReservationDraftPatch,
  hasMeaningfulReservationPatchObject,
  isReservationFlowCandidate,
  mergeReservationDraftSafe,
} from "./assistant_groq_reservation_hardening";
import {
  buildClarificationContinuationBias,
} from "./assistant_clarification_continuation";

import { normalizeUserMessageForBrain } from "./assistant_brain_message_utils";
import type {
  GroqBrainResult,
  TutorContextMeta,
} from "./assistant_groq_brain_types";
import {
  detectLightOperationalFollowUpContext,
  buildLightOperationalLaneBias,
  buildLightOperationalContinuationPromptBlock,
} from "./assistant_light_operational_flow";
import { detectTargetedOperationalClarification } from "./assistant_operational_clarification";
import { consumePendingOperationalClarification } from "./assistant_operational_clarification_consume";
import {
  buildNoraMetaCapabilityReply,
  detectNoraMetaCapabilityIntent,
} from "./assistant_meta_capability";
import { fetchNoraLaborContractRulesContext } from "./assistant_nora_labor_contract_rules";
import { fetchNoraLaborInterviewBandsContext } from "./assistant_nora_labor_interview_bands";
import { fetchNoraLaborLevelSheetContext } from "./assistant_nora_labor_level_sheet";
import {
  applyRightHemisphereRefinement,
  buildRightHemispherePromptOptions,
  buildRightHemispherePromptPayload,
  buildRightHemispherePromptPayloadLogMeta,
  buildRightHemispherePromptPayloadMeta,
} from "./assistant_right_hemisphere_runtime";
import {
  buildGuidanceDistressStarter,
} from "./assistant_guidance_distress";
import {
  buildLocalHowToBlockerReply,
  buildRepairRecoveryReply,
} from "./assistant_repair_recovery";
import {
  buildUnderstandingClarifier,
} from "./assistant_understanding_clarification";
import { buildUnderstandingState } from "./assistant_understanding_core";
import { buildRecoveryPolicy } from "./assistant_recovery_policy";
import { buildResponseStrategy } from "./assistant_response_strategy";
import {
  buildPendingFollowUpFlowSuggested,
  buildPendingFollowUpReply,
  detectPendingFollowUpContract,
} from "./assistant_pending_followup_contract";
import {
  buildTaskAgendaFlowSuggested,
  detectTaskAgendaDecision,
} from "./assistant_task_agenda";
import {
  buildTaskStateContinuationDecision,
  readTaskState,
  shouldProtectTaskStateFromDetours,
} from "./assistant_task_state";
import {
  buildTaskStateDecisionBias,
} from "./assistant_task_state_decision_bias";
import {
  readTaskRuntimeActionHint,
} from "./assistant_task_runtime_clarification";
import { applyTaskRuntimeActionPrecision } from "./assistant_task_runtime_action_precision";
import {
  applyTaskRuntimeBrainBias,
} from "./assistant_task_runtime_brain_bias";
import {
  applyTaskRuntimeResponseStrategyBias,
} from "./assistant_task_runtime_response_strategy";
import {
  buildTaskStateContinuationBias,
} from "./assistant_task_state_continuation";
import { enrichStaffPlanningTaskStateWithLiveDemand } from "./assistant_staff_planning_task_bridge";
import { buildThreadLockDecision } from "./assistant_thread_lock";
import {
  compactNoraWebSourcesForMeta,
  fetchNoraWebContext,
} from "./assistant_nora_web_context";
import {
  buildExplicitWebVerificationAnswer,
  buildWebVerificationLookupMessage,
  isExplicitWebVerificationRequest,
  isFollowUpWebVerificationRequest,
} from "./assistant_nora_web_answer";
import {
  buildNoraKnowledgeAnswerStyleBlock,
  buildNoraKnowledgeGateDecision,
} from "./assistant_nora_knowledge_gate";
import {
  buildConversationContinuationLookupMessage,
  buildConversationContinuationPromptBlock,
  resolveConversationContinuation,
} from "./assistant_conversation_continuity";
import {
  buildNoraConversationContinuityProbe,
} from "./assistant_conversation_continuity_probe";
import { buildNoraDirectUserCommandDecision } from "./assistant_nora_direct_user_command";
import { findNoraContactPhoneForWhatsApp } from "./assistant_nora_contact_lookup";
import { buildNoraDomainWorkingMemory } from "./assistant_nora_domain_working_memory";
import {
  rememberNoraIntentionFromCore,
  rememberNoraIntentionFromDirectCommand,
  resolveNoraIntentionMemory,
} from "./assistant_nora_intention_memory";
import { buildNoraIntentionCoreDecision } from "./assistant_nora_intention_core";
import { buildNoraIntentionReplyPlan } from "./assistant_nora_intention_reply";

// ============================================================
// CONFIG
// ============================================================

// Supabase service role (server)
const SUPABASE_URL =
  process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "";

const SUPABASE_SERVICE =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.SUPABASE_SERVICE_ROLE ||
  "";

function sbAdmin() {
  if (!SUPABASE_URL) throw new Error("Missing SUPABASE_URL");
  if (!SUPABASE_SERVICE) throw new Error("Missing SUPABASE_SERVICE_ROLE_KEY");
  return createClient(SUPABASE_URL, SUPABASE_SERVICE, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

function sbAdminOrNull() {
  try {
    return sbAdmin();
  } catch {
    return null;
  }
}


function isReservationFlowType(flowType: unknown): boolean {
  const value = String(flowType || "")
    .trim()
    .toLowerCase();

  return (
    value === "create_reservation" ||
    value === "confirm_reservation_update" ||
    value === "confirm_reservation_cancel" ||
    value === "select_reservation_to_modify" ||
    value === "select_reservation_to_cancel" ||
    value === "confirm_duplicate_reservation_create" ||
    value.includes("reservation")
  );
}



async function fetchAreasFromDB(
  restaurantId?: string | null,
): Promise<AreaFromDB[]> {
  const sb = sbAdminOrNull();
  if (!sb) return [];

  try {
    let q = sb.from("restaurant_areas").select("id, name, max_tables");

    if (restaurantId) q = q.eq("restaurant_id", restaurantId);

    const { data, error } = await q;

    if (error) {
      console.warn("Errore fetchAreasFromDB:", error);
      return [];
    }

    return data || [];
  } catch (err) {
    console.warn("fetchAreasFromDB error (ignored):", err);
    return [];
  }
}

// ============================================================
// RESERVATION HARDENING (tenant-aware, fail-closed)
// ============================================================

// ============================================================
// RISPOSTE BASE SENZA LLM
// ============================================================

// ============================================================
// ENTRYPOINT: MOTORE COMPLETO
// ============================================================

export async function processUserMessageWithGroqBrain(
  userMessage: string,
  opts?: {
    restaurantId?: string | null;
    sessionId?: string | null;
    uiContext?: AssistantUiContext | null;
    previousUserMessage?: string | null;
    clientRecentTurn?: {
      lastUserMessage?: string;
      lastAssistantLead?: string;
      lastModuleKey?: string;
      lastPageKey?: string;
      currentIntent?: string;
      currentPriority?: string;
      lastMicroGoal?: string;
      lastRecommendedNextStep?: string;
      ageMs?: number | null;
    } | null;
    clientOperationalSnapshot?: {
      flowType?: string;
      agendaKind?: string;
      agendaTopic?: string;
      taskKind?: string;
      taskDomain?: string;
      motionState?: string;
      motionTurns?: number;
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
      ageMs?: number | null;
    } | null;
  },
): Promise<GroqBrainResult> {
  const t0 = Date.now();
  const contextPhaseStartedAt = Date.now();

  const normalizedUserMessage = normalizeUserMessageForBrain(userMessage);

  const restaurantId = opts?.restaurantId ?? null;
  const sessionId = opts?.sessionId ?? null;
  const uiContext = sanitizeUiContext(opts?.uiContext ?? null);
  const previousUserMessage =
    String(opts?.previousUserMessage || "").trim() ||
    conversationState.lastUserMessage ||
    "";
  const rid = restaurantId || (conversationState as any).restaurant_id || null;
  const sid = sessionId || (conversationState as any).session_id || null;
  const localOperationalMemory = readLocalOperationalMemory({
    restaurantId,
    sessionId,
  });
  const effectiveOperationalContinuity = mergeOperationalContinuitySignals({
    clientRecentTurn: opts?.clientRecentTurn ?? null,
    clientOperationalSnapshot: opts?.clientOperationalSnapshot ?? null,
    localMemory: localOperationalMemory,
  });
  const effectiveClientRecentTurn = effectiveOperationalContinuity.recentTurn;
  const effectiveClientOperationalSnapshot = effectiveOperationalContinuity.snapshot;
  const clientOperationalContinuityPromptBlock =
    buildClientOperationalContinuityPromptBlock(effectiveClientRecentTurn);
  const clientOperationalSnapshotPromptBlock =
    buildClientOperationalSnapshotPromptBlock(effectiveClientOperationalSnapshot);

  let activeFlowAtStart = getActiveFlow(
    restaurantId ?? null,
    sessionId ?? null,
  );

  const noraEventQuoteContinuityGuard = buildNoraEventQuoteContinuityGuard({
    userMessage: normalizedUserMessage,
    activeFlowData:
      activeFlowAtStart?.data && typeof activeFlowAtStart.data === "object"
        ? (activeFlowAtStart.data as Record<string, unknown>)
        : null,
    clientRecentTurn: effectiveClientRecentTurn,
    clientOperationalSnapshot: effectiveClientOperationalSnapshot,
    uiContext,
  });

  const recentInterlocutorMemory = readLocalInterlocutorMemory({
    restaurantId,
    sessionId,
  });

  const interlocutorAdaptation: NoraInterlocutorAdaptation =
    detectInterlocutorAdaptation({
      userMessage: normalizedUserMessage,
      uiContext,
      activeFlowType: activeFlowAtStart?.type || null,
      recentMemory: recentInterlocutorMemory,
    });

  const interlocutorMeta = buildInterlocutorMeta(
    interlocutorAdaptation,
    recentInterlocutorMemory,
    interlocutorAdaptation.recentMemoryBias,
  );

  let parsed: ParsedIntent;

  const heuristicParsedForSituationalProbe =
    parseUserMessageHeuristics(normalizedUserMessage);

  const probeBrainDecision = decideNoraBrainDecision({
    parsed: heuristicParsedForSituationalProbe,
    userMessage: normalizedUserMessage,
    uiContext,
    activeFlowType: activeFlowAtStart?.type || null,
    clientRecentTurn: effectiveClientRecentTurn,
    clientOperationalSnapshot: effectiveClientOperationalSnapshot,
  });
  const pendingFollowUpDecision = detectPendingFollowUpContract({
    userMessage: normalizedUserMessage,
    activeFlow: activeFlowAtStart,
  });
  const threadLock = buildThreadLockDecision({
    userMessage: normalizedUserMessage,
    previousUserMessage,
    parsed: heuristicParsedForSituationalProbe,
    uiContext,
    activeFlow: activeFlowAtStart,
  });

  if (
    isReservationFlowType(activeFlowAtStart?.type) &&
    (probeBrainDecision.shouldRespectActiveFlow ||
      pendingFollowUpDecision.contract?.kind === "reservation_missing_fields" ||
      threadLock.kind === "draft_locked_reservation_followup") &&
    !probeBrainDecision.shouldSuppressReservationDominance
  ) {
    const followUpParsed = parseReservationFollowUpLikeMessage(
      normalizedUserMessage,
    );

    if (followUpParsed?.reservationDraft) {
      const heuristicParsed = heuristicParsedForSituationalProbe;

      parsed = {
        ...heuristicParsed,
        ...followUpParsed,
        type: "create_reservation",
        debug: [
          ...(heuristicParsed.debug || []),
          ...(followUpParsed.debug || []),
          "reservation_followup_forced_from_active_flow",
          "reservation_followup_promoted_to_create_reservation",
        ],
      };
    } else {
      parsed = heuristicParsedForSituationalProbe;
    }
  } else {
    parsed = heuristicParsedForSituationalProbe;
  }

  async function rememberDeterministicConversationTurn(args: {
    reply: ReturnType<typeof buildReply>;
    reason: string;
    activeFlowType?: string | null;
    operationalPriority?: string | null;
    taskState?: ReturnType<typeof readTaskState> | null;
  }) {
    const deterministicTurnDomain = inferPreResolverDeterministicTurnDomain({
      reason: args.reason,
      activeFlowType: args.activeFlowType ?? activeFlowAtStart?.type ?? null,
      operationalPriority: args.operationalPriority ?? null,
      taskDomain: args.taskState?.domain ?? null,
      taskKind: args.taskState?.taskKind ?? null,
    });

    writeLocalOperationalMemory({
      restaurantId,
      sessionId,
      uiContext,
      userMessage: normalizedUserMessage,
      answer: args.reply.answer,
      activeFlowType: args.activeFlowType ?? activeFlowAtStart?.type ?? null,
      operationalPriority: args.operationalPriority ?? null,
      clientRecentTurn: effectiveClientRecentTurn,
      clientOperationalSnapshot: effectiveClientOperationalSnapshot,
      taskState: args.taskState ?? null,
      turnIntentDomain: deterministicTurnDomain,
      turnIntentActionLabel: deterministicTurnDomain
        ? `deterministic:${args.reason}`
        : null,
    });

    const write = await writeNoraRecentConversationTurnMemorySoft({
      restaurantId,
      sessionId,
      userMessage: normalizedUserMessage,
      assistantAnswer: args.reply.answer,
      uiContext,
      recentTurn: effectiveClientRecentTurn,
      snapshot: effectiveClientOperationalSnapshot,
      turnIntentDomain: deterministicTurnDomain,
    });

    const replyMeta =
      args.reply.meta && typeof args.reply.meta === "object"
        ? args.reply.meta
        : {};
    args.reply.meta = replyMeta;
    replyMeta.noraRecentConversationTurnMemoryAttempted = write.attempted;
    replyMeta.noraRecentConversationTurnMemorySaved = write.saved;
    replyMeta.noraRecentConversationTurnMemoryReason = write.reason;
    replyMeta.noraRecentConversationTurnMemoryBranch = args.reason;
    replyMeta.noraDeterministicTurnDomain = deterministicTurnDomain;
  }
  if (
    shouldAnswerNoraCapabilitiesQuestion({
      userMessage: normalizedUserMessage,
      previousUserMessage,
    })
  ) {
    conversationState.lastUserMessage = normalizedUserMessage;
    conversationState.lastUpdated = new Date().toISOString();

    const reply = buildReply(
      buildNoraCapabilitiesSelfPresentationAnswer(),
      { type: "none" },
      {
        intent: parsed,
        deterministicCapabilitiesAnswer: true,
        fallbackReason: "nora_capabilities_direct_map",
        uiContext: compactUiContextForMeta(uiContext),
        interlocutor: interlocutorMeta,
        interlocutorMemoryBias: interlocutorAdaptation.recentMemoryBias,
      },
    );

    await safeLogInteraction(
      normalizedUserMessage,
      reply.answer,
      {
        source: "groq_brain",
        usedLLM: false,
        parsedIntent: parsed,
        deterministic_capabilities_answer: true,
        restaurantId,
        sessionId,
        ui_context: compactUiContextForMeta(uiContext),
        interlocutor: interlocutorMeta,
        interlocutor_memory_bias: interlocutorAdaptation.recentMemoryBias,
        latency_ms: Date.now() - t0,
      },
      { restaurant_id: rid, session_id: sid, latency_ms: Date.now() - t0 },
    );

    writeLocalInterlocutorMemory({
      restaurantId,
      sessionId,
      uiContext,
      activeFlowType: activeFlowAtStart?.type || null,
      adaptation: interlocutorAdaptation,
    });
    await rememberDeterministicConversationTurn({
      reply,
      reason: "nora_capabilities_direct_map",
      activeFlowType: activeFlowAtStart?.type || null,
    });

    return {
      reply,
      parsedIntent: parsed,
      usedLLM: false,
      rawModelResponse: null,
    };
  }

  const consumedOperationalClarification =
    consumePendingOperationalClarification({
      userMessage: normalizedUserMessage,
      activeFlow: activeFlowAtStart,
      parsed,
    });

  if (consumedOperationalClarification?.consumed) {
    setActiveFlow(
      consumedOperationalClarification.updatedFlow,
      restaurantId ?? null,
      sessionId ?? null,
    );

    activeFlowAtStart = consumedOperationalClarification.updatedFlow;
    parsed = {
      ...parsed,
      type:
        parsed.type === "check_status" || parsed.type === "check_today_status"
          ? "unknown"
          : parsed.type,
      flowType: String(activeFlowAtStart?.type || parsed.flowType || "generic"),
      confidence: Math.max(Number(parsed.confidence || 0), 0.92),
      debug: Array.from(
        new Set([
          ...(Array.isArray(parsed.debug) ? parsed.debug : []),
          "consumed_pending_targeted_operational_clarification",
          `consumed_kind:${consumedOperationalClarification.consumedKind}`,
        ]),
      ),
    };
  }

  const taskRuntimeActionHint = readTaskRuntimeActionHint(
    activeFlowAtStart?.data && typeof activeFlowAtStart.data === "object"
      ? (activeFlowAtStart.data as Record<string, unknown>)
      : null,
  );
  const detectedLightOperationalFollowUpContext =
    detectLightOperationalFollowUpContext({
      userMessage: normalizedUserMessage,
      activeFlowType: activeFlowAtStart?.type || null,
      parsed,
      taskRuntimeAction: taskRuntimeActionHint,
    });
  const taskRuntimePlannerReviewStage =
    taskRuntimeActionHint?.plannerReviewStage || null;

  const lightOperationalFollowUpContext =
    consumedOperationalClarification?.continuityContext ||
    detectedLightOperationalFollowUpContext;

  const conversationContinuationDecision = resolveConversationContinuation({
    message: normalizedUserMessage,
    parsed,
    previousUserMessage,
    lastAssistantLead: effectiveClientRecentTurn?.lastAssistantLead || null,
    lastAssistantMessage: conversationState.lastAIMessage || null,
    activeFlow: activeFlowAtStart,
    clientRecentTurn: effectiveClientRecentTurn,
    clientOperationalSnapshot: effectiveClientOperationalSnapshot,
    uiContext,
  });
  const noraConversationContinuityProbe =
    buildNoraConversationContinuityProbe();

  const targetedOperationalClarification = consumedOperationalClarification
    ? {
        shouldClarify: false,
        activeFlowType: null,
        clarificationKind: null,
        clarificationQuestion: "",
        reason: "pending_targeted_operational_clarification_consumed",
        matchedSignals: [],
        promptBlock: "",
        meta: {
          detected: false,
          shortFollowUp: false,
          continuityConfirmed: true,
          reason: "pending_targeted_operational_clarification_consumed",
          clarificationKind: null,
        },
      }
    : conversationContinuationDecision.shouldContinue
      ? {
          shouldClarify: false,
          activeFlowType: activeFlowAtStart?.type || null,
          clarificationKind: null,
          clarificationQuestion: "",
          reason: "conversation_continuity_v1_protected",
          matchedSignals: conversationContinuationDecision.reasons,
          promptBlock: "",
          meta: {
            detected: true,
            shortFollowUp: true,
            continuityConfirmed: true,
            reason: "conversation_continuity_v1_protected",
            clarificationKind: conversationContinuationDecision.kind,
          },
        }
      : detectTargetedOperationalClarification({
          userMessage: normalizedUserMessage,
          activeFlowType: activeFlowAtStart?.type || null,
          parsed,
          lightOperationalFollowUpShouldForceContinuity:
            lightOperationalFollowUpContext?.shouldForceContinuity,
          taskRuntimeAction: taskRuntimeActionHint,
        });

  let brainDecision = decideNoraBrainDecision({
    parsed,
    userMessage: normalizedUserMessage,
    uiContext,
    activeFlowType: activeFlowAtStart?.type || null,
    clientRecentTurn: effectiveClientRecentTurn,
    clientOperationalSnapshot: effectiveClientOperationalSnapshot,
  });
  brainDecision = applyTaskRuntimeBrainBias({
    brainDecision,
    taskRuntimeAction: taskRuntimeActionHint,
    activeFlowType: activeFlowAtStart?.type || null,
  });

  if (lightOperationalFollowUpContext?.shouldForceContinuity) {
    brainDecision = {
      ...brainDecision,
      shouldRespectActiveFlow: true,
      shouldPreferOperationalReply: true,
      primaryReason: `${brainDecision.primaryReason || "operational"} + light_operational_followup_continuity`,
      reasonFlags: Array.from(
        new Set([
          ...(Array.isArray(brainDecision.reasonFlags)
            ? brainDecision.reasonFlags
            : []),
          "light_operational_followup_continuity",
          `active_flow:${lightOperationalFollowUpContext.activeFlowType}`,
          ...(consumedOperationalClarification?.consumed
            ? [
                "operational_clarification_consumed",
                `operational_clarification_kind:${consumedOperationalClarification.consumedKind}`,
              ]
            : []),
        ]),
      ),
    };
  }

  if (conversationContinuationDecision.shouldContinue) {
    brainDecision = {
      ...brainDecision,
      shouldRespectActiveFlow: true,
      shouldPreferOperationalReply: true,
      primaryReason: `${brainDecision.primaryReason || "operational"} + conversation_continuity_v1`,
      reasonFlags: Array.from(
        new Set([
          ...(Array.isArray(brainDecision.reasonFlags)
            ? brainDecision.reasonFlags
            : []),
          "conversation_continuity_v1",
          `conversation_continuity_kind:${conversationContinuationDecision.kind}`,
          ...(conversationContinuationDecision.activeTopicLabel
            ? [
                `conversation_continuity_topic:${conversationContinuationDecision.activeTopicLabel}`,
              ]
            : []),
          ...(conversationContinuationDecision.protectedFromSetup
            ? ["conversation_continuity_protected_from_setup"]
            : []),
          ...(conversationContinuationDecision.protectedFromNavigation
            ? ["conversation_continuity_protected_from_navigation"]
            : []),
        ]),
      ),
    };
  }

  let operationalSituationalQuestion =
    brainDecision.operationalSituationalQuestion;

  const shouldPreferOperationalReplyFromBrain =
    brainDecision.shouldPreferOperationalReply &&
    (brainDecision.decisionType === "operational_situational" ||
      brainDecision.decisionType === "director_overview" ||
      brainDecision.operationalSituationalQuestion);
    

  const operationalDecision = resolveOperationalNextAction({
    parsed,
    userMessage: normalizedUserMessage,
    uiContext,
    activeFlowType: activeFlowAtStart?.type || null,
  });
  const initialTaskState = readTaskState(activeFlowAtStart);
  const activeTaskState = initialTaskState
    ? await enrichStaffPlanningTaskStateWithLiveDemand({
        taskState: initialTaskState,
        restaurantId,
      })
    : null;
  const taskStateDetourShieldActive = shouldProtectTaskStateFromDetours({
    taskState: activeTaskState,
    userMessage: normalizedUserMessage,
    parsed,
    uiContext,
  });
  const setupUiContextText = [
    uiContext?.pathname,
    uiContext?.pageKey,
    uiContext?.moduleKey,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  const conversationContinuationSetupDetourShieldActive =
    conversationContinuationDecision.shouldContinue &&
    conversationContinuationDecision.protectedFromSetup &&
    (activeTaskState?.taskKind === "restaurant_setup" ||
      /\b(settings|impostazioni|setup|anagrafica)\b/.test(setupUiContextText));
  const noraIntentionCoreDecision = buildNoraIntentionCoreDecision({
    userMessage: normalizedUserMessage,
    previousUserMessage,
    uiContext,
  });
  const noraIntentionReplyPlan = buildNoraIntentionReplyPlan({
    decision: noraIntentionCoreDecision,
  });
  const noraDomainWorkingMemory = buildNoraDomainWorkingMemory({
    restaurantId,
    sessionId,
    userMessage: normalizedUserMessage,
    decision: noraIntentionCoreDecision,
    replyPlan: noraIntentionReplyPlan,
  });
  rememberNoraIntentionFromCore({
    restaurantId,
    sessionId,
    decision: noraIntentionCoreDecision,
  });

  const conversationContinuationFormatDetourShieldActive =
    conversationContinuationDecision.shouldContinue &&
    conversationContinuationDecision.protectedFromSetup &&
    conversationContinuationDecision.kind !== "confirmation";
  const conversationContinuationLocalDetourShieldActive =
    conversationContinuationSetupDetourShieldActive ||
    conversationContinuationFormatDetourShieldActive ||
    noraIntentionCoreDecision.shouldProtectFromLocalDetours;
  const taskStateDecisionBias = conversationContinuationLocalDetourShieldActive
    ? null
    : buildTaskStateDecisionBias({
        taskState: activeTaskState,
        detourShieldActive: taskStateDetourShieldActive,
        userMessage: normalizedUserMessage,
      });
  const taskStateContinuationBias = conversationContinuationLocalDetourShieldActive
    ? null
    : buildTaskStateContinuationBias({
        taskState: activeTaskState,
        detourShieldActive: taskStateDetourShieldActive,
      });

  conversationState.lastUserMessage = normalizedUserMessage;
  conversationState.lastUpdated = new Date().toISOString();

  const understandingState = buildUnderstandingState({
    userMessage: normalizedUserMessage,
    previousUserMessage,
    parsed,
    uiContext,
    activeFlowType: activeFlowAtStart?.type || null,
    activeFlow: activeFlowAtStart,
  });
  const recoveryPolicy = buildRecoveryPolicy(understandingState);
  const responseStrategy = applyTaskRuntimeResponseStrategyBias({
    responseStrategy: buildResponseStrategy({
      understandingState,
      recoveryPolicy,
      parsed,
    }),
    taskRuntimeAction: taskRuntimeActionHint,
  });

  const noraKnowledgeGateDecision = buildNoraKnowledgeGateDecision({
    userMessage: normalizedUserMessage,
    taskStateDetourShieldActive,
    activeFlowType: activeFlowAtStart?.type,
  });

  const shouldLetWebSupportedKnowledgeReachModel =
    noraKnowledgeGateDecision.shouldReachModel ||
    noraIntentionCoreDecision.shouldReachModel;

  const noraIntentionMemoryDecision = resolveNoraIntentionMemory({
    restaurantId,
    sessionId,
    userMessage: normalizedUserMessage,
  });
  let noraConversationState = buildNoraConversationState({
    uiContext,
    intentionCore: noraIntentionCoreDecision,
    domainWorkingMemory: noraDomainWorkingMemory,
    intentionMemory: noraIntentionMemoryDecision,
    conversationContinuation: conversationContinuationDecision,
  });
  const noraConversationStateRehearsal = buildNoraConversationStateRehearsal();
  const directUserCommandDecision = buildNoraDirectUserCommandDecision({
    userMessage: normalizedUserMessage,
    previousUserMessage:
      noraIntentionMemoryDecision.syntheticPreviousUserMessage ||
      previousUserMessage,
  });
  const noraTurnIntentResolver = buildNoraTurnIntentResolver({
    userMessage: normalizedUserMessage,
    parsed,
    directUserCommand: directUserCommandDecision,
    conversationContinuation: conversationContinuationDecision,
    conversationState: noraConversationState,
    intentionCore: noraIntentionCoreDecision,
    activeFlowType: activeFlowAtStart?.type || null,
  });
  noraConversationState = alignNoraConversationStateWithTurnIntent({
    state: noraConversationState,
    turnIntent: noraTurnIntentResolver,
  });
  const noraTurnIntentResolverRehearsal =
    buildNoraTurnIntentResolverRehearsal();

  if (directUserCommandDecision.detected) {
    const contactLookup = directUserCommandDecision.needsContactLookup
      ? await findNoraContactPhoneForWhatsApp({
          admin: sbAdminOrNull(),
          restaurantId,
          recipientName: directUserCommandDecision.recipientName,
        })
      : null;
    const lookupMatch = contactLookup?.match || null;
    const lookupWhatsAppUrl = lookupMatch?.phone
      ? `https://wa.me/${encodeURIComponent(lookupMatch.phone.replace(/\D/g, ""))}`
      : null;
    const directCommandAnswer = lookupWhatsAppUrl
      ? `Trovato in rubrica: ${lookupMatch?.displayName}. Ti apro WhatsApp.`
      : contactLookup?.status === "multiple"
        ? `Ho trovato più contatti simili in rubrica: ${contactLookup.candidates
            .map((candidate) => candidate.displayName)
            .join(", ")}. Dimmi quale devo usare.`
        : contactLookup?.status === "not_found"
          ? `Non ho trovato un numero in rubrica per ${directUserCommandDecision.recipientName || "quel contatto"}. Mandami il numero e ti apro WhatsApp.`
          : contactLookup
            ? `Provo a prenderlo dalla rubrica, ma adesso non riesco a leggere quel contatto. Mandami il numero e ti apro WhatsApp.`
            : directUserCommandDecision.answer;
    const directCommandAction = lookupWhatsAppUrl
      ? {
          type: "open_whatsapp" as const,
          url: lookupWhatsAppUrl,
          target: "_blank" as const,
        }
      : directUserCommandDecision.action;
    const directCommandCompleted =
      directCommandAction.type === "open_whatsapp" ||
      contactLookup?.status === "found";
    const directCommandNextAction =
      contactLookup?.status === "multiple"
        ? "choose_contact"
        : directUserCommandDecision.needsContactLookup
          ? "lookup_contact"
          : "ask_phone";
    rememberNoraIntentionFromDirectCommand({
      restaurantId,
      sessionId,
      userMessage: normalizedUserMessage,
      decision: directUserCommandDecision,
      completed: directCommandCompleted,
      nextAction: directCommandNextAction,
      reason: contactLookup?.reason || directUserCommandDecision.reason,
    });
    const reply = buildReply(
      directCommandAnswer,
      directCommandAction,
      {
        intent: parsed,
        restaurantId,
        sessionId,
        uiContext: compactUiContextForMeta(uiContext),
        directUserCommand: true,
        directUserCommandKind: directUserCommandDecision.kind,
        directUserCommandReason: directUserCommandDecision.reason,
        directUserCommandRecipient: directUserCommandDecision.recipientName,
        directUserCommandHasPhone: !!directUserCommandDecision.phone,
        directUserCommandContactLookupStatus: contactLookup?.status || null,
        directUserCommandContactLookupReason: contactLookup?.reason || null,
        noraIntentionMemoryActive: !!noraIntentionMemoryDecision.active,
        noraIntentionMemoryReason: noraIntentionMemoryDecision.reason,
        noraTurnIntentKind: noraTurnIntentResolver.kind,
        noraTurnIntentReason: noraTurnIntentResolver.reason,
        noraTurnIntentBreaksContinuity:
          noraTurnIntentResolver.breaksContinuity,
      },
    );

    await safeLogInteraction(
      normalizedUserMessage,
      reply.answer,
      {
        source: "groq_brain",
        usedLLM: false,
        parsedIntent: parsed,
        direct_user_command: true,
        direct_user_command_kind: directUserCommandDecision.kind,
        direct_user_command_reason: directUserCommandDecision.reason,
        direct_user_command_recipient: directUserCommandDecision.recipientName,
        direct_user_command_has_phone: !!directUserCommandDecision.phone,
        direct_user_command_contact_lookup_status:
          contactLookup?.status || null,
        direct_user_command_contact_lookup_reason:
          contactLookup?.reason || null,
        nora_intention_memory_active: !!noraIntentionMemoryDecision.active,
        nora_intention_memory_reason: noraIntentionMemoryDecision.reason,
        nora_turn_intent_kind: noraTurnIntentResolver.kind,
        nora_turn_intent_reason: noraTurnIntentResolver.reason,
        nora_turn_intent_breaks_continuity:
          noraTurnIntentResolver.breaksContinuity,
        restaurantId,
        sessionId,
        ui_context: compactUiContextForMeta(uiContext),
        latency_ms: Date.now() - t0,
      },
      { restaurant_id: rid, session_id: sid, latency_ms: Date.now() - t0 },
    );

    writeLocalOperationalMemory({
      restaurantId,
      sessionId,
      uiContext,
      userMessage: normalizedUserMessage,
      answer: reply.answer,
      activeFlowType: activeFlowAtStart?.type || null,
      operationalPriority: brainDecision.operationalPriority,
      clientRecentTurn: effectiveClientRecentTurn,
      clientOperationalSnapshot: effectiveClientOperationalSnapshot,
      taskState: activeTaskState,
    });
    await rememberDeterministicConversationTurn({
      reply,
      reason: "direct_user_command",
      activeFlowType: activeFlowAtStart?.type || null,
      operationalPriority: brainDecision.operationalPriority,
      taskState: activeTaskState,
    });

    return {
      reply,
      parsedIntent: parsed,
      usedLLM: false,
      rawModelResponse: null,
    };
  }

  const taskAgendaDecision = detectTaskAgendaDecision({
    userMessage: normalizedUserMessage,
    activeFlow: activeFlowAtStart,
    uiContext,
    clientRecentTurn: effectiveClientRecentTurn,
    clientOperationalSnapshot: effectiveClientOperationalSnapshot,
  });

  if (
    !conversationContinuationLocalDetourShieldActive &&
    taskAgendaDecision.detected &&
    taskAgendaDecision.answer &&
    taskAgendaDecision.agenda
  ) {
    const taskAgendaFlowSuggested = buildTaskAgendaFlowSuggested({
      activeFlowType:
        taskAgendaDecision.activeFlowType ||
        activeFlowAtStart?.type ||
        "generic_operational_support",
      existingData:
        activeFlowAtStart?.data && typeof activeFlowAtStart.data === "object"
          ? (activeFlowAtStart.data as Record<string, unknown>)
          : {},
      agenda: taskAgendaDecision.agenda,
      uiContext,
      userMessage: normalizedUserMessage,
      restaurantId,
    });
    const reply = buildReply(taskAgendaDecision.answer, taskAgendaDecision.action || { type: "none" }, {
      intent: parsed,
      restaurantId,
      sessionId,
      uiContext: compactUiContextForMeta(uiContext),
      flowSuggested: taskAgendaFlowSuggested,
    });

    await safeLogInteraction(
      normalizedUserMessage,
      reply.answer,
      {
        source: "groq_brain",
        usedLLM: false,
        parsedIntent: parsed,
        task_agenda: taskAgendaDecision.agenda.kind,
        task_agenda_step: taskAgendaDecision.agenda.step,
        task_agenda_reason: taskAgendaDecision.reason,
        restaurantId,
        sessionId,
        ui_context: compactUiContextForMeta(uiContext),
        latency_ms: Date.now() - t0,
      },
      { restaurant_id: rid, session_id: sid, latency_ms: Date.now() - t0 },
    );
    writeLocalOperationalMemory({
      restaurantId,
      sessionId,
      uiContext,
      userMessage: normalizedUserMessage,
      answer: reply.answer,
      activeFlowType: taskAgendaFlowSuggested.type,
      operationalPriority: brainDecision.operationalPriority,
      clientRecentTurn: effectiveClientRecentTurn,
      clientOperationalSnapshot: effectiveClientOperationalSnapshot,
      taskState: readTaskState({
        type: taskAgendaFlowSuggested.type,
        step: 1,
        data: taskAgendaFlowSuggested.data,
      }),
    });
    await rememberDeterministicConversationTurn({
      reply,
      reason: "task_agenda",
      activeFlowType: taskAgendaFlowSuggested.type,
      operationalPriority: brainDecision.operationalPriority,
      taskState: readTaskState({
        type: taskAgendaFlowSuggested.type,
        step: 1,
        data: taskAgendaFlowSuggested.data,
      }),
    });

    return {
      reply,
      parsedIntent: parsed,
      usedLLM: false,
      rawModelResponse: null,
    };
  }

  if (
    pendingFollowUpDecision.detected &&
    pendingFollowUpDecision.contract?.kind === "staff_add_from_first_click"
  ) {
    const pendingReply = buildPendingFollowUpReply({
      decision: pendingFollowUpDecision,
      uiContext,
    });

    if (pendingReply) {
      const reply = buildReply(pendingReply.answer, { type: "none" }, {
        intent: parsed,
        restaurantId,
        sessionId,
        uiContext: compactUiContextForMeta(uiContext),
        flowSuggested: buildPendingFollowUpFlowSuggested({
          activeFlowType: activeFlowAtStart?.type || "generic_operational_support",
          existingData:
            activeFlowAtStart?.data && typeof activeFlowAtStart.data === "object"
              ? (activeFlowAtStart.data as Record<string, unknown>)
              : {},
          contract:
            pendingFollowUpDecision.contract || {
              kind: "staff_add_from_first_click",
              topic: "staff",
              stage: "awaiting_open",
            },
        }),
      });

      await safeLogInteraction(
        normalizedUserMessage,
        reply.answer,
        {
          source: "groq_brain",
          usedLLM: false,
          parsedIntent: parsed,
          pending_followup_contract: pendingFollowUpDecision.contract.kind,
          restaurantId,
          sessionId,
          ui_context: compactUiContextForMeta(uiContext),
          latency_ms: Date.now() - t0,
        },
        { restaurant_id: rid, session_id: sid, latency_ms: Date.now() - t0 },
      );
      await rememberDeterministicConversationTurn({
        reply,
        reason: "pending_followup_staff_add",
        activeFlowType: activeFlowAtStart?.type || "generic_operational_support",
        operationalPriority: brainDecision.operationalPriority,
        taskState: activeTaskState,
      });

      return {
        reply,
        parsedIntent: parsed,
        usedLLM: false,
        rawModelResponse: null,
      };
    }
  }

  if (
    !shouldLetWebSupportedKnowledgeReachModel &&
    (responseStrategy.kind === "guided_question" ||
      responseStrategy.kind === "guided_menu" ||
      responseStrategy.kind === "repair_reply" ||
      responseStrategy.kind === "local_howto")
  ) {
    const clarifier =
      responseStrategy.kind === "repair_reply"
        ? {
            answer: buildRepairRecoveryReply({
              userMessage: normalizedUserMessage,
              uiContext,
              previousUserMessage,
            }),
            reason: responseStrategy.reason,
          }
        : responseStrategy.kind === "local_howto"
          ? {
              answer: buildLocalHowToBlockerReply({
                userMessage: normalizedUserMessage,
                uiContext,
              }),
              reason: responseStrategy.reason,
            }
          : (() => {
              const understandingClarifier = buildUnderstandingClarifier({
                userMessage: normalizedUserMessage,
                parsed,
                uiContext,
                previousUserMessage,
                taskRuntimeAction: taskRuntimeActionHint,
              });

              if (understandingClarifier) {
                return understandingClarifier;
              }

              const guidanceStarter = buildGuidanceDistressStarter({
                userMessage: normalizedUserMessage,
                uiContext,
                previousUserMessage,
                taskRuntimeAction: taskRuntimeActionHint,
              });

              return guidanceStarter
                ? {
                    answer: guidanceStarter.answer,
                    reason: responseStrategy.reason,
                  }
                : null;
            })();

    if (clarifier) {
      const reply = buildReply(clarifier.answer, { type: "none" }, {
        intent: parsed,
        restaurantId,
        sessionId,
        uiContext: compactUiContextForMeta(uiContext),
        interlocutor: interlocutorMeta,
        interlocutor_memory_bias: interlocutorAdaptation.recentMemoryBias,
        understandingClarifier:
          responseStrategy.kind === "guided_question" ||
          responseStrategy.kind === "guided_menu",
        understandingClarifierReason: clarifier.reason,
        understandingState: understandingState.kind,
        recoveryPolicy,
        responseStrategy: responseStrategy.kind,
        flowSuggested:
          activeFlowAtStart?.type === "staff_planning" && activeFlowAtStart?.data
            ? {
                type: "staff_planning",
                data: activeFlowAtStart.data,
              }
            : understandingState.topic === "staff"
              ? buildPendingFollowUpFlowSuggested({
                  activeFlowType: "generic_operational_support",
                  existingData: {
                    topic: "staff",
                    uiContext: compactUiContextForMeta(uiContext),
                  },
                  contract: {
                    kind: "staff_add_from_first_click",
                    topic: "staff",
                    stage: "awaiting_open",
                  },
                })
              : undefined,
      });

      await safeLogInteraction(
        normalizedUserMessage,
        reply.answer,
        {
          source: "groq_brain",
          usedLLM: false,
          parsedIntent: parsed,
          understanding_clarifier: true,
          understanding_clarifier_reason: clarifier.reason,
          understanding_state: understandingState.kind,
          recovery_policy: recoveryPolicy,
          response_strategy: responseStrategy.kind,
          nora_knowledge_gate_reached_model:
            noraKnowledgeGateDecision.shouldReachModel,
          nora_knowledge_gate_reason: noraKnowledgeGateDecision.reason,
          nora_knowledge_gate_lane: noraKnowledgeGateDecision.matchedLane,
          restaurantId,
          sessionId,
          ui_context: compactUiContextForMeta(uiContext),
          interlocutor: interlocutorMeta,
          interlocutor_memory_bias: interlocutorAdaptation.recentMemoryBias,
          latency_ms: Date.now() - t0,
        },
        { restaurant_id: rid, session_id: sid, latency_ms: Date.now() - t0 },
      );

      writeLocalInterlocutorMemory({
        restaurantId,
        sessionId,
        uiContext,
        activeFlowType: activeFlowAtStart?.type || null,
        adaptation: interlocutorAdaptation,
      });
      await rememberDeterministicConversationTurn({
        reply,
        reason: `response_strategy_${responseStrategy.kind}`,
        activeFlowType: activeFlowAtStart?.type || null,
        operationalPriority: brainDecision.operationalPriority,
        taskState: activeTaskState,
      });

      return {
        reply,
        parsedIntent: parsed,
        usedLLM: false,
        rawModelResponse: null,
      };
    }
  }

  if (
    responseStrategy.kind === "overview" &&
    (parsed.type === "check_status" || parsed.type === "check_today_status")
  ) {
    const status = await getTodayOperationalStatus(restaurantId);
    const reply = buildTodayStatusReply(status, uiContext);

    await safeLogInteraction(
      normalizedUserMessage,
      reply.answer,
      {
        source: "groq_brain",
        usedLLM: false,
        parsedIntent: parsed,
        todayStatus: status,
        restaurantId,
        sessionId,
        ui_context: compactUiContextForMeta(uiContext),
        interlocutor: interlocutorMeta,
        interlocutor_memory_bias: interlocutorAdaptation.recentMemoryBias,
        latency_ms: Date.now() - t0,
      },
      { restaurant_id: rid, session_id: sid, latency_ms: Date.now() - t0 },
    );

    writeLocalInterlocutorMemory({
      restaurantId,
      sessionId,
      uiContext,
      activeFlowType: activeFlowAtStart?.type || null,
      adaptation: interlocutorAdaptation,
    });
    writeLocalOperationalMemory({
      restaurantId,
      sessionId,
      uiContext,
      userMessage: normalizedUserMessage,
      answer: reply.answer,
      activeFlowType: activeFlowAtStart?.type || null,
      operationalPriority: brainDecision.operationalPriority,
      clientRecentTurn: effectiveClientRecentTurn,
      clientOperationalSnapshot: effectiveClientOperationalSnapshot,
      taskState: activeTaskState,
    });
    await rememberDeterministicConversationTurn({
      reply,
      reason: "today_status_overview",
      activeFlowType: activeFlowAtStart?.type || null,
      operationalPriority: brainDecision.operationalPriority,
      taskState: activeTaskState,
    });

    return {
      reply,
      parsedIntent: parsed,
      usedLLM: false,
      rawModelResponse: null,
    };
  }

  if (operationalDecision.mode === "reservation_operational_check") {
    const reply = buildReservationOperationalCheckReply(parsed, uiContext);

    await safeLogInteraction(
      normalizedUserMessage,
      reply.answer,
      {
        source: "groq_brain",
        usedLLM: false,
        parsedIntent: parsed,
        reservation_operational_check: true,
        restaurantId,
        sessionId,
        ui_context: compactUiContextForMeta(uiContext),
        interlocutor: interlocutorMeta,
        interlocutor_memory_bias: interlocutorAdaptation.recentMemoryBias,
        latency_ms: Date.now() - t0,
      },
      { restaurant_id: rid, session_id: sid, latency_ms: Date.now() - t0 },
    );

    writeLocalInterlocutorMemory({
      restaurantId,
      sessionId,
      uiContext,
      activeFlowType: activeFlowAtStart?.type || null,
      adaptation: interlocutorAdaptation,
    });
    writeLocalOperationalMemory({
      restaurantId,
      sessionId,
      uiContext,
      userMessage: normalizedUserMessage,
      answer: reply.answer,
      activeFlowType: activeFlowAtStart?.type || null,
      operationalPriority: brainDecision.operationalPriority,
      clientRecentTurn: effectiveClientRecentTurn,
      clientOperationalSnapshot: effectiveClientOperationalSnapshot,
      taskState: activeTaskState,
    });
    await rememberDeterministicConversationTurn({
      reply,
      reason: "reservation_operational_check",
      activeFlowType: activeFlowAtStart?.type || null,
      operationalPriority: brainDecision.operationalPriority,
      taskState: activeTaskState,
    });

    return {
      reply,
      parsedIntent: parsed,
      usedLLM: false,
      rawModelResponse: null,
    };
  }

  const activeReservationFlowAtStart =
    activeFlowAtStart?.type === "create_reservation" ||
    brainDecision.decisionType === "reservation_flow_continuation"
      ? activeFlowAtStart?.type === "create_reservation"
        ? activeFlowAtStart
        : null
      : null;

  const followUpDraftPatch = cleanReservationMergePatch(
    ((parsed.reservationDraft as Record<string, any>) ||
      {}) as Record<string, any>,
  );

  const hasFollowUpDraftPatch = Object.keys(followUpDraftPatch).length > 0;

  const isReservationCorrectionLikeMessage =
    /^\s*(non\b|anzi\b|correggo\b|no aspetta\b)/i.test(normalizedUserMessage);

  const shouldUseDeterministicReservationFollowUp =
    !!activeReservationFlowAtStart &&
    !brainDecision.shouldSuppressReservationDominance &&
    !isExplicitStaffPresenceCommand(normalizedUserMessage) &&
    !isExplicitNoShowCommand(normalizedUserMessage) &&
    !(isMobileNoraContext(uiContext) &&
      isMobileStaffPresenceRequest(normalizedUserMessage)) &&
    (hasFollowUpDraftPatch || isReservationCorrectionLikeMessage);

  if (shouldUseDeterministicReservationFollowUp) {
    const tenantAreas = await fetchAreasFromDB(restaurantId);

    const existingDraft = cleanReservationMergePatch(
      ((activeReservationFlowAtStart?.data as Record<string, any>) ||
        {}) as Record<string, any>,
    );

    const mergedDraftBase = mergeReservationDraftSafe([
      existingDraft,
      followUpDraftPatch as Record<string, any>,
    ]);

    let reservationHardening = hardenReservationDraftPatch({
      draft: mergedDraftBase,
      areas: tenantAreas,
    });

    const mergedDraft: ReservationDraft = {
      ...(mergeReservationDraftSafe([
        existingDraft,
        reservationHardening.normalizedPatch as Record<string, any>,
      ]) as ReservationDraft),
      source: "chat",
    };

    reservationHardening = hardenReservationDraftPatch({
      draft: mergedDraft as Record<string, any>,
      areas: tenantAreas,
    });

    setActiveFlow(
      {
        ...activeReservationFlowAtStart,
        type: "create_reservation",
        step: activeReservationFlowAtStart.step ?? 1,
        data: mergedDraft,
      },
      restaurantId ?? null,
      sessionId ?? null,
    );

    const reply = buildReply(
      buildReservationHardeningAnswer({
        result: reservationHardening,
      }),
      buildReservationContextAction(uiContext),
      {
        parsedIntent: parsed,
        restaurantId,
        sessionId,
        uiContext: compactUiContextForMeta(uiContext),
        interlocutor: interlocutorMeta,
        interlocutorMemoryBias: interlocutorAdaptation.recentMemoryBias,
        deterministicReservationFollowUp: true,
        flowSuggested: buildPendingFollowUpFlowSuggested({
          activeFlowType: "create_reservation",
          existingData: mergedDraft as Record<string, unknown>,
          contract: {
            kind: "reservation_missing_fields",
            topic: "reservations",
            missingFields: reservationHardening.missingFields,
          },
        }),
        reservationDraftHardening: {
          fieldStates: reservationHardening.fieldStates,
          missingFields: reservationHardening.missingFields,
          ambiguousFields: reservationHardening.ambiguousFields,
          invalidFields: reservationHardening.invalidFields,
          readyForConfirmation: reservationHardening.readyForConfirmation,
          area: {
            raw: reservationHardening.area.raw,
            canonical: reservationHardening.area.canonical,
            areaId: reservationHardening.area.areaId,
            confidence: reservationHardening.area.confidence,
            state: reservationHardening.area.state,
            reason: reservationHardening.area.reason,
            availableAreas: reservationHardening.area.availableAreas,
            matchedCandidates: reservationHardening.area.matchedCandidates,
          },
        },
      },
    );

    await safeLogInteraction(
      normalizedUserMessage,
      reply.answer,
      {
        source: "groq_brain",
        usedLLM: false,
        parsedIntent: parsed,
        restaurantId,
        sessionId,
        ui_context: compactUiContextForMeta(uiContext),
        interlocutor: interlocutorMeta,
        interlocutor_memory_bias: interlocutorAdaptation.recentMemoryBias,
        deterministic_reservation_followup: true,
        latency_ms: Date.now() - t0,
      },
      {
        restaurant_id: rid,
        session_id: sid,
        latency_ms: Date.now() - t0,
      },
    );

    writeLocalInterlocutorMemory({
      restaurantId,
      sessionId,
      uiContext,
      activeFlowType: activeFlowAtStart?.type || null,
      adaptation: interlocutorAdaptation,
    });
    writeLocalOperationalMemory({
      restaurantId,
      sessionId,
      uiContext,
      userMessage: normalizedUserMessage,
      answer: reply.answer,
      activeFlowType: activeFlowAtStart?.type || null,
      operationalPriority: brainDecision.operationalPriority,
      clientRecentTurn: effectiveClientRecentTurn,
      clientOperationalSnapshot: effectiveClientOperationalSnapshot,
      taskState: activeTaskState,
    });
    await rememberDeterministicConversationTurn({
      reply,
      reason: "deterministic_reservation_followup",
      activeFlowType: "create_reservation",
      operationalPriority: brainDecision.operationalPriority,
      taskState: activeTaskState,
    });

    return {
      reply,
      parsedIntent: parsed,
      usedLLM: false,
      rawModelResponse: null,
    };
  }

  const metaCapabilityIntent = detectNoraMetaCapabilityIntent(
    normalizedUserMessage,
  );

  const noraOperationalDirectAnswer = buildNoraOperationalDirectAnswer({
    userMessage: normalizedUserMessage,
    previousUserMessage,
  });

  if (
    noraOperationalDirectAnswer.shouldUse &&
    noraOperationalDirectAnswer.answer
  ) {
    const reply = buildReply(
      noraOperationalDirectAnswer.answer,
      { type: "none" },
      {
        intent: parsed,
        restaurantId,
        sessionId,
        uiContext: compactUiContextForMeta(uiContext),
        interlocutor: interlocutorMeta,
        interlocutorMemoryBias: interlocutorAdaptation.recentMemoryBias,
        noraOperationalDirectAnswerUsed: true,
        noraOperationalDirectAnswerVersion: noraOperationalDirectAnswer.version,
        noraOperationalDirectAnswerKind: noraOperationalDirectAnswer.kind,
        noraOperationalDirectAnswerReason: noraOperationalDirectAnswer.reason,
        noraOperationalDirectAnswerSummary: noraOperationalDirectAnswer.summary,
      },
    );

    await safeLogInteraction(
      normalizedUserMessage,
      reply.answer,
      {
        source: "groq_brain",
        usedLLM: false,
        parsedIntent: parsed,
        nora_operational_direct_answer: true,
        nora_operational_direct_answer_version:
          noraOperationalDirectAnswer.version,
        nora_operational_direct_answer_kind:
          noraOperationalDirectAnswer.kind,
        nora_operational_direct_answer_reason:
          noraOperationalDirectAnswer.reason,
        nora_operational_direct_answer_summary:
          noraOperationalDirectAnswer.summary,
        restaurantId,
        sessionId,
        ui_context: compactUiContextForMeta(uiContext),
        interlocutor: interlocutorMeta,
        interlocutor_memory_bias: interlocutorAdaptation.recentMemoryBias,
        latency_ms: Date.now() - t0,
      },
      {
        restaurant_id: rid,
        session_id: sid,
        latency_ms: Date.now() - t0,
      },
    );

    writeLocalInterlocutorMemory({
      restaurantId,
      sessionId,
      uiContext,
      activeFlowType: activeFlowAtStart?.type || null,
      adaptation: interlocutorAdaptation,
    });
    writeLocalOperationalMemory({
      restaurantId,
      sessionId,
      uiContext,
      userMessage: normalizedUserMessage,
      answer: reply.answer,
      activeFlowType: activeFlowAtStart?.type || null,
      operationalPriority: brainDecision.operationalPriority,
      clientRecentTurn: effectiveClientRecentTurn,
      clientOperationalSnapshot: effectiveClientOperationalSnapshot,
      taskState: activeTaskState,
    });
    await rememberDeterministicConversationTurn({
      reply,
      reason: "nora_operational_direct_answer",
      activeFlowType: activeFlowAtStart?.type || null,
      operationalPriority: brainDecision.operationalPriority,
      taskState: activeTaskState,
    });

    return {
      reply,
      parsedIntent: parsed,
      usedLLM: false,
      rawModelResponse: null,
    };
  }

  const conversationContinuationPromptBlock =
    buildConversationContinuationPromptBlock({
      decision: conversationContinuationDecision,
    });

  const explicitWebVerificationRequested =
    isExplicitWebVerificationRequest(normalizedUserMessage);

  const webVerificationLookupMessage = buildWebVerificationLookupMessage({
    userMessage: normalizedUserMessage,
    previousUserMessage,
  });
  const conversationContinuationLookupMessage =
    buildConversationContinuationLookupMessage({
      decision: conversationContinuationDecision,
      userMessage: normalizedUserMessage,
      previousUserMessage,
    });

  const earlyNoraWebContext = explicitWebVerificationRequested
    ? await fetchNoraWebContext({
        userMessage: conversationContinuationDecision.shouldContinue
          ? conversationContinuationLookupMessage
          : webVerificationLookupMessage,
        currentDomain: [
          previousUserMessage &&
          isFollowUpWebVerificationRequest(normalizedUserMessage)
            ? `contesto precedente: ${previousUserMessage}`
            : "",
          conversationContinuationDecision.shouldContinue &&
          conversationContinuationDecision.activeTopicLabel
            ? `tema attivo: ${conversationContinuationDecision.activeTopicLabel}`
            : "",
          String(parsed.type || "").trim(),
          String(parsed.flowType || "").trim(),
          String(brainDecision.lane || "").trim(),
          String(activeFlowAtStart?.type || "").trim(),
          "explicit_web_verification",
        ]
          .filter(Boolean)
          .join(" "),
        admin: sbAdminOrNull(),
      })
    : null;

  const noraLaborLevelSheet = await fetchNoraLaborLevelSheetContext({
    admin: sbAdminOrNull(),
    userMessage: normalizedUserMessage,
    previousUserMessage,
  });

  if (
    noraLaborLevelSheet.shouldUse &&
    noraLaborLevelSheet.directAnswer &&
    !explicitWebVerificationRequested
  ) {
    const reply = buildReply(
      noraLaborLevelSheet.directAnswer,
      { type: "none" },
      {
        intent: parsed,
        restaurantId,
        sessionId,
        uiContext: compactUiContextForMeta(uiContext),
        noraLaborLevelSheetUsed: true,
        noraLaborLevelSheetVersion: noraLaborLevelSheet.version,
        noraLaborLevelSheetReason: noraLaborLevelSheet.reason,
        noraLaborLevelSheetLevel: noraLaborLevelSheet.level,
        noraLaborLevelSheetWeeklyHours: noraLaborLevelSheet.weeklyHours,
        noraLaborLevelSheetSourceState: noraLaborLevelSheet.sourceState,
        noraLaborLevelSheetRulesCount: noraLaborLevelSheet.rules.length,
        noraLaborLevelSheetSummary: noraLaborLevelSheet.summary,
        noraLaborInterviewBandsUsed: !!noraLaborLevelSheet.band,
        noraLaborInterviewBandsVersion: "N.labor.level_sheet.1",
        noraLaborInterviewBandsLane: "labor_level_sheet",
        noraLaborInterviewBandsReason: noraLaborLevelSheet.reason,
        noraLaborInterviewBandsLevel: noraLaborLevelSheet.level,
        noraLaborInterviewBandsWeeklyHours: noraLaborLevelSheet.weeklyHours,
        noraLaborInterviewBandsSourceState: noraLaborLevelSheet.sourceState,
        noraLaborInterviewBandsRowsCount: noraLaborLevelSheet.band ? 1 : 0,
        noraLaborInterviewBandsExportable: noraLaborLevelSheet.exportable,
        noraLaborInterviewBandsSummary: noraLaborLevelSheet.summary,
      },
    );

    await safeLogInteraction(
      normalizedUserMessage,
      reply.answer,
      {
        source: "groq_brain",
        usedLLM: false,
        parsedIntent: parsed,
        nora_labor_level_sheet_direct: true,
        nora_labor_level_sheet_reason: noraLaborLevelSheet.reason,
        nora_labor_level_sheet_level: noraLaborLevelSheet.level,
        nora_labor_level_sheet_weekly_hours:
          noraLaborLevelSheet.weeklyHours,
        nora_labor_level_sheet_source_state:
          noraLaborLevelSheet.sourceState,
        nora_labor_level_sheet_rules_count:
          noraLaborLevelSheet.rules.length,
        restaurantId,
        sessionId,
        ui_context: compactUiContextForMeta(uiContext),
        interlocutor: interlocutorMeta,
        interlocutor_memory_bias: interlocutorAdaptation.recentMemoryBias,
        latency_ms: Date.now() - t0,
      },
      {
        restaurant_id: rid,
        session_id: sid,
        latency_ms: Date.now() - t0,
      },
    );

    writeLocalInterlocutorMemory({
      restaurantId,
      sessionId,
      uiContext,
      activeFlowType: activeFlowAtStart?.type || null,
      adaptation: interlocutorAdaptation,
    });
    writeLocalOperationalMemory({
      restaurantId,
      sessionId,
      uiContext,
      userMessage: normalizedUserMessage,
      answer: reply.answer,
      activeFlowType: activeFlowAtStart?.type || null,
      operationalPriority: brainDecision.operationalPriority,
      clientRecentTurn: effectiveClientRecentTurn,
      clientOperationalSnapshot: effectiveClientOperationalSnapshot,
      taskState: activeTaskState,
    });
    await rememberDeterministicConversationTurn({
      reply,
      reason: "nora_labor_level_sheet",
      activeFlowType: activeFlowAtStart?.type || null,
      operationalPriority: brainDecision.operationalPriority,
      taskState: activeTaskState,
    });

    return {
      reply,
      parsedIntent: parsed,
      usedLLM: false,
      rawModelResponse: null,
    };
  }

  const noraLaborContractRules = await fetchNoraLaborContractRulesContext({
    admin: sbAdminOrNull(),
    userMessage: normalizedUserMessage,
    previousUserMessage,
  });

    if (
    noraLaborContractRules.shouldUse &&
    noraLaborContractRules.directAnswer &&
    !explicitWebVerificationRequested
  ) {
    const reply = buildReply(
      noraLaborContractRules.directAnswer,
      { type: "none" },
      {
        intent: parsed,
        restaurantId,
        sessionId,
        uiContext: compactUiContextForMeta(uiContext),
        noraLaborContractRulesUsed: true,
        noraLaborContractRulesVersion: noraLaborContractRules.version,
        noraLaborContractRulesReason: noraLaborContractRules.reason,
        noraLaborContractRulesRuleTypes: noraLaborContractRules.ruleTypes,
        noraLaborContractRulesLevel: noraLaborContractRules.level,
        noraLaborContractRulesSourceState: noraLaborContractRules.sourceState,
        noraLaborContractRulesRowsCount: noraLaborContractRules.rows.length,
        noraLaborContractRulesSummary: noraLaborContractRules.summary,
      },
    );

    await safeLogInteraction(
      normalizedUserMessage,
      reply.answer,
      {
        source: "groq_brain",
        usedLLM: false,
        parsedIntent: parsed,
        nora_labor_contract_rules_direct: true,
        nora_labor_contract_rules_reason: noraLaborContractRules.reason,
        nora_labor_contract_rules_rule_types: noraLaborContractRules.ruleTypes,
        nora_labor_contract_rules_level: noraLaborContractRules.level,
        nora_labor_contract_rules_source_state:
          noraLaborContractRules.sourceState,
        nora_labor_contract_rules_rows_count:
          noraLaborContractRules.rows.length,
        restaurantId,
        sessionId,
        ui_context: compactUiContextForMeta(uiContext),
        interlocutor: interlocutorMeta,
        interlocutor_memory_bias: interlocutorAdaptation.recentMemoryBias,
        latency_ms: Date.now() - t0,
      },
      {
        restaurant_id: rid,
        session_id: sid,
        latency_ms: Date.now() - t0,
      },
    );

    writeLocalInterlocutorMemory({
      restaurantId,
      sessionId,
      uiContext,
      activeFlowType: activeFlowAtStart?.type || null,
      adaptation: interlocutorAdaptation,
    });
    writeLocalOperationalMemory({
      restaurantId,
      sessionId,
      uiContext,
      userMessage: normalizedUserMessage,
      answer: reply.answer,
      activeFlowType: activeFlowAtStart?.type || null,
      operationalPriority: brainDecision.operationalPriority,
      clientRecentTurn: effectiveClientRecentTurn,
      clientOperationalSnapshot: effectiveClientOperationalSnapshot,
      taskState: activeTaskState,
    });
    await rememberDeterministicConversationTurn({
      reply,
      reason: "nora_labor_contract_rules",
      activeFlowType: activeFlowAtStart?.type || null,
      operationalPriority: brainDecision.operationalPriority,
      taskState: activeTaskState,
    });

    return {
      reply,
      parsedIntent: parsed,
      usedLLM: false,
      rawModelResponse: null,
    };
  }

  const noraLaborInterviewBands = await fetchNoraLaborInterviewBandsContext({
    admin: sbAdminOrNull(),
    userMessage: normalizedUserMessage,
    previousUserMessage,
  });

    if (explicitWebVerificationRequested && earlyNoraWebContext) {
    const internalLaborAnswer =
      String(noraLaborContractRules.directAnswer || "").trim() ||
      String(noraLaborLevelSheet.directAnswer || "").trim() ||
      String(noraLaborInterviewBands.directAnswer || "").trim();

    const reply = buildReply(
      buildExplicitWebVerificationAnswer({
        internalAnswer: internalLaborAnswer,
        webContext: earlyNoraWebContext,
      }),
      { type: "none" },
      {
        intent: parsed,
        restaurantId,
        sessionId,
        uiContext: compactUiContextForMeta(uiContext),
        interlocutor: interlocutorMeta,
        interlocutorMemoryBias: interlocutorAdaptation.recentMemoryBias,
        explicitWebVerificationRequested: true,
        noraWebContextUsed: earlyNoraWebContext.used,
        noraWebContextUnavailable: earlyNoraWebContext.unavailable,
        noraWebContextLane: earlyNoraWebContext.lane,
        noraWebContextPolicyLane: earlyNoraWebContext.policyLane,
        noraWebContextReason: earlyNoraWebContext.reason,
        noraWebContextQuery: earlyNoraWebContext.query,
        noraWebContextRiskLevel: earlyNoraWebContext.riskLevel,
        noraWebContextLatencyMs: earlyNoraWebContext.latencyMs,
        noraWebProvider: earlyNoraWebContext.provider,
        noraWebProviderAttempted: earlyNoraWebContext.providerAttempted,
        noraWebProviderError: earlyNoraWebContext.providerError,
        noraWebResultCount: earlyNoraWebContext.resultCount,
        noraWebCacheStatus: earlyNoraWebContext.cacheStatus,
        noraWebCacheScope: earlyNoraWebContext.cacheScope,
        noraWebCacheKey: earlyNoraWebContext.cacheKey,
        noraWebCacheTtlMs: earlyNoraWebContext.cacheTtlMs,
        noraWebCacheReason: earlyNoraWebContext.cacheReason,
        noraWebKnowledgeCandidateStatus:
          earlyNoraWebContext.knowledgeCandidateStatus,
        noraWebKnowledgeCandidateKey:
          earlyNoraWebContext.knowledgeCandidateKey,
        noraWebKnowledgeCandidateReason:
          earlyNoraWebContext.knowledgeCandidateReason,
        noraWebSources: compactNoraWebSourcesForMeta(
          earlyNoraWebContext.sources,
        ),
        noraWebVerificationCard: {
          title: "Verifica fonti online",
          topic: normalizedUserMessage,
          provider: earlyNoraWebContext.provider,
          internalAnswer: internalLaborAnswer,
          sources: compactNoraWebSourcesForMeta(
            earlyNoraWebContext.sources,
          ),
          suggestedExports: ["word", "excel"],
        },
      },
    );

    await safeLogInteraction(
      normalizedUserMessage,
      reply.answer,
      {
        source: "groq_brain",
        usedLLM: false,
        parsedIntent: parsed,
        explicit_web_verification_requested: true,
        nora_web_context_used: earlyNoraWebContext.used,
        nora_web_context_unavailable: earlyNoraWebContext.unavailable,
        nora_web_context_lane: earlyNoraWebContext.lane,
        nora_web_context_policy_lane: earlyNoraWebContext.policyLane,
        nora_web_context_reason: earlyNoraWebContext.reason,
        nora_web_context_query: earlyNoraWebContext.query,
        nora_web_context_risk_level: earlyNoraWebContext.riskLevel,
        nora_web_context_latency_ms: earlyNoraWebContext.latencyMs,
        nora_web_provider: earlyNoraWebContext.provider,
        nora_web_provider_attempted: earlyNoraWebContext.providerAttempted,
        nora_web_provider_error: earlyNoraWebContext.providerError,
        nora_web_result_count: earlyNoraWebContext.resultCount,
        nora_web_cache_status: earlyNoraWebContext.cacheStatus,
        nora_web_cache_scope: earlyNoraWebContext.cacheScope,
        nora_web_cache_key: earlyNoraWebContext.cacheKey,
        nora_web_cache_ttl_ms: earlyNoraWebContext.cacheTtlMs,
        nora_web_cache_reason: earlyNoraWebContext.cacheReason,
        nora_web_knowledge_candidate_status:
          earlyNoraWebContext.knowledgeCandidateStatus,
        nora_web_knowledge_candidate_key:
          earlyNoraWebContext.knowledgeCandidateKey,
        nora_web_knowledge_candidate_reason:
          earlyNoraWebContext.knowledgeCandidateReason,
        nora_web_sources: compactNoraWebSourcesForMeta(
          earlyNoraWebContext.sources,
        ),
        restaurantId,
        sessionId,
        ui_context: compactUiContextForMeta(uiContext),
        interlocutor: interlocutorMeta,
        interlocutor_memory_bias: interlocutorAdaptation.recentMemoryBias,
        latency_ms: Date.now() - t0,
      },
      {
        restaurant_id: rid,
        session_id: sid,
        latency_ms: Date.now() - t0,
      },
    );

    writeLocalInterlocutorMemory({
      restaurantId,
      sessionId,
      uiContext,
      activeFlowType: activeFlowAtStart?.type || null,
      adaptation: interlocutorAdaptation,
    });
    await rememberDeterministicConversationTurn({
      reply,
      reason: "explicit_web_verification",
      activeFlowType: activeFlowAtStart?.type || null,
      operationalPriority: brainDecision.operationalPriority,
      taskState: activeTaskState,
    });

    return {
      reply,
      parsedIntent: parsed,
      usedLLM: false,
      rawModelResponse: null,
    };
  }

  if (noraLaborInterviewBands.shouldUse && noraLaborInterviewBands.directAnswer) {
    const reply = buildReply(
      noraLaborInterviewBands.directAnswer,
      { type: "none" },
      {
        intent: parsed,
        restaurantId,
        sessionId,
        uiContext: compactUiContextForMeta(uiContext),
        noraLaborInterviewBandsUsed: true,
        noraLaborInterviewBandsVersion: noraLaborInterviewBands.version,
        noraLaborInterviewBandsLane: noraLaborInterviewBands.lane,
        noraLaborInterviewBandsReason: noraLaborInterviewBands.reason,
        noraLaborInterviewBandsLevel: noraLaborInterviewBands.level,
        noraLaborInterviewBandsWeeklyHours:
          noraLaborInterviewBands.weeklyHours,
        noraLaborInterviewBandsSourceState:
          noraLaborInterviewBands.sourceState,
        noraLaborInterviewBandsRowsCount:
          noraLaborInterviewBands.rows.length,
        noraLaborInterviewBandsExportable:
          noraLaborInterviewBands.exportable,
        noraLaborInterviewBandsSummary: noraLaborInterviewBands.summary,
      },
    );

    await safeLogInteraction(
      normalizedUserMessage,
      reply.answer,
      {
        source: "groq_brain",
        usedLLM: false,
        parsedIntent: parsed,
        nora_labor_interview_bands_direct: true,
        nora_labor_interview_bands_lane: noraLaborInterviewBands.lane,
        nora_labor_interview_bands_reason: noraLaborInterviewBands.reason,
        nora_labor_interview_bands_level: noraLaborInterviewBands.level,
        nora_labor_interview_bands_weekly_hours:
          noraLaborInterviewBands.weeklyHours,
        nora_labor_interview_bands_source_state:
          noraLaborInterviewBands.sourceState,
        nora_labor_interview_bands_rows_count:
          noraLaborInterviewBands.rows.length,
        restaurantId,
        sessionId,
        ui_context: compactUiContextForMeta(uiContext),
        interlocutor: interlocutorMeta,
        interlocutor_memory_bias: interlocutorAdaptation.recentMemoryBias,
        latency_ms: Date.now() - t0,
      },
      {
        restaurant_id: rid,
        session_id: sid,
        latency_ms: Date.now() - t0,
      },
    );

    writeLocalInterlocutorMemory({
      restaurantId,
      sessionId,
      uiContext,
      activeFlowType: activeFlowAtStart?.type || null,
      adaptation: interlocutorAdaptation,
    });
    writeLocalOperationalMemory({
      restaurantId,
      sessionId,
      uiContext,
      userMessage: normalizedUserMessage,
      answer: reply.answer,
      activeFlowType: activeFlowAtStart?.type || null,
      operationalPriority: brainDecision.operationalPriority,
      clientRecentTurn: effectiveClientRecentTurn,
      clientOperationalSnapshot: effectiveClientOperationalSnapshot,
      taskState: activeTaskState,
    });
    await rememberDeterministicConversationTurn({
      reply,
      reason: "nora_labor_interview_bands",
      activeFlowType: activeFlowAtStart?.type || null,
      operationalPriority: brainDecision.operationalPriority,
      taskState: activeTaskState,
    });

    return {
      reply,
      parsedIntent: parsed,
      usedLLM: false,
      rawModelResponse: null,
    };
  }

  const earlyMobileStaffPresenceReply =
    isMobileNoraContext(uiContext) &&
    isMobileStaffPresenceRequest(normalizedUserMessage)
      ? buildMobileStaffPresenceIntakeReply({
          parsed,
          userMessage: normalizedUserMessage,
          uiContext,
        })
      : null;

  if (earlyMobileStaffPresenceReply) {
    await safeLogInteraction(
      normalizedUserMessage,
      earlyMobileStaffPresenceReply.answer,
      {
        source: "groq_brain",
        usedLLM: false,
        parsedIntent: parsed,
        restaurantId,
        sessionId,
        ui_context: compactUiContextForMeta(uiContext),
        mobile_intake: true,
        mobile_intake_kind: "staff_presence",
        mobile_intake_preempted_continuity: true,
        interlocutor: interlocutorMeta,
        interlocutor_memory_bias: interlocutorAdaptation.recentMemoryBias,
        latency_ms: Date.now() - t0,
      },
      { restaurant_id: rid, session_id: sid, latency_ms: Date.now() - t0 },
    );

    writeLocalInterlocutorMemory({
      restaurantId,
      sessionId,
      uiContext,
      activeFlowType: activeFlowAtStart?.type || null,
      adaptation: interlocutorAdaptation,
    });
    await rememberDeterministicConversationTurn({
      reply: earlyMobileStaffPresenceReply,
      reason: "mobile_staff_presence_intake_preempt_continuity",
      activeFlowType: activeFlowAtStart?.type || null,
      operationalPriority: brainDecision.operationalPriority,
      taskState: activeTaskState,
    });

    return {
      reply: earlyMobileStaffPresenceReply,
      parsedIntent: parsed,
      usedLLM: false,
      rawModelResponse: null,
    };
  }
  const taskStateContinuationDecision =
    conversationContinuationLocalDetourShieldActive
      ? null
      : buildTaskStateContinuationDecision({
          taskState: activeTaskState,
          activeFlowType: activeFlowAtStart?.type || null,
          existingData:
            activeFlowAtStart?.data && typeof activeFlowAtStart.data === "object"
              ? (activeFlowAtStart.data as Record<string, unknown>)
              : {},
          userMessage: normalizedUserMessage,
          parsed,
          uiContext,
          forceDecision: !!taskStateDecisionBias?.shouldForceContinuationDecision,
          decisionReason: taskStateDecisionBias?.reason || null,
        });

  if (taskStateContinuationDecision) {
    const reply = buildReply(
      taskStateContinuationDecision.answer,
      taskStateContinuationDecision.action,
      {
        intent: parsed,
        restaurantId,
        sessionId,
        uiContext: compactUiContextForMeta(uiContext),
        flowSuggested: taskStateContinuationDecision.flowSuggested,
      },
    );

    await safeLogInteraction(
      normalizedUserMessage,
      reply.answer,
      {
        source: "groq_brain",
        usedLLM: false,
        parsedIntent: parsed,
        task_state_continuation: true,
        task_state_reason: taskStateContinuationDecision.reason,
        restaurantId,
        sessionId,
        ui_context: compactUiContextForMeta(uiContext),
        interlocutor: interlocutorMeta,
        interlocutor_memory_bias: interlocutorAdaptation.recentMemoryBias,
        latency_ms: Date.now() - t0,
      },
      {
        restaurant_id: rid,
        session_id: sid,
        latency_ms: Date.now() - t0,
      },
    );

    writeLocalInterlocutorMemory({
      restaurantId,
      sessionId,
      uiContext,
      activeFlowType: activeFlowAtStart?.type || null,
      adaptation: interlocutorAdaptation,
    });
    await rememberDeterministicConversationTurn({
      reply,
      reason: "task_state_continuation",
      activeFlowType:
        taskStateContinuationDecision.flowSuggested?.type ||
        activeFlowAtStart?.type ||
        null,
      operationalPriority: brainDecision.operationalPriority,
      taskState:
        taskStateContinuationDecision.flowSuggested
          ? readTaskState({
              type:
                String(taskStateContinuationDecision.flowSuggested.type || "").trim() ||
                "generic_operational_support",
              step: 1,
              data:
                taskStateContinuationDecision.flowSuggested.data &&
                typeof taskStateContinuationDecision.flowSuggested.data === "object"
                  ? taskStateContinuationDecision.flowSuggested.data
                  : {},
            })
          : activeTaskState,
    });

    return {
      reply,
      parsedIntent: parsed,
      usedLLM: false,
      rawModelResponse: null,
    };
  }

  const clientOperationalSnapshotRecoveryDecision =
    buildClientOperationalSnapshotRecoveryDecision({
      userMessage: normalizedUserMessage,
      snapshot: effectiveClientOperationalSnapshot,
      activeFlowType: activeFlowAtStart?.type || null,
      uiContext,
      existingData:
        activeFlowAtStart?.data && typeof activeFlowAtStart.data === "object"
          ? (activeFlowAtStart.data as Record<string, unknown>)
          : null,
    });

  if (clientOperationalSnapshotRecoveryDecision) {
    const reply = buildReply(
      clientOperationalSnapshotRecoveryDecision.answer,
      clientOperationalSnapshotRecoveryDecision.action,
      {
        intent: parsed,
        restaurantId,
        sessionId,
        uiContext: compactUiContextForMeta(uiContext),
        flowSuggested: clientOperationalSnapshotRecoveryDecision.flowSuggested,
      },
    );

    await safeLogInteraction(
      normalizedUserMessage,
      reply.answer,
      {
        source: "groq_brain",
        usedLLM: false,
        parsedIntent: parsed,
        client_operational_snapshot_recovery: true,
        client_operational_snapshot_recovery_reason:
          clientOperationalSnapshotRecoveryDecision.reason,
        restaurantId,
        sessionId,
        ui_context: compactUiContextForMeta(uiContext),
        interlocutor: interlocutorMeta,
        interlocutor_memory_bias: interlocutorAdaptation.recentMemoryBias,
        latency_ms: Date.now() - t0,
      },
      {
        restaurant_id: rid,
        session_id: sid,
        latency_ms: Date.now() - t0,
      },
    );

    writeLocalInterlocutorMemory({
      restaurantId,
      sessionId,
      uiContext,
      activeFlowType: activeFlowAtStart?.type || null,
      adaptation: interlocutorAdaptation,
    });
    writeLocalOperationalMemory({
      restaurantId,
      sessionId,
      uiContext,
      userMessage: normalizedUserMessage,
      answer: reply.answer,
      activeFlowType: activeFlowAtStart?.type || null,
      operationalPriority: brainDecision.operationalPriority,
      clientRecentTurn: effectiveClientRecentTurn,
      clientOperationalSnapshot: effectiveClientOperationalSnapshot,
      taskState: activeTaskState,
    });
    await rememberDeterministicConversationTurn({
      reply,
      reason: "client_operational_snapshot_recovery",
      activeFlowType: activeFlowAtStart?.type || null,
      operationalPriority: brainDecision.operationalPriority,
      taskState: activeTaskState,
    });

    return {
      reply,
      parsedIntent: parsed,
      usedLLM: false,
      rawModelResponse: null,
    };
  }

  if (metaCapabilityIntent && !taskStateDetourShieldActive) {
    const reply = buildNoraMetaCapabilityReply({
      intent: metaCapabilityIntent,
      parsed,
      uiContext,
    });

    await safeLogInteraction(
      normalizedUserMessage,
      reply.answer,
      {
        source: "groq_brain",
        usedLLM: false,
        parsedIntent: parsed,
        meta_capability_guard: true,
        meta_capability_intent: metaCapabilityIntent,
        restaurantId,
        sessionId,
        ui_context: compactUiContextForMeta(uiContext),
        interlocutor: interlocutorMeta,
        interlocutor_memory_bias: interlocutorAdaptation.recentMemoryBias,
        latency_ms: Date.now() - t0,
      },
      {
        restaurant_id: rid,
        session_id: sid,
        latency_ms: Date.now() - t0,
      },
    );

    writeLocalInterlocutorMemory({
      restaurantId,
      sessionId,
      uiContext,
      activeFlowType: activeFlowAtStart?.type || null,
      adaptation: interlocutorAdaptation,
    });
    await rememberDeterministicConversationTurn({
      reply,
      reason: "meta_capability_guard",
      activeFlowType: activeFlowAtStart?.type || null,
      operationalPriority: brainDecision.operationalPriority,
      taskState: activeTaskState,
    });

    return {
      reply,
      parsedIntent: parsed,
      usedLLM: false,
      rawModelResponse: null,
    };
  }

  const cheap = conversationContinuationDecision.shouldContinue
    ? null
    : answerWithoutLLM(parsed);
  if (cheap) {
    const cheapWithContext = buildReply(
      cheap.answer,
      cheap.action || { type: "none" },
      {
        ...(cheap.meta || {}),
        uiContext: compactUiContextForMeta(uiContext),
        interlocutor: interlocutorMeta,
        interlocutorMemoryBias: interlocutorAdaptation.recentMemoryBias,
      },
    );

    await safeLogInteraction(
      normalizedUserMessage,
      cheapWithContext.answer,
      {
        source: "groq_brain",
        usedLLM: false,
        parsedIntent: parsed,
        restaurantId,
        sessionId,
        ui_context: compactUiContextForMeta(uiContext),
        interlocutor: interlocutorMeta,
        interlocutor_memory_bias: interlocutorAdaptation.recentMemoryBias,
        latency_ms: Date.now() - t0,
      },
      { restaurant_id: rid, session_id: sid, latency_ms: Date.now() - t0 },
    );

    writeLocalInterlocutorMemory({
      restaurantId,
      sessionId,
      uiContext,
      activeFlowType: activeFlowAtStart?.type || null,
      adaptation: interlocutorAdaptation,
    });
    await rememberDeterministicConversationTurn({
      reply: cheapWithContext,
      reason: "cheap_without_llm",
      activeFlowType: activeFlowAtStart?.type || null,
      operationalPriority: brainDecision.operationalPriority,
      taskState: activeTaskState,
    });

    return {
      reply: cheapWithContext,
      parsedIntent: parsed,
      usedLLM: false,
    };
  }

  if (
    targetedOperationalClarification.shouldClarify &&
    !shouldLetWebSupportedKnowledgeReachModel
  ) {
    const clarificationReply = buildReply(
      targetedOperationalClarification.clarificationQuestion,
      { type: "none" },
      {
        parsedIntent: parsed,
        restaurantId,
        sessionId,
        uiContext: compactUiContextForMeta(uiContext),
        interlocutor: interlocutorMeta,
        interlocutorMemoryBias: interlocutorAdaptation.recentMemoryBias,
        targetedOperationalClarification: true,
        targetedOperationalClarificationFlowType:
          targetedOperationalClarification.activeFlowType,
        targetedOperationalClarificationKind:
          targetedOperationalClarification.clarificationKind,
        targetedOperationalClarificationReason:
          targetedOperationalClarification.reason,
        targetedOperationalClarificationSignals:
          targetedOperationalClarification.matchedSignals,
        lightOperationalFollowUpContinuity:
          !!lightOperationalFollowUpContext?.shouldForceContinuity,
        lightOperationalFollowUpFlowType:
          lightOperationalFollowUpContext?.activeFlowType || null,
        lightOperationalFollowUpReason:
          lightOperationalFollowUpContext?.reason || null,
      },
    );

    await safeLogInteraction(
      normalizedUserMessage,
      clarificationReply.answer,
      {
        source: "groq_brain",
        usedLLM: false,
        parsedIntent: parsed,
        restaurantId,
        sessionId,
        targeted_operational_clarification: true,
        targeted_operational_clarification_flow_type:
          targetedOperationalClarification.activeFlowType,
        targeted_operational_clarification_kind:
          targetedOperationalClarification.clarificationKind,
        targeted_operational_clarification_reason:
          targetedOperationalClarification.reason,
        targeted_operational_clarification_signals:
          targetedOperationalClarification.matchedSignals,
        light_operational_followup_continuity:
          !!lightOperationalFollowUpContext?.shouldForceContinuity,
        light_operational_followup_flow_type:
          lightOperationalFollowUpContext?.activeFlowType || null,
        light_operational_followup_reason:
          lightOperationalFollowUpContext?.reason || null,
        ui_context: compactUiContextForMeta(uiContext),
        interlocutor: interlocutorMeta,
        interlocutor_memory_bias: interlocutorAdaptation.recentMemoryBias,
        latency_ms: Date.now() - t0,
      },
      { restaurant_id: rid, session_id: sid, latency_ms: Date.now() - t0 },
    );

    writeLocalInterlocutorMemory({
      restaurantId,
      sessionId,
      uiContext,
      activeFlowType: activeFlowAtStart?.type || null,
      adaptation: interlocutorAdaptation,
    });
    await rememberDeterministicConversationTurn({
      reply: clarificationReply,
      reason: "targeted_operational_clarification",
      activeFlowType: targetedOperationalClarification.activeFlowType || null,
      operationalPriority: brainDecision.operationalPriority,
      taskState: activeTaskState,
    });

    return {
      reply: clarificationReply,
      parsedIntent: parsed,
      usedLLM: false,
      rawModelResponse: null,
    };
  }

  const explicitModuleCommandForBrain = classifyExplicitModuleCommand({
    message: normalizedUserMessage,
    uiContext,
  });
  const explicitStaffPresenceCommandForBrain =
    explicitModuleCommandForBrain?.kind === "staff_presence";
  const explicitNoShowCommandForBrain =
    explicitModuleCommandForBrain?.kind === "reservation_no_show";

  const isReservationIntentNow =
    !explicitStaffPresenceCommandForBrain &&
    !explicitNoShowCommandForBrain &&
    (brainDecision.lane === "reservation" ||
      isReservationIntentForDeterministicRouting(
        parsed,
        normalizedUserMessage,
      ));
  const mobileStaffPresenceIntakeReply =
    explicitStaffPresenceCommandForBrain ||
    (isMobileNoraContext(uiContext) &&
      isMobileStaffPresenceRequest(normalizedUserMessage))
      ? buildMobileStaffPresenceIntakeReply({
          parsed,
          userMessage: normalizedUserMessage,
          uiContext,
        })
      : null;
  const mobileReservationIntakeReply =
    isReservationIntentNow &&
    isMobileNoraContext(uiContext) &&
    !mobileStaffPresenceIntakeReply
      ? buildMobileReservationIntakeReply({
          parsed,
          userMessage: normalizedUserMessage,
          uiContext,
        })
      : null;

  const mobileIntakeReply =
    mobileStaffPresenceIntakeReply || mobileReservationIntakeReply;
  if (mobileIntakeReply) {
    await safeLogInteraction(
      normalizedUserMessage,
      mobileIntakeReply.answer,
      {
        source: "groq_brain",
        usedLLM: false,
        parsedIntent: parsed,
        restaurantId,
        sessionId,
        ui_context: compactUiContextForMeta(uiContext),
        mobile_intake: true,
        mobile_intake_kind: mobileStaffPresenceIntakeReply
          ? "staff_presence"
          : "reservation",
        interlocutor: interlocutorMeta,
        interlocutor_memory_bias: interlocutorAdaptation.recentMemoryBias,
        latency_ms: Date.now() - t0,
      },
      { restaurant_id: rid, session_id: sid, latency_ms: Date.now() - t0 },
    );

    writeLocalInterlocutorMemory({
      restaurantId,
      sessionId,
      uiContext,
      activeFlowType: activeFlowAtStart?.type || null,
      adaptation: interlocutorAdaptation,
    });
    await rememberDeterministicConversationTurn({
      reply: mobileIntakeReply,
      reason: mobileStaffPresenceIntakeReply
        ? "mobile_staff_presence_intake"
        : "mobile_reservation_intake",
      activeFlowType: activeFlowAtStart?.type || null,
      operationalPriority: brainDecision.operationalPriority,
      taskState: activeTaskState,
    });

    return {
      reply: mobileIntakeReply,
      parsedIntent: parsed,
      usedLLM: false,
      rawModelResponse: null,
    };
  }

  if (explicitNoShowCommandForBrain && explicitModuleCommandForBrain?.action) {
    const reply = buildReply(
      explicitModuleCommandForBrain.answer,
      explicitModuleCommandForBrain.action,
      {
        intent: parsed,
        uiContext: compactUiContextForMeta(uiContext),
        explicitModuleCommand: true,
        explicitModuleCommandKind: explicitModuleCommandForBrain.kind,
        noShowRequiresReservationSelection: true,
      },
    );

    await rememberDeterministicConversationTurn({
      reply,
      reason: "explicit_no_show_command",
      activeFlowType: activeFlowAtStart?.type || null,
      operationalPriority: brainDecision.operationalPriority,
      taskState: activeTaskState,
    });

    return {
      reply,
      parsedIntent: parsed,
      usedLLM: false,
      rawModelResponse: null,
    };
  }

  if (
    !isReservationIntentNow &&
    !shouldLetWebSupportedKnowledgeReachModel &&
    operationalDecision.mode === "operational_fallback" &&
    !lightOperationalFollowUpContext?.shouldForceContinuity &&
    !conversationContinuationDecision.shouldContinue
  ) {
    const operationalFallback = buildOperationalFallbackReply(parsed, uiContext);
    if (operationalFallback) {
      await safeLogInteraction(
        normalizedUserMessage,
        operationalFallback.answer,
        {
          source: "groq_brain",
          usedLLM: false,
          parsedIntent: parsed,
          operational_fallback: true,
          operational_fallback_suppressed_by_brain: false,
          restaurantId,
          sessionId,
          ui_context: compactUiContextForMeta(uiContext),
          interlocutor: interlocutorMeta,
          interlocutor_memory_bias: interlocutorAdaptation.recentMemoryBias,
          latency_ms: Date.now() - t0,
        },
        { restaurant_id: rid, session_id: sid, latency_ms: Date.now() - t0 },
      );

      writeLocalInterlocutorMemory({
        restaurantId,
        sessionId,
        uiContext,
        activeFlowType: activeFlowAtStart?.type || null,
        adaptation: interlocutorAdaptation,
      });
      await rememberDeterministicConversationTurn({
        reply: operationalFallback,
        reason: "operational_fallback",
        activeFlowType: activeFlowAtStart?.type || null,
        operationalPriority: brainDecision.operationalPriority,
        taskState: activeTaskState,
      });

      return {
        reply: operationalFallback,
        parsedIntent: parsed,
        usedLLM: false,
        rawModelResponse: null,
      };
    }
  }

  if (
    parsed.type === "area_query" &&
    !(
      isReservationFlowType(activeFlowAtStart?.type) &&
      brainDecision.shouldRespectActiveFlow
    )
  ) {
    const areas = await fetchAreasFromDB(restaurantId);
    const customerFacingAreas = getCustomerFacingAreaNames(areas);

    if (!customerFacingAreas.length) {
      const r = buildReply(
        "Non ho trovato aree cliente configurate. Controlla la sezione **Aree** o le impostazioni del locale.",
        { type: "none" },
        {
          uiContext: compactUiContextForMeta(uiContext),
          interlocutor: interlocutorMeta,
          interlocutorMemoryBias: interlocutorAdaptation.recentMemoryBias,
        },
      );
      await rememberDeterministicConversationTurn({
        reply: r,
        reason: "area_query_no_customer_areas",
        activeFlowType: activeFlowAtStart?.type || null,
        operationalPriority: brainDecision.operationalPriority,
        taskState: activeTaskState,
      });
      return { reply: r, parsedIntent: parsed, usedLLM: false };
    }

    const list = customerFacingAreas.map((a) => `• ${a}`).join("\n");

    const r = buildReply(
      `Le aree configurate per i clienti sono:\n\n${list}\n\nVuoi approfondire una di queste aree o vedere la situazione globale di oggi?`,
      { type: "none" },
      {
        uiContext: compactUiContextForMeta(uiContext),
        interlocutor: interlocutorMeta,
        interlocutorMemoryBias: interlocutorAdaptation.recentMemoryBias,
      },
    );
    await rememberDeterministicConversationTurn({
      reply: r,
      reason: "area_query",
      activeFlowType: activeFlowAtStart?.type || null,
      operationalPriority: brainDecision.operationalPriority,
      taskState: activeTaskState,
    });
    return { reply: r, parsedIntent: parsed, usedLLM: false };
  }

  if (
    parsed.type === "area_status" &&
    parsed.targetArea &&
    !(
      isReservationFlowType(activeFlowAtStart?.type) &&
      brainDecision.shouldRespectActiveFlow
    )
  ) {
    const areas = await fetchAreasFromDB(restaurantId);
    const names = getCustomerFacingAreaNames(areas);
    const wanted = parsed.targetArea.toLowerCase();

    const similar =
      names.find((n) => n.toLowerCase().startsWith(wanted)) ||
      names.find((n) => n.toLowerCase().includes(wanted));

    if (!similar) {
      const msg = `L’area "${parsed.targetArea}" non esiste tra quelle cliente. Vuoi vedere la lista completa delle aree disponibili?`;
      const r = buildReply(msg, { type: "none" }, {
        uiContext: compactUiContextForMeta(uiContext),
        interlocutor: interlocutorMeta,
        interlocutorMemoryBias: interlocutorAdaptation.recentMemoryBias,
      });
      await rememberDeterministicConversationTurn({
        reply: r,
        reason: "area_status_not_found",
        activeFlowType: activeFlowAtStart?.type || null,
        operationalPriority: brainDecision.operationalPriority,
        taskState: activeTaskState,
      });
      return { reply: r, parsedIntent: parsed, usedLLM: false };
    }

    const msg = `📍 **${similar}**\n\nPer numeri aggiornati su coperti, tavoli occupati e pressione oraria ti consiglio di chiedere: **"situazione oggi"**.`;
    const r = buildReply(msg, { type: "none" }, {
      uiContext: compactUiContextForMeta(uiContext),
      interlocutor: interlocutorMeta,
      interlocutorMemoryBias: interlocutorAdaptation.recentMemoryBias,
    });
    await rememberDeterministicConversationTurn({
      reply: r,
      reason: "area_status",
      activeFlowType: activeFlowAtStart?.type || null,
      operationalPriority: brainDecision.operationalPriority,
      taskState: activeTaskState,
    });
    return { reply: r, parsedIntent: parsed, usedLLM: false };
  }

  if (!hasConfiguredNoraChatProvider()) {
    const msg = isReservationIntentNow
      ? "Va bene, preparo la prenotazione con quello che abbiamo qui."
      : "In questo momento non ho la parte più ragionata disponibile, ma posso ancora aiutarti a leggere la pagina, fare i passaggi rapidi e mettere ordine sul punto aperto.";

    const reply = buildReply(
      msg,
      isReservationIntentNow
        ? buildReservationContextAction(uiContext)
        : { type: "none" },
      {
        intent: parsed,
        uiContext: compactUiContextForMeta(uiContext),
        interlocutor: interlocutorMeta,
        interlocutorMemoryBias: interlocutorAdaptation.recentMemoryBias,
        localDeterministicMode: isReservationIntentNow,
        missingChatProvider: true,
      },
    );

    notificationManager.addAlert(
      "warning",
      "Nora non ha la parte ragionata attiva",
      "Configura almeno un provider chat per riattivarla, mantenendo comunque vivi i passaggi locali.",
    );

    await safeLogInteraction(
      normalizedUserMessage,
      reply.answer,
      {
        source: "groq_brain",
        usedLLM: false,
        parsedIntent: parsed,
        missingChatProvider: true,
        restaurantId,
        sessionId,
        ui_context: compactUiContextForMeta(uiContext),
        interlocutor: interlocutorMeta,
        interlocutor_memory_bias: interlocutorAdaptation.recentMemoryBias,
        latency_ms: Date.now() - t0,
      },
      { restaurant_id: rid, session_id: sid, latency_ms: Date.now() - t0 },
    );

    writeLocalInterlocutorMemory({
      restaurantId,
      sessionId,
      uiContext,
      activeFlowType: activeFlowAtStart?.type || null,
      adaptation: interlocutorAdaptation,
    });
    await rememberDeterministicConversationTurn({
      reply,
      reason: "missing_chat_provider",
      activeFlowType: activeFlowAtStart?.type || null,
      operationalPriority: brainDecision.operationalPriority,
      taskState: activeTaskState,
    });

    return {
      reply,
      parsedIntent: parsed,
      usedLLM: false,
    };
  }

  const unified = await fetchUnifiedTutorContext({
    userMessage: normalizedUserMessage,
    parsed,
    restaurantId,
    uiContext,
    includeTodayStatus: false,
    activeFlowType: activeFlowAtStart?.type || null,
    operationalSituationalQuestion,
    brainDecision,
    createEmbedding: createGroqEmbedding,
  });

  const tenantOperatingConstitutionContext =
    await fetchTenantOperatingConstitutionContext({
      admin: sbAdminOrNull(),
      restaurantId,
      maxItems: 8,
      maxChars: 1800,
    });

  const restaurantStandardsContext: RestaurantStandardsContext =
    buildRestaurantStandardsContext({
      restaurantId,
      docsSources: unified.docsSources ?? [],
      tenantConstitution: tenantOperatingConstitutionContext,
      maxSources: 4,
      maxChars: 1500,
    });

  const restaurantStandardsMeta = buildRestaurantStandardsMeta(
    restaurantStandardsContext,
  );

  if (unified.operationalSignals) {
    brainDecision = decideNoraBrainDecision({
      parsed,
      userMessage: normalizedUserMessage,
      uiContext,
      activeFlowType: activeFlowAtStart?.type || null,
      operationalSignals: unified.operationalSignals,
      clientRecentTurn: effectiveClientRecentTurn,
      clientOperationalSnapshot: effectiveClientOperationalSnapshot,
    });
    operationalSituationalQuestion =
      brainDecision.operationalSituationalQuestion;
  }

  const conversationalIntelligence = buildNoraConversationalIntelligence({
    userMessage: normalizedUserMessage,
    brainDecision,
    interlocutorAdaptation,
    uiContext,
  });

  const rightHemispherePromptOptions = buildRightHemispherePromptOptions({
    restaurantStandardsContext,
    interlocutorAdaptation,
    conversationalIntelligence,
  });
  const hospitalityCanonPromptBlock =
    rightHemispherePromptOptions.hospitalityCanonPromptBlock;

  const localOperationalVoiceMemory = readLocalOperationalVoiceMemory({
    restaurantId,
    sessionId,
  });

  const operationalAnswerGrounding: NoraOperationalAnswerGrounding =
    buildOperationalAnswerGrounding({
      brainDecision,
      operationalSignals: unified.operationalSignals,
      todayStatus: unified.todayStatus,
      uiContext,
      voiceMemory: localOperationalVoiceMemory,
      serviceStartSummary: pickLatestServiceStartMemorySummary(
        unified.memoryContextItems,
      ),
      operationalDayMemoryRisk: buildOperationalDayMemoryRiskPromotion({
        items: unified.memoryDayContextItems,
        serviceDate: unified.directorContextDate,
      }),
    });

  const temporalOperationalIntelligence =
    buildNoraTemporalOperationalIntelligence({
      userMessage: normalizedUserMessage,
      uiContext,
      brainDecision,
      operationalSignals: unified.operationalSignals,
      grounding: operationalAnswerGrounding,
      memoryItems: [
        ...unified.memoryContextItems,
        ...unified.memoryDayContextItems,
      ],
    });

  const persistentOperationalDecision =
    buildNoraPersistentOperationalDecision({
      userMessage: normalizedUserMessage,
      uiContext,
      brainDecision,
      grounding: operationalAnswerGrounding,
      operationalSignals: unified.operationalSignals,
      temporalIntelligence: temporalOperationalIntelligence,
    });

  const persistentOperationalMemoryCandidateRaw =
    buildNoraPersistentOperationalMemoryCandidate({
      decision: persistentOperationalDecision,
      userMessage: normalizedUserMessage,
    });
  const noraCorrectionCapture = buildNoraCorrectionCapture({
    restaurantId,
    userMessage: normalizedUserMessage,
    uiContext,
  });
  const noraFeedbackLoop = buildNoraFeedbackLoop({
    userMessage: normalizedUserMessage,
    previousAssistantAnswer: conversationState.lastAIMessage || null,
    correctionCapture: noraCorrectionCapture,
  });
  const noraMemoryIdentity = buildNoraMemoryIdentity({
    domainWorkingMemory: noraDomainWorkingMemory,
    candidate: persistentOperationalMemoryCandidateRaw,
    correctionCapture: noraCorrectionCapture,
    userMessage: normalizedUserMessage,
  });
  const noraMemoryIdentityRehearsal = buildNoraMemoryIdentityRehearsal({
    restaurantId,
  });
  const noraMemoryGovernance = buildNoraMemoryGovernance({
    domainWorkingMemory: noraDomainWorkingMemory,
    memoryIdentity: noraMemoryIdentity,
    correctionCapture: noraCorrectionCapture,
    candidate: persistentOperationalMemoryCandidateRaw,
  });
  const noraMemoryGovernanceRehearsal =
    buildNoraMemoryGovernanceRehearsal({
      restaurantId,
    });
  const noraMemoryRecallPolicy = buildNoraMemoryRecallPolicy({
    memoryIdentity: noraMemoryIdentity,
    memoryGovernance: noraMemoryGovernance,
    continuityItems: unified.memoryContextItems,
    userMessage: normalizedUserMessage,
  });
  const noraMemoryRecallPolicyRehearsal =
    buildNoraMemoryRecallPolicyRehearsal({
      restaurantId,
    });
  const noraMemoryDecayPolicy = buildNoraMemoryDecayPolicy({
    identity: noraMemoryIdentity,
    recallPolicy: noraMemoryRecallPolicy,
    continuityItems: unified.memoryContextItems,
    referenceServiceDate: unified.directorContextDate,
  });
  const noraMemoryDecayRehearsal = buildNoraMemoryDecayRehearsal({
    restaurantId,
  });
  const persistentOperationalMemoryCandidate =
    applyNoraMemoryGovernanceToPersistentCandidate({
      candidate: persistentOperationalMemoryCandidateRaw,
      governance: noraMemoryGovernance,
    });
  const noraMemoryGrowthEnginePre = buildNoraMemoryGrowthEngine({
    stage: "pre_model",
    restaurantId,
    userMessage: normalizedUserMessage,
    correctionCapture: noraCorrectionCapture,
    persistentCandidate: persistentOperationalMemoryCandidate,
    providerStyleCandidate: null,
  });
  const noraMemoryAnswerInfluence = buildNoraMemoryAnswerInfluence({
    styleItems: unified.noraStyleMemoryItems,
    localPreferenceItems: unified.noraLocalPreferenceItems,
    recentCorrectionItems: unified.noraRecentCorrectionItems,
  });
  const noraMemoryResponseContract = buildNoraMemoryResponseContract({
    userMessage: normalizedUserMessage,
    styleItems: unified.noraStyleMemoryItems,
    localPreferenceItems: unified.noraLocalPreferenceItems,
    recentCorrectionItems: unified.noraRecentCorrectionItems,
    answerInfluence: noraMemoryAnswerInfluence,
  });
  const noraMemoryUsePolicy = buildNoraMemoryUsePolicy({
    referenceServiceDate: unified.directorContextDate,
    styleItems: unified.noraStyleMemoryItems,
    localPreferenceItems: unified.noraLocalPreferenceItems,
    recentCorrectionItems: unified.noraRecentCorrectionItems,
    continuityItems: unified.memoryContextItems,
  });
  const noraIntentPriorityLane = buildNoraIntentPriorityLane({
    userMessage: normalizedUserMessage,
    parsed,
    continuation: conversationContinuationDecision,
    memoryUsePolicy: noraMemoryUsePolicy,
  });
  const noraMemoryQualityGate = buildNoraMemoryQualityGate({
    answerInfluence: noraMemoryAnswerInfluence,
    responseContract: noraMemoryResponseContract,
    feedbackLoop: noraFeedbackLoop,
  });
  const noraTraceEvaluation = buildNoraTraceEvaluation({
    identity: noraMemoryIdentity,
    governance: noraMemoryGovernance,
    recallPolicy: noraMemoryRecallPolicy,
    decayPolicy: noraMemoryDecayPolicy,
  });
  const noraTraceEvaluationRehearsal = buildNoraTraceEvaluationRehearsal();
  const noraMemoryClaimContract = buildNoraMemoryClaimContract({
    identity: noraMemoryIdentity,
    governance: noraMemoryGovernance,
    recallPolicy: noraMemoryRecallPolicy,
    decayPolicy: noraMemoryDecayPolicy,
    candidate: persistentOperationalMemoryCandidate,
  });
  const noraMemoryClaimContractRehearsal =
    buildNoraMemoryClaimContractRehearsal({
      restaurantId,
    });
  const noraMemoryModel = buildNoraMemoryModel({
    identity: noraMemoryIdentity,
    governance: noraMemoryGovernance,
    recallPolicy: noraMemoryRecallPolicy,
    decayPolicy: noraMemoryDecayPolicy,
    claimContract: noraMemoryClaimContract,
    candidate: persistentOperationalMemoryCandidate,
  });
  const noraHumanFollowThroughPolicy = buildNoraHumanFollowThroughPolicy({
    intention: noraIntentionCoreDecision,
    operationalAnswerGrounding,
    memoryClaimContract: noraMemoryClaimContract,
    isReservationIntentNow,
  });
  const noraHumanFollowThroughRehearsal =
    buildNoraHumanFollowThroughRehearsal({
      restaurantId,
    });
  const noraWhatsAppPresencePolicy = buildNoraWhatsAppPresencePolicy({
    intention: noraIntentionCoreDecision,
    operationalAnswerGrounding,
    isReservationIntentNow,
  });

  const clarificationContinuationBias = buildClarificationContinuationBias({
    consumedClarification: consumedOperationalClarification,
    isReservationIntentNow,
  });

  const lightOperationalLaneBias = buildLightOperationalLaneBias({
    activeFlowType: activeFlowAtStart?.type || null,
    followUpContext: lightOperationalFollowUpContext,
    currentLane: unified.responseLaneDecision.lane,
    shouldPreferOperationalReplyFromBrain,
    isReservationIntentNow,
    consumedClarification: clarificationContinuationBias.laneBiasInput,
  });

  const clientOperationalLaneBias = buildClientOperationalLaneBias({
    recentTurn: effectiveClientRecentTurn,
    uiContext,
    userMessage: normalizedUserMessage,
    currentLane: unified.responseLaneDecision.lane,
    operationalSituationalQuestion,
    shouldPreferOperationalReply: brainDecision.shouldPreferOperationalReply,
    isReservationIntentNow,
    taskStateLaneActive: !!taskStateContinuationBias?.shouldBiasLane,
    lightOperationalLaneActive: !!lightOperationalLaneBias?.shouldBiasLane,
    hasClientContinuityPromptBlock: !!clientOperationalContinuityPromptBlock,
  });

  const effectiveOperationalResponseLane =
    taskStateContinuationBias?.preferredLane ||
    lightOperationalLaneBias?.preferredLane ||
    clientOperationalLaneBias?.preferredLane ||
    unified.responseLaneDecision.lane;

  const effectiveOperationalResponseLaneReason =
    taskStateContinuationBias?.shouldBiasLane
      ? `${unified.responseLaneDecision.reason} + ${taskStateContinuationBias.reason}`
      : lightOperationalLaneBias?.meta.biasApplied
        ? `${unified.responseLaneDecision.reason} + ${lightOperationalLaneBias.meta.biasReason}`
        : clientOperationalLaneBias?.reason
          ? `${unified.responseLaneDecision.reason} + ${clientOperationalLaneBias.reason}`
      : unified.responseLaneDecision.reason;

  const shouldForceGroundedOperationalAnswer =
    operationalAnswerGrounding.shouldUse &&
    !isReservationIntentNow &&
    (shouldPreferOperationalReplyFromBrain ||
      !!taskStateContinuationBias?.shouldBiasLane ||
      !!lightOperationalLaneBias?.shouldBiasLane) &&
    (operationalSituationalQuestion ||
      brainDecision.shouldPreferOperationalReply ||
      !!taskStateContinuationBias?.shouldBiasLane ||
      !!lightOperationalLaneBias?.shouldBiasShaping) &&
    (effectiveOperationalResponseLane === "local_operational_reply" ||
      effectiveOperationalResponseLane === "director_operational_reply");

  const noraWebContext =
    earlyNoraWebContext ||
    (await fetchNoraWebContext({
      userMessage: conversationContinuationDecision.kind === "source_request"
        ? conversationContinuationLookupMessage
        : normalizedUserMessage,
      currentDomain: [
        conversationContinuationDecision.shouldContinue &&
        conversationContinuationDecision.activeTopicLabel
          ? `tema attivo: ${conversationContinuationDecision.activeTopicLabel}`
          : "",
        String(parsed.type || "").trim(),
        String(parsed.flowType || "").trim(),
        String(brainDecision.lane || "").trim(),
        String(activeFlowAtStart?.type || "").trim(),
        String(effectiveOperationalResponseLane || "").trim(),
      ]
        .filter(Boolean)
        .join(" "),
      admin: sbAdminOrNull(),
    }));

  const contextPhaseLatencyMs = elapsedMs(contextPhaseStartedAt);

  const systemPrompt = buildSystemPromptForGroq();
  const chatProviderPlan = getNoraChatProviderPlan();
  let selectedProvider: TutorContextMeta["selectedProvider"] =
    chatProviderPlan.primaryProvider;
  let selectedModel = chatProviderPlan.primaryModel;

  const shouldDeEmphasizeDocsForLightOperationalFollowUp =
    !!lightOperationalFollowUpContext?.shouldForceContinuity ||
    !!conversationContinuationDecision.shouldContinue ||
    !!clientOperationalLaneBias ||
    clarificationContinuationBias.shouldDeEmphasizeDocs ||
    !!taskStateContinuationBias?.shouldDeEmphasizeDocs ||
    taskStateDetourShieldActive;

  const promptDocsContextText =
    !shouldDeEmphasizeDocsForLightOperationalFollowUp &&
    (unified.responseLaneDecision.lane === "docs_help_reply" ||
      unified.responseLaneDecision.lane === "llm_general_reply")
      ? unified.docsContextText
      : "";

  const promptRagContextText =
    !shouldDeEmphasizeDocsForLightOperationalFollowUp &&
    (unified.responseLaneDecision.lane === "docs_help_reply" ||
      unified.responseLaneDecision.lane === "llm_general_reply")
      ? unified.ragContextText
      : "";

  const rightHemispherePromptPayload = buildRightHemispherePromptPayload({
    userMessage: normalizedUserMessage,
    restaurantId,
    restaurantStandardsContext,
    interlocutorAdaptation,
    conversationalIntelligence,
    memoryContextItems: unified.memoryContextItems,
    memoryDayContextItems: unified.memoryDayContextItems,
    directorContextUsed: unified.directorContextUsed,
    operationalSignalsUsed: unified.operationalSignalsUsed,
    docsSources: unified.docsSources,
    noraWebContext,
    noraDomainWorkingMemory,
    noraTurnIntentResolver,
    noraLaborInterviewBands,
    activeFlowType: activeFlowAtStart?.type || null,
    taskStateActive: !!activeTaskState,
    pendingAction:
      activeFlowAtStart?.data &&
      typeof activeFlowAtStart.data === "object" &&
      !Array.isArray(activeFlowAtStart.data)
        ? String(
            (activeFlowAtStart.data as Record<string, unknown>).pendingAction ||
              (activeFlowAtStart.data as Record<string, unknown>).pendingActionKind ||
              (activeFlowAtStart.data as Record<string, unknown>).pendingConfirmation ||
              "",
          )
        : null,
    isResetIntent: false,
    isCorrectionIntent: !!noraCorrectionCapture.shouldUse,
    isNavigationCommand: parsed.type === "open_section",
    isDirectConfirmation:
      conversationContinuationDecision.kind === "confirmation",
    whatsappCommandDetected: false,
  });

  const lightOperationalContinuationPromptBlock =
    buildLightOperationalContinuationPromptBlock({
      laneBias: lightOperationalLaneBias,
    });

  const noraKnowledgeAnswerStyleBlock = buildNoraKnowledgeAnswerStyleBlock({
    decision: noraKnowledgeGateDecision,
    userMessage: normalizedUserMessage,
  });

  const targetedOperationalClarificationPromptBlock =
    targetedOperationalClarification.promptBlock || "";

  const promptRagPayload = [
    unified.responseLanePromptDirective,
    buildMemoryContinuityPromptBlock(
      unified.responseLaneDecision.lane,
      unified.memoryContextItems,
    ),
    unified.memoryDayContextText,
    clientOperationalContinuityPromptBlock,
    clientOperationalSnapshotPromptBlock,
    noraEventQuoteContinuityGuard.promptBlock,
    noraIntentionCoreDecision.promptBlock,
    noraIntentionReplyPlan.promptBlock,
    noraTurnIntentResolver.promptBlock,
    noraTurnIntentResolverRehearsal.summary,
    noraConversationState.promptBlock,
    noraConversationStateRehearsal.summary,
    conversationContinuationPromptBlock,
    noraConversationContinuityProbe.promptBlock,
    lightOperationalFollowUpContext?.promptBlock || "",
    targetedOperationalClarificationPromptBlock,
    clarificationContinuationBias.promptBlock,
    taskStateDecisionBias?.promptBlock || "",
    taskStateContinuationBias?.promptBlock || "",
    lightOperationalContinuationPromptBlock,
    noraKnowledgeAnswerStyleBlock,
    temporalOperationalIntelligence.promptBlock,
    persistentOperationalDecision.promptBlock,
    noraCorrectionCapture.promptBlock,
    noraFeedbackLoop.promptBlock,
    noraMemoryModel.promptBlock,
    noraTraceEvaluation.promptBlock,
    noraTraceEvaluationRehearsal.promptBlock,
    noraMemoryClaimContract.promptBlock,
    noraMemoryClaimContractRehearsal.promptBlock,
    noraHumanFollowThroughPolicy.promptBlock,
    noraHumanFollowThroughRehearsal.promptBlock,
    noraWhatsAppPresencePolicy.promptBlock,
    noraMemoryAnswerInfluence.promptBlock,
    noraMemoryUsePolicy.promptBlock,
    noraMemoryResponseContract.promptBlock,
    noraMemoryQualityGate.promptBlock,
    noraMemoryGrowthEnginePre.promptBlock,
    persistentOperationalMemoryCandidate.promptBlock,
    operationalAnswerGrounding.promptBlock,
    ...rightHemispherePromptPayload.promptRagBlocks,
    promptRagContextText,
  ]
    .filter(Boolean)
    .join("\n\n");
  

  const userPrompt = buildUserPromptForGroq(
    normalizedUserMessage,
    parsed,
    promptRagPayload,
    promptDocsContextText,
    unified.directorContextText,
    unified.memoryContextText,
    {
      restaurantId,
      sessionId,
      uiContext,
      routingDecision: unified.routingDecision,
      contextSufficiencyScore: unified.contextSufficiencyScore,
      brainDecision,
      operationalSignals: unified.operationalSignals,
      operationalAnswerGroundingBlock: operationalAnswerGrounding.promptBlock,
      interlocutorAdaptation,
      restaurantStandardsPromptHintBlock:
        restaurantStandardsContext.promptHint?.line || "",
      hospitalityCanonPromptBlock,
      rightHemisphereRuntimeBlock:
        rightHemispherePromptOptions.rightHemisphereRuntimeBlock,
      webContext: noraWebContext.contextText,
    },
  );

  let modelContent: string;
  let modelJson: ModelPlannedReply;
  let chatProviderAttempts: unknown[];
  let aiUsageCostMeta = buildNoraAiUsageCostMeta({
    provider: selectedProvider,
    model: selectedModel,
    raw: null,
  });

  try {
    const completion = await callNoraChat(
      [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      { temperature: 0.35 },
    );

    selectedProvider = completion.provider;
    selectedModel = completion.model;
    chatProviderAttempts = completion.attempts;
    aiUsageCostMeta = buildNoraAiUsageCostMeta({
      provider: selectedProvider,
      model: selectedModel,
      raw: completion.raw,
    });
    modelContent = completion.content;
    modelJson = safeParseModelReply(modelContent);
  } catch (err: any) {
    chatProviderAttempts = getNoraChatProviderErrorAttempts(err);
    console.error("processUserMessageWithGroqBrain error:", err);

    const routingLogMeta = buildAssistantRoutingLogMeta({
      directorContextUsed: unified.directorContextUsed,
      memoryContextUsed: unified.memoryContextUsed,
      docsUsed: unified.docsUsed,
      ragUsed: unified.ragUsed,
      ragAttempted: unified.ragAttempted,
      ragSkippedReason: unified.ragSkippedReason,
      docsAttempted: unified.docsAttempted,
      routingReason: unified.routingDecision.reason,
      contextSufficiencyScore: unified.contextSufficiencyScore,
      selectedProvider,
      selectedModel,
      totalLatencyMs: elapsedMs(t0),
      laneLatencyMs: contextPhaseLatencyMs,
    });

    const contextLayersUsed: TutorContextMeta["contextLayersUsed"] =
      routingLogMeta.contextLayersUsed;

    const groundedCatchAnswer = operationalAnswerGrounding.shouldUse
      ? buildGroundedOperationalNaturalAnswer({
          grounding: operationalAnswerGrounding,
          uiContext,
        })
      : "";
    const guidanceDistressStarter =
      responseStrategy.kind === "guided_question" ||
      responseStrategy.kind === "guided_menu"
        ? buildGuidanceDistressStarter({
            userMessage: normalizedUserMessage,
            uiContext,
            previousUserMessage,
            taskRuntimeAction: taskRuntimeActionHint,
          })
        : null;
    const understandingClarifierAnswer =
      responseStrategy.kind === "guided_question" ||
      responseStrategy.kind === "guided_menu"
        ? buildUnderstandingClarifier({
            userMessage: normalizedUserMessage,
            parsed,
            uiContext,
            previousUserMessage,
            taskRuntimeAction: taskRuntimeActionHint,
          })?.answer || ""
        : "";
    const msg =
      responseStrategy.kind === "repair_reply"
        ? buildRepairRecoveryReply({
            userMessage: normalizedUserMessage,
            uiContext,
            previousUserMessage,
          })
        : responseStrategy.kind === "local_howto"
          ? buildLocalHowToBlockerReply({
              userMessage: normalizedUserMessage,
              uiContext,
            })
          : understandingClarifierAnswer
            ? understandingClarifierAnswer
            : (responseStrategy.kind === "guided_question" ||
                  responseStrategy.kind === "guided_menu") &&
                guidanceDistressStarter
              ? guidanceDistressStarter.answer
              : shouldForceGroundedOperationalAnswer
                ? groundedCatchAnswer || operationalAnswerGrounding.groundedAnswer
                : isReservationIntentNow
                  ? "Va bene, partiamo subito sulla richiesta."
                  : buildContextAwareAdvancedMotorFailureAnswer({
                      userMessage: normalizedUserMessage,
                      previousUserMessage,
                      parsed,
                      uiContext,
                      docsContextText: recoveryPolicy.forbidDocsFallback
                        ? ""
                        : unified.docsContextText,
                    });

    const reply = buildReply(
      msg,
      isReservationIntentNow
        ? buildReservationContextAction(uiContext)
        : { type: "none" },
      {
        intent: parsed,
        restaurantId,
        sessionId,
        uiContext: compactUiContextForMeta(uiContext),
        interlocutor: interlocutorMeta,
        interlocutorMemoryBias: interlocutorAdaptation.recentMemoryBias,
        docsAssistUsed: unified.docsUsed,
        docsAssistSources: unified.docsSources,
        noraWebContextUsed: noraWebContext.used,
        noraWebContextUnavailable: noraWebContext.unavailable,
        noraWebContextLane: noraWebContext.lane,
        noraWebContextPolicyLane: noraWebContext.policyLane,
        noraWebContextReason: noraWebContext.reason,
        noraWebContextQuery: noraWebContext.query,
        noraWebContextRiskLevel: noraWebContext.riskLevel,
        noraWebContextLatencyMs: noraWebContext.latencyMs,
        noraWebCacheStatus: noraWebContext.cacheStatus,
        noraWebCacheScope: noraWebContext.cacheScope,
        noraWebCacheKey: noraWebContext.cacheKey,
        noraWebCacheTtlMs: noraWebContext.cacheTtlMs,
        noraWebCacheReason: noraWebContext.cacheReason,
        noraWebKnowledgeCandidateStatus:
          noraWebContext.knowledgeCandidateStatus,
        noraWebKnowledgeCandidateKey: noraWebContext.knowledgeCandidateKey,
        noraWebKnowledgeCandidateReason:
          noraWebContext.knowledgeCandidateReason,
        noraWebSources: compactNoraWebSourcesForMeta(noraWebContext.sources),
        restaurantStandardsUsed: restaurantStandardsContext.hasStandards,
        restaurantStandards: restaurantStandardsMeta,
        hospitalityCanonUsed: !!hospitalityCanonPromptBlock,
        hospitalityCanonSummary: hospitalityCanonPromptBlock?.summary || null,
        directorContextUsed: unified.directorContextUsed,
        directorContextDate: unified.directorContextDate,
        directorContext: compactDirectorContextForMeta(unified.directorSnapshot),
        memoryContextUsed: unified.memoryContextUsed,
        memoryContextCount: unified.memoryContextItems.length,
        memoryRecallRankSummary: unified.memoryRecallRankSummary,
        memoryDayContextUsed: unified.memoryDayContextUsed,
        memoryDayContextCount: unified.memoryDayContextItems.length,
        memoryDriven:
          unified.responseLaneDecision.lane === "memory_continuity_reply" &&
          unified.memoryContextUsed,
        memoryLead:
          unified.memoryContextUsed && Array.isArray(unified.memoryContextItems)
            ? unified.memoryContextItems
                .slice(0, 2)
                .map((item: MemoryContextItem) => {
                  const kind = String(item.kind || "").trim() || "memory";
                  const date =
                    typeof item.service_date === "string" &&
                    /^\d{4}-\d{2}-\d{2}$/.test(item.service_date)
                      ? item.service_date.slice(5)
                      : "";
                  const title = String(item.title || "").trim();
                  const summary = String(item.summary || "").trim();
                  const merged =
                    title && summary && title.toLowerCase() !== summary.toLowerCase()
                      ? `${title} - ${summary}`
                      : title || summary;
                  const compact = merged.replace(/\s+/g, " ").trim();
                  return compact ? [kind, date, compact].filter(Boolean).join(": ") : null;
                })
                .filter(Boolean)
            : [],
        operationalSignalsUsed: unified.operationalSignalsUsed,
        operationalSignalsSummary:
          unified.operationalSignals?.shortSummary || null,
        operationalSignalsFlags: unified.operationalSignals?.summaryFlags || [],
        operationalServiceLoad: unified.operationalSignals?.serviceLoad || null,
        operationalAreaPressure: unified.operationalSignals?.areaPressure || [],
        operationalAnswerGroundingUsed: operationalAnswerGrounding.shouldUse,
        operationalGroundingPriority: operationalAnswerGrounding.priorityLevel,
        operationalGroundingLabel: operationalAnswerGrounding.priorityLabel,
        operationalGroundingFocus: operationalAnswerGrounding.primaryFocus,
        operationalGroundingReason:
          operationalAnswerGrounding.reasonLine || null,
        operationalGroundingRisk:
          operationalAnswerGrounding.riskLine || null,
        operationalGroundingNextAction:
          operationalAnswerGrounding.nextActionLine || null,
        operationalGroundingAfterThis:
          operationalAnswerGrounding.afterThisLine || null,
        operationalGroundingModuleContext:
          operationalAnswerGrounding.moduleContextLine || null,
        operationalGroundingSummary:
          operationalAnswerGrounding.groundedSummary || null,
        operationalGroundingVoiceProfile:
          operationalAnswerGrounding.voiceProfileId,
        operationalGroundingVoiceCadence:
          operationalAnswerGrounding.voiceCadence,
        operationalGroundingVoiceLead:
          operationalAnswerGrounding.voiceLeadLine || null,
        operationalGroundingVoiceActionFrame:
          operationalAnswerGrounding.voiceActionFrameLine || null,
        understandingState: understandingState.kind,
        understandingTopic: understandingState.topic,
        recoveryPolicy,
        responseStrategy: responseStrategy.kind,
        operationalGroundingVoiceMemoryHit:
          operationalAnswerGrounding.voiceMemoryHit,
        operationalGroundingLeadRotationApplied:
          operationalAnswerGrounding.leadRotationApplied,
        operationalGroundingLeadRotationReason:
          operationalAnswerGrounding.leadRotationReason || null,
        noraTemporalHorizonFocus:
          temporalOperationalIntelligence.horizonFocus,
        noraTemporalImmediateLine:
          temporalOperationalIntelligence.immediateLine,
        noraTemporalPresentLine:
          temporalOperationalIntelligence.presentLine,
        noraTemporalFutureLine:
          temporalOperationalIntelligence.futureLine,
        noraTemporalPersistentPriorityKind:
          temporalOperationalIntelligence.persistentPriorityKind,
        noraTemporalPersistentPriorityLine:
          temporalOperationalIntelligence.persistentPriorityLine,
        noraTemporalPersistentPriorityNextLine:
          temporalOperationalIntelligence.persistentPriorityNextLine,
        noraTemporalPersistentPrioritySavedByNora:
          temporalOperationalIntelligence.persistentPrioritySavedByNora,
        noraPersistentOperationalDecisionUsed:
          persistentOperationalDecision.shouldUse,
        noraPersistentOperationalDecisionMode:
          persistentOperationalDecision.mode,
        noraPersistentOperationalDecisionLine:
          persistentOperationalDecision.decisionLine,
        noraPersistentOperationalOwnerLine:
          persistentOperationalDecision.ownerLine,
        noraPersistentOperationalCheckpointLine:
          persistentOperationalDecision.checkpointLine,
        noraMemoryIdentityKind: noraMemoryIdentity.kind,
        noraMemoryIdentityClass: noraMemoryIdentity.persistenceClass,
        noraMemoryIdentityReason: noraMemoryIdentity.reason,
        noraMemoryIdentitySummary: noraMemoryIdentity.summary,
        noraMemoryIdentityRehearsalUsed: noraMemoryIdentityRehearsal.shouldUse,
        noraMemoryIdentityRehearsalVerdict:
          noraMemoryIdentityRehearsal.verdict,
        noraMemoryIdentityRehearsalWarnings:
          noraMemoryIdentityRehearsal.warnings,
        noraMemoryIdentityRehearsalSummary:
          noraMemoryIdentityRehearsal.summary,
        noraMemoryGovernanceMode: noraMemoryGovernance.mode,
        noraMemoryGovernanceAllowPersistentWrite:
          noraMemoryGovernance.allowPersistentWrite,
        noraMemoryGovernanceReason: noraMemoryGovernance.reason,
        noraMemoryGovernanceSummary: noraMemoryGovernance.summary,
        noraMemoryGovernanceRehearsalUsed:
          noraMemoryGovernanceRehearsal.shouldUse,
        noraMemoryGovernanceRehearsalVerdict:
          noraMemoryGovernanceRehearsal.verdict,
        noraMemoryGovernanceRehearsalWarnings:
          noraMemoryGovernanceRehearsal.warnings,
        noraMemoryGovernanceRehearsalSummary:
          noraMemoryGovernanceRehearsal.summary,
        noraMemoryRecallPolicyMode: noraMemoryRecallPolicy.mode,
        noraMemoryRecallPolicyReason: noraMemoryRecallPolicy.reason,
        noraMemoryRecallPolicyCanUseSaved:
          noraMemoryRecallPolicy.canUseSavedMemory,
        noraMemoryRecallPolicyCanUseSession:
          noraMemoryRecallPolicy.canUseSessionMemory,
        noraMemoryRecallPolicyAvoidClaim:
          noraMemoryRecallPolicy.mustAvoidRecallClaim,
        noraMemoryRecallPolicySavedDecisionCount:
          noraMemoryRecallPolicy.savedDecisionCount,
        noraMemoryRecallPolicyContinuityItemCount:
          noraMemoryRecallPolicy.continuityItemCount,
        noraMemoryRecallPolicySummary: noraMemoryRecallPolicy.summary,
        noraMemoryRecallPolicyRehearsalUsed:
          noraMemoryRecallPolicyRehearsal.shouldUse,
        noraMemoryRecallPolicyRehearsalVerdict:
          noraMemoryRecallPolicyRehearsal.verdict,
        noraMemoryRecallPolicyRehearsalWarnings:
          noraMemoryRecallPolicyRehearsal.warnings,
        noraMemoryRecallPolicyRehearsalSummary:
          noraMemoryRecallPolicyRehearsal.summary,
        noraMemoryDecayMode: noraMemoryDecayPolicy.mode,
        noraMemoryDecayReason: noraMemoryDecayPolicy.reason,
        noraMemoryDecayFreshnessDays: noraMemoryDecayPolicy.freshnessDays,
        noraMemoryDecayCanDriveAnswer: noraMemoryDecayPolicy.canDriveAnswer,
        noraMemoryDecayMustVerify:
          noraMemoryDecayPolicy.mustAskOrVerifyIfUsed,
        noraMemoryDecayAvoidFutureClaim:
          noraMemoryDecayPolicy.mustAvoidFutureClaim,
        noraMemoryDecaySummary: noraMemoryDecayPolicy.summary,
        noraMemoryDecayRehearsalUsed: noraMemoryDecayRehearsal.shouldUse,
        noraMemoryDecayRehearsalVerdict: noraMemoryDecayRehearsal.verdict,
        noraMemoryDecayRehearsalWarnings: noraMemoryDecayRehearsal.warnings,
        noraMemoryDecayRehearsalSummary: noraMemoryDecayRehearsal.summary,
        noraMemoryClaimContractMode: noraMemoryClaimContract.mode,
        noraMemoryClaimContractReason: noraMemoryClaimContract.reason,
        noraMemoryClaimContractCanSaySavedNow:
          noraMemoryClaimContract.canSaySavedNow,
        noraMemoryClaimContractCanSayRecallExisting:
          noraMemoryClaimContract.canSayRecallExisting,
        noraMemoryClaimContractCanSayKeepAlive:
          noraMemoryClaimContract.canSayKeepAlive,
        noraMemoryClaimContractAvoidLearningClaim:
          noraMemoryClaimContract.mustAvoidLearningClaim,
        noraMemoryClaimContractAvoidPermanentPromise:
          noraMemoryClaimContract.mustAvoidPermanentPromise,
        noraMemoryClaimContractSummary: noraMemoryClaimContract.summary,
        noraMemoryModelTier: noraMemoryModel.tier,
        noraMemoryModelReason: noraMemoryModel.reason,
        noraMemoryModelCanDriveAnswer: noraMemoryModel.canDriveAnswer,
        noraMemoryModelCanWritePersistentMemory:
          noraMemoryModel.canWritePersistentMemory,
        noraMemoryModelCanClaimMemory: noraMemoryModel.canClaimMemory,
        noraMemoryModelMustVerifyBeforeUse:
          noraMemoryModel.mustVerifyBeforeUse,
        noraMemoryModelSummary: noraMemoryModel.summary,
        noraTraceEvaluationCategory: noraTraceEvaluation.category,
        noraTraceEvaluationFreshness: noraTraceEvaluation.freshness,
        noraTraceEvaluationEligibility: noraTraceEvaluation.eligibility,
        noraTraceEvaluationRecallMode: noraTraceEvaluation.recallMode,
        noraTraceEvaluationCanUseInAnswer:
          noraTraceEvaluation.canUseInAnswer,
        noraTraceEvaluationCanBecomePersistent:
          noraTraceEvaluation.canBecomePersistent,
        noraTraceEvaluationMustVerifyBeforeUse:
          noraTraceEvaluation.mustVerifyBeforeUse,
        noraTraceEvaluationSummary: noraTraceEvaluation.summary,
        noraTraceEvaluationRehearsalVerdict:
          noraTraceEvaluationRehearsal.verdict,
        noraTraceEvaluationRehearsalWarnings:
          noraTraceEvaluationRehearsal.warnings,
        noraTraceEvaluationRehearsalSummary:
          noraTraceEvaluationRehearsal.summary,
        noraTurnIntentKind: noraTurnIntentResolver.kind,
        noraTurnIntentReason: noraTurnIntentResolver.reason,
        noraTurnIntentDomain: noraTurnIntentResolver.domain,
        noraTurnIntentBreaksContinuity:
          noraTurnIntentResolver.breaksContinuity,
        noraTurnIntentRequiresTool: noraTurnIntentResolver.requiresTool,
        noraTurnIntentRequiresConfirmation:
          noraTurnIntentResolver.requiresConfirmation,
        noraTurnIntentActionLabel: noraTurnIntentResolver.actionLabel,
        noraTurnIntentSummary: noraTurnIntentResolver.summary,
        noraTurnIntentRehearsalVerdict:
          noraTurnIntentResolverRehearsal.verdict,
        noraTurnIntentRehearsalWarnings:
          noraTurnIntentResolverRehearsal.warnings,
        noraTurnIntentRehearsalSummary:
          noraTurnIntentResolverRehearsal.summary,
        noraConversationStateVersion: noraConversationState.version,
        noraConversationStateShouldUse: noraConversationState.shouldUse,
        noraConversationStateLiveGoal: noraConversationState.liveGoal,
        noraConversationStateLiveDomain: noraConversationState.liveDomain,
        noraConversationStateLivePosture: noraConversationState.livePosture,
        noraConversationStateMissingData:
          noraConversationState.missingData,
        noraConversationStateBreakForCurrentIntent:
          noraConversationState.shouldBreakForCurrentIntent,
        noraConversationStateReason: noraConversationState.reason,
        noraConversationStateSummary: noraConversationState.summary,
        noraConversationStateRehearsalVerdict:
          noraConversationStateRehearsal.verdict,
        noraConversationStateRehearsalWarnings:
          noraConversationStateRehearsal.warnings,
        noraConversationStateRehearsalSummary:
          noraConversationStateRehearsal.summary,
        noraMemoryClaimContractRehearsalUsed:
          noraMemoryClaimContractRehearsal.shouldUse,
        noraMemoryClaimContractRehearsalVerdict:
          noraMemoryClaimContractRehearsal.verdict,
        noraMemoryClaimContractRehearsalWarnings:
          noraMemoryClaimContractRehearsal.warnings,
        noraMemoryClaimContractRehearsalSummary:
          noraMemoryClaimContractRehearsal.summary,
        noraHumanFollowThroughMode: noraHumanFollowThroughPolicy.mode,
        noraHumanFollowThroughReason: noraHumanFollowThroughPolicy.reason,
        noraHumanFollowThroughLeadLine: noraHumanFollowThroughPolicy.leadLine,
        noraHumanFollowThroughCanShape:
          noraHumanFollowThroughPolicy.canShapeFinalAnswer,
        noraHumanFollowThroughSummary: noraHumanFollowThroughPolicy.summary,
        noraHumanFollowThroughRehearsalUsed:
          noraHumanFollowThroughRehearsal.shouldUse,
        noraHumanFollowThroughRehearsalVerdict:
          noraHumanFollowThroughRehearsal.verdict,
        noraHumanFollowThroughRehearsalWarnings:
          noraHumanFollowThroughRehearsal.warnings,
        noraHumanFollowThroughRehearsalSummary:
          noraHumanFollowThroughRehearsal.summary,
        noraWhatsAppPresenceMode: noraWhatsAppPresencePolicy.mode,
        noraWhatsAppPresenceReason: noraWhatsAppPresencePolicy.reason,
        noraWhatsAppPresenceEmoji: noraWhatsAppPresencePolicy.emoji,
        noraWhatsAppPresenceCanDecorate:
          noraWhatsAppPresencePolicy.canDecorateFinalAnswer,
        noraWhatsAppPresenceSummary: noraWhatsAppPresencePolicy.summary,
        noraPersistentOperationalMemoryCandidate:
          persistentOperationalMemoryCandidate.shouldRemember,
        noraPersistentOperationalMemoryCandidateReason:
          persistentOperationalMemoryCandidate.reason,
        noraPersistentOperationalMemoryCandidateConfidence:
          persistentOperationalMemoryCandidate.confidence,
        noraPersistentOperationalMemoryCandidateKind:
          persistentOperationalMemoryCandidate.memoryKind,
        noraPersistentOperationalMemoryCandidateTitle:
          persistentOperationalMemoryCandidate.title,
        memoryDayRiskGroundingMode:
          operationalAnswerGrounding.memoryDayRiskGroundingMode,
        contextLayersUsed,
        operationalPriority: unified.operationalPriority,
        operationalPriorityReason: unified.operationalPriorityReason,
        operationalResponseLane: unified.responseLaneDecision.lane,
        operationalResponseLaneReason: unified.responseLaneDecision.reason,
        brainActiveFlowType: activeFlowAtStart?.type || null,
        brainHasReservationFlowContext: isReservationFlowType(
          activeFlowAtStart?.type,
        ),
        shouldPreferOperationalReplyFromBrain,
        ragAttempted: routingLogMeta.ragAttempted,
        ragUsed: routingLogMeta.ragUsed,
        ragSkippedReason: routingLogMeta.ragSkippedReason,
        docsAttempted: routingLogMeta.docsAttempted,
        docsUsed: routingLogMeta.docsUsed,
        routingReason: routingLogMeta.routingReason,
        contextSufficiencyScore: routingLogMeta.contextSufficiencyScore,
        selectedProvider: routingLogMeta.selectedProvider,
        selectedModel: routingLogMeta.selectedModel,
        knowledgeLane: routingLogMeta.knowledgeLane,
        totalLatencyMs: routingLogMeta.totalLatencyMs,
        laneLatencyMs: routingLogMeta.laneLatencyMs,
        chatProviderAttempts,
        aiUsageCost: aiUsageCostMeta,
        aiPromptTokens: aiUsageCostMeta.promptTokens,
        aiCompletionTokens: aiUsageCostMeta.completionTokens,
        aiTotalTokens: aiUsageCostMeta.totalTokens,
        aiEstimatedCostUsd: aiUsageCostMeta.totalCostUsd,
        aiCostSource: aiUsageCostMeta.costSource,
        localDeterministicMode: isReservationIntentNow,
        forcedGroundedOperationalAnswer:
          shouldForceGroundedOperationalAnswer,
      },
    );

    if (operationalAnswerGrounding.shouldUse) {
      writeLocalOperationalVoiceMemory({
        restaurantId,
        sessionId,
        uiContext,
        grounding: operationalAnswerGrounding,
      });
    }

    notificationManager.addAlert(
      "warning",
      "Nora non ha risposto con la parte ragionata",
      String(err?.message || err),
    );

    await safeLogInteraction(
      normalizedUserMessage,
      reply.answer,
      {
        source: "groq_brain",
        usedLLM: false,
        parsedIntent: parsed,
        groqError: String(err?.message || err),
        restaurantId,
        sessionId,
        ui_context: compactUiContextForMeta(uiContext),
        interlocutor: interlocutorMeta,
        interlocutor_memory_bias: interlocutorAdaptation.recentMemoryBias,
        docs_assist_used: unified.docsUsed,
        docs_assist_sources: unified.docsSources,
        nora_web_context_used: noraWebContext.used,
        nora_web_context_unavailable: noraWebContext.unavailable,
        nora_web_context_lane: noraWebContext.lane,
        nora_web_context_policy_lane: noraWebContext.policyLane,
        nora_web_context_reason: noraWebContext.reason,
        nora_web_context_query: noraWebContext.query,
        nora_web_context_risk_level: noraWebContext.riskLevel,
        nora_web_context_latency_ms: noraWebContext.latencyMs,
        nora_web_cache_status: noraWebContext.cacheStatus,
        nora_web_cache_scope: noraWebContext.cacheScope,
        nora_web_cache_key: noraWebContext.cacheKey,
        nora_web_cache_ttl_ms: noraWebContext.cacheTtlMs,
        nora_web_cache_reason: noraWebContext.cacheReason,
        nora_web_knowledge_candidate_status:
          noraWebContext.knowledgeCandidateStatus,
        nora_web_knowledge_candidate_key:
          noraWebContext.knowledgeCandidateKey,
        nora_web_knowledge_candidate_reason:
          noraWebContext.knowledgeCandidateReason,
        nora_web_sources: compactNoraWebSourcesForMeta(noraWebContext.sources),
        restaurant_standards_used: restaurantStandardsContext.hasStandards,
        restaurant_standards: restaurantStandardsMeta,
        director_context_used: unified.directorContextUsed,
        director_context_date: unified.directorContextDate,
        director_context: compactDirectorContextForMeta(unified.directorSnapshot),
        memory_context_used: unified.memoryContextUsed,
        memory_context_count: unified.memoryContextItems.length,
        memory_recall_rank_summary: unified.memoryRecallRankSummary,
        memory_day_context_used: unified.memoryDayContextUsed,
        memory_day_context_count: unified.memoryDayContextItems.length,
        memory_driven:
          unified.responseLaneDecision.lane === "memory_continuity_reply" &&
          unified.memoryContextUsed,
        memory_lead:
          unified.memoryContextUsed && Array.isArray(unified.memoryContextItems)
            ? unified.memoryContextItems
                .slice(0, 2)
                .map((item: MemoryContextItem) => {
                  const kind = String(item.kind || "").trim() || "memory";
                  const date =
                    typeof item.service_date === "string" &&
                    /^\d{4}-\d{2}-\d{2}$/.test(item.service_date)
                      ? item.service_date.slice(5)
                      : "";
                  const title = String(item.title || "").trim();
                  const summary = String(item.summary || "").trim();
                  const merged =
                    title && summary && title.toLowerCase() !== summary.toLowerCase()
                      ? `${title} - ${summary}`
                      : title || summary;
                  const compact = merged.replace(/\s+/g, " ").trim();
                  return compact ? [kind, date, compact].filter(Boolean).join(": ") : null;
                })
                .filter(Boolean)
            : [],
        operational_signals_used: unified.operationalSignalsUsed,
        operational_signals_summary:
          unified.operationalSignals?.shortSummary || null,
        operational_signals_flags:
          unified.operationalSignals?.summaryFlags || [],
        operational_service_load:
          unified.operationalSignals?.serviceLoad || null,
        operational_answer_grounding_used:
          operationalAnswerGrounding.shouldUse,
        operational_grounding_priority:
          operationalAnswerGrounding.priorityLevel,
        operational_grounding_label:
          operationalAnswerGrounding.priorityLabel,
        operational_grounding_focus:
          operationalAnswerGrounding.primaryFocus,
        operational_grounding_reason:
          operationalAnswerGrounding.reasonLine || null,
        operational_grounding_risk:
          operationalAnswerGrounding.riskLine || null,
        operational_grounding_next_action:
          operationalAnswerGrounding.nextActionLine || null,
        operational_grounding_after_this:
          operationalAnswerGrounding.afterThisLine || null,
        operational_grounding_module_context:
          operationalAnswerGrounding.moduleContextLine || null,
        operational_grounding_summary:
          operationalAnswerGrounding.groundedSummary || null,
        operational_grounding_voice_profile:
          operationalAnswerGrounding.voiceProfileId,
        operational_grounding_voice_cadence:
          operationalAnswerGrounding.voiceCadence,
        operational_grounding_voice_lead:
          operationalAnswerGrounding.voiceLeadLine || null,
        operational_grounding_voice_action_frame:
          operationalAnswerGrounding.voiceActionFrameLine || null,
        operational_grounding_voice_memory_hit:
          operationalAnswerGrounding.voiceMemoryHit,
        operational_grounding_lead_rotation_applied:
          operationalAnswerGrounding.leadRotationApplied,
        operational_grounding_lead_rotation_reason:
          operationalAnswerGrounding.leadRotationReason || null,
        nora_temporal_horizon_focus:
          temporalOperationalIntelligence.horizonFocus,
        nora_temporal_immediate_line:
          temporalOperationalIntelligence.immediateLine,
        nora_temporal_present_line:
          temporalOperationalIntelligence.presentLine,
        nora_temporal_future_line:
          temporalOperationalIntelligence.futureLine,
        nora_temporal_persistent_priority_kind:
          temporalOperationalIntelligence.persistentPriorityKind,
        nora_temporal_persistent_priority_line:
          temporalOperationalIntelligence.persistentPriorityLine,
        nora_temporal_persistent_priority_next_line:
          temporalOperationalIntelligence.persistentPriorityNextLine,
        nora_temporal_persistent_priority_saved_by_nora:
          temporalOperationalIntelligence.persistentPrioritySavedByNora,
        nora_persistent_operational_decision_used:
          persistentOperationalDecision.shouldUse,
        nora_persistent_operational_decision_mode:
          persistentOperationalDecision.mode,
        nora_persistent_operational_decision_line:
          persistentOperationalDecision.decisionLine,
        nora_persistent_operational_owner_line:
          persistentOperationalDecision.ownerLine,
        nora_persistent_operational_checkpoint_line:
          persistentOperationalDecision.checkpointLine,
        nora_memory_identity_kind: noraMemoryIdentity.kind,
        nora_memory_identity_class: noraMemoryIdentity.persistenceClass,
        nora_memory_identity_reason: noraMemoryIdentity.reason,
        nora_memory_identity_summary: noraMemoryIdentity.summary,
        nora_memory_identity_rehearsal_used:
          noraMemoryIdentityRehearsal.shouldUse,
        nora_memory_identity_rehearsal_verdict:
          noraMemoryIdentityRehearsal.verdict,
        nora_memory_identity_rehearsal_warnings:
          noraMemoryIdentityRehearsal.warnings,
        nora_memory_identity_rehearsal_summary:
          noraMemoryIdentityRehearsal.summary,
        nora_memory_governance_mode: noraMemoryGovernance.mode,
        nora_memory_governance_allow_persistent_write:
          noraMemoryGovernance.allowPersistentWrite,
        nora_memory_governance_reason: noraMemoryGovernance.reason,
        nora_memory_governance_summary: noraMemoryGovernance.summary,
        nora_memory_governance_rehearsal_used:
          noraMemoryGovernanceRehearsal.shouldUse,
        nora_memory_governance_rehearsal_verdict:
          noraMemoryGovernanceRehearsal.verdict,
        nora_memory_governance_rehearsal_warnings:
          noraMemoryGovernanceRehearsal.warnings,
        nora_memory_governance_rehearsal_summary:
          noraMemoryGovernanceRehearsal.summary,
        nora_memory_recall_policy_mode: noraMemoryRecallPolicy.mode,
        nora_memory_recall_policy_reason: noraMemoryRecallPolicy.reason,
        nora_memory_recall_policy_can_use_saved:
          noraMemoryRecallPolicy.canUseSavedMemory,
        nora_memory_recall_policy_can_use_session:
          noraMemoryRecallPolicy.canUseSessionMemory,
        nora_memory_recall_policy_avoid_claim:
          noraMemoryRecallPolicy.mustAvoidRecallClaim,
        nora_memory_recall_policy_saved_decision_count:
          noraMemoryRecallPolicy.savedDecisionCount,
        nora_memory_recall_policy_continuity_item_count:
          noraMemoryRecallPolicy.continuityItemCount,
        nora_memory_recall_policy_summary: noraMemoryRecallPolicy.summary,
        nora_memory_recall_policy_rehearsal_used:
          noraMemoryRecallPolicyRehearsal.shouldUse,
        nora_memory_recall_policy_rehearsal_verdict:
          noraMemoryRecallPolicyRehearsal.verdict,
        nora_memory_recall_policy_rehearsal_warnings:
          noraMemoryRecallPolicyRehearsal.warnings,
        nora_memory_recall_policy_rehearsal_summary:
          noraMemoryRecallPolicyRehearsal.summary,
        nora_memory_decay_mode: noraMemoryDecayPolicy.mode,
        nora_memory_decay_reason: noraMemoryDecayPolicy.reason,
        nora_memory_decay_freshness_days:
          noraMemoryDecayPolicy.freshnessDays,
        nora_memory_decay_can_drive_answer:
          noraMemoryDecayPolicy.canDriveAnswer,
        nora_memory_decay_must_verify:
          noraMemoryDecayPolicy.mustAskOrVerifyIfUsed,
        nora_memory_decay_avoid_future_claim:
          noraMemoryDecayPolicy.mustAvoidFutureClaim,
        nora_memory_decay_summary: noraMemoryDecayPolicy.summary,
        nora_memory_decay_rehearsal_used:
          noraMemoryDecayRehearsal.shouldUse,
        nora_memory_decay_rehearsal_verdict:
          noraMemoryDecayRehearsal.verdict,
        nora_memory_decay_rehearsal_warnings:
          noraMemoryDecayRehearsal.warnings,
        nora_memory_decay_rehearsal_summary:
          noraMemoryDecayRehearsal.summary,
        nora_memory_claim_contract_mode: noraMemoryClaimContract.mode,
        nora_memory_claim_contract_reason: noraMemoryClaimContract.reason,
        nora_memory_claim_contract_can_say_saved_now:
          noraMemoryClaimContract.canSaySavedNow,
        nora_memory_claim_contract_can_say_recall_existing:
          noraMemoryClaimContract.canSayRecallExisting,
        nora_memory_claim_contract_can_say_keep_alive:
          noraMemoryClaimContract.canSayKeepAlive,
        nora_memory_claim_contract_avoid_learning_claim:
          noraMemoryClaimContract.mustAvoidLearningClaim,
        nora_memory_claim_contract_avoid_permanent_promise:
          noraMemoryClaimContract.mustAvoidPermanentPromise,
        nora_memory_claim_contract_summary: noraMemoryClaimContract.summary,
        nora_memory_claim_contract_rehearsal_used:
          noraMemoryClaimContractRehearsal.shouldUse,
        nora_memory_claim_contract_rehearsal_verdict:
          noraMemoryClaimContractRehearsal.verdict,
        nora_memory_claim_contract_rehearsal_warnings:
          noraMemoryClaimContractRehearsal.warnings,
        nora_memory_claim_contract_rehearsal_summary:
          noraMemoryClaimContractRehearsal.summary,
        nora_human_followthrough_mode: noraHumanFollowThroughPolicy.mode,
        nora_human_followthrough_reason: noraHumanFollowThroughPolicy.reason,
        nora_human_followthrough_lead_line:
          noraHumanFollowThroughPolicy.leadLine,
        nora_human_followthrough_can_shape:
          noraHumanFollowThroughPolicy.canShapeFinalAnswer,
        nora_human_followthrough_summary:
          noraHumanFollowThroughPolicy.summary,
        nora_human_followthrough_rehearsal_used:
          noraHumanFollowThroughRehearsal.shouldUse,
        nora_human_followthrough_rehearsal_verdict:
          noraHumanFollowThroughRehearsal.verdict,
        nora_human_followthrough_rehearsal_warnings:
          noraHumanFollowThroughRehearsal.warnings,
        nora_human_followthrough_rehearsal_summary:
          noraHumanFollowThroughRehearsal.summary,
        nora_whatsapp_presence_mode: noraWhatsAppPresencePolicy.mode,
        nora_whatsapp_presence_reason: noraWhatsAppPresencePolicy.reason,
        nora_whatsapp_presence_emoji: noraWhatsAppPresencePolicy.emoji,
        nora_whatsapp_presence_can_decorate:
          noraWhatsAppPresencePolicy.canDecorateFinalAnswer,
        nora_whatsapp_presence_summary: noraWhatsAppPresencePolicy.summary,
        nora_persistent_operational_memory_candidate:
          persistentOperationalMemoryCandidate.shouldRemember,
        nora_persistent_operational_memory_candidate_reason:
          persistentOperationalMemoryCandidate.reason,
        nora_persistent_operational_memory_candidate_confidence:
          persistentOperationalMemoryCandidate.confidence,
        nora_persistent_operational_memory_candidate_kind:
          persistentOperationalMemoryCandidate.memoryKind,
        nora_persistent_operational_memory_candidate_title:
          persistentOperationalMemoryCandidate.title,
        memory_day_risk_grounding_mode:
          operationalAnswerGrounding.memoryDayRiskGroundingMode,
        forced_grounded_operational_answer:
          shouldForceGroundedOperationalAnswer,
        context_layers_used: routingLogMeta.contextLayersUsed,
        knowledge_lane: routingLogMeta.knowledgeLane,
        rag_attempted: routingLogMeta.ragAttempted,
        rag_used: routingLogMeta.ragUsed,
        rag_skipped_reason: routingLogMeta.ragSkippedReason,
        docs_attempted: routingLogMeta.docsAttempted,
        docs_used: routingLogMeta.docsUsed,
        routing_reason: routingLogMeta.routingReason,
        context_sufficiency_score: routingLogMeta.contextSufficiencyScore,
        selected_provider: routingLogMeta.selectedProvider,
        selected_model: routingLogMeta.selectedModel,
        ai_usage_cost: aiUsageCostMeta,
        ai_prompt_tokens: aiUsageCostMeta.promptTokens,
        ai_completion_tokens: aiUsageCostMeta.completionTokens,
        ai_total_tokens: aiUsageCostMeta.totalTokens,
        ai_input_usd_per_million: aiUsageCostMeta.inputUsdPerMillion,
        ai_output_usd_per_million: aiUsageCostMeta.outputUsdPerMillion,
        ai_input_cost_usd: aiUsageCostMeta.inputCostUsd,
        ai_output_cost_usd: aiUsageCostMeta.outputCostUsd,
        ai_estimated_cost_usd: aiUsageCostMeta.totalCostUsd,
        ai_cost_source: aiUsageCostMeta.costSource,
        total_latency_ms: routingLogMeta.totalLatencyMs,
        lane_latency_ms: routingLogMeta.laneLatencyMs,
        latency_ms: routingLogMeta.totalLatencyMs,
      },
      {
        restaurant_id: rid,
        session_id: sid,
        latency_ms: routingLogMeta.totalLatencyMs,
        error: err,
      },
    );

    writeLocalInterlocutorMemory({
      restaurantId,
      sessionId,
      uiContext,
      activeFlowType: activeFlowAtStart?.type || null,
      adaptation: interlocutorAdaptation,
    });

    return {
      reply,
      parsedIntent: parsed,
      usedLLM: false,
      rawModelResponse: String(err?.message || err),
    };
  }

    let finalAnswer =
    modelJson.answer ||
    modelContent ||
    "Non ho ricevuto alcuna risposta dal modello.";
  let finalAction: AssistantAction = normalizeModelAction(modelJson.action);

  const operationalAnswerShapingState: {
    mode: "llm" | "hybrid" | "local_natural_grounded";
    shapedLocally: boolean;
  } = {
    mode: "llm",
    shapedLocally: false,
  };

  const routingLogMeta = buildAssistantRoutingLogMeta({
    directorContextUsed: unified.directorContextUsed,
    memoryContextUsed: unified.memoryContextUsed,
    docsUsed: unified.docsUsed,
    ragUsed: unified.ragUsed,
    ragAttempted: unified.ragAttempted,
    ragSkippedReason: unified.ragSkippedReason,
    docsAttempted: unified.docsAttempted,
    routingReason: unified.routingDecision.reason,
    contextSufficiencyScore: unified.contextSufficiencyScore,
    selectedProvider,
    selectedModel,
    totalLatencyMs: elapsedMs(t0),
    laneLatencyMs: contextPhaseLatencyMs,
  });

  const contextLayersUsed: TutorContextMeta["contextLayersUsed"] =
    routingLogMeta.contextLayersUsed;

  const meta: Record<string, any> = {
    parsedIntent: parsed,
    noraKnowledgeGateReachedModel:
      noraKnowledgeGateDecision.shouldReachModel,
    noraKnowledgeGateReason: noraKnowledgeGateDecision.reason,
    noraKnowledgeGateLane: noraKnowledgeGateDecision.matchedLane,
    chatProviderAttempts,
    aiUsageCost: aiUsageCostMeta,
    aiPromptTokens: aiUsageCostMeta.promptTokens,
    aiCompletionTokens: aiUsageCostMeta.completionTokens,
    aiTotalTokens: aiUsageCostMeta.totalTokens,
    aiEstimatedCostUsd: aiUsageCostMeta.totalCostUsd,
    aiCostSource: aiUsageCostMeta.costSource,
    noraKnowledgeAnswerStyleBlockUsed: !!noraKnowledgeAnswerStyleBlock,
    noraDomainWorkingMemoryActive: !!noraDomainWorkingMemory.active,
    noraDomainWorkingMemoryReason: noraDomainWorkingMemory.reason,
    noraDomainWorkingMemoryDomain:
      noraDomainWorkingMemory.active?.domain || null,
    noraDomainWorkingMemoryKind: noraDomainWorkingMemory.active?.kind || null,
    noraDomainWorkingMemoryPosture:
      noraDomainWorkingMemory.active?.posture || null,
    noraTurnIntentKind: noraTurnIntentResolver.kind,
    noraTurnIntentReason: noraTurnIntentResolver.reason,
    noraTurnIntentDomain: noraTurnIntentResolver.domain,
    noraTurnIntentBreaksContinuity:
      noraTurnIntentResolver.breaksContinuity,
    noraTurnIntentRequiresTool: noraTurnIntentResolver.requiresTool,
    noraTurnIntentRequiresConfirmation:
      noraTurnIntentResolver.requiresConfirmation,
    noraTurnIntentActionLabel: noraTurnIntentResolver.actionLabel,
    noraTurnIntentSummary: noraTurnIntentResolver.summary,
    noraTurnIntentRehearsalVerdict:
      noraTurnIntentResolverRehearsal.verdict,
    noraTurnIntentRehearsalWarnings:
      noraTurnIntentResolverRehearsal.warnings,
    noraTurnIntentRehearsalSummary:
      noraTurnIntentResolverRehearsal.summary,
    noraConversationStateVersion: noraConversationState.version,
    noraConversationStateShouldUse: noraConversationState.shouldUse,
    noraConversationStateLiveGoal: noraConversationState.liveGoal,
    noraConversationStateLiveDomain: noraConversationState.liveDomain,
    noraConversationStateLivePosture: noraConversationState.livePosture,
    noraConversationStateMissingData: noraConversationState.missingData,
    noraConversationStateBreakForCurrentIntent:
      noraConversationState.shouldBreakForCurrentIntent,
    noraConversationStateReason: noraConversationState.reason,
    noraConversationStateSummary: noraConversationState.summary,
    noraConversationStateRehearsalVerdict:
      noraConversationStateRehearsal.verdict,
    noraConversationStateRehearsalWarnings:
      noraConversationStateRehearsal.warnings,
    noraConversationStateRehearsalSummary:
      noraConversationStateRehearsal.summary,
    clientOperationalContinuityUsed: !!clientOperationalContinuityPromptBlock,
    clientOperationalContinuityPriority:
      effectiveClientRecentTurn?.currentPriority || null,
    clientOperationalContinuityIntent:
      effectiveClientRecentTurn?.currentIntent || null,
    clientOperationalLaneBiasApplied: !!clientOperationalLaneBias,
    clientOperationalLaneBiasReason:
      clientOperationalLaneBias?.reason || null,
    ragChunksUsed: unified.ragChunks.length,
    operationalPriority: unified.operationalPriority,
    operationalPriorityReason: unified.operationalPriorityReason,
    operationalResponseLane: effectiveOperationalResponseLane,
    operationalResponseLaneReason: effectiveOperationalResponseLaneReason,
    lightOperationalLaneBiasApplied:
      !!lightOperationalLaneBias?.meta.biasApplied,
    lightOperationalLaneBiasReason:
      lightOperationalLaneBias?.meta.biasReason || null,
    lightOperationalLaneBiasKind:
      lightOperationalLaneBias?.meta.biasKind || null,
    operationalSituationalQuestion,
    shouldPreferOperationalReplyFromBrain,
    lightOperationalFollowUpContinuity:
      !!lightOperationalFollowUpContext?.shouldForceContinuity,
    lightOperationalFollowUpFlowType:
      lightOperationalFollowUpContext?.activeFlowType || null,
    lightOperationalFollowUpReason:
      lightOperationalFollowUpContext?.reason || null,
    lightOperationalFollowUpSignals:
      lightOperationalFollowUpContext?.matchedSignals || [],
    operationalClarificationConsumed:
      !!consumedOperationalClarification?.consumed,
    operationalClarificationConsumedKind:
      consumedOperationalClarification?.consumedKind || null,
    operationalClarificationConsumeReason:
      consumedOperationalClarification?.reason || null,
    conversationContinuationUsed:
      conversationContinuationDecision.shouldContinue,
    conversationContinuationKind:
      conversationContinuationDecision.shouldContinue
        ? conversationContinuationDecision.kind
        : null,
    conversationContinuationConfidence:
      conversationContinuationDecision.confidence,
    conversationContinuationActiveTopic:
      conversationContinuationDecision.activeTopicLabel,
    conversationContinuationProtectedFromSetup:
      conversationContinuationDecision.protectedFromSetup,
    conversationContinuationProtectedFromNavigation:
      conversationContinuationDecision.protectedFromNavigation,
    conversationContinuationExplicitNewIntentBreak:
      conversationContinuationDecision.explicitNewIntentBreak,
    conversationContinuationReasons:
      conversationContinuationDecision.reasons,
    noraConversationContinuityProbeUsed:
      noraConversationContinuityProbe.shouldUse,
    noraConversationContinuityProbeVersion:
      noraConversationContinuityProbe.version,
    noraConversationContinuityProbeVerdict:
      noraConversationContinuityProbe.verdict,
    noraConversationContinuityProbeCheckedCases:
      noraConversationContinuityProbe.checkedCases,
    noraConversationContinuityProbePassedCases:
      noraConversationContinuityProbe.passedCases,
    noraConversationContinuityProbeWarningCases:
      noraConversationContinuityProbe.warningCases,
    noraConversationContinuityProbeAllKeepActiveTopic:
      noraConversationContinuityProbe.allKeepActiveTopicWhenExpected,
    noraConversationContinuityProbeAllAllowExplicitNavigation:
      noraConversationContinuityProbe.allAllowExplicitNavigation,
    noraConversationContinuityProbeAllProtectSetup:
      noraConversationContinuityProbe.allProtectSetupFromShortFollowups,
    noraConversationContinuityProbeAllKeepNoTopicOff:
      noraConversationContinuityProbe.allKeepNoTopicFollowupsOff,
    noraConversationContinuityProbeWarnings:
      noraConversationContinuityProbe.warnings,
    noraConversationContinuityProbeSummary:
      noraConversationContinuityProbe.summary,
    targetedOperationalClarificationDetected:
      !!targetedOperationalClarification.shouldClarify,
    targetedOperationalClarificationFlowType:
      targetedOperationalClarification.activeFlowType || null,
    targetedOperationalClarificationKind:
      targetedOperationalClarification.clarificationKind || null,
    targetedOperationalClarificationReason:
      targetedOperationalClarification.reason || null,
    targetedOperationalClarificationSignals:
      targetedOperationalClarification.matchedSignals || [],
    metaCapabilityIntent: metaCapabilityIntent || null,
    metaCapabilityGuardTriggered: !!metaCapabilityIntent,
    brainDecisionType: brainDecision.decisionType,
    brainLane: brainDecision.lane,
    brainPrimaryReason: brainDecision.primaryReason,
    brainReasonFlags: brainDecision.reasonFlags,
    brainShouldRespectActiveFlow: brainDecision.shouldRespectActiveFlow,
    brainActiveFlowType: activeFlowAtStart?.type || null,
    brainHasReservationFlowContext: isReservationFlowType(
      activeFlowAtStart?.type,
    ),
    brainShouldSuppressReservationDominance:
      brainDecision.shouldSuppressReservationDominance,
    brainShouldPreferOperationalReply:
      brainDecision.shouldPreferOperationalReply,
    restaurantId,
    sessionId,
    uiContext: compactUiContextForMeta(uiContext),
    interlocutor: interlocutorMeta,
    interlocutorMemoryBias: interlocutorAdaptation.recentMemoryBias,
    noraConversationMode: conversationalIntelligence.mode,
    noraConversationReason: conversationalIntelligence.reason,
    noraConversationPosture: conversationalIntelligence.responsePosture,
    noraConversationShouldTakePosition:
      conversationalIntelligence.shouldTakePosition,
    noraConversationShouldAskOneQuestion:
      conversationalIntelligence.shouldAskOneQuestion,
    noraConversationShouldUseRestaurantFrame:
      conversationalIntelligence.shouldUseRestaurantFrame,
    ...buildRightHemispherePromptPayloadMeta(rightHemispherePromptPayload),
    docsAssistUsed: unified.docsUsed,
    docsAssistSources: unified.docsSources,
    noraWebContextUsed: noraWebContext.used,
    noraWebContextUnavailable: noraWebContext.unavailable,
    noraWebContextLane: noraWebContext.lane,
    noraWebContextPolicyLane: noraWebContext.policyLane,
    noraWebContextReason: noraWebContext.reason,
    noraWebContextQuery: noraWebContext.query,
    noraWebContextRiskLevel: noraWebContext.riskLevel,
    noraWebContextLatencyMs: noraWebContext.latencyMs,
    noraWebCacheStatus: noraWebContext.cacheStatus,
    noraWebCacheScope: noraWebContext.cacheScope,
    noraWebCacheKey: noraWebContext.cacheKey,
    noraWebCacheTtlMs: noraWebContext.cacheTtlMs,
    noraWebCacheReason: noraWebContext.cacheReason,
    noraWebKnowledgeCandidateStatus:
      noraWebContext.knowledgeCandidateStatus,
    noraWebKnowledgeCandidateKey: noraWebContext.knowledgeCandidateKey,
    noraWebKnowledgeCandidateReason:
      noraWebContext.knowledgeCandidateReason,
    noraWebSources: compactNoraWebSourcesForMeta(noraWebContext.sources),
    restaurantStandardsUsed: restaurantStandardsContext.hasStandards,
    restaurantStandards: restaurantStandardsMeta,
    hospitalityCanonUsed: !!hospitalityCanonPromptBlock,
    hospitalityCanonSummary: hospitalityCanonPromptBlock?.summary || null,
    directorContextUsed: unified.directorContextUsed,
    directorContextDate: unified.directorContextDate,
    memoryContextUsed: unified.memoryContextUsed,
    memoryContextCount: unified.memoryContextItems.length,
    memoryRecallRankSummary: unified.memoryRecallRankSummary,
    memoryDriven:
      effectiveOperationalResponseLane === "memory_continuity_reply" &&
      unified.memoryContextUsed,
    memoryLead:
      unified.memoryContextUsed && Array.isArray(unified.memoryContextItems)
        ? unified.memoryContextItems
            .slice(0, 2)
            .map((item: MemoryContextItem) => {
              const kind = String(item.kind || "").trim() || "memory";
              const date =
                typeof item.service_date === "string" &&
                /^\d{4}-\d{2}-\d{2}$/.test(item.service_date)
                  ? item.service_date.slice(5)
                  : "";
              const title = String(item.title || "").trim();
              const summary = String(item.summary || "").trim();
              const merged =
                title && summary && title.toLowerCase() !== summary.toLowerCase()
                  ? `${title} - ${summary}`
                  : title || summary;
              const compact = merged.replace(/\s+/g, " ").trim();
              return compact ? [kind, date, compact].filter(Boolean).join(": ") : null;
            })
            .filter(Boolean)
        : [],
    operationalSignalsUsed: unified.operationalSignalsUsed,
    operationalSignalsSummary:
      unified.operationalSignals?.shortSummary || null,
    operationalSignalsFlags: unified.operationalSignals?.summaryFlags || [],
    operationalServiceLoad: unified.operationalSignals?.serviceLoad || null,
    operationalAreaPressure: unified.operationalSignals?.areaPressure || [],
    operationalAnswerGroundingUsed: operationalAnswerGrounding.shouldUse,
    operationalGroundingPriority: operationalAnswerGrounding.priorityLevel,
    operationalGroundingLabel: operationalAnswerGrounding.priorityLabel,
    operationalGroundingFocus: operationalAnswerGrounding.primaryFocus,
    operationalGroundingReason:
      operationalAnswerGrounding.reasonLine || null,
    operationalGroundingRisk:
      operationalAnswerGrounding.riskLine || null,
    operationalGroundingNextAction:
      operationalAnswerGrounding.nextActionLine || null,
    operationalGroundingAfterThis:
      operationalAnswerGrounding.afterThisLine || null,
    operationalGroundingModuleContext:
      operationalAnswerGrounding.moduleContextLine || null,
    operationalGroundingSummary:
      operationalAnswerGrounding.groundedSummary || null,
    operationalGroundingVoiceProfile:
      operationalAnswerGrounding.voiceProfileId,
    operationalGroundingVoiceCadence:
      operationalAnswerGrounding.voiceCadence,
    operationalGroundingVoiceLead:
      operationalAnswerGrounding.voiceLeadLine || null,
    operationalGroundingVoiceActionFrame:
      operationalAnswerGrounding.voiceActionFrameLine || null,
    operationalGroundingVoiceMemoryHit:
      operationalAnswerGrounding.voiceMemoryHit,
    operationalGroundingLeadRotationApplied:
      operationalAnswerGrounding.leadRotationApplied,
    operationalGroundingLeadRotationReason:
      operationalAnswerGrounding.leadRotationReason || null,
    forcedGroundedOperationalAnswer:
      shouldForceGroundedOperationalAnswer,
    should_prefer_operational_reply_from_brain:
      shouldPreferOperationalReplyFromBrain,
    operationalAnswerShapedLocally:
      operationalAnswerShapingState.shapedLocally,
    operationalAnswerShapingMode: operationalAnswerShapingState.mode,
    taskRuntimeActionKind: taskRuntimeActionHint?.kind || null,
    taskRuntimeActionReason: taskRuntimeActionHint?.reason || null,
    taskRuntimeActionTarget: taskRuntimeActionHint?.target || null,
    taskRuntimeActionTargetPage: taskRuntimeActionHint?.targetPage || null,
    taskRuntimeActionTargetDate: taskRuntimeActionHint?.targetDate || null,
    taskRuntimeActionTargetNoraFocus: taskRuntimeActionHint?.targetNoraFocus || null,
    taskRuntimeReviewDeptId: taskRuntimeActionHint?.reviewDeptId || null,
    taskRuntimeReviewWillApplyCount: taskRuntimeActionHint?.reviewWillApplyCount ?? null,
    taskRuntimeReviewConfirmCount: taskRuntimeActionHint?.reviewConfirmCount ?? null,
    taskRuntimeReviewUncoveredCount: taskRuntimeActionHint?.reviewUncoveredCount ?? null,
    taskRuntimePlannerReviewStage,
    contextLayersUsed,
    ragAttempted: routingLogMeta.ragAttempted,
    ragUsed: routingLogMeta.ragUsed,
    ragSkippedReason: routingLogMeta.ragSkippedReason,
    docsAttempted: routingLogMeta.docsAttempted,
    docsUsed: routingLogMeta.docsUsed,
    routingReason: routingLogMeta.routingReason,
    contextSufficiencyScore: routingLogMeta.contextSufficiencyScore,
    selectedProvider: routingLogMeta.selectedProvider,
    selectedModel: routingLogMeta.selectedModel,
    knowledgeLane: routingLogMeta.knowledgeLane,
    totalLatencyMs: routingLogMeta.totalLatencyMs,
    laneLatencyMs: routingLogMeta.laneLatencyMs,
  };

  const activeReservationFlow =
    activeFlowAtStart?.type === "create_reservation"
      ? activeFlowAtStart
      : null;

  const hasParsedReservationPatch = hasMeaningfulReservationPatchObject(
    parsed.reservationDraft,
  );

  const hasModelReservationPatch = hasMeaningfulReservationPatchObject(
    modelJson.reservationDraftPatch,
  );

  const hasReservationCorrectionLikeMessage =
    /^\s*(non\b|anzi\b|correggo\b|no aspetta\b)/i.test(normalizedUserMessage);

  const shouldForceReservationContinuation =
    !!activeReservationFlow &&
    brainDecision.shouldRespectActiveFlow &&
    !brainDecision.shouldSuppressReservationDominance &&
    (hasParsedReservationPatch ||
      hasModelReservationPatch ||
      hasReservationCorrectionLikeMessage);

  if (
    isReservationFlowCandidate(parsed, modelJson) ||
    shouldForceReservationContinuation
  ) {
    const existingFlow = getActiveFlow(restaurantId ?? null, sessionId ?? null);

    const flowBase =
      existingFlow?.type === "create_reservation"
        ? existingFlow
        : activeReservationFlow;

    const cleanedParsedDraft = cleanReservationMergePatch(
      (parsed.reservationDraft as Record<string, any>) || {},
    );

    const cleanedModelDraftPatch = cleanReservationMergePatch(
      (modelJson.reservationDraftPatch as Record<string, any>) || {},
    );

    const existingDraft = cleanReservationMergePatch(
      ((flowBase?.data as Record<string, any>) || {}) as Record<string, any>,
    );

    const draftBase: Record<string, any> = mergeReservationDraftSafe([
      existingDraft,
      cleanedParsedDraft as Record<string, any>,
      cleanedModelDraftPatch as Record<string, any>,
    ]);

    const tenantAreas = await fetchAreasFromDB(restaurantId);

    let reservationHardening = hardenReservationDraftPatch({
      draft: draftBase,
      areas: tenantAreas,
    });

    if (reservationHardening.canPatchFlow) {
      const currentFlow = getActiveFlow(restaurantId ?? null, sessionId ?? null);
      const flowToPersist =
        currentFlow?.type === "create_reservation" ? currentFlow : flowBase;

      const mergedDraft: ReservationDraft = {
        ...(mergeReservationDraftSafe([
          ((flowToPersist?.data as Record<string, any>) ||
            {}) as Record<string, any>,
          reservationHardening.normalizedPatch as Record<string, any>,
        ]) as ReservationDraft),
        source: "chat",
      };

      reservationHardening = hardenReservationDraftPatch({
        draft: mergedDraft as Record<string, any>,
        areas: tenantAreas,
      });

      if (flowToPersist?.type === "create_reservation") {
        setActiveFlow(
          {
            ...flowToPersist,
            type: "create_reservation",
            step: modelJson.flow?.step ?? flowToPersist.step ?? 1,
            data: mergedDraft,
          },
          restaurantId ?? null,
          sessionId ?? null,
        );
        meta.reservationDraftPatched = true;
      } else {
        setActiveFlow(
          {
            type: "create_reservation",
            step: modelJson.flow?.step ?? 1,
            data: mergedDraft,
          },
          restaurantId ?? null,
          sessionId ?? null,
        );
        meta.flowStarted = "create_reservation";
      }
    }

    meta.reservationDraftHardening = {
      fieldStates: reservationHardening.fieldStates,
      missingFields: reservationHardening.missingFields,
      ambiguousFields: reservationHardening.ambiguousFields,
      invalidFields: reservationHardening.invalidFields,
      readyForConfirmation: reservationHardening.readyForConfirmation,
      area: {
        raw: reservationHardening.area.raw,
        canonical: reservationHardening.area.canonical,
        areaId: reservationHardening.area.areaId,
        confidence: reservationHardening.area.confidence,
        state: reservationHardening.area.state,
        reason: reservationHardening.area.reason,
        availableAreas: reservationHardening.area.availableAreas,
        matchedCandidates: reservationHardening.area.matchedCandidates,
      },
    };

    meta.reservationDraftNormalized = {
      ...reservationHardening.normalizedPatch,
      source: "chat",
    };

    finalAnswer = buildReservationHardeningAnswer({
      result: reservationHardening,
    });

    finalAction = buildReservationContextAction(uiContext);

    if (!reservationHardening.readyForConfirmation) {
      meta.reservationNeedsClarification = true;
      meta.reservationSaved = false;
    } else {
      meta.reservationReadyForConfirmation = true;
      meta.reservationSaved = false;
    }
  } else if (operationalAnswerGrounding.shouldUse && !isReservationIntentNow) {
    const rightHemisphereRefinement = applyRightHemisphereRefinement({
      modelAnswer: lightOperationalLaneBias?.shouldBiasShaping
        ? [
            "PROSECUZIONE_OPERATIVA_ATTIVA:",
            finalAnswer,
          ].join("\n\n")
        : finalAnswer,
      operationalAnswerGrounding,
      uiContext,
      forceLocalGroundedAnswer: shouldForceGroundedOperationalAnswer,
      interlocutorAdaptation,
      allowDocsStyle: effectiveOperationalResponseLane === "docs_help_reply",
      postClarificationConsume:
        clarificationContinuationBias.shapingInput &&
        lightOperationalLaneBias?.meta.biasApplied
          ? clarificationContinuationBias.shapingInput
          : null,
      taskStateLead: taskStateContinuationBias?.shapingLead || null,
      clientOperationalSnapshot: effectiveClientOperationalSnapshot,
      taskRuntimeAction: taskRuntimeActionHint,
      isReservationIntentNow,
      userMessage: normalizedUserMessage,
    });

    finalAnswer = rightHemisphereRefinement.answer;
    if (rightHemisphereRefinement.shouldSetFinalActionNone) {
      finalAction = { type: "none" };
    }
    operationalAnswerShapingState.mode = rightHemisphereRefinement.shapingMode;
    operationalAnswerShapingState.shapedLocally =
      rightHemisphereRefinement.shapedLocally;

    if (rightHemisphereRefinement.operationalAnswerGroundedLocally) {
      meta.operationalAnswerGroundedLocally = true;
    }
  }

  if (!(operationalAnswerGrounding.shouldUse && !isReservationIntentNow)) {
    finalAnswer = applyRightHemisphereRefinement({
      modelAnswer: finalAnswer,
      operationalAnswerGrounding,
      uiContext,
      forceLocalGroundedAnswer: false,
      interlocutorAdaptation,
      allowDocsStyle: effectiveOperationalResponseLane === "docs_help_reply",
      postClarificationConsume: null,
      taskStateLead: taskStateContinuationBias?.shapingLead || null,
      clientOperationalSnapshot: effectiveClientOperationalSnapshot,
      taskRuntimeAction: taskRuntimeActionHint,
      isReservationIntentNow,
      userMessage: normalizedUserMessage,
    }).answer;
  }

  if (
    answerLooksOffTopicForEventQuote({
      answer: finalAnswer,
      guard: noraEventQuoteContinuityGuard,
    })
  ) {
    finalAnswer = noraEventQuoteContinuityGuard.answer;
    finalAction = noraEventQuoteContinuityGuard.action;
    meta.noraEventQuoteContinuityGuardRecovered = true;
    meta.noraEventQuoteContinuityGuardReason =
      noraEventQuoteContinuityGuard.reason;
    meta.noraEventQuoteContinuityGuardConfidence =
      noraEventQuoteContinuityGuard.confidence;
    meta.flowSuggested = {
      type: "generic_operational_support",
      step:
        typeof noraEventQuoteContinuityGuard.flowData.operatingContextStep ===
        "number"
          ? noraEventQuoteContinuityGuard.flowData.operatingContextStep
          : 2,
      data: noraEventQuoteContinuityGuard.flowData,
    };
  }

  if (unified.directorContextUsed) {
    meta.directorContext = compactDirectorContextForMeta(
      unified.directorSnapshot,
    );
  }

  if (unified.memoryContextUsed) {
    meta.memoryRecallRankSummary = unified.memoryRecallRankSummary;
    meta.memoryContextKinds = Array.from(
      new Set(
        unified.memoryContextItems
          .map((x: MemoryContextItem) => String(x.kind || "").trim())
          .filter(Boolean),
      ),
    );
    meta.memoryContextLead = unified.memoryContextItems
      .slice(0, 2)
      .map((x: MemoryContextItem) => {
        const kind = String(x.kind || "").trim();
        const date =
          typeof x.service_date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(x.service_date)
            ? x.service_date.slice(5)
            : "";
        const title = String(x.title || "").trim();
        const summary = String(x.summary || "").trim();
        const merged =
          title && summary && title.toLowerCase() !== summary.toLowerCase()
            ? `${title} - ${summary}`
            : title || summary;
        const compact = merged.replace(/\s+/g, " ").trim();
        if (!compact) return null;
        return [kind || "memory", date, compact].filter(Boolean).join(": ");
      })
      .filter(Boolean);
  }
  meta.noraMemoryAnswerInfluenceUsed =
    noraMemoryAnswerInfluence.shouldUse;
  meta.noraMemoryAnswerInfluenceMode = noraMemoryAnswerInfluence.mode;
  meta.noraMemoryAnswerInfluenceReason = noraMemoryAnswerInfluence.reason;
  meta.noraMemoryAnswerInfluenceStyleCount =
    noraMemoryAnswerInfluence.styleCount;
  meta.noraMemoryAnswerInfluenceLocalPreferenceCount =
    noraMemoryAnswerInfluence.localPreferenceCount;
  meta.noraMemoryAnswerInfluenceRecentCorrectionCount =
    noraMemoryAnswerInfluence.recentCorrectionCount;
  meta.noraMemoryAnswerInfluenceLabels =
    noraMemoryAnswerInfluence.influenceLabels;
  meta.noraMemoryAnswerInfluenceSummary = noraMemoryAnswerInfluence.summary;
  meta.noraMemoryResponseContractUsed =
    noraMemoryResponseContract.shouldUse;
  meta.noraMemoryResponseContractMode = noraMemoryResponseContract.mode;
  meta.noraMemoryResponseContractReason = noraMemoryResponseContract.reason;
  meta.noraMemoryResponseContractDomain = noraMemoryResponseContract.domain;
  meta.noraMemoryResponseContractForbiddenPhrases =
    noraMemoryResponseContract.forbiddenPhrases;
  meta.noraMemoryResponseContractRuleCount =
    noraMemoryResponseContract.memoryLines.length;
  meta.noraMemoryResponseContractSummary =
    noraMemoryResponseContract.summary;
  meta.noraMemoryUsePolicyUsed = noraMemoryUsePolicy.shouldUse;
  meta.noraMemoryUsePolicyMode = noraMemoryUsePolicy.mode;
  meta.noraMemoryUsePolicyReason = noraMemoryUsePolicy.reason;
  meta.noraMemoryUsePolicyApprovedCount = noraMemoryUsePolicy.approvedCount;
  meta.noraMemoryUsePolicyStaleCount = noraMemoryUsePolicy.staleCount;
  meta.noraMemoryUsePolicyConflictCount = noraMemoryUsePolicy.conflictCount;
  meta.noraMemoryUsePolicyUnapprovedCount =
    noraMemoryUsePolicy.unapprovedCount;
  meta.noraMemoryUsePolicySummary = noraMemoryUsePolicy.summary;
  meta.noraMemoryQualityGateUsed = noraMemoryQualityGate.shouldUse;
  meta.noraMemoryQualityGateMode = noraMemoryQualityGate.mode;
  meta.noraMemoryQualityGateReason = noraMemoryQualityGate.reason;
  meta.noraMemoryQualityGateRequiredMoves =
    noraMemoryQualityGate.requiredMoves;
  meta.noraMemoryQualityGateForbiddenMoves =
    noraMemoryQualityGate.forbiddenMoves;
  meta.noraMemoryQualityGateSummary = noraMemoryQualityGate.summary;
  if (unified.memoryDayContextUsed) {
    meta.memoryDayContextKinds = Array.from(
      new Set(
        unified.memoryDayContextItems
          .map((x: MemoryContextItem) => String(x.kind || "").trim())
          .filter(Boolean),
      ),
    );
    meta.memoryDayContextLead = unified.memoryDayContextItems
      .slice(0, 2)
      .map((x: MemoryContextItem) => {
        const kind = String(x.kind || "").trim();
        const date =
          typeof x.service_date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(x.service_date)
            ? x.service_date.slice(5)
            : "";
        const title = String(x.title || "").trim();
        const summary = String(x.summary || "").trim();
        const merged =
          title && summary && title.toLowerCase() !== summary.toLowerCase()
            ? `${title} - ${summary}`
            : title || summary;
        const compact = merged.replace(/\s+/g, " ").trim();
        if (!compact) return null;
        return [kind || "memory", date, compact].filter(Boolean).join(": ");
      })
      .filter(Boolean);
  }
  if (operationalAnswerGrounding.memoryDayRiskUsed) {
    meta.memoryDayRiskUsed = true;
    meta.memoryDayRiskSource = operationalAnswerGrounding.memoryDayRiskSource;
    meta.memoryDayRiskGroundingMode =
      operationalAnswerGrounding.memoryDayRiskGroundingMode;
  }

  meta.noraTemporalHorizonFocus =
    temporalOperationalIntelligence.horizonFocus;
  meta.noraTemporalImmediateLine =
    temporalOperationalIntelligence.immediateLine;
  meta.noraTemporalPresentLine =
    temporalOperationalIntelligence.presentLine;
  meta.noraTemporalFutureLine =
    temporalOperationalIntelligence.futureLine;
  meta.noraTemporalPersistentPriorityKind =
    temporalOperationalIntelligence.persistentPriorityKind;
  meta.noraTemporalPersistentPriorityLine =
    temporalOperationalIntelligence.persistentPriorityLine;
  meta.noraTemporalPersistentPriorityNextLine =
    temporalOperationalIntelligence.persistentPriorityNextLine;
  meta.noraTemporalPersistentPrioritySavedByNora =
    temporalOperationalIntelligence.persistentPrioritySavedByNora;
  meta.noraPersistentOperationalDecisionUsed =
    persistentOperationalDecision.shouldUse;
  meta.noraPersistentOperationalDecisionMode =
    persistentOperationalDecision.mode;
  meta.noraPersistentOperationalDecisionLine =
    persistentOperationalDecision.decisionLine;
  meta.noraPersistentOperationalOwnerLine =
    persistentOperationalDecision.ownerLine;
  meta.noraPersistentOperationalCheckpointLine =
    persistentOperationalDecision.checkpointLine;
  meta.noraMemoryIdentityKind = noraMemoryIdentity.kind;
  meta.noraMemoryIdentityClass = noraMemoryIdentity.persistenceClass;
  meta.noraMemoryIdentityReason = noraMemoryIdentity.reason;
  meta.noraMemoryIdentitySummary = noraMemoryIdentity.summary;
  meta.noraMemoryIdentityRehearsalUsed = noraMemoryIdentityRehearsal.shouldUse;
  meta.noraMemoryIdentityRehearsalVerdict =
    noraMemoryIdentityRehearsal.verdict;
  meta.noraMemoryIdentityRehearsalWarnings =
    noraMemoryIdentityRehearsal.warnings;
  meta.noraMemoryIdentityRehearsalSummary =
    noraMemoryIdentityRehearsal.summary;
  meta.noraMemoryGovernanceMode = noraMemoryGovernance.mode;
  meta.noraMemoryGovernanceAllowPersistentWrite =
    noraMemoryGovernance.allowPersistentWrite;
  meta.noraMemoryGovernanceReason = noraMemoryGovernance.reason;
  meta.noraMemoryGovernanceSummary = noraMemoryGovernance.summary;
  meta.noraMemoryGovernanceRehearsalUsed =
    noraMemoryGovernanceRehearsal.shouldUse;
  meta.noraMemoryGovernanceRehearsalVerdict =
    noraMemoryGovernanceRehearsal.verdict;
  meta.noraMemoryGovernanceRehearsalWarnings =
    noraMemoryGovernanceRehearsal.warnings;
  meta.noraMemoryGovernanceRehearsalSummary =
    noraMemoryGovernanceRehearsal.summary;
  meta.noraMemoryRecallPolicyMode = noraMemoryRecallPolicy.mode;
  meta.noraMemoryRecallPolicyReason = noraMemoryRecallPolicy.reason;
  meta.noraMemoryRecallPolicyCanUseSaved =
    noraMemoryRecallPolicy.canUseSavedMemory;
  meta.noraMemoryRecallPolicyCanUseSession =
    noraMemoryRecallPolicy.canUseSessionMemory;
  meta.noraMemoryRecallPolicyAvoidClaim =
    noraMemoryRecallPolicy.mustAvoidRecallClaim;
  meta.noraMemoryRecallPolicySavedDecisionCount =
    noraMemoryRecallPolicy.savedDecisionCount;
  meta.noraMemoryRecallPolicyContinuityItemCount =
    noraMemoryRecallPolicy.continuityItemCount;
  meta.noraMemoryRecallPolicySummary = noraMemoryRecallPolicy.summary;
  meta.noraMemoryRecallPolicyRehearsalUsed =
    noraMemoryRecallPolicyRehearsal.shouldUse;
  meta.noraMemoryRecallPolicyRehearsalVerdict =
    noraMemoryRecallPolicyRehearsal.verdict;
  meta.noraMemoryRecallPolicyRehearsalWarnings =
    noraMemoryRecallPolicyRehearsal.warnings;
  meta.noraMemoryRecallPolicyRehearsalSummary =
    noraMemoryRecallPolicyRehearsal.summary;
  meta.noraMemoryDecayMode = noraMemoryDecayPolicy.mode;
  meta.noraMemoryDecayReason = noraMemoryDecayPolicy.reason;
  meta.noraMemoryDecayFreshnessDays = noraMemoryDecayPolicy.freshnessDays;
  meta.noraMemoryDecayCanDriveAnswer = noraMemoryDecayPolicy.canDriveAnswer;
  meta.noraMemoryDecayMustVerify =
    noraMemoryDecayPolicy.mustAskOrVerifyIfUsed;
  meta.noraMemoryDecayAvoidFutureClaim =
    noraMemoryDecayPolicy.mustAvoidFutureClaim;
  meta.noraMemoryDecaySummary = noraMemoryDecayPolicy.summary;
  meta.noraMemoryDecayRehearsalUsed = noraMemoryDecayRehearsal.shouldUse;
  meta.noraMemoryDecayRehearsalVerdict = noraMemoryDecayRehearsal.verdict;
  meta.noraMemoryDecayRehearsalWarnings = noraMemoryDecayRehearsal.warnings;
  meta.noraMemoryDecayRehearsalSummary = noraMemoryDecayRehearsal.summary;
  meta.noraMemoryClaimContractMode = noraMemoryClaimContract.mode;
  meta.noraMemoryClaimContractReason = noraMemoryClaimContract.reason;
  meta.noraMemoryClaimContractCanSaySavedNow =
    noraMemoryClaimContract.canSaySavedNow;
  meta.noraMemoryClaimContractCanSayRecallExisting =
    noraMemoryClaimContract.canSayRecallExisting;
  meta.noraMemoryClaimContractCanSayKeepAlive =
    noraMemoryClaimContract.canSayKeepAlive;
  meta.noraMemoryClaimContractAvoidLearningClaim =
    noraMemoryClaimContract.mustAvoidLearningClaim;
  meta.noraMemoryClaimContractAvoidPermanentPromise =
    noraMemoryClaimContract.mustAvoidPermanentPromise;
  meta.noraMemoryClaimContractSummary = noraMemoryClaimContract.summary;
  meta.noraMemoryModelTier = noraMemoryModel.tier;
  meta.noraMemoryModelReason = noraMemoryModel.reason;
  meta.noraMemoryModelCanDriveAnswer = noraMemoryModel.canDriveAnswer;
  meta.noraMemoryModelCanWritePersistentMemory =
    noraMemoryModel.canWritePersistentMemory;
  meta.noraMemoryModelCanClaimMemory = noraMemoryModel.canClaimMemory;
  meta.noraMemoryModelMustVerifyBeforeUse =
    noraMemoryModel.mustVerifyBeforeUse;
  meta.noraMemoryModelSummary = noraMemoryModel.summary;
  meta.noraTraceEvaluationCategory = noraTraceEvaluation.category;
  meta.noraTraceEvaluationFreshness = noraTraceEvaluation.freshness;
  meta.noraTraceEvaluationEligibility = noraTraceEvaluation.eligibility;
  meta.noraTraceEvaluationRecallMode = noraTraceEvaluation.recallMode;
  meta.noraTraceEvaluationCanUseInAnswer =
    noraTraceEvaluation.canUseInAnswer;
  meta.noraTraceEvaluationCanBecomePersistent =
    noraTraceEvaluation.canBecomePersistent;
  meta.noraTraceEvaluationMustVerifyBeforeUse =
    noraTraceEvaluation.mustVerifyBeforeUse;
  meta.noraTraceEvaluationSummary = noraTraceEvaluation.summary;
  meta.noraTraceEvaluationRehearsalVerdict =
    noraTraceEvaluationRehearsal.verdict;
  meta.noraTraceEvaluationRehearsalWarnings =
    noraTraceEvaluationRehearsal.warnings;
  meta.noraTraceEvaluationRehearsalSummary =
    noraTraceEvaluationRehearsal.summary;
  meta.noraTurnIntentKind = noraTurnIntentResolver.kind;
  meta.noraTurnIntentReason = noraTurnIntentResolver.reason;
  meta.noraTurnIntentDomain = noraTurnIntentResolver.domain;
  meta.noraTurnIntentBreaksContinuity =
    noraTurnIntentResolver.breaksContinuity;
  meta.noraTurnIntentRequiresTool = noraTurnIntentResolver.requiresTool;
  meta.noraTurnIntentRequiresConfirmation =
    noraTurnIntentResolver.requiresConfirmation;
  meta.noraTurnIntentActionLabel = noraTurnIntentResolver.actionLabel;
  meta.noraTurnIntentSummary = noraTurnIntentResolver.summary;
  meta.noraTurnIntentRehearsalVerdict =
    noraTurnIntentResolverRehearsal.verdict;
  meta.noraTurnIntentRehearsalWarnings =
    noraTurnIntentResolverRehearsal.warnings;
  meta.noraTurnIntentRehearsalSummary =
    noraTurnIntentResolverRehearsal.summary;
  meta.noraConversationStateVersion = noraConversationState.version;
  meta.noraConversationStateShouldUse = noraConversationState.shouldUse;
  meta.noraConversationStateLiveGoal = noraConversationState.liveGoal;
  meta.noraConversationStateLiveDomain = noraConversationState.liveDomain;
  meta.noraConversationStateLivePosture = noraConversationState.livePosture;
  meta.noraConversationStateMissingData =
    noraConversationState.missingData;
  meta.noraConversationStateBreakForCurrentIntent =
    noraConversationState.shouldBreakForCurrentIntent;
  meta.noraConversationStateReason = noraConversationState.reason;
  meta.noraConversationStateSummary = noraConversationState.summary;
  meta.noraConversationStateRehearsalVerdict =
    noraConversationStateRehearsal.verdict;
  meta.noraConversationStateRehearsalWarnings =
    noraConversationStateRehearsal.warnings;
  meta.noraConversationStateRehearsalSummary =
    noraConversationStateRehearsal.summary;
  meta.noraMemoryClaimContractRehearsalUsed =
    noraMemoryClaimContractRehearsal.shouldUse;
  meta.noraMemoryClaimContractRehearsalVerdict =
    noraMemoryClaimContractRehearsal.verdict;
  meta.noraMemoryClaimContractRehearsalWarnings =
    noraMemoryClaimContractRehearsal.warnings;
  meta.noraMemoryClaimContractRehearsalSummary =
    noraMemoryClaimContractRehearsal.summary;
  meta.noraHumanFollowThroughMode = noraHumanFollowThroughPolicy.mode;
  meta.noraHumanFollowThroughReason = noraHumanFollowThroughPolicy.reason;
  meta.noraHumanFollowThroughLeadLine = noraHumanFollowThroughPolicy.leadLine;
  meta.noraHumanFollowThroughCanShape =
    noraHumanFollowThroughPolicy.canShapeFinalAnswer;
  meta.noraHumanFollowThroughSummary = noraHumanFollowThroughPolicy.summary;
  meta.noraHumanFollowThroughRehearsalUsed =
    noraHumanFollowThroughRehearsal.shouldUse;
  meta.noraHumanFollowThroughRehearsalVerdict =
    noraHumanFollowThroughRehearsal.verdict;
  meta.noraHumanFollowThroughRehearsalWarnings =
    noraHumanFollowThroughRehearsal.warnings;
  meta.noraHumanFollowThroughRehearsalSummary =
    noraHumanFollowThroughRehearsal.summary;
  meta.noraWhatsAppPresenceMode = noraWhatsAppPresencePolicy.mode;
  meta.noraWhatsAppPresenceReason = noraWhatsAppPresencePolicy.reason;
  meta.noraWhatsAppPresenceEmoji = noraWhatsAppPresencePolicy.emoji;
  meta.noraWhatsAppPresenceCanDecorate =
    noraWhatsAppPresencePolicy.canDecorateFinalAnswer;
  meta.noraWhatsAppPresenceSummary = noraWhatsAppPresencePolicy.summary;
  meta.noraPersistentOperationalMemoryCandidate =
    persistentOperationalMemoryCandidate.shouldRemember;
  meta.noraPersistentOperationalMemoryCandidateReason =
    persistentOperationalMemoryCandidate.reason;
  meta.noraPersistentOperationalMemoryCandidateConfidence =
    persistentOperationalMemoryCandidate.confidence;
  meta.noraPersistentOperationalMemoryCandidateKind =
    persistentOperationalMemoryCandidate.memoryKind;
  meta.noraPersistentOperationalMemoryCandidateTitle =
    persistentOperationalMemoryCandidate.title;
  meta.noraPersistentOperationalMemoryCandidateSummary =
    persistentOperationalMemoryCandidate.summary;
  meta.noraCorrectionCaptureUsed = noraCorrectionCapture.shouldUse;
  meta.noraCorrectionCaptureClassification =
    noraCorrectionCapture.classification;
  meta.noraCorrectionCaptureDecision = noraCorrectionCapture.decision;
  meta.noraCorrectionCaptureMemoryKind = noraCorrectionCapture.memoryKind;
  meta.noraCorrectionCaptureReason = noraCorrectionCapture.reason;
  meta.noraCorrectionCaptureBlockedRegulated =
    noraCorrectionCapture.blockedRegulated;
  meta.noraFeedbackLoopUsed = noraFeedbackLoop.shouldUse;
  meta.noraFeedbackLoopErrorType = noraFeedbackLoop.errorType;
  meta.noraFeedbackLoopReason = noraFeedbackLoop.reason;
  meta.noraFeedbackLoopApologyLine = noraFeedbackLoop.apologyLine;
  meta.noraFeedbackLoopRealignLine = noraFeedbackLoop.realignLine;
  meta.noraFeedbackLoopSummary = noraFeedbackLoop.summary;

  const noraProviderStyleLearningCandidate =
    buildNoraProviderStyleLearningCandidate({
      provider: selectedProvider,
      model: selectedModel,
      userMessage: normalizedUserMessage,
      modelAnswer: modelContent,
      finalAnswer,
    });

  meta.noraProviderStyleLearningUsed =
    noraProviderStyleLearningCandidate.shouldUse;
  meta.noraProviderStyleLearningPersistCandidate =
    noraProviderStyleLearningCandidate.shouldPersist;
  meta.noraProviderStyleLearningReason =
    noraProviderStyleLearningCandidate.reason;
  meta.noraProviderStyleLearningProvider =
    noraProviderStyleLearningCandidate.provider;
  meta.noraProviderStyleLearningModel =
    noraProviderStyleLearningCandidate.model;
  meta.noraProviderStyleLearningTraits =
    noraProviderStyleLearningCandidate.traits;
  meta.noraProviderStyleLearningBlockedRegulated =
    noraProviderStyleLearningCandidate.blockedRegulated;

  const noraMemoryGrowthEngine = buildNoraMemoryGrowthEngine({
    stage: "post_model",
    restaurantId,
    userMessage: normalizedUserMessage,
    correctionCapture: noraCorrectionCapture,
    persistentCandidate: persistentOperationalMemoryCandidate,
    providerStyleCandidate: noraProviderStyleLearningCandidate,
  });

  meta.noraMemoryGrowthVersion = noraMemoryGrowthEngine.version;
  meta.noraMemoryGrowthStage = noraMemoryGrowthEngine.stage;
  meta.noraMemoryGrowthPrimaryDecision =
    noraMemoryGrowthEngine.primaryDecision;
  meta.noraMemoryGrowthPersistentCandidateCount =
    noraMemoryGrowthEngine.persistentCandidateCount;
  meta.noraMemoryGrowthVerifyFirstCount =
    noraMemoryGrowthEngine.verifyFirstCount;
  meta.noraMemoryGrowthGoalCandidateCount =
    noraMemoryGrowthEngine.goalCandidateCount;
  meta.noraMemoryGrowthSessionOnlyCount =
    noraMemoryGrowthEngine.sessionOnlyCount;
  meta.noraMemoryGrowthDiscardCount = noraMemoryGrowthEngine.discardCount;
  meta.noraMemoryGrowthItems = noraMemoryGrowthEngine.items;
  meta.noraMemoryGrowthSummary = noraMemoryGrowthEngine.summary;

  if (modelJson.flow?.type) {
    if (isLightOperationalFlowType(modelJson.flow.type)) {
      meta.lightOperationalFlowSuggestionIgnored = true;
      meta.lightOperationalFlowSuggestionIgnoredReason =
        "requires_real_targeted_operational_clarification";
    } else {
      meta.flowSuggested = modelJson.flow;
    }
  }

  if (modelJson.meta) {
    meta.modelMeta = modelJson.meta;
  }

  const taskRuntimeActionPrecision = applyTaskRuntimeActionPrecision({
    action: finalAction,
    flowSuggested:
      meta.flowSuggested && typeof meta.flowSuggested === "object"
        ? (meta.flowSuggested as {
            type?: string;
            step?: number;
            data?: Record<string, unknown>;
          })
        : null,
    activeFlow: activeFlowAtStart,
    taskRuntimeAction: taskRuntimeActionHint,
  });

  finalAction = taskRuntimeActionPrecision.action;
  if (taskRuntimeActionPrecision.flowSuggested) {
    meta.flowSuggested = taskRuntimeActionPrecision.flowSuggested;
  }

  const persistentOperationalMemoryWrite =
    await writeNoraPersistentOperationalMemoryCandidateSoft({
      restaurantId,
      sessionId,
      serviceDate: unified.directorContextDate,
      userMessage: normalizedUserMessage,
      candidate: persistentOperationalMemoryCandidate,
      decision: persistentOperationalDecision,
      temporalIntelligence: temporalOperationalIntelligence,
    });

  meta.noraPersistentOperationalMemoryWriteAttempted =
    persistentOperationalMemoryWrite.attempted;
  meta.noraPersistentOperationalMemorySaved =
    persistentOperationalMemoryWrite.saved;
  meta.noraPersistentOperationalMemoryWriteSkipped =
    persistentOperationalMemoryWrite.skipped;
  meta.noraPersistentOperationalMemoryWriteReason =
    persistentOperationalMemoryWrite.reason;
  meta.noraPersistentOperationalMemoryDuplicate =
    persistentOperationalMemoryWrite.duplicate;
  meta.noraPersistentOperationalMemoryVerified =
    persistentOperationalMemoryWrite.verified;
  meta.noraPersistentOperationalMemoryVerificationReason =
    persistentOperationalMemoryWrite.verificationReason;
  meta.noraPersistentOperationalMemoryItemId =
    persistentOperationalMemoryWrite.memoryItemId;
  meta.noraPersistentOperationalMemorySourceJobId =
    persistentOperationalMemoryWrite.sourceJobId;
  meta.noraPersistentOperationalMemoryDedupKey =
    persistentOperationalMemoryWrite.dedupKey;
  meta.noraPersistentOperationalMemoryVerifiedKind =
    persistentOperationalMemoryWrite.verifiedMemoryKind;
  meta.noraPersistentOperationalMemoryVerifiedServiceDate =
    persistentOperationalMemoryWrite.verifiedServiceDate;
  meta.noraPersistentOperationalMemoryVerifiedTitle =
    persistentOperationalMemoryWrite.verifiedTitle;
  meta.noraPersistentOperationalMemoryWriteWarning =
    persistentOperationalMemoryWrite.warning;

  const noraCorrectionCaptureMemoryWrite =
    await writeNoraCorrectionCaptureMemorySoft({
      restaurantId,
      sessionId,
      userMessage: normalizedUserMessage,
      capture: noraCorrectionCapture,
    });

  meta.noraCorrectionCaptureWriteAttempted =
    noraCorrectionCaptureMemoryWrite.attempted;
  meta.noraCorrectionCaptureSaved = noraCorrectionCaptureMemoryWrite.saved;
  meta.noraCorrectionCaptureWriteSkipped =
    noraCorrectionCaptureMemoryWrite.skipped;
  meta.noraCorrectionCaptureWriteReason =
    noraCorrectionCaptureMemoryWrite.reason;
  meta.noraCorrectionCaptureDuplicate =
    noraCorrectionCaptureMemoryWrite.duplicate;
  meta.noraCorrectionCaptureVerified =
    noraCorrectionCaptureMemoryWrite.verified;
  meta.noraCorrectionCaptureVerificationReason =
    noraCorrectionCaptureMemoryWrite.verificationReason;
  meta.noraCorrectionCaptureMemoryItemId =
    noraCorrectionCaptureMemoryWrite.memoryItemId;
  meta.noraCorrectionCaptureSourceJobId =
    noraCorrectionCaptureMemoryWrite.sourceJobId;
  meta.noraCorrectionCaptureDedupKey =
    noraCorrectionCaptureMemoryWrite.dedupKey;
  meta.noraCorrectionCaptureVerifiedKind =
    noraCorrectionCaptureMemoryWrite.verifiedMemoryKind;
  meta.noraCorrectionCaptureWriteWarning =
    noraCorrectionCaptureMemoryWrite.warning;

  const noraProviderStyleLearningMemoryWrite =
    await writeNoraProviderStyleLearningMemorySoft({
      restaurantId,
      sessionId,
      candidate: noraProviderStyleLearningCandidate,
    });

  meta.noraProviderStyleLearningWriteAttempted =
    noraProviderStyleLearningMemoryWrite.attempted;
  meta.noraProviderStyleLearningSaved =
    noraProviderStyleLearningMemoryWrite.saved;
  meta.noraProviderStyleLearningWriteSkipped =
    noraProviderStyleLearningMemoryWrite.skipped;
  meta.noraProviderStyleLearningWriteReason =
    noraProviderStyleLearningMemoryWrite.reason;
  meta.noraProviderStyleLearningDuplicate =
    noraProviderStyleLearningMemoryWrite.duplicate;
  meta.noraProviderStyleLearningVerified =
    noraProviderStyleLearningMemoryWrite.verified;
  meta.noraProviderStyleLearningVerificationReason =
    noraProviderStyleLearningMemoryWrite.verificationReason;
  meta.noraProviderStyleLearningMemoryItemId =
    noraProviderStyleLearningMemoryWrite.memoryItemId;
  meta.noraProviderStyleLearningDedupKey =
    noraProviderStyleLearningMemoryWrite.dedupKey;
  meta.noraProviderStyleLearningWriteWarning =
    noraProviderStyleLearningMemoryWrite.warning;

  const persistentOperationalMemoryConfirmationLine =
    buildNoraPersistentOperationalMemoryConfirmationLine({
      write: persistentOperationalMemoryWrite,
      candidate: persistentOperationalMemoryCandidate,
    });
  const noraCorrectionCaptureConfirmationLine =
    buildNoraCorrectionCaptureConfirmationLine({
      write: noraCorrectionCaptureMemoryWrite,
      capture: noraCorrectionCapture,
    });
  const persistentOperationalMemoryConfirmationAudit =
    buildNoraPersistentOperationalMemoryUserConfirmationAudit({
      write: persistentOperationalMemoryWrite,
      confirmationLine: persistentOperationalMemoryConfirmationLine,
    });
  meta.noraPersistentOperationalMemoryUserConfirmation =
    persistentOperationalMemoryConfirmationLine;
  meta.noraPersistentOperationalMemoryConfirmationContract =
    persistentOperationalMemoryConfirmationAudit.contract;
  meta.noraPersistentOperationalMemoryConfirmationAllowed =
    persistentOperationalMemoryConfirmationAudit.confirmationAllowed;
  meta.noraPersistentOperationalMemoryConfirmationEmitted =
    persistentOperationalMemoryConfirmationAudit.confirmationEmitted;
  meta.noraPersistentOperationalMemoryRecoverable =
    persistentOperationalMemoryConfirmationAudit.recoverableMemory;
  meta.noraPersistentOperationalMemoryConfirmationReason =
    persistentOperationalMemoryConfirmationAudit.reason;
  meta.noraCorrectionCaptureUserConfirmation =
    noraCorrectionCaptureConfirmationLine;

  if (
    persistentOperationalMemoryConfirmationLine &&
    !String(finalAnswer || "").toLowerCase().includes("memoria operativa")
  ) {
    finalAnswer = `${String(finalAnswer || "").trim()}\n\n${persistentOperationalMemoryConfirmationLine}`;
  }

  if (
    noraCorrectionCaptureConfirmationLine &&
    !String(finalAnswer || "")
      .toLowerCase()
      .includes(noraCorrectionCaptureConfirmationLine.toLowerCase())
  ) {
    finalAnswer = `${String(finalAnswer || "").trim()}\n\n${noraCorrectionCaptureConfirmationLine}`;
  }

  const noraMemoryClaimFinalAudit =
    applyNoraMemoryClaimContractToFinalAnswer({
      answer: finalAnswer,
      contract: noraMemoryClaimContract,
      write: persistentOperationalMemoryWrite,
      confirmationAudit: persistentOperationalMemoryConfirmationAudit,
      confirmationLine: persistentOperationalMemoryConfirmationLine,
    });
  finalAnswer = noraMemoryClaimFinalAudit.finalAnswer;
  meta.noraMemoryClaimFinalMode = noraMemoryClaimFinalAudit.mode;
  meta.noraMemoryClaimFinalReason = noraMemoryClaimFinalAudit.reason;
  meta.noraMemoryClaimFinalHadRiskyClaim =
    noraMemoryClaimFinalAudit.originalHadRiskyClaim;
  meta.noraMemoryClaimFinalChanged = noraMemoryClaimFinalAudit.finalChanged;
  meta.noraMemoryClaimFinalCanSaySavedNow =
    noraMemoryClaimFinalAudit.canSaySavedNow;
  meta.noraMemoryClaimFinalCanSayRecallExisting =
    noraMemoryClaimFinalAudit.canSayRecallExisting;
  meta.noraMemoryClaimFinalCanSayKeepAlive =
    noraMemoryClaimFinalAudit.canSayKeepAlive;
  meta.noraMemoryClaimFinalWarning = noraMemoryClaimFinalAudit.warning;
  meta.noraMemoryClaimFinalSummary = noraMemoryClaimFinalAudit.summary;

  const noraHumanFollowThroughFinalAudit =
    applyNoraHumanFollowThroughToFinalAnswer({
      answer: finalAnswer,
      policy: noraHumanFollowThroughPolicy,
      memoryClaimFinalAudit: noraMemoryClaimFinalAudit,
    });
  finalAnswer = noraHumanFollowThroughFinalAudit.finalAnswer;
  meta.noraHumanFollowThroughFinalMode =
    noraHumanFollowThroughFinalAudit.mode;
  meta.noraHumanFollowThroughFinalApplied =
    noraHumanFollowThroughFinalAudit.applied;
  meta.noraHumanFollowThroughFinalReason =
    noraHumanFollowThroughFinalAudit.reason;
  meta.noraHumanFollowThroughFinalLeadLine =
    noraHumanFollowThroughFinalAudit.leadLine;
  meta.noraHumanFollowThroughFinalBlockedByAnswer =
    noraHumanFollowThroughFinalAudit.blockedByAnswer;
  meta.noraHumanFollowThroughFinalSummary =
    noraHumanFollowThroughFinalAudit.summary;

  const noraWhatsAppPresenceFinalAudit =
    applyNoraWhatsAppPresenceToFinalAnswer({
      answer: finalAnswer,
      policy: noraWhatsAppPresencePolicy,
    });
  finalAnswer = noraWhatsAppPresenceFinalAudit.finalAnswer;
  meta.noraWhatsAppPresenceFinalMode = noraWhatsAppPresenceFinalAudit.mode;
  meta.noraWhatsAppPresenceFinalApplied =
    noraWhatsAppPresenceFinalAudit.applied;
  meta.noraWhatsAppPresenceFinalReason =
    noraWhatsAppPresenceFinalAudit.reason;
  meta.noraWhatsAppPresenceFinalEmoji = noraWhatsAppPresenceFinalAudit.emoji;
  meta.noraWhatsAppPresenceFinalBlockedByAnswer =
    noraWhatsAppPresenceFinalAudit.blockedByAnswer;
  meta.noraWhatsAppPresenceFinalSummary =
    noraWhatsAppPresenceFinalAudit.summary;

  const noraFeedbackLoopFinalAudit =
    applyNoraFeedbackLoopToFinalAnswer({
      answer: finalAnswer,
      feedbackLoop: noraFeedbackLoop,
    });
  finalAnswer = noraFeedbackLoopFinalAudit.finalAnswer;
  meta.noraFeedbackLoopFinalApplied =
    noraFeedbackLoopFinalAudit.applied;
  meta.noraFeedbackLoopFinalReason = noraFeedbackLoopFinalAudit.reason;
  meta.noraFeedbackLoopFinalErrorType =
    noraFeedbackLoopFinalAudit.errorType;
  meta.noraFeedbackLoopFinalSummary =
    noraFeedbackLoopFinalAudit.summary;

  const noraMemoryResponseContractFinalAudit =
    applyNoraMemoryResponseContractToFinalAnswer({
      answer: finalAnswer,
      contract: noraMemoryResponseContract,
    });
  finalAnswer = noraMemoryResponseContractFinalAudit.finalAnswer;
  meta.noraMemoryResponseContractFinalApplied =
    noraMemoryResponseContractFinalAudit.applied;
  meta.noraMemoryResponseContractFinalReasons =
    noraMemoryResponseContractFinalAudit.reasons;
  meta.noraMemoryResponseContractFinalDomain =
    noraMemoryResponseContractFinalAudit.domain;
  meta.noraMemoryResponseContractFinalForbiddenRemoved =
    noraMemoryResponseContractFinalAudit.forbiddenPhrasesRemoved;
  meta.noraMemoryResponseContractFinalSummary =
    noraMemoryResponseContractFinalAudit.summary;

  const noraMemoryUsePolicyFinalAudit =
    applyNoraMemoryUsePolicyToFinalAnswer({
      answer: finalAnswer,
      policy: noraMemoryUsePolicy,
    });
  finalAnswer = noraMemoryUsePolicyFinalAudit.finalAnswer;
  meta.noraMemoryUsePolicyFinalApplied =
    noraMemoryUsePolicyFinalAudit.applied;
  meta.noraMemoryUsePolicyFinalReason =
    noraMemoryUsePolicyFinalAudit.reason;
  meta.noraMemoryUsePolicyFinalSummary =
    noraMemoryUsePolicyFinalAudit.summary;

  meta.noraIntentPriorityLaneUsed = noraIntentPriorityLane.shouldUse;
  meta.noraIntentPriorityLaneMode = noraIntentPriorityLane.mode;
  meta.noraIntentPriorityLaneReason = noraIntentPriorityLane.reason;
  meta.noraIntentPriorityLaneIntentLabel =
    noraIntentPriorityLane.intentLabel;
  meta.noraIntentPriorityLaneIgnorePreviousTopic =
    noraIntentPriorityLane.mustIgnorePreviousTopic;
  meta.noraIntentPriorityLanePreferDeterministicAction =
    noraIntentPriorityLane.mustPreferDeterministicAction;
  meta.noraIntentPriorityLaneSummary = noraIntentPriorityLane.summary;

  const noraMemoryQualityGateFinalAudit =
    applyNoraMemoryQualityGateToFinalAnswer({
      answer: finalAnswer,
      gate: noraMemoryQualityGate,
    });
  finalAnswer = noraMemoryQualityGateFinalAudit.finalAnswer;
  meta.noraMemoryQualityGateFinalApplied =
    noraMemoryQualityGateFinalAudit.applied;
  meta.noraMemoryQualityGateFinalReasons =
    noraMemoryQualityGateFinalAudit.reasons;
  meta.noraMemoryQualityGateFinalSummary =
    noraMemoryQualityGateFinalAudit.summary;

  const reply = buildReply(finalAnswer, finalAction, meta);

  writeLocalInterlocutorMemory({
    restaurantId,
    sessionId,
    uiContext,
    activeFlowType: activeFlowAtStart?.type || null,
    adaptation: interlocutorAdaptation,
  });

  if (operationalAnswerGrounding.shouldUse && !isReservationIntentNow) {
    writeLocalOperationalVoiceMemory({
      restaurantId,
      sessionId,
      uiContext,
      grounding: operationalAnswerGrounding,
    });
  }
  writeLocalOperationalMemory({
    restaurantId,
    sessionId,
    uiContext,
    userMessage: normalizedUserMessage,
    answer: reply.answer,
    activeFlowType:
      taskRuntimeActionPrecision.flowSuggested?.type || activeFlowAtStart?.type || null,
    operationalPriority: brainDecision.operationalPriority,
    clientRecentTurn: effectiveClientRecentTurn,
    clientOperationalSnapshot: effectiveClientOperationalSnapshot,
    turnIntentDomain: noraTurnIntentResolver.breaksContinuity
      ? noraTurnIntentResolver.domain
      : null,
    turnIntentActionLabel: noraTurnIntentResolver.breaksContinuity
      ? noraTurnIntentResolver.actionLabel
      : null,
    taskState: taskRuntimeActionPrecision.flowSuggested
      ? readTaskState({
          type:
            String(taskRuntimeActionPrecision.flowSuggested.type || "").trim() ||
            "generic_operational_support",
          step: 1,
          data:
            taskRuntimeActionPrecision.flowSuggested.data &&
            typeof taskRuntimeActionPrecision.flowSuggested.data === "object"
              ? taskRuntimeActionPrecision.flowSuggested.data
              : {},
        })
      : activeTaskState,
  });

  const recentConversationTurnMemoryWrite =
    await writeNoraRecentConversationTurnMemorySoft({
      restaurantId,
      sessionId,
      userMessage: normalizedUserMessage,
      assistantAnswer: reply.answer,
      uiContext,
      recentTurn: effectiveClientRecentTurn,
      snapshot: effectiveClientOperationalSnapshot,
      turnIntentDomain: noraTurnIntentResolver.breaksContinuity
        ? noraTurnIntentResolver.domain
        : null,
    });
  meta.noraRecentConversationTurnMemoryAttempted =
    recentConversationTurnMemoryWrite.attempted;
  meta.noraRecentConversationTurnMemorySaved =
    recentConversationTurnMemoryWrite.saved;
  meta.noraRecentConversationTurnMemoryReason =
    recentConversationTurnMemoryWrite.reason;

  await safeLogInteraction(
    normalizedUserMessage,
    reply.answer,
    {
      source: "groq_brain",
      usedLLM: true,
      parsedIntent: parsed,
      ragChunksUsed: unified.ragChunks.length,
      modelContent,
      modelJson,
      nora_knowledge_gate_reached_model:
        noraKnowledgeGateDecision.shouldReachModel,
      nora_knowledge_gate_reason: noraKnowledgeGateDecision.reason,
      nora_knowledge_gate_lane: noraKnowledgeGateDecision.matchedLane,
      restaurantId,
      sessionId,
      ui_context: compactUiContextForMeta(uiContext),
      interlocutor: interlocutorMeta,
      interlocutor_memory_bias: interlocutorAdaptation.recentMemoryBias,
      nora_conversation_mode: conversationalIntelligence.mode,
      nora_conversation_reason: conversationalIntelligence.reason,
      nora_conversation_posture: conversationalIntelligence.responsePosture,
      nora_conversation_should_take_position:
        conversationalIntelligence.shouldTakePosition,
      nora_conversation_should_ask_one_question:
        conversationalIntelligence.shouldAskOneQuestion,
      nora_conversation_should_use_restaurant_frame:
        conversationalIntelligence.shouldUseRestaurantFrame,
      ...buildRightHemispherePromptPayloadLogMeta(rightHemispherePromptPayload),
      docs_assist_used: unified.docsUsed,
      docs_assist_sources: unified.docsSources,
      nora_web_context_used: noraWebContext.used,
      nora_web_context_unavailable: noraWebContext.unavailable,
      nora_web_context_lane: noraWebContext.lane,
      nora_web_context_policy_lane: noraWebContext.policyLane,
      nora_web_context_reason: noraWebContext.reason,
      nora_web_context_query: noraWebContext.query,
      nora_web_context_risk_level: noraWebContext.riskLevel,
      nora_web_context_latency_ms: noraWebContext.latencyMs,
      nora_web_cache_status: noraWebContext.cacheStatus,
      nora_web_cache_scope: noraWebContext.cacheScope,
      nora_web_cache_key: noraWebContext.cacheKey,
      nora_web_cache_ttl_ms: noraWebContext.cacheTtlMs,
      nora_web_cache_reason: noraWebContext.cacheReason,
      nora_web_knowledge_candidate_status:
        noraWebContext.knowledgeCandidateStatus,
      nora_web_knowledge_candidate_key: noraWebContext.knowledgeCandidateKey,
      nora_web_knowledge_candidate_reason:
        noraWebContext.knowledgeCandidateReason,
      nora_web_sources: compactNoraWebSourcesForMeta(noraWebContext.sources),
      restaurant_standards_used: restaurantStandardsContext.hasStandards,
      restaurant_standards: restaurantStandardsMeta,
      hospitality_canon_used: !!hospitalityCanonPromptBlock,
      hospitality_canon_summary: hospitalityCanonPromptBlock?.summary || null,
      director_context_used: unified.directorContextUsed,
      director_context_date: unified.directorContextDate,
      director_context: compactDirectorContextForMeta(unified.directorSnapshot),
      memory_context_used: unified.memoryContextUsed,
      memory_context_count: unified.memoryContextItems.length,
      memory_recall_rank_summary: unified.memoryRecallRankSummary,
      memory_day_context_used: unified.memoryDayContextUsed,
      memory_day_context_count: unified.memoryDayContextItems.length,
      operational_signals_used: unified.operationalSignalsUsed,
      operational_signals_summary:
        unified.operationalSignals?.shortSummary || null,
      operational_signals_flags:
        unified.operationalSignals?.summaryFlags || [],
      operational_service_load:
        unified.operationalSignals?.serviceLoad || null,
      operational_answer_grounding_used:
        operationalAnswerGrounding.shouldUse,
      operational_grounding_priority:
        operationalAnswerGrounding.priorityLevel,
      operational_grounding_label:
        operationalAnswerGrounding.priorityLabel,
      operational_grounding_focus:
        operationalAnswerGrounding.primaryFocus,
      operational_grounding_reason:
        operationalAnswerGrounding.reasonLine || null,
      operational_grounding_risk:
        operationalAnswerGrounding.riskLine || null,
      operational_grounding_next_action:
        operationalAnswerGrounding.nextActionLine || null,
      operational_grounding_after_this:
        operationalAnswerGrounding.afterThisLine || null,
      operational_grounding_module_context:
        operationalAnswerGrounding.moduleContextLine || null,
      operational_grounding_summary:
        operationalAnswerGrounding.groundedSummary || null,
      operational_grounding_voice_profile:
        operationalAnswerGrounding.voiceProfileId,
      operational_grounding_voice_cadence:
        operationalAnswerGrounding.voiceCadence,
      operational_grounding_voice_lead:
        operationalAnswerGrounding.voiceLeadLine || null,
      operational_grounding_voice_action_frame:
        operationalAnswerGrounding.voiceActionFrameLine || null,
      operational_grounding_voice_memory_hit:
        operationalAnswerGrounding.voiceMemoryHit,
      operational_grounding_lead_rotation_applied:
        operationalAnswerGrounding.leadRotationApplied,
      operational_grounding_lead_rotation_reason:
        operationalAnswerGrounding.leadRotationReason || null,
      nora_temporal_horizon_focus:
        temporalOperationalIntelligence.horizonFocus,
      nora_temporal_immediate_line:
        temporalOperationalIntelligence.immediateLine,
      nora_temporal_present_line:
        temporalOperationalIntelligence.presentLine,
      nora_temporal_future_line:
        temporalOperationalIntelligence.futureLine,
      nora_temporal_persistent_priority_kind:
        temporalOperationalIntelligence.persistentPriorityKind,
      nora_temporal_persistent_priority_line:
        temporalOperationalIntelligence.persistentPriorityLine,
      nora_temporal_persistent_priority_next_line:
        temporalOperationalIntelligence.persistentPriorityNextLine,
      nora_temporal_persistent_priority_saved_by_nora:
        temporalOperationalIntelligence.persistentPrioritySavedByNora,
      nora_persistent_operational_decision_used:
        persistentOperationalDecision.shouldUse,
      nora_persistent_operational_decision_mode:
        persistentOperationalDecision.mode,
      nora_persistent_operational_decision_line:
        persistentOperationalDecision.decisionLine,
      nora_persistent_operational_owner_line:
        persistentOperationalDecision.ownerLine,
      nora_persistent_operational_checkpoint_line:
        persistentOperationalDecision.checkpointLine,
      nora_memory_identity_kind: noraMemoryIdentity.kind,
      nora_memory_identity_class: noraMemoryIdentity.persistenceClass,
      nora_memory_identity_reason: noraMemoryIdentity.reason,
      nora_memory_identity_summary: noraMemoryIdentity.summary,
      nora_memory_identity_rehearsal_used:
        noraMemoryIdentityRehearsal.shouldUse,
      nora_memory_identity_rehearsal_verdict:
        noraMemoryIdentityRehearsal.verdict,
      nora_memory_identity_rehearsal_warnings:
        noraMemoryIdentityRehearsal.warnings,
      nora_memory_identity_rehearsal_summary:
        noraMemoryIdentityRehearsal.summary,
      nora_memory_governance_mode: noraMemoryGovernance.mode,
      nora_memory_governance_allow_persistent_write:
        noraMemoryGovernance.allowPersistentWrite,
      nora_memory_governance_reason: noraMemoryGovernance.reason,
      nora_memory_governance_summary: noraMemoryGovernance.summary,
      nora_memory_governance_rehearsal_used:
        noraMemoryGovernanceRehearsal.shouldUse,
      nora_memory_governance_rehearsal_verdict:
        noraMemoryGovernanceRehearsal.verdict,
      nora_memory_governance_rehearsal_warnings:
        noraMemoryGovernanceRehearsal.warnings,
      nora_memory_governance_rehearsal_summary:
        noraMemoryGovernanceRehearsal.summary,
      nora_memory_recall_policy_mode: noraMemoryRecallPolicy.mode,
      nora_memory_recall_policy_reason: noraMemoryRecallPolicy.reason,
      nora_memory_recall_policy_can_use_saved:
        noraMemoryRecallPolicy.canUseSavedMemory,
      nora_memory_recall_policy_can_use_session:
        noraMemoryRecallPolicy.canUseSessionMemory,
      nora_memory_recall_policy_avoid_claim:
        noraMemoryRecallPolicy.mustAvoidRecallClaim,
      nora_memory_recall_policy_saved_decision_count:
        noraMemoryRecallPolicy.savedDecisionCount,
      nora_memory_recall_policy_continuity_item_count:
        noraMemoryRecallPolicy.continuityItemCount,
      nora_memory_recall_policy_summary: noraMemoryRecallPolicy.summary,
      nora_memory_recall_policy_rehearsal_used:
        noraMemoryRecallPolicyRehearsal.shouldUse,
      nora_memory_recall_policy_rehearsal_verdict:
        noraMemoryRecallPolicyRehearsal.verdict,
      nora_memory_recall_policy_rehearsal_warnings:
        noraMemoryRecallPolicyRehearsal.warnings,
      nora_memory_recall_policy_rehearsal_summary:
        noraMemoryRecallPolicyRehearsal.summary,
      nora_memory_decay_mode: noraMemoryDecayPolicy.mode,
      nora_memory_decay_reason: noraMemoryDecayPolicy.reason,
      nora_memory_decay_freshness_days: noraMemoryDecayPolicy.freshnessDays,
      nora_memory_decay_can_drive_answer:
        noraMemoryDecayPolicy.canDriveAnswer,
      nora_memory_decay_must_verify:
        noraMemoryDecayPolicy.mustAskOrVerifyIfUsed,
      nora_memory_decay_avoid_future_claim:
        noraMemoryDecayPolicy.mustAvoidFutureClaim,
      nora_memory_decay_summary: noraMemoryDecayPolicy.summary,
      nora_memory_decay_rehearsal_used: noraMemoryDecayRehearsal.shouldUse,
      nora_memory_decay_rehearsal_verdict: noraMemoryDecayRehearsal.verdict,
      nora_memory_decay_rehearsal_warnings:
        noraMemoryDecayRehearsal.warnings,
      nora_memory_decay_rehearsal_summary: noraMemoryDecayRehearsal.summary,
      nora_memory_claim_contract_mode: noraMemoryClaimContract.mode,
      nora_memory_claim_contract_reason: noraMemoryClaimContract.reason,
      nora_memory_claim_contract_can_say_saved_now:
        noraMemoryClaimContract.canSaySavedNow,
      nora_memory_claim_contract_can_say_recall_existing:
        noraMemoryClaimContract.canSayRecallExisting,
      nora_memory_claim_contract_can_say_keep_alive:
        noraMemoryClaimContract.canSayKeepAlive,
      nora_memory_claim_contract_avoid_learning_claim:
        noraMemoryClaimContract.mustAvoidLearningClaim,
      nora_memory_claim_contract_avoid_permanent_promise:
        noraMemoryClaimContract.mustAvoidPermanentPromise,
      nora_memory_claim_contract_summary: noraMemoryClaimContract.summary,
      nora_memory_model_tier: noraMemoryModel.tier,
      nora_memory_model_reason: noraMemoryModel.reason,
      nora_memory_model_can_drive_answer: noraMemoryModel.canDriveAnswer,
      nora_memory_model_can_write_persistent_memory:
        noraMemoryModel.canWritePersistentMemory,
      nora_memory_model_can_claim_memory: noraMemoryModel.canClaimMemory,
      nora_memory_model_must_verify_before_use:
        noraMemoryModel.mustVerifyBeforeUse,
      nora_memory_model_summary: noraMemoryModel.summary,
      nora_trace_evaluation_category: noraTraceEvaluation.category,
      nora_trace_evaluation_freshness: noraTraceEvaluation.freshness,
      nora_trace_evaluation_eligibility: noraTraceEvaluation.eligibility,
      nora_trace_evaluation_recall_mode: noraTraceEvaluation.recallMode,
      nora_trace_evaluation_can_use_in_answer:
        noraTraceEvaluation.canUseInAnswer,
      nora_trace_evaluation_can_become_persistent:
        noraTraceEvaluation.canBecomePersistent,
      nora_trace_evaluation_must_verify_before_use:
        noraTraceEvaluation.mustVerifyBeforeUse,
      nora_trace_evaluation_summary: noraTraceEvaluation.summary,
      nora_trace_evaluation_rehearsal_verdict:
        noraTraceEvaluationRehearsal.verdict,
      nora_trace_evaluation_rehearsal_warnings:
        noraTraceEvaluationRehearsal.warnings,
      nora_trace_evaluation_rehearsal_summary:
        noraTraceEvaluationRehearsal.summary,
      nora_turn_intent_kind: noraTurnIntentResolver.kind,
      nora_turn_intent_reason: noraTurnIntentResolver.reason,
      nora_turn_intent_domain: noraTurnIntentResolver.domain,
      nora_turn_intent_breaks_continuity:
        noraTurnIntentResolver.breaksContinuity,
      nora_turn_intent_requires_tool: noraTurnIntentResolver.requiresTool,
      nora_turn_intent_requires_confirmation:
        noraTurnIntentResolver.requiresConfirmation,
      nora_turn_intent_action_label: noraTurnIntentResolver.actionLabel,
      nora_turn_intent_summary: noraTurnIntentResolver.summary,
      nora_turn_intent_rehearsal_verdict:
        noraTurnIntentResolverRehearsal.verdict,
      nora_turn_intent_rehearsal_warnings:
        noraTurnIntentResolverRehearsal.warnings,
      nora_turn_intent_rehearsal_summary:
        noraTurnIntentResolverRehearsal.summary,
      nora_conversation_state_version: noraConversationState.version,
      nora_conversation_state_should_use: noraConversationState.shouldUse,
      nora_conversation_state_live_goal: noraConversationState.liveGoal,
      nora_conversation_state_live_domain: noraConversationState.liveDomain,
      nora_conversation_state_live_posture: noraConversationState.livePosture,
      nora_conversation_state_missing_data:
        noraConversationState.missingData,
      nora_conversation_state_break_for_current_intent:
        noraConversationState.shouldBreakForCurrentIntent,
      nora_conversation_state_reason: noraConversationState.reason,
      nora_conversation_state_summary: noraConversationState.summary,
      nora_conversation_state_rehearsal_verdict:
        noraConversationStateRehearsal.verdict,
      nora_conversation_state_rehearsal_warnings:
        noraConversationStateRehearsal.warnings,
      nora_conversation_state_rehearsal_summary:
        noraConversationStateRehearsal.summary,
      nora_memory_claim_contract_rehearsal_used:
        noraMemoryClaimContractRehearsal.shouldUse,
      nora_memory_claim_contract_rehearsal_verdict:
        noraMemoryClaimContractRehearsal.verdict,
      nora_memory_claim_contract_rehearsal_warnings:
        noraMemoryClaimContractRehearsal.warnings,
      nora_memory_claim_contract_rehearsal_summary:
        noraMemoryClaimContractRehearsal.summary,
      nora_human_followthrough_mode: noraHumanFollowThroughPolicy.mode,
      nora_human_followthrough_reason: noraHumanFollowThroughPolicy.reason,
      nora_human_followthrough_lead_line:
        noraHumanFollowThroughPolicy.leadLine,
      nora_human_followthrough_can_shape:
        noraHumanFollowThroughPolicy.canShapeFinalAnswer,
      nora_human_followthrough_summary: noraHumanFollowThroughPolicy.summary,
      nora_human_followthrough_rehearsal_used:
        noraHumanFollowThroughRehearsal.shouldUse,
      nora_human_followthrough_rehearsal_verdict:
        noraHumanFollowThroughRehearsal.verdict,
      nora_human_followthrough_rehearsal_warnings:
        noraHumanFollowThroughRehearsal.warnings,
      nora_human_followthrough_rehearsal_summary:
        noraHumanFollowThroughRehearsal.summary,
      nora_whatsapp_presence_mode: noraWhatsAppPresencePolicy.mode,
      nora_whatsapp_presence_reason: noraWhatsAppPresencePolicy.reason,
      nora_whatsapp_presence_emoji: noraWhatsAppPresencePolicy.emoji,
      nora_whatsapp_presence_can_decorate:
        noraWhatsAppPresencePolicy.canDecorateFinalAnswer,
      nora_whatsapp_presence_summary: noraWhatsAppPresencePolicy.summary,
      nora_persistent_operational_memory_candidate:
        persistentOperationalMemoryCandidate.shouldRemember,
      nora_persistent_operational_memory_candidate_reason:
        persistentOperationalMemoryCandidate.reason,
      nora_persistent_operational_memory_candidate_confidence:
        persistentOperationalMemoryCandidate.confidence,
      nora_persistent_operational_memory_candidate_kind:
        persistentOperationalMemoryCandidate.memoryKind,
      nora_persistent_operational_memory_candidate_title:
        persistentOperationalMemoryCandidate.title,
      nora_persistent_operational_memory_write_attempted:
        persistentOperationalMemoryWrite.attempted,
      nora_persistent_operational_memory_saved:
        persistentOperationalMemoryWrite.saved,
      nora_persistent_operational_memory_write_skipped:
        persistentOperationalMemoryWrite.skipped,
      nora_persistent_operational_memory_write_reason:
        persistentOperationalMemoryWrite.reason,
      nora_persistent_operational_memory_duplicate:
        persistentOperationalMemoryWrite.duplicate,
      nora_persistent_operational_memory_verified:
        persistentOperationalMemoryWrite.verified,
      nora_persistent_operational_memory_verification_reason:
        persistentOperationalMemoryWrite.verificationReason,
      nora_persistent_operational_memory_item_id:
        persistentOperationalMemoryWrite.memoryItemId,
      nora_persistent_operational_memory_source_job_id:
        persistentOperationalMemoryWrite.sourceJobId,
      nora_persistent_operational_memory_dedup_key:
        persistentOperationalMemoryWrite.dedupKey,
      nora_persistent_operational_memory_verified_kind:
        persistentOperationalMemoryWrite.verifiedMemoryKind,
      nora_persistent_operational_memory_verified_service_date:
        persistentOperationalMemoryWrite.verifiedServiceDate,
      nora_persistent_operational_memory_verified_title:
        persistentOperationalMemoryWrite.verifiedTitle,
      nora_persistent_operational_memory_write_warning:
        persistentOperationalMemoryWrite.warning,
      nora_persistent_operational_memory_user_confirmation:
        persistentOperationalMemoryConfirmationLine,
      nora_persistent_operational_memory_confirmation_contract:
        persistentOperationalMemoryConfirmationAudit.contract,
      nora_persistent_operational_memory_confirmation_allowed:
        persistentOperationalMemoryConfirmationAudit.confirmationAllowed,
      nora_persistent_operational_memory_confirmation_emitted:
        persistentOperationalMemoryConfirmationAudit.confirmationEmitted,
      nora_persistent_operational_memory_recoverable:
        persistentOperationalMemoryConfirmationAudit.recoverableMemory,
      nora_persistent_operational_memory_confirmation_reason:
        persistentOperationalMemoryConfirmationAudit.reason,
      nora_memory_claim_final_mode: noraMemoryClaimFinalAudit.mode,
      nora_memory_claim_final_reason: noraMemoryClaimFinalAudit.reason,
      nora_memory_claim_final_had_risky_claim:
        noraMemoryClaimFinalAudit.originalHadRiskyClaim,
      nora_memory_claim_final_changed: noraMemoryClaimFinalAudit.finalChanged,
      nora_memory_claim_final_can_say_saved_now:
        noraMemoryClaimFinalAudit.canSaySavedNow,
      nora_memory_claim_final_can_say_recall_existing:
        noraMemoryClaimFinalAudit.canSayRecallExisting,
      nora_memory_claim_final_can_say_keep_alive:
        noraMemoryClaimFinalAudit.canSayKeepAlive,
      nora_memory_claim_final_warning: noraMemoryClaimFinalAudit.warning,
      nora_memory_claim_final_summary: noraMemoryClaimFinalAudit.summary,
      nora_human_followthrough_final_mode:
        noraHumanFollowThroughFinalAudit.mode,
      nora_human_followthrough_final_applied:
        noraHumanFollowThroughFinalAudit.applied,
      nora_human_followthrough_final_reason:
        noraHumanFollowThroughFinalAudit.reason,
      nora_human_followthrough_final_lead_line:
        noraHumanFollowThroughFinalAudit.leadLine,
      nora_human_followthrough_final_blocked_by_answer:
        noraHumanFollowThroughFinalAudit.blockedByAnswer,
      nora_human_followthrough_final_summary:
        noraHumanFollowThroughFinalAudit.summary,
      nora_whatsapp_presence_final_mode: noraWhatsAppPresenceFinalAudit.mode,
      nora_whatsapp_presence_final_applied:
        noraWhatsAppPresenceFinalAudit.applied,
      nora_whatsapp_presence_final_reason:
        noraWhatsAppPresenceFinalAudit.reason,
      nora_whatsapp_presence_final_emoji: noraWhatsAppPresenceFinalAudit.emoji,
      nora_whatsapp_presence_final_blocked_by_answer:
        noraWhatsAppPresenceFinalAudit.blockedByAnswer,
      nora_whatsapp_presence_final_summary:
        noraWhatsAppPresenceFinalAudit.summary,
      memory_day_risk_grounding_mode:
        operationalAnswerGrounding.memoryDayRiskGroundingMode,
      forced_grounded_operational_answer:
        shouldForceGroundedOperationalAnswer,
      should_prefer_operational_reply_from_brain:
        shouldPreferOperationalReplyFromBrain,
      operational_answer_shaped_locally:
        operationalAnswerShapingState.shapedLocally,
      operational_answer_shaping_mode:
        operationalAnswerShapingState.mode,
      task_runtime_action_kind: taskRuntimeActionHint?.kind || null,
      task_runtime_action_reason: taskRuntimeActionHint?.reason || null,
      task_runtime_action_target: taskRuntimeActionHint?.target || null,
      task_runtime_action_target_page: taskRuntimeActionHint?.targetPage || null,
      task_runtime_action_target_date: taskRuntimeActionHint?.targetDate || null,
      task_runtime_action_target_nora_focus:
        taskRuntimeActionHint?.targetNoraFocus || null,
      task_runtime_review_dept_id: taskRuntimeActionHint?.reviewDeptId || null,
      task_runtime_review_will_apply_count:
        taskRuntimeActionHint?.reviewWillApplyCount ?? null,
      task_runtime_review_confirm_count:
        taskRuntimeActionHint?.reviewConfirmCount ?? null,
      task_runtime_review_uncovered_count:
        taskRuntimeActionHint?.reviewUncoveredCount ?? null,
      task_runtime_planner_review_stage: taskRuntimePlannerReviewStage,
      context_layers_used: routingLogMeta.contextLayersUsed,
      knowledge_lane: routingLogMeta.knowledgeLane,
      operational_response_lane: effectiveOperationalResponseLane,
      operational_response_lane_reason:
        effectiveOperationalResponseLaneReason,
      light_operational_lane_bias_applied:
        !!lightOperationalLaneBias?.meta.biasApplied,
      light_operational_lane_bias_reason:
        lightOperationalLaneBias?.meta.biasReason || null,
      light_operational_lane_bias_kind:
        lightOperationalLaneBias?.meta.biasKind || null,
      light_operational_followup_continuity:
        !!lightOperationalFollowUpContext?.shouldForceContinuity,
      light_operational_followup_flow_type:
        lightOperationalFollowUpContext?.activeFlowType || null,
      light_operational_followup_reason:
        lightOperationalFollowUpContext?.reason || null,
      light_operational_followup_signals:
        lightOperationalFollowUpContext?.matchedSignals || [],
      operational_clarification_consumed:
        !!consumedOperationalClarification?.consumed,
      operational_clarification_consumed_kind:
        consumedOperationalClarification?.consumedKind || null,
      operational_clarification_consume_reason:
        consumedOperationalClarification?.reason || null,
      brain_active_flow_type: activeFlowAtStart?.type || null,
      brain_has_reservation_flow_context: isReservationFlowType(
        activeFlowAtStart?.type,
      ),
      rag_attempted: routingLogMeta.ragAttempted,
      operational_priority: unified.operationalPriority,
      operational_priority_reason:
        unified.operationalPriorityReason,
      rag_used: routingLogMeta.ragUsed,
      rag_skipped_reason: routingLogMeta.ragSkippedReason,
      docs_attempted: routingLogMeta.docsAttempted,
      docs_used: routingLogMeta.docsUsed,
      routing_reason: routingLogMeta.routingReason,
      context_sufficiency_score:
        routingLogMeta.contextSufficiencyScore,
      selected_provider: routingLogMeta.selectedProvider,
      selected_model: routingLogMeta.selectedModel,
      ai_usage_cost: aiUsageCostMeta,
      ai_prompt_tokens: aiUsageCostMeta.promptTokens,
      ai_completion_tokens: aiUsageCostMeta.completionTokens,
      ai_total_tokens: aiUsageCostMeta.totalTokens,
      ai_input_usd_per_million: aiUsageCostMeta.inputUsdPerMillion,
      ai_output_usd_per_million: aiUsageCostMeta.outputUsdPerMillion,
      ai_input_cost_usd: aiUsageCostMeta.inputCostUsd,
      ai_output_cost_usd: aiUsageCostMeta.outputCostUsd,
      ai_estimated_cost_usd: aiUsageCostMeta.totalCostUsd,
      ai_cost_source: aiUsageCostMeta.costSource,
      total_latency_ms: routingLogMeta.totalLatencyMs,
      lane_latency_ms: routingLogMeta.laneLatencyMs,
      latency_ms: routingLogMeta.totalLatencyMs,
    },
    {
      restaurant_id: rid,
      session_id: sid,
      latency_ms: routingLogMeta.totalLatencyMs,
    },
  );

  return {
    reply,
    parsedIntent: parsed,
    usedLLM: true,
    ragContext: [
      unified.responseLanePromptDirective,
      lightOperationalFollowUpContext?.promptBlock || "",
      clientOperationalContinuityPromptBlock,
      clientOperationalSnapshotPromptBlock,
      lightOperationalContinuationPromptBlock,
      noraKnowledgeAnswerStyleBlock,
      operationalAnswerGrounding.promptBlock,
      operationalAnswerGrounding.voiceLeadLine
        ? `VOICE_LEAD_RUNTIME: ${operationalAnswerGrounding.voiceLeadLine}`
        : "",
      operationalAnswerGrounding.leadRotationReason
        ? `VOICE_LEAD_ROTATION_REASON_RUNTIME: ${operationalAnswerGrounding.leadRotationReason}`
        : "",
      unified.directorContextText,
      unified.memoryContextText,
      unified.operationalSignals?.shortSummary || "",
      promptDocsContextText,
      promptRagContextText,
      noraWebContext.contextText,
    ]
      .filter(Boolean)
      .join("\n\n"),
    rawModelResponse: modelJson ?? modelContent,
  };
} 

