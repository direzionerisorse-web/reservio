import { isDailyAnalyticsReservation, reservationPax } from "@/lib/reservations/core";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

type Database = NonNullable<ReturnType<typeof supabaseAdmin>>;

export type DailyAnalyticsFailureStage = "source" | "existing" | "save";

export type DailyAnalyticsResult =
  | {
      ok: true;
      data: {
        date: string;
        total_reservations: number;
        total_guests: number;
        peak_hour: string | null;
        peak_guests: number;
      };
    }
  | { ok: false; stage: DailyAnalyticsFailureStage; code: string };

function nonNegativeNumber(value: unknown) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

export async function generateDailyAnalyticsSummary(args: {
  database: Database;
  restaurantId: string;
  date: string;
}): Promise<DailyAnalyticsResult> {
  const { database, restaurantId, date } = args;
  const [areasResult, reservationsResult] = await Promise.all([
    database
      .from("restaurant_areas")
      .select("id,name")
      .eq("restaurant_id", restaurantId),
    database
      .from("reservations")
      .select(
        "area,area_id,time,pax,guests_adults,guests_children,adults,children,status,date",
      )
      .eq("restaurant_id", restaurantId)
      .eq("date", date),
  ]);

  const sourceError = areasResult.error || reservationsResult.error;
  if (sourceError) {
    return {
      ok: false,
      stage: "source",
      code: sourceError.code || "unknown",
    };
  }

  const areas = areasResult.data || [];
  const areaNamesById = new Map(
    areas.map((area) => [String(area.id), String(area.name || "Senza area")]),
  );
  const areaNamesByLabel = new Map(
    areas.map((area) => [
      String(area.name || "").trim().toLowerCase(),
      String(area.name),
    ]),
  );
  const rows = (reservationsResult.data || []).filter((reservation) =>
    isDailyAnalyticsReservation(reservation.status),
  );

  const areaPax: Record<string, number> = {};
  const hourlyPax: Record<string, number> = {};
  let totalGuests = 0;
  let totalAdults = 0;
  let totalChildren = 0;

  for (const reservation of rows) {
    const pax = reservationPax(reservation);
    totalGuests += pax;
    totalAdults += nonNegativeNumber(
      reservation.guests_adults ?? reservation.adults,
    );
    totalChildren += nonNegativeNumber(
      reservation.guests_children ?? reservation.children,
    );

    const rawArea = String(
      reservation.area_id || reservation.area || "",
    ).trim();
    const areaName =
      areaNamesById.get(rawArea) ||
      areaNamesByLabel.get(rawArea.toLowerCase()) ||
      (rawArea && !/^[0-9a-f-]{32,36}$/i.test(rawArea)
        ? rawArea
        : "Senza area");
    areaPax[areaName] = (areaPax[areaName] || 0) + pax;

    const time = String(reservation.time || "").slice(0, 5);
    if (time) hourlyPax[time] = (hourlyPax[time] || 0) + pax;
  }

  const [peakHour, peakGuests] = Object.entries(hourlyPax).reduce<
    [string | null, number]
  >(
    (peak, entry) => (entry[1] > peak[1] ? [entry[0], entry[1]] : peak),
    [null, 0],
  );
  const summary = {
    restaurant_id: restaurantId,
    date,
    total_reservations: rows.length,
    total_guests: totalGuests,
    total_adults: totalAdults,
    total_children: totalChildren,
    areas: areaPax,
    peak_hour: peakHour,
    peak_guests: peakGuests,
  };

  const existing = await database
    .from("analytics_daily_summary")
    .select("id")
    .eq("restaurant_id", restaurantId)
    .eq("date", date)
    .order("id", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (existing.error) {
    return {
      ok: false,
      stage: "existing",
      code: existing.error.code || "unknown",
    };
  }

  const saved = existing.data?.id
    ? await database
        .from("analytics_daily_summary")
        .update(summary)
        .eq("id", existing.data.id)
        .eq("restaurant_id", restaurantId)
        .select("date,total_reservations,total_guests,peak_hour,peak_guests")
        .single()
    : await database
        .from("analytics_daily_summary")
        .insert(summary)
        .select("date,total_reservations,total_guests,peak_hour,peak_guests")
        .single();
  if (saved.error) {
    return {
      ok: false,
      stage: "save",
      code: saved.error.code || "unknown",
    };
  }

  return { ok: true, data: saved.data };
}
