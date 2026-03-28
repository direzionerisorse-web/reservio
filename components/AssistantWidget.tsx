// components/AssistantWidget.tsx
"use client";

import { useEffect, useRef, useState, useCallback, useMemo } from "react";
import type { KeyboardEventHandler } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { usePathname, useRouter } from "next/navigation";
import { useRestaurantStore } from "@/lib/store";
import {
  Bot,
  CircleHelp,
  Volume2,
  VolumeX,
  Mic,
  MicOff,
  Eraser,
  X,
  Plus,
  Play,
  Square,
  ClipboardList,
  FileStack,
  Boxes,
  Radar,
  CalendarDays,
  Clock3,
  Armchair,
  CheckSquare,
  ArrowRight,
  Sparkles,
  SendHorizonal,
  ChevronDown,
  ThumbsUp,
  ThumbsDown,
  RotateCcw,
  PanelRightClose,
  PanelRightOpen,
  ChevronsUpDown,
  Waves,
} from "lucide-react";

// ============================================
// TYPES
// ============================================

type SpeechRecognitionEvent = any;
type SpeechRecognition = any;

type FeedbackRating = -1 | 0 | 1;
type VoiceSessionStatus =
  | "idle"
  | "ready"
  | "listening"
  | "processing"
  | "autosending"
  | "error";
type InputOrigin = "text" | "voice";
type PanelWidthMode = "default" | "wide";
type QuickCategoryKey =
  | "reservations"
  | "service"
  | "control"
  | "staff"
  | "events";

type VoiceEngine = "browser" | "premium";
type VoiceTier = "fallback" | "premium";
type VoiceInputMode = "manual_text" | "wake_word_browser" | "premium_realtime";
type VoiceOutputMode = "muted" | "browser_tts" | "premium_tts";
type VoiceProfileId = "browser_italian_natural" | "wepax_premium_italian";

type VoiceRuntimeConfig = {
  tier: VoiceTier;
  engine: VoiceEngine;
  profileId: VoiceProfileId;
  profileLabel: string;
  providerLabel: string;
  inputMode: VoiceInputMode;
  outputMode: VoiceOutputMode;
  listenSupported: boolean;
  canUseWakeWord: boolean;
  canSpeakReplies: boolean;
  premiumAvailable: boolean;
  statusLabel: string;
};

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
  meta?: {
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

type AssistantApiResponse = {
  ok: boolean;
  answer: string;
  action?: AssistantAction;
  navigateTo?: string | null;
  meta?: {
    usedLLM?: boolean;
    usedRAG?: boolean;
    parsedIntent?: string;
    confidence?: number;
    latencyMs?: number;
  };
  error?: string;
};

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

type QuickAction = {
  label: string;
  to: string;
  hint: string;
  icon: any;
  category: QuickCategoryKey;
};

type QuickCommand = {
  label: string;
  cmd: string;
  preMessage: string;
  icon: any;
};

type AssistantAskEventDetail = {
  prompt: string;
  autoSend?: boolean;
  focus?: boolean;
  source?: "docs" | "sidebar" | "cockpit" | "unknown";
  open?: boolean;
  doc?: {
    id?: string | number;
    title?: string | null;
    section?: string | null;
    tags?: string[] | null;
    excerpt?: string | null;
  };
};

type AssistantUiContext = {
  pathname: string;
  pageKey: string;
  moduleKey: string;
  source: "widget" | "docs" | "sidebar" | "cockpit" | "unknown";
  inputMode: "text" | "voice";
  doc?: {
    id?: string | number;
    title?: string | null;
    section?: string | null;
    tags?: string[] | null;
    excerpt?: string | null;
  };
};

// ============================================
// HELPERS
// ============================================

function safeAskDetail(input: any): AssistantAskEventDetail | null {
  const d = input && typeof input === "object" ? input : null;
  if (!d) return null;

  const prompt = String((d as any).prompt ?? "").trim();
  if (!prompt) return null;

  const docIn =
    (d as any).doc && typeof (d as any).doc === "object"
      ? (d as any).doc
      : null;

  const clean: AssistantAskEventDetail = {
    prompt: prompt.slice(0, 2400),
    autoSend: Boolean((d as any).autoSend),
    focus:
      (d as any).focus === undefined ? true : Boolean((d as any).focus),
    open: (d as any).open === undefined ? true : Boolean((d as any).open),
    source: (d as any).source || "unknown",
    doc: docIn
      ? {
          id: docIn.id,
          title: docIn.title ? String(docIn.title).slice(0, 180) : null,
          section: docIn.section
            ? String(docIn.section).slice(0, 220)
            : null,
          tags: Array.isArray(docIn.tags)
            ? docIn.tags
                .map((x: any) => String(x || "").trim())
                .filter(Boolean)
                .slice(0, 12)
            : null,
          excerpt: docIn.excerpt
            ? String(docIn.excerpt).slice(0, 1800)
            : null,
        }
      : undefined,
  };

  return clean;
}

function buildPrefillFromAsk(d: AssistantAskEventDetail) {
  const bits: string[] = [];
  bits.push(d.prompt);

  if (d.doc) {
    const t = d.doc.title ? String(d.doc.title).trim() : "";
    const s = d.doc.section ? String(d.doc.section).trim() : "";
    const tags =
      Array.isArray(d.doc.tags) && d.doc.tags.length
        ? d.doc.tags.join(", ")
        : "";
    const ex = d.doc.excerpt ? String(d.doc.excerpt).trim() : "";

    const ctx: string[] = [];
    if (t) ctx.push(`Documento: ${t}`);
    if (s) ctx.push(`Sezione: ${s}`);
    if (tags) ctx.push(`Tag: ${tags}`);
    if (ex) ctx.push(`Estratto: ${ex}`);

    if (ctx.length) {
      bits.push("");
      bits.push("Contesto:");
      bits.push(ctx.map((x) => `• ${x}`).join("\n"));
    }
  }

  return bits.join("\n");
}

const WAKE_WORD = "wepax";
const VOICE_AUTO_SEND_DELAY_MS = 2000;
const PREMIUM_VOICE_AVAILABLE = false;

function getCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const m = document.cookie.match(new RegExp("(^| )" + name + "=([^;]+)"));
  return m ? decodeURIComponent(m[2]) : null;
}

function setCookie(name: string, value: string, days = 30) {
  if (typeof document === "undefined") return;
  const v = encodeURIComponent(value);
  const maxAge = days * 24 * 60 * 60;
  document.cookie = `${name}=${v}; Path=/; Max-Age=${maxAge}; SameSite=Lax`;
}

const ADMIN_DASH_CANONICAL = "/admin/admin-dashboard";
const ADMIN_DASH_LEGACY = "/admin-dashboard";

function canonicalizeAdminDashboardPath(to: string) {
  const t = (to || "").trim();
  if (!t) return t;

  if (t === ADMIN_DASH_LEGACY) return ADMIN_DASH_CANONICAL;
  if (t.startsWith(ADMIN_DASH_LEGACY + "/")) {
    return ADMIN_DASH_CANONICAL + t.slice(ADMIN_DASH_LEGACY.length);
  }

  return t;
}

function safeStr(x: any, fallback = "") {
  const s = String(x ?? "").trim();
  return s || fallback;
}

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return (
      window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false
    );
  } catch {
    return false;
  }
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

function transcriptHasWakeWord(input: string) {
  const t = normalizeSpeechText(input);
  return /\bwe\s*pax\b/.test(t);
}

function stripWakeWordFromTranscript(input: string) {
  return String(input || "")
    .replace(/\bwe\s*pax\b[\s,:;.\-–—]*/gi, "")
    .replace(/\s+/g, " ")
    .trim();
}

function cleanAssistantTextForDisplay(input: string) {
  return String(input || "")
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/__(.*?)__/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/(^|\n)-\s+/g, "$1• ")
    .replace(/(^|\n)\*\s+/g, "$1• ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function prepareAssistantTextForSpeech(input: string) {
  return String(input || "")
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/__(.*?)__/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/(^|\n)•\s+/g, "$1")
    .replace(/(^|\n)-\s+/g, "$1")
    .replace(/\bHACCP\b/g, "acca ci acca pi")
    .replace(/\s+/g, " ")
    .trim();
}

