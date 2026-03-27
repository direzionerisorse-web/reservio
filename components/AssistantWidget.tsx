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
  Minimize2,
  Maximize2,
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
} from "lucide-react";

// ============================================
// TYPES
// ============================================

type SpeechRecognitionEvent = any;
type SpeechRecognition = any;

type FeedbackRating = -1 | 0 | 1;
type VoiceStatus = "idle" | "listening" | "processing" | "error";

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
      bits.push(ctx.map((x) => `- ${x}`).join("\n"));
    }
  }

  return bits.join("\n");
}

const WAKE_WORD = "wepax";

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
    t.includes("sala")
  ) {
    return "Apri Cockpit Live";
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

  const scored = pool
    .map((voice) => {
      const name = String(voice.name || "").toLowerCase();
      const lang = String(voice.lang || "").toLowerCase();

      let score = 0;
      if (lang.startsWith("it")) score += 10;
      if (voice.default) score += 4;
      if (name.includes("google")) score += 4;
      if (name.includes("microsoft")) score += 4;
      if (name.includes("natural")) score += 6;
      if (name.includes("online")) score += 3;
      if (name.includes("premium")) score += 3;
      if (
        name.includes("elsa") ||
        name.includes("cosimo") ||
        name.includes("isabella") ||
        name.includes("luca") ||
        name.includes("federica")
      ) {
        score += 2;
      }

      return { voice, score };
    })
    .sort((a, b) => b.score - a.score);

  return scored[0]?.voice || null;
}

