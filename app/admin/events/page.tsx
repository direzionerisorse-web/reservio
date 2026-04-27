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
  Plus,
  FileText,
  CalendarRange,
  LayoutList,
  PhoneCall,
  ClipboardList,
  Clock3,
  Sparkles,
} from "lucide-react";
import { useRestaurantStore } from "@/lib/store";

function chipCls(tone: "primary" | "soft" | "warm") {
  if (tone === "primary") {
    return "bg-cyan-400/12 text-cyan-100 ring-cyan-300/20";
  }

  if (tone === "warm") {
    return "bg-amber-300/12 text-amber-100 ring-amber-300/20";
  }

  return "bg-white/[0.06] text-slate-200 ring-white/10";
}

function MainActionCard({
  title,
  eyebrow,
  desc,
  href,
  icon,
  tone,
  disabled,
  primary,
}: {
  title: string;
  eyebrow: string;
  desc: string;
  href: string;
  icon: JSX.Element;
  tone: "cyan" | "amber" | "emerald";
  disabled?: boolean;
  primary?: boolean;
}) {
  const toneCls =
    tone === "cyan"
      ? "from-cyan-300/[0.16] via-cyan-300/[0.045] to-transparent ring-cyan-300/18"
      : tone === "amber"
        ? "from-amber-300/[0.15] via-amber-300/[0.04] to-transparent ring-amber-300/18"
        : "from-emerald-300/[0.2] via-emerald-300/[0.055] to-transparent ring-emerald-300/20";

  const iconCls =
    tone === "cyan"
      ? "bg-cyan-300/12 text-cyan-100"
      : tone === "amber"
        ? "bg-amber-300/12 text-amber-100"
        : "bg-emerald-300/12 text-emerald-100";

  const content = (
    <div
      className={[
        "group relative overflow-hidden rounded-[2rem] bg-slate-950/62 p-5 shadow-[0_18px_54px_rgba(0,0,0,0.22)] ring-1 transition",
        primary ? "min-h-[230px]" : "min-h-[205px]",
        toneCls,
        disabled
          ? "cursor-not-allowed opacity-55"
          : "cursor-pointer hover:-translate-y-0.5 hover:bg-slate-950/78 hover:shadow-[0_24px_72px_rgba(0,0,0,0.3)]",
      ].join(" ")}
    >
      <div className={`pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b ${toneCls}`} />

      <div className="relative flex h-full flex-col justify-between gap-7">
        <div>
          <div className="flex items-start justify-between gap-4">
            <div
              className={`flex ${
                primary ? "h-13 w-13" : "h-12 w-12"
              } items-center justify-center rounded-2xl ${iconCls}`}
            >
              {icon}
            </div>

            <div
              className={[
                "inline-flex items-center gap-2 rounded-full px-3 py-1 text-[11px] font-black uppercase tracking-[0.16em] ring-1",
                tone === "amber"
                  ? chipCls("warm")
                  : tone === "cyan"
                    ? chipCls("primary")
                    : chipCls("soft"),
              ].join(" ")}
            >
              {eyebrow}
            </div>
          </div>

          <h2
            className={[
              "mt-5 font-black tracking-tight text-slate-50",
              primary ? "text-3xl" : "text-2xl",
            ].join(" ")}
          >
            {title}
          </h2>

          <p
            className={[
              "mt-2 max-w-sm leading-6 text-slate-300",
              primary ? "text-[15px]" : "text-sm",
            ].join(" ")}
          >
            {desc}
          </p>
        </div>

        <div className="flex items-center justify-between gap-3">
          <span className="text-xs font-semibold text-slate-500">
            {disabled ? "Seleziona prima il ristorante" : "Apri"}
          </span>

          <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-white/[0.06] text-slate-200 transition group-hover:translate-x-0.5 group-hover:bg-white/[0.1]">
            <ArrowRight className="h-4 w-4" />
          </span>
        </div>
      </div>
    </div>
  );

  if (disabled) return content;

  return (
    <Link
      href={href}
      prefetch={false}
      className="block rounded-[2rem] focus:outline-none focus:ring-2 focus:ring-cyan-400/30"
      aria-label={title}
    >
      {content}
    </Link>
  );
}

