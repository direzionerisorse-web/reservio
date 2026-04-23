import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";
import type { SupabaseClient } from "@supabase/supabase-js";

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

async function isRestaurantMember(params: {
  supabase: SupabaseClient;
  restaurantId: string;
  userId: string;
}): Promise<{ ok: true; role?: string | null } | { ok: false; error: string }> {
  const { supabase, restaurantId, userId } = params;

  // 1) RPC (se esiste)
  try {
    const a = await supabase.rpc("is_restaurant_member", {
      p_restaurant_id: restaurantId,
    });
    if (!a.error) {
      const allowed = typeof a.data === "boolean" ? a.data : !!a.data;
      return allowed
        ? { ok: true, role: null }
        : { ok: false, error: "Forbidden (not member of restaurant)" };
    }

    const b = await supabase.rpc("is_restaurant_member", {
      restaurant_id: restaurantId,
    });
    if (!b.error) {
      const allowed = typeof b.data === "boolean" ? b.data : !!b.data;
      return allowed
        ? { ok: true, role: null }
        : { ok: false, error: "Forbidden (not member of restaurant)" };
    }
  } catch {
    // ignore
  }

  // 2) Fallback membership table
  const { data: membership, error: memberErr } = await supabase
    .from("restaurant_members")
    .select("id, role")
    .eq("restaurant_id", restaurantId)
    .eq("user_id", userId)
    .maybeSingle();

  if (memberErr) {
    return {
      ok: false,
      error: `Membership check failed: ${memberErr.message}`,
    };
  }
  if (!membership) {
    return { ok: false, error: "Forbidden (not member of restaurant)" };
  }

  const role = (membership as { role?: string | null }).role ?? null;
  return { ok: true, role };
}

function safeJsonParse(text: string): Json | { raw: string } {
  try {
    return text ? (JSON.parse(text) as Json) : null;
  } catch {
    return { raw: text };
  }
}

function asBoolParam(v: unknown): boolean {
  if (typeof v === "boolean") return v;
  if (typeof v === "number") return v === 1;
  if (typeof v === "string") {
    const s = v.trim().toLowerCase();
    return s === "1" || s === "true" || s === "yes" || s === "on";
  }
  return false;
}

function headerSecretOk(req: Request): boolean {
  const directorSecret = process.env.DIRECTOR_NOTIFIER_SECRET;
  const hdr = (req.headers.get("x-director-secret") || "").trim();
  return !!directorSecret && !!hdr && hdr === directorSecret;
}

function getTelegramChatIdEnv(): string {
  return (
    process.env.TELEGRAM_CHAT_ID ||
    process.env.BOTFATHER_CHAT_ID ||
    ""
  ).trim();
}

async function callNotifier(params: {
  restaurantId: string;
  limit?: string | number;
  debug?: boolean;
  force?: boolean;
}) {
  const { restaurantId } = params;
  const limit = params.limit ?? 10;
  const debug = !!params.debug;
  const force = !!params.force;

  const supabaseUrl = process.env.SUPABASE_URL;
  const directorSecret = process.env.DIRECTOR_NOTIFIER_SECRET;

  if (!supabaseUrl) {
    return NextResponse.json(
      { ok: false, error: "Missing SUPABASE_URL" },
      { status: 500 },
    );
  }
  if (!directorSecret) {
    return NextResponse.json(
      {
        ok: false,
        error: "Missing DIRECTOR_NOTIFIER_SECRET",
        hint: "Configura DIRECTOR_NOTIFIER_SECRET in Next (.env.local / hosting) e rendilo IDENTICO al secret atteso dalla Edge Function ops-director-notifier.",
      },
      { status: 500 },
    );
  }

  const fnUrl =
    `${supabaseUrl.replace(/\/$/, "")}/functions/v1/ops-director-notifier` +
    `?restaurantId=${encodeURIComponent(restaurantId)}` +
    `&limit=${encodeURIComponent(String(limit))}` +
    (debug ? "&debug=1" : "") +
    (force ? "&force=1" : "");

  const res = await fetch(fnUrl, {
    method: "GET",
    headers: {
      "x-director-secret": directorSecret,
      ...(getTelegramChatIdEnv()
        ? { "x-telegram-chat-id": getTelegramChatIdEnv() }
        : {}),
      "content-type": "application/json",
    },
    cache: "no-store",
  });

  const text = await res.text();
  const payload = safeJsonParse(text) as any;

  const errStr = String(
    (payload && (payload.error || payload.message)) || "",
  ).toLowerCase();
  if (res.status === 401 || errStr.includes("unauthorized")) {
    return NextResponse.json(
      {
        ok: false,
        error: "director_notifier_unauthorized",
        hint: "Secret mismatch: il valore di DIRECTOR_NOTIFIER_SECRET in Next non coincide con quello atteso dalla Edge Function. Allinea i secrets e ridisponi.",
        edge_status: res.status,
        edge: payload ?? { raw: text },
      },
      { status: 401 },
    );
  }

  return NextResponse.json(payload, { status: res.status });
}

