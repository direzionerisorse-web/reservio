// app/api/assistant_v7/3_groq_and_rag.ts
// Cervello AI avanzato + RAG per WePax ULTRA OPERATOR v7
// SERVER-ONLY: usa service role, niente supabase client-side.

import { createClient } from "@supabase/supabase-js";
import {
  detectInterlocutorAdaptation,
  type NoraInterlocutorAdaptation,
} from "./assistant_interlocutor_adaptation";

import {
  AssistantReply,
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
  buildOperationalAnswerGrounding,
  type NoraOperationalAnswerGrounding,
} from "./assistant_operational_answer_grounding";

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
  buildReservationContextAction,
  buildReservationOperationalCheckReply,
  isReservationIntentForDeterministicRouting,
  resolveOperationalNextAction,
} from "./assistant_operational_router";

import {
  buildSystemPromptForGroq,
  buildUserPromptForGroq,
  type AssistantUiContext,
} from "./assistant_nora_prompt";
import {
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
  type NoraRecentInterlocutorReuseMeta,
} from "./assistant_interlocutor_memory";

import {
  buildRestaurantStandardsContext,
  type RestaurantStandardsContext,
} from "./assistant_restaurant_standards_context";

import { fetchUnifiedTutorContext } from "./assistant_unified_tutor_context";

import {
  GROQ_API_KEY,
  DEFAULT_GROQ_CHAT_MODEL,
  createGroqEmbedding,
} from "./assistant_groq_runtime";

import { callGroqChat } from "./assistant_groq_chat";

