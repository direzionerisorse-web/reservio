"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import type { ApexOptions } from "apexcharts";
import { supabase } from "@/lib/supabaseClient";
import { useRestaurantStore } from "@/lib/store";
import { dateInTimeZone } from "@/lib/reservations/core";

const ApexChart = dynamic(() => import("react-apexcharts"), { ssr: false });

interface Heatmap24hModernProps {
  date?: string;
}

interface HeatmapPoint {
  x: string;
  y: number;
}

interface HeatmapSeries {
  name: string;
  data: HeatmapPoint[];
}

const HOURS = Array.from({ length: 24 }).map(
  (_, i) => `${String(i).padStart(2, "0")}:00`,
);

function isUuidLike(v: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    v,
  );
}

export default function Heatmap24hModern({ date }: Heatmap24hModernProps) {
  const [series, setSeries] = useState<HeatmapSeries[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const selectedDate = date || dateInTimeZone();

  const restaurantId = useRestaurantStore((s: any) => {
    return (
      s?.restaurantId ||
      s?.restaurant_id ||
      s?.selectedRestaurantId ||
      s?.selectedRestaurant?.id ||
      null
    );
  });

  const fetchData = async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      if (!restaurantId) throw new Error("Seleziona un ristorante");
      // 1) mappa aree
      const areaNameById: Record<string, string> = {};
      if (restaurantId) {
        const { data: areas, error: aErr } = await supabase
          .from("restaurant_areas")
          .select("id,name")
          .eq("restaurant_id", restaurantId);

        if (aErr)
          console.warn("Heatmap: errore restaurant_areas:", aErr.message);
        else {
          for (const a of areas || []) {
            const id = (a as any).id;
            const name = (a as any).name;
            if (id) areaNameById[String(id)] = String(name || id);
          }
        }
      }

      // 2) prenotazioni (includo area_id)
      let q = supabase
        .from("reservations")
        .select("area, area_id, pax, time, status, date, restaurant_id")
        .eq("date", selectedDate)
        .in("status", ["confirmed", "pending", "arriving"]);

      if (restaurantId) q = q.eq("restaurant_id", restaurantId);

      const { data, error } = await q;

      if (error) {
        console.error("Errore lettura reservations (heatmap):", error.message);
        setErrorMessage("Heatmap aree non disponibile");
        return;
      }

      const map: Record<string, Record<number, number>> = {};

      for (const r of data || []) {
        const areaId = (r as any).area_id ? String((r as any).area_id) : "";
        const areaTxtRaw = (r as any).area ? String((r as any).area) : "";
        const guests = Number((r as any).pax || 0);
        const time = String((r as any).time || "00:00");
        const hour = parseInt(time.split(":")[0], 10) || 0;

        let label = "Non specificata";
        if (areaId && areaNameById[areaId]) label = areaNameById[areaId];
        else if (areaTxtRaw) {
          if (isUuidLike(areaTxtRaw) && areaNameById[areaTxtRaw])
            label = areaNameById[areaTxtRaw];
          else if (!isUuidLike(areaTxtRaw)) label = areaTxtRaw;
          else label = areaId || areaTxtRaw;
        } else {
          label =
            areaId && areaNameById[areaId]
              ? areaNameById[areaId]
              : areaId || "Non specificata";
        }

        if (!map[label]) map[label] = {};
        map[label][hour] = (map[label][hour] || 0) + guests;
      }

      // ordino aree per totale ospiti (così non “saltano”)
      const orderedAreas = Object.keys(map).sort((a, b) => {
        const ta = Object.values(map[a] || {}).reduce(
          (s, n) => s + (n || 0),
          0,
        );
        const tb = Object.values(map[b] || {}).reduce(
          (s, n) => s + (n || 0),
          0,
        );
        return tb - ta;
      });

      const finalSeries: HeatmapSeries[] = orderedAreas.map((area) => ({
        name: area,
        data: HOURS.map((h, idx) => ({ x: h, y: map[area][idx] || 0 })),
      }));

      setSeries(finalSeries);
    } catch (e) {
      console.error("Errore imprevisto heatmap:", e);
      setErrorMessage(e instanceof Error ? e.message : "Heatmap aree non disponibile");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();

    const ch = supabase
      .channel(`heatmap-reservations:${restaurantId || "no-tenant"}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "reservations" },
        (payload) => {
          const rec: any = payload.new || payload.old;
          const okDate = rec?.date === selectedDate;
          const okTenant = !restaurantId || rec?.restaurant_id === restaurantId;
          if (okDate && okTenant) fetchData();
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(ch);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedDate, restaurantId]);

  const options: ApexOptions = useMemo(
    () => ({
      chart: {
        type: "heatmap",
        toolbar: { show: false },
        background: "transparent",
      },
      dataLabels: { enabled: false },
      plotOptions: {
        heatmap: {
          shadeIntensity: 0.7,
          radius: 5,
          colorScale: {
            ranges: [
              { from: 0, to: 0, color: "#020617" },
              { from: 1, to: 10, color: "#22c55e" },
              { from: 11, to: 25, color: "#eab308" },
              { from: 26, to: 9999, color: "#ef4444" },
            ],
          },
        },
      },
      xaxis: { categories: HOURS },
      yaxis: { labels: { style: { colors: "#e5e7eb" } } },
      tooltip: { theme: "dark", y: { formatter: (val) => `${val} ospiti` } },
    }),
    [],
  );

  if (loading)
    return (
      <div className="h-[260px] flex items-center justify-center text-xs text-slate-500">
        Caricamento heatmap…
      </div>
    );

  if (errorMessage)
    return <div className="h-[260px] flex items-center justify-center text-xs text-red-300">{errorMessage}</div>;

  if (!series.length)
    return (
      <div className="h-[260px] flex items-center justify-center text-xs text-slate-600">
        Nessun dato oggi.
      </div>
    );

  return (
    <ApexChart options={options} series={series} type="heatmap" height={260} />
  );
}
