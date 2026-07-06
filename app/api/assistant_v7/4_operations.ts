// app/api/assistant_v7/4_operations.ts
// Layer operativo per WePax AI ULTRA OPERATOR v7
// - chiama il cervello Groq
// - crea/modifica/annulla prenotazioni reali
// - registra messaggi WhatsApp di conferma + genera QR (centralizzato)
// - genera report "situazione oggi" con dati reali (prenotazioni + tavoli)

import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { runReservationPostInsert } from "@/lib/reservations/post-insert.server";

import {
  AssistantReply,
  ReservationDraft,
  buildReply,
  conversationState,
  getActiveFlow,
  notificationManager,
  setConversationContext,
  setActiveFlow,
} from "./1_core";

import {
  buildPendingWhatsAppMessagePayload,
  buildWhatsAppAskRecipientAnswer,
  detectWhatsAppBridgeIntent,
  readPendingWhatsAppMessage,
} from "./assistant_whatsapp_action_bridge";
import {
  buildCustomerChoiceCard,
  buildOperationalChoiceCard,
  buildTableChoiceCard,
  buildWhatsAppRecipientChoiceCard,
} from "./assistant_choice_card";

import {
  resolveAssistantTableChoices,
  type AssistantTableCandidate,
} from "./assistant_table_choices";

import {
  resolveWhatsAppRecipientCandidates,
  type WhatsAppRecipientCandidate,
} from "./assistant_whatsapp_contacts";

import { ParsedIntent, parseUserMessageHeuristics } from "./2_nlp_and_parsing";

import type { GroqBrainResult } from "./assistant_groq_brain_types";
import { processUserMessageWithGroqBrain } from "./3_groq_and_rag";
import { buildGuidanceDistressStarter } from "./assistant_guidance_distress";
import {
  buildLocalHowToBlockerReply,
  buildRepairRecoveryReply,
} from "./assistant_repair_recovery";
import { buildUnderstandingClarifier } from "./assistant_understanding_clarification";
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
  classifyExplicitModuleCommand,
} from "./assistant_nora_explicit_module_commands";
import { buildThreadLockDecision } from "./assistant_thread_lock";
import {
  buildAssistantOperatingContext,
  buildOperatingContextBrainLead,
  buildOperatingContextLocalReply,
} from "./assistant_operating_context";
import { buildOperatingContextContinuationLocalReply } from "./assistant_operating_context_menu_helper";
import { enrichOperatingContextMenuAnswerWithWeb } from "./assistant_operating_context_menu_web";
import {
  buildPendingMenuGuidelineFromMenuAnswer,
  handleMenuGuidelineMemoryReply,
} from "./assistant_menu_guideline_memory";
import { handleEventMenuLibraryReply } from "./assistant_event_menu_library";
import { handleEventMenuRewriteReply } from "./assistant_event_menu_rewrite";
import { handleEventQuoteEngineReply } from "./assistant_event_quote_engine";
import { handleMenuEventQuoteBridgeReply } from "./assistant_menu_event_quote_bridge";
import { handleMenuItemsArchiveReadReply } from "./assistant_menu_items_archive_read";
import { handleMenuPrepareActionReply } from "./assistant_menu_prepare_actions";
import { handleMenuReorderBridgeReply } from "./assistant_menu_reorder_bridge";
import { handleScheduledReminderReply } from "./assistant_scheduled_reminders";
import { handleNoraAgenticGoalsReply } from "./assistant_nora_agentic_goals";
import { buildNoraEventQuoteContinuityGuard } from "./assistant_nora_event_quote_continuity";
import { handleServiceBriefingCommandCenterReply } from "./assistant_service_briefing_command_center";
import { handleStaffPresenceCommand } from "./assistant_staff_presence_command";
import { handleServiceOrderPrepareActionReply } from "./assistant_service_order_prepare_actions";
import { handleFrontofficeAutonomyReply } from "./assistant_frontoffice_autonomy";
import { buildReservationCreatedAnswer } from "./reservations/formatters";
import { createReservationFromDraft } from "./reservations/db";
import {
  isConfirmReservationCancelFlow,
  isConfirmReservationDuplicateCreateFlow,
  isConfirmReservationUpdateFlow,
  isSelectReservationToCancelFlow,
  isSelectReservationToModifyFlow,
  mergeReservationDrafts,
  normPhone,
  normalizeDraftDateValue,
  normalizeDraftTimeValue,
  normalizeUserMessageForOps,
  PendingReservationUpdateFlow,
  ReservationRowLite,
} from "./reservations/shared";
import { handleReservationFlows } from "./reservations/flows";

// ============================================================
// TIPI DI I/O DEL LAYER OPERATIVO
// ============================================================

export type AssistantUiContext = {
  pathname: string;
  pageKey: string;
  moduleKey: string;
  source:
    | "widget"
    | "docs"
    | "sidebar"
    | "cockpit"
    | "mobile_nora"
    | "unknown";
  inputMode: "text" | "voice";
  doc?: {
    id?: string | number;
    title?: string | null;
    section?: string | null;
    tags?: string[] | null;
    excerpt?: string | null;
  };
};

export interface OperatorExecutionOptions {
  autoCreateReservations?: boolean;
  autoSendWhatsApp?: boolean;
  restaurantId?: string | null;
  sessionId?: string | null;
  uiContext?: AssistantUiContext | null;
  clientThreadState?: {
    flowSuggested?: {
      type?: string;
      step?: number;
      data?: Record<string, unknown>;
    } | null;
    recentTurn?: {
      lastUserMessage?: string;
      lastAssistantLead?: string;
      lastModuleKey?: string;
      lastPageKey?: string;
      currentIntent?: string;
      currentPriority?: string;
      lastMicroGoal?: string;
      lastRecommendedNextStep?: string;
      updatedAt?: number;
    } | null;
    operationalSnapshot?: {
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
      updatedAt?: number;
    } | null;
  } | null;
}

export interface OperatorOperationsMeta {
  createdReservationId?: string;
  whatsappMessageId?: string | null;
  errors: string[];
  reservationMissingFields?: string[];
}

export interface OperatorExecutionResult {
  reply: AssistantReply;
  brain: GroqBrainResult;
  operations: OperatorOperationsMeta;
}

// ============================================================
// UTIL DATE (LOCALE, NO UTC)
// ============================================================

function getLocalISODate(d: Date = new Date()): string {
  const tzOffsetMs = d.getTimezoneOffset() * 60_000;
  const local = new Date(d.getTime() - tzOffsetMs);
  return local.toISOString().slice(0, 10);
}

function getLocalHHMM(d: Date = new Date()): string {
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

function hydrateClientThreadState(args: {
  restaurantId?: string | null;
  sessionId?: string | null;
  clientThreadState?: OperatorExecutionOptions["clientThreadState"];
}) {
  const flowSuggested = args.clientThreadState?.flowSuggested;
  if (!flowSuggested || typeof flowSuggested !== "object") return;

  const type = String(flowSuggested.type || "").trim();
  if (!type || type === "none") return;

  setActiveFlow(
    {
      type,
      step:
        typeof flowSuggested.step === "number" && Number.isFinite(flowSuggested.step)
          ? flowSuggested.step
          : 1,
      data:
        flowSuggested.data && typeof flowSuggested.data === "object"
          ? flowSuggested.data
          : {},
    },
    args.restaurantId ?? null,
    args.sessionId ?? null,
  );
}

function normalizeClientThreadCarryText(input: unknown, max = 320) {
  return String(input || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, Math.max(0, max));
}

function readClientRecentTurn(args: {
  clientThreadState?: OperatorExecutionOptions["clientThreadState"];
}) {
  const recentTurn = args.clientThreadState?.recentTurn;
  if (!recentTurn || typeof recentTurn !== "object") return null;

  const lastUserMessage = normalizeClientThreadCarryText(
    recentTurn.lastUserMessage,
    320,
  );
  const lastAssistantLead = normalizeClientThreadCarryText(
    recentTurn.lastAssistantLead,
    220,
  );
  const currentIntent = normalizeClientThreadCarryText(
    recentTurn.currentIntent,
    80,
  );
  const currentPriority = normalizeClientThreadCarryText(
    recentTurn.currentPriority,
    180,
  );
  const lastMicroGoal = normalizeClientThreadCarryText(
    recentTurn.lastMicroGoal,
    180,
  );
  const lastRecommendedNextStep = normalizeClientThreadCarryText(
    recentTurn.lastRecommendedNextStep,
    220,
  );
  const ageMs =
    typeof recentTurn.updatedAt === "number" && Number.isFinite(recentTurn.updatedAt)
      ? Math.max(0, Date.now() - recentTurn.updatedAt)
      : null;

  if (ageMs != null && ageMs > 45 * 60 * 1000) return null;
  if (
    !lastUserMessage &&
    !lastAssistantLead &&
    !currentIntent &&
    !currentPriority &&
    !lastMicroGoal &&
    !lastRecommendedNextStep
  ) {
    return null;
  }

  return {
    lastUserMessage,
    lastAssistantLead,
    lastModuleKey: normalizeClientThreadCarryText(recentTurn.lastModuleKey, 80),
    lastPageKey: normalizeClientThreadCarryText(recentTurn.lastPageKey, 120),
    currentIntent,
    currentPriority,
    lastMicroGoal,
    lastRecommendedNextStep,
    ageMs,
  };
}

function readClientOperationalSnapshot(args: {
  clientThreadState?: OperatorExecutionOptions["clientThreadState"];
}) {
  const snapshot = args.clientThreadState?.operationalSnapshot;
  if (!snapshot || typeof snapshot !== "object") return null;

  const ageMs =
    typeof snapshot.updatedAt === "number" && Number.isFinite(snapshot.updatedAt)
      ? Math.max(0, Date.now() - snapshot.updatedAt)
      : null;
  if (ageMs != null && ageMs > 45 * 60 * 1000) return null;

  const toText = (input: unknown, max = 220) =>
    normalizeClientThreadCarryText(input, max);
  const toList = (input: unknown, max = 4, maxLen = 120) =>
    Array.isArray(input)
      ? input
          .map((item) => toText(item, maxLen))
          .filter(Boolean)
          .slice(0, max)
      : [];

  const normalized = {
    flowType: toText(snapshot.flowType, 80),
    agendaKind: toText(snapshot.agendaKind, 80),
    agendaTopic: toText(snapshot.agendaTopic, 80),
    taskKind: toText(snapshot.taskKind, 80),
    taskDomain: toText(snapshot.taskDomain, 80),
    motionState: toText(snapshot.motionState, 40),
    motionTurns:
      typeof snapshot.motionTurns === "number" && Number.isFinite(snapshot.motionTurns)
        ? Math.max(0, snapshot.motionTurns)
        : 0,
    currentStep: toText(snapshot.currentStep, 120),
    nextUsefulAction: toText(snapshot.nextUsefulAction, 220),
    primaryPendingQuestion: toText(snapshot.primaryPendingQuestion, 220),
    protectedDomains: toList(snapshot.protectedDomains, 4, 80),
    constraintLabels: toList(snapshot.constraintLabels, 3, 160),
    timeframe: toText(snapshot.timeframe, 40),
    serviceMoment: toText(snapshot.serviceMoment, 40),
    reservationFocus: toText(snapshot.reservationFocus, 60),
    department: toText(snapshot.department, 60),
    setupScope: toText(snapshot.setupScope, 60),
    riskLabel: toText(snapshot.riskLabel, 180),
    ageMs,
  };

  const hasSignal = Object.entries(normalized).some(([key, value]) => {
    if (key === "ageMs" || key === "motionTurns") return false;
    if (Array.isArray(value)) return value.length > 0;
    return Boolean(String(value || "").trim());
  });

  return hasSignal ? normalized : null;
}

function buildClientContinuityLead(args: {
  recentTurn?: ReturnType<typeof readClientRecentTurn>;
  tone?: "followup" | "recovery";
}) {
  const recentTurn = args.recentTurn;
  if (!recentTurn) return "";

  const priority = normalizeClientThreadCarryText(recentTurn.currentPriority, 160);
  const microGoal = normalizeClientThreadCarryText(recentTurn.lastMicroGoal, 180);
  const nextStep = normalizeClientThreadCarryText(
    recentTurn.lastRecommendedNextStep,
    220,
  );

  if (args.tone === "followup") {
    if (priority) {
      return `Restiamo su ${priority.toLowerCase()}.`;
    }
    if (microGoal) {
      return `Ripartiamo da quello che stavamo chiudendo: ${microGoal}.`;
    }
    return "";
  }

  if (priority && nextStep) {
    return `Riprendo il filo: ${priority.toLowerCase()}. ${nextStep}`;
  }

  if (priority) {
    return `Riprendo il filo: ${priority.toLowerCase()}.`;
  }

  if (microGoal) {
    return `Riprendo il filo da qui: ${microGoal}.`;
  }

  return "";
}

function applyClientContinuityToLocalAnswer(args: {
  answer: string;
  recentTurn?: ReturnType<typeof readClientRecentTurn>;
  tone?: "followup" | "recovery";
}) {
  const answer = String(args.answer || "").trim();
  if (!answer) return answer;

  const lead = buildClientContinuityLead({
    recentTurn: args.recentTurn,
    tone: args.tone,
  });
  if (!lead) return answer;

  const normalizedAnswer = answer.toLowerCase();

  const answerIsAlreadyOperational =
    normalizedAnswer.includes("sala piena") ||
    normalizedAnswer.includes("una persona in meno") ||
    normalizedAnswer.includes("frigo fuori temperatura") ||
    normalizedAnswer.includes("scheda operativa") ||
    normalizedAnswer.includes("riordino bar") ||
    normalizedAnswer.includes("compleanno 25 persone") ||
    normalizedAnswer.includes("versione whatsapp") ||
    normalizedAnswer.includes("versione staff") ||
    normalizedAnswer.includes("checklist stampabile") ||
    normalizedAnswer.includes("risposta al reclamo");

  if (answerIsAlreadyOperational) return answer;
  const normalizedLead = lead.toLowerCase();
  if (
    normalizedAnswer.includes(normalizedLead) ||
    normalizedAnswer.includes("riprendo il filo") ||
    normalizedAnswer.includes("restiamo su")
  ) {
    return answer;
  }

  return `${lead} ${answer}`.trim();
}

// ============================================================
// UTIL DB (SERVER-ONLY): SOLO supabaseAdmin
// ============================================================

function getDbClientOrThrow(): any {
  const sb = supabaseAdmin();
  if (!sb) throw new Error("Missing SUPABASE env (supabaseAdmin unavailable)");
  return sb;
}

function getDbClientOrNull(): any | null {
  try {
    return getDbClientOrThrow();
  } catch {
    return null;
  }
}

// ============================================================
// SUPPORTO CONTESTO / CREATE FLOW
// ============================================================

function normalizeUiPath(v?: string | null) {
  return String(v || "").trim().toLowerCase();
}

function isReservationModuleContext(uiContext?: AssistantUiContext | null) {
  const pageKey = normalizeUiPath(uiContext?.pageKey);
  const moduleKey = normalizeUiPath(uiContext?.moduleKey);
  const pathname = normalizeUiPath(uiContext?.pathname);

  return (
    pageKey === "reservations" ||
    pageKey === "prenotazioni" ||
    pageKey === "reservation_form" ||
    moduleKey === "reservations" ||
    moduleKey === "prenotazioni" ||
    moduleKey === "reservation_form" ||
    pathname.includes("/admin/reservations") ||
    pathname.includes("/admin/prenotazioni") ||
    pathname.includes("/admin/calendar") ||
    pathname.includes("/admin/checkin")
  );
}

function isBlockedReservationContext(uiContext?: AssistantUiContext | null) {
  const pageKey = normalizeUiPath(uiContext?.pageKey);
  const moduleKey = normalizeUiPath(uiContext?.moduleKey);
  const pathname = normalizeUiPath(uiContext?.pathname);

  const blockedKeys = [
    "haccp",
    "service_start",
    "service_end",
    "ops_briefing",
    "ops_debrief",
    "director",
    "cockpit_live",
    "reorders",
    "docs",
    "analytics",
    "staff",
    "service_orders",
    "staff_service_orders",
    "events",
  ];

  return (
    blockedKeys.includes(pageKey) ||
    blockedKeys.includes(moduleKey) ||
    pathname.includes("/admin/haccp") ||
    pathname.includes("/admin/service/start") ||
    pathname.includes("/admin/service/end") ||
    pathname.includes("/admin/ops/briefing") ||
    pathname.includes("/admin/ops/debrief") ||
    pathname.includes("/admin/director") ||
    pathname.includes("/admin/cockpit-live") ||
    pathname.includes("/admin/reorders") ||
    pathname.includes("/admin/docs") ||
    pathname.includes("/admin/analytics") ||
    pathname.includes("/admin/staff") ||
    pathname.includes("/admin/service-orders") ||
    pathname.includes("/admin/events")
  );
}

function isCustomerComplaintResponseMessage(message: string): boolean {
  const text = normalizeUserMessageForOps(message).toLowerCase();
  if (!text) return false;

  const hasCustomerComplaintSignal =
    text.includes("cliente") ||
    text.includes("ospite") ||
    text.includes("reclamo") ||
    text.includes("lamenta") ||
    text.includes("lamentato") ||
    text.includes("si lamenta") ||
    text.includes("arrabbiato") ||
    text.includes("deluso") ||
    text.includes("insoddisfatto") ||
    text.includes("aspettato troppo") ||
    text.includes("attesa troppo");

  const wantsResponse =
    text.includes("preparami") ||
    text.includes("prepara") ||
    text.includes("risposta") ||
    text.includes("come rispondo") ||
    text.includes("cosa gli dico") ||
    text.includes("cosa dico") ||
    text.includes("messaggio") ||
    text.includes("whatsapp");

  return hasCustomerComplaintSignal && wantsResponse;
}

function isStrongStaffShortageRequest(message: string): boolean {
  const text = normalizeOperationalCheckText(message);
  if (!text) return false;

  const hasServicePressure =
    textHasAny(text, [
      "stasera",
      "oggi",
      "servizio",
      "sala piena",
      "sala e piena",
      "piena",
      "pieno",
      "coperti",
      "locale pieno",
      "tutto pieno",
    ]);

  const hasMissingStaff =
    textHasAny(text, [
      "mi manca una persona",
      "manca una persona",
      "manca uno",
      "manca una",
      "manca personale",
      "manca un cameriere",
      "manca una cameriera",
      "persona in meno",
      "uno in meno",
      "una in meno",
      "siamo corti",
      "sono corto",
      "sotto personale",
      "sottorganico",
      "assente",
      "assenza",
    ]);

  const wantsOperationalMove =
    textHasAny(text, [
      "come mi muovo",
      "come ci muoviamo",
      "cosa faccio",
      "cosa facciamo",
      "come faccio",
      "come gestisco",
      "come organizzo",
      "mi muovo",
      "muovermi",
      "organizzo",
      "gestisco",
    ]);

  return hasServicePressure && hasMissingStaff && wantsOperationalMove;
}

function isStaffShortageContinuationRequest(args: {
  message: string;
  activeFlow: ReturnType<typeof getActiveFlow>;
  previousUserMessage?: string | null;
}): boolean {
  const text = normalizeOperationalCheckText(args.message);
  if (!text) return false;

  const data =
    args.activeFlow?.data && typeof args.activeFlow.data === "object"
      ? (args.activeFlow.data as Record<string, unknown>)
      : {};

  const activeTopic = String(
    data.topic || data.operationalTopic || data.lastAnswerKind || "",
  ).toLowerCase();

  const previous = normalizeOperationalCheckText(args.previousUserMessage || "");

  const hasStaffShortageContext =
    activeTopic.includes("staff_shortage") ||
    activeTopic.includes("staff") ||
    isStrongStaffShortageRequest(previous);

  if (!hasStaffShortageContext) return false;

  return textHasAny(text, [
    "responsabile",
    "responsabile di sala",
    "caposala",
    "maitre",
    "sala",
    "spiegalo",
    "diglielo",
    "mandalo",
    "mandamela",
    "whatsapp",
    "messaggio",
    "piu corta",
    "piu breve",
    "versione breve",
    "versione whatsapp",
  ]);
}

function buildStaffShortageDirectAnswer(args?: {
  variant?: "base" | "manager" | "whatsapp" | "short";
}): string {
  const variant = args?.variant || "base";

  if (variant === "manager") {
    return [
      "Al responsabile di sala direi così:",
      "",
      "Stasera con sala piena e una persona in meno non dobbiamo allargare il servizio, dobbiamo stringerlo.",
      "",
      "Ti chiedo di lavorare con una sala più corta e più controllata:",
      "",
      "1. togli tutto quello che non serve davvero: passaggi doppi, spiegazioni lunghe, giri inutili;",
      "2. dividi la sala in zone chiare, senza lasciare tavoli “di tutti”;",
      "3. proteggi accoglienza, prime comande e tavoli appena seduti;",
      "4. avvisa cucina e bar che stasera serve ritmo semplice, non piatti o passaggi complicati;",
      "5. ogni dieci minuti guardiamo solo tre cose: chi aspetta, chi deve ordinare, chi va chiuso.",
      "",
      "La serata deve uscire pulita. Meglio meno eleganza e più controllo, che una sala bella sulla carta ma fuori mano.",
    ].join("\n");
  }

  if (variant === "whatsapp") {
    return [
      "Stasera siamo con sala piena e una persona in meno.",
      "",
      "Stringiamo il servizio:",
      "- zone chiare;",
      "- niente passaggi inutili;",
      "- massima attenzione ad accoglienza e prime comande;",
      "- cucina e bar avvisati per tenere ritmo semplice;",
      "- ogni 10 minuti controllo su attese, ordini e chiusure.",
      "",
      "Obiettivo: servizio pulito e sotto controllo.",
    ].join("\n");
  }

  if (variant === "short") {
    return [
      "Con sala piena e una persona in meno stringerei il servizio.",
      "",
      "Zone chiare, meno passaggi inutili, accoglienza protetta, prime comande rapide, cucina e bar avvisati.",
      "",
      "La regola è semplice: servizio pulito, non elegante ma fuori controllo.",
    ].join("\n");
  }

  return [
    "Con sala piena e una persona in meno non allargherei il servizio: lo stringerei.",
    "",
    "Io farei così:",
    "",
    "1. Taglia il superfluo",
    "Niente passaggi doppi, spiegazioni lunghe o finezze che rubano tempo. Stasera vince il servizio pulito.",
    "",
    "2. Dividi la sala in zone chiare",
    "Ogni persona deve sapere quali tavoli segue. I tavoli “di tutti” diventano subito tavoli di nessuno.",
    "",
    "3. Metti un referente unico",
    "Una sola persona decide priorità, cambi tavolo, urgenze e piccoli problemi. Gli altri eseguono senza rimpallo.",
    "",
    "4. Proteggi accoglienza e prime comande",
    "Se il cliente viene accolto bene e ordina in tempi giusti, perdona molto di più il resto.",
    "",
    "5. Avvisa cucina e bar",
    "Stasera devono sapere che la sala è corta: meglio ritmo semplice, piatti chiari e niente complicazioni inutili.",
    "",
    "6. Controllo ogni 10 minuti",
    "Guarda solo tre cose: chi aspetta, chi deve ordinare, chi va chiuso. Tutto il resto viene dopo.",
    "",
    "La regola finale è questa: servizio pulito, non elegante ma fuori controllo.",
  ].join("\n");
}

function buildStaffShortageOperationalChoiceCard() {
  return buildOperationalChoiceCard({
    title: "Come vuoi proseguire?",
    subtitle: "Posso trasformarla subito nella versione più utile per il servizio.",
    options: [
      {
        label: "Spiegalo al responsabile",
        subtitle: "Versione chiara da dare a chi coordina la sala.",
        badge: "Sala",
        quickReply: "spiegalo al responsabile di sala",
        actionLabel: "Prepara",
        tone: "positive",
      },
      {
        label: "Versione WhatsApp",
        subtitle: "Testo breve da mandare alla squadra.",
        badge: "Staff",
        quickReply: "versione WhatsApp",
        actionLabel: "Prepara",
      },
      {
        label: "Più breve",
        subtitle: "Sintesi secca per decidere subito.",
        badge: "Breve",
        quickReply: "più breve",
        actionLabel: "Accorcia",
      },
      {
        label: "Mandala su WhatsApp",
        subtitle: "Scelgo il destinatario e preparo WhatsApp.",
        badge: "Invio",
        quickReply: "mandala su WhatsApp",
        actionLabel: "Invia",
        tone: "positive",
      },
    ],
  });
}

function isComplaintReplyContinuationContext(args: {
  previousUserMessage?: string | null;
  lastAssistantLead?: string | null;
  activeFlow: ReturnType<typeof getActiveFlow>;
}): boolean {
  const previousText = normalizeOperationalCheckText(args.previousUserMessage || "");
  const assistantText = normalizeOperationalCheckText(args.lastAssistantLead || "");

  const data =
    args.activeFlow?.data && typeof args.activeFlow.data === "object"
      ? (args.activeFlow.data as Record<string, unknown>)
      : {};

  const activeTopic = String(
    data.topic || data.operationalTopic || data.lastAnswerKind || "",
  ).toLowerCase();

  const hasActiveComplaintTopic =
    activeTopic.includes("customer_complaint") ||
    activeTopic.includes("complaint") ||
    activeTopic.includes("reclamo");

  const previousWasComplaint =
    textHasAny(previousText, [
      "cliente",
      "ospite",
      "reclamo",
      "lamenta",
      "lamentato",
      "si lamenta",
      "aspettato troppo",
      "attesa",
      "risposta",
    ]) ||
    textHasAny(assistantText, [
      "risposta al reclamo",
      "versione al tavolo",
      "versione whatsapp",
      "mi dispiace per l attesa",
      "dispiaciuti per l attesa",
      "non e il servizio che vogliamo",
      "resto della serata",
    ]);

  return hasActiveComplaintTopic || previousWasComplaint;
}

function getCustomerComplaintContinuationVariant(args: {
  message: string;
  previousUserMessage?: string | null;
  lastAssistantLead?: string | null;
  activeFlow: ReturnType<typeof getActiveFlow>;
}): "whatsapp" | "short" | "elegant" | null {
  const text = normalizeOperationalCheckText(args.message);
  if (!text) return null;

  const hasComplaintContext = isComplaintReplyContinuationContext({
    previousUserMessage: args.previousUserMessage,
    lastAssistantLead: args.lastAssistantLead,
    activeFlow: args.activeFlow,
  });

  if (!hasComplaintContext) return null;

  const wantsToSendOnWhatsApp =
    textHasAny(text, [
      "mandamela in whatsapp",
      "mandamelo in whatsapp",
      "mandala in whatsapp",
      "mandalo in whatsapp",
      "mandamela su whatsapp",
      "mandamelo su whatsapp",
      "mandala su whatsapp",
      "mandalo su whatsapp",
      "mandamela con whatsapp",
      "mandamelo con whatsapp",
      "mandala con whatsapp",
      "mandalo con whatsapp",
      "inviamela in whatsapp",
      "invialo in whatsapp",
      "inviala in whatsapp",
      "inviamela su whatsapp",
      "invialo su whatsapp",
      "inviala su whatsapp",
    ]) ||
    (
      textHasAny(text, ["mandamela", "mandamelo", "mandala", "mandalo", "manda", "invia", "inviala", "invialo"]) &&
      text.includes("whatsapp")
    );

  if (wantsToSendOnWhatsApp) {
    return null;
  }

  if (
    textHasAny(text, [
      "whatsapp",
      "messaggio whatsapp",
      "versione whatsapp",
    ])
  ) {
    return "whatsapp";
  }

  if (
    textHasAny(text, [
      "piu corta",
      "piu breve",
      "accorciala",
      "versione breve",
      "corta",
      "breve",
    ])
  ) {
    return "short";
  }

  if (
    textHasAny(text, [
      "piu elegante",
      "elegante",
      "premium",
      "meno secca",
      "piu gentile",
      "piu delicata",
    ])
  ) {
    return "elegant";
  }

  return null;
}

function buildCustomerComplaintDirectAnswer(args: {
  variant: "base" | "whatsapp" | "short" | "elegant";
}): string {
  if (args.variant === "whatsapp") {
    return [
      "Buonasera, ci dispiace per l’attesa di questa sera.",
      "",
      "Non è il servizio che vogliamo offrire e ci teniamo a recuperare nel modo giusto.",
      "",
      "Alla prossima prenotazione ci scriva direttamente: ce ne occupiamo noi con piacere.",
    ].join("\n");
  }

  if (args.variant === "short") {
    return [
      "Mi dispiace per l’attesa.",
      "",
      "Verifico subito e mi occupo io del resto della serata.",
    ].join("\n");
  }

  if (args.variant === "elegant") {
    return [
      "Mi dispiace davvero per l’attesa.",
      "",
      "Non è l’esperienza che vogliamo farvi vivere. Verifico subito la situazione e mi occupo personalmente che il resto della serata proceda nel modo giusto.",
    ].join("\n");
  }

  return [
    "Eccola. Risposta al reclamo per attesa, con tono calmo e soluzione concreta.",
    "",
    "Versione al tavolo:",
    "",
    "“Mi dispiace per l’attesa, non è quello che vogliamo per voi. Verifico subito e mi occupo io personalmente del resto della serata.”",
    "",
    "Versione WhatsApp dopo la serata:",
    "",
    "“Buonasera, siamo dispiaciuti per l’attesa di questa sera. Non è il servizio che vogliamo darvi. Se vuole, saremo felici di averla nuovamente ospite: scriviamo noi per la prossima prenotazione.”",
    "",
    "Regola:",
    "",
    "- scuse brevi, senza giustificazioni lunghe;",
    "- soluzione concreta, anche piccola;",
    "- controllo finale: qualcuno torna al tavolo dopo 5 minuti.",
  ].join("\n");
}

function buildCustomerComplaintOperationalChoiceCard() {
  return buildOperationalChoiceCard({
    title: "Come vuoi usarla?",
    subtitle: "Scegli la versione giusta e Nora continua da lì.",
    options: [
      {
        label: "Versione WhatsApp",
        subtitle: "Testo pronto da mandare al cliente dopo la serata.",
        badge: "Cliente",
        quickReply: "versione WhatsApp",
        actionLabel: "Prepara",
        tone: "positive",
      },
      {
        label: "Più breve",
        subtitle: "Risposta corta, utile se vuoi chiuderla al volo.",
        badge: "Breve",
        quickReply: "più breve",
        actionLabel: "Accorcia",
      },
      {
        label: "Più elegante",
        subtitle: "Tono più delicato e premium.",
        badge: "Premium",
        quickReply: "più elegante",
        actionLabel: "Rifinisci",
      },
      {
        label: "Mandala su WhatsApp",
        subtitle: "Scelgo il destinatario e preparo l’apertura di WhatsApp.",
        badge: "Invio",
        quickReply: "mandala su WhatsApp",
        actionLabel: "Invia",
        tone: "positive",
      },
    ],
  });
}

function isReservationLikeUserMessage(message: string) {
  const m = normalizeUserMessageForOps(message).toLowerCase();
  if (!m) return false;
  if (isCustomerComplaintResponseMessage(message)) {
    return false;
  }

  const strongHints = [
    "prenot",
    "booking",
    "nuova prenotazione",
    "crea prenotazione",
    "tavolo per",
    "a nome",
    "telefono",
    "cellulare",
    "whatsapp",
  ];

  const hasStrongHint = strongHints.some((x) => m.includes(x));
  const hasPax = /\b\d{1,3}\s*(pax|persone|coperti|posti)\b/.test(m);
  const hasTime =
    /\balle\s+\d{1,2}\b/.test(m) || /\b\d{1,2}[:.]\d{2}\b/.test(m);
  const hasDateWord = /\b(oggi|domani|dopodomani|stasera)\b/.test(m);

  return hasStrongHint || (hasPax && (hasTime || hasDateWord));
}

function hasStructuredReservationSignals(draft?: ReservationDraft | null) {
  if (!draft) return false;

  return Boolean(
    draft.date ||
      draft.time ||
      draft.name ||
      draft.phone ||
      draft.pax ||
      draft.adults ||
      draft.children ||
      draft.area ||
      draft.notes,
  );
}

function hasDraftEnoughToAttemptCreate(draft?: ReservationDraft | null) {
  if (!draft) return false;

  const signalCount = [
    !!draft.date,
    !!draft.time,
    !!draft.name,
    !!draft.phone,
    typeof draft.pax === "number" && draft.pax > 0,
    typeof draft.adults === "number" && draft.adults > 0,
    typeof draft.children === "number" && draft.children > 0,
    !!draft.area,
  ].filter(Boolean).length;

  const strongCombo =
    (!!draft.date && !!draft.time) ||
    (!!draft.date && !!draft.pax) ||
    (!!draft.time && !!draft.pax) ||
    (!!draft.name && !!draft.phone);

  return strongCombo || signalCount >= 3;
}

function shouldTryAutoCreateReservation(args: {
  userMessage: string;
  parsed: ParsedIntent;
  uiContext?: AssistantUiContext | null;
  draft?: ReservationDraft | null;
  reply?: AssistantReply | null;
}) {
  const parsed = args.parsed;
  const parsedType = String(parsed?.type || "").trim().toLowerCase();

  if (
    parsedType === "help" ||
    parsedType === "smalltalk" ||
    parsedType === "reservation_duplicate_check" ||
    parsedType === "reservation_anomaly_check"
  ) {
    return false;
  }

  if (args.reply?.meta?.reservationNeedsClarification) {
    return false;
  }

  const explicitCreate =
    parsed.type === "create_reservation" ||
    parsed.flowType === "create_reservation" ||
    args.reply?.meta?.flowSuggested?.type === "create_reservation";

  const onReservationModule = isReservationModuleContext(args.uiContext);
  const blockedContext = isBlockedReservationContext(args.uiContext);
  const reservationLikeMessage = isReservationLikeUserMessage(args.userMessage);
  const structuredDraft = hasStructuredReservationSignals(args.draft);
  const enoughDraftSignal = hasDraftEnoughToAttemptCreate(args.draft);

  if (explicitCreate && structuredDraft && enoughDraftSignal) {
    return true;
  }

  if (blockedContext && !onReservationModule) {
    return reservationLikeMessage && enoughDraftSignal;
  }

  if (explicitCreate) {
    return (
      reservationLikeMessage &&
      (onReservationModule || structuredDraft) &&
      enoughDraftSignal
    );
  }

  return onReservationModule && reservationLikeMessage && enoughDraftSignal;
}

function shouldAppendReservationMissingTail(reply?: AssistantReply | null) {
  const answer = String(reply?.answer || "").toLowerCase();
  const meta = reply?.meta || {};

  if (meta?.reservationNeedsClarification) return false;
  if (
    Array.isArray(meta?.reservationMissingFields) &&
    meta.reservationMissingFields.length
  ) {
    return false;
  }

  if (
    answer.includes("non la registro ancora") ||
    answer.includes("mi mancano o vanno sistemati") ||
    answer.includes("quello che ho capito finora") ||
    answer.includes("dimmi solo il dato da completare o correggere") ||
    answer.includes("per completare la prenotazione mi mancano")
  ) {
    return false;
  }

  return true;
}

function readNormalizedReservationDraftFromReply(
  reply?: AssistantReply | null,
): ReservationDraft | null {
  const raw = reply?.meta?.reservationDraftNormalized;

  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return null;
  }

  return { ...(raw as ReservationDraft) };
}

