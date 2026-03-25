"use client";

import { Settings2 } from "lucide-react";

export default function ServiceStartHeader() {
  return (
    <section className="overflow-hidden rounded-[24px] border border-white/10 bg-[linear-gradient(180deg,rgba(255,255,255,0.05),rgba(255,255,255,0.025))] shadow-[0_24px_80px_rgba(0,0,0,0.28)] sm:rounded-[28px]">
      <div className="relative px-4 py-4 sm:px-5 sm:py-5 lg:px-6 lg:py-6 xl:px-7">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(56,189,248,0.12),transparent_24%),radial-gradient(circle_at_bottom_right,rgba(99,102,241,0.10),transparent_24%)]" />

        <div className="relative flex min-w-0 flex-col gap-4 sm:gap-5">
          <div className="min-w-0 max-w-4xl">
            <div className="inline-flex max-w-full items-center gap-2 rounded-full border border-cyan-400/20 bg-cyan-500/10 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-cyan-100 sm:text-[11px] sm:tracking-[0.18em]">
              <Settings2 className="h-4 w-4 shrink-0" />
              <span className="truncate">Percorso guidato</span>
            </div>

            <h1 className="mt-3 text-2xl font-semibold tracking-tight text-white sm:mt-4 sm:text-3xl lg:text-[2.25rem]">
              Inizio servizio
            </h1>

            <p className="mt-2 max-w-3xl text-sm leading-6 text-white/68 sm:text-[15px] lg:text-base">
              Poche cose per volta. Controlla il locale, chiudi i punti critici
              e conferma l&apos;avvio solo quando il turno è davvero pronto.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}