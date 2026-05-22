"use client";

import type React from "react";
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useCallback,
} from "react";
import { supabase } from "@/lib/supabaseClient";
import { useSearchParams } from "next/navigation";

import {
  Download,
  Settings,
  Printer,
  Copy,
  Trash2,
  Move,
  Zap,
  RefreshCw,
  Eye,
  EyeOff,
  Grid3x3,
  Maximize2,
  Save,
  X,
  Plus,
  Minus,
  Layers,
  Lock,
  Unlock,
  Edit2,
  MoreVertical,
  RotateCcw,
  FileDown,
  FileUp,
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Search,
  ChevronDown,
  ChevronUp,
  Sparkles,
} from "lucide-react";

// TypeScript compiler guard: avoid TS2589 (type instantiation too deep) on supabase-js chains
const sb: any = supabase as any;
/**
 * ============================================================
 * TYPES
 * ============================================================
 */

type TableStatus =
  | "available"
  | "occupied"
  | "arriving"
  | "reserved"
  | "unavailable"
  | "merged"
  | "extended_stay";

interface Table {
  id: string;
  table_number: number;
  table_label: string;
  area_id: string;
  status:
    | "available"
    | "occupied"
    | "arriving"
    | "reserved"
    | "unavailable"
    | "merged"
    | "extended_stay";
  x: number;
  y: number;
  width: number;
  height: number;
  capacity: number;
  shape: "square" | "round";
  guests_count?: number | null;
  check_in_time?: string | null;
  estimated_check_out?: string | null;
  actual_check_out?: string | null;
  merged_with?: string[];
  current_reservation_id?: string | null;
  fully_seated?: boolean | null;
  fully_seated_at?: string | null;
}

type ReservationMini = {
  id: string;
  name: string | null;
  time: string | null;
  pax: number | null;
  area: string | null;
  table_number: number | null;
};

interface Area {
  id: string;
  name: string;
  description?: string;
}

interface LayoutSettings {
  gridSize: number;
  tableSize: number;
  showGrid: boolean;
  theme: "dark" | "light";
  zoomLevel: number;
  viewAll: boolean;
}

type DragMode = "move-table" | "pan";
type WorkMode = "operator" | "layout";
type StatusFilter = "all" | TableStatus;

/**
 * ============================================================
 * SMALL HELPERS
 * ============================================================
 */

function safeNum(v: any, fallback = 0) {
  const n = typeof v === "number" ? v : typeof v === "string" ? Number(v) : NaN;
  return Number.isFinite(n) ? n : fallback;
}
function getCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const m = document.cookie.match(new RegExp("(^| )" + name + "=([^;]+)"));
  return m ? decodeURIComponent(m[2]) : null;
}
function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n));
}

