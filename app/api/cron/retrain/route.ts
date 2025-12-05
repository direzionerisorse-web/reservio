// /api/cron/retrain/route.ts
// This runs automatically via Vercel Cron (free tier includes basic cron)
// Configure in vercel.json: see bottom of this file

import { NextRequest, NextResponse } from "next/server";

// Verifica che la richiesta sia da Vercel Cron (autorizzazione)
function verifyRetrainingAuth(req: NextRequest): boolean {
  const authHeader = req.headers.get("authorization");
  // Vercel usa un token speciale; in alternativa usa un header custom
  return authHeader === `Bearer ${process.env.CRON_SECRET}`;
}

export async function GET(req: NextRequest) {
  // Verifica autorizzazione
  if (!verifyRetrainingAuth(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    console.log("🤖 Starting auto-retrain cron job...");

    // Chiama il tuo endpoint di retraining
    const response = await fetch(
      `${process.env.NEXT_PUBLIC_APP_URL}/api/admin/retrain`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${process.env.ADMIN_SECRET}`,
        },
        body: JSON.stringify({}),
      }
    );

    const result = await response.json();

    console.log("✅ Retrain job submitted:", result);

    return NextResponse.json(
      {
        ok: true,
        message: "Retrain job queued successfully",
        data: result,
      },
      { status: 200 }
    );
  } catch (err: any) {
    console.error("❌ Cron retrain error:", err);

    return NextResponse.json(
      {
        error: err.message || "Cron job failed",
      },
      { status: 500 }
    );
  }
}

// ===== VERCEL.JSON CONFIGURATION =====
/*
{
  "crons": [
    {
      "path": "/api/cron/retrain",
      "schedule": "0 2 * * 0" // Every Sunday at 2 AM UTC
    },
    {
      "path": "/api/cron/cleanup",
      "schedule": "0 3 * * *" // Daily at 3 AM UTC
    }
  ]
}
*/

// ===== ALTERNATIVE: NODE-CRON (if hosting on your own server) =====
// Instead of Vercel Cron, install: npm install node-cron

/*
// /lib/cron-jobs.ts
import cron from "node-cron";

export function initializeCronJobs() {
  // Every Sunday at 2 AM
  cron.schedule("0 2 * * 0", async () => {
    console.log("🤖 Running weekly retrain job...");
    try {
      const response = await fetch("http://localhost:3000/api/admin/retrain", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${process.env.ADMIN_SECRET}`,
          "Content-Type": "application/json",
        },
      });

      const result = await response.json();
      console.log("✅ Retrain completed:", result);
    } catch (err) {
      console.error("❌ Retrain failed:", err);
    }
  });

  // Daily cleanup at 3 AM (remove old logs)
  cron.schedule("0 3 * * *", async () => {
    console.log("🧹 Running cleanup job...");
    // Implementation
  });
}

// Then in your server.ts or main app initialization:
// initializeCronJobs();
*/