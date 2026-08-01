import { NextRequest, NextResponse } from "next/server";

import { generateDailyAnalyticsSummary } from "@/lib/analytics/daily-summary.server";
import {
  dateInTimeZone,
  normalizeReservationDate,
} from "@/lib/reservations/core";
import { authorizeRestaurantRequest } from "@/lib/server/restaurant-request-auth";

function addDays(date: string, amount: number) {
  const [year, month, day] = date.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + amount))
    .toISOString()
    .slice(0, 10);
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    const restaurantId = String(body?.restaurant_id || "").trim();
    if (!restaurantId) {
      return NextResponse.json(
        { ok: false, error: "Ristorante richiesto" },
        { status: 400 },
      );
    }

    const authorization = await authorizeRestaurantRequest(
      request,
      restaurantId,
    );
    if (!authorization.ok) {
      return NextResponse.json(
        { ok: false, error: authorization.error },
        { status: authorization.status },
      );
    }
    if (!["owner", "admin"].includes(authorization.role.toLowerCase())) {
      return NextResponse.json(
        { ok: false, error: "Ruolo non autorizzato" },
        { status: 403 },
      );
    }

    const requestedDate = body?.date
      ? normalizeReservationDate(body.date)
      : addDays(dateInTimeZone(), -1);
    if (!requestedDate) {
      return NextResponse.json(
        { ok: false, error: "Data non valida" },
        { status: 400 },
      );
    }

    const result = await generateDailyAnalyticsSummary({
      database: authorization.database,
      restaurantId,
      date: requestedDate,
    });
    if (!result.ok) {
      console.error("run-analytics generation failed", {
        stage: result.stage,
        code: result.code,
      });
      const message =
        result.stage === "source"
          ? "Dati analytics non disponibili"
          : result.stage === "existing"
            ? "Storico non disponibile"
            : "Salvataggio storico non riuscito";
      return NextResponse.json(
        { ok: false, error: message },
        { status: 502 },
      );
    }

    return NextResponse.json({ ok: true, data: result.data });
  } catch (error) {
    console.error("run-analytics failed", {
      code: (error as { code?: string })?.code || "unknown",
    });
    return NextResponse.json(
      { ok: false, error: "Generazione storico non riuscita" },
      { status: 500 },
    );
  }
}
