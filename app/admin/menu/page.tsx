"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  FileText,
  GlassWater,
  PauseCircle,
  Plus,
  Printer,
  RefreshCw,
  Send,
  Star,
  UtensilsCrossed,
  Wine,
} from "lucide-react";
import {
  normalizeRestaurantMenuDraft,
  normalizeRestaurantMenuDraftList,
  type RestaurantMenuDraft,
} from "@/lib/restaurant-menu/restaurant-menu-normalize";
import { buildPublicMenuQrSvg } from "@/lib/restaurant-menu/public-menu-qr";
import { useRestaurantStore } from "@/lib/store";
import { EventMenuImportUploader } from "../events/menus/_components/EventMenuImportUploader";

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

const MENU_TYPES = [
  {
    title: "Del locale",
    body: "Piatti, sezioni, prezzi e note del servizio ordinario.",
    icon: UtensilsCrossed,
    href: "/admin/menu/import-review?mode=manual&kind=food",
  },
  {
    title: "Degustazione",
    body: "Portate in sequenza, prezzi e note per percorsi guidati.",
    icon: Star,
    href: "/admin/menu/import-review?mode=manual&kind=tasting",
  },
  {
    title: "Del giorno",
    body: "Proposte giornaliere, fuori carta e categorie rapide.",
    icon: CalendarDays,
    href: "/admin/menu/import-review?mode=manual&kind=daily",
  },
  {
    title: "Carta vini",
    body: "Bottiglie, calici, cantine, annate e prezzi.",
    icon: Wine,
    href: "/admin/menu/import-review?mode=manual&kind=wine",
  },
  {
    title: "Cocktail",
    body: "Famiglie cocktail, signature, classici e aperitivi.",
    icon: GlassWater,
    href: "/admin/menu/import-review?mode=manual&kind=cocktail",
  },
  {
    title: "Bevande",
    body: "Acqua, bibite, caffetteria, analcolici e bar.",
    icon: GlassWater,
    href: "/admin/menu/import-review?mode=manual&kind=beverage",
  },
  {
    title: "Dessert",
    body: "Dolci, descrizioni, allergeni e prezzi.",
    icon: FileText,
    href: "/admin/menu/import-review?mode=manual&kind=dessert",
  },
  {
    title: "Listino",
    body: "Prezzi e voci di servizio senza struttura evento.",
    icon: ClipboardList,
    href: "/admin/menu/import-review?mode=manual&kind=price_list",
  },
];

const QUICK_ACTIONS = [
  {
    title: "Importa da file",
    body: "Leggi una carta o un listino e apri la revisione.",
    href: "#importa-file",
    icon: FileText,
  },
  {
    title: "Crea a mano",
    body: "Parti da una carta vuota e scegli il tipo.",
    href: "/admin/menu/import-review?mode=manual",
    icon: Plus,
  },
  {
    title: "PDF e stampa",
    body: "Apri la carta per stamparla o salvarla in PDF.",
    href: "/admin/menu/import-review",
    icon: Printer,
  },
];

function isArchivedMenu(menu: RestaurantMenuDraft) {
  return menu.status === "archived" || menu.publicationStatus === "archived";
}

function publicationLabel(menu: RestaurantMenuDraft) {
  if (isArchivedMenu(menu)) return "Archiviata";
  if (menu.publicationStatus === "published") return "Pubblicata";
  if (menu.publicationStatus === "ready") return "Pronta";
  if (menu.publicationStatus === "paused") return "Sospesa";

  return "Bozza";
}

function publicationTone(menu: RestaurantMenuDraft) {
  if (isArchivedMenu(menu)) return "bg-stone-700 text-stone-200 ring-stone-600";
  if (menu.publicationStatus === "published") {
    return "bg-emerald-500/15 text-emerald-100 ring-emerald-400/30";
  }
  if (menu.publicationStatus === "ready") {
    return "bg-sky-500/15 text-sky-100 ring-sky-400/30";
  }
  if (menu.publicationStatus === "paused") {
    return "bg-amber-500/15 text-amber-100 ring-amber-400/30";
  }

  return "bg-stone-800 text-stone-200 ring-stone-600";
}

