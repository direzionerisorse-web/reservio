"use client";

import type React from "react";
import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { AlertTriangle, Search, Filter, Clock } from "lucide-react";
import { supabase } from "@/lib/supabaseClient";
import { useRestaurantStore } from "@/lib/store";

// ─────────────────────────────────────────────
// COSTANTI
// ─────────────────────────────────────────────
const TIME_STEP_MIN = 15;
const OVERBOOKING_TOLERANCE = 10; // +10 pax tolleranza

// ─────────────────────────────────────────────
// Tipi
// ─────────────────────────────────────────────
interface TimeSlotDB {
  id: string;
  start_time: string | null; // "18:30:00" o "18:30"
  end_time: string | null;
  max_capacity: number | null;
  day_of_week: any;
  restaurant_id?: string | null;
}

interface TimeSlot {
  id: string;
  start_time: string; // "18:30"
  end_time: string; // "19:00"
  max_capacity: number;
  day_of_week: any;
  restaurant_id?: string | null;
}

interface AreaDB {
  id: string;
  name: string | null;
  max_tables: number | null;
  restaurant_id?: string | null;
}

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

interface ReservationDB {
  id: string;
  restaurant_id?: string | null;
  name: string | null;
  email?: string | null;
  phone: string | null;
  date: string | null;
  time: string | null;
  guests_adults?: number | null;
  guests_children?: number | null;
  pax?: number | null;
  area?: string | null; // id area (salvato in colonna text)
  status?: ReservationStatus | null;
  special_requests?: string | null;
  notes?: string | null;
  [key: string]: any;
}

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
  area?: string; // id area (salvato in colonna text)
  status: ReservationStatus;
  special_requests?: string;
  notes?: string;
}

interface RestaurantSettingsDB {
  global_capacity?: number | null;
  lunch_start_time?: string | null;
  lunch_end_time?: string | null;
  evening_start_time?: string | null;
  evening_end_time?: string | null;
  restaurant_id?: string | null;
}

interface RestaurantSettings {
  global_capacity: number;
  lunch_start_time: string;
  lunch_end_time: string;
  evening_start_time: string;
  evening_end_time: string;
  restaurant_id?: string | null;
}

interface OverbookingDialogState {
  isOpen: boolean;
  availableSlots: number;
  requestedGuests: number;
  guestName: string;
  guestPhone: string;
}

type Prefill = {
  date: string;
  time: string;
  status: ReservationStatus;
};

// ─────────────────────────────────────────────
// 2050 telemetry: best-effort, zero impatto UI
// ─────────────────────────────────────────────
async function trackInteraction(input: {
  userMessage: string;
  timestamp?: number;
  context?: any;
}) {
  try {
    await fetch("/api/interactions/log", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        userMessage: input.userMessage,
        timestamp: input.timestamp ?? Date.now(),
        context: input.context ?? null,
      }),
    });
  } catch {
    // best-effort: mai rompere la UI
  }
}

// ─────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────
function getRestaurantIdFromStore(store: any): string | null {
  const cands = [
    store?.restaurantId,
    store?.restaurant_id,
    store?.selectedRestaurantId,
    store?.selectedRestaurant?.id,
    store?.restaurant?.id,
    store?.currentRestaurantId,
  ];
  const found = cands.find((v) => typeof v === "string" && v.trim());
  return found ? String(found).trim() : null;
}

