"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertCircle, RefreshCw } from "lucide-react";
import { supabase } from "@/lib/supabaseClient";
import { getTableOccupancy, getOccupancyStats } from "@/lib/supabase-tables";

interface Table {
  id: string;
  table_number: number;
  status: "available" | "occupied" | "arriving" | "extended_stay" | "reserved";
  guests_count?: number;
  check_in_time?: string;
  customer_name?: string;
}

interface TableFloorPlanProps {
  areaId?: string;
  onTableClick?: (table: Table) => void;
  editable?: boolean;
}

export default function TableFloorPlan({
  areaId,
  onTableClick,
  editable = false,
}: TableFloorPlanProps) {
  const [tables, setTables] = useState<Table[]>([]);
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const fetchTableData = useCallback(async () => {
    setLoading(true);
    try {
      const { occupancy, error } = await getTableOccupancy(areaId);
      if (error) throw error;

      setTables(occupancy as Table[]);

      const { stats: occupancyStats } = await getOccupancyStats(areaId);
      setStats(occupancyStats);
    } catch (err) {
      console.error("Errore caricamento tavoli:", err);
    } finally {
      setLoading(false);
    }
  }, [areaId]);

  useEffect(() => {
    fetchTableData();

    // Real-time subscribe
    const channel = supabase
      .channel("tables-realtime")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "table_occupancy" },
        () => fetchTableData(),
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchTableData]);

  const getTableColor = (table: Table): string => {
    switch (table.status) {
      case "available":
        return "bg-green-500/20 border-green-500 hover:bg-green-500/30";
      case "occupied":
        return "bg-blue-500/20 border-blue-500 hover:bg-blue-500/30";
      case "arriving":
        return "bg-yellow-500/20 border-yellow-500 hover:bg-yellow-500/30";
      case "extended_stay":
        return "bg-red-500/20 border-red-500 hover:bg-red-500/30";
      case "reserved":
        return "bg-purple-500/20 border-purple-500 hover:bg-purple-500/30";
      default:
        return "bg-gray-500/20 border-gray-500";
    }
  };

  const getStatusText = (status: string): string => {
    const statusMap: { [key: string]: string } = {
      available: "Libero",
      occupied: "Occupato",
      arriving: "In arrivo",
      extended_stay: "Permanenza prolungata",
      reserved: "Prenotato",
    };
    return statusMap[status] || status;
  };

  const getDuration = (checkInTime?: string): string => {
    if (!checkInTime) return "--";
    const duration = Math.floor(
      (Date.now() - new Date(checkInTime).getTime()) / 60000,
    );
    return `${duration}m`;
  };

  if (loading) {
    return (
      <div className="p-6 text-center text-white/60">
        <p>Caricamento piano...🔄</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* HEADER CON STATS */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold text-white">Piano Tavoli</h3>
          <p className="text-sm text-white/60">
            Occupazione:{" "}
            <span className="font-semibold text-white">
              {stats?.occupancyRate}%
            </span>{" "}
            ({stats?.occupied}/{stats?.total})
          </p>
        </div>
        <button
          onClick={fetchTableData}
          className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-all"
        >
          <RefreshCw className="w-5 h-5" />
        </button>
      </div>

      {/* LEGENDA */}
      <div className="grid grid-cols-5 gap-3 text-xs">
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 bg-green-500/20 border border-green-500 rounded" />
          <span className="text-white/70">Libero</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 bg-blue-500/20 border border-blue-500 rounded" />
          <span className="text-white/70">Occupato</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 bg-yellow-500/20 border border-yellow-500 rounded" />
          <span className="text-white/70">In arrivo</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 bg-red-500/20 border border-red-500 rounded" />
          <span className="text-white/70">Prolungato</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 bg-purple-500/20 border border-purple-500 rounded" />
          <span className="text-white/70">Prenotato</span>
        </div>
      </div>

      {/* GRIGLIA TAVOLI */}
      <div className="grid grid-cols-4 gap-4 lg:grid-cols-6">
        {tables.map((table) => (
          <button
            key={table.id}
            onClick={() => onTableClick?.(table)}
            className={`
              relative p-4 rounded-xl border-2 transition-all cursor-pointer
              ${getTableColor(table)}
            `}
            disabled={!editable && table.status === "available"}
          >
            {/* NUMERO TAVOLO */}
            <div className="font-bold text-lg text-white mb-2">
              T{table.table_number}
            </div>

            {/* STATO */}
            <div className="text-xs font-semibold text-white/80 mb-1">
              {getStatusText(table.status)}
            </div>

            {/* OSPITI + DURATA (solo se occupato) */}
            {table.status !== "available" && (
              <div className="text-xs text-white/60 space-y-1">
                {table.guests_count && <p>👥 {table.guests_count}</p>}
                {table.check_in_time && (
                  <p>⏱️ {getDuration(table.check_in_time)}</p>
                )}
              </div>
            )}

            {/* AVVISO PERMANENZA PROLUNGATA */}
            {table.status === "extended_stay" && (
              <div className="absolute top-2 right-2">
                <AlertCircle className="w-4 h-4 text-red-500 animate-pulse" />
              </div>
            )}
          </button>
        ))}
      </div>

      {/* MESSAGGIO VUOTO */}
      {tables.length === 0 && (
        <div className="text-center py-12">
          <p className="text-white/60">
            Nessun tavolo disponibile per questa area
          </p>
        </div>
      )}
    </div>
  );
}
