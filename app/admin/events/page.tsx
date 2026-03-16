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
          ? "cursor-not-allowed opacity-55"
          : "cursor-pointer hover:bg-white/[0.05]",
      ].join(" ")}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex items-center gap-3">
          <div
            className={[
              "flex h-10 w-10 items-center justify-center rounded-2xl border",
              featured
                ? "border-cyan-500/20 bg-cyan-500/10"
                : "border-white/10 bg-white/5",
            ].join(" ")}
          >
            {icon}
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="truncate text-base font-semibold text-slate-50">
                {title}
              </h2>

              {badge ? (
                <span
                  className={`rounded-full border px-2 py-0.5 text-[11px] ${chipCls(
                    badgeTone || "soon",
                  )}`}
                >
                  {badge}
                </span>
              ) : null}
            </div>

            <p className="mt-1 text-sm text-slate-400">{desc}</p>
          </div>
        </div>

        <div
          className={[
            "inline-flex shrink-0 items-center gap-2 text-xs",
            disabled
              ? "text-slate-500"
              : "text-slate-400 group-hover:text-slate-200",
          ].join(" ")}
        >
          Apri <ArrowRight className="h-4 w-4" />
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
      className="block rounded-3xl focus:outline-none focus:ring-2 focus:ring-cyan-400/30"
      aria-label={props.title}
    >
      <CardInner {...rest} />
    </Link>
  );
}

