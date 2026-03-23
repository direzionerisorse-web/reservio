"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import { useRestaurantStore } from "@/lib/store";
import { ShieldCheck, Refrigerator, Send, CheckSquare } from "lucide-react";
import HaccpDispatchCard, {
  type DispatchApiSuccess,
  type HaccpDispatchDraft,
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
import HaccpStructuredDispatchResponsesCard from "./_components/HaccpStructuredDispatchResponsesCard";
import HaccpChecklistSectionCard from "./_components/HaccpChecklistSectionCard";
import HaccpDepartmentManagerSummaryGrid from "./_components/HaccpDepartmentManagerSummaryGrid";
import HaccpManagerFinalOverviewCard from "./_components/HaccpManagerFinalOverviewCard";
import HaccpManagerHeroHeader from "./_components/HaccpManagerHeroHeader";
import HaccpDayStatusIntroCard from "./_components/HaccpDayStatusIntroCard";
import HaccpAssetSupportToolsCard from "./_components/HaccpAssetSupportToolsCard";
import HaccpWizardStepsNav from "./_components/HaccpWizardStepsNav";
import {
  addDaysISO,
  getRomeISODate,
  isAssetTemperatureOutOfRange,
  isValidISODate,
  latestLogsByAsset,
  measuredAtForSelectedDate,
  toNumberOrNull,
} from "./_lib/haccpTemperatureUtils";
import {
  asTrimmedString,
  normalizeDepartmentRows,
  normalizeDeliveryRows,
  normalizeDispatchScopeLabel,
  normalizeStaffPeople,
  type HaccpDeliveryRow,
} from "./_lib/haccpPageAdapters";
import {
  buildDepartmentDailyManagerSummaries,
  buildHaccpManagerOverview,
} from "./_lib/haccpManagerDailySummary";
import {
  buildHaccpFinalCheckItems,
  buildHaccpWizardSteps,
  type HaccpWizardStep,
} from "./_lib/haccpManagerPageDerivations";

type AssetType = "fridge" | "freezer" | "blast_chiller" | "hot_holding" | "other";
type ChecklistCode = "opening" | "closing";
type ChecklistRunStatus = "open" | "completed" | "cancelled";
type HaccpStepKey =
  | "day-status"
  | "temperatures"
  | "opening"
  | "closing"
  | "dispatch"
  | "responses"
  | "final-check";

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

type TemperatureGroupView = {
  groupName: string;
  groupAssets: HaccpAssetRow[];
  loggedCount: number;
  missingCount: number;
  outOfRangeCount: number;
};

type HaccpDepartmentRow = OpsDepartmentRow & {
  haccp_enabled?: boolean;
};

const HACCP_STEP_ORDER: HaccpStepKey[] = [
  "day-status",
  "temperatures",
  "opening",
  "closing",
  "dispatch",
  "responses",
  "final-check",
];

function isHaccpStepKey(value: string | null): value is HaccpStepKey {
  return (
    value === "day-status" ||
    value === "temperatures" ||
    value === "opening" ||
    value === "closing" ||
    value === "dispatch" ||
    value === "responses" ||
    value === "final-check"
  );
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
      return "border-amber-400/25 bg-amber-500/15 text-amber-200";
    case "emerald":
      return "border-emerald-400/25 bg-emerald-500/15 text-emerald-200";
    case "rose":
      return "border-rose-400/25 bg-rose-500/15 text-rose-200";
    case "sky":
      return "border-sky-400/25 bg-sky-500/15 text-sky-200";
    case "violet":
      return "border-violet-400/25 bg-violet-500/15 text-violet-200";
    case "slate":
    default:
      return "border-white/10 bg-white/5 text-white/70";
  }
}

function getSectionClasses(tone: "slate" | "emerald" | "sky" | "violet") {
  const base =
    "rounded-[24px] border bg-white/[0.035] p-4 shadow-[0_20px_70px_rgba(0,0,0,0.24)] backdrop-blur-xl print:border-slate-200 print:bg-white print:shadow-none transition";

  switch (tone) {
    case "emerald":
      return `${base} border-emerald-400/20 ring-1 ring-emerald-400/15`;
    case "sky":
      return `${base} border-sky-400/20 ring-1 ring-sky-400/15`;
    case "violet":
      return `${base} border-violet-400/20 ring-1 ring-violet-400/15`;
    case "slate":
    default:
      return `${base} border-white/12 ring-1 ring-white/10`;
  }
}

function getActiveStepShellClasses(tone: "slate" | "emerald" | "sky" | "violet") {
  const base =
    "relative overflow-hidden rounded-[28px] border bg-[linear-gradient(180deg,rgba(255,255,255,0.045),rgba(255,255,255,0.025))] p-4 shadow-[0_24px_80px_rgba(0,0,0,0.30)] backdrop-blur-xl print:border-slate-200 print:bg-white print:shadow-none";

  switch (tone) {
    case "emerald":
      return `${base} border-emerald-400/26 ring-1 ring-emerald-300/22 before:pointer-events-none before:absolute before:inset-x-0 before:top-0 before:h-20 before:bg-[radial-gradient(circle_at_top,rgba(16,185,129,0.22),transparent_72%)] before:content-['']`;
    case "sky":
      return `${base} border-sky-400/26 ring-1 ring-sky-300/22 before:pointer-events-none before:absolute before:inset-x-0 before:top-0 before:h-20 before:bg-[radial-gradient(circle_at_top,rgba(56,189,248,0.20),transparent_72%)] before:content-['']`;
    case "violet":
      return `${base} border-violet-400/26 ring-1 ring-violet-300/22 before:pointer-events-none before:absolute before:inset-x-0 before:top-0 before:h-20 before:bg-[radial-gradient(circle_at_top,rgba(167,139,250,0.20),transparent_72%)] before:content-['']`;
    case "slate":
    default:
      return `${base} border-white/14 ring-1 ring-white/10 before:pointer-events-none before:absolute before:inset-x-0 before:top-0 before:h-20 before:bg-[radial-gradient(circle_at_top,rgba(255,255,255,0.07),transparent_72%)] before:content-['']`;
  }
}

