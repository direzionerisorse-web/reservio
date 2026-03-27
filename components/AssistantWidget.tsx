// components/AssistantWidget.tsx
"use client";

import { useEffect, useRef, useState, useCallback, useMemo } from "react";
import type { KeyboardEventHandler } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { usePathname, useRouter } from "next/navigation";
import { useRestaurantStore } from "@/lib/store";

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
};

type QuickCommand = {
  label: string;
  cmd: string;
  preMessage: string;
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
    label: "➕ Nuova prenotazione",
    to: "/admin/reservations/manage",
    hint: "Apri il form prenotazione",
  },
  {
    label: "▶️ Inizio servizio",
    to: "/admin/service/start",
    hint: "Apri la pagina di avvio servizio",
  },
  {
    label: "⏹️ Fine servizio",
    to: "/admin/service/end",
    hint: "Apri la chiusura servizio",
  },
  {
    label: "🗒️ Briefing",
    to: "/admin/ops/briefing",
    hint: "Apri briefing operativo",
  },
  {
    label: "📌 Debrief",
    to: "/admin/ops/debrief",
    hint: "Apri debrief operativo",
  },
  {
    label: "📦 Ordini servizio",
    to: "/admin/service-orders",
    hint: "Apri ordini di servizio",
  },
  {
    label: "📡 Cockpit Live",
    to: "/admin/cockpit-live",
    hint: "Apri cockpit live",
  },
];

const QUICK_COMMANDS: QuickCommand[] = [
  {
    label: "📅 Oggi",
    cmd: "Fammi un riepilogo operativo di oggi: prenotazioni, arrivi, criticità e checklist finale.",
    preMessage: "📅 Ok. Ti preparo il riepilogo di oggi…",
  },
  {
    label: "⏳ Arrivi 30m",
    cmd: "Ho arrivi nei prossimi 30 minuti? Dammi una lista breve con orario, nome, pax e note.",
    preMessage: "⏳ Controllo i prossimi arrivi…",
  },
  {
    label: "🪑 Tavoli",
    cmd: "Situazione tavoli adesso: cosa è libero, cosa sta arrivando, e cosa devo controllare subito.",
    preMessage: "🪑 Controllo la sala…",
  },
  {
    label: "📡 Sala adesso",
    cmd: "Dammi una fotografia della sala adesso: tempi, code, punti critici e azioni consigliate.",
    preMessage: "📡 Un attimo, ti preparo la fotografia della sala…",
  },
  {
    label: "✅ Checklist",
    cmd: "Fammi una checklist semplice (prima, durante, dopo) per gestire il servizio senza dimenticare nulla.",
    preMessage: "✅ Ti preparo una checklist semplice…",
  },
];

