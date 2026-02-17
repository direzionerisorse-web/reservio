/// <reference lib="deno.ns" />

import { createClient } from "@supabase/supabase-js";

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

type DbRow = Record<string, unknown>;

type CardStatus = "open" | "ack" | "done" | "dismissed";
type CardSeverity = "info" | "warn" | "critical";

type CardUpsert = {
  restaurant_id: string;

  // core workflow
  status: CardStatus;
  severity: CardSeverity;

  // ranking
  priority: number; // your legacy integer
  priority_score: number;

  // classification
  category: string; // e.g. "service_queue" | "late_no_show" | "long_occupancy"
  tags: string[];

  // optional linking
  area_id: string | null;
  related_date: string | null; // YYYY-MM-DD

  // dedup + timing
  dedup_key: string;
  valid_from: string; // timestamptz ISO
  valid_to: string | null;

  // system info
  created_by: string; // e.g. "ops-director-engine"
  created_at?: string; // not necessary but harmless
  updated_at: string;

  // content
  title: string;
  summary: string; // NOT NULL in your schema
  reason: string | null;

  // payload
  evidence_json: Json; // MUST be non-empty array (DB constraint)
  cta_json: Json; // MUST have root type+label (DB constraint)
  payload_json: Json;
  actions: Json;
  context: Json;
  source_refs: Json;

  // optional enterprise columns (present in your schema)
  fingerprint: string | null;
  cooldown_until: string | null;
  expires_at: string | null;
  last_snapshot_at: string | null;
};

type OccupancyRow = {
  id: string;
  table_number: number | null;
  area_id: string | null;
  status: string | null;
  fully_seated: boolean | null;
  fully_seated_at: string | null;
  check_in_time: string | null;
  restaurant_id: string;
};

type ReservationRow = {
  id: string;
  name: string | null;
  pax: number | null;
  time: string | null; // "HH:MM"
  area: string | null;
  table_number: number | null;
  status: string | null;
  check_in_at: string | null;
  check_out_at: string | null;
  created_at: string | null;
  restaurant_id: string;
  date: string;
};

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8" },
  });
}

function getRequiredEnv(name: string): string {
  const v = (Deno.env.get(name) ?? "").trim();
  if (!v) throw new Error(`Missing env ${name}`);
  return v;
}

function asBool(v: string | null, fallback = false) {
  if (v == null) return fallback;
  const s = v.trim().toLowerCase();
  if (["1", "true", "yes", "y", "on"].includes(s)) return true;
  if (["0", "false", "no", "n", "off"].includes(s)) return false;
  return fallback;
}

function safeStr(v: unknown, max = 2800) {
  const s = String(v ?? "").trim();
  if (!s) return "";
  return s.length > max ? s.slice(0, max - 1).trimEnd() + "…" : s;
}

function isoNow() {
  return new Date().toISOString();
}

