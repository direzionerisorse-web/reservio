import { NextRequest, NextResponse } from "next/server";

import {
  getCurrentMobileAdminContext,
  isMobileAdminAccessError,
} from "@/lib/mobile/mobile-admin-context.server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

const TIME_STEP_MIN = 15;
const OVERBOOKING_TOLERANCE = 10;

type TimeSlotRow = {
  id: string;
  start_time: string | null;
  end_time: string | null;
  max_capacity: number | null;
  day_of_week: unknown;
};

type AreaRow = {
  id: string;
  name: string | null;
  max_tables: number | null;
};

type SettingsRow = {
  global_capacity?: number | null;
  lunch_start_time?: string | null;
  lunch_end_time?: string | null;
  evening_start_time?: string | null;
  evening_end_time?: string | null;
};

type ReservationRow = {
  time: string | null;
  pax: number | null;
};

type EventInquiryRow = {
  preferred_time: string | null;
  adults: number | null;
  children: number | null;
  guests_total: number | null;
  status: string | null;
};

type EventMenuRow = {
  id: string;
  name: string | null;
  target: string | null;
  adult_price: number | string | null;
  child_price: number | string | null;
  notes: string | null;
  items: unknown;
};

function safeText(value: unknown, max = 240) {
  return String(value ?? "").trim().slice(0, max);
}

function safeNumber(value: unknown, fallback = 0) {
  const raw = safeText(value).replace(",", ".");
  const n = Number(raw);
  return Number.isFinite(n) ? n : fallback;
}

function hhmm(value: unknown) {
  const clean = safeText(value, 16);
  if (!clean) return "";
  return clean.length >= 5 ? clean.slice(0, 5) : clean;
}

function parseTimeToMin(value: string) {
  const clean = safeText(value, 8);
  const [hours, minutes] = clean.split(":").map((part) => Number(part));
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return 0;
  return hours * 60 + minutes;
}

function stripAccents(value: string) {
  try {
    return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  } catch {
    return value;
  }
}

function dayVariantsForDate(dateStr: string) {
  const d = new Date(`${dateStr}T12:00:00.000Z`);
  const dayNum = d.getDay();
  const it = [
    "domenica",
    "lunedi",
    "martedi",
    "mercoledi",
    "giovedi",
    "venerdi",
    "sabato",
  ];
  const en = [
    "sunday",
    "monday",
    "tuesday",
    "wednesday",
    "thursday",
    "friday",
    "saturday",
  ];
  const variants = new Set<string>([
    String(dayNum),
    it[dayNum],
    en[dayNum],
    stripAccents(it[dayNum]),
    stripAccents(en[dayNum]),
    it[dayNum].slice(0, 3),
    en[dayNum].slice(0, 3),
  ]);

  return { dayNum, variants };
}

function slotMatchesDay(slot: TimeSlotRow, dayNum: number, variants: Set<string>) {
  const raw = slot.day_of_week;
  if (typeof raw === "number" && Number.isFinite(raw)) return raw === dayNum;

  const clean = safeText(raw, 40);
  if (!clean) return false;

  const numeric = Number(clean);
  if (Number.isFinite(numeric) && String(numeric) === String(dayNum)) return true;

  const lower = clean.toLowerCase();
  const normalized = stripAccents(lower);
  return variants.has(clean) || variants.has(lower) || variants.has(normalized);
}

function isTimeWithinSlot(timeHHMM: string, slot: TimeSlotRow) {
  const t = parseTimeToMin(timeHHMM);
  const s = parseTimeToMin(hhmm(slot.start_time));
  const e = parseTimeToMin(hhmm(slot.end_time));
  return t >= s && t < e;
}

function generateTimeGrid(startHHMM: string, endHHMM: string) {
  const start = parseTimeToMin(startHHMM);
  const end = parseTimeToMin(endHHMM);
  if (!startHHMM || !endHHMM || start <= 0 || end <= 0 || end <= start) {
    return [];
  }

  const out: string[] = [];
  for (let cur = start; cur < end; cur += TIME_STEP_MIN) {
    const h = Math.floor(cur / 60);
    const m = cur % 60;
    out.push(`${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`);
  }
  return out;
}

function trafficLabel(available: number, capacity: number) {
  if (available <= 0) return "Pieno";
  const cap = Math.max(1, Number(capacity) || 1);
  const ratio = available / cap;
  if (ratio < 0.2) return "Quasi pieno";
  return "Disponibile";
}

