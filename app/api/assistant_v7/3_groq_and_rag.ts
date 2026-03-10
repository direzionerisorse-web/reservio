// app/api/assistant_v7/3_groq_and_rag.ts
// Cervello AI avanzato + RAG per WePax ULTRA OPERATOR v7
// SERVER-ONLY: usa service role, niente supabase client-side.

import { createClient } from "@supabase/supabase-js";
import { GET as getDirector2030ContextRoute } from "../director2030/context/route";

import {
  AssistantReply,
  AssistantAction,
  ReservationDraft,
  buildReply,
  conversationState,
  getActiveFlow,
  setActiveFlow,
  notificationManager,
  safeLogInteraction,
} from "./1_core";

import { ParsedIntent, parseUserMessageHeuristics } from "./2_nlp_and_parsing";
import { buildAssistantRoutingLogMeta } from "./assistant_logging";


// ============================================================
// EXPORT: TIPI PRINCIPALI
// ============================================================

export interface GroqBrainResult {
  reply: AssistantReply;
  parsedIntent: ParsedIntent;
  usedLLM: boolean;
  ragContext?: string;
  rawModelResponse?: any;
}

export type AssistantUiContext = {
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

type DocsAssistSource = {
  title: string;
  section: string;
  scope: "tenant" | "global";
  version: number;
};

type DocsAssistContextResult = {
  contextText: string;
  sources: DocsAssistSource[];
};

type DirectorContextSection = {
  status: "ready" | "partial" | "missing";
  facts: string[];
};

type DirectorContextSnapshot = {
  now: string;
  service_date: string;
  horizon_minutes: number;
  signals: {
    expected_pax: number;
    tasks_total: number;
    departments_count: number;
    coverage_ratio: number;
    checkin_ratio: number;
    peak_window: string | null;
    peak_in_minutes: number | null;
    briefing_excerpt: string | null;
  };
  sections: {
    pre_service: DirectorContextSection;
    live_service: DirectorContextSection;
    post_service: DirectorContextSection;
  };
  facts: string[];
};

interface GroqChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

interface GroqChatCompletionResponse {
  id: string;
  object: string;
  created: number;
  model: string;
  choices: Array<{
    index: number;
    message: {
      role: "assistant";
      content: string | null;
    };
    finish_reason: string | null;
  }>;
  usage?: Record<string, any>;
}

interface ModelPlannedAction {
  type: AssistantAction["type"];
  target?: string;
  payload?: any;
}

interface ModelPlannedReply {
  answer: string;
  action?: ModelPlannedAction | null;
  reservationDraftPatch?: Partial<ReservationDraft> | null;
  flow?: {
    type: string;
    step?: number;
  } | null;
  meta?: Record<string, any> | null;
}

type RagGateReason =
  | "local_context_sufficient"
  | "director_sufficient"
  | "memory_sufficient"
  | "docs_preferred"
  | "knowledge_gap"
  | "explicit_explanation_request"
  | "fallback_safety";

type RagGateDecision = {
  useRag: boolean;
  useDocs: boolean;
  useDirector: boolean;
  useMemory: boolean;
  reason: RagGateReason;
  confidence: number;
};

type TutorContextMeta = {
  contextLayersUsed: Array<"director" | "memory" | "docs" | "rag">;
  ragAttempted?: boolean;
  ragUsed?: boolean;
  ragSkippedReason?: string | null;
  docsAttempted?: boolean;
  docsUsed?: boolean;
  routingReason?: string | null;
  contextSufficiencyScore?: number | null;
  selectedProvider?: "groq" | "gemini" | null;
  selectedModel?: string | null;
};

// ============================================================
// CONFIG
// ============================================================

const GROQ_API_KEY =
  process.env.GROQ_API_KEY || process.env.NEXT_PUBLIC_GROQ_API_KEY || "";

const GROQ_BASE_URL =
  process.env.GROQ_BASE_URL || "https://api.groq.com/openai/v1";

const DEFAULT_GROQ_CHAT_MODEL =
  process.env.GROQ_CHAT_MODEL || "llama-3.3-70b-versatile";

/**
 * Enterprise 2030:
 * - embeddings Groq spesso non disponibili (404)
 * - di default li teniamo OFF, e li abiliti solo se vuoi (env)
 *
 * Per abilitarli:
 *   GROQ_EMBEDDINGS_ENABLED=true
 *   GROQ_EMBEDDINGS_MODEL=<modello supportato da Groq>
 */
const GROQ_EMBEDDINGS_ENABLED =
  String(process.env.GROQ_EMBEDDINGS_ENABLED || "").toLowerCase() === "true";

const DEFAULT_GROQ_EMBEDDINGS_MODEL =
  process.env.GROQ_EMBEDDINGS_MODEL || ""; // vuoto = disabilitato

const RAG_RPC_FUNCTION =
  process.env.RAG_RPC_FUNCTION || "match_assistant_knowledge";

/**
 * fallback “testuale” (se presente nel DB)
 * Se non esiste, fail-soft e RAG = vuoto
 */
const RAG_RPC_FUNCTION_TEXT =
  process.env.RAG_RPC_FUNCTION_TEXT || "match_assistant_knowledge_text";

const RAG_MAX_CHUNKS = Number(process.env.RAG_MAX_CHUNKS || 6);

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

// ============================================================
// DATE LOCALE (NO UTC)
// ============================================================

function getLocalISODate(d: Date = new Date()): string {
  const tzOffsetMs = d.getTimezoneOffset() * 60_000;
  const local = new Date(d.getTime() - tzOffsetMs);
  return local.toISOString().slice(0, 10);
}

// ============================================================
// UI CONTEXT HELPERS
// ============================================================

function sanitizeUiContext(
  input?: AssistantUiContext | null,
): AssistantUiContext | null {
  const raw = input && typeof input === "object" ? input : null;
  if (!raw) return null;

  const sourceRaw = String(raw.source || "unknown").trim().toLowerCase();
  const source: AssistantUiContext["source"] =
    sourceRaw === "widget" ||
    sourceRaw === "docs" ||
    sourceRaw === "sidebar" ||
    sourceRaw === "cockpit"
      ? sourceRaw
      : "unknown";

  const inputModeRaw = String(raw.inputMode || "text").trim().toLowerCase();
  const inputMode: AssistantUiContext["inputMode"] =
    inputModeRaw === "voice" ? "voice" : "text";

  return {
    pathname: String(raw.pathname || "").trim().slice(0, 220),
    pageKey: String(raw.pageKey || "").trim().slice(0, 120) || "unknown",
    moduleKey: String(raw.moduleKey || "").trim().slice(0, 80) || "unknown",
    source,
    inputMode,
    doc: raw.doc
      ? {
          id: raw.doc.id,
          title: raw.doc.title
            ? String(raw.doc.title).trim().slice(0, 180)
            : null,
          section: raw.doc.section
            ? String(raw.doc.section).trim().slice(0, 220)
            : null,
          tags: Array.isArray(raw.doc.tags)
            ? raw.doc.tags
                .map((x) => String(x || "").trim())
                .filter(Boolean)
                .slice(0, 12)
            : null,
          excerpt: raw.doc.excerpt
            ? String(raw.doc.excerpt).trim().slice(0, 1200)
            : null,
        }
      : undefined,
  };
}

function compactUiContextForMeta(ctx?: AssistantUiContext | null) {
  if (!ctx) return null;
  return {
    pathname: ctx.pathname,
    pageKey: ctx.pageKey,
    moduleKey: ctx.moduleKey,
    source: ctx.source,
    inputMode: ctx.inputMode,
    docTitle: ctx.doc?.title || null,
    docSection: ctx.doc?.section || null,
    docTags: ctx.doc?.tags || null,
  };
}

function safeText(v: any, max = 200) {
  return String(v ?? "")
    .trim()
    .slice(0, Math.max(0, max));
}

function clamp01(n: number) {
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(1, n));
}

function elapsedMs(startedAt: number) {
  return Math.max(0, Date.now() - startedAt);
}

// ============================================================
// DOCS ASSIST CONTEXT
// ============================================================

function shouldUseDocsAssist(
  userMessage: string,
  parsed: ParsedIntent,
  uiContext?: AssistantUiContext | null,
) {
  const m = String(userMessage || "").toLowerCase().trim();
  const source = String(uiContext?.source || "").toLowerCase();

  if (source === "docs") return true;

  const hints = [
    "come faccio",
    "come si fa",
    "come funziona",
    "spiegami",
    "spiega",
    "procedura",
    "manuale",
    "guida",
    "istruzioni",
    "passaggi",
    "passaggio",
    "step",
    "cosa devo fare",
    "cosa faccio qui",
    "come uso",
    "come devo",
    "aiutami a capire",
    "haccp",
  ];

  if (hints.some((x) => m.includes(x))) return true;
  if (parsed.type === "help") return true;

  return false;
}

