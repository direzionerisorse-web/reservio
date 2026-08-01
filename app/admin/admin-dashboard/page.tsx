// app/admin/admin-dashboard/page.tsx
"use client";

import { useState, useEffect } from "react";
import { Printer, ArrowRight, Eye, Edit2 } from "lucide-react";
import { supabase } from "@/lib/supabaseClient";
import ReservationModal from "@/components/ReservationModal";
import ReservationDetailModal from "@/components/ReservationDetailModal";
import AdminSidebar from "@/components/AdminSidebar";
import { useRestaurantStore } from "@/lib/store";
import {
  dateInTimeZone,
  isOperationalReservation,
  normalizeReservationStatus,
} from "@/lib/reservations/core";

type ReservationStatus =
  | "confirmed"
  | "pending"
  | "arriving"
  | "completed"
  | "cancelled"
  | "waiting_list";

type OrderBy = "orario" | "area-orario" | "chronology" | "waiting_list";

/**
 * Area UI type (fail-closed):
 * - max_tables: number (0 se missing/nullable)
 * - max_capacity: number (0 se missing; compat legacy)
 * - fields minimali usati in UI
 */
type Area = {
  id: string;
  name: string;
  max_tables: number;
  max_capacity: number;
  public_visible: boolean;
  restaurant_id?: string;
  created_at?: string;
  updated_at?: string;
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
  arriving: "Arrivata",
  completed: "Completata",
  cancelled: "Annullata",
  waiting_list: "Lista Attesa",
};

const statusColors: Record<ReservationStatus, string> = {
  confirmed: "bg-green-500 text-white",
  pending: "bg-amber-400 text-white",
  arriving: "bg-cyan-500 text-white",
  completed: "bg-blue-500 text-white",
  cancelled: "bg-red-500 text-white",
  waiting_list: "bg-neutral-600 text-white",
};

// ============================================================
// Helpers: DBRaw (unknown) → safe primitives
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

function asBoolean(x: unknown): boolean | null {
  if (typeof x === "boolean") return x;
  return null;
}

function nullToUndef<T>(v: T | null | undefined): T | undefined {
  return v === null || v === undefined ? undefined : v;
}

