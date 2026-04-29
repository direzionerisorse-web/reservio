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
      ? "border-emerald-300/45 bg-emerald-400/[0.16] text-emerald-50"
      : tone === "amber"
        ? "border-amber-300/45 bg-amber-400/[0.16] text-amber-50"
        : "border-cyan-300/45 bg-cyan-400/[0.16] text-cyan-50";

  const iconClass =
    tone === "emerald"
      ? "bg-emerald-200/18 text-emerald-50"
      : tone === "amber"
        ? "bg-amber-200/18 text-amber-50"
        : "bg-cyan-200/18 text-cyan-50";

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

            <span className="rounded-full border border-white/15 bg-black/22 px-2.5 py-1 text-[10px] font-black uppercase tracking-[0.12em] text-white">
              {label}
            </span>
          </div>

          <h2 className="mt-5 text-2xl font-black tracking-tight text-white">
            {title}
          </h2>

          <p className="mt-2 max-w-lg text-sm font-semibold leading-6 text-white/86">
            {desc}
          </p>
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-white/15 pt-4">
          <span className="text-xs font-black text-white/76">
            {locked ? "Seleziona il ristorante" : "Apri"}
          </span>
          <ArrowRight className="h-4 w-4 text-white transition group-hover:translate-x-0.5" />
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
  tone: "amber" | "cyan" | "emerald" | "rose" | "violet" | "slate";
}) {
  const toneClass =
    tone === "amber"
      ? "border-amber-300/26 bg-amber-400/[0.08]"
      : tone === "cyan"
        ? "border-cyan-300/26 bg-cyan-400/[0.08]"
        : tone === "emerald"
          ? "border-emerald-300/26 bg-emerald-400/[0.08]"
          : tone === "rose"
            ? "border-rose-300/26 bg-rose-400/[0.08]"
            : tone === "violet"
              ? "border-violet-300/24 bg-violet-400/[0.08]"
              : "border-white/10 bg-white/[0.035]";

  const content = (
    <div
      className={[
        "group rounded-lg border p-4 transition",
        toneClass,
        locked
          ? "cursor-not-allowed opacity-55"
          : "cursor-pointer hover:bg-white/[0.09]",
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
  const toneClass =
    tone === "amber"
      ? "border-amber-300/40 bg-amber-400/[0.13] text-amber-50"
      : tone === "cyan"
        ? "border-cyan-300/40 bg-cyan-400/[0.13] text-cyan-50"
        : tone === "emerald"
          ? "border-emerald-300/40 bg-emerald-400/[0.13] text-emerald-50"
          : "border-rose-300/40 bg-rose-400/[0.13] text-rose-50";

  return (
    <Link
      href={lockedHref(locked, href)}
      prefetch={false}
      aria-disabled={locked}
      className={[
        "block rounded-lg border p-4 transition",
        toneClass,
        locked ? "pointer-events-none opacity-55" : "hover:bg-white/[0.08]",
      ].join(" ")}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-[11px] font-black uppercase tracking-[0.13em] text-white/70">
            {label}
          </div>
          <div className="mt-2 text-4xl font-black text-white">{value}</div>
        </div>
        <div className="rounded-lg border border-white/15 bg-black/18 p-2 text-white">
          {icon}
        </div>
      </div>
      <p className="mt-2 text-xs font-semibold leading-5 text-white/76">{help}</p>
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
      <section className="rounded-lg border border-cyan-300/16 bg-cyan-400/[0.055] p-5 md:p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-cyan-300/20 bg-cyan-300/[0.08] px-3 py-1 text-[11px] font-black uppercase tracking-[0.14em] text-cyan-100">
              <CalendarRange className="h-3.5 w-3.5" />
              Eventi e preventivi
            </div>

            <h1 className="mt-4 text-3xl font-black tracking-tight text-white md:text-4xl">
              Gestisci richieste, preventivi e servizi
            </h1>

            <p className="mt-3 max-w-2xl text-sm font-semibold leading-6 text-slate-200 md:text-base">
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

      <section className="mt-4 grid gap-3 md:grid-cols-4">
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
      </section>

      <section className="mt-5 grid gap-4 lg:grid-cols-[1.08fr_0.92fr]">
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
          label={`${loadingCounts ? 0 : counts.today} oggi`}
          desc="Vai alla bacheca e al calendario: oggi, prossimi giorni, richieste da seguire, eventi confermati e passati da chiudere."
          href={agendaHref}
          icon={<CalendarRange className="h-5 w-5" />}
          tone="cyan"
          locked={locked}
        />
      </section>

      <section className="mt-5 grid gap-4 xl:grid-cols-[0.95fr_1.05fr]">
        <div className="rounded-lg border border-emerald-300/18 bg-emerald-400/[0.055] p-4">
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
