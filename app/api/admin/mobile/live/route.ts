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

type WaitingListRow = {
  id: string;
  name: string | null;
  phone: string | null;
  reservation_time: string | null;
  party_size: number | null;
  status: string | null;
};

type LivePriority = {
  id: string;
  kind:
    | "long_occupied"
    | "unassigned_reservation"
    | "pending_confirmation"
    | "special_note"
    | "waiting_list"
    | "blocked_table";
  title: string;
  detail: string;
  severity: "high" | "medium" | "low";
  actionLabel: string;
  noraPrompt: string;
  target: "/admin/mobile/tables" | "/admin/mobile/today";
  targetHref?: string;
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
  return {
    id: row.id,
    name: safeText(row.name, 120) || "Nome non indicato",
    phone: safeText(row.phone, 80),
    date: safeText(row.date, 20),
    time: normalizeTime(row.time),
    pax: Math.max(safeNumber(row.pax, 0), 0),
    areaName: safeText(row.area, 80),
    tableNumber: row.table_number ?? null,
    status: normalizeStatus(row.status),
    checkedInAt: safeText(row.checked_in_at || row.check_in_at, 80),
    specialRequests: safeText(row.special_requests, 500),
    notes: safeText(row.notes, 500),
    createdAt: safeText(row.created_at, 80),
  };
}

function tableName(tableNumber: number | null, tableLabel: string) {
  if (tableLabel) return tableLabel;
  if (tableNumber !== null) return `Tavolo ${tableNumber}`;
  return "Tavolo";
}

function tableTargetHref(tableId: string) {
  return `/admin/mobile/tables?table=${encodeURIComponent(tableId)}`;
}

function reservationTargetHref(reservationId: string) {
  return `/admin/mobile/today?reservation=${encodeURIComponent(reservationId)}`;
}

function pushPriority(
  list: LivePriority[],
  priority: LivePriority,
  maxPerKind = 4,
) {
  const count = list.filter((item) => item.kind === priority.kind).length;
  if (count < maxPerKind) list.push(priority);
}

