import { NextRequest, NextResponse } from "next/server";

import {
  getCurrentMobileAdminContext,
  isMobileAdminAccessError,
} from "@/lib/mobile/mobile-admin-context.server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

type ReservationRow = {
  id: string;
  name: string | null;
  phone: string | null;
  email: string | null;
  date: string | null;
  time: string | null;
  pax: number | null;
  guests_adults: number | null;
  guests_children: number | null;
  adults: number | null;
  children: number | null;
  area: string | null;
  area_id: string | null;
  status: string | null;
  special_requests: string | null;
  notes: string | null;
  table_number: number | null;
  checked_in_at: string | null;
  created_at: string | null;
  restaurant_areas?: { name?: string | null } | null;
};

type WaitingListRow = {
  id: string;
  name: string | null;
  phone: string | null;
  reservation_time: string | null;
  party_size: number | null;
  status: string | null;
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

function normalizeStatus(value: unknown) {
  const status = safeText(value, 40).toLowerCase();
  if (status === "pending") return "pending";
  if (status === "completed") return "completed";
  if (status === "cancelled" || status === "canceled") return "cancelled";
  if (status === "waiting_list") return "waiting_list";
  return "confirmed";
}

function getStatusLabel(status: string, checkedIn: boolean) {
  if (checkedIn) return "Arrivata";
  if (status === "pending") return "Da confermare";
  if (status === "completed") return "Completata";
  if (status === "cancelled") return "Annullata";
  if (status === "waiting_list") return "Lista attesa";
  return "Confermata";
}

function getGuests(row: ReservationRow) {
  const pax = safeNumber(row.pax, -1);
  if (pax > 0) return pax;

  const adults = safeNumber(row.guests_adults ?? row.adults, 0);
  const children = safeNumber(row.guests_children ?? row.children, 0);
  const total = adults + children;

  return total > 0 ? total : 1;
}

function normalizeReservation(row: ReservationRow) {
  const status = normalizeStatus(row.status);
  const checkedIn = Boolean(row.checked_in_at);
  const areaName =
    safeText(row.restaurant_areas?.name, 80) || safeText(row.area, 80) || "";
  const missing: string[] = [];

  if (!safeText(row.phone, 80)) missing.push("telefono");
  if (!row.table_number && status !== "waiting_list") missing.push("tavolo");
  if (status === "pending") missing.push("conferma");

  return {
    id: row.id,
    name: safeText(row.name, 120) || "Nome non indicato",
    phone: safeText(row.phone, 80),
    email: safeText(row.email, 120),
    date: safeText(row.date, 20),
    time: normalizeTime(row.time),
    pax: getGuests(row),
    areaName,
    tableNumber: row.table_number ?? null,
    status,
    statusLabel: getStatusLabel(status, checkedIn),
    checkedIn,
    notes: safeText(row.notes, 600),
    specialRequests: safeText(row.special_requests, 600),
    createdAt: safeText(row.created_at, 80),
    missing: Array.from(new Set(missing)),
  };
}

function normalizeWaiting(row: WaitingListRow) {
  return {
    id: row.id,
    name: safeText(row.name, 120) || "Nome non indicato",
    phone: safeText(row.phone, 80),
    time: normalizeTime(row.reservation_time),
    pax: Math.max(safeNumber(row.party_size, 0), 0),
    status: safeText(row.status, 40) || "pending",
    createdAt: safeText(row.created_at, 80),
  };
}

export async function GET(request: NextRequest) {
  try {
    const context = await getCurrentMobileAdminContext();
    const admin = supabaseAdmin();

    if (!admin) {
      return NextResponse.json(
        { ok: false, error: "Dati operativi non disponibili." },
        { status: 500 },
      );
    }

    const requestedDate = safeText(request.nextUrl.searchParams.get("date"), 20);
    const dateIso = isDateIso(requestedDate) ? requestedDate : getRomeDateIso();
    const issues: string[] = [];

    const { data: reservationsRaw, error: reservationsError } = await admin
      .from("reservations")
      .select(
        "id,name,phone,email,date,time,pax,guests_adults,guests_children,adults,children,area,area_id,status,special_requests,notes,table_number,checked_in_at,created_at,restaurant_areas(name)",
      )
      .eq("restaurant_id", context.restaurantId)
      .eq("date", dateIso)
      .order("time", { ascending: true });

    if (reservationsError) {
      console.error("[MOBILE_TODAY_RESERVATIONS]", reservationsError);
      return NextResponse.json(
        { ok: false, error: "Prenotazioni del giorno non disponibili." },
        { status: 500 },
      );
    }

    const reservations = ((reservationsRaw ?? []) as ReservationRow[])
      .map(normalizeReservation)
      .filter((item) => item.status !== "cancelled");

    const { data: waitingRaw, error: waitingError } = await admin
      .from("waiting_list")
      .select("id,name,phone,reservation_time,party_size,status,created_at")
      .eq("restaurant_id", context.restaurantId)
      .eq("reservation_date", dateIso)
      .order("reservation_time", { ascending: true });

    if (waitingError) {
      console.warn("[MOBILE_TODAY_WAITING_LIST]", waitingError.message);
      issues.push("Lista attesa non disponibile in questo momento.");
    }

    const waitingList = ((waitingRaw ?? []) as WaitingListRow[])
      .map(normalizeWaiting)
      .filter((item) => !["cancelled", "canceled"].includes(item.status));

    const activeReservations = reservations.filter(
      (item) => !["completed", "cancelled"].includes(item.status),
    );
    const pendingCount = reservations.filter(
      (item) => item.status === "pending",
    ).length;
    const checkedInCount = reservations.filter((item) => item.checkedIn).length;
    const unassignedCount = activeReservations.filter(
      (item) => item.tableNumber === null,
    ).length;

    return NextResponse.json(
      {
        ok: true,
        dateIso,
        summary: {
          reservations: reservations.length,
          guests: reservations.reduce((sum, item) => sum + item.pax, 0),
          pending: pendingCount,
          checkedIn: checkedInCount,
          unassigned: unassignedCount,
          waiting: waitingList.length,
          waitingGuests: waitingList.reduce((sum, item) => sum + item.pax, 0),
        },
        reservations,
        waitingList,
        issues,
      },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (error) {
    console.error("[MOBILE_TODAY]", error);
    return NextResponse.json(
      {
        ok: false,
        error:
          error instanceof Error
            ? error.message
            : "Prenotazioni del giorno non disponibili.",
      },
      { status: isMobileAdminAccessError(error) ? error.status : 500 },
    );
  }
}
