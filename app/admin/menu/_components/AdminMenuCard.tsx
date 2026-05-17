"use client";

import Link from "next/link";
import { AlertTriangle, CheckCircle2, PauseCircle, QrCode, RefreshCw, Send } from "lucide-react";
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

function actionLabel(action: PublicationAction) {
  if (action === "check") return "Controlla";
  if (action === "ready") return "Segna pronta";
  if (action === "publish") return "Pubblica";
  if (action === "pause") return "Sospendi";
  return "Prepara nuovo link";
}

function actionClassName(action: PublicationAction) {
  if (action === "publish") return "bg-emerald-400 px-3 py-2 text-emerald-950 hover:bg-emerald-300";
  if (action === "pause") return "bg-amber-400/12 px-3 py-2 text-amber-100 ring-1 ring-amber-300/25 hover:bg-amber-400/20";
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
    <article className="rounded-2xl border border-stone-800 bg-[#171714] p-4 shadow-sm">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="truncate text-lg font-semibold text-stone-50">{menu.name || "Carta da controllare"}</h3>
            <AdminMenuStatusBadge menu={menu} />
          </div>
          <p className="mt-2 text-sm leading-6 text-stone-400">{meta.join(" · ")}</p>
          {menu.sourceFileName ? <p className="mt-1 truncate text-xs text-stone-500">Da file: {menu.sourceFileName}</p> : null}
        </div>

        <div className="flex shrink-0 flex-wrap gap-2 lg:justify-end">
          <Link href={editHref} onClick={() => onActivate(menu)} className="inline-flex items-center justify-center rounded-lg bg-stone-100 px-4 py-2 text-sm font-semibold text-stone-950 transition hover:bg-white">
            Apri
          </Link>
          <Link href={editHref} onClick={() => onActivate(menu)} className="inline-flex items-center justify-center rounded-lg bg-[#242421] px-4 py-2 text-sm font-semibold text-stone-100 ring-1 ring-stone-700 transition hover:bg-[#302f2b]">
            Modifica
          </Link>
        </div>
      </div>

      {menu.publicationStatus === "published" ? (
        <div className="mt-4 rounded-xl border border-emerald-400/18 bg-emerald-400/[0.07] p-3">
          <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
            <div className="min-w-0">
              <div className="text-sm font-semibold text-emerald-50">Link stabile per QR e stampa</div>
              {stablePath ? <p className="mt-1 break-all text-sm leading-6 text-emerald-100/90">{stablePath}</p> : <p className="mt-1 text-sm leading-6 text-amber-100">Link stabile non pronto: controlla il nome pubblico del locale.</p>}
            </div>
            {stablePath ? (
              <div className="flex flex-wrap gap-2">
                <Link href={stablePath} target="_blank" rel="noreferrer" className="inline-flex items-center rounded-lg bg-emerald-400 px-3 py-2 text-sm font-semibold text-emerald-950 transition hover:bg-emerald-300">Apri</Link>
                <button type="button" onClick={onCopyStableLink} className="inline-flex items-center rounded-lg bg-[#20201d] px-3 py-2 text-sm font-semibold text-stone-100 ring-1 ring-emerald-400/25 transition hover:bg-[#2b2a26]">Copia link stabile</button>
              </div>
            ) : null}
          </div>

          {showQr ? (
            <div className="mt-3 grid gap-3 rounded-xl border border-emerald-400/16 bg-[#10100e] p-3 md:grid-cols-[112px_1fr] md:items-center">
              <div className="mx-auto w-28 rounded-xl bg-white p-2 md:mx-0" aria-label="QR menu" dangerouslySetInnerHTML={{ __html: qrSvg }} />
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-sm font-semibold text-emerald-50"><QrCode className="h-4 w-4" />QR menu</div>
                <p className="mt-1 text-sm leading-6 text-emerald-100/80">Pronto per materiali stampati e cavalletti.</p>
                <p className="mt-1 break-all text-xs leading-5 text-emerald-100/65">{stableUrl}</p>
                <button type="button" onClick={onDownloadStableQr} className="mt-3 inline-flex items-center rounded-lg bg-[#20201d] px-3 py-2 text-sm font-semibold text-stone-100 ring-1 ring-emerald-400/25 transition hover:bg-[#2b2a26]">Scarica QR SVG</button>
              </div>
            </div>
          ) : null}

          {publicPath ? (
            <div className="mt-3 border-t border-emerald-400/14 pt-3 text-xs leading-5 text-emerald-100/70">
              Link secondario: <span className="break-all">{publicPath}</span>
              <button type="button" onClick={() => onCopyPublicLink(menu)} className="ml-2 font-semibold text-emerald-50 underline decoration-emerald-300/40 underline-offset-4 hover:text-white">Copia</button>
            </div>
          ) : null}
        </div>
      ) : menu.publicationStatus === "ready" || menu.publicationStatus === "paused" ? (
        <div className="mt-4 rounded-xl border border-amber-400/18 bg-amber-400/[0.07] p-3 text-sm leading-6 text-amber-50">Pubblica la carta prima di stampare il QR.</div>
      ) : null}

      {menu.publicationBlockers.length ? (
        <div className="mt-3 rounded-xl border border-rose-400/18 bg-rose-400/[0.07] p-3 text-sm leading-6 text-rose-50">
          <div className="mb-1 flex items-center gap-2 font-semibold"><AlertTriangle className="h-4 w-4" />Da sistemare</div>
          <ul className="list-disc space-y-1 pl-5">{menu.publicationBlockers.map((item) => <li key={item}>{item}</li>)}</ul>
        </div>
      ) : null}

      {menu.publicationWarnings.length ? (
        <div className="mt-3 rounded-xl border border-amber-400/18 bg-amber-400/[0.07] p-3 text-sm leading-6 text-amber-50">
          <div className="mb-1 flex items-center gap-2 font-semibold"><AlertTriangle className="h-4 w-4" />Da controllare</div>
          <ul className="list-disc space-y-1 pl-5">{menu.publicationWarnings.map((item) => <li key={item}>{item}</li>)}</ul>
        </div>
      ) : null}

      {!menu.id || archived ? (
        <p className="mt-3 text-xs leading-5 text-stone-500">
          {!menu.id ? "Salva la carta prima di prepararla per i clienti." : "Carta archiviata: resta consultabile, ma non viene proposta ai clienti."}
        </p>
      ) : null}

      {publicationActions.length ? (
        <div className="mt-4 flex flex-wrap gap-2 border-t border-stone-800 pt-4">
          {publicationActions.map((action) => {
            const busyId = `${menu.id}:${action}`;
            const busy = publicationBusyId === busyId;
            const Icon = actionIcon(action);
            return (
              <button key={action} type="button" onClick={() => onRunPublicationAction(menu, action)} disabled={Boolean(publicationBusyId)} className={`inline-flex items-center gap-2 rounded-lg text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 ${actionClassName(action)}`}>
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
