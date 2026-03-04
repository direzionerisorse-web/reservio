// /app/api/cron/memory-daily/route.ts
// Cron (Vercel) che avvia il Daily Learning Loop v1:
// 1) enqueue job in ops_memory_jobs (RPC ops_enqueue_memory_job)
// 2) trigger edge function ops-memory-worker (che fa claim + rollup)
// Tenant-first: se restaurantId è presente -> 1 tenant
// Multi-tenant: se restaurantId manca -> itera N ristoranti (limit/offset) in modo safe

import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

function verifyCronAuth(
  req: NextRequest,
): { ok: boolean; debug: Record<string, any> } {
  // headers sono case-insensitive, ma teniamo fallback esplicito
  const authHeader =
    req.headers.get("authorization") || req.headers.get("Authorization") || "";

  const expectedRaw = (process.env.CRON_SECRET || "").trim();

  const isBearer = authHeader.toLowerCase().startsWith("bearer ");
  const token = isBearer ? authHeader.slice(7).trim() : "";

  const ok = expectedRaw.length > 0 && token.length > 0 && token === expectedRaw;

  // Debug SAFE: niente secret, niente token, solo presenza/lunghezze
  const debug = {
    vercelEnv: process.env.VERCEL_ENV || null,
    hasCronSecret: expectedRaw.length > 0,
    cronSecretLen: expectedRaw.length,
    hasAuthHeader: authHeader.length > 0,
    authHeaderLen: authHeader.length,
    authIsBearer: isBearer,
    tokenLen: token.length,
  };

  return { ok, debug };
}

function getEnvSupabaseUrl(): string {
  return (process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || "")
    .trim();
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

function asInt(v: string | null, fallback: number): number {
  const n = Number.parseInt(String(v ?? "").trim(), 10);
  return Number.isFinite(n) && !Number.isNaN(n) ? n : fallback;
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

async function triggerWorker(args: {
  supabaseUrl: string;
  serviceRoleKey: string;
  restaurantId: string;
  dryRun: boolean;
  enqueuedJobId: string | null;
  timeoutMs: number;
}) {
  const {
    supabaseUrl,
    serviceRoleKey,
    restaurantId,
    dryRun,
    enqueuedJobId,
    timeoutMs,
  } = args;

  const workerUrl =
    `${supabaseUrl.replace(/\/$/, "")}/functions/v1/ops-memory-worker` +
    `?restaurantId=${encodeURIComponent(restaurantId)}`;

  const ac = new AbortController();
  const t = setTimeout(() => ac.abort(), timeoutMs);

  try {
    const r = await fetch(workerUrl, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        apikey: serviceRoleKey,
        authorization: `Bearer ${serviceRoleKey}`,
      },
      body: JSON.stringify({
        source: "cron.memory-daily",
        dry_run: dryRun,
        enqueued_job_id: enqueuedJobId,
      }),
      signal: ac.signal,
    });

    let workerJson: any = null;
    try {
      workerJson = await r.json();
    } catch {
      workerJson = null;
    }

    return { workerStatus: r.status, workerJson };
  } catch (e: any) {
    // Fail-soft del trigger: lo strato superiore gestisce status=0 come worker_failed
    console.error("❌ triggerWorker fetch error:", e?.message || e);
    return { workerStatus: 0, workerJson: null };
  } finally {
    clearTimeout(t);
  }
}

async function runForRestaurant(args: {
  supabaseUrl: string;
  serviceRoleKey: string;
  restaurantId: string;
  dryRun: boolean;
  workerTimeoutMs: number;
}) {
  const {
    supabaseUrl,
    serviceRoleKey,
    restaurantId,
    dryRun,
    workerTimeoutMs,
  } = args;

  // 1) Enqueue job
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
      return {
        ok: false as const,
        error: error.message || "enqueue_failed",
        restaurantId,
        enqueuedJobId: null,
        worker_http_status: 0,
        worker: null,
      };
    }

    enqueuedJobId = typeof data === "string" ? data : null;
  }

  // 2) Trigger worker
  const { workerStatus, workerJson } = await triggerWorker({
    supabaseUrl,
    serviceRoleKey,
    restaurantId,
    dryRun,
    enqueuedJobId,
    timeoutMs: workerTimeoutMs,
  });

  if (workerStatus >= 400 || workerStatus === 0) {
    return {
      ok: false as const,
      error: "worker_failed",
      restaurantId,
      enqueuedJobId,
      worker_http_status: workerStatus,
      worker: workerJson,
    };
  }

  return {
    ok: true as const,
    restaurantId,
    enqueuedJobId,
    worker_http_status: workerStatus,
    worker: workerJson,
  };
}

