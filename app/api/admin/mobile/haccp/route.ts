import { NextRequest, NextResponse } from "next/server";

import {
  getCurrentMobileAdminContext,
  isMobileAdminAccessError,
} from "@/lib/mobile/mobile-admin-context.server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

type HaccpAssetRow = {
  id: string;
  asset_type: string | null;
  label: string | null;
  location: string | null;
  min_temp_c: number | null;
  max_temp_c: number | null;
};

type HaccpTemperatureLogRow = {
  id: string;
  asset_id: string | null;
  measured_at: string | null;
  temperature_c: number | null;
  notes: string | null;
  corrective_action: string | null;
};

type HaccpChecklistRow = {
  id: string;
  code: string | null;
  title: string | null;
};

type HaccpChecklistItemRow = {
  id: string;
  checklist_id: string | null;
  label: string | null;
  is_critical: boolean | null;
};

type HaccpChecklistRunRow = {
  id: string;
  checklist_id: string | null;
  run_date: string | null;
  status: string | null;
};

type HaccpChecklistRunItemRow = {
  item_id: string | null;
  run_id: string | null;
  ok: boolean | null;
  note: string | null;
};

type CleaningTaskRow = {
  id: string;
  task_name: string | null;
  frequency: string | null;
  preferred_time: string | null;
  requires_note: boolean | null;
};

type CleaningLogRow = {
  id: string;
  task_id: string | null;
  performed_on: string | null;
  ok: boolean | null;
  note: string | null;
};

type HaccpDeliveryRow = {
  id: string;
  department_id: string | null;
  status: string | null;
  opened_at: string | null;
  sent_at: string | null;
  submitted_at: string | null;
  meta: Record<string, unknown> | null;
  created_at: string | null;
};

function safeText(value: unknown, max = 240) {
  return String(value ?? "").trim().slice(0, max);
}

function getRomeISODate(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Rome",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const year = parts.find((part) => part.type === "year")?.value || "";
  const month = parts.find((part) => part.type === "month")?.value || "";
  const day = parts.find((part) => part.type === "day")?.value || "";
  return `${year}-${month}-${day}`;
}

