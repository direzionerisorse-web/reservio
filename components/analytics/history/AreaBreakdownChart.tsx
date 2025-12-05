"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";

const Chart = dynamic(() => import("react-apexcharts"), { ssr: false });

interface AreaRow {
  name: string;
  total_guests: number;
}

export default function AreaBreakdownChart() {
  const [data, setData] = useState<AreaRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await fetch("/api/analytics/areas-distribution", {
          cache: "no-store",
        });
        const json = await res.json();

        if (json.error) {
          setError(json.error);
        } else {
          setData(json.data || []);
        }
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
      <div className="neon-card p-4">
        <p className="text-slate-300 text-sm">Carico distribuzione aree…</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="neon-card p-4">
        <p className="text-red-300 text-sm">Errore: {error}</p>
      </div>
    );
  }

  if (!data.length) {
    return (
      <div className="neon-card p-4">
        <p className="text-slate-300 text-sm">
          Nessun dato disponibile per le aree.
        </p>
      </div>
    );
  }

  const labels = data.map((a) => a.name);
  const series = data.map((a) => a.total_guests);

  const options: any = {
    labels,
    theme: { mode: "dark" },
    legend: { position: "bottom", labels: { colors: "#e5e7eb" } },
    dataLabels: { enabled: true },
  };

  return (
    <div className="neon-card p-4">
      <h2 className="text-xl font-bold text-teal-300 mb-2">
        🧩 Distribuzione aree (storico)
      </h2>
      <p className="text-slate-400 text-xs mb-2">
        Somma totale ospiti per area, calcolata dalle prenotazioni reali.
      </p>
      <Chart options={options} series={series} type="donut" height={330} />
    </div>
  );
}