function toReservationStatus(v: unknown): ReservationStatus {
  const s = normalizeReservationStatus(v);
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

function parseOrderBy(v: string): OrderBy {
  if (v === "orario" || v === "area-orario" || v === "chronology" || v === "waiting_list") {
    return v;
  }
  return "orario";
}

// ============================================================
// Normalizers: unknown → UI types (fail-closed)
// ============================================================

function normalizeArea(raw: unknown): Area | null {
  if (!isRecord(raw)) return null;

  const id = asString(raw.id);
  if (!id) return null;

  const name = asString(raw.name) ?? "";

  const maxTables = asNumber(raw.max_tables) ?? 0;

  // Compat legacy: max_capacity può non esistere.
  // NON inventiamo required nullable: in UI vogliamo un numero (0 se assente).
  const maxCapacity =
    asNumber(raw.max_capacity) ??
    // fallback legacy brutale ma controllato (se qualcuno usava max_tables come cap)
    (asNumber(raw.max_tables) ?? 0);

  const publicVisible = asBoolean(raw.public_visible) ?? true;

  return {
    id,
    name,
    max_tables: Number(maxTables) || 0,
    max_capacity: Number(maxCapacity) || 0,
    public_visible: publicVisible,
    restaurant_id: nullToUndef(asString(raw.restaurant_id)),
    created_at: nullToUndef(asString(raw.created_at)),
    updated_at: nullToUndef(asString(raw.updated_at)),
  };
}

function normalizeReservation(raw: unknown): Reservation | null {
  if (!isRecord(raw)) return null;

  const id = asString(raw.id);
  if (!id) return null;

  const date = asString(raw.date) ?? "";
  const time = asString(raw.time) ?? "";

  // pax compat: pax | (guests_adults + guests_children)
  const paxFromDb = asNumber(raw.pax) ?? 0;
  const adults = asNumber(raw.guests_adults) ?? 0;
  const children = asNumber(raw.guests_children) ?? 0;
  const paxComputed = paxFromDb || adults + children;

  const areaRaw = asString(raw.area);
  const area = areaRaw && areaRaw.trim() ? areaRaw : undefined;

  const email = nullToUndef(asString(raw.email));
  const notes = nullToUndef(asString(raw.notes));
  const created_at = nullToUndef(asString(raw.created_at));

  return {
    id,
    name: asString(raw.name) ?? "",
    phone: asString(raw.phone) ?? "",
    email,
    date,
    time,
    guests_adults: nullToUndef(asNumber(raw.guests_adults)),
    guests_children: nullToUndef(asNumber(raw.guests_children)),
    pax: Number(paxComputed) || 0,
    area,
    status: toReservationStatus(raw.status),
    notes,
    created_at,
  };
}

export default function ReservationsPage() {
  const [areas, setAreas] = useState<Area[]>([]);
  const [areaNameMap, setAreaNameMap] = useState<Map<string, string>>(new Map());
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedReservation, setSelectedReservation] = useState<Reservation | null>(null);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [orderBy, setOrderBy] = useState<OrderBy>("orario");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const restaurantId = useRestaurantStore((state: any) =>
    (state?.restaurantId || state?.restaurant_id || state?.selectedRestaurantId || state?.selectedRestaurant?.id || null) as string | null,
  );

  const today = dateInTimeZone();

  // Fetch iniziale + realtime
  useEffect(() => {
    let active = true;

    async function fetchAll() {
      setLoading(true);
      setErrorMessage(null);

      if (!restaurantId) {
        if (active) {
          setAreas([]);
          setReservations([]);
          setErrorMessage("Seleziona un ristorante per vedere la dashboard.");
          setLoading(false);
        }
        return;
      }

      const [resAreas, resRes] = await Promise.all([
        supabase.from("restaurant_areas").select("*").eq("restaurant_id", restaurantId).order("name"),
        supabase.from("reservations").select("*").eq("restaurant_id", restaurantId).eq("date", today),
      ]);

      if (!active) return;
      if (resAreas.error || resRes.error) {
        console.error("admin dashboard query failed", {
          areas_code: resAreas.error?.code,
          reservations_code: resRes.error?.code,
        });
        setAreas([]);
        setReservations([]);
        setErrorMessage("Impossibile caricare le prenotazioni di oggi.");
        setLoading(false);
        return;
      }

      const areasUI: Area[] = [];
      for (const item of asArray(resAreas.data)) {
        const a = normalizeArea(item);
        if (a) areasUI.push(a);
      }

      const resUI: Reservation[] = [];
      for (const item of asArray(resRes.data)) {
        const r = normalizeReservation(item);
        // qui possiamo essere più “stretti”: se mancano date/time/id non entra in UI
        if (r && r.id && r.date && r.time) resUI.push(r);
      }

      setAreas(areasUI);

      const m = new Map<string, string>();
      areasUI.forEach((a) => m.set(a.id, a.name));
      setAreaNameMap(m);

      setReservations(resUI);
      setLoading(false);
    }

    fetchAll();

    // Realtime su reservations (solo oggi)
    const channel = supabase
      .channel(`reservations-today-realtime:${restaurantId || "no-tenant"}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "reservations", filter: `restaurant_id=eq.${restaurantId}` },
        (payload) => {
          const rawNew: unknown =
            payload.eventType === "DELETE" ? payload.old : payload.new;
          const rawOld: unknown = payload.old;

          const newR = normalizeReservation(rawNew);
          const oldR = normalizeReservation(rawOld);

          const isTodayNew = !!(newR && newR.date === today);
          const isTodayOld = !!(oldR && oldR.date === today);

          setReservations((current) => {
            let next = [...current];

            // rimuovo eventuali duplicati/vecchi
            if (oldR?.id) next = next.filter((x) => x.id !== oldR.id);
            if (newR?.id) next = next.filter((x) => x.id !== newR.id);

            if (payload.eventType === "DELETE") {
              // per delete: aggiorno solo se l'old era today
              return isTodayOld ? next : current;
            }

            // per insert/update: se non è today, non lo aggiungo
            if (!isTodayNew) return next;

            return newR ? [...next, newR] : next;
          });
        },
      )
      .subscribe();

    return () => {
      active = false;
      channel.unsubscribe();
    };
  }, [restaurantId, today]);

  // Group reservations per area
  const reservationsByArea: Record<string, Reservation[]> = {};
  reservations.forEach((res) => {
    if (!res.area) return;
    if (!reservationsByArea[res.area]) reservationsByArea[res.area] = [];
    reservationsByArea[res.area].push(res);
  });

  // Stats
  const waitingList = reservations.filter((r) => r.status === "waiting_list");
  const orderedReservations = reservations.filter((r) => isOperationalReservation(r.status));

  if (orderBy === "area-orario") {
    orderedReservations.sort(
      (a, b) =>
        (a.area ?? "").localeCompare(b.area ?? "") || a.time.localeCompare(b.time),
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

    const guestsTotal = area?.max_capacity ?? 0;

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

  const totalBooked = orderedReservations.reduce((sum, r) => sum + (r.pax || 0), 0);
  const totalConfirmed = orderedReservations.filter((r) => r.status === "confirmed").length;
  const totalPending = orderedReservations.filter((r) => r.status === "pending").length;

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
            {errorMessage && (
              <div className="mb-6 rounded-xl border border-red-400/30 bg-red-500/10 p-4 text-sm text-red-200">
                {errorMessage}
              </div>
            )}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
              <div className="bg-white/5 backdrop-blur-lg border border-white/10 rounded-xl p-6">
                <p className="text-white/60 text-sm mb-2">Totale Persone</p>
                <p className="text-3xl font-bold text-white">{totalBooked}</p>
                <p className="text-white/40 text-xs mt-2">pax prenotati</p>
              </div>
              <div className="bg-white/5 backdrop-blur-lg border border-white/10 rounded-xl p-6">
                <p className="text-white/60 text-sm mb-2">Confermate</p>
                <p className="text-3xl font-bold text-green-400">{totalConfirmed}</p>
              </div>
              <div className="bg-white/5 backdrop-blur-lg border border-white/10 rounded-xl p-6">
                <p className="text-white/60 text-sm mb-2">In Attesa</p>
                <p className="text-3xl font-bold text-amber-400">{totalPending}</p>
              </div>
              <div className="bg-white/5 backdrop-blur-lg border border-white/10 rounded-xl p-6">
                <p className="text-white/60 text-sm mb-2">Lista Attesa</p>
                <p className="text-3xl font-bold text-neutral-400">{waitingList.length}</p>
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
                            className={`h-2 rounded-full ${getProgressColor(tablePercent)}`}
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
                            className={`h-2 rounded-full ${getProgressColor(paxPercent)}`}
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
                onChange={(e) => setOrderBy(parseOrderBy(e.target.value))}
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
              {(orderBy !== "waiting_list" ? orderedReservations : waitingList).length === 0 ? (
                <div className="text-center py-12 text-white/50">
                  Nessuna prenotazione per oggi.
                </div>
              ) : (
                (orderBy !== "waiting_list" ? orderedReservations : waitingList).map(
                  (reservation) => (
                    <div
                      key={reservation.id}
                      className="bg-white/5 backdrop-blur-lg border border-white/10 rounded-lg p-4 flex items-center justify-between"
                    >
                      <div>
                        <p className="text-white font-bold">
                          {reservation.time} - {reservation.name}
                        </p>
                        <p className="text-white/60 text-sm">({reservation.pax} pax)</p>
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
                  ),
                )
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
