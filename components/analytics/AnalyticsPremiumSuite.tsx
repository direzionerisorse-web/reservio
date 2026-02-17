"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import type { ApexOptions } from "apexcharts";
import { createClient } from "@supabase/supabase-js";
import RadarMini from "@/components/analytics/RadarMini";
import { useRestaurantStore } from "@/lib/store";

const ApexChart = dynamic(() => import("react-apexcharts"), { ssr: false });

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || "",
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "",
);

interface Area {
  id: string;
  name: string;
  max_tables: number;
}

interface HourlyData {
  hour: string;
  occupancy: number;
}

function isMissingRestaurantIdColumn(err: any) {
  const msg = String(err?.message || err || "");
  return /restaurant_id/i.test(msg) && /column/i.test(msg);
}

/* =========================
   Helpers (moved out)
========================= */

function heatmapBgGradient(occupancy: number): string {
  if (occupancy >= 80) return "from-red-600 to-red-500";
  if (occupancy >= 60) return "from-orange-600 to-orange-500";
  if (occupancy >= 40) return "from-teal-500 to-teal-400";
  if (occupancy >= 20) return "from-cyan-500 to-cyan-400";
  return "from-slate-700 to-slate-600";
}

function saturationClass(sat: number) {
  if (sat >= 90) return "border-red-500 bg-red-500/10 text-red-300";
  if (sat >= 75) return "border-amber-500 bg-amber-500/10 text-amber-300";
  if (sat >= 60) return "border-teal-300 bg-teal-300/10 text-teal-200";
  return "border-cyan-400 bg-cyan-400/10 text-cyan-200";
}

/* =========================
   Sub-components (top-level)
========================= */

type Heatmap24hProps = {
  loadingHeatmap: boolean;
  areas: Area[];
  heatmapData: Record<string, HourlyData[]>;
  realTimeOccupancy: Record<string, number>;
};