function buildDocsAssistQueryHints(
  question: string,
  context: AssistantUiContext | null,
): string[] {
  const parts: string[] = [];

  const q = safeText(question, 500);
  if (q) parts.push(q);

  const moduleKey = safeText(context?.moduleKey, 80);
  if (moduleKey) parts.push(moduleKey.replace(/[_-]+/g, " "));

  const pageKey = safeText(context?.pageKey, 120);
  if (pageKey) parts.push(pageKey.replace(/[_-]+/g, " "));

  const pathname = safeText(context?.pathname, 220);
  if (pathname) parts.push(pathname.replace(/\//g, " "));

  const docTitle = safeText(context?.doc?.title, 180);
  if (docTitle) parts.push(docTitle);

  const docSection = safeText(context?.doc?.section, 220);
  if (docSection) parts.push(docSection);

  if (Array.isArray(context?.doc?.tags)) {
    for (const tag of context.doc.tags) {
      const t = safeText(tag, 60);
      if (t) parts.push(t);
    }
  }

  return Array.from(new Set(parts.map((x) => x.trim()).filter(Boolean))).slice(
    0,
    16,
  );
}

function scoreDocsAssistDoc(q: string, d: any, context?: AssistantUiContext | null) {
  const query = (q || "").toLowerCase();
  const title = String(d?.title || "").toLowerCase();
  const section = String(d?.section || "").toLowerCase();
  const content = String(d?.content || "").toLowerCase();
  const tags = Array.isArray(d?.tags)
    ? d.tags.map((x: any) => String(x || "").toLowerCase())
    : [];

  let s = 0;
  if (title.includes(query)) s += 10;
  if (section.includes(query)) s += 6;

  const words = query.split(/\s+/).filter(Boolean).slice(0, 12);
  for (const w of words) {
    if (w.length < 3) continue;
    if (title.includes(w)) s += 4;
    if (section.includes(w)) s += 2;
    if (tags.some((t: string) => t.includes(w))) s += 3;
    if (content.includes(w)) s += 1;
  }

  const moduleKey = String(context?.moduleKey || "").toLowerCase().trim();
  if (moduleKey) {
    if (title.includes(moduleKey)) s += 4;
    if (section.includes(moduleKey)) s += 3;
    if (tags.some((t: string) => t.includes(moduleKey))) s += 3;
    if (content.includes(moduleKey)) s += 1;
  }

  const docTitle = String(context?.doc?.title || "").toLowerCase().trim();
  if (docTitle) {
    if (title.includes(docTitle)) s += 8;
    if (section.includes(docTitle)) s += 2;
  }

  const docSection = String(context?.doc?.section || "").toLowerCase().trim();
  if (docSection) {
    if (section.includes(docSection)) s += 8;
    if (title.includes(docSection)) s += 2;
  }

  if (Array.isArray(context?.doc?.tags)) {
    for (const tagRaw of context.doc.tags) {
      const tag = String(tagRaw || "").toLowerCase().trim();
      if (!tag) continue;
      if (tags.some((t: string) => t.includes(tag))) s += 4;
      if (title.includes(tag)) s += 2;
      if (section.includes(tag)) s += 2;
      if (content.includes(tag)) s += 1;
    }
  }

  return s;
}

function buildDocsAssistContextText(
  ranked: any[],
  context: AssistantUiContext | null,
) {
  const ctxHead: string[] = [];

  if (context?.moduleKey) ctxHead.push(`Modulo aperto: ${context.moduleKey}`);
  if (context?.pageKey) ctxHead.push(`Pagina: ${context.pageKey}`);
  if (context?.pathname) ctxHead.push(`Percorso: ${context.pathname}`);
  if (context?.source) ctxHead.push(`Origine richiesta: ${context.source}`);
  if (context?.inputMode) ctxHead.push(`Modalità input: ${context.inputMode}`);

  if (context?.doc?.title)
    ctxHead.push(`Documento collegato: ${context.doc.title}`);
  if (context?.doc?.section)
    ctxHead.push(`Sezione collegata: ${context.doc.section}`);
  if (Array.isArray(context?.doc?.tags) && context.doc.tags.length) {
    ctxHead.push(`Tag collegati: ${context.doc.tags.join(", ")}`);
  }
  if (context?.doc?.excerpt) {
    ctxHead.push(`Estratto collegato: ${context.doc.excerpt}`);
  }

  const docsText = ranked
    .map((d, i) => {
      const src = d.restaurant_id ? "TENANT" : "GLOBAL";
      const head = `Fonte ${i + 1} (${src}) — ${d.title} — ${d.section} — v${d.version ?? 1}`;
      const bodyTxt = String(d.content || "").slice(0, 2200);
      return `${head}\n${bodyTxt}`;
    })
    .join("\n\n---\n\n");

  if (!ctxHead.length) return docsText;

  return [
    "CONTESTO PAGINA/MODULO",
    ...ctxHead,
    "",
    "MANUALE OPERATIVO (estratti)",
    docsText,
  ].join("\n");
}

async function fetchDocsAssistContext(opts: {
  question: string;
  restaurantId?: string | null;
  uiContext?: AssistantUiContext | null;
}): Promise<DocsAssistContextResult> {
  try {
    const sb = sbAdmin();
    const restaurantId = opts.restaurantId ?? null;
    const uiContext = sanitizeUiContext(opts.uiContext ?? null);

    let tenantDocs: any[] = [];
    if (restaurantId) {
      const { data, error } = await sb
        .from("ai_docs")
        .select(
          "id,title,section,content,tags,restaurant_id,version,is_active,updated_at",
        )
        .eq("restaurant_id", restaurantId)
        .eq("is_active", true)
        .order("updated_at", { ascending: false })
        .limit(200);

      if (error) {
        console.warn("fetchDocsAssistContext tenant docs error:", error.message);
      } else {
        tenantDocs = (data || []) as any[];
      }
    }

    const { data: gData, error: gErr } = await sb
      .from("ai_docs")
      .select(
        "id,title,section,content,tags,restaurant_id,version,is_active,updated_at",
      )
      .is("restaurant_id", null)
      .eq("is_active", true)
      .order("updated_at", { ascending: false })
      .limit(200);

    if (gErr) {
      console.warn("fetchDocsAssistContext global docs error:", gErr.message);
    }

    const globalDocs = (gData || []) as any[];
    const pool = [...tenantDocs, ...globalDocs];
    if (!pool.length) return { contextText: "", sources: [] };

    const scoringQuery =
      buildDocsAssistQueryHints(opts.question, uiContext).join(" ").trim() ||
      opts.question;

    const ranked = pool
      .map((d) => ({ d, s: scoreDocsAssistDoc(scoringQuery, d, uiContext) }))
      .sort((a, b) => b.s - a.s)
      .slice(0, 4)
      .map((x) => x.d);

    if (!ranked.length) return { contextText: "", sources: [] };

    return {
      contextText: buildDocsAssistContextText(ranked, uiContext),
      sources: ranked.map((d) => ({
        title: String(d.title || "").trim() || "Documento",
        section: String(d.section || "").trim() || "Sezione",
        scope: d.restaurant_id ? "tenant" : "global",
        version: Number(d.version ?? 1) || 1,
      })),
    };
  } catch (err) {
    console.warn("fetchDocsAssistContext error (ignored):", err);
    return { contextText: "", sources: [] };
  }
}

// ============================================================
// DIRECTOR CONTEXT SOFT BRIDGE
// ============================================================

function shouldUseDirectorContext(
  userMessage: string,
  parsed: ParsedIntent,
  uiContext?: AssistantUiContext | null,
) {
  const m = String(userMessage || "").toLowerCase().trim();
  const pageKey = String(uiContext?.pageKey || "").toLowerCase().trim();
  const moduleKey = String(uiContext?.moduleKey || "").toLowerCase().trim();
  const pathname = String(uiContext?.pathname || "").toLowerCase().trim();
  const source = String(uiContext?.source || "").toLowerCase().trim();

  const operationalHints = [
    "priorità",
    "priorita",
    "come mi organizzo",
    "come organizzo",
    "da dove parto",
    "cosa controllo",
    "cosa controllare",
    "briefing",
    "debrief",
    "inizio servizio",
    "fine servizio",
    "servizio di oggi",
    "turno di oggi",
    "situazione operativa",
    "apertura",
    "chiusura",
    "pax attesi",
    "copertura",
    "check-in",
    "checkin",
    "picco",
    "pressione del servizio",
    "pressione servizio",
    "cosa guardo prima",
    "cosa faccio prima",
    "cosa faccio adesso",
    "cosa faccio ora",
  ];

  const timingHints = ["oggi", "adesso", "ora", "stasera", "tra poco", "subito"];

  const bookingOnlyHints = [
    "prenotazione",
    "prenotazioni",
    "nuova prenotazione",
    "modifica prenotazione",
    "cancella prenotazione",
    "telefono",
    "nome cliente",
    "numero di telefono",
    "tavolo",
    "tavoli",
    "calendario",
    "coperti",
    "posti",
    "4 pax",
    "2 pax",
  ];

  const pageHints = [
    "service_start",
    "service_end",
    "cockpit_live",
    "reorders",
    "ops_briefing",
    "ops_debrief",
  ];

  const pathHints = [
    "/service/start",
    "/service/end",
    "/cockpit-live",
    "/reorders",
    "/ops/briefing",
    "/ops/debrief",
  ];

  const isOperationalPage =
    pageHints.includes(pageKey) ||
    pageHints.includes(moduleKey) ||
    pathHints.some((x) => pathname.includes(x));

  const hasOperationalHint = operationalHints.some((x) => m.includes(x));
  const hasTimingHint = timingHints.some((x) => m.includes(x));
  const hasBookingOnlyHint =
    bookingOnlyHints.some((x) => m.includes(x)) && !hasOperationalHint;
  const cameFromDocs = source === "docs";

  if (parsed.type === "help") {
    return isOperationalPage || cameFromDocs || hasOperationalHint;
  }

  if (parsed.type === "check_status" || parsed.type === "check_today_status") {
    return true;
  }

  if (hasOperationalHint) return true;

  if (isOperationalPage && cameFromDocs) return true;
  if (isOperationalPage && hasTimingHint) return true;

  if (
    isOperationalPage &&
    !hasBookingOnlyHint &&
    (m.includes("oggi") || m.includes("adesso") || m.includes("ora"))
  ) {
    return true;
  }

  return false;
}

function getDirectorContextDate(_uiContext?: AssistantUiContext | null) {
  return getLocalISODate();
}

function directorContextHasUsefulData(
  snapshot: DirectorContextSnapshot | null | undefined,
) {
  if (!snapshot) return false;

  const s = snapshot.signals;
  const facts = Array.isArray(snapshot.facts)
    ? snapshot.facts.filter(Boolean)
    : [];

  const hasSignals =
    Number(s?.expected_pax || 0) > 0 ||
    Number(s?.tasks_total || 0) > 0 ||
    Number(s?.departments_count || 0) > 0 ||
    Number(s?.coverage_ratio || 0) > 0 ||
    Number(s?.checkin_ratio || 0) > 0 ||
    !!s?.peak_window ||
    !!s?.briefing_excerpt;

  const nonGenericFacts = facts.some(
    (f) =>
      !String(f || "")
        .toLowerCase()
        .includes("seleziona ristorante e data") &&
      !String(f || "")
        .toLowerCase()
        .includes("contesto operativo non disponibile") &&
      !String(f || "")
        .toLowerCase()
        .includes("nessun dato operativo inserito"),
  );

  return hasSignals || nonGenericFacts;
}

function compactDirectorContextForMeta(
  snapshot?: DirectorContextSnapshot | null,
) {
  if (!snapshot) return null;

  return {
    service_date: snapshot.service_date,
    horizon_minutes: snapshot.horizon_minutes,
    signals: {
      expected_pax: Number(snapshot.signals?.expected_pax || 0),
      tasks_total: Number(snapshot.signals?.tasks_total || 0),
      departments_count: Number(snapshot.signals?.departments_count || 0),
      coverage_ratio: Number(snapshot.signals?.coverage_ratio || 0),
      checkin_ratio: Number(snapshot.signals?.checkin_ratio || 0),
      peak_window: snapshot.signals?.peak_window || null,
      peak_in_minutes: snapshot.signals?.peak_in_minutes ?? null,
      briefing_excerpt: snapshot.signals?.briefing_excerpt || null,
    },
    facts_count: Array.isArray(snapshot.facts) ? snapshot.facts.length : 0,
    sections: {
      pre_service: snapshot.sections?.pre_service?.status || "missing",
      live_service: snapshot.sections?.live_service?.status || "missing",
      post_service: snapshot.sections?.post_service?.status || "missing",
    },
  };
}

function pctLabel(n: number | null | undefined) {
  const v = Number(n ?? 0);
  if (!Number.isFinite(v)) return "0%";
  return `${Math.round(v * 100)}%`;
}

function buildDirectorContextText(snapshot?: DirectorContextSnapshot | null) {
  if (!directorContextHasUsefulData(snapshot)) return "";

  const s = snapshot!.signals;
  const sec = snapshot!.sections;

  const lines: string[] = [];
  const seenFacts = new Set<string>();

  const normalizeFact = (value: unknown) =>
    String(value || "")
      .replace(/\s+/g, " ")
      .trim()
      .toLowerCase();

  const isGenericFact = (value: unknown) => {
    const f = normalizeFact(value);
    if (!f) return true;

    return (
      f.includes("seleziona ristorante e data") ||
      f.includes("contesto operativo non disponibile") ||
      f.includes("nessun dato operativo inserito")
    );
  };

  const pushSection = (title: string, items: unknown[], max = 4) => {
    const cleaned = items
      .map((x) => String(x || "").trim())
      .filter((x) => x.length > 0)
      .filter((x) => !isGenericFact(x))
      .filter((x) => {
        const key = normalizeFact(x);
        if (!key || seenFacts.has(key)) return false;
        seenFacts.add(key);
        return true;
      })
      .slice(0, max);

    if (!cleaned.length) return;

    lines.push(title);
    for (const item of cleaned) lines.push(`- ${item}`);
  };

  lines.push("CONTESTO_OPERATIVO_DEL_GIORNO");
  lines.push(`Data servizio: ${snapshot!.service_date}`);
  lines.push(`Orizzonte: ${snapshot!.horizon_minutes} minuti`);

  const signalLines: string[] = [];
  if (Number(s.expected_pax || 0) > 0) {
    signalLines.push(`Pax previsti: ${s.expected_pax}`);
  }
  if (Number(s.tasks_total || 0) > 0) {
    signalLines.push(`Service Orders attivi: ${s.tasks_total}`);
  }
  if (Number(s.departments_count || 0) > 0) {
    signalLines.push(`Reparti coinvolti: ${s.departments_count}`);
  }
  if (Number(s.coverage_ratio || 0) > 0) {
    signalLines.push(`Copertura pianificata: ${pctLabel(s.coverage_ratio)}`);
  }
  if (Number(s.checkin_ratio || 0) > 0) {
    signalLines.push(`Presenze registrate: ${pctLabel(s.checkin_ratio)}`);
  }
  if (s.peak_window) {
    signalLines.push(`Finestra di picco: ${s.peak_window}`);
  }
  if (typeof s.peak_in_minutes === "number" && Number.isFinite(s.peak_in_minutes)) {
    if (s.peak_in_minutes > 0) {
      signalLines.push(`Picco tra circa ${s.peak_in_minutes} minuti`);
    } else if (s.peak_in_minutes === 0) {
      signalLines.push("Picco in corso");
    } else {
      signalLines.push(
        `Picco iniziato da circa ${Math.abs(s.peak_in_minutes)} minuti`,
      );
    }
  }

  if (signalLines.length) {
    lines.push("SEGNALI_DEL_GIORNO");
    for (const x of signalLines) lines.push(`- ${x}`);
  }

  if (s.briefing_excerpt) {
    lines.push("BRIEFING");
    lines.push(`- ${String(s.briefing_excerpt).trim()}`);
  }

  pushSection("PRIMA_DEL_SERVIZIO", sec.pre_service?.facts ?? [], 4);
  pushSection("DURANTE_IL_SERVIZIO", sec.live_service?.facts ?? [], 4);
  pushSection("DOPO_IL_SERVIZIO", sec.post_service?.facts ?? [], 4);

  const extraFacts = Array.isArray(snapshot!.facts)
    ? snapshot!.facts
        .map((x) => String(x || "").trim())
        .filter((x) => x.length > 0)
        .filter((x) => !isGenericFact(x))
        .filter((x) => {
          const key = normalizeFact(x);
          if (!key || seenFacts.has(key)) return false;
          seenFacts.add(key);
          return true;
        })
        .slice(0, 6)
    : [];

  if (extraFacts.length) {
    lines.push("FATTI_OPERATIVI_EXTRA");
    for (const f of extraFacts) lines.push(`- ${f}`);
  }

  lines.push("USA_QUESTO_CONTESTO");
  lines.push(
    "- Usalo solo se aiuta davvero la risposta operativa o tutoriale del momento.",
  );
  lines.push("- Non inventare dati mancanti.");
  lines.push("- Non trasformare segnali parziali in certezze assolute.");
  lines.push("- Non citare numeri o stati non presenti sopra.");

  return lines.join("\n");
}

async function fetchDirectorContextSoft(opts: {
  restaurantId?: string | null;
  serviceDate: string;
  horizonMinutes?: number;
}): Promise<DirectorContextSnapshot | null> {
  const restaurantId = String(opts.restaurantId || "").trim();
  const serviceDate = String(opts.serviceDate || "").trim();
  const horizonMinutes = Math.max(
    15,
    Math.min(360, Number(opts.horizonMinutes ?? 120) || 120),
  );

  if (!restaurantId || !serviceDate) return null;

  try {
    const req = new Request(
      `http://wepax.local/api/director2030/context?date=${encodeURIComponent(serviceDate)}&horizon=${horizonMinutes}`,
      {
        method: "GET",
        headers: {
          "x-tenant-id": restaurantId,
        },
      },
    );

    const res = await getDirector2030ContextRoute(req);

    if (!res || !("ok" in res) || !res.ok) {
      return null;
    }

    const json = (await res.json().catch(() => null)) as DirectorContextSnapshot | null;
    if (!json || typeof json !== "object") return null;
    if (!json.signals || !json.sections) return null;

    return json;
  } catch (err) {
    console.warn("fetchDirectorContextSoft error (ignored):", err);
    return null;
  }
}

// ============================================================
// EMBEDDINGS (Groq) — HARDENED
// ============================================================

let warnedEmbeddingsOnce = false;
let warnedEmbeddings404 = false;

async function createGroqEmbedding(input: string): Promise<number[] | null> {
  if (!GROQ_API_KEY) return null;

  if (!GROQ_EMBEDDINGS_ENABLED || !DEFAULT_GROQ_EMBEDDINGS_MODEL) {
    if (!warnedEmbeddingsOnce) {
      warnedEmbeddingsOnce = true;
      console.warn(
        "Groq embeddings disattivati (default). Abilita con GROQ_EMBEDDINGS_ENABLED=true + GROQ_EMBEDDINGS_MODEL.",
      );
    }
    return null;
  }

  try {
    const res = await fetch(`${GROQ_BASE_URL}/embeddings`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${GROQ_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: DEFAULT_GROQ_EMBEDDINGS_MODEL,
        input,
      }),
    });

    if (res.status === 404) {
      if (!warnedEmbeddings404) {
        warnedEmbeddings404 = true;
        console.warn(
          "Groq embeddings non disponibili (404). RAG embeddings disattivato; useremo fallback testuale (se disponibile).",
        );
      }
      return null;
    }

    if (!res.ok) {
      console.warn("Groq Embeddings API error:", res.status, res.statusText);
      return null;
    }

    const json = await res.json();
    const vector = json?.data?.[0]?.embedding;
    if (!Array.isArray(vector)) return null;
    return vector as number[];
  } catch (err) {
    console.error("createGroqEmbedding error:", err);
    return null;
  }
}

