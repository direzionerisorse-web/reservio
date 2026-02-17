"use client";

import dynamic from "next/dynamic";
const Chart = dynamic(() => import("react-apexcharts"), { ssr: false });

interface HistoryRow {
  id: string | number;
  date: string; // YYYY-MM-DD
  total_guests: number;
  total_reservations: number;
}

function isoTodayLocal() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function fmtShortIT(iso: string) {
  const s = (iso || "").trim();
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return s;
  const y = parseInt(m[1], 10);
  const mo = parseInt(m[2], 10);
  const d = parseInt(m[3], 10);
  const dt = new Date(y, mo - 1, d);
  return dt.toLocaleDateString("it-IT", { day: "2-digit", month: "2-digit" });
}

export default function TrendChart({ history }: { history: HistoryRow[] }) {
  const todayIso = isoTodayLocal();

  const sorted = [...(history || [])].sort((a, b) => {
    const da = String(a.date || "");
    const db = String(b.date || "");
    return da < db ? -1 : da > db ? 1 : 0;
  });

  const dates = sorted.map((d) => String(d.date || ""));
  const pax = sorted.map((d) => Number(d.total_guests ?? 0) || 0);
  const total = sorted.map((d) => Number(d.total_reservations ?? 0) || 0);

  const hasFuture = dates.some((d) => d > todayIso);
  const hasPast = dates.some((d) => d < todayIso);

  const todayIndex = dates.findIndex((d) => d === todayIso);

  const series = [
    { name: "Ospiti", data: pax },
    { name: "Prenotazioni", data: total },
  ];

  const title = hasFuture
    ? "Trend operativo — Oggi + prossimi giorni"
    : "Trend operativo — Ultimi giorni";

  const subtitle =
    hasFuture && hasPast
      ? "Andamento recente + previsione/programma"
      : hasFuture
        ? "Focus su presente e futuro"
        : "Andamento recente";

  const options: any = {
    chart: { type: "area", height: 300, toolbar: { show: false } },
    stroke: { curve: "smooth", width: 2 },
    fill: {
      type: "gradient",
      gradient: { shadeIntensity: 0.6, opacityFrom: 0.25, opacityTo: 0.05 },
    },
    colors: ["#32ffe0", "#00bfff"],
    xaxis: {
      categories: dates.map(fmtShortIT),
      labels: { style: { colors: "rgba(226,232,240,0.75)", fontSize: "11px" } },
      axisBorder: { color: "rgba(255,255,255,0.12)" },
      axisTicks: { color: "rgba(255,255,255,0.12)" },
    },
    yaxis: {
      labels: { style: { colors: "rgba(226,232,240,0.75)", fontSize: "11px" } },
    },
    grid: { borderColor: "rgba(255,255,255,0.10)" },
    dataLabels: { enabled: false },
    legend: {
      position: "top",
      horizontalAlign: "right",
      labels: { colors: "rgba(226,232,240,0.85)" },
    },
    tooltip: {
      theme: "dark",
      x: { show: true },
    },
    theme: { mode: "dark" },

    // Linea “OGGI” per leggere subito presente/futuro (se presente in range)
    annotations:
      todayIndex >= 0
        ? {
            xaxis: [
              {
                x: fmtShortIT(todayIso),
                borderColor: "rgba(56,189,248,0.85)",
                strokeDashArray: 4,
                label: {
                  text: "OGGI",
                  style: {
                    background: "rgba(56,189,248,0.18)",
                    color: "rgba(226,232,240,0.95)",
                    fontSize: "11px",
                  },
                },
              },
            ],
          }
        : undefined,
  };

  return (
    <div className="neon-card p-4">
      <div className="flex items-start justify-between gap-3 mb-2">
        <div>
          <h2 className="text-xl font-bold text-teal-300">{title}</h2>
          <div className="text-xs text-slate-300/70">{subtitle}</div>
        </div>
        {hasFuture && (
          <div className="text-[11px] px-2 py-1 rounded-full border border-cyan-300/20 bg-cyan-500/10 text-cyan-100/90">
            forward-looking
          </div>
        )}
      </div>

      <Chart options={options} series={series} type="area" height={300} />
    </div>
  );
}
