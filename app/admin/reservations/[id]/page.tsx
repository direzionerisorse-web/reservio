"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Trash2, Edit2 } from "lucide-react";
import { supabase } from "@/lib/supabaseClient";
import { useRestaurantStore } from "@/lib/store";
import ReservationModal from "@/components/ReservationModal";

type ReservationStatus =
  | "confirmed"
  | "pending"
  | "completed"
  | "cancelled"
  | "waiting_list";

/** DB RAW: può contenere null + campi legacy */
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

  area_id?: string | null;
  area?: string | null;

  status?: ReservationStatus | string | null;
  special_requests?: string | null;
  notes?: string | null;

  [key: string]: unknown;
};

/** UI: no null */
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

  // chiave area (id o nome legacy)
  area?: string;

  status: ReservationStatus;
  special_requests?: string;
  notes?: string;
};

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null;
}

function getRestaurantIdFromStore(store: unknown): string | null {
  if (!isRecord(store)) return null;

  const restaurant = isRecord(store.restaurant) ? store.restaurant : null;
  const selectedRestaurant = isRecord(store.selectedRestaurant)
    ? store.selectedRestaurant
    : null;

  const cands: unknown[] = [
    store.restaurantId,
    store.restaurant_id,
    store.selectedRestaurantId,
    store.currentRestaurantId,
    restaurant?.id,
    selectedRestaurant?.id,
  ];

  const found = cands.find((v) => typeof v === "string" && v.trim());
  return found ? String(found).trim() : null;
}

function safeInt(v: unknown, fallback = 0): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function safeText(v: unknown): string | undefined {
  if (v === null || v === undefined) return undefined;
  const s = String(v).trim();
  return s ? s : undefined;
}

function normalizeStatus(v: unknown): ReservationStatus {
  const s = safeText(v);
  if (
    s === "confirmed" ||
    s === "pending" ||
    s === "completed" ||
    s === "cancelled" ||
    s === "waiting_list"
  )
    return s;
  return "confirmed";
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

  const areaKey = safeText(r.area_id ?? r.area);

  return {
    id: String(r.id),
    restaurant_id: r.restaurant_id ?? null,
    name: String(r.name ?? "").trim(),
    phone: String(r.phone ?? "").trim(),
    email: safeText(r.email),
    date: String(r.date ?? "").trim(),
    time: String(r.time ?? "").trim(),
    pax: computePax(r),
    guests_adults:
      adults === null || adults === undefined ? undefined : safeInt(adults, 0),
    guests_children:
      children === null || children === undefined
        ? undefined
        : safeInt(children, 0),
    area: areaKey,
    status: normalizeStatus(r.status),
    special_requests: safeText(r.special_requests),
    notes: safeText(r.notes),
  };
}

