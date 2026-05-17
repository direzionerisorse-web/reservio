"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { FileText, Plus, UtensilsCrossed } from "lucide-react";
import {
  normalizeRestaurantMenuDraft,
  normalizeRestaurantMenuDraftList,
  type RestaurantMenuDraft,
} from "@/lib/restaurant-menu/restaurant-menu-normalize";
import { buildPublicMenuQrSvg } from "@/lib/restaurant-menu/public-menu-qr";
import { useRestaurantStore } from "@/lib/store";
import { EventMenuImportUploader } from "../events/menus/_components/EventMenuImportUploader";
import { AdminMenuCard } from "./_components/AdminMenuCard";
import { AdminMenuFooterPanels } from "./_components/AdminMenuFooterPanels";

const IMPORT_STORAGE_KEY = "wepax:restaurant-menu-import-review:v1";
const LEGACY_IMPORT_STORAGE_KEY = "wepax:event-menu-import-review:v1";
const DRAFT_STORAGE_KEY = "wepax:restaurant-menu-draft:v1";

type ImportPayload = {
  fileName?: string;
  destination?: string;
  candidates?: Array<{ title?: string; previewItems?: unknown[] }>;
  sourceFile?: {
    originalFileName?: string;
    status?: string;
  } | null;
};

type AdminMenuResponse = {
  ok?: boolean;
  menus?: unknown;
  restaurant?: {
    slug?: unknown;
  } | null;
};

type PublicationAction = "check" | "ready" | "publish" | "pause" | "regenerate-token";

type PublicationActionResponse = {
  ok?: boolean;
  error?: string;
  message?: string;
  menu?: unknown;
};

function isArchivedMenu(menu: RestaurantMenuDraft) {
  return menu.status === "archived" || menu.publicationStatus === "archived";
}

function publicationActionsForMenu(menu: RestaurantMenuDraft): PublicationAction[] {
  if (!menu.id || isArchivedMenu(menu)) return [];

  if (menu.publicationStatus === "published") {
    return ["check", "pause", "regenerate-token"];
  }

  if (menu.publicationStatus === "ready") {
    return ["check", "publish"];
  }

  if (menu.publicationStatus === "paused") {
    return ["check", "publish", "regenerate-token"];
  }

  return ["check", "ready"];
}

function safeSlug(value: unknown) {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, "")
    .slice(0, 140);
}

function publicMenuPath(menu: RestaurantMenuDraft) {
  if (menu.publicationStatus !== "published" || !menu.publicToken) return "";

  return `/m/${encodeURIComponent(menu.publicToken)}`;
}

function stablePublicMenuPath(restaurantSlug: string) {
  const slug = safeSlug(restaurantSlug);
  return slug ? `/r/${encodeURIComponent(slug)}/menu` : "";
}