function nowInTZDateISO(tz: string) {
  // YYYY-MM-DD in tz
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === "year")?.value ?? "1970";
  const m = parts.find((p) => p.type === "month")?.value ?? "01";
  const d = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${y}-${m}-${d}`;
}

function minutesSince(iso: string | null | undefined): number {
  if (!iso) return 0;
  const t = new Date(iso).getTime();
  if (!Number.isFinite(t) || t <= 0) return 0;
  return Math.max(0, Math.round((Date.now() - t) / 60000));
}

/**
 * CTA JSON MUST satisfy constraint:
 * - jsonb_typeof(cta_json) = 'object'
 * - cta_json ? 'type'
 * - cta_json ? 'label'
 */
function buildCta(date: string): Json {
  return {
    type: "link",
    label: "Apri Cockpit Live",
    href: `/admin/cockpit-live?date=${encodeURIComponent(date)}`,
  };
}

function expectedSecretOk(req: Request): boolean {
  const expected = (Deno.env.get("DIRECTOR_NOTIFIER_SECRET") ?? "").trim();
  const got = (req.headers.get("x-director-secret") ?? "").trim();
  return !!expected && !!got && got === expected;
}

function createAdminClient() {
  const url = getRequiredEnv("SUPABASE_URL");
  const key = getRequiredEnv("SUPABASE_SERVICE_ROLE_KEY");
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { "x-client-info": "ops-director-engine" } },
  });
}

function parseHHMM(s: unknown): number | null {
  const m = String(s ?? "")
    .trim()
    .match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return null;
  const hh = Number(m[1]);
  const mm = Number(m[2]);
  if (!Number.isFinite(hh) || !Number.isFinite(mm)) return null;
  if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return null;
  return hh * 60 + mm;
}

function isCancelledStatus(status: unknown) {
  const s = String(status ?? "").toLowerCase();
  return s === "cancelled" || s === "canceled" || s.includes("annull");
}

function nowMinutesInTZ(tz: string) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: tz,
    hour12: false,
    hour: "2-digit",
    minute: "2-digit",
  }).formatToParts(new Date());
  const hh = Number(parts.find((p) => p.type === "hour")?.value ?? "0");
  const mm = Number(parts.find((p) => p.type === "minute")?.value ?? "0");
  return hh * 60 + mm;
}

function clamp(n: number, a: number, b: number) {
  if (!Number.isFinite(n)) return a;
  return Math.max(a, Math.min(b, n));
}

function severityFromMinutes(
  min: number,
  warn: number,
  crit: number,
): CardSeverity {
  if (min >= crit) return "critical";
  if (min >= warn) return "warn";
  return "info";
}

function priorityFromSeverity(sev: CardSeverity, base = 50) {
  if (sev === "critical") return clamp(base + 40, 1, 100);
  if (sev === "warn") return clamp(base + 20, 1, 100);
  return clamp(base, 1, 100);
}

function isValidIso(iso: string | null | undefined) {
  if (!iso) return false;
  const t = new Date(iso).getTime();
  return Number.isFinite(t) && t > 0;
}

function tzPartsFromDate(d: Date, tz: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour12: false,
    hour: "2-digit",
    minute: "2-digit",
  }).formatToParts(d);

  const y = parts.find((p) => p.type === "year")?.value ?? "1970";
  const m = parts.find((p) => p.type === "month")?.value ?? "01";
  const day = parts.find((p) => p.type === "day")?.value ?? "01";
  const hh = parts.find((p) => p.type === "hour")?.value ?? "00";
  const mm = parts.find((p) => p.type === "minute")?.value ?? "00";

  return { y, m, day, hh, mm };
}

function minutesFromHHMM(hh: string, mm: string) {
  const H = Number(hh);
  const M = Number(mm);
  if (!Number.isFinite(H) || !Number.isFinite(M)) return 0;
  return clamp(H, 0, 23) * 60 + clamp(M, 0, 59);
}

/**
 * Convert a "local time in tz" (YYYY-MM-DD + minutes-of-day) into an ISO string (UTC),
 * using a small iterative correction to account for timezone offset / DST.
 *
 * Enterprise-safe: if anything goes weird, returns null (we prefer "no false positives").
 */
function zonedIsoFromDateAndMinutes(
  dateISO: string,
  minutes: number,
  tz: string,
): string | null {
  const m = clamp(Math.round(minutes), 0, 1439);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateISO)) return null;

  // initial guess: treat date as UTC midnight, add minutes
  let guess = new Date(`${dateISO}T00:00:00.000Z`);
  if (!Number.isFinite(guess.getTime())) return null;
  guess = new Date(guess.getTime() + m * 60000);

  // correct guess so that when formatted in tz, it matches desired date+minutes
  for (let i = 0; i < 3; i++) {
    const p = tzPartsFromDate(guess, tz);
    const gotDate = `${p.y}-${p.m}-${p.day}`;
    const gotMin = minutesFromHHMM(p.hh, p.mm);

    // if date drifted, approximate with day-delta in minutes (rare but possible at edges)
    let diff = gotMin - m;

    if (gotDate !== dateISO) {
      diff += gotDate > dateISO ? 1440 : -1440;
    }

    if (Math.abs(diff) <= 0) break;
    guess = new Date(guess.getTime() - diff * 60000);
  }

  const finalParts = tzPartsFromDate(guess, tz);
  const finalDate = `${finalParts.y}-${finalParts.m}-${finalParts.day}`;
  const finalMin = minutesFromHHMM(finalParts.hh, finalParts.mm);

  // strong sanity check
  if (finalDate !== dateISO) return null;
  if (Math.abs(finalMin - m) > 1) return null;

  return guess.toISOString();
}

function pickReservationForTable(
  reservations: ReservationRow[],
  date: string,
  tableNumber: number | null,
) {
  if (tableNumber == null) return null;

  const list = reservations
    .filter((r) => r.date === date)
    .filter((r) => (r.table_number ?? null) === tableNumber)
    .filter((r) => !isCancelledStatus(r.status));

  if (!list.length) return null;

  // Prefer already checked-in reservations, then earliest scheduled time, then created_at.
  const scored = list
    .map((r) => ({
      r,
      checkedIn: !!r.check_in_at,
      tmin: parseHHMM(r.time),
      created: isValidIso(r.created_at)
        ? new Date(r.created_at as string).getTime()
        : Number.POSITIVE_INFINITY,
    }))
    .sort((a, b) => {
      if (a.checkedIn !== b.checkedIn) return a.checkedIn ? -1 : 1;
      const at = a.tmin ?? 99999;
      const bt = b.tmin ?? 99999;
      if (at !== bt) return at - bt;
      return a.created - b.created;
    });

  return scored[0]?.r ?? null;
}

/**
 * Enterprise-safe timestamp selection for a table rule:
 * Order of truth:
 * 1) fully_seated_at (if present/valid)
 * 2) check_in_time (if present/valid)
 * 3) reservation.check_in_at (if table-linked and present/valid)
 * 4) reservation scheduled time (date + HH:MM in tz) (if parseable)
 *
 * Returns null if we can't produce a trustworthy time (avoid false alarms).
 */
function pickBestTableStartIso(args: {
  t: OccupancyRow;
  reservations: ReservationRow[];
  date: string;
  tz: string;
}): { iso: string | null; source: string } {
  const { t, reservations, date, tz } = args;

  if (isValidIso(t.fully_seated_at))
    return { iso: t.fully_seated_at, source: "fully_seated_at" };
  if (isValidIso(t.check_in_time))
    return { iso: t.check_in_time, source: "check_in_time" };

  const rr = pickReservationForTable(reservations, date, t.table_number);
  if (rr) {
    if (isValidIso(rr.check_in_at))
      return { iso: rr.check_in_at, source: "reservation.check_in_at" };

    const tmin = parseHHMM(rr.time);
    if (tmin != null) {
      const iso = zonedIsoFromDateAndMinutes(date, tmin, tz);
      if (iso) return { iso, source: "reservation.scheduled_time" };
    }
  }

  return { iso: null, source: "none" };
}

/**
 * Late/no-show reference time:
 * - use scheduled time in tz, built from date + HH:MM
 */
function scheduledIsoForReservation(
  r: ReservationRow,
  tz: string,
): string | null {
  const tmin = parseHHMM(r.time);
  if (tmin == null) return null;
  return zonedIsoFromDateAndMinutes(r.date, tmin, tz);
}

function ensureNonEmptyObject(
  input: Json,
  fallback: Record<string, Json>,
): Record<string, Json> {
  if (input == null) return { ...fallback };

  if (Array.isArray(input)) {
    // If caller mistakenly passes array where object expected, wrap it.
    return { ...fallback, items: input };
  }

  if (typeof input !== "object") {
    return { ...fallback, value: input };
  }

  const o = input as Record<string, Json>;
  const keys = Object.keys(o);
  if (keys.length > 0) return o;

  return { ...fallback };
}

/**
 * DB constraint requires:
 * jsonb_typeof(evidence_json)='array' AND jsonb_array_length(evidence_json)>0
 */
function ensureEvidenceArrayNonEmpty(
  evidence: Json,
  fallbackItem: Record<string, Json>,
): Json[] {
  // Evidence already array
  if (Array.isArray(evidence)) {
    if (evidence.length > 0) {
      return evidence.map((it) =>
        typeof it === "object" && it !== null && !Array.isArray(it)
          ? it
          : ensureNonEmptyObject(it as Json, {
              ...fallbackItem,
              note: "wrapped_evidence_item",
            }),
      );
    }
    return [
      ensureNonEmptyObject(null, {
        ...fallbackItem,
        note: "auto_evidence_empty_array",
      }),
    ];
  }

  // Object
  if (typeof evidence === "object" && evidence !== null) {
    const obj = ensureNonEmptyObject(evidence, {
      ...fallbackItem,
      note: "auto_evidence_empty_object",
    });
    return [obj];
  }

  // Primitive / null
  const obj = ensureNonEmptyObject(evidence, {
    ...fallbackItem,
    note: "auto_evidence_primitive",
  });
  return [obj];
}

function normalizeStatus(s: unknown) {
  return String(s ?? "")
    .trim()
    .toLowerCase();
}

/**
 * "Occupied-like" heuristic:
 * - If we have a real seating signal, we trust that more than noisy status strings.
 * - Else, use status keywords (exclude available/free/open/idle).
 */
function isOccupiedLike(t: OccupancyRow, startIso: string | null) {
  if (t.fully_seated === true) return true;
  if (isValidIso(t.fully_seated_at)) return true;
  if (isValidIso(t.check_in_time)) return true;
  if (isValidIso(startIso)) return true;

  const s = normalizeStatus(t.status);

  // hard negatives
  if (!s) return false;
  if (
    s.includes("available") ||
    s.includes("free") ||
    s.includes("open") ||
    s.includes("idle")
  )
    return false;

  // positives
  if (
    s.includes("occupied") ||
    s.includes("seated") ||
    s.includes("dining") ||
    s.includes("busy") ||
    s.includes("arrived") ||
    s.includes("check") ||
    s.includes("in_service") ||
    s.includes("service")
  ) {
    return true;
  }

  // unknown -> be conservative (no false positives)
  return false;
}

async function upsertCard(
  admin: ReturnType<typeof createAdminClient>,
  row: CardUpsert,
) {
  // Preserve the FIRST valid_from we ever set for this dedup_key (idempotence w/ stable "first seen").
  try {
    const { data: existing } = await admin
      .from("ops_director_cards")
      .select("valid_from")
      .eq("restaurant_id", row.restaurant_id)
      .eq("dedup_key", row.dedup_key)
      .maybeSingle();

    const exValidFrom =
      existing && typeof (existing as DbRow).valid_from === "string"
        ? String((existing as DbRow).valid_from)
        : null;

    if (exValidFrom && isValidIso(exValidFrom)) {
      row.valid_from = exValidFrom;
    }
  } catch {
    // best-effort
  }

  const { error: upsertErr } = await admin
    .from("ops_director_cards")
    .upsert(row, { onConflict: "restaurant_id,dedup_key" });

  if (upsertErr) throw new Error(upsertErr.message);
}

/**
 * Chiude cards "stale" per una regola e data:
 * - stessa category
 * - stessa related_date
 * - status attivo
 * - dedup_key NON in activeKeys
 *
 * ✅ Enterprise-safe: evita .not('dedup_key','in','(...)') (fragile con PostgREST).
 * Strategia:
 * 1) leggi tutte le card attive per rule+date
 * 2) calcola quali dedup_key non sono in activeKeys
 * 3) chiudi per ID con .in('id', ...)
 */
async function closeStaleForRule(
  admin: ReturnType<typeof createAdminClient>,
  restaurantId: string,
  category: string,
  relatedDate: string,
  activeKeys: string[],
) {
  const now = isoNow();

  if (!activeKeys.length) {
    await admin
      .from("ops_director_cards")
      .update({ status: "done", updated_at: now })
      .eq("restaurant_id", restaurantId)
      .eq("category", category)
      .eq("related_date", relatedDate)
      .in("status", ["open", "ack"]);
    return;
  }

  const { data, error } = await admin
    .from("ops_director_cards")
    .select("id,dedup_key,status")
    .eq("restaurant_id", restaurantId)
    .eq("category", category)
    .eq("related_date", relatedDate)
    .in("status", ["open", "ack"]);

  if (error) {
    // best-effort: se query fallisce, non chiudiamo nulla (meglio non chiudere che chiudere a caso)
    return;
  }

  const activeSet = new Set(activeKeys);
  const toCloseIds: string[] = [];

  for (const r of (data ?? []) as Array<{ id: string; dedup_key: string }>) {
    const k = (r?.dedup_key ?? "").trim();
    if (!k) continue;
    if (!activeSet.has(k)) toCloseIds.push(String(r.id));
  }

  if (!toCloseIds.length) return;

  const chunkSize = 200;
  for (let i = 0; i < toCloseIds.length; i += chunkSize) {
    const chunk = toCloseIds.slice(i, i + chunkSize);
    await admin
      .from("ops_director_cards")
      .update({ status: "done", updated_at: now })
      .in("id", chunk);
  }
}

async function writeEngineState(
  admin: ReturnType<typeof createAdminClient>,
  restaurantId: string,
  patch: Record<string, Json>,
) {
  try {
    const now = isoNow();

    const { data: st } = await admin
      .from("ops_director_state")
      .select("state_json,version")
      .eq("restaurant_id", restaurantId)
      .eq("scope", "global")
      .maybeSingle();

    const prevJson =
      st?.state_json &&
      typeof st.state_json === "object" &&
      !Array.isArray(st.state_json)
        ? (st.state_json as Record<string, Json>)
        : {};

    const prevVer = Number(st?.version ?? 0) || 0;

    const prevEngine =
      prevJson.engine &&
      typeof prevJson.engine === "object" &&
      !Array.isArray(prevJson.engine)
        ? (prevJson.engine as Record<string, Json>)
        : {};

    const next: Record<string, Json> = {
      ...prevJson,
      engine: { ...prevEngine, ...patch },
    };

    await admin.from("ops_director_state").upsert(
      {
        restaurant_id: restaurantId,
        scope: "global",
        version: prevVer > 0 ? prevVer + 1 : 1,
        last_event_at: now,
        state_json: next as unknown as Json,
        updated_at: now,
      },
      { onConflict: "restaurant_id,scope" },
    );
  } catch {
    // best-effort
  }
}

function buildBaseCard(args: {
  restaurantId: string;
  category: string;
  relatedDate: string;
  areaId: string | null;
  dedupKey: string;
  title: string;
  summary: string;
  severity: CardSeverity;
  priorityScore: number;
  nowIso: string;
  evidence: Json;
  payload: Json;
  tz: string;
}) {
  const {
    restaurantId,
    category,
    relatedDate,
    areaId,
    dedupKey,
    title,
    summary,
    severity,
    priorityScore,
    nowIso,
    evidence,
    payload,
    tz,
  } = args;

  const pr = clamp(priorityScore, 1, 100);

  const payloadObj =
    typeof payload === "object" && payload !== null && !Array.isArray(payload)
      ? (payload as Record<string, Json>)
      : ensureNonEmptyObject(payload, {
          scope: "engine",
          date: relatedDate,
          tz,
          category,
        });

  const evidenceArr = ensureEvidenceArrayNonEmpty(evidence, {
    kind: category,
    generated_at: nowIso,
  });

  const row: CardUpsert = {
    restaurant_id: restaurantId,

    status: "open",
    severity,

    priority: pr,
    priority_score: pr,

    category,
    tags: [],

    area_id: areaId,
    related_date: relatedDate,

    dedup_key: dedupKey,
    valid_from: nowIso,
    valid_to: null,

    created_by: "ops-director-engine",
    updated_at: nowIso,

    title: safeStr(title, 160) || "Director Card",
    summary: safeStr(summary, 4000) || "—",
    reason: null,

    evidence_json: evidenceArr as unknown as Json,
    cta_json: buildCta(relatedDate),
    payload_json: payloadObj as unknown as Json,

    actions: [],
    context: { tz, date: relatedDate, category } as unknown as Json,
    source_refs: [],

    fingerprint: null,
    cooldown_until: null,
    expires_at: null,
    last_snapshot_at: nowIso,
  };

  return row;
}

Deno.serve(async (req: Request) => {
  if (!expectedSecretOk(req)) {
    return jsonResponse({ ok: false, error: "unauthorized" }, 401);
  }

  const url = new URL(req.url);
  const restaurantId = (url.searchParams.get("restaurantId") ?? "").trim();
  if (!restaurantId)
    return jsonResponse({ ok: false, error: "Missing restaurantId" }, 400);

  const tz = (url.searchParams.get("tz") ?? "Europe/Rome").trim();
  const date = (url.searchParams.get("date") ?? nowInTZDateISO(tz)).trim();
  const debug = asBool(url.searchParams.get("debug"), false);

  // thresholds
  const longOccMin = Number(url.searchParams.get("longOccMin") ?? "90");
  const lateGraceMin = Number(url.searchParams.get("lateGraceMin") ?? "15");

  const svcWarn = Number(url.searchParams.get("svcWarn") ?? "20");
  const svcCrit = Number(url.searchParams.get("svcCrit") ?? "50");

  const admin = createAdminClient();
  const nowIso = isoNow();

  try {
    const occRes = await admin
      .from("table_occupancy")
      .select(
        "id,table_number,area_id,status,fully_seated,fully_seated_at,check_in_time,restaurant_id",
      )
      .eq("restaurant_id", restaurantId);

    if (occRes.error) throw new Error(occRes.error.message);

    const occ: OccupancyRow[] = (occRes.data ?? []).map((r: DbRow) => ({
      id: String(r.id ?? ""),
      table_number: r.table_number == null ? null : Number(r.table_number),
      area_id: r.area_id == null ? null : String(r.area_id),
      status: r.status == null ? null : String(r.status),
      fully_seated: r.fully_seated == null ? null : Boolean(r.fully_seated),
      fully_seated_at:
        r.fully_seated_at == null ? null : String(r.fully_seated_at),
      check_in_time: r.check_in_time == null ? null : String(r.check_in_time),
      restaurant_id: String(r.restaurant_id ?? ""),
    }));

    const resRes = await admin
      .from("reservations")
      .select(
        "id,name,pax,time,area,table_number,status,check_in_at,check_out_at,created_at,restaurant_id,date",
      )
      .eq("restaurant_id", restaurantId)
      .eq("date", date);

    if (resRes.error) throw new Error(resRes.error.message);

    const reservations: ReservationRow[] = (resRes.data ?? []).map(
      (r: DbRow) => ({
        id: String(r.id ?? ""),
        name: r.name == null ? null : String(r.name),
        pax: r.pax == null ? null : Number(r.pax),
        time: r.time == null ? null : String(r.time),
        area: r.area == null ? null : String(r.area),
        table_number: r.table_number == null ? null : Number(r.table_number),
        status: r.status == null ? null : String(r.status),
        check_in_at: r.check_in_at == null ? null : String(r.check_in_at),
        check_out_at: r.check_out_at == null ? null : String(r.check_out_at),
        created_at: r.created_at == null ? null : String(r.created_at),
        restaurant_id: String(r.restaurant_id ?? restaurantId),
        date: String(r.date ?? date),
      }),
    );

    // ======================================================
    // RULE A: SERVICE QUEUE
    // ======================================================
    const svcCategory = "service_queue";

    const serviceQueue = occ
      .filter((t) => !!t.fully_seated)
      .map((t) => {
        const start = pickBestTableStartIso({ t, reservations, date, tz });
        return {
          table_id: t.id,
          table_number: t.table_number,
          area_id: t.area_id,
          start_iso: start.iso,
          start_source: start.source,
          minutes: minutesSince(start.iso),
        };
      })
      .filter((x) => !!x.start_iso && x.minutes > 0)
      .sort((a, b) => (b.minutes ?? 0) - (a.minutes ?? 0));

    const svcActive = serviceQueue.filter((x) => x.minutes >= svcWarn);
    const svcKeysActive: string[] = [];
    const svcTableIdsActive = new Set<string>();

    for (const t of svcActive) {
      const dedupKey = `svcq:${date}:${t.table_id}`;
      svcKeysActive.push(dedupKey);
      svcTableIdsActive.add(t.table_id);

      const sev = severityFromMinutes(t.minutes, svcWarn, svcCrit);
      const pr = priorityFromSeverity(sev, 58);

      const summary =
        `Tavolo ${t.table_number ?? "?"} in attesa portate da ${t.minutes} min.\n` +
        `Soglie: warn ${svcWarn} min, critical ${svcCrit} min.\n` +
        `Start: ${t.start_source}.`;

      const evidence: Json = {
        kind: "service_queue",
        table_id: t.table_id,
        table_number: t.table_number,
        minutes: t.minutes,
        start_iso: t.start_iso,
        start_source: t.start_source,
        thresholds: { warn: svcWarn, critical: svcCrit },
      };

      const payload: Json = {
        scope: "table",
        table_id: t.table_id,
        table_number: t.table_number,
        date,
        tz,
      };

      const row = buildBaseCard({
        restaurantId,
        category: svcCategory,
        relatedDate: date,
        areaId: t.area_id ?? null,
        dedupKey,
        title:
          sev === "critical"
            ? "Service Queue critica"
            : "Service Queue: attenzione",
        summary,
        severity: sev,
        priorityScore: pr,
        nowIso,
        evidence,
        payload,
        tz,
      });

      await upsertCard(admin, row);
    }

    await closeStaleForRule(
      admin,
      restaurantId,
      svcCategory,
      date,
      svcKeysActive,
    );

    // ======================================================
    // RULE B: LATE / NO-SHOW
    // ======================================================
    const lateCategory = "late_no_show";
    const nowMin = nowMinutesInTZ(tz);

    const late = reservations
      .filter((r) => !isCancelledStatus(r.status))
      .filter((r) => !r.check_in_at)
      .map((r) => {
        const schedIso = scheduledIsoForReservation(r, tz);
        const lateBy = minutesSince(schedIso);
        const tmin = parseHHMM(r.time);
        const approxLateByMin = tmin == null ? null : nowMin - tmin;
        return {
          id: r.id,
          name: r.name ?? "",
          pax: Number(r.pax ?? 0) || 0,
          time: r.time ?? "",
          area: r.area ?? "",
          table_number: r.table_number,
          sched_iso: schedIso,
          lateByMin: schedIso ? lateBy : null,
          approxLateByMin,
        };
      })
      .filter((x) => x.lateByMin != null && (x.lateByMin ?? 0) >= lateGraceMin)
      .sort((a, b) => (b.lateByMin ?? 0) - (a.lateByMin ?? 0));

    const lateKeysActive: string[] = [];

    for (const r of late) {
      const dedupKey = `late:${date}:${r.id}`;
      lateKeysActive.push(dedupKey);

      const lateMin = Number(r.lateByMin ?? 0) || 0;
      const sev: CardSeverity =
        lateMin >= lateGraceMin + 25
          ? "critical"
          : lateMin >= lateGraceMin + 10
            ? "warn"
            : "info";
      const pr = priorityFromSeverity(sev, 52);

      const summary =
        `${r.time} ${r.name} (${r.pax}) è in ritardo di +${lateMin} min.\n` +
        `Grace: ${lateGraceMin} min.`;

      const evidence: Json = {
        kind: "late_no_show",
        reservation_id: r.id,
        name: r.name,
        pax: r.pax,
        time: r.time,
        scheduled_iso: r.sched_iso,
        late_by_min: lateMin,
        grace_min: lateGraceMin,
        now_min: nowMin,
        area: r.area,
        table_number: r.table_number,
      };

      const payload: Json = {
        scope: "reservation",
        reservation_id: r.id,
        date,
        tz,
      };

      const row = buildBaseCard({
        restaurantId,
        category: lateCategory,
        relatedDate: date,
        areaId: null,
        dedupKey,
        title: sev === "critical" ? "No-show probabile" : "Ritardo da gestire",
        summary,
        severity: sev,
        priorityScore: pr,
        nowIso,
        evidence,
        payload,
        tz,
      });

      await upsertCard(admin, row);
    }

    await closeStaleForRule(
      admin,
      restaurantId,
      lateCategory,
      date,
      lateKeysActive,
    );

    // ======================================================
    // RULE C: LONG OCCUPANCY (NO DOPPIA SE SERVICE QUEUE)
    // ======================================================
    const longCategory = "long_occupancy";

    const longOcc = occ
      .map((t) => {
        const start = pickBestTableStartIso({ t, reservations, date, tz });
        const mins = minutesSince(start.iso);
        return {
          t,
          table_id: t.id,
          table_number: t.table_number,
          area_id: t.area_id,
          status: t.status ?? "",
          start_iso: start.iso,
          start_source: start.source,
          minutes: mins,
          occupied_like: isOccupiedLike(t, start.iso),
        };
      })
      // must be occupied-like (avoid "available" ghosts unless real signals exist)
      .filter((x) => x.occupied_like)
      // long threshold
      .filter((x) => x.minutes >= longOccMin)
      // cross-dedup: if service_queue active on this table, skip long_occupancy
      .filter((x) => !svcTableIdsActive.has(x.table_id))
      .sort((a, b) => (b.minutes ?? 0) - (a.minutes ?? 0));

    const longKeysActive: string[] = [];

    for (const x of longOcc) {
      const dedupKey = `long:${date}:${x.table_id}`;
      longKeysActive.push(dedupKey);

      const sev: CardSeverity =
        x.minutes >= longOccMin + 45
          ? "critical"
          : x.minutes >= longOccMin + 20
            ? "warn"
            : "info";
      const pr = priorityFromSeverity(sev, 56);

      const summary =
        `Tavolo ${x.table_number ?? "?"} occupato da ${x.minutes} min.\n` +
        `Soglia: ${longOccMin} min.\n` +
        `Start: ${x.start_source}.`;

      const evidence: Json = {
        kind: "long_occupancy",
        table_id: x.table_id,
        table_number: x.table_number,
        minutes: x.minutes,
        start_iso: x.start_iso,
        start_source: x.start_source,
        threshold_min: longOccMin,
        status: x.status,
      };

      const payload: Json = {
        scope: "table",
        table_id: x.table_id,
        table_number: x.table_number,
        date,
        tz,
      };

      const row = buildBaseCard({
        restaurantId,
        category: longCategory,
        relatedDate: date,
        areaId: x.area_id ?? null,
        dedupKey,
        title:
          sev === "critical" ? "Permanenza lunga critica" : "Permanenza lunga",
        summary,
        severity: sev,
        priorityScore: pr,
        nowIso,
        evidence,
        payload,
        tz,
      });

      // PULITA: lo stato "in lavorazione" è ack (DB-allowed).
      row.status = sev === "critical" ? "open" : "ack";
      await upsertCard(admin, row);
    }

    await closeStaleForRule(
      admin,
      restaurantId,
      longCategory,
      date,
      longKeysActive,
    );

    await writeEngineState(admin, restaurantId, {
      last_run_at: nowIso,
      date,
      tz,
      counts: {
        service_queue_count: svcKeysActive.length,
        late_count: lateKeysActive.length,
        long_occ_count: longKeysActive.length,
      },
      thresholds: {
        svcWarn,
        svcCrit,
        lateGraceMin,
        longOccMin,
      },
    });

    return jsonResponse(
      {
        ok: true,
        restaurantId,
        date,
        tz,
        generatedAt: nowIso,
        rules: {
          service_queue: {
            active: svcKeysActive.length > 0,
            count: svcKeysActive.length,
          },
          late_no_show: {
            active: lateKeysActive.length > 0,
            count: lateKeysActive.length,
          },
          long_occupancy: {
            active: longKeysActive.length > 0,
            count: longKeysActive.length,
          },
        },
        debug: debug
          ? {
              nowMin,
              svcTableIdsActive: Array.from(svcTableIdsActive),
              serviceQueueTop: serviceQueue.slice(0, 5),
              lateTop: late.slice(0, 5),
              longTop: longOcc.slice(0, 5).map((x) => ({
                table_id: x.table_id,
                table_number: x.table_number,
                area_id: x.area_id,
                status: x.status,
                start_iso: x.start_iso,
                start_source: x.start_source,
                minutes: x.minutes,
                occupied_like: x.occupied_like,
              })),
            }
          : null,
      },
      200,
    );
  } catch (e) {
    const msg = e instanceof Error ? e.message : "unknown error";
    return jsonResponse({ ok: false, error: msg, restaurantId }, 500);
  }
});