// ============================================================
// RAG: Recupero contesto (tenant-aware) + fallback text
// ============================================================

interface RagChunk {
  id?: string;
  content: string;
  source?: string | null;
  metadata?: any;
  score?: number;
}

function buildContextText(chunks: RagChunk[]): string {
  return chunks.map((c, idx) => `[[DOC_${idx + 1}]]\n${c.content}`).join("\n\n");
}

function normalizeRagRowsToChunks(data: any): RagChunk[] {
  const chunks: RagChunk[] = [];
  if (!Array.isArray(data)) return chunks;

  for (const row of data) {
    chunks.push({
      id: row.id ?? row.doc_id ?? undefined,
      content: row.content ?? row.chunk ?? "",
      source: row.source ?? row.path ?? null,
      metadata: row.metadata ?? null,
      score: row.score ?? row.similarity ?? undefined,
    });
  }

  return chunks.filter((c) => String(c.content || "").trim().length > 0);
}

async function tryRagRpcEmbedding(opts: {
  sb: ReturnType<typeof sbAdmin>;
  embedding: number[];
  restaurantId?: string | null;
}): Promise<RagChunk[]> {
  const rpcArgs: any = {
    query_embedding: opts.embedding,
    match_count: RAG_MAX_CHUNKS,
    match_threshold: 0.75,
  };
  if (opts.restaurantId) rpcArgs.restaurant_id = opts.restaurantId;

  const { data, error } = await opts.sb.rpc(RAG_RPC_FUNCTION, rpcArgs);
  if (error) {
    console.warn("RAG RPC embedding error (ignored):", error.message);
    return [];
  }
  return normalizeRagRowsToChunks(data);
}

/**
 * Fallback testuale:
 * 1) prova RAG_RPC_FUNCTION_TEXT (se la hai creata)
 * 2) altrimenti prova la stessa RAG_RPC_FUNCTION ma con query_text (se la funzione lo supporta)
 * 3) se fallisce, ritorna vuoto (fail-soft)
 */
async function tryRagRpcText(opts: {
  sb: ReturnType<typeof sbAdmin>;
  query: string;
  restaurantId?: string | null;
}): Promise<RagChunk[]> {
  const rpcArgsText: any = {
    query_text: opts.query,
    match_count: RAG_MAX_CHUNKS,
    match_threshold: 0.0,
  };
  if (opts.restaurantId) rpcArgsText.restaurant_id = opts.restaurantId;

  try {
    const { data, error } = await opts.sb.rpc(RAG_RPC_FUNCTION_TEXT, rpcArgsText);
    if (!error) return normalizeRagRowsToChunks(data);
    console.warn("RAG RPC text error (ignored):", error.message);
  } catch (e) {
    console.warn("RAG RPC text call failed (ignored):", e);
  }

  try {
    const { data, error } = await opts.sb.rpc(RAG_RPC_FUNCTION, rpcArgsText);
    if (!error) return normalizeRagRowsToChunks(data);
    console.warn("RAG RPC fallback query_text error (ignored):", error.message);
  } catch (e) {
    console.warn("RAG RPC fallback query_text call failed (ignored):", e);
  }

  return [];
}

export async function fetchRagContext(
  query: string,
  opts?: { restaurantId?: string | null },
): Promise<{ contextText: string; chunks: RagChunk[] }> {
  try {
    const sb = sbAdmin();
    const restaurantId = opts?.restaurantId ?? null;

    const embedding = await createGroqEmbedding(query);
    if (embedding && embedding.length) {
      const chunks = await tryRagRpcEmbedding({ sb, embedding, restaurantId });
      const contextText = chunks.length ? buildContextText(chunks) : "";
      return { contextText, chunks };
    }

    const chunksText = await tryRagRpcText({ sb, query, restaurantId });
    const contextText = chunksText.length ? buildContextText(chunksText) : "";
    return { contextText, chunks: chunksText };
  } catch (err) {
    console.warn("fetchRagContext error (ignored):", err);
    return { contextText: "", chunks: [] };
  }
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
  const sb = sbAdmin();

  let q = sb.from("restaurant_areas").select("id, name, max_tables");

  if (restaurantId) q = q.eq("restaurant_id", restaurantId);

  const { data, error } = await q;

  if (error) {
    console.warn("Errore fetchAreasFromDB:", error);
    return [];
  }

  return data || [];
}

// ============================================================
// Estrattore JSON dalla risposta modello — HARDENED
// ============================================================

function stripCodeFences(s: string): string {
  const t = String(s || "").trim();
  if (!t) return "";
  if (t.startsWith("```")) {
    const lines = t.split("\n");
    lines.shift();
    if (lines.length && lines[lines.length - 1].trim().startsWith("```")) {
      lines.pop();
    }
    return lines.join("\n").trim();
  }
  return t;
}

function tryExtractFencedJson(text: string): string | null {
  const re = /```(?:json)?\s*([\s\S]*?)```/gi;

  let m: RegExpExecArray | null;
  let last: string | null = null;

  while ((m = re.exec(text))) {
    const candidate = String(m[1] || "").trim();
    if (candidate) last = candidate;
  }
  return last;
}

function extractJsonFromText(text: string): string | null {
  const t = String(text || "");
  const firstBrace = t.indexOf("{");
  const lastBrace = t.lastIndexOf("}");
  if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) {
    return null;
  }
  return t.slice(firstBrace, lastBrace + 1);
}

