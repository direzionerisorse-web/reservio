"use client";

import { useEffect, useMemo, useState, useCallback, useRef } from "react";
import { Printer, Eye, Edit2, Trash2, ChevronDown } from "lucide-react";
import { supabase } from "@/lib/supabaseClient";
import { useRestaurantStore } from "@/lib/store";
import ReservationModal from "@/components/ReservationModal";
import ReservationDetailModal from "@/components/ReservationDetailModal";
import type { Database } from "@/lib/supabase/database.types";

type ReservationStatus =
  | "confirmed"
  | "pending"
  | "arriving"
  | "completed"
  | "cancelled"
  | "waiting_list";

interface Reservation {
  id: string;
  restaurant_id?: string | null;
  name: string;
  phone: string;
  email?: string;
  date: string;
  time: string;
  guests_adults?: number;
  guests_children?: number;
  pax: number;
  area?: string;
  status: ReservationStatus;
  special_requests?: string;
  created_at?: string;
}

interface Area {
  id: string;
  restaurant_id?: string | null;
  name: string;
  max_tables: number;
  max_capacity?: number;
}

type AreaRow = Database["public"]["Tables"]["restaurant_areas"]["Row"];
type ReservationRow = Database["public"]["Tables"]["reservations"]["Row"];

function toReservationStatus(v: unknown): ReservationStatus {
  const s = String(v || "");
  if (
    s === "confirmed" ||
    s === "pending" ||
    s === "arriving" ||
    s === "completed" ||
    s === "cancelled" ||
    s === "waiting_list"
  ) {
    return s;
  }
  return "pending";
}

function hhmmFromDb(t: unknown): string {
  return hhmm(String(t ?? ""));
}

function toAreaUI(a: AreaRow): Area {
  return {
    id: String((a as any).id),
    restaurant_id: (a as any).restaurant_id ?? null,
    name: String((a as any).name ?? ""),
    max_tables: Number((a as any).max_tables ?? 0) || 0,
    max_capacity:
      (a as any).max_capacity == null ? undefined : Number((a as any).max_capacity) || 0,
  };
}

function toReservationUI(r: ReservationRow): Reservation {
  const pax =
    (r as any).pax ??
    (r as any).guests ??
    ((r as any).guests_adults ?? (r as any).adults ?? 0) +
      ((r as any).guests_children ?? (r as any).children ?? 0);
  const numericPax = Number(pax ?? 0) || 0;
  const rawChildren = (r as any).guests_children ?? (r as any).children;
  const children = rawChildren == null ? 0 : Number(rawChildren) || 0;
  const rawAdults = (r as any).guests_adults ?? (r as any).adults;
  const adults = rawAdults == null ? Math.max(numericPax - children, 0) : Number(rawAdults) || 0;

  return {
    id: String((r as any).id),
    restaurant_id: (r as any).restaurant_id ?? null,
    name: String((r as any).name ?? ""),
    phone: String((r as any).phone ?? ""),
    email: (r as any).email ?? undefined,
    date: String((r as any).date ?? ""),
    time: hhmmFromDb((r as any).time),
    guests_adults: adults,
    guests_children: children,
    pax: numericPax,
    area: ((r as any).area_id ?? (r as any).area ?? undefined) as
      | string
      | undefined,
    status: toReservationStatus((r as any).status),
    special_requests:
      (r as any).special_requests ?? (r as any).notes ?? undefined,
    created_at: (r as any).created_at ?? undefined,
  };
}

const statusLabels: Record<ReservationStatus, string> = {
  confirmed: "Confermata",
  pending: "In Attesa",
  arriving: "Arrivata",
  completed: "Completata",
  cancelled: "Annullata",
  waiting_list: "Lista Attesa",
};

// ✅ COLORI SUPER TECH
const statusStyles: Record<
  ReservationStatus,
  { bg: string; badge: string; text: string; border: string }
