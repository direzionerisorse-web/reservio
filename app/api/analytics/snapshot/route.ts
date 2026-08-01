// app/api/analytics/snapshot/route.ts
// GET snapshot aggregato real-time per Centro Controllo (SOLO OGGI)

import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import {
  dateInTimeZone,
  isOperationalReservation,
  normalizeReservationStatus,
  reservationPax,
} from "@/lib/reservations/core";
import { authorizeRestaurantRequest } from "@/lib/server/restaurant-request-auth";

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
  sb: NonNullable<ReturnType<typeof supabaseAdmin>>,
): Promise<CockpitSnapshot> {
  const now = new Date();
  const today = dateInTimeZone(now);
  const currentHour = Number(
    new Intl.DateTimeFormat("it-IT", {
      timeZone: "Europe/Rome",
      hour: "2-digit",
      hour12: false,
    }).format(now),
  );

  try {
    // Leggi dati live in parallelo
    const [tablesRes, reservationsRes, queueRes, posRes] = await Promise.all([
      sb
        .from("table_occupancy")
        .select("status")
        .eq("restaurant_id", restaurantId),
      sb
        .from("reservations")
        .select(
          "id,pax,guests_adults,guests_children,adults,children,status",
        )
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

    const queryError = [tablesRes, reservationsRes, queueRes, posRes].find(
      (result) => result.error,
    )?.error;
    if (queryError) throw queryError;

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
    const allReservations = (reservationsRes.data || []) as any[];
    const reservations = allReservations.filter((reservation) =>
      isOperationalReservation(reservation.status),
    );
    const totalReservations = reservations.length;
    const totalPax = reservations.reduce(
      (s: number, r: any) => s + reservationPax(r),
      0,
    );
    const noShowCount = allReservations.filter(
      (reservation) => normalizeReservationStatus(reservation.status) === "no_show",
    ).length;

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
      noShowCount,
      lateArrivalsCount: 0,
      serviceQueueItems,
      serviceQueueCritical,
      posOpenTickets,
      posUnpaidAmount,
    };
  } catch (err) {
    console.error("calculateLiveSnapshot failed", {
      code: (err as { code?: string })?.code || "unknown",
    });
    throw err;
  }
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const restaurantId =
      searchParams.get("restaurant_id") || searchParams.get("restaurantId");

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

    const authorization = await authorizeRestaurantRequest(req, restaurantId);
    if (!authorization.ok) {
      return NextResponse.json(
        { ok: false, error: authorization.error },
        { status: authorization.status },
      );
    }

    // Calcola snapshot in real-time (SOLO OGGI)
    const liveSnapshot = await calculateLiveSnapshot(
      restaurantId,
      authorization.database,
    );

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
    console.error("analytics/snapshot error", { code: err?.code || "unknown" });
    return NextResponse.json(
      { ok: false, error: "Snapshot non disponibile" },
      { status: 500 },
    );
  }
}
