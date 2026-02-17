/// <reference lib="deno.ns" />

import "@supabase/edge-runtime";
import { createClient } from "@supabase/supabase-js";

/**
 * ops-audio-worker (Edge Function)
 * Flow:
 * 1) claim pending job (rpc ops_claim_audio_job)
 * 2) download audio from storage
 * 3) transcribe via Groq Whisper
 * 4) quality gate (serious)
 * 5) extract structured JSON via Groq Chat (with memory context)
 * 6) upsert shift_briefings / shift_debriefs
 * 7) update ops_audio_jobs row
 * 8) update memory (service + restaurant + staff/roles) + best-effort enqueue consolidation
 */

type Kind = "briefing" | "debrief";
type Status = "pending" | "processing" | "done" | "error";

type Job = {
  id: string;
  restaurant_id: string;
  shift_id: string;
  kind: Kind;
  lang: "auto" | "it" | "en" | "fr" | "es" | string | null;
  audio_object_path: string;
  status: Status;
  target_id: string | null;
  input_text?: string | null;
};

type WorkerResult =
  | { ok: true; message: "no pending jobs" }
  | {
      ok: true;
      message: "processed";
      jobId: string;
      jobStatus: "done" | "error";
      targetId?: string | null;
      error?: string | null;
    };

const UI_LANGS = new Set(["auto", "it", "en", "fr", "es"]);

function json(data: any, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8" },
  });
}

function mustEnv(name: string) {
  const v = Deno.env.get(name);
  if (!v) throw new Error(`Missing env: ${name}`);
  return v;
}

function normalizeLang(v: any): "auto" | "it" | "en" | "fr" | "es" | null {
  if (v === null || v === undefined) return null;
  const s = String(v).trim().toLowerCase();
  return UI_LANGS.has(s) ? (s as any) : null;
}

function stripCodeFences(s: string) {
  return s
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```$/i, "")
    .trim();
}

/**
 * Extract first JSON object/array snippet from a model output, even if it contains extra text.
 * Handles string escaping and nested braces.
 */
function extractFirstJSONSnippet(raw: string): string | null {
  const s = stripCodeFences(String(raw ?? ""));
  const startObj = s.indexOf("{");
  const startArr = s.indexOf("[");

  let start = -1;
  if (startObj >= 0 && startArr >= 0) start = Math.min(startObj, startArr);
  else start = Math.max(startObj, startArr);

  if (start < 0) return null;

  const openCh = s[start]!;
  const closeCh = openCh === "{" ? "}" : "]";

  let depth = 0;
  let inStr = false;
  let esc = false;

  for (let i = start; i < s.length; i++) {
    const ch = s[i] as string;

    if (inStr) {
      if (esc) esc = false;
      else if (ch === "\\") esc = true;
      else if (ch === '"') inStr = false;
      continue;
    }

    if (ch === '"') {
      inStr = true;
      continue;
    }

    if (ch === openCh) depth++;
    else if (ch === closeCh) {
      depth--;
      if (depth === 0) return s.slice(start, i + 1);
    } else {
      // mixed nesting safeguard
      if (openCh === "{" && ch === "[") depth++;
      if (openCh === "[" && ch === "{") depth++;
      if (openCh === "{" && ch === "]") depth--;
      if (openCh === "[" && ch === "}") depth--;
      if (depth === 0) return s.slice(start, i + 1);
    }
  }

  return null;
}

function tryParseJsonLoose(raw: string): any | null {
  const cleaned = stripCodeFences(String(raw ?? ""));
  try {
    return JSON.parse(cleaned);
  } catch {
    // ignore
  }

  const snippet = extractFirstJSONSnippet(cleaned);
  if (!snippet) return null;

  try {
    return JSON.parse(snippet);
  } catch {
    return null;
  }
}

/* ============================================================
   SERIOUS TRANSCRIPT QUALITY GATE ✅
   - blocks ".", "Oh yeah", "Thank you", etc.
   ============================================================ */

const TRANSCRIPT_MIN_WORDS = 7;
const TRANSCRIPT_MIN_ALNUM = 40;
const TRANSCRIPT_MIN_UNIQUE = 5;
const TRANSCRIPT_MIN_SECONDS_HINT = "10–15s";

const TRIVIAL_PHRASES = new Set([
  ".",
  "..",
  "...",
  "ok",
  "okay",
  "va bene",
  "grazie",
  "grazie a tutti",
  "grazie mille",
  "thank you",
  "thanks",
  "thank you all",
  "oh yeah",
  "yeah",
  "yep",
  "nope",
  "ciao",
  "buonasera",
  "salve",
  "continua",
  "continuazione",
  "continuazione segue",
  "proseguire",
  "prossimamente",
]);

function normalizeForTrivialCheck(s: string) {
  return (s ?? "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ")
    .replace(/[\.\,\!\?\:\;\-\_\(\)\[\]\{\}"'`~@#$%^&*+=|\\/<>…]+/g, "");
}

function tokenWords(raw: string): string[] {
  const s = (raw ?? "").trim();
  if (!s) return [];
  const parts = s
    .split(/\s+/g)
    .map((w) => w.replace(/[^\p{L}\p{N}]+/gu, ""))
    .filter(Boolean);
  return parts;
}

