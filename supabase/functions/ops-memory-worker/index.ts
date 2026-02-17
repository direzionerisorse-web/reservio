/// <reference lib="deno.ns" />

import "@supabase/edge-runtime";

import { createClient } from "@supabase/supabase-js";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * ops-memory-worker (Edge Function)
 * Flow:
 * 1) claim queued job (rpc ops_claim_memory_job)
 * 2) (A) collect KPI from reservations_effective -> insert ops_memory_items (category='kpi')
 * 3) (B) collect POS snapshot -> insert ops_memory_items (category='kpi')
 * 4) (B2) Director 2030 tick (service_shifts): create memory item +
 *        director_state + director_card (idempotent)
 * 5) load recent ops_memory_items
 * 6) build DAILY + WEEKLY rollups (deterministic, with optional Groq summary)
 * 7) upsert into ops_memory_rollups (unique on restaurant_id+period+period_start)
 * 8) update ops_memory_jobs row status done/error
 */

type Status = "queued" | "processing" | "done" | "error";
type Period = "daily" | "weekly";

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

type MemoryJob = {
  id: string;
  restaurant_id: string;
  source_type: string;
  source_ref: string | null;
  status: Status;
};

type WorkerResult =
  | { ok: true; message: "no queued jobs" }
  | {
      ok: true;
      message: "processed";
      jobId: string;
      jobStatus: "done" | "error";
      rollupsUpserted?: number;
      error?: string | null;
    };

type MemoryItem = {
  id?: string;
  restaurant_id?: string;

  scope?: unknown;
  kind?: unknown;
  category?: unknown;

  summary?: unknown;
  title?: unknown;
  details?: unknown;

  service_date?: unknown;
  time_start?: unknown;
  time_end?: unknown;
  created_at?: unknown;

  importance?: unknown;
  confidence?: unknown;

  entity_label?: unknown;
  entity_type?: unknown;
  evidence?: unknown;
};

type Stats = {
  total: number;
  by_scope: Record<string, number>;
  by_kind: Record<string, number>;
  top_kinds: Array<{ key: string; n: number }>;
};

type ReservationsEffectiveRow = {
  id: string;
  restaurant_id: string | null;
  status: string | null;
  pax: number | null;
  area: string | null;
  date_d: string | null; // date
};

type PosTableStateRow = {
  table_id?: string | null;
  has_order?: boolean | null;
  last_order_at?: string | null;
  amount?: number | null;
  paid?: boolean | null;
  paid_at?: string | null;
  updated_at?: string | null;
  // opzionale: alcune installazioni potrebbero averlo
  restaurant_id?: string | null;
};

type ServiceShiftRow = {
  id: string;
  restaurant_id: string;
  service_date: string | null; // date
  label: string | null;
  created_at: string | null;
  updated_at: string | null;
};

type DirectorStateRow = {
  state_json: Json | null;
  version: number | null;
};

type GroqChatCompletion = {
  choices?: Array<{
    message?: {
      content?: string;
    };
  }>;
};

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8" },
  });
}

function mustEnv(name: string): string {
  const v = Deno.env.get(name);
  if (!v) throw new Error(`Missing env: ${name}`);
  return v;
}

function safeStr(v: unknown, maxLen = 800): string {
  const s = String(v ?? "")
    .trim()
    .replace(/\s+/g, " ");
  if (!s) return "";
  return s.length > maxLen ? s.slice(0, maxLen - 1).trimEnd() + "…" : s;
}

