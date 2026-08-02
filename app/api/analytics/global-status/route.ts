import { NextRequest, NextResponse } from "next/server";

import { dateInTimeZone, operationalTotals } from "@/lib/reservations/core";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export const dynamic = "force-dynamic";

function response(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "cache-control": "no-store" },
  });
}

export async function GET(request: NextRequest) {
  const database = supabaseAdmin();
  if (!database) return response({ ok: false, error: "Analytics non configurate" }, 503);

  const token = (request.headers.get("authorization") || "")
    .replace(/^Bearer\s+/i, "")
    .trim();
  const restaurantId = request.nextUrl.searchParams.get("restaurant_id")?.trim();
  const date = request.nextUrl.searchParams.get("date")?.trim() || dateInTimeZone();

  if (!token) return response({ ok: false, error: "Sessione richiesta" }, 401);
  if (!restaurantId) return response({ ok: false, error: "Ristorante richiesto" }, 400);

  const { data: auth, error: authError } = await database.auth.getUser(token);
  if (authError || !auth.user) return response({ ok: false, error: "Sessione non valida" }, 401);

  const membership = await database
    .from("restaurant_members")
    .select("role")
    .eq("restaurant_id", restaurantId)
    .or(`auth_user_id.eq.${auth.user.id},user_id.eq.${auth.user.id}`)
    .maybeSingle();
  if (membership.error) {
    console.error("analytics global-status membership failed", { code: membership.error.code });
    return response({ ok: false, error: "Verifica accesso non disponibile" }, 500);
  }
  if (!membership.data) return response({ ok: false, error: "Accesso negato" }, 403);

  const reservations = await database
    .from("reservations")
    .select("pax, guests_adults, guests_children, adults, children, status")
    .eq("restaurant_id", restaurantId)
    .eq("date", date);
  if (reservations.error) {
    console.error("analytics global-status reservations failed", { code: reservations.error.code });
    return response({ ok: false, error: "Prenotazioni non disponibili" }, 502);
  }

  const settings = await database
    .from("restaurant_settings")
    .select("global_capacity")
    .eq("restaurant_id", restaurantId)
    .maybeSingle();
  if (settings.error) {
    console.error("analytics global-status settings failed", { code: settings.error.code });
    return response({ ok: false, error: "Capienza non disponibile" }, 502);
  }

  const totals = operationalTotals(reservations.data || []);
  const configuredCapacity = Number(settings.data?.global_capacity || 0);
  const capacity = configuredCapacity > 0 ? configuredCapacity : 240;
  const globalLoad = Math.min(100, Math.round((totals.pax / capacity) * 100));

  return response({ ok: true, date, globalLoad, capacity, ...totals });
}
