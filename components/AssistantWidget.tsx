"use client";

import Image from "next/image";
import { useEffect, useRef, useState, useCallback, useMemo } from "react";
import type { KeyboardEventHandler, PointerEventHandler } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { usePathname, useRouter } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import { getTenantId } from "@/lib/ops/tenant";
import { useRestaurantStore } from "@/lib/store";
import {
  buildVoiceRuntimeConfig,
  ensureLocalVoiceRuntime,
  getLocalVoiceAvailability,
  getLocalVoiceRuntime,
  PREMIUM_VOICE_AVAILABLE,
  WAKE_WORD,
} from "@/lib/voice/localVoiceRuntime";
import type {
  LocalVoiceRuntime,
  SpeechRecognition,
  SpeechRecognitionEvent,
  VoiceRuntimeConfig,
} from "@/lib/voice/localVoiceRuntime";
import {
  CircleHelp,
  Volume2,
  VolumeX,
  Mic,
  MicOff,
  Eraser,
  X,
  PanelRightClose,
  PanelRightOpen,
  Minimize2,
  Maximize2,
} from "lucide-react";
import AssistantWidgetChatBody from "./assistant-widget/AssistantWidgetChatBody";
import AssistantWidgetHeader, {
  type AssistantHeaderButton,
} from "./assistant-widget/AssistantWidgetHeader";
import AssistantWidgetComposer from "./assistant-widget/AssistantWidgetComposer";
import type { NoraFileImportResult } from "./assistant-widget/AssistantWidgetFileAttachButton";
import {
  QUICK_ACTIONS,
  QUICK_COMMANDS,
  type QuickAction,
  type QuickCommand,
} from "./assistant-widget/config";
import {
  type RestaurantMetaRow,
  RESTAURANT_ID_STORAGE_KEYS,
  RESTAURANT_NAME_STORAGE_KEYS,
  RESTAURANT_SLUG_STORAGE_KEYS,
  getCookie,
  getLocalStorageValue,
  getSessionStorageValue,
  getStructuredStorageRestaurantValue,
  pickStoreSnapshot,
  prettifyRestaurantLabel,
  resolveRestaurantDisplayName,
  safeStr,
  sanitizeRestaurantNameCandidate,
  sanitizeRestaurantSlugCandidate,
  setCookie,
} from "./assistant-widget/restaurant";
import {
  buildAssistantVoiceUi,
  type VoiceSessionStatus,
} from "./assistant-widget/voice-ui";
import {
  bindAssistantAskEvents,
  buildPrefillFromAsk,
  type AssistantAskEventDetail,
} from "./assistant-widget/assistant-ask";
import {
  type QuickCategoryKey,
  ADMIN_DASH_CANONICAL,
  ADMIN_DASH_LEGACY,
  canonicalizeAdminDashboardPath,
  prefersReducedMotion,
  formatConversationDivider,
  isPathSelected,
  labelForSuggestedNav,
  deriveSuggestedTarget,
  deriveModuleKey,
  derivePageKey,
  moduleAccent,
  sidebarPageLabel,
  shouldShowConversationDivider,
} from "./assistant-widget/ui-helpers";
import { type FeedbackRating } from "./assistant-widget/AssistantMessageBubble";
import { ASSISTANT_NAVIGATION_RULES } from "./assistant-widget/navigation-rules";
import {
  buildContextAwareFallback,
  cleanAssistantTextForDisplay,
  isBadAssistantAnswer,
  prepareAssistantTextForSpeech,
  type AssistantUiContext,
} from "./assistant-widget/text-helpers";

// ============================================
// TYPES
// ============================================

type InputOrigin = "text" | "voice";
type PanelWidthMode = "default" | "wide";
type WidgetViewMode = "dock" | "focus";
type AssistantDockState = "avatar" | "hidden";

type AssistantAction =
  | { type: "navigate"; target: string }
  | { type: "open_new_reservation" }
  | { type: "open_tables" }
  | { type: "open_calendar" }
  | {
      type: "inject_notification";
      level: "success" | "error" | "info" | "warning";
      message: string;
    }
  | { type: "none" };

type ChatMessage = {
  id: string;
  role: "assistant" | "user";
  kind?: "welcome" | "help" | "normal";
  content: string;
  timestamp: number;
  action?: AssistantAction;
  navigateTo?: string | null;
  meta?: Record<string, unknown> & {
    usedLLM?: boolean;
    usedRAG?: boolean;
    parsedIntent?: string;
    confidence?: number;
    latencyMs?: number;
  };
};

type InteractionLog = {
  userMessage: string;
  aiResponse: string;
  timestamp: number;
  userFeedback?: "helpful" | "unhelpful" | "incorrect" | null;
  restaurantId: string;
  context: {
    pathname: string;
    messageCount?: number;
    mode?: "proactive" | "standard";
  };
};

type AssistantResponseMeta = Record<string, unknown> & {
  usedLLM?: boolean;
  usedRAG?: boolean;
  parsedIntent?: string;
  confidence?: number;
  latencyMs?: number;
  whatsappManualUrl?: string | null;
  flowSuggested?: {
    type?: string;
    step?: number;
    data?: Record<string, unknown>;
  };
};

type AssistantApiResponse = {
  ok: boolean;
  answer: string;
  action?: any;
  navigateTo?: string | null;
  meta?: AssistantResponseMeta;
  reply?: {
    answer?: string;
    action?: any;
    navigateTo?: string | null;
    meta?: AssistantResponseMeta;
  };
  error?: string;
};

type LaborInterviewExportFormat = "csv" | "docx";

type AskDocsApiResponse = {
  ok: boolean;
  answer?: string;
  error?: string;
  sources?: Array<{
    title?: string;
    section?: string;
    scope?: "tenant" | "global";
    version?: number;
  }>;
};

type HeaderButton = AssistantHeaderButton;

type AssistantRecentTurn = {
  lastUserMessage?: string;
  lastAssistantLead?: string;
  lastModuleKey?: string;
  lastPageKey?: string;
  currentIntent?: string;
  currentPriority?: string;
  lastMicroGoal?: string;
  lastRecommendedNextStep?: string;
  updatedAt?: number;
};

type AssistantOperationalSnapshot = {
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
};

type AssistantThreadState = {
  flowSuggested?: {
    type?: string;
    step?: number;
    data?: Record<string, unknown>;
  };
  recentTurn?: AssistantRecentTurn;
  operationalSnapshot?: AssistantOperationalSnapshot;
};

// ============================================
// HELPERS
// ============================================

const ASSISTANT_NAME = "Nora";
const VOICE_AUTO_SEND_DELAY_MS = 2000;
const SPEECH_RESUME_GUARD_MS = 1100;
const WAKE_WORD_VARIANTS = ["nora", "norah"];
const ASSISTANT_WIDGET_SESSION_KEY = "wepax:assistant-widget:session";
const ASSISTANT_WIDGET_SESSION_FALLBACK_KEY =
  "wepax:assistant-widget:session:last";
const ASSISTANT_WIDGET_FLOATING_POSITION_KEY =
  "wepax:assistant-widget:floating-position:v1";
const ASSISTANT_WIDGET_VOICE_NAME_KEY = "wepax:nora:voice-name:v1";
const NORA_PREFERRED_BROWSER_VOICE_HINT = "google italiano";
const ASSISTANT_WIDGET_TRIGGER_WIDTH = 88;
const ASSISTANT_WIDGET_TRIGGER_HEIGHT = 108;
const ASSISTANT_WIDGET_TRIGGER_MARGIN = 12;
const ASSISTANT_WIDGET_LONG_PRESS_MS = 420;
const ASSISTANT_WIDGET_DOCK_STATE_KEY = "wepax:nora:dock-state:v1";

