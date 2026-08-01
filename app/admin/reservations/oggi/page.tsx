// app/admin/reservations/oggi/page.tsx
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Printer, Eye, Edit2, Trash2, ArrowLeft } from "lucide-react";
import { supabase } from "@/lib/supabaseClient";
import { useRestaurantStore } from "@/lib/store";
import ReservationModal from "@/components/ReservationModal";
import ReservationDetailModal from "@/components/ReservationDetailModal";

type ReservationStatus =
  | "confirmed"
  | "pending"
  | "arriving"
  | "completed"
  | "cancelled"
  | "waiting_list";

/** API AREAS: ritorna anche tables[] */
type ApiTable = { table_label?: string | null; capacity?: number | null };
type ApiArea = {
  id: string;
  restaurant_id?: string | null;
  name?: string | null;
  tables?: ApiTable[] | null;
};

/** DB RAW: può contenere null + campi legacy (adults/children) */
type ReservationDB = {
  id: string;
  restaurant_id?: string | null;
  name: string | null;
  phone: string | null;
  email?: string | null;
  date: string | null;
  time: string | null;
  pax?: number | null;
  guests_adults?: number | null;
  guests_children?: number | null;
  adults?: number | null;
  children?: number | null;
  area?: string | null;
  status?: ReservationStatus | null;
  special_requests?: string | null;
  notes?: string | null;
  created_at?: string | null;
};

/** UI: quello che vogliono i modali (no null) */
type ReservationUI = {
  id: string;
  restaurant_id?: string | null;
  name: string;
  phone: string;
  email?: string;
  date: string;
  time: string;
  pax: number;
  guests_adults?: number;
  guests_children?: number;
  area?: string;
  status: ReservationStatus;
  special_requests?: string;
  notes?: string;
  created_at?: string;
};

type AreaUI = {
  id: string;
  restaurant_id?: string | null;
  name: string;
  max_tables: number;
  max_capacity: number;
};

const statusLabels: Record<ReservationStatus, string> = {
  confirmed: "Confermata",
  pending: "In Attesa",
  arriving: "Arrivata",
  completed: "Completata",
  cancelled: "Annullata",
  waiting_list: "Lista Attesa",
};

const statusStyles: Record<
  ReservationStatus,
  { bg: string; text: string; badge: string }
> = {
  confirmed: {
    bg: "from-emerald-900/40 to-teal-900/40 border-emerald-500/50",
    text: "text-emerald-300",
    badge:
      "bg-gradient-to-r from-emerald-500 to-teal-400 text-black font-bold shadow-lg shadow-emerald-500/50",
  },
  pending: {
    bg: "from-amber-900/40 to-orange-900/40 border-amber-500/50",
    text: "text-amber-300",
    badge:
      "bg-gradient-to-r from-amber-400 to-orange-500 text-black font-bold shadow-lg shadow-amber-500/50",
  },
  arriving: {
    bg: "from-cyan-900/40 to-blue-900/40 border-cyan-500/50",
    text: "text-cyan-300",
    badge:
      "bg-gradient-to-r from-cyan-400 to-blue-500 text-black font-bold shadow-lg shadow-cyan-500/50",
  },
  completed: {
    bg: "from-cyan-900/40 to-blue-900/40 border-cyan-500/50",
    text: "text-cyan-300",
    badge:
      "bg-gradient-to-r from-cyan-400 to-blue-500 text-black font-bold shadow-lg shadow-cyan-500/50",
  },
  cancelled: {
    bg: "from-rose-900/40 to-red-900/40 border-rose-500/50",
    text: "text-rose-300",
    badge:
      "bg-gradient-to-r from-rose-500 to-red-600 text-white font-bold shadow-lg shadow-rose-500/50",
  },
  waiting_list: {
    bg: "from-purple-900/40 to-violet-900/40 border-purple-500/50",
    text: "text-purple-300",
    badge:
      "bg-gradient-to-r from-purple-500 to-violet-600 text-white font-bold shadow-lg shadow-purple-500/50",
  },
};

