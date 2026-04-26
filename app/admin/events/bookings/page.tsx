"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRestaurantStore } from "@/lib/store";
import {
  ArrowLeft,
  CalendarCheck2,
  CalendarDays,
  Clock3,
  FileText,
  Loader2,
  RefreshCw,
  Search,
  Sparkles,
  Users2,
  Phone,
  Mail,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";

type EventInquiryRowRaw = {
  id?: string | null;
  restaurant_id?: string | null;
  full_name?: string | null;
  phone?: string | null;
  email?: string | null;
  preferred_date?: string | null;
  preferred_time?: string | null;
  guests_total?: number | string | null;
  status?: string | null;
  message?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
};

type EventsManageApiResponse = {
  ok?: boolean;
  rows?: EventInquiryRowRaw[];
  inquiries?: EventInquiryRowRaw[];
  data?: EventInquiryRowRaw[];
  count?: number;
  error?: string;
  message?: string;
  reason?: string;
};

type EventBookingRow = {
  id: string;
  restaurantId: string;
  customerName: string;
  phone: string;
  email: string;
  eventDate: string;
  eventTime: string;
  guestsTotal: number | null;
  status: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
};

type TimeFilter = "today" | "future" | "past" | "all";

function safeText(value: unknown) {
  return String(value || "").trim();
}

function safeNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;

  if (typeof value === "string") {
    const parsed = Number(value.replace(",", ".").trim());
    return Number.isFinite(parsed) ? parsed : null;
  }

  return null;
}

function normalizeEventRow(raw: EventInquiryRowRaw): EventBookingRow | null {
  const id = safeText(raw.id);
  if (!id) return null;

  return {
    id,
    restaurantId: safeText(raw.restaurant_id),
    customerName: safeText(raw.full_name) || "Cliente da definire",
    phone: safeText(raw.phone),
    email: safeText(raw.email),
    eventDate: safeText(raw.preferred_date),
    eventTime: safeText(raw.preferred_time),
    guestsTotal: safeNumber(raw.guests_total),
    status: safeText(raw.status).toLowerCase() || "new",
    notes: safeText(raw.message),
    createdAt: safeText(raw.created_at),
    updatedAt: safeText(raw.updated_at),
  };
}