function isBadAssistantAnswer(answer: string, moduleKey: string, userMessage: string) {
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
    if (q.includes("manca") || q.includes("mancanti") || q.includes("cosa manca")) {
      return [
        "Non riesco a contattare l’AI in questo momento, ma ti aiuto con la pagina HACCP aperta.",
        "",
        "1. Guarda prima il riquadro **Mancanti** nella parte alta del quadro del giorno.",
        "2. Controlla poi il percorso HACCP: le fasi con stato incompleto o non iniziata ti mostrano dove serve intervento.",
        "3. Apri la **fase attiva** per vedere subito cosa è già pronto e cosa richiede attenzione.",
        "",
        "Cosa controllare:",
        "• numero registrazioni del giorno",
        "• elementi mancanti",
        "• fasi aperte o incomplete",
      ].join("\n");
    }

    if (
      q.includes("fuori range") ||
      q.includes("asset fuori range") ||
      q.includes("temperature")
    ) {
      return [
        "Non riesco a contattare l’AI in questo momento, ma ti aiuto con la pagina HACCP aperta.",
        "",
        "1. Vai alla fase **Temperature** nel percorso HACCP del giorno.",
        "2. Controlla se nel riepilogo del giorno compaiono anomalie o punti da verificare.",
        "3. Se la pagina mostra asset attivi e stato rapido, usa quei blocchi per vedere subito dove serve intervento.",
        "",
        "Cosa controllare:",
        "• registrazioni mancanti",
        "• asset con anomalie o fuori attenzione",
        "• fase Temperature aperta ma incompleta",
      ].join("\n");
    }

    if (q.includes("fase attiva") || q.includes("1/7")) {
      return [
        "In questa pagina **Fase attiva 1/7** indica che sei nella prima fase del percorso HACCP del giorno.",
        "",
        "1. Il contatore 1/7 ti dice a che punto sei nel flusso manageriale HACCP.",
        "2. In questo momento la fase aperta è **Stato del giorno**.",
        "3. Le altre fasi del percorso, come Temperature e Checklist, vengono dopo e si completano una alla volta.",
        "",
        "Cosa controllare:",
        "• titolo della fase attiva",
        "• stato della fase",
        "• avanzamento del percorso HACCP",
      ].join("\n");
    }

    if (
      q.includes("inizio servizio") ||
      q.includes("passo rapidamente") ||
      q.includes("bridge")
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
      "Non riesco a contattare l’AI in questo momento, ma ti aiuto con la pagina HACCP aperta.",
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

  if (moduleKey === "service_start") {
    return [
      "Non riesco a contattare l’AI in questo momento, ma sei nella pagina di Inizio servizio.",
      "",
      "1. Controlla prima il carico della giornata.",
      "2. Verifica squadra, tavoli e controlli collegati.",
      "3. Apri i blocchi operativi uno alla volta prima di confermare l’avvio.",
    ].join("\n");
  }

  if (moduleKey === "service_end") {
    return [
      "Non riesco a contattare l’AI in questo momento, ma sei nella pagina di Fine servizio.",
      "",
      "1. Controlla cosa resta aperto.",
      "2. Chiudi note, consegne e controlli residui.",
      "3. Lascia il turno pulito per il passaggio successivo.",
    ].join("\n");
  }

  if (moduleKey === "tables") {
    return [
      "Non riesco a contattare l’AI in questo momento, ma sei nella gestione tavoli.",
      "",
      "1. Guarda l’area selezionata.",
      "2. Controlla tavoli liberi, occupati e in arrivo.",
      "3. Apri il tavolo che ti interessa dal pannello operativo.",
    ].join("\n");
  }

  return [
    "Non riesco a contattare l’AI in questo momento.",
    "",
    "Posso comunque aiutarti con la pagina aperta:",
    `• modulo: ${uiContext.moduleKey || "corrente"}`,
    `• percorso: ${uiContext.pathname || "non disponibile"}`,
    "",
    "Riprova tra poco oppure usa uno dei comandi rapidi per entrare nel flusso giusto.",
  ].join("\n");
}

const WELCOME_MESSAGE: ChatMessage = {
  id: "welcome",
  role: "assistant",
  kind: "welcome",
  content: [
    "Ciao, sono l’assistente WePax.",
    "",
    "Ti aiuto con prenotazioni, tavoli, sala e riepiloghi.",
    "",
    "Suggerimenti rapidi:",
    "• scrivi “oggi” oppure “come va la serata”",
    "• usa le azioni operative rapide per entrare subito nei flussi chiave",
    "• se attivi il microfono, puoi parlare in modo naturale e vedrai il testo comparire qui sotto",
  ].join("\n"),
  timestamp: 0,
};

const HELP_MESSAGE: ChatMessage = {
  id: "help",
  role: "assistant",
  kind: "help",
  content: [
    "Esempi pratici:",
    "",
    '📅 "fammi il riepilogo di oggi"',
    '🪑 "quali tavoli sono liberi adesso?"',
    '⏳ "ho arrivi nei prossimi 30 minuti?"',
    '📊 "come va la serata per area?"',
    '🧾 "mi dai una checklist veloce per il servizio?"',
  ].join("\n"),
  timestamp: 0,
};

const QUICK_ACTIONS: QuickAction[] = [
  {
    label: "Nuova prenotazione",
    to: "/admin/reservations/manage",
    hint: "Apri il form prenotazione",
    icon: Plus,
  },
  {
    label: "Inizio servizio",
    to: "/admin/service/start",
    hint: "Apri la pagina di avvio servizio",
    icon: Play,
  },
  {
    label: "Fine servizio",
    to: "/admin/service/end",
    hint: "Apri la chiusura servizio",
    icon: Square,
  },
  {
    label: "Briefing",
    to: "/admin/ops/briefing",
    hint: "Apri briefing operativo",
    icon: ClipboardList,
  },
  {
    label: "Debrief",
    to: "/admin/ops/debrief",
    hint: "Apri debrief operativo",
    icon: FileStack,
  },
  {
    label: "Ordini servizio",
    to: "/admin/service-orders",
    hint: "Apri ordini di servizio",
    icon: Boxes,
  },
  {
    label: "Cockpit Live",
    to: "/admin/cockpit-live",
    hint: "Apri cockpit live",
    icon: Radar,
  },
];

const QUICK_COMMANDS: QuickCommand[] = [
  {
    label: "Oggi",
    cmd: "Fammi un riepilogo operativo di oggi: prenotazioni, arrivi, criticità e checklist finale.",
    preMessage: "Sto preparando il riepilogo di oggi…",
    icon: CalendarDays,
  },
  {
    label: "Arrivi 30m",
    cmd: "Ho arrivi nei prossimi 30 minuti? Dammi una lista breve con orario, nome, pax e note.",
    preMessage: "Controllo i prossimi arrivi…",
    icon: Clock3,
  },
  {
    label: "Tavoli",
    cmd: "Situazione tavoli adesso: cosa è libero, cosa sta arrivando, e cosa devo controllare subito.",
    preMessage: "Controllo la sala…",
    icon: Armchair,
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
    preMessage: "Ti preparo una checklist semplice…",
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
  const [compact, setCompact] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    { ...WELCOME_MESSAGE, timestamp: Date.now() },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [hasSpeechInput, setHasSpeechInput] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const [autoListen, setAutoListen] = useState(false);
  const [voiceStatus, setVoiceStatus] = useState<VoiceStatus>("idle");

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

  const [isAtBottom, setIsAtBottom] = useState(true);
  const [unseenCount, setUnseenCount] = useState(0);
  const lastLenRef = useRef<number>(messages.length);
  const justSentRef = useRef<boolean>(false);

  useEffect(() => {
    autoListenRef.current = autoListen;
  }, [autoListen]);

  useEffect(() => {
    loadingRef.current = loading;
  }, [loading]);

  useEffect(() => {
    if (loading) {
      setVoiceStatus("processing");
      return;
    }

    if (autoListen) {
      setVoiceStatus("listening");
      return;
    }

    setVoiceStatus((prev: VoiceStatus) =>
      prev === "error" ? prev : "idle",
    );
  }, [loading, autoListen]);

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
  }, [open, compact, isAtBottom, scrollToBottom]);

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
      if (!voiceEnabled || typeof window === "undefined") return;
      const synth = window.speechSynthesis;
      if (!synth) return;

      synth.cancel();

      const u = new SpeechSynthesisUtterance(text);
      const bestVoice = pickBestItalianVoice(synth.getVoices());
      if (bestVoice) u.voice = bestVoice;
      u.lang = bestVoice?.lang || "it-IT";
      u.rate = 1.0;
      u.pitch = 1.0;
      synth.speak(u);
    },
    [voiceEnabled],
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
            content: "Ok. Ti porto lì adesso.",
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
      setLoading(true);
      setError(null);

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

      const replaceAssistantPlaceholder = (content: string, patch?: Partial<ChatMessage>) => {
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

        if (data?.navigateTo && !isBadAssistantAnswer(aiContent, uiContext.moduleKey, trimmed)) {
          navigate(data.navigateTo);
        }

        if (data?.action && !isBadAssistantAnswer(aiContent, uiContext.moduleKey, trimmed)) {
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
            : "C’è stato un problema nel contattare il server AI. Ti aiuto comunque con la pagina aperta.",
        );

        replaceAssistantPlaceholder(errorMsg);
        speakIfEnabled(errorMsg);
        await logInteraction(trimmed, errorMsg);
      } finally {
        pendingAskContextRef.current = null;
        sendInputModeRef.current = "text";
        setLoading(false);
        abortControllerRef.current = null;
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
    ],
  );

  const applyVoiceTranscript = useCallback(
    (transcriptRaw: string, isFinal: boolean) => {
      const transcript = String(transcriptRaw || "").trim();
      if (!transcript) return;

      const cleaned = transcript
        .replace(new RegExp(`\\b${WAKE_WORD}\\b`, "ig"), "")
        .replace(/\s+/g, " ")
        .trim();

      if (!cleaned) return;

      if (isFinal) {
        const normalized = cleaned.toLowerCase();
        const now = Date.now();
        const isNearDuplicate =
          lastVoiceTranscriptRef.current === normalized &&
          now - lastVoiceTranscriptAtRef.current < 1800;

        if (isNearDuplicate) return;

        lastVoiceTranscriptRef.current = normalized;
        lastVoiceTranscriptAtRef.current = now;
      }

      setError(null);
      setOpen(true);
      sendInputModeRef.current = "voice";
      setInput(cleaned);
      setVoiceStatus(isFinal ? "processing" : "listening");
      focusInput();
    },
    [focusInput],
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
      setVoiceStatus("listening");
    };

    recognition.onend = () => {
      if (autoListenRef.current && !loadingRef.current) {
        try {
          recognition.start();
          setVoiceStatus("listening");
        } catch {
          setVoiceStatus("error");
        }
        return;
      }

      setVoiceStatus((prev: VoiceStatus) =>
        prev === "error" ? prev : "idle",
      );
    };

    recognition.onerror = (e: any) => {
      const code = String(e?.error || "").trim();
      setAutoListen(false);
      setVoiceStatus("error");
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
  }, [isAdminRoute]);

  const toggleListen = useCallback(() => {
    if (!hasSpeechInput || !recognitionRef.current) return;
    const recognition = recognitionRef.current;

    if (autoListen) {
      setAutoListen(false);
      setVoiceStatus("idle");
      try {
        recognition.stop();
      } catch {
        //
      }
      return;
    }

    setError(null);
    setVoiceStatus("listening");
    setAutoListen(true);

    recognition.onresult = (e: SpeechRecognitionEvent) => {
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
      setAutoListen(false);
      setVoiceStatus("error");
      setError("Microfono non avviabile. Controlla i permessi del browser.");
    }
  }, [autoListen, hasSpeechInput, applyVoiceTranscript]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    function onAsk(ev: Event) {
      const ce = ev as CustomEvent;
      const detail = safeAskDetail((ce as any)?.detail);
      if (!detail) return;

      pendingAskContextRef.current = detail;

      if (detail.open !== false) setOpen(true);

      const prefill = buildPrefillFromAsk(detail);
      setInput(prefill);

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
      setInput(prefill);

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

  const toggleVoice = () => {
    setVoiceEnabled((prev: boolean) => {
      const next = !prev;
      if (!next) stopVoice();
      return next;
    });
  };

  const handleSend = async () => {
    if (!input.trim()) return;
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
    pendingAskContextRef.current = null;
    sendInputModeRef.current = "text";
    lastVoiceTranscriptRef.current = "";
    lastVoiceTranscriptAtRef.current = 0;
    setAutoListen(false);
    setVoiceStatus("idle");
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
  };

  const showHelp = () => {
    const hasHelp = messages.some((m) => m.kind === "help");
    if (!hasHelp) {
      setMessages((prev) => [...prev, { ...HELP_MESSAGE, timestamp: Date.now() }]);
    }
  };

  const handleQuickAction = (action: QuickAction) => {
    navigate(action.to);
    const msg: ChatMessage = {
      id: generateId(),
      role: "assistant",
      kind: "normal",
      content: `Ok. Apro ${action.label}…`,
      timestamp: Date.now(),
      navigateTo: action.to,
    };
    setMessages((prev) => [...prev, msg]);
    speakIfEnabled(msg.content);
  };

  const handleQuickCommandClick = (qc: QuickCommand) => {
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
      icon: voiceEnabled ? Volume2 : VolumeX,
      title: voiceEnabled ? "Voce attiva" : "Voce disattiva",
      onClick: toggleVoice,
      active: voiceEnabled,
    },
    {
      icon: autoListen ? Mic : MicOff,
      title: autoListen ? "Dettatura attiva" : "Dettatura",
      onClick: toggleListen,
      active: autoListen,
    },
    {
      icon: compact ? Maximize2 : Minimize2,
      title: compact ? "Espandi" : "Compatta",
      onClick: () => setCompact((prev) => !prev),
      active: false,
    },
    { icon: Eraser, title: "Pulisci", onClick: handleClear, active: false },
    {
      icon: X,
      title: "Chiudi",
      onClick: () => {
        stopVoice();
        pendingAskContextRef.current = null;
        sendInputModeRef.current = "text";
        lastVoiceTranscriptRef.current = "";
        lastVoiceTranscriptAtRef.current = 0;
        setAutoListen(false);
        setVoiceStatus("idle");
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

  const panelHeightClass = compact ? "h-[360px]" : "h-[88vh]";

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
                  ? "border-white/12 bg-white/8 text-white shadow-[0_18px_60px_rgba(0,0,0,0.45)] hover:bg-white/12"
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
              <span className="text-[13px] font-semibold">Assistant</span>
              <span className="text-[11px] text-white/55">WePAX Control</span>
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
            className="fixed right-6 bottom-6 z-[9999] flex justify-end"
            initial={{ opacity: 0, scale: 0.97, x: 18, y: 16 }}
            animate={{ opacity: 1, scale: 1, x: 0, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, x: 18, y: 16 }}
            transition={{ type: "spring", stiffness: 250, damping: 24 }}
          >
            <div
              className={`relative w-[600px] max-w-[96vw] ${panelHeightClass} overflow-hidden rounded-[28px] border border-white/10 bg-[linear-gradient(180deg,rgba(8,13,28,0.95)_0%,rgba(4,8,20,0.98)_52%,rgba(3,6,16,1)_100%)] text-slate-50 shadow-[0_30px_120px_rgba(0,0,0,0.62)] backdrop-blur-2xl flex flex-col`}
            >
              <div
                className={`pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(56,189,248,0.16),transparent_28%),radial-gradient(circle_at_top_right,rgba(99,102,241,0.14),transparent_26%),radial-gradient(circle_at_bottom_right,rgba(16,185,129,0.10),transparent_24%)]`}
              />
              <div className={`pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-r ${accent.ring}`} />

              <header className="relative flex items-start justify-between px-5 py-4 border-b border-white/8 bg-white/[0.03]">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-white/12 bg-white/[0.05] shadow-[0_0_40px_rgba(56,189,248,0.14)]">
                    <Bot className="h-5 w-5 text-cyan-200" />
                    <span className="absolute -right-1 -top-1 h-3 w-3 rounded-full bg-emerald-400 shadow-[0_0_16px_rgba(52,211,153,0.75)]" />
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h2 className="truncate text-[15px] font-semibold tracking-[0.01em] text-white">
                        WePax Assistant
                      </h2>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.16em] ${accent.badge}`}
                      >
                        {currentModuleKey === "unknown" ? "Widget" : currentModuleKey.replace(/_/g, " ")}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center gap-2 text-[12px] text-white/58">
                      <span>
                        {restaurantId
                          ? "Pronto per aiutarti"
                          : "Seleziona un ristorante per iniziare"}
                      </span>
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

                <div className="ml-3 flex items-center gap-1.5">
                  {headerButtons.map((btn, idx) => {
                    const Icon = btn.icon;
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={btn.onClick}
                        title={btn.title}
                        aria-label={btn.title}
                        className={`flex h-8 w-8 items-center justify-center rounded-full border transition-all ${
                          btn.active
                            ? "border-cyan-300/35 bg-cyan-400/12 text-cyan-100 shadow-[0_0_20px_rgba(56,189,248,0.18)]"
                            : "border-white/10 bg-white/[0.04] text-white/72 hover:bg-white/[0.08] hover:text-white"
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                      </button>
                    );
                  })}
                </div>
              </header>

              <div className="relative px-5 pt-3 pb-3 border-b border-white/8 bg-white/[0.02]">
                <div className="mb-2 flex items-center justify-between">
                  <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.14em] text-white/45">
                    <span>Azioni operative rapide</span>
                  </div>
                  <div className="flex items-center gap-2 text-[11px] text-white/45">
                    {hasSpeechInput ? (
                      <>
                        <span
                          className={`h-2 w-2 rounded-full ${
                            autoListen
                              ? "bg-emerald-400 shadow-[0_0_14px_rgba(52,211,153,0.75)]"
                              : "bg-cyan-300/70"
                          }`}
                        />
                        <span>{autoListen ? "Dettatura attiva" : "Dettatura pronta"}</span>
                      </>
                    ) : (
                      <span>Dettatura non supportata</span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  {QUICK_ACTIONS.map((act) => {
                    const Icon = act.icon;
                    return (
                      <button
                        key={act.label}
                        onClick={() => handleQuickAction(act)}
                        title={act.hint}
                        className="group inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-2 text-[12px] text-white/84 transition-all hover:border-cyan-300/20 hover:bg-white/[0.07] hover:text-white"
                      >
                        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-black/25 text-cyan-200">
                          <Icon className="h-3.5 w-3.5" />
                        </span>
                        <span className="font-medium">{act.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {error && (
                <div className="relative px-5 py-2.5 border-b border-rose-400/12 bg-rose-400/8 text-[13px] text-rose-100/90">
                  {error}
                </div>
              )}

              <div className="relative flex-1 flex flex-col px-5 py-4 min-h-0">
                <div
                  ref={scrollRef}
                  className="relative flex-1 space-y-4 overflow-y-auto pr-1 text-[15px] leading-relaxed custom-scroll"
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
                      <div className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.05] px-3.5 py-2.5 text-[14px] text-white/85 backdrop-blur-md">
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
                      className="sticky bottom-3 ml-auto mr-1 block rounded-full border border-white/12 bg-black/45 backdrop-blur-xl px-3 py-2 text-[12px] text-white shadow-[0_18px_50px_rgba(0,0,0,0.35)] hover:bg-black/60 transition-all"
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

              <footer className="relative px-5 pb-4 pt-3 border-t border-white/8 bg-white/[0.03]">
                <div className="mb-3 flex flex-wrap gap-2">
                  {QUICK_COMMANDS.map((cmd) => {
                    const Icon = cmd.icon;
                    return (
                      <button
                        key={cmd.cmd}
                        onClick={() => handleQuickCommandClick(cmd)}
                        className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-[11px] text-white/72 transition-all hover:border-cyan-300/18 hover:bg-white/[0.07] hover:text-white"
                      >
                        <Icon className="h-3.5 w-3.5 text-cyan-200" />
                        <span>{cmd.label}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-end gap-2.5">
                  <button
                    type="button"
                    onClick={toggleListen}
                    disabled={!hasSpeechInput}
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border transition-all ${
                      !hasSpeechInput
                        ? "border-white/8 bg-white/[0.02] text-white/28 cursor-not-allowed"
                        : autoListen
                          ? "border-emerald-300/25 bg-emerald-400/12 text-emerald-100 shadow-[0_0_24px_rgba(16,185,129,0.18)]"
                          : "border-white/10 bg-white/[0.04] text-white/75 hover:bg-white/[0.07] hover:text-white"
                    }`}
                    title={
                      !hasSpeechInput
                        ? "Browser non supporta dettatura"
                        : autoListen
                          ? "Dettatura attiva"
                          : "Dettatura pronta"
                    }
                    aria-label="Microfono"
                  >
                    {autoListen ? (
                      <Mic className="h-4.5 w-4.5" />
                    ) : (
                      <MicOff className="h-4.5 w-4.5" />
                    )}
                  </button>

                  <div className="flex-1">
                    <div className="rounded-[24px] border border-white/10 bg-black/28 p-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
                      <textarea
                        ref={inputRef}
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        onKeyDown={handleKeyDown}
                        placeholder='Scrivi qui oppure detta col microfono. Esempio: "riepilogo di oggi"'
                        rows={4}
                        className="w-full resize-none rounded-[18px] border border-white/6 bg-white/[0.03] px-3.5 py-3 text-[15px] leading-relaxed text-white placeholder:text-white/34 outline-none transition-all focus:border-cyan-300/18 focus:bg-white/[0.05]"
                        aria-label="Input chat"
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleSend}
                    disabled={loading || !input.trim()}
                    className="mb-0.5 inline-flex h-11 items-center gap-2 rounded-2xl border border-cyan-300/18 bg-[linear-gradient(135deg,rgba(56,189,248,0.95),rgba(14,165,233,0.84))] px-4 text-[14px] font-semibold text-slate-950 shadow-[0_18px_40px_rgba(56,189,248,0.22)] transition-all hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45 disabled:shadow-none"
                    aria-label="Invia"
                  >
                    <SendHorizonal className="h-4 w-4" />
                    <span>Invia</span>
                  </button>
                </div>

                <div className="mt-2 flex items-center justify-between gap-3 text-[11px]">
                  <div className="text-white/48">
                    {voiceStatus === "listening"
                      ? "Ti ascolto e scrivo nel campo qui sopra."
                      : voiceStatus === "processing"
                        ? "Testo aggiornato. Premi Invia quando vuoi."
                        : voiceStatus === "error"
                          ? "Controlla microfono e permessi del browser."
                          : "Attiva il microfono e detta il testo in modo naturale."}
                  </div>
                  <div className="text-white/32">
                    {autoListen ? "Invio manuale" : ""}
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
            rgba(148, 163, 184, 0.32),
            rgba(56, 189, 248, 0.32)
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
    "bg-[linear-gradient(135deg,rgba(45,212,191,0.94),rgba(34,197,94,0.84))] text-slate-950 shadow-[0_18px_36px_rgba(20,184,166,0.18)] border border-white/10";
  const assistantClasses = isSystem
    ? "bg-white/[0.06] border border-violet-300/14 text-white/92 backdrop-blur-md"
    : "bg-white/[0.05] border border-white/10 text-white/92 backdrop-blur-md";

  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
      <div className="max-w-[86%]">
        <div
          className={`whitespace-pre-wrap rounded-[22px] px-4 py-3 text-[14.5px] leading-7 ${
            isUser ? userClasses : assistantClasses
          }`}
        >
          <div>{children}</div>

          {!isUser && !!ctaLabel && typeof onCtaClick === "function" && (
            <div className="mt-3 flex justify-end">
              <button
                type="button"
                onClick={onCtaClick}
                className="inline-flex items-center gap-2 rounded-full border border-cyan-300/16 bg-cyan-300/8 px-3 py-1.5 text-[12px] text-cyan-50 transition-all hover:bg-cyan-300/12"
                title={ctaLabel}
              >
                <ArrowRight className="h-3.5 w-3.5" />
                <span className="font-medium">{ctaLabel}</span>
              </button>
            </div>
          )}
        </div>

        {showFeedback && !isUser && (
          <div className="mt-2 flex items-center justify-end gap-1.5 pr-1">
            <button
              type="button"
              onClick={() => onFeedback?.(1)}
              title="Utile"
              className={`flex h-8 w-8 items-center justify-center rounded-full border transition-all ${
                feedbackValue === 1
                  ? "border-emerald-300/25 bg-emerald-400/12 text-emerald-100 shadow-[0_0_18px_rgba(16,185,129,0.16)]"
                  : "border-white/10 bg-white/[0.04] text-white/62 hover:bg-white/[0.07] hover:text-white"
              }`}
            >
              <ThumbsUp className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onFeedback?.(-1)}
              title="Non utile"
              className={`flex h-8 w-8 items-center justify-center rounded-full border transition-all ${
                feedbackValue === -1
                  ? "border-rose-300/25 bg-rose-400/12 text-rose-100 shadow-[0_0_18px_rgba(244,63,94,0.16)]"
                  : "border-white/10 bg-white/[0.04] text-white/62 hover:bg-white/[0.07] hover:text-white"
              }`}
            >
              <ThumbsDown className="h-4 w-4" />
            </button>
            {feedbackValue !== 0 && (
              <button
                type="button"
                onClick={() => onFeedback?.(0)}
                title="Annulla"
                className="inline-flex h-8 items-center gap-1 rounded-full border border-white/10 bg-white/[0.04] px-2.5 text-[11px] text-white/65 transition-all hover:bg-white/[0.07] hover:text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Annulla</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}