import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { runDueScheduledActions } from "@/lib/ops-scheduled-actions.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

function verifyJobAuth(req: NextRequest) {
  const authHeader = req.headers.get("authorization") || "";
  const expected =
    (process.env.SCHEDULED_ACTIONS_SECRET || process.env.CRON_SECRET || "").trim();
  const token = authHeader.toLowerCase().startsWith("bearer ")
    ? authHeader.slice(7).trim()
    : "";

  return expected.length > 0 && token.length > 0 && token === expected;
}

function asInt(value: string | null, fallback: number) {
  const n = Number.parseInt(String(value ?? "").trim(), 10);
  if (!Number.isFinite(n)) return fallback;
  return n;
}

export async function GET(req: NextRequest) {
  if (!verifyJobAuth(req)) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  const db = supabaseAdmin();
  if (!db) {
    return NextResponse.json(
      { ok: false, error: "Configurazione Supabase non disponibile." },
      { status: 500 },
    );
  }

  const url = new URL(req.url);
  const limit = Math.max(1, Math.min(100, asInt(url.searchParams.get("limit"), 20)));
  const dryRun = url.searchParams.get("dry") === "1";
  const workerId = url.searchParams.get("workerId") || "vercel-scheduled-actions";

  try {
    const result = await runDueScheduledActions({
      db,
      limit,
      dryRun,
      workerId,
    });

    return NextResponse.json(result, {
      headers: {
        "cache-control": "no-store",
      },
    });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : String(error),
      },
      { status: 500 },
    );
  }
}

export async function POST(req: NextRequest) {
  return GET(req);
}
