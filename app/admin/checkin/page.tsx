"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  CheckCircle2,
  Clock,
  UsersRound,
  RefreshCw,
  AlertTriangle,
} from "lucide-react";
import { supabase } from "@/lib/supabaseClient";
import { useRestaurantStore } from "@/lib/store";
import { dateInTimeZone, isOperationalReservation } from "@/lib/reservations/core";
import QRScanner from "@/components/QRScanner";

interface Reservation {
  id: string;
  name: string;
  time: string;
  date: string;
  area?: string;
  table_number?: number;
  checked_in_at?: string;
  pax?: number;
  status?: string;
}

/**
 * DBRaw shape coerente col select: valori nullable → normalizziamo in UI
 * (Enterprise 2030: DBRaw (nullable) → normalize → UI (undefined/optional))
 */
type ReservationDBRaw = {
  id: string | number | null;
  name: string | null;
  time: string | null;
  date: string | null;
  area: string | null;
  table_number: number | null;
  checked_in_at: string | null;
  pax: number | null;
  status: string | null;
  restaurant_id: string | null;
};

function asStringOrEmpty(v: unknown): string {
  return typeof v === "string" ? v : v == null ? "" : String(v);
}

function rowToReservation(raw: unknown): Reservation | null {
  if (!raw || typeof raw !== "object") return null;

  const r = raw as Partial<ReservationDBRaw>;

  if (r.id == null) return null;

  return {
    id: String(r.id),
    name: asStringOrEmpty(r.name),
    time: asStringOrEmpty(r.time),
    date: asStringOrEmpty(r.date),
    // 🔥 fix Vercel: null → undefined (area?: string)
    area: r.area ?? undefined,
    table_number: r.table_number ?? undefined,
    checked_in_at: r.checked_in_at ?? undefined,
    pax: r.pax ?? undefined,
    status: r.status ?? undefined,
  };
}