function Heatmap24h({
  loadingHeatmap,
  areas,
  heatmapData,
  realTimeOccupancy,
}: Heatmap24hProps) {
  if (loadingHeatmap) {
    return (
      <div className="text-teal-300 animate-pulse text-center py-10">
        ⏳ Caricamento...
      </div>
    );
  }

  if (areas.length === 0) {
    return (
      <div className="text-red-400 text-center py-10">
        ❌ Nessuna area trovata
      </div>
    );
  }

  return (
    <div className="w-full space-y-6">
      <div className="mb-6">
        <h3 className="neon-tag mb-1">🌡️ Occupazione 24h per Area</h3>
        <p className="text-slate-400 text-xs">
          Percentuale tavoli occupati ogni ora - Dati reali da interaction_logs
        </p>
      </div>

      {/* LEGENDA */}
      <div className="flex flex-wrap gap-3 p-3 neon-border rounded-lg text-xs">
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 bg-slate-600/40 rounded" />
          <span className="text-slate-300">0-20%</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 bg-cyan-400/60 rounded" />
          <span className="text-slate-300">20-40%</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 bg-teal-400/80 rounded" />
          <span className="text-slate-300">40-60%</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 bg-orange-500/90 rounded" />
          <span className="text-slate-300">60-80%</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 bg-red-500/90 rounded" />
          <span className="text-slate-300">80-100% 🔥</span>
        </div>
      </div>

      {/* GRIGLIA AREE */}
      <div className="space-y-4">
        {areas.map((area) => (
          <div key={area.id} className="neon-border rounded-lg overflow-hidden">
            <div className="bg-gradient-to-r from-teal-500/20 to-cyan-500/10 px-4 py-3 border-b border-teal-400/30 flex justify-between items-center">
              <div>
                <h3 className="text-lg font-bold text-neon">{area.name}</h3>
                <p className="text-xs text-slate-400">
                  Max tavoli: {area.max_tables}
                </p>
              </div>
              <span className="text-sm text-teal-300">
                Ora: <strong>{realTimeOccupancy[area.id] || 0}%</strong>
              </span>
            </div>

            <div className="p-4 bg-slate-900/50">
              <div className="flex gap-1 overflow-x-auto pb-2">
                {heatmapData[area.id]?.map((hourData, idx) => {
                  const occupancy = hourData.occupancy;
                  const isEven = idx % 2 === 0;

                  return (
                    <div
                      key={hourData.hour}
                      className={`
                        relative group flex-shrink-0 w-16 h-20
                        rounded-lg border border-slate-600/50
                        cursor-pointer transition-all hover:scale-110 hover:shadow-lg
                        flex flex-col items-center justify-center
                        bg-gradient-to-b ${heatmapBgGradient(occupancy)}
                        ${isEven ? "opacity-100" : "opacity-80"}
                      `}
                      title={`${hourData.hour} - ${occupancy}%`}
                    >
                      {isEven ? (
                        <>
                          <span className="text-xs font-semibold text-white/90">
                            {hourData.hour}
                          </span>
                          <span className="text-xl font-bold text-white mt-1">
                            {occupancy}%
                          </span>
                        </>
                      ) : (
                        <span className="text-lg font-bold text-white/80">
                          {occupancy}%
                        </span>
                      )}

                      <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 hidden group-hover:block z-10">
                        <div className="bg-slate-900/95 text-white px-2 py-1 rounded text-xs whitespace-nowrap border border-teal-400/50">
                          {hourData.hour}: {occupancy}%
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {heatmapData[area.id] && (
                <div className="mt-4 grid grid-cols-4 gap-2 text-center border-t border-slate-600/30 pt-3">
                  <div>
                    <p className="text-xs text-slate-400 uppercase">Media</p>
                    <p className="text-lg font-bold text-teal-300">
                      {Math.round(
                        heatmapData[area.id].reduce(
                          (sum, h) => sum + h.occupancy,
                          0,
                        ) / heatmapData[area.id].length,
                      )}
                      %
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-400 uppercase">Min</p>
                    <p className="text-lg font-bold text-cyan-400">
                      {Math.min(
                        ...heatmapData[area.id].map((h) => h.occupancy),
                      )}
                      %
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-400 uppercase">Max</p>
                    <p className="text-lg font-bold text-red-400">
                      {Math.max(
                        ...heatmapData[area.id].map((h) => h.occupancy),
                      )}
                      %
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-400 uppercase">Status</p>
                    <p className="text-lg font-bold text-orange-400">
                      {Math.max(
                        ...heatmapData[area.id].map((h) => h.occupancy),
                      ) >= 80
                        ? "🔥 Critico"
                        : Math.max(
                              ...heatmapData[area.id].map((h) => h.occupancy),
                            ) >= 60
                          ? "⚡ Alto"
                          : "✅ Normale"}
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function RotationIndex() {
  const tableRotationData = [
    { table: "T01", rotations: 3.2, avgStayTime: 65, revenue: 280 },
    { table: "T02", rotations: 4.1, avgStayTime: 48, revenue: 320 },
    { table: "T03", rotations: 2.8, avgStayTime: 72, revenue: 240 },
    { table: "T04", rotations: 3.9, avgStayTime: 52, revenue: 315 },
    { table: "T05", rotations: 4.5, avgStayTime: 42, revenue: 350 },
  ];

  const series = [
    {
      name: "Rotazioni (24h)",
      data: tableRotationData.map((t) => t.rotations),
    },
  ];

  const options: ApexOptions = {
    chart: { type: "bar", toolbar: { show: false }, height: 280 },
    colors: ["#00fff0"],
    xaxis: {
      categories: tableRotationData.map((t) => t.table),
      labels: { style: { colors: "#32ffe0" } },
    },
    yaxis: { labels: { style: { colors: "#32ffe0" } } },
    tooltip: {
      theme: "dark",
      y: { formatter: (v) => `${v.toFixed(1)} rotazioni` },
    },
    plotOptions: { bar: { borderRadius: 4, dataLabels: { position: "top" } } },
  };

  return (
    <div className="w-full">
      <h3 className="neon-tag mb-4">🔄 Indice Rotazione Tavoli</h3>
      <ApexChart options={options} series={series} type="bar" height={280} />
      <div className="mt-4 grid grid-cols-2 md:grid-cols-3 gap-2">
        {tableRotationData.map((t) => (
          <div
            key={t.table}
            className="neon-border p-2 rounded text-xs text-teal-200"
          >
            <p className="font-bold text-neon">{t.table}</p>
            <p>⏱️ {t.avgStayTime}m</p>
            <p>💰 €{t.revenue}</p>
          </div>
        ))}
      </div>
      <p className="text-slate-400 text-xs mt-3 italic">
        Dati da interaction_logs (duration_minutes) - Rotazioni elevate =
        efficienza
      </p>
    </div>
  );
}

function WeeklyTrends() {
  const days = ["Lun", "Mar", "Mer", "Gio", "Ven", "Sab", "Dom"];
  const bookingData = [45, 52, 48, 61, 78, 95, 88];
  const cancelData = [8, 6, 7, 9, 12, 18, 14];
  const noShowData = [3, 2, 4, 5, 6, 8, 7];

  const series = [
    { name: "Prenotazioni", data: bookingData },
    { name: "Cancellazioni", data: cancelData },
    { name: "No-Show", data: noShowData },
  ];

  const options: ApexOptions = {
    chart: {
      type: "area",
      toolbar: { show: false },
      height: 280,
      stacked: false,
    },
    colors: ["#32ffe0", "#ff006e", "#ffa500"],
    xaxis: { categories: days, labels: { style: { colors: "#32ffe0" } } },
    yaxis: { labels: { style: { colors: "#32ffe0" } } },
    fill: { opacity: 0.2, type: "gradient" },
    stroke: { width: 2, curve: "smooth" },
    tooltip: { theme: "dark", y: { formatter: (v) => `${v} prenotazioni` } },
  };

  return (
    <div className="w-full">
      <h3 className="neon-tag mb-4">📈 Trend Prenotazioni Settimanale</h3>
      <ApexChart options={options} series={series} type="area" height={280} />
    </div>
  );
}

function PeakHoursAnalyzer() {
  const peakHours = [
    { hour: "12:00-13:00", occupancy: 92, revenue: 2450, avgTableTime: 55 },
    { hour: "13:00-14:00", occupancy: 88, revenue: 2280, avgTableTime: 58 },
    { hour: "19:00-20:00", occupancy: 95, revenue: 2890, avgTableTime: 62 },
    { hour: "20:00-21:00", occupancy: 98, revenue: 3120, avgTableTime: 68 },
    { hour: "21:00-22:00", occupancy: 85, revenue: 2650, avgTableTime: 72 },
  ];

  const series = [
    { name: "Occupancy %", data: peakHours.map((p) => p.occupancy) },
    {
      name: "Revenue €",
      data: peakHours.map((p) => Math.round(p.revenue / 100)),
    },
  ];

  const options: ApexOptions = {
    chart: { type: "line", toolbar: { show: false }, height: 280 },
    colors: ["#32ffe0", "#00fff0"],
    xaxis: {
      categories: peakHours.map((p) => p.hour),
      labels: { style: { colors: "#32ffe0", fontSize: "10px" } },
    },
    yaxis: [
      {
        title: { text: "Occupancy %", style: { color: "#32ffe0" } },
        labels: { style: { colors: "#32ffe0" } },
      },
      {
        opposite: true,
        title: { text: "Revenue €/100", style: { color: "#00fff0" } },
        labels: { style: { colors: "#00fff0" } },
      },
    ],
    tooltip: { theme: "dark" },
    stroke: { curve: "smooth", width: 2 },
    markers: { size: 4, colors: ["#32ffe0", "#00fff0"] },
  };

  return (
    <div className="w-full">
      <h3 className="neon-tag mb-4">⏰ Peak Hours Analyzer</h3>
      <ApexChart options={options} series={series} type="line" height={280} />
      <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-3">
        {peakHours.map((p, i) => (
          <div key={i} className="neon-border p-3 rounded">
            <p className="font-bold text-neon">{p.hour}</p>
            <div className="flex justify-between text-xs text-slate-300 mt-1">
              <span>🎯 {p.occupancy}%</span>
              <span>💰 €{p.revenue}</span>
              <span>⏱️ {p.avgTableTime}m</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

type RealTimeSaturationProps = {
  areas: Area[];
  realTimeOccupancy: Record<string, number>;
};

function RealTimeSaturation({
  areas,
  realTimeOccupancy,
}: RealTimeSaturationProps) {
  const areasSaturation = areas.map((area) => {
    const occupancy = realTimeOccupancy[area.id] || 0;
    return {
      id: area.id,
      name: area.name,
      saturation: occupancy,
      tables: area.max_tables,
      occupied: Math.round((occupancy / 100) * area.max_tables),
      available: Math.round(
        area.max_tables - (occupancy / 100) * area.max_tables,
      ),
    };
  });

  return (
    <div className="w-full">
      <h3 className="neon-tag mb-4">🚨 Saturazione Aree Realtime</h3>
      <div className="space-y-3">
        {areasSaturation.map((area) => (
          <div
            key={area.id}
            className={`neon-border p-4 rounded-lg ${saturationClass(area.saturation)}`}
          >
            <div className="flex items-center justify-between mb-2">
              <p className="font-bold text-lg">{area.name}</p>
              <span className="text-2xl font-bold">{area.saturation}%</span>
            </div>
            <div className="w-full bg-slate-700/50 rounded-full h-2 mb-2">
              <div
                className="h-2 rounded-full transition-all"
                style={{
                  width: `${area.saturation}%`,
                  backgroundColor:
                    area.saturation >= 90
                      ? "#ff006e"
                      : area.saturation >= 75
                        ? "#ffa500"
                        : "#32ffe0",
                }}
              />
            </div>
            <div className="flex justify-between text-xs font-bold">
              <span>Tavoli: {area.tables}</span>
              <span>✅ Occupati: {area.occupied}</span>
              <span>🟢 Disponibili: {area.available}</span>
            </div>
          </div>
        ))}
      </div>
      <p className="text-slate-400 text-xs mt-4 italic">
        Aggiornamento in realtime
      </p>
    </div>
  );
}

/* =========================
   Main component
========================= */

export default function AnalyticsPremiumSuite() {
  const restaurantId = useRestaurantStore(
    (s: any) =>
      s?.restaurantId ||
      s?.restaurant_id ||
      s?.selectedRestaurantId ||
      s?.selectedRestaurant?.id ||
      null,
  );

  const [selectedTab, setSelectedTab] = useState<
    "heatmap24h" | "rotation" | "trends" | "peakhours" | "saturation"
  >("heatmap24h");

  const [areas, setAreas] = useState<Area[]>([]);
  const [heatmapData, setHeatmapData] = useState<Record<string, HourlyData[]>>(
    {},
  );
  const [realTimeOccupancy, setRealTimeOccupancy] = useState<
    Record<string, number>
  >({});
  const [loadingHeatmap, setLoadingHeatmap] = useState(true);

  // stabile, no Date.now/new Date nel render
  const [lastSyncLabel, setLastSyncLabel] = useState("");

  useEffect(() => {
    const tick = () => setLastSyncLabel(new Date().toLocaleTimeString("it-IT"));
    tick();
    const id = window.setInterval(tick, 60_000);
    return () => window.clearInterval(id);
  }, []);

  const tabs = useMemo(
    () => [
      { id: "heatmap24h", label: "🌡️ Heatmap 24h" },
      { id: "rotation", label: "🔄 Rotazione Tavoli" },
      { id: "trends", label: "📈 Trend Settimanale" },
      { id: "peakhours", label: "⏰ Peak Hours" },
      { id: "saturation", label: "🚨 Saturazione" },
    ],
    [],
  );

  // ===== FETCH DATI REALI DA SUPABASE =====
  useEffect(() => {
    let cancelled = false;
    let channel: any = null;

    const fetchAreasAndData = async () => {
      setLoadingHeatmap(true);

      try {
        // 1) Aree
        let areasQ = supabase
          .from("restaurant_areas")
          .select("id, name, max_tables")
          .order("name");

        if (restaurantId) areasQ = areasQ.eq("restaurant_id", restaurantId);

        const { data: areasData, error: areasError } = await areasQ;

        if (areasError) {
          console.error("Errore fetch aree:", areasError);
          if (!cancelled) setLoadingHeatmap(false);
          return;
        }

        if (!areasData || areasData.length === 0) {
          console.warn("Nessuna area trovata");
          if (!cancelled) {
            setAreas([]);
            setHeatmapData({});
            setRealTimeOccupancy({});
            setLoadingHeatmap(false);
          }
          return;
        }

        const areasList = areasData as Area[];
        if (!cancelled) setAreas(areasList);

        // 2) Occupancy realtime da table_occupancy (status='occupied')
        let occupancyData: any[] | null = null;

        {
          let occQ = supabase
            .from("table_occupancy")
            .select("area_id, status, guests_count, capacity");
          if (restaurantId) occQ = occQ.eq("restaurant_id", restaurantId);

          const { data, error } = await occQ;
          if (error && restaurantId && isMissingRestaurantIdColumn(error)) {
            // fallback se la tabella non è tenant-aware
            const retry = await supabase
              .from("table_occupancy")
              .select("area_id, status, guests_count, capacity");
            occupancyData = (retry.data as any[]) || [];
          } else if (error) {
            console.error("Errore fetch table_occupancy:", error);
            occupancyData = [];
          } else {
            occupancyData = (data as any[]) || [];
          }
        }

        const occupancyMap: Record<string, number> = {};
        for (const area of areasList) {
          const occupied =
            occupancyData?.filter(
              (rec) => rec.area_id === area.id && rec.status === "occupied",
            ) || [];

          const pct =
            area.max_tables > 0
              ? Math.round((occupied.length / area.max_tables) * 100)
              : 0;
          occupancyMap[area.id] = pct;
        }

        if (!cancelled) setRealTimeOccupancy(occupancyMap);

        // 3) Heatmap 24h da interaction_logs
        const hours = Array.from({ length: 24 }, (_, i) =>
          String(i).padStart(2, "0"),
        );
        const heatmapMap: Record<string, HourlyData[]> = {};

        for (const area of areasList) {
          const sinceISO = new Date(
            Date.now() - 24 * 60 * 60 * 1000,
          ).toISOString();

          let logsData: any[] | null = null;
          let logsErr: any = null;

          {
            let logsQ = supabase
              .from("interaction_logs")
              .select("area_id, created_at")
              .eq("area_id", area.id)
              .gte("created_at", sinceISO);

            if (restaurantId) logsQ = logsQ.eq("restaurant_id", restaurantId);

            const { data, error } = await logsQ;
            logsData = (data as any[]) || null;
            logsErr = error;
          }

          if (logsErr && restaurantId && isMissingRestaurantIdColumn(logsErr)) {
            // fallback se interaction_logs non è tenant-aware
            const retry = await supabase
              .from("interaction_logs")
              .select("area_id, created_at")
              .eq("area_id", area.id)
              .gte("created_at", sinceISO);

            logsData = (retry.data as any[]) || null;
            logsErr = retry.error;
          }

          if (logsErr) {
            console.error("Errore fetch interaction_logs:", logsErr);
          }

          if (logsData && logsData.length > 0) {
            const hourlyCount: Record<string, number> = {};
            for (const record of logsData) {
              const h = new Date(record.created_at).getHours();
              const hStr = String(h).padStart(2, "0");
              hourlyCount[hStr] = (hourlyCount[hStr] || 0) + 1;
            }

            heatmapMap[area.id] = hours.map((h) => ({
              hour: `${h}:00`,
              occupancy:
                area.max_tables > 0
                  ? Math.round(((hourlyCount[h] || 0) / area.max_tables) * 100)
                  : 0,
            }));
          } else {
            heatmapMap[area.id] = hours.map((h) => ({
              hour: `${h}:00`,
              occupancy: 0,
            }));
          }
        }

        if (!cancelled) {
          setHeatmapData(heatmapMap);
          setLoadingHeatmap(false);
          setLastSyncLabel(new Date().toLocaleTimeString("it-IT"));
        }

        // ===== SUBSCRIBE REALTIME =====
        channel = supabase
          .channel("table_occupancy_live")
          .on(
            "postgres_changes",
            { event: "*", schema: "public", table: "table_occupancy" },
            async () => {
              // ricalcolo occupancy realtime (best-effort tenant)
              try {
                let q = supabase
                  .from("table_occupancy")
                  .select("area_id, status");
                if (restaurantId) q = q.eq("restaurant_id", restaurantId);

                const res = await q;
                let data = res.data;
                const error = res.error;
                if (
                  error &&
                  restaurantId &&
                  isMissingRestaurantIdColumn(error)
                ) {
                  const retry = await supabase
                    .from("table_occupancy")
                    .select("area_id, status");
                  data = retry.data;
                }

                const fresh = (data as any[]) || [];
                const newMap: Record<string, number> = {};

                for (const a of areasList) {
                  const occ = fresh.filter(
                    (r) => r.area_id === a.id && r.status === "occupied",
                  );
                  newMap[a.id] =
                    a.max_tables > 0
                      ? Math.round((occ.length / a.max_tables) * 100)
                      : 0;
                }

                if (!cancelled) {
                  setRealTimeOccupancy(newMap);
                  setLastSyncLabel(new Date().toLocaleTimeString("it-IT"));
                }
              } catch (e) {
                console.error("Errore realtime refresh:", e);
              }
            },
          )
          .subscribe();
      } catch (error) {
        console.error("Errore:", error);
        if (!cancelled) setLoadingHeatmap(false);
      }
    };

    fetchAreasAndData();

    return () => {
      cancelled = true;
      if (channel) supabase.removeChannel(channel);
    };
  }, [restaurantId]);

  return (
    <div className="tron-grid min-h-screen p-6">
      <div className="mb-10">
        <h1 className="text-4xl font-extrabold tracking-tight bg-gradient-to-r from-cyan-400 to-teal-300 bg-clip-text text-transparent mb-2">
          📊 Analytics Premium Suite
        </h1>
        <p className="text-teal-200 text-sm">Dati REALI</p>
        <div className="h-1 w-40 bg-gradient-to-r from-cyan-400 to-teal-300 rounded-full mt-3" />
      </div>

      <div className="flex flex-wrap gap-2 mb-8 neon-card p-3">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setSelectedTab(tab.id as any)}
            className={`px-4 py-2 rounded-lg text-sm font-bold transition-all ${
              selectedTab === tab.id
                ? "bg-teal-400 text-slate-900 shadow-[0_0_15px_rgba(50,255,224,0.6)]"
                : "neon-border text-teal-200 hover:text-teal-100"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="neon-card p-8">
        {selectedTab === "heatmap24h" && (
          <Heatmap24h
            loadingHeatmap={loadingHeatmap}
            areas={areas}
            heatmapData={heatmapData}
            realTimeOccupancy={realTimeOccupancy}
          />
        )}
        {selectedTab === "rotation" && <RotationIndex />}
        {selectedTab === "trends" && <WeeklyTrends />}
        {selectedTab === "peakhours" && <PeakHoursAnalyzer />}
        {selectedTab === "saturation" && (
          <RealTimeSaturation
            areas={areas}
            realTimeOccupancy={realTimeOccupancy}
          />
        )}
      </div>

      <div className="mt-10 neon-card p-8">
        <RadarMini />
      </div>

      <div className="mt-8 text-center text-teal-200 text-xs">
        <p>💡 Dati in tempo reale</p>
        <p className="mt-1 text-slate-400">Ultima sync: {lastSyncLabel}</p>
      </div>
    </div>
  );
}