function normalizeSlot(row: TimeSlotRow): TimeSlotRow {
  return {
    id: String(row.id),
    start_time: hhmm(row.start_time),
    end_time: hhmm(row.end_time),
    max_capacity: safeNumber(row.max_capacity, 0),
    day_of_week: row.day_of_week,
  };
}

function normalizeMenuItems(value: unknown) {
  if (Array.isArray(value)) {
    return value
      .map((item) => safeText(item, 180))
      .filter(Boolean)
      .slice(0, 20);
  }
  if (typeof value === "string") {
    return value
      .split(/\r?\n/)
      .map((item) => safeText(item, 180))
      .filter(Boolean)
      .slice(0, 20);
  }
  return [];
}

function eventGuests(row: EventInquiryRow) {
  const total = safeNumber(row.guests_total, 0);
  if (total > 0) return total;
  return Math.max(0, safeNumber(row.adults, 0) + safeNumber(row.children, 0));
}

export async function GET(req: NextRequest) {
  try {
    const context = await getCurrentMobileAdminContext();
    const admin = supabaseAdmin();
    if (!admin) {
      return NextResponse.json(
        { ok: false, error: "Dati evento non disponibili." },
        { status: 500 },
      );
    }

    const date = safeText(req.nextUrl.searchParams.get("date"), 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return NextResponse.json(
        { ok: false, error: "Data evento non valida." },
        { status: 400 },
      );
    }

    const [
      areaResponse,
      settingsResponse,
      slotResponse,
      reservationsResponse,
      eventsResponse,
      menusResponse,
    ] = await Promise.all([
      admin
        .from("restaurant_areas")
        .select("id,name,max_tables")
        .eq("restaurant_id", context.restaurantId)
        .order("name", { ascending: true }),
      admin
        .from("restaurant_settings")
        .select(
          "global_capacity,lunch_start_time,lunch_end_time,evening_start_time,evening_end_time",
        )
        .eq("restaurant_id", context.restaurantId)
        .maybeSingle(),
      admin
        .from("time_slots")
        .select("id,start_time,end_time,max_capacity,day_of_week")
        .eq("restaurant_id", context.restaurantId)
        .order("start_time", { ascending: true }),
      admin
        .from("reservations")
        .select("time,pax")
        .eq("restaurant_id", context.restaurantId)
        .eq("date", date)
        .eq("status", "confirmed"),
      admin
        .from("event_inquiries")
        .select("preferred_time,adults,children,guests_total,status")
        .eq("restaurant_id", context.restaurantId)
        .eq("preferred_date", date),
      admin
        .from("restaurant_event_menus")
        .select("id,name,target,adult_price,child_price,notes,items")
        .eq("restaurant_id", context.restaurantId)
        .eq("status", "active")
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: true }),
    ]);

    for (const response of [
      areaResponse,
      slotResponse,
      reservationsResponse,
      eventsResponse,
      menusResponse,
    ]) {
      if (response.error) throw response.error;
    }

    const areas = ((areaResponse.data ?? []) as AreaRow[]).map((area) => ({
      id: String(area.id),
      name: safeText(area.name, 80) || "Area",
      maxTables: Math.max(0, Math.round(safeNumber(area.max_tables, 0))),
    }));

    const settingsSource = (settingsResponse.data ?? {}) as SettingsRow;
    const settings = {
      globalCapacity: safeNumber(settingsSource.global_capacity, 200) || 200,
      lunchStart: hhmm(settingsSource.lunch_start_time || "11:00") || "11:00",
      lunchEnd: hhmm(settingsSource.lunch_end_time || "15:00") || "15:00",
      eveningStart:
        hhmm(settingsSource.evening_start_time || "19:00") || "19:00",
      eveningEnd: hhmm(settingsSource.evening_end_time || "23:00") || "23:00",
    };

    const { dayNum, variants } = dayVariantsForDate(date);
    const timeSlots = ((slotResponse.data ?? []) as TimeSlotRow[])
      .map(normalizeSlot)
      .filter((slot) => slotMatchesDay(slot, dayNum, variants));

    const reservations = (reservationsResponse.data ?? []) as ReservationRow[];
    const events = ((eventsResponse.data ?? []) as EventInquiryRow[]).filter(
      (row) =>
        !["cancelled", "canceled", "closed"].includes(
          safeText(row.status, 40).toLowerCase(),
        ),
    );
    const totalBookedGlobal =
      reservations.reduce((sum, row) => sum + safeNumber(row.pax, 0), 0) +
      events.reduce((sum, row) => sum + eventGuests(row), 0);

    const bookedBySlotKey = new Map<string, number>();
    for (const slot of timeSlots) {
      const key = `${hhmm(slot.start_time)}-${hhmm(slot.end_time)}`;
      const reservationBooked = reservations
        .filter((reservation) => {
          const time = hhmm(reservation.time);
          return time && isTimeWithinSlot(time, slot);
        })
        .reduce((sum, row) => sum + safeNumber(row.pax, 0), 0);
      const eventBooked = events
        .filter((event) => {
          const time = hhmm(event.preferred_time);
          return time && isTimeWithinSlot(time, slot);
        })
        .reduce((sum, row) => sum + eventGuests(row), 0);
      bookedBySlotKey.set(key, reservationBooked + eventBooked);
    }

    const globalCap = settings.globalCapacity;
    const globalEffectiveCap = globalCap + OVERBOOKING_TOLERANCE;
    const globalAvailable = Math.max(0, globalEffectiveCap - totalBookedGlobal);
    const fallbackTimes = [
      ...generateTimeGrid(settings.lunchStart, settings.lunchEnd),
      ...generateTimeGrid(settings.eveningStart, settings.eveningEnd),
    ];
    const optionTimes = timeSlots.length
      ? Array.from(
          new Set(timeSlots.map((slot) => hhmm(slot.start_time)).filter(Boolean)),
        ).sort()
      : Array.from(new Set(fallbackTimes)).sort();

    const timeOptions = optionTimes.map((time) => {
      const covering = timeSlots.filter((slot) => isTimeWithinSlot(time, slot));
      let effectiveCapacity = globalEffectiveCap;
      let effectiveAvailable = globalAvailable;

      for (const slot of covering) {
        const start = hhmm(slot.start_time);
        const end = hhmm(slot.end_time);
        const key = `${start}-${end}`;
        const slotCapRaw = safeNumber(slot.max_capacity, 0);
        const slotCap =
          (slotCapRaw > 0 ? slotCapRaw : globalCap) + OVERBOOKING_TOLERANCE;
        const bookedInSlot = bookedBySlotKey.get(key) || 0;
        const slotAvailable = slotCap - bookedInSlot;
        const moreRestrictive =
          slotAvailable < effectiveAvailable ||
          (slotAvailable === effectiveAvailable && slotCap < effectiveCapacity);

        if (moreRestrictive) {
          effectiveAvailable = slotAvailable;
          effectiveCapacity = slotCap;
        }
      }

      if (
        globalAvailable < effectiveAvailable ||
        (globalAvailable === effectiveAvailable &&
          globalEffectiveCap < effectiveCapacity)
      ) {
        effectiveAvailable = globalAvailable;
        effectiveCapacity = globalEffectiveCap;
      }

      return {
        time,
        label: parseTimeToMin(time) < 18 * 60 ? "Pranzo" : "Cena",
        available: Math.max(0, effectiveAvailable),
        capacity: Math.max(0, effectiveCapacity),
        booked: Math.max(
          0,
          effectiveCapacity - Math.max(0, effectiveAvailable),
        ),
        disabled: effectiveAvailable <= 0,
        tone: trafficLabel(effectiveAvailable, effectiveCapacity),
      };
    });

    const menus = ((menusResponse.data ?? []) as EventMenuRow[]).map((menu) => ({
      id: String(menu.id),
      name: safeText(menu.name, 140) || "Menu evento",
      target: safeText(menu.target, 180),
      adultPrice: Math.max(0, safeNumber(menu.adult_price, 0)),
      childPrice: Math.max(0, safeNumber(menu.child_price, 0)),
      notes: safeText(menu.notes, 500),
      items: normalizeMenuItems(menu.items),
    }));

    return NextResponse.json(
      {
        ok: true,
        date,
        areas,
        timeOptions,
        menus,
        warning: timeSlots.length
          ? ""
          : "Nessuno slot configurato per questo giorno: uso le fasce del ristorante.",
      },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (error) {
    if (isMobileAdminAccessError(error)) {
      return NextResponse.json(
        { ok: false, error: error.message },
        { status: error.status },
      );
    }

    console.error("mobile event draft route error", error);
    return NextResponse.json(
      { ok: false, error: "Dati evento non disponibili." },
      { status: 500 },
    );
  }
}
