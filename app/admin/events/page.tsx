// app/admin/events/page.tsx
"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { useMemo } from "react";
import {
  ArrowRight,
  CalendarRange,
  CheckCircle2,
  Clock3,
  FileText,
  LayoutList,
  Mail,
  PhoneCall,
  Plus,
  UtensilsCrossed,
  Users2,
} from "lucide-react";
import { useRestaurantStore } from "@/lib/store";

function lockedHref(locked: boolean, href: string) {
  return locked ? "#" : href;
}

function PrimaryButton({
  href,
  locked,
  children,
}: {
  href: string;
  locked: boolean;
  children: ReactNode;
}) {
  return (
    <Link
      href={lockedHref(locked, href)}
      prefetch={false}
      aria-disabled={locked}
      className={[
        "inline-flex items-center justify-center gap-2 rounded-lg px-4 py-3 text-sm font-black transition ring-1",
        locked
          ? "pointer-events-none cursor-not-allowed bg-white/[0.04] text-slate-500 ring-white/10"
          : "bg-emerald-300/14 text-emerald-50 ring-emerald-300/25 hover:bg-emerald-300/20",
      ].join(" ")}
    >
      {children}
    </Link>
  );
}

function SecondaryButton({
  href,
  locked,
  children,
}: {
  href: string;
  locked: boolean;
  children: ReactNode;
}) {
  return (
    <Link
      href={lockedHref(locked, href)}
      prefetch={false}
      aria-disabled={locked}
      className={[
        "inline-flex items-center justify-center gap-2 rounded-lg px-4 py-3 text-sm font-black transition ring-1",
        locked
          ? "pointer-events-none cursor-not-allowed bg-white/[0.04] text-slate-500 ring-white/10"
          : "bg-white/[0.045] text-slate-100 ring-white/10 hover:bg-white/[0.075]",
      ].join(" ")}
    >
      {children}
    </Link>
  );
}

function WorkCard({
  title,
  desc,
  href,
  icon,
  label,
  locked,
  tone,
}: {
  title: string;
  desc: string;
  href: string;
  icon: ReactNode;
  label: string;
  locked: boolean;
  tone: "emerald" | "cyan" | "amber";
}) {
  const toneClass =
    tone === "emerald"
      ? "border-emerald-300/20 bg-emerald-300/[0.055] text-emerald-100"
      : tone === "amber"
        ? "border-amber-300/20 bg-amber-300/[0.055] text-amber-100"
        : "border-cyan-300/20 bg-cyan-300/[0.055] text-cyan-100";

  const iconClass =
    tone === "emerald"
      ? "bg-emerald-300/12 text-emerald-100"
      : tone === "amber"
        ? "bg-amber-300/12 text-amber-100"
        : "bg-cyan-300/12 text-cyan-100";

  const content = (
    <article
      className={[
        "group h-full rounded-lg border p-5 transition",
        toneClass,
        locked
          ? "cursor-not-allowed opacity-55"
          : "cursor-pointer hover:bg-white/[0.07]",
      ].join(" ")}
    >
      <div className="flex h-full flex-col justify-between gap-6">
        <div>
          <div className="flex items-start justify-between gap-4">
            <div
              className={[
                "flex h-11 w-11 items-center justify-center rounded-lg",
                iconClass,
              ].join(" ")}
            >
              {icon}
            </div>

            <span className="rounded-full border border-white/10 bg-black/15 px-2.5 py-1 text-[10px] font-black uppercase tracking-[0.12em] text-slate-300">
              {label}
            </span>
          </div>

          <h2 className="mt-5 text-2xl font-black tracking-tight text-white">
            {title}
          </h2>

          <p className="mt-2 max-w-lg text-sm leading-6 text-slate-300">
            {desc}
          </p>
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-white/10 pt-4">
          <span className="text-xs font-bold text-slate-400">
            {locked ? "Seleziona il ristorante" : "Apri"}
          </span>
          <ArrowRight className="h-4 w-4 text-slate-300 transition group-hover:translate-x-0.5" />
        </div>
      </div>
    </article>
  );

  if (locked) return content;

  return (
    <Link
      href={href}
      prefetch={false}
      className="block h-full rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-300/30"
      aria-label={title}
    >
      {content}
    </Link>
  );
}

function QuickLink({
  title,
  desc,
  href,
  icon,
  locked,
}: {
  title: string;
  desc: string;
  href: string;
  icon: ReactNode;
  locked: boolean;
}) {
  const content = (
    <div
      className={[
        "group rounded-lg border border-white/10 bg-white/[0.035] p-4 transition",
        locked
          ? "cursor-not-allowed opacity-55"
          : "cursor-pointer hover:bg-white/[0.065]",
      ].join(" ")}
    >
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-black/16 text-slate-200">
          {icon}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-3">
            <h3 className="truncate text-sm font-black text-white">{title}</h3>
            <ArrowRight className="h-4 w-4 shrink-0 text-slate-500 transition group-hover:translate-x-0.5 group-hover:text-slate-200" />
          </div>
          <p className="mt-1 text-sm leading-5 text-slate-400">{desc}</p>
        </div>
      </div>
    </div>
  );

  if (locked) return content;

  return (
    <Link
      href={href}
      prefetch={false}
      className="block rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-300/30"
      aria-label={title}
    >
      {content}
    </Link>
  );
}

