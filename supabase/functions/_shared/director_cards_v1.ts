// supabase/functions/_shared/director_cards_v1.ts
// Decision Card Contract v1 — Enterprise 2030 → Director 2050
// Deno-safe, zero deps.

export type Json =
  | null
  | boolean
  | number
  | string
  | Json[]
  | { [key: string]: Json };

export type CardSeverity = "info" | "warn" | "critical";

export type CardStatus =
  | "open"
  | "ack"
  | "todo"
  | "pending"
  | "done"
  | "dismissed";

export type DirectorCardUpsertRow = {
  restaurant_id: string;
  status: CardStatus;
  priority: number;
  category: string;
  area_id?: string | null;
  related_date?: string | null;
  dedup_key: string;
  valid_from: string;
  valid_to?: string | null;
  created_by: string;
  updated_at?: string;
  title: string;
  summary: string;
  reason?: string | null;
  evidence_json: Json;
  cta_json: Json;
  tags: string[];
  payload_json: Json;
  severity: CardSeverity;
  priority_score: number;
  fingerprint?: string | null;
  cooldown_until?: string | null;
  expires_at?: string | null;
  actions: Json;
  context: Json;
  source_refs: Json;
  last_snapshot_at?: string | null;
};

type JsonObject = { [key: string]: Json };

// Card-like minimal contract (compatibile con OpsDirectorCardInsert in ops-rule-runner)
// Importante: ritorniamo lo stesso T, così chi chiama mantiene il proprio tipo.
type DirectorCardUpsertLike = {
  restaurant_id: string;
  status: string;
  priority: number;
  category: string;
  dedup_key: string;
  valid_from: string;
  created_by: string;
  title: string;
  summary: string;
  evidence_json: Json;
  cta_json: Json;
  tags: string[];
  payload_json: Json;
  severity: string;
  priority_score: number;
  fingerprint?: string | null;

  // extra opzionali (presenti spesso nello schema)
  area_id?: string | null;
  related_date?: string | null;
  valid_to?: string | null;
  updated_at?: string;
  reason?: string | null;
  cooldown_until?: string | null;
  expires_at?: string | null;
  actions?: Json;
  context?: Json;
  source_refs?: Json;
  last_snapshot_at?: string | null;
};

function clampInt(
  n: unknown,
  min: number,
  max: number,
  fallback: number,
): number {
  const x =
    typeof n === "number" && Number.isFinite(n) ? Math.trunc(n) : fallback;
  return Math.max(min, Math.min(max, x));
}

function safeStr(v: unknown, maxLen: number, fallback = ""): string {
  const s = String(v ?? "").trim();
  if (!s) return fallback;
  return s.length > maxLen ? s.slice(0, maxLen) : s;
}

function normalizeSeverity(sev: unknown): CardSeverity {
  const s = String(sev ?? "").trim().toLowerCase();
  if (s === "critical") return "critical";
  if (s === "warn") return "warn";
  return "info";
}

function normalizeStatus(st: unknown): CardStatus {
  const s = String(st ?? "").trim().toLowerCase();
  if (
    s === "open" ||
    s === "ack" ||
    s === "todo" ||
    s === "pending" ||
    s === "done" ||
    s === "dismissed"
  ) {
    return s;
  }
  return "open";
}

export function defaultPriorityFromSeverity(sev: CardSeverity): number {
  if (sev === "critical") return 90;
  if (sev === "warn") return 65;
  return 40;
}

export function defaultPriorityScore(sev: CardSeverity, priority: number): number {
  const base = sev === "critical" ? 1000 : sev === "warn" ? 700 : 400;
  return base + clampInt(priority, 0, 100, 50);
}

export function buildEvidenceNonEmpty(primary: Json, fallbackSummary?: string): Json {
  if (Array.isArray(primary) && primary.length > 0) return primary;

  return [
    {
      type: "NOTE",
      label: "Dettaglio",
      value: safeStr(fallbackSummary, 200, "Nessun dettaglio disponibile."),
    },
  ];
}

export function buildCtaDefault(input?: Json): Json {
  // Must be object with { type, label }
  const base: JsonObject =
    input && typeof input === "object" && !Array.isArray(input)
      ? (input as JsonObject)
      : {};

  const type = safeStr(base["type"], 40, "OPEN_URL");
  const label = safeStr(base["label"], 80, "Apri");
  const href = safeStr(base["href"], 300, "/admin/cockpit-live?tab=cards");

  return { ...base, type, label, href };
}

// Overload per mantenere DX “pulita”
export function normalizeDirectorCardUpsert(row: DirectorCardUpsertRow): DirectorCardUpsertRow;
export function normalizeDirectorCardUpsert<T extends DirectorCardUpsertLike>(row: T): T;

// Impl generica: ritorna lo stesso tipo T (no cast bugiardi verso tipi esterni)
export function normalizeDirectorCardUpsert<T extends DirectorCardUpsertLike>(row: T): T {
  const severity = normalizeSeverity(row.severity);
  const status = normalizeStatus(row.status);

  const title = safeStr(row.title, 160, "Director Card");
  const summary = safeStr(row.summary, 600, "Nessun dettaglio disponibile.");

  const priority = clampInt(
    row.priority,
    0,
    9999,
    defaultPriorityFromSeverity(severity),
  );

  const priority_score =
    typeof row.priority_score === "number" && Number.isFinite(row.priority_score)
      ? row.priority_score
      : defaultPriorityScore(severity, Math.min(priority, 100));

  const dedup_key = safeStr(row.dedup_key, 220, "");
  if (!dedup_key) throw new Error("DIRECTOR_CARD_MISSING_DEDUP_KEY");

  const fingerprint = safeStr(row.fingerprint ?? "", 220, `fp:${dedup_key}`);

  const evidence_json = buildEvidenceNonEmpty(row.evidence_json, summary);

  const cta_json = buildCtaDefault(row.cta_json);

  // tags: always array
  const tags = Array.isArray(row.tags)
    ? row.tags.filter((t) => !!String(t ?? "").trim())
    : [];
  const tagsSafe = tags.length
    ? tags.map((t) => safeStr(t, 80)).slice(0, 40)
    : ["director"];

  return {
    ...row,
    // string-likes (compat) ma coerenti col set canonico
    status,
    severity,
    title,
    summary,
    priority,
    priority_score,
    dedup_key,
    fingerprint,
    evidence_json,
    cta_json,
    tags: tagsSafe,
  };
}