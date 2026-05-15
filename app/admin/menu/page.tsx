"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  CalendarDays,
  ClipboardList,
  FileText,
  GlassWater,
  Plus,
  Printer,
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
  const [lastImport, setLastImport] = useState<ImportPayload | null>(null);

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
        const payload = (await res.json().catch(() => null)) as
          | { ok?: boolean; menus?: unknown }
          | null;
        const menus = normalizeRestaurantMenuDraftList(payload?.menus);
        const firstMenu = menus[0] ?? null;

        if (alive && res.ok && payload?.ok !== false) {
          setSavedMenus(menus);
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
                {visibleMenus.length ? (
                  <div className="mt-4 grid gap-3">
                    {visibleMenus.map((menu, index) => {
                      const count = itemsCount(menu);
                      const savedAt = formatSavedDate(menu.updatedAt || menu.savedAt);

                      return (
                        <div
                          key={menu.id || `${menu.name || "menu"}:${index}`}
                          className="rounded-xl border border-stone-700 bg-[#242421] p-4"
                        >
                          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                            <div className="min-w-0">
                              <h2 className="truncate text-xl font-semibold text-stone-50">
                                {menu.name || "Carta da controllare"}
                              </h2>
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
                            </div>
                            <Link
                              href={`/admin/menu/import-review?saved=1${
                                menu.id ? `&menuId=${encodeURIComponent(menu.id)}` : ""
                              }`}
                              onClick={() => activateMenu(menu)}
                              className="inline-flex w-fit items-center gap-2 rounded-lg bg-stone-100 px-4 py-2 text-sm font-semibold text-stone-950 transition hover:bg-white"
                            >
                              Apri questa
                            </Link>
                          </div>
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