function getStepProgressBarClasses(tone: "slate" | "emerald" | "sky" | "violet") {
  switch (tone) {
    case "emerald":
      return "bg-[linear-gradient(90deg,rgba(16,185,129,0.55),rgba(52,211,153,0.95))] shadow-[0_0_18px_rgba(16,185,129,0.45)]";
    case "sky":
      return "bg-[linear-gradient(90deg,rgba(14,165,233,0.55),rgba(56,189,248,0.95))] shadow-[0_0_18px_rgba(56,189,248,0.42)]";
    case "violet":
      return "bg-[linear-gradient(90deg,rgba(139,92,246,0.55),rgba(167,139,250,0.95))] shadow-[0_0_18px_rgba(139,92,246,0.40)]";
    case "slate":
    default:
      return "bg-[linear-gradient(90deg,rgba(148,163,184,0.55),rgba(226,232,240,0.92))] shadow-[0_0_14px_rgba(226,232,240,0.22)]";
  }
}

function getStepTitle(stepKey: HaccpStepKey) {
  switch (stepKey) {
    case "day-status":
      return "Fase 1 • Stato del giorno";
    case "temperatures":
      return "Fase 2 • Temperature del giorno";
    case "opening":
      return "Fase 3 • Checklist apertura";
    case "closing":
      return "Fase 4 • Checklist chiusura";
    case "dispatch":
      return "Fase 5 • Invio controlli ai reparti";
    case "responses":
      return "Fase 6 • Risposte dei reparti";
    case "final-check":
      return "Fase 7 • Riepilogo finale";
    default:
      return "Fase HACCP";
  }
}

function getStepSubtitle(stepKey: HaccpStepKey) {
  switch (stepKey) {
    case "day-status":
      return "Colpo d’occhio iniziale per capire cosa è già a posto e cosa richiede attenzione.";
    case "temperatures":
      return "Controllo centrale del giorno con registrazioni, mancanti e fuori range.";
    case "opening":
      return "Controlli iniziali prima del servizio.";
    case "closing":
      return "Controlli finali del turno e base pulita per domani.";
    case "dispatch":
      return "Invio del link operativo ai reparti senza aprire il gestionale completo.";
    case "responses":
      return "Quadro reparto-first con risposte, compilazioni e storico del giorno.";
    case "final-check":
      return "Riepilogo finale manager, ponte con inizio e fine servizio e chiusura operativa.";
    default:
      return "";
  }
}

function getStepTone(stepKey: HaccpStepKey): "slate" | "emerald" | "sky" | "violet" {
  switch (stepKey) {
    case "day-status":
    case "opening":
    case "final-check":
      return "emerald";
    case "temperatures":
    case "dispatch":
    case "responses":
      return "sky";
    case "closing":
      return "violet";
    default:
      return "slate";
  }
}

function getStepShortLabel(stepKey: HaccpStepKey) {
  switch (stepKey) {
    case "day-status":
      return "Stato del giorno";
    case "temperatures":
      return "Temperature";
    case "opening":
      return "Apertura";
    case "closing":
      return "Chiusura";
    case "dispatch":
      return "Invio reparti";
    case "responses":
      return "Risposte";
    case "final-check":
      return "Riepilogo";
    default:
      return "Percorso HACCP";
  }
}

function getResponsibilityBadge(step: HaccpWizardStep | undefined): {
  label: "Autocompilato" | "A cura del manager";
  tone: "sky" | "emerald";
} {
  if (step?.responsibility === "auto") {
    return { label: "Autocompilato", tone: "sky" };
  }

  return { label: "A cura del manager", tone: "emerald" };
}

