// app/api/realtime/cockpit-live/route.ts
// ============================================================================
// WePax — Cockpit Live API PRO++++
// Endpoint unico per lo snapshot realtime del cockpit
// Single Source of Truth: lib/realtime/realtime-cockpit.ts
// ============================================================================

import { NextResponse } from "next/server";
import { buildCockpitLiveSnapshot } from "@/lib/realtime/realtime-cockpit";

// ---------------------------------------------------------------------------
//  GET /api/realtime/cockpit-live
//  Params:
//    - date (opzionale) → YYYY-MM-DD
// ---------------------------------------------------------------------------

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const dateParam = searchParams.get("date") || undefined;

    // Costruzione snapshot PRO++++ (tutta la logica è nel motore)
    const snapshot = await buildCockpitLiveSnapshot({
      date: dateParam,
    });

    return NextResponse.json({
      ok: true,
      snapshot,
    });
  } catch (err: any) {
    console.error("Cockpit Live API error:", err);

    return NextResponse.json(
      {
        ok: false,
        error: err?.message || "Errore interno Cockpit Live",
      },
      { status: 500 },
    );
  }
}
