import { NextRequest, NextResponse } from "next/server";

import {
  getCurrentMobileAdminContext,
  isMobileAdminAccessError,
} from "@/lib/mobile/mobile-admin-context.server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

type InquiryStatus = "new" | "contacted" | "confirmed" | "cancelled" | "closed";

type EventInquiryRow = {
  id: string;
  full_name: string | null;
  phone: string | null;
  email: string | null;
  adults: number | null;
  children: number | null;
  guests_total: number | null;
  preferred_date: string | null;
  preferred_time: string | null;
  status: string | null;
  message: string | null;
  event_id: string | null;
  created_at: string | null;
  updated_at: string | null;
  meta: Record<string, unknown> | null;
};

type EventMenuSnapshot = {
  name: string;
  adultPrice: number;
  childPrice: number;
  quoteTotal: number;
};

function safeText(value: unknown, max = 240) {
  return String(value ?? "").trim().slice(0, max);
}

function safeNumber(value: unknown, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? Math.max(Math.floor(n), 0) : fallback;
}

function normalizeStatus(value: unknown): InquiryStatus {
  const status = safeText(value, 40).toLowerCase();
  if (status === "contacted") return "contacted";
  if (status === "confirmed") return "confirmed";
  if (status === "cancelled" || status === "canceled") return "cancelled";
  if (status === "closed") return "closed";
  return "new";
}

function statusLabel(status: InquiryStatus) {
  if (status === "contacted") return "In lavorazione";
  if (status === "confirmed") return "Confermata";
  if (status === "cancelled") return "Annullata";
  if (status === "closed") return "Chiusa";
  return "Da richiamare";
}

function normalizeTime(value: unknown) {
  const raw = safeText(value, 20);
  const match = raw.match(/^(\d{1,2}):(\d{2})/);
  if (!match) return raw;
  return `${String(match[1]).padStart(2, "0")}:${match[2]}`;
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

function readMetaNumber(meta: unknown, keys: string[]) {
  if (!meta || typeof meta !== "object" || Array.isArray(meta)) return 0;
  const source = meta as Record<string, unknown>;
  for (const key of keys) {
    const value = source[key];
    if (typeof value === "number" && Number.isFinite(value)) {
      return Math.max(0, value);
    }
    if (typeof value === "string" && value.trim()) {
      const parsed = Number(value.replace(",", "."));
      if (Number.isFinite(parsed)) return Math.max(0, parsed);
    }
  }
  return 0;
}

function readEventMenuSnapshot(meta: unknown): EventMenuSnapshot | null {
  if (!meta || typeof meta !== "object" || Array.isArray(meta)) return null;
  const source = meta as Record<string, unknown>;
  const menu =
    source.event_menu && typeof source.event_menu === "object" && !Array.isArray(source.event_menu)
      ? (source.event_menu as Record<string, unknown>)
      : null;

  const name =
    readMetaString(menu, ["name", "menu_name"]) ||
    readMetaString(source, ["menu_name", "event_menu_name"]);

  if (!name) return null;

  const quote =
    source.quote && typeof source.quote === "object" && !Array.isArray(source.quote)
      ? (source.quote as Record<string, unknown>)
      : null;

  return {
    name,
    adultPrice:
      readMetaNumber(menu, ["adult_price", "adultPrice"]) ||
      readMetaNumber(source, ["menu_adult_price", "event_menu_adult_price"]),
    childPrice:
      readMetaNumber(menu, ["child_price", "childPrice"]) ||
      readMetaNumber(source, ["menu_child_price", "event_menu_child_price"]),
    quoteTotal:
      readMetaNumber(quote, ["total", "quote_total"]) ||
      readMetaNumber(source, ["quote_total", "event_quote_total"]),
  };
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

function getPax(row: EventInquiryRow) {
  const total = safeNumber(row.guests_total, 0);
  if (total > 0) return total;
  return safeNumber(row.adults, 0) + safeNumber(row.children, 0);
}

function isPastDate(dateIso: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateIso)) return false;
  return dateIso < new Date().toISOString().slice(0, 10);
}

