import { createClient } from "@supabase/supabase-js";

export type MemoryContextItem = {
  kind: string | null;
  title: string;
  summary: string | null;
  details: string | null;
  evidence: unknown | null;
  created_at: string | null;
  service_date: string | null;
};

export type ServiceStartMemorySummary = {
  openingStatus: "regolare" | "con_anomalie" | null;
  completedChecks: number;
  totalChecks: number;
  answeredTools: number;
  totalTools: number;
  toolKoCount: number;
  openingChecklistStatus: string | null;
  missingAssetCount: number;
  outOfRangeAssetCount: number;
};

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function readNumericField(source: Record<string, unknown> | null, key: string) {
  if (!source) return 0;
  const value = Number(source[key]);
  return Number.isFinite(value) ? value : 0;
}

export function extractServiceStartMemorySummary(
  item: MemoryContextItem | null | undefined,
): ServiceStartMemorySummary | null {
  if (String(item?.kind || "").trim().toLowerCase() !== "shift_opened") {
    return null;
  }

  const evidence = asRecord(item?.evidence);
  if (!evidence) return null;

  const directorChecks = asRecord(evidence.director_checks);
  const toolChecks = asRecord(evidence.tool_checks);
  const haccp = asRecord(evidence.haccp);
  const opening = asRecord(evidence.opening);

  const openingStatusRaw = opening?.status;
  const openingStatus =
    openingStatusRaw === "regolare" || openingStatusRaw === "con_anomalie"
      ? openingStatusRaw
      : null;

  return {
    openingStatus,
    completedChecks: readNumericField(directorChecks, "completed"),
    totalChecks: readNumericField(directorChecks, "total"),
    answeredTools: readNumericField(toolChecks, "answered"),
    totalTools: readNumericField(toolChecks, "total"),
    toolKoCount: readNumericField(toolChecks, "ko_count"),
    openingChecklistStatus:
      typeof haccp?.opening_checklist_status === "string"
        ? haccp.opening_checklist_status
        : null,
    missingAssetCount: readNumericField(haccp, "missing_asset_count"),
    outOfRangeAssetCount: readNumericField(haccp, "out_of_range_asset_count"),
  };
}

export function pickLatestServiceStartMemorySummary(
  items: MemoryContextItem[],
): ServiceStartMemorySummary | null {
  for (const item of items || []) {
    const summary = extractServiceStartMemorySummary(item);
    if (summary) return summary;
  }
  return null;
}

function buildStructuredMemorySummary(item: MemoryContextItem): string | null {
  const serviceStartSummary = extractServiceStartMemorySummary(item);
  if (serviceStartSummary) {
    const parts: string[] = [];

    if (serviceStartSummary.openingStatus === "con_anomalie") {
      parts.push("apertura con anomalie");
    } else if (serviceStartSummary.openingStatus === "regolare") {
      parts.push("apertura regolare");
    }

    if (serviceStartSummary.totalChecks > 0) {
      parts.push(
        `controlli direzione ${serviceStartSummary.completedChecks}/${serviceStartSummary.totalChecks}`,
      );
    }

    if (serviceStartSummary.totalTools > 0) {
      parts.push(
        `strumenti ${serviceStartSummary.answeredTools}/${serviceStartSummary.totalTools}`,
      );
    }

    if (serviceStartSummary.toolKoCount > 0) {
      parts.push(
        serviceStartSummary.toolKoCount === 1
          ? "1 criticita strumenti"
          : `${serviceStartSummary.toolKoCount} criticita strumenti`,
      );
    }

    if (
      serviceStartSummary.openingChecklistStatus &&
      serviceStartSummary.openingChecklistStatus !== "completed"
    ) {
      parts.push("HACCP da chiudere");
    }

    if (serviceStartSummary.missingAssetCount > 0) {
      parts.push(
        serviceStartSummary.missingAssetCount === 1
          ? "1 temperatura mancante"
          : `${serviceStartSummary.missingAssetCount} temperature mancanti`,
      );
    }

    if (serviceStartSummary.outOfRangeAssetCount > 0) {
      parts.push(
        serviceStartSummary.outOfRangeAssetCount === 1
          ? "1 asset fuori range"
          : `${serviceStartSummary.outOfRangeAssetCount} asset fuori range`,
      );
    }

    return parts.length ? parts.join(", ") : null;
  }

  return null;
}

const SUPABASE_URL =
  process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "";

const SUPABASE_SERVICE =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.SUPABASE_SERVICE_ROLE ||
  "";