export async function GET(req: NextRequest) {
  const auth = verifyCronAuth(req);

  if (!auth.ok) {
    const url = new URL(req.url);
    const debugOn = url.searchParams.get("debug") === "1";

    return NextResponse.json(
      debugOn ? { error: "Unauthorized", debug: auth.debug } : { error: "Unauthorized" },
      { status: 401 },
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

  const url = new URL(req.url);

  const restaurantId = asUuid(url.searchParams.get("restaurantId") || "");
  const dryRun = url.searchParams.get("dry") === "1";

  // Multi-tenant controls (safe defaults)
  const offset = Math.max(0, asInt(url.searchParams.get("offset"), 0));
  const hardMax = 50; // anti figuracce: default conservativo
  const requestedLimit = asInt(url.searchParams.get("limit"), hardMax);
  const limit = clamp(requestedLimit, 1, hardMax);

  // Timeout per tenant: single tenant può aspettare di più, multi-tenant più stretto
  const workerTimeoutSingle = 25_000;
  const workerTimeoutMulti = 12_000;

  try {
    // SINGLE TENANT MODE
    if (restaurantId) {
      console.log("🧠 Starting memory-daily cron...", {
        restaurantId,
        dryRun,
        mode: "single",
      });

      const r = await runForRestaurant({
        supabaseUrl,
        serviceRoleKey,
        restaurantId,
        dryRun,
        workerTimeoutMs: workerTimeoutSingle,
      });

      if (!r.ok) {
        console.error("❌ memory-daily failed (single)", r);
        return NextResponse.json(
          {
            ok: false,
            error: r.error,
            restaurantId: r.restaurantId,
            enqueuedJobId: r.enqueuedJobId,
            worker_http_status: r.worker_http_status,
            worker: r.worker,
          },
          { status: 502 },
        );
      }

      console.log("✅ memory-daily completed (single)", {
        restaurantId,
        enqueuedJobId: r.enqueuedJobId,
        workerStatus: r.worker_http_status,
      });

      return NextResponse.json(
        {
          ok: true,
          message: dryRun
            ? "Memory daily DRY run executed"
            : "Memory daily executed",
          restaurantId: r.restaurantId,
          enqueuedJobId: r.enqueuedJobId,
          worker_http_status: r.worker_http_status,
          worker: r.worker,
        },
        { status: 200 },
      );
    }

    // MULTI TENANT MODE (restaurantId missing)
    console.log("🧠 Starting memory-daily cron...", {
      dryRun,
      mode: "multi",
      limit,
      offset,
    });

    const supabase = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    // NOTE: assumiamo tabella public.restaurants(id uuid)
    // Fetch paginato: range(offset, offset+limit-1)
    const { data: rows, error: listErr } = await supabase
      .from("restaurants")
      .select("id")
      .range(offset, offset + limit - 1);

    if (listErr) {
      console.error("❌ restaurants list error:", listErr.message);
      return NextResponse.json(
        { ok: false, error: listErr.message || "list_restaurants_failed" },
        { status: 500 },
      );
    }

    const ids = (rows || [])
      .map((x: any) => asUuid(x?.id))
      .filter((x: string | null): x is string => Boolean(x));

    const results: Array<{
      restaurantId: string;
      ok: boolean;
      error?: string;
      enqueuedJobId: string | null;
      worker_http_status: number;
      worker: any;
    }> = [];

    const failed: Array<{ restaurantId: string; error: string }> = [];

    for (const rid of ids) {
      try {
        const r = await runForRestaurant({
          supabaseUrl,
          serviceRoleKey,
          restaurantId: rid,
          dryRun,
          workerTimeoutMs: workerTimeoutMulti,
        });

        if (!r.ok) {
          failed.push({ restaurantId: rid, error: r.error });
          results.push({
            restaurantId: rid,
            ok: false,
            error: r.error,
            enqueuedJobId: r.enqueuedJobId,
            worker_http_status: r.worker_http_status,
            worker: r.worker,
          });
          continue;
        }

        results.push({
          restaurantId: rid,
          ok: true,
          enqueuedJobId: r.enqueuedJobId,
          worker_http_status: r.worker_http_status,
          worker: r.worker,
        });
      } catch (e: any) {
        const msg = e?.message || "unknown_error";
        failed.push({ restaurantId: rid, error: msg });
        results.push({
          restaurantId: rid,
          ok: false,
          error: msg,
          enqueuedJobId: null,
          worker_http_status: 0,
          worker: null,
        });
      }
    }

    const processed = results.length;
    const okAll = failed.length === 0;

    console.log("✅ memory-daily completed (multi)", {
      processed,
      failed: failed.length,
      offset,
      limit,
    });

    return NextResponse.json(
      {
        ok: okAll,
        message: dryRun
          ? "Memory daily DRY run executed (multi)"
          : "Memory daily executed (multi)",
        mode: "multi",
        offset,
        limit,
        processed,
        failed,
        results,
        // hint per pagination
        next_offset: offset + limit,
      },
      { status: okAll ? 200 : 207 }, // 207 Multi-Status se qualcuno fallisce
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
      "path": "/api/cron/memory-daily",
      "schedule": "0 3 * * *" // ogni giorno alle 03:00 UTC
    }
  ]
}

NOTE:
- Se passi ?restaurantId=<uuid> -> single tenant (come prima)
- Se NON passi restaurantId -> multi-tenant paginato: ?limit=50&offset=0 (default limit=50)
- Anti-OOM/anti-timeout: limit massimo hard-coded a 50 per run.
*/