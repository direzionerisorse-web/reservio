"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import type { ApexOptions } from "apexcharts";
import { supabase } from "@/lib/supabaseClient";
import { useRestaurantStore } from "@/lib/store";
import { dateInTimeZone } from "@/lib/reservations/core";

const ApexChart = dynamic(() => import("react-apexcharts"), { ssr: false });

interface RadarMiniProps {
  date?: string; // YYYY-MM-DD
}

interface RadarData {
  labels: string[];
  values: number[];
}

function isUuidLike(v: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    v,
  );
}

export default function RadarMini({ date }: RadarMiniProps) {
  const [radarData, setRadarData] = useState<RadarData>({
    labels: [],
    values: [],
  });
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

  const fetchRadar = async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      if (!restaurantId) throw new Error("Seleziona un ristorante");
      // 1) Carico mappa aree (id -> name) per tradurre eventuali UUID
      const areaNameById: Record<string, string> = {};
      if (restaurantId) {
        const { data: areas, error: aErr } = await supabase
          .from("restaurant_areas")
          .select("id,name")
          .eq("restaurant_id", restaurantId);

        if (aErr) {
          console.warn(
            "RadarMini: errore lettura restaurant_areas:",
            aErr.message,
          );
        } else {
          for (const a of areas || []) {
            const id = (a as any).id;
            const name = (a as any).name;
            if (id) areaNameById[String(id)] = String(name || id);
          }
        }
      }

      // 2) Leggo prenotazioni (includo area_id)
      let q = supabase
        .from("reservations")
        .select("area, area_id, pax, status, date, restaurant_id")
        .eq("date", selectedDate)
        .in("status", ["confirmed", "pending", "arriving"]);

      if (restaurantId) q = q.eq("restaurant_id", restaurantId);

      const { data, error } = await q;

      if (error) {
        console.error("Errore lettura reservations (radar):", error.message);
        setErrorMessage("Radar aree non disponibile");
        return;
      }

      // areaLabel -> somma pax
      const map: Record<string, number> = {};

      for (const r of data || []) {
        const areaId = (r as any).area_id ? String((r as any).area_id) : "";
        const areaTxtRaw = (r as any).area ? String((r as any).area) : "";
        const pax = Number((r as any).pax || 0);

        let label = "Non specificata";

        // Priorità: area_id -> name
        if (areaId && areaNameById[areaId]) label = areaNameById[areaId];
        else if (areaTxtRaw) {
          // Se area è un UUID, provo a tradurlo come id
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

        map[label] = (map[label] || 0) + pax;
      }

      const entries = Object.entries(map).sort((a, b) => b[1] - a[1]); // più carica prima
      const labels = entries.map(([k]) => k);
      const valuesRaw = entries.map(([, v]) => v);

      if (!labels.length) {
        setRadarData({ labels: [], values: [] });
        setLoading(false);
        return;
      }

      // occupazione relativa in %
      const maxVal = Math.max(...valuesRaw, 1);
      const values = valuesRaw.map((v) => Math.round((v / maxVal) * 100));

      setRadarData({ labels, values });
    } catch (err) {
      console.error("Errore imprevisto radar:", err);
      setErrorMessage(err instanceof Error ? err.message : "Radar aree non disponibile");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRadar();

    const channel = supabase
      .channel(`radar-reservations:${restaurantId || "no-tenant"}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "reservations" },
        (payload) => {
          const rec: any = payload.new || payload.old;
          const okDate = rec?.date === selectedDate;
          const okTenant = !restaurantId || rec?.restaurant_id === restaurantId;
          if (okDate && okTenant) fetchRadar();
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedDate, restaurantId]);

  const options: ApexOptions = useMemo(
    () => ({
      chart: {
        type: "radar",
        toolbar: { show: false },
        background: "transparent",
      },
      stroke: { width: 2 },
      fill: { opacity: 0.3 },
      xaxis: {
        categories: radarData.labels,
        labels: { style: { colors: "#e5e7eb", fontSize: "11px" } },
      },
      yaxis: {
        max: 100,
        labels: {
          formatter: (val) => `${val}%`,
          style: { colors: "#9ca3af", fontSize: "10px" },
        },
      },
      dataLabels: { enabled: true, formatter: (val) => `${val}%` },
    }),
    [radarData.labels],
  );

  if (loading)
    return (
      <div className="flex h-[260px] items-center justify-center text-slate-500 text-xs">
        Caricamento radar…
      </div>
    );

  if (errorMessage)
    return <div className="flex h-[260px] items-center justify-center text-xs text-red-300">{errorMessage}</div>;

  if (!radarData.labels.length)
    return (
      <div className="flex h-[260px] items-center justify-center text-slate-600 text-xs">
        Nessuna area oggi.
      </div>
    );

  return (
    <div className="h-[260px] w-full">
      <ApexChart
        options={options}
        series={[{ name: "Carico", data: radarData.values }]}
        type="radar"
        height="100%"
      />
    </div>
  );
}