function SmallActionCard({
  title,
  desc,
  href,
  icon,
  badge,
  disabled,
}: {
  title: string;
  desc: string;
  href: string;
  icon: JSX.Element;
  badge?: string;
  disabled?: boolean;
}) {
  const content = (
    <div
      className={[
        "group rounded-[1.6rem] bg-slate-900/42 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.035)] ring-1 ring-white/[0.05] transition",
        disabled
          ? "cursor-not-allowed opacity-55"
          : "cursor-pointer hover:bg-slate-900/62 hover:ring-white/[0.09]",
      ].join(" ")}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-slate-950/45 text-slate-200 ring-1 ring-white/[0.06]">
            {icon}
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="truncate text-sm font-black text-slate-50">
                {title}
              </h3>

              {badge ? (
                <span className="rounded-full bg-white/[0.06] px-2 py-0.5 text-[10px] font-black uppercase tracking-[0.12em] text-slate-300">
                  {badge}
                </span>
              ) : null}
            </div>

            <p className="mt-1 text-sm leading-5 text-slate-400">{desc}</p>
          </div>
        </div>

        <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-slate-500 transition group-hover:translate-x-0.5 group-hover:text-slate-200" />
      </div>
    </div>
  );

  if (disabled) return content;

  return (
    <Link
      href={href}
      prefetch={false}
      className="block rounded-[1.6rem] focus:outline-none focus:ring-2 focus:ring-cyan-400/30"
      aria-label={title}
    >
      {content}
    </Link>
  );
}

