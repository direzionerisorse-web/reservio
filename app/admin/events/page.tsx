// app/admin/events/page.tsx
"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  Archive,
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

type HubEventRow = {
  status: string | null;
  preferred_date: string | null;
};

type HubCounts = {
  toCall: number;
  toPlan: number;
  toExecute: number;
  today: number;
  pastOpen: number;
};

type HubTone = "amber" | "cyan" | "emerald" | "rose" | "violet" | "slate";

const EMPTY_COUNTS: HubCounts = {
  toCall: 0,
  toPlan: 0,
  toExecute: 0,
  today: 0,
  pastOpen: 0,
};

function safeString(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function normalizeHubRow(value: unknown): HubEventRow | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const row = value as Record<string, unknown>;
  return {
    status: safeString(row.status) || null,
    preferred_date: safeString(row.preferred_date) || null,
  };
}

function todayKey() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function dateKind(dateKey: string | null) {
  const raw = String(dateKey || "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return "future";
  const today = todayKey();
  if (raw === today) return "today";
  if (raw < today) return "past";
  return "future";
}

function statusLane(status: string | null) {
  const s = String(status || "").trim().toLowerCase();
  if (s === "contacted") return "plan";
  if (s === "confirmed") return "execute";
  if (s === "closed" || s === "cancelled" || s === "canceled") return "closed";
  return "call";
}

function buildHubCounts(rows: HubEventRow[]): HubCounts {
  const counts = { ...EMPTY_COUNTS };

  for (const row of rows) {
    const kind = dateKind(row.preferred_date);
    const lane = statusLane(row.status);

    if (kind === "today") counts.today += 1;
    if (lane === "closed") continue;

    if (kind === "past") {
      counts.pastOpen += 1;
      continue;
    }

    if (lane === "execute") counts.toExecute += 1;
    else if (lane === "plan") counts.toPlan += 1;
    else counts.toCall += 1;
  }

  return counts;
}

function hubTone(tone: HubTone) {
  if (tone === "amber") {
    return {
      rail: "bg-amber-300",
      text: "text-amber-100",
      mutedText: "text-amber-200/70",
      chip: "bg-amber-300/12 text-amber-50 ring-amber-300/22",
      panel: "bg-amber-400/[0.13]",
      border: "border-amber-300/22",
      icon: "bg-amber-300/14 text-amber-100",
    };
  }

  if (tone === "cyan") {
    return {
      rail: "bg-cyan-300",
      text: "text-cyan-100",
      mutedText: "text-cyan-200/70",
      chip: "bg-cyan-300/12 text-cyan-50 ring-cyan-300/22",
      panel: "bg-cyan-400/[0.12]",
      border: "border-cyan-300/22",
      icon: "bg-cyan-300/14 text-cyan-100",
    };
  }

  if (tone === "emerald") {
    return {
      rail: "bg-emerald-300",
      text: "text-emerald-100",
      mutedText: "text-emerald-200/70",
      chip: "bg-emerald-300/12 text-emerald-50 ring-emerald-300/22",
      panel: "bg-emerald-400/[0.12]",
      border: "border-emerald-300/22",
      icon: "bg-emerald-300/14 text-emerald-100",
    };
  }

  if (tone === "rose") {
    return {
      rail: "bg-rose-300",
      text: "text-rose-100",
      mutedText: "text-rose-200/70",
      chip: "bg-rose-300/12 text-rose-50 ring-rose-300/22",
      panel: "bg-rose-400/[0.13]",
      border: "border-rose-300/22",
      icon: "bg-rose-300/14 text-rose-100",
    };
  }

  if (tone === "violet") {
    return {
      rail: "bg-violet-300",
      text: "text-violet-100",
      mutedText: "text-violet-200/70",
      chip: "bg-violet-300/12 text-violet-50 ring-violet-300/22",
      panel: "bg-violet-300/[0.09]",
      border: "border-violet-300/16",
      icon: "bg-violet-300/14 text-violet-100",
    };
  }

  return {
    rail: "bg-slate-400",
    text: "text-slate-100",
    mutedText: "text-slate-400",
    chip: "bg-white/[0.06] text-slate-100 ring-white/10",
    panel: "bg-white/[0.045]",
    border: "border-white/[0.07]",
    icon: "bg-white/[0.06] text-slate-100",
  };
}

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
  const color = hubTone(tone);

  const content = (
    <article
      className={[
        "group relative h-full overflow-hidden rounded-lg border p-5 shadow-[0_18px_55px_rgba(0,0,0,0.2)] transition",
        color.border,
        color.panel,
        locked
          ? "cursor-not-allowed opacity-55"
          : "cursor-pointer hover:-translate-y-0.5 hover:bg-white/[0.085] hover:shadow-[0_24px_70px_rgba(0,0,0,0.3)]",
      ].join(" ")}
    >
      <div className={`absolute inset-y-0 left-0 w-2 ${color.rail}`} />

      <div className="relative flex h-full flex-col justify-between gap-6 pl-2">
        <div>
          <div className="flex items-start justify-between gap-4">
            <div
              className={[
                "flex h-11 w-11 items-center justify-center rounded-lg",
                color.icon,
              ].join(" ")}
            >
              {icon}
            </div>

            <span
              className={[
                "rounded-full px-2.5 py-1 text-[10px] font-black uppercase tracking-[0.12em] ring-1",
                color.chip,
              ].join(" ")}
            >
              {label}
            </span>
          </div>

          <h2 className="mt-5 text-2xl font-black tracking-tight text-white">
            {title}
          </h2>

          <p className="mt-2 max-w-lg text-sm font-semibold leading-6 text-slate-300">
            {desc}
          </p>
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-white/[0.07] pt-4">
          <span className="text-xs font-black text-slate-400">
            {locked ? "Seleziona il ristorante" : "Apri"}
          </span>
          <ArrowRight className="h-4 w-4 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-white" />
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
  tone,
}: {
  title: string;
  desc: string;
  href: string;
  icon: ReactNode;
  locked: boolean;
  tone: HubTone;
}) {
  const color = hubTone(tone);

  const content = (
    <div
      className={[
        "group relative overflow-hidden rounded-lg border p-4 transition",
        color.border,
        color.panel,
        locked
          ? "cursor-not-allowed opacity-55"
          : "cursor-pointer hover:-translate-y-0.5 hover:bg-white/[0.08]",
      ].join(" ")}
    >
      <div className={`absolute inset-y-0 left-0 w-1.5 ${color.rail}`} />
      <div className="flex items-start gap-3">
        <div
          className={[
            "flex h-10 w-10 shrink-0 items-center justify-center rounded-lg",
            color.icon,
          ].join(" ")}
        >
          {icon}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-3">
            <h3 className="truncate text-sm font-black text-white">{title}</h3>
            <ArrowRight className="h-4 w-4 shrink-0 text-slate-500 transition group-hover:translate-x-0.5 group-hover:text-slate-200" />
          </div>
          <p className={["mt-1 text-sm leading-5", color.mutedText].join(" ")}>
            {desc}
          </p>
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
  tone,
}: {
  icon: ReactNode;
  title: string;
  desc: string;
  tone: HubTone;
}) {
  const color = hubTone(tone);

  return (
    <div
      className={[
        "flex gap-3 rounded-lg border p-3",
        color.border,
        color.panel,
      ].join(" ")}
    >
      <div
        className={[
          "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg",
          color.icon,
        ].join(" ")}
      >
        {icon}
      </div>
      <div>
        <div className="text-sm font-black text-slate-100">{title}</div>
        <p className={["mt-0.5 text-xs leading-5", color.mutedText].join(" ")}>
          {desc}
        </p>
      </div>
    </div>
  );
}