function readActiveReservationDraftFromFlow(flow: any): ReservationDraft | null {
  if (!flow) return null;

  const candidates = [
    flow?.data,
    flow?.data?.draft,
    flow?.meta?.draft,
    flow?.meta?.reservationDraft,
    flow?.data?.reservationDraft,
  ];

  for (const candidate of candidates) {
    if (!candidate || typeof candidate !== "object" || Array.isArray(candidate)) {
      continue;
    }

    const maybeDraft = candidate as ReservationDraft;

    const hasSignals =
      !!maybeDraft.name ||
      !!maybeDraft.phone ||
      !!maybeDraft.date ||
      !!maybeDraft.time ||
      !!maybeDraft.area ||
      !!maybeDraft.notes ||
      (typeof maybeDraft.pax === "number" && maybeDraft.pax > 0) ||
      (typeof maybeDraft.adults === "number" && maybeDraft.adults >= 0) ||
      (typeof maybeDraft.children === "number" && maybeDraft.children >= 0);

    if (!hasSignals) continue;

    return {
      ...maybeDraft,
      name: String(maybeDraft.name || "").trim(),
      phone: normPhone(maybeDraft.phone),
      date: normalizeDraftDateValue(maybeDraft.date),
      time: normalizeDraftTimeValue(maybeDraft.time),
      area: String(maybeDraft.area || "").trim(),
      notes: String(maybeDraft.notes || "").trim(),
    };
  }

  return null;
}

