"use client";

import Image from "next/image";
import { useEffect, useRef, useState, useCallback, useMemo } from "react";
import type { KeyboardEventHandler } from "react";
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
  Plus,
  Play,
  Square,
  ClipboardList,
  Boxes,
  Radar,
  CalendarDays,
  Clock3,
  Armchair,
  Sparkles,
  SendHorizonal,
  ChevronDown,
  PanelRightClose,
  PanelRightOpen,
  ChevronsUpDown,
  Minimize2,
  Maximize2,
  LayoutGrid,
  Users,
  AlertTriangle,
  MessageCircle,
  CheckCircle2,
} from "lucide-react";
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
  type QuickCategoryKey,
  type HeaderButtonTone,
  ADMIN_DASH_CANONICAL,
  ADMIN_DASH_LEGACY,
  canonicalizeAdminDashboardPath,
  prefersReducedMotion,
  formatConversationDivider,
  headerButtonClass,
  isPathSelected,
  labelForSuggestedNav,
  deriveSuggestedTarget,
  deriveModuleKey,
  derivePageKey,
  moduleAccent,
  sidebarPageLabel,
  quickCategoryLabel,
  quickCategoryClass,
  shouldShowConversationDivider,
} from "./assistant-widget/ui-helpers";
import {
  type FeedbackRating,
  MessageBubble,
  TimeDivider,
} from "./assistant-widget/AssistantMessageBubble";
import NoraAvatar from "./assistant-widget/NoraAvatar";

// ============================================
// TYPES
// ============================================

type VoiceSessionStatus =
  | "idle"
  | "ready"
  | "listening"
  | "processing"
  | "autosending"
  | "error";
type InputOrigin = "text" | "voice";
type PanelWidthMode = "default" | "wide";
type WidgetViewMode = "dock" | "focus";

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

type HeaderButton = {
  title: string;
  onClick: () => void;
  active?: boolean;
  icon: any;
  tone?: HeaderButtonTone;
};

// ============================================
// HELPERS
// ============================================

