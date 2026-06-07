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
  date: string | null;
  time: string | null;
  pax: number | null;
  guests_adults: number | null;
  guests_children: number | null;
  adults: number | null;
  children: number | null;
  area: string | null;
  status: string | null;
  special_requests: string | null;
  notes: string | null;
  table_number: number | null;
  checked_in_at: string | null;
  restaurant_areas?: { name?: string | null } | null;
};

type EventInquiryRow = {
  id: string;
  full_name: string | null;
  phone: string | null;
  adults: number | null;
  children: number | null;
  guests_total: number | null;
  preferred_date: string | null;
  preferred_time: string | null;
  status: string | null;
  message: string | null;
  event_id: string | null;
  meta: Record<string, unknown> | null;
};

type DayItem = {
  id: string;
  type: "reservation" | "event";
  title: string;
  subtitle: string;
  time: string;
  area: string;
  pax: number;
  status: string;
  statusLabel: string;
  tableLabel: string;
  menuName: string;
  issue: string;
  note: string;
  href: string;
  sortKey: string;
};

function safeText(value: unknown, max = 240) {
  return String(value ?? "").trim().slice(0, max);
}

function safeNumber(value: unknown, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? Math.max(Math.floor(n), 0) : fallback;
}

function getRomeDateIso(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Rome",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  return `${parts.find((part) => part.type === "year")?.value || ""}-${
    parts.find((part) => part.type === "month")?.value || ""
  }-${parts.find((part) => part.type === "day")?.value || ""}`;
}

function isDateIso(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function normalizeTime(value: unknown) {
  const raw = safeText(value, 20);
  const match = raw.match(/^(\d{1,2}):(\d{2})/);
  if (!match) return raw;
  return `${String(match[1]).padStart(2, "0")}:${match[2]}`;
}

function normalizeReservationStatus(value: unknown) {
  const status = safeText(value, 40).toLowerCase();
  if (status === "pending") return "pending";
  if (status === "completed") return "completed";
  if (status === "cancelled" || status === "canceled") return "cancelled";
  if (status === "waiting_list") return "waiting_list";
  return "confirmed";
}

function reservationStatusLabel(status: string, checkedIn: boolean) {
  if (checkedIn) return "Arrivata";
  if (status === "pending") return "Da confermare";
  if (status === "completed") return "Completata";
  if (status === "waiting_list") return "Lista attesa";
  return "Confermata";
}

function normalizeEventStatus(value: unknown) {
  const status = safeText(value, 40).toLowerCase();
  if (status === "contacted") return "contacted";
  if (status === "confirmed") return "confirmed";
  if (status === "cancelled" || status === "canceled") return "cancelled";
  if (status === "closed") return "closed";
  return "new";
}

function eventStatusLabel(status: string) {
  if (status === "contacted") return "In lavorazione";
  if (status === "confirmed") return "Confermata";
  if (status === "cancelled") return "Annullata";
  if (status === "closed") return "Chiusa";
  return "Da richiamare";
}

function titleCase(value: string, fallback = "") {
  const cleaned = safeText(value, 120)
    .replace(/\[(evento|event|tipo|type)\]/gi, "")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!cleaned) return fallback;

  return cleaned
    .toLocaleLowerCase("it-IT")
    .replace(/(^|\s|\/)([a-zà-ÿ])/g, (match) =>
      match.toLocaleUpperCase("it-IT"),
    );
}

function readMetaString(meta: unknown, keys: string[]) {
  if (!meta || typeof meta !== "object" || Array.isArray(meta)) return "";
  const source = meta as Record<string, unknown>;

  for (const key of keys) {
    const value = safeText(source[key], 160);
    if (value) return value;
  }

  return "";
}

function readMenuName(meta: unknown) {
  if (!meta || typeof meta !== "object" || Array.isArray(meta)) return "";
  const source = meta as Record<string, unknown>;
  const menu =
    source.event_menu && typeof source.event_menu === "object" && !Array.isArray(source.event_menu)
      ? (source.event_menu as Record<string, unknown>)
      : null;

  return (
    readMetaString(menu, ["name", "menu_name"]) ||
    readMetaString(source, ["menu_name", "event_menu_name"])
  );
}

function reservationGuests(row: ReservationRow) {
  const pax = safeNumber(row.pax, -1);
  if (pax > 0) return pax;

  const adults = safeNumber(row.guests_adults ?? row.adults, 0);
  const children = safeNumber(row.guests_children ?? row.children, 0);
  const total = adults + children;

  return total > 0 ? total : 1;
}

function eventGuests(row: EventInquiryRow) {
  const total = safeNumber(row.guests_total, 0);
  if (total > 0) return total;
  return safeNumber(row.adults, 0) + safeNumber(row.children, 0);
}

function normalizeReservation(row: ReservationRow): DayItem {
  const status = normalizeReservationStatus(row.status);
  const checkedIn = Boolean(row.checked_in_at);
  const time = normalizeTime(row.time);
  const area =
    safeText(row.restaurant_areas?.name, 80) ||
    safeText(row.area, 80) ||
    "Area non indicata";
  const pax = reservationGuests(row);
  const notes = [safeText(row.special_requests, 260), safeText(row.notes, 260)]
    .filter(Boolean)
    .join(" · ");
  const issue = checkedIn
    ? "Arrivata"
    : status === "pending"
      ? "Manca conferma"
      : row.table_number
        ? "Pronta da seguire"
        : "Manca tavolo";

  return {
    id: row.id,
    type: "reservation",
    title: safeText(row.name, 120) || "Nome non indicato",
    subtitle: safeText(row.phone, 80) || "Telefono non indicato",
    time,
    area,
    pax,
    status,
    statusLabel: reservationStatusLabel(status, checkedIn),
    tableLabel: row.table_number ? `Tavolo ${row.table_number}` : "Senza tavolo",
    menuName: "",
    issue,
    note: notes,
    href: `/admin/mobile/today?date=${encodeURIComponent(
      safeText(row.date, 20),
    )}&reservation=${encodeURIComponent(row.id)}`,
    sortKey: `${time || "99:99"}-0-${safeText(row.name, 120)}`,
  };
}

function normalizeEvent(row: EventInquiryRow): DayItem {
  const status = normalizeEventStatus(row.status);
  const time = normalizeTime(row.preferred_time);
  const pax = eventGuests(row);
  const area =
    titleCase(
      readMetaString(row.meta, ["area_name", "area_label", "area", "preferred_area"]),
    ) || "Area non indicata";
  const eventLabel =
    titleCase(
      readMetaString(row.meta, [
        "event_title",
        "event_type_title",
        "event_type_label",
        "event_type",
        "event_type_code",
        "type",
      ]),
      "Evento",
    ) || "Evento";
  const menuName = readMenuName(row.meta);
  const missing = [
    !safeText(row.phone, 80) ? "contatto" : "",
    !time ? "orario" : "",
    !pax ? "persone" : "",
    !menuName ? "menu" : "",
  ].filter(Boolean);

  return {
    id: row.id,
    type: "event",
    title: safeText(row.full_name, 120) || "Nome non indicato",
    subtitle: eventLabel,
    time,
    area,
    pax,
    status,
    statusLabel: eventStatusLabel(status),
    tableLabel: "",
    menuName,
    issue:
      status === "new"
        ? "Da richiamare"
        : missing.length
          ? `Manca ${missing[0]}`
          : row.event_id
            ? "Scheda collegata"
            : "Preventivo da seguire",
    note: safeText(row.message, 420),
    href: `/admin/mobile/events?date=${encodeURIComponent(
      safeText(row.preferred_date, 20),
    )}&inquiry=${encodeURIComponent(row.id)}`,
    sortKey: `${time || "99:99"}-1-${safeText(row.full_name, 120)}`,
  };
}

function buildAreaGroups(items: DayItem[]) {
  const groups = new Map<
    string,
    { area: string; reservations: number; events: number; pax: number; times: string[] }
  >();

  for (const item of items) {
    const current = groups.get(item.area) || {
      area: item.area,
      reservations: 0,
      events: 0,
      pax: 0,
      times: [],
    };
    if (item.type === "reservation") current.reservations += 1;
    if (item.type === "event") current.events += 1;
    current.pax += item.pax;
    if (item.time) current.times.push(item.time);
    groups.set(item.area, current);
  }

  return Array.from(groups.values()).sort((a, b) => b.pax - a.pax);
}

function buildTimeGroups(items: DayItem[]) {
  const groups = new Map<
    string,
    { time: string; reservations: number; events: number; pax: number; areas: string[] }
  >();

  for (const item of items) {
    const time = item.time || "Orario mancante";
    const current = groups.get(time) || {
      time,
      reservations: 0,
      events: 0,
      pax: 0,
      areas: [],
    };
    if (item.type === "reservation") current.reservations += 1;
    if (item.type === "event") current.events += 1;
    current.pax += item.pax;
    if (item.area && !current.areas.includes(item.area)) current.areas.push(item.area);
    groups.set(time, current);
  }

  return Array.from(groups.values()).sort((a, b) => a.time.localeCompare(b.time));
}

export async function GET(request: NextRequest) {
  try {
    const context = await getCurrentMobileAdminContext();
    const admin = supabaseAdmin();

    if (!admin) {
      return NextResponse.json(
        { ok: false, error: "Giornata mobile non disponibile." },
        { status: 500 },
      );
    }

    const requestedDate = safeText(request.nextUrl.searchParams.get("date"), 20);
    const dateIso = isDateIso(requestedDate) ? requestedDate : getRomeDateIso();

    const [reservationsResponse, eventsResponse] = await Promise.all([
      admin
        .from("reservations")
        .select(
          "id,name,phone,date,time,pax,guests_adults,guests_children,adults,children,area,status,special_requests,notes,table_number,checked_in_at,restaurant_areas(name)",
        )
        .eq("restaurant_id", context.restaurantId)
        .eq("date", dateIso)
        .order("time", { ascending: true }),
      admin
        .from("event_inquiries")
        .select(
          "id,full_name,phone,adults,children,guests_total,preferred_date,preferred_time,status,message,event_id,meta",
        )
        .eq("restaurant_id", context.restaurantId)
        .eq("preferred_date", dateIso)
        .order("preferred_time", { ascending: true, nullsFirst: false })
        .order("created_at", { ascending: false }),
    ]);

    if (reservationsResponse.error) throw reservationsResponse.error;
    if (eventsResponse.error) throw eventsResponse.error;

    const reservationItems = ((reservationsResponse.data ?? []) as ReservationRow[])
      .map(normalizeReservation)
      .filter((item) => item.status !== "cancelled");
    const eventItems = ((eventsResponse.data ?? []) as EventInquiryRow[])
      .map(normalizeEvent)
      .filter((item) => !["cancelled", "closed"].includes(item.status));
    const items = [...reservationItems, ...eventItems].sort((a, b) =>
      a.sortKey.localeCompare(b.sortKey),
    );

    return NextResponse.json(
      {
        ok: true,
        dateIso,
        summary: {
          totalItems: items.length,
          reservations: reservationItems.length,
          reservationGuests: reservationItems.reduce((sum, item) => sum + item.pax, 0),
          events: eventItems.length,
          eventGuests: eventItems.reduce((sum, item) => sum + item.pax, 0),
          totalGuests: items.reduce((sum, item) => sum + item.pax, 0),
          missingTables: reservationItems.filter((item) => item.tableLabel === "Senza tavolo").length,
          eventMissingData: eventItems.filter((item) => item.issue.startsWith("Manca")).length,
        },
        areaGroups: buildAreaGroups(items),
        timeGroups: buildTimeGroups(items),
        items,
      },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (error) {
    console.error("[MOBILE_DAY]", error);
    return NextResponse.json(
      {
        ok: false,
        error:
          error instanceof Error ? error.message : "Giornata mobile non disponibile.",
      },
      { status: isMobileAdminAccessError(error) ? error.status : 500 },
    );
  }
}
