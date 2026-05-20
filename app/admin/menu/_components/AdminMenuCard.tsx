"use client";

import Link from "next/link";
import { AlertTriangle, Archive, ExternalLink } from "lucide-react";
import type { RestaurantMenuDraft } from "@/lib/restaurant-menu/restaurant-menu-normalize";
import { AdminMenuStatusBadge } from "./AdminMenuStatusBadge";

type PublicationAction = "check" | "ready" | "publish" | "pause" | "regenerate-token";

type AdminMenuCardProps = {
  menu: RestaurantMenuDraft;
  itemsCount: number;
  savedAt: string;
  stablePath: string;
  publicPath: string;
  qrSvg: string;
  publicationActions: PublicationAction[];
  publicationBusyId: string | null;
  onActivate: (menu: RestaurantMenuDraft) => void;
  onRunPublicationAction: (menu: RestaurantMenuDraft, action: PublicationAction) => void;
  onCopyStableLink: () => void;
  onDownloadStableQr: () => void;
  onCopyPublicLink: (menu: RestaurantMenuDraft) => void;
  onArchive: (menu: RestaurantMenuDraft) => void;
};

function isArchivedMenu(menu: RestaurantMenuDraft) {
  return menu.status === "archived" || menu.publicationStatus === "archived";
}

function cardTone(menu: RestaurantMenuDraft) {
  if (isArchivedMenu(menu)) return "border-stone-700 bg-[#171714]";
  if (menu.publicationStatus === "published") return "border-emerald-400/45 bg-[#0e2118]";
  if (menu.publicationStatus === "ready") return "border-sky-400/45 bg-[#0d1b2a]";
  if (menu.publicationStatus === "paused") return "border-amber-400/45 bg-[#261f0e]";
  return "border-amber-300/35 bg-[#211b0f]";
}

function primaryActionForMenu(menu: RestaurantMenuDraft): PublicationAction {
  if (menu.publicationStatus === "published") return "check";
  if (menu.publicationStatus === "ready" || menu.publicationStatus === "paused") return "publish";
  return "ready";
}

function primaryActionLabel(menu: RestaurantMenuDraft) {
  if (menu.publicationStatus === "published") return "Controlla pubblicazione";
  if (menu.publicationStatus === "ready" || menu.publicationStatus === "paused") return "PUBBLICA CARTA";
  return "PREPARA PUBBLICAZIONE";
}