> = {
  confirmed: {
    bg: "from-emerald-900/40 to-emerald-950/60",
    badge: "bg-emerald-500/20 text-emerald-200 border border-emerald-500/30",
    text: "text-emerald-200",
    border: "border-emerald-500/20",
  },
  pending: {
    bg: "from-amber-900/40 to-amber-950/60",
    badge: "bg-amber-500/20 text-amber-200 border border-amber-500/30",
    text: "text-amber-200",
    border: "border-amber-500/20",
  },
  arriving: {
    bg: "from-cyan-900/40 to-cyan-950/60",
    badge: "bg-cyan-500/20 text-cyan-200 border border-cyan-500/30",
    text: "text-cyan-200",
    border: "border-cyan-500/20",
  },
  completed: {
    bg: "from-cyan-900/40 to-cyan-950/60",
    badge: "bg-cyan-500/20 text-cyan-200 border border-cyan-500/30",
    text: "text-cyan-200",
    border: "border-cyan-500/20",
  },
  cancelled: {
    bg: "from-rose-900/40 to-rose-950/60",
    badge: "bg-rose-500/20 text-rose-200 border border-rose-500/30",
    text: "text-rose-200",
    border: "border-rose-500/20",
  },
  waiting_list: {
    bg: "from-purple-900/40 to-purple-950/60",
    badge: "bg-purple-500/20 text-purple-200 border border-purple-500/30",
    text: "text-purple-200",
    border: "border-purple-500/20",
  },
};