export default function AdminMenuPage() {
  const restaurantId = useRestaurantStore((s: any) => {
    return String(
      s?.restaurantId ||
        s?.restaurant_id ||
        s?.selectedRestaurantId ||
        s?.selectedRestaurant?.id ||
        "",
    ).trim();
  });
  const [savedDraft, setSavedDraft] = useState<RestaurantMenuDraft | null>(null);
  const [savedMenus, setSavedMenus] = useState<RestaurantMenuDraft[]>([]);
  const [restaurantSlug, setRestaurantSlug] = useState("");
  const [lastImport, setLastImport] = useState<ImportPayload | null>(null);
  const [publicationBusyId, setPublicationBusyId] = useState<string | null>(null);
  const [publicationNotice, setPublicationNotice] = useState("");
  const [publicationError, setPublicationError] = useState("");

  useEffect(() => {
    let alive = true;

    try {
      const rawDraft = window.localStorage.getItem(DRAFT_STORAGE_KEY);
      const rawImport =
        window.localStorage.getItem(IMPORT_STORAGE_KEY) ||
        window.localStorage.getItem(LEGACY_IMPORT_STORAGE_KEY);
      setSavedDraft(rawDraft ? normalizeRestaurantMenuDraft(JSON.parse(rawDraft)) : null);
      setLastImport(rawImport ? (JSON.parse(rawImport) as ImportPayload) : null);
    } catch {
      setSavedDraft(null);
      setLastImport(null);
    }

    if (!restaurantId) return;

    async function loadSavedMenus() {
      try {
        const qp = new URLSearchParams();
        qp.set("restaurantId", restaurantId);

        const res = await fetch(`/api/admin/menu?${qp.toString()}`, {
          cache: "no-store",
          headers: {
            "x-restaurant-id": restaurantId,
          },
        });
        const payload = (await res.json().catch(() => null)) as AdminMenuResponse | null;
        const menus = normalizeRestaurantMenuDraftList(payload?.menus);
        const firstMenu = menus[0] ?? null;

        if (alive && res.ok && payload?.ok !== false) {
          setSavedMenus(menus);
          setRestaurantSlug(safeSlug(payload?.restaurant?.slug));
          if (firstMenu) {
            setSavedDraft(firstMenu);
            window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(firstMenu));
          }
        }
      } catch {
        // La copia locale resta disponibile se il DB non risponde.
      }
    }

    void loadSavedMenus();

    return () => {
      alive = false;
    };
  }, [restaurantId]);

  const importTitle =
    lastImport?.fileName ||
    lastImport?.sourceFile?.originalFileName ||
    lastImport?.candidates?.[0]?.title ||
    "";
  const visibleMenus = savedMenus.length ? savedMenus : savedDraft ? [savedDraft] : [];

  function itemsCount(menu: RestaurantMenuDraft) {
    return (
      menu.sections?.reduce(
        (total, section) =>
          total + (Array.isArray(section.items) ? section.items.length : 0),
        0,
      ) ?? 0
    );
  }

  function activateMenu(menu: RestaurantMenuDraft) {
    window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(menu));
  }

  function formatSavedDate(value?: string | null) {
    if (!value) return "";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    return date.toLocaleDateString("it-IT", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  }

  function absoluteUrl(path: string) {
    if (!path) return "";
    if (typeof window === "undefined") return path;

    return `${window.location.origin}${path}`;
  }

  function publicMenuUrl(menu: RestaurantMenuDraft) {
    return absoluteUrl(publicMenuPath(menu));
  }

  function stablePublicMenuUrl() {
    return absoluteUrl(stablePublicMenuPath(restaurantSlug));
  }

  async function copyTextToClipboard(args: { text: string; successMessage: string }) {
    if (!args.text) {
      setPublicationError("Link non pronto: controlla i dati del locale.");
      setPublicationNotice("");
      return;
    }

    if (!navigator?.clipboard?.writeText) {
      setPublicationError("Copia non disponibile: seleziona il link e copialo manualmente.");
      setPublicationNotice("");
      return;
    }

    try {
      await navigator.clipboard.writeText(args.text);
      setPublicationNotice(args.successMessage);
      setPublicationError("");
    } catch {
      setPublicationError("Non sono riuscito a copiare il link. Puoi selezionarlo e copiarlo manualmente.");
      setPublicationNotice("");
    }
  }

  function copyStablePublicMenuLink() {
    void copyTextToClipboard({
      text: stablePublicMenuUrl(),
      successMessage: "Link stabile copiato.",
    });
  }

  function downloadStablePublicMenuQr() {
    const url = stablePublicMenuUrl();

    if (!url) {
      setPublicationError("Link stabile non pronto: controlla il nome pubblico del locale.");
      setPublicationNotice("");
      return;
    }

    try {
      const qr = buildPublicMenuQrSvg(url, {
        filename: "qr-menu.svg",
        title: "QR menu",
        size: 320,
      });

      const blob = new Blob([qr.svg], {
        type: "image/svg+xml;charset=utf-8",
      });
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");

      link.href = objectUrl;
      link.download = qr.filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(objectUrl);

      setPublicationNotice("QR scaricato.");
      setPublicationError("");
    } catch {
      setPublicationError("Non sono riuscito a preparare il QR. Controlla il link stabile del menu.");
      setPublicationNotice("");
    }
  }

  function copyPublicMenuLink(menu: RestaurantMenuDraft) {
    const url = publicMenuUrl(menu);
    if (!url) {
      setPublicationError("Link pubblico non pronto: prepara di nuovo il link.");
      setPublicationNotice("");
      return;
    }

    void copyTextToClipboard({
      text: url,
      successMessage: "Link copiato.",
    });
  }

  function updateMenuInState(menu: RestaurantMenuDraft) {
    setSavedMenus((current) => {
      if (!current.length) return current;

      return current.map((item) => (item.id === menu.id ? menu : item));
    });
    setSavedDraft((current) => (current?.id === menu.id ? menu : current));
    window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(menu));
  }

  async function runPublicationAction(menu: RestaurantMenuDraft, action: PublicationAction) {
    if (!restaurantId) {
      setPublicationError("Seleziona il ristorante prima di continuare.");
      setPublicationNotice("");
      return;
    }

    if (!menu.id) {
      setPublicationError("Salva la carta prima di prepararla per i clienti.");
      setPublicationNotice("");
      return;
    }

    const busyId = `${menu.id}:${action}`;
    setPublicationBusyId(busyId);
    setPublicationNotice("");
    setPublicationError("");

    try {
      const res = await fetch(
        `/api/admin/menu/${encodeURIComponent(menu.id)}/publication/${action}`,
        {
          method: "POST",
          cache: "no-store",
          headers: {
            "x-restaurant-id": restaurantId,
          },
        },
      );
      const response = (await res.json().catch(() => null)) as PublicationActionResponse | null;

      if (!res.ok || response?.ok === false || !response?.menu) {
        throw new Error(response?.error || "Operazione non riuscita.");
      }

      const updatedMenu = normalizeRestaurantMenuDraft(response.menu);
      if (!updatedMenu?.id) {
        throw new Error("Carta aggiornata, ma non leggibile.");
      }

      updateMenuInState(updatedMenu);
      setPublicationNotice(response.message || "Carta aggiornata.");
    } catch (error) {
      setPublicationError(error instanceof Error ? error.message : "Operazione non riuscita.");
    } finally {
      setPublicationBusyId(null);
    }
  }

  return (
    <main className="min-h-screen bg-[#0b0c0a] px-4 py-5 text-stone-100 md:px-8">
      <div className="mx-auto max-w-6xl">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/admin"
            className="inline-flex items-center rounded-lg bg-[#20201d] px-3 py-2 text-sm font-semibold text-stone-100 ring-1 ring-stone-700 hover:bg-[#2c2b28]"
          >
            ← Menu
          </Link>

          <div className="flex flex-wrap gap-2">
            <Link
              href="#importa-file"
              className="inline-flex items-center gap-2 rounded-lg bg-[#242421] px-4 py-2 text-sm font-semibold text-stone-100 ring-1 ring-stone-700 hover:bg-[#302f2b]"
            >
              <FileText className="h-4 w-4" />
              Importa file
            </Link>
            <Link
              href="/admin/menu/import-review?mode=manual"
              className="inline-flex items-center gap-2 rounded-lg bg-stone-100 px-4 py-2 text-sm font-semibold text-stone-950 hover:bg-white"
            >
              <Plus className="h-4 w-4" />
              Nuova carta
            </Link>
          </div>
        </div>

        <section className="mb-5 rounded-2xl border border-stone-800 bg-[#151512] p-5">
          <div className="flex flex-col gap-2">
            <div className="inline-flex w-fit items-center gap-2 rounded-full bg-[#23231f] px-3 py-1 text-xs font-semibold uppercase tracking-[0.12em] text-stone-400 ring-1 ring-stone-700">
              <UtensilsCrossed className="h-3.5 w-3.5" />
              Menu del locale
            </div>
            <h1 className="text-3xl font-semibold tracking-tight text-stone-50 md:text-4xl">
              Le mie carte
            </h1>
            <p className="max-w-3xl text-sm leading-6 text-stone-400">
              Gestisci le carte del locale, prepara il QR stabile e tieni separati i menu per eventi e preventivi.
            </p>
          </div>
        </section>

        <section id="importa-file" className="mb-5 scroll-mt-6">
          {restaurantId ? (
            <EventMenuImportUploader restaurantId={restaurantId} context="restaurant" />
          ) : (
            <div className="rounded-2xl border border-amber-300/20 bg-amber-300/[0.06] p-5 text-sm leading-6 text-amber-50">
              Seleziona il ristorante prima di caricare una carta o un listino.
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-stone-800 bg-[#11110f] p-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <div className="text-xs font-semibold uppercase tracking-[0.12em] text-stone-500">
                Carte attive
              </div>
              <h2 className="mt-1 text-xl font-semibold text-stone-50">
                {visibleMenus.length ? "Carte del locale" : "Nessuna carta salvata"}
              </h2>
            </div>
            <Link
              href="/admin/menu/import-review?mode=manual"
              className="inline-flex items-center gap-2 rounded-lg bg-[#242421] px-3 py-2 text-sm font-semibold text-stone-100 ring-1 ring-stone-700 hover:bg-[#302f2b]"
            >
              <Plus className="h-4 w-4" />
              Aggiungi carta
            </Link>
          </div>

          {publicationNotice ? (
            <div className="mt-4 rounded-xl border border-emerald-400/25 bg-emerald-400/10 p-3 text-sm leading-6 text-emerald-50">
              {publicationNotice}
            </div>
          ) : null}

          {publicationError ? (
            <div className="mt-4 rounded-xl border border-rose-400/25 bg-rose-400/10 p-3 text-sm leading-6 text-rose-50">
              {publicationError}
            </div>
          ) : null}

          {visibleMenus.length ? (
            <div className="mt-4 grid gap-3 xl:grid-cols-2">
              {visibleMenus.map((menu, index) => {
                const stablePath = stablePublicMenuPath(restaurantSlug);
                const stableUrl = stablePublicMenuUrl();
                const qr =
                  menu.publicationStatus === "published" && stablePath && stableUrl
                    ? buildPublicMenuQrSvg(stableUrl, {
                        filename: "qr-menu.svg",
                        title: "QR menu",
                        size: 320,
                      })
                    : null;

                return (
                  <AdminMenuCard
                    key={menu.id || `${menu.name || "menu"}:${index}`}
                    menu={menu}
                    itemsCount={itemsCount(menu)}
                    savedAt={formatSavedDate(menu.updatedAt || menu.savedAt)}
                    stablePath={stablePath}
                    stableUrl={stableUrl}
                    publicPath={publicMenuPath(menu)}
                    qrSvg={qr?.svg ?? ""}
                    publicationActions={publicationActionsForMenu(menu)}
                    publicationBusyId={publicationBusyId}
                    onActivate={activateMenu}
                    onRunPublicationAction={runPublicationAction}
                    onCopyStableLink={copyStablePublicMenuLink}
                    onDownloadStableQr={downloadStablePublicMenuQr}
                    onCopyPublicLink={copyPublicMenuLink}
                  />
                );
              })}
            </div>
          ) : (
            <div className="mt-4 rounded-xl border border-dashed border-stone-700 bg-[#171714] p-5 text-sm leading-6 text-stone-400">
              Importa un file o crea una carta a mano. Le carte eventi restano separate.
            </div>
          )}
        </section>

        <AdminMenuFooterPanels importTitle={importTitle} />
      </div>
    </main>
  );
}
