"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import { useRestaurantStore } from "@/lib/store";
import {
  ShieldCheck,
  Thermometer,
  Refrigerator,
  ClipboardCheck,
  ArrowRight,
  Save,
  AlertTriangle,
  CheckCircle2,
  Plus,
  CalendarDays,
  Send,
  Link2,
  User,
  Building2,
  Clock3,
} from "lucide-react";

type AssetType = "fridge" | "freezer" | "blast_chiller" | "hot_holding" | "other";
type ChecklistCode = "opening" | "closing";
type ChecklistRunStatus = "open" | "completed" | "cancelled";
type HaccpDispatchScope = "opening_checklist" | "closing_checklist" | "temperature_check" | "generic";

type HaccpAssetRow = {
  id: string;
  restaurant_id: string;
  asset_type: AssetType;
  label: string;
  location: string | null;
  serial_number: string | null;
  min_temp_c: number | null;
  max_temp_c: number | null;
  is_active: boolean;
};

type HaccpTemperatureLogRow = {
  id: string;
  restaurant_id: string;
  asset_id: string;
  measured_at: string;
  temperature_c: number;
  method: string | null;
  notes: string | null;
  corrective_action: string | null;
  recorded_by: string | null;
};

type HaccpChecklistRow = {
  id: string;
  restaurant_id: string | null;
  code: string;
  title: string;
  is_active: boolean;
};

type HaccpChecklistItemRow = {
  id: string;
  checklist_id: string;
  item_order: number;
  label: string;
  requires_note: boolean;
  is_critical: boolean;
};

type HaccpChecklistRunRow = {
  id: string;
  restaurant_id: string;
  checklist_id: string;
  run_date: string;
  status: ChecklistRunStatus;
  completed_at: string | null;
  completed_by: string | null;
};

type HaccpChecklistRunItemRow = {
  id: string;
  restaurant_id: string;
  run_id: string;
  item_id: string;
  ok: boolean | null;
  note: string | null;
};

type ChecklistBundle = {
  checklist: HaccpChecklistRow | null;
  items: HaccpChecklistItemRow[];
  run: HaccpChecklistRunRow | null;
  runItemsByItemId: Record<string, HaccpChecklistRunItemRow>;
};

type AssetDraft = {
  label: string;
  location: string;
  assetType: AssetType;
  minTempC: string;
  maxTempC: string;
  serialNumber: string;
};

type TemperatureDraft = {
  temperature: string;
  notes: string;
  correctiveAction: string;
};

type OpsDepartmentRow = {
  id: string;
  restaurant_id: string;
  name: string;
  is_active: boolean;
};

type StaffPersonRow = {
  id: string;
  restaurant_id: string;
  department_id: string | null;
  full_name: string | null;
  phone: string | null;
};

type HaccpDeliveryRow = {
  id: string;
  restaurant_id: string;
  department_id: string;
  staff_id: string | null;
  phone: string | null;
  status: string;
  opened_at: string | null;
  sent_at: string | null;
  submitted_at: string | null;
  dispatch_token_expires_at: string | null;
  meta: Record<string, unknown>;
  created_at: string | null;
  updated_at: string | null;
};

type HaccpDispatchDraft = {
  departmentId: string;
  staffId: string;
  phone: string;
  scope: HaccpDispatchScope;
  notesForDepartment: string;
  followupRequested: boolean;
  overrideRequested: boolean;
};

type DispatchApiSuccess = {
  ok: true;
  delivery?: {
    id?: string | null;
    dispatch_url?: string | null;
    dispatch_token_expires_at?: string | null;
    status?: string | null;
    phone?: string | null;
    sent_at?: string | null;
    meta?: Record<string, unknown> | null;
  } | null;
  memory?: {
    saved?: boolean;
    warning?: string | null;
  } | null;
};

