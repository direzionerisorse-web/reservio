import { NextRequest, NextResponse } from "next/server";

import {
  getCurrentMobileAdminContext,
  isMobileAdminAccessError,
} from "@/lib/mobile/mobile-admin-context.server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

type ReservationRow = {
  id: string;
  pax: number | null;
  guests_adults: number | null;
  guests_children: number | null;
  adults: number | null;
  children: number | null;
  status: string | null;
  table_number: number | null;
  checked_in_at: string | null;
};

type TableRow = {
  id: string;
  status: string | null;
  table_number: number | null;
};

type HaccpAssetRow = {
  id: string;
  min_temp_c: number | null;
  max_temp_c: number | null;
};

type HaccpTemperatureLogRow = {
  asset_id: string | null;
  measured_at: string | null;
  temperature_c: number | null;
};

type HaccpChecklistRow = {
  id: string;
  code: string | null;
};

type HaccpChecklistRunRow = {
  id: string;
  status: string | null;
};

type OpsMemoryRow = {
  id: string;
  title: string | null;
  summary: string | null;
  category: string | null;
  scope: string | null;
  kind: string | null;
  created_at: string | null;
};

type ServiceIssue = {
  id: string;
  label: string;
  href: string;
  actionLabel: string;
  tone: "amber" | "rose" | "slate";
};

function safeText(value: unknown, max = 240) {
  return String(value ?? "").trim().slice(0, max);
}

function safeNumber(value: unknown, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? Math.max(Math.floor(n), 0) : fallback;
}

