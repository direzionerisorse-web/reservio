// lib/supabase-tables.ts
// Estensione delle queries Supabase per gestione tavoli

import type { SupabaseClient } from "@supabase/supabase-js";

// ======================================================
// INTERNAL: pick Supabase client
// - Client-side: lazy dynamic import of ./supabaseClient (avoid server bundling)
// - Server-side: requires sb injected (fail-closed)
// ======================================================

async function getClientOrThrow(sb?: SupabaseClient): Promise<SupabaseClient> {
  if (sb) return sb;

  // In server env, do not try to load client singleton
  if (typeof window === "undefined") {
    throw new Error(
      "supabase-tables: missing SupabaseClient. On server, pass sb explicitly.",
    );
  }

  // Lazy import only in browser
  const mod = await import("./supabaseClient");
  return mod.supabase as SupabaseClient;
}

// ======================================================
// TAVOLI - OCCUPANCY (STATO ATTUALE)
// ======================================================

export const getTableOccupancy = async (areaId?: string, sb?: SupabaseClient) => {
  try {
    const client = await getClientOrThrow(sb);

    let query = client
      .from("table_occupancy")
      .select("*, restaurant_areas(name)")
      .order("table_number", { ascending: true });

    if (areaId) {
      query = query.eq("area_id", areaId);
    }

    const { data, error } = await query;

    if (error) throw error;
    return { occupancy: data || [], error: null };
  } catch (error) {
    return { occupancy: [], error };
  }
};

export const updateTableStatus = async (
  tableId: string,
  status: "available" | "occupied" | "arriving" | "extended_stay" | "reserved",
  metadata?: {
    reservationId?: string;
    checkInTime?: string;
    guestsCount?: number;
  },
  sb?: SupabaseClient,
) => {
  try {
    const client = await getClientOrThrow(sb);

    const payload: any = {
      status,
      updated_at: new Date().toISOString(),
    };

    if (metadata?.reservationId)
      payload.current_reservation_id = metadata.reservationId;
    if (metadata?.checkInTime) payload.check_in_time = metadata.checkInTime;
    if (metadata?.guestsCount) payload.guests_count = metadata.guestsCount;

    const { data, error } = await client
      .from("table_occupancy")
      .update(payload)
      .eq("id", tableId)
      .select()
      .single();

    if (error) throw error;
    return { table: data, error: null };
  } catch (error) {
    return { table: null, error };
  }
};

export const checkInTable = async (
  tableId: string,
  reservationId: string,
  guestsCount: number,
  sb?: SupabaseClient,
) => {
  try {
    const client = await getClientOrThrow(sb);

    const nowIso = new Date().toISOString();

    const { data, error } = await client
      .from("table_occupancy")
      .update({
        status: "occupied",
        current_reservation_id: reservationId,
        check_in_time: nowIso,
        guests_count: guestsCount,
        updated_at: nowIso,
      })
      .eq("id", tableId)
      .select()
      .single();

    if (error) throw error;

    // Crea log
    await createTableLog(
      {
        tableId,
        reservationId,
        checkInTime: nowIso,
        guestsCount,
      },
      client,
    );

    return { table: data, error: null };
  } catch (error) {
    return { table: null, error };
  }
};

export const checkOutTable = async (tableId: string, sb?: SupabaseClient) => {
  try {
    const client = await getClientOrThrow(sb);

    // Prendi i dati della tabella prima del checkout
    const { data: tableData } = await client
      .from("table_occupancy")
      .select("*")
      .eq("id", tableId)
      .single();

    const nowIso = new Date().toISOString();

    // Aggiorna status a available
    const { data, error } = await client
      .from("table_occupancy")
      .update({
        status: "available",
        current_reservation_id: null,
        check_in_time: null,
        guests_count: null,
        actual_check_out: nowIso,
        updated_at: nowIso,
      })
      .eq("id", tableId)
      .select()
      .single();

    if (error) throw error;

    // Aggiorna il log con check-out time
    if (tableData?.current_reservation_id) {
      const checkInTime = new Date(tableData.check_in_time).getTime();
      const checkOutTime = Date.now();
      const durationMinutes = Math.floor((checkOutTime - checkInTime) / 60000);

      await client
        .from("interaction_logs")
        .update({
          check_out_time: nowIso,
          duration_minutes: durationMinutes,
        })
        .eq("reservation_id", tableData.current_reservation_id)
        .eq("table_number", tableData.table_number);
    }

    return { table: data, error: null };
  } catch (error) {
    return { table: null, error };
  }
};

