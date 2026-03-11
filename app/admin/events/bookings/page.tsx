"use client";

import Link from "next/link";
import { ArrowLeft, CalendarCheck2, Users2, Ticket, Sparkles } from "lucide-react";

export default function EventsBookingsComingSoonPage() {
  return (
    <div className="mx-auto max-w-5xl">
      <header className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <Link
            href="/admin/events"
            className="inline-flex items-center gap-2 text-sm text-slate-400 transition hover:text-slate-200"
          >
            <ArrowLeft className="h-4 w-4" />
            Torna a Eventi & Preventivi
          </Link>

          <h1 className="mt-3 text-2xl font-black text-slate-50">
            Partecipazioni & check-in
          </h1>

          <p className="mt-1 text-sm text-slate-400">
            Modulo in preparazione: iscrizioni, presenze, accessi e controllo
            ingresso eventi.
          </p>
        </div>

        <div className="inline-flex items-center gap-2 rounded-2xl border border-amber-500/30 bg-amber-500/15 px-3 py-2 text-sm text-amber-200">
          <Sparkles className="h-4 w-4" />
          In arrivo
        </div>
      </header>

      <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-5">
        <div className="mb-4 text-xs uppercase tracking-[0.18em] text-slate-400">
          Missione del modulo
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <div className="rounded-2xl border border-white/10 bg-black/10 p-4">
            <div className="mb-2 inline-flex items-center gap-2 text-sm font-semibold text-slate-100">
              <Users2 className="h-4 w-4" />
              Partecipazioni
            </div>
            <p className="text-sm text-slate-400">
              Gestione invitati, conferme presenza, elenco partecipanti e stato
              adesione.
            </p>
          </div>

          <div className="rounded-2xl border border-white/10 bg-black/10 p-4">
            <div className="mb-2 inline-flex items-center gap-2 text-sm font-semibold text-slate-100">
              <CalendarCheck2 className="h-4 w-4" />
              Check-in evento
            </div>
            <p className="text-sm text-slate-400">
              Controllo ingressi, presenze effettive, accessi rapidi e vista del
              giorno evento.
            </p>
          </div>

          <div className="rounded-2xl border border-white/10 bg-black/10 p-4">
            <div className="mb-2 inline-flex items-center gap-2 text-sm font-semibold text-slate-100">
              <Ticket className="h-4 w-4" />
              Operatività
            </div>
            <p className="text-sm text-slate-400">
              Collegamento futuro con scheda evento, staff, menu dedicati e
              controllo flusso ospiti.
            </p>
          </div>
        </div>
      </section>

      <section className="mt-6 rounded-3xl border border-white/10 bg-white/[0.03] p-5">
        <div className="mb-3 text-xs uppercase tracking-[0.18em] text-slate-400">
          Roadmap prevista
        </div>

        <ul className="space-y-2 text-sm text-slate-300">
          <li>• Elenco partecipanti collegato all’evento.</li>
          <li>• Stato presenza: atteso, arrivato, assente.</li>
          <li>• Check-in rapido il giorno dell’evento.</li>
          <li>• Collegamento a scheda evento e ordine di servizio.</li>
          <li>• Evoluzione futura Director-ready per carico accessi e presidio sala.</li>
        </ul>
      </section>

      <div className="mt-6 flex flex-wrap gap-3">
        <Link
          href="/admin/events"
          className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.05] px-4 py-2 text-sm text-slate-100 transition hover:bg-white/[0.08]"
        >
          Torna a Eventi & Preventivi
        </Link>

        <Link
          href="/admin/events/manage"
          className="inline-flex items-center gap-2 rounded-2xl border border-cyan-500/30 bg-cyan-500/10 px-4 py-2 text-sm text-cyan-100 transition hover:bg-cyan-500/15"
        >
          Vai a Schede evento
        </Link>
      </div>
    </div>
  );
}