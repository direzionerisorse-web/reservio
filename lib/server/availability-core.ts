// lib/server/availability-core.ts
import type {
  OperatingHours,
  OperatingWindow,
  PublicRestaurantContext,
} from "./restaurant-context";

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

export function normalizeTimeKey(t: any): string | null {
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
    for (let cur = s; cur < e; cur += safeStep) out.push(minutesToHHMM(cur));
  }

  return Array.from(new Set(out)).sort();
}

function capacityForTime(
  windows: OperatingWindow[],
  timeHHMM: string,
  fallbackCap: number,
): number {
  const m = parseTimeToMinutes(timeHHMM);
  if (m === null) return fallbackCap;

  for (const w of windows || []) {
    const s = parseTimeToMinutes(w.start);
    const e = parseTimeToMinutes(w.end);
    if (s === null || e === null) continue;
    if (e <= s) continue;
    if (m >= s && m < e) {
      const cap = safeInt(w.cap, 0);
      return cap > 0 ? cap : fallbackCap;
    }
  }
  return fallbackCap;
}

function parsePaxValue(x: any): number {
  if (x === null || x === undefined) return 0;
  if (typeof x === "number" && Number.isFinite(x))
    return Math.max(0, Math.trunc(x));
  const s = String(x).trim();
  if (!s) return 0;

  // supporto "3+5"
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
  } catch {
    return null;
  }
}

type AvailabilityResult = {
  ok: true;
  date: string;
  closed: boolean;
  restaurant: {
    slug: string;
    timezone: string;
    default_language: string;
    global_capacity: number;
    capacity_per_slot: number;
    slot_step_minutes: number;
  };
  global: { capacity: number; used: number; remaining: number };
  slots: Array<{
    time: string;
    capacity: number;
    used: number;
    remaining: number;
  }>;
};

