// app/api/tables/checkout/route.ts
// ============================================================================
//  WePAX — Checkout API (ADMIN)
//  - Tenant-safe (cookie-only): ogni utente opera SOLO sul proprio restaurant_id
//  - Usa supabaseAdmin (server) + scoping su table_occupancy / reservations / table_events
//  - No-store responses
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

export async function POST(req: NextRequest) {
  try {
    const sb = supabaseAdmin();
    if (!sb) return jsonNoStore({ ok: false, error: "supabaseAdmin non disponibile" }, 500);

    const restaurantId = getRestaurantIdFromCookies(req);
    if (!restaurantId) {
      return jsonNoStore(
        {
          ok: false,
          error:
            "restaurant_id mancante (cookie active-restaurant-id/restaurant_id).",
        },
        400,
      );
    }
    if (!isLikelyUuid(restaurantId)) {
      return jsonNoStore({ ok: false, error: "restaurant_id non valido" }, 400);
    }

    const body = (await req.json().catch(() => ({}))) as any;

    const tableId = body?.tableId ? String(body.tableId).trim() : "";
    const tableNumberRaw = body?.tableNumber;
    const tableNumber =
      Number.isFinite(Number(tableNumberRaw)) && Number(tableNumberRaw) > 0
        ? Number(tableNumberRaw)
        : null;

    const source = body?.source ? String(body.source).trim() : "cockpit"; // cockpit | pos | auto
    const checkoutAt = body?.checkoutAt ? String(body.checkoutAt).trim() : "";

    if (!tableId && !tableNumber) {
      return jsonNoStore(
        { ok: false, error: "tableId o tableNumber richiesto" },
        400,
      );
    }

    const checkoutTime = checkoutAt
      ? new Date(checkoutAt).toISOString()
      : new Date().toISOString();

    // --- recupero tavolo (TENANT SCOPED) ---
    const tableQuery = sb
      .from("table_occupancy")
      .select("id, restaurant_id, current_reservation_id, table_number")
      .eq("restaurant_id", restaurantId);

    const { data: table, error: tableErr } = tableId
      ? await tableQuery.eq("id", tableId).maybeSingle()
      : await tableQuery.eq("table_number", tableNumber as number).maybeSingle();

    if (tableErr || !table) {
      return jsonNoStore({ ok: false, error: "Tavolo non trovato" }, 404);
    }

    // --- aggiorna prenotazione collegata (se presente) ---
    if ((table as any).current_reservation_id) {
      await sb
        .from("reservations")
        .update({
          check_out_at: checkoutTime,
          status: "completed",
        })
        .eq("restaurant_id", restaurantId)
        .eq("id", (table as any).current_reservation_id);
    }

    // --- reset tavolo ---
    const { error: updateErr } = await sb
      .from("table_occupancy")
      .update({
        status: "available",
        guests_count: 0,
        current_reservation_id: null,
        actual_check_out: checkoutTime,
        fully_seated: false,
        fully_seated_at: null,
        updated_at: new Date().toISOString(),
      })
      .eq("restaurant_id", restaurantId)
      .eq("id", (table as any).id);

    if (updateErr) {
      return jsonNoStore({ ok: false, error: updateErr.message }, 500);
    }

    // --- audit log (TENANT SCOPED) ---
    // tabella_events ha restaurant_id (dallo screenshot)
    await sb.from("table_events").insert({
      table_id: (table as any).id,
      restaurant_id: restaurantId,
      event_type: "checkout",
      source,
      event_time: checkoutTime,
    });

    return jsonNoStore({ ok: true, restaurantId, tableId: (table as any).id });
  } catch (err: any) {
    return jsonNoStore(
      { ok: false, error: err?.message || "Errore server" },
      500,
    );
  }
}
