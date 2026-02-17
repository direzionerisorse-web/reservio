// /app/api/run-analytics/route.ts

import { startAnalyticsScheduler } from "@/server/scheduler";

// ⏳ Avvia il CRON solo lato server
startAnalyticsScheduler();

export async function GET() {
  try {
    const base = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!base || !key) {
      return Response.json(
        {
          ok: false,
          error: "Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY",
        },
        { status: 500 },
      );
    }

    const url = `${base}/functions/v1/generate_daily_analytics`;

    const response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
      },
    });

    const data = await response.json();

    return Response.json({ ok: true, data });
  } catch (err: any) {
    return Response.json(
      { ok: false, error: err?.message ?? String(err) },
      { status: 500 },
    );
  }
}
