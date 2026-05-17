"use client";

import Link from "next/link";
import { Eye, Printer, Save, Trash2 } from "lucide-react";

type MenuImportBottomBarProps = {
  view: "editor" | "preview";
  saveBusy: boolean;
  onToggleView: () => void;
  onSave: () => void;
  onCancel: () => void;
  onPrint: () => void;
};

export function MenuImportBottomBar({
  view,
  saveBusy,
  onToggleView,
  onSave,
  onCancel,
  onPrint,
}: MenuImportBottomBarProps) {
  return (
    <div className="sticky bottom-3 z-30 mt-6 rounded-2xl border border-stone-700 bg-[#171714]/95 p-3 shadow-2xl backdrop-blur print:hidden">
      <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-2">
          <Link
            href="/admin/menu"
            className="inline-flex items-center justify-center rounded-lg bg-[#242421] px-4 py-2 text-sm font-semibold text-stone-100 ring-1 ring-stone-700 hover:bg-[#302f2b]"
          >
            Indietro
          </Link>
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-rose-400/10 px-4 py-2 text-sm font-semibold text-rose-200 ring-1 ring-rose-400/20 hover:bg-rose-400/16"
          >
            <Trash2 className="h-4 w-4" />
            Ricomincia
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onToggleView}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#242421] px-4 py-2 text-sm font-semibold text-stone-100 ring-1 ring-stone-700 hover:bg-[#302f2b]"
          >
            <Eye className="h-4 w-4" />
            {view === "editor" ? "Anteprima" : "Modifica"}
          </button>
          <button
            type="button"
            onClick={onPrint}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#242421] px-4 py-2 text-sm font-semibold text-stone-100 ring-1 ring-stone-700 hover:bg-[#302f2b]"
          >
            <Printer className="h-4 w-4" />
            Stampa
          </button>
          <button
            type="button"
            onClick={onSave}
            disabled={saveBusy}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-stone-100 px-4 py-2 text-sm font-semibold text-stone-950 hover:bg-white disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            {saveBusy ? "Salvo..." : "Salva bozza"}
          </button>
        </div>
      </div>
    </div>
  );
}
