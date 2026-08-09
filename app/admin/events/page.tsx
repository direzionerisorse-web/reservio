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
  ChevronRight,
  Clock3,
  FileText,
  LayoutList,
  Mail,
  PhoneCall,
  Plus,
  Repeat2,
  UtensilsCrossed,
  Users2,
} from "lucide-react";
import { useRestaurantStore } from "@/lib/store";
import { supabase } from "@/lib/supabaseClient";

type HubEventRow = {
  id: string | null;
  full_name: string | null;
  status: string | null;
  preferred_date: string | null;
  preferred_time: string | null;
  guests_total: number | null;
  meta: Record<string, unknown> | null;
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

function safeNumber(value: unknown) {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value !== "string") return null;

  const n = Number(value.replace(",", ".").trim());
  return Number.isFinite(n) ? n : null;
}

function safeRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function normalizeHubRow(value: unknown): HubEventRow | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const row = value as Record<string, unknown>;
  return {
    id: safeString(row.id) || null,
    full_name: safeString(row.full_name) || null,
    status: safeString(row.status) || null,
    preferred_date: safeString(row.preferred_date) || null,
    preferred_time: safeString(row.preferred_time) || null,
    guests_total: safeNumber(row.guests_total),
    meta: safeRecord(row.meta),
  };
}

