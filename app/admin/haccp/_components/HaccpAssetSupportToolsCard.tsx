import { Plus } from "lucide-react";
import type { OpsDepartmentRow } from "./HaccpDispatchCard";

type AssetType = "fridge" | "freezer" | "blast_chiller" | "hot_holding" | "other";

type AssetDraft = {
  label: string;
  location: string;
  assetType: AssetType;
  minTempC: string;
  maxTempC: string;
  serialNumber: string;
};

type HaccpAssetSupportToolsCardProps = {
  assetDraft: AssetDraft;
  departments: OpsDepartmentRow[];
  departmentIdByName: Record<string, string>;
  assetSaveError: string | null;
  assetSaveSuccess: string | null;
  savingAsset: boolean;
  restaurantId: string | null | undefined;
  onAssetDraftChangeAction: (updater: (prev: AssetDraft) => AssetDraft) => void;
  onCreateAssetAction: () => void;
};

function pillClasses(tone: "emerald") {
  switch (tone) {
    case "emerald":
    default:
      return "border-emerald-400/20 bg-emerald-500/15 text-emerald-200";
  }
}

export default function HaccpAssetSupportToolsCard({
  assetDraft,
  departments,
  departmentIdByName,
  assetSaveError,
  assetSaveSuccess,
  savingAsset,
  restaurantId,
  onAssetDraftChangeAction,
  onCreateAssetAction,
}: HaccpAssetSupportToolsCardProps) {
  return (
    <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-5 shadow-[0_20px_70px_rgba(0,0,0,0.25)] ring-1 ring-emerald-500/10 backdrop-blur print:border-slate-200 print:bg-white print:shadow-none">
      <div className="flex items-start gap-4">
        <div className="rounded-2xl bg-emerald-500/15 p-3 text-emerald-300 print:bg-slate-100 print:text-slate-700">
          <Plus className="h-5 w-5" />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-semibold text-white print:text-slate-950">
              Strumenti di supporto • Asset HACCP per reparto
            </h2>
            <span
              className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${pillClasses(
                "emerald",
              )}`}
            >
              Supporto configurazione
            </span>
          </div>
          <p className="mt-1 text-sm text-white/60 print:text-slate-600">
            Questo blocco resta disponibile per mantenere pulita l’anagrafica delle
            attrezzature, senza stare in mezzo al percorso operativo del giorno.
          </p>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        <div className="rounded-2xl border border-white/10 bg-black/20 p-4 print:border-slate-200 print:bg-white">
          <label className="text-sm font-semibold text-white print:text-slate-950">
            Etichetta asset
          </label>
          <input
            value={assetDraft.label}
            onChange={(e) =>
              onAssetDraftChangeAction((prev) => ({
                ...prev,
                label: e.target.value,
              }))
            }
            placeholder="Es. FR-01 • Frigo cucina carne"
            className="mt-3 w-full rounded-2xl border border-white/10 bg-slate-950 px-3 py-3 text-sm text-white outline-none placeholder:text-white/35 print:border-slate-300 print:bg-white print:text-slate-900"
          />
        </div>

        <div className="rounded-2xl border border-white/10 bg-black/20 p-4 print:border-slate-200 print:bg-white">
          <label className="text-sm font-semibold text-white print:text-slate-950">
            Reparto operativo
          </label>
          <select
            value={
              assetDraft.location && departmentIdByName[assetDraft.location.trim().toLowerCase()]
                ? departmentIdByName[assetDraft.location.trim().toLowerCase()]
                : ""
            }
            onChange={(e) => {
              const nextDepartment = departments.find((row) => row.id === e.target.value) ?? null;
              onAssetDraftChangeAction((prev) => ({
                ...prev,
                location: nextDepartment?.name ?? "",
              }));
            }}
            className="mt-3 w-full rounded-2xl border border-white/10 bg-slate-950 px-3 py-3 text-sm text-white outline-none print:border-slate-300 print:bg-white print:text-slate-900"
          >
            <option value="">Senza reparto</option>
            {departments.map((department) => (
              <option key={department.id} value={department.id}>
                {department.name}
              </option>
            ))}
          </select>
          <div className="mt-2 text-xs text-white/45 print:text-slate-500">
            Reparti caricati automaticamente da configurazione operativa.
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-black/20 p-4 print:border-slate-200 print:bg-white">
          <label className="text-sm font-semibold text-white print:text-slate-950">
            Tipo asset
          </label>
          <select
            value={assetDraft.assetType}
            onChange={(e) =>
              onAssetDraftChangeAction((prev) => ({
                ...prev,
                assetType: e.target.value as AssetType,
              }))
            }
            className="mt-3 w-full rounded-2xl border border-white/10 bg-slate-950 px-3 py-3 text-sm text-white outline-none print:border-slate-300 print:bg-white print:text-slate-900"
          >
            <option value="fridge">Frigo</option>
            <option value="freezer">Freezer</option>
            <option value="blast_chiller">Abbattitore</option>
            <option value="hot_holding">Mantenimento caldo</option>
            <option value="other">Altro</option>
          </select>
        </div>

        <div className="rounded-2xl border border-white/10 bg-black/20 p-4 print:border-slate-200 print:bg-white">
          <label className="text-sm font-semibold text-white print:text-slate-950">
            Temperatura minima
          </label>
          <input
            value={assetDraft.minTempC}
            onChange={(e) =>
              onAssetDraftChangeAction((prev) => ({
                ...prev,
                minTempC: e.target.value,
              }))
            }
            placeholder="Es. 0"
            className="mt-3 w-full rounded-2xl border border-white/10 bg-slate-950 px-3 py-3 text-sm text-white outline-none placeholder:text-white/35 print:border-slate-300 print:bg-white print:text-slate-900"
          />
        </div>

        <div className="rounded-2xl border border-white/10 bg-black/20 p-4 print:border-slate-200 print:bg-white">
          <label className="text-sm font-semibold text-white print:text-slate-950">
            Temperatura massima
          </label>
          <input
            value={assetDraft.maxTempC}
            onChange={(e) =>
              onAssetDraftChangeAction((prev) => ({
                ...prev,
                maxTempC: e.target.value,
              }))
            }
            placeholder="Es. 4"
            className="mt-3 w-full rounded-2xl border border-white/10 bg-slate-950 px-3 py-3 text-sm text-white outline-none placeholder:text-white/35 print:border-slate-300 print:bg-white print:text-slate-900"
          />
        </div>

        <div className="rounded-2xl border border-white/10 bg-black/20 p-4 print:border-slate-200 print:bg-white">
          <label className="text-sm font-semibold text-white print:text-slate-950">
            Seriale (facoltativo)
          </label>
          <input
            value={assetDraft.serialNumber}
            onChange={(e) =>
              onAssetDraftChangeAction((prev) => ({
                ...prev,
                serialNumber: e.target.value,
              }))
            }
            placeholder="Numero seriale o codice interno"
            className="mt-3 w-full rounded-2xl border border-white/10 bg-slate-950 px-3 py-3 text-sm text-white outline-none placeholder:text-white/35 print:border-slate-300 print:bg-white print:text-slate-900"
          />
        </div>
      </div>

      {assetSaveError ? (
        <div className="mt-4 rounded-2xl border border-rose-400/20 bg-rose-500/10 p-4 text-sm text-rose-100 print:border-slate-300 print:bg-white print:text-slate-800">
          {assetSaveError}
        </div>
      ) : null}

      {assetSaveSuccess ? (
        <div className="mt-4 rounded-2xl border border-emerald-400/20 bg-emerald-500/10 p-4 text-sm text-emerald-100 print:border-slate-300 print:bg-white print:text-slate-800">
          {assetSaveSuccess}
        </div>
      ) : null}

      <div className="mt-4 flex flex-wrap items-center gap-3 print:hidden">
        <button
          type="button"
          onClick={onCreateAssetAction}
          disabled={savingAsset || !restaurantId}
          className="inline-flex items-center gap-2 rounded-2xl bg-emerald-500 px-4 py-3 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <Plus className="h-4 w-4" />
          {savingAsset ? "Salvataggio in corso..." : "Aggiungi asset HACCP"}
        </button>

        <div className="text-xs text-white/50">
          Un asset reale per reparto rende leggibile il registro temperature del mese.
        </div>
      </div>
    </section>
  );
}