function transcriptStats(t: string) {
  const words = tokenWords(t);
  const meaningfulWords = words.filter((w) => /[\p{L}\p{N}]/u.test(w));
  const unique = new Set(meaningfulWords.map((w) => w.toLowerCase())).size;
  const alnum = (t ?? "").replace(/[^\p{L}\p{N}]+/gu, "");
  return {
    words: meaningfulWords.length,
    unique,
    alnum: alnum.length,
    normalized: normalizeForTrivialCheck(t),
  };
}

function assessTranscript(
  t: string,
): { ok: true } | { ok: false; message: string } {
  const s = (t ?? "").trim();
  if (!s) {
    return {
      ok: false,
      message:
        `Audio non abbastanza chiaro. Registra almeno ${TRANSCRIPT_MIN_SECONDS_HINT} parlando vicino al microfono.` +
        ` (qualità insufficiente)`,
    };
  }

  const st = transcriptStats(s);

  if (TRIVIAL_PHRASES.has(st.normalized) || st.normalized.length < 8) {
    return {
      ok: false,
      message: `Audio troppo corto o poco informativo. Registra almeno ${TRANSCRIPT_MIN_SECONDS_HINT} parlando chiaramente.`,
    };
  }

  if (
    st.words < TRANSCRIPT_MIN_WORDS ||
    st.alnum < TRANSCRIPT_MIN_ALNUM ||
    st.unique < TRANSCRIPT_MIN_UNIQUE
  ) {
    return {
      ok: false,
      message: `Audio poco informativo. Prova ${TRANSCRIPT_MIN_SECONDS_HINT} di parlato chiaro (evita rumore/musica).`,
    };
  }

  return { ok: true };
}

/* ============================================================
   GROQ (Transcribe + JSON)
   ============================================================ */

async function groqTranscribe(params: {
  apiKey: string;
  audio: Blob;
  lang?: string | null;
}) {
  const form = new FormData();
  form.append("file", params.audio, "audio.webm");
  form.append("model", "whisper-large-v3-turbo");
  if (params.lang && params.lang !== "auto")
    form.append("language", params.lang);

  const r = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", {
    method: "POST",
    headers: { Authorization: `Bearer ${params.apiKey}` },
    body: form,
  });

  const j = await r.json().catch(() => ({}));
  if (!r.ok)
    throw new Error(`groq transcribe failed: ${r.status} ${JSON.stringify(j)}`);

  const text = (j?.text || "").toString();
  if (!text.trim()) throw new Error("empty transcript");
  return text;
}

async function groqRepairJSON(params: {
  apiKey: string;
  kind: Kind;
  rawModelText: string;
  transcript: string;
  localeHint: string;
  memoryContext?: string | null;
}) {
  const system = `Sei un direttore operativo (ristorazione).
Devi produrre o riparare JSON valido.
Regole ferree:
- Rispondi SOLO con JSON valido.
- Niente testo extra, niente markdown.
- Se mancano campi, usa null o array vuoti.`;

  const memoryBlock = params.memoryContext
    ? `\n\nCONTESTO STORICO (eventi recenti):\n${params.memoryContext}\n\nUsalo SOLO per coerenza (regole ricorrenti, azioni aperte). Non inventare.\n`
    : "";

  const user = `Lingua: ${params.localeHint}
Tipo: ${params.kind}${memoryBlock}

OUTPUT MODELLO (da riparare):
${params.rawModelText}

TRANSCRIPT (fonte vera):
${params.transcript}
`;

  const r = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${params.apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: Deno.env.get("GROQ_CHAT_MODEL") || "llama-3.3-70b-versatile",
      temperature: 0,
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
    }),
  });

  const raw = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(raw?.error?.message || "json repair failed");

  const content = (raw?.choices?.[0]?.message?.content || "").toString().trim();
  const parsed = tryParseJsonLoose(content);
  if (!parsed) throw new Error("Model did not return valid JSON");
  return parsed;
}

