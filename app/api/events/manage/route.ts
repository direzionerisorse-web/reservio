// app/api/events/manage/route.ts
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/lib/supabase/database.types";

export const dynamic = "force-dynamic";
export const revalidate = 0;

type EventInquiryRow = {
  id: string;
  full_name: string | null;
  phone: string | null;
  email: string | null;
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

function safeText(input: unknown, max = 180) {
  return String(input ?? "")
    .trim()
    .slice(0, Math.max(0, max));
}

function safeNumber(input: unknown, fallback = 0) {
  if (typeof input === "number" && Number.isFinite(input)) {
    return Math.max(0, Math.floor(input));
  }

  if (typeof input === "string" && input.trim()) {
    const parsed = Number(input.replace(",", "."));
    if (Number.isFinite(parsed)) {
      return Math.max(0, Math.floor(parsed));
    }
  }

  return fallback;
}

function normalizeDate(input: unknown) {
  const raw = safeText(input, 20);
  if (!raw) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  return "";
}

function normalizeTime(input: unknown) {
  const raw = safeText(input, 20);
  if (!raw) return "";

  const match = raw.match(/^(\d{1,2}):(\d{2})/);
  if (!match) return "";

  const hh = Number(match[1]);
  const mm = Number(match[2]);

  if (!Number.isFinite(hh) || !Number.isFinite(mm)) return "";
  if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return "";

  return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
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

  if (!url || !key) {
    throw new Error("missing_supabase_admin_config");
  }

  return createClient<Database>(url, key, {
    auth: { persistSession: false },
    global: {
      headers: {
        "X-Client-Info": "wepax-events-manage",
      },
    },
  });
}

function normalizeInquiryRow(row: unknown): EventInquiryRow | null {
  if (!row || typeof row !== "object" || Array.isArray(row)) return null;

  const source = row as Record<string, unknown>;
  const id = safeText(source.id);
  if (!id) return null;

  const guestsTotalRaw = source.guests_total;
  const guestsTotal =
    typeof guestsTotalRaw === "number" && Number.isFinite(guestsTotalRaw)
      ? guestsTotalRaw
      : typeof guestsTotalRaw === "string" && guestsTotalRaw.trim()
        ? Number(guestsTotalRaw)
        : null;

  const metaRaw = source.meta;
  const meta =
    metaRaw && typeof metaRaw === "object" && !Array.isArray(metaRaw)
      ? (metaRaw as Record<string, unknown>)
      : null;

  return {
    id,
    full_name: safeText(source.full_name) || null,
    phone: safeText(source.phone) || null,
    email: safeText(source.email) || null,
    guests_total: Number.isFinite(guestsTotal) ? guestsTotal : null,
    preferred_date: safeText(source.preferred_date) || null,
    preferred_time: safeText(source.preferred_time) || null,
    status: safeText(source.status) || null,
    message: safeText(source.message, 5000) || null,
    event_id: safeText(source.event_id) || null,
    created_at: safeText(source.created_at) || null,
    updated_at: safeText(source.updated_at) || null,
    meta,
  };
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);

  const restaurantId = safeText(
    searchParams.get("restaurantId") ||
      req.headers.get("x-restaurant-id") ||
      req.headers.get("x-tenant-id") ||
      "",
  );

  if (!restaurantId) {
    return NextResponse.json(
      { ok: false, reason: "missing_restaurant_id", rows: [] },
      { status: 400 },
    );
  }

  try {
    const supabase = makeSupabaseAdmin();

    const { data, error } = await supabase
      .from("event_inquiries")
      .select(
        "id,full_name,phone,email,guests_total,preferred_date,preferred_time,status,message,event_id,created_at,updated_at,meta",
      )
      .eq("restaurant_id", restaurantId)
      .order("preferred_date", { ascending: true, nullsFirst: false })
      .order("preferred_time", { ascending: true, nullsFirst: false })
      .order("created_at", { ascending: false });

    if (error) {
      return NextResponse.json(
        {
          ok: false,
          reason: error.message || "event_inquiries_load_failed",
          rows: [],
        },
        { status: 500 },
      );
    }

    const rows = Array.isArray(data)
      ? data
          .map((item) => normalizeInquiryRow(item))
          .filter((item): item is EventInquiryRow => item !== null)
      : [];

    return NextResponse.json({
      ok: true,
      rows,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "unexpected_events_manage_error";

    return NextResponse.json(
      {
        ok: false,
        reason: message,
        rows: [],
      },
      { status: 500 },
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => null)) as Record<
      string,
      unknown
    > | null;

    if (!body || typeof body !== "object") {
      return NextResponse.json(
        {
          ok: false,
          reason: "Dati richiesta non validi.",
        },
        { status: 400 },
      );
    }

    const restaurantId = safeText(
      body.restaurant_id ||
        body.restaurantId ||
        req.headers.get("x-restaurant-id") ||
        req.headers.get("x-tenant-id") ||
        "",
    );

    if (!restaurantId) {
      return NextResponse.json(
        {
          ok: false,
          reason: "Ristorante mancante.",
        },
        { status: 400 },
      );
    }

    const fullName = safeText(body.full_name || body.fullName || body.name, 160);
    const phone = safeText(body.phone, 80);
    const email = safeText(body.email, 180);
    const preferredDate = normalizeDate(
      body.preferred_date || body.preferredDate || body.date,
    );
    const preferredTime = normalizeTime(
      body.preferred_time || body.preferredTime || body.time,
    );
    const guestsTotal = safeNumber(
      body.guests_total || body.guestsTotal || body.pax,
      0,
    );
    const adults = safeNumber(body.adults, 0);
    const children = safeNumber(body.children, 0);
    const eventType = safeText(
      body.event_type || body.eventType || body.event_type_label,
      120,
    );
    const preferredArea = safeText(
      body.area || body.preferred_area || body.preferredArea,
      120,
    );
    const preferredAreaId = safeText(
      body.preferred_area_id || body.preferredAreaId,
      120,
    );
    const customerId = safeText(body.customer_id || body.customerId, 120);
    const message = safeText(body.message || body.notes, 5000);
    const privacyConsent = body.privacy_consent === true;
    const marketingConsent = body.marketing_consent === true;

    if (!fullName) {
      return NextResponse.json(
        {
          ok: false,
          reason: "Nome cliente obbligatorio.",
        },
        { status: 400 },
      );
    }

    if (!phone && !email) {
      return NextResponse.json(
        {
          ok: false,
          reason: "Inserisci almeno telefono o email.",
        },
        { status: 400 },
      );
    }

    if (!preferredDate) {
      return NextResponse.json(
        {
          ok: false,
          reason: "Data evento obbligatoria.",
        },
        { status: 400 },
      );
    }

    if (!preferredTime) {
      return NextResponse.json(
        {
          ok: false,
          reason: "Ora evento obbligatoria.",
        },
        { status: 400 },
      );
    }

    if (guestsTotal <= 0 && adults + children <= 0) {
      return NextResponse.json(
        {
          ok: false,
          reason: "Inserisci il numero di persone.",
        },
        { status: 400 },
      );
    }

    const finalGuestsTotal =
      guestsTotal > 0 ? guestsTotal : Math.max(0, adults + children);

    const meta: Json = {
  source: "admin_event_new",
  event_type: eventType || null,
  event_type_label: eventType || null,
  preferred_area: preferredArea || null,
  area_label: preferredArea || null,
  preferred_area_id: preferredAreaId || null,
  customer_id: customerId || null,
  adults,
  children,
  privacy_consent: privacyConsent,
  marketing_consent: marketingConsent,
};

    const supabase = makeSupabaseAdmin();

    const { data, error } = await supabase
      .from("event_inquiries")
      .insert({
        restaurant_id: restaurantId,
        full_name: fullName,
        phone: phone || null,
        email: email || null,
        guests_total: finalGuestsTotal,
        preferred_date: preferredDate,
        preferred_time: preferredTime,
        status: "new",
        message: message || null,
        meta,
      })
      .select(
        "id,full_name,phone,email,guests_total,preferred_date,preferred_time,status,message,event_id,created_at,updated_at,meta",
      )
      .single();

    if (error) {
      return NextResponse.json(
        {
          ok: false,
          reason: error.message || "Creazione richiesta evento non riuscita.",
        },
        { status: 500 },
      );
    }

    const inquiry = normalizeInquiryRow(data);

    if (!inquiry) {
      return NextResponse.json(
        {
          ok: false,
          reason: "Richiesta creata ma risposta non leggibile.",
        },
        { status: 500 },
      );
    }

    return NextResponse.json({
      ok: true,
      inquiry,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Errore creazione richiesta evento.";

    return NextResponse.json(
      {
        ok: false,
        reason: message,
      },
      { status: 500 },
    );
  }
}
