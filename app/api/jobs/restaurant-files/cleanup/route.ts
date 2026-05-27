import { NextRequest, NextResponse } from "next/server";

import {
  runRestaurantFilesCleanup,
  safeRestaurantFileCleanupLimit,
} from "@/lib/restaurant-files/cleanup-restaurant-files.server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

function firstNonEmptyEnv(names: string[]) {
  for (const name of names) {
    const value = (process.env[name] || "").trim();
    if (value) return { name, value };
  }

  return { name: "", value: "" };
}

function expectedSecret() {
  return firstNonEmptyEnv(["SCHEDULED_ACTIONS_SECRET", "CRON_SECRET"]);
}

function bearerToken(req: NextRequest) {
  const authorization = req.headers.get("authorization") || req.headers.get("Authorization") || "";
  const match = authorization.match(/^Bearer\s+(.+)$/i);
  return (match?.[1] || "").trim();
}

function isAuthorized(req: NextRequest) {
  const { value: secret } = expectedSecret();
  if (!secret) return false;

  return bearerToken(req) === secret || (req.headers.get("x-job-secret") || "").trim() === secret;
}

function authDebug(req: NextRequest) {
  const expected = expectedSecret();
  const token = bearerToken(req);
  const xJobSecret = (req.headers.get("x-job-secret") || "").trim();

  return {
    vercelEnv: process.env.VERCEL_ENV || null,
    hasExpectedSecret: Boolean(expected.value),
    expectedSecretSource: expected.name || null,
    expectedSecretLength: expected.value.length,
    hasAuthorizationHeader: Boolean(req.headers.get("authorization") || req.headers.get("Authorization")),
    bearerTokenLength: token.length,
    xJobSecretLength: xJobSecret.length,
  };
}

function boolParam(value: string | null) {
  const normalized = String(value || "").trim().toLowerCase();
  return normalized === "1" || normalized === "true" || normalized === "yes";
}

async function run(req: NextRequest) {
  if (!isAuthorized(req)) {
    const { searchParams } = new URL(req.url);
    const debug = boolParam(searchParams.get("debug"))
      ? {
          auth: authDebug(req),
        }
      : {};

    return NextResponse.json(
      {
        ok: false,
        error: "Unauthorized",
        dryRun: false,
        found: 0,
        deleted: 0,
        failed: 0,
        items: [],
        ...debug,
      },
      { status: 401 },
    );
  }

  const { searchParams } = new URL(req.url);
  const limit = safeRestaurantFileCleanupLimit(searchParams.get("limit"));
  const dryRun = boolParam(searchParams.get("dryRun") || searchParams.get("dry"));

  try {
    const result = await runRestaurantFilesCleanup({
      db: supabaseAdmin(),
      limit,
      dryRun,
    });

    return NextResponse.json(result, {
      status: result.ok ? 200 : 207,
      headers: {
        "cache-control": "no-store",
      },
    });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error:
          error instanceof Error
            ? error.message
            : "Pulizia file temporanei non disponibile.",
        dryRun,
        found: 0,
        deleted: 0,
        failed: 0,
        items: [],
      },
      { status: 500 },
    );
  }
}

export async function GET(req: NextRequest) {
  return run(req);
}

export async function POST(req: NextRequest) {
  return run(req);
}