function normalizeOperationalCheckText(v?: string | null) {
  return String(v || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, " ")
    .replace(/[^\p{L}\p{N}\s:]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function textHasAny(text: string, needles: string[]) {
  return needles.some((needle) => text.includes(needle));
}

function readHumanChoiceIndex(message: string): number | null {
  const text = normalizeOperationalCheckText(message);
  if (!text) return null;

  const numeric = text.match(/\b(\d{1,2})\b/);
  if (numeric?.[1]) {
    const n = Number(numeric[1]);
    if (Number.isFinite(n) && n > 0) return n - 1;
  }

  const ordinalMap: Record<string, number> = {
    primo: 0,
    prima: 0,
    secondo: 1,
    seconda: 1,
    terzo: 2,
    terza: 2,
    quarto: 3,
    quarta: 3,
    quinto: 4,
    quinta: 4,
    sesto: 5,
    sesta: 5,
    settimo: 6,
    settima: 6,
    ottavo: 7,
    ottava: 7,
    nono: 8,
    nona: 8,
    decimo: 9,
    decima: 9,
  };

  for (const [word, index] of Object.entries(ordinalMap)) {
    if (text.includes(word)) return index;
  }

  return null;
}

function detectReservationOperationalIntentLocally(args: {
  userMessage: string;
  parsed: ParsedIntent;
}) {
  if (args.parsed.type === "reservation_duplicate_check") return "duplicate";
  if (args.parsed.type === "reservation_anomaly_check") return "anomaly";

  const text = normalizeOperationalCheckText(args.userMessage);
  if (!text) return null;
  if (isCustomerComplaintResponseMessage(args.userMessage)) {
    return null;
  }

  if (
    textHasAny(text, [
      "turni",
      "turno",
      "staff",
      "squadra",
      "reparto",
      "copertura",
      "ruoli",
      "entrano",
      "escono",
    ])
  ) {
    return null;
  }

  const hasVerb = textHasAny(text, [
    "hai notato",
    "notato",
    "ci sono",
    "vedi",
    "controlla",
    "controllami",
    "verifica",
    "guarda",
    "cerca",
    "trova",
    "fammi vedere",
  ]);

  const hasDuplicateSignal = textHasAny(text, [
    "doppion",
    "duplicat",
    "ugual",
    "simil",
    "stess",
  ]);

  const hasAnomalySignal = textHasAny(text, [
    "anomali",
    "anomal",
    "sospett",
    "conflitt",
    "non torna",
    "stran",
    "critic",
    "proble",
  ]);

  const hasReservationScope = textHasAny(text, [
    "prenotaz",
    "nome",
    "area",
    "oggi",
    "domani",
    "dopodomani",
    "stasera",
    "orario",
    "fascia",
    "alle ",
    "verso le",
  ]);

  if (!hasReservationScope) return null;

  if (hasVerb && hasDuplicateSignal) return "duplicate";
  if (hasVerb && hasAnomalySignal) return "anomaly";
  if (!hasVerb && hasDuplicateSignal) return "duplicate";
  if (!hasVerb && hasAnomalySignal) return "anomaly";

  return null;
}

function buildDeterministicReservationOpsReply(
  parsed: ParsedIntent,
): AssistantReply {
  const isAnomaly = parsed.type === "reservation_anomaly_check";

  return buildReply(
    isAnomaly
      ? "Controllo le prenotazioni reali e ti dico subito se vedo anomalie, conflitti o situazioni sospette."
      : "Controllo le prenotazioni reali e ti dico subito se vedo doppioni o prenotazioni molto simili.",
    { type: "none" },
    {
      parsedIntent: parsed,
      deterministicReservationOps: true,
    },
  );
}

function buildPostCreateReservationSummary(
  reservation: ReservationRowLite,
  draft?: ReservationDraft | null,
) {
  return {
    id: reservation.id,
    name: reservation.name || draft?.name || "",
    phone: reservation.phone || draft?.phone || "",
    date: reservation.date || draft?.date || "",
    time: reservation.time || draft?.time || "",
    pax:
      typeof reservation.pax === "number" && reservation.pax > 0
        ? reservation.pax
        : draft?.pax ??
          ((draft?.adults ?? 0) + (draft?.children ?? 0) || 1),
    area: reservation.area || draft?.area || "",
  };
}

function buildPendingUpdateFlowFromReservation(args: {
  reservation: ReservationRowLite;
  restaurantId: string;
  draft?: ReservationDraft | null;
}) {
  return {
    reservationId: args.reservation.id,
    restaurantId: args.restaurantId,
    originalReservation: args.reservation,
    patchDraft: args.draft || {},
    requestedChanges: {},
    requestedChangeLines: [],
  } satisfies PendingReservationUpdateFlow;
}

function buildCreatedReservationLite(args: {
  reservationId: string;
  draft: ReservationDraft;
}): ReservationRowLite {
  return {
    id: args.reservationId,
    name: args.draft.name || "",
    phone: normPhone(args.draft.phone),
    date: normalizeDraftDateValue(args.draft.date),
    time: normalizeDraftTimeValue(args.draft.time),
    pax:
      args.draft.pax ??
      ((args.draft.adults ?? 0) + (args.draft.children ?? 0) || 1),
    area: args.draft.area || "",
    notes: args.draft.notes || "",
  } as ReservationRowLite;
}

type NoraCustomerChoiceRow = {
  id: string;
  label: string;
  phone: string;
  email: string;
  target: string;
};

function normalizeCustomerDirectoryText(value: unknown) {
  return String(value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, " ")
    .replace(/[^\p{L}\p{N}\s+@._-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function isCustomerDirectoryRequest(message: string) {
  const text = normalizeCustomerDirectoryText(message);
  if (!text) return false;
  if (isCustomerComplaintResponseMessage(message)) return false;

  const hasDirectoryScope =
    text.includes("rubrica") ||
    text.includes("clienti") ||
    text.includes("cliente") ||
    text.includes("customer") ||
    text.includes("contatti") ||
    text.includes("contatto");

  if (!hasDirectoryScope) return false;

  return textHasAny(text, [
    "quanti",
    "quante",
    "conteggio",
    "conta",
    "numero",
    "cerca",
    "cerchi",
    "cercami",
    "trovami",
    "trova",
    "fammi vedere",
    "mostra",
    "mostrami",
    "apri",
    "vedere",
    "elenco",
    "lista",
    "elenchi",
    "elencami",
    "dammi",
    "dai",
  ]);
}

function isCustomerDirectoryListRequest(message: string) {
  const text = normalizeCustomerDirectoryText(message);
  if (!text) return false;

  return (
    isCustomerDirectoryRequest(message) &&
    textHasAny(text, [
      "elenco",
      "lista",
      "elenchi",
      "elencami",
      "fammi vedere",
      "mostra",
      "mostrami",
      "vedere",
      "dammi",
      "dai",
    ])
  );
}

function isCustomerDirectoryActiveFlow(
  activeFlow: ReturnType<typeof getActiveFlow>,
) {
  const data =
    activeFlow?.data && typeof activeFlow.data === "object"
      ? (activeFlow.data as Record<string, unknown>)
      : {};

  return String(data.topic || "") === "customer_directory";
}

function isCustomerDirectoryListFollowup(args: {
  message: string;
  activeFlow: ReturnType<typeof getActiveFlow>;
  previousUserMessage?: string | null;
}) {
  const text = normalizeCustomerDirectoryText(args.message);
  if (!text) return false;

  const activeDirectory = isCustomerDirectoryActiveFlow(args.activeFlow);
  const previousDirectory = isCustomerDirectoryRequest(
    args.previousUserMessage || "",
  );

  if (!activeDirectory && !previousDirectory) return false;

  return textHasAny(text, [
    "me li elenchi",
    "li elenchi",
    "elencali",
    "elencameli",
    "fammi la lista",
    "fammi vedere",
    "vediamoli",
    "mostrameli",
    "lista",
    "elenco",
    "sì",
    "si",
  ]);
}

function isCustomerDirectoryCountRequest(message: string) {
  const text = normalizeCustomerDirectoryText(message);
  if (!text) return false;

  return (
    isCustomerDirectoryRequest(message) &&
    textHasAny(text, ["quanti", "conteggio", "conta", "numero"]) &&
    !extractCustomerDirectorySearchHint(message)
  );
}

function extractCustomerDirectorySearchHint(message: string) {
  let text = normalizeCustomerDirectoryText(message);

  const wordsToRemove = [
    "mi",
    "cerchi",
    "cerca",
    "cercami",
    "trovami",
    "trova",
    "fammi",
    "vedere",
    "mostra",
    "apri",
    "il",
    "lo",
    "la",
    "i",
    "gli",
    "le",
    "un",
    "una",
    "cliente",
    "clienti",
    "rubrica",
    "contatto",
    "contatti",
    "in",
    "nella",
    "nel",
    "dalla",
    "dai",
    "quanti",
    "quante",
    "abbiamo",
    "sono",
    "totale",
    "numero",
    "conteggio",
  ];

  for (const word of wordsToRemove) {
    text = text.replace(new RegExp(`\\b${word}\\b`, "g"), " ");
  }

  return text.replace(/\s+/g, " ").trim();
}

function normalizeCustomerDirectoryRow(row: Record<string, unknown>): NoraCustomerChoiceRow | null {
  const id = String(row.id || "").trim();
  if (!id) return null;

  const firstName = String(row.first_name || row.name || "").trim();
  const lastName = String(row.last_name || row.surname || "").trim();
  const fullName = String(row.full_name || "").trim();
  const phone = String(row.phone || "").trim();
  const email = String(row.email || "").trim();

  const label =
    fullName ||
    [firstName, lastName].filter(Boolean).join(" ").trim() ||
    phone ||
    email ||
    "Cliente";

  return {
    id,
    label,
    phone,
    email,
    target: `/admin/customers?customerId=${encodeURIComponent(id)}`,
  };
}

async function countCustomersDirectory(args: {
  restaurantId?: string | null;
}): Promise<number | null> {
  const restaurantId = String(args.restaurantId || "").trim();
  if (!restaurantId) return null;

  const db = getDbClientOrNull();
  if (!db) return null;

  const { count, error } = await db
    .from("customers")
    .select("id", { count: "exact", head: true })
    .eq("restaurant_id", restaurantId);

  if (error || typeof count !== "number") return null;

  return count;
}

async function listCustomersDirectory(args: {
  restaurantId?: string | null;
  limit?: number;
}): Promise<NoraCustomerChoiceRow[]> {
  const restaurantId = String(args.restaurantId || "").trim();
  const limit = Math.max(1, Math.min(args.limit ?? 20, 30));

  if (!restaurantId) return [];

  const db = getDbClientOrNull();
  if (!db) return [];

  const selectColumns = [
    "id",
    "restaurant_id",
    "phone",
    "email",
    "name",
    "surname",
    "first_name",
    "last_name",
    "full_name",
  ].join(",");

  const { data, error } = await db
    .from("customers")
    .select(selectColumns)
    .eq("restaurant_id", restaurantId)
    .limit(limit);

  if (error || !Array.isArray(data)) return [];

  return data
    .map((row: Record<string, unknown>) => normalizeCustomerDirectoryRow(row))
    .filter(
      (customer: NoraCustomerChoiceRow | null): customer is NoraCustomerChoiceRow =>
        Boolean(customer),
    );
}

async function searchCustomersDirectory(args: {
  restaurantId?: string | null;
  hint: string;
}): Promise<NoraCustomerChoiceRow[]> {
  const restaurantId = String(args.restaurantId || "").trim();
  const hint = normalizeCustomerDirectoryText(args.hint);

  if (!restaurantId || hint.length < 2) return [];

  const db = getDbClientOrNull();
  if (!db) return [];

  const selectColumns = [
    "id",
    "restaurant_id",
    "phone",
    "email",
    "name",
    "surname",
    "first_name",
    "last_name",
    "full_name",
  ].join(",");

  const filters = [
    ["full_name", hint],
    ["name", hint],
    ["surname", hint],
    ["first_name", hint],
    ["last_name", hint],
    ["phone", hint],
    ["email", hint],
  ] as const;

  const results: NoraCustomerChoiceRow[] = [];
  const seen = new Set<string>();

  for (const [column, value] of filters) {
    const { data, error } = await db
      .from("customers")
      .select(selectColumns)
      .eq("restaurant_id", restaurantId)
      .ilike(column, `%${value}%`)
      .limit(10);

    if (error || !Array.isArray(data)) continue;

    for (const row of data) {
      const normalized = normalizeCustomerDirectoryRow(row);
      if (!normalized) continue;

      const key = normalized.id;
      if (seen.has(key)) continue;

      seen.add(key);
      results.push(normalized);
    }

    if (results.length >= 10) break;
  }

  return results.slice(0, 10);
}

function buildCustomerDirectoryListAnswer(args: {
  customers: NoraCustomerChoiceRow[];
  totalCount?: number | null;
}) {
  const customers = args.customers.slice(0, 20);
  const total =
    typeof args.totalCount === "number" && Number.isFinite(args.totalCount)
      ? args.totalCount
      : customers.length;

  if (!customers.length) {
    return "In rubrica non vedo clienti da elencare in questo momento.";
  }

  const intro =
    total === 1
      ? "In rubrica ho trovato 1 cliente."
      : `In rubrica ho trovato ${total} clienti.`;

  const lines = customers.map((customer, index) => {
    const contacts = [customer.phone, customer.email].filter(Boolean).join(" · ");
    return `${index + 1}. ${customer.label}${contacts ? ` — ${contacts}` : ""}`;
  });

  const tail =
    total > customers.length
      ? `\n\nTi mostro i primi ${customers.length}. Dimmi nome, telefono o email e lo apro subito.`
      : "";

  return [intro, "", ...lines, tail].join("\n").trim();
}

function readCustomerDirectoryCandidatesFromFlow(
  activeFlow: ReturnType<typeof getActiveFlow>,
): NoraCustomerChoiceRow[] {
  const data =
    activeFlow?.data && typeof activeFlow.data === "object"
      ? (activeFlow.data as Record<string, unknown>)
      : {};

  const raw =
    Array.isArray(data.customerDirectoryList)
      ? data.customerDirectoryList
      : Array.isArray(data.customerDirectoryResults)
        ? data.customerDirectoryResults
        : [];

  return raw
    .map((item) =>
      item && typeof item === "object"
        ? normalizeCustomerDirectoryRow(item as Record<string, unknown>)
        : null,
    )
    .filter(
      (customer: NoraCustomerChoiceRow | null): customer is NoraCustomerChoiceRow =>
        Boolean(customer),
    );
}

function pickCustomerFromSelectionMessage(args: {
  message: string;
  candidates: NoraCustomerChoiceRow[];
}) {
  const index = readHumanChoiceIndex(args.message);
  if (index != null) {
    return args.candidates[index] || null;
  }

  const normalized = normalizeCustomerDirectoryText(args.message);
  if (!normalized) return null;

  return (
    args.candidates.find((customer) => {
      const haystack = normalizeCustomerDirectoryText(
        `${customer.label} ${customer.phone} ${customer.email}`,
      );
      return haystack.includes(normalized);
    }) || null
  );
}

function buildCustomerDirectoryChoiceCard(customers: NoraCustomerChoiceRow[]) {
  return buildCustomerChoiceCard({
    title: "Quale cliente vuoi aprire?",
    subtitle: "Ho trovato più clienti possibili. Scegli quello giusto.",
    customers: customers.map((customer, index) => ({
      name: customer.label,
      phone: customer.phone,
      email: customer.email,
      target: customer.target,
      quickReply: String(index + 1),
      badge: `Cliente ${index + 1}`,
    })),
  });
}

async function handleCustomerDirectoryChoice(args: {
  message: string;
  parsed: ParsedIntent;
  restaurantId?: string | null;
  activeFlow: ReturnType<typeof getActiveFlow>;
  previousUserMessage?: string | null;
}): Promise<AssistantReply | null> {
  const isDirectDirectoryRequest = isCustomerDirectoryRequest(args.message);
  const isListFollowup = isCustomerDirectoryListFollowup({
    message: args.message,
    activeFlow: args.activeFlow,
    previousUserMessage: args.previousUserMessage,
  });

  const customerCandidates = readCustomerDirectoryCandidatesFromFlow(
    args.activeFlow,
  );

  const pickedCustomer =
    customerCandidates.length > 0
      ? pickCustomerFromSelectionMessage({
          message: args.message,
          candidates: customerCandidates,
        })
      : null;

  if (pickedCustomer) {
    return buildReply(
      `Ti apro ${pickedCustomer.label}.`,
      {
        type: "navigate",
        target: pickedCustomer.target,
      },
      {
        intent: args.parsed,
        customerDirectoryPicked: pickedCustomer,
        flowSuggested: {
          type: "generic_operational_support",
          step: 3,
          data: {
            topic: "customer_directory",
            lastCustomerDirectoryAction: "open",
            selectedCustomer: pickedCustomer,
            customerDirectoryList: customerCandidates,
          },
        },
      },
    );
  }

  if (!isDirectDirectoryRequest && !isListFollowup) return null;

  const restaurantId = String(args.restaurantId || "").trim();

  if (!restaurantId) {
    return buildReply(
      "Non riesco a leggere la rubrica perché manca il ristorante attivo.",
      { type: "none" },
      {
        intent: args.parsed,
        customerDirectoryError: "missing_restaurant_id",
      },
    );
  }

  const shouldListCustomers =
    isCustomerDirectoryListRequest(args.message) || isListFollowup;

  if (isCustomerDirectoryCountRequest(args.message) && !shouldListCustomers) {
    const count = await countCustomersDirectory({ restaurantId });

    if (typeof count !== "number") {
      return buildReply(
        "Non riesco a contare i clienti in rubrica in modo affidabile adesso.",
        { type: "none" },
        {
          intent: args.parsed,
          customerDirectoryError: "count_failed",
        },
      );
    }

    return buildReply(
      count === 1
        ? "In rubrica abbiamo 1 cliente."
        : `In rubrica abbiamo ${count} clienti.`,
      { type: "none" },
      {
        intent: args.parsed,
        customerDirectoryCount: count,
        flowSuggested: {
          type: "generic_operational_support",
          step: 1,
          data: {
            topic: "customer_directory",
            lastCustomerDirectoryAction: "count",
            canListCustomers: true,
            customerDirectoryCount: count,
          },
        },
      },
    );
  }

  if (shouldListCustomers) {
    const [customers, count] = await Promise.all([
      listCustomersDirectory({
        restaurantId,
        limit: 20,
      }),
      countCustomersDirectory({ restaurantId }),
    ]);

    return buildReply(
      buildCustomerDirectoryListAnswer({
        customers,
        totalCount: count,
      }),
      { type: "none" },
      {
        intent: args.parsed,
        customerDirectoryList: customers,
        customerDirectoryCount: count,
        assistantChoiceCard: customers.length
          ? buildCustomerDirectoryChoiceCard(customers)
          : undefined,
        flowSuggested: {
          type: "generic_operational_support",
          step: 2,
          data: {
            topic: "customer_directory",
            lastCustomerDirectoryAction: "list",
            customerDirectoryCount: count,
            customerDirectoryList: customers,
          },
        },
      },
    );
  }

  const hint = extractCustomerDirectorySearchHint(args.message);

  if (!hint) {
    return buildReply(
      "Dimmi il nome, telefono o email del cliente da cercare in rubrica.",
      { type: "none" },
      {
        intent: args.parsed,
        customerDirectoryNeedsHint: true,
        flowSuggested: {
          type: "generic_operational_support",
          step: 1,
          data: {
            topic: "customer_directory",
            lastCustomerDirectoryAction: "search_hint_missing",
          },
        },
      },
    );
  }

  const customers = await searchCustomersDirectory({
    restaurantId,
    hint,
  });

  if (!customers.length) {
    return buildReply(
      `Non trovo clienti in rubrica compatibili con “${hint}”. Prova con nome completo, telefono o email.`,
      { type: "none" },
      {
        intent: args.parsed,
        customerDirectorySearchEmpty: true,
        customerDirectorySearchHint: hint,
        flowSuggested: {
          type: "generic_operational_support",
          step: 1,
          data: {
            topic: "customer_directory",
            lastCustomerDirectoryAction: "search_empty",
            customerDirectorySearchHint: hint,
          },
        },
      },
    );
  }

  if (customers.length === 1) {
    const customer = customers[0];

    return buildReply(
      `Ho trovato ${customer.label}.`,
      {
        type: "navigate",
        target: customer.target,
      },
      {
        intent: args.parsed,
        customerDirectorySearchHint: hint,
        customerDirectoryResult: customer,
        assistantChoiceCard: buildCustomerDirectoryChoiceCard(customers),
        flowSuggested: {
          type: "generic_operational_support",
          step: 2,
          data: {
            topic: "customer_directory",
            lastCustomerDirectoryAction: "search",
            customerDirectorySearchHint: hint,
            customerDirectoryResults: customers,
          },
        },
      },
    );
  }

  return buildReply(
    "Ho trovato più clienti compatibili. Scegli quello giusto.",
    { type: "none" },
    {
      intent: args.parsed,
      customerDirectorySearchHint: hint,
      customerDirectoryResults: customers,
      assistantChoiceCard: buildCustomerDirectoryChoiceCard(customers),
      flowSuggested: {
        type: "generic_operational_support",
        step: 2,
        data: {
          topic: "customer_directory",
          lastCustomerDirectoryAction: "search",
          customerDirectorySearchHint: hint,
          customerDirectoryResults: customers,
        },
      },
    },
  );
}

type NoraTableChoiceRow = {
  id: string;
  label: string;
  tableKey: string;
  areaId: string;
  area: string;
  status: string;
  pax: number | null;
  reservationId: string | null;
  customerName: string;
};

type NoraUnassignedReservationRow = {
  id: string;
  name: string;
  phone: string;
  date: string;
  time: string;
  pax: number | null;
  area: string;
  status: string;
};

type NoraUnassignedReservationFilters = {
  areaHint: string;
  timeHint: string;
};

function normalizeTableChoiceText(value: unknown) {
  return String(value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, " ")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function readTableChoiceString(row: Record<string, unknown>, keys: string[]) {
  for (const key of keys) {
    const value = String(row[key] || "").trim();
    if (value) return value;
  }

  return "";
}

function readTableChoiceNumber(row: Record<string, unknown>, keys: string[]) {
  for (const key of keys) {
    const value = row[key];

    if (typeof value === "number" && Number.isFinite(value)) {
      return value;
    }

    const parsed = Number(String(value || "").trim());
    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }

  return null;
}

function normalizeTableRow(row: Record<string, unknown>): NoraTableChoiceRow | null {
  const id = String(row.id || "").trim();
  if (!id) return null;

  const rawNumber =
    readTableChoiceString(row, [
      "table_number",
      "number",
      "table_no",
      "table",
      "name",
      "label",
    ]) || id.slice(0, 6);

  const tableKey = normalizeTableChoiceText(rawNumber).replace(/^tavolo\s+/, "");
  const label = /^tav/i.test(rawNumber) ? rawNumber : `Tavolo ${rawNumber}`;

  const areaId = readTableChoiceString(row, ["area_id", "areaId"]);

  const area =
    readTableChoiceString(row, [
      "area_name",
      "area",
      "room",
      "section",
      "department",
    ]) || "Area non indicata";

  const status =
    readTableChoiceString(row, [
      "status",
      "table_status",
      "current_status",
      "state",
    ]) || "stato non indicato";

  const pax = readTableChoiceNumber(row, [
    "pax",
    "guests",
    "guest_count",
    "current_pax",
    "capacity",
    "seats",
  ]);

  const reservationId =
    readTableChoiceString(row, [
      "current_reservation_id",
      "reservation_id",
      "active_reservation_id",
    ]) || null;

  const customerName =
    readTableChoiceString(row, [
      "customer_name",
      "guest_name",
      "reservation_name",
      "name",
    ]) || "";

  return {
    id,
    label,
    tableKey,
    areaId,
    area,
    status,
    pax,
    reservationId,
    customerName,
  };
}

function isTableOperationalRequest(message: string) {
  const text = normalizeTableChoiceText(message);
  if (!text) return false;

  const hasTableSignal =
    text.includes("tavolo") ||
    text.includes("tavoli") ||
    text.includes("table") ||
    /\btav\s*\d{1,3}\b/.test(text);

  if (!hasTableSignal) return false;

  return textHasAny(text, [
    "quanti",
    "conteggio",
    "situazione",
    "apri",
    "fammi vedere",
    "vedere",
    "mostra",
    "controlla",
    "controllami",
    "libero",
    "liberi",
    "disponibile",
    "disponibili",
    "occupato",
    "occupati",
    "prenotazione",
    "cliente",
    "scrivi",
    "whatsapp",
    "modifica",
    "libera",
    "checkout",
    "check out",
  ]);
}

function isTableCountRequest(message: string) {
  const text = normalizeTableChoiceText(message);
  if (!text) return false;

  const hasCountSignal = textHasAny(text, [
    "quanti",
    "quante",
    "conteggio",
    "numero",
    "situazione tavoli",
  ]);

  const hasTableSignal =
    text.includes("tavolo") ||
    text.includes("tavoli") ||
    text.includes("table");

  return hasTableSignal && hasCountSignal;
}

function extractTableLabelHint(message: string) {
  const text = normalizeTableChoiceText(message);

  const explicit =
    text.match(/\btavolo\s+([a-z0-9]{1,8})\b/i) ||
    text.match(/\btav\s+([a-z0-9]{1,8})\b/i);

  if (explicit?.[1]) {
    return normalizeTableChoiceText(explicit[1]);
  }

  return "";
}

function tableLooksFree(table: NoraTableChoiceRow) {
  const status = normalizeTableChoiceText(table.status);

  return (
    !table.reservationId &&
    (status.includes("free") ||
      status.includes("libero") ||
      status.includes("disponibile") ||
      status.includes("available") ||
      status === "stato non indicato")
  );
}

function tableLooksOccupied(table: NoraTableChoiceRow) {
  const status = normalizeTableChoiceText(table.status);

  return (
    Boolean(table.reservationId) ||
    status.includes("occup") ||
    status.includes("busy") ||
    status.includes("seated") ||
    status.includes("sedut")
  );
}

function tableMatchesExactHint(table: NoraTableChoiceRow, labelHint: string) {
  const hint = normalizeTableChoiceText(labelHint);
  if (!hint) return true;

  const tableKey = normalizeTableChoiceText(table.tableKey);
  const label = normalizeTableChoiceText(table.label)
    .replace(/^tavolo\s+/, "")
    .replace(/^tav\s+/, "");

  return tableKey === hint || label === hint;
}

function filterTablesForMessage(args: {
  message: string;
  tables: NoraTableChoiceRow[];
}) {
  const text = normalizeTableChoiceText(args.message);
  const labelHint = extractTableLabelHint(args.message);

  let next = args.tables;

  if (labelHint) {
    next = next.filter((table) => tableMatchesExactHint(table, labelHint));
  }

  if (textHasAny(text, ["libero", "liberi", "disponibile", "disponibili"])) {
    next = next.filter(tableLooksFree);
  }

  if (textHasAny(text, ["occupato", "occupati", "seduto", "seduti"])) {
    next = next.filter(tableLooksOccupied);
  }

  const tenantAreaHint =
    Array.from(
      new Set(args.tables.map((table) => table.area).filter(Boolean)),
    ).find((areaName) =>
      tenantAreaNameMatchesMessage({
        message: args.message,
        areaName,
      }),
    ) || "";

  if (tenantAreaHint) {
    const normalizedTenantAreaHint = normalizeTableChoiceText(tenantAreaHint);

    next = next.filter((table) =>
      normalizeTableChoiceText(table.area).includes(normalizedTenantAreaHint),
    );
  }

  return next.slice(0, 8);
}

async function fetchTableChoices(args: {
  restaurantId?: string | null;
}): Promise<NoraTableChoiceRow[]> {
  const restaurantId = String(args.restaurantId || "").trim();
  if (!restaurantId) return [];

  const db = getDbClientOrNull();
  if (!db) return [];

  const [{ data: tablesData, error: tablesError }, { data: areasData }] =
    await Promise.all([
      db
        .from("table_occupancy")
        .select("*")
        .eq("restaurant_id", restaurantId)
        .order("table_number", { ascending: true })
        .limit(120),
      db
        .from("restaurant_areas")
        .select("id,name")
        .eq("restaurant_id", restaurantId),
    ]);

  if (tablesError || !Array.isArray(tablesData)) {
    return [];
  }

  const areaNameById = new Map<string, string>();

  if (Array.isArray(areasData)) {
    for (const area of areasData) {
      const id = String(area?.id || "").trim();
      const name = String(area?.name || "").trim();
      if (id && name) areaNameById.set(id, name);
    }
  }

  return tablesData
    .map((row: Record<string, unknown>) => {
      const areaId = String(row.area_id || "").trim();
      const areaName = areaNameById.get(areaId);

      return normalizeTableRow({
        ...row,
        area_name: areaName || row.area_name || row.area || "",
      });
    })
    .filter((table: NoraTableChoiceRow | null): table is NoraTableChoiceRow =>
      Boolean(table),
    );
}

function buildTableSelectionChoiceCard(tables: NoraTableChoiceRow[]) {
  return buildTableChoiceCard({
    title: "Quale tavolo vuoi aprire?",
    subtitle: "Ne ho trovati più di uno. Scegli quello giusto e continuo da lì.",
    tables: tables.map((table, index) => ({
      tableId: table.id,
      tableNumber: table.tableKey,
      tableName: table.label,
      area: table.area,
      status: table.status,
      pax: table.pax,
      customerName: table.customerName,
      reservationId: table.reservationId,
      target: buildTableMapTarget(table),
      badge: `Scelta ${index + 1}`,
      quickReply: String(index + 1),
      actionLabel: "Apri in sala",
      tone: tableLooksFree(table) ? "positive" : "default",
    })),
  });
}

function buildTableMapTarget(table: NoraTableChoiceRow) {
  const params = new URLSearchParams();

  if (table.areaId) params.set("areaId", table.areaId);
  if (table.id) params.set("tableId", table.id);
  if (table.reservationId) params.set("reservationId", table.reservationId);

  const query = params.toString();

  return query
    ? `/admin/tables/advanced-page?${query}`
    : "/admin/tables/advanced-page";
}

function buildSingleTableActionChoiceCard(table: NoraTableChoiceRow) {
  const tableRef = table.label;
  const hasReservation = Boolean(table.reservationId);

  return buildOperationalChoiceCard({
    title: `Cosa vuoi fare su ${tableRef}?`,
    subtitle: [
      table.area,
      table.status,
      table.pax ? `${table.pax} pax` : "",
      table.customerName,
    ]
      .filter(Boolean)
      .join(" · "),
    options: [
      {
        label: "Apri in sala",
        subtitle: "Apre la sala direttamente su questo tavolo.",
        badge: "Sala",
        target: buildTableMapTarget(table),
        quickReply: `apri in sala ${tableRef}`,
        actionLabel: "Apri",
        tone: "positive",
      },
      {
        label: "Scrivi al cliente",
        subtitle: hasReservation
          ? "Prepara WhatsApp partendo dal tavolo selezionato."
          : "Se non c’è prenotazione collegata, Nora ti chiederà il contatto.",
        badge: "WhatsApp",
        quickReply: `scrivi al cliente del ${tableRef}`,
        actionLabel: "Scrivi",
      },
      {
        label: "Modifica prenotazione",
        subtitle: hasReservation
          ? "Aggancia la prenotazione collegata e chiede cosa cambiare."
          : "Prima serve individuare la prenotazione collegata.",
        badge: "Modifica",
        quickReply: `modifica la prenotazione del ${tableRef}`,
        actionLabel: "Modifica",
      },
      {
        label: "Libera tavolo",
        subtitle: "Ti porta alla sala tavoli senza fare checkout automatici non verificati.",
        badge: "Fine",
        quickReply: `libera ${tableRef}`,
        actionLabel: "Libera",
        tone: "danger",
      },
    ],
  });
}

async function fetchReservationLiteById(args: {
  restaurantId?: string | null;
  reservationId?: string | null;
}): Promise<ReservationRowLite | null> {
  const restaurantId = String(args.restaurantId || "").trim();
  const reservationId = String(args.reservationId || "").trim();

  if (!restaurantId || !reservationId) return null;

  const db = getDbClientOrNull();
  if (!db) return null;

  const { data, error } = await db
    .from("reservations")
    .select("id,name,phone,date,time,pax,area,notes,status")
    .eq("restaurant_id", restaurantId)
    .eq("id", reservationId)
    .maybeSingle();

  if (error || !data) return null;

  return {
    id: String(data.id || reservationId),
    name: String(data.name || ""),
    phone: normPhone(data.phone),
    date: normalizeDraftDateValue(data.date),
    time: normalizeDraftTimeValue(data.time),
    pax:
      typeof data.pax === "number" && Number.isFinite(data.pax)
        ? data.pax
        : 1,
    area: String(data.area || ""),
    notes: String(data.notes || ""),
    status: String(data.status || ""),
  } as ReservationRowLite;
}

function buildTableCustomerWhatsAppText(table: NoraTableChoiceRow) {
  const name = String(table.customerName || "").trim();
  const greeting = name ? `Buonasera ${name},` : "Buonasera,";

  return [
    greeting,
    "",
    `la contattiamo dal ristorante per la prenotazione collegata a ${table.label}.`,
    "",
    "Ci scriva pure qui se ha bisogno di aggiornarci su orario, persone o altre necessità.",
  ].join("\n");
}

function readSelectedTableFromActionFlow(
  activeFlow: ReturnType<typeof getActiveFlow>,
): NoraTableChoiceRow | null {
  const data =
    activeFlow?.data && typeof activeFlow.data === "object"
      ? (activeFlow.data as Record<string, unknown>)
      : {};

  if (String(data.topic || "") !== "table_action") return null;

  const raw = data.selectedTable;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;

  return normalizeTableRow(raw as Record<string, unknown>);
}

async function handleSelectedTableActionFlow(args: {
  message: string;
  parsed: ParsedIntent;
  activeFlow: ReturnType<typeof getActiveFlow>;
  restaurantId?: string | null;
}): Promise<AssistantReply | null> {
  const table = readSelectedTableFromActionFlow(args.activeFlow);
  if (!table) return null;

  const text = normalizeTableChoiceText(args.message);

  const wantsOpenTables = textHasAny(text, [
    "vai al tavolo",
    "apri tavolo",
    "apri il tavolo",
    "apri sala tavoli",
    "sala tavoli",
    "apri tavoli",
    "vista tavoli",
    "mappa tavoli",
    "cockpit",
  ]);

  if (wantsOpenTables) {
    return buildReply(
      `Ti apro la mappa tavoli direttamente su ${table.label}.`,
      {
        type: "navigate",
        target: buildTableMapTarget(table),
      },
      {
        intent: args.parsed,
        tableActionHandled: "open_tables",
        selectedTable: table,
        flowSuggested: {
          type: "generic_operational_support",
          step: 2,
          data: {
            topic: "table_action",
            selectedTable: table,
          },
        },
      },
    );
  }

  const wantsCustomerMessage =
    textHasAny(text, [
      "scrivi",
      "messaggio",
      "whatsapp",
      "cliente",
      "ospite",
      "manda",
      "mandala",
      "mandalo",
      "invia",
    ]) && !textHasAny(text, ["modifica", "libera", "checkout", "check out"]);

  if (wantsCustomerMessage) {
    const pendingMessageToSend = buildPendingWhatsAppMessagePayload({
      text: buildTableCustomerWhatsAppText(table),
      source: "table_customer_message",
      audienceHint: "customer",
    });

    return buildReply(
      table.reservationId
        ? `Preparo WhatsApp per il cliente collegato a ${table.label}. Scegli il destinatario giusto.`
        : `Preparo WhatsApp per ${table.label}. Non vedo una prenotazione collegata sicura, quindi scegli o indicami il contatto.`,
      { type: "none" },
      {
        intent: args.parsed,
        assistantChoiceCard: buildWhatsAppRecipientChoiceCard({
          audienceHint: "customer",
        }),
        tableActionHandled: "write_customer",
        selectedTable: table,
        flowSuggested: {
          type: "generic_operational_support",
          step: 1,
          data: {
            topic: "whatsapp_recipient_selection",
            pendingMessageToSend,
            whatsappRecipientKind: "customer",
            whatsappRecipientCandidates: [],
            sourceTable: table,
          },
        },
      },
    );
  }

  const wantsModifyReservation = textHasAny(text, [
    "modifica",
    "modificare",
    "aggiorna",
    "aggiornare",
    "cambia",
    "sposta",
    "prenotazione",
  ]);

  if (wantsModifyReservation) {
    if (!table.reservationId) {
      return buildReply(
        `Su ${table.label} non vedo una prenotazione collegata in modo sicuro. Dimmi nome cliente, telefono o orario e la recupero prima di modificarla.`,
        { type: "none" },
        {
          intent: args.parsed,
          tableActionHandled: "modify_missing_reservation",
          selectedTable: table,
          flowSuggested: {
            type: "generic_operational_support",
            step: 2,
            data: {
              topic: "table_action",
              selectedTable: table,
            },
          },
        },
      );
    }

    const reservation = await fetchReservationLiteById({
      restaurantId: args.restaurantId ?? null,
      reservationId: table.reservationId,
    });

    if (!reservation) {
      return buildReply(
        `Vedo un collegamento prenotazione su ${table.label}, ma non riesco a leggerla in modo affidabile. Ti apro la mappa tavoli su quel tavolo, così lo controlli prima di modificarlo.`,
        {
          type: "navigate",
          target: buildTableMapTarget(table),
        },
        {
          intent: args.parsed,
          tableActionHandled: "modify_reservation_not_readable",
          selectedTable: table,
        },
      );
    }

    return buildReply(
      `Ho agganciato la prenotazione di ${reservation.name || table.customerName || table.label}.\n\nDimmi solo cosa vuoi cambiare: persone, orario, area, nome o note. Prima di salvare ti chiedo conferma.`,
      { type: "none" },
      {
        intent: args.parsed,
        tableActionHandled: "modify_reservation_ready",
        selectedTable: table,
        reservationId: reservation.id,
        flowSuggested: {
          type: "confirm_reservation_update",
          step: 1,
          data: buildPendingUpdateFlowFromReservation({
            reservation,
            restaurantId: String(args.restaurantId || ""),
            draft: {},
          }),
        },
      },
    );
  }

  const wantsFreeTable = textHasAny(text, [
    "libera",
    "liberare",
    "checkout",
    "check out",
    "chiudi tavolo",
    "fine tavolo",
  ]);

  if (wantsFreeTable) {
    return buildReply(
      `Per ${table.label} ti apro la mappa tavoli. Non faccio ancora checkout automatico da Nora finché non agganciamo l’azione reale già verificata: meglio non liberare un tavolo sbagliato.`,
      {
        type: "navigate",
        target: buildTableMapTarget(table),
      },
      {
        intent: args.parsed,
        tableActionHandled: "free_table_guarded",
        selectedTable: table,
        flowSuggested: {
          type: "generic_operational_support",
          step: 2,
          data: {
            topic: "table_action",
            selectedTable: table,
          },
        },
      },
    );
  }

  return null;
}

function assistantTableCandidateToNoraTableRow(
  candidate?: AssistantTableCandidate | null,
): NoraTableChoiceRow | null {
  if (!candidate) return null;

  const id = String(candidate.id || "").trim();
  const tableName = String(candidate.tableName || "").trim();
  if (!id || !tableName) return null;

  const tableNumber = String(candidate.tableNumber || "").trim();
  const tableKey =
    normalizeTableChoiceText(tableNumber || tableName).replace(
      /^tavolo\s+/,
      "",
    ) || id.slice(0, 6);

  return {
    id,
    label: tableName,
    tableKey,
    areaId: String(candidate.areaId || "").trim(),
    area: String(candidate.area || "").trim() || "Area non indicata",
    status: String(candidate.status || "").trim() || "stato non indicato",
    pax:
      typeof candidate.pax === "number" && Number.isFinite(candidate.pax)
        ? candidate.pax
        : null,
    reservationId: String(candidate.reservationId || "").trim() || null,
    customerName: String(candidate.reservationName || "").trim(),
  };
}

function readAssistantTableCandidatesFromFlow(
  activeFlow: ReturnType<typeof getActiveFlow>,
): AssistantTableCandidate[] {
  const data =
    activeFlow?.data && typeof activeFlow.data === "object"
      ? (activeFlow.data as Record<string, unknown>)
      : {};

  const rawCandidates = Array.isArray(data.assistantTableCandidates)
    ? data.assistantTableCandidates
    : [];

  return rawCandidates
    .map((item) => {
      if (!item || typeof item !== "object" || Array.isArray(item)) return null;

      const candidate = item as AssistantTableCandidate;
      const id = String(candidate.id || "").trim();
      const tableName = String(candidate.tableName || "").trim();

      if (!id || !tableName) return null;

      return {
        ...candidate,
        id,
        tableName,
      };
    })
    .filter(
      (
        candidate: AssistantTableCandidate | null,
      ): candidate is AssistantTableCandidate => Boolean(candidate),
    );
}

function readTableSelectionCandidatesFromFlow(
  activeFlow: ReturnType<typeof getActiveFlow>,
): NoraTableChoiceRow[] {
  const data =
    activeFlow?.data && typeof activeFlow.data === "object"
      ? (activeFlow.data as Record<string, unknown>)
      : {};

  const rawCandidates = Array.isArray(data.tableCandidates)
    ? data.tableCandidates
    : [];

  return rawCandidates
    .map((item) =>
      item && typeof item === "object"
        ? normalizeTableRow(item as Record<string, unknown>)
        : null,
    )
    .filter((table: NoraTableChoiceRow | null): table is NoraTableChoiceRow =>
      Boolean(table),
    );
}

function pickTableFromSelectionMessage(args: {
  message: string;
  candidates: NoraTableChoiceRow[];
}) {
  const index = readHumanChoiceIndex(args.message);

  if (index != null) {
    return args.candidates[index] || null;
  }

  const normalized = normalizeTableChoiceText(args.message);
  if (!normalized) return null;

  const labelHint = extractTableLabelHint(args.message);

  if (labelHint) {
    return (
      args.candidates.find((table) =>
        tableMatchesExactHint(table, labelHint),
      ) || null
    );
  }

  return (
    args.candidates.find((table) => {
      const haystack = normalizeTableChoiceText(
        `${table.label} ${table.tableKey} ${table.area} ${table.status}`,
      );
      return haystack.includes(normalized);
    }) || null
  );
}

async function handleTableOperationalChoice(args: {
  message: string;
  parsed: ParsedIntent;
  activeFlow: ReturnType<typeof getActiveFlow>;
  restaurantId?: string | null;
}): Promise<AssistantReply | null> {
  const activeFlowData =
    args.activeFlow?.data && typeof args.activeFlow.data === "object"
      ? (args.activeFlow.data as Record<string, unknown>)
      : {};

  const assistantTableChoices = await resolveAssistantTableChoices({
    db: getDbClientOrNull(),
    message: args.message,
    restaurantId: args.restaurantId ?? null,
    previousCandidates: readAssistantTableCandidatesFromFlow(args.activeFlow),
  });

  if (assistantTableChoices.status !== "none") {
    const selectedLegacyTable =
      assistantTableChoices.status === "single"
        ? assistantTableCandidateToNoraTableRow(
            assistantTableChoices.selectedTable,
          )
        : null;

    return buildReply(
      assistantTableChoices.answer,
      { type: "none" },
      {
        intent: args.parsed,
        assistantChoiceCard:
          assistantTableChoices.assistantChoiceCard || undefined,
        tableChoicesFound: assistantTableChoices.candidates.length,
        selectedAssistantTable:
          assistantTableChoices.status === "single"
            ? assistantTableChoices.selectedTable
            : undefined,
        selectedTable: selectedLegacyTable || undefined,
        flowSuggested:
          assistantTableChoices.status === "single" ||
          assistantTableChoices.status === "candidates"
            ? {
                type: "generic_operational_support",
                step: assistantTableChoices.status === "single" ? 2 : 1,
                data: {
                  topic:
                    assistantTableChoices.status === "single"
                      ? "table_action"
                      : "assistant_table_selection",
                  assistantTableCandidates: assistantTableChoices.candidates,
                  selectedAssistantTable:
                    assistantTableChoices.status === "single"
                      ? assistantTableChoices.selectedTable
                      : null,
                  selectedTable: selectedLegacyTable,
                },
              }
            : undefined,
      },
    );
  }

  const selectedTableActionReply = await handleSelectedTableActionFlow({
    message: args.message,
    parsed: args.parsed,
    activeFlow: args.activeFlow,
    restaurantId: args.restaurantId ?? null,
  });

  if (selectedTableActionReply) {
    return selectedTableActionReply;
  }

  const isTableSelectionFlow =
    String(activeFlowData.topic || "") === "table_selection";

  if (isTableSelectionFlow) {
    const previousCandidates = readTableSelectionCandidatesFromFlow(
      args.activeFlow,
    );

    const selected = pickTableFromSelectionMessage({
      message: args.message,
      candidates: previousCandidates,
    });

    if (selected) {
      return buildReply(
        `Ho selezionato ${selected.label}. Scegli cosa vuoi fare.`,
        { type: "none" },
        {
          intent: args.parsed,
          assistantChoiceCard: buildSingleTableActionChoiceCard(selected),
          flowSuggested: {
            type: "generic_operational_support",
            step: 2,
            data: {
              topic: "table_action",
              selectedTable: selected,
            },
          },
        },
      );
    }
  }

  if (!isTableOperationalRequest(args.message)) return null;

  const restaurantId = String(args.restaurantId || "").trim();
  if (!restaurantId) {
    return buildReply(
      "Non riesco a leggere i tavoli perché manca il ristorante attivo.",
      { type: "none" },
      {
        intent: args.parsed,
        tableChoiceError: "missing_restaurant_id",
      },
    );
  }

  const allTables = await fetchTableChoices({ restaurantId });

  if (isTableCountRequest(args.message)) {
    const text = normalizeTableChoiceText(args.message);
    const freeTables = allTables.filter(tableLooksFree);
    const occupiedTables = allTables.filter(tableLooksOccupied);

    if (textHasAny(text, ["occupato", "occupati", "seduto", "seduti"])) {
      return buildReply(
        `Al momento vedo ${occupiedTables.length} tavoli occupati su ${allTables.length}.`,
        { type: "none" },
        {
          intent: args.parsed,
          tableCountMode: "occupied",
          tableCountTotal: allTables.length,
          tableCountOccupied: occupiedTables.length,
          tableCountFree: freeTables.length,
          assistantChoiceCard: undefined,
          flowSuggested: undefined,
        },
      );
    }

    return buildReply(
      `Al momento vedo ${freeTables.length} tavoli liberi su ${allTables.length}.`,
      { type: "none" },
      {
        intent: args.parsed,
        tableCountMode: "free",
        tableCountTotal: allTables.length,
        tableCountOccupied: occupiedTables.length,
        tableCountFree: freeTables.length,
        assistantChoiceCard: undefined,
        flowSuggested: undefined,
      },
    );
  }

  const tables = filterTablesForMessage({
    message: args.message,
    tables: allTables,
  });

  if (!tables.length) {
    return buildReply(
      "Non trovo un tavolo compatibile con questa richiesta. Dimmi numero tavolo, area o se vuoi vedere quelli liberi.",
      { type: "none" },
      {
        intent: args.parsed,
        tableChoiceEmpty: true,
      },
    );
  }

  if (tables.length === 1) {
    const table = tables[0];

    return buildReply(
      `Ho trovato ${table.label}. Scegli cosa vuoi fare.`,
      { type: "none" },
      {
        intent: args.parsed,
        assistantChoiceCard: buildSingleTableActionChoiceCard(table),
        flowSuggested: {
          type: "generic_operational_support",
          step: 2,
          data: {
            topic: "table_action",
            selectedTable: table,
          },
        },
      },
    );
  }

  return buildReply(
    "Ho trovato più tavoli compatibili. Scegli quello giusto.",
    { type: "none" },
    {
      intent: args.parsed,
      assistantChoiceCard: buildTableSelectionChoiceCard(tables),
      tableChoicesFound: tables.length,
      flowSuggested: {
        type: "generic_operational_support",
        step: 1,
        data: {
          topic: "table_selection",
          tableCandidates: tables,
        },
      },
    },
  );
}

function isUnassignedReservationRequest(message: string) {
  const text = normalizeOperationalCheckText(message);
  if (!text) return false;

  const hasReservationScope = textHasAny(text, [
    "prenotazione",
    "prenotazioni",
    "prenotati",
    "ospiti",
    "clienti",
  ]);

  const hasUnassignedSignal = textHasAny(text, [
    "senza tavolo",
    "senza tavoli",
    "non assegnate",
    "non assegnati",
    "da assegnare",
    "da piazzare",
    "da sistemare",
    "ancora da assegnare",
    "ancora da piazzare",
    "chi devo assegnare",
    "chi devo ancora assegnare",
    "chi manca da assegnare",
    "rimaste da assegnare",
    "rimasti da assegnare",
    "prenotazioni rimaste",
  ]);

  const hasTableAssignmentScope = textHasAny(text, [
    "tavolo",
    "tavoli",
    "sala",
    "assegna",
    "assegnare",
    "piazzare",
    "sistemare",
  ]);

  return hasReservationScope && hasUnassignedSignal && hasTableAssignmentScope;
}

function extractUnassignedReservationFilters(
  message: string,
): NoraUnassignedReservationFilters {
  const text = normalizeOperationalCheckText(message);

  const timeMatch =
    text.match(/\b([01]?\d|2[0-3])[:. ]([0-5]\d)\b/) ||
    text.match(/\balle\s+([01]?\d|2[0-3])[:. ]?([0-5]\d)?\b/);

  const hour = timeMatch?.[1] ? String(timeMatch[1]).padStart(2, "0") : "";
  const minute =
    timeMatch?.[2] && /^\d{2}$/.test(timeMatch[2])
      ? timeMatch[2]
      : "";

  const timeHint = hour ? (minute ? `${hour}:${minute}` : hour) : "";

  return {
    areaHint: "",
    timeHint,
  };
}

function reservationMatchesUnassignedFilters(args: {
  reservation: NoraUnassignedReservationRow;
  filters: NoraUnassignedReservationFilters;
}) {
  const reservationArea = normalizeOperationalCheckText(args.reservation.area);
  const reservationTime = String(args.reservation.time || "").trim();

  const areaHint = normalizeOperationalCheckText(args.filters.areaHint);
  const timeHint = String(args.filters.timeHint || "").trim();

  if (areaHint && !reservationArea.includes(areaHint)) {
    return false;
  }

  if (timeHint) {
    if (timeHint.includes(":")) {
      return reservationTime === timeHint;
    }

    return reservationTime.startsWith(`${timeHint}:`);
  }

  return true;
}

function buildUnassignedReservationFilterLabel(
  filters: NoraUnassignedReservationFilters,
) {
  const bits = [
    filters.areaHint ? `area ${filters.areaHint}` : "",
    filters.timeHint
      ? filters.timeHint.includes(":")
        ? `ore ${filters.timeHint}`
        : `fascia ${filters.timeHint}:00`
      : "",
  ].filter(Boolean);

  return bits.join(" · ");
}

function normalizeUnassignedReservationRow(
  row: Record<string, unknown>,
): NoraUnassignedReservationRow | null {
  const id = String(row.id || "").trim();
  if (!id) return null;

  const name = String(row.name || row.customer_name || "").trim() || "Ospite";
  const phone = normPhone(row.phone);
  const date = normalizeDraftDateValue(row.date);
  const time = normalizeDraftTimeValue(row.time);
  const area = String(row.area || "").trim();
  const status = String(row.status || "").trim();

  const rawPax = row.pax;
  const pax =
    typeof rawPax === "number" && Number.isFinite(rawPax)
      ? rawPax
      : Number.isFinite(Number(rawPax))
        ? Number(rawPax)
        : null;

  return {
    id,
    name,
    phone,
    date,
    time,
    pax,
    area,
    status,
  };
}

function buildReservationFloorPlanTarget(reservationId: string) {
  const id = String(reservationId || "").trim();
  if (!id) return "/admin/tables/advanced-page";

  const params = new URLSearchParams();
  params.set("reservationId", id);

  return `/admin/tables/advanced-page?${params.toString()}`;
}

function buildUnassignedReservationChoiceCard(
  reservations: NoraUnassignedReservationRow[],
) {
  return buildOperationalChoiceCard({
    title: "Quale prenotazione vuoi sistemare?",
    subtitle: "Apro la sala con la prenotazione pronta nel dock.",
    options: reservations.slice(0, 8).map((reservation, index) => ({
      label: reservation.name || `Prenotazione ${index + 1}`,
      subtitle: [
        reservation.time || "Orario non indicato",
        reservation.pax != null ? `${reservation.pax} pax` : "",
        reservation.area || "Area non indicata",
      ]
        .filter(Boolean)
        .join(" · "),
      badge: `Da assegnare ${index + 1}`,
      target: buildReservationFloorPlanTarget(reservation.id),
      quickReply: String(index + 1),
      actionLabel: "Apri in sala",
      tone: index === 0 ? "positive" : "default",
    })),
  });
}

function buildUnassignedReservationAnswer(args: {
  reservations: NoraUnassignedReservationRow[];
  filters?: NoraUnassignedReservationFilters;
}) {
  const reservations = args.reservations;
  const filterLabel = args.filters
    ? buildUnassignedReservationFilterLabel(args.filters)
    : "";

  if (!reservations.length) {
    return filterLabel
      ? `Non vedo prenotazioni di oggi ancora senza tavolo per ${filterLabel}.`
      : "Non vedo prenotazioni di oggi ancora senza tavolo.";
  }

  const intro =
    reservations.length === 1
      ? filterLabel
        ? `Vedo 1 prenotazione di oggi ancora senza tavolo per ${filterLabel}.`
        : "Vedo 1 prenotazione di oggi ancora senza tavolo."
      : filterLabel
        ? `Vedo ${reservations.length} prenotazioni di oggi ancora senza tavolo per ${filterLabel}.`
        : `Vedo ${reservations.length} prenotazioni di oggi ancora senza tavolo.`;

  const lines = reservations.slice(0, 8).map((reservation, index) => {
    const bits = [
      reservation.time || "—",
      reservation.pax != null ? `${reservation.pax} pax` : "",
      reservation.area || "area non indicata",
    ].filter(Boolean);

    return `${index + 1}. ${reservation.name || "Ospite"} · ${bits.join(" · ")}`;
  });

  const tail =
    reservations.length > 8
      ? `\n\nTi mostro le prime 8. Se vuoi restringiamo per area o orario.`
      : "";

  return [
    intro,
    "",
    ...lines,
    "",
    "Clicca una card per aprire la sala con quella prenotazione pronta da assegnare.",
    tail,
  ]
    .join("\n")
    .trim();
}

async function fetchTenantAreaNames(args: {
  restaurantId?: string | null;
}): Promise<string[]> {
  const restaurantId = String(args.restaurantId || "").trim();
  if (!restaurantId) return [];

  const db = getDbClientOrNull();
  if (!db) return [];

  const { data, error } = await db
    .from("restaurant_areas")
    .select("name")
    .eq("restaurant_id", restaurantId)
    .order("name", { ascending: true });

  if (error || !Array.isArray(data)) return [];

  return data
    .map((row: Record<string, unknown>) => String(row.name || "").trim())
    .filter(Boolean);
}

function serviceOrderDepartmentKey(value: unknown) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/gi, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 60);
}

async function fetchTenantServiceOrderDepartments(args: {
  restaurantId?: string | null;
}): Promise<Array<{ id: string | null; key: string; label: string }>> {
  const restaurantId = String(args.restaurantId || "").trim();
  if (!restaurantId) return [];

  const db = getDbClientOrNull();
  if (!db) return [];

  const { data, error } = await db
    .from("ops_departments")
    .select("id,name,is_active,sort_order")
    .eq("restaurant_id", restaurantId)
    .eq("is_active", true)
    .order("sort_order", { ascending: true })
    .order("name", { ascending: true });

  if (error || !Array.isArray(data)) return [];

  return data
    .map((row: Record<string, unknown>) => {
      const label = String(row.name || "").trim().slice(0, 80);
      if (!label) return null;
      const id = String(row.id || "").trim() || null;
      return {
        id,
        key: serviceOrderDepartmentKey(label) || serviceOrderDepartmentKey(id) || "reparto",
        label,
      };
    })
    .filter((dept): dept is { id: string | null; key: string; label: string } => Boolean(dept));
}

function escapeTenantAreaRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function isGenericTenantAreaName(areaName: string) {
  const normalized = normalizeOperationalCheckText(areaName);

  return (
    normalized === "sala" ||
    normalized === "bar" ||
    normalized === "ristorante" ||
    normalized === "locale"
  );
}

function tenantAreaNameMatchesMessage(args: {
  message: string;
  areaName: string;
}) {
  const text = normalizeOperationalCheckText(args.message);
  const area = normalizeOperationalCheckText(args.areaName);

  if (!text || !area) return false;

  if (!isGenericTenantAreaName(area)) {
    return text.includes(area);
  }

  const escapedArea = escapeTenantAreaRegExp(area);

  const explicitAreaPatterns = [
    new RegExp(`\\barea\\s+${escapedArea}\\b`, "i"),
    new RegExp(`\\bzona\\s+${escapedArea}\\b`, "i"),
    new RegExp(`\\bsettore\\s+${escapedArea}\\b`, "i"),
    new RegExp(`\\breparto\\s+${escapedArea}\\b`, "i"),
    new RegExp(`\\bin\\s+${escapedArea}\\b`, "i"),
    new RegExp(`\\bnel\\s+${escapedArea}\\b`, "i"),
    new RegExp(`\\bnella\\s+${escapedArea}\\b`, "i"),
    new RegExp(`\\ball?\\s+${escapedArea}\\b`, "i"),
  ];

  return explicitAreaPatterns.some((pattern) => pattern.test(text));
}

function matchTenantAreaHint(args: {
  message: string;
  areaNames: string[];
}) {
  return (
    args.areaNames.find((areaName) =>
      tenantAreaNameMatchesMessage({
        message: args.message,
        areaName,
      }),
    ) || ""
  );
}



async function fetchTodayUnassignedReservations(args: {
  restaurantId?: string | null;
}): Promise<NoraUnassignedReservationRow[]> {
  const restaurantId = String(args.restaurantId || "").trim();
  if (!restaurantId) return [];

  const db = getDbClientOrNull();
  if (!db) return [];

  const today = getLocalISODate();

  const { data, error } = await db
    .from("reservations")
    .select("id, restaurant_id, name, phone, date, time, pax, area, table_number, status")
    .eq("restaurant_id", restaurantId)
    .eq("date", today)
    .is("table_number", null)
    .order("time", { ascending: true })
    .limit(30);

  if (error || !Array.isArray(data)) return [];

  return data
    .filter((row: Record<string, unknown>) => {
      const status = normalizeOperationalCheckText(String(row.status || ""));
      return (
        status !== "cancelled" &&
        status !== "canceled" &&
        status !== "annullata" &&
        status !== "annullato" &&
        status !== "no show" &&
        status !== "no_show"
      );
    })
    .map((row: Record<string, unknown>) =>
      normalizeUnassignedReservationRow(row),
    )
    .filter(
      (
        reservation: NoraUnassignedReservationRow | null,
      ): reservation is NoraUnassignedReservationRow => Boolean(reservation),
    );
}

function readUnassignedReservationCandidatesFromFlow(
  activeFlow: ReturnType<typeof getActiveFlow>,
): NoraUnassignedReservationRow[] {
  const data =
    activeFlow?.data && typeof activeFlow.data === "object"
      ? (activeFlow.data as Record<string, unknown>)
      : {};

  const raw = Array.isArray(data.unassignedReservationCandidates)
    ? data.unassignedReservationCandidates
    : [];

  return raw
    .map((item) =>
      item && typeof item === "object"
        ? normalizeUnassignedReservationRow(item as Record<string, unknown>)
        : null,
    )
    .filter(
      (
        reservation: NoraUnassignedReservationRow | null,
      ): reservation is NoraUnassignedReservationRow => Boolean(reservation),
    );
}

function pickUnassignedReservationFromMessage(args: {
  message: string;
  candidates: NoraUnassignedReservationRow[];
}) {
  const index = readHumanChoiceIndex(args.message);

  if (index != null) {
    return args.candidates[index] || null;
  }

  const normalized = normalizeOperationalCheckText(args.message);
  if (!normalized) return null;

  return (
    args.candidates.find((reservation) => {
      const haystack = normalizeOperationalCheckText(
        `${reservation.name} ${reservation.phone} ${reservation.time} ${reservation.area}`,
      );
      return haystack.includes(normalized);
    }) || null
  );
}

async function handleUnassignedReservationChoice(args: {
  message: string;
  parsed: ParsedIntent;
  activeFlow: ReturnType<typeof getActiveFlow>;
  restaurantId?: string | null;
}): Promise<AssistantReply | null> {
  const activeFlowData =
    args.activeFlow?.data && typeof args.activeFlow.data === "object"
      ? (args.activeFlow.data as Record<string, unknown>)
      : {};

  const isSelectionFlow =
    String(activeFlowData.topic || "") === "unassigned_reservation_selection";

  if (isSelectionFlow) {
    const previousCandidates = readUnassignedReservationCandidatesFromFlow(
      args.activeFlow,
    );

    const selected = pickUnassignedReservationFromMessage({
      message: args.message,
      candidates: previousCandidates,
    });

    if (selected) {
      return buildReply(
        `Ti apro la sala con ${selected.name || "questa prenotazione"} pronta da assegnare.`,
        {
          type: "navigate",
          target: buildReservationFloorPlanTarget(selected.id),
        },
        {
          intent: args.parsed,
          unassignedReservationPicked: selected,
          flowSuggested: {
            type: "generic_operational_support",
            step: 2,
            data: {
              topic: "unassigned_reservation_selection",
              selectedUnassignedReservation: selected,
              unassignedReservationCandidates: previousCandidates,
            },
          },
        },
      );
    }
  }

  if (!isUnassignedReservationRequest(args.message)) return null;

  const restaurantId = String(args.restaurantId || "").trim();

  if (!restaurantId) {
    return buildReply(
      "Non riesco a leggere le prenotazioni da assegnare perché manca il ristorante attivo.",
      { type: "none" },
      {
        intent: args.parsed,
        unassignedReservationError: "missing_restaurant_id",
      },
    );
  }

  const areaNames = await fetchTenantAreaNames({ restaurantId });
  const filters = {
    ...extractUnassignedReservationFilters(args.message),
    areaHint: matchTenantAreaHint({
      message: args.message,
      areaNames,
    }),
  };

  const allReservations = await fetchTodayUnassignedReservations({ restaurantId });
  const reservations = allReservations.filter((reservation) =>
    reservationMatchesUnassignedFilters({
      reservation,
      filters,
    }),
  );

  return buildReply(
    buildUnassignedReservationAnswer({
      reservations,
      filters,
    }),
    { type: "none" },
    {
      intent: args.parsed,
      unassignedReservationCount: reservations.length,
      unassignedReservationFilters: filters,
      assistantChoiceCard: reservations.length
        ? buildUnassignedReservationChoiceCard(reservations)
        : undefined,
      flowSuggested: reservations.length
        ? {
            type: "generic_operational_support",
            step: 1,
            data: {
              topic: "unassigned_reservation_selection",
              unassignedReservationCandidates: reservations.slice(0, 8),
            },
          }
        : undefined,
    },
  );
}

// ============================================================
// REPORT "SITUAZIONE OGGI" - DATI REALI DA SUPABASE
// ============================================================

const DEFAULT_SLOT_CAPACITY = 240;

interface TodayAreaStats {
  name: string;
  totalTables: number;
  occupiedTables: number;
  freeTables: number;
  loadPercent: number;
  paxToday: number;
  reservationsToday: number;
}

interface TodaySlotStatus {
  time: string;
  pax: number;
  reservations: number;
  capacity: number;
  loadPercent: number;
}

interface TodayStatusData {
  date: string;
  dateItalian: string;
  now: string;
  totalPax: number;
  totalReservations: number;
  areas: TodayAreaStats[];
  slots: TodaySlotStatus[];
  specialNotes: string[];
}

function formatItalianDate(isoDate: string): string {
  const [year, month, day] = isoDate.split("-");
  if (!year || !month || !day) return isoDate;
  return `${day}/${month}/${year}`;
}

async function getTodayOperationalStatus(
  restaurantId?: string | null,
): Promise<TodayStatusData> {
  const fallbackNow = new Date();
  const fallbackDate = getLocalISODate(fallbackNow);
  const fallbackTime = getLocalHHMM(fallbackNow);

  const emptyResult = (specialIssue?: string): TodayStatusData => ({
    date: fallbackDate,
    dateItalian: formatItalianDate(fallbackDate),
    now: fallbackTime,
    totalPax: 0,
    totalReservations: 0,
    areas: [],
    slots: [],
    specialNotes: specialIssue ? [specialIssue] : [],
  });

  const sb = getDbClientOrNull();
  if (!sb) {
    return emptyResult("Dati del giorno non disponibili in questo momento.");
  }

  try {
    const nowDate = new Date();
    const today = getLocalISODate(nowDate);
    const nowTime = getLocalHHMM(nowDate);

    const dateItalian = formatItalianDate(today);

    let areasQuery = sb.from("restaurant_areas").select("id, name, max_tables");
    if (restaurantId) areasQuery = areasQuery.eq("restaurant_id", restaurantId);

    const { data: areasData, error: areasError } = await areasQuery;
    if (areasError) {
      console.warn(
        "getTodayOperationalStatus restaurant_areas error:",
        areasError.message,
      );
    }
    const areas = areasData || [];

    let reservationsQuery = sb.from("reservations").select("*").eq("date", today);

    if (restaurantId) {
      reservationsQuery = reservationsQuery.eq("restaurant_id", restaurantId);
    }

    const { data: reservationsData, error: reservationsError } =
      await reservationsQuery;
    if (reservationsError) {
      console.warn(
        "getTodayOperationalStatus reservations error:",
        reservationsError.message,
      );
    }
    const reservations = (reservationsData || []).filter((r: any) => {
      const status = String(r?.status || "").toLowerCase();
      return (
        status !== "cancelled" && status !== "canceled" && status !== "no_show"
      );
    });

    const areaStatsMap = new Map<string, TodayAreaStats>();

    for (const a of areas as any[]) {
      areaStatsMap.set(a.name, {
        name: a.name,
        totalTables: 0,
        occupiedTables: 0,
        freeTables: 0,
        loadPercent: 0,
        paxToday: 0,
        reservationsToday: 0,
      });
    }

    if (!areas.length && reservations.length) {
      const uniqueAreas = Array.from(
        new Set(
          (reservations as any[]).map((r) => r.area).filter((a: any) => !!a),
        ),
      );
      for (const name of uniqueAreas) {
        if (!areaStatsMap.has(name)) {
          areaStatsMap.set(name, {
            name,
            totalTables: 0,
            occupiedTables: 0,
            freeTables: 0,
            loadPercent: 0,
            paxToday: 0,
            reservationsToday: 0,
          });
        }
      }
    }

    for (const r of reservations as any[]) {
      const areaName: string = r.area || "SENZA AREA";
      const pax: number =
        typeof r.pax === "number" && !isNaN(r.pax)
          ? r.pax
          : (r.adults ?? r.guests_adults ?? 0) +
              (r.children ?? r.guests_children ?? 0) ||
            1;

      if (!areaStatsMap.has(areaName)) {
        areaStatsMap.set(areaName, {
          name: areaName,
          totalTables: 0,
          occupiedTables: 0,
          freeTables: 0,
          loadPercent: 0,
          paxToday: 0,
          reservationsToday: 0,
        });
      }

      const current = areaStatsMap.get(areaName)!;
      current.paxToday += pax;
      current.reservationsToday += 1;
    }

    for (const a of areas as any[]) {
      let tablesQuery = sb
        .from("table_occupancy")
        .select("id, status, current_reservation_id")
        .eq("area_id", a.id);

      if (restaurantId) {
        tablesQuery = tablesQuery.eq("restaurant_id", restaurantId);
      }

      const { data: tablesData, error: tablesError } = await tablesQuery;
      if (tablesError) {
        console.warn(
          "getTodayOperationalStatus table_occupancy error:",
          tablesError.message,
        );
        continue;
      }

      const tables = tablesData || [];
      const totalTables = tables.length;

      const occupiedTables = tables.filter((t: any) => {
        if (t.current_reservation_id) return true;
        if (!t.status) return false;
        const st = String(t.status).toLowerCase();
        return st !== "free" && st !== "libero";
      }).length;

      const stats = areaStatsMap.get(a.name);
      if (stats) {
        stats.totalTables = totalTables;
        stats.occupiedTables = occupiedTables;
        stats.freeTables = Math.max(0, totalTables - occupiedTables);
        stats.loadPercent =
          stats.totalTables > 0
            ? Math.round((stats.occupiedTables / stats.totalTables) * 100)
            : 0;
      }
    }

    const areasStats = Array.from(areaStatsMap.values()).sort((a, b) =>
      a.name.localeCompare(b.name),
    );

    const slotMap = new Map<string, TodaySlotStatus>();

    for (const r of reservations as any[]) {
      const time: string = r.time || "??:??";
      const pax: number =
        typeof r.pax === "number" && !isNaN(r.pax)
          ? r.pax
          : (r.adults ?? r.guests_adults ?? 0) +
              (r.children ?? r.guests_children ?? 0) ||
            1;

      if (!slotMap.has(time)) {
        slotMap.set(time, {
          time,
          pax: 0,
          reservations: 0,
          capacity: DEFAULT_SLOT_CAPACITY,
          loadPercent: 0,
        });
      }

      const s = slotMap.get(time)!;
      s.pax += pax;
      s.reservations += 1;
    }

    const slots = Array.from(slotMap.values()).sort((a, b) =>
      a.time.localeCompare(b.time),
    );

    for (const s of slots) {
      s.loadPercent =
        s.capacity > 0 ? Math.round((s.pax / s.capacity) * 100) : 0;
    }

    const specialNotesSet = new Set<string>();

    for (const r of reservations as any[]) {
      const rawNotes =
        (r.notes || "").toString().toLowerCase() +
        " " +
        (r.special_requests || "").toString().toLowerCase();

      if (!rawNotes.trim()) continue;

      if (rawNotes.includes("compleann")) specialNotesSet.add("🎉 Compleanno");
      if (rawNotes.includes("torta")) specialNotesSet.add("🍰 Torta");
      if (rawNotes.includes("passeggin")) specialNotesSet.add("👶 Passeggino");
      if (rawNotes.includes("disab")) specialNotesSet.add("♿ Disabile");
    }

    const specialNotes = Array.from(specialNotesSet);

    const totalPax = (reservations as any[]).reduce((sum: number, r: any) => {
      const pax: number =
        typeof r.pax === "number" && !isNaN(r.pax)
          ? r.pax
          : (r.adults ?? r.guests_adults ?? 0) +
              (r.children ?? r.guests_children ?? 0) ||
            1;
      return sum + pax;
    }, 0);

    const totalReservations = reservations.length;

    return {
      date: today,
      dateItalian,
      now: nowTime,
      totalPax,
      totalReservations,
      areas: areasStats,
      slots,
      specialNotes,
    };
  } catch (err: any) {
    console.warn("getTodayOperationalStatus error (ignored):", err);
    return emptyResult("Dati del giorno non disponibili in questo momento.");
  }
}

function formatTodayStatusMarkdown(status: TodayStatusData): string {
  const {
    now,
    dateItalian,
    totalPax,
    totalReservations,
    areas,
    slots,
    specialNotes,
  } = status;

  let md = "";

  md += `## 📊 Situazione del locale - Oggi (${dateItalian})\n`;
  md += `*(aggiornato alle **${now}**)*\n\n`;

  const totalTables = areas.reduce((sum, a) => sum + a.totalTables, 0);
  const totalOccTables = areas.reduce((sum, a) => sum + a.occupiedTables, 0);
  const globalLoad =
    totalTables > 0 ? Math.round((totalOccTables / totalTables) * 100) : 0;

  md += `### 👥 Riepilogo generale\n`;
  md += `| Voce | Valore |\n`;
  md += `|------|--------|\n`;
  md += `| Ospiti totali | **${totalPax}** |\n`;
  md += `| Prenotazioni | **${totalReservations}** |\n`;
  md += `| Tavoli occupati (totale) | **${totalOccTables} / ${totalTables}** |\n`;
  md += `| Carico globale | **${globalLoad}%** |\n\n`;

  md += `### 🧩 Aree del locale\n`;
  if (!areas.length) {
    md += `Nessuna area configurata al momento.\n\n`;
  } else {
    for (const a of areas) {
      const icon =
        a.loadPercent >= 80 ? "🔴" : a.loadPercent >= 60 ? "🟡" : "🟢";
      md += `#### ${icon} ${a.name}\n`;
      md += `- Ospiti oggi: **${a.paxToday}**\n`;
      md += `- Prenotazioni: **${a.reservationsToday}**\n`;
      md += `- Tavoli: **${a.occupiedTables}/${a.totalTables} occupati**\n`;
      md += `- Carico tavoli: **${a.loadPercent}%**\n\n`;
    }
  }

  md += `### 🕒 Situazione fasce orarie\n`;
  if (!slots.length) {
    md += `Nessuna prenotazione registrata per oggi.\n\n`;
  } else {
    md += `| Orario | Prenotati | Prenotazioni | Capacità (stimata) | Carico |\n`;
    md += `|--------|-----------|--------------|---------------------|--------|\n`;
    for (const s of slots) {
      const icon =
        s.loadPercent >= 80 ? "🔴" : s.loadPercent >= 60 ? "🟡" : "🟢";
      md += `| ${s.time} | ${s.pax} | ${s.reservations} | ${s.capacity} | ${icon} ${s.loadPercent}% |\n`;
    }
    md += `\n`;
  }

  md += `### 🎂 Note operative speciali\n`;
  if (!specialNotes.length) {
    md += `Nessuna nota speciale rilevata nelle prenotazioni.\n\n`;
  } else {
    for (const note of specialNotes) {
      md += `- ${note}\n`;
    }
    md += `\n`;
  }

  md += `### ⚠️ Criticità e raccomandazioni\n`;
  const criticalSlots = slots.filter((s) => s.loadPercent >= 80);
  if (!criticalSlots.length && globalLoad < 80) {
    md += `Nessuna criticità particolare al momento. Puoi continuare a distribuire le prenotazioni in modo uniforme.\n`;
  } else {
    if (criticalSlots.length) {
      for (const s of criticalSlots) {
        md += `- 🔥 Fascia ${s.time} molto carica: ${s.pax} coperti (~${s.loadPercent}% della capacità). Valuta di proporre orari adiacenti.\n`;
      }
    }
    if (globalLoad >= 80) {
      md += `- 🔴 Carico globale molto alto: valuta di non sovraccaricare ulteriormente la serata.\n`;
    }
  }

  return md;
}

// ============================================================
// ENTRYPOINT: OPERATORE AI COMPLETO v7
// ============================================================

export async function runAssistantOperatorV7(
  userMessage: string,
  options: OperatorExecutionOptions = {},
): Promise<OperatorExecutionResult> {
  const normalizedUserMessage = normalizeUserMessageForOps(userMessage);

  const effective: OperatorExecutionOptions = {
    autoCreateReservations: options.autoCreateReservations ?? true,
    autoSendWhatsApp: options.autoSendWhatsApp ?? false,
    restaurantId: options.restaurantId ?? null,
    sessionId: options.sessionId ?? null,
    uiContext: options.uiContext ?? null,
    clientThreadState: options.clientThreadState ?? null,
  };

  setConversationContext({
    restaurant_id: effective.restaurantId ?? null,
    session_id: effective.sessionId ?? null,
  });

  hydrateClientThreadState({
    restaurantId: effective.restaurantId ?? null,
    sessionId: effective.sessionId ?? null,
    clientThreadState: effective.clientThreadState ?? null,
  });

  const operations: OperatorOperationsMeta = {
    errors: [],
  };

  const clientRecentTurn = readClientRecentTurn({
    clientThreadState: effective.clientThreadState ?? null,
  });
  const clientOperationalSnapshot = readClientOperationalSnapshot({
    clientThreadState: effective.clientThreadState ?? null,
  });
  const previousUserMessage =
    conversationState.lastUserMessage ||
    clientRecentTurn?.lastUserMessage ||
    clientRecentTurn?.lastMicroGoal ||
    "";
  if (!conversationState.lastAIMessage && clientRecentTurn?.lastAssistantLead) {
    conversationState.lastAIMessage = clientRecentTurn.lastAssistantLead;
  }
  conversationState.lastUserMessage = normalizedUserMessage;
  conversationState.lastUpdated = new Date().toISOString();

    const currentActiveFlow = getActiveFlow(
    effective.restaurantId ?? null,
    effective.sessionId ?? null,
  );

  const localParsed = parseUserMessageHeuristics(normalizedUserMessage);

  const activeOperatingContextData =
    currentActiveFlow?.data && typeof currentActiveFlow.data === "object"
      ? (currentActiveFlow.data as Record<string, unknown>)
      : null;

  const staffPresenceCommandReply = await handleStaffPresenceCommand({
    message: normalizedUserMessage,
    activeFlow: currentActiveFlow,
    db: getDbClientOrNull(),
    restaurantId: effective.restaurantId ?? null,
    parsed: localParsed,
    uiContext: effective.uiContext ?? null,
  });

  if (staffPresenceCommandReply) {
    setActiveFlow(
      staffPresenceCommandReply.flowToSet ?? null,
      effective.restaurantId ?? null,
      effective.sessionId ?? null,
    );

    const reply = staffPresenceCommandReply.reply;
    return {
      reply,
      brain: {
        reply,
        parsedIntent: localParsed,
        usedLLM: false,
        rawModelResponse: null,
      },
      operations,
    };
  }

  const serviceBriefingCommandCenterReply =
    await handleServiceBriefingCommandCenterReply({
      message: normalizedUserMessage,
      activeFlowData: activeOperatingContextData,
      db: getDbClientOrNull(),
      restaurantId: effective.restaurantId ?? null,
      inputMode: effective.uiContext?.inputMode ?? "text",
    });

  if (serviceBriefingCommandCenterReply) {
    const reply = buildReply(
      serviceBriefingCommandCenterReply.answer,
      serviceBriefingCommandCenterReply.action,
      {
        intent: localParsed,
        ...serviceBriefingCommandCenterReply.meta,
        flowSuggested: {
          type: "generic_operational_support",
          step:
            typeof serviceBriefingCommandCenterReply.flowData
              .operatingContextStep === "number"
              ? serviceBriefingCommandCenterReply.flowData.operatingContextStep
              : 3,
          data: serviceBriefingCommandCenterReply.flowData,
        },
      },
    );

    setActiveFlow(
      {
        type: "generic_operational_support",
        step:
          typeof serviceBriefingCommandCenterReply.flowData
            .operatingContextStep === "number"
            ? serviceBriefingCommandCenterReply.flowData.operatingContextStep
            : 3,
        data: serviceBriefingCommandCenterReply.flowData,
      },
      effective.restaurantId ?? null,
      effective.sessionId ?? null,
    );

    return {
      reply,
      brain: {
        reply,
        parsedIntent: localParsed,
        usedLLM: false,
        rawModelResponse: null,
      },
      operations,
    };
  }

  const serviceOrderPrepareActionReply = await handleServiceOrderPrepareActionReply({
    message: normalizedUserMessage,
    activeFlowData: activeOperatingContextData,
    db: getDbClientOrNull(),
    restaurantId: effective.restaurantId ?? null,
  });

  if (serviceOrderPrepareActionReply) {
    const reply = buildReply(
      serviceOrderPrepareActionReply.answer,
      serviceOrderPrepareActionReply.action || { type: "none" },
      {
        intent: localParsed,
        ...serviceOrderPrepareActionReply.meta,
        flowSuggested: {
          type: "generic_operational_support",
          step:
            typeof serviceOrderPrepareActionReply.flowData.operatingContextStep ===
            "number"
              ? serviceOrderPrepareActionReply.flowData.operatingContextStep
              : 3,
          data: serviceOrderPrepareActionReply.flowData,
        },
      },
    );

    setActiveFlow(
      {
        type: "generic_operational_support",
        step:
          typeof serviceOrderPrepareActionReply.flowData.operatingContextStep ===
          "number"
            ? serviceOrderPrepareActionReply.flowData.operatingContextStep
            : 3,
        data: serviceOrderPrepareActionReply.flowData,
      },
      effective.restaurantId ?? null,
      effective.sessionId ?? null,
    );

    return {
      reply,
      brain: {
        reply,
        parsedIntent: localParsed,
        usedLLM: false,
        rawModelResponse: null,
      },
      operations,
    };
  }

  const scheduledReminderReply = await handleScheduledReminderReply({
    message: normalizedUserMessage,
    activeFlowData: activeOperatingContextData,
    db: getDbClientOrNull(),
    restaurantId: effective.restaurantId ?? null,
  });

  if (scheduledReminderReply) {
    const reply = buildReply(
      scheduledReminderReply.answer,
      scheduledReminderReply.action || { type: "none" },
      {
        intent: localParsed,
        ...scheduledReminderReply.meta,
        flowSuggested: {
          type: "generic_operational_support",
          step:
            typeof scheduledReminderReply.flowData.operatingContextStep ===
            "number"
              ? scheduledReminderReply.flowData.operatingContextStep
              : 3,
          data: scheduledReminderReply.flowData,
        },
      },
    );

    setActiveFlow(
      {
        type: "generic_operational_support",
        step:
          typeof scheduledReminderReply.flowData.operatingContextStep === "number"
            ? scheduledReminderReply.flowData.operatingContextStep
            : 3,
        data: scheduledReminderReply.flowData,
      },
      effective.restaurantId ?? null,
      effective.sessionId ?? null,
    );

    return {
      reply,
      brain: {
        reply,
        parsedIntent: localParsed,
        usedLLM: false,
        rawModelResponse: null,
      },
      operations,
    };
  }

  const noraAgenticGoalReply = await handleNoraAgenticGoalsReply({
    message: normalizedUserMessage,
    activeFlowData: activeOperatingContextData,
    db: getDbClientOrNull(),
    restaurantId: effective.restaurantId ?? null,
  });

  if (noraAgenticGoalReply) {
    const reply = buildReply(
      noraAgenticGoalReply.answer,
      noraAgenticGoalReply.action || { type: "none" },
      {
        intent: localParsed,
        ...noraAgenticGoalReply.meta,
        flowSuggested: {
          type: "generic_operational_support",
          step:
            typeof noraAgenticGoalReply.flowData.operatingContextStep === "number"
              ? noraAgenticGoalReply.flowData.operatingContextStep
              : 3,
          data: noraAgenticGoalReply.flowData,
        },
      },
    );

    setActiveFlow(
      {
        type: "generic_operational_support",
        step:
          typeof noraAgenticGoalReply.flowData.operatingContextStep === "number"
            ? noraAgenticGoalReply.flowData.operatingContextStep
            : 3,
        data: noraAgenticGoalReply.flowData,
      },
      effective.restaurantId ?? null,
      effective.sessionId ?? null,
    );

    return {
      reply,
      brain: {
        reply,
        parsedIntent: localParsed,
        usedLLM: false,
        rawModelResponse: null,
      },
      operations,
    };
  }

  const explicitModuleCommand = classifyExplicitModuleCommand({
    message: normalizedUserMessage,
    uiContext: effective.uiContext ?? null,
  });
  if (
    explicitModuleCommand?.kind === "navigation" ||
    explicitModuleCommand?.kind === "reservation_no_show" ||
    explicitModuleCommand?.kind === "staff_presence"
  ) {
    const reply = buildReply(
      explicitModuleCommand.answer,
      explicitModuleCommand.action,
      {
        intent: localParsed,
        explicitModuleCommand: true,
        explicitModuleCommandKind: explicitModuleCommand.kind,
        explicitModuleNavigation: explicitModuleCommand.kind === "navigation",
        explicitModuleNavigationTarget:
          explicitModuleCommand.kind === "navigation" ? explicitModuleCommand.targetKey : null,
      },
    );

    return {
      reply,
      brain: {
        reply,
        parsedIntent: localParsed,
        usedLLM: false,
        rawModelResponse: null,
      },
      operations,
    };
  }
  const customerDirectoryReply = explicitModuleCommand
    ? null
    : await handleCustomerDirectoryChoice({
        message: normalizedUserMessage,
        parsed: localParsed,
        restaurantId: effective.restaurantId ?? null,
        activeFlow: currentActiveFlow,
        previousUserMessage,
      });

  if (customerDirectoryReply) {
    setActiveFlow(
      customerDirectoryReply.meta?.flowSuggested &&
        typeof customerDirectoryReply.meta.flowSuggested === "object" &&
        customerDirectoryReply.meta.flowSuggested.type &&
        customerDirectoryReply.meta.flowSuggested.type !== "none"
        ? {
            type: String(customerDirectoryReply.meta.flowSuggested.type),
            step:
              typeof customerDirectoryReply.meta.flowSuggested.step === "number"
                ? customerDirectoryReply.meta.flowSuggested.step
                : 1,
            data:
              customerDirectoryReply.meta.flowSuggested.data &&
              typeof customerDirectoryReply.meta.flowSuggested.data === "object"
                ? customerDirectoryReply.meta.flowSuggested.data
                : {},
          }
        : null,
      effective.restaurantId ?? null,
      effective.sessionId ?? null,
    );

    return {
      reply: customerDirectoryReply,
      brain: {
        reply: customerDirectoryReply,
        parsedIntent: localParsed,
        usedLLM: false,
        rawModelResponse: null,
      },
      operations,
    };
  }

  const unassignedReservationReply = await handleUnassignedReservationChoice({
    message: normalizedUserMessage,
    parsed: localParsed,
    activeFlow: currentActiveFlow,
    restaurantId: effective.restaurantId ?? null,
  });

  if (unassignedReservationReply) {
    setActiveFlow(
      unassignedReservationReply.meta?.flowSuggested &&
        typeof unassignedReservationReply.meta.flowSuggested === "object" &&
        unassignedReservationReply.meta.flowSuggested.type &&
        unassignedReservationReply.meta.flowSuggested.type !== "none"
        ? {
            type: String(unassignedReservationReply.meta.flowSuggested.type),
            step:
              typeof unassignedReservationReply.meta.flowSuggested.step === "number"
                ? unassignedReservationReply.meta.flowSuggested.step
                : 1,
            data:
              unassignedReservationReply.meta.flowSuggested.data &&
              typeof unassignedReservationReply.meta.flowSuggested.data === "object"
                ? unassignedReservationReply.meta.flowSuggested.data
                : {},
          }
        : null,
      effective.restaurantId ?? null,
      effective.sessionId ?? null,
    );

    return {
      reply: unassignedReservationReply,
      brain: {
        reply: unassignedReservationReply,
        parsedIntent: localParsed,
        usedLLM: false,
        rawModelResponse: null,
      },
      operations,
    };
  }

  const frontofficeAutonomyReply = await handleFrontofficeAutonomyReply({
    message: normalizedUserMessage,
    activeFlowData: activeOperatingContextData,
    db: getDbClientOrNull(),
    restaurantId: effective.restaurantId ?? null,
  });

  if (frontofficeAutonomyReply) {
    const reply = buildReply(
      frontofficeAutonomyReply.answer,
      frontofficeAutonomyReply.action,
      {
        intent: localParsed,
        ...frontofficeAutonomyReply.meta,
        flowSuggested: {
          type: "generic_operational_support",
          step:
            typeof frontofficeAutonomyReply.flowData.operatingContextStep ===
            "number"
              ? frontofficeAutonomyReply.flowData.operatingContextStep
              : 2,
          data: frontofficeAutonomyReply.flowData,
        },
      },
    );

    setActiveFlow(
      {
        type: "generic_operational_support",
        step:
          typeof frontofficeAutonomyReply.flowData.operatingContextStep ===
          "number"
            ? frontofficeAutonomyReply.flowData.operatingContextStep
            : 2,
        data: frontofficeAutonomyReply.flowData,
      },
      effective.restaurantId ?? null,
      effective.sessionId ?? null,
    );

    return {
      reply,
      brain: {
        reply,
        parsedIntent: localParsed,
        usedLLM: false,
        rawModelResponse: null,
      },
      operations,
    };
  }

  const tableOperationalReply = await handleTableOperationalChoice({
    message: normalizedUserMessage,
    parsed: localParsed,
    activeFlow: currentActiveFlow,
    restaurantId: effective.restaurantId ?? null,
  });

  if (tableOperationalReply) {
    setActiveFlow(
      tableOperationalReply.meta?.flowSuggested &&
        typeof tableOperationalReply.meta.flowSuggested === "object" &&
        tableOperationalReply.meta.flowSuggested.type &&
        tableOperationalReply.meta.flowSuggested.type !== "none"
        ? {
            type: String(tableOperationalReply.meta.flowSuggested.type),
            step:
              typeof tableOperationalReply.meta.flowSuggested.step === "number"
                ? tableOperationalReply.meta.flowSuggested.step
                : 1,
            data:
              tableOperationalReply.meta.flowSuggested.data &&
              typeof tableOperationalReply.meta.flowSuggested.data === "object"
                ? tableOperationalReply.meta.flowSuggested.data
                : {},
          }
        : null,
      effective.restaurantId ?? null,
      effective.sessionId ?? null,
    );

    return {
      reply: tableOperationalReply,
      brain: {
        reply: tableOperationalReply,
        parsedIntent: localParsed,
        usedLLM: false,
        rawModelResponse: null,
      },
      operations,
    };
  }

  const menuEventQuoteBridgeReply = await handleMenuEventQuoteBridgeReply({
    message: normalizedUserMessage,
    db: getDbClientOrNull(),
    restaurantId: effective.restaurantId ?? null,
  });

  if (menuEventQuoteBridgeReply) {
    const reply = buildReply(
      menuEventQuoteBridgeReply.answer,
      menuEventQuoteBridgeReply.action,
      {
        intent: localParsed,
        ...menuEventQuoteBridgeReply.meta,
        flowSuggested: {
          type: "generic_operational_support",
          step:
            typeof menuEventQuoteBridgeReply.flowData.operatingContextStep ===
            "number"
              ? menuEventQuoteBridgeReply.flowData.operatingContextStep
              : 3,
          data: menuEventQuoteBridgeReply.flowData,
        },
      },
    );

    setActiveFlow(
      {
        type: "generic_operational_support",
        step:
          typeof menuEventQuoteBridgeReply.flowData.operatingContextStep ===
          "number"
            ? menuEventQuoteBridgeReply.flowData.operatingContextStep
            : 3,
        data: menuEventQuoteBridgeReply.flowData,
      },
      effective.restaurantId ?? null,
      effective.sessionId ?? null,
    );

    return {
      reply,
      brain: {
        reply,
        parsedIntent: localParsed,
        usedLLM: false,
        rawModelResponse: null,
      },
      operations,
    };
  }

  const eventMenuRewriteReply = await handleEventMenuRewriteReply({
    message: normalizedUserMessage,
    activeFlowData: activeOperatingContextData,
    db: getDbClientOrNull(),
    restaurantId: effective.restaurantId ?? null,
  });

  if (eventMenuRewriteReply) {
    const reply = buildReply(
      eventMenuRewriteReply.answer,
      eventMenuRewriteReply.action,
      {
        intent: localParsed,
        ...eventMenuRewriteReply.meta,
        flowSuggested: {
          type: "generic_operational_support",
          step:
            typeof eventMenuRewriteReply.flowData.eventMenuRewriteStep ===
            "number"
              ? eventMenuRewriteReply.flowData.eventMenuRewriteStep
              : 1,
          data: eventMenuRewriteReply.flowData,
        },
      },
    );

    setActiveFlow(
      {
        type: "generic_operational_support",
        step:
          typeof eventMenuRewriteReply.flowData.eventMenuRewriteStep ===
          "number"
            ? eventMenuRewriteReply.flowData.eventMenuRewriteStep
            : 1,
        data: eventMenuRewriteReply.flowData,
      },
      effective.restaurantId ?? null,
      effective.sessionId ?? null,
    );

    return {
      reply,
      brain: {
        reply,
        parsedIntent: localParsed,
        usedLLM: false,
        rawModelResponse: null,
      },
      operations,
    };
  }

  const eventMenuLibraryReply = await handleEventMenuLibraryReply({
    message: normalizedUserMessage,
    activeFlowData: activeOperatingContextData,
    db: getDbClientOrNull(),
    restaurantId: effective.restaurantId ?? null,
  });

  if (eventMenuLibraryReply) {
    const reply = buildReply(
      eventMenuLibraryReply.answer,
      eventMenuLibraryReply.action,
      {
        intent: localParsed,
        ...eventMenuLibraryReply.meta,
        flowSuggested: {
          type: "generic_operational_support",
          step:
            typeof eventMenuLibraryReply.flowData.eventMenuLibraryStep ===
            "number"
              ? eventMenuLibraryReply.flowData.eventMenuLibraryStep
              : 1,
          data: eventMenuLibraryReply.flowData,
        },
      },
    );

    setActiveFlow(
      {
        type: "generic_operational_support",
        step:
          typeof eventMenuLibraryReply.flowData.eventMenuLibraryStep ===
          "number"
            ? eventMenuLibraryReply.flowData.eventMenuLibraryStep
            : 1,
        data: eventMenuLibraryReply.flowData,
      },
      effective.restaurantId ?? null,
      effective.sessionId ?? null,
    );

    return {
      reply,
      brain: {
        reply,
        parsedIntent: localParsed,
        usedLLM: false,
        rawModelResponse: null,
      },
      operations,
    };
  }

  const eventQuoteEngineReply = await handleEventQuoteEngineReply({
    message: normalizedUserMessage,
    db: getDbClientOrNull(),
    restaurantId: effective.restaurantId ?? null,
    activeFlowData: activeOperatingContextData,
  });

  if (eventQuoteEngineReply) {
    const reply = buildReply(
      eventQuoteEngineReply.answer,
      eventQuoteEngineReply.action,
      {
        intent: localParsed,
        ...eventQuoteEngineReply.meta,
        flowSuggested: {
          type: "generic_operational_support",
          step:
            typeof eventQuoteEngineReply.flowData.operatingContextStep ===
            "number"
              ? eventQuoteEngineReply.flowData.operatingContextStep
              : 3,
          data: eventQuoteEngineReply.flowData,
        },
      },
    );

    setActiveFlow(
      {
        type: "generic_operational_support",
        step:
          typeof eventQuoteEngineReply.flowData.operatingContextStep ===
          "number"
            ? eventQuoteEngineReply.flowData.operatingContextStep
            : 3,
        data: eventQuoteEngineReply.flowData,
      },
      effective.restaurantId ?? null,
      effective.sessionId ?? null,
    );

    return {
      reply,
      brain: {
        reply,
        parsedIntent: localParsed,
        usedLLM: false,
        rawModelResponse: null,
      },
      operations,
    };
  }

  let eventQuoteContinuityGuard = buildNoraEventQuoteContinuityGuard({
    userMessage: normalizedUserMessage,
    activeFlowData: activeOperatingContextData,
    clientRecentTurn,
    clientOperationalSnapshot,
    uiContext: effective.uiContext ?? null,
  });
  if (eventQuoteContinuityGuard.shouldUse) {
    const [tenantServiceOrderDepartments, tenantAreaNames] = await Promise.all([
      fetchTenantServiceOrderDepartments({
        restaurantId: effective.restaurantId ?? null,
      }),
      fetchTenantAreaNames({
        restaurantId: effective.restaurantId ?? null,
      }),
    ]);
    eventQuoteContinuityGuard = buildNoraEventQuoteContinuityGuard({
      userMessage: normalizedUserMessage,
      activeFlowData: activeOperatingContextData,
      clientRecentTurn,
      clientOperationalSnapshot,
      uiContext: effective.uiContext ?? null,
      tenantDepartments: tenantServiceOrderDepartments,
      tenantAreas: tenantAreaNames.map((name) => ({
        id: null,
        key: serviceOrderDepartmentKey(name) || "area",
        label: name,
      })),
    });
  }

  if (eventQuoteContinuityGuard.shouldAnswerLocally) {
    const reply = buildReply(
      eventQuoteContinuityGuard.answer,
      eventQuoteContinuityGuard.action,
      {
        intent: localParsed,
        ...eventQuoteContinuityGuard.meta,
        flowSuggested: {
          type: "generic_operational_support",
          step:
            typeof eventQuoteContinuityGuard.flowData.operatingContextStep ===
            "number"
              ? eventQuoteContinuityGuard.flowData.operatingContextStep
              : 2,
          data: eventQuoteContinuityGuard.flowData,
        },
      },
    );

    setActiveFlow(
      {
        type: "generic_operational_support",
        step:
          typeof eventQuoteContinuityGuard.flowData.operatingContextStep ===
          "number"
            ? eventQuoteContinuityGuard.flowData.operatingContextStep
            : 2,
        data: eventQuoteContinuityGuard.flowData,
      },
      effective.restaurantId ?? null,
      effective.sessionId ?? null,
    );

    return {
      reply,
      brain: {
        reply,
        parsedIntent: localParsed,
        usedLLM: false,
        rawModelResponse: null,
      },
      operations,
    };
  }

  const menuReorderBridgeReply = await handleMenuReorderBridgeReply({
    message: normalizedUserMessage,
    activeFlowData: activeOperatingContextData,
    db: getDbClientOrNull(),
    restaurantId: effective.restaurantId ?? null,
  });

  if (menuReorderBridgeReply) {
    const reply = buildReply(
      menuReorderBridgeReply.answer,
      menuReorderBridgeReply.action,
      {
        intent: localParsed,
        ...menuReorderBridgeReply.meta,
        flowSuggested: {
          type: "generic_operational_support",
          step:
            typeof menuReorderBridgeReply.flowData.operatingContextStep ===
            "number"
              ? menuReorderBridgeReply.flowData.operatingContextStep
              : 3,
          data: menuReorderBridgeReply.flowData,
        },
      },
    );

    setActiveFlow(
      {
        type: "generic_operational_support",
        step:
          typeof menuReorderBridgeReply.flowData.operatingContextStep ===
          "number"
            ? menuReorderBridgeReply.flowData.operatingContextStep
            : 3,
        data: menuReorderBridgeReply.flowData,
      },
      effective.restaurantId ?? null,
      effective.sessionId ?? null,
    );

    return {
      reply,
      brain: {
        reply,
        parsedIntent: localParsed,
        usedLLM: false,
        rawModelResponse: null,
      },
      operations,
    };
  }

  const menuPrepareActionReply = await handleMenuPrepareActionReply({
    message: normalizedUserMessage,
    activeFlowData: activeOperatingContextData,
    db: getDbClientOrNull(),
    restaurantId: effective.restaurantId ?? null,
  });

  if (menuPrepareActionReply) {
    const reply = buildReply(
      menuPrepareActionReply.answer,
      menuPrepareActionReply.action || { type: "none" },
      {
        intent: localParsed,
        ...menuPrepareActionReply.meta,
        flowSuggested: {
          type: "generic_operational_support",
          step:
            typeof menuPrepareActionReply.flowData.operatingContextStep ===
            "number"
              ? menuPrepareActionReply.flowData.operatingContextStep
              : 3,
          data: menuPrepareActionReply.flowData,
        },
      },
    );

    setActiveFlow(
      {
        type: "generic_operational_support",
        step:
          typeof menuPrepareActionReply.flowData.operatingContextStep ===
          "number"
            ? menuPrepareActionReply.flowData.operatingContextStep
            : 3,
        data: menuPrepareActionReply.flowData,
      },
      effective.restaurantId ?? null,
      effective.sessionId ?? null,
    );

    return {
      reply,
      brain: {
        reply,
        parsedIntent: localParsed,
        usedLLM: false,
        rawModelResponse: null,
      },
      operations,
    };
  }

  const menuItemsArchiveReadReply = await handleMenuItemsArchiveReadReply({
    message: normalizedUserMessage,
    db: getDbClientOrNull(),
    restaurantId: effective.restaurantId ?? null,
  });

  if (menuItemsArchiveReadReply) {
    const reply = buildReply(
      menuItemsArchiveReadReply.answer,
      { type: "none" },
      {
        intent: localParsed,
        ...menuItemsArchiveReadReply.meta,
        flowSuggested: {
          type: "generic_operational_support",
          step:
            typeof menuItemsArchiveReadReply.flowData.operatingContextStep ===
            "number"
              ? menuItemsArchiveReadReply.flowData.operatingContextStep
              : 2,
          data: menuItemsArchiveReadReply.flowData,
        },
      },
    );

    setActiveFlow(
      {
        type: "generic_operational_support",
        step:
          typeof menuItemsArchiveReadReply.flowData.operatingContextStep ===
          "number"
            ? menuItemsArchiveReadReply.flowData.operatingContextStep
            : 2,
        data: menuItemsArchiveReadReply.flowData,
      },
      effective.restaurantId ?? null,
      effective.sessionId ?? null,
    );

    return {
      reply,
      brain: {
        reply,
        parsedIntent: localParsed,
        usedLLM: false,
        rawModelResponse: null,
      },
      operations,
    };
  }

  const menuGuidelineMemoryReply = await handleMenuGuidelineMemoryReply({
    message: normalizedUserMessage,
    activeFlowData: activeOperatingContextData,
    db: getDbClientOrNull(),
    restaurantId: effective.restaurantId ?? null,
    sessionId: effective.sessionId ?? null,
  });

  if (menuGuidelineMemoryReply) {
    const reply = buildReply(
      menuGuidelineMemoryReply.answer,
      { type: "none" },
      {
        intent: localParsed,
        ...menuGuidelineMemoryReply.meta,
        flowSuggested: {
          type: "generic_operational_support",
          step:
            typeof menuGuidelineMemoryReply.flowData.operatingContextStep ===
            "number"
              ? menuGuidelineMemoryReply.flowData.operatingContextStep
              : 2,
          data: menuGuidelineMemoryReply.flowData,
        },
      },
    );

    setActiveFlow(
      {
        type: "generic_operational_support",
        step:
          typeof menuGuidelineMemoryReply.flowData.operatingContextStep ===
          "number"
            ? menuGuidelineMemoryReply.flowData.operatingContextStep
            : 2,
        data: menuGuidelineMemoryReply.flowData,
      },
      effective.restaurantId ?? null,
      effective.sessionId ?? null,
    );

    return {
      reply,
      brain: {
        reply,
        parsedIntent: localParsed,
        usedLLM: false,
        rawModelResponse: null,
      },
      operations,
    };
  }


  const operatingContextContinuationReply =
    buildOperatingContextContinuationLocalReply({
      message: normalizedUserMessage,
      activeFlowData: activeOperatingContextData,
    });

  if (operatingContextContinuationReply) {
    const menuWebEnrichment = await enrichOperatingContextMenuAnswerWithWeb({
      message: normalizedUserMessage,
      baseAnswer: operatingContextContinuationReply.answer,
      flowData: operatingContextContinuationReply.flowData,
      admin: getDbClientOrNull(),
    });

    const pendingMenuGuideline = buildPendingMenuGuidelineFromMenuAnswer({
      answer: menuWebEnrichment.answer,
      flowData: operatingContextContinuationReply.flowData,
      usedWeb: menuWebEnrichment.usedWeb,
    });

    const operatingContextMenuFlowData: Record<string, unknown> =
      pendingMenuGuideline
        ? {
            ...operatingContextContinuationReply.flowData,
            pendingMenuGuideline,
          }
        : operatingContextContinuationReply.flowData;

    const reply = buildReply(
      menuWebEnrichment.answer,
      { type: "none" },
      {
        intent: localParsed,
        menuWebResearch: {
          used: menuWebEnrichment.usedWeb,
          sourceCount: menuWebEnrichment.sources.length,
        },
        menuGuidelineChoice: pendingMenuGuideline
          ? {
              enabled: true,
              kind: "menu_guideline",
              scope: "restaurant",
            }
          : undefined,
        flowSuggested: {
          type: "generic_operational_support",
          step:
            typeof operatingContextMenuFlowData.operatingContextStep ===
            "number"
              ? operatingContextMenuFlowData.operatingContextStep
              : 2,
          data: operatingContextMenuFlowData,
        },
      },
    );

    setActiveFlow(
      {
        type: "generic_operational_support",
        step:
          typeof operatingContextMenuFlowData.operatingContextStep === "number"
            ? operatingContextMenuFlowData.operatingContextStep
            : 2,
        data: operatingContextMenuFlowData,
      },
      effective.restaurantId ?? null,
      effective.sessionId ?? null,
    );

    return {
      reply,
      brain: {
        reply,
        parsedIntent: localParsed,
        usedLLM: false,
        rawModelResponse: null,
      },
      operations,
    };
  }

  const operatingContext = await buildAssistantOperatingContext({
    message: normalizedUserMessage,
    restaurantId: effective.restaurantId ?? null,
  });

  const operatingContextLocalReply =
    buildOperatingContextLocalReply(operatingContext);

  if (operatingContextLocalReply) {
    const operatingContextFlowData: Record<string, unknown> = {
      topic: "operating_context",
      operatingContextDomain: operatingContext.domain,
      operatingContextStep: 1,
      operatingContextQuestion: operatingContext.oneUsefulQuestion,
      operatingContextGoal: operatingContext.intention?.goalLabel || "",
      menuKind: "unknown",
      operatingContext,
    };

    const reply = buildReply(operatingContextLocalReply, { type: "none" }, {
      intent: localParsed,
      operatingContext,
      flowSuggested: {
        type: "generic_operational_support",
        step: 1,
        data: operatingContextFlowData,
      },
    });

    setActiveFlow(
      {
        type: "generic_operational_support",
        step: 1,
        data: operatingContextFlowData,
      },
      effective.restaurantId ?? null,
      effective.sessionId ?? null,
    );

    return {
      reply,
      brain: {
        reply,
        parsedIntent: localParsed,
        usedLLM: false,
        rawModelResponse: null,
      },
      operations,
    };
  }
  const threadLock = buildThreadLockDecision({
    userMessage: normalizedUserMessage,
    previousUserMessage,
    parsed: localParsed,
    uiContext: effective.uiContext ?? null,
    activeFlow: currentActiveFlow,
  });
  const understandingState = buildUnderstandingState({
    userMessage: normalizedUserMessage,
    previousUserMessage,
    parsed: localParsed,
    uiContext: effective.uiContext ?? null,
    activeFlowType: currentActiveFlow?.type || null,
    activeFlow: currentActiveFlow,
  });
  const pendingFollowUpDecision = detectPendingFollowUpContract({
    userMessage: normalizedUserMessage,
    activeFlow: currentActiveFlow,
  });
  const recoveryPolicy = buildRecoveryPolicy(understandingState);
  const responseStrategy = buildResponseStrategy({
    understandingState,
    recoveryPolicy,
    parsed: localParsed,
  });
  const taskAgendaDecision = detectTaskAgendaDecision({
    userMessage: normalizedUserMessage,
    activeFlow: currentActiveFlow,
    uiContext: effective.uiContext,
    clientRecentTurn: clientRecentTurn ?? null,
    clientOperationalSnapshot: clientOperationalSnapshot ?? null,
  });
    const localReservationOpsMode = detectReservationOperationalIntentLocally({
    userMessage: normalizedUserMessage,
    parsed: localParsed,
  });

    const whatsappActiveFlowData =
    currentActiveFlow?.data && typeof currentActiveFlow.data === "object"
      ? (currentActiveFlow.data as Record<string, unknown>)
      : {};

  const whatsappPendingMessage = readPendingWhatsAppMessage({
    activeFlow: currentActiveFlow,
  });

  const whatsappPreviousCandidates = Array.isArray(
    whatsappActiveFlowData.whatsappRecipientCandidates,
  )
    ? (whatsappActiveFlowData.whatsappRecipientCandidates as WhatsAppRecipientCandidate[])
    : [];

  const whatsappStoredRecipientKind = String(
    whatsappActiveFlowData.whatsappRecipientKind || "",
  );

  const whatsappStoredRecipientKindIsValid =
    whatsappStoredRecipientKind === "customer" ||
    whatsappStoredRecipientKind === "manager" ||
    whatsappStoredRecipientKind === "owner" ||
    whatsappStoredRecipientKind === "staff" ||
    whatsappStoredRecipientKind === "manual";

  const whatsappReplyText = normalizedUserMessage.trim();
  const whatsappReplyNormalized = normalizeOperationalCheckText(whatsappReplyText);
  const whatsappReplyWords = whatsappReplyNormalized
    .split(" ")
    .map((word) => word.trim())
    .filter(Boolean);

  const whatsappLooksLikeChoice = /^\d{1,2}$/.test(whatsappReplyText);
  const whatsappLooksLikePhone =
    /(?:\+39|0039|39)?[\s.-]*(?:3\d{2}|0\d{1,4})[\s.-]*\d{2,4}[\s.-]*\d{3,4}/.test(
      whatsappReplyText,
    );

  const whatsappLooksLikeShortContactName =
    whatsappReplyWords.length > 0 &&
    whatsappReplyWords.length <= 4 &&
    /[a-zA-ZÀ-ÿ]/.test(whatsappReplyText) &&
    !textHasAny(whatsappReplyNormalized, [
      "prepara",
      "preparami",
      "crea",
      "scrivi",
      "fammi",
      "menu",
      "preventivo",
      "evento",
      "festa",
      "prenotazione",
      "prenotazioni",
      "cliente si lamenta",
      "si lamenta",
      "reclamo",
      "attesa",
      "aspettato",
      "staff",
      "turno",
      "sala piena",
      "riordino",
      "whatsapp",
      "mandamela",
      "mandalo",
      "mandala",
      "manda",
      "invia",
    ]);

  const shouldContinueWhatsappRecipientFlow =
    String(whatsappActiveFlowData.topic || "") === "whatsapp_recipient_selection" &&
    whatsappPendingMessage &&
    (whatsappPreviousCandidates.length > 0 || whatsappStoredRecipientKindIsValid) &&
    (whatsappLooksLikeChoice ||
      whatsappLooksLikePhone ||
      whatsappLooksLikeShortContactName);

  if (shouldContinueWhatsappRecipientFlow) {
    const rawRecipientKind = whatsappStoredRecipientKind || "manual";

    const recipientKind =
      rawRecipientKind === "customer" ||
      rawRecipientKind === "manager" ||
      rawRecipientKind === "owner" ||
      rawRecipientKind === "staff" ||
      rawRecipientKind === "manual"
        ? rawRecipientKind
        : "manual";

    const resolved = await resolveWhatsAppRecipientCandidates({
      db: getDbClientOrNull(),
      message: normalizedUserMessage,
      recipientKind,
      restaurantId: effective.restaurantId ?? conversationState.restaurant_id ?? null,
      pendingMessage: whatsappPendingMessage,
      previousCandidates: whatsappPreviousCandidates,
    });

    const nextFlowData: Record<string, unknown> = {
      topic: "whatsapp_recipient_selection",
      pendingMessageToSend: whatsappPendingMessage,
      whatsappRecipientKind: recipientKind,
      whatsappRecipientCandidates:
        resolved.status === "candidates"
          ? resolved.candidates
          : whatsappPreviousCandidates,
    };

    const reply = buildReply(
      resolved.answer,
      resolved.status === "open"
        ? {
            type: "open_whatsapp",
            url: resolved.whatsappUrl,
            target: "_blank",
          }
        : { type: "none" },
      {
        intent: localParsed,
        flowSuggested: {
          type: "generic_operational_support",
          step: resolved.status === "open" ? 3 : 2,
          data: nextFlowData,
        },
        assistantChoiceCard:
          resolved.status === "candidates"
            ? resolved.assistantChoiceCard ||
              buildWhatsAppRecipientChoiceCard({
                audienceHint: recipientKind === "manual" ? null : recipientKind,
              })
            : undefined,
        whatsappRecipientResolution: {
          status: resolved.status,
          candidate: resolved.status === "open" ? resolved.candidate : undefined,
          candidates:
            resolved.status === "candidates"
              ? resolved.candidates
              : whatsappPreviousCandidates,
        },
      },
    );

    setActiveFlow(
      {
        type: "generic_operational_support",
        step: resolved.status === "open" ? 3 : 2,
        data: nextFlowData,
      },
      effective.restaurantId ?? null,
      effective.sessionId ?? null,
    );

    return {
      reply,
      brain: {
        reply,
        parsedIntent: localParsed,
        usedLLM: false,
        rawModelResponse: null,
      },
      operations,
    };
  }

    const whatsappBridge = detectWhatsAppBridgeIntent({
    message: normalizedUserMessage,
    activeFlow: currentActiveFlow,
  });

  if (whatsappBridge.kind === "ask_recipient") {
    const answer = buildWhatsAppAskRecipientAnswer({
      pendingMessage: whatsappBridge.pendingMessage,
    });

    const reply = buildReply(
      answer,
      { type: "none" },
      {
        intent: localParsed,
        assistantChoiceCard: buildWhatsAppRecipientChoiceCard({
          audienceHint: whatsappBridge.pendingMessage.audienceHint,
        }),
        flowSuggested: {
          type: "generic_operational_support",
          step: 1,
          data: {
            topic: "whatsapp_recipient_selection",
            pendingMessageToSend: whatsappBridge.pendingMessage,
            whatsappRecipientCandidates: [],
          },
        },
      },
    );

    setActiveFlow(
      {
        type: "generic_operational_support",
        step: 1,
        data: {
          topic: "whatsapp_recipient_selection",
          pendingMessageToSend: whatsappBridge.pendingMessage,
          whatsappRecipientCandidates: [],
        },
      },
      effective.restaurantId ?? null,
      effective.sessionId ?? null,
    );

    return {
      reply,
      brain: {
        reply,
        parsedIntent: localParsed,
        usedLLM: false,
        rawModelResponse: null,
      },
      operations,
    };
  }

  if (whatsappBridge.kind === "recipient_clear") {
    const resolved = await resolveWhatsAppRecipientCandidates({
      db: getDbClientOrNull(),
      message: normalizedUserMessage,
      recipientKind: whatsappBridge.recipientKind,
      restaurantId: effective.restaurantId ?? conversationState.restaurant_id ?? null,
      pendingMessage: whatsappBridge.pendingMessage,
    });

    const nextFlowData: Record<string, unknown> = {
      topic: "whatsapp_recipient_selection",
      pendingMessageToSend: whatsappBridge.pendingMessage,
      whatsappRecipientKind: whatsappBridge.recipientKind,
      whatsappRecipientCandidates:
        resolved.status === "candidates" ? resolved.candidates : [],
    };

    const reply = buildReply(
      resolved.answer,
      resolved.status === "open"
        ? {
            type: "open_whatsapp",
            url: resolved.whatsappUrl,
            target: "_blank",
          }
        : { type: "none" },
      {
        intent: localParsed,
        flowSuggested: {
          type: "generic_operational_support",
          step: resolved.status === "open" ? 3 : 2,
          data: nextFlowData,
        },
        assistantChoiceCard:
          resolved.status === "candidates"
            ? resolved.assistantChoiceCard ||
              buildWhatsAppRecipientChoiceCard({
                audienceHint:
                  whatsappBridge.recipientKind === "manual"
                    ? null
                    : whatsappBridge.recipientKind,
              })
            : undefined,
        whatsappRecipientResolution: {
          status: resolved.status,
          candidate: resolved.status === "open" ? resolved.candidate : undefined,
          candidates:
            resolved.status === "candidates" ? resolved.candidates : undefined,
        },
      },
    );

    setActiveFlow(
      {
        type: "generic_operational_support",
        step: resolved.status === "open" ? 3 : 2,
        data: nextFlowData,
      },
      effective.restaurantId ?? null,
      effective.sessionId ?? null,
    );

    return {
      reply,
      brain: {
        reply,
        parsedIntent: localParsed,
        usedLLM: false,
        rawModelResponse: null,
      },
      operations,
    };
  }

    if (isCustomerComplaintResponseMessage(normalizedUserMessage)) {
    const answer = buildCustomerComplaintDirectAnswer({
      variant: "base",
    });

    const pendingMessageToSend = buildPendingWhatsAppMessagePayload({
      text: buildCustomerComplaintDirectAnswer({
        variant: "whatsapp",
      }),
      source: "customer_complaint",
      audienceHint: "customer",
    });

    const flowData = {
      topic: "customer_complaint",
      operationalTopic: "customer_complaint",
      lastAnswerKind: "customer_complaint",
      variant: "base",
      pendingMessageToSend,
    };

    const reply = buildReply(answer, { type: "none" }, {
      intent: localParsed,
      assistantChoiceCard: buildCustomerComplaintOperationalChoiceCard(),
      uiContext: effective.uiContext
        ? {
            pathname: effective.uiContext.pathname,
            pageKey: effective.uiContext.pageKey,
            moduleKey: effective.uiContext.moduleKey,
            source: effective.uiContext.source,
            inputMode: effective.uiContext.inputMode,
            docTitle: effective.uiContext.doc?.title || null,
            docSection: effective.uiContext.doc?.section || null,
          }
        : null,
      flowSuggested: {
        type: "generic_operational_support",
        step: 1,
        data: flowData,
      },
    });

    setActiveFlow(
      {
        type: "generic_operational_support",
        step: 1,
        data: flowData,
      },
      effective.restaurantId ?? null,
      effective.sessionId ?? null,
    );

    return {
      reply,
      brain: {
        reply,
        parsedIntent: localParsed,
        usedLLM: false,
        rawModelResponse: null,
      },
      operations,
    };
  }

  const complaintContinuationVariant = getCustomerComplaintContinuationVariant({
    message: normalizedUserMessage,
    previousUserMessage,
    lastAssistantLead: clientRecentTurn?.lastAssistantLead || null,
    activeFlow: currentActiveFlow,
  });

  if (complaintContinuationVariant) {
    const answer = buildCustomerComplaintDirectAnswer({
      variant: complaintContinuationVariant,
    });

    const pendingMessageToSend = buildPendingWhatsAppMessagePayload({
      text: answer,
      source: "customer_complaint",
      audienceHint: "customer",
    });

    const flowData = {
      topic: "customer_complaint",
      operationalTopic: "customer_complaint",
      lastAnswerKind: "customer_complaint",
      variant: complaintContinuationVariant,
      pendingMessageToSend,
    };
    const reply = buildReply(answer, { type: "none" }, {
      intent: localParsed,
      assistantChoiceCard: buildCustomerComplaintOperationalChoiceCard(),
      uiContext: effective.uiContext
        ? {
            pathname: effective.uiContext.pathname,
            pageKey: effective.uiContext.pageKey,
            moduleKey: effective.uiContext.moduleKey,
            source: effective.uiContext.source,
            inputMode: effective.uiContext.inputMode,
            docTitle: effective.uiContext.doc?.title || null,
            docSection: effective.uiContext.doc?.section || null,
          }
        : null,
      flowSuggested: {
        type: "generic_operational_support",
        step: 1,
        data: flowData,
      },
    });

    setActiveFlow(
      {
        type: "generic_operational_support",
        step: 1,
        data: flowData,
      },
      effective.restaurantId ?? null,
      effective.sessionId ?? null,
    );

    return {
      reply,
      brain: {
        reply,
        parsedIntent: localParsed,
        usedLLM: false,
        rawModelResponse: null,
      },
      operations,
    };
  }

  const staffShortageVariant = (() => {
    const text = normalizeOperationalCheckText(normalizedUserMessage);

    if (
      isStaffShortageContinuationRequest({
        message: normalizedUserMessage,
        activeFlow: currentActiveFlow,
        previousUserMessage,
      })
    ) {
      if (
        textHasAny(text, [
          "responsabile",
          "responsabile di sala",
          "caposala",
          "maitre",
          "spiegalo",
          "diglielo",
        ])
      ) {
        return "manager" as const;
      }

      if (textHasAny(text, ["whatsapp", "mandalo", "mandamela", "messaggio"])) {
        return "whatsapp" as const;
      }

      if (textHasAny(text, ["piu corta", "piu breve", "versione breve"])) {
        return "short" as const;
      }
    }

    return isStrongStaffShortageRequest(normalizedUserMessage)
      ? ("base" as const)
      : null;
  })();

  if (staffShortageVariant) {
    const answer = buildStaffShortageDirectAnswer({
      variant: staffShortageVariant,
    });

        const pendingMessageToSend = buildPendingWhatsAppMessagePayload({
      text: answer,
      source: "staff_shortage",
      audienceHint:
        staffShortageVariant === "whatsapp"
          ? "staff"
          : "manager",
    });

    const flowData = {
      topic: "staff_shortage",
      operationalTopic: "staff_shortage",
      lastAnswerKind: "staff_shortage",
      variant: staffShortageVariant,
      pendingMessageToSend,
    };

    const reply = buildReply(answer, { type: "none" }, {
      intent: localParsed,
      assistantChoiceCard: buildStaffShortageOperationalChoiceCard(),
      uiContext: effective.uiContext
        ? {
            pathname: effective.uiContext.pathname,
            pageKey: effective.uiContext.pageKey,
            moduleKey: effective.uiContext.moduleKey,
            source: effective.uiContext.source,
            inputMode: effective.uiContext.inputMode,
            docTitle: effective.uiContext.doc?.title || null,
            docSection: effective.uiContext.doc?.section || null,
          }
        : null,
      flowSuggested: {
        type: "generic_operational_support",
        step: 1,
        data: flowData,
      },
    });

    setActiveFlow(
      {
        type: "generic_operational_support",
        step: 1,
        data: flowData,
      },
      effective.restaurantId ?? null,
      effective.sessionId ?? null,
    );

    return {
      reply,
      brain: {
        reply,
        parsedIntent: localParsed,
        usedLLM: false,
        rawModelResponse: null,
      },
      operations,
    };
  }

  // ==========================================================
  // CORSIA LOCALE PRIORITARIA: duplicate / anomaly check
  // ==========================================================

  if (
    localParsed.type === "reservation_duplicate_check" ||
    localParsed.type === "reservation_anomaly_check" ||
    localReservationOpsMode === "duplicate" ||
    localReservationOpsMode === "anomaly"
  ) {
    const activeFlow = getActiveFlow(
      effective.restaurantId ?? null,
      effective.sessionId ?? null,
    );

    const activeFlowDraft =
      !isConfirmReservationUpdateFlow(activeFlow) &&
      !isSelectReservationToModifyFlow(activeFlow) &&
      !isConfirmReservationCancelFlow(activeFlow) &&
      !isSelectReservationToCancelFlow(activeFlow) &&
      !isConfirmReservationDuplicateCreateFlow(activeFlow)
        ? readActiveReservationDraftFromFlow(activeFlow)
        : null;

    const parsedDraft = localParsed.reservationDraft
      ? ({ ...localParsed.reservationDraft } as ReservationDraft)
      : null;

    const draft = mergeReservationDrafts(activeFlowDraft, parsedDraft);

    const forcedParsed: ParsedIntent =
      localParsed.type === "reservation_duplicate_check" ||
      localParsed.type === "reservation_anomaly_check"
        ? localParsed
        : ({
            ...localParsed,
            type:
              localReservationOpsMode === "anomaly"
                ? "reservation_anomaly_check"
                : "reservation_duplicate_check",
          } as ParsedIntent);

    const localReply = buildDeterministicReservationOpsReply(forcedParsed);

    const reservationFlowReply = await handleReservationFlows({
      parsed: forcedParsed,
      userMessage: normalizedUserMessage,
      reply: localReply,
      draft,
      activeFlow,
      restaurantId: effective.restaurantId ?? null,
      effective,
      operations,
    });

    if (reservationFlowReply) {
      return {
        reply: reservationFlowReply,
        brain: {
          reply: reservationFlowReply,
          parsedIntent: forcedParsed,
          usedLLM: false,
          rawModelResponse: null,
        },
        operations,
      };
    }

    return {
      reply: localReply,
      brain: {
        reply: localReply,
        parsedIntent: forcedParsed,
        usedLLM: false,
        rawModelResponse: null,
      },
      operations,
    };
  }

  if (
    taskAgendaDecision.detected &&
    taskAgendaDecision.answer &&
    taskAgendaDecision.agenda
  ) {
    const reply = buildReply(taskAgendaDecision.answer, taskAgendaDecision.action || { type: "none" }, {
      intent: localParsed,
      uiContext: effective.uiContext
        ? {
            pathname: effective.uiContext.pathname,
            pageKey: effective.uiContext.pageKey,
            moduleKey: effective.uiContext.moduleKey,
            source: effective.uiContext.source,
            inputMode: effective.uiContext.inputMode,
            docTitle: effective.uiContext.doc?.title || null,
            docSection: effective.uiContext.doc?.section || null,
          }
        : null,
      flowSuggested: buildTaskAgendaFlowSuggested({
        activeFlowType:
          taskAgendaDecision.activeFlowType ||
          currentActiveFlow?.type ||
          "generic_operational_support",
        existingData:
          currentActiveFlow?.data && typeof currentActiveFlow.data === "object"
            ? (currentActiveFlow.data as Record<string, unknown>)
            : {},
        agenda: taskAgendaDecision.agenda,
        uiContext: effective.uiContext ?? null,
        userMessage: normalizedUserMessage,
        restaurantId: effective.restaurantId ?? null,
      }),
    });

    return {
      reply,
      brain: {
        reply,
        parsedIntent: localParsed,
        usedLLM: false,
        rawModelResponse: null,
      },
      operations,
    };
  }

  if (
    pendingFollowUpDecision.detected &&
    (pendingFollowUpDecision.contract?.kind === "staff_add_from_first_click" ||
      threadLock.kind === "topic_locked_staff_howto")
  ) {
    const pendingReply = buildPendingFollowUpReply({
      decision: pendingFollowUpDecision,
      uiContext: effective.uiContext ?? null,
    });

    if (pendingReply) {
      const answer = applyClientContinuityToLocalAnswer({
        answer: pendingReply.answer,
        recentTurn: clientRecentTurn,
        tone: "followup",
      });
      const reply = buildReply(answer, { type: "none" }, {
        intent: localParsed,
        uiContext: effective.uiContext
          ? {
              pathname: effective.uiContext.pathname,
              pageKey: effective.uiContext.pageKey,
              moduleKey: effective.uiContext.moduleKey,
              source: effective.uiContext.source,
              inputMode: effective.uiContext.inputMode,
              docTitle: effective.uiContext.doc?.title || null,
              docSection: effective.uiContext.doc?.section || null,
            }
          : null,
        flowSuggested: buildPendingFollowUpFlowSuggested({
          activeFlowType: currentActiveFlow?.type || "generic_operational_support",
          existingData:
            currentActiveFlow?.data && typeof currentActiveFlow.data === "object"
              ? (currentActiveFlow.data as Record<string, unknown>)
              : {},
          contract:
            pendingFollowUpDecision.contract || {
              kind: "staff_add_from_first_click",
              topic: "staff",
              stage: "awaiting_open",
            },
        }),
      });

      return {
        reply,
        brain: {
          reply,
          parsedIntent: localParsed,
          usedLLM: false,
          rawModelResponse: null,
        },
        operations,
      };
    }
  }

  // Guard operativo forte: messaggi con segnale operativo diretto
  // non devono essere intercettati dal recovery/repair
  const isStrongOperationalMessage = ((): boolean => {
    const m = normalizedUserMessage.toLowerCase();
    const hasStaffShortage =
      (m.includes("sala piena") || m.includes("sala") && m.includes("piena")) &&
      (m.includes("manca") || m.includes("mancano") || m.includes("manca una persona") || m.includes("persona in meno")) &&
      (m.includes("come mi muovo") || m.includes("stasera") || m.includes("cosa faccio") || m.includes("aiuto"));
    const hasComplaintReply =
      (m.includes("cliente") || m.includes("ospite") || m.includes("reclamo") || m.includes("lamenta") || m.includes("aspettato troppo")) &&
      (m.includes("preparami") || m.includes("risposta") || m.includes("messaggio") || m.includes("whatsapp"));
    return hasStaffShortage || hasComplaintReply;
  })();

  if (
    !isStrongOperationalMessage &&
    (responseStrategy.kind === "repair_reply" ||
    responseStrategy.kind === "local_howto" ||
    responseStrategy.kind === "guided_question" ||
    responseStrategy.kind === "guided_menu")
  ) {
    const answer =
      responseStrategy.kind === "repair_reply"
        ? buildRepairRecoveryReply({
            userMessage: normalizedUserMessage,
            uiContext: effective.uiContext ?? null,
            previousUserMessage,
          })
        : responseStrategy.kind === "local_howto"
          ? buildLocalHowToBlockerReply({
              userMessage: normalizedUserMessage,
              uiContext: effective.uiContext ?? null,
            })
          : buildUnderstandingClarifier({
              userMessage: normalizedUserMessage,
              parsed: localParsed,
              uiContext: effective.uiContext ?? null,
              previousUserMessage,
            })?.answer ||
            buildGuidanceDistressStarter({
              userMessage: normalizedUserMessage,
              uiContext: effective.uiContext ?? null,
              previousUserMessage,
            })?.answer ||
            "Va bene, riallineamoci da qui. Dimmi solo il punto operativo su cui vuoi che ti guidi adesso.";
    const continuityAwareAnswer = applyClientContinuityToLocalAnswer({
      answer,
      recentTurn: clientRecentTurn,
      tone: "recovery",
    });

    const reply = buildReply(continuityAwareAnswer, { type: "none" }, {
      intent: localParsed,
      uiContext: effective.uiContext
        ? {
            pathname: effective.uiContext.pathname,
            pageKey: effective.uiContext.pageKey,
            moduleKey: effective.uiContext.moduleKey,
            source: effective.uiContext.source,
            inputMode: effective.uiContext.inputMode,
            docTitle: effective.uiContext.doc?.title || null,
            docSection: effective.uiContext.doc?.section || null,
          }
        : null,
      understandingState: understandingState.kind,
      recoveryPolicy,
      responseStrategy: responseStrategy.kind,
      flowSuggested:
        currentActiveFlow?.type === "staff_planning" && currentActiveFlow?.data
          ? {
              type: "staff_planning",
              data: currentActiveFlow.data,
            }
          : understandingState.topic === "staff"
            ? buildPendingFollowUpFlowSuggested({
                activeFlowType: "generic_operational_support",
                existingData: {
                  topic: "staff",
                },
                contract: {
                  kind: "staff_add_from_first_click",
                  topic: "staff",
                  stage: "awaiting_open",
                },
              })
            : undefined,
    });

    return {
      reply,
      brain: {
        reply,
        parsedIntent: localParsed,
        usedLLM: false,
        rawModelResponse: null,
      },
      operations,
    };
  }

  // ==========================================================
  // CORSIA LOCALE PRIORITARIA: situazione oggi / status
  // ==========================================================

  if (
    responseStrategy.kind === "overview" &&
    localParsed.type === "check_status" ||
    (responseStrategy.kind === "overview" &&
      localParsed.type === "check_today_status")
  ) {
    try {
      const status = await getTodayOperationalStatus(effective.restaurantId);
      const md = formatTodayStatusMarkdown(status);

      const reply = buildReply(
        `Ecco la situazione aggiornata di oggi alle ore ${status.now}:\n\n${md}`,
        { type: "none" },
        {
          intent: localParsed,
          todayStatus: status,
          uiContext: effective.uiContext
            ? {
                pathname: effective.uiContext.pathname,
                pageKey: effective.uiContext.pageKey,
                moduleKey: effective.uiContext.moduleKey,
                source: effective.uiContext.source,
                inputMode: effective.uiContext.inputMode,
                docTitle: effective.uiContext.doc?.title || null,
                docSection: effective.uiContext.doc?.section || null,
              }
            : null,
        },
      );

      return {
        reply,
        brain: {
          reply,
          parsedIntent: localParsed,
          usedLLM: false,
          rawModelResponse: null,
        },
        operations,
      };
    } catch (err: any) {
      const msg =
        "Non sono riuscito a recuperare la situazione di oggi. Controlla i dati operativi del locale o riprova tra poco.";
      notificationManager.addAlert(
        "warning",
        "Errore situazione oggi",
        String(err?.message || err),
      );

      const reply = buildReply(msg, { type: "none" }, {
        intent: localParsed,
        uiContext: effective.uiContext
          ? {
              pathname: effective.uiContext.pathname,
              pageKey: effective.uiContext.pageKey,
              moduleKey: effective.uiContext.moduleKey,
              source: effective.uiContext.source,
              inputMode: effective.uiContext.inputMode,
            }
          : null,
      });

      operations.errors.push(
        String(err?.message || "Errore recupero situazione oggi"),
      );

      return {
        reply,
        brain: {
          reply,
          parsedIntent: localParsed,
          usedLLM: false,
          rawModelResponse: null,
        },
        operations,
      };
    }
  }
  const operatingContextLead = buildOperatingContextBrainLead(operatingContext);
  const messageForBrain = operatingContextLead
    ? `${normalizedUserMessage}\n\n${operatingContextLead}`
    : normalizedUserMessage;

  const brain = await processUserMessageWithGroqBrain(messageForBrain, {
    restaurantId: effective.restaurantId ?? null,
    sessionId: effective.sessionId ?? null,
    uiContext: effective.uiContext ?? null,
    previousUserMessage,
    clientRecentTurn: clientRecentTurn ?? null,
    clientOperationalSnapshot: clientOperationalSnapshot ?? null,
  });

  const parsed: ParsedIntent = brain.parsedIntent;

  let reply: AssistantReply = brain.reply;

  if (!effective.autoCreateReservations) {
    return { reply, brain, operations };
  }

  const activeFlow = getActiveFlow(
    effective.restaurantId ?? null,
    effective.sessionId ?? null,
  );

  const activeFlowDraft =
    !isConfirmReservationUpdateFlow(activeFlow) &&
    !isSelectReservationToModifyFlow(activeFlow) &&
    !isConfirmReservationCancelFlow(activeFlow) &&
    !isSelectReservationToCancelFlow(activeFlow) &&
    !isConfirmReservationDuplicateCreateFlow(activeFlow)
      ? readActiveReservationDraftFromFlow(activeFlow)
      : null;

  const parsedDraft = parsed.reservationDraft
    ? ({ ...parsed.reservationDraft } as ReservationDraft)
    : null;

  const replyNormalizedDraft = readNormalizedReservationDraftFromReply(reply);

  const draft = mergeReservationDrafts(
    mergeReservationDrafts(activeFlowDraft, parsedDraft),
    replyNormalizedDraft,
  );

  // ==========================================================
  // FLOW ESTERNI PRENOTAZIONI: modify / cancel / confirm
  // ==========================================================

  const reservationFlowReply = await handleReservationFlows({
    parsed,
    userMessage: normalizedUserMessage,
    reply,
    draft,
    activeFlow,
    restaurantId: effective.restaurantId ?? null,
    effective,
    operations,
  });

  if (reservationFlowReply) {
    return { reply: reservationFlowReply, brain, operations };
  }

  // ==========================================================
  // CREAZIONE PRENOTAZIONE
  // ==========================================================

  const shouldAttemptReservationCreation = shouldTryAutoCreateReservation({
    userMessage: normalizedUserMessage,
    parsed,
    uiContext: effective.uiContext ?? null,
    draft,
    reply,
  });

  if (!shouldAttemptReservationCreation) {
    return { reply, brain, operations };
  }

  if (!draft) {
    operations.errors.push("Nessun draft prenotazione riconosciuto");
    return { reply, brain, operations };
  }

  const createResult = await createReservationFromDraft({
    draft,
    restaurantId: effective.restaurantId ?? null,
    autoSendWhatsApp: Boolean(effective.autoSendWhatsApp),
  });

  if (!createResult.ok) {
    if (createResult.missing) {
      operations.reservationMissingFields = createResult.missing;

      if (shouldAppendReservationMissingTail(reply)) {
        reply = buildReply(
          reply.answer +
            `\n\nPer completare la prenotazione mi mancano: ${createResult.missing.join(", ")}.`,
          reply.action || { type: "none" },
          {
            ...(reply.meta || {}),
            reservationMissingFields: createResult.missing,
            flowSuggested: buildPendingFollowUpFlowSuggested({
              activeFlowType: "create_reservation",
              existingData: draft as Record<string, unknown>,
              contract: {
                kind: "reservation_missing_fields",
                topic: "reservations",
                missingFields: createResult.missing,
              },
            }),
          },
        );
      } else {
        reply = buildReply(reply.answer, reply.action || { type: "none" }, {
          ...(reply.meta || {}),
          reservationMissingFields: createResult.missing,
          flowSuggested: buildPendingFollowUpFlowSuggested({
            activeFlowType: "create_reservation",
            existingData: draft as Record<string, unknown>,
            contract: {
              kind: "reservation_missing_fields",
              topic: "reservations",
              missingFields: createResult.missing,
            },
          }),
        });
      }
    } else if (createResult.error) {
      operations.errors.push(createResult.error);
      notificationManager.addAlert(
        "warning",
        "Errore creazione prenotazione",
        createResult.error,
      );

      reply = buildReply(
        "⚠️ Non sono riuscita a registrare la prenotazione nel sistema in modo affidabile. Controllo da rifare prima di confermarla al cliente.",
        reply.action || { type: "none" },
        { ...(reply.meta || {}), reservationCreateError: createResult.error },
      );
    }

    return { reply, brain, operations };
  }

  const reservationId = createResult.id!;
  operations.createdReservationId = reservationId;

  let postInsertMeta: {
    whatsappUrl: string | null;
    whatsappText: string | null;
    customerPhone: string | null;
    qrUrl: string | null;
    qrImageUrl: string | null;
    notificationMethod?: string;
    notificationSent?: boolean;
  } = {
    whatsappUrl: null,
    whatsappText: null,
    customerPhone: null,
    qrUrl: null,
    qrImageUrl: null,
    notificationMethod: undefined,
    notificationSent: undefined,
  };

  try {
    if (!effective.restaurantId) throw new Error("restaurantId mancante");
    const sb = getDbClientOrThrow();

    const post = await runReservationPostInsert({
      sb,
      reservationId,
      restaurantId: effective.restaurantId,
      sendWhatsApp: !!effective.autoSendWhatsApp,
    });

    operations.whatsappMessageId = post.whatsappMessageId ?? null;

    postInsertMeta = {
      whatsappUrl: post.whatsappUrl ?? null,
      whatsappText: post.whatsappText ?? null,
      customerPhone: post.customerPhone ?? null,
      qrUrl: post.qrUrl ?? null,
      qrImageUrl: post.qrImageUrl ?? null,
      notificationMethod: post.notificationMethod,
      notificationSent: post.notificationSent,
    };

    if (post.error) operations.errors.push(post.error);
  } catch (err: any) {
    operations.errors.push(String(err?.message || err));
    notificationManager.addAlert(
      "info",
      "Post-insert non completato",
      String(err?.message || err),
    );
  }

  const createdReservation = buildCreatedReservationLite({
    reservationId,
    draft,
  });

  const finalAnswerLines: string[] = [
    buildReservationCreatedAnswer({
      baseAnswer: reply.answer,
      reservationId,
      draft,
    }),
  ];

  if (postInsertMeta.whatsappUrl && postInsertMeta.customerPhone) {
    finalAnswerLines.push(
      "",
      "Ti apro anche WhatsApp con la conferma cliente già pronta in formato più pulito, con check-in disponibile.",
    );
  } else if (postInsertMeta.customerPhone && !postInsertMeta.whatsappUrl) {
    finalAnswerLines.push(
      "",
      "La prenotazione è salvata. Il numero cliente è presente, ma non sono riuscita a preparare correttamente l’apertura di WhatsApp.",
    );
  } else {
    finalAnswerLines.push(
      "",
      "La prenotazione è salvata. Per preparare anche WhatsApp mi serve un numero cliente valido.",
    );
  }

  const finalAction =
    postInsertMeta.whatsappUrl && postInsertMeta.customerPhone
      ? ({
          type: "open_whatsapp",
          url: postInsertMeta.whatsappUrl,
          target: "_blank",
        } as const)
      : reply.action || { type: "none" };

  reply = buildReply(finalAnswerLines.join("\n"), finalAction as any, {
    ...(reply.meta || {}),
    reservationId,
    autoWhatsApp: effective.autoSendWhatsApp,
    reservationSaved: true,
    internalReservationSaved: true,
    reservationDraftFinal: {
      name: draft.name || "",
      phone: normPhone(draft.phone),
      date: normalizeDraftDateValue(draft.date),
      time: normalizeDraftTimeValue(draft.time),
      pax: draft.pax ?? ((draft.adults ?? 0) + (draft.children ?? 0) || 1),
      area: draft.area || "",
    },
    lastCreatedReservationSummary: buildPostCreateReservationSummary(
      createdReservation,
      draft,
    ),
    postCreateCorrectionReady: true,
    flowSuggested: {
      type: "confirm_reservation_update",
      data: buildPendingUpdateFlowFromReservation({
        reservation: createdReservation,
        restaurantId: String(effective.restaurantId || ""),
        draft,
      }),
    },
    whatsappManualUrl: postInsertMeta.whatsappUrl,
    whatsappManualText: postInsertMeta.whatsappText,
    whatsappManualPhone: postInsertMeta.customerPhone,
    reservationQrUrl: postInsertMeta.qrUrl,
    reservationQrImageUrl: postInsertMeta.qrImageUrl,
    notificationMethod: postInsertMeta.notificationMethod || null,
    notificationSent:
      typeof postInsertMeta.notificationSent === "boolean"
        ? postInsertMeta.notificationSent
        : null,
  });

  return { reply, brain, operations };
}
