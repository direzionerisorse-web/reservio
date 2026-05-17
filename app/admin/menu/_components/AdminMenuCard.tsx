"use client";

import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  MoreHorizontal,
  PauseCircle,
  QrCode,
  RefreshCw,
  Send,
} from "lucide-react";
import type { RestaurantMenuDraft } from "@/lib/restaurant-menu/restaurant-menu-normalize";
import { AdminMenuStatusBadge } from "./AdminMenuStatusBadge";

type PublicationAction = "check" | "ready" | "publish" | "pause" | "regenerate-token";

type AdminMenuCardProps = {
  menu: RestaurantMenuDraft;
  itemsCount: number;
  savedAt: string;
  stablePath: string;
  stableUrl: string;
  publicPath: string;
  qrSvg: string;
  publicationActions: PublicationAction[];
  publicationBusyId: string | null;
  onActivate: (menu: RestaurantMenuDraft) => void;
  onRunPublicationAction: (menu: RestaurantMenuDraft, action: PublicationAction) => void;
  onCopyStableLink: () => void;
  onDownloadStableQr: () => void;
  onCopyPublicLink: (menu: RestaurantMenuDraft) => void;
};

function isArchivedMenu(menu: RestaurantMenuDraft) {
  return menu.status === "archived" || menu.publicationStatus === "archived";
}

function cardTone(menu: RestaurantMenuDraft) {
  if (isArchivedMenu(menu)) return "border-stone-700 bg-[#151512]";
  if (menu.publicationStatus === "published") return "border-emerald-400/35 bg-emerald-400/[0.055]";
  if (menu.publicationStatus === "ready") return "border-sky-400/35 bg-sky-400/[0.055]";
  if (menu.publicationStatus === "paused") return "border-amber-400/35 bg-amber-400/[0.055]";
  return "border-amber-300/24 bg-[#171714]";
}

function actionLabel(action: PublicationAction) {
  if (action === "check") return "Controlla";
  if (action === "ready") return "Carta pronta";
  if (action === "publish") return "Pubblica carta";
  if (action === "pause") return "Sospendi";
  return "Prepara nuovo link";
}

function actionClassName(action: PublicationAction) {
  if (action === "publish") {
    return "bg-emerald-400 px-3 py-2 text-emerald-950 hover:bg-emerald-300";
  }
  if (action === "ready") {
    return "bg-sky-400 px-3 py-2 text-sky-950 hover:bg-sky-300";
  }
  if (action === "pause") {
    return "bg-amber-400/14 px-3 py-2 text-amber-100 ring-1 ring-amber-300/30 hover:bg-amber-400/24";
  }
  return "bg-[#20201d] px-3 py-2 text-stone-100 ring-1 ring-stone-700 hover:bg-[#2b2a26]";
}

function actionIcon(action: PublicationAction) {
  if (action === "check") return CheckCircle2;
  if (action === "pause") return PauseCircle;
  if (action === "regenerate-token") return RefreshCw;
  return Send;
}

