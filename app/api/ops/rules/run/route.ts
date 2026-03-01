// app/api/ops/rules/run/route.ts
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";

type RunBody = {
  restaurant_id?: string;
  dry_run?: boolean;
  window_key?: string;
  include_global?: boolean;
  rule_ids?: string[];
  limit?: number;
};

function safeStr(x: unknown) {
  return typeof x === "string" ? x : "";
}

function safeBool(x: unknown) {
  return typeof x === "boolean" ? x : false;
}

function clampInt(n: number, min: number, max: number) {
  if (!Number.isFinite(n)) return min;
  return Math.max(min, Math.min(max, Math.trunc(n)));
}

function isUuid(s: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    s,
  );
}

function normalizeRuleIds(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  const out: string[] = [];
  for (const v of input) {
    if (typeof v !== "string") continue;
    const s = v.trim().toLowerCase();
    if (!s) continue;
    if (!isUuid(s)) continue;
    out.push(s);
  }
  return Array.from(new Set(out));
}

export async function GET() {
  return NextResponse.json({ ok: true, route: "/api/ops/rules/run" });
}

export async function OPTIONS() {
  return new Response(null, {
    status: 204,
    headers: {
      "access-control-allow-origin": "*",
      "access-control-allow-methods": "POST, GET, OPTIONS",
      "access-control-allow-headers": "content-type, authorization",
    },
  });
}

export async function POST(req: Request) {
  try {
    const supabaseUrl =
      process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
    const anonKey =
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY;

    if (!supabaseUrl || !anonKey) {
      return NextResponse.json(
        { ok: false, error: "MISSING_SUPABASE_ENV" },
        { status: 500 },
      );
    }

    // Supabase server client via cookies (sessione automatica, niente token manuali)
    const cookieStore = await cookies();
    const supabase = createServerClient(supabaseUrl, anonKey, {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          // In Route Handler si può settare cookie solo tramite NextResponse.
          // Qui non serve: stiamo solo leggendo sessione.
          // Lasciamo no-op per evitare side effects.
          for (const _ of cookiesToSet) {
            /* no-op */
          }
        },
      },
    });

    // 1) Auth: utente loggato
    const { data: userRes, error: userErr } = await supabase.auth.getUser();
    if (userErr || !userRes?.user?.id) {
      return NextResponse.json(
        { ok: false, error: "UNAUTHENTICATED" },
        { status: 401 },
      );
    }

    // 2) Body + guard
    let body: RunBody = {};
    try {
      body = (await req.json()) as RunBody;
    } catch {
      body = {};
    }

    const restaurantId = safeStr(body.restaurant_id).trim();
    if (!restaurantId) {
      return NextResponse.json(
        { ok: false, error: "MISSING_RESTAURANT_ID" },
        { status: 400 },
      );
    }

    // membership-first (fail-closed)
    const { data: memRows, error: memErr } = await supabase
      .from("restaurant_members")
      .select("id,restaurant_id,auth_user_id,role")
      .eq("restaurant_id", restaurantId)
      .eq("auth_user_id", userRes.user.id)
      .limit(1);

    if (memErr || !memRows || memRows.length === 0) {
      return NextResponse.json(
        { ok: false, error: "NOT_A_MEMBER" },
        { status: 403 },
      );
    }

    // 3) Prendiamo il token della sessione (server-side, automatico)
    const { data: sess } = await supabase.auth.getSession();
    const accessToken = sess?.session?.access_token;
    if (!accessToken) {
      return NextResponse.json(
        { ok: false, error: "NO_SESSION_TOKEN" },
        { status: 401 },
      );
    }

    // 4) Chiamiamo la Edge Function ops-rule-runner usando il token dell’utente (non manuale)
    const functionsUrl = `${supabaseUrl}/functions/v1/ops-rule-runner`;

    const payload = {
      restaurant_id: restaurantId,
      dry_run: safeBool(body.dry_run),
      window_key: safeStr(body.window_key).trim() || undefined,
      include_global: safeBool(body.include_global),
      rule_ids: normalizeRuleIds(body.rule_ids),
      limit: clampInt(Number(body.limit ?? 50), 1, 200),
    };

    const r = await fetch(functionsUrl, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify(payload),
    });

    const text = await r.text();
    let json: any = null;
    try {
      json = JSON.parse(text);
    } catch {
      json = { raw: text };
    }

    return NextResponse.json(
      { ok: r.ok, status: r.status, data: json },
      { status: r.ok ? 200 : r.status },
    );
  } catch (e: any) {
    return NextResponse.json(
      { ok: false, error: "UNHANDLED", details: String(e?.message || e) },
      { status: 500 },
    );
  }
}