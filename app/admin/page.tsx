// app/admin/page.tsx
"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Users,
  CheckCircle2,
  Hourglass,
  ListChecks,
  PhoneCall,
  Printer,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import { supabase } from "@/lib/supabaseClient";
import { normalizeReservationStatus } from "@/lib/reservations/core";

type ReservationStatus =
  | "confirmed"
  | "pending"
  | "completed"
  | "cancelled"
  | "waiting_list"
  | "arriving"
  | "no_show";

interface Reservation {
  id: string;
  restaurant_id?: string | null;
  name: string;
  date: string;
  time: string;
  guests: number;
  status: ReservationStatus;
  area?: string;
}

interface Area {
  id: string;
  restaurant_id?: string | null;
  name: string;
  max_tables: number;
  max_capacity: number;
}

interface WaitingListItem {
  id: string;
  restaurant_id?: string | null;
  reservation_date: string;
}

/* Data in stile italiano elegante */
function formatItalianToday(dateStr: string) {
  const d = new Date(dateStr);
  return d.toLocaleDateString("it-IT", {
    weekday: "long",
    day: "2-digit",
    month: "long",
  });
}

function getBarColor(percent: number) {
  if (percent >= 90) return "from-red-400 to-orange-400";
  if (percent >= 70) return "from-amber-400 to-yellow-300";
  return "from-cyan-400 to-emerald-400";
}

// ============================================================
// DBRaw → UI normalizers (no cast bugiardi)
// ============================================================

function isRecord(x: unknown): x is Record<string, unknown> {
  return !!x && typeof x === "object" && !Array.isArray(x);
}

function asArray(x: unknown): unknown[] {
  return Array.isArray(x) ? x : [];
}

function asString(x: unknown): string | null {
  return typeof x === "string" ? x : null;
}

