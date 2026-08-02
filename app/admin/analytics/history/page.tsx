"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import AreaBreakdownChart from "@/components/analytics/history/AreaBreakdownChart";
import { useRestaurantStore } from "@/lib/store";
import { supabase } from "@/lib/supabaseClient";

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

  const [aiLoading, setAiLoading] = useState(false);
  const [aiText, setAiText] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);

  // tenant (SaaS)
  const restaurantId = useRestaurantStore((s: any) => {
    return (s?.restaurantId ||
      s?.restaurant_id ||
      s?.selectedRestaurantId ||
      s?.selectedRestaurant?.id ||
      null) as string | null;
  });

  // CARICA STORICO (tenant-aware)
  useEffect(() => {
    let alive = true;

    const load = async () => {
      setLoading(true);
      setError(null);

      try {
        if (!restaurantId) {
          if (!alive) return;
          setHistoryAll([]);
          setLoading(false);
          return;
        }

        const { data: auth } = await supabase.auth.getSession();
        const token = auth.session?.access_token;
        if (!token) throw new Error("Sessione scaduta");
        const params = new URLSearchParams({ restaurant_id: restaurantId });
        const res = await fetch(`/api/analytics/history?${params}`, {
          cache: "no-store",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        const json = await res.json();

        if (!alive) return;

        if (!res.ok || json?.error) {
          setError("Storico non disponibile.");
          setHistoryAll([]);
        } else {
          setHistoryAll(json.data || []);
        }
      } catch {
        if (!alive) return;
        setError("Storico non disponibile.");
        setHistoryAll([]);
      } finally {
        if (!alive) return;
        setLoading(false);
      }
    };

    load();
    return () => {
      alive = false;
    };
  }, [restaurantId]);

  // APPLICA FILTRI
  useEffect(() => {
    if (!historyAll.length) {
      setFiltered([]);
      return;
    }

    let data = [...historyAll];

    if (periodType === "last30") {
      data = data.slice(-30);
    } else if (periodType === "month") {
      data = data.filter((r) => {
        const d = new Date(r.date);
        return d.getMonth() + 1 === month && d.getFullYear() === year;
      });
    } else if (periodType === "year") {
      data = data.filter((r) => {
        const d = new Date(r.date);
        return d.getFullYear() === year;
      });
    } else if (periodType === "custom" && customFrom && customTo) {
      data = data.filter((r) => r.date >= customFrom && r.date <= customTo);
    }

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
      ].join(";"),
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

  function printPdf() {
    window.print();
  }

  // PREVISIONI AI (resta: serve per futuro, non per confronto “ieri”)
  async function runAi() {
    if (!historyAll.length) return;
    setAiLoading(true);
    setAiError(null);
    setAiText(null);

    try {
      if (!restaurantId) throw new Error("Ristorante richiesto");
      const { data: auth } = await supabase.auth.getSession();
      const token = auth.session?.access_token;
      if (!token) throw new Error("Sessione scaduta");

      const res = await fetch("/api/analytics/predictions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ restaurant_id: restaurantId }),
      });
      const json = await res.json();
      if (json?.error) setAiError("Previsioni non disponibili.");
      else setAiText(json.text);
    } catch {
      setAiError("Previsioni non disponibili.");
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
      {/* HEADER */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold text-teal-300 mb-1">
            📚 Analytics — Storico
          </h1>
          <p className="text-slate-400 text-sm">
            Trend e base dati per previsione e pianificazione.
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

      {!restaurantId && (
        <div className="neon-card p-4">
          <p className="text-slate-300 text-sm">
            Seleziona un ristorante per vedere lo storico.
          </p>
        </div>
      )}

      {restaurantId && loading && (
        <p className="text-slate-300">Caricamento storico…</p>
      )}
      {restaurantId && error && <p className="text-rose-300">{error}</p>}

      {restaurantId && !loading && !error && (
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
                  onChange={(e) => setPeriodType(e.target.value as PeriodType)}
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
                <p>
                  Righe attive:{" "}
                  <span className="text-teal-300">{filtered.length}</span>
                </p>
              </div>
            </div>
          </div>

          {/* DISTRIBUZIONE AREE */}
          <AreaBreakdownChart />

          {/* TREND */}
          <div className="neon-card p-4">
            <h2 className="text-xl font-bold text-teal-300 mb-2">
              📈 Trend — Ospiti & Prenotazioni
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

          {/* PREVISIONI */}
          <div className="neon-card p-4">
            <div className="flex justify-between items-center mb-2">
              <h2 className="text-xl font-bold text-teal-300">🤖 Previsioni</h2>
              <button
                onClick={runAi}
                disabled={aiLoading || !historyAll.length}
                className="px-3 py-1 rounded-lg text-xs font-bold bg-fuchsia-500 text-black shadow-[0_0_15px_rgba(244,114,182,0.7)] disabled:opacity-50"
              >
                {aiLoading ? "Calcolo…" : "Calcola"}
              </button>
            </div>

            {aiError && <p className="text-rose-300 text-sm mb-2">{aiError}</p>}
            {aiText && (
              <div className="mt-2 p-3 rounded-lg bg-slate-900/70 border border-slate-600 text-sm whitespace-pre-line">
                {aiText}
              </div>
            )}
            {!aiText && !aiError && !aiLoading && (
              <p className="text-slate-400 text-sm">
                Usa lo storico come base per pianificazione e stima carico.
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
                📊 Esporta CSV
              </button>

              <button
                onClick={printPdf}
                className="px-4 py-2 rounded-lg text-sm font-bold bg-rose-400 text-black shadow-[0_0_12px_rgba(251,113,133,0.7)]"
              >
                📄 Stampa / PDF
              </button>
            </div>
            <p className="text-xs text-slate-500 mt-2">
              Per il PDF, usa la finestra di stampa del browser e seleziona
              "Salva come PDF".
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