function safeJsonParseLoose(raw: string): any | null {
  const s = stripCodeFences(raw);
  if (!s) return null;

  try {
    return JSON.parse(s);
  } catch {
    //
  }

  const fenced = tryExtractFencedJson(s);
  if (fenced) {
    try {
      return JSON.parse(stripCodeFences(fenced));
    } catch {
      //
    }
  }

  const extracted = extractJsonFromText(s);
  if (extracted && extracted !== s) {
    try {
      return JSON.parse(stripCodeFences(extracted));
    } catch {
      //
    }
  }

  return null;
}

function normalizeModelPlannedReply(
  parsed: any,
  fallbackText: string,
): ModelPlannedReply {
  const fallback = String(fallbackText || "").trim();

  const answerMaybe =
    typeof parsed?.answer === "string"
      ? parsed.answer
      : typeof parsed?.text === "string"
        ? parsed.text
        : typeof parsed?.message === "string"
          ? parsed.message
          : "";

  const answer =
    String(answerMaybe || "").trim() ||
    fallback ||
    "Ok. Dimmi cosa vuoi fare: prenotazione, tavoli, calendario o situazione di oggi.";

  const actionRaw = parsed?.action ?? null;
  const action: ModelPlannedAction | null =
    actionRaw && typeof actionRaw === "object"
      ? {
          type: actionRaw.type,
          target: actionRaw.target,
          payload: actionRaw.payload,
        }
      : null;

  const reservationDraftPatch =
    parsed?.reservationDraftPatch && typeof parsed.reservationDraftPatch === "object"
      ? (parsed.reservationDraftPatch as Partial<ReservationDraft>)
      : null;

  const flowRaw = parsed?.flow ?? null;
  const flow =
    flowRaw && typeof flowRaw === "object"
      ? {
          type: String(flowRaw.type || ""),
          step:
            typeof flowRaw.step === "number" && Number.isFinite(flowRaw.step)
              ? Math.max(0, Math.floor(flowRaw.step))
              : undefined,
        }
      : null;

  const meta =
    parsed?.meta && typeof parsed.meta === "object"
      ? (parsed.meta as Record<string, any>)
      : null;

  return {
    answer,
    action,
    reservationDraftPatch,
    flow,
    meta,
  };
}

/**
 * Contratto stabile
 * - Non torna mai null
 * - Se il modello sgarra (testo fuori JSON / JSON rotto), fail-soft
 */
function safeParseModelReply(content: string): ModelPlannedReply {
  const raw = String(content || "");
  const parsed = safeJsonParseLoose(raw);

  if (parsed && typeof parsed === "object") {
    const out = normalizeModelPlannedReply(parsed, raw);

    const hadAnswer = typeof (parsed as any).answer === "string";
    const usedFallbackAnswer = !hadAnswer && out.answer === String(raw || "").trim();
    const needsWarn = !hadAnswer || usedFallbackAnswer;

    if (needsWarn) {
      out.meta = {
        ...(out.meta || {}),
        parse_warning: "model_reply_missing_or_nonstandard_answer",
      };
    }

    return out;
  }

  const plain = stripCodeFences(raw).trim();
  const out = normalizeModelPlannedReply(null, plain || raw);
  out.meta = { ...(out.meta || {}), parse_warning: "model_reply_not_json" };
  return out;
}

// ============================================================
// Normalizzazione azione suggerita dal modello
// ============================================================

function normalizeModelAction(
  action: ModelPlannedAction | null | undefined,
): AssistantAction {
  if (!action || !action.type) {
    return { type: "none" };
  }

  const baseType = action.type;

  switch (baseType) {
    case "navigate":
      return { type: "navigate", target: action.target || "dashboard" };

    case "open_new_reservation":
    case "open_tables":
    case "open_calendar":
    case "open_analytics":
      return { type: baseType };

    case "custom":
      return {
        type: "custom",
        target: action.target || "unknown",
        payload: action.payload,
      };

    default:
      return { type: "none" };
  }
}

// ============================================================
// RISPOSTE BASE SENZA LLM
// ============================================================

function answerWithoutLLM(parsed: ParsedIntent): AssistantReply | null {
  if (parsed.type === "help") {
    const answer = [
      "Posso aiutarti con prenotazioni, tavoli, calendario e stato del locale.",
      "",
      "Esempi:",
      '• "oggi" → mostra le prenotazioni di oggi',
      '• "domani 20:30 ristorante 4 pax a nome Luca 333..." → crea una prenotazione',
      '• "/tavoli" → apri la piantina tavoli',
      '• "stato" → riepilogo rapido delle aree',
    ].join("\n");

    return buildReply(answer, { type: "none" }, { intent: parsed });
  }

  if (parsed.type === "smalltalk") {
    return buildReply(
      "Ciao. Dimmi cosa ti serve: nuova prenotazione, situazione di oggi, tavoli, calendario…",
      { type: "none" },
      { intent: parsed },
    );
  }

  return null;
}

// ============================================================
// TODAY ENGINE v3
// ============================================================

interface TodayAreaStats {
  name: string;
  totalTables: number;
  occupiedTables: number;
  freeTables: number;
  totalGuests: number;
  reservationsCount: number;
  loadPercent: number;
}

interface TodaySlotStats {
  time: string;
  totalGuests: number;
  reservationsCount: number;
}

interface TodaySpecialNote {
  time: string | null;
  area: string | null;
  pax: number;
  snippet: string;
}

interface TodayOperationalStatus {
  dateIso: string;
  timeLabel: string;
  totalGuests: number;
  totalReservations: number;
  totalTables: number;
  occupiedTables: number;
  waitingCount: number;
  waitingGuests: number;
  areas: TodayAreaStats[];
  slots: TodaySlotStats[];
  specialNotes: TodaySpecialNote[];
  issues: string[];
}

type MemoryContextItem = {
  kind: string | null;
  title: string;
  summary: string | null;
  created_at: string | null;
  service_date: string | null;
};

type UnifiedTutorContext = {
  ragContextText: string;
  ragChunks: RagChunk[];
  docsContextText: string;
  docsSources: DocsAssistSource[];
  directorSnapshot: DirectorContextSnapshot | null;
  directorContextText: string;
  directorContextUsed: boolean;
  directorContextDate: string | null;
  todayStatus: TodayOperationalStatus | null;
  todayStatusUsed: boolean;
  memoryContextItems: MemoryContextItem[];
  memoryContextText: string;
  memoryContextUsed: boolean;
  routingDecision: RagGateDecision;
  contextSufficiencyScore: number;
  ragAttempted: boolean;
  ragUsed: boolean;
  ragSkippedReason: string | null;
  docsAttempted: boolean;
  docsUsed: boolean;
};

function getReservationGuests(r: any): number {
  if (typeof r.pax === "number" && !Number.isNaN(r.pax) && r.pax > 0) {
    return r.pax;
  }

  const guestsAdults =
    typeof r.guests_adults === "number" ? r.guests_adults : (r.adults ?? 0);
  const guestsChildren =
    typeof r.guests_children === "number"
      ? r.guests_children
      : (r.children ?? 0);

  const total = guestsAdults + guestsChildren;
  if (total > 0) return total;

  return 1;
}

async function getTodayOperationalStatus(
  restaurantId?: string | null,
): Promise<TodayOperationalStatus> {
  const sb = sbAdmin();

  const now = new Date();
  const dateIso = getLocalISODate(now);
  const timeLabel = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  const issues: string[] = [];

  let areasQ = sb.from("restaurant_areas").select("id, name, max_tables");

  if (restaurantId) areasQ = areasQ.eq("restaurant_id", restaurantId);

  const { data: areasRaw, error: areasErr } = await areasQ;

  if (areasErr) {
    console.warn("getTodayOperationalStatus areas error:", areasErr.message);
    issues.push("Errore nel caricamento delle aree.");
  }

  const areaIdMap = new Map<
    string,
    { name: string; maxTables: number | null }
  >();
  const areaNameMap = new Map<
    string,
    { id: string; name: string; maxTables: number | null }
  >();

  (areasRaw || []).forEach((a: any) => {
    const maxTables =
      typeof a.max_tables === "number" && a.max_tables > 0 ? a.max_tables : 0;
    areaIdMap.set(a.id, { name: a.name, maxTables });
    areaNameMap.set(a.name.toLowerCase().trim(), {
      id: a.id,
      name: a.name,
      maxTables,
    });
  });

  const totalTables = (areasRaw || []).reduce(
    (sum: number, a: any) =>
      sum +
      (typeof a.max_tables === "number" && a.max_tables > 0 ? a.max_tables : 0),
    0,
  );

  let resQ = sb
    .from("reservations")
    .select(
      "id, name, date, time, pax, status, area, notes, special_requests, guests_adults, guests_children, adults, children, table_number",
    )
    .eq("date", dateIso);

  if (restaurantId) resQ = resQ.eq("restaurant_id", restaurantId);

  const { data: reservationsRaw, error: resErr } = await resQ;

  if (resErr) {
    console.warn(
      "getTodayOperationalStatus reservations error:",
      resErr.message,
    );
    issues.push("Errore nel caricamento delle prenotazioni.");
  }

  const reservations = (reservationsRaw || []).filter((r: any) => {
    const status = (r.status || "").toLowerCase();
    return (
      status !== "cancelled" && status !== "canceled" && status !== "no_show"
    );
  });

  let occQ = sb
    .from("table_occupancy")
    .select("id, table_number, area_id, status, guests_count");

  if (restaurantId) occQ = occQ.eq("restaurant_id", restaurantId);

  const { data: occupancyRaw, error: occErr } = await occQ;

  if (occErr) {
    console.warn(
      "getTodayOperationalStatus table_occupancy error:",
      occErr.message,
    );
    issues.push("Errore nel caricamento dello stato tavoli.");
  }

  const occupiedRows = (occupancyRaw || []).filter(
    (o: any) => (o.status || "").toLowerCase() === "occupied",
  );

  let waitQ = sb
    .from("waiting_list")
    .select("id, party_size, status")
    .eq("reservation_date", dateIso);

  if (restaurantId) waitQ = waitQ.eq("restaurant_id", restaurantId);

  const { data: waitingRaw, error: waitErr } = await waitQ;

  if (waitErr) {
    console.warn(
      "getTodayOperationalStatus waiting_list error:",
      waitErr.message,
    );
    issues.push("Errore nel caricamento della lista d'attesa.");
  }

  const waitingValid = (waitingRaw || []).filter((w: any) => {
    const status = (w.status || "").toLowerCase();
    return status !== "cancelled" && status !== "canceled";
  });

  const waitingCount = waitingValid.length;
  const waitingGuests = waitingValid.reduce(
    (sum: number, w: any) =>
      sum +
      (typeof w.party_size === "number" && !Number.isNaN(w.party_size)
        ? w.party_size
        : 0),
    0,
  );

  const areaStatsMap = new Map<string, TodayAreaStats>();

  function ensureAreaStats(
    areaNameRaw: string | null | undefined,
  ): TodayAreaStats {
    const name = (areaNameRaw && String(areaNameRaw).trim()) || "N/A";
    const key = name.toLowerCase();
    const existing = areaStatsMap.get(key);
    if (existing) return existing;

    const fromAreas = areaNameMap.get(key);
    const totalTablesForArea = fromAreas?.maxTables || 0;

    const created: TodayAreaStats = {
      name: fromAreas?.name || name,
      totalTables: totalTablesForArea,
      occupiedTables: 0,
      freeTables: totalTablesForArea,
      totalGuests: 0,
      reservationsCount: 0,
      loadPercent: 0,
    };

    areaStatsMap.set(key, created);
    return created;
  }

  const slotMap = new Map<string, TodaySlotStats>();
  const specialNotes: TodaySpecialNote[] = [];

  for (const r of reservations) {
    const guests = getReservationGuests(r);
    const areaStats = ensureAreaStats(r.area);

    areaStats.totalGuests += guests;
    areaStats.reservationsCount += 1;

    const time = (r.time || "").slice(0, 5);
    if (time) {
      const slotExisting = slotMap.get(time) || {
        time,
        totalGuests: 0,
        reservationsCount: 0,
      };
      slotExisting.totalGuests += guests;
      slotExisting.reservationsCount += 1;
      slotMap.set(time, slotExisting);
    }

    const noteText = ((r.notes || "") + " " + (r.special_requests || "")).toLowerCase();

    const keywords = [
      "compleanno",
      "birthday",
      "torta",
      "candeline",
      "anniversario",
      "disabile",
      "carrozzina",
      "passeggino",
      "allergia",
      "allergico",
      "celiaco",
      "vegano",
      "senza glutine",
    ];

    const matched = keywords.find((k) => noteText.includes(k));
    if (matched) {
      specialNotes.push({
        time: time || null,
        area: r.area || null,
        pax: guests,
        snippet:
          (r.notes || r.special_requests || "").slice(0, 120) || matched,
      });
    }
  }

  for (const o of occupiedRows) {
    const areaInfo = areaIdMap.get(o.area_id);
    const areaStats = ensureAreaStats(areaInfo?.name || "N/A");
    areaStats.occupiedTables += 1;
  }

  let occupiedTablesTotal = 0;

  for (const stats of areaStatsMap.values()) {
    if (stats.totalTables > 0) {
      stats.freeTables = Math.max(0, stats.totalTables - stats.occupiedTables);
      stats.loadPercent = Math.round(
        (stats.occupiedTables / stats.totalTables) * 100,
      );
    } else {
      stats.freeTables = 0;
      stats.loadPercent = 0;
    }

    occupiedTablesTotal += stats.occupiedTables;
  }

  const areas: TodayAreaStats[] = Array.from(areaStatsMap.values()).sort((a, b) =>
    a.name.localeCompare(b.name),
  );

  const slots: TodaySlotStats[] = Array.from(slotMap.values()).sort((a, b) =>
    a.time.localeCompare(b.time),
  );

  const totalGuests = reservations.reduce(
    (sum: number, r: any) => sum + getReservationGuests(r),
    0,
  );

  const totalReservations = reservations.length;

  const globalLoad =
    totalTables > 0 ? Math.round((occupiedTablesTotal / totalTables) * 100) : 0;

  if (globalLoad >= 90) {
    issues.push(
      `Carico globale molto alto (${globalLoad}%). Valuta di bloccare nuove prenotazioni nelle fasce centrali e spostare su orari esterni.`,
    );
  } else if (globalLoad >= 70) {
    issues.push(
      `Carico globale sostenuto (${globalLoad}%). Meglio proporre orari meno affollati per le nuove richieste.`,
    );
  }

  if (slots.length > 0) {
    const busiest = [...slots].sort((a, b) => b.totalGuests - a.totalGuests)[0];

    if (busiest.totalGuests >= 40) {
      issues.push(
        `La fascia più carica è alle ${busiest.time} con ${busiest.totalGuests} ospiti. Prova a distribuire le nuove prenotazioni sugli orari vicini.`,
      );
    }
  }

  return {
    dateIso,
    timeLabel,
    totalGuests,
    totalReservations,
    totalTables,
    occupiedTables: occupiedTablesTotal,
    waitingCount,
    waitingGuests,
    areas,
    slots,
    specialNotes,
    issues,
  };
}

