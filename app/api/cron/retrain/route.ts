// /app/api/cron/retrain/route.ts
// Cron Vercel che lancia il retraining AI incrementale

import { NextRequest, NextResponse } from "next/server";

// Verifica che la richiesta sia da Vercel Cron (autorizzazione)
function verifyRetrainingAuth(req: NextRequest): boolean {
  const authHeader = req.headers.get("authorization");
  return authHeader === `Bearer ${process.env.CRON_SECRET}`;
}

export async function GET(req: NextRequest) {
  if (!verifyRetrainingAuth(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    console.log("🤖 Starting auto-retrain cron job...");

    // 🔁 Chiama il NUOVO endpoint di retraining incrementale
    const response = await fetch(
      `${process.env.NEXT_PUBLIC_APP_URL}/api/ai/retrain`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          // deve combaciare con quello che legge /api/ai/retrain
          "x-admin-secret": process.env.ADMIN_SECRET || "",
        },
        body: JSON.stringify({}),
      },
    );

    const result = await response.json();

    console.log("✅ Retrain job completed:", result);

    return NextResponse.json(
      {
        ok: true,
        message: "Retrain job executed",
        data: result,
      },
      { status: 200 },
    );
  } catch (err: any) {
    console.error("❌ Cron retrain error:", err);

    return NextResponse.json(
      {
        error: err.message || "Cron job failed",
      },
      { status: 500 },
    );
  }
}

/*
vercel.json (promemoria):

{
  "crons": [
    {
      "path": "/api/cron/retrain",
      "schedule": "0 2 * * 0" // ogni domenica alle 2:00 UTC
    }
  ]
}
*/