async function groqExtractJSON(params: {
  apiKey: string;
  kind: Kind;
  transcript: string;
  localeHint: string;
  memoryContext?: string | null;
}) {
  const system =
    params.kind === "briefing"
      ? `Sei un direttore operativo (ristorazione) che sintetizza un briefing pre-servizio.
Rispondi SOLO in JSON valido, conciso, utile e operativo.`
      : `Sei un direttore operativo (ristorazione) che sintetizza un debrief post-servizio.
Rispondi SOLO in JSON valido, conciso, utile e operativo.`;

  const memoryBlock = params.memoryContext
    ? `\n\nCONTESTO STORICO (eventi operativi recenti):\n${params.memoryContext}\n\nUsalo SOLO per coerenza (regole ricorrenti, azioni aperte). Non inventare.\n`
    : "";

  const user =
    params.kind === "briefing"
      ? `Lingua: ${params.localeHint}.${memoryBlock}
Estrai un piano operativo per il servizio da questo transcript.
Campi suggeriti (non obbligatori):
{
  "service_date": "YYYY-MM-DD",
  "expected_pax": number|null,
  "peak_window": {"start":"HH:MM"|null,"end":"HH:MM"|null},
  "roles": [{"name": "...", "role":"...", "area":"...", "notes": "..."}],
  "priorities": ["..."],
  "rules": ["..."],
  "fallbacks": ["..."],
  "risks": [{"risk":"...", "mitigation":"..."}]
}
Transcript:
${params.transcript}`
      : `Lingua: ${params.localeHint}.${memoryBlock}
Estrai un riepilogo outcome da questo transcript.
Campi suggeriti (non obbligatori):
{
  "service_date":"YYYY-MM-DD",
  "what_went_well":["..."],
  "issues":[{"issue":"...","impact":"...","cause":"...","fix":"..."}],
  "metrics":{"pax":number|null,"wait_times":{"drinks_min":number|null,"food_min":number|null}},
  "action_items":[{"owner":"...","task":"...","due":"today|tomorrow|date|null"}]
}
Transcript:
${params.transcript}`;

  const r = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${params.apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: Deno.env.get("GROQ_CHAT_MODEL") || "llama-3.3-70b-versatile",
      temperature: 0.2,
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
    }),
  });

  const raw = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(raw?.error?.message || "json extraction failed");

  const content = (raw?.choices?.[0]?.message?.content || "").toString().trim();

  const parsed1 = tryParseJsonLoose(content);
  if (parsed1) return { json: parsed1, rawText: content };

  const repaired = await groqRepairJSON({
    apiKey: params.apiKey,
    kind: params.kind,
    rawModelText: content,
    transcript: params.transcript,
    localeHint: params.localeHint,
    memoryContext: params.memoryContext ?? null,
  });

  return { json: repaired, rawText: content };
}

/* ============================================================
   DB helpers
   ============================================================ */

async function safeUpdateJob(
  supabase: any,
  id: string,
  patch: Record<string, any>,
) {
  const { error } = await supabase
    .from("ops_audio_jobs")
    .update(patch)
    .eq("id", id);
  if (!error) return;

  console.log("safeUpdateJob error:", error.message);

  // best-effort fallback: update only status if present
  if (patch?.status) {
    await supabase
      .from("ops_audio_jobs")
      .update({ status: patch.status })
      .eq("id", id);
  }
}

function deriveRulesBinding(jsonResult: any): boolean {
  const rules = jsonResult?.rules;
  return Array.isArray(rules) && rules.length > 0;
}

function deriveTacticsFlexible(jsonResult: any): boolean {
  const fallbacks = jsonResult?.fallbacks;
  return Array.isArray(fallbacks) && fallbacks.length > 0;
}

async function upsertTargetRowForJob(params: {
  supabase: any;
  job: Job;
  transcript: string;
  jsonResult: any;
  inputText?: string | null;
}) {
  const { supabase, job, transcript, jsonResult } = params;
  const inputText = params.inputText ?? null;

  const common = {
    shift_id: job.shift_id,
    restaurant_id: job.restaurant_id,
    input_text: inputText,
    transcript,
    audio_path: job.audio_object_path,
    audio_object_path: job.audio_object_path,
  };

  if (job.kind === "briefing") {
    const payload = {
      ...common,
      plan_json: jsonResult,
      rules_binding: deriveRulesBinding(jsonResult),
      tactics_flexible: deriveTacticsFlexible(jsonResult),
    };

    const up = await supabase
      .from("shift_briefings")
      .upsert(payload, { onConflict: "shift_id" })
      .select("id")
      .single();
    if (!up.error && up.data?.id) return { id: up.data.id as string };

    const ex = await supabase
      .from("shift_briefings")
      .select("id")
      .eq("shift_id", job.shift_id)
      .maybeSingle();
    if (ex.data?.id) {
      const u = await supabase
        .from("shift_briefings")
        .update(payload)
        .eq("id", ex.data.id)
        .select("id")
        .single();
      if (u.error)
        throw new Error(`shift_briefings update: ${u.error.message}`);
      return { id: u.data.id as string };
    }

    const ins = await supabase
      .from("shift_briefings")
      .insert(payload)
      .select("id")
      .single();
    if (ins.error)
      throw new Error(`shift_briefings insert: ${ins.error.message}`);
    return { id: ins.data.id as string };
  }

  // debrief
  const payload = {
    ...common,
    outcome_json: jsonResult,
  };

  const up = await supabase
    .from("shift_debriefs")
    .upsert(payload, { onConflict: "shift_id" })
    .select("id")
    .single();
  if (!up.error && up.data?.id) return { id: up.data.id as string };

  const ex = await supabase
    .from("shift_debriefs")
    .select("id")
    .eq("shift_id", job.shift_id)
    .maybeSingle();
  if (ex.data?.id) {
    const u = await supabase
      .from("shift_debriefs")
      .update(payload)
      .eq("id", ex.data.id)
      .select("id")
      .single();
    if (u.error) throw new Error(`shift_debriefs update: ${u.error.message}`);
    return { id: u.data.id as string };
  }

  const ins = await supabase
    .from("shift_debriefs")
    .insert(payload)
    .select("id")
    .single();
  if (ins.error) throw new Error(`shift_debriefs insert: ${ins.error.message}`);
  return { id: ins.data.id as string };
}

