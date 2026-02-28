// app/api/admin/dev/idempotency-telemetry/route.ts
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";

function jsonNoStore(body: unknown, status = 200) {
  return new NextResponse(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store, max-age=0",
    },
  });
}

function getBearerToken(req: Request): string | null {
  const h = req.headers.get("authorization") || req.headers.get("Authorization") || "";
  const m = h.match(/^Bearer\s+(.+)$/i);
  return m?.[1]?.trim() || null;
}

function isUuidLike(v: string | null): v is string {
  if (!v) return false;
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);
}

export async function GET(req: Request) {
  // DEV-ONLY: in produzione deve sparire
  if (process.env.NODE_ENV === "production") {
    return new NextResponse(null, { status: 404 });
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  // Fail-closed: se manca config, non esporre nulla
  if (!url || !anonKey || !serviceKey) {
    return jsonNoStore({ ok: false }, 403);
  }

  const token = getBearerToken(req);
  if (!token) return jsonNoStore({ ok: false }, 401);

  try {
    // 1) user dal JWT (anon client con token)
    const anon = createClient(url, anonKey);
    const userRes = await anon.auth.getUser(token);
    const user = userRes.data?.user || null;
    if (!user) return jsonNoStore({ ok: false }, 401);

    // 2) service role per membership gate (in code)
    const admin = createClient(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const reqUrl = new URL(req.url);
    const ridParam = reqUrl.searchParams.get("restaurant_id");
    const requestedRid = isUuidLike(ridParam) ? ridParam : null;

    let restaurantId: string | null = null;

    if (requestedRid) {
      // membership esplicita su rid richiesto
      const { data: m, error: mErr } = await admin
        .from("restaurant_members")
        .select("id, restaurant_id, role")
        .eq("restaurant_id", requestedRid)
        .or(`auth_user_id.eq.${user.id},user_id.eq.${user.id}`)
        .maybeSingle();

      if (mErr || !m?.restaurant_id) return jsonNoStore({ ok: false }, 403);
      restaurantId = m.restaurant_id;
    } else {
      // fallback: primo tenant dove l'utente è membro
      const { data: m, error: mErr } = await admin
        .from("restaurant_members")
        .select("restaurant_id, role")
        .or(`auth_user_id.eq.${user.id},user_id.eq.${user.id}`)
        .order("created_at", { ascending: true })
        .limit(1);

      if (mErr || !m || m.length < 1 || !m[0]?.restaurant_id) return jsonNoStore({ ok: false }, 403);
      restaurantId = m[0].restaurant_id ?? null;
    }

    if (!restaurantId) return jsonNoStore({ ok: false }, 403);

    // 3) counters in memoria (no PII, no request_id)
    const g = globalThis as unknown as {
      __WEPAX_IDEMPO__?: {
        hits?: number;
        dedupes?: number;
        byEndpoint?: Record<string, { hits: number; dedupes: number }>;
      };
    };

    const counters = g.__WEPAX_IDEMPO__ ?? { hits: 0, dedupes: 0, byEndpoint: {} };

    return jsonNoStore({
      ok: true,
      ts: new Date().toISOString(),
      restaurant_id: restaurantId,
      counters,
    });
  } catch {
    // fail-closed
    return jsonNoStore({ ok: false }, 403);
  }
}