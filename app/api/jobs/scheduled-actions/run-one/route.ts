import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { runScheduledActionById } from "@/lib/ops-scheduled-actions.server";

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

function compactText(value: unknown, max = 160) {
  return String(value || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, Math.max(0, max));
}

async function readBody(req: NextRequest) {
  const raw = await req.text().catch(() => "");
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

export async function POST(req: NextRequest) {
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
  const body = await readBody(req);
  const id = compactText(body.id || body.scheduledActionId || url.searchParams.get("id"), 120);
  const dryRun = url.searchParams.get("dry") === "1" || body.dryRun === true;
  const workerId = compactText(
    body.workerId || url.searchParams.get("workerId"),
    80,
  ) || "qstash-scheduled-actions";

  if (!id) {
    return NextResponse.json(
      { ok: false, error: "scheduled_action_id mancante" },
      { status: 400 },
    );
  }

  try {
    const result = await runScheduledActionById({
      db,
      id,
      dryRun,
      workerId,
    });
    const resultRecord =
      result && typeof result === "object" && !Array.isArray(result)
        ? (result as Record<string, unknown>)
        : {};
    const ok = resultRecord.ok === true;
    const skipped = resultRecord.skipped === true;
    const status = ok || skipped ? 200 : 500;

    return NextResponse.json(result, {
      status,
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

export async function GET(req: NextRequest) {
  return POST(req);
}