/* ============================================================
   MEMORY (true memory layers)
   - Service (today/this week, time-bounded)
   - Restaurant (patterns/KPI/rules that persist)
   - Staff/Roles (entity memory, can be later mapped to staff_people)
   Tables (recommended):
     ops_memory_items (new) + ops_memory_rollups (optional) + ops_memory_jobs (optional)
   Compatibility:
     if your current ops_memory_items is legacy, inserts fallback to legacy format
   ============================================================ */

type MemoryScope = "service" | "restaurant" | "staff";
type MemoryKind =
  | "priority"
  | "rule"
  | "fallback"
  | "risk"
  | "issue"
  | "action_item"
  | "went_well"
  | "kpi_signal"
  | "pattern_candidate"
  | "role_note";

type MemoryItemV2 = {
  restaurant_id: string;
  scope: MemoryScope;
  kind: MemoryKind;
  summary: string;

  // Optional linking
  shift_id?: string | null;
  source_job_id?: string | null;

  // Entity memory (staff/role etc.)
  entity_type?: string | null;
  entity_id?: string | null;
  entity_label?: string | null;

  // Time-bounded service memory
  time_start?: string | null;
  time_end?: string | null;

  // Scoring
  importance?: number | null; // 1..100
  confidence?: number | null; // 0..1

  // Evidence payload (light, safe, queryable)
  evidence?: any | null;

  // Source tag
  source?: string | null; // "ops_audio"
};

type MemoryItemLegacy = {
  restaurant_id: string;
  shift_id: string | null;
  kind: Kind | null;
  service_date: string | null;
  category: string;
  title: string;
  details: any | null;
  source_job_id: string;
};

function toISODateOrNull(v: any): string | null {
  const s = String(v ?? "").trim();
  if (!s) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  return null;
}

function toHHMMOrNull(v: any): string | null {
  const s = String(v ?? "").trim();
  if (!s) return null;
  if (/^\d{2}:\d{2}$/.test(s)) return s;
  return null;
}

function dateISOToBounds(
  serviceDateISO: string | null,
  _kind: Kind,
): { start: string | null; end: string | null } {
  if (!serviceDateISO) return { start: null, end: null };
  // Service memory wants a clear window. If we do not know shift times, default to evening range.
  // Briefing tends to precede service, debrief follows. We keep the same day window and let rollups consolidate.
  const start = `${serviceDateISO}T00:00:00.000Z`;
  const end = `${serviceDateISO}T23:59:59.999Z`;
  return { start, end };
}

function clamp01(n: any): number {
  const x = Number(n);
  if (!Number.isFinite(x)) return 0;
  return Math.max(0, Math.min(1, x));
}

function clampInt(n: any, lo: number, hi: number): number {
  const x = Math.trunc(Number(n));
  if (!Number.isFinite(x)) return lo;
  return Math.max(lo, Math.min(hi, x));
}

function safeStr(v: any, maxLen = 260) {
  const s = String(v ?? "")
    .trim()
    .replace(/\s+/g, " ");
  if (!s) return "";
  return s.length > maxLen ? s.slice(0, maxLen - 1).trimEnd() + "…" : s;
}

function pickOwnerLabel(v: any): string | null {
  const s = safeStr(v, 80);
  if (!s) return null;
  // normalize small noise
  const lowered = s.toLowerCase();
  if (lowered === "io" || lowered === "noi" || lowered === "staff") return s;
  return s;
}

