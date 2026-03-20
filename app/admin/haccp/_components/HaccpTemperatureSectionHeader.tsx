"use client";

import { Thermometer } from "lucide-react";

type Tone = "slate" | "amber" | "emerald" | "rose" | "sky";

function pillClasses(tone: Tone) {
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

type Props = {
  selectedDate: string;
  assetCount: number;
  loggedAssetCount: number;
  missingTemperatureCount: number;
  outOfRangeAssetCount: number;
  departmentCount: number;
};

export default function HaccpTemperatureSectionHeader({
  selectedDate,
  assetCount,
  loggedAssetCount,
  missingTemperatureCount,
  outOfRangeAssetCount,
  departmentCount,
}: Props) {
  return (
    <div className="flex flex-col gap-4 border-b border-white/10 pb-5">
      <div className="flex items-start gap-4">
        <div className="rounded-2xl bg-sky-500/15 p-3 text-sky-300">
          <Thermometer className="h-5 w-5" />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-semibold text-white">Temperature giornaliere</h2>
            <span
              className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${pillClasses("sky")}`}
            >
              Registro del giorno
            </span>
          </div>

          <p className="mt-1 text-sm text-white/60">
            Inserisci il controllo del giorno per ogni asset attivo. La registrazione viene salvata
            sul giorno selezionato, non solo sull’istante corrente.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <span
          className={`rounded-full border px-3 py-1.5 text-xs font-medium ${pillClasses("sky")}`}
        >
          Giorno selezionato: {selectedDate}
        </span>

        <span
          className={`rounded-full border px-3 py-1.5 text-xs font-medium ${pillClasses("emerald")}`}
        >
          Registrati: {loggedAssetCount}/{assetCount}
        </span>

        <span
          className={`rounded-full border px-3 py-1.5 text-xs font-medium ${pillClasses(
            missingTemperatureCount > 0 ? "amber" : "slate",
          )}`}
        >
          Mancanti: {missingTemperatureCount}
        </span>

        <span
          className={`rounded-full border px-3 py-1.5 text-xs font-medium ${pillClasses(
            outOfRangeAssetCount > 0 ? "rose" : "slate",
          )}`}
        >
          Fuori range: {outOfRangeAssetCount}
        </span>

        <span
          className={`rounded-full border px-3 py-1.5 text-xs font-medium ${pillClasses("slate")}`}
        >
          Reparti attivi: {departmentCount}
        </span>
      </div>
    </div>
  );
}