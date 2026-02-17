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
  notes?: string;
}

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

export default function ReservationDetailPage() {
  const router = useRouter();
  const params = useParams();
  const id = String((params as any)?.id || "").trim();

  const store = useRestaurantStore();
  const restaurantId = useMemo(() => getRestaurantIdFromStore(store), [store]);

  const [loading, setLoading] = useState(true);
  const [reservation, setReservation] = useState<Reservation | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isEditOpen, setIsEditOpen] = useState(false);

  useEffect(() => {
    (async () => {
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

        const { data, error: e } = await supabase
          .from("reservations")
          .select("*")
          .eq("id", id)
          .eq("restaurant_id", restaurantId)
          .single();

        if (e) throw e;
        setReservation((data as Reservation) || null);
      } catch (err: any) {
        console.error("❌ Errore fetch dettaglio:", err);
        setError(err?.message || "Errore sconosciuto");
        setReservation(null);
      } finally {
        setLoading(false);
      }
    })();
  }, [id, restaurantId]);

  const handleDelete = async () => {
    if (!reservation || !restaurantId) return;
    if (!window.confirm("Vuoi davvero eliminare questa prenotazione?")) return;

    const { error } = await supabase
      .from("reservations")
      .delete()
      .eq("id", reservation.id)
      .eq("restaurant_id", restaurantId);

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
            // refresh dettaglio
            const { data } = await supabase
              .from("reservations")
              .select("*")
              .eq("id", reservation.id)
              .eq("restaurant_id", restaurantId)
              .single();
            setReservation((data as Reservation) || null);
          }}
        />
      )}
    </>
  );
}