function buildMemoryV2(job: Job, jsonResult: any): MemoryItemV2[] {
  const j = jsonResult && typeof jsonResult === "object" ? jsonResult : {};
  const service_date = toISODateOrNull(j.service_date) || null;
  const bounds = dateISOToBounds(service_date, job.kind);

  const evidenceBase = {
    source_job_id: job.id,
    shift_id: job.shift_id,
    kind: job.kind,
    audio_object_path: job.audio_object_path,
  };

  const out: MemoryItemV2[] = [];

  // IMPORTANT: we inject these fields to avoid duplicates ("restaurant_id specified more than once")
  const push = (
    it: Omit<
      MemoryItemV2,
      "restaurant_id" | "shift_id" | "source_job_id" | "source"
    >,
  ) => {
    const summary = safeStr(it.summary, 320);
    if (!summary) return;

    out.push({
      ...it,
      restaurant_id: job.restaurant_id,
      shift_id: job.shift_id || null,
      source_job_id: job.id,
      source: "ops_audio",
      summary,
    });
  };

  const pushService = (
    kind: MemoryKind,
    summary: string,
    evidence?: any,
    importance = 55,
    confidence = 0.72,
  ) => {
    push({
      scope: "service",
      kind,
      summary,
      time_start: bounds.start,
      time_end: bounds.end,
      importance: clampInt(importance, 1, 100),
      confidence: clamp01(confidence),
      evidence: { ...evidenceBase, ...(evidence ?? {}) },
    });
  };

  const pushRestaurant = (
    kind: MemoryKind,
    summary: string,
    evidence?: any,
    importance = 60,
    confidence = 0.55,
  ) => {
    push({
      scope: "restaurant",
      kind,
      summary,
      importance: clampInt(importance, 1, 100),
      confidence: clamp01(confidence),
      evidence: { ...evidenceBase, ...(evidence ?? {}) },
    });
  };

  const pushStaff = (
    kind: MemoryKind,
    summary: string,
    entity_label: string | null,
    evidence?: any,
    importance = 55,
    confidence = 0.6,
    entity_type = "staff_or_role",
  ) => {
    push({
      scope: "staff",
      kind,
      summary,
      entity_type,
      entity_label: entity_label || null,
      importance: clampInt(importance, 1, 100),
      confidence: clamp01(confidence),
      evidence: { ...evidenceBase, ...(evidence ?? {}) },
    });
  };

  // peak window can be a restaurant pattern hint
  const pw =
    j.peak_window && typeof j.peak_window === "object" ? j.peak_window : null;
  const peakStart = pw ? toHHMMOrNull(pw.start) : null;
  const peakEnd = pw ? toHHMMOrNull(pw.end) : null;
  if (peakStart || peakEnd) {
    const s = [
      peakStart ? `inizio ${peakStart}` : null,
      peakEnd ? `fine ${peakEnd}` : null,
    ]
      .filter(Boolean)
      .join(", ");
    pushRestaurant(
      "pattern_candidate",
      `Finestra di picco citata: ${s}`,
      { peak_window: { start: peakStart, end: peakEnd }, service_date },
      52,
      0.48,
    );
  }

  // expected pax can be a KPI signal (service + restaurant)
  const expectedPax = Number(j.expected_pax);
  if (Number.isFinite(expectedPax) && expectedPax > 0) {
    pushService(
      "kpi_signal",
      `PAX attesi: ${Math.trunc(expectedPax)}`,
      { expected_pax: Math.trunc(expectedPax), service_date },
      58,
      0.75,
    );
    pushRestaurant(
      "kpi_signal",
      `Trend PAX (citato): ${Math.trunc(expectedPax)}`,
      { expected_pax: Math.trunc(expectedPax), service_date },
      45,
      0.42,
    );
  }

  // briefing: priorities/rules/fallbacks/risks
  const priorities = Array.isArray(j.priorities) ? j.priorities : [];
  priorities.forEach((p: any) => {
    const t = safeStr(p, 220);
    if (!t) return;
    pushService("priority", t, { service_date }, 63, 0.78);
    // A repeated priority becomes a restaurant pattern later. We plant a candidate.
    pushRestaurant(
      "pattern_candidate",
      `Priorità ricorrente? ${t}`,
      { service_date },
      40,
      0.35,
    );
  });

  const rules = Array.isArray(j.rules) ? j.rules : [];
  rules.forEach((r: any) => {
    const t = safeStr(r, 220);
    if (!t) return;
    pushService("rule", t, { service_date }, 60, 0.76);
    pushRestaurant(
      "pattern_candidate",
      `Regola operativa citata: ${t}`,
      { service_date },
      55,
      0.52,
    );
  });

  const fallbacks = Array.isArray(j.fallbacks) ? j.fallbacks : [];
  fallbacks.forEach((f: any) => {
    const t = safeStr(f, 220);
    if (!t) return;
    pushService("fallback", t, { service_date }, 54, 0.7);
    pushRestaurant(
      "pattern_candidate",
      `Fallback operativo: ${t}`,
      { service_date },
      46,
      0.45,
    );
  });

  const risks = Array.isArray(j.risks) ? j.risks : [];
  risks.forEach((r: any) => {
    const o = r && typeof r === "object" ? r : {};
    const title = safeStr(o.risk || o.title || "", 220);
    if (!title) return;
    const mitigation = safeStr(o.mitigation || "", 220);
    const line = mitigation ? `${title}. Mitigazione: ${mitigation}` : title;
    pushService("risk", line, { service_date, risk: o }, 75, 0.74);
    pushRestaurant(
      "pattern_candidate",
      `Rischio ricorrente? ${title}`,
      { service_date, risk: o },
      55,
      0.45,
    );
  });

  // roles: staff memory seeds (names/roles/areas)
  const roles = Array.isArray(j.roles) ? j.roles : [];
  roles.forEach((r: any) => {
    const o = r && typeof r === "object" ? r : {};
    const name = safeStr(o.name || "", 70);
    const role = safeStr(o.role || "", 70);
    const area = safeStr(o.area || "", 70);
    const notes = safeStr(o.notes || "", 220);

    const label = [name, role, area].filter(Boolean).join(" · ");
    if (!label) return;

    const summary = notes ? `${label}: ${notes}` : label;
    pushStaff(
      "role_note",
      summary,
      name || label,
      { role: o, service_date },
      58,
      0.62,
      "staff_role",
    );
  });

  // debrief: what went well, issues, action items, metrics
  const wentWell = Array.isArray(j.what_went_well) ? j.what_went_well : [];
  wentWell.forEach((w: any) => {
    const t = safeStr(w, 240);
    if (!t) return;
    pushService("went_well", t, { service_date }, 50, 0.7);
    pushRestaurant(
      "pattern_candidate",
      `Cosa ha funzionato: ${t}`,
      { service_date },
      38,
      0.38,
    );
  });

  const issues = Array.isArray(j.issues) ? j.issues : [];
  issues.forEach((it: any) => {
    const o = it && typeof it === "object" ? it : {};
    const issue = safeStr(o.issue || o.title || "", 220);
    if (!issue) return;
    const fix = safeStr(o.fix || "", 220);
    const cause = safeStr(o.cause || "", 180);
    const impact = safeStr(o.impact || "", 180);

    const parts = [
      issue,
      impact ? `Impatto: ${impact}` : null,
      cause ? `Causa: ${cause}` : null,
      fix ? `Fix: ${fix}` : null,
    ].filter(Boolean);

    const line = parts.join(" · ");
    pushService("issue", line, { service_date, issue: o }, 78, 0.76);
    pushRestaurant(
      "pattern_candidate",
      `Problema ricorrente? ${issue}`,
      { service_date, issue: o },
      62,
      0.5,
    );
  });

  const actionItems = Array.isArray(j.action_items) ? j.action_items : [];
  actionItems.forEach((a: any) => {
    const o = a && typeof a === "object" ? a : {};
    const task = safeStr(o.task || o.title || "", 240);
    if (!task) return;
    const owner = pickOwnerLabel(o.owner);
    const due = safeStr(o.due || "", 40);

    const line = [
      task,
      owner ? `Owner: ${owner}` : null,
      due ? `Due: ${due}` : null,
    ]
      .filter(Boolean)
      .join(" · ");
    pushService(
      "action_item",
      line,
      { service_date, action_item: o },
      72,
      0.74,
    );

    if (owner) {
      pushStaff(
        "action_item",
        `Azione assegnata: ${task}${due ? ` (due: ${due})` : ""}`,
        owner,
        { service_date, action_item: o },
        65,
        0.62,
        "staff_owner",
      );
    }
  });

  const metrics = j.metrics && typeof j.metrics === "object" ? j.metrics : null;
  if (metrics) {
    const pax = Number((metrics as any).pax);
    if (Number.isFinite(pax) && pax > 0) {
      pushService(
        "kpi_signal",
        `PAX (consuntivo): ${Math.trunc(pax)}`,
        { service_date, metrics },
        60,
        0.72,
      );
      pushRestaurant(
        "kpi_signal",
        `KPI PAX (consuntivo): ${Math.trunc(pax)}`,
        { service_date, metrics },
        50,
        0.5,
      );
    }

    const wt =
      (metrics as any).wait_times &&
      typeof (metrics as any).wait_times === "object"
        ? (metrics as any).wait_times
        : null;
    if (wt) {
      const drinks = Number(wt.drinks_min);
      const food = Number(wt.food_min);
      const bits: string[] = [];
      if (Number.isFinite(drinks) && drinks > 0)
        bits.push(`drink ${Math.trunc(drinks)}m`);
      if (Number.isFinite(food) && food > 0)
        bits.push(`food ${Math.trunc(food)}m`);
      if (bits.length) {
        const line = `Attese: ${bits.join(" · ")}`;
        pushService(
          "kpi_signal",
          line,
          { service_date, wait_times: wt },
          66,
          0.7,
        );
        pushRestaurant(
          "pattern_candidate",
          `Attese segnalate: ${bits.join(", ")}`,
          { service_date, wait_times: wt },
          55,
          0.45,
        );
      }
    }
  }

  // Guardrail: keep it lean, let rollups do the rest
  return out.slice(0, 140);
}