export default function ReservationDetailPage() {
  const router = useRouter();
  const params = useParams();

  // ✅ niente any: tipizzo il params come record e leggo id in modo safe
  const id = useMemo(() => {
    const p = params as unknown as Record<string, string | string[] | undefined>;
    const v = p?.id;
    return Array.isArray(v) ? String(v[0] ?? "").trim() : String(v ?? "").trim();
  }, [params]);

  const store = useRestaurantStore();
  const restaurantId = useMemo(() => getRestaurantIdFromStore(store), [store]);

  const [loading, setLoading] = useState(true);
  const [reservation, setReservation] = useState<ReservationUI | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isEditOpen, setIsEditOpen] = useState(false);

  const fetchDetail = useMemo(() => {
    return async () => {
      setLoading(true);
      setError(null);

      try {
        if (!id) {
          setError("ID mancante");
          setReservation(null);
          return;
        }
        if (!restaurantId) {
          setError("restaurant_id mancante: seleziona un ristorante");
          setReservation(null);
          return;
        }

        // ✅ TS-proof: dopo la guard, restaurantId è string
        const rid: string = restaurantId;

        const { data, error: e } = await supabase
          .from("reservations")
          .select("*")
          .eq("id", id)
          .eq("restaurant_id", rid)
          .single();

        if (e) throw e;

        // DBRaw → normalize → UI (no null)
        const raw = (data as unknown) as ReservationDB;
        setReservation(raw ? normalizeReservation(raw) : null);
      } catch (err: unknown) {
        console.error("❌ Errore fetch dettaglio:", err);
        const msg =
          isRecord(err) && typeof err.message === "string"
            ? err.message
            : "Errore sconosciuto";
        setError(msg);
        setReservation(null);
      } finally {
        setLoading(false);
      }
    };
  }, [id, restaurantId]);

  useEffect(() => {
    fetchDetail();
  }, [fetchDetail]);

  const handleDelete = async () => {
    if (!reservation || !restaurantId) return;
    if (!window.confirm("Vuoi davvero eliminare questa prenotazione?")) return;

    const rid: string = restaurantId;

    const { error } = await supabase
      .from("reservations")
      .delete()
      .eq("id", reservation.id)
      .eq("restaurant_id", rid);

    if (error) {
      console.error("❌ Delete error:", error);
      alert("Errore durante l'eliminazione");
      return;
    }

    router.push("/admin/reservations");
  };

  if (loading) return <div className="p-6 text-neutral-300">Caricamento…</div>;

  if (error) {
    return (
      <div className="p-6">
        <button
          onClick={() => router.back()}
          className="inline-flex items-center gap-2 text-sm text-primary-300 hover:text-primary-200"
        >
          <ArrowLeft className="w-4 h-4" />
          Indietro
        </button>
        <div className="mt-4 bg-rose-500/10 border border-rose-500/30 rounded-xl p-4 text-rose-200 text-sm">
          ❌ {error}
        </div>
      </div>
    );
  }

  if (!reservation) {
    return (
      <div className="p-6 text-neutral-300">Nessuna prenotazione trovata.</div>
    );
  }

  const dayLabel = new Date(`${reservation.date}T00:00:00`).toLocaleDateString(
    "it-IT",
    {
      weekday: "long",
      day: "2-digit",
      month: "long",
      year: "numeric",
    },
  );

  return (
    <>
      <div className="max-w-3xl mx-auto p-6 space-y-4">
        <div className="flex items-center justify-between">
          <button
            onClick={() => router.push("/admin/reservations")}
            className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-neutral-200 hover:bg-white/10"
          >
            <ArrowLeft className="w-4 h-4" />
            Prenotazioni
          </button>

          <div className="flex gap-2">
            <button
              onClick={() => setIsEditOpen(true)}
              className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-blue-600/30 hover:bg-blue-600/50 text-blue-200 border border-blue-500/30"
            >
              <Edit2 className="w-4 h-4" />
              Modifica
            </button>
            <button
              onClick={handleDelete}
              className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-rose-600/30 hover:bg-rose-600/50 text-rose-200 border border-rose-500/30"
            >
              <Trash2 className="w-4 h-4" />
              Elimina
            </button>
          </div>
        </div>

        <div className="bg-gradient-to-br from-neutral-900 to-neutral-950 border border-white/10 rounded-2xl shadow-2xl p-6">
          <h1 className="text-2xl font-bold text-white">
            Dettagli Prenotazione
          </h1>
          <p className="text-xs text-neutral-500 mt-1">ID: {reservation.id}</p>

          <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-neutral-400 text-xs">Cliente</p>
              <p className="text-white font-semibold">{reservation.name}</p>
            </div>
            <div>
              <p className="text-neutral-400 text-xs">Telefono</p>
              <p className="text-white font-semibold">{reservation.phone}</p>
            </div>

            <div>
              <p className="text-neutral-400 text-xs">Data</p>
              <p className="text-white font-semibold">{dayLabel}</p>
            </div>
            <div>
              <p className="text-neutral-400 text-xs">Orario</p>
              <p className="text-white font-semibold">{reservation.time}</p>
            </div>

            <div>
              <p className="text-neutral-400 text-xs">Pax</p>
              <p className="text-white font-semibold">
                {reservation.pax} ({reservation.guests_adults || 0}a +{" "}
                {reservation.guests_children || 0}b)
              </p>
            </div>
            <div>
              <p className="text-neutral-400 text-xs">Area</p>
              <p className="text-white font-semibold">
                {reservation.area || "-"}
              </p>
            </div>

            {reservation.email && (
              <div className="sm:col-span-2">
                <p className="text-neutral-400 text-xs">Email</p>
                <p className="text-white font-semibold">{reservation.email}</p>
              </div>
            )}

            {(reservation.special_requests || reservation.notes) && (
              <div className="sm:col-span-2">
                <p className="text-neutral-400 text-xs">Note</p>
                <p className="text-white whitespace-pre-wrap">
                  {reservation.special_requests || reservation.notes}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {isEditOpen && (
        <ReservationModal
          isOpen={isEditOpen}
          reservation={reservation}
          onClose={() => setIsEditOpen(false)}
          onSuccess={async () => {
            setIsEditOpen(false);
            await fetchDetail();
          }}
        />
      )}
    </>
  );
}