function formatDateItalian(value: string) {
  const raw = value.trim();
  if (!raw) return "Data da definire";

  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return raw;

  return new Intl.DateTimeFormat("it-IT", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

function formatTimeLabel(value: string) {
  const raw = value.trim();
  return raw || "Ora da definire";
}

function getTodayIsoDate() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getStatusBadge(status: string) {
  if (status === "confirmed") {
    return {
      label: "Confermato",
      className:
        "border-emerald-500/30 bg-emerald-500/10 text-emerald-100",
    };
  }

  if (status === "contacted") {
    return {
      label: "In lavorazione",
      className: "border-amber-500/30 bg-amber-500/10 text-amber-100",
    };
  }

  if (status === "closed") {
    return {
      label: "Chiuso",
      className: "border-slate-500/30 bg-slate-500/10 text-slate-200",
    };
  }

  if (status === "cancelled") {
    return {
      label: "Annullato",
      className: "border-rose-500/30 bg-rose-500/10 text-rose-100",
    };
  }

  return {
    label: "Da gestire",
    className: "border-cyan-500/30 bg-cyan-500/10 text-cyan-100",
  };
}

function getServiceMomentLabel(value: string) {
  const raw = value.trim();
  if (!raw) return "Orario da definire";

  const [hh] = raw.split(":");
  const hour = Number.parseInt(hh || "", 10);

  if (!Number.isFinite(hour)) return raw;
  if (hour < 12) return `${raw} • Mattina`;
  if (hour < 17) return `${raw} • Pranzo`;
  if (hour < 21) return `${raw} • Aperitivo / Cena`;
  return `${raw} • Cena`;
}

async function fetchConfirmedEventBookings(input: {
  restaurantId: string;
}): Promise<EventBookingRow[]> {
  const qp = new URLSearchParams();
  qp.set("restaurantId", input.restaurantId);
  qp.set("status", "confirmed");
  qp.set("time", "all");
  qp.set("page", "1");
  qp.set("pageSize", "250");

  const res = await fetch(`/api/events/manage?${qp.toString()}`, {
    method: "GET",
    cache: "no-store",
  });

  let payload: EventsManageApiResponse | null = null;

  try {
    payload = (await res.json()) as EventsManageApiResponse;
  } catch {
    // La risposta non è JSON: gestiamo sotto con messaggio pulito.
  }

  if (!res.ok || payload?.ok === false) {
    throw new Error(
      payload?.error ||
        payload?.message ||
        payload?.reason ||
        `Caricamento agenda eventi non riuscito. Codice ${res.status}`,
    );
  }

  const sourceRows = Array.isArray(payload?.rows)
    ? payload.rows
    : Array.isArray(payload?.inquiries)
      ? payload.inquiries
      : Array.isArray(payload?.data)
        ? payload.data
        : [];

  return sourceRows
    .map((row) => normalizeEventRow(row))
    .filter((row): row is EventBookingRow => row !== null)
    .filter((row) => row.status === "confirmed")
    .sort((a, b) => {
      const byDate = a.eventDate.localeCompare(b.eventDate);
      if (byDate !== 0) return byDate;
      return a.eventTime.localeCompare(b.eventTime);
    });
}

export default function EventsBookingsPage() {
  const activeRestaurantId = useRestaurantStore((s: any) => {
    return (s?.restaurantId || s?.restaurant_id || s?.selectedRestaurantId || "")
      .toString()
      .trim();
  });

  const restaurantDisplayName = useRestaurantStore((s: any) => {
    return (
      s?.restaurantName ||
      s?.restaurant_name ||
      s?.selectedRestaurantName ||
      s?.name ||
      ""
    )
      .toString()
      .trim();
  });

  const [rows, setRows] = useState<EventBookingRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshBusy, setRefreshBusy] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [search, setSearch] = useState("");
  const [timeFilter, setTimeFilter] = useState<TimeFilter>("future");

  const todayIso = useMemo(() => getTodayIsoDate(), []);

  const loadBookings = useCallback(async (showSpinner = true) => {
    if (!activeRestaurantId) {
      setRows([]);
      setLoadError("Ristorante non disponibile. Rientra dal contesto corretto.");
      setLoading(false);
      setRefreshBusy(false);
      return;
    }

    if (showSpinner) setLoading(true);
    setRefreshBusy(true);
    setLoadError("");

    try {
      const normalized = await fetchConfirmedEventBookings({
        restaurantId: activeRestaurantId,
      });

      setRows(normalized);
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Caricamento agenda eventi non riuscito.";

      setRows([]);
      setLoadError(message);
    } finally {
      setLoading(false);
      setRefreshBusy(false);
    }
  }, [activeRestaurantId]);

  useEffect(() => {
    void loadBookings(true);
  }, [loadBookings]);

  const filteredRows = useMemo(() => {
    const query = search.trim().toLowerCase();

    return rows.filter((row) => {
      const date = row.eventDate.trim();
      const matchesTime =
        timeFilter === "all"
          ? true
          : timeFilter === "today"
            ? date === todayIso
            : timeFilter === "future"
              ? !!date && date >= todayIso
              : !!date && date < todayIso;

      if (!matchesTime) return false;

      if (!query) return true;

      const haystack = [
        row.customerName,
        row.phone,
        row.email,
        row.eventDate,
        row.eventTime,
        row.notes,
      ]
        .join(" ")
        .toLowerCase();

      return haystack.includes(query);
    });
  }, [rows, search, timeFilter, todayIso]);

  const totalGuests = useMemo(() => {
    return filteredRows.reduce((sum, row) => sum + (row.guestsTotal || 0), 0);
  }, [filteredRows]);

  const todayCount = useMemo(() => {
    return rows.filter((row) => row.eventDate === todayIso).length;
  }, [rows, todayIso]);

  const todayGuests = useMemo(() => {
    return rows
      .filter((row) => row.eventDate === todayIso)
      .reduce((sum, row) => sum + (row.guestsTotal || 0), 0);
  }, [rows, todayIso]);

  return (
    <div className="mx-auto max-w-6xl">
      <header className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <Link
            href="/admin/events"
            className="inline-flex items-center gap-2 text-sm text-slate-400 transition hover:text-cyan-200"
          >
            <ArrowLeft className="h-4 w-4" />
            Torna a Eventi & Preventivi
          </Link>

          <div className="mt-3 flex items-start gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-cyan-500/20 bg-gradient-to-br from-cyan-500/15 to-emerald-500/10 shadow-[0_10px_30px_rgba(8,145,178,0.12)]">
              <CalendarCheck2 className="h-5 w-5 text-cyan-100" />
            </div>

            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-cyan-500/20 bg-cyan-500/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-cyan-200">
                <Sparkles className="h-3.5 w-3.5" />
                Agenda Eventi
              </div>

              <h1 className="mt-3 text-2xl font-black text-slate-50">
                Agenda eventi confermati
              </h1>

              <p className="mt-1 text-sm text-slate-400">
                Vista rapida del calendario eventi per sala, servizio e accoglienza.
              </p>

              <p className="mt-2 text-xs text-slate-500">
                {restaurantDisplayName || "Ristorante attivo"} • solo eventi confermati
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void loadBookings(false)}
            disabled={refreshBusy}
            className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.05] px-4 py-2 text-sm text-slate-100 transition hover:bg-white/[0.08] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {refreshBusy ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <RefreshCw className="h-4 w-4" />
            )}
            Aggiorna agenda
          </button>

          <Link
            href="/admin/events/manage"
            className="inline-flex items-center gap-2 rounded-2xl border border-cyan-500/30 bg-cyan-500/10 px-4 py-2 text-sm text-cyan-100 transition hover:bg-cyan-500/15"
          >
            <FileText className="h-4 w-4" />
            Vai alle schede evento
          </Link>
        </div>
      </header>

      {(loadError || loading) && (
        <section className="mb-6 grid gap-3">
          {loading ? (
            <div className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-slate-300">
              <Loader2 className="h-4 w-4 animate-spin" />
              Caricamento agenda eventi in corso…
            </div>
          ) : null}

          {loadError ? (
            <div className="inline-flex items-center gap-2 rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-100">
              <AlertTriangle className="h-4 w-4" />
              {loadError}
            </div>
          ) : null}
        </section>
      )}

      <section className="grid gap-4 md:grid-cols-4">
        <div className="rounded-3xl border border-cyan-500/15 bg-gradient-to-br from-cyan-500/[0.06] via-white/[0.03] to-white/[0.02] p-5">
          <div className="mb-3 inline-flex items-center gap-2 text-xs uppercase tracking-[0.18em] text-cyan-200">
            <CalendarDays className="h-4 w-4" />
            Eventi visibili
          </div>
          <div className="text-3xl font-black text-slate-50">{filteredRows.length}</div>
          <p className="mt-2 text-sm text-slate-400">
            Eventi nel filtro attuale.
          </p>
        </div>

        <div className="rounded-3xl border border-emerald-500/15 bg-gradient-to-br from-emerald-500/[0.06] via-white/[0.03] to-white/[0.02] p-5">
          <div className="mb-3 inline-flex items-center gap-2 text-xs uppercase tracking-[0.18em] text-emerald-200">
            <Users2 className="h-4 w-4" />
            Coperti previsti
          </div>
          <div className="text-3xl font-black text-slate-50">{totalGuests}</div>
          <p className="mt-2 text-sm text-slate-400">
            Somma coperti del filtro attuale.
          </p>
        </div>

        <div className="rounded-3xl border border-fuchsia-500/15 bg-gradient-to-br from-fuchsia-500/[0.06] via-white/[0.03] to-white/[0.02] p-5">
          <div className="mb-3 inline-flex items-center gap-2 text-xs uppercase tracking-[0.18em] text-fuchsia-200">
            <CalendarCheck2 className="h-4 w-4" />
            Oggi
          </div>
          <div className="text-3xl font-black text-slate-50">{todayCount}</div>
          <p className="mt-2 text-sm text-slate-400">
            Eventi previsti nella giornata.
          </p>
        </div>

        <div className="rounded-3xl border border-amber-500/15 bg-gradient-to-br from-amber-500/[0.06] via-white/[0.03] to-white/[0.02] p-5">
          <div className="mb-3 inline-flex items-center gap-2 text-xs uppercase tracking-[0.18em] text-amber-200">
            <Users2 className="h-4 w-4" />
            Coperti oggi
          </div>
          <div className="text-3xl font-black text-slate-50">{todayGuests}</div>
          <p className="mt-2 text-sm text-slate-400">
            Coperti attesi per il servizio di oggi.
          </p>
        </div>
      </section>

      <section className="mt-6 rounded-3xl border border-white/10 bg-white/[0.03] p-5">
        <div className="grid gap-4 lg:grid-cols-[1.3fr_auto]">
          <label className="flex flex-col gap-2">
            <span className="text-xs uppercase tracking-[0.18em] text-slate-400">
              Cerca cliente, data, contatto o nota
            </span>
            <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-black/10 px-4 py-3">
              <Search className="h-4 w-4 text-slate-500" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Es. Rossi, 2026-03-20, 50 pax, compleanno…"
                className="w-full bg-transparent text-sm text-slate-100 outline-none placeholder:text-slate-500"
              />
            </div>
          </label>

          <div>
            <div className="mb-2 text-xs uppercase tracking-[0.18em] text-slate-400">
              Periodo
            </div>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  ["today", "Oggi"],
                  ["future", "In arrivo"],
                  ["past", "Passati"],
                  ["all", "Tutti"],
                ] as Array<[TimeFilter, string]>
              ).map(([value, label]) => {
                const active = timeFilter === value;

                return (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setTimeFilter(value)}
                    className={[
                      "rounded-2xl border px-4 py-2 text-sm transition",
                      active
                        ? "border-cyan-500/30 bg-cyan-500/10 text-cyan-100"
                        : "border-white/10 bg-white/[0.05] text-slate-300 hover:bg-white/[0.08]",
                    ].join(" ")}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      <section className="mt-6 rounded-3xl border border-white/10 bg-white/[0.03] p-5">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <div className="text-xs uppercase tracking-[0.18em] text-slate-400">
              Servizi in agenda
            </div>
            <div className="mt-1 text-sm text-slate-300">
              Colpo d’occhio su data, cliente, coperti e stato evento.
            </div>
          </div>

          <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/10 px-4 py-2 text-sm text-emerald-100">
            Confermati: {rows.length}
          </div>
        </div>

        {filteredRows.length ? (
          <div className="grid gap-4">
            {filteredRows.map((row) => {
              const badge = getStatusBadge(row.status);

              return (
                <article
                  key={row.id}
                  className="rounded-3xl border border-white/10 bg-black/10 p-4"
                >
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-lg font-bold text-slate-50">
                          {row.customerName}
                        </h2>

                        <span
                          className={[
                            "inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold",
                            badge.className,
                          ].join(" ")}
                        >
                          {badge.label}
                        </span>
                      </div>

                      <div className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                        <div className="rounded-2xl border border-cyan-500/15 bg-cyan-500/[0.06] p-3">
                          <div className="text-[11px] uppercase tracking-[0.16em] text-cyan-200/80">
                            Data
                          </div>
                          <div className="mt-1 text-sm font-semibold text-slate-100">
                            {formatDateItalian(row.eventDate)}
                          </div>
                        </div>

                        <div className="rounded-2xl border border-amber-500/15 bg-amber-500/[0.06] p-3">
                          <div className="text-[11px] uppercase tracking-[0.16em] text-amber-200/80">
                            Servizio
                          </div>
                          <div className="mt-1 text-sm font-semibold text-slate-100">
                            {getServiceMomentLabel(row.eventTime)}
                          </div>
                        </div>

                        <div className="rounded-2xl border border-emerald-500/15 bg-emerald-500/[0.06] p-3">
                          <div className="text-[11px] uppercase tracking-[0.16em] text-emerald-200/80">
                            Coperti
                          </div>
                          <div className="mt-1 text-sm font-semibold text-slate-100">
                            {row.guestsTotal ?? "Da definire"}
                          </div>
                        </div>

                        <div className="rounded-2xl border border-violet-500/15 bg-violet-500/[0.06] p-3">
                          <div className="text-[11px] uppercase tracking-[0.16em] text-violet-200/80">
                            Scheda evento
                          </div>
                          <div className="mt-1 truncate text-sm font-semibold text-slate-100">
                            {row.id}
                          </div>
                        </div>
                      </div>

                      {(row.phone || row.email) ? (
                        <div className="mt-3 flex flex-wrap gap-2">
                          {row.phone ? (
                            <div className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.04] px-3 py-2 text-sm text-slate-300">
                              <Phone className="h-4 w-4 text-slate-500" />
                              {row.phone}
                            </div>
                          ) : null}

                          {row.email ? (
                            <div className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.04] px-3 py-2 text-sm text-slate-300">
                              <Mail className="h-4 w-4 text-slate-500" />
                              {row.email}
                            </div>
                          ) : null}
                        </div>
                      ) : null}

                      {row.notes ? (
                        <div className="mt-3 rounded-2xl border border-white/10 bg-white/[0.03] p-3">
                          <div className="text-[11px] uppercase tracking-[0.16em] text-slate-500">
                            Nota cliente
                          </div>
                          <div className="mt-1 whitespace-pre-wrap text-sm leading-6 text-slate-300">
                            {row.notes}
                          </div>
                        </div>
                      ) : null}
                    </div>

                    <div className="flex w-full flex-col gap-2 lg:w-auto">
                      <Link
                        href={`/admin/events/manage/${encodeURIComponent(row.id)}`}
                        className="inline-flex items-center justify-center gap-2 rounded-2xl border border-cyan-500/30 bg-cyan-500/10 px-4 py-2 text-sm text-cyan-100 transition hover:bg-cyan-500/15"
                      >
                        <FileText className="h-4 w-4" />
                        Apri scheda evento
                      </Link>

                      <div className="inline-flex items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white/[0.05] px-4 py-2 text-sm text-slate-300">
                        <Clock3 className="h-4 w-4" />
                        {formatTimeLabel(row.eventTime)}
                      </div>

                      <div className="inline-flex items-center justify-center gap-2 rounded-2xl border border-emerald-500/20 bg-emerald-500/10 px-4 py-2 text-sm text-emerald-100">
                        <CheckCircle2 className="h-4 w-4" />
                        Sala pronta da organizzare
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="rounded-3xl border border-dashed border-white/10 bg-black/10 p-8 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04]">
              <CalendarCheck2 className="h-6 w-6 text-slate-400" />
            </div>

            <h3 className="mt-4 text-lg font-bold text-slate-100">
              Nessun evento trovato
            </h3>

            <p className="mt-2 text-sm text-slate-400">
              Nessun evento confermato corrisponde ai filtri attuali.
            </p>
          </div>
        )}
      </section>

      <section className="mt-6 rounded-3xl border border-dashed border-fuchsia-500/20 bg-gradient-to-br from-fuchsia-500/[0.05] to-white/[0.02] p-5">
        <div className="mb-2 text-xs uppercase tracking-[0.18em] text-fuchsia-200">
          Lettura rapida per il ristorante
        </div>

        <p className="text-sm text-slate-300">
          Questa vista è pensata per avere subito sotto mano eventi confermati,
          coperti previsti e accesso rapido alle schede, senza rumore tecnico
          o terminologia da sviluppo.
        </p>
      </section>
    </div>
  );
}