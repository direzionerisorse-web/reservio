import { NextRequest, NextResponse } from "next/server";

import { authorizeRestaurantRequest } from "@/lib/server/restaurant-request-auth";

export async function GET(request: NextRequest) {
  const restaurantId =
    request.nextUrl.searchParams.get("restaurant_id")?.trim() ||
    request.headers.get("x-tenant-id")?.trim();
  if (!restaurantId) {
    return NextResponse.json({ error: "Ristorante richiesto" }, { status: 400 });
  }

  const authorization = await authorizeRestaurantRequest(request, restaurantId);
  if (!authorization.ok) {
    return NextResponse.json({ error: authorization.error }, { status: authorization.status });
  }

  const from = request.nextUrl.searchParams.get("from")?.trim();
  const to = request.nextUrl.searchParams.get("to")?.trim();
  let query = authorization.database
    .from("analytics_daily_summary")
    .select("id,date,total_reservations,total_guests,peak_hour,peak_guests")
    .eq("restaurant_id", restaurantId);
  if (from) query = query.gte("date", from);
  if (to) query = query.lte("date", to);

  const result = await query.order("date", { ascending: true });
  if (result.error) {
    console.error("analytics history failed", { code: result.error.code });
    return NextResponse.json({ error: "Storico non disponibile" }, { status: 502 });
  }
  return NextResponse.json({ data: result.data || [] });
}
