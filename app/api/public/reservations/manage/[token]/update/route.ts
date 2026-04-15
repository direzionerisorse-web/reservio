import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type OperatingWindow = { start: string; end: string; cap?: number | null };
type OperatingHours = Partial<
  Record<
    "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun",
    OperatingWindow[]
  >
>;

function jsonError(message: string, status = 400, extra?: any) {
  return NextResponse.json({ ok: false, error: message, ...extra }, { status });
}

function safeOneLine(v: any): string {
  return String(v ?? "")
    .replace(/\s+/g, " ")
    .trim();
}

function asString(v: any): string | null {
  const s = safeOneLine(v);
  return s || null;
}

function normalizeSlug(v: any): string {
  return safeOneLine(v).toLowerCase();
}

function isValidToken(v: string): boolean {
  return /^[A-Za-z0-9_-]{16,128}$/.test(v);
}

function isValidDateISO(v: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(v);
}

function normalizeDate(v: any): string | null {
  const s = asString(v);
  if (!s) return null;

  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;

  if (/^\d{2}\/\d{2}\/\d{4}$/.test(s)) {
    const [dd, mm, yyyy] = s.split("/");
    return `${yyyy}-${mm}-${dd}`;
  }

  const d = new Date(s);
  if (!Number.isNaN(d.getTime())) {
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd}`;
  }

  return null;
}

function normalizeTime(v: any): string | null {
  const s = asString(v);
  if (!s) return null;
  const t = s.length >= 5 ? s.slice(0, 5) : s;
  if (!/^\d{2}:\d{2}$/.test(t)) return null;
  return t;
}

function normalizeStatus(v: any): string {
  const s = safeOneLine(v).toLowerCase();
  if (
    s === "confirmed" ||
    s === "pending" ||
    s === "completed" ||
    s === "cancelled" ||
    s === "waiting_list"
  ) {
    return s;
  }
  return "confirmed";
}

function toNonNegativeInt(v: any): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  if (!Number.isFinite(n)) return null;
  const rounded = Math.round(n);
  return rounded >= 0 ? rounded : null;
}

function parseMeta(v: any): Record<string, any> {
  if (v && typeof v === "object" && !Array.isArray(v)) {
    return { ...(v as Record<string, any>) };
  }
  return {};
}

function getManageTokenFromMeta(meta: any): string {
  const parsed = parseMeta(meta);
  return safeOneLine(
    parsed.customer_manage_token || parsed.public_manage_token || "",
  );
}

function computePax(adults: number | null, children: number | null, paxRaw: any) {
  const paxNum = Number(paxRaw);
  if (Number.isFinite(paxNum) && paxNum > 0) return Math.round(paxNum);

  const a = adults ?? 0;
  const c = children ?? 0;
  const sum = a + c;
  return sum > 0 ? sum : null;
}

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

function parseTimeToMinutes(hhmm: string): number | null {
  const m = /^(\d{2}):(\d{2})$/.exec((hhmm || "").trim());
  if (!m) return null;
  const hh = Number(m[1]);
  const mm = Number(m[2]);
  if (!Number.isFinite(hh) || !Number.isFinite(mm)) return null;
  if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return null;
  return hh * 60 + mm;
}

function weekdayKey(
  dateISO: string,
  timeZone: string,
): { key: keyof OperatingHours; idx: number } | null {
  const d = new Date(`${dateISO}T12:00:00.000Z`);
  if (Number.isNaN(d.getTime())) return null;

  const w = new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    timeZone,
  }).format(d);
  const map: Record<string, { key: keyof OperatingHours; idx: number }> = {
    Sun: { key: "sun", idx: 0 },
    Mon: { key: "mon", idx: 1 },
    Tue: { key: "tue", idx: 2 },
    Wed: { key: "wed", idx: 3 },
    Thu: { key: "thu", idx: 4 },
    Fri: { key: "fri", idx: 5 },
    Sat: { key: "sat", idx: 6 },
  };
  return map[w] || null;
}

function generateSlots(windows: OperatingWindow[], step: number): string[] {
  const out: string[] = [];
  const safeStep = Math.max(5, Math.min(120, Math.trunc(step || 15)));

  for (const w of windows || []) {
    const s = parseTimeToMinutes(w.start);
    const e = parseTimeToMinutes(w.end);
    if (s === null || e === null) continue;
    if (e <= s) continue;

    for (let cur = s; cur < e; cur += safeStep) {
      const hh = String(Math.floor(cur / 60)).padStart(2, "0");
      const mm = String(cur % 60).padStart(2, "0");
      out.push(`${hh}:${mm}`);
    }
  }

  return Array.from(new Set(out)).sort();
}

function capacityForTime(
  windows: OperatingWindow[],
  timeHHMM: string,
  defaultSlotCap: number,
): number {
  const m = parseTimeToMinutes(timeHHMM);
  if (m === null) return defaultSlotCap;

  for (const w of windows || []) {
    const s = parseTimeToMinutes(w.start);
    const e = parseTimeToMinutes(w.end);
    if (s === null || e === null) continue;
    if (e <= s) continue;
    if (m >= s && m < e) {
      const cap = Number(w.cap);
      return Number.isFinite(cap) && cap > 0 ? Math.trunc(cap) : defaultSlotCap;
    }
  }
  return defaultSlotCap;
}

function parseReservationPax(row: any): number {
  const pax = Number(row?.pax);
  if (Number.isFinite(pax) && pax > 0) return Math.round(pax);

  const adults = Number(row?.adults ?? row?.guests_adults ?? 0);
  const children = Number(row?.children ?? row?.guests_children ?? 0);
  const sum =
    (Number.isFinite(adults) ? adults : 0) +
    (Number.isFinite(children) ? children : 0);

  return sum > 0 ? Math.round(sum) : 0;
}

type RestaurantAreaRow = {
  id: string;
  name: string | null;
};

type AreaResolutionResult =
  | {
      ok: true;
      areaId: string;
      areaName: string;
      matchedBy: "id" | "exact_name" | "alias";
    }
  | {
      ok: false;
      code:
        | "area_not_found"
        | "area_ambiguous"
        | "area_invalid"
        | "areas_unavailable";
      message: string;
      candidates?: Array<{ id: string; name: string }>;
      availableAreas?: Array<{ id: string; name: string }>;
    };

function buildAreaAliasMap(rows: RestaurantAreaRow[]) {
  const byAlias = new Map<
    string,
    Array<{ id: string; name: string; strength: "high" | "medium" }>
  >();

  const addAlias = (
    alias: string,
    row: RestaurantAreaRow,
    strength: "high" | "medium",
  ) => {
    const key = compactLookupText(alias);
    if (!key) return;
    const bucket = byAlias.get(key) || [];
    bucket.push({
      id: String(row.id),
      name: String(row.name || "").trim(),
      strength,
    });
    byAlias.set(key, bucket);
  };

  for (const row of rows) {
    const name = String(row.name || "").trim();
    if (!name) continue;

    const normalized = normalizeLookupText(name);
    const compact = compactLookupText(name);
    const tokens = normalized.split(" ").filter(Boolean);

    addAlias(name, row, "high");
    addAlias(normalized, row, "high");
    addAlias(compact, row, "high");

    for (const token of tokens) {
      if (token.length >= 5 && !["area", "zona", "sala"].includes(token)) {
        addAlias(token, row, "medium");
      }
    }

    const fullCompact = compactLookupText(name);

    if (fullCompact.includes("frontebar")) {
      addAlias("fronte bar", row, "high");
      addAlias("frontebar", row, "high");
      addAlias("bar", row, "medium");
    }

    if (fullCompact.includes("areabimbi")) {
      addAlias("area bimbi", row, "high");
      addAlias("bimbi", row, "medium");
      addAlias("bambini", row, "medium");
      addAlias("zona bimbi", row, "medium");
    }

    if (fullCompact.includes("piazzetta")) {
      addAlias("piazzetta", row, "high");
      addAlias("piazza", row, "medium");
    }

    if (fullCompact.includes("ristorante")) {
      addAlias("ristorante", row, "high");
      addAlias("sala", row, "medium");
      addAlias("interno", row, "medium");
    }

    if (fullCompact.includes("chiosco")) addAlias("chiosco", row, "high");
    if (fullCompact.includes("bouvette")) addAlias("bouvette", row, "high");
  }

  return byAlias;
}

async function resolveAreaForRestaurant(args: {
  sb: NonNullable<ReturnType<typeof supabaseAdmin>>;
  restaurantId: string;
  areaInput: string;
}): Promise<AreaResolutionResult> {
  const areaInput = String(args.areaInput || "").trim();
  if (!areaInput) {
    return {
      ok: false,
      code: "area_invalid",
      message: "Area vuota o non valida",
    };
  }

  const { data, error } = await args.sb
    .from("restaurant_areas")
    .select("id, name")
    .eq("restaurant_id", args.restaurantId)
    .order("name");

  if (error) {
    return {
      ok: false,
      code: "areas_unavailable",
      message: error.message || "Errore caricamento aree del ristorante",
    };
  }

  const rows = ((data || []) as RestaurantAreaRow[]).map((row) => ({
    id: String(row.id),
    name: row.name ?? null,
  }));

  const availableAreas = rows.map((row) => ({
    id: row.id,
    name: String(row.name || "").trim(),
  }));

  if (!rows.length) {
    return {
      ok: false,
      code: "areas_unavailable",
      message: "Nessuna area configurata per questo ristorante",
      availableAreas,
    };
  }

  const byId = rows.find((row) => String(row.id) === areaInput);
  if (byId) {
    return {
      ok: true,
      areaId: byId.id,
      areaName: String(byId.name || "").trim(),
      matchedBy: "id",
    };
  }

  const compactRaw = compactLookupText(areaInput);
  const aliasMap = buildAreaAliasMap(rows);
  const exact = aliasMap.get(compactRaw) || [];
  const exactUnique = Array.from(new Map(exact.map((x) => [x.id, x])).values());

  if (exactUnique.length === 1) {
    const winner = exactUnique[0];
    const isHigh = exactUnique.some((x) => x.strength === "high");

    if (!isHigh) {
      return {
        ok: false,
        code: "area_ambiguous",
        message:
          "Area riconosciuta in modo debole. Serve conferma esplicita prima del salvataggio.",
        candidates: exactUnique.map((x) => ({ id: x.id, name: x.name })),
        availableAreas,
      };
    }

    return {
      ok: true,
      areaId: winner.id,
      areaName: winner.name,
      matchedBy: "exact_name",
    };
  }

  if (exactUnique.length > 1) {
    return {
      ok: false,
      code: "area_ambiguous",
      message: "Area ambigua: più corrispondenze possibili per questo ristorante",
      candidates: exactUnique.map((x) => ({ id: x.id, name: x.name })),
      availableAreas,
    };
  }

  const containsMatches = rows.filter((row) => {
    const rowCompact = compactLookupText(row.name || "");
    return (
      compactRaw.length >= 4 &&
      (rowCompact.includes(compactRaw) || compactRaw.includes(rowCompact))
    );
  });

  const containsUnique = Array.from(
    new Map(
      containsMatches.map((row) => [
        row.id,
        { id: row.id, name: String(row.name || "").trim() },
      ]),
    ).values(),
  );

  if (containsUnique.length === 1) {
    return {
      ok: false,
      code: "area_ambiguous",
      message:
        "Area individuata solo per somiglianza. Serve conferma esplicita prima del salvataggio.",
      candidates: containsUnique,
      availableAreas,
    };
  }

  if (containsUnique.length > 1) {
    return {
      ok: false,
      code: "area_ambiguous",
      message: "Area ambigua: più aree simili trovate per questo ristorante",
      candidates: containsUnique,
      availableAreas,
    };
  }

  return {
    ok: false,
    code: "area_not_found",
    message: "Area non valida per questo ristorante",
    availableAreas,
  };
}

async function fetchAreaCapacity(
  sb: NonNullable<ReturnType<typeof supabaseAdmin>>,
  restaurantId: string,
  areaId: string,
): Promise<number | null> {
  try {
    const { data, error } = await sb
      .from("table_occupancy")
      .select("capacity")
      .eq("restaurant_id", restaurantId)
      .eq("area_id", areaId);

    if (error) throw error;
    const sum = (data || []).reduce(
      (acc: number, r: any) => acc + Math.max(0, Number(r?.capacity) || 0),
      0,
    );
    return sum > 0 ? sum : null;
  } catch {
    return null;
  }
}

async function fetchGlobalCapacity(
  sb: NonNullable<ReturnType<typeof supabaseAdmin>>,
  restaurantId: string,
): Promise<number | null> {
  try {
    const { data, error } = await sb
      .from("restaurant_settings")
      .select("global_capacity")
      .eq("restaurant_id", restaurantId)
      .maybeSingle();

    if (!error && data) {
      const gc = Number((data as any).global_capacity);
      if (Number.isFinite(gc) && gc > 0) return Math.trunc(gc);
    }
  } catch {}

  try {
    const { data, error } = await sb
      .from("table_occupancy")
      .select("capacity")
      .eq("restaurant_id", restaurantId);

    if (error) throw error;
    const sum = (data || []).reduce(
      (acc: number, r: any) => acc + Math.max(0, Number(r?.capacity) || 0),
      0,
    );
    return sum > 0 ? sum : null;
  } catch {
    return null;
  }
}

async function fetchReservationRowsForAvailability(args: {
  sb: NonNullable<ReturnType<typeof supabaseAdmin>>;
  restaurantId: string;
  date: string;
  reservationIdToExclude: string;
  areaId?: string | null;
}): Promise<any[]> {
  const { sb, restaurantId, date, reservationIdToExclude, areaId } = args;

  try {
    let q = sb
      .from("reservations")
      .select(
        "id,time,pax,adults,children,guests_adults,guests_children,status,area_id",
      )
      .eq("restaurant_id", restaurantId)
      .eq("date", date)
      .neq("status", "cancelled")
      .neq("status", "canceled")
      .neq("id", reservationIdToExclude);

    if (areaId) q = q.eq("area_id", areaId);

    const { data, error } = await q;
    if (error) throw error;
    return data || [];
  } catch {
    let q2 = sb
      .from("reservations")
      .select(
        "id,time,pax,adults,children,guests_adults,guests_children,status,area",
      )
      .eq("restaurant_id", restaurantId)
      .eq("date", date)
      .neq("status", "cancelled")
      .neq("status", "canceled")
      .neq("id", reservationIdToExclude);

    if (areaId) q2 = q2.eq("area", areaId);

    const { data, error } = await q2;
    if (error) throw error;
    return data || [];
  }
}

async function computeAvailabilityForUpdate(args: {
  sb: NonNullable<ReturnType<typeof supabaseAdmin>>;
  restaurant: any;
  restaurantId: string;
  reservationIdToExclude: string;
  date: string;
  time: string;
  pax: number;
  areaId?: string | null;
}): Promise<{
  ok: boolean;
  closed?: boolean;
  reason?: string;
  alternatives: string[];
}> {
  const {
    sb,
    restaurant,
    restaurantId,
    reservationIdToExclude,
    date,
    time,
    pax,
    areaId,
  } = args;

  const timezone = restaurant?.timezone || "Europe/Rome";
  const wk = weekdayKey(date, timezone);
  if (!wk) {
    return {
      ok: false,
      reason: "Data non valida",
      alternatives: [],
    };
  }

  let isSpecialClosed = false;
try {
  const { data: closure } = await sb
    .from("restaurant_closures")
    .select("date")
    .eq("restaurant_id", restaurantId)
    .eq("date", date)
    .maybeSingle();

  isSpecialClosed = !!closure;
} catch {
  // fallback fail-closed soft: lasciamo false
}

  const closedWeekdays: number[] = Array.isArray(restaurant?.closed_weekdays)
    ? restaurant.closed_weekdays
    : [];
  const isWeeklyClosed = closedWeekdays.includes(wk.idx);

  const op: OperatingHours = (restaurant?.operating_hours as any) || {};
  const windows = Array.isArray(op[wk.key]) ? (op[wk.key] as OperatingWindow[]) : [];

  if (isWeeklyClosed || isSpecialClosed || windows.length === 0) {
    return {
      ok: false,
      closed: true,
      reason: "Locale chiuso per la data selezionata",
      alternatives: [],
    };
  }

  const globalCapacity = (await fetchGlobalCapacity(sb, restaurantId)) ?? 200;
  const defaultSlotCap =
    Number.isFinite(Number(restaurant?.capacity_per_slot)) &&
    Number(restaurant?.capacity_per_slot) > 0
      ? Math.trunc(Number(restaurant.capacity_per_slot))
      : globalCapacity;

  const step =
    Number.isFinite(Number(restaurant?.slot_step_minutes)) &&
    Number(restaurant?.slot_step_minutes) > 0
      ? Math.trunc(Number(restaurant.slot_step_minutes))
      : 15;

  const areaCap = areaId ? await fetchAreaCapacity(sb, restaurantId, areaId) : null;
  const baseCap = areaCap ? Math.min(globalCapacity, areaCap) : globalCapacity;

  const rows = await fetchReservationRowsForAvailability({
    sb,
    restaurantId,
    date,
    reservationIdToExclude,
    areaId,
  });

  const usedByTime: Record<string, number> = {};
  for (const row of rows) {
    const key = safeOneLine(row?.time).slice(0, 5);
    if (!/^\d{2}:\d{2}$/.test(key)) continue;
    usedByTime[key] = (usedByTime[key] || 0) + parseReservationPax(row);
  }

  const targetWindowCap = capacityForTime(windows, time, defaultSlotCap);
  const targetCapacity = Math.min(baseCap, targetWindowCap);
  const targetUsed = usedByTime[time] || 0;
  const targetRemaining = Math.max(0, targetCapacity - targetUsed);

  const times = generateSlots(windows, step);
  const alternatives = times
    .filter((slotTime) => slotTime !== time)
    .filter((slotTime) => {
      const slotWindowCap = capacityForTime(windows, slotTime, defaultSlotCap);
      const slotCapacity = Math.min(baseCap, slotWindowCap);
      const used = usedByTime[slotTime] || 0;
      const remaining = Math.max(0, slotCapacity - used);
      return remaining >= pax;
    })
    .slice(0, 5);

  if (targetRemaining < pax) {
    return {
      ok: false,
      reason:
        "L'orario selezionato non è più disponibile per il numero di persone indicato",
      alternatives,
    };
  }

  return {
    ok: true,
    alternatives,
  };
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ token: string }> },
) {
  try {
    const params = await context.params;
    const token = safeOneLine(params?.token);

    if (!token || !isValidToken(token)) {
      return jsonError("Token non valido", 400);
    }

    const body = await request.json().catch(() => null);
    if (!body) return jsonError("Invalid JSON body", 400);

    const slug = normalizeSlug(
      body?.slug ||
        request.nextUrl.searchParams.get("slug") ||
        request.nextUrl.searchParams.get("restaurant") ||
        "",
    );

    if (!slug) {
      return jsonError("slug mancante", 400);
    }

    const sb = supabaseAdmin();
    if (!sb) {
      return jsonError("supabaseAdmin non disponibile", 500);
    }

    const { data: restaurant, error: restErr } = await sb
      .from("restaurants")
      .select(
        "id, slug, name, public_enabled, timezone, capacity_per_slot, slot_step_minutes, operating_hours, closed_weekdays",
      )
      .eq("slug", slug)
      .maybeSingle();

    if (restErr) {
      return jsonError(restErr.message || "Errore lookup ristorante", 500, {
        code: restErr.code,
      });
    }

    if (!restaurant) {
      return jsonError("Ristorante non trovato", 404);
    }

    if (restaurant.public_enabled === false) {
      return jsonError("Prenotazioni pubbliche disabilitate", 403);
    }

    const restaurantId = safeOneLine(restaurant.id);

    const { data: rows, error: resErr } = await sb
      .from("reservations")
      .select(
        "id, restaurant_id, name, email, phone, date, time, pax, guests_adults, guests_children, adults, children, area, status, special_requests, notes, meta",
      )
      .eq("restaurant_id", restaurantId)
      .order("created_at", { ascending: false });

    if (resErr) {
      return jsonError(resErr.message || "Errore lookup prenotazione", 500, {
        code: resErr.code,
      });
    }

    const match = (rows || []).find((row: any) => {
      const rowToken = getManageTokenFromMeta(row?.meta);
      return rowToken && rowToken === token;
    });

    if (!match) {
      return jsonError("Prenotazione non trovata o link non valido", 404);
    }

    const currentStatus = normalizeStatus(match.status);
    if (currentStatus === "cancelled") {
      return jsonError("La prenotazione è già annullata", 409, {
        code: "already_cancelled",
      });
    }

    const name = asString(body.name);
    const phone = asString(body.phone);
    const email = asString(body.email);
    const date = normalizeDate(body.date);
    const time = normalizeTime(body.time);
    const specialRequests = asString(body.special_requests) || "";
    const notes = asString(body.notes) || "";
    const areaInput = asString(body.area);

    const guestsAdults = toNonNegativeInt(body.guests_adults);
    const guestsChildren = toNonNegativeInt(body.guests_children);
    const pax = computePax(guestsAdults, guestsChildren, body.pax);

    if (!name) return jsonError("name mancante", 400);
    if (!phone) return jsonError("phone mancante", 400);
    if (!date || !isValidDateISO(date)) {
      return jsonError("date non valida (usa YYYY-MM-DD o DD/MM/YYYY)", 400);
    }
    if (!time) return jsonError("time non valida (usa HH:MM)", 400);
    if (!pax) return jsonError("pax non valido", 400);

    if (guestsAdults !== null && guestsChildren !== null) {
      const recomputed = guestsAdults + guestsChildren;
      if (recomputed > 0 && recomputed !== pax) {
        return jsonError("Incoerenza tra pax e somma adulti+bambini", 400, {
          debug: {
            pax,
            guests_adults: guestsAdults,
            guests_children: guestsChildren,
            recomputed,
          },
        });
      }
    }

    let resolvedAreaId: string | null = null;
let areaResolutionMeta: {
  input: string;
  resolved_area_id: string | null;
  resolved_area_name: string | null;
  matched_by: "id" | "exact_name" | "alias" | null;
} | null = null;

if (areaInput) {
  const areaResolved = await resolveAreaForRestaurant({
    sb,
    restaurantId,
    areaInput,
  });

  if (!areaResolved.ok) {
    return jsonError(areaResolved.message, 400, {
      code: areaResolved.code,
      availableAreas: areaResolved.availableAreas ?? [],
      candidates: areaResolved.candidates ?? [],
    });
  }

  resolvedAreaId = areaResolved.areaId;
  areaResolutionMeta = {
    input: areaInput,
    resolved_area_id: areaResolved.areaId,
    resolved_area_name: areaResolved.areaName,
    matched_by: areaResolved.matchedBy,
  };
}

    const availabilityCheck = await computeAvailabilityForUpdate({
      sb,
      restaurant,
      restaurantId,
      reservationIdToExclude: safeOneLine(match.id),
      date,
      time,
      pax,
      areaId: resolvedAreaId,
    });

    if (!availabilityCheck.ok) {
      return jsonError(
        availabilityCheck.reason || "Disponibilità non valida",
        409,
        {
          code: availabilityCheck.closed
            ? "restaurant_closed"
            : "slot_unavailable",
          alternatives: availabilityCheck.alternatives,
        },
      );
    }

    const existingMeta = parseMeta(match.meta);
    const nextMeta = {
      ...existingMeta,
      customer_manage_last_action: "update",
      customer_manage_last_action_at: new Date().toISOString(),
      customer_updated_via: "public_manage_link",
      area_resolution: areaResolutionMeta,
    };

    const updatePayload: any = {
      name,
      email: email ?? null,
      phone,
      date,
      time,
      pax,
      guests_adults: guestsAdults,
      guests_children: guestsChildren,
      area: resolvedAreaId ?? null,
      special_requests: specialRequests,
      notes,
      source: "public_manage_update",
      meta: nextMeta,
    };

    const { data: updated, error: updErr } = await sb
      .from("reservations")
      .update(updatePayload)
      .eq("id", match.id)
      .eq("restaurant_id", restaurantId)
      .select(
        "id, restaurant_id, name, email, phone, date, time, pax, guests_adults, guests_children, area, status, special_requests, notes, meta",
      )
      .single();

    if (updErr) {
      return jsonError(
        updErr.message || "Errore aggiornamento prenotazione",
        500,
        {
          code: updErr.code,
        },
      );
    }

    return NextResponse.json(
      {
        ok: true,
        reservation: {
          id: safeOneLine(updated.id),
          restaurant_id: safeOneLine(updated.restaurant_id),
          name: safeOneLine(updated.name),
          email: asString(updated.email),
          phone: safeOneLine(updated.phone),
          date: safeOneLine(updated.date),
          time: safeOneLine(updated.time).slice(0, 5),
          pax: Number(updated.pax) || pax,
          guests_adults: Number(updated.guests_adults) || 0,
          guests_children: Number(updated.guests_children) || 0,
          area: asString(updated.area),
          area_display:
  safeOneLine(
    parseMeta(updated.meta)?.area_resolution?.resolved_area_name || "",
  ) || safeOneLine(areaResolutionMeta?.resolved_area_name || ""),
          status: normalizeStatus(updated.status),
          special_requests: asString(updated.special_requests),
          notes: asString(updated.notes),
        },
        alternatives: availabilityCheck.alternatives,
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store, max-age=0",
        },
      },
    );
  } catch (err: any) {
    console.error(
      "POST /api/public/reservations/manage/[token]/update error:",
      err,
    );
    return jsonError(err?.message || "Server error", 500);
  }
}