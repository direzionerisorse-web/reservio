// /app/api/run-analytics/route.ts
import { NextResponse } from "next/server";
import { startAnalyticsScheduler } from "@/server/scheduler";

// ⏳ Avvia il CRON solo lato server
startAnalyticsScheduler();

export async function GET() {
  try {
    const url = `${process.env.SUPABASE_URL}/functions/v1/generate_daily_analytics`;

    const response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`,
      },
    });

    const data = await response.json();

    return Response.json({ ok: true, data });
  } catch (err: any) {
    return Response.json({ ok: false, error: err.message });
  }
}