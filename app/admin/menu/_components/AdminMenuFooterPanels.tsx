"use client";

import Link from "next/link";
import { FileText, Send } from "lucide-react";

type AdminMenuFooterPanelsProps = {
  importTitle: string;
};

export function AdminMenuFooterPanels({ importTitle }: AdminMenuFooterPanelsProps) {
  return (
    <section className="mt-5 grid gap-4 lg:grid-cols-2">
      <article className="rounded-2xl border border-stone-800 bg-[#151512] p-4">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-stone-500">
          <FileText className="h-4 w-4" />
          Ultimo file letto
        </div>
        {importTitle ? (
          <>
            <h2 className="mt-3 truncate text-base font-semibold text-stone-50">{importTitle}</h2>
            <p className="mt-2 text-sm leading-6 text-stone-400">
              Puoi riaprire la revisione e completare la carta quando vuoi.
            </p>
            <Link
              href="/admin/menu/import-review"
              className="mt-4 inline-flex items-center rounded-lg bg-stone-100 px-4 py-2 text-sm font-semibold text-stone-950 hover:bg-white"
            >
              Apri revisione
            </Link>
          </>
        ) : (
          <p className="mt-3 text-sm leading-6 text-stone-400">
            Non vedo file recenti. Importa una carta per iniziare una nuova revisione.
          </p>
        )}
      </article>

      <article className="rounded-2xl border border-stone-800 bg-[#151512] p-4">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-stone-500">
          <Send className="h-4 w-4" />
          Menu eventi
        </div>
        <h2 className="mt-3 text-base font-semibold text-stone-50">Carte separate per preventivi e clienti</h2>
        <p className="mt-2 text-sm leading-6 text-stone-400">
          Preventivi e clienti usano carte separate. Rimangono indipendenti.
        </p>
        <Link
          href="/admin/events/menus"
          className="mt-4 inline-flex items-center rounded-lg bg-[#242421] px-4 py-2 text-sm font-semibold text-stone-100 ring-1 ring-stone-700 hover:bg-[#302f2b]"
        >
          Apri menu eventi
        </Link>
      </article>
    </section>
  );
}
