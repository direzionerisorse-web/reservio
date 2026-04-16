"use client";

import { useState, useMemo, useEffect, useCallback, useRef } from "react";
import type React from "react";
import { useRouter } from "next/navigation";
import {
  Calendar as CalendarIcon,
  List,
  Table,
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
} from "lucide-react";
import {
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  addDays,
  subMonths,
  addMonths,
  format,
  isSameMonth,
} from "date-fns";
import { it } from "date-fns/locale";
import { RealtimePostgresChangesPayload } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabaseClient";
import { useRestaurantStore } from "@/lib/store";

type ReservationStatus =
  | "pending"
  | "confirmed"
  | "completed"
  | "cancelled"
  | "waiting_list";

/** -----------------------------
 *  DB RAW: può contenere null
 *  ----------------------------- */
type ReservationDB = {
  id: string;
  restaurant_id?: string | null;
  name: string | null;
  email?: string | null;
  phone: string | null;
  date: string | null;
  time: string | null;

  pax?: number | null;
  guests_adults?: number | null;
  guests_children?: number | null;
  adults?: number | null;
  children?: number | null;

  area_id?: string | null;
  area?: string | null;

  status?: ReservationStatus | null;
  special_requests?: string | null;
  notes?: string | null;

  [key: string]: any;
};

type AreaDB = {
  id: string;
  name: string | null;
  restaurant_id?: string | null;
  capacity?: number | null;
  max_pax?: number | null;
  max_capacity?: number | null;
  pax_limit?: number | null;
  seats?: number | null;
  covers?: number | null;
  coperti?: number | null;
  [key: string]: any;
};

/** -----------------------------
 *  UI: no null (build-safe)
 *  ----------------------------- */
type ReservationUI = {
  id: string;
  restaurant_id?: string | null;
  name: string;
  email?: string;
  phone: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM
  pax: number;
  guests_adults?: number;
  guests_children?: number;
  area?: string; // areaKey: prefer area_id, fallback legacy area
  status: ReservationStatus;
  special_requests?: string;
  notes?: string;
};

type AreaUI = {
  id: string;
  name: string;
  restaurant_id?: string | null;
  capacity?: number | null;
};

type AreaDaySummary = {
  areaKey: string;
  areaLabel: string;
  reservationCount: number;
  totalPax: number;
  capacity: number | null;
  occupancyPct: number | null;
  occupancyLabel: string;
  tone: CapacityTone;
};

type CapacityTone =
  | "neutral"
  | "green"
  | "yellow"
  | "orange"
  | "red"
  | "overbooking";

type CapacitySummary = {
  totalReservations: number;
  totalPax: number;
  totalCapacity: number | null;
  occupancyPct: number | null;
  occupancyLabel: string;
  tone: CapacityTone;
  isOverbooking: boolean;
  areaSummaries: AreaDaySummary[];
};

interface TabDef {
  key: "month" | "week" | "list";
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface MonthViewProps {
  current: Date;
  setCurrent: React.Dispatch<React.SetStateAction<Date>>;
  reservationsByDay: Record<string, ReservationUI[]>;
  onSelectDate: (dateIso: string) => void;
  loading: boolean;
  selectedDate: string | null;
  areaNameMap: Map<string, string>;
  areaCapacityMap: Map<string, number | null>;
  restaurantCapacity: number | null;
}

interface WeekViewProps {
  current: Date;
  setCurrent: React.Dispatch<React.SetStateAction<Date>>;
  reservations: ReservationUI[];
  router: ReturnType<typeof useRouter>;
  areaNameMap: Map<string, string>;
}

interface ListViewProps {
  reservations: ReservationUI[];
  router: ReturnType<typeof useRouter>;
  areaNameMap: Map<string, string>;
}

const TABS: TabDef[] = [
  { key: "month", label: "Mese", icon: CalendarIcon },
  { key: "week", label: "Settimana", icon: Table },
  { key: "list", label: "Lista", icon: List },
];

const slotTimes = Array.from({ length: 24 * 4 }, (_, i) => {
  const h = Math.floor(i / 4);
  const m = (i % 4) * 15;
  return `${h.toString().padStart(2, "0")}:${m === 0 ? "00" : m}`;
});

const statusColor: Record<ReservationStatus, string> = {
  confirmed: "bg-green-600 text-white",
  pending: "bg-yellow-400 text-black",
  completed: "bg-blue-500 text-white",
  cancelled: "bg-red-500 text-white",
  waiting_list: "bg-orange-500 text-white",
};

const capacityToneStyles: Record<CapacityTone, string> = {
  neutral: "border-white/10 bg-white/5 text-white",
  green: "border-emerald-500/30 bg-emerald-500/15 text-emerald-100",
  yellow: "border-yellow-500/30 bg-yellow-500/15 text-yellow-100",
  orange: "border-orange-500/30 bg-orange-500/15 text-orange-100",
  red: "border-rose-500/30 bg-rose-500/15 text-rose-100",
  overbooking:
    "border-red-500/50 bg-red-500/20 text-red-100 shadow-[0_0_0_1px_rgba(239,68,68,0.35)] animate-pulse",
};

const capacityBadgeStyles: Record<CapacityTone, string> = {
  neutral: "bg-white/10 text-slate-200 border border-white/10",
  green: "bg-emerald-500/20 text-emerald-100 border border-emerald-500/30",
  yellow: "bg-yellow-500/20 text-yellow-100 border border-yellow-500/30",
  orange: "bg-orange-500/20 text-orange-100 border border-orange-500/30",
  red: "bg-rose-500/20 text-rose-100 border border-rose-500/30",
  overbooking:
    "bg-red-500/25 text-red-100 border border-red-500/40 animate-pulse",
};

// --- Anti-timezone per date tipo "YYYY-MM-DD"
function parseIsoDateAsLocal(iso: string) {
  const s = String(iso || "").trim();
  if (!s) return new Date();
  if (s.includes("T")) return new Date(s);
  return new Date(`${s}T00:00:00`);
}

function formatItalian(dt: Date): string {
  return format(dt, "d MMMM yyyy", { locale: it });
}
function formatItalianIso(iso: string): string {
  return formatItalian(parseIsoDateAsLocal(iso));
}

function getRestaurantIdFromStore(store: any): string | null {
  const cands = [
    store?.restaurantId,
    store?.restaurant_id,
    store?.selectedRestaurantId,
    store?.currentRestaurantId,
    store?.restaurant?.id,
  ];
  const found = cands.find((v) => typeof v === "string" && v.trim());
  return found ? String(found).trim() : null;
}

function getRestaurantCapacityFromStore(store: any): number | null {
  const cands = [
    store?.restaurant?.capacity,
    store?.restaurant?.max_pax,
    store?.restaurant?.max_capacity,
    store?.restaurant?.pax_limit,
    store?.restaurant?.covers,
    store?.restaurant?.coperti,
    store?.capacity,
    store?.max_pax,
    store?.max_capacity,
    store?.pax_limit,
  ];

  for (const v of cands) {
    const n = safeInt(v, -1);
    if (n > 0) return n;
  }
  return null;
}

function qs(params: Record<string, string | undefined | null>) {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null) continue;
    const s = String(v).trim();
    if (!s) continue;
    sp.set(k, s);
  }
  const out = sp.toString();
  return out ? `?${out}` : "";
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

