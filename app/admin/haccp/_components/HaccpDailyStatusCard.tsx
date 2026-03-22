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

function getPriorityTone({
  missingTemperatureCount,
  outOfRangeAssetCount,
}: {
  missingTemperatureCount: number;
  outOfRangeAssetCount: number;
}): "emerald" | "amber" | "rose" {
  if (outOfRangeAssetCount > 0) return "rose";
  if (missingTemperatureCount > 0) return "amber";
  return "emerald";
}

function getPriorityLabel({
  missingTemperatureCount,
  outOfRangeAssetCount,
}: {
  missingTemperatureCount: number;
  outOfRangeAssetCount: number;
}) {
  if (outOfRangeAssetCount > 0) return "Attenzione alta";
  if (missingTemperatureCount > 0) return "Da completare";
  return "Quadro pulito";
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
  const priorityTone = getPriorityTone({
    missingTemperatureCount,
    outOfRangeAssetCount,
  });

  const summaryItems = [
    {
      label: "Asset attivi",
      value: assetCount,
    },
    {
      label: "Temperature registrate",
      value: loggedAssetCount,
    },
    {
      label: "Mancanti",
      value: missingTemperatureCount,
    },
    {
      label: "Fuori range",
      value: outOfRangeAssetCount,
    },
  ];

  return (
    <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-5 shadow-[0_20px_70px_rgba(0,0,0,0.25)] ring-1 ring-sky-500/20 backdrop-blur print:border-slate-200 print:bg-white print:shadow-none">
      <div className="flex items-start gap-4">
        <div className="rounded-2xl bg-sky-500/15 p-3 text-sky-300 print:bg-slate-100 print:text-slate-700">
          <ClipboardCheck className="h-5 w-5" />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-semibold text-white print:text-slate-950">
              Stato rapido del giorno
            </h2>
            <span
              className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${pillClasses("sky")}`}
            >
              Lettura veloce
            </span>
            <span
              className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${pillClasses(priorityTone)}`}
            >
              {getPriorityLabel({
                missingTemperatureCount,
                outOfRangeAssetCount,
              })}
            </span>
          </div>
          <p className="mt-1 text-sm text-white/60 print:text-slate-600">
            Qui il manager capisce subito dove intervenire e cosa può lasciare sullo sfondo.
          </p>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3 xl:grid-cols-4">
        {summaryItems.map((item) => (
          <div
            key={item.label}
            className="rounded-2xl border border-white/10 bg-black/20 p-4 print:border-slate-200 print:bg-white"
          >
            <div className="text-[11px] uppercase tracking-wide text-white/45 print:text-slate-500">
              {item.label}
            </div>
            <div className="mt-1 text-lg font-semibold text-white print:text-slate-950">
              {item.value}
            </div>
          </div>
        ))}
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
        <div className="rounded-2xl border border-white/10 bg-black/20 p-4 print:border-slate-200 print:bg-white">
          <div className="text-[11px] uppercase tracking-wide text-white/45 print:text-slate-500">
            Checklist apertura
          </div>
          <div className="mt-2">
            <span
              className={`rounded-full border px-2.5 py-1 text-xs font-medium ${pillClasses(openingStatus.tone)}`}
            >
              {openingStatus.label}
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-black/20 p-4 print:border-slate-200 print:bg-white">
          <div className="text-[11px] uppercase tracking-wide text-white/45 print:text-slate-500">
            Checklist chiusura
          </div>
          <div className="mt-2">
            <span
              className={`rounded-full border px-2.5 py-1 text-xs font-medium ${pillClasses(closingStatus.tone)}`}
            >
              {closingStatus.label}
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-black/20 p-4 print:border-slate-200 print:bg-white">
          <div className="text-[11px] uppercase tracking-wide text-white/45 print:text-slate-500">
            Invii reparto oggi
          </div>
          <div className="mt-1 text-lg font-semibold text-white print:text-slate-950">
            {recentDispatchCount}
          </div>
        </div>
      </div>
    </section>
  );
}