function StepLine({
  n,
  title,
  desc,
}: {
  n: string;
  title: string;
  desc: string;
}) {
  return (
    <div className="flex gap-3 rounded-2xl bg-slate-900/42 p-3 ring-1 ring-white/[0.045]">
      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-slate-950/65 text-xs font-black text-cyan-100 ring-1 ring-cyan-300/15">
        {n}
      </div>

      <div>
        <div className="text-sm font-black text-slate-100">{title}</div>
        <p className="mt-0.5 text-xs leading-5 text-slate-500">{desc}</p>
      </div>
    </div>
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

  const newInquiryHref = useMemo(() => {
    return "/admin/events/new";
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

  return (
    <div className="mx-auto max-w-7xl">
      <section className="relative overflow-hidden rounded-[2.35rem] bg-gradient-to-br from-slate-900/92 via-slate-950 to-black p-6 shadow-[0_24px_75px_rgba(0,0,0,0.26)] ring-1 ring-white/[0.06] md:p-8">
        <div className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-cyan-400/14 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-28 right-0 h-80 w-80 rounded-full bg-amber-300/10 blur-3xl" />

        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 rounded-full bg-cyan-300/10 px-3 py-1 text-[11px] font-black uppercase tracking-[0.18em] text-cyan-100 ring-1 ring-cyan-300/20">
              <Ticket className="h-3.5 w-3.5" />
              Eventi e preventivi
            </div>

            <h1 className="mt-5 text-4xl font-black tracking-tight text-slate-50 md:text-5xl">
              Eventi e preventivi
            </h1>

            <p className="mt-4 max-w-2xl text-base leading-7 text-slate-300">
              Nuove richieste, preventivi, agenda, menu e giornata evento in un
              unico punto.
            </p>

            {locked ? (
              <p className="mt-4 rounded-2xl bg-amber-300/10 px-4 py-3 text-sm font-semibold text-amber-100 ring-1 ring-amber-300/20">
                Per continuare, seleziona prima il ristorante.
              </p>
            ) : null}
          </div>

          <div className="flex flex-wrap gap-2">
            <Link
              href={locked ? "#" : newInquiryHref}
              prefetch={false}
              aria-disabled={locked}
              className={[
                "inline-flex items-center gap-2 rounded-2xl px-4 py-3 text-sm font-black transition ring-1",
                locked
                  ? "pointer-events-none cursor-not-allowed bg-white/[0.04] text-slate-500 ring-white/10"
                  : "bg-emerald-300/12 text-emerald-100 ring-emerald-300/25 hover:bg-emerald-300/18",
              ].join(" ")}
            >
              <Plus className="h-4 w-4" />
              Nuovo preventivo
            </Link>

            <Link
              href={locked ? "#" : agendaHref}
              prefetch={false}
              aria-disabled={locked}
              className={[
                "inline-flex items-center gap-2 rounded-2xl px-4 py-3 text-sm font-black transition ring-1",
                locked
                  ? "pointer-events-none cursor-not-allowed bg-white/[0.04] text-slate-500 ring-white/10"
                  : "bg-cyan-300/12 text-cyan-100 ring-cyan-300/25 hover:bg-cyan-300/18",
              ].join(" ")}
            >
              <CalendarRange className="h-4 w-4" />
              Apri agenda
            </Link>
          </div>
        </div>
      </section>

      <section className="mt-6 grid gap-5 lg:grid-cols-[1.25fr_0.9fr_0.9fr]">
        <MainActionCard
          title="Nuovo preventivo"
          eyebrow="Cliente adesso"
          desc="Per una richiesta presa al telefono, su WhatsApp o direttamente al banco. Inserisci i dati essenziali e apri la lavorazione."
          href={newInquiryHref}
          icon={<PhoneCall className="h-6 w-6" />}
          tone="emerald"
          disabled={locked}
          primary
        />

        <MainActionCard
          title="Richieste clienti"
          eyebrow="Da seguire"
          desc="Controlla chi è da richiamare, chi è già in lavorazione e quali richieste sono pronte."
          href="/admin/events/inquiries"
          icon={<Mail className="h-6 w-6" />}
          tone="amber"
          disabled={locked}
        />

        <MainActionCard
          title="Agenda eventi"
          eyebrow="Oggi e prossimi"
          desc="Vedi eventi confermati, date future, bacheca operativa e calendario."
          href={agendaHref}
          icon={<LayoutList className="h-6 w-6" />}
          tone="cyan"
          disabled={locked}
        />
      </section>

      <section className="mt-6 grid gap-5 xl:grid-cols-[0.95fr_1.05fr]">
        <div className="rounded-[2rem] bg-slate-900/38 p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] ring-1 ring-white/[0.055]">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-cyan-300/10 text-cyan-100 ring-1 ring-cyan-300/20">
              <ClipboardList className="h-5 w-5" />
            </div>

            <div>
              <div className="text-xs font-black uppercase tracking-[0.18em] text-cyan-100">
                Come lavorare
              </div>
              <h2 className="mt-1 text-lg font-black text-slate-50">
                Un flusso semplice, sempre uguale
              </h2>
            </div>
          </div>

          <div className="mt-5 space-y-3">
            <StepLine
              n="1"
              title="Raccogli la richiesta"
              desc="Nome cliente, contatto, data, orario, persone e prime note."
            />
            <StepLine
              n="2"
              title="Segui il preventivo"
              desc="Richiama il cliente, completa le informazioni e conferma la proposta."
            />
            <StepLine
              n="3"
              title="Prepara la scheda evento"
              desc="Porta tutto in agenda: menu, sala, note operative e servizio."
            />
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <SmallActionCard
            title="Calendario eventi"
            desc="Vista per data: oggi, prossimi giorni e periodi pieni."
            href={calendarHref}
            icon={<CalendarRange className="h-5 w-5" />}
            badge="Date"
            disabled={locked}
          />

          <SmallActionCard
            title="Menu eventi"
            desc="Menu standard e proposte da usare per costruire l’offerta."
            href="/admin/events/menus"
            icon={<UtensilsCrossed className="h-5 w-5" />}
            badge="Menu"
            disabled={locked}
          />

          <SmallActionCard
            title="Nuova scheda evento"
            desc="Quando l’evento è già definito, apri direttamente la scheda operativa."
            href={newSheetHref}
            icon={<FileText className="h-5 w-5" />}
            badge="Scheda"
            disabled={locked}
          />

          <SmallActionCard
            title="Partecipanti e check-in"
            desc="Presenze, accessi e dati utili nella giornata dell’evento."
            href="/admin/events/bookings"
            icon={<Users2 className="h-5 w-5" />}
            badge="Sala"
            disabled={locked}
          />
        </div>
      </section>

      <section className="mt-6 rounded-[2rem] bg-gradient-to-br from-amber-300/[0.07] via-slate-900/42 to-cyan-300/[0.045] p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.045)] ring-1 ring-white/[0.06]">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/[0.06] px-3 py-1 text-[11px] font-black uppercase tracking-[0.16em] text-slate-200 ring-1 ring-white/10">
              <Clock3 className="h-3.5 w-3.5" />
              Scelta rapida
            </div>

            <h2 className="mt-3 text-xl font-black text-slate-50">
              Se devi lavorare subito, parti dall’agenda
            </h2>

            <p className="mt-2 text-sm leading-6 text-slate-300">
              L’agenda deve diventare il punto unico per bacheca, calendario,
              eventi di oggi, eventi futuri e schede da preparare.
            </p>
          </div>

          <Link
            href={locked ? "#" : agendaHref}
            prefetch={false}
            aria-disabled={locked}
            className={[
              "inline-flex items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm font-black transition ring-1",
              locked
                ? "pointer-events-none cursor-not-allowed bg-white/[0.04] text-slate-500 ring-white/10"
                : "bg-cyan-300/12 text-cyan-100 ring-cyan-300/25 hover:bg-cyan-300/18",
            ].join(" ")}
          >
            <Sparkles className="h-4 w-4" />
            Vai all’agenda eventi
          </Link>
        </div>
      </section>
    </div>
  );
}