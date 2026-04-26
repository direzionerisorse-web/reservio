import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

export const dynamic = "force-dynamic";
export const revalidate = 0;

type TogglePresenceBody = {
  restaurantId?: unknown;
  shiftId?: unknown;
  staffId?: unknown;
  serviceDate?: unknown;
  makePresent?: unknown;
};

function safeText(input: unknown, max = 160) {
  return String(input ?? "")
    .trim()
    .slice(0, Math.max(0, max));
}

function isISODate(input: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(input);
}

function makeSupabase() {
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

  return createClient<Database>(url, key, {
    auth: { persistSession: false },
    global: {
      headers: {
        "X-Client-Info": "wepax-staff-checkins-toggle",
      },
    },
  });
}

export async function POST(req: NextRequest) {
  let body: TogglePresenceBody;

  try {
    body = (await req.json()) as TogglePresenceBody;
  } catch {
    return NextResponse.json(
      { ok: false, reason: "invalid_json" },
      { status: 400 },
    );
  }

  const restaurantId = safeText(
    body.restaurantId ||
      req.headers.get("x-tenant-id") ||
      req.headers.get("x-restaurant-id") ||
      "",
  );

  const shiftId = safeText(body.shiftId);
  const staffId = safeText(body.staffId);
  const serviceDate = safeText(body.serviceDate, 10);
  const makePresent = body.makePresent === true;

  if (!restaurantId || !shiftId || !staffId || !serviceDate) {
    return NextResponse.json(
      { ok: false, reason: "missing_scope" },
      { status: 400 },
    );
  }

  if (!isISODate(serviceDate)) {
    return NextResponse.json(
      { ok: false, reason: "invalid_service_date" },
      { status: 400 },
    );
  }

  try {
    const supabase = makeSupabase();

    const shiftCheck = await supabase
      .from("service_shifts")
      .select("id,restaurant_id,service_date")
      .eq("id", shiftId)
      .eq("restaurant_id", restaurantId)
      .eq("service_date", serviceDate)
      .maybeSingle();

    if (shiftCheck.error) throw shiftCheck.error;

    if (!shiftCheck.data) {
      return NextResponse.json(
        { ok: false, reason: "shift_not_found" },
        { status: 404 },
      );
    }

    const staffCheck = await supabase
      .from("staff_people")
      .select("id,restaurant_id")
      .eq("id", staffId)
      .eq("restaurant_id", restaurantId)
      .maybeSingle();

    if (staffCheck.error) throw staffCheck.error;

    if (!staffCheck.data) {
      return NextResponse.json(
        { ok: false, reason: "staff_not_found" },
        { status: 404 },
      );
    }

    if (makePresent) {
      const payload = {
        restaurant_id: restaurantId,
        shift_id: shiftId,
        staff_id: staffId,
        service_date: serviceDate,
        status: "present",
        check_in_at: new Date().toISOString(),
        check_out_at: null,
      };

      const upsertRes = await supabase
        .from("service_shift_checkins")
        .upsert([payload], {
          onConflict: "shift_id,staff_id",
        })
        .select("*")
        .maybeSingle();

      if (upsertRes.error) throw upsertRes.error;

      return NextResponse.json({
        ok: true,
        mode: "present",
        checkin: upsertRes.data ?? payload,
      });
    }

    const deleteRes = await supabase
      .from("service_shift_checkins")
      .delete()
      .eq("restaurant_id", restaurantId)
      .eq("shift_id", shiftId)
      .eq("staff_id", staffId)
      .select("id,staff_id,shift_id,service_date");

    if (deleteRes.error) throw deleteRes.error;

    return NextResponse.json({
      ok: true,
      mode: "removed",
      deleted: deleteRes.data ?? [],
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "unexpected_error";

    return NextResponse.json(
      {
        ok: false,
        reason: message || "unexpected_error",
      },
      { status: message === "CONFIG" ? 500 : 500 },
    );
  }
}