/**
 * Alcuni progetti hanno supabaseServer() async (Promise<Client>),
 * altri sync (Client). Qui normalizziamo senza rompere TS.
 */
async function getServerClient(): Promise<SupabaseClient | null> {
  try {
    const sb = await Promise.resolve(supabaseServer() as any);
    return (sb ?? null) as SupabaseClient | null;
  } catch {
    return null;
  }
}

async function guardAndRun(params: {
  req: Request;
  restaurantId: string;
  limit: any;
  debug: boolean;
  force: boolean;
}) {
  const { req, restaurantId, limit, debug, force } = params;

  // ✅ bypass affidabile per test con header segreto (no cookie/session richiesti)
  if (headerSecretOk(req)) {
    return await callNotifier({ restaurantId, limit, debug, force });
  }

  // CI/build-safe: supabaseServer() può essere null se mancano env
  const supabase = await getServerClient();
  if (!supabase) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "Supabase not configured (missing NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY)",
      },
      { status: 503 },
    );
  }

  // ✅ Enterprise-safe: identità autentica dal server Supabase Auth
  const { data: userData, error: userErr } = await supabase.auth.getUser();
  const user = userData?.user ?? null;

  if (userErr || !user?.id) {
    return NextResponse.json(
      { ok: false, error: "Not authenticated" },
      { status: 401 },
    );
  }

  const guard = await isRestaurantMember({
    supabase,
    restaurantId,
    userId: user.id,
  });

  if (!guard.ok) {
    return NextResponse.json(
      { ok: false, error: guard.error },
      { status: 403 },
    );
  }

  return await callNotifier({ restaurantId, limit, debug, force });
}

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const restaurantId = (url.searchParams.get("restaurantId") || "").trim();
    const limit = (url.searchParams.get("limit") || "10").trim();
    const debug = url.searchParams.get("debug") === "1";
    const force =
      url.searchParams.get("force") === "1" ||
      url.searchParams.get("test") === "1" ||
      url.searchParams.get("force") === "true" ||
      url.searchParams.get("test") === "true";

    if (!restaurantId) {
      return NextResponse.json(
        { ok: false, error: "Missing restaurantId" },
        { status: 400 },
      );
    }

    return await guardAndRun({ req, restaurantId, limit, debug, force });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "unknown error";
    return NextResponse.json({ ok: false, error: msg }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const url = new URL(req.url); // ✅ leggo anche query param su POST
    const qpForce =
      url.searchParams.get("force") ?? url.searchParams.get("test") ?? null;

    const body = await req.json().catch(() => ({}));

    const restaurantId =
      typeof body?.restaurantId === "string" ? body.restaurantId.trim() : "";
    const limit = body?.limit ?? 10;
    const debug = !!body?.debug;

    // ✅ force può arrivare da body o query param (accetta "1"/"true")
    const force =
      asBoolParam(body?.force) ||
      asBoolParam(body?.test) ||
      asBoolParam(qpForce);

    if (!restaurantId) {
      return NextResponse.json(
        { ok: false, error: "Missing restaurantId" },
        { status: 400 },
      );
    }

    return await guardAndRun({ req, restaurantId, limit, debug, force });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "unknown error";
    return NextResponse.json({ ok: false, error: msg }, { status: 500 });
  }
}