export default function CheckInPage() {
  const [todayReservations, setTodayReservations] = useState<Reservation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [checkingInId, setCheckingInId] = useState<string | null>(null);

  const restaurantId = useRestaurantStore((state: any) =>
    (state?.restaurantId ||
      state?.restaurant_id ||
      state?.selectedRestaurantId ||
      state?.selectedRestaurant?.id ||
      null) as string | null,
  );

  const aliveRef = useRef(true);
  const debounceTimerRef = useRef<number | null>(null);
  const inFlightRef = useRef<Promise<void> | null>(null);

  const today = useMemo(() => dateInTimeZone(), []);
  const todayCheckins = useMemo(
    () => todayReservations.filter((reservation) => reservation.checked_in_at),
    [todayReservations],
  );
  const expectedArrivals = useMemo(
    () => todayReservations.filter((reservation) => !reservation.checked_in_at),
    [todayReservations],
  );
  const checkinGuideLine =
    todayCheckins.length > 0
      ? `${todayCheckins.length} check-in registrati: controlla tavolo e area prima di accompagnare il cliente.`
      : "Quando arriva un cliente, scansiona il QR o cerca la prenotazione prima di mandarlo in sala.";

  const fetchTodayCheckins = async () => {
    if (inFlightRef.current) return inFlightRef.current;

    const p = (async () => {
      setLoading(true);
      setError(null);

      try {
        if (!restaurantId) {
          throw new Error("Seleziona un ristorante per vedere gli arrivi di oggi.");
        }
        const { data, error: queryError } = await supabase
          .from("reservations")
          .select(
            "id, name, time, date, area, table_number, checked_in_at, pax, status, restaurant_id"
          )
          .eq("restaurant_id", restaurantId)
          .eq("date", today)
          .order("time", { ascending: true });

        if (queryError) throw queryError;

        const rows: unknown[] = Array.isArray(data) ? data : [];

        const normalized: Reservation[] = rows
          .map(rowToReservation)
          .filter((x): x is Reservation => Boolean(x))
          .filter((reservation) => isOperationalReservation(reservation.status));

        if (aliveRef.current) setTodayReservations(normalized);
      } catch (err: unknown) {
        console.error("Errore caricamento check-in:", err);
        if (aliveRef.current) {
          const msg =
            err && typeof err === "object" && "message" in err
              ? asStringOrEmpty((err as any).message)
              : "Errore nel caricamento dei dati";
          setError(msg);
        }
      } finally {
        if (aliveRef.current) setLoading(false);
      }
    })();

    inFlightRef.current = p.finally(() => {
      inFlightRef.current = null;
    });

    return inFlightRef.current;
  };

  const checkInReservation = async (reservationId: string) => {
    setCheckingInId(reservationId);
    setError(null);
    try {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (!token) throw new Error("Sessione scaduta. Effettua di nuovo il login.");

      const response = await fetch("/api/checkin", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ reservationId }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || !result?.success) {
        throw new Error(result?.message || "Check-in non riuscito.");
      }
      await fetchTodayCheckins();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Check-in non riuscito.");
    } finally {
      setCheckingInId(null);
    }
  };

  useEffect(() => {
    aliveRef.current = true;
    void fetchTodayCheckins();

    if (!restaurantId) return;

    const channel = supabase
      .channel(`checkin-realtime:${restaurantId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "reservations",
          filter: `restaurant_id=eq.${restaurantId}`,
        },
        (payload) => {
          const changed = (payload.new || payload.old) as { date?: string };
          if (changed?.date !== today) return;
          if (debounceTimerRef.current) {
            window.clearTimeout(debounceTimerRef.current);
          }
          debounceTimerRef.current = window.setTimeout(() => {
            void fetchTodayCheckins();
          }, 250);
        }
      )
      .subscribe();

    return () => {
      aliveRef.current = false;
      if (debounceTimerRef.current) {
        window.clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
      supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [today, restaurantId]);

  return (
    <div className="p-6 lg:p-10 space-y-10">
      <div className="space-y-2">
        <h1 className="text-3xl font-bold bg-gradient-to-r from-secondary-400 to-primary-400 bg-clip-text text-transparent">
          Check-in & Reception
        </h1>
        <p className="text-sm text-white/60">
          Gestisci arrivi, QR e passaggio verso la sala.
        </p>
      </div>

      <section className="grid gap-3 lg:grid-cols-[1.35fr_1fr]">
        <div className="rounded-xl border border-secondary-400/25 bg-secondary-400/10 p-4">
          <p className="text-[11px] uppercase tracking-widest text-secondary-200/80">
            Prossimo passo
          </p>
          <p className="mt-1 text-sm font-semibold text-white">
            {checkinGuideLine}
          </p>
          <p className="mt-2 text-xs text-white/60">
            Nora puo portarti qui quando dici che un cliente e arrivato o che
            vuoi controllare gli ingressi.
          </p>
        </div>
        <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
          <p className="text-[11px] uppercase tracking-widest text-white/45">
            Da controllare
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <span className="rounded-full border border-white/10 bg-black/20 px-3 py-1 text-xs text-white/75">
              QR letto correttamente
            </span>
            <span className="rounded-full border border-white/10 bg-black/20 px-3 py-1 text-xs text-white/75">
              tavolo assegnato
            </span>
            <span className="rounded-full border border-white/10 bg-black/20 px-3 py-1 text-xs text-white/75">
              note cliente viste
            </span>
          </div>
        </div>
      </section>

      <QRScanner />

      <section className="border border-white/10 rounded-2xl p-6 bg-gradient-to-br from-neutral-900 to-neutral-950">
        <h2 className="mb-4 flex items-center gap-2 text-xl font-semibold text-white">
          <UsersRound className="h-5 w-5 text-secondary-400" />
          Arrivi attesi oggi
        </h2>
        {!loading && expectedArrivals.length === 0 ? (
          <p className="text-sm text-white/60">Nessun arrivo in attesa.</p>
        ) : (
          <div className="space-y-3">
            {expectedArrivals.map((reservation) => (
              <div key={reservation.id} className="flex items-center justify-between gap-4 rounded-xl border border-white/10 bg-white/5 p-4">
                <div>
                  <p className="font-semibold text-white">{reservation.time} · {reservation.name}</p>
                  <p className="text-xs text-white/60">{reservation.pax ?? 0} ospiti · {reservation.area || "Area non assegnata"}</p>
                </div>
                <button
                  type="button"
                  onClick={() => void checkInReservation(reservation.id)}
                  disabled={checkingInId === reservation.id}
                  className="rounded-lg bg-green-500 px-4 py-2 text-sm font-semibold text-black disabled:opacity-50"
                >
                  {checkingInId === reservation.id ? "Registro…" : "Segna arrivato"}
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="border border-white/10 rounded-2xl p-6 bg-gradient-to-br from-neutral-900 to-neutral-950">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-semibold text-white flex gap-2 items-center">
            <CheckCircle2 className="w-5 h-5 text-green-400" />
            Check-in di oggi
          </h2>
          <button
            onClick={() => void fetchTodayCheckins()}
            disabled={loading}
            className="px-3 py-2 rounded-lg bg-white/10 text-white hover:bg-white/20 text-xs flex items-center gap-2 disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            Aggiorna
          </button>
        </div>

        {error && (
          <div className="mb-4 p-4 rounded-lg bg-red-500/10 border border-red-500/20 flex gap-2 items-start">
            <AlertTriangle className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-red-200 text-sm font-medium">Errore</p>
              <p className="text-red-100/70 text-xs">{error}</p>
            </div>
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin">
              <RefreshCw className="w-6 h-6 text-secondary-400" />
            </div>
            <p className="text-white/60 text-sm ml-3">
              Caricamento check-in...
            </p>
          </div>
        ) : todayCheckins.length === 0 ? (
          <div className="text-center py-12">
            <UsersRound className="w-12 h-12 text-white/20 mx-auto mb-3" />
            <p className="text-white/60 text-sm">
              Nessun check-in registrato al momento.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {todayCheckins.map((res) => (
              <div
                key={res.id}
                className="border border-white/10 rounded-xl p-4 bg-gradient-to-r from-green-500/5 to-transparent hover:bg-white/10 transition-all"
              >
                <div className="flex items-center justify-between gap-4">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <p className="text-white font-semibold">{res.name}</p>
                      <CheckCircle2 className="w-4 h-4 text-green-400" />
                    </div>
                    <p className="text-white/70 text-sm">
                      Tavolo:{" "}
                      <span className="font-medium text-white">
                        {typeof res.table_number === "number"
                          ? res.table_number
                          : "—"}
                      </span>{" "}
                      · Area:{" "}
                      <span className="font-medium text-white">
                        {res.area || "—"}
                      </span>
                    </p>
                    <p className="text-white/50 text-xs mt-2 flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      Check-in alle{" "}
                      {res.checked_in_at
                        ? new Date(res.checked_in_at).toLocaleTimeString(
                            "it-IT",
                            { hour: "2-digit", minute: "2-digit" }
                          )
                        : "--:--"}
                    </p>
                  </div>

                  <div className="flex flex-col items-end gap-3">
                    <div className="flex items-center gap-2 text-secondary-300 text-sm font-medium">
                      <Clock className="w-4 h-4" />
                      {res.time}
                    </div>
                    <div className="text-xs bg-green-500/20 text-green-300 px-2 py-1 rounded">
                      {typeof res.pax === "number" ? res.pax : 0}{" "}
                      {res.pax === 1 ? "ospite" : "ospiti"}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
