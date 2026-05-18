"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronDown, Search } from "lucide-react";
import type {
  RestaurantMenuDraft,
  RestaurantMenuItem,
} from "@/lib/restaurant-menu/restaurant-menu-normalize";

type AdminMenuItemsLibraryProps = {
  menus: RestaurantMenuDraft[];
  onActivate: (menu: RestaurantMenuDraft) => void;
};

type LibraryEntry = {
  id: string;
  menu: RestaurantMenuDraft;
  sectionTitle: string;
  item: RestaurantMenuItem;
  searchable: string;
  isInfo: boolean;
};

function normalize(value: unknown) {
  return String(value ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function isInformationalSection(title: string) {
  const text = normalize(title);
  return (
    text.includes("impasti") ||
    text.includes("aggiunte") ||
    text.includes("servizio") ||
    text.includes("informazioni") ||
    text.includes("allergeni") ||
    text.includes("condizioni") ||
    text.includes("coperto")
  );
}

function buildEntries(menus: RestaurantMenuDraft[]) {
  const entries: LibraryEntry[] = [];

  for (const menu of menus) {
    for (const section of menu.sections) {
      const sectionTitle = section.title || "Senza sezione";
      const isInfo = isInformationalSection(sectionTitle);

      for (const item of section.items) {
        const name = item.name.trim();
        const note = item.note.trim();
        const price = item.price.trim();
        if (!name && !note && !price) continue;

        entries.push({
          id: `${menu.id || menu.name}:${section.id}:${item.id}`,
          menu,
          sectionTitle,
          item,
          isInfo,
          searchable: normalize(
            [
              menu.name,
              sectionTitle,
              item.name,
              item.note,
              item.price,
              item.allergens.join(" "),
            ].join(" "),
          ),
        });
      }
    }
  }

  return entries;
}

function reviewHref(menu: RestaurantMenuDraft) {
  return `/admin/menu/import-review?saved=1${
    menu.id ? `&menuId=${encodeURIComponent(menu.id)}` : ""
  }`;
}

export function AdminMenuItemsLibrary({
  menus,
  onActivate,
}: AdminMenuItemsLibraryProps) {
  const entries = buildEntries(menus);
  const categories = Array.from(new Set(entries.map((entry) => entry.sectionTitle))).slice(0, 18);
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const normalizedQuery = normalize(query);
  const filtered = entries
    .filter((entry) => (category ? entry.sectionTitle === category : true))
    .filter((entry) => (normalizedQuery ? entry.searchable.includes(normalizedQuery) : true));
  const visible = filtered.slice(0, 24);

  return (
    <section className="mt-5 rounded-3xl border border-stone-800 bg-[#11110f] p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-xs font-bold uppercase tracking-[0.12em] text-stone-500">
            Archivio voci
          </div>
          <h2 className="mt-1 text-xl font-semibold text-stone-50">
            Piatti e informazioni già salvati
          </h2>
          <p className="mt-1 max-w-3xl text-sm leading-6 text-stone-400">
            Una libreria veloce dalle carte del locale. Aprila solo quando devi cercare o riusare una voce.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setIsOpen((value) => !value)}
          className="inline-flex items-center gap-2 rounded-xl bg-[#242421] px-4 py-2.5 text-sm font-semibold text-stone-100 ring-1 ring-stone-700 hover:bg-[#302f2b]"
          aria-expanded={isOpen}
        >
          {entries.length} {entries.length === 1 ? "voce" : "voci"}
          <span className="text-stone-400">{isOpen ? "Chiudi" : "Apri archivio"}</span>
          <ChevronDown className={`h-4 w-4 transition ${isOpen ? "rotate-180" : ""}`} />
        </button>
      </div>

      {!isOpen ? null : (
        <>
      <div className="mt-4 grid gap-3 lg:grid-cols-[minmax(0,1fr)_240px]">
        <label className="flex min-w-0 items-center gap-2 rounded-2xl border border-stone-700 bg-[#1b1b18] px-3 py-2 text-sm text-stone-100">
          <Search className="h-4 w-4 shrink-0 text-stone-500" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Cerca piatto, ingrediente o informazione"
            className="min-w-0 flex-1 bg-transparent py-1 text-sm text-stone-50 placeholder:text-stone-500 outline-none"
          />
        </label>
        <select
          value={category}
          onChange={(event) => setCategory(event.target.value)}
          className="rounded-2xl border border-stone-700 bg-[#1b1b18] px-3 py-3 text-sm font-semibold text-stone-100 outline-none"
        >
          <option value="">Tutte le sezioni</option>
          {categories.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
      </div>

      {visible.length ? (
        <div className="mt-4 grid gap-3 xl:grid-cols-2">
          {visible.map((entry) => {
            const missingPrice = !entry.item.price && !entry.isInfo;
            const missingAllergens = !entry.item.allergens.length && !entry.isInfo;

            return (
              <article
                key={entry.id}
                className="rounded-2xl border border-stone-800 bg-[#1b1b18] p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs font-bold uppercase tracking-[0.12em] text-emerald-200/70">
                      {entry.sectionTitle}
                    </div>
                    <h3 className="mt-1 truncate text-base font-semibold text-stone-50">
                      {entry.item.name || "Voce da completare"}
                    </h3>
                  </div>
                  {entry.item.price ? (
                    <div className="rounded-full bg-stone-950 px-3 py-1 text-sm font-black text-stone-50">
                      {entry.item.price}
                    </div>
                  ) : entry.isInfo ? (
                    <div className="rounded-full bg-sky-200 px-3 py-1 text-xs font-black text-sky-950">
                      Info
                    </div>
                  ) : null}
                </div>

                {entry.item.note ? (
                  <p className="mt-2 line-clamp-2 text-sm leading-6 text-stone-300">
                    {entry.item.note}
                  </p>
                ) : (
                  <p className="mt-2 text-sm leading-6 text-stone-500">Nessuna nota</p>
                )}

                <div className="mt-3 flex flex-wrap gap-2">
                  {entry.item.allergens.slice(0, 5).map((allergen) => (
                    <span
                      key={allergen}
                      className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-bold text-amber-950"
                    >
                      {allergen}
                    </span>
                  ))}
                  {missingPrice ? (
                    <span className="rounded-full bg-amber-300/[0.16] px-2.5 py-1 text-xs font-semibold text-amber-100 ring-1 ring-amber-200/20">
                      Prezzo da controllare
                    </span>
                  ) : null}
                  {missingAllergens ? (
                    <span className="rounded-full bg-stone-700 px-2.5 py-1 text-xs font-semibold text-stone-100">
                      Allergeni da controllare
                    </span>
                  ) : null}
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-3">
                  <p className="min-w-0 truncate text-xs text-stone-500">
                    Da: {entry.menu.name || "Carta del locale"}
                  </p>
                  <Link
                    href={reviewHref(entry.menu)}
                    onClick={() => onActivate(entry.menu)}
                    className="inline-flex rounded-xl bg-[#242421] px-3 py-2 text-sm font-semibold text-stone-100 ring-1 ring-stone-700 hover:bg-[#302f2b]"
                  >
                    Apri carta
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="mt-4 rounded-2xl border border-dashed border-stone-700 bg-[#171714] p-5 text-sm leading-6 text-stone-400">
          {entries.length
            ? "Nessuna voce trovata con questi filtri."
            : "Salva una carta per vedere qui le voci riutilizzabili del locale."}
        </div>
      )}

      {filtered.length > visible.length ? (
        <p className="mt-4 text-sm leading-6 text-stone-400">
          Mostro le prime {visible.length} voci. Usa ricerca o sezione per restringere l'elenco.
        </p>
      ) : null}
        </>
      )}
    </section>
  );
}