function buildLegacyMemoryItems(job: Job, jsonResult: any): MemoryItemLegacy[] {
  const j = jsonResult && typeof jsonResult === "object" ? jsonResult : {};
  const service_date = toISODateOrNull(j.service_date) || null;

  const out: MemoryItemLegacy[] = [];
  const push = (category: string, title: string, details: any) => {
    const t = String(title ?? "").trim();
    if (!t) return;
    out.push({
      restaurant_id: job.restaurant_id,
      shift_id: job.shift_id || null,
      kind: job.kind || null,
      service_date,
      category,
      title: t,
      details: details ?? null,
      source_job_id: job.id,
    });
  };

  const priorities = Array.isArray(j.priorities) ? j.priorities : [];
  priorities.forEach((p: any) => push("priority", String(p ?? ""), null));

  const rules = Array.isArray(j.rules) ? j.rules : [];
  rules.forEach((r: any) => push("rule", String(r ?? ""), null));

  const fallbacks = Array.isArray(j.fallbacks) ? j.fallbacks : [];
  fallbacks.forEach((f: any) => push("fallback", String(f ?? ""), null));

  const risks = Array.isArray(j.risks) ? j.risks : [];
  risks.forEach((r: any) => {
    const o = r && typeof r === "object" ? r : {};
    const title = o.risk || o.title || "Rischio";
    push("risk", String(title ?? ""), o);
  });

  const roles = Array.isArray(j.roles) ? j.roles : [];
  roles.forEach((r: any) => {
    const o = r && typeof r === "object" ? r : {};
    const title = [o.name, o.role, o.area].filter(Boolean).join(" · ");
    push("role", title, o);
  });

  const wentWell = Array.isArray(j.what_went_well) ? j.what_went_well : [];
  wentWell.forEach((w: any) => push("went_well", String(w ?? ""), null));

  const issues = Array.isArray(j.issues) ? j.issues : [];
  issues.forEach((it: any) => {
    const o = it && typeof it === "object" ? it : {};
    const title = o.issue || o.title || "Issue";
    push("issue", String(title ?? ""), o);
  });

  const actionItems = Array.isArray(j.action_items) ? j.action_items : [];
  actionItems.forEach((a: any) => {
    const o = a && typeof a === "object" ? a : {};
    const title = o.task || o.title || "Azione";
    push("action_item", String(title ?? ""), o);
  });

  return out.slice(0, 120);
}

