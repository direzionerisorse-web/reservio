"use client";

import { useState, useEffect } from "react";
import { AlertTriangle, Search, Filter } from "lucide-react";
import { supabase } from "@/lib/supabaseClient";

// ─────────────────────────────────────────────
// Tipi (copiati e adattati dal tuo modale)
// ─────────────────────────────────────────────
interface TimeSlot {
  id: string;
  start_time: string;
  end_time: string;
  max_capacity: number;
  day_of_week: string;
}

interface Area {
  id: string;
  name: string;
  max_tables: number;
}

type ReservationStatus =
  | "pending"
  | "confirmed"
  | "completed"
  | "cancelled"
  | "waiting_list";

interface Reservation {
  id: string;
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
}

interface RestaurantSettings {
  global_capacity: number;
  lunch_start_time: string;
  lunch_end_time: string;
  evening_start_time: string;
  evening_end_time: string;
}

interface OverbookingDialogState {
  isOpen: boolean;
  availableSlots: number;
  requestedGuests: number;
  guestName: string;
  guestPhone: string;
}

// ─────────────────────────────────────────────
// PAGINA PRINCIPALE: FORM + LISTA PRENOTAZIONI
// ─────────────────────────────────────────────
export default function AdminReservationManagePage() {
  const [selectedReservation, setSelectedReservation] =
    useState<Reservation | null>(null);

  const [areas, setAreas] = useState<Area[]>([]);
  const [settings, setSettings] = useState<RestaurantSettings>({
    global_capacity: 200,
    lunch_start_time: "11:00",
    lunch_end_time: "15:00",
    evening_start_time: "19:00",
    evening_end_time: "23:00",
  });

  const [listLoading, setListLoading] = useState(false);
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [refreshKey, setRefreshKey] = useState(0);

  const today = new Date().toISOString().split("T")[0];

  const [filters, setFilters] = useState({
    date: today,
    area: "all",
    status: "all",
    search: "",
  });

  // ── fetch aree per filtri lista e default form
  useEffect(() => {
    const fetchAreas = async () => {
      try {
        const { data, error } = await supabase
          .from("restaurant_areas")
          .select("*")
          .order("name");
        if (error) throw error;
        setAreas(data || []);
      } catch (err) {
        console.error("Errore fetch aree (lista):", err);
      }
    };
    fetchAreas();
  }, []);

  // ── fetch settings (solo per comodità anche in lista, ma serviranno al form)
  useEffect(() => {
    const fetchRestaurantSettings = async () => {
      try {
        const { data, error } = await supabase
          .from("restaurant_settings")
          .select("*")
          .single();
        if (error) throw error;
        if (data) {
          setSettings({
            global_capacity: data.global_capacity || 200,
            lunch_start_time: data.lunch_start_time?.substring(0, 5) || "11:00",
            lunch_end_time: data.lunch_end_time?.substring(0, 5) || "15:00",
            evening_start_time:
              data.evening_start_time?.substring(0, 5) || "19:00",
            evening_end_time:
              data.evening_end_time?.substring(0, 5) || "23:00",
          });
        }
      } catch (err) {
        console.error("Errore fetch settings (lista):", err);
      }
    };
    fetchRestaurantSettings();
  }, []);

  // ── fetch lista prenotazioni con filtri
  useEffect(() => {
    const fetchReservations = async () => {
      setListLoading(true);
      try {
        let query = supabase
          .from("reservations")
          .select("*")
          .eq("date", filters.date)
          .order("time", { ascending: true });

        if (filters.area !== "all") {
          query = query.eq("area", filters.area);
        }
        if (filters.status !== "all") {
          query = query.eq("status", filters.status);
        }

        const { data, error } = await query;
        if (error) throw error;

        let list = (data || []) as Reservation[];

        if (filters.search.trim()) {
          const s = filters.search.toLowerCase();
          list = list.filter(
            (r) =>
              r.name?.toLowerCase().includes(s) ||
              r.phone?.toLowerCase().includes(s)
          );
        }

        setReservations(list);
      } catch (err) {
        console.error("Errore fetch prenotazioni (lista):", err);
      } finally {
        setListLoading(false);
      }
    };

    fetchReservations();
  }, [filters, refreshKey]);

  const handleFilterChange = (
    field: keyof typeof filters,
    value: string
  ) => {
    setFilters((prev) => ({ ...prev, [field]: value }));
  };

  const handleReservationSaved = () => {
    // ricarica lista e resetta selezione per tornare in modalità "Nuova"
    setRefreshKey((k) => k + 1);
    setSelectedReservation(null);
  };

  const resetToNew = () => setSelectedReservation(null);

  return (
    <div className="px-6 py-6 space-y-6">
      {/* Header pagina */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold bg-gradient-to-r from-secondary-400 to-primary-400 bg-clip-text text-transparent">
            Gestione Prenotazioni
          </h1>
          <p className="text-sm text-neutral-400 mt-1">
            Crea nuove prenotazioni, modifica quelle esistenti e controlla
            la capacità per fascia oraria in tempo reale.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={resetToNew}
            className="px-4 py-2 rounded-lg bg-gradient-to-r from-secondary-600 to-secondary-700 text-white text-sm font-semibold shadow-lg hover:from-secondary-500 hover:to-secondary-600 transition-all"
          >
            + Nuova Prenotazione
          </button>
        </div>
      </div>

      {/* Layout 2 colonne */}
      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1.7fr)] gap-6">
        {/* COLONNA SINISTRA: FORM (NUOVA / MODIFICA) */}
        <div className="space-y-4">
          <ReservationFormPanel
            key={selectedReservation?.id || "new"}
            reservation={selectedReservation}
            restaurantSettings={settings}
            areas={areas}
            onSaved={handleReservationSaved}
          />
        </div>

        {/* COLONNA DESTRA: LISTA PRENOTAZIONI */}
        <div className="bg-gradient-to-br from-neutral-900 to-neutral-950 border border-white/10 rounded-2xl shadow-2xl flex flex-col max-h-[80vh]">
          {/* Header lista + filtri */}
          <div className="p-4 border-b border-white/10 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-semibold text-neutral-100 flex items-center gap-2">
                Prenotazioni del{" "}
                <span className="font-mono text-secondary-300">
                  {filters.date}
                </span>
              </h2>
              <span className="text-xs px-3 py-1 rounded-full bg-white/5 border border-white/10 text-neutral-300 flex items-center gap-1">
                <Filter className="w-3 h-3" />
                {reservations.length} risultati
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-2 text-xs">
              {/* Data */}
              <div className="flex flex-col gap-1">
                <span className="text-neutral-400">Data</span>
                <input
                  type="date"
                  value={filters.date}
                  onChange={(e) =>
                    handleFilterChange("date", e.target.value)
                  }
                  className="w-full px-3 py-1.5 rounded-lg bg-white/5 border border-white/15 text-neutral-100 text-xs focus:outline-none focus:ring-1 focus:ring-secondary-400"
                />
              </div>

              {/* Area */}
              <div className="flex flex-col gap-1">
                <span className="text-neutral-400">Area</span>
                <select
                  value={filters.area}
                  onChange={(e) =>
                    handleFilterChange("area", e.target.value)
                  }
                  className="w-full px-3 py-1.5 rounded-lg bg-white/5 border border-white/15 text-neutral-100 text-xs focus:outline-none focus:ring-1 focus:ring-secondary-400"
                >
                  <option value="all">Tutte</option>
                  {areas.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Stato */}
              <div className="flex flex-col gap-1">
                <span className="text-neutral-400">Stato</span>
                <select
                  value={filters.status}
                  onChange={(e) =>
                    handleFilterChange("status", e.target.value)
                  }
                  className="w-full px-3 py-1.5 rounded-lg bg-white/5 border border-white/15 text-neutral-100 text-xs focus:outline-none focus:ring-1 focus:ring-secondary-400"
                >
                  <option value="all">Tutti</option>
                  <option value="pending">In Sospeso</option>
                  <option value="confirmed">Confermate</option>
                  <option value="completed">Completate</option>
                  <option value="cancelled">Cancellate</option>
                  <option value="waiting_list">Lista d'attesa</option>
                </select>
              </div>

              {/* Ricerca */}
              <div className="flex flex-col gap-1">
                <span className="text-neutral-400">Cerca</span>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-neutral-500 absolute left-2 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Nome o telefono…"
                    value={filters.search}
                    onChange={(e) =>
                      handleFilterChange("search", e.target.value)
                    }
                    className="w-full pl-7 pr-2 py-1.5 rounded-lg bg-white/5 border border-white/15 text-neutral-100 text-xs focus:outline-none focus:ring-1 focus:ring-secondary-400"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Lista */}
          <div className="flex-1 overflow-y-auto px-2 py-2">
            {listLoading ? (
              <div className="flex justify-center items-center h-40 text-neutral-400 text-sm">
                Caricamento prenotazioni…
              </div>
            ) : reservations.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-40 text-neutral-400 text-sm">
                Nessuna prenotazione trovata con questi filtri.
              </div>
            ) : (
              <ul className="space-y-1">
                {reservations.map((r) => (
                  <li key={r.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedReservation(r)}
                      className="w-full text-left px-3 py-2 rounded-xl bg-white/3 hover:bg-white/8 border border-white/10 hover:border-secondary-500/60 transition-all flex flex-col gap-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-mono px-2 py-1 rounded-lg bg-black/60 border border-white/15 text-secondary-200">
                            {r.time?.slice(0, 5) || "--:--"}
                          </span>
                          <span className="text-sm font-semibold text-neutral-100">
                            {r.name}
                          </span>
                        </div>
                        <StatusBadge status={r.status} />
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-neutral-400">
                        {r.area && (
                          <span className="px-2 py-0.5 rounded-full bg-secondary-500/10 text-secondary-200 border border-secondary-500/30">
                            {areas.find((a) => a.id === r.area)?.name ||
                              r.area}
                          </span>
                        )}
                        <span className="px-2 py-0.5 rounded-full bg-white/5 border border-white/10">
                          {r.pax} pax
                        </span>
                        {r.phone && (
                          <span className="px-2 py-0.5 rounded-full bg-white/5 border border-white/10">
                            📞 {r.phone}
                          </span>
                        )}
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────
// BADGE STATO
// ─────────────────────────────────────────────
function StatusBadge({ status }: { status: ReservationStatus }) {
  const map: Record<
    ReservationStatus,
    { label: string; className: string }
  > = {
    pending: {
      label: "In sospeso",
      className:
        "bg-amber-500/10 text-amber-300 border border-amber-500/40",
    },
    confirmed: {
      label: "Confermata",
      className:
        "bg-emerald-500/10 text-emerald-300 border border-emerald-500/40",
    },
    completed: {
      label: "Completata",
      className:
        "bg-sky-500/10 text-sky-300 border border-sky-500/40",
    },
    cancelled: {
      label: "Cancellata",
      className:
        "bg-rose-500/10 text-rose-300 border border-rose-500/40",
    },
    waiting_list: {
      label: "Lista d'attesa",
      className:
        "bg-fuchsia-500/10 text-fuchsia-300 border border-fuchsia-500/40",
    },
  };

  const cfg = map[status] || map.pending;

  return (
    <span className={`text-[10px] px-2 py-1 rounded-full ${cfg.className}`}>
      {cfg.label}
    </span>
  );
}

// ─────────────────────────────────────────────
// FORM PANEL (derivato dal tuo ReservationModal)
// ─────────────────────────────────────────────
interface ReservationFormPanelProps {
  reservation: Reservation | null;
  restaurantSettings: RestaurantSettings;
  areas: Area[];
  onSaved: () => void;
}

function ReservationFormPanel({
  reservation,
  restaurantSettings: settingsFromParent,
  areas,
  onSaved,
}: ReservationFormPanelProps) {
  const [loading, setLoading] = useState(false);
  const [timeSlots, setTimeSlots] = useState<TimeSlot[]>([]);
  const [restaurantSettings, setRestaurantSettings] =
    useState<RestaurantSettings>(settingsFromParent);
  const [overbookingDialog, setOverbookingDialog] =
    useState<OverbookingDialogState>({
      isOpen: false,
      availableSlots: 0,
      requestedGuests: 0,
      guestName: "",
      guestPhone: "",
    });
  const [booked, setBooked] = useState<Map<string, number>>(new Map());
  const [totalBooked, setTotalBooked] = useState(0);

  const [formData, setFormData] = useState({
    name: reservation?.name || "",
    email: reservation?.email || "",
    phone: reservation?.phone || "",
    date: reservation?.date || new Date().toISOString().split("T")[0],
    time: reservation?.time || "",
    guests_adults: reservation?.guests_adults || 1,
    guests_children: reservation?.guests_children || 0,
    area: reservation?.area || (areas[0]?.id || ""),
    status: reservation?.status || ("pending" as ReservationStatus),
    special_requests: reservation?.special_requests || "",
  });

  // reset quando cambia reservation (edit/new)
  useEffect(() => {
    setFormData({
      name: reservation?.name || "",
      email: reservation?.email || "",
      phone: reservation?.phone || "",
      date: reservation?.date || new Date().toISOString().split("T")[0],
      time: reservation?.time || "",
      guests_adults: reservation?.guests_adults || 1,
      guests_children: reservation?.guests_children || 0,
      area: reservation?.area || (areas[0]?.id || ""),
      status: reservation?.status || ("pending" as ReservationStatus),
      special_requests: reservation?.special_requests || "",
    });
  }, [reservation, areas]);

  // aggiorna settings se cambiano da parent
  useEffect(() => {
    setRestaurantSettings(settingsFromParent);
  }, [settingsFromParent]);

  const getDayOfWeekLabel = (dayNumber: number): string => {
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
  };

  const getDayOfWeek = (dayNumber: number): string => {
    const days = [
      "sunday",
      "monday",
      "tuesday",
      "wednesday",
      "thursday",
      "friday",
      "saturday",
    ];
    return days[dayNumber];
  };

  const isFieldFilled = (fieldName: keyof typeof formData): boolean => {
    const value = formData[fieldName];
    if (fieldName === "guests_adults" || fieldName === "guests_children") {
      return Number(value) >= 0;
    }
    if (fieldName === "special_requests") {
      return true;
    }
    return value !== "" && value !== null;
  };

  const getFieldBorderClass = (
    fieldName: keyof typeof formData
  ): string => {
    return isFieldFilled(fieldName)
      ? "border-secondary-500 bg-secondary-500/5"
      : "border-white/10";
  };

  const generateTimeSlots = (
    startTime: string,
    endTime: string
  ): string[] => {
    const times: string[] = [];
    const [startHour, startMin] = startTime.split(":").map(Number);
    const [endHour, endMin] = endTime.split(":").map(Number);
    let currentHour = startHour;
    let currentMin = startMin;
    const endTotalMin = endHour * 60 + endMin;

    while (currentHour * 60 + currentMin <= endTotalMin) {
      const timeStr = `${String(currentHour).padStart(2, "0")}:${String(
        currentMin
      ).padStart(2, "0")}`;
      times.push(timeStr);
      currentMin += 15;
      if (currentMin >= 60) {
        currentMin -= 60;
        currentHour += 1;
      }
    }
    return times;
  };

  const findSlotForTime = (time: string): TimeSlot | undefined => {
    const [tH, tM] = time.split(":").map(Number);
    const timeInMin = tH * 60 + tM;

    return timeSlots.find((slot) => {
      const [sH, sM] = slot.start_time.split(":").map(Number);
      const [eH, eM] = slot.end_time.split(":").map(Number);
      const slotStart = sH * 60 + sM;
      const slotEnd = eH * 60 + eM;
      return timeInMin >= slotStart && timeInMin < slotEnd;
    });
  };

  const fetchRestaurantSettingsLocal = async () => {
    try {
      const { data, error } = await supabase
        .from("restaurant_settings")
        .select("*")
        .single();
      if (error) throw error;
      if (data) {
        setRestaurantSettings({
          global_capacity: data.global_capacity || 200,
          lunch_start_time: data.lunch_start_time?.substring(0, 5) || "11:00",
          lunch_end_time: data.lunch_end_time?.substring(0, 5) || "15:00",
          evening_start_time:
            data.evening_start_time?.substring(0, 5) || "19:00",
          evening_end_time: data.evening_end_time?.substring(0, 5) || "23:00",
        });
      }
    } catch (err) {
      console.error("Errore fetch settings (form):", err);
    }
  };

  const fetchTimeSlots = async () => {
    try {
      const dayOfWeek = getDayOfWeek(
        new Date(formData.date).getDay()
      );
      const { data, error } = await supabase
        .from("time_slots")
        .select("*")
        .eq("day_of_week", dayOfWeek)
        .order("start_time");
      if (error) throw error;
      setTimeSlots(data || []);
    } catch (err) {
      console.error("Errore fetch time slots:", err);
      setTimeSlots([]);
    }
  };

  const fetchBookedData = async () => {
    try {
      const { data, error } = await supabase
        .from("reservations")
        .select("time, pax")
        .eq("date", formData.date)
        .eq("status", "confirmed");
      if (error) throw error;

      const bookedMap = new Map<string, number>();
      let total = 0;

      timeSlots.forEach((slot) => {
        const key = `${slot.start_time}-${slot.end_time}`;
        const bookedInSlot = (data as any[])
          .filter((res: any) => {
            if (!res.time) return false;
            const [tH, tM] = String(res.time).split(":").map(Number);
            const timeInMin = tH * 60 + tM;
            const [sH, sM] = slot.start_time.split(":").map(Number);
            const [eH, eM] = slot.end_time.split(":").map(Number);
            const slotStart = sH * 60 + sM;
            const slotEnd = eH * 60 + eM;
            return timeInMin >= slotStart && timeInMin < slotEnd;
          })
          .reduce((sum, r) => sum + (r.pax || 0), 0);
        bookedMap.set(key, bookedInSlot);
        total += bookedInSlot;
      });
      setBooked(bookedMap);
      setTotalBooked(total);
    } catch (err) {
      console.error("Errore caricamento prenotazioni:", err);
    }
  };

  // EFFECTS
  useEffect(() => {
    fetchRestaurantSettingsLocal();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (formData.date) {
      fetchTimeSlots();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formData.date]);

  useEffect(() => {
    if (timeSlots.length > 0) {
      fetchBookedData();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeSlots, formData.date]);

  const handleTimeChange = (
    e: React.ChangeEvent<HTMLSelectElement>
  ) => {
    const newTime = e.target.value;
    setFormData((prev) => ({ ...prev, time: newTime }));
  };

  const handleChange = (
    e:
      | React.ChangeEvent<HTMLInputElement>
      | React.ChangeEvent<HTMLTextAreaElement>
      | React.ChangeEvent<HTMLSelectElement>
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]:
        name === "guests_adults" || name === "guests_children"
          ? Number(value)
          : value,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (!formData.time) {
        alert("Seleziona un orario");
        setLoading(false);
        return;
      }
      if (!formData.area) {
        alert("Seleziona un'area");
        setLoading(false);
        return;
      }

      const totalGuests =
        Number(formData.guests_adults) +
        Number(formData.guests_children);

      // Solo create: controllo overbooking
      if (!reservation?.id) {
        const slot = findSlotForTime(formData.time);
        if (slot) {
          const key = `${slot.start_time}-${slot.end_time}`;
          const bookedInSlot = booked.get(key) || 0;
          const available = slot.max_capacity - bookedInSlot;
          if (totalGuests > available) {
            setOverbookingDialog({
              isOpen: true,
              availableSlots: available,
              requestedGuests: totalGuests,
              guestName: formData.name,
              guestPhone: formData.phone,
            });
            setLoading(false);
            return;
          }
        }
      }

      await saveReservation("confirmed");
    } catch (err) {
      console.error("Errore:", err);
      alert("Errore nel salvataggio della prenotazione");
      setLoading(false);
    }
  };

  const saveReservation = async (
    status: "confirmed" | "pending" | "waiting_list"
  ) => {
    try {
      const totalGuests =
        Number(formData.guests_adults) +
        Number(formData.guests_children);
      const dataToSave = {
        name: formData.name,
        email: formData.email,
        phone: formData.phone,
        date: formData.date,
        time: formData.time,
        guests_adults: formData.guests_adults,
        guests_children: formData.guests_children,
        pax: totalGuests,
        area: formData.area,
        status: status,
        special_requests: formData.special_requests,
        overbooking_status:
          status === "waiting_list" ? "waiting_list" : "confirmed",
      };

      if (reservation?.id) {
        // EDIT MODE
        const { error } = await supabase
          .from("reservations")
          .update(dataToSave)
          .eq("id", reservation.id);
        if (error) throw error;
        alert("✅ Prenotazione aggiornata!");
      } else {
        // CREATE MODE
        const { error } = await supabase
          .from("reservations")
          .insert(dataToSave);
        if (error) throw error;
        const statusMsg: Record<string, string> = {
          confirmed: "Prenotazione confermata!",
          pending: "Prenotazione in sospeso",
          waiting_list: "Aggiunto alla lista d'attesa!",
        };
        alert(statusMsg[status]);
      }

      setFormData({
        name: "",
        email: "",
        phone: "",
        date: new Date().toISOString().split("T")[0],
        time: "",
        guests_adults: 1,
        guests_children: 0,
        area: areas.length > 0 ? areas[0].id : "",
        status: "pending",
        special_requests: "",
      });

      setLoading(false);
      fetchBookedData();
      onSaved();
    } catch (err) {
      console.error("Errore salvataggio:", err);
      alert("Errore nel salvataggio della prenotazione");
      setLoading(false);
    }
  };

  if (!formData.date) {
    formData.date = new Date().toISOString().split("T")[0];
  }

  const totalGuests =
    Number(formData.guests_adults) +
    Number(formData.guests_children);
  const dateObj = new Date(formData.date);
  const dayLabel = getDayOfWeekLabel(dateObj.getDay());

  const lunchTimes = generateTimeSlots(
    restaurantSettings.lunch_start_time,
    restaurantSettings.lunch_end_time
  );
  const eveningTimes = generateTimeSlots(
    restaurantSettings.evening_start_time,
    restaurantSettings.evening_end_time
  );
  const allTimes = [...lunchTimes, ...eveningTimes];

  const timeOptions = allTimes.map((time) => {
    const [hour] = time.split(":").map(Number);
    const isLunch =
      hour >= parseInt(restaurantSettings.lunch_start_time) &&
      hour <
        parseInt(restaurantSettings.lunch_end_time);
    const label = isLunch ? "Pranzo" : "Cena";
    const slot = findSlotForTime(time);
    let isDisabled = false;
    let slotCapacity = 100;
    let slotBooked = 0;
    if (slot) {
      const key = `${slot.start_time}-${slot.end_time}`;
      slotCapacity = slot.max_capacity;
      slotBooked = booked.get(key) || 0;
      isDisabled = slotBooked >= slotCapacity;
    }
    return { time, label, isDisabled, slotCapacity, slotBooked };
  });

  return (
    <div className="bg-gradient-to-br from-neutral-900 to-neutral-950 border border-white/10 rounded-2xl shadow-2xl w-full">
      {/* Dialog Overbooking (resta modale, va benissimo così) */}
      {overbookingDialog.isOpen && (
        <div className="fixed inset-0 flex items-center justify-center z-50">
          <div className="bg-gradient-to-br from-neutral-900 to-neutral-950 border border-red-500/30 rounded-2xl shadow-2xl max-w-sm w-full mx-4 p-6">
            <div className="flex items-center gap-3 mb-4">
              <AlertTriangle className="w-6 h-6 text-red-400" />
              <h3 className="text-xl font-bold text-white">
                Attenzione: Slot Pieno
              </h3>
            </div>
            <p className="text-sm text-neutral-300 mb-2">
              Disponibili:{" "}
              <span className="font-bold text-red-400">
                {overbookingDialog.availableSlots} posti
              </span>
            </p>
            <p className="text-sm text-neutral-300 mb-6">
              Richiesti:{" "}
              <span className="font-bold text-red-400">
                {overbookingDialog.requestedGuests} persone
              </span>
            </p>
            <p className="text-xs text-neutral-400 mb-6 border-l-2 border-red-500/50 pl-3">
              Desideri aggiungere {overbookingDialog.guestName} alla
              lista d&apos;attesa?
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => {
                  setOverbookingDialog({
                    ...overbookingDialog,
                    isOpen: false,
                  });
                  setLoading(false);
                }}
                className="flex-1 px-4 py-2 bg-neutral-800 hover:bg-neutral-700 text-neutral-200 rounded-lg transition-all font-medium"
              >
                Annulla
              </button>
              <button
                onClick={() => {
                  saveReservation("waiting_list");
                  setOverbookingDialog({
                    ...overbookingDialog,
                    isOpen: false,
                  });
                }}
                className="flex-1 px-4 py-2 bg-gradient-to-r from-red-600 to-red-700 hover:from-red-700 hover:to-red-800 text-white rounded-lg transition-all font-medium"
              >
                Lista d&apos;Attesa
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Header form */}
      <div className="flex items-center justify-between p-6 border-b border-neutral-800">
        <div>
          <h2 className="text-lg font-bold bg-gradient-to-r from-secondary-400 to-primary-400 bg-clip-text text-transparent">
            {reservation?.id
              ? "Modifica Prenotazione"
              : "Nuova Prenotazione"}
          </h2>
          <p className="text-xs text-neutral-400 mt-1">
            Compila i dati del cliente e controlla le fasce orarie
            disponibili.
          </p>
        </div>
      </div>

      {/* Form */}
      <form
        onSubmit={handleSubmit}
        className="p-6 space-y-4 max-h-[70vh] overflow-y-auto"
      >
        {/* Data */}
        <div>
          <label className="block text-sm font-semibold text-neutral-300 mb-2">
            Data <span className="text-red-400">*</span>
          </label>
          <input
            type="date"
            name="date"
            value={formData.date}
            onChange={handleChange}
            required
            className={`w-full px-4 py-2 border rounded-lg bg-white/5 text-white focus:border-secondary-500 outline-none transition-all ${getFieldBorderClass(
              "date"
            )}`}
          />
          <p className="text-xs text-neutral-500 mt-1">{dayLabel}</p>
        </div>

        {/* Nome Cliente */}
        <div>
          <label className="block text-sm font-semibold text-neutral-300 mb-2">
            Nome Cliente <span className="text-red-400">*</span>
          </label>
          <input
            type="text"
            name="name"
            value={formData.name}
            onChange={handleChange}
            required
            className={`w-full px-4 py-2 border rounded-lg bg-white/5 text-white focus:border-secondary-500 outline-none transition-all ${getFieldBorderClass(
              "name"
            )}`}
            placeholder="Es. Mario Rossi"
          />
        </div>

        {/* Adulti e Bambini */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-semibold text-neutral-300 mb-2">
              Adulti <span className="text-red-400">*</span>
            </label>
            <input
              type="number"
              name="guests_adults"
              min={1}
              value={formData.guests_adults}
              onChange={handleChange}
              required
              className={`w-full px-4 py-2 border rounded-lg bg-white/5 text-white focus:border-secondary-500 outline-none transition-all ${getFieldBorderClass(
                "guests_adults"
              )}`}
            />
          </div>
          <div>
            <label className="block text-sm font-semibold text-neutral-300 mb-2">
              Bambini (0-6 anni)
            </label>
            <input
              type="number"
              name="guests_children"
              min={0}
              value={formData.guests_children}
              onChange={handleChange}
              className={`w-full px-4 py-2 border rounded-lg bg-white/5 text-white focus:border-secondary-500 outline-none transition-all ${getFieldBorderClass(
                "guests_children"
              )}`}
            />
          </div>
        </div>

        {/* Info Capienza */}
        <div className="bg-secondary-500/10 border border-secondary-500/30 px-4 py-3 rounded-lg">
          <p className="text-sm font-semibold text-secondary-300">
            Totale Persone:{" "}
            <span className="text-secondary-200 font-bold">
              {totalGuests}
            </span>
          </p>
          <p className="text-xs text-neutral-400 mt-1">
            Capacità globale: {restaurantSettings.global_capacity} pax |
            Già prenotati: {totalBooked} pax
          </p>
        </div>

        {/* Orario */}
        <div>
          <label className="block text-sm font-semibold text-neutral-300 mb-2">
            Orario <span className="text-red-400">*</span>
          </label>
          <select
            value={formData.time}
            onChange={handleTimeChange}
            required
            className={`w-full px-4 py-2 border rounded-lg bg-white/5 text-white focus:border-secondary-500 outline-none transition-all ${getFieldBorderClass(
              "time"
            )}`}
            style={{ colorScheme: "dark" }}
          >
            <option
              value=""
              style={{ backgroundColor: "#1a1a1a", color: "#ffffff" }}
            >
              -- Seleziona orario --
            </option>
            {timeOptions.map(
              ({ time, label, isDisabled, slotCapacity, slotBooked }) => (
                <option
                  key={time}
                  value={time}
                  disabled={isDisabled}
                  style={{
                    backgroundColor: "#1a1a1a",
                    color: "#ffffff",
                  }}
                >
                  {time} ({label}) - {slotBooked}/{slotCapacity}{" "}
                  {isDisabled ? "❌ PIENO" : ""}
                </option>
              )
            )}
          </select>
        </div>

        {/* Area */}
        <div>
          <label className="block text-sm font-semibold text-neutral-300 mb-2">
            Area <span className="text-red-400">*</span>
          </label>
          <select
            name="area"
            value={formData.area}
            onChange={handleChange}
            required
            className={`w-full px-4 py-2 border rounded-lg bg-white/5 text-white focus:border-secondary-500 outline-none transition-all ${getFieldBorderClass(
              "area"
            )}`}
            style={{ colorScheme: "dark" }}
          >
            <option
              value=""
              style={{ backgroundColor: "#1a1a1a", color: "#ffffff" }}
            >
              -- Seleziona area --
            </option>
            {areas.map((a) => (
              <option
                key={a.id}
                value={a.id}
                style={{
                  backgroundColor: "#1a1a1a",
                  color: "#ffffff",
                }}
              >
                {a.name}
              </option>
            ))}
          </select>
        </div>

        {/* Stato */}
        <div>
          <label className="block text-sm font-semibold text-neutral-300 mb-2">
            Stato
          </label>
          <select
            name="status"
            value={formData.status}
            onChange={handleChange}
            className={`w-full px-4 py-2 border rounded-lg bg-white/5 text-white focus:border-secondary-500 outline-none transition-all ${getFieldBorderClass(
              "status"
            )}`}
            style={{ colorScheme: "dark" }}
          >
            <option
              value="pending"
              style={{ backgroundColor: "#1a1a1a", color: "#ffffff" }}
            >
              In Sospeso
            </option>
            <option
              value="confirmed"
              style={{ backgroundColor: "#1a1a1a", color: "#ffffff" }}
            >
              Confermata
            </option>
            <option
              value="completed"
              style={{ backgroundColor: "#1a1a1a", color: "#ffffff" }}
            >
              Completata
            </option>
            <option
              value="cancelled"
              style={{ backgroundColor: "#1a1a1a", color: "#ffffff" }}
            >
              Cancellata
            </option>
          </select>
        </div>

        {/* Telefono */}
        <div>
          <label className="block text-sm font-semibold text-neutral-300 mb-2">
            Telefono <span className="text-red-400">*</span>
          </label>
          <input
            type="tel"
            name="phone"
            value={formData.phone}
            onChange={handleChange}
            required
            className={`w-full px-4 py-2 border rounded-lg bg-white/5 text-white focus:border-secondary-500 outline-none transition-all ${getFieldBorderClass(
              "phone"
            )}`}
            placeholder="+39 123 456 7890"
          />
        </div>

        {/* Email */}
        <div>
          <label className="block text-sm font-semibold text-neutral-300 mb-2">
            Email
          </label>
          <input
            type="email"
            name="email"
            value={formData.email}
            onChange={handleChange}
            className={`w-full px-4 py-2 border rounded-lg bg-white/5 text-white focus:border-secondary-500 outline-none transition-all ${getFieldBorderClass(
              "email"
            )}`}
            placeholder="mario@example.com"
          />
        </div>

        {/* Note */}
        <div>
          <label className="block text-sm font-semibold text-neutral-300 mb-2">
            Note Speciali
          </label>
          <textarea
            name="special_requests"
            value={formData.special_requests}
            onChange={handleChange}
            rows={3}
            className={`w-full px-4 py-2 border rounded-lg bg-white/5 text-white focus:border-secondary-500 outline-none transition-all ${getFieldBorderClass(
              "special_requests"
            )}`}
            placeholder="Es. Allergie, preferenze tavolo..."
          />
        </div>

        {/* Bottoni */}
        <div className="flex gap-3 pt-4 border-t border-white/10">
          <button
            type="button"
            onClick={() => {
              // reset a "nuova prenotazione"
              setFormData({
                name: "",
                email: "",
                phone: "",
                date: new Date().toISOString().split("T")[0],
                time: "",
                guests_adults: 1,
                guests_children: 0,
                area: areas.length > 0 ? areas[0].id : "",
                status: "pending",
                special_requests: "",
              });
            }}
            className="flex-1 px-4 py-3 bg-white/5 border border-white/10 hover:bg-white/10 text-neutral-200 rounded-lg transition-all font-semibold"
          >
            Pulisci
          </button>
          <button
            type="submit"
            disabled={loading || !formData.time || !formData.area}
            className="flex-1 px-4 py-3 bg-gradient-to-r from-secondary-600 to-secondary-700 hover:from-secondary-700 hover:to-secondary-800 disabled:opacity-50 text-white rounded-lg transition-all font-semibold"
          >
            {loading
              ? "Salvataggio..."
              : reservation?.id
              ? "Aggiorna"
              : "Salva"}
          </button>
        </div>
      </form>
    </div>
  );
}