function getRomeISODate() {
  try {
    const s = new Date().toLocaleDateString("en-CA", {
      timeZone: "Europe/Rome",
    });
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  } catch {}
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function isValidISODate(value: string | null | undefined): value is string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function addDaysISO(dateISO: string, days: number) {
  const [year, month, day] = dateISO.split("-").map(Number);
  const dt = new Date(Date.UTC(year, (month ?? 1) - 1, day ?? 1));
  dt.setUTCDate(dt.getUTCDate() + days);
  const yyyy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function toNumberOrNull(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const n = Number(trimmed.replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

function measuredAtForSelectedDate(dateISO: string) {
  const [year, month, day] = dateISO.split("-").map(Number);
  return new Date(Date.UTC(year, (month ?? 1) - 1, day ?? 1, 12, 0, 0)).toISOString();
}

function assetTypeLabel(value: AssetType) {
  switch (value) {
    case "fridge":
      return "Frigo";
    case "freezer":
      return "Freezer";
    case "blast_chiller":
      return "Abbattitore";
    case "hot_holding":
      return "Mantenimento caldo";
    case "other":
    default:
      return "Altro";
  }
}

function latestLogsByAsset(logs: HaccpTemperatureLogRow[]) {
  const map: Record<string, HaccpTemperatureLogRow> = {};
  for (const row of logs) {
    const current = map[row.asset_id];
    if (!current || row.measured_at > current.measured_at) {
      map[row.asset_id] = row;
    }
  }
  return map;
}

function deriveChecklistUiStatus(bundle: ChecklistBundle): {
  label: "Non iniziata" | "In corso" | "Completata";
  tone: "slate" | "amber" | "emerald";
} {
  if (!bundle.run) {
    return { label: "Non iniziata", tone: "slate" };
  }

  if (bundle.run.status === "completed") {
    return { label: "Completata", tone: "emerald" };
  }

  const answered = bundle.items.filter((item) => {
    const runItem = bundle.runItemsByItemId[item.id];
    return typeof runItem?.ok === "boolean";
  }).length;

  if (answered === 0) {
    return { label: "Non iniziata", tone: "slate" };
  }

  return { label: "In corso", tone: "amber" };
}

function pillClasses(tone: "slate" | "amber" | "emerald" | "rose" | "sky") {
  switch (tone) {
    case "amber":
      return "border-amber-400/20 bg-amber-500/15 text-amber-200";
    case "emerald":
      return "border-emerald-400/20 bg-emerald-500/15 text-emerald-200";
    case "rose":
      return "border-rose-400/20 bg-rose-500/15 text-rose-200";
    case "sky":
      return "border-sky-400/20 bg-sky-500/15 text-sky-200";
    case "slate":
    default:
      return "border-white/10 bg-white/5 text-white/70";
  }
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== "object") return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function asTrimmedString(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function normalizeDispatchScopeLabel(scope: HaccpDispatchScope) {
  switch (scope) {
    case "opening_checklist":
      return "Checklist apertura";
    case "closing_checklist":
      return "Checklist chiusura";
    case "temperature_check":
      return "Controllo temperature";
    case "generic":
    default:
      return "Controllo HACCP";
  }
}

function haccpDeliveryStatusLabel(status: string | null | undefined) {
  const s = String(status || "").trim().toLowerCase();
  if (s === "submitted") return "Compilato";
  if (s === "opened") return "Aperto";
  if (s === "sent_manual") return "Inviato";
  if (s === "failed") return "Da verificare";
  return "Bozza";
}

function fmtDateTime(dateISO?: string | null) {
  if (!dateISO) return "—";
  const d = new Date(dateISO);
  if (Number.isNaN(d.getTime())) return String(dateISO);
  return d.toLocaleString("it-IT", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getDispatchServiceDate(meta: Record<string, unknown>) {
  const dispatch = isPlainObject(meta.dispatch) ? meta.dispatch : null;
  return asTrimmedString(dispatch?.service_date);
}

function getDispatchScopeLabel(meta: Record<string, unknown>) {
  const dispatch = isPlainObject(meta.dispatch) ? meta.dispatch : null;
  return asTrimmedString(dispatch?.haccp_scope_label) || asTrimmedString(dispatch?.title);
}

function getDispatchUrl(meta: Record<string, unknown>) {
  const dispatch = isPlainObject(meta.dispatch) ? meta.dispatch : null;
  return asTrimmedString(dispatch?.url);
}

function normalizeDepartmentRows(value: unknown): OpsDepartmentRow[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter(
      (row): row is OpsDepartmentRow =>
        !!row &&
        typeof row === "object" &&
        typeof (row as OpsDepartmentRow).id === "string" &&
        typeof (row as OpsDepartmentRow).restaurant_id === "string" &&
        typeof (row as OpsDepartmentRow).name === "string",
    )
    .map((row) => ({
      id: row.id,
      restaurant_id: row.restaurant_id,
      name: row.name.trim(),
      is_active: !!row.is_active,
    }))
    .filter((row) => row.name);
}

function normalizeStaffPeople(value: unknown): StaffPersonRow[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter(
      (row): row is StaffPersonRow =>
        !!row &&
        typeof row === "object" &&
        typeof (row as StaffPersonRow).id === "string" &&
        typeof (row as StaffPersonRow).restaurant_id === "string",
    )
    .map((row) => ({
      id: row.id,
      restaurant_id: row.restaurant_id,
      department_id: typeof row.department_id === "string" ? row.department_id : null,
      full_name: typeof row.full_name === "string" ? row.full_name : null,
      phone: typeof row.phone === "string" ? row.phone : null,
    }));
}

function normalizeDeliveryRows(value: unknown, selectedDate: string): HaccpDeliveryRow[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter(
      (row): row is Record<string, unknown> =>
        !!row &&
        typeof row === "object" &&
        typeof (row as { id?: unknown }).id === "string" &&
        typeof (row as { restaurant_id?: unknown }).restaurant_id === "string" &&
        typeof (row as { department_id?: unknown }).department_id === "string" &&
        typeof (row as { status?: unknown }).status === "string",
    )
    .map((row) => ({
      id: row.id as string,
      restaurant_id: row.restaurant_id as string,
      department_id: row.department_id as string,
      staff_id: typeof row.staff_id === "string" ? row.staff_id : null,
      phone: typeof row.phone === "string" ? row.phone : null,
      status: row.status as string,
      opened_at: typeof row.opened_at === "string" ? row.opened_at : null,
      sent_at: typeof row.sent_at === "string" ? row.sent_at : null,
      submitted_at: typeof row.submitted_at === "string" ? row.submitted_at : null,
      dispatch_token_expires_at:
        typeof row.dispatch_token_expires_at === "string" ? row.dispatch_token_expires_at : null,
      meta: isPlainObject(row.meta) ? row.meta : {},
      created_at: typeof row.created_at === "string" ? row.created_at : null,
      updated_at: typeof row.updated_at === "string" ? row.updated_at : null,
    }))
    .filter((row) => getDispatchServiceDate(row.meta) === selectedDate);
}

export default function AdminHaccpPage() {
  const { restaurantId } = useRestaurantStore();
  const searchParams = useSearchParams();

  const queryDate = searchParams.get("date");
  const initialSelectedDate = isValidISODate(queryDate) ? queryDate : getRomeISODate();

  const [selectedDate, setSelectedDate] = useState<string>(initialSelectedDate);

  const [assets, setAssets] = useState<HaccpAssetRow[]>([]);
  const [latestLogsMap, setLatestLogsMap] = useState<Record<string, HaccpTemperatureLogRow>>({});
  const [openingBundle, setOpeningBundle] = useState<ChecklistBundle>({
    checklist: null,
    items: [],
    run: null,
    runItemsByItemId: {},
  });
  const [closingBundle, setClosingBundle] = useState<ChecklistBundle>({
    checklist: null,
    items: [],
    run: null,
    runItemsByItemId: {},
  });

  const [departments, setDepartments] = useState<OpsDepartmentRow[]>([]);
  const [staffPeople, setStaffPeople] = useState<StaffPersonRow[]>([]);
  const [recentDispatches, setRecentDispatches] = useState<HaccpDeliveryRow[]>([]);

  const [loadingPage, setLoadingPage] = useState(true);
  const [pageError, setPageError] = useState<string | null>(null);

  const [assetDraft, setAssetDraft] = useState<AssetDraft>({
    label: "",
    location: "",
    assetType: "fridge",
    minTempC: "",
    maxTempC: "",
    serialNumber: "",
  });
  const [savingAsset, setSavingAsset] = useState(false);
  const [assetSaveError, setAssetSaveError] = useState<string | null>(null);
  const [assetSaveSuccess, setAssetSaveSuccess] = useState<string | null>(null);

  const [temperatureDrafts, setTemperatureDrafts] = useState<Record<string, TemperatureDraft>>({});
  const [checklistNoteDrafts, setChecklistNoteDrafts] = useState<Record<string, string>>({});
  const [savingTemperatureForAssetId, setSavingTemperatureForAssetId] = useState<string | null>(
    null,
  );
  const [temperatureSaveError, setTemperatureSaveError] = useState<string | null>(null);
  const [temperatureSaveSuccess, setTemperatureSaveSuccess] = useState<string | null>(null);

  const [checklistBusyKey, setChecklistBusyKey] = useState<string | null>(null);
  const [checklistError, setChecklistError] = useState<string | null>(null);
  const [checklistSuccess, setChecklistSuccess] = useState<string | null>(null);

  const [dispatchDraft, setDispatchDraft] = useState<HaccpDispatchDraft>({
    departmentId: "",
    staffId: "",
    phone: "",
    scope: "generic",
    notesForDepartment: "",
    followupRequested: false,
    overrideRequested: false,
  });
  const [dispatchBusy, setDispatchBusy] = useState(false);
  const [dispatchError, setDispatchError] = useState<string | null>(null);
  const [dispatchSuccess, setDispatchSuccess] = useState<string | null>(null);
  const [lastDispatchResult, setLastDispatchResult] = useState<DispatchApiSuccess["delivery"] | null>(
    null,
  );

  const startIso = useMemo(() => `${selectedDate}T00:00:00`, [selectedDate]);
  const endIso = useMemo(() => `${addDaysISO(selectedDate, 1)}T00:00:00`, [selectedDate]);

  const serviceStartHref = useMemo(
    () => `/admin/service/start?date=${encodeURIComponent(selectedDate)}`,
    [selectedDate],
  );
  const serviceEndHref = useMemo(
    () => `/admin/service/end?date=${encodeURIComponent(selectedDate)}`,
    [selectedDate],
  );

  useEffect(() => {
    if (isValidISODate(queryDate) && queryDate !== selectedDate) {
      setSelectedDate(queryDate);
    }
  }, [queryDate, selectedDate]);

  const ensureChecklistRun = useCallback(
    async (checklistId: string): Promise<HaccpChecklistRunRow> => {
      if (!restaurantId) {
        throw new Error("Seleziona un ristorante prima di operare su HACCP.");
      }

      const { data: existing, error: existingError } = await supabase
        .from("haccp_checklist_runs")
        .select("id,restaurant_id,checklist_id,run_date,status,completed_at,completed_by")
        .eq("restaurant_id", restaurantId)
        .eq("checklist_id", checklistId)
        .eq("run_date", selectedDate)
        .maybeSingle();

      if (existingError) throw existingError;

      if (
        existing &&
        typeof existing.id === "string" &&
        typeof existing.restaurant_id === "string" &&
        typeof existing.checklist_id === "string" &&
        typeof existing.run_date === "string" &&
        typeof existing.status === "string"
      ) {
        return {
          id: existing.id,
          restaurant_id: existing.restaurant_id,
          checklist_id: existing.checklist_id,
          run_date: existing.run_date,
          status: existing.status as ChecklistRunStatus,
          completed_at: typeof existing.completed_at === "string" ? existing.completed_at : null,
          completed_by: typeof existing.completed_by === "string" ? existing.completed_by : null,
        };
      }

      const { data: inserted, error: insertError } = await supabase
        .from("haccp_checklist_runs")
        .insert({
          restaurant_id: restaurantId,
          checklist_id: checklistId,
          run_date: selectedDate,
          status: "open",
        })
        .select("id,restaurant_id,checklist_id,run_date,status,completed_at,completed_by")
        .single();

      if (insertError) throw insertError;

      if (
        !inserted ||
        typeof inserted.id !== "string" ||
        typeof inserted.restaurant_id !== "string" ||
        typeof inserted.checklist_id !== "string" ||
        typeof inserted.run_date !== "string" ||
        typeof inserted.status !== "string"
      ) {
        throw new Error("Run checklist HACCP non valido.");
      }

      return {
        id: inserted.id,
        restaurant_id: inserted.restaurant_id,
        checklist_id: inserted.checklist_id,
        run_date: inserted.run_date,
        status: inserted.status as ChecklistRunStatus,
        completed_at: typeof inserted.completed_at === "string" ? inserted.completed_at : null,
        completed_by: typeof inserted.completed_by === "string" ? inserted.completed_by : null,
      };
    },
    [restaurantId, selectedDate],
  );

  const loadChecklistBundle = useCallback(
    async (code: ChecklistCode): Promise<ChecklistBundle> => {
      if (!restaurantId) {
        return {
          checklist: null,
          items: [],
          run: null,
          runItemsByItemId: {},
        };
      }

      const { data: checklistData, error: checklistErrorRaw } = await supabase
        .from("haccp_checklists")
        .select("id,restaurant_id,code,title,is_active")
        .eq("code", code)
        .eq("is_active", true)
        .or(`restaurant_id.eq.${restaurantId},restaurant_id.is.null`)
        .order("restaurant_id", { ascending: false })
        .limit(1);

      if (checklistErrorRaw) throw checklistErrorRaw;

      const rawChecklist = Array.isArray(checklistData) ? checklistData[0] : null;

      if (
        !rawChecklist ||
        typeof rawChecklist.id !== "string" ||
        typeof rawChecklist.code !== "string" ||
        typeof rawChecklist.title !== "string"
      ) {
        return {
          checklist: null,
          items: [],
          run: null,
          runItemsByItemId: {},
        };
      }

      const checklist: HaccpChecklistRow = {
        id: rawChecklist.id,
        restaurant_id:
          typeof rawChecklist.restaurant_id === "string" ? rawChecklist.restaurant_id : null,
        code: rawChecklist.code,
        title: rawChecklist.title,
        is_active: !!rawChecklist.is_active,
      };

      const { data: itemsData, error: itemsError } = await supabase
        .from("haccp_checklist_items")
        .select("id,checklist_id,item_order,label,requires_note,is_critical")
        .eq("checklist_id", checklist.id)
        .order("item_order", { ascending: true });

      if (itemsError) throw itemsError;

      const items: HaccpChecklistItemRow[] = Array.isArray(itemsData)
        ? itemsData
            .filter(
              (row): row is HaccpChecklistItemRow =>
                !!row &&
                typeof row.id === "string" &&
                typeof row.checklist_id === "string" &&
                typeof row.item_order === "number" &&
                typeof row.label === "string",
            )
            .map((row) => ({
              id: row.id,
              checklist_id: row.checklist_id,
              item_order: row.item_order,
              label: row.label,
              requires_note: !!row.requires_note,
              is_critical: !!row.is_critical,
            }))
        : [];

      const { data: runData, error: runError } = await supabase
        .from("haccp_checklist_runs")
        .select("id,restaurant_id,checklist_id,run_date,status,completed_at,completed_by")
        .eq("restaurant_id", restaurantId)
        .eq("checklist_id", checklist.id)
        .eq("run_date", selectedDate)
        .maybeSingle();

      if (runError) throw runError;

      let run: HaccpChecklistRunRow | null = null;
      if (
        runData &&
        typeof runData.id === "string" &&
        typeof runData.restaurant_id === "string" &&
        typeof runData.checklist_id === "string" &&
        typeof runData.run_date === "string" &&
        typeof runData.status === "string"
      ) {
        run = {
          id: runData.id,
          restaurant_id: runData.restaurant_id,
          checklist_id: runData.checklist_id,
          run_date: runData.run_date,
          status: runData.status as ChecklistRunStatus,
          completed_at: typeof runData.completed_at === "string" ? runData.completed_at : null,
          completed_by: typeof runData.completed_by === "string" ? runData.completed_by : null,
        };
      }

      let runItemsByItemId: Record<string, HaccpChecklistRunItemRow> = {};
      if (run) {
        const { data: runItemsData, error: runItemsError } = await supabase
          .from("haccp_checklist_run_items")
          .select("id,restaurant_id,run_id,item_id,ok,note")
          .eq("run_id", run.id);

        if (runItemsError) throw runItemsError;

        runItemsByItemId = Array.isArray(runItemsData)
          ? runItemsData.reduce<Record<string, HaccpChecklistRunItemRow>>((acc, row) => {
              if (
                row &&
                typeof row.id === "string" &&
                typeof row.restaurant_id === "string" &&
                typeof row.run_id === "string" &&
                typeof row.item_id === "string"
              ) {
                acc[row.item_id] = {
                  id: row.id,
                  restaurant_id: row.restaurant_id,
                  run_id: row.run_id,
                  item_id: row.item_id,
                  ok: typeof row.ok === "boolean" ? row.ok : null,
                  note: typeof row.note === "string" ? row.note : null,
                };
              }
              return acc;
            }, {})
          : {};
      }

      return {
        checklist,
        items,
        run,
        runItemsByItemId,
      };
    },
    [restaurantId, selectedDate],
  );

  const loadPage = useCallback(async () => {
    if (!restaurantId) {
      setAssets([]);
      setLatestLogsMap({});
      setOpeningBundle({
        checklist: null,
        items: [],
        run: null,
        runItemsByItemId: {},
      });
      setClosingBundle({
        checklist: null,
        items: [],
        run: null,
        runItemsByItemId: {},
      });
      setDepartments([]);
      setStaffPeople([]);
      setRecentDispatches([]);
      setLoadingPage(false);
      setPageError(null);
      return;
    }

    setLoadingPage(true);
    setPageError(null);

    try {
      const { data: assetData, error: assetError } = await supabase
        .from("haccp_assets")
        .select(
          "id,restaurant_id,asset_type,label,location,serial_number,min_temp_c,max_temp_c,is_active",
        )
        .eq("restaurant_id", restaurantId)
        .eq("is_active", true)
        .order("location", { ascending: true })
        .order("label", { ascending: true });

      if (assetError) throw assetError;

      const nextAssets: HaccpAssetRow[] = Array.isArray(assetData)
        ? assetData
            .filter(
              (row): row is HaccpAssetRow =>
                !!row &&
                typeof row.id === "string" &&
                typeof row.restaurant_id === "string" &&
                typeof row.asset_type === "string" &&
                typeof row.label === "string",
            )
            .map((row) => ({
              id: row.id,
              restaurant_id: row.restaurant_id,
              asset_type: row.asset_type as AssetType,
              label: row.label,
              location: typeof row.location === "string" ? row.location : null,
              serial_number: typeof row.serial_number === "string" ? row.serial_number : null,
              min_temp_c: typeof row.min_temp_c === "number" ? row.min_temp_c : null,
              max_temp_c: typeof row.max_temp_c === "number" ? row.max_temp_c : null,
              is_active: !!row.is_active,
            }))
        : [];

      const { data: tempData, error: tempError } = await supabase
        .from("haccp_temperature_logs")
        .select(
          "id,restaurant_id,asset_id,measured_at,temperature_c,method,notes,corrective_action,recorded_by",
        )
        .eq("restaurant_id", restaurantId)
        .gte("measured_at", startIso)
        .lt("measured_at", endIso)
        .order("measured_at", { ascending: false });

      if (tempError) throw tempError;

      const logs: HaccpTemperatureLogRow[] = Array.isArray(tempData)
        ? tempData
            .filter(
              (row): row is HaccpTemperatureLogRow =>
                !!row &&
                typeof row.id === "string" &&
                typeof row.restaurant_id === "string" &&
                typeof row.asset_id === "string" &&
                typeof row.measured_at === "string" &&
                typeof row.temperature_c === "number",
            )
            .map((row) => ({
              id: row.id,
              restaurant_id: row.restaurant_id,
              asset_id: row.asset_id,
              measured_at: row.measured_at,
              temperature_c: row.temperature_c,
              method: typeof row.method === "string" ? row.method : null,
              notes: typeof row.notes === "string" ? row.notes : null,
              corrective_action:
                typeof row.corrective_action === "string" ? row.corrective_action : null,
              recorded_by: typeof row.recorded_by === "string" ? row.recorded_by : null,
            }))
        : [];

      const { data: departmentsData, error: departmentsError } = await supabase
        .from("ops_departments")
        .select("id,restaurant_id,name,is_active")
        .eq("restaurant_id", restaurantId)
        .eq("is_active", true)
        .order("name", { ascending: true });

      if (departmentsError) throw departmentsError;

      const nextDepartments = normalizeDepartmentRows(departmentsData);

      const { data: staffData, error: staffError } = await supabase
        .from("staff_people")
        .select("id,restaurant_id,department_id,full_name,phone")
        .eq("restaurant_id", restaurantId)
        .order("full_name", { ascending: true });

      if (staffError) throw staffError;

      const nextStaffPeople = normalizeStaffPeople(staffData);

      let nextDispatches: HaccpDeliveryRow[] = [];
      try {
        const deliveriesResponse = await (
          supabase as unknown as {
            from: (table: string) => {
              select: (columns: string) => {
                eq: (column: string, value: string) => {
                  order: (
                    column: string,
                    options: { ascending: boolean },
                  ) => {
                    limit: (count: number) => Promise<{
                      data: unknown;
                      error: { message?: string } | null;
                    }>;
                  };
                };
              };
            };
          }
        )
          .from("ops_haccp_deliveries")
          .select(
            "id,restaurant_id,department_id,staff_id,phone,status,opened_at,sent_at,submitted_at,dispatch_token_expires_at,meta,created_at,updated_at",
          )
          .eq("restaurant_id", restaurantId)
          .order("created_at", { ascending: false })
          .limit(40);

        if (deliveriesResponse.error) {
          throw new Error(deliveriesResponse.error.message || "Errore caricamento invii HACCP.");
        }

        nextDispatches = normalizeDeliveryRows(deliveriesResponse.data, selectedDate);
      } catch {
        nextDispatches = [];
      }

      const [opening, closing] = await Promise.all([
        loadChecklistBundle("opening"),
        loadChecklistBundle("closing"),
      ]);

      setAssets(nextAssets);
      setLatestLogsMap(latestLogsByAsset(logs));
      setOpeningBundle(opening);
      setClosingBundle(closing);
      setDepartments(nextDepartments);
      setStaffPeople(nextStaffPeople);
      setRecentDispatches(nextDispatches);
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : "Impossibile caricare il modulo HACCP.";
      setPageError(message);
    } finally {
      setLoadingPage(false);
    }
  }, [endIso, loadChecklistBundle, restaurantId, selectedDate, startIso]);

  useEffect(() => {
    void loadPage();
  }, [loadPage]);

  const handleCreateAsset = useCallback(async () => {
    if (!restaurantId) {
      setAssetSaveError("Seleziona un ristorante prima di creare un asset HACCP.");
      setAssetSaveSuccess(null);
      return;
    }

    const cleanLabel = assetDraft.label.trim();
    if (!cleanLabel) {
      setAssetSaveError("Inserisci una sigla o etichetta asset.");
      setAssetSaveSuccess(null);
      return;
    }

    const minTemp = toNumberOrNull(assetDraft.minTempC);
    const maxTemp = toNumberOrNull(assetDraft.maxTempC);

    if (typeof minTemp === "number" && typeof maxTemp === "number" && minTemp > maxTemp) {
      setAssetSaveError("La temperatura minima non può essere maggiore della massima.");
      setAssetSaveSuccess(null);
      return;
    }

    setSavingAsset(true);
    setAssetSaveError(null);
    setAssetSaveSuccess(null);

    try {
      const payload = {
        restaurant_id: restaurantId,
        asset_type: assetDraft.assetType,
        label: cleanLabel,
        location: assetDraft.location.trim() || null,
        serial_number: assetDraft.serialNumber.trim() || null,
        min_temp_c: minTemp,
        max_temp_c: maxTemp,
        is_active: true,
      };

      const { error } = await supabase.from("haccp_assets").insert(payload);
      if (error) throw error;

      setAssetDraft({
        label: "",
        location: "",
        assetType: "fridge",
        minTempC: "",
        maxTempC: "",
        serialNumber: "",
      });
      setAssetSaveSuccess("Asset HACCP creato correttamente.");
      await loadPage();
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : "Impossibile creare l’asset HACCP.";
      setAssetSaveError(message);
      setAssetSaveSuccess(null);
    } finally {
      setSavingAsset(false);
    }
  }, [assetDraft, loadPage, restaurantId]);

  const handleSaveTemperature = useCallback(
    async (asset: HaccpAssetRow) => {
      if (!restaurantId) {
        setTemperatureSaveError("Seleziona un ristorante prima di salvare una temperatura.");
        setTemperatureSaveSuccess(null);
        return;
      }

      const draft = temperatureDrafts[asset.id] ?? {
        temperature: "",
        notes: "",
        correctiveAction: "",
      };

      const tempValue = toNumberOrNull(draft.temperature);
      if (tempValue === null) {
        setTemperatureSaveError(`Inserisci una temperatura valida per ${asset.label}.`);
        setTemperatureSaveSuccess(null);
        return;
      }

      setSavingTemperatureForAssetId(asset.id);
      setTemperatureSaveError(null);
      setTemperatureSaveSuccess(null);

      try {
        const authUser = await supabase.auth.getUser();
        const userId =
          authUser.data?.user && typeof authUser.data.user.id === "string"
            ? authUser.data.user.id
            : null;

        const { error } = await supabase.from("haccp_temperature_logs").insert({
          restaurant_id: restaurantId,
          asset_id: asset.id,
          measured_at: measuredAtForSelectedDate(selectedDate),
          temperature_c: tempValue,
          method: "manual",
          notes: draft.notes.trim() || null,
          corrective_action: draft.correctiveAction.trim() || null,
          recorded_by: userId,
        });

        if (error) throw error;

        setTemperatureDrafts((prev) => ({
          ...prev,
          [asset.id]: {
            temperature: "",
            notes: "",
            correctiveAction: "",
          },
        }));
        setTemperatureSaveSuccess(
          `Temperatura salvata per ${asset.label} nel giorno ${selectedDate}.`,
        );
        await loadPage();
      } catch (error: unknown) {
        const message =
          error instanceof Error ? error.message : "Impossibile salvare la temperatura.";
        setTemperatureSaveError(message);
        setTemperatureSaveSuccess(null);
      } finally {
        setSavingTemperatureForAssetId(null);
      }
    },
    [loadPage, restaurantId, selectedDate, temperatureDrafts],
  );

  const refreshChecklistStatus = useCallback(async (bundle: ChecklistBundle) => {
    if (!bundle.checklist || !bundle.run) return;

    const { data: runItemsData, error: runItemsError } = await supabase
      .from("haccp_checklist_run_items")
      .select("item_id,ok")
      .eq("run_id", bundle.run.id);

    if (runItemsError) throw runItemsError;

    const answeredIds = new Set(
      Array.isArray(runItemsData)
        ? runItemsData
            .filter((row) => row && typeof row.item_id === "string" && typeof row.ok === "boolean")
            .map((row) => row.item_id as string)
        : [],
    );

    const allCompleted =
      bundle.items.length > 0 && bundle.items.every((item) => answeredIds.has(item.id));

    const authUser = await supabase.auth.getUser();
    const userId =
      authUser.data?.user && typeof authUser.data.user.id === "string"
        ? authUser.data.user.id
        : null;

    const { error: updateError } = await supabase
      .from("haccp_checklist_runs")
      .update({
        status: allCompleted ? "completed" : "open",
        completed_at: allCompleted ? new Date().toISOString() : null,
        completed_by: allCompleted ? userId : null,
      })
      .eq("id", bundle.run.id);

    if (updateError) throw updateError;
  }, []);

  const handleChecklistItemUpdate = useCallback(
    async (code: ChecklistCode, item: HaccpChecklistItemRow, okValue: boolean, noteValue: string) => {
      if (!restaurantId) {
        setChecklistError("Seleziona un ristorante prima di operare su HACCP.");
        setChecklistSuccess(null);
        return;
      }

      const sourceBundle = code === "opening" ? openingBundle : closingBundle;
      if (!sourceBundle.checklist) {
        setChecklistError("Checklist non disponibile.");
        setChecklistSuccess(null);
        return;
      }

      if (item.requires_note && !noteValue.trim()) {
        setChecklistError(`Per "${item.label}" è richiesta una nota.`);
        setChecklistSuccess(null);
        return;
      }

      const busyKey = `${code}:${item.id}`;
      setChecklistBusyKey(busyKey);
      setChecklistError(null);
      setChecklistSuccess(null);

      try {
        const run = await ensureChecklistRun(sourceBundle.checklist.id);

        const { error } = await supabase.from("haccp_checklist_run_items").upsert(
          {
            restaurant_id: restaurantId,
            run_id: run.id,
            item_id: item.id,
            ok: okValue,
            note: noteValue.trim() || null,
          },
          {
            onConflict: "run_id,item_id",
          },
        );

        if (error) throw error;

        const refreshedBundle = await loadChecklistBundle(code);
        await refreshChecklistStatus({
          ...refreshedBundle,
          run: refreshedBundle.run ?? run,
        });

        setChecklistSuccess(
          code === "opening" ? "Checklist apertura aggiornata." : "Checklist chiusura aggiornata.",
        );
        await loadPage();
      } catch (error: unknown) {
        const message =
          error instanceof Error ? error.message : "Impossibile aggiornare la checklist.";
        setChecklistError(message);
        setChecklistSuccess(null);
      } finally {
        setChecklistBusyKey(null);
      }
    },
    [
      closingBundle,
      ensureChecklistRun,
      loadChecklistBundle,
      loadPage,
      openingBundle,
      refreshChecklistStatus,
      restaurantId,
    ],
  );

  const handleCreateDispatch = useCallback(async () => {
    if (!restaurantId) {
      setDispatchError("Seleziona un ristorante prima di creare un invio reparto.");
      setDispatchSuccess(null);
      return;
    }

    if (!dispatchDraft.departmentId) {
      setDispatchError("Seleziona il reparto destinatario.");
      setDispatchSuccess(null);
      return;
    }

    if (!dispatchDraft.staffId) {
      setDispatchError("Seleziona la persona incaricata.");
      setDispatchSuccess(null);
      return;
    }

    setDispatchBusy(true);
    setDispatchError(null);
    setDispatchSuccess(null);

    try {
      const selectedStaff = staffPeople.find((staff) => staff.id === dispatchDraft.staffId) ?? null;
      const scopeLabel = normalizeDispatchScopeLabel(dispatchDraft.scope);

      const response = await fetch("/api/admin/haccp/dispatch", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          departmentId: dispatchDraft.departmentId,
          staffId: dispatchDraft.staffId,
          phone: dispatchDraft.phone.trim() || selectedStaff?.phone || null,
          dispatchExpiryHours: 72,
          serviceDate: selectedDate,
          haccpScope: dispatchDraft.scope,
          haccpScopeLabel: scopeLabel,
          notesForDepartment: dispatchDraft.notesForDepartment.trim() || null,
          followupRequested: dispatchDraft.followupRequested,
          overrideRequested: dispatchDraft.overrideRequested,
          checklistCode:
            dispatchDraft.scope === "opening_checklist"
              ? "opening"
              : dispatchDraft.scope === "closing_checklist"
                ? "closing"
                : null,
          checklistRunId:
            dispatchDraft.scope === "opening_checklist"
              ? openingBundle.run?.id ?? null
              : dispatchDraft.scope === "closing_checklist"
                ? closingBundle.run?.id ?? null
                : null,
        }),
      });

      const json = (await response.json().catch(() => null)) as
        | (DispatchApiSuccess & { error?: string; details?: string })
        | null;

      if (!response.ok || !json?.ok) {
        setDispatchError(
          asTrimmedString(json?.error) ||
            asTrimmedString(json?.details) ||
            "Impossibile creare il link HACCP reparto.",
        );
        setDispatchSuccess(null);
        return;
      }

      setLastDispatchResult(json.delivery ?? null);
      setDispatchSuccess("Link HACCP reparto creato correttamente.");
      setDispatchDraft((prev) => ({
        ...prev,
        phone: "",
        notesForDepartment: "",
      }));
      await loadPage();
    } catch (error: unknown) {
      setDispatchError(
        error instanceof Error
          ? error.message
          : "Impossibile creare il link HACCP reparto.",
      );
      setDispatchSuccess(null);
    } finally {
      setDispatchBusy(false);
    }
  }, [
    dispatchDraft,
    loadPage,
    openingBundle.run?.id,
    closingBundle.run?.id,
    restaurantId,
    selectedDate,
    staffPeople,
  ]);

  const openingStatus = deriveChecklistUiStatus(openingBundle);
  const closingStatus = deriveChecklistUiStatus(closingBundle);

  const groupedAssets = useMemo(() => {
    return assets.reduce<Record<string, HaccpAssetRow[]>>((acc, asset) => {
      const key = asset.location?.trim() || "Senza reparto";
      if (!acc[key]) acc[key] = [];
      acc[key].push(asset);
      return acc;
    }, {});
  }, [assets]);

  const loggedAssetCount = useMemo(() => Object.keys(latestLogsMap).length, [latestLogsMap]);

  const outOfRangeAssetCount = useMemo(() => {
    return assets.filter((asset) => {
      const latest = latestLogsMap[asset.id];
      if (!latest) return false;
      if (typeof asset.min_temp_c === "number" && latest.temperature_c < asset.min_temp_c) {
        return true;
      }
      if (typeof asset.max_temp_c === "number" && latest.temperature_c > asset.max_temp_c) {
        return true;
      }
      return false;
    }).length;
  }, [assets, latestLogsMap]);

  const missingTemperatureCount = useMemo(() => {
    return Math.max(assets.length - loggedAssetCount, 0);
  }, [assets.length, loggedAssetCount]);

  const filteredStaffPeople = useMemo(() => {
    if (!dispatchDraft.departmentId) return [];
    return staffPeople.filter((staff) => staff.department_id === dispatchDraft.departmentId);
  }, [dispatchDraft.departmentId, staffPeople]);

  useEffect(() => {
    if (departments.length === 1 && !dispatchDraft.departmentId) {
      setDispatchDraft((prev) => ({
        ...prev,
        departmentId: departments[0]?.id ?? "",
      }));
    }
  }, [departments, dispatchDraft.departmentId]);

  useEffect(() => {
    if (!dispatchDraft.departmentId) return;
    if (!filteredStaffPeople.some((staff) => staff.id === dispatchDraft.staffId)) {
      const onlyStaff = filteredStaffPeople.length === 1 ? filteredStaffPeople[0] : null;
      setDispatchDraft((prev) => ({
        ...prev,
        staffId: onlyStaff?.id ?? "",
        phone: onlyStaff?.phone ?? "",
      }));
    }
  }, [dispatchDraft.departmentId, dispatchDraft.staffId, filteredStaffPeople]);

  const selectedDispatchScopeLabel = useMemo(
    () => normalizeDispatchScopeLabel(dispatchDraft.scope),
    [dispatchDraft.scope],
  );

  const departmentNameById = useMemo(() => {
    return departments.reduce<Record<string, string>>((acc, row) => {
      acc[row.id] = row.name;
      return acc;
    }, {});
  }, [departments]);

  const departmentIdByName = useMemo(() => {
    return departments.reduce<Record<string, string>>((acc, row) => {
      const key = row.name.trim().toLowerCase();
      if (key) acc[key] = row.id;
      return acc;
    }, {});
  }, [departments]);

  const staffNameById = useMemo(() => {
    return staffPeople.reduce<Record<string, string>>((acc, row: StaffPersonRow) => {
      acc[row.id] = row.full_name?.trim() || "Incaricato";
      return acc;
    }, {});
  }, [staffPeople]);

  const latestDispatch = recentDispatches[0] ?? null;

  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_top,rgba(16,185,129,0.10),transparent_28%),radial-gradient(circle_at_right,rgba(56,189,248,0.10),transparent_24%),linear-gradient(to_bottom,#0a0f1c,#090d18,#070b14)] text-white">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8">
        <section className="overflow-hidden rounded-[32px] border border-white/10 bg-white/[0.04] shadow-[0_30px_120px_rgba(0,0,0,0.35)]">
          <div className="relative p-6 sm:p-8 lg:p-10">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(16,185,129,0.16),transparent_24%),radial-gradient(circle_at_bottom_right,rgba(56,189,248,0.14),transparent_24%)]" />

            <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
              <div className="max-w-3xl">
                <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-200">
                  <ShieldCheck className="h-4 w-4" />
                  HACCP V1
                </div>

                <h1 className="mt-4 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
                  Controlli HACCP vivi, reparto per reparto
                </h1>

                <p className="mt-3 max-w-2xl text-sm leading-6 text-white/70 sm:text-base">
                  Qui governi il nucleo operativo HACCP già reale: anagrafica asset, temperature del
                  giorno, checklist apertura e checklist chiusura. Il ponte con inizio/fine servizio
                  è già attivo e legge stato vero del turno selezionato.
                </p>

                <div className="mt-5 flex flex-wrap gap-2">
                  <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-white/75">
                    Reparto-first
                  </span>
                  <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-white/75">
                    Registro del giorno
                  </span>
                  <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-white/75">
                    Base Director-ready
                  </span>
                </div>
              </div>

              <div className="grid min-w-[260px] grid-cols-1 gap-3 sm:grid-cols-3 lg:w-[420px] lg:grid-cols-1">
                <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
                  <div className="text-xs uppercase tracking-wide text-white/45">Data lavoro</div>
                  <div className="mt-3">
                    <label className="sr-only" htmlFor="haccp-date">
                      Data HACCP
                    </label>
                    <div className="flex items-center gap-2 rounded-2xl border border-white/10 bg-slate-950 px-3 py-2">
                      <CalendarDays className="h-4 w-4 text-emerald-300" />
                      <input
                        id="haccp-date"
                        type="date"
                        value={selectedDate}
                        onChange={(e) =>
                          setSelectedDate(isValidISODate(e.target.value) ? e.target.value : getRomeISODate())
                        }
                        className="w-full bg-transparent text-sm text-white outline-none"
                      />
                    </div>
                  </div>
                </div>

                <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
                  <div className="text-xs uppercase tracking-wide text-white/45">Bridge rapido</div>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <Link
                      href={serviceStartHref}
                      className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-medium text-white/80 transition hover:bg-white/10 hover:text-white"
                    >
                      Inizio servizio
                    </Link>
                    <Link
                      href={serviceEndHref}
                      className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-medium text-white/80 transition hover:bg-white/10 hover:text-white"
                    >
                      Fine servizio
                    </Link>
                  </div>
                </div>

                <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
                  <div className="text-xs uppercase tracking-wide text-white/45">Stato</div>
                  <div className="mt-1 text-lg font-semibold text-white">
                    {loadingPage ? "Caricamento..." : "Modulo operativo attivo"}
                  </div>
                  <div className="mt-1 text-sm text-white/60">
                    Assets, temperature, checklist e invii reparto del turno selezionato.
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {pageError ? (
          <section className="rounded-3xl border border-rose-400/20 bg-rose-500/10 p-4 text-sm text-rose-100 shadow-[0_20px_70px_rgba(0,0,0,0.25)]">
            <div className="font-semibold">Errore modulo HACCP</div>
            <div className="mt-1 text-rose-100/85">{pageError}</div>
          </section>
        ) : null}

        <section className="grid grid-cols-1 gap-5 xl:grid-cols-[1.15fr_0.85fr]">
          <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-5 shadow-[0_20px_70px_rgba(0,0,0,0.25)] ring-1 ring-emerald-500/20 backdrop-blur">
            <div className="flex items-start gap-4">
              <div className="rounded-2xl bg-emerald-500/15 p-3 text-emerald-300">
                <Refrigerator className="h-5 w-5" />
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-semibold text-white">Asset HACCP per reparto</h2>
                  <span
                    className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${pillClasses("emerald")}`}
                  >
                    Backbone operativo
                  </span>
                </div>
                <p className="mt-1 text-sm text-white/60">
                  Crea e mantieni le attrezzature reali del locale: reparto, etichetta, tipo e range
                  operativo.
                </p>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
                <label className="text-sm font-semibold text-white">Etichetta asset</label>
                <input
                  value={assetDraft.label}
                  onChange={(e) =>
                    setAssetDraft((prev) => ({
                      ...prev,
                      label: e.target.value,
                    }))
                  }
                  placeholder="Es. FR-01 • Frigo cucina carne"
                  className="mt-3 w-full rounded-2xl border border-white/10 bg-slate-950 px-3 py-3 text-sm text-white outline-none placeholder:text-white/35"
                />
              </div>

              <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
                <label className="text-sm font-semibold text-white">Reparto operativo</label>
                <select
                  value={
                    assetDraft.location && departmentIdByName[assetDraft.location.trim().toLowerCase()]
                      ? departmentIdByName[assetDraft.location.trim().toLowerCase()]
                      : ""
                  }
                  onChange={(e) => {
                    const nextDepartment =
                      departments.find((row) => row.id === e.target.value) ?? null;
                    setAssetDraft((prev) => ({
                      ...prev,
                      location: nextDepartment?.name ?? "",
                    }));
                  }}
                  className="mt-3 w-full rounded-2xl border border-white/10 bg-slate-950 px-3 py-3 text-sm text-white outline-none"
                >
                  <option value="">Senza reparto</option>
                  {departments.map((department) => (
                    <option key={department.id} value={department.id}>
                      {department.name}
                    </option>
                  ))}
                </select>
                <div className="mt-2 text-xs text-white/45">
                  Reparti caricati automaticamente da configurazione operativa.
                </div>
              </div>

              <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
                <label className="text-sm font-semibold text-white">Tipo asset</label>
                <select
                  value={assetDraft.assetType}
                  onChange={(e) =>
                    setAssetDraft((prev) => ({
                      ...prev,
                      assetType: e.target.value as AssetType,
                    }))
                  }
                  className="mt-3 w-full rounded-2xl border border-white/10 bg-slate-950 px-3 py-3 text-sm text-white outline-none"
                >
                  <option value="fridge">Frigo</option>
                  <option value="freezer">Freezer</option>
                  <option value="blast_chiller">Abbattitore</option>
                  <option value="hot_holding">Mantenimento caldo</option>
                  <option value="other">Altro</option>
                </select>
              </div>

              <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
                <label className="text-sm font-semibold text-white">Temperatura minima</label>
                <input
                  value={assetDraft.minTempC}
                  onChange={(e) =>
                    setAssetDraft((prev) => ({
                      ...prev,
                      minTempC: e.target.value,
                    }))
                  }
                  placeholder="Es. 0"
                  className="mt-3 w-full rounded-2xl border border-white/10 bg-slate-950 px-3 py-3 text-sm text-white outline-none placeholder:text-white/35"
                />
              </div>

              <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
                <label className="text-sm font-semibold text-white">Temperatura massima</label>
                <input
                  value={assetDraft.maxTempC}
                  onChange={(e) =>
                    setAssetDraft((prev) => ({
                      ...prev,
                      maxTempC: e.target.value,
                    }))
                  }
                  placeholder="Es. 4"
                  className="mt-3 w-full rounded-2xl border border-white/10 bg-slate-950 px-3 py-3 text-sm text-white outline-none placeholder:text-white/35"
                />
              </div>

              <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
                <label className="text-sm font-semibold text-white">Seriale (facoltativo)</label>
                <input
                  value={assetDraft.serialNumber}
                  onChange={(e) =>
                    setAssetDraft((prev) => ({
                      ...prev,
                      serialNumber: e.target.value,
                    }))
                  }
                  placeholder="Numero seriale o codice interno"
                  className="mt-3 w-full rounded-2xl border border-white/10 bg-slate-950 px-3 py-3 text-sm text-white outline-none placeholder:text-white/35"
                />
              </div>
            </div>

            {assetSaveError ? (
              <div className="mt-4 rounded-2xl border border-rose-400/20 bg-rose-500/10 p-4 text-sm text-rose-100">
                {assetSaveError}
              </div>
            ) : null}

            {assetSaveSuccess ? (
              <div className="mt-4 rounded-2xl border border-emerald-400/20 bg-emerald-500/10 p-4 text-sm text-emerald-100">
                {assetSaveSuccess}
              </div>
            ) : null}

            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => void handleCreateAsset()}
                disabled={savingAsset || !restaurantId}
                className="inline-flex items-center gap-2 rounded-2xl bg-emerald-500 px-4 py-3 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Plus className="h-4 w-4" />
                {savingAsset ? "Salvataggio in corso..." : "Aggiungi asset HACCP"}
              </button>

              <div className="text-xs text-white/50">
                Un asset reale per reparto rende leggibile il registro temperature del mese.
              </div>
            </div>
          </section>

          <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-5 shadow-[0_20px_70px_rgba(0,0,0,0.25)] ring-1 ring-sky-500/20 backdrop-blur">
            <div className="flex items-start gap-4">
              <div className="rounded-2xl bg-sky-500/15 p-3 text-sky-300">
                <ClipboardCheck className="h-5 w-5" />
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-semibold text-white">Stato rapido del giorno</h2>
                  <span
                    className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${pillClasses("sky")}`}
                  >
                    Lettura veloce
                  </span>
                </div>
                <p className="mt-1 text-sm text-white/60">
                  Colpo d’occhio immediato su asset attivi, checklist del giorno e invii reparto.
                </p>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-3">
              <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
                <div className="text-xs text-white/50">Asset attivi</div>
                <div className="mt-1 text-lg font-semibold text-white">{assets.length}</div>
              </div>

              <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
                <div className="text-xs text-white/50">Temperature registrate oggi</div>
                <div className="mt-1 text-lg font-semibold text-white">{loggedAssetCount}</div>
              </div>

              <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
                <div className="text-xs text-white/50">Asset senza temperatura oggi</div>
                <div className="mt-1 text-lg font-semibold text-white">{missingTemperatureCount}</div>
              </div>

              <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
                <div className="text-xs text-white/50">Asset fuori range</div>
                <div className="mt-1 text-lg font-semibold text-white">{outOfRangeAssetCount}</div>
              </div>

              <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
                <div className="text-xs text-white/50">Checklist apertura</div>
                <div className="mt-2">
                  <span
                    className={`rounded-full border px-2.5 py-1 text-xs font-medium ${pillClasses(openingStatus.tone)}`}
                  >
                    {openingStatus.label}
                  </span>
                </div>
              </div>

              <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
                <div className="text-xs text-white/50">Checklist chiusura</div>
                <div className="mt-2">
                  <span
                    className={`rounded-full border px-2.5 py-1 text-xs font-medium ${pillClasses(closingStatus.tone)}`}
                  >
                    {closingStatus.label}
                  </span>
                </div>
              </div>

              <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
                <div className="text-xs text-white/50">Invii reparto oggi</div>
                <div className="mt-1 text-lg font-semibold text-white">{recentDispatches.length}</div>
              </div>

              <div className="rounded-2xl border border-emerald-400/15 bg-emerald-500/5 p-4 text-sm leading-6 text-emerald-100/90">
                Questa pagina oggi governa il blocco HACCP già vivo e ora aggancia anche il ramo
                reparto-first: invio link, apertura e compilazione del reparto sul giorno selezionato.
              </div>
            </div>
          </section>
        </section>

        <section className="grid grid-cols-1 gap-5 xl:grid-cols-[1.1fr_0.9fr]">
          <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-5 shadow-[0_20px_70px_rgba(0,0,0,0.25)] ring-1 ring-emerald-500/20 backdrop-blur">
            <div className="flex items-start gap-4">
              <div className="rounded-2xl bg-emerald-500/15 p-3 text-emerald-300">
                <Send className="h-5 w-5" />
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-semibold text-white">Invio controllo reparto</h2>
                  <span
                    className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${pillClasses("emerald")}`}
                  >
                    Reparto-first
                  </span>
                </div>
                <p className="mt-1 text-sm text-white/60">
                  Crea un link HACCP operativo per il reparto selezionato, sul giorno di lavoro
                  attuale.
                </p>
              </div>
            </div>

            {dispatchError ? (
              <div className="mt-4 rounded-2xl border border-rose-400/20 bg-rose-500/10 p-4 text-sm text-rose-100">
                {dispatchError}
              </div>
            ) : null}

            {dispatchSuccess ? (
              <div className="mt-4 rounded-2xl border border-emerald-400/20 bg-emerald-500/10 p-4 text-sm text-emerald-100">
                {dispatchSuccess}
              </div>
            ) : null}

            <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
                <label className="text-sm font-semibold text-white">Reparto destinatario</label>
                <select
                  value={dispatchDraft.departmentId}
                  onChange={(e) =>
                    setDispatchDraft((prev) => ({
                      ...prev,
                      departmentId: e.target.value,
                    }))
                  }
                  className="mt-3 w-full rounded-2xl border border-white/10 bg-slate-950 px-3 py-3 text-sm text-white outline-none"
                >
                  <option value="">Seleziona reparto</option>
                  {departments.map((department) => (
                    <option key={department.id} value={department.id}>
                      {department.name}
                    </option>
                  ))}
                </select>
                <div className="mt-2 text-xs text-white/45">
                  Reparti letti automaticamente dalla configurazione operativa.
                </div>
              </div>

              <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
                <label className="text-sm font-semibold text-white">Persona incaricata</label>
                <select
                  value={dispatchDraft.staffId}
                  onChange={(e) => {
                    const nextStaffId = e.target.value;
                    const nextStaff = filteredStaffPeople.find((row) => row.id === nextStaffId) ?? null;
                    setDispatchDraft((prev) => ({
                      ...prev,
                      staffId: nextStaffId,
                      phone: nextStaff?.phone ?? "",
                    }));
                  }}
                  className="mt-3 w-full rounded-2xl border border-white/10 bg-slate-950 px-3 py-3 text-sm text-white outline-none"
                >
                  <option value="">
                    {dispatchDraft.departmentId ? "Seleziona persona" : "Prima scegli il reparto"}
                  </option>
                  {filteredStaffPeople.map((staff) => (
                    <option key={staff.id} value={staff.id}>
                      {staff.full_name?.trim() || "Persona reparto"}
                    </option>
                  ))}
                </select>
                <div className="mt-2 text-xs text-white/45">
                  Il personale viene filtrato in automatico sul reparto scelto.
                </div>
              </div>

              <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
                <label className="text-sm font-semibold text-white">Tipo controllo</label>
                <select
                  value={dispatchDraft.scope}
                  onChange={(e) =>
                    setDispatchDraft((prev) => ({
                      ...prev,
                      scope: e.target.value as HaccpDispatchScope,
                    }))
                  }
                  className="mt-3 w-full rounded-2xl border border-white/10 bg-slate-950 px-3 py-3 text-sm text-white outline-none"
                >
                  <option value="generic">Controllo HACCP</option>
                  <option value="opening_checklist">Checklist apertura</option>
                  <option value="closing_checklist">Checklist chiusura</option>
                  <option value="temperature_check">Controllo temperature</option>
                </select>
              </div>

              <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
                <label className="text-sm font-semibold text-white">Telefono (facoltativo)</label>
                <input
                  value={dispatchDraft.phone}
                  onChange={(e) =>
                    setDispatchDraft((prev) => ({
                      ...prev,
                      phone: e.target.value,
                    }))
                  }
                  placeholder="Usa il numero della persona o inseriscine uno"
                  className="mt-3 w-full rounded-2xl border border-white/10 bg-slate-950 px-3 py-3 text-sm text-white outline-none placeholder:text-white/35"
                />
              </div>
            </div>

            <div className="mt-4 rounded-2xl border border-white/10 bg-black/20 p-4">
              <label className="text-sm font-semibold text-white">Messaggio operativo per il reparto</label>
              <textarea
                value={dispatchDraft.notesForDepartment}
                onChange={(e) =>
                  setDispatchDraft((prev) => ({
                    ...prev,
                    notesForDepartment: e.target.value,
                  }))
                }
                placeholder="Es. Compilare prima dell'inizio servizio e segnalare subito eventuali anomalie."
                className="mt-3 min-h-[110px] w-full rounded-2xl border border-white/10 bg-slate-950 px-3 py-3 text-sm text-white outline-none placeholder:text-white/35"
              />
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
              <label className="flex items-start gap-3 rounded-2xl border border-white/10 bg-black/20 p-4">
                <input
                  type="checkbox"
                  checked={dispatchDraft.followupRequested}
                  onChange={(e) =>
                    setDispatchDraft((prev) => ({
                      ...prev,
                      followupRequested: e.target.checked,
                    }))
                  }
                  className="mt-1 h-4 w-4 rounded border-white/20 bg-slate-950 text-emerald-400"
                />
                <div>
                  <div className="text-sm font-semibold text-white">Follow-up atteso</div>
                  <div className="mt-1 text-xs text-white/55">
                    Usa questa opzione se il controllo può richiedere una ripresa o verifica successiva.
                  </div>
                </div>
              </label>

              <label className="flex items-start gap-3 rounded-2xl border border-white/10 bg-black/20 p-4">
                <input
                  type="checkbox"
                  checked={dispatchDraft.overrideRequested}
                  onChange={(e) =>
                    setDispatchDraft((prev) => ({
                      ...prev,
                      overrideRequested: e.target.checked,
                    }))
                  }
                  className="mt-1 h-4 w-4 rounded border-white/20 bg-slate-950 text-emerald-400"
                />
                <div>
                  <div className="text-sm font-semibold text-white">Presa in carico responsabile</div>
                  <div className="mt-1 text-xs text-white/55">
                    Attiva se vuoi forzare una risposta più esplicita su eventuale escalation responsabile.
                  </div>
                </div>
              </label>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-white/50">
                Scope selezionato: <span className="font-medium text-white/80">{selectedDispatchScopeLabel}</span>
              </div>

              <button
                type="button"
                onClick={() => void handleCreateDispatch()}
                disabled={dispatchBusy || !restaurantId}
                className="inline-flex items-center gap-2 rounded-2xl bg-emerald-500 px-4 py-3 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Send className="h-4 w-4" />
                {dispatchBusy ? "Creazione link..." : "Crea link reparto HACCP"}
              </button>
            </div>

            {lastDispatchResult?.dispatch_url ? (
              <div className="mt-5 rounded-2xl border border-cyan-400/20 bg-cyan-500/10 p-4">
                <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-cyan-100">
                  <Link2 className="h-4 w-4" />
                  Ultimo link creato in questa sessione
                </div>
                <div className="mt-2 break-all text-sm text-cyan-50/90">
                  {lastDispatchResult.dispatch_url}
                </div>
                <div className="mt-2 text-xs text-cyan-50/75">
                  Scadenza: {fmtDateTime(lastDispatchResult.dispatch_token_expires_at ?? null)}
                </div>
              </div>
            ) : null}
          </section>

          <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-5 shadow-[0_20px_70px_rgba(0,0,0,0.25)] ring-1 ring-sky-500/20 backdrop-blur">
            <div className="flex items-start gap-4">
              <div className="rounded-2xl bg-sky-500/15 p-3 text-sky-300">
                <Clock3 className="h-5 w-5" />
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-semibold text-white">Ultimi invii reparto del giorno</h2>
                  <span
                    className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${pillClasses("sky")}`}
                  >
                    Stato invio
                  </span>
                </div>
                <p className="mt-1 text-sm text-white/60">
                  Lettura rapida di invio, apertura e compilazione sui link HACCP del giorno selezionato.
                </p>
              </div>
            </div>

            <div className="mt-5 space-y-3">
              {recentDispatches.length === 0 ? (
                <div className="rounded-2xl border border-white/10 bg-black/20 p-4 text-sm text-white/70">
                  Nessun link reparto HACCP trovato per il giorno selezionato.
                </div>
              ) : (
                recentDispatches.map((delivery) => {
                  const scopeLabel = getDispatchScopeLabel(delivery.meta) || "Controllo HACCP";
                  const dispatchUrl = getDispatchUrl(delivery.meta);
                  const departmentName = departmentNameById[delivery.department_id] || "Reparto";
                  const staffName =
                    (delivery.staff_id ? staffNameById[delivery.staff_id] : null) || "Incaricato";
                  const statusLabel = haccpDeliveryStatusLabel(delivery.status);

                  return (
                    <div
                      key={delivery.id}
                      className="rounded-2xl border border-white/10 bg-black/20 p-4"
                    >
                      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <div className="text-sm font-semibold text-white">{scopeLabel}</div>
                            <span
                              className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${
                                delivery.status === "submitted"
                                  ? pillClasses("emerald")
                                  : delivery.status === "opened"
                                    ? pillClasses("sky")
                                    : pillClasses("slate")
                              }`}
                            >
                              {statusLabel}
                            </span>
                          </div>

                          <div className="mt-2 flex flex-wrap gap-3 text-xs text-white/55">
                            <span className="inline-flex items-center gap-1">
                              <Building2 className="h-3.5 w-3.5" />
                              {departmentName}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <User className="h-3.5 w-3.5" />
                              {staffName}
                            </span>
                          </div>

                          <div className="mt-3 grid grid-cols-1 gap-2 text-xs text-white/60 sm:grid-cols-2">
                            <div>Inviato: {fmtDateTime(delivery.sent_at)}</div>
                            <div>Prima apertura: {fmtDateTime(delivery.opened_at)}</div>
                            <div>Compilato: {fmtDateTime(delivery.submitted_at)}</div>
                            <div>Scadenza: {fmtDateTime(delivery.dispatch_token_expires_at)}</div>
                          </div>
                        </div>

                        {dispatchUrl ? (
                          <a
                            href={dispatchUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm font-medium text-white/80 transition hover:bg-white/10 hover:text-white"
                          >
                            <Link2 className="h-4 w-4" />
                            Apri link reparto
                          </a>
                        ) : null}
                      </div>
                    </div>
                  );
                })
              )}

              {latestDispatch ? (
                <div className="rounded-2xl border border-emerald-400/15 bg-emerald-500/5 p-4 text-sm text-emerald-100/90">
                  Ultimo stato vivo del giorno:{" "}
                  <span className="font-semibold">{haccpDeliveryStatusLabel(latestDispatch.status)}</span>
                  {" · "}
                  {departmentNameById[latestDispatch.department_id] || "Reparto"}
                </div>
              ) : null}
            </div>
          </section>
        </section>

        <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-5 shadow-[0_20px_70px_rgba(0,0,0,0.25)] ring-1 ring-sky-500/20 backdrop-blur">
          <div className="flex items-start gap-4">
            <div className="rounded-2xl bg-sky-500/15 p-3 text-sky-300">
              <Thermometer className="h-5 w-5" />
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-semibold text-white">Temperature giornaliere</h2>
                <span
                  className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${pillClasses("sky")}`}
                >
                  Registro del giorno
                </span>
              </div>
              <p className="mt-1 text-sm text-white/60">
                Inserisci il controllo del giorno per ogni asset attivo. La registrazione viene ora
                salvata sul giorno selezionato, non solo sull’istante corrente.
              </p>
            </div>
          </div>

          {temperatureSaveError ? (
            <div className="mt-4 rounded-2xl border border-rose-400/20 bg-rose-500/10 p-4 text-sm text-rose-100">
              {temperatureSaveError}
            </div>
          ) : null}

          {temperatureSaveSuccess ? (
            <div className="mt-4 rounded-2xl border border-emerald-400/20 bg-emerald-500/10 p-4 text-sm text-emerald-100">
              {temperatureSaveSuccess}
            </div>
          ) : null}

          <div className="mt-5 space-y-5">
            {loadingPage ? (
              <div className="rounded-2xl border border-white/10 bg-black/20 p-4 text-sm text-white/70">
                Caricamento assets e temperature...
              </div>
            ) : assets.length === 0 ? (
              <div className="rounded-2xl border border-white/10 bg-black/20 p-4 text-sm text-white/70">
                Nessun asset HACCP attivo. Crea almeno un frigo/freezer o altra attrezzatura dal
                blocco qui sopra.
              </div>
            ) : (
              Object.entries(groupedAssets).map(([groupName, groupAssets]) => (
                <section key={groupName} className="rounded-3xl border border-white/10 bg-black/20 p-4">
                  <div className="mb-4 flex items-center gap-2">
                    <span
                      className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${pillClasses("slate")}`}
                    >
                      {groupName}
                    </span>
                    <span className="text-xs text-white/50">{groupAssets.length} asset</span>
                  </div>

                  <div className="space-y-4">
                    {groupAssets.map((asset) => {
                      const latest = latestLogsMap[asset.id] ?? null;
                      const draft = temperatureDrafts[asset.id] ?? {
                        temperature: "",
                        notes: "",
                        correctiveAction: "",
                      };

                      const outOfRange =
                        latest &&
                        ((typeof asset.min_temp_c === "number" &&
                          latest.temperature_c < asset.min_temp_c) ||
                          (typeof asset.max_temp_c === "number" &&
                            latest.temperature_c > asset.max_temp_c));

                      const statusTone = !latest ? "slate" : outOfRange ? "rose" : "emerald";
                      const statusLabel = !latest
                        ? "Non registrata"
                        : outOfRange
                          ? "Fuori range"
                          : "Registrata";

                      return (
                        <div key={asset.id} className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                          <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <div className="text-sm font-semibold text-white">{asset.label}</div>
                                <span
                                  className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${pillClasses(statusTone)}`}
                                >
                                  {statusLabel}
                                </span>
                                <span
                                  className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${pillClasses("slate")}`}
                                >
                                  {assetTypeLabel(asset.asset_type)}
                                </span>
                              </div>

                              <div className="mt-2 text-sm text-white/65">
                                {asset.location?.trim() || "Senza reparto definito"}
                              </div>

                              <div className="mt-2 flex flex-wrap gap-2 text-xs text-white/50">
                                {typeof asset.min_temp_c === "number" ? <span>Min: {asset.min_temp_c}°C</span> : null}
                                {typeof asset.max_temp_c === "number" ? <span>Max: {asset.max_temp_c}°C</span> : null}
                                {asset.serial_number ? <span>SN: {asset.serial_number}</span> : null}
                              </div>

                              {latest ? (
                                <div className="mt-3 rounded-2xl border border-white/10 bg-black/20 p-3 text-sm text-white/75">
                                  <div>
                                    Ultima temperatura:{" "}
                                    <span className="font-semibold text-white">
                                      {latest.temperature_c}°C
                                    </span>
                                  </div>
                                  {latest.notes ? (
                                    <div className="mt-1 text-white/60">Note: {latest.notes}</div>
                                  ) : null}
                                  {latest.corrective_action ? (
                                    <div className="mt-1 text-white/60">
                                      Azione correttiva: {latest.corrective_action}
                                    </div>
                                  ) : null}
                                </div>
                              ) : null}
                            </div>

                            <div className="w-full max-w-xl space-y-3">
                              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                                <div className="md:col-span-1">
                                  <label className="text-xs font-semibold uppercase tracking-wide text-white/45">
                                    Temperatura
                                  </label>
                                  <input
                                    value={draft.temperature}
                                    onChange={(e) =>
                                      setTemperatureDrafts((prev) => ({
                                        ...prev,
                                        [asset.id]: {
                                          ...draft,
                                          temperature: e.target.value,
                                        },
                                      }))
                                    }
                                    placeholder="Es. 3.2"
                                    className="mt-2 w-full rounded-2xl border border-white/10 bg-slate-950 px-3 py-3 text-sm text-white outline-none placeholder:text-white/35"
                                  />
                                </div>

                                <div className="md:col-span-2">
                                  <label className="text-xs font-semibold uppercase tracking-wide text-white/45">
                                    Note
                                  </label>
                                  <input
                                    value={draft.notes}
                                    onChange={(e) =>
                                      setTemperatureDrafts((prev) => ({
                                        ...prev,
                                        [asset.id]: {
                                          ...draft,
                                          notes: e.target.value,
                                        },
                                      }))
                                    }
                                    placeholder="Es. controllo visivo ok, porta richiusa, valore stabile..."
                                    className="mt-2 w-full rounded-2xl border border-white/10 bg-slate-950 px-3 py-3 text-sm text-white outline-none placeholder:text-white/35"
                                  />
                                </div>
                              </div>

                              <div>
                                <label className="text-xs font-semibold uppercase tracking-wide text-white/45">
                                  Azione correttiva
                                </label>
                                <input
                                  value={draft.correctiveAction}
                                  onChange={(e) =>
                                    setTemperatureDrafts((prev) => ({
                                      ...prev,
                                      [asset.id]: {
                                        ...draft,
                                        correctiveAction: e.target.value,
                                      },
                                    }))
                                  }
                                  placeholder="Es. controllo guarnizione, trasferito prodotto, chiamato tecnico..."
                                  className="mt-2 w-full rounded-2xl border border-white/10 bg-slate-950 px-3 py-3 text-sm text-white outline-none placeholder:text-white/35"
                                />
                              </div>

                              <div className="flex flex-wrap items-center gap-3">
                                <button
                                  type="button"
                                  onClick={() => void handleSaveTemperature(asset)}
                                  disabled={savingTemperatureForAssetId === asset.id || !restaurantId}
                                  className="inline-flex items-center gap-2 rounded-2xl bg-sky-500 px-4 py-3 text-sm font-semibold text-slate-950 transition hover:bg-sky-400 disabled:cursor-not-allowed disabled:opacity-60"
                                >
                                  <Save className="h-4 w-4" />
                                  {savingTemperatureForAssetId === asset.id
                                    ? "Salvataggio..."
                                    : `Salva temperatura del ${selectedDate}`}
                                </button>

                                {!latest ? (
                                  <div className="text-xs text-white/50">
                                    Nessuna registrazione trovata per il giorno selezionato.
                                  </div>
                                ) : null}
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              ))
            )}
          </div>
        </section>

        <section className="grid grid-cols-1 gap-5 xl:grid-cols-2">
          {[
            {
              code: "opening" as ChecklistCode,
              title: "Checklist apertura",
              subtitle:
                "Controlli iniziali prima del servizio: apertura, ordine e prontezza operativa.",
              bundle: openingBundle,
              tone: "emerald" as const,
            },
            {
              code: "closing" as ChecklistCode,
              title: "Checklist chiusura",
              subtitle:
                "Controlli finali del turno: chiusura, sicurezza e base pulita per domani.",
              bundle: closingBundle,
              tone: "violet" as const,
            },
          ].map((section) => {
            const uiStatus = deriveChecklistUiStatus(section.bundle);

            return (
              <section
                key={section.code}
                className="rounded-3xl border border-white/10 bg-white/[0.03] p-5 shadow-[0_20px_70px_rgba(0,0,0,0.25)] ring-1 ring-white/10 backdrop-blur"
              >
                <div className="flex items-start gap-4">
                  <div
                    className={`rounded-2xl p-3 ${
                      section.tone === "emerald"
                        ? "bg-emerald-500/15 text-emerald-300"
                        : "bg-violet-500/15 text-violet-300"
                    }`}
                  >
                    <ClipboardCheck className="h-5 w-5" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base font-semibold text-white">{section.title}</h2>
                      <span
                        className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${pillClasses(uiStatus.tone)}`}
                      >
                        {uiStatus.label}
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-white/60">{section.subtitle}</p>
                  </div>
                </div>

                {checklistError ? (
                  <div className="mt-4 rounded-2xl border border-rose-400/20 bg-rose-500/10 p-4 text-sm text-rose-100">
                    {checklistError}
                  </div>
                ) : null}

                {checklistSuccess ? (
                  <div className="mt-4 rounded-2xl border border-emerald-400/20 bg-emerald-500/10 p-4 text-sm text-emerald-100">
                    {checklistSuccess}
                  </div>
                ) : null}

                <div className="mt-5 space-y-3">
                  {!section.bundle.checklist ? (
                    <div className="rounded-2xl border border-white/10 bg-black/20 p-4 text-sm text-white/70">
                      Checklist non trovata per questo ristorante. Verifica seed o configurazione HACCP.
                    </div>
                  ) : section.bundle.items.length === 0 ? (
                    <div className="rounded-2xl border border-white/10 bg-black/20 p-4 text-sm text-white/70">
                      Nessun item presente nella checklist {section.bundle.checklist.title}.
                    </div>
                  ) : (
                    section.bundle.items.map((item) => {
                      const runItem = section.bundle.runItemsByItemId[item.id];
                      const currentOk = typeof runItem?.ok === "boolean" ? runItem.ok : null;
                      const currentNote = typeof runItem?.note === "string" ? runItem.note : "";

                      const localDraftKey = `${section.code}:${item.id}`;
                      const localDraft = checklistNoteDrafts[localDraftKey] ?? currentNote;

                      return (
                        <div key={item.id} className="rounded-2xl border border-white/10 bg-black/20 p-4">
                          <div className="flex flex-wrap items-start gap-3">
                            <div className="mt-0.5">
                              {currentOk === true ? (
                                <CheckCircle2 className="h-5 w-5 text-emerald-300" />
                              ) : currentOk === false ? (
                                <AlertTriangle className="h-5 w-5 text-rose-300" />
                              ) : (
                                <ClipboardCheck className="h-5 w-5 text-white/45" />
                              )}
                            </div>

                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <div className="text-sm font-medium text-white">{item.label}</div>
                                {item.is_critical ? (
                                  <span
                                    className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${pillClasses("rose")}`}
                                  >
                                    Critico
                                  </span>
                                ) : null}
                                {item.requires_note ? (
                                  <span
                                    className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${pillClasses("amber")}`}
                                  >
                                    Nota richiesta
                                  </span>
                                ) : null}
                              </div>

                              <div className="mt-3 grid grid-cols-1 gap-3">
                                <div className="flex flex-wrap gap-2">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void handleChecklistItemUpdate(section.code, item, true, localDraft)
                                    }
                                    disabled={checklistBusyKey === `${section.code}:${item.id}`}
                                    className="inline-flex items-center gap-2 rounded-xl border border-emerald-400/20 bg-emerald-500/10 px-3 py-2 text-xs font-medium text-emerald-100 transition hover:bg-emerald-500/15 disabled:cursor-not-allowed disabled:opacity-60"
                                  >
                                    Segna OK
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() =>
                                      void handleChecklistItemUpdate(section.code, item, false, localDraft)
                                    }
                                    disabled={checklistBusyKey === `${section.code}:${item.id}`}
                                    className="inline-flex items-center gap-2 rounded-xl border border-rose-400/20 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-100 transition hover:bg-rose-500/15 disabled:cursor-not-allowed disabled:opacity-60"
                                  >
                                    Segna KO
                                  </button>
                                </div>

                                <textarea
                                  value={localDraft}
                                  onChange={(e) =>
                                    setChecklistNoteDrafts((prev) => ({
                                      ...prev,
                                      [localDraftKey]: e.target.value,
                                    }))
                                  }
                                  placeholder={
                                    item.requires_note
                                      ? "Nota obbligatoria per questo controllo..."
                                      : "Nota facoltativa..."
                                  }
                                  className="min-h-[92px] w-full rounded-2xl border border-white/10 bg-slate-950 px-3 py-3 text-sm text-white outline-none placeholder:text-white/35"
                                />
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </section>
            );
          })}
        </section>

        <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-5 shadow-[0_20px_70px_rgba(0,0,0,0.25)] backdrop-blur">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <ShieldCheck className="h-4 w-4 text-emerald-300" />
                Bridge operativo con inizio / fine servizio
              </div>
              <div className="mt-1 max-w-3xl text-sm text-white/65">
                I box HACCP di inizio e fine servizio leggono già dati veri del giorno selezionato:
                checklist apertura, checklist chiusura, temperature registrate, fuori range e azioni
                correttive.
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <Link
                href={serviceStartHref}
                className="inline-flex items-center gap-2 rounded-2xl border border-emerald-400/20 bg-emerald-500/10 px-4 py-3 text-sm font-semibold text-emerald-100 transition hover:bg-emerald-500/15"
              >
                Vai a Inizio servizio
                <ArrowRight className="h-4 w-4" />
              </Link>

              <Link
                href={serviceEndHref}
                className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm font-medium text-white/80 transition hover:bg-white/10 hover:text-white"
              >
                Vai a Fine servizio
              </Link>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}