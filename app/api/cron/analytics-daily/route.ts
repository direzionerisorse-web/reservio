import { NextRequest, NextResponse } from "next/server";

import { generateDailyAnalyticsSummary } from "@/lib/analytics/daily-summary.server";
import {
  dateInTimeZone,
  normalizeReservationDate,
} from "@/lib/reservations/core";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

const CONCURRENCY = 5;
const MAX_RESTAURANTS_PER_RUN = 500;

function addDays(date: string, amount: number) {
  const [year, month, day] = date.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + amount))
    .toISOString()
    .slice(0, 10);
}

function isAuthorized(request: NextRequest) {
  const secret = (process.env.CRON_SECRET || "").trim();
  const authorization = request.headers.get("authorization") || "";
  return secret.length > 0 && authorization === `Bearer ${secret}`;
}

export async function GET(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  const database = supabaseAdmin();
  if (!database) {
    return NextResponse.json(
      { ok: false, error: "Analytics non configurate" },
      { status: 503 },
    );
  }

  const requestedDate = request.nextUrl.searchParams.get("date");
  const date = requestedDate
    ? normalizeReservationDate(requestedDate)
    : addDays(dateInTimeZone(), -1);
  if (!date) {
    return NextResponse.json(
      { ok: false, error: "Data non valida" },
      { status: 400 },
    );
  }

  const restaurants = await database
    .from("restaurants")
    .select("id")
    .order("id", { ascending: true })
    .limit(MAX_RESTAURANTS_PER_RUN + 1);
  if (restaurants.error) {
    console.error("analytics-daily restaurant list failed", {
      code: restaurants.error.code || "unknown",
    });
    return NextResponse.json(
      { ok: false, error: "Ristoranti non disponibili" },
      { status: 502 },
    );
  }

  const restaurantIds = (restaurants.data || []).map((row) => String(row.id));
  if (restaurantIds.length > MAX_RESTAURANTS_PER_RUN) {
    return NextResponse.json(
      {
        ok: false,
        error: "Troppi ristoranti per una singola esecuzione analytics",
        limit: MAX_RESTAURANTS_PER_RUN,
      },
      { status: 503 },
    );
  }

  const results: Array<{
    restaurant_id: string;
    ok: boolean;
    stage?: string;
    code?: string;
  }> = [];

  for (let index = 0; index < restaurantIds.length; index += CONCURRENCY) {
    const batch = restaurantIds.slice(index, index + CONCURRENCY);
    const batchResults = await Promise.all(
      batch.map(async (restaurantId) => {
        try {
          const result = await generateDailyAnalyticsSummary({
            database,
            restaurantId,
            date,
          });
          return result.ok
            ? { restaurant_id: restaurantId, ok: true }
            : {
                restaurant_id: restaurantId,
                ok: false,
                stage: result.stage,
                code: result.code,
              };
        } catch (error) {
          return {
            restaurant_id: restaurantId,
            ok: false,
            stage: "unexpected",
            code: (error as { code?: string })?.code || "unknown",
          };
        }
      }),
    );
    results.push(...batchResults);
  }

  const failures = results.filter((result) => !result.ok);
  if (failures.length) {
    console.error("analytics-daily incomplete", {
      date,
      processed: results.length,
      failed: failures.length,
    });
  }

  return NextResponse.json(
    {
      ok: failures.length === 0,
      date,
      processed: results.length,
      failed: failures.length,
      failures,
    },
    { status: failures.length ? 207 : 200 },
  );
}