function actionLabel(action: PublicationAction) {
  if (action === "check") return "Controlla carta";
  if (action === "ready") return "Segna pronta";
  if (action === "publish") return "Pubblica";
  if (action === "pause") return "Sospendi";
  return "Rigenera link";
}

function actionClassName(action: PublicationAction) {
  if (action === "publish") {
    return "bg-emerald-500 px-3 py-2 text-emerald-950 hover:bg-emerald-400";
  }

  if (action === "pause") {
    return "bg-amber-500/15 px-3 py-2 text-amber-100 ring-1 ring-amber-400/30 hover:bg-amber-500/25";
  }

  return "bg-[#191917] px-3 py-2 text-stone-100 ring-1 ring-stone-700 hover:bg-[#2c2b28]";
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
  const savedMenusCount = visibleMenus.length;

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
      setPublicationError("Link pubblico non pronto: rigenera il link.");
      setPublicationNotice("");
      return;
    }

    void copyTextToClipboard({
      text: url,
      successMessage: "Link pubblico copiato.",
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
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/admin"
            className="inline-flex items-center rounded-lg bg-[#242421] px-3 py-2 text-sm font-semibold text-stone-100 ring-1 ring-stone-700 hover:bg-[#34332f]"
          >
            ← Menu
          </Link>
          <div className="flex flex-wrap gap-2">
            <Link
              href="#importa-file"
              className="inline-flex items-center gap-2 rounded-lg bg-[#242421] px-3 py-2 text-sm font-semibold text-stone-100 ring-1 ring-stone-700 hover:bg-[#34332f]"
            >
              <FileText className="h-4 w-4" />
              Importa
            </Link>
            <Link
              href="/admin/menu/import-review?mode=manual"
              className="inline-flex items-center gap-2 rounded-lg bg-stone-100 px-3 py-2 text-sm font-semibold text-stone-950 hover:bg-white"
            >
              <Plus className="h-4 w-4" />
              Nuova carta
            </Link>
          </div>
        </div>

        <section className="overflow-hidden rounded-2xl bg-[#151512] p-5 shadow-sm ring-1 ring-stone-700 md:p-6">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full bg-[#242421] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-stone-300 ring-1 ring-stone-700">
                <UtensilsCrossed className="h-3.5 w-3.5" />
                Menu del locale
              </div>
              <h1 className="mt-4 text-3xl font-semibold tracking-tight text-stone-50 md:text-4xl">
                Carte, listini e bozze
              </h1>
              <p className="mt-3 max-w-3xl text-sm leading-6 text-stone-400 md:text-base">
                Da qui prepari le carte del locale: Nora legge i file, propone
                una carta da controllare, tu confermi e poi stampi o invii. I menu eventi
                restano separati.
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-[#242421] px-3 py-2 ring-1 ring-stone-700">
                <div className="text-lg font-semibold text-stone-50">
                  {MENU_TYPES.length}
                </div>
                <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-stone-400">
                  tipi
                </div>
              </div>
              <div className="rounded-xl bg-[#242421] px-3 py-2 ring-1 ring-stone-700">
                <div className="text-lg font-semibold text-stone-50">
                  {savedMenusCount}
                </div>
                <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-stone-400">
                  carte
                </div>
              </div>
              <div className="rounded-xl bg-[#242421] px-3 py-2 ring-1 ring-stone-700">
                <div className="text-lg font-semibold text-stone-50">
                  {importTitle ? "1" : "0"}
                </div>
                <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-stone-400">
                  file
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="mt-4 grid gap-4 lg:grid-cols-[260px_1fr]">
          <aside className="rounded-2xl bg-[#151512] p-4 shadow-sm ring-1 ring-stone-700">
            <div className="text-xs font-semibold uppercase tracking-[0.12em] text-stone-400">
              Tipo carta
            </div>
            <div className="mt-3 space-y-2">
              {MENU_TYPES.map((item) => {
                const Icon = item.icon;

                return (
                  <Link
                    key={item.title}
                    href={item.href}
                    className="flex items-start gap-3 rounded-xl bg-[#242421] px-3 py-2.5 text-sm text-stone-100 ring-1 ring-stone-700 transition hover:bg-[#34332f]"
                  >
                    <Icon className="mt-0.5 h-4 w-4 shrink-0 text-stone-300" />
                    <span className="min-w-0">
                      <span className="block font-semibold">{item.title}</span>
                      <span className="mt-1 block text-xs leading-5 text-stone-400">
                        {item.body}
                      </span>
                    </span>
                  </Link>
                );
              })}
            </div>

          </aside>

          <div className="min-w-0 space-y-4">
            <section
              id="importa-file"
              className="grid scroll-mt-6 gap-4 xl:grid-cols-[1fr_260px]"
            >
              <div className="min-w-0">
                {restaurantId ? (
                  <EventMenuImportUploader restaurantId={restaurantId} context="restaurant" />
                ) : (
                  <div className="rounded-2xl border border-amber-300/20 bg-amber-300/[0.06] p-5 text-sm leading-6 text-amber-50">
                    Seleziona il ristorante prima di caricare una carta o un listino.
                  </div>
                )}
              </div>

              <aside className="rounded-2xl bg-[#151512] p-4 shadow-sm ring-1 ring-stone-700">
                <div className="text-xs font-semibold uppercase tracking-[0.12em] text-stone-400">
                  Azioni
                </div>
                <div className="mt-3 space-y-2">
                  {QUICK_ACTIONS.map((action) => {
                    const Icon = action.icon;

                    return (
                      <Link
                        key={action.title}
                        href={action.href}
                        className="flex gap-3 rounded-xl bg-[#242421] p-3 text-sm text-stone-300 ring-1 ring-stone-700 transition hover:bg-[#34332f]"
                      >
                        <Icon className="mt-0.5 h-4 w-4 shrink-0 text-stone-300" />
                        <span>
                          <span className="block font-semibold text-stone-100">
                            {action.title}
                          </span>
                          <span className="mt-1 block text-xs leading-5 text-stone-400">
                            {action.body}
                          </span>
                        </span>
                      </Link>
                    );
                  })}
                </div>
              </aside>
            </section>

            <section className="grid gap-4 xl:grid-cols-[1fr_320px]">
              <div className="rounded-2xl bg-[#151512] p-5 shadow-sm ring-1 ring-stone-700">
                <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.1em] text-stone-400">
                  <ClipboardList className="h-3.5 w-3.5" />
                  Bozze del locale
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
                  <div className="mt-4 grid gap-3">
                    {visibleMenus.map((menu, index) => {
                      const count = itemsCount(menu);
                      const savedAt = formatSavedDate(menu.updatedAt || menu.savedAt);
                      const publicationActions = publicationActionsForMenu(menu);
                      const isMenuArchived = isArchivedMenu(menu);
                      const publicPath = publicMenuPath(menu);
                      const stablePath = stablePublicMenuPath(restaurantSlug);
                      const stableUrl = stablePublicMenuUrl();
const menuQr =
  menu.publicationStatus === "published" && stablePath && stableUrl
    ? buildPublicMenuQrSvg(stableUrl, {
        filename: "qr-menu.svg",
        title: "QR menu",
        size: 320,
      })
    : null;

                      return (
                        <div
                          key={menu.id || `${menu.name || "menu"}:${index}`}
                          className="rounded-xl border border-stone-700 bg-[#242421] p-4"
                        >
                          <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <h2 className="truncate text-xl font-semibold text-stone-50">
                                  {menu.name || "Carta da controllare"}
                                </h2>
                                <span
                                  className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${publicationTone(menu)}`}
                                >
                                  {publicationLabel(menu)}
                                </span>
                              </div>
                              <p className="mt-2 text-sm leading-6 text-stone-400">
                                {[menu.season, `${count} ${count === 1 ? "voce" : "voci"}`, savedAt]
                                  .filter(Boolean)
                                  .join(" · ")}
                              </p>
                              {menu.sourceFileName ? (
                                <p className="mt-1 truncate text-xs text-stone-500">
                                  Da file: {menu.sourceFileName}
                                </p>
                              ) : null}
                              {menu.publicationStatus === "published" ? (
                                <div className="mt-3 rounded-xl border border-emerald-400/20 bg-emerald-400/10 p-3 text-sm leading-6 text-emerald-50">
                                  <div className="font-semibold">Carta pubblica pronta</div>
                                  {stablePath ? (
                                    <>
                                      <div className="mt-2 font-semibold text-emerald-50">
  Link stabile del menu
</div>
<p className="mt-1 break-all text-emerald-100/90">{stablePath}</p>

{menuQr ? (
  <div className="mt-4 rounded-xl border border-emerald-400/20 bg-[#11110f] p-4">
    <div className="grid gap-4 md:grid-cols-[160px_1fr] md:items-center">
      <div
        className="rounded-xl bg-white p-3"
        aria-label="QR menu"
        dangerouslySetInnerHTML={{ __html: menuQr.svg }}
      />
      <div>
        <div className="text-sm font-semibold text-emerald-50">
          QR menu
        </div>
        <p className="mt-1 text-sm leading-6 text-emerald-100/90">
          QR pronto per la stampa.
        </p>
        <p className="mt-2 break-all text-xs leading-5 text-emerald-100/80">
          {stableUrl}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Link
            href={stablePath}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center rounded-lg bg-emerald-400 px-3 py-2 text-sm font-semibold text-emerald-950 transition hover:bg-emerald-300"
          >
            Apri menu pubblico
          </Link>
          <button
            type="button"
            onClick={copyStablePublicMenuLink}
            className="inline-flex items-center rounded-lg bg-[#191917] px-3 py-2 text-sm font-semibold text-stone-100 ring-1 ring-emerald-400/30 transition hover:bg-[#2c2b28]"
          >
            Copia link stabile
          </button>
          <button
            type="button"
            onClick={downloadStablePublicMenuQr}
            className="inline-flex items-center rounded-lg bg-[#191917] px-3 py-2 text-sm font-semibold text-stone-100 ring-1 ring-emerald-400/30 transition hover:bg-[#2c2b28]"
          >
            Scarica QR SVG
          </button>
        </div>
      </div>
    </div>
  </div>
) : null}
                                    </>
                                  ) : (
                                    <div className="mt-3 rounded-xl border border-amber-400/20 bg-amber-400/10 p-3 text-sm leading-6 text-amber-50">
                                      Link stabile non pronto: controlla il nome pubblico del locale.
                                    </div>
                                  )}
                                  {publicPath ? (
                                    <div className="mt-3 border-t border-emerald-400/20 pt-3 text-xs leading-5 text-emerald-100/80">
                                      Link revocabile: <span className="break-all">{publicPath}</span>
                                      <button
                                        type="button"
                                        onClick={() => copyPublicMenuLink(menu)}
                                        className="ml-2 font-semibold text-emerald-50 underline decoration-emerald-300/40 underline-offset-4 hover:text-white"
                                      >
                                        Copia
                                      </button>
                                    </div>
                                  ) : null}
                                </div>
                              ) : menu.publicationStatus === "ready" || menu.publicationStatus === "paused" ? (
                                <div className="mt-3 rounded-xl border border-amber-400/20 bg-amber-400/10 p-3 text-sm leading-6 text-amber-50">
                                  Pubblica la carta prima di stampare il QR.
                                </div>
                              ) : null}
                              {menu.publicationBlockers.length ? (
                                <div className="mt-3 rounded-xl border border-rose-400/20 bg-rose-400/10 p-3 text-sm leading-6 text-rose-50">
                                  <div className="mb-1 flex items-center gap-2 font-semibold">
                                    <AlertTriangle className="h-4 w-4" />
                                    Da sistemare
                                  </div>
                                  <ul className="list-disc space-y-1 pl-5">
                                    {menu.publicationBlockers.map((item) => (
                                      <li key={item}>{item}</li>
                                    ))}
                                  </ul>
                                </div>
                              ) : null}
                              {menu.publicationWarnings.length ? (
                                <div className="mt-3 rounded-xl border border-amber-400/20 bg-amber-400/10 p-3 text-sm leading-6 text-amber-50">
                                  <div className="mb-1 flex items-center gap-2 font-semibold">
                                    <AlertTriangle className="h-4 w-4" />
                                    Da controllare
                                  </div>
                                  <ul className="list-disc space-y-1 pl-5">
                                    {menu.publicationWarnings.map((item) => (
                                      <li key={item}>{item}</li>
                                    ))}
                                  </ul>
                                </div>
                              ) : null}
                            </div>
                            <div className="flex shrink-0 flex-col gap-2 md:items-end">
                              <Link
                                href={`/admin/menu/import-review?saved=1${
                                  menu.id ? `&menuId=${encodeURIComponent(menu.id)}` : ""
                                }`}
                                onClick={() => activateMenu(menu)}
                                className="inline-flex w-fit items-center gap-2 rounded-lg bg-stone-100 px-4 py-2 text-sm font-semibold text-stone-950 transition hover:bg-white"
                              >
                                Apri questa
                              </Link>
                              {!menu.id ? (
                                <p className="max-w-[220px] text-xs leading-5 text-stone-400 md:text-right">
                                  Salva la carta prima di prepararla per i clienti.
                                </p>
                              ) : null}
                              {isMenuArchived ? (
                                <p className="max-w-[220px] text-xs leading-5 text-stone-400 md:text-right">
                                  Carta archiviata: non può essere preparata per i clienti.
                                </p>
                              ) : null}
                            </div>
                          </div>
                          {publicationActions.length ? (
                            <div className="mt-4 flex flex-wrap gap-2 border-t border-stone-700 pt-4">
                              {publicationActions.map((action) => {
                                const busyId = `${menu.id}:${action}`;
                                const busy = publicationBusyId === busyId;
                                const Icon =
                                  action === "check"
                                    ? CheckCircle2
                                    : action === "pause"
                                      ? PauseCircle
                                      : action === "regenerate-token"
                                        ? RefreshCw
                                        : Send;

                                return (
                                  <button
                                    key={action}
                                    type="button"
                                    onClick={() => runPublicationAction(menu, action)}
                                    disabled={Boolean(publicationBusyId)}
                                    className={`inline-flex items-center gap-2 rounded-lg text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 ${actionClassName(action)}`}
                                  >
                                    <Icon className={`h-4 w-4 ${busy ? "animate-spin" : ""}`} />
                                    {busy ? "Lavoro..." : actionLabel(action)}
                                  </button>
                                );
                              })}
                            </div>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <>
                    <h2 className="mt-3 text-2xl font-semibold text-stone-50">
                      Nessuna carta salvata
                    </h2>
                    <p className="mt-2 max-w-3xl text-sm leading-6 text-stone-400">
                      Importa un file o crea una carta a mano. La revisione resta
                      separata dai menu eventi finché non decidi tu come usarla.
                    </p>
                  </>
                )}

                {importTitle ? (
                  <div className="mt-4 rounded-xl border border-[#7d6cff]/25 bg-[#7d6cff]/10 p-4">
                    <div className="text-sm font-semibold text-stone-50">
                      Ultimo file letto
                    </div>
                    <p className="mt-1 text-sm leading-6 text-stone-300">
                      {importTitle}
                    </p>
                    <Link
                      href="/admin/menu/import-review"
                      className="mt-3 inline-flex items-center gap-2 rounded-lg bg-stone-100 px-3 py-2 text-sm font-semibold text-stone-950 hover:bg-white"
                    >
                      Apri revisione
                    </Link>
                  </div>
                ) : null}
              </div>

              <aside className="rounded-2xl bg-[#151512] p-5 shadow-sm ring-1 ring-stone-700">
                <div className="inline-flex items-center gap-2 rounded-full bg-[#242421] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-stone-300 ring-1 ring-stone-700">
                  <Send className="h-3.5 w-3.5" />
                  Menu eventi
                </div>
                <h2 className="mt-3 text-xl font-semibold text-stone-50">
                  Separati dai listini
                </h2>
                <p className="mt-2 text-sm leading-6 text-stone-400">
                  I menu per preventivi, clienti e richieste evento restano nel
                  flusso eventi. Il prossimo step li renderà più puliti, senza
                  confonderli con le carte del locale.
                </p>
                <div className="mt-4 grid gap-2">
                  <Link
                    href="/admin/events/menus"
                    className="inline-flex items-center justify-center rounded-lg bg-[#242421] px-4 py-2 text-sm font-semibold text-stone-100 ring-1 ring-stone-700 hover:bg-[#34332f]"
                  >
                    Apri menu eventi
                  </Link>
                </div>
              </aside>
            </section>
          </div>
        </section>
      </div>
    </main>
  );
}
