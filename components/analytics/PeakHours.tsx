"use client";

import { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import type { ApexOptions } from "apexcharts";
import { supabase } from "@/lib/supabaseClient";
import { useRestaurantStore } from "@/lib/store";
import { dateInTimeZone } from "@/lib/reservations/core";

const ApexChart = dynamic(() => import("react-apexcharts"), { ssr: false });

interface PeakSlot {
  time: string;
  pax: number;
}

interface PeakHoursData {
  slots: PeakSlot[];
  top3: PeakSlot[];
  totalGuests: number;
}

export default function PeakHours() {
  const [data, setData] = useState<PeakHoursData | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const restaurantId = useRestaurantStore((state: any) =>
    (state?.restaurantId || state?.restaurant_id || state?.selectedRestaurantId || state?.selectedRestaurant?.id || null) as string | null,
  );

  const fetchData = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      if (!restaurantId) throw new Error("Seleziona un ristorante");
      const { data, error } = await supabase
        .from("reservations")
        .select("time, pax, status, date")
        .eq("restaurant_id", restaurantId)
        .eq("date", dateInTimeZone())
        .in("status", ["confirmed", "pending", "arriving"]);

      if (error) {
        console.error("PeakHours error:", error.message);
        setErrorMessage("Picchi orari non disponibili");
        return;
      }

      const map: Record<string, number> = {};

      for (const r of data || []) {
        const t = (r as any).time || "00:00";
        const g = Number((r as any).pax || 0);
        map[t] = (map[t] || 0) + g;
      }

      const slots: PeakSlot[] = Object.entries(map)
        .map(([time, pax]) => ({ time, pax }))
        .sort((a, b) => a.time.localeCompare(b.time));

      const totalGuests = slots.reduce((s, x) => s + x.pax, 0);

      const top3 = [...slots].sort((a, b) => b.pax - a.pax).slice(0, 3);

      setData({ slots, top3, totalGuests });
    } catch (e) {
      console.error("PeakHours unexpected:", e);
      setErrorMessage(e instanceof Error ? e.message : "Picchi orari non disponibili");
    } finally {
      setLoading(false);
    }
  }, [restaurantId]);

  useEffect(() => {
    void fetchData();
    if (!restaurantId) return;

    const ch = supabase
      .channel(`peak-hours-reservations:${restaurantId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "reservations",
          filter: `restaurant_id=eq.${restaurantId}`,
        },
        (payload) => {
          const rec: any = payload.new || payload.old;
          if (rec?.date === dateInTimeZone()) void fetchData();
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(ch);
    };
  }, [fetchData, restaurantId]);

  if (loading) {
    return (
      <p className="text-xs text-slate-400 mt-2">Caricamento picchi orari…</p>
    );
  }

  if (errorMessage) return <p className="mt-2 text-xs text-red-300">{errorMessage}</p>;

  if (!data || !data.slots.length) {
    return <p className="text-xs text-slate-500 mt-2">Nessun dato per oggi.</p>;
  }

  const options: ApexOptions = {
    chart: {
      type: "line",
      sparkline: { enabled: true },
      toolbar: { show: false },
      background: "transparent",
    },
    stroke: {
      curve: "smooth",
      width: 2,
    },
    tooltip: {
      theme: "dark",
      y: {
        formatter: (val) => `${val} ospiti`,
      },
    },
    markers: {
      size: 3,
    },
  };

  const series = [
    {
      name: "Ospiti",
      data: data.slots.map((s) => s.pax),
    },
  ];

  return (
    <div className="mt-2 space-y-3 text-sm text-slate-200">
      {/* sparkline */}
      <div className="bg-slate-900/40 rounded-xl px-3 py-2 border border-slate-700/60">
        <div className="flex items-center justify-between mb-1">
          <span className="text-[11px] text-slate-400 uppercase">
            Andamento orario
          </span>
          <span className="text-[11px] text-teal-300">
            Totale: <span className="font-semibold">{data.totalGuests}</span>{" "}
            ospiti
          </span>
        </div>
        <div className="h-20">
          <ApexChart
            options={{
              ...options,
              xaxis: {
                categories: data.slots.map((s) => s.time),
              },
            }}
            series={series}
            type="line"
            height={80}
          />
        </div>
      </div>

      {/* top 3 fasce */}
      <div className="space-y-1 text-[13px]">
        {data.top3.map((slot, idx) => (
          <div key={slot.time} className="flex justify-between">
            <span className="text-slate-400">
              #{idx + 1} &mdash; {slot.time}
            </span>
            <span className="font-semibold text-teal-300">
              {slot.pax} ospiti
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