function safeNum(v: unknown, fallback = 0): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function dateOnlyISO(d: Date): string {
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${dd}`;
}

function startOfUTCWeekMonday(dateISO: string): string {
  const d = new Date(`${dateISO}T00:00:00.000Z`);
  const day = d.getUTCDay(); // 0=Sun..6=Sat
  const deltaToMon = (day + 6) % 7; // Mon => 0 ... Sun => 6
  d.setUTCDate(d.getUTCDate() - deltaToMon);
  return dateOnlyISO(d);
}

function normalizeScope(v: unknown): string {
  const s = safeStr(v, 64).toLowerCase();
  return s || "restaurant";
}

function normalizeKind(v: unknown): string {
  const s = safeStr(v, 64).toLowerCase();
  return s || "unknown";
}

function normalizeCategory(v: unknown): string {
  const s = safeStr(v, 64).toLowerCase();
  return s || "note";
}

function normalizeTitle(item: MemoryItem): string {
  const t = safeStr(item.title, 140);
  if (t) return t;
  const s = safeStr(item.summary, 140);
  if (s) return s;
  const et = safeStr(item.entity_type, 80);
  if (et) return et;
  return "Untitled";
}

function normalizeServiceDate(item: MemoryItem): string | null {
  const d = safeStr(item.service_date, 32);
  if (d && /^\d{4}-\d{2}-\d{2}$/.test(d)) return d;
  const c = safeStr(item.created_at, 64);
  if (c) {
    const dt = new Date(c);
    if (!Number.isNaN(dt.getTime())) return dateOnlyISO(dt);
  }
  return null;
}

function isDuplicateShiftConstraint(msg: string): boolean {
  const s = msg.toLowerCase();
  return (
    s.includes("duplicate key value violates unique constraint") &&
    (s.includes("service_shifts_restaurant_id_service_date_key") ||
      s.includes("service_shifts") ||
      s.includes("service_date"))
  );
}

/* ============================================================
   DB helpers
   ============================================================ */

async function claimOneMemoryJob(
  supabase: SupabaseClient,
  restaurantId: string | null,
): Promise<MemoryJob | null> {
  const { data, error } = await supabase.rpc("ops_claim_memory_job", {
    p_restaurant_id: restaurantId,
  });

  if (error) {
    console.log("ops_claim_memory_job error:", error.message);
    throw error;
  }

  const row = Array.isArray(data) ? data[0] : null;
  if (!row?.id) return null;

  return {
    id: row.id,
    restaurant_id: row.restaurant_id,
    source_type: row.source_type ?? "manual",
    source_ref: row.source_ref ?? null,
    status: (row.status ?? "processing") as Status,
  };
}

async function safeUpdateMemoryJob(
  supabase: SupabaseClient,
  jobId: string,
  patch: Record<string, Json>,
): Promise<void> {
  const { error } = await supabase
    .from("ops_memory_jobs")
    .update(patch)
    .eq("id", jobId);

  if (error) {
    console.log("update job failed:", { jobId, error: error.message });
  }
}

async function loadItemsForWindow(
  supabase: SupabaseClient,
  restaurantId: string,
  startISO: string,
  endISO: string,
): Promise<MemoryItem[]> {
  const startTs = `${startISO}T00:00:00.000Z`;
  const endTs = `${endISO}T23:59:59.999Z`;

  const { data, error } = await supabase
    .from("ops_memory_items")
    .select(
      "id,restaurant_id,scope,kind,category,title,summary,details,service_date,time_start,time_end,created_at,importance,confidence,entity_type,entity_label,evidence,source_job_id",
    )
    .eq("restaurant_id", restaurantId)
    .gte("created_at", startTs)
    .lte("created_at", endTs)
    .order("created_at", { ascending: true });

  if (error) {
    console.log("loadItemsForWindow error:", error.message);
    return [];
  }

  return (data ?? []) as MemoryItem[];
}

async function upsertRollup(
  supabase: SupabaseClient,
  payload: Record<string, Json>,
): Promise<void> {
  const { error } = await supabase.from("ops_memory_rollups").upsert(payload, {
    onConflict: "restaurant_id,period,period_start",
    ignoreDuplicates: false,
  });

  if (error) {
    console.log("upsert rollup error:", error.message);
    throw error;
  }
}

async function insertMemoryItemSafe(
  supabase: SupabaseClient,
  payload: Record<string, Json>,
): Promise<void> {
  const { error } = await supabase.from("ops_memory_items").insert(payload);
  if (error) console.log("insert ops_memory_items failed:", error.message);
}

/* ============================================================
   Director 2030 (minimal tick from service_shifts)
   - idempotent: checks ops_memory_items by (kind + entity_label) before insert
   - cards/state/watermarks are upserted via their unique constraints
   ============================================================ */

async function getOrCreateShiftTodaySafe(params: {
  supabase: SupabaseClient;
  restaurantId: string;
  todayISO: string;
  label: string;
}): Promise<string | null> {
  const { supabase, restaurantId, todayISO, label } = params;

  // 0) Try RPC first (if present). If it fails due duplicate key, fallback.
  try {
    const { data: shiftIdData, error: rpcErr } = await supabase.rpc(
      "ops_get_or_create_shift_today",
      { p_restaurant_id: restaurantId, p_shift_name: label },
    );

    if (!rpcErr) {
      const shiftId = safeStr(shiftIdData, 80);
      if (shiftId) return shiftId;
    } else {
      const msg = safeStr(rpcErr.message, 500);
      // If duplicate key or any failure, we will fallback below.
      if (!isDuplicateShiftConstraint(msg)) {
        console.log("getOrCreateShiftTodaySafe: rpc failed:", msg);
      } else {
        console.log(
          "getOrCreateShiftTodaySafe: rpc duplicate key, fallback select/upsert",
        );
      }
    }
  } catch (e) {
    const msg = e instanceof Error ? e.message : "unknown";
    console.log("getOrCreateShiftTodaySafe: rpc exception, fallback:", msg);
  }

  // 1) Select existing shift by unique key (restaurant_id + service_date)
  {
    const { data: existing, error: selErr } = await supabase
      .from("service_shifts")
      .select("id")
      .eq("restaurant_id", restaurantId)
      .eq("service_date", todayISO)
      .limit(1);

    if (!selErr && Array.isArray(existing) && existing.length > 0) {
      const id = safeStr(existing[0]?.id, 80);
      if (id) return id;
    }
  }

  // 2) Upsert (idempotent) - handles race conditions
  // We keep payload minimal: restaurant_id, service_date, label (if column exists).
  // If label column doesn't exist in some schema, PostgREST will error.
  // In that case, retry with only restaurant_id + service_date.
  const now = new Date().toISOString();

  // 2a) attempt with label
  {
    const { data: upData, error: upErr } = await supabase
      .from("service_shifts")
      .upsert(
        {
          restaurant_id: restaurantId,
          service_date: todayISO,
          label,
          updated_at: now,
        },
        { onConflict: "restaurant_id,service_date" },
      )
      .select("id")
      .limit(1);

    if (!upErr) {
      const row = Array.isArray(upData) ? upData[0] : null;
      const id = safeStr(row?.id, 80);
      if (id) return id;
    } else {
      const msg = safeStr(upErr.message, 400);
      console.log("getOrCreateShiftTodaySafe: upsert(with label) failed:", msg);
    }
  }

  // 2b) retry without label
  {
    const { data: upData, error: upErr } = await supabase
      .from("service_shifts")
      .upsert(
        {
          restaurant_id: restaurantId,
          service_date: todayISO,
          updated_at: now,
        },
        { onConflict: "restaurant_id,service_date" },
      )
      .select("id")
      .limit(1);

    if (!upErr) {
      const row = Array.isArray(upData) ? upData[0] : null;
      const id = safeStr(row?.id, 80);
      if (id) return id;
    } else {
      const msg = safeStr(upErr.message, 400);
      console.log("getOrCreateShiftTodaySafe: upsert(minimal) failed:", msg);
    }
  }

  // 3) Final fallback select
  {
    const { data: existing, error: selErr } = await supabase
      .from("service_shifts")
      .select("id")
      .eq("restaurant_id", restaurantId)
      .eq("service_date", todayISO)
      .limit(1);

    if (!selErr && Array.isArray(existing) && existing.length > 0) {
      const id = safeStr(existing[0]?.id, 80);
      if (id) return id;
    }
  }

  return null;
}

async function directorTickFromServiceShifts(params: {
  supabase: SupabaseClient;
  restaurantId: string;
  jobId: string;
  todayISO: string;
}): Promise<{ shiftId: string; serviceDate: string | null } | null> {
  const { supabase, restaurantId, jobId, todayISO } = params;

  // 1) get/create shift today (robust & idempotent)
  const shiftId = await getOrCreateShiftTodaySafe({
    supabase,
    restaurantId,
    todayISO,
    label: "Shift di oggi",
  });

  if (!shiftId) {
    console.log(
      "directorTick: shiftId missing (after rpc/select/upsert fallback)",
    );
    return null;
  }

  // 2) Load shift row (safe fields only)
  const { data: shiftRow, error: shiftErr } = await supabase
    .from("service_shifts")
    .select("id,restaurant_id,service_date,label,created_at,updated_at")
    .eq("id", shiftId)
    .single();

  if (shiftErr) {
    console.log("directorTick: load service_shifts failed:", shiftErr.message);
    return null;
  }

  const shift = (shiftRow ?? null) as ServiceShiftRow | null;
  const serviceDate = safeStr(shift?.service_date, 32) || null;
  const serviceDateOrToday = serviceDate || todayISO;

  // 3) ops_memory_item: shift.opened (idempotent without relying on DB unique)
  const entityLabel = `shift:${shiftId}`;
  {
    const { data: existing, error: existErr } = await supabase
      .from("ops_memory_items")
      .select("id")
      .eq("restaurant_id", restaurantId)
      .eq("kind", "shift_opened")
      .eq("entity_label", entityLabel)
      .limit(1);

    if (!existErr && Array.isArray(existing) && existing.length > 0) {
      // already exists
    } else {
      const now = new Date().toISOString();
      await insertMemoryItemSafe(supabase, {
        restaurant_id: restaurantId,
        source_job_id: jobId,
        created_at: now,
        updated_at: now,

        kind: "shift_opened",
        category: "ops",
        scope: "service",
        service_date: serviceDateOrToday,

        title: `Shift di oggi: pronto (${serviceDateOrToday})`,
        summary:
          `Shift operativo disponibile. ` +
          `Se non esiste briefing, registra un breve audio per allineare la squadra.`,

        details: null,
        entity_type: "service_shift",
        entity_label: entityLabel,
        evidence: {
          shift_id: shiftId,
          service_date: serviceDateOrToday,
          label: safeStr(shift?.label, 120) || null,
        } as unknown as Json,

        source: "ops-memory-worker",
      });
    }
  }

  // 4) ops_director_state incremental upsert (merge state_json if exists)
  {
    const now = new Date().toISOString();

    let prevState: Record<string, Json> = {};
    let prevVersion = 0;

    const { data: stRowRaw, error: stErr } = await supabase
      .from("ops_director_state")
      .select("state_json,version")
      .eq("restaurant_id", restaurantId)
      .eq("scope", "global")
      .maybeSingle();

    if (!stErr && stRowRaw) {
      const stRow = stRowRaw as DirectorStateRow;
      const sj = stRow.state_json;

      if (sj && typeof sj === "object" && !Array.isArray(sj)) {
        prevState = sj as Record<string, Json>;
      }
      prevVersion = safeNum(stRow.version, 0);
    }

    const nextState: Record<string, Json> = {
      ...prevState,
      last_shift_id: shiftId,
      last_shift_date: serviceDateOrToday,
      last_shift_label: safeStr(shift?.label, 140) || null,
      updated_by: "directorTickFromServiceShifts",
      updated_at: now,
    };

    await supabase.from("ops_director_state").upsert(
      {
        restaurant_id: restaurantId,
        scope: "global",
        version: prevVersion > 0 ? prevVersion + 1 : 1,
        last_event_at: now,
        last_job_id: jobId,
        state_json: nextState as unknown as Json,
        updated_at: now,
      },
      { onConflict: "restaurant_id,scope" },
    );
  }

  // 5) watermark (incremental)
  {
    const now = new Date().toISOString();
    await supabase.from("ops_director_source_watermarks").upsert(
      {
        restaurant_id: restaurantId,
        source: "service_shifts",
        watermark_json: {
          last_shift_id: shiftId,
          last_service_date: serviceDateOrToday,
          at: now,
        } as unknown as Json,
        updated_at: now,
      },
      { onConflict: "restaurant_id,source" },
    );
  }

  // 6) decision card "Apri briefing" (valid: evidence + CTA, dedup)
  {
    const dedupKey = `card:shift:open-briefing:${shiftId}`;
    const relatedDate = serviceDateOrToday;

    await supabase.from("ops_director_cards").upsert(
      {
        restaurant_id: restaurantId,
        dedup_key: dedupKey,

        status: "open",
        priority: 55,
        category: "ops",
        related_date: relatedDate,

        title: "Briefing turno: apri e registra",
        summary:
          "Per il turno di oggi, registra un briefing rapido (audio o testo) per allineare la squadra.",
        reason: "Allineamento operativo di inizio turno.",

        evidence_json: [
          {
            kind: "entity",
            source: "service_shifts",
            query_ref: "shift_today",
            window: { date: relatedDate },
            value: {
              shift_id: shiftId,
              service_date: relatedDate,
              label: safeStr(shift?.label, 120) || null,
            },
          },
        ] as unknown as Json,

        cta_json: {
          type: "open_view",
          label: "Apri OPS Audio (Shift di oggi)",
          href: `/admin/cockpit-live?panel=ops-audio&shiftId=${shiftId}`,
        } as unknown as Json,

        tags: ["shift", "ops-audio", "director2030"],
        payload_json: {
          shift_id: shiftId,
          service_date: relatedDate,
        } as unknown as Json,
      },
      { onConflict: "restaurant_id,dedup_key" },
    );
  }

  return { shiftId, serviceDate };
}

/* ============================================================
   A) Reservations KPI collector
   ============================================================ */

function buildReservationsKpiText(args: {
  dayISO: string;
  total: number;
  pax: number;
  byStatus: Record<string, number>;
  byArea: Record<string, number>;
}): { title: string; summary: string } {
  const { dayISO, total, pax, byStatus, byArea } = args;

  const statusParts = Object.entries(byStatus)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([k, n]) => `${k}:${n}`);

  const areaParts = Object.entries(byArea)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([k, n]) => `${k}:${n}`);

  const title = `Prenotazioni ${dayISO}: ${total} (${pax} pax)`;

  const summary =
    `KPI prenotazioni (oggi)\n` +
    `• Totale prenotazioni: ${total}\n` +
    `• Totale pax: ${pax}\n` +
    `• Status: ${statusParts.length ? statusParts.join(" · ") : "n/d"}\n` +
    `• Aree: ${areaParts.length ? areaParts.join(" · ") : "n/d"}`;

  return { title, summary };
}

async function collectReservationsKpiA(params: {
  supabase: SupabaseClient;
  restaurantId: string;
  jobId: string;
  todayISO: string;
}): Promise<void> {
  const { supabase, restaurantId, jobId, todayISO } = params;

  const { data, error } = await supabase
    .from("reservations_effective")
    .select("id,restaurant_id,status,pax,area,date_d")
    .eq("restaurant_id", restaurantId)
    .eq("date_d", todayISO);

  if (error) {
    console.log("A) reservations_effective query failed:", error.message);
    return;
  }

  const rows = (data ?? []) as ReservationsEffectiveRow[];
  const total = rows.length;
  const pax = rows.reduce((acc, r) => acc + safeNum(r.pax, 0), 0);

  const byStatus: Record<string, number> = {};
  const byArea: Record<string, number> = {};

  for (const r of rows) {
    const st = safeStr(r.status, 32).toLowerCase() || "unknown";
    byStatus[st] = (byStatus[st] ?? 0) + 1;

    const a = safeStr(r.area, 64).toLowerCase() || "unknown";
    byArea[a] = (byArea[a] ?? 0) + 1;
  }

  const { title, summary } = buildReservationsKpiText({
    dayISO: todayISO,
    total,
    pax,
    byStatus,
    byArea,
  });

  const now = new Date().toISOString();

  await insertMemoryItemSafe(supabase, {
    restaurant_id: restaurantId,
    source_job_id: jobId,
    created_at: now,
    updated_at: now,

    kind: "kpi_reservations",
    category: "kpi",
    scope: "service",
    service_date: todayISO,

    title,
    summary,

    details: null,
    entity_type: "kpi_reservations",
    entity_label: `reservations:${todayISO}`,
    evidence: {
      day: todayISO,
      total,
      pax,
      by_status: byStatus,
      by_area: byArea,
    } as unknown as Json,

    source: "ops-memory-worker",
  });
}

/* ============================================================
   B) POS Snapshot collector (safe)
   ============================================================ */

function buildPosSnapshotText(args: {
  dayISO: string;
  totalRows: number;
  tablesWithOrder: number;
  unpaidCount: number;
  unpaidAmount: number;
  lastUpdateISO: string | null;
}): { title: string; summary: string } {
  const {
    dayISO,
    totalRows,
    tablesWithOrder,
    unpaidCount,
    unpaidAmount,
    lastUpdateISO,
  } = args;

  const title = `POS ${dayISO}: ordini=${tablesWithOrder}, insoluti=${unpaidCount} (${Math.round(unpaidAmount * 100) / 100}€)`;

  const summary =
    `KPI POS (snapshot)\n` +
    `• Righe lette: ${totalRows}\n` +
    `• Tavoli con ordine: ${tablesWithOrder}\n` +
    `• Tavoli non pagati: ${unpaidCount}\n` +
    `• Totale non pagato: ${Math.round(unpaidAmount * 100) / 100}€\n` +
    `• Ultimo update: ${lastUpdateISO ?? "n/d"}`;

  return { title, summary };
}

async function collectPosSnapshotB(params: {
  supabase: SupabaseClient;
  restaurantId: string;
  jobId: string;
  todayISO: string;
}): Promise<void> {
  const { supabase, restaurantId, jobId, todayISO } = params;

  // Strategy:
  // - prova query con restaurant_id (se la colonna esiste)
  // - se fallisce, fallback senza filtro (e limite basso)
  const selectBase =
    "table_id,has_order,last_order_at,amount,paid,paid_at,updated_at,restaurant_id";

  let rows: PosTableStateRow[] = [];

  // 1) try with restaurant_id filter
  {
    const { data, error } = await supabase
      .from("pos_table_state")
      .select(selectBase)
      // se la colonna non esiste, PostgREST ritorna errore e andiamo in fallback
      .eq("restaurant_id", restaurantId)
      .limit(250);

    if (!error) rows = (data ?? []) as PosTableStateRow[];
  }

  // 2) fallback without restaurant filter
  if (!rows.length) {
    const { data, error } = await supabase
      .from("pos_table_state")
      .select("table_id,has_order,last_order_at,amount,paid,paid_at,updated_at")
      .limit(250);

    if (error) {
      console.log("B) pos_table_state query failed:", error.message);
      return;
    }

    rows = (data ?? []) as PosTableStateRow[];
  }

  const totalRows = rows.length;
  if (!totalRows) return;

  let tablesWithOrder = 0;
  let unpaidCount = 0;
  let unpaidAmount = 0;
  let lastUpdateISO: string | null = null;

  for (const r of rows) {
    if (r.has_order) tablesWithOrder++;

    const amt = safeNum(r.amount, 0);
    const paid = Boolean(r.paid);
    if (!paid && amt > 0) {
      unpaidCount++;
      unpaidAmount += amt;
    }

    const u = safeStr(r.updated_at, 64);
    if (u) {
      if (!lastUpdateISO) lastUpdateISO = u;
      else if (u > lastUpdateISO) lastUpdateISO = u;
    }
  }

  const { title, summary } = buildPosSnapshotText({
    dayISO: todayISO,
    totalRows,
    tablesWithOrder,
    unpaidCount,
    unpaidAmount,
    lastUpdateISO,
  });

  const now = new Date().toISOString();

  await insertMemoryItemSafe(supabase, {
    restaurant_id: restaurantId,
    source_job_id: jobId,
    created_at: now,
    updated_at: now,

    kind: "kpi_pos_snapshot",
    category: "kpi",
    scope: "service",
    service_date: todayISO,

    title,
    summary,

    details: null,
    entity_type: "kpi_pos_snapshot",
    entity_label: `pos_snapshot:${todayISO}`,
    evidence: {
      day: todayISO,
      total_rows: totalRows,
      tables_with_order: tablesWithOrder,
      unpaid_count: unpaidCount,
      unpaid_amount: Math.round(unpaidAmount * 100) / 100,
      last_update_at: lastUpdateISO,
    } as unknown as Json,

    source: "ops-memory-worker",
  });
}

/* ============================================================
   Rollup builder
   ============================================================ */

function buildStats(items: MemoryItem[]): Stats {
  const by_scope: Record<string, number> = {};
  const by_kind: Record<string, number> = {};

  for (const it of items) {
    const sc = normalizeScope(it.scope);
    const kd = normalizeKind(it.kind ?? it.category); // prefer kind
    by_scope[sc] = (by_scope[sc] ?? 0) + 1;
    by_kind[kd] = (by_kind[kd] ?? 0) + 1;
  }

  const top_kinds = Object.entries(by_kind)
    .map(([key, n]) => ({ key, n }))
    .sort((a, b) => b.n - a.n)
    .slice(0, 8);

  return { total: items.length, by_scope, by_kind, top_kinds };
}

function splitIntoPeriods(items: MemoryItem[]): {
  dailyMap: Record<string, MemoryItem[]>;
  weeklyMap: Record<string, MemoryItem[]>;
} {
  const dailyMap: Record<string, MemoryItem[]> = {};
  const weeklyMap: Record<string, MemoryItem[]> = {};

  for (const it of items) {
    const day = normalizeServiceDate(it);
    if (!day) continue;

    (dailyMap[day] ||= []).push(it);

    const weekStart = startOfUTCWeekMonday(day);
    (weeklyMap[weekStart] ||= []).push(it);
  }

  return { dailyMap, weeklyMap };
}

function deterministicSummary(
  period: Period,
  periodStart: string,
  stats: Stats,
  items: MemoryItem[],
): string {
  const top = stats.top_kinds.map((x) => `${x.key}:${x.n}`).join(", ");
  const lastTitle = items.length ? normalizeTitle(items[items.length - 1]) : "";
  const p = period === "daily" ? "Giorno" : "Settimana";
  return (
    `Riepilogo operativo (${p} ${periodStart})\n` +
    `• Totale eventi: ${stats.total}\n` +
    `• Tipi principali: ${top || "n/d"}\n` +
    (lastTitle ? `• Ultimo evento: ${lastTitle}\n` : "")
  ).trim();
}

async function groqSummarize(params: {
  apiKey: string;
  period: Period;
  periodStart: string;
  items: MemoryItem[];
  stats: Stats;
}): Promise<string> {
  const { apiKey, period, periodStart, items, stats } = params;

  const safeItems = items.slice(-30).map((it) => ({
    category: normalizeCategory(it.category),
    kind: normalizeKind(it.kind ?? it.category),
    scope: normalizeScope(it.scope),
    title: normalizeTitle(it),
    day: normalizeServiceDate(it),
  }));

  const body = {
    model: "llama-3.1-8b-instant",
    messages: [
      {
        role: "system",
        content:
          "Sei un assistente operativo per ristoranti. Produci un riassunto breve, pratico, in italiano, con punti elenco. Niente dati sensibili.",
      },
      {
        role: "user",
        content: JSON.stringify({
          period,
          periodStart,
          stats,
          items: safeItems,
        }),
      },
    ],
    temperature: 0.2,
    max_tokens: 350,
  };

  const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      authorization: `Bearer ${apiKey}`,
      "content-type": "application/json",
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const t = await res.text().catch(() => "");
    throw new Error(`Groq HTTP ${res.status} ${t}`.trim());
  }

  const outJson = (await res.json()) as GroqChatCompletion;
  return safeStr(outJson.choices?.[0]?.message?.content, 2500);
}

async function buildAndUpsertRollups(params: {
  supabase: SupabaseClient;
  groqApiKey: string | null;
  restaurantId: string;
  items: MemoryItem[];
}): Promise<number> {
  const { supabase, groqApiKey, restaurantId, items } = params;

  const { dailyMap, weeklyMap } = splitIntoPeriods(items);

  const rollups: Array<{
    period: Period;
    period_start: string;
    items: MemoryItem[];
  }> = [];

  for (const [d, its] of Object.entries(dailyMap))
    rollups.push({ period: "daily", period_start: d, items: its });
  for (const [w, its] of Object.entries(weeklyMap))
    rollups.push({ period: "weekly", period_start: w, items: its });

  rollups.sort((a, b) => (a.period_start < b.period_start ? 1 : -1));

  const daily = rollups.filter((r) => r.period === "daily").slice(0, 10);
  const weekly = rollups.filter((r) => r.period === "weekly").slice(0, 6);
  const chosen = [...daily, ...weekly];

  let upserted = 0;

  for (const r of chosen) {
    const stats = buildStats(r.items);

    let summary = "";
    try {
      if (groqApiKey) {
        summary = await groqSummarize({
          apiKey: groqApiKey,
          period: r.period,
          periodStart: r.period_start,
          items: r.items,
          stats,
        });
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : "unknown";
      console.log("groqSummarize skipped:", msg);
    }

    if (!summary)
      summary = deterministicSummary(r.period, r.period_start, stats, r.items);

    await upsertRollup(supabase, {
      restaurant_id: restaurantId,
      period: r.period,
      period_start: r.period_start,
      summary,
      stats: stats as unknown as Json,
      updated_at: new Date().toISOString(),
    });

    upserted++;
  }

  return upserted;
}

/* ============================================================
   PROCESS
   ============================================================ */

async function processOneMemoryJob(
  supabase: SupabaseClient,
  groqApiKey: string | null,
  restaurantId: string | null,
): Promise<WorkerResult> {
  const job = await claimOneMemoryJob(supabase, restaurantId);
  if (!job) return { ok: true, message: "no queued jobs" };

  console.log("ops-memory: claimed", {
    id: job.id,
    restaurant: job.restaurant_id,
    source: job.source_type,
  });

  try {
    const end = new Date();
    const start = new Date(end.getTime() - 21 * 24 * 60 * 60 * 1000);

    const startISO = dateOnlyISO(start);
    const endISO = dateOnlyISO(end);
    const todayISO = endISO;

    // A) KPI reservations
    await collectReservationsKpiA({
      supabase,
      restaurantId: job.restaurant_id,
      jobId: job.id,
      todayISO,
    });

    // B) POS snapshot (safe)
    await collectPosSnapshotB({
      supabase,
      restaurantId: job.restaurant_id,
      jobId: job.id,
      todayISO,
    });

    // B2) Director 2030 tick (service_shifts) - best effort
    try {
      await directorTickFromServiceShifts({
        supabase,
        restaurantId: job.restaurant_id,
        jobId: job.id,
        todayISO,
      });
    } catch (e) {
      const msg = e instanceof Error ? e.message : "unknown";
      console.log("directorTick skipped:", msg);
    }

    // reload window
    let items = await loadItemsForWindow(
      supabase,
      job.restaurant_id,
      startISO,
      endISO,
    );

    // fallback breadcrumb only if still empty
    if (!items.length) {
      const now = new Date().toISOString();
      await insertMemoryItemSafe(supabase, {
        restaurant_id: job.restaurant_id,
        source_job_id: job.id,
        created_at: now,
        updated_at: now,
        kind: "system",
        category: "system",
        scope: "restaurant",
        service_date: todayISO,
        title: "Ops Memory run (no items)",
        summary: `Nessun ops_memory_items negli ultimi 21 giorni. Job=${job.id} source=${job.source_type}`,
        details: null,
        entity_type: "system",
        entity_label: "ops-memory-worker",
        evidence: { window_days: 21 } as unknown as Json,
        source: "ops-memory-worker",
      });

      items = await loadItemsForWindow(
        supabase,
        job.restaurant_id,
        startISO,
        endISO,
      );
    }

    const upserted = await buildAndUpsertRollups({
      supabase,
      groqApiKey,
      restaurantId: job.restaurant_id,
      items,
    });

    await safeUpdateMemoryJob(supabase, job.id, {
      status: "done",
      finished_at: new Date().toISOString(),
      error_message: null,
      updated_at: new Date().toISOString(),
    });

    return {
      ok: true,
      message: "processed",
      jobId: job.id,
      jobStatus: "done",
      rollupsUpserted: upserted,
      error: null,
    };
  } catch (e) {
    const msg = e instanceof Error ? e.message : "unknown error";

    await safeUpdateMemoryJob(supabase, job.id, {
      status: "error",
      finished_at: new Date().toISOString(),
      error_message: msg,
      updated_at: new Date().toISOString(),
    });

    return {
      ok: true,
      message: "processed",
      jobId: job.id,
      jobStatus: "error",
      rollupsUpserted: 0,
      error: msg,
    };
  }
}

/* ============================================================
   HTTP handler
   ============================================================ */

Deno.serve(async (req: Request) => {
  try {
    if (req.method !== "POST" && req.method !== "GET") {
      return json({ ok: false, error: "Method not allowed" }, 405);
    }

    const supabaseUrl = mustEnv("SUPABASE_URL");
    const serviceRole = mustEnv("SUPABASE_SERVICE_ROLE_KEY");
    const groqApiKey = Deno.env.get("GROQ_API_KEY") || null;

    const url = new URL(req.url);
    const restaurantId =
      (url.searchParams.get("restaurantId") || "").trim() || null;

    const supabase = createClient(supabaseUrl, serviceRole, {
      auth: { persistSession: false },
    });

    const result = await processOneMemoryJob(
      supabase,
      groqApiKey,
      restaurantId,
    );
    return json(result, 200);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "worker error";
    return json({ ok: false, error: msg }, 500);
  }
});
