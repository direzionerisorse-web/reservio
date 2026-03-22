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
    <section className="overflow-hidden rounded-[32px] border border-white/10 bg-white/[0.04] shadow-[0_30px_120px_rgba(0,0,0,0.35)] print:rounded-none print:border-slate-200 print:bg-white print:shadow-none">
      <div className="relative p-6 sm:p-8 lg:p-10">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(16,185,129,0.16),transparent_24%),radial-gradient(circle_at_bottom_right,rgba(56,189,248,0.14),transparent_24%)] print:hidden" />

        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-200 print:border-slate-300 print:bg-slate-100 print:text-slate-700">
              <ShieldCheck className="h-4 w-4" />
              HACCP V1 • percorso manager
            </div>

            <h1 className="mt-4 text-3xl font-semibold tracking-tight text-white sm:text-4xl print:text-slate-950">
              Pagina unica HACCP del giorno
            </h1>

            <p className="mt-3 max-w-2xl text-sm leading-6 text-white/70 sm:text-base print:text-slate-600">
              Qui il manager non ricompila tutto da zero. Controlla il quadro del giorno,
              verifica cosa è già arrivato dai reparti, chiude le anomalie residue e stampa il riepilogo.
            </p>

            <div className="mt-5 flex flex-wrap gap-2">
              <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-white/75 print:border-slate-300 print:bg-slate-100 print:text-slate-700">
                Reparto-first
              </span>
              <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-white/75 print:border-slate-300 print:bg-slate-100 print:text-slate-700">
                Pagina unica del giorno
              </span>
              <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-white/75 print:border-slate-300 print:bg-slate-100 print:text-slate-700">
                Check finale veloce
              </span>
            </div>
          </div>

          <div className="grid min-w-[260px] grid-cols-1 gap-3 sm:grid-cols-3 lg:w-[420px] lg:grid-cols-1 print:hidden">
            <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
              <div className="text-xs uppercase tracking-wide text-white/45">Data lavoro</div>
              <div className="mt-3">
                <label className="sr-only" htmlFor="haccp-date">
                  Data HACCP
                </label>
                <div className="flex items-center gap-2 rounded-2xl border border-white/10 bg-slate-950 px-3 py-2">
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
                    className="w-full bg-transparent text-sm text-white outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
              <div className="text-xs uppercase tracking-wide text-white/45">Bridge rapido</div>
              <div className="mt-2 flex flex-wrap gap-2">
                <Link
                  href={serviceStartHref}
                  className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-medium text-white/80 transition hover:bg-white/10 hover:text-white"
                >
                  Inizio servizio
                </Link>
                <Link
                  href={serviceEndHref}
                  className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-medium text-white/80 transition hover:bg-white/10 hover:text-white"
                >
                  Fine servizio
                </Link>
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
              <div className="text-xs uppercase tracking-wide text-white/45">Chiusura rapida</div>
              <div className="mt-2 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={onPrintDaySummaryAction}
                  className="inline-flex items-center gap-2 rounded-xl border border-emerald-400/20 bg-emerald-500/10 px-3 py-2 text-xs font-medium text-emerald-100 transition hover:bg-emerald-500/15"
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