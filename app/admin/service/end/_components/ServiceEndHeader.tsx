"use client";

import Link from "next/link";
import { ArrowRight, MoonStar } from "lucide-react";

export default function ServiceEndHeader() {
  return (
    <section className="overflow-hidden rounded-[32px] border border-white/10 bg-white/[0.04] shadow-[0_30px_120px_rgba(0,0,0,0.35)]">
      <div className="relative p-6 sm:p-8 lg:p-10">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(168,85,247,0.16),transparent_24%),radial-gradient(circle_at_bottom_right,rgba(59,130,246,0.14),transparent_24%)]" />

        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-violet-400/20 bg-violet-500/10 px-3 py-1.5 text-xs font-semibold text-violet-200">
              <MoonStar className="h-4 w-4" />
              Fine servizio
            </div>

            <h1 className="mt-4 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
              Giro direttivo di chiusura, senza lasciare cose sospese
            </h1>

            <p className="mt-3 max-w-2xl text-sm leading-6 text-white/70 sm:text-base">
              Questa pagina non deve contenere tutto. Deve guidare il direttore
              nel percorso corretto: chiusura locale, lavoro per domani, debrief
              e consegne, HACCP finale e conferma completa di fine servizio.
            </p>
          </div>

          <div className="grid min-w-[260px] grid-cols-1 gap-3 sm:grid-cols-3 lg:w-[360px] lg:grid-cols-1">
            <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
              <div className="text-xs uppercase tracking-wide text-white/45">
                Focus
              </div>
              <div className="mt-1 text-lg font-semibold text-white">
                Dopo il picco
              </div>
              <div className="mt-1 text-sm text-white/60">
                Ordine, memoria utile e preparazione del giorno dopo.
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
              <div className="text-xs uppercase tracking-wide text-white/45">
                Metodo
              </div>
              <div className="mt-1 text-lg font-semibold text-white">
                Una pagina per step
              </div>
              <div className="mt-1 text-sm text-white/60">
                Apri il modulo giusto, chiudi il controllo, torna qui.
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
              <div className="text-xs uppercase tracking-wide text-white/45">
                Link rapido
              </div>
              <Link
                href="/admin/tables/advanced-page"
                className="mt-1 inline-flex items-center gap-2 text-lg font-semibold text-violet-300 transition hover:text-violet-200"
              >
                Gestione tavoli
                <ArrowRight className="h-4 w-4" />
              </Link>
              <div className="mt-1 text-sm text-white/60">
                Per controllare ultimi tavoli attivi e chiusura operativa.
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}