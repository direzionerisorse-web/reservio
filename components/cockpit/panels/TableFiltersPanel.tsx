"use client";

import type { Dispatch, SetStateAction } from "react";
import { Timer } from "lucide-react";
import { clamp } from "@/lib/utils/clamp";

export type TableFilter =
  | "ALL"
  | "FREE"
  | "OCCUPIED"
  | "ARRIVING"
  | "RESERVED"
  | "BLOCKED"
  | "LONG";

type Props = {
  filter: TableFilter;
  setFilterAction: Dispatch<SetStateAction<TableFilter>>;
  focusArrivals: boolean;
  setFocusArrivalsAction: Dispatch<SetStateAction<boolean>>;
  search: string;
  setSearchAction: Dispatch<SetStateAction<string>>;
  chunkSize: number;
  setChunkSizeAction: Dispatch<SetStateAction<number>>;
};

export function TableFiltersPanel(props: Props) {
  const {
    filter,
    setFilterAction,
    focusArrivals,
    setFocusArrivalsAction,
    search,
    setSearchAction,
    chunkSize,
    setChunkSizeAction,
  } = props;

  return (
    <section className="rounded-3xl p-4 bg-white/5 border border-white/10">
      <div className="flex flex-wrap items-center gap-2 justify-between">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              ["ALL", "Tutti"],
              ["FREE", "Liberi"],
              ["OCCUPIED", "In sala"],
              ["ARRIVING", "In arrivo"],
              ["RESERVED", "Prenotati"],
              ["BLOCKED", "Offline"],
              ["LONG", "Lunghi"],
            ] as Array<[TableFilter, string]>
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setFilterAction(k)}
              className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                filter === k
                  ? "border-cyan-400/80 bg-cyan-950/25 text-cyan-100 shadow-[0_0_14px_rgba(34,211,238,0.18)]"
                  : "border-white/10 bg-white/[0.03] text-slate-200 hover:border-white/20"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              setFocusArrivalsAction((v) => {
                const nv = !v;
                if (nv) setFilterAction("ALL");
                return nv;
              })
            }
            className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
              focusArrivals
                ? "border-amber-300/80 bg-amber-950/25 text-amber-100 shadow-[0_0_14px_rgba(245,158,11,0.18)]"
                : "border-white/10 bg-white/[0.03] text-slate-200 hover:border-white/20"
            }`}
            title="Accoglienza: mostra solo Prenotati + In arrivo"
          >
            <Timer className="w-4 h-4" />
            <span className="hidden sm:inline">Focus arrivi</span>
            <span className="sm:hidden">Arrivi</span>
          </button>

          <input
            value={search}
            onChange={(e) => setSearchAction(e.target.value)}
            placeholder="Cerca (tavolo, area, nome)..."
            className="w-[260px] max-w-full rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-400 outline-none focus:border-cyan-400/70"
          />

          <div className="hidden sm:flex items-center gap-2">
            <span className="text-[10px] text-slate-400">Chunk</span>
            <input
              type="number"
              min={16}
              max={120}
              value={chunkSize}
              onChange={(e) =>
                setChunkSizeAction(clamp(Number(e.target.value || 48), 16, 120))
              }
              className="w-20 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-sm text-slate-100 outline-none focus:border-cyan-400/70"
              title="Quanti tavoli renderizzare per area in perf mode"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