function hhmm(v: any): string {
  const s = String(v ?? "").trim();
  if (!s) return "";
  if (/^\d{2}:\d{2}/.test(s)) return s.slice(0, 5);
  const m = s.match(/^(\d{1,2})(?::?(\d{2}))?/);
  if (!m) return s.slice(0, 5);
  const h = String(Number(m[1] || 0)).padStart(2, "0");
  const mi = String(Number(m[2] || 0)).padStart(2, "0");
  return `${h}:${mi}`;
}

function computePax(r: ReservationDB): number {
  const pax = safeInt(r.pax, -1);
  if (pax > 0) return pax;

  const a = safeInt(r.guests_adults ?? r.adults, 0);
  const c = safeInt(r.guests_children ?? r.children, 0);
  const sum = a + c;
  return sum > 0 ? sum : 0;
}

function getAreaCapacity(a: AreaDB): number | null {
  const cands = [
    a.capacity,
    a.max_pax,
    a.max_capacity,
    a.pax_limit,
    a.seats,
    a.covers,
    a.coperti,
    a?.maxSeats,
    a?.maxCovers,
  ];
  for (const v of cands) {
    const n = safeInt(v, -1);
    if (n > 0) return n;
  }
  return null;
}

function normalizeReservation(r: ReservationDB): ReservationUI {
  const adults = r.guests_adults ?? r.adults;
  const children = r.guests_children ?? r.children;

  const areaKey = safeText(r.area_id ?? r.area);

  return {
    id: String(r.id),
    restaurant_id: r.restaurant_id ?? null,
    name: String(r.name ?? "").trim() || "—",
    email: safeText(r.email),
    phone: String(r.phone ?? "").trim(),
    date: String(r.date ?? "").trim(),
    time: hhmm(r.time),
    pax: computePax(r),
    guests_adults:
      adults === null || adults === undefined ? undefined : safeInt(adults, 0),
    guests_children:
      children === null || children === undefined
        ? undefined
        : safeInt(children, 0),
    area: areaKey,
    status: (r.status ?? "confirmed") as ReservationStatus,
    special_requests: safeText(r.special_requests),
    notes: safeText(r.notes),
  };
}

function normalizeArea(a: AreaDB): AreaUI {
  return {
    id: String(a.id),
    name: String(a.name ?? "").trim() || "—",
    restaurant_id: a.restaurant_id ?? null,
    capacity: getAreaCapacity(a),
  };
}

function mergeReservationUI(
  prev: ReservationUI,
  patch: ReservationUI,
): ReservationUI {
  return {
    ...prev,
    ...patch,
    // campi chiave sempre puliti
    name: patch.name || prev.name,
    phone: patch.phone || prev.phone,
    date: patch.date || prev.date,
    time: patch.time || prev.time,
    pax: Number.isFinite(patch.pax) ? patch.pax : prev.pax,
    status: (patch.status || prev.status) as ReservationStatus,
  };
}

function buildOccupancyMetrics(
  totalPax: number,
  totalCapacity: number | null,
): Pick<
  CapacitySummary,
  "occupancyPct" | "occupancyLabel" | "tone" | "isOverbooking"
> {
  if (!totalCapacity || totalCapacity <= 0) {
    return {
      occupancyPct: null,
      occupancyLabel: "Capienza non disponibile",
      tone: "neutral",
      isOverbooking: false,
    };
  }

  const rawPct = (totalPax / totalCapacity) * 100;
  const roundedPct = Math.round(rawPct);
  const isOverbooking = totalPax > totalCapacity;

  if (isOverbooking) {
    return {
      occupancyPct: roundedPct,
      occupancyLabel: `Overbooking ${roundedPct}%`,
      tone: "overbooking",
      isOverbooking: true,
    };
  }

  if (roundedPct <= 59) {
    return {
      occupancyPct: roundedPct,
      occupancyLabel: `Capienza ${roundedPct}%`,
      tone: "green",
      isOverbooking: false,
    };
  }

  if (roundedPct <= 79) {
    return {
      occupancyPct: roundedPct,
      occupancyLabel: `Capienza ${roundedPct}%`,
      tone: "yellow",
      isOverbooking: false,
    };
  }

  if (roundedPct <= 90) {
    return {
      occupancyPct: roundedPct,
      occupancyLabel: `Capienza ${roundedPct}%`,
      tone: "orange",
      isOverbooking: false,
    };
  }

  return {
    occupancyPct: roundedPct,
    occupancyLabel: `Capienza ${roundedPct}%`,
    tone: "red",
    isOverbooking: false,
  };
}

