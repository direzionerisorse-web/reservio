"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Calendar, Users2, Phone, Mail, ArrowRight } from "lucide-react";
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

function groupDate(date: string | null) {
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

function InquiryCard({ item }: { item: Inquiry }) {
  return (
    <Link
      href={`/admin/events/manage/${encodeURIComponent(item.id)}`}
      prefetch={false}
      className="group block rounded-2xl border border-white/10 bg-white/[0.03] p-4 transition hover:bg-white/[0.05] focus:outline-none focus:ring-2 focus:ring-cyan-400/30"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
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

function InquirySection({
  title,
  list,
}: {
  title: string;
  list: Inquiry[];
}) {
  if (!list.length) return null;

  return (
    <section className="mt-6">
      <h2 className="mb-3 text-sm uppercase tracking-wider text-slate-400">
        {title}
      </h2>

      <div className="grid gap-3 md:grid-cols-2">
        {list.map((x) => (
          <InquiryCard key={x.id} item={x} />
        ))}
      </div>
    </section>
  );
}

export default function EventsManagePage() {
  const [rows, setRows] = useState<Inquiry[]>([]);
  const [loading, setLoading] = useState(true);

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

  const grouped = useMemo(() => {
    const past: Inquiry[] = [];
    const today: Inquiry[] = [];
    const future: Inquiry[] = [];

    for (const r of rows) {
      const g = groupDate(r.preferred_date);

      if (g === "past") past.push(r);
      else if (g === "today") today.push(r);
      else future.push(r);
    }

    return { past, today, future };
  }, [rows]);

  return (
    <div className="mx-auto max-w-6xl">
      <header className="mb-6">
        <h1 className="text-2xl font-black text-slate-50">Schede Evento</h1>

        <p className="mt-1 text-sm text-slate-400">
          Centro operativo eventi: clienti, date, pax, contatti e stato
          preventivo.
        </p>
      </header>

      {loading ? (
        <div className="text-sm text-slate-400">Caricamento eventi…</div>
      ) : (
        <>
          <InquirySection title="Oggi" list={grouped.today} />
          <InquirySection title="Prossimi eventi" list={grouped.future} />
          <InquirySection title="Eventi passati" list={grouped.past} />
        </>
      )}
    </div>
  );
}