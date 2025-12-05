"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import AreaBreakdownChart from "@/components/analytics/history/AreaBreakdownChart";

const Chart = dynamic(() => import("react-apexcharts"), { ssr: false });

interface HistoryRow {
  id: number;
  date: string;
  total_reservations: number;
  total_guests: number;
  peak_hour: string | null;
  peak_guests: number | null;
}

type PeriodType = "all" | "last30" | "month" | "year" | "custom";

export default function HistoryPage() {
  const [historyAll, setHistoryAll] = useState<HistoryRow[]>([]);
  const [filtered, setFiltered] = useState<HistoryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [periodType, setPeriodType] = useState<PeriodType>("last30");
  const [month, setMonth] = useState<number>(new Date().getMonth() + 1);
  const [year, setYear] = useState<number>(new Date().getFullYear());
  const [customFrom, setCustomFrom] = useState<string>("");
  const [customTo, setCustomTo] = useState<string>("");

  const [compareMonth1, setCompareMonth1] = useState<number>(new Date().getMonth() + 1);
  const [compareYear1, setCompareYear1] = useState<number>(new Date().getFullYear());
  const [compareMonth2, setCompareMonth2] = useState<number>(new Date().getMonth());
  const [compareYear2, setCompareYear2] = useState<number>(new Date().getFullYear());

  const [aiLoading, setAiLoading] = useState(false);
  const [aiText, setAiText] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);

  // CARICA TUTTO LO STORICO (una volta sola)
  useEffect(() => {
    const load = async () => {
      try {
        const baseUrl =
          process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

        const res = await fetch(`${baseUrl}/api/analytics/history`, {
          cache: "no-store",
        });
        const json = await res.json();

        if (json.error) {
          setError(json.error);
        } else {
          setHistoryAll(json.data || []);
        }
      } catch (err: any) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  // APPLICA FILTRI
  useEffect(() => {
    if (!historyAll.length) {
      setFiltered([]);
      return;
    }

    let data = [...historyAll];

    if (periodType === "last30") {
      const last30 = data.slice(-30);
      data = last30;
    } else if (periodType === "month") {
      data = data.filter((r) => {
        const d = new Date(r.date);
        return (
          d.getMonth() + 1 === month &&
          d.getFullYear() === year
        );
      });
    } else if (periodType === "year") {
      data = data.filter((r) => {
        const d = new Date(r.date);
        return d.getFullYear() === year;
      });
    } else if (periodType === "custom" && customFrom && customTo) {
      data = data.filter((r) => r.date >= customFrom && r.date <= customTo);
    }
    // "all" → niente filtro

    setFiltered(data);
  }, [historyAll, periodType, month, year, customFrom, customTo]);

  // DATI PER TREND CHART
  const trendSeries = useMemo(() => {
    const dates = filtered.map((r) => r.date);
    const guests = filtered.map((r) => r.total_guests);
    const reservations = filtered.map((r) => r.total_reservations);

    return {
      dates,
      series: [
        { name: "Ospiti", data: guests },
        { name: "Prenotazioni", data: reservations },
      ],
    };
  }, [filtered]);

  const trendOptions: any = {
    chart: { type: "area", height: 300, toolbar: { show: false } },
    stroke: { curve: "smooth" },
    colors: ["#32ffe0", "#00bfff"],
    xaxis: { categories: trendSeries.dates },
    grid: { borderColor: "rgba(255,255,255,0.1)" },
    theme: { mode: "dark" },
  };

  // CONFRONTO MESE vs MESE
  function aggregateMonth(year: number, month: number) {
    const rows = historyAll.filter((r) => {
      const d = new Date(r.date);
      return d.getFullYear() === year && d.getMonth() + 1 === month;
    });
    const totalGuests = rows.reduce((s, r) => s + (r.total_guests ?? 0), 0);
    const totalRes = rows.reduce(
      (s, r) => s + (r.total_reservations ?? 0),
      0
    );
    return { totalGuests, totalRes };
  }

  const monthCompareData = useMemo(() => {
    const m1 = aggregateMonth(compareYear1, compareMonth1);
    const m2 = aggregateMonth(compareYear2, compareMonth2);
    return { m1, m2 };
  }, [historyAll, compareMonth1, compareMonth2, compareYear1, compareYear2]);

  const monthCompareOptions: any = {
    chart: { type: "bar", stacked: false, toolbar: { show: false } },
    xaxis: {
      categories: ["Ospiti", "Prenotazioni"],
      labels: { style: { colors: "#e5e7eb" } },
    },
    legend: {
      labels: { colors: "#e5e7eb" },
    },
    theme: { mode: "dark" },
    grid: { borderColor: "rgba(255,255,255,0.1)" },
  };

  const monthCompareSeries = [
    {
      name: `M1 ${compareMonth1}/${compareYear1}`,
      data: [monthCompareData.m1.totalGuests, monthCompareData.m1.totalRes],
    },
    {
      name: `M2 ${compareMonth2}/${compareYear2}`,
      data: [monthCompareData.m2.totalGuests, monthCompareData.m2.totalRes],
    },
  ];

  // ESPORTAZIONE CSV (Excel-friendly)
  function exportCsv() {
    if (!filtered.length) return;

    const headers = [
      "date",
      "total_reservations",
      "total_guests",
      "peak_hour",
      "peak_guests",
    ];
    const rows = filtered.map((r) =>
      [
        r.date,
        r.total_reservations,
        r.total_guests,
        r.peak_hour ?? "",
        r.peak_guests ?? "",
      ].join(";")
    );
    const csv = [headers.join(";"), ...rows].join("\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "analytics_history.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  // STAMPA PDF (usando stampa browser)
  function printPdf() {
    window.print();
  }

  // PREVISIONI AI
  async function runAi() {
    if (!historyAll.length) return;
    setAiLoading(true);
    setAiError(null);
    setAiText(null);

    try {
      const res = await fetch("/api/analytics/predictions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ history: historyAll }),
      });
      const json = await res.json();
      if (json.error) {
        setAiError(json.error);
      } else {
        setAiText(json.text);
      }
    } catch (err: any) {
      setAiError(err.message);
    } finally {
      setAiLoading(false);
    }
  }

  const yearsAvailable = useMemo(() => {
    const set = new Set<number>();
    historyAll.forEach((r) => {
      const d = new Date(r.date);
      set.add(d.getFullYear());
    });
    return Array.from(set).sort();
  }, [historyAll]);

  const monthsOptions = [
    { value: 1, label: "Gen" },
    { value: 2, label: "Feb" },
    { value: 3, label: "Mar" },
    { value: 4, label: "Apr" },
    { value: 5, label: "Mag" },
    { value: 6, label: "Giu" },
    { value: 7, label: "Lug" },
    { value: 8, label: "Ago" },
    { value: 9, label: "Set" },
    { value: 10, label: "Ott" },
    { value: 11, label: "Nov" },
    { value: 12, label: "Dic" },
  ];

  return (
    <div className="p-6 max-w-[1600px] mx-auto print:bg-black">

      {/* HEADER + TORNA AD ANALYTICS */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold text-teal-300 mb-1">
            📚 Analytics — Storico avanzato
          </h1>
          <p className="text-slate-400 text-sm">
            Periodi, confronti, esportazioni e previsioni intelligenti.
          </p>
        </div>

        <div className="flex gap-3 no-print">
          <Link
            href="/admin/analytics"
            className="px-4 py-2 rounded-lg font-bold text-sm text-slate-900 bg-teal-400 shadow-[0_0_15px_rgba(0,255,230,0.6)]"
          >
            ⬅️ Torna a Analytics
          </Link>
        </div>
      </div>

      {loading && <p className="text-slate-300">Caricamento storico…</p>}
      {error && <p className="text-red-400">Errore: {error}</p>}

      {!loading && !error && (
        <div className="space-y-8">

          {/* FILTRI PERIODO */}
          <div className="neon-card p-4">
            <h2 className="text-lg font-bold text-teal-300 mb-2">
              🎛️ Filtri periodo
            </h2>

            <div className="flex flex-wrap gap-4 items-end">

              <div>
                <label className="block text-xs text-slate-400 mb-1">
                  Tipo periodo
                </label>
                <select
                  value={periodType}
                  onChange={(e) =>
                    setPeriodType(e.target.value as PeriodType)
                  }
                  className="bg-slate-900 border border-slate-600 rounded px-2 py-1 text-sm"
                >
                  <option value="all">Tutto lo storico</option>
                  <option value="last30">Ultimi 30 giorni</option>
                  <option value="month">Mese specifico</option>
                  <option value="year">Anno specifico</option>
                  <option value="custom">Intervallo personalizzato</option>
                </select>
              </div>

              {periodType === "month" && (
                <>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">
                      Mese
                    </label>
                    <select
                      value={month}
                      onChange={(e) => setMonth(Number(e.target.value))}
                      className="bg-slate-900 border border-slate-600 rounded px-2 py-1 text-sm"
                    >
                      {monthsOptions.map((m) => (
                        <option key={m.value} value={m.value}>
                          {m.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs text-slate-400 mb-1">
                      Anno
                    </label>
                    <select
                      value={year}
                      onChange={(e) => setYear(Number(e.target.value))}
                      className="bg-slate-900 border border-slate-600 rounded px-2 py-1 text-sm"
                    >
                      {yearsAvailable.map((y) => (
                        <option key={y} value={y}>
                          {y}
                        </option>
                      ))}
                    </select>
                  </div>
                </>
              )}

              {periodType === "year" && (
                <div>
                  <label className="block text-xs text-slate-400 mb-1">
                    Anno
                  </label>
                  <select
                    value={year}
                    onChange={(e) => setYear(Number(e.target.value))}
                    className="bg-slate-900 border border-slate-600 rounded px-2 py-1 text-sm"
                  >
                    {yearsAvailable.map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {periodType === "custom" && (
                <>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">
                      Dal
                    </label>
                    <input
                      type="date"
                      value={customFrom}
                      onChange={(e) => setCustomFrom(e.target.value)}
                      className="bg-slate-900 border border-slate-600 rounded px-2 py-1 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">
                      Al
                    </label>
                    <input
                      type="date"
                      value={customTo}
                      onChange={(e) => setCustomTo(e.target.value)}
                      className="bg-slate-900 border border-slate-600 rounded px-2 py-1 text-sm"
                    />
                  </div>
                </>
              )}

              <div className="ml-auto text-right text-xs text-slate-400">
                <p>Righe attive: <span className="text-teal-300">{filtered.length}</span></p>
              </div>
            </div>
          </div>

          {/* DISTRIBUZIONE AREE */}
          <AreaBreakdownChart />

          {/* TREND STORICO */}
          <div className="neon-card p-4">
            <h2 className="text-xl font-bold text-teal-300 mb-2">
              📈 Trend storico — Ospiti & Prenotazioni
            </h2>
            {filtered.length === 0 ? (
              <p className="text-slate-300 text-sm">
                Nessun dato nel periodo selezionato.
              </p>
            ) : (
              <Chart
                options={trendOptions}
                series={trendSeries.series}
                type="area"
                height={300}
              />
            )}
          </div>

          {/* CONFRONTO MESE vs MESE */}
          <div className="neon-card p-4">
            <div className="flex justify-between items-center mb-3">
              <h2 className="text-xl font-bold text-teal-300">
                ⚖️ Confronto Mese vs Mese
              </h2>
            </div>

            <div className="flex flex-wrap gap-4 mb-4">
              <div>
                <p className="text-xs text-slate-400 mb-1">Mese 1</p>
                <div className="flex gap-2">
                  <select
                    value={compareMonth1}
                    onChange={(e) =>
                      setCompareMonth1(Number(e.target.value))
                    }
                    className="bg-slate-900 border border-slate-600 rounded px-2 py-1 text-sm"
                  >
                    {monthsOptions.map((m) => (
                      <option key={m.value} value={m.value}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                  <select
                    value={compareYear1}
                    onChange={(e) =>
                      setCompareYear1(Number(e.target.value))
                    }
                    className="bg-slate-900 border border-slate-600 rounded px-2 py-1 text-sm"
                  >
                    {yearsAvailable.map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <p className="text-xs text-slate-400 mb-1">Mese 2</p>
                <div className="flex gap-2">
                  <select
                    value={compareMonth2}
                    onChange={(e) =>
                      setCompareMonth2(Number(e.target.value))
                    }
                    className="bg-slate-900 border border-slate-600 rounded px-2 py-1 text-sm"
                  >
                    {monthsOptions.map((m) => (
                      <option key={m.value} value={m.value}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                  <select
                    value={compareYear2}
                    onChange={(e) =>
                      setCompareYear2(Number(e.target.value))
                    }
                    className="bg-slate-900 border border-slate-600 rounded px-2 py-1 text-sm"
                  >
                    {yearsAvailable.map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            <Chart
              options={monthCompareOptions}
              series={monthCompareSeries}
              type="bar"
              height={260}
            />
          </div>

          {/* PREVISIONI AI */}
          <div className="neon-card p-4">
            <div className="flex justify-between items-center mb-2">
              <h2 className="text-xl font-bold text-teal-300">
                🤖 Previsioni AI basate sullo storico
              </h2>
              <button
                onClick={runAi}
                disabled={aiLoading || !historyAll.length}
                className="px-3 py-1 rounded-lg text-xs font-bold bg-fuchsia-500 text-black shadow-[0_0_15px_rgba(244,114,182,0.7)] disabled:opacity-50"
              >
                {aiLoading ? "Calcolo…" : "Calcola previsioni"}
              </button>
            </div>

            {aiError && (
              <p className="text-red-400 text-sm mb-2">Errore: {aiError}</p>
            )}
            {aiText && (
              <div className="mt-2 p-3 rounded-lg bg-slate-900/70 border border-slate-600 text-sm whitespace-pre-line">
                {aiText}
              </div>
            )}
            {!aiText && !aiError && !aiLoading && (
              <p className="text-slate-400 text-sm">
                Usa il pulsante per generare indicazioni previsionali basate
                sugli ultimi dati memorizzati.
              </p>
            )}
          </div>

          {/* ESPORTAZIONI */}
          <div className="neon-card p-4 no-print">
            <h2 className="text-lg font-bold text-teal-300 mb-2">
              📦 Esportazioni
            </h2>
            <div className="flex flex-wrap gap-3">
              <button
                onClick={exportCsv}
                disabled={!filtered.length}
                className="px-4 py-2 rounded-lg text-sm font-bold bg-amber-400 text-black shadow-[0_0_12px_rgba(251,191,36,0.7)] disabled:opacity-50"
              >
                📊 Esporta Excel (CSV)
              </button>

              <button
                onClick={printPdf}
                className="px-4 py-2 rounded-lg text-sm font-bold bg-rose-400 text-black shadow-[0_0_12px_rgba(251,113,133,0.7)]"
              >
                📄 Stampa / PDF report
              </button>
            </div>
            <p className="text-xs text-slate-500 mt-2">
              Per il PDF, usa la finestra di stampa del browser e seleziona "Salva come PDF".
            </p>
          </div>

        </div>
      )}
    </div>
  );
}
