"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ClipboardList,
  FileText,
  GlassWater,
  Plus,
  Printer,
  Send,
  UtensilsCrossed,
  Wine,
} from "lucide-react";
import { useRestaurantStore } from "@/lib/store";
import { EventMenuImportUploader } from "../events/menus/_components/EventMenuImportUploader";

const IMPORT_STORAGE_KEY = "wepax:event-menu-import-review:v1";
const DRAFT_STORAGE_KEY = "wepax:restaurant-menu-draft:v1";

type LocalMenuDraft = {
  name?: string;
  kind?: string;
  season?: string;
  sourceFileName?: string;
  savedAt?: string | null;
  sections?: Array<{ title?: string; items?: unknown[] }>;
};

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
    title: "Carta del locale",
    body: "Piatti, sezioni, prezzi e note da usare nel servizio ordinario.",
    icon: UtensilsCrossed,
    href: "/admin/menu/import-review?mode=manual&kind=food",
  },
  {
    title: "Carta vini",
    body: "Bottiglie, calici, cantine, annate e prezzi separati dal menu eventi.",
    icon: Wine,
    href: "/admin/menu/import-review?mode=manual&kind=wine",
  },
  {
    title: "Cocktail e bevande",
    body: "Drink, aperitivi, caffetteria, analcolici e listini bar.",
    icon: GlassWater,
    href: "/admin/menu/import-review?mode=manual&kind=cocktail",
  },
];

