// app/api/analytics/snapshot/route.ts
// GET snapshot aggregato real-time per Centro Controllo (SOLO OGGI)

import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface CockpitSnapshot {
  restaurantId: string;
  date: string;
  hour: number;
  occupancyPercent: number;
  inHousePax: number;
  avgTimeOccupied: number;
  tablesFree: number;
  tablesOccupied: number;
  tablesBlocked: number;
  totalReservations: number;
  noShowCount: number;
  lateArrivalsCount: number;
  serviceQueueItems: number;
  serviceQueueCritical: number;
  posOpenTickets: number;
  posUnpaidAmount: number;
}

function isLikelyUuid(v: string) {
  // loose UUID v4-ish validation (enterprise-safe, non blocca formati futuri troppo aggressivamente)
  return /^[0-9a-fA-F-]{32,36}$/.test(v);
}

async function calculateLiveSnapshot(
  restaurantId: string,
): Promise<CockpitSnapshot> {
  const sb = supabaseAdmin();
  const now = new Date();
  const today = now.toISOString().split("T")[0];
  const currentHour = now.getHours();

  if (!sb) {
    // fail-closed: in server route dobbiamo avere admin client disponibile
    return {
      restaurantId,
      date: today,
      hour: currentHour,
      occupancyPercent: 0,
      inHousePax: 0,
      avgTimeOccupied: 0,
      tablesFree: 0,
      tablesOccupied: 0,
      tablesBlocked: 0,
      totalReservations: 0,
      noShowCount: 0,
      lateArrivalsCount: 0,
      serviceQueueItems: 0,
      serviceQueueCritical: 0,
      posOpenTickets: 0,
      posUnpaidAmount: 0,
    };
  }

  try {
    // Leggi dati live in parallelo
    const [tablesRes, reservationsRes, queueRes, posRes] = await Promise.all([
      sb
        .from("table_occupancy")
        .select("status")
        .eq("restaurant_id", restaurantId),
      sb
        .from("reservations")
        .select("id, pax, status")
        .eq("restaurant_id", restaurantId)
        .eq("date", today),
      sb
        .from("service_queue")
        .select("id, minutes")
        .eq("restaurant_id", restaurantId),
      sb
        .from("pos_table_state")
        .select("has_order, amount, paid")
        .eq("restaurant_id", restaurantId),
    ]);

    // Elabora tabelle
    const tables = (tablesRes.data || []) as any[];
    const tablesFree = tables.filter((t: any) =>
      String(t.status || "")
        .toLowerCase()
        .includes("free"),
    ).length;
    const tablesOccupied = tables.filter((t: any) =>
      String(t.status || "")
        .toLowerCase()
        .includes("occupied"),
    ).length;
    const tablesBlocked = tables.filter((t: any) =>
      String(t.status || "")
        .toLowerCase()
        .includes("blocked"),
    ).length;
    const totalTables = tables.length || 1;

    // Elabora prenotazioni
    const reservations = (reservationsRes.data || []) as any[];
    const totalReservations = reservations.length;
    const totalPax = reservations.reduce(
      (s: number, r: any) => s + (r.pax || 0),
      0,
    );

    // Queue service
    const queue = (queueRes.data || []) as any[];
    const serviceQueueItems = queue.length;
    const serviceQueueCritical = queue.filter(
      (q: any) => (q.minutes || 0) >= 3,
    ).length;

    // POS
    const posList = (posRes.data || []) as any[];
    const posOpenTickets = posList.filter(
      (p: any) => p.has_order && !p.paid,
    ).length;
    const posUnpaidAmount = posList
      .filter((p: any) => !p.paid)
      .reduce((s: number, p: any) => s + (p.amount || 0), 0);

    const occupancyPercent =
      totalTables > 0 ? Math.round((tablesOccupied / totalTables) * 100) : 0;

    return {
      restaurantId,
      date: today,
      hour: currentHour,
      occupancyPercent,
      inHousePax: totalPax,
      avgTimeOccupied: 0,
      tablesFree,
      tablesOccupied,
      tablesBlocked,
      totalReservations,
      noShowCount: 0,
      lateArrivalsCount: 0,
      serviceQueueItems,
      serviceQueueCritical,
      posOpenTickets,
      posUnpaidAmount,
    };
  } catch (err) {
    console.error("calculateLiveSnapshot error:", err);
    return {
      restaurantId,
      date: today,
      hour: currentHour,
      occupancyPercent: 0,
      inHousePax: 0,
      avgTimeOccupied: 0,
      tablesFree: 0,
      tablesOccupied: 0,
      tablesBlocked: 0,
      totalReservations: 0,
      noShowCount: 0,
      lateArrivalsCount: 0,
      serviceQueueItems: 0,
      serviceQueueCritical: 0,
      posOpenTickets: 0,
      posUnpaidAmount: 0,
    };
  }
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const restaurantId = searchParams.get("restaurantId");

    if (!restaurantId) {
      return NextResponse.json(
        { ok: false, error: "restaurantId richiesto" },
        { status: 400 },
      );
    }

    if (!isLikelyUuid(restaurantId)) {
      return NextResponse.json(
        { ok: false, error: "restaurantId non valido" },
        { status: 400 },
      );
    }

    // Calcola snapshot in real-time (SOLO OGGI)
    const liveSnapshot = await calculateLiveSnapshot(restaurantId);

    // no-store: snapshot “live”, non vogliamo cache di edge/browser
    return NextResponse.json(
      { ok: true, snapshot: liveSnapshot, realtime: true },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store, max-age=0",
        },
      },
    );
  } catch (err: any) {
    console.error("analytics/snapshot error:", err);
    return NextResponse.json(
      { ok: false, error: String(err?.message || err) },
      { status: 500 },
    );
  }
}
