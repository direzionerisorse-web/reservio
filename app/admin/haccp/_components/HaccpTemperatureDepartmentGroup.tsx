"use client";

import HaccpTemperatureAssetCard from "./HaccpTemperatureAssetCard";

type AssetType = "fridge" | "freezer" | "blast_chiller" | "hot_holding" | "other";

type HaccpAssetRow = {
  id: string;
  restaurant_id: string;
  asset_type: AssetType;
  label: string;
  location: string | null;
  serial_number: string | null;
  min_temp_c: number | null;
  max_temp_c: number | null;
  is_active: boolean;
};

type HaccpTemperatureLogRow = {
  id: string;
  restaurant_id: string;
  asset_id: string;
  measured_at: string;
  temperature_c: number;
  method: string | null;
  notes: string | null;
  corrective_action: string | null;
  recorded_by: string | null;
};

type TemperatureDraft = {
  temperature: string;
  notes: string;
  correctiveAction: string;
};

function pillClasses(tone: "slate" | "rose" | "emerald" | "amber" | "sky") {
  switch (tone) {
    case "emerald":
      return "border-emerald-400/25 bg-emerald-500/15 text-emerald-200";
    case "rose":
      return "border-rose-400/25 bg-rose-500/15 text-rose-200";
    case "amber":
      return "border-amber-400/25 bg-amber-500/15 text-amber-200";
    case "sky":
      return "border-sky-400/25 bg-sky-500/15 text-sky-200";
    case "slate":
    default:
      return "border-white/10 bg-white/5 text-white/70";
  }
}

type Props = {
  groupName: string;
  groupAssets: HaccpAssetRow[];
  latestLogsMap: Record<string, HaccpTemperatureLogRow>;
  temperatureDrafts: Record<string, TemperatureDraft>;
  selectedDate: string;
  savingTemperatureForAssetId: string | null;
  onTemperatureDraftChangeAction: (assetId: string, nextDraft: TemperatureDraft) => void;
  onSaveTemperatureAction: (asset: HaccpAssetRow) => void;
};

function getPriorityTone({
  missingCount,
  outOfRangeCount,
}: {
  missingCount: number;
  outOfRangeCount: number;
}): "emerald" | "amber" | "rose" {
  if (outOfRangeCount > 0) return "rose";
  if (missingCount > 0) return "amber";
  return "emerald";
}

function getPriorityLabel({
  missingCount,
  outOfRangeCount,
}: {
  missingCount: number;
  outOfRangeCount: number;
}) {
  if (outOfRangeCount > 0) return "Attenzione alta";
  if (missingCount > 0) return "Da completare";
  return "Reparto in ordine";
}

