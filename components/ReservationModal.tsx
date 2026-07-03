"use client";

import { useEffect, useMemo, useState } from "react";
import type { ChangeEvent, FormEvent, ReactNode } from "react";
import {
  X,
  AlertTriangle,
  Calendar,
  Users,
  Clock3,
  MapPin,
  Phone,
  Mail,
  BadgeCheck,
} from "lucide-react";
import { supabase } from "@/lib/supabaseClient";
import { useRestaurantStore } from "@/lib/store";

/** Step orari */
const TIME_STEP_MIN = 15;

interface Area {
  id: string;
  name: string;
  max_tables: number;
  restaurant_id?: string | null;
}

type ReservationStatus =
  | "pending"
  | "confirmed"
  | "completed"
  | "cancelled"
  | "waiting_list";

interface Reservation {
  id: string;
  restaurant_id?: string | null;
  name: string;
  email?: string;
  phone: string;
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

interface ReservationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  reservation?: Reservation | null;
}

interface OverbookingDialogState {
  isOpen: boolean;
  remaining: number;
  requestedGuests: number;
  guestName: string;
  guestPhone: string;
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

function normPhone(v: any) {
  return String(v || "")
    .trim()
    .replace(/\s+/g, "");
}

function getLocalISODate(): string {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

async function getAuthHeaders(): Promise<Record<string, string>> {
  const { data } = await supabase.auth.getSession();
  const token = data?.session?.access_token;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

function hhmm(v: any): string {
  const s = String(v || "").trim();
  if (!s) return "";
  return s.length >= 5 ? s.slice(0, 5) : s;
}

function compactLookupText(value: unknown) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "")
    .trim();
}

function resolveAreaValue(value: unknown, areas: Area[]) {
  const raw = String(value || "").trim();
  if (!raw) return "";
  if (areas.some((area) => String(area.id) === raw)) return raw;

  const wanted = compactLookupText(raw);
  const exact = areas.find((area) => compactLookupText(area.name) === wanted);
  if (exact) return exact.id;

  const alias = areas.find((area) => {
    const key = compactLookupText(area.name);
    if (!key || !wanted) return false;
    if (key.includes(wanted) || wanted.includes(key)) return true;
    if ((wanted === "ab" || wanted.includes("bimbi") || wanted.includes("bambini")) && key.includes("areabimbi")) return true;
    if (wanted.includes("rist") && key.includes("ristorante")) return true;
    if (wanted.includes("frontebar") && key.includes("frontebar")) return true;
    return false;
  });

  return alias?.id || "";
}

function parseTimeToMin(v: string): number {
  const s = String(v || "").trim();
  if (!s) return 0;
  const [hStr, mStr] = s.split(":");
  const h = Number(hStr);
  const m = Number(mStr);
  return (Number.isFinite(h) ? h : 0) * 60 + (Number.isFinite(m) ? m : 0);
}

function generateTimeGrid(
  startHHMM: string,
  endHHMM: string,
  stepMin = TIME_STEP_MIN,
): string[] {
  const start = parseTimeToMin(startHHMM);
  const end = parseTimeToMin(endHHMM);
  if (!startHHMM || !endHHMM || start <= 0 || end <= 0 || end <= start)
    return [];
  const out: string[] = [];
  for (let cur = start; cur < end; cur += stepMin) {
    const h = Math.floor(cur / 60);
    const m = cur % 60;
    out.push(`${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`);
  }
  return out;
}

function getDayOfWeekLabel(dayNumber: number): string {
  const days = [
    "Domenica",
    "Lunedì",
    "Martedì",
    "Mercoledì",
    "Giovedì",
    "Venerdì",
    "Sabato",
  ];
  return days[dayNumber];
}

function InputShell({
  icon,
  label,
  required,
  helper,
  children,
}: {
  icon: ReactNode;
  label: string;
  required?: boolean;
  helper?: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <label className="text-sm font-semibold text-neutral-200 flex items-center gap-2">
          <span className="p-2 rounded-xl bg-white/5 border border-white/10 text-neutral-200">
            {icon}
          </span>
          {label}
          {required ? <span className="text-red-400">*</span> : null}
        </label>
      </div>
      {children}
      {helper ? <p className="text-xs text-neutral-500">{helper}</p> : null}
    </div>
  );
}

export default function ReservationModal({
  isOpen,
  onClose,
  onSuccess,
  reservation,
}: ReservationModalProps) {
  const store = useRestaurantStore();
  const restaurantId = useMemo(() => getRestaurantIdFromStore(store), [store]);

  const [loading, setLoading] = useState(false);
  const [areas, setAreas] = useState<Area[]>([]);

  const [restaurantSettings, setRestaurantSettings] = useState({
    global_capacity: 200,
    lunch_start_time: "11:00",
    lunch_end_time: "15:00",
    evening_start_time: "19:00",
    evening_end_time: "23:00",
  });

  // ✅ posti prenotati confermati per data selezionata (solo globale)
  const [totalBookedConfirmed, setTotalBookedConfirmed] = useState(0);

  const [overbookingDialog, setOverbookingDialog] =
    useState<OverbookingDialogState>({
      isOpen: false,
      remaining: 0,
      requestedGuests: 0,
      guestName: "",
      guestPhone: "",
    });

  const [formData, setFormData] = useState({
    name: reservation?.name || "",
    email: reservation?.email || "",
    phone: reservation?.phone || "",
    date: reservation?.date || getLocalISODate(),
    time: reservation?.time ? hhmm(reservation.time) : "",
    guests_adults: reservation?.guests_adults ?? Math.max((reservation?.pax || 1) - (reservation?.guests_children || 0), 1),
    guests_children: reservation?.guests_children ?? 0,
    area: resolveAreaValue(reservation?.area, areas),
    status: (reservation?.status || "pending") as ReservationStatus,
    special_requests: reservation?.special_requests || "",
    notes: reservation?.notes || "",
  });

  useEffect(() => {
    setFormData({
      name: reservation?.name || "",
      email: reservation?.email || "",
      phone: reservation?.phone || "",
      date: reservation?.date || getLocalISODate(),
      time: reservation?.time ? hhmm(reservation.time) : "",
      guests_adults: reservation?.guests_adults ?? Math.max((reservation?.pax || 1) - (reservation?.guests_children || 0), 1),
      guests_children: reservation?.guests_children ?? 0,
      area: resolveAreaValue(reservation?.area, areas),
      status: (reservation?.status || "pending") as ReservationStatus,
      special_requests: reservation?.special_requests || "",
      notes: reservation?.notes || "",
    });
  }, [reservation, isOpen, areas]);

  // ------------------------ VALIDATORS & STYLES ------------------------
  const isFieldFilled = (fieldName: keyof typeof formData): boolean => {
    const value = formData[fieldName];
    if (fieldName === "guests_adults" || fieldName === "guests_children")
      return Number(value) >= 0;
    if (fieldName === "special_requests" || fieldName === "notes") return true;
    return value !== "" && value !== null;
  };

  const getFieldBorderClass = (fieldName: keyof typeof formData): string => {
    return isFieldFilled(fieldName)
      ? "border-secondary-500/40 bg-secondary-500/5"
      : "border-white/10 bg-white/5";
  };

  const inputBase =
    "w-full px-4 py-3 rounded-2xl border text-white placeholder-neutral-500 outline-none transition-all focus:border-primary-500/60 focus:bg-white/10";

  const totalGuests =
    Number(formData.guests_adults) + Number(formData.guests_children);

  // ------------------------ CAPACITY / SEMAFORO ------------------------
  const capacityInfo = useMemo(() => {
    const cap = Math.max(
      Number(restaurantSettings.global_capacity || 0) || 0,
      1,
    );
    const booked = Math.max(Number(totalBookedConfirmed || 0) || 0, 0);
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

    return { cap, booked, remaining, usedPct, ...sema };
  }, [restaurantSettings.global_capacity, totalBookedConfirmed]);

  // ------------------------ DATA FETCH ------------------------
  const fetchAreas = async () => {
    try {
      if (!restaurantId) {
        setAreas([]);
        return;
      }

      const { data, error } = await supabase
        .from("restaurant_areas")
        .select("*")
        .eq("restaurant_id", restaurantId)
        .order("name");
      if (error) throw error;

      setAreas((data || []) as Area[]);
      if (data && data.length > 0) {
        setFormData((prev) => ({
          ...prev,
          area:
            resolveAreaValue(prev.area || reservation?.area, data as Area[]) ||
            (reservation?.id ? "" : (data as any[])[0].id),
        }));
      }
    } catch (err) {
      console.error("Errore fetch aree:", err);
    }
  };

  const fetchRestaurantSettings = async () => {
    try {
      if (!restaurantId) return;

      const { data, error } = await supabase
        .from("restaurant_settings")
        .select("*")
        .eq("restaurant_id", restaurantId)
        .maybeSingle();

      if (error) throw error;

      if (data) {
        setRestaurantSettings({
          global_capacity: (data as any).global_capacity || 200,
          lunch_start_time:
            (data as any).lunch_start_time?.substring(0, 5) || "11:00",
          lunch_end_time:
            (data as any).lunch_end_time?.substring(0, 5) || "15:00",
          evening_start_time:
            (data as any).evening_start_time?.substring(0, 5) || "19:00",
          evening_end_time:
            (data as any).evening_end_time?.substring(0, 5) || "23:00",
        });
      }
    } catch (err) {
      console.error("Errore fetch settings:", err);
    }
  };

  const fetchBookedGlobalConfirmed = async () => {
    try {
      if (!restaurantId) return;

      let q = supabase
        .from("reservations")
        .select(
          "id, pax, guests_adults, guests_children, adults, children, status",
        )
        .eq("date", formData.date)
        .eq("status", "confirmed")
        .eq("restaurant_id", restaurantId);

      if (reservation?.id) q = q.neq("id", reservation.id);

      const { data, error } = await q;
      if (error) throw error;

      const rows = (data || []) as any[];
      const booked = rows.reduce((sum, r) => {
        const pax =
          typeof r.pax === "number" && !isNaN(r.pax)
            ? r.pax
            : (r.adults ?? r.guests_adults ?? 0) +
                (r.children ?? r.guests_children ?? 0) || 0;
        return sum + (Number(pax) || 0);
      }, 0);

      setTotalBookedConfirmed(booked);
    } catch (err) {
      console.error("Errore caricamento prenotazioni:", err);
      setTotalBookedConfirmed(0);
    }
  };

  // ------------------------ EFFECTS ------------------------
  useEffect(() => {
    if (isOpen) {
      fetchRestaurantSettings();
      fetchAreas();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, restaurantId]);

  useEffect(() => {
    if (isOpen && formData.date) fetchBookedGlobalConfirmed();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, formData.date, restaurantId, reservation?.id]);

  // ------------------------ HANDLERS ------------------------
  const handleTimeChange = (e: ChangeEvent<HTMLSelectElement>) => {
    const newTime = e.target.value;
    setFormData((prev) => ({ ...prev, time: newTime }));
  };

  const handleChange = (
    e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>,
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: ["guests_adults", "guests_children"].includes(name)
        ? Number(value)
        : value,
    }));
  };

  // ------------------------ SAVE HELPERS ------------------------
  const buildPayloadMinimal = (status: ReservationStatus) => {
    const pax =
      Number(formData.guests_adults) + Number(formData.guests_children);
    return {
      restaurant_id: restaurantId,
      name: formData.name,
      email: formData.email || null,
      phone: normPhone(formData.phone),
      date: formData.date,
      time: hhmm(formData.time),
      pax,
      area: formData.area,
      status,
      special_requests: formData.special_requests || "",
      notes: formData.notes || "",
      source: "admin",
      meta: { created_from: "ReservationModal" },
    } as any;
  };

  const buildPayloadFull = (status: ReservationStatus) => {
    const pax =
      Number(formData.guests_adults) + Number(formData.guests_children);

    return {
      ...buildPayloadMinimal(status),
      pax, // ✅ usato davvero

      guests_adults: Number(formData.guests_adults) || 0,
      guests_children: Number(formData.guests_children) || 0,
      adults: Number(formData.guests_adults) || 0,
      children: Number(formData.guests_children) || 0,
      send_whatsapp: status === "confirmed",
    } as any;
  };

  const verifyInsertedExists = async (payload: any) => {
    if (!restaurantId) return null;
    const { data, error } = await supabase
      .from("reservations")
      .select("*")
      .eq("restaurant_id", restaurantId)
      .eq("date", payload.date)
      .eq("time", payload.time)
      .eq("phone", payload.phone)
      .order("created_at", { ascending: false })
      .limit(1);

    if (error) return null;
    return (data && data[0]) || null;
  };

  const saveReservation = async (status: ReservationStatus) => {
    try {
      if (!restaurantId) {
        alert("❌ restaurant_id mancante: seleziona un ristorante");
        setLoading(false);
        return;
      }

      const pax =
        Number(formData.guests_adults) + Number(formData.guests_children);
      const payloadFull = buildPayloadFull(status);
      const payloadMin = buildPayloadMinimal(status);

      if (reservation?.id) {
        let upd = await supabase
          .from("reservations")
          .update(payloadFull)
          .eq("id", reservation.id)
          .eq("restaurant_id", restaurantId)
          .select("*")
          .maybeSingle();

        if (upd.error) {
          const upd2 = await supabase
            .from("reservations")
            .update(payloadMin)
            .eq("id", reservation.id)
            .eq("restaurant_id", restaurantId)
            .select("*")
            .maybeSingle();
          if (upd2.error) throw upd2.error;
          upd = upd2 as any;
        }

        alert("✅ Prenotazione aggiornata!");
      } else {
        let inserted: any = null;

        const ins1 = await supabase
          .from("reservations")
          .insert(payloadFull)
          .select("*")
          .maybeSingle();
        if (!ins1.error) inserted = ins1.data;
        else {
          const ins2 = await supabase
            .from("reservations")
            .insert(payloadMin)
            .select("*")
            .maybeSingle();
          if (!ins2.error) inserted = ins2.data;
        }

        if (!inserted) {
          const authHeaders = await getAuthHeaders();
          const res = await fetch("/api/reservations/create", {
            method: "POST",
            headers: { "content-type": "application/json", ...authHeaders },
            body: JSON.stringify({
              ...payloadMin,
              pax,
              send_whatsapp: status === "confirmed",
            }),
          });

          const json = await res.json().catch(() => ({}));
          if (!res.ok || !json?.ok)
            throw new Error(
              json?.error || "Errore creazione prenotazione (API)",
            );

          inserted = await verifyInsertedExists({ ...payloadMin, pax });
          if (!inserted) {
            throw new Error(
              "La API ha risposto OK ma non trovo la riga in DB. Verifica /api/reservations/create, tenant e RLS.",
            );
          }
        }

        const statusMsg: Record<string, string> = {
          confirmed: "✅ Prenotazione confermata!",
          pending: "🕒 Prenotazione in sospeso",
          waiting_list: "🟡 Aggiunto alla lista d'attesa!",
          completed: "✔ Prenotazione completata",
          cancelled: "⛔ Prenotazione cancellata",
        };
        alert(statusMsg[status] || "✅ Prenotazione salvata");
      }

      setFormData({
        name: "",
        email: "",
        phone: "",
        date: getLocalISODate(),
        time: "",
        guests_adults: 1,
        guests_children: 0,
        area: areas.length > 0 ? areas[0].id : "",
        status: "pending",
        special_requests: "",
        notes: "",
      });

      onSuccess();
      onClose();
      setLoading(false);
      fetchBookedGlobalConfirmed();
    } catch (err: any) {
      console.error("Errore salvataggio:", err);
      alert(
        `Errore nel salvataggio della prenotazione: ${err?.message || "unknown"}`,
      );
      setLoading(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      if (!formData.time) {
        alert("Seleziona un orario");
        setLoading(false);
        return;
      }

      if (!reservation?.id && formData.status === "confirmed") {
        if (totalGuests > capacityInfo.remaining) {
          setOverbookingDialog({
            isOpen: true,
            remaining: capacityInfo.remaining,
            requestedGuests: totalGuests,
            guestName: formData.name,
            guestPhone: formData.phone,
          });
          setLoading(false);
          return;
        }
      }

      await saveReservation(formData.status);
    } catch (err) {
      console.error("Errore:", err);
      alert("Errore nel salvataggio della prenotazione");
      setLoading(false);
    }
  };

  // guard moved below hooks

  const dateObj = new Date(`${formData.date}T00:00:00`);
  const dayLabel = getDayOfWeekLabel(dateObj.getDay());

  const baseTimes = useMemo(() => {
    const lunch = generateTimeGrid(
      restaurantSettings.lunch_start_time,
      restaurantSettings.lunch_end_time,
    );
    const dinner = generateTimeGrid(
      restaurantSettings.evening_start_time,
      restaurantSettings.evening_end_time,
    );
    const all = [...lunch, ...dinner];
    const t = hhmm(formData.time);
    if (t && !all.includes(t)) all.push(t);
    return Array.from(new Set(all)).sort((a, b) => a.localeCompare(b));
  }, [
    restaurantSettings.lunch_start_time,
    restaurantSettings.lunch_end_time,
    restaurantSettings.evening_start_time,
    restaurantSettings.evening_end_time,
    formData.time,
  ]);

  const timeOptions = useMemo(() => {
    return baseTimes.map((time) => {
      const isLunch =
        parseTimeToMin(time) >=
          parseTimeToMin(restaurantSettings.lunch_start_time) &&
        parseTimeToMin(time) <
          parseTimeToMin(restaurantSettings.lunch_end_time);
      return { time, label: isLunch ? "Pranzo" : "Cena" };
    });
  }, [
    baseTimes,
    restaurantSettings.lunch_start_time,
    restaurantSettings.lunch_end_time,
  ]);

  const availabilityTone = `border-white/10 bg-white/5 text-neutral-200 ring-1 ${capacityInfo.ring}`;

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/55 backdrop-blur-md">
      {/* Dialog: superamento capienza (non blocco rigido) */}
      {overbookingDialog.isOpen && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-black/60 backdrop-blur-md">
          <div className="relative w-full max-w-md overflow-hidden rounded-[28px] border border-amber-500/25 bg-gradient-to-br from-neutral-950 via-slate-950 to-neutral-950 shadow-2xl">
            <div className="pointer-events-none absolute inset-0 opacity-80">
              <div className="absolute -top-32 -left-32 h-[360px] w-[360px] rounded-full bg-amber-500/12 blur-3xl" />
              <div className="absolute -bottom-40 -right-40 h-[420px] w-[420px] rounded-full bg-rose-500/10 blur-3xl" />
            </div>

            <div className="relative p-6 border-b border-white/10 bg-white/5">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-2xl bg-amber-500/12 border border-amber-500/20">
                  <AlertTriangle className="w-6 h-6 text-amber-300" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-xl font-extrabold text-white">
                    Capienza superata
                  </h3>
                  <p className="text-xs text-neutral-400 mt-1">
                    Scegli come procedere.
                  </p>
                </div>
              </div>
            </div>

            <div className="relative p-6 space-y-4">
              <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                <p className="text-sm text-neutral-300">
                  Disponibili oggi:{" "}
                  <span className="font-extrabold text-amber-300">
                    {overbookingDialog.remaining} posti
                  </span>
                </p>
                <p className="text-sm text-neutral-300 mt-1">
                  Richiesti:{" "}
                  <span className="font-extrabold text-amber-300">
                    {overbookingDialog.requestedGuests} persone
                  </span>
                </p>
              </div>

              <div className="flex gap-3">
                <button
                  onClick={() => {
                    setOverbookingDialog({
                      ...overbookingDialog,
                      isOpen: false,
                    });
                    setLoading(false);
                  }}
                  className="flex-1 px-4 py-3 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/15 text-white font-semibold transition-all"
                >
                  Annulla
                </button>

                <button
                  onClick={() => {
                    setOverbookingDialog({
                      ...overbookingDialog,
                      isOpen: false,
                    });
                    saveReservation("waiting_list");
                  }}
                  className="flex-1 px-4 py-3 rounded-2xl bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-500 hover:to-amber-600 text-white font-semibold transition-all"
                >
                  Lista d’attesa
                </button>
              </div>

              <button
                onClick={() => {
                  setOverbookingDialog({ ...overbookingDialog, isOpen: false });
                  saveReservation("confirmed");
                }}
                className="w-full px-4 py-3 rounded-2xl bg-gradient-to-r from-rose-600 to-rose-700 hover:from-rose-500 hover:to-rose-600 text-white font-semibold transition-all"
              >
                Conferma comunque
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main modal */}
      <div className="relative w-full max-w-2xl overflow-hidden rounded-[28px] border border-white/10 bg-gradient-to-br from-neutral-950 via-slate-950 to-neutral-950 shadow-2xl">
        <div className="pointer-events-none absolute inset-0 opacity-70">
          <div className="absolute -top-32 -left-32 h-[380px] w-[380px] rounded-full bg-secondary-500/10 blur-3xl" />
          <div className="absolute -bottom-40 -right-40 h-[440px] w-[440px] rounded-full bg-primary-500/10 blur-3xl" />
        </div>

        <div className="relative flex items-center justify-between gap-4 px-6 py-5 border-b border-white/10 bg-white/5">
          <div className="min-w-0">
            <h2 className="text-xl font-extrabold bg-gradient-to-r from-secondary-200 via-primary-200 to-secondary-200 bg-clip-text text-transparent">
              {reservation?.id ? "Modifica prenotazione" : "Nuova prenotazione"}
            </h2>
            <div className="flex flex-wrap items-center gap-2 mt-2">
              <span
                className={`inline-flex items-center gap-2 px-3 py-1 rounded-full ${availabilityTone}`}
              >
                <span
                  className={`w-2.5 h-2.5 rounded-full ${capacityInfo.dot}`}
                />
                <span className="text-xs">
                  <b className={capacityInfo.text}>{capacityInfo.remaining}</b>{" "}
                  posti disponibili
                  <span className="text-neutral-400">
                    {" "}
                    ( {capacityInfo.booked}/{capacityInfo.cap} )
                  </span>
                </span>
              </span>
              <span className="text-xs text-neutral-400">
                {capacityInfo.label}
              </span>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-2xl border border-white/10 bg-white/5 hover:bg-white/10 transition-colors"
            aria-label="Chiudi"
          >
            <X className="w-5 h-5 text-neutral-300" />
          </button>
        </div>

        <div className="relative max-h-[78vh] overflow-y-auto">
          <form onSubmit={handleSubmit} className="p-6 space-y-5">
            <div className="rounded-2xl border border-white/10 bg-neutral-950/30 p-5">
              <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-2xl bg-white/5 border border-white/10">
                    <BadgeCheck className="w-5 h-5 text-secondary-200" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-white">
                      Totale persone:{" "}
                      <span className="text-secondary-200 font-extrabold">
                        {totalGuests}
                      </span>
                    </p>
                    <p className="text-xs text-neutral-400 mt-1">
                      Capienza globale: {capacityInfo.cap} • Confermate oggi:{" "}
                      {capacityInfo.booked} • Disponibili:{" "}
                      {capacityInfo.remaining}
                    </p>
                  </div>
                </div>

                <div
                  className={`rounded-2xl border px-4 py-3 ${availabilityTone}`}
                >
                  <p className="text-xs opacity-90">Semaforo capienza</p>
                  <p className="text-sm font-extrabold">{capacityInfo.label}</p>
                  <p className="text-xs opacity-90 mt-1">
                    {Math.round(capacityInfo.usedPct * 100)}% occupazione
                  </p>
                </div>
              </div>
            </div>

            <InputShell
              icon={<Calendar className="w-4 h-4" />}
              label="Data"
              required
              helper={dayLabel}
            >
              <input
                type="date"
                name="date"
                value={formData.date}
                onChange={handleChange}
                required
                className={`${inputBase} ${getFieldBorderClass("date")}`}
              />
            </InputShell>

            <InputShell
              icon={<Users className="w-4 h-4" />}
              label="Nome cliente"
              required
            >
              <input
                type="text"
                name="name"
                value={formData.name}
                onChange={handleChange}
                required
                className={`${inputBase} ${getFieldBorderClass("name")}`}
                placeholder="Es. Mario Rossi"
              />
            </InputShell>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <InputShell
                icon={<Users className="w-4 h-4" />}
                label="Adulti"
                required
              >
                <input
                  type="number"
                  name="guests_adults"
                  min="1"
                  value={formData.guests_adults}
                  onChange={handleChange}
                  required
                  className={`${inputBase} ${getFieldBorderClass("guests_adults")}`}
                />
              </InputShell>

              <InputShell
                icon={<Users className="w-4 h-4" />}
                label="Bambini (0-6 anni)"
              >
                <input
                  type="number"
                  name="guests_children"
                  min="0"
                  value={formData.guests_children}
                  onChange={handleChange}
                  className={`${inputBase} ${getFieldBorderClass("guests_children")}`}
                />
              </InputShell>
            </div>

            <InputShell
              icon={<Clock3 className="w-4 h-4" />}
              label="Orario"
              required
              helper="Nessun vincolo fascia: solo capienza globale."
            >
              <select
                value={hhmm(formData.time)}
                onChange={handleTimeChange}
                required
                className={`${inputBase} ${getFieldBorderClass("time")}`}
                style={{ colorScheme: "dark" }}
              >
                <option value="" className="bg-neutral-950 text-white">
                  -- Seleziona orario --
                </option>
                {timeOptions.map(({ time, label }) => (
                  <option
                    key={time}
                    value={time}
                    className="bg-neutral-950 text-white"
                  >
                    {time} ({label})
                  </option>
                ))}
              </select>
            </InputShell>

            <InputShell
              icon={<MapPin className="w-4 h-4" />}
              label="Area"
              required
            >
              <select
                name="area"
                value={formData.area}
                onChange={handleChange}
                required
                className={`${inputBase} ${getFieldBorderClass("area")}`}
                style={{ colorScheme: "dark" }}
              >
                <option value="" className="bg-neutral-950 text-white">
                  -- Seleziona area --
                </option>
                {areas.map((a) => (
                  <option
                    key={a.id}
                    value={a.id}
                    className="bg-neutral-950 text-white"
                  >
                    {a.name}
                  </option>
                ))}
              </select>
            </InputShell>

            <InputShell icon={<BadgeCheck className="w-4 h-4" />} label="Stato">
              <select
                name="status"
                value={formData.status}
                onChange={handleChange}
                className={`${inputBase} ${getFieldBorderClass("status")}`}
                style={{ colorScheme: "dark" }}
              >
                <option value="pending" className="bg-neutral-950 text-white">
                  In sospeso
                </option>
                <option value="confirmed" className="bg-neutral-950 text-white">
                  Confermata
                </option>
                <option value="completed" className="bg-neutral-950 text-white">
                  Completata
                </option>
                <option value="cancelled" className="bg-neutral-950 text-white">
                  Cancellata
                </option>
                <option
                  value="waiting_list"
                  className="bg-neutral-950 text-white"
                >
                  Lista d’attesa
                </option>
              </select>
            </InputShell>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <InputShell
                icon={<Phone className="w-4 h-4" />}
                label="Telefono"
                required
              >
                <input
                  type="tel"
                  name="phone"
                  value={formData.phone}
                  onChange={handleChange}
                  required
                  className={`${inputBase} ${getFieldBorderClass("phone")}`}
                  placeholder="+39 123 456 7890"
                />
              </InputShell>

              <InputShell icon={<Mail className="w-4 h-4" />} label="Email">
                <input
                  type="email"
                  name="email"
                  value={formData.email}
                  onChange={handleChange}
                  className={`${inputBase} ${getFieldBorderClass("email")}`}
                  placeholder="mario@example.com"
                />
              </InputShell>
            </div>

            <InputShell
              icon={<BadgeCheck className="w-4 h-4" />}
              label="Note speciali"
            >
              <textarea
                name="special_requests"
                value={formData.special_requests}
                onChange={handleChange}
                rows={3}
                className={`${inputBase} ${getFieldBorderClass("special_requests")}`}
                placeholder="Es. Allergie, preferenze tavolo..."
              />
            </InputShell>

            <InputShell
              icon={<BadgeCheck className="w-4 h-4" />}
              label="Note interne"
            >
              <textarea
                name="notes"
                value={formData.notes}
                onChange={handleChange}
                rows={2}
                className={`${inputBase} ${getFieldBorderClass("notes")}`}
                placeholder="Note staff..."
              />
            </InputShell>

            <div className="h-24" />
          </form>
        </div>

        <div className="relative px-6 py-5 border-t border-white/10 bg-neutral-950/60 backdrop-blur-xl">
          <div className="flex gap-3">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-3 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/15 text-white font-semibold transition-all"
            >
              Annulla
            </button>
            <button
              type="button"
              onClick={() => {
                const form = document.querySelector("form");
                if (form) (form as HTMLFormElement).requestSubmit();
              }}
              disabled={loading || !formData.time || !formData.area}
              className="flex-1 px-4 py-3 rounded-2xl bg-gradient-to-r from-secondary-600 to-secondary-700 hover:from-secondary-500 hover:to-secondary-600 disabled:opacity-50 text-white font-semibold transition-all"
            >
              {loading
                ? "Salvataggio..."
                : reservation?.id
                  ? "Aggiorna"
                  : "Salva"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