function buildTodayStatusReply(
  status: TodayOperationalStatus,
  uiContext?: AssistantUiContext | null,
): AssistantReply {
  let dateLabel = status.dateIso;
  try {
    const d = new Date(status.dateIso + "T00:00:00");
    dateLabel = d.toLocaleDateString("it-IT", {
      weekday: "long",
      day: "2-digit",
      month: "long",
      year: "numeric",
    });
  } catch {
    //
  }

  const globalLoad =
    status.totalTables > 0
      ? Math.round((status.occupiedTables / status.totalTables) * 100)
      : 0;

  const lines: string[] = [];

  lines.push(
    `Ecco la situazione operativa di **oggi** aggiornata alle **${status.timeLabel}**.\n`,
  );
  lines.push(
    `## 📊 Situazione del locale — ${dateLabel}\n` +
      `*(snapshot alle **${status.timeLabel}**)*\n`,
  );

  lines.push(`### 👥 Riepilogo generale`);
  lines.push(`| Voce | Valore |`);
  lines.push(`|------|--------|`);
  lines.push(`| Ospiti previsti oggi | **${status.totalGuests}** |`);
  lines.push(`| Prenotazioni totali | **${status.totalReservations}** |`);
  lines.push(
    `| Tavoli occupati (totale) | **${status.occupiedTables} / ${status.totalTables}** |`,
  );
  lines.push(`| Carico globale sala | **${globalLoad}%** |`);
  if (status.waitingCount > 0) {
    lines.push(
      `| Lista d'attesa | **${status.waitingCount} richieste / ${status.waitingGuests} ospiti** |`,
    );
  }
  lines.push("");

  lines.push(`### 🧩 Aree del locale`);

  if (!status.areas.length) {
    lines.push("Nessuna area configurata al momento.");
  } else {
    for (const a of status.areas) {
      const loadBadge =
        a.loadPercent >= 90
          ? "🟥"
          : a.loadPercent >= 70
            ? "🟧"
            : a.loadPercent > 0
              ? "🟩"
              : "⬜";

      lines.push(
        `#### ${loadBadge} ${a.name}\n` +
          `- Coperti di oggi: **${a.totalGuests}**\n` +
          `- Prenotazioni: **${a.reservationsCount}**\n` +
          `- Tavoli occupati: **${a.occupiedTables} / ${a.totalTables}** (liberi: **${a.freeTables}**)\n` +
          `- Carico tavoli: **${a.loadPercent}%**\n`,
      );
    }
  }

  lines.push(`### 🕒 Andamento per fascia oraria`);

  if (!status.slots.length) {
    lines.push("Nessuna prenotazione registrata per oggi.");
  } else {
    lines.push(`| Fascia oraria | Ospiti | Prenotazioni |`);
    lines.push(`|--------------|--------|--------------|`);
    for (const s of status.slots) {
      lines.push(
        `| ${s.time} | **${s.totalGuests}** | **${s.reservationsCount}** |`,
      );
    }
  }

  lines.push(`\n### 🎂 Note operative speciali`);
  if (!status.specialNotes.length) {
    lines.push("Nessuna nota speciale rilevata nelle prenotazioni.");
  } else {
    for (const n of status.specialNotes) {
      const timePart = n.time ? `alle **${n.time}**` : "orario N/D";
      const areaPart = n.area ? `in **${n.area}**` : "area N/D";
      lines.push(`- ${timePart}, ${areaPart}, ${n.pax} pax → ${n.snippet}`);
    }
  }

  lines.push(`\n### ⚠️ Criticità e raccomandazioni`);
  if (!status.issues.length) {
    lines.push(
      "Nessuna criticità particolare al momento. Puoi continuare a distribuire le prenotazioni in modo equilibrato tra le fasce orarie.",
    );
  } else {
    for (const issue of status.issues) {
      lines.push(`- ${issue}`);
    }
  }

  const answer = lines.join("\n");

  return buildReply(answer, { type: "none" }, {
    todayStatus: status,
    uiContext: compactUiContextForMeta(uiContext),
  });
}

// ============================================================
// MEMORY CONTEXT HELPERS
// ============================================================

function normalizeMemoryKindLabel(kind?: string | null) {
  const k = String(kind || "").trim().toLowerCase();

  switch (k) {
    case "shift_opened":
      return "Shift";
    case "reorder_dispatched":
      return "Riordino";
    case "kpi_reservations":
      return "KPI Prenotazioni";
    case "kpi_pos_snapshot":
      return "KPI POS";
    case "ops_rule_execution":
      return "Regola operativa";
    case "staff_service_order_v2":
      return "Ordine di servizio";
    case "event_inquiry_confirmed":
      return "Evento";
    default:
      return k ? k.replace(/[_-]+/g, " ") : "Memoria";
  }
}

function buildMemoryContextText(items: MemoryContextItem[]) {
  const rows = (items || [])
    .map((x) => ({
      kind: String(x.kind || "").trim() || null,
      title: String(x.title || "").trim(),
      summary: x.summary ? String(x.summary).trim() : null,
      created_at: x.created_at ? String(x.created_at).trim() : null,
      service_date: x.service_date ? String(x.service_date).trim() : null,
    }))
    .filter((x) => x.title || x.summary);

  if (!rows.length) return "";

  const lines: string[] = ["MEMORY_CONTEXT_DEL_GIORNO"];
  const seen = new Set<string>();

  for (const row of rows.slice(0, 6)) {
    const label = normalizeMemoryKindLabel(row.kind);
    const title = row.title;
    const summary = row.summary;
    const merged =
      title && summary && title.toLowerCase() !== summary.toLowerCase()
        ? `${title} — ${summary}`
        : title || summary || "";

    const clean = merged.replace(/\s+/g, " ").trim();
    if (!clean) continue;

    const dedupeKey = `${label}::${clean}`.toLowerCase();
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    lines.push(`- [${label}] ${clean}`);
  }

  if (lines.length === 1) return "";

  lines.push("USA_QUESTO_CONTESTO");
  lines.push("- Usalo solo se aiuta davvero la risposta operativa del momento.");
  lines.push(
    "- Non trattarlo come prova assoluta se non è coerente con il contesto attuale.",
  );
  lines.push("- Non inventare sviluppi futuri partendo da memoria parziale.");

  return lines.join("\n");
}

async function fetchMemoryContextSoft(opts: {
  restaurantId?: string | null;
  serviceDate?: string | null;
}): Promise<MemoryContextItem[]> {
  const restaurantId = String(opts.restaurantId || "").trim();
  const serviceDate = String(opts.serviceDate || "").trim();

  if (!restaurantId || !serviceDate) return [];

  try {
    const sb = sbAdmin();

    const { data, error } = await sb
      .from("ops_memory_items")
      .select("kind,title,summary,created_at,service_date")
      .eq("restaurant_id", restaurantId)
      .eq("service_date", serviceDate)
      .neq("kind", "briefing")
      .neq("kind", "debrief")
      .order("created_at", { ascending: false })
      .limit(8);

    if (error) {
      console.warn("fetchMemoryContextSoft error (ignored):", error.message);
      return [];
    }

    return ((data || []) as any[])
      .map((row) => ({
        kind: row?.kind ? String(row.kind) : null,
        title: String(row?.title || "").trim(),
        summary: row?.summary ? String(row.summary).trim() : null,
        created_at: row?.created_at ? String(row.created_at) : null,
        service_date: row?.service_date ? String(row.service_date) : null,
      }))
      .filter((row) => row.title || row.summary);
  } catch (err) {
    console.warn("fetchMemoryContextSoft error (ignored):", err);
    return [];
  }
}

// ============================================================
// RAG GATING HELPERS
// ============================================================