function getRomeDateIso(date = new Date()) {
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

function normalizeReservationStatus(value: unknown) {
  const status = safeText(value, 40).toLowerCase();
  if (status === "pending") return "pending";
  if (status === "completed") return "completed";
  if (status === "cancelled" || status === "canceled") return "cancelled";
  if (status === "waiting_list") return "waiting_list";
  return "confirmed";
}

function normalizeTableStatus(value: unknown) {
  const status = safeText(value, 40).toLowerCase();
  if (["occupied", "busy", "seated"].includes(status)) return "occupied";
  if (["blocked", "unavailable", "out_of_service"].includes(status)) return "blocked";
  return "free";
}

function getGuests(row: ReservationRow) {
  const pax = safeNumber(row.pax, -1);
  if (pax > 0) return pax;
  const adults = safeNumber(row.guests_adults ?? row.adults, 0);
  const children = safeNumber(row.guests_children ?? row.children, 0);
  return Math.max(adults + children, 0);
}

function latestLogsByAsset(logs: HaccpTemperatureLogRow[]) {
  return logs.reduce<Record<string, HaccpTemperatureLogRow>>((acc, row) => {
    const assetId = safeText(row.asset_id, 80);
    if (!assetId) return acc;
    const current = acc[assetId];
    const measuredAt = safeText(row.measured_at, 80);
    if (!current || measuredAt > safeText(current.measured_at, 80)) acc[assetId] = row;
    return acc;
  }, {});
}

function isOutOfRange(asset: HaccpAssetRow, log: HaccpTemperatureLogRow | undefined) {
  if (!log || typeof log.temperature_c !== "number") return false;
  if (typeof asset.min_temp_c === "number" && log.temperature_c < asset.min_temp_c) return true;
  if (typeof asset.max_temp_c === "number" && log.temperature_c > asset.max_temp_c) return true;
  return false;
}

function haccpHref(dateIso: string, filter: "missing" | "critical" | "all" = "all") {
  const params = new URLSearchParams({ date: dateIso });
  if (filter !== "all") params.set("filter", filter);
  return `/admin/mobile/haccp?${params.toString()}`;
}

function serviceFlowHref(kind: "start" | "end", dateIso: string) {
  const path = kind === "start" ? "/admin/service/start" : "/admin/service/end";
  return `${path}?date=${encodeURIComponent(dateIso)}`;
}

async function loadChecklistStatus(
  admin: NonNullable<ReturnType<typeof supabaseAdmin>>,
  restaurantId: string,
  code: "opening" | "closing",
  date: string,
) {
  const { data: checklistData, error: checklistError } = await admin
    .from("haccp_checklists")
    .select("id,code")
    .eq("code", code)
    .eq("is_active", true)
    .or(`restaurant_id.eq.${restaurantId},restaurant_id.is.null`)
    .order("restaurant_id", { ascending: false })
    .limit(1);

  if (checklistError) throw checklistError;
  const checklist = ((checklistData ?? []) as HaccpChecklistRow[])[0] ?? null;
  if (!checklist?.id) return "missing";

  const { data: runData, error: runError } = await admin
    .from("haccp_checklist_runs")
    .select("id,status")
    .eq("restaurant_id", restaurantId)
    .eq("checklist_id", checklist.id)
    .eq("run_date", date)
    .maybeSingle();

  if (runError) throw runError;
  const run = (runData as HaccpChecklistRunRow | null) ?? null;
  if (run?.status === "completed") return "completed";
  if (run?.id) return "open";
  return "missing";
}

export async function GET(request: NextRequest) {
  try {
    const context = await getCurrentMobileAdminContext();
    const admin = supabaseAdmin();

    if (!admin) {
      return NextResponse.json(
        { ok: false, error: "Servizio mobile non disponibile." },
        { status: 500 },
      );
    }

    const requestedDate = safeText(request.nextUrl.searchParams.get("date"), 20);
    const dateIso = isDateIso(requestedDate) ? requestedDate : getRomeDateIso();
    const startIso = `${dateIso}T00:00:00`;
    const endIso = `${addDaysISO(dateIso, 1)}T00:00:00`;

    const [
      shiftsResponse,
      reservationsResponse,
      tablesResponse,
      assetsResponse,
      logsResponse,
      openingChecklistStatus,
      closingChecklistStatus,
      memoryResponse,
    ] = await Promise.all([
      admin
        .from("service_shifts")
        .select("id,label,notes,expected_pax,peak_start,peak_end,created_at")
        .eq("restaurant_id", context.restaurantId)
        .eq("service_date", dateIso)
        .maybeSingle(),
      admin
        .from("reservations")
        .select(
          "id,pax,guests_adults,guests_children,adults,children,status,table_number,checked_in_at",
        )
        .eq("restaurant_id", context.restaurantId)
        .eq("date", dateIso),
      admin
        .from("table_occupancy")
        .select("id,status,table_number")
        .eq("restaurant_id", context.restaurantId),
      admin
        .from("haccp_assets")
        .select("id,min_temp_c,max_temp_c")
        .eq("restaurant_id", context.restaurantId)
        .eq("is_active", true),
      admin
        .from("haccp_temperature_logs")
        .select("asset_id,measured_at,temperature_c")
        .eq("restaurant_id", context.restaurantId)
        .gte("measured_at", startIso)
        .lt("measured_at", endIso)
        .order("measured_at", { ascending: false }),
      loadChecklistStatus(admin, context.restaurantId, "opening", dateIso),
      loadChecklistStatus(admin, context.restaurantId, "closing", dateIso),
      admin
        .from("ops_memory_items")
        .select("id,title,summary,category,scope,kind,created_at")
        .eq("restaurant_id", context.restaurantId)
        .eq("service_date", dateIso)
        .in("scope", ["service_start", "service_end"])
        .order("created_at", { ascending: false })
        .limit(12),
    ]);

    for (const response of [
      reservationsResponse,
      tablesResponse,
      assetsResponse,
      logsResponse,
      memoryResponse,
    ]) {
      if (response.error) throw response.error;
    }

    if (shiftsResponse.error && shiftsResponse.error.code !== "PGRST116") {
      throw shiftsResponse.error;
    }

    const reservations = ((reservationsResponse.data ?? []) as ReservationRow[]).filter(
      (row) => !["cancelled", "completed", "waiting_list"].includes(normalizeReservationStatus(row.status)),
    );
    const tables = (tablesResponse.data ?? []) as TableRow[];
    const assets = (assetsResponse.data ?? []) as HaccpAssetRow[];
    const logs = (logsResponse.data ?? []) as HaccpTemperatureLogRow[];
    const latestLogByAsset = latestLogsByAsset(logs);
    const memoryItems = (memoryResponse.data ?? []) as OpsMemoryRow[];

    const pendingReservations = reservations.filter(
      (row) => normalizeReservationStatus(row.status) === "pending",
    ).length;
    const unassignedReservations = reservations.filter((row) => row.table_number === null).length;
    const checkedInReservations = reservations.filter((row) => Boolean(row.checked_in_at)).length;
    const occupiedTables = tables.filter((row) => normalizeTableStatus(row.status) === "occupied").length;
    const blockedTables = tables.filter((row) => normalizeTableStatus(row.status) === "blocked").length;
    const loggedAssets = assets.filter((asset) => Boolean(latestLogByAsset[asset.id])).length;
    const outOfRangeAssets = assets.filter((asset) => isOutOfRange(asset, latestLogByAsset[asset.id])).length;
    const missingAssets = Math.max(assets.length - loggedAssets, 0);

    const openingIssues: ServiceIssue[] = [
      pendingReservations
        ? {
            id: "pending-reservations",
            label: `${pendingReservations} prenotazioni da confermare`,
            href: "/admin/mobile/today",
            actionLabel: "Apri oggi",
            tone: "amber",
          }
        : null,
      unassignedReservations
        ? {
            id: "unassigned-reservations",
            label: `${unassignedReservations} prenotazioni senza tavolo`,
            href: "/admin/mobile/today",
            actionLabel: "Apri oggi",
            tone: "amber",
          }
        : null,
      missingAssets
        ? {
            id: "missing-haccp-temperatures",
            label: `${missingAssets} temperature HACCP mancanti`,
            href: haccpHref(dateIso, "missing"),
            actionLabel: "Apri HACCP",
            tone: "amber",
          }
        : null,
      openingChecklistStatus !== "completed"
        ? {
            id: "opening-checklist",
            label: "Checklist apertura non chiusa",
            href: haccpHref(dateIso),
            actionLabel: "Apri HACCP",
            tone: "amber",
          }
        : null,
      blockedTables
        ? {
            id: "blocked-tables",
            label: `${blockedTables} tavoli da controllare`,
            href: "/admin/mobile/tables",
            actionLabel: "Apri tavoli",
            tone: "rose",
          }
        : null,
    ].filter((issue): issue is ServiceIssue => Boolean(issue));

    const closingIssues: ServiceIssue[] = [
      occupiedTables
        ? {
            id: "occupied-tables",
            label: `${occupiedTables} tavoli ancora occupati`,
            href: "/admin/mobile/tables",
            actionLabel: "Apri tavoli",
            tone: "amber",
          }
        : null,
      closingChecklistStatus !== "completed"
        ? {
            id: "closing-checklist",
            label: "Checklist chiusura non chiusa",
            href: haccpHref(dateIso),
            actionLabel: "Apri HACCP",
            tone: "amber",
          }
        : null,
      outOfRangeAssets
        ? {
            id: "out-of-range-haccp-assets",
            label: `${outOfRangeAssets} asset HACCP fuori range`,
            href: haccpHref(dateIso, "critical"),
            actionLabel: "Apri HACCP",
            tone: "rose",
          }
        : null,
      memoryItems.some((item) => item.scope === "service_end")
        ? null
        : {
            id: "service-end-memory",
            label: "Chiusura turno non ancora registrata",
            href: serviceFlowHref("end", dateIso),
            actionLabel: "Apri chiusura",
            tone: "slate",
          },
    ].filter((issue): issue is ServiceIssue => Boolean(issue));

    return NextResponse.json(
      {
        ok: true,
        dateIso,
        shift: shiftsResponse.data
          ? {
              id: safeText(shiftsResponse.data.id, 80),
              label: safeText(shiftsResponse.data.label, 80) || "Servizio",
              notes: safeText(shiftsResponse.data.notes, 400),
              expectedPax: safeNumber(shiftsResponse.data.expected_pax, 0),
              peakStart: safeText(shiftsResponse.data.peak_start, 20),
              peakEnd: safeText(shiftsResponse.data.peak_end, 20),
            }
          : null,
        summary: {
          reservations: reservations.length,
          guests: reservations.reduce((sum, row) => sum + getGuests(row), 0),
          pendingReservations,
          unassignedReservations,
          checkedInReservations,
          tables: tables.length,
          occupiedTables,
          blockedTables,
          haccpAssets: assets.length,
          haccpLoggedAssets: loggedAssets,
          haccpMissingAssets: missingAssets,
          haccpOutOfRangeAssets: outOfRangeAssets,
          openingChecklistStatus,
          closingChecklistStatus,
          openingIssueCount: openingIssues.length,
          closingIssueCount: closingIssues.length,
        },
        opening: {
          title: openingIssues.length ? "Apertura da completare" : "Apertura pronta",
          nextAction: openingIssues[0]?.label || "Apri il flusso se vuoi registrare l'apertura",
          issues: openingIssues,
        },
        closing: {
          title: closingIssues.length ? "Chiusura da completare" : "Chiusura pronta",
          nextAction: closingIssues[0]?.label || "Apri il flusso se vuoi registrare la chiusura",
          issues: closingIssues,
        },
        memoryItems: memoryItems.map((item) => ({
          id: item.id,
          title: safeText(item.title, 140) || "Nota servizio",
          summary: safeText(item.summary, 260),
          category: safeText(item.category, 80),
          scope: safeText(item.scope, 80),
          kind: safeText(item.kind, 80),
          createdAt: safeText(item.created_at, 80),
        })),
      },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (error) {
    console.error("[MOBILE_SERVICE]", error);
    return NextResponse.json(
      {
        ok: false,
        error:
          error instanceof Error
            ? error.message
            : "Servizio mobile non disponibile.",
      },
      { status: isMobileAdminAccessError(error) ? error.status : 500 },
    );
  }
}
