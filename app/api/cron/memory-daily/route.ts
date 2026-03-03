// /app/api/cron/memory-daily/route.ts
// Cron (Vercel) che avvia il Daily Learning Loop v1:
// 1) enqueue job in ops_memory_jobs (RPC ops_enqueue_memory_job)
// 2) trigger edge function ops-memory-worker (che fa claim + rollup)
// Tenant-first: richiede restaurantId in querystring.

import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

function verifyCronAuth(req: NextRequest): boolean {
  const authHeader = req.headers.get("authorization");
  return authHeader === `Bearer ${process.env.CRON_SECRET}`;
}

function getEnvSupabaseUrl(): string {
  return (
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    process.env.SUPABASE_URL ||
    ""
  ).trim();
}

function getEnvServiceRoleKey(): string {
  return (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
}

function asUuid(v: string): string | null {
  const s = String(v || "").trim();
  const uuidRx =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  return uuidRx.test(s) ? s : null;
}

export async function GET(req: NextRequest) {
  if (!verifyCronAuth(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const url = new URL(req.url);
  const restaurantId = asUuid(url.searchParams.get("restaurantId") || "");
  const dryRun = url.searchParams.get("dry") === "1";

  if (!restaurantId) {
    return NextResponse.json(
      { error: "Missing or invalid restaurantId" },
      { status: 400 },
    );
  }

  const supabaseUrl = getEnvSupabaseUrl();
  const serviceRoleKey = getEnvServiceRoleKey();

  // Fail-closed: niente env = niente cron
  if (!supabaseUrl || !serviceRoleKey) {
    return NextResponse.json(
      { error: "Missing Supabase env (url/service role key)" },
      { status: 500 },
    );
  }

  try {
    console.log("🧠 Starting memory-daily cron...", {
      restaurantId,
      dryRun,
    });

    // 1) Enqueue job (tenant-first)
    // Nota: usiamo service role perché è un cron interno e deve poter scrivere/gestire jobs.
    const supabase = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    let enqueuedJobId: string | null = null;

    if (!dryRun) {
      const { data, error } = await supabase.rpc("ops_enqueue_memory_job", {
        p_restaurant_id: restaurantId,
        p_source_type: "cron.daily",
        p_source_ref: `cron.daily|${new Date().toISOString().slice(0, 10)}`,
      });

      if (error) {
        console.error("❌ ops_enqueue_memory_job error:", error.message);
        return NextResponse.json(
          { ok: false, error: error.message || "enqueue_failed" },
          { status: 500 },
        );
      }

      enqueuedJobId = typeof data === "string" ? data : null;
    }

    // 2) Trigger worker (best-effort but we prefer to know if it ran)
    const workerUrl =
      `${supabaseUrl.replace(/\/$/, "")}/functions/v1/ops-memory-worker` +
      `?restaurantId=${encodeURIComponent(restaurantId)}`;

    const ac = new AbortController();
    const t = setTimeout(() => ac.abort(), 25_000);

    let workerStatus = 0;
    let workerJson: any = null;

    try {
      const r = await fetch(workerUrl, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          apikey: serviceRoleKey,
          authorization: `Bearer ${serviceRoleKey}`,
        },
        body: JSON.stringify({
          // payload minimo, il worker usa restaurantId in query
          source: "cron.memory-daily",
          dry_run: dryRun,
          enqueued_job_id: enqueuedJobId,
        }),
        signal: ac.signal,
      });

      workerStatus = r.status;

      // prova a leggere json, ma non esplodere se non è json
      try {
        workerJson = await r.json();
      } catch {
        workerJson = null;
      }
    } finally {
      clearTimeout(t);
    }

    if (workerStatus >= 400) {
      console.error("❌ ops-memory-worker returned error", {
        workerStatus,
        workerJson,
      });

      return NextResponse.json(
        {
          ok: false,
          error: "worker_failed",
          restaurantId,
          enqueuedJobId,
          worker_http_status: workerStatus,
          worker: workerJson,
        },
        { status: 502 },
      );
    }

    console.log("✅ memory-daily completed", {
      restaurantId,
      enqueuedJobId,
      workerStatus,
    });

    return NextResponse.json(
      {
        ok: true,
        message: dryRun
          ? "Memory daily DRY run executed"
          : "Memory daily executed",
        restaurantId,
        enqueuedJobId,
        worker_http_status: workerStatus,
        worker: workerJson,
      },
      { status: 200 },
    );
  } catch (err: any) {
    console.error("⛔ Cron memory-daily error:", err);

    return NextResponse.json(
      { ok: false, error: err?.message || "Cron job failed" },
      { status: 500 },
    );
  }
}

/*
vercel.json (promemoria):

{
  "crons": [
    {
      "path": "/api/cron/memory-daily?restaurantId=64291b96-82e5-4c7f-a5d2-4b2a10e06eaf",
      "schedule": "0 3 * * *" // ogni giorno alle 03:00 UTC
    }
  ]
}

NOTE:
- tenant-first: restaurantId è obbligatorio (v1 smoke test).
- evoluzione v2: route che cicla su tutti i restaurant_id (solo dopo verifica RLS/permessi e strategy anti-OOM).
*/