function getRestaurantIdFromStore(store: any): string | null {
  const cands = [
    store?.restaurantId,
    store?.restaurant_id,
    store?.selectedRestaurantId,
    store?.currentRestaurantId,
    store?.restaurant?.id,
    store?.selectedRestaurant?.id,
  ];
  const found = cands.find((v) => typeof v === "string" && v.trim());
  return found ? String(found).trim() : null;
}

function getLocalISODate(): string {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function hhmm(v: any): string {
  const s = String(v ?? "").trim();
  if (!s) return "";
  return s.length >= 5 ? s.slice(0, 5) : s;
}

function safeInt(v: any, fallback = 0): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function safeText(v: any): string | undefined {
  if (v === null || v === undefined) return undefined;
  const s = String(v).trim();
  return s ? s : undefined;
}

function computePax(r: ReservationDB): number {
  const pax = safeInt(r.pax, -1);
  if (pax > 0) return pax;

  const a = safeInt(r.guests_adults ?? r.adults, 0);
  const c = safeInt(r.guests_children ?? r.children, 0);
  const sum = a + c;
  return sum > 0 ? sum : 0;
}

function normalizeReservation(r: ReservationDB): ReservationUI {
  const adults = r.guests_adults ?? r.adults;
  const children = r.guests_children ?? r.children;

  return {
    id: String(r.id),
    restaurant_id: r.restaurant_id ?? null,
    name: String(r.name ?? "").trim(),
    phone: String(r.phone ?? "").trim(),
    email: safeText(r.email),
    date: String(r.date ?? "").trim(),
    time: hhmm(r.time),
    pax: computePax(r),
    guests_adults:
      adults === null || adults === undefined ? undefined : safeInt(adults, 0),
    guests_children:
      children === null || children === undefined
        ? undefined
        : safeInt(children, 0),
    area: r.area ?? undefined,
    status: (r.status ?? "confirmed") as ReservationStatus,
    special_requests: safeText(r.special_requests),
    notes: safeText(r.notes),
    created_at: safeText(r.created_at),
  };
}

function isOperationalReservation(r: ReservationUI): boolean {
  return r.status !== "cancelled" && r.status !== "waiting_list";
}
async function getAccessToken(): Promise<string | null> {
  try {
    const { data } = await supabase.auth.getSession();
    return data?.session?.access_token || null;
  } catch {
    return null;
  }
}

function sumTablesCapacity(tables: any): number {
  if (!Array.isArray(tables)) return 0;
  return tables.reduce((s, t) => s + (Number(t?.capacity) || 0), 0);
}

export default function PrenotazioniOggiPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const store = useRestaurantStore();
  const restaurantId = useMemo(() => getRestaurantIdFromStore(store), [store]);

  const returnTo = searchParams.get("returnTo");
  const returnLabel = searchParams.get("returnLabel") || "Sala";
  const returnStep = searchParams.get("returnStep");

  const today = useMemo(() => getLocalISODate(), []);

  const [areas, setAreas] = useState<AreaUI[]>([]);
  const [areaNameMap, setAreaNameMap] = useState<Map<string, string>>(
    new Map(),
  );
  const [reservations, setReservations] = useState<ReservationUI[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedReservation, setSelectedReservation] =
    useState<ReservationUI | null>(null);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);

  const areaIdsSet = useMemo(() => new Set(areas.map((a) => a.id)), [areas]);
  const areaIdByName = useMemo(() => {
    const m = new Map<string, string>();
    areas.forEach((a) => m.set(a.name.toLowerCase(), a.id));
    return m;
  }, [areas]);

  // ✅ Aree: fonte verità = /api/areas (ritorna tables)
  const fetchAreas = useCallback(async () => {
    try {
      if (!restaurantId) {
        setAreas([]);
        setAreaNameMap(new Map());
        return;
      }

      const token = await getAccessToken();
      const qs = `?restaurant_id=${encodeURIComponent(restaurantId)}`;
      const res = await fetch(`/api/areas${qs}`, {
        method: "GET",
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        credentials: "include",
      });

      const result = await res.json().catch(() => ({}) as any);
      const list = (result.areas || []) as ApiArea[];

      const ui: AreaUI[] = (list || []).map((a) => ({
        id: String(a.id),
        restaurant_id: a.restaurant_id ?? null,
        name: String(a.name ?? "").trim() || "—",
        max_tables: Array.isArray(a.tables) ? a.tables.length : 0,
        max_capacity: sumTablesCapacity(a.tables), // 🔥 capienza reale
      }));

      ui.sort((a, b) => a.name.localeCompare(b.name));
      setAreas(ui);

      const m = new Map<string, string>();
      ui.forEach((a) => m.set(a.id, a.name));
      setAreaNameMap(m);
    } catch (err) {
      console.error("❌ Errore fetch aree (OGGI):", err);
      setAreas([]);
      setAreaNameMap(new Map());
    }
  }, [restaurantId]);

  const fetchReservations = useCallback(async () => {
    try {
      if (!restaurantId) {
        setReservations([]);
        return;
      }

      const { data, error } = await supabase
        .from("reservations")
        .select("*")
        .eq("restaurant_id", restaurantId)
        .eq("date", today)
        .order("time", { ascending: true });

      if (error) throw error;

      const rows = ((data || []) as ReservationDB[]).map(normalizeReservation);
      setReservations(rows);
    } catch (err) {
      console.error("❌ Errore fetch prenotazioni oggi:", err);
      setReservations([]);
    }
  }, [restaurantId, today]);

  useEffect(() => {
    (async () => {
      setLoading(true);
      await fetchAreas();
      await fetchReservations();
      setLoading(false);
    })();
  }, [fetchAreas, fetchReservations]);

  // realtime tenant-filtered
  useEffect(() => {
    if (!restaurantId) return;

    const ch = supabase
      .channel(`prenotazioni-oggi:${restaurantId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "reservations",
          filter: `restaurant_id=eq.${restaurantId}`,
        },
        (payload) => {
          const row: any = payload.new || payload.old;
          if (row?.date !== today) return;
          fetchReservations();
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(ch);
    };
  }, [restaurantId, today, fetchReservations]);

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

  const operationalReservations = useMemo(
    () => reservations.filter(isOperationalReservation),
    [reservations],
  );
  const visibleReservations = useMemo(
    () => reservations.filter((r) => r.status !== "cancelled"),
    [reservations],
  );
  // helpers dashboard (compat: area può essere id O nome)
  const reservationsByArea = useMemo(() => {
    const out: Record<string, ReservationUI[]> = {};

    for (const r of operationalReservations) {
      if (!r.area) continue;

      let key = r.area;

      // se non è un id area, provo a mapparlo per nome
      if (!areaIdsSet.has(key)) {
        const mapped = areaIdByName.get(String(key).toLowerCase());
        if (mapped) key = mapped;
      }

      if (!out[key]) out[key] = [];
      out[key].push(r);
    }

    return out;
  }, [operationalReservations, areaIdsSet, areaIdByName]);

  const getAreaOccupancy = (areaId: string) => {
    const area = areas.find((a) => a.id === areaId);
    const resList = reservationsByArea[areaId] || [];
    const guestsUsed = resList.reduce((sum, r) => sum + safeInt(r.pax, 0), 0);
    const guestsTotal = area?.max_capacity ?? 0;
    const available =
      guestsTotal > 0 ? Math.max(guestsTotal - guestsUsed, 0) : 0;

    return {
      guestsUsed,
      guestsTotal,
      available,
      areaName: area?.name ?? "-",
    };
  };

  const getPercent = (val: number, total: number) =>
    total ? Math.round((val / total) * 100) : 0;
  const getProgressColor = (percent: number) => {
    if (percent < 60) return "from-emerald-500 to-teal-500";
    if (percent < 85) return "from-amber-500 to-orange-500";
    return "from-rose-500 to-red-600";
  };

  const totalGuests = operationalReservations.reduce(
    (sum, r) => sum + safeInt(r.pax, 0),
    0,
  );
  const confirmed = reservations.filter((r) => r.status === "confirmed").length;
  const pending = reservations.filter((r) => r.status === "pending").length;
  const waitingList = reservations.filter(
    (r) => r.status === "waiting_list",
  ).length;

  const sortedRes = useMemo(() => {
    return [...visibleReservations].sort((a, b) => {
      if (a.time !== b.time) return a.time.localeCompare(b.time);
      if (a.area !== b.area) return (a.area ?? "").localeCompare(b.area ?? "");
      return a.name.localeCompare(b.name);
    });
  }, [visibleReservations]);

  const handleGoToWaitingList = () => {
    router.push("/admin/prenotazioni?filter=waiting_list");
  };

  if (loading)
    return <div className="text-white p-8 text-center">Caricamento...</div>;

  return (
    <>
      <style>{`
        @media print { .no-print { display: none; } }
        @page { margin: 10mm; }
      `}</style>

      {!restaurantId && (
        <div className="p-6">
          <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-4 text-amber-200 text-sm">
            ⚠️ <b>restaurant_id mancante</b>: seleziona un ristorante per vedere
            le prenotazioni.
          </div>
        </div>
      )}

      {/* HEADER */}
      <div className="sticky top-0 z-40 p-6 bg-gradient-to-r from-slate-950 via-slate-900 to-slate-950 border-b border-cyan-500/20 backdrop-blur-xl no-print">
        {returnTo ? (
          <div className="mb-4 rounded-2xl border border-cyan-400/20 bg-cyan-500/10 p-4 shadow-[0_12px_40px_rgba(0,0,0,0.18)]">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-cyan-100/75">
                  Flusso guidato attivo
                </div>
                <div className="mt-1 text-sm font-semibold text-white">
                  Stai completando Inizio servizio
                </div>
                <div className="mt-1 text-sm text-white/70">
                  Sei entrato qui dallo step{" "}
                  <span className="font-semibold text-white">{returnLabel}</span>
                  {returnStep ? " · torna lì appena chiudi il controllo sala." : "."}
                </div>
              </div>

              <Link
                href={returnTo}
                className="inline-flex items-center gap-2 rounded-2xl bg-cyan-400 px-4 py-3 text-sm font-semibold text-slate-950 transition hover:bg-cyan-300"
              >
                <ArrowLeft className="h-4 w-4" />
                Torna all&apos;apertura
              </Link>
            </div>
          </div>
        ) : null}

        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-4xl font-black bg-gradient-to-r from-cyan-400 via-purple-400 to-cyan-400 bg-clip-text text-transparent">
              📊 OGGI
            </h1>
            <p className="text-slate-400 text-sm mt-1">
              {new Date(`${today}T00:00:00`).toLocaleDateString("it-IT", {
                weekday: "long",
                day: "2-digit",
                month: "long",
              })}
            </p>
          </div>
          <button
            onClick={() => window.print()}
            className="no-print flex gap-2 items-center px-6 py-3 rounded-lg bg-gradient-to-r from-cyan-600 via-cyan-500 to-cyan-600 hover:from-cyan-700 hover:to-cyan-700 text-white font-bold shadow-lg shadow-cyan-500/40 transition-all transform hover:scale-105"
          >
            <Printer size={20} />
            Stampa
          </button>
        </div>
      </div>

      <div className="p-6 space-y-6 max-w-7xl mx-auto">
        {/* MINI DASHBOARD */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 print:grid-cols-4">
          <button
            type="button"
            className="bg-gradient-to-br from-slate-800 to-slate-900 border border-cyan-500/30 rounded-lg p-4 shadow-lg shadow-cyan-500/20 text-left"
          >
            <p className="text-xs font-semibold text-cyan-400 uppercase tracking-widest">
              Persone
            </p>
            <p className="text-3xl font-black text-cyan-300 mt-2">
              {totalGuests}
            </p>
            <div className="w-full h-1 bg-slate-700 rounded-full mt-3">
              <div className="h-full w-full bg-gradient-to-r from-cyan-500 to-cyan-400 rounded-full" />
            </div>
          </button>

          <button
            type="button"
            className="bg-gradient-to-br from-slate-800 to-slate-900 border border-emerald-500/30 rounded-lg p-4 shadow-lg shadow-emerald-500/20 text-left"
          >
            <p className="text-xs font-semibold text-emerald-400 uppercase tracking-widest">
              ✓ Confermate
            </p>
            <p className="text-3xl font-black text-emerald-300 mt-2">
              {confirmed}
            </p>
            <div className="w-full h-1 bg-slate-700 rounded-full mt-3">
              <div
                className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 rounded-full"
                style={{ width: `${Math.min(confirmed * 25, 100)}%` }}
              />
            </div>
          </button>

          <button
            type="button"
            className="bg-gradient-to-br from-slate-800 to-slate-900 border border-amber-500/30 rounded-lg p-4 shadow-lg shadow-amber-500/20 text-left"
          >
            <p className="text-xs font-semibold text-amber-400 uppercase tracking-widest">
              ⏳ Attesa
            </p>
            <p className="text-3xl font-black text-amber-300 mt-2">{pending}</p>
            <div className="w-full h-1 bg-slate-700 rounded-full mt-3">
              <div
                className="h-full bg-gradient-to-r from-amber-500 to-orange-400 rounded-full"
                style={{ width: `${Math.min(pending * 25, 100)}%` }}
              />
            </div>
          </button>

          <button
            type="button"
            className="bg-gradient-to-br from-slate-800 to-slate-900 border border-purple-500/30 rounded-lg p-4 shadow-lg shadow-purple-500/20 text-left"
            onClick={handleGoToWaitingList}
          >
            <p className="text-xs font-semibold text-purple-400 uppercase tracking-widest">
              📋 Lista d'attesa
            </p>
            <p className="text-3xl font-black text-purple-300 mt-2">
              {waitingList}
            </p>
            <div className="w-full h-1 bg-slate-700 rounded-full mt-3">
              <div
                className="h-full bg-gradient-to-r from-purple-500 to-violet-500 rounded-full"
                style={{ width: `${Math.min(waitingList * 25, 100)}%` }}
              />
            </div>
          </button>
        </div>

        {/* AREE OCCUPANCY */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 print:grid-cols-3">
          {areas.map((area) => {
            const occ = getAreaOccupancy(area.id);
            const pct = getPercent(occ.guestsUsed, occ.guestsTotal);
            const color = getProgressColor(pct);

            return (
              <div
                key={area.id}
                className="bg-gradient-to-br from-slate-800 to-slate-900 border border-slate-700/50 rounded-lg p-4"
              >
                <div className="flex items-center justify-between mb-2">
                  <p className="font-bold text-white text-sm">{occ.areaName}</p>
                  <p className="text-xs font-bold text-slate-400">
                    {occ.guestsTotal > 0 ? `${pct}%` : "—"}
                  </p>
                </div>

                <div className="flex items-end justify-between gap-3">
                  <div>
                    <p className="text-2xl font-black text-cyan-300">
                      {occ.guestsUsed}
                    </p>
                    <p className="text-xs text-slate-400">
                      / {occ.guestsTotal > 0 ? occ.guestsTotal : "—"} posti
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="text-xs text-slate-400">Disponibili</p>
                    <p className="text-xl font-black text-emerald-300">
                      {occ.guestsTotal > 0 ? occ.available : "—"}
                    </p>
                  </div>
                </div>

                <div className="w-full h-1.5 bg-slate-700 rounded-full mt-3 overflow-hidden">
                  <div
                    className={`h-full bg-gradient-to-r ${color} rounded-full transition-all`}
                    style={{ width: `${occ.guestsTotal > 0 ? pct : 0}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>

        {/* LISTA PRENOTAZIONI OGGI */}
        <div className="space-y-2">
          <h2 className="text-lg font-bold text-white uppercase tracking-widest">
            Prenotazioni oggi (Orario → Area)
          </h2>

          {sortedRes.length === 0 ? (
            <div className="text-center py-12 text-slate-400">
              <p className="text-lg">Nessuna prenotazione per oggi</p>
            </div>
          ) : (
            <div className="space-y-2">
              {sortedRes.map((res) => {
                const style = statusStyles[res.status];
                const areaLabel =
                  (res.area ? areaNameMap.get(res.area) : null) ||
                  res.area ||
                  "N/A";

                return (
                  <div
                    key={res.id}
                    className={`group bg-gradient-to-r ${style.bg} border rounded-lg p-3 hover:shadow-lg transition-all hover:scale-[1.01]`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 flex-1 min-w-0">
                        <span
                          className={`text-sm font-bold font-mono ${style.text}`}
                        >
                          {res.time}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded text-xs ${style.badge} whitespace-nowrap`}
                        >
                          {statusLabels[res.status]}
                        </span>
                        <div className="flex-1 min-w-0">
                          <p className="text-white font-semibold text-sm truncate">
                            {res.name}
                          </p>
                          <p className="text-slate-400 text-xs truncate">
                            {res.phone}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 text-xs font-semibold">
                        <span className="bg-slate-700/50 px-2 py-1 rounded text-slate-300">
                          {res.pax} 👥
                        </span>
                        <span className="bg-slate-700/50 px-2 py-1 rounded text-slate-300 hidden sm:inline">
                          {areaLabel}
                        </span>
                      </div>

                      <div className="flex gap-1 no-print opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          onClick={() => {
                            setSelectedReservation(res);
                            setIsDetailModalOpen(true);
                          }}
                          className="p-1.5 rounded bg-cyan-600/30 hover:bg-cyan-600/60 text-cyan-300 transition"
                          title="Dettagli"
                        >
                          <Eye size={16} />
                        </button>
                        <button
                          onClick={() => {
                            setSelectedReservation(res);
                            setIsEditModalOpen(true);
                          }}
                          className="p-1.5 rounded bg-blue-600/30 hover:bg-blue-600/60 text-blue-300 transition"
                          title="Modifica"
                        >
                          <Edit2 size={16} />
                        </button>
                        <button
                          onClick={() => handleDelete(res.id)}
                          className="p-1.5 rounded bg-rose-600/30 hover:bg-rose-600/60 text-rose-300 transition"
                          title="Elimina"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>

                    {res.special_requests && (
                      <p className="text-xs text-slate-200 mt-2 pl-12 italic truncate">
                        📝 {res.special_requests}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* MODALI */}
      {isDetailModalOpen && selectedReservation && (
        <ReservationDetailModal
          reservation={{
            ...selectedReservation,
            area: selectedReservation.area
              ? areaNameMap.get(selectedReservation.area) ||
                selectedReservation.area
              : undefined,
          }}
          onClose={() => setIsDetailModalOpen(false)}
          isOpen={isDetailModalOpen}
        />
      )}

      {isEditModalOpen && selectedReservation && (
        <ReservationModal
          isOpen={isEditModalOpen}
          reservation={selectedReservation}
          onClose={() => setIsEditModalOpen(false)}
          onSuccess={async () => {
            setIsEditModalOpen(false);
            setSelectedReservation(null);
            await fetchReservations();
          }}
        />
      )}
    </>
  );
}