export async function computeAvailability(
  sb: any,
  ctx: PublicRestaurantContext,
  date: string,
  areaId?: string,
): Promise<AvailabilityResult> {
  const wk = weekdayKey(date, ctx.timezone);
  if (!wk) {
    return {
      ok: true,
      date,
      closed: true,
      restaurant: {
        slug: ctx.slug,
        timezone: ctx.timezone,
        default_language: ctx.default_language,
        global_capacity: ctx.global_capacity,
        capacity_per_slot: ctx.capacity_per_slot,
        slot_step_minutes: ctx.slot_step_minutes,
      },
      global: {
        capacity: ctx.global_capacity,
        used: 0,
        remaining: ctx.global_capacity,
      },
      slots: [],
    };
  }

  // chiusura speciale
  const { data: closure, error: cErr } = await sb
    .from("restaurant_closures")
    .select("date")
    .eq("restaurant_id", ctx.id)
    .eq("date", date)
    .maybeSingle();

  if (cErr) throw cErr;

  const isWeeklyClosed = (ctx.closed_weekdays || []).includes(wk.idx);
  const isSpecialClosed = !!closure;

  const op: OperatingHours = (ctx.operating_hours as any) || {};
  const windows = Array.isArray(op[wk.key])
    ? (op[wk.key] as OperatingWindow[])
    : [];

  const closed = isWeeklyClosed || isSpecialClosed || windows.length === 0;
  if (closed) {
    return {
      ok: true,
      date,
      closed: true,
      restaurant: {
        slug: ctx.slug,
        timezone: ctx.timezone,
        default_language: ctx.default_language,
        global_capacity: ctx.global_capacity,
        capacity_per_slot: ctx.capacity_per_slot,
        slot_step_minutes: ctx.slot_step_minutes,
      },
      global: {
        capacity: ctx.global_capacity,
        used: 0,
        remaining: ctx.global_capacity,
      },
      slots: [],
    };
  }

  // Global = settings.global_capacity (sempre)
  const globalCap = Math.max(1, safeInt(ctx.global_capacity, 240));

  // Slot default = restaurants.capacity_per_slot (ma non può superare il global)
  const slotDefaultCap = Math.min(
    Math.max(1, safeInt(ctx.capacity_per_slot, 200)),
    globalCap,
  );
  const step = Math.max(5, Math.min(120, safeInt(ctx.slot_step_minutes, 15)));

  // Area cap (opzionale): limita solo la parte slot-area (ma global resta globale)
  const areaCap = areaId ? await fetchAreaCapacity(sb, ctx.id, areaId) : null;
  const slotBaseCap = areaCap
    ? Math.min(slotDefaultCap, areaCap)
    : slotDefaultCap;

  const times = generateSlots(windows, step);

  // Query globale (per global used)
  const { data: rowsGlobal, error: gErr } = await sb
    .from("reservations")
    .select("time,pax,adults,children,guests_adults,guests_children,status")
    .eq("restaurant_id", ctx.id)
    .eq("date", date)
    .neq("status", "cancelled")
    .neq("status", "canceled");

  if (gErr) throw gErr;

  const usedByTimeGlobal: Record<string, number> = {};
  let usedTotal = 0;

  for (const x of rowsGlobal || []) {
    const t = normalizeTimeKey((x as any).time);
    if (!t) continue;
    const paxValue = (x as any).pax;
    const a = (x as any).adults ?? (x as any).guests_adults ?? 0;
    const c = (x as any).children ?? (x as any).guests_children ?? 0;
    const pax =
      paxValue !== null && paxValue !== undefined
        ? parsePaxValue(paxValue)
        : safeInt(a, 0) + safeInt(c, 0);
    const add = Math.max(0, safeInt(pax, 0));
    usedTotal += add;
    usedByTimeGlobal[t] = (usedByTimeGlobal[t] || 0) + add;
  }

  // Query area (solo per usedByTime quando areaId è passato)
  let usedByTimeArea: Record<string, number> | null = null;
  if (areaId) {
    try {
      const { data: rowsArea, error: aErr } = await sb
        .from("reservations")
        .select(
          "time,pax,adults,children,guests_adults,guests_children,status,area_id",
        )
        .eq("restaurant_id", ctx.id)
        .eq("date", date)
        .eq("area_id", areaId)
        .neq("status", "cancelled")
        .neq("status", "canceled");

      if (aErr) throw aErr;

      usedByTimeArea = {};
      for (const x of rowsArea || []) {
        const t = normalizeTimeKey((x as any).time);
        if (!t) continue;
        const paxValue = (x as any).pax;
        const a = (x as any).adults ?? (x as any).guests_adults ?? 0;
        const c = (x as any).children ?? (x as any).guests_children ?? 0;
        const pax =
          paxValue !== null && paxValue !== undefined
            ? parsePaxValue(paxValue)
            : safeInt(a, 0) + safeInt(c, 0);
        usedByTimeArea[t] =
          (usedByTimeArea[t] || 0) + Math.max(0, safeInt(pax, 0));
      }
    } catch {
      usedByTimeArea = null;
    }
  }

  const globalRemaining = Math.max(0, globalCap - usedTotal);

  const slots = times.map((time) => {
    const winCap = capacityForTime(windows, time, slotBaseCap);
    const slotCap = Math.min(slotBaseCap, winCap);

    const used =
      (usedByTimeArea ? usedByTimeArea[time] : usedByTimeGlobal[time]) || 0;
    const remainingSlot = Math.max(0, slotCap - used);

    // 🔥 regola d’oro: il totale vince sempre
    const remaining = Math.max(0, Math.min(remainingSlot, globalRemaining));

    return { time, capacity: slotCap, used, remaining };
  });

  return {
    ok: true,
    date,
    closed: false,
    restaurant: {
      slug: ctx.slug,
      timezone: ctx.timezone,
      default_language: ctx.default_language,
      global_capacity: globalCap,
      capacity_per_slot: slotDefaultCap,
      slot_step_minutes: step,
    },
    global: {
      capacity: globalCap,
      used: usedTotal,
      remaining: globalRemaining,
    },
    slots,
  };
}
