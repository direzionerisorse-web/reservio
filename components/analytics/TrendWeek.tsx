"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";

const ApexChart = dynamic(() => import("react-apexcharts"), { ssr: false });

export default function TrendWeek() {
  const [series, setSeries] = useState<any[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      try {
        const r = await fetch("/api/analytics/trend-week", {
          cache: "no-store",
        });
        if (!r.ok) throw new Error("Errore API");

        const d = await r.json();

        setSeries([
          {
            name: "Prenotazioni",
            data: d.values ?? [],
          },
        ]);

        setCategories(d.labels ?? []);
      } catch (err: any) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    load();
  }, []);

  if (loading) {
    return (
      <p className="text-slate-400 text-sm">Caricamento trend settimanale…</p>
    );
  }

  if (error) {
    return <p className="text-red-400 text-sm">Errore: {error}</p>;
  }

  const options: ApexCharts.ApexOptions = {
    chart: {
      type: "line",
      height: 200,
      toolbar: { show: false },
      animations: { enabled: true },
    },
    stroke: {
      width: 3,
      curve: "smooth",
      colors: ["#00f0ff"],
    },
    fill: {
      type: "gradient",
      gradient: {
        shade: "dark",
        gradientToColors: ["#00d2ff"],
        shadeIntensity: 1,
        type: "horizontal",
        opacityFrom: 0.35,
        opacityTo: 0.1,
      },
    },
    xaxis: {
      categories,
      labels: {
        style: { colors: "#9ca3af", fontSize: "11px" },
      },
    },
    yaxis: {
      labels: {
        style: { colors: "#9ca3af", fontSize: "11px" },
      },
    },
    grid: {
      borderColor: "rgba(255,255,255,0.08)",
    },
    markers: {
      size: 4,
      colors: ["#00141f"],
      strokeColors: "#00e5ff",
      strokeWidth: 2,
    },
    tooltip: {
      theme: "dark",
    },
  };

  return (
    <div className="mt-4">
      <ApexChart options={options} series={series} type="line" height={200} />
    </div>
  );
}