function slugifyForDom(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function normalizeDepartmentNameKey(value: string | null | undefined) {
  return (value || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function asBoolean(value: unknown): boolean | null {
  return typeof value === "boolean" ? value : null;
}

export default function AdminHaccpPage() {
  const { restaurantId } = useRestaurantStore();
  const searchParams = useSearchParams();

  const queryDate = searchParams.get("date");
  const queryStep = searchParams.get("step");
  const initialSelectedDate = isValidISODate(queryDate) ? queryDate : getRomeISODate();
  const initialStep: HaccpStepKey = isHaccpStepKey(queryStep) ? queryStep : "day-status";

  const [selectedDate, setSelectedDate] = useState<string>(initialSelectedDate);
  const [activeStepKey, setActiveStepKey] = useState<HaccpStepKey>(initialStep);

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

  const [departments, setDepartments] = useState<HaccpDepartmentRow[]>([]);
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
  const [lastDispatchResult, setLastDispatchResult] =
    useState<DispatchApiSuccess["delivery"] | null>(null);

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

  useEffect(() => {
    if (isHaccpStepKey(queryStep) && queryStep !== activeStepKey) {
      setActiveStepKey(queryStep);
      return;
    }

    if (!isHaccpStepKey(queryStep) && activeStepKey !== "day-status") {
      setActiveStepKey("day-status");
    }
  }, [activeStepKey, queryStep]);

  const handleStepChange = useCallback(
    (stepKey: HaccpStepKey) => {
      setActiveStepKey(stepKey);

      if (typeof window === "undefined") return;

      const params = new URLSearchParams(window.location.search);
      params.set("step", stepKey);

      if (isValidISODate(selectedDate)) {
        params.set("date", selectedDate);
      }

      const nextQuery = params.toString();
      const nextUrl = `${window.location.pathname}${nextQuery ? `?${nextQuery}` : ""}`;
      window.history.replaceState(null, "", nextUrl);
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
    [selectedDate],
  );

  const handleGoToPreviousStep = useCallback(() => {
    const currentIndex = HACCP_STEP_ORDER.indexOf(activeStepKey);
    if (currentIndex <= 0) return;
    handleStepChange(HACCP_STEP_ORDER[currentIndex - 1] ?? "day-status");
  }, [activeStepKey, handleStepChange]);

  const handleGoToNextStep = useCallback(() => {
    const currentIndex = HACCP_STEP_ORDER.indexOf(activeStepKey);
    if (currentIndex < 0 || currentIndex >= HACCP_STEP_ORDER.length - 1) return;
    handleStepChange(HACCP_STEP_ORDER[currentIndex + 1] ?? "final-check");
  }, [activeStepKey, handleStepChange]);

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

      const departmentsResponse = await (
        supabase as unknown as {
          from: (table: string) => {
            select: (columns: string) => {
              eq: (column: string, value: string | boolean) => {
                eq: (column2: string, value2: string | boolean) => {
                  order: (
                    column3: string,
                    options: { ascending: boolean },
                  ) => Promise<{
                    data: unknown;
                    error: { message?: string } | null;
                  }>;
                };
              };
            };
          };
        }
      )
        .from("ops_departments")
        .select("id,restaurant_id,name,is_active,haccp_enabled")
        .eq("restaurant_id", restaurantId)
        .eq("is_active", true)
        .order("name", { ascending: true });

      if (departmentsResponse.error) {
        throw new Error(
          departmentsResponse.error.message || "Errore caricamento reparti HACCP.",
        );
      }

      const nextDepartmentsBase = normalizeDepartmentRows(departmentsResponse.data);

      const departmentHaccpEnabledById = Array.isArray(departmentsResponse.data)
        ? departmentsResponse.data.reduce<Record<string, boolean>>((acc, row) => {
            if (row && typeof row === "object" && !Array.isArray(row)) {
              const record = row as Record<string, unknown>;
              const id = typeof record.id === "string" ? record.id : null;
              if (id) {
                acc[id] = asBoolean(record.haccp_enabled) ?? true;
              }
            }
            return acc;
          }, {})
        : {};

      const nextDepartments: HaccpDepartmentRow[] = nextDepartmentsBase.map((row) => ({
        ...row,
        haccp_enabled: departmentHaccpEnabledById[row.id] ?? true,
      }));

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
    async (
      code: ChecklistCode,
      item: HaccpChecklistItemRow,
      okValue: boolean,
      noteValue: string,
    ) => {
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
      const selectedStaff =
        staffPeople.find((staff) => staff.id === dispatchDraft.staffId) ?? null;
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
        error instanceof Error ? error.message : "Impossibile creare il link HACCP reparto.",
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

  const haccpEnabledDepartments = useMemo(() => {
    return departments.filter((department) => department.haccp_enabled !== false);
  }, [departments]);

  const haccpEnabledDepartmentIds = useMemo(() => {
    return new Set(haccpEnabledDepartments.map((department) => department.id));
  }, [haccpEnabledDepartments]);

  const haccpEnabledDepartmentNames = useMemo(() => {
    return new Set(
      haccpEnabledDepartments.map((department) => normalizeDepartmentNameKey(department.name)),
    );
  }, [haccpEnabledDepartments]);

  const filteredStaffPeople = useMemo(() => {
    if (!dispatchDraft.departmentId) return [];
    return staffPeople.filter((staff) => staff.department_id === dispatchDraft.departmentId);
  }, [dispatchDraft.departmentId, staffPeople]);

  useEffect(() => {
    if (haccpEnabledDepartments.length === 1 && !dispatchDraft.departmentId) {
      setDispatchDraft((prev) => ({
        ...prev,
        departmentId: haccpEnabledDepartments[0]?.id ?? "",
      }));
    }
  }, [haccpEnabledDepartments, dispatchDraft.departmentId]);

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
      const key = normalizeDepartmentNameKey(row.name);
      if (key) acc[key] = row.id;
      return acc;
    }, {});
  }, [departments]);

  const haccpEnabledDepartmentIdByName = useMemo(() => {
    return haccpEnabledDepartments.reduce<Record<string, string>>((acc, row) => {
      const key = normalizeDepartmentNameKey(row.name);
      if (key) acc[key] = row.id;
      return acc;
    }, {});
  }, [haccpEnabledDepartments]);

  const temperatureGroups = useMemo<TemperatureGroupView[]>(() => {
    return Object.entries(groupedAssets)
      .filter(([groupName]) => {
        const normalizedGroupName = normalizeDepartmentNameKey(groupName);
        if (!normalizedGroupName || normalizedGroupName === normalizeDepartmentNameKey("Senza reparto")) {
          return true;
        }

        const matchedDepartmentId = departmentIdByName[normalizedGroupName];
        if (!matchedDepartmentId) {
          return true;
        }

        return haccpEnabledDepartmentNames.has(normalizedGroupName);
      })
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
  }, [departmentIdByName, groupedAssets, haccpEnabledDepartmentNames, latestLogsMap]);

  const haccpVisibleAssets = useMemo(() => {
    return temperatureGroups.flatMap((group) => group.groupAssets);
  }, [temperatureGroups]);

  const haccpVisibleAssetCount = haccpVisibleAssets.length;

  const loggedAssetCount = useMemo(() => {
    return haccpVisibleAssets.filter((asset) => !!latestLogsMap[asset.id]).length;
  }, [haccpVisibleAssets, latestLogsMap]);

  const outOfRangeAssetCount = useMemo(() => {
    return haccpVisibleAssets.filter((asset) => {
      const latest = latestLogsMap[asset.id];
      return isAssetTemperatureOutOfRange(asset, latest);
    }).length;
  }, [haccpVisibleAssets, latestLogsMap]);

  const missingTemperatureCount = useMemo(() => {
    return Math.max(haccpVisibleAssetCount - loggedAssetCount, 0);
  }, [haccpVisibleAssetCount, loggedAssetCount]);

  const haccpRelevantDepartmentIds = useMemo(() => {
    const ids = new Set<string>();

    temperatureGroups.forEach((group) => {
      const matchedDepartmentId = haccpEnabledDepartmentIdByName[normalizeDepartmentNameKey(group.groupName)];
      if (matchedDepartmentId) {
        ids.add(matchedDepartmentId);
      }
    });

    recentDispatches.forEach((dispatch) => {
      if (
        typeof dispatch.department_id === "string" &&
        dispatch.department_id.trim() &&
        haccpEnabledDepartmentIds.has(dispatch.department_id)
      ) {
        ids.add(dispatch.department_id);
      }
    });

    return ids;
  }, [haccpEnabledDepartmentIdByName, haccpEnabledDepartmentIds, recentDispatches, temperatureGroups]);

  const haccpRelevantDepartments = useMemo(() => {
    return haccpEnabledDepartments.filter((department) => haccpRelevantDepartmentIds.has(department.id));
  }, [haccpEnabledDepartments, haccpRelevantDepartmentIds]);

  const departmentDailyManagerSummaries = useMemo(() => {
    return buildDepartmentDailyManagerSummaries({
      departments: haccpRelevantDepartments,
      recentDispatches,
      temperatureGroups,
      staffNameById,
    });
  }, [haccpRelevantDepartments, recentDispatches, temperatureGroups, staffNameById]);

  const managerOverview = useMemo(() => {
    return buildHaccpManagerOverview(departmentDailyManagerSummaries);
  }, [departmentDailyManagerSummaries]);

  const finalCheckItems = useMemo(() => {
    return buildHaccpFinalCheckItems({
      assetCount: haccpVisibleAssetCount,
      loggedAssetCount,
      outOfRangeAssetCount,
      openingStatus,
      closingStatus,
      recentDispatchCount: recentDispatches.length,
      managerOverview,
    });
  }, [
    closingStatus,
    haccpVisibleAssetCount,
    loggedAssetCount,
    managerOverview,
    openingStatus,
    outOfRangeAssetCount,
    recentDispatches.length,
  ]);

  const completedFinalChecks = useMemo(
    () => finalCheckItems.filter((item) => item.done).length,
    [finalCheckItems],
  );

  const wizardSteps = useMemo(
    () =>
      buildHaccpWizardSteps({
        loadingPage,
        assetCount: haccpVisibleAssetCount,
        loggedAssetCount,
        outOfRangeAssetCount,
        openingStatus,
        closingStatus,
        recentDispatchCount: recentDispatches.length,
        managerOverview,
        completedFinalChecks,
        finalCheckCount: finalCheckItems.length,
      }),
    [
      closingStatus,
      completedFinalChecks,
      finalCheckItems.length,
      haccpVisibleAssetCount,
      loadingPage,
      loggedAssetCount,
      managerOverview,
      openingStatus,
      outOfRangeAssetCount,
      recentDispatches.length,
    ],
  );

  const activeWizardStep = useMemo(
    () => wizardSteps.find((step) => step.key === activeStepKey),
    [activeStepKey, wizardSteps],
  );

  const responsibilityBadge = useMemo(
    () => getResponsibilityBadge(activeWizardStep),
    [activeWizardStep],
  );

  const submittedDispatchCount = useMemo(
    () => recentDispatches.filter((row) => row.status === "submitted").length,
    [recentDispatches],
  );

  const hasStructuredResponses = submittedDispatchCount > 0;
  const hasRecentDispatches = recentDispatches.length > 0;

  const currentStepIndex = HACCP_STEP_ORDER.indexOf(activeStepKey);
  const canGoPrevious = currentStepIndex > 0;
  const canGoNext = currentStepIndex >= 0 && currentStepIndex < HACCP_STEP_ORDER.length - 1;
  const activeStepTone = getStepTone(activeStepKey);
  const currentStepNumber = currentStepIndex >= 0 ? currentStepIndex + 1 : 1;
  const totalSteps = HACCP_STEP_ORDER.length;
  const currentStepProgressPercent = Math.max(
    10,
    Math.round((currentStepNumber / totalSteps) * 100),
  );

  const firstTemperatureAttentionGroupId = useMemo(() => {
    const firstGroup = temperatureGroups.find(
      (group) => group.missingCount > 0 || group.outOfRangeCount > 0,
    );
    if (!firstGroup) return null;
    return `step-temperatures-group-${slugifyForDom(firstGroup.groupName)}`;
  }, [temperatureGroups]);

  const currentIncompleteTarget = useMemo(() => {
    if (!activeWizardStep || activeWizardStep.completed) {
      return {
        id: null as string | null,
        label: "Punto completato",
      };
    }

    switch (activeStepKey) {
      case "temperatures":
        if (haccpVisibleAssetCount === 0) {
          return {
            id: "step-temperatures-tools",
            label: "Vai agli strumenti HACCP",
          };
        }

        if (firstTemperatureAttentionGroupId) {
          return {
            id: firstTemperatureAttentionGroupId,
            label: "Vai al primo reparto da controllare",
          };
        }

        return {
          id: "step-temperatures",
          label: "Vai al blocco temperature",
        };

      case "responses":
        return {
          id: "step-responses-summary",
          label: "Vai al riepilogo reparti",
        };

      case "final-check":
        return {
          id: "step-final-check-main",
          label: "Vai al riepilogo finale",
        };

      case "dispatch":
        return {
          id: "step-dispatch",
          label: "Vai all’invio reparti",
        };

      case "opening":
        return {
          id: "step-opening",
          label: "Vai alla checklist apertura",
        };

      case "closing":
        return {
          id: "step-closing",
          label: "Vai alla checklist chiusura",
        };

      case "day-status":
      default:
        return {
          id: activeWizardStep.focusTargetId || `step-${activeStepKey}`,
          label: "Vai al blocco da completare",
        };
    }
  }, [
    activeStepKey,
    activeWizardStep,
    firstTemperatureAttentionGroupId,
    haccpVisibleAssetCount,
  ]);

  const scrollToCurrentIncompleteTarget = useCallback(() => {
    if (typeof window === "undefined") return;

    const targetId = currentIncompleteTarget.id;
    if (!targetId) return;

    const target = document.getElementById(targetId);
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [currentIncompleteTarget.id]);

  useEffect(() => {
    if (!activeWizardStep || activeWizardStep.completed) return;

    const timeout = window.setTimeout(() => {
      const targetId = currentIncompleteTarget.id;
      if (!targetId) return;

      const target = document.getElementById(targetId);
      if (target) {
        target.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }, 220);

    return () => window.clearTimeout(timeout);
  }, [activeWizardStep, currentIncompleteTarget.id]);

  const renderActiveStep = () => {
    switch (activeStepKey) {
      case "day-status":
        return (
          <section id="step-day-status" className="grid grid-cols-1 gap-4 xl:grid-cols-[1fr_1fr]">
            <div className={getSectionClasses("emerald")}>
              <HaccpDayStatusIntroCard selectedDate={selectedDate} loadingPage={loadingPage} />
            </div>

            <div className={getSectionClasses("emerald")}>
              <HaccpDailyStatusCard
                assetCount={haccpVisibleAssetCount}
                loggedAssetCount={loggedAssetCount}
                missingTemperatureCount={missingTemperatureCount}
                outOfRangeAssetCount={outOfRangeAssetCount}
                openingStatus={openingStatus}
                closingStatus={closingStatus}
                recentDispatchCount={recentDispatches.length}
              />
            </div>
          </section>
        );

      case "temperatures":
        return (
          <section id="step-temperatures" className={getSectionClasses("sky")}>
            <div className="mb-3 flex items-start gap-4">
              <div className="rounded-2xl bg-sky-500/15 p-3 text-sky-300 print:bg-slate-100 print:text-slate-700">
                <Refrigerator className="h-5 w-5" />
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-semibold text-white print:text-slate-950">
                    Fase 2 • Temperature del giorno
                  </h2>
                  <span
                    className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${pillClasses("sky")}`}
                  >
                    Controllo centrale
                  </span>
                </div>
                <p className="mt-1 text-sm text-white/60 print:text-slate-600">
                  Vedi subito chi ha registrato, cosa manca e dove serve attenzione.
                </p>
              </div>
            </div>

            <div className="mb-4 rounded-2xl border border-sky-400/20 bg-sky-500/10 p-4 print:border-slate-300 print:bg-white">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-sky-100 print:text-slate-900">
                    Alcuni reparti non devono comparire nei controlli HACCP?
                  </div>
                  <div className="mt-1 text-sm text-sky-50/80 print:text-slate-700">
                    Escludili dalla configurazione reparti. Esempi tipici: Direzione, Chiosco, aree senza frigo o senza controllo temperatura.
                  </div>
                </div>

                <Link
                  href="/admin/staff/config"
                  className="inline-flex items-center justify-center rounded-2xl border border-sky-300/25 bg-white/[0.06] px-4 py-3 text-sm font-semibold text-sky-100 transition hover:bg-white/[0.10] print:hidden"
                >
                  Apri Config Staff / Reparti
                </Link>
              </div>
            </div>

            <HaccpTemperatureSectionHeader
              selectedDate={selectedDate}
              assetCount={haccpVisibleAssetCount}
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

            <div className="mt-4 space-y-4">
              {loadingPage ? (
                <div className="rounded-2xl border border-white/10 bg-black/20 p-4 text-sm text-white/70 print:border-slate-200 print:bg-white print:text-slate-700">
                  Caricamento assets e temperature del giorno...
                </div>
              ) : haccpVisibleAssetCount === 0 ? (
                <div className="rounded-2xl border border-white/10 bg-black/20 p-4 text-sm text-white/70 print:border-slate-200 print:bg-white print:text-slate-700">
                  Nessun asset HACCP attivo nei reparti inclusi nei controlli. Crea almeno un frigo, freezer o altra attrezzatura dal blocco strumenti qui sotto.
                </div>
              ) : (
                temperatureGroups.map((group) => (
                  <div
                    key={group.groupName}
                    id={`step-temperatures-group-${slugifyForDom(group.groupName)}`}
                    className="space-y-3"
                  >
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

            <div id="step-temperatures-tools" className="mt-4">
              <HaccpAssetSupportToolsCard
                assetDraft={assetDraft}
                departments={haccpEnabledDepartments}
                departmentIdByName={haccpEnabledDepartmentIdByName}
                assetSaveError={assetSaveError}
                assetSaveSuccess={assetSaveSuccess}
                savingAsset={savingAsset}
                restaurantId={restaurantId}
                onAssetDraftChangeAction={(updater) => setAssetDraft(updater)}
                onCreateAssetAction={() => void handleCreateAsset()}
              />
            </div>
          </section>
        );

      case "opening":
        return (
          <section className={getSectionClasses("emerald")}>
            <HaccpChecklistSectionCard
              id="step-opening"
              code="opening"
              title="Fase 3 • Checklist apertura"
              subtitle="Controlli iniziali prima del servizio."
              tone="emerald"
              bundle={openingBundle}
              uiStatus={openingStatus}
              checklistError={checklistError}
              checklistSuccess={checklistSuccess}
              checklistBusyKey={checklistBusyKey}
              checklistNoteDrafts={checklistNoteDrafts}
              onChecklistNoteDraftChangeAction={(key, value) =>
                setChecklistNoteDrafts((prev) => ({
                  ...prev,
                  [key]: value,
                }))
              }
              onChecklistItemUpdateAction={handleChecklistItemUpdate}
            />
          </section>
        );

      case "closing":
        return (
          <section className={getSectionClasses("violet")}>
            <HaccpChecklistSectionCard
              id="step-closing"
              code="closing"
              title="Fase 4 • Checklist chiusura"
              subtitle="Controlli finali del turno e base pulita per domani."
              tone="violet"
              bundle={closingBundle}
              uiStatus={closingStatus}
              checklistError={checklistError}
              checklistSuccess={checklistSuccess}
              checklistBusyKey={checklistBusyKey}
              checklistNoteDrafts={checklistNoteDrafts}
              onChecklistNoteDraftChangeAction={(key, value) =>
                setChecklistNoteDrafts((prev) => ({
                  ...prev,
                  [key]: value,
                }))
              }
              onChecklistItemUpdateAction={handleChecklistItemUpdate}
            />
          </section>
        );

      case "dispatch":
        return (
          <section id="step-dispatch" className={getSectionClasses("sky")}>
            <div className="mb-3 flex items-start gap-4">
              <div className="rounded-2xl bg-sky-500/15 p-3 text-sky-300 print:bg-slate-100 print:text-slate-700">
                <Send className="h-5 w-5" />
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-semibold text-white print:text-slate-950">
                    Fase 5 • Invio controlli ai reparti
                  </h2>
                  <span
                    className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${pillClasses("sky")}`}
                  >
                    Link reparto
                  </span>
                </div>
                <p className="mt-1 text-sm text-white/60 print:text-slate-600">
                  Il reparto riceve una pagina essenziale, non il gestionale completo.
                </p>
              </div>
            </div>

            <HaccpDispatchCard
              restaurantId={restaurantId}
              departments={haccpEnabledDepartments}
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
        );

      case "responses":
        return (
          <section id="step-responses" className={getSectionClasses("sky")}>
            <div className="mb-3 flex items-start gap-4">
              <div className="rounded-2xl bg-sky-500/15 p-3 text-sky-300 print:bg-slate-100 print:text-slate-700">
                <CheckSquare className="h-5 w-5" />
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-semibold text-white print:text-slate-950">
                    Fase 6 • Risposte dei reparti
                  </h2>
                  <span
                    className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${pillClasses("sky")}`}
                  >
                    Tracciabilità
                  </span>
                </div>
                <p className="mt-1 text-sm text-white/60 print:text-slate-600">
                  Qui controlli chi ha risposto e cosa è già confluito nel quadro del giorno.
                </p>
              </div>
            </div>

            <div id="step-responses-summary">
              <HaccpDepartmentManagerSummaryGrid summaries={departmentDailyManagerSummaries} />
            </div>

            {hasStructuredResponses ? (
              <div className="mt-4">
                <HaccpStructuredDispatchResponsesCard
                  recentDispatches={recentDispatches}
                  departmentNameById={departmentNameById}
                  staffNameById={staffNameById}
                />
              </div>
            ) : null}

            {hasRecentDispatches ? (
              <details className="mt-4 rounded-2xl border border-white/10 bg-black/20 p-4 print:border-slate-200 print:bg-white">
                <summary className="cursor-pointer list-none text-sm font-medium text-white marker:hidden print:text-slate-900">
                  <div className="flex items-center justify-between gap-3">
                    <span>Storico invii del giorno</span>
                    <span className="text-xs text-white/45 print:text-slate-500">
                      {recentDispatches.length} movimenti
                    </span>
                  </div>
                </summary>

                <div className="mt-4">
                  <HaccpRecentDispatchesCard
                    recentDispatches={recentDispatches}
                    departmentNameById={departmentNameById}
                    staffNameById={staffNameById}
                  />
                </div>
              </details>
            ) : null}
          </section>
        );

      case "final-check":
        return (
          <section
            id="step-final-check"
            className="grid grid-cols-1 gap-4 xl:grid-cols-[1fr_0.92fr]"
          >
            <div id="step-final-check-main" className={getSectionClasses("emerald")}>
              <HaccpManagerFinalOverviewCard
                managerOverview={managerOverview}
                departmentDailyManagerSummaries={departmentDailyManagerSummaries}
                finalCheckItems={finalCheckItems}
                completedFinalChecks={completedFinalChecks}
                serviceStartHref={serviceStartHref}
                serviceEndHref={serviceEndHref}
              />
            </div>

            <div className={getSectionClasses("slate")}>
              <div className="mb-4 flex items-start gap-4">
                <div className="rounded-2xl bg-white/10 p-3 text-white/80 print:bg-slate-100 print:text-slate-700">
                  <ShieldCheck className="h-5 w-5" />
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
                    Ultimo ponte con inizio e fine servizio.
                  </p>
                </div>
              </div>

              <HaccpServiceBridgeCard
                serviceStartHref={serviceStartHref}
                serviceEndHref={serviceEndHref}
              />
            </div>
          </section>
        );

      default:
        return null;
    }
  };

  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_top,rgba(16,185,129,0.12),transparent_26%),radial-gradient(circle_at_right,rgba(56,189,248,0.12),transparent_22%),linear-gradient(to_bottom,#09101c,#08111b,#060c15)] text-white print:bg-white print:text-slate-950">
      <div className="mx-auto flex w-full max-w-[1700px] flex-col gap-4 px-4 py-5 sm:px-6 lg:px-8 print:max-w-none print:px-0 print:py-0">
        <HaccpManagerHeroHeader
          selectedDate={selectedDate}
          onSelectedDateChangeAction={setSelectedDate}
          getRomeISODateAction={getRomeISODate}
          isValidISODateAction={isValidISODate}
          serviceStartHref={serviceStartHref}
          serviceEndHref={serviceEndHref}
          onPrintDaySummaryAction={handlePrintDaySummary}
        />

        {pageError ? (
          <section className="rounded-[24px] border border-rose-400/20 bg-rose-500/10 p-4 text-sm text-rose-100 shadow-[0_20px_70px_rgba(0,0,0,0.24)] print:border-slate-300 print:bg-white print:text-slate-800 print:shadow-none">
            <div className="font-semibold">Errore modulo HACCP</div>
            <div className="mt-1 text-rose-100/85 print:text-slate-700">{pageError}</div>
          </section>
        ) : null}

        <section className="rounded-[26px] border border-white/10 bg-white/[0.03] p-3 shadow-[0_16px_50px_rgba(0,0,0,0.22)] backdrop-blur-xl print:border-slate-200 print:bg-white print:shadow-none">
          <div className="mb-3 grid grid-cols-2 gap-2 border-b border-white/8 pb-3 print:border-slate-200 sm:grid-cols-4">
            <div className="rounded-2xl border border-white/10 bg-black/20 px-3 py-2.5 print:border-slate-200 print:bg-white">
              <div className="text-[10px] uppercase tracking-[0.16em] text-white/40 print:text-slate-500">
                Fase attiva
              </div>
              <div className="mt-1 text-sm font-semibold text-white print:text-slate-900">
                {currentStepNumber}/{totalSteps}
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-black/20 px-3 py-2.5 print:border-slate-200 print:bg-white">
              <div className="text-[10px] uppercase tracking-[0.16em] text-white/40 print:text-slate-500">
                Registrazioni
              </div>
              <div className="mt-1 text-sm font-semibold text-white print:text-slate-900">
                {loggedAssetCount}
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-black/20 px-3 py-2.5 print:border-slate-200 print:bg-white">
              <div className="text-[10px] uppercase tracking-[0.16em] text-white/40 print:text-slate-500">
                Mancanti
              </div>
              <div className="mt-1 text-sm font-semibold text-white print:text-slate-900">
                {missingTemperatureCount}
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-black/20 px-3 py-2.5 print:border-slate-200 print:bg-white">
              <div className="text-[10px] uppercase tracking-[0.16em] text-white/40 print:text-slate-500">
                Fuori range
              </div>
              <div className="mt-1 text-sm font-semibold text-white print:text-slate-900">
                {outOfRangeAssetCount}
              </div>
            </div>
          </div>

          <HaccpWizardStepsNav
            wizardSteps={wizardSteps}
            activeStepKey={activeStepKey}
            onStepChangeAction={handleStepChange}
          />
        </section>

        <section className={getActiveStepShellClasses(activeStepTone)}>
          <div className="relative z-10">
            <div className="flex flex-col gap-4 border-b border-white/10 pb-4 print:border-slate-200 lg:flex-row lg:items-end lg:justify-between">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] ${pillClasses(
                      activeStepTone === "violet" ? "violet" : activeStepTone,
                    )}`}
                  >
                    Fase attiva
                  </span>

                  <span
                    className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${pillClasses(
                      responsibilityBadge.tone,
                    )}`}
                  >
                    {responsibilityBadge.label}
                  </span>

                  <span className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] font-medium text-white/72 print:border-slate-300 print:bg-white print:text-slate-600">
                    {currentStepNumber} di {totalSteps}
                  </span>

                  {activeWizardStep && !activeWizardStep.completed ? (
                    <span
                      className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${pillClasses(
                        "amber",
                      )}`}
                    >
                      Da completare
                    </span>
                  ) : (
                    <span
                      className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${pillClasses(
                        "slate",
                      )}`}
                    >
                      Allineata
                    </span>
                  )}
                </div>

                <h1 className="mt-3 text-xl font-semibold leading-tight text-white print:text-slate-950 sm:text-2xl">
                  {getStepTitle(activeStepKey)}
                </h1>

                <p className="mt-2 max-w-3xl text-sm leading-6 text-white/62 print:text-slate-600">
                  {getStepSubtitle(activeStepKey)}
                </p>

                <div className="mt-4 max-w-xl">
                  <div className="mb-2 flex items-center justify-between gap-3 text-[11px] font-medium uppercase tracking-[0.14em] text-white/45 print:text-slate-500">
                    <span>Percorso del giorno</span>
                    <span>{currentStepProgressPercent}%</span>
                  </div>
                  <div className="h-2.5 overflow-hidden rounded-full border border-white/10 bg-black/20 print:border-slate-200 print:bg-slate-100">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${getStepProgressBarClasses(activeStepTone)}`}
                      style={{ width: `${currentStepProgressPercent}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:w-auto">
                <button
                  type="button"
                  onClick={handleGoToPreviousStep}
                  disabled={!canGoPrevious}
                  className="rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm font-medium text-white transition hover:bg-white/[0.06] disabled:cursor-not-allowed disabled:opacity-50 print:hidden"
                >
                  Fase precedente
                </button>

                <button
                  type="button"
                  onClick={handleGoToNextStep}
                  disabled={!canGoNext}
                  className="rounded-2xl bg-emerald-500 px-4 py-3 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-50 print:hidden"
                >
                  Fase successiva
                </button>
              </div>
            </div>

            {activeWizardStep && !activeWizardStep.completed ? (
              <div className="mt-4 rounded-[22px] border border-amber-400/18 bg-[linear-gradient(180deg,rgba(251,191,36,0.10),rgba(251,191,36,0.04))] p-4 shadow-[0_14px_36px_rgba(0,0,0,0.18)] print:border-slate-300 print:bg-white print:shadow-none">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] ${pillClasses(
                          "amber",
                        )}`}
                      >
                        Fase non completata
                      </span>

                      <span
                        className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${pillClasses(
                          responsibilityBadge.tone,
                        )}`}
                      >
                        {responsibilityBadge.label}
                      </span>
                    </div>

                    <div className="mt-3 text-sm font-semibold text-white print:text-slate-950">
                      {activeWizardStep.incompleteSummary ||
                        "Questa fase richiede ancora una verifica operativa."}
                    </div>

                    {activeWizardStep.incompleteReasons &&
                    activeWizardStep.incompleteReasons.length > 0 ? (
                      <div className="mt-3 space-y-2">
                        {activeWizardStep.incompleteReasons.map((reason, index) => (
                          <div
                            key={reason.code}
                            className="flex items-start gap-3 rounded-2xl border border-white/8 bg-black/20 px-3 py-2.5 text-sm text-white/78 print:border-slate-200 print:bg-slate-50 print:text-slate-700"
                          >
                            <div className="mt-0.5 inline-flex h-5 min-w-[20px] items-center justify-center rounded-full border border-amber-400/20 bg-amber-500/10 text-[10px] font-semibold text-amber-200">
                              {index + 1}
                            </div>
                            <div>{reason.label}</div>
                          </div>
                        ))}
                      </div>
                    ) : null}
                  </div>

                  <div className="flex flex-col gap-2 sm:flex-row lg:flex-col">
                    <button
                      type="button"
                      onClick={scrollToCurrentIncompleteTarget}
                      className="rounded-2xl bg-amber-400 px-4 py-3 text-sm font-semibold text-slate-950 transition hover:bg-amber-300 print:hidden"
                    >
                      {currentIncompleteTarget.label}
                    </button>

                    <button
                      type="button"
                      onClick={handleGoToNextStep}
                      disabled={!canGoNext}
                      className="rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm font-medium text-white transition hover:bg-white/[0.06] disabled:cursor-not-allowed disabled:opacity-50 print:hidden"
                    >
                      Me lo segnali, ma continuo
                    </button>
                  </div>
                </div>
              </div>
            ) : null}

            <div className="mt-4 rounded-[22px] border border-white/8 bg-black/10 p-3 print:border-slate-200 print:bg-transparent">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/8 bg-white/[0.025] px-3 py-2.5 print:border-slate-200 print:bg-white">
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  <span
                    className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${pillClasses(
                      activeStepTone === "violet" ? "violet" : activeStepTone,
                    )}`}
                  >
                    {getStepShortLabel(activeStepKey)}
                  </span>

                  <span
                    className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${pillClasses(
                      responsibilityBadge.tone,
                    )}`}
                  >
                    {responsibilityBadge.label}
                  </span>

                  <span className="text-xs text-white/48 print:text-slate-500">
                    Focus operativo del momento
                  </span>
                </div>

                <div className="text-xs text-white/48 print:text-slate-500">
                  Data lavoro {selectedDate}
                </div>
              </div>

              {renderActiveStep()}
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}