function sbAdmin() {
  if (!SUPABASE_URL) throw new Error("Missing SUPABASE_URL");
  if (!SUPABASE_SERVICE) throw new Error("Missing SUPABASE_SERVICE_ROLE_KEY");
  return createClient(SUPABASE_URL, SUPABASE_SERVICE, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

export function normalizeMemoryKindLabel(kind?: string | null) {
  const k = String(kind || "").trim().toLowerCase();

  switch (k) {
    case "shift_opened":
      return "Inizio servizio";
    case "shift_closed":
      return "Fine servizio";
    case "handover_note":
      return "Passaggio consegne";
    case "briefing":
      return "Briefing";
    case "debrief":
      return "Debrief";

    case "haccp_alert":
      return "Alert HACCP";
    case "haccp_override":
      return "Override HACCP";
    case "haccp_followup":
      return "Follow-up HACCP";

    case "reorder_dispatched":
      return "Riordino";
    case "kpi_reservations":
      return "KPI Prenotazioni";
    case "kpi_pos_snapshot":
      return "KPI POS";
    case "ops_rule_execution":
      return "Regola operativa";
    case "staff_service_order_v2":
      return "Ordine di servizio";
    case "event_inquiry_confirmed":
      return "Evento";
    default:
      return k ? k.replace(/[_-]+/g, " ") : "Memoria";
  }
}

export function buildMemoryContextText(items: MemoryContextItem[]) {
  const rows = (items || [])
    .map((x) => ({
      kind: String(x.kind || "").trim() || null,
      title: String(x.title || "").trim(),
      summary: x.summary ? String(x.summary).trim() : null,
      details: x.details ? String(x.details).trim() : null,
      evidence: x.evidence ?? null,
      created_at: x.created_at ? String(x.created_at).trim() : null,
      service_date: x.service_date ? String(x.service_date).trim() : null,
    }))
    .filter((x) => x.title || x.summary || x.details);

  if (!rows.length) return "";

  const lines: string[] = ["MEMORY_CONTEXT_DEL_GIORNO"];
  const seen = new Set<string>();

  for (const row of rows.slice(0, 6)) {
    const label = normalizeMemoryKindLabel(row.kind);
    const dateLabel =
      row.service_date && /^\d{4}-\d{2}-\d{2}$/.test(row.service_date)
        ? row.service_date.slice(5)
        : "";
    const title = row.title;
    const summary = buildStructuredMemorySummary(row) || row.summary || row.details;
    const merged =
      title && summary && title.toLowerCase() !== summary.toLowerCase()
        ? `${title} — ${summary}`
        : title || summary || "";

    const clean = merged.replace(/\s+/g, " ").trim();
    if (!clean) continue;

    const dedupeKey = `${label}::${clean}`.toLowerCase();
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    lines.push(dateLabel ? `- [${label} ${dateLabel}] ${clean}` : `- [${label}] ${clean}`);
  }

  if (lines.length === 1) return "";

  lines.push("USA_QUESTO_CONTESTO");
  lines.push("- Usalo solo se aiuta davvero la risposta operativa del momento.");
  lines.push(
    "- Non trattarlo come prova assoluta se non è coerente con il contesto attuale.",
  );
  lines.push("- Non inventare sviluppi futuri partendo da memoria parziale.");

  return lines.join("\n");
}

export async function fetchMemoryContextSoft(opts: {
  restaurantId?: string | null;
  serviceDate?: string | null;
}): Promise<MemoryContextItem[]> {
  const restaurantId = String(opts.restaurantId || "").trim();
  const serviceDate = String(opts.serviceDate || "").trim();

  if (!restaurantId || !serviceDate) return [];

  try {
    const sb = sbAdmin();

    const { data, error } = await sb
      .from("ops_memory_items")
      .select("kind,title,summary,details,evidence,created_at,service_date")
      .eq("restaurant_id", restaurantId)
      .lte("service_date", serviceDate)
      .neq("kind", "briefing")
      .neq("kind", "debrief")
      .order("service_date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(12);

    if (error) {
      console.warn("fetchMemoryContextSoft error (ignored):", error.message);
      return [];
    }

    return ((data || []) as any[])
      .map((row) => ({
        kind: row?.kind ? String(row.kind) : null,
        title: String(row?.title || "").trim(),
        summary: row?.summary ? String(row.summary).trim() : null,
        details: row?.details ? String(row.details).trim() : null,
        evidence: row?.evidence ?? null,
        created_at: row?.created_at ? String(row.created_at) : null,
        service_date: row?.service_date ? String(row.service_date) : null,
      }))
      .filter((row) => row.title || row.summary || row.details);
  } catch (err) {
    console.warn("fetchMemoryContextSoft error (ignored):", err);
    return [];
  }
}
