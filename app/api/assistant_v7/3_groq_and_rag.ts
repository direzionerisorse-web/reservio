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
  decideNoraBrainDecision,
  type NoraBrainDecision,
} from "./assistant_brain_core";

import {
  buildOperationalSignalsFromTodayStatus,
  type NoraOperationalSignals,
} from "./assistant_operational_signals";

import {
  buildOperationalAnswerGrounding,
  type NoraOperationalAnswerGrounding,
  type NoraOperationalVoiceMemory,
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
import {
  buildOperationalFallbackReply,
  buildReservationContextAction,
  buildReservationOperationalCheckReply,
  isReservationIntentForDeterministicRouting,
  resolveOperationalNextAction,
} from "./assistant_operational_router";
import {
  isOperationalLocalIntent,
  isProceduralIntent,
  shouldUseDirectorContext,
} from "./assistant_operational_context";
import {
  resolveOperationalKnowledgePriority,
  type OperationalKnowledgePriority,
} from "./assistant_operational_priority";
import {
  buildOperationalResponseLanePromptDirective,
  decideOperationalResponseLane,
  isStrongOperationalFlowType,
  type OperationalResponseLaneDecision,
} from "./assistant_operational_response_lane";
import {
  buildSystemPromptForGroq,
  buildUserPromptForGroq,
  type AssistantUiContext,
} from "./assistant_nora_prompt";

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
  operationalResponseLane?: string | null;
  operationalResponseLaneReason?: string | null;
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
  if (
    typeof s.peak_in_minutes === "number" &&
    Number.isFinite(s.peak_in_minutes)
  ) {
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

    const json = (await res.json().catch(() => null)) as
      | DirectorContextSnapshot
      | null;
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
    const { data, error } = await opts.sb.rpc(
      RAG_RPC_FUNCTION_TEXT,
      rpcArgsText,
    );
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
      addAlias("sala", area, "medium");
    }

    if (fullCompact.includes("chiosco")) {
      addAlias("chiosco", area, "high");
    }

    if (fullCompact.includes("bouvette")) {
      addAlias("bouvette", area, "high");
    }

    if (fullCompact.includes("pizzeria")) {
      addAlias("pizzeria", area, "high");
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

  if (parsedType === "create_reservation" || parsedType === "modify_reservation") {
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
// FALLBACK CONTESTUALE MOTORE AVANZATO
// ============================================================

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

function normalizeOperationalAnswerText(input: unknown) {
  return String(input || "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function textIncludesLooseTerm(text: string, term: string | null | undefined) {
  const hay = normalizeOperationalAnswerText(text);
  const needle = normalizeOperationalAnswerText(term);

  if (!hay || !needle) return false;
  if (hay.includes(needle)) return true;

  const needleTokens = needle.split(" ").filter((x) => x.length >= 4);
  if (!needleTokens.length) return false;

  return needleTokens.every((token) => hay.includes(token));
}

function looksWeakForGroundedOperationalAnswer(args: {
  answer: string;
  grounding: NoraOperationalAnswerGrounding;
}) {
  const answer = String(args.answer || "").trim();
  const grounding = args.grounding;

  if (!answer) return true;

  const normalized = normalizeOperationalAnswerText(answer);

  if (answer.length < 110) return true;

  const genericSignals = [
    "controlla prima",
    "verifica prima",
    "ti consiglio",
    "puoi controllare",
    "guarda prima",
    "in questo momento",
    "parti da qui",
    "controlla il quadro",
  ];

  const genericHits = genericSignals.filter((x) => normalized.includes(x)).length;

  const mentionsPriority =
    textIncludesLooseTerm(answer, grounding.priorityLabel) ||
    normalized.includes("priorità") ||
    normalized.includes("punto più delicato") ||
    normalized.includes("punto più sensibile") ||
    normalized.includes("punto da presidiare");

  const mentionsFocus =
    textIncludesLooseTerm(answer, grounding.primaryFocus) ||
    textIncludesLooseTerm(answer, grounding.moduleContextLine);

  const mentionsReason = textIncludesLooseTerm(answer, grounding.reasonLine);
  const mentionsRisk =
    textIncludesLooseTerm(answer, grounding.riskLine) ||
    normalized.includes("risch") ||
    normalized.includes("ritard") ||
    normalized.includes("accum");
  const mentionsNextAction = textIncludesLooseTerm(
    answer,
    grounding.nextActionLine,
  );
  const mentionsAfterThis = textIncludesLooseTerm(
    answer,
    grounding.afterThisLine,
  );
  const mentionsVoiceLead = textIncludesLooseTerm(
    answer,
    grounding.voiceLeadLine,
  );
  const mentionsVoiceActionFrame = textIncludesLooseTerm(
    answer,
    grounding.voiceActionFrameLine,
  );

  const structuredCoverage = [
    mentionsPriority,
    mentionsFocus,
    mentionsReason,
    mentionsRisk,
    mentionsNextAction,
    mentionsAfterThis,
    mentionsVoiceLead,
    mentionsVoiceActionFrame,
  ].filter(Boolean).length;

  if (structuredCoverage <= 2) return true;
  if (structuredCoverage <= 3 && genericHits >= 2) return true;

  return false;
}

function buildGroundedOperationalNaturalAnswer(args: {
  grounding: NoraOperationalAnswerGrounding;
  uiContext?: AssistantUiContext | null;
}) {
  const grounding = args.grounding;
  const uiContext = sanitizeUiContext(args.uiContext ?? null);

  const priorityLevel = grounding.priorityLevel;
  const focusKind = grounding.focusKind;
  const primaryFocus = String(grounding.primaryFocus || "").trim();
  const moduleKey = normalizeOperationalAnswerText(uiContext?.moduleKey);
  const pageKey = normalizeOperationalAnswerText(uiContext?.pageKey);

  let openingLine: string;

  if (grounding.voiceLeadLine) {
    openingLine = grounding.voiceLeadLine;
  } else if (priorityLevel === "urgent") {
    if (focusKind === "area" && primaryFocus) {
      openingLine = `Adesso partirei da ${primaryFocus}. È il punto che chiede presidio vero in questo momento.`;
    } else if (focusKind === "waiting") {
      openingLine =
        "Adesso partirei dalla lista d'attesa. È il punto che può sporcarti il ritmo più in fretta.";
    } else if (focusKind === "issues") {
      openingLine =
        "Adesso partirei dalla criticità aperta più pesante. È lì che rischi di perdere pulizia operativa.";
    } else if (focusKind === "special_notes") {
      openingLine =
        "Adesso darei priorità alle note sensibili. Sono quelle che possono crearti errore operativo se le lasci scorrere.";
    } else {
      openingLine =
        "Adesso la priorità è tenere il servizio in mano con un presidio chiaro, senza disperdere l'attenzione.";
    }
  } else if (priorityLevel === "attention") {
    if (focusKind === "area" && primaryFocus) {
      openingLine = `Io partirei da ${primaryFocus}. Non è ancora fuori controllo, ma è il primo punto da tenere in mano bene.`;
    } else if (focusKind === "waiting") {
      openingLine =
        "Io partirei dalla lista d'attesa, perché è il punto che può alzare pressione senza farsi notare subito.";
    } else if (focusKind === "issues") {
      openingLine =
        "Io partirei dalle criticità aperte, così rimetti ordine dove il turno può perdere pulizia.";
    } else {
      openingLine =
        "Io partirei dal punto più sensibile del turno, tenendo la regia stretta e senza aprire controlli inutili.";
    }
  } else {
    if (moduleKey === "cockpit_live" || pageKey === "cockpit_live") {
      openingLine =
        "Il quadro per ora è gestibile. Dal cockpit terrei una regia pulita sul primo segnale che può cambiare direzione al turno.";
    } else if (moduleKey === "service_start" || pageKey === "service_start") {
      openingLine =
        "Il quadro per ora è regolare. In apertura conviene partire dal primo collo di bottiglia probabile e non disperdere i controlli.";
    } else if (primaryFocus) {
      openingLine = `Il quadro per ora è sotto controllo, ma terrei ${primaryFocus} come primo punto di presidio.`;
    } else {
      openingLine =
        "Il quadro per ora è sotto controllo, ma conviene restare ordinati sul primo punto che può cambiare passo al servizio.";
    }
  }

  const contextLine =
    grounding.moduleContextLine && priorityLevel !== "stable"
      ? grounding.moduleContextLine
      : null;

  const paragraphTwo = [grounding.reasonLine, grounding.riskLine]
    .filter(Boolean)
    .join(" ");

  const paragraphThree = [
    grounding.voiceActionFrameLine,
    grounding.nextActionLine,
    grounding.afterThisLine,
  ]
    .filter(Boolean)
    .join(" ");

  return [openingLine, contextLine, paragraphTwo, paragraphThree]
    .filter(Boolean)
    .join("\n\n");
}

function shapeGroundedOperationalFinalAnswer(args: {
  modelAnswer: string;
  grounding: NoraOperationalAnswerGrounding;
  uiContext?: AssistantUiContext | null;
  forceLocalGroundedAnswer?: boolean;
}) {
  const modelAnswer = String(args.modelAnswer || "").trim();
  const grounding = args.grounding;

  if (!grounding.shouldUse) {
    return {
      answer: modelAnswer,
      shapingMode: "llm" as const,
      shapedLocally: false,
    };
  }

  const localNaturalAnswer = buildGroundedOperationalNaturalAnswer({
    grounding,
    uiContext: args.uiContext,
  });

  if (args.forceLocalGroundedAnswer) {
    return {
      answer: localNaturalAnswer,
      shapingMode: "local_natural_grounded" as const,
      shapedLocally: true,
    };
  }

  if (looksWeakForGroundedOperationalAnswer({ answer: modelAnswer, grounding })) {
    return {
      answer: localNaturalAnswer,
      shapingMode: "local_natural_grounded" as const,
      shapedLocally: true,
    };
  }

  const normalizedModelAnswer = normalizeOperationalAnswerText(modelAnswer);

  const shouldAppendVoiceFrame =
    !!grounding.voiceActionFrameLine &&
    !textIncludesLooseTerm(modelAnswer, grounding.voiceActionFrameLine) &&
    !normalizedModelAnswer.includes("impostazione di regia") &&
    !normalizedModelAnswer.includes("regia");

  if (shouldAppendVoiceFrame) {
    return {
      answer: `${modelAnswer}\n\nImpostazione di regia: ${grounding.voiceActionFrameLine}`,
      shapingMode: "hybrid" as const,
      shapedLocally: true,
    };
  }

  const shouldAppendNextStep =
    !!grounding.afterThisLine &&
    !textIncludesLooseTerm(modelAnswer, grounding.afterThisLine) &&
    !normalizedModelAnswer.includes("subito dopo") &&
    !normalizedModelAnswer.includes("dopo questo");

  if (shouldAppendNextStep) {
    return {
      answer: `${modelAnswer}\n\nSubito dopo, ${grounding.afterThisLine}`,
      shapingMode: "hybrid" as const,
      shapedLocally: true,
    };
  }

  return {
    answer: modelAnswer,
    shapingMode: "llm" as const,
    shapedLocally: false,
  };
}

// ============================================================
// TODAY ENGINE v3
// ============================================================

export interface TodayAreaStats {
  name: string;
  totalTables: number;
  occupiedTables: number;
  freeTables: number;
  totalGuests: number;
  reservationsCount: number;
  loadPercent: number;
}

export interface TodaySlotStats {
  time: string;
  totalGuests: number;
  reservationsCount: number;
}

export interface TodaySpecialNote {
  time: string | null;
  area: string | null;
  pax: number;
  snippet: string;
}

export interface TodayOperationalStatus {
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
  operationalPriority: OperationalKnowledgePriority;
  operationalPriorityReason: string;
  docsSources: DocsAssistSource[];
  directorSnapshot: DirectorContextSnapshot | null;
  directorContextText: string;
  directorContextUsed: boolean;
  directorContextDate: string | null;
  todayStatus: TodayOperationalStatus | null;
  todayStatusUsed: boolean;
  operationalSignals: NoraOperationalSignals | null;
  operationalSignalsUsed: boolean;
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
  responseLaneDecision: OperationalResponseLaneDecision;
  responseLanePromptDirective: string;
};

type LocalOperationalVoiceMemoryState = {
  key: string;
  memory: NoraOperationalVoiceMemory;
};

const localOperationalVoiceMemoryByConversation = new Map<
  string,
  LocalOperationalVoiceMemoryState
>();

function buildOperationalVoiceMemoryConversationKey(args: {
  restaurantId?: string | null;
  sessionId?: string | null;
}) {
  const restaurantId = String(args.restaurantId || "").trim() || "no_restaurant";
  const sessionId = String(args.sessionId || "").trim() || "no_session";
  return `${restaurantId}::${sessionId}`;
}

function readLocalOperationalVoiceMemory(args: {
  restaurantId?: string | null;
  sessionId?: string | null;
}): NoraOperationalVoiceMemory | null {
  const key = buildOperationalVoiceMemoryConversationKey(args);
  const hit = localOperationalVoiceMemoryByConversation.get(key);
  return hit?.memory || null;
}

function writeLocalOperationalVoiceMemory(args: {
  restaurantId?: string | null;
  sessionId?: string | null;
  uiContext?: AssistantUiContext | null;
  grounding?: NoraOperationalAnswerGrounding | null;
}) {
  const grounding = args.grounding ?? null;
  if (!grounding?.shouldUse) return;

  const uiContext = sanitizeUiContext(args.uiContext ?? null);

  const memory: NoraOperationalVoiceMemory = {
    lastProfile: grounding.voiceProfileId,
    lastCadence: grounding.voiceCadence,
    lastLead: grounding.voiceLeadLine || null,
    lastActionFrame: grounding.voiceActionFrameLine || null,
    lastModuleKey: String(uiContext?.moduleKey || "").trim() || null,
    lastPageKey: String(uiContext?.pageKey || "").trim() || null,
    lastFocusKind: grounding.focusKind,
    lastPrimaryFocus: grounding.primaryFocus || null,
    updatedAt: Date.now(),
  };

  const key = buildOperationalVoiceMemoryConversationKey(args);

  localOperationalVoiceMemoryByConversation.set(key, {
    key,
    memory,
  });
}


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
// UNIFIED TUTOR CONTEXT
// ============================================================

async function fetchUnifiedTutorContext(opts: {
  userMessage: string;
  parsed: ParsedIntent;
  restaurantId?: string | null;
  uiContext?: AssistantUiContext | null;
  includeTodayStatus?: boolean;
  activeFlowType?: string | null;
  operationalSituationalQuestion?: boolean;
  brainDecision?: NoraBrainDecision | null;
}): Promise<UnifiedTutorContext> {
  const restaurantId = opts.restaurantId ?? null;
  const uiContext = sanitizeUiContext(opts.uiContext ?? null);

  const operationalPriorityDecision = opts.brainDecision?.operationalPriority
    ? {
        priority: opts.brainDecision.operationalPriority,
        reason: `brain_core_${opts.brainDecision.decisionType}`,
      }
    : resolveOperationalKnowledgePriority({
        parsed: opts.parsed,
        userMessage: opts.userMessage,
        uiContext,
      });

  const docsAttempted =
    operationalPriorityDecision.priority === "docs_last_resort"
      ? shouldUseDocsAssist(opts.userMessage, opts.parsed, uiContext)
      : false;

  const useDirectorContextProbe =
    operationalPriorityDecision.priority === "director_first"
      ? true
      : shouldUseDirectorContext(opts.userMessage, opts.parsed, uiContext);

  const directorContextDate = useDirectorContextProbe
    ? getDirectorContextDate(uiContext)
    : null;

  const shouldLoadTodayStatus =
    opts.includeTodayStatus === true ||
    opts.operationalSituationalQuestion === true ||
    opts.brainDecision?.shouldPreferOperationalReply === true;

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
      shouldLoadTodayStatus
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

  const operationalSignals = buildOperationalSignalsFromTodayStatus(todayStatus);
  const operationalSignalsUsed = !!operationalSignals;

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
  const isProcedural = isProceduralIntent(
    opts.parsed,
    opts.userMessage,
    uiContext,
  );

  const contextSufficiencyScore = buildContextSufficiencyScore({
    hasPageContext,
    hasTodayContext: !!todayStatus,
    hasDirectorContext: directorContextUsed,
    hasMemoryContext: memoryContextUsed,
    hasDocsCandidates: docsUsed,
    isOperationalLocal,
    isProcedural,
  });

  let routingDecision = decideKnowledgeRouting({
    message: opts.userMessage,
    pageKey: uiContext?.pageKey || null,
    moduleKey: uiContext?.moduleKey || null,
    parsedIntent: opts.parsed,
    hasDirectorContext: directorContextUsed,
    hasMemoryContext: memoryContextUsed,
    hasDocsCandidates: docsUsed,
    todayContextDensity,
  });

  const responseLaneDecision = decideOperationalResponseLane({
    hasStrongActiveFlow: isStrongOperationalFlowType(opts.activeFlowType),
    hasOperationalSituationalQuestion:
      opts.operationalSituationalQuestion === true,
    operationalPriority: operationalPriorityDecision.priority,
    hasLocalOperationalContext: isOperationalLocal,
    hasDirectorContext: directorContextUsed,
    hasMemoryContext: memoryContextUsed,
    hasDocsContext: docsUsed,
    hasPageContext: Boolean(uiContext?.pageKey),
    hasModuleContext: Boolean(uiContext?.moduleKey),
    pathname: uiContext?.pathname ?? null,
  });

  const responseLanePromptDirective =
    buildOperationalResponseLanePromptDirective(responseLaneDecision);

  const shouldPreferLocalOverRag =
    responseLaneDecision.lane === "local_operational_reply" &&
    hasPageContext &&
    isOperationalLocal &&
    contextSufficiencyScore >= 0.55;

  const shouldPreferDirectorOverRag =
    responseLaneDecision.lane === "director_operational_reply" &&
    directorContextUsed;

  const shouldPreferMemoryOverRag =
    responseLaneDecision.lane === "memory_continuity_reply" &&
    memoryContextUsed;

  if (
    shouldPreferLocalOverRag ||
    shouldPreferDirectorOverRag ||
    shouldPreferMemoryOverRag
  ) {
    routingDecision = {
      ...routingDecision,
      useRag: false,
      reason: routingDecision.reason,
    };
  }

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
    operationalSignals,
    operationalSignalsUsed,
    memoryContextItems: memoryItems,
    memoryContextText,
    memoryContextUsed,
    operationalPriority: operationalPriorityDecision.priority,
    operationalPriorityReason: operationalPriorityDecision.reason,
    routingDecision,
    contextSufficiencyScore,
    ragAttempted,
    ragUsed,
    ragSkippedReason,
    docsAttempted,
    docsUsed,
    responseLaneDecision,
    responseLanePromptDirective,
  };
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

  const normalizedUserMessage = normalizeUserMessageForBrain(userMessage);

  const restaurantId = opts?.restaurantId ?? null;
  const sessionId = opts?.sessionId ?? null;
  const uiContext = sanitizeUiContext(opts?.uiContext ?? null);

  const activeFlowAtStart = getActiveFlow(
    restaurantId ?? null,
    sessionId ?? null,
  );

  let parsed: ParsedIntent;

  const heuristicParsedForSituationalProbe =
    parseUserMessageHeuristics(normalizedUserMessage);

  const probeBrainDecision = decideNoraBrainDecision({
    parsed: heuristicParsedForSituationalProbe,
    userMessage: normalizedUserMessage,
    uiContext,
    activeFlowType: activeFlowAtStart?.type || null,
  });

  if (
    activeFlowAtStart?.type === "create_reservation" &&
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

  let brainDecision = decideNoraBrainDecision({
    parsed,
    userMessage: normalizedUserMessage,
    uiContext,
    activeFlowType: activeFlowAtStart?.type || null,
  });

  let operationalSituationalQuestion =
    brainDecision.operationalSituationalQuestion;

  const operationalDecision = resolveOperationalNextAction({
    parsed,
    userMessage: normalizedUserMessage,
    uiContext,
    activeFlowType: activeFlowAtStart?.type || null,
  });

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

  const activeReservationFlowAtStart =
    activeFlowAtStart?.type === "create_reservation"
      ? activeFlowAtStart
      : null;

  const followUpDraftPatch = cleanReservationMergePatch(
    ((parsed.reservationDraft as Record<string, any>) || {}) as Record<string, any>,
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
      ((activeReservationFlowAtStart?.data as Record<string, any>) || {}) as Record<string, any>,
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
        deterministicReservationFollowUp: true,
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
        ui_context: compactUiContextForMeta(uiContext),
        deterministic_reservation_followup: true,
        latency_ms: Date.now() - t0,
      },
      {
        restaurant_id: rid,
        session_id: sid,
        latency_ms: Date.now() - t0,
      },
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

  const isReservationIntentNow =
    brainDecision.lane === "reservation" ||
    isReservationIntentForDeterministicRouting(
      parsed,
      normalizedUserMessage,
    );

  if (
    !isReservationIntentNow &&
    operationalDecision.mode === "operational_fallback"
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
  }

  if (
    parsed.type === "area_query" &&
    activeFlowAtStart?.type !== "create_reservation"
  ) {
    const areas = await fetchAreasFromDB(restaurantId);
    const customerFacingAreas = getCustomerFacingAreaNames(areas);

    if (!customerFacingAreas.length) {
      const r = buildReply(
        "Non ho trovato aree cliente configurate. Controlla la sezione **Aree** o le impostazioni del locale.",
        { type: "none" },
        { uiContext: compactUiContextForMeta(uiContext) },
      );
      return { reply: r, parsedIntent: parsed, usedLLM: false };
    }

    const list = customerFacingAreas.map((a) => `• ${a}`).join("\n");

    const r = buildReply(
      `Le aree configurate per i clienti sono:\n\n${list}\n\nVuoi approfondire una di queste aree o vedere la situazione globale di oggi?`,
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
    const names = getCustomerFacingAreaNames(areas);
    const wanted = parsed.targetArea.toLowerCase();

    const similar =
      names.find((n) => n.toLowerCase().startsWith(wanted)) ||
      names.find((n) => n.toLowerCase().includes(wanted));

    if (!similar) {
      const msg = `L’area "${parsed.targetArea}" non esiste tra quelle cliente. Vuoi vedere la lista completa delle aree disponibili?`;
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
    activeFlowType: activeFlowAtStart?.type || null,
    operationalSituationalQuestion,
    brainDecision,
  });

  if (unified.operationalSignals) {
    brainDecision = decideNoraBrainDecision({
      parsed,
      userMessage: normalizedUserMessage,
      uiContext,
      activeFlowType: activeFlowAtStart?.type || null,
      operationalSignals: unified.operationalSignals,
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
    });

  const shouldForceGroundedOperationalAnswer =
    operationalAnswerGrounding.shouldUse &&
    operationalSituationalQuestion &&
    !isReservationIntentNow &&
    (unified.responseLaneDecision.lane === "local_operational_reply" ||
      unified.responseLaneDecision.lane === "director_operational_reply");

  const contextPhaseLatencyMs = elapsedMs(contextPhaseStartedAt);

  const systemPrompt = buildSystemPromptForGroq();
  const selectedProvider: TutorContextMeta["selectedProvider"] = "groq";
  const selectedModel = DEFAULT_GROQ_CHAT_MODEL;

  const promptDocsContextText =
    unified.responseLaneDecision.lane === "docs_help_reply" ||
    unified.responseLaneDecision.lane === "llm_general_reply"
      ? unified.docsContextText
      : "";

  const promptRagContextText =
    unified.responseLaneDecision.lane === "docs_help_reply" ||
    unified.responseLaneDecision.lane === "llm_general_reply"
      ? unified.ragContextText
      : "";

  const promptRagPayload = [
    unified.responseLanePromptDirective,
    operationalAnswerGrounding.promptBlock,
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

    const msg = shouldForceGroundedOperationalAnswer
      ? groundedCatchAnswer || operationalAnswerGrounding.groundedAnswer
      : isReservationIntentNow
        ? "Procedo con la richiesta in modalità operativa locale."
        : buildContextAwareAdvancedMotorFailureAnswer({
            userMessage: normalizedUserMessage,
            parsed,
            uiContext,
            docsContextText: unified.docsContextText,
          });

    const reply = buildReply(
      msg,
      isReservationIntentNow
        ? buildReservationContextAction(uiContext)
        : { type: "none" },
      {
        intent: parsed,
        uiContext: compactUiContextForMeta(uiContext),
        docsAssistUsed: unified.docsUsed,
        docsAssistSources: unified.docsSources,
        directorContextUsed: unified.directorContextUsed,
        directorContextDate: unified.directorContextDate,
        directorContext: compactDirectorContextForMeta(unified.directorSnapshot),
        memoryContextUsed: unified.memoryContextUsed,
        memoryContextCount: unified.memoryContextItems.length,
        operationalSignalsUsed: unified.operationalSignalsUsed,
        operationalSignalsSummary: unified.operationalSignals?.shortSummary || null,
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
        contextLayersUsed,
        operationalPriority: unified.operationalPriority,
        operationalPriorityReason: unified.operationalPriorityReason,
        operationalResponseLane: unified.responseLaneDecision.lane,
        operationalResponseLaneReason: unified.responseLaneDecision.reason,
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
        forcedGroundedOperationalAnswer: shouldForceGroundedOperationalAnswer,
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
        ui_context: compactUiContextForMeta(uiContext),
        docs_assist_used: unified.docsUsed,
        docs_assist_sources: unified.docsSources,
        director_context_used: unified.directorContextUsed,
        director_context_date: unified.directorContextDate,
        director_context: compactDirectorContextForMeta(unified.directorSnapshot),
        memory_context_used: unified.memoryContextUsed,
        memory_context_count: unified.memoryContextItems.length,
        operational_signals_used: unified.operationalSignalsUsed,
        operational_signals_summary: unified.operationalSignals?.shortSummary || null,
        operational_signals_flags: unified.operationalSignals?.summaryFlags || [],
        operational_service_load: unified.operationalSignals?.serviceLoad || null,
        operational_answer_grounding_used: operationalAnswerGrounding.shouldUse,
        operational_grounding_priority: operationalAnswerGrounding.priorityLevel,
        operational_grounding_label: operationalAnswerGrounding.priorityLabel,
        operational_grounding_focus: operationalAnswerGrounding.primaryFocus,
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
    ragChunksUsed: unified.ragChunks.length,
    operationalPriority: unified.operationalPriority,
    operationalPriorityReason: unified.operationalPriorityReason,
    operationalResponseLane: unified.responseLaneDecision.lane,
    operationalResponseLaneReason: unified.responseLaneDecision.reason,
    operationalSituationalQuestion,
    brainDecisionType: brainDecision.decisionType,
    brainLane: brainDecision.lane,
    brainPrimaryReason: brainDecision.primaryReason,
    brainReasonFlags: brainDecision.reasonFlags,
    brainShouldRespectActiveFlow: brainDecision.shouldRespectActiveFlow,
    brainShouldSuppressReservationDominance:
      brainDecision.shouldSuppressReservationDominance,
    brainShouldPreferOperationalReply:
      brainDecision.shouldPreferOperationalReply,
    restaurantId,
    sessionId,
    uiContext: compactUiContextForMeta(uiContext),
    docsAssistUsed: unified.docsUsed,
    docsAssistSources: unified.docsSources,
    directorContextUsed: unified.directorContextUsed,
    directorContextDate: unified.directorContextDate,
    memoryContextUsed: unified.memoryContextUsed,
    memoryContextCount: unified.memoryContextItems.length,
    operationalSignalsUsed: unified.operationalSignalsUsed,
    operationalSignalsSummary: unified.operationalSignals?.shortSummary || null,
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
    forcedGroundedOperationalAnswer: shouldForceGroundedOperationalAnswer,
    operationalAnswerShapedLocally:
      operationalAnswerShapingState.shapedLocally,
    operationalAnswerShapingMode: operationalAnswerShapingState.mode,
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
          ((flowToPersist?.data as Record<string, any>) || {}) as Record<string, any>,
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
    const shapedOperationalAnswer = shapeGroundedOperationalFinalAnswer({
      modelAnswer: finalAnswer,
      grounding: operationalAnswerGrounding,
      uiContext,
      forceLocalGroundedAnswer: shouldForceGroundedOperationalAnswer,
    });

    finalAnswer = shapedOperationalAnswer.answer;
    finalAction = { type: "none" };
    operationalAnswerShapingState.mode = shapedOperationalAnswer.shapingMode;
    operationalAnswerShapingState.shapedLocally =
      shapedOperationalAnswer.shapedLocally;

    if (shouldForceGroundedOperationalAnswer) {
      meta.operationalAnswerGroundedLocally = true;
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
      ui_context: compactUiContextForMeta(uiContext),
      docs_assist_used: unified.docsUsed,
      docs_assist_sources: unified.docsSources,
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
      operational_answer_shaped_locally:
        operationalAnswerShapingState.shapedLocally,
      operational_answer_shaping_mode:
        operationalAnswerShapingState.mode,
      context_layers_used: routingLogMeta.contextLayersUsed,
      knowledge_lane: routingLogMeta.knowledgeLane,
      operational_response_lane: unified.responseLaneDecision.lane,
      operational_response_lane_reason:
        unified.responseLaneDecision.reason,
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