import { NextRequest, NextResponse } from "next/server";

import { authorizeRestaurantRequest } from "@/lib/server/restaurant-request-auth";

export async function GET(request: NextRequest) {
  try {
    const restaurantId = request.nextUrl.searchParams
      .get("restaurant_id")
      ?.trim();
    if (!restaurantId) {
      return NextResponse.json(
        { ok: false, date: null, error: "Ristorante richiesto" },
        { status: 400 },
      );
    }

    const authorization = await authorizeRestaurantRequest(request, restaurantId);
    if (!authorization.ok) {
      return NextResponse.json(
        { ok: false, date: null, error: authorization.error },
        { status: authorization.status },
      );
    }

    const { data, error } = await authorization.database
      .from("analytics_daily_summary")
      .select("date")
      .eq("restaurant_id", restaurantId)
      .order("date", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) {
      console.error("last-summary query failed", { code: error.code });
      return NextResponse.json(
        { ok: false, date: null, error: "Riepilogo non disponibile" },
        { status: 502 },
      );
    }

    return NextResponse.json({ ok: true, date: data?.date ?? null });
  } catch (e) {
    console.error("last-summary error:", e);
    return NextResponse.json(
      { ok: false, date: null, error: "Internal error" },
      { status: 500 },
    );
  }
}
