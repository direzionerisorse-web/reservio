// app/api/realtime/status/route.ts
// ============================================================================
//  WePAX — Realtime Status (ADMIN)
//  Cookie-only tenant gating: ogni utente vede SOLO il suo restaurant_id
// ============================================================================

import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function jsonNoStore(body: any, status: number = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store, max-age=0" },
  });
}

function isLikelyUuid(v: string) {
  return /^[0-9a-fA-F-]{32,36}$/.test(v);
}

function getCookieFromHeader(cookieHeader: string | null, name: string) {
  if (!cookieHeader) return null;
  const parts = cookieHeader.split(";").map((s) => s.trim());
  for (const p of parts) {
    const eq = p.indexOf("=");
    if (eq <= 0) continue;
    const k = p.slice(0, eq).trim();
    const v = p.slice(eq + 1).trim();
    if (k === name) return decodeURIComponent(v);
  }
  return null;
}

function getRestaurantIdFromCookies(req: NextRequest): string | null {
  const cookieHeader = req.headers.get("cookie");
  const rid =
    getCookieFromHeader(cookieHeader, "active-restaurant-id") ||
    getCookieFromHeader(cookieHeader, "restaurant_id");
  return rid && rid.trim() ? rid.trim() : null;
}

export async function GET(req: NextRequest) {
  try {
    const sb = supabaseAdmin();
    if (!sb) return jsonNoStore({ ok: false, error: "supabaseAdmin non disponibile" }, 500);

    const restaurantId = getRestaurantIdFromCookies(req);
    if (!restaurantId) {
      return jsonNoStore(
        { ok: false, error: "restaurant_id mancante (cookie)." },
        400,
      );
    }
    if (!isLikelyUuid(restaurantId)) {
      return jsonNoStore({ ok: false, error: "restaurant_id non valido" }, 400);
    }

    const today = new Date().toISOString().split("T")[0];

    const [resvRes, tablesRes] = await Promise.all([
      sb
        .from("reservations")
        .select("id,status,date,restaurant_id")
        .eq("restaurant_id", restaurantId)
        .eq("date", today),
      sb
        .from("table_occupancy")
        .select("id,status,restaurant_id")
        .eq("restaurant_id", restaurantId),
    ]);

    if (resvRes.error || tablesRes.error) {
      return jsonNoStore(
        {
          ok: false,
          error: "query_failed",
          details: {
            reservations: resvRes.error?.message || null,
            tables: tablesRes.error?.message || null,
          },
        },
        500,
      );
    }

    const reservations = (resvRes.data || []) as any[];
    const tables = (tablesRes.data || []) as any[];

    const arrivati = reservations.filter((r) => r.status === "arrived").length;
    const totali = reservations.length;
    const inArrivo = reservations.filter((r) => r.status === "pending").length;
    const waiting = reservations.filter((r) => r.status === "waiting").length;

    const tavoliOccupati = tables.filter((t) => t.status === "occupied").length;
    const tavoliLiberi = tables.filter((t) => t.status === "free").length;

    return jsonNoStore({
      ok: true,
      restaurantId,
      date: today,
      arrivati,
      totali,
      inArrivo,
      waiting,
      tavoliOccupati,
      tavoliLiberi,
      permanenzaMedia: 58, // TODO: ricavare da logs
    });
  } catch (err: any) {
    return jsonNoStore(
      { ok: false, error: String(err?.message || err) },
      500,
    );
  }
}
