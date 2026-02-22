// lib/realtime/realtime-cockpit.ts

// ============================================================================
// WePax — Cockpit Live Realtime Engine PRO++++ 2026
// Legge prenotazioni, check-in, tavoli e lista d'attesa da Supabase
// e costruisce uno snapshot unico per la pagina /admin/cockpit-live
// ============================================================================

// ❌ NO: import browser client in un modulo usato da API routes
// import { supabase } from "@/lib/supabaseClient";

// ✅ SI: admin/server client (server-safe)
import { supabaseAdmin } from "@/lib/supabase/admin";

// ---------------------------------------------------------------------------
// TIPI BASE
// ---------------------------------------------------------------------------

export type CockpitGlobalStats = {
  totalReservations: number;
  totalPax: number;
  avgPaxPerRes: number;
  maxPaxSlot: number;
  busiestSlot: string | null;

  // Live extra
  arrivedPax: number;
  waitingPax: number;
  noShowPax: number;
  inHousePax: number;
};

export type CockpitSlotStats = {
  time: string;
  reservations: number;
  bookedPax: number;
  arrivedPax: number;
};

export type CockpitWaitingListItem = {
  id: string;
  name: string | null;
  party_size: number | null;
  reservation_time: string | null;
  status: string | null;
};

export type CockpitTableItem = {
  id: string;
  table_number: number;

  // ✅ area
  area_name: string | null;

  // (opzionale: utile in alcuni UI / mapping)
  area_id?: string | null;

  status: string | null;
  capacity: number | null;
  guests_count: number | null;
  check_in_time: string | null;
  estimated_check_out: string | null;
  actual_check_out: string | null;
  minutesOccupied: number | null;
  current_reservation_id: string | null;

  // === E1 ===
  fully_seated: boolean | null;
  fully_seated_at: string | null;

  // ✅ link prenotazione (UI turbo)
  guest_reservation_id?: string | null;
  guest_name?: string | null;
  guest_pax?: number | null;
  guest_time?: string | null;
  guest_area?: string | null;
  has_reservation_link?: boolean;

  // ✅ quante prenotazioni oggi “attaccate” a questo tavolo (per table_number)
  linkedReservationsCount?: number;

  // ✅ POS (conto)
  pos_has_order?: boolean | null;
  pos_last_order_at?: string | null;
  pos_ticket_id?: string | null;
  pos_amount?: number | null;
  pos_paid?: boolean | null;
  pos_paid_at?: string | null;
  pos_source?: string | null;
  pos_note?: string | null;
  pos_updated_at?: string | null;
  pos_created_at?: string | null;

  // ✅ POS (portate / corsi) se presenti nello schema
  pos_courses?: any | null;
  pos_courses_updated_at?: string | null;

  // helper derivati per UI
  pos_bill_status?: "PAID" | "OPEN" | "NO_ORDER" | null;
  pos_course_stage?: "ORDERED" | "PREPARING" | "READY" | "SERVED" | null;
  pos_course_summary?: string | null;
};

export type CockpitTableSummary = {
  total: number;
  free: number;
  occupied: number;
  blocked: number;
};

export type CockpitCheckinSummary = {
  totalToday: number;
  arrived: number;
  inHouse: number;
  pendingCheckins: number;
  completedCheckouts: number;
  noShow: number;
};

export type CockpitHistoryPoint = {
  date: string; // YYYY-MM-DD
  label: string; // es. "10/12"
  totalPax: number;
  arrivedPax: number;
  noShowPax: number;
};

// ---------------------------------------------------------------------------
// PRO+++ — breakdown dettagliati + timeline arrivi
// ---------------------------------------------------------------------------

export type CockpitAreaBreakdown = {
  area: string;
  reservations: number;
  totalPax: number;
  arrivedPax: number;
  inHousePax: number;
  waitingPax: number;
  noShowPax: number;
};

export type CockpitChannelBreakdown = {
  channel: string;
  reservations: number;
  totalPax: number;
  arrivedPax: number;
  inHousePax: number;
  waitingPax: number;
  noShowPax: number;
};

export type CockpitArrivalTimelineItem = {
  id: string;
  name: string | null;
  pax: number;
  reservationTime: string | null;
  checkInTime: string | null;
  tableNumber: number | null;
  area: string | null;
  seatingStatus: "unknown" | "partial" | "full";
};

// ---------------------------------------------------------------------------
// PRO++++ (Step 1) — campi richiesti (semplici, deterministici)
// ---------------------------------------------------------------------------

export type CockpitAreaBreakdownSimple = {
  area: string;
  pax: number;
  reservations: number;
};

export type CockpitChannelBreakdownSimple = {
  source: string;
  pax: number;
  reservations: number;
};

export type CockpitCheckinFeedItem = {
  checkInAt: string; // timestamptz ISO
  bookedTime: string; // reservations.time
  name: string | null;
  tableNumber: number | null;
  pax: number;
  status: string | null;
  reservationId: string;
  area: string | null;
  source: string | null;
};

export type CockpitAlert = {
  level: "info" | "warn" | "critical";
  code: string;
  title: string;
  message: string;
};

// ---------------------------------------------------------------------------
// STEP D.3 — SERVICE QUEUE (tavoli fully_seated in ordine)
// ---------------------------------------------------------------------------

export type CockpitServiceQueueItem = {
  tableId: string;
  tableNumber: number;
  name: string | null;
  pax: number | null;
  area: string | null;
  fullySeatedAt: string;
  waitingMinutes: number;

  // extra compat UI (non rompe il vecchio)
  id?: string;
  title?: string;
  minutes?: number;
  startedAt?: string;
  createdAt?: string;
};

// ---------------------------------------------------------------------------
// SNAPSHOT
// ---------------------------------------------------------------------------

export type CockpitLiveSnapshot = {
  generatedAt: string;
  generatedAtHuman: string;
  date: string;
  weekdayLabel: string;

  // opzionali (se usi anche snapshot da API route)
  mode?: "lite" | "full";
  layout?: string;
  cacheHit?: boolean;

  global: CockpitGlobalStats;
  slots: CockpitSlotStats[];
  waitingList: CockpitWaitingListItem[];
  tableSummary: CockpitTableSummary;
  liveTables: CockpitTableItem[];
  checkins: CockpitCheckinSummary;
  history7d: CockpitHistoryPoint[];
  areaBreakdown: CockpitAreaBreakdown[];
  channelBreakdown: CockpitChannelBreakdown[];
  arrivalTimeline: CockpitArrivalTimelineItem[];
  areaBreakdownSimple: CockpitAreaBreakdownSimple[];
  channelBreakdownSimple: CockpitChannelBreakdownSimple[];
  checkinFeed: CockpitCheckinFeedItem[];
  alerts: CockpitAlert[];
  serviceQueue: CockpitServiceQueueItem[];

  // se un domani vuoi layout cards
  areas?: any[];
};