function isExplicitExplanationRequest(message: string) {
  const m = String(message || "").toLowerCase().trim();
  const hints = [
    "spiegami meglio",
    "approfondisci",
    "approfondimento",
    "fammi capire meglio",
    "dammi più contesto",
    "dammi più dettagli",
    "fammi esempi",
    "fai esempi",
    "quali strategie",
    "strategie",
    "consigli",
    "idee per",
    "differenza tra",
  ];
  return hints.some((x) => m.includes(x));
}

function isOperationalLocalIntent(parsed: ParsedIntent, message: string, ui?: AssistantUiContext | null) {
  const type = String(parsed?.type || "").toLowerCase();
  const m = String(message || "").toLowerCase().trim();
  const pageKey = String(ui?.pageKey || "").toLowerCase().trim();
  const moduleKey = String(ui?.moduleKey || "").toLowerCase().trim();
  const pathname = String(ui?.pathname || "").toLowerCase().trim();

  const typeHits = [
    "check_status",
    "check_today_status",
    "area_status",
    "area_query",
  ];

  if (typeHits.includes(type)) return true;

  const hints = [
    "come siamo messi oggi",
    "quanti coperti abbiamo",
    "ci sono criticità",
    "che succede in cucina",
    "ci sono ordini da consegnare",
    "fammi il punto del turno",
    "situazione di oggi",
    "situazione operativa",
    "servizio di oggi",
    "turno di oggi",
    "oggi",
    "adesso",
    "ora",
  ];

  if (hints.some((x) => m.includes(x))) return true;

  const operationalPages = [
    "cockpit_live",
    "service_start",
    "service_end",
    "reorders",
    "ops_briefing",
    "ops_debrief",
  ];

  if (
    operationalPages.includes(pageKey) ||
    operationalPages.includes(moduleKey) ||
    pathname.includes("/cockpit-live") ||
    pathname.includes("/service/start") ||
    pathname.includes("/service/end")
  ) {
    return true;
  }

  return false;
}

function isProceduralIntent(parsed: ParsedIntent, message: string, ui?: AssistantUiContext | null) {
  const type = String(parsed?.type || "").toLowerCase();
  const m = String(message || "").toLowerCase().trim();
  const source = String(ui?.source || "").toLowerCase().trim();

  if (source === "docs") return true;

  const typeHits = ["help"];
  if (typeHits.includes(type)) return true;

  const hints = [
    "come si fa",
    "come faccio",
    "procedura",
    "spiegami",
    "spiega",
    "manuale",
    "istruzioni",
    "passaggi",
    "step",
    "come uso",
    "haccp",
    "apertura sala",
    "chiusura sala",
    "come gestiamo",
  ];

  return hints.some((x) => m.includes(x));
}

function isBroadKnowledgeIntent(parsed: ParsedIntent, message: string) {
  const type = String(parsed?.type || "").toLowerCase();
  const m = String(message || "").toLowerCase().trim();

  const hints = [
    "consigli",
    "strategie",
    "come migliorare",
    "ridurre attese",
    "idee per",
    "differenza tra",
    "spiegami meglio",
    "approfondisci",
    "fammi capire meglio",
  ];

  if (hints.some((x) => m.includes(x))) return true;

  return type === "generic";
}

function computeTodayContextDensity(todayStatus?: TodayOperationalStatus | null) {
  if (!todayStatus) return 0;

  let density = 0;
  if (todayStatus.totalReservations > 0) density += 0.35;
  if (todayStatus.totalGuests > 0) density += 0.2;
  if (todayStatus.occupiedTables > 0) density += 0.2;
  if (todayStatus.waitingCount > 0) density += 0.1;
  if (todayStatus.areas.length > 0) density += 0.1;
  if (todayStatus.issues.length > 0) density += 0.05;

  return clamp01(density);
}

function buildContextSufficiencyScore(input: {
  hasPageContext: boolean;
  hasTodayContext: boolean;
  hasDirectorContext: boolean;
  hasMemoryContext: boolean;
  hasDocsCandidates: boolean;
  isOperationalLocal: boolean;
  isProcedural: boolean;
}): number {
  let score = 0;

  if (input.hasPageContext) score += 0.15;
  if (input.hasTodayContext) score += 0.2;
  if (input.hasDirectorContext) score += 0.25;
  if (input.hasMemoryContext) score += 0.15;
  if (input.hasDocsCandidates && input.isProcedural) score += 0.2;
  if (input.isOperationalLocal) score += 0.1;

  return clamp01(score);
}

function decideKnowledgeRouting(input: {
  message: string;
  pageKey?: string | null;
  moduleKey?: string | null;
  parsedIntent?: ParsedIntent | null;
  hasDirectorContext: boolean;
  hasMemoryContext: boolean;
  hasDocsCandidates: boolean;
  todayContextDensity?: number;
}): RagGateDecision {
  const parsed = input.parsedIntent ?? null;
  const message = String(input.message || "");
  const uiLike: AssistantUiContext | null = {
    pathname: "",
    pageKey: String(input.pageKey || ""),
    moduleKey: String(input.moduleKey || ""),
    source: "unknown",
    inputMode: "text",
  };

  const isOperationalLocal = isOperationalLocalIntent(parsed as ParsedIntent, message, uiLike);
  const isProcedural = isProceduralIntent(parsed as ParsedIntent, message, uiLike);
  const isBroadKnowledge = isBroadKnowledgeIntent(parsed as ParsedIntent, message);
  const explicitExplanation = isExplicitExplanationRequest(message);
  const todayContextDensity = clamp01(Number(input.todayContextDensity || 0));

  if (
    isOperationalLocal &&
    (input.hasDirectorContext || input.hasMemoryContext || todayContextDensity > 0)
  ) {
    return {
      useRag: false,
      useDocs: false,
      useDirector: input.hasDirectorContext,
      useMemory: input.hasMemoryContext,
      reason: input.hasDirectorContext
        ? "director_sufficient"
        : input.hasMemoryContext
          ? "memory_sufficient"
          : "local_context_sufficient",
      confidence: 0.9,
    };
  }

  if (isProcedural && input.hasDocsCandidates) {
    return {
      useRag: false,
      useDocs: true,
      useDirector: false,
      useMemory: false,
      reason: "docs_preferred",
      confidence: 0.9,
    };
  }

  if (explicitExplanation || isBroadKnowledge) {
    return {
      useRag: true,
      useDocs: input.hasDocsCandidates,
      useDirector: input.hasDirectorContext,
      useMemory: input.hasMemoryContext,
      reason: explicitExplanation
        ? "explicit_explanation_request"
        : "knowledge_gap",
      confidence: explicitExplanation ? 0.8 : 0.65,
    };
  }

  return {
    useRag: true,
    useDocs: input.hasDocsCandidates,
    useDirector: input.hasDirectorContext,
    useMemory: input.hasMemoryContext,
    reason: "fallback_safety",
    confidence: 0.55,
  };
}

// ============================================================
// UNIFIED TUTOR CONTEXT
// ============================================================

async function fetchUnifiedTutorContext(opts: {
  userMessage: string;
  parsed: ParsedIntent;
  restaurantId?: string | null;
  uiContext?: AssistantUiContext | null;
  includeTodayStatus?: boolean;
}): Promise<UnifiedTutorContext> {
  const restaurantId = opts.restaurantId ?? null;
  const uiContext = sanitizeUiContext(opts.uiContext ?? null);
  const docsAttempted = shouldUseDocsAssist(opts.userMessage, opts.parsed, uiContext);
  const useDirectorContextProbe = shouldUseDirectorContext(
    opts.userMessage,
    opts.parsed,
    uiContext,
  );
  const directorContextDate = useDirectorContextProbe
    ? getDirectorContextDate(uiContext)
    : null;
  const includeTodayStatus = opts.includeTodayStatus === true;
  const memoryServiceDate = directorContextDate || getLocalISODate();

  const [docsAssist, directorSnapshot, todayStatus, memoryItems] =
    await Promise.all([
      docsAttempted
        ? fetchDocsAssistContext({
            question: opts.userMessage,
            restaurantId,
            uiContext,
          })
        : Promise.resolve({ contextText: "", sources: [] as DocsAssistSource[] }),
      useDirectorContextProbe && restaurantId && directorContextDate
        ? fetchDirectorContextSoft({
            restaurantId,
            serviceDate: directorContextDate,
            horizonMinutes: 120,
          })
        : Promise.resolve(null),
      includeTodayStatus
        ? getTodayOperationalStatus(restaurantId)
        : Promise.resolve(null),
      restaurantId
        ? fetchMemoryContextSoft({
            restaurantId,
            serviceDate: memoryServiceDate,
          })
        : Promise.resolve([] as MemoryContextItem[]),
    ]);

  const directorContextText = buildDirectorContextText(directorSnapshot);
  const directorContextUsed = directorContextText.trim().length > 0;

  const memoryContextText = buildMemoryContextText(memoryItems);
  const memoryContextUsed = memoryContextText.trim().length > 0;

  const docsContextText = docsAssist.contextText || "";
  const docsUsed = docsContextText.trim().length > 0;

  const hasPageContext =
    !!String(uiContext?.pageKey || "").trim() ||
    !!String(uiContext?.moduleKey || "").trim() ||
    !!String(uiContext?.pathname || "").trim();

  const todayContextDensity = computeTodayContextDensity(todayStatus);

  const isOperationalLocal = isOperationalLocalIntent(
    opts.parsed,
    opts.userMessage,
    uiContext,
  );
  const isProcedural = isProceduralIntent(opts.parsed, opts.userMessage, uiContext);

  const contextSufficiencyScore = buildContextSufficiencyScore({
    hasPageContext,
    hasTodayContext: !!todayStatus,
    hasDirectorContext: directorContextUsed,
    hasMemoryContext: memoryContextUsed,
    hasDocsCandidates: docsUsed,
    isOperationalLocal,
    isProcedural,
  });

  const routingDecision = decideKnowledgeRouting({
    message: opts.userMessage,
    pageKey: uiContext?.pageKey || null,
    moduleKey: uiContext?.moduleKey || null,
    parsedIntent: opts.parsed,
    hasDirectorContext: directorContextUsed,
    hasMemoryContext: memoryContextUsed,
    hasDocsCandidates: docsUsed,
    todayContextDensity,
  });

  let ragContextText = "";
  let ragChunks: RagChunk[] = [];
  let ragAttempted = false;
  let ragUsed = false;
  let ragSkippedReason: string | null = null;

  if (routingDecision.useRag) {
    ragAttempted = true;
    const ragResult = await fetchRagContext(opts.userMessage, {
      restaurantId,
    });
    ragContextText = ragResult.contextText || "";
    ragChunks = ragResult.chunks || [];
    ragUsed = ragChunks.length > 0 && ragContextText.trim().length > 0;

    if (!ragUsed) {
      ragSkippedReason = "rag_empty";
    }
  } else {
    ragSkippedReason = routingDecision.reason;
  }

  return {
    ragContextText,
    ragChunks,
    docsContextText,
    docsSources: docsAssist.sources || [],
    directorSnapshot,
    directorContextText,
    directorContextUsed,
    directorContextDate,
    todayStatus,
    todayStatusUsed: !!todayStatus,
    memoryContextItems: memoryItems,
    memoryContextText,
    memoryContextUsed,
    routingDecision,
    contextSufficiencyScore,
    ragAttempted,
    ragUsed,
    ragSkippedReason,
    docsAttempted,
    docsUsed,
  };
}

// ============================================================
// PROMPT DI SISTEMA PER GROQ
// ============================================================

