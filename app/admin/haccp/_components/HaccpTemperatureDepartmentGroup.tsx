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

function pillClasses(tone: "slate" | "rose" | "emerald" | "amber") {
  switch (tone) {
    case "emerald":
      return "border-emerald-400/20 bg-emerald-500/15 text-emerald-200";
    case "rose":
      return "border-rose-400/20 bg-rose-500/15 text-rose-200";
    case "amber":
      return "border-amber-400/20 bg-amber-500/15 text-amber-200";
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

  return (
    <section className="rounded-3xl border border-white/10 bg-black/20 p-4 print:border-slate-200 print:bg-white">
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-semibold text-white print:text-slate-950">{groupName}</h3>
            <span
              className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${pillClasses("slate")}`}
            >
              {groupAssets.length} asset
            </span>
          </div>
          <p className="mt-1 text-xs text-white/45 print:text-slate-500">
            Registrazioni e anomalie del reparto selezionato.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${pillClasses(registeredCount > 0 ? "emerald" : "slate")}`}
          >
            Registrate {registeredCount}/{groupAssets.length}
          </span>

          {missingCount > 0 ? (
            <span
              className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${pillClasses("amber")}`}
            >
              Mancanti {missingCount}
            </span>
          ) : null}

          {outOfRangeCount > 0 ? (
            <span
              className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${pillClasses("rose")}`}
            >
              Fuori range {outOfRangeCount}
            </span>
          ) : null}
        </div>
      </div>

      <div className="mt-4 space-y-4">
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
    </section>
  );
}