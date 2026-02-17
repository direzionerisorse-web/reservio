// app/api/realtime-monitor/route.ts
// ============================================================================
//  WePax — Real-Time Monitor API 2026 (ADMIN)
//  Lettura stato live di oggi, tenant-safe cookie-only
// ============================================================================

import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RealtimeArea = {
  area: string;
  reservations: number;
  totalPax: number;
  checkedInPax: number;
  toArrivePax: number;
};

type RealtimeTimelinePoint = {
  time: string;
  reservations: number;
  bookedPax: number;
  checkedInPax: number;
};

type RealtimePayload = {
  ok: true;
  restaurantId: string;
  generatedAt: string;
  date: string;
  totals: {
    reservations: number;
    pax: number;
    checkedInPax: number;
    toArrivePax: number;
    waitingListCount: number;
    waitingListPax: number;
  };
  areas: RealtimeArea[];
  timeline: RealtimeTimelinePoint[];
};

function jsonNoStore(body: any, status: number = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store, max-age=0" },
  });
}

function todayISO(): string {
  const d = new Date();
  return d.toISOString().split("T")[0];
}

function normalizeStatus(status: string | null | undefined): string {
  return (status || "").toLowerCase();
}

function isCheckedIn(status: string | null | undefined): boolean {
  const s = normalizeStatus(status);
  return (
    s.includes("arriv") ||
    s.includes("check") ||
    s.includes("seated") ||
    s.includes("inhouse") ||
    s.includes("in_hotel")
  );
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

    const date = todayISO();

    // 1) PRENOTAZIONI DI OGGI (TENANT SCOPED)
    const { data: reservations, error: reservationsError } = await sb
      .from("reservations")
      .select("id, date, time, pax, area, status, restaurant_id")
      .eq("restaurant_id", restaurantId)
      .eq("date", date);

    if (reservationsError) {
      return jsonNoStore({ ok: false, error: reservationsError.message }, 500);
    }

    const resRows =
      (reservations as {
        id: string;
        date: string;
        time: string | null;
        pax: number | null;
        area: string | null;
        status: string | null;
      }[]) || [];

    // 2) WAITING LIST (TENANT SCOPED)
    // Nota: assumo waiting_list abbia restaurant_id (coerente col multi-tenant).
    const { data: waiting, error: waitingError } = await sb
      .from("waiting_list")
      .select("id, party_size, restaurant_id")
      .eq("restaurant_id", restaurantId);

    if (waitingError) {
      // non blocco tutto: restituisco comunque prenotazioni e totals senza waiting
      console.error("realtime-monitor.waiting_list error:", waitingError);
    }

    const waitingRows =
      (waiting as { id: string; party_size: number | null }[]) || [];

    const waitingListCount = waitingRows.length;
    const waitingListPax = waitingRows.reduce(
      (sum, w) => sum + (w.party_size || 0),
      0,
    );

    // 3) AGGREGAZIONI GLOBALI
    let totalReservations = 0;
    let totalPax = 0;
    let totalCheckedInPax = 0;

    for (const r of resRows) {
      const pax = r.pax || 0;
      totalReservations += 1;
      totalPax += pax;
      if (isCheckedIn(r.status)) totalCheckedInPax += pax;
    }

    const toArrivePax = Math.max(totalPax - totalCheckedInPax, 0);

    // 4) AGGREGAZIONE PER AREA
    const areaMap = new Map<
      string,
      { reservations: number; totalPax: number; checkedInPax: number }
    >();

    for (const r of resRows) {
      const key = (r.area || "Area non definita").trim();
      if (!areaMap.has(key)) {
        areaMap.set(key, { reservations: 0, totalPax: 0, checkedInPax: 0 });
      }
      const agg = areaMap.get(key)!;
      const pax = r.pax || 0;
      agg.reservations += 1;
      agg.totalPax += pax;
      if (isCheckedIn(r.status)) agg.checkedInPax += pax;
    }

    const areas: RealtimeArea[] = [];
    for (const [area, agg] of areaMap.entries()) {
      areas.push({
        area,
        reservations: agg.reservations,
        totalPax: agg.totalPax,
        checkedInPax: agg.checkedInPax,
        toArrivePax: Math.max(agg.totalPax - agg.checkedInPax, 0),
      });
    }
    areas.sort((a, b) => b.totalPax - a.totalPax);

    // 5) TIMELINE PER FASCIA ORARIA
    const timeMap = new Map<
      string,
      { reservations: number; bookedPax: number; checkedInPax: number }
    >();

    for (const r of resRows) {
      const time = (r.time || "n/d").slice(0, 5);
      if (!timeMap.has(time)) {
        timeMap.set(time, { reservations: 0, bookedPax: 0, checkedInPax: 0 });
      }
      const agg = timeMap.get(time)!;
      const pax = r.pax || 0;
      agg.reservations += 1;
      agg.bookedPax += pax;
      if (isCheckedIn(r.status)) agg.checkedInPax += pax;
    }

    const timeline: RealtimeTimelinePoint[] = [];
    for (const [time, agg] of timeMap.entries()) {
      timeline.push({
        time,
        reservations: agg.reservations,
        bookedPax: agg.bookedPax,
        checkedInPax: agg.checkedInPax,
      });
    }
    timeline.sort((a, b) => a.time.localeCompare(b.time));

    const payload: RealtimePayload = {
      ok: true,
      restaurantId,
      generatedAt: new Date().toISOString(),
      date,
      totals: {
        reservations: totalReservations,
        pax: totalPax,
        checkedInPax: totalCheckedInPax,
        toArrivePax,
        waitingListCount,
        waitingListPax,
      },
      areas,
      timeline,
    };

    return jsonNoStore(payload, 200);
  } catch (err: any) {
    return jsonNoStore(
      { ok: false, error: err?.message || "Errore interno Real-Time Monitor" },
      500,
    );
  }
}
