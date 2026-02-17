"use client";

import { AnimatedNumber } from "@/components/cockpit/kpi-widgets";

export function LiveMainGrid(props: {
  freeTablesCount: number;
  occupiedTablesCount: number;
  arrivingTablesCount: number;
  reservedTablesCount: number;
  blockedTablesCount: number;
  occupancyPct: number;
  longOccCount: number;
}) {
  const {
    freeTablesCount,
    occupiedTablesCount,
    arrivingTablesCount,
    reservedTablesCount,
    blockedTablesCount,
    occupancyPct,
    longOccCount,
  } = props;

  return (
    <section className="grid grid-cols-1 md:grid-cols-5 gap-4">
      <div className="rounded-2xl border border-slate-700 bg-slate-950/80 px-4 py-3">
        <p className="text-xs uppercase text-slate-400">Tavoli liberi</p>
        <p className="text-3xl font-semibold mt-2">
          <AnimatedNumber value={freeTablesCount} />
        </p>
      </div>

      <div className="rounded-2xl border border-slate-700 bg-slate-950/80 px-4 py-3">
        <p className="text-xs uppercase text-slate-400">In sala</p>
        <p className="text-3xl font-semibold mt-2">
          <AnimatedNumber value={occupiedTablesCount} />
        </p>
        <p className="mt-1 text-[11px] text-slate-400">
          <span className="text-amber-200">In arrivo:</span>{" "}
          <AnimatedNumber value={arrivingTablesCount} /> ·{" "}
          <span className="text-sky-200">Prenotati:</span>{" "}
          <AnimatedNumber value={reservedTablesCount} />
        </p>
      </div>

      <div className="rounded-2xl border border-slate-700 bg-slate-950/80 px-4 py-3">
        <p className="text-xs uppercase text-slate-400">Offline</p>
        <p className="text-3xl font-semibold mt-2">
          <AnimatedNumber value={blockedTablesCount} />
        </p>
      </div>

      <div className="rounded-2xl border border-slate-700 bg-slate-950/80 px-4 py-3">
        <p className="text-xs uppercase text-slate-400">Occupazione</p>
        <p className="text-3xl font-semibold mt-2">
          <AnimatedNumber value={occupancyPct} fallback="0" />%
        </p>
      </div>

      <div className="rounded-2xl border border-rose-400/70 bg-rose-950/25 px-4 py-3">
        <p className="text-xs uppercase text-rose-200">Lunga permanenza</p>
        <p className="text-3xl font-semibold mt-2 text-rose-100">
          <AnimatedNumber value={longOccCount} />
        </p>
      </div>
    </section>
  );
}