function asNumber(x: unknown): number | null {
  if (typeof x === "number") return Number.isFinite(x) ? x : null;
  if (typeof x === "string" && x.trim() !== "") {
    const n = Number(x);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

function toReservationStatus(v: unknown): ReservationStatus {
  const normalized = normalizeReservationStatus(v);
  if (normalized !== "unknown") return normalized;
  // fail-closed: se arriva qualcosa di nuovo dal DB, lo tratto come pending
  return "pending";
}

// -------- MAPPERS (2030-ready: DB -> UI model) --------

function rowToReservationUI(raw: unknown): Reservation | null {
  if (!isRecord(raw)) return null;

  const id = asString(raw.id);
  if (!id) return null;

  const restaurant_id = asString(raw.restaurant_id);
  const name = asString(raw.name) ?? "";
  const date = asString(raw.date) ?? "";
  const time = asString(raw.time) ?? "";

  // Legacy compat: pax | guests | (adults+children)
  const pax =
    asNumber(raw.pax) ??
    asNumber(raw.guests) ??
    ((asNumber(raw.adults) ?? 0) + (asNumber(raw.children) ?? 0));

  // tenant-safe / legacy-safe:
  // preferisci area_id, poi area (che può essere id o nome legacy)
  const areaIdRaw = asString(raw.area_id);
  const areaLegacyRaw = asString(raw.area);

  const area =
    areaIdRaw && areaIdRaw.trim()
      ? areaIdRaw.trim()
      : areaLegacyRaw && areaLegacyRaw.trim()
        ? areaLegacyRaw.trim()
        : undefined;

  return {
    id,
    restaurant_id,
    name,
    date,
    time,
    guests: Number(pax ?? 0) || 0,
    status: toReservationStatus(raw.status),
    area,
  };
}

function rowToAreaUI(raw: unknown): Area | null {
  if (!isRecord(raw)) return null;

  const id = asString(raw.id);
  if (!id) return null;

  const restaurant_id = asString(raw.restaurant_id);
  const name = asString(raw.name) ?? "";

  // Alcuni schema hanno max_tables nullable + max_capacity potrebbe non esistere.
  const maxTables = asNumber(raw.max_tables) ?? 0;
  const maxCapacity = asNumber(raw.max_capacity) ?? 0;

  return {
    id,
    restaurant_id,
    name,
    max_tables: Number(maxTables) || 0,
    max_capacity: Number(maxCapacity) || 0,
  };
}

function rowToWaitingListUI(raw: unknown): WaitingListItem | null {
  if (!isRecord(raw)) return null;

  const id = asString(raw.id);
  if (!id) return null;

  const restaurant_id = asString(raw.restaurant_id);
  const reservation_date = asString(raw.reservation_date) ?? "";

  return {
    id,
    restaurant_id,
    reservation_date,
  };
}

function isOperationalReservation(r: Reservation): boolean {
  return (
    r.status !== "cancelled" &&
    r.status !== "waiting_list" &&
    r.status !== "no_show"
  );
}
export default function DashboardStandalone() {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [areas, setAreas] = useState<Area[]>([]);
  const [waitingList, setWaitingList] = useState<WaitingListItem[]>([]);

  const restaurantId = useMemo(() => {
    if (typeof window === "undefined") return null;
    try {
      const raw =
        window.localStorage.getItem("active-restaurant-id") ||
        document.cookie
          .split("; ")
          .find((row) => row.startsWith("active-restaurant-id="))
          ?.split("=")[1] ||
        null;
      return raw ? decodeURIComponent(raw).trim() : null;
    } catch {
      return null;
    }
  }, []);

  const today = new Date().toISOString().split("T")[0];

  // ======== SEARCH & FILTRI (barra + popup) ========
  const [search, setSearch] = useState("");
  const [showFilters, setShowFilters] = useState(false);
  const [selectedArea, setSelectedArea] = useState<"all" | string>("all");
  const [selectedStatus, setSelectedStatus] = useState<
    "all" | ReservationStatus
  >("all");
  const [selectedTime, setSelectedTime] = useState<"all" | string>("all");
  const [selectedDateMode, setSelectedDateMode] = useState<
    "today" | "tomorrow" | "custom"
  >("today");
  const [customDate, setCustomDate] = useState("");

  /* ===============================
     FETCH + REALTIME
     =============================== */
  useEffect(() => {
    let active = true;

    const load = async () => {
      setLoading(true);

      if (!restaurantId) {
        setReservations([]);
        setAreas([]);
        setWaitingList([]);
        setLoading(false);
        return;
      }

      const [res1, res2, res3] = await Promise.all([
        supabase
          .from("reservations")
          .select("*")
          .eq("restaurant_id", restaurantId)
          .eq("date", today),
        supabase
          .from("restaurant_areas")
          .select("*")
          .eq("restaurant_id", restaurantId)
          .order("name"),
        supabase
          .from("waiting_list")
          .select("*")
          .eq("restaurant_id", restaurantId)
          .eq("reservation_date", today),
      ]);

      if (!active) return;

      // Normalizzazione: DBRaw (unknown) → UI (typed) senza cast bugiardi
      const rUI: Reservation[] = [];
      for (const item of asArray(res1.data)) {
        const ui = rowToReservationUI(item);
        if (ui) rUI.push(ui);
      }

      const aUI: Area[] = [];
      for (const item of asArray(res2.data)) {
        const ui = rowToAreaUI(item);
        if (ui) aUI.push(ui);
      }

      const wUI: WaitingListItem[] = [];
      for (const item of asArray(res3.data)) {
        const ui = rowToWaitingListUI(item);
        if (ui) wUI.push(ui);
      }

      setReservations(rUI);
      setAreas(aUI);
      setWaitingList(wUI);

      setLoading(false);
    };

    load();

    const channel = supabase
      .channel("dashboard-realtime")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "reservations" },
        (payload) => {
          // Per DELETE Supabase mette la riga in payload.old
          const raw =
            payload.eventType === "DELETE" ? payload.old : payload.new;

          const ui = rowToReservationUI(raw);
          if (!ui) return;

          // Riguarda solo il giorno di oggi
          if (!ui.date || ui.date !== today) return;

          if (ui.restaurant_id && restaurantId && ui.restaurant_id !== restaurantId) {
            return;
          }

          setReservations((old) => {
            const no = old.filter((x) => x.id !== ui.id);
            if (payload.eventType === "DELETE") return no;
            return [...no, ui];
          });
        },
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "waiting_list" },
        (payload) => {
          const raw =
            payload.eventType === "DELETE" ? payload.old : payload.new;

          const ui = rowToWaitingListUI(raw);
          if (!ui) return;

          if (!ui.reservation_date || ui.reservation_date !== today) return;

          if (ui.restaurant_id && restaurantId && ui.restaurant_id !== restaurantId) {
            return;
          }

          setWaitingList((old) => {
            const no = old.filter((x) => x.id !== ui.id);
            if (payload.eventType === "DELETE") return no;
            return [...no, ui];
          });
        },
      )
      .subscribe();

    return () => {
      active = false;
      channel.unsubscribe();
    };
  }, [today, restaurantId]);

  /* ===============================
     STATS
     =============================== */
  const todays = useMemo(
    () => reservations.filter((r) => r.date === today),
    [reservations, today],
  );
  const operationalTodays = useMemo(
    () => todays.filter(isOperationalReservation),
    [todays],
  );

  const totalGuests = operationalTodays.reduce((s, r) => s + (r.guests || 0), 0);
  const confirmed = todays.filter((r) => r.status === "confirmed").length;
  const pending = todays.filter((r) => r.status === "pending").length;
  const waitingCount = waitingList.length;

  const totalTables = areas.reduce((s, a) => s + (a.max_tables || 0), 0);
  const usedTables = operationalTodays.length;
  const freeTables = Math.max(totalTables - usedTables, 0);

  // Occupazione per area
  const areaData = areas.map((a) => {
    const list = operationalTodays.filter((r) => r.area === a.id);
    const guests = list.reduce((s, r) => s + (r.guests || 0), 0);
    const tables = list.length;

    const guestsPct = a.max_capacity
      ? Math.round((guests / a.max_capacity) * 100)
      : 0;
    const tablesPct = a.max_tables
      ? Math.round((tables / a.max_tables) * 100)
      : 0;

    return { area: a, guests, guestsPct, tables, tablesPct };
  });

  const slots = Array.from(new Set(operationalTodays.map((r) => r.time))).sort();

  /* ===============================
     NAVIGAZIONE → /admin/prenotazioni
     =============================== */
  const goToReservationsWith = (extra: Record<string, string> = {}) => {
    const params = new URLSearchParams();
    params.set("date", today);
    Object.entries(extra).forEach(([k, v]) => {
      if (v) params.set(k, v);
    });
    router.push(`/admin/prenotazioni?${params.toString()}`);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();

    // Data
    if (selectedDateMode === "today") {
      params.set("date", today);
    } else if (selectedDateMode === "tomorrow") {
      const t = new Date();
      t.setDate(t.getDate() + 1);
      params.set("date", t.toISOString().split("T")[0]);
    } else if (selectedDateMode === "custom" && customDate) {
      params.set("date", customDate);
    }

    // Testo search
    if (search.trim()) {
      params.set("search", search.trim());
    }

    // Area
    if (selectedArea !== "all") {
      params.set("area", selectedArea);
    }

    // Status
    if (selectedStatus !== "all") {
      params.set("status", selectedStatus);
    }

    // Orario
    if (selectedTime !== "all") {
      params.set("time", selectedTime);
    }

    router.push(`/admin/prenotazioni?${params.toString()}`);
  };

  /* ===============================
     LOADING
     =============================== */
  if (loading) {
    return (
      <main className="min-h-screen bg-[#020617] flex items-center justify-center text-neutral-300 text-sm">
        Caricamento Dashboard WePax…
      </main>
    );
  }

  /* ===============================
     RENDER
     =============================== */
  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_top_left,#020617,#020617_40%,#000212_80%)] text-white px-6 md:px-10 py-8">
      {/* HEADER */}
      <header className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-6 border-b border-white/5">
        <div className="flex items-center gap-4">
          <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-cyan-400 via-sky-500 to-violet-500 shadow-lg shadow-cyan-500/40" />
          <div>
            <h1 className="text-3xl md:text-4xl font-black tracking-tight">
              OGGI{" "}
              <span className="ml-2 text-base font-semibold bg-gradient-to-r from-cyan-400 via-sky-300 to-violet-400 bg-clip-text text-transparent">
                Dashboard WePax
              </span>
            </h1>
            <p className="text-[11px] md:text-xs uppercase tracking-[0.22em] text-slate-400 mt-1">
              {formatItalianToday(today)}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => router.push("/admin/phone-calls")}
            className="inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2 border border-white/15 bg-slate-900/80 hover:bg-slate-800 text-slate-100 font-semibold text-sm transition-transform hover:-translate-y-[1px] active:translate-y-0"
          >
            <PhoneCall className="w-4 h-4" />
            Registro telefonate
          </button>
          <button
            onClick={() => window.print()}
            className="inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2 bg-cyan-500 hover:bg-cyan-400 text-black font-semibold shadow-lg shadow-cyan-500/40 text-sm transition-transform hover:-translate-y-[1px] active:translate-y-0"
          >
            <Printer className="w-4 h-4" />
            Stampa
          </button>
        </div>
      </header>

      {/* BARRA DI RICERCA + FILTRI (stile 3) */}
      <section className="mt-6 mb-6">
        <form
          onSubmit={handleSearchSubmit}
          className="rounded-2xl bg-[#020617]/90 border border-white/10 px-4 md:px-6 py-4 shadow-[0_18px_45px_rgba(15,23,42,0.9)]"
        >
          <div className="flex flex-col md:flex-row gap-3 md:items-center md:justify-between">
            {/* Input ricerca */}
            <div className="flex-1 flex items-center gap-3 rounded-xl bg-slate-900/80 border border-slate-700/70 px-3 py-2 focus-within:border-cyan-400/80 focus-within:ring-1 focus-within:ring-cyan-500/60 transition">
              <Search className="w-4 h-4 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cerca per nome cliente, telefono, note, area..."
                className="w-full bg-transparent outline-none text-sm placeholder:text-slate-500"
              />
            </div>

            <div className="flex gap-2 justify-end">
              <button
                type="button"
                onClick={() => setShowFilters((v) => !v)}
                className="inline-flex items-center gap-2 rounded-xl px-3 py-2 border border-white/15 bg-slate-900/70 text-xs md:text-sm text-slate-100 hover:bg-slate-800/80 transition"
              >
                <SlidersHorizontal className="w-4 h-4" />
                Filtri
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-xl px-4 py-2 bg-cyan-500 hover:bg-cyan-400 text-black font-semibold text-xs md:text-sm shadow-lg shadow-cyan-500/30 transition-transform hover:-translate-y-[1px] active:translate-y-0"
              >
                Cerca in Prenotazioni
              </button>
            </div>
          </div>

          {showFilters && (
            <div className="mt-4 grid grid-cols-1 md:grid-cols-4 gap-3 text-xs md:text-sm">
              {/* Data */}
              <div className="space-y-1">
                <p className="text-[11px] uppercase tracking-[0.18em] text-slate-400">
                  Data
                </p>
                <select
                  value={selectedDateMode}
                  onChange={(e) =>
                    setSelectedDateMode(
                      e.target.value as "today" | "tomorrow" | "custom",
                    )
                  }
                  className="w-full rounded-lg bg-slate-900 border border-slate-700 px-2 py-1.5 text-xs md:text-sm"
                >
                  <option value="today">Oggi</option>
                  <option value="tomorrow">Domani</option>
                  <option value="custom">Data specifica</option>
                </select>
                {selectedDateMode === "custom" && (
                  <input
                    type="date"
                    value={customDate}
                    onChange={(e) => setCustomDate(e.target.value)}
                    className="mt-1 w-full rounded-lg bg-slate-900 border border-slate-700 px-2 py-1.5 text-xs md:text-sm"
                  />
                )}
              </div>

              {/* Area */}
              <div className="space-y-1">
                <p className="text-[11px] uppercase tracking-[0.18em] text-slate-400">
                  Area
                </p>
                <select
                  value={selectedArea}
                  onChange={(e) => setSelectedArea(e.target.value)}
                  className="w-full rounded-lg bg-slate-900 border border-slate-700 px-2 py-1.5 text-xs md:text-sm"
                >
                  <option value="all">Tutte le aree</option>
                  {areas.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Stato */}
              <div className="space-y-1">
                <p className="text-[11px] uppercase tracking-[0.18em] text-slate-400">
                  Stato
                </p>
                <select
                  value={selectedStatus}
                  onChange={(e) =>
                    setSelectedStatus(
                      e.target.value as "all" | ReservationStatus,
                    )
                  }
                  className="w-full rounded-lg bg-slate-900 border border-slate-700 px-2 py-1.5 text-xs md:text-sm"
                >
                  <option value="all">Tutti</option>
                  <option value="confirmed">Confermate</option>
                  <option value="pending">In attesa</option>
                  <option value="completed">Completate</option>
                  <option value="cancelled">Annullate</option>
                  <option value="waiting_list">Lista d’attesa</option>
                </select>
              </div>

              {/* Orario */}
              <div className="space-y-1">
                <p className="text-[11px] uppercase tracking-[0.18em] text-slate-400">
                  Fascia oraria
                </p>
                <select
                  value={selectedTime}
                  onChange={(e) =>
                    setSelectedTime(e.target.value as "all" | string)
                  }
                  className="w-full rounded-lg bg-slate-900 border border-slate-700 px-2 py-1.5 text-xs md:text-sm"
                >
                  <option value="all">Tutte</option>
                  {slots.map((time) => (
                    <option key={time} value={time}>
                      {time}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}
        </form>
      </section>

      {/* KPI (con click → /admin/prenotazioni) */}
      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-6">
        <KpiCard
          title="Persone"
          value={totalGuests}
          subtitle={`${todays.length} prenotazione${
            todays.length === 1 ? "" : "i"
          } oggi`}
          icon={<Users className="w-5 h-5" />}
          color="cyan"
          onClick={() => goToReservationsWith({})}
        />
        <KpiCard
          title="Confermate"
          value={confirmed}
          subtitle="Prenotazioni confermate"
          icon={<CheckCircle2 className="w-5 h-5" />}
          color="emerald"
          onClick={() => goToReservationsWith({ status: "confirmed" })}
        />
        <KpiCard
          title="In Attesa"
          value={pending}
          subtitle="In verifica / da confermare"
          icon={<Hourglass className="w-5 h-5" />}
          color="amber"
          onClick={() => goToReservationsWith({ status: "pending" })}
        />
        <KpiCard
          title="Lista d’attesa"
          value={waitingCount}
          subtitle="Richieste in lista per oggi"
          icon={<ListChecks className="w-5 h-5" />}
          color="violet"
          onClick={() => goToReservationsWith({ status: "waiting_list" })}
        />
        <KpiCard
          title="Tavoli occupati"
          value={usedTables}
          subtitle={`${usedTables} / ${totalTables || 0} tavoli`}
          icon={<Users className="w-5 h-5" />}
          color="blue"
          onClick={() => goToReservationsWith({})}
          percent={totalTables ? Math.round((usedTables / totalTables) * 100) : 0}
        />
      </section>

      {/* AREE (cliccabili → filtra per area) */}
      <section className="mt-10 grid grid-cols-1 md:grid-cols-2 gap-6">
        {areaData.map((data) => (
          <AreaCard
            key={data.area.id}
            data={data}
            onClick={() => goToReservationsWith({ area: data.area.id })}
          />
        ))}
      </section>

      {/* PRENOTAZIONI PER ORARIO */}
      <section className="mt-10 rounded-2xl bg-[#020617] border border-white/5 px-6 py-5 shadow-[0_18px_45px_rgba(15,23,42,0.9)]">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-bold">
            Prenotazioni Oggi{" "}
            <span className="text-xs text-slate-400">(orario → area)</span>
          </h2>
        </div>

        {slots.length === 0 ? (
          <p className="text-center text-slate-400 py-6">
            Nessuna prenotazione per oggi.
          </p>
        ) : (
          slots.map((time) => {
            const list = operationalTodays.filter((r) => r.time === time);
            if (list.length === 0) return null;

            const totPax = list.reduce((s, r) => s + (r.guests || 0), 0);

            return (
              <div
                key={time}
                className="rounded-xl bg-slate-900/60 border border-white/5 px-4 py-3 mt-4"
              >
                <div className="flex items-center justify-between mb-2">
                  <p className="text-sm font-semibold text-slate-100">{time}</p>
                  <p className="text-xs text-slate-400">{totPax} pax totali</p>
                </div>

                <div className="flex flex-wrap gap-2 text-xs text-slate-300">
                  {list.map((r) => (
                    <span
                      key={r.id}
                      className="inline-flex items-center gap-2 rounded-full bg-slate-800/80 px-3 py-1 border border-slate-700/80"
                    >
                      <span className="font-semibold text-slate-100">
                        {r.name || "Cliente"}
                      </span>
                      <span className="text-slate-500">•</span>
                      <span className="font-semibold">
  {areas.find((a) => a.id === r.area)?.name ??
    (r.area && r.area.trim() ? r.area : "—")}
</span>
                      <span className="text-slate-400">{r.guests} pax</span>
                    </span>
                  ))}
                </div>
              </div>
            );
          })
        )}
      </section>

      {/* AVVISI SEMPLICI */}
      <section className="mt-8 mb-4">
        <div className="rounded-2xl bg-[#020617] border border-white/5 px-6 py-5 shadow-[0_18px_45px_rgba(15,23,42,0.9)] text-sm">
          <h2 className="text-lg font-bold mb-2">Avvisi</h2>
          {totalTables > 0 && usedTables / totalTables > 0.7 ? (
            <p className="text-amber-300">
              Attenzione: {usedTables} di {totalTables} tavoli occupati. La sala
              sta raggiungendo il limite di capacità.
            </p>
          ) : (
            <p className="text-slate-400">
              Nessun avviso critico al momento. Capacità tavoli ancora
              disponibile ({freeTables} tavoli liberi).
            </p>
          )}
        </div>
      </section>
    </main>
  );
}

/* ===============================
   SUBCOMPONENTS
   =============================== */

function KpiCard({
  title,
  value,
  icon,
  color,
  subtitle,
  onClick,
  percent,
}: {
  title: string;
  value: number;
  icon: JSX.Element;
  color: "cyan" | "emerald" | "amber" | "violet" | "blue";
  subtitle?: string;
  onClick?: () => void;
  percent?: number;
}) {
  const colors: Record<string, string> = {
    cyan: "border-cyan-500/25 shadow-cyan-500/40",
    emerald: "border-emerald-500/25 shadow-emerald-500/40",
    amber: "border-amber-500/25 shadow-amber-500/40",
    violet: "border-violet-500/25 shadow-violet-500/40",
    blue: "border-sky-500/25 shadow-sky-500/40",
  };

  return (
    <button
      type="button"
      onClick={onClick}
      className={`relative overflow-hidden rounded-2xl bg-[#020617] border ${colors[color]} shadow-xl p-5 group text-left transition-transform hover:-translate-y-[2px] active:translate-y-0`}
    >
      <div className="absolute inset-0 bg-gradient-to-br from-white/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
      <div className="relative flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <p className="text-[11px] font-semibold tracking-[0.2em] uppercase text-white/70">
            {title}
          </p>
          <div className="w-5 h-5 text-white/80">{icon}</div>
        </div>
        <p className="text-3xl md:text-4xl font-black tracking-tight">
          {value}
        </p>
        {subtitle && <p className="text-xs text-slate-400">{subtitle}</p>}
        {typeof percent === "number" && (
          <div className="mt-1 h-1.5 rounded-full bg-slate-900 overflow-hidden">
            <div
              className={`h-full bg-gradient-to-r ${getBarColor(percent)}`}
              style={{ width: `${Math.min(percent, 100)}%` }}
            />
          </div>
        )}
      </div>
    </button>
  );
}

function AreaCard({
  data,
  onClick,
}: {
  data: {
    area: Area;
    guests: number;
    guestsPct: number;
    tables: number;
    tablesPct: number;
  };
  onClick?: () => void;
}) {
  const { area, guests, guestsPct, tables, tablesPct } = data;

  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded-2xl bg-[#020617] border border-white/5 p-6 shadow-lg shadow-black/30 text-left hover:border-cyan-400/60 hover:shadow-cyan-500/30 transition"
    >
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-semibold capitalize">{area.name}</h3>
        <span className="text-xs text-slate-400">
          {tables}/{area.max_tables} tavoli
        </span>
      </div>

      {/* Coperti */}
      <div className="mb-4">
        <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
          <span>Coperti</span>
          <span>
            {guests}/{area.max_capacity} · {guestsPct}%
          </span>
        </div>
        <div className="h-1.5 bg-slate-900 rounded-full">
          <div
            className={`h-full bg-gradient-to-r ${getBarColor(guestsPct)}`}
            style={{ width: `${Math.min(guestsPct, 100)}%` }}
          />
        </div>
      </div>

      {/* Tavoli */}
      <div>
        <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
          <span>Tavoli</span>
          <span>
            {tables}/{area.max_tables} · {tablesPct}%
          </span>
        </div>
        <div className="h-1.5 bg-slate-900 rounded-full">
          <div
            className={`h-full bg-gradient-to-r ${getBarColor(tablesPct)}`}
            style={{ width: `${Math.min(tablesPct, 100)}%` }}
          />
        </div>
      </div>
    </button>
  );
}
