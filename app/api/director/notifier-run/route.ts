import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";
import { createClient } from "@supabase/supabase-js";
import type { SupabaseClient } from "@supabase/supabase-js";

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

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
  //    Robust: alcuni schemi usano user_id, altri auth_user_id
  const tryMembership = async (userCol: "user_id" | "auth_user_id") => {
    try {
      const { data, error } = await supabase
        .from("restaurant_members")
        .select("id, role")
        .eq("restaurant_id", restaurantId)
        .eq(userCol, userId)
        .maybeSingle();

      return { data, error };
    } catch (e: any) {
      return {
        data: null,
        error: { message: e?.message || "Membership check failed" },
      } as any;
    }
  };

  const first = await tryMembership("user_id");
  if (first?.error) {
    // se la colonna non esiste o altra anomalia, proviamo l’altra
    const second = await tryMembership("auth_user_id");
    if (second?.error) {
      return {
        ok: false,
        error: `Membership check failed: ${second.error.message}`,
      };
    }
    if (!second?.data) {
      return { ok: false, error: "Forbidden (not member of restaurant)" };
    }
    const role = (second.data as { role?: string | null }).role ?? null;
    return { ok: true, role };
  }

  if (!first?.data) {
    // non membro via user_id -> proviamo auth_user_id
    const second = await tryMembership("auth_user_id");
    if (second?.error) {
      return {
        ok: false,
        error: `Membership check failed: ${second.error.message}`,
      };
    }
    if (!second?.data) {
      return { ok: false, error: "Forbidden (not member of restaurant)" };
    }
    const role = (second.data as { role?: string | null }).role ?? null;
    return { ok: true, role };
  }

  const role = (first.data as { role?: string | null }).role ?? null;
  return { ok: true, role };
}

function extractBearerToken(req: Request): string {
  const h =
    req.headers.get("authorization") || req.headers.get("Authorization") || "";
  if (!h) return "";
  const m = h.match(/^Bearer\s+(.+)$/i);
  return m ? m[1].trim() : "";
}

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const restaurantId = (url.searchParams.get("restaurantId") || "").trim();
    const limit = (url.searchParams.get("limit") || "10").trim();
    const debug = url.searchParams.get("debug"); // qualsiasi valore => debug attivo
    const force = url.searchParams.get("force"); // qualsiasi valore => bypass cooldown lato edge

    if (!restaurantId) {
      return NextResponse.json(
        { ok: false, error: "Missing restaurantId" },
        { status: 400 },
      );
    }

    const supabaseUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim();
    const anon = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "").trim();

    if (!supabaseUrl || !anon) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Supabase not configured (missing NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY)",
        },
        { status: 503 },
      );
    }

    // 1) Token opzionale: se presente, usiamo auth via Bearer (non dipende dai cookie SSR)
    const bearer = extractBearerToken(req);

    // 2) Supabase client per membership check:
    //    - se bearer presente => client per-request con Authorization header (RLS OK)
    //    - altrimenti => supabaseServer() (cookie SSR)
    let supabase: SupabaseClient;
    let userId = "";

    if (bearer) {
      supabase = createClient(supabaseUrl, anon, {
        global: {
          headers: {
            Authorization: `Bearer ${bearer}`,
            apikey: anon,
          },
        },
      });

      const {
        data: { user },
        error: userErr,
      } = await supabase.auth.getUser(bearer);

      if (userErr || !user?.id) {
        return NextResponse.json(
          { ok: false, error: "Not authenticated" },
          { status: 401 },
        );
      }
      userId = user.id;
    } else {
      // Cookie SSR path
      const sb = await supabaseServer();
      if (!sb) {
        return NextResponse.json(
          {
            ok: false,
            error:
              "Supabase not configured (missing NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY)",
          },
          { status: 503 },
        );
      }
      supabase = sb as unknown as SupabaseClient;

      const {
        data: { user },
        error: userErr,
      } = await supabase.auth.getUser();

      if (userErr || !user?.id) {
        return NextResponse.json(
          { ok: false, error: "Not authenticated" },
          { status: 401 },
        );
      }
      userId = user.id;
    }

    // 3) SaaS guard per-tenant (membership-first)
    const guard = await isRestaurantMember({
      supabase,
      restaurantId,
      userId,
    });

    if (!guard.ok) {
      return NextResponse.json(
        { ok: false, error: guard.error },
        { status: 403 },
      );
    }

    // 4) Call Edge Function
    // NB: Authorization per edge = bearer se presente; altrimenti proviamo sessione SSR
    let accessToken = bearer;

    if (!accessToken) {
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        accessToken = session?.access_token ?? "";
      } catch {
        // ignore
      }
    }

    if (!accessToken) {
      return NextResponse.json(
        {
          ok: false,
          error: "Missing Authorization Bearer token",
          hint:
            "Chiamata non autorizzata. Passa Authorization: Bearer <access_token> (UI lo fa automaticamente dal Director Lab).",
        },
        { status: 401 },
      );
    }

    const fnUrl =
      `https://xvnfqrknlrwnrelgbuju.functions.supabase.co/ops-director-notifier` +
      `?restaurantId=${encodeURIComponent(restaurantId)}` +
      `&limit=${encodeURIComponent(limit)}` +
      (debug ? "&debug=1" : "") +
      (force ? "&force=1" : "");

    const res = await fetch(fnUrl, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        apikey: anon,
      },
      cache: "no-store",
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