async function getAuthHeaders(): Promise<Record<string, string>> {
  try {
    const { data } = await supabase.auth.getSession();
    const token = data?.session?.access_token || null;
    return token ? { Authorization: `Bearer ${token}` } : {};
  } catch {
    return {};
  }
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

function normPhone(v: any) {
  return String(v || "")
    .trim()
    .replace(/\s+/g, "");
}

function hhmm(v: any): string {
  const s = String(v || "").trim();
  if (!s) return "";
  return s.length >= 5 ? s.slice(0, 5) : s;
}

function parseTimeToMin(v: string): number {
  const s = String(v || "").trim();
  if (!s) return 0;
  const parts = s.split(":").map((x) => Number(x));
  const h = Number.isFinite(parts[0]) ? parts[0] : 0;
  const m = Number.isFinite(parts[1]) ? parts[1] : 0;
  return h * 60 + m;
}

function stripAccents(s: string): string {
  try {
    return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  } catch {
    return s;
  }
}

function compactLookupText(value: unknown) {
  return stripAccents(String(value || ""))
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

function dayVariantsForDate(dateStr: string) {
  const d = new Date(dateStr);
  const dayNum = d.getDay(); // 0..6

  const it = [
    "Domenica",
    "Lunedì",
    "Martedì",
    "Mercoledì",
    "Giovedì",
    "Venerdì",
    "Sabato",
  ];
  const en = [
    "sunday",
    "monday",
    "tuesday",
    "wednesday",
    "thursday",
    "friday",
    "saturday",
  ];

  const itLabel = it[dayNum];
  const enLabel = en[dayNum];

  const variants = new Set<string>();

  variants.add(enLabel);
  variants.add(enLabel.toUpperCase());
  variants.add(enLabel[0].toUpperCase() + enLabel.slice(1));

  variants.add(itLabel);
  variants.add(itLabel.toLowerCase());
  variants.add(stripAccents(itLabel.toLowerCase()));

  variants.add(String(dayNum));
  variants.add(String(dayNum).padStart(1, "0"));

  const itShort = ["dom", "lun", "mar", "mer", "gio", "ven", "sab"];
  const enShort = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
  variants.add(itShort[dayNum]);
  variants.add(enShort[dayNum]);

  return { dayNum, variants };
}

function isTimeWithinSlot(timeHHMM: string, slot: TimeSlot): boolean {
  const t = parseTimeToMin(timeHHMM);
  const s = parseTimeToMin(hhmm(slot.start_time));
  const e = parseTimeToMin(hhmm(slot.end_time));
  return t >= s && t < e;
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

function trafficLight(available: number, cap: number) {
  if (available <= 0) return { emoji: "🔴", label: "Pieno" };
  const c = Math.max(1, Number(cap) || 1);
  const ratio = available / c; // quanto resta
  if (ratio < 0.2) return { emoji: "🟡", label: "Quasi pieno" };
  return { emoji: "🟢", label: "Disponibile" };
}

function isValidStatus(s: any): s is ReservationStatus {
  return (
    s === "pending" ||
    s === "confirmed" ||
    s === "completed" ||
    s === "cancelled" ||
    s === "waiting_list"
  );
}

function normalizeArea(a: AreaDB): Area {
  return {
    id: String(a.id),
    name: String(a.name ?? "").trim() || "—",
    max_tables: safeInt(a.max_tables, 0),
    restaurant_id: a.restaurant_id ?? null,
  };
}

function normalizeSettings(
  s: RestaurantSettingsDB | null | undefined,
): RestaurantSettings {
  const d = s || {};
  return {
    global_capacity: safeInt(d.global_capacity, 200) || 200,
    lunch_start_time: hhmm(d.lunch_start_time || "11:00") || "11:00",
    lunch_end_time: hhmm(d.lunch_end_time || "15:00") || "15:00",
    evening_start_time: hhmm(d.evening_start_time || "19:00") || "19:00",
    evening_end_time: hhmm(d.evening_end_time || "23:00") || "23:00",
    restaurant_id: d.restaurant_id ?? null,
  };
}

function computePaxFromRow(r: ReservationDB): number {
  const pax = safeInt(r.pax, -1);
  if (pax >= 0) return pax;
  const a = safeInt(r.guests_adults, 0);
  const c = safeInt(r.guests_children, 0);
  const sum = a + c;
  return sum > 0 ? sum : 0;
}

function normalizeReservation(r: ReservationDB): Reservation {
  const name = String(r.name ?? "").trim() || "—";
  const phone = String(r.phone ?? "").trim();
  const date = String(r.date ?? "").trim();
  const time = hhmm(r.time);
  const status = (isValidStatus(r.status) ? r.status : "confirmed") as ReservationStatus;
  const pax = computePaxFromRow(r);
  const rawChildren = r.guests_children ?? (r as any).children;
  const guestsChildren = rawChildren === null || rawChildren === undefined ? 0 : safeInt(rawChildren, 0);
  const rawAdults = r.guests_adults ?? (r as any).adults;
  const guestsAdults = rawAdults === null || rawAdults === undefined ? Math.max(pax - guestsChildren, 0) : safeInt(rawAdults, 0);

  return {
    id: String(r.id),
    restaurant_id: r.restaurant_id ?? null,
    name,
    email: safeText(r.email),
    phone,
    date,
    time,
    guests_adults: guestsAdults,
    guests_children: guestsChildren,
    pax,
    area: safeText((r as any).area_id) || safeText(r.area),
    status,
    special_requests: safeText(r.special_requests),
    notes: safeText(r.notes),
  };
}

// ─────────────────────────────────────────────
// PAGINA PRINCIPALE: FORM + LISTA PRENOTAZIONI
// ─────────────────────────────────────────────
export default function AdminReservationManagePage() {
  const store = useRestaurantStore();
  const restaurantId = useMemo(() => getRestaurantIdFromStore(store), [store]);

  const today = new Date().toISOString().split("T")[0];

  const [prefill, setPrefill] = useState<Prefill>({
    date: today,
    time: "",
    status: "confirmed",
  });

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
  const [listError, setListError] = useState<string>("");
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [refreshKey, setRefreshKey] = useState(0);

  const [filters, setFilters] = useState({
    date: today,
    time: "all", // ✅ nuovo filtro smart
    area: "all",
    status: "all",
    search: "",
  });

  // hardening: evita setState dopo unmount / cambio tenant
  const aliveRef = useRef(true);
  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
    };
  }, []);

  const areaNameMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const a of areas) m.set(a.id, a.name);
    return m;
  }, [areas]);

  // ✅ bootstrap dai query params (date/time/status/new/id)
  useEffect(() => {
    if (!restaurantId) return;
    if (typeof window === "undefined") return;

    const sp = new URLSearchParams(window.location.search);

    const qDate = (sp.get("date") || "").trim();
    const qTime = (sp.get("time") || "").trim();
    const qStatus = (sp.get("status") || "").trim();
    const qNew = (sp.get("new") || "").trim();
    const qId = (sp.get("id") || "").trim();

    void trackInteraction({
      userMessage: "MANAGE_BOOTSTRAP_QUERY",
      context: {
        restaurantId,
        qDate: qDate || null,
        qTime: qTime || null,
        qStatus: qStatus || null,
        qNew: qNew || null,
        qId: qId || null,
      },
    });

    // Filtri lista
    setFilters((prev) => ({
      ...prev,
      date: qDate || prev.date,
      time: qTime ? qTime : prev.time,
      status:
        qStatus === "all"
          ? "all"
          : isValidStatus(qStatus)
            ? qStatus
            : prev.status,
    }));

    // Prefill form
    setPrefill((prev) => ({
      date: qDate || prev.date,
      time: qTime || prev.time,
      status: isValidStatus(qStatus) ? qStatus : prev.status,
    }));

    // Nuovo: forza form "new"
    if (qNew === "1") {
      setSelectedReservation(null);
    }

    // Edit da id
    const loadById = async () => {
      if (!qId) return;
      try {
        const { data, error } = await supabase
          .from("reservations")
          .select("*")
          .eq("restaurant_id", restaurantId)
          .eq("id", qId)
          .maybeSingle();

        if (error) throw error;
        if (!data) return;

        const r = normalizeReservation((data as unknown) as ReservationDB);

        if (!aliveRef.current) return;
        setSelectedReservation(r);

        setFilters((prev) => ({
          ...prev,
          date: r.date || prev.date,
          time: r.time ? hhmm(r.time) : prev.time,
        }));
        setPrefill((prev) => ({
          ...prev,
          date: r.date || prev.date,
          time: r.time ? hhmm(r.time) : prev.time,
          status: r.status || prev.status,
        }));

        void trackInteraction({
          userMessage: "MANAGE_LOAD_BY_ID_OK",
          context: { restaurantId, id: qId, date: r.date, time: r.time },
        });
      } catch (e: any) {
        console.error("Errore load reservation by id:", e);
        void trackInteraction({
          userMessage: "MANAGE_LOAD_BY_ID_FAIL",
          context: {
            restaurantId,
            id: qId,
            error: String(e?.message || e || "unknown"),
          },
        });
      }
    };

    void loadById();
  }, [restaurantId]);

  // ── fetch aree
  useEffect(() => {
    const fetchAreas = async () => {
      try {
        if (!restaurantId) {
          if (!aliveRef.current) return;
          setAreas([]);
          return;
        }

        const { data, error } = await supabase
          .from("restaurant_areas")
          .select("*")
          .eq("restaurant_id", restaurantId)
          .order("name");

        if (error) throw error;

        // ✅ DBRaw (nullable) → normalize → UI (no null)
        const rows = (Array.isArray(data) ? data : []) as unknown as AreaDB[];
        const list: Area[] = rows.map(normalizeArea);

        if (!aliveRef.current) return;
        setAreas(list);
      } catch (err: any) {
        console.error("Errore fetch aree (lista):", err);
        void trackInteraction({
          userMessage: "MANAGE_FETCH_AREAS_FAIL",
          context: {
            restaurantId: restaurantId ?? null,
            error: String(err?.message || err || "unknown"),
          },
        });
        if (!aliveRef.current) return;
        setAreas([]);
      }
    };
    void fetchAreas();
  }, [restaurantId]);

  // ── fetch settings
  useEffect(() => {
    const fetchRestaurantSettings = async () => {
      try {
        if (!restaurantId) return;

        const { data, error } = await supabase
          .from("restaurant_settings")
          .select("*")
          .eq("restaurant_id", restaurantId)
          .maybeSingle();

        if (error) throw error;

        const normalized = normalizeSettings((data as unknown as RestaurantSettingsDB) || null);
        if (!aliveRef.current) return;
        setSettings(normalized);
      } catch (err: any) {
        console.error("Errore fetch settings (lista):", err);
        void trackInteraction({
          userMessage: "MANAGE_FETCH_SETTINGS_FAIL",
          context: {
            restaurantId: restaurantId ?? null,
            error: String(err?.message || err || "unknown"),
          },
        });
      }
    };
    void fetchRestaurantSettings();
  }, [restaurantId]);

  // opzioni filtro ORA (da settings)
  const filterTimeOptions = useMemo(() => {
    const lunch = generateTimeGrid(
      settings.lunch_start_time,
      settings.lunch_end_time,
    );
    const dinner = generateTimeGrid(
      settings.evening_start_time,
      settings.evening_end_time,
    );
    return Array.from(new Set([...lunch, ...dinner])).sort((a, b) =>
      a.localeCompare(b),
    );
  }, [
    settings.lunch_start_time,
    settings.lunch_end_time,
    settings.evening_start_time,
    settings.evening_end_time,
  ]);

  // ── fetch lista prenotazioni con filtri
  useEffect(() => {
    const fetchReservations = async () => {
      setListLoading(true);
      setListError("");
      try {
        if (!restaurantId) {
          if (!aliveRef.current) return;
          setReservations([]);
          return;
        }

        let query = supabase
          .from("reservations")
          .select("*")
          .eq("restaurant_id", restaurantId)
          .eq("date", filters.date)
          .order("time", { ascending: true });

        if (filters.time !== "all") {
          const t = filters.time;
          query = query.or(`time.eq.${t},time.eq.${t}:00,time.eq.${t}:00:00`);
        }

        if (filters.area !== "all") {
          query = query.eq("area", filters.area);
        }
        if (filters.status !== "all") {
          query = query.eq("status", filters.status);
        }

        const { data, error } = await query;
        if (error) throw error;

        // ✅ DBRaw (nullable) → normalize → UI (no null)
        const rows = (Array.isArray(data) ? data : []) as unknown as ReservationDB[];
        let list: Reservation[] = rows.map(normalizeReservation);

        if (filters.search.trim()) {
          const s = filters.search.toLowerCase();
          list = list.filter(
            (r) =>
              r.name?.toLowerCase().includes(s) ||
              r.phone?.toLowerCase().includes(s),
          );
        }

        if (!aliveRef.current) return;
        setReservations(list);

        void trackInteraction({
          userMessage: "MANAGE_LIST_FETCH_OK",
          context: {
            restaurantId,
            date: filters.date,
            time: filters.time,
            area: filters.area,
            status: filters.status,
            search: filters.search?.trim() || "",
            count: list.length,
          },
        });
      } catch (err: any) {
        console.error("Errore fetch prenotazioni (lista):", err);
        if (!aliveRef.current) return;
        setReservations([]);
        setListError(err?.message || "Errore caricamento prenotazioni");

        void trackInteraction({
          userMessage: "MANAGE_LIST_FETCH_FAIL",
          context: {
            restaurantId: restaurantId ?? null,
            date: filters.date,
            time: filters.time,
            area: filters.area,
            status: filters.status,
            error: String(err?.message || err || "unknown"),
          },
        });
      } finally {
        if (!aliveRef.current) return;
        setListLoading(false);
      }
    };

    void fetchReservations();
  }, [filters, refreshKey, restaurantId]);

  const handleFilterChange = (field: keyof typeof filters, value: string) => {
    setFilters((prev) => ({ ...prev, [field]: value }));
  };

  // ✅ ora riceve la reservation creata dalla route (così la lista si aggiorna subito)
  const handleReservationSaved = (created?: Reservation) => {
    setRefreshKey((k) => k + 1);
    setSelectedReservation(null);

    void trackInteraction({
      userMessage: "MANAGE_FORM_SAVED",
      context: {
        restaurantId: restaurantId ?? null,
        created: created
          ? { id: created.id, date: created.date, time: created.time, status: created.status }
          : null,
      },
    });

    if (!created) return;

    const matchesDate = created.date === filters.date;

    const createdTime = hhmm(created.time);
    const matchesTime = filters.time === "all" || createdTime === filters.time;

    const matchesArea = filters.area === "all" || created.area === filters.area;
    const matchesStatus =
      filters.status === "all" || created.status === (filters.status as any);

    const matchesSearch = (() => {
      const s = filters.search.trim().toLowerCase();
      if (!s) return true;
      return (
        created.name?.toLowerCase().includes(s) ||
        created.phone?.toLowerCase().includes(s)
      );
    })();

    if (matchesDate && matchesTime && matchesArea && matchesStatus && matchesSearch) {
      setReservations((prev) => {
        const dedup = prev.filter((x) => x.id !== created.id);
        const next = [...dedup, created];
        next.sort((a, b) =>
          String(a.time || "").localeCompare(String(b.time || "")),
        );
        return next;
      });
    }
  };

  const resetToNew = () => {
    setSelectedReservation(null);
    void trackInteraction({
      userMessage: "MANAGE_RESET_TO_NEW",
      context: { restaurantId: restaurantId ?? null },
    });
  };

  return (
    <div className="px-6 py-6 space-y-6">
      {/* Header pagina */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold bg-gradient-to-r from-secondary-400 to-primary-400 bg-clip-text text-transparent">
            Gestione Prenotazioni
          </h1>
          <p className="text-sm text-neutral-400 mt-1">
            Crea nuove prenotazioni, modifica quelle esistenti e controlla la
            capienza per fascia oraria in tempo reale.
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

      {!restaurantId && (
        <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-4 text-amber-200 text-sm">
          ⚠️ <b>restaurant_id mancante</b>: seleziona un ristorante
          (multi-tenant) per vedere e creare prenotazioni.
        </div>
      )}

      {/* Layout 2 colonne */}
      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1.7fr)] gap-6">
        {/* COLONNA SINISTRA: FORM */}
        <div className="space-y-4">
          <ReservationFormPanel
            key={selectedReservation?.id || "new"}
            reservation={selectedReservation}
            restaurantId={restaurantId}
            restaurantSettings={settings}
            areas={areas}
            onSaved={handleReservationSaved}
            prefill={prefill}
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
                {filters.time !== "all" ? (
                  <span className="ml-2 inline-flex items-center gap-1 text-xs px-2 py-1 rounded-full bg-white/5 border border-white/10 text-neutral-200">
                    <Clock className="w-3 h-3" /> {filters.time}
                    <button
                      type="button"
                      className="ml-1 text-neutral-400 hover:text-white"
                      onClick={() => handleFilterChange("time", "all")}
                      title="Rimuovi filtro ora"
                    >
                      ×
                    </button>
                  </span>
                ) : null}
              </h2>
              <span className="text-xs px-3 py-1 rounded-full bg-white/5 border border-white/10 text-neutral-300 flex items-center gap-1">
                <Filter className="w-3 h-3" />
                {reservations.length} risultati
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-5 gap-2 text-xs">
              {/* Data */}
              <div className="flex flex-col gap-1">
                <span className="text-neutral-400">Data</span>
                <input
                  type="date"
                  value={filters.date}
                  onChange={(e) => handleFilterChange("date", e.target.value)}
                  className="w-full px-3 py-1.5 rounded-lg bg-white/5 border border-white/15 text-neutral-100 text-xs focus:outline-none focus:ring-1 focus:ring-secondary-400"
                />
              </div>

              {/* Ora */}
              <div className="flex flex-col gap-1">
                <span className="text-neutral-400">Ora</span>
                <select
                  value={filters.time}
                  onChange={(e) => handleFilterChange("time", e.target.value)}
                  className="w-full px-3 py-1.5 rounded-lg bg-white/5 border border-white/15 text-neutral-100 text-xs focus:outline-none focus:ring-1 focus:ring-secondary-400"
                  style={{ colorScheme: "dark" }}
                >
                  <option value="all">Tutte</option>
                  {filterTimeOptions.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>

              {/* Area */}
              <div className="flex flex-col gap-1">
                <span className="text-neutral-400">Area</span>
                <select
                  value={filters.area}
                  onChange={(e) => handleFilterChange("area", e.target.value)}
                  className="w-full px-3 py-1.5 rounded-lg bg-white/5 border border-white/15 text-neutral-100 text-xs focus:outline-none focus:ring-1 focus:ring-secondary-400"
                  style={{ colorScheme: "dark" }}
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
                  onChange={(e) => handleFilterChange("status", e.target.value)}
                  className="w-full px-3 py-1.5 rounded-lg bg-white/5 border border-white/15 text-neutral-100 text-xs focus:outline-none focus:ring-1 focus:ring-secondary-400"
                  style={{ colorScheme: "dark" }}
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
            ) : listError ? (
              <div className="m-3 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-200 text-xs">
                ⚠️ {listError}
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
                      onClick={() => {
                        setSelectedReservation(r);
                        void trackInteraction({
                          userMessage: "MANAGE_OPEN_EDIT",
                          context: {
                            restaurantId: restaurantId ?? null,
                            id: r.id,
                            date: r.date,
                            time: r.time,
                            status: r.status,
                          },
                        });
                      }}
                      className="w-full text-left px-3 py-2 rounded-xl bg-white/3 hover:bg-white/8 border border-white/10 hover:border-secondary-500/60 transition-all flex flex-col gap-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-mono px-2 py-1 rounded-lg bg-black/60 border border-white/15 text-secondary-200">
                            {hhmm(r.time) || "--:--"}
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
                            {areaNameMap.get(r.area) || r.area}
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
  const map: Record<ReservationStatus, { label: string; className: string }> = {
    pending: {
      label: "In sospeso",
      className: "bg-amber-500/10 text-amber-300 border border-amber-500/40",
    },
    confirmed: {
      label: "Confermata",
      className:
        "bg-emerald-500/10 text-emerald-300 border border-emerald-500/40",
    },
    completed: {
      label: "Completata",
      className: "bg-sky-500/10 text-sky-300 border border-sky-500/40",
    },
    cancelled: {
      label: "Cancellata",
      className: "bg-rose-500/10 text-rose-300 border border-rose-500/40",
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
// FORM PANEL
// ─────────────────────────────────────────────
interface ReservationFormPanelProps {
  reservation: Reservation | null;
  restaurantId: string | null;
  restaurantSettings: RestaurantSettings;
  areas: Area[];
  onSaved: (created?: Reservation) => void;
  prefill: Prefill;
}

function ReservationFormPanel({
  reservation,
  restaurantId,
  restaurantSettings: settingsFromParent,
  areas,
  onSaved,
  prefill,
}: ReservationFormPanelProps) {
  const [loading, setLoading] = useState(false);

  const [timeSlots, setTimeSlots] = useState<TimeSlot[]>([]);
  const [slotsWarning, setSlotsWarning] = useState<string>("");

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

  const [bookedBySlotKey, setBookedBySlotKey] = useState<Map<string, number>>(
    new Map(),
  );

  const [totalBookedGlobal, setTotalBookedGlobal] = useState(0);

  const defaultDate = prefill?.date || new Date().toISOString().split("T")[0];

  const [formData, setFormData] = useState({
    name: reservation?.name || "",
    email: reservation?.email || "",
    phone: reservation?.phone || "",
    date: reservation?.date || defaultDate,
    time: reservation?.time ? hhmm(reservation.time) : prefill?.time || "",
    guests_adults: reservation?.guests_adults ?? Math.max((reservation?.pax || 1) - (reservation?.guests_children || 0), 1),
    guests_children: reservation?.guests_children ?? 0,
    area: resolveAreaValue(reservation?.area, areas) || areas[0]?.id || "",
    status:
      reservation?.status ||
      prefill?.status ||
      ("confirmed" as ReservationStatus),
    special_requests: reservation?.special_requests || "",
    notes: reservation?.notes || "",
  });

  // hardening: evita setState dopo unmount
  const aliveRef = useRef(true);
  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
    };
  }, []);

  // reset quando cambia reservation (edit/new)
  useEffect(() => {
    setFormData({
      name: reservation?.name || "",
      email: reservation?.email || "",
      phone: reservation?.phone || "",
      date:
        reservation?.date ||
        prefill?.date ||
        new Date().toISOString().split("T")[0],
      time: reservation?.time ? hhmm(reservation.time) : prefill?.time || "",
      guests_adults: reservation?.guests_adults ?? Math.max((reservation?.pax || 1) - (reservation?.guests_children || 0), 1),
      guests_children: reservation?.guests_children ?? 0,
      area: resolveAreaValue(reservation?.area, areas) || areas[0]?.id || "",
      status:
        reservation?.status ||
        prefill?.status ||
        ("confirmed" as ReservationStatus),
      special_requests: reservation?.special_requests || "",
      notes: reservation?.notes || "",
    });
  }, [reservation, areas, prefill?.date, prefill?.time, prefill?.status]);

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

  const isFieldFilled = (fieldName: keyof typeof formData): boolean => {
    const value = (formData as any)[fieldName];
    if (fieldName === "guests_adults" || fieldName === "guests_children") {
      return Number(value) >= 0;
    }
    if (fieldName === "special_requests" || fieldName === "notes") {
      return true;
    }
    return value !== "" && value !== null;
  };

  const getFieldBorderClass = (fieldName: keyof typeof formData): string => {
    return isFieldFilled(fieldName)
      ? "border-secondary-500 bg-secondary-500/5"
      : "border-white/10";
  };

  const getCoveringSlotsForTime = useCallback(
    (timeHHMM: string): TimeSlot[] => {
      const t = hhmm(timeHHMM);
      if (!t) return [];
      return timeSlots.filter((slot) => isTimeWithinSlot(t, slot));
    },
    [timeSlots],
  );

  // ✅ calcola disponibilità effettiva (logica interna), ma UI mostra SOLO semaforo + posti disponibili
  const getAvailabilityForTime = useCallback(
    (timeHHMM: string) => {
      const time = hhmm(timeHHMM);
      const globalCap = Number(restaurantSettings.global_capacity || 0) || 0;

      const globalEffectiveCap = globalCap + OVERBOOKING_TOLERANCE;
      const globalAvailable = globalEffectiveCap - totalBookedGlobal;

      const covering = getCoveringSlotsForTime(time);

      if (!covering.length) {
        return {
          time,
          effectiveCap: globalEffectiveCap,
          effectiveAvailable: globalAvailable,
        };
      }

      let bestAvail = globalAvailable;
      let bestCap = globalEffectiveCap;

      for (const slot of covering) {
        const s = hhmm(slot.start_time);
        const e = hhmm(slot.end_time);
        const key = `${s}-${e}`;

        const slotCapRaw = Number(slot.max_capacity || 0);
        const slotCap =
          (slotCapRaw > 0 ? slotCapRaw : globalCap) + OVERBOOKING_TOLERANCE;

        const bookedInSlot = bookedBySlotKey.get(key) || 0;
        const slotAvail = slotCap - bookedInSlot;

        const isMoreRestrictive =
          slotAvail < bestAvail ||
          (slotAvail === bestAvail && slotCap < bestCap);

        if (isMoreRestrictive) {
          bestAvail = slotAvail;
          bestCap = slotCap;
        }
      }

      // non superare vincolo globale
      if (
        globalAvailable < bestAvail ||
        (globalAvailable === bestAvail && globalEffectiveCap < bestCap)
      ) {
        bestAvail = globalAvailable;
        bestCap = globalEffectiveCap;
      }

      return {
        time,
        effectiveCap: bestCap,
        effectiveAvailable: bestAvail,
      };
    },
    [
      restaurantSettings.global_capacity,
      totalBookedGlobal,
      bookedBySlotKey,
      getCoveringSlotsForTime,
    ],
  );

  const fetchRestaurantSettingsLocal = async () => {
    try {
      if (!restaurantId) return;
      const { data, error } = await supabase
        .from("restaurant_settings")
        .select("*")
        .eq("restaurant_id", restaurantId)
        .maybeSingle();
      if (error) throw error;

      const normalized = normalizeSettings((data as unknown as RestaurantSettingsDB) || null);
      if (!aliveRef.current) return;
      setRestaurantSettings(normalized);
    } catch (err: any) {
      console.error("Errore fetch settings (form):", err);
      void trackInteraction({
        userMessage: "MANAGE_FORM_FETCH_SETTINGS_FAIL",
        context: {
          restaurantId: restaurantId ?? null,
          error: String(err?.message || err || "unknown"),
        },
      });
    }
  };

  const fetchTimeSlots = async () => {
    try {
      setSlotsWarning("");
      if (!restaurantId) {
        if (!aliveRef.current) return;
        setTimeSlots([]);
        return;
      }

      const { dayNum, variants } = dayVariantsForDate(formData.date);

      const { data, error } = await supabase
        .from("time_slots")
        .select("*")
        .eq("restaurant_id", restaurantId)
        .order("start_time", { ascending: true });

      if (error) throw error;

      const all = ((Array.isArray(data) ? data : []) as unknown as TimeSlotDB[]).map((s) => ({
        id: String(s.id),
        start_time: hhmm(s.start_time),
        end_time: hhmm(s.end_time),
        max_capacity: safeInt(s.max_capacity, 0),
        day_of_week: s.day_of_week,
        restaurant_id: s.restaurant_id ?? null,
      }));

      const filtered = all.filter((slot) => {
        const v = slot.day_of_week;

        if (typeof v === "number" && Number.isFinite(v)) return v === dayNum;

        const sRaw = String(v ?? "").trim();
        if (!sRaw) return false;

        const n = Number(sRaw);
        if (Number.isFinite(n) && String(n) === String(dayNum)) return true;

        const sNorm = stripAccents(sRaw.toLowerCase());
        if (variants.has(sRaw) || variants.has(sRaw.toLowerCase())) return true;
        if (variants.has(sNorm)) return true;

        return false;
      });

      if (!aliveRef.current) return;
      setTimeSlots(filtered);

      if (!filtered.length) {
        setSlotsWarning(
          "⚠️ Nessuno slot configurato per questo giorno/ristorante. Verifica time_slots.day_of_week e che time_slots.restaurant_id NON sia NULL.",
        );
      }
    } catch (err: any) {
      console.error("Errore fetch time slots:", err);
      if (!aliveRef.current) return;
      setTimeSlots([]);
      setSlotsWarning(
        "⚠️ Errore caricamento slot orari. Verifica tabella time_slots.",
      );

      void trackInteraction({
        userMessage: "MANAGE_FORM_FETCH_TIMESLOTS_FAIL",
        context: {
          restaurantId: restaurantId ?? null,
          date: formData.date,
          error: String(err?.message || err || "unknown"),
        },
      });
    }
  };

  const fetchBookedData = async () => {
    try {
      if (!restaurantId) return;

      const { data, error } = await supabase
        .from("reservations")
        .select("time, pax, id")
        .eq("restaurant_id", restaurantId)
        .eq("date", formData.date)
        .eq("status", "confirmed");

      if (error) throw error;

      const rows = (Array.isArray(data) ? data : []) as any[];

      const globalBooked = rows
        .filter((r) => {
          if (!r?.time) return false;
          if (reservation?.id && String(r.id) === String(reservation.id))
            return false;
          return true;
        })
        .reduce((sum, r) => sum + (Number(r.pax) || 0), 0);

      if (!aliveRef.current) return;
      setTotalBookedGlobal(globalBooked);

      const slotMap = new Map<string, number>();

      for (const slot of timeSlots) {
        const key = `${hhmm(slot.start_time)}-${hhmm(slot.end_time)}`;

        const bookedInSlot = rows
          .filter((res) => {
            if (!res?.time) return false;
            if (reservation?.id && String(res.id) === String(reservation.id))
              return false;
            const t = hhmm(String(res.time));
            return isTimeWithinSlot(t, slot);
          })
          .reduce((sum, r) => sum + (Number(r.pax) || 0), 0);

        slotMap.set(key, bookedInSlot);
      }

      if (!aliveRef.current) return;
      setBookedBySlotKey(slotMap);
    } catch (err: any) {
      console.error("Errore caricamento prenotazioni:", err);
      if (!aliveRef.current) return;
      setTotalBookedGlobal(0);
      setBookedBySlotKey(new Map());

      void trackInteraction({
        userMessage: "MANAGE_FORM_FETCH_BOOKED_FAIL",
        context: {
          restaurantId: restaurantId ?? null,
          date: formData.date,
          error: String(err?.message || err || "unknown"),
        },
      });
    }
  };

  // EFFECTS
  useEffect(() => {
    void fetchRestaurantSettingsLocal();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restaurantId]);

  useEffect(() => {
    if (formData.date) void fetchTimeSlots();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formData.date, restaurantId]);

  useEffect(() => {
    void fetchBookedData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeSlots, formData.date, restaurantId]);

  const handleTimeChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const newTime = e.target.value;
    setFormData((prev) => ({ ...prev, time: newTime }));
  };

  const handleChange = (
    e:
      | React.ChangeEvent<HTMLInputElement>
      | React.ChangeEvent<HTMLTextAreaElement>
      | React.ChangeEvent<HTMLSelectElement>,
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
      if (!restaurantId) {
        alert("Seleziona un ristorante (restaurant_id mancante).");
        setLoading(false);
        return;
      }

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
        Number(formData.guests_adults) + Number(formData.guests_children);

      const desiredStatus = formData.status as ReservationStatus;

      void trackInteraction({
        userMessage: "MANAGE_SUBMIT_ATTEMPT",
        context: {
          restaurantId,
          isEdit: Boolean(reservation?.id),
          date: formData.date,
          time: formData.time,
          area: formData.area,
          status: desiredStatus,
          pax: totalGuests,
        },
      });

      // overbooking check: SOLO create + confirmed
      if (!reservation?.id && desiredStatus === "confirmed") {
        const a = getAvailabilityForTime(formData.time);
        if (totalGuests > a.effectiveAvailable) {
          setOverbookingDialog({
            isOpen: true,
            availableSlots: a.effectiveAvailable,
            requestedGuests: totalGuests,
            guestName: formData.name,
            guestPhone: formData.phone,
          });
          setLoading(false);

          void trackInteraction({
            userMessage: "MANAGE_OVERBOOKING_BLOCK",
            context: {
              restaurantId,
              date: formData.date,
              time: formData.time,
              requested: totalGuests,
              available: a.effectiveAvailable,
            },
          });

          return;
        }
      }

      await saveReservation(desiredStatus);
    } catch (err: any) {
      console.error("Errore:", err);
      alert("Errore nel salvataggio della prenotazione");
      setLoading(false);

      void trackInteraction({
        userMessage: "MANAGE_SUBMIT_FAIL",
        context: {
          restaurantId: restaurantId ?? null,
          error: String(err?.message || err || "unknown"),
        },
      });
    }
  };

  const saveReservation = async (status: ReservationStatus) => {
    try {
      if (!restaurantId) {
        alert("restaurant_id mancante");
        setLoading(false);
        return;
      }

      const totalGuests =
        Number(formData.guests_adults) + Number(formData.guests_children);

      const dataToSave: any = {
        restaurant_id: restaurantId,
        name: formData.name,
        email: formData.email || null,
        phone: normPhone(formData.phone),
        date: formData.date,
        time: formData.time,
        guests_adults: formData.guests_adults,
        guests_children: formData.guests_children,
        pax: totalGuests,
        area: formData.area,
        status,
        special_requests: formData.special_requests,
        notes: formData.notes,
      };

      if (reservation?.id) {
  const authHeaders = await getAuthHeaders();

  const payload: any = {
    id: reservation.id,
    ...dataToSave,
    source: "admin_manage_update",
    meta: { updated_from: "AdminReservationManagePage" },
  };

  const res = await fetch("/api/reservations/update", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...authHeaders,
    },
    body: JSON.stringify(payload),
  });

  const json = await res.json().catch(() => ({}) as any);
  if (!res.ok) {
    throw new Error(
      json?.error || json?.message || "Errore aggiornamento prenotazione",
    );
  }

  const updatedDb = (json?.reservation || null) as ReservationDB | null;
  const updated = updatedDb ? normalizeReservation(updatedDb) : null;

  alert("✅ Prenotazione aggiornata!");

  setLoading(false);
  void fetchBookedData();
  onSaved(updated || undefined);

  void trackInteraction({
    userMessage: "MANAGE_UPDATE_OK",
    context: {
      restaurantId,
      id: reservation.id,
      date: updated?.date || formData.date,
      time: updated?.time || formData.time,
      status: updated?.status || status,
      pax: updated?.pax || totalGuests,
    },
  });

  return;
}

      const authHeaders = await getAuthHeaders();

      const payload: any = {
        ...dataToSave,
        source: "admin_manage",
        meta: { created_from: "AdminReservationManagePage" },
        send_whatsapp: status === "confirmed",
      };

      const res = await fetch("/api/reservations/create", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          ...authHeaders,
        },
        body: JSON.stringify(payload),
      });

      const json = await res.json().catch(() => ({}) as any);
      if (!res.ok) {
        throw new Error(
          json?.error || json?.message || "Errore creazione prenotazione",
        );
      }

      const createdDb = (json?.reservation || null) as ReservationDB | null;
      const created = createdDb ? normalizeReservation(createdDb) : null;

      const statusMsg: Record<string, string> = {
        confirmed: "Prenotazione confermata!",
        pending: "Prenotazione in sospeso",
        waiting_list: "Aggiunto alla lista d'attesa!",
        completed: "Prenotazione completata",
        cancelled: "Prenotazione cancellata",
      };
      alert(statusMsg[status] || "Prenotazione creata!");

      // Reset form (mantieni la data prefill: comodissimo dal calendario)
      const keepDate = prefill?.date || new Date().toISOString().split("T")[0];

      setFormData({
        name: "",
        email: "",
        phone: "",
        date: keepDate,
        time: prefill?.time || "",
        guests_adults: 1,
        guests_children: 0,
        area: areas.length > 0 ? areas[0].id : "",
        status: prefill?.status || "confirmed",
        special_requests: "",
        notes: "",
      });

      setLoading(false);
      void fetchBookedData();
      onSaved(created || undefined);

      void trackInteraction({
        userMessage: "MANAGE_CREATE_OK",
        context: {
          restaurantId,
          created: created
            ? { id: created.id, date: created.date, time: created.time, status: created.status, pax: created.pax }
            : null,
        },
      });
    } catch (err: any) {
      console.error("Errore salvataggio:", err);
      alert("Errore nel salvataggio della prenotazione");
      setLoading(false);

      void trackInteraction({
        userMessage: "MANAGE_SAVE_FAIL",
        context: {
          restaurantId: restaurantId ?? null,
          isEdit: Boolean(reservation?.id),
          error: String(err?.message || err || "unknown"),
        },
      });
    }
  };

  const totalGuests =
    Number(formData.guests_adults) + Number(formData.guests_children);
  const dateObj = new Date(formData.date);
  const dayLabel = getDayOfWeekLabel(dateObj.getDay());

  const timeOptions = useMemo(() => {
    const all = timeSlots
      .map((slot) => hhmm(slot.start_time))
      .filter(Boolean);

    // se sto editando e l'orario non è negli slot del giorno, lo aggiungo per non "perderlo" nel select
    const tEdit = hhmm(formData.time);
    if (tEdit && !all.includes(tEdit)) all.push(tEdit);

    const uniq = Array.from(new Set(all)).sort((a, b) => a.localeCompare(b));

    // snapshot locale (usa davvero le deps richieste)
    const globalCap = Number(restaurantSettings.global_capacity || 0) || 0;
    const globalEffectiveCap = globalCap + OVERBOOKING_TOLERANCE;
    const globalAvailable = globalEffectiveCap - totalBookedGlobal;

    const availabilityFor = (timeHHMM: string) => {
      const time = hhmm(timeHHMM);
      const covering = timeSlots.filter((slot) => isTimeWithinSlot(time, slot));

      if (!covering.length) {
        return {
          time,
          effectiveCap: globalEffectiveCap,
          effectiveAvailable: globalAvailable,
        };
      }

      let bestAvail = globalAvailable;
      let bestCap = globalEffectiveCap;

      for (const slot of covering) {
        const s = hhmm(slot.start_time);
        const e = hhmm(slot.end_time);
        const key = `${s}-${e}`;

        const slotCapRaw = Number(slot.max_capacity || 0);
        const slotCap =
          (slotCapRaw > 0 ? slotCapRaw : globalCap) + OVERBOOKING_TOLERANCE;

        const bookedInSlot = bookedBySlotKey.get(key) || 0;
        const slotAvail = slotCap - bookedInSlot;

        const isMoreRestrictive =
          slotAvail < bestAvail ||
          (slotAvail === bestAvail && slotCap < bestCap);

        if (isMoreRestrictive) {
          bestAvail = slotAvail;
          bestCap = slotCap;
        }
      }

      // non superare vincolo globale
      if (
        globalAvailable < bestAvail ||
        (globalAvailable === bestAvail && globalEffectiveCap < bestCap)
      ) {
        bestAvail = globalAvailable;
        bestCap = globalEffectiveCap;
      }

      return {
        time,
        effectiveCap: bestCap,
        effectiveAvailable: bestAvail,
      };
    };

    return uniq.map((time) => {
      const a = availabilityFor(time);

      const slotForLabel = timeSlots.find((slot) =>
        hhmm(slot.start_time) === time,
      );

      const label =
        slotForLabel && parseTimeToMin(hhmm(slotForLabel.start_time)) < 18 * 60
          ? "Pranzo"
          : "Cena";

      const available = Number(a.effectiveAvailable) || 0;
      const cap = Number(a.effectiveCap) || 0;
      const booked = Math.max(0, cap - available);

      const isDisabled = available <= 0;

      const tl = trafficLight(available, cap);

      return {
        time,
        label,
        isDisabled,
        cap,
        booked,
        available,
        tl,
      };
    });
  }, [
    bookedBySlotKey,
    totalBookedGlobal,
    timeSlots,
    restaurantSettings.global_capacity,
    formData.time,
  ]);

  const selectedAvail = useMemo(() => {
    const t = hhmm(formData.time);
    if (!t) return null;
    const a = getAvailabilityForTime(t);
    const available = Number(a.effectiveAvailable) || 0;
    const cap = Number(a.effectiveCap) || 0;
    const booked = Math.max(0, cap - available);
    return { t, available, cap, booked, tl: trafficLight(available, cap) };
  }, [formData.time, getAvailabilityForTime]);

  return (
    <div className="bg-gradient-to-br from-neutral-900 to-neutral-950 border border-white/10 rounded-2xl shadow-2xl w-full">
      {/* Dialog Overbooking */}
      {overbookingDialog.isOpen && (
        <div className="fixed inset-0 flex items-center justify-center z-50">
          <div className="bg-gradient-to-br from-neutral-900 to-neutral-950 border border-red-500/30 rounded-2xl shadow-2xl max-w-sm w-full mx-4 p-6">
            <div className="flex items-center gap-3 mb-4">
              <AlertTriangle className="w-6 h-6 text-red-400" />
              <h3 className="text-xl font-bold text-white">
                Attenzione: Limite superato
              </h3>
            </div>

            <p className="text-sm text-neutral-300 mb-2">
              Disponibili (con tolleranza):{" "}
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
              Vuoi aggiungere {overbookingDialog.guestName} alla lista
              d&apos;attesa?
            </p>

            <div className="flex gap-3">
              <button
                onClick={() => {
                  setOverbookingDialog({ ...overbookingDialog, isOpen: false });
                  setLoading(false);
                }}
                className="flex-1 px-4 py-2 bg-neutral-800 hover:bg-neutral-700 text-neutral-200 rounded-lg transition-all font-medium"
              >
                Annulla
              </button>
              <button
                onClick={() => {
                  void trackInteraction({
                    userMessage: "MANAGE_OVERBOOKING_TO_WAITING_LIST",
                    context: {
                      restaurantId: restaurantId ?? null,
                      date: formData.date,
                      time: formData.time,
                      requested: overbookingDialog.requestedGuests,
                      available: overbookingDialog.availableSlots,
                    },
                  });

                  void saveReservation("waiting_list");
                  setOverbookingDialog({ ...overbookingDialog, isOpen: false });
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
            {reservation?.id ? "Modifica Prenotazione" : "Nuova Prenotazione"}
          </h2>
          <p className="text-xs text-neutral-400 mt-1">
            Semaforo capienza + posti disponibili. (Controllo overbooking solo
            per nuove confermate)
          </p>
        </div>
      </div>

      {/* Form */}
      <form
        onSubmit={handleSubmit}
        className="p-6 space-y-4 max-h-[70vh] overflow-y-auto"
      >
        {/* Warning slot */}
        {slotsWarning ? (
          <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-3 text-amber-200 text-xs">
            {slotsWarning}
          </div>
        ) : null}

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
              "date",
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
              "name",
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
                "guests_adults",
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
                "guests_children",
              )}`}
            />
          </div>
        </div>

        {/* Info Capienza */}
        <div className="bg-secondary-500/10 border border-secondary-500/30 px-4 py-3 rounded-lg">
          <p className="text-sm font-semibold text-secondary-300">
            Totale Persone:{" "}
            <span className="text-secondary-200 font-bold">{totalGuests}</span>
          </p>
          <p className="text-xs text-neutral-400 mt-1">
            Capienza globale: {restaurantSettings.global_capacity}+
            {OVERBOOKING_TOLERANCE} | Confermati oggi: {totalBookedGlobal}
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
              "time",
            )}`}
            style={{ colorScheme: "dark" }}
          >
            <option
              value=""
              style={{ backgroundColor: "#1a1a1a", color: "#fff" }}
            >
              -- Seleziona orario --
            </option>

            {timeOptions.map(
              ({ time, label, isDisabled, cap, booked, available, tl }) => (
                <option
                  key={time}
                  value={time}
                  disabled={isDisabled}
                  style={{ backgroundColor: "#1a1a1a", color: "#fff" }}
                >
                  {tl.emoji} {time} ({label}) • {available} disp • {booked}/
                  {cap} {isDisabled ? "❌" : ""}
                </option>
              ),
            )}
          </select>

          {selectedAvail ? (
            <div className="mt-2 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs text-neutral-200 flex items-center justify-between">
              <span>
                {selectedAvail.tl.emoji} <b>{selectedAvail.tl.label}</b> •
                Disponibili:{" "}
                <b className="text-white">{selectedAvail.available}</b>
              </span>
              <span className="text-neutral-400">
                {selectedAvail.booked}/{selectedAvail.cap}
              </span>
            </div>
          ) : null}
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
              "area",
            )}`}
            style={{ colorScheme: "dark" }}
          >
            <option
              value=""
              style={{ backgroundColor: "#1a1a1a", color: "#fff" }}
            >
              -- Seleziona area --
            </option>
            {areas.map((a) => (
              <option
                key={a.id}
                value={a.id}
                style={{ backgroundColor: "#1a1a1a", color: "#fff" }}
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
              "status",
            )}`}
            style={{ colorScheme: "dark" }}
          >
            <option
              value="pending"
              style={{ backgroundColor: "#1a1a1a", color: "#fff" }}
            >
              In Sospeso
            </option>
            <option
              value="confirmed"
              style={{ backgroundColor: "#1a1a1a", color: "#fff" }}
            >
              Confermata
            </option>
            <option
              value="completed"
              style={{ backgroundColor: "#1a1a1a", color: "#fff" }}
            >
              Completata
            </option>
            <option
              value="cancelled"
              style={{ backgroundColor: "#1a1a1a", color: "#fff" }}
            >
              Cancellata
            </option>
            <option
              value="waiting_list"
              style={{ backgroundColor: "#1a1a1a", color: "#fff" }}
            >
              Lista d'attesa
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
              "phone",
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
              "email",
            )}`}
            placeholder="mario@example.com"
          />
        </div>

        {/* Note Speciali */}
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
              "special_requests",
            )}`}
            placeholder="Es. Allergie, preferenze tavolo..."
          />
        </div>

        {/* Bottoni */}
        <div className="flex gap-3 pt-4 border-t border-white/10">
          <button
            type="button"
            onClick={() => {
              setFormData({
                name: "",
                email: "",
                phone: "",
                date: prefill?.date || new Date().toISOString().split("T")[0],
                time: prefill?.time || "",
                guests_adults: 1,
                guests_children: 0,
                area: areas.length > 0 ? areas[0].id : "",
                status: prefill?.status || "confirmed",
                special_requests: "",
                notes: "",
              });

              void trackInteraction({
                userMessage: "MANAGE_FORM_CLEAR",
                context: { restaurantId: restaurantId ?? null },
              });
            }}
            className="flex-1 px-4 py-3 bg-white/5 border border-white/10 hover:bg-white/10 text-neutral-200 rounded-lg transition-all font-semibold"
          >
            Pulisci
          </button>
          <button
            type="submit"
            disabled={loading || !formData.time || !formData.area || !restaurantId}
            className="flex-1 px-4 py-3 bg-gradient-to-r from-secondary-600 to-secondary-700 hover:from-secondary-700 hover:to-secondary-800 disabled:opacity-50 text-white rounded-lg transition-all font-semibold"
          >
            {loading ? "Salvataggio..." : reservation?.id ? "Aggiorna" : "Salva"}
          </button>
        </div>
      </form>
    </div>
  );
}
