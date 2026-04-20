"use client";

import { Settings2 } from "lucide-react";

export default function ServiceStartHeader() {
  return (
    <section className="border-b border-white/10 pb-4 sm:pb-5">
      <div className="flex min-w-0 flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0 max-w-4xl">
          <div className="inline-flex max-w-full items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-cyan-100/75 sm:text-[11px] sm:tracking-[0.18em]">
            <Settings2 className="h-4 w-4 shrink-0" />
            <span className="truncate">Percorso guidato</span>
          </div>

          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-white sm:text-3xl lg:text-[2.2rem]">
            Inizio servizio
          </h1>

          <p className="mt-2 max-w-3xl text-sm leading-6 text-white/70 sm:text-[15px] lg:text-base">
            Poche cose per volta: leggi il turno, chiudi i punti critici e
            conferma l&apos;avvio solo quando il locale è davvero pronto.
          </p>
        </div>
      </div>
    </section>
  );
}