export function AdminMenuCard({
  menu,
  itemsCount,
  savedAt,
  stablePath,
  publicPath,
  qrSvg,
  publicationActions,
  publicationBusyId,
  onActivate,
  onRunPublicationAction,
  onCopyStableLink,
  onDownloadStableQr,
  onCopyPublicLink,
  onArchive,
}: AdminMenuCardProps) {
  const archived = isArchivedMenu(menu);
  const editHref = `/admin/menu/import-review?saved=1${menu.id ? `&menuId=${encodeURIComponent(menu.id)}` : ""}`;
  const addSectionHref = `${editHref}${editHref.includes("?") ? "&" : "?"}addSection=1`;
  const importMoreHref = `/admin/menu/import-review?mode=manual${menu.id ? `&menuId=${encodeURIComponent(menu.id)}` : ""}&intent=import-more`;
  const meta = [`${itemsCount} ${itemsCount === 1 ? "voce" : "voci"}`, savedAt].filter(Boolean);
  const isPublished = menu.publicationStatus === "published";
  const showQr = isPublished && stablePath && qrSvg;
  const primaryAction = primaryActionForMenu(menu);
  const canRunPrimaryAction = Boolean(menu.id && publicationActions.includes(primaryAction));

  return (
    <article className={`rounded-3xl border p-5 shadow-sm ${cardTone(menu)}`}>
      {!isPublished && !archived ? (
        <div className="mb-4 rounded-2xl border border-amber-200/60 bg-amber-300 px-4 py-3 text-amber-950 shadow-lg shadow-black/20">
          <div className="text-xs font-black uppercase tracking-[0.14em]">Prossimo passaggio</div>
          <div className="mt-1 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm font-semibold">
              {menu.publicationStatus === "ready" || menu.publicationStatus === "paused"
                ? "La carta è pronta: pubblicala per renderla visibile ai clienti."
                : "Prepara la pubblicazione quando hai controllato voci, prezzi e allergeni."}
            </p>
            <button
              type="button"
              onClick={() => onRunPublicationAction(menu, primaryAction)}
              disabled={!canRunPrimaryAction || Boolean(publicationBusyId)}
              className="inline-flex shrink-0 items-center justify-center rounded-xl bg-emerald-700 px-5 py-3 text-sm font-black uppercase tracking-[0.08em] text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {publicationBusyId ? "Aggiorno..." : primaryActionLabel(menu)}
            </button>
          </div>
        </div>
      ) : null}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_136px] xl:items-start">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="truncate text-2xl font-semibold tracking-tight text-stone-50">
              {menu.name || "Carta da controllare"}
            </h3>
            <AdminMenuStatusBadge menu={menu} />
          </div>

          <p className="mt-2 text-sm leading-6 text-stone-300">
            {meta.length ? meta.join(" · ") : "Carta del locale"}
          </p>

          <div className="mt-4 rounded-2xl bg-black/18 p-4 ring-1 ring-white/8">
            <div className="text-base font-semibold text-stone-50">
              {isPublished ? "Questo menu è pubblico" : "Non è ancora visibile ai clienti"}
            </div>
            <p className="mt-1 text-sm leading-6 text-stone-300">
              {isPublished
                ? "I clienti lo aprono dal QR del locale."
                : "Completa la carta e usa il pulsante grande in alto per pubblicarla quando è pronta."}
            </p>
            {isPublished && stablePath ? (
              <div className="mt-3 rounded-xl bg-emerald-950/35 px-3 py-2 text-xs leading-5 text-emerald-100 ring-1 ring-emerald-300/18">
                <span className="font-semibold text-emerald-50">Link del menu pubblico: </span>
                <span className="break-all">{stablePath}</span>
              </div>
            ) : null}
          </div>

          <div className="mt-3 rounded-2xl bg-indigo-300/[0.08] p-4 ring-1 ring-indigo-300/20">
            <div className="text-base font-semibold text-indigo-50">Costruisci questa carta</div>
            <p className="mt-1 text-sm leading-6 text-indigo-50/80">
              Aggiungi altre sezioni alla stessa carta: pizze, cocktail, menu del giorno, vini o degustazione.
            </p>
            <p className="mt-2 text-xs leading-5 text-indigo-100/70">
              Dopo l’import potrai controllare le sezioni e sistemarle nella carta.
            </p>
          </div>

          {menu.sourceFileName ? (
            <p className="mt-3 truncate text-xs text-stone-500">Da file: {menu.sourceFileName}</p>
          ) : null}
        </div>

        {showQr ? (
          <div className="w-full max-w-[136px] overflow-hidden rounded-2xl bg-white p-2 shadow-sm xl:justify-self-end" aria-label="QR menu">
            <div className="mx-auto h-[120px] w-[120px] overflow-hidden [&_svg]:!h-full [&_svg]:!w-full" dangerouslySetInnerHTML={{ __html: qrSvg }} />
          </div>
        ) : (
          <div className="hidden rounded-2xl border border-dashed border-white/12 p-4 text-center text-xs text-stone-400 xl:block">
            QR dopo la pubblicazione
          </div>
        )}
      </div>

      {menu.publicationBlockers.length ? (
        <div className="mt-4 rounded-2xl border border-rose-400/24 bg-rose-400/[0.08] p-3 text-sm leading-6 text-rose-50">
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
        <div className="mt-4 rounded-2xl border border-amber-300/24 bg-amber-300/[0.08] p-3 text-sm leading-6 text-amber-50">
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

      {!menu.id || archived ? (
        <p className="mt-4 text-xs leading-5 text-stone-400">
          {!menu.id
            ? "Salva la carta prima di prepararla per i clienti."
            : "Carta archiviata: resta consultabile, ma non viene proposta ai clienti."}
        </p>
      ) : null}

      <div className="mt-5 flex flex-wrap gap-2 border-t border-white/10 pt-4">
        <Link
          href={editHref}
          onClick={() => onActivate(menu)}
          className="inline-flex items-center justify-center rounded-xl bg-indigo-300 px-4 py-2.5 text-sm font-bold text-indigo-950 transition hover:bg-indigo-200"
        >
          Modifica carta
        </Link>

        <Link
          href={addSectionHref}
          onClick={() => onActivate(menu)}
          className="inline-flex items-center justify-center rounded-xl bg-sky-300 px-4 py-2.5 text-sm font-bold text-sky-950 transition hover:bg-sky-200"
        >
          Aggiungi sezione
        </Link>

        <Link
          href={importMoreHref}
          onClick={() => onActivate(menu)}
          className="inline-flex items-center justify-center rounded-xl bg-[#202a44] px-4 py-2.5 text-sm font-semibold text-indigo-50 ring-1 ring-indigo-300/25 transition hover:bg-[#263553]"
        >
          Importa altre voci
        </Link>

        {isPublished && stablePath ? (
          <Link
            href={stablePath}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-300 px-4 py-2.5 text-sm font-bold text-emerald-950 transition hover:bg-emerald-200"
          >
            Apri menu pubblico
            <ExternalLink className="h-4 w-4" />
          </Link>
        ) : null}

        {isPublished && stablePath ? (
          <button
            type="button"
            onClick={onCopyStableLink}
            className="inline-flex items-center rounded-xl bg-[#193326] px-4 py-2.5 text-sm font-semibold text-emerald-50 ring-1 ring-emerald-300/25 transition hover:bg-[#234431]"
          >
            Copia link
          </button>
        ) : null}

        {isPublished && stablePath ? (
          <button
            type="button"
            onClick={onDownloadStableQr}
            className="inline-flex items-center rounded-xl bg-[#193326] px-4 py-2.5 text-sm font-semibold text-emerald-50 ring-1 ring-emerald-300/25 transition hover:bg-[#234431]"
          >
            Scarica QR
          </button>
        ) : null}

        {publicPath && isPublished ? (
          <button
            type="button"
            onClick={() => onCopyPublicLink(menu)}
            className="inline-flex items-center rounded-xl bg-black/18 px-4 py-2.5 text-sm font-semibold text-stone-200 ring-1 ring-white/10 transition hover:bg-black/28"
          >
            Altre opzioni
          </button>
        ) : null}

        {menu.id && !archived ? (
          <button
            type="button"
            onClick={() => onArchive(menu)}
            className="inline-flex items-center gap-2 rounded-xl bg-rose-400/10 px-4 py-2.5 text-sm font-semibold text-rose-100 ring-1 ring-rose-400/20 transition hover:bg-rose-400/16"
          >
            <Archive className="h-4 w-4" />
            Archivia carta
          </button>
        ) : null}
      </div>
    </article>
  );
}
