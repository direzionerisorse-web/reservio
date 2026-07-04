"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";

import NoraAvatar from "@/components/assistant-widget/NoraAvatar";
import {
  RESTAURANT_ID_STORAGE_KEYS,
  getCookie,
  getLocalStorageValue,
  getSessionStorageValue,
  getStructuredStorageRestaurantValue,
  pickStoreSnapshot,
  safeStr,
} from "@/components/assistant-widget/restaurant";
import { getTenantId } from "@/lib/ops/tenant";
import { useRestaurantStore } from "@/lib/store";
import { MobileQuickNav } from "../_components/MobileQuickNav";
import { readNoraMobilePromptHandoff } from "../_components/NoraMobilePromptLink";
import { useActiveRestaurantDisplayName } from "../_components/useActiveRestaurantDisplayName";
import { useNoraMobileVoiceRuntime } from "./useNoraMobileVoiceRuntime";

const VOICE_OUTPUT_STORAGE_KEY = "wepax:nora-mobile-voice-output";
const NORA_MOBILE_SESSION_ID_KEY = "wepax:nora-mobile:session-id:v1";
const NORA_MOBILE_THREAD_STATE_KEY = "wepax:nora-mobile:thread-state:v1";

const quickReplies = [
  "Fammi un briefing per il servizio",
  "Cosa devo controllare ora?",
  "Prepara messaggio cliente",
];

type InputOrigin = "text" | "voice";

type CommandAction = {
  id: string;
  label: string;
  description: string;
  kind: "link" | "prompt" | "reservationDraft" | "eventDraft";
  href?: string;
  prompt?: string;
  tone: "primary" | "green" | "amber" | "violet" | "slate";
};

const commandActions: CommandAction[] = [
  {
    id: "day-command",
    label: "Giornata",
    description: "Leggi prenotazioni e feste nella stessa vista.",
    kind: "link",
    href: "/admin/mobile/day",
    tone: "primary",
  },
  {
    id: "new-reservation",
    label: "Nuova prenotazione",
    description: "Compila una bozza guidata, senza salvare.",
    kind: "reservationDraft",
    tone: "green",
  },
  {
    id: "new-event",
    label: "Nuovo evento",
    description: "Compila una richiesta guidata, senza salvare.",
    kind: "eventDraft",
    tone: "violet",
  },
  {
    id: "arrival-command",
    label: "Segna arrivo",
    description: "Trova l'arrivo di oggi e agisci solo se sicuro.",
    kind: "prompt",
    tone: "primary",
    prompt:
      "Guidami a segnare un arrivo di oggi. Prima chiedimi nome, orario o tavolo se manca. Se riconosci una sola prenotazione reale, usa il flusso sicuro; se e ambiguo, mandami su Oggi.",
  },
  {
    id: "service-priority",
    label: "Priorita adesso",
    description: "Dimmi cosa guardare prima durante il servizio.",
    kind: "prompt",
    tone: "amber",
    prompt:
      "Dammi la priorita operativa adesso da telefono. Usa il contesto reale disponibile, resta breve e portami alla superficie mobile giusta solo se serve.",
  },
  {
    id: "table-signal",
    label: "Segnale tavolo",
    description: "Tutto seduto, coperti reali o tavolo da controllare.",
    kind: "prompt",
    tone: "slate",
    prompt:
      "Guidami su un segnale tavolo da telefono: tutti seduti, coperti reali o tavolo da controllare. Chiedimi il numero tavolo se manca e non forzare se i dati non sono coerenti.",
  },
  {
    id: "service-briefing",
    label: "Briefing servizio",
    description: "Prepara consegne brevi per sala e cucina.",
    kind: "prompt",
    tone: "slate",
    prompt:
      "Fammi un briefing operativo per il servizio. Leggi quello che sai, separa rischi e consegne, e non dichiarare aperture o ordini salvati senza conferma.",
  },
  {
    id: "customer-message",
    label: "Messaggio cliente",
    description: "Prepara testo, senza inviare.",
    kind: "prompt",
    tone: "violet",
    prompt:
      "Prepara un messaggio cliente chiaro e gentile. Chiedimi destinatario e obiettivo se mancano. Non inviare nulla e non dire che il messaggio e stato inviato.",
  },
  {
    id: "service-note",
    label: "Nota servizio",
    description: "Trasforma una nota in prossima mossa.",
    kind: "prompt",
    tone: "slate",
    prompt:
      "Aiutami a trasformare una nota di servizio in prossima mossa operativa. Se serve, dividila per Sala, Cucina, Bar o Accoglienza. Non salvare ordini senza conferma.",
  },
];

type ChatMessage = {
  id: string;
  role: "assistant" | "user";
  content: string;
  timestamp: number;
};

type ReservationDraft = {
  name: string;
  phone: string;
  date: string;
  time: string;
  pax: string;
  area: string;
  preference: string;
  notes: string;
};

const emptyReservationDraft: ReservationDraft = {
  name: "",
  phone: "",
  date: "",
  time: "",
  pax: "",
  area: "",
  preference: "",
  notes: "",
};

type ReservationDraftArea = {
  id: string;
  name: string;
  maxTables: number;
};

type ReservationDraftTimeOption = {
  time: string;
  label: string;
  available: number;
  capacity: number;
  booked: number;
  disabled: boolean;
  tone: string;
};

type ReservationDraftOptionsResponse = {
  ok: boolean;
  areas?: ReservationDraftArea[];
  timeOptions?: ReservationDraftTimeOption[];
  warning?: string;
  error?: string;
};

type EventDraft = {
  customer: string;
  contact: string;
  date: string;
  time: string;
  people: string;
  area: string;
  menuId: string;
  eventType: string;
  budget: string;
  notes: string;
};

const emptyEventDraft: EventDraft = {
  customer: "",
  contact: "",
  date: "",
  time: "",
  people: "",
  area: "",
  menuId: "",
  eventType: "",
  budget: "",
  notes: "",
};

type EventDraftArea = {
  id: string;
  name: string;
  maxTables: number;
};

type EventDraftTimeOption = {
  time: string;
  label: string;
  available: number;
  capacity: number;
  booked: number;
  disabled: boolean;
  tone: string;
};

type EventDraftMenu = {
  id: string;
  name: string;
  target: string;
  adultPrice: number;
  childPrice: number;
  notes: string;
  items: string[];
};

type EventDraftOptionsResponse = {
  ok: boolean;
  areas?: EventDraftArea[];
  timeOptions?: EventDraftTimeOption[];
  menus?: EventDraftMenu[];
  warning?: string;
  error?: string;
};

type AssistantResponseMeta = Record<string, unknown> & {
  parsedIntent?: string;
  flowSuggested?: {
    type?: string;
    step?: number;
    data?: Record<string, unknown>;
  };
};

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
  flowSuggested?: AssistantResponseMeta["flowSuggested"];
  recentTurn?: AssistantRecentTurn;
  operationalSnapshot?: AssistantOperationalSnapshot;
};

type AssistantApiResponse = {
  ok: boolean;
  answer?: string;
  action?: unknown;
  navigateTo?: string | null;
  reply?: {
    answer?: string;
    action?: unknown;
    navigateTo?: string | null;
    meta?: AssistantResponseMeta;
  };
  meta?: AssistantResponseMeta;
  error?: string;
};

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{
    outcome: "accepted" | "dismissed";
    platform: string;
  }>;
};