async function saveMemoryItemsCompat(supabase: any, job: Job, jsonResult: any) {
  // 1) Try V2 schema (scope/kind/summary/etc.)
  const v2 = buildMemoryV2(job, jsonResult);

  if (v2.length) {
    const { error } = await supabase.from("ops_memory_items").insert(v2);
    if (!error) return;

    // If schema is not ready, fallback silently to legacy insert
    const msg = String(error?.message || "");
    console.log("saveMemoryItemsCompat v2 insert error:", msg);
  }

  // 2) Fallback legacy
  const legacy = buildLegacyMemoryItems(job, jsonResult);
  if (!legacy.length) return;

  const { error: e2 } = await supabase.from("ops_memory_items").insert(legacy);
  if (e2) console.log("saveMemoryItemsCompat legacy insert error:", e2.message);
}

async function enqueueMemoryConsolidationJob(
  supabase: any,
  restaurantId: string,
  sourceJobId: string,
) {
  // This is best-effort. If table does not exist, we do not block audio processing.
  try {
    const payload = {
      restaurant_id: restaurantId,
      source_type: "audio_job_done",
      source_ref: sourceJobId,
      status: "queued",
      attempts: 0,
    };
    const { error } = await supabase.from("ops_memory_jobs").insert(payload);
    if (error)
      console.log("enqueueMemoryConsolidationJob error:", error.message);
  } catch (e: any) {
    console.log(
      "enqueueMemoryConsolidationJob skipped:",
      e?.message || "unknown",
    );
  }
}

async function loadRecentMemoryForPrompt(
  supabase: any,
  restaurantId: string,
  limit = 22,
) {
  // Prefer rollups if available (premium recall without noise)
  try {
    const { data: roll, error: er } = await supabase
      .from("ops_memory_rollups")
      .select("period,period_start,summary,created_at")
      .eq("restaurant_id", restaurantId)
      .order("period_start", { ascending: false })
      .limit(2);

    if (!er && Array.isArray(roll) && roll.length) {
      const lines = roll.map((x: any) => {
        const p = String(x?.period || "").toUpperCase();
        const d = x?.period_start ? String(x.period_start).slice(0, 10) : "";
        const s = safeStr(x?.summary || "", 700);
        return `- [${p}] ${d} ${s}`.trim();
      });
      const joined = lines.filter(Boolean).join("\n");
      if (joined.trim()) return joined.trim();
    }
  } catch {
    // ignore
  }

  const capped = Math.max(5, Math.min(50, limit));

  // Try V2 columns first
  try {
    const { data, error } = await supabase
      .from("ops_memory_items")
      .select("scope,kind,summary,time_start,created_at")
      .eq("restaurant_id", restaurantId)
      .order("created_at", { ascending: false })
      .limit(capped);

    if (!error && Array.isArray(data) && data.length) {
      const lines = data.map((x: any) => {
        const scope = x?.scope ? String(x.scope).toUpperCase() : null;
        const kind = x?.kind ? String(x.kind).toUpperCase() : null;
        const summary = x?.summary ? String(x.summary).trim() : "";
        if (!summary) return "";
        const tag = [scope, kind].filter(Boolean).join(":");
        const when = x?.time_start
          ? `(${String(x.time_start).slice(0, 10)}) `
          : "";
        return `- ${when}${tag ? `[${tag}] ` : ""}${summary}`.trim();
      });

      const out = lines.filter(Boolean).join("\n").trim();
      if (out) return out;
    }
  } catch {
    // ignore
  }

  // Legacy fallback
  try {
    const { data, error } = await supabase
      .from("ops_memory_items")
      .select("service_date,category,title,created_at")
      .eq("restaurant_id", restaurantId)
      .order("created_at", { ascending: false })
      .limit(capped);

    if (error || !Array.isArray(data) || !data.length) return null;

    const lines = data.map((x: any) => {
      const d = x?.service_date ? `(${x.service_date}) ` : "";
      const cat = String(x?.category || "").toUpperCase();
      const title = String(x?.title || "").trim();
      if (!title) return "";
      return `- ${d}[${cat}] ${title}`.trim();
    });

    const out = lines.filter(Boolean).join("\n").trim();
    return out || null;
  } catch {
    return null;
  }
}

/* ============================================================
   CLAIM + PROCESS
   ============================================================ */

