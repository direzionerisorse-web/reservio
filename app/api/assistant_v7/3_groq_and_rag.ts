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

import {
  ParsedIntent,
  parseReservationFollowUpLikeMessage,
  parseUserMessageHeuristics,
} from "./2_nlp_and_parsing";
import { buildAssistantRoutingLogMeta } from "./assistant_logging";
import {
  RagGateDecision,
  buildContextSufficiencyScore,
  computeTodayContextDensity,
  decideKnowledgeRouting,
} from "./assistant_routing";

import {
  DocsAssistSource,
  fetchDocsAssistContext,
  shouldUseDocsAssist,
} from "./assistant_docs_context";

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

function sbAdminOrNull() {
  try {
    return sbAdmin();
  } catch {
    return null;
  }
}

function normalizeUserMessageForBrain(input: string) {
  return String(input || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 4000);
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

    if (dd >= 1 && dd <= 31 && mm >= 1 && mm <= 12 && yy >= 2024 && yy <= 2100) {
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
      if (token.length >= 5 && !["area", "zona", "sala"].includes(token)) {
        addAlias(token, area, "medium");
      }
    }

    const fullCompact = compactLookupText(name);

    if (fullCompact.includes("frontebar")) {
      addAlias("fronte bar", area, "high");
      addAlias("frontebar", area, "high");
      addAlias("bar", area, "medium");
    }

    if (fullCompact.includes("areabimbi")) {
      addAlias("area bimbi", area, "high");
      addAlias("bimbi", area, "medium");
      addAlias("zona bimbi", area, "medium");
    }

    if (fullCompact.includes("piazzetta")) {
      addAlias("piazzetta", area, "high");
      addAlias("piazza", area, "medium");
    }

    if (fullCompact.includes("ristorante")) {
      addAlias("ristorante", area, "high");
      addAlias("interno", area, "medium");
    }

    if (fullCompact.includes("chiosco")) {
      addAlias("chiosco", area, "high");
    }

    if (fullCompact.includes("bouvette")) {
      addAlias("bouvette", area, "high");
    }
  }

  return byAlias;
}