function generateId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }

  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function formatMessageTime(timestamp: number) {
  try {
    return new Intl.DateTimeFormat("it-IT", {
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(timestamp));
  } catch {
    return "";
  }
}

function getAssistantResponseAnswer(data: AssistantApiResponse) {
  return (
    String(data?.answer || "").trim() ||
    String(data?.reply?.answer || "").trim()
  );
}

function getAssistantResponseAction(data: AssistantApiResponse) {
  return data?.action || data?.reply?.action || null;
}

function getAssistantResponseNavigateTo(data: AssistantApiResponse) {
  const direct = typeof data?.navigateTo === "string" ? data.navigateTo : "";
  const reply =
    typeof data?.reply?.navigateTo === "string" ? data.reply.navigateTo : "";

  return direct || reply || "";
}

function getAssistantResponseMeta(data: AssistantApiResponse) {
  const direct =
    data?.meta && typeof data.meta === "object" && !Array.isArray(data.meta)
      ? data.meta
      : null;
  const reply =
    data?.reply?.meta &&
    typeof data.reply.meta === "object" &&
    !Array.isArray(data.reply.meta)
      ? data.reply.meta
      : null;

  return direct || reply || null;
}

function compactThreadCarryText(input: unknown, max = 220) {
  return String(input || "").replace(/\s+/g, " ").trim().slice(0, max);
}

function safeThreadStateStorageKey(restaurantId: string) {
  const rid = String(restaurantId || "").trim() || "no_restaurant";
  return `${NORA_MOBILE_THREAD_STATE_KEY}:${rid}`;
}

function getOrCreateNoraMobileSessionId() {
  try {
    const existing = window.sessionStorage
      .getItem(NORA_MOBILE_SESSION_ID_KEY)
      ?.trim();
    if (existing) return existing.slice(0, 180);

    const next = `nora_mobile_${generateId()}`;
    window.sessionStorage.setItem(NORA_MOBILE_SESSION_ID_KEY, next);
    return next;
  } catch {
    return `nora_mobile_${generateId()}`;
  }
}

function readStoredNoraMobileThreadState(
  restaurantId: string,
): AssistantThreadState {
  try {
    const raw = window.sessionStorage.getItem(
      safeThreadStateStorageKey(restaurantId),
    );
    if (!raw) return {};
    const parsed = JSON.parse(raw) as AssistantThreadState;
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? parsed
      : {};
  } catch {
    return {};
  }
}

function persistNoraMobileThreadState(
  restaurantId: string,
  state: AssistantThreadState,
) {
  try {
    window.sessionStorage.setItem(
      safeThreadStateStorageKey(restaurantId),
      JSON.stringify(state),
    );
  } catch {
    //
  }
}

function clearNoraMobileThreadState(restaurantId: string) {
  try {
    window.sessionStorage.removeItem(safeThreadStateStorageKey(restaurantId));
  } catch {
    //
  }
}

function readAssistantIntentLabel(meta?: AssistantResponseMeta | null) {
  const parsedIntent = compactThreadCarryText(meta?.parsedIntent, 80);
  if (parsedIntent) return parsedIntent.replace(/[_-]+/g, " ");

  const flowType = compactThreadCarryText(meta?.flowSuggested?.type, 80);
  if (flowType) return flowType.replace(/[_-]+/g, " ");

  const intent =
    meta?.intent && typeof meta.intent === "object"
      ? (meta.intent as Record<string, unknown>)
      : null;
  const intentType = compactThreadCarryText(intent?.type, 80);
  return intentType ? intentType.replace(/[_-]+/g, " ") : "";
}

function buildMobileRecentTurn(args: {
  userMessage: string;
  assistantMessage: string;
  meta?: AssistantResponseMeta | null;
  previousTurn?: AssistantRecentTurn | null;
}): AssistantRecentTurn {
  const intentLabel =
    readAssistantIntentLabel(args.meta) ||
    compactThreadCarryText(args.previousTurn?.currentIntent, 80);
  const assistantLead =
    compactThreadCarryText(args.assistantMessage.split("\n")[0], 220) ||
    compactThreadCarryText(args.assistantMessage, 220);

  return {
    lastUserMessage: compactThreadCarryText(args.userMessage, 320),
    lastAssistantLead: assistantLead,
    lastModuleKey: "mobile",
    lastPageKey: "mobile_nora",
    currentIntent: intentLabel,
    currentPriority:
      intentLabel || compactThreadCarryText(args.previousTurn?.currentPriority, 160),
    lastMicroGoal: compactThreadCarryText(args.userMessage, 180),
    lastRecommendedNextStep:
      assistantLead ||
      compactThreadCarryText(args.previousTurn?.lastRecommendedNextStep, 220),
    updatedAt: Date.now(),
  };
}

function textFromObjectField(
  source: Record<string, unknown> | null,
  key: string,
  max = 220,
) {
  return compactThreadCarryText(source?.[key], max);
}

function listFromUnknown(input: unknown, limit = 4, max = 120) {
  return Array.isArray(input)
    ? input
        .map((item) => compactThreadCarryText(item, max))
        .filter(Boolean)
        .slice(0, limit)
    : [];
}

function buildMobileOperationalSnapshot(args: {
  meta?: AssistantResponseMeta | null;
  previousSnapshot?: AssistantOperationalSnapshot | null;
}): AssistantOperationalSnapshot | undefined {
  const flowSuggested =
    args.meta?.flowSuggested && typeof args.meta.flowSuggested === "object"
      ? args.meta.flowSuggested
      : null;
  const flowData =
    flowSuggested?.data && typeof flowSuggested.data === "object"
      ? flowSuggested.data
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
    taskState.pendingQuestions.length > 0 &&
    typeof taskState.pendingQuestions[0] === "object"
      ? (taskState.pendingQuestions[0] as Record<string, unknown>)
      : null;
  const antiCollisionHints =
    taskState?.antiCollisionHints &&
    typeof taskState.antiCollisionHints === "object"
      ? (taskState.antiCollisionHints as Record<string, unknown>)
      : null;
  const collectedFacts =
    taskState?.collectedFacts && typeof taskState.collectedFacts === "object"
      ? (taskState.collectedFacts as Record<string, unknown>)
      : null;
  const previous = args.previousSnapshot || null;

  const taskKind = textFromObjectField(taskState, "taskKind", 80);
  const taskDomain = textFromObjectField(taskState, "domain", 80);
  const currentStep = textFromObjectField(taskState, "currentStep", 120);
  const nextUsefulActionLabel =
    textFromObjectField(nextUsefulAction, "label", 220) ||
    compactThreadCarryText(previous?.nextUsefulAction, 220);
  const primaryPendingQuestion =
    textFromObjectField(firstPendingQuestion, "question", 220) ||
    compactThreadCarryText(previous?.primaryPendingQuestion, 220);
  const sameTask =
    previous &&
    taskKind &&
    taskDomain &&
    taskKind === compactThreadCarryText(previous.taskKind, 80) &&
    taskDomain === compactThreadCarryText(previous.taskDomain, 80);
  const previousMotionTurns =
    typeof previous?.motionTurns === "number" &&
    Number.isFinite(previous.motionTurns)
      ? Math.max(0, previous.motionTurns)
      : 0;
  const motionTurns =
    sameTask &&
    currentStep === compactThreadCarryText(previous?.currentStep, 120) &&
    primaryPendingQuestion ===
      compactThreadCarryText(previous?.primaryPendingQuestion, 220)
      ? previousMotionTurns + 1
      : 0;

  const snapshot: AssistantOperationalSnapshot = {
    flowType: compactThreadCarryText(flowSuggested?.type, 80),
    agendaKind: textFromObjectField(taskAgenda, "kind", 80),
    agendaTopic: textFromObjectField(taskAgenda, "topic", 80),
    taskKind,
    taskDomain,
    motionState: !previous ? "fresh" : sameTask ? "holding" : "shifted",
    motionTurns,
    currentStep,
    nextUsefulAction: nextUsefulActionLabel,
    primaryPendingQuestion,
    protectedDomains: listFromUnknown(antiCollisionHints?.protectedDomains, 4, 80),
    constraintLabels: Array.isArray(taskState?.constraints)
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
      : [],
    timeframe:
      textFromObjectField(taskAgenda, "timeframe", 40) ||
      textFromObjectField(entityRef, "timeframe", 40) ||
      compactThreadCarryText(previous?.timeframe, 40),
    serviceMoment:
      textFromObjectField(taskAgenda, "serviceMoment", 40) ||
      textFromObjectField(entityRef, "serviceMoment", 40) ||
      compactThreadCarryText(previous?.serviceMoment, 40),
    reservationFocus:
      textFromObjectField(entityRef, "reservationFocus", 60) ||
      compactThreadCarryText(previous?.reservationFocus, 60),
    department:
      textFromObjectField(entityRef, "department", 60) ||
      compactThreadCarryText(previous?.department, 60),
    setupScope:
      textFromObjectField(collectedFacts, "setupScope", 60) ||
      compactThreadCarryText(previous?.setupScope, 60),
    riskLabel:
      textFromObjectField(collectedFacts, "riskLabel", 180) ||
      compactThreadCarryText(previous?.riskLabel, 180),
    updatedAt: Date.now(),
  };

  const hasSignal = Object.entries(snapshot).some(([key, value]) => {
    if (key === "updatedAt" || key === "motionTurns") return false;
    if (Array.isArray(value)) return value.length > 0;
    return Boolean(String(value || "").trim());
  });

  return hasSignal ? snapshot : previous || undefined;
}

function readNavigateTarget(action: unknown) {
  if (!action || typeof action !== "object") return "";

  const data = action as Record<string, unknown>;
  const type = String(data.type || "").trim();

  if (type === "navigate" && typeof data.target === "string") {
    return data.target.trim();
  }

  if (type === "open_new_reservation") return "/admin/reservations/manage";
  if (type === "open_tables") return "/admin/mobile/tables";
  if (type === "open_calendar") return "/admin/calendar";

  return "";
}

function isSafeDateParam(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function isSafeFocusParam(value: string) {
  return /^[a-zA-Z0-9_-]{1,120}$/.test(value);
}

function isSafeHaccpFilter(value: string) {
  return ["all", "missing", "critical", "done"].includes(value);
}

function parseInternalTarget(target: string) {
  const cleanTarget = String(target || "").trim();
  if (!cleanTarget || !cleanTarget.startsWith("/") || cleanTarget.startsWith("//")) {
    return null;
  }

  try {
    return new URL(cleanTarget, "https://wepax.local");
  } catch {
    return null;
  }
}

function buildMobileTarget(pathname: string, sourceParams?: URLSearchParams) {
  const params = new URLSearchParams();

  if (pathname === "/admin/mobile/day") {
    const date = sourceParams?.get("date") || "";
    if (isSafeDateParam(date)) params.set("date", date);
  }

  if (pathname === "/admin/mobile/today") {
    const reservation = sourceParams?.get("reservation") || "";
    const date = sourceParams?.get("date") || "";
    if (isSafeDateParam(date)) params.set("date", date);
    if (isSafeFocusParam(reservation)) params.set("reservation", reservation);
  }

  if (pathname === "/admin/mobile/tables") {
    const table = sourceParams?.get("table") || "";
    if (isSafeFocusParam(table)) params.set("table", table);
  }

  if (pathname === "/admin/mobile/haccp") {
    const date = sourceParams?.get("date") || "";
    const filter = sourceParams?.get("filter") || "";
    if (isSafeDateParam(date)) params.set("date", date);
    if (isSafeHaccpFilter(filter)) params.set("filter", filter);
  }

  if (pathname === "/admin/mobile/events") {
    const inquiry = sourceParams?.get("inquiry") || "";
    const date = sourceParams?.get("date") || "";
    if (isSafeDateParam(date)) params.set("date", date);
    if (isSafeFocusParam(inquiry)) params.set("inquiry", inquiry);
  }

  if (pathname === "/admin/mobile/customers") {
    const customer = sourceParams?.get("customer") || "";
    if (isSafeFocusParam(customer)) params.set("customer", customer);
  }

  if (pathname === "/admin/mobile/service") {
    const date = sourceParams?.get("date") || "";
    if (isSafeDateParam(date)) params.set("date", date);
  }

  const query = params.toString();
  return query ? `${pathname}?${query}` : pathname;
}

function getMobileSafeNavigateTarget(target: string) {
  const parsedTarget = parseInternalTarget(target);

  if (!parsedTarget) return "";

  const { pathname, searchParams } = parsedTarget;

  if (pathname === "/admin/mobile") return pathname;
  if (pathname === "/admin/mobile/nora") return pathname;
  if (pathname === "/admin/mobile/day") {
    return buildMobileTarget(pathname, searchParams);
  }
  if (pathname === "/admin/mobile/today") {
    return buildMobileTarget(pathname, searchParams);
  }
  if (pathname === "/admin/mobile/tables") {
    return buildMobileTarget(pathname, searchParams);
  }
  if (pathname === "/admin/mobile/live") return pathname;
  if (pathname === "/admin/mobile/events") {
    return buildMobileTarget(pathname, searchParams);
  }
  if (pathname === "/admin/mobile/customers") {
    return buildMobileTarget(pathname, searchParams);
  }
  if (pathname === "/admin/mobile/haccp") {
    return buildMobileTarget(pathname, searchParams);
  }
  if (pathname === "/admin/mobile/service") {
    return buildMobileTarget(pathname, searchParams);
  }
  if (pathname === "/admin/mobile/phone-calls") return pathname;
  if (pathname === "/admin/prenotazioni") return "/admin/mobile/today";
  if (pathname === "/admin/reservations/oggi") return "/admin/mobile/today";
  if (pathname === "/admin/tables/advanced-page") return "/admin/mobile/tables";
  if (pathname.startsWith("/admin/cockpit-live")) return "/admin/mobile/live";
  if (pathname === "/admin/events" || pathname.startsWith("/admin/events/inquiries")) {
    const inquiry =
      searchParams.get("inquiry") ||
      searchParams.get("inquiryId") ||
      searchParams.get("id") ||
      "";
    return buildMobileTarget(
      "/admin/mobile/events",
      new URLSearchParams(isSafeFocusParam(inquiry) ? { inquiry } : undefined),
    );
  }
  if (pathname.startsWith("/admin/events/manage/")) {
    const inquiry = pathname.split("/").filter(Boolean).pop() || "";
    return buildMobileTarget(
      "/admin/mobile/events",
      new URLSearchParams(isSafeFocusParam(inquiry) ? { inquiry } : undefined),
    );
  }
  if (pathname === "/admin/events/manage") {
    const inquiry =
      searchParams.get("inquiry") ||
      searchParams.get("inquiryId") ||
      searchParams.get("id") ||
      "";
    return buildMobileTarget(
      "/admin/mobile/events",
      new URLSearchParams(isSafeFocusParam(inquiry) ? { inquiry } : undefined),
    );
  }
  if (pathname === "/admin/haccp") {
    return buildMobileTarget("/admin/mobile/haccp", searchParams);
  }
  if (
    pathname === "/admin/service/start" ||
    pathname === "/admin/service/end" ||
    pathname === "/admin/ops/briefing" ||
    pathname === "/admin/ops/debrief"
  ) {
    return buildMobileTarget("/admin/mobile/service", searchParams);
  }
  if (pathname === "/admin/phone-calls") return "/admin/mobile/phone-calls";
  if (pathname === "/admin/customers") {
    const customer =
      searchParams.get("customer") ||
      searchParams.get("customerId") ||
      searchParams.get("id") ||
      "";
    return buildMobileTarget(
      "/admin/mobile/customers",
      new URLSearchParams(isSafeFocusParam(customer) ? { customer } : undefined),
    );
  }

  return "";
}

function describeBlockedDesktopTarget(target: string) {
  const cleanTarget = String(target || "").trim();

  if (!cleanTarget.startsWith("/admin/")) {
    return "";
  }

  return "Da telefono ti tengo su Nora: quella schermata è più comoda da computer. Dimmi cosa vuoi controllare e ti guido qui, passo passo.";
}

function cleanAssistantTextForSpeech(text: string) {
  return String(text || "")
    .replace(/\[(.*?)\]\([^)]*\)/g, "$1")
    .replace(/[`*_#>~]/g, "")
    .replace(/[•]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function commandActionClasses(tone: CommandAction["tone"]) {
  if (tone === "primary") return "border-[#AEEFE5] bg-[#E2FBF4] text-[#0F4F53]";
  if (tone === "green") return "border-emerald-200 bg-emerald-50 text-emerald-900";
  if (tone === "amber") return "border-amber-200 bg-amber-50 text-amber-950";
  if (tone === "violet") return "border-violet-200 bg-violet-50 text-violet-900";
  return "border-[#DDE5E1] bg-white text-[#172026]";
}

function buildReservationDraftSummary(
  draft: ReservationDraft,
  areas: ReservationDraftArea[] = [],
) {
  const areaName =
    areas.find((area) => area.id === draft.area.trim())?.name ||
    draft.area.trim();
  const lines = [
    `Cliente: ${draft.name.trim() || "da completare"}`,
    `Telefono: ${draft.phone.trim() || "da completare"}`,
    `Data: ${draft.date.trim() || "da completare"}`,
    `Ora: ${draft.time.trim() || "da completare"}`,
    `Coperti: ${draft.pax.trim() || "da completare"}`,
    `Area: ${areaName || "da completare"}`,
  ];

  if (draft.preference.trim()) {
    lines.push(`Preferenze: ${draft.preference.trim()}`);
  }

  if (draft.notes.trim()) {
    lines.push(`Note: ${draft.notes.trim()}`);
  }

  return lines.join("\n");
}

function buildReservationDraftPrompt(
  draft: ReservationDraft,
  areas: ReservationDraftArea[] = [],
) {
  return [
    "Prepara la prossima mossa per questa nuova prenotazione raccolta da telefono.",
    "Non salvare, non creare record e non inviare messaggi: dimmi cosa manca e quale controllo fare prima.",
    "",
    buildReservationDraftSummary(draft, areas),
  ].join("\n");
}

function getReservationDraftMissingFields(draft: ReservationDraft) {
  const missing: string[] = [];
  if (!draft.name.trim()) missing.push("nome");
  if (!draft.phone.trim()) missing.push("telefono");
  if (!draft.date.trim()) missing.push("data");
  if (!draft.time.trim()) missing.push("ora");
  if (!draft.pax.trim()) missing.push("coperti");
  if (!draft.area.trim()) missing.push("area");
  return missing;
}

function getReservationDraftSelectedSlot(
  draft: ReservationDraft,
  slots: ReservationDraftTimeOption[],
) {
  return slots.find((slot) => slot.time === draft.time.trim()) || null;
}

function getTodayDateInputValue() {
  try {
    const formatter = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Europe/Rome",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    return formatter.format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

function buildEventDraftSummary(
  draft: EventDraft,
  areas: EventDraftArea[] = [],
  menus: EventDraftMenu[] = [],
) {
  const areaName =
    areas.find((area) => area.id === draft.area.trim())?.name ||
    draft.area.trim();
  const menu = menus.find((item) => item.id === draft.menuId.trim()) || null;
  const lines = [
    `Cliente: ${draft.customer.trim() || "da completare"}`,
    `Contatto: ${draft.contact.trim() || "da completare"}`,
    `Data: ${draft.date.trim() || "da completare"}`,
    `Ora: ${draft.time.trim() || "da completare"}`,
    `Persone: ${draft.people.trim() || "da completare"}`,
    `Area: ${areaName || "da completare"}`,
    `Tipo evento: ${draft.eventType.trim() || "da completare"}`,
    `Menu: ${menu?.name || "da completare"}`,
  ];

  if (menu) {
    const prices = [
      menu.adultPrice ? `adulti ${menu.adultPrice} euro` : "",
      menu.childPrice ? `bimbi ${menu.childPrice} euro` : "",
    ].filter(Boolean);
    if (prices.length) lines.push(`Prezzi menu: ${prices.join(", ")}`);
    if (menu.items.length) {
      lines.push(`Portate: ${menu.items.slice(0, 8).join("; ")}`);
    }
  }

  if (draft.budget.trim()) {
    lines.push(`Budget: ${draft.budget.trim()}`);
  }

  if (draft.notes.trim()) {
    lines.push(`Note: ${draft.notes.trim()}`);
  }

  return lines.join("\n");
}

function buildEventDraftPrompt(
  draft: EventDraft,
  areas: EventDraftArea[] = [],
  menus: EventDraftMenu[] = [],
) {
  return [
    "Prepara la prossima mossa per questa nuova richiesta evento raccolta da telefono.",
    "Non salvare, non creare evento, non creare preventivo e non inviare messaggi: dimmi cosa manca e quale controllo fare prima.",
    "",
    buildEventDraftSummary(draft, areas, menus),
  ].join("\n");
}

function getEventDraftMissingFields(draft: EventDraft) {
  const missing: string[] = [];
  if (!draft.customer.trim()) missing.push("cliente");
  if (!draft.contact.trim()) missing.push("contatto");
  if (!draft.date.trim()) missing.push("data");
  if (!draft.time.trim()) missing.push("ora");
  if (!draft.people.trim()) missing.push("persone");
  if (!draft.area.trim()) missing.push("area");
  if (!draft.eventType.trim()) missing.push("tipo evento");
  if (!draft.menuId.trim()) missing.push("menu");
  return missing;
}

function getEventDraftSelectedSlot(
  draft: EventDraft,
  slots: EventDraftTimeOption[],
) {
  return slots.find((slot) => slot.time === draft.time.trim()) || null;
}

function BackIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-6 w-6"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
    >
      <path d="m15 18-6-6 6-6" />
    </svg>
  );
}

function DotsIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor">
      <circle cx="12" cy="5" r="1.8" />
      <circle cx="12" cy="12" r="1.8" />
      <circle cx="12" cy="19" r="1.8" />
    </svg>
  );
}

function MicIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-5 w-5"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
    >
      <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
      <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
      <path d="M12 19v3" />
    </svg>
  );
}

function SendIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-5 w-5"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
    >
      <path d="m22 2-7 20-4-9-9-4 20-7Z" />
      <path d="M22 2 11 13" />
    </svg>
  );
}

export default function AdminMobileNoraPage() {
  const router = useRouter();
  const restaurantDisplayName = useActiveRestaurantDisplayName();
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const inputOriginRef = useRef<InputOrigin>("text");
  const initialPromptAppliedRef = useRef(false);
  const sessionIdRef = useRef("");
  const threadStateRef = useRef<AssistantThreadState>({});

  const restaurantStoreSnapshot = useRestaurantStore((state: unknown) =>
    pickStoreSnapshot(state),
  );

  const restaurantId = useMemo(() => {
    return (
      safeStr(restaurantStoreSnapshot.id) ||
      safeStr(getTenantId()) ||
      safeStr(getCookie("active-restaurant-id")) ||
      safeStr(getCookie("restaurant_id")) ||
      safeStr(getCookie("restaurantId")) ||
      safeStr(getCookie("tenantId")) ||
      safeStr(getLocalStorageValue(...RESTAURANT_ID_STORAGE_KEYS)) ||
      safeStr(getSessionStorageValue(...RESTAURANT_ID_STORAGE_KEYS)) ||
      safeStr(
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
        ]),
      ) ||
      ""
    );
  }, [restaurantStoreSnapshot.id]);

  useEffect(() => {
    if (!restaurantId) return;
    sessionIdRef.current = getOrCreateNoraMobileSessionId();
    threadStateRef.current = readStoredNoraMobileThreadState(restaurantId);
  }, [restaurantId]);

  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [uiMessage, setUiMessage] = useState<string | null>(null);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [installHelpOpen, setInstallHelpOpen] = useState(false);
  const [installPrompt, setInstallPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [installCompleted, setInstallCompleted] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [voiceOutputEnabled, setVoiceOutputEnabled] = useState(false);
  const [reservationDraftOpen, setReservationDraftOpen] = useState(false);
  const [reservationDraft, setReservationDraft] = useState<ReservationDraft>(
    emptyReservationDraft,
  );
  const [reservationDraftAreas, setReservationDraftAreas] = useState<
    ReservationDraftArea[]
  >([]);
  const [reservationDraftTimes, setReservationDraftTimes] = useState<
    ReservationDraftTimeOption[]
  >([]);
  const [reservationDraftOptionsLoading, setReservationDraftOptionsLoading] =
    useState(false);
  const [reservationDraftOptionsMessage, setReservationDraftOptionsMessage] =
    useState("");
  const [eventDraftOpen, setEventDraftOpen] = useState(false);
  const [eventDraft, setEventDraft] = useState<EventDraft>(emptyEventDraft);
  const [eventDraftAreas, setEventDraftAreas] = useState<EventDraftArea[]>([]);
  const [eventDraftTimes, setEventDraftTimes] = useState<
    EventDraftTimeOption[]
  >([]);
  const [eventDraftMenus, setEventDraftMenus] = useState<EventDraftMenu[]>([]);
  const [eventDraftOptionsLoading, setEventDraftOptionsLoading] =
    useState(false);
  const [eventDraftOptionsMessage, setEventDraftOptionsMessage] =
    useState("");
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    {
      id: "welcome",
      role: "assistant",
      content: `Ciao! Sono Nora, pronta per il servizio. Sto lavorando su ${restaurantDisplayName}. Cosa ti serve?`,
      timestamp: Date.now(),
    },
  ]);

  useEffect(() => {
    if (initialPromptAppliedRef.current) return;
    const params = new URLSearchParams(window.location.search);
    const handoff = params.get("handoff")?.trim() || "";
    const prompt =
      readNoraMobilePromptHandoff(handoff) ||
      params.get("prompt")?.trim() ||
      "";
    if (!prompt) return;

    initialPromptAppliedRef.current = true;
    setInput(prompt.slice(0, 600));
    if (handoff) {
      window.history.replaceState(null, "", "/admin/mobile/nora");
    }
    requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
  }, []);

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(VOICE_OUTPUT_STORAGE_KEY);
      setVoiceOutputEnabled(stored === "on");
    } catch {
      setVoiceOutputEnabled(false);
    }
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        VOICE_OUTPUT_STORAGE_KEY,
        voiceOutputEnabled ? "on" : "off",
      );
    } catch {
      //
    }
  }, [voiceOutputEnabled]);

  useEffect(() => {
    if (!reservationDraftOpen) return;
    const date = reservationDraft.date.trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setReservationDraftAreas([]);
      setReservationDraftTimes([]);
      setReservationDraftOptionsMessage("Scegli una data per caricare aree e orari reali.");
      return;
    }

    let cancelled = false;

    async function loadReservationDraftOptions() {
      setReservationDraftOptionsLoading(true);
      setReservationDraftOptionsMessage("");

      try {
        const res = await fetch(
          `/api/admin/mobile/reservation-draft?date=${encodeURIComponent(date)}`,
          { method: "GET", headers: { "cache-control": "no-store" } },
        );
        const data = (await res.json()) as ReservationDraftOptionsResponse;

        if (cancelled) return;

        if (!res.ok || !data?.ok) {
          throw new Error(data?.error || "Dati non disponibili.");
        }

        const areas = Array.isArray(data.areas) ? data.areas : [];
        const times = Array.isArray(data.timeOptions) ? data.timeOptions : [];

        setReservationDraftAreas(areas);
        setReservationDraftTimes(times);
        setReservationDraftOptionsMessage(data.warning || "");

        setReservationDraft((current) => {
          const areaStillValid = areas.some((area) => area.id === current.area);
          const timeStillValid = times.some((slot) => slot.time === current.time);
          return {
            ...current,
            area: areaStillValid ? current.area : areas[0]?.id || "",
            time: timeStillValid ? current.time : "",
          };
        });
      } catch {
        if (cancelled) return;
        setReservationDraftAreas([]);
        setReservationDraftTimes([]);
        setReservationDraftOptionsMessage(
          "Non riesco a caricare aree e orari del ristorante.",
        );
      } finally {
        if (!cancelled) setReservationDraftOptionsLoading(false);
      }
    }

    void loadReservationDraftOptions();

    return () => {
      cancelled = true;
    };
  }, [reservationDraft.date, reservationDraftOpen]);

  useEffect(() => {
    if (!eventDraftOpen) return;
    const date = eventDraft.date.trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setEventDraftAreas([]);
      setEventDraftTimes([]);
      setEventDraftMenus([]);
      setEventDraftOptionsLoading(false);
      setEventDraftOptionsMessage(
        "Scegli una data per caricare aree, orari e menu reali.",
      );
      return;
    }

    let cancelled = false;

    async function loadEventDraftOptions() {
      setEventDraftOptionsLoading(true);
      setEventDraftOptionsMessage("");

      try {
        const res = await fetch(
          `/api/admin/mobile/event-draft?date=${encodeURIComponent(date)}`,
          { method: "GET", headers: { "cache-control": "no-store" } },
        );
        const data = (await res.json()) as EventDraftOptionsResponse;

        if (cancelled) return;

        if (!res.ok || !data?.ok) {
          throw new Error(data?.error || "Dati non disponibili.");
        }

        const areas = Array.isArray(data.areas) ? data.areas : [];
        const times = Array.isArray(data.timeOptions) ? data.timeOptions : [];
        const menus = Array.isArray(data.menus) ? data.menus : [];

        setEventDraftAreas(areas);
        setEventDraftTimes(times);
        setEventDraftMenus(menus);
        setEventDraftOptionsMessage(
          data.warning ||
            (menus.length ? "" : "Nessun menu evento attivo nella libreria."),
        );

        setEventDraft((current) => {
          const areaStillValid = areas.some((area) => area.id === current.area);
          const timeStillValid = times.some(
            (slot) => slot.time === current.time,
          );
          const menuStillValid = menus.some(
            (menu) => menu.id === current.menuId,
          );
          return {
            ...current,
            area: areaStillValid ? current.area : areas[0]?.id || "",
            time: timeStillValid ? current.time : "",
            menuId: menuStillValid ? current.menuId : menus[0]?.id || "",
          };
        });
      } catch {
        if (cancelled) return;
        setEventDraftAreas([]);
        setEventDraftTimes([]);
        setEventDraftMenus([]);
        setEventDraftOptionsMessage(
          "Non riesco a caricare aree, orari e menu evento del ristorante.",
        );
      } finally {
        if (!cancelled) setEventDraftOptionsLoading(false);
      }
    }

    void loadEventDraftOptions();

    return () => {
      cancelled = true;
    };
  }, [eventDraft.date, eventDraftOpen]);

  useEffect(() => {
    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as BeforeInstallPromptEvent);
      setInstallCompleted(false);
    };

    const handleAppInstalled = () => {
      setInstallPrompt(null);
      setInstallCompleted(true);
      setUiMessage("Nora è stata aggiunta al telefono.");
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);

    return () => {
      window.removeEventListener(
        "beforeinstallprompt",
        handleBeforeInstallPrompt,
      );
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  const focusInput = useCallback(() => {
    window.setTimeout(() => {
      inputRef.current?.focus?.();
    }, 0);
  }, []);

  const resetConversation = useCallback(() => {
    threadStateRef.current = {};
    if (restaurantId) clearNoraMobileThreadState(restaurantId);
    setMessages([
      {
        id: "welcome",
        role: "assistant",
        content: `Ciao! Sono Nora, pronta per il servizio. Sto lavorando su ${restaurantDisplayName}. Cosa ti serve?`,
        timestamp: Date.now(),
      },
    ]);
    setInput("");
    setUiMessage(null);
    setOptionsOpen(false);
    setInstallHelpOpen(false);
    setReservationDraftOpen(false);
    setEventDraftOpen(false);
    inputOriginRef.current = "text";
    focusInput();
  }, [focusInput, restaurantDisplayName, restaurantId]);

  const clearConversation = useCallback(() => {
    threadStateRef.current = {};
    if (restaurantId) clearNoraMobileThreadState(restaurantId);
    setMessages([]);
    setInput("");
    setUiMessage("Conversazione pulita. Scrivi a Nora quando vuoi.");
    setOptionsOpen(false);
    setInstallHelpOpen(false);
    setReservationDraftOpen(false);
    setEventDraftOpen(false);
    inputOriginRef.current = "text";
    focusInput();
  }, [focusInput, restaurantId]);

  const handleVoiceTranscript = useCallback(
    (text: string) => {
      const transcript = String(text || "").trim();
      if (!transcript) return;

      inputOriginRef.current = "voice";
      setInput(transcript);
      setUiMessage(null);
      focusInput();
    },
    [focusInput],
  );

  const voice = useNoraMobileVoiceRuntime({
    disabled: loading,
    voiceOutputEnabled,
    onTranscriptAction: handleVoiceTranscript,
  });

  const appendAssistantMessage = useCallback((content: string) => {
    setMessages((current) => [
      ...current,
      {
        id: generateId(),
        role: "assistant",
        content,
        timestamp: Date.now(),
      },
    ]);
  }, []);

  const toggleVoiceOutput = useCallback(() => {
    if (!voice.canSpeak && !voiceOutputEnabled) {
      setUiMessage(
        "La voce di Nora non è disponibile su questo browser. Puoi continuare in solo lettura.",
      );
      setOptionsOpen(false);
      return;
    }

    setVoiceOutputEnabled((current) => !current);
    setUiMessage(
      voiceOutputEnabled
        ? "Solo lettura attiva."
        : "Risposte vocali attive.",
    );
    setOptionsOpen(false);

    if (voiceOutputEnabled) {
      void voice.stopSpeaking();
    }
  }, [voice, voiceOutputEnabled]);

  const reduceNora = useCallback(async () => {
    await voice.stopListening();
    await voice.stopSpeaking();
    setReduced(true);
    setOptionsOpen(false);
    setInstallHelpOpen(false);
    setReservationDraftOpen(false);
    setEventDraftOpen(false);
    setUiMessage(null);
  }, [voice]);

  const openInstallHelp = useCallback(async () => {
    await voice.stopListening();
    await voice.stopSpeaking();
    setOptionsOpen(false);
    setInstallHelpOpen(true);
    setReservationDraftOpen(false);
    setEventDraftOpen(false);
    setUiMessage(null);
  }, [voice]);

    const installNora = useCallback(async () => {
    if (!installPrompt) {
      setInstallHelpOpen(true);
      setUiMessage(
        "Se non compare il pulsante di installazione, usa il menu del browser e scegli “Installa app” o “Aggiungi a schermata Home”.",
      );
      return;
    }

    try {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;

      setInstallPrompt(null);

      if (choice.outcome === "accepted") {
        setInstallCompleted(true);
        setUiMessage("Nora è stata aggiunta al telefono.");
      } else {
        setUiMessage(
          "Installazione non completata. Puoi riprovare dal menu di Nora.",
        );
      }
    } catch {
      setUiMessage(
        "Non riesco ad aprire l’installazione automatica. Usa il menu del browser e scegli “Installa app” o “Aggiungi a schermata Home”.",
      );
    }
  }, [installPrompt]);

  const reopenNora = useCallback(() => {
    setReduced(false);
    setInstallHelpOpen(false);
    window.setTimeout(() => {
      inputRef.current?.focus?.();
    }, 0);
  }, []);

  const sendMessage = useCallback(
    async (
      rawText: string,
      origin: InputOrigin = "text",
      behavior?: { autoCreateReservations?: boolean },
    ) => {
      const trimmed = String(rawText || "").trim();
      if (!trimmed || loading) return;

      if (!restaurantId) {
        appendAssistantMessage(
          "Prima devo capire qual è il ristorante attivo. Riapri il locale e poi scrivimi di nuovo.",
        );
        return;
      }

      setLoading(true);
      setUiMessage(null);
      setOptionsOpen(false);
      setInstallHelpOpen(false);
      setReservationDraftOpen(false);
      setEventDraftOpen(false);
      await voice.stopListening();
      await voice.stopSpeaking();

      const userMessage: ChatMessage = {
        id: generateId(),
        role: "user",
        content: trimmed,
        timestamp: Date.now(),
      };

      setMessages((current) => [...current, userMessage]);
      setInput("");

      try {
        const sessionId =
          sessionIdRef.current || getOrCreateNoraMobileSessionId();
        sessionIdRef.current = sessionId;
        if (!threadStateRef.current.recentTurn) {
          threadStateRef.current = readStoredNoraMobileThreadState(restaurantId);
        }

        const context = {
          pathname: "/admin/mobile/nora",
          pageKey: "mobile_nora",
          moduleKey: "mobile",
          source: "mobile_nora",
          inputMode: origin,
        };

        const res = await fetch("/api/assistant_v7", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-restaurant-id": restaurantId,
            "x-tenant-id": restaurantId,
            "x-session-id": sessionId,
          },
          body: JSON.stringify({
            message: trimmed,
            restaurantId,
            tenantId: restaurantId,
            sessionId,
            context,
            options: {
              autoCreateReservations:
                behavior?.autoCreateReservations ?? false,
              autoSendWhatsApp: false,
              includeOperationalContext: true,
              restaurantId,
              tenantId: restaurantId,
              sessionId,
              clientThreadState: threadStateRef.current,
            },
          }),
        });

        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }

        const data = (await res.json()) as AssistantApiResponse;

        if (!data?.ok) {
          throw new Error(
            String(data?.error || "").trim() || "Risposta non disponibile.",
          );
        }

        const answer =
          getAssistantResponseAnswer(data) ||
          "Ho ricevuto la richiesta, ma non ho una risposta completa. Riprova tra pochi secondi.";
        const responseMeta = getAssistantResponseMeta(data);

        threadStateRef.current = {
          flowSuggested:
            responseMeta?.flowSuggested &&
            typeof responseMeta.flowSuggested === "object"
              ? responseMeta.flowSuggested
              : undefined,
          recentTurn: buildMobileRecentTurn({
            userMessage: trimmed,
            assistantMessage: answer,
            meta: responseMeta,
            previousTurn: threadStateRef.current.recentTurn,
          }),
          operationalSnapshot: buildMobileOperationalSnapshot({
            meta: responseMeta,
            previousSnapshot: threadStateRef.current.operationalSnapshot,
          }),
        };
        persistNoraMobileThreadState(restaurantId, threadStateRef.current);

        appendAssistantMessage(answer);

        if (voiceOutputEnabled) {
          void voice.speak(cleanAssistantTextForSpeech(answer));
        }

        const action = getAssistantResponseAction(data);
        const navigateTo =
          getAssistantResponseNavigateTo(data) || readNavigateTarget(action);

        if (navigateTo) {
          const mobileTarget = getMobileSafeNavigateTarget(navigateTo);

          if (mobileTarget) {
            router.push(mobileTarget);
          } else {
            const blockedMessage = describeBlockedDesktopTarget(navigateTo);

            if (blockedMessage) {
              appendAssistantMessage(blockedMessage);
            }
          }
        }
      } catch {
        appendAssistantMessage(
          "Non sono riuscita a leggere bene la richiesta. Puoi riscriverla in modo più semplice?",
        );
      } finally {
        inputOriginRef.current = "text";
        setLoading(false);
        focusInput();
      }
    },
    [
      appendAssistantMessage,
      focusInput,
      loading,
      restaurantId,
      router,
      voice,
      voiceOutputEnabled,
    ],
  );

  const handleSend = useCallback(async () => {
    const origin = inputOriginRef.current;
    await sendMessage(input, origin);
  }, [input, sendMessage]);

  const handleQuickReply = useCallback(
    async (reply: string) => {
      inputOriginRef.current = "text";
      await sendMessage(reply, "text");
    },
    [sendMessage],
  );

  const openReservationDraft = useCallback(() => {
    setReservationDraft((current) => ({
      ...current,
      date: current.date || getTodayDateInputValue(),
    }));
    setReservationDraftOpen(true);
    setEventDraftOpen(false);
    setInstallHelpOpen(false);
    setOptionsOpen(false);
    setUiMessage(
      "Bozza prenotazione aperta. La compilo qui, poi Nora prepara la prossima mossa senza salvare.",
    );
  }, []);

  const updateReservationDraft = useCallback(
    (field: keyof ReservationDraft, value: string) => {
      setReservationDraft((current) => ({
        ...current,
        [field]: value,
      }));
    },
    [],
  );

  const clearReservationDraft = useCallback(() => {
    setReservationDraft(emptyReservationDraft);
    setUiMessage("Bozza prenotazione svuotata.");
  }, []);

  const prepareReservationDraftWithNora = useCallback(async () => {
    const missing = getReservationDraftMissingFields(reservationDraft);
    const prompt = buildReservationDraftPrompt(
      reservationDraft,
      reservationDraftAreas,
    );

    if (missing.length > 0) {
      setUiMessage(`Mancano ancora: ${missing.join(", ")}.`);
    }

    await sendMessage(prompt, "text", { autoCreateReservations: false });
  }, [reservationDraft, reservationDraftAreas, sendMessage]);

  const openEventDraft = useCallback(() => {
    setEventDraft((current) => ({
      ...current,
      date: current.date || getTodayDateInputValue(),
    }));
    setEventDraftOpen(true);
    setReservationDraftOpen(false);
    setInstallHelpOpen(false);
    setOptionsOpen(false);
    setUiMessage(
      "Bozza evento aperta. Raccolgo la richiesta qui, poi Nora prepara la prossima mossa senza salvare.",
    );
  }, []);

  const updateEventDraft = useCallback(
    (field: keyof EventDraft, value: string) => {
      setEventDraft((current) => ({
        ...current,
        [field]: value,
      }));
    },
    [],
  );

  const clearEventDraft = useCallback(() => {
    setEventDraft(emptyEventDraft);
    setUiMessage("Bozza evento svuotata.");
  }, []);

  const prepareEventDraftWithNora = useCallback(async () => {
    const missing = getEventDraftMissingFields(eventDraft);
    const prompt = buildEventDraftPrompt(
      eventDraft,
      eventDraftAreas,
      eventDraftMenus,
    );

    if (missing.length > 0) {
      setUiMessage(`Mancano ancora: ${missing.join(", ")}.`);
    }

    await sendMessage(prompt, "text", { autoCreateReservations: false });
  }, [eventDraft, eventDraftAreas, eventDraftMenus, sendMessage]);

  const handleMicClick = useCallback(async () => {
    if (!voice.listenSupported) {
      setUiMessage(
        "Il microfono non è disponibile su questo browser. Puoi scrivere a Nora.",
      );
      return;
    }

    inputOriginRef.current = "voice";
    setUiMessage(null);
    setInstallHelpOpen(false);
    await voice.toggleListening();
  }, [voice]);

  const canSend = !loading && !!input.trim();
  const selectedEventSlot = getEventDraftSelectedSlot(
    eventDraft,
    eventDraftTimes,
  );

  const micClass = voice.isActive
    ? "bg-[#155E63] text-white shadow-[0_10px_22px_rgba(21,94,99,0.24)]"
    : voice.listenSupported
      ? "bg-white text-[#155E63] shadow-sm active:bg-[#E2FBF4]"
      : "bg-[#EDF2F4] text-[#9AA7AD]";

  if (reduced) {
    return (
      <main className="mx-auto flex h-[calc(100dvh-2rem)] w-full max-w-3xl items-end justify-end bg-transparent p-4">
        <div className="w-full max-w-sm rounded-[1.75rem] bg-[#155E63] p-3 text-white shadow-2xl shadow-black/25">
          <div className="flex items-center gap-3">
            <NoraAvatar
              className="h-12 w-12 shrink-0 rounded-full bg-white/20 ring-1 ring-white/30"
              priority
            />

            <div className="min-w-0 flex-1">
              <div className="truncate text-base font-semibold">Nora ridotta</div>
              <div className="truncate text-xs text-white/80">
                {restaurantDisplayName}
              </div>
            </div>

            <button
              type="button"
              onClick={reopenNora}
              className="rounded-full bg-white px-4 py-2 text-sm font-semibold text-[#155E63] active:bg-[#E2FBF4]"
            >
              Riapri Nora
            </button>
          </div>

          <div className="mt-3 flex gap-2">
            <Link
              href="/admin/mobile"
              className="flex-1 rounded-full bg-white/12 px-4 py-2 text-center text-sm font-semibold text-white active:bg-white/20"
            >
              Moduli mobile
            </Link>

            <button
              type="button"
              onClick={() => {
                setReduced(false);
                setOptionsOpen(false);
                void voice.stopSpeaking();
              }}
              className="flex-1 rounded-full bg-white/12 px-4 py-2 text-sm font-semibold text-white active:bg-white/20"
            >
              Apri chat
            </button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto flex h-[calc(100dvh-2rem)] w-full max-w-3xl flex-col overflow-hidden rounded-[2rem] bg-[#F7F3EA] text-[#172026] shadow-2xl shadow-black/25">
      <header className="shrink-0 bg-[#155E63] text-white">
        <div className="flex items-center gap-3 px-3 py-3">
          <Link
            href="/admin/mobile"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white/95 active:bg-white/10"
            aria-label="Torna ai moduli mobile"
          >
            <BackIcon />
          </Link>

          <NoraAvatar
            className="h-11 w-11 shrink-0 rounded-full bg-white/20 ring-1 ring-white/30"
            priority
          />

          <div className="min-w-0 flex-1">
            <h1 className="truncate text-lg font-semibold leading-tight">
              Nora
            </h1>
            <p className="truncate text-xs text-white/80">
              online · {restaurantDisplayName}
            </p>
          </div>

          <div className="relative">
            <button
              type="button"
              onClick={() => setOptionsOpen((current) => !current)}
              className="flex h-10 w-10 items-center justify-center rounded-full text-white/90 active:bg-white/10"
              aria-label={optionsOpen ? "Chiudi opzioni Nora" : "Apri opzioni Nora"}
              aria-haspopup="menu"
            >
              <DotsIcon />
            </button>

            {optionsOpen ? (
              <div
                role="menu"
                className="absolute right-0 top-12 z-30 w-72 overflow-hidden rounded-2xl bg-white py-2 text-sm text-[#172026] shadow-2xl ring-1 ring-black/10"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={resetConversation}
                  className="block w-full px-4 py-3 text-left font-semibold active:bg-[#E2FBF4]"
                >
                  Nuova richiesta
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={toggleVoiceOutput}
                  className="block w-full px-4 py-3 text-left font-semibold active:bg-[#E2FBF4]"
                >
                  {voiceOutputEnabled ? "Solo lettura" : "Leggi e ascolta"}
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    void voice.stopSpeaking();
                    setOptionsOpen(false);
                  }}
                  className="block w-full px-4 py-3 text-left font-semibold active:bg-[#E2FBF4]"
                >
                  Ferma voce
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    void voice.stopListening();
                    setOptionsOpen(false);
                  }}
                  className="block w-full px-4 py-3 text-left font-semibold active:bg-[#E2FBF4]"
                >
                  Spegni microfono
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    void reduceNora();
                  }}
                  className="block w-full px-4 py-3 text-left font-semibold active:bg-[#E2FBF4]"
                >
                  Riduci Nora
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={openInstallHelp}
                  className="block w-full px-4 py-3 text-left font-semibold active:bg-[#E2FBF4]"
                >
                  Aggiungi Nora al telefono
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={clearConversation}
                  className="block w-full px-4 py-3 text-left font-semibold active:bg-[#E2FBF4]"
                >
                  Pulisci
                </button>

                <Link
                  href="/admin/mobile"
                  role="menuitem"
                  onClick={() => setOptionsOpen(false)}
                  className="block px-4 py-3 font-semibold active:bg-[#E2FBF4]"
                >
                  Torna al Mobile Hub
                </Link>
              </div>
            ) : null}
          </div>
        </div>
      </header>

      <MobileQuickNav />

      <section className="flex-1 overflow-y-auto bg-[#F7F3EA] px-3 py-3">
        <div className="mb-3 flex justify-center">
          <span className="rounded-lg bg-white/90 px-3 py-1 text-xs font-medium uppercase text-[#6B7A80] shadow-sm">
            Oggi
          </span>
        </div>

        {installHelpOpen ? (
          <div className="mb-3 rounded-2xl bg-white p-4 text-[#172026] shadow-sm ring-1 ring-black/5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold">
                  Aggiungi Nora al telefono
                </h2>
                <p className="mt-1 text-sm leading-6 text-[#5F6E74]">
                  Così apri Nora dalla schermata Home, senza cercare ogni volta il sito.
                </p>
                <p className="mt-2 text-xs leading-5 text-[#6B7A80]">
                  Fallo da questa pagina Nora su app.wepax.it, non dalla pagina pubblica wepax.it.
                </p>
                                {installPrompt ? (
                  <button
                    type="button"
                    onClick={() => {
                      void installNora();
                    }}
                    className="mt-4 rounded-full bg-[#155E63] px-4 py-2 text-sm font-semibold text-white active:bg-[#104D51]"
                  >
                    Installa Nora adesso
                  </button>
                ) : null}

                {installCompleted ? (
                  <p className="mt-3 rounded-xl bg-[#E2FBF4] px-3 py-2 text-xs font-semibold leading-5 text-[#155E63]">
                    Nora risulta già aggiunta o pronta dalla schermata Home.
                  </p>
                ) : null}
              </div>

              <button
                type="button"
                onClick={() => setInstallHelpOpen(false)}
                className="rounded-full bg-[#F0F4F5] px-3 py-1.5 text-xs font-semibold text-[#155E63] active:bg-[#E2FBF4]"
              >
                Chiudi
              </button>
            </div>

            <div className="mt-4 space-y-3 text-sm leading-6 text-[#172026]">
              <div className="rounded-xl bg-[#F7F3EA] px-3 py-3">
                <div className="font-semibold">Su iPhone</div>
                <div className="mt-1 text-[#5F6E74]">
                  Apri Nora con Safari, tocca Condividi e scegli “Aggiungi a schermata Home”.
                </div>
              </div>

              <div className="rounded-xl bg-[#F7F3EA] px-3 py-3">
                <div className="font-semibold">Su Android</div>
                <div className="mt-1 text-[#5F6E74]">
                  Apri Nora con Chrome, tocca il menu e scegli “Installa app” o “Aggiungi a schermata Home”.
                </div>
              </div>

              <p className="text-xs leading-5 text-[#6B7A80]">
                Nora resta protetta: per usarla servono accesso al locale e connessione. Se avevi già aggiunto WePAX dalla pagina pubblica, rimuovi quell’icona e aggiungi Nora da qui.
              </p>
            </div>
          </div>
        ) : null}

        <section className="mb-3 rounded-2xl bg-white p-3 text-[#172026] shadow-sm ring-1 ring-black/5">
          <h2 className="text-sm font-black uppercase tracking-[0.14em] text-[#155E63]">
            Azioni Nora
          </h2>
          <p className="mt-1 text-sm font-semibold leading-5 text-[#5F6E74]">
            Parti da un lavoro concreto. Nora apre le superfici solo quando serve e non salva senza conferma.
          </p>

          <div className="mt-3 grid grid-cols-2 gap-2">
            {commandActions.map((action) => {
              const className = `min-h-[5.5rem] rounded-2xl border p-3 text-left shadow-sm active:scale-[0.99] ${commandActionClasses(action.tone)}`;

              if (action.kind === "link" && action.href) {
                return (
                  <Link
                    key={action.id}
                    href={action.href}
                    className={className}
                  >
                    <span className="block text-sm font-black leading-5">
                      {action.label}
                    </span>
                    <span className="mt-1 block text-xs font-semibold leading-4 opacity-75">
                      {action.description}
                    </span>
                  </Link>
                );
              }

              return (
                <button
                  key={action.id}
                  type="button"
                  disabled={loading}
                  onClick={() => {
                    if (action.kind === "reservationDraft") {
                      openReservationDraft();
                      return;
                    }

                    if (action.kind === "eventDraft") {
                      openEventDraft();
                      return;
                    }

                    void handleQuickReply(action.prompt || action.label);
                  }}
                  className={`${className} disabled:opacity-55`}
                >
                  <span className="block text-sm font-black leading-5">
                    {action.label}
                  </span>
                  <span className="mt-1 block text-xs font-semibold leading-4 opacity-75">
                    {action.description}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {reservationDraftOpen ? (
          <section className="mb-3 rounded-2xl bg-white p-3 text-[#172026] shadow-sm ring-1 ring-black/5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-sm font-black uppercase tracking-[0.14em] text-emerald-700">
                  Bozza prenotazione
                </h2>
                <p className="mt-1 text-sm font-semibold leading-5 text-[#5F6E74]">
                  Raccogli i dati essenziali. Qui non viene salvato nulla.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setReservationDraftOpen(false)}
                className="shrink-0 rounded-full bg-[#F0F4F5] px-3 py-1.5 text-xs font-semibold text-[#155E63] active:bg-[#E2FBF4]"
              >
                Chiudi
              </button>
            </div>

            <div className="mt-3 grid gap-2">
              <label className="block">
                <span className="text-xs font-black uppercase tracking-[0.12em] text-[#6B7A80]">
                  Nome cliente
                </span>
                <input
                  value={reservationDraft.name}
                  onChange={(event) =>
                    updateReservationDraft("name", event.target.value)
                  }
                  className="mt-1 w-full rounded-xl border border-[#DDE5E1] bg-[#F8FAF9] px-3 py-2 text-base font-semibold outline-none focus:border-[#155E63] focus:bg-white"
                  placeholder="Es. Rossi"
                />
              </label>

              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="text-xs font-black uppercase tracking-[0.12em] text-[#6B7A80]">
                    Data
                  </span>
                  <input
                    type="date"
                    value={reservationDraft.date}
                    onChange={(event) =>
                      updateReservationDraft("date", event.target.value)
                    }
                    className="mt-1 w-full rounded-xl border border-[#DDE5E1] bg-[#F8FAF9] px-3 py-2 text-base font-semibold outline-none focus:border-[#155E63] focus:bg-white"
                  />
                </label>

                <label className="block">
                  <span className="text-xs font-black uppercase tracking-[0.12em] text-[#6B7A80]">
                    Ora
                  </span>
                  <select
                    value={reservationDraft.time}
                    onChange={(event) =>
                      updateReservationDraft("time", event.target.value)
                    }
                    className="mt-1 w-full rounded-xl border border-[#DDE5E1] bg-[#F8FAF9] px-3 py-2 text-base font-semibold outline-none focus:border-[#155E63] focus:bg-white"
                    disabled={reservationDraftOptionsLoading}
                  >
                    <option value="">
                      {reservationDraftOptionsLoading
                        ? "Carico orari..."
                        : "Seleziona"}
                    </option>
                    {reservationDraftTimes.map((slot) => (
                      <option
                        key={slot.time}
                        value={slot.time}
                        disabled={slot.disabled}
                  >
                    {slot.time} · {slot.label} · {slot.available} disp ·{" "}
                        {slot.booked}/{slot.capacity}
                      </option>
                    ))}
                  </select>
                  {getReservationDraftSelectedSlot(
                    reservationDraft,
                    reservationDraftTimes,
                  ) ? (
                    <p className="mt-1 rounded-lg bg-[#E2FBF4] px-2 py-1 text-[0.72rem] font-semibold leading-4 text-[#155E63]">
                      {
                        getReservationDraftSelectedSlot(
                          reservationDraft,
                          reservationDraftTimes,
                        )?.tone
                      }{" "}
                      ·{" "}
                      {
                        getReservationDraftSelectedSlot(
                          reservationDraft,
                          reservationDraftTimes,
                        )?.available
                      }{" "}
                      disponibili ·{" "}
                      {
                        getReservationDraftSelectedSlot(
                          reservationDraft,
                          reservationDraftTimes,
                        )?.booked
                      }
                      /
                      {
                        getReservationDraftSelectedSlot(
                          reservationDraft,
                          reservationDraftTimes,
                        )?.capacity
                      }
                    </p>
                  ) : null}
                </label>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="text-xs font-black uppercase tracking-[0.12em] text-[#6B7A80]">
                    Coperti
                  </span>
                  <input
                    inputMode="numeric"
                    value={reservationDraft.pax}
                    onChange={(event) =>
                      updateReservationDraft("pax", event.target.value)
                    }
                    className="mt-1 w-full rounded-xl border border-[#DDE5E1] bg-[#F8FAF9] px-3 py-2 text-base font-semibold outline-none focus:border-[#155E63] focus:bg-white"
                    placeholder="2"
                  />
                </label>

                <label className="block">
                  <span className="text-xs font-black uppercase tracking-[0.12em] text-[#6B7A80]">
                    Telefono
                  </span>
                  <input
                    inputMode="tel"
                    value={reservationDraft.phone}
                    onChange={(event) =>
                      updateReservationDraft("phone", event.target.value)
                    }
                    className="mt-1 w-full rounded-xl border border-[#DDE5E1] bg-[#F8FAF9] px-3 py-2 text-base font-semibold outline-none focus:border-[#155E63] focus:bg-white"
                    placeholder="333..."
                  />
                </label>
              </div>

              <label className="block">
                <span className="text-xs font-black uppercase tracking-[0.12em] text-[#6B7A80]">
                  Area
                </span>
                <select
                  value={reservationDraft.area}
                  onChange={(event) =>
                    updateReservationDraft("area", event.target.value)
                  }
                  className="mt-1 w-full rounded-xl border border-[#DDE5E1] bg-[#F8FAF9] px-3 py-2 text-base font-semibold outline-none focus:border-[#155E63] focus:bg-white"
                  disabled={reservationDraftOptionsLoading}
                >
                  <option value="">
                    {reservationDraftOptionsLoading
                      ? "Carico aree..."
                      : "Seleziona area"}
                  </option>
                  {reservationDraftAreas.map((area) => (
                    <option key={area.id} value={area.id}>
                      {area.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="text-xs font-black uppercase tracking-[0.12em] text-[#6B7A80]">
                  Tavolo o preferenza
                </span>
                <input
                  value={reservationDraft.preference}
                  onChange={(event) =>
                    updateReservationDraft("preference", event.target.value)
                  }
                  className="mt-1 w-full rounded-xl border border-[#DDE5E1] bg-[#F8FAF9] px-3 py-2 text-base font-semibold outline-none focus:border-[#155E63] focus:bg-white"
                  placeholder="Es. vicino finestra, esterno se possibile"
                />
              </label>

              {reservationDraftOptionsMessage ? (
                <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs font-semibold leading-5 text-amber-950">
                  {reservationDraftOptionsMessage}
                </p>
              ) : null}

              <label className="block">
                <span className="text-xs font-black uppercase tracking-[0.12em] text-[#6B7A80]">
                  Note
                </span>
                <textarea
                  value={reservationDraft.notes}
                  onChange={(event) =>
                    updateReservationDraft("notes", event.target.value)
                  }
                  rows={3}
                  className="mt-1 w-full resize-none rounded-xl border border-[#DDE5E1] bg-[#F8FAF9] px-3 py-2 text-base font-semibold leading-6 outline-none focus:border-[#155E63] focus:bg-white"
                  placeholder="Richieste, allergie da verificare, occasione..."
                />
              </label>
            </div>

            <div className="mt-3 rounded-xl bg-[#F7F3EA] px-3 py-3 text-sm leading-6 text-[#172026]">
              <div className="font-black text-[#155E63]">Riepilogo</div>
              <div className="mt-1 whitespace-pre-wrap text-[#5F6E74]">
                {buildReservationDraftSummary(
                  reservationDraft,
                  reservationDraftAreas,
                )}
              </div>
            </div>

            {getReservationDraftMissingFields(reservationDraft).length > 0 ? (
              <p className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-xs font-semibold leading-5 text-amber-950">
                Mancano: {getReservationDraftMissingFields(reservationDraft).join(", ")}.
              </p>
            ) : (
              <p className="mt-2 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold leading-5 text-emerald-900">
                Dati base raccolti. Nora puo preparare controllo disponibilita e prossima mossa.
              </p>
            )}

            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={loading}
                onClick={() => {
                  void prepareReservationDraftWithNora();
                }}
                className="rounded-full bg-[#155E63] px-4 py-3 text-sm font-black text-white active:bg-[#104D51] disabled:opacity-55"
              >
                Prepara con Nora
              </button>

              <Link
                href="/admin/mobile/today"
                className="rounded-full bg-[#E2FBF4] px-4 py-3 text-center text-sm font-black text-[#155E63] active:bg-[#C9F7EC]"
              >
                Apri Oggi
              </Link>

              <button
                type="button"
                onClick={clearReservationDraft}
                className="col-span-2 rounded-full bg-[#F0F4F5] px-4 py-3 text-sm font-black text-[#5F6E74] active:bg-[#E4ECEF]"
              >
                Svuota bozza
              </button>
            </div>
          </section>
        ) : null}

        {eventDraftOpen ? (
          <section className="mb-3 rounded-2xl bg-white p-3 text-[#172026] shadow-sm ring-1 ring-black/5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-sm font-black uppercase tracking-[0.14em] text-violet-700">
                  Bozza evento
                </h2>
                <p className="mt-1 text-sm font-semibold leading-5 text-[#5F6E74]">
                  Raccogli la richiesta cliente. Qui non viene salvato nulla.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setEventDraftOpen(false)}
                className="shrink-0 rounded-full bg-[#F0F4F5] px-3 py-1.5 text-xs font-semibold text-[#155E63] active:bg-[#E2FBF4]"
              >
                Chiudi
              </button>
            </div>

            <div className="mt-3 grid gap-2">
              <label className="block">
                <span className="text-xs font-black uppercase tracking-[0.12em] text-[#6B7A80]">
                  Cliente
                </span>
                <input
                  value={eventDraft.customer}
                  onChange={(event) =>
                    updateEventDraft("customer", event.target.value)
                  }
                  className="mt-1 w-full rounded-xl border border-[#DDE5E1] bg-[#F8FAF9] px-3 py-2 text-base font-semibold outline-none focus:border-[#155E63] focus:bg-white"
                  placeholder="Nome o azienda"
                />
              </label>

              <label className="block">
                <span className="text-xs font-black uppercase tracking-[0.12em] text-[#6B7A80]">
                  Contatto
                </span>
                <input
                  inputMode="tel"
                  value={eventDraft.contact}
                  onChange={(event) =>
                    updateEventDraft("contact", event.target.value)
                  }
                  className="mt-1 w-full rounded-xl border border-[#DDE5E1] bg-[#F8FAF9] px-3 py-2 text-base font-semibold outline-none focus:border-[#155E63] focus:bg-white"
                  placeholder="Telefono o email"
                />
              </label>

              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="text-xs font-black uppercase tracking-[0.12em] text-[#6B7A80]">
                    Data
                  </span>
                  <input
                    type="date"
                    value={eventDraft.date}
                    onChange={(event) =>
                      updateEventDraft("date", event.target.value)
                    }
                    className="mt-1 w-full rounded-xl border border-[#DDE5E1] bg-[#F8FAF9] px-3 py-2 text-base font-semibold outline-none focus:border-[#155E63] focus:bg-white"
                  />
                </label>

                <label className="block">
                  <span className="text-xs font-black uppercase tracking-[0.12em] text-[#6B7A80]">
                    Ora
                  </span>
                  <select
                    value={eventDraft.time}
                    onChange={(event) =>
                      updateEventDraft("time", event.target.value)
                    }
                    disabled={eventDraftOptionsLoading}
                    className="mt-1 w-full rounded-xl border border-[#DDE5E1] bg-[#F8FAF9] px-3 py-2 text-base font-semibold outline-none focus:border-[#155E63] focus:bg-white"
                  >
                    <option value="">
                      {eventDraftOptionsLoading ? "Carico..." : "Seleziona"}
                    </option>
                    {eventDraftTimes.map((slot) => (
                      <option
                        key={slot.time}
                        value={slot.time}
                        disabled={slot.disabled}
                      >
                        {slot.time} - {slot.label} - {slot.tone}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {selectedEventSlot ? (
                <p className="rounded-xl bg-[#EAF8F4] px-3 py-2 text-xs font-semibold leading-5 text-[#155E63]">
                  {selectedEventSlot.tone}: {selectedEventSlot.available} posti
                  disponibili su {selectedEventSlot.capacity}. Gia occupati:{" "}
                  {selectedEventSlot.booked}.
                </p>
              ) : null}

              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="text-xs font-black uppercase tracking-[0.12em] text-[#6B7A80]">
                    Persone
                  </span>
                  <input
                    inputMode="numeric"
                    value={eventDraft.people}
                    onChange={(event) =>
                      updateEventDraft("people", event.target.value)
                    }
                    className="mt-1 w-full rounded-xl border border-[#DDE5E1] bg-[#F8FAF9] px-3 py-2 text-base font-semibold outline-none focus:border-[#155E63] focus:bg-white"
                    placeholder="30"
                  />
                </label>

                <label className="block">
                  <span className="text-xs font-black uppercase tracking-[0.12em] text-[#6B7A80]">
                    Budget
                  </span>
                  <input
                    value={eventDraft.budget}
                    onChange={(event) =>
                      updateEventDraft("budget", event.target.value)
                    }
                    className="mt-1 w-full rounded-xl border border-[#DDE5E1] bg-[#F8FAF9] px-3 py-2 text-base font-semibold outline-none focus:border-[#155E63] focus:bg-white"
                    placeholder="Se noto"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="text-xs font-black uppercase tracking-[0.12em] text-[#6B7A80]">
                    Area
                  </span>
                  <select
                    value={eventDraft.area}
                    onChange={(event) =>
                      updateEventDraft("area", event.target.value)
                    }
                    disabled={eventDraftOptionsLoading}
                    className="mt-1 w-full rounded-xl border border-[#DDE5E1] bg-[#F8FAF9] px-3 py-2 text-base font-semibold outline-none focus:border-[#155E63] focus:bg-white"
                  >
                    <option value="">
                      {eventDraftOptionsLoading ? "Carico..." : "Seleziona"}
                    </option>
                    {eventDraftAreas.map((area) => (
                      <option key={area.id} value={area.id}>
                        {area.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block">
                  <span className="text-xs font-black uppercase tracking-[0.12em] text-[#6B7A80]">
                    Menu
                  </span>
                  <select
                    value={eventDraft.menuId}
                    onChange={(event) =>
                      updateEventDraft("menuId", event.target.value)
                    }
                    disabled={
                      eventDraftOptionsLoading || !eventDraftMenus.length
                    }
                    className="mt-1 w-full rounded-xl border border-[#DDE5E1] bg-[#F8FAF9] px-3 py-2 text-base font-semibold outline-none focus:border-[#155E63] focus:bg-white"
                  >
                    <option value="">
                      {eventDraftOptionsLoading ? "Carico..." : "Seleziona"}
                    </option>
                    {eventDraftMenus.map((menu) => (
                      <option key={menu.id} value={menu.id}>
                        {menu.name} - adulti {menu.adultPrice} - bimbi{" "}
                        {menu.childPrice}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="block">
                <span className="text-xs font-black uppercase tracking-[0.12em] text-[#6B7A80]">
                  Tipo evento
                </span>
                <input
                  value={eventDraft.eventType}
                  onChange={(event) =>
                    updateEventDraft("eventType", event.target.value)
                  }
                  className="mt-1 w-full rounded-xl border border-[#DDE5E1] bg-[#F8FAF9] px-3 py-2 text-base font-semibold outline-none focus:border-[#155E63] focus:bg-white"
                  placeholder="Compleanno, aziendale, comunione..."
                />
              </label>

              {eventDraftOptionsMessage ? (
                <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs font-semibold leading-5 text-amber-950">
                  {eventDraftOptionsMessage}
                </p>
              ) : null}

              <label className="block">
                <span className="text-xs font-black uppercase tracking-[0.12em] text-[#6B7A80]">
                  Note
                </span>
                <textarea
                  value={eventDraft.notes}
                  onChange={(event) =>
                    updateEventDraft("notes", event.target.value)
                  }
                  rows={3}
                  className="mt-1 w-full resize-none rounded-xl border border-[#DDE5E1] bg-[#F8FAF9] px-3 py-2 text-base font-semibold leading-6 outline-none focus:border-[#155E63] focus:bg-white"
                  placeholder="Menu, sala, esigenze, richiesta cliente..."
                />
              </label>
            </div>

            <div className="mt-3 rounded-xl bg-[#F7F3EA] px-3 py-3 text-sm leading-6 text-[#172026]">
              <div className="font-black text-[#155E63]">Riepilogo</div>
              <div className="mt-1 whitespace-pre-wrap text-[#5F6E74]">
                {buildEventDraftSummary(
                  eventDraft,
                  eventDraftAreas,
                  eventDraftMenus,
                )}
              </div>
            </div>

            {getEventDraftMissingFields(eventDraft).length > 0 ? (
              <p className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-xs font-semibold leading-5 text-amber-950">
                Mancano: {getEventDraftMissingFields(eventDraft).join(", ")}.
              </p>
            ) : (
              <p className="mt-2 rounded-xl bg-violet-50 px-3 py-2 text-xs font-semibold leading-5 text-violet-900">
                Dati base raccolti. Nora puo preparare controllo disponibilita, dati mancanti e prossima mossa.
              </p>
            )}

            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={loading}
                onClick={() => {
                  void prepareEventDraftWithNora();
                }}
                className="rounded-full bg-[#155E63] px-4 py-3 text-sm font-black text-white active:bg-[#104D51] disabled:opacity-55"
              >
                Prepara con Nora
              </button>

              <Link
                href={
                  eventDraft.date
                    ? `/admin/mobile/events?date=${encodeURIComponent(
                        eventDraft.date,
                      )}`
                    : "/admin/mobile/events"
                }
                className="rounded-full bg-violet-50 px-4 py-3 text-center text-sm font-black text-violet-900 active:bg-violet-100"
              >
                Apri Eventi
              </Link>

              <button
                type="button"
                onClick={clearEventDraft}
                className="col-span-2 rounded-full bg-[#F0F4F5] px-4 py-3 text-sm font-black text-[#5F6E74] active:bg-[#E4ECEF]"
              >
                Svuota bozza
              </button>
            </div>
          </section>
        ) : null}

        <div className="space-y-2">
          {messages.map((message) => {
            const isUser = message.role === "user";

            return (
              <div
                key={message.id}
                className={isUser ? "flex justify-end" : "flex justify-start"}
              >
                <div
                  className={
                    isUser
                      ? "max-w-[78%] rounded-lg rounded-tr-sm bg-[#E2FBF4] px-3 py-2 text-[0.95rem] leading-6 text-[#172026] shadow-sm"
                      : "max-w-[82%] rounded-lg rounded-tl-sm bg-white px-3 py-2 text-[0.95rem] leading-6 text-[#172026] shadow-sm"
                  }
                >
                  <div className="whitespace-pre-wrap">{message.content}</div>
                  <div
                    className={
                      isUser
                        ? "mt-1 text-right text-[0.68rem] text-[#6B7A80]"
                        : "mt-1 text-left text-[0.68rem] text-[#6B7A80]"
                    }
                  >
                    {formatMessageTime(message.timestamp)}
                    {isUser ? " ✓" : ""}
                  </div>
                </div>
              </div>
            );
          })}

          {loading ? (
            <div className="flex justify-start">
              <div className="max-w-[82%] rounded-lg rounded-tl-sm bg-white px-3 py-2 text-[0.95rem] leading-6 text-[#6B7A80] shadow-sm">
                Sto controllando…
              </div>
            </div>
          ) : null}

          <div className="flex flex-wrap gap-2 pt-1">
            {quickReplies.map((reply) => (
              <button
                key={reply}
                type="button"
                disabled={loading}
                onClick={() => {
                  void handleQuickReply(reply);
                }}
                className="rounded-full border border-[#155E63] bg-white px-3 py-2 text-sm font-semibold text-[#155E63] shadow-sm active:bg-[#E2FBF4] disabled:opacity-55"
              >
                {reply}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="shrink-0 bg-[#F8FAFC] px-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] pt-2">
        <div className="mb-1 min-h-5 px-3 text-xs leading-5 text-[#6B7A80]">
          {uiMessage || voice.statusLabel}
        </div>

        <div className="flex items-end gap-2">
          <button
            type="button"
            onClick={() => {
              void handleMicClick();
            }}
            disabled={loading || !voice.listenSupported}
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition ${micClass} disabled:cursor-not-allowed`}
            aria-label={
              voice.isActive
                ? "Spegni microfono"
                : voice.listenSupported
                  ? "Usa microfono"
                  : "Microfono non disponibile"
            }
            title={
              voice.isActive
                ? "Spegni microfono"
                : voice.listenSupported
                  ? "Usa microfono"
                  : "Il microfono non è disponibile su questo browser"
            }
          >
            <MicIcon />
          </button>

          <textarea
            ref={inputRef}
            value={input}
            onChange={(event) => {
              inputOriginRef.current = "text";
              setInstallHelpOpen(false);
              setInput(event.target.value);
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                void handleSend();
              }
            }}
            rows={1}
            placeholder="Scrivi a Nora…"
            className="min-h-11 max-h-28 flex-1 resize-none rounded-3xl bg-white px-4 py-3 text-[0.95rem] leading-5 text-[#172026] shadow-sm outline-none placeholder:text-[#6B7A80]"
          />

          <button
            type="button"
            onClick={() => {
              void handleSend();
            }}
            disabled={!canSend}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#2DD4BF] text-[#172026] shadow-sm transition active:scale-95 disabled:bg-[#D5DEE1] disabled:text-[#7B8A90]"
            aria-label="Invia"
          >
            <SendIcon />
          </button>
        </div>
      </section>
    </main>
  );
}