function MethodRow({
  icon,
  title,
  desc,
}: {
  icon: ReactNode;
  title: string;
  desc: string;
}) {
  return (
    <div className="flex gap-3 rounded-lg border border-white/10 bg-black/12 p-3">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/[0.055] text-slate-200">
        {icon}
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

  const newInquiryHref = "/admin/events/new";
  const newSheetHref = "/admin/events/manage?create=1";
  const agendaHref = "/admin/events/manage";
  const calendarHref = "/admin/events/manage?view=calendar";

  return (
    <div className="mx-auto max-w-6xl">
      <section className="rounded-lg border border-white/10 bg-white/[0.035] p-5 md:p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-cyan-300/20 bg-cyan-300/[0.08] px-3 py-1 text-[11px] font-black uppercase tracking-[0.14em] text-cyan-100">
              <CalendarRange className="h-3.5 w-3.5" />
              Eventi e preventivi
            </div>

            <h1 className="mt-4 text-3xl font-black tracking-tight text-white md:text-4xl">
              Gestisci richieste, preventivi e servizi
            </h1>

            <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-300 md:text-base">
              Parti dal cliente se devi inserire una richiesta. Parti
              dall’agenda se devi capire cosa c’è oggi, cosa manca e cosa va
              preparato.
            </p>

            {locked ? (
              <p className="mt-4 rounded-lg border border-amber-300/20 bg-amber-300/[0.08] px-4 py-3 text-sm font-semibold text-amber-100">
                Per continuare, seleziona prima il ristorante.
              </p>
            ) : null}
          </div>

          <div className="flex flex-wrap gap-2">
            <PrimaryButton href={newInquiryHref} locked={locked}>
              <Plus className="h-4 w-4" />
              Nuovo preventivo
            </PrimaryButton>

            <SecondaryButton href={agendaHref} locked={locked}>
              <LayoutList className="h-4 w-4" />
              Apri agenda
            </SecondaryButton>
          </div>
        </div>
      </section>

      <section className="mt-5 grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
        <WorkCard
          title="Ho un cliente nuovo"
          label="Parti qui"
          desc="Usalo quando il cliente chiama, scrive su WhatsApp o passa al banco. Inserisci data, ora, persone e contatto, poi apri la lavorazione."
          href={newInquiryHref}
          icon={<PhoneCall className="h-5 w-5" />}
          tone="emerald"
          locked={locked}
        />

        <WorkCard
          title="Devo vedere gli eventi"
          label="Agenda"
          desc="Vai alla bacheca e al calendario: oggi, prossimi giorni, richieste da seguire, eventi confermati e schede da preparare."
          href={agendaHref}
          icon={<CalendarRange className="h-5 w-5" />}
          tone="cyan"
          locked={locked}
        />
      </section>

      <section className="mt-5 grid gap-4 xl:grid-cols-[0.95fr_1.05fr]">
        <div className="rounded-lg border border-white/10 bg-white/[0.035] p-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="text-[11px] font-black uppercase tracking-[0.14em] text-slate-500">
                Metodo rapido
              </div>
              <h2 className="mt-1 text-lg font-black text-white">
                Sempre lo stesso giro
              </h2>
            </div>
            <CheckCircle2 className="h-5 w-5 text-emerald-200" />
          </div>

          <div className="mt-4 grid gap-3">
            <MethodRow
              icon={<Mail className="h-4 w-4" />}
              title="Raccogli"
              desc="Nome, contatto, data, ora, persone e prime richieste."
            />
            <MethodRow
              icon={<Clock3 className="h-4 w-4" />}
              title="Segui"
              desc="Richiama, completa i dettagli e chiudi la proposta."
            />
            <MethodRow
              icon={<FileText className="h-4 w-4" />}
              title="Prepara"
              desc="Apri scheda, menu, note operative e servizio."
            />
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          <QuickLink
            title="Richieste clienti"
            desc="Da richiamare, da seguire, confermate e passate."
            href="/admin/events/inquiries"
            icon={<Mail className="h-5 w-5" />}
            locked={locked}
          />

          <QuickLink
            title="Calendario eventi"
            desc="Date piene, giorni liberi e prossimi eventi."
            href={calendarHref}
            icon={<CalendarRange className="h-5 w-5" />}
            locked={locked}
          />

          <QuickLink
            title="Menu eventi"
            desc="Proposte e menu da usare nei preventivi."
            href="/admin/events/menus"
            icon={<UtensilsCrossed className="h-5 w-5" />}
            locked={locked}
          />

          <QuickLink
            title="Scheda già definita"
            desc="Quando hai già i dati e vuoi aprire la lavorazione."
            href={newSheetHref}
            icon={<FileText className="h-5 w-5" />}
            locked={locked}
          />

          <QuickLink
            title="Servizi confermati"
            desc="Eventi agganciati al servizio e check-in."
            href="/admin/events/bookings"
            icon={<Users2 className="h-5 w-5" />}
            locked={locked}
          />

          <QuickLink
            title="Agenda operativa"
            desc="Richiamare, pianificare, eseguire e chiudere."
            href={agendaHref}
            icon={<LayoutList className="h-5 w-5" />}
            locked={locked}
          />
        </div>
      </section>
    </div>
  );
}