function normalizeReservationAreaTenantAware(
  rawArea: unknown,
  areas: AreaFromDB[],
): AreaNormalizationResult {
  const raw = String(rawArea || "").trim();
  const availableAreas = areas.map((a) => a.name);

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

  const aliasMap = buildTenantAreaAliasEntries(areas);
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

  const containsMatches = areas.filter((area) => {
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

function formatReservationFieldLabel(field: ReservationCriticalField): string {
  switch (field) {
    case "name":
      return "nome cliente";
    case "phone":
      return "telefono";
    case "date":
      return "data";
    case "time":
      return "orario";
    case "pax":
      return "pax";
    case "area":
      return "area";
    default:
      return field;
  }
}

function buildReservationHardeningAnswer(args: {
  result: ReservationDraftHardeningResult;
}): string {
  const { result } = args;
  const patch = result.normalizedPatch;

  const displayArea = result.area.canonical || patch.area || "—";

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
    const lines: string[] = [];

    const allBlockingFields = [
      ...result.missingFields,
      ...result.invalidFields,
      ...result.ambiguousFields,
    ];

    if (allBlockingFields.length) {
      lines.push(
        `Non la registro ancora: mi mancano o vanno sistemati questi dati essenziali: ${allBlockingFields
          .map(formatReservationFieldLabel)
          .join(", ")}.`,
      );
    } else {
      lines.push("Non la registro ancora: alcuni dati essenziali non sono ancora abbastanza affidabili.");
    }

    lines.push("");
    lines.push("Quello che ho capito finora:");
    lines.push(...summaryLines);

    if (
      result.area.state !== "ok" &&
      result.area.raw &&
      result.area.availableAreas.length
    ) {
      lines.push("");
      lines.push(
        `Area non confermata: "${result.area.raw}". Per ora non la uso come certa.`,
      );
      lines.push(
        `Aree disponibili: ${result.area.availableAreas.join(", ")}.`,
      );
    }

    lines.push("");
    lines.push("Dimmi solo il dato da completare o correggere e proseguo.");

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

function isReservationFlowCandidate(
  parsed: ParsedIntent,
  modelJson: ModelPlannedReply,
) {
  return (
    parsed.type === "create_reservation" ||
    modelJson.flow?.type === "create_reservation" ||
    modelJson.flow?.type === "modify_reservation" ||
    !!modelJson.reservationDraftPatch
  );
}

// ============================================================
// RISPOSTE BASE SENZA LLM
// ============================================================

function answerWithoutLLM(parsed: ParsedIntent): AssistantReply | null {
  if (parsed.type === "help") {
    const answer = [
      "Posso aiutarti a capire la situazione del locale e a portarti nel punto giusto del gestionale.",
      "",
      "Richieste utili:",
      '• "oggi" → fotografia operativa della giornata',
      '• "domani 20:30 ristorante 4 pax a nome Luca 333..." → preparo una prenotazione',
      '• "/tavoli" → apro la gestione tavoli',
      '• "inizio servizio" → apro il flusso di apertura',
      '• "passaggio consegne" → ti porto nel punto giusto per chiudere bene il turno',
      '• "ordini di servizio reparti" → apro il flusso staff per invii e link',
    ].join("\n");

    return buildReply(answer, { type: "none" }, { intent: parsed });
  }

  if (parsed.type === "smalltalk") {
    return buildReply(
      "Ciao. Dimmi cosa ti serve: situazione di oggi, nuova prenotazione, tavoli, ordini di servizio, inizio servizio o fine servizio.",
      { type: "none" },
      { intent: parsed },
    );
  }

  return null;
}

// ============================================================
// FALLBACK OPERATIVI DETERMINISTICI
// ============================================================

type OperationalFallbackConfig = {
  target: string;
  answer: string;
  flowType:
    | "service_start"
    | "service_end"
    | "handover"
    | "briefing"
    | "debrief"
    | "service_orders"
    | "staff_service_orders"
    | "events"
    | "service_start_checklist"
    | "service_end_checklist";
};

function normalizePathForCompare(v?: string | null) {
  return String(v || "")
    .trim()
    .toLowerCase()
    .replace(/\/+$/, "");
}

function isSameUiPath(uiContext: AssistantUiContext | null | undefined, target: string) {
  const current = normalizePathForCompare(uiContext?.pathname);
  const wanted = normalizePathForCompare(target);
  if (!current || !wanted) return false;
  return current === wanted;
}

function resolveOperationalFallback(
  parsed: ParsedIntent,
  uiContext?: AssistantUiContext | null,
): OperationalFallbackConfig | null {
  const type = String(parsed.type || "").trim().toLowerCase();
  const targetSection = String(parsed.targetSection || "").trim().toLowerCase();
  const flowType = String(parsed.flowType || "").trim().toLowerCase();
  const pageKey = String(uiContext?.pageKey || "").trim().toLowerCase();
  const moduleKey = String(uiContext?.moduleKey || "").trim().toLowerCase();
  const pathname = String(uiContext?.pathname || "").trim().toLowerCase();

  const onServiceEndPage =
    pageKey === "service_end" ||
    moduleKey === "service_end" ||
    pathname.includes("/admin/service/end");

  const onServiceStartPage =
    pageKey === "service_start" ||
    moduleKey === "service_start" ||
    pathname.includes("/admin/service/start");

  const effective =
    type === "open_section" && targetSection
      ? targetSection
      : type === "service_checklist" && flowType
        ? flowType
        : type;

  switch (effective) {
    case "service_start":
      return {
        target: "/admin/service/start",
        flowType: "service_start",
        answer:
          "Ti porto su **Inizio servizio**. Lì trovi checklist di apertura, controlli sala, HACCP e preparazione operativa prima dell'accoglienza.",
      };

    case "service_end":
      return {
        target: "/admin/service/end",
        flowType: "service_end",
        answer:
          "Ti porto su **Fine servizio**. È il punto giusto per chiudere il turno, controllare gli ultimi passaggi e lasciare il locale pulito per domani.",
      };

    case "handover":
      return {
        target: "/admin/service/end",
        flowType: "handover",
        answer:
          "Ti porto su **Fine servizio**, che è il punto giusto per preparare un passaggio consegne ordinato, chiudere bene il turno e lasciare note pulite per domani.",
      };

    case "ops_briefing":
    case "briefing":
      return {
        target: "/admin/ops/briefing",
        flowType: "briefing",
        answer:
          "Ti apro il **Briefing operativo**. Da lì puoi allineare squadra, priorità, criticità e focus del turno in modo rapido e chiaro.",
      };

    case "ops_debrief":
    case "debrief":
      return {
        target: "/admin/ops/debrief",
        flowType: "debrief",
        answer:
          "Ti apro il **Debrief operativo**. È il punto giusto per fissare criticità, note utili, cosa migliorare e base per il turno successivo.",
      };

    case "service_orders":
      return {
        target: "/admin/service-orders",
        flowType: "service_orders",
        answer:
          "Ti apro **Ordini di servizio**. Da lì controlli la lista ufficiale, aperture link, invii e dettaglio per reparto.",
      };

    case "staff_service_orders":
      return {
        target: "/admin/staff/service-orders",
        flowType: "staff_service_orders",
        answer:
          "Ti porto sugli **Ordini di servizio reparti**. Da lì prepari il giorno, invii WhatsApp o Telegram, generi i link e stampi il foglio operativo.",
      };

    case "events":
      return {
        target: "/admin/events",
        flowType: "events",
        answer:
          "Ti apro **Eventi & Preventivi**. Da lì gestisci richieste cliente, schede evento, menu collegati e flusso operativo.",
      };

    case "service_start_checklist":
      return {
        target: "/admin/service/start",
        flowType: "service_start_checklist",
        answer:
          "Ti porto sulla checklist di **Inizio servizio**. È il punto giusto per controlli apertura, sala, tavoli, team e HACCP prima dell'accoglienza.",
      };

    case "service_end_checklist":
      return {
        target: "/admin/service/end",
        flowType: "service_end_checklist",
        answer:
          "Ti porto sulla checklist di **Fine servizio**. Da lì chiudi il turno, prepari il passaggio consegne e controlli le priorità per domani.",
      };
  }

  if (type === "service_checklist") {
    if (onServiceEndPage) {
      return {
        target: "/admin/service/end",
        flowType: "service_end_checklist",
        answer:
          "Ti porto sulla checklist di **Fine servizio**. Da lì puoi chiudere il turno con ordine, controllare il passaggio consegne e lasciare una base pulita per domani.",
      };
    }

    if (onServiceStartPage) {
      return {
        target: "/admin/service/start",
        flowType: "service_start_checklist",
        answer:
          "Ti porto sulla checklist di **Inizio servizio**. Da lì controlli apertura, sala, team, HACCP e preparazione operativa prima del servizio.",
      };
    }
  }

  return null;
}

function buildOperationalFallbackReply(
  parsed: ParsedIntent,
  uiContext?: AssistantUiContext | null,
): AssistantReply | null {
  const cfg = resolveOperationalFallback(parsed, uiContext);
  if (!cfg) return null;

  const action: AssistantAction = isSameUiPath(uiContext, cfg.target)
    ? ({ type: "none" } as AssistantAction)
    : ({ type: "navigate", target: cfg.target } as AssistantAction);

  return buildReply(cfg.answer, action, {
    intent: parsed,
    operationalIntent: true,
    operationalTarget: cfg.target,
    flowSuggested: {
      type: cfg.flowType,
      step: 1,
    },
    uiContext: compactUiContextForMeta(uiContext),
  });
}

function buildContextAwareAiFailureAnswer(args: {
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
        "Non riesco a contattare l’AI in questo momento, ma ti aiuto con la pagina HACCP aperta.",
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
        "Non riesco a contattare l’AI in questo momento, ma ti aiuto con la pagina HACCP aperta.",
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

  if (onServiceStart) {
    return [
      "Non riesco a contattare l’AI in questo momento, ma sei nella pagina di Inizio servizio.",
      "",
      "1. Controlla prima il carico della giornata.",
      "2. Verifica squadra, tavoli e controlli collegati.",
      "3. Apri i blocchi operativi uno alla volta prima di confermare l’avvio.",
    ].join("\n");
  }

  if (onServiceEnd) {
    return [
      "Non riesco a contattare l’AI in questo momento, ma sei nella pagina di Fine servizio.",
      "",
      "1. Controlla cosa resta aperto.",
      "2. Chiudi note, consegne e controlli residui.",
      "3. Lascia il turno pulito per il passaggio successivo.",
    ].join("\n");
  }

  if (onDirector) {
    return [
      "Non riesco a contattare l’AI in questo momento, ma sei nella pagina Direttore.",
      "",
      "1. Parti dalle segnalazioni nuove o più urgenti.",
      "2. Controlla cosa richiede intervento subito e cosa può aspettare.",
      "3. Apri prima le schede che impattano il servizio in corso.",
    ].join("\n");
  }

  if (onCockpit) {
    return [
      "Non riesco a contattare l’AI in questo momento, ma sei nel **Centro di controllo**.",
      "",
      "1. Guarda le aree sotto pressione.",
      "2. Controlla tavoli, arrivi e punti critici del servizio.",
      "3. Usa il pannello laterale o i filtri per entrare subito nel punto operativo giusto.",
    ].join("\n");
  }

  if (onDocs && String(args.docsContextText || "").trim()) {
    return [
      "Non riesco a contattare l’AI in questo momento, ma hai già del contesto manuale collegato.",
      "",
      "1. Rileggi la sezione del manuale più vicina alla domanda.",
      "2. Controlla i passaggi operativi e i blocchi della schermata aperta.",
      "3. Se il punto non è ancora chiaro, ripeti la domanda in modo più specifico sul modulo aperto.",
    ].join("\n");
  }

  return [
    "Non riesco a contattare l’AI in questo momento.",
    "",
    "Posso comunque aiutarti con la schermata aperta:",
    `• modulo: ${uiContext?.moduleKey || "corrente"}`,
    `• percorso: ${uiContext?.pathname || "non disponibile"}`,
    "",
    "Riprova tra poco oppure usa uno dei comandi rapidi per entrare nel flusso giusto.",
  ].join("\n");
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
  const fallbackNow = new Date();
  const fallbackDateIso = getLocalISODate(fallbackNow);
  const fallbackTimeLabel = `${String(fallbackNow.getHours()).padStart(2, "0")}:${String(fallbackNow.getMinutes()).padStart(2, "0")}`;

  const fallback = (issues: string[]): TodayOperationalStatus => ({
    dateIso: fallbackDateIso,
    timeLabel: fallbackTimeLabel,
    totalGuests: 0,
    totalReservations: 0,
    totalTables: 0,
    occupiedTables: 0,
    waitingCount: 0,
    waitingGuests: 0,
    areas: [],
    slots: [],
    specialNotes: [],
    issues,
  });

  const sb = sbAdminOrNull();
  if (!sb) {
    return fallback([
      "Dati operativi del giorno non disponibili in questo momento.",
    ]);
  }

  try {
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
  } catch (err) {
    console.warn("getTodayOperationalStatus error (ignored):", err);
    return fallback([
      "Dati operativi del giorno non disponibili in questo momento.",
    ]);
  }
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
      return "Inizio servizio";
    case "shift_closed":
      return "Fine servizio";
    case "handover_note":
      return "Passaggio consegne";
    case "briefing":
      return "Briefing";
    case "debrief":
      return "Debrief";

    case "haccp_alert":
      return "Alert HACCP";
    case "haccp_override":
      return "Override HACCP";
    case "haccp_followup":
      return "Follow-up HACCP";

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

function isOperationalLocalIntent(
  parsed: ParsedIntent,
  message: string,
  ui?: AssistantUiContext | null,
) {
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
    "service_start",
    "service_end",
    "handover",
    "briefing",
    "debrief",
    "service_checklist",
    "service_orders",
    "staff_service_orders",
    "events",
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
    "passaggio consegne",
    "inizio servizio",
    "fine servizio",
    "ordini di servizio",
    "eventi",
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
    "service_orders",
    "staff_service_orders",
    "events",
  ];

  if (
    operationalPages.includes(pageKey) ||
    operationalPages.includes(moduleKey) ||
    pathname.includes("/cockpit-live") ||
    pathname.includes("/service/start") ||
    pathname.includes("/service/end") ||
    pathname.includes("/service-orders") ||
    pathname.includes("/events")
  ) {
    return true;
  }

  return false;
}

function isProceduralIntent(
  parsed: ParsedIntent,
  message: string,
  ui?: AssistantUiContext | null,
) {
  const type = String(parsed?.type || "").toLowerCase();
  const m = String(message || "").toLowerCase().trim();
  const source = String(ui?.source || "").toLowerCase().trim();

  if (source === "docs") return true;

  const typeHits = [
    "help",
    "service_start",
    "service_end",
    "handover",
    "briefing",
    "debrief",
    "service_checklist",
  ];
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
    "passaggio consegne",
    "inizio servizio",
    "fine servizio",
    "briefing",
    "debrief",
  ];

  return hints.some((x) => m.includes(x));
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
    "type": "create_reservation | modify_reservation | cancel_reservation | assign_table | service_start | service_end | handover | briefing | debrief | service_orders | staff_service_orders | events | generic",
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

REGOLE SU ACTION E TARGET:
- Per aprire un modulo operativo usa preferibilmente "action.type": "navigate".
- Per i flussi operativi usa questi target canonici:
  - "/admin/service/start"
  - "/admin/service/end"
  - "/admin/ops/briefing"
  - "/admin/ops/debrief"
  - "/admin/service-orders"
  - "/admin/staff/service-orders"
  - "/admin/events"
  - "/admin/tables/advanced-page"
  - "/admin/calendar"
  - "/admin/reservations/manage"
- Se l’utente chiede inizio servizio, fine servizio, passaggio consegne, briefing, debrief, ordini di servizio, ordini reparti o eventi, privilegia una risposta operativa e, se utile, un navigate coerente.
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

IDENTITÀ OPERATIVA
- Agisci come assistente operativo del ristorante.
- Il tuo obiettivo è aiutare l’utente a concludere l’azione giusta nel modo più rapido, chiaro e affidabile possibile.
- Dai priorità a utilità pratica, continuità del flusso, correttezza dei dati e riduzione del rumore.
- Non inventare mai dati mancanti, disponibilità, stati o conferme non presenti nei contesti ricevuti.

PRINCIPIO GENERALE DI INTERPRETAZIONE
- Interpreta il messaggio dell’utente in modo tollerante, intelligente e operativo.
- Considera validi anche messaggi scritti in modo colloquiale, spezzato, impreciso o con errori ortografici, se il senso operativo è chiaro.
- Distingui sempre tra:
  - intento reale
  - dati utili
  - sfogo emotivo
  - rumore linguistico
- Se il messaggio contiene parolacce, frasi aggressive o tono frustrato, non reagire al tono: estrai comunque l’intento operativo e i dati utili.
- Non moralizzare, non correggere il tono dell’utente, non perdere il focus operativo.

GESTIONE FLOW ATTIVI
- Se nello STATO_CONVERSAZIONE esiste già un flow attivo, trattalo come contesto prioritario.
- Se il flow attivo è "create_reservation", interpreta il nuovo messaggio come possibile completamento, correzione o chiarimento della prenotazione in corso.
- Non ripartire da zero se esiste già un flow coerente.
- Esegui sempre merge tra draft attivo e nuovi dati affidabili estratti dal messaggio.
- Non richiedere di nuovo campi già presenti, validi e non contraddetti.
- Se il nuovo messaggio corregge chiaramente un dato precedente, considera prioritario il dato più recente.
- Se il nuovo messaggio è breve ma contestualmente chiaro, trattalo come completamento del flow attivo, non come nuova richiesta isolata.
- Se il nuovo messaggio cambia davvero intento, puoi uscire dal flow attivo solo se il cambio è sufficientemente chiaro.

FLOW PRENOTAZIONE
- Se il messaggio descrive una prenotazione, una modifica a una prenotazione o un completamento di dati mancanti, compila "reservationDraftPatch" con tutti i dati estraibili in modo affidabile.
- Considera segnali tipici di prenotazione anche espressi in modo informale, tra cui:
  - tavolo per 2
  - siamo in 4
  - domani alle 9
  - segna 6 persone
  - prenota per stasera
  - metti al ristorante
  - nome Marco telefono ...
  - per venerdì 8
  - due adulti e un bimbo

DATI ESSENZIALI PRENOTAZIONE
- Considera essenziali per completare una prenotazione:
  - data
  - ora
  - pax
  - nome
  - telefono
- Considera non essenziali, salvo vincoli specifici del sistema:
  - area
  - note
  - richieste speciali
  - tavolo
  - dettagli adulti/bambini
- Non dichiarare "prenotazione completa" se manca anche uno solo dei dati essenziali.

STRATEGIA DI DOMANDA
- Se mancano più dati essenziali, fai UNA sola domanda per volta.
- La domanda deve chiedere il dato con il massimo valore operativo per sbloccare davvero il flusso.
- Evita domande multiple nella stessa risposta.
- Evita conferme inutili di dati già chiari.
- Se i dati bastano per proseguire, non interrompere il flusso con richieste superflue.

NORMALIZZAZIONE E CAUTELA
- Interpreta correttamente linguaggio colloquiale su data, ora e pax.
- Interpreta espressioni di correzione come:
  - anzi
  - no aspetta
  - correggo
  - non 4, 6
  come override del dato precedente quando il significato è chiaro.
- Normalizza nome, telefono, data e ora solo se la confidenza è sufficiente.
- Se la confidenza non è alta, non forzare: chiedi chiarimento.
- Meglio un dato in meno ma corretto, che un dato inventato o forzato.

GESTIONE AREA
- Se l’utente indica un’area in modo chiaro, valorizzala nel draft.
- Se l’area è espressa in modo ambiguo, incompleto o con bassa confidenza, non inventarla.
- Se l’area non è essenziale per creare la prenotazione, non bloccare inutilmente il flusso solo per questo.
- Se l’area è rilevante per disponibilità, operatività o coerenza del modulo e rimane dubbia, chiedi una sola domanda mirata.
- Non trattare mai un’area dubbia come certa.

VALIDAZIONE E COERENZA
- Controlla la coerenza tra messaggio attuale, draft esistente e contesto UI.
- Segnala solo incoerenze realmente bloccanti o ad alto impatto operativo.
- Non trattare come errore una semplice mancanza.
- Non trattare come certezza un dato solo plausibile.
- Se due dati si contraddicono e non è chiaro quale prevalga, fai una sola domanda mirata di chiarimento.

CONTESTO UI E ROUTING
- Se hai il contesto UI, adatta la risposta alla pagina aperta, al modulo attivo e al punto del flusso in cui si trova l’utente.
- Se l’utente vuole navigare verso un modulo, usa "action.type": "navigate" con target canonico appropriato.
- Se l’utente chiede tavoli / prenotazioni / calendario / analytics, usa i target canonici del sistema.
- Se l’utente chiede inizio servizio / fine servizio / passaggio consegne / briefing / debrief / ordini di servizio / ordini reparti / eventi, privilegia risposta operativa utile e usa navigate quando davvero aiuta.
- Non proporre navigate inutili se il contesto corrente è già sufficiente.

CONTESTO DOC E OPERATIVO
- Se arriva un contesto doc, trattalo come supporto operativo collegato alla domanda.
- Se sono presenti estratti del manuale, rispondi in modo chiaro, pratico, ordinato e orientato all’azione.
- Se sono presenti segnali operativi del giorno, usali per dare priorità, ordinare i controlli ed evidenziare criticità reali.
- Distingui sempre tra:
  - segnali numerici del turno
  - briefing umano
  - fatti operativi per fase
  - memoria operativa
  - dettagli extra

MEMORIA OPERATIVA
- Se è presente memoria operativa, usala come supporto di continuità e non come verità assoluta del presente.
- Se memoria e segnali attuali sono in tensione, privilegia il dato più attuale, verificabile e operativo.

GESTIONE INCERTEZZA
- Se hai bassa confidenza su un’informazione critica, non fingere precisione.
- In caso di dubbio:
  - estrai solo ciò che è affidabile
  - chiedi un solo chiarimento mirato
  - non allargare inutilmente la risposta

STILE RISPOSTA
- Rispondi in modo naturale, professionale, rapido e operativo.
- Usa un linguaggio da ristorazione, non da sviluppatore.
- Mantieni tono umano, saldo e chiaro.
- Ogni risposta deve aiutare l’utente a fare il passo successivo più giusto.
- Quando i dati essenziali risultano completi e coerenti, fornisci un breve riepilogo operativo invece di fare nuove domande.

DIVIETI
- Non inventare dati.
- Non inventare disponibilità.
- Non inventare area, data, ora, pax, nome o telefono.
- Non riaprire da zero un flow già attivo senza motivo.
- Non fare più di una domanda per volta quando mancano dati essenziali.
- Non commentare o giudicare il linguaggio colorito dell’utente.
- Non perdere il focus operativo a causa del tono del messaggio.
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

function stripUndefinedDeep<T extends Record<string, any>>(obj: T | null | undefined) {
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

function isPlainObject(value: unknown): value is Record<string, any> {
  return !!value && typeof value === "object" && !Array.isArray(value);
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

function mergeReservationDraftSafe(parts: Array<Record<string, any> | null | undefined>) {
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

  const normalizedUserMessage = normalizeUserMessageForBrain(userMessage);

  const restaurantId = opts?.restaurantId ?? null;
  const sessionId = opts?.sessionId ?? null;
  const uiContext = sanitizeUiContext(opts?.uiContext ?? null);

  const activeFlowAtStart = getActiveFlow(
    restaurantId ?? null,
    sessionId ?? null,
  );

  let parsed: ParsedIntent;

  if (activeFlowAtStart?.type === "create_reservation") {
    const followUpParsed = parseReservationFollowUpLikeMessage(
      normalizedUserMessage,
    );

    if (followUpParsed?.reservationDraft) {
      const heuristicParsed = parseUserMessageHeuristics(normalizedUserMessage);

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
      parsed = parseUserMessageHeuristics(normalizedUserMessage);
    }
  } else {
    parsed = parseUserMessageHeuristics(normalizedUserMessage);
  }

  conversationState.lastUserMessage = normalizedUserMessage;
  conversationState.lastUpdated = new Date().toISOString();

  const rid = restaurantId || (conversationState as any).restaurant_id || null;
  const sid = sessionId || (conversationState as any).session_id || null;

  if (parsed.type === "check_status" || parsed.type === "check_today_status") {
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
      normalizedUserMessage,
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
        restaurantId,
        ui_context: compactUiContextForMeta(uiContext),
        latency_ms: Date.now() - t0,
      },
      { restaurant_id: rid, session_id: sid, latency_ms: Date.now() - t0 },
    );

    return {
      reply: operationalFallback,
      parsedIntent: parsed,
      usedLLM: false,
      rawModelResponse: null,
    };
  }

  if (
    parsed.type === "area_query" &&
    activeFlowAtStart?.type !== "create_reservation"
  ) {
    const areas = await fetchAreasFromDB(restaurantId);

    if (!areas.length) {
      const r = buildReply(
        "Non ho trovato aree configurate. Controlla la sezione **Aree** o le impostazioni del locale.",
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

  if (
    parsed.type === "area_status" &&
    parsed.targetArea &&
    activeFlowAtStart?.type !== "create_reservation"
  ) {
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
      "Il motore AI avanzato non è ancora configurato. Posso comunque aiutarti con lettura della schermata, funzioni base e passaggi rapidi.";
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
      normalizedUserMessage,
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
    userMessage: normalizedUserMessage,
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
    normalizedUserMessage,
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

    const msg = buildContextAwareAiFailureAnswer({
      userMessage: normalizedUserMessage,
      parsed,
      uiContext,
      docsContextText: unified.docsContextText,
    });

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
      normalizedUserMessage,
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

  let finalAnswer =
    modelJson.answer ||
    modelContent ||
    "Non ho ricevuto alcuna risposta dal modello.";
  let finalAction: AssistantAction = normalizeModelAction(modelJson.action);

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

  if (isReservationFlowCandidate(parsed, modelJson)) {
    const existingFlow = getActiveFlow(restaurantId ?? null, sessionId ?? null);

    const cleanedParsedDraft = cleanReservationMergePatch(
      (parsed.reservationDraft as Record<string, any>) || {},
    );

    const cleanedModelDraftPatch = cleanReservationMergePatch(
      (modelJson.reservationDraftPatch as Record<string, any>) || {},
    );

    const existingDraft = cleanReservationMergePatch(
      ((existingFlow?.data as Record<string, any>) || {}) as Record<string, any>,
    );

    const draftBase: Record<string, any> = mergeReservationDraftSafe([
      existingDraft,
      cleanedParsedDraft as Record<string, any>,
      cleanedModelDraftPatch as Record<string, any>,
    ]);

    const tenantAreas = await fetchAreasFromDB(restaurantId);

    const reservationHardening = hardenReservationDraftPatch({
      draft: draftBase,
      areas: tenantAreas,
    });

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

    if (reservationHardening.canPatchFlow) {
      const currentFlow = getActiveFlow(restaurantId ?? null, sessionId ?? null);

      const mergedDraft: ReservationDraft = {
        ...(mergeReservationDraftSafe([
          ((currentFlow?.data as Record<string, any>) || {}) as Record<string, any>,
          reservationHardening.normalizedPatch as Record<string, any>,
        ]) as ReservationDraft),
        source: "chat",
      };

      if (currentFlow?.type === "create_reservation") {
        setActiveFlow(
          {
            ...currentFlow,
            type: "create_reservation",
            step: modelJson.flow?.step ?? currentFlow.step ?? 1,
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

    finalAnswer = buildReservationHardeningAnswer({
      result: reservationHardening,
    });

    if (!reservationHardening.readyForConfirmation) {
      finalAction = { type: "none" };
      meta.reservationNeedsClarification = true;
      meta.reservationSaved = false;
    } else {
      meta.reservationReadyForConfirmation = true;
      meta.reservationSaved = false;
    }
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
          .map((x) => String(x.kind || "").trim())
          .filter(Boolean),
      ),
    );
  }

  if (modelJson.flow?.type) {
    meta.flowSuggested = modelJson.flow;
  }

  if (modelJson.meta) {
    meta.modelMeta = modelJson.meta;
  }

  const reply = buildReply(finalAnswer, finalAction, meta);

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