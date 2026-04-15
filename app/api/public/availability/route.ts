import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export const dynamic = "force-dynamic";

type OperatingWindow = { start: string; end: string; cap?: number | null };
type OperatingHours = Partial<
  Record<
    "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun",
    OperatingWindow[]
  >
>;

function safeInt(v: any, fallback: number) {
  const n = Number(v);
  return Number.isFinite(n) ? Math.trunc(n) : fallback;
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

function minutesToHHMM(min: number): string {
  const hh = String(Math.floor(min / 60)).padStart(2, "0");
  const mm = String(min % 60).padStart(2, "0");
  return `${hh}:${mm}`;
}

function normalizeTimeKey(t: any): string | null {
  const s = String(t || "").trim();
  if (!s) return null;
  if (/^\d{2}:\d{2}$/.test(s)) return s;
  if (/^\d{2}:\d{2}:\d{2}$/.test(s)) return s.slice(0, 5);
  return null;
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
      out.push(minutesToHHMM(cur));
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
      const cap = safeInt(w.cap, 0);
      return cap > 0 ? cap : defaultSlotCap;
    }
  }
  return defaultSlotCap;
}

function parsePaxValue(x: any): number {
  if (x === null || x === undefined) return 0;
  if (typeof x === "number" && Number.isFinite(x))
    return Math.max(0, Math.trunc(x));
  const s = String(x).trim();
  if (!s) return 0;
  if (/^\d+(\s*\+\s*\d+)+$/.test(s)) {
    return s
      .split("+")
      .map((p) => safeInt(p, 0))
      .reduce((a, b) => a + b, 0);
  }
  return Math.max(0, safeInt(s, 0));
}

async function fetchAreaCapacity(
  sb: any,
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
      (acc: number, r: any) => acc + safeInt(r?.capacity, 0),
      0,
    );
    return sum > 0 ? sum : null;
  } catch (_e) {
    console.warn("⚠️ availability: area capacity skipped (non bloccante):", _e);
    return null;
  }
}

async function fetchGlobalCapacity(
  sb: any,
  restaurantId: string,
): Promise<number | null> {
  try {
    const { data, error } = await sb
      .from("restaurant_settings")
      .select("global_capacity")
      .eq("restaurant_id", restaurantId)
      .maybeSingle();

    if (!error && data) {
      const gc = safeInt((data as any).global_capacity, 0);
      if (gc > 0) return gc;
    }
  } catch {}

  try {
    const { data, error } = await sb
      .from("table_occupancy")
      .select("capacity")
      .eq("restaurant_id", restaurantId);
    if (error) throw error;
    const sum = (data || []).reduce(
      (acc: number, r: any) => acc + safeInt(r?.capacity, 0),
      0,
    );
    return sum > 0 ? sum : null;
  } catch {
    return null;
  }
}

