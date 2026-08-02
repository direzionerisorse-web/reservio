"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import AnalyticsStatsMini from "@/components/analytics/AnalyticsStats";
import RealTimeOccupancy from "@/components/analytics/RealTimeOccupancy";
import RadarMini from "@/components/analytics/RadarMini";
import HeatmapMini from "@/components/analytics/Heatmap24hModern";
import RunAnalyticsButton from "@/components/RunAnalyticsButton";
import DocsSyncButton from "@/components/DocsSyncButton";
import { supabase } from "@/lib/supabaseClient";
import { useRestaurantStore } from "@/lib/store";
import { dateInTimeZone } from "@/lib/reservations/core";

// nuovi componenti insights PRO
import PeakHours from "@/components/analytics/PeakHours";
import RotationTables from "@/components/analytics/RotationTables";
import TrendWeek from "@/components/analytics/TrendWeek";

type PrintLayout = "normal" | "compact";

interface PrintableSections {
  kpiGlobal: boolean;
  analyticsStats: boolean;
  live: boolean;
  radar: boolean;
  heatmap: boolean;
  insights: boolean;
}

export default function AnalyticsPage() {
  const [globalLoad, setGlobalLoad] = useState(0);
  const [globalLoadError, setGlobalLoadError] = useState<string | null>(null);
  const restaurantId = useRestaurantStore((state: any) =>
    (state?.restaurantId || state?.restaurant_id || state?.selectedRestaurantId || state?.selectedRestaurant?.id || null) as string | null,
  );
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  const [printLayout, setPrintLayout] = useState<PrintLayout>("normal");

  const [selectedSections, setSelectedSections] = useState<PrintableSections>({
    kpiGlobal: true,
    analyticsStats: true,
    live: true,
    radar: true,
    heatmap: true,
    insights: true,
  });

  const hasSelectedSections =
    selectedSections.kpiGlobal ||
    selectedSections.analyticsStats ||
    selectedSections.live ||
    selectedSections.radar ||
    selectedSections.heatmap ||
    selectedSections.insights;

  // ===========================
  // CARICO GLOBALE (API)
  // ===========================
  useEffect(() => {
    const load = async () => {
      try {
        if (!restaurantId) throw new Error("Seleziona un ristorante.");
        const { data } = await supabase.auth.getSession();
        const token = data.session?.access_token;
        if (!token) throw new Error("Sessione scaduta.");
        const params = new URLSearchParams({
          restaurant_id: restaurantId,
          date: dateInTimeZone(),
        });
        const r = await fetch(`/api/analytics/global-status?${params}`, {
          cache: "no-store",
          headers: { Authorization: `Bearer ${token}` },
        });
        const d = await r.json().catch(() => null);
        if (!r.ok || !d?.ok) throw new Error(d?.error || "Carico globale non disponibile.");
        setGlobalLoad(d.globalLoad ?? 0);
        setGlobalLoadError(null);
      } catch (error) {
        setGlobalLoadError(error instanceof Error ? error.message : "Carico globale non disponibile.");
      }
    };
    load();
    const t = setInterval(load, 15000);
    return () => clearInterval(t);
  }, [restaurantId]);

  // ===========================
  // GESTIONE CHECKBOX / RADIO
  // ===========================
  const toggleSection = (key: keyof PrintableSections) => {
    setSelectedSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleSelectAll = () => {
    setSelectedSections({
      kpiGlobal: true,
      analyticsStats: true,
      live: true,
      radar: true,
      heatmap: true,
      insights: true,
    });
  };

  const handleClearAll = () => {
    setSelectedSections({
      kpiGlobal: false,
      analyticsStats: false,
      live: false,
      radar: false,
      heatmap: false,
      insights: false,
    });
  };

  // ===========================
  // STAMPA ROYAL A4
  // ===========================
  const handlePrint = () => {
    if (!hasSelectedSections) {
      alert("Seleziona almeno una sezione da stampare.");
      return;
    }

    const body = document.body;

    // attivo modalità print
    body.classList.add("print-mode");

    if (printLayout === "compact") {
      body.classList.add("print-compact");
    } else {
      body.classList.remove("print-compact");
    }

    // pulisco le classi precedenti
    body.classList.remove(
      "print-kpi-global",
      "print-analytics-stats",
      "print-live",
      "print-radar",
      "print-heatmap",
      "print-insights",
    );

    if (selectedSections.kpiGlobal) body.classList.add("print-kpi-global");
    if (selectedSections.analyticsStats)
      body.classList.add("print-analytics-stats");
    if (selectedSections.live) body.classList.add("print-live");
    if (selectedSections.radar) body.classList.add("print-radar");
    if (selectedSections.heatmap) body.classList.add("print-heatmap");
    if (selectedSections.insights) body.classList.add("print-insights");

    setIsPrintModalOpen(false);

    // piccolo delay per permettere al browser di applicare le classi
    setTimeout(() => {
      window.print();
    }, 150);

    // ripulisco dopo la stampa
    setTimeout(() => {
      body.classList.remove(
        "print-mode",
        "print-compact",
        "print-kpi-global",
        "print-analytics-stats",
        "print-live",
        "print-radar",
        "print-heatmap",
        "print-insights",
      );
    }, 1000);
  };

  return (
    <>
      <main className="min-h-screen px-6 py-10">
        {/* WRAPPER PER A4 (sia schermo che stampa) */}
        <div className="analytics-a4 mx-auto max-w-[1800px]">
          {/* HEADER */}
          <div className="flex items-center justify-between mb-10 analytics-title-print">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-[rgba(0,255,230,0.12)] border border-[rgba(0,255,230,0.35)] shadow-[0_0_20px_rgba(0,255,230,0.5)] flex items-center justify-center">
                <span className="text-[#32ffe0] text-2xl">📊</span>
              </div>

              <div>
                <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight bg-gradient-to-r from-[#32ffe0] to-[#00d2ff] bg-clip-text text-transparent">
                  Analytics — Vision 2026
                </h1>
                <p className="mt-1 text-gray-300 text-sm">
                  Intelligenza operativa in tempo reale, per decisioni
                  immediate.
                </p>
              </div>
            </div>

            {/* Pulsanti (solo schermo) */}
            <div className="flex gap-3 no-print">
              <button
                onClick={() => setIsPrintModalOpen(true)}
                className="px-4 py-2 rounded-lg font-bold text-sm text-teal-100 border border-teal-400/60 bg-[rgba(0,20,30,0.85)] shadow-[0_0_15px_rgba(0,255,230,0.5)]"
              >
                🖨️ Stampa
              </button>

              <Link href="/admin/analytics/history">📚 Storico</Link>

              <DocsSyncButton />

              <Link
                href="/admin/tables/advanced-page"
                className="px-4 py-2 rounded-lg font-bold text-sm text-slate-900 bg-teal-400 shadow-[0_0_15px_rgba(0,255,230,0.6)]"
              >
                ⬅️ Torna alla Piantina
              </Link>
            </div>
          </div>

          {/* Pulsante generazione storico (solo schermo) */}
          <div className="no-print mb-6">
            <RunAnalyticsButton />
          </div>

          {/* CONTENUTO 3 COLONNE */}
          <div className="analytics-grid grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* COLONNA 1 — KPI + LIVE */}
            <div className="space-y-6">
              {/* Carico globale */}
              <div className="neon-card p-4 printable-section printable-kpi-global">
                <p className="text-xs text-slate-400 uppercase">
                  Carico Globale Stimato
                </p>
                <span className="text-3xl font-bold text-teal-300">
                  {globalLoad}%
                </span>
                {globalLoadError && <p className="mt-2 text-xs text-red-300">{globalLoadError}</p>}
                <p className="text-[11px] text-slate-500 mt-1">
                  Basato su prenotazioni attive e capacità configurata.
                </p>
              </div>

              {/* Statistiche principali */}
              <div className="neon-card p-4 printable-section printable-analytics-stats">
                <AnalyticsStatsMini />
              </div>

              {/* Occupazione live compatta */}
              <div className="neon-card p-4 printable-section printable-live">
                <RealTimeOccupancy />
              </div>
            </div>

            {/* COLONNA 2 — RADAR + HEATMAP */}
            <div className="space-y-6">
              {/* RADAR PREMIUM */}
              <div className="neon-card p-4 printable-section printable-radar">
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <p className="text-[11px] uppercase text-slate-400">
                      Radar Aree
                    </p>
                    <h2 className="text-lg font-bold text-teal-300">
                      Premium 2026 — Carico Relativo
                    </h2>
                    <p className="text-[11px] text-slate-500">
                      Confronto visivo tra le aree principali per capire dove si
                      concentra il flusso.
                    </p>
                  </div>
                  <span className="text-[10px] px-3 py-1 rounded-full border border-teal-500/60 text-teal-300 bg-teal-500/10">
                    Live da Supabase
                  </span>
                </div>

                <div className="mt-3">
                  <RadarMini />
                </div>
              </div>

              {/* HEATMAP PREMIUM */}
              <div className="neon-card p-4 printable-section printable-heatmap">
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <p className="text-[11px] uppercase text-slate-400">
                      Heatmap Aree
                    </p>
                    <h2 className="text-lg font-bold text-teal-300">
                      Intensità ospiti per area
                    </h2>
                    <p className="text-[11px] text-slate-500">
                      Barre compatte per capire a colpo d&apos;occhio quali zone
                      sono più stressate.
                    </p>
                  </div>
                  <span className="text-[10px] px-3 py-1 rounded-full border border-fuchsia-500/60 text-fuchsia-300 bg-fuchsia-500/10">
                    24h View
                  </span>
                </div>

                <div className="mt-3">
                  <HeatmapMini />
                </div>
              </div>
            </div>

            {/* COLONNA 3 — INSIGHTS PRO */}
            <div className="space-y-6 printable-section printable-insights">
              {/* Peak Hours */}
              <div className="neon-card p-4">
                <h2 className="text-lg font-bold text-teal-300 mb-1">
                  ⏱️ Peak Hours (oggi)
                </h2>
                <p className="text-slate-300 text-sm">
                  Visualizza i momenti di maggiore concentrazione di
                  prenotazioni e check-in.
                </p>
                <p className="text-[11px] text-slate-500 mt-1">
                  Analisi basata sulle prenotazioni confermate e in arrivo.
                </p>
                <PeakHours />
              </div>

              {/* Rotazione Tavoli */}
              <div className="neon-card p-4">
                <h2 className="text-lg font-bold text-teal-300 mb-1">
                  🔄 Rotazione Tavoli
                </h2>
                <p className="text-slate-300 text-sm">
                  Indicatore sintetico basato sui flussi serali e sui tempi medi
                  di permanenza.
                </p>
                <p className="text-[11px] text-slate-500 mt-1">
                  Usa i dati di check-in / check-out per stimare la performance
                  dei tavoli.
                </p>
                <RotationTables />
              </div>

              {/* Trend Settimanale */}
              <div className="neon-card p-4">
                <h2 className="text-lg font-bold text-teal-300 mb-1">
                  📈 Trend Settimanale
                </h2>
                <p className="text-slate-300 text-sm">
                  Mini-trend dei volumi rispetto alla media della settimana,
                  utile per capire se si è sopra o sotto le attese.
                </p>
                <p className="text-[11px] text-slate-500 mt-1">
                  Basato sulle prenotazioni degli ultimi 7 giorni su Supabase.
                </p>
                <TrendWeek />
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* MODALE STAMPA AVANZATA */}
      {isPrintModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 no-print">
          <div className="w-full max-w-md bg-slate-950/95 border border-teal-400/40 rounded-2xl p-6 shadow-[0_0_40px_rgba(34,211,238,0.6)]">
            <h2 className="text-teal-300 font-bold text-lg mb-3 flex items-center gap-2">
              <span>🖨️ Stampa Analytics</span>
              <span className="text-[10px] px-2 py-0.5 rounded-full border border-teal-400/60 text-teal-200">
                Royal A4
              </span>
            </h2>

            <p className="text-slate-300 text-sm mb-3">
              Scegli cosa includere nella stampa. Puoi selezionare una o più
              sezioni.
            </p>

            {/* Sezioni */}
            <div className="space-y-2 text-sm text-slate-200 mb-4">
              {[
                ["kpiGlobal", "Carico globale"],
                ["analyticsStats", "Statistiche KPI"],
                ["live", "Occupazione live"],
                ["radar", "Radar Aree"],
                ["heatmap", "Heatmap Aree"],
                ["insights", "Box insights (Peak, Rotazione, Trend)"],
              ].map(([key, label]) => (
                <label
                  key={key}
                  className="flex items-center gap-2 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    className="accent-teal-400"
                    checked={selectedSections[key as keyof PrintableSections]}
                    onChange={() =>
                      toggleSection(key as keyof PrintableSections)
                    }
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>

            {/* Bottoni rapido tutto/niente */}
            <div className="flex gap-2 mb-4">
              <button
                onClick={handleSelectAll}
                className="px-3 py-1 border border-teal-400 text-teal-300 rounded text-xs"
              >
                Tutto
              </button>
              <button
                onClick={handleClearAll}
                className="px-3 py-1 border border-slate-600 text-slate-300 rounded text-xs"
              >
                Niente
              </button>
            </div>

            {/* Layout */}
            <div className="mb-4">
              <p className="text-xs text-slate-400 uppercase mb-1">Layout</p>

              <label className="flex items-center gap-2 text-sm text-slate-200">
                <input
                  type="radio"
                  name="layout"
                  className="accent-teal-400"
                  checked={printLayout === "normal"}
                  onChange={() => setPrintLayout("normal")}
                />
                <span>Normale multipagina A4</span>
              </label>

              <label className="flex items-center gap-2 text-sm text-slate-200 mt-1">
                <input
                  type="radio"
                  name="layout"
                  className="accent-teal-400"
                  checked={printLayout === "compact"}
                  onChange={() => setPrintLayout("compact")}
                />
                <span>
                  A4 compatto (margini ridotti, più elementi per pagina)
                </span>
              </label>
            </div>

            <p className="text-[11px] text-slate-500 mb-4">
              Suggerimento: per avere il miglior risultato, imposta la stampante
              in modalità A4 verticale e abilita la stampa di sfondi/colore.
            </p>

            <div className="flex justify-end gap-3">
              <button
                onClick={() => setIsPrintModalOpen(false)}
                className="px-4 py-2 border border-slate-500 rounded-lg text-slate-300 text-sm"
              >
                Annulla
              </button>

              <button
                onClick={handlePrint}
                className="px-4 py-2 bg-teal-400 text-slate-900 font-bold rounded-lg shadow-lg text-sm"
              >
                Stampa ora
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CSS GLOBAL PER STAMPA ROYAL */}
      <style jsx global>{`
        /* Cornice A4 anche a schermo (leggera) */
        .analytics-a4 {
          position: relative;
        }

        @media print {
          body {
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
            background: #020617 !important;
            margin: 0;
            padding: 0;
          }

          main {
            padding: 0 !important;
          }

          .no-print {
            display: none !important;
          }

          /* FRAME ROYAL A4 */
          .analytics-a4 {
            box-sizing: border-box;
            width: 210mm;
            min-height: 297mm;
            margin: 0 auto;
            padding: 10mm 12mm;
            border-radius: 10px;
            border: 1.5mm solid rgba(45, 212, 191, 0.7);
            box-shadow:
              0 0 0 3px rgba(250, 204, 21, 0.4),
              0 0 25px rgba(56, 189, 248, 0.6);
            background: radial-gradient(
              circle at top,
              #020617 0%,
              #020617 40%,
              #000000 100%
            );
          }

          body.print-compact .analytics-a4 {
            padding: 6mm 8mm;
          }

          .analytics-title-print {
            text-align: center;
          }

          .analytics-title-print h1 {
            font-size: 24pt;
          }

          .analytics-grid {
            gap: 6mm;
          }

          body.print-compact .analytics-grid {
            gap: 4mm;
          }

          /* Sezioni stampabili: default nascoste,
             visibili solo se il body ha la classe corrispondente */
          .printable-section {
            display: none !important;
            page-break-inside: avoid;
          }

          body.print-kpi-global .printable-kpi-global,
          body.print-analytics-stats .printable-analytics-stats,
          body.print-live .printable-live,
          body.print-radar .printable-radar,
          body.print-heatmap .printable-heatmap,
          body.print-insights .printable-insights {
            display: block !important;
          }

          @page {
            size: A4 portrait;
            margin: 6mm;
          }
        }
      `}</style>
    </>
  );
}