function tryClickAssistantTrigger(): boolean {
  if (typeof document === "undefined") return false;

  const selectors = [
    '[data-wepax-assistant-trigger="true"]',
    '[data-assistant-trigger="true"]',
    '[data-testid="assistant-trigger"]',
    '[aria-label="Apri assistente"]',
    '[aria-label="Assistant"]',
    '[aria-label="Apri Assistant"]',
    '[title="Apri assistente"]',
    '[title="Assistant"]',
  ];

  for (const selector of selectors) {
    const node = document.querySelector(selector);
    if (node instanceof HTMLElement) {
      node.click();
      return true;
    }
  }

  return false;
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

  const supportFallbackHref = useMemo(() => {
    const qp = new URLSearchParams();
    qp.set("view", "list");
    qp.set("status", "followup");
    return `/admin/events/manage?${qp.toString()}`;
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

    const clicked = tryClickAssistantTrigger();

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

    window.dispatchEvent(
      new CustomEvent("assistant:open", {
        detail: {
          source: "events-hub",
          pathname: "/admin/events",
          moduleKey: "events",
          pageKey: "events-hub",
        },
      }),
    );

    window.dispatchEvent(
      new CustomEvent("assistant:ask", {
        detail: {
          message: question,
          source: "events-hub",
          pathname: "/admin/events",
          moduleKey: "events",
          pageKey: "events-hub",
        },
      }),
    );

    if (!clicked) {
      window.setTimeout(() => {
        if (typeof window !== "undefined") {
          window.location.href = supportFallbackHref;
        }
      }, 250);
    }
  };

  return (
    <div className="mx-auto max-w-6xl">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex items-start gap-4">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-cyan-400 via-sky-500 to-violet-500 shadow-lg shadow-cyan-500/30">
            <Ticket className="h-6 w-6 text-black" />
          </div>

          <div>
            <h1 className="text-2xl font-black tracking-tight text-slate-50 md:text-3xl">
              Eventi & Preventivi
            </h1>
            <p className="mt-1 max-w-2xl text-xs text-slate-400 md:text-sm">
              Punto unico per richieste cliente, schede evento, menu e organizzazione operativa.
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
            <Plus className="h-4 w-4" />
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
            <FileText className="h-4 w-4" />
            Nuova scheda evento
          </Link>
        </div>
      </header>

      <section className="mt-6 rounded-3xl border border-cyan-500/15 bg-gradient-to-br from-cyan-500/[0.06] via-white/[0.03] to-white/[0.02] p-5">
        <div className="grid gap-4 lg:grid-cols-[1.25fr_0.75fr]">
          <div>
            <div className="text-xs uppercase tracking-[0.18em] text-cyan-200">
              Da dove vuoi partire
            </div>

            <div className="mt-3 grid gap-3 md:grid-cols-2">
              <div className="rounded-2xl border border-white/10 bg-black/10 p-4">
                <div className="text-sm font-semibold text-slate-100">
                  È arrivato un nuovo cliente
                </div>
                <p className="mt-2 text-sm text-slate-400">
                  Parti da <span className="text-slate-200">Nuovo preventivo</span> e
                  apri subito la lavorazione.
                </p>
              </div>

              <div className="rounded-2xl border border-white/10 bg-black/10 p-4">
                <div className="text-sm font-semibold text-slate-100">
                  Devi seguire eventi già aperti
                </div>
                <p className="mt-2 text-sm text-slate-400">
                  Entra in <span className="text-slate-200">Agenda eventi</span> per
                  vedere cosa richiede attenzione.
                </p>
              </div>

              <div className="rounded-2xl border border-white/10 bg-black/10 p-4">
                <div className="text-sm font-semibold text-slate-100">
                  Hai già definito la proposta
                </div>
                <p className="mt-2 text-sm text-slate-400">
                  Vai su <span className="text-slate-200">Menu eventi</span> oppure
                  apri la scheda evento collegata.
                </p>
              </div>

              <div className="rounded-2xl border border-white/10 bg-black/10 p-4">
                <div className="text-sm font-semibold text-slate-100">
                  Vuoi un colpo d’occhio per data
                </div>
                <p className="mt-2 text-sm text-slate-400">
                  Usa <span className="text-slate-200">Calendario eventi</span> per
                  leggere il programma della sala.
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-black/10 p-4">
            <div className="text-xs uppercase tracking-[0.18em] text-slate-400">
              Percorso operativo
            </div>

            <div className="mt-3 space-y-2 text-sm text-slate-300">
              <div className="rounded-2xl border border-white/10 bg-white/[0.03] px-3 py-2">
                1. Richiesta cliente
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/[0.03] px-3 py-2">
                2. Preventivo
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/[0.03] px-3 py-2">
                3. Scheda evento
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/[0.03] px-3 py-2">
                4. Menu evento
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/[0.03] px-3 py-2">
                5. Parte operativa / servizio
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="mt-6">
        <div className="mb-3 text-xs uppercase tracking-[0.18em] text-slate-400">
          Accessi principali
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          <Card
            title="Nuovo preventivo"
            desc="Apri una nuova richiesta cliente e inizia la lavorazione."
            href={newInquiryHref}
            icon={<Plus className="h-5 w-5 text-slate-100" />}
            badge="Subito"
            badgeTone="ok"
            disabled={locked}
            featured
          />

          <Card
            title="Agenda eventi"
            desc="Vedi l’elenco delle schede evento e cosa devi seguire."
            href={agendaHref}
            icon={<LayoutList className="h-5 w-5 text-slate-100" />}
            badge="Principale"
            badgeTone="ok"
            disabled={locked}
            featured
          />

          <Card
            title="Calendario eventi"
            desc="Vista rapida dei prossimi eventi e delle date da tenere d’occhio."
            href={calendarHref}
            icon={<CalendarRange className="h-5 w-5 text-slate-100" />}
            badge="Agenda date"
            badgeTone="ok"
            disabled={locked}
          />

          <Card
            title="Richieste cliente"
            desc="Contatti in ingresso, stato richiesta e primo passaggio operativo."
            href="/admin/events/inquiries"
            icon={<Mail className="h-5 w-5 text-slate-100" />}
            badge="Operativo"
            badgeTone="ok"
            disabled={locked}
          />

          <Card
            title="Menu eventi"
            desc="Menu standard e proposte dedicate da usare come base per l’evento."
            href="/admin/events/menus"
            icon={<UtensilsCrossed className="h-5 w-5 text-slate-100" />}
            badge="V1"
            badgeTone="ok"
            disabled={locked}
          />

          <Card
            title="Presenze / check-in"
            desc="Gestione partecipazioni, accessi e controllo giornata evento."
            href="/admin/events/bookings"
            icon={<Users2 className="h-5 w-5 text-slate-100" />}
            badge="Secondario"
            badgeTone="soon"
            disabled={locked}
          />
        </div>
      </section>

      <section className="mt-6 rounded-3xl border border-cyan-500/15 bg-gradient-to-br from-cyan-500/[0.06] via-white/[0.03] to-white/[0.02] p-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="text-xs uppercase tracking-[0.18em] text-cyan-200">
              Supporto
            </div>
            <p className="mt-1 text-sm text-slate-300">
              Hai un dubbio operativo? Apri supporto oppure entra direttamente nell’agenda eventi.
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
              <LifeBuoy className="h-4 w-4" />
              Chiedi supporto
            </button>

            <Link
              href={locked ? "#" : agendaHref}
              prefetch={false}
              aria-disabled={locked}
              className={[
                "inline-flex items-center gap-2 rounded-2xl border px-4 py-2 text-sm transition",
                locked
                  ? "pointer-events-none cursor-not-allowed border-white/10 bg-white/[0.03] text-slate-500"
                  : "border-violet-500/30 bg-violet-500/10 text-violet-100 hover:bg-violet-500/15",
              ].join(" ")}
            >
              <BookOpen className="h-4 w-4" />
              Apri agenda eventi
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}