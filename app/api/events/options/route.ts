import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/supabase/database.types";
import { supabaseServer } from "@/lib/supabase/server";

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

type RestaurantMemberRow = {
  restaurant_id: string;
  role: string | null;
};

class EventsOptionsAccessError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "EventsOptionsAccessError";
    this.status = status;
  }
}

function safeText(value: unknown, max = 240) {
  return String(value ?? "").trim().slice(0, Math.max(0, max));
}

function safeNumber(value: unknown, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function safeRole(value: unknown) {
  return String(value ?? "").trim().toLowerCase();
}

function canReadEvents(role: unknown) {
  return ["owner", "admin", "manager", "staff"].includes(safeRole(role));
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

function isMissingMaxCapacityColumn(error: unknown) {
  if (!error || typeof error !== "object") return false;
  const candidate = error as { code?: unknown; message?: unknown };
  const message = String(candidate.message ?? "").toLowerCase();
  return (
    String(candidate.code ?? "") === "42703" &&
    message.includes("max_capacity")
  );
}

async function fetchTimeSlots(admin: any, restaurantId: string) {
  const withCapacity = await admin
    .from("time_slots")
    .select("id,start_time,end_time,max_capacity,day_of_week")
    .eq("restaurant_id", restaurantId)
    .order("start_time", { ascending: true });

  if (!withCapacity.error) {
    return {
      data: (withCapacity.data ?? []) as TimeSlotRow[],
      error: null,
    };
  }

  // Installazioni precedenti possono avere time_slots senza max_capacity.
  // In quel caso usiamo la capienza globale invece di bloccare il preventivo.
  if (!isMissingMaxCapacityColumn(withCapacity.error)) {
    return { data: [] as TimeSlotRow[], error: withCapacity.error };
  }

  const legacy = await admin
    .from("time_slots")
    .select("id,start_time,end_time,day_of_week")
    .eq("restaurant_id", restaurantId)
    .order("start_time", { ascending: true });

  return {
    data: ((legacy.data ?? []) as Omit<TimeSlotRow, "max_capacity">[]).map(
      (slot) => ({ ...slot, max_capacity: null }),
    ),
    error: legacy.error,
  };
}

function makeSupabaseAdmin() {
  const url =
    process.env.SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    "";
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_SERVICE_ROLE ||
    "";

  if (!url || !key) throw new Error("Eventi non disponibili.");

  return createClient<Database>(url, key, {
    auth: { persistSession: false },
    global: { headers: { "X-Client-Info": "wepax-events-options" } },
  });
}

async function getCurrentEventsContext() {
  const supabase = await supabaseServer();
  if (!supabase) {
    throw new EventsOptionsAccessError(500, "Accesso al ristorante non disponibile.");
  }

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user?.id) {
    throw new EventsOptionsAccessError(401, "Sessione non valida.");
  }

  const admin = makeSupabaseAdmin();
  const { data: settings } = await admin
    .from("user_settings")
    .select("active_restaurant_id")
    .eq("auth_user_id", user.id)
    .maybeSingle();

  const activeRestaurantId =
    typeof settings?.active_restaurant_id === "string"
      ? settings.active_restaurant_id
      : null;

  const { data: memberships, error: membershipError } = await admin
    .from("restaurant_members")
    .select("restaurant_id,role")
    .or(`auth_user_id.eq.${user.id},user_id.eq.${user.id}`)
    .order("created_at", { ascending: true })
    .limit(10);

  if (membershipError) {
    throw new EventsOptionsAccessError(403, "Accesso al ristorante non verificato.");
  }

  const rows = ((memberships ?? []) as RestaurantMemberRow[]).filter((row) =>
    canReadEvents(row.role),
  );

  const selected = activeRestaurantId
    ? rows.find((row) => row.restaurant_id === activeRestaurantId)
    : rows.length === 1
      ? rows[0]
      : null;

  if (!selected) {
    throw new EventsOptionsAccessError(
      409,
      "Seleziona un ristorante prima di lavorare sugli eventi.",
    );
  }

  return { admin, restaurantId: selected.restaurant_id };
}

export async function GET(req: NextRequest) {
  try {
    const { admin, restaurantId } = await getCurrentEventsContext();
    const date = safeText(req.nextUrl.searchParams.get("date"), 10);

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return NextResponse.json(
        { ok: false, error: "Data evento non valida.", timeOptions: [] },
        { status: 400 },
      );
    }

    const [{ data: settingsRow }, { data: slotRows, error: slotError }] =
      await Promise.all([
        admin
          .from("restaurant_settings")
          .select(
            "global_capacity,lunch_start_time,lunch_end_time,evening_start_time,evening_end_time",
          )
          .eq("restaurant_id", restaurantId)
          .maybeSingle(),
        fetchTimeSlots(admin, restaurantId),
      ]);

    if (slotError) throw slotError;

    const settingsSource = (settingsRow ?? {}) as SettingsRow;
    const settings = {
      globalCapacity: safeNumber(settingsSource.global_capacity, 200) || 200,
      lunchStart: hhmm(settingsSource.lunch_start_time || "11:00") || "11:00",
      lunchEnd: hhmm(settingsSource.lunch_end_time || "15:00") || "15:00",
      eveningStart: hhmm(settingsSource.evening_start_time || "19:00") || "19:00",
      eveningEnd: hhmm(settingsSource.evening_end_time || "23:00") || "23:00",
    };

    const { dayNum, variants } = dayVariantsForDate(date);
    const timeSlots = ((slotRows ?? []) as TimeSlotRow[])
      .map(normalizeSlot)
      .filter((slot) => slotMatchesDay(slot, dayNum, variants));

    const { data: reservationRows, error: reservationError } = await admin
      .from("reservations")
      .select("time,pax")
      .eq("restaurant_id", restaurantId)
      .eq("date", date)
      .eq("status", "confirmed");

    if (reservationError) throw reservationError;

    const reservations = Array.isArray(reservationRows)
      ? (reservationRows as ReservationRow[])
      : [];
    const totalBookedGlobal = reservations.reduce(
      (sum, row) => sum + safeNumber(row.pax, 0),
      0,
    );

    const bookedBySlotKey = new Map<string, number>();
    for (const slot of timeSlots) {
      const key = `${hhmm(slot.start_time)}-${hhmm(slot.end_time)}`;
      const booked = reservations
        .filter((reservation) => {
          const time = hhmm(reservation.time);
          return time && isTimeWithinSlot(time, slot);
        })
        .reduce((sum, row) => sum + safeNumber(row.pax, 0), 0);
      bookedBySlotKey.set(key, booked);
    }

    const globalCap = settings.globalCapacity;
    const globalEffectiveCap = globalCap + OVERBOOKING_TOLERANCE;
    const globalAvailable = Math.max(0, globalEffectiveCap - totalBookedGlobal);

    const fallbackTimes = [
      ...generateTimeGrid(settings.lunchStart, settings.lunchEnd),
      ...generateTimeGrid(settings.eveningStart, settings.eveningEnd),
    ];

    const optionTimes = timeSlots.length
      ? Array.from(new Set(timeSlots.map((slot) => hhmm(slot.start_time)).filter(Boolean))).sort()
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
        const slotCap = (slotCapRaw > 0 ? slotCapRaw : globalCap) + OVERBOOKING_TOLERANCE;
        const bookedInSlot = bookedBySlotKey.get(key) || 0;
        const slotAvailable = slotCap - bookedInSlot;

        if (
          slotAvailable < effectiveAvailable ||
          (slotAvailable === effectiveAvailable && slotCap < effectiveCapacity)
        ) {
          effectiveAvailable = slotAvailable;
          effectiveCapacity = slotCap;
        }
      }

      if (
        globalAvailable < effectiveAvailable ||
        (globalAvailable === effectiveAvailable && globalEffectiveCap < effectiveCapacity)
      ) {
        effectiveAvailable = globalAvailable;
        effectiveCapacity = globalEffectiveCap;
      }

      return {
        time,
        label: parseTimeToMin(time) < 18 * 60 ? "Pranzo" : "Cena",
        available: Math.max(0, effectiveAvailable),
        capacity: Math.max(0, effectiveCapacity),
        booked: Math.max(0, effectiveCapacity - Math.max(0, effectiveAvailable)),
        disabled: effectiveAvailable <= 0,
        tone: trafficLabel(effectiveAvailable, effectiveCapacity),
      };
    });

    return NextResponse.json(
      {
        ok: true,
        date,
        timeOptions,
        warning: timeSlots.length
          ? ""
          : "Nessuno slot configurato per questo giorno: uso le fasce del ristorante.",
      },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (error) {
    if (error instanceof EventsOptionsAccessError) {
      return NextResponse.json(
        { ok: false, error: error.message, timeOptions: [] },
        { status: error.status },
      );
    }

    console.error("events options route error", error);
    return NextResponse.json(
      { ok: false, error: "Orari evento non disponibili.", timeOptions: [] },
      { status: 500 },
    );
  }
}