import {
  buildGroundedOperationalNaturalAnswer,
} from "./assistant_operational_answer_shaping";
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
import {
  applyRightHemisphereRefinement,
  buildRightHemispherePromptOptions,
  buildRightHemispherePromptPayload,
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

// ============================================================
// DATE LOCALE (NO UTC)
// ============================================================

function getLocalISODate(d: Date = new Date()): string {
  const tzOffsetMs = d.getTimezoneOffset() * 60_000;
  const local = new Date(d.getTime() - tzOffsetMs);
  return local.toISOString().slice(0, 10);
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



function buildInterlocutorMeta(
  adaptation: NoraInterlocutorAdaptation | null | undefined,
  recentMemory?: {
    lastRoleGuess?: string | null;
    lastPressureLevel?: string | null;
    lastEmotionalState?: string | null;
    lastGuidanceStyle?: string | null;
    updatedAt?: number;
  } | null,
  recentMemoryBias?: NoraRecentInterlocutorReuseMeta | null,
) {
  if (!adaptation) return null;

  return {
    roleGuess: adaptation.roleGuess,
    pressureLevel: adaptation.pressureLevel,
    emotionalState: adaptation.emotionalState,
    guidanceStyle: adaptation.guidanceStyle,
    shouldDeEscalate: adaptation.shouldDeEscalate,
    shouldBeMoreDirective: adaptation.shouldBeMoreDirective,
    shouldAnticipateRisks: adaptation.shouldAnticipateRisks,
    shouldKeepItShort: adaptation.shouldKeepItShort,
    adaptationSummary: adaptation.adaptationSummary,
    recentMemoryBias: recentMemoryBias
      ? {
          reused: !!recentMemoryBias.reused,
          confidence: recentMemoryBias.confidence || "low",
          reason: recentMemoryBias.reason || "not_reused",
          ageMs:
            typeof recentMemoryBias.ageMs === "number"
              ? recentMemoryBias.ageMs
              : null,
          sameSession: !!recentMemoryBias.sameSession,
          degraded: !!recentMemoryBias.degraded,
        }
      : adaptation.recentMemoryBias
        ? {
            reused: !!adaptation.recentMemoryBias.reused,
            confidence: adaptation.recentMemoryBias.confidence || "low",
            reason: adaptation.recentMemoryBias.reason || "not_reused",
            ageMs:
              typeof adaptation.recentMemoryBias.ageMs === "number"
                ? adaptation.recentMemoryBias.ageMs
                : null,
            sameSession: !!adaptation.recentMemoryBias.sameSession,
            degraded: !!adaptation.recentMemoryBias.degraded,
          }
        : null,
    recentMemory: recentMemory
      ? {
          lastRoleGuess: recentMemory.lastRoleGuess || null,
          lastPressureLevel: recentMemory.lastPressureLevel || null,
          lastEmotionalState: recentMemory.lastEmotionalState || null,
          lastGuidanceStyle: recentMemory.lastGuidanceStyle || null,
          updatedAt: recentMemory.updatedAt || null,
        }
      : null,
  };
}

function buildRestaurantStandardsMeta(
  context: RestaurantStandardsContext | null | undefined,
) {
  if (!context) return null;

  return {
    used: !!context.hasStandards,
    enabled: !!context.enabled,
    confidence: context.confidence || "low",
    sourceCount:
      typeof context.sourceCount === "number" ? context.sourceCount : 0,
    typedSourceCount:
      typeof context.typedSourceCount === "number"
        ? context.typedSourceCount
        : 0,
    dominantType: context.dominantType || null,
    topTypes: Array.isArray(context.topTypes)
      ? context.topTypes.slice(0, 3)
      : [],
    sourceLabels: Array.isArray(context.sourceLabels)
      ? context.sourceLabels.slice(0, 8)
      : [],
  };
}

function buildMemoryContinuityPromptBlock(
  lane: string | null | undefined,
  items: MemoryContextItem[] | null | undefined,
) {
  if (lane !== "memory_continuity_reply" || !Array.isArray(items) || !items.length) {
    return "";
  }

  const leads = items
    .slice(0, 2)
    .map((item) => {
      const kind = String(item.kind || "").trim() || "memory";
      const date =
        typeof item.service_date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(item.service_date)
          ? item.service_date.slice(5)
          : "";
      const title = String(item.title || "").trim();
      const summary = String(item.summary || "").trim();
      const merged =
        title && summary && title.toLowerCase() !== summary.toLowerCase()
          ? `${title} - ${summary}`
          : title || summary;
      const compact = merged.replace(/\s+/g, " ").trim();
      if (!compact) return "";
      return `- ${[kind, date, compact].filter(Boolean).join(": ")}`;
    })
    .filter(Boolean);

  if (!leads.length) return "";

  return [
    "MEMORY_CONTINUITY_FOCUS",
    "- Parti dal fatto recente piu utile prima di allargarti.",
    "- Se la memoria basta, proponi subito il prossimo passo operativo coerente.",
    "- Se dalla memoria emerge un filo aperto che pesa anche dopo, dillo in modo concreto.",
    "- Se serve, chiudi con cosa conviene ricordare per il turno dopo o per il prossimo passaggio operativo.",
    ...leads,
  ].join("\n");
}

function buildClientOperationalContinuityPromptBlock(
  recentTurn?: {
    lastUserMessage?: string;
    lastAssistantLead?: string;
    lastModuleKey?: string;
    lastPageKey?: string;
    currentIntent?: string;
    currentPriority?: string;
    lastMicroGoal?: string;
    lastRecommendedNextStep?: string;
  } | null,
) {
  if (!recentTurn || typeof recentTurn !== "object") return "";

  const currentPriority = String(recentTurn.currentPriority || "").trim();
  const currentIntent = String(recentTurn.currentIntent || "").trim();
  const lastMicroGoal = String(recentTurn.lastMicroGoal || "").trim();
  const lastRecommendedNextStep = String(
    recentTurn.lastRecommendedNextStep || "",
  ).trim();
  const lastAssistantLead = String(recentTurn.lastAssistantLead || "").trim();
  const lastUserMessage = String(recentTurn.lastUserMessage || "").trim();
  const lastModuleKey = String(recentTurn.lastModuleKey || "").trim();
  const lastPageKey = String(recentTurn.lastPageKey || "").trim();

  const lines = [
    currentPriority ? `- Priorita aperta: ${currentPriority}` : "",
    currentIntent ? `- Intento in corso: ${currentIntent}` : "",
    lastMicroGoal ? `- Micro-obiettivo dichiarato: ${lastMicroGoal}` : "",
    lastRecommendedNextStep
      ? `- Ultima direzione data da Nora: ${lastRecommendedNextStep}`
      : "",
    !lastRecommendedNextStep && lastAssistantLead
      ? `- Ultima direzione data da Nora: ${lastAssistantLead}`
      : "",
    lastUserMessage ? `- Ultimo messaggio utile utente: ${lastUserMessage}` : "",
    lastModuleKey ? `- Modulo aperto prima: ${lastModuleKey}` : "",
    lastPageKey ? `- Schermata aperta prima: ${lastPageKey}` : "",
  ].filter(Boolean);

  if (!lines.length) return "";

  return [
    "CONTINUITA_OPERATIVA_BREVE_CLIENT",
    "- Se il messaggio attuale e coerente con questi segnali, riprendi il filo senza rifare domande gia chiarite.",
    "- Se il pathname o il modulo attuale cambiano ma il messaggio sembra prosecuzione, non lasciare che la schermata nuova cancelli il filo operativo gia vivo.",
    "- Usa questo blocco solo come memoria breve di continuita, non come verita assoluta.",
    ...lines,
  ].join("\n");
}

function buildClientOperationalSnapshotPromptBlock(
  snapshot?: {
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
  } | null,
) {
  if (!snapshot || typeof snapshot !== "object") return "";

  const lines = [
    snapshot.taskKind ? `- Blocco operativo aperto: ${snapshot.taskKind}` : "",
    snapshot.taskDomain ? `- Dominio aperto: ${snapshot.taskDomain}` : "",
    snapshot.motionState ? `- Stato del blocco: ${snapshot.motionState}` : "",
    typeof snapshot.motionTurns === "number"
      ? `- Turni senza sblocco: ${snapshot.motionTurns}`
      : "",
    snapshot.currentStep ? `- Step corrente: ${snapshot.currentStep}` : "",
    snapshot.nextUsefulAction
      ? `- Prossima azione utile: ${snapshot.nextUsefulAction}`
      : "",
    snapshot.primaryPendingQuestion
      ? `- Punto ancora da chiudere: ${snapshot.primaryPendingQuestion}`
      : "",
    snapshot.timeframe ? `- Tempo attivo: ${snapshot.timeframe}` : "",
    snapshot.serviceMoment ? `- Servizio attivo: ${snapshot.serviceMoment}` : "",
    snapshot.reservationFocus
      ? `- Focus prenotazioni: ${snapshot.reservationFocus}`
      : "",
    snapshot.department ? `- Reparto attivo: ${snapshot.department}` : "",
    snapshot.setupScope ? `- Pezzo setup aperto: ${snapshot.setupScope}` : "",
    snapshot.riskLabel ? `- Rischio da tenere vivo: ${snapshot.riskLabel}` : "",
    Array.isArray(snapshot.constraintLabels) && snapshot.constraintLabels.length
      ? `- Vincoli vivi: ${snapshot.constraintLabels.join(" | ")}`
      : "",
    Array.isArray(snapshot.protectedDomains) && snapshot.protectedDomains.length
      ? `- Domini da non mischiare: ${snapshot.protectedDomains.join(", ")}`
      : "",
  ].filter(Boolean);

  if (!lines.length) return "";

  return [
    "STATO_OPERATIVO_STRUTTURATO_CLIENT",
    "- Questo blocco descrive il lavoro aperto in modo compatto: usalo per restare sul punto e non diluire la risposta.",
    "- Se il messaggio nuovo e coerente, mantieni step, vincoli e prossima azione del blocco aperto.",
    "- Se il messaggio cambia davvero dominio, puoi uscire da questo blocco solo se il cambio e netto.",
    ...lines,
  ].join("\n");
}

function normalizeClientContinuityText(input: unknown) {
  return String(input || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function inferClientContinuityDomain(args: {
  pageKey?: string | null;
  moduleKey?: string | null;
}) {
  const pageKey = normalizeClientContinuityText(args.pageKey);
  const moduleKey = normalizeClientContinuityText(args.moduleKey);
  const combined = [pageKey, moduleKey].filter(Boolean).join(" ");

  if (!combined) return "generic";
  if (
    combined.includes("reservation") ||
    combined.includes("prenot") ||
    combined.includes("calendar") ||
    combined.includes("calendario") ||
    combined.includes("checkin") ||
    combined.includes("customer") ||
    combined.includes("cliente") ||
    combined.includes("table") ||
    combined.includes("tavoli")
  ) {
    return "front_of_house";
  }

  if (
    combined.includes("setup") ||
    combined.includes("settings") ||
    combined.includes("config") ||
    combined.includes("anagrafica") ||
    combined.includes("team access") ||
    combined.includes("access")
  ) {
    return "setup";
  }

  if (
    combined.includes("staff") ||
    combined.includes("service") ||
    combined.includes("cockpit") ||
    combined.includes("briefing") ||
    combined.includes("debrief") ||
    combined.includes("reorder")
  ) {
    return "operations";
  }

  if (combined.includes("director")) return "director";
  if (combined.includes("doc") || combined.includes("manuale")) return "docs";
  if (combined.includes("analytic")) return "analytics";
  if (combined.includes("event")) return "events";
  if (combined.includes("haccp")) return "haccp";

  return "generic";
}

function isClientContinuityFollowUpMessage(input: unknown) {
  const text = normalizeClientContinuityText(input);
  if (!text) return false;

  const tokens = text.split(" ").filter(Boolean);
  if (text.length <= 72 || tokens.length <= 11) return true;

  return (
    /\b(ok|okay|va bene|perfetto|si|sì|vai|procedi|continua|andiamo|fallo|fai tu|esatto|giusto|bene|ora|adesso)\b/.test(
      text,
    ) ||
    /\b(non|anzi|correggo|riparti|riprendiamo|da qui|come detto|quello di prima|quella di prima)\b/.test(
      text,
    )
  );
}

function buildClientOperationalSnapshotRecoveryDecision(args: {
  userMessage: string;
  snapshot?: {
    motionState?: string;
    motionTurns?: number;
    taskKind?: string;
    taskDomain?: string;
    currentStep?: string;
    nextUsefulAction?: string;
    primaryPendingQuestion?: string;
    riskLabel?: string;
    timeframe?: string;
    serviceMoment?: string;
    reservationFocus?: string;
    department?: string;
    setupScope?: string;
  } | null;
  activeFlowType?: string | null;
  existingData?: Record<string, unknown> | null;
  uiContext?: AssistantUiContext | null;
}) {
  const snapshot = args.snapshot;
  if (!snapshot || typeof snapshot !== "object") return null;
  if (!isClientContinuityFollowUpMessage(args.userMessage)) return null;

  const motionState = normalizeClientContinuityText(snapshot.motionState);
  if (motionState !== "stalled" && motionState !== "stuck") return null;

  const pendingQuestion = String(snapshot.primaryPendingQuestion || "").trim();
  const nextUsefulAction = String(snapshot.nextUsefulAction || "").trim();
  const riskLabel = String(snapshot.riskLabel || "").trim();
  const currentStep = String(snapshot.currentStep || "").trim();
  const taskKind = String(snapshot.taskKind || "").trim();
  const taskDomain = normalizeClientContinuityText(snapshot.taskDomain);
  const timeframe = normalizeClientContinuityText(snapshot.timeframe);
  const serviceMoment = normalizeClientContinuityText(snapshot.serviceMoment);
  const reservationFocus = normalizeClientContinuityText(snapshot.reservationFocus);
  const department = normalizeClientContinuityText(snapshot.department);
  const setupScope = normalizeClientContinuityText(snapshot.setupScope);
  const motionTurns =
    typeof snapshot.motionTurns === "number" && Number.isFinite(snapshot.motionTurns)
      ? Math.max(0, snapshot.motionTurns)
      : 0;

  if (!pendingQuestion && !nextUsefulAction) return null;

  const domainLead =
    taskKind || taskDomain
      ? `Restiamo dentro ${taskKind || taskDomain} senza cambiare binario.`
      : "Restiamo sul blocco operativo gia aperto senza cambiare binario.";
  const stepLead = currentStep ? `Lo step vivo e ${currentStep}.` : "";
  const riskLead = riskLabel
    ? `Il rischio da tenere vivo qui e ${riskLabel}.`
    : "";
  const pathname = normalizeClientContinuityText(args.uiContext?.pathname);
  const pageKey = normalizeClientContinuityText(args.uiContext?.pageKey);
  const moduleKey = normalizeClientContinuityText(args.uiContext?.moduleKey);
  const uiIsDirector =
    pathname.includes("/admin/director") ||
    pageKey.includes("director") ||
    moduleKey.includes("director");
  const staffScope = [department, timeframe, serviceMoment].filter(Boolean).join(" ");
  const reservationScope = [reservationFocus, timeframe, serviceMoment]
    .filter(Boolean)
    .join(" ");
  const setupScopeLabel =
    setupScope === "identity"
      ? "anagrafica del locale"
      : setupScope === "areas_tables"
        ? "sale e tavoli"
        : setupScope === "booking_rules"
          ? "regole prenotazioni"
          : setupScope === "team_access"
            ? "accessi squadra"
            : "";
  const maneuverLead =
    taskDomain === "setup"
      ? uiIsDirector
        ? setupScopeLabel
          ? `Dal Director teniamo il quadro, ma la manovra vera resta su ${setupScopeLabel}.`
          : "Dal Director teniamo il quadro, ma la manovra vera resta sul setup aperto."
        : setupScopeLabel
          ? `Restiamo su ${setupScopeLabel} senza saltare ad altro.`
          : "Restiamo sul setup aperto senza saltare ad altro."
      : taskDomain === "staff"
        ? uiIsDirector
          ? staffScope
            ? `Il Director qui ci serve solo come regia: la mossa vera resta sulla squadra ${staffScope}.`
            : "Il Director qui ci serve solo come regia: la mossa vera resta sulla squadra."
          : staffScope
            ? `Restiamo sulla squadra ${staffScope} senza cambiare binario.`
            : "Restiamo sulla squadra senza cambiare binario."
        : taskDomain === "reservations"
          ? uiIsDirector
            ? reservationScope
              ? `Il Director qui ci aiuta a leggere la pressione, ma la mossa vera resta su ${reservationScope}.`
              : "Il Director qui ci aiuta a leggere la pressione, ma la mossa vera resta sulle prenotazioni aperte."
            : reservationScope
              ? `Restiamo su ${reservationScope} senza riaprire altri moduli.`
              : "Restiamo sulle prenotazioni aperte senza riaprire altri moduli."
          : taskDomain === "operations" && uiIsDirector
            ? "Usiamo il Director solo per tenere il polso, ma chiudiamo prima il blocco operativo aperto."
            : domainLead;
  const stuckLead =
    motionState === "stuck"
      ? motionTurns >= 4
        ? `Qui siamo fermi sullo stesso punto da ${motionTurns} passaggi.`
        : "Qui ci stiamo incartando sullo stesso punto."
      : "Qui il blocco non si sta sbloccando da solo.";

  const answer = pendingQuestion
    ? [
        stuckLead,
        maneuverLead,
        stepLead,
        `Chiudiamo prima questo nodo: ${pendingQuestion}`,
        riskLead,
        "Appena mi dai questo pezzo, ripartiamo senza allargare il perimetro.",
      ]
        .filter(Boolean)
        .join(" ")
    : [
        stuckLead,
        maneuverLead,
        stepLead,
        `Non allarghiamo adesso: facciamo solo questa mossa: ${nextUsefulAction}`,
        riskLead,
      ]
        .filter(Boolean)
        .join(" ");

  return {
    answer,
    action: { type: "none" } as AssistantAction,
    flowSuggested:
      args.activeFlowType && args.existingData
        ? {
            type: args.activeFlowType,
            data: args.existingData,
          }
        : undefined,
    reason: pendingQuestion
      ? `client_operational_snapshot_${motionState}_pending_question`
      : `client_operational_snapshot_${motionState}_next_action`,
  };
}

function buildClientOperationalLaneBias(args: {
  recentTurn?: {
    currentIntent?: string;
    currentPriority?: string;
    lastMicroGoal?: string;
    lastRecommendedNextStep?: string;
    lastModuleKey?: string;
    lastPageKey?: string;
  } | null;
  uiContext?: AssistantUiContext | null;
  userMessage: string;
  currentLane: string;
  operationalSituationalQuestion: boolean;
  shouldPreferOperationalReply: boolean;
  isReservationIntentNow: boolean;
  taskStateLaneActive: boolean;
  lightOperationalLaneActive: boolean;
  hasClientContinuityPromptBlock: boolean;
}) {
  if (
    args.isReservationIntentNow ||
    args.taskStateLaneActive ||
    args.lightOperationalLaneActive ||
    !args.hasClientContinuityPromptBlock
  ) {
    return null;
  }

  if (
    args.currentLane !== "docs_help_reply" &&
    args.currentLane !== "llm_general_reply"
  ) {
    return null;
  }

  const recentTurn = args.recentTurn;
  if (!recentTurn || typeof recentTurn !== "object") return null;

  const continuityAnchorCount = [
    recentTurn.currentPriority,
    recentTurn.currentIntent,
    recentTurn.lastMicroGoal,
    recentTurn.lastRecommendedNextStep,
  ]
    .map((item) => String(item || "").trim())
    .filter(Boolean).length;

  if (continuityAnchorCount < 2 && !String(recentTurn.currentPriority || "").trim()) {
    return null;
  }

  const currentDomain = inferClientContinuityDomain({
    pageKey: args.uiContext?.pageKey || null,
    moduleKey: args.uiContext?.moduleKey || null,
  });
  const previousDomain = inferClientContinuityDomain({
    pageKey: recentTurn.lastPageKey || null,
    moduleKey: recentTurn.lastModuleKey || null,
  });
  const followUpLike = isClientContinuityFollowUpMessage(args.userMessage);
  const crossDomainShift =
    currentDomain !== "generic" &&
    previousDomain !== "generic" &&
    currentDomain !== previousDomain;
  const uiMayDistractFromThread =
    currentDomain === "docs" ||
    currentDomain === "analytics" ||
    currentDomain === "generic";

  const shouldBias =
    args.operationalSituationalQuestion ||
    args.shouldPreferOperationalReply ||
    (followUpLike && uiMayDistractFromThread) ||
    (followUpLike && crossDomainShift);

  if (!shouldBias) return null;

  const reason =
    followUpLike && crossDomainShift
      ? "client_operational_continuity_bias_cross_module_followup"
      : followUpLike && uiMayDistractFromThread
        ? "client_operational_continuity_bias_against_ui_drift"
        : "client_operational_continuity_bias_against_docs_fallback";

  return {
    preferredLane: "local_operational_reply" as const,
    reason,
    currentDomain,
    previousDomain,
  };
}

// ============================================================
// AREE REALI DA SUPABASE (tenant-aware)
// ============================================================

interface AreaFromDB {
  id: string;
  name: string;
  max_tables: number | null;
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

type ReservationCriticalField =
  | "name"
  | "phone"
  | "date"
  | "time"
  | "pax"
  | "area";

type ReservationEssentialField =
  | "name"
  | "phone"
  | "date"
  | "time"
  | "pax";

type ReservationFieldState = "ok" | "missing" | "ambiguous" | "invalid";

type AreaNormalizationConfidence = "high" | "medium" | "low" | "none";

type AreaNormalizationResult = {
  raw: string | null;
  canonical: string | null;
  areaId: string | null;
  confidence: AreaNormalizationConfidence;
  state: ReservationFieldState;
  reason: string;
  availableAreas: string[];
  matchedCandidates: string[];
};

type ReservationDraftHardeningResult = {
  normalizedPatch: Record<string, any>;
  fieldStates: Record<ReservationCriticalField, ReservationFieldState>;
  missingFields: ReservationEssentialField[];
  ambiguousFields: ReservationEssentialField[];
  invalidFields: ReservationEssentialField[];
  canPatchFlow: boolean;
  readyForConfirmation: boolean;
  area: AreaNormalizationResult;
};

function normalizeLookupText(input: unknown): string {
  return String(input || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function compactLookupText(input: unknown): string {
  return normalizeLookupText(input).replace(/\s+/g, "");
}

function plusLocalDays(base: Date, days: number) {
  const d = new Date(base);
  d.setDate(d.getDate() + days);
  return d;
}

function normalizeReservationName(input: unknown): string | null {
  const value = String(input || "").replace(/\s+/g, " ").trim();
  if (!value) return null;
  if (value.length < 2) return null;
  return value.slice(0, 120);
}

function normalizeReservationPhone(input: unknown): string | null {
  const raw = String(input || "").trim();
  if (!raw) return null;

  const cleaned = raw.replace(/[^\d+]/g, "");
  const plusPrefixed = cleaned.startsWith("+");
  const digits = cleaned.replace(/[^\d]/g, "");

  if (digits.length < 6 || digits.length > 15) return null;

  return plusPrefixed ? `+${digits}` : digits;
}

function normalizeReservationDate(input: unknown): string | null {
  const raw = String(input || "").trim().toLowerCase();
  if (!raw) return null;

  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;

  const slashMatch = raw.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/);
  if (slashMatch) {
    const dd = Number(slashMatch[1]);
    const mm = Number(slashMatch[2]);
    let yy = Number(slashMatch[3]);

    if (yy < 100) yy += 2000;

    if (
      dd >= 1 &&
      dd <= 31 &&
      mm >= 1 &&
      mm <= 12 &&
      yy >= 2024 &&
      yy <= 2100
    ) {
      return `${yy}-${String(mm).padStart(2, "0")}-${String(dd).padStart(2, "0")}`;
    }
  }

  const today = new Date();
  const todayIso = getLocalISODate(today);

  if (raw === "oggi") return todayIso;
  if (raw === "domani") return getLocalISODate(plusLocalDays(today, 1));
  if (raw === "dopodomani") return getLocalISODate(plusLocalDays(today, 2));

  return null;
}

function normalizeReservationTime(input: unknown): string | null {
  const raw = String(input || "").trim().toLowerCase();
  if (!raw) return null;

  const hhmm = raw.match(/^(\d{1,2})[:.](\d{2})$/);
  if (hhmm) {
    const hh = Number(hhmm[1]);
    const mm = Number(hhmm[2]);
    if (hh >= 0 && hh <= 23 && mm >= 0 && mm <= 59) {
      return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
    }
    return null;
  }

  if (/^\d{1,2}$/.test(raw)) {
    const hh = Number(raw);
    if (hh >= 0 && hh <= 23) {
      return `${String(hh).padStart(2, "0")}:00`;
    }
  }

  return null;
}

function normalizeReservationPax(input: unknown): number | null {
  if (typeof input === "number" && Number.isFinite(input)) {
    const n = Math.round(input);
    return n > 0 && n <= 100 ? n : null;
  }

  const raw = String(input || "").trim();
  if (!raw) return null;

  if (/^\d+$/.test(raw)) {
    const n = Number(raw);
    return n > 0 && n <= 100 ? n : null;
  }

  if (/^\d+(\s*\+\s*\d+)+$/.test(raw)) {
    const total = raw
      .split("+")
      .map((x) => Number(String(x).trim()))
      .filter((x) => Number.isFinite(x))
      .reduce((sum, x) => sum + x, 0);

    return total > 0 && total <= 100 ? total : null;
  }

  return null;
}

function looksLikeUuid(value: unknown) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    String(value || "").trim(),
  );
}

function isCustomerFacingAreaName(name: unknown) {
  const v = String(name || "").trim().toLowerCase();

  if (!v) return false;

  const blocked = [
    "cucina",
    "direzione",
    "office",
    "magazzino",
    "backoffice",
    "back office",
    "ufficio",
    "staff",
    "spogliatoio",
    "lavaggio",
    "dispensa",
  ];

  return !blocked.some((x) => v.includes(x));
}

function getCustomerFacingAreaNames(areas: AreaFromDB[]) {
  return areas
    .map((a) => String(a.name || "").trim())
    .filter(Boolean)
    .filter((name) => isCustomerFacingAreaName(name));
}

function buildTenantAreaAliasEntries(areas: AreaFromDB[]) {
  const byAlias = new Map<
    string,
    Array<{
      id: string;
      name: string;
      confidence: AreaNormalizationConfidence;
    }>
  >();

  const addAlias = (
    alias: string,
    area: AreaFromDB,
    confidence: AreaNormalizationConfidence,
  ) => {
    const key = compactLookupText(alias);
    if (!key) return;

    const bucket = byAlias.get(key) || [];
    bucket.push({ id: area.id, name: area.name, confidence });
    byAlias.set(key, bucket);
  };

  for (const area of areas) {
    const name = String(area.name || "").trim();
    if (!name) continue;

    const normalized = normalizeLookupText(name);
    const compact = compactLookupText(name);
    const tokens = normalized.split(" ").filter(Boolean);

    addAlias(name, area, "high");
    addAlias(normalized, area, "high");
    addAlias(compact, area, "high");

    for (const token of tokens) {
      if (token.length >= 3) {
        addAlias(token, area, token.length >= 5 ? "medium" : "low");
      }
    }

    for (let i = 0; i < tokens.length - 1; i += 1) {
      const pair = `${tokens[i]} ${tokens[i + 1]}`.trim();
      if (pair) {
        addAlias(pair, area, "medium");
      }
    }
  }

  return byAlias;
}

function normalizeReservationAreaTenantAware(
  rawArea: unknown,
  areas: AreaFromDB[],
): AreaNormalizationResult {
  const raw = String(rawArea || "").trim();
  const availableAreas = getCustomerFacingAreaNames(areas);

  if (!raw) {
    return {
      raw: null,
      canonical: null,
      areaId: null,
      confidence: "none",
      state: "missing",
      reason: "area_missing",
      availableAreas,
      matchedCandidates: [],
    };
  }

  if (looksLikeUuid(raw)) {
    const direct = areas.find((a) => a.id === raw);
    if (direct && isCustomerFacingAreaName(direct.name)) {
      return {
        raw: direct.name,
        canonical: direct.name,
        areaId: direct.id,
        confidence: "high",
        state: "ok",
        reason: "area_id_match",
        availableAreas,
        matchedCandidates: [direct.name],
      };
    }

    return {
      raw: null,
      canonical: null,
      areaId: null,
      confidence: "none",
      state: "invalid",
      reason: "internal_area_id_not_display_safe",
      availableAreas,
      matchedCandidates: [],
    };
  }

  if (!areas.length) {
    return {
      raw,
      canonical: null,
      areaId: null,
      confidence: "none",
      state: "invalid",
      reason: "no_tenant_areas_configured",
      availableAreas,
      matchedCandidates: [],
    };
  }

  const customerFacingAreas = areas.filter((a) => isCustomerFacingAreaName(a.name));
  const aliasMap = buildTenantAreaAliasEntries(customerFacingAreas);
  const compactRaw = compactLookupText(raw);
  const exact = aliasMap.get(compactRaw) || [];

  const exactUniqueNames = Array.from(new Set(exact.map((x) => x.name)));

  if (exactUniqueNames.length === 1) {
    const winner = exact[0];
    const bestConfidence = exact.some((x) => x.confidence === "high")
      ? "high"
      : "medium";

    return {
      raw,
      canonical: winner.name,
      areaId: winner.id,
      confidence: bestConfidence,
      state: bestConfidence === "high" ? "ok" : "ambiguous",
      reason: bestConfidence === "high" ? "exact_alias_match" : "weak_alias_match",
      availableAreas,
      matchedCandidates: exactUniqueNames,
    };
  }

  if (exactUniqueNames.length > 1) {
    return {
      raw,
      canonical: null,
      areaId: null,
      confidence: "low",
      state: "ambiguous",
      reason: "multiple_alias_matches",
      availableAreas,
      matchedCandidates: exactUniqueNames,
    };
  }

  const containsMatches = customerFacingAreas.filter((area) => {
    const areaCompact = compactLookupText(area.name);
    return (
      compactRaw.length >= 4 &&
      (areaCompact.includes(compactRaw) || compactRaw.includes(areaCompact))
    );
  });

  const containsUniqueNames = Array.from(
    new Set(containsMatches.map((x) => x.name)),
  );

  if (containsUniqueNames.length === 1) {
    const winner = containsMatches[0];
    return {
      raw,
      canonical: winner.name,
      areaId: winner.id,
      confidence: "medium",
      state: "ambiguous",
      reason: "contains_match_only",
      availableAreas,
      matchedCandidates: containsUniqueNames,
    };
  }

  if (containsUniqueNames.length > 1) {
    return {
      raw,
      canonical: null,
      areaId: null,
      confidence: "low",
      state: "ambiguous",
      reason: "multiple_contains_matches",
      availableAreas,
      matchedCandidates: containsUniqueNames,
    };
  }

  return {
    raw,
    canonical: null,
    areaId: null,
    confidence: "none",
    state: "invalid",
    reason: "area_not_found_in_tenant_config",
    availableAreas,
    matchedCandidates: [],
  };
}

function hardenReservationDraftPatch(args: {
  draft: Record<string, any>;
  areas: AreaFromDB[];
}): ReservationDraftHardeningResult {
  const draft = args.draft || {};
  const areas = args.areas || [];

  const normalizedName = normalizeReservationName(draft.name);
  const normalizedPhone = normalizeReservationPhone(draft.phone);
  const normalizedDate = normalizeReservationDate(draft.date);
  const normalizedTime = normalizeReservationTime(draft.time);
  const normalizedPax = normalizeReservationPax(
    draft.pax ?? draft.guests ?? draft.people,
  );
  const normalizedAdults = normalizeReservationPax(draft.adults);
  const normalizedChildren = normalizeReservationPax(draft.children);

  const area = normalizeReservationAreaTenantAware(draft.area, areas);

  const normalizedPatch: Record<string, any> = {
    ...draft,
  };

  if (normalizedName) normalizedPatch.name = normalizedName;
  else delete normalizedPatch.name;

  if (normalizedPhone) normalizedPatch.phone = normalizedPhone;
  else delete normalizedPatch.phone;

  if (normalizedDate) normalizedPatch.date = normalizedDate;
  else delete normalizedPatch.date;

  if (normalizedTime) normalizedPatch.time = normalizedTime;
  else delete normalizedPatch.time;

  if (typeof normalizedPax === "number") normalizedPatch.pax = normalizedPax;
  else delete normalizedPatch.pax;

  if (typeof normalizedAdults === "number") normalizedPatch.adults = normalizedAdults;
  else delete normalizedPatch.adults;

  if (typeof normalizedChildren === "number") {
    normalizedPatch.children = normalizedChildren;
  } else {
    delete normalizedPatch.children;
  }

  if (area.state === "ok" && area.areaId) {
    normalizedPatch.area = area.areaId;
  } else {
    delete normalizedPatch.area;
  }

  if (draft.notes != null) {
    const note = String(draft.notes).trim().slice(0, 1000);
    if (note) normalizedPatch.notes = note;
    else delete normalizedPatch.notes;
  }

  const fieldStates: Record<ReservationCriticalField, ReservationFieldState> = {
    name: normalizedName
      ? "ok"
      : String(draft.name || "").trim()
        ? "invalid"
        : "missing",
    phone: normalizedPhone
      ? "ok"
      : String(draft.phone || "").trim()
        ? "invalid"
        : "missing",
    date: normalizedDate
      ? "ok"
      : String(draft.date || "").trim()
        ? "invalid"
        : "missing",
    time: normalizedTime
      ? "ok"
      : String(draft.time || "").trim()
        ? "invalid"
        : "missing",
    pax:
      typeof normalizedPax === "number"
        ? "ok"
        : String(draft.pax ?? "").trim()
          ? "invalid"
          : "missing",
    area: area.state,
  };

  const essentialFields: ReservationEssentialField[] = [
    "name",
    "phone",
    "date",
    "time",
    "pax",
  ];

  const missingFields = essentialFields.filter(
    (field) => fieldStates[field] === "missing",
  );

  const ambiguousFields = essentialFields.filter(
    (field) => fieldStates[field] === "ambiguous",
  );

  const invalidFields = essentialFields.filter(
    (field) => fieldStates[field] === "invalid",
  );

  const canPatchFlow = true;

  const readyForConfirmation =
    missingFields.length === 0 &&
    ambiguousFields.length === 0 &&
    invalidFields.length === 0;

  return {
    normalizedPatch,
    fieldStates,
    missingFields,
    ambiguousFields,
    invalidFields,
    canPatchFlow,
    readyForConfirmation,
    area,
  };
}

function pickPrimaryReservationClarificationField(
  result: ReservationDraftHardeningResult,
): ReservationEssentialField | null {
  const priorityOrder: ReservationEssentialField[] = [
    "date",
    "time",
    "name",
    "phone",
    "pax",
  ];

  const blocking = new Set<ReservationEssentialField>([
    ...result.invalidFields,
    ...result.ambiguousFields,
    ...result.missingFields,
  ]);

  for (const field of priorityOrder) {
    if (blocking.has(field)) return field;
  }

  return null;
}

function buildReservationClarificationLead(
  field: ReservationEssentialField | null,
  state?: ReservationFieldState,
): string {
  if (!field) {
    return "Per registrarla bene mi serve ancora un dettaglio essenziale.";
  }

  if (state === "invalid" || state === "ambiguous") {
    switch (field) {
      case "date":
        return "La data non mi torna ancora in modo abbastanza affidabile.";
      case "time":
        return "L'orario non mi torna ancora in modo abbastanza affidabile.";
      case "name":
        return "Il nome cliente non mi torna ancora in modo abbastanza affidabile.";
      case "phone":
        return "Il telefono non mi torna ancora in modo abbastanza affidabile.";
      case "pax":
        return "Il numero pax non mi torna ancora in modo abbastanza affidabile.";
      default:
        return "C'è un dato essenziale da sistemare meglio.";
    }
  }

  switch (field) {
    case "date":
      return "Per proseguire mi serve solo il giorno.";
    case "time":
      return "Per proseguire mi serve solo l'orario.";
    case "name":
      return "Per proseguire mi serve solo il nome cliente.";
    case "phone":
      return "Per proseguire mi serve solo il telefono.";
    case "pax":
      return "Per proseguire mi serve solo il numero pax.";
    default:
      return "Per proseguire mi serve solo un ultimo dato essenziale.";
  }
}

function buildReservationSingleFieldQuestion(
  field: ReservationEssentialField | null,
  state?: ReservationFieldState,
): string {
  if (!field) {
    return "Dimmi solo il dato da completare o correggere e proseguo.";
  }

  const needsCorrection = state === "invalid" || state === "ambiguous";

  switch (field) {
    case "date":
      return "Dimmi solo per quale giorno la vuoi.";
    case "time":
      return "Dimmi solo l'orario.";
    case "name":
      return needsCorrection
        ? "Dimmi solo il nome cliente corretto."
        : "Dimmi solo il nome cliente.";
    case "phone":
      return needsCorrection
        ? "Dimmi solo il numero corretto."
        : "Dimmi solo il numero di telefono.";
    case "pax":
      return "Dimmi solo quante persone sono.";
    default:
      return "Dimmi solo il dato da completare o correggere e proseguo.";
  }
}

function buildReservationHardeningAnswer(args: {
  result: ReservationDraftHardeningResult;
}): string {
  const { result } = args;
  const patch = result.normalizedPatch;

  const safePatchArea =
    typeof patch.area === "string" && !looksLikeUuid(patch.area) ? patch.area : null;

  const displayArea = result.area.canonical || safePatchArea || "—";

  const summaryLines = [
    `- Nome: ${patch.name || "—"}`,
    `- Telefono: ${patch.phone || "—"}`,
    `- Data: ${patch.date || "—"}`,
    `- Ora: ${patch.time || "—"}`,
    `- Pax: ${patch.pax ?? "—"}`,
    `- Area: ${displayArea}`,
  ];

  if (patch.notes) {
    summaryLines.push(`- Note: ${patch.notes}`);
  }

  if (!result.readyForConfirmation) {
    const primaryField = pickPrimaryReservationClarificationField(result);
    const primaryState = primaryField ? result.fieldStates[primaryField] : undefined;

    const lines: string[] = [
      buildReservationClarificationLead(primaryField, primaryState),
      "",
      "Quello che ho capito finora:",
      ...summaryLines,
    ];

    if (
      result.area.state !== "ok" &&
      result.area.raw &&
      !looksLikeUuid(result.area.raw) &&
      result.area.availableAreas.length
    ) {
      lines.push("");
      lines.push(`Area non confermata: "${result.area.raw}". Per ora non la uso come certa.`);
      lines.push(`Aree disponibili: ${result.area.availableAreas.join(", ")}.`);
    }

    lines.push("");
    lines.push(buildReservationSingleFieldQuestion(primaryField, primaryState));

    return lines.join("\n");
  }

  return [
    "Ho preparato una bozza prenotazione coerente.",
    "",
    "Riepilogo operativo:",
    ...summaryLines,
    "",
    "Nota importante: da questo passaggio ho costruito una bozza affidabile, ma non la tratto come prenotazione registrata finché non entra nel salvataggio reale del flusso.",
  ].join("\n");
}

function isPlainObject(value: unknown): value is Record<string, any> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function stripUndefinedDeep<T extends Record<string, any>>(
  obj: T | null | undefined,
) {
  const out: Record<string, any> = {};

  for (const [key, value] of Object.entries(obj || {})) {
    if (value === undefined) continue;

    if (value && typeof value === "object" && !Array.isArray(value)) {
      const nested = stripUndefinedDeep(value as Record<string, any>);
      out[key] = nested;
      continue;
    }

    out[key] = value;
  }

  return out as T;
}

function cleanReservationMergePatch<T extends Record<string, any>>(
  obj: T | null | undefined,
): Partial<T> {
  const out: Record<string, any> = {};

  for (const [key, rawValue] of Object.entries(obj || {})) {
    if (rawValue === undefined || rawValue === null) continue;

    if (typeof rawValue === "string") {
      const trimmed = rawValue.trim();
      if (!trimmed) continue;
      out[key] = trimmed;
      continue;
    }

    if (Array.isArray(rawValue)) {
      if (!rawValue.length) continue;
      out[key] = rawValue;
      continue;
    }

    if (isPlainObject(rawValue)) {
      const nested = cleanReservationMergePatch(rawValue);
      if (!Object.keys(nested).length) continue;
      out[key] = nested;
      continue;
    }

    out[key] = rawValue;
  }

  return out as Partial<T>;
}

function hasMeaningfulReservationValue(value: unknown): boolean {
  if (value === undefined || value === null) return false;

  if (typeof value === "string") {
    return value.trim().length > 0;
  }

  if (Array.isArray(value)) {
    return value.length > 0;
  }

  if (isPlainObject(value)) {
    return Object.keys(cleanReservationMergePatch(value)).length > 0;
  }

  return true;
}

function mergeReservationDraftSafe(
  parts: Array<Record<string, any> | null | undefined>,
) {
  const merged: Record<string, any> = {};

  for (const part of parts) {
    const cleanedPart = cleanReservationMergePatch(
      stripUndefinedDeep((part || {}) as Record<string, any>),
    );

    for (const [key, value] of Object.entries(cleanedPart)) {
      if (!hasMeaningfulReservationValue(value)) continue;
      merged[key] = value;
    }
  }

  return merged;
}

function hasMeaningfulReservationPatchObject(value: unknown): boolean {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;

  return (
    Object.keys(
      cleanReservationMergePatch(value as Record<string, any>),
    ).length > 0
  );
}

function isReservationFlowCandidate(
  parsed: ParsedIntent,
  modelJson: ModelPlannedReply,
) {
  const parsedType = String(parsed?.type || "").trim().toLowerCase();
  const hasParsedDraft = hasMeaningfulReservationPatchObject(
    parsed?.reservationDraft,
  );
  const hasModelDraftPatch = hasMeaningfulReservationPatchObject(
    modelJson?.reservationDraftPatch,
  );
  const modelFlowType = String(modelJson?.flow?.type || "")
    .trim()
    .toLowerCase();

  if (parsedType === "help" || parsedType === "smalltalk") {
    return hasParsedDraft || hasModelDraftPatch;
  }

  if (
    parsedType === "create_reservation" ||
    parsedType === "modify_reservation"
  ) {
    return true;
  }

  if (hasParsedDraft || hasModelDraftPatch) {
    return true;
  }

  if (
    (modelFlowType === "create_reservation" ||
      modelFlowType === "modify_reservation") &&
    (hasParsedDraft || hasModelDraftPatch)
  ) {
    return true;
  }

  return false;
}

// ============================================================
// RISPOSTE BASE SENZA LLM
// ============================================================

function answerWithoutLLM(parsed: ParsedIntent): AssistantReply | null {
  const parsedType = String(parsed?.type || "").trim().toLowerCase();

  if (parsedType === "help") {
    const answer = [
      "Posso darti una mano sulla gestione del locale in modo pratico e veloce.",
      "",
      "Richieste utili:",
      '• "oggi" → lettura operativa della giornata',
      '• "domani 20:30 ristorante 4 pax a nome Luca 333..." → preparo la prenotazione',
      '• "/tavoli" → apro la gestione tavoli',
      '• "inizio servizio" → apro l’apertura del turno',
      '• "passaggio consegne" → ti porto nel punto giusto per chiudere bene il turno',
      '• "ordini di servizio reparti" → apro il lavoro dei reparti',
    ].join("\n");

    return buildReply(answer, { type: "none" }, { intent: parsed });
  }

  if (parsedType === "smalltalk") {
    return buildReply(
      "Ciao. Dimmi pure se vuoi controllare la giornata, preparare una prenotazione, sistemare i tavoli, aprire il turno o chiudere il servizio.",
      { type: "none" },
      { intent: parsed },
    );
  }

  return null;
}

function buildContextAwareAdvancedMotorFailureAnswer(args: {
  userMessage: string;
  parsed: ParsedIntent;
  uiContext?: AssistantUiContext | null;
  docsContextText?: string;
}): string {
  const userMessage = String(args.userMessage || "").trim().toLowerCase();
  const uiContext = sanitizeUiContext(args.uiContext ?? null);

  const moduleKey = String(uiContext?.moduleKey || "").trim().toLowerCase();
  const pageKey = String(uiContext?.pageKey || "").trim().toLowerCase();
  const pathname = String(uiContext?.pathname || "").trim().toLowerCase();
  const source = String(uiContext?.source || "").trim().toLowerCase();

  const onHaccp =
    moduleKey === "haccp" ||
    pageKey === "haccp" ||
    pathname.includes("/admin/haccp");

  const onServiceStart =
    moduleKey === "service_start" ||
    pageKey === "service_start" ||
    pathname.includes("/admin/service/start");

  const onServiceEnd =
    moduleKey === "service_end" ||
    pageKey === "service_end" ||
    pathname.includes("/admin/service/end");

  const onDirector =
    moduleKey === "director" ||
    pageKey === "director" ||
    pathname.includes("/admin/director");

  const onCockpit =
    moduleKey === "cockpit_live" ||
    pageKey === "cockpit_live" ||
    pathname.includes("/admin/cockpit-live");

  const onDocs =
    moduleKey === "docs" ||
    pageKey === "docs" ||
    pathname.includes("/admin/docs") ||
    source === "docs";

  if (onHaccp) {
    if (
      userMessage.includes("manca") ||
      userMessage.includes("mancanti") ||
      userMessage.includes("cosa manca")
    ) {
      return [
        "In questo momento Nora non riesce a usare il motore avanzato, ma ti aiuto con la pagina HACCP aperta.",
        "",
        "1. Guarda prima il riquadro **Mancanti** nel quadro del giorno.",
        "2. Controlla poi il **Percorso HACCP** per vedere quali fasi risultano ancora incomplete.",
        "3. Apri la **fase attiva** per capire cosa richiede intervento subito.",
        "",
        "Cosa controllare:",
        "• registrazioni del giorno",
        "• elementi mancanti",
        "• fasi ancora aperte o incomplete",
      ].join("\n");
    }

    if (
      userMessage.includes("fuori range") ||
      userMessage.includes("asset") ||
      userMessage.includes("temperature")
    ) {
      return [
        "In questo momento Nora non riesce a usare il motore avanzato, ma ti aiuto con la pagina HACCP aperta.",
        "",
        "1. Vai alla fase **Temperature** nel percorso HACCP del giorno.",
        "2. Controlla il riepilogo del giorno per vedere se ci sono anomalie o punti da verificare.",
        "3. Se la pagina mostra asset attivi e stato rapido, usa quei blocchi per individuare subito dove serve intervento.",
        "",
        "Cosa controllare:",
        "• registrazioni mancanti",
        "• asset con anomalie o fuori attenzione",
        "• fase Temperature aperta ma incompleta",
      ].join("\n");
    }

    if (userMessage.includes("fase attiva") || userMessage.includes("1/7")) {
      return [
        "In questa pagina **Fase attiva 1/7** indica che sei nella prima fase del percorso HACCP del giorno.",
        "",
        "1. Il contatore 1/7 ti dice a che punto sei nel flusso HACCP della giornata.",
        "2. In questo momento la fase aperta è **Stato del giorno**.",
        "3. Le altre fasi del percorso, come Temperature e Checklist, vengono dopo e si completano una alla volta.",
        "",
        "Cosa controllare:",
        "• nome della fase attiva",
        "• stato della fase",
        "• avanzamento del percorso HACCP",
      ].join("\n");
    }

    if (
      userMessage.includes("inizio servizio") ||
      userMessage.includes("bridge") ||
      userMessage.includes("passo rapidamente")
    ) {
      return [
        "Nella pagina HACCP puoi usare il blocco **Bridge operativo** per passare rapidamente al servizio.",
        "",
        "1. Cerca il riquadro con il collegamento rapido al servizio.",
        "2. Usa il pulsante **Inizio servizio** se devi aprire il flusso operativo collegato.",
        "3. Torna poi su HACCP per chiudere eventuali anomalie residue.",
        "",
        "Cosa controllare:",
        "• data lavoro corretta",
        "• fase attiva del percorso",
        "• eventuali mancanti prima di passare al servizio",
      ].join("\n");
    }

    return [
      "In questo momento Nora non riesce a usare il motore avanzato, ma ti aiuto con la pagina HACCP aperta.",
      "",
      "1. Parti dal quadro del giorno per capire cosa è già pronto.",
      "2. Guarda **Registrazioni**, **Mancanti** e **Fase attiva** nella parte alta.",
      "3. Usa il percorso HACCP per entrare nella fase che richiede davvero intervento.",
      "",
      "Cosa controllare:",
      "• stato del giorno",
      "• fasi incomplete",
      "• eventuali anomalie residue",
    ].join("\n");
  }

  if (onServiceStart) {
    return [
      "In questo momento Nora non riesce a usare il motore avanzato, ma sei nella pagina di Inizio servizio.",
      "",
      "1. Controlla prima il carico della giornata.",
      "2. Verifica squadra, tavoli e controlli collegati.",
      "3. Apri i blocchi operativi uno alla volta prima di confermare l’avvio.",
    ].join("\n");
  }

  if (onServiceEnd) {
    return [
      "In questo momento Nora non riesce a usare il motore avanzato, ma sei nella pagina di Fine servizio.",
      "",
      "1. Controlla cosa resta aperto.",
      "2. Chiudi note, consegne e controlli residui.",
      "3. Lascia il turno pulito per il passaggio successivo.",
    ].join("\n");
  }

  if (onDirector) {
    return [
      "In questo momento Nora non riesce a usare il motore avanzato, ma sei nella pagina Direttore.",
      "",
      "1. Parti dalle segnalazioni nuove o più urgenti.",
      "2. Controlla cosa richiede intervento subito e cosa può aspettare.",
      "3. Apri prima le schede che impattano il servizio in corso.",
    ].join("\n");
  }

  if (onCockpit) {
    return [
      "In questo momento Nora non riesce a usare il motore avanzato, ma sei nel **Centro di controllo**.",
      "",
      "1. Guarda le aree sotto pressione.",
      "2. Controlla tavoli, arrivi e punti critici del servizio.",
      "3. Usa il pannello laterale o i filtri per entrare subito nel punto operativo giusto.",
    ].join("\n");
  }

  if (onDocs && String(args.docsContextText || "").trim()) {
    return [
      "In questo momento Nora non riesce a usare il motore avanzato, ma hai già del contesto manuale collegato.",
      "",
      "1. Rileggi la sezione del manuale più vicina alla domanda.",
      "2. Controlla i passaggi operativi e i blocchi della schermata aperta.",
      "3. Se il punto non è ancora chiaro, ripeti la domanda in modo più specifico sul modulo aperto.",
    ].join("\n");
  }

  return [
    "In questo momento Nora non riesce a usare il motore avanzato.",
    "",
    "Posso comunque aiutarti con la schermata aperta:",
    `• modulo: ${uiContext?.moduleKey || "corrente"}`,
    `• percorso: ${uiContext?.pathname || "non disponibile"}`,
    "",
    "Riprova tra poco oppure usa uno dei comandi rapidi per entrare nel flusso giusto.",
  ].join("\n");
}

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
  const clientOperationalContinuityPromptBlock =
    buildClientOperationalContinuityPromptBlock(opts?.clientRecentTurn ?? null);
  const clientOperationalSnapshotPromptBlock =
    buildClientOperationalSnapshotPromptBlock(
      opts?.clientOperationalSnapshot ?? null,
    );

  let activeFlowAtStart = getActiveFlow(
    restaurantId ?? null,
    sessionId ?? null,
  );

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
    clientRecentTurn: opts?.clientRecentTurn ?? null,
    clientOperationalSnapshot: opts?.clientOperationalSnapshot ?? null,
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
    clientRecentTurn: opts?.clientRecentTurn ?? null,
    clientOperationalSnapshot: opts?.clientOperationalSnapshot ?? null,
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
  const taskStateDecisionBias = buildTaskStateDecisionBias({
    taskState: activeTaskState,
    detourShieldActive: taskStateDetourShieldActive,
    userMessage: normalizedUserMessage,
  });
  const taskStateContinuationBias = buildTaskStateContinuationBias({
    taskState: activeTaskState,
    detourShieldActive: taskStateDetourShieldActive,
  });

  conversationState.lastUserMessage = normalizedUserMessage;
  conversationState.lastUpdated = new Date().toISOString();

  const rid = restaurantId || (conversationState as any).restaurant_id || null;
  const sid = sessionId || (conversationState as any).session_id || null;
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
  const taskAgendaDecision = detectTaskAgendaDecision({
    userMessage: normalizedUserMessage,
    activeFlow: activeFlowAtStart,
    uiContext,
    clientRecentTurn: opts?.clientRecentTurn ?? null,
    clientOperationalSnapshot: opts?.clientOperationalSnapshot ?? null,
  });

  if (taskAgendaDecision.detected && taskAgendaDecision.answer && taskAgendaDecision.agenda) {
    const reply = buildReply(taskAgendaDecision.answer, taskAgendaDecision.action || { type: "none" }, {
      intent: parsed,
      restaurantId,
      sessionId,
      uiContext: compactUiContextForMeta(uiContext),
      flowSuggested: buildTaskAgendaFlowSuggested({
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
      }),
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

      return {
        reply,
        parsedIntent: parsed,
        usedLLM: false,
        rawModelResponse: null,
      };
    }
  }

  if (
    responseStrategy.kind === "guided_question" ||
    responseStrategy.kind === "guided_menu" ||
    responseStrategy.kind === "repair_reply" ||
    responseStrategy.kind === "local_howto"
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

  const taskStateContinuationDecision = buildTaskStateContinuationDecision({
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
      snapshot: opts?.clientOperationalSnapshot ?? null,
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

    return {
      reply,
      parsedIntent: parsed,
      usedLLM: false,
      rawModelResponse: null,
    };
  }

  const cheap = answerWithoutLLM(parsed);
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

    return {
      reply: cheapWithContext,
      parsedIntent: parsed,
      usedLLM: false,
    };
  }

  if (targetedOperationalClarification.shouldClarify) {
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

    return {
      reply: clarificationReply,
      parsedIntent: parsed,
      usedLLM: false,
      rawModelResponse: null,
    };
  }

  const isReservationIntentNow =
    brainDecision.lane === "reservation" ||
    isReservationIntentForDeterministicRouting(
      parsed,
      normalizedUserMessage,
    );

  if (
    !isReservationIntentNow &&
    operationalDecision.mode === "operational_fallback" &&
    !shouldPreferOperationalReplyFromBrain &&
    !lightOperationalFollowUpContext?.shouldForceContinuity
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
      return { reply: r, parsedIntent: parsed, usedLLM: false };
    }

    const msg = `📍 **${similar}**\n\nPer numeri aggiornati su coperti, tavoli occupati e pressione oraria ti consiglio di chiedere: **"situazione oggi"**.`;
    const r = buildReply(msg, { type: "none" }, {
      uiContext: compactUiContextForMeta(uiContext),
      interlocutor: interlocutorMeta,
      interlocutorMemoryBias: interlocutorAdaptation.recentMemoryBias,
    });
    return { reply: r, parsedIntent: parsed, usedLLM: false };
  }

  if (!GROQ_API_KEY) {
    const msg = isReservationIntentNow
      ? "Procedo con la prenotazione in modalità operativa locale."
      : "Il motore avanzato di Nora non è configurato. Posso comunque aiutarti con lettura della schermata, funzioni base e passaggi rapidi.";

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
      },
    );

    notificationManager.addAlert(
      "warning",
      "Motore avanzato Nora non configurato",
      "Configura GROQ_API_KEY o un provider equivalente per abilitare il motore avanzato, mantenendo i flow locali già operativi.",
    );

    await safeLogInteraction(
      normalizedUserMessage,
      reply.answer,
      {
        source: "groq_brain",
        usedLLM: false,
        parsedIntent: parsed,
        missingGroqKey: true,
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

  const restaurantStandardsContext: RestaurantStandardsContext =
    buildRestaurantStandardsContext({
      restaurantId,
      docsSources: unified.docsSources ?? [],
      maxSources: 4,
      maxChars: 1500,
    });

  const restaurantStandardsMeta = buildRestaurantStandardsMeta(
    restaurantStandardsContext,
  );

  const rightHemispherePromptOptions = buildRightHemispherePromptOptions({
    restaurantStandardsContext,
    interlocutorAdaptation,
  });
  const hospitalityCanonPromptBlock =
    rightHemispherePromptOptions.hospitalityCanonPromptBlock;

  if (unified.operationalSignals) {
    brainDecision = decideNoraBrainDecision({
      parsed,
      userMessage: normalizedUserMessage,
      uiContext,
      activeFlowType: activeFlowAtStart?.type || null,
      operationalSignals: unified.operationalSignals,
      clientRecentTurn: opts?.clientRecentTurn ?? null,
      clientOperationalSnapshot: opts?.clientOperationalSnapshot ?? null,
    });
    operationalSituationalQuestion =
      brainDecision.operationalSituationalQuestion;
  }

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
    recentTurn: opts?.clientRecentTurn ?? null,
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

  const contextPhaseLatencyMs = elapsedMs(contextPhaseStartedAt);

  const systemPrompt = buildSystemPromptForGroq();
  const selectedProvider: TutorContextMeta["selectedProvider"] = "groq";
  const selectedModel = DEFAULT_GROQ_CHAT_MODEL;

  const shouldDeEmphasizeDocsForLightOperationalFollowUp =
    !!lightOperationalFollowUpContext?.shouldForceContinuity ||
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
    restaurantStandardsContext,
    interlocutorAdaptation,
  });

  const lightOperationalContinuationPromptBlock =
    buildLightOperationalContinuationPromptBlock({
      laneBias: lightOperationalLaneBias,
    });

  const targetedOperationalClarificationPromptBlock =
    targetedOperationalClarification.promptBlock || "";

  const promptRagPayload = [
    unified.responseLanePromptDirective,
    buildMemoryContinuityPromptBlock(
      unified.responseLaneDecision.lane,
      unified.memoryContextItems,
    ),
    clientOperationalContinuityPromptBlock,
    clientOperationalSnapshotPromptBlock,
    lightOperationalFollowUpContext?.promptBlock || "",
    targetedOperationalClarificationPromptBlock,
    clarificationContinuationBias.promptBlock,
    taskStateDecisionBias?.promptBlock || "",
    taskStateContinuationBias?.promptBlock || "",
    lightOperationalContinuationPromptBlock,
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
    },
  );

  let modelContent: string;
  let modelJson: ModelPlannedReply;

  try {
    const completion = await callGroqChat(
      [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      { temperature: 0.35, model: selectedModel },
    );

    modelContent = completion.choices?.[0]?.message?.content || "";
    modelJson = safeParseModelReply(modelContent);
  } catch (err: any) {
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
                restaurantStandardsUsed: restaurantStandardsContext.hasStandards,
        restaurantStandards: restaurantStandardsMeta,
        hospitalityCanonUsed: !!hospitalityCanonPromptBlock,
        hospitalityCanonSummary: hospitalityCanonPromptBlock?.summary || null,
        directorContextUsed: unified.directorContextUsed,
        directorContextDate: unified.directorContextDate,
        directorContext: compactDirectorContextForMeta(unified.directorSnapshot),
        memoryContextUsed: unified.memoryContextUsed,
        memoryContextCount: unified.memoryContextItems.length,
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
      "Errore motore avanzato Nora",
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
                restaurant_standards_used: restaurantStandardsContext.hasStandards,
        restaurant_standards: restaurantStandardsMeta,
        director_context_used: unified.directorContextUsed,
        director_context_date: unified.directorContextDate,
        director_context: compactDirectorContextForMeta(unified.directorSnapshot),
        memory_context_used: unified.memoryContextUsed,
        memory_context_count: unified.memoryContextItems.length,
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
    clientOperationalContinuityUsed: !!clientOperationalContinuityPromptBlock,
    clientOperationalContinuityPriority:
      opts?.clientRecentTurn?.currentPriority || null,
    clientOperationalContinuityIntent:
      opts?.clientRecentTurn?.currentIntent || null,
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
    docsAssistUsed: unified.docsUsed,
    docsAssistSources: unified.docsSources,
        restaurantStandardsUsed: restaurantStandardsContext.hasStandards,
    restaurantStandards: restaurantStandardsMeta,
    hospitalityCanonUsed: !!hospitalityCanonPromptBlock,
    hospitalityCanonSummary: hospitalityCanonPromptBlock?.summary || null,
    directorContextUsed: unified.directorContextUsed,
    directorContextDate: unified.directorContextDate,
    memoryContextUsed: unified.memoryContextUsed,
    memoryContextCount: unified.memoryContextItems.length,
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
      clientOperationalSnapshot: opts?.clientOperationalSnapshot ?? null,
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
      clientOperationalSnapshot: opts?.clientOperationalSnapshot ?? null,
      taskRuntimeAction: taskRuntimeActionHint,
      isReservationIntentNow,
      userMessage: normalizedUserMessage,
    }).answer;
  }

  if (unified.directorContextUsed) {
    meta.directorContext = compactDirectorContextForMeta(
      unified.directorSnapshot,
    );
  }

  if (unified.memoryContextUsed) {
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
      restaurantId,
      sessionId,
      ui_context: compactUiContextForMeta(uiContext),
      interlocutor: interlocutorMeta,
      interlocutor_memory_bias: interlocutorAdaptation.recentMemoryBias,
      docs_assist_used: unified.docsUsed,
      docs_assist_sources: unified.docsSources,
            restaurant_standards_used: restaurantStandardsContext.hasStandards,
      restaurant_standards: restaurantStandardsMeta,
      hospitality_canon_used: !!hospitalityCanonPromptBlock,
      hospitality_canon_summary: hospitalityCanonPromptBlock?.summary || null,
      director_context_used: unified.directorContextUsed,
      director_context_date: unified.directorContextDate,
      director_context: compactDirectorContextForMeta(unified.directorSnapshot),
      memory_context_used: unified.memoryContextUsed,
      memory_context_count: unified.memoryContextItems.length,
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
    ]
      .filter(Boolean)
      .join("\n\n"),
    rawModelResponse: modelJson ?? modelContent,
  };
} 

