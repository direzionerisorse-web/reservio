"use client";

import { useState, useEffect } from "react";
import { Printer, ArrowRight, Eye, Edit2 } from "lucide-react";
import { supabase } from "@/lib/supabaseClient";
import type { Database } from "@/lib/supabase/database.types";
import ReservationModal from "@/components/ReservationModal";
import ReservationDetailModal from "@/components/ReservationDetailModal";
import AdminSidebar from "@/components/AdminSidebar";

type ReservationStatus =
  | "confirmed"
  | "pending"
  | "completed"
  | "cancelled"
  | "waiting_list";

type AreaRow = Database["public"]["Tables"]["restaurant_areas"]["Row"];
type ReservationRow = Database["public"]["Tables"]["reservations"]["Row"];

/**
 * Area UI type:
 * - In DB we have at least max_tables (nullable)
 * - max_capacity NON è presente nei types (build crashava). La teniamo come compat,
 *   ma NON la rendiamo required e la normalizziamo sempre.
 */
type Area = AreaRow & {
  max_capacity?: number | null;
};

interface Reservation {
  id: string;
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
  notes?: string;
  created_at?: string;
}

const statusLabels: Record<ReservationStatus, string> = {
  confirmed: "Confermata",
  pending: "In Attesa",
  completed: "Completata",
  cancelled: "Annullata",
  waiting_list: "Lista Attesa",
};

const statusColors: Record<ReservationStatus, string> = {
  confirmed: "bg-green-500 text-white",
  pending: "bg-amber-400 text-white",
  completed: "bg-blue-500 text-white",
  cancelled: "bg-red-500 text-white",
  waiting_list: "bg-neutral-600 text-white",
};

function isReservationStatus(v: any): v is ReservationStatus {
  return (
    v === "confirmed" ||
    v === "pending" ||
    v === "completed" ||
    v === "cancelled" ||
    v === "waiting_list"
  );
}

function normalizeArea(row: any): Area | null {
  const id = row?.id ? String(row.id) : "";
  if (!id) return null;

  const max_capacity =
    typeof row?.max_capacity === "number"
      ? row.max_capacity
      : typeof row?.max_tables === "number"
        ? row.max_tables
        : 0;

  // Manteniamo tutti i campi di AreaRow che conosciamo (e non inventiamo max_capacity required)
  return {
    ...(row as AreaRow),
    id,
    restaurant_id: (row?.restaurant_id ?? null) as string | null,
    name: String(row?.name ?? ""),
    public_visible: Boolean(row?.public_visible ?? true),
    created_at: (row?.created_at ?? null) as string | null,
    updated_at: (row?.updated_at ?? null) as string | null,
    max_tables:
      typeof row?.max_tables === "number" ? row.max_tables : (row?.max_tables ?? null),
    max_capacity,
  };
}

function normalizeReservation(row: any): Reservation | null {
  if (!row?.id) return null;

  const paxFromDb = typeof row.pax === "number" ? row.pax : 0;
  const adults = typeof row.guests_adults === "number" ? row.guests_adults : 0;
  const children =
    typeof row.guests_children === "number" ? row.guests_children : 0;
  const paxComputed = paxFromDb || adults + children;

  const status: ReservationStatus = isReservationStatus(row.status)
    ? row.status
    : "pending";

  return {
    id: String(row.id),
    name: String(row.name ?? ""),
    phone: String(row.phone ?? ""),
    email: row.email ?? undefined,
    date: String(row.date ?? ""),
    time: String(row.time ?? ""),
    guests_adults: row.guests_adults ?? undefined,
    guests_children: row.guests_children ?? undefined,
    pax: paxComputed,
    area: row.area ?? undefined,
    status,
    notes: row.notes ?? undefined,
    created_at: row.created_at ?? undefined,
  };
}

