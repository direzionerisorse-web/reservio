// app/api/realtime-monitor/route.ts
// ============================================================================
//  WePax — Real-Time Monitor API 2026
//  Lettura STATO LIVE di oggi (prenotati, check-in, in arrivo, waiting list)
//  NESSUN DATO INVENTATO: tutto derivato da Supabase (reservations + waiting_list)
// ============================================================================

import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabaseClient";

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

export async function GET() {
  try {
    const date = todayISO();

    // ============================================================
    // 1) PRENOTAZIONI DI OGGI
    // ============================================================
    const { data: reservations, error: reservationsError } = await supabase
      .from("reservations")
      .select("id, date, time, pax, area, status")
      .eq("date", date);

    if (reservationsError) {
      console.error("realtime-monitor.reservations error:", reservationsError);
      return NextResponse.json(
        { ok: false, error: reservationsError.message },
        { status: 500 }
      );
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

    // ============================================================
    // 2) WAITING LIST (tabella waiting_list)
    // ============================================================
    const { data: waiting, error: waitingError } = await supabase
      .from("waiting_list")
      .select("id, party_size");

    if (waitingError) {
      console.error("realtime-monitor.waiting_list error:", waitingError);
    }

    const waitingRows =
      (waiting as { id: string; party_size: number | null }[]) || [];

    const waitingListCount = waitingRows.length;
    const waitingListPax = waitingRows.reduce(
      (sum, w) => sum + (w.party_size || 0),
      0
    );

    // ============================================================
    // 3) AGGREGAZIONI GLOBALI
    // ============================================================
    let totalReservations = 0;
    let totalPax = 0;
    let totalCheckedInPax = 0;

    for (const r of resRows) {
      const pax = r.pax || 0;
      totalReservations += 1;
      totalPax += pax;
      if (isCheckedIn(r.status)) {
        totalCheckedInPax += pax;
      }
    }

    const toArrivePax = Math.max(totalPax - totalCheckedInPax, 0);

    // ============================================================
    // 4) AGGREGAZIONE PER AREA
    // ============================================================
    const areaMap = new Map<
      string,
      { reservations: number; totalPax: number; checkedInPax: number }
    >();

    for (const r of resRows) {
      const key = (r.area || "Area non definita").trim();
      if (!areaMap.has(key)) {
        areaMap.set(key, {
          reservations: 0,
          totalPax: 0,
          checkedInPax: 0,
        });
      }
      const agg = areaMap.get(key)!;
      const pax = r.pax || 0;
      agg.reservations += 1;
      agg.totalPax += pax;
      if (isCheckedIn(r.status)) {
        agg.checkedInPax += pax;
      }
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

    // ============================================================
    // 5) TIMELINE PER FASCIA ORARIA (OGGI)
    // ============================================================
    const timeMap = new Map<
      string,
      { reservations: number; bookedPax: number; checkedInPax: number }
    >();

    for (const r of resRows) {
      const time = (r.time || "n/d").slice(0, 5); // HH:MM
      if (!timeMap.has(time)) {
        timeMap.set(time, {
          reservations: 0,
          bookedPax: 0,
          checkedInPax: 0,
        });
      }
      const agg = timeMap.get(time)!;
      const pax = r.pax || 0;
      agg.reservations += 1;
      agg.bookedPax += pax;
      if (isCheckedIn(r.status)) {
        agg.checkedInPax += pax;
      }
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

    return NextResponse.json(payload, { status: 200 });
  } catch (err: any) {
    console.error("realtime-monitor fatal error:", err);
    return NextResponse.json(
      { ok: false, error: err?.message || "Errore interno Real-Time Monitor" },
      { status: 500 }
    );
  }
}
