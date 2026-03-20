"use client";

import Link from "next/link";
import { ArrowRight, ShieldCheck } from "lucide-react";

type Props = {
  serviceStartHref: string;
  serviceEndHref: string;
};

export default function HaccpServiceBridgeCard({
  serviceStartHref,
  serviceEndHref,
}: Props) {
  return (
    <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-5 shadow-[0_20px_70px_rgba(0,0,0,0.25)] backdrop-blur">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <ShieldCheck className="h-4 w-4 text-emerald-300" />
            Bridge operativo con inizio / fine servizio
          </div>

          <div className="mt-1 max-w-3xl text-sm text-white/65">
            I box HACCP di inizio e fine servizio leggono già dati veri del giorno selezionato:
            checklist apertura, checklist chiusura, temperature registrate, fuori range e azioni
            correttive.
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href={serviceStartHref}
            className="inline-flex items-center gap-2 rounded-2xl border border-emerald-400/20 bg-emerald-500/10 px-4 py-3 text-sm font-semibold text-emerald-100 transition hover:bg-emerald-500/15"
          >
            Vai a Inizio servizio
            <ArrowRight className="h-4 w-4" />
          </Link>

          <Link
            href={serviceEndHref}
            className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm font-medium text-white/80 transition hover:bg-white/10 hover:text-white"
          >
            Vai a Fine servizio
          </Link>
        </div>
      </div>
    </section>
  );
}