function buildVoiceRuntimeConfig(opts: {
  hasSpeechInput: boolean;
  voiceOutputEnabled: boolean;
  premiumAvailable?: boolean;
}): VoiceRuntimeConfig {
  const premiumAvailable = Boolean(opts.premiumAvailable);
  const hasSpeechInput = Boolean(opts.hasSpeechInput);
  const voiceOutputEnabled = Boolean(opts.voiceOutputEnabled);

  if (premiumAvailable) {
    return {
      tier: "premium",
      engine: "premium",
      profileId: "wepax_premium_italian",
      profileLabel: "WePax Premium Italia",
      providerLabel: "Voice premium",
      inputMode: "premium_realtime",
      outputMode: voiceOutputEnabled ? "premium_tts" : "muted",
      listenSupported: true,
      canUseWakeWord: true,
      canSpeakReplies: voiceOutputEnabled,
      premiumAvailable: true,
      statusLabel: voiceOutputEnabled
        ? "Voce premium attiva"
        : "Voce premium pronta",
    };
  }

  return {
    tier: "fallback",
    engine: "browser",
    profileId: "browser_italian_natural",
    profileLabel: "Fallback browser italiano",
    providerLabel: "Voice fallback browser",
    inputMode: hasSpeechInput ? "wake_word_browser" : "manual_text",
    outputMode: voiceOutputEnabled ? "browser_tts" : "muted",
    listenSupported: hasSpeechInput,
    canUseWakeWord: hasSpeechInput,
    canSpeakReplies: voiceOutputEnabled,
    premiumAvailable: false,
    statusLabel: voiceOutputEnabled
      ? "Fallback voce attivo"
      : "Fallback voce pronto",
  };
}

function isPathSelected(
  currentPath: string | null | undefined,
  targetPath: string,
): boolean {
  const current = canonicalizeAdminDashboardPath(String(currentPath || "").trim());
  const target = canonicalizeAdminDashboardPath(String(targetPath || "").trim());

  if (!current || !target) return false;
  if (current === target) return true;
  if (target !== "/" && current.startsWith(`${target}/`)) return true;

  return false;
}

function labelForSuggestedNav(target: string) {
  const t = safeStr(target, "").toLowerCase();

  if (t.includes("tables") || t.includes("tavol")) return "Vai ai tavoli";
  if (t.includes("calendar") || t.includes("calend")) return "Apri calendario";
  if (t.includes("haccp")) return "Vai a HACCP";
  if (t.includes("service/start")) return "Vai a Inizio servizio";
  if (t.includes("service/end")) return "Vai a Fine servizio";
  if (
    t.includes("prenot") ||
    t.includes("reservations") ||
    t.includes("booking")
  ) {
    return "Vai alle prenotazioni";
  }
  if (t.includes("analytics") || t.includes("analit") || t.includes("stat")) {
    return "Apri analisi";
  }
  if (
    t.includes("cockpit-live") ||
    t.includes("realtime") ||
    t.includes("live") ||
    t.includes("sala") ||
    t.includes("centro")
  ) {
    return "Apri Centro di controllo";
  }
  if (t.includes("director")) return "Vai al Direttore";
  if (t.includes("dashboard")) return "Vai alla dashboard";

  return "Vai alla schermata suggerita";
}

function deriveSuggestedTarget(msg: ChatMessage): string | null {
  const nav = safeStr(msg.navigateTo, "");
  if (nav) return nav;

  const a = msg.action;
  if (!a) return null;

  if (a.type === "navigate") return safeStr((a as any).target, "");
  if (a.type === "open_new_reservation") {
    return "/admin/reservations/manage";
  }
  if (a.type === "open_tables") return "/admin/tables/advanced-page";
  if (a.type === "open_calendar") return "/admin/calendar";
  if ((a as any).type === "open_analytics") return "/admin/analytics";

  return null;
}

function deriveModuleKey(pathname: string | null | undefined): string {
  const p = String(pathname || "").trim().toLowerCase();

  if (!p) return "unknown";
  if (
    p === "/admin" ||
    p === ADMIN_DASH_CANONICAL ||
    p === ADMIN_DASH_LEGACY
  ) {
    return "dashboard";
  }
  if (p.includes("/haccp")) return "haccp";
  if (p.includes("/service/start")) return "service_start";
  if (p.includes("/service/end")) return "service_end";
  if (p.includes("/service-orders")) return "service_orders";
  if (p.includes("/reorders")) return "reorders";
  if (p.includes("/ops/briefing")) return "ops_briefing";
  if (p.includes("/ops/debrief")) return "ops_debrief";
  if (p.includes("/cockpit-live")) return "cockpit_live";
  if (p.includes("/director")) return "director";
  if (p.includes("/events")) return "events";
  if (p.includes("/tables")) return "tables";
  if (p.includes("/calendar")) return "calendar";
  if (p.includes("/analytics")) return "analytics";
  if (p.includes("/realtime")) return "realtime";
  if (p.includes("/reservations/manage")) return "reservation_form";
  if (p.includes("/reservations")) return "reservations";
  if (p.includes("/prenotazioni")) return "prenotazioni";
  if (p.includes("/docs")) return "docs";
  if (p.includes("/staff")) return "staff";
  if (p.includes("/settings")) return "settings";
  if (p.includes("/checkin")) return "checkin";
  if (p.includes("/areas")) return "areas";

  return "admin";
}

function derivePageKey(pathname: string | null | undefined): string {
  const p = String(pathname || "").trim();
  if (!p) return "unknown";
  return (
    p
      .replace(/^\/+/, "")
      .replace(/[^\w/-]+/g, "_")
      .replace(/\//g, "__")
      .slice(0, 120) || "unknown"
  );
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
          excerpt: ctx.doc.excerpt
            ? String(ctx.doc.excerpt).slice(0, 1200)
            : null,
        }
      : undefined,
  };
}

function pickBestItalianVoice(
  voices: SpeechSynthesisVoice[],
): SpeechSynthesisVoice | null {
  if (!Array.isArray(voices) || !voices.length) return null;

  const italianVoices = voices.filter((v) => {
    const lang = String(v.lang || "").toLowerCase();
    const name = String(v.name || "").toLowerCase();
    return lang.startsWith("it") || name.includes("ital");
  });

  const pool = italianVoices.length ? italianVoices : voices;

  const feminineHints = [
    "elsa",
    "isabella",
    "federica",
    "giulia",
    "bianca",
    "alice",
    "sara",
    "sofia",
    "serena",
    "female",
    "woman",
    "girl",
  ];

  const masculineHints = ["luca", "cosimo", "male", "man", "boy"];

  const scored = pool
    .map((voice) => {
      const name = String(voice.name || "").toLowerCase();
      const lang = String(voice.lang || "").toLowerCase();

      let score = 0;
      if (lang.startsWith("it")) score += 10;
      if (voice.default) score += 4;
      if (name.includes("google")) score += 4;
      if (name.includes("microsoft")) score += 4;
      if (name.includes("natural")) score += 8;
      if (name.includes("neural")) score += 7;
      if (name.includes("online")) score += 3;
      if (name.includes("premium")) score += 4;
      if (name.includes("enhanced")) score += 3;
      if (feminineHints.some((hint) => name.includes(hint))) score += 7;
      if (masculineHints.some((hint) => name.includes(hint))) score -= 2;

      return { voice, score };
    })
    .sort((a, b) => b.score - a.score);

  return scored[0]?.voice || null;
}

function isBadAssistantAnswer(
  answer: string,
  moduleKey: string,
  userMessage: string,
) {
  const a = String(answer || "").toLowerCase().trim();
  const m = String(moduleKey || "").toLowerCase().trim();
  const q = String(userMessage || "").toLowerCase().trim();

  if (!a) return true;

  const genericFailureHints = [
    "c'è stato un problema nel contattare il server ai",
    "posso comunque aiutarti con le funzioni base e i comandi rapidi",
    "non riesco a rispondere ora",
    "riprova tra poco",
  ];

  if (genericFailureHints.some((x) => a.includes(x))) return true;

  if (m === "haccp") {
    const bookingLeak =
      a.includes("per completare la prenotazione") ||
      a.includes("mi mancano: ora, nome, telefono") ||
      a.includes("nuova prenotazione");
    if (bookingLeak) return true;

    const askedAboutPage =
      q.includes("in questa pagina") ||
      q.includes("in questa schermata") ||
      q.includes("che sto guardando");

    const haccpGeneralTheory =
      a.includes("hazard analysis") ||
      a.includes("critical control points") ||
      a.includes("sette principi");

    if (askedAboutPage && haccpGeneralTheory) return true;
  }

  return false;
}

