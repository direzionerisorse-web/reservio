//app/admin/events/page.tsx
"use client";

import Link from "next/link";
import { useMemo } from "react";
import {
  Ticket,
  Mail,
  Users2,
  ArrowRight,
  UtensilsCrossed,
  LifeBuoy,
  BookOpen,
  Plus,
  FileText,
  CalendarRange,
  LayoutList,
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
  featured,
}: {
  title: string;
  desc: string;
  icon: JSX.Element;
  badge?: string;
  badgeTone?: "ok" | "soon";
  disabled?: boolean;
  featured?: boolean;
}) {
  return (
    <div
      className={[
        "group rounded-3xl border p-5 transition shadow-[0_18px_45px_rgba(0,0,0,0.35)]",
        featured
          ? "border-cyan-500/20 bg-gradient-to-br from-cyan-500/[0.07] via-white/[0.03] to-white/[0.02]"
          : "border-white/10 bg-white/[0.03]",
        disabled
          ? "opacity-55 cursor-not-allowed"
          : "hover:bg-white/[0.05] cursor-pointer",
      ].join(" ")}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={[
              "h-10 w-10 rounded-2xl border flex items-center justify-center",
              featured
                ? "bg-cyan-500/10 border-cyan-500/20"
                : "bg-white/5 border-white/10",
            ].join(" ")}
          >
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
  featured?: boolean;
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

  const docsHref = useMemo(() => {
    const qp = new URLSearchParams();
    qp.set("q", "eventi preventivi scheda evento menu evento");
    return `/admin/docs?${qp.toString()}`;
  }, []);

  const newInquiryHref = useMemo(() => {
    return "/admin/events/inquiries?create=1";
  }, []);

  const newSheetHref = useMemo(() => {
    return "/admin/events/manage?create=1";
  }, []);

  const agendaHref = useMemo(() => {
    return "/admin/events/manage";
  }, []);

  const calendarHref = useMemo(() => {
    return "/admin/events/manage?view=calendar";
  }, []);

  const openAssistantForEvents = () => {
    if (locked || typeof window === "undefined") return;

    const question =
      "Aiutami a gestire richieste evento, conferme, schede evento e menu in modo operativo.";

    window.dispatchEvent(
      new CustomEvent("wepax:assistant:open", {
        detail: {
          source: "events-hub",
          pathname: "/admin/events",
          moduleKey: "events",
          pageKey: "events-hub",
        },
      }),
    );

    window.dispatchEvent(
      new CustomEvent("wepax:assistant:ask", {
        detail: {
          message: question,
          source: "events-hub",
          pathname: "/admin/events",
          moduleKey: "events",
          pageKey: "events-hub",
        },
      }),
    );
  };

  return (
    <div className="mx-auto max-w-6xl">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex items-start gap-4">
          <div className="h-11 w-11 rounded-2xl bg-gradient-to-br from-cyan-400 via-sky-500 to-violet-500 shadow-lg shadow-cyan-500/30 flex items-center justify-center">
            <Ticket className="w-6 h-6 text-black" />
          </div>

          <div>
            <h1 className="text-2xl md:text-3xl font-black tracking-tight text-slate-50">
              Eventi & Preventivi
            </h1>
            <p className="text-xs md:text-sm text-slate-400 mt-1">
              Tutto quello che ti serve per seguire richieste, eventi e organizzazione.
            </p>

            {locked ? (
              <p className="mt-2 text-xs text-amber-200/90">
                Per continuare, seleziona prima il ristorante nelle impostazioni.
              </p>
            ) : null}
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href={locked ? "#" : newInquiryHref}
            prefetch={false}
            aria-disabled={locked}
            className={[
              "inline-flex items-center gap-2 rounded-2xl border px-4 py-2 text-sm transition",
              locked
                ? "pointer-events-none cursor-not-allowed border-white/10 bg-white/[0.03] text-slate-500"
                : "border-emerald-500/30 bg-emerald-500/10 text-emerald-100 hover:bg-emerald-500/15",
            ].join(" ")}
          >
            <Plus className="w-4 h-4" />
            Nuovo preventivo
          </Link>

          <Link
            href={locked ? "#" : newSheetHref}
            prefetch={false}
            aria-disabled={locked}
            className={[
              "inline-flex items-center gap-2 rounded-2xl border px-4 py-2 text-sm transition",
              locked
                ? "pointer-events-none cursor-not-allowed border-white/10 bg-white/[0.03] text-slate-500"
                : "border-cyan-500/30 bg-cyan-500/10 text-cyan-100 hover:bg-cyan-500/15",
            ].join(" ")}
          >
            <FileText className="w-4 h-4" />
            Nuova scheda evento
          </Link>
        </div>
      </header>

      <section className="mt-6 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        <Card
          title="Nuovo preventivo"
          desc="Apri una nuova richiesta cliente e inizia la lavorazione."
          href={newInquiryHref}
          icon={<Plus className="w-5 h-5 text-slate-100" />}
          badge="Subito"
          badgeTone="ok"
          disabled={locked}
          featured
        />

        <Card
          title="Agenda eventi"
          desc="Vedi l’elenco delle schede evento e cosa devi seguire."
          href={agendaHref}
          icon={<LayoutList className="w-5 h-5 text-slate-100" />}
          badge="Principale"
          badgeTone="ok"
          disabled={locked}
          featured
        />

        <Card
          title="Calendario eventi"
          desc="Vista rapida dei prossimi eventi e delle date da tenere d’occhio."
          href={calendarHref}
          icon={<CalendarRange className="w-5 h-5 text-slate-100" />}
          badge="Da attivare"
          badgeTone="soon"
          disabled={locked}
        />

        <Card
          title="Richieste cliente"
          desc="Contatti in ingresso, stato richiesta e primo passaggio operativo."
          href="/admin/events/inquiries"
          icon={<Mail className="w-5 h-5 text-slate-100" />}
          badge="Operativo"
          badgeTone="ok"
          disabled={locked}
        />

        <Card
          title="Menu eventi"
          desc="Menu standard e proposte dedicate da usare come base per l’evento."
          href="/admin/events/menus"
          icon={<UtensilsCrossed className="w-5 h-5 text-slate-100" />}
          badge="V1"
          badgeTone="ok"
          disabled={locked}
        />

        <Card
          title="Presenze / check-in"
          desc="Gestione partecipazioni, accessi e controllo giornata evento."
          href="/admin/events/bookings"
          icon={<Users2 className="w-5 h-5 text-slate-100" />}
          badge="In arrivo"
          badgeTone="soon"
          disabled={locked}
        />
      </section>

      <section className="mt-6 rounded-3xl border border-white/10 bg-white/[0.03] p-5">
        <div className="text-xs uppercase tracking-[0.18em] text-slate-400">
          Consigli rapidi
        </div>

        <div className="mt-3 grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="rounded-2xl border border-white/10 bg-black/10 p-4">
            <div className="text-sm font-semibold text-slate-100">
              Se arriva un nuovo cliente
            </div>
            <p className="mt-2 text-sm text-slate-400">
              Parti da <span className="text-slate-200">Nuovo preventivo</span>.
            </p>
          </div>

          <div className="rounded-2xl border border-white/10 bg-black/10 p-4">
            <div className="text-sm font-semibold text-slate-100">
              Se vuoi vedere cosa c’è in programma
            </div>
            <p className="mt-2 text-sm text-slate-400">
              Apri <span className="text-slate-200">Agenda eventi</span>.
            </p>
          </div>

          <div className="rounded-2xl border border-white/10 bg-black/10 p-4">
            <div className="text-sm font-semibold text-slate-100">
              Se l’evento è già definito
            </div>
            <p className="mt-2 text-sm text-slate-400">
              Vai su <span className="text-slate-200">Menu eventi</span> o sulla scheda.
            </p>
          </div>
        </div>
      </section>

      <section className="mt-6 rounded-3xl border border-cyan-500/15 bg-gradient-to-br from-cyan-500/[0.06] via-white/[0.03] to-white/[0.02] p-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="text-xs uppercase tracking-[0.18em] text-cyan-200">
              Supporto
            </div>
            <p className="mt-1 text-sm text-slate-300">
              Hai un dubbio operativo? Apri supporto o consulta la guida rapida.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={openAssistantForEvents}
              disabled={locked}
              className={[
                "inline-flex items-center gap-2 rounded-2xl border px-4 py-2 text-sm transition",
                locked
                  ? "cursor-not-allowed border-white/10 bg-white/[0.03] text-slate-500"
                  : "border-cyan-500/30 bg-cyan-500/10 text-cyan-100 hover:bg-cyan-500/15",
              ].join(" ")}
            >
              <LifeBuoy className="w-4 h-4" />
              Chiedi supporto
            </button>

            <Link
              href={locked ? "#" : docsHref}
              prefetch={false}
              aria-disabled={locked}
              className={[
                "inline-flex items-center gap-2 rounded-2xl border px-4 py-2 text-sm transition",
                locked
                  ? "pointer-events-none cursor-not-allowed border-white/10 bg-white/[0.03] text-slate-500"
                  : "border-violet-500/30 bg-violet-500/10 text-violet-100 hover:bg-violet-500/15",
              ].join(" ")}
            >
              <BookOpen className="w-4 h-4" />
              Apri guida eventi
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}