import { NextRequest, NextResponse } from "next/server";

import { isOperationalReservation, reservationPax } from "@/lib/reservations/core";
import { authorizeRestaurantRequest } from "@/lib/server/restaurant-request-auth";

export async function GET(request: NextRequest) {
  const restaurantId = request.nextUrl.searchParams.get("restaurant_id")?.trim();
  if (!restaurantId) return NextResponse.json({ error: "Ristorante richiesto" }, { status: 400 });

  const authorization = await authorizeRestaurantRequest(request, restaurantId);
  if (!authorization.ok) {
    return NextResponse.json({ error: authorization.error }, { status: authorization.status });
  }

  const from = request.nextUrl.searchParams.get("from")?.trim();
  const to = request.nextUrl.searchParams.get("to")?.trim();
  const areas = await authorization.database
    .from("restaurant_areas")
    .select("id,name")
    .eq("restaurant_id", restaurantId)
    .order("name");
  if (areas.error) {
    console.error("analytics areas-distribution areas failed", { code: areas.error.code });
    return NextResponse.json({ error: "Aree non disponibili" }, { status: 502 });
  }

  let reservationsQuery = authorization.database
    .from("reservations")
    .select("area,area_id,pax,guests_adults,guests_children,adults,children,status,date")
    .eq("restaurant_id", restaurantId);
  if (from) reservationsQuery = reservationsQuery.gte("date", from);
  if (to) reservationsQuery = reservationsQuery.lte("date", to);
  const reservations = await reservationsQuery;
  if (reservations.error) {
    console.error("analytics areas-distribution reservations failed", { code: reservations.error.code });
    return NextResponse.json({ error: "Prenotazioni non disponibili" }, { status: 502 });
  }

  const operational = (reservations.data || []).filter((row) =>
    isOperationalReservation(row.status),
  );
  const data = (areas.data || []).map((area) => {
    const rows = operational.filter(
      (row) => row.area_id === area.id || (!row.area_id && row.area === area.id),
    );
    return {
      name: area.name,
      area_id: area.id,
      total_guests: rows.reduce((sum, row) => sum + reservationPax(row), 0),
      reservation_count: rows.length,
    };
  });

  return NextResponse.json({ ok: true, data });
}