const QUICK_ACTIONS = [
  {
    title: "Importa una carta",
    body: "Apri la revisione per un file letto da Nora o caricato dal locale.",
    href: "#importa-file",
    icon: FileText,
  },
  {
    title: "Crea a mano",
    body: "Prepara una nuova carta partendo da sezioni e voci vuote.",
    href: "/admin/menu/import-review?mode=manual",
    icon: Plus,
  },
  {
    title: "Stampa o invia",
    body: "Funzioni pronte nella revisione: stampa, invio e bozza locale.",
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
  const [savedDraft, setSavedDraft] = useState<LocalMenuDraft | null>(null);
  const [lastImport, setLastImport] = useState<ImportPayload | null>(null);

  useEffect(() => {
    try {
      const rawDraft = window.localStorage.getItem(DRAFT_STORAGE_KEY);
      const rawImport = window.localStorage.getItem(IMPORT_STORAGE_KEY);
      setSavedDraft(rawDraft ? (JSON.parse(rawDraft) as LocalMenuDraft) : null);
      setLastImport(rawImport ? (JSON.parse(rawImport) as ImportPayload) : null);
    } catch {
      setSavedDraft(null);
      setLastImport(null);
    }
  }, []);

  const draftItemsCount =
    savedDraft?.sections?.reduce(
      (total, section) => total + (Array.isArray(section.items) ? section.items.length : 0),
      0,
    ) ?? 0;
  const importTitle =
    lastImport?.fileName ||
    lastImport?.sourceFile?.originalFileName ||
    lastImport?.candidates?.[0]?.title ||
    "";

  return (
    <main className="min-h-screen bg-[#05070d] px-4 py-6 text-slate-100 md:px-8">
      <div className="mx-auto max-w-7xl">
        <section className="overflow-hidden rounded-3xl border border-white/[0.08] bg-[radial-gradient(circle_at_top_left,rgba(45,212,191,0.16),transparent_34%),linear-gradient(135deg,rgba(15,23,42,0.98),rgba(2,6,23,0.96))] p-6 shadow-[0_30px_120px_rgba(0,0,0,0.35)] md:p-8">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full bg-cyan-300/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-cyan-100 ring-1 ring-cyan-300/18">
                <UtensilsCrossed className="h-3.5 w-3.5" />
                Menu del locale
              </div>
              <h1 className="mt-4 text-3xl font-semibold tracking-tight text-white md:text-5xl">
                Carte e listini
              </h1>
              <p className="mt-4 max-w-3xl text-sm leading-7 text-slate-300 md:text-base">
                Qui tieni separate le carte del locale dai menu eventi: cibo,
                vini, cocktail, bevande, dessert e listini da rivedere.
              </p>
            </div>

            <Link
              href="/admin/menu/import-review?mode=manual"
              className="inline-flex w-fit items-center gap-2 rounded-2xl bg-cyan-300 px-5 py-3 text-sm font-semibold text-slate-950 transition hover:bg-cyan-200"
            >
              <Plus className="h-4 w-4" />
              Nuova carta
            </Link>
          </div>
        </section>

        <section className="mt-6 grid gap-4 lg:grid-cols-3">
          {MENU_TYPES.map((item) => {
            const Icon = item.icon;

            return (
              <Link
                key={item.title}
                href={item.href}
                className="rounded-3xl border border-white/[0.08] bg-white/[0.035] p-5 transition hover:border-cyan-300/25 hover:bg-white/[0.07]"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-cyan-300/10 text-cyan-100 ring-1 ring-cyan-300/18">
                  <Icon className="h-5 w-5" />
                </div>
                <h2 className="mt-4 text-xl font-semibold text-white">
                  {item.title}
                </h2>
                <p className="mt-2 text-sm leading-6 text-slate-400">
                  {item.body}
                </p>
              </Link>
            );
          })}
        </section>

        <section id="importa-file" className="mt-6 scroll-mt-6">
          {restaurantId ? (
            <EventMenuImportUploader restaurantId={restaurantId} />
          ) : (
            <div className="rounded-3xl border border-amber-300/20 bg-amber-300/[0.06] p-5 text-sm leading-6 text-amber-50">
              Seleziona il ristorante prima di caricare una carta o un listino.
            </div>
          )}
        </section>

        <section className="mt-6 grid gap-4 lg:grid-cols-[1fr_360px]">
          <div className="rounded-3xl border border-white/[0.08] bg-white/[0.035] p-5">
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.1em] text-slate-500">
              <ClipboardList className="h-3.5 w-3.5" />
              Libreria carte
            </div>
            {savedDraft ? (
              <div className="mt-4 rounded-2xl border border-white/[0.08] bg-white/[0.045] p-4">
                <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                  <div>
                    <h2 className="text-2xl font-semibold text-white">
                      {savedDraft.name || "Carta in bozza"}
                    </h2>
                    <p className="mt-2 text-sm leading-6 text-slate-400">
                      {savedDraft.season ? `${savedDraft.season} · ` : ""}
                      {draftItemsCount} {draftItemsCount === 1 ? "voce" : "voci"}
                      {savedDraft.sourceFileName ? ` · da ${savedDraft.sourceFileName}` : ""}
                    </p>
                  </div>
                  <Link
                    href="/admin/menu/import-review"
                    className="inline-flex w-fit items-center gap-2 rounded-2xl bg-cyan-300 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-cyan-200"
                  >
                    Apri bozza
                  </Link>
                </div>
              </div>
            ) : (
              <>
                <h2 className="mt-3 text-2xl font-semibold text-white">
                  Nessuna carta salvata nel database
                </h2>
                <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-400">
                  Le carte importate da Nora o caricate qui restano disponibili
                  come bozze di revisione. Il salvataggio definitivo arrivera con
                  le tabelle dedicate al Menu del Locale.
                </p>
              </>
            )}

            {importTitle ? (
              <div className="mt-4 rounded-2xl border border-cyan-300/15 bg-cyan-300/[0.07] p-4">
                <div className="text-sm font-semibold text-cyan-50">
                  Ultimo file letto
                </div>
                <p className="mt-1 text-sm leading-6 text-cyan-100/80">
                  {importTitle}
                </p>
                <Link
                  href="/admin/menu/import-review"
                  className="mt-3 inline-flex items-center gap-2 rounded-xl bg-cyan-300 px-3 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-200"
                >
                  Apri revisione
                </Link>
              </div>
            ) : null}
          </div>

          <aside className="rounded-3xl border border-white/[0.08] bg-white/[0.035] p-5">
            <div className="space-y-3">
              {QUICK_ACTIONS.map((action) => {
                const Icon = action.icon;

                return (
                  <Link
                    key={action.title}
                    href={action.href}
                    className="flex gap-3 rounded-2xl bg-white/[0.045] p-4 ring-1 ring-white/[0.07] transition hover:bg-white/[0.08]"
                  >
                    <Icon className="mt-0.5 h-4 w-4 shrink-0 text-cyan-100" />
                    <span>
                      <span className="block text-sm font-semibold text-white">
                        {action.title}
                      </span>
                      <span className="mt-1 block text-xs leading-5 text-slate-400">
                        {action.body}
                      </span>
                    </span>
                  </Link>
                );
              })}
            </div>

            <div className="mt-5 rounded-2xl border border-cyan-300/15 bg-cyan-300/[0.07] p-4 text-sm leading-6 text-cyan-50">
              <Send className="mb-3 h-4 w-4" />
              Nora portera qui carte vini, cocktail, menu alla carta e listini,
              senza infilarli nella libreria eventi.
            </div>
          </aside>
        </section>
      </div>
    </main>
  );
}