function buildDaySummary(
  dayReservations: ReservationUI[],
  areaNameMap: Map<string, string>,
  areaCapacityMap: Map<string, number | null>,
  restaurantCapacity: number | null,
): CapacitySummary {
  const totalReservations = dayReservations.length;
  const totalPax = dayReservations.reduce(
    (sum, res) => sum + safeInt(res.pax, 0),
    0,
  );

  const grouped = new Map<
    string,
    {
      areaLabel: string;
      reservationCount: number;
      totalPax: number;
      capacity: number | null;
    }
  >();

  for (const res of dayReservations) {
    const areaKey = safeText(res.area) || "__senza_area__";
    const areaLabel =
      areaKey === "__senza_area__"
        ? "Area non assegnata"
        : areaNameMap.get(areaKey) || areaKey;

    const prev = grouped.get(areaKey) || {
      areaLabel,
      reservationCount: 0,
      totalPax: 0,
      capacity:
        areaKey === "__senza_area__" ? null : (areaCapacityMap.get(areaKey) ?? null),
    };

    prev.reservationCount += 1;
    prev.totalPax += safeInt(res.pax, 0);
    grouped.set(areaKey, prev);
  }

  const areaSummaries: AreaDaySummary[] = Array.from(grouped.entries())
    .map(([areaKey, item]) => {
      const metrics = buildOccupancyMetrics(item.totalPax, item.capacity);
      return {
        areaKey,
        areaLabel: item.areaLabel,
        reservationCount: item.reservationCount,
        totalPax: item.totalPax,
        capacity: item.capacity,
        occupancyPct: metrics.occupancyPct,
        occupancyLabel: metrics.occupancyLabel,
        tone: metrics.tone,
      };
    })
    .sort((a, b) => {
      if (b.totalPax !== a.totalPax) return b.totalPax - a.totalPax;
      return a.areaLabel.localeCompare(b.areaLabel, "it");
    });

  const knownAreaCapacities = areaSummaries
    .map((a) => a.capacity)
    .filter((v): v is number => typeof v === "number" && v > 0);

  const uniqueKnownCapacityCount = knownAreaCapacities.length;
  const allAssignedAreasHaveKnownCapacity =
    areaSummaries.length > 0 &&
    areaSummaries.every((a) => a.areaKey === "__senza_area__" || !!a.capacity);

  let totalCapacity: number | null = null;

  if (areaSummaries.length > 0 && allAssignedAreasHaveKnownCapacity) {
    totalCapacity = knownAreaCapacities.reduce((sum, n) => sum + n, 0);
  } else if (restaurantCapacity && restaurantCapacity > 0) {
    totalCapacity = restaurantCapacity;
  } else if (uniqueKnownCapacityCount > 0) {
    totalCapacity = knownAreaCapacities.reduce((sum, n) => sum + n, 0);
  }

  const metrics = buildOccupancyMetrics(totalPax, totalCapacity);

  return {
    totalReservations,
    totalPax,
    totalCapacity,
    occupancyPct: metrics.occupancyPct,
    occupancyLabel: metrics.occupancyLabel,
    tone: metrics.tone,
    isOverbooking: metrics.isOverbooking,
    areaSummaries,
  };
}

/** ---------------------------------------------
 *  2050 telemetry: best-effort, zero impatto UI
 *  --------------------------------------------- */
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