export async function GET(request: NextRequest) {
  try {
    const context = await getCurrentMobileAdminContext();
    const admin = supabaseAdmin();

    if (!admin) {
      return NextResponse.json(
        { ok: false, error: "Sala live non disponibile." },
        { status: 500 },
      );
    }

    const requestedDate = safeText(request.nextUrl.searchParams.get("date"), 20);
    const dateIso = isDateIso(requestedDate) ? requestedDate : getRomeDateIso();
    const issues: string[] = [];

    const [
      { data: areasRaw, error: areasError },
      { data: tablesRaw, error: tablesError },
      { data: reservationsRaw, error: reservationsError },
      { data: waitingRaw, error: waitingError },
    ] = await Promise.all([
      admin
        .from("restaurant_areas")
        .select("id,name")
        .eq("restaurant_id", context.restaurantId)
        .order("name", { ascending: true }),
      admin
        .from("table_occupancy")
        .select(
          "id,table_number,table_label,area_id,status,capacity,current_reservation_id,check_in_time,guests_count,fully_seated,updated_at",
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
      admin
        .from("waiting_list")
        .select("id,name,phone,reservation_time,party_size,status")
        .eq("restaurant_id", context.restaurantId)
        .eq("reservation_date", dateIso)
        .order("reservation_time", { ascending: true }),
    ]);

    if (tablesError) {
      console.error("[MOBILE_LIVE_TABLES]", tablesError);
      return NextResponse.json(
        { ok: false, error: "Sala live non disponibile." },
        { status: 500 },
      );
    }

    if (areasError) {
      console.warn("[MOBILE_LIVE_AREAS]", areasError.message);
      issues.push("Aree non disponibili in questo momento.");
    }
    if (reservationsError) {
      console.warn("[MOBILE_LIVE_RESERVATIONS]", reservationsError.message);
      issues.push("Prenotazioni non disponibili in questo momento.");
    }
    if (waitingError) {
      console.warn("[MOBILE_LIVE_WAITING]", waitingError.message);
      issues.push("Lista attesa non disponibile in questo momento.");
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

    const priorities: LivePriority[] = [];
    let occupied = 0;
    let free = 0;
    let blocked = 0;
    let seatedGuests = 0;

    for (const table of (tablesRaw ?? []) as TableRow[]) {
      const tableNumber =
        table.table_number === null ? null : safeNumber(table.table_number, 0);
      const linkedReservation =
        (table.current_reservation_id
          ? reservationsById.get(table.current_reservation_id)
          : null) ||
        (tableNumber !== null ? reservationsByTable.get(tableNumber) : null) ||
        null;
      const status = normalizeTableStatus(table.status);
      const label = tableName(tableNumber, safeText(table.table_label, 80));
      const areaName =
        (table.area_id ? areaMap.get(table.area_id) : "") ||
        linkedReservation?.areaName ||
        "Sala";
      const minutesOccupied = minutesSince(
        linkedReservation?.checkedInAt || table.check_in_time || null,
      );
      const guests = Math.max(
        safeNumber(table.guests_count, 0),
        linkedReservation?.pax || 0,
      );

      if (status === "occupied") occupied += 1;
      if (status === "free") free += 1;
      if (status === "blocked") blocked += 1;
      seatedGuests += guests;

      if (status === "blocked") {
        pushPriority(priorities, {
          id: `blocked:${table.id}`,
          kind: "blocked_table",
          title: `${label} da controllare`,
          detail: `${areaName} · non usarlo senza verifica.`,
          severity: "high",
          actionLabel: "Apri tavoli",
          target: "/admin/mobile/tables",
          targetHref: tableTargetHref(table.id),
          noraPrompt: `Controlliamo ${label} in ${areaName}: risulta da verificare. Dimmi cosa controllare prima di usarlo.`,
        });
      }

      if (status === "occupied" && typeof minutesOccupied === "number" && minutesOccupied >= 120) {
        pushPriority(priorities, {
          id: `long:${table.id}`,
          kind: "long_occupied",
          title: `${label} occupato da ${minutesOccupied} min`,
          detail: linkedReservation
            ? `${linkedReservation.name} · ${guests || linkedReservation.pax} coperti.`
            : `${areaName} · controlla andamento servizio.`,
          severity: minutesOccupied >= 150 ? "high" : "medium",
          actionLabel: "Apri tavolo",
          target: "/admin/mobile/tables",
          targetHref: tableTargetHref(table.id),
          noraPrompt: `Controlliamo ${label}: risulta occupato da ${minutesOccupied} minuti. Suggerisci la prossima verifica operativa senza modificare nulla.`,
        });
      }

      if (linkedReservation?.specialRequests || linkedReservation?.notes) {
        pushPriority(priorities, {
          id: `note:${linkedReservation.id}`,
          kind: "special_note",
          title: `Nota da passare: ${linkedReservation.name}`,
          detail:
            linkedReservation.specialRequests ||
            linkedReservation.notes ||
            "Nota cliente da verificare.",
          severity: "medium",
          actionLabel: "Apri tavoli",
          target: "/admin/mobile/tables",
          targetHref: tableTargetHref(table.id),
          noraPrompt: `Riepiloga la nota per ${linkedReservation.name}, ${label}: ${linkedReservation.specialRequests || linkedReservation.notes}.`,
        });
      }
    }

    for (const reservation of reservations) {
      if (reservation.tableNumber === null) {
        pushPriority(priorities, {
          id: `unassigned:${reservation.id}`,
          kind: "unassigned_reservation",
          title: `${reservation.name} senza tavolo`,
          detail: `${reservation.time || "orario non indicato"} · ${reservation.pax} coperti.`,
          severity: "high",
          actionLabel: "Apri oggi",
          target: "/admin/mobile/today",
          targetHref: reservationTargetHref(reservation.id),
          noraPrompt: `Trova una prossima mossa per ${reservation.name}, ${reservation.pax} coperti alle ${reservation.time || "orario non indicato"}, senza tavolo assegnato. Non salvare senza conferma.`,
        });
      }

      if (reservation.status === "pending") {
        pushPriority(priorities, {
          id: `pending:${reservation.id}`,
          kind: "pending_confirmation",
          title: `Conferma mancante: ${reservation.name}`,
          detail: `${reservation.time || "orario non indicato"} · ${reservation.pax} coperti.`,
          severity: "medium",
          actionLabel: "Apri oggi",
          target: "/admin/mobile/today",
          targetHref: reservationTargetHref(reservation.id),
          noraPrompt: `Controlliamo la conferma mancante di ${reservation.name}, ${reservation.pax} coperti alle ${reservation.time || "orario non indicato"}.`,
        });
      }
    }

    const waitingList = ((waitingRaw ?? []) as WaitingListRow[]).filter(
      (item) => !["cancelled", "canceled"].includes(safeText(item.status, 40)),
    );

    for (const waiting of waitingList.slice(0, 4)) {
      const name = safeText(waiting.name, 120) || "Cliente in lista";
      const time = normalizeTime(waiting.reservation_time) || "orario non indicato";
      const pax = Math.max(safeNumber(waiting.party_size, 0), 0);
      pushPriority(priorities, {
        id: `waiting:${waiting.id}`,
        kind: "waiting_list",
        title: `Lista attesa: ${name}`,
        detail: `${time} · ${pax} coperti.`,
        severity: "low",
        actionLabel: "Apri oggi",
        target: "/admin/mobile/today",
        noraPrompt: `Controlliamo la lista attesa per ${name}, ${pax} coperti alle ${time}. Dimmi una prossima mossa prudente.`,
      });
    }

    const severityOrder = { high: 0, medium: 1, low: 2 };
    priorities.sort(
      (a, b) => severityOrder[a.severity] - severityOrder[b.severity],
    );

    return NextResponse.json(
      {
        ok: true,
        dateIso,
        summary: {
          priorities: priorities.length,
          high: priorities.filter((item) => item.severity === "high").length,
          occupied,
          free,
          blocked,
          seatedGuests,
          waiting: waitingList.length,
          reservations: reservations.length,
        },
        priorities: priorities.slice(0, 12),
        issues,
      },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (error) {
    console.error("[MOBILE_LIVE]", error);
    return NextResponse.json(
      {
        ok: false,
        error:
          error instanceof Error ? error.message : "Sala live non disponibile.",
      },
      { status: isMobileAdminAccessError(error) ? error.status : 500 },
    );
  }
}
