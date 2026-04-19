"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, Clock, Users, TrendingUp, Printer } from "lucide-react";
import {
  getOccupancyStats,
  getAverageDuration,
  getTableOccupancy,
} from "@/lib/supabase-tables";

interface ExtendedStayTable {
  id: string;
  table_number: number;
  check_in_time: string;
  guests_count?: number;
  customer_name?: string;
}

interface OccupancyDashboardProps {
  areaId?: string;
}

export default function OccupancyDashboard({
  areaId,
}: OccupancyDashboardProps) {
  const [stats, setStats] = useState<any>(null);
  const [averageDuration, setAverageDuration] = useState(0);
  const [extendedStayTables, setExtendedStayTables] = useState<
    ExtendedStayTable[]
  >([]);
  const [loading, setLoading] = useState(true);

  const fetchStats = useCallback(async () => {
    try {
      const { stats: occupancyStats } = await getOccupancyStats(areaId);
      setStats(occupancyStats);

      const { average } = await getAverageDuration(areaId);
      setAverageDuration(average);

      // Prendi i tavoli con permanenza prolungata
      const { occupancy } = await getTableOccupancy(areaId);
      const extended = occupancy.filter(
        (t: any) => t.status === "extended_stay",
      ) as ExtendedStayTable[];
      setExtendedStayTables(extended);
    } catch (err) {
      console.error("Errore caricamento stats:", err);
    } finally {
      setLoading(false);
    }
  }, [areaId]);

  useEffect(() => {
    fetchStats();
    const interval = setInterval(fetchStats, 30000); // Aggiorna ogni 30 secondi
    return () => clearInterval(interval);
  }, [fetchStats]);

  const getDurationDisplay = (checkInTime: string): string => {
    const duration = Math.floor(
      (Date.now() - new Date(checkInTime).getTime()) / 60000,
    );
    const hours = Math.floor(duration / 60);
    const minutes = duration % 60;
    return hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`;
  };

  if (loading) {
    return (
      <div className="text-white/60 text-center py-8">
        Caricamento dashboard...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* STAT CARDS */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {/* Total Tables */}
        <div className="bg-gradient-to-br from-neutral-900 to-neutral-950 border border-white/10 rounded-xl p-4">
          <div className="flex items-center justify-between mb-2">
            <p className="text-white/60 text-sm">Tavoli Totali</p>
            <Users className="w-4 h-4 text-primary-400" />
          </div>
          <p className="text-2xl font-bold text-white">{stats?.total || 0}</p>
        </div>

        {/* Occupied */}
        <div className="bg-gradient-to-br from-neutral-900 to-neutral-950 border border-white/10 rounded-xl p-4">
          <div className="flex items-center justify-between mb-2">
            <p className="text-white/60 text-sm">Occupati</p>
            <Clock className="w-4 h-4 text-blue-400" />
          </div>
          <p className="text-2xl font-bold text-white">
            {stats?.occupied || 0}
          </p>
          <p className="text-xs text-white/40 mt-1">
            {stats?.available || 0} disponibili
          </p>
        </div>

        {/* Occupancy Rate */}
        <div className="bg-gradient-to-br from-neutral-900 to-neutral-950 border border-white/10 rounded-xl p-4">
          <div className="flex items-center justify-between mb-2">
            <p className="text-white/60 text-sm">Occupazione</p>
            <TrendingUp className="w-4 h-4 text-green-400" />
          </div>
          <p className="text-2xl font-bold text-white">
            {stats?.occupancyRate}%
          </p>
        </div>

        {/* Extended Stay */}
        <div className="bg-gradient-to-br from-neutral-900 to-neutral-950 border border-red-500/20 rounded-xl p-4">
          <div className="flex items-center justify-between mb-2">
            <p className="text-white/60 text-sm">Permanenza Prolungata</p>
            <AlertTriangle className="w-4 h-4 text-red-400" />
          </div>
          <p className="text-2xl font-bold text-white">
            {stats?.extendedStay || 0}
          </p>
        </div>
      </div>

      {/* AVVISI PERMANENZA PROLUNGATA */}
      {extendedStayTables.length > 0 && (
        <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-4 space-y-3">
          <div className="flex items-center gap-2 mb-4">
            <AlertTriangle className="w-5 h-5 text-red-400" />
            <h3 className="font-semibold text-white">
              Permanenza Prolungata ({extendedStayTables.length})
            </h3>
          </div>

          <div className="space-y-2">
            {extendedStayTables.map((table) => (
              <div
                key={table.id}
                className="bg-red-500/5 border border-red-500/20 rounded-lg p-3 flex items-center justify-between"
              >
                <div>
                  <p className="font-semibold text-white">
                    Tavolo {table.table_number}
                  </p>
                  <p className="text-xs text-white/60">
                    {table.guests_count} ospiti • In sede da{" "}
                    {getDurationDisplay(table.check_in_time)}
                  </p>
                </div>
                <button className="px-3 py-1 bg-red-500 text-white text-xs font-semibold rounded hover:bg-red-600 transition-all">
                  Azione
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* INFO AGGIUNTIVE */}
      <div className="grid grid-cols-2 gap-4">
        <div className="bg-gradient-to-br from-neutral-900 to-neutral-950 border border-white/10 rounded-xl p-4">
          <p className="text-white/60 text-sm mb-2">Durata Media</p>
          <p className="text-xl font-bold text-white">{averageDuration} min</p>
        </div>

        <div className="bg-gradient-to-br from-neutral-900 to-neutral-950 border border-white/10 rounded-xl p-4">
          <p className="text-white/60 text-sm mb-2">In Arrivo</p>
          <p className="text-xl font-bold text-white">{stats?.arriving || 0}</p>
        </div>
      </div>

      {/* PULSANTE STAMPA */}
      <button className="w-full px-4 py-3 bg-primary-500 hover:bg-primary-600 text-white font-semibold rounded-xl transition-all flex items-center justify-center gap-2">
        <Printer className="w-5 h-5" />
        Stampa Rapporto Occupazione
      </button>
    </div>
  );
}
