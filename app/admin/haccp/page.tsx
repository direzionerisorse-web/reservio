 "use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import { useRestaurantStore } from "@/lib/store";
import {
  ShieldCheck,
  Refrigerator,
  ClipboardCheck,
  AlertTriangle,
  CheckCircle2,
  Plus,
  CalendarDays,
  Printer,
  Send,
  ListChecks,
  CheckSquare,
} from "lucide-react";
import HaccpDispatchCard, {
  type DispatchApiSuccess,
  type HaccpDispatchDraft,
  type HaccpDispatchScope,
  type HaccpChecklistRunRow,
  type OpsDepartmentRow,
  type StaffPersonRow,
} from "./_components/HaccpDispatchCard";
import HaccpRecentDispatchesCard from "./_components/HaccpRecentDispatchesCard";
import HaccpDailyStatusCard from "./_components/HaccpDailyStatusCard";
import HaccpTemperatureDepartmentGroup from "./_components/HaccpTemperatureDepartmentGroup";
import HaccpTemperatureSectionHeader from "./_components/HaccpTemperatureSectionHeader";
import HaccpTemperatureGroupSummary from "./_components/HaccpTemperatureGroupSummary";
import HaccpServiceBridgeCard from "./_components/HaccpServiceBridgeCard";

type AssetType = "fridge" | "freezer" | "blast_chiller" | "hot_holding" | "other";
type ChecklistCode = "opening" | "closing";
type ChecklistRunStatus = "open" | "completed" | "cancelled";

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

type TemperatureGroupView = {
  groupName: string;
  groupAssets: HaccpAssetRow[];
  loggedCount: number;
  missingCount: number;
  outOfRangeCount: number;
};

type WizardStepKey =
  | "day-status"
  | "temperatures"
  | "opening"
  | "closing"
  | "dispatch"
  | "responses"
  | "final-check";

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