function buildContextAwareFallback(
  userMessage: string,
  uiContext: AssistantUiContext,
): string {
  const q = String(userMessage || "").trim().toLowerCase();
  const moduleKey = String(uiContext.moduleKey || "").trim().toLowerCase();
  const pathname = String(uiContext.pathname || "").trim();

  if (moduleKey === "haccp" || pathname.includes("/admin/haccp")) {
    if (
      q.includes("manca") ||
      q.includes("mancanti") ||
      q.includes("cosa manca")
    ) {
      return [
        "Ti aiuto con la pagina HACCP aperta.",
        "",
        "1. Guarda prima il riquadro Mancanti.",
        "2. Controlla poi il percorso HACCP per vedere le fasi incomplete.",
        "3. Apri la fase attiva per capire subito dove intervenire.",
      ].join("\n");
    }

    if (
      q.includes("fuori range") ||
      q.includes("asset fuori range") ||
      q.includes("temperature")
    ) {
      return [
        "Ti guido sulla schermata HACCP aperta.",
        "",
        "1. Vai alla fase Temperature.",
        "2. Controlla il riepilogo del giorno.",
        "3. Usa stato rapido e asset attivi per vedere dove serve intervento.",
      ].join("\n");
    }

    if (q.includes("fase attiva") || q.includes("1/7")) {
      return [
        "In questa pagina Fase attiva 1/7 indica che sei nella prima fase del percorso HACCP del giorno.",
        "",
        "1. Il contatore ti mostra il punto del flusso.",
        "2. In questo momento sei nella fase iniziale del percorso.",
        "3. Le fasi successive si completano una alla volta.",
      ].join("\n");
    }

    return [
      "Ti aiuto con la pagina HACCP aperta.",
      "",
      "1. Parti dal quadro del giorno.",
      "2. Guarda registrazioni, mancanti e fase attiva.",
      "3. Entra nella fase che richiede attenzione.",
    ].join("\n");
  }

  if (moduleKey === "service_start") {
    return [
      "Sei nella pagina di Inizio servizio.",
      "",
      "1. Controlla il carico della giornata.",
      "2. Verifica squadra, tavoli e controlli collegati.",
      "3. Apri i blocchi operativi uno alla volta.",
    ].join("\n");
  }

  if (moduleKey === "service_end") {
    return [
      "Sei nella pagina di Fine servizio.",
      "",
      "1. Controlla cosa resta aperto.",
      "2. Chiudi note, consegne e controlli residui.",
      "3. Lascia il turno pulito per il passaggio successivo.",
    ].join("\n");
  }

  if (moduleKey === "tables") {
    return [
      "Sei nella gestione tavoli.",
      "",
      "1. Guarda l’area selezionata.",
      "2. Controlla tavoli liberi, occupati e in arrivo.",
      "3. Apri il tavolo che ti interessa.",
    ].join("\n");
  }

  return [
    "Ti aiuto con la schermata aperta.",
    "",
    `• modulo: ${uiContext.moduleKey || "corrente"}`,
    `• percorso: ${uiContext.pathname || "non disponibile"}`,
    "",
    "Fai una domanda diretta sul punto che vuoi controllare e ti guido subito.",
  ].join("\n");
}

const WELCOME_MESSAGE: ChatMessage = {
  id: "welcome",
  role: "assistant",
  kind: "welcome",
  content: [
    "Benvenuto. Io sono WePax, il tuo supporto operativo.",
    "",
    "Ti aiuto a leggere la giornata, trovare il flusso giusto e capire dove intervenire prima.",
    "",
    "Prova da qui:",
    "• Oggi → riepilogo operativo della giornata",
    "• Arrivi nei prossimi 30 minuti → clienti in ingresso a breve",
    "• Come siamo messi in sala adesso → fotografia del servizio",
    "• Cosa manca oggi in HACCP → lettura rapida della schermata HACCP",
    "",
    "Puoi scrivere oppure usare il microfono. Io lavoro sulla pagina che hai aperto.",
  ].join("\n"),
  timestamp: 0,
};

const HELP_MESSAGE: ChatMessage = {
  id: "help",
  role: "assistant",
  kind: "help",
  content: [
    "Puoi chiedermi cose come queste:",
    "",
    '• "fammi il riepilogo operativo di oggi"',
    '• "ho arrivi nei prossimi 30 minuti?"',
    '• "come siamo messi in sala adesso?"',
    '• "cosa manca oggi in HACCP?"',
    '• "aprimi inizio servizio"',
    '• "portami al Centro di controllo"',
  ].join("\n"),
  timestamp: 0,
};

const QUICK_ACTIONS: QuickAction[] = [
  {
    label: "Nuova prenotazione",
    to: "/admin/reservations/manage",
    hint: "Apri il form prenotazione",
    icon: Plus,
    category: "reservations",
  },
  {
    label: "Calendario",
    to: "/admin/calendar",
    hint: "Apri calendario",
    icon: CalendarDays,
    category: "reservations",
  },
  {
    label: "Check-in",
    to: "/admin/checkin",
    hint: "Apri il check-in",
    icon: CheckSquare,
    category: "reservations",
  },
  {
    label: "Gestione tavoli",
    to: "/admin/tables/advanced-page",
    hint: "Apri gestione tavoli",
    icon: Armchair,
    category: "reservations",
  },
  {
    label: "Inizio servizio",
    to: "/admin/service/start",
    hint: "Apri la pagina di avvio servizio",
    icon: Play,
    category: "service",
  },
  {
    label: "Fine servizio",
    to: "/admin/service/end",
    hint: "Apri la chiusura servizio",
    icon: Square,
    category: "service",
  },
  {
    label: "Briefing",
    to: "/admin/ops/briefing",
    hint: "Apri briefing operativo",
    icon: ClipboardList,
    category: "service",
  },
  {
    label: "Debrief",
    to: "/admin/ops/debrief",
    hint: "Apri debrief operativo",
    icon: FileStack,
    category: "service",
  },
  {
    label: "Centro di controllo",
    to: "/admin/cockpit-live",
    hint: "Apri il Centro di controllo",
    icon: Radar,
    category: "control",
  },
  {
    label: "Ordini servizio",
    to: "/admin/service-orders",
    hint: "Apri ordini di servizio",
    icon: Boxes,
    category: "control",
  },
  {
    label: "Manuale",
    to: "/admin/docs",
    hint: "Apri il manuale operativo",
    icon: FileStack,
    category: "control",
  },
  {
    label: "Staff hub",
    to: "/admin/staff",
    hint: "Apri la sezione staff",
    icon: Boxes,
    category: "staff",
  },
  {
    label: "Turni",
    to: "/admin/staff/schedule",
    hint: "Apri turni e presenza",
    icon: Clock3,
    category: "staff",
  },
  {
    label: "Eventi",
    to: "/admin/events",
    hint: "Apri eventi e preventivi",
    icon: Sparkles,
    category: "events",
  },
  {
    label: "Schede evento",
    to: "/admin/events/manage",
    hint: "Apri le schede evento",
    icon: ClipboardList,
    category: "events",
  },
];

const QUICK_COMMANDS: QuickCommand[] = [
  {
    label: "Oggi",
    cmd: "Fammi un riepilogo operativo di oggi: prenotazioni, arrivi, criticità e checklist finale.",
    preMessage: "Ti preparo il riepilogo operativo di oggi…",
    icon: CalendarDays,
  },
  {
    label: "Arrivi 30m",
    cmd: "Ho arrivi nei prossimi 30 minuti? Dammi una lista breve con orario, nome, pax e note.",
    preMessage: "Controllo i prossimi arrivi…",
    icon: Clock3,
  },
  {
    label: "Sala adesso",
    cmd: "Dammi una fotografia della sala adesso: tempi, code, punti critici e azioni consigliate.",
    preMessage: "Ti preparo la fotografia della sala…",
    icon: Radar,
  },
  {
    label: "Checklist",
    cmd: "Fammi una checklist semplice (prima, durante, dopo) per gestire il servizio senza dimenticare nulla.",
    preMessage: "Ti preparo una checklist operativa semplice…",
    icon: CheckSquare,
  },
];