function SignalCard({
  label,
  value,
  help,
  href,
  locked,
  tone,
  icon,
}: {
  label: string;
  value: number;
  help: string;
  href: string;
  locked: boolean;
  tone: "amber" | "cyan" | "emerald" | "rose";
  icon: ReactNode;
}) {
  const color = hubTone(tone);

  return (
    <Link
      href={lockedHref(locked, href)}
      prefetch={false}
      aria-disabled={locked}
      className={[
        "group relative block overflow-hidden rounded-lg border p-4 shadow-[0_12px_40px_rgba(0,0,0,0.16)] transition",
        color.border,
        color.panel,
        locked
          ? "pointer-events-none opacity-55"
          : "hover:-translate-y-0.5 hover:bg-white/[0.085]",
      ].join(" ")}
    >
      <div className={`absolute inset-x-0 top-0 h-1.5 ${color.rail}`} />
      <div className="flex items-start justify-between gap-3">
        <div>
          <div
            className={[
              "text-[11px] font-black uppercase tracking-[0.13em]",
              color.text,
            ].join(" ")}
          >
            {label}
          </div>
          <div className="mt-2 text-4xl font-black text-white">{value}</div>
        </div>
        <div
          className={[
            "rounded-lg p-2",
            color.icon,
          ].join(" ")}
        >
          {icon}
        </div>
      </div>
      <p className={["mt-2 text-xs font-semibold leading-5", color.mutedText].join(" ")}>
        {help}
      </p>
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
  const [loadingCounts, setLoadingCounts] = useState(true);
  const [counts, setCounts] = useState<HubCounts>(EMPTY_COUNTS);

  const newInquiryHref = "/admin/events/new";
  const newSheetHref = "/admin/events/manage?create=1";
  const agendaHref = "/admin/events/manage";
  const calendarHref = "/admin/events/manage?view=calendar";

  useEffect(() => {
    let cancelled = false;

    async function loadCounts() {
      if (!rid) {
        if (!cancelled) {
          setCounts(EMPTY_COUNTS);
          setLoadingCounts(false);
        }
        return;
      }

      setLoadingCounts(true);

      try {
        const qs = new URLSearchParams({ restaurantId: rid });
        const res = await fetch(`/api/events/manage?${qs.toString()}`, {
          method: "GET",
          cache: "no-store",
          headers: { "x-restaurant-id": rid },
        });

        const payload = (await res.json().catch(() => null)) as
          | { rows?: unknown[] }
          | null;
        const rows = Array.isArray(payload?.rows)
          ? payload.rows
              .map((row) => normalizeHubRow(row))
              .filter((row): row is HubEventRow => row !== null)
          : [];

        if (!cancelled) {
          setCounts(buildHubCounts(rows));
          setLoadingCounts(false);
        }
      } catch {
        if (!cancelled) {
          setCounts(EMPTY_COUNTS);
          setLoadingCounts(false);
        }
      }
    }

    void loadCounts();

    return () => {
      cancelled = true;
    };
  }, [rid]);

  return (
    <div className="mx-auto max-w-6xl">
      <section className="rounded-lg border border-white/[0.06] bg-slate-950/72 p-5 shadow-[0_24px_80px_rgba(0,0,0,0.22)] md:p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-cyan-300/20 bg-cyan-300/[0.08] px-3 py-1 text-[11px] font-black uppercase tracking-[0.14em] text-cyan-100">
              <CalendarRange className="h-3.5 w-3.5" />
              Eventi e preventivi
            </div>

            <h1 className="mt-4 text-3xl font-black tracking-tight text-white md:text-4xl">
              Cosa c’è da fare sugli eventi
            </h1>

            <p className="mt-3 max-w-2xl text-sm font-semibold leading-6 text-slate-300 md:text-base">
              Qui non devi cercare: vedi subito richieste nuove, preventivi da
              chiudere, servizi da preparare e date passate da sistemare.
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

      <section className="mt-4">
        <div className="mb-2 flex items-center justify-between gap-3">
          <h2 className="text-sm font-black uppercase tracking-[0.14em] text-slate-400">
            Priorità adesso
          </h2>
          <Link
            href={agendaHref}
            prefetch={false}
            aria-disabled={locked}
            className={[
              "text-xs font-black transition",
              locked
                ? "pointer-events-none text-slate-600"
                : "text-cyan-100 hover:text-white",
            ].join(" ")}
          >
            Apri tutta l’agenda
          </Link>
        </div>

        <div className="grid gap-3 md:grid-cols-4">
          <SignalCard
            label="Da richiamare"
            value={loadingCounts ? 0 : counts.toCall}
            help="Clienti nuovi, oggi o futuri."
            href={agendaHref}
            locked={locked}
            tone="amber"
            icon={<PhoneCall className="h-4 w-4" />}
          />
          <SignalCard
            label="Da pianificare"
            value={loadingCounts ? 0 : counts.toPlan}
            help="Preventivi aperti da chiudere."
            href={agendaHref}
            locked={locked}
            tone="cyan"
            icon={<Clock3 className="h-4 w-4" />}
          />
          <SignalCard
            label="Da eseguire"
            value={loadingCounts ? 0 : counts.toExecute}
            help="Eventi confermati da preparare."
            href={agendaHref}
            locked={locked}
            tone="emerald"
            icon={<CheckCircle2 className="h-4 w-4" />}
          />
          <SignalCard
            label="Passati"
            value={loadingCounts ? 0 : counts.pastOpen}
            help="Date passate da chiudere."
            href={agendaHref}
            locked={locked}
            tone="rose"
            icon={<Archive className="h-4 w-4" />}
          />
        </div>
      </section>

      <section className="mt-5 grid gap-4 lg:grid-cols-[1.08fr_0.92fr]">
        <WorkCard
          title="Inserisci una richiesta"
          label="Parti qui"
          desc="Usalo quando il cliente chiama, scrive su WhatsApp o passa al banco. Inserisci data, ora, persone e contatto, poi apri la lavorazione."
          href={newInquiryHref}
          icon={<PhoneCall className="h-5 w-5" />}
          tone="emerald"
          locked={locked}
        />

        <WorkCard
          title="Apri la giornata eventi"
          label={`${loadingCounts ? 0 : counts.today} oggi`}
          desc="Vai alla bacheca e al calendario: oggi, prossimi giorni, richieste da seguire, eventi confermati e passati da chiudere."
          href={agendaHref}
          icon={<CalendarRange className="h-5 w-5" />}
          tone="cyan"
          locked={locked}
        />
      </section>

      <section className="mt-5 grid gap-4 xl:grid-cols-[0.95fr_1.05fr]">
        <div className="rounded-lg border border-white/[0.055] bg-slate-950/62 p-4">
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
              tone="cyan"
            />
            <MethodRow
              icon={<Clock3 className="h-4 w-4" />}
              title="Segui"
              desc="Richiama, completa i dettagli e chiudi la proposta."
              tone="amber"
            />
            <MethodRow
              icon={<FileText className="h-4 w-4" />}
              title="Prepara"
              desc="Apri scheda, menu, note operative e servizio."
              tone="emerald"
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
            tone="amber"
          />

          <QuickLink
            title="Calendario eventi"
            desc="Date piene, giorni liberi e prossimi eventi."
            href={calendarHref}
            icon={<CalendarRange className="h-5 w-5" />}
            locked={locked}
            tone="cyan"
          />

          <QuickLink
            title="Menu eventi"
            desc="Proposte e menu da usare nei preventivi."
            href="/admin/events/menus"
            icon={<UtensilsCrossed className="h-5 w-5" />}
            locked={locked}
            tone="violet"
          />

          <QuickLink
            title="Scheda già definita"
            desc="Quando hai già i dati e vuoi aprire la lavorazione."
            href={newSheetHref}
            icon={<FileText className="h-5 w-5" />}
            locked={locked}
            tone="emerald"
          />

          <QuickLink
            title="Servizi confermati"
            desc="Eventi agganciati al servizio e check-in."
            href="/admin/events/bookings"
            icon={<Users2 className="h-5 w-5" />}
            locked={locked}
            tone="emerald"
          />

          <QuickLink
            title="Agenda operativa"
            desc="Richiamare, pianificare, eseguire e chiudere."
            href={agendaHref}
            icon={<LayoutList className="h-5 w-5" />}
            locked={locked}
            tone={counts.pastOpen > 0 ? "rose" : "slate"}
          />
        </div>
      </section>
    </div>
  );
}