export default function ReservationsPage() {
  const [areas, setAreas] = useState<Area[]>([]);
  const [areaNameMap, setAreaNameMap] = useState<Map<string, string>>(
    new Map(),
  );
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedReservation, setSelectedReservation] =
    useState<Reservation | null>(null);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [orderBy, setOrderBy] = useState<
    "orario" | "area-orario" | "chronology" | "waiting_list"
  >("orario");

  const today = new Date().toISOString().split("T")[0];

  // Fetch iniziale + realtime
  useEffect(() => {
    async function fetchAll() {
      setLoading(true);

      const [resAreas, resRes] = await Promise.all([
        supabase.from("restaurant_areas").select("*").order("name"),
        supabase.from("reservations").select("*").eq("date", today),
      ]);

      // ✅ FIX BUILD: niente cast forzato a Area[] con campi non presenti nei types
      // ✅ READ ALL: se data è null → [], se è array → map di tutti gli elementi
      const areasData: Area[] = (Array.isArray(resAreas.data) ? resAreas.data : [])
        .map(normalizeArea)
        .filter(Boolean) as Area[];

      // Reservation rows (DB types) → UI normalize (fail-closed)
      const resRows: ReservationRow[] = (resRes.data ?? []) as ReservationRow[];
      const resData: Reservation[] = resRows
        .map((r) => normalizeReservation(r))
        .filter((x): x is Reservation => Boolean(x && x.id && x.date && x.time));

      setAreas(areasData);
      const m = new Map<string, string>();
      areasData.forEach((a) => m.set(a.id, a.name));
      setAreaNameMap(m);

      setReservations(resData);
      setLoading(false);
    }

    fetchAll();

    // Realtime su reservations (solo oggi)
    const channel = supabase
      .channel("reservations-today-realtime")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "reservations" },
        (payload) => {
          const r = payload.new as any;
          const old = payload.old as any | undefined;

          const newR = normalizeReservation(r);
          const oldR = normalizeReservation(old);

          const isTodayNew = newR && newR.date === today;
          const isTodayOld = oldR && oldR.date === today;

          setReservations((current) => {
            let next = [...current];

            if (oldR?.id) next = next.filter((x) => x.id !== oldR.id);
            if (newR?.id) next = next.filter((x) => x.id !== newR.id);

            if (payload.eventType === "DELETE") {
              return isTodayOld ? next : current;
            }

            if (!isTodayNew) {
              return next;
            }

            return newR ? [...next, newR] : next;
          });
        },
      )
      .subscribe();

    return () => {
      channel.unsubscribe();
    };
  }, [today]);

  // Group reservations per area
  const reservationsByArea: Record<string, Reservation[]> = {};
  reservations.forEach((res) => {
    if (!res.area) return;
    if (!reservationsByArea[res.area]) reservationsByArea[res.area] = [];
    reservationsByArea[res.area].push(res);
  });

  // Stats
  const waitingList = reservations.filter((r) => r.status === "waiting_list");
  const orderedReservations = reservations.filter(
    (r) => r.status !== "waiting_list",
  );

  if (orderBy === "area-orario") {
    orderedReservations.sort(
      (a, b) =>
        (a.area ?? "").localeCompare(b.area ?? "") ||
        a.time.localeCompare(b.time),
    );
  } else if (orderBy === "orario") {
    orderedReservations.sort((a, b) => a.time.localeCompare(b.time));
  } else if (orderBy === "chronology") {
    orderedReservations.sort((a, b) => {
      const ta = a.created_at ? new Date(a.created_at).getTime() : 0;
      const tb = b.created_at ? new Date(b.created_at).getTime() : 0;
      return ta - tb;
    });
  }

  function getAreaOccupancy(areaId: string) {
    const area = areas.find((a) => a.id === areaId);
    const resList = reservationsByArea[areaId] || [];
    const tablesUsed = resList.length;
    const guestsUsed = resList.reduce((sum, r) => sum + (r.pax || 0), 0);

    // max_capacity non garantito: fallback a 0 (evita NaN e crash)
    const guestsTotal =
      typeof area?.max_capacity === "number" ? area.max_capacity : 0;

    return {
      tablesUsed,
      tablesTotal: area?.max_tables ?? 0,
      guestsUsed,
      guestsTotal,
      areaName: area?.name ?? "-",
    };
  }

  function getPercent(val: number, total: number): number {
    return total ? Math.round((val / total) * 100) : 0;
  }

  function getProgressColor(percent: number): string {
    if (percent < 70) return "bg-green-500";
    if (percent < 90) return "bg-yellow-400";
    return "bg-red-500";
  }

  const totalBooked = orderedReservations.reduce(
    (sum, r) => sum + (r.pax || 0),
    0,
  );
  const totalConfirmed = orderedReservations.filter(
    (r) => r.status === "confirmed",
  ).length;
  const totalPending = orderedReservations.filter(
    (r) => r.status === "pending",
  ).length;

  if (loading) {
    return (
      <div className="flex h-screen bg-slate-900 text-white">
        <AdminSidebar />
        <main className="flex-1 flex items-center justify-center bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900">
          <p className="text-white/70">Caricamento prenotazioni di oggi...</p>
        </main>
      </div>
    );
  }

  return (
    <>
      <div className="flex h-screen bg-slate-900">
        {/* Sidebar admin — NON TOCCATA */}
        <AdminSidebar />

        {/* Main content */}
        <main className="flex-1 overflow-auto bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 p-8">
          <div className="max-w-7xl mx-auto">
            {/* HEADER */}
            <div className="flex items-center justify-between mb-8">
              <div>
                <h1 className="text-4xl font-bold text-white">
                  Gestione Prenotazioni - Oggi
                </h1>
                <p className="text-sm text-white/50 mt-1">
                  {new Date(today).toLocaleDateString("it-IT", {
                    weekday: "long",
                    day: "2-digit",
                    month: "long",
                  })}
                </p>
              </div>
            </div>

            {/* SUMMARY BOXES */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
              <div className="bg-white/5 backdrop-blur-lg border border-white/10 rounded-xl p-6">
                <p className="text-white/60 text-sm mb-2">Totale Persone</p>
                <p className="text-3xl font-bold text-white">{totalBooked}</p>
                <p className="text-white/40 text-xs mt-2">pax prenotati</p>
              </div>
              <div className="bg-white/5 backdrop-blur-lg border border-white/10 rounded-xl p-6">
                <p className="text-white/60 text-sm mb-2">Confermate</p>
                <p className="text-3xl font-bold text-green-400">
                  {totalConfirmed}
                </p>
              </div>
              <div className="bg-white/5 backdrop-blur-lg border border-white/10 rounded-xl p-6">
                <p className="text-white/60 text-sm mb-2">In Attesa</p>
                <p className="text-3xl font-bold text-amber-400">
                  {totalPending}
                </p>
              </div>
              <div className="bg-white/5 backdrop-blur-lg border border-white/10 rounded-xl p-6">
                <p className="text-white/60 text-sm mb-2">Lista Attesa</p>
                <p className="text-3xl font-bold text-neutral-400">
                  {waitingList.length}
                </p>
              </div>
            </div>

            {/* AREA SUMMARY */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
              {areas.map((area) => {
                const occ = getAreaOccupancy(area.id);
                const paxPercent = getPercent(occ.guestsUsed, occ.guestsTotal);
                const tablePercent = getPercent(occ.tablesUsed, occ.tablesTotal);

                return (
                  <div
                    key={area.id}
                    className="bg-white/5 backdrop-blur-lg border border-white/10 rounded-xl p-6"
                  >
                    <h3 className="text-white font-bold mb-4">{occ.areaName}</h3>
                    <div className="space-y-3">
                      <div>
                        <div className="flex justify-between text-xs text-white/60 mb-1">
                          <span>Tavoli</span>
                          <span>
                            {occ.tablesUsed}/{occ.tablesTotal}
                          </span>
                        </div>
                        <div className="w-full bg-white/10 rounded-full h-2">
                          <div
                            className={`h-2 rounded-full ${getProgressColor(
                              tablePercent,
                            )}`}
                            style={{ width: `${tablePercent}%` }}
                          />
                        </div>
                      </div>
                      <div>
                        <div className="flex justify-between text-xs text-white/60 mb-1">
                          <span>Persone</span>
                          <span>
                            {occ.guestsUsed}/{occ.guestsTotal}
                          </span>
                        </div>
                        <div className="w-full bg-white/10 rounded-full h-2">
                          <div
                            className={`h-2 rounded-full ${getProgressColor(
                              paxPercent,
                            )}`}
                            style={{ width: `${paxPercent}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* AZIONI + NAV RAPIDA */}
            <div className="flex flex-wrap gap-4 mb-8">
              <button
                onClick={() => window.open("/admin/prenotazioni", "_blank")}
                className="flex gap-2 items-center rounded-lg px-5 py-3 bg-gradient-to-r from-primary-700 to-secondary-600 text-white font-bold shadow hover:from-primary-900 hover:to-secondary-800 transition"
              >
                <ArrowRight size={20} />
                Gestione Completa
              </button>
              <button
                onClick={() => window.print()}
                className="flex gap-2 items-center rounded-lg px-5 py-3 text-primary-400 bg-white/10 border border-primary-400 hover:bg-primary-600/30 transition"
              >
                <Printer size={20} />
                Stampa giornata
              </button>
            </div>

            {/* ORDINAMENTO */}
            <div className="mb-8">
              <select
                value={orderBy}
                onChange={(e) => setOrderBy(e.target.value as any)}
                className="px-4 py-3 rounded-lg bg-white/5 border border-white/10 text-white focus:border-secondary-500 outline-none transition-all"
              >
                <option value="orario">Per Orario</option>
                <option value="area-orario">Per Area + Orario</option>
                <option value="chronology">Per Inserimento</option>
                <option value="waiting_list">Solo Lista d'attesa</option>
              </select>
            </div>

            {/* LISTA PRENOTAZIONI */}
            <div className="space-y-3">
              {(orderBy !== "waiting_list" ? orderedReservations : waitingList)
                .length === 0 ? (
                <div className="text-center py-12 text-white/50">
                  Nessuna prenotazione per oggi.
                </div>
              ) : (
                (orderBy !== "waiting_list"
                  ? orderedReservations
                  : waitingList
                ).map((reservation) => (
                  <div
                    key={reservation.id}
                    className="bg-white/5 backdrop-blur-lg border border-white/10 rounded-lg p-4 flex items-center justify-between"
                  >
                    <div>
                      <p className="text-white font-bold">
                        {reservation.time} - {reservation.name}
                      </p>
                      <p className="text-white/60 text-sm">
                        ({reservation.pax} pax)
                      </p>
                      {reservation.area && (
                        <p className="text-white/40 text-xs">
                          Area:{" "}
                          {areaNameMap.get(reservation.area) || reservation.area}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-3">
                      <span
                        className={`px-3 py-1 rounded-full text-xs font-bold ${statusColors[reservation.status]}`}
                      >
                        {statusLabels[reservation.status]}
                      </span>
                      <button
                        onClick={() => {
                          setSelectedReservation(reservation);
                          setIsDetailModalOpen(true);
                        }}
                        className="p-1.5 rounded-lg bg-secondary-600/20 hover:bg-secondary-600/40 text-secondary-400 transition-colors"
                      >
                        <Eye size={16} />
                      </button>
                      <button
                        onClick={() => {
                          setSelectedReservation(reservation);
                          setIsEditModalOpen(true);
                        }}
                        className="p-1.5 rounded-lg bg-primary-600/20 hover:bg-primary-600/40 text-primary-400 transition-colors"
                      >
                        <Edit2 size={16} />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* MODALI */}
            {isDetailModalOpen && selectedReservation && (
              <ReservationDetailModal
                reservation={selectedReservation}
                onClose={() => setIsDetailModalOpen(false)}
                isOpen={isDetailModalOpen}
              />
            )}

            {isEditModalOpen && selectedReservation && (
              <ReservationModal
                reservation={selectedReservation}
                onClose={() => {
                  setIsEditModalOpen(false);
                  setSelectedReservation(null);
                }}
                onSuccess={() => {
                  setIsEditModalOpen(false);
                  setSelectedReservation(null);
                }}
                isOpen={isEditModalOpen}
              />
            )}
          </div>
        </main>
      </div>
    </>
  );
}