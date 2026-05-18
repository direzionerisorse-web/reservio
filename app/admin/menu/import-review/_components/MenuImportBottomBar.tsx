"use client";

import Link from "next/link";
import { Eye, Printer, Save, Send, Trash2 } from "lucide-react";

type MenuImportBottomBarProps = {
  view: "editor" | "preview";
  saveBusy: boolean;
  publishBusy?: boolean;
  publishMessage?: string;
  publishActionLabel?: string;
  canRunPublishAction?: boolean;
  showPublishAction?: boolean;
  showBackToMenus?: boolean;
  onToggleView: () => void;
  onSave: () => void;
  onCancel: () => void;
  onPrint: () => void;
  onPublishAction?: () => void;
};

export function MenuImportBottomBar({
  view,
  saveBusy,
  publishBusy = false,
  publishMessage = "Salva la carta prima di pubblicarla.",
  publishActionLabel = "Prepara pubblicazione",
  canRunPublishAction = false,
  showPublishAction = false,
  showBackToMenus = false,
  onToggleView,
  onSave,
  onCancel,
  onPrint,
  onPublishAction,
}: MenuImportBottomBarProps) {
  return (
    <div className="sticky bottom-3 z-30 mt-6 rounded-2xl border border-stone-700 bg-[#171714]/95 p-3 shadow-2xl backdrop-blur print:hidden">
      <div className="flex flex-col gap-3">
        <div className="rounded-xl border border-emerald-300/18 bg-emerald-300/[0.07] px-3 py-2 text-sm leading-6 text-emerald-50">
          {publishMessage}
        </div>

        <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap gap-2">
            <Link
              href="/admin/menu"
              className="inline-flex items-center justify-center rounded-lg bg-[#242421] px-4 py-2 text-sm font-semibold text-stone-100 ring-1 ring-stone-700 hover:bg-[#302f2b]"
            >
              Torna alle mie carte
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
              disabled={saveBusy || publishBusy}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-stone-100 px-4 py-2 text-sm font-semibold text-stone-950 hover:bg-white disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              {saveBusy ? "Salvo..." : "Salva bozza"}
            </button>
            {showPublishAction ? (
              <button
                type="button"
                onClick={onPublishAction}
                disabled={!canRunPublishAction || saveBusy || publishBusy || !onPublishAction}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-300 px-4 py-2 text-sm font-bold text-emerald-950 hover:bg-emerald-200 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Send className="h-4 w-4" />
                {publishBusy ? "Aggiorno..." : publishActionLabel}
              </button>
            ) : null}
            {showBackToMenus ? (
              <Link
                href="/admin/menu"
                className="inline-flex items-center justify-center rounded-lg bg-emerald-300 px-4 py-2 text-sm font-bold text-emerald-950 hover:bg-emerald-200"
              >
                Torna alle mie carte
              </Link>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
