import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";
export const revalidate = 0;

function safeText(input: unknown, max = 160) {
  return String(input ?? "").trim().slice(0, Math.max(0, max));
}

function isIsoDate(input: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(input);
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
    throw new Error("CONFIG");
  }

  return createClient(url, key, {
    auth: { persistSession: false },
    global: { headers: { "X-Client-Info": "wepax-staff-checkins-day" } },
  });
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);

  const restaurantId = safeText(
    searchParams.get("restaurantId") ||
      req.headers.get("x-tenant-id") ||
      req.headers.get("x-restaurant-id") ||
      "",
  );

  const shiftId = safeText(searchParams.get("shiftId") || "");
  const serviceDate = safeText(searchParams.get("serviceDate") || "", 10);

  if (!restaurantId || !shiftId || !serviceDate || !isIsoDate(serviceDate)) {
    return NextResponse.json(
      { ok: false, reason: "missing_or_invalid_scope", checkins: [] },
      { status: 400 },
    );
  }

  try {
    const supabase = makeSupabaseAdmin();

    const { data, error } = await supabase
      .from("service_shift_checkins")
      .select("*")
      .eq("restaurant_id", restaurantId)
      .eq("shift_id", shiftId)
      .eq("service_date", serviceDate);

    if (error) throw error;

    return NextResponse.json({
      ok: true,
      checkins: data ?? [],
    });
  } catch (error) {
    const reason = error instanceof Error ? error.message : "unexpected_error";

    return NextResponse.json(
      { ok: false, reason, checkins: [] },
      { status: 500 },
    );
  }
}