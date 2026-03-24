"use client";

import Link from "next/link";
import { ArrowRight, Orbit, Radar, ShieldCheck } from "lucide-react";

export default function ServiceStartHeader() {
  return (
    <section className="overflow-hidden rounded-[32px] border border-white/10 bg-[linear-gradient(180deg,rgba(255,255,255,0.06),rgba(255,255,255,0.03))] shadow-[0_30px_120px_rgba(0,0,0,0.35)]">
      <div className="relative p-6 sm:p-8 lg:p-10">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(56,189,248,0.16),transparent_24%),radial-gradient(circle_at_bottom_right,rgba(99,102,241,0.14),transparent_24%)]" />

        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-4xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-cyan-400/20 bg-cyan-500/10 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-cyan-100">
              <Orbit className="h-4 w-4" />
              Director start flow
            </div>

            <h1 className="mt-4 text-3xl font-semibold tracking-tight text-white sm:text-4xl lg:text-[2.8rem]">
              Inizio servizio
            </h1>

            <p className="mt-3 max-w-3xl text-sm leading-6 text-white/72 sm:text-base">
              Qui il direttore legge il quadro iniziale, apre i moduli giusti,
              chiude i controlli reali e conferma l&apos;avvio del turno solo
              quando il locale è davvero pronto.
            </p>

            <div className="mt-5 flex flex-wrap gap-2">
              <div className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-black/20 px-3 py-2 text-xs font-medium text-white/75">
                <Radar className="h-4 w-4 text-cyan-300" />
                Quadro iniziale
              </div>
              <div className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-black/20 px-3 py-2 text-xs font-medium text-white/75">
                <ShieldCheck className="h-4 w-4 text-sky-300" />
                Giro direttivo guidato
              </div>
            </div>
          </div>

          <div className="grid min-w-[260px] grid-cols-1 gap-3 sm:grid-cols-3 lg:w-[390px] lg:grid-cols-1">
            <div className="rounded-2xl border border-sky-400/20 bg-sky-500/10 p-4">
              <div className="text-[11px] uppercase tracking-[0.18em] text-sky-100/70">
                Focus
              </div>
              <div className="mt-1 text-base font-semibold text-white">
                Prima del servizio
              </div>
              <div className="mt-1 text-sm leading-6 text-white/68">
                Ordine, copertura operativa e decisioni rapide prima
                dell&apos;apertura.
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
              <div className="text-[11px] uppercase tracking-[0.18em] text-white/40">
                Metodo
              </div>
              <div className="mt-1 text-base font-semibold text-white">
                Command rail
              </div>
              <div className="mt-1 text-sm leading-6 text-white/68">
                Apri il modulo giusto, chiudi il controllo, torna qui e prosegui
                sul passo successivo.
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
              <div className="text-[11px] uppercase tracking-[0.18em] text-white/40">
                Accesso rapido
              </div>
              <Link
                href="/admin/tables/advanced-page"
                className="mt-1 inline-flex items-center gap-2 text-base font-semibold text-cyan-300 transition hover:text-cyan-200"
              >
                Gestione tavoli
                <ArrowRight className="h-4 w-4" />
              </Link>
              <div className="mt-1 text-sm leading-6 text-white/60">
                Vai subito alla regia tavoli se il punto critico del servizio è
                già lì.
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}