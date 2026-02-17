"use client";

import { clamp } from "@/lib/utils/clamp";

type AiConfigDraft = {
  late_grace_min: number;
  no_show_min: number;
  release_table_min: number;
  long_occ_min: number;
};

type Ctx = {
  aiConfigDisabledRef: React.MutableRefObject<boolean>;
  aiConfigDirty: boolean;
  aiConfigSaving: boolean;
  aiConfigDraft: AiConfigDraft | null;
  lateGraceMin: number;
  noShowMin: number;
  releaseTableMin: number;
  longOccMin: number;
  setAiConfigDirty: (v: boolean) => void;
  setAiConfigDraft: (v: AiConfigDraft) => void;
  setDraftVal: (k: keyof AiConfigDraft, v: number) => void;
  stepDraft: (
    k: keyof AiConfigDraft,
    delta: number,
    min: number,
    max: number,
  ) => void;
  saveAiConfigFromDraft: () => void;
};

function asNumber(v: unknown, fallback: number): number {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : fallback;
}

export function ConfigRitardiPanel(props: {
  ctx: unknown;
  glassClass: string;
}) {
  const { glassClass } = props;
  const c = props.ctx as Ctx;

  return (
    <div className={`rounded-2xl border border-white/10 p-4 ${glassClass}`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-xs font-semibold text-slate-100">
            Config ritardi
          </div>
          <div className="mt-1 text-[11px] text-slate-400 leading-relaxed">
            Minuti usati per Ritardi, No-show, Release tavolo e Lunga
            permanenza.
          </div>
        </div>

        <div className="flex items-center gap-2">
          {c.aiConfigDisabledRef.current ? (
            <span className="text-[10px] uppercase text-rose-200 border border-rose-400/40 bg-rose-950/20 px-2 py-0.5 rounded-full">
              OFF
            </span>
          ) : c.aiConfigDirty ? (
            <span className="text-[10px] uppercase text-amber-200 border border-amber-400/40 bg-amber-950/20 px-2 py-0.5 rounded-full">
              non salvato
            </span>
          ) : (
            <span className="text-[10px] uppercase text-emerald-200 border border-emerald-400/40 bg-emerald-950/20 px-2 py-0.5 rounded-full">
              ok
            </span>
          )}

          <button
            type="button"
            onClick={() => {
              c.setAiConfigDirty(false);
              c.setAiConfigDraft({
                late_grace_min: c.lateGraceMin,
                no_show_min: c.noShowMin,
                release_table_min: c.releaseTableMin,
                long_occ_min: c.longOccMin,
              });
            }}
            className="px-3 py-1.5 rounded-xl border border-white/10 bg-white/[0.04] text-[11px] text-slate-200 hover:bg-white/[0.07]"
            title="Ripristina dai valori attivi"
          >
            Reset
          </button>

          <button
            type="button"
            onClick={c.saveAiConfigFromDraft}
            disabled={
              !c.aiConfigDirty ||
              c.aiConfigSaving ||
              c.aiConfigDisabledRef.current
            }
            className={`px-3 py-1.5 rounded-xl border text-[11px] font-semibold ${
              !c.aiConfigDirty || c.aiConfigDisabledRef.current
                ? "border-white/10 bg-white/[0.03] text-slate-500"
                : "border-emerald-400/50 bg-emerald-950/25 text-emerald-100 hover:bg-emerald-950/35"
            }`}
            title="Salva i minuti"
          >
            {c.aiConfigSaving ? "Salvo..." : "Salva"}
          </button>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 text-[11px] text-slate-200">
        {/* Late grace */}
        <div className="rounded-xl border border-white/10 bg-black/20 p-3">
          <div className="text-[10px] uppercase tracking-wide text-slate-500">
            Late grace
          </div>
          <div className="mt-2 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => c.stepDraft("late_grace_min", -1, 1, 180)}
              className="w-8 h-8 rounded-lg border border-white/10 bg-white/[0.04] hover:bg-white/[0.08] text-slate-200"
            >
              −
            </button>

            <input
              type="number"
              min={1}
              max={180}
              value={asNumber(c.aiConfigDraft?.late_grace_min, c.lateGraceMin)}
              onChange={(e) =>
                c.setDraftVal(
                  "late_grace_min",
                  clamp(asNumber(e.target.value, c.lateGraceMin), 1, 180),
                )
              }
              className="w-20 text-center rounded-lg border border-white/10 bg-black/30 px-2 py-1.5 text-slate-100 tabular-nums"
            />

            <button
              type="button"
              onClick={() => c.stepDraft("late_grace_min", +1, 1, 180)}
              className="w-8 h-8 rounded-lg border border-white/10 bg-white/[0.04] hover:bg-white/[0.08] text-slate-200"
            >
              +
            </button>

            <div className="text-[11px] text-slate-400">min</div>
          </div>
        </div>

        {/* No-show */}
        <div className="rounded-xl border border-white/10 bg-black/20 p-3">
          <div className="text-[10px] uppercase tracking-wide text-slate-500">
            No-show
          </div>
          <div className="mt-2 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => c.stepDraft("no_show_min", -5, 5, 240)}
              className="w-8 h-8 rounded-lg border border-white/10 bg-white/[0.04] hover:bg-white/[0.08] text-slate-200"
            >
              −
            </button>

            <input
              type="number"
              min={5}
              max={240}
              step={5}
              value={asNumber(c.aiConfigDraft?.no_show_min, c.noShowMin)}
              onChange={(e) =>
                c.setDraftVal(
                  "no_show_min",
                  clamp(asNumber(e.target.value, c.noShowMin), 5, 240),
                )
              }
              className="w-20 text-center rounded-lg border border-white/10 bg-black/30 px-2 py-1.5 text-slate-100 tabular-nums"
            />

            <button
              type="button"
              onClick={() => c.stepDraft("no_show_min", +5, 5, 240)}
              className="w-8 h-8 rounded-lg border border-white/10 bg-white/[0.04] hover:bg-white/[0.08] text-slate-200"
            >
              +
            </button>

            <div className="text-[11px] text-slate-400">min</div>
          </div>
        </div>

        {/* Release tavolo */}
        <div className="rounded-xl border border-white/10 bg-black/20 p-3">
          <div className="text-[10px] uppercase tracking-wide text-slate-500">
            Release tavolo
          </div>
          <div className="mt-2 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => c.stepDraft("release_table_min", -5, 5, 240)}
              className="w-8 h-8 rounded-lg border border-white/10 bg-white/[0.04] hover:bg-white/[0.08] text-slate-200"
            >
              −
            </button>

            <input
              type="number"
              min={5}
              max={240}
              step={5}
              value={asNumber(
                c.aiConfigDraft?.release_table_min,
                c.releaseTableMin,
              )}
              onChange={(e) =>
                c.setDraftVal(
                  "release_table_min",
                  clamp(asNumber(e.target.value, c.releaseTableMin), 5, 240),
                )
              }
              className="w-20 text-center rounded-lg border border-white/10 bg-black/30 px-2 py-1.5 text-slate-100 tabular-nums"
            />

            <button
              type="button"
              onClick={() => c.stepDraft("release_table_min", +5, 5, 240)}
              className="w-8 h-8 rounded-lg border border-white/10 bg-white/[0.04] hover:bg-white/[0.08] text-slate-200"
            >
              +
            </button>

            <div className="text-[11px] text-slate-400">min</div>
          </div>
        </div>

        {/* Lunga permanenza */}
        <div className="rounded-xl border border-white/10 bg-black/20 p-3">
          <div className="text-[10px] uppercase tracking-wide text-slate-500">
            Lunga permanenza
          </div>
          <div className="mt-2 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => c.stepDraft("long_occ_min", -10, 30, 400)}
              className="w-8 h-8 rounded-lg border border-white/10 bg-white/[0.04] hover:bg-white/[0.08] text-slate-200"
            >
              −
            </button>

            <input
              type="number"
              min={30}
              max={400}
              step={10}
              value={asNumber(c.aiConfigDraft?.long_occ_min, c.longOccMin)}
              onChange={(e) =>
                c.setDraftVal(
                  "long_occ_min",
                  clamp(asNumber(e.target.value, c.longOccMin), 30, 400),
                )
              }
              className="w-20 text-center rounded-lg border border-white/10 bg-black/30 px-2 py-1.5 text-slate-100 tabular-nums"
            />

            <button
              type="button"
              onClick={() => c.stepDraft("long_occ_min", +10, 30, 400)}
              className="w-8 h-8 rounded-lg border border-white/10 bg-white/[0.04] hover:bg-white/[0.08] text-slate-200"
            >
              +
            </button>

            <div className="text-[11px] text-slate-400">min</div>
          </div>
        </div>
      </div>

      {c.aiConfigDisabledRef.current ? (
        <div className="mt-3 text-[11px] text-rose-200">
          Config non disponibile. Se vuoi, abilitiamo il pannello in
          Impostazioni.
        </div>
      ) : null}
    </div>
  );
}