export async function GET(req: Request) {
  try {
    const sb = supabaseAdmin();
    if (!sb) {
      return NextResponse.json(
        { ok: false, error: "Missing SUPABASE env" },
        { status: 500 },
      );
    }

    const { searchParams } = new URL(req.url);
    const slug = (searchParams.get("slug") || "").trim().toLowerCase();
    const date = (searchParams.get("date") || "").trim();
    const areaId = (searchParams.get("area_id") || "").trim();
    const excludeReservationId =
      (searchParams.get("exclude_reservation_id") || "").trim();

    if (!slug || !date) {
      return NextResponse.json(
        { ok: false, error: "Missing slug/date" },
        { status: 400 },
      );
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return NextResponse.json(
        { ok: false, error: "Invalid date format" },
        { status: 400 },
      );
    }

    const { data: r, error: rErr } = await sb
      .from("restaurants")
      .select(
        "id, slug, public_enabled, timezone, default_language, capacity_per_slot, slot_step_minutes, operating_hours, closed_weekdays",
      )
      .eq("slug", slug)
      .maybeSingle();

    if (rErr) throw rErr;
    if (!r || !r.public_enabled) {
      return NextResponse.json(
        { ok: false, error: "Restaurant not found / not public" },
        { status: 404 },
      );
    }

    const timezone = r.timezone || "Europe/Rome";
    const wk = weekdayKey(date, timezone);
    if (!wk) {
      return NextResponse.json(
        { ok: false, error: "Invalid date" },
        { status: 400 },
      );
    }

    const { data: closure, error: cErr } = await sb
      .from("restaurant_closures")
      .select("date")
      .eq("restaurant_id", r.id)
      .eq("date", date)
      .maybeSingle();
    if (cErr) throw cErr;

    const closedWeekdays: number[] = Array.isArray(r.closed_weekdays)
      ? r.closed_weekdays
      : [];
    const isWeeklyClosed = closedWeekdays.includes(wk.idx);
    const isSpecialClosed = !!closure;

    const op: OperatingHours = (r.operating_hours as any) || {};
    const windows = Array.isArray(op[wk.key])
      ? (op[wk.key] as OperatingWindow[])
      : [];

    const closed = isWeeklyClosed || isSpecialClosed || windows.length === 0;
    if (closed) {
      const globalCapacity = (await fetchGlobalCapacity(sb, r.id)) ?? 200;
      const defaultSlotCap = Number.isFinite(r.capacity_per_slot)
        ? r.capacity_per_slot
        : globalCapacity;
      const step = Number.isFinite(r.slot_step_minutes)
        ? r.slot_step_minutes
        : 15;

      return NextResponse.json(
        {
          ok: true,
          restaurant: {
            slug: r.slug,
            timezone,
            default_language: r.default_language,
            global_capacity: globalCapacity,
            capacity_per_slot: defaultSlotCap,
            slot_step_minutes: step,
          },
          date,
          closed: true,
          slots: [],
        },
        { status: 200, headers: { "cache-control": "no-store" } },
      );
    }

    const globalCapacity = (await fetchGlobalCapacity(sb, r.id)) ?? 200;
    const defaultSlotCap = Number.isFinite(r.capacity_per_slot)
      ? r.capacity_per_slot
      : globalCapacity;
    const step = Number.isFinite(r.slot_step_minutes)
      ? r.slot_step_minutes
      : 15;

    const areaCap = areaId ? await fetchAreaCapacity(sb, r.id, areaId) : null;
    const baseCap = areaCap ? Math.min(globalCapacity, areaCap) : globalCapacity;

    const times = generateSlots(windows, step);

    let rows: any[] = [];
    try {
      let q = sb
        .from("reservations")
        .select(
          "id,time,pax,adults,children,guests_adults,guests_children,status,area_id",
        )
        .eq("restaurant_id", r.id)
        .eq("date", date)
        .neq("status", "cancelled")
        .neq("status", "canceled");

      if (excludeReservationId) q = q.neq("id", excludeReservationId);
      if (areaId) q = q.eq("area_id", areaId);

      const { data, error } = await q;
      if (error) throw error;
      rows = data || [];
    } catch (_e: any) {
      let q2 = sb
        .from("reservations")
        .select(
          "id,time,pax,adults,children,guests_adults,guests_children,status,area",
        )
        .eq("restaurant_id", r.id)
        .eq("date", date)
        .neq("status", "cancelled")
        .neq("status", "canceled");

      if (excludeReservationId) q2 = q2.neq("id", excludeReservationId);
      if (areaId) q2 = q2.eq("area", areaId);

      const { data, error } = await q2;
      if (error) throw error;
      rows = data || [];
    }

    const usedByTime: Record<string, number> = {};
    for (const x of rows || []) {
      const t = normalizeTimeKey((x as any).time);
      if (!t) continue;

      const paxValue = (x as any).pax;
      const a = (x as any).adults ?? (x as any).guests_adults ?? 0;
      const c = (x as any).children ?? (x as any).guests_children ?? 0;
      const pax =
        paxValue !== null && paxValue !== undefined
          ? parsePaxValue(paxValue)
          : safeInt(a, 0) + safeInt(c, 0);

      usedByTime[t] = (usedByTime[t] || 0) + safeInt(pax, 0);
    }

    const slots = times.map((time) => {
      const windowCap = capacityForTime(windows, time, defaultSlotCap);
      const capacity = Math.min(baseCap, windowCap);

      const used = usedByTime[time] || 0;
      const remaining = Math.max(0, capacity - used);
      return { time, remaining, capacity };
    });

    return NextResponse.json(
      {
        ok: true,
        restaurant: {
          slug: r.slug,
          timezone,
          default_language: r.default_language,
          global_capacity: globalCapacity,
          capacity_per_slot: defaultSlotCap,
          slot_step_minutes: step,
          base_capacity: baseCap,
        },
        date,
        closed: false,
        slots,
      },
      { status: 200, headers: { "cache-control": "no-store" } },
    );
  } catch (err: any) {
    console.error(err);
    return NextResponse.json(
      { ok: false, error: err?.message || "Server error" },
      { status: 500 },
    );
  }
}