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
  if (menu.publicationStatus === "published") return "border-emerald-300/70 bg-[#0e2118] shadow-emerald-950/20";
  if (menu.publicationStatus === "ready") return "border-sky-400/45 bg-[#0d1b2a]";
  if (menu.publicationStatus === "paused") return "border-amber-400/45 bg-[#261f0e]";
  return "border-stone-800 bg-[#171714]";
}

function primaryActionForMenu(menu: RestaurantMenuDraft): PublicationAction {
  if (menu.publicationStatus === "published") return "check";
  if (menu.publicationStatus === "ready" || menu.publicationStatus === "paused") return "publish";
  return "ready";
}

function primaryActionLabel(menu: RestaurantMenuDraft) {
  if (menu.publicationStatus === "published") return "Controlla pubblicazione";
  if (menu.publicationStatus === "ready" || menu.publicationStatus === "paused") return "Pubblica carta";
  return "Prepara pubblicazione";
}

function statusTitle(menu: RestaurantMenuDraft) {
  if (menu.publicationStatus === "published") return "Pubblicata";
  if (menu.publicationStatus === "ready") return "Pronta per il cliente";
  if (menu.publicationStatus === "paused") return "Sospesa";
  return "Bozza salvata";
}

function statusText(menu: RestaurantMenuDraft) {
  if (menu.publicationStatus === "published") {
    return "I clienti la aprono dal QR e dal link pubblico.";
  }
  if (menu.publicationStatus === "ready") {
    return "Puoi pubblicarla quando vuoi renderla visibile ai clienti.";
  }
  if (menu.publicationStatus === "paused") {
    return "La carta non è visibile: puoi ripubblicarla quando serve.";
  }
  return "Resta interna finché non prepari e pubblichi la carta.";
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
  const addSectionHref = `${editHref}${editHref.includes("?") ? "&" : "?"}addBlock=1`;
  const importMoreHref = `/admin/menu/import-review?mode=manual${menu.id ? `&menuId=${encodeURIComponent(menu.id)}` : ""}&intent=import-more`;
  const meta = [`${itemsCount} ${itemsCount === 1 ? "voce" : "voci"}`, savedAt].filter(Boolean);
  const isPublished = menu.publicationStatus === "published";
  const showQr = isPublished && stablePath && qrSvg;
  const primaryAction = primaryActionForMenu(menu);
  const canRunPrimaryAction = Boolean(menu.id && publicationActions.includes(primaryAction));

  return (
    <article className={`rounded-3xl border p-5 shadow-sm ${cardTone(menu)}`}>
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

          <div
            className={[
              "mt-4 rounded-2xl p-4 ring-1",
              isPublished
                ? "bg-emerald-300/[0.09] ring-emerald-300/25"
                : "bg-black/14 ring-white/8",
            ].join(" ")}
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <div className="text-base font-semibold text-stone-50">
                  {statusTitle(menu)}
                </div>
                <p className="mt-1 text-sm leading-6 text-stone-300">
                  {statusText(menu)}
                </p>
              </div>
              {!isPublished && !archived ? (
                <button
                  type="button"
                  onClick={() => onRunPublicationAction(menu, primaryAction)}
                  disabled={!canRunPrimaryAction || Boolean(publicationBusyId)}
                  className="inline-flex shrink-0 items-center justify-center rounded-xl bg-emerald-300 px-4 py-2.5 text-sm font-bold text-emerald-950 transition hover:bg-emerald-200 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {publicationBusyId ? "Aggiorno..." : primaryActionLabel(menu)}
                </button>
              ) : null}
            </div>
            {isPublished && stablePath ? (
              <div className="mt-3 rounded-xl bg-emerald-950/35 px-3 py-2 text-xs leading-5 text-emerald-100 ring-1 ring-emerald-300/18">
                <span className="font-semibold text-emerald-50">Link del menu pubblico: </span>
                <span className="break-all">{stablePath}</span>
              </div>
            ) : null}
          </div>

          <div className="mt-3 rounded-2xl bg-black/12 px-4 py-3 ring-1 ring-white/8">
            <div className="text-sm font-semibold text-stone-100">Completa la carta</div>
            <p className="mt-1 text-xs leading-5 text-stone-400">
              Usa Aggiungi blocco per inserire una sezione intera dall'archivio, oppure modifica la carta per aggiungere una voce singola.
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
          Aggiungi blocco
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