function todayISO() {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function hhmm(t: string) {
  if (!t) return "";
  const s = String(t).trim();
  if (!s) return "";
  if (/^\d{2}:\d{2}$/.test(s)) return s;
  const m = s.match(/^(\d{1,2})(?::?(\d{2}))?$/);
  if (!m) return s;
  const h = String(Number(m[1] || 0)).padStart(2, "0");
  const mi = String(Number(m[2] || 0)).padStart(2, "0");
  return `${h}:${mi}`;
}

function safeDateLabel(date: string) {
  try {
    const [y, m, d] = date.split("-").map((x) => Number(x));
    if (!y || !m || !d) return date;
    const dt = new Date(y, m - 1, d);
    return dt.toLocaleDateString("it-IT", {
      weekday: "short",
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  } catch {
    return date;
  }
}

export default function ReservationsPage() {
  const restaurantId = useRestaurantStore((s) => s.restaurantId);

  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [areas, setAreas] = useState<Area[]>([]);
  const [areaNameMap, setAreaNameMap] = useState<Map<string, string>>(
    new Map(),
  );
  const [loading, setLoading] = useState(true);

  const [selectedReservation, setSelectedReservation] =
    useState<Reservation | null>(null);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);

  // ✅ focus date dalla query (per badge "posti disponibili" e auto-expand)
  const [focusDate, setFocusDate] = useState<string | null>(null);

  const [expandedDates, setExpandedDates] = useState<Set<string>>(new Set());

  // ✅ capacità globale (restaurant_settings.global_capacity)
  const [globalCapacity, setGlobalCapacity] = useState<number>(200);

  // ✅ evita reopening continuo
  const didAutoOpenRef = useRef(false);

  // --------------------------------------------
  // 1) Auto-open MODAL se arrivi con ?new=1
  //    (questo risolve il problema del Calendar)
  // --------------------------------------------
  useEffect(() => {
    if (typeof window === "undefined") return;

    const sp = new URLSearchParams(window.location.search);
    const qDate = sp.get("date") || null;
    const qTime = sp.get("time") || "";
    const qStatus = (sp.get("status") as ReservationStatus) || "confirmed";

    if (qDate) setFocusDate(qDate);

    const isNew = sp.get("new") === "1";
    if (!isNew) return;
    if (didAutoOpenRef.current) return;
    didAutoOpenRef.current = true;

    const draft: Reservation = {
      id: "",
      restaurant_id: restaurantId || null,
      name: "",
      phone: "",
      email: "",
      date: qDate || todayISO(),
      time: hhmm(qTime),
      guests_adults: 1,
      guests_children: 0,
      pax: 1,
      area: "",
      status: qStatus || "confirmed",
      special_requests: "",
    };

    setSelectedReservation(draft);
    setIsEditModalOpen(true);

    // ✅ rimuovo "new=1" dalla URL così non si riapre ad ogni refresh
    sp.delete("new");
    const qs = sp.toString();
    const nextUrl = qs
      ? `${window.location.pathname}?${qs}`
      : window.location.pathname;
    window.history.replaceState(null, "", nextUrl);
  }, [restaurantId]);

  // --------------------------------------------
  // 2) fetch settings: global_capacity
  // --------------------------------------------
  useEffect(() => {
    const fetchCap = async () => {
      try {
        if (!restaurantId) return;
        const { data, error } = await supabase
          .from("restaurant_settings")
          .select("global_capacity")
          .eq("restaurant_id", restaurantId)
          .maybeSingle();

        if (error) throw error;
        const cap = Number((data as any)?.global_capacity || 0) || 200;
        setGlobalCapacity(cap);
      } catch {
        setGlobalCapacity(200);
      }
    };
    fetchCap();
  }, [restaurantId]);

  // Fetch aree (MULTI-TENANT + fallback schema)
  const fetchAreas = useCallback(async () => {
    try {
      if (!restaurantId) {
        setAreas([]);
        setAreaNameMap(new Map());
        return;
      }

      const r1 = await supabase
        .from("restaurant_areas")
        .select("*")
        .eq("restaurant_id", restaurantId)
        .order("name");
      let list: Area[] = [];

      if (!r1.error) {
        list = ((r1.data ?? []) as AreaRow[]).map(toAreaUI);
      } else {
        const r2 = await supabase
          .from("restaurant_areas")
          .select("*")
          .order("name");
        if (r2.error) throw r2.error;
        list = ((r2.data ?? []) as AreaRow[]).map(toAreaUI);
      }

      setAreas(list);
      const m = new Map<string, string>();
      list.forEach((a) => m.set(a.id, a.name));
      setAreaNameMap(m);
    } catch (err) {
      console.error("❌ Errore fetch aree:", err);
      setAreas([]);
      setAreaNameMap(new Map());
    }
  }, [restaurantId]);

  const refreshReservations = useCallback(
    async (opts?: { silent?: boolean }) => {
      const silent = opts?.silent ?? true;
      try {
        if (!restaurantId) {
          setReservations([]);
          return;
        }

        if (!silent) setLoading(true);

        const { data, error } = await supabase
          .from("reservations")
          .select("*")
          .eq("restaurant_id", restaurantId)
          .order("date", { ascending: false })
          .order("time", { ascending: true });

        if (error) throw error;
        setReservations(((data ?? []) as ReservationRow[]).map(toReservationUI));
      } catch (err) {
        console.error("❌ Errore fetch prenotazioni:", err);
        setReservations([]);
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [restaurantId],
  );

  // Fetch iniziale (aree + prenotazioni)
  useEffect(() => {
    (async () => {
      setLoading(true);
      await fetchAreas();
      await refreshReservations({ silent: true });
      setLoading(false);
    })();
  }, [fetchAreas, refreshReservations]);

  // ✅ REALTIME (MULTI-TENANT)
  useEffect(() => {
    if (!restaurantId) return;

    const channel = supabase
      .channel(`reservations-all:${restaurantId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "reservations",
          filter: `restaurant_id=eq.${restaurantId}`,
        },
        () => refreshReservations({ silent: true }),
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [restaurantId, refreshReservations]);

  // Delete
  const handleDelete = async (id: string) => {
    if (!restaurantId) {
      alert("⚠️ restaurant_id mancante");
      return;
    }
    if (!window.confirm("Sei sicuro di voler eliminare questa prenotazione?"))
      return;

    const { error } = await supabase
      .from("reservations")
      .delete()
      .eq("id", id)
      .eq("restaurant_id", restaurantId);

    if (!error) {
      setReservations((prev) => prev.filter((r) => r.id !== id));
      alert("✅ Prenotazione eliminata");
    } else {
      console.error("❌ Errore eliminazione:", error);
      alert("❌ Errore nell'eliminazione");
    }
  };

  // Toggle expand
  const toggleDate = (date: string) => {
    const newSet = new Set(expandedDates);
    if (newSet.has(date)) newSet.delete(date);
    else newSet.add(date);
    setExpandedDates(newSet);
  };

  // Raggruppa per data (memoized: evita oggetti nuovi ad ogni render)
  const groupedByDate: Record<string, Reservation[]> = useMemo(() => {
    const grouped: Record<string, Reservation[]> = {};
    for (const res of reservations) {
      const d = res.date;
      (grouped[d] ??= []).push(res);
    }
    return grouped;
  }, [reservations]);

  const sortedDates = useMemo(
    () => Object.keys(groupedByDate).sort((a, b) => (a < b ? 1 : -1)),
    [groupedByDate],
  );

  // ✅ auto expand del giorno in query (quando arrivano i dati)
  useEffect(() => {
    if (!focusDate) return;
    if (!groupedByDate[focusDate]) return;
    setExpandedDates((prev) => new Set([...Array.from(prev), focusDate]));
  }, [focusDate, groupedByDate]);

  // ✅ posti disponibili + semaforo (solo confirmed, per la data in query)
  const availabilityBadge = useMemo(() => {
    if (!focusDate) return null;
    const day = groupedByDate[focusDate] || [];
    const booked = day
      .filter((r) => r.status === "confirmed")
      .reduce((sum, r) => sum + (Number(r.pax) || 0), 0);
    const cap = Math.max(Number(globalCapacity || 0) || 0, 1);
    const remaining = Math.max(cap - booked, 0);

    const usedPct = booked / cap;
    const sema =
      usedPct >= 0.95
        ? {
            dot: "bg-rose-500",
            ring: "ring-rose-500/40",
            text: "text-rose-200",
            label: "Pieno/quasi pieno",
          }
        : usedPct >= 0.8
          ? {
              dot: "bg-amber-400",
              ring: "ring-amber-400/40",
              text: "text-amber-200",
              label: "Quasi pieno",
            }
          : {
              dot: "bg-emerald-400",
              ring: "ring-emerald-400/40",
              text: "text-emerald-200",
              label: "OK",
            };

    return { booked, cap, remaining, ...sema };
  }, [focusDate, groupedByDate, globalCapacity]);

  if (loading) {
    return <div className="text-white p-8 text-center">Caricamento...</div>;
  }

  return (
    <>
      <style>{`@media print { .no-print { display: none; } }`}</style>

      {!restaurantId && (
        <div className="p-6">
          <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-4 text-amber-200 text-sm">
            ⚠️ <b>restaurant_id mancante</b>: seleziona un ristorante per vedere
            le prenotazioni.
          </div>
        </div>
      )}

      {/* Header TECH */}
      <div className="sticky top-0 z-40 p-6 bg-gradient-to-r from-slate-950 via-slate-900 to-slate-950 border-b border-cyan-500/20 backdrop-blur-xl no-print">
        <div className="flex items-center justify-between max-w-full gap-4">
          <div className="min-w-0">
            <h1 className="text-3xl font-black bg-gradient-to-r from-cyan-400 via-purple-400 to-cyan-400 bg-clip-text text-transparent">
              📊 PRENOTAZIONI
            </h1>
            <div className="flex flex-wrap items-center gap-2 mt-2">
              <p className="text-slate-400 text-sm">
                Tutte le prenotazioni • {reservations.length} totali •{" "}
                {areas.length} aree
              </p>

              {focusDate && availabilityBadge && (
                <span
                  className={`inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/5 border border-white/10 ring-1 ${availabilityBadge.ring}`}
                  title={`Capienza globale: ${availabilityBadge.cap}. Confermate: ${availabilityBadge.booked}. Disponibili: ${availabilityBadge.remaining}.`}
                >
                  <span
                    className={`w-2.5 h-2.5 rounded-full ${availabilityBadge.dot}`}
                  />
                  <span className="text-xs text-slate-200">
                    {safeDateLabel(focusDate)} •{" "}
                    <b className={availabilityBadge.text}>
                      {availabilityBadge.remaining}
                    </b>{" "}
                    posti disponibili
                    <span className="text-slate-400">
                      {" "}
                      ( {availabilityBadge.booked}/{availabilityBadge.cap} )
                    </span>
                  </span>
                </span>
              )}

              <button
                type="button"
                onClick={() => {
                  const draft: Reservation = {
                    id: "",
                    restaurant_id: restaurantId || null,
                    name: "",
                    phone: "",
                    email: "",
                    date: focusDate || todayISO(),
                    time: "",
                    guests_adults: 1,
                    guests_children: 0,
                    pax: 1,
                    area: "",
                    status: "confirmed",
                    special_requests: "",
                  };
                  setSelectedReservation(draft);
                  setIsEditModalOpen(true);
                }}
                className="ml-1 px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-cyan-200 hover:bg-white/10 transition text-xs font-semibold"
              >
                + Nuova prenotazione
              </button>
            </div>
          </div>

          <button
            onClick={() => window.print()}
            className="no-print flex gap-2 items-center px-5 py-2.5 rounded-lg bg-gradient-to-r from-cyan-600 via-cyan-500 to-cyan-600 hover:from-cyan-700 hover:to-cyan-700 text-white font-bold shadow-lg shadow-cyan-500/40 hover:shadow-cyan-500/60 transition-all transform hover:scale-105"
          >
            <Printer size={18} />
            Stampa
          </button>
        </div>
      </div>

      {/* Lista Compatta */}
      <div className="p-6 space-y-3 max-w-full">
        {sortedDates.length === 0 ? (
          <div className="text-center py-16 text-slate-500">
            <p className="text-lg">Nessuna prenotazione trovata</p>
          </div>
        ) : (
          sortedDates.map((date) => {
            const dayReservations = groupedByDate[date];
            const isExpanded = expandedDates.has(date);
            const dateLabel = safeDateLabel(date);

            const statusCounts = {
              confirmed: dayReservations.filter((r) => r.status === "confirmed")
                .length,
              pending: dayReservations.filter((r) => r.status === "pending")
                .length,
              completed: dayReservations.filter((r) => r.status === "completed")
                .length,
              cancelled: dayReservations.filter((r) => r.status === "cancelled")
                .length,
              waiting_list: dayReservations.filter(
                (r) => r.status === "waiting_list",
              ).length,
            };

            const totalPeople = dayReservations.reduce(
              (sum, r) => sum + (r.pax || 0),
              0,
            );

            return (
              <div key={date} className="space-y-2">
                <button
                  onClick={() => toggleDate(date)}
                  className="w-full group relative overflow-hidden rounded-lg bg-gradient-to-r from-slate-800/60 to-slate-900/60 border border-slate-700/50 hover:border-cyan-500/50 p-4 transition-all hover:shadow-lg hover:shadow-cyan-500/20 text-left"
                >
                  <div className="absolute inset-0 bg-gradient-to-r from-cyan-600/0 via-cyan-600/0 to-cyan-600/0 group-hover:from-cyan-600/10 group-hover:via-cyan-600/5 group-hover:to-cyan-600/10 transition-all pointer-events-none" />

                  <div className="relative flex items-center justify-between">
                    <div className="flex items-center gap-4 flex-1">
                      <div className="min-w-fit">
                        <p className="text-sm font-bold text-cyan-400 uppercase tracking-widest">
                          {dateLabel}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {dayReservations.length} prenotazion
                          {dayReservations.length !== 1 ? "i" : "e"}
                        </p>
                      </div>

                      <div className="flex gap-2 ml-4 flex-wrap">
                        {statusCounts.confirmed > 0 && (
                          <div className="px-2 py-1 rounded text-xs font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                            ✓ {statusCounts.confirmed}
                          </div>
                        )}
                        {statusCounts.pending > 0 && (
                          <div className="px-2 py-1 rounded text-xs font-semibold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                            ⏳ {statusCounts.pending}
                          </div>
                        )}
                        {statusCounts.waiting_list > 0 && (
                          <div className="px-2 py-1 rounded text-xs font-semibold bg-purple-500/20 text-purple-300 border border-purple-500/30">
                            📋 {statusCounts.waiting_list}
                          </div>
                        )}
                        {statusCounts.completed > 0 && (
                          <div className="px-2 py-1 rounded text-xs font-semibold bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                            ✔ {statusCounts.completed}
                          </div>
                        )}
                      </div>

                      <div className="ml-auto text-right">
                        <p className="text-lg font-bold text-white">
                          {totalPeople}
                        </p>
                        <p className="text-xs text-slate-400">persone</p>
                      </div>
                    </div>

                    <ChevronDown
                      size={20}
                      className={`ml-4 text-cyan-400 transition-transform duration-300 ${isExpanded ? "rotate-180" : ""}`}
                    />
                  </div>
                </button>

                {isExpanded && (
                  <div className="space-y-2 pl-2 animate-in fade-in slide-in-from-top-2 duration-300">
                    {dayReservations.map((reservation) => {
                      const style = statusStyles[reservation.status];
                      const areaLabel =
                        (reservation.area
                          ? areaNameMap.get(reservation.area)
                          : null) ||
                        reservation.area ||
                        "N/A";

                      return (
                        <div
                          key={reservation.id}
                          className={`group relative rounded-lg bg-gradient-to-r ${style.bg} border p-3 hover:shadow-lg transition-all hover:scale-[1.01]`}
                        >
                          <div className="flex items-center justify-between gap-3">
                            <div className="flex items-center gap-3 flex-1 min-w-0">
                              <span
                                className={`text-sm font-bold font-mono ${style.text}`}
                              >
                                {reservation.time}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded text-xs ${style.badge} whitespace-nowrap`}
                              >
                                {statusLabels[reservation.status]}
                              </span>
                              <div className="flex-1 min-w-0">
                                <p className="text-white font-semibold text-sm truncate">
                                  {reservation.name}
                                </p>
                                <p className="text-slate-400 text-xs truncate">
                                  {reservation.phone}
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center gap-4 text-xs font-semibold text-slate-300">
                              <span className="bg-slate-700/50 px-2 py-1 rounded">
                                {reservation.pax} 👥
                              </span>
                              <span className="bg-slate-700/50 px-2 py-1 rounded hidden sm:inline">
                                {areaLabel}
                              </span>
                            </div>

                            <div className="flex gap-1 no-print opacity-0 group-hover:opacity-100 transition-opacity">
                              <button
                                onClick={() => {
                                  setSelectedReservation(reservation);
                                  setIsDetailModalOpen(true);
                                }}
                                className="p-1.5 rounded bg-cyan-600/30 hover:bg-cyan-600/60 text-cyan-300 transition"
                                title="Visualizza"
                              >
                                <Eye size={16} />
                              </button>
                              <button
                                onClick={() => {
                                  setSelectedReservation(reservation);
                                  setIsEditModalOpen(true);
                                }}
                                className="p-1.5 rounded bg-blue-600/30 hover:bg-blue-600/60 text-blue-300 transition"
                                title="Modifica"
                              >
                                <Edit2 size={16} />
                              </button>
                              <button
                                onClick={() => handleDelete(reservation.id)}
                                className="p-1.5 rounded bg-rose-600/30 hover:bg-rose-600/60 text-rose-300 transition"
                                title="Elimina"
                              >
                                <Trash2 size={16} />
                              </button>
                            </div>
                          </div>

                          {reservation.special_requests && (
                            <p className="text-xs text-slate-400 mt-2 pl-20 italic truncate">
                              📝 {reservation.special_requests}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Modali */}
      {isDetailModalOpen && selectedReservation && (
        <ReservationDetailModal
          reservation={{
            ...selectedReservation,
            area:
              (selectedReservation.area
                ? areaNameMap.get(selectedReservation.area)
                : null) ||
              selectedReservation.area ||
              undefined,
          }}
          onClose={() => setIsDetailModalOpen(false)}
          isOpen={isDetailModalOpen}
        />
      )}

      {isEditModalOpen && selectedReservation && (
        <ReservationModal
          isOpen={isEditModalOpen}
          reservation={selectedReservation}
          onClose={() => {
            setIsEditModalOpen(false);
            setSelectedReservation(null);
          }}
          onSuccess={async () => {
            setIsEditModalOpen(false);
            setSelectedReservation(null);
            await refreshReservations({ silent: true });
          }}
        />
      )}
    </>
  );
}