function isDateIso(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function addDaysISO(dateISO: string, days: number) {
  const [year, month, day] = dateISO.split("-").map(Number);
  const dt = new Date(Date.UTC(year || 1970, (month || 1) - 1, day || 1));
  dt.setUTCDate(dt.getUTCDate() + days);
  const yyyy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function latestLogsByAsset(logs: HaccpTemperatureLogRow[]) {
  return logs.reduce<Record<string, HaccpTemperatureLogRow>>((acc, row) => {
    const assetId = safeText(row.asset_id, 80);
    if (!assetId) return acc;
    const current = acc[assetId];
    const measuredAt = safeText(row.measured_at, 80);
    if (!current || measuredAt > safeText(current.measured_at, 80)) {
      acc[assetId] = row;
    }
    return acc;
  }, {});
}

function isOutOfRange(asset: HaccpAssetRow, log: HaccpTemperatureLogRow | undefined) {
  if (!log || typeof log.temperature_c !== "number") return false;
  if (typeof asset.min_temp_c === "number" && log.temperature_c < asset.min_temp_c) return true;
  if (typeof asset.max_temp_c === "number" && log.temperature_c > asset.max_temp_c) return true;
  return false;
}

function readDispatchServiceDate(meta: unknown) {
  if (!meta || typeof meta !== "object" || Array.isArray(meta)) return "";
  const dispatch = (meta as Record<string, unknown>).dispatch;
  if (!dispatch || typeof dispatch !== "object" || Array.isArray(dispatch)) return "";
  return safeText((dispatch as Record<string, unknown>).service_date, 20);
}

function checklistStatus(input: {
  checklist: HaccpChecklistRow | null;
  items: HaccpChecklistItemRow[];
  run: HaccpChecklistRunRow | null;
  runItems: HaccpChecklistRunItemRow[];
}) {
  const { checklist, items, run, runItems } = input;
  const answered = items.filter((item) =>
    runItems.some(
      (runItem) =>
        safeText(runItem.item_id, 80) === item.id && typeof runItem.ok === "boolean",
    ),
  ).length;
  const failedCritical = items.filter((item) =>
    Boolean(item.is_critical) &&
    runItems.some(
      (runItem) => safeText(runItem.item_id, 80) === item.id && runItem.ok === false,
    ),
  ).length;
  const label =
    run?.status === "completed" ? "Completata" : answered > 0 ? "In corso" : "Non iniziata";

  return {
    code: safeText(checklist?.code, 40),
    title: safeText(checklist?.title, 120) || "Checklist HACCP",
    total: items.length,
    answered,
    failedCritical,
    label,
    complete: run?.status === "completed",
  };
}

async function loadChecklistBundle(
  admin: NonNullable<ReturnType<typeof supabaseAdmin>>,
  restaurantId: string,
  code: "opening" | "closing",
  date: string,
) {
  const { data: checklistData, error: checklistError } = await admin
    .from("haccp_checklists")
    .select("id,code,title")
    .eq("code", code)
    .eq("is_active", true)
    .or(`restaurant_id.eq.${restaurantId},restaurant_id.is.null`)
    .order("restaurant_id", { ascending: false })
    .limit(1);

  if (checklistError) throw checklistError;
  const checklist = ((checklistData ?? []) as HaccpChecklistRow[])[0] ?? null;
  if (!checklist?.id) {
    return checklistStatus({ checklist: null, items: [], run: null, runItems: [] });
  }

  const { data: itemsData, error: itemsError } = await admin
    .from("haccp_checklist_items")
    .select("id,checklist_id,label,is_critical")
    .eq("checklist_id", checklist.id)
    .order("item_order", { ascending: true });
  if (itemsError) throw itemsError;

  const { data: runData, error: runError } = await admin
    .from("haccp_checklist_runs")
    .select("id,checklist_id,run_date,status")
    .eq("restaurant_id", restaurantId)
    .eq("checklist_id", checklist.id)
    .eq("run_date", date)
    .maybeSingle();
  if (runError) throw runError;

  let runItems: HaccpChecklistRunItemRow[] = [];
  if (runData?.id) {
    const { data: runItemsData, error: runItemsError } = await admin
      .from("haccp_checklist_run_items")
      .select("item_id,run_id,ok,note")
      .eq("restaurant_id", restaurantId)
      .eq("run_id", runData.id);
    if (runItemsError) throw runItemsError;
    runItems = (runItemsData ?? []) as HaccpChecklistRunItemRow[];
  }

  return checklistStatus({
    checklist,
    items: (itemsData ?? []) as HaccpChecklistItemRow[],
    run: (runData as HaccpChecklistRunRow | null) ?? null,
    runItems,
  });
}

export async function GET(request: NextRequest) {
  try {
    const context = await getCurrentMobileAdminContext();
    const admin = supabaseAdmin();

    if (!admin) {
      return NextResponse.json(
        { ok: false, error: "HACCP mobile non disponibile." },
        { status: 500 },
      );
    }

    const requestedDate = safeText(request.nextUrl.searchParams.get("date"), 20);
    const date = isDateIso(requestedDate) ? requestedDate : getRomeISODate();
    const startIso = `${date}T00:00:00`;
    const endIso = `${addDaysISO(date, 1)}T00:00:00`;

    const [
      assetsResponse,
      logsResponse,
      opening,
      closing,
      cleaningTasksResponse,
      cleaningLogsResponse,
      deliveriesResponse,
    ] = await Promise.all([
      admin
        .from("haccp_assets")
        .select("id,asset_type,label,location,min_temp_c,max_temp_c")
        .eq("restaurant_id", context.restaurantId)
        .eq("is_active", true)
        .order("location", { ascending: true })
        .order("label", { ascending: true }),
      admin
        .from("haccp_temperature_logs")
        .select("id,asset_id,measured_at,temperature_c,notes,corrective_action")
        .eq("restaurant_id", context.restaurantId)
        .gte("measured_at", startIso)
        .lt("measured_at", endIso)
        .order("measured_at", { ascending: false }),
      loadChecklistBundle(admin, context.restaurantId, "opening", date),
      loadChecklistBundle(admin, context.restaurantId, "closing", date),
      admin
        .from("haccp_cleaning_tasks")
        .select("id,task_name,frequency,preferred_time,requires_note")
        .eq("restaurant_id", context.restaurantId)
        .eq("is_active", true)
        .order("preferred_time", { ascending: true, nullsFirst: false })
        .limit(80),
      admin
        .from("haccp_cleaning_logs")
        .select("id,task_id,performed_on,ok,note")
        .eq("restaurant_id", context.restaurantId)
        .eq("performed_on", date)
        .limit(120),
      admin
        .from("ops_haccp_deliveries")
        .select("id,department_id,status,opened_at,sent_at,submitted_at,meta,created_at")
        .eq("restaurant_id", context.restaurantId)
        .order("created_at", { ascending: false })
        .limit(80),
    ]);

    for (const response of [
      assetsResponse,
      logsResponse,
      cleaningTasksResponse,
      cleaningLogsResponse,
      deliveriesResponse,
    ]) {
      if (response.error) throw response.error;
    }

    const assets = (assetsResponse.data ?? []) as HaccpAssetRow[];
    const logs = (logsResponse.data ?? []) as HaccpTemperatureLogRow[];
    const latestLogByAsset = latestLogsByAsset(logs);
    const temperatureItems = assets.map((asset) => {
      const latest = latestLogByAsset[asset.id];
      const outOfRange = isOutOfRange(asset, latest);
      return {
        id: asset.id,
        label: safeText(asset.label, 120) || "Asset HACCP",
        location: safeText(asset.location, 120),
        assetType: safeText(asset.asset_type, 40) || "other",
        minTempC: asset.min_temp_c,
        maxTempC: asset.max_temp_c,
        logged: Boolean(latest),
        latestTemperatureC: typeof latest?.temperature_c === "number" ? latest.temperature_c : null,
        measuredAt: safeText(latest?.measured_at, 80),
        outOfRange,
        notes: safeText(latest?.notes, 220),
        correctiveAction: safeText(latest?.corrective_action, 220),
      };
    });

    const cleaningTasks = (cleaningTasksResponse.data ?? []) as CleaningTaskRow[];
    const cleaningLogs = (cleaningLogsResponse.data ?? []) as CleaningLogRow[];
    const cleaningItems = cleaningTasks.map((task) => {
      const log = cleaningLogs.find((row) => safeText(row.task_id, 80) === task.id);
      return {
        id: task.id,
        taskName: safeText(task.task_name, 160) || "Pulizia HACCP",
        frequency: safeText(task.frequency, 40),
        preferredTime: safeText(task.preferred_time, 20),
        requiresNote: Boolean(task.requires_note),
        done: Boolean(log),
        ok: typeof log?.ok === "boolean" ? log.ok : null,
        note: safeText(log?.note, 220),
      };
    });

    const deliveries = ((deliveriesResponse.data ?? []) as HaccpDeliveryRow[]).filter(
      (row) => readDispatchServiceDate(row.meta) === date,
    );
    const submittedDeliveries = deliveries.filter(
      (row) => row.status === "submitted" || Boolean(row.submitted_at),
    ).length;
    const openedDeliveries = deliveries.filter(
      (row) => row.status === "opened" || Boolean(row.opened_at),
    ).length;

    const loggedTemperatureCount = temperatureItems.filter((item) => item.logged).length;
    const outOfRangeCount = temperatureItems.filter((item) => item.outOfRange).length;
    const missingTemperatureCount = Math.max(temperatureItems.length - loggedTemperatureCount, 0);
    const cleaningDoneCount = cleaningItems.filter((item) => item.done && item.ok !== false).length;
    const cleaningIssueCount = cleaningItems.filter((item) => item.done && item.ok === false).length;
    const criticalCount =
      outOfRangeCount + cleaningIssueCount + opening.failedCritical + closing.failedCritical;
    const missingCount =
      missingTemperatureCount +
      Math.max(cleaningItems.length - cleaningDoneCount - cleaningIssueCount, 0) +
      (opening.complete ? 0 : 1) +
      (closing.complete ? 0 : 1);
    const nextAction =
      criticalCount > 0
        ? "Verifica subito le criticità"
        : missingCount > 0
          ? "Completa i controlli mancanti"
          : "Quadro HACCP in ordine";

    return NextResponse.json(
      {
        ok: true,
        date,
        summary: {
          assets: temperatureItems.length,
          temperaturesLogged: loggedTemperatureCount,
          temperaturesMissing: missingTemperatureCount,
          temperaturesOutOfRange: outOfRangeCount,
          cleaningTasks: cleaningItems.length,
          cleaningDone: cleaningDoneCount,
          cleaningIssues: cleaningIssueCount,
          opening,
          closing,
          deliveries: deliveries.length,
          openedDeliveries,
          submittedDeliveries,
          criticalCount,
          missingCount,
          nextAction,
        },
        temperatureItems,
        cleaningItems,
        recentDeliveries: deliveries.slice(0, 8).map((row) => ({
          id: row.id,
          status: safeText(row.status, 40),
          openedAt: safeText(row.opened_at, 80),
          sentAt: safeText(row.sent_at, 80),
          submittedAt: safeText(row.submitted_at, 80),
          createdAt: safeText(row.created_at, 80),
        })),
      },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (error) {
    console.error("[MOBILE_HACCP]", error);
    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : "HACCP mobile non disponibile.",
      },
      { status: isMobileAdminAccessError(error) ? error.status : 500 },
    );
  }
}