function todayKey() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function previewAwareAdminPath(href: string) {
  if (
    typeof window !== "undefined" &&
    (window.location.pathname === "/preview" ||
      window.location.pathname.startsWith("/preview/"))
  ) {
    return href.replace(/^\/admin(?=\/|$)/, "/preview");
  }
  return href;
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

function parseDateKey(dateKey: string | null) {
  const raw = String(dateKey || "").trim();
  const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

function formatShortDate(dateKey: string | null) {
  const date = parseDateKey(dateKey);
  if (!date) return "Data da definire";

  const key = String(dateKey || "");
  if (key === todayKey()) return "Oggi";

  return date.toLocaleDateString("it-IT", {
    weekday: "short",
    day: "2-digit",
    month: "short",
  });
}

function formatTime(time: string | null) {
  const raw = String(time || "").trim();
  const match = raw.match(/^(\d{1,2}):(\d{2})/);
  if (!match) return "";
  return `${String(match[1]).padStart(2, "0")}:${match[2]}`;
}

function getEventLabel(row: HubEventRow) {
  const meta = row.meta;
  const raw =
    safeString(meta?.event_type_label) ||
    safeString(meta?.eventTypeLabel) ||
    safeString(meta?.event_type) ||
    safeString(meta?.eventType) ||
    safeString(meta?.occasion) ||
    "Evento";

  return raw
    .replace(/\[(evento|event|tipo|type)\]/gi, "")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function getAreaLabel(row: HubEventRow) {
  const meta = row.meta;
  return (
    safeString(meta?.area_name) ||
    safeString(meta?.areaName) ||
    safeString(meta?.area) ||
    safeString(meta?.preferred_area) ||
    ""
  );
}

function hubTone(tone: HubTone) {
  if (tone === "amber") {
    return {
      rail: "bg-amber-300",
      text: "text-amber-100",
      mutedText: "text-slate-400",
      chip: "bg-amber-300/10 text-amber-100 ring-amber-300/18",
      panel: "bg-white/[0.035]",
      border: "border-white/[0.075]",
      icon: "bg-amber-300/14 text-amber-100",
      card: "border-amber-300/22 bg-amber-300/[0.075]",
    };
  }

  if (tone === "cyan") {
    return {
      rail: "bg-cyan-300",
      text: "text-cyan-100",
      mutedText: "text-slate-400",
      chip: "bg-cyan-300/10 text-cyan-100 ring-cyan-300/18",
      panel: "bg-white/[0.035]",
      border: "border-white/[0.075]",
      icon: "bg-cyan-300/14 text-cyan-100",
      card: "border-cyan-300/22 bg-cyan-300/[0.075]",
    };
  }

  if (tone === "emerald") {
    return {
      rail: "bg-emerald-300",
      text: "text-emerald-100",
      mutedText: "text-slate-400",
      chip: "bg-emerald-300/10 text-emerald-100 ring-emerald-300/18",
      panel: "bg-white/[0.035]",
      border: "border-white/[0.075]",
      icon: "bg-emerald-300/14 text-emerald-100",
      card: "border-emerald-300/22 bg-emerald-300/[0.075]",
    };
  }

  if (tone === "rose") {
    return {
      rail: "bg-rose-300",
      text: "text-rose-100",
      mutedText: "text-slate-400",
      chip: "bg-rose-300/10 text-rose-100 ring-rose-300/18",
      panel: "bg-white/[0.035]",
      border: "border-white/[0.075]",
      icon: "bg-rose-300/14 text-rose-100",
      card: "border-rose-300/22 bg-rose-300/[0.075]",
    };
  }

  if (tone === "violet") {
    return {
      rail: "bg-violet-300",
      text: "text-violet-100",
      mutedText: "text-slate-400",
      chip: "bg-violet-300/10 text-violet-100 ring-violet-300/18",
      panel: "bg-white/[0.035]",
      border: "border-white/[0.075]",
      icon: "bg-violet-300/14 text-violet-100",
      card: "border-violet-300/22 bg-violet-300/[0.075]",
    };
  }

  return {
    rail: "bg-slate-400",
    text: "text-slate-100",
    mutedText: "text-slate-400",
    chip: "bg-white/[0.06] text-slate-100 ring-white/10",
    panel: "bg-white/[0.035]",
    border: "border-white/[0.075]",
    icon: "bg-white/[0.06] text-slate-100",
    card: "border-white/[0.09] bg-white/[0.045]",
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
        "inline-flex items-center justify-center gap-2 rounded-lg px-4 py-3 text-sm font-semibold transition ring-1",
        locked
          ? "pointer-events-none cursor-not-allowed bg-white/[0.04] text-slate-500 ring-white/10"
          : "bg-indigo-500 text-white ring-indigo-300/25 hover:bg-indigo-400",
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
        "inline-flex items-center justify-center gap-2 rounded-lg px-4 py-3 text-sm font-semibold transition ring-1",
        locked
          ? "pointer-events-none cursor-not-allowed bg-white/[0.04] text-slate-500 ring-white/10"
          : "bg-[#2b2c29] text-slate-100 ring-white/15 hover:bg-[#343531]",
      ].join(" ")}
    >
      {children}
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
        "group flex items-center gap-3 rounded-lg px-2 py-3 transition",
        locked
          ? "cursor-not-allowed opacity-55"
          : "cursor-pointer hover:bg-white/[0.055]",
      ].join(" ")}
    >
      <div
        className={[
          "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl",
          color.icon,
        ].join(" ")}
      >
        {icon}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-3">
          <h3 className="truncate text-base font-semibold text-white">{title}</h3>
          <ChevronRight className="h-4 w-4 shrink-0 text-slate-500 transition group-hover:text-slate-200" />
        </div>
        <p className={["mt-0.5 text-sm leading-5", color.mutedText].join(" ")}>
          {desc}
        </p>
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
  href,
  icon,
  step,
  title,
  desc,
  action,
  locked,
  tone,
}: {
  href: string;
  icon: ReactNode;
  step: number;
  title: string;
  desc: string;
  action: string;
  locked: boolean;
  tone: HubTone;
}) {
  const color = hubTone(tone);

  const content = (
    <div
      className={[
        "group flex gap-4 border-b border-white/[0.07] px-1 py-4 last:border-b-0",
        locked ? "opacity-55" : "cursor-pointer",
      ].join(" ")}
    >
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-sm font-semibold text-indigo-900">
        {step}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-base font-semibold text-slate-50">{title}</div>
            <p className={["mt-1 text-sm leading-5", color.mutedText].join(" ")}>
              {desc}
            </p>
          </div>
          <div
            className={[
              "hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg sm:flex",
              color.icon,
            ].join(" ")}
          >
            {icon}
          </div>
        </div>
        <div
          className={[
            "mt-3 inline-flex items-center gap-2 text-sm font-medium transition",
            locked
              ? "text-slate-600"
              : "text-indigo-300 group-hover:text-indigo-100",
          ].join(" ")}
        >
          <ArrowRight className="h-3.5 w-3.5" />
          {action}
        </div>
      </div>
    </div>
  );

  if (locked) return content;

  return (
    <Link
      href={href}
      prefetch={false}
      className="block focus:outline-none focus:ring-2 focus:ring-indigo-300/30"
    >
      {content}
    </Link>
  );
}

