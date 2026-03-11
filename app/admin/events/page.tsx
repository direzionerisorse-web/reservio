"use client";

import Link from "next/link";
import { useMemo } from "react";
import {
  Ticket,
  Mail,
  Calendar,
  Users2,
  ArrowRight,
  Sparkles,
  UtensilsCrossed,
} from "lucide-react";
import { useRestaurantStore } from "@/lib/store";

function chipCls(tone: "ok" | "soon") {
  if (tone === "ok") {
    return "bg-emerald-500/15 text-emerald-200 border-emerald-500/30";
  }
  return "bg-amber-500/15 text-amber-200 border-amber-500/30";
}

function CardInner({
  title,
  desc,
  icon,
  badge,
  badgeTone,
  disabled,
}: {
  title: string;
  desc: string;
  icon: JSX.Element;
  badge?: string;
  badgeTone?: "ok" | "soon";
  disabled?: boolean;
}) {
  return (
    <div
      className={[
        "group rounded-3xl border border-white/10 bg-white/[0.03] p-5 transition shadow-[0_18px_45px_rgba(0,0,0,0.35)]",
        disabled
          ? "opacity-55 cursor-not-allowed"
          : "hover:bg-white/[0.05] cursor-pointer",
      ].join(" ")}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="h-10 w-10 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center">
            {icon}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base font-semibold text-slate-50 truncate">
                {title}
              </h2>
              {badge ? (
                <span
                  className={`text-[11px] px-2 py-0.5 rounded-full border ${chipCls(
                    badgeTone || "soon",
                  )}`}
                >
                  {badge}
                </span>
              ) : null}
            </div>
            <p className="text-sm text-slate-400 mt-1">{desc}</p>
          </div>
        </div>

        <div
          className={[
            "shrink-0 inline-flex items-center gap-2 text-xs",
            disabled
              ? "text-slate-500"
              : "text-slate-400 group-hover:text-slate-200",
          ].join(" ")}
        >
          Apri <ArrowRight className="w-4 h-4" />
        </div>
      </div>

      {disabled ? (
        <div className="mt-3 text-xs text-amber-200/90">
          Seleziona prima il ristorante nelle impostazioni.
        </div>
      ) : null}
    </div>
  );
}

function Card(props: {
  title: string;
  desc: string;
  href: string;
  icon: JSX.Element;
  badge?: string;
  badgeTone?: "ok" | "soon";
  disabled?: boolean;
}) {
  const { href, disabled, ...rest } = props;

  if (disabled) {
    return <CardInner {...rest} disabled />;
  }

  return (
    <Link
      href={href}
      prefetch={false}
      className="block focus:outline-none focus:ring-2 focus:ring-cyan-400/30 rounded-3xl"
      aria-label={props.title}
    >
      <CardInner {...rest} />
    </Link>
  );
}

export default function AdminEventsHubPage() {
  const restaurantId = useRestaurantStore((s: any) => {
    return (s?.restaurantId ||
      s?.restaurant_id ||
      s?.selectedRestaurantId ||
      s?.selectedRestaurant?.id ||
      null) as string | null;
  });

  const rid = useMemo(() => String(restaurantId || "").trim(), [restaurantId]);
  const locked = !rid;

  return (
    <div className="mx-auto max-w-6xl">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex items-start gap-4">
          <div className="h-11 w-11 rounded-2xl bg-gradient-to-br from-cyan-400 via-sky-500 to-violet-500 shadow-lg shadow-cyan-500/30 flex items-center justify-center">
            <Ticket className="w-6 h-6 text-black" />
          </div>
          <div>
            <h1 className="text-2xl md:text-3xl font-black tracking-tight text-slate-50">
              Eventi & Preventivi
            </h1>
            <p className="text-xs md:text-sm text-slate-400 mt-1">
              Tutto in un punto: richieste, conferme, schede evento, menu e
              organizzazione operativa.
            </p>

            {locked ? (
              <p className="mt-2 text-xs text-amber-200/90">
                Per continuare, seleziona prima il ristorante nelle impostazioni.
              </p>
            ) : null}
          </div>
        </div>
      </header>

      <section className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card
          title="Richieste preventivo"
          desc="Gestisci clienti e stati: Da richiamare, In lavorazione, Confermato, Annullato, Chiusa."
          href="/admin/events/inquiries"
          icon={<Mail className="w-5 h-5 text-slate-100" />}
          badge="Operativo"
          badgeTone="ok"
          disabled={locked}
        />

        <Card
          title="Schede evento"
          desc="Agenda operativa eventi, dettaglio scheda, stampa e collegamento al servizio."
          href="/admin/events/manage"
          icon={<Calendar className="w-5 h-5 text-slate-100" />}
          badge="Operativo"
          badgeTone="ok"
          disabled={locked}
        />

        <Card
          title="Partecipazioni & check-in"
          desc="Gestione iscrizioni, presenze, accessi agli eventi e controllo giornata."
          href="/admin/events/bookings"
          icon={<Users2 className="w-5 h-5 text-slate-100" />}
          badge="In arrivo"
          badgeTone="soon"
          disabled={locked}
        />

        <Card
          title="Menu eventi"
          desc="Libreria menu standard, proposte dedicate e base per menu personalizzati."
          href="/admin/events/menus"
          icon={<UtensilsCrossed className="w-5 h-5 text-slate-100" />}
          badge="V1"
          badgeTone="ok"
          disabled={locked}
        />
      </section>

      <section className="mt-8 rounded-3xl border border-white/10 bg-white/[0.03] p-5">
        <div className="flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-slate-400">
          <Sparkles className="w-4 h-4 text-slate-500" />
          Come si usa (2030) e dove andiamo (2050)
        </div>

        <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-2xl border border-white/10 bg-black/10 p-4">
            <div className="text-xs font-semibold text-slate-200">
              Enterprise 2030
            </div>
            <ul className="mt-2 space-y-2 text-sm text-slate-300">
              <li>• Ogni richiesta resta tracciata, con stato chiaro.</li>
              <li>• Le schede evento uniscono cliente, servizio e note.</li>
              <li>• I menu standard accorciano i tempi di risposta al cliente.</li>
            </ul>
          </div>

          <div className="rounded-2xl border border-white/10 bg-black/10 p-4">
            <div className="text-xs font-semibold text-slate-200">
              Director 2050 (visione)
            </div>
            <ul className="mt-2 space-y-2 text-sm text-slate-300">
              <li>• Suggerimenti automatici su caparra, menù e tempi di servizio.</li>
              <li>• Previsioni carico e staffing per eventi in calendario.</li>
              <li>• Menu consigliati in base a pax, tipo evento e storico.</li>
            </ul>
          </div>
        </div>
      </section>

      <div className="mt-6 text-xs text-slate-500">
        Suggerimento: parti da{" "}
        <span className="text-slate-300">Richieste preventivo</span>, porta il
        contatto a una{" "}
        <span className="text-slate-300">Scheda evento operativa</span> e poi
        collega un <span className="text-slate-300">menu evento</span>.
      </div>
    </div>
  );
}