const generateId = () =>
  `msg_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;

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

  const headerButtons = [
    { icon: "?", title: "Esempi", onClick: showHelp, active: false },
    {
      icon: voiceEnabled ? "🔊" : "🔈",
      title: voiceEnabled ? "Voce ON" : "Voce OFF",
      onClick: toggleVoice,
      active: voiceEnabled,
    },
    {
      icon: autoListen ? "🎙️" : "🎤",
      title: autoListen ? "Dettatura ON" : "Dettatura OFF",
      onClick: toggleListen,
      active: autoListen,
    },
    {
      icon: compact ? "▢" : "▣",
      title: compact ? "Espandi" : "Compatta",
      onClick: () => setCompact((prev) => !prev),
      active: false,
    },
    { icon: "🧹", title: "Pulisci", onClick: handleClear, active: false },
    {
      icon: "✕",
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
            className={`flex items-center gap-2 rounded-full px-4 py-2 text-[14px] font-semibold transition-all shadow-[0_0_18px_rgba(56,189,248,0.28)]
              ${
                restaurantId
                  ? "bg-gradient-to-r from-cyan-400 to-sky-500 text-slate-950 hover:brightness-110"
                  : "bg-gray-400 text-gray-800 opacity-80"
              }
            `}
            title={
              restaurantId
                ? "Apri assistente"
                : "Seleziona un ristorante per iniziare"
            }
          >
            <span className="h-7 w-7 rounded-full bg-slate-950/90 flex items-center justify-center text-[16px]">
              🤖
            </span>
            <span>Assistente</span>
          </button>
        </div>
      )}

      <AnimatePresence>
        {open && (
          <motion.div
            className="fixed right-6 bottom-6 z-[9999] flex justify-end"
            initial={{ opacity: 0, scale: 0.96, x: 20, y: 20 }}
            animate={{ opacity: 1, scale: 1, x: 0, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, x: 20, y: 20 }}
            transition={{ type: "spring", stiffness: 260, damping: 22 }}
          >
            <div
              className={`relative w-[580px] max-w-[96vw] ${panelHeightClass} rounded-3xl border border-cyan-400/45 bg-gradient-to-b from-[#050816] via-[#020711] to-[#03030a] shadow-[0_0_34px_rgba(56,189,248,0.32)] text-slate-50 flex flex-col overflow-hidden`}
            >
              <header className="flex items-center justify-between px-5 py-3 border-b border-cyan-400/35 bg-black/70">
                <div className="flex items-center gap-3">
                  <div className="h-9 w-9 rounded-full bg-gradient-to-br from-cyan-400 via-sky-400 to-violet-500 flex items-center justify-center shadow-[0_0_16px_rgba(129,140,248,0.45)] text-[18px]">
                    🤖
                  </div>
                  <div className="leading-tight">
                    <div className="text-[15px] font-semibold">
                      WePax Assistant
                    </div>
                    <div className="text-[12px] text-cyan-200/80">
                      {restaurantId
                        ? "Pronto per aiutarti"
                        : "Seleziona un ristorante per iniziare"}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  {headerButtons.map((btn, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={btn.onClick}
                      title={btn.title}
                      aria-label={btn.title}
                      className={`h-8 w-8 rounded-full border flex items-center justify-center text-[13px] transition-all ${
                        btn.active
                          ? "border-emerald-400 bg-emerald-500/12 text-emerald-200 shadow-[0_0_10px_rgba(16,185,129,0.4)]"
                          : "border-cyan-300/60 text-cyan-100 hover:bg-cyan-400/8 hover:border-cyan-200"
                      }`}
                    >
                      {btn.icon}
                    </button>
                  ))}
                </div>
              </header>

              <div className="px-5 pt-2 pb-2 border-b border-cyan-400/25 bg-black/60">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[12px] text-cyan-200/90">
                    Azioni operative rapide
                  </span>
                  <span className="text-[11px] text-cyan-200/60">
                    {!hasSpeechInput
                      ? "Dettatura non supportata"
                      : autoListen
                        ? "🎙️ Dettatura attiva"
                        : "🎤 Dettatura pronta"}
                  </span>
                </div>

                <div className="flex flex-wrap gap-2 text-[12px]">
                  {QUICK_ACTIONS.map((act) => (
                    <button
                      key={act.label}
                      onClick={() => handleQuickAction(act)}
                      title={act.hint}
                      className="px-3 py-1.5 rounded-full bg-slate-950/80 border border-cyan-400/55 hover:bg-cyan-500/8 hover:shadow-[0_0_10px_rgba(56,189,248,0.35)] transition-all"
                    >
                      {act.label}
                    </button>
                  ))}
                </div>
              </div>

              {error && (
                <div className="px-5 py-2 bg-red-950/35 border-b border-red-700/45 text-red-200 text-[13px]">
                  {error}
                </div>
              )}

              <div className="flex-1 flex flex-col px-5 py-3 min-h-0">
                <div
                  ref={scrollRef}
                  className="relative flex-1 space-y-3 overflow-y-auto pr-1 text-[15px] leading-relaxed custom-scroll"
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
                      <div className="inline-flex items-center gap-2 rounded-2xl bg-slate-950/80 border border-cyan-400/55 px-3 py-2 text-[14px] text-cyan-100">
                        <span className="h-2 w-2 rounded-full bg-cyan-400 animate-pulse" />
                        <span>Sto preparando la risposta…</span>
                      </div>
                    </div>
                  )}

                  {unseenCount > 0 && !isAtBottom && (
                    <button
                      type="button"
                      onClick={scrollToBottom}
                      className="sticky bottom-3 ml-auto mr-1 block rounded-full border border-cyan-300/40 bg-black/75 backdrop-blur px-3 py-2 text-[12px] text-cyan-50 shadow-[0_0_14px_rgba(56,189,248,0.25)] hover:bg-black/85 transition-all"
                      title="Vai all’ultima risposta"
                    >
                      ↓ Nuove risposte {unseenCount > 1 ? `(${unseenCount})` : ""}
                    </button>
                  )}
                </div>
              </div>

              <footer className="px-5 pb-3 pt-2 border-t border-cyan-400/30 bg-black/80">
                <div className="mb-2 flex flex-wrap gap-2 text-[11px] text-cyan-200/80">
                  {QUICK_COMMANDS.map((cmd) => (
                    <button
                      key={cmd.cmd}
                      onClick={() => handleQuickCommandClick(cmd)}
                      className="px-2 py-1 rounded-full border border-cyan-300/35 bg-slate-950/70 hover:bg-cyan-500/8 transition-all"
                    >
                      {cmd.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-end gap-2.5">
                  <button
                    type="button"
                    onClick={toggleListen}
                    disabled={!hasSpeechInput}
                    className={`h-10 w-10 rounded-2xl border flex items-center justify-center text-[15px] transition-all ${
                      !hasSpeechInput
                        ? "border-slate-700 text-slate-500 cursor-not-allowed"
                        : autoListen
                          ? "border-emerald-400 bg-emerald-500/18 text-emerald-100 shadow-[0_0_10px_rgba(16,185,129,0.35)]"
                          : "border-cyan-400/70 text-cyan-100 hover:bg-cyan-500/8"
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
                    {autoListen ? "🎙️" : "🎤"}
                  </button>

                  <div className="flex-1">
                    <textarea
                      ref={inputRef}
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      onKeyDown={handleKeyDown}
                      placeholder='Scrivi qui oppure detta col microfono. Esempio: "riepilogo di oggi"'
                      rows={4}
                      className="w-full rounded-2xl bg-slate-950/80 border border-cyan-400/60 px-3 py-2.5 text-[15px] leading-relaxed text-cyan-50 placeholder:text-cyan-200/55 outline-none focus:border-cyan-200 focus:ring-1 focus:ring-cyan-300/60 resize-none"
                      aria-label="Input chat"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={handleSend}
                    disabled={loading || !input.trim()}
                    className="h-10 px-4 rounded-2xl bg-gradient-to-r from-cyan-400 to-sky-400 text-[14px] font-semibold text-slate-950 shadow-[0_0_16px_rgba(56,189,248,0.35)] disabled:opacity-50 disabled:shadow-none disabled:cursor-not-allowed hover:brightness-110 transition-all mb-0.5"
                    aria-label="Invia"
                  >
                    Invia
                  </button>
                </div>

                <div className="mt-1.5 flex items-center justify-between gap-3 text-[11px]">
                  <div className="text-cyan-200/80">
                    {voiceStatus === "listening"
                      ? "🎙️ Ti ascolto e scrivo nel campo qui sopra."
                      : voiceStatus === "processing"
                        ? "📝 Testo aggiornato. Premi Invia quando vuoi."
                        : voiceStatus === "error"
                          ? "⚠️ Controlla microfono e permessi del browser."
                          : "Tip: attiva il microfono e detta il testo in modo naturale."}
                  </div>
                  <div className="text-cyan-200/60">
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
          width: 6px;
        }
        .custom-scroll::-webkit-scrollbar-thumb {
          background: linear-gradient(
            to bottom,
            rgba(56, 189, 248, 0.78),
            rgba(129, 140, 248, 0.7)
          );
          border-radius: 999px;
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
  const baseClasses =
    "max-w-[84%] whitespace-pre-wrap px-4 py-2.5 rounded-2xl";
  const userClasses =
    "bg-gradient-to-r from-cyan-400 to-emerald-400 text-slate-950 shadow-[0_0_14px_rgba(56,189,248,0.28)]";
  const assistantClasses = isSystem
    ? "bg-slate-950/85 border border-violet-400/55 text-violet-50 opacity-90"
    : "bg-slate-950/85 border border-cyan-400/50 text-cyan-50";

  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
      <div className={`${baseClasses} ${isUser ? userClasses : assistantClasses}`}>
        <div>{children}</div>

        {!isUser && !!ctaLabel && typeof onCtaClick === "function" && (
          <div className="mt-3 flex justify-end">
            <button
              type="button"
              onClick={onCtaClick}
              className="inline-flex items-center gap-2 rounded-full border border-cyan-300/35 bg-cyan-500/10 px-3 py-1.5 text-[12px] text-cyan-50 hover:bg-cyan-500/16 hover:border-cyan-200/50 transition-all"
              title={ctaLabel}
            >
              <span className="text-[13px]">➡️</span>
              <span className="font-semibold">{ctaLabel}</span>
            </button>
          </div>
        )}

        {showFeedback && !isUser && (
          <div className="mt-2 flex items-center justify-end gap-1.5">
            <button
              type="button"
              onClick={() => onFeedback?.(1)}
              title="Utile"
              className={`h-7 w-7 rounded-full border text-[12px] transition-all ${
                feedbackValue === 1
                  ? "border-emerald-400 bg-emerald-500/12 text-emerald-200 shadow-[0_0_10px_rgba(16,185,129,0.35)]"
                  : "border-cyan-300/35 text-cyan-100 hover:bg-cyan-400/8"
              }`}
            >
              👍
            </button>
            <button
              type="button"
              onClick={() => onFeedback?.(-1)}
              title="Non utile"
              className={`h-7 w-7 rounded-full border text-[12px] transition-all ${
                feedbackValue === -1
                  ? "border-rose-400 bg-rose-500/12 text-rose-200 shadow-[0_0_10px_rgba(244,63,94,0.32)]"
                  : "border-cyan-300/35 text-cyan-100 hover:bg-cyan-400/8"
              }`}
            >
              👎
            </button>
            {feedbackValue !== 0 && (
              <button
                type="button"
                onClick={() => onFeedback?.(0)}
                title="Annulla"
                className="h-7 px-2 rounded-full border border-cyan-300/28 text-[11px] text-cyan-100 hover:bg-cyan-400/8 transition-all"
              >
                Annulla
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}