// ---------------------------------------------------------------------------
// HELPERS
// ---------------------------------------------------------------------------

function localISODate(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function todayISO(): string {
  // 2030 hardening: evita UTC-shift (toISOString) che può “spostare giorno”
  // quando il server/client è vicino a mezzanotte.
  return localISODate(new Date());
}

/**
 * 2030 hardening: accetta solo YYYY-MM-DD reali (no 2026-99-99).
 */
function isValidISODate(input: string | null | undefined): boolean {
  if (!input) return false;
  const s = String(input).trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const t = new Date(`${s}T12:00:00`).getTime();
  if (!Number.isFinite(t)) return false;
  // round-trip check
  const back = new Date(`${s}T12:00:00`).toISOString().slice(0, 10);
  return back === s;
}

function formatDateHuman(date: Date): string {
  return new Intl.DateTimeFormat("it-IT", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function weekdayLabel(dateISO: string): string {
  const d = new Date(dateISO + "T12:00:00");
  return new Intl.DateTimeFormat("it-IT", { weekday: "long" }).format(d);
}

function shortLabel(dateISO: string): string {
  const d = new Date(dateISO + "T12:00:00");
  return new Intl.DateTimeFormat("it-IT", {
    day: "2-digit",
    month: "2-digit",
  }).format(d);
}

function safeLower(v: string | null | undefined): string {
  return (v || "").trim().toLowerCase();
}

function isProbablyUUID(v: string): boolean {
  const s = v.trim();
  return s.length >= 32 && s.includes("-");
}

function minutesSince(
  input: string | number | null | undefined,
  nowMs: number = Date.now(),
): number {
  if (input == null) return 0;
  const t = typeof input === "number" ? input : new Date(input).getTime();
  if (!t || !Number.isFinite(t)) return 0;
  return Math.max(0, Math.round((nowMs - t) / 60000));
}

function derivePosBillStatus(
  pos: PosTableStateRow | null,
): "PAID" | "OPEN" | "NO_ORDER" | null {
  if (!pos) return null;
  const paid = typeof pos.paid === "boolean" ? pos.paid : null;
  const hasOrder = typeof pos.has_order === "boolean" ? pos.has_order : null;
  if (paid === true) return "PAID";
  if (hasOrder === true || !!pos.ticket_id) return "OPEN";
  return "NO_ORDER";
}

/**
 * Prova a derivare uno “stadio portate” da JSON (quando lo avrai).
 * Supporta shape:
 * - courses: [{ course, status, qty? }, ...]
 * - courses: { items: [...] }
 * Status supportati (it/en): ordered/ordinato, preparing/in_cucina, ready/pronto, served/servito
 */
function deriveCourseProgress(courses: any | null | undefined): {
  stage: "ORDERED" | "PREPARING" | "READY" | "SERVED" | null;
  summary: string | null;
} {
  if (!courses) return { stage: null, summary: null };

  const items = Array.isArray(courses)
    ? courses
    : Array.isArray(courses?.items)
      ? courses.items
      : null;

  if (!items || items.length === 0) return { stage: null, summary: null };

  const rankOf = (s: string): number => {
    const v = safeLower(s);
    if (v.includes("serv") || v === "served") return 3;
    if (v.includes("pront") || v === "ready") return 2;
    if (v.includes("cucin") || v.includes("prep") || v === "preparing")
      return 1;
    if (v.includes("ordin") || v === "ordered") return 0;
    return 0;
  };

  let maxRank = 0;
  const counts = { ordered: 0, preparing: 0, ready: 0, served: 0 };

  for (const it of items as any[]) {
    const st = typeof it?.status === "string" ? it.status : "ordered";
    const r = rankOf(st);
    if (r > maxRank) maxRank = r;

    if (r === 3) counts.served += 1;
    else if (r === 2) counts.ready += 1;
    else if (r === 1) counts.preparing += 1;
    else counts.ordered += 1;
  }

  const stage =
    maxRank >= 3
      ? "SERVED"
      : maxRank === 2
        ? "READY"
        : maxRank === 1
          ? "PREPARING"
          : "ORDERED";

  const summary = `🍽️ ord:${counts.ordered} · 🔥 cuc:${counts.preparing} · ✅ pront:${counts.ready} · 🏁 serv:${counts.served}`;

  return { stage, summary };
}

// ---------------------------------------------------------------------------
// TIPI GREZZI DA SUPABASE
// ---------------------------------------------------------------------------

type ReservationRow = {
  id: string;
  name: string | null;
  date: string;
  time: string;
  pax: number | null;
  status: string | null;
  check_in_at: string | null;
  check_out_at: string | null;
  area: string | null; // di solito area_id (restaurant_areas.id) oppure nome area
  source: string | null;
  table_number: number | null;
};

type WaitingRow = {
  id: string;
  name: string | null;
  party_size: number | null;
  reservation_time: string | null;
  status: string | null;
};

type AreaRow = { id: string; name: string | null };

type EmbeddedArea = { name: string | null } | { name: string | null }[] | null;

type TableRowFlexible = {
  id: string;
  table_number: number;
  status: string | null;
  capacity: number | null;
  guests_count: number | null;
  check_in_time: string | null;
  estimated_check_out: string | null;
  actual_check_out: string | null;

  // nelle tue pagine/table_occupancy spesso è booking_id
  current_reservation_id: string | null;
  booking_id?: string | null;
  fully_seated: boolean | null;
  fully_seated_at: string | null;

  // varianti presenti in DB / view
  area_name?: string | null;
  area?: string | null;
  area_id?: string | null;

  // opzionale (a volte presente nella view)
  table_label?: string | null;

  // embed PostgREST (se esiste relazione)
  restaurant_areas?: EmbeddedArea;
  areas?: EmbeddedArea;
};

type PosTableStateRow = {
  table_id: string;
  restaurant_id: string;
  has_order: boolean | null;
  last_order_at: string | null;
  ticket_id: string | null;
  amount: number | null;
  paid: boolean | null;
  paid_at: string | null;
  source: string | null;
  note: string | null;
  updated_at: string | null;
  created_at: string | null;

  // opzionali (se le aggiungerai dopo)
  courses?: any | null;
  courses_updated_at?: string | null;
};

// ---------------------------------------------------------------------------
// SUPABASE RESOLVER (server-safe / fail-closed)
// ---------------------------------------------------------------------------

function getSbOrThrow(passed?: any): any {
  if (passed) return passed;
  const sb = supabaseAdmin();
  if (!sb) {
    throw new Error(
      "Supabase admin client unavailable (missing env?) in realtime-cockpit",
    );
  }
  return sb as any;
}

// ---------------------------------------------------------------------------
// FETCH DAL DB
// ---------------------------------------------------------------------------

// ✅ PATCHED: Aggiunto restaurantId parameter + sb injection
async function fetchReservationsForDate(
  sb: any,
  date: string,
  restaurantId?: string | null,
): Promise<ReservationRow[]> {
  let query = sb
    .from("reservations")
    .select(
      "id, name, date, time, pax, status, check_in_at, check_out_at, area, source, table_number" as any,
    )
    .eq("date", date);

  if (restaurantId) {
    query = query.eq("restaurant_id", restaurantId);
  }

  const { data, error } = await query;

  if (error) {
    console.error("realtimeCockpit.fetchReservationsForDate error:", error);
    return [];
  }

  return (data || []) as unknown as ReservationRow[];
}

// ✅ PATCHED: Aggiunto restaurantId parameter + sb injection
async function fetchReservationsForRange(
  sb: any,
  startDate: string,
  endDate: string,
  restaurantId?: string | null,
): Promise<ReservationRow[]> {
  let query = sb
    .from("reservations")
    .select(
      "id, name, date, time, pax, status, check_in_at, check_out_at, area, source, table_number" as any,
    )
    .gte("date", startDate)
    .lte("date", endDate);

  if (restaurantId) {
    query = query.eq("restaurant_id", restaurantId);
  }

  const { data, error } = await query;

  if (error) {
    console.error("realtimeCockpit.fetchReservationsForRange error:", error);
    return [];
  }

  return (data || []) as unknown as ReservationRow[];
}

// ✅ PATCHED: Aggiunto restaurantId parameter + sb injection
async function fetchWaitingListForDate(
  sb: any,
  date: string,
  restaurantId?: string | null,
): Promise<WaitingRow[]> {
  const baseSelect =
    "id, name, party_size, reservation_time, status, reservation_date" as any;

  let query = sb
    .from("waiting_list")
    .select(baseSelect)
    .eq("reservation_date", date);

  if (restaurantId) {
    query = query.eq("restaurant_id", restaurantId);
  }

  const result = await query.order("created_at" as any, { ascending: true });
  let data = result.data;
  let error = result.error;

  if (error) {
    console.warn(
      "realtimeCockpit.fetchWaitingList order(created_at) failed:",
      error,
    );

    let retryQuery = sb
      .from("waiting_list")
      .select(baseSelect)
      .eq("reservation_date", date);

    if (restaurantId) {
      retryQuery = retryQuery.eq("restaurant_id", restaurantId);
    }

    const retry = await retryQuery.order("id" as any, { ascending: true });
    data = retry.data;
    error = retry.error;
  }

  if (error) {
    console.error("realtimeCockpit.fetchWaitingList error:", error);
    return [];
  }

  const rows = (data || []) as any[];
  return rows.map((w) => ({
    id: String(w.id),
    name: (w.name ?? null) as string | null,
    party_size: (w.party_size ?? null) as number | null,
    reservation_time: (w.reservation_time ?? null) as string | null,
    status: (w.status ?? null) as string | null,
  }));
}

// ✅ PATCHED: Aggiunto restaurantId parameter + sb injection
async function fetchRestaurantAreasMap(
  sb: any,
  restaurantId?: string | null,
): Promise<Map<string, string>> {
  let query = sb.from("restaurant_areas").select("id, name" as any);

  if (restaurantId) {
    query = query.eq("restaurant_id", restaurantId);
  }

  const result = await query.order("name" as any, { ascending: true });
  let data = result.data;
  let error = result.error;

  if (error) {
    console.warn(
      "realtimeCockpit.fetchRestaurantAreasMap order(name) failed:",
      error,
    );

    let retryQuery = sb.from("restaurant_areas").select("id, name" as any);

    if (restaurantId) {
      retryQuery = retryQuery.eq("restaurant_id", restaurantId);
    }

    const retry = await retryQuery.order("id" as any, { ascending: true });
    data = retry.data;
    error = retry.error;
  }

  if (error) {
    console.error("realtimeCockpit.fetchRestaurantAreasMap error:", error);
    return new Map();
  }

  const map = new Map<string, string>();
  const rawRows: any[] = Array.isArray(data) ? (data as any[]) : [];
  const rows: AreaRow[] = rawRows.filter((v): v is AreaRow => {
    const idOk =
      typeof (v as any)?.id === "string" || typeof (v as any)?.id === "number";
    const nameOk = typeof (v as any)?.name === "string";
    return Boolean(idOk && nameOk);
  });
  for (const a of rows) {
    const id = typeof a?.id === "string" ? a.id : String(a?.id ?? "");
    if (!id) continue;
    const name = typeof a?.name === "string" ? a.name.trim() : "";
    map.set(id, name || id);
  }

  return map;
}

// ✅ PATCHED: Aggiunto restaurantId parameter + sb injection
async function fetchTableAreaLookup(
  sb: any,
  restaurantId?: string | null,
): Promise<Map<number, string>> {
  const candidates: Array<{ table: string; select: string }> = [
    { table: "restaurant_tables", select: "table_number, area_id" },
    { table: "restaurant_tables", select: "table_number, area" },
    { table: "tables", select: "table_number, area_id" },
    { table: "tables", select: "table_number, area" },
  ];

  for (const c of candidates) {
    let query = (sb as any).from(c.table).select(c.select as any);

    if (restaurantId) {
      query = query.eq("restaurant_id", restaurantId);
    }

    const result = await query.limit(2000);
    const { data, error } = result;

    if (error || !data || (data as any[]).length === 0) continue;

    const map = new Map<number, string>();
    for (const r of data as any[]) {
      const tnRaw = r.table_number;
      const tn =
        typeof tnRaw === "number"
          ? tnRaw
          : typeof tnRaw === "string"
            ? Number(tnRaw)
            : NaN;
      const v = r.area_id ?? r.area;
      const areaVal = typeof v === "string" ? v.trim() : "";
      if (Number.isFinite(tn) && areaVal) {
        map.set(tn, areaVal);
      }
    }

    if (map.size > 0) return map;
  }

  return new Map();
}

// ✅ PATCHED: Aggiunto restaurantId parameter + sb injection
async function fetchTableOccupancyRows(
  sb: any,
  restaurantId?: string | null,
): Promise<TableRowFlexible[]> {
  const BASE =
    "id, table_number, status, capacity, guests_count, check_in_time, estimated_check_out, actual_check_out, current_reservation_id, fully_seated, fully_seated_at";
  const BASE_WITH_BOOKING = `${BASE}, booking_id`;

  const selects: string[] = [
    `${BASE_WITH_BOOKING}, area_id, restaurant_areas(name)`,
    `${BASE_WITH_BOOKING}, area_id, areas(name)`,
    `${BASE_WITH_BOOKING}, area_id, area_name`,
    `${BASE_WITH_BOOKING}, area_id`,
    `${BASE_WITH_BOOKING}, area`,
    `${BASE_WITH_BOOKING}, area_name`,
    `${BASE_WITH_BOOKING}`,
    `${BASE}, area_id, restaurant_areas(name)`,
    `${BASE}, area_id, areas(name)`,
    `${BASE}, area_id, area_name`,
    `${BASE}, area_id`,
    `${BASE}, area`,
    `${BASE}, area_name`,
    BASE,
  ];

  let lastError: any = null;

  for (const sel of selects) {
    let query = sb.from("table_occupancy").select(sel as any);

    if (restaurantId) {
      query = query.eq("restaurant_id", restaurantId);
    }

    const result = await query.order("table_number" as any, {
      ascending: true,
    });
    const { data, error } = result;

    if (!error) {
      return (data ?? []) as unknown as TableRowFlexible[];
    }

    lastError = error;
  }

  console.error("realtimeCockpit.fetchTableOccupancyRows error:", lastError);
  return [];
}

/**
 * POS map: pos_table_state (conto + opzionale portate).
 * Robusto: prova select con courses, se non esiste colonna -> retry senza.
 */
async function fetchPosTableStateMap(params: {
  sb: any;
  restaurantId?: string | null;
  tableIds?: string[];
}): Promise<Map<string, PosTableStateRow>> {
  const map = new Map<string, PosTableStateRow>();
  const sb = params.sb;
  const restaurantId = params.restaurantId || null;
  if (!restaurantId) return map;

  const baseCols =
    "table_id,restaurant_id,has_order,last_order_at,ticket_id,amount,paid,paid_at,source,note,updated_at,created_at";
  const withCourses = `${baseCols},courses,courses_updated_at`;

  const run = async (selectCols: string) => {
    let q = sb
      .from("pos_table_state")
      .select(selectCols as any)
      .eq("restaurant_id", restaurantId);
    if (params.tableIds && params.tableIds.length > 0) {
      q = q.in("table_id", params.tableIds as any);
    }
    return await q;
  };

  // 1) tenta con courses
  let { data, error } = await run(withCourses);

  // 2) fallback senza courses
  if (error) {
    const msg = String((error as any)?.message || "");
    const looksLikeMissingCol =
      msg.toLowerCase().includes("column") &&
      msg.toLowerCase().includes("courses");
    if (looksLikeMissingCol) {
      const retry = await run(baseCols);
      data = retry.data;
      error = retry.error;
    }
  }

  if (error) {
    console.warn("realtimeCockpit.fetchPosTableStateMap error:", error);
    return map;
  }

  for (const r of (data || []) as any[]) {
    const tid = String(r?.table_id || "");
    if (!tid) continue;
    map.set(tid, r as PosTableStateRow);
  }

  return map;
}

function extractEmbeddedAreaName(v: EmbeddedArea | undefined): string | null {
  if (!v) return null;
  if (Array.isArray(v)) return (v[0]?.name || "").trim() || null;
  return (v.name || "").trim() || null;
}

function resolveAreaNameForTable(params: {
  table: TableRowFlexible;
  areasById: Map<string, string>;
  tableAreaLookup: Map<number, string>;
  resById: Map<string, ReservationRow>;
  resByTable: Map<number, ReservationRow[]>;
}): string | null {
  const t = params.table;

  const resolveLabel = (raw: string | null | undefined): string | null => {
    const v = (raw || "").trim();
    if (!v) return null;

    const mapped = params.areasById.get(v);
    if (mapped) return mapped;

    if (!isProbablyUUID(v)) return v;

    return null;
  };

  const fromAreaName = resolveLabel(t.area_name ?? null);
  if (fromAreaName) return fromAreaName;

  const emb =
    extractEmbeddedAreaName(t.restaurant_areas) ||
    extractEmbeddedAreaName(t.areas);
  if (emb) return emb.trim() || null;

  const fromAreaId = resolveLabel(t.area_id ?? null);
  if (fromAreaId) return fromAreaId;

  const fromArea = resolveLabel(t.area ?? null);
  if (fromArea) return fromArea;

  const fixed = params.tableAreaLookup.get(t.table_number);
  const fromFixed = resolveLabel(fixed ?? null);
  if (fromFixed) return fromFixed;

  const linkedId = (t.current_reservation_id || t.booking_id || "").trim();
  if (linkedId) {
    const r = params.resById.get(linkedId);
    const fromRes = resolveLabel(r?.area ?? null);
    if (fromRes) return fromRes;
  }

  const r2 = params.resByTable.get(t.table_number)?.[0];
  const fromRes2 = resolveLabel(r2?.area ?? null);
  if (fromRes2) return fromRes2;

  return null;
}

function computeTableSummaryAndItems(params: {
  rows: TableRowFlexible[];
  areasById: Map<string, string>;
  tableAreaLookup: Map<number, string>;
  reservationsToday: ReservationRow[];
  posByTableId?: Map<string, PosTableStateRow>;
}): { summary: CockpitTableSummary; tables: CockpitTableItem[] } {
  const rows = params.rows;
  let free = 0;
  let occupied = 0;
  let blocked = 0;
  const now = Date.now();

  const resById = new Map(params.reservationsToday.map((r) => [r.id, r]));
  const resByTable = new Map<number, ReservationRow[]>();

  for (const r of params.reservationsToday) {
    if (r.table_number == null) continue;
    if (!resByTable.has(r.table_number)) resByTable.set(r.table_number, []);
    resByTable.get(r.table_number)!.push(r);
  }

  for (const [, list] of resByTable.entries()) {
    list.sort((a, b) => {
      const ta = a.check_in_at ? new Date(a.check_in_at).getTime() : 0;
      const tb = b.check_in_at ? new Date(b.check_in_at).getTime() : 0;
      return tb - ta;
    });
  }

  const tables: CockpitTableItem[] = rows.map((t) => {
    const statusLower = safeLower(t.status);

    if (
      statusLower.includes("free") ||
      statusLower === "available" ||
      statusLower.includes("liber")
    ) {
      free += 1;
    } else if (statusLower.includes("occ") || statusLower === "occupied") {
      occupied += 1;
    } else if (
      statusLower.includes("block") ||
      statusLower === "blocked" ||
      statusLower.includes("unavail")
    ) {
      blocked += 1;
    }

    let minutesOccupied: number | null = null;
    if (
      (statusLower.includes("occ") || statusLower === "occupied") &&
      t.check_in_time
    ) {
      const diffMs = now - new Date(t.check_in_time).getTime();
      minutesOccupied = Math.max(Math.round(diffMs / 60000), 0);
    }

    const area_name = resolveAreaNameForTable({
      table: t,
      areasById: params.areasById,
      tableAreaLookup: params.tableAreaLookup,
      resById,
      resByTable,
    });

    const effectiveResId = (t.current_reservation_id ??
      t.booking_id ??
      null) as string | null;

    let linked: ReservationRow | null = null;
    if (effectiveResId) linked = resById.get(effectiveResId) || null;
    if (!linked && t.table_number != null)
      linked = resByTable.get(t.table_number)?.[0] || null;

    const linkedReservationsCount =
      t.table_number != null ? resByTable.get(t.table_number)?.length || 0 : 0;

    const pos = params.posByTableId?.get(String(t.id)) || null;
    const billStatus = derivePosBillStatus(pos);

    const courseProg = deriveCourseProgress(pos?.courses ?? null);

    return {
      id: t.id,
      table_number: t.table_number,
      area_name: area_name ?? null,
      area_id: (t.area_id ?? null) as any,
      status: t.status ?? null,
      capacity: t.capacity ?? null,
      guests_count: t.guests_count ?? null,
      check_in_time: t.check_in_time ?? null,
      estimated_check_out: t.estimated_check_out ?? null,
      actual_check_out: t.actual_check_out ?? null,
      minutesOccupied,

      current_reservation_id: effectiveResId,
      fully_seated: t.fully_seated ?? null,
      fully_seated_at: t.fully_seated_at ?? null,

      guest_reservation_id: linked ? linked.id : effectiveResId,
      guest_name: linked?.name ?? null,
      guest_pax: linked?.pax ?? null,
      guest_time: linked?.time ?? null,
      guest_area: linked?.area ?? null,
      has_reservation_link: Boolean(linked),
      linkedReservationsCount,

      pos_has_order: typeof pos?.has_order === "boolean" ? pos.has_order : null,
      pos_last_order_at: pos?.last_order_at ?? null,
      pos_ticket_id: pos?.ticket_id ?? null,
      pos_amount:
        typeof pos?.amount === "number" ? pos.amount : (pos?.amount ?? null),
      pos_paid: typeof pos?.paid === "boolean" ? pos.paid : null,
      pos_paid_at: pos?.paid_at ?? null,
      pos_source: pos?.source ?? null,
      pos_note: pos?.note ?? null,
      pos_updated_at: pos?.updated_at ?? null,
      pos_created_at: pos?.created_at ?? null,

      pos_courses: pos?.courses ?? null,
      pos_courses_updated_at: pos?.courses_updated_at ?? null,

      pos_bill_status: billStatus,
      pos_course_stage: courseProg.stage,
      pos_course_summary: courseProg.summary,
    };
  });

  return {
    summary: { total: rows.length, free, occupied, blocked },
    tables,
  };
}

// ---------------------------------------------------------------------------
// ANALISI STATISTICHE (OGGI) — GLOBAL + SLOT + CHECKIN
// ---------------------------------------------------------------------------

function computeGlobalAndSlots(reservations: ReservationRow[]): {
  global: CockpitGlobalStats;
  slots: CockpitSlotStats[];
  checkins: CockpitCheckinSummary;
} {
  if (!reservations.length) {
    const emptyGlobal: CockpitGlobalStats = {
      totalReservations: 0,
      totalPax: 0,
      avgPaxPerRes: 0,
      maxPaxSlot: 0,
      busiestSlot: null,
      arrivedPax: 0,
      waitingPax: 0,
      noShowPax: 0,
      inHousePax: 0,
    };

    const emptyCheckins: CockpitCheckinSummary = {
      totalToday: 0,
      arrived: 0,
      inHouse: 0,
      pendingCheckins: 0,
      completedCheckouts: 0,
      noShow: 0,
    };

    return { global: emptyGlobal, slots: [], checkins: emptyCheckins };
  }

  const totalReservations = reservations.length;
  const totalPax = reservations.reduce((sum, r) => sum + (r.pax || 0), 0);
  const avgPaxPerRes = totalReservations > 0 ? totalPax / totalReservations : 0;

  const slotMap = new Map<
    string,
    { reservations: number; bookedPax: number; arrivedPax: number }
  >();
  let arrivedPax = 0;
  let waitingPax = 0;
  let noShowPax = 0;
  let inHousePax = 0;
  let arrivedCount = 0;
  let inHouseCount = 0;
  let pendingCheckins = 0;
  let completedCheckouts = 0;
  let noShowCount = 0;

  for (const r of reservations) {
    const pax = r.pax || 0;
    const slotKey = r.time || "n/d";

    if (!slotMap.has(slotKey))
      slotMap.set(slotKey, {
        reservations: 0,
        bookedPax: 0,
        arrivedPax: 0,
      });
    const agg = slotMap.get(slotKey)!;
    agg.reservations += 1;
    agg.bookedPax += pax;

    const status = safeLower(r.status);
    const hasCheckIn = !!r.check_in_at;
    const hasCheckOut = !!r.check_out_at;
    const isNoShow = status.includes("no_show") || status.includes("no-show");

    if (hasCheckIn) {
      arrivedPax += pax;
      arrivedCount += 1;
      agg.arrivedPax += pax;

      if (!hasCheckOut) {
        inHousePax += pax;
        inHouseCount += 1;
      } else {
        completedCheckouts += 1;
      }
    } else if (isNoShow) {
      noShowPax += pax;
      noShowCount += 1;
    } else {
      waitingPax += pax;
      pendingCheckins += 1;
    }
  }

  let busiestSlot: string | null = null;
  let maxPaxSlot = 0;

  for (const [time, agg] of slotMap.entries()) {
    if (agg.bookedPax > maxPaxSlot) {
      maxPaxSlot = agg.bookedPax;
      busiestSlot = time;
    }
  }

  const slots: CockpitSlotStats[] = Array.from(slotMap.entries())
    .map(([time, agg]) => ({
      time,
      reservations: agg.reservations,
      bookedPax: agg.bookedPax,
      arrivedPax: agg.arrivedPax,
    }))
    .sort((a, b) => a.time.localeCompare(b.time));

  const global: CockpitGlobalStats = {
    totalReservations,
    totalPax,
    avgPaxPerRes,
    maxPaxSlot,
    busiestSlot,
    arrivedPax,
    waitingPax,
    noShowPax,
    inHousePax,
  };

  const checkins: CockpitCheckinSummary = {
    totalToday: totalReservations,
    arrived: arrivedCount,
    inHouse: inHouseCount,
    pendingCheckins,
    completedCheckouts,
    noShow: noShowCount,
  };

  return { global, slots, checkins };
}

// ---------------------------------------------------------------------------
// STORICO 7 GIORNI
// ---------------------------------------------------------------------------

function computeHistory7d(
  allReservations: ReservationRow[],
  startDate: string,
  endDate: string,
): CockpitHistoryPoint[] {
  if (!allReservations.length) return [];

  const dayMap = new Map<
    string,
    { totalPax: number; arrivedPax: number; noShowPax: number }
  >();

  for (const r of allReservations) {
    const date = r.date;
    if (!dayMap.has(date))
      dayMap.set(date, { totalPax: 0, arrivedPax: 0, noShowPax: 0 });

    const agg = dayMap.get(date)!;
    const pax = r.pax || 0;
    const status = safeLower(r.status);
    const hasCheckIn = !!r.check_in_at;
    const isNoShow = status.includes("no_show") || status.includes("no-show");

    agg.totalPax += pax;
    if (hasCheckIn) agg.arrivedPax += pax;
    if (isNoShow) agg.noShowPax += pax;
  }

  const result: CockpitHistoryPoint[] = [];
  const start = new Date(startDate + "T12:00:00");
  const end = new Date(endDate + "T12:00:00");

  for (
    let d = new Date(start);
    d.getTime() <= end.getTime();
    d.setDate(d.getDate() + 1)
  ) {
    const iso = d.toISOString().split("T")[0];
    const agg = dayMap.get(iso) || { totalPax: 0, arrivedPax: 0, noShowPax: 0 };

    result.push({
      date: iso,
      label: shortLabel(iso),
      totalPax: agg.totalPax,
      arrivedPax: agg.arrivedPax,
      noShowPax: agg.noShowPax,
    });
  }

  return result;
}

// ---------------------------------------------------------------------------
// BREAKDOWN PER AREA E CANALE (PRO+++ dettagliato, compat)
// ---------------------------------------------------------------------------

function computeAreaBreakdown(
  reservations: ReservationRow[],
): CockpitAreaBreakdown[] {
  if (!reservations.length) return [];

  const map = new Map<
    string,
    {
      reservations: number;
      totalPax: number;
      arrivedPax: number;
      inHousePax: number;
      waitingPax: number;
      noShowPax: number;
    }
  >();

  for (const r of reservations) {
    const key = (r.area || "Area non definita").trim() || "Area non definita";

    if (!map.has(key)) {
      map.set(key, {
        reservations: 0,
        totalPax: 0,
        arrivedPax: 0,
        inHousePax: 0,
        waitingPax: 0,
        noShowPax: 0,
      });
    }

    const agg = map.get(key)!;
    const pax = r.pax || 0;
    const status = safeLower(r.status);
    const hasCheckIn = !!r.check_in_at;
    const hasCheckOut = !!r.check_out_at;
    const isNoShow = status.includes("no_show") || status.includes("no-show");

    agg.reservations += 1;
    agg.totalPax += pax;

    if (hasCheckIn) {
      agg.arrivedPax += pax;
      if (!hasCheckOut) agg.inHousePax += pax;
    } else if (isNoShow) {
      agg.noShowPax += pax;
    } else {
      agg.waitingPax += pax;
    }
  }

  const result: CockpitAreaBreakdown[] = [];

  for (const [area, agg] of map.entries()) {
    result.push({
      area,
      reservations: agg.reservations,
      totalPax: agg.totalPax,
      arrivedPax: agg.arrivedPax,
      inHousePax: agg.inHousePax,
      waitingPax: agg.waitingPax,
      noShowPax: agg.noShowPax,
    });
  }

  result.sort((a, b) => b.totalPax - a.totalPax);

  return result;
}

function normalizeChannel(source: string | null): string {
  const raw = safeLower(source);
  if (!raw) return "sconosciuto";
  if (raw.includes("whatsapp")) return "whatsapp";
  if (raw.includes("tel") || raw.includes("phone")) return "telefono";
  if (raw.includes("insta")) return "instagram";
  if (raw.includes("site") || raw.includes("web")) return "sito_web";
  if (raw.includes("walk")) return "walk_in";
  if (raw.includes("google")) return "google";
  if (raw.includes("bot")) return "bot_ai";
  return raw;
}

function computeChannelBreakdown(
  reservations: ReservationRow[],
): CockpitChannelBreakdown[] {
  if (!reservations.length) return [];

  const map = new Map<
    string,
    {
      reservations: number;
      totalPax: number;
      arrivedPax: number;
      inHousePax: number;
      waitingPax: number;
      noShowPax: number;
    }
  >();

  for (const r of reservations) {
    const key = normalizeChannel(r.source);

    if (!map.has(key)) {
      map.set(key, {
        reservations: 0,
        totalPax: 0,
        arrivedPax: 0,
        inHousePax: 0,
        waitingPax: 0,
        noShowPax: 0,
      });
    }

    const agg = map.get(key)!;
    const pax = r.pax || 0;
    const status = safeLower(r.status);
    const hasCheckIn = !!r.check_in_at;
    const hasCheckOut = !!r.check_out_at;
    const isNoShow = status.includes("no_show") || status.includes("no-show");

    agg.reservations += 1;
    agg.totalPax += pax;

    if (hasCheckIn) {
      agg.arrivedPax += pax;
      if (!hasCheckOut) agg.inHousePax += pax;
    } else if (isNoShow) {
      agg.noShowPax += pax;
    } else {
      agg.waitingPax += pax;
    }
  }

  const result: CockpitChannelBreakdown[] = [];

  for (const [channel, agg] of map.entries()) {
    result.push({
      channel,
      reservations: agg.reservations,
      totalPax: agg.totalPax,
      arrivedPax: agg.arrivedPax,
      inHousePax: agg.inHousePax,
      waitingPax: agg.waitingPax,
      noShowPax: agg.noShowPax,
    });
  }

  result.sort((a, b) => b.totalPax - a.totalPax);

  return result;
}

// ---------------------------------------------------------------------------
// TIMELINE ARRIVI / ORDINE CHECK-IN (PRO+++ compat) — E1 LOGIC
// ---------------------------------------------------------------------------

function buildArrivalTimeline(
  reservations: ReservationRow[],
  tables: CockpitTableItem[],
): CockpitArrivalTimelineItem[] {
  const arrived = reservations.filter((r) => !!r.check_in_at);

  if (!arrived.length) return [];

  const items: CockpitArrivalTimelineItem[] = arrived.map((r) => {
    const pax = r.pax || 0;
    const table =
      tables.find(
        (t) =>
          t.current_reservation_id === r.id ||
          (r.table_number != null && t.table_number === r.table_number),
      ) || null;

    let seatingStatus: "unknown" | "partial" | "full" = "unknown";
    if (table) {
      if (table.fully_seated === true) seatingStatus = "full";
      else if (safeLower(table.status).includes("occ"))
        seatingStatus = "partial";
    }

    return {
      id: r.id,
      name: r.name,
      pax,
      reservationTime: r.time || null,
      checkInTime: r.check_in_at,
      tableNumber: r.table_number ?? (table ? table.table_number : null),
      area: r.area,
      seatingStatus,
    };
  });

  items.sort((a, b) => {
    const ta = a.checkInTime ? new Date(a.checkInTime).getTime() : 0;
    const tb = b.checkInTime ? new Date(b.checkInTime).getTime() : 0;
    return ta - tb;
  });

  return items;
}

// ---------------------------------------------------------------------------
// PRO++++ (Step 1) — breakdown semplici richiesti
// ---------------------------------------------------------------------------

function computeAreaBreakdownSimple(
  reservations: ReservationRow[],
): CockpitAreaBreakdownSimple[] {
  if (!reservations.length) return [];

  const map = new Map<string, { pax: number; reservations: number }>();

  for (const r of reservations) {
    const area = (r.area || "Area non definita").trim() || "Area non definita";
    const pax = r.pax || 0;

    if (!map.has(area)) map.set(area, { pax: 0, reservations: 0 });
    const agg = map.get(area)!;
    agg.pax += pax;
    agg.reservations += 1;
  }

  const result: CockpitAreaBreakdownSimple[] = [];

  for (const [area, agg] of map.entries()) {
    result.push({ area, pax: agg.pax, reservations: agg.reservations });
  }

  result.sort((a, b) => b.pax - a.pax);

  return result;
}

function computeChannelBreakdownSimple(
  reservations: ReservationRow[],
): CockpitChannelBreakdownSimple[] {
  if (!reservations.length) return [];

  const map = new Map<string, { pax: number; reservations: number }>();

  for (const r of reservations) {
    const source = normalizeChannel(r.source);
    const pax = r.pax || 0;

    if (!map.has(source)) map.set(source, { pax: 0, reservations: 0 });
    const agg = map.get(source)!;
    agg.pax += pax;
    agg.reservations += 1;
  }

  const result: CockpitChannelBreakdownSimple[] = [];

  for (const [source, agg] of map.entries()) {
    result.push({ source, pax: agg.pax, reservations: agg.reservations });
  }

  result.sort((a, b) => b.pax - a.pax);

  return result;
}

// ---------------------------------------------------------------------------
// PRO++++ (Step 1) — feed cronologico check-in (ticker)
// ---------------------------------------------------------------------------

function buildCheckinFeed(
  reservations: ReservationRow[],
): CockpitCheckinFeedItem[] {
  const arrived = reservations.filter((r) => !!r.check_in_at);

  if (!arrived.length) return [];

  const items: CockpitCheckinFeedItem[] = arrived.map((r) => ({
    checkInAt: r.check_in_at as string,
    bookedTime: r.time || "n/d",
    name: r.name,
    tableNumber: r.table_number ?? null,
    pax: r.pax || 0,
    status: r.status || null,
    reservationId: r.id,
    area: r.area || null,
    source: r.source || null,
  }));

  items.sort((a, b) => {
    const ta = a.checkInAt ? new Date(a.checkInAt).getTime() : 0;
    const tb = b.checkInAt ? new Date(b.checkInAt).getTime() : 0;
    return ta - tb;
  });

  return items;
}

// ---------------------------------------------------------------------------
// STEP D.3 — SERVICE QUEUE
// ---------------------------------------------------------------------------

function buildServiceQueue(
  reservations: ReservationRow[],
  tables: CockpitTableItem[],
): CockpitServiceQueueItem[] {
  const now = Date.now();
  const byId = new Map(reservations.map((r) => [r.id, r]));
  const byTable = new Map<number, ReservationRow[]>();

  for (const r of reservations) {
    if (r.table_number == null) continue;
    if (!byTable.has(r.table_number)) byTable.set(r.table_number, []);
    byTable.get(r.table_number)!.push(r);
  }

  for (const [, list] of byTable.entries()) {
    list.sort((a, b) => {
      const ta = a.check_in_at ? new Date(a.check_in_at).getTime() : 0;
      const tb = b.check_in_at ? new Date(b.check_in_at).getTime() : 0;
      return tb - ta;
    });
  }

  return tables
    .filter((t) => t.fully_seated && t.fully_seated_at)
    .map((t) => {
      let r: ReservationRow | undefined;
      if (t.current_reservation_id) r = byId.get(t.current_reservation_id);
      if (!r) r = byTable.get(t.table_number)?.[0];

      const seatedAtMs = t.fully_seated_at
        ? new Date(t.fully_seated_at).getTime()
        : null;
      const waitingMinutes = minutesSince(
        seatedAtMs ?? (t.fully_seated_at as any),
        now,
      );

      return {
        tableId: t.id,
        tableNumber: t.table_number,
        name: r?.name ?? null,
        pax: r?.pax ?? null,
        area: r?.area ?? t.area_name ?? null,
        fullySeatedAt: t.fully_seated_at as string,
        waitingMinutes,

        id: `svc_${t.id}`,
        title: "Attesa portate",
        minutes: waitingMinutes,
        startedAt: t.fully_seated_at as string,
        createdAt: t.fully_seated_at as string,
      };
    })
    .sort(
      (a, b) =>
        new Date(a.fullySeatedAt).getTime() -
        new Date(b.fullySeatedAt).getTime(),
    );
}

// ---------------------------------------------------------------------------
// PRO++++ — alert engine deterministico (NO AI)
// ---------------------------------------------------------------------------

function buildAlerts(params: {
  dateISO: string;
  reservationsToday: ReservationRow[];
  waitingList: CockpitWaitingListItem[];
  tables: CockpitTableItem[];
  areaSimple: CockpitAreaBreakdownSimple[];
  global: CockpitGlobalStats;
}): CockpitAlert[] {
  const alerts: CockpitAlert[] = [];

  const TH_LONG_OCC_MIN = 120;
  const TH_LONG_OCC_COUNT_WARN = 4;
  const TH_LONG_OCC_COUNT_CRIT = 8;
  const TH_WAITING_PAX_WARN = 20;
  const TH_WAITING_PAX_CRIT = 40;
  const TH_NO_SHOW_PAX_WARN = 15;
  const TH_NO_SHOW_PAX_CRIT = 30;
  const TH_AREA_PAX_WARN = 80;
  const TH_AREA_PAX_CRIT = 120;

  const longOccupied = params.tables.filter(
    (t) =>
      (safeLower(t.status) === "occupied" ||
        safeLower(t.status).includes("occ")) &&
      (t.minutesOccupied ?? 0) >= TH_LONG_OCC_MIN,
  );

  if (longOccupied.length >= TH_LONG_OCC_COUNT_CRIT) {
    alerts.push({
      level: "critical",
      code: "TABLES_LONG_OCCUPIED",
      title: "Tavoli occupati troppo a lungo",
      message: `${longOccupied.length} tavoli sono occupati da oltre ${TH_LONG_OCC_MIN} minuti.`,
    });
  } else if (longOccupied.length >= TH_LONG_OCC_COUNT_WARN) {
    alerts.push({
      level: "warn",
      code: "TABLES_LONG_OCCUPIED",
      title: "Tavoli long-occupied",
      message: `${longOccupied.length} tavoli oltre ${TH_LONG_OCC_MIN} minuti. Valuta rotazioni/checkout.`,
    });
  }

  const waitingPax = params.waitingList.reduce(
    (sum, w) => sum + (w.party_size || 0),
    0,
  );

  if (waitingPax >= TH_WAITING_PAX_CRIT) {
    alerts.push({
      level: "critical",
      code: "WAITING_LIST_HIGH",
      title: "Lista d'attesa critica",
      message: `In attesa ~${waitingPax} pax. Possibile congestionamento ingressi.`,
    });
  } else if (waitingPax >= TH_WAITING_PAX_WARN) {
    alerts.push({
      level: "warn",
      code: "WAITING_LIST_HIGH",
      title: "Lista d'attesa alta",
      message: `In attesa ~${waitingPax} pax. Tieni d'occhio tavoli liberi.`,
    });
  } else if (params.waitingList.length > 0) {
    alerts.push({
      level: "info",
      code: "WAITING_LIST_ACTIVE",
      title: "Lista d'attesa attiva",
      message: `${params.waitingList.length} gruppi in attesa.`,
    });
  }

  for (const a of params.areaSimple) {
    if (a.pax >= TH_AREA_PAX_CRIT) {
      alerts.push({
        level: "critical",
        code: "AREA_OVERLOAD",
        title: "Area sopra soglia",
        message: `${a.area}: ${a.pax} pax prenotati (soglia critica ${TH_AREA_PAX_CRIT}).`,
      });
    } else if (a.pax >= TH_AREA_PAX_WARN) {
      alerts.push({
        level: "warn",
        code: "AREA_OVERLOAD",
        title: "Area molto carica",
        message: `${a.area}: ${a.pax} pax prenotati (soglia ${TH_AREA_PAX_WARN}).`,
      });
    }
  }

  if (params.global.noShowPax >= TH_NO_SHOW_PAX_CRIT) {
    alerts.push({
      level: "critical",
      code: "NO_SHOW_HIGH",
      title: "No-show critici",
      message: `${params.global.noShowPax} pax no-show oggi. Valuta overbooking o richiami.`,
    });
  } else if (params.global.noShowPax >= TH_NO_SHOW_PAX_WARN) {
    alerts.push({
      level: "warn",
      code: "NO_SHOW_HIGH",
      title: "No-show alti",
      message: `${params.global.noShowPax} pax no-show oggi.`,
    });
  }

  if (params.global.busiestSlot && params.global.maxPaxSlot > 0) {
    alerts.push({
      level: "info",
      code: "BUSIEST_SLOT",
      title: "Fascia più carica",
      message: `${params.global.busiestSlot} con ${params.global.maxPaxSlot} pax prenotati.`,
    });
  }

  return alerts;
}

// ---------------------------------------------------------------------------
// COSTRUTTORE PRINCIPALE SNAPSHOT — ✅ PATCHED VERSION (server-safe)
// ---------------------------------------------------------------------------

export async function buildCockpitLiveSnapshot(options?: {
  date?: string;
  restaurantId?: string | null;

  // ✅ injection: route handler può passare il suo client (cookie-aware)
  supabase?: any;
}): Promise<CockpitLiveSnapshot> {
  const sb = getSbOrThrow(options?.supabase);

  const dateCandidate = options?.date || null;
  const date = isValidISODate(dateCandidate) ? (dateCandidate as string) : todayISO();

  const restaurantId = options?.restaurantId || null;
  const now = new Date();

  const endDate = date;
  const startDateObj = new Date(date + "T12:00:00");
  startDateObj.setDate(startDateObj.getDate() - 6);
  const startDate = startDateObj.toISOString().split("T")[0];

  const [
    areasById,
    tableAreaLookup,
    todayReservations,
    rangeReservations,
    waitingList,
    tableRows,
  ] = await Promise.all([
    fetchRestaurantAreasMap(sb, restaurantId),
    fetchTableAreaLookup(sb, restaurantId),
    fetchReservationsForDate(sb, date, restaurantId),
    fetchReservationsForRange(sb, startDate, endDate, restaurantId),
    fetchWaitingListForDate(sb, date, restaurantId),
    fetchTableOccupancyRows(sb, restaurantId),
  ]);

  const tableIds = (tableRows || []).map((t) => String(t.id)).filter(Boolean);
  const posByTableId = await fetchPosTableStateMap({
    sb,
    restaurantId,
    tableIds,
  });

  const tableData = computeTableSummaryAndItems({
    rows: tableRows,
    areasById,
    tableAreaLookup,
    reservationsToday: todayReservations,
    posByTableId,
  });

  const { global, slots, checkins } = computeGlobalAndSlots(todayReservations);
  const history7d = computeHistory7d(rangeReservations, startDate, endDate);
  const areaBreakdown = computeAreaBreakdown(todayReservations);
  const channelBreakdown = computeChannelBreakdown(todayReservations);
  const arrivalTimeline = buildArrivalTimeline(
    todayReservations,
    tableData.tables,
  );
  const areaBreakdownSimple = computeAreaBreakdownSimple(todayReservations);
  const channelBreakdownSimple =
    computeChannelBreakdownSimple(todayReservations);
  const checkinFeed = buildCheckinFeed(todayReservations);
  const serviceQueue = buildServiceQueue(todayReservations, tableData.tables);
  const alerts = buildAlerts({
    dateISO: date,
    reservationsToday: todayReservations,
    waitingList: waitingList as any,
    tables: tableData.tables,
    areaSimple: areaBreakdownSimple,
    global,
  });

  const generatedAt = now.toISOString();
  const generatedAtHuman = formatDateHuman(now);
  const weekday = weekdayLabel(date);

  return {
    generatedAt,
    generatedAtHuman,
    date,
    weekdayLabel: weekday,
    global,
    slots,
    waitingList: waitingList as any,
    tableSummary: tableData.summary,
    liveTables: tableData.tables,
    checkins,
    history7d,
    areaBreakdown,
    channelBreakdown,
    arrivalTimeline,
    areaBreakdownSimple,
    channelBreakdownSimple,
    checkinFeed,
    alerts,
    serviceQueue,
  };
}