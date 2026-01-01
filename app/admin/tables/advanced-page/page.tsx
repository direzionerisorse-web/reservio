"use client";

import type React from "react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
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
} from "lucide-react";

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

function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n));
}

function formatTime(ts?: string | null) {
  if (!ts) return "—";
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleTimeString("it-IT", {
    hour: "2-digit",
    minute: "2-digit",
  });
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
    let q: any = supabase.from(table).select(select as any);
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
    return await supabase.from(table).insert(p as any);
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
  let err: any = first.error;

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

  const [tenantId, setTenantId] = useState<string | null>(null);
  const [areas, setAreas] = useState<Area[]>([]);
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

  const getReservationForTable = (t: Table): ReservationMini | null => {
    // 1) sempre preferire il legame stabile current_reservation_id
    if (
      t.current_reservation_id &&
      reservationsById[t.current_reservation_id]
    ) {
      return reservationsById[t.current_reservation_id];
    }

    // 2) fallback: area + table_number (perché table_number può ripetersi tra aree)
    const areaName = getAreaNameById(areas, t.area_id);
    const key = resKey(areaName, t.table_number);
    if (key && reservationsByKey[key]) return reservationsByKey[key];

    return null;
  };

  const isOperatorInteraction = mode === "operator" && operatorMode;

  const [showSettings, setShowSettings] = useState(false);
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

  const selectedTable = useMemo(
    () => tables.find((t) => t.id === selectedTableId) || null,
    [tables, selectedTableId],
  );

  const [hoverCard, setHoverCard] = useState<{
    x: number;
    y: number;
    table: Table;
  } | null>(null);

  const isDark = settings.theme === "dark";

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
    const t = p.get("tenant") || p.get("restaurant") || null;
    setTenantId(t);

    const tableId = p.get("tableId");
    const tableNumber = p.get("tableNumber");

    if (tableId) setSelectedTableId(tableId);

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

  const loadTodayReservations = async () => {
    try {
      const run = async (withTenant: boolean) => {
        let q: any = supabase
          .from("reservations")
          .select("id,name,time,pax,area,table_number")
          .eq("date", todayISO);

        if (withTenant && tenantId) q = q.eq("restaurant_id" as any, tenantId);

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
          area: r.area ?? null,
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
      fully_seated: t.fully_seated ?? null,
      fully_seated_at: t.fully_seated_at ?? null,
    };
  };

  const getRenderBoxForTable = (t: Table) => {
    const baseW = Math.max(MIN_TABLE_PX, safeNum(t.width, settings.tableSize));
    const baseH = Math.max(MIN_TABLE_PX, safeNum(t.height, settings.tableSize));

    if (t.shape === "round") {
      const s = Math.max(baseW, baseH);
      const dx = (s - baseW) / 2;
      const dy = (s - baseH) / 2;
      return { x: t.x - dx, y: t.y - dy, w: s, h: s, r: 9999 };
    }

    return { x: t.x, y: t.y, w: baseW, h: baseH, r: 18 };
  };

  const computeBBox = (list: Table[]) => {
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
  };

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

    const w = Math.max(
      1800,
      minWFromViewport || 0,
      Math.ceil(bbox.maxX + pad),
    );
    const h = Math.max(
      1100,
      minHFromViewport || 0,
      Math.ceil(bbox.maxY + pad),
    );
    return { w, h };
  }, [tables, settings.zoomLevel, viewportPx.w, viewportPx.h]);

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
      if ((areasRes.data as any[]).length > 0) {
        setSelectedArea((prev) => prev || (areasRes.data as any[])[0].id);
      }
    }

    if (tablesRes.data) {
      const enriched: Table[] = (tablesRes.data as any[]).map(
        (row: any, idx: number) => mapOccupancyRowToTable(row, idx),
      );
      setTables(enriched);

      if (pendingSelectRef.current?.tableNumber) {
        const tn = pendingSelectRef.current.tableNumber;
        const found = enriched.find((x) => x.table_number === tn);
        if (found) setSelectedTableId(found.id);
        pendingSelectRef.current = null;
      }
    }

    await loadTodayReservations();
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
        let q: any = supabase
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
        console.error("Errore patch tavolo (dettagli):", res.error);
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

  /**
   * ============================================================
   * ANTI TAVOLO CHE NON TORNA VERDE (clear reservation.table_number)
   * ============================================================
   */

  const clearReservationTableNumber = async (
    rId: string,
    expectedTableNumber?: number | null,
  ) => {
    const extra = (q: any) => {
      if (
        expectedTableNumber != null &&
        Number.isFinite(Number(expectedTableNumber))
      ) {
        return q.eq("table_number" as any, Number(expectedTableNumber));
      }
      return q;
    };

    const { error } = await updateWithOptionalTenant({
      table: "reservations",
      tenantId,
      where: { column: "id", value: rId },
      payload: { table_number: null },
      extra,
    });

    if (error) {
      console.warn("clearReservationTableNumber failed:", error);
    }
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
      list.find((t) => sameArea(r.area, getAreaNameById(areas, t.area_id))) ||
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
      await clearReservationTableNumber(r.id, t.table_number);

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
      alert("Errore sgancio, ho ricaricato i dati.");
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
      const areaName = getAreaNameById(areas, t.area_id);
      const currentKey = resKey(r.area, r.table_number);
      const targetKey = resKey(areaName, t.table_number);

      if (currentKey && targetKey && currentKey === targetKey) {
        alert("Questa prenotazione è già assegnata a questo tavolo.");
        return;
      }
    }

    const prevTable = findPrevTableForReservation(r);
    const prevWasDifferent = !!prevTable && prevTable.id !== t.id;

    const targetAreaName = getAreaNameById(areas, t.area_id) || null;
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

      const extra = (q: any) => {
        if (r.table_number == null) return q.is("table_number" as any, null);
        return q;
      };

      const { error: resErr } = await updateWithOptionalTenant({
        table: "reservations",
        tenantId,
        where: { column: "id", value: r.id },
        payload,
        extra,
      });

      if (resErr) throw resErr;

      // 2) Tavolo target = occupied + link reservation
      await patchTableRow(
        t.id,
        {
          status: "occupied",
          current_reservation_id: r.id,
          guests_count: typeof r.pax === "number" ? r.pax : null,
          check_in_time: t.check_in_time ?? new Date().toISOString(),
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
      alert("Errore assegnazione/spostamento, ho ricaricato i dati.");
    } finally {
      setAssignBusy(false);
    }
  };

  /**
   * ============================================================
   * FETCH DATA on mount
   * ============================================================
   */

  useEffect(() => {
    let mounted = true;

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
          if ((areasRes.data as any[]).length > 0) {
            setSelectedArea((prev) => prev || (areasRes.data as any[])[0].id);
          }
        }

        if (tablesRes.data) {
          const enriched: Table[] = (tablesRes.data as any[]).map(
            (row: any, idx: number) => mapOccupancyRowToTable(row, idx),
          );
          setTables(enriched);

          if (pendingSelectRef.current?.tableNumber) {
            const tn = pendingSelectRef.current.tableNumber;
            const found = enriched.find((x) => x.table_number === tn);
            if (found) setSelectedTableId(found.id);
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
    let channel: any = null;
    let fallbackChannel: any = null;

    const handler = (payload: any) => {
      const newRow: any = payload.new;
      const oldRow: any = payload.old;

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
          : "table_occupancy_realtime_all";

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

    channel = tenantId ? subscribeWithFilter(true) : subscribeWithFilter(false);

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
    let channel: any = null;
    let fallbackChannel: any = null;
    let tmr: any = null;

    const scheduleReload = () => {
      if (tmr) clearTimeout(tmr);
      tmr = setTimeout(() => {
        loadTodayReservations();
      }, 250);
    };

    const handler = (payload: any) => {
      const row = payload.new || payload.old;
      if (!row) return;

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
          : "reservations_today_all";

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

    channel = tenantId ? subscribeWithFilter(true) : subscribeWithFilter(false);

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
      setPanOffset({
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

    const handleMouseMove = (moveEvent: MouseEvent) => {
      const z = zoomRef.current || 1;
      const deltaX = (moveEvent.clientX - startX) / z;
      const deltaY = (moveEvent.clientY - startY) / z;

      lastX = snapToGrid(initialX + deltaX);
      lastY = snapToGrid(initialY + deltaY);

      setTables((prev) =>
        prev.map((t) =>
          t.id === tableId
            ? {
                ...t,
                x: lastX,
                y: lastY,
              }
            : t,
        ),
      );
    };

    const handleMouseUp = async () => {
      setIsDragging(false);
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);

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
    switch (status) {
      case "available":
        return {
          ring: "ring-2 ring-emerald-400/70",
          glow: "shadow-[0_0_18px_rgba(16,185,129,0.28)]",
          dot: "bg-emerald-400",
          chip: "border-emerald-400/30 text-emerald-100",
        };
      case "occupied":
        return {
          ring: "ring-2 ring-rose-400/80",
          glow: "shadow-[0_0_22px_rgba(244,63,94,0.30)]",
          dot: "bg-rose-400",
          chip: "border-rose-400/30 text-rose-100",
        };
      case "arriving":
        return {
          ring: "ring-2 ring-amber-400/80",
          glow: "shadow-[0_0_18px_rgba(245,158,11,0.28)]",
          dot: "bg-amber-400",
          chip: "border-amber-400/30 text-amber-100",
        };
      case "reserved":
        return {
          ring: "ring-2 ring-sky-400/80",
          glow: "shadow-[0_0_18px_rgba(56,189,248,0.28)]",
          dot: "bg-sky-400",
          chip: "border-sky-400/30 text-sky-100",
        };
      case "unavailable":
        return {
          ring: "ring-2 ring-slate-400/60",
          glow: "shadow-[0_0_14px_rgba(148,163,184,0.18)]",
          dot: "bg-slate-300",
          chip: "border-slate-400/25 text-slate-100",
        };
      case "merged":
        return {
          ring: "ring-2 ring-fuchsia-400/80",
          glow: "shadow-[0_0_22px_rgba(217,70,239,0.30)]",
          dot: "bg-fuchsia-400",
          chip: "border-fuchsia-400/30 text-fuchsia-100",
        };
      case "extended_stay":
        return {
          ring: "ring-2 ring-violet-400/80",
          glow: "shadow-[0_0_22px_rgba(196,181,253,0.30)]",
          dot: "bg-violet-400",
          chip: "border-violet-400/30 text-violet-100",
        };
      default:
        return {
          ring: "ring-2 ring-slate-400/60",
          glow: "shadow-[0_0_14px_rgba(148,163,184,0.18)]",
          dot: "bg-slate-300",
          chip: "border-slate-400/25 text-slate-100",
        };
    }
  };

  const tableChrome = isDark
    ? {
        innerBg: "bg-slate-950/55",
        innerBorder: "border-white/10",
        textMain: "text-slate-50",
        textSub: "text-slate-200/80",
        textDim: "text-slate-400",
        glass: "backdrop-blur-md",
      }
    : {
        innerBg: "bg-white/65",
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
      await clearReservationTableNumber(r.id, t.table_number);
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

  const handlePrint = () => {
    alert(
      "Stampa avanzata: placeholder. Qui possiamo generare PDF del layout.",
    );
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
        let q: any = supabase
          .from("table_layouts")
          .select("id, name, area_id, created_at, restaurant_id");

        if (withTenant && tenantId) q = q.eq("restaurant_id", tenantId);

        // order SEMPRE dopo i filtri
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
        let q = supabase
          .from("table_layouts")
          .select("id, area_id, name, layout_data, created_at, restaurant_id")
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
        const y = pad + row * (cell + gap);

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

 // ---------------------------------------------
  // UI
  // ---------------------------------------------
  return (
    <div
      className={`min-h-screen ${isDark ? "bg-slate-950 text-slate-100" : "bg-slate-100 text-slate-900"}`}
    >
      <header className="border-b border-slate-800/60 bg-slate-900/80 backdrop-blur flex flex-col gap-4 px-4 py-3 md:px-6 md:py-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center shadow-[0_0_18px_rgba(34,211,238,0.7)]">
              <Grid3x3 className="w-5 h-5 text-slate-950" />
            </div>
            <div>
              <h1 className="text-lg md:text-xl font-bold tracking-tight flex items-center gap-2">
                Floor Plan Manager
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
                {tenantId ? (
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-800/60 border border-slate-700/80 text-slate-200">
                    tenant: {tenantId}
                  </span>
                ) : null}
              </h1>

              <p className="text-xs md:text-sm text-slate-400">
                Console tavoli realtime. Operatore per servizio, Layout per
                editing.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden md:flex items-center gap-2 text-xs text-slate-400">
              <span className="flex items-center gap-1 px-2 py-1 rounded-full bg-slate-800/70 border border-slate-700/70">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                Realtime
              </span>
              <span className="flex items-center gap-1 px-2 py-1 rounded-full bg-slate-800/70 border border-slate-700/70">
                <Zap className="w-3 h-3 text-amber-300" />
                Supabase Sync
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
                Area
              </span>
              <select
                className="bg-transparent border-none text-sm text-slate-100 focus:outline-none focus:ring-0"
                value={selectedArea}
                onChange={(e) => setSelectedArea(e.target.value)}
              >
                {areas.map((area) => (
                  <option
                    key={area.id}
                    value={area.id}
                    className="bg-slate-900 text-slate-100"
                  >
                    {area.name}
                  </option>
                ))}
              </select>

              <button
                onClick={() =>
                  setSettings((prev) => ({ ...prev, viewAll: !prev.viewAll }))
                }
                className="ml-1 inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full border border-slate-700/80 hover:border-cyan-400/60 hover:text-cyan-200 transition-colors"
              >
                <Eye className="w-3 h-3" />
                {settings.viewAll ? "Tutte le aree" : "Solo area"}
              </button>
            </div>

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
                  onClick={() => setShowSettings(true)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-slate-700/80 bg-slate-900/80 text-slate-100 px-3 py-1.5 text-xs hover:border-cyan-500/70 hover:text-cyan-100"
                >
                  <Settings className="w-3.5 h-3.5" />
                  Opzioni
                </button>
              </>
            ) : (
              <button
                onClick={() => fetchLayouts()}
                className="inline-flex items-center gap-1.5 rounded-full border border-cyan-500/50 bg-cyan-500/10 text-cyan-200 px-3 py-1.5 text-xs hover:bg-cyan-500/20"
                title="Ricarica preset layout (se usi anche in servizio)"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Refresh preset
              </button>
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

      <main className="flex flex-col lg:flex-row gap-4 px-4 py-4 md:px-6 md:py-5">
        <div className="w-full lg:w-3/4">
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

            <div
  ref={viewportRef}
  className="relative h-[calc(100vh-320px)] min-h-[540px] max-h-[820px] overflow-hidden"
>
  {/* ✅ GRID OVERLAY: copre SEMPRE tutto il viewport ed è allineata a pan/zoom */}
  {settings.showGrid && (
    <div className="absolute inset-0 pointer-events-none z-0">
      <svg width="100%" height="100%" aria-hidden="true" className="block">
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
              stroke={isDark ? "rgba(148,163,184,0.14)" : "rgba(15,23,42,0.14)"}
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
              stroke={isDark ? "rgba(148,163,184,0.20)" : "rgba(15,23,42,0.18)"}
              strokeWidth="1.2"
            />
          </pattern>
        </defs>

        <rect width="100%" height="100%" fill={`url(#grid-vp-${gridUid})`} />
      </svg>
    </div>
  )}

  <div
    className="absolute inset-0 z-10"
    style={{
      transform: `translate(${panOffset.x}px, ${panOffset.y}px) scale(${settings.zoomLevel})`,
      transformOrigin: "0 0",
      transition: isDragging ? "none" : "transform 0.08s ease-out",
    }}
    onMouseDown={handleBackgroundMouseDown}
    onMouseMove={handleBackgroundMouseMove}
    onMouseUp={handleBackgroundMouseUp}
    onMouseLeave={handleBackgroundMouseUp}
    onWheel={handleWheelZoom}
  >
    <div className="relative p-2" style={{ width: stageSize.w, height: stageSize.h }}>
      {/* TAVOLI */}
      {visibleTables.map((table) => {
        const st = getStatusStyles(table.status)
        const isSelected = selectedTableId === table.id
        const isMergePick = !!mergeSelection.find((t) => t.id === table.id)

        const b = getRenderBoxForTable(table)
        const minSideScreen = Math.min(b.w, b.h) * settings.zoomLevel
        const detail = minSideScreen < 96 ? 0 : minSideScreen < 140 ? 1 : 2

        const label = table.table_label || `T${table.table_number}`
        const num = table.table_number ? String(table.table_number) : "—"

        return (
          <div
            key={table.id}
            className={`absolute select-none transition-transform ${
              isLayoutMode ? (isLocked ? "cursor-not-allowed" : "cursor-move") : "cursor-pointer"
            } ${st.ring} ${st.glow} ${
              isSelected ? "ring-offset-2 ring-offset-slate-900" : ""
            } ${isMergePick ? "ring-offset-2 ring-offset-slate-900 ring-4 ring-fuchsia-300/80" : ""}`}
            style={{
              left: b.x,
              top: b.y,
              width: b.w,
              height: b.h,
              borderRadius: table.shape === "round" ? "9999px" : "18px",
            }}
            onMouseDown={(e) => {
              e.stopPropagation()
              if (isOperatorInteraction) {
                setActiveTableId(table.id)
                setSelectedTableId(table.id)
                setDrawerOpen(true)
                return
              }
              if (isLayoutMode && !isLocked && dragMode === "move-table") {
                handleTableDrag(table.id, e)
              }
            }}
            onClick={() => {
              setSelectedTableId(table.id)
              if (!isOperatorInteraction) return
              setActiveTableId(table.id)
              setDrawerOpen(true)
            }}
            onMouseMove={(e) => {
              if (isDragging || isPanning) return
              setHoverCard({ x: e.clientX, y: e.clientY, table })
            }}
            onMouseLeave={() => {
              setHoverCard((prev) => (prev?.table.id === table.id ? null : prev))
            }}
            onContextMenu={(e) => handleRightClickTable(e, table)}
            onDoubleClick={() => openEditLabel(table)}
            title="Click: seleziona • Right click: menu"
          >
            <div
              className={`absolute inset-[3px] ${tableChrome.innerBg} ${tableChrome.glass} border ${tableChrome.innerBorder} overflow-hidden`}
              style={{ borderRadius: table.shape === "round" ? "9999px" : "16px" }}
            >
              <div className="absolute left-2 top-2 flex items-center gap-1">
                <span className={`w-2.5 h-2.5 rounded-full ${st.dot} shadow-sm`} />
                {table.status === "merged" && (
                  <span className="px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-fuchsia-500/20 border border-fuchsia-400/30 text-fuchsia-100">
                    MERGE
                  </span>
                )}
              </div>

              {/* ✅ RIMOSSO: badge “{cap} pax” nel tavolo */}

              <div className="h-full w-full flex flex-col items-center justify-center text-center px-2">
                {detail >= 1 && (
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border border-white/10 bg-black/15 ${tableChrome.textSub} max-w-[92%] truncate`}
                  >
                    {label}
                  </span>
                )}

                <div
                  className={`leading-none mt-1 font-extrabold ${tableChrome.textMain}`}
                  style={{
                    fontSize: detail === 0 ? 24 : detail === 1 ? 28 : 34,
                    letterSpacing: "-0.02em",
                  }}
                >
                  {num}
                </div>
              </div>
            </div>
          </div>
        )
      })}
    </div>
  </div>

  {/* Hover card (ridotta: niente pax/ospiti qui, solo info base) */}
{hoverCard && (
  <div
    className="fixed z-50 pointer-events-none"
    style={{ left: hoverCard.x + 14, top: hoverCard.y + 14 }}
  >
    <div className="rounded-xl border border-slate-700/80 bg-slate-900/95 px-3 py-2 text-[11px] text-slate-200 shadow-2xl max-w-[360px]">
      <div className="flex items-center gap-2">
        <span className="font-semibold text-slate-100">{hoverCard.table.table_label}</span>
        <span className="text-slate-400">#{hoverCard.table.table_number}</span>
        <span className="text-slate-400">·</span>
        <span className="text-slate-300">{statusLabel(hoverCard.table.status)}</span>
      </div>
      <div className="mt-0.5 text-slate-400">
        Area: {getAreaNameById(areas, hoverCard.table.area_id) || '—'}
      </div>
    </div>
  </div>
)}
</div>
</div>
</div>

<div className="w-full lg:w-1/4">
  <div className="hidden lg:block sticky top-4">
    <div
      className={`rounded-2xl border ${
        isDark ? 'border-slate-800 bg-slate-900/70' : 'border-slate-300 bg-white/70'
      } backdrop-blur shadow-[0_0_40px_rgba(15,23,42,0.35)] overflow-hidden`}
    >
      <div className="p-4 border-b border-slate-800/70 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <MoreVertical className="w-4 h-4 text-slate-400" />
          <h3 className="text-sm font-semibold text-slate-100">Pannello</h3>
          <span className="text-[11px] text-slate-400">{isLayoutMode ? 'Layout tools' : 'Operatore'}</span>
        </div>

        {!isLayoutMode && (
          <button
            onClick={() => setOperatorMode((p) => !p)}
            className={`inline-flex items-center gap-1 rounded-full border px-2 py-1 text-[11px] ${
              operatorMode
                ? 'border-emerald-500/60 bg-emerald-500/10 text-emerald-200'
                : 'border-slate-700/70 bg-slate-900/60 text-slate-300'
            }`}
            title="Abilita/disabilita interazione operatore (click tavolo apre drawer)"
          >
            <CheckCircle2 className="w-3 h-3" />
            {operatorMode ? 'Operatore ON' : 'Operatore OFF'}
          </button>
        )}
      </div>

      {!isLayoutMode ? (
        <div className="p-4 space-y-3">
          {(() => {
            const t = activeTable || selectedTable
            if (!t) {
              return (
                <div className="rounded-xl border border-slate-800/80 bg-slate-950/30 p-4 text-sm text-slate-300">
                  Seleziona un tavolo per vedere dettagli e azioni rapide.
                </div>
              )
            }

            const areaName = getAreaNameById(areas, t.area_id) || '—'
            const r = getReservationForTable(t)
            const mins = t.status === 'occupied' ? minutesSince(t.check_in_time) : null
            const st = getStatusStyles(t.status)

            return (
              <>
                <div className="rounded-2xl border border-slate-800/80 bg-slate-950/30 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className={`w-2.5 h-2.5 rounded-full ${st.dot}`} />
                        <h4 className="text-base font-bold text-slate-100">
                          {t.table_label || `T${t.table_number}`}
                          <span className="ml-2 text-slate-400 font-semibold">#{t.table_number}</span>
                        </h4>
                      </div>

                      <div className="mt-1 text-xs text-slate-400">
                        Area:{' '}
                        <span className="text-slate-200/90 font-semibold">{areaName}</span>
                        <span className="mx-2 text-slate-600">•</span>
                        Stato:{' '}
                        <span className="text-slate-200/90 font-semibold">{statusLabel(t.status)}</span>
                      </div>

                      <div className="mt-2 flex flex-wrap gap-1.5">
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-black/20 border border-white/10 text-white/90">
                          {t.capacity} pax
                        </span>
                        <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${st.chip} bg-black/15`}>
                          👥 {t.guests_count ?? 0}/{t.capacity}
                        </span>
                        {mins != null && (
                          <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${st.chip} bg-black/15`}>
                            ⏱ {mins}m
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-2">
                      <button
                        onClick={async () => {
                          try {
                            await navigator.clipboard.writeText(t.id)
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
                          setActiveTableId(t.id)
                          setSelectedTableId(t.id)
                          setDrawerOpen(true)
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
                      <p className="text-xs uppercase tracking-widest text-slate-500">Prenotazione (oggi)</p>
                      <span className="text-[11px] text-slate-400">{todayISO}</span>
                    </div>

                    {r ? (
                      <div className="mt-2 text-sm text-slate-200">
                        <div className="font-semibold text-slate-100">
                          {r.name || 'Ospite'} <span className="text-slate-400 font-semibold">·</span>{' '}
                          <span className="text-slate-300">{r.time || '—'}</span>{' '}
                          <span className="text-slate-400 font-semibold">·</span>{' '}
                          <span className="text-slate-300">{r.pax ?? '—'} pax</span>
                        </div>
                        <div className="mt-1 text-xs text-slate-400">
                          Area prenotazione:{' '}
                          <span className="text-slate-200/90">{r.area || '—'}</span>
                        </div>
                      </div>
                    ) : (
                      <div className="mt-2 text-sm text-slate-400">
                        Nessuna prenotazione collegata (puoi assegnarne una).
                      </div>
                    )}
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <button
                      onClick={() => updateTableStatus(t.id, 'available', 'operator')}
                      className="inline-flex items-center justify-center gap-1 rounded-xl border border-emerald-500/50 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200 hover:bg-emerald-500/15"
                      title="Libera tavolo"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Libera
                    </button>

                    <button
                      onClick={() => updateTableStatus(t.id, 'reserved', 'operator')}
                      className="inline-flex items-center justify-center gap-1 rounded-xl border border-sky-500/50 bg-sky-500/10 px-3 py-2 text-xs text-sky-200 hover:bg-sky-500/15"
                      title="Segna prenotato"
                    >
                      <Zap className="w-3.5 h-3.5" />
                      Prenotato
                    </button>

                    <button
                      onClick={() => updateTableStatus(t.id, 'arriving', 'operator')}
                      className="inline-flex items-center justify-center gap-1 rounded-xl border border-amber-500/50 bg-amber-500/10 px-3 py-2 text-xs text-amber-200 hover:bg-amber-500/15"
                      title="In arrivo"
                    >
                      <AlertCircle className="w-3.5 h-3.5" />
                      In arrivo
                    </button>

                    <button
                      onClick={() => updateTableStatus(t.id, 'unavailable', 'operator')}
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
                        setAssignPickId('')
                        setMoveTargetId('')
                        setAssignPanel({
                          x: typeof window !== 'undefined' ? window.innerWidth - 360 : 900,
                          y: 180,
                          tableId: t.id,
                          mode: 'assign',
                        })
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
                      <p className="text-xs uppercase tracking-widest text-slate-500">Ospiti</p>
                      <span className="text-[11px] text-slate-400">
                        {t.guests_count ?? 0} / {t.capacity}
                      </span>
                    </div>

                    <div className="mt-2 flex items-center justify-between gap-2">
                      <button
                        onClick={() => setGuests(t.id, (t.guests_count ?? 0) - 1)}
                        className="w-9 h-9 rounded-xl border border-slate-700/70 bg-slate-900/60 text-slate-200 hover:border-slate-500 flex items-center justify-center"
                      >
                        <Minus className="w-4 h-4" />
                      </button>

                      <div className="flex-1 text-center text-sm text-slate-200 font-semibold">
                        {t.guests_count ?? 0}
                      </div>

                      <button
                        onClick={() => setGuests(t.id, (t.guests_count ?? 0) + 1)}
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
                            fully_seated_at: !t.fully_seated ? new Date().toISOString() : null,
                          } as any,
                          !t.fully_seated ? 'fully_seated_on' : 'fully_seated_off',
                          'operator'
                        )
                      }}
                      className={`inline-flex items-center justify-center gap-1 rounded-xl border px-3 py-2 text-xs ${
                        t.fully_seated
                          ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-200'
                          : 'border-slate-700/70 bg-slate-900/60 text-slate-300'
                      }`}
                      title="Segna tavolo completamente seduto"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {t.fully_seated ? 'Seated ✅' : 'Seated'}
                    </button>

                    <button
                      onClick={() => {
                        setContextMenu({
                          x: typeof window !== 'undefined' ? window.innerWidth - 280 : 980,
                          y: 220,
                          table: t,
                        })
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
                    <p className="text-xs uppercase tracking-widest text-slate-500">Prenotazioni rimaste</p>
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
                      .sort((a, b) => (a.time || '').localeCompare(b.time || ''))
                      .slice(0, 18)
                      .map((x) => (
                        <button
                          key={x.id}
                          onClick={() => {
                            setAssignPickId(x.id)
                            setMoveTargetId('')
                            setAssignPanel({
                              x: typeof window !== 'undefined' ? window.innerWidth - 360 : 900,
                              y: 180,
                              tableId: t.id,
                              mode: 'assign',
                            })
                          }}
                          className="w-full text-left rounded-xl border border-slate-800/70 bg-slate-900/40 hover:bg-slate-900/55 px-3 py-2"
                        >
                          <div className="flex items-center justify-between">
                            <div className="text-sm text-slate-200 font-semibold truncate max-w-[72%]">
                              {x.name || 'Ospite'}
                            </div>
                            <div className="text-xs text-slate-400">
                              {x.time || '—'} · {x.pax ?? '—'} pax
                            </div>
                          </div>
                          <div className="mt-0.5 text-xs text-slate-500 truncate">{x.area || '—'}</div>
                        </button>
                      ))}

                    {!todayReservations.some((x) => x.table_number == null) && (
                      <div className="text-sm text-slate-400">Nessuna prenotazione “non assegnata”.</div>
                    )}
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-800/80 bg-slate-950/20 p-4">
                  <div className="flex items-center justify-between">
                    <p className="text-xs uppercase tracking-widest text-slate-500">Preset layout</p>
                    <button
                      onClick={() => fetchLayouts()}
                      className="inline-flex items-center gap-1 rounded-full border border-cyan-500/50 bg-cyan-500/10 px-2 py-1 text-[11px] text-cyan-200 hover:bg-cyan-500/20"
                    >
                      <RefreshCw className={`w-3 h-3 ${loadingLayouts ? 'animate-spin' : ''}`} />
                      {loadingLayouts ? 'Carico...' : 'Carica'}
                    </button>
                  </div>

                  <div className="mt-2">
                    <select
                      value={selectedLayoutId}
                      onChange={(e) => setSelectedLayoutId(e.target.value)}
                      className="w-full rounded-xl border border-slate-800/80 bg-slate-900/50 px-3 py-2 text-sm text-slate-100 focus:outline-none"
                    >
                      <option value="" className="bg-slate-900">
                        Seleziona preset...
                      </option>
                      {availableLayouts
                        .filter((x) => !selectedArea || x.area_id === selectedArea)
                        .map((x) => (
                          <option key={x.id} value={x.id} className="bg-slate-900">
                            {(x as any).name ? `${(x as any).name}` : `Preset ${x.id.slice(0, 6)}`} ·{' '}
                            {new Date(x.created_at).toLocaleString('it-IT', {
                              day: '2-digit',
                              month: '2-digit',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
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
            )
          })()}
        </div>
      ) : (
        <div className="p-4 space-y-3">
          <div className="rounded-2xl border border-slate-800/80 bg-slate-950/25 p-4">
            <div className="flex items-center justify-between">
              <p className="text-xs uppercase tracking-widest text-slate-500">Merge</p>
              <span className="text-[11px] text-slate-400">{mergeSelection.length} selezionati</span>
            </div>

            <div className="mt-2 text-sm text-slate-300">
              Seleziona tavoli da unire usando il <span className="text-slate-100 font-semibold">menu</span> (tasto destro) oppure
              clicca e poi apri Menu.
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
              <p className="text-xs uppercase tracking-widest text-slate-500">Preset layout</p>
              <button
                onClick={() => fetchLayouts()}
                className="inline-flex items-center gap-1 rounded-full border border-cyan-500/50 bg-cyan-500/10 px-2 py-1 text-[11px] text-cyan-200 hover:bg-cyan-500/20"
              >
                <RefreshCw className={`w-3 h-3 ${loadingLayouts ? 'animate-spin' : ''}`} />
                {loadingLayouts ? 'Carico...' : 'Ricarica'}
              </button>
            </div>

            <div className="mt-3">
              <label className="text-xs text-slate-400">Nome preset</label>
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
                  if (!selectedArea) return
                  setSavingLayout(true)
                  try {
                    const name = (layoutName || '').trim() || `Preset ${new Date().toLocaleString('it-IT')}`

                            // ✅ FIX: salva SOLO layout_data ridotto (anti payload enorme / anti buffer)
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
                                return await supabase
                                  .from("table_layouts")
                                  .update(p)
                                  .eq("id", selectedLayoutId);
                              }
                              return await supabase
                                .from("table_layouts")
                                .insert(p);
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
                            (x) => !selectedArea || x.area_id === selectedArea,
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
                              {new Date(x.created_at).toLocaleString("it-IT", {
                                day: "2-digit",
                                month: "2-digit",
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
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
        </div>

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
                const st = getStatusStyles(t.status);

                return (
                  <>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span
                            className={`w-2.5 h-2.5 rounded-full ${st.dot}`}
                          />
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

  return (
    <div
      className={`min-h-screen ${isDark ? "bg-slate-950 text-slate-100" : "bg-slate-100 text-slate-900"}`}
    >
      <header className="border-b border-slate-800/60 bg-slate-900/80 backdrop-blur flex flex-col gap-4 px-4 py-3 md:px-6 md:py-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center shadow-[0_0_18px_rgba(34,211,238,0.7)]">
              <Grid3x3 className="w-5 h-5 text-slate-950" />
            </div>
            <div>
              <h1 className="text-lg md:text-xl font-bold tracking-tight">
                Floor Plan Manager
              </h1>
            </div>
          </div>
        </div>
      </header>

      <main className="flex-1 overflow-hidden">
        <div
          ref={viewportRef}
          className="w-full h-screen bg-gradient-to-br from-slate-900 to-slate-950 overflow-hidden relative"
          onMouseDown={handleBackgroundMouseDown}
          onMouseMove={handleBackgroundMouseMove}
          onMouseUp={handleBackgroundMouseUp}
          onMouseLeave={handleBackgroundMouseUp}
          onWheel={handleWheelZoom}
        >
          <div
            className="absolute inset-0"
            style={{
              transform: `translate(${panOffset.x}px, ${panOffset.y}px) scale(${settings.zoomLevel})`,
              transformOrigin: "0 0",
              transition: isDragging ? "none" : "transform 0.08s ease-out",
            }}
          >
            {visibleTables.map((table) => {
              const st = getStatusStyles(table.status);
              const b = getRenderBoxForTable(table);

              return (
                <div
                  key={table.id}
                  className={`absolute select-none transition-transform ${st.ring} ${st.glow}`}
                  style={{
                    left: b.x,
                    top: b.y,
                    width: b.w,
                    height: b.h,
                    borderRadius:
                      table.shape === "round" ? "9999px" : "18px",
                  }}
                  onMouseDown={(e) => {
                    e.stopPropagation();
                    handleTableDrag(table.id, e);
                  }}
                  onContextMenu={(e) => handleRightClickTable(e, table)}
                >
                  <div
                    className={`absolute inset-[3px] ${tableChrome.innerBg} ${tableChrome.glass} border ${tableChrome.innerBorder}`}
                    style={{
                      borderRadius:
                        table.shape === "round" ? "9999px" : "16px",
                    }}
                  >
                    <div className="h-full w-full flex flex-col items-center justify-center text-center">
                      <span
                        className={`font-extrabold ${tableChrome.textMain}`}
                        style={{ fontSize: 28 }}
                      >
                        T{table.table_number}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </main>
    </div>
  );
}