function hashStr(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function hexToRgba(hex: string, a: number) {
  const h = hex.replace("#", "").trim();
  const full =
    h.length === 3
      ? h
          .split("")
          .map((c) => c + c)
          .join("")
      : h;
  const n = parseInt(full, 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgba(${r}, ${g}, ${b}, ${a})`;
}

const AREA_HEX = [
  "#22c55e", // green
  "#f59e0b", // amber
  "#ef4444", // red
  "#a855f7", // purple
  "#06b6d4", // cyan
  "#f97316", // orange
  "#d946ef", // fuchsia
  "#84cc16", // lime
  "#3b82f6", // blue
  "#14b8a6", // teal
];

function pickAreaHex(areaId: string) {
  // hashing
  const h = hashStr(areaId);

  // passo "coprimo" per distribuire meglio (evita colori simili vicini)
  const step = 7; // coprimo rispetto a 10 (lunghezza palette)
  const idx = (h * step) % AREA_HEX.length;

  return AREA_HEX[idx];
}

// Palette molto distanti (no colori simili)
const AREA_DISTINCT = [
  {
    bg: "bg-emerald-500/20",
    ring: "border-emerald-300/60",
    text: "text-emerald-100",
    dot: "bg-emerald-300",
    pill: "bg-emerald-500/25 border-emerald-300/50 text-emerald-100",
  },
  {
    bg: "bg-amber-500/20",
    ring: "border-amber-300/60",
    text: "text-amber-100",
    dot: "bg-amber-300",
    pill: "bg-amber-500/25 border-amber-300/50 text-amber-100",
  },
  {
    bg: "bg-fuchsia-500/20",
    ring: "border-fuchsia-300/60",
    text: "text-fuchsia-100",
    dot: "bg-fuchsia-300",
    pill: "bg-fuchsia-500/25 border-fuchsia-300/50 text-fuchsia-100",
  },
  {
    bg: "bg-cyan-500/20",
    ring: "border-cyan-300/60",
    text: "text-cyan-100",
    dot: "bg-cyan-300",
    pill: "bg-cyan-500/25 border-cyan-300/50 text-cyan-100",
  },
  {
    bg: "bg-rose-500/20",
    ring: "border-rose-300/60",
    text: "text-rose-100",
    dot: "bg-rose-300",
    pill: "bg-rose-500/25 border-rose-300/50 text-rose-100",
  },
  {
    bg: "bg-lime-500/20",
    ring: "border-lime-300/60",
    text: "text-lime-100",
    dot: "bg-lime-300",
    pill: "bg-lime-500/25 border-lime-300/50 text-lime-100",
  },
  {
    bg: "bg-violet-500/20",
    ring: "border-violet-300/60",
    text: "text-violet-100",
    dot: "bg-violet-300",
    pill: "bg-violet-500/25 border-violet-300/50 text-violet-100",
  },
  {
    bg: "bg-orange-500/20",
    ring: "border-orange-300/60",
    text: "text-orange-100",
    dot: "bg-orange-300",
    pill: "bg-orange-500/25 border-orange-300/50 text-orange-100",
  },
];

// assegna colori per area in modo deterministico ma “distante”
function getDistinctAreaTheme(areaId: string, index: number) {
  // l’index evita collisioni di colori simili; areaId garantisce stabilità se l’ordine cambia poco
  const i =
    (index + (hashStr(areaId) % AREA_DISTINCT.length)) % AREA_DISTINCT.length;
  return AREA_DISTINCT[i];
}

function minutesSince(ts?: string | null) {
  if (!ts) return null;
  const t = new Date(ts).getTime();
  if (!t) return null;
  return Math.max(0, Math.floor((Date.now() - t) / 60000));
}

function statusLabel(s: TableStatus) {
  switch (s) {
    case "available":
      return "Libero";
    case "occupied":
      return "Occupato";
    case "reserved":
      return "Prenotato";
    case "arriving":
      return "In arrivo";
    case "unavailable":
      return "Offline";
    case "merged":
      return "Unito";
    case "extended_stay":
      return "Durata Prolungata";
    default:
      return s;
  }
}

// ----------------------------------------------------------
// TIME HELPERS (arrivi automatici)
// ----------------------------------------------------------
function parseHHMMToMinutes(hhmm?: string | null) {
  if (!hhmm) return null;
  // accetta "HH:MM" o "H:MM" (ignora eventuali secondi)
  const m = String(hhmm)
    .trim()
    .match(/^\s*(\d{1,2})\s*:\s*(\d{2})/);
  if (!m) return null;
  const hh = Number(m[1]);
  const mm = Number(m[2]);
  if (!Number.isFinite(hh) || !Number.isFinite(mm)) return null;
  if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return null;
  return hh * 60 + mm;
}

function nowLocalMinutes(nowMs = Date.now()) {
  const d = new Date(nowMs);
  return d.getHours() * 60 + d.getMinutes();
}

function isInArrivingWindow(
  resTime?: string | null,
  nowMs = Date.now(),
  windowMin = 10,
) {
  const tMin = parseHHMMToMinutes(resTime);
  if (tMin == null) return false;
  const nMin = nowLocalMinutes(nowMs);
  const diff = tMin - nMin;
  // entro 10 min prima, e tolleranza leggera dopo (ritardo)
  return diff <= windowMin && diff >= -5;
}

// Normalizzazione area per match robusto (Bouvette vs BOUVETTE vs "Bouvette Bar")
function normArea(s?: string | null) {
  return (s || "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, "");
}

function sameArea(resArea?: string | null, areaName?: string | null) {
  const a = normArea(areaName);
  const r = normArea(resArea);
  if (!a) return true;
  if (!r) return false;
  return r === a || r.includes(a) || a.includes(r);
}

function getAreaNameById(areas: Area[], id?: string | null) {
  if (!id) return null;
  return areas.find((x) => x.id === id)?.name ?? null;
}

// Chiave univoca prenotazione->tavolo quando table_number può ripetersi tra aree
function resKey(
  areaNameOrResArea?: string | null,
  tableNumber?: number | null,
) {
  const n = Number.isFinite(Number(tableNumber)) ? Number(tableNumber) : null;
  if (!n) return "";
  return `${normArea(areaNameOrResArea)}::${n}`;
}

const ALLOWED_RESERVATION_STATUSES = new Set([
  "pending",
  "confirmed",
  "completed",
  "cancelled",
  "waiting_list",
]);

function isAllowedReservationStatus(status: any) {
  const s = String(status || "")
    .toLowerCase()
    .trim();
  return ALLOWED_RESERVATION_STATUSES.has(s);
}

function formatSbError(err: any) {
  if (!err) return "";
  if (typeof err === "string") return err;
  const code = (err as any)?.code ?? (err as any)?.error_code;
  const message = (err as any)?.message ?? (err as any)?.msg ?? String(err);
  const details = (err as any)?.details;
  const hint = (err as any)?.hint;
  const bits = [
    code != null && code !== "" ? `code=${String(code)}` : "",
    message ? `message=${String(message)}` : "",
    details ? `details=${String(details)}` : "",
    hint ? `hint=${String(hint)}` : "",
  ].filter(Boolean);
  return bits.join(" | ") || message;
}

function logSbError(ctx: string, err: any, extra?: Record<string, any>) {
  const code = (err as any)?.code ?? (err as any)?.error_code;
  const message = (err as any)?.message ?? (err as any)?.msg;
  const details = (err as any)?.details;
  const hint = (err as any)?.hint;
  const payload = { ctx, code, message, details, hint, ...(extra || {}) };

  console.error(`[${ctx}]`, payload);
}

/**
 * ============================================================
 * SUPABASE HELPERS (SaaS-ready, tenant-safe)
 * ============================================================
 */

/**
 * SaaS-ready, senza rompere gli attuali DB:
 * - prova ad aggiungere restaurant_id se esiste
 * - se la colonna non esiste, retry senza
 */
async function selectWithOptionalTenant(args: {
  table: string;
  select: string;
  tenantId: string | null;
  order?: { column: string; ascending?: boolean };
}) {
  const { table, select, tenantId, order } = args;

  const run = async (withTenant: boolean) => {
    let q: any = sb.from(table).select(select as any);
    if (withTenant && tenantId) q = q.eq("restaurant_id" as any, tenantId);
    if (order?.column)
      q = q.order(order.column as any, { ascending: order.ascending ?? true });
    return await q;
  };

  if (!tenantId) return await run(false);

  const first = await run(true);
  if (!first.error) return first;

  const msg = (first.error as any)?.message || "";
  if (msg.includes("restaurant_id") && msg.toLowerCase().includes("column")) {
    return await run(false);
  }

  return first;
}

async function insertWithOptionalTenant(args: {
  table: string;
  payload: Record<string, any>;
  tenantId: string | null;
}) {
  const { table, payload, tenantId } = args;

  const run = async (withTenant: boolean) => {
    const p =
      withTenant && tenantId
        ? { ...payload, restaurant_id: tenantId }
        : payload;
    return await sb.from(table).insert(p as any);
  };

  if (!tenantId) return await run(false);

  const first = await run(true);
  if (!first.error) return first;

  const msg = (first.error as any)?.message || "";
  if (msg.includes("restaurant_id") && msg.toLowerCase().includes("column")) {
    return await run(false);
  }

  return first;
}

async function updateWithOptionalTenant(args: {
  table: string;
  payload: Record<string, any>;
  tenantId: string | null;
  where: { column: string; value: any };
  extra?: (q: any) => any;
}) {
  const { table, payload, tenantId, where, extra } = args;

  const run = async (withTenant: boolean) => {
    const sb: any = supabase;
    let q: any = sb
      .from(String(table))
      .update(payload as any)
      .eq(where.column as any, where.value as any);

    if (extra) q = extra(q);
    if (withTenant && tenantId) q = q.eq("restaurant_id", tenantId as any);

    return await q;
  };

  if (!tenantId) return await run(false);

  const first = await run(true);
  if (!first.error) return first;

  const msg = (first.error as any)?.message || "";
  if (msg.includes("restaurant_id") && msg.toLowerCase().includes("column")) {
    return await run(false);
  }

  return first;
}

async function deleteWithOptionalTenant(args: {
  table: string;
  tenantId: string | null;
  where: { column: string; value: any };
}) {
  const { table, tenantId, where } = args;
  const sb: any = supabase;

  const run = async (withTenant: boolean) => {
    let q: any = sb
      .from(String(table))
      .delete()
      .eq(where.column as any, where.value as any);

    if (withTenant && tenantId) q = q.eq("restaurant_id", tenantId as any);

    return await q;
  };

  // prova con tenant, se presente
  const first = tenantId ? await run(true) : await run(false);
  const err: any = first.error;

  // fallback: se la colonna restaurant_id non esiste, riprova senza tenant
  if (err && tenantId) {
    const msg = String(err?.message || "");
    if (
      msg.toLowerCase().includes("restaurant_id") &&
      msg.toLowerCase().includes("column")
    ) {
      const second = await run(false);
      return second;
    }
  }

  return first;
}

/**
 * ============================================================
 * PAGE COMPONENT
 * ============================================================
 */

export default function AdvancedFloorPlanPage() {
  // Tavoli più grandi e leggibili
  const MIN_TABLE_PX = 76;
  const gridUid = useId();
  const searchParams = useSearchParams();

  const [tenantId, setTenantId] = useState<string | null>(null);
  const [areas, setAreas] = useState<Area[]>([]);
  const areasRef = useRef<Area[]>([]);
  useEffect(() => {
    areasRef.current = areas;
  }, [areas]);
  const [tables, setTables] = useState<Table[]>([]);
  const [selectedArea, setSelectedArea] = useState<string>("");
  const [mode, setMode] = useState<WorkMode>("operator");
  const isLayoutMode = mode === "layout";

  const [settings, setSettings] = useState<LayoutSettings>({
    gridSize: 20,
    tableSize: 74,
    showGrid: true,
    theme: "dark",
    zoomLevel: 1,
    viewAll: false,
  });

  const [dragMode, setDragMode] = useState<DragMode>("move-table");
  const [isPanning, setIsPanning] = useState(false);
  const [panOffset, setPanOffset] = useState({ x: 0, y: 0 });
  const [panStart, setPanStart] = useState<{ x: number; y: number } | null>(
    null,
  );
  const [isDragging, setIsDragging] = useState(false);

  // ----------------------------------------------------------
  // PERF: Pan throttled (evita re-render ad ogni pixel)
  // ----------------------------------------------------------
  const panRafRef = useRef<number | null>(null);
  const pendingPanRef = useRef<{ x: number; y: number } | null>(null);

  const setPanOffsetRaf = (next: { x: number; y: number }) => {
    pendingPanRef.current = next;
    if (panRafRef.current != null) return;

    panRafRef.current = window.requestAnimationFrame(() => {
      panRafRef.current = null;
      if (pendingPanRef.current) setPanOffset(pendingPanRef.current);
    });
  };

  useEffect(() => {
    return () => {
      try {
        if (panRafRef.current != null)
          window.cancelAnimationFrame(panRafRef.current);
      } catch {}
    };
  }, []);

  // PATCH C (operator + drawer + reservations map)
  const [operatorMode, setOperatorMode] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [activeTableId, setActiveTableId] = useState<string | null>(null);

  const [reservationsById, setReservationsById] = useState<
    Record<string, ReservationMini>
  >({});
  const [reservationsByKey, setReservationsByKey] = useState<
    Record<string, ReservationMini>
  >({});
  const [todayReservations, setTodayReservations] = useState<ReservationMini[]>(
    [],
  );

  // Quick assign (KPI area -> lista prenotati -> click tavolo)
  const [quickAssignResId, setQuickAssignResId] = useState<string | null>(null);
  const [quickAssignMsg, setQuickAssignMsg] = useState<{
    kind: "info" | "ok" | "err";
    text: string;
  } | null>(null);
  const quickAssignTimerRef = useRef<number | null>(null);

  const flashQuickMsg = (kind: "info" | "ok" | "err", text: string) => {
    setQuickAssignMsg({ kind, text });
    if (quickAssignTimerRef.current != null)
      window.clearTimeout(quickAssignTimerRef.current);
    quickAssignTimerRef.current = window.setTimeout(
      () => setQuickAssignMsg(null),
      2400,
    );
  };

  useEffect(() => {
    return () => {
      if (quickAssignTimerRef.current != null)
        window.clearTimeout(quickAssignTimerRef.current);
    };
  }, []);

  // ----------------------------------------------------------
  // DOCK (PRO) + DRAG & DROP (ghost + snap + vibrazione)
  // ----------------------------------------------------------
  const [dockOpen, setDockOpen] = useState(true);
  const [dockShowAssigned, setDockShowAssigned] = useState(false);
  const [dockQuery, setDockQuery] = useState("");
  const [dockTucked, setDockTucked] = useState(false);

  // ----------------------------------------------------------
  // ENTERPRISE CHROME (Apple/Tesla) — persist in localStorage
  // ----------------------------------------------------------
  const [enterpriseChrome, setEnterpriseChrome] = useState<boolean>(() => {
    if (typeof window === "undefined") return true;
    try {
      const v = window.localStorage.getItem("wepax_fp_enterprise_chrome");
      if (v == null) return true;
      return v === "1" || v.toLowerCase() === "true";
    } catch {
      return true;
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(
        "wepax_fp_enterprise_chrome",
        enterpriseChrome ? "1" : "0",
      );
    } catch {}
  }, [enterpriseChrome]);

  // ----------------------------------------------------------
  // OPENTABLE STYLE (sedute) — persist in localStorage
  // ----------------------------------------------------------
  const [openTableStyle, setOpenTableStyle] = useState<boolean>(() => {
    if (typeof window === "undefined") return true;
    try {
      const v = window.localStorage.getItem("wepax_fp_opentable_style");
      if (v == null) return true;
      return v === "1" || v.toLowerCase() === "true";
    } catch {
      return true;
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(
        "wepax_fp_opentable_style",
        openTableStyle ? "1" : "0",
      );
    } catch {}
  }, [openTableStyle]);

  // ----------------------------------------------------------
  // CLOCK TICK (per arrivi automatici e UI time-based)
  // ----------------------------------------------------------
  const [clockNow, setClockNow] = useState<number>(() => Date.now());

  useEffect(() => {
    // tick leggero: 30s (sufficiente per finestre 10 min, senza pesare)
    const id = window.setInterval(() => setClockNow(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  const dockTuckTimerRef = useRef<number | null>(null);

  const pokeDockTuck = (ms = 260) => {
    setDockTucked(true);
    if (dockTuckTimerRef.current != null)
      window.clearTimeout(dockTuckTimerRef.current);
    dockTuckTimerRef.current = window.setTimeout(
      () => setDockTucked(false),
      ms,
    );
  };

  useEffect(() => {
    if (isPanning || isDragging) {
      setDockTucked(true);
      if (dockTuckTimerRef.current != null) {
        window.clearTimeout(dockTuckTimerRef.current);
        dockTuckTimerRef.current = null;
      }
      return;
    }

    if (dockTuckTimerRef.current != null)
      window.clearTimeout(dockTuckTimerRef.current);
    dockTuckTimerRef.current = window.setTimeout(
      () => setDockTucked(false),
      200,
    );

    return () => {
      if (dockTuckTimerRef.current != null) {
        window.clearTimeout(dockTuckTimerRef.current);
        dockTuckTimerRef.current = null;
      }
    };
  }, [isPanning, isDragging]);

  const [dockDragResId, setDockDragResId] = useState<string | null>(null);
  const assignReservationToTableRef = useRef<
    ((t: Table, reservationId: string) => Promise<void>) | null
  >(null);
  const [dockDragPos, setDockDragPos] = useState<{
    x: number;
    y: number;
  } | null>(null);
  const [dockDragOverTableId, setDockDragOverTableId] = useState<string | null>(
    null,
  );
  const [dockDropCenter, setDockDropCenter] = useState<{
    x: number;
    y: number;
  } | null>(null);

  const [snapTableId, setSnapTableId] = useState<string | null>(null);
  const snapTimerRef = useRef<number | null>(null);

  const dockDragPointerIdRef = useRef<number | null>(null);
  const dockDragRafRef = useRef<number | null>(null);
  const pendingDockDragPosRef = useRef<{ x: number; y: number } | null>(null);
  const dockDragOverRef = useRef<string | null>(null);

  const setDockDragPosRaf = (next: { x: number; y: number } | null) => {
    pendingDockDragPosRef.current = next;
    if (dockDragRafRef.current != null) return;

    dockDragRafRef.current = window.requestAnimationFrame(() => {
      dockDragRafRef.current = null;
      setDockDragPos(pendingDockDragPosRef.current);
    });
  };

  const triggerSnap = (tableId: string) => {
    setSnapTableId(tableId);
    if (snapTimerRef.current != null) window.clearTimeout(snapTimerRef.current);
    snapTimerRef.current = window.setTimeout(() => setSnapTableId(null), 650);
  };

  const endDockDrag = () => {
    dockDragPointerIdRef.current = null;
    dockDragOverRef.current = null;
    setDockDragOverTableId(null);
    setDockDropCenter(null);
    setDockDragResId(null);
    setDockDragPos(null);
    pendingDockDragPosRef.current = null;
  };

  useEffect(() => {
    return () => {
      if (dockDragRafRef.current != null)
        cancelAnimationFrame(dockDragRafRef.current);
      if (snapTimerRef.current != null)
        window.clearTimeout(snapTimerRef.current);
    };
  }, []);

  // Hover card state (serve al render)
  const [hoverCard, setHoverCard] = useState<{
    x: number;
    y: number;
    table: Table;
  } | null>(null);

  // ----------------------------------------------------------
  // PERF: HoverCard throttled (evita re-render ad ogni pixel)
  // ----------------------------------------------------------
  const hoverRafRef = useRef<number | null>(null);
  const pendingHoverRef = useRef<{
    x: number;
    y: number;
    table: Table;
  } | null>(null);

  const setHoverCardRaf = (
    next: { x: number; y: number; table: Table } | null,
  ) => {
    pendingHoverRef.current = next;

    if (hoverRafRef.current != null) return;

    hoverRafRef.current = window.requestAnimationFrame(() => {
      hoverRafRef.current = null;
      setHoverCard(pendingHoverRef.current);
    });
  };

  useEffect(() => {
    return () => {
      if (hoverRafRef.current != null) {
        cancelAnimationFrame(hoverRafRef.current);
        hoverRafRef.current = null;
      }
    };
  }, []);

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const zoomRef = useRef<number>(settings.zoomLevel);
  const panRef = useRef<{ x: number; y: number }>(panOffset);

  useEffect(() => {
    zoomRef.current = settings.zoomLevel;
  }, [settings.zoomLevel]);

  useEffect(() => {
    panRef.current = panOffset;
  }, [panOffset]);

  const didInitialFitRef = useRef(false);

  const todayISO = useMemo(() => {
    // YYYY-MM-DD (compatibile con reservations.date text)
    return new Date().toLocaleDateString("en-CA");
  }, []);

  const pendingSelectRef = useRef<{ tableNumber: number } | null>(null);
  const incomingReservationDeepLinkHandledRef = useRef(false);
  const incomingTableDeepLinkSignatureRef = useRef("");

  /**
   * ============================================================
   * COMPUTED VALUES
   * ============================================================
   */
  const gridOverlay = useMemo(() => {
    const zoom = Math.max(0.2, settings.zoomLevel || 1);
    const base = Math.max(8, settings.gridSize || 24) * zoom;
    const big = base * 5;

    const mod = (n: number, m: number) => ((n % m) + m) % m;

    // offset ridotto per tenere la griglia allineata al pan
    const offX = mod(panOffset.x, big);
    const offY = mod(panOffset.y, big);

    return { base, big, offX, offY };
  }, [settings.gridSize, settings.zoomLevel, panOffset.x, panOffset.y]);

  const activeTable = useMemo(
    () =>
      activeTableId ? tables.find((t) => t.id === activeTableId) || null : null,
    [activeTableId, tables],
  );

  const activeAreaName = useMemo(() => {
    if (settings.viewAll) return null;
    if (!selectedArea) return null;
    return getAreaNameById(areas, selectedArea) || null;
  }, [settings.viewAll, selectedArea, areas]);

  const reservationsForActiveArea = useMemo(() => {
    const list = [...todayReservations].sort((a, b) =>
      (a.time || "").localeCompare(b.time || ""),
    );
    if (!activeAreaName) return list;
    return list.filter((r) => sameArea(r.area, activeAreaName));
  }, [todayReservations, activeAreaName]);

  const unassignedForActiveArea = useMemo(
    () => reservationsForActiveArea.filter((r) => r.table_number == null),
    [reservationsForActiveArea],
  );

  const assignedForActiveArea = useMemo(
    () => reservationsForActiveArea.filter((r) => r.table_number != null),
    [reservationsForActiveArea],
  );

  const getReservationForTable = (t: Table): ReservationMini | null => {
    // 1) sempre preferire il legame stabile current_reservation_id
    if (
      t.current_reservation_id &&
      reservationsById[t.current_reservation_id]
    ) {
      return reservationsById[t.current_reservation_id];
    }

    // 2) fallback: area + table_number (perché table_number può ripetersi tra aree)
    const areaName = getAreaNameById(areasRef.current, t.area_id);
    const key = resKey(areaName, t.table_number);
    if (key && reservationsByKey[key]) return reservationsByKey[key];

    return null;
  };

  const isOperatorInteraction = mode === "operator" && operatorMode;

  // ----------------------------------------------------------
  // DOCK DRAG: avvio + listener globali (PRO)
  // ----------------------------------------------------------
  const beginDockDrag = (r: ReservationMini, e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (!r?.id) return;

    try {
      (e.currentTarget as any)?.setPointerCapture?.(e.pointerId);
    } catch {}

    dockDragPointerIdRef.current = e.pointerId;
    dockDragOverRef.current = null;
    setDockDragOverTableId(null);
    setDockDropCenter(null);

    // seleziona anche per quick-assign (fallback click)
    setQuickAssignResId(r.id);

    setDockDragResId(r.id);
    setDockDragPosRaf({ x: e.clientX, y: e.clientY });

    try {
      (navigator as any)?.vibrate?.(8);
    } catch {}
  };

  useEffect(() => {
    if (!dockDragResId) return;

    const pickTableIdFromPoint = (x: number, y: number): string | null => {
      try {
        const els = document.elementsFromPoint(x, y) as any[];
        for (const el of els) {
          const id = (el as HTMLElement)?.getAttribute?.("data-table-id");
          if (id) return id;
        }
      } catch {}
      return null;
    };

    const updateOver = (id: string | null) => {
      if (dockDragOverRef.current !== id) {
        dockDragOverRef.current = id;
        setDockDragOverTableId(id);

        // feedback "snap": micro vibrazione quando entri su un nuovo tavolo
        if (id) {
          try {
            (navigator as any)?.vibrate?.(4);
          } catch {}
        }
      }

      if (!id) {
        setDockDropCenter(null);
        return;
      }

      try {
        const el = document.querySelector(
          `[data-table-id="${id}"]`,
        ) as HTMLElement | null;
        if (!el) {
          setDockDropCenter(null);
          return;
        }
        const r = el.getBoundingClientRect();
        setDockDropCenter({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
      } catch {
        setDockDropCenter(null);
      }
    };

    const onMove = (ev: PointerEvent) => {
      const pid = dockDragPointerIdRef.current;
      if (pid != null && ev.pointerId !== pid) return;

      setDockDragPosRaf({ x: ev.clientX, y: ev.clientY });

      const id = pickTableIdFromPoint(ev.clientX, ev.clientY);
      updateOver(id);
    };

    const onUp = async (ev: PointerEvent) => {
      const pid = dockDragPointerIdRef.current;
      if (pid != null && ev.pointerId !== pid) return;

      const resId = dockDragResId;
      const targetId = dockDragOverRef.current;

      // chiudi overlay subito (UX) poi assegna
      endDockDrag();

      if (!resId || !targetId) return;

      const t = tables.find((x) => x.id === targetId) || null;
      if (!t) return;

      const r =
        reservationsById[resId] ||
        todayReservations.find((x) => x.id === resId) ||
        null;

      if (!r) {
        flashQuickMsg("err", "Prenotazione non trovata.");
        return;
      }

      // Protezioni base
      const existing = getReservationForTable(t);
      if (existing && existing.id !== r.id) {
        flashQuickMsg(
          "err",
          "Tavolo già occupato: usa “Sposta” o sgancia prima.",
        );
        return;
      }

      if (t.status === "unavailable" || t.status === "merged") {
        flashQuickMsg("err", "Tavolo non assegnabile.");
        return;
      }

      const tArea = getAreaNameById(areas, t.area_id) || null;
      const rArea = r.area || null;

      if (tArea && rArea && !sameArea(rArea, tArea)) {
        const ok = confirm(
          `Area diversa (${rArea} → ${tArea}). Vuoi assegnare comunque?`,
        );
        if (!ok) return;
      }

      flashQuickMsg("info", "Assegno…");

      await assignReservationToTableRef.current?.(t, resId);

      triggerSnap(t.id);

      try {
        (navigator as any)?.vibrate?.(16);
      } catch {}

      flashQuickMsg(
        "ok",
        `✅ ${r.time || "—"} · ${r.name || "Ospite"} → Tavolo ${t.table_number}`,
      );

      setActiveTableId(t.id);
      setSelectedTableId(t.id);
      setDrawerOpen(true);
    };

    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") endDockDrag();
    };

    const prevUserSelect = document.body.style.userSelect;
    document.body.style.userSelect = "none";

    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    window.addEventListener("keydown", onKey);

    return () => {
      document.body.style.userSelect = prevUserSelect;
      window.removeEventListener("pointermove", onMove as any);
      window.removeEventListener("pointerup", onUp as any);
      window.removeEventListener("pointercancel", onUp as any);
      window.removeEventListener("keydown", onKey as any);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dockDragResId, tables, areas, reservationsById, todayReservations]);

  const [showSettings, setShowSettings] = useState(false);
  const [printOpen, setPrintOpen] = useState(false);
  const [printScope, setPrintScope] = useState<"selected" | "pick" | "all">(
    "selected",
  );
  const [printPickAreaId, setPrintPickAreaId] = useState<string>("");

  const [showEditLabel, setShowEditLabel] = useState(false);
  const [editingTable, setEditingTable] = useState<Table | null>(null);
  const [layoutName, setLayoutName] = useState("");
  const [savingLayout, setSavingLayout] = useState(false);
  const [loadingLayouts, setLoadingLayouts] = useState(false);
  const [availableLayouts, setAvailableLayouts] = useState<
    { id: string; name: string; area_id: string; created_at: string }[]
  >([]);
  const [selectedLayoutId, setSelectedLayoutId] = useState<string>("");
  const [isLocked, setIsLocked] = useState(false);

  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    table: Table;
  } | null>(null);

  const [mergeSelection, setMergeSelection] = useState<Table[]>([]);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [search, setSearch] = useState("");
  const [selectedTableId, setSelectedTableId] = useState<string | null>(null);

  const mergeSelIds = useMemo(
    () => new Set(mergeSelection.map((t) => t.id)),
    [mergeSelection],
  );

  const selectedTable = useMemo(
    () => tables.find((t) => t.id === selectedTableId) || null,
    [tables, selectedTableId],
  );

  const isDark = settings.theme === "dark";
  // ----------------------------------------------------------
  // STATS per AREA (per chips/processi orizzontali)
  // ----------------------------------------------------------
  const areaStats = useMemo(() => {
    const out: Record<
      string,
      {
        total: number;
        available: number;
        occupied: number;
        reserved: number;
        arriving: number;
        unavailable: number;
        merged: number;
        capacity: number;
        guests: number;
      }
    > = {};

    for (const a of areas) {
      out[a.id] = {
        total: 0,
        available: 0,
        occupied: 0,
        reserved: 0,
        arriving: 0,
        unavailable: 0,
        merged: 0,
        capacity: 0,
        guests: 0,
      };
    }

    for (const t of tables) {
      const k = t.area_id || "__unknown__";
      if (!out[k]) {
        out[k] = {
          total: 0,
          available: 0,
          occupied: 0,
          reserved: 0,
          arriving: 0,
          unavailable: 0,
          merged: 0,
          capacity: 0,
          guests: 0,
        };
      }

      out[k].total += 1;
      out[k].capacity += Number(t.capacity || 0);

      const g = Number(t.guests_count ?? 0);
      if (t.status === "occupied") out[k].guests += Math.max(0, g);

      if (t.status === "available") out[k].available += 1;
      else if (t.status === "occupied") out[k].occupied += 1;
      else if (t.status === "reserved") out[k].reserved += 1;
      else if (t.status === "arriving") out[k].arriving += 1;
      else if (t.status === "unavailable") out[k].unavailable += 1;
      else if (t.status === "merged") out[k].merged += 1;
    }

    return out;
  }, [areas, tables]);

  // Assign / Move panel (popup)
  const [assignPanel, setAssignPanel] = useState<{
    x: number;
    y: number;
    tableId: string;
    mode: "assign" | "move";
  } | null>(null);

  const [assignPickId, setAssignPickId] = useState("");
  const [assignBusy, setAssignBusy] = useState(false);
  const [moveTargetId, setMoveTargetId] = useState("");

  /**
   * ============================================================
   * BOOTSTRAP: Parse URL params (tenant + deep link)
   * ============================================================
   */

  useEffect(() => {
    const p = new URLSearchParams(window.location.search);

    // ✅ tenant: prima URL params, poi cookie "active-restaurant-id", poi localStorage (fallback)
    const cookieTenant = getCookie("active-restaurant-id");
    const lsTenant =
      typeof window !== "undefined"
        ? window.localStorage?.getItem("active-restaurant-id")
        : null;

    const t =
      p.get("tenant") ||
      p.get("restaurant") ||
      cookieTenant ||
      lsTenant ||
      null;

    setTenantId(t);

    const areaId = p.get("areaId");
    const tableId = p.get("tableId");
    const tableNumber = p.get("tableNumber");
    const reservationId = p.get("reservationId");

    if (areaId) {
      setSelectedArea(areaId);
      setSettings((prev) => ({ ...prev, viewAll: false }));
    }

    if (tableId) {
      setSelectedTableId(tableId);
      setActiveTableId(tableId);
      setDrawerOpen(true);
    }

    if (reservationId) {
      setQuickAssignResId(reservationId);
      setDockOpen(true);
    }

    if (!tableId && tableNumber) {
      const tn = safeNum(tableNumber, NaN);
      if (Number.isFinite(tn)) {
        pendingSelectRef.current = { tableNumber: tn };
      }
    }
  }, []);

  /**
   * ============================================================
   * Close drawer when switching to Layout mode
   * ============================================================
   */

  useEffect(() => {
    if (isLayoutMode) setDrawerOpen(false);
  }, [isLayoutMode]);

  /**
   * ============================================================
   * LOAD TODAY RESERVATIONS (tenant-safe, optional column)
   * ============================================================
   */

  const loadTodayReservations = async (areasSnapshot?: Area[]) => {
    try {
      const localAreas = areasSnapshot || areasRef.current || areas;
      const run = async (withTenant: boolean) => {
        const sb: any = supabase as any;

        let q: any = sb
          .from("reservations")
          .select("id,name,time,pax,area,table_number")
          .eq("date", todayISO);

        if (withTenant && tenantId) q = q.eq("restaurant_id", tenantId);

        return await q;
      };

      const first = tenantId ? await run(true) : await run(false);
      let data = first.data as any[] | null;
      let error = first.error as any;

      if (error && tenantId) {
        const msg = error?.message || "";
        if (
          msg.includes("restaurant_id") &&
          msg.toLowerCase().includes("column")
        ) {
          const second = await run(false);
          data = second.data as any[] | null;
          error = second.error as any;
        }
      }

      if (error) {
        console.error("Errore fetch reservations:", error);
        return;
      }

      const byId: Record<string, ReservationMini> = {};
      const byKey: Record<string, ReservationMini> = {};
      const list: ReservationMini[] = [];

      (data || []).forEach((r: any) => {
        const mini: ReservationMini = {
          id: r.id,
          name: r.name ?? null,
          time: r.time ?? null,
          pax: r.pax ?? null,
          area:
            r.area != null
              ? getAreaNameById(localAreas, String(r.area)) || String(r.area)
              : null,
          table_number: r.table_number != null ? Number(r.table_number) : null,
        };

        byId[mini.id] = mini;

        if (mini.table_number != null) {
          const k = resKey(mini.area, mini.table_number);
          if (k) byKey[k] = mini;
        }

        list.push(mini);
      });

      setReservationsById(byId);
      setReservationsByKey(byKey);
      setTodayReservations(list);

      if (
        typeof window !== "undefined" &&
        !incomingReservationDeepLinkHandledRef.current
      ) {
        const incomingReservationId = new URLSearchParams(
          window.location.search,
        ).get("reservationId");

        if (incomingReservationId) {
          incomingReservationDeepLinkHandledRef.current = true;

          const incomingReservation = byId[incomingReservationId] || null;

          if (incomingReservation) {
            setQuickAssignResId(incomingReservationId);
            setDockOpen(true);

            flashQuickMsg(
              "info",
              `Pronta: ${incomingReservation.time || "—"} · ${
                incomingReservation.name || "Ospite"
              }. Tocca il tavolo giusto per assegnarla.`,
            );
          } else {
            setQuickAssignResId(null);
            flashQuickMsg(
              "err",
              "Prenotazione non trovata tra quelle di oggi.",
            );
          }
        }
      }
    } catch (e) {
      console.error("Errore loadTodayReservations:", e);
    }
  };

  /**
   * ============================================================
   * EVENT LOGGER (NO meta, table_id UUID only)
   * ============================================================
   */

  const logTableEvent = async (
    tableId: string,
    eventType: string,
    source = "floorplan",
  ) => {
    try {
      const { error } = await insertWithOptionalTenant({
        table: "table_events",
        tenantId,
        payload: {
          table_id: tableId,
          event_type: eventType,
          source,
          event_time: new Date().toISOString(),
        },
      });

      if (error) console.warn("logTableEvent failed:", error);
    } catch (e) {
      console.warn("⚠️ log evento fallito:", e);
    }
  };

  /**
   * ============================================================
   * MAPPING HELPER (spread tables if x/y missing)
   * ============================================================
   */

  const mapOccupancyRowToTable = (t: any, idx: number): Table => {
    const gap = Math.max(MIN_TABLE_PX + 26, (settings.tableSize || 74) + 28);
    const cols = 10;
    const fx = 120 + (idx % cols) * gap;
    const fy = 120 + Math.floor(idx / cols) * gap;

    const rawX = safeNum(t.x, NaN);
    const rawY = safeNum(t.y, NaN);

    // IMPORTANT: molti DB salvano default 0,0 => tutti i tavoli sovrapposti.
    const isZeroZero =
      Number.isFinite(rawX) &&
      Number.isFinite(rawY) &&
      rawX === 0 &&
      rawY === 0;

    const x = Number.isFinite(rawX) && !isZeroZero ? rawX : fx;
    const y = Number.isFinite(rawY) && !isZeroZero ? rawY : fy;
    const w = Math.max(MIN_TABLE_PX, safeNum(t.width, settings.tableSize));
    const h = Math.max(MIN_TABLE_PX, safeNum(t.height, settings.tableSize));

    return {
      id: t.id,
      table_number: safeNum(t.table_number, 0),
      table_label: t.table_label || `T${safeNum(t.table_number, 0)}`,
      area_id: t.area_id,
      status: (t.status as TableStatus) || "available",
      x,
      y,
      width: w,
      height: h,
      capacity: safeNum(t.capacity, 2),
      shape: (t.shape as "square" | "round") ?? "square",
      guests_count: t.guests_count ?? null,
      check_in_time: t.check_in_time ?? null,
      estimated_check_out: t.estimated_check_out ?? null,
      actual_check_out: t.actual_check_out ?? null,
      merged_with: t.merged_with || [],
      current_reservation_id: t.current_reservation_id ?? null,
      fully_seated: !!t.fully_seated,
      fully_seated_at: t.fully_seated_at ?? null,
    };
  };

  const applyIncomingTableDeepLink = (enrichedTables: Table[]) => {
    if (typeof window === "undefined") return;

    const p = new URLSearchParams(window.location.search);
    const urlAreaId = p.get("areaId");
    const urlTableId = p.get("tableId");
    const urlTableNumber = p.get("tableNumber");
    const urlReservationId = p.get("reservationId");

    if (urlReservationId) {
      setQuickAssignResId(urlReservationId);
      setDockOpen(true);
    }

    let found: Table | null = null;

    if (urlTableId) {
      found = enrichedTables.find((x) => x.id === urlTableId) || null;
    }

    if (!found && urlTableNumber) {
      const tn = safeNum(urlTableNumber, NaN);

      if (Number.isFinite(tn)) {
        const candidates = enrichedTables.filter((x) => x.table_number === tn);

        found =
          (urlAreaId
            ? candidates.find((x) => x.area_id === urlAreaId)
            : null) ||
          candidates[0] ||
          null;
      }
    }

    if (!found) return;

    setSelectedArea(urlAreaId || found.area_id);
    setSettings((prev) => ({ ...prev, viewAll: false }));
    setSelectedTableId(found.id);
    setActiveTableId(found.id);
    setDrawerOpen(true);
    pendingSelectRef.current = null;
  };

    useEffect(() => {
    const urlAreaId = searchParams.get("areaId");
    const urlTableId = searchParams.get("tableId");
    const urlTableNumber = searchParams.get("tableNumber");
    const urlReservationId = searchParams.get("reservationId");

    const hasTableDeepLink = Boolean(urlAreaId || urlTableId || urlTableNumber);
    const hasReservationDeepLink = Boolean(urlReservationId);

    if (!hasTableDeepLink && !hasReservationDeepLink) return;

    const signature = searchParams.toString();
    if (incomingTableDeepLinkSignatureRef.current === signature) return;

    if (urlReservationId) {
      setQuickAssignResId(urlReservationId);
      setDockOpen(true);
    } else {
      setQuickAssignResId(null);
    }

    if (!tables.length && hasTableDeepLink) return;

    let found: Table | null = null;

    if (urlTableId) {
      found = tables.find((table) => table.id === urlTableId) || null;
    }

    if (!found && urlTableNumber) {
      const tableNumber = safeNum(urlTableNumber, NaN);

      if (Number.isFinite(tableNumber)) {
        const candidates = tables.filter(
          (table) => table.table_number === tableNumber,
        );

        found =
          (urlAreaId
            ? candidates.find((table) => table.area_id === urlAreaId)
            : null) ||
          candidates[0] ||
          null;
      }
    }

    if (hasTableDeepLink && !found) return;

    incomingTableDeepLinkSignatureRef.current = signature;

    if (found) {
      setMode("operator");
      setOperatorMode(true);
      setContextMenu(null);
      setAssignPanel(null);
      setHoverCard(null);

      setSelectedArea(urlAreaId || found.area_id);
      setSettings((prev) => ({ ...prev, viewAll: false }));
      setSelectedTableId(found.id);
      setActiveTableId(found.id);
      setDrawerOpen(true);
      pendingSelectRef.current = null;

      window.setTimeout(() => {
        fitToTables([found], { padding: 240, force: true });
      }, 80);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, tables]);

  const getRenderBoxForTable = useCallback(
    (t: Table) => {
      const baseW = Math.max(
        MIN_TABLE_PX,
        safeNum(t.width, settings.tableSize),
      );
      const baseH = Math.max(
        MIN_TABLE_PX,
        safeNum(t.height, settings.tableSize),
      );

      if (t.shape === "round") {
        const s = Math.max(baseW, baseH);
        const dx = (s - baseW) / 2;
        const dy = (s - baseH) / 2;
        return { x: t.x - dx, y: t.y - dy, w: s, h: s, r: 14 };
      }

      return { x: t.x, y: t.y, w: baseW, h: baseH, r: 18 };
    },
    [settings.tableSize],
  );

  const computeBBox = useCallback(
    (list: Table[]) => {
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;

      list.forEach((t) => {
        const b = getRenderBoxForTable(t);
        minX = Math.min(minX, b.x);
        minY = Math.min(minY, b.y);
        maxX = Math.max(maxX, b.x + b.w);
        maxY = Math.max(maxY, b.y + b.h);
      });

      if (!Number.isFinite(minX)) return null;

      return { minX, minY, maxX, maxY, w: maxX - minX, h: maxY - minY };
    },
    [getRenderBoxForTable],
  );

  const fitToTables = (
    list: Table[],
    opts?: { padding?: number; force?: boolean },
  ) => {
    const el = viewportRef.current;
    if (!el) return;
    if (!list.length) return;

    const bbox = computeBBox(list);
    if (!bbox) return;

    const padding = opts?.padding ?? 70;
    const vw = el.clientWidth;
    const vh = el.clientHeight;
    const safeW = Math.max(1, bbox.w);
    const safeH = Math.max(1, bbox.h);

    const nextZoom = clamp(
      Math.min((vw - padding * 2) / safeW, (vh - padding * 2) / safeH),
      0.5,
      2,
    );

    const cx = bbox.minX + safeW / 2;
    const cy = bbox.minY + safeH / 2;
    const nextPanX = vw / 2 - cx * nextZoom;
    const nextPanY = vh / 2 - cy * nextZoom;

    setSettings((p) => ({ ...p, zoomLevel: nextZoom }));
    setPanOffset({ x: nextPanX, y: nextPanY });
  };

  // --- VIEWPORT SIZE (serve per far coprire la griglia tutto lo schermo) ---
  const [viewportPx, setViewportPx] = useState({ w: 0, h: 0 });

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;

    const update = () => {
      setViewportPx({
        w: el.clientWidth || 0,
        h: el.clientHeight || 0,
      });
    };

    update();

    const ro = new ResizeObserver(update);
    ro.observe(el);

    window.addEventListener("resize", update);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", update);
    };
  }, []);

  const stageSize = useMemo(() => {
    const zoom = Math.max(0.2, settings.zoomLevel || 1);

    // ✅ minimo stage "in coordinate mondo" per coprire TUTTO il viewport visibile
    const minWFromViewport = viewportPx.w
      ? Math.ceil(viewportPx.w / zoom) + 80
      : 0;
    const minHFromViewport = viewportPx.h
      ? Math.ceil(viewportPx.h / zoom) + 80
      : 0;

    if (!tables.length) {
      return {
        w: Math.max(1800, minWFromViewport || 1800),
        h: Math.max(1100, minHFromViewport || 1100),
      };
    }

    const bbox = computeBBox(tables);
    const pad = 660;

    if (!bbox) {
      return {
        w: Math.max(1800, minWFromViewport || 1800),
        h: Math.max(1100, minHFromViewport || 1100),
      };
    }

    const w = Math.max(1800, minWFromViewport || 0, Math.ceil(bbox.maxX + pad));
    const h = Math.max(1100, minHFromViewport || 0, Math.ceil(bbox.maxY + pad));
    return { w, h };
  }, [tables, settings.zoomLevel, viewportPx.w, viewportPx.h, computeBBox]);

  /**
   * ============================================================
   * RELOAD HELPER (used on rollback)
   * ============================================================
   */

  const reloadCoreData = async () => {
    const [areasRes, tablesRes] = await Promise.all([
      selectWithOptionalTenant({
        table: "restaurant_areas",
        select: "*",
        tenantId,
        order: { column: "name", ascending: true },
      }),
      selectWithOptionalTenant({
        table: "table_occupancy",
        select: "*",
        tenantId,
        order: { column: "table_number", ascending: true },
      }),
    ]);

    if (areasRes.data) {
      setAreas(areasRes.data as any);
      areasRef.current = areasRes.data as any;
      if ((areasRes.data as any[]).length > 0) {
        setSelectedArea((prev) => prev || (areasRes.data as any[])[0].id);
      }
    }

    if (tablesRes.data) {
      const enriched: Table[] = (tablesRes.data as any[]).map(
        (row: any, idx: number) => mapOccupancyRowToTable(row, idx),
      );
      setTables(enriched);

      applyIncomingTableDeepLink(enriched);

      if (pendingSelectRef.current?.tableNumber) {
        const tn = pendingSelectRef.current.tableNumber;
        const found = enriched.find((x) => x.table_number === tn);
        if (found) {
          setSelectedTableId(found.id);
          setActiveTableId(found.id);
          setDrawerOpen(true);
          setSelectedArea(found.area_id);
          setSettings((prev) => ({ ...prev, viewAll: false }));
        }
        pendingSelectRef.current = null;
      }
    }

    await loadTodayReservations(
      areasRes.data ? (areasRes.data as any) : undefined,
    );
  };

  /**
   * ============================================================
   * PATCH HELPER (optimistic + tenant-safe + schema-safe)
   * ============================================================
   */

  const patchTableRow = async (
    tableId: string,
    payload: Partial<Table>,
    eventType?: string,
    source = "floorplan",
  ) => {
    // 1) Optimistic UI
    setTables((prev) =>
      prev.map((t) => (t.id === tableId ? { ...t, ...(payload as any) } : t)),
    );

    // 2) Clean payload: no undefined, Date -> ISO
    const cleaned: Record<string, any> = {};
    for (const [k, v] of Object.entries(payload as any)) {
      if (v === undefined) continue;
      cleaned[k] = v instanceof Date ? v.toISOString() : v;
    }

    /**
     * 3) Whitelist colonne reali:
     * ✅ FIX: include anche x/y, width/height, shape, table_label
     * così il layout (drag) e le label persistono su table_occupancy.
     *
     * Se in un DB "vecchio" qualche colonna non esiste, basta rimuoverla da qui.
     */
    const OCCUPANCY_COLS = new Set([
      "id",
      "table_number",
      "table_label",
      "area_id",
      "status",
      "x",
      "y",
      "width",
      "height",
      "shape",
      "capacity",
      "merged_with",
      "current_reservation_id",
      "check_in_time",
      "estimated_check_out",
      "actual_check_out",
      "guests_count",
      "fully_seated",
      "fully_seated_at",
      "restaurant_id",
      "updated_at",
    ]);

    const allowed: Record<string, any> = {};
    const dropped: string[] = [];

    for (const [k, v] of Object.entries(cleaned)) {
      if (!OCCUPANCY_COLS.has(k)) {
        dropped.push(k);
        continue;
      }
      allowed[k] = v;
    }

    if (dropped.length) {
      console.warn(
        "[patchTableRow] campi ignorati (non presenti in table_occupancy):",
        dropped,
      );
    }

    // Se non resta nulla di aggiornabile sul DB, evita chiamata
    if (Object.keys(allowed).length === 0) return;

    try {
      const run = async (withTenant: boolean) => {
        let q: any = sb
          .from("table_occupancy")
          .update(allowed as any)
          .eq("id", tableId);

        if (withTenant && tenantId) q = q.eq("restaurant_id", tenantId);

        return await q.select("id").maybeSingle();
      };

      let res = tenantId ? await run(true) : await run(false);

      // fallback se restaurant_id non esiste (in DB diversi)
      if (res.error && tenantId) {
        const msg = (res.error as any)?.message || "";
        if (
          msg.toLowerCase().includes("restaurant_id") &&
          msg.toLowerCase().includes("column")
        ) {
          res = await run(false);
        }
      }

      if (res.error) {
        logSbError("patchTableRow", res.error, { tableId, eventType, source });
        await reloadCoreData();
        return;
      }

      if (eventType) await logTableEvent(tableId, eventType, source);
    } catch (e) {
      console.error("patchTableRow fatal:", e);
      await reloadCoreData();
    }
  };

  /**
   * ============================================================
   * LAYOUT DATA (minimizzato anti payload enorme)
   * ============================================================
   */

  const toLayoutData = (list: Table[]) =>
    list.map((t) => ({
      id: t.id,
      x: safeNum(t.x, 0),
      y: safeNum(t.y, 0),
      width: Math.max(MIN_TABLE_PX, safeNum(t.width, settings.tableSize)),
      height: Math.max(MIN_TABLE_PX, safeNum(t.height, settings.tableSize)),
      shape: (t.shape as "square" | "round") ?? "square",
      table_label: t.table_label || `T${t.table_number}`,
    }));
  const normalizeReservationStatusIfInvalid = async (
    reservationId: string,
    ctx: string,
  ) => {
    try {
      const run = async (withTenant: boolean) => {
        const sb: any = supabase as any;

        let q: any = sb
          .from("reservations")
          .select("id,status")
          .eq("id", reservationId)
          .limit(1);
        if (withTenant && tenantId) q = q.eq("restaurant_id", tenantId);
        return await q.maybeSingle();
      };

      let res = tenantId ? await run(true) : await run(false);
      if (res.error && tenantId) {
        const msg = String((res.error as any)?.message || "");
        if (
          msg.toLowerCase().includes("restaurant_id") &&
          msg.toLowerCase().includes("column")
        ) {
          res = await run(false);
        }
      }

      if (res.error) {
        logSbError(`${ctx}:selectStatus`, res.error, { reservationId });
        return false;
      }

      const current = (res.data as any)?.status;
      if (!current || isAllowedReservationStatus(current)) return false;

      const next = "confirmed";
      const upd = await updateWithOptionalTenant({
        table: "reservations",
        tenantId,
        where: { column: "id", value: reservationId },
        payload: { status: next },
      });

      if (upd.error) {
        logSbError(`${ctx}:normalizeStatus`, upd.error, {
          reservationId,
          from: current,
          to: next,
        });
        return false;
      }

      console.warn(`[${ctx}] normalized invalid reservations.status`, {
        reservationId,
        from: current,
        to: next,
      });

      return true;
    } catch (e) {
      logSbError(`${ctx}:normalizeFatal`, e);
      return false;
    }
  };

  const updateReservationSafely = async (args: {
    reservationId: string;
    payload: Record<string, any>;
    expectedTableNumber?: number | null;
    ctx: string;
  }) => {
    const { reservationId, payload, expectedTableNumber, ctx } = args;

    const guard = (q: any) => {
      if (expectedTableNumber === undefined) return q;
      if (expectedTableNumber === null)
        return q.is("table_number" as any, null);
      if (Number.isFinite(Number(expectedTableNumber))) {
        return q.eq("table_number" as any, Number(expectedTableNumber));
      }
      return q;
    };

    const run = async (withTenant: boolean) => {
      // TS2589 (type instantiation too deep) can happen with typed supabase-js chains.
      // Cast to any at the edge to keep compile time stable.
      const sb: any = supabase as any;

      let q: any = sb
        .from("reservations")
        .update(payload as any)
        .eq("id", reservationId);

      q = guard(q);
      if (withTenant && tenantId) q = q.eq("restaurant_id", tenantId);

      // select per capire se la guard ha bloccato (0 rows) e per debug.
      return await q.select("id").maybeSingle();
    };

    let res = tenantId ? await run(true) : await run(false);

    if (res.error && tenantId) {
      const msg = String((res.error as any)?.message || "");
      if (
        msg.toLowerCase().includes("restaurant_id") &&
        msg.toLowerCase().includes("column")
      ) {
        res = await run(false);
      }
    }

    // Se esistono righe legacy con status invalido, ogni UPDATE fallisce (23514).
    if (res.error && String((res.error as any)?.code || "") === "23514") {
      const fixed = await normalizeReservationStatusIfInvalid(
        reservationId,
        ctx,
      );
      if (fixed) {
        res = tenantId ? await run(true) : await run(false);
        if (res.error && tenantId) {
          const msg = String((res.error as any)?.message || "");
          if (
            msg.toLowerCase().includes("restaurant_id") &&
            msg.toLowerCase().includes("column")
          ) {
            res = await run(false);
          }
        }
      }
    }

    if (res.error) {
      logSbError(`${ctx}:updateReservation`, res.error, { reservationId });
      return { ok: false as const, error: res.error };
    }

    // 0 righe aggiornate => concurrency guard
    if (!res.data) {
      const err = {
        code: "CONCURRENCY",
        message: "Prenotazione modificata da un altro operatore.",
      };
      console.warn(`[${ctx}] concurrency guard blocked update`, {
        reservationId,
        expectedTableNumber,
      });
      return { ok: false as const, error: err };
    }

    return { ok: true as const, data: res.data };
  };

  /**
   * ============================================================
   * ANTI TAVOLO CHE NON TORNA VERDE (clear reservation.table_number)
   * ============================================================
   */

  const clearReservationTableNumber = async (
    rId: string,
    expectedTableNumber?: number | null,
  ) => {
    const expected =
      expectedTableNumber === undefined
        ? undefined
        : expectedTableNumber == null
          ? null
          : Number(expectedTableNumber);

    const res = await updateReservationSafely({
      reservationId: rId,
      payload: { table_number: null },
      expectedTableNumber: expected,
      ctx: "clearReservationTableNumber",
    });

    if (!res.ok) {
      console.warn(
        "clearReservationTableNumber failed:",
        formatSbError(res.error),
      );
      return false;
    }

    return true;
  };
  /**
   * ============================================================
   * ASSEGNA / SPOSTA / SGANCIA PRENOTAZIONI (OGGI, dati reali)
   * ============================================================
   */

  const findPrevTableForReservation = (r: ReservationMini): Table | null => {
    const byId = tables.find((t) => t.current_reservation_id === r.id) || null;
    if (byId) return byId;

    if (r.table_number == null) return null;

    const tn = Number(r.table_number);
    const list = tables.filter((t) => Number(t.table_number) === tn);

    if (!list.length) return null;

    const found =
      list.find((t) =>
        sameArea(r.area, getAreaNameById(areasRef.current, t.area_id)),
      ) ||
      list[0] ||
      null;

    return found;
  };

  /**
   * ============================================================
   * DETACH RESERVATION FROM TABLE
   * ============================================================
   */

  const detachReservationFromTable = async (t: Table) => {
    const r = getReservationForTable(t);
    if (!r) {
      alert("Nessuna prenotazione da sganciare su questo tavolo.");
      return;
    }

    if (
      !confirm(
        `Sganciare la prenotazione "${r.name || "Ospite"}" dal tavolo #${t.table_number}?`,
      )
    )
      return;

    setAssignBusy(true);

    try {
      // 1) reservations.table_number = null (tenant-safe + optional column)
      const ok = await clearReservationTableNumber(r.id, t.table_number);
      if (!ok) {
        await reloadCoreData();
        alert(
          "Impossibile sganciare: prenotazione modificata altrove o record legacy con status invalido. Ho ricaricato i dati.",
        );
        return;
      }

      // 2) tavolo torna available
      await patchTableRow(
        t.id,
        {
          status: "available",
          current_reservation_id: null,
          guests_count: null,
          check_in_time: null,
          estimated_check_out: null,
          actual_check_out: new Date().toISOString(),
          fully_seated: false,
          fully_seated_at: null,
        } as any,
        "detach_reservation",
        "assign",
      );

      await loadTodayReservations();
    } catch (e) {
      console.error("detachReservationFromTable error:", e);
      await reloadCoreData();
      alert(
        `Errore sgancio: ${formatSbError(e) || ""}`.trim() ||
          "Errore sgancio, ho ricaricato i dati.",
      );
    } finally {
      setAssignBusy(false);
    }
  };

  /**
   * ============================================================
   * ASSIGN RESERVATION TO TABLE
   * ============================================================
   */

  const assignReservationToTable = async (t: Table, reservationId: string) => {
    if (!reservationId) return;

    const r =
      reservationsById[reservationId] ||
      todayReservations.find((x) => x.id === reservationId) ||
      null;

    if (!r) {
      alert("Prenotazione non trovata.");
      return;
    }

    if (r.table_number != null) {
      const areaName = getAreaNameById(areasRef.current, t.area_id);
      const currentKey = resKey(r.area, r.table_number);
      const targetKey = resKey(areaName, t.table_number);

      if (currentKey && targetKey && currentKey === targetKey) {
        alert("Questa prenotazione è già assegnata a questo tavolo.");
        return;
      }
    }

    const prevTable = findPrevTableForReservation(r);
    const prevWasDifferent = !!prevTable && prevTable.id !== t.id;

    const targetAreaName = getAreaNameById(areasRef.current, t.area_id) || null;
    const mustUpdateArea = targetAreaName
      ? !sameArea(r.area, targetAreaName)
      : false;

    setAssignBusy(true);

    try {
      // 1) Aggiorna prenotazione (sorgente verità) - tenant-safe + anti-collisione
      const payload: any = {
        table_number: Number(t.table_number),
        ...(mustUpdateArea ? { area: targetAreaName } : {}),
      };

      const expectedPrev =
        r.table_number == null ? null : Number(r.table_number);

      const resUpdate = await updateReservationSafely({
        reservationId: r.id,
        payload,
        expectedTableNumber: expectedPrev,
        ctx: "assignReservationToTable",
      });

      if (!resUpdate.ok) {
        const code = String((resUpdate.error as any)?.code || "");
        if (code === "CONCURRENCY") {
          await reloadCoreData();
          alert(
            "Assegnazione bloccata: la prenotazione è stata modificata da un altro operatore. Ho ricaricato i dati.",
          );
          return;
        }
        throw resUpdate.error;
      }

      // 2) Tavolo target = occupied + link reservation
      await patchTableRow(
        t.id,
        {
          status: "reserved",
          current_reservation_id: r.id,
          guests_count: typeof r.pax === "number" ? r.pax : null,
          check_in_time: null,
          actual_check_out: null,
        } as any,
        "assign_reservation",
        "assign",
      );

      // 3) Se proveniva da un altro tavolo, libera quello
      if (prevWasDifferent && prevTable) {
        await patchTableRow(
          prevTable.id,
          {
            status: "available",
            current_reservation_id: null,
            guests_count: null,
            check_in_time: null,
            estimated_check_out: null,
            actual_check_out: new Date().toISOString(),
            fully_seated: false,
            fully_seated_at: null,
          } as any,
          "auto_free_prev_table",
          "assign",
        );
      }

      await loadTodayReservations();
    } catch (e) {
      console.error("assignReservationToTable error:", e);
      await reloadCoreData();
      alert(
        `Errore assegnazione/spostamento: ${formatSbError(e) || ""}`.trim() ||
          "Errore assegnazione/spostamento, ho ricaricato i dati.",
      );
    } finally {
      setAssignBusy(false);
    }
  };

  assignReservationToTableRef.current = assignReservationToTable;

  /**
   * ============================================================
   * FETCH DATA on mount
   * ============================================================
   */

  useEffect(() => {
    let mounted = true;

    // ✅ IMPORTANT: evita query "globali" quando tenantId non è ancora pronto
    if (!tenantId) {
      return () => {
        mounted = false;
      };
    }

    const fetchData = async () => {
      try {
        const [areasRes, tablesRes] = await Promise.all([
          selectWithOptionalTenant({
            table: "restaurant_areas",
            select: "*",
            tenantId,
            order: { column: "name", ascending: true },
          }),
          selectWithOptionalTenant({
            table: "table_occupancy",
            select: "*",
            tenantId,
            order: { column: "table_number", ascending: true },
          }),
        ]);

        if (!mounted) return;

        if (areasRes.data) {
          setAreas(areasRes.data as any);
          areasRef.current = areasRes.data as any;
          if ((areasRes.data as any[]).length > 0) {
            setSelectedArea((prev) => prev || (areasRes.data as any[])[0].id);
          }
        }

        if (tablesRes.data) {
          const enriched: Table[] = (tablesRes.data as any[]).map(
            (row: any, idx: number) => mapOccupancyRowToTable(row, idx),
          );
          setTables(enriched);

          applyIncomingTableDeepLink(enriched);

          if (pendingSelectRef.current?.tableNumber) {
            const tn = pendingSelectRef.current.tableNumber;
            const found = enriched.find((x) => x.table_number === tn);
            if (found) {
              setSelectedTableId(found.id);
              setActiveTableId(found.id);
              setDrawerOpen(true);
              setSelectedArea(found.area_id);
              setSettings((prev) => ({ ...prev, viewAll: false }));
            }
            pendingSelectRef.current = null;
          }
        }

        await loadTodayReservations();
      } catch (error) {
        console.error("Errore caricamento:", error);
      }
    };

    fetchData();

    return () => {
      mounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tenantId]);

  /**
   * ============================================================
   * REALTIME: table_occupancy (tenant-safe with fallback)
   * ============================================================
   */

  useEffect(() => {
    // ✅ IMPORTANT: non iscriverti in modalità "ALL" se tenantId non è pronto
    if (!tenantId) return;

    let channel: any = null;
    let fallbackChannel: any = null;

    const passesTenant = (row: any) => {
      // se la colonna non esiste (DB vecchio), non filtriamo
      const rid = row?.restaurant_id;
      if (!rid) return true;
      return String(rid) === String(tenantId);
    };

    const handler = (payload: any) => {
      const newRow: any = payload.new;
      const oldRow: any = payload.old;

      // ✅ se stiamo ricevendo eventi "globali" (fallback senza filter), scarta altri tenant
      if (
        (payload.eventType === "INSERT" || payload.eventType === "UPDATE") &&
        newRow
      ) {
        if (!passesTenant(newRow)) return;
      }
      if (payload.eventType === "DELETE" && oldRow) {
        if (!passesTenant(oldRow)) return;
      }

      setTables((prev) => {
        if (payload.eventType === "INSERT" || payload.eventType === "UPDATE") {
          if (!newRow) return prev;

          const exists = prev.find((t) => t.id === newRow.id);

          if (exists) {
            return prev.map((t) =>
              t.id === newRow.id
                ? {
                    ...t,
                    status: (newRow as any).status ?? t.status,
                    guests_count:
                      (newRow as any).guests_count ?? t.guests_count,
                    check_in_time:
                      (newRow as any).check_in_time ?? t.check_in_time,
                    estimated_check_out:
                      (newRow as any).estimated_check_out ??
                      t.estimated_check_out,
                    actual_check_out:
                      (newRow as any).actual_check_out ?? t.actual_check_out,
                    current_reservation_id:
                      (newRow as any).current_reservation_id ??
                      t.current_reservation_id,
                    fully_seated:
                      (newRow as any).fully_seated ?? t.fully_seated,
                    fully_seated_at:
                      (newRow as any).fully_seated_at ?? t.fully_seated_at,
                    table_label: (newRow as any).table_label ?? t.table_label,
                    capacity: (newRow as any).capacity ?? t.capacity,
                    area_id: (newRow as any).area_id ?? t.area_id,
                    shape:
                      ((newRow as any).shape as "square" | "round") ?? t.shape,
                    width: Math.max(
                      MIN_TABLE_PX,
                      safeNum((newRow as any).width, t.width),
                    ),
                    height: Math.max(
                      MIN_TABLE_PX,
                      safeNum((newRow as any).height, t.height),
                    ),
                    x: Number.isFinite(safeNum((newRow as any).x, NaN))
                      ? (newRow as any).x
                      : t.x,
                    y: Number.isFinite(safeNum((newRow as any).y, NaN))
                      ? (newRow as any).y
                      : t.y,
                    merged_with: (newRow as any).merged_with ?? t.merged_with,
                  }
                : t,
            );
          }

          const idx = prev.length;
          const gap = Math.max(
            MIN_TABLE_PX + 26,
            (settings.tableSize || 74) + 28,
          );
          const cols = 10;
          const fx = 120 + (idx % cols) * gap;
          const fy = 120 + Math.floor(idx / cols) * gap;

          const rawX = safeNum((newRow as any).x, NaN);
          const rawY = safeNum((newRow as any).y, NaN);
          const isZeroZero =
            Number.isFinite(rawX) &&
            Number.isFinite(rawY) &&
            rawX === 0 &&
            rawY === 0;

          return [
            ...prev,
            {
              id: newRow.id,
              table_number: safeNum((newRow as any).table_number, 0),
              table_label:
                (newRow as any).table_label ??
                `T${safeNum((newRow as any).table_number, 0)}`,
              area_id: (newRow as any).area_id,
              status: (newRow as any).status ?? "available",
              x: Number.isFinite(rawX) && !isZeroZero ? rawX : fx,
              y: Number.isFinite(rawY) && !isZeroZero ? rawY : fy,
              width: Math.max(
                MIN_TABLE_PX,
                safeNum((newRow as any).width, settings.tableSize),
              ),
              height: Math.max(
                MIN_TABLE_PX,
                safeNum((newRow as any).height, settings.tableSize),
              ),
              capacity: safeNum((newRow as any).capacity, 2),
              shape: ((newRow as any).shape as "square" | "round") ?? "square",
              guests_count: (newRow as any).guests_count ?? null,
              check_in_time: (newRow as any).check_in_time ?? null,
              estimated_check_out: (newRow as any).estimated_check_out ?? null,
              actual_check_out: (newRow as any).actual_check_out ?? null,
              current_reservation_id:
                (newRow as any).current_reservation_id ?? null,
              fully_seated: (newRow as any).fully_seated ?? null,
              fully_seated_at: (newRow as any).fully_seated_at ?? null,
              merged_with: (newRow as any).merged_with ?? [],
            } as Table,
          ];
        }

        if (payload.eventType === "DELETE") {
          if (!oldRow) return prev;
          return prev.filter((t) => t.id !== oldRow.id);
        }

        return prev;
      });
    };

    const subscribeWithFilter = (useTenantFilter: boolean) => {
      const cfg: any = {
        event: "*",
        schema: "public",
        table: "table_occupancy",
      };

      if (useTenantFilter && tenantId) {
        cfg.filter = `restaurant_id=eq.${tenantId}`;
      }

      const chName =
        useTenantFilter && tenantId
          ? `table_occupancy_realtime_${tenantId}`
          : `table_occupancy_realtime_fallback_${tenantId}`;

      const ch = supabase
        .channel(chName)
        .on("postgres_changes", cfg, handler)
        .subscribe((status: any) => {
          if (status === "CHANNEL_ERROR" && useTenantFilter) {
            try {
              supabase.removeChannel(ch);
            } catch {}
            // fallback senza filter (DB senza restaurant_id / realtime filter non supportato)
            fallbackChannel = subscribeWithFilter(false);
          }
        });

      return ch;
    };

    channel = subscribeWithFilter(true);

    return () => {
      try {
        if (channel) supabase.removeChannel(channel);
      } catch {}
      try {
        if (fallbackChannel) supabase.removeChannel(fallbackChannel);
      } catch {}
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tenantId]);

  /**
   * ============================================================
   * REALTIME: reservations (oggi, aggiorna "rimaste" live)
   * ============================================================
   */

  useEffect(() => {
    // ✅ IMPORTANT: non iscriverti in modalità "ALL" se tenantId non è pronto
    if (!tenantId) return;

    let channel: any = null;
    let fallbackChannel: any = null;
    let tmr: any = null;

    const passesTenant = (row: any) => {
      const rid = row?.restaurant_id;
      if (!rid) return true;
      return String(rid) === String(tenantId);
    };

    const scheduleReload = () => {
      if (tmr) clearTimeout(tmr);
      tmr = setTimeout(() => {
        loadTodayReservations();
      }, 250);
    };

    const handler = (payload: any) => {
      const row = payload.new || payload.old;
      if (!row) return;

      // ✅ se arriva roba "globale" in fallback, scarta altri tenant
      if (!passesTenant(row)) return;

      if ((row as any).date !== todayISO) return;
      scheduleReload();
    };

    const subscribeWithFilter = (useTenantFilter: boolean) => {
      const cfg: any = {
        event: "*",
        schema: "public",
        table: "reservations",
      };

      if (useTenantFilter && tenantId) {
        cfg.filter = `restaurant_id=eq.${tenantId}`;
      }

      const chName =
        useTenantFilter && tenantId
          ? `reservations_today_${tenantId}`
          : `reservations_today_fallback_${tenantId}`;

      const ch = supabase
        .channel(chName)
        .on("postgres_changes", cfg, handler)
        .subscribe((status: any) => {
          if (status === "CHANNEL_ERROR" && useTenantFilter) {
            try {
              supabase.removeChannel(ch);
            } catch {}
            fallbackChannel = subscribeWithFilter(false);
          }
        });

      return ch;
    };

    channel = subscribeWithFilter(true);

    return () => {
      try {
        if (channel) supabase.removeChannel(channel);
      } catch {}
      try {
        if (fallbackChannel) supabase.removeChannel(fallbackChannel);
      } catch {}
      try {
        if (tmr) clearTimeout(tmr);
      } catch {}
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tenantId, todayISO]);

  /**
   * ============================================================
   * KEYBOARD SHORTCUTS
   * ============================================================
   */

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setContextMenu(null);
        setShowSettings(false);
        setShowEditLabel(false);
        setDrawerOpen(false);
        setAssignPanel(null);
        return;
      }

      if (e.key.toLowerCase() === "o") setMode("operator");
      if (e.key.toLowerCase() === "l") setMode("layout");
      if (e.key.toLowerCase() === "g")
        setSettings((p) => ({ ...p, showGrid: !p.showGrid }));

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "0") {
        e.preventDefault();
        const base =
          settings.viewAll || !selectedArea
            ? tables
            : tables.filter((t) => t.area_id === selectedArea);
        fitToTables(base, { padding: 70, force: true });
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tables, selectedArea, settings.viewAll]);
  /**
   * ============================================================
   * DERIVED LISTS
   * ============================================================
   */

  const filteredTablesBase = useMemo(() => {
    const base = settings.viewAll
      ? tables
      : selectedArea
        ? tables.filter((t) => t.area_id === selectedArea)
        : [];

    let out = base;

    if (statusFilter !== "all") {
      out = out.filter((t) => t.status === statusFilter);
    }

    const q = search.trim().toLowerCase();
    if (q) {
      out = out.filter((t) => {
        const label = (t.table_label || "").toLowerCase();
        const num = String(t.table_number);
        return label.includes(q) || num.includes(q);
      });
    }

    return [...out].sort((a, b) => a.table_number - b.table_number);
  }, [tables, settings.viewAll, selectedArea, statusFilter, search]);

  const visibleTables = filteredTablesBase;

  useEffect(() => {
    if (didInitialFitRef.current) return;
    if (!visibleTables.length) return;
    if (!viewportRef.current) return;

    didInitialFitRef.current = true;
    fitToTables(visibleTables, { padding: 80, force: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visibleTables.length]);

  useEffect(() => {
    if (!visibleTables.length) return;
    if (!viewportRef.current) return;
    if (isDragging || isPanning) return;

    fitToTables(visibleTables, { padding: 80 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedArea, settings.viewAll]);

  /**
   * ============================================================
   * DRAG + PAN
   * ============================================================
   */

  const handleBackgroundMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (dragMode === "pan") {
      setIsPanning(true);
      setPanStart({
        x: e.clientX - panOffset.x,
        y: e.clientY - panOffset.y,
      });
    }
  };

  const handleBackgroundMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (isPanning && panStart) {
      setPanOffsetRaf({
        x: e.clientX - panStart.x,
        y: e.clientY - panStart.y,
      });
    }
  };

  const handleBackgroundMouseUp = () => {
    setIsPanning(false);
    setPanStart(null);
  };

  const snapToGrid = (value: number) =>
    Math.round(value / settings.gridSize) * settings.gridSize;

  const handleTableDrag = (
    tableId: string,
    e: React.MouseEvent<HTMLDivElement>,
  ) => {
    if (!isLayoutMode) return;
    if (isLocked) return;
    if (dragMode !== "move-table") return;

    setIsDragging(true);

    const startX = e.clientX;
    const startY = e.clientY;
    const table = tables.find((t) => t.id === tableId);

    if (!table) {
      setIsDragging(false);
      return;
    }

    const initialX = table.x;
    const initialY = table.y;
    let lastX = initialX;
    let lastY = initialY;

    let raf: number | null = null;
    let pending: { x: number; y: number } | null = null;

    const flush = () => {
      if (!pending) return;
      const { x, y } = pending;
      pending = null;
      setTables((prev) =>
        prev.map((t) => (t.id === tableId ? { ...t, x, y } : t)),
      );
    };

    const handleMouseMove = (moveEvent: MouseEvent) => {
      const z = zoomRef.current || 1;
      const deltaX = (moveEvent.clientX - startX) / z;
      const deltaY = (moveEvent.clientY - startY) / z;

      lastX = snapToGrid(initialX + deltaX);
      lastY = snapToGrid(initialY + deltaY);

      pending = { x: lastX, y: lastY };

      if (raf == null) {
        raf = window.requestAnimationFrame(() => {
          raf = null;
          flush();
        });
      }
    };

    const handleMouseUp = async () => {
      setIsDragging(false);
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);

      try {
        if (raf != null) window.cancelAnimationFrame(raf);
      } catch {}
      raf = null;
      flush();

      if (lastX === initialX && lastY === initialY) return;

      await patchTableRow(
        tableId,
        { x: lastX, y: lastY } as any,
        "move_table",
        "layout",
      );
    };

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
  };

  /**
   * ============================================================
   * ZOOM
   * ============================================================
   */

  const handleZoom = (delta: number) => {
    setSettings((prev) => ({
      ...prev,
      zoomLevel: clamp(prev.zoomLevel + delta, 0.5, 2),
    }));
  };

  const handleWheelZoom = (e: React.WheelEvent<HTMLDivElement>) => {
    if (!(e.ctrlKey || e.metaKey)) return;
    e.preventDefault();

    // PRO+: tuck dock during zoom for visibility
    pokeDockTuck(340);

    const el = viewportRef.current;
    if (!el) {
      const delta = e.deltaY > 0 ? -0.1 : 0.1;
      handleZoom(delta);
      return;
    }

    const rect = el.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;
    const oldZoom = zoomRef.current || 1;
    const oldPan = panRef.current;

    const delta = e.deltaY > 0 ? -0.1 : 0.1;
    const nextZoom = clamp(oldZoom + delta, 0.5, 2);

    const worldX = (mouseX - oldPan.x) / oldZoom;
    const worldY = (mouseY - oldPan.y) / oldZoom;
    const nextPanX = mouseX - worldX * nextZoom;
    const nextPanY = mouseY - worldY * nextZoom;

    setSettings((p) => ({ ...p, zoomLevel: nextZoom }));
    setPanOffset({ x: nextPanX, y: nextPanY });
  };

  /**
   * ============================================================
   * STATUS STYLES & CHROME
   * ============================================================
   */

  const getStatusStyles = (status: TableStatus) => {
    // NB: teniamo chip + un accento coerente con --accent-rgb
    // Il vero “WOW” lo fa il render del tavolo (scanner/overlay), non il fill aggressivo.

    const base = {
      ring: "ring-1 ring-white/10",
      glow: "shadow-[0_18px_52px_rgba(0,0,0,0.50)]",
      // ✅ fill coerente: usa sempre la variabile --accent-rgb (niente rgba hardcoded)
      fill: "bg-[linear-gradient(180deg,rgb(var(--accent-rgb)/0.34),rgb(var(--accent-rgb)/0.10))]",
      bar: "bg-white/0", // non usata (se la usi altrove non “sporca”)
      chip: "border-white/12 text-slate-100",
      accentRgb: "148 163 184",
    };

    switch (status) {
      case "available":
        return {
          ...base,
          accentRgb: "34 197 94",
          chip: "border-emerald-400/30 text-emerald-100",
          glow: "shadow-[0_18px_52px_rgba(0,0,0,0.50),0_0_26px_rgb(34_197_94/0.10)]",
        };

      case "occupied":
        return {
          ...base,
          accentRgb: "59 130 246",
          chip: "border-blue-400/30 text-blue-100",
          glow: "shadow-[0_18px_52px_rgba(0,0,0,0.50),0_0_26px_rgb(59_130_246/0.10)]",
        };

      case "arriving":
        return {
          ...base,
          accentRgb: "245 158 11",
          chip: "border-amber-400/30 text-amber-100",
          glow: "shadow-[0_18px_52px_rgba(0,0,0,0.50),0_0_28px_rgb(245_158_11/0.14)]",
        };

      case "reserved":
        return {
          ...base,
          accentRgb: "56 189 248",
          chip: "border-sky-400/30 text-sky-100",
          glow: "shadow-[0_18px_52px_rgba(0,0,0,0.50),0_0_26px_rgb(56_189_248/0.12)]",
        };

      case "unavailable":
        return {
          ...base,
          accentRgb: "148 163 184",
          chip: "border-slate-400/25 text-slate-100",
          fill: "bg-[linear-gradient(180deg,rgb(148_163_184/0.18),rgb(148_163_184/0.06))]",
          glow: "shadow-[0_18px_52px_rgba(0,0,0,0.50)]",
        };

      case "merged":
        return {
          ...base,
          accentRgb: "217 70 239",
          chip: "border-fuchsia-400/30 text-fuchsia-100",
          glow: "shadow-[0_18px_52px_rgba(0,0,0,0.50),0_0_28px_rgb(217_70_239/0.12)]",
        };

      case "extended_stay":
        return {
          ...base,
          accentRgb: "244 63 94",
          chip: "border-rose-400/30 text-rose-100",
          glow: "shadow-[0_18px_52px_rgba(0,0,0,0.50),0_0_28px_rgb(244_63_94/0.12)]",
        };

      default:
        return base;
    }
  };

  // ============================================================
  // OPENTABLE-LIKE TABLE GLYPH HELPERS (sedute intorno al tavolo)
  // ============================================================

  function clampNum(n: number, a: number, b: number) {
    return Math.max(a, Math.min(b, n));
  }

  function openTableSeatBasePx(w: number, h: number) {
    const m = Math.min(w, h);
    // 6..13px circa (stage coordinates) – più “fine” e moderno
    return clampNum(Math.round(m * 0.16), 6, 13);
  }

  function openTableSurfaceInsetPx(w: number, h: number) {
    const m = Math.min(w, h);
    // 12..36px: più respiro attorno al piano (sedute più leggibili)
    return clampNum(Math.round(m * 0.28), 12, 36);
  }

  function computeOpenTableSeats(capacity: number, w: number, h: number) {
    const cap = clampNum(Math.round(Number(capacity) || 0), 0, 16);
    const counts = { top: 0, bottom: 0, left: 0, right: 0 };
    if (cap <= 0) return counts;

    const horizontalLong = w >= h;
    const pattern = horizontalLong
      ? (["top", "bottom", "top", "bottom", "left", "right"] as const)
      : (["left", "right", "left", "right", "top", "bottom"] as const);

    for (let i = 0; i < cap; i++) {
      const side = pattern[i % pattern.length];
      (counts as any)[side] += 1;
    }

    // Tavolo 4 posti: 1 per lato (più leggibile)
    if (cap === 4) return { top: 1, bottom: 1, left: 1, right: 1 };

    return counts;
  }

  const tableChrome = isDark
    ? enterpriseChrome
      ? {
          // Enterprise: più contrasto, più "glass" ma pulito
          innerBg: "bg-slate-950/14",
          innerBorder: "border-white/12",
          textMain: "text-slate-50",
          textSub: "text-slate-100/90",
          textDim: "text-slate-400",
          glass: "backdrop-blur-md",
        }
      : {
          // Classic
          innerBg: "bg-slate-950/18",
          innerBorder: "border-white/10",
          textMain: "text-slate-50",
          textSub: "text-slate-200/80",
          textDim: "text-slate-400",
          glass: "backdrop-blur-md",
        }
    : enterpriseChrome
      ? {
          innerBg: "bg-white/75",
          innerBorder: "border-slate-900/10",
          textMain: "text-slate-900",
          textSub: "text-slate-900/80",
          textDim: "text-slate-500",
          glass: "backdrop-blur-md",
        }
      : {
          innerBg: "bg-white/70",
          innerBorder: "border-slate-900/10",
          textMain: "text-slate-900",
          textSub: "text-slate-700",
          textDim: "text-slate-500",
          glass: "backdrop-blur-md",
        };

  /**
   * ============================================================
   * CONTEXT MENU + ACTIONS
   * ============================================================
   */

  const handleRightClickTable = (
    e: React.MouseEvent<HTMLDivElement>,
    table: Table,
  ) => {
    e.preventDefault();
    setSelectedTableId(table.id);
    setContextMenu({ x: e.clientX, y: e.clientY, table });
  };

  const checkoutTable = async (arg: Table | string) => {
    const t =
      typeof arg === "string" ? tables.find((x) => x.id === arg) || null : arg;

    if (!t) return;

    setContextMenu(null);

    // ANTI BUG: pulisci anche reservations.table_number (se esiste)
    const r = getReservationForTable(t);

    if (r?.id) {
      const ok = await clearReservationTableNumber(r.id, t.table_number);
      if (!ok) {
        await reloadCoreData();
        alert(
          "Impossibile sganciare: prenotazione modificata altrove o record legacy con status invalido. Ho ricaricato i dati.",
        );
        return;
      }
    } else if (t.current_reservation_id) {
      await clearReservationTableNumber(
        t.current_reservation_id,
        t.table_number,
      );
    }

    await patchTableRow(
      t.id,
      {
        status: "available",
        guests_count: null,
        check_in_time: null,
        estimated_check_out: null,
        actual_check_out: new Date().toISOString(),
        current_reservation_id: null,
        fully_seated: false,
        fully_seated_at: null,
      },
      "checkout",
      "floorplan",
    );

    await loadTodayReservations();
  };

  const updateTableStatus = async (
    tableId: string,
    status: TableStatus,
    source = "floorplan",
  ) => {
    setContextMenu(null);

    // Se "Libera", comportati come checkout completo
    if (status === "available") {
      await checkoutTable(tableId);
      return;
    }

    const current = tables.find((t) => t.id === tableId) || null;
    const payload: Partial<Table> = { status } as any;

    if (status === "occupied") {
      payload.check_in_time =
        current?.check_in_time ?? new Date().toISOString();
      payload.actual_check_out = null;
    }

    await patchTableRow(tableId, payload, `status:${status}`, source);
  };

  const setGuests = async (tableId: string, nextGuests: number) => {
    const clampedGuests = Math.max(0, nextGuests);
    await patchTableRow(
      tableId,
      { guests_count: clampedGuests } as any,
      `guests:${clampedGuests}`,
      "floorplan",
    );
  };

  const openEditLabel = (table: Table) => {
    if (!isLayoutMode) return;
    setEditingTable(table);
    setShowEditLabel(true);
  };

  const handleSaveLabel = async () => {
    if (!editingTable) return;

    try {
      await patchTableRow(
        editingTable.id,
        { table_label: editingTable.table_label } as any,
        "label_change",
        "floorplan",
      );
      setShowEditLabel(false);
      setEditingTable(null);
    } catch (error) {
      console.error("Errore salvataggio etichetta:", error);
      alert("Errore nel salvataggio etichetta");
    }
  };

  /**
   * ============================================================
   * LAYOUT ACTIONS
   * ============================================================
   */

  const saveLayout = async () => {
    if (!selectedArea) {
      alert("Seleziona una area prima di salvare il layout.");
      return;
    }

    setSavingLayout(true);

    try {
      const base =
        selectedArea && !settings.viewAll
          ? tables.filter((t) => t.area_id === selectedArea)
          : tables;

      const areaName = areas.find((a) => a.id === selectedArea)?.name || "Area";

      const name =
        (layoutName || "").trim() ||
        `Auto ${areaName} · ${new Date().toLocaleString("it-IT")}`;

      const payload: any = {
        name,
        area_id: selectedArea,
        layout_data: toLayoutData(base),
        created_at: new Date().toISOString(),
      };

      // ✅ insert "sempre" (snapshot). Zero dipendenze da constraint ON CONFLICT.
      const { error } = await insertWithOptionalTenant({
        table: "table_layouts",
        tenantId,
        payload,
      });

      if (error) throw error;

      await fetchLayouts();
      alert("Layout salvato!");
    } catch (e) {
      console.error("saveLayout error:", e);
      alert("Errore salvataggio layout (vedi console).");
    } finally {
      setSavingLayout(false);
    }
  };

  const escapeHtml = (s: string) =>
    String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");

  const printColorsForStatus = (st: TableStatus) => {
    // Palette print-friendly su sfondo bianco (mantiene bene i colori in A4)
    switch (st) {
      case "available":
        return { fill: "#DFFBEA", stroke: "#10B981", text: "#064E3B" };
      case "occupied":
        return { fill: "#065F46", stroke: "#10B981", text: "#FFFFFF" };
      case "reserved":
        return { fill: "#DBEAFE", stroke: "#3B82F6", text: "#0B2A5B" };
      case "arriving":
        return { fill: "#FEF3C7", stroke: "#F59E0B", text: "#5A3B00" };
      case "unavailable":
        return { fill: "#F3F4F6", stroke: "#9CA3AF", text: "#111827" };
      case "merged":
        return { fill: "#F3E8FF", stroke: "#A855F7", text: "#3B0764" };
      case "extended_stay":
        return { fill: "#FFEDD5", stroke: "#FB923C", text: "#7C2D12" };
      default:
        return { fill: "#F3F4F6", stroke: "#9CA3AF", text: "#111827" };
    }
  };

  const getReservationForPrint = (t: Table) => {
    const rid = (t.current_reservation_id || "").trim();
    const areaName = getAreaNameById(areas, t.area_id) || null;

    let r: ReservationMini | null = null;
    if (rid) {
      r =
        reservationsById[rid] ||
        todayReservations.find((x) => x.id === rid) ||
        null;
    }

    if (!r) {
      r =
        todayReservations.find((x) => {
          if (x.table_number == null) return false;
          if (x.table_number !== t.table_number) return false;
          if (!areaName || !x.area) return true;
          return sameArea(x.area, areaName);
        }) || null;
    }

    return r;
  };

  const printFloorPlanA4 = (opts: {
    scope: "selected" | "pick" | "all";
    pickAreaId?: string;
  }) => {
    const scope = opts.scope;

    const selectedAreaId = selectedArea || "";
    const areaId =
      scope === "selected"
        ? selectedAreaId
        : scope === "pick"
          ? opts.pickAreaId || ""
          : "";

    if ((scope === "selected" || scope === "pick") && !areaId) {
      alert("Seleziona un'area da stampare.");
      return;
    }

    const areaName = areaId
      ? areas.find((a) => a.id === areaId)?.name || "Area"
      : "Tutte le aree";

    const tablesToPrint =
      scope === "all" ? tables : tables.filter((t) => t.area_id === areaId);

    if (!tablesToPrint.length) {
      alert("Nessun tavolo da stampare.");
      return;
    }

    // Bounds
    let minX = Infinity,
      minY = Infinity,
      maxX = -Infinity,
      maxY = -Infinity;
    for (const t of tablesToPrint) {
      minX = Math.min(minX, t.x);
      minY = Math.min(minY, t.y);
      maxX = Math.max(maxX, t.x + t.width);
      maxY = Math.max(maxY, t.y + t.height);
    }

    const PAD = 40;
    const bw = maxX - minX + PAD * 2;
    const bh = maxY - minY + PAD * 2;

    const landscape = bw >= bh;

    const title = `Griglia tavoli · ${new Date().toLocaleDateString("it-IT")} · ${areaName}`;

    const gridPattern = `
      <defs>
        <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
          <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#e5e7eb" stroke-width="1" />
        </pattern>
      </defs>
    `;

    const tableSvgs = tablesToPrint
      .map((t) => {
        const x = t.x - minX + PAD;
        const y = t.y - minY + PAD;
        const w = t.width;
        const h = t.height;
        const r = getReservationForPrint(t);

        const c = printColorsForStatus(t.status);
        const rx =
          t.shape === "round" ? Math.min(w, h) / 2 : Math.min(w, h) * 0.22;

        const num = String(t.table_number ?? "");
        const name = (r?.name || "").trim();
        const time = (r?.time || "").trim();
        const pax = r?.pax != null ? String(r.pax) : "";

        const badge = name
          ? `${name}${time ? " · " + time : ""}${pax ? " · " + pax + "p" : ""}`
          : "";
        const badgeShort = badge.length > 26 ? badge.slice(0, 25) + "…" : badge;

        // font-size responsive (numeri ben centrati)
        const numSize = Math.max(
          16,
          Math.min(32, Math.floor(Math.min(w, h) * 0.46)),
        );
        const badgeSize = Math.max(
          9,
          Math.min(11, Math.floor(Math.min(w, h) * 0.16)),
        );

        return `
        <g>
          <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" ry="${rx}"
            fill="${c.fill}" stroke="${c.stroke}" stroke-width="3" />

          <text x="${x + w / 2}" y="${y + h / 2}" text-anchor="middle" dominant-baseline="middle"
            font-family="ui-sans-serif, system-ui, -apple-system, Segoe UI, Inter, Roboto" font-weight="800"
            font-size="${numSize}" fill="${c.text}">${escapeHtml(num)}</text>

          ${
            badgeShort
              ? `
            <g>
              <rect x="${x + w * 0.08}" y="${y + h - badgeSize * 2.1 - 6}" width="${w * 0.84}" height="${badgeSize * 2.1}"
                rx="${Math.min(14, h * 0.2)}" fill="rgba(255,255,255,0.72)" stroke="rgba(0,0,0,0.08)" />
              <text x="${x + w / 2}" y="${y + h - badgeSize * 1.05 - 7}" text-anchor="middle" dominant-baseline="middle"
                font-family="ui-sans-serif, system-ui, -apple-system, Segoe UI, Inter, Roboto" font-weight="700"
                font-size="${badgeSize}" fill="#111827">${escapeHtml(badgeShort)}</text>
            </g>
          `
              : ""
          }
        </g>
      `;
      })
      .join("\n");

    const svg = `
      <svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox="0 0 ${bw} ${bh}">
        <rect x="0" y="0" width="${bw}" height="${bh}" fill="#FFFFFF" />
        ${gridPattern}
        <rect x="0" y="0" width="${bw}" height="${bh}" fill="url(#grid)" opacity="0.25" />
        ${tableSvgs}
      </svg>
    `;

    const pageCss = `@page { size: A4 ${landscape ? "landscape" : "portrait"}; margin: 10mm; }`;

    const html = `
      <!doctype html>
      <html>
        <head>
          <meta charset="utf-8" />
          <title>${escapeHtml(title)}</title>
          <style>
            ${pageCss}
            html, body { height: 100%; }
            body { margin: 0; background: #fff; color: #111; font-family: ui-sans-serif, system-ui, -apple-system, Segoe UI, Inter, Roboto; }
            .wrap { padding: 0; }
            .title { font-size: 10.5px; font-weight: 800; letter-spacing: .14em; text-transform: uppercase; color: #111827; margin: 0 0 4mm 0; }
            .sheet { width: 100%; border: 1px solid #e5e7eb; box-sizing: border-box; }
            .sheet svg { width: 100%; height: auto; display: block; }
            .hint { font-size: 10px; color: #6b7280; margin-top: 3mm; }
            @media print {
              .hint { display: none; }
              .sheet { border: none; height: auto; }
              .wrap { padding: 0; }
            }
          </style>
        </head>
        <body>
          <div class="wrap">
            <div class="title">${escapeHtml(title)}</div>
            <div class="sheet">${svg}</div>
            <div class="hint">WePax · Stampa griglia tavoli (colori mantenuti)</div>
          </div>
          <script>
            window.addEventListener('load', () => {
              setTimeout(() => { window.print(); }, 200);
            });
          </script>
        </body>
      </html>
    `;

    const w = window.open(
      "",
      "_blank",
      "noopener,noreferrer,width=980,height=720",
    );
    if (!w) {
      alert("Popup bloccato: abilita i popup per stampare.");
      return;
    }
    w.document.open();
    w.document.write(html);
    w.document.close();
  };

  const handlePrint = () => {
    // apre menu di stampa
    setPrintScope(settings.viewAll ? "all" : "selected");
    setPrintPickAreaId(selectedArea || "");
    setPrintOpen(true);
  };

  const deleteTable = async (tableId: string) => {
    if (!confirm("Sei sicuro di voler eliminare questo tavolo dal layout?"))
      return;

    try {
      const { error } = await deleteWithOptionalTenant({
        table: "table_occupancy",
        tenantId,
        where: { column: "id", value: tableId },
      });

      if (error) throw error;

      setTables((prev) => prev.filter((t) => t.id !== tableId));
      await logTableEvent(tableId, "delete", "floorplan");
    } catch (error) {
      console.error("Errore nell'eliminazione tavolo:", error);
      alert("Errore nell'eliminazione del tavolo");
    }
  };

  const duplicateTable = (table: Table) => {
    if (!isLayoutMode) return;

    const newId = `${table.id}-copy-${Date.now()}`;
    const offset = 30;

    const newTable: Table = {
      ...table,
      id: newId,
      x: table.x + offset,
      y: table.y + offset,
      table_label: `${table.table_label}-copy`,
      status: "available",
      guests_count: null,
      check_in_time: null,
      merged_with: [],
      current_reservation_id: null,
      fully_seated: false,
      fully_seated_at: null,
      actual_check_out: null,
      estimated_check_out: null,
    };

    setTables((prev) => [...prev, newTable]);
  };

  /**
   * ============================================================
   * LAYOUT PRESETS (safe: no layout_data in list)
   * ============================================================
   */

  const fetchLayouts = async () => {
    setLoadingLayouts(true);

    try {
      const run = async (withTenant: boolean) => {
        let q: any = sb
          .from("table_layouts")
          // ✅ NO restaurant_id in select (schema-safe)
          .select("id, name, area_id, created_at");

        if (withTenant && tenantId) q = q.eq("restaurant_id", tenantId);

        q = q.order("created_at", { ascending: false });
        return await q;
      };

      let res = tenantId ? await run(true) : await run(false);

      // fallback se restaurant_id non esiste
      if (res.error && tenantId) {
        const msg = (res.error as any)?.message || "";
        if (
          msg.toLowerCase().includes("restaurant_id") &&
          msg.toLowerCase().includes("column")
        ) {
          res = await run(false);
        }
      }

      if (res.error) {
        console.error("fetchLayouts error:", res.error);
        setAvailableLayouts([]);
        return;
      }

      setAvailableLayouts((res.data as any[]) || []);
    } finally {
      setLoadingLayouts(false);
    }
  };

  const applyLayout = async (layoutId: string) => {
    if (!layoutId) return;

    setLoadingLayouts(true);

    try {
      const run = async (withTenant: boolean) => {
        let q: any = sb
          .from("table_layouts")
          // ✅ schema-safe
          .select("id, area_id, name, layout_data, created_at")
          .eq("id", layoutId);

        if (withTenant && tenantId) q = q.eq("restaurant_id", tenantId);

        return await q.maybeSingle();
      };

      let res = tenantId ? await run(true) : await run(false);

      // fallback se restaurant_id non esiste
      if (res.error && tenantId) {
        const msg = (res.error as any)?.message || "";
        if (
          msg.toLowerCase().includes("restaurant_id") &&
          msg.toLowerCase().includes("column")
        ) {
          res = await run(false);
        }
      }

      if (res.error) {
        console.error("applyLayout error:", res.error);
        alert("Errore applicazione preset (vedi console).");
        return;
      }

      const layoutData = (res.data as any)?.layout_data;

      // supporto formati: array | {tables: []} | {layout_data: []}
      const arr: any[] = Array.isArray(layoutData)
        ? layoutData
        : Array.isArray(layoutData?.tables)
          ? layoutData.tables
          : Array.isArray(layoutData?.layout_data)
            ? layoutData.layout_data
            : [];

      if (!arr.length) {
        alert("Preset vuoto o layout_data non valido.");
        return;
      }

      // mappa per id / table_id / table_number
      const byId = new Map<string, any>();
      const byNum = new Map<number, any>();

      for (const it of arr) {
        const id = it?.id || it?.table_id;
        const n = it?.table_number;

        if (id) byId.set(String(id), it);
        if (typeof n === "number") byNum.set(n, it);
      }

      setTables((prev: any[]) =>
        prev.map((t) => {
          const it =
            byId.get(String((t as any).id)) ||
            byNum.get(Number((t as any).table_number));
          if (!it) return t;

          const nx = it.x ?? it.pos_x ?? it.left ?? (t as any).x ?? 0;
          const ny = it.y ?? it.pos_y ?? it.top ?? (t as any).y ?? 0;

          const nw =
            it.w ??
            it.width ??
            it.size_w ??
            (t as any).width ??
            (t as any).w ??
            settings.tableSize ??
            96;

          const nh =
            it.h ??
            it.height ??
            it.size_h ??
            (t as any).height ??
            (t as any).h ??
            settings.tableSize ??
            96;

          const shape = it.shape ?? (t as any).shape;
          const rot = it.rotation ?? (t as any).rotation ?? 0;

          return {
            ...(t as any),
            x: nx,
            y: ny,
            width: nw,
            height: nh,
            // compat: alcuni punti del file usano w/h
            w: nw,
            h: nh,
            shape,
            rotation: rot,
          };
        }),
      );

      alert("Preset applicato!");
    } finally {
      setLoadingLayouts(false);
    }
  };

  const exportLayout = () => {
    try {
      const base =
        selectedArea && !settings.viewAll
          ? tables.filter((t: any) => t.area_id === selectedArea)
          : tables;

      const payload = {
        exported_at: new Date().toISOString(),
        area_id: selectedArea || null,
        layout_data: toLayoutData(base),
      };

      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `layout_${selectedArea || "all"}_${new Date()
        .toISOString()
        .slice(0, 19)
        .replace(/[:T]/g, "-")}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (e) {
      console.error("exportLayout error:", e);
      alert("Errore export layout (vedi console).");
    }
  };

  const importLayoutFromFile = async (e: any) => {
    const file = e?.target?.files?.[0];
    if (!file) return;

    try {
      const text = await file.text();
      const json = JSON.parse(text);

      const layoutData = Array.isArray(json)
        ? json
        : Array.isArray(json?.layout_data)
          ? json.layout_data
          : Array.isArray(json?.tables)
            ? json.tables
            : [];

      if (!layoutData.length) {
        alert("JSON non valido: layout_data assente.");
        return;
      }

      // riuso la logica apply (senza DB)
      const byId = new Map<string, any>();
      const byNum = new Map<number, any>();

      for (const it of layoutData) {
        const id = it?.id || it?.table_id;
        const n = it?.table_number;

        if (id) byId.set(String(id), it);
        if (typeof n === "number") byNum.set(n, it);
      }

      setTables((prev: any[]) =>
        prev.map((t) => {
          const it =
            byId.get(String(t.id)) || byNum.get(Number(t.table_number));
          if (!it) return t;

          const nx =
            it.x ??
            it.pos_x ??
            it.left ??
            (t as any).x ??
            (t as any).pos_x ??
            0;
          const ny =
            it.y ?? it.pos_y ?? it.top ?? (t as any).y ?? (t as any).pos_y ?? 0;
          const nw =
            it.w ??
            it.width ??
            it.size_w ??
            (t as any).w ??
            (t as any).width ??
            settings.tableSize ??
            96;
          const nh =
            it.h ??
            it.height ??
            it.size_h ??
            (t as any).h ??
            (t as any).height ??
            settings.tableSize ??
            96;
          const shape = it.shape ?? (t as any).shape;
          const rot = it.rotation ?? (t as any).rotation ?? 0;

          return {
            ...(t as any),
            x: nx,
            y: ny,
            w: nw,
            h: nh,
            width: nw,
            height: nh,
            shape,
            rotation: rot,
          };
        }),
      );

      alert("Import completato!");
    } catch (err) {
      console.error("importLayoutFromFile error:", err);
      alert("Errore import (vedi console).");
    } finally {
      // reset input
      try {
        e.target.value = "";
      } catch {}
    }
  };

  /**
   * ============================================================
   * RESET LAYOUT (local only, then press "Save layout")
   * ============================================================
   */

  const handleResetLayout = () => {
    const base =
      selectedArea && !settings.viewAll
        ? tables.filter((t: any) => t.area_id === selectedArea)
        : tables;

    if (!base.length) return;

    if (
      !confirm(
        "Reset layout: riallineo i tavoli in griglia (locale). Poi puoi salvare. Procedo?",
      )
    )
      return;

    const pad = 190;
    const gap = Math.max(18, Math.round((settings.gridSize || 24) * 0.9));
    const cell = Math.max(MIN_TABLE_PX, settings.tableSize || 96);
    const W = (stageSize as any)?.w ?? 1600;
    const H = (stageSize as any)?.h ?? 1000;
    const cols = Math.max(1, Math.floor((W - pad * 2) / (cell + gap)));

    const ids = new Set(base.map((t: any) => String(t.id)));
    let i = 0;

    setTables((prev: any[]) =>
      prev.map((t) => {
        if (!ids.has(String(t.id))) return t;

        const col = i % cols;
        const row = Math.floor(i / cols);
        i++;

        const x = pad + col * (cell + gap);
        const maxY = Math.max(pad, H - pad - cell);
        const y = Math.min(pad + row * (cell + gap), maxY);

        return {
          ...(t as any),
          x,
          y,
          w: cell,
          h: cell,
          width: cell,
          height: cell,
        };
      }),
    );
  };

  /**
   * ============================================================
   * MERGE (local) - avoid unknown DB dependencies
   * ============================================================
   */

  const toggleMergeSelection = (t: any) => {
    setMergeSelection((prev: any[]) => {
      const exists = prev.some((x) => x.id === t.id);
      return exists ? prev.filter((x) => x.id !== t.id) : [...prev, t];
    });
  };

  const performMerge = async () => {
    if (mergeSelection.length < 2) {
      alert("Seleziona almeno 2 tavoli per unirli.");
      return;
    }

    const ids = new Set(mergeSelection.map((t: any) => String(t.id)));

    setTables((prev: any[]) =>
      prev.map((t) => {
        if (!ids.has(String(t.id))) return t;

        return {
          ...(t as any),
          status: "merged",
        };
      }),
    );

    alert(
      'Merge applicato (locale). Se vuoi persistente, premi "Salva layout" o gestisci col tuo schema DB.',
    );
  };

  const performUnmergeSelection = async () => {
    if (mergeSelection.length < 1) return;

    const ids = new Set(mergeSelection.map((t: any) => String(t.id)));

    setTables((prev: any[]) =>
      prev.map((t) => {
        if (!ids.has(String(t.id))) return t;

        // fallback: torna "available" se era merged
        const nextStatus =
          (t as any).status === "merged" ? "available" : (t as any).status;

        return {
          ...(t as any),
          status: nextStatus,
        };
      }),
    );

    setMergeSelection([]);
    alert("Unmerge applicato (locale).");
  };

  /**
   * ============================================================
   * STATS
   * ============================================================
   */

  const totalTables = visibleTables.length;
  const occupiedTables = visibleTables.filter(
    (t) => t.status === "occupied",
  ).length;
  const reservedTables = visibleTables.filter(
    (t) => t.status === "reserved" || t.status === "arriving",
  ).length;
  const unavailableTables = visibleTables.filter(
    (t) => t.status === "unavailable",
  ).length;
  const mergedTables = visibleTables.filter(
    (t) => t.status === "merged",
  ).length;
  const totalCapacity = visibleTables.reduce(
    (sum, t) => sum + (t.capacity || 0),
    0,
  );
  const occupiedCapacity = visibleTables
    .filter((t) => t.status === "occupied")
    .reduce((sum, t) => sum + (t.guests_count || t.capacity || 0), 0);
  const occupancyPercentage =
    totalCapacity > 0
      ? Math.round((occupiedCapacity / totalCapacity) * 100)
      : 0;
  const tableGuideLine =
    unassignedForActiveArea.length > 0
      ? `${unassignedForActiveArea.length} prenotazioni senza tavolo: assegna prima quelle.`
      : reservedTables > 0
        ? "Controlla i tavoli prenotati e gli arrivi vicini."
        : unavailableTables > 0
          ? "Verifica i tavoli indisponibili prima del servizio."
          : "Sala leggibile: tieni d'occhio occupati e prossimi arrivi.";
  const tableGuideChecks = [
    `${occupiedTables}/${totalTables} tavoli occupati`,
    `${reservedTables} prenotati o in arrivo`,
    `${unavailableTables} indisponibili`,
  ];

  // ---------------------------------------------
  // UI
  // ---------------------------------------------
  return (
    <div
      className={`min-h-screen ${isDark ? "bg-slate-950 text-slate-100" : "bg-slate-100 text-slate-900"}`}
    >
      <style jsx global>{`
        @keyframes wepax-sheen {
          0% {
            transform: translateX(-80%) rotate(12deg);
            opacity: 0;
          }
          20% {
            opacity: 1;
          }
          100% {
            transform: translateX(80%) rotate(12deg);
            opacity: 0;
          }
        }
        @keyframes wepax-breathe {
          0%,
          100% {
            opacity: 0.18;
            transform: scale(0.998);
          }
          50% {
            opacity: 0.3;
            transform: scale(1.004);
          }
        }
      `}</style>
      <header className="border-b border-slate-800/60 bg-slate-900/80 backdrop-blur flex flex-col gap-4 px-4 py-3 md:px-6 md:py-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center shadow-[0_0_18px_rgba(34,211,238,0.7)]">
              <Grid3x3 className="w-5 h-5 text-slate-950" />
            </div>
            <div>
              <h1 className="text-lg md:text-xl font-bold tracking-tight flex items-center gap-2">
                Gestione tavoli
                <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-cyan-500/10 border border-cyan-400/40 text-cyan-200 uppercase tracking-widest">
                  Live
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[11px] font-semibold uppercase tracking-widest border ${
                    isLayoutMode
                      ? "bg-fuchsia-500/10 border-fuchsia-400/40 text-fuchsia-200"
                      : "bg-emerald-500/10 border-emerald-400/40 text-emerald-200"
                  }`}
                  title="O = Operatore, L = Layout"
                >
                  {isLayoutMode ? "Layout" : "Operatore"}
                </span>
              </h1>

              <p className="text-xs md:text-sm text-slate-400">
                Sala, piantina e assegnazioni tavoli per il servizio.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden md:flex items-center gap-2 text-xs text-slate-400">
              <span className="flex items-center gap-1 px-2 py-1 rounded-full bg-slate-800/70 border border-slate-700/70">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                Realtime
              </span>
            </div>

            <button
              onClick={() =>
                setMode((m) => (m === "operator" ? "layout" : "operator"))
              }
              className="inline-flex items-center justify-center rounded-full border border-slate-700/70 bg-slate-900/80 hover:bg-slate-800/80 px-2.5 py-1.5 text-xs text-slate-200 shadow-sm"
              title="Toggle modalità (O / L)"
            >
              {isLayoutMode ? (
                <Move className="w-3 h-3 mr-1.5" />
              ) : (
                <CheckCircle2 className="w-3 h-3 mr-1.5" />
              )}
              {isLayoutMode ? "Layout" : "Operatore"}
            </button>

            <button
              onClick={() =>
                setSettings((prev) => ({
                  ...prev,
                  theme: prev.theme === "dark" ? "light" : "dark",
                }))
              }
              className="inline-flex items-center justify-center rounded-full border border-slate-700/70 bg-slate-900/80 hover:bg-slate-800/80 px-2.5 py-1.5 text-xs text-slate-300 shadow-sm"
            >
              <span className="mr-1.5">{isDark ? "🌙" : "☀️"}</span>
              {isDark ? "Dark" : "Light"}
            </button>
          </div>
        </div>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-2 px-2 py-1 rounded-full bg-slate-900/80 border border-slate-800/80">
              <span className="text-[11px] uppercase tracking-widest text-slate-400">
                Filtro
              </span>

              <select
                className="bg-transparent border-none text-sm text-slate-100 focus:outline-none focus:ring-0"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as any)}
              >
                <option value="all" className="bg-slate-900 text-slate-100">
                  Tutti
                </option>
                <option
                  value="available"
                  className="bg-slate-900 text-slate-100"
                >
                  Liberi
                </option>
                <option
                  value="occupied"
                  className="bg-slate-900 text-slate-100"
                >
                  Occupati
                </option>
                <option
                  value="reserved"
                  className="bg-slate-900 text-slate-100"
                >
                  Prenotati
                </option>
                <option
                  value="arriving"
                  className="bg-slate-900 text-slate-100"
                >
                  In arrivo
                </option>
                <option
                  value="unavailable"
                  className="bg-slate-900 text-slate-100"
                >
                  Indisponibili
                </option>
                <option value="merged" className="bg-slate-900 text-slate-100">
                  Uniti
                </option>
              </select>

              <span className="text-[11px] text-slate-400">·</span>

              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cerca tavolo..."
                className="bg-transparent border-none text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-0 w-40"
              />

              <button
                onClick={() =>
                  setSettings((p) => ({ ...p, showGrid: !p.showGrid }))
                }
                className={`ml-1 inline-flex items-center gap-1 rounded-full border px-2 py-1 text-[11px] ${
                  settings.showGrid
                    ? "border-cyan-500/60 bg-cyan-500/10 text-cyan-200"
                    : "border-slate-700/70 bg-slate-900/60 text-slate-300"
                }`}
                title="Mostra/Nascondi griglia (G)"
              >
                {settings.showGrid ? (
                  <Eye className="w-3 h-3" />
                ) : (
                  <EyeOff className="w-3 h-3" />
                )}
                Grid
              </button>
            </div>

            {isLayoutMode && (
              <>
                <div className="inline-flex items-center gap-2 px-2 py-1 rounded-full bg-slate-900/80 border border-slate-800/80">
                  <span className="text-[11px] uppercase tracking-widest text-slate-400">
                    Drag
                  </span>

                  <button
                    onClick={() => setDragMode("move-table")}
                    className={`px-2 py-0.5 rounded-full text-xs inline-flex items-center gap-1 ${
                      dragMode === "move-table"
                        ? "bg-cyan-500/20 text-cyan-200 border border-cyan-400/60"
                        : "text-slate-400 border border-transparent"
                    }`}
                  >
                    <Move className="w-3 h-3" />
                    Tavoli
                  </button>

                  <button
                    onClick={() => setDragMode("pan")}
                    className={`px-2 py-0.5 rounded-full text-xs inline-flex items-center gap-1 ${
                      dragMode === "pan"
                        ? "bg-sky-500/20 text-sky-200 border border-sky-400/60"
                        : "text-slate-400 border border-transparent"
                    }`}
                  >
                    <Maximize2 className="w-3 h-3" />
                    Mappa
                  </button>
                </div>

                <div className="inline-flex items-center gap-2 px-2 py-1 rounded-full bg-slate-900/80 border border-slate-800/80">
                  <span className="text-[11px] uppercase tracking-widest text-slate-400">
                    Zoom
                  </span>

                  <button
                    onClick={() => handleZoom(-0.1)}
                    className="w-7 h-7 rounded-full border border-slate-700/70 flex items-center justify-center text-slate-300 hover:border-slate-500 hover:text-white"
                  >
                    <Minus className="w-3 h-3" />
                  </button>

                  <span className="text-xs font-mono text-slate-300 w-10 text-center">
                    {Math.round(settings.zoomLevel * 100)}%
                  </span>

                  <button
                    onClick={() => handleZoom(0.1)}
                    className="w-7 h-7 rounded-full border border-slate-700/70 flex items-center justify-center text-slate-300 hover:border-slate-500 hover:text-white"
                  >
                    <Plus className="w-3 h-3" />
                  </button>

                  <button
                    onClick={() =>
                      fitToTables(visibleTables, { padding: 80, force: true })
                    }
                    className="ml-1 inline-flex items-center gap-1 rounded-full border border-slate-700/70 bg-slate-900/80 px-2 py-1 text-[11px] text-slate-200 hover:border-cyan-400/60 hover:text-cyan-200"
                    title="Fit (Ctrl/Cmd+0)"
                  >
                    <Maximize2 className="w-3 h-3" />
                    Fit
                  </button>
                </div>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isLayoutMode ? (
              <>
                <button
                  onClick={saveLayout}
                  className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/90 hover:bg-emerald-400/90 text-slate-950 px-3 py-1.5 text-xs font-semibold shadow-[0_0_18px_rgba(16,185,129,0.7)]"
                >
                  <Save className="w-3.5 h-3.5" />
                  Salva layout
                </button>

                <button
                  onClick={handleResetLayout}
                  className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/70 bg-amber-500/10 text-amber-200 px-3 py-1.5 text-xs hover:bg-amber-500/20"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset area
                </button>

                <button
                  onClick={() => setIsLocked((prev) => !prev)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs ${
                    isLocked
                      ? "border-rose-500/70 bg-rose-500/10 text-rose-200"
                      : "border-emerald-500/70 bg-emerald-500/10 text-emerald-200"
                  }`}
                  title="Blocca/sblocca movimento tavoli"
                >
                  {isLocked ? (
                    <Lock className="w-3.5 h-3.5" />
                  ) : (
                    <Unlock className="w-3.5 h-3.5" />
                  )}
                  {isLocked ? "Bloccato" : "Modificabile"}
                </button>

                <button
                  onClick={handlePrint}
                  className="inline-flex items-center gap-1.5 rounded-full border border-slate-700/80 bg-slate-900/80 text-slate-100 px-3 py-1.5 text-xs hover:border-slate-500"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Stampa
                </button>
                <button
                  onClick={() => setEnterpriseChrome((v) => !v)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs transition-colors ${enterpriseChrome ? "border-cyan-400/70 bg-cyan-500/10 text-cyan-100" : "border-slate-700/80 bg-slate-900/80 text-slate-100"} hover:border-cyan-400/70`}
                  title="Stile tavoli: Enterprise (Apple/Tesla)"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Chrome
                </button>

                <button
                  onClick={() => setOpenTableStyle((v) => !v)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs transition-colors ${openTableStyle ? "border-emerald-400/70 bg-emerald-500/10 text-emerald-100" : "border-slate-700/80 bg-slate-900/80 text-slate-100"} hover:border-emerald-400/70`}
                  title="Stile tavoli: OpenTable (sedute)"
                >
                  <Grid3x3 className="w-3.5 h-3.5" />
                  OpenTable
                </button>

                <button
                  onClick={() => setShowSettings(true)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-slate-700/80 bg-slate-900/80 text-slate-100 px-3 py-1.5 text-xs hover:border-cyan-500/70 hover:text-cyan-100"
                >
                  <Settings className="w-3.5 h-3.5" />
                  Opzioni
                </button>
              </>
            ) : (
              <>
                <button
                  onClick={() => fetchLayouts()}
                  className="inline-flex items-center gap-1.5 rounded-full border border-cyan-500/50 bg-cyan-500/10 text-cyan-200 px-3 py-1.5 text-xs hover:bg-cyan-500/20"
                  title="Ricarica preset layout (se usi anche in servizio)"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Refresh preset
                </button>

                <button
                  onClick={handlePrint}
                  className="inline-flex items-center gap-1.5 rounded-full border border-slate-700/80 bg-slate-900/80 text-slate-100 px-3 py-1.5 text-xs hover:border-slate-500"
                  title="Stampa griglia A4 (area selezionata o tutte)"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Stampa
                </button>

                <button
                  onClick={() => setEnterpriseChrome((v) => !v)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs transition-colors ${enterpriseChrome ? "border-cyan-400/70 bg-cyan-500/10 text-cyan-100" : "border-slate-700/80 bg-slate-900/80 text-slate-100"} hover:border-cyan-400/70`}
                  title="Stile tavoli: Enterprise (Apple/Tesla)"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Chrome
                </button>

                <button
                  onClick={() => setOpenTableStyle((v) => !v)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs transition-colors ${openTableStyle ? "border-emerald-400/70 bg-emerald-500/10 text-emerald-100" : "border-slate-700/80 bg-slate-900/80 text-slate-100"} hover:border-emerald-400/70`}
                  title="Stile tavoli: OpenTable (sedute)"
                >
                  <Grid3x3 className="w-3.5 h-3.5" />
                  OpenTable
                </button>
              </>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-5 gap-2 text-xs">
          <div className="rounded-lg border border-slate-800/80 bg-slate-900/80 px-3 py-2 flex items-center justify-between">
            <div>
              <p className="text-[11px] uppercase text-slate-400 tracking-widest">
                Tavoli visibili
              </p>
              <p className="text-lg font-semibold text-slate-50">
                {totalTables}
              </p>
            </div>
            <Grid3x3 className="w-4 h-4 text-slate-500" />
          </div>

          <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/5 px-3 py-2 flex items-center justify-between">
            <div>
              <p className="text-[11px] uppercase text-emerald-300/80 tracking-widest">
                Occupati
              </p>
              <p className="text-lg font-semibold text-emerald-200">
                {occupiedTables} / {totalTables}
              </p>
            </div>
            <div className="flex flex-col items-end gap-0.5">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shadow-[0_0_6px_rgba(52,211,153,0.8)]" />
              <span className="text-[10px] text-emerald-200/80">
                {occupancyPercentage}%
              </span>
            </div>
          </div>

          <div className="rounded-lg border border-sky-500/40 bg-sky-500/5 px-3 py-2 flex items-center justify-between">
            <div>
              <p className="text-[11px] uppercase text-sky-300/80 tracking-widest">
                Prenotati / Arrivo
              </p>
              <p className="text-lg font-semibold text-sky-200">
                {reservedTables}
              </p>
            </div>
            <Zap className="w-4 h-4 text-sky-300" />
          </div>

          <div className="rounded-lg border border-amber-500/40 bg-amber-500/5 px-3 py-2 flex items-center justify-between">
            <div>
              <p className="text-[11px] uppercase text-amber-300/80 tracking-widest">
                Offline / Bloccati
              </p>
              <p className="text-lg font-semibold text-amber-200">
                {unavailableTables}
              </p>
            </div>
            <AlertCircle className="w-4 h-4 text-amber-300" />
          </div>

          <div className="rounded-lg border border-fuchsia-500/40 bg-fuchsia-500/5 px-3 py-2 flex items-center justify-between">
            <div>
              <p className="text-[11px] uppercase text-fuchsia-300/80 tracking-widest">
                Tavoli uniti
              </p>
              <p className="text-lg font-semibold text-fuchsia-200">
                {mergedTables}
              </p>
            </div>
            <Layers className="w-4 h-4 text-fuchsia-300" />
          </div>
        </div>
      </header>
      <section className="px-4 py-3 md:px-6 bg-slate-950/80 border-b border-slate-800/60">
        <div className="grid gap-3 lg:grid-cols-[1.4fr_1fr]">
          <div className="rounded-xl border border-cyan-500/20 bg-cyan-500/10 p-4">
            <p className="text-[11px] uppercase tracking-widest text-cyan-200/80">
              Prossimo passo
            </p>
            <p className="mt-1 text-sm font-semibold text-slate-50">
              {tableGuideLine}
            </p>
            <p className="mt-2 text-xs text-slate-300">
              Nora puo portarti qui quando chiedi di sistemare la sala o i
              tavoli; le modifiche reali restano sui pulsanti della pagina.
            </p>
          </div>
          <div className="rounded-xl border border-slate-800/80 bg-slate-900/70 p-4">
            <p className="text-[11px] uppercase tracking-widest text-slate-400">
              Da controllare
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {tableGuideChecks.map((item) => (
                <span
                  key={item}
                  className="rounded-full border border-slate-700/70 bg-slate-950/50 px-3 py-1 text-xs text-slate-200"
                >
                  {item}
                </span>
              ))}
            </div>
          </div>
        </div>
      </section>
      {/* PROCESSI PER AREA (orizzontale) */}
      {areas.length > 0 && (
        <div className="mt-2">
          <div className="flex items-center justify-between">
            <p className="text-[11px] uppercase tracking-widest text-slate-500">
              Processi per area
            </p>
            <span className="text-[11px] text-slate-400">
              click su un’area per filtrare
            </span>
          </div>

          <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
            {/* CARD "TUTTE" */}
            <button
              onClick={() => {
                setSettings((p) => ({ ...p, viewAll: true }));
                setDockOpen(true);
                setQuickAssignResId(null);
              }}
              className={`min-w-[220px] text-left rounded-2xl border px-3 py-2 transition-all ${
                settings.viewAll
                  ? "border-emerald-400/70 ring-2 ring-emerald-400/40 bg-emerald-500/10 brightness-110"
                  : "border-cyan-400/35 bg-cyan-500/8 hover:bg-cyan-500/12 hover:brightness-110"
              }`}
              title="Mostra tutte le aree"
            >
              <div className="flex items-center justify-between">
                <div
                  className={`text-sm font-bold ${
                    settings.viewAll ? "text-emerald-200" : "text-cyan-200"
                  }`}
                >
                  Tutte
                </div>
                <span
                  className={`w-2.5 h-2.5 rounded-full ${
                    settings.viewAll ? "bg-emerald-400" : "bg-cyan-400"
                  }`}
                />
              </div>

              <div className="mt-1 text-xs text-slate-400">
                Vista globale (tutte le aree)
              </div>

              <div className="mt-2 flex items-center justify-between">
                <span className="text-[11px] text-slate-400">
                  Filtro attivo
                </span>
                <span
                  className={`text-[11px] font-semibold ${
                    settings.viewAll ? "text-emerald-200" : "text-cyan-200"
                  }`}
                >
                  ALL
                </span>
              </div>
            </button>

            {/* CARD AREE */}
            {areas.map((a, idx) => {
              const th = getDistinctAreaTheme(a.id, idx);
              const st = areaStats[a.id] || {
                total: 0,
                available: 0,
                occupied: 0,
                reserved: 0,
                arriving: 0,
                unavailable: 0,
                merged: 0,
                capacity: 0,
                guests: 0,
              };

              const occPct =
                st.capacity > 0
                  ? Math.round((st.guests / st.capacity) * 100)
                  : 0;

              const active = !settings.viewAll && selectedArea === a.id;
              const hex = pickAreaHex(a.id);

              // tint base (sempre visibile)
              const bgA = active ? 0.3 : 0.2;
              const glowA = active ? 0.45 : 0.28;

              // Colore SEMPRE diverso: base usa theme anche quando non attivo
              // Attivo: contorno verde + più brillante
              const baseClass = `min-w-[220px] text-left rounded-2xl border px-3 py-2 transition-all`;
              const themedIdle = `border-transparent hover:brightness-110 hover:saturate-150`;
              const themedActive = `border-emerald-300/90 ring-2 ring-emerald-300/60 brightness-125 saturate-150`;

              return (
                <button
                  key={a.id}
                  onClick={() => {
                    setSelectedArea(a.id);
                    setSettings((p) => ({ ...p, viewAll: false }));
                    setDockOpen(true);
                    setQuickAssignResId(null);
                  }}
                  className={`${baseClass} ${active ? themedActive : themedIdle}`}
                  style={{
                    backgroundColor: hexToRgba(hex, bgA),
                    borderColor: active
                      ? "rgba(16,185,129,0.75)"
                      : hexToRgba(hex, 0.45),
                    boxShadow: active
                      ? `0 0 0 1px rgba(16,185,129,0.55), 0 0 22px ${hexToRgba(hex, glowA)}`
                      : `0 0 18px ${hexToRgba(hex, 0.14)}`,
                  }}
                  title={`Vai a ${a.name}`}
                >
                  <div className="flex items-center justify-between">
                    <div className={`text-sm font-bold ${th.text}`}>
                      {a.name}
                    </div>

                    <span
                      className="w-2.5 h-2.5 rounded-full"
                      style={{
                        background: hexToRgba(hex, active ? 0.95 : 0.78),
                        boxShadow: `0 0 16px ${hexToRgba(hex, active ? 0.55 : 0.28)}`,
                      }}
                    />
                  </div>

                  <div className="mt-1 text-xs text-slate-400">
                    Liberi {st.available} · Occupati {st.occupied} · Prenotati{" "}
                    {st.reserved + st.arriving}
                  </div>

                  <div className="mt-2 flex items-center justify-between">
                    <span className="text-[11px] text-slate-400">
                      Sala: {st.guests}/{st.capacity}
                    </span>

                    <span className={`text-[11px] font-semibold ${th.text}`}>
                      {occPct}%
                    </span>
                  </div>

                  {/* Badge selezionata (super chiaro) */}
                  {active && (
                    <div className="mt-2">
                      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/50 bg-emerald-500/10 px-2 py-0.5 text-[11px] text-emerald-200">
                        ✓ Selezionata
                      </span>
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          {/* Lista prenotati (oggi): integrata nel Dock bay sotto */}
        </div>
      )}

      <main className="px-4 py-4 md:px-6 md:py-5">
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
          {/* =========================
        COLONNA SINISTRA (MAPPA)
        ========================= */}
          <section className="min-w-0">
            <div
              className={`relative rounded-2xl border ${
                isDark
                  ? "border-slate-800 bg-slate-900/90"
                  : "border-slate-300 bg-slate-100"
              } shadow-[0_0_40px_rgba(15,23,42,0.8)] overflow-hidden`}
            >
              <div className="absolute inset-0 pointer-events-none">
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_10%_0,rgba(45,212,191,0.22),transparent_60%),radial-gradient(circle_at_90%_100%,rgba(59,130,246,0.25),transparent_55%)]" />
              </div>

              <div className="relative h-[calc(100vh-240px)] min-h-[620px] overflow-hidden flex flex-col">
                {/* Quick-assign feedback */}
                {quickAssignMsg ? (
                  <div className="absolute top-3 right-3 z-50 pointer-events-none">
                    <div
                      className={`rounded-xl border px-3 py-2 text-xs font-semibold backdrop-blur ${
                        quickAssignMsg.kind === "ok"
                          ? "border-emerald-400/50 bg-emerald-500/12 text-emerald-200"
                          : quickAssignMsg.kind === "err"
                            ? "border-rose-400/50 bg-rose-500/12 text-rose-200"
                            : "border-cyan-400/40 bg-cyan-500/10 text-cyan-200"
                      }`}
                    >
                      {quickAssignMsg.text}
                    </div>
                  </div>
                ) : null}

                <div
                  ref={viewportRef}
                  className="relative flex-1 overflow-hidden"
                >
                  {/* ✅ GRID OVERLAY: copre SEMPRE tutto il viewport ed è allineata a pan/zoom */}
                  {settings.showGrid && (
                    <div className="absolute inset-0 pointer-events-none z-0">
                      <svg
                        width="100%"
                        height="100%"
                        aria-hidden="true"
                        className="block"
                      >
                        <defs>
                          <pattern
                            id={`smallGrid-vp-${gridUid}`}
                            width={gridOverlay.base}
                            height={gridOverlay.base}
                            patternUnits="userSpaceOnUse"
                            patternTransform={`translate(${gridOverlay.offX} ${gridOverlay.offY})`}
                          >
                            <path
                              d={`M ${gridOverlay.base} 0 L 0 0 0 ${gridOverlay.base}`}
                              fill="none"
                              stroke={
                                isDark
                                  ? "rgba(148,163,184,0.14)"
                                  : "rgba(15,23,42,0.14)"
                              }
                              strokeWidth="1"
                            />
                          </pattern>

                          <pattern
                            id={`grid-vp-${gridUid}`}
                            width={gridOverlay.big}
                            height={gridOverlay.big}
                            patternUnits="userSpaceOnUse"
                            patternTransform={`translate(${gridOverlay.offX} ${gridOverlay.offY})`}
                          >
                            <rect
                              width={gridOverlay.big}
                              height={gridOverlay.big}
                              fill={`url(#smallGrid-vp-${gridUid})`}
                            />
                            <path
                              d={`M ${gridOverlay.big} 0 L 0 0 0 ${gridOverlay.big}`}
                              fill="none"
                              stroke={
                                isDark
                                  ? "rgba(148,163,184,0.20)"
                                  : "rgba(15,23,42,0.18)"
                              }
                              strokeWidth="1.2"
                            />
                          </pattern>
                        </defs>

                        <rect
                          width="100%"
                          height="100%"
                          fill={`url(#grid-vp-${gridUid})`}
                        />
                      </svg>
                    </div>
                  )}
                  <div
                    className="absolute inset-0 z-10"
                    style={{
                      transform: `translate(${panOffset.x}px, ${panOffset.y}px) scale(${settings.zoomLevel})`,
                      transformOrigin: "0 0",
                      transition: isDragging
                        ? "none"
                        : "transform 0.08s ease-out",
                    }}
                    onMouseDown={handleBackgroundMouseDown}
                    onMouseMove={handleBackgroundMouseMove}
                    onMouseUp={handleBackgroundMouseUp}
                    onMouseLeave={handleBackgroundMouseUp}
                    onWheel={handleWheelZoom}
                  >
                    <div
                      className="relative p-2"
                      style={{ width: stageSize.w, height: stageSize.h }}
                    >
                      {/* TAVOLI */}
                      {visibleTables.map((table) => {
                        const isSelected = selectedTableId === table.id;
                        const isMergePick = mergeSelIds.has(table.id);
                        // Status effettivo (arrivo auto + colori sempre distinguibili)
                        let statusEff: TableStatus =
                          table.status as TableStatus;

                        const b = getRenderBoxForTable(table);
                        const minSideScreen =
                          Math.min(b.w, b.h) * settings.zoomLevel;
                        const detail =
                          minSideScreen < 96 ? 0 : minSideScreen < 140 ? 1 : 2;

                        const defaultLabel = `T${table.table_number}`;
                        const label = (
                          table.table_label || defaultLabel
                        ).trim();
                        const num = table.table_number
                          ? String(table.table_number)
                          : "—";

                        const labelIsCustom =
                          !!table.table_label &&
                          label !== defaultLabel &&
                          label !== String(table.table_number);

                        const showLabel = labelIsCustom && detail >= 1;

                        const res = getReservationForTable(table);

                        // ARRIVO AUTO: prenotazione con tavolo assegnato, entro 10 min dall'orario
                        const autoArriving =
                          table.status === "reserved" &&
                          !!res &&
                          isInArrivingWindow(res.time, clockNow, 10);

                        statusEff = autoArriving ? "arriving" : statusEff;
                        const isArriving = statusEff === "arriving";
                        const isReserved = statusEff === "reserved";
                        const isOccupied = statusEff === "occupied";
                        const isUnavailable = statusEff === "unavailable";

                        const resLine = res
                          ? `${(res.name || "Ospite").trim()}${res.time ? ` · ${res.time}` : ""}`
                          : null;

                        const showRes =
                          !!resLine &&
                          detail >= 1 &&
                          (isReserved || isArriving || isOccupied);

                        // OpenTable-style (sedute): calcoli leggeri, solo se attivo
                        const otEnabled = openTableStyle;
                        const otInset = otEnabled
                          ? openTableSurfaceInsetPx(b.w, b.h)
                          : 0;
                        const otSeatBase = otEnabled
                          ? openTableSeatBasePx(b.w, b.h)
                          : 0;
                        const otSeatW = Math.round(otSeatBase * 1.6);
                        const otSeatH = Math.round(otSeatBase * 0.55);
                        const otSeats = otEnabled
                          ? computeOpenTableSeats(table.capacity || 0, b.w, b.h)
                          : null;
                        const otCorner = otEnabled
                          ? Math.max(10, Math.round(Math.min(b.w, b.h) * 0.16))
                          : 0;
                        const otCornerT = otEnabled
                          ? Math.max(2, Math.round(Math.min(b.w, b.h) * 0.02))
                          : 0;
                        const otTotal = otSeats
                          ? otSeats.top +
                            otSeats.bottom +
                            otSeats.left +
                            otSeats.right
                          : 0;
                        const otShowSeats =
                          otEnabled &&
                          detail >= 1 &&
                          minSideScreen >= 110 &&
                          !!otSeats &&
                          otTotal > 0;

                        // Dock drag&drop: drop hint + validazione veloce (solo UI)
                        const dragActive = !!dockDragResId;
                        const blockedByOther =
                          dragActive && !!res && res.id !== dockDragResId;
                        const dropAllowed =
                          dragActive &&
                          !blockedByOther &&
                          table.status !== "unavailable" &&
                          table.status !== "merged";
                        const isDropTarget =
                          dropAllowed && dockDragOverTableId === table.id;

                        // Glow “enterprise”: leggibile anche con chrome+opentable (non slavato)
                        const glow = isUnavailable
                          ? 0.05
                          : isArriving
                            ? 0.26
                            : isReserved
                              ? 0.18
                              : isOccupied
                                ? 0.14
                                : 0.1;

                        const edge = isUnavailable
                          ? 0.18
                          : openTableStyle
                            ? 0.42
                            : 0.3;

                        const shellDepth = openTableStyle
                          ? "0 16px 44px rgba(0,0,0,0.46)"
                          : "0 20px 60px rgba(0,0,0,0.52)";

                        return (
                          <div
                            key={table.id}
                            data-table-id={table.id}
                            className={`group absolute select-none will-change-transform ${
                              isLayoutMode
                                ? isLocked
                                  ? "cursor-not-allowed"
                                  : "cursor-move"
                                : "cursor-pointer"
                            } ${isSelected ? "ring-2 ring-white/25 ring-offset-2 ring-offset-slate-900" : ""} ${
                              isMergePick
                                ? "ring-4 ring-fuchsia-300/80 ring-offset-2 ring-offset-slate-900"
                                : ""
                            }
      [--rx:0deg] [--ry:0deg] [--tz:0px] [--accent-rgb:148_163_184]
      [transform:perspective(900px)_rotateX(var(--rx))_rotateY(var(--ry))_translateZ(var(--tz))]
      transition-[transform,filter] duration-150 ease-out hover:brightness-[1.03] active:scale-[0.985]`}
                            style={{
                              left: b.x,
                              top: b.y,
                              width: b.w,
                              height: b.h,
                              borderRadius: `${b.r}px`,
                              ["--accent-rgb" as any]:
                                statusEff === "available"
                                  ? "34 197 94"
                                  : statusEff === "reserved"
                                    ? "56 189 248"
                                    : statusEff === "arriving"
                                      ? "245 158 11"
                                      : statusEff === "occupied"
                                        ? "59 130 246"
                                        : statusEff === "merged"
                                          ? "217 70 239"
                                          : statusEff === "extended_stay"
                                            ? "244 63 94"
                                            : "148 163 184",
                            }}
                            onMouseDown={(e) => {
                              e.stopPropagation();

                              const operatorActive =
                                !isLayoutMode && isOperatorInteraction;

                              // Quick assign: se hai selezionato una prenotazione dalla lista area, click tavolo = assegna
                              if (operatorActive && quickAssignResId) {
                                const r =
                                  reservationsById[quickAssignResId] ||
                                  todayReservations.find(
                                    (x) => x.id === quickAssignResId,
                                  ) ||
                                  null;

                                if (!r) {
                                  setQuickAssignResId(null);
                                  flashQuickMsg(
                                    "err",
                                    "Prenotazione non trovata.",
                                  );
                                  return;
                                }

                                // Protezioni base
                                const existing = getReservationForTable(table);
                                if (existing && existing.id !== r.id) {
                                  flashQuickMsg(
                                    "err",
                                    "Tavolo già occupato: aprilo e usa “Sposta”.",
                                  );
                                  return;
                                }

                                if (
                                  table.status === "unavailable" ||
                                  table.status === "merged"
                                ) {
                                  flashQuickMsg(
                                    "err",
                                    "Tavolo non assegnabile.",
                                  );
                                  return;
                                }

                                const tArea =
                                  getAreaNameById(areas, table.area_id) || null;
                                const rArea = r.area || null;
                                if (tArea && rArea && !sameArea(rArea, tArea)) {
                                  const ok = confirm(
                                    `Area diversa (${rArea} → ${tArea}). Vuoi assegnare comunque?`,
                                  );
                                  if (!ok) return;
                                }

                                flashQuickMsg("info", "Assegno…");
                                void (async () => {
                                  await assignReservationToTable(table, r.id);
                                  flashQuickMsg(
                                    "ok",
                                    `Assegnata: ${r.time || "—"} · ${r.name || "Ospite"} → Tavolo ${table.table_number}`,
                                  );
                                  setQuickAssignResId(null);
                                  setActiveTableId(table.id);
                                  setSelectedTableId(table.id);
                                  setDrawerOpen(true);
                                })();

                                return;
                              }

                              if (operatorActive) {
                                setActiveTableId(table.id);
                                setSelectedTableId(table.id);
                                setDrawerOpen(true);
                                return;
                              }

                              if (
                                isLayoutMode &&
                                !isLocked &&
                                dragMode === "move-table"
                              ) {
                                handleTableDrag(table.id, e);
                              }
                            }}
                            onClick={() => {
                              setSelectedTableId(table.id);

                              const operatorActive =
                                !isLayoutMode && isOperatorInteraction;
                              if (!operatorActive) return;

                              // se siamo in quick-assign, l'assegnazione parte già dal mousedown
                              if (quickAssignResId) return;

                              setActiveTableId(table.id);
                              setDrawerOpen(true);
                            }}
                            onMouseMove={(e) => {
                              if (dockDragResId) return;
                              if (isDragging || isPanning) return;

                              const el = e.currentTarget as HTMLDivElement;
                              const r = el.getBoundingClientRect();
                              const px = (e.clientX - r.left) / r.width - 0.5;
                              const py = (e.clientY - r.top) / r.height - 0.5;

                              el.style.setProperty(
                                "--rx",
                                `${(-py * 10).toFixed(2)}deg`,
                              );
                              el.style.setProperty(
                                "--ry",
                                `${(px * 12).toFixed(2)}deg`,
                              );
                              el.style.setProperty("--tz", `6px`);

                              setHoverCardRaf({
                                x: e.clientX,
                                y: e.clientY,
                                table,
                              });
                            }}
                            onMouseLeave={(e) => {
                              const el = e.currentTarget as HTMLDivElement;
                              el.style.setProperty("--rx", "0deg");
                              el.style.setProperty("--ry", "0deg");
                              el.style.setProperty("--tz", "0px");
                              setHoverCardRaf(null);
                            }}
                            onContextMenu={(e) =>
                              handleRightClickTable(e, table)
                            }
                            onDoubleClick={() => openEditLabel(table)}
                            title="Click: seleziona • Right click: menu"
                          >
                            {/* DOCK DROP HINT (PRO) */}
                            {dragActive && (
                              <div
                                className={`absolute -inset-[5px] rounded-[inherit] pointer-events-none transition-opacity ${
                                  isDropTarget
                                    ? "opacity-100"
                                    : dropAllowed
                                      ? "opacity-55"
                                      : "opacity-35"
                                }`}
                                style={{
                                  boxShadow: isDropTarget
                                    ? "0 0 0 2px rgba(34,211,238,0.92), 0 0 34px rgba(34,211,238,0.32)"
                                    : dropAllowed
                                      ? "0 0 0 1px rgba(34,211,238,0.22), 0 0 22px rgba(34,211,238,0.10)"
                                      : "0 0 0 1px rgba(244,63,94,0.20), 0 0 18px rgba(244,63,94,0.10)",
                                }}
                              />
                            )}

                            {snapTableId === table.id && (
                              <div
                                className="absolute -inset-[10px] rounded-[inherit] pointer-events-none animate-ping motion-reduce:animate-none"
                                style={{
                                  boxShadow:
                                    "0 0 0 2px rgba(34,211,238,0.45), 0 0 42px rgba(34,211,238,0.22)",
                                }}
                              />
                            )}

                            {/* ARRIVING: ring “precision” che gira (molto visibile) */}
                            {isArriving && (
                              <div
                                className="absolute -inset-[3px] rounded-[inherit] pointer-events-none animate-spin motion-reduce:animate-none"
                                style={{
                                  background:
                                    "conic-gradient(from 0deg, rgb(var(--accent-rgb) / 0.00), rgb(var(--accent-rgb) / 0.62), rgb(var(--accent-rgb) / 0.00), rgb(var(--accent-rgb) / 0.42), rgb(var(--accent-rgb) / 0.00))",
                                  filter: "blur(10px)",
                                  opacity: 0.85,
                                  animationDuration: enterpriseChrome
                                    ? "3.6s"
                                    : undefined,
                                }}
                              />
                            )}

                            {/* OUTER SHELL: bordo + ombra enterprise */}
                            <div
                              className="absolute inset-0 rounded-[inherit]"
                              style={{
                                boxShadow: `
            ${shellDepth},
            0 0 0 1px rgb(var(--accent-rgb) / ${edge}),
            0 0 34px rgb(var(--accent-rgb) / ${glow})
          `,
                              }}
                            />

                            {/* INNER CARD */}
                            <div
                              className="absolute inset-[2px] rounded-[inherit] overflow-hidden"
                              style={{
                                borderRadius: `${Math.max(0, b.r - 2)}px`,
                                background: openTableStyle
                                  ? isDark
                                    ? "radial-gradient(120% 90% at 20% 12%, rgb(var(--accent-rgb) / 0.26) 0%, rgba(2,6,23,0.74) 62%), linear-gradient(180deg, rgba(2,6,23,0.76), rgba(2,6,23,0.58))"
                                    : "radial-gradient(120% 90% at 20% 12%, rgb(var(--accent-rgb) / 0.10) 0%, rgba(255,255,255,0.86) 62%), linear-gradient(180deg, rgba(255,255,255,0.88), rgba(255,255,255,0.74))"
                                  : isDark
                                    ? "rgb(var(--accent-rgb) / 0.12)"
                                    : "rgb(var(--accent-rgb) / 0.10)",
                                borderColor: openTableStyle
                                  ? "rgb(var(--accent-rgb) / 0.58)"
                                  : "rgb(var(--accent-rgb) / 0.22)",
                              }}
                            >
                              {/* Matte wash (status, super pulito) */}
                              <div
                                className="absolute inset-0 pointer-events-none"
                                style={{
                                  background: openTableStyle
                                    ? isDark
                                      ? "radial-gradient(120% 90% at 25% 18%, rgb(var(--accent-rgb) / 0.36) 0%, transparent 62%), linear-gradient(180deg, rgba(255,255,255,0.12), rgba(0,0,0,0.20))"
                                      : "radial-gradient(120% 90% at 25% 18%, rgb(var(--accent-rgb) / 0.22) 0%, transparent 62%), linear-gradient(180deg, rgba(255,255,255,0.74), rgba(255,255,255,0.52))"
                                    : isDark
                                      ? "linear-gradient(135deg, rgb(var(--accent-rgb) / 0.46), rgb(var(--accent-rgb) / 0.10))"
                                      : "linear-gradient(135deg, rgb(var(--accent-rgb) / 0.34), rgb(var(--accent-rgb) / 0.08))",
                                  filter: openTableStyle
                                    ? isUnavailable
                                      ? "saturate(0.40)"
                                      : "saturate(1.14)"
                                    : isUnavailable
                                      ? "saturate(0.55)"
                                      : "saturate(1.05)",
                                  opacity: openTableStyle ? 0.92 : 1,
                                }}
                              />

                              {/* Top hairline (precision hardware) */}
                              <div
                                className="absolute left-0 right-0 top-0 h-px pointer-events-none"
                                style={{ background: "rgba(255,255,255,0.22)" }}
                              />

                              {/* Soft depth (bottom) */}
                              <div
                                className="absolute inset-0 pointer-events-none"
                                style={{
                                  background:
                                    "linear-gradient(180deg, transparent 44%, rgba(0,0,0,0.30) 100%)",
                                }}
                              />

                              {/* Micro texture (enterprise, quasi invisibile) */}
                              <div
                                className="absolute inset-0 pointer-events-none opacity-[0.05]"
                                style={{
                                  backgroundImage:
                                    "linear-gradient(90deg, rgba(255,255,255,0.16) 0%, transparent 46%), linear-gradient(0deg, rgba(255,255,255,0.10) 0%, transparent 44%)",
                                  backgroundSize: "12px 12px",
                                  mixBlendMode: "overlay",
                                }}
                              />

                              {/* Enterprise sheen (Apple/Tesla) */}
                              {enterpriseChrome && !isUnavailable && (
                                <div
                                  className="absolute -inset-12 pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-200 [transform:translateX(-70%)_rotate(12deg)] group-hover:[animation:wepax-sheen_1.25s_ease-out]"
                                  style={{
                                    background:
                                      "linear-gradient(120deg, transparent 0%, rgba(255,255,255,0.22) 38%, transparent 70%)",
                                    mixBlendMode: "overlay",
                                  }}
                                />
                              )}

                              {/* Enterprise bevel (micro) */}
                              {enterpriseChrome && (
                                <div
                                  className="absolute inset-0 pointer-events-none rounded-[inherit]"
                                  style={{
                                    boxShadow:
                                      "inset 0 1px 0 rgba(255,255,255,0.18), inset 0 -14px 22px rgba(0,0,0,0.22)",
                                    opacity: 0.9,
                                  }}
                                />
                              )}

                              {/* Reserved: breathe leggero (non kitsch) */}
                              {isReserved && (
                                <div
                                  className={`absolute inset-0 pointer-events-none ${enterpriseChrome ? "" : "animate-pulse"} motion-reduce:animate-none`}
                                  style={{
                                    boxShadow:
                                      "inset 0 0 0 1px rgb(var(--accent-rgb) / 0.18), inset 0 0 22px rgb(var(--accent-rgb) / 0.14)",
                                    opacity: 0.9,
                                    animation: enterpriseChrome
                                      ? "wepax-breathe 2.6s ease-in-out infinite"
                                      : undefined,
                                  }}
                                />
                              )}

                              {/* Status dot: sempre visibile (aiuta a distinguere i colori anche con glass/chrome) */}
                              <div className="absolute top-2 left-2 pointer-events-none">
                                <div className="relative">
                                  <div
                                    style={{
                                      width: detail === 0 ? 6 : 8,
                                      height: detail === 0 ? 6 : 8,
                                      borderRadius: isUnavailable ? 2 : 9999,
                                      background: isUnavailable
                                        ? "rgb(var(--accent-rgb) / 0.78)"
                                        : "rgb(var(--accent-rgb) / 0.95)",
                                      boxShadow: isUnavailable
                                        ? "0 0 10px rgb(var(--accent-rgb) / 0.16)"
                                        : "0 0 18px rgb(var(--accent-rgb) / 0.38)",
                                    }}
                                  />
                                  {isArriving ? (
                                    <div
                                      className="absolute inset-0 rounded-full animate-ping motion-reduce:animate-none"
                                      style={{
                                        background:
                                          "rgb(var(--accent-rgb) / 0.22)",
                                      }}
                                    />
                                  ) : null}
                                </div>
                              </div>

                              {/* Center content */}
                              {openTableStyle ? (
                                <div className="absolute inset-0">
                                  {/* Halo ring (2030) */}
                                  {enterpriseChrome &&
                                  !isUnavailable &&
                                  detail >= 1 ? (
                                    <div
                                      className="absolute -inset-[6px] pointer-events-none rounded-[inherit]"
                                      style={{
                                        background:
                                          "conic-gradient(from 180deg, rgb(var(--accent-rgb) / 0.00), rgb(var(--accent-rgb) / 0.30), rgb(var(--accent-rgb) / 0.00), rgb(var(--accent-rgb) / 0.22), rgb(var(--accent-rgb) / 0.00))",
                                        filter: "blur(14px)",
                                        opacity: 0.42,
                                      }}
                                    />
                                  ) : null}

                                  {/* Seats ring (OpenTable) */}
                                  {otShowSeats && otSeats ? (
                                    <div className="absolute inset-0 pointer-events-none">
                                      {Array.from({ length: otSeats.top }).map(
                                        (_, i) => {
                                          const x =
                                            otInset +
                                            ((i + 1) / (otSeats.top + 1)) *
                                              (b.w - otInset * 2);
                                          return (
                                            <div
                                              key={`seat-t-${table.id}-${i}`}
                                              className="absolute rounded-full border"
                                              style={{
                                                left: x,
                                                top: Math.max(
                                                  2,
                                                  Math.round(otInset * 0.52) -
                                                    Math.round(otSeatH / 2),
                                                ),
                                                width: otSeatW,
                                                height: otSeatH,
                                                transform: "translateX(-50%)",
                                                background: isDark
                                                  ? "radial-gradient(120% 90% at 30% 18%, rgb(var(--accent-rgb) / 0.18) 0%, transparent 62%), linear-gradient(180deg, rgba(255,255,255,0.10), rgba(0,0,0,0.26))"
                                                  : "radial-gradient(120% 90% at 30% 18%, rgb(var(--accent-rgb) / 0.12) 0%, transparent 62%), linear-gradient(180deg, rgba(255,255,255,0.78), rgba(255,255,255,0.52))",
                                                borderColor:
                                                  "rgb(var(--accent-rgb) / 0.36)",
                                                boxShadow: isDark
                                                  ? "0 18px 28px rgba(0,0,0,0.28), inset 0 1px 0 rgba(255,255,255,0.14)"
                                                  : "0 14px 22px rgba(0,0,0,0.14), inset 0 1px 0 rgba(255,255,255,0.35)",
                                                opacity: isUnavailable
                                                  ? 0.45
                                                  : 0.92,
                                                backdropFilter: "blur(10px)",
                                                mixBlendMode: "normal",
                                              }}
                                            />
                                          );
                                        },
                                      )}

                                      {Array.from({
                                        length: otSeats.bottom,
                                      }).map((_, i) => {
                                        const x =
                                          otInset +
                                          ((i + 1) / (otSeats.bottom + 1)) *
                                            (b.w - otInset * 2);
                                        return (
                                          <div
                                            key={`seat-b-${table.id}-${i}`}
                                            className="absolute rounded-full border"
                                            style={{
                                              left: x,
                                              bottom: Math.max(
                                                2,
                                                Math.round(otInset * 0.52) -
                                                  Math.round(otSeatH / 2),
                                              ),
                                              width: otSeatW,
                                              height: otSeatH,
                                              transform: "translateX(-50%)",
                                              background: isDark
                                                ? "radial-gradient(120% 90% at 30% 18%, rgb(var(--accent-rgb) / 0.18) 0%, transparent 62%), linear-gradient(180deg, rgba(255,255,255,0.10), rgba(0,0,0,0.26))"
                                                : "radial-gradient(120% 90% at 30% 18%, rgb(var(--accent-rgb) / 0.12) 0%, transparent 62%), linear-gradient(180deg, rgba(255,255,255,0.78), rgba(255,255,255,0.52))",
                                              borderColor:
                                                "rgb(var(--accent-rgb) / 0.36)",
                                              boxShadow: isDark
                                                ? "0 18px 28px rgba(0,0,0,0.28), inset 0 1px 0 rgba(255,255,255,0.14)"
                                                : "0 14px 22px rgba(0,0,0,0.14), inset 0 1px 0 rgba(255,255,255,0.35)",
                                              opacity: isUnavailable
                                                ? 0.45
                                                : 0.92,
                                              backdropFilter: "blur(10px)",
                                              mixBlendMode: "normal",
                                            }}
                                          />
                                        );
                                      })}

                                      {Array.from({ length: otSeats.left }).map(
                                        (_, i) => {
                                          const y =
                                            otInset +
                                            ((i + 1) / (otSeats.left + 1)) *
                                              (b.h - otInset * 2);
                                          return (
                                            <div
                                              key={`seat-l-${table.id}-${i}`}
                                              className="absolute rounded-full border"
                                              style={{
                                                top: y,
                                                left: Math.max(
                                                  2,
                                                  Math.round(otInset * 0.52) -
                                                    Math.round(otSeatH / 2),
                                                ),
                                                width: otSeatW,
                                                height: otSeatH,
                                                transform:
                                                  "translateY(-50%) rotate(90deg)",
                                                transformOrigin: "center",
                                                background: isDark
                                                  ? "radial-gradient(120% 90% at 30% 18%, rgb(var(--accent-rgb) / 0.18) 0%, transparent 62%), linear-gradient(180deg, rgba(255,255,255,0.10), rgba(0,0,0,0.26))"
                                                  : "radial-gradient(120% 90% at 30% 18%, rgb(var(--accent-rgb) / 0.12) 0%, transparent 62%), linear-gradient(180deg, rgba(255,255,255,0.78), rgba(255,255,255,0.52))",
                                                borderColor:
                                                  "rgb(var(--accent-rgb) / 0.36)",
                                                boxShadow: isDark
                                                  ? "0 18px 28px rgba(0,0,0,0.28), inset 0 1px 0 rgba(255,255,255,0.14)"
                                                  : "0 14px 22px rgba(0,0,0,0.14), inset 0 1px 0 rgba(255,255,255,0.35)",
                                                opacity: isUnavailable
                                                  ? 0.45
                                                  : 0.92,
                                                backdropFilter: "blur(10px)",
                                                mixBlendMode: "normal",
                                              }}
                                            />
                                          );
                                        },
                                      )}

                                      {Array.from({
                                        length: otSeats.right,
                                      }).map((_, i) => {
                                        const y =
                                          otInset +
                                          ((i + 1) / (otSeats.right + 1)) *
                                            (b.h - otInset * 2);
                                        return (
                                          <div
                                            key={`seat-r-${table.id}-${i}`}
                                            className="absolute rounded-full border"
                                            style={{
                                              top: y,
                                              right: Math.max(
                                                2,
                                                Math.round(otInset * 0.52) -
                                                  Math.round(otSeatH / 2),
                                              ),
                                              width: otSeatW,
                                              height: otSeatH,
                                              transform:
                                                "translateY(-50%) rotate(90deg)",
                                              transformOrigin: "center",
                                              background: isDark
                                                ? "radial-gradient(120% 90% at 30% 18%, rgb(var(--accent-rgb) / 0.18) 0%, transparent 62%), linear-gradient(180deg, rgba(255,255,255,0.10), rgba(0,0,0,0.26))"
                                                : "radial-gradient(120% 90% at 30% 18%, rgb(var(--accent-rgb) / 0.12) 0%, transparent 62%), linear-gradient(180deg, rgba(255,255,255,0.78), rgba(255,255,255,0.52))",
                                              borderColor:
                                                "rgb(var(--accent-rgb) / 0.36)",
                                              boxShadow: isDark
                                                ? "0 18px 28px rgba(0,0,0,0.28), inset 0 1px 0 rgba(255,255,255,0.14)"
                                                : "0 14px 22px rgba(0,0,0,0.14), inset 0 1px 0 rgba(255,255,255,0.35)",
                                              opacity: isUnavailable
                                                ? 0.45
                                                : 0.92,
                                              backdropFilter: "blur(10px)",
                                              mixBlendMode: "normal",
                                            }}
                                          />
                                        );
                                      })}
                                    </div>
                                  ) : null}

                                  {/* Table surface */}
                                  <div
                                    className="absolute pointer-events-none"
                                    style={{
                                      left: otInset,
                                      right: otInset,
                                      top: otInset,
                                      bottom: otInset,
                                      borderRadius: `${Math.max(10, Math.round(Math.min(b.w, b.h) * 0.14))}px`,
                                      background: isDark
                                        ? "radial-gradient(150% 120% at 22% 18%, rgb(var(--accent-rgb) / 0.22) 0%, transparent 58%), radial-gradient(120% 90% at 80% 86%, rgba(255,255,255,0.10) 0%, transparent 55%), linear-gradient(180deg, rgba(15,23,42,0.32), rgba(2,6,23,0.62))"
                                        : "radial-gradient(150% 120% at 22% 18%, rgb(var(--accent-rgb) / 0.16) 0%, transparent 58%), radial-gradient(120% 90% at 80% 86%, rgba(255,255,255,0.20) 0%, transparent 55%), linear-gradient(180deg, rgba(255,255,255,0.78), rgba(255,255,255,0.52))",
                                      border:
                                        "1px solid rgb(var(--accent-rgb) / 0.42)",
                                      boxShadow:
                                        "0 18px 36px rgba(0,0,0,0.22), inset 0 1px 0 rgba(255,255,255,0.16), inset 0 -20px 28px rgba(0,0,0,0.32)",
                                      filter: isUnavailable
                                        ? "saturate(0.48)"
                                        : undefined,
                                      backdropFilter: "blur(14px)",
                                    }}
                                  />

                                  {/* Corner brackets (2030) */}
                                  {enterpriseChrome &&
                                  !isUnavailable &&
                                  detail >= 1 ? (
                                    <div
                                      className="absolute pointer-events-none"
                                      style={{
                                        left: otInset + 4,
                                        right: otInset + 4,
                                        top: otInset + 4,
                                        bottom: otInset + 4,
                                        borderRadius: `${Math.max(10, Math.round(Math.min(b.w, b.h) * 0.16))}px`,
                                        opacity: 0.85,
                                        filter:
                                          "drop-shadow(0 0 12px rgb(var(--accent-rgb) / 0.18))",
                                      }}
                                    >
                                      <div
                                        style={{
                                          position: "absolute",
                                          left: 0,
                                          top: 0,
                                          width: otCorner,
                                          height: otCorner,
                                          borderLeft: `${otCornerT}px solid rgb(var(--accent-rgb) / 0.55)`,
                                          borderTop: `${otCornerT}px solid rgb(var(--accent-rgb) / 0.55)`,
                                          borderTopLeftRadius: 12,
                                          opacity: 0.95,
                                        }}
                                      />
                                      <div
                                        style={{
                                          position: "absolute",
                                          right: 0,
                                          top: 0,
                                          width: otCorner,
                                          height: otCorner,
                                          borderRight: `${otCornerT}px solid rgb(var(--accent-rgb) / 0.55)`,
                                          borderTop: `${otCornerT}px solid rgb(var(--accent-rgb) / 0.55)`,
                                          borderTopRightRadius: 12,
                                          opacity: 0.95,
                                        }}
                                      />
                                      <div
                                        style={{
                                          position: "absolute",
                                          left: 0,
                                          bottom: 0,
                                          width: otCorner,
                                          height: otCorner,
                                          borderLeft: `${otCornerT}px solid rgb(var(--accent-rgb) / 0.55)`,
                                          borderBottom: `${otCornerT}px solid rgb(var(--accent-rgb) / 0.55)`,
                                          borderBottomLeftRadius: 12,
                                          opacity: 0.95,
                                        }}
                                      />
                                      <div
                                        style={{
                                          position: "absolute",
                                          right: 0,
                                          bottom: 0,
                                          width: otCorner,
                                          height: otCorner,
                                          borderRight: `${otCornerT}px solid rgb(var(--accent-rgb) / 0.55)`,
                                          borderBottom: `${otCornerT}px solid rgb(var(--accent-rgb) / 0.55)`,
                                          borderBottomRightRadius: 12,
                                          opacity: 0.95,
                                        }}
                                      />
                                    </div>
                                  ) : null}

                                  {/* Numero sempre centrato */}
                                  <div className="absolute inset-0 grid place-items-center text-center px-2">
                                    <div
                                      className={`leading-none font-extrabold tabular-nums ${tableChrome.textMain} !bg-transparent !px-0 !py-0 !rounded-none !shadow-none`}
                                      style={{
                                        fontFamily:
                                          '"Sora","Space Grotesk","Orbitron",ui-sans-serif,system-ui,-apple-system,"Segoe UI",Inter,Roboto',
                                        fontSize:
                                          detail === 0
                                            ? 24
                                            : detail === 1
                                              ? 34
                                              : 40,
                                        letterSpacing: "-0.06em",
                                        backgroundImage: isDark
                                          ? "linear-gradient(180deg, rgba(255,255,255,0.98), rgba(255,255,255,0.62))"
                                          : "linear-gradient(180deg, rgba(15,23,42,0.92), rgba(15,23,42,0.62))",
                                        ["WebkitBackgroundClip" as any]: "text",
                                        color: "transparent",
                                        textShadow: isDark
                                          ? "0 14px 34px rgba(0,0,0,0.56)"
                                          : "0 10px 22px rgba(0,0,0,0.22)",
                                      }}
                                    >
                                      {num}
                                    </div>
                                  </div>

                                  {/* Micro label/res (senza pill nero) */}
                                  {detail >= 2 && (showRes || showLabel) ? (
                                    <div className="absolute left-0 right-0 bottom-2 px-2 flex justify-center pointer-events-none">
                                      <div
                                        className={`${tableChrome.textSub} font-semibold truncate max-w-[94%] text-center`}
                                        style={{
                                          fontFamily:
                                            '"Sora","Space Grotesk","Orbitron",ui-sans-serif,system-ui,-apple-system,"Segoe UI",Inter,Roboto',
                                          fontSize: 10,
                                          letterSpacing: "0.08em",
                                          lineHeight: 1.05,
                                          opacity: isDark ? 0.92 : 0.82,
                                          textShadow: isDark
                                            ? "0 10px 22px rgba(0,0,0,0.46)"
                                            : "0 8px 18px rgba(0,0,0,0.14)",
                                        }}
                                        title={
                                          showRes
                                            ? `${res?.name || "Ospite"} · ${res?.time || "—"} · ${res?.pax ?? "—"} pax`
                                            : label
                                        }
                                      >
                                        {showRes
                                          ? res?.name || "Ospite"
                                          : label}
                                      </div>
                                    </div>
                                  ) : null}
                                </div>
                              ) : (
                                <div className="absolute inset-0">
                                  {/* Numero sempre centrato */}
                                  <div className="absolute inset-0 grid place-items-center text-center px-2">
                                    <div
                                      className={`leading-none font-extrabold tabular-nums ${tableChrome.textMain} !bg-transparent !px-0 !py-0 !rounded-none !shadow-none`}
                                      style={{
                                        fontFamily:
                                          '"Sora","Space Grotesk","Orbitron",ui-sans-serif,system-ui,-apple-system,"Segoe UI",Inter,Roboto',
                                        fontSize:
                                          detail === 0
                                            ? 24
                                            : detail === 1
                                              ? 34
                                              : 40,
                                        letterSpacing: "-0.06em",
                                        backgroundImage: isDark
                                          ? "linear-gradient(180deg, rgba(255,255,255,0.98), rgba(255,255,255,0.62))"
                                          : "linear-gradient(180deg, rgba(15,23,42,0.92), rgba(15,23,42,0.62))",
                                        ["WebkitBackgroundClip" as any]: "text",
                                        color: "transparent",
                                        textShadow: isDark
                                          ? "0 14px 34px rgba(0,0,0,0.56)"
                                          : "0 10px 22px rgba(0,0,0,0.22)",
                                      }}
                                    >
                                      {num}
                                    </div>
                                  </div>

                                  {/* Badge ancorata in basso (non sposta il numero) */}
                                  {detail >= 1 && (showRes || showLabel) ? (
                                    <div className="absolute left-0 right-0 bottom-2 px-2 flex justify-center pointer-events-none">
                                      <div
                                        className="max-w-[94%] rounded-full border border-white/10 px-2.5 py-1"
                                        style={{
                                          background: isDark
                                            ? "rgba(0,0,0,0.20)"
                                            : "rgba(255,255,255,0.22)",
                                          backdropFilter: "blur(12px)",
                                          boxShadow:
                                            "inset 0 1px 0 rgba(255,255,255,0.10)",
                                        }}
                                        title={
                                          showRes
                                            ? `${res?.name || "Ospite"} · ${res?.time || "—"} · ${res?.pax ?? "—"} pax`
                                            : label
                                        }
                                      >
                                        <div
                                          className={`${tableChrome.textSub} font-semibold truncate`}
                                          style={{
                                            fontFamily:
                                              '"Sora","Space Grotesk","Orbitron",ui-sans-serif,system-ui,-apple-system,"Segoe UI",Inter,Roboto',
                                            fontSize: 10.5,
                                            letterSpacing: "0.08em",
                                            lineHeight: 1.05,
                                            opacity: isDark ? 0.92 : 0.85,
                                          }}
                                        >
                                          {showRes
                                            ? res?.name || "Ospite"
                                            : label}
                                        </div>
                                        {showRes && detail >= 2 ? (
                                          <div
                                            className="mt-0.5 text-[10px] text-slate-400 truncate"
                                            style={{
                                              letterSpacing: "0.06em",
                                              opacity: 0.8,
                                            }}
                                          >
                                            {res?.time || "—"} ·{" "}
                                            {res?.pax ?? "—"} pax
                                          </div>
                                        ) : null}
                                      </div>
                                    </div>
                                  ) : null}
                                </div>
                              )}
                              {/* Merge badge */}
                              {table.status === "merged" && (
                                <div className="absolute top-2 right-2 pointer-events-none">
                                  <span className="px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-fuchsia-500/18 border border-fuchsia-400/30 text-fuchsia-100">
                                    MERGE
                                  </span>
                                </div>
                              )}

                              {/* Occupied: “solid confidence” */}
                              {isOccupied && (
                                <div
                                  className="absolute inset-0 pointer-events-none"
                                  style={{
                                    boxShadow:
                                      "inset 0 0 0 1px rgba(255,255,255,0.08), inset 0 -32px 40px rgba(0,0,0,0.32)",
                                  }}
                                />
                              )}
                            </div>
                          </div>
                        );
                      })}

                      {/* Hover card (ridotta: niente pax/ospiti qui, solo info base) */}
                      {hoverCard && (
                        <div
                          className="fixed z-50 pointer-events-none"
                          style={{
                            left: hoverCard.x + 14,
                            top: hoverCard.y + 14,
                          }}
                        >
                          <div className="rounded-xl border border-slate-700/80 bg-slate-900/95 px-3 py-2 text-[11px] text-slate-200 shadow-2xl max-w-[360px]">
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-slate-100">
                                {hoverCard.table.table_label}
                              </span>
                              <span className="text-slate-400">
                                #{hoverCard.table.table_number}
                              </span>
                              <span className="text-slate-400">·</span>
                              <span className="text-slate-300">
                                {statusLabel(hoverCard.table.status)}
                              </span>
                            </div>
                            <div className="mt-0.5 text-slate-400">
                              Area:{" "}
                              {getAreaNameById(
                                areas,
                                hoverCard.table.area_id,
                              ) || "—"}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* DOCK BAY (PRO+) */}
                <div
                  className="relative z-40 shrink-0 pointer-events-auto border-t border-slate-800/70 bg-slate-950/55 backdrop-blur-xl overflow-hidden"
                  style={{ height: dockTucked || !dockOpen ? 64 : 176 }}
                >
                  <div className="px-3 py-2 flex items-center gap-2">
                    <div className="min-w-0">
                      <div className="text-[11px] uppercase tracking-widest text-slate-500">
                        Dock prenotazioni
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="text-sm font-bold text-slate-100 truncate">
                          {settings.viewAll
                            ? "Tutte le aree"
                            : activeAreaName || "Area"}
                        </div>
                        <span className="text-xs font-semibold text-slate-400">
                          {settings.viewAll
                            ? todayReservations.length
                            : reservationsForActiveArea.length}
                          {!settings.viewAll ? (
                            <div className="flex items-center gap-1">
                              <span
                                className="inline-flex items-center gap-1 rounded-full border border-slate-800/70 bg-slate-900/40 px-2 py-0.5 text-[11px] text-slate-200/80"
                                title="Prenotazioni senza tavolo"
                              >
                                ☐ {unassignedForActiveArea.length}
                              </span>
                              <span
                                className="inline-flex items-center gap-1 rounded-full border border-slate-800/70 bg-slate-900/35 px-2 py-0.5 text-[11px] text-slate-200/70"
                                title="Prenotazioni assegnate a un tavolo"
                              >
                                ✅ {assignedForActiveArea.length}
                              </span>
                            </div>
                          ) : null}
                        </span>
                        {dockTucked ? (
                          <span className="text-[10px] text-slate-500">
                            Pan/Zoom
                          </span>
                        ) : null}
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        Trascina il manico{" "}
                        <span className="text-slate-200 font-semibold">⠿</span>{" "}
                        su un tavolo. <span className="ml-1">ESC annulla.</span>
                      </div>
                    </div>

                    <div className="ml-auto flex items-center gap-2">
                      <div className="relative">
                        <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                        <input
                          value={dockQuery}
                          onChange={(e) => setDockQuery(e.target.value)}
                          placeholder="Cerca (nome / ora / pax / tavolo)…"
                          className="w-[260px] rounded-xl border border-slate-700/70 bg-slate-900/55 pl-10 pr-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/30"
                        />
                      </div>

                      <button
                        onClick={() => {
                          const base =
                            settings.viewAll || !selectedArea
                              ? tables
                              : tables.filter(
                                  (t) => t.area_id === selectedArea,
                                );
                          fitToTables(base, { padding: 80, force: true });
                        }}
                        className="w-9 h-9 rounded-xl border border-slate-700/70 bg-slate-900/55 text-slate-200 flex items-center justify-center hover:border-slate-500"
                        title="Fit griglia"
                      >
                        <Maximize2 className="w-4 h-4" />
                      </button>

                      <button
                        onClick={handlePrint}
                        className="w-9 h-9 rounded-xl border border-slate-700/70 bg-slate-900/55 text-slate-200 flex items-center justify-center hover:border-slate-500"
                        title="Stampa griglia A4"
                      >
                        <Printer className="w-4 h-4" />
                      </button>

                      <button
                        onClick={() => setEnterpriseChrome((v) => !v)}
                        className={`w-9 h-9 rounded-xl border flex items-center justify-center transition-colors ${enterpriseChrome ? "border-cyan-400/70 bg-cyan-500/10 text-cyan-100" : "border-slate-700/70 bg-slate-900/55 text-slate-200"} hover:border-slate-500`}
                        title={
                          enterpriseChrome
                            ? "Chrome Enterprise: ON"
                            : "Chrome Enterprise: OFF"
                        }
                      >
                        <Sparkles className="w-4 h-4" />
                      </button>

                      <button
                        onClick={() => setDockShowAssigned((v) => !v)}
                        className="w-9 h-9 rounded-xl border border-slate-700/70 bg-slate-900/55 text-slate-200 flex items-center justify-center hover:border-slate-500"
                        title={
                          dockShowAssigned
                            ? "Nascondi assegnate"
                            : "Mostra anche assegnate"
                        }
                      >
                        {dockShowAssigned ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>

                      <button
                        onClick={() => setDockOpen((v) => !v)}
                        className="w-9 h-9 rounded-xl border border-slate-700/70 bg-slate-900/55 text-slate-200 flex items-center justify-center hover:border-slate-500"
                        title={dockOpen ? "Compatta dock" : "Espandi dock"}
                      >
                        {dockOpen ? (
                          <ChevronDown className="w-4 h-4" />
                        ) : (
                          <ChevronUp className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  {!dockTucked && dockOpen && (
                    <div
                      className="px-3 pb-3 overflow-y-auto"
                      style={{ maxHeight: 112 }}
                    >
                      {(() => {
                        const baseAll = settings.viewAll
                          ? [...todayReservations]
                          : [...reservationsForActiveArea];
                        const q = (dockQuery || "").trim().toLowerCase();
                        const base = q
                          ? baseAll.filter((r) => {
                              const hay =
                                `${r.name || ""} ${r.time || ""} ${r.pax ?? ""} ${r.area || ""} ${r.table_number ?? ""}`.toLowerCase();
                              return hay.includes(q);
                            })
                          : baseAll;

                        const un = base
                          .filter((r) => r.table_number == null)
                          .sort((a, b) =>
                            (a.time || "").localeCompare(b.time || ""),
                          );
                        const asg = base
                          .filter((r) => r.table_number != null)
                          .sort((a, b) =>
                            (a.time || "").localeCompare(b.time || ""),
                          );

                        const Card = (
                          r: ReservationMini,
                          assigned: boolean = false,
                        ) => (
                          <div
                            key={r.id}
                            className={`group flex gap-2 rounded-2xl border px-2.5 py-2 transition min-w-[260px] ${
                              dockDragResId === r.id
                                ? assigned
                                  ? "border-sky-400/60 bg-sky-500/10"
                                  : "border-cyan-400/60 bg-cyan-500/10"
                                : assigned
                                  ? "border-slate-800/70 bg-slate-950/15 hover:bg-slate-900/35"
                                  : "border-slate-800/70 bg-slate-950/25 hover:bg-slate-900/45"
                            }`}
                          >
                            <button
                              onClick={() => {
                                setQuickAssignResId(r.id);
                                flashQuickMsg(
                                  "info",
                                  assigned
                                    ? `Selezionato (sposta): ${r.time || "—"} · ${r.name || "Ospite"} (T${r.table_number}).`
                                    : `Selezionato: ${r.time || "—"} · ${r.name || "Ospite"} (${r.pax ?? "—"} pax).`,
                                );
                              }}
                              className="flex-1 text-left"
                              title={
                                assigned
                                  ? "Click: seleziona per spostare"
                                  : "Click: seleziona"
                              }
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div className="text-sm font-semibold text-slate-100 truncate">
                                  {r.name || "Ospite"}
                                </div>
                                <div className="text-xs text-slate-400 whitespace-nowrap">
                                  {assigned ? (
                                    <span className="text-emerald-200 font-semibold">
                                      T{r.table_number}
                                    </span>
                                  ) : (
                                    <span>
                                      {r.time || "—"} · {r.pax ?? "—"} pax
                                    </span>
                                  )}
                                </div>
                              </div>
                              <div className="mt-0.5 text-[11px] text-slate-500 truncate">
                                {assigned
                                  ? `${r.time || "—"} · ${r.pax ?? "—"} pax · ${r.area || activeAreaName || "—"}`
                                  : r.area || activeAreaName || "—"}
                              </div>
                            </button>

                            <button
                              onPointerDown={(e) => beginDockDrag(r, e)}
                              className="w-10 shrink-0 rounded-xl border border-slate-700/70 bg-slate-900/55 grid place-items-center text-slate-200 hover:border-slate-500 cursor-grab active:cursor-grabbing"
                              title={
                                assigned
                                  ? "Trascina su un altro tavolo (sposta)"
                                  : "Trascina sul tavolo"
                              }
                            >
                              <Move className="w-4 h-4" />
                            </button>
                          </div>
                        );

                        return (
                          <div className="grid gap-3 lg:grid-cols-2">
                            <div>
                              <div className="flex items-center justify-between">
                                <div className="text-[11px] uppercase tracking-widest text-slate-500">
                                  Da assegnare
                                </div>
                                <div className="text-[11px] text-slate-400">
                                  {un.length}
                                </div>
                              </div>
                              <div className="mt-2 flex gap-2 overflow-x-auto pb-1 pr-1">
                                {un.length === 0 ? (
                                  <div className="text-sm text-slate-400 px-2 py-2">
                                    Nessuna.
                                  </div>
                                ) : (
                                  un.map((r) => Card(r, false))
                                )}
                              </div>
                            </div>

                            {dockShowAssigned ? (
                              <div>
                                <div className="flex items-center justify-between">
                                  <div className="text-[11px] uppercase tracking-widest text-slate-500">
                                    Assegnate
                                  </div>
                                  <div className="text-[11px] text-slate-400">
                                    {asg.length}
                                  </div>
                                </div>
                                <div className="mt-2 flex gap-2 overflow-x-auto pb-1 pr-1">
                                  {asg.length === 0 ? (
                                    <div className="text-sm text-slate-400 px-2 py-2">
                                      Nessuna.
                                    </div>
                                  ) : (
                                    asg.map((r) => Card(r, true))
                                  )}
                                </div>
                              </div>
                            ) : (
                              <div className="rounded-2xl border border-slate-800/70 bg-slate-950/20 p-3 text-sm text-slate-400 flex items-center justify-center h-[96px]">
                                <div className="text-center">
                                  <div className="font-semibold text-slate-200">
                                    Assegnate nascoste
                                  </div>
                                  <div className="text-xs text-slate-500 mt-0.5">
                                    Attiva l’icona 👁 per vedere anche quelle
                                    già piazzate.
                                  </div>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })()}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </section>

          {/* =========================
        COLONNA DESTRA (PANNELLO)
        ========================= */}
          <aside className="hidden lg:block">
            <div className="sticky top-4 max-h-[calc(100vh-1rem)] overflow-auto">
              <div
                className={`rounded-2xl border ${
                  isDark
                    ? "border-slate-800 bg-slate-900/70"
                    : "border-slate-300 bg-white/70"
                } backdrop-blur shadow-[0_0_40px_rgba(15,23,42,0.35)] overflow-hidden`}
              >
                <div className="p-4 border-b border-slate-800/70 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <MoreVertical className="w-4 h-4 text-slate-400" />
                    <h3 className="text-sm font-semibold text-slate-100">
                      Pannello
                    </h3>
                    <span className="text-[11px] text-slate-400">
                      {isLayoutMode ? "Layout tools" : "Operatore"}
                    </span>
                  </div>

                  {!isLayoutMode && (
                    <button
                      onClick={() => setOperatorMode((p) => !p)}
                      className={`inline-flex items-center gap-1 rounded-full border px-2 py-1 text-[11px] ${
                        operatorMode
                          ? "border-emerald-500/60 bg-emerald-500/10 text-emerald-200"
                          : "border-slate-700/70 bg-slate-900/60 text-slate-300"
                      }`}
                      title="Abilita/disabilita interazione operatore (click tavolo apre drawer)"
                    >
                      <CheckCircle2 className="w-3 h-3" />
                      {operatorMode ? "Operatore ON" : "Operatore OFF"}
                    </button>
                  )}
                </div>

                {!isLayoutMode ? (
                  <div className="p-4 space-y-3">
                    {(() => {
                      const t = activeTable || selectedTable;
                      if (!t) {
                        return (
                          <div className="rounded-xl border border-slate-800/80 bg-slate-950/30 p-4 text-sm text-slate-300">
                            Seleziona un tavolo per vedere dettagli e azioni
                            rapide.
                          </div>
                        );
                      }

                      const areaName = getAreaNameById(areas, t.area_id) || "—";
                      const r = getReservationForTable(t);
                      const mins =
                        t.status === "occupied"
                          ? minutesSince(t.check_in_time)
                          : null;
                      const st = getStatusStyles(t.status);

                      return (
                        <>
                          <div className="rounded-2xl border border-slate-800/80 bg-slate-950/30 p-4">
                            <div className="flex items-start justify-between gap-3">
                              <div>
                                <div className="flex items-center gap-2">
                                  <h4 className="text-base font-bold text-slate-100">
                                    {t.table_label || `T${t.table_number}`}
                                    <span className="ml-2 text-slate-400 font-semibold">
                                      #{t.table_number}
                                    </span>
                                  </h4>
                                </div>

                                <div className="mt-1 text-xs text-slate-400">
                                  Area:{" "}
                                  <span className="text-slate-200/90 font-semibold">
                                    {areaName}
                                  </span>
                                  <span className="mx-2 text-slate-600">•</span>
                                  Stato:{" "}
                                  <span className="text-slate-200/90 font-semibold">
                                    {statusLabel(t.status)}
                                  </span>
                                </div>

                                <div className="mt-2 flex flex-wrap gap-1.5">
                                  <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-black/20 border border-white/10 text-white/90">
                                    {t.capacity} pax
                                  </span>
                                  <span
                                    className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${st.chip} bg-black/15`}
                                  >
                                    👥 {t.guests_count ?? 0}/{t.capacity}
                                  </span>
                                  {mins != null && (
                                    <span
                                      className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${st.chip} bg-black/15`}
                                    >
                                      ⏱ {mins}m
                                    </span>
                                  )}
                                </div>
                              </div>

                              <div className="flex flex-col items-end gap-2">
                                <button
                                  onClick={async () => {
                                    try {
                                      await navigator.clipboard.writeText(t.id);
                                    } catch {}
                                  }}
                                  className="inline-flex items-center gap-1 rounded-full border border-slate-700/80 bg-slate-900/70 px-2 py-1 text-[11px] text-slate-200 hover:border-slate-500"
                                  title="Copia Table ID"
                                >
                                  <Copy className="w-3 h-3" />
                                  Copy ID
                                </button>

                                <button
                                  onClick={() => {
                                    setActiveTableId(t.id);
                                    setSelectedTableId(t.id);
                                    setDrawerOpen(true);
                                  }}
                                  className="inline-flex items-center gap-1 rounded-full border border-cyan-500/50 bg-cyan-500/10 px-2 py-1 text-[11px] text-cyan-200 hover:bg-cyan-500/20"
                                  title="Apri drawer"
                                >
                                  <ArrowRight className="w-3 h-3" />
                                  Dettagli
                                </button>
                              </div>
                            </div>

                            <div className="mt-3 rounded-xl border border-slate-800/70 bg-slate-950/35 p-3">
                              <div className="flex items-center justify-between">
                                <p className="text-xs uppercase tracking-widest text-slate-500">
                                  Prenotazione (oggi)
                                </p>
                                <span className="text-[11px] text-slate-400">
                                  {todayISO}
                                </span>
                              </div>

                              {r ? (
                                <div className="mt-2 text-sm text-slate-200">
                                  <div className="font-semibold text-slate-100">
                                    {r.name || "Ospite"}{" "}
                                    <span className="text-slate-400 font-semibold">
                                      ·
                                    </span>{" "}
                                    <span className="text-slate-300">
                                      {r.time || "—"}
                                    </span>{" "}
                                    <span className="text-slate-400 font-semibold">
                                      ·
                                    </span>{" "}
                                    <span className="text-slate-300">
                                      {r.pax ?? "—"} pax
                                    </span>
                                  </div>
                                  <div className="mt-1 text-xs text-slate-400">
                                    Area prenotazione:{" "}
                                    <span className="text-slate-200/90">
                                      {r.area || "—"}
                                    </span>
                                  </div>
                                </div>
                              ) : (
                                <div className="mt-2 text-sm text-slate-400">
                                  Nessuna prenotazione collegata (puoi
                                  assegnarne una).
                                </div>
                              )}
                            </div>

                            <div className="mt-3 grid grid-cols-2 gap-2">
                              <button
                                onClick={() =>
                                  updateTableStatus(
                                    t.id,
                                    "available",
                                    "operator",
                                  )
                                }
                                className="inline-flex items-center justify-center gap-1 rounded-xl border border-emerald-500/50 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200 hover:bg-emerald-500/15"
                                title="Libera tavolo"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                Libera
                              </button>

                              <button
                                onClick={() =>
                                  updateTableStatus(
                                    t.id,
                                    "reserved",
                                    "operator",
                                  )
                                }
                                className="inline-flex items-center justify-center gap-1 rounded-xl border border-sky-500/50 bg-sky-500/10 px-3 py-2 text-xs text-sky-200 hover:bg-sky-500/15"
                                title="Segna prenotato"
                              >
                                <Zap className="w-3.5 h-3.5" />
                                Prenotato
                              </button>

                              <button
                                onClick={() =>
                                  updateTableStatus(
                                    t.id,
                                    "arriving",
                                    "operator",
                                  )
                                }
                                className="inline-flex items-center justify-center gap-1 rounded-xl border border-amber-500/50 bg-amber-500/10 px-3 py-2 text-xs text-amber-200 hover:bg-amber-500/15"
                                title="In arrivo"
                              >
                                <AlertCircle className="w-3.5 h-3.5" />
                                In arrivo
                              </button>

                              <button
                                onClick={() =>
                                  updateTableStatus(
                                    t.id,
                                    "unavailable",
                                    "operator",
                                  )
                                }
                                className="inline-flex items-center justify-center gap-1 rounded-xl border border-slate-500/50 bg-slate-500/10 px-3 py-2 text-xs text-slate-200 hover:bg-slate-500/15"
                                title="Metti offline"
                              >
                                <Lock className="w-3.5 h-3.5" />
                                Offline
                              </button>
                            </div>

                            <div className="mt-3 grid grid-cols-2 gap-2">
                              <button
                                onClick={() => {
                                  setAssignPickId("");
                                  setMoveTargetId("");
                                  setAssignPanel({
                                    x:
                                      typeof window !== "undefined"
                                        ? window.innerWidth - 360
                                        : 900,
                                    y: 180,
                                    tableId: t.id,
                                    mode: "assign",
                                  });
                                }}
                                className="inline-flex items-center justify-center gap-1 rounded-xl border border-cyan-500/50 bg-cyan-500/10 px-3 py-2 text-xs text-cyan-200 hover:bg-cyan-500/15"
                              >
                                <Plus className="w-3.5 h-3.5" />
                                Assegna
                              </button>

                              <button
                                onClick={() => checkoutTable(t)}
                                className="inline-flex items-center justify-center gap-1 rounded-xl border border-rose-500/50 bg-rose-500/10 px-3 py-2 text-xs text-rose-200 hover:bg-rose-500/15"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                Checkout
                              </button>
                            </div>

                            <div className="mt-3 rounded-xl border border-slate-800/70 bg-slate-950/30 p-3">
                              <div className="flex items-center justify-between">
                                <p className="text-xs uppercase tracking-widest text-slate-500">
                                  Ospiti
                                </p>
                                <span className="text-[11px] text-slate-400">
                                  {t.guests_count ?? 0} / {t.capacity}
                                </span>
                              </div>

                              <div className="mt-2 flex items-center justify-between gap-2">
                                <button
                                  onClick={() =>
                                    setGuests(t.id, (t.guests_count ?? 0) - 1)
                                  }
                                  className="w-9 h-9 rounded-xl border border-slate-700/70 bg-slate-900/60 text-slate-200 hover:border-slate-500 flex items-center justify-center"
                                >
                                  <Minus className="w-4 h-4" />
                                </button>

                                <div className="flex-1 text-center text-sm text-slate-200 font-semibold">
                                  {t.guests_count ?? 0}
                                </div>

                                <button
                                  onClick={() =>
                                    setGuests(t.id, (t.guests_count ?? 0) + 1)
                                  }
                                  className="w-9 h-9 rounded-xl border border-slate-700/70 bg-slate-900/60 text-slate-200 hover:border-slate-500 flex items-center justify-center"
                                >
                                  <Plus className="w-4 h-4" />
                                </button>
                              </div>
                            </div>

                            <div className="mt-3 grid grid-cols-2 gap-2">
                              <button
                                onClick={async () => {
                                  await patchTableRow(
                                    t.id,
                                    {
                                      fully_seated: !t.fully_seated,
                                      fully_seated_at: !t.fully_seated
                                        ? new Date().toISOString()
                                        : null,
                                    } as any,
                                    !t.fully_seated
                                      ? "fully_seated_on"
                                      : "fully_seated_off",
                                    "operator",
                                  );
                                }}
                                className={`inline-flex items-center justify-center gap-1 rounded-xl border px-3 py-2 text-xs ${
                                  t.fully_seated
                                    ? "border-emerald-500/50 bg-emerald-500/10 text-emerald-200"
                                    : "border-slate-700/70 bg-slate-900/60 text-slate-300"
                                }`}
                                title="Segna tavolo completamente seduto"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                {t.fully_seated ? "Seated ✅" : "Seated"}
                              </button>

                              <button
                                onClick={() => {
                                  setContextMenu({
                                    x:
                                      typeof window !== "undefined"
                                        ? window.innerWidth - 280
                                        : 980,
                                    y: 220,
                                    table: t,
                                  });
                                }}
                                className="inline-flex items-center justify-center gap-1 rounded-xl border border-slate-700/70 bg-slate-900/60 px-3 py-2 text-xs text-slate-200 hover:border-slate-500"
                                title="Apri menu"
                              >
                                <MoreVertical className="w-3.5 h-3.5" />
                                Menu
                              </button>
                            </div>
                          </div>

                          <div className="rounded-2xl border border-slate-800/80 bg-slate-950/25 p-4">
                            <div className="flex items-center justify-between">
                              <p className="text-xs uppercase tracking-widest text-slate-500">
                                Prenotazioni rimaste
                              </p>
                              <button
                                onClick={() => loadTodayReservations()}
                                className="inline-flex items-center gap-1 rounded-full border border-slate-700/70 bg-slate-900/60 px-2 py-1 text-[11px] text-slate-200 hover:border-slate-500"
                                title="Ricarica"
                              >
                                <RefreshCw className="w-3 h-3" />
                                Refresh
                              </button>
                            </div>

                            <div className="mt-2 space-y-1 max-h-[240px] overflow-auto pr-1">
                              {todayReservations
                                .filter((x) => x.table_number == null)
                                .filter((x) =>
                                  !activeAreaName
                                    ? true
                                    : sameArea(x.area, activeAreaName),
                                )
                                .sort((a, b) =>
                                  (a.time || "").localeCompare(b.time || ""),
                                )
                                .slice(0, 18)
                                .map((x) => (
                                  <button
                                    key={x.id}
                                    onClick={() => {
                                      setAssignPickId(x.id);
                                      setMoveTargetId("");
                                      setAssignPanel({
                                        x:
                                          typeof window !== "undefined"
                                            ? window.innerWidth - 360
                                            : 900,
                                        y: 180,
                                        tableId: t.id,
                                        mode: "assign",
                                      });
                                    }}
                                    className="w-full text-left rounded-xl border border-slate-800/70 bg-slate-900/40 hover:bg-slate-900/55 px-3 py-2"
                                  >
                                    <div className="flex items-center justify-between">
                                      <div className="text-sm text-slate-200 font-semibold truncate max-w-[72%]">
                                        {x.name || "Ospite"}
                                      </div>
                                      <div className="text-xs text-slate-400">
                                        {x.time || "—"} · {x.pax ?? "—"} pax
                                      </div>
                                    </div>
                                    <div className="mt-0.5 text-xs text-slate-500 truncate">
                                      {x.area || "—"}
                                    </div>
                                  </button>
                                ))}

                              {!todayReservations.some(
                                (x) =>
                                  x.table_number == null &&
                                  (!activeAreaName ||
                                    sameArea(x.area, activeAreaName)),
                              ) && (
                                <div className="text-sm text-slate-400">
                                  Nessuna prenotazione “non assegnata”.
                                </div>
                              )}
                            </div>
                          </div>

                          <div className="rounded-2xl border border-slate-800/80 bg-slate-950/20 p-4">
                            <div className="flex items-center justify-between">
                              <p className="text-xs uppercase tracking-widest text-slate-500">
                                Preset layout
                              </p>
                              <button
                                onClick={() => fetchLayouts()}
                                className="inline-flex items-center gap-1 rounded-full border border-cyan-500/50 bg-cyan-500/10 px-2 py-1 text-[11px] text-cyan-200 hover:bg-cyan-500/20"
                              >
                                <RefreshCw
                                  className={`w-3 h-3 ${loadingLayouts ? "animate-spin" : ""}`}
                                />
                                {loadingLayouts ? "Carico..." : "Carica"}
                              </button>
                            </div>

                            <div className="mt-2">
                              <select
                                value={selectedLayoutId}
                                onChange={(e) =>
                                  setSelectedLayoutId(e.target.value)
                                }
                                className="w-full rounded-xl border border-slate-800/80 bg-slate-900/50 px-3 py-2 text-sm text-slate-100 focus:outline-none"
                              >
                                <option value="" className="bg-slate-900">
                                  Seleziona preset...
                                </option>
                                {availableLayouts
                                  .filter(
                                    (x) =>
                                      !selectedArea ||
                                      x.area_id === selectedArea,
                                  )
                                  .map((x) => (
                                    <option
                                      key={x.id}
                                      value={x.id}
                                      className="bg-slate-900"
                                    >
                                      {(x as any).name
                                        ? `${(x as any).name}`
                                        : `Preset ${x.id.slice(0, 6)}`}{" "}
                                      ·{" "}
                                      {new Date(x.created_at).toLocaleString(
                                        "it-IT",
                                        {
                                          day: "2-digit",
                                          month: "2-digit",
                                          hour: "2-digit",
                                          minute: "2-digit",
                                        },
                                      )}
                                    </option>
                                  ))}
                              </select>
                            </div>

                            <div className="mt-2 grid grid-cols-2 gap-2">
                              <button
                                onClick={() => applyLayout(selectedLayoutId)}
                                disabled={!selectedLayoutId}
                                className="inline-flex items-center justify-center gap-1 rounded-xl border border-sky-500/50 bg-sky-500/10 px-3 py-2 text-xs text-sky-200 hover:bg-sky-500/15 disabled:opacity-40 disabled:cursor-not-allowed"
                              >
                                <ArrowRight className="w-3.5 h-3.5" />
                                Applica
                              </button>

                              <button
                                onClick={() => exportLayout()}
                                className="inline-flex items-center justify-center gap-1 rounded-xl border border-slate-700/70 bg-slate-900/60 px-3 py-2 text-xs text-slate-200 hover:border-slate-500"
                                title="Esporta layout in JSON"
                              >
                                <Download className="w-3.5 h-3.5" />
                                Export
                              </button>
                            </div>
                          </div>
                        </>
                      );
                    })()}
                  </div>
                ) : (
                  <div className="p-4 space-y-3">
                    <div className="rounded-2xl border border-slate-800/80 bg-slate-950/25 p-4">
                      <div className="flex items-center justify-between">
                        <p className="text-xs uppercase tracking-widest text-slate-500">
                          Merge
                        </p>
                        <span className="text-[11px] text-slate-400">
                          {mergeSelection.length} selezionati
                        </span>
                      </div>

                      <div className="mt-2 text-sm text-slate-300">
                        Seleziona tavoli da unire usando il{" "}
                        <span className="text-slate-100 font-semibold">
                          menu
                        </span>{" "}
                        (tasto destro) oppure clicca e poi apri Menu.
                      </div>

                      <div className="mt-3 grid grid-cols-2 gap-2">
                        <button
                          onClick={() => performMerge()}
                          className="inline-flex items-center justify-center gap-1 rounded-xl border border-fuchsia-500/50 bg-fuchsia-500/10 px-3 py-2 text-xs text-fuchsia-200 hover:bg-fuchsia-500/15"
                        >
                          <Layers className="w-3.5 h-3.5" />
                          Unisci
                        </button>

                        <button
                          onClick={() => performUnmergeSelection()}
                          className="inline-flex items-center justify-center gap-1 rounded-xl border border-emerald-500/50 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200 hover:bg-emerald-500/15"
                        >
                          <Unlock className="w-3.5 h-3.5" />
                          Separa
                        </button>
                      </div>
                    </div>

                    <div className="rounded-2xl border border-slate-800/80 bg-slate-950/20 p-4">
                      <div className="flex items-center justify-between">
                        <p className="text-xs uppercase tracking-widest text-slate-500">
                          Preset layout
                        </p>
                        <button
                          onClick={() => fetchLayouts()}
                          className="inline-flex items-center gap-1 rounded-full border border-cyan-500/50 bg-cyan-500/10 px-2 py-1 text-[11px] text-cyan-200 hover:bg-cyan-500/20"
                        >
                          <RefreshCw
                            className={`w-3 h-3 ${loadingLayouts ? "animate-spin" : ""}`}
                          />
                          {loadingLayouts ? "Carico..." : "Ricarica"}
                        </button>
                      </div>

                      <div className="mt-3">
                        <label className="text-xs text-slate-400">
                          Nome preset
                        </label>
                        <input
                          value={layoutName}
                          onChange={(e) => setLayoutName(e.target.value)}
                          placeholder="es. Sala Centrale v2"
                          className="mt-1 w-full rounded-xl border border-slate-800/80 bg-slate-900/55 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none"
                        />
                      </div>

                      <div className="mt-2 grid grid-cols-2 gap-2">
                        <button
                          onClick={async () => {
                            if (!selectedArea) return;
                            setSavingLayout(true);
                            try {
                              const name =
                                (layoutName || "").trim() ||
                                `Preset ${new Date().toLocaleString("it-IT")}`;

                              const base =
                                selectedArea && !settings.viewAll
                                  ? tables.filter(
                                      (t) => t.area_id === selectedArea,
                                    )
                                  : tables;

                              const payload: any = {
                                name,
                                area_id: selectedArea,
                                layout_data: toLayoutData(base),
                                created_at: new Date().toISOString(),
                              };

                              const run = async (withTenant: boolean) => {
                                const p =
                                  withTenant && tenantId
                                    ? { ...payload, restaurant_id: tenantId }
                                    : payload;

                                if (selectedLayoutId) {
                                  return await sb
                                    .from("table_layouts")
                                    .update(p)
                                    .eq("id", selectedLayoutId);
                                }
                                return await sb.from("table_layouts").insert(p);
                              };

                              const first = tenantId
                                ? await run(true)
                                : await run(false);
                              let err: any = first.error;

                              if (err && tenantId) {
                                const msg = err?.message || "";
                                if (
                                  msg.includes("restaurant_id") &&
                                  msg.toLowerCase().includes("column")
                                ) {
                                  const second = await run(false);
                                  err = second.error;
                                }
                              }

                              if (err) {
                                console.error("save preset error:", err);
                                alert(
                                  "Errore salvataggio preset (vedi console).",
                                );
                              } else {
                                setLayoutName("");
                                await fetchLayouts();
                                alert("Preset salvato!");
                              }
                            } finally {
                              setSavingLayout(false);
                            }
                          }}
                          className="inline-flex items-center justify-center gap-1 rounded-xl border border-emerald-500/50 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200 hover:bg-emerald-500/15"
                        >
                          <Save
                            className={`w-3.5 h-3.5 ${savingLayout ? "animate-pulse" : ""}`}
                          />
                          {savingLayout ? "Salvo..." : "Salva"}
                        </button>

                        <button
                          onClick={() => exportLayout()}
                          className="inline-flex items-center justify-center gap-1 rounded-xl border border-slate-700/70 bg-slate-900/60 px-3 py-2 text-xs text-slate-200 hover:border-slate-500"
                        >
                          <FileDown className="w-3.5 h-3.5" />
                          Export
                        </button>
                      </div>

                      <div className="mt-3">
                        <label className="text-xs text-slate-400">
                          Applica preset
                        </label>
                        <select
                          value={selectedLayoutId}
                          onChange={(e) => setSelectedLayoutId(e.target.value)}
                          className="mt-1 w-full rounded-xl border border-slate-800/80 bg-slate-900/50 px-3 py-2 text-sm text-slate-100 focus:outline-none"
                        >
                          <option value="" className="bg-slate-900">
                            Seleziona...
                          </option>
                          {availableLayouts
                            .filter(
                              (x) =>
                                !selectedArea || x.area_id === selectedArea,
                            )
                            .map((x) => (
                              <option
                                key={x.id}
                                value={x.id}
                                className="bg-slate-900"
                              >
                                {(x as any).name
                                  ? `${(x as any).name}`
                                  : `Preset ${x.id.slice(0, 6)}`}{" "}
                                ·{" "}
                                {new Date(x.created_at).toLocaleString(
                                  "it-IT",
                                  {
                                    day: "2-digit",
                                    month: "2-digit",
                                    hour: "2-digit",
                                    minute: "2-digit",
                                  },
                                )}
                              </option>
                            ))}
                        </select>
                      </div>

                      <div className="mt-2 grid grid-cols-2 gap-2">
                        <button
                          onClick={() => applyLayout(selectedLayoutId)}
                          disabled={!selectedLayoutId}
                          className="inline-flex items-center justify-center gap-1 rounded-xl border border-sky-500/50 bg-sky-500/10 px-3 py-2 text-xs text-sky-200 hover:bg-sky-500/15 disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                          <ArrowRight className="w-3.5 h-3.5" />
                          Applica
                        </button>

                        <button
                          onClick={() => {
                            const inputId = `import-layout-${gridUid}`;
                            const el = document.getElementById(
                              inputId,
                            ) as HTMLInputElement | null;
                            el?.click();
                          }}
                          className="inline-flex items-center justify-center gap-1 rounded-xl border border-slate-700/70 bg-slate-900/60 px-3 py-2 text-xs text-slate-200 hover:border-slate-500"
                        >
                          <FileUp className="w-3.5 h-3.5" />
                          Import
                        </button>

                        <input
                          id={`import-layout-${gridUid}`}
                          type="file"
                          accept="application/json"
                          className="hidden"
                          onChange={importLayoutFromFile}
                        />
                      </div>
                    </div>

                    <div className="rounded-2xl border border-slate-800/80 bg-slate-950/20 p-4">
                      <p className="text-xs uppercase tracking-widest text-slate-500">
                        Tavolo selezionato
                      </p>

                      {selectedTable ? (
                        <div className="mt-2">
                          <div className="flex items-center justify-between">
                            <div className="text-sm text-slate-100 font-semibold truncate max-w-[70%]">
                              {selectedTable.table_label ||
                                `T${selectedTable.table_number}`}
                              <span className="ml-2 text-slate-400 font-semibold">
                                #{selectedTable.table_number}
                              </span>
                            </div>

                            <button
                              onClick={() => {
                                setContextMenu({
                                  x:
                                    typeof window !== "undefined"
                                      ? window.innerWidth - 280
                                      : 980,
                                  y: 220,
                                  table: selectedTable,
                                });
                              }}
                              className="inline-flex items-center gap-1 rounded-full border border-slate-700/70 bg-slate-900/60 px-2 py-1 text-[11px] text-slate-200 hover:border-slate-500"
                            >
                              <MoreVertical className="w-3 h-3" />
                              Menu
                            </button>
                          </div>

                          <div className="mt-2 grid grid-cols-2 gap-2">
                            <button
                              onClick={() => openEditLabel(selectedTable)}
                              className="inline-flex items-center justify-center gap-1 rounded-xl border border-cyan-500/50 bg-cyan-500/10 px-3 py-2 text-xs text-cyan-200 hover:bg-cyan-500/15"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                              Etichetta
                            </button>

                            <button
                              onClick={() => duplicateTable(selectedTable)}
                              className="inline-flex items-center justify-center gap-1 rounded-xl border border-slate-700/70 bg-slate-900/60 px-3 py-2 text-xs text-slate-200 hover:border-slate-500"
                            >
                              <Copy className="w-3.5 h-3.5" />
                              Duplica
                            </button>

                            <button
                              onClick={() => deleteTable(selectedTable.id)}
                              className="inline-flex items-center justify-center gap-1 rounded-xl border border-rose-500/50 bg-rose-500/10 px-3 py-2 text-xs text-rose-200 hover:bg-rose-500/15 col-span-2"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Elimina
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="mt-2 text-sm text-slate-400">
                          Nessun tavolo selezionato.
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </aside>
        </div>

        {/* =========================
      DRAWER MOBILE (LG HIDDEN)
      ========================= */}
        {!isLayoutMode && drawerOpen && (activeTable || selectedTable) && (
          <div className="lg:hidden fixed inset-0 z-50">
            <div
              className="absolute inset-0 bg-black/60"
              onClick={() => {
                setDrawerOpen(false);
                setAssignPanel(null);
              }}
            />
            <div className="absolute bottom-0 left-0 right-0 rounded-t-3xl border-t border-slate-700/70 bg-slate-950/95 backdrop-blur p-4 shadow-2xl">
              {(() => {
                const t = activeTable || selectedTable;
                if (!t) return null;

                const areaName = getAreaNameById(areas, t.area_id) || "—";
                const r = getReservationForTable(t);
                const mins =
                  t.status === "occupied"
                    ? minutesSince(t.check_in_time)
                    : null;

                return (
                  <>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <div className="text-base font-bold text-slate-50">
                            {t.table_label || `T${t.table_number}`}{" "}
                            <span className="text-slate-400 font-semibold">
                              #{t.table_number}
                            </span>
                          </div>
                        </div>
                        <div className="mt-1 text-xs text-slate-400">
                          {areaName} · {statusLabel(t.status)}{" "}
                          {mins != null ? `· ⏱ ${mins}m` : ""}
                        </div>
                      </div>

                      <button
                        onClick={() => setDrawerOpen(false)}
                        className="w-9 h-9 rounded-xl border border-slate-700/70 bg-slate-900/60 text-slate-200 flex items-center justify-center"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="mt-3 rounded-2xl border border-slate-800/70 bg-slate-900/40 p-3">
                      <div className="text-xs uppercase tracking-widest text-slate-500">
                        Prenotazione
                      </div>
                      {r ? (
                        <div className="mt-1 text-sm text-slate-200">
                          <div className="font-semibold text-slate-50">
                            {r.name || "Ospite"}
                          </div>
                          <div className="text-xs text-slate-400">
                            {r.time || "—"} · {r.pax ?? "—"} pax ·{" "}
                            {r.area || "—"}
                          </div>
                        </div>
                      ) : (
                        <div className="mt-1 text-sm text-slate-400">
                          Nessuna prenotazione collegata.
                        </div>
                      )}
                    </div>

                    <div className="mt-3 grid grid-cols-2 gap-2">
                      <button
                        onClick={() =>
                          updateTableStatus(t.id, "available", "operator")
                        }
                        className="inline-flex items-center justify-center gap-1 rounded-2xl border border-emerald-500/50 bg-emerald-500/10 px-3 py-3 text-sm text-emerald-200"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        Libera
                      </button>

                      <button
                        onClick={() => {
                          setAssignPickId("");
                          setMoveTargetId("");
                          setAssignPanel({
                            x: 18,
                            y: 120,
                            tableId: t.id,
                            mode: "assign",
                          });
                        }}
                        className="inline-flex items-center justify-center gap-1 rounded-2xl border border-cyan-500/50 bg-cyan-500/10 px-3 py-3 text-sm text-cyan-200"
                      >
                        <Plus className="w-4 h-4" />
                        Assegna
                      </button>
                    </div>
                  </>
                );
              })()}
            </div>
          </div>
        )}
      </main>

      {/* GHOST CARD (DOCK DRAG) */}
      {dockDragResId &&
        dockDragPos &&
        (() => {
          const r =
            reservationsById[dockDragResId] ||
            todayReservations.find((x) => x.id === dockDragResId) ||
            null;
          if (!r) return null;

          const okTarget = !!dockDragOverTableId;

          // SNAP magnetico: quando sei sopra un tavolo, la ghost viene “tirata” verso il centro target
          const pull = dockDropCenter
            ? (() => {
                const dx = dockDropCenter.x - dockDragPos.x;
                const dy = dockDropCenter.y - dockDragPos.y;
                const dist = Math.hypot(dx, dy);
                // più vicino = più magnete
                const t = clamp(1 - dist / 360, 0, 1);
                return 0.12 + t * 0.38;
              })()
            : 0;
          const gx =
            dockDragPos.x +
            14 +
            (dockDropCenter ? (dockDropCenter.x - dockDragPos.x) * pull : 0);
          const gy =
            dockDragPos.y +
            14 +
            (dockDropCenter ? (dockDropCenter.y - dockDragPos.y) * pull : 0);

          return (
            <div className="fixed inset-0 z-[90] pointer-events-none">
              {/* tether + target */}
              {dockDropCenter && (
                <svg
                  className="absolute inset-0"
                  width="100%"
                  height="100%"
                  aria-hidden="true"
                >
                  <line
                    x1={dockDragPos.x}
                    y1={dockDragPos.y}
                    x2={dockDropCenter.x}
                    y2={dockDropCenter.y}
                    stroke="rgba(34,211,238,0.28)"
                    strokeWidth={2}
                  />
                  <circle
                    cx={dockDropCenter.x}
                    cy={dockDropCenter.y}
                    r={20}
                    fill="rgba(34,211,238,0.07)"
                    stroke="rgba(34,211,238,0.55)"
                    strokeWidth={2}
                  />
                  <circle
                    cx={dockDropCenter.x}
                    cy={dockDropCenter.y}
                    r={5}
                    fill="rgba(34,211,238,0.85)"
                  />
                </svg>
              )}

              {/* ghost */}
              <div
                className={`rounded-2xl border backdrop-blur-xl shadow-[0_26px_80px_rgba(0,0,0,0.55)] px-3 py-2 w-[260px] ${
                  okTarget
                    ? "border-cyan-400/60 bg-slate-950/80"
                    : "border-slate-700/70 bg-slate-950/70"
                }`}
                style={{
                  transform: `translate(${gx}px, ${gy}px) scale(${okTarget ? 1.03 : 1})`,
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="text-sm font-bold text-slate-100 truncate">
                    {r.name || "Ospite"}
                  </div>
                  <div className="text-xs text-slate-300 whitespace-nowrap">
                    {r.time || "—"} · {r.pax ?? "—"} pax
                  </div>
                </div>
                <div className="mt-0.5 text-xs text-slate-400 truncate">
                  {r.area || activeAreaName || "—"}
                  {r.table_number != null ? (
                    <span className="ml-2 text-emerald-200 font-semibold">
                      T{r.table_number}
                    </span>
                  ) : null}
                </div>
                <div
                  className={`mt-2 text-[11px] font-semibold ${okTarget ? "text-cyan-200" : "text-slate-400"}`}
                >
                  {okTarget ? "Rilascia per assegnare" : "Cerca un tavolo…"}
                </div>
              </div>

              {/* HUD */}
              <div className="absolute bottom-4 left-1/2 -translate-x-1/2 rounded-full border border-slate-700/70 bg-slate-950/70 backdrop-blur px-3 py-1 text-[11px] text-slate-200">
                Dock drag: trascina → tavolo · ESC annulla
              </div>
            </div>
          );
        })()}

      {/* =========================
      ASSIGN PANEL
      ========================= */}

      {assignPanel &&
        (() => {
          const t = tables.find((x) => x.id === assignPanel.tableId) || null;
          const areaName = t ? getAreaNameById(areas, t.area_id) : null;
          const linked = t ? getReservationForTable(t) : null;

          const w = typeof window !== "undefined" ? window.innerWidth : 1200;
          const h = typeof window !== "undefined" ? window.innerHeight : 800;
          const left = Math.max(12, Math.min(assignPanel.x, w - 380));
          const top = Math.max(12, Math.min(assignPanel.y, h - 360));

          const listReservations = [...todayReservations].sort((a, b) =>
            (a.time || "").localeCompare(b.time || ""),
          );

          const listTables = [...tables]
            .filter((x) =>
              settings.viewAll
                ? true
                : selectedArea
                  ? x.area_id === selectedArea
                  : true,
            )
            .sort((a, b) => a.table_number - b.table_number);

          const availableTargets = listTables.filter(
            (x) =>
              x.status === "available" ||
              x.status === "reserved" ||
              x.status === "arriving",
          );

          return (
            <div className="fixed inset-0 z-[70]">
              <div
                className="absolute inset-0 bg-black/50"
                onClick={() => {
                  setAssignPanel(null);
                  setAssignPickId("");
                  setMoveTargetId("");
                }}
              />
              <div
                className="absolute rounded-2xl border border-slate-700/80 bg-slate-950/95 backdrop-blur shadow-2xl w-[360px] p-4"
                style={{ left, top }}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm font-bold text-slate-50">
                      {assignPanel.mode === "assign"
                        ? "Assegna prenotazione"
                        : "Sposta prenotazione"}
                    </div>
                    <div className="text-xs text-slate-400">
                      Tavolo:{" "}
                      <span className="text-slate-200 font-semibold">
                        {t?.table_label || "—"}
                      </span>{" "}
                      <span className="text-slate-600">•</span> #
                      {t?.table_number ?? "—"}{" "}
                      <span className="text-slate-600">•</span>{" "}
                      {areaName || "—"}
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      setAssignPanel(null);
                      setAssignPickId("");
                      setMoveTargetId("");
                    }}
                    className="w-8 h-8 rounded-xl border border-slate-700/70 bg-slate-900/60 text-slate-200 flex items-center justify-center"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="mt-3 rounded-xl border border-slate-800/70 bg-slate-900/40 p-3">
                  <div className="text-xs uppercase tracking-widest text-slate-500">
                    Prenotazione attuale
                  </div>
                  {linked ? (
                    <div className="mt-1 text-sm text-slate-200">
                      <div className="font-semibold text-slate-50">
                        {linked.name || "Ospite"}
                      </div>
                      <div className="text-xs text-slate-400">
                        {linked.time || "—"} · {linked.pax ?? "—"} pax ·{" "}
                        {linked.area || "—"}
                      </div>
                    </div>
                  ) : (
                    <div className="mt-1 text-sm text-slate-400">Nessuna.</div>
                  )}
                </div>

                {assignPanel.mode === "assign" ? (
                  <>
                    <div className="mt-3">
                      <label className="text-xs text-slate-400">
                        Seleziona prenotazione (oggi)
                      </label>
                      <select
                        value={assignPickId}
                        onChange={(e) => setAssignPickId(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-slate-800/80 bg-slate-900/55 px-3 py-2 text-sm text-slate-100 focus:outline-none"
                      >
                        <option value="" className="bg-slate-900">
                          Scegli...
                        </option>
                        {listReservations.map((r) => {
                          const assigned = r.table_number != null;
                          const label = `${r.time || "—"} · ${r.name || "Ospite"} · ${r.pax ?? "—"} pax · ${r.area || "—"}`;
                          return (
                            <option
                              key={r.id}
                              value={r.id}
                              className="bg-slate-900"
                            >
                              {assigned
                                ? `✅ ${label} (T${r.table_number})`
                                : label}
                            </option>
                          );
                        })}
                      </select>
                    </div>

                    <div className="mt-3 grid grid-cols-2 gap-2">
                      <button
                        disabled={!t || !assignPickId || assignBusy}
                        onClick={async () => {
                          if (!t) return;
                          await assignReservationToTable(t, assignPickId);
                          setAssignPanel(null);
                          setAssignPickId("");
                        }}
                        className="inline-flex items-center justify-center gap-1 rounded-xl border border-cyan-500/50 bg-cyan-500/10 px-3 py-2 text-xs text-cyan-200 hover:bg-cyan-500/15 disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        <CheckCircle2
                          className={`w-3.5 h-3.5 ${assignBusy ? "animate-pulse" : ""}`}
                        />
                        {assignBusy ? "..." : "Conferma"}
                      </button>

                      <button
                        disabled={!t || !linked || assignBusy}
                        onClick={async () => {
                          if (!t) return;
                          await detachReservationFromTable(t);
                          setAssignPanel(null);
                          setAssignPickId("");
                        }}
                        className="inline-flex items-center justify-center gap-1 rounded-xl border border-rose-500/50 bg-rose-500/10 px-3 py-2 text-xs text-rose-200 hover:bg-rose-500/15 disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Sgancia
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="mt-3">
                      <label className="text-xs text-slate-400">
                        Sposta su tavolo
                      </label>
                      <select
                        value={moveTargetId}
                        onChange={(e) => setMoveTargetId(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-slate-800/80 bg-slate-900/55 px-3 py-2 text-sm text-slate-100 focus:outline-none"
                      >
                        <option value="" className="bg-slate-900">
                          Scegli...
                        </option>
                        {availableTargets.map((x) => (
                          <option
                            key={x.id}
                            value={x.id}
                            className="bg-slate-900"
                          >
                            #{x.table_number} ·{" "}
                            {x.table_label || `T${x.table_number}`} ·{" "}
                            {getAreaNameById(areas, x.area_id) || "—"}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="mt-3 grid grid-cols-2 gap-2">
                      <button
                        disabled={!t || !linked || !moveTargetId || assignBusy}
                        onClick={async () => {
                          const target =
                            tables.find((x) => x.id === moveTargetId) || null;
                          if (!t || !linked || !target) return;
                          await assignReservationToTable(target, linked.id);
                          setAssignPanel(null);
                          setMoveTargetId("");
                        }}
                        className="inline-flex items-center justify-center gap-1 rounded-xl border border-sky-500/50 bg-sky-500/10 px-3 py-2 text-xs text-sky-200 hover:bg-sky-500/15 disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        <ArrowRight
                          className={`w-3.5 h-3.5 ${assignBusy ? "animate-pulse" : ""}`}
                        />
                        {assignBusy ? "..." : "Sposta"}
                      </button>

                      <button
                        onClick={() => {
                          setAssignPanel(null);
                          setMoveTargetId("");
                        }}
                        className="inline-flex items-center justify-center gap-1 rounded-xl border border-slate-700/70 bg-slate-900/60 px-3 py-2 text-xs text-slate-200 hover:border-slate-500"
                      >
                        <X className="w-3.5 h-3.5" />
                        Annulla
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          );
        })()}

      {contextMenu &&
        (() => {
          const t = contextMenu.table;
          const w = typeof window !== "undefined" ? window.innerWidth : 1200;
          const h = typeof window !== "undefined" ? window.innerHeight : 800;
          const left = Math.max(10, Math.min(contextMenu.x, w - 240));
          const top = Math.max(10, Math.min(contextMenu.y, h - 360));

          const isMergePicked = !!mergeSelection.find((x) => x.id === t.id);
          const hasRes = !!getReservationForTable(t);

          return (
            <div className="fixed inset-0 z-[80]">
              <div
                className="absolute inset-0"
                onClick={() => setContextMenu(null)}
              />
              <div
                className="fixed w-[230px] rounded-2xl border border-slate-700/80 bg-slate-950/95 backdrop-blur shadow-2xl overflow-hidden"
                style={{ left, top }}
              >
                <div className="px-3 py-2 border-b border-slate-800/80 flex items-center justify-between">
                  <div className="text-sm font-semibold text-slate-100 truncate">
                    {t.table_label || `T${t.table_number}`}{" "}
                    <span className="text-slate-400 font-semibold">
                      #{t.table_number}
                    </span>
                  </div>
                  <button
                    onClick={() => setContextMenu(null)}
                    className="w-8 h-8 rounded-xl border border-slate-700/70 bg-slate-900/60 text-slate-200 flex items-center justify-center"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="p-2 space-y-1">
                  {!isLayoutMode && (
                    <>
                      <button
                        onClick={() =>
                          updateTableStatus(t.id, "available", "context")
                        }
                        className="w-full text-left px-3 py-2 rounded-xl hover:bg-slate-900/60 text-sm text-slate-200 flex items-center gap-2"
                      >
                        <CheckCircle2 className="w-4 h-4 text-emerald-300" />
                        Libera
                      </button>

                      <button
                        onClick={() =>
                          updateTableStatus(t.id, "occupied", "context")
                        }
                        className="w-full text-left px-3 py-2 rounded-xl hover:bg-slate-900/60 text-sm text-slate-200 flex items-center gap-2"
                      >
                        <Zap className="w-4 h-4 text-rose-300" />
                        Occupato
                      </button>

                      <button
                        onClick={() =>
                          updateTableStatus(t.id, "reserved", "context")
                        }
                        className="w-full text-left px-3 py-2 rounded-xl hover:bg-slate-900/60 text-sm text-slate-200 flex items-center gap-2"
                      >
                        <Zap className="w-4 h-4 text-sky-300" />
                        Prenotato
                      </button>

                      <button
                        onClick={() =>
                          updateTableStatus(t.id, "arriving", "context")
                        }
                        className="w-full text-left px-3 py-2 rounded-xl hover:bg-slate-900/60 text-sm text-slate-200 flex items-center gap-2"
                      >
                        <AlertCircle className="w-4 h-4 text-amber-300" />
                        In arrivo
                      </button>

                      <button
                        onClick={() =>
                          updateTableStatus(t.id, "unavailable", "context")
                        }
                        className="w-full text-left px-3 py-2 rounded-xl hover:bg-slate-900/60 text-sm text-slate-200 flex items-center gap-2"
                      >
                        <Lock className="w-4 h-4 text-slate-300" />
                        Offline
                      </button>

                      <div className="h-px bg-slate-800/80 my-1" />

                      <button
                        onClick={() => {
                          setAssignPickId("");
                          setMoveTargetId("");
                          setAssignPanel({
                            x: left + 240,
                            y: top,
                            tableId: t.id,
                            mode: "assign",
                          });
                          setContextMenu(null);
                        }}
                        className="w-full text-left px-3 py-2 rounded-xl hover:bg-slate-900/60 text-sm text-slate-200 flex items-center gap-2"
                      >
                        <Plus className="w-4 h-4 text-cyan-300" />
                        Assegna prenotazione
                      </button>

                      <button
                        disabled={!hasRes}
                        onClick={() => {
                          setAssignPickId("");
                          setMoveTargetId("");
                          setAssignPanel({
                            x: left + 240,
                            y: top,
                            tableId: t.id,
                            mode: "move",
                          });
                          setContextMenu(null);
                        }}
                        className="w-full text-left px-3 py-2 rounded-xl hover:bg-slate-900/60 text-sm text-slate-200 flex items-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        <ArrowRight className="w-4 h-4 text-sky-300" />
                        Sposta prenotazione
                      </button>

                      <button
                        disabled={!hasRes}
                        onClick={async () => {
                          await detachReservationFromTable(t);
                          setContextMenu(null);
                        }}
                        className="w-full text-left px-3 py-2 rounded-xl hover:bg-slate-900/60 text-sm text-slate-200 flex items-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        <Trash2 className="w-4 h-4 text-rose-300" />
                        Sgancia prenotazione
                      </button>

                      <button
                        onClick={async () => {
                          await checkoutTable(t);
                          setContextMenu(null);
                        }}
                        className="w-full text-left px-3 py-2 rounded-xl hover:bg-slate-900/60 text-sm text-slate-200 flex items-center gap-2"
                      >
                        <Trash2 className="w-4 h-4 text-rose-300" />
                        Checkout (libera)
                      </button>
                    </>
                  )}

                  {isLayoutMode && (
                    <>
                      <button
                        onClick={() => {
                          toggleMergeSelection(t);
                          setContextMenu(null);
                        }}
                        className="w-full text-left px-3 py-2 rounded-xl hover:bg-slate-900/60 text-sm text-slate-200 flex items-center gap-2"
                      >
                        <Layers className="w-4 h-4 text-fuchsia-300" />
                        {isMergePicked
                          ? "Rimuovi da selezione merge"
                          : "Aggiungi a selezione merge"}
                      </button>

                      <button
                        onClick={() => {
                          openEditLabel(t);
                          setContextMenu(null);
                        }}
                        className="w-full text-left px-3 py-2 rounded-xl hover:bg-slate-900/60 text-sm text-slate-200 flex items-center gap-2"
                      >
                        <Edit2 className="w-4 h-4 text-cyan-300" />
                        Modifica etichetta
                      </button>

                      <button
                        onClick={() => {
                          duplicateTable(t);
                          setContextMenu(null);
                        }}
                        className="w-full text-left px-3 py-2 rounded-xl hover:bg-slate-900/60 text-sm text-slate-200 flex items-center gap-2"
                      >
                        <Copy className="w-4 h-4 text-slate-200" />
                        Duplica (preview)
                      </button>

                      <button
                        onClick={() => {
                          deleteTable(t.id);
                          setContextMenu(null);
                        }}
                        className="w-full text-left px-3 py-2 rounded-xl hover:bg-slate-900/60 text-sm text-rose-200 flex items-center gap-2"
                      >
                        <Trash2 className="w-4 h-4 text-rose-300" />
                        Elimina tavolo
                      </button>

                      <div className="h-px bg-slate-800/80 my-1" />

                      <button
                        onClick={async () => {
                          try {
                            await navigator.clipboard.writeText(t.id);
                          } catch {}
                          setContextMenu(null);
                        }}
                        className="w-full text-left px-3 py-2 rounded-xl hover:bg-slate-900/60 text-sm text-slate-200 flex items-center gap-2"
                      >
                        <Copy className="w-4 h-4 text-slate-200" />
                        Copia ID tavolo
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          );
        })()}

      {showSettings && (
        <div className="fixed inset-0 z-[90]">
          <div
            className="absolute inset-0 bg-black/60"
            onClick={() => setShowSettings(false)}
          />
          <div className="absolute inset-0 flex items-center justify-center p-4">
            <div className="w-full max-w-[560px] rounded-3xl border border-slate-700/80 bg-slate-950/95 backdrop-blur shadow-2xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-800/80 flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-slate-50">Opzioni</h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Griglia, dimensioni tavoli, view, tema.
                  </p>
                </div>
                <button
                  onClick={() => setShowSettings(false)}
                  className="w-9 h-9 rounded-xl border border-slate-700/70 bg-slate-900/60 text-slate-200 flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="rounded-2xl border border-slate-800/80 bg-slate-900/40 p-4">
                    <div className="flex items-center justify-between">
                      <p className="text-xs uppercase tracking-widest text-slate-500">
                        Tema
                      </p>
                      <button
                        onClick={() =>
                          setSettings((prev) => ({
                            ...prev,
                            theme: prev.theme === "dark" ? "light" : "dark",
                          }))
                        }
                        className="inline-flex items-center gap-1 rounded-full border border-slate-700/70 bg-slate-900/60 px-2 py-1 text-[11px] text-slate-200 hover:border-slate-500"
                      >
                        {isDark ? "🌙 Dark" : "☀️ Light"}
                      </button>
                    </div>

                    <div className="mt-3 flex items-center justify-between">
                      <span className="text-sm text-slate-300">View</span>
                      <button
                        onClick={() =>
                          setSettings((p) => ({ ...p, viewAll: !p.viewAll }))
                        }
                        className={`inline-flex items-center gap-1 rounded-full border px-2 py-1 text-[11px] ${
                          settings.viewAll
                            ? "border-cyan-500/60 bg-cyan-500/10 text-cyan-200"
                            : "border-slate-700/70 bg-slate-900/60 text-slate-300"
                        }`}
                      >
                        <Eye className="w-3 h-3" />
                        {settings.viewAll ? "Tutte aree" : "Solo area"}
                      </button>
                    </div>

                    <div className="mt-3 flex items-center justify-between">
                      <span className="text-sm text-slate-300">Griglia</span>
                      <button
                        onClick={() =>
                          setSettings((p) => ({ ...p, showGrid: !p.showGrid }))
                        }
                        className={`inline-flex items-center gap-1 rounded-full border px-2 py-1 text-[11px] ${
                          settings.showGrid
                            ? "border-cyan-500/60 bg-cyan-500/10 text-cyan-200"
                            : "border-slate-700/70 bg-slate-900/60 text-slate-300"
                        }`}
                      >
                        {settings.showGrid ? (
                          <Eye className="w-3 h-3" />
                        ) : (
                          <EyeOff className="w-3 h-3" />
                        )}
                        {settings.showGrid ? "Visibile" : "Nascosta"}
                      </button>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-slate-800/80 bg-slate-900/40 p-4">
                    <p className="text-xs uppercase tracking-widest text-slate-500">
                      Dimensioni
                    </p>

                    <div className="mt-3">
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-slate-300">
                          Grid size
                        </span>
                        <span className="text-xs text-slate-400 font-mono">
                          {settings.gridSize}px
                        </span>
                      </div>
                      <input
                        type="range"
                        min={10}
                        max={60}
                        step={2}
                        value={settings.gridSize}
                        onChange={(e) =>
                          setSettings((p) => ({
                            ...p,
                            gridSize: Number(e.target.value),
                          }))
                        }
                        className="mt-2 w-full"
                      />
                    </div>

                    <div className="mt-4">
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-slate-300">
                          Table size
                        </span>
                        <span className="text-xs text-slate-400 font-mono">
                          {settings.tableSize}px
                        </span>
                      </div>
                      <input
                        type="range"
                        min={60}
                        max={140}
                        step={2}
                        value={settings.tableSize}
                        onChange={(e) =>
                          setSettings((p) => ({
                            ...p,
                            tableSize: Math.max(
                              MIN_TABLE_PX,
                              Number(e.target.value),
                            ),
                          }))
                        }
                        className="mt-2 w-full"
                      />
                    </div>
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-800/80 bg-slate-900/40 p-4">
                  <div className="flex items-center justify-between">
                    <p className="text-xs uppercase tracking-widest text-slate-500">
                      Utility
                    </p>
                    <span className="text-xs text-slate-400">
                      Ctrl/Cmd+0 = Fit
                    </span>
                  </div>

                  <div className="mt-3 grid grid-cols-2 md:grid-cols-4 gap-2">
                    <button
                      onClick={() =>
                        fitToTables(visibleTables, { padding: 80, force: true })
                      }
                      className="inline-flex items-center justify-center gap-1 rounded-xl border border-cyan-500/50 bg-cyan-500/10 px-3 py-2 text-xs text-cyan-200 hover:bg-cyan-500/15"
                    >
                      <Maximize2 className="w-3.5 h-3.5" />
                      Fit
                    </button>
                    <button
                      onClick={() =>
                        setSettings((p) => ({ ...p, zoomLevel: 1 }))
                      }
                      className="inline-flex items-center justify-center gap-1 rounded-xl border border-slate-700/70 bg-slate-900/60 px-3 py-2 text-xs text-slate-200 hover:border-slate-500"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Zoom 100%
                    </button>
                    <button
                      onClick={() => setPanOffset({ x: 0, y: 0 })}
                      className="inline-flex items-center justify-center gap-1 rounded-xl border border-slate-700/70 bg-slate-900/60 px-3 py-2 text-xs text-slate-200 hover:border-slate-500"
                    >
                      <Maximize2 className="w-3.5 h-3.5" />
                      Reset pan
                    </button>
                    <button
                      onClick={() => {
                        setShowSettings(false);
                        setContextMenu(null);
                        setAssignPanel(null);
                      }}
                      className="inline-flex items-center justify-center gap-1 rounded-xl border border-emerald-500/50 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200 hover:bg-emerald-500/15"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      OK
                    </button>
                  </div>
                </div>
              </div>

              <div className="px-5 py-4 border-t border-slate-800/80 flex items-center justify-between">
                <button
                  onClick={() => exportLayout()}
                  className="inline-flex items-center gap-1.5 rounded-full border border-slate-700/70 bg-slate-900/60 px-3 py-1.5 text-xs text-slate-200 hover:border-slate-500"
                >
                  <FileDown className="w-3.5 h-3.5" />
                  Export JSON
                </button>

                <button
                  onClick={() => setShowSettings(false)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-slate-700/70 bg-slate-900/60 px-3 py-1.5 text-xs text-slate-200 hover:border-slate-500"
                >
                  <X className="w-3.5 h-3.5" />
                  Chiudi
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {printOpen && (
        <div className="fixed inset-0 z-[95]">
          <div
            className="absolute inset-0 bg-black/60"
            onClick={() => setPrintOpen(false)}
          />
          <div className="absolute inset-0 flex items-center justify-center p-4">
            <div className="w-full max-w-[640px] rounded-3xl border border-slate-700/80 bg-slate-950/95 backdrop-blur shadow-2xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-800/80 flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-slate-50">
                    Stampa griglia (A4)
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Sfondo bianco. Colori tavoli + badge prenotazioni mantenuti.
                  </p>
                </div>
                <button
                  onClick={() => setPrintOpen(false)}
                  className="w-9 h-9 rounded-xl border border-slate-700/70 bg-slate-900/60 text-slate-200 flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 space-y-4">
                <div className="rounded-2xl border border-slate-800/80 bg-slate-900/40 p-4">
                  <div className="text-[11px] uppercase tracking-widest text-slate-500">
                    Ambito stampa
                  </div>

                  <div className="mt-3 space-y-2">
                    <label className="flex items-center gap-2 text-sm text-slate-200">
                      <input
                        type="radio"
                        name="printScope"
                        checked={printScope === "selected"}
                        onChange={() => setPrintScope("selected")}
                      />
                      Area selezionata (vista)
                      <span className="text-xs text-slate-400">
                        {selectedArea
                          ? areas.find((a) => a.id === selectedArea)?.name ||
                            "Area"
                          : "(nessuna selezionata)"}
                      </span>
                    </label>

                    <label className="flex items-center gap-2 text-sm text-slate-200">
                      <input
                        type="radio"
                        name="printScope"
                        checked={printScope === "pick"}
                        onChange={() => setPrintScope("pick")}
                      />
                      Scegli area
                    </label>

                    {printScope === "pick" && (
                      <div className="mt-2 pl-6">
                        <select
                          value={printPickAreaId || ""}
                          onChange={(e) => setPrintPickAreaId(e.target.value)}
                          className="w-full rounded-xl border border-slate-700/70 bg-slate-900/60 px-3 py-2 text-sm text-slate-100"
                        >
                          <option value="">Seleziona…</option>
                          {areas.map((a) => (
                            <option key={a.id} value={a.id}>
                              {a.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    <label className="flex items-center gap-2 text-sm text-slate-200">
                      <input
                        type="radio"
                        name="printScope"
                        checked={printScope === "all"}
                        onChange={() => setPrintScope("all")}
                      />
                      Tutte le aree
                    </label>
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-800/80 bg-slate-900/40 p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-sm font-semibold text-slate-100">
                        Prima di stampare
                      </div>
                      <div className="text-xs text-slate-400 mt-0.5">
                        Usa Fit per inquadrare bene la pianta.
                      </div>
                    </div>
                    <button
                      onClick={() => {
                        const base =
                          printScope === "all"
                            ? tables
                            : printScope === "selected"
                              ? selectedArea
                                ? tables.filter(
                                    (t) => t.area_id === selectedArea,
                                  )
                                : tables
                              : printPickAreaId
                                ? tables.filter(
                                    (t) => t.area_id === printPickAreaId,
                                  )
                                : tables;
                        fitToTables(base, { padding: 80, force: true });
                      }}
                      className="inline-flex items-center gap-1.5 rounded-full border border-cyan-500/50 bg-cyan-500/10 px-3 py-1.5 text-xs text-cyan-200 hover:bg-cyan-500/15"
                    >
                      <Maximize2 className="w-3.5 h-3.5" />
                      Fit
                    </button>
                  </div>
                </div>
              </div>

              <div className="px-5 py-4 border-t border-slate-800/80 flex items-center justify-end gap-2">
                <button
                  onClick={() => setPrintOpen(false)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-slate-700/70 bg-slate-900/60 px-3 py-1.5 text-xs text-slate-200 hover:border-slate-500"
                >
                  Annulla
                </button>
                <button
                  onClick={() => {
                    setPrintOpen(false);
                    printFloorPlanA4({
                      scope: printScope,
                      pickAreaId: printPickAreaId,
                    });
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/90 hover:bg-emerald-400/90 text-slate-950 px-4 py-1.5 text-xs font-semibold"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Stampa
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showEditLabel && editingTable && (
        <div className="fixed inset-0 z-[95]">
          <div
            className="absolute inset-0 bg-black/60"
            onClick={() => setShowEditLabel(false)}
          />
          <div className="absolute inset-0 flex items-center justify-center p-4">
            <div className="w-full max-w-[520px] rounded-3xl border border-slate-700/80 bg-slate-950/95 backdrop-blur shadow-2xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-800/80 flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-slate-50">
                    Modifica etichetta
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Tavolo #{editingTable.table_number} ·{" "}
                    {getAreaNameById(areas, editingTable.area_id) || "—"}
                  </p>
                </div>
                <button
                  onClick={() => setShowEditLabel(false)}
                  className="w-9 h-9 rounded-xl border border-slate-700/70 bg-slate-900/60 text-slate-200 flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5">
                <label className="text-xs text-slate-400">Etichetta</label>
                <input
                  value={editingTable.table_label}
                  onChange={(e) =>
                    setEditingTable((p) =>
                      p ? { ...p, table_label: e.target.value } : p,
                    )
                  }
                  className="mt-1 w-full rounded-2xl border border-slate-800/80 bg-slate-900/55 px-4 py-3 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none"
                  placeholder="es. VIP, Famiglia, Prenotazioni..."
                />

                <div className="mt-4 grid grid-cols-2 gap-2">
                  <button
                    onClick={() => handleSaveLabel()}
                    className="inline-flex items-center justify-center gap-1 rounded-2xl border border-emerald-500/50 bg-emerald-500/10 px-3 py-3 text-sm text-emerald-200 hover:bg-emerald-500/15"
                  >
                    <Save className="w-4 h-4" />
                    Salva
                  </button>
                  <button
                    onClick={() => {
                      setShowEditLabel(false);
                      setEditingTable(null);
                    }}
                    className="inline-flex items-center justify-center gap-1 rounded-2xl border border-slate-700/70 bg-slate-900/60 px-3 py-3 text-sm text-slate-200 hover:border-slate-500"
                  >
                    <X className="w-4 h-4" />
                    Annulla
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