function pillClasses(tone: "slate" | "amber" | "emerald" | "rose" | "sky" | "violet") {
  switch (tone) {
    case "amber":
      return "border-amber-400/20 bg-amber-500/15 text-amber-200";
    case "emerald":
      return "border-emerald-400/20 bg-emerald-500/15 text-emerald-200";
    case "rose":
      return "border-rose-400/20 bg-rose-500/15 text-rose-200";
    case "sky":
      return "border-sky-400/20 bg-sky-500/15 text-sky-200";
    case "violet":
      return "border-violet-400/20 bg-violet-500/15 text-violet-200";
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

function getDispatchServiceDate(meta: Record<string, unknown>) {
  const dispatch = isPlainObject(meta.dispatch) ? meta.dispatch : null;
  return asTrimmedString(dispatch?.service_date);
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

function isAssetTemperatureOutOfRange(
  asset: HaccpAssetRow,
  latest: HaccpTemperatureLogRow | undefined,
) {
  if (!latest) return false;
  if (typeof asset.min_temp_c === "number" && latest.temperature_c < asset.min_temp_c) {
    return true;
  }
  if (typeof asset.max_temp_c === "number" && latest.temperature_c > asset.max_temp_c) {
    return true;
  }
  return false;
}

function getStepTone(stepKey: WizardStepKey) {
  switch (stepKey) {
    case "day-status":
      return "emerald";
    case "temperatures":
      return "sky";
    case "opening":
      return "emerald";
    case "closing":
      return "amber";
    case "dispatch":
      return "sky";
    case "responses":
      return "sky";
    case "final-check":
      return "emerald";
    default:
      return "slate";
  }
}

type DispatchStructuredSection = {
  title: string;
  values: string[];
};

type DispatchStructuredResponse = {
  summary: string | null;
  sections: DispatchStructuredSection[];
};

function collectStructuredStrings(value: unknown): string[] {
  if (typeof value === "string") {
    const clean = value.trim();
    return clean ? [clean] : [];
  }

  if (typeof value === "number" || typeof value === "boolean") {
    return [String(value)];
  }

  if (Array.isArray(value)) {
    return value.flatMap((entry) => collectStructuredStrings(entry));
  }

  if (isPlainObject(value)) {
    return Object.values(value).flatMap((entry) => collectStructuredStrings(entry));
  }

  return [];
}

function extractResponseBucket(meta: Record<string, unknown>) {
  const directCandidates = [
    meta.response,
    meta.responses,
    meta.submission,
    meta.submitted_payload,
    meta.payload,
    meta.answers,
    meta.form,
    meta.report,
  ];

  for (const candidate of directCandidates) {
    if (isPlainObject(candidate)) return candidate;
  }

  const dispatch = isPlainObject(meta.dispatch) ? meta.dispatch : null;
  const nestedCandidates = [
    dispatch?.response,
    dispatch?.responses,
    dispatch?.submission,
    dispatch?.submitted_payload,
    dispatch?.payload,
    dispatch?.answers,
    dispatch?.form,
    dispatch?.report,
  ];

  for (const candidate of nestedCandidates) {
    if (isPlainObject(candidate)) return candidate;
  }

  return null;
}

function buildDispatchStructuredResponse(meta: Record<string, unknown>): DispatchStructuredResponse | null {
  const bucket = extractResponseBucket(meta);
  if (!bucket) return null;

  const titleMap: Array<[string, string]> = [
    ["temperatures", "Temperature reparto"],
    ["temperature_checks", "Temperature reparto"],
    ["temperature", "Temperature reparto"],
    ["cleaning", "Pulizie e sanificazioni"],
    ["sanifications", "Pulizie e sanificazioni"],
    ["sanitization", "Pulizie e sanificazioni"],
    ["contaminations", "Contaminazioni"],
    ["contamination", "Contaminazioni"],
    ["labelling", "Etichettatura"],
    ["labeling", "Etichettatura"],
    ["labels", "Etichettatura"],
    ["storage", "Conservazione"],
    ["preservation", "Conservazione"],
    ["corrective_actions", "Note correttive"],
    ["corrective_action", "Note correttive"],
    ["notes", "Note reparto"],
    ["summary", "Riepilogo reparto"],
    ["final_summary", "Riepilogo reparto"],
    ["final_outcome", "Esito finale reparto"],
    ["outcome", "Esito finale reparto"],
  ];

  const sections: DispatchStructuredSection[] = [];
  for (const [key, title] of titleMap) {
    const values = collectStructuredStrings(bucket[key]);
    if (values.length > 0) {
      sections.push({ title, values: Array.from(new Set(values)) });
    }
  }

  const fallbackEntries = Object.entries(bucket).filter(
    ([key]) => !titleMap.some(([mappedKey]) => mappedKey === key),
  );

  for (const [key, value] of fallbackEntries) {
    const values = collectStructuredStrings(value);
    if (values.length > 0) {
      sections.push({
        title: key.replaceAll("_", " ").replace(/\b\w/g, (char) => char.toUpperCase()),
        values: Array.from(new Set(values)),
      });
    }
  }

  const summary =
    asTrimmedString(bucket.summary) ??
    asTrimmedString(bucket.final_summary) ??
    asTrimmedString(bucket.outcome) ??
    asTrimmedString(bucket.final_outcome) ??
    null;

  if (!summary && sections.length === 0) return null;

  return { summary, sections };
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

  const handlePrintDaySummary = useCallback(() => {
    if (typeof window !== "undefined") {
      window.print();
    }
  }, []);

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
      return isAssetTemperatureOutOfRange(asset, latest);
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

  const staffNameById = useMemo(() => {
    return staffPeople.reduce<Record<string, string>>((acc, row: StaffPersonRow) => {
      acc[row.id] = row.full_name?.trim() || "Incaricato";
      return acc;
    }, {});
  }, [staffPeople]);

  const departmentIdByName = useMemo(() => {
    return departments.reduce<Record<string, string>>((acc, row) => {
      const key = row.name.trim().toLowerCase();
      if (key) acc[key] = row.id;
      return acc;
    }, {});
  }, [departments]);

  const temperatureGroups = useMemo<TemperatureGroupView[]>(() => {
    return Object.entries(groupedAssets)
      .map(([groupName, groupAssets]) => {
        const loggedCount = groupAssets.filter((asset) => !!latestLogsMap[asset.id]).length;
        const outOfRangeCount = groupAssets.filter((asset) =>
          isAssetTemperatureOutOfRange(asset, latestLogsMap[asset.id]),
        ).length;

        return {
          groupName,
          groupAssets,
          loggedCount,
          missingCount: Math.max(groupAssets.length - loggedCount, 0),
          outOfRangeCount,
        };
      })
      .sort((a, b) => {
        if (a.groupName === "Senza reparto") return 1;
        if (b.groupName === "Senza reparto") return -1;
        return a.groupName.localeCompare(b.groupName, "it", { sensitivity: "base" });
      });
  }, [groupedAssets, latestLogsMap]);

  const structuredDispatchResponses = useMemo(() => {
    return recentDispatches
      .filter((row) => row.status === "submitted")
      .map((row) => ({
        row,
        response: buildDispatchStructuredResponse(row.meta),
      }))
      .filter(
        (
          entry,
        ): entry is {
          row: HaccpDeliveryRow;
          response: DispatchStructuredResponse;
        } => entry.response !== null,
      );
  }, [recentDispatches]);

  const finalCheckItems = useMemo(() => {
    return [
      {
        label: "Temperature del giorno registrate",
        done: assets.length > 0 && loggedAssetCount === assets.length,
      },
      {
        label: "Temperature fuori range gestite",
        done: outOfRangeAssetCount === 0,
      },
      {
        label: "Checklist apertura completata",
        done: openingStatus.label === "Completata",
      },
      {
        label: "Checklist chiusura completata",
        done: closingStatus.label === "Completata",
      },
      {
        label: "Invii reparto tracciati",
        done: recentDispatches.length > 0,
      },
      {
        label: "Reparti che hanno già risposto",
        done: recentDispatches.some((row) => row.status === "submitted"),
      },
    ];
  }, [
    assets.length,
    closingStatus.label,
    loggedAssetCount,
    openingStatus.label,
    outOfRangeAssetCount,
    recentDispatches,
  ]);

  const completedFinalChecks = useMemo(
    () => finalCheckItems.filter((item) => item.done).length,
    [finalCheckItems],
  );

  const wizardSteps = useMemo<
    Array<{
      key: WizardStepKey;
      title: string;
      subtitle: string;
      href: string;
      completed: boolean;
      metric: string;
    }>
  >(
    () => [
      {
        key: "day-status",
        title: "1. Stato del giorno",
        subtitle: "Quadro generale del turno e ponte rapido con inizio/fine servizio.",
        href: "#step-day-status",
        completed: !loadingPage,
        metric: `${Math.max(assets.length, 0)} asset`,
      },
      {
        key: "temperatures",
        title: "2. Temperature",
        subtitle: "Registrazioni del giorno, mancanti e fuori range.",
        href: "#step-temperatures",
        completed: assets.length > 0 && loggedAssetCount === assets.length && outOfRangeAssetCount === 0,
        metric: `${loggedAssetCount}/${assets.length || 0} registrate`,
      },
      {
        key: "opening",
        title: "3. Checklist apertura",
        subtitle: "Controlli iniziali prima del servizio.",
        href: "#step-opening",
        completed: openingStatus.label === "Completata",
        metric: openingStatus.label,
      },
      {
        key: "closing",
        title: "4. Checklist chiusura",
        subtitle: "Controlli finali del turno e base pulita per domani.",
        href: "#step-closing",
        completed: closingStatus.label === "Completata",
        metric: closingStatus.label,
      },
      {
        key: "dispatch",
        title: "5. Invio ai reparti",
        subtitle: "Lancio link tokenizzato senza aprire l’intero programma.",
        href: "#step-dispatch",
        completed: recentDispatches.length > 0,
        metric: `${recentDispatches.length} invii`,
      },
      {
        key: "responses",
        title: "6. Risposte dei reparti",
        subtitle: "Chi ha aperto, chi ha compilato e cosa è già arrivato.",
        href: "#step-responses",
        completed: recentDispatches.some((row) => row.status === "submitted"),
        metric: `${recentDispatches.filter((row) => row.status === "submitted").length} compilati`,
      },
      {
        key: "final-check",
        title: "7. Riepilogo finale e stampa",
        subtitle: "Check veloce del manager, chiusura e stampa del giorno.",
        href: "#step-final-check",
        completed: completedFinalChecks === finalCheckItems.length && finalCheckItems.length > 0,
        metric: `${completedFinalChecks}/${finalCheckItems.length} check`,
      },
    ],
    [
      assets.length,
      closingStatus.label,
      completedFinalChecks,
      finalCheckItems.length,
      loadingPage,
      loggedAssetCount,
      openingStatus.label,
      outOfRangeAssetCount,
      recentDispatches,
    ],
  );

  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_top,rgba(16,185,129,0.10),transparent_28%),radial-gradient(circle_at_right,rgba(56,189,248,0.10),transparent_24%),linear-gradient(to_bottom,#0a0f1c,#090d18,#070b14)] text-white print:bg-white print:text-slate-950">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8 print:max-w-none print:px-0 print:py-0">
        <section className="overflow-hidden rounded-[32px] border border-white/10 bg-white/[0.04] shadow-[0_30px_120px_rgba(0,0,0,0.35)] print:rounded-none print:border-slate-200 print:bg-white print:shadow-none">
          <div className="relative p-6 sm:p-8 lg:p-10">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(16,185,129,0.16),transparent_24%),radial-gradient(circle_at_bottom_right,rgba(56,189,248,0.14),transparent_24%)] print:hidden" />

            <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
              <div className="max-w-3xl">
                <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-200 print:border-slate-300 print:bg-slate-100 print:text-slate-700">
                  <ShieldCheck className="h-4 w-4" />
                  HACCP V1 • percorso manager
                </div>

                <h1 className="mt-4 text-3xl font-semibold tracking-tight text-white sm:text-4xl print:text-slate-950">
                  Pagina unica HACCP del giorno
                </h1>

                <p className="mt-3 max-w-2xl text-sm leading-6 text-white/70 sm:text-base print:text-slate-600">
                  Qui il manager non ricompila tutto da zero. Controlla il quadro del giorno,
                  verifica cosa è già arrivato dai reparti, chiude le anomalie residue e stampa il riepilogo.
                </p>

                <div className="mt-5 flex flex-wrap gap-2">
                  <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-white/75 print:border-slate-300 print:bg-slate-100 print:text-slate-700">
                    Reparto-first
                  </span>
                  <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-white/75 print:border-slate-300 print:bg-slate-100 print:text-slate-700">
                    Pagina unica del giorno
                  </span>
                  <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-white/75 print:border-slate-300 print:bg-slate-100 print:text-slate-700">
                    Check finale veloce
                  </span>
                </div>
              </div>

              <div className="grid min-w-[260px] grid-cols-1 gap-3 sm:grid-cols-3 lg:w-[420px] lg:grid-cols-1 print:hidden">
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
                  <div className="text-xs uppercase tracking-wide text-white/45">Chiusura rapida</div>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={handlePrintDaySummary}
                      className="inline-flex items-center gap-2 rounded-xl border border-emerald-400/20 bg-emerald-500/10 px-3 py-2 text-xs font-medium text-emerald-100 transition hover:bg-emerald-500/15"
                    >
                      <Printer className="h-4 w-4" />
                      Stampa giorno
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {pageError ? (
          <section className="rounded-3xl border border-rose-400/20 bg-rose-500/10 p-4 text-sm text-rose-100 shadow-[0_20px_70px_rgba(0,0,0,0.25)] print:border-slate-300 print:bg-white print:text-slate-800 print:shadow-none">
            <div className="font-semibold">Errore modulo HACCP</div>
            <div className="mt-1 text-rose-100/85 print:text-slate-700">{pageError}</div>
          </section>
        ) : null}

        <section className="grid grid-cols-1 gap-3 rounded-3xl border border-white/10 bg-white/[0.03] p-4 shadow-[0_20px_70px_rgba(0,0,0,0.25)] ring-1 ring-white/10 backdrop-blur print:hidden md:grid-cols-2 xl:grid-cols-4">
          {wizardSteps.map((step) => {
            const tone = getStepTone(step.key);
            return (
              <a
                key={step.key}
                href={step.href}
                className="rounded-2xl border border-white/10 bg-black/20 p-4 transition hover:bg-white/[0.06]"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${pillClasses(tone)}`}>
                    {step.completed ? "Pronto" : "Da completare"}
                  </span>
                  <span className="text-[11px] text-white/45">{step.metric}</span>
                </div>
                <div className="mt-3 text-sm font-semibold text-white">{step.title}</div>
                <div className="mt-1 text-xs leading-5 text-white/55">{step.subtitle}</div>
              </a>
            );
          })}
        </section>

        <section id="step-day-status" className="grid scroll-mt-24 grid-cols-1 gap-5 xl:grid-cols-[1.05fr_0.95fr]">
          <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-5 shadow-[0_20px_70px_rgba(0,0,0,0.25)] ring-1 ring-emerald-500/20 backdrop-blur print:border-slate-200 print:bg-white print:shadow-none">
            <div className="flex items-start gap-4">
              <div className="rounded-2xl bg-emerald-500/15 p-3 text-emerald-300 print:bg-slate-100 print:text-slate-700">
                <ListChecks className="h-5 w-5" />
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-semibold text-white print:text-slate-950">
                    Step 1 • Stato del giorno
                  </h2>
                  <span
                    className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${pillClasses("emerald")}`}
                  >
                    Quadro iniziale
                  </span>
                </div>
                <p className="mt-1 text-sm text-white/60 print:text-slate-600">
                  Da qui il manager capisce in pochi secondi se la giornata è pulita, incompleta o con criticità.
                </p>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-2xl border border-white/10 bg-black/20 p-4 print:border-slate-200 print:bg-white">
                <div className="text-xs uppercase tracking-wide text-white/45 print:text-slate-500">
                  Data selezionata
                </div>
                <div className="mt-2 text-lg font-semibold text-white print:text-slate-950">{selectedDate}</div>
                <div className="mt-1 text-sm text-white/55 print:text-slate-600">
                  Registro HACCP unico del giorno da validare e chiudere.
                </div>
              </div>

              <div className="rounded-2xl border border-white/10 bg-black/20 p-4 print:border-slate-200 print:bg-white">
                <div className="text-xs uppercase tracking-wide text-white/45 print:text-slate-500">
                  Stato generale
                </div>
                <div className="mt-2 text-lg font-semibold text-white print:text-slate-950">
                  {loadingPage ? "Caricamento..." : "Flusso operativo attivo"}
                </div>
                <div className="mt-1 text-sm text-white/55 print:text-slate-600">
                  Temperature, checklist, invii reparto e chiusura finale nello stesso quadro.
                </div>
              </div>
            </div>
          </section>

          <HaccpDailyStatusCard
            assetCount={assets.length}
            loggedAssetCount={loggedAssetCount}
            missingTemperatureCount={missingTemperatureCount}
            outOfRangeAssetCount={outOfRangeAssetCount}
            openingStatus={openingStatus}
            closingStatus={closingStatus}
            recentDispatchCount={recentDispatches.length}
          />
        </section>

        <section id="step-temperatures" className="scroll-mt-24 rounded-3xl border border-white/10 bg-white/[0.03] p-5 shadow-[0_20px_70px_rgba(0,0,0,0.25)] ring-1 ring-sky-500/20 backdrop-blur print:border-slate-200 print:bg-white print:shadow-none">
          <div className="mb-5 flex items-start gap-4">
            <div className="rounded-2xl bg-sky-500/15 p-3 text-sky-300 print:bg-slate-100 print:text-slate-700">
              <Refrigerator className="h-5 w-5" />
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-semibold text-white print:text-slate-950">
                  Step 2 • Temperature del giorno
                </h2>
                <span
                  className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${pillClasses("sky")}`}
                >
                  Controllo centrale
                </span>
              </div>
              <p className="mt-1 text-sm text-white/60 print:text-slate-600">
                Qui il manager vede subito quali reparti hanno registrato, cosa manca e dove c’è fuori range.
              </p>
            </div>
          </div>

          <HaccpTemperatureSectionHeader
            selectedDate={selectedDate}
            assetCount={assets.length}
            loggedAssetCount={loggedAssetCount}
            missingTemperatureCount={missingTemperatureCount}
            outOfRangeAssetCount={outOfRangeAssetCount}
            departmentCount={temperatureGroups.length}
          />

          {temperatureSaveError ? (
            <div className="mt-4 rounded-2xl border border-rose-400/20 bg-rose-500/10 p-4 text-sm text-rose-100 print:border-slate-300 print:bg-white print:text-slate-800">
              {temperatureSaveError}
            </div>
          ) : null}

          {temperatureSaveSuccess ? (
            <div className="mt-4 rounded-2xl border border-emerald-400/20 bg-emerald-500/10 p-4 text-sm text-emerald-100 print:border-slate-300 print:bg-white print:text-slate-800">
              {temperatureSaveSuccess}
            </div>
          ) : null}

          <div className="mt-5 space-y-5">
            {loadingPage ? (
              <div className="rounded-2xl border border-white/10 bg-black/20 p-4 text-sm text-white/70 print:border-slate-200 print:bg-white print:text-slate-700">
                Caricamento assets e temperature del giorno...
              </div>
            ) : assets.length === 0 ? (
              <div className="rounded-2xl border border-white/10 bg-black/20 p-4 text-sm text-white/70 print:border-slate-200 print:bg-white print:text-slate-700">
                Nessun asset HACCP attivo. Crea almeno un frigo, freezer o altra attrezzatura dal blocco strumenti qui sotto.
              </div>
            ) : (
              temperatureGroups.map((group) => (
                <div key={group.groupName} className="space-y-3">
                  <HaccpTemperatureGroupSummary
                    groupName={group.groupName}
                    loggedCount={group.loggedCount}
                    totalCount={group.groupAssets.length}
                    missingCount={group.missingCount}
                    outOfRangeCount={group.outOfRangeCount}
                  />

                  <HaccpTemperatureDepartmentGroup
                    groupName={group.groupName}
                    groupAssets={group.groupAssets}
                    latestLogsMap={latestLogsMap}
                    temperatureDrafts={temperatureDrafts}
                    selectedDate={selectedDate}
                    savingTemperatureForAssetId={savingTemperatureForAssetId}
                    onTemperatureDraftChangeAction={(assetId, nextDraft) =>
                      setTemperatureDrafts((prev) => ({
                        ...prev,
                        [assetId]: nextDraft,
                      }))
                    }
                    onSaveTemperatureAction={(asset) => void handleSaveTemperature(asset)}
                  />
                </div>
              ))
            )}
          </div>
        </section>

        <section className="grid grid-cols-1 gap-5 xl:grid-cols-2">
          {[
            {
              id: "step-opening",
              code: "opening" as ChecklistCode,
              title: "Step 3 • Checklist apertura",
              subtitle:
                "Controlli iniziali prima del servizio: apertura, ordine e prontezza operativa.",
              bundle: openingBundle,
              tone: "emerald" as const,
            },
            {
              id: "step-closing",
              code: "closing" as ChecklistCode,
              title: "Step 4 • Checklist chiusura",
              subtitle:
                "Controlli finali del turno: chiusura, sicurezza e base pulita per domani.",
              bundle: closingBundle,
              tone: "violet" as const,
            },
          ].map((section) => {
            const uiStatus = deriveChecklistUiStatus(section.bundle);

            return (
              <section
                id={section.id}
                key={section.code}
                className="scroll-mt-24 rounded-3xl border border-white/10 bg-white/[0.03] p-5 shadow-[0_20px_70px_rgba(0,0,0,0.25)] ring-1 ring-white/10 backdrop-blur print:border-slate-200 print:bg-white print:shadow-none"
              >
                <div className="flex items-start gap-4">
                  <div
                    className={`rounded-2xl p-3 ${
                      section.tone === "emerald"
                        ? "bg-emerald-500/15 text-emerald-300 print:bg-slate-100 print:text-slate-700"
                        : "bg-violet-500/15 text-violet-300 print:bg-slate-100 print:text-slate-700"
                    }`}
                  >
                    <ClipboardCheck className="h-5 w-5" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base font-semibold text-white print:text-slate-950">
                        {section.title}
                      </h2>
                      <span
                        className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${pillClasses(uiStatus.tone)}`}
                      >
                        {uiStatus.label}
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-white/60 print:text-slate-600">{section.subtitle}</p>
                  </div>
                </div>

                {checklistError ? (
                  <div className="mt-4 rounded-2xl border border-rose-400/20 bg-rose-500/10 p-4 text-sm text-rose-100 print:border-slate-300 print:bg-white print:text-slate-800">
                    {checklistError}
                  </div>
                ) : null}

                {checklistSuccess ? (
                  <div className="mt-4 rounded-2xl border border-emerald-400/20 bg-emerald-500/10 p-4 text-sm text-emerald-100 print:border-slate-300 print:bg-white print:text-slate-800">
                    {checklistSuccess}
                  </div>
                ) : null}

                <div className="mt-5 space-y-3">
                  {!section.bundle.checklist ? (
                    <div className="rounded-2xl border border-white/10 bg-black/20 p-4 text-sm text-white/70 print:border-slate-200 print:bg-white print:text-slate-700">
                      Checklist non trovata per questo ristorante. Verifica seed o configurazione HACCP.
                    </div>
                  ) : section.bundle.items.length === 0 ? (
                    <div className="rounded-2xl border border-white/10 bg-black/20 p-4 text-sm text-white/70 print:border-slate-200 print:bg-white print:text-slate-700">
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
                        <div
                          key={item.id}
                          className="rounded-2xl border border-white/10 bg-black/20 p-4 print:border-slate-200 print:bg-white"
                        >
                          <div className="flex flex-wrap items-start gap-3">
                            <div className="mt-0.5">
                              {currentOk === true ? (
                                <CheckCircle2 className="h-5 w-5 text-emerald-300 print:text-emerald-700" />
                              ) : currentOk === false ? (
                                <AlertTriangle className="h-5 w-5 text-rose-300 print:text-rose-700" />
                              ) : (
                                <ClipboardCheck className="h-5 w-5 text-white/45 print:text-slate-400" />
                              )}
                            </div>

                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <div className="text-sm font-medium text-white print:text-slate-950">{item.label}</div>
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
                                <div className="flex flex-wrap gap-2 print:hidden">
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
                                  className="min-h-[92px] w-full rounded-2xl border border-white/10 bg-slate-950 px-3 py-3 text-sm text-white outline-none placeholder:text-white/35 print:border-slate-300 print:bg-white print:text-slate-900"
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

        <section id="step-dispatch" className="scroll-mt-24 grid grid-cols-1 gap-5 xl:grid-cols-[1.1fr_0.9fr]">
          <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-5 shadow-[0_20px_70px_rgba(0,0,0,0.25)] ring-1 ring-sky-500/20 backdrop-blur print:border-slate-200 print:bg-white print:shadow-none">
            <div className="mb-5 flex items-start gap-4">
              <div className="rounded-2xl bg-sky-500/15 p-3 text-sky-300 print:bg-slate-100 print:text-slate-700">
                <Send className="h-5 w-5" />
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-semibold text-white print:text-slate-950">
                    Step 5 • Invio controlli ai reparti
                  </h2>
                  <span
                    className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${pillClasses("sky")}`}
                  >
                    Pagina pubblica dedicata
                  </span>
                </div>
                <p className="mt-1 text-sm text-white/60 print:text-slate-600">
                  Da qui il manager lancia il link tokenizzato al reparto. Il reparto apre una pagina essenziale, non l’intero programma.
                </p>
              </div>
            </div>

            <HaccpDispatchCard
              restaurantId={restaurantId}
              departments={departments}
              filteredStaffPeople={filteredStaffPeople}
              dispatchDraft={dispatchDraft}
              dispatchBusy={dispatchBusy}
              dispatchError={dispatchError}
              dispatchSuccess={dispatchSuccess}
              selectedDispatchScopeLabel={selectedDispatchScopeLabel}
              lastDispatchResult={lastDispatchResult}
              openingRunId={openingBundle.run?.id ?? null}
              closingRunId={closingBundle.run?.id ?? null}
              onDispatchDraftChangeAction={(updater) => setDispatchDraft(updater)}
              onCreateDispatchAction={handleCreateDispatch}
            />
          </section>

          <section id="step-responses" className="scroll-mt-24 rounded-3xl border border-white/10 bg-white/[0.03] p-5 shadow-[0_20px_70px_rgba(0,0,0,0.25)] ring-1 ring-sky-500/20 backdrop-blur print:border-slate-200 print:bg-white print:shadow-none">
            <div className="mb-5 flex items-start gap-4">
              <div className="rounded-2xl bg-sky-500/15 p-3 text-sky-300 print:bg-slate-100 print:text-slate-700">
                <CheckSquare className="h-5 w-5" />
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-semibold text-white print:text-slate-950">
                    Step 6 • Risposte dei reparti
                  </h2>
                  <span
                    className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${pillClasses("sky")}`}
                  >
                    Tracciabilità viva
                  </span>
                </div>
                <p className="mt-1 text-sm text-white/60 print:text-slate-600">
                  Qui vedi chi ha aperto, chi ha compilato e cosa è già arrivato nel quadro unico del giorno.
                </p>
              </div>
            </div>

            {structuredDispatchResponses.length > 0 ? (
              <div className="mb-5 space-y-4">
                {structuredDispatchResponses.map(({ row, response }) => (
                  <section
                    key={row.id}
                    className="rounded-2xl border border-white/10 bg-black/20 p-4 print:border-slate-200 print:bg-white"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="text-sm font-semibold text-white print:text-slate-950">
                          {departmentNameById[row.department_id] ?? "Reparto"}
                        </div>
                        <div className="mt-1 text-xs text-white/50 print:text-slate-500">
                          {staffNameById[row.staff_id ?? ""] ?? "Incaricato"} • inviato{" "}
                          {row.submitted_at ? new Date(row.submitted_at).toLocaleString("it-IT") : "ora non disponibile"}
                        </div>
                      </div>

                      <span
                        className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${pillClasses("emerald")}`}
                      >
                        Compilato
                      </span>
                    </div>

                    {response.summary ? (
                      <div className="mt-3 rounded-2xl border border-emerald-400/20 bg-emerald-500/10 p-3 text-sm text-emerald-100 print:border-slate-300 print:bg-slate-50 print:text-slate-800">
                        {response.summary}
                      </div>
                    ) : null}

                    <div className="mt-4 grid grid-cols-1 gap-3">
                      {response.sections.map((section) => (
                        <div
                          key={`${row.id}:${section.title}`}
                          className="rounded-2xl border border-white/10 bg-white/[0.03] p-3 print:border-slate-200 print:bg-white"
                        >
                          <div className="text-xs font-semibold uppercase tracking-wide text-white/45 print:text-slate-500">
                            {section.title}
                          </div>
                          <ul className="mt-2 space-y-1">
                            {section.values.map((value, index) => (
                              <li
                                key={`${row.id}:${section.title}:${index}`}
                                className="text-sm leading-6 text-white/80 print:text-slate-700"
                              >
                                • {value}
                              </li>
                            ))}
                          </ul>
                        </div>
                      ))}
                    </div>
                  </section>
                ))}
              </div>
            ) : null}

            <HaccpRecentDispatchesCard
              recentDispatches={recentDispatches}
              departmentNameById={departmentNameById}
              staffNameById={staffNameById}
            />
          </section>
        </section>

        <section id="step-final-check" className="scroll-mt-24 grid grid-cols-1 gap-5 xl:grid-cols-[1fr_0.92fr]">
          <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-5 shadow-[0_20px_70px_rgba(0,0,0,0.25)] ring-1 ring-emerald-500/20 backdrop-blur print:border-slate-200 print:bg-white print:shadow-none">
            <div className="flex items-start gap-4">
              <div className="rounded-2xl bg-emerald-500/15 p-3 text-emerald-300 print:bg-slate-100 print:text-slate-700">
                <ShieldCheck className="h-5 w-5" />
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-semibold text-white print:text-slate-950">
                    Step 7 • Riepilogo finale manager
                  </h2>
                  <span
                    className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${pillClasses(completedFinalChecks === finalCheckItems.length ? "emerald" : "amber")}`}
                  >
                    {completedFinalChecks}/{finalCheckItems.length} check
                  </span>
                </div>
                <p className="mt-1 text-sm text-white/60 print:text-slate-600">
                  Il manager trova il lavoro già convogliato qui e fa solo il controllo finale rapido prima di chiudere e stampare.
                </p>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-3">
              {finalCheckItems.map((item) => (
                <div
                  key={item.label}
                  className="flex items-center justify-between gap-4 rounded-2xl border border-white/10 bg-black/20 p-4 print:border-slate-200 print:bg-white"
                >
                  <div className="flex items-center gap-3">
                    {item.done ? (
                      <CheckCircle2 className="h-5 w-5 text-emerald-300 print:text-emerald-700" />
                    ) : (
                      <AlertTriangle className="h-5 w-5 text-amber-300 print:text-amber-700" />
                    )}
                    <div className="text-sm font-medium text-white print:text-slate-950">{item.label}</div>
                  </div>

                  <span
                    className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${pillClasses(item.done ? "emerald" : "amber")}`}
                  >
                    {item.done ? "OK" : "Da verificare"}
                  </span>
                </div>
              ))}
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-3 print:hidden">
              <button
                type="button"
                onClick={handlePrintDaySummary}
                className="inline-flex items-center gap-2 rounded-2xl bg-emerald-500 px-4 py-3 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400"
              >
                <Printer className="h-4 w-4" />
                Stampa riepilogo del giorno
              </button>

              <Link
                href={serviceEndHref}
                className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm font-semibold text-white/85 transition hover:bg-white/10 hover:text-white"
              >
                Vai a Fine servizio
              </Link>

              <Link
                href={serviceStartHref}
                className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm font-semibold text-white/85 transition hover:bg-white/10 hover:text-white"
              >
                Vai a Inizio servizio
              </Link>
            </div>
          </section>

          <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-5 shadow-[0_20px_70px_rgba(0,0,0,0.25)] ring-1 ring-white/10 backdrop-blur print:border-slate-200 print:bg-white print:shadow-none">
            <div className="mb-5 flex items-start gap-4">
              <div className="rounded-2xl bg-white/10 p-3 text-white/80 print:bg-slate-100 print:text-slate-700">
                <ClipboardCheck className="h-5 w-5" />
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-semibold text-white print:text-slate-950">
                    Chiusura operativa e stampa
                  </h2>
                  <span
                    className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${pillClasses("slate")}`}
                  >
                    Fase finale
                  </span>
                </div>
                <p className="mt-1 text-sm text-white/60 print:text-slate-600">
                  Ultimo ponte con inizio/fine servizio e chiusura ordinata del lavoro HACCP del giorno.
                </p>
              </div>
            </div>

            <HaccpServiceBridgeCard serviceStartHref={serviceStartHref} serviceEndHref={serviceEndHref} />
          </section>
        </section>

        <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-5 shadow-[0_20px_70px_rgba(0,0,0,0.25)] ring-1 ring-emerald-500/10 backdrop-blur print:border-slate-200 print:bg-white print:shadow-none">
          <div className="flex items-start gap-4">
            <div className="rounded-2xl bg-emerald-500/15 p-3 text-emerald-300 print:bg-slate-100 print:text-slate-700">
              <Plus className="h-5 w-5" />
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-semibold text-white print:text-slate-950">
                  Strumenti di supporto • Asset HACCP per reparto
                </h2>
                <span
                  className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${pillClasses("emerald")}`}
                >
                  Supporto configurazione
                </span>
              </div>
              <p className="mt-1 text-sm text-white/60 print:text-slate-600">
                Questo blocco resta disponibile per mantenere pulita l’anagrafica delle attrezzature, senza stare in mezzo al percorso operativo del giorno.
              </p>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            <div className="rounded-2xl border border-white/10 bg-black/20 p-4 print:border-slate-200 print:bg-white">
              <label className="text-sm font-semibold text-white print:text-slate-950">Etichetta asset</label>
              <input
                value={assetDraft.label}
                onChange={(e) =>
                  setAssetDraft((prev) => ({
                    ...prev,
                    label: e.target.value,
                  }))
                }
                placeholder="Es. FR-01 • Frigo cucina carne"
                className="mt-3 w-full rounded-2xl border border-white/10 bg-slate-950 px-3 py-3 text-sm text-white outline-none placeholder:text-white/35 print:border-slate-300 print:bg-white print:text-slate-900"
              />
            </div>

            <div className="rounded-2xl border border-white/10 bg-black/20 p-4 print:border-slate-200 print:bg-white">
              <label className="text-sm font-semibold text-white print:text-slate-950">Reparto operativo</label>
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
                className="mt-3 w-full rounded-2xl border border-white/10 bg-slate-950 px-3 py-3 text-sm text-white outline-none print:border-slate-300 print:bg-white print:text-slate-900"
              >
                <option value="">Senza reparto</option>
                {departments.map((department) => (
                  <option key={department.id} value={department.id}>
                    {department.name}
                  </option>
                ))}
              </select>
              <div className="mt-2 text-xs text-white/45 print:text-slate-500">
                Reparti caricati automaticamente da configurazione operativa.
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-black/20 p-4 print:border-slate-200 print:bg-white">
              <label className="text-sm font-semibold text-white print:text-slate-950">Tipo asset</label>
              <select
                value={assetDraft.assetType}
                onChange={(e) =>
                  setAssetDraft((prev) => ({
                    ...prev,
                    assetType: e.target.value as AssetType,
                  }))
                }
                className="mt-3 w-full rounded-2xl border border-white/10 bg-slate-950 px-3 py-3 text-sm text-white outline-none print:border-slate-300 print:bg-white print:text-slate-900"
              >
                <option value="fridge">Frigo</option>
                <option value="freezer">Freezer</option>
                <option value="blast_chiller">Abbattitore</option>
                <option value="hot_holding">Mantenimento caldo</option>
                <option value="other">Altro</option>
              </select>
            </div>

            <div className="rounded-2xl border border-white/10 bg-black/20 p-4 print:border-slate-200 print:bg-white">
              <label className="text-sm font-semibold text-white print:text-slate-950">Temperatura minima</label>
              <input
                value={assetDraft.minTempC}
                onChange={(e) =>
                  setAssetDraft((prev) => ({
                    ...prev,
                    minTempC: e.target.value,
                  }))
                }
                placeholder="Es. 0"
                className="mt-3 w-full rounded-2xl border border-white/10 bg-slate-950 px-3 py-3 text-sm text-white outline-none placeholder:text-white/35 print:border-slate-300 print:bg-white print:text-slate-900"
              />
            </div>

            <div className="rounded-2xl border border-white/10 bg-black/20 p-4 print:border-slate-200 print:bg-white">
              <label className="text-sm font-semibold text-white print:text-slate-950">Temperatura massima</label>
              <input
                value={assetDraft.maxTempC}
                onChange={(e) =>
                  setAssetDraft((prev) => ({
                    ...prev,
                    maxTempC: e.target.value,
                  }))
                }
                placeholder="Es. 4"
                className="mt-3 w-full rounded-2xl border border-white/10 bg-slate-950 px-3 py-3 text-sm text-white outline-none placeholder:text-white/35 print:border-slate-300 print:bg-white print:text-slate-900"
              />
            </div>

            <div className="rounded-2xl border border-white/10 bg-black/20 p-4 print:border-slate-200 print:bg-white">
              <label className="text-sm font-semibold text-white print:text-slate-950">Seriale (facoltativo)</label>
              <input
                value={assetDraft.serialNumber}
                onChange={(e) =>
                  setAssetDraft((prev) => ({
                    ...prev,
                    serialNumber: e.target.value,
                  }))
                }
                placeholder="Numero seriale o codice interno"
                className="mt-3 w-full rounded-2xl border border-white/10 bg-slate-950 px-3 py-3 text-sm text-white outline-none placeholder:text-white/35 print:border-slate-300 print:bg-white print:text-slate-900"
              />
            </div>
          </div>

          {assetSaveError ? (
            <div className="mt-4 rounded-2xl border border-rose-400/20 bg-rose-500/10 p-4 text-sm text-rose-100 print:border-slate-300 print:bg-white print:text-slate-800">
              {assetSaveError}
            </div>
          ) : null}

          {assetSaveSuccess ? (
            <div className="mt-4 rounded-2xl border border-emerald-400/20 bg-emerald-500/10 p-4 text-sm text-emerald-100 print:border-slate-300 print:bg-white print:text-slate-800">
              {assetSaveSuccess}
            </div>
          ) : null}

          <div className="mt-4 flex flex-wrap items-center gap-3 print:hidden">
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
      </div>
    </main>
  );
}
