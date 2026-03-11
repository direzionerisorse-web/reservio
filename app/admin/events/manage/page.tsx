"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  Calendar,
  Users2,
  Phone,
  Mail,
  ArrowRight,
  ChevronRight,
  LayoutList,
} from "lucide-react";
import { supabase } from "@/lib/supabaseClient";

type Inquiry = {
  id: string;
  full_name: string | null;
  phone: string | null;
  email: string | null;
  guests_total: number | null;
  preferred_date: string | null;
  preferred_time: string | null;
  status: string | null;
  message: string | null;
  event_id: string | null;
  service_order_id?: string | null;
};

type TimeFilter = "all" | "today" | "future" | "past";

function groupDateKind(date: string | null): Exclude<TimeFilter, "all"> {
  if (!date) return "future";

  const today = new Date();
  const d = new Date(`${date}T12:00:00`);

  const todayStr = today.toISOString().slice(0, 10);
  const dStr = d.toISOString().slice(0, 10);

  if (dStr === todayStr) return "today";
  if (dStr < todayStr) return "past";
  return "future";
}

function statusLabel(status: string | null) {
  const s = String(status || "").trim().toLowerCase();

  if (s === "contacted") return "In lavorazione";
  if (s === "confirmed") return "Confermato";
  if (s === "cancelled" || s === "canceled") return "Annullato";
  if (s === "closed") return "Chiusa";
  return "Da richiamare";
}

function statusChipCls(status: string | null) {
  const s = String(status || "").trim().toLowerCase();

  if (s === "confirmed") {
    return "border-emerald-500/30 bg-emerald-500/15 text-emerald-200";
  }
  if (s === "contacted") {
    return "border-sky-500/30 bg-sky-500/15 text-sky-200";
  }
  if (s === "cancelled" || s === "canceled") {
    return "border-rose-500/30 bg-rose-500/15 text-rose-200";
  }
  if (s === "closed") {
    return "border-slate-500/30 bg-slate-500/15 text-slate-300";
  }

  return "border-amber-500/30 bg-amber-500/15 text-amber-200";
}