async function claimOneJob(
  supabase: any,
  restaurantId: string | null,
): Promise<Job | null> {
  const { data, error } = await supabase.rpc("ops_claim_audio_job", {
    p_restaurant_id: restaurantId,
  });

  if (error) throw new Error(error.message);

  const row = Array.isArray(data) ? data[0] : data;
  if (!row?.id) return null;

  // normalize minimal shape
  const j: Job = {
    id: String(row.id),
    restaurant_id: String(row.restaurant_id),
    shift_id: String(row.shift_id),
    kind: String(row.kind) as Kind,
    lang: row.lang ?? null,
    audio_object_path: String(row.audio_object_path),
    status: String(row.status) as Status,
    target_id: row.target_id ?? null,
    input_text: row.input_text ?? null,
  };

  return j;
}

async function processOneJob(
  supabase: any,
  groqApiKey: string,
  restaurantId: string | null,
): Promise<WorkerResult> {
  const j = await claimOneJob(supabase, restaurantId);
  if (!j) return { ok: true, message: "no pending jobs" };

  // minimal “good logs”
  console.log("ops-audio: claimed", {
    id: j.id,
    kind: j.kind,
    restaurant: j.restaurant_id,
  });

  let transcript: string | null = null;

  try {
    // 1) download audio
    const { data: audioBlob, error: dlErr } = await supabase.storage
      .from("ops-audio")
      .download(j.audio_object_path);
    if (dlErr || !audioBlob)
      throw new Error(dlErr?.message || "audio download failed");

    // 2) transcribe
    const jobLang = normalizeLang(j.lang);
    const transcribeLang = jobLang && jobLang !== "auto" ? jobLang : null;

    transcript = String(
      await groqTranscribe({
        apiKey: groqApiKey,
        audio: audioBlob,
        lang: transcribeLang,
      }),
    ).trim();
    if (!transcript) throw new Error("empty transcript");

    // 3) quality gate
    const quality = assessTranscript(transcript);
    if (!quality.ok) {
      await safeUpdateJob(supabase, j.id, {
        status: "error",
        error_message: quality.message,
        transcript,
        target_id: null,
        json_result: null,
      });

      console.log("ops-audio: rejected", { id: j.id, reason: "quality_gate" });
      return {
        ok: true,
        message: "processed",
        jobId: j.id,
        jobStatus: "error",
        error: quality.message,
      };
    }

    // 4) load memory context (rollups first, then items)
    const memoryContext = await loadRecentMemoryForPrompt(
      supabase,
      j.restaurant_id,
      22,
    );

    // 5) extract JSON
    const localeHint = jobLang && jobLang !== "auto" ? jobLang : "auto";
    const extracted = await groqExtractJSON({
      apiKey: groqApiKey,
      kind: j.kind,
      transcript,
      localeHint,
      memoryContext,
    });

    const jsonResult = extracted.json;

    // 6) upsert target row
    const target = await upsertTargetRowForJob({
      supabase,
      job: j,
      transcript,
      jsonResult,
      inputText: j.input_text ?? null,
    });

    // 7) update job
    await safeUpdateJob(supabase, j.id, {
      status: "done",
      transcript,
      json_result: jsonResult,
      error_message: null,
      target_id: target?.id ?? null,
    });

    // 8) update memory (3 layers) + enqueue consolidation
    await saveMemoryItemsCompat(supabase, j, jsonResult);
    await enqueueMemoryConsolidationJob(supabase, j.restaurant_id, j.id);

    console.log("ops-audio: done", { id: j.id, target: target?.id ?? null });

    return {
      ok: true,
      message: "processed",
      jobId: j.id,
      jobStatus: "done",
      targetId: target?.id ?? null,
      error: null,
    };
  } catch (e: any) {
    const msg = e?.message || "unknown error";

    const patch: Record<string, any> = {
      status: "error",
      error_message: msg,
      target_id: null,
      json_result: null,
    };
    if (transcript) patch.transcript = transcript;

    await safeUpdateJob(supabase, j.id, patch);

    console.log("ops-audio: error", { id: j.id, msg });

    // Important: still 200 response so kick is "ok"
    return {
      ok: true,
      message: "processed",
      jobId: j.id,
      jobStatus: "error",
      error: msg,
    };
  }
}

/* ============================================================
   HTTP handler
   ============================================================ */

Deno.serve(async (req: Request) => {
  try {
    // Only POST/GET are relevant
    if (req.method !== "POST" && req.method !== "GET") {
      return json({ ok: false, error: "Method not allowed" }, 405);
    }

    const supabaseUrl = mustEnv("SUPABASE_URL");
    const serviceRole = mustEnv("SUPABASE_SERVICE_ROLE_KEY");
    const groqApiKey = mustEnv("GROQ_API_KEY");

    const url = new URL(req.url);
    const restaurantId =
      (url.searchParams.get("restaurantId") || "").trim() || null;

    const supabase = createClient(supabaseUrl, serviceRole, {
      auth: { persistSession: false },
    });

    const result = await processOneJob(supabase, groqApiKey, restaurantId);

    // Apple level: always calm, always consistent
    return json(result, 200);
  } catch (e: any) {
    // Only true infra errors end up here
    return json({ ok: false, error: e?.message || "worker error" }, 500);
  }
});
