import { NextRequest, NextResponse } from "next/server";

import {
  getCurrentMobileAdminContext,
  isMobileAdminAccessError,
} from "@/lib/mobile/mobile-admin-context.server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

type CustomerRow = {
  id: string;
  name: string | null;
  full_name: string | null;
  first_name: string | null;
  last_name: string | null;
  surname: string | null;
  phone: string | null;
  email: string | null;
  notes: string | null;
  tags: string[] | null;
  marketing_consent: boolean | null;
  status: string | null;
  created_at: string | null;
  updated_at: string | null;
  registered_at: string | null;
};

type ReservationRow = {
  id: string;
  customer_id: string | null;
  date: string | null;
  time: string | null;
  pax: number | null;
  status: string | null;
  notes: string | null;
  special_requests: string | null;
  created_at: string | null;
};

function safeText(value: unknown, max = 240) {
  return String(value ?? "").trim().slice(0, max);
}

function safeNumber(value: unknown, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? Math.max(Math.floor(n), 0) : fallback;
}

function pickCustomerName(row: CustomerRow) {
  return (
    safeText(row.full_name, 120) ||
    safeText([row.first_name, row.last_name].filter(Boolean).join(" "), 120) ||
    safeText([row.name, row.surname].filter(Boolean).join(" "), 120) ||
    safeText(row.name, 120) ||
    "Cliente"
  );
}

function normalizePhone(value: unknown) {
  const raw = safeText(value, 80);
  return raw.replace(/[^\d+]/g, "").replace(/(?!^)\+/g, "");
}

function isActiveReservation(row: ReservationRow) {
  const status = safeText(row.status, 40).toLowerCase();
  return !["cancelled", "canceled", "completed"].includes(status);
}

function sortDateTime(row: ReservationRow) {
  const date = safeText(row.date, 20);
  const time = safeText(row.time, 20);
  return `${date} ${time}`.trim();
}

function summarizeReservations(customerId: string, reservations: ReservationRow[]) {
  const rows = reservations
    .filter((row) => row.customer_id === customerId)
    .sort((a, b) => sortDateTime(b).localeCompare(sortDateTime(a)));

  const today = new Date().toISOString().slice(0, 10);
  const upcoming =
    rows
      .filter((row) => isActiveReservation(row) && safeText(row.date, 20) >= today)
      .sort((a, b) => sortDateTime(a).localeCompare(sortDateTime(b)))[0] ?? null;
  const latest = rows[0] ?? null;

  return {
    reservationCount: rows.length,
    nextReservation: upcoming
      ? {
          id: safeText(upcoming.id, 80),
          date: safeText(upcoming.date, 20),
          time: safeText(upcoming.time, 20).slice(0, 5),
          pax: safeNumber(upcoming.pax, 0),
          status: safeText(upcoming.status, 40) || "confirmed",
        }
      : null,
    lastReservation: latest
      ? {
          id: safeText(latest.id, 80),
          date: safeText(latest.date, 20),
          time: safeText(latest.time, 20).slice(0, 5),
          pax: safeNumber(latest.pax, 0),
          status: safeText(latest.status, 40) || "confirmed",
        }
      : null,
  };
}

function contactIssue(row: CustomerRow) {
  if (!safeText(row.phone, 80) && !safeText(row.email, 120)) return "Manca contatto";
  if (!safeText(row.phone, 80)) return "Manca telefono";
  if (!safeText(row.email, 120)) return "Manca email";
  return "";
}

export async function GET(request: NextRequest) {
  try {
    const context = await getCurrentMobileAdminContext();
    const admin = supabaseAdmin();

    if (!admin) {
      return NextResponse.json(
        { ok: false, error: "Clienti mobile non disponibili." },
        { status: 500 },
      );
    }

    const search = safeText(request.nextUrl.searchParams.get("search"), 80);
    const limit = Math.min(safeNumber(request.nextUrl.searchParams.get("limit"), 300), 500);

    let customersQuery = admin
      .from("customers")
      .select(
        "id,name,full_name,first_name,last_name,surname,phone,email,notes,tags,marketing_consent,status,created_at,updated_at,registered_at",
      )
      .eq("restaurant_id", context.restaurantId)
      .order("updated_at", { ascending: false, nullsFirst: false })
      .limit(limit);

    if (search) {
      const escaped = search.replace(/[%_,'"]/g, " ").replace(/\s+/g, " ").trim();
      if (escaped) {
        customersQuery = customersQuery.or(
          [
            `name.ilike.%${escaped}%`,
            `full_name.ilike.%${escaped}%`,
            `first_name.ilike.%${escaped}%`,
            `last_name.ilike.%${escaped}%`,
            `phone.ilike.%${escaped}%`,
            `email.ilike.%${escaped}%`,
            `notes.ilike.%${escaped}%`,
          ].join(","),
        );
      }
    }

    const { data: customersData, error: customersError } = await customersQuery;
    if (customersError) throw customersError;

    const customers = (customersData ?? []) as CustomerRow[];
    const customerIds = customers.map((row) => row.id).filter(Boolean);

    const { data: reservationsData, error: reservationsError } = customerIds.length
      ? await admin
          .from("reservations")
          .select("id,customer_id,date,time,pax,status,notes,special_requests,created_at")
          .eq("restaurant_id", context.restaurantId)
          .in("customer_id", customerIds)
          .order("date", { ascending: false })
          .limit(1200)
      : { data: [], error: null };

    if (reservationsError) throw reservationsError;

    const reservations = (reservationsData ?? []) as ReservationRow[];

    const items = customers.map((row) => {
      const reservationSummary = summarizeReservations(row.id, reservations);
      const missing = contactIssue(row);

      return {
        id: safeText(row.id, 80),
        name: pickCustomerName(row),
        phone: safeText(row.phone, 80),
        phoneNormalized: normalizePhone(row.phone),
        email: safeText(row.email, 120),
        notes: safeText(row.notes, 420),
        tags: Array.isArray(row.tags) ? row.tags.map((tag) => safeText(tag, 40)).filter(Boolean) : [],
        marketingConsent: Boolean(row.marketing_consent),
        status: safeText(row.status, 40) || "active",
        createdAt: safeText(row.created_at || row.registered_at, 80),
        updatedAt: safeText(row.updated_at, 80),
        missing: missing ? [missing] : [],
        ...reservationSummary,
      };
    });

    return NextResponse.json(
      {
        ok: true,
        summary: {
          total: items.length,
          withPhone: items.filter((item) => item.phone).length,
          withEmail: items.filter((item) => item.email).length,
          withNotes: items.filter((item) => item.notes).length,
          marketingConsent: items.filter((item) => item.marketingConsent).length,
          withReservations: items.filter((item) => item.reservationCount > 0).length,
          missingContact: items.filter((item) => item.missing.length > 0).length,
        },
        items,
      },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (error) {
    console.error("[MOBILE_CUSTOMERS]", error);
    return NextResponse.json(
      {
        ok: false,
        error:
          error instanceof Error
            ? error.message
            : "Clienti mobile non disponibili.",
      },
      { status: isMobileAdminAccessError(error) ? error.status : 500 },
    );
  }
}