function formatDateLabel(date: string | null) {
  const s = String(date || "").trim();
  if (!s) return "Data da definire";

  const d = new Date(`${s}T12:00:00`);
  if (Number.isNaN(d.getTime())) return s;

  const today = new Date();
  const tomorrow = new Date();
  tomorrow.setDate(today.getDate() + 1);

  const key = d.toISOString().slice(0, 10);
  const todayKey = today.toISOString().slice(0, 10);
  const tomorrowKey = tomorrow.toISOString().slice(0, 10);

  if (key === todayKey) {
    return `Oggi • ${d.toLocaleDateString("it-IT", {
      day: "2-digit",
      month: "long",
      year: "numeric",
    })}`;
  }

  if (key === tomorrowKey) {
    return `Domani • ${d.toLocaleDateString("it-IT", {
      day: "2-digit",
      month: "long",
      year: "numeric",
    })}`;
  }

  return d.toLocaleDateString("it-IT", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

function sortTime(a: string | null, b: string | null) {
  const aa = String(a || "").trim();
  const bb = String(b || "").trim();
  return aa.localeCompare(bb);
}

function sortDate(a: string, b: string) {
  return a.localeCompare(b);
}

function FilterButton({
  active,
  label,
  count,
  onClick,
}: {
  active: boolean;
  label: string;
  count: number;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={[
        "inline-flex items-center gap-2 rounded-2xl border px-3 py-2 text-sm transition",
        active
          ? "border-cyan-500/30 bg-cyan-500/15 text-cyan-100"
          : "border-white/10 bg-white/[0.03] text-slate-300 hover:bg-white/[0.06]",
      ].join(" ")}
    >
      <span>{label}</span>
      <span
        className={[
          "rounded-full px-2 py-0.5 text-[11px]",
          active ? "bg-cyan-400/20 text-cyan-100" : "bg-white/5 text-slate-400",
        ].join(" ")}
      >
        {count}
      </span>
    </button>
  );
}

function InquiryCard({ item }: { item: Inquiry }) {
  return (
    <Link
      href={`/admin/events/manage/${encodeURIComponent(item.id)}`}
      prefetch={false}
      className="group block rounded-2xl border border-white/10 bg-white/[0.03] p-4 transition hover:bg-white/[0.05] focus:outline-none focus:ring-2 focus:ring-cyan-400/30"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <div className="text-sm font-semibold text-slate-100">
              {item.full_name || "Cliente"}
            </div>

            <span
              className={`rounded-full border px-2 py-0.5 text-[11px] ${statusChipCls(
                item.status,
              )}`}
            >
              {statusLabel(item.status)}
            </span>
          </div>

          <div className="mt-1 flex flex-wrap gap-3 text-xs text-slate-400">
            {item.preferred_date ? (
              <span className="inline-flex items-center gap-1">
                <Calendar className="h-3 w-3" />
                {item.preferred_date}
              </span>
            ) : null}

            {item.preferred_time ? <span>{item.preferred_time}</span> : null}

            {typeof item.guests_total === "number" ? (
              <span className="inline-flex items-center gap-1">
                <Users2 className="h-3 w-3" />
                {item.guests_total}
              </span>
            ) : null}
          </div>

          <div className="mt-2 flex flex-wrap gap-3 text-xs text-slate-500">
            {item.phone ? (
              <span className="inline-flex items-center gap-1">
                <Phone className="h-3 w-3" />
                {item.phone}
              </span>
            ) : null}

            {item.email ? (
              <span className="inline-flex items-center gap-1">
                <Mail className="h-3 w-3" />
                {item.email}
              </span>
            ) : null}
          </div>

          {item.message ? (
            <div className="mt-2 line-clamp-2 text-xs text-slate-400">
              {item.message}
            </div>
          ) : null}
        </div>

        <div className="inline-flex shrink-0 items-center gap-1 text-xs text-slate-400 transition group-hover:text-slate-200">
          Apri <ArrowRight className="h-4 w-4" />
        </div>
      </div>
    </Link>
  );
}

function DateSection({
  dateKey,
  list,
}: {
  dateKey: string;
  list: Inquiry[];
}) {
  if (!list.length) return null;

  return (
    <section className="mt-5">
      <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-200">
        <ChevronRight className="h-4 w-4 text-slate-500" />
        <span>{formatDateLabel(dateKey)}</span>
        <span className="rounded-full bg-white/5 px-2 py-0.5 text-[11px] font-normal text-slate-400">
          {list.length}
        </span>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        {list.map((item) => (
          <InquiryCard key={item.id} item={item} />
        ))}
      </div>
    </section>
  );
}

export default function EventsManagePage() {
  const [rows, setRows] = useState<Inquiry[]>([]);
  const [loading, setLoading] = useState(true);
  const [timeFilter, setTimeFilter] = useState<TimeFilter>("all");

  useEffect(() => {
    async function load() {
      const { data, error } = await supabase
        .from("event_inquiries")
        .select(
          "id,full_name,phone,email,guests_total,preferred_date,preferred_time,status,message,event_id",
        )
        .order("preferred_date", { ascending: true })
        .order("preferred_time", { ascending: true });

      if (!error && data) {
        setRows(data as Inquiry[]);
      }

      setLoading(false);
    }

    void load();
  }, []);

  const counts = useMemo(() => {
    let today = 0;
    let future = 0;
    let past = 0;

    for (const r of rows) {
      const kind = groupDateKind(r.preferred_date);
      if (kind === "today") today += 1;
      else if (kind === "future") future += 1;
      else past += 1;
    }

    return {
      all: rows.length,
      today,
      future,
      past,
    };
  }, [rows]);

  const filteredRows = useMemo(() => {
    if (timeFilter === "all") return rows;
    return rows.filter((r) => groupDateKind(r.preferred_date) === timeFilter);
  }, [rows, timeFilter]);

  const groupedByDate = useMemo(() => {
    const map = new Map<string, Inquiry[]>();

    for (const row of filteredRows) {
      const key = String(row.preferred_date || "9999-12-31").trim() || "9999-12-31";
      const current = map.get(key) || [];
      current.push(row);
      map.set(key, current);
    }

    const keys = Array.from(map.keys()).sort(sortDate);

    return keys.map((dateKey) => {
      const list = [...(map.get(dateKey) || [])].sort((a, b) =>
        sortTime(a.preferred_time, b.preferred_time),
      );

      return { dateKey, list };
    });
  }, [filteredRows]);

  return (
    <div className="mx-auto max-w-6xl">
      <header className="mb-6">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04]">
            <LayoutList className="h-5 w-5 text-slate-200" />
          </div>

          <div>
            <h1 className="text-2xl font-black text-slate-50">Schede Evento</h1>

            <p className="mt-1 text-sm text-slate-400">
              Agenda operativa eventi: passati, di oggi e futuri, con accesso
              diretto alla scheda completa.
            </p>
          </div>
        </div>
      </header>

      <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="text-xs uppercase tracking-[0.18em] text-slate-500">
              Vista temporale
            </div>
            <div className="mt-1 text-sm text-slate-300">
              Seleziona il perimetro operativo da leggere come agenda.
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <FilterButton
              active={timeFilter === "all"}
              label="Tutte"
              count={counts.all}
              onClick={() => setTimeFilter("all")}
            />
            <FilterButton
              active={timeFilter === "today"}
              label="Oggi"
              count={counts.today}
              onClick={() => setTimeFilter("today")}
            />
            <FilterButton
              active={timeFilter === "future"}
              label="Future"
              count={counts.future}
              onClick={() => setTimeFilter("future")}
            />
            <FilterButton
              active={timeFilter === "past"}
              label="Passate"
              count={counts.past}
              onClick={() => setTimeFilter("past")}
            />
          </div>
        </div>
      </section>

      {loading ? (
        <div className="mt-6 text-sm text-slate-400">Caricamento eventi…</div>
      ) : groupedByDate.length ? (
        <div className="mt-2">
          {groupedByDate.map((group) => (
            <DateSection
              key={group.dateKey}
              dateKey={group.dateKey}
              list={group.list}
            />
          ))}
        </div>
      ) : (
        <div className="mt-6 rounded-3xl border border-white/10 bg-white/[0.03] p-6 text-sm text-slate-400">
          Nessuna scheda evento presente per il filtro selezionato.
        </div>
      )}
    </div>
  );
}