function escapeRegExp(input: string) {
  return String(input).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function normalizeSpeechText(input: string) {
  return String(input || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\w\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeVoiceName(value: unknown) {
  return String(value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function isPreferredNoraBrowserVoice(name: unknown) {
  const normalized = normalizeVoiceName(name);
  return normalized.includes(NORA_PREFERRED_BROWSER_VOICE_HINT);
}

function normalizeOperationalText(input: string) {
  return String(input || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\w\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function compactAssistantCarryText(input: string, max = 220) {
  const cleaned = cleanAssistantTextForDisplay(input);
  if (!cleaned) return "";

  const line = cleaned
    .split("\n")
    .map((item) => item.trim())
    .find((item) => item && !/^\d{1,2}:\d{2}$/.test(item));

  return String(line || cleaned).replace(/\s+/g, " ").trim().slice(0, max);
}

function compactThreadCarryText(input: unknown, max = 220) {
  return String(input || "").replace(/\s+/g, " ").trim().slice(0, max);
}

function prettifyAssistantThreadLabel(input: unknown) {
  return compactThreadCarryText(input, 120).replace(/[_-]+/g, " ");
}

function readAssistantIntentLabel(meta?: Record<string, unknown> | null) {
  const parsedIntent = compactThreadCarryText(meta?.parsedIntent, 80);
  if (parsedIntent) return prettifyAssistantThreadLabel(parsedIntent);

  const flowSuggested =
    meta?.flowSuggested && typeof meta.flowSuggested === "object"
      ? (meta.flowSuggested as Record<string, unknown>)
      : null;
  const flowType = compactThreadCarryText(flowSuggested?.type, 80);
  if (flowType) return prettifyAssistantThreadLabel(flowType);

  const intent =
    meta?.intent && typeof meta.intent === "object"
      ? (meta.intent as Record<string, unknown>)
      : null;
  const intentType = compactThreadCarryText(intent?.type, 80);
  if (intentType) return prettifyAssistantThreadLabel(intentType);

  return "";
}

function deriveAssistantPriorityLabel(args: {
  intentLabel?: string;
  uiContext: AssistantUiContext;
}) {
  const intent = normalizeOperationalText(args.intentLabel || "");
  const moduleKey = normalizeOperationalText(args.uiContext.moduleKey || "");
  const pageKey = normalizeOperationalText(args.uiContext.pageKey || "");
  const location = moduleKey || pageKey;

  if (intent.includes("reservation") || intent.includes("prenot")) {
    return "Chiudere bene la prenotazione aperta";
  }

  if (intent.includes("duplicate") || intent.includes("doppion")) {
    return "Controllare subito i possibili doppioni";
  }

  if (intent.includes("anomaly") || intent.includes("anom")) {
    return "Verificare subito le prenotazioni sospette";
  }

  if (intent.includes("status") || intent.includes("today")) {
    return "Leggere bene la situazione operativa del momento";
  }

  if (location.includes("director") || location.includes("cockpit")) {
    return "Mettere a fuoco la priorita operativa del turno";
  }

  if (location.includes("staff")) {
    return "Sbloccare il punto operativo dello staff";
  }

  if (location.includes("docs")) {
    return "Chiarire il passaggio operativo aperto";
  }

  if (location.includes("reservations") || location.includes("prenotazioni")) {
    return "Restare sul lavoro aperto delle prenotazioni";
  }

  return "";
}

function buildAssistantRecentTurn(args: {
  userMessage: string;
  assistantMessage: string;
  uiContext: AssistantUiContext;
  meta?: Record<string, unknown> | null;
  previousTurn?: AssistantRecentTurn | null;
}): AssistantRecentTurn {
  const intentLabel =
    readAssistantIntentLabel(args.meta) ||
    compactThreadCarryText(args.previousTurn?.currentIntent, 80);
  const priorityLabel =
    deriveAssistantPriorityLabel({
      intentLabel,
      uiContext: args.uiContext,
    }) || compactThreadCarryText(args.previousTurn?.currentPriority, 160);
  const lastMicroGoal =
    compactAssistantCarryText(args.userMessage, 180) ||
    compactThreadCarryText(args.previousTurn?.lastMicroGoal, 180);
  const lastRecommendedNextStep =
    compactAssistantCarryText(args.assistantMessage, 220) ||
    compactThreadCarryText(args.previousTurn?.lastRecommendedNextStep, 220);

  return {
    lastUserMessage: String(args.userMessage || "").trim().slice(0, 320),
    lastAssistantLead: compactAssistantCarryText(args.assistantMessage, 220),
    lastModuleKey: String(args.uiContext.moduleKey || "").trim() || "",
    lastPageKey: String(args.uiContext.pageKey || "").trim() || "",
    currentIntent: intentLabel,
    currentPriority: priorityLabel,
    lastMicroGoal,
    lastRecommendedNextStep,
    updatedAt: Date.now(),
  };
}

function buildAssistantOperationalSnapshot(args: {
  meta?: Record<string, unknown> | null;
  previousSnapshot?: AssistantOperationalSnapshot | null;
}): AssistantOperationalSnapshot | undefined {
  const flowSuggested =
    args.meta?.flowSuggested && typeof args.meta.flowSuggested === "object"
      ? (args.meta.flowSuggested as Record<string, unknown>)
      : null;
  const flowData =
    flowSuggested?.data && typeof flowSuggested.data === "object"
      ? (flowSuggested.data as Record<string, unknown>)
      : null;
  const taskAgenda =
    flowData?.taskAgenda && typeof flowData.taskAgenda === "object"
      ? (flowData.taskAgenda as Record<string, unknown>)
      : null;
  const taskState =
    flowData?.taskState && typeof flowData.taskState === "object"
      ? (flowData.taskState as Record<string, unknown>)
      : null;
  const entityRef =
    taskState?.entityRef && typeof taskState.entityRef === "object"
      ? (taskState.entityRef as Record<string, unknown>)
      : null;
  const nextUsefulAction =
    taskState?.nextUsefulAction && typeof taskState.nextUsefulAction === "object"
      ? (taskState.nextUsefulAction as Record<string, unknown>)
      : null;
  const firstPendingQuestion =
    Array.isArray(taskState?.pendingQuestions) &&
    taskState.pendingQuestions.length > 0
      ? taskState.pendingQuestions[0]
      : null;
  const primaryPendingQuestion =
    firstPendingQuestion && typeof firstPendingQuestion === "object"
      ? compactThreadCarryText(
          (firstPendingQuestion as Record<string, unknown>).question,
          220,
        )
      : "";
  const antiCollisionHints =
    taskState?.antiCollisionHints &&
    typeof taskState.antiCollisionHints === "object"
      ? (taskState.antiCollisionHints as Record<string, unknown>)
      : null;
  const protectedDomains = Array.isArray(antiCollisionHints?.protectedDomains)
    ? antiCollisionHints.protectedDomains
        .map((item) => compactThreadCarryText(item, 80))
        .filter(Boolean)
        .slice(0, 4)
    : [];
  const constraintLabels = Array.isArray(taskState?.constraints)
    ? taskState.constraints
        .map((item) =>
          item && typeof item === "object"
            ? compactThreadCarryText(
                (item as Record<string, unknown>).value,
                160,
              )
            : "",
        )
        .filter(Boolean)
        .slice(0, 3)
    : [];
  const collectedFacts =
    taskState?.collectedFacts && typeof taskState.collectedFacts === "object"
      ? (taskState.collectedFacts as Record<string, unknown>)
      : null;
  const directorStaffingRisk =
    collectedFacts?.directorStaffingRisk &&
    typeof collectedFacts.directorStaffingRisk === "object"
      ? (collectedFacts.directorStaffingRisk as Record<string, unknown>)
      : null;
  const previousSnapshot = args.previousSnapshot || null;

  const nextUsefulActionLabel =
    compactThreadCarryText(nextUsefulAction?.label, 220) ||
    compactThreadCarryText(previousSnapshot?.nextUsefulAction, 220);
  const currentStepLabel = compactThreadCarryText(taskState?.currentStep, 120);
  const pendingQuestionLabel =
    primaryPendingQuestion ||
    compactThreadCarryText(previousSnapshot?.primaryPendingQuestion, 220);
  const riskLabel =
    compactThreadCarryText(
      directorStaffingRisk?.riskLine ||
        directorStaffingRisk?.label ||
        directorStaffingRisk?.reason,
      180,
    ) || compactThreadCarryText(previousSnapshot?.riskLabel, 180);
  const taskKindLabel = compactThreadCarryText(taskState?.taskKind, 80);
  const taskDomainLabel = compactThreadCarryText(taskState?.domain, 80);
  const sameTaskBlock =
    !!previousSnapshot &&
    taskKindLabel &&
    taskDomainLabel &&
    taskKindLabel === compactThreadCarryText(previousSnapshot.taskKind, 80) &&
    taskDomainLabel === compactThreadCarryText(previousSnapshot.taskDomain, 80);
  const changedStep =
    sameTaskBlock &&
    currentStepLabel &&
    currentStepLabel !==
      compactThreadCarryText(previousSnapshot?.currentStep, 120);
  const changedAction =
    sameTaskBlock &&
    nextUsefulActionLabel &&
    nextUsefulActionLabel !==
      compactThreadCarryText(previousSnapshot?.nextUsefulAction, 220);
  const changedQuestion =
    sameTaskBlock &&
    pendingQuestionLabel &&
    pendingQuestionLabel !==
      compactThreadCarryText(previousSnapshot?.primaryPendingQuestion, 220);
  const previousMotionTurns =
    typeof previousSnapshot?.motionTurns === "number" &&
    Number.isFinite(previousSnapshot.motionTurns)
      ? Math.max(0, previousSnapshot.motionTurns)
      : 0;
  const motionTurns = !sameTaskBlock
    ? 0
    : changedStep || changedAction || changedQuestion
      ? 0
      : previousMotionTurns + 1;
  const motionState = !previousSnapshot
    ? "fresh"
    : !sameTaskBlock
      ? "shifted"
      : changedStep || changedAction || changedQuestion
        ? "advancing"
        : motionTurns >= 4
          ? "stuck"
          : motionTurns >= 2
            ? "stalled"
            : "holding";

  const snapshot: AssistantOperationalSnapshot = {
    flowType: compactThreadCarryText(flowSuggested?.type, 80),
    agendaKind: compactThreadCarryText(taskAgenda?.kind, 80),
    agendaTopic: compactThreadCarryText(taskAgenda?.topic, 80),
    taskKind: taskKindLabel,
    taskDomain: taskDomainLabel,
    motionState,
    motionTurns,
    currentStep: currentStepLabel,
    nextUsefulAction: nextUsefulActionLabel,
    primaryPendingQuestion: pendingQuestionLabel,
    protectedDomains:
      protectedDomains.length > 0
        ? protectedDomains
        : previousSnapshot?.protectedDomains || [],
    constraintLabels:
      constraintLabels.length > 0
        ? constraintLabels
        : previousSnapshot?.constraintLabels || [],
    timeframe:
      compactThreadCarryText(taskAgenda?.timeframe || entityRef?.timeframe, 40) ||
      compactThreadCarryText(previousSnapshot?.timeframe, 40),
    serviceMoment:
      compactThreadCarryText(
        taskAgenda?.serviceMoment || entityRef?.serviceMoment,
        40,
      ) || compactThreadCarryText(previousSnapshot?.serviceMoment, 40),
    reservationFocus:
      compactThreadCarryText(
        taskAgenda?.reservationFocus || entityRef?.reservationFocus,
        60,
      ) || compactThreadCarryText(previousSnapshot?.reservationFocus, 60),
    department:
      compactThreadCarryText(
        taskAgenda?.department || entityRef?.department,
        60,
      ) || compactThreadCarryText(previousSnapshot?.department, 60),
    setupScope:
      compactThreadCarryText(collectedFacts?.setupScope, 60) ||
      compactThreadCarryText(previousSnapshot?.setupScope, 60),
    riskLabel,
    updatedAt: Date.now(),
  };

  const hasSignal = Object.entries(snapshot).some(([key, value]) => {
    if (key === "updatedAt") return false;
    if (Array.isArray(value)) return value.length > 0;
    return Boolean(String(value || "").trim());
  });

  return hasSignal ? snapshot : args.previousSnapshot || undefined;
}

function textHasAny(text: string, needles: string[]) {
  return needles.some((needle) => text.includes(needle));
}

function shouldBypassLocalNavigationForReservationOps(message: string) {
  const text = normalizeOperationalText(message);
  if (!text) return false;

  const hasVerb = textHasAny(text, [
    "hai notato",
    "notato",
    "ci sono",
    "vedi",
    "controlla",
    "controllami",
    "verifica",
    "cerca",
    "trova",
    "fammi vedere",
    "guarda",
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

  if (!hasReservationScope) return false;
  if (hasVerb && (hasDuplicateSignal || hasAnomalySignal)) return true;
  if (hasDuplicateSignal || hasAnomalySignal) return true;

  return false;
}

function sanitizeMessageActionForChat(action: any): AssistantAction | undefined {
  if (!action || typeof action !== "object") return undefined;

  if (action.type === "navigate" && typeof action.target === "string") {
    return { type: "navigate", target: action.target };
  }

  if (action.type === "open_new_reservation") {
    return { type: "open_new_reservation" };
  }

  if (action.type === "open_tables") {
    return { type: "open_tables" };
  }

  if (action.type === "open_calendar") {
    return { type: "open_calendar" };
  }

  if (
    action.type === "inject_notification" &&
    typeof action.message === "string" &&
    ["success", "error", "info", "warning"].includes(String(action.level))
  ) {
    return {
      type: "inject_notification",
      level: action.level,
      message: action.message,
    };
  }

  if (action.type === "none") {
    return { type: "none" };
  }

  return undefined;
}

function wakeWordRegex() {
  const variants = Array.from(
    new Set([WAKE_WORD, ...WAKE_WORD_VARIANTS].map((x) => normalizeSpeechText(x))),
  ).filter(Boolean);

  return new RegExp(`\\b(?:${variants.map(escapeRegExp).join("|")})\\b`, "i");
}

function transcriptHasWakeWord(input: string) {
  return wakeWordRegex().test(normalizeSpeechText(input));
}

function stripWakeWordFromTranscript(input: string) {
  return String(input || "")
    .replace(wakeWordRegex(), "")
    .replace(/\s+/g, " ")
    .trim();
}

function buildWelcomeMessage(): ChatMessage {
  return {
    id: "welcome",
    role: "assistant",
    kind: "welcome",
    content: "Benissimo, sono pronta. Da dove vuoi partire?",
    timestamp: Date.now(),
  };
}

function normalizeAssistantContinuationText(value: unknown) {
  return String(value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\w\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function lastAssistantMessageMentionsHospitalityChecklist(
  messages: ChatMessage[],
) {
  const lastAssistant = [...messages]
    .reverse()
    .find((msg) => msg.role === "assistant" && msg.kind === "normal");

  const text = normalizeAssistantContinuationText(lastAssistant?.content || "");

  if (!text) return false;

  const talksAboutHospitality =
    text.includes("accoglienza") ||
    text.includes("hospitality") ||
    text.includes("cliente") ||
    text.includes("clienti") ||
    text.includes("sala");

  const offeredChecklist =
    text.includes("checklist") ||
    text.includes("sala e accoglienza") ||
    text.includes("versione piu operativa") ||
    text.includes("versione piu operativa e stampabile") ||
    text.includes("ogni cliente deve ricevere") ||
    text.includes("gesto di riconoscimento") ||
    text.includes("prima dell arrivo") ||
    text.includes("ingresso") ||
    text.includes("attesa") ||
    text.includes("dopo visita");

  return talksAboutHospitality && offeredChecklist;
}

function detectHospitalityChecklistFollowUp(message: string) {
  const text = normalizeAssistantContinuationText(message);

  const hasConfirmOrAction =
    /\b(si|ok|va bene|procedi|fai|falla|fallo|prepara|preparala|preparami|trasforma|trasformala|crea|creala|fammi|scrivi|scrivila)\b/.test(
      text,
    );

  const hasChecklistSignal =
    /\b(checklist|checklista|lista|procedura|guida|standard|spunte|responsabile|reparto|reparti)\b/.test(
      text,
    );

  const hasPrintableSignal =
    /\b(stampabile|stampa|stampare|operativa|operativo|spunte|responsabile|reparto|reparti)\b/.test(
      text,
    );

  const isVeryShortConfirmation =
    /^(si|ok|va bene|procedi|prepara|preparala|falla|fallo)(\s+(ok|pure|si|bene|checklist|checklista|stampabile|operativa|operativo|versione|piu)){0,8}$/.test(
      text,
    );

  return {
    wantsChecklist:
      hasConfirmOrAction && (hasChecklistSignal || isVeryShortConfirmation),
    wantsPrintableChecklist:
      hasConfirmOrAction && (hasPrintableSignal || text.includes("stampabile")),
  };
}


function buildPrintableHospitalityChecklistContent() {
  return [
    "Certo. Te la preparo in formato stampabile, pensata per essere usata prima del servizio con responsabile, orario e spunte.",
    "",
    "CHECKLIST STAMPABILE - ACCOGLIENZA CLIENTI",
    "",
    "Data: ____________________",
    "",
    "Servizio: □ Pranzo  □ Cena  □ Evento  □ Altro: ____________________",
    "",
    "Responsabile accoglienza: ____________________",
    "",
    "Responsabile sala: ____________________",
    "",
    "OBIETTIVO DEL SERVIZIO",
    "",
    "Ogni cliente deve essere accolto, seguito e salutato con attenzione chiara e riconoscibile.",
    "",
    "1. PRIMA DELL’ARRIVO",
    "",
    "□ Prenotazioni controllate",
    "□ Nomi clienti importanti segnati",
    "□ Pax, orari e aree verificati",
    "□ Feste, bambini o richieste particolari evidenziate",
    "□ Tavoli delicati comunicati allo staff",
    "□ Eventuale messaggio WhatsApp inviato",
    "",
    "Note:",
    "____________________________________________________________",
    "____________________________________________________________",
    "",
    "2. INGRESSO CLIENTI",
    "",
    "□ Cliente salutato entro pochi secondi",
    "□ Nome usato quando disponibile",
    "□ Prenotazione confermata con sicurezza",
    "□ Cliente accompagnato o preso in carico senza lasciarlo fermo",
    "□ Eventuali attese spiegate prima che il cliente chieda",
    "",
    "Frase guida:",
    "“Buonasera, ben arrivati. Vi accompagno subito / vi seguo io tra un attimo.”",
    "",
    "Note:",
    "____________________________________________________________",
    "____________________________________________________________",
    "",
    "3. ATTESA O TAVOLO NON PRONTO",
    "",
    "□ Tempo di attesa comunicato in modo realistico",
    "□ Cliente aggiornato almeno ogni pochi minuti",
    "□ Micro-attenzione valutata se l’attesa cresce",
    "□ Responsabile avvisato se il cliente mostra disagio",
    "",
    "Frase guida:",
    "“Vi tengo aggiornati io, così non restate in sospeso.”",
    "",
    "Note:",
    "____________________________________________________________",
    "____________________________________________________________",
    "",
    "4. ARRIVO AL TAVOLO",
    "",
    "□ Tavolo controllato prima dell’accompagnamento",
    "□ Sedie, bambini, passeggini o esigenze particolari gestiti",
    "□ Primo passaggio cameriere entro pochi minuti",
    "□ Proposte del giorno raccontate con tono chiaro",
    "",
    "Frase guida:",
    "“Vi lascio sistemare, torno subito per raccontarvi le proposte di oggi.”",
    "",
    "Note:",
    "____________________________________________________________",
    "____________________________________________________________",
    "",
    "5. DURANTE IL SERVIZIO",
    "",
    "□ Tavoli osservati senza aspettare sempre la chiamata",
    "□ Attese o dubbi intercettati in anticipo",
    "□ Problemi gestiti fuori dalla vista degli altri clienti",
    "□ Responsabile chiamato quando serve",
    "□ Almeno un controllo gentile fatto sui tavoli più importanti",
    "",
    "Frase guida:",
    "“Controllo subito e torno da voi con una soluzione.”",
    "",
    "Note:",
    "____________________________________________________________",
    "____________________________________________________________",
    "",
    "6. USCITA E DOPO VISITA",
    "",
    "□ Cliente salutato e ringraziato",
    "□ Eventuali problemi chiusi prima dell’uscita",
    "□ Preferenze o criticità segnate per la prossima volta",
    "□ Messaggio post-visita previsto per feste o clienti importanti",
    "",
    "Frase guida:",
    "“Grazie per essere stati con noi, ci ha fatto piacere avervi qui.”",
    "",
    "Note:",
    "____________________________________________________________",
    "____________________________________________________________",
    "",
    "CONTROLLO FINALE RESPONSABILE",
    "",
    "□ Saluto iniziale presidiato",
    "□ Attese gestite",
    "□ Tavoli delicati seguiti",
    "□ Problemi annotati",
    "□ Staff allineato per il prossimo servizio",
    "",
    "Firma responsabile:",
    "____________________________",
    "",
    "Regola del servizio:",
    "Ogni tavolo deve ricevere almeno tre attenzioni: saluto chiaro, controllo durante il servizio e chiusura gentile.",
  ].join("\n");
}

function getAssistantResponseMeta(data: AssistantApiResponse | any): AssistantResponseMeta {
  const replyMeta =
    data?.reply?.meta && typeof data.reply.meta === "object"
      ? (data.reply.meta as AssistantResponseMeta)
      : null;

  const directMeta =
    data?.meta && typeof data.meta === "object"
      ? (data.meta as AssistantResponseMeta)
      : null;

  return {
    ...(replyMeta || {}),
    ...(directMeta || {}),
  };
}

function getAssistantResponseAction(data: AssistantApiResponse | any) {
  return data?.action || data?.reply?.action || null;
}

function getAssistantResponseNavigateTo(data: AssistantApiResponse | any) {
  const direct = typeof data?.navigateTo === "string" ? data.navigateTo : null;
  const reply =
    typeof data?.reply?.navigateTo === "string" ? data.reply.navigateTo : null;

  return direct || reply || null;
}

function getAssistantResponseAnswer(data: AssistantApiResponse | any) {
  return (
    String(data?.answer || "").trim() ||
    String(data?.reply?.answer || "").trim()
  );
}

function hasAssistantMeta(meta: Record<string, unknown> | null | undefined) {
  return !!meta && Object.keys(meta).length > 0;
}

function buildAssistantWidgetSessionStorageKey(restaurantId?: string | null) {
  const rid = String(restaurantId || "").trim() || "none";
  return `${ASSISTANT_WIDGET_SESSION_KEY}:${rid}`;
}

function readAssistantDockState(): AssistantDockState {
  if (typeof window === "undefined") return "avatar";

  try {
    const saved = window.localStorage.getItem(ASSISTANT_WIDGET_DOCK_STATE_KEY);
    return saved === "hidden" ? "hidden" : "avatar";
  } catch {
    return "avatar";
  }
}

function buildGuidedAssistantNote(opts: {
  intro: string;
  whatYouFind?: string;
  whyNow?: string;
  lookNow?: string;
}) {
  return [
    opts.intro,
    "",
    opts.whatYouFind ? `Cosa trovi: ${opts.whatYouFind}` : "",
    opts.whyNow ? `Perché può servirti adesso: ${opts.whyNow}` : "",
    opts.lookNow ? `Guarda subito: ${opts.lookNow}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

function getAssistantDefaultFloatingPosition() {
  if (typeof window === "undefined") {
    return { x: 10, y: 8 };
  }

  return {
    x: Math.max(
      ASSISTANT_WIDGET_TRIGGER_MARGIN,
      window.innerWidth -
        ASSISTANT_WIDGET_TRIGGER_WIDTH -
        ASSISTANT_WIDGET_TRIGGER_MARGIN,
    ),
    y: Math.max(
      ASSISTANT_WIDGET_TRIGGER_MARGIN,
      window.innerHeight -
        ASSISTANT_WIDGET_TRIGGER_HEIGHT -
        ASSISTANT_WIDGET_TRIGGER_MARGIN,
    ),
  };
}

function clampAssistantFloatingPosition(input: { x: number; y: number }) {
  if (typeof window === "undefined") return input;

  const maxX = Math.max(
    ASSISTANT_WIDGET_TRIGGER_MARGIN,
    window.innerWidth -
      ASSISTANT_WIDGET_TRIGGER_WIDTH -
      ASSISTANT_WIDGET_TRIGGER_MARGIN,
  );
  const maxY = Math.max(
    ASSISTANT_WIDGET_TRIGGER_MARGIN,
    window.innerHeight -
      ASSISTANT_WIDGET_TRIGGER_HEIGHT -
      ASSISTANT_WIDGET_TRIGGER_MARGIN,
  );

  return {
    x: Math.min(maxX, Math.max(ASSISTANT_WIDGET_TRIGGER_MARGIN, input.x)),
    y: Math.min(maxY, Math.max(ASSISTANT_WIDGET_TRIGGER_MARGIN, input.y)),
  };
}

function buildQuickActionAssistantCopy(action: QuickAction) {
  switch (action.to) {
    case "/admin/prenotazioni":
      return buildGuidedAssistantNote({
        intro: "Ti apro la vista prenotazioni del giorno.",
        whatYouFind:
          "servizio in arrivo, ospiti attesi, note e possibili punti da presidiare",
        whyNow:
          "è il modo più rapido per capire come parte la giornata e dove serve attenzione",
        lookNow:
          "prenotazioni di oggi, eventuali note importanti e zone con più movimento",
      });

    case "/admin/calendar":
      return buildGuidedAssistantNote({
        intro: "Ti apro il calendario.",
        whatYouFind:
          "carico dei prossimi giorni, distribuzione delle prenotazioni e passaggio rapido tra date",
        whyNow:
          "ti aiuta a leggere subito il ritmo del locale e i giorni più delicati",
        lookNow:
          "oggi, i prossimi giorni forti e gli eventuali buchi o picchi di servizio",
      });

    case "/admin/reservations/manage":
      return buildGuidedAssistantNote({
        intro: "Ti apro la nuova prenotazione.",
        whatYouFind:
          "inserimento cliente, orario, area e dati utili per creare una prenotazione corretta",
        whyNow:
          "serve quando vuoi inserire subito un nuovo tavolo senza perdere il quadro della sala",
        lookNow:
          "orario richiesto, area disponibile e tenuta complessiva del servizio",
      });

    case "/admin/reservations":
      return buildGuidedAssistantNote({
        intro: "Ti apro l’archivio prenotazioni.",
        whatYouFind:
          "storico, ricerche cliente e prenotazioni passate da recuperare velocemente",
        whyNow:
          "è utile quando devi rileggere uno storico o recuperare informazioni su un ospite",
        lookNow: "nome cliente, ultime prenotazioni e dettagli già registrati",
      });

    case "/admin/checkin":
      return buildGuidedAssistantNote({
        intro: "Ti apro check-in e reception.",
        whatYouFind:
          "arrivi, accoglienza e stato delle prenotazioni già in movimento",
        whyNow:
          "ti aiuta a gestire il fronte sala quando il servizio inizia a muoversi davvero",
        lookNow:
          "arrivi imminenti, ospiti presenti e situazioni che richiedono accoglienza immediata",
      });

    case "/admin/tables/advanced-page":
      return buildGuidedAssistantNote({
        intro: "Ti apro la gestione tavoli.",
        whatYouFind:
          "assetto della sala, tavoli assegnati, spazi liberi e possibili incastri",
        whyNow:
          "è la vista giusta quando vuoi capire come sta girando la sala in tempo reale",
        lookNow:
          "tavoli da assegnare, tavoli critici e aree con margine di manovra",
      });

    case "/admin/service/start":
      return buildGuidedAssistantNote({
        intro: "Ti apro inizio servizio.",
        whatYouFind:
          "controlli iniziali, allineamento squadra e verifiche prima di partire",
        whyNow:
          "ti serve per iniziare con ordine e non lasciare punti scoperti all’avvio",
        lookNow:
          "squadra, strumenti, briefing e moduli collegati ancora da chiudere",
      });

    case "/admin/cockpit-live":
      return buildGuidedAssistantNote({
        intro: "Ti apro il Centro di Controllo live.",
        whatYouFind:
          "lettura veloce del ristorante, segnali operativi e priorità del momento",
        whyNow:
          "è utile quando vuoi una fotografia rapida della situazione senza perdere tempo",
        lookNow:
          "criticità attive, carico del servizio e punti che richiedono intervento subito",
      });

    case "/admin/director":
      return buildGuidedAssistantNote({
        intro: "Ti apro il Direttore.",
        whatYouFind:
          "letture operative, priorità e suggerimenti per decidere dove intervenire prima",
        whyNow:
          "ti aiuta quando vuoi una guida più strategica e meno solo esecutiva",
        lookNow:
          "priorità aperte, segnali spiegati e prossima azione consigliata",
      });

    case "/admin/service/end":
      return buildGuidedAssistantNote({
        intro: "Ti apro fine servizio.",
        whatYouFind:
          "chiusura del turno, controlli finali e punti rimasti aperti da sistemare",
        whyNow:
          "serve per chiudere bene la giornata e lasciare il servizio pulito",
        lookNow: "consegne, note finali e attività ancora non chiuse",
      });

    case "/admin":
      return buildGuidedAssistantNote({
        intro: "Ti porto sul quadro generale del locale.",
        whatYouFind:
          "situazione generale del locale e accesso rapido ai moduli principali",
        whyNow:
          "è il punto di partenza migliore quando vuoi orientarti rapidamente",
        lookNow:
          "quadro generale, area da presidiare e modulo da aprire per primo",
      });

    case "/admin/analytics":
      return buildGuidedAssistantNote({
        intro: "Ti apro Analytics.",
        whatYouFind:
          "numeri, andamento e indicatori utili per leggere come sta lavorando il ristorante",
        whyNow:
          "ti serve quando vuoi leggere performance e capire se il servizio segue il ritmo atteso",
        lookNow:
          "trend principali, scostamenti e indicatori che meritano attenzione",
      });

    case "/admin/ai-analytics":
      return buildGuidedAssistantNote({
        intro: "Ti apro AI Analytics.",
        whatYouFind:
          "letture più avanzate e insight utili per interpretare meglio i dati",
        whyNow:
          "serve quando vuoi una lettura meno grezza e più ragionata dei numeri",
        lookNow:
          "insight evidenziati e letture che aiutano a decidere il prossimo passo",
      });

    case "/admin/docs":
      return buildGuidedAssistantNote({
        intro: "Ti apro il Manuale.",
        whatYouFind:
          "procedure, regole operative e spiegazioni sui moduli del gestionale",
        whyNow:
          "è utile quando devi chiarire un flusso o capire come usare bene una funzione",
        lookNow:
          "procedura che ti serve, passaggi chiave e note operative da seguire",
      });

    case "/admin/staff/hub":
      return buildGuidedAssistantNote({
        intro: "Ti apro Staff Hub.",
        whatYouFind:
          "strumenti dedicati al team e una vista più ordinata della parte personale",
        whyNow:
          "serve quando devi orientarti sulla parte staff senza saltare tra schermate",
        lookNow:
          "organizzazione del team e sezione utile per l’azione che devi fare adesso",
      });

    case "/admin/staff":
      return buildGuidedAssistantNote({
        intro: "Ti apro la sezione Staff.",
        whatYouFind: "anagrafiche, persone e struttura del personale",
        whyNow:
          "è utile quando devi controllare rapidamente chi c’è e come è organizzato il team",
        lookNow: "persone, ruoli e informazioni operative utili",
      });

    case "/admin/staff/schedule":
      return buildGuidedAssistantNote({
        intro: "Ti apro Turni e Presenze.",
        whatYouFind: "coperture, turni e pianificazione del personale",
        whyNow: "ti serve quando vuoi capire se la squadra è coperta bene",
        lookNow: "buchi di copertura, turni forti e carichi del team",
      });

    case "/admin/ops-audio":
      return buildGuidedAssistantNote({
        intro: "Ti apro Audio AI.",
        whatYouFind: "strumenti vocali e funzioni collegate alla parte audio",
        whyNow:
          "è utile se devi testare o usare il canale voce in modo operativo",
        lookNow: "strumento vocale attivo e funzioni disponibili subito",
      });

    case "/admin/events":
      return buildGuidedAssistantNote({
        intro: "Ti apro Eventi e Preventivi.",
        whatYouFind:
          "richieste evento, organizzazione e parte commerciale dedicata",
        whyNow:
          "ti aiuta quando devi seguire una richiesta cliente o una trattativa in corso",
        lookNow:
          "evento aperto, richiesta da confermare e prossima azione commerciale",
      });

    case "/admin/customers":
      return buildGuidedAssistantNote({
        intro: "Ti apro Clienti.",
        whatYouFind: "contatti, storico e informazioni utili sugli ospiti",
        whyNow:
          "serve quando vuoi leggere meglio il rapporto con un cliente o recuperare dati",
        lookNow: "storico cliente, note e ultimi passaggi registrati",
      });

    case "/admin/menu":
      return buildGuidedAssistantNote({
        intro: "Ti apro Menu.",
        whatYouFind: "consultazione e gestione dei menu del locale",
        whyNow:
          "è utile quando devi verificare rapidamente l’offerta o lavorare sulla parte menu",
        lookNow: "menu attivi e contenuto che ti serve in questo momento",
      });

    case "/admin/marketing":
      return buildGuidedAssistantNote({
        intro: "Ti apro Marketing.",
        whatYouFind: "comunicazioni, iniziative e attività rivolte ai clienti",
        whyNow:
          "serve quando vuoi leggere o preparare una leva verso il cliente",
        lookNow: "attività aperte e comunicazione che merita attenzione",
      });

    default:
      return buildGuidedAssistantNote({
        intro: "Ti apro la sezione richiesta.",
        whatYouFind:
          action.hint || "gli strumenti principali collegati a questa area",
        whyNow: "ti aiuta a entrare subito nel punto operativo corretto",
        lookNow: "la parte più utile per l’azione che devi fare adesso",
      });
  }
}

function buildNavigationRuleAssistantCopy(target: string) {
  const matchedAction = QUICK_ACTIONS.find((action) => action.to === target);

  if (matchedAction) {
    return buildQuickActionAssistantCopy(matchedAction);
  }

  const label = sidebarPageLabel(target, deriveModuleKey(target));

  return buildGuidedAssistantNote({
    intro: `Ti apro ${label}.`,
    whatYouFind:
      "la sezione operativa collegata alla richiesta che hai appena fatto",
    whyNow: "così entri subito nel punto giusto senza fare passaggi inutili",
    lookNow: "la parte alta della schermata e il primo blocco operativo utile",
  });
}

function sanitizeUiContext(ctx: AssistantUiContext): AssistantUiContext {
  return {
    pathname: String(ctx.pathname || "").trim().slice(0, 220) || "",
    pageKey: String(ctx.pageKey || "").trim().slice(0, 120) || "unknown",
    moduleKey: String(ctx.moduleKey || "").trim().slice(0, 80) || "unknown",
    source: (
      ["widget", "docs", "sidebar", "cockpit", "unknown"].includes(
        String(ctx.source),
      )
        ? ctx.source
        : "unknown"
    ) as AssistantUiContext["source"],
    inputMode: ctx.inputMode === "voice" ? "voice" : "text",
    doc: ctx.doc
      ? {
          id: ctx.doc.id,
          title: ctx.doc.title ? String(ctx.doc.title).slice(0, 180) : null,
          section: ctx.doc.section
            ? String(ctx.doc.section).slice(0, 220)
            : null,
          tags: Array.isArray(ctx.doc.tags)
            ? ctx.doc.tags
                .map((x) => String(x || "").trim())
                .filter(Boolean)
                .slice(0, 12)
            : null,
          excerpt: ctx.doc.excerpt ? String(ctx.doc.excerpt).slice(0, 1200) : null,
        }
      : undefined,
  };
}

const HELP_MESSAGE: ChatMessage = {
  id: "help",
  role: "assistant",
  kind: "help",
  content: [
    "Posso aiutarti così:",
    "",
    "• chiedimi cosa controllare nella schermata aperta",
    '• scrivi: "fammi un riepilogo di oggi"',
    '• scrivi: "qual è la priorità adesso?"',
    '• scrivi: "aprimi HACCP" oppure "vai ai tavoli"',
  ].join("\n"),
  timestamp: 0,
};

const generateId = () =>
  `msg_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;

function buildNoraFileImportChatMessage(result: NoraFileImportResult): ChatMessage {
  const destination =
    result.destination === "restaurant_menu" || result.destination === "event_menus"
      ? result.destination
      : "unknown";
  const isRestaurantMenu = destination === "restaurant_menu";
  const title = isRestaurantMenu ? "Carta del locale pronta" : "Revisione pronta";
  const subtitle = isRestaurantMenu
    ? "Controlla voci e prezzi tenendoli separati dai menu eventi."
    : "Controlla cosa tenere prima di salvare.";
  const actionLabel =
    result.actionLabel || (isRestaurantMenu ? "Controlla carta" : "Apri revisione");

  const meta = result.reviewHref
    ? {
        assistantChoiceCard: {
          title,
          subtitle,
          options: [
            {
              label: actionLabel,
              description: isRestaurantMenu
                ? "Apri la revisione del Menu del Locale."
                : "Apri la revisione della bozza.",
              target: result.reviewHref,
              actionLabel: "Apri",
              tone: result.status === "error" ? "danger" : "positive",
            },
          ],
        },
        noraFileImport: {
          fileName: result.fileName,
          reviewHref: result.reviewHref,
          sourceFileId: result.sourceFileId || null,
          status: result.status,
          destination,
          classificationLabel: result.classificationLabel || null,
        },
      }
    : {
        noraFileImport: {
          fileName: result.fileName,
          reviewHref: null,
          sourceFileId: result.sourceFileId || null,
          status: result.status,
          destination,
          classificationLabel: result.classificationLabel || null,
        },
      };

  return {
    id: `nora-file-import-${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 8)}`,
    role: "assistant",
    kind: "normal",
    content: result.message,
    timestamp: Date.now(),
    action: { type: "none" },
    navigateTo: null,
    meta,
  };
}

export default function AssistantWidget() {
  const pathname = usePathname();
  const router = useRouter();

  const restaurantStoreSnapshot = useRestaurantStore((s: any) =>
    pickStoreSnapshot(s),
  );

  const restaurantIdFromStore = restaurantStoreSnapshot.id;
  const restaurantNameFromStore = restaurantStoreSnapshot.name;
  const restaurantSlugFromStore = restaurantStoreSnapshot.slug;

  const [restaurantMeta, setRestaurantMeta] = useState<RestaurantMetaRow>({
    name: "",
    slug: "",
  });

  const restaurantId = useMemo(() => {
    return (
      restaurantIdFromStore ||
      getTenantId() ||
      getCookie("active-restaurant-id") ||
      getCookie("restaurant_id") ||
      getCookie("restaurantId") ||
      getCookie("tenantId") ||
      getLocalStorageValue(...RESTAURANT_ID_STORAGE_KEYS) ||
      getSessionStorageValue(...RESTAURANT_ID_STORAGE_KEYS) ||
      getStructuredStorageRestaurantValue("id", [
        "selectedRestaurant",
        "currentRestaurant",
        "restaurant",
        "wepax:restaurant",
        "wepax_restaurant",
        "restaurantContext",
        "activeRestaurant",
        "tenant",
        "tenantContext",
      ]) ||
      null
    );
  }, [restaurantIdFromStore]);

  useEffect(() => {
    let cancelled = false;

    async function loadRestaurantMeta(rid: string) {
      try {
        const { data, error } = await supabase
          .from("restaurants")
          .select("name,slug")
          .eq("id", rid)
          .maybeSingle();

        if (cancelled || error) return;

        const nextName = sanitizeRestaurantNameCandidate(
          String(data?.name || ""),
        );
        const nextSlug = sanitizeRestaurantSlugCandidate(
          String(data?.slug || ""),
        );

        if (!cancelled) {
          setRestaurantMeta({
            name: nextName,
            slug: nextSlug,
          });
        }
      } catch {
        //
      }
    }

    const rid = safeStr(restaurantId, "");
    if (!rid) {
      setRestaurantMeta({ name: "", slug: "" });
      return;
    }

    void loadRestaurantMeta(rid);

    return () => {
      cancelled = true;
    };
  }, [restaurantId]);

  const restaurantDisplayName = useMemo(() => {
    return resolveRestaurantDisplayName({
      storeName: restaurantNameFromStore,
      storeSlug: restaurantSlugFromStore,
      authoritativeName: restaurantMeta.name,
      authoritativeSlug: restaurantMeta.slug,
    });
  }, [
    restaurantNameFromStore,
    restaurantSlugFromStore,
    restaurantMeta.name,
    restaurantMeta.slug,
  ]);

  const welcomeMessage = useMemo(() => buildWelcomeMessage(), []);

  const pendingAskContextRef = useRef<AssistantAskEventDetail | null>(null);
  const sendInputModeRef = useRef<"text" | "voice">("text");

  useEffect(() => {
    const rid = (restaurantId || "").toString().trim();
    if (!rid) return;

    setCookie("active-restaurant-id", rid);
    setCookie("restaurant_id", rid);
    setCookie("restaurantId", rid);
    setCookie("tenantId", rid);

    try {
      for (const key of RESTAURANT_ID_STORAGE_KEYS) {
        localStorage.setItem(key, rid);
        sessionStorage.setItem(key, rid);
      }
    } catch {
      //
    }
  }, [restaurantId]);

  useEffect(() => {
    const authoritativeName = safeStr(restaurantMeta.name, "");
    const fallbackStoreName = safeStr(restaurantNameFromStore, "");
    const name = authoritativeName || fallbackStoreName;
    if (!name) return;

    setCookie("active-restaurant-name", name);
    setCookie("restaurant_name", name);
    setCookie("restaurantName", name);
    setCookie("activeRestaurantName", name);
    setCookie("selectedRestaurantName", name);
    setCookie("restaurantDisplayName", name);

    try {
      for (const key of RESTAURANT_NAME_STORAGE_KEYS) {
        localStorage.setItem(key, name);
        sessionStorage.setItem(key, name);
      }
    } catch {
      //
    }
  }, [restaurantMeta.name, restaurantNameFromStore]);

  useEffect(() => {
    const authoritativeSlug = safeStr(restaurantMeta.slug, "");
    const fallbackStoreSlug = safeStr(restaurantSlugFromStore, "");
    const slug = authoritativeSlug || fallbackStoreSlug;
    if (!slug) return;

    setCookie("active-restaurant-slug", slug);
    setCookie("restaurant_slug", slug);
    setCookie("restaurantSlug", slug);
    setCookie("activeRestaurantSlug", slug);
    setCookie("selectedRestaurantSlug", slug);

    try {
      for (const key of RESTAURANT_SLUG_STORAGE_KEYS) {
        localStorage.setItem(key, slug);
        sessionStorage.setItem(key, slug);
      }
    } catch {
      //
    }
  }, [restaurantMeta.slug, restaurantSlugFromStore]);

  const isAdminRoute = useMemo(() => {
    if (!pathname) return false;
    return (
      pathname.startsWith("/admin") ||
      pathname === ADMIN_DASH_LEGACY ||
      pathname.startsWith(ADMIN_DASH_LEGACY) ||
      pathname === ADMIN_DASH_CANONICAL ||
      pathname.startsWith(ADMIN_DASH_CANONICAL)
    );
  }, [pathname]);

  const currentModuleKey = useMemo(() => deriveModuleKey(pathname), [pathname]);
  const currentSidebarPageLabel = useMemo(
    () => sidebarPageLabel(pathname, currentModuleKey),
    [pathname, currentModuleKey],
  );
  const accent = useMemo(() => moduleAccent(currentModuleKey), [currentModuleKey]);
  const assistantSessionStorageKey = useMemo(
    () => buildAssistantWidgetSessionStorageKey(restaurantId),
    [restaurantId],
  );

  const [open, setOpen] = useState(false);
  const [dockState, setDockState] = useState<AssistantDockState>(() =>
    readAssistantDockState(),
  );
  const [floatingPosition, setFloatingPosition] = useState(() =>
    getAssistantDefaultFloatingPosition(),
  );
  const [widthMode, setWidthMode] = useState<PanelWidthMode>("default");
  const [viewMode, setViewMode] = useState<WidgetViewMode>("dock");
  const [messages, setMessages] = useState<ChatMessage[]>(() => [welcomeMessage]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeQuickCategory, setActiveQuickCategory] =
    useState<QuickCategoryKey>("service");
  const [lastQuickActionTo, setLastQuickActionTo] = useState<string | null>(
    null,
  );
  const [lastQuickCommandCmd, setLastQuickCommandCmd] = useState<string | null>(
    null,
  );
  const [showUtilityBar, setShowUtilityBar] = useState(false);

  const [hasSpeechInput, setHasSpeechInput] = useState(false);
  const [voiceOutputEnabled, setVoiceOutputEnabled] = useState(false);
  const [autoListen, setAutoListen] = useState(false);
  const [voiceSessionStatus, setVoiceSessionStatus] =
    useState<VoiceSessionStatus>("idle");
  const [voiceSessionActive, setVoiceSessionActive] = useState(false);

  const [localVoiceAvailable, setLocalVoiceAvailable] = useState(false);
  const [localVoiceCanTranscribe, setLocalVoiceCanTranscribe] = useState(false);
  const [localVoiceCanSpeak, setLocalVoiceCanSpeak] = useState(false);
  const [availableVoiceNames, setAvailableVoiceNames] = useState<string[]>([]);
  const [selectedVoiceName, setSelectedVoiceName] = useState("");

  const [feedbackByMsgId, setFeedbackByMsgId] = useState<
    Record<string, FeedbackRating>
  >({});

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const recognitionRef = useRef<SpeechRecognition | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const threadStateRef = useRef<AssistantThreadState>({});
  const openRef = useRef(open);
  const widthModeRef = useRef(widthMode);
  const viewModeRef = useRef(viewMode);
  const showUtilityBarRef = useRef(showUtilityBar);
  const messagesRef = useRef<ChatMessage[]>(messages);
  const restoredAssistantStateKeyRef = useRef<string | null>(null);
  const autoListenRef = useRef(false);
  const loadingRef = useRef(false);
  const lastVoiceTranscriptRef = useRef<string>("");
  const lastVoiceTranscriptAtRef = useRef<number>(0);
  const assistantDragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    moved: boolean;
  } | null>(null);
  const assistantLongPressStartRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
  } | null>(null);
  const assistantLongPressTimerRef = useRef<number | null>(null);
  const suppressAssistantOpenClickRef = useRef(false);
  const voiceSessionActiveRef = useRef(false);
  const voiceDraftRef = useRef("");
  const inputValueRef = useRef("");
  const autoSendTimerRef = useRef<number | null>(null);
  const inputOriginRef = useRef<InputOrigin>("text");
  const localVoiceRuntimeRef = useRef<LocalVoiceRuntime | null>(null);
  const localVoiceListeningRef = useRef(false);
  const isAssistantSpeakingRef = useRef(false);
  const resumeAutoListenAfterSpeakRef = useRef(false);
  const speechResumeGuardUntilRef = useRef(0);
  const applyVoiceTranscriptRef = useRef(
    (_transcriptRaw: string, _isFinal: boolean) => {},
  );

  const [isAtBottom, setIsAtBottom] = useState(true);
  const [unseenCount, setUnseenCount] = useState(0);
  const lastLenRef = useRef<number>(messages.length);
  const justSentRef = useRef<boolean>(false);

  const quickActionsByCategory = useMemo(() => {
    return {
      reservations: QUICK_ACTIONS.filter((a) => a.category === "reservations"),
      service: QUICK_ACTIONS.filter((a) => a.category === "service"),
      control: QUICK_ACTIONS.filter((a) => a.category === "control"),
      staff: QUICK_ACTIONS.filter((a) => a.category === "staff"),
      events: QUICK_ACTIONS.filter((a) => a.category === "events"),
    };
  }, []);

  useEffect(() => {
    autoListenRef.current = autoListen;
  }, [autoListen]);

  useEffect(() => {
    openRef.current = open;
  }, [open]);

  useEffect(() => {
    widthModeRef.current = widthMode;
  }, [widthMode]);

  useEffect(() => {
    viewModeRef.current = viewMode;
  }, [viewMode]);

  useEffect(() => {
    showUtilityBarRef.current = showUtilityBar;
  }, [showUtilityBar]);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  useEffect(() => {
    loadingRef.current = loading;
  }, [loading]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    try {
      window.localStorage.setItem(ASSISTANT_WIDGET_DOCK_STATE_KEY, dockState);
    } catch {
      //
    }
  }, [dockState]);

  useEffect(() => {
    voiceSessionActiveRef.current = voiceSessionActive;
  }, [voiceSessionActive]);

  useEffect(() => {
    inputValueRef.current = input;
  }, [input]);

  useEffect(() => {
    if (!pathname) return;

    const matchingAction = QUICK_ACTIONS.find((act) =>
      isPathSelected(pathname, act.to),
    );

    if (matchingAction) {
      setActiveQuickCategory(matchingAction.category);
      setLastQuickActionTo(matchingAction.to);
    }
  }, [pathname]);

  const persistAssistantSession = useCallback((snapshot?: {
    open?: boolean;
    widthMode?: PanelWidthMode;
    viewMode?: WidgetViewMode;
    showUtilityBar?: boolean;
    messages?: ChatMessage[];
    threadState?: AssistantThreadState;
  }) => {
    if (typeof window === "undefined") return;

    try {
      const payload = {
        open:
          typeof snapshot?.open === "boolean" ? snapshot.open : openRef.current,
        widthMode: snapshot?.widthMode || widthModeRef.current,
        viewMode: snapshot?.viewMode || viewModeRef.current,
        showUtilityBar:
          typeof snapshot?.showUtilityBar === "boolean"
            ? snapshot.showUtilityBar
            : showUtilityBarRef.current,
        messages: (snapshot?.messages || messagesRef.current).slice(-40),
        threadState: snapshot?.threadState || threadStateRef.current,
        savedAt: Date.now(),
      };

      window.sessionStorage.setItem(
        assistantSessionStorageKey,
        JSON.stringify(payload),
      );
      window.sessionStorage.setItem(
        ASSISTANT_WIDGET_SESSION_FALLBACK_KEY,
        JSON.stringify(payload),
      );
    } catch {
      //
    }
  }, [assistantSessionStorageKey]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (restoredAssistantStateKeyRef.current === assistantSessionStorageKey) {
      return;
    }

    restoredAssistantStateKeyRef.current = assistantSessionStorageKey;

    try {
      const raw =
        window.sessionStorage.getItem(assistantSessionStorageKey) ||
        window.sessionStorage.getItem(ASSISTANT_WIDGET_SESSION_FALLBACK_KEY);
      if (!raw) return;

      const parsed = JSON.parse(raw) as {
        open?: boolean;
        widthMode?: PanelWidthMode;
        viewMode?: WidgetViewMode;
        showUtilityBar?: boolean;
        messages?: ChatMessage[];
        threadState?: AssistantThreadState;
      };

      if (typeof parsed.open === "boolean") setOpen(parsed.open);
      if (parsed.widthMode === "default" || parsed.widthMode === "wide") {
        setWidthMode(parsed.widthMode);
      }
      if (parsed.viewMode === "dock" || parsed.viewMode === "focus") {
        setViewMode(parsed.viewMode);
      }
      if (typeof parsed.showUtilityBar === "boolean") {
        setShowUtilityBar(parsed.showUtilityBar);
      }
      if (Array.isArray(parsed.messages) && parsed.messages.length > 0) {
        const safeMessages = parsed.messages
          .filter((msg) => msg && typeof msg === "object")
          .map((msg): ChatMessage => {
            const safeRole: ChatMessage["role"] =
              msg.role === "user" ? "user" : "assistant";
            const safeKind: ChatMessage["kind"] =
              msg.kind === "welcome" ||
              msg.kind === "help" ||
              msg.kind === "normal"
                ? msg.kind
                : "normal";

            return {
              id:
                typeof msg.id === "string" && msg.id.trim()
                  ? msg.id
                  : generateId(),
              role: safeRole,
              kind: safeKind,
              content: String(msg.content || ""),
              timestamp:
                typeof msg.timestamp === "number" && Number.isFinite(msg.timestamp)
                  ? msg.timestamp
                  : Date.now(),
              action: sanitizeMessageActionForChat(msg.action),
              navigateTo:
                typeof msg.navigateTo === "string" ? msg.navigateTo : null,
              meta:
                msg.meta && typeof msg.meta === "object"
                  ? {
                      ...(msg.meta as Record<string, unknown>),
                      usedLLM: !!msg.meta.usedLLM,
                      usedRAG: !!msg.meta.usedRAG,
                      parsedIntent:
                        typeof msg.meta.parsedIntent === "string"
                          ? msg.meta.parsedIntent
                          : undefined,
                      confidence:
                        typeof msg.meta.confidence === "number" &&
                        Number.isFinite(msg.meta.confidence)
                          ? msg.meta.confidence
                          : undefined,
                      latencyMs:
                        typeof msg.meta.latencyMs === "number" &&
                        Number.isFinite(msg.meta.latencyMs)
                          ? msg.meta.latencyMs
                          : undefined,
                    }
                  : undefined,
            };
          })
          .slice(-40);

        if (safeMessages.length > 0) {
          setMessages(safeMessages);
        }
      }

      if (parsed.threadState && typeof parsed.threadState === "object") {
        threadStateRef.current = parsed.threadState as AssistantThreadState;
      }
    } catch {
      //
    }
  }, [assistantSessionStorageKey]);

  useEffect(() => {
    persistAssistantSession();
  }, [
    persistAssistantSession,
    open,
    widthMode,
    viewMode,
    showUtilityBar,
    messages,
  ]);

  useEffect(() => {
    setMessages((prev) => {
      if (!prev.length) return [welcomeMessage];
      if (prev[0]?.id !== "welcome") return prev;
      return [
        { ...welcomeMessage, timestamp: prev[0].timestamp || Date.now() },
        ...prev.slice(1),
      ];
    });
  }, [welcomeMessage]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    ensureLocalVoiceRuntime();

    const syncLocalVoice = () => {
      const runtime = getLocalVoiceRuntime();
      localVoiceRuntimeRef.current = runtime;
      const info = getLocalVoiceAvailability(runtime);
      setLocalVoiceAvailable(info.available);
      setLocalVoiceCanTranscribe(info.canTranscribe);
      setLocalVoiceCanSpeak(info.canSpeak);

      const voices = window.speechSynthesis?.getVoices?.() || [];
      const italianVoices = voices.filter((voice) => {
        const lang = String(voice.lang || "").toLowerCase();
        const name = String(voice.name || "").toLowerCase();
        return lang.startsWith("it") || name.includes("ital");
      });
      const allVoiceNames = Array.from(
        new Set(
          (italianVoices.length ? italianVoices : voices)
            .map((voice) => String(voice.name || "").trim())
            .filter(Boolean),
        ),
      ).slice(0, 40);
      const preferredVoiceNames = allVoiceNames.filter((voiceName) =>
        isPreferredNoraBrowserVoice(voiceName),
      );
      const voiceNames = preferredVoiceNames.length ? preferredVoiceNames : [];

      setAvailableVoiceNames(voiceNames);
    };

    syncLocalVoice();

    try {
      const storedVoiceName =
        window.localStorage.getItem(ASSISTANT_WIDGET_VOICE_NAME_KEY) || "";
      setSelectedVoiceName(storedVoiceName);
    } catch {
      //
    }

    const onLocalVoiceChanged = () => {
      syncLocalVoice();
    };

    window.speechSynthesis?.addEventListener?.(
      "voiceschanged",
      onLocalVoiceChanged as EventListener,
    );

    window.addEventListener(
      "wepax:local-voice-ready",
      onLocalVoiceChanged as EventListener,
    );
    window.addEventListener(
      "wepax:local-voice-changed",
      onLocalVoiceChanged as EventListener,
    );
    window.addEventListener(
      "wepax:local-voice-unavailable",
      onLocalVoiceChanged as EventListener,
    );

    return () => {
      window.removeEventListener(
        "wepax:local-voice-ready",
        onLocalVoiceChanged as EventListener,
      );
      window.removeEventListener(
        "wepax:local-voice-changed",
        onLocalVoiceChanged as EventListener,
      );
      window.removeEventListener(
        "wepax:local-voice-unavailable",
        onLocalVoiceChanged as EventListener,
      );
      window.speechSynthesis?.removeEventListener?.(
        "voiceschanged",
        onLocalVoiceChanged as EventListener,
      );
    };
  }, []);

  useEffect(() => {
    if (!availableVoiceNames.length) {
      if (selectedVoiceName) {
        setSelectedVoiceName("");
      }
      return;
    }

    const currentStillAllowed = availableVoiceNames.some(
      (voiceName) => voiceName === selectedVoiceName,
    );
    if (currentStillAllowed) return;

    const preferredVoiceName = availableVoiceNames[0] || "";
    setSelectedVoiceName(preferredVoiceName);
    try {
      if (preferredVoiceName) {
        window.localStorage.setItem(
          ASSISTANT_WIDGET_VOICE_NAME_KEY,
          preferredVoiceName,
        );
      }
    } catch {
      //
    }
  }, [availableVoiceNames, selectedVoiceName]);

  const voiceRuntime = useMemo<VoiceRuntimeConfig>(() => {
    return buildVoiceRuntimeConfig({
      hasSpeechInput,
      voiceOutputEnabled,
      localAvailable: localVoiceAvailable,
      premiumAvailable: PREMIUM_VOICE_AVAILABLE,
      localCanTranscribe: localVoiceCanTranscribe,
      localCanSpeak: localVoiceCanSpeak,
    });
  }, [
    hasSpeechInput,
    voiceOutputEnabled,
    localVoiceAvailable,
    localVoiceCanTranscribe,
    localVoiceCanSpeak,
  ]);

  const clearVoiceAutoSendTimer = useCallback(() => {
    if (autoSendTimerRef.current !== null) {
      window.clearTimeout(autoSendTimerRef.current);
      autoSendTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;

    const threshold = 110;

    const onScroll = () => {
      const dist = el.scrollHeight - el.scrollTop - el.clientHeight;
      const atBottomNow = dist < threshold;
      setIsAtBottom(atBottomNow);
      if (atBottomNow) setUnseenCount(0);
    };

    onScroll();
    el.addEventListener("scroll", onScroll, { passive: true } as any);
    return () => el.removeEventListener("scroll", onScroll as any);
  }, [open]);

  const scrollToBottom = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;

    const behavior: ScrollBehavior = prefersReducedMotion() ? "auto" : "smooth";
    requestAnimationFrame(() => {
      el.scrollTo({ top: el.scrollHeight, behavior });
    });

    setUnseenCount(0);
    setIsAtBottom(true);
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) {
      lastLenRef.current = messages.length;
      return;
    }

    const prevLen = lastLenRef.current;
    const nextLen = messages.length;

    if (nextLen <= prevLen) {
      lastLenRef.current = nextLen;
      return;
    }

    const lastMsg = messages[nextLen - 1];
    const isAssistantish = lastMsg?.role === "assistant";

    const forceFollow = justSentRef.current;
    if (forceFollow) justSentRef.current = false;

    if (isAtBottom || forceFollow) {
      scrollToBottom();
    } else if (isAssistantish) {
      setUnseenCount((c) => Math.min(99, c + 1));
    }

    lastLenRef.current = nextLen;
  }, [messages, isAtBottom, scrollToBottom]);

  useEffect(() => {
    if (!open) return;
    if (!isAtBottom) return;
    scrollToBottom();
  }, [open, widthMode, viewMode, isAtBottom, scrollToBottom]);

  const navigate = useCallback(
    (to: string, replace?: boolean) => {
      const targetRaw = (to || "").trim();
      if (!targetRaw) return;

      const target = canonicalizeAdminDashboardPath(targetRaw);
      persistAssistantSession({
        open: openRef.current,
        widthMode: widthModeRef.current,
        viewMode: viewModeRef.current,
        showUtilityBar: showUtilityBarRef.current,
        messages: messagesRef.current,
        threadState: threadStateRef.current,
      });

      if (typeof window !== "undefined") {
        window.dispatchEvent(
          new CustomEvent("wepax:navigate", {
            detail: { to: target, replace: !!replace },
          }),
        );
        window.dispatchEvent(
          new CustomEvent("reservio:navigate", {
            detail: { to: target, replace: !!replace },
          }),
        );
        return;
      }

      if (replace) router.replace(target);
      else router.push(target);
    },
    [persistAssistantSession, router],
  );

  const notifyAssistantAction = useCallback(
    (level: "success" | "error" | "info" | "warning", message: string) => {
      if (typeof window === "undefined") return;
      window.dispatchEvent(
        new CustomEvent("reservio:notify", {
          detail: { level, message },
        }),
      );
    },
    [],
  );

  const handleLaborInterviewExport = useCallback(
    async (msg: ChatMessage, format: LaborInterviewExportFormat) => {
      const meta =
        msg.meta && typeof msg.meta === "object"
          ? (msg.meta as Record<string, unknown>)
          : {};
      const rid =
        safeStr(meta.restaurantId) ||
        safeStr(meta.restaurant_id) ||
        safeStr(restaurantId);
      const level = safeStr(meta.noraLaborInterviewBandsLevel).toLowerCase();
      const sourceState = safeStr(meta.noraLaborInterviewBandsSourceState);
      const rowsCount = Number(meta.noraLaborInterviewBandsRowsCount || 0);
      const weeklyHoursRaw = Number(meta.noraLaborInterviewBandsWeeklyHours || 0);
      const weeklyHours =
        Number.isFinite(weeklyHoursRaw) && weeklyHoursRaw > 0
          ? String(Math.round(weeklyHoursRaw))
          : "";

      if (!rid || !level || sourceState !== "ready" || rowsCount <= 0) {
        notifyAssistantAction(
          "warning",
          "Scheda non pronta: manca una fascia assunzione verificata per questo messaggio.",
        );
        return;
      }

      try {
        const sessionRes = await supabase.auth.getSession();
        const token = sessionRes.data.session?.access_token || "";
        if (!token) {
          notifyAssistantAction(
            "warning",
            "Accedi di nuovo per scaricare la scheda assunzione.",
          );
          return;
        }

        const params = new URLSearchParams({
          restaurantId: rid,
          level,
          format,
        });
        if (weeklyHours) params.set("hours", weeklyHours);

        const res = await fetch(
          `/api/assistant_v7/labor_interview_export?${params.toString()}`,
          {
            method: "GET",
            headers: {
              Authorization: `Bearer ${token}`,
              "x-tenant-id": rid,
              "x-restaurant-id": rid,
            },
          },
        );

        if (!res.ok) {
          const err = await res.json().catch(() => null);
          throw new Error(
            safeStr(err?.error) || `Download non riuscito (${res.status})`,
          );
        }

        const blob = await res.blob();
        const disposition = res.headers.get("content-disposition") || "";
        const filenameMatch = disposition.match(/filename="([^"]+)"/i);
        const fallbackName = `scheda_assunzione_${level}${
          weeklyHours ? `_${weeklyHours}h` : "_fasce"
        }.${format}`;
        const filename = filenameMatch?.[1] || fallbackName;
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);

        notifyAssistantAction(
          "success",
          format === "csv" ? "Scheda Excel pronta." : "Scheda Word pronta.",
        );
      } catch (err: any) {
        notifyAssistantAction(
          "error",
          safeStr(err?.message) || "Non sono riuscita a scaricare la scheda.",
        );
      }
    },
    [notifyAssistantAction, restaurantId],
  );

  const stopVoiceListening = useCallback(async () => {
    speechResumeGuardUntilRef.current = Date.now() + SPEECH_RESUME_GUARD_MS;

    try {
      if (localVoiceListeningRef.current) {
        const runtime = localVoiceRuntimeRef.current || getLocalVoiceRuntime();
        await runtime?.stopListening?.();
        localVoiceListeningRef.current = false;
      }
    } catch {
      //
    }

    try {
      recognitionRef.current?.abort?.();
    } catch {
      //
    }

    try {
      recognitionRef.current?.stop?.();
    } catch {
      //
    }
  }, []);

  const startListeningCycle = useCallback(async () => {
    if (!voiceRuntime.listenSupported) return;
    if (isAssistantSpeakingRef.current) return;
    if (Date.now() < speechResumeGuardUntilRef.current) return;

    setError(null);
    setVoiceSessionActive(false);
    setVoiceSessionStatus("ready");
    setAutoListen(true);

    if (voiceRuntime.engine === "local") {
      const runtime = localVoiceRuntimeRef.current || getLocalVoiceRuntime();
      if (!runtime?.startListening) {
        setAutoListen(false);
        setVoiceSessionActive(false);
        setVoiceSessionStatus("error");
        setError("Voce non pronta. Controlla il runtime locale.");
        return;
      }

      try {
        await runtime.startListening({
          lang: "it-IT",
          wakeWord: WAKE_WORD,
          onStatus: (status) => {
            if (loadingRef.current || isAssistantSpeakingRef.current) return;
            if (Date.now() < speechResumeGuardUntilRef.current) return;

            if (status === "ready") {
              setVoiceSessionStatus(
                voiceSessionActiveRef.current ? "listening" : "ready",
              );
              return;
            }

            if (status === "listening") {
              setVoiceSessionStatus("listening");
              return;
            }

            if (status === "processing") {
              setVoiceSessionStatus("processing");
              return;
            }

            setVoiceSessionStatus(autoListenRef.current ? "ready" : "idle");
          },
          onResult: (payload) => {
            if (loadingRef.current || isAssistantSpeakingRef.current) return;
            if (Date.now() < speechResumeGuardUntilRef.current) return;

            const transcript = String(payload?.transcript || "").trim();
            if (!transcript) return;

            applyVoiceTranscriptRef.current(
              transcript,
              Boolean(payload?.isFinal),
            );
          },
          onError: (err) => {
            if (isAssistantSpeakingRef.current) return;
            if (Date.now() < speechResumeGuardUntilRef.current) return;

            const msg = String(err?.message || "").trim();
            const code = String(err?.code || "").trim();

            clearVoiceAutoSendTimer();
            setAutoListen(false);
            setVoiceSessionActive(false);
            setVoiceSessionStatus("error");
            setError(
              msg ||
                (code
                  ? `Voce non disponibile (${code}).`
                  : "Voce non disponibile."),
            );
          },
        });

        localVoiceListeningRef.current = true;
        return;
      } catch (err) {
        console.error("Local voice start error", err);
        clearVoiceAutoSendTimer();
        setAutoListen(false);
        setVoiceSessionActive(false);
        setVoiceSessionStatus("error");
        setError("Voce non avviabile. Controlla il runtime locale.");
        return;
      }
    }

    if (!recognitionRef.current) {
      clearVoiceAutoSendTimer();
      setAutoListen(false);
      setVoiceSessionActive(false);
      setVoiceSessionStatus("error");
      setError("Microfono non disponibile in questo browser.");
      return;
    }

    const recognition = recognitionRef.current;

    recognition.onresult = (e: SpeechRecognitionEvent) => {
      if (loadingRef.current || isAssistantSpeakingRef.current) return;
      if (Date.now() < speechResumeGuardUntilRef.current) return;

      let finalText = "";
      let interimText = "";

      for (let i = 0; i < (e?.results?.length || 0); i += 1) {
        const part = String(e?.results?.[i]?.[0]?.transcript || "").trim();
        if (!part) continue;

        if (e?.results?.[i]?.isFinal) finalText += `${part} `;
        else interimText += `${part} `;
      }

      const liveText = `${finalText}${interimText}`.trim();
      if (!liveText) return;

      applyVoiceTranscriptRef.current(liveText, finalText.trim().length > 0);
    };

    try {
      recognition.start();
    } catch (err) {
      console.error("Speech recognition error", err);
      clearVoiceAutoSendTimer();
      setAutoListen(false);
      setVoiceSessionActive(false);
      setVoiceSessionStatus("error");
      setError("Microfono non avviabile. Controlla i permessi del browser.");
    }
  }, [
    voiceRuntime.listenSupported,
    voiceRuntime.engine,
    clearVoiceAutoSendTimer,
  ]);

  const speakIfEnabled = useCallback(
    async (text: string) => {
      if (typeof window === "undefined") return;

      const preparedText = prepareAssistantTextForSpeech(text);
      if (!preparedText) return;

      if (!voiceRuntime.canSpeakReplies) return;

      speechResumeGuardUntilRef.current = Date.now() + SPEECH_RESUME_GUARD_MS;

      const shouldResume = autoListenRef.current;
      if (shouldResume) {
        resumeAutoListenAfterSpeakRef.current = true;
        await stopVoiceListening();
      } else {
        resumeAutoListenAfterSpeakRef.current = false;
      }

      isAssistantSpeakingRef.current = true;
      setVoiceSessionActive(false);
      setVoiceSessionStatus("processing");

      try {
        const runtime = localVoiceRuntimeRef.current || getLocalVoiceRuntime();
        await runtime?.speak?.(preparedText, {
          lang: "it-IT",
          profileId: voiceRuntime.profileId,
          voiceName: selectedVoiceName || undefined,
        });
      } catch (err) {
        console.warn("Local voice speak failed", err);
      } finally {
        isAssistantSpeakingRef.current = false;
        speechResumeGuardUntilRef.current = Date.now() + SPEECH_RESUME_GUARD_MS;

        if (resumeAutoListenAfterSpeakRef.current) {
          resumeAutoListenAfterSpeakRef.current = false;
          window.setTimeout(() => {
            void startListeningCycle();
          }, SPEECH_RESUME_GUARD_MS);
        } else {
          setVoiceSessionStatus(autoListenRef.current ? "ready" : "idle");
        }
      }
    },
    [
      voiceRuntime.canSpeakReplies,
      voiceRuntime.profileId,
      selectedVoiceName,
      startListeningCycle,
      stopVoiceListening,
    ],
  );

  const handleSelectVoice = useCallback((voiceName: string) => {
    const nextVoiceName = String(voiceName || "").trim();
    setSelectedVoiceName(nextVoiceName);
    try {
      if (nextVoiceName) {
        window.localStorage.setItem(
          ASSISTANT_WIDGET_VOICE_NAME_KEY,
          nextVoiceName,
        );
      } else {
        window.localStorage.removeItem(ASSISTANT_WIDGET_VOICE_NAME_KEY);
      }
    } catch {
      //
    }
  }, []);

  const handleTestVoice = useCallback(async () => {
    if (typeof window === "undefined") return;
    setVoiceOutputEnabled(true);
    const runtime = localVoiceRuntimeRef.current || getLocalVoiceRuntime();
    await runtime?.speak?.(
      "Ci sono. Da adesso parlo con questa voce: calma, chiara e pronta per il servizio.",
      {
        lang: "it-IT",
        profileId: voiceRuntime.profileId,
        voiceName: selectedVoiceName || undefined,
      },
    );
  }, [selectedVoiceName, voiceRuntime.profileId]);

  const stopVoice = useCallback(async () => {
    isAssistantSpeakingRef.current = false;
    speechResumeGuardUntilRef.current = Date.now() + 700;
    try {
      const runtime = localVoiceRuntimeRef.current || getLocalVoiceRuntime();
      await runtime?.stopSpeaking?.();
    } catch {
      //
    }
  }, []);

  const focusInput = useCallback(() => {
    window.setTimeout(() => {
      try {
        inputRef.current?.focus?.();
      } catch {
        //
      }
    }, 0);
  }, []);

  const logInteraction = useCallback(
    async (userMsg: string, aiResponse: string) => {
      if (!restaurantId) return;
      try {
        const log: InteractionLog = {
          userMessage: userMsg,
          aiResponse,
          timestamp: Date.now(),
          userFeedback: null,
          restaurantId,
          context: {
            pathname: pathname || "",
            messageCount: messages.length,
            mode: "proactive",
          },
        };

        await fetch("/api/interactions/log", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(log),
        });
      } catch (err) {
        console.error("Failed to log interaction", err);
      }
    },
    [restaurantId, pathname, messages.length],
  );

  const sendFeedback = useCallback(
    async (opts: {
      contextKey: string;
      rating: FeedbackRating;
      message?: string;
      meta?: Record<string, any>;
    }) => {
      if (!restaurantId) return;

      try {
        await fetch("/api/ai/feedback", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-tenant-id": String(restaurantId),
            "x-restaurant-id": String(restaurantId),
          },
          body: JSON.stringify({
            channel: "assistant",
            context_key: opts.contextKey,
            rating: opts.rating,
            message: opts.message || "",
            meta: opts.meta || {},
          }),
        });
      } catch (err) {
        console.warn("feedback failed", err);
      }
    },
    [restaurantId],
  );

  const handleFeedback = useCallback(
    async (msg: ChatMessage, rating: FeedbackRating) => {
      setFeedbackByMsgId((prev) => {
        const cur = prev[msg.id] ?? 0;
        const next: FeedbackRating = cur === rating ? 0 : rating;
        return { ...prev, [msg.id]: next };
      });

      const current = feedbackByMsgId[msg.id] ?? 0;
      const finalRating: FeedbackRating = current === rating ? 0 : rating;

      const meta = {
        pathname: pathname || "",
        ts: Date.now(),
        restaurantId,
        msgId: msg.id,
        kind: msg.kind || "normal",
        answer_preview: String(msg.content || "").slice(0, 800),
      };

      await sendFeedback({
        contextKey: msg.id,
        rating: finalRating,
        message: "",
        meta,
      });
    },
    [feedbackByMsgId, pathname, restaurantId, sendFeedback],
  );

    const sendMessage = useCallback(
    async (rawText: string) => {
      const trimmed = rawText.trim();
      if (!trimmed || loading) return;

      const hospitalityChecklistFollowUp =
  detectHospitalityChecklistFollowUp(trimmed);

if (
  hospitalityChecklistFollowUp.wantsPrintableChecklist &&
  lastAssistantMessageMentionsHospitalityChecklist(messagesRef.current)
) {
        clearVoiceAutoSendTimer();

        try {
          abortControllerRef.current?.abort?.();
        } catch {
          //
        }

        justSentRef.current = true;

        const userMsg: ChatMessage = {
          id: generateId(),
          role: "user",
          kind: "normal",
          content: trimmed,
          timestamp: Date.now(),
        };

        const aiContent = buildPrintableHospitalityChecklistContent();

        const aiMsg: ChatMessage = {
          id: generateId(),
          role: "assistant",
          kind: "normal",
          content: aiContent,
          timestamp: Date.now(),
          action: { type: "none" },
          meta: {
            localPrintableChecklist: true,
            printableChecklistType: "accoglienza_clienti",
          },
        };

        const nextMessages = [...messagesRef.current, userMsg, aiMsg];
        messagesRef.current = nextMessages;
        setMessages(nextMessages);

        const uiContext = sanitizeUiContext({
          pathname: pathname || "",
          pageKey: derivePageKey(pathname),
          moduleKey: deriveModuleKey(pathname),
          source: "widget",
          inputMode: sendInputModeRef.current === "voice" ? "voice" : "text",
        });

        threadStateRef.current = {
          ...threadStateRef.current,
          recentTurn: buildAssistantRecentTurn({
            userMessage: trimmed,
            assistantMessage: aiContent,
            uiContext,
            meta: aiMsg.meta,
            previousTurn: threadStateRef.current.recentTurn,
          }),
        };

        persistAssistantSession({
          open: openRef.current,
          widthMode: widthModeRef.current,
          viewMode: viewModeRef.current,
          showUtilityBar: showUtilityBarRef.current,
          messages: nextMessages,
          threadState: threadStateRef.current,
        });

        setInput("");
        inputValueRef.current = "";
        voiceDraftRef.current = "";
        inputOriginRef.current = "text";
        sendInputModeRef.current = "text";
        setVoiceSessionActive(false);
        setVoiceSessionStatus(autoListenRef.current ? "ready" : "idle");

        await speakIfEnabled(aiContent);
        await logInteraction(trimmed, aiContent);
        focusInput();
        return;
      }

      clearVoiceAutoSendTimer();

      try {
        abortControllerRef.current?.abort?.();
      } catch {
        //
      }

      justSentRef.current = true;

      const lower = trimmed.toLowerCase();
      const bypassLocalNavigation =
        shouldBypassLocalNavigationForReservationOps(trimmed);

      if (!bypassLocalNavigation) {
        for (const rule of ASSISTANT_NAVIGATION_RULES) {
          if (rule.keys.some((k) => lower.includes(k))) {
            navigate(rule.to);

            const aiMsg: ChatMessage = {
              id: generateId(),
              role: "assistant",
              kind: "normal",
              content: buildNavigationRuleAssistantCopy(rule.to),
              timestamp: Date.now(),
              navigateTo: rule.to,
            };

            setMessages((prev) => [
              ...prev,
              {
                id: generateId(),
                role: "user",
                kind: "normal",
                content: trimmed,
                timestamp: Date.now(),
              },
              aiMsg,
            ]);

            await speakIfEnabled(aiMsg.content);
            setInput("");
            inputValueRef.current = "";
            voiceDraftRef.current = "";
            inputOriginRef.current = "text";
            sendInputModeRef.current = "text";
            setVoiceSessionActive(false);
            setVoiceSessionStatus(autoListenRef.current ? "ready" : "idle");
            return;
          }
        }
      }

      if (!restaurantId) {
        const warn = "Per usare Nora devi prima selezionare un ristorante.";
        setMessages((prev) => [
          ...prev,
          {
            id: generateId(),
            role: "user",
            kind: "normal",
            content: trimmed,
            timestamp: Date.now(),
          },
          {
            id: generateId(),
            role: "assistant",
            kind: "normal",
            content: warn,
            timestamp: Date.now(),
          },
        ]);
        await speakIfEnabled(warn);
        setInput("");
        inputValueRef.current = "";
        voiceDraftRef.current = "";
        inputOriginRef.current = "text";
        sendInputModeRef.current = "text";
        setVoiceSessionActive(false);
        setVoiceSessionStatus(autoListenRef.current ? "ready" : "idle");
        return;
      }

      const userMsg: ChatMessage = {
        id: generateId(),
        role: "user",
        kind: "normal",
        content: trimmed,
        timestamp: Date.now(),
      };
      setMessages((prev) => [...prev, userMsg]);

      setInput("");
      inputValueRef.current = "";
      voiceDraftRef.current = "";
      setLoading(true);
      setError(null);
      setVoiceSessionActive(false);
      setVoiceSessionStatus(
        sendInputModeRef.current === "voice"
          ? "processing"
          : voiceSessionStatus,
      );

      const aiMsgId = generateId();
      const aiPlaceholder: ChatMessage = {
        id: aiMsgId,
        role: "assistant",
        kind: "normal",
        content: "",
        timestamp: Date.now(),
      };
      setMessages((prev) => [...prev, aiPlaceholder]);

      const abortController = new AbortController();
      abortControllerRef.current = abortController;

      const askCtx = pendingAskContextRef.current;
      const uiContext = sanitizeUiContext({
        pathname: pathname || "",
        pageKey: derivePageKey(pathname),
        moduleKey: deriveModuleKey(pathname),
        source: askCtx?.source || "widget",
        inputMode: sendInputModeRef.current === "voice" ? "voice" : "text",
        doc: askCtx?.doc
          ? {
              id: askCtx.doc.id,
              title: askCtx.doc.title ?? null,
              section: askCtx.doc.section ?? null,
              tags: askCtx.doc.tags ?? null,
              excerpt: askCtx.doc.excerpt ?? null,
            }
          : undefined,
      });

      const replaceAssistantPlaceholder = (
        content: string,
        patch?: Partial<ChatMessage>,
      ) => {
        setMessages((prev) => {
          const idx = prev.findIndex((m) => m.id === aiMsgId);
          if (idx === -1) return prev;
          const updated = [...prev];
          updated[idx] = {
            ...updated[idx],
            content,
            ...patch,
          };
          messagesRef.current = updated;
          persistAssistantSession({
            open: openRef.current,
            widthMode: widthModeRef.current,
            viewMode: viewModeRef.current,
            showUtilityBar: showUtilityBarRef.current,
            messages: updated,
            threadState: threadStateRef.current,
          });
          return updated;
        });
      };

      const tryAskDocsFallback = async (): Promise<string | null> => {
        try {
          const rid = String(restaurantId);
          const res = await fetch("/api/ai/ask-docs", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "x-tenant-id": rid,
              "x-restaurant-id": rid,
            },
            body: JSON.stringify({
              q: trimmed,
              context: uiContext,
            }),
            signal: abortController.signal,
          });

          if (!res.ok) return null;
          const data = (await res.json()) as AskDocsApiResponse;
          const answer = String(data?.answer || "").trim();
          if (!data?.ok || !answer) return null;
          return answer;
        } catch {
          return null;
        }
      };

      try {
        const rid = String(restaurantId);

        const res = await fetch("/api/assistant_v7", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-restaurant-id": rid,
            "x-tenant-id": rid,
          },
          body: JSON.stringify({
            message: trimmed,
            restaurantId: rid,
            tenantId: rid,
            context: uiContext,
            options: {
              autoCreateReservations: true,
              autoSendWhatsApp: false,
              includeOperationalContext: true,
              restaurantId: rid,
              tenantId: rid,
              clientThreadState: threadStateRef.current,
            },
          }),
          signal: abortController.signal,
        });

        if (!res.ok) {
          const txt = await res.text().catch(() => "");
          throw new Error(`HTTP ${res.status}${txt ? ` — ${txt}` : ""}`);
        }

        const data: AssistantApiResponse = await res.json();
        if (!data?.ok) {
          const errMsg = data?.error || "Risposta non valida dal server.";
          setError(errMsg);
          throw new Error(errMsg);
        }

        const assistantResponseMeta = getAssistantResponseMeta(data);
        const assistantResponseAction = getAssistantResponseAction(data);
        const assistantResponseNavigateTo = getAssistantResponseNavigateTo(data);

        let aiContent =
          getAssistantResponseAnswer(data) ||
          "Non ho una risposta pronta. Riprova tra pochi secondi.";

        if (isBadAssistantAnswer(aiContent, uiContext.moduleKey, trimmed)) {
          const docsAnswer = await tryAskDocsFallback();
          if (docsAnswer) {
            aiContent = docsAnswer;
          }
        }

        threadStateRef.current = {
          flowSuggested:
            assistantResponseMeta.flowSuggested &&
            typeof assistantResponseMeta.flowSuggested === "object"
              ? assistantResponseMeta.flowSuggested
              : undefined,
          recentTurn: buildAssistantRecentTurn({
            userMessage: trimmed,
            assistantMessage: aiContent,
            uiContext,
            meta: hasAssistantMeta(assistantResponseMeta)
              ? assistantResponseMeta
              : null,
            previousTurn: threadStateRef.current.recentTurn,
          }),
          operationalSnapshot: buildAssistantOperationalSnapshot({
            meta: hasAssistantMeta(assistantResponseMeta)
              ? assistantResponseMeta
              : null,
            previousSnapshot: threadStateRef.current.operationalSnapshot,
          }),
        };

        replaceAssistantPlaceholder(aiContent, {
          action: sanitizeMessageActionForChat(assistantResponseAction),
          navigateTo: assistantResponseNavigateTo,
          meta: hasAssistantMeta(assistantResponseMeta)
            ? assistantResponseMeta
            : undefined,
        });

        await speakIfEnabled(aiContent);
        await logInteraction(trimmed, aiContent);

        if (
          assistantResponseAction &&
          !isBadAssistantAnswer(aiContent, uiContext.moduleKey, trimmed)
        ) {
          const action = assistantResponseAction as any;

          if (action.type === "navigate" && action.target) {
            navigate(action.target);
          }

          if (action.type === "open_new_reservation") {
            navigate("/admin/reservations/manage");
          }

          if (action.type === "open_tables") {
            navigate("/admin/tables/advanced-page");
          }

          if (action.type === "open_calendar") {
            navigate("/admin/calendar");
          }

          if (
            action.type === "open_whatsapp" &&
            typeof window !== "undefined"
          ) {
            const directUrl =
              typeof action.url === "string" && action.url.trim()
                ? action.url.trim()
                : "";

            const metaAny = assistantResponseMeta as
              | { whatsappManualUrl?: string | null }
              | undefined;

            const metaUrl =
              typeof metaAny?.whatsappManualUrl === "string" &&
              metaAny.whatsappManualUrl.trim()
                ? metaAny.whatsappManualUrl.trim()
                : "";

            const whatsappUrl = directUrl || metaUrl;

            if (whatsappUrl) {
              window.open(whatsappUrl, "_blank", "noopener,noreferrer");
            } else {
              window.dispatchEvent(
                new CustomEvent("reservio:notify", {
                  detail: {
                    level: "warning",
                    message:
                      "Prenotazione salvata, ma non sono riuscita ad aprire WhatsApp automaticamente.",
                  },
                }),
              );
            }
          }

          if (
            action.type === "inject_notification" &&
            typeof window !== "undefined"
          ) {
            window.dispatchEvent(
              new CustomEvent("reservio:notify", {
                detail: {
                  level: action.level,
                  message: action.message,
                },
              }),
            );
          }
        }
      } catch (err: any) {
        if (err?.name === "AbortError") return;

        const docsAnswer = await tryAskDocsFallback();
        const errorMsg =
          docsAnswer || buildContextAwareFallback(trimmed, uiContext);

        threadStateRef.current = {
          ...threadStateRef.current,
          recentTurn: buildAssistantRecentTurn({
            userMessage: trimmed,
            assistantMessage: errorMsg,
            uiContext,
            previousTurn: threadStateRef.current.recentTurn,
          }),
        };

        setError(
          docsAnswer
            ? null
            : "Sto usando una guida rapida basata sulla schermata aperta.",
        );

        replaceAssistantPlaceholder(errorMsg);
        await speakIfEnabled(errorMsg);
        await logInteraction(trimmed, errorMsg);
      } finally {
        pendingAskContextRef.current = null;
        sendInputModeRef.current = "text";
        inputOriginRef.current = "text";
        setLoading(false);
        abortControllerRef.current = null;
        setVoiceSessionActive(false);
        setVoiceSessionStatus(autoListenRef.current ? "ready" : "idle");
        focusInput();
      }
    },
    [
      loading,
      restaurantId,
      navigate,
      speakIfEnabled,
      logInteraction,
      persistAssistantSession,
      pathname,
      focusInput,
      clearVoiceAutoSendTimer,
      voiceSessionStatus,
    ],
  );

    const commitVoiceAutoSend = useCallback(async () => {
    const draft = String(
      voiceDraftRef.current || inputValueRef.current || "",
    ).trim();
    if (!draft || loadingRef.current) return;
    if (inputOriginRef.current !== "voice") return;
    if (isAssistantSpeakingRef.current) return;
    if (Date.now() < speechResumeGuardUntilRef.current) return;

    setVoiceSessionStatus("autosending");
    sendInputModeRef.current = "voice";
    setVoiceSessionActive(false);
    await sendMessage(draft);
  }, [sendMessage]);

  const queueVoiceAutoSend = useCallback(() => {
    clearVoiceAutoSendTimer();

    if (!autoListenRef.current) return;
    if (!voiceSessionActiveRef.current) return;
    if (loadingRef.current) return;
    if (inputOriginRef.current !== "voice") return;
    if (isAssistantSpeakingRef.current) return;
    if (Date.now() < speechResumeGuardUntilRef.current) return;

    const draft = String(
      voiceDraftRef.current || inputValueRef.current || "",
    ).trim();
    if (!draft) return;

    autoSendTimerRef.current = window.setTimeout(() => {
      void commitVoiceAutoSend();
    }, VOICE_AUTO_SEND_DELAY_MS);
  }, [clearVoiceAutoSendTimer, commitVoiceAutoSend]);

  const applyVoiceTranscript = useCallback(
    (transcriptRaw: string, isFinal: boolean) => {
      if (isAssistantSpeakingRef.current) return;
      if (Date.now() < speechResumeGuardUntilRef.current) return;

      const transcript = String(transcriptRaw || "").trim();
      if (!transcript) return;

      const heardWakeWord = transcriptHasWakeWord(transcript);
      const cleaned = stripWakeWordFromTranscript(transcript);

      if (!voiceSessionActiveRef.current) {
        if (!heardWakeWord) {
          setVoiceSessionStatus(autoListenRef.current ? "ready" : "idle");
          return;
        }

        setError(null);
        setOpen(true);
        setVoiceSessionActive(true);
        setVoiceSessionStatus("listening");

        if (!cleaned) {
          voiceDraftRef.current = "";
          inputOriginRef.current = "voice";
          setInput("");
          inputValueRef.current = "";
          focusInput();
          return;
        }
      }

      if (!cleaned) return;

      if (isFinal) {
        const normalized = normalizeSpeechText(cleaned);
        const now = Date.now();
        const isNearDuplicate =
          lastVoiceTranscriptRef.current === normalized &&
          now - lastVoiceTranscriptAtRef.current < 1800;

        if (isNearDuplicate) {
          queueVoiceAutoSend();
          return;
        }

        lastVoiceTranscriptRef.current = normalized;
        lastVoiceTranscriptAtRef.current = now;
      }

      setError(null);
      setOpen(true);
      sendInputModeRef.current = "voice";
      inputOriginRef.current = "voice";
      voiceDraftRef.current = cleaned;
      setInput(cleaned);
      inputValueRef.current = cleaned;
      setVoiceSessionActive(true);
      setVoiceSessionStatus("listening");
      focusInput();
      queueVoiceAutoSend();
    },
    [focusInput, queueVoiceAutoSend],
  );

  useEffect(() => {
    applyVoiceTranscriptRef.current = applyVoiceTranscript;
  }, [applyVoiceTranscript]);

  useEffect(() => {
    if (!isAdminRoute) return;
    if (typeof window === "undefined") return;
    if (localVoiceAvailable && localVoiceCanTranscribe) return;

    const SR =
      (window as any).SpeechRecognition ||
      (window as any).webkitSpeechRecognition;
    if (!SR) return;

    setHasSpeechInput(true);

    const recognition = new SR();
    recognition.lang = "it-IT";
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;
    recognition.continuous = true;

    recognition.onstart = () => {
      setVoiceSessionStatus(autoListenRef.current ? "ready" : "idle");
    };

    recognition.onend = () => {
      if (
        autoListenRef.current &&
        !loadingRef.current &&
        !isAssistantSpeakingRef.current &&
        Date.now() >= speechResumeGuardUntilRef.current
      ) {
        try {
          recognition.start();
          setVoiceSessionStatus(
            voiceSessionActiveRef.current ? "listening" : "ready",
          );
        } catch {
          setVoiceSessionStatus("error");
        }
        return;
      }

      setVoiceSessionStatus((prev: VoiceSessionStatus) =>
        prev === "error" ? prev : autoListenRef.current ? "ready" : "idle",
      );
    };

    recognition.onerror = (e: any) => {
      if (isAssistantSpeakingRef.current) return;
      if (Date.now() < speechResumeGuardUntilRef.current) return;
      const code = String(e?.error || "").trim();
      clearVoiceAutoSendTimer();
      setAutoListen(false);
      setVoiceSessionActive(false);
      setVoiceSessionStatus("error");
      setError(
        code
          ? `Microfono non disponibile (${code}). Controlla i permessi del browser.`
          : "Microfono non disponibile. Controlla i permessi del browser.",
      );
      try {
        recognition.stop?.();
      } catch {
        //
      }
    };

    recognitionRef.current = recognition;

    return () => {
      clearVoiceAutoSendTimer();
      try {
        recognition.onstart = null;
        recognition.onend = null;
        recognition.onresult = null;
        recognition.onerror = null;
        recognition.abort?.();
      } catch {
        //
      }
      try {
        recognition.stop?.();
      } catch {
        //
      }
    };
  }, [
    isAdminRoute,
    clearVoiceAutoSendTimer,
    localVoiceAvailable,
    localVoiceCanTranscribe,
  ]);

  const toggleListen = useCallback(async () => {
    if (!voiceRuntime.listenSupported) return;

    if (autoListen) {
      clearVoiceAutoSendTimer();
      resumeAutoListenAfterSpeakRef.current = false;
      setAutoListen(false);
      setVoiceSessionActive(false);
      setVoiceSessionStatus("idle");
      inputOriginRef.current = "text";
      await stopVoiceListening();
      return;
    }

    await startListeningCycle();
  }, [
    autoListen,
    clearVoiceAutoSendTimer,
    startListeningCycle,
    stopVoiceListening,
    voiceRuntime.listenSupported,
  ]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    return bindAssistantAskEvents({
      onAskAction: (detail) => {
        pendingAskContextRef.current = detail;

        if (detail.open !== false) setOpen(true);

        const prefill = buildPrefillFromAsk(detail);
        inputOriginRef.current = "text";
        setInput(prefill);
        inputValueRef.current = prefill;

        if (detail.focus !== false) {
          window.setTimeout(() => {
            try {
              inputRef.current?.focus?.();
            } catch {
              //
            }
          }, 60);
        }

        if (detail.autoSend) {
          window.setTimeout(() => {
            sendInputModeRef.current = "text";
            void sendMessage(prefill);
          }, 90);
        }
      },
      onOpenAction: (prefill) => {
        setOpen(true);
        inputOriginRef.current = "text";
        setInput(prefill);
        inputValueRef.current = prefill;

        window.setTimeout(() => {
          try {
            inputRef.current?.focus?.();
          } catch {
            //
          }
        }, 60);
      },
    });
  }, [sendMessage]);

  useEffect(() => {
    return () => {
      clearVoiceAutoSendTimer();
    };
  }, [clearVoiceAutoSendTimer]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    try {
      const saved = window.localStorage.getItem(
        ASSISTANT_WIDGET_FLOATING_POSITION_KEY,
      );
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<{ x: number; y: number }>;
        if (
          typeof parsed?.x === "number" &&
          Number.isFinite(parsed.x) &&
          typeof parsed?.y === "number" &&
          Number.isFinite(parsed.y)
        ) {
          setFloatingPosition(
            clampAssistantFloatingPosition({ x: parsed.x, y: parsed.y }),
          );
          return;
        }
      }
    } catch {
      //
    }

    setFloatingPosition(getAssistantDefaultFloatingPosition());
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const handleResize = () => {
      setFloatingPosition((prev) => clampAssistantFloatingPosition(prev));
    };

    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  useEffect(() => {
    return () => {
      if (assistantLongPressTimerRef.current != null) {
        window.clearTimeout(assistantLongPressTimerRef.current);
      }
    };
  }, []);

  const toggleVoiceOutput = () => {
    setVoiceOutputEnabled((prev: boolean) => {
      const next = !prev;
      if (!next) {
        resumeAutoListenAfterSpeakRef.current = false;
        void stopVoice();
      }
      return next;
    });
  };

  const handleSend = async () => {
    if (!input.trim()) return;
    clearVoiceAutoSendTimer();
    voiceDraftRef.current = input.trim();
    setVoiceSessionActive(false);
    sendInputModeRef.current =
      inputOriginRef.current === "voice" ? "voice" : "text";
    inputOriginRef.current = "text";
    await sendMessage(input);
  };

  const handleAssistantQuickReply = useCallback(
    async (text: string) => {
      const trimmed = String(text || "").trim();
      if (!trimmed || loadingRef.current) return;

      clearVoiceAutoSendTimer();
      voiceDraftRef.current = trimmed;
      inputOriginRef.current = "text";
      sendInputModeRef.current = "text";
      setVoiceSessionActive(false);
      setInput("");
      inputValueRef.current = "";
      voiceDraftRef.current = "";

      await sendMessage(trimmed);
    },
    [clearVoiceAutoSendTimer, sendMessage],
  );

  const handleComposerInputChange = useCallback(
    (nextValue: string) => {
      clearVoiceAutoSendTimer();
      inputOriginRef.current = "text";
      setInput(nextValue);
      inputValueRef.current = nextValue;
      voiceDraftRef.current = nextValue;
      if (autoListen && !loadingRef.current) {
        setVoiceSessionActive(false);
        setVoiceSessionStatus("ready");
      }
    },
    [autoListen, clearVoiceAutoSendTimer],
  );

  const handleKeyDown: KeyboardEventHandler<HTMLTextAreaElement> = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void handleSend();
    }
  };

    const handleFileImportResult = useCallback(
    (result: NoraFileImportResult) => {
      const message = buildNoraFileImportChatMessage(result);

      setMessages((current) => [...current, message]);

      window.setTimeout(() => {
        scrollRef.current?.scrollTo({
          top: scrollRef.current.scrollHeight,
          behavior: "smooth",
        });
      }, 120);
    },
    [scrollRef],
  );

  const hardResetVoiceState = useCallback(() => {
    void stopVoice();
    clearVoiceAutoSendTimer();
    resumeAutoListenAfterSpeakRef.current = false;
    isAssistantSpeakingRef.current = false;
    pendingAskContextRef.current = null;
    sendInputModeRef.current = "text";
    inputOriginRef.current = "text";
    lastVoiceTranscriptRef.current = "";
    lastVoiceTranscriptAtRef.current = 0;
    voiceDraftRef.current = "";
    inputValueRef.current = "";
    speechResumeGuardUntilRef.current = Date.now() + 500;
    setAutoListen(false);
    setVoiceSessionActive(false);
    setVoiceSessionStatus("idle");
    localVoiceListeningRef.current = false;
    try {
      recognitionRef.current?.abort?.();
    } catch {
      //
    }
    try {
      recognitionRef.current?.stop?.();
    } catch {
      //
    }
    try {
      void localVoiceRuntimeRef.current?.stopListening?.();
    } catch {
      //
    }
  }, [stopVoice, clearVoiceAutoSendTimer]);

  const handleClear = () => {
    hardResetVoiceState();
    setInput("");
    setMessages([{ ...welcomeMessage, timestamp: Date.now() }]);
    setError(null);
    setFeedbackByMsgId({});
    setUnseenCount(0);
    setLastQuickCommandCmd(null);
  };

  const showHelp = () => {
    const hasHelp = messages.some((m) => m.kind === "help");
    if (!hasHelp) {
      setMessages((prev) => [
        ...prev,
        { ...HELP_MESSAGE, timestamp: Date.now() },
      ]);
    }
  };

  const handleQuickAction = (action: QuickAction) => {
    setActiveQuickCategory(action.category);
    setLastQuickActionTo(action.to);
    navigate(action.to);

    const msg: ChatMessage = {
      id: generateId(),
      role: "assistant",
      kind: "normal",
      content: buildQuickActionAssistantCopy(action),
      timestamp: Date.now(),
      navigateTo: action.to,
    };

    setMessages((prev) => [...prev, msg]);
    void speakIfEnabled(msg.content);
  };

  const handleQuickCommandClick = (qc: QuickCommand) => {
    setLastQuickCommandCmd(qc.cmd);

    const pre: ChatMessage = {
      id: generateId(),
      role: "assistant",
      kind: "normal",
      content: qc.preMessage,
      timestamp: Date.now(),
    };
    setMessages((prev) => [...prev, pre]);
    void speakIfEnabled(pre.content);
    void sendMessage(qc.cmd);
  };

  const minimizeWidget = useCallback(() => {
    hardResetVoiceState();
    setDockState("avatar");
    setOpen(false);
    setViewMode("dock");
    setShowUtilityBar(false);
  }, [hardResetVoiceState]);

  const hideWidget = useCallback(() => {
    hardResetVoiceState();
    setDockState("hidden");
    setOpen(false);
    setViewMode("dock");
    setShowUtilityBar(false);
  }, [hardResetVoiceState]);

  const headerButtons: HeaderButton[] = [
    {
      icon: CircleHelp,
      title: "Esempi rapidi",
      onClick: showHelp,
      active: false,
      tone: "utility",
    },
    {
      icon: voiceOutputEnabled ? Volume2 : VolumeX,
      title: voiceOutputEnabled
        ? "Risposte vocali attive"
        : "Attiva risposte vocali",
      onClick: toggleVoiceOutput,
      active: voiceOutputEnabled,
      tone: "voice",
    },
    {
      icon: autoListen ? Mic : MicOff,
      title: autoListen ? "Nora in ascolto" : "Attiva ascolto vocale",
      onClick: () => {
        void toggleListen();
      },
      active: autoListen,
      tone: "listen",
    },
    {
      icon:
        viewMode === "focus"
          ? Minimize2
          : widthMode === "wide"
            ? PanelRightClose
            : PanelRightOpen,
      title:
        viewMode === "focus"
          ? "Esci da solo assistente"
          : widthMode === "wide"
            ? "Riduci pannello"
            : "Allarga pannello",
      onClick: () => {
        if (viewMode === "focus") {
          setViewMode("dock");
          return;
        }
        setWidthMode((prev) => (prev === "wide" ? "default" : "wide"));
      },
      active: widthMode === "wide" || viewMode === "focus",
      tone: "layout",
    },
    {
      icon: viewMode === "focus" ? PanelRightOpen : Maximize2,
      title:
        viewMode === "focus"
          ? "Torna al pannello laterale"
          : "Apri in solo assistente",
      onClick: () =>
        setViewMode((prev) => (prev === "focus" ? "dock" : "focus")),
      active: viewMode === "focus",
      tone: "layout",
    },
    {
      icon: Minimize2,
      title: "Riduci Nora",
      onClick: minimizeWidget,
      active: false,
      tone: "layout",
    },
    {
      icon: Eraser,
      title: "Pulisci",
      onClick: handleClear,
      active: false,
      tone: "neutral",
    },
    {
      icon: X,
      title: "Nascondi Nora",
      onClick: hideWidget,
      active: false,
      tone: "danger",
    },
  ];

  const panelWidthClass = widthMode === "wide" ? "w-[920px]" : "w-[748px]";

  const voiceUi = useMemo(() => {
    return buildAssistantVoiceUi({
      assistantName: ASSISTANT_NAME,
      wakeWordLabel: prettifyRestaurantLabel(WAKE_WORD),
      listenSupported: voiceRuntime.listenSupported,
      engine: voiceRuntime.engine,
      voiceSessionStatus,
      voiceSessionActive,
      autoListen,
      isAssistantSpeaking: isAssistantSpeakingRef.current,
    });
  }, [
    voiceRuntime.listenSupported,
    voiceRuntime.engine,
    voiceSessionStatus,
    voiceSessionActive,
    autoListen,
  ]);

  if (!isAdminRoute) return null;

  const rootWrapClass =
    viewMode === "focus"
      ? "fixed inset-0 z-[9999] flex items-center justify-center bg-[rgba(3,7,18,0.78)] p-5 backdrop-blur-[10px]"
      : "fixed right-5 bottom-5 z-[9999] flex justify-end";

  const panelShellClass =
    viewMode === "focus"
      ? "relative w-[min(1140px,96vw)] h-[min(92vh,960px)]"
      : `relative ${panelWidthClass} max-w-[96vw] h-[86vh]`;

  const restaurantFooterLabel = "";

  const assistantHeaderTitle = restaurantDisplayName
    ? `${ASSISTANT_NAME} per ${restaurantDisplayName}`
    : ASSISTANT_NAME;

  const assistantHeaderSubtitle = "";

  const utilityToggleLabel = showUtilityBar
    ? "Chiudi scorciatoie"
    : "Apri scorciatoie";

  const closedAssistantStyle = {
    left: `${floatingPosition.x}px`,
    top: `${floatingPosition.y}px`,
  } as const;

  const handleAssistantTriggerPointerDown: PointerEventHandler<HTMLDivElement> =
    (event) => {
      if (open) return;

      suppressAssistantOpenClickRef.current = false;
      if (assistantLongPressTimerRef.current != null) {
        window.clearTimeout(assistantLongPressTimerRef.current);
      }

      const origin = clampAssistantFloatingPosition(floatingPosition);
      const pointerId = event.pointerId;
      const startX = event.clientX;
      const startY = event.clientY;
      assistantLongPressStartRef.current = {
        pointerId,
        startX,
        startY,
      };

      const pointerTarget = event.currentTarget;

      assistantLongPressTimerRef.current = window.setTimeout(() => {
        assistantLongPressTimerRef.current = null;
        assistantLongPressStartRef.current = null;
        assistantDragRef.current = {
          pointerId,
          startX,
          startY,
          originX: origin.x,
          originY: origin.y,
          moved: false,
        };
        suppressAssistantOpenClickRef.current = true;

        try {
          pointerTarget?.setPointerCapture?.(pointerId);
        } catch {
          //
        }
      }, ASSISTANT_WIDGET_LONG_PRESS_MS);
    };

  const handleAssistantTriggerPointerMove: PointerEventHandler<HTMLDivElement> =
    (event) => {
      if (
        assistantLongPressTimerRef.current != null &&
        !assistantDragRef.current
      ) {
        const pending = assistantLongPressStartRef.current;
        const deltaX = pending ? Math.abs(event.clientX - pending.startX) : 0;
        const deltaY = pending ? Math.abs(event.clientY - pending.startY) : 0;
        if (deltaX > 10 || deltaY > 10) {
          window.clearTimeout(assistantLongPressTimerRef.current);
          assistantLongPressTimerRef.current = null;
          assistantLongPressStartRef.current = null;
        }
      }

      const drag = assistantDragRef.current;
      if (!drag || drag.pointerId !== event.pointerId) return;

      const deltaX = event.clientX - drag.startX;
      const deltaY = event.clientY - drag.startY;
      const nextPosition = clampAssistantFloatingPosition({
        x: drag.originX + deltaX,
        y: drag.originY + deltaY,
      });

      if (Math.abs(deltaX) > 6 || Math.abs(deltaY) > 6) {
        drag.moved = true;
      }

      setFloatingPosition(nextPosition);
    };

  const handleAssistantTriggerPointerEnd: PointerEventHandler<HTMLDivElement> = (
    event,
  ) => {
    if (assistantLongPressTimerRef.current != null) {
      window.clearTimeout(assistantLongPressTimerRef.current);
      assistantLongPressTimerRef.current = null;
    }
    assistantLongPressStartRef.current = null;

    const drag = assistantDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    assistantDragRef.current = null;

    try {
      window.localStorage.setItem(
        ASSISTANT_WIDGET_FLOATING_POSITION_KEY,
        JSON.stringify(clampAssistantFloatingPosition(floatingPosition)),
      );
    } catch {
      //
    }

    try {
      event.currentTarget.releasePointerCapture?.(event.pointerId);
    } catch {
      //
    }
  };

  const hideAssistantToTab = () => {
    setDockState("hidden");
  };

  const restoreAssistantAvatar = () => {
    setDockState("avatar");
  };

  const handleAssistantTriggerOpen = () => {
    if (suppressAssistantOpenClickRef.current) {
      suppressAssistantOpenClickRef.current = false;
      return;
    }

    setDockState("avatar");
    setOpen(true);
  };

  return (
    <>
      {!open && dockState === "avatar" && (
        <div
          data-wepax-assistant-trigger="true"
          className="fixed z-[9999] touch-none select-none"
          style={closedAssistantStyle}
          onPointerDown={handleAssistantTriggerPointerDown}
          onPointerMove={handleAssistantTriggerPointerMove}
          onPointerUp={handleAssistantTriggerPointerEnd}
          onPointerCancel={handleAssistantTriggerPointerEnd}
        >
          <div className="group relative h-[108px] w-[88px]">
            <button
              type="button"
              onPointerDown={(event) => event.stopPropagation()}
              onClick={(event) => {
                event.stopPropagation();
                hideAssistantToTab();
              }}
              aria-label="Riduci Nora a linguetta"
              title="Riduci Nora a linguetta"
              className="absolute right-0 top-1 z-20 inline-flex h-7 w-7 items-center justify-center rounded-full border border-amber-100/20 bg-slate-950/70 text-amber-100/70 opacity-0 shadow-[0_10px_24px_rgba(0,0,0,0.32)] backdrop-blur-md transition-all duration-200 hover:border-amber-100/40 hover:text-amber-100 group-hover:opacity-100"
            >
              <PanelRightClose className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={handleAssistantTriggerOpen}
              aria-label={`Apri ${ASSISTANT_NAME}`}
              title={
                restaurantId
                  ? `Apri ${ASSISTANT_NAME}`
                  : "Seleziona un ristorante per iniziare"
              }
              className="relative block h-full w-full border-0 bg-transparent p-0 shadow-none"
            >
              <div className="relative h-[108px] w-[88px]">
                <div className="absolute inset-x-3 bottom-1 h-7 rounded-full bg-black/28 blur-xl transition-opacity group-hover:opacity-80" />
                <Image
                  src="/avatars/nora.png"
                  alt={ASSISTANT_NAME}
                  fill
                  priority
                  sizes="88px"
                  draggable={false}
                  className={`select-none object-contain transition-all duration-200 ${
                    restaurantId
                      ? "opacity-95 drop-shadow-[0_14px_28px_rgba(0,0,0,0.30)] group-hover:scale-[1.035] group-hover:opacity-100"
                      : "opacity-55 grayscale-[0.08] drop-shadow-[0_10px_20px_rgba(0,0,0,0.22)]"
                  }`}
                />
                {unseenCount > 0 ? (
                  <span className="absolute right-1 top-1 flex h-5 min-w-5 items-center justify-center rounded-full border border-white/30 bg-amber-400 px-1 text-[10px] font-bold text-slate-950 shadow-lg">
                    {unseenCount > 9 ? "9+" : unseenCount}
                  </span>
                ) : null}
              </div>
            </button>
          </div>
        </div>
      )}

      {!open && dockState === "hidden" && (
        <div className="fixed right-0 top-1/2 z-[9999] -translate-y-1/2">
          <div className="group relative flex items-center justify-end">
            <button
              type="button"
              onClick={restoreAssistantAvatar}
              aria-label="Mostra Nora come avatar"
              title="Mostra Nora come avatar"
              className="absolute right-10 inline-flex h-8 w-8 items-center justify-center rounded-full border border-amber-100/18 bg-slate-950/72 text-amber-100/55 opacity-0 shadow-[0_12px_28px_rgba(0,0,0,0.30)] backdrop-blur-md transition-all duration-200 hover:border-amber-100/36 hover:text-amber-100 group-hover:opacity-100"
            >
              <PanelRightOpen className="h-4 w-4" />
            </button>

            <button
              type="button"
              data-wepax-assistant-trigger="true"
              onClick={handleAssistantTriggerOpen}
              aria-label={`Apri ${ASSISTANT_NAME}`}
              title={`Apri ${ASSISTANT_NAME}`}
              className="relative flex h-14 w-8 items-center justify-center rounded-l-2xl border border-amber-200/18 bg-slate-950/45 text-[11px] font-bold text-amber-100/50 opacity-35 shadow-[0_18px_45px_rgba(0,0,0,0.28)] backdrop-blur-md transition-all duration-200 hover:w-10 hover:bg-slate-950/80 hover:text-amber-100 hover:opacity-100"
            >
              N
              {unseenCount > 0 ? (
                <span className="absolute -left-1 top-2 h-2.5 w-2.5 rounded-full bg-amber-300 shadow-[0_0_18px_rgba(252,211,77,0.75)]" />
              ) : null}
            </button>
          </div>
        </div>
      )}

      <AnimatePresence>
        {open && (
          <motion.div
            data-wepax-assistant="true"
            className={rootWrapClass}
            initial={{
              opacity: 0,
              scale: 0.985,
              x: viewMode === "focus" ? 0 : 18,
              y: viewMode === "focus" ? 0 : 16,
            }}
            animate={{ opacity: 1, scale: 1, x: 0, y: 0 }}
            exit={{
              opacity: 0,
              scale: 0.985,
              x: viewMode === "focus" ? 0 : 18,
              y: viewMode === "focus" ? 0 : 16,
            }}
            transition={{ type: "spring", stiffness: 250, damping: 24 }}
          >
            <div className={panelShellClass}>
              <div className="nora-ui-sans relative flex h-full flex-col overflow-hidden rounded-[34px] border border-[#f1dcc0]/28 bg-[linear-gradient(180deg,rgba(9,14,22,0.985)_0%,rgba(10,16,24,0.992)_34%,rgba(12,19,28,0.996)_68%,rgba(8,13,21,1)_100%)] text-slate-50 shadow-[0_36px_110px_rgba(4,8,15,0.58)] backdrop-blur-xl">
                <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(255,248,239,0.032),transparent_18%,transparent_82%,rgba(255,255,255,0.012))]" />
                <div className="pointer-events-none absolute inset-0 opacity-[0.06] [background-image:radial-gradient(circle_at_1px_1px,rgba(255,255,255,0.72)_1px,transparent_0)] [background-size:20px_20px]" />
                <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-[#f3dfc4]/40" />
                <div className="pointer-events-none absolute inset-y-0 left-0 w-px bg-white/[0.05]" />
                <div className="pointer-events-none absolute inset-y-0 right-0 w-px bg-white/[0.05]" />
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-[#efe1ca]/14" />
                <div className="pointer-events-none absolute left-[-10%] top-[-18%] h-52 w-52 rounded-full bg-[#dfc59a]/[0.09] blur-3xl" />
                <div className="pointer-events-none absolute right-[8%] top-[10%] h-36 w-36 rounded-full bg-emerald-200/[0.05] blur-3xl" />
                <div className="pointer-events-none absolute bottom-[-12%] right-[4%] h-56 w-56 rounded-full bg-[#b2c9b7]/[0.06] blur-3xl" />
                <div className="pointer-events-none absolute inset-x-0 top-[96px] h-px bg-[#f1dcc0]/10" />

                <AssistantWidgetHeader
                  title={assistantHeaderTitle}
                  subtitle={assistantHeaderSubtitle}
                  currentPageLabel={currentSidebarPageLabel}
                  voiceHint={voiceUi.hint || undefined}
                  viewMode={viewMode}
                  showUtilityBar={showUtilityBar}
                  utilityToggleLabel={utilityToggleLabel}
                  activeQuickCategory={activeQuickCategory}
                  pathname={pathname || ""}
                  lastQuickActionTo={lastQuickActionTo}
                  accentRingClass={accent.ring}
                  quickActionsByCategory={quickActionsByCategory}
                  headerButtons={headerButtons}
                  voiceOutputEnabled={voiceOutputEnabled}
                  availableVoiceNames={availableVoiceNames}
                  selectedVoiceName={selectedVoiceName}
                  onToggleUtilityBarAction={() =>
                    setShowUtilityBar((prev) => !prev)
                  }
                  onSelectQuickCategoryAction={setActiveQuickCategory}
                  onQuickActionAction={handleQuickAction}
                  onSelectVoiceAction={handleSelectVoice}
                  onTestVoiceAction={handleTestVoice}
                />

                {error && (
                  <div className="relative border-b border-amber-300/14 bg-[linear-gradient(180deg,rgba(245,158,11,0.10),rgba(245,158,11,0.045))] px-4 py-2.5 text-[12px] text-amber-100/88 backdrop-blur-sm">
                    {error}
                  </div>
                )}

                <AssistantWidgetChatBody
                  scrollRef={scrollRef}
                  messages={messages}
                  loading={loading}
                  unseenCount={unseenCount}
                  isAtBottom={isAtBottom}
                  feedbackByMsgId={feedbackByMsgId}
                  restaurantDisplayName={restaurantDisplayName}
                  cleanAssistantTextForDisplayAction={
                    cleanAssistantTextForDisplay
                  }
                  formatConversationDividerAction={formatConversationDivider}
                  shouldShowConversationDividerAction={
                    shouldShowConversationDivider
                  }
                  deriveSuggestedTargetAction={deriveSuggestedTarget}
                  labelForSuggestedNavAction={labelForSuggestedNav}
                  onNavigateAction={navigate}
                  onSendQuickReplyAction={(text) => {
                    void handleAssistantQuickReply(text);
                  }}
                  onLaborInterviewExportAction={(msg, format) => {
                    void handleLaborInterviewExport(msg, format);
                  }}
                  onFeedbackAction={(msg, rating) => {
                    void handleFeedback(msg, rating);
                  }}
                  onScrollToBottomAction={scrollToBottom}
                />

                <AssistantWidgetComposer
                  showUtilityBar={showUtilityBar}
                  quickCommands={QUICK_COMMANDS}
                  onFileImportResultAction={handleFileImportResult}
                  lastQuickCommandCmd={lastQuickCommandCmd}
                  onQuickCommandAction={handleQuickCommandClick}
                  onToggleListenAction={() => {
                    void toggleListen();
                  }}
                  voiceRuntime={voiceRuntime}
                  autoListen={autoListen}
                  voiceSessionActive={voiceSessionActive}
                  voiceSessionStatusLabel={voiceRuntime.statusLabel}
                  restaurantFooterLabel={restaurantFooterLabel}
                  wakeWord={WAKE_WORD}
                  loading={loading}
                  input={input}
                  inputRef={inputRef}
                  onInputChangeAction={handleComposerInputChange}
                  onKeyDownAction={handleKeyDown}
                  onSendAction={handleSend}
                />
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <style jsx global>{`
        .custom-scroll::-webkit-scrollbar {
          width: 8px;
          height: 8px;
        }

        .custom-scroll::-webkit-scrollbar-thumb {
          background: linear-gradient(
            to bottom,
            rgba(148, 163, 184, 0.24),
            rgba(100, 116, 139, 0.3)
          );
          border-radius: 999px;
          border: 2px solid transparent;
          background-clip: padding-box;
        }

        .custom-scroll::-webkit-scrollbar-track {
          background: transparent;
        }
      `}</style>
    </>
  );
}