export const getTableDuration = (checkInTime: string): number => {
  if (!checkInTime) return 0;
  const checkIn = new Date(checkInTime).getTime();
  const now = Date.now();
  return Math.floor((now - checkIn) / 60000); // minuti
};

export const isExtendedStay = (checkInTime: string): boolean => {
  const durationMinutes = getTableDuration(checkInTime);
  return durationMinutes >= 120; // 2 ore
};

// ======================================================
// TAVOLI - LOGS (STORICO)
// ======================================================

export const createTableLog = async (
  data: {
    tableId?: string;
    tableNumber?: number;
    areaId?: string;
    reservationId?: string;
    customerName?: string;
    checkInTime: string;
    guestsCount?: number;
  },
  sb?: SupabaseClient,
) => {
  try {
    const client = await getClientOrThrow(sb);

    const { error } = await client.from("interaction_logs").insert([
      {
        table_number: data.tableNumber,
        area_id: data.areaId,
        reservation_id: data.reservationId,
        customer_name: data.customerName,
        check_in_time: data.checkInTime,
        guests_count: data.guestsCount,
      },
    ]);

    if (error) throw error;
    return { error: null };
  } catch (error) {
    return { error };
  }
};

export const getTableLogs = async (
  areaId?: string,
  dateFrom?: string,
  sb?: SupabaseClient,
) => {
  try {
    const client = await getClientOrThrow(sb);

    let query = client
      .from("interaction_logs")
      .select("*")
      .order("created_at", { ascending: false });

    if (areaId) {
      query = query.eq("area_id", areaId);
    }

    if (dateFrom) {
      query = query.gte("created_at", dateFrom);
    }

    const { data, error } = await query;

    if (error) throw error;
    return { logs: data || [], error: null };
  } catch (error) {
    return { logs: [], error };
  }
};

// ======================================================
// STATISTICHE
// ======================================================

export const getOccupancyStats = async (areaId?: string, sb?: SupabaseClient) => {
  try {
    const client = await getClientOrThrow(sb);

    let query = client.from("table_occupancy").select("*");

    if (areaId) {
      query = query.eq("area_id", areaId);
    }

    const { data, error } = await query;

    if (error) throw error;

    const stats = {
      total: data?.length || 0,
      available: data?.filter((t) => t.status === "available").length || 0,
      occupied: data?.filter((t) => t.status === "occupied").length || 0,
      arriving: data?.filter((t) => t.status === "arriving").length || 0,
      extendedStay:
        data?.filter((t) => t.status === "extended_stay").length || 0,
      occupancyRate: data
        ? (
            (data.filter((t) => t.status !== "available").length / data.length) *
            100
          ).toFixed(1)
        : 0,
    };

    return { stats, error: null };
  } catch (error) {
    return { stats: null, error };
  }
};

export const getAverageDuration = async (
  areaId?: string,
  sb?: SupabaseClient,
) => {
  try {
    const client = await getClientOrThrow(sb);

    let query = client
      .from("interaction_logs")
      .select("duration_minutes")
      .not("duration_minutes", "is", null);

    if (areaId) {
      query = query.eq("area_id", areaId);
    }

    const { data, error } = await query;

    if (error) throw error;

    const average =
      data && data.length > 0
        ? data.reduce((sum, log) => sum + (log.duration_minutes || 0), 0) /
          data.length
        : 0;

    return { average: Math.round(average), error: null };
  } catch (error) {
    return { average: 0, error };
  }
};
