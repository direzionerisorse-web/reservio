import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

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