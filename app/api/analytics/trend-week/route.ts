import { NextRequest, NextResponse } from "next/server";

import { dateInTimeZone, isOperationalReservation } from "@/lib/reservations/core";
import { authorizeRestaurantRequest } from "@/lib/server/restaurant-request-auth";

function addDays(isoDate: string, amount: number) {
  const [year, month, day] = isoDate.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + amount));
  return date.toISOString().slice(0, 10);
}

export async function GET(request: NextRequest) {
  const restaurantId = request.nextUrl.searchParams.get("restaurant_id")?.trim();
  if (!restaurantId) return NextResponse.json({ error: "Ristorante richiesto" }, { status: 400 });

  const authorization = await authorizeRestaurantRequest(request, restaurantId);
  if (!authorization.ok) {
    return NextResponse.json({ error: authorization.error }, { status: authorization.status });
  }

  const toDate = request.nextUrl.searchParams.get("to")?.trim() || dateInTimeZone();
  const fromDate = addDays(toDate, -6);
  const query = await authorization.database
    .from("reservations")
    .select("date,status")
    .eq("restaurant_id", restaurantId)
    .gte("date", fromDate)
    .lte("date", toDate)
    .order("date", { ascending: true });

  if (query.error) {
    console.error("analytics trend-week failed", { code: query.error.code });
    return NextResponse.json({ error: "Trend non disponibile" }, { status: 502 });
  }

  const dates = Array.from({ length: 7 }, (_, index) => addDays(fromDate, index));
  const valuesByDate = new Map(dates.map((date) => [date, 0]));
  for (const row of query.data || []) {
    if (!isOperationalReservation(row.status)) continue;
    const date = String(row.date || "");
    if (valuesByDate.has(date)) valuesByDate.set(date, (valuesByDate.get(date) || 0) + 1);
  }

  const labels = dates.map((date) =>
    new Intl.DateTimeFormat("it-IT", { weekday: "short", timeZone: "Europe/Rome" })
      .format(new Date(`${date}T12:00:00Z`))
      .replace(".", ""),
  );
  return NextResponse.json({ labels, values: dates.map((date) => valuesByDate.get(date) || 0) });
}