const ASSISTANT_NAME = "Nora";
const VOICE_AUTO_SEND_DELAY_MS = 2000;
const SPEECH_RESUME_GUARD_MS = 1100;
const WAKE_WORD_VARIANTS = ["nora", "norah"];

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
    .replace(/`{1,3}/g, " ")
    .replace(/[\\/*_|~^#]+/g, " ")
    .replace(/https?:\/\/\S+/gi, " ")
    .replace(/\[[^\]]*]\([^)]+\)/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/__(.*?)__/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/(^|\n)•\s+/g, "$1")
    .replace(/(^|\n)-\s+/g, "$1")
    .replace(/\bHACCP\b/g, "acca ci acca pi")
    .replace(/[()[\]{}<>]/g, " ")
    .replace(/[;,/]+/g, " ")
    .replace(/\s*[:]\s*/g, ". ")
    .replace(/\s*[|]+\s*/g, ". ")
    .replace(/\s*[–—-]\s*/g, ", ")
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
        "Ti aiuto sulla pagina HACCP aperta.",
        "",
        "• controlla il riquadro mancanti",
        "• apri la fase attiva",
        "• chiudi prima il punto più urgente",
      ].join("\n");
    }

    if (
      q.includes("fuori range") ||
      q.includes("asset fuori range") ||
      q.includes("temperature")
    ) {
      return [
        "Ti guido sulle temperature HACCP.",
        "",
        "• apri la fase Temperature",
        "• guarda il riepilogo del giorno",
        "• controlla gli asset fuori range",
      ].join("\n");
    }

    return [
      "Ti aiuto sulla pagina HACCP aperta.",
      "",
      "• parti dal quadro del giorno",
      "• guarda mancanti e fase attiva",
      "• entra nel blocco che richiede attenzione",
    ].join("\n");
  }

  if (moduleKey === "service_start") {
    return [
      "Sei in Inizio servizio.",
      "",
      "• controlla squadra e carico",
      "• verifica tavoli e moduli collegati",
      "• chiudi un blocco alla volta",
    ].join("\n");
  }

  if (moduleKey === "service_end") {
    return [
      "Sei in Fine servizio.",
      "",
      "• controlla cosa resta aperto",
      "• chiudi consegne e note",
      "• lascia il turno pulito",
    ].join("\n");
  }

  if (moduleKey === "tables") {
    return [
      "Sei nella gestione tavoli.",
      "",
      "• controlla l’area attiva",
      "• verifica tavoli e arrivi",
      "• apri il tavolo che ti interessa",
    ].join("\n");
  }

  return [
    "Ti aiuto sulla schermata aperta.",
    "",
    `• modulo: ${uiContext.moduleKey || "corrente"}`,
    `• percorso: ${uiContext.pathname || "non disponibile"}`,
  ].join("\n");
}

const HELP_MESSAGE: ChatMessage = {
  id: "help",
  role: "assistant",
  kind: "help",
  content: [
    "Prova così:",
    '• "cosa devo fare qui?"',
    '• "aprimi HACCP"',
    '• "riepilogo di oggi"',
    '• "come siamo messi in sala?"',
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
    label: "Tavoli",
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
    label: "Centro controllo",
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
    label: "Staff",
    to: "/admin/staff",
    hint: "Apri la sezione staff",
    icon: Boxes,
    category: "staff",
  },
  {
    label: "Eventi",
    to: "/admin/events",
    hint: "Apri eventi e preventivi",
    icon: Sparkles,
    category: "events",
  },
];

const QUICK_COMMANDS: QuickCommand[] = [
  {
    label: "Oggi",
    cmd: "Fammi un riepilogo operativo di oggi: prenotazioni, arrivi e criticità.",
    preMessage: "Ti preparo il riepilogo di oggi…",
    icon: CalendarDays,
  },
  {
    label: "Prenotazioni giorno",
    cmd: "Dammi l’elenco delle prenotazioni del giorno con orario, nome, pax, area, stato e note importanti. Chiudi con totale prenotazioni e totale coperti.",
    preMessage: "Recupero le prenotazioni del giorno…",
    icon: ClipboardList,
  },
  {
    label: "Pax per area",
    cmd: "Dammi i pax del giorno divisi per area. Voglio una lettura operativa breve con area, pax previsti e punto di attenzione se noti squilibri.",
    preMessage: "Controllo i pax per area…",
    icon: Users,
  },
  {
    label: "Prenotazioni per area",
    cmd: "Dammi il numero di prenotazioni del giorno divise per area, con una lettura rapida di carico per ogni zona.",
    preMessage: "Controllo le prenotazioni per area…",
    icon: LayoutGrid,
  },
  {
    label: "Ritardi",
    cmd: "Controlla se ci sono ritardi, tavoli in attesa o prenotazioni del giorno che richiedono attenzione immediata. Se trovi criticità, dimmi prima quelle.",
    preMessage: "Controllo eventuali ritardi e punti critici…",
    icon: AlertTriangle,
  },
  {
    label: "Arrivi 30m",
    cmd: "Ho arrivi nei prossimi 30 minuti? Dammi una lista breve con orario, nome, pax e note.",
    preMessage: "Controllo i prossimi arrivi…",
    icon: Clock3,
  },
  {
    label: "Sala adesso",
    cmd: "Dammi una fotografia della sala adesso: tempi, code e punti critici.",
    preMessage: "Ti preparo la fotografia della sala…",
    icon: Radar,
  },
];

const generateId = () =>
  `msg_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;

export default function AssistantWidget() {
  const pathname = usePathname();
  const router = useRouter();

  const restaurantStoreSnapshot = useRestaurantStore((s: any) => pickStoreSnapshot(s));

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

  const [open, setOpen] = useState(false);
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

  useEffect(() => {
    setMessages((prev) => {
      if (!prev.length) return [welcomeMessage];
      if (prev[0]?.id !== "welcome") return prev;
      return [{ ...welcomeMessage, timestamp: prev[0].timestamp || Date.now() }, ...prev.slice(1)];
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
    };

    syncLocalVoice();

    const onLocalVoiceChanged = () => {
      syncLocalVoice();
    };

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
    };
  }, []);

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
    [voiceRuntime.canSpeakReplies, voiceRuntime.profileId, startListeningCycle, stopVoiceListening],
  );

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
            content: "Va bene, ti porto lì.",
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
          setVoiceSessionActive(false);
          setVoiceSessionStatus(autoListenRef.current ? "ready" : "idle");
          return;
        }
      }

      if (!restaurantId) {
        const warn =
          "Per usare Nora devi prima selezionare un ristorante.";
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

        await speakIfEnabled(aiContent);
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

  const handleKeyDown: KeyboardEventHandler<HTMLTextAreaElement> = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void handleSend();
    }
  };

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

  const closeWidget = useCallback(() => {
    hardResetVoiceState();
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
      icon: Eraser,
      title: "Pulisci",
      onClick: handleClear,
      active: false,
      tone: "neutral",
    },
    {
      icon: X,
      title: "Chiudi",
      onClick: closeWidget,
      active: false,
      tone: "danger",
    },
  ];

  const panelWidthClass =
    widthMode === "wide" ? "w-[920px]" : "w-[748px]";

  const voiceUi = useMemo(() => {
    if (!voiceRuntime.listenSupported) {
      return {
        label: "Solo testo",
        shortLabel: "",
        hint: "",
        dotClass: "bg-white/35",
        pillClass: "border-white/12 bg-white/[0.06] text-white/76",
        footerBadgeClass: "border-white/12 bg-white/[0.06] text-white/78",
      };
    }

    if (voiceSessionStatus === "error") {
      return {
        label: "Microfono da controllare",
        shortLabel: "",
        hint:
          voiceRuntime.engine === "local"
            ? "Controlla la voce."
            : "Controlla i permessi del browser.",
        dotClass:
          "bg-rose-400 shadow-[0_0_14px_rgba(244,63,94,0.6)]",
        pillClass:
          "border-rose-300/24 bg-rose-400/14 text-rose-100",
        footerBadgeClass:
          "border-rose-300/24 bg-rose-400/14 text-rose-100",
      };
    }

    if (voiceSessionStatus === "processing" && isAssistantSpeakingRef.current) {
      return {
        label: `${ASSISTANT_NAME} sta parlando`,
        shortLabel: "",
        hint: "Ti rispondo e poi torno pronta.",
        dotClass:
          "bg-violet-300 shadow-[0_0_14px_rgba(196,181,253,0.55)]",
        pillClass:
          "border-violet-300/24 bg-violet-400/14 text-violet-100",
        footerBadgeClass:
          "border-violet-300/24 bg-violet-400/14 text-violet-100",
      };
    }

    if (voiceSessionStatus === "processing") {
      return {
        label: "Sto preparando la risposta",
        shortLabel: "",
        hint: "Sto leggendo la richiesta sulla schermata attiva.",
        dotClass:
          "bg-violet-300 shadow-[0_0_14px_rgba(196,181,253,0.55)]",
        pillClass:
          "border-violet-300/24 bg-violet-400/14 text-violet-100",
        footerBadgeClass:
          "border-violet-300/24 bg-violet-400/14 text-violet-100",
      };
    }

    if (voiceSessionStatus === "autosending") {
      return {
        label: "Richiesta in partenza",
        shortLabel: "",
        hint: "Comando raccolto e inviato.",
        dotClass:
          "bg-emerald-400 shadow-[0_0_14px_rgba(52,211,153,0.75)]",
        pillClass:
          "border-emerald-300/24 bg-emerald-400/14 text-emerald-100",
        footerBadgeClass:
          "border-emerald-300/24 bg-emerald-400/14 text-emerald-100",
      };
    }

    if (voiceSessionStatus === "listening" || voiceSessionActive) {
      return {
        label: "Nora in ascolto",
        shortLabel: "",
        hint: "Parla con calma. Quando ti fermi preparo l’invio.",
        dotClass:
          "bg-emerald-400 shadow-[0_0_14px_rgba(52,211,153,0.75)]",
        pillClass:
          "border-emerald-300/24 bg-emerald-400/14 text-emerald-100",
        footerBadgeClass:
          "border-emerald-300/24 bg-emerald-400/14 text-emerald-100",
      };
    }

    if (autoListen) {
      return {
        label: "Nora pronta",
        shortLabel: "",
        hint: `Di' “${prettifyRestaurantLabel(WAKE_WORD)}” e poi la richiesta.`,
        dotClass:
          "bg-cyan-300 shadow-[0_0_14px_rgba(103,232,249,0.45)]",
        pillClass:
          "border-cyan-300/24 bg-cyan-400/14 text-cyan-100",
        footerBadgeClass:
          "border-cyan-300/24 bg-cyan-400/14 text-cyan-100",
      };
    }

    return {
      label: "",
      shortLabel: "",
      hint: "",
      dotClass: "bg-white/45",
      pillClass: "border-white/12 bg-white/[0.06] text-white/78",
      footerBadgeClass: "border-white/12 bg-white/[0.06] text-white/78",
    };
  }, [voiceRuntime, voiceSessionStatus, voiceSessionActive, autoListen]);

  if (!isAdminRoute) return null;

  const rootWrapClass =
    viewMode === "focus"
      ? "fixed inset-0 z-[9999] flex items-center justify-center bg-[rgba(2,6,18,0.82)] p-5 backdrop-blur-[14px]"
      : "fixed right-5 bottom-5 z-[9999] flex justify-end";

  const panelShellClass =
    viewMode === "focus"
      ? "relative w-[min(1140px,96vw)] h-[min(92vh,960px)]"
      : `relative ${panelWidthClass} max-w-[96vw] h-[86vh]`;

  const restaurantFooterLabel = restaurantDisplayName
    ? restaurantDisplayName
    : restaurantId
      ? "Ristorante attivo"
      : "Seleziona un ristorante";

  const assistantHeaderTitle = restaurantDisplayName
    ? `${ASSISTANT_NAME} per ${restaurantDisplayName}`
    : ASSISTANT_NAME;

  const assistantHeaderSubtitle = "Dimmi come posso esserti utile";

  const utilityToggleLabel = showUtilityBar
    ? "Chiudi scorciatoie"
    : "Apri scorciatoie";

  return (
    <>
      {!open && (
        <div className="fixed bottom-[4px] right-[8px] z-[9999]">
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label={`Apri ${ASSISTANT_NAME}`}
            title={
              restaurantId
                ? `Apri ${ASSISTANT_NAME}`
                : "Seleziona un ristorante per iniziare"
            }
            className="group relative block border-0 bg-transparent p-0 shadow-none"
          >
            <div className="relative h-[200px] w-[160px]">
              <Image
                src="/avatars/nora.png"
                alt={ASSISTANT_NAME}
                fill
                priority
                sizes="160px"
                draggable={false}
                className={`select-none object-contain transition-transform duration-200 ${
                  restaurantId
                    ? "opacity-100 drop-shadow-[0_18px_36px_rgba(0,0,0,0.42)] group-hover:scale-[1.03]"
                    : "opacity-70 grayscale-[0.1] drop-shadow-[0_12px_24px_rgba(0,0,0,0.30)]"
                }`}
              />
            </div>
          </button>
        </div>
      )}

      <AnimatePresence>
        {open && (
          <motion.div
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
              <div className="relative flex h-full flex-col overflow-hidden rounded-[32px] border border-white/12 bg-[linear-gradient(180deg,rgba(7,11,22,0.99)_0%,rgba(5,8,18,0.995)_52%,rgba(3,5,14,1)_100%)] text-slate-50 shadow-[0_34px_120px_rgba(0,0,0,0.70)] backdrop-blur-2xl">
                <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(56,189,248,0.20),transparent_28%),radial-gradient(circle_at_bottom_right,rgba(16,185,129,0.17),transparent_24%),linear-gradient(180deg,rgba(255,255,255,0.035),transparent_18%,transparent_80%,rgba(255,255,255,0.02))]" />
                <div
                  className={`pointer-events-none absolute inset-x-0 top-0 h-36 bg-gradient-to-r ${accent.ring}`}
                />
                <div className="pointer-events-none absolute left-[-10%] top-[-18%] h-56 w-56 rounded-full bg-cyan-300/12 blur-3xl" />
                <div className="pointer-events-none absolute right-[-8%] top-[8%] h-48 w-48 rounded-full bg-emerald-300/11 blur-3xl" />

                <header className="relative border-b border-white/10 bg-[linear-gradient(180deg,rgba(255,255,255,0.095),rgba(255,255,255,0.03))] px-4 py-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-start gap-3.5">
                      <div className="relative shrink-0">
                        <div className="absolute inset-0 rounded-[26px] bg-[radial-gradient(circle_at_35%_35%,rgba(125,211,252,0.42),transparent_58%)] blur-md" />
                        <div className="absolute -inset-[2px] rounded-[26px] bg-[linear-gradient(135deg,rgba(255,255,255,0.16),rgba(56,189,248,0.24),rgba(16,185,129,0.14),rgba(255,255,255,0.08))] opacity-100" />
                        <NoraAvatar className="relative h-[62px] w-[62px] shrink-0 rounded-[24px] border border-white/16 bg-white/[0.06] p-1.5 drop-shadow-[0_16px_34px_rgba(0,0,0,0.42)]" />
                      </div>

                      <div className="min-w-0 pt-0.5">
                        <div className="flex min-w-0 flex-wrap items-center gap-2">
                          <h2 className="truncate text-[24px] font-semibold tracking-[0.005em] text-white [text-shadow:0_1px_24px_rgba(255,255,255,0.14)]">
                            {assistantHeaderTitle}
                          </h2>

                          {viewMode === "focus" && (
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-300/22 bg-cyan-300/10 px-2.5 py-1 text-[10px] font-semibold text-cyan-100/90 shadow-[0_10px_24px_rgba(56,189,248,0.10)]">
                              <MessageCircle className="h-3.5 w-3.5" />
                              <span>Solo assistente</span>
                            </span>
                          )}
                        </div>

                        <div className="mt-1 text-[13px] text-white/88">
                          {assistantHeaderSubtitle}
                        </div>

                        <div className="mt-2 text-[12px] text-white/70">
                          Ora sei in:{" "}
                          <span className="font-semibold text-emerald-200 [text-shadow:0_0_14px_rgba(74,222,128,0.18)]">
                            {currentSidebarPageLabel}
                          </span>
                        </div>

                        {voiceUi.hint ? (
                          <div className="mt-1.5 text-[11px] text-white/58">
                            {voiceUi.hint}
                          </div>
                        ) : null}
                      </div>
                    </div>

                    <div className="ml-2 flex shrink-0 flex-wrap items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => setShowUtilityBar((prev) => !prev)}
                        title={utilityToggleLabel}
                        aria-label={utilityToggleLabel}
                        className={`inline-flex h-10 items-center gap-1.5 rounded-[18px] border px-3 text-[11px] font-semibold transition-all ${headerButtonClass(
                          "utility",
                          showUtilityBar,
                        )}`}
                      >
                        <LayoutGrid className="h-[15px] w-[15px]" />
                        <span className="hidden sm:inline">Scorciatoie</span>
                        <ChevronsUpDown className="h-[13px] w-[13px]" />
                      </button>

                      {headerButtons.map((btn, idx) => {
                        const Icon = btn.icon;
                        return (
                          <button
                            key={idx}
                            type="button"
                            onClick={btn.onClick}
                            title={btn.title}
                            aria-label={btn.title}
                            className={`flex h-10 w-10 items-center justify-center rounded-[18px] border transition-all ${headerButtonClass(
                              btn.tone,
                              btn.active,
                            )}`}
                          >
                            <Icon className="h-[17px] w-[17px]" />
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {showUtilityBar && (
                    <div className="mt-3 space-y-2.5 rounded-[24px] border border-white/10 bg-[linear-gradient(180deg,rgba(255,255,255,0.06),rgba(255,255,255,0.03))] p-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.03),0_18px_36px_rgba(0,0,0,0.18)]">
                      <div className="-mx-1 overflow-x-auto pb-1">
                        <div className="flex min-w-max gap-1.5 px-1">
                          {(
                            [
                              "reservations",
                              "service",
                              "control",
                              "staff",
                              "events",
                            ] as QuickCategoryKey[]
                          ).map((key) => {
                            const openCat = activeQuickCategory === key;
                            return (
                              <button
                                key={key}
                                type="button"
                                onClick={() => setActiveQuickCategory(key)}
                                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-semibold whitespace-nowrap transition-all ${quickCategoryClass(
                                  key,
                                  openCat,
                                )}`}
                              >
                                <span>{quickCategoryLabel(key)}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="-mx-1 overflow-x-auto pb-1">
                        <div className="flex min-w-max gap-1.5 px-1">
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
                                className={`group inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-medium whitespace-nowrap transition-all ${
                                  isSelected
                                    ? "border-cyan-300/42 bg-[linear-gradient(180deg,rgba(56,189,248,0.28),rgba(14,165,233,0.18))] text-white shadow-[0_14px_30px_rgba(56,189,248,0.22)] ring-1 ring-cyan-300/18"
                                    : "border-white/10 bg-white/[0.055] text-white/76 hover:border-white/18 hover:bg-white/[0.10] hover:text-white"
                                }`}
                              >
                                <Icon className="h-3.5 w-3.5" />
                                <span>{act.label}</span>
                                {isCurrent && (
                                  <span className="inline-flex items-center gap-1">
                                    <span className="h-1.5 w-1.5 rounded-full bg-cyan-200 shadow-[0_0_12px_rgba(103,232,249,0.85)]" />
                                    <CheckCircle2 className="h-3.5 w-3.5 text-cyan-100/92" />
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}
                </header>

                {error && (
                  <div className="relative border-b border-amber-300/18 bg-[linear-gradient(180deg,rgba(251,191,36,0.12),rgba(251,191,36,0.07))] px-4 py-2 text-[12px] text-amber-100/94">
                    {error}
                  </div>
                )}

                <div className="relative flex min-h-0 flex-1 flex-col bg-[linear-gradient(180deg,rgba(5,10,20,0.38),rgba(255,255,255,0.02))] px-3 py-3">
                  <div className="pointer-events-none absolute inset-x-3 top-3 h-20 rounded-[24px] bg-[radial-gradient(circle_at_top,rgba(103,232,249,0.085),transparent_70%)] blur-2xl" />
                  <div className="pointer-events-none absolute inset-3 rounded-[26px] border border-white/[0.03]" />

                  <div
                    ref={scrollRef}
                    className="custom-scroll relative flex-1 space-y-3 overflow-y-auto px-1 pr-1 text-[14px] leading-relaxed"
                    role="log"
                    aria-live="polite"
                    aria-label="Messaggi della chat"
                  >
                    {messages.map((msg, index) => {
                      const isAssistantNormal =
                        msg.role === "assistant" &&
                        msg.kind === "normal" &&
                        !!msg.content?.trim();
                      const canFeedback =
                        isAssistantNormal && msg.id !== "welcome" && msg.id !== "help";
                      const fbVal: FeedbackRating = feedbackByMsgId[msg.id] ?? 0;

                      const suggested = isAssistantNormal
                        ? deriveSuggestedTarget(msg)
                        : null;
                      const ctaLabel = suggested
                        ? labelForSuggestedNav(suggested)
                        : null;

                      const previousTs =
                        index > 0 ? messages[index - 1]?.timestamp : undefined;
                      const showDivider = shouldShowConversationDivider(
                        msg.timestamp,
                        previousTs,
                      );

                      return (
                        <div key={msg.id} className="space-y-2">
                          {showDivider && (
                            <TimeDivider
                              label={formatConversationDivider(msg.timestamp)}
                            />
                          )}

                          <MessageBubble
                            role={msg.role}
                            isSystem={msg.kind !== "normal"}
                            showFeedback={canFeedback}
                            feedbackValue={fbVal}
                            onFeedback={(rating) => void handleFeedback(msg, rating)}
                            ctaLabel={ctaLabel || undefined}
                            timestamp={msg.timestamp}
                            restaurantName={restaurantDisplayName}
                            cleanAssistantTextForDisplay={cleanAssistantTextForDisplay}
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
                        </div>
                      );
                    })}

                    {loading && (
                      <div className="flex justify-start">
                        <div className="inline-flex items-center gap-2 rounded-[24px] rounded-bl-[10px] border border-cyan-300/20 bg-[linear-gradient(180deg,rgba(16,29,57,0.99),rgba(10,18,38,0.99))] px-3.5 py-2.5 text-[13px] text-cyan-50/98 shadow-[0_16px_34px_rgba(14,165,233,0.13)] backdrop-blur-md">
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
                        className="sticky bottom-3 ml-auto mr-1 block rounded-full border border-white/16 bg-black/56 px-3 py-1.5 text-[11px] text-white shadow-[0_18px_50px_rgba(0,0,0,0.35)] backdrop-blur-xl transition-all hover:bg-black/68"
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

                <footer className="relative border-t border-white/10 bg-[linear-gradient(180deg,rgba(255,255,255,0.042),rgba(255,255,255,0.068))] px-3 pb-3 pt-2.5">
                  {showUtilityBar && (
                    <div className="mb-2 -mx-1 overflow-x-auto pb-1">
                      <div className="flex min-w-max gap-1.5 px-1">
                        {QUICK_COMMANDS.map((cmd) => {
                          const Icon = cmd.icon;
                          const isSelected = lastQuickCommandCmd === cmd.cmd;

                          return (
                            <button
                              key={cmd.cmd}
                              type="button"
                              onClick={() => handleQuickCommandClick(cmd)}
                              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-[10px] font-medium whitespace-nowrap transition-all ${
                                isSelected
                                  ? "border-cyan-300/40 bg-[linear-gradient(180deg,rgba(56,189,248,0.26),rgba(14,165,233,0.16))] text-white shadow-[0_12px_26px_rgba(56,189,248,0.18)] ring-1 ring-cyan-300/16"
                                  : "border-white/10 bg-white/[0.055] text-white/74 hover:border-white/18 hover:bg-white/[0.10] hover:text-white"
                              }`}
                            >
                              <Icon className="h-3 w-3" />
                              <span>{cmd.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <div className="flex items-end gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        void toggleListen();
                      }}
                      disabled={!voiceRuntime.listenSupported}
                      className={`group relative flex h-12 w-12 shrink-0 items-center justify-center rounded-[20px] border transition-all ${
                        !voiceRuntime.listenSupported
                          ? "cursor-not-allowed border-white/8 bg-white/[0.04] text-white/30"
                          : autoListen
                            ? voiceSessionActive
                              ? "border-emerald-300/40 bg-[linear-gradient(180deg,rgba(16,185,129,0.28),rgba(5,150,105,0.18))] text-emerald-50 shadow-[0_0_30px_rgba(16,185,129,0.22)] ring-1 ring-emerald-300/16"
                              : "border-cyan-300/40 bg-[linear-gradient(180deg,rgba(56,189,248,0.28),rgba(14,165,233,0.18))] text-cyan-50 shadow-[0_0_30px_rgba(56,189,248,0.22)] ring-1 ring-cyan-300/16"
                            : "border-white/12 bg-white/[0.06] text-white/84 hover:border-white/18 hover:bg-white/[0.11] hover:text-white"
                      }`}
                      title={
                        !voiceRuntime.listenSupported
                          ? "Voce non disponibile in questo ambiente"
                          : autoListen
                            ? voiceSessionActive
                              ? "Nora in ascolto"
                              : voiceRuntime.canUseWakeWord
                                ? `Voice mode pronto. Di' "${WAKE_WORD}"`
                                : "Voice mode pronto"
                            : "Attiva voice mode"
                      }
                      aria-label="Microfono"
                    >
                      {autoListen ? (
                        <Mic className="h-[18px] w-[18px]" />
                      ) : (
                        <MicOff className="h-[18px] w-[18px]" />
                      )}
                    </button>

                    <div className="flex-1">
                      <div className="rounded-[28px] border border-white/14 bg-[linear-gradient(180deg,rgba(255,255,255,0.085),rgba(255,255,255,0.04))] p-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.05),0_18px_40px_rgba(0,0,0,0.24)]">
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
                              : "Scrivi una richiesta a Nora"
                          }
                          rows={2}
                          className="min-h-[60px] max-h-[150px] w-full resize-none rounded-[22px] border-0 bg-transparent px-3.5 py-3 text-[14px] leading-6 text-white placeholder:text-white/42 outline-none"
                          aria-label="Input chat"
                        />
                      </div>

                      <div className="mt-1.5 flex items-center justify-between gap-3 px-1 text-[10px]">
                        <div className="text-white/52">
                          {autoListen
                            ? voiceSessionActive
                              ? "Nora in ascolto"
                              : voiceRuntime.canUseWakeWord
                                ? `Attendo “${WAKE_WORD}”`
                                : voiceRuntime.statusLabel
                            : restaurantFooterLabel}
                        </div>

                        <div className="text-white/48">
                          Enter per inviare
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={handleSend}
                      disabled={loading || !input.trim()}
                      className="inline-flex h-12 min-w-[132px] shrink-0 items-center justify-center gap-2 rounded-[20px] border border-cyan-200/30 bg-[linear-gradient(135deg,#D8FBFF_0%,#9CF2FF_20%,#53E1FF_52%,#1FB8F4_78%,#0EA5E9_100%)] px-4 text-[13px] font-semibold text-slate-950 shadow-[0_18px_38px_rgba(14,165,233,0.28)] transition-all hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45 disabled:shadow-none"
                      aria-label="Invia"
                    >
                      <SendHorizonal className="h-4 w-4 shrink-0" />
                      <span className="truncate">Invia</span>
                    </button>
                  </div>
                </footer>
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
            rgba(148, 163, 184, 0.32),
            rgba(56, 189, 248, 0.34)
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