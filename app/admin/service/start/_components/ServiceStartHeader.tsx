"use client";

import Link from "next/link";
import { ArrowRight, Settings2 } from "lucide-react";

export default function ServiceStartHeader() {
  return (
    <section className="overflow-hidden rounded-[28px] border border-white/10 bg-[linear-gradient(180deg,rgba(255,255,255,0.05),rgba(255,255,255,0.025))] shadow-[0_24px_80px_rgba(0,0,0,0.28)]">
      <div className="relative p-5 sm:p-6 lg:p-7">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(56,189,248,0.12),transparent_24%),radial-gradient(circle_at_bottom_right,rgba(99,102,241,0.10),transparent_24%)]" />

        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-cyan-400/20 bg-cyan-500/10 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-cyan-100">
              <Settings2 className="h-4 w-4" />
              Percorso guidato
            </div>

            <h1 className="mt-4 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
              Inizio servizio
            </h1>

            <p className="mt-2 max-w-2xl text-sm leading-6 text-white/68 sm:text-base">
              Poche cose per volta. Controlla il locale, chiudi i punti critici
              e conferma l&apos;avvio solo quando il turno è davvero pronto.
            </p>
          </div>

          <div className="flex shrink-0 flex-col items-start gap-2 lg:items-end">
            <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/40">
              Accesso rapido
            </div>

            <Link
              href="/admin/tables/advanced-page"
              className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm font-medium text-white/80 transition hover:bg-white/10 hover:text-white"
            >
              Gestione tavoli
              <ArrowRight className="h-4 w-4" />
            </Link>

            <div className="max-w-[260px] text-xs leading-5 text-white/45 lg:text-right">
              Usalo solo se il punto critico del servizio è già sui tavoli.
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}