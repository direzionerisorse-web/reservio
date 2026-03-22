"use client";

import { Thermometer } from "lucide-react";

type Tone = "slate" | "amber" | "emerald" | "rose" | "sky";

function pillClasses(tone: Tone) {
  switch (tone) {
    case "amber":
      return "border-amber-400/25 bg-amber-500/15 text-amber-200";
    case "emerald":
      return "border-emerald-400/25 bg-emerald-500/15 text-emerald-200";
    case "rose":
      return "border-rose-400/25 bg-rose-500/15 text-rose-200";
    case "sky":
      return "border-sky-400/25 bg-sky-500/15 text-sky-200";
    case "slate":
    default:
      return "border-white/10 bg-white/5 text-white/70";
  }
}

type Props = {
  selectedDate: string;
  assetCount: number;
  loggedAssetCount: number;
  missingTemperatureCount: number;
  outOfRangeAssetCount: number;
  departmentCount: number;
};

function getPriorityTone({
  missingTemperatureCount,
  outOfRangeAssetCount,
}: {
  missingTemperatureCount: number;
  outOfRangeAssetCount: number;
}): Tone {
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
  if (outOfRangeAssetCount > 0) return "Priorità alta";
  if (missingTemperatureCount > 0) return "Da completare";
  return "Quadro ordinato";
}

export default function HaccpTemperatureSectionHeader({
  selectedDate,
  assetCount,
  loggedAssetCount,
  missingTemperatureCount,
  outOfRangeAssetCount,
  departmentCount,
}: Props) {
  const priorityTone = getPriorityTone({
    missingTemperatureCount,
    outOfRangeAssetCount,
  });

  const summaryCards = [
    {
      label: "Data lavoro",
      value: selectedDate,
      tone: "sky" as const,
    },
    {
      label: "Registrate",
      value: `${loggedAssetCount}/${assetCount}`,
      tone: "emerald" as const,
    },
    {
      label: "Mancanti",
      value: `${missingTemperatureCount}`,
      tone: (missingTemperatureCount > 0 ? "amber" : "slate") as Tone,
    },
    {
      label: "Fuori range",
      value: `${outOfRangeAssetCount}`,
      tone: (outOfRangeAssetCount > 0 ? "rose" : "slate") as Tone,
    },
    {
      label: "Reparti attivi",
      value: `${departmentCount}`,
      tone: "slate" as const,
    },
  ];

  return (
    <div className="relative overflow-hidden rounded-[26px] border border-sky-400/18 bg-[linear-gradient(180deg,rgba(56,189,248,0.07),rgba(255,255,255,0.03))] p-4 shadow-[0_18px_60px_rgba(0,0,0,0.22)] ring-1 ring-sky-400/15 backdrop-blur print:border-slate-200 print:bg-white print:shadow-none print:ring-0">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-[radial-gradient(circle_at_top_right,rgba(56,189,248,0.20),transparent_72%)] print:hidden" />

      <div className="relative">
        <div className="flex items-start gap-4 border-b border-white/10 pb-4 print:border-slate-200">
          <div className="rounded-2xl bg-sky-500/15 p-3 text-sky-300 print:bg-slate-100 print:text-slate-700">
            <Thermometer className="h-5 w-5" />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-semibold text-white print:text-slate-950">
                Temperature giornaliere
              </h2>

              <span
                className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${pillClasses("sky")}`}
              >
                Registro del giorno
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

            <p className="mt-2 text-sm leading-6 text-white/62 print:text-slate-600">
              Inserisci il controllo del giorno per ogni asset attivo. La registrazione resta legata
              alla giornata selezionata, così il quadro operativo rimane leggibile anche dopo.
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 xl:grid-cols-5">
          {summaryCards.map((item) => (
            <div
              key={item.label}
              className="rounded-2xl border border-white/10 bg-black/20 p-4 print:border-slate-200 print:bg-white"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="text-[10px] uppercase tracking-[0.16em] text-white/40 print:text-slate-500">
                  {item.label}
                </div>

                <span
                  className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${pillClasses(
                    item.tone,
                  )}`}
                >
                  {item.value}
                </span>
              </div>

              <div className="mt-2 text-lg font-semibold text-white print:text-slate-950">
                {item.value}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}