function isDateIso(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function nextActionFor(input: {
  status: InquiryStatus;
  hasContact: boolean;
  hasEvent: boolean;
  missing: string[];
  pastOpen: boolean;
}) {
  if (input.pastOpen) return "Chiudi o aggiorna esito";
  if (input.status === "new") return "Richiama";
  if (!input.hasEvent && input.status === "contacted") return "Prepara preventivo";
  if (input.missing.length) return "Completa dati";
  if (input.status === "confirmed") return "Controlla scheda";
  if (!input.hasContact) return "Recupera contatto";
  return "Segui richiesta";
}

function normalizeInquiry(row: EventInquiryRow) {
  const status = normalizeStatus(row.status);
  const pax = getPax(row);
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
  const areaLabel = titleCase(
    readMetaString(row.meta, ["area_name", "area_label", "area", "preferred_area"]),
  );
  const budget = readMetaString(row.meta, [
    "budget",
    "budget_label",
    "budget_range",
    "estimated_budget",
  ]);
  const eventMenu = readEventMenuSnapshot(row.meta);
  const missing: string[] = [];
  const phone = safeText(row.phone, 80);
  const email = safeText(row.email, 140);
  const preferredDate = safeText(row.preferred_date, 20);
  const preferredTime = normalizeTime(row.preferred_time);
  const message = safeText(row.message, 900);

  if (!phone && !email) missing.push("contatto");
  if (!preferredDate) missing.push("data");
  if (!preferredTime) missing.push("orario");
  if (!pax) missing.push("persone");
  if (!message) missing.push("richiesta");

  const pastOpen =
    isPastDate(preferredDate) &&
    !["cancelled", "closed"].includes(status);

  return {
    id: row.id,
    fullName: safeText(row.full_name, 120) || "Nome non indicato",
    phone,
    email,
    pax,
    preferredDate,
    preferredTime,
    status,
    statusLabel: statusLabel(status),
    message,
    eventId: safeText(row.event_id, 80),
    hasEvent: Boolean(safeText(row.event_id, 80)),
    eventLabel,
    areaLabel,
    budget,
    menuName: eventMenu?.name || "",
    menuAdultPrice: eventMenu?.adultPrice || 0,
    menuChildPrice: eventMenu?.childPrice || 0,
    quoteTotal: eventMenu?.quoteTotal || 0,
    createdAt: safeText(row.created_at, 80),
    updatedAt: safeText(row.updated_at, 80),
    missing,
    pastOpen,
    nextAction: nextActionFor({
      status,
      hasContact: Boolean(phone || email),
      hasEvent: Boolean(row.event_id),
      missing,
      pastOpen,
    }),
  };
}

export async function GET(request: NextRequest) {
  try {
    const context = await getCurrentMobileAdminContext();
    const admin = supabaseAdmin();

    if (!admin) {
      return NextResponse.json(
        { ok: false, error: "Richieste eventi non disponibili." },
        { status: 500 },
      );
    }

    const params = request.nextUrl.searchParams;
    const statusFilter = safeText(params.get("status"), 40).toLowerCase();
    const search = safeText(params.get("search"), 80).toLowerCase();
    const dateFilter = safeText(params.get("date"), 20);

    let query = admin
      .from("event_inquiries")
      .select(
        "id,full_name,phone,email,adults,children,guests_total,preferred_date,preferred_time,status,message,event_id,created_at,updated_at,meta",
      )
      .eq("restaurant_id", context.restaurantId);

    if (isDateIso(dateFilter)) {
      query = query.eq("preferred_date", dateFilter);
    }

    const { data, error } = await query
      .order("preferred_date", { ascending: true, nullsFirst: false })
      .order("preferred_time", { ascending: true, nullsFirst: false })
      .order("created_at", { ascending: false })
      .limit(80);

    if (error) {
      console.error("[MOBILE_EVENTS_INQUIRIES]", error);
      return NextResponse.json(
        { ok: false, error: "Richieste eventi non disponibili." },
        { status: 500 },
      );
    }

    const items = ((data ?? []) as EventInquiryRow[])
      .map(normalizeInquiry)
      .filter((item) => {
        if (statusFilter && statusFilter !== "all") {
          if (statusFilter === "past") {
            if (!item.pastOpen) return false;
          } else if (item.status !== statusFilter) {
            return false;
          }
        }

        if (!search) return true;
        return [
          item.fullName,
          item.phone,
          item.email,
          item.eventLabel,
          item.areaLabel,
          item.message,
          item.statusLabel,
        ]
          .join(" ")
          .toLowerCase()
          .includes(search);
      });

    return NextResponse.json(
      {
        ok: true,
        summary: {
          total: items.length,
          new: items.filter((item) => item.status === "new").length,
          contacted: items.filter((item) => item.status === "contacted").length,
          confirmed: items.filter((item) => item.status === "confirmed").length,
          pastOpen: items.filter((item) => item.pastOpen).length,
          missingData: items.filter((item) => item.missing.length > 0).length,
        },
        items,
      },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (error) {
    console.error("[MOBILE_EVENTS]", error);
    return NextResponse.json(
      {
        ok: false,
        error:
          error instanceof Error
            ? error.message
            : "Richieste eventi non disponibili.",
      },
      { status: isMobileAdminAccessError(error) ? error.status : 500 },
    );
  }
}