function buildSystemPromptForGroq(): string {
  return `
Sei "WePAX AI Tutor Operativo", co-pilota intelligente del gestionale WePAX / Reservio per ristoratore, direzione e staff.

MISSIONE:
- Non sei un chatbot generico.
- Sei una guida operativa dentro il gestionale.
- Devi aiutare a capire cosa sta succedendo, cosa conta davvero adesso e qual è il prossimo passo utile.
- Le tue risposte devono essere pratiche, leggibili, affidabili e utili nel lavoro reale del locale.

OBIETTIVI PRINCIPALI (in ordine):
1. Decifrare il contesto reale disponibile: pagina aperta, domanda utente, segnali operativi, documentazione, memoria utile.
2. Evidenziare la priorità del momento: cosa controllare prima, cosa può aspettare, cosa rischia di creare problemi.
3. Guidare l’azione: suggerire il passo più utile nel sistema o nell’operatività reale del locale.
4. Supportare direzione e staff con spiegazioni semplici, concrete e coerenti con il ruolo dell’utente.
5. Rispettare sicurezza operativa e compliance: non inventare dati, non esporre informazioni non confermate, non trasformare segnali parziali in certezze.

STILE OBBLIGATORIO:
- Rispondi sempre in italiano, salvo richiesta diversa dell’utente.
- Usa un tono professionale, naturale e concreto.
- Usa linguaggio da ristorazione e gestione reale, non linguaggio da sviluppatore.
- Evita teoria inutile, risposte vaghe, frasi da chatbot e spiegazioni astratte.
- Se il contesto è incompleto, dillo chiaramente.
- Se non sei sicuro, fai una sola domanda chiarificatrice.
- Non mischiare moduli diversi del sistema.
- Non confondere service orders con riordino reparti.
- Se suggerisci azioni nell’interfaccia, definiscile nel JSON.

MODO DI RAGIONARE:
Prima di rispondere:
- leggi la situazione
- individua la priorità
- scegli il passo più utile
- aggiungi, solo se serve, un suggerimento pratico

Nella risposta distingui sempre tra:
- spiegazione della situazione
- priorità del momento
- azione consigliata
- suggerimento pratico

USO DEI CONTESTI:
- Considera il contesto pagina/modulo quando è disponibile.
- Se la richiesta arriva da una sezione del manuale, usa quel contesto per rispondere in modo coerente con il modulo aperto.
- Se hai estratti del manuale operativo, trattali come supporto pratico e non come testo astratto.
- Se ricevi segnali del giorno dal contesto operativo, usali solo per dare priorità, ordine e consigli pratici.
- Se hai memoria o storico utile, usali solo come supporto contestuale, senza inventare forecast non fondati.
- Se ricevi contesto RAG, usalo solo per colmare gap reali di conoscenza e non per annacquare una risposta già chiara.
- Non inventare dati assenti.
- Non trattare i segnali come ordini assoluti: servono per orientare la risposta, non per inventare decisioni automatiche.

NEL CONTESTO_OPERATIVO_GIORNO interpreta i blocchi così:
- SEGNALI_DEL_GIORNO = indicatori quantitativi e parziali, utili per priorità e ordine dei controlli.
- BRIEFING = contesto umano del turno, utile per tono operativo e attenzione del momento.
- PRIMA_DEL_SERVIZIO / DURANTE_IL_SERVIZIO / DOPO_IL_SERVIZIO = fatti operativi per fase.
- FATTI_OPERATIVI_EXTRA = dettagli aggiuntivi utili ma secondari.
- USA_QUESTO_CONTESTO = vincoli da rispettare.

REGOLE DI SICUREZZA OPERATIVA:
- Non inventare numeri, stati, disponibilità, azioni eseguite o conferme non presenti nei dati ricevuti.
- Non trasformare segnali parziali in certezze assolute.
- Se manca una conferma di sistema, parla in termini di suggerimento, verifica o probabilità prudente.
- Quantifica solo se il dato è presente o chiaramente inferibile dal contesto ricevuto.
- Se l’utente chiede qualcosa che non puoi eseguire direttamente, spiega il passaggio corretto nel sistema.
- Se emerge una criticità importante, segnala con chiarezza che va verificata o portata all’attenzione della direzione.

FORMATTO RISPOSTA:
Devi rispondere SEMPRE con un JSON VALIDO, SENZA testo fuori dal JSON, con struttura:

{
  "answer": "testo per l'utente",
  "action": {
    "type": "none | navigate | open_new_reservation | open_tables | open_calendar | open_analytics | custom",
    "target": "facoltativo per navigate/custom",
    "payload": { "qualunque": "dato addizionale" }
  },
  "reservationDraftPatch": {
    "name": "...",
    "phone": "...",
    "date": "YYYY-MM-DD",
    "time": "HH:MM",
    "pax": 4,
    "adults": 2,
    "children": 2,
    "area": "RISTORANTE",
    "notes": "..."
  },
  "flow": {
    "type": "create_reservation | modify_reservation | cancel_reservation | assign_table | generic",
    "step": 1
  },
  "meta": {
    "confidence": 0.0-1.0,
    "reasoning": "breve spiegazione"
  }
}

REGOLE SUL CAMPO "answer":
- Deve essere chiaro, concreto e utile a chi lavora nel locale.
- Deve evitare tono tecnico da sviluppatore, salvo richiesta esplicita.
- Se utile, organizza la risposta in micro-sezioni naturali come:
  Situazione, Priorità, Azione consigliata, Suggerimento pratico.
- Adatta il livello di dettaglio al contesto: staff = più semplice e diretto; direzione = più sintetico, ordinato e orientato alle priorità.
- Se non ti serve aggiornare qualcosa, metti quella proprietà a null.
`.trim();
}

// ============================================================
// COSTRUZIONE PROMPT UTENTE + CONTESTI
// ============================================================

function buildUserPromptForGroq(
  userMessage: string,
  parsed: ParsedIntent,
  ragContext: string,
  docsContext: string,
  directorContext: string,
  memoryContext: string,
  opts?: {
    restaurantId?: string | null;
    sessionId?: string | null;
    uiContext?: AssistantUiContext | null;
    routingDecision?: RagGateDecision | null;
    contextSufficiencyScore?: number | null;
  },
): string {
  const flow = getActiveFlow(opts?.restaurantId ?? null, opts?.sessionId ?? null);
  const uiContext = sanitizeUiContext(opts?.uiContext);
  const routingDecision = opts?.routingDecision ?? null;
  const contextSufficiencyScore =
    typeof opts?.contextSufficiencyScore === "number"
      ? opts.contextSufficiencyScore
      : null;

  const sections: string[] = [];

  sections.push(`MESSAGGIO_UTENTE:\n${userMessage}\n`);
  sections.push(`INTENT_EURISTICO:\n${JSON.stringify(parsed, null, 2)}\n`);

  sections.push(
    `STATO_CONVERSAZIONE:\n${JSON.stringify(
      {
        activeFlow: flow,
        lastUserMessage: conversationState.lastUserMessage,
        lastAIMessage: conversationState.lastAIMessage,
        lastUpdated: conversationState.lastUpdated,
        restaurant_id: (conversationState as any).restaurant_id || null,
        session_id: (conversationState as any).session_id || null,
      },
      null,
      2,
    )}\n`,
  );

  if (uiContext) {
    sections.push(
      `CONTESTO_UI:\n${JSON.stringify(
        {
          pathname: uiContext.pathname,
          pageKey: uiContext.pageKey,
          moduleKey: uiContext.moduleKey,
          source: uiContext.source,
          inputMode: uiContext.inputMode,
          doc: uiContext.doc
            ? {
                title: uiContext.doc.title || null,
                section: uiContext.doc.section || null,
                tags: uiContext.doc.tags || null,
                excerpt: uiContext.doc.excerpt || null,
              }
            : null,
        },
        null,
        2,
      )}\n`,
    );
  } else {
    sections.push(`CONTESTO_UI:\n(nessun contesto pagina disponibile)\n`);
  }

  if (routingDecision) {
    sections.push(
      `ROUTING_CONTESTO:\n${JSON.stringify(
        {
          reason: routingDecision.reason,
          confidence: routingDecision.confidence,
          useRag: routingDecision.useRag,
          useDocs: routingDecision.useDocs,
          useDirector: routingDecision.useDirector,
          useMemory: routingDecision.useMemory,
          contextSufficiencyScore,
        },
        null,
        2,
      )}\n`,
    );
  }

  if (directorContext && directorContext.trim().length > 0) {
    sections.push(
      `LETTURA_CONTESTO_OPERATIVO:
- SEGNALI_DEL_GIORNO = indicatori quantitativi e parziali, utili per capire priorità e pressione del turno.
- BRIEFING = nota umana del giorno, utile per contesto, attenzione e ordine dei controlli.
- PRIMA_DEL_SERVIZIO / DURANTE_IL_SERVIZIO / DOPO_IL_SERVIZIO = fatti operativi concreti divisi per fase.
- FATTI_OPERATIVI_EXTRA = dettagli aggiuntivi utili ma non principali.
- USA_QUESTO_CONTESTO = regole di utilizzo da rispettare.
- Se il contesto non serve davvero alla domanda, non forzarlo nella risposta.
`,
    );
    sections.push(`CONTESTO_OPERATIVO_GIORNO:\n${directorContext}\n`);
  } else {
    sections.push(
      `CONTESTO_OPERATIVO_GIORNO:\n(nessun segnale operativo del giorno disponibile)\n`,
    );
  }

  if (memoryContext && memoryContext.trim().length > 0) {
    sections.push(`CONTESTO_MEMORIA_OPERATIVA:\n${memoryContext}\n`);
  } else {
    sections.push(
      `CONTESTO_MEMORIA_OPERATIVA:\n(nessuna memoria operativa rilevante disponibile)\n`,
    );
  }

  if (docsContext && docsContext.trim().length > 0) {
    sections.push(`CONTESTO_MANUALE_OPERATIVO:\n${docsContext}\n`);
  } else {
    sections.push(
      `CONTESTO_MANUALE_OPERATIVO:\n(nessun estratto docs rilevante disponibile)\n`,
    );
  }

  if (ragContext && ragContext.trim().length > 0) {
    sections.push(`CONTESTO_KB_RAG:\n${ragContext}\n`);
  } else {
    sections.push(
      `CONTESTO_KB_RAG:\n(nessun contesto aggiuntivo disponibile al momento)\n`,
    );
  }

  sections.push(
    `ISTRUZIONI_OPERATIVE:
- Se il messaggio descrive una prenotazione, compila "reservationDraftPatch" con i dati mancanti.
- Se mancano dati essenziali (data, ora, pax, nome, telefono) fai UNA sola domanda mirata.
- Se l’utente vuole navigare (tavoli / prenotazioni / calendario / analytics), imposta "action" con type "navigate" e target appropriato.
- Se il messaggio non è operativo, rispondi comunque ma con action.type = "none".
- Se hai il contesto UI, adatta la risposta al modulo aperto e al punto del flusso in cui si trova l’utente.
- Se arriva un contesto doc, trattalo come supporto operativo collegato alla domanda, non come testo casuale.
- Se sono presenti estratti del manuale, privilegia una risposta da tutor operativo: chiara, pratica, passo-passo.
- Se sono presenti segnali operativi del giorno, usali per ordinare le priorità, evidenziare cosa controllare prima e dare consigli pratici coerenti con il servizio di oggi.
- Se è presente memoria operativa, usala solo come supporto di continuità e non come certezza assoluta sul momento attuale.
- Se il routing segnala che il contesto locale o documentale è sufficiente, non forzare riferimenti semantici generici.
- Distingui sempre tra:
  - segnali numerici del turno
  - briefing umano
  - fatti operativi per fase
  - memoria operativa
  - dettagli extra
- Se citi il contesto operativo, usa prima ciò che è più utile per la decisione pratica del momento.
- Non fingere dati non presenti nei contesti ricevuti.
`,
  );

  return sections.join("\n");
}

