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
  if (isArchivedMenu(menu)) return "bg-stone-700/70 text-stone-200 ring-stone-600";
  if (menu.publicationStatus === "published") {
    return "bg-emerald-500/15 text-emerald-100 ring-emerald-400/30";
  }
  if (menu.publicationStatus === "ready") {
    return "bg-sky-500/15 text-sky-100 ring-sky-400/30";
  }
  if (menu.publicationStatus === "paused") {
    return "bg-amber-500/15 text-amber-100 ring-amber-400/30";
  }

  return "bg-stone-800/80 text-stone-200 ring-stone-600";
}

export function AdminMenuStatusBadge({ menu }: { menu: RestaurantMenuDraft }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${adminMenuPublicationTone(
        menu,
      )}`}
    >
      {adminMenuPublicationLabel(menu)}
    </span>
  );
}
