"use client";

import Image from "next/image";
import { Trash2 } from "lucide-react";
import type {
  RestaurantMenuItem,
  RestaurantMenuKind,
} from "@/lib/restaurant-menu/restaurant-menu-normalize";

type MenuImportItemRowProps = {
  item: RestaurantMenuItem;
  kind?: RestaurantMenuKind;
  informational?: boolean;
  allergenLabel: (icon: string) => string;
  onEdit: () => void;
  onRemove: () => void;
};

export function MenuImportItemRow({
  item,
  kind = "food",
  informational = false,
  allergenLabel,
  onEdit,
  onRemove,
}: MenuImportItemRowProps) {
  const hasIssue = !informational && !item.price;
  const isWine = kind === "wine";
  const pairingTag = item.tags.find((tag) => /^abbinamento:/i.test(tag));
  const pairing = pairingTag?.replace(/^abbinamento:\s*/i, "").trim() || "";
  const details = [
    item.producer,
    item.vintage,
    item.region,
    item.note,
    ...item.tags.slice(0, 3),
    ...item.allergens.slice(0, 3).map(allergenLabel),
  ].filter((value, index, list) => {
    if (!value) return false;
    const key = value.toLowerCase().replace(/^abbinamento:\s*/i, "").trim();
    return (
      list.findIndex(
        (item) => item.toLowerCase().replace(/^abbinamento:\s*/i, "").trim() === key,
      ) === index
    );
  });
  const wineDetails = [
    item.producer ? ["Cantina", item.producer] : null,
    item.vintage ? ["Annata", item.vintage] : null,
    item.region ? ["Zona", item.region] : null,
    item.note ? ["Dettagli", item.note] : null,
    pairing ? ["Abbinamento", pairing] : null,
  ].filter((value): value is string[] => Boolean(value && value[1]));

  return (
    <div
      className={[
        "flex min-w-0 flex-wrap items-center gap-3 rounded-xl border p-3 md:flex-nowrap",
        hasIssue ? "border-amber-300/24 bg-amber-300/[0.055]" : "border-stone-800 bg-[#242421]",
      ].join(" ")}
    >
      {item.image ? (
        <Image
          src={item.image}
          alt={item.name}
          width={52}
          height={52}
          unoptimized
          className="h-13 w-13 rounded-lg object-cover"
        />
      ) : null}

      <button type="button" onClick={onEdit} className="min-w-0 flex-1 text-left">
        <span className="block truncate text-sm font-semibold text-stone-50">
          {item.name || "Voce da completare"}
        </span>
        {isWine && wineDetails.length ? (
          <span className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs leading-5 text-stone-400">
            {wineDetails.slice(0, 4).map(([label, value]) => (
              <span key={`${item.id}:${label}`} className="min-w-0">
                <span className="font-semibold text-stone-300">{label}: </span>
                <span>{value}</span>
              </span>
            ))}
          </span>
        ) : (
          <span className="mt-1 block truncate text-xs text-stone-400">
            {details.join(" · ") || "Nessuna nota"}
          </span>
        )}
      </button>

      <div className="flex flex-wrap gap-1.5">
        {item.allergens.slice(0, 3).map((icon) => (
          <span
            key={`${item.id}:${icon}`}
            className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-900"
          >
            {allergenLabel(icon)}
          </span>
        ))}
      </div>

      <div
        className={[
          "whitespace-nowrap rounded-full px-3 py-1 text-sm font-semibold",
          hasIssue
            ? "bg-amber-100 text-amber-950"
            : informational && !item.price
              ? "bg-emerald-300/10 text-emerald-50"
              : "bg-stone-800 text-stone-100",
        ].join(" ")}
      >
        {item.price ? `${item.price} €` : informational ? "Info" : "Prezzo mancante"}
      </div>

      <div className="ml-auto flex shrink-0 gap-2">
        <button
          type="button"
          onClick={onEdit}
          className="rounded-lg bg-[#1b1b18] px-3 py-2 text-sm font-semibold text-stone-100 ring-1 ring-stone-700 hover:bg-[#302f2b]"
        >
          Modifica
        </button>
        <button
          type="button"
          onClick={onRemove}
          className="rounded-lg bg-rose-400/10 px-3 py-2 text-rose-200 ring-1 ring-rose-400/20 hover:bg-rose-400/16"
          aria-label="Rimuovi voce"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
