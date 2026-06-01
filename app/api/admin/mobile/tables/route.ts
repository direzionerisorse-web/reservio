import { NextRequest, NextResponse } from "next/server";

import {
  getCurrentMobileAdminContext,
  isMobileAdminAccessError,
} from "@/lib/mobile/mobile-admin-context.server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

type AreaRow = {
  id: string;
  name: string | null;
};

type TableRow = {
  id: string;
  table_number: number | null;
  table_label: string | null;
  area_id: string | null;
  status: string | null;
  capacity: number | null;
  current_reservation_id: string | null;
  check_in_time: string | null;
  guests_count: number | null;
  fully_seated: boolean | null;
  fully_seated_at: string | null;
  updated_at: string | null;
};

type ReservationRow = {
  id: string;
  name: string | null;
  phone: string | null;
  date: string | null;
  time: string | null;
  pax: number | null;
  area: string | null;
  table_number: number | null;
  status: string | null;
  checked_in_at: string | null;
  check_in_at: string | null;
  special_requests: string | null;
  notes: string | null;
  created_at: string | null;
};

function safeText(value: unknown, max = 240) {
  return String(value ?? "").trim().slice(0, max);
}

function safeNumber(value: unknown, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function getRomeDateIso(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Rome",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const year = parts.find((part) => part.type === "year")?.value || "";
  const month = parts.find((part) => part.type === "month")?.value || "";
  const day = parts.find((part) => part.type === "day")?.value || "";

  return `${year}-${month}-${day}`;
}

function isDateIso(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function normalizeTime(value: unknown) {
  const clean = safeText(value, 16);
  if (!clean) return "";
  return clean.length >= 5 ? clean.slice(0, 5) : clean;
}

function normalizeReservationStatus(value: unknown) {
  const status = safeText(value, 40).toLowerCase();
  if (status === "pending") return "pending";
  if (status === "completed") return "completed";
  if (status === "cancelled" || status === "canceled") return "cancelled";
  if (status === "waiting_list") return "waiting_list";
  return "confirmed";
}

function normalizeTableStatus(value: unknown) {
  const status = safeText(value, 40).toLowerCase();
  if (["occupied", "busy", "seated"].includes(status)) return "occupied";
  if (["blocked", "unavailable", "out_of_service"].includes(status)) {
    return "blocked";
  }
  if (["offline", "hidden"].includes(status)) return "offline";
  return "free";
}

function minutesSince(value: string | null) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return Math.max(Math.round((Date.now() - date.getTime()) / 60_000), 0);
}

function normalizeReservation(row: ReservationRow) {
  const status = normalizeReservationStatus(row.status);

  return {
    id: row.id,
    name: safeText(row.name, 120) || "Nome non indicato",
    phone: safeText(row.phone, 80),
    date: safeText(row.date, 20),
    time: normalizeTime(row.time),
    pax: Math.max(safeNumber(row.pax, 0), 0),
    areaName: safeText(row.area, 80),
    tableNumber: row.table_number ?? null,
    status,
    checkedInAt: safeText(row.checked_in_at || row.check_in_at, 80),
    notes: safeText(row.notes, 500),
    specialRequests: safeText(row.special_requests, 500),
    createdAt: safeText(row.created_at, 80),
  };
}

function tableNeedsAttention(
  tableStatus: string,
  linkedReservation: ReturnType<typeof normalizeReservation> | null,
  minutesOccupied: number | null,
) {
  if (tableStatus === "blocked") return true;
  if (!linkedReservation) return false;
  if (linkedReservation.status === "pending") return true;
  if (linkedReservation.specialRequests || linkedReservation.notes) return true;
  return typeof minutesOccupied === "number" && minutesOccupied >= 120;
}

export async function GET(request: NextRequest) {
  try {
    const context = await getCurrentMobileAdminContext();
    const admin = supabaseAdmin();

    if (!admin) {
      return NextResponse.json(
        { ok: false, error: "Sala non disponibile." },
        { status: 500 },
      );
    }

    const requestedDate = safeText(request.nextUrl.searchParams.get("date"), 20);
    const dateIso = isDateIso(requestedDate) ? requestedDate : getRomeDateIso();
    const issues: string[] = [];

    const [{ data: areasRaw, error: areasError }, { data: tablesRaw, error: tablesError }, { data: reservationsRaw, error: reservationsError }] =
      await Promise.all([
        admin
          .from("restaurant_areas")
          .select("id,name")
          .eq("restaurant_id", context.restaurantId)
          .order("name", { ascending: true }),
        admin
          .from("table_occupancy")
          .select(
            "id,table_number,table_label,area_id,status,capacity,current_reservation_id,check_in_time,guests_count,fully_seated,fully_seated_at,updated_at",
          )
          .eq("restaurant_id", context.restaurantId)
          .order("table_number", { ascending: true }),
        admin
          .from("reservations")
          .select(
            "id,name,phone,date,time,pax,area,table_number,status,checked_in_at,check_in_at,special_requests,notes,created_at",
          )
          .eq("restaurant_id", context.restaurantId)
          .eq("date", dateIso)
          .order("time", { ascending: true }),
      ]);

    if (tablesError) {
      console.error("[MOBILE_TABLES_TABLES]", tablesError);
      return NextResponse.json(
        { ok: false, error: "Tavoli non disponibili." },
        { status: 500 },
      );
    }

    if (areasError) {
      console.warn("[MOBILE_TABLES_AREAS]", areasError.message);
      issues.push("Aree non disponibili in questo momento.");
    }

    if (reservationsError) {
      console.warn("[MOBILE_TABLES_RESERVATIONS]", reservationsError.message);
      issues.push("Prenotazioni di oggi non disponibili in questo momento.");
    }

    const areaMap = new Map<string, string>();
    for (const area of (areasRaw ?? []) as AreaRow[]) {
      areaMap.set(area.id, safeText(area.name, 80) || "Sala");
    }

    const reservations = ((reservationsRaw ?? []) as ReservationRow[])
      .map(normalizeReservation)
      .filter(
        (item) =>
          !["cancelled", "completed", "waiting_list"].includes(item.status),
      );

    const reservationsById = new Map<string, (typeof reservations)[number]>();
    const reservationsByTable = new Map<number, (typeof reservations)[number]>();

    for (const reservation of reservations) {
      reservationsById.set(reservation.id, reservation);
      if (reservation.tableNumber !== null) {
        reservationsByTable.set(reservation.tableNumber, reservation);
      }
    }

    const tables = ((tablesRaw ?? []) as TableRow[]).map((row) => {
      const tableNumber =
        row.table_number === null ? null : safeNumber(row.table_number, 0);
      const linkedReservation =
        (row.current_reservation_id
          ? reservationsById.get(row.current_reservation_id)
          : null) ||
        (tableNumber !== null ? reservationsByTable.get(tableNumber) : null) ||
        null;
      const status = normalizeTableStatus(row.status);
      const occupiedSince = linkedReservation?.checkedInAt || row.check_in_time;
      const minutesOccupied = minutesSince(occupiedSince || null);
      const needsAttention = tableNeedsAttention(
        status,
        linkedReservation,
        minutesOccupied,
      );

      return {
        id: row.id,
        tableNumber,
        tableLabel: safeText(row.table_label, 80),
        areaId: safeText(row.area_id, 80),
        areaName:
          (row.area_id ? areaMap.get(row.area_id) : "") ||
          linkedReservation?.areaName ||
          "Sala",
        status,
        statusLabel:
          status === "occupied"
            ? "Occupato"
            : status === "blocked"
              ? "Da controllare"
              : status === "offline"
                ? "Non attivo"
                : "Libero",
        capacity: Math.max(safeNumber(row.capacity, 0), 0),
        guestsCount: Math.max(safeNumber(row.guests_count, 0), 0),
        fullySeated: Boolean(row.fully_seated),
        fullySeatedAt: safeText(row.fully_seated_at, 80),
        minutesOccupied,
        needsAttention,
        reservation: linkedReservation,
      };
    });

    const unassignedReservations = reservations.filter(
      (item) => item.tableNumber === null,
    );

    const areaStats = Array.from(
      tables.reduce((map, table) => {
        const current = map.get(table.areaName) || {
          name: table.areaName,
          total: 0,
          occupied: 0,
          free: 0,
          attention: 0,
        };

        current.total += 1;
        if (table.status === "occupied") current.occupied += 1;
        if (table.status === "free") current.free += 1;
        if (table.needsAttention) current.attention += 1;
        map.set(table.areaName, current);
        return map;
      }, new Map<string, { name: string; total: number; occupied: number; free: number; attention: number }>()),
    )
      .map(([, value]) => value)
      .sort((a, b) => a.name.localeCompare(b.name));

    return NextResponse.json(
      {
        ok: true,
        dateIso,
        summary: {
          tables: tables.length,
          occupied: tables.filter((item) => item.status === "occupied").length,
          free: tables.filter((item) => item.status === "free").length,
          attention: tables.filter((item) => item.needsAttention).length,
          unassignedReservations: unassignedReservations.length,
          seatedGuests: tables.reduce(
            (sum, item) => sum + Math.max(item.guestsCount, item.reservation?.pax || 0),
            0,
          ),
        },
        areas: areaStats,
        tables,
        unassignedReservations,
        issues,
      },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (error) {
    console.error("[MOBILE_TABLES]", error);
    return NextResponse.json(
      {
        ok: false,
        error:
          error instanceof Error ? error.message : "Sala non disponibile.",
      },
      { status: isMobileAdminAccessError(error) ? error.status : 500 },
    );
  }
}
