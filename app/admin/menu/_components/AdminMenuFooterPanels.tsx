"use client";

import Link from "next/link";
import { FileText } from "lucide-react";

type AdminMenuFooterPanelsProps = {
  importTitle: string;
};

export function AdminMenuFooterPanels({ importTitle }: AdminMenuFooterPanelsProps) {
  return (
    <section className="mt-5">
      <article className="rounded-2xl border border-stone-800 bg-[#151512] p-4">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-stone-500">
          <FileText className="h-4 w-4" />
          Ultimo file letto
        </div>
        {importTitle ? (
          <div className="mt-3 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="min-w-0">
              <h2 className="truncate text-base font-semibold text-stone-50">{importTitle}</h2>
              <p className="mt-1 text-sm leading-6 text-stone-400">
                Puoi riaprire la revisione e completare la carta quando vuoi.
              </p>
            </div>
            <Link
              href="/admin/menu/import-review"
              className="inline-flex w-fit items-center rounded-xl bg-[#242421] px-4 py-2 text-sm font-semibold text-stone-100 ring-1 ring-stone-700 hover:bg-[#302f2b]"
            >
              Apri revisione
            </Link>
          </div>
        ) : (
          <p className="mt-3 text-sm leading-6 text-stone-400">
            Non vedo file recenti. Importa una carta per iniziare una nuova revisione.
          </p>
        )}
      </article>
    </section>
  );
}
