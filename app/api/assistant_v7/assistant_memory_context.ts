import { createClient } from "@supabase/supabase-js";

export type MemoryContextItem = {
  kind: string | null;
  title: string;
  summary: string | null;
  created_at: string | null;
  service_date: string | null;
};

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
      created_at: x.created_at ? String(x.created_at).trim() : null,
      service_date: x.service_date ? String(x.service_date).trim() : null,
    }))
    .filter((x) => x.title || x.summary);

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
    const summary = row.summary;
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
      .select("kind,title,summary,created_at,service_date")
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
        created_at: row?.created_at ? String(row.created_at) : null,
        service_date: row?.service_date ? String(row.service_date) : null,
      }))
      .filter((row) => row.title || row.summary);
  } catch (err) {
    console.warn("fetchMemoryContextSoft error (ignored):", err);
    return [];
  }
}