const generateId = () =>
  `msg_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;

type HeaderButton = {
  title: string;
  onClick: () => void;
  active?: boolean;
  icon: any;
};

function moduleAccent(moduleKey: string) {
  const k = String(moduleKey || "").toLowerCase();
  if (k === "haccp") {
    return {
      ring: "from-emerald-400/25 via-cyan-400/10 to-sky-400/20",
      badge: "text-emerald-200 border-emerald-400/25 bg-emerald-400/10",
    };
  }
  if (k === "service_start") {
    return {
      ring: "from-sky-400/25 via-cyan-400/10 to-indigo-400/20",
      badge: "text-sky-200 border-sky-400/25 bg-sky-400/10",
    };
  }
  if (k === "service_end") {
    return {
      ring: "from-amber-400/20 via-orange-400/10 to-rose-400/20",
      badge: "text-amber-200 border-amber-400/25 bg-amber-400/10",
    };
  }
  return {
    ring: "from-cyan-400/20 via-sky-400/10 to-violet-400/20",
    badge: "text-cyan-200 border-cyan-400/25 bg-cyan-400/10",
  };
}

function moduleLabel(moduleKey: string) {
  const k = String(moduleKey || "").toLowerCase();
  switch (k) {
    case "cockpit_live":
      return "Centro di controllo";
    case "service_start":
      return "Inizio servizio";
    case "service_end":
      return "Fine servizio";
    case "reservation_form":
      return "Nuova prenotazione";
    case "reservations":
    case "prenotazioni":
      return "Prenotazioni";
    case "haccp":
      return "HACCP";
    case "ops_briefing":
      return "Briefing";
    case "ops_debrief":
      return "Debrief";
    case "service_orders":
      return "Ordini di servizio";
    case "tables":
      return "Gestione tavoli";
    case "calendar":
      return "Calendario";
    case "director":
      return "Direttore";
    case "docs":
      return "Manuale";
    case "dashboard":
      return "Dashboard";
    case "staff":
      return "Staff";
    case "events":
      return "Eventi";
    case "checkin":
      return "Check-in";
    default:
      return "Modulo attivo";
  }
}

function quickCategoryLabel(key: QuickCategoryKey) {
  switch (key) {
    case "reservations":
      return "Prenotazioni";
    case "service":
      return "Servizio";
    case "control":
      return "Controllo";
    case "staff":
      return "Staff";
    case "events":
      return "Eventi";
    default:
      return "";
  }
}

export default function AssistantWidget() {
  const pathname = usePathname();
  const router = useRouter();

  const restaurantIdFromStore = useRestaurantStore((s: any) => {
    return (s?.restaurantId ||
      s?.restaurant_id ||
      s?.selectedRestaurantId ||
      s?.selectedRestaurant?.id ||
      null) as string | null;
  });

  const restaurantId = useMemo(() => {
    return (
      restaurantIdFromStore ||
      getCookie("active-restaurant-id") ||
      getCookie("restaurant_id") ||
      null
    );
  }, [restaurantIdFromStore]);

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
      localStorage.setItem("wepax_restaurant_id", rid);
      localStorage.setItem("restaurantId", rid);
      localStorage.setItem("tenantId", rid);
      localStorage.setItem("restaurant_id", rid);
      localStorage.setItem("active-restaurant-id", rid);
    } catch {
      //
    }
  }, [restaurantId]);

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
  const accent = useMemo(() => moduleAccent(currentModuleKey), [currentModuleKey]);

  const [open, setOpen] = useState(false);
  const [widthMode, setWidthMode] = useState<PanelWidthMode>("default");
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    { ...WELCOME_MESSAGE, timestamp: Date.now() },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeQuickCategory, setActiveQuickCategory] =
    useState<QuickCategoryKey>("service");
  const [lastQuickActionTo, setLastQuickActionTo] = useState<string | null>(null);
  const [lastQuickCommandCmd, setLastQuickCommandCmd] = useState<string | null>(null);

  const [hasSpeechInput, setHasSpeechInput] = useState(false);
  const [voiceOutputEnabled, setVoiceOutputEnabled] = useState(false);
  const [autoListen, setAutoListen] = useState(false);
  const [voiceSessionStatus, setVoiceSessionStatus] =
    useState<VoiceSessionStatus>("idle");
  const [voiceSessionActive, setVoiceSessionActive] = useState(false);

  const [feedbackByMsgId, setFeedbackByMsgId] = useState<
    Record<string, FeedbackRating>
  >({});

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const recognitionRef = useRef<SpeechRecognition | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const autoListenRef = useRef(false);
  const loadingRef = useRef(false);
  const lastVoiceTranscriptRef = useRef<string>("");
  const lastVoiceTranscriptAtRef = useRef<number>(0);
  const voiceSessionActiveRef = useRef(false);
  const voiceDraftRef = useRef("");
  const inputValueRef = useRef("");
  const autoSendTimerRef = useRef<number | null>(null);
  const inputOriginRef = useRef<InputOrigin>("text");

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
    loadingRef.current = loading;
  }, [loading]);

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

  const voiceRuntime = useMemo<VoiceRuntimeConfig>(() => {
    return buildVoiceRuntimeConfig({
      hasSpeechInput,
      voiceOutputEnabled,
      premiumAvailable: PREMIUM_VOICE_AVAILABLE,
    });
  }, [hasSpeechInput, voiceOutputEnabled]);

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
  }, [open, widthMode, isAtBottom, scrollToBottom]);

  const navigate = useCallback(
    (to: string, replace?: boolean) => {
      const targetRaw = (to || "").trim();
      if (!targetRaw) return;

      const target = canonicalizeAdminDashboardPath(targetRaw);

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
    [router],
  );

  const navigationRules = useMemo(
    () =>
      [
        {
          keys: [
            "vai a prenotazioni",
            "prenotazioni",
            "gestione prenotazioni",
          ],
          to: "/admin/prenotazioni",
        },
        {
          keys: [
            "nuova prenotazione",
            "apri nuova prenotazione",
            "crea prenotazione",
          ],
          to: "/admin/reservations/manage",
        },
        { keys: ["vai al calendario", "calendario"], to: "/admin/calendar" },
        {
          keys: ["vai a tavoli", "gestione tavoli", "tavoli", "tavolo"],
          to: "/admin/tables/advanced-page",
        },
        { keys: ["vai a clienti", "clienti"], to: "/admin/customers" },
        {
          keys: [
            "vai a realtime",
            "real time",
            "realtime",
            "situazione sala",
            "sala adesso",
            "centro di controllo",
          ],
          to: "/admin/cockpit-live",
        },
        { keys: ["analisi", "analytics", "statistiche"], to: "/admin/analytics" },
        { keys: ["dashboard", "vai a dashboard"], to: ADMIN_DASH_CANONICAL },
      ] as const,
    [],
  );

  const speakIfEnabled = useCallback(
    (text: string) => {
      if (typeof window === "undefined") return;
      if (voiceRuntime.outputMode !== "browser_tts") return;

      const synth = window.speechSynthesis;
      if (!synth) return;

      synth.cancel();

      const preparedText = prepareAssistantTextForSpeech(text);
      if (!preparedText) return;

      const u = new SpeechSynthesisUtterance(preparedText);
      const bestVoice = pickBestItalianVoice(synth.getVoices());
      if (bestVoice) u.voice = bestVoice;
      u.lang = bestVoice?.lang || "it-IT";
      u.rate = 0.94;
      u.pitch = 1.08;
      u.volume = 1;
      synth.speak(u);
    },
    [voiceRuntime.outputMode],
  );

  useEffect(() => {
    if (typeof window === "undefined") return;
    const synth = window.speechSynthesis;
    if (!synth) return;

    const warmVoices = () => {
      try {
        synth.getVoices();
      } catch {
        //
      }
    };

    warmVoices();
    synth.onvoiceschanged = warmVoices;

    return () => {
      synth.onvoiceschanged = null;
    };
  }, []);

  const stopVoice = useCallback(() => {
    if (typeof window === "undefined") return;
    const synth = window.speechSynthesis;
    if (synth) synth.cancel();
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

      clearVoiceAutoSendTimer();

      try {
        abortControllerRef.current?.abort?.();
      } catch {
        //
      }

      justSentRef.current = true;

      const lower = trimmed.toLowerCase();
      for (const rule of navigationRules) {
        if (rule.keys.some((k) => lower.includes(k))) {
          navigate(rule.to);

          const aiMsg: ChatMessage = {
            id: generateId(),
            role: "assistant",
            kind: "normal",
            content: "Va bene, ti accompagno lì adesso.",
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

          speakIfEnabled(aiMsg.content);
          setInput("");
          inputValueRef.current = "";
          voiceDraftRef.current = "";
          inputOriginRef.current = "text";
          setVoiceSessionActive(false);
          setVoiceSessionStatus(autoListenRef.current ? "ready" : "idle");
          return;
        }
      }

      if (!restaurantId) {
        const warn =
          "Per usare l’assistente serve prima selezionare un ristorante.";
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
        speakIfEnabled(warn);
        setInput("");
        inputValueRef.current = "";
        voiceDraftRef.current = "";
        inputOriginRef.current = "text";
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
              autoSendWhatsApp: true,
              includeOperationalContext: true,
              restaurantId: rid,
              tenantId: rid,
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

        let aiContent =
          data?.answer?.trim() ||
          "Non ho una risposta pronta. Riprova tra pochi secondi.";

        if (isBadAssistantAnswer(aiContent, uiContext.moduleKey, trimmed)) {
          const docsAnswer = await tryAskDocsFallback();
          if (docsAnswer) {
            aiContent = docsAnswer;
          }
        }

        replaceAssistantPlaceholder(aiContent, {
          action: data.action,
          navigateTo: data.navigateTo ?? null,
          meta: data.meta,
        });

        speakIfEnabled(aiContent);
        await logInteraction(trimmed, aiContent);

        if (
          data?.navigateTo &&
          !isBadAssistantAnswer(aiContent, uiContext.moduleKey, trimmed)
        ) {
          navigate(data.navigateTo);
        }

        if (
          data?.action &&
          !isBadAssistantAnswer(aiContent, uiContext.moduleKey, trimmed)
        ) {
          const action = data.action;
          if (action.type === "navigate" && (action as any).target) {
            navigate((action as any).target);
          }
          if (action.type === "open_new_reservation") {
            navigate("/admin/reservations/manage");
          }
          if (action.type === "open_tables") {
            navigate("/admin/tables/advanced-page");
          }
          if (action.type === "open_calendar") navigate("/admin/calendar");
          if (
            action.type === "inject_notification" &&
            typeof window !== "undefined"
          ) {
            window.dispatchEvent(
              new CustomEvent("reservio:notify", {
                detail: {
                  level: (action as any).level,
                  message: (action as any).message,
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

        setError(
          docsAnswer
            ? null
            : "Sto usando una guida rapida basata sulla schermata aperta.",
        );

        replaceAssistantPlaceholder(errorMsg);
        speakIfEnabled(errorMsg);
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
      navigationRules,
      navigate,
      speakIfEnabled,
      logInteraction,
      pathname,
      focusInput,
      clearVoiceAutoSendTimer,
      voiceSessionStatus,
    ],
  );

  const commitVoiceAutoSend = useCallback(async () => {
    const draft = String(voiceDraftRef.current || inputValueRef.current || "").trim();
    if (!draft || loadingRef.current) return;
    if (inputOriginRef.current !== "voice") return;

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

    const draft = String(voiceDraftRef.current || inputValueRef.current || "").trim();
    if (!draft) return;

    autoSendTimerRef.current = window.setTimeout(() => {
      void commitVoiceAutoSend();
    }, VOICE_AUTO_SEND_DELAY_MS);
  }, [clearVoiceAutoSendTimer, commitVoiceAutoSend]);

  const applyVoiceTranscript = useCallback(
    (transcriptRaw: string, isFinal: boolean) => {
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
    if (!isAdminRoute) return;
    if (typeof window === "undefined") return;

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
      if (autoListenRef.current && !loadingRef.current) {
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
        prev === "error" ? prev : "idle",
      );
    };

    recognition.onerror = (e: any) => {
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
        recognition.stop?.();
      } catch {
        //
      }
    };
  }, [isAdminRoute, clearVoiceAutoSendTimer]);

  const toggleListen = useCallback(() => {
    if (!voiceRuntime.listenSupported || !recognitionRef.current) return;
    const recognition = recognitionRef.current;

    if (autoListen) {
      clearVoiceAutoSendTimer();
      setAutoListen(false);
      setVoiceSessionActive(false);
      setVoiceSessionStatus("idle");
      inputOriginRef.current = "text";
      try {
        recognition.stop();
      } catch {
        //
      }
      return;
    }

    setError(null);
    setVoiceSessionActive(false);
    setVoiceSessionStatus("ready");
    setAutoListen(true);

    recognition.onresult = (e: SpeechRecognitionEvent) => {
      if (loadingRef.current) return;

      let finalText = "";
      let interimText = "";

      for (let i = 0; i < (e?.results?.length || 0); i += 1) {
        const part = String(e?.results?.[i]?.[0]?.transcript || "").trim();
        if (!part) continue;

        if (e?.results?.[i]?.isFinal) finalText += `${part} `;
        else interimText += `${part} `;
      }

      const liveText = `${finalText}${interimText}`.trim();
      if (liveText) {
        applyVoiceTranscript(liveText, finalText.trim().length > 0);
      }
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
  }, [autoListen, voiceRuntime.listenSupported, applyVoiceTranscript, clearVoiceAutoSendTimer]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    function onAsk(ev: Event) {
      const ce = ev as CustomEvent;
      const detail = safeAskDetail((ce as any)?.detail);
      if (!detail) return;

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
    }

    function onOpen(ev: Event) {
      const ce = ev as CustomEvent;
      const prefill = String((ce as any)?.detail?.prefill ?? "").trim();
      if (!prefill) return;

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
    }

    window.addEventListener("wepax:assistant:ask", onAsk as any);
    window.addEventListener("reservio:assistant:ask", onAsk as any);
    window.addEventListener("wepax:assistant:open", onOpen as any);
    window.addEventListener("reservio:assistant:open", onOpen as any);

    return () => {
      window.removeEventListener("wepax:assistant:ask", onAsk as any);
      window.removeEventListener("reservio:assistant:ask", onAsk as any);
      window.removeEventListener("wepax:assistant:open", onOpen as any);
      window.removeEventListener("reservio:assistant:open", onOpen as any);
    };
  }, [sendMessage]);

  useEffect(() => {
    return () => {
      clearVoiceAutoSendTimer();
    };
  }, [clearVoiceAutoSendTimer]);

  const toggleVoiceOutput = () => {
    setVoiceOutputEnabled((prev: boolean) => {
      const next = !prev;
      if (!next) stopVoice();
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

  const handleKeyDown: KeyboardEventHandler<HTMLTextAreaElement> = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void handleSend();
    }
  };

  const handleClear = () => {
    stopVoice();
    clearVoiceAutoSendTimer();
    pendingAskContextRef.current = null;
    sendInputModeRef.current = "text";
    inputOriginRef.current = "text";
    lastVoiceTranscriptRef.current = "";
    lastVoiceTranscriptAtRef.current = 0;
    voiceDraftRef.current = "";
    inputValueRef.current = "";
    setAutoListen(false);
    setVoiceSessionActive(false);
    setVoiceSessionStatus("idle");
    try {
      recognitionRef.current?.stop?.();
    } catch {
      //
    }
    setInput("");
    setMessages([{ ...WELCOME_MESSAGE, timestamp: Date.now() }]);
    setError(null);
    setFeedbackByMsgId({});
    setUnseenCount(0);
    setLastQuickCommandCmd(null);
  };

  const showHelp = () => {
    const hasHelp = messages.some((m) => m.kind === "help");
    if (!hasHelp) {
      setMessages((prev) => [...prev, { ...HELP_MESSAGE, timestamp: Date.now() }]);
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
      content: `Va bene, apro ${action.label}.`,
      timestamp: Date.now(),
      navigateTo: action.to,
    };

    setMessages((prev) => [...prev, msg]);
    speakIfEnabled(msg.content);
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
    speakIfEnabled(pre.content);
    void sendMessage(qc.cmd);
  };

  const headerButtons: HeaderButton[] = [
    { icon: CircleHelp, title: "Esempi", onClick: showHelp, active: false },
    {
      icon: voiceOutputEnabled ? Volume2 : VolumeX,
      title: voiceOutputEnabled
        ? "Risposte vocali attive"
        : "Attiva risposte vocali",
      onClick: toggleVoiceOutput,
      active: voiceOutputEnabled,
    },
    {
      icon: autoListen ? Mic : MicOff,
      title: autoListen ? "Ascolto vocale attivo" : "Attiva ascolto vocale",
      onClick: toggleListen,
      active: autoListen,
    },
    {
      icon: widthMode === "wide" ? PanelRightClose : PanelRightOpen,
      title: widthMode === "wide" ? "Riduci pannello" : "Allarga pannello",
      onClick: () =>
        setWidthMode((prev) => (prev === "wide" ? "default" : "wide")),
      active: widthMode === "wide",
    },
    { icon: Eraser, title: "Pulisci", onClick: handleClear, active: false },
    {
      icon: X,
      title: "Chiudi",
      onClick: () => {
        stopVoice();
        clearVoiceAutoSendTimer();
        pendingAskContextRef.current = null;
        sendInputModeRef.current = "text";
        inputOriginRef.current = "text";
        lastVoiceTranscriptRef.current = "";
        lastVoiceTranscriptAtRef.current = 0;
        voiceDraftRef.current = "";
        inputValueRef.current = "";
        setAutoListen(false);
        setVoiceSessionActive(false);
        setVoiceSessionStatus("idle");
        try {
          recognitionRef.current?.stop?.();
        } catch {
          //
        }
        setOpen(false);
      },
      active: false,
    },
  ];

  const panelWidthClass = widthMode === "wide" ? "w-[900px]" : "w-[720px]";

  const voiceUi = useMemo(() => {
    if (!voiceRuntime.listenSupported) {
      return {
        label: "Solo testo operativo",
        shortLabel: "Solo testo",
        hint: "In questo browser la voce premium non è ancora attiva e il fallback vocale non è disponibile.",
        providerHint: voiceRuntime.providerLabel,
        profileHint: voiceRuntime.profileLabel,
        dotClass: "bg-white/35",
        pillClass: "border-white/10 bg-white/[0.05] text-white/62",
        footerBadgeClass: "border-white/10 bg-white/[0.05] text-white/72",
      };
    }

    if (voiceSessionStatus === "error") {
      return {
        label: "Microfono da controllare",
        shortLabel: "Controllo microfono",
        hint: "Verifica i permessi del browser o la disponibilità del microfono.",
        providerHint: voiceRuntime.providerLabel,
        profileHint: voiceRuntime.profileLabel,
        dotClass:
          "bg-rose-400 shadow-[0_0_14px_rgba(244,63,94,0.6)]",
        pillClass:
          "border-rose-300/18 bg-rose-400/10 text-rose-100",
        footerBadgeClass:
          "border-rose-300/18 bg-rose-400/10 text-rose-100",
      };
    }

    if (voiceSessionStatus === "processing") {
      return {
        label: "Sto preparando la risposta",
        shortLabel: "Risposta in arrivo",
        hint: "Sto leggendo la richiesta e costruendo una risposta sulla schermata attiva.",
        providerHint: voiceRuntime.providerLabel,
        profileHint: voiceRuntime.profileLabel,
        dotClass:
          "bg-violet-300 shadow-[0_0_14px_rgba(196,181,253,0.55)]",
        pillClass:
          "border-violet-300/18 bg-violet-400/10 text-violet-100",
        footerBadgeClass:
          "border-violet-300/18 bg-violet-400/10 text-violet-100",
      };
    }

    if (voiceSessionStatus === "autosending") {
      return {
        label: "Invio della richiesta",
        shortLabel: "Invio in corso",
        hint: "Ho raccolto il comando. Lo sto inviando adesso.",
        providerHint: voiceRuntime.providerLabel,
        profileHint: voiceRuntime.profileLabel,
        dotClass:
          "bg-emerald-400 shadow-[0_0_14px_rgba(52,211,153,0.75)]",
        pillClass:
          "border-emerald-300/18 bg-emerald-400/10 text-emerald-100",
        footerBadgeClass:
          "border-emerald-300/18 bg-emerald-400/10 text-emerald-100",
      };
    }

    if (voiceSessionStatus === "listening" || voiceSessionActive) {
      return {
        label: "Ti sto ascoltando",
        shortLabel: "In ascolto",
        hint: "Parla con calma. Quando ti fermi, preparo l’invio in automatico.",
        providerHint: voiceRuntime.providerLabel,
        profileHint: voiceRuntime.profileLabel,
        dotClass:
          "bg-emerald-400 shadow-[0_0_14px_rgba(52,211,153,0.75)]",
        pillClass:
          "border-emerald-300/18 bg-emerald-400/10 text-emerald-100",
        footerBadgeClass:
          "border-emerald-300/18 bg-emerald-400/10 text-emerald-100",
      };
    }

    if (autoListen) {
      return {
        label: voiceRuntime.premiumAvailable
          ? "Voice premium pronta"
          : "Fallback voce pronto",
        shortLabel: voiceRuntime.premiumAvailable
          ? "Premium pronta"
          : "Fallback pronto",
        hint: voiceRuntime.canUseWakeWord
          ? `Di' “${WAKE_WORD}” e poi la richiesta. Ti seguo direttamente sulla pagina aperta.`
          : "La modalità voce è pronta appena il motore sarà disponibile.",
        providerHint: voiceRuntime.providerLabel,
        profileHint: voiceRuntime.profileLabel,
        dotClass:
          "bg-cyan-300 shadow-[0_0_14px_rgba(103,232,249,0.45)]",
        pillClass:
          "border-cyan-300/18 bg-cyan-400/10 text-cyan-100",
        footerBadgeClass:
          "border-cyan-300/18 bg-cyan-400/10 text-cyan-100",
      };
    }

    return {
      label: "Voce pronta",
      shortLabel: voiceRuntime.premiumAvailable ? "Premium pronta" : "Voce pronta",
      hint: voiceRuntime.premiumAvailable
        ? "Architettura premium pronta. In questo step resta attivo il fallback corrente dove disponibile."
        : "Fallback browser disponibile. Struttura premium pronta per il prossimo step.",
      providerHint: voiceRuntime.providerLabel,
      profileHint: voiceRuntime.profileLabel,
      dotClass: "bg-white/45",
      pillClass: "border-white/10 bg-white/[0.05] text-white/72",
      footerBadgeClass: "border-white/10 bg-white/[0.05] text-white/72",
    };
  }, [voiceRuntime, voiceSessionStatus, voiceSessionActive, autoListen]);

  if (!isAdminRoute) return null;

  return (
    <>
      {!open && (
        <div className="fixed bottom-6 right-6 z-[9999]">
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label="Apri assistente"
            className={`group relative flex items-center gap-3 rounded-full border px-4 py-3 text-[14px] font-semibold transition-all backdrop-blur-xl
              ${
                restaurantId
                  ? "border-white/14 bg-white/10 text-white shadow-[0_18px_60px_rgba(0,0,0,0.45)] hover:bg-white/14"
                  : "border-white/10 bg-white/5 text-white/70"
              }
            `}
            title={
              restaurantId
                ? "Apri assistente"
                : "Seleziona un ristorante per iniziare"
            }
          >
            <span className="absolute inset-0 rounded-full bg-[radial-gradient(circle_at_20%_20%,rgba(56,189,248,0.22),transparent_45%),radial-gradient(circle_at_80%_80%,rgba(139,92,246,0.18),transparent_40%)] pointer-events-none" />
            <span className="relative flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-black/35 shadow-[0_0_24px_rgba(56,189,248,0.22)]">
              <Bot className="h-4.5 w-4.5 text-cyan-200" />
            </span>
            <span className="relative flex flex-col items-start leading-tight">
              <span className="text-[13px] font-semibold">WePax</span>
              <span className="text-[11px] text-white/58">Supporto operativo</span>
            </span>
            {restaurantId && (
              <span className="relative h-2.5 w-2.5 rounded-full bg-emerald-400 shadow-[0_0_14px_rgba(52,211,153,0.7)]" />
            )}
          </button>
        </div>
      )}

      <AnimatePresence>
        {open && (
          <motion.div
            className="fixed right-5 bottom-5 z-[9999] flex justify-end"
            initial={{ opacity: 0, scale: 0.97, x: 18, y: 16 }}
            animate={{ opacity: 1, scale: 1, x: 0, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, x: 18, y: 16 }}
            transition={{ type: "spring", stiffness: 250, damping: 24 }}
          >
            <div
              className={`relative ${panelWidthClass} max-w-[96vw] h-[90vh] overflow-hidden rounded-[26px] border border-white/12 bg-[linear-gradient(180deg,rgba(8,13,28,0.98)_0%,rgba(4,8,20,0.99)_52%,rgba(3,6,16,1)_100%)] text-slate-50 shadow-[0_30px_120px_rgba(0,0,0,0.62)] backdrop-blur-2xl flex flex-col`}
            >
              <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(56,189,248,0.14),transparent_28%),radial-gradient(circle_at_top_right,rgba(99,102,241,0.12),transparent_26%),radial-gradient(circle_at_bottom_right,rgba(16,185,129,0.08),transparent_24%)]" />
              <div className={`pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-r ${accent.ring}`} />

              <header className="relative flex items-start justify-between border-b border-white/10 bg-white/[0.04] px-4 py-3">
                <div className="flex min-w-0 items-center gap-2.5">
                  <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-white/12 bg-white/[0.06] shadow-[0_0_28px_rgba(56,189,248,0.12)]">
                    <Bot className="h-4.5 w-4.5 text-cyan-200" />
                    <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-emerald-400 shadow-[0_0_14px_rgba(52,211,153,0.75)]" />
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h2 className="truncate text-[15px] font-semibold tracking-[0.01em] text-white">
                        WePax Assistant
                      </h2>
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-medium ${voiceUi.pillClass}`}
                      >
                        <span className={`h-1.5 w-1.5 rounded-full ${voiceUi.dotClass}`} />
                        <span>{voiceUi.shortLabel}</span>
                      </span>
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] text-white/62">
                        <Waves className="h-3 w-3" />
                        <span>{voiceRuntime.providerLabel}</span>
                      </span>
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-white/62">
                      <span>
                        {restaurantId
                          ? "Pronta per aiutarti"
                          : "Seleziona un ristorante per iniziare"}
                      </span>
                      <span className="h-1 w-1 rounded-full bg-white/25" />
                      <span className="text-white/72">{moduleLabel(currentModuleKey)}</span>
                      {restaurantId && (
                        <>
                          <span className="h-1 w-1 rounded-full bg-white/25" />
                          <span className="inline-flex items-center gap-1 text-emerald-300/85">
                            <Sparkles className="h-3 w-3" />
                            Live
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="ml-3 flex items-center gap-1">
                  {headerButtons.map((btn, idx) => {
                    const Icon = btn.icon;
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={btn.onClick}
                        title={btn.title}
                        aria-label={btn.title}
                        className={`flex h-7.5 w-7.5 items-center justify-center rounded-full border transition-all ${
                          btn.active
                            ? "border-cyan-300/35 bg-cyan-400/12 text-cyan-100 shadow-[0_0_18px_rgba(56,189,248,0.18)]"
                            : "border-white/12 bg-white/[0.05] text-white/78 hover:border-cyan-300/18 hover:bg-white/[0.09] hover:text-white hover:shadow-[0_0_16px_rgba(56,189,248,0.10)]"
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                      </button>
                    );
                  })}
                </div>
              </header>

              <div className="relative border-b border-white/10 bg-white/[0.03]">
                <div className="flex items-center justify-between px-4 pb-1.5 pt-2">
                  <div className="flex items-center gap-2 text-[10px] uppercase tracking-[0.14em] text-white/45">
                    <span>Azioni rapide</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-[10px] text-white/56">
                    <span className={`h-1.5 w-1.5 rounded-full ${voiceUi.dotClass}`} />
                    <span>{voiceUi.label}</span>
                  </div>
                </div>

                <div className="px-4 pb-2.5">
                  <div className="mb-2 rounded-2xl border border-white/10 bg-white/[0.035] px-3 py-2">
                    <div className="flex items-start gap-2 text-[11px] text-white/74">
                      <span
                        className={`mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${voiceUi.footerBadgeClass}`}
                      >
                        <Mic className="h-3 w-3" />
                      </span>
                      <div className="min-w-0">
                        <div className="font-medium text-white/88">{voiceUi.shortLabel}</div>
                        <div className="mt-0.5 line-clamp-2 text-white/56">{voiceUi.hint}</div>
                        <div className="mt-1 flex flex-wrap gap-1.5 text-[10px] text-white/45">
                          <span>{voiceRuntime.profileLabel}</span>
                          <span className="h-1 w-1 rounded-full bg-white/20" />
                          <span>
                            {voiceRuntime.tier === "premium"
                              ? "Tier premium"
                              : "Tier fallback"}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {(
                      ["reservations", "service", "control", "staff", "events"] as QuickCategoryKey[]
                    ).map((key) => {
                      const openCat = activeQuickCategory === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setActiveQuickCategory(key)}
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-[11px] transition-all ${
                            openCat
                              ? "border-cyan-300/28 bg-cyan-300/12 text-white shadow-[0_0_18px_rgba(56,189,248,0.10)]"
                              : "border-white/12 bg-white/[0.05] text-white/72 hover:border-cyan-300/18 hover:bg-white/[0.08] hover:text-white"
                          }`}
                        >
                          <span className="font-medium">{quickCategoryLabel(key)}</span>
                          <ChevronsUpDown className="h-3 w-3" />
                        </button>
                      );
                    })}
                  </div>

                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {quickActionsByCategory[activeQuickCategory].map((act) => {
                      const Icon = act.icon;
                      const isCurrent = isPathSelected(pathname, act.to);
                      const isSelected =
                        lastQuickActionTo === act.to || isCurrent;

                      return (
                        <button
                          key={act.label}
                          type="button"
                          onClick={() => handleQuickAction(act)}
                          title={act.hint}
                          className={`group inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-[11px] transition-all ${
                            isSelected
                              ? "border-cyan-300/28 bg-cyan-300/12 text-white shadow-[0_0_18px_rgba(56,189,248,0.12)]"
                              : "border-white/12 bg-white/[0.06] text-white/88 hover:border-cyan-300/20 hover:bg-white/[0.08] hover:text-white"
                          }`}
                        >
                          <span
                            className={`flex h-4.5 w-4.5 items-center justify-center rounded-full transition-all ${
                              isSelected
                                ? "bg-cyan-300/16 text-cyan-100 shadow-[0_0_12px_rgba(56,189,248,0.14)]"
                                : "bg-black/28 text-cyan-200"
                            }`}
                          >
                            <Icon className="h-3 w-3" />
                          </span>
                          <span className="font-medium">{act.label}</span>
                          {isCurrent && (
                            <span className="h-1.5 w-1.5 rounded-full bg-cyan-200 shadow-[0_0_10px_rgba(103,232,249,0.7)]" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {error && (
                <div className="relative border-b border-amber-300/14 bg-amber-300/8 px-4 py-2 text-[12px] text-amber-100/92">
                  {error}
                </div>
              )}

              <div className="relative flex min-h-0 flex-1 flex-col px-4 py-3">
                <div
                  ref={scrollRef}
                  className="custom-scroll relative flex-1 space-y-3 overflow-y-auto pr-1 text-[15px] leading-relaxed"
                  role="log"
                  aria-live="polite"
                  aria-label="Messaggi della chat"
                >
                  {messages.map((msg) => {
                    const isAssistantNormal =
                      msg.role === "assistant" &&
                      msg.kind === "normal" &&
                      !!msg.content?.trim();
                    const canFeedback =
                      isAssistantNormal &&
                      msg.id !== "welcome" &&
                      msg.id !== "help";
                    const fbVal: FeedbackRating = feedbackByMsgId[msg.id] ?? 0;

                    const suggested = isAssistantNormal
                      ? deriveSuggestedTarget(msg)
                      : null;
                    const ctaLabel = suggested
                      ? labelForSuggestedNav(suggested)
                      : null;

                    return (
                      <MessageBubble
                        key={msg.id}
                        role={msg.role}
                        isSystem={msg.kind !== "normal"}
                        showFeedback={canFeedback}
                        feedbackValue={fbVal}
                        onFeedback={(rating) => void handleFeedback(msg, rating)}
                        ctaLabel={ctaLabel || undefined}
                        onCtaClick={
                          suggested
                            ? () => {
                                navigate(suggested);
                              }
                            : undefined
                        }
                      >
                        {msg.content}
                      </MessageBubble>
                    );
                  })}

                  {loading && (
                    <div className="flex justify-start">
                      <div className="inline-flex items-center gap-2 rounded-2xl border border-white/12 bg-white/[0.07] px-3 py-2 text-[13px] text-white/90 backdrop-blur-md">
                        <span className="relative flex h-2.5 w-2.5">
                          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-cyan-300 opacity-70" />
                          <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-cyan-200" />
                        </span>
                        <span>Sto preparando la risposta…</span>
                      </div>
                    </div>
                  )}

                  {unseenCount > 0 && !isAtBottom && (
                    <button
                      type="button"
                      onClick={scrollToBottom}
                      className="sticky bottom-3 ml-auto mr-1 block rounded-full border border-white/14 bg-black/52 px-3 py-1.5 text-[11px] text-white shadow-[0_18px_50px_rgba(0,0,0,0.35)] backdrop-blur-xl transition-all hover:bg-black/64"
                      title="Vai all’ultima risposta"
                    >
                      <span className="inline-flex items-center gap-2">
                        <ChevronDown className="h-3.5 w-3.5" />
                        Nuove risposte {unseenCount > 1 ? `(${unseenCount})` : ""}
                      </span>
                    </button>
                  )}
                </div>
              </div>

              <footer className="relative border-t border-white/10 bg-white/[0.04] px-4 pb-3 pt-2.5">
                <div className="mb-2 flex flex-wrap gap-1.5">
                  {QUICK_COMMANDS.map((cmd) => {
                    const Icon = cmd.icon;
                    const isSelected = lastQuickCommandCmd === cmd.cmd;

                    return (
                      <button
                        key={cmd.cmd}
                        type="button"
                        onClick={() => handleQuickCommandClick(cmd)}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] transition-all ${
                          isSelected
                            ? "border-cyan-300/28 bg-cyan-300/12 text-white shadow-[0_0_18px_rgba(56,189,248,0.10)]"
                            : "border-white/12 bg-white/[0.06] text-white/78 hover:border-cyan-300/20 hover:bg-white/[0.09] hover:text-white"
                        }`}
                      >
                        <Icon
                          className={`h-3 w-3 ${
                            isSelected ? "text-cyan-100" : "text-cyan-200"
                          }`}
                        />
                        <span>{cmd.label}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="mb-2 flex flex-wrap items-center gap-1.5">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-medium ${voiceUi.footerBadgeClass}`}
                  >
                    <span className={`h-1.5 w-1.5 rounded-full ${voiceUi.dotClass}`} />
                    <span>{voiceUi.shortLabel}</span>
                  </span>

                  <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[10px] text-white/70">
                    <Waves className="h-3 w-3" />
                    <span>{voiceRuntime.providerLabel}</span>
                  </span>

                  <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[10px] text-white/70">
                    <span>{voiceRuntime.profileLabel}</span>
                  </span>

                  {autoListen && (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[10px] text-white/70">
                      <Mic className="h-3 w-3" />
                      <span>
                        {voiceSessionActive
                          ? "Comando vocale aperto"
                          : voiceRuntime.canUseWakeWord
                            ? `Richiamo “${WAKE_WORD}” attivo`
                            : "Motore voce in attesa"}
                      </span>
                    </span>
                  )}
                </div>

                <div className="flex items-end gap-2">
                  <button
                    type="button"
                    onClick={toggleListen}
                    disabled={!voiceRuntime.listenSupported}
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border transition-all ${
                      !voiceRuntime.listenSupported
                        ? "cursor-not-allowed border-white/8 bg-white/[0.02] text-white/28"
                        : autoListen
                          ? voiceSessionActive
                            ? "border-emerald-300/25 bg-emerald-400/12 text-emerald-100 shadow-[0_0_22px_rgba(16,185,129,0.16)]"
                            : "border-cyan-300/25 bg-cyan-400/12 text-cyan-50 shadow-[0_0_22px_rgba(56,189,248,0.14)]"
                          : "border-white/12 bg-white/[0.06] text-white/82 hover:border-cyan-300/18 hover:bg-white/[0.1] hover:text-white"
                    }`}
                    title={
                      !voiceRuntime.listenSupported
                        ? "Voce non disponibile in questo browser"
                        : autoListen
                          ? voiceSessionActive
                            ? "Ti sto ascoltando"
                            : voiceRuntime.canUseWakeWord
                              ? `Voice mode pronto. Di' "${WAKE_WORD}"`
                              : "Voice mode pronto"
                          : "Attiva voice mode"
                    }
                    aria-label="Microfono"
                  >
                    {autoListen ? (
                      <Mic className="h-4 w-4" />
                    ) : (
                      <MicOff className="h-4 w-4" />
                    )}
                  </button>

                  <div className="flex-1">
                    <div className="rounded-[22px] border border-white/12 bg-black/32 p-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
                      <textarea
                        ref={inputRef}
                        value={input}
                        onChange={(e) => {
                          const nextValue = e.target.value;
                          clearVoiceAutoSendTimer();
                          inputOriginRef.current = "text";
                          setInput(nextValue);
                          inputValueRef.current = nextValue;
                          voiceDraftRef.current = nextValue;
                          if (autoListen && !loadingRef.current) {
                            setVoiceSessionActive(false);
                            setVoiceSessionStatus("ready");
                          }
                        }}
                        onKeyDown={handleKeyDown}
                        placeholder={
                          autoListen && voiceRuntime.canUseWakeWord
                            ? `Scrivi oppure di' "${WAKE_WORD}" e poi la richiesta`
                            : "Scrivi una richiesta operativa sulla schermata aperta"
                        }
                        rows={3}
                        className="min-h-[92px] w-full resize-none rounded-[16px] border border-white/8 bg-white/[0.05] px-3 py-2.5 text-[14px] leading-6 text-white placeholder:text-white/42 outline-none transition-all focus:border-cyan-300/22 focus:bg-white/[0.07]"
                        aria-label="Input chat"
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleSend}
                    disabled={loading || !input.trim()}
                    className="mb-0.5 inline-flex h-10 items-center gap-2 rounded-2xl border border-cyan-200/25 bg-[linear-gradient(135deg,#67e8f9_0%,#38bdf8_42%,#0ea5e9_100%)] px-4 text-[13px] font-semibold text-slate-950 shadow-[0_16px_34px_rgba(14,165,233,0.24)] transition-all hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45 disabled:shadow-none"
                    aria-label="Invia"
                  >
                    <SendHorizonal className="h-4 w-4" />
                    <span className="text-slate-950">Invia</span>
                  </button>
                </div>

                <div className="mt-1.5 flex items-center justify-between gap-3 text-[10px]">
                  <div className="line-clamp-1 text-white/52">{voiceUi.hint}</div>
                  <div className="shrink-0 text-white/40">
                    {autoListen
                      ? voiceSessionActive
                        ? "Ti ascolto"
                        : voiceRuntime.canUseWakeWord
                          ? `In attesa di “${WAKE_WORD}”`
                          : voiceRuntime.statusLabel
                      : ""}
                  </div>
                </div>
              </footer>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <style jsx global>{`
        .custom-scroll::-webkit-scrollbar {
          width: 8px;
        }
        .custom-scroll::-webkit-scrollbar-thumb {
          background: linear-gradient(
            to bottom,
            rgba(148, 163, 184, 0.38),
            rgba(56, 189, 248, 0.42)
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

interface MessageBubbleProps {
  role: "user" | "assistant";
  isSystem?: boolean;
  children: any;
  showFeedback?: boolean;
  feedbackValue?: FeedbackRating;
  onFeedback?: (rating: FeedbackRating) => void;
  ctaLabel?: string;
  onCtaClick?: () => void;
}

function MessageBubble({
  role,
  isSystem = false,
  children,
  showFeedback = false,
  feedbackValue = 0,
  onFeedback,
  ctaLabel,
  onCtaClick,
}: MessageBubbleProps) {
  const isUser = role === "user";

  const userClasses =
    "border border-white/12 bg-[linear-gradient(135deg,rgba(45,212,191,0.96),rgba(34,197,94,0.88))] text-slate-950 shadow-[0_18px_36px_rgba(20,184,166,0.18)]";
  const assistantClasses = isSystem
    ? "border border-violet-300/18 bg-white/[0.08] text-white/95 backdrop-blur-md"
    : "border border-white/12 bg-white/[0.07] text-white/95 backdrop-blur-md";

  const renderedContent =
    typeof children === "string" && !isUser
      ? cleanAssistantTextForDisplay(children)
      : children;

  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
      <div className="max-w-[90%]">
        <div
          className={`whitespace-pre-wrap rounded-[20px] px-3.5 py-2.5 text-[14px] leading-6 ${
            isUser ? userClasses : assistantClasses
          }`}
        >
          <div>{renderedContent}</div>

          {!isUser && !!ctaLabel && typeof onCtaClick === "function" && (
            <div className="mt-2.5 flex justify-end">
              <button
                type="button"
                onClick={onCtaClick}
                className="inline-flex items-center gap-1.5 rounded-full border border-cyan-300/18 bg-cyan-300/10 px-2.5 py-1 text-[11px] text-cyan-50 transition-all hover:bg-cyan-300/14"
                title={ctaLabel}
              >
                <ArrowRight className="h-3 w-3" />
                <span className="font-medium">{ctaLabel}</span>
              </button>
            </div>
          )}
        </div>

        {showFeedback && !isUser && (
          <div className="mt-1.5 flex items-center justify-end gap-1.5 pr-1">
            <button
              type="button"
              onClick={() => onFeedback?.(1)}
              title="Utile"
              className={`flex h-7 w-7 items-center justify-center rounded-full border transition-all ${
                feedbackValue === 1
                  ? "border-emerald-300/25 bg-emerald-400/12 text-emerald-100 shadow-[0_0_16px_rgba(16,185,129,0.14)]"
                  : "border-white/12 bg-white/[0.05] text-white/70 hover:bg-white/[0.09] hover:text-white"
              }`}
            >
              <ThumbsUp className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onFeedback?.(-1)}
              title="Non utile"
              className={`flex h-7 w-7 items-center justify-center rounded-full border transition-all ${
                feedbackValue === -1
                  ? "border-rose-300/25 bg-rose-400/12 text-rose-100 shadow-[0_0_16px_rgba(244,63,94,0.14)]"
                  : "border-white/12 bg-white/[0.05] text-white/70 hover:bg-white/[0.09] hover:text-white"
              }`}
            >
              <ThumbsDown className="h-3.5 w-3.5" />
            </button>
            {feedbackValue !== 0 && (
              <button
                type="button"
                onClick={() => onFeedback?.(0)}
                title="Annulla"
                className="inline-flex h-7 items-center gap-1 rounded-full border border-white/12 bg-white/[0.05] px-2 text-[10px] text-white/72 transition-all hover:bg-white/[0.09] hover:text-white"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Annulla</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}