function UpcomingEventRow({ item }: { item: HubEventRow }) {
  const status = statusLane(item.status);
  const statusText =
    status === "execute"
      ? "Confermato"
      : status === "plan"
        ? "In lavorazione"
        : "Preventivo aperto";
  const dot =
    status === "execute"
      ? "bg-emerald-400"
      : status === "plan"
        ? "bg-amber-400"
        : "bg-indigo-300";
  const chip =
    status === "execute"
      ? "bg-emerald-100 text-emerald-950"
      : status === "plan"
        ? "bg-amber-100 text-amber-950"
        : "bg-indigo-100 text-indigo-950";
  const href = item.id
    ? `/admin/events/manage/${encodeURIComponent(item.id)}`
    : "/admin/events/manage";
  const meta = [
    formatShortDate(item.preferred_date),
    formatTime(item.preferred_time),
    item.guests_total ? `${item.guests_total} persone` : "",
    getAreaLabel(item),
  ].filter(Boolean);

  return (
    <Link
      href={previewAwareAdminPath(href)}
      prefetch={false}
      className="group flex items-center gap-3 border-b border-white/[0.07] px-1 py-3 last:border-b-0"
    >
      <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${dot}`} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold text-slate-50">
          {item.full_name || getEventLabel(item)}
        </span>
        <span className="mt-0.5 block truncate text-xs text-slate-400">
          {meta.join(" · ")}
        </span>
      </span>
      <span
        className={[
          "hidden rounded-full px-2.5 py-1 text-[11px] font-semibold sm:inline-flex",
          chip,
        ].join(" ")}
      >
        {statusText}
      </span>
      <ChevronRight className="h-4 w-4 text-slate-500 transition group-hover:text-slate-200" />
    </Link>
  );
}

function EmptyUpcoming({ locked }: { locked: boolean }) {
  return (
    <div
      className={[
        "rounded-lg border border-dashed border-white/[0.09] px-4 py-8 text-center text-sm",
        locked ? "text-slate-600" : "text-slate-500",
      ].join(" ")}
    >
      {locked
        ? "Seleziona prima il ristorante."
        : "Nessun evento nei prossimi giorni."}
    </div>
  );
}

function SectionCard({
  title,
  icon,
  children,
}: {
  title: string;
  icon: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-xl border border-white/[0.09] bg-[#2b2c29] shadow-[inset_0_1px_0_rgba(255,255,255,0.035)]">
      <div className="flex items-center gap-3 border-b border-white/[0.08] px-4 py-3">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-black/20 text-slate-300">
          {icon}
        </div>
        <h2 className="text-base font-semibold text-slate-50">{title}</h2>
      </div>
      <div className="p-4">{children}</div>
    </section>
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
  badge,
}: {
  label: string;
  value: number;
  help: string;
  href: string;
  locked: boolean;
  tone: "amber" | "cyan" | "emerald" | "rose";
  icon: ReactNode;
  badge: string;
}) {
  const color = hubTone(tone);

  return (
    <Link
      href={lockedHref(locked, href)}
      prefetch={false}
      aria-disabled={locked}
      className={[
        "group block rounded-xl border p-5 transition",
        color.card,
        locked
          ? "pointer-events-none opacity-55"
          : "hover:border-white/[0.18] hover:bg-white/[0.095]",
      ].join(" ")}
    >
      <div className="flex items-center justify-between gap-3">
        <div className={["flex h-11 w-11 items-center justify-center rounded-lg", color.icon].join(" ")}>
          {icon}
        </div>
        <span className={["rounded-full px-2.5 py-1 text-xs font-semibold", color.chip].join(" ")}>
          {badge}
        </span>
      </div>
      <div className="mt-6 text-5xl font-semibold leading-none text-white">
        {value}
      </div>
      <div className="mt-3 text-lg font-semibold text-slate-100">{label}</div>
      <p className="mt-1 text-sm leading-5 text-slate-400">{help}</p>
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
  const [rows, setRows] = useState<HubEventRow[]>([]);

  const newInquiryHref = previewAwareAdminPath("/admin/events/new");
  const agendaHref = previewAwareAdminPath("/admin/events/manage");
  const calendarHref = previewAwareAdminPath("/admin/events/manage?view=calendar");

  useEffect(() => {
    let cancelled = false;

    async function loadCounts() {
      if (!rid) {
        if (!cancelled) {
          setCounts(EMPTY_COUNTS);
          setRows([]);
          setLoadingCounts(false);
        }
        return;
      }

      setLoadingCounts(true);

      try {
        let rows: HubEventRow[];
        if (previewAwareAdminPath("/admin") !== "/admin") {
          const { data, error } = await supabase
            .from("events")
            .select("*")
            .eq("restaurant_id", rid);
          if (error) throw error;
          rows = (Array.isArray(data) ? data : [])
            .map((row: any) =>
              normalizeHubRow({
                id: row.id,
                full_name: row.title,
                status: row.status,
                preferred_date: row.date,
                preferred_time: row.time,
                guests_total: row.capacity,
                meta: {},
              }),
            )
            .filter((row): row is HubEventRow => row !== null);
        } else {
          const qs = new URLSearchParams({ restaurantId: rid });
          const res = await fetch(`/api/events/manage?${qs.toString()}`, {
            method: "GET",
            cache: "no-store",
            headers: { "x-restaurant-id": rid },
          });
          const payload = (await res.json().catch(() => null)) as
            | { rows?: unknown[] }
            | null;
          rows = Array.isArray(payload?.rows)
            ? payload.rows
                .map((row) => normalizeHubRow(row))
                .filter((row): row is HubEventRow => row !== null)
            : [];
        }

        if (!cancelled) {
          setRows(rows);
          setCounts(buildHubCounts(rows));
          setLoadingCounts(false);
        }
      } catch {
        if (!cancelled) {
          setRows([]);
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

  const upcomingRows = useMemo(() => {
    return rows
      .filter((row) => {
        if (statusLane(row.status) === "closed") return false;
        const kind = dateKind(row.preferred_date);
        return kind === "today" || kind === "future";
      })
      .sort((a, b) => {
        const dateA = a.preferred_date || "9999-12-31";
        const dateB = b.preferred_date || "9999-12-31";
        const byDate = dateA.localeCompare(dateB);
        if (byDate !== 0) return byDate;
        return String(a.preferred_time || "").localeCompare(
          String(b.preferred_time || ""),
        );
      })
      .slice(0, 4);
  }, [rows]);

  return (
    <div className="mx-auto w-full max-w-[1440px] px-2 sm:px-4">
      <section className="rounded-2xl bg-[#151512] p-5">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 text-sm text-slate-400">
              <CalendarRange className="h-3.5 w-3.5" />
              Eventi, menu e preventivi
            </div>

            <h1 className="mt-4 text-3xl font-semibold tracking-tight text-white md:text-4xl">
              Eventi: dal cliente al servizio
            </h1>

            <p className="mt-2 max-w-2xl text-lg leading-7 text-slate-300">
              Parti dal cliente, scegli data, aree e menu, poi conferma tutto
              nella stessa scheda operativa.
            </p>

            {locked ? (
              <p className="mt-4 rounded-lg border border-amber-300/20 bg-amber-300/[0.08] px-4 py-3 text-sm font-semibold text-amber-100">
                Per continuare, seleziona prima il ristorante.
              </p>
            ) : null}
          </div>

          <div className="flex flex-wrap gap-3">
            <SecondaryButton href={agendaHref} locked={locked}>
              <CalendarRange className="h-4 w-4" />
              Lavora richieste e schede
            </SecondaryButton>

            <PrimaryButton href={newInquiryHref} locked={locked}>
              <Plus className="h-4 w-4" />
              Crea evento
            </PrimaryButton>
          </div>
        </div>
      </section>

      <section className="mt-6">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-sm font-medium uppercase tracking-[0.16em] text-slate-400">
            Priorità adesso
          </h2>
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
            badge="Oggi"
          />
          <SignalCard
            label="Da pianificare"
            value={loadingCounts ? 0 : counts.toPlan}
            help="Preventivi aperti da chiudere."
            href={agendaHref}
            locked={locked}
            tone="cyan"
            icon={<Clock3 className="h-4 w-4" />}
            badge="Aperti"
          />
          <SignalCard
            label="Da eseguire"
            value={loadingCounts ? 0 : counts.toExecute}
            help="Eventi confermati da preparare."
            href={agendaHref}
            locked={locked}
            tone="emerald"
            icon={<CheckCircle2 className="h-4 w-4" />}
            badge="Confermati"
          />
          <SignalCard
            label="Passati"
            value={loadingCounts ? 0 : counts.pastOpen}
            help="Date passate da chiudere."
            href={agendaHref}
            locked={locked}
            tone="rose"
            icon={<Archive className="h-4 w-4" />}
            badge="Scaduti"
          />
        </div>
      </section>

      <section className="mt-6 grid gap-5 lg:grid-cols-[1.05fr_0.95fr]">
        <div className="grid gap-5">
          <SectionCard
            title="Metodo rapido — sempre lo stesso giro"
            icon={<Repeat2 className="h-4 w-4" />}
          >
            <MethodRow
              href={newInquiryHref}
              icon={<Mail className="h-4 w-4" />}
              step={1}
              title="Registra richiesta o preventivo"
              desc="Il cliente chiede un preventivo, oppure il ristoratore lo inserisce: nome, contatto, data, ora, persone, area, menu e note."
              action="Nuovo preventivo evento"
              locked={locked}
              tone="cyan"
            />
            <MethodRow
              href={agendaHref}
              icon={<Clock3 className="h-4 w-4" />}
              step={2}
              title="Completa e salva"
              desc="Se mancano dati, li completi nella richiesta/scheda. Tutto resta nello stesso percorso operativo, senza moduli scollegati."
              action="Apri richieste e schede"
              locked={locked}
              tone="amber"
            />
            <MethodRow
              href={agendaHref}
              icon={<FileText className="h-4 w-4" />}
              step={3}
              title="Conferma e prepara servizio"
              desc="Quando confermi, la scheda evento deve mostrare tutti i dettagli e agganciare l’ordine di servizio preparato."
              action="Vai agli eventi confermati"
              locked={locked}
              tone="emerald"
            />
          </SectionCard>

          <SectionCard
            title="Oggi e prossimi giorni"
            icon={<CalendarRange className="h-4 w-4" />}
          >
            <div className="mb-3 inline-flex rounded-full bg-indigo-100 px-3 py-1 text-xs font-semibold text-indigo-950">
              {new Date().toLocaleDateString("it-IT", {
                weekday: "long",
                day: "2-digit",
                month: "short",
              })}
            </div>

            {upcomingRows.length ? (
              <div>
                {upcomingRows.map((item, index) => (
                  <UpcomingEventRow
                    key={item.id || `${item.preferred_date || "row"}-${index}`}
                    item={item}
                  />
                ))}
              </div>
            ) : (
              <EmptyUpcoming locked={locked} />
            )}
          </SectionCard>
        </div>

        <SectionCard
          title="Accessi rapidi"
          icon={<LayoutList className="h-4 w-4" />}
        >
          <div className="grid gap-2">
            <QuickLink
              title="Richieste e schede"
              desc="Un unico posto per richiamare, completare, confermare e preparare."
              href={agendaHref}
              icon={<PhoneCall className="h-5 w-5" />}
              locked={locked}
              tone="rose"
            />

            <QuickLink
              title="Calendario eventi"
              desc="Date piene, giorni liberi, prossimi."
              href={calendarHref}
              icon={<CalendarRange className="h-5 w-5" />}
              locked={locked}
              tone="cyan"
            />

            <QuickLink
              title="Menu eventi"
              desc="Basi riutilizzabili da inserire nel percorso guidato."
              href={previewAwareAdminPath("/admin/events/menus")}
              icon={<UtensilsCrossed className="h-5 w-5" />}
              locked={locked}
              tone="violet"
            />

            <QuickLink
              title="Clienti"
              desc="Apri una scheda cliente e avvia da lì un nuovo evento."
              href={previewAwareAdminPath("/admin/customers")}
              icon={<Users2 className="h-5 w-5" />}
              locked={locked}
              tone="amber"
            />
          </div>
        </SectionCard>
      </section>
    </div>
  );
}
