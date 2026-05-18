"use client";

import type { RestaurantMenuDraft } from "@/lib/restaurant-menu/restaurant-menu-normalize";

function isArchivedMenu(menu: RestaurantMenuDraft) {
  return menu.status === "archived" || menu.publicationStatus === "archived";
}

export function adminMenuPublicationLabel(menu: RestaurantMenuDraft) {
  if (isArchivedMenu(menu)) return "Archiviata";
  if (menu.publicationStatus === "published") return "Pubblicata";
  if (menu.publicationStatus === "ready") return "Pronta";
  if (menu.publicationStatus === "paused") return "Sospesa";

  return "Bozza";
}

export function adminMenuPublicationTone(menu: RestaurantMenuDraft) {
  if (isArchivedMenu(menu)) return "bg-stone-700 text-stone-100 ring-stone-500";
  if (menu.publicationStatus === "published") return "bg-emerald-300 text-emerald-950 ring-emerald-200";
  if (menu.publicationStatus === "ready") return "bg-sky-300 text-sky-950 ring-sky-200";
  if (menu.publicationStatus === "paused") return "bg-amber-300 text-amber-950 ring-amber-200";

  return "bg-amber-200 text-amber-950 ring-amber-100";
}

export function AdminMenuStatusBadge({ menu }: { menu: RestaurantMenuDraft }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-bold uppercase tracking-[0.08em] ring-1 ${adminMenuPublicationTone(
        menu,
      )}`}
    >
      {adminMenuPublicationLabel(menu)}
    </span>
  );
}
