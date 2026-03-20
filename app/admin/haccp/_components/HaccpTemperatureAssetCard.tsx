"use client";

import { Save } from "lucide-react";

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

type HaccpTemperatureAssetCardProps = {
  asset: HaccpAssetRow;
  latest: HaccpTemperatureLogRow | null;
  draft: TemperatureDraft;
  statusTone: "slate" | "rose" | "emerald";
  statusLabel: string;
  selectedDate: string;
  saving: boolean;
  onDraftChangeAction: (nextDraft: TemperatureDraft) => void;
  onSaveAction: () => void;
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

function assetTypeLabel(value: AssetType) {
  switch (value) {
    case "fridge":
      return "Frigo";
    case "freezer":
      return "Freezer";
    case "blast_chiller":
      return "Abbattitore";
    case "hot_holding":
      return "Mantenimento caldo";
    case "other":
    default:
      return "Altro";
  }
}

export default function HaccpTemperatureAssetCard({
  asset,
  latest,
  draft,
  statusTone,
  statusLabel,
  selectedDate,
  saving,
  onDraftChangeAction,
  onSaveAction,
}: HaccpTemperatureAssetCardProps) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <div className="text-sm font-semibold text-white">{asset.label}</div>
            <span
              className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${pillClasses(statusTone)}`}
            >
              {statusLabel}
            </span>
            <span
              className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${pillClasses("slate")}`}
            >
              {assetTypeLabel(asset.asset_type)}
            </span>
          </div>

          <div className="mt-2 text-sm text-white/65">
            {asset.location?.trim() || "Senza reparto definito"}
          </div>

          <div className="mt-2 flex flex-wrap gap-2 text-xs text-white/50">
            {typeof asset.min_temp_c === "number" ? <span>Min: {asset.min_temp_c}°C</span> : null}
            {typeof asset.max_temp_c === "number" ? <span>Max: {asset.max_temp_c}°C</span> : null}
            {asset.serial_number ? <span>SN: {asset.serial_number}</span> : null}
          </div>

          {latest ? (
            <div className="mt-3 rounded-2xl border border-white/10 bg-black/20 p-3 text-sm text-white/75">
              <div>
                Ultima temperatura:{" "}
                <span className="font-semibold text-white">{latest.temperature_c}°C</span>
              </div>
              {latest.notes ? <div className="mt-1 text-white/60">Note: {latest.notes}</div> : null}
              {latest.corrective_action ? (
                <div className="mt-1 text-white/60">
                  Azione correttiva: {latest.corrective_action}
                </div>
              ) : null}
            </div>
          ) : null}
        </div>

        <div className="w-full max-w-xl space-y-3">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <div className="md:col-span-1">
              <label className="text-xs font-semibold uppercase tracking-wide text-white/45">
                Temperatura
              </label>
              <input
                value={draft.temperature}
                onChange={(e) =>
                  onDraftChangeAction({
                    ...draft,
                    temperature: e.target.value,
                  })
                }
                placeholder="Es. 3.2"
                className="mt-2 w-full rounded-2xl border border-white/10 bg-slate-950 px-3 py-3 text-sm text-white outline-none placeholder:text-white/35"
              />
            </div>

            <div className="md:col-span-2">
              <label className="text-xs font-semibold uppercase tracking-wide text-white/45">
                Note
              </label>
              <input
                value={draft.notes}
                onChange={(e) =>
                  onDraftChangeAction({
                    ...draft,
                    notes: e.target.value,
                  })
                }
                placeholder="Es. controllo visivo ok, porta richiusa, valore stabile..."
                className="mt-2 w-full rounded-2xl border border-white/10 bg-slate-950 px-3 py-3 text-sm text-white outline-none placeholder:text-white/35"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold uppercase tracking-wide text-white/45">
              Azione correttiva
            </label>
            <input
              value={draft.correctiveAction}
              onChange={(e) =>
                onDraftChangeAction({
                  ...draft,
                  correctiveAction: e.target.value,
                })
              }
              placeholder="Es. controllo guarnizione, trasferito prodotto, chiamato tecnico..."
              className="mt-2 w-full rounded-2xl border border-white/10 bg-slate-950 px-3 py-3 text-sm text-white outline-none placeholder:text-white/35"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onSaveAction}
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-2xl bg-sky-500 px-4 py-3 text-sm font-semibold text-slate-950 transition hover:bg-sky-400 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              {saving ? "Salvataggio..." : `Salva temperatura del ${selectedDate}`}
            </button>

            {!latest ? (
              <div className="text-xs text-white/50">
                Nessuna registrazione trovata per il giorno selezionato.
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}