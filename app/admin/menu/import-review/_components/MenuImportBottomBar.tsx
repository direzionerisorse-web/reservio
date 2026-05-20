"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Archive, Eye, Printer, Save, Send, Trash2 } from "lucide-react";
import {
  normalizeRestaurantMenuDraft,
  type RestaurantMenuDraft,
} from "@/lib/restaurant-menu/restaurant-menu-normalize";
import { useRestaurantStore } from "@/lib/store";

const DRAFT_STORAGE_KEY = "wepax:restaurant-menu-draft:v1";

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

function readStoredDraft() {
  if (typeof window === "undefined") return null;

  try {
    const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
    return raw ? normalizeRestaurantMenuDraft(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

function messageForDraft(draft: RestaurantMenuDraft | null) {
  if (!draft?.id) return "Salva la carta prima di pubblicarla.";
  if (draft.publicationStatus === "published") {
    return "Carta pubblicata. I clienti possono aprirla dal QR e dal link pubblico.";
  }
  if (draft.publicationStatus === "ready" || draft.publicationStatus === "paused") {
    return "La carta è pronta. Puoi pubblicarla per renderla visibile ai clienti.";
  }

  return "La carta è salvata. Puoi prepararla per la pubblicazione.";
}

function saveLabelForDraft(draft: RestaurantMenuDraft | null) {
  if (draft?.publicationStatus === "published") return "Salva modifiche";
  return "Salva bozza";
}

function actionLabelForDraft(draft: RestaurantMenuDraft | null) {
  if (draft?.publicationStatus === "ready" || draft?.publicationStatus === "paused") {
    return "Pubblica carta";
  }

  return "Prepara pubblicazione";
}

function actionForDraft(draft: RestaurantMenuDraft | null) {
  if (draft?.publicationStatus === "ready" || draft?.publicationStatus === "paused") {
    return "publish";
  }

  return "ready";
}

export function MenuImportBottomBar({
  view,
  saveBusy,
  publishBusy = false,
  publishMessage,
  publishActionLabel,
  canRunPublishAction,
  showPublishAction,
  showBackToMenus,
  onToggleView,
  onSave,
  onCancel,
  onPrint,
  onPublishAction,
}: MenuImportBottomBarProps) {
  const restaurantId = useRestaurantStore((s: any) => {
    return String(
      s?.restaurantId ||
        s?.restaurant_id ||
        s?.selectedRestaurantId ||
        s?.selectedRestaurant?.id ||
        "",
    ).trim();
  });
  const [storedDraft, setStoredDraft] = useState<RestaurantMenuDraft | null>(null);
  const [internalBusy, setInternalBusy] = useState(false);
  const [internalMessage, setInternalMessage] = useState("");

  useEffect(() => {
    setStoredDraft(readStoredDraft());
  }, []);

  const effectiveMessage = publishMessage || internalMessage || messageForDraft(storedDraft);
  const effectiveActionLabel = publishActionLabel || actionLabelForDraft(storedDraft);
  const effectiveSaveLabel = saveLabelForDraft(storedDraft);
  const effectiveShowBackToMenus = showBackToMenus ?? storedDraft?.publicationStatus === "published";
  const effectiveShowPublishAction =
    showPublishAction ?? Boolean(storedDraft?.id && storedDraft.publicationStatus !== "published");
  const effectiveCanRunPublishAction =
    canRunPublishAction ?? Boolean(storedDraft?.id && storedDraft.publicationStatus !== "published");
  const effectiveBusy = publishBusy || internalBusy;

  async function handleSave() {
    onSave();
    window.setTimeout(() => {
      const nextDraft = readStoredDraft();
      setStoredDraft(nextDraft);
      if (nextDraft?.id) {
        setInternalMessage(messageForDraft(nextDraft));
      }
    }, 500);
  }

  async function handlePublish() {
    if (onPublishAction) {
      onPublishAction();
      return;
    }

    const currentDraft = readStoredDraft();
    setStoredDraft(currentDraft);

    if (!currentDraft?.id) {
      setInternalMessage("Salva la carta prima di pubblicarla.");
      return;
    }

    if (!restaurantId) {
      setInternalMessage("Seleziona il ristorante prima di continuare.");
      return;
    }

    setInternalBusy(true);
    setInternalMessage("");

    try {
      const res = await fetch(
        `/api/admin/menu/${encodeURIComponent(currentDraft.id)}/publication/${actionForDraft(currentDraft)}`,
        {
          method: "POST",
          cache: "no-store",
          headers: {
            "x-restaurant-id": restaurantId,
          },
        },
      );
      const payload = (await res.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
        menu?: unknown;
      } | null;

      if (!res.ok || payload?.ok === false || !payload?.menu) {
        throw new Error(payload?.error || "Prima di pubblicare controlla i punti evidenziati nella carta.");
      }

      const updatedDraft = normalizeRestaurantMenuDraft(payload.menu);
      if (!updatedDraft?.id) {
        throw new Error("Prima di pubblicare controlla i punti evidenziati nella carta.");
      }

      window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(updatedDraft));
      setStoredDraft(updatedDraft);
      setInternalMessage(messageForDraft(updatedDraft));
    } catch (error) {
      setInternalMessage(
        error instanceof Error
          ? error.message
          : "Prima di pubblicare controlla i punti evidenziati nella carta.",
      );
    } finally {
      setInternalBusy(false);
    }
  }

  async function handleArchive() {
    const currentDraft = readStoredDraft();
    setStoredDraft(currentDraft);

    if (!currentDraft?.id) {
      setInternalMessage("Salva la carta prima di archiviarla.");
      return;
    }

    if (!restaurantId) {
      setInternalMessage("Seleziona il ristorante prima di continuare.");
      return;
    }

    if (!window.confirm(`Archiviare "${currentDraft.name || "questa carta"}"? Non sarà più nella lista operativa.`)) {
      return;
    }

    setInternalBusy(true);
    setInternalMessage("");

    try {
      const res = await fetch(`/api/admin/menu/${encodeURIComponent(currentDraft.id)}`, {
        method: "DELETE",
        cache: "no-store",
        headers: {
          "x-restaurant-id": restaurantId,
        },
      });
      const payload = (await res.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
      } | null;

      if (!res.ok || payload?.ok === false) {
        throw new Error(payload?.error || "Carta non archiviata.");
      }

      window.localStorage.removeItem(DRAFT_STORAGE_KEY);
      setStoredDraft(null);
      setInternalMessage("Carta archiviata.");
      window.setTimeout(() => {
        window.location.href = "/admin/menu";
      }, 350);
    } catch (error) {
      setInternalMessage(error instanceof Error ? error.message : "Carta non archiviata.");
    } finally {
      setInternalBusy(false);
    }
  }

  return (
    <div className="sticky bottom-3 z-30 mt-6 rounded-2xl border border-stone-700 bg-[#171714]/95 p-3 shadow-2xl backdrop-blur print:hidden">
      <div className="flex flex-col gap-3">
        <div className="rounded-xl border border-emerald-300/18 bg-emerald-300/[0.07] px-3 py-2 text-sm leading-6 text-emerald-50">
          {effectiveMessage}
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
            {storedDraft?.id ? (
              <button
                type="button"
                onClick={handleArchive}
                disabled={saveBusy || effectiveBusy}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-rose-400/10 px-4 py-2 text-sm font-semibold text-rose-200 ring-1 ring-rose-400/20 hover:bg-rose-400/16 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Archive className="h-4 w-4" />
                Archivia carta
              </button>
            ) : null}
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
              onClick={handleSave}
              disabled={saveBusy || effectiveBusy}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-stone-100 px-4 py-2 text-sm font-semibold text-stone-950 hover:bg-white disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              {saveBusy ? "Salvo..." : effectiveSaveLabel}
            </button>
            {effectiveShowPublishAction ? (
              <button
                type="button"
                onClick={handlePublish}
                disabled={!effectiveCanRunPublishAction || saveBusy || effectiveBusy}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-300 px-4 py-2 text-sm font-bold text-emerald-950 hover:bg-emerald-200 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Send className="h-4 w-4" />
                {effectiveBusy ? "Aggiorno..." : effectiveActionLabel}
              </button>
            ) : null}
            {effectiveShowBackToMenus ? (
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
