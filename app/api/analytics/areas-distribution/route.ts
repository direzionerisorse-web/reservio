import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";

function getSupabaseAdmin() {
  const url = process.env.SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (!url || !key) return null;
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function GET(req: NextRequest) {
  try {
    const supabase = getSupabaseAdmin();
    if (!supabase) {
      // CI/build-safe: non abbiamo segreti in GitHub Actions, quindi fail-closed ma senza rompere build
      return NextResponse.json(
        { ok: false, error: "Supabase not configured" },
        { status: 503 },
      );
    }

    const { searchParams } = new URL(req.url);
    const restaurantId = searchParams.get("restaurant_id")?.trim();

    if (!restaurantId) {
      return NextResponse.json(
        { ok: false, error: "restaurant_id required" },
        { status: 400 },
      );
    }

    // Get restaurant info (context for response/UI)
    const { data: restaurant, error: restaurantError } = await supabase
      .from("restaurants")
      .select("id, name, city, region, area_code")
      .eq("id", restaurantId)
      .is("deleted_at", null)
      .maybeSingle();

    if (restaurantError) throw restaurantError;

    // Get areas for this restaurant
    const { data: areas, error: areaError } = await supabase
      .from("areas")
      .select("id, name, restaurant_id")
      .eq("restaurant_id", restaurantId)
      .is("deleted_at", null);

    if (areaError) throw areaError;

    // Get current reservations
    const { data: reservations, error: reservationError } = await supabase
      .from("reservations")
      .select("id, area_id, pax, status, created_at")
      .eq("restaurant_id", restaurantId)
      .in("status", ["confirmed", "seated", "in_progress"]);

    if (reservationError) throw reservationError;

    const safeAreas = areas ?? [];
    const safeReservations = reservations ?? [];

    // Build distribution by area
    const distribution = safeAreas.map((area) => {
      const areaReservations = safeReservations.filter(
        (r) => r.area_id === area.id,
      );
      const totalGuests = areaReservations.reduce(
        (sum, r) => sum + (typeof r.pax === "number" ? r.pax : 0),
        0,
      );
      return {
        name: area.name,
        area_id: area.id,
        total_guests: totalGuests,
        reservation_count: areaReservations.length,
      };
    });

    return NextResponse.json({
      ok: true,
      restaurant: restaurant ?? null,
      data: distribution,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("areas-distribution error:", error);
    return NextResponse.json(
      { ok: false, error: "Failed to fetch areas distribution" },
      { status: 500 },
    );
  }
}