export default function CalendarPage() {
  const router = useRouter();
  const store = useRestaurantStore();
  const restaurantId = useMemo(() => getRestaurantIdFromStore(store), [store]);
  const restaurantCapacity = useMemo(
    () => getRestaurantCapacityFromStore(store),
    [store],
  );

  const [tab, setTab] = useState<"month" | "week" | "list">("month");
  const [current, setCurrent] = useState<Date>(new Date());
  const [reservations, setReservations] = useState<ReservationUI[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [dayReservations, setDayReservations] = useState<ReservationUI[]>([]);

  // ✅ mappa area_id -> nome area
  const [areaNameMap, setAreaNameMap] = useState<Map<string, string>>(
    new Map(),
  );
  const [areaCapacityMap, setAreaCapacityMap] = useState<Map<string, number | null>>(
    new Map(),
  );

  const selectedDaySummary = useMemo(
    () =>
      buildDaySummary(
        dayReservations,
        areaNameMap,
        areaCapacityMap,
        restaurantCapacity,
      ),
    [dayReservations, areaNameMap, areaCapacityMap, restaurantCapacity],
  );

  // per evitare fetch doppioni su selectDate durante realtime
  const lastDayFetchRef = useRef<{ date: string; at: number } | null>(null);

  // hardening: evita setState dopo unmount / cambio restaurant
  const aliveRef = useRef(true);
  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
    };
  }, []);

  const dateFrom = useMemo(
    () => format(startOfMonth(current), "yyyy-MM-dd"),
    [current],
  );
  const dateTo = useMemo(
    () => format(endOfMonth(current), "yyyy-MM-dd"),
    [current],
  );

  const fetchMonthReservations = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      if (!restaurantId) {
        if (!aliveRef.current) return;
        setReservations([]);
        setDayReservations([]);
        setAreaNameMap(new Map());
        setAreaCapacityMap(new Map());
        setError("restaurant_id mancante: seleziona un ristorante");
        return;
      }

      const { data, error: supabaseError } = await supabase
        .from("reservations")
        .select("*")
        .eq("restaurant_id", restaurantId)
        .gte("date", dateFrom)
        .lte("date", dateTo)
        .order("date", { ascending: true })
        .order("time", { ascending: true });

      if (supabaseError) {
        if (!aliveRef.current) return;
        setError(`Errore caricamento: ${supabaseError.message}`);
        throw supabaseError;
      }

      const rows = ((data || []) as ReservationDB[]).map(normalizeReservation);
      if (!aliveRef.current) return;
      setReservations(rows);
      setError(null);

      void trackInteraction({
        userMessage: "CALENDAR_MONTH_FETCH_OK",
        context: {
          restaurantId,
          dateFrom,
          dateTo,
          count: rows.length,
        },
      });
    } catch (err: any) {
      console.error("❌ Errore fetch prenotazioni:", err);
      if (!aliveRef.current) return;
      setError(err?.message || "Errore sconosciuto");
      setReservations([]);

      void trackInteraction({
        userMessage: "CALENDAR_MONTH_FETCH_FAIL",
        context: {
          restaurantId: restaurantId ?? null,
          dateFrom,
          dateTo,
          error: String(err?.message || err || "unknown"),
        },
      });
    } finally {
      if (!aliveRef.current) return;
      setLoading(false);
    }
  }, [restaurantId, dateFrom, dateTo]);

  // FETCH MESE - MULTI TENANT
  useEffect(() => {
    fetchMonthReservations();
  }, [fetchMonthReservations]);

  const fetchAreas = useCallback(
    async (opts?: { seedAreaIds?: string[] }) => {
      try {
        if (!restaurantId) {
          if (!aliveRef.current) return;
          setAreaNameMap(new Map());
          setAreaCapacityMap(new Map());
          return;
        }

        const r1 = await supabase
          .from("restaurant_areas")
          .select("*")
          .eq("restaurant_id", restaurantId)
          .order("name");

        let list: AreaDB[] = !r1.error ? ((r1.data || []) as AreaDB[]) : [];

        // se tenant-first torna 0 righe ma senza errore, prova seed sugli id presenti
        if (!r1.error && list.length === 0) {
          const ids =
            opts?.seedAreaIds && opts.seedAreaIds.length
              ? Array.from(new Set(opts.seedAreaIds.filter(Boolean)))
              : [];

          if (ids.length > 0) {
            const r2 = await supabase
              .from("restaurant_areas")
              .select("*")
              .in("id", ids);

            if (!r2.error) list = ((r2.data || []) as AreaDB[]) || [];
          }
        }

        // fallback legacy (ultima spiaggia)
        if (r1.error) {
          const r3 = await supabase
            .from("restaurant_areas")
            .select("*")
            .order("name");
          if (!r3.error) list = ((r3.data || []) as AreaDB[]) || [];
        }

        const ui = list.map(normalizeArea);
        const nameMap = new Map<string, string>();
        const capMap = new Map<string, number | null>();

        ui.forEach((a) => {
          nameMap.set(a.id, a.name);
          capMap.set(a.id, a.capacity ?? null);
        });

        if (!aliveRef.current) return;
        setAreaNameMap(nameMap);
        setAreaCapacityMap(capMap);
      } catch (err) {
        console.error("❌ Errore fetch aree:", err);
        if (!aliveRef.current) return;
        setAreaNameMap(new Map());
        setAreaCapacityMap(new Map());
      }
    },
    [restaurantId],
  );

  // ✅ FETCH NOMI AREE (tenant-first, poi seed sugli id presenti nelle prenotazioni mese)
  useEffect(() => {
    // seed robusto: usa sia area_id (nuovo) che area (legacy)
    const seedIds = Array.from(
      new Set(
        reservations
          .map((r) => (r.area ? String(r.area) : ""))
          .filter(Boolean),
      ),
    );
    fetchAreas({ seedAreaIds: seedIds });
  }, [fetchAreas, reservations]);

  // MAPPA giorno -> prenotazioni
  const reservationsByDay = useMemo(() => {
    const map: Record<string, ReservationUI[]> = {};
    for (const res of reservations) {
      const d = res.date;
      if (!d) continue;
      if (!map[d]) map[d] = [];
      map[d].push(res);
    }
    return map;
  }, [reservations]);

  // CLICK SU GIORNO - MULTI TENANT (fetch day: utile se vuoi dati sempre freschi)
  const handleSelectDate = useCallback(
    async (dateIso: string) => {
      setSelectedDate(dateIso);

      // UX hardening: mostra subito ciò che già hai dal mese (così non “vuota”)
      const fallback = reservationsByDay[dateIso] || [];
      setDayReservations(fallback);

      void trackInteraction({
        userMessage: "CALENDAR_SELECT_DATE",
        context: {
          restaurantId: restaurantId ?? null,
          dateIso,
          fallbackCount: fallback.length,
        },
      });

      try {
        if (!restaurantId) {
          if (!aliveRef.current) return;
          setDayReservations([]);
          setError("restaurant_id mancante: seleziona un ristorante");
          return;
        }

        // anti-spam: se chiamato due volte di seguito a distanza microscopica
        const now = Date.now();
        if (
          lastDayFetchRef.current &&
          lastDayFetchRef.current.date === dateIso &&
          now - lastDayFetchRef.current.at < 300
        ) {
          return;
        }
        lastDayFetchRef.current = { date: dateIso, at: now };

        const { data, error: supabaseError } = await supabase
          .from("reservations")
          .select("*")
          .eq("restaurant_id", restaurantId)
          .eq("date", dateIso)
          .order("time", { ascending: true });

        if (supabaseError) {
          console.error("❌ Error loading day reservations:", supabaseError);
          void trackInteraction({
            userMessage: "CALENDAR_DAY_FETCH_FAIL",
            context: {
              restaurantId,
              dateIso,
              error: String(supabaseError.message || "unknown"),
            },
          });
          if (!aliveRef.current) return;
          // mantieni fallback già mostrato
          return;
        }

        const rows = ((data || []) as ReservationDB[]).map(normalizeReservation);
        if (!aliveRef.current) return;
        setDayReservations(rows);

        void trackInteraction({
          userMessage: "CALENDAR_DAY_FETCH_OK",
          context: {
            restaurantId,
            dateIso,
            count: rows.length,
          },
        });
      } catch (err) {
        console.error("❌ Errore caricamento prenotazioni del giorno:", err);
        void trackInteraction({
          userMessage: "CALENDAR_DAY_FETCH_FAIL",
          context: {
            restaurantId: restaurantId ?? null,
            dateIso,
            error: String((err as any)?.message || err || "unknown"),
          },
        });
        if (!aliveRef.current) return;
        // mantieni fallback già mostrato
      }
    },
    [restaurantId, reservationsByDay],
  );

  // ✅ Porta SEMPRE al Manage (unico form)
  const goManageNew = (dateIso?: string | null, time?: string | null) => {
    void trackInteraction({
      userMessage: "CALENDAR_OPEN_MANAGE_NEW",
      context: {
        restaurantId: restaurantId ?? null,
        dateIso: dateIso ?? null,
        time: time ?? null,
      },
    });

    router.push(
      `/admin/reservations/manage${qs({
        date: dateIso || undefined,
        time: time || undefined,
        status: "confirmed",
        new: "1",
      })}`,
    );
  };

  const goManageList = (dateIso?: string | null, time?: string | null) => {
    void trackInteraction({
      userMessage: "CALENDAR_OPEN_MANAGE_LIST",
      context: {
        restaurantId: restaurantId ?? null,
        dateIso: dateIso ?? null,
        time: time ?? null,
      },
    });

    router.push(
      `/admin/reservations/manage${qs({
        date: dateIso || undefined,
        time: time || undefined,
        status: "confirmed",
      })}`,
    );
  };

  const goManageEdit = (id: string) => {
    void trackInteraction({
      userMessage: "CALENDAR_OPEN_MANAGE_EDIT",
      context: { restaurantId: restaurantId ?? null, reservationId: id },
    });

    router.push(`/admin/reservations/manage${qs({ id })}`);
  };

  const handleDeleteReservation = async (id: string) => {
    if (!window.confirm("Vuoi davvero eliminare questa prenotazione?")) return;

    if (!restaurantId) {
      alert("restaurant_id mancante");
      return;
    }

    void trackInteraction({
      userMessage: "CALENDAR_DELETE_ATTEMPT",
      context: {
        restaurantId,
        reservationId: id,
        selectedDate: selectedDate ?? null,
        tab,
      },
    });

    const { error: supabaseError } = await supabase
      .from("reservations")
      .delete()
      .eq("id", id)
      .eq("restaurant_id", restaurantId);

    if (supabaseError) {
      console.error("❌ Errore eliminazione prenotazione:", supabaseError);
      alert("Errore durante l'eliminazione");

      void trackInteraction({
        userMessage: "CALENDAR_DELETE_FAIL",
        context: {
          restaurantId,
          reservationId: id,
          error: String(supabaseError.message || "unknown"),
        },
      });

      return;
    }

    setReservations((prev) => prev.filter((r) => r.id !== id));
    setDayReservations((prev) => prev.filter((r) => r.id !== id));

    void trackInteraction({
      userMessage: "CALENDAR_DELETE_OK",
      context: { restaurantId, reservationId: id },
    });
  };

  // REALTIME - MULTI TENANT (channel unico per restaurant)
  useEffect(() => {
    if (!restaurantId) return;

    const channel = supabase
      .channel(`calendar-realtime:${restaurantId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "reservations",
          filter: `restaurant_id=eq.${restaurantId}`,
        },
        (payload: RealtimePostgresChangesPayload<ReservationDB>) => {
          const newRow = (payload.new || null) as ReservationDB | null;
          const oldRow = (payload.old || null) as ReservationDB | null;

          const newUI = newRow ? normalizeReservation(newRow) : null;
          const oldUI = oldRow ? normalizeReservation(oldRow) : null;

          setReservations((prev) => {
            let next = [...prev];

            if (
              payload.eventType === "INSERT" ||
              payload.eventType === "UPDATE"
            ) {
              if (!newUI) return prev;
              const idx = next.findIndex((r) => r.id === newUI.id);
              if (idx >= 0) next[idx] = mergeReservationUI(next[idx], newUI);
              else next.push(newUI);
            }

            if (payload.eventType === "DELETE") {
              if (!oldUI) return prev;
              next = next.filter((r) => r.id !== oldUI.id);
            }

            next.sort((a, b) =>
              a.date !== b.date
                ? a.date > b.date
                  ? 1
                  : -1
                : a.time.localeCompare(b.time),
            );
            return next;
          });

          setDayReservations((prev) => {
            if (!selectedDate) return prev;

            const dateOfRow =
              payload.eventType === "DELETE" ? oldUI?.date : newUI?.date;

            if (!dateOfRow || dateOfRow !== selectedDate) return prev;

            let next = [...prev];

            if (
              payload.eventType === "INSERT" ||
              payload.eventType === "UPDATE"
            ) {
              if (!newUI) return prev;
              const idx = next.findIndex((r) => r.id === newUI.id);
              if (idx >= 0) next[idx] = mergeReservationUI(next[idx], newUI);
              else next.push(newUI);
            }

            if (payload.eventType === "DELETE") {
              if (!oldUI) return prev;
              next = next.filter((r) => r.id !== oldUI.id);
            }

            next.sort((a, b) => a.time.localeCompare(b.time));
            return next;
          });
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [selectedDate, restaurantId]);

  // Telemetry tab change (2050 “occhi” su navigazione)
  const handleTabChange = (next: "month" | "week" | "list") => {
    setTab(next);
    void trackInteraction({
      userMessage: "CALENDAR_TAB_CHANGE",
      context: {
        restaurantId: restaurantId ?? null,
        tabFrom: tab,
        tabTo: next,
        selectedDate: selectedDate ?? null,
        month: format(startOfMonth(current), "yyyy-MM"),
      },
    });
  };

  return (
    <div className="max-w-7xl mx-auto p-6 pb-12 space-y-6">
      <div className="flex items-center gap-4 mb-4">
        <h1 className="text-4xl font-bold bg-gradient-to-r from-primary-400 via-secondary-400 to-primary-400 bg-clip-text text-transparent">
          Calendario Prenotazioni
        </h1>
        <div className="ml-auto flex gap-2">
          {TABS.map((tabdef) => (
            <button
              key={tabdef.key}
              onClick={() => handleTabChange(tabdef.key)}
              className={`px-3 py-2 rounded-lg flex items-center gap-2 font-semibold transition border ${
                tab === tabdef.key
                  ? "bg-primary-600 text-white border-primary-400"
                  : "bg-white/10 text-primary-400 border-primary-700 hover:bg-primary-700/20"
              }`}
            >
              <tabdef.icon className="w-5 h-5" />
              <span className="hidden md:inline">{tabdef.label}</span>
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="bg-red-500/20 border border-red-500 rounded-lg p-3 text-red-200 text-sm">
          <strong>Errore:</strong> {error}
          <button
            onClick={() => window.location.reload()}
            className="ml-3 underline hover:text-red-100"
          >
            Ricarica pagina
          </button>
        </div>
      )}

      {tab === "month" && (
        <div className="grid grid-cols-1 lg:grid-cols-[2fr,1fr] gap-4">
          <div className="shadow-md bg-white/5 p-4 rounded-2xl min-h-[500px]">
            <MonthView
              current={current}
              setCurrent={setCurrent}
              reservationsByDay={reservationsByDay}
              onSelectDate={handleSelectDate}
              loading={loading}
              selectedDate={selectedDate}
              areaNameMap={areaNameMap}
              areaCapacityMap={areaCapacityMap}
              restaurantCapacity={restaurantCapacity}
            />
          </div>

          <div className="shadow-md bg-white/5 p-4 rounded-2xl min-h-[300px] flex flex-col">
            <div className="flex items-center justify-between mb-3 gap-3">
              <h2 className="text-lg font-bold text-white">
                {selectedDate
                  ? `Prenotazioni ${formatItalianIso(selectedDate)}`
                  : "Seleziona un giorno"}
              </h2>
              <button
                type="button"
                onClick={() => goManageNew(selectedDate, null)}
                disabled={!selectedDate}
                className={`px-3 py-1.5 rounded-lg text-sm font-semibold transition ${
                  selectedDate
                    ? "bg-primary-600 text-white hover:bg-primary-700"
                    : "bg-white/10 text-slate-400 cursor-not-allowed"
                }`}
              >
                + Nuova prenotazione
              </button>
            </div>

            {!selectedDate ? (
              <p className="text-sm text-neutral-400">
                Clicca su un giorno nel calendario per vedere o creare le
                prenotazioni.
              </p>
            ) : dayReservations.length === 0 ? (
              <div className="text-sm text-neutral-400 space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-xl border border-white/10 bg-white/5 px-3 py-3">
                    <p className="text-[11px] uppercase tracking-wide text-neutral-400">
                      Prenotazioni
                    </p>
                    <p className="mt-1 text-2xl font-bold text-white">
                      {selectedDaySummary.totalReservations}
                    </p>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-white/5 px-3 py-3">
                    <p className="text-[11px] uppercase tracking-wide text-neutral-400">
                      Pax totali
                    </p>
                    <p className="mt-1 text-2xl font-bold text-white">
                      {selectedDaySummary.totalPax}
                    </p>
                  </div>
                </div>

                <div
                  className={`rounded-xl border px-3 py-3 ${
                    capacityToneStyles[selectedDaySummary.tone]
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[11px] uppercase tracking-wide opacity-80">
                      Stato capienza
                    </p>
                    {selectedDaySummary.isOverbooking && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-red-500/25 border border-red-500/40 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-red-100 animate-pulse">
                        <AlertTriangle className="w-3 h-3" />
                        Overbooking
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-lg font-bold">
                    {selectedDaySummary.occupancyLabel}
                  </p>
                  {selectedDaySummary.totalCapacity ? (
                    <p className="text-xs opacity-80">
                      {selectedDaySummary.totalPax} pax su{" "}
                      {selectedDaySummary.totalCapacity} disponibili
                    </p>
                  ) : (
                    <p className="text-xs opacity-80">
                      Imposta la capienza del ristorante o delle aree per vedere
                      il semaforo completo.
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  <p>Nessuna prenotazione per questo giorno.</p>
                  <button
                    className="px-3 py-2 rounded-lg bg-white/10 hover:bg-white/15 border border-white/10 text-primary-300 font-semibold"
                    onClick={() => goManageNew(selectedDate, null)}
                  >
                    Apri “Manage” e crea
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-xl border border-white/10 bg-white/5 px-3 py-3">
                    <p className="text-[11px] uppercase tracking-wide text-neutral-400">
                      Prenotazioni
                    </p>
                    <p className="mt-1 text-2xl font-bold text-white">
                      {selectedDaySummary.totalReservations}
                    </p>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-white/5 px-3 py-3">
                    <p className="text-[11px] uppercase tracking-wide text-neutral-400">
                      Pax totali
                    </p>
                    <p className="mt-1 text-2xl font-bold text-white">
                      {selectedDaySummary.totalPax}
                    </p>
                  </div>
                </div>

                <div
                  className={`rounded-xl border px-3 py-3 ${
                    capacityToneStyles[selectedDaySummary.tone]
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-[11px] uppercase tracking-wide opacity-80">
                        Stato capienza
                      </p>
                      <p className="mt-1 text-lg font-bold">
                        {selectedDaySummary.occupancyLabel}
                      </p>
                    </div>
                    {selectedDaySummary.isOverbooking && (
                      <div className="inline-flex items-center gap-2 rounded-xl bg-red-500/25 border border-red-500/40 px-3 py-2 text-xs font-bold uppercase tracking-wide text-red-100 animate-pulse">
                        <AlertTriangle className="w-4 h-4" />
                        Overbooking
                      </div>
                    )}
                  </div>

                  {selectedDaySummary.totalCapacity ? (
                    <p className="mt-1 text-xs opacity-80">
                      {selectedDaySummary.totalPax} pax su{" "}
                      {selectedDaySummary.totalCapacity} disponibili
                    </p>
                  ) : (
                    <p className="mt-1 text-xs opacity-80">
                      Capienza non disponibile: per il semaforo preciso serve la
                      capienza del ristorante o delle singole aree.
                    </p>
                  )}
                </div>

                {selectedDaySummary.areaSummaries.length > 0 && (
                  <div className="rounded-xl border border-white/10 bg-white/5 px-3 py-3">
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <p className="text-[11px] uppercase tracking-wide text-neutral-400">
                        Aree coinvolte
                      </p>
                      <span className="text-xs text-neutral-400">
                        {selectedDaySummary.areaSummaries.length} aree
                      </span>
                    </div>

                    <div className="space-y-2">
                      {selectedDaySummary.areaSummaries.map((area) => (
                        <div
                          key={area.areaKey}
                          className="rounded-lg border border-white/10 bg-white/5 px-3 py-2"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-white truncate">
                                {area.areaLabel}
                              </p>
                              <p className="text-xs text-neutral-400">
                                {area.reservationCount}{" "}
                                {area.reservationCount === 1
                                  ? "prenotazione"
                                  : "prenotazioni"}{" "}
                                · {area.totalPax} pax
                              </p>
                            </div>

                            <span
                              className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                capacityBadgeStyles[area.tone]
                              }`}
                            >
                              {area.capacity
                                ? area.occupancyLabel
                                : "Capienza n/d"}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="space-y-2 overflow-y-auto max-h-[360px]">
                  {dayReservations.map((res) => {
                    const areaLabel = res.area
                      ? areaNameMap.get(res.area) || res.area
                      : "";
                    return (
                      <div
                        key={res.id}
                        className="flex items-center justify-between gap-2 rounded-lg bg-white/5 border border-white/10 px-3 py-2 text-sm"
                      >
                        <div className="min-w-0">
                          <button
                            type="button"
                            onClick={() => goManageList(res.date, res.time)}
                            className="text-left w-full"
                            title="Apri lista filtrata in Manage"
                          >
                            <p className="text-white font-semibold truncate">
                              {res.time} · {res.name}
                            </p>
                            <p className="text-xs text-neutral-400 truncate">
                              {res.pax} pax
                              {areaLabel ? ` · ${areaLabel}` : ""}
                              {res.phone ? ` · ${res.phone}` : ""}
                            </p>
                          </button>
                        </div>
                        <div className="flex items-center gap-1">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                              statusColor[res.status]
                            }`}
                          >
                            {res.status}
                          </span>
                          <button
                            type="button"
                            onClick={() => goManageEdit(res.id)}
                            className="px-2 py-0.5 rounded bg-white/10 text-xs text-primary-300 hover:bg-primary-600/40"
                          >
                            Modifica
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteReservation(res.id)}
                            className="px-2 py-0.5 rounded bg-white/10 text-xs text-rose-300 hover:bg-rose-600/40"
                          >
                            X
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === "week" && (
        <div className="shadow-md bg-white/5 p-4 rounded-2xl min-h-[500px]">
          <WeekView
            current={current}
            setCurrent={setCurrent}
            reservations={reservations}
            router={router}
            areaNameMap={areaNameMap}
          />
        </div>
      )}

      {tab === "list" && (
        <div className="shadow-md bg-white/5 p-4 rounded-2xl min-h-[500px]">
          <ListView
            reservations={reservations}
            router={router}
            areaNameMap={areaNameMap}
          />
        </div>
      )}
    </div>
  );
}

/* ---------------------- Month View ---------------------- */

function MonthView({
  current,
  setCurrent,
  reservationsByDay,
  onSelectDate,
  loading,
  selectedDate,
  areaNameMap,
  areaCapacityMap,
  restaurantCapacity,
}: MonthViewProps) {
  const monthStart = startOfMonth(current);
  const monthEnd = endOfMonth(current);
  const startDate = startOfWeek(monthStart, { weekStartsOn: 1 });
  const endDate = endOfWeek(monthEnd, { weekStartsOn: 1 });

  const days: Date[] = [];
  for (let d = new Date(startDate); d <= endDate; d = addDays(d, 1)) {
    days.push(new Date(d));
  }

  return (
    <div>
      <div className="flex justify-between items-center mb-4">
        <button
          onClick={() => setCurrent(subMonths(current, 1))}
          className="p-2 rounded-lg hover:bg-primary-700/10"
        >
          <ChevronLeft />
        </button>
        <span className="font-bold text-xl">
          {format(monthStart, "MMMM yyyy", { locale: it })}
        </span>
        <button
          onClick={() => setCurrent(addMonths(current, 1))}
          className="p-2 rounded-lg hover:bg-primary-700/10"
        >
          <ChevronRight />
        </button>
      </div>

      <div className="grid grid-cols-7 gap-2 text-center font-semibold mb-1 text-slate-500">
        {["Lun", "Mar", "Mer", "Gio", "Ven", "Sab", "Dom"].map((k) => (
          <div key={k}>{k}</div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-2">
        {days.map((day) => {
          const isCurrentMonth = isSameMonth(day, monthStart);
          const dateStr = format(day, "yyyy-MM-dd");
          const resToday = reservationsByDay[dateStr] || [];
          const hasRes = resToday.length > 0;
          const isSelected = selectedDate === dateStr;
          const daySummary = buildDaySummary(
            resToday,
            areaNameMap,
            areaCapacityMap,
            restaurantCapacity,
          );

          return (
            <button
              key={dateStr}
              onClick={() => onSelectDate(dateStr)}
              className={`rounded-lg h-28 flex flex-col p-1 transition border-2 relative ${
                isCurrentMonth
                  ? "bg-white/5 border-white/10"
                  : "bg-white/0 border-white/0 opacity-60"
              } ${hasRes ? "ring-2 ring-primary-400/40" : ""} ${
                isSelected ? "border-primary-500 ring-primary-500/60" : ""
              } ${
                daySummary.isOverbooking
                  ? "ring-2 ring-red-500/60 border-red-500/60"
                  : ""
              } hover:border-primary-600`}
              disabled={loading}
              title={
                hasRes
                  ? `Prenotazioni: ${resToday.length} · Pax: ${daySummary.totalPax}`
                  : "Nessuna prenotazione"
              }
            >
              <div className="flex items-start justify-between gap-1">
                <span className="text-xs font-bold text-primary-400">
                  {format(day, "d")}
                </span>

                {daySummary.isOverbooking ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-red-500/25 border border-red-500/40 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-red-100 animate-pulse">
                    <AlertTriangle className="w-3 h-3" />
                    Over
                  </span>
                ) : daySummary.occupancyPct !== null ? (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[9px] font-bold ${
                      capacityBadgeStyles[daySummary.tone]
                    }`}
                  >
                    {daySummary.occupancyPct}%
                  </span>
                ) : null}
              </div>

              <div className="mt-1 flex-1 grid gap-1 min-h-0">
                {resToday.slice(0, 2).map((res) => (
                  <span
                    key={res.id}
                    className={`truncate px-2 py-1 rounded-full text-xs font-semibold ${
                      statusColor[res.status]
                    }`}
                  >
                    {res.name} ({res.pax})
                  </span>
                ))}

                {hasRes && (
                  <span className="text-[10px] text-slate-300">
                    {resToday.length} pren. · {daySummary.totalPax} pax
                  </span>
                )}

                {resToday.length > 2 && (
                  <span className="text-xs text-primary-400">
                    +{resToday.length - 2} altro...
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ---------------------- Week View ---------------------- */

function WeekView({
  current,
  setCurrent,
  reservations,
  router,
  areaNameMap,
}: WeekViewProps) {
  const weekStart = startOfWeek(current, { weekStartsOn: 1 });
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));

  const slotMap: Record<string, Record<string, ReservationUI[]>> = {};
  for (const day of days) {
    const dateStr = format(day, "yyyy-MM-dd");
    slotMap[dateStr] = {};
    for (const time of slotTimes) slotMap[dateStr][time] = [];
  }

  for (const res of reservations) {
    if (slotMap[res.date]?.[res.time]) slotMap[res.date][res.time].push(res);
  }

  const goManageList = (dateStr: string, time: string) => {
    router.push(
      `/admin/reservations/manage?date=${dateStr}&time=${time}&status=confirmed`,
    );
  };

  const goManageNew = (dateStr: string, time: string) => {
    router.push(
      `/admin/reservations/manage?date=${dateStr}&time=${time}&status=confirmed&new=1`,
    );
  };

  return (
    <div>
      <div className="flex justify-between items-center mb-4">
        <button
          onClick={() => setCurrent(addDays(current, -7))}
          className="p-2 rounded-lg hover:bg-primary-700/10"
        >
          <ChevronLeft />
        </button>
        <span className="font-bold text-xl">
          {format(weekStart, "d MMMM yyyy", { locale: it })} ·{" "}
          {format(addDays(weekStart, 6), "d MMMM", { locale: it })}
        </span>
        <button
          onClick={() => setCurrent(addDays(current, 7))}
          className="p-2 rounded-lg hover:bg-primary-700/10"
        >
          <ChevronRight />
        </button>
      </div>

      <div className="overflow-x-auto">
        <table className="min-w-max w-full border-collapse text-sm">
          <thead>
            <tr>
              <th className="w-20 text-left"></th>
              {days.map((day) => (
                <th
                  key={format(day, "yyyy-MM-dd")}
                  className="px-2 pb-2 font-bold text-primary-500"
                >
                  {format(day, "EEE dd", { locale: it })}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {slotTimes.map((time) => (
              <tr key={time}>
                <td className="pr-2 text-neutral-500 font-mono text-xs">
                  {time}
                </td>
                {days.map((day) => {
                  const dateStr = format(day, "yyyy-MM-dd");
                  const slots = slotMap[dateStr]?.[time] || [];
                  const has = slots.length > 0;

                  return (
                    <td key={`${dateStr}-${time}`} className="px-1 py-0.5">
                      <button
                        className={`w-full rounded border px-1 py-1 transition text-left ${
                          has
                            ? "bg-primary-500/10 border-primary-400 hover:bg-primary-600/20"
                            : "bg-white/0 border-white/5 hover:bg-white/5 hover:border-primary-500/25"
                        }`}
                        onClick={() =>
                          has
                            ? goManageList(dateStr, time)
                            : goManageNew(dateStr, time)
                        }
                        title={
                          has
                            ? slots
                                .map((s) => {
                                  const areaLabel = s.area
                                    ? areaNameMap.get(s.area) || s.area
                                    : "";
                                  return `${s.name} (${s.pax})${
                                    areaLabel ? ` · ${areaLabel}` : ""
                                  }`;
                                })
                                .join(", ")
                            : "Crea nuova prenotazione a questo orario"
                        }
                      >
                        {has ? (
                          <span className="font-bold text-primary-300 text-xs">
                            {slots.length} Prenotaz.
                          </span>
                        ) : (
                          <span className="text-xs text-white/25">+</span>
                        )}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ---------------------- List View ---------------------- */

function ListView({ reservations, router, areaNameMap }: ListViewProps) {
  const sorted = [...reservations].sort((a, b) => {
    if (a.date !== b.date) return a.date > b.date ? 1 : -1;
    return a.time.localeCompare(b.time);
  });

  return (
    <div>
      <table className="w-full text-left">
        <thead>
          <tr>
            <th className="pb-2 text-primary-400 font-bold">Data</th>
            <th className="pb-2 text-primary-400 font-bold">Ora</th>
            <th className="pb-2 text-primary-400 font-bold">Cliente</th>
            <th className="pb-2 text-primary-400 font-bold">Pax</th>
            <th className="pb-2 text-primary-400 font-bold">Area</th>
            <th className="pb-2 text-primary-400 font-bold">Stato</th>
            <th className="pb-2"></th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((res) => {
            const areaLabel = res.area
              ? areaNameMap.get(res.area) || res.area
              : "-";
            return (
              <tr
                key={res.id}
                className="h-12 hover:bg-primary-950/10 transition"
              >
                <td>{formatItalianIso(res.date)}</td>
                <td className="font-mono text-sm">{res.time}</td>
                <td className="font-bold text-primary-600">{res.name}</td>
                <td>{res.pax}</td>
                <td className="text-neutral-400">{areaLabel}</td>
                <td>
                  <span
                    className={`px-2 py-1 rounded-full text-xs font-semibold ${
                      statusColor[res.status]
                    }`}
                  >
                    {res.status}
                  </span>
                </td>
                <td>
                  <button
                    onClick={() =>
                      router.push(`/admin/reservations/manage?id=${res.id}`)
                    }
                    className="text-primary-400 hover:text-primary-600 text-sm"
                  >
                    Apri in Manage
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      {sorted.length === 0 && (
        <div className="text-center text-slate-400 py-16">
          Nessuna prenotazione trovata nel periodo.
        </div>
      )}
    </div>
  );
}