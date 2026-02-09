import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";
import type { SupabaseClient } from "@supabase/supabase-js";

type Json =
  | null
  | boolean
  | number
  | string
  | Json[]
  | { [key: string]: Json };

async function isRestaurantMember(params: {
  supabase: SupabaseClient;
  restaurantId: string;
  userId: string;
}): Promise<{ ok: true; role?: string | null } | { ok: false; error: string }> {
  const { supabase, restaurantId, userId } = params;

  // 1) Proviamo RPC (se esiste): è pulito SaaS
  // Nota: non sappiamo il nome del parametro, quindi tentiamo due varianti.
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
    // ignore, fallback sotto
  }

  // 2) Fallback: tabella membership (molto comune nei tuoi schemi)
  const { data: membership, error: memberErr } = await supabase
    .from("restaurant_members")
    .select("id, role")
    .eq("restaurant_id", restaurantId)
    .eq("user_id", userId)
    .maybeSingle();

  if (memberErr) {
    return { ok: false, error: `Membership check failed: ${memberErr.message}` };
  }
  if (!membership) {
    return { ok: false, error: "Forbidden (not member of restaurant)" };
  }

  const role = (membership as { role?: string | null }).role ?? null;
  return { ok: true, role };
}

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const restaurantId = (url.searchParams.get("restaurantId") || "").trim();
    const limit = (url.searchParams.get("limit") || "10").trim();
    const debug = url.searchParams.get("debug");

    if (!restaurantId) {
      return NextResponse.json({ ok: false, error: "Missing restaurantId" }, { status: 400 });
    }

    // 1) Supabase SSR client (cookie session) — ZERO token manuali
    // CI/build-safe: se env Supabase manca, non deve crashare durante next build
    const sb = await supabaseServer();
    if (!sb) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Supabase not configured (missing NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY)",
        },
        { status: 503 }
      );
    }
    const supabase = sb as unknown as SupabaseClient;

    const {
      data: { session },
      error: sessionErr,
    } = await supabase.auth.getSession();

    if (sessionErr || !session?.access_token) {
      return NextResponse.json({ ok: false, error: "Not authenticated" }, { status: 401 });
    }

    // 2) SaaS guard per-tenant
    const guard = await isRestaurantMember({
      supabase,
      restaurantId,
      userId: session.user.id,
    });

    if (!guard.ok) {
      return NextResponse.json({ ok: false, error: guard.error }, { status: 403 });
    }

    // 3) Call Edge Function
    const fnUrl =
      `https://xvnfqrknlrwnrelgbuju.functions.supabase.co/ops-director-notifier` +
      `?restaurantId=${encodeURIComponent(restaurantId)}` +
      `&limit=${encodeURIComponent(limit)}` +
      (debug ? "&debug=1" : "");

    const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!anon) {
      return NextResponse.json(
        { ok: false, error: "Missing NEXT_PUBLIC_SUPABASE_ANON_KEY" },
        { status: 500 }
      );
    }

    const res = await fetch(fnUrl, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${session.access_token}`,
        apikey: anon,
      },
    });

    const text = await res.text();
    let payload: Json | { raw: string };

    try {
      payload = text ? (JSON.parse(text) as Json) : null;
    } catch {
      payload = { raw: text };
    }

    return NextResponse.json(payload, { status: res.status });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "unknown error";
    return NextResponse.json({ ok: false, error: msg }, { status: 500 });
  }
}
