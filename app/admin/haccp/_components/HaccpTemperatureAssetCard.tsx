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
  const hasRange =
    typeof asset.min_temp_c === "number" || typeof asset.max_temp_c === "number";

  return (
    <div className="rounded-[24px] border border-white/10 bg-[linear-gradient(180deg,rgba(255,255,255,0.04),rgba(255,255,255,0.025))] p-4 shadow-[0_14px_40px_rgba(0,0,0,0.16)] print:border-slate-200 print:bg-white print:shadow-none">
      <div className="flex flex-col gap-4 xl:grid xl:grid-cols-[minmax(0,380px)_minmax(0,1fr)] xl:gap-4">
        <div className="min-w-0 rounded-[22px] border border-white/8 bg-black/10 p-4 print:border-slate-200 print:bg-slate-50">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h4 className="text-sm font-semibold text-white print:text-slate-950">
                  {asset.label}
                </h4>

                <span
                  className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${pillClasses(
                    statusTone,
                  )}`}
                >
                  {statusLabel}
                </span>

                <span
                  className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${pillClasses("slate")}`}
                >
                  {assetTypeLabel(asset.asset_type)}
                </span>
              </div>

              <div className="mt-2 text-sm text-white/62 print:text-slate-600">
                {asset.location?.trim() || "Senza reparto definito"}
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-black/20 px-3 py-2 text-right print:border-slate-200 print:bg-white">
              <div className="text-[10px] uppercase tracking-[0.16em] text-white/38 print:text-slate-500">
                Giorno
              </div>
              <div className="mt-1 text-xs font-semibold text-white print:text-slate-900">
                {selectedDate}
              </div>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-2 text-xs">
            {hasRange ? (
              <span className={`rounded-full border px-2.5 py-1 ${pillClasses("slate")}`}>
                Range{" "}
                {typeof asset.min_temp_c === "number" ? `${asset.min_temp_c}°C` : "—"} /{" "}
                {typeof asset.max_temp_c === "number" ? `${asset.max_temp_c}°C` : "—"}
              </span>
            ) : null}

            {asset.serial_number ? (
              <span className={`rounded-full border px-2.5 py-1 ${pillClasses("slate")}`}>
                SN {asset.serial_number}
              </span>
            ) : null}
          </div>

          <div className="mt-4 rounded-[20px] border border-white/10 bg-black/20 p-3.5 print:border-slate-200 print:bg-white">
            <div className="flex items-center justify-between gap-3">
              <div className="text-[10px] uppercase tracking-[0.16em] text-white/40 print:text-slate-500">
                Ultima lettura disponibile
              </div>

              <span
                className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${pillClasses(
                  statusTone,
                )}`}
              >
                {statusLabel}
              </span>
            </div>

            {latest ? (
              <>
                <div className="mt-3 flex flex-wrap items-end gap-3">
                  <span className="text-2xl font-semibold leading-none text-white print:text-slate-950">
                    {latest.temperature_c}°C
                  </span>
                </div>

                {latest.notes ? (
                  <div className="mt-3 text-sm leading-6 text-white/65 print:text-slate-600">
                    <span className="font-medium text-white/85 print:text-slate-800">Note:</span>{" "}
                    {latest.notes}
                  </div>
                ) : null}

                {latest.corrective_action ? (
                  <div className="mt-2 text-sm leading-6 text-white/65 print:text-slate-600">
                    <span className="font-medium text-white/85 print:text-slate-800">
                      Azione correttiva:
                    </span>{" "}
                    {latest.corrective_action}
                  </div>
                ) : null}
              </>
            ) : (
              <div className="mt-3 text-sm leading-6 text-white/55 print:text-slate-600">
                Nessuna registrazione trovata per il giorno selezionato.
              </div>
            )}
          </div>
        </div>

        <div className="rounded-[22px] border border-white/8 bg-black/10 p-4 print:border-slate-200 print:bg-white">
          <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <div className="text-sm font-semibold text-white print:text-slate-950">
                Nuova registrazione del giorno
              </div>
              <div className="mt-1 text-xs leading-5 text-white/45 print:text-slate-500">
                Salvi un nuovo controllo riferito alla data selezionata.
              </div>
            </div>

            <span
              className={`w-fit rounded-full border px-2.5 py-1 text-[11px] font-medium ${pillClasses(
                "sky",
              )}`}
            >
              {selectedDate}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 lg:grid-cols-[180px_minmax(0,1fr)]">
            <div>
              <label className="text-[10px] font-semibold uppercase tracking-[0.16em] text-white/40 print:text-slate-500">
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
                className="mt-2 w-full rounded-2xl border border-white/10 bg-slate-950 px-3 py-3 text-sm text-white outline-none placeholder:text-white/35 print:border-slate-300 print:bg-white print:text-slate-950 print:placeholder:text-slate-400"
              />
            </div>

            <div>
              <label className="text-[10px] font-semibold uppercase tracking-[0.16em] text-white/40 print:text-slate-500">
                Note rapide
              </label>
              <input
                value={draft.notes}
                onChange={(e) =>
                  onDraftChangeAction({
                    ...draft,
                    notes: e.target.value,
                  })
                }
                placeholder="Es. valore stabile, controllo visivo ok, porta richiusa..."
                className="mt-2 w-full rounded-2xl border border-white/10 bg-slate-950 px-3 py-3 text-sm text-white outline-none placeholder:text-white/35 print:border-slate-300 print:bg-white print:text-slate-950 print:placeholder:text-slate-400"
              />
            </div>
          </div>

          <div className="mt-3">
            <label className="text-[10px] font-semibold uppercase tracking-[0.16em] text-white/40 print:text-slate-500">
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
              className="mt-2 w-full rounded-2xl border border-white/10 bg-slate-950 px-3 py-3 text-sm text-white outline-none placeholder:text-white/35 print:border-slate-300 print:bg-white print:text-slate-950 print:placeholder:text-slate-400"
            />
          </div>

          <div className="mt-4 flex flex-col gap-3 border-t border-white/8 pt-4 print:border-slate-200 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-xs leading-5 text-white/45 print:text-slate-500">
              Il salvataggio aggiorna solo la registrazione del giorno selezionato.
            </div>

            <button
              type="button"
              onClick={onSaveAction}
              disabled={saving}
              className="inline-flex items-center justify-center gap-2 rounded-2xl bg-sky-500 px-4 py-3 text-sm font-semibold text-slate-950 transition hover:bg-sky-400 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              {saving ? "Salvataggio..." : "Salva temperatura"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}