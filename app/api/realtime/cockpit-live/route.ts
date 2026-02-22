// app/api/realtime/cockpit-live/route.ts
// ============================================================================
// WePax — Cockpit Live API PRO++++
// Endpoint unico per lo snapshot realtime del cockpit
// Single Source of Truth: lib/realtime/realtime-cockpit.ts
// ============================================================================

import { NextResponse } from "next/server";
import { buildCockpitLiveSnapshot } from "@/lib/realtime/realtime-cockpit";

// 2030: endpoint realtime → sempre dinamico (no static/cache di Next)
export const dynamic = "force-dynamic";

// ---------------------------------------------------------------------------
//  GET /api/realtime/cockpit-live
//  Params:
//    - date (opzionale) → YYYY-MM-DD
//    - restaurantId (opzionale) → uuid tenant
//      (supporta anche restaurant_id per compat)
// ---------------------------------------------------------------------------

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);

    const dateParam = searchParams.get("date") || undefined;

    const restaurantIdParam =
      searchParams.get("restaurantId") ||
      searchParams.get("restaurant_id") ||
      undefined;

    // Costruzione snapshot PRO++++ (tutta la logica è nel motore)
    const snapshot = await buildCockpitLiveSnapshot({
      date: dateParam,
      restaurantId: restaurantIdParam ?? null,
    });

    const res = NextResponse.json({
      ok: true,
      snapshot,
    });

    // 2030: snapshot realtime → no cache (browser + proxy/CDN)
    res.headers.set("Cache-Control", "private, no-store, max-age=0, must-revalidate");
    res.headers.set("Pragma", "no-cache");
    res.headers.set("Expires", "0");
    res.headers.set("Vary", "Cookie, Authorization");

    return res;
  } catch (err: any) {
    console.error("Cockpit Live API error:", err);

    const res = NextResponse.json(
      {
        ok: false,
        error: err?.message || "Errore interno Cockpit Live",
      },
      { status: 500 },
    );

    res.headers.set("Cache-Control", "private, no-store, max-age=0, must-revalidate");
    res.headers.set("Pragma", "no-cache");
    res.headers.set("Expires", "0");
    res.headers.set("Vary", "Cookie, Authorization");

    return res;
  }
}