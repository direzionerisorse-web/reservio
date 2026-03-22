"use client";

import Link from "next/link";
import { CalendarDays, Printer, ShieldCheck } from "lucide-react";

type Props = {
  selectedDate: string;
  onSelectedDateChangeAction: (value: string) => void;
  getRomeISODateAction: () => string;
  isValidISODateAction: (value: string | null | undefined) => value is string;
  serviceStartHref: string;
  serviceEndHref: string;
  onPrintDaySummaryAction: () => void;
};

export default function HaccpManagerHeroHeader({
  selectedDate,
  onSelectedDateChangeAction,
  getRomeISODateAction,
  isValidISODateAction,
  serviceStartHref,
  serviceEndHref,
  onPrintDaySummaryAction,
}: Props) {
  return (
    <section className="overflow-hidden rounded-[30px] border border-white/10 bg-[linear-gradient(180deg,rgba(255,255,255,0.045),rgba(255,255,255,0.025))] shadow-[0_24px_90px_rgba(0,0,0,0.28)] ring-1 ring-white/10 print:rounded-none print:border-slate-200 print:bg-white print:shadow-none print:ring-0">
      <div className="relative p-4 sm:p-5 lg:p-6">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(16,185,129,0.16),transparent_24%),radial-gradient(circle_at_top_right,rgba(56,189,248,0.12),transparent_22%),linear-gradient(180deg,rgba(255,255,255,0.02),transparent)] print:hidden" />
        <div className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-[radial-gradient(circle_at_top,rgba(255,255,255,0.06),transparent_72%)] print:hidden" />

        <div className="relative grid grid-cols-1 gap-4 2xl:grid-cols-[minmax(0,1fr)_340px] 2xl:items-start">
          <div className="min-w-0 rounded-[24px] border border-white/8 bg-black/10 p-4 backdrop-blur-sm print:border-slate-200 print:bg-white sm:p-5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-500/10 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-emerald-200 print:border-slate-300 print:bg-slate-100 print:text-slate-700">
                <ShieldCheck className="h-4 w-4" />
                HACCP • percorso manager
              </span>

              <span className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-[11px] font-medium uppercase tracking-[0.14em] text-white/70 print:border-slate-300 print:bg-white print:text-slate-600">
                Pagina del giorno
              </span>
            </div>

            <h1 className="mt-3 text-2xl font-semibold tracking-tight text-white sm:text-3xl print:text-slate-950">
              Pagina unica HACCP del giorno
            </h1>

            <p className="mt-2 max-w-4xl text-sm leading-6 text-white/66 print:text-slate-600">
              Il manager controlla il quadro del giorno, vede subito cosa è già arrivato dai
              reparti, chiude le anomalie residue e completa il riepilogo operativo.
            </p>

            <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-3">
              <div className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 print:border-slate-300 print:bg-slate-50">
                <div className="text-[10px] uppercase tracking-[0.16em] text-white/40 print:text-slate-500">
                  Metodo
                </div>
                <div className="mt-1 text-sm font-semibold text-white print:text-slate-900">
                  Reparto-first
                </div>
              </div>

              <div className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 print:border-slate-300 print:bg-slate-50">
                <div className="text-[10px] uppercase tracking-[0.16em] text-white/40 print:text-slate-500">
                  Vista
                </div>
                <div className="mt-1 text-sm font-semibold text-white print:text-slate-900">
                  Quadro unico del giorno
                </div>
              </div>

              <div className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 print:border-slate-300 print:bg-slate-50">
                <div className="text-[10px] uppercase tracking-[0.16em] text-white/40 print:text-slate-500">
                  Obiettivo
                </div>
                <div className="mt-1 text-sm font-semibold text-white print:text-slate-900">
                  Chiusura rapida e pulita
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 print:hidden md:grid-cols-3 2xl:grid-cols-1">
            <div className="rounded-[22px] border border-white/10 bg-black/20 p-4 shadow-[0_16px_44px_rgba(0,0,0,0.18)]">
              <div className="mb-2 flex items-center justify-between gap-3">
                <div>
                  <div className="text-[10px] uppercase tracking-[0.16em] text-white/40">
                    Data lavoro
                  </div>
                  <div className="mt-1 text-sm font-semibold text-white">Giornata HACCP</div>
                </div>

                <span className="rounded-full border border-emerald-400/20 bg-emerald-500/10 px-2.5 py-1 text-[10px] font-medium text-emerald-200">
                  Attiva
                </span>
              </div>

              <label className="sr-only" htmlFor="haccp-date">
                Data HACCP
              </label>

              <div className="flex items-center gap-2 rounded-2xl border border-white/10 bg-slate-950/90 px-3 py-2.5">
                <CalendarDays className="h-4 w-4 text-emerald-300" />
                <input
                  id="haccp-date"
                  type="date"
                  value={selectedDate}
                  onChange={(e) =>
                    onSelectedDateChangeAction(
                      isValidISODateAction(e.target.value)
                        ? e.target.value
                        : getRomeISODateAction(),
                    )
                  }
                  className="w-full bg-transparent text-sm font-medium text-white outline-none"
                />
              </div>
            </div>

            <div className="rounded-[22px] border border-white/10 bg-black/20 p-4 shadow-[0_16px_44px_rgba(0,0,0,0.18)]">
              <div className="text-[10px] uppercase tracking-[0.16em] text-white/40">
                Bridge operativo
              </div>
              <div className="mt-1 text-sm font-semibold text-white">
                Passaggio rapido con il servizio
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2">
                <Link
                  href={serviceStartHref}
                  className="inline-flex items-center justify-center rounded-2xl border border-white/10 bg-white/[0.05] px-3 py-2.5 text-xs font-medium text-white/82 transition hover:border-white/15 hover:bg-white/[0.09] hover:text-white"
                >
                  Inizio servizio
                </Link>

                <Link
                  href={serviceEndHref}
                  className="inline-flex items-center justify-center rounded-2xl border border-white/10 bg-white/[0.05] px-3 py-2.5 text-xs font-medium text-white/82 transition hover:border-white/15 hover:bg-white/[0.09] hover:text-white"
                >
                  Fine servizio
                </Link>
              </div>
            </div>

            <div className="rounded-[22px] border border-white/10 bg-black/20 p-4 shadow-[0_16px_44px_rgba(0,0,0,0.18)]">
              <div className="text-[10px] uppercase tracking-[0.16em] text-white/40">
                Chiusura del giorno
              </div>
              <div className="mt-1 text-sm font-semibold text-white">Riepilogo e stampa</div>

              <div className="mt-3">
                <button
                  type="button"
                  onClick={onPrintDaySummaryAction}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-emerald-400/20 bg-emerald-500/12 px-3 py-2.5 text-xs font-semibold text-emerald-100 transition hover:bg-emerald-500/18"
                >
                  <Printer className="h-4 w-4" />
                  Stampa giorno
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}