export function AdminMenuCard({
  menu,
  itemsCount,
  savedAt,
  stablePath,
  stableUrl,
  publicPath,
  qrSvg,
  publicationActions,
  publicationBusyId,
  onActivate,
  onRunPublicationAction,
  onCopyStableLink,
  onDownloadStableQr,
  onCopyPublicLink,
}: AdminMenuCardProps) {
  const archived = isArchivedMenu(menu);
  const editHref = `/admin/menu/import-review?saved=1${menu.id ? `&menuId=${encodeURIComponent(menu.id)}` : ""}`;
  const meta = ["Carta del locale", menu.season, `${itemsCount} ${itemsCount === 1 ? "voce" : "voci"}`, savedAt].filter(Boolean);
  const showQr = menu.publicationStatus === "published" && stablePath && qrSvg;

  return (
    <article className={`rounded-3xl border p-4 shadow-sm ${cardTone(menu)}`}>
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="truncate text-xl font-semibold text-stone-50">
              {menu.name || "Carta da controllare"}
            </h3>
            <AdminMenuStatusBadge menu={menu} />
          </div>
          <p className="mt-2 text-sm leading-6 text-stone-300">{meta.join(" · ")}</p>
          {menu.sourceFileName ? (
            <p className="mt-1 truncate text-xs text-stone-500">Da file: {menu.sourceFileName}</p>
          ) : null}
        </div>

        <div className="flex shrink-0 flex-wrap gap-2 lg:justify-end">
          <Link
            href={editHref}
            onClick={() => onActivate(menu)}
            className="inline-flex items-center justify-center rounded-xl bg-indigo-400 px-4 py-2 text-sm font-semibold text-indigo-950 transition hover:bg-indigo-300"
          >
            Apri
          </Link>
          <Link
            href={editHref}
            onClick={() => onActivate(menu)}
            className="inline-flex items-center justify-center rounded-xl bg-[#242421] px-4 py-2 text-sm font-semibold text-stone-100 ring-1 ring-stone-700 transition hover:bg-[#302f2b]"
          >
            Modifica carta
          </Link>
          <button
            type="button"
            className="inline-flex items-center justify-center rounded-xl bg-[#242421] px-3 py-2 text-sm font-semibold text-stone-100 ring-1 ring-stone-700 transition hover:bg-[#302f2b]"
            aria-label="Altre azioni"
          >
            <MoreHorizontal className="h-4 w-4" />
          </button>
        </div>
      </div>

      {menu.publicationStatus === "published" ? (
        <div className="mt-4 rounded-2xl border border-emerald-300/24 bg-[#0f1c15] p-3">
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_150px] lg:items-start">
            <div className="min-w-0">
              <div className="inline-flex rounded-full bg-emerald-300 px-3 py-1 text-xs font-bold text-emerald-950">
                Questo menu è pubblico
              </div>
              <p className="mt-3 text-sm leading-6 text-emerald-50">
                I clienti lo aprono dal QR del locale.
              </p>
              {stablePath ? (
                <p className="mt-2 break-all rounded-xl bg-emerald-950/40 px-3 py-2 text-xs leading-5 text-emerald-100/90 ring-1 ring-emerald-300/18">
                  {stablePath}
                </p>
              ) : (
                <p className="mt-2 rounded-xl bg-amber-400/12 px-3 py-2 text-sm leading-6 text-amber-100 ring-1 ring-amber-300/20">
                  Link stabile non pronto: controlla il nome pubblico del locale.
                </p>
              )}
              {stablePath ? (
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={onCopyStableLink}
                    className="inline-flex items-center rounded-xl bg-emerald-300 px-3 py-2 text-sm font-semibold text-emerald-950 transition hover:bg-emerald-200"
                  >
                    Copia link
                  </button>
                  <button
                    type="button"
                    onClick={onDownloadStableQr}
                    className="inline-flex items-center rounded-xl bg-[#162a1f] px-3 py-2 text-sm font-semibold text-emerald-50 ring-1 ring-emerald-300/25 transition hover:bg-[#1e3528]"
                  >
                    Scarica QR
                  </button>
                  <Link
                    href={stablePath}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 rounded-xl bg-[#162a1f] px-3 py-2 text-sm font-semibold text-emerald-50 ring-1 ring-emerald-300/25 transition hover:bg-[#1e3528]"
                  >
                    Apri menu pubblico
                    <ExternalLink className="h-4 w-4" />
                  </Link>
                </div>
              ) : null}
            </div>

            {showQr ? (
              <div className="rounded-2xl bg-white p-2 shadow-sm" aria-label="QR menu">
                <div className="mx-auto max-w-[136px]" dangerouslySetInnerHTML={{ __html: qrSvg }} />
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-emerald-300/24 p-4 text-center text-sm text-emerald-100/75">
                QR non pronto
              </div>
            )}
          </div>

          {publicPath ? (
            <div className="mt-3 border-t border-emerald-300/14 pt-3 text-xs leading-5 text-emerald-100/65">
              Link di servizio: <span className="break-all">{publicPath}</span>
              <button
                type="button"
                onClick={() => onCopyPublicLink(menu)}
                className="ml-2 font-semibold text-emerald-50 underline decoration-emerald-300/40 underline-offset-4 hover:text-white"
              >
                Copia
              </button>
            </div>
          ) : null}
        </div>
      ) : menu.publicationStatus === "ready" || menu.publicationStatus === "paused" ? (
        <div className="mt-4 rounded-2xl border border-amber-300/24 bg-amber-400/[0.08] p-3 text-sm leading-6 text-amber-50">
          Pubblica la carta quando vuoi renderla visibile ai clienti.
        </div>
      ) : (
        <div className="mt-4 rounded-2xl border border-amber-300/18 bg-amber-300/[0.055] p-3 text-sm leading-6 text-amber-50">
          Questa carta è ancora in bozza. Completa voci e prezzi, poi salvala.
        </div>
      )}

      {menu.publicationBlockers.length ? (
        <div className="mt-3 rounded-2xl border border-rose-400/24 bg-rose-400/[0.08] p-3 text-sm leading-6 text-rose-50">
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
        <div className="mt-3 rounded-2xl border border-amber-400/24 bg-amber-400/[0.08] p-3 text-sm leading-6 text-amber-50">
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
        <p className="mt-3 text-xs leading-5 text-stone-500">
          {!menu.id
            ? "Salva la carta prima di prepararla per i clienti."
            : "Carta archiviata: resta consultabile, ma non viene proposta ai clienti."}
        </p>
      ) : null}

      {publicationActions.length ? (
        <div className="mt-4 flex flex-wrap gap-2 border-t border-stone-800 pt-4">
          {publicationActions.map((action) => {
            const busyId = `${menu.id}:${action}`;
            const busy = publicationBusyId === busyId;
            const Icon = actionIcon(action);
            return (
              <button
                key={action}
                type="button"
                onClick={() => onRunPublicationAction(menu, action)}
                disabled={Boolean(publicationBusyId)}
                className={`inline-flex items-center gap-2 rounded-xl text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 ${actionClassName(
                  action,
                )}`}
              >
                <Icon className={`h-4 w-4 ${busy ? "animate-spin" : ""}`} />
                {busy ? "Aggiorno..." : actionLabel(action)}
              </button>
            );
          })}
        </div>
      ) : null}
    </article>
  );
}