export default function HaccpTemperatureDepartmentGroup({
  groupName,
  groupAssets,
  latestLogsMap,
  temperatureDrafts,
  selectedDate,
  savingTemperatureForAssetId,
  onTemperatureDraftChangeAction,
  onSaveTemperatureAction,
}: Props) {
  const registeredCount = groupAssets.filter((asset) => !!latestLogsMap[asset.id]).length;
  const outOfRangeCount = groupAssets.filter((asset) => {
    const latest = latestLogsMap[asset.id];
    if (!latest) return false;

    return (
      (typeof asset.min_temp_c === "number" && latest.temperature_c < asset.min_temp_c) ||
      (typeof asset.max_temp_c === "number" && latest.temperature_c > asset.max_temp_c)
    );
  }).length;
  const missingCount = Math.max(groupAssets.length - registeredCount, 0);
  const priorityTone = getPriorityTone({
    missingCount,
    outOfRangeCount,
  });

  return (
    <section className="relative overflow-hidden rounded-[28px] border border-white/10 bg-[linear-gradient(180deg,rgba(255,255,255,0.035),rgba(255,255,255,0.02))] p-4 shadow-[0_18px_60px_rgba(0,0,0,0.22)] ring-1 ring-white/8 print:border-slate-200 print:bg-white print:shadow-none print:ring-0">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-[radial-gradient(circle_at_top_left,rgba(125,211,252,0.10),transparent_72%)] print:hidden" />

      <div className="relative">
        <div className="flex flex-col gap-4 border-b border-white/10 pb-4 print:border-slate-200 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${pillClasses("sky")}`}
              >
                Reparto temperatura
              </span>

              <h3 className="text-sm font-semibold text-white print:text-slate-950">{groupName}</h3>

              <span
                className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${pillClasses(
                  priorityTone,
                )}`}
              >
                {getPriorityLabel({
                  missingCount,
                  outOfRangeCount,
                })}
              </span>
            </div>

            <p className="mt-2 text-xs leading-5 text-white/50 print:text-slate-600">
              Controlli, registrazioni e anomalie del reparto selezionato nella giornata in corso.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:min-w-[430px]">
            <div className="rounded-2xl border border-white/10 bg-black/20 px-3 py-2.5 print:border-slate-200 print:bg-white">
              <div className="text-[10px] uppercase tracking-[0.16em] text-white/38 print:text-slate-500">
                Asset
              </div>
              <div className="mt-1 text-sm font-semibold text-white print:text-slate-950">
                {groupAssets.length}
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-black/20 px-3 py-2.5 print:border-slate-200 print:bg-white">
              <div className="text-[10px] uppercase tracking-[0.16em] text-white/38 print:text-slate-500">
                Registrate
              </div>
              <div className="mt-1 text-sm font-semibold text-white print:text-slate-950">
                {registeredCount}/{groupAssets.length}
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-black/20 px-3 py-2.5 print:border-slate-200 print:bg-white">
              <div className="flex items-start justify-between gap-2">
                <div className="text-[10px] uppercase tracking-[0.16em] text-white/38 print:text-slate-500">
                  Mancanti
                </div>
                <span
                  className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${pillClasses(
                    missingCount > 0 ? "amber" : "slate",
                  )}`}
                >
                  {missingCount}
                </span>
              </div>
              <div className="mt-1 text-sm font-semibold text-white print:text-slate-950">
                {missingCount}
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-black/20 px-3 py-2.5 print:border-slate-200 print:bg-white">
              <div className="flex items-start justify-between gap-2">
                <div className="text-[10px] uppercase tracking-[0.16em] text-white/38 print:text-slate-500">
                  Fuori range
                </div>
                <span
                  className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${pillClasses(
                    outOfRangeCount > 0 ? "rose" : "slate",
                  )}`}
                >
                  {outOfRangeCount}
                </span>
              </div>
              <div className="mt-1 text-sm font-semibold text-white print:text-slate-950">
                {outOfRangeCount}
              </div>
            </div>
          </div>
        </div>

        <div className="mt-4 rounded-[24px] border border-white/8 bg-black/10 p-3 print:border-slate-200 print:bg-transparent">
          <div className="space-y-4">
            {groupAssets.map((asset) => {
              const latest = latestLogsMap[asset.id] ?? null;
              const draft = temperatureDrafts[asset.id] ?? {
                temperature: "",
                notes: "",
                correctiveAction: "",
              };

              const outOfRange =
                !!latest &&
                ((typeof asset.min_temp_c === "number" && latest.temperature_c < asset.min_temp_c) ||
                  (typeof asset.max_temp_c === "number" && latest.temperature_c > asset.max_temp_c));

              const statusTone: "slate" | "rose" | "emerald" = !latest
                ? "slate"
                : outOfRange
                  ? "rose"
                  : "emerald";

              const statusLabel = !latest
                ? "Non registrata"
                : outOfRange
                  ? "Fuori range"
                  : "Registrata";

              return (
                <HaccpTemperatureAssetCard
                  key={asset.id}
                  asset={asset}
                  latest={latest}
                  draft={draft}
                  statusTone={statusTone}
                  statusLabel={statusLabel}
                  selectedDate={selectedDate}
                  saving={savingTemperatureForAssetId === asset.id}
                  onDraftChangeAction={(nextDraft) =>
                    onTemperatureDraftChangeAction(asset.id, nextDraft)
                  }
                  onSaveAction={() => onSaveTemperatureAction(asset)}
                />
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}