"use client";

import { ClipboardCheck } from "lucide-react";

type DailyChecklistStatus = {
  label: "Non iniziata" | "In corso" | "Completata";
  tone: "slate" | "amber" | "emerald";
};

type HaccpDailyStatusCardProps = {
  assetCount: number;
  loggedAssetCount: number;
  missingTemperatureCount: number;
  outOfRangeAssetCount: number;
  openingStatus: DailyChecklistStatus;
  closingStatus: DailyChecklistStatus;
  recentDispatchCount: number;
};

function pillClasses(tone: "slate" | "amber" | "emerald" | "rose" | "sky") {
  switch (tone) {
    case "amber":
      return "border-amber-400/20 bg-amber-500/15 text-amber-200";
    case "emerald":
      return "border-emerald-400/20 bg-emerald-500/15 text-emerald-200";
    case "rose":
      return "border-rose-400/20 bg-rose-500/15 text-rose-200";
    case "sky":
      return "border-sky-400/20 bg-sky-500/15 text-sky-200";
    case "slate":
    default:
      return "border-white/10 bg-white/5 text-white/70";
  }
}

export default function HaccpDailyStatusCard({
  assetCount,
  loggedAssetCount,
  missingTemperatureCount,
  outOfRangeAssetCount,
  openingStatus,
  closingStatus,
  recentDispatchCount,
}: HaccpDailyStatusCardProps) {
  return (
    <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-5 shadow-[0_20px_70px_rgba(0,0,0,0.25)] ring-1 ring-sky-500/20 backdrop-blur">
      <div className="flex items-start gap-4">
        <div className="rounded-2xl bg-sky-500/15 p-3 text-sky-300">
          <ClipboardCheck className="h-5 w-5" />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-semibold text-white">Stato rapido del giorno</h2>
            <span
              className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${pillClasses("sky")}`}
            >
              Lettura veloce
            </span>
          </div>
          <p className="mt-1 text-sm text-white/60">
            Colpo d’occhio immediato su asset attivi, checklist del giorno e invii reparto.
          </p>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-3">
        <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
          <div className="text-xs text-white/50">Asset attivi</div>
          <div className="mt-1 text-lg font-semibold text-white">{assetCount}</div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
          <div className="text-xs text-white/50">Temperature registrate oggi</div>
          <div className="mt-1 text-lg font-semibold text-white">{loggedAssetCount}</div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
          <div className="text-xs text-white/50">Asset senza temperatura oggi</div>
          <div className="mt-1 text-lg font-semibold text-white">{missingTemperatureCount}</div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
          <div className="text-xs text-white/50">Asset fuori range</div>
          <div className="mt-1 text-lg font-semibold text-white">{outOfRangeAssetCount}</div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
          <div className="text-xs text-white/50">Checklist apertura</div>
          <div className="mt-2">
            <span
              className={`rounded-full border px-2.5 py-1 text-xs font-medium ${pillClasses(openingStatus.tone)}`}
            >
              {openingStatus.label}
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
          <div className="text-xs text-white/50">Checklist chiusura</div>
          <div className="mt-2">
            <span
              className={`rounded-full border px-2.5 py-1 text-xs font-medium ${pillClasses(closingStatus.tone)}`}
            >
              {closingStatus.label}
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
          <div className="text-xs text-white/50">Invii reparto oggi</div>
          <div className="mt-1 text-lg font-semibold text-white">{recentDispatchCount}</div>
        </div>

        <div className="rounded-2xl border border-emerald-400/15 bg-emerald-500/5 p-4 text-sm leading-6 text-emerald-100/90">
          Questa pagina oggi governa il blocco HACCP già vivo e ora aggancia anche il ramo
          reparto-first: invio link, apertura e compilazione del reparto sul giorno selezionato.
        </div>
      </div>
    </section>
  );
}