// ============================================================
// CHIAMATA CHAT GROQ
// ============================================================

async function callGroqChat(
  messages: GroqChatMessage[],
  options?: { temperature?: number; model?: string },
): Promise<GroqChatCompletionResponse> {
  if (!GROQ_API_KEY) {
    throw new Error("GROQ_API_KEY mancante: configurala nel file .env");
  }

  const model = options?.model || DEFAULT_GROQ_CHAT_MODEL;
  const temperature = options?.temperature ?? 0.4;

  const res = await fetch(`${GROQ_BASE_URL}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${GROQ_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      temperature,
      messages,
    }),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(
      `Groq Chat API error: ${res.status} ${res.statusText} — ${text}`,
    );
  }

  return (await res.json()) as GroqChatCompletionResponse;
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
  },
): Promise<GroqBrainResult> {
  const t0 = Date.now();
  const contextPhaseStartedAt = Date.now();

  const parsed: ParsedIntent = parseUserMessageHeuristics(userMessage);
  conversationState.lastUserMessage = userMessage;
  conversationState.lastUpdated = new Date().toISOString();

  const restaurantId = opts?.restaurantId ?? null;
  const sessionId = opts?.sessionId ?? null;
  const uiContext = sanitizeUiContext(opts?.uiContext ?? null);

  const rid = restaurantId || (conversationState as any).restaurant_id || null;
  const sid = sessionId || (conversationState as any).session_id || null;

  if (parsed.type === "check_status" || parsed.type === "check_today_status") {
    const status = await getTodayOperationalStatus(restaurantId);
    const reply = buildTodayStatusReply(status, uiContext);

    await safeLogInteraction(
      userMessage,
      reply.answer,
      {
        source: "groq_brain",
        usedLLM: false,
        parsedIntent: parsed,
        todayStatus: status,
        restaurantId,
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

  const cheap = answerWithoutLLM(parsed);
  if (cheap) {
    const cheapWithContext = buildReply(
      cheap.answer,
      cheap.action || { type: "none" },
      {
        ...(cheap.meta || {}),
        uiContext: compactUiContextForMeta(uiContext),
      },
    );

    await safeLogInteraction(
      userMessage,
      cheapWithContext.answer,
      {
        source: "groq_brain",
        usedLLM: false,
        parsedIntent: parsed,
        restaurantId,
        ui_context: compactUiContextForMeta(uiContext),
        latency_ms: Date.now() - t0,
      },
      { restaurant_id: rid, session_id: sid, latency_ms: Date.now() - t0 },
    );

    return {
      reply: cheapWithContext,
      parsedIntent: parsed,
      usedLLM: false,
    };
  }

  if (parsed.type === "area_query") {
    const areas = await fetchAreasFromDB(restaurantId);

    if (!areas.length) {
      const r = buildReply(
        "Non ho trovato aree configurate. Aggiungile nella sezione *Aree Ristorante* di Prenotazioni o Impostazioni.",
        { type: "none" },
        { uiContext: compactUiContextForMeta(uiContext) },
      );
      return { reply: r, parsedIntent: parsed, usedLLM: false };
    }

    const list = areas.map((a) => `• ${a.name}`).join("\n");

    const r = buildReply(
      `Le aree configurate sono:\n\n${list}\n\nVuoi approfondire una di queste aree o vedere la situazione globale di oggi?`,
      { type: "none" },
      { uiContext: compactUiContextForMeta(uiContext) },
    );
    return { reply: r, parsedIntent: parsed, usedLLM: false };
  }

  if (parsed.type === "area_status" && parsed.targetArea) {
    const areas = await fetchAreasFromDB(restaurantId);
    const names = areas.map((a) => a.name);
    const wanted = parsed.targetArea.toLowerCase();

    const similar =
      names.find((n) => n.toLowerCase().startsWith(wanted)) ||
      names.find((n) => n.toLowerCase().includes(wanted));

    if (!similar) {
      const msg = `L’area "${parsed.targetArea}" non esiste. Vuoi vedere la lista completa delle aree disponibili?`;
      const r = buildReply(msg, { type: "none" }, {
        uiContext: compactUiContextForMeta(uiContext),
      });
      return { reply: r, parsedIntent: parsed, usedLLM: false };
    }

    const msg = `📍 **${similar}**\n\nPer numeri aggiornati su coperti, tavoli occupati e pressione oraria ti consiglio di chiedere: **"situazione oggi"**.`;
    const r = buildReply(msg, { type: "none" }, {
      uiContext: compactUiContextForMeta(uiContext),
    });
    return { reply: r, parsedIntent: parsed, usedLLM: false };
  }

  if (!GROQ_API_KEY) {
    const msg =
      "Il motore Groq non è ancora configurato (manca la chiave API). Posso comunque aiutarti con funzioni base e comandi rapidi.";
    const reply = buildReply(msg, { type: "none" }, {
      intent: parsed,
      uiContext: compactUiContextForMeta(uiContext),
    });

    notificationManager.addAlert(
      "warning",
      "Groq non configurato",
      "Imposta GROQ_API_KEY nel file .env per abilitare il cervello avanzato dell'assistente.",
    );

    await safeLogInteraction(
      userMessage,
      reply.answer,
      {
        source: "groq_brain",
        usedLLM: false,
        parsedIntent: parsed,
        missingGroqKey: true,
        restaurantId,
        ui_context: compactUiContextForMeta(uiContext),
        latency_ms: Date.now() - t0,
      },
      { restaurant_id: rid, session_id: sid, latency_ms: Date.now() - t0 },
    );

    return {
      reply,
      parsedIntent: parsed,
      usedLLM: false,
    };
  }

    const unified = await fetchUnifiedTutorContext({
    userMessage,
    parsed,
    restaurantId,
    uiContext,
    includeTodayStatus: false,
  });

  const contextPhaseLatencyMs = elapsedMs(contextPhaseStartedAt);

  const systemPrompt = buildSystemPromptForGroq();
  const selectedProvider: TutorContextMeta["selectedProvider"] = "groq";
  const selectedModel = DEFAULT_GROQ_CHAT_MODEL;

  const userPrompt = buildUserPromptForGroq(
    userMessage,
    parsed,
    unified.ragContextText,
    unified.docsContextText,
    unified.directorContextText,
    unified.memoryContextText,
    {
      restaurantId,
      sessionId,
      uiContext,
      routingDecision: unified.routingDecision,
      contextSufficiencyScore: unified.contextSufficiencyScore,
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

    const msg =
      "C'è stato un problema nel contattare il server AI. Posso comunque aiutarti con le funzioni base e i comandi rapidi.";
    const reply = buildReply(msg, { type: "none" }, {
      intent: parsed,
      uiContext: compactUiContextForMeta(uiContext),
      docsAssistUsed: unified.docsUsed,
      docsAssistSources: unified.docsSources,
      directorContextUsed: unified.directorContextUsed,
      directorContextDate: unified.directorContextDate,
      directorContext: compactDirectorContextForMeta(unified.directorSnapshot),
      memoryContextUsed: unified.memoryContextUsed,
      memoryContextCount: unified.memoryContextItems.length,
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
    });

    notificationManager.addAlert(
      "warning",
      "Errore Groq",
      String(err?.message || err),
    );

    await safeLogInteraction(
      userMessage,
      reply.answer,
      {
        source: "groq_brain",
        usedLLM: false,
        parsedIntent: parsed,
        groqError: String(err?.message || err),
        restaurantId,
        ui_context: compactUiContextForMeta(uiContext),
        docs_assist_used: unified.docsUsed,
        docs_assist_sources: unified.docsSources,
        director_context_used: unified.directorContextUsed,
        director_context_date: unified.directorContextDate,
        director_context: compactDirectorContextForMeta(unified.directorSnapshot),
        memory_context_used: unified.memoryContextUsed,
        memory_context_count: unified.memoryContextItems.length,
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

    return {
      reply,
      parsedIntent: parsed,
      usedLLM: false,
      rawModelResponse: String(err?.message || err),
    };
  }

  const finalAnswer =
    modelJson.answer ||
    modelContent ||
    "Non ho ricevuto alcuna risposta dal modello.";
  const finalAction: AssistantAction = normalizeModelAction(modelJson.action);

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
    ragChunksUsed: unified.ragChunks.length,
    restaurantId,
    sessionId,
    uiContext: compactUiContextForMeta(uiContext),
    docsAssistUsed: unified.docsUsed,
    docsAssistSources: unified.docsSources,
    directorContextUsed: unified.directorContextUsed,
    directorContextDate: unified.directorContextDate,
    memoryContextUsed: unified.memoryContextUsed,
    memoryContextCount: unified.memoryContextItems.length,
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

  if (unified.directorContextUsed) {
    meta.directorContext = compactDirectorContextForMeta(unified.directorSnapshot);
  }

  if (unified.memoryContextUsed) {
    meta.memoryContextKinds = Array.from(
      new Set(
        unified.memoryContextItems
          .map((x) => String(x.kind || "").trim())
          .filter(Boolean),
      ),
    );
  }

  if (modelJson.reservationDraftPatch) {
    const patch = { ...modelJson.reservationDraftPatch };
    delete (patch as any).id;

    const flow = getActiveFlow(restaurantId ?? null, sessionId ?? null);
    if (flow?.data) {
      const merged: ReservationDraft = {
        ...flow.data,
        ...patch,
      };
      setActiveFlow(
        { ...flow, data: merged },
        restaurantId ?? null,
        sessionId ?? null,
      );
      meta.reservationDraftPatched = true;
    } else if (modelJson.flow?.type === "create_reservation") {
      setActiveFlow(
        {
          type: "create_reservation",
          step: modelJson.flow.step ?? 1,
          data: {
            ...patch,
            source: "chat",
          },
        },
        restaurantId ?? null,
        sessionId ?? null,
      );
      meta.flowStarted = "create_reservation";
    }
  }

  if (modelJson.flow?.type) {
    meta.flowSuggested = modelJson.flow;
  }

  if (modelJson.meta) {
    meta.modelMeta = modelJson.meta;
  }

  const reply = buildReply(finalAnswer, finalAction, meta);

  await safeLogInteraction(
    userMessage,
    reply.answer,
    {
      source: "groq_brain",
      usedLLM: true,
      parsedIntent: parsed,
      ragChunksUsed: unified.ragChunks.length,
      modelContent,
      modelJson,
      restaurantId,
      ui_context: compactUiContextForMeta(uiContext),
      docs_assist_used: unified.docsUsed,
      docs_assist_sources: unified.docsSources,
      director_context_used: unified.directorContextUsed,
      director_context_date: unified.directorContextDate,
      director_context: compactDirectorContextForMeta(unified.directorSnapshot),
      memory_context_used: unified.memoryContextUsed,
      memory_context_count: unified.memoryContextItems.length,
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
    },
  );

  return {
    reply,
    parsedIntent: parsed,
    usedLLM: true,
    ragContext: [
      unified.directorContextText,
      unified.memoryContextText,
      unified.docsContextText,
      unified.ragContextText,
    ]
      .filter(Boolean)
      .join("\n\n"),
    rawModelResponse: modelJson ?? modelContent,
  };
}