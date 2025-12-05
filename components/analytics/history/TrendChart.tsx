"use client";

import dynamic from "next/dynamic";
const Chart = dynamic(() => import("react-apexcharts"), { ssr: false });

interface HistoryRow {
  id: string | number;
  date: string;
  total_guests: number;
  total_reservations: number;
}

export default function TrendChart({ history }: { history: HistoryRow[] }) {
  const dates = history.map((d) => d.date);
  const pax = history.map((d) => d.total_guests);
  const total = history.map((d) => d.total_reservations);

  const series = [
    {
      name: "Ospiti",
      data: pax,
    },
    {
      name: "Prenotazioni",
      data: total,
    },
  ];

  const options: any = {
    chart: { type: "area", height: 300, toolbar: { show: false } },
    stroke: { curve: "smooth" },
    colors: ["#32ffe0", "#00bfff"],
    xaxis: { categories: dates },
    grid: { borderColor: "rgba(255,255,255,0.1)" },
    theme: { mode: "dark" },
  };

  return (
    <div className="neon-card p-4">
      <h2 className="text-xl font-bold text-teal-300 mb-2">
        📈 Trend storico — Ospiti & Prenotazioni
      </h2>
      <Chart options={options} series={series} type="area" height={300} />
    </div>
  );
}
