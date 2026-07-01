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

export type MemoryContextSplit = {
  continuityItems: MemoryContextItem[];
  operationalDayItems: MemoryContextItem[];
  noraStyleItems: MemoryContextItem[];
  noraLocalPreferenceItems: MemoryContextItem[];
  noraRecentCorrectionItems: MemoryContextItem[];
  recallRankSummary: string;
  continuityText: string;
  operationalDayText: string;
  noraStyleMemoryText: string;
  noraLocalPreferencesText: string;
  noraRecentCorrectionsText: string;
};

export type OperationalDayMemoryRiskPriority = "attention" | "urgent";

export type OperationalDayMemoryRiskFocus = "issues" | "special_notes";

export type OperationalDayMemoryRiskPromotion = {
  shouldPromote: boolean;
  priorityLevel: OperationalDayMemoryRiskPriority;
  focusKind: OperationalDayMemoryRiskFocus;
  sourceKind: string | null;
  sourceTitle: string | null;
  sourceServiceDate: string | null;
  sourceSummary: string | null;
  reasonLine: string;
  riskLine: string;
  nextActionLine: string;
  promptLine: string;
  facts: string[];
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

function safeLower(value: unknown) {
  return String(value || "").trim().toLowerCase();
}

function normalizeCompactText(value: unknown) {
  return String(value || "").replace(/\s+/g, " ").trim();
}

function normalizeRecallText(value: unknown) {
  return normalizeCompactText(value)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\p{N}\s-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function buildMemorySourceSummary(item: MemoryContextItem) {
  const structured = buildStructuredMemorySummary(item);
  const title = normalizeCompactText(item.title);
  const summary =
    structured ||
    normalizeCompactText(item.summary) ||
    normalizeCompactText(item.details);
  const merged =
    title && summary && safeLower(title) !== safeLower(summary)
      ? `${title} - ${summary}`
      : title || summary || "";

  return normalizeCompactText(merged);
}

function isSameServiceDate(
  item: MemoryContextItem,
  referenceServiceDate?: string | null,
) {
  const reference = String(referenceServiceDate || "").trim();
  const current = String(item.service_date || "").trim();

  if (!reference) return true;
  if (!current) return false;

  return current === reference;
}

function hasAnyKeyword(text: string, keywords: string[]) {
  return keywords.some((keyword) => text.includes(keyword));
}

function memoryCreatedMs(item: MemoryContextItem) {
  const parsed = Date.parse(String(item.created_at || ""));
  return Number.isFinite(parsed) ? parsed : 0;
}

function memoryServiceDateDistanceDays(item: MemoryContextItem, referenceDate?: string | null) {
  const serviceDate = String(item.service_date || "").trim();
  const reference = String(referenceDate || "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(serviceDate) || !/^\d{4}-\d{2}-\d{2}$/.test(reference)) {
    return null;
  }

  const serviceMs = Date.parse(`${serviceDate}T00:00:00.000Z`);
  const referenceMs = Date.parse(`${reference}T00:00:00.000Z`);
  if (!Number.isFinite(serviceMs) || !Number.isFinite(referenceMs)) return null;

  return Math.abs(Math.round((serviceMs - referenceMs) / 86_400_000));
}

function hasResolvedSignal(text: string) {
  return hasAnyKeyword(text, [
    "chius",
    "risolt",
    "completat",
    "rientrat",
    "sistemat",
    "confermato",
    "confermata",
  ]);
}

function classifyOperationalDayMemoryRisk(
  item: MemoryContextItem,
): OperationalDayMemoryRiskPromotion | null {
  const kind = safeLower(item.kind);
  const compactSummary = buildMemorySourceSummary(item);
  const text = safeLower(
    [compactSummary, item.summary, item.details].filter(Boolean).join(" "),
  );

  if (!text || hasResolvedSignal(text)) return null;

  const sourceTitle = compactSummary || normalizeCompactText(item.title) || null;
  const sourceKind = kind || null;
  const sourceServiceDate = normalizeCompactText(item.service_date) || null;

  if (
    kind === "haccp_alert" ||
    text.includes("alert haccp") ||
    text.includes("fuori range") ||
    text.includes("contamin")
  ) {
    const sourceLabel = sourceTitle || "alert HACCP del giorno";
    return {
      shouldPromote: true,
      priorityLevel: "urgent",
      focusKind: "special_notes",
      sourceKind,
      sourceTitle,
      sourceServiceDate,
      sourceSummary: compactSummary || null,
      reasonLine: `Dal diario operativo di oggi risulta un punto sensibile ancora aperto: ${sourceLabel}.`,
      riskLine:
        "Se lo lasci sullo sfondo rischi di sporcare il servizio o lasciare scoperto un passaggio sensibile del turno.",
      nextActionLine:
        "Verifica subito se il punto sensibile e ancora aperto, riallinea il reparto coinvolto e chiudilo prima di riallargarti.",
      promptLine: `PROMOZIONE_MEMORIA_GIORNO: rischio sensibile da riprendere subito (${sourceLabel}).`,
      facts: [
        "memory_day_risk=yes",
        "memory_day_risk_priority=urgent",
        "memory_day_risk_focus=special_notes",
        sourceKind ? `memory_day_risk_source_kind=${sourceKind}` : "",
        sourceTitle ? `memory_day_risk_source=${sourceTitle}` : "",
      ].filter(Boolean),
    };
  }

  if (
    kind === "haccp_override" ||
    kind === "ops_rule_execution" ||
    hasAnyKeyword(text, [
      "temperatur",
      "mancant",
      "criticit",
      "blocc",
      "saltat",
      "ritard",
      "guast",
      "fermo",
      "assenz",
    ])
  ) {
    const sourceLabel = sourceTitle || "criticita del giorno";
    const focusKind =
      kind === "haccp_override" || text.includes("temperatur")
        ? ("special_notes" as const)
        : ("issues" as const);

    return {
      shouldPromote: true,
      priorityLevel: "attention",
      focusKind,
      sourceKind,
      sourceTitle,
      sourceServiceDate,
      sourceSummary: compactSummary || null,
      reasonLine:
        focusKind === "special_notes"
          ? `Dal diario operativo di oggi emerge un presidio sensibile che merita verifica adesso: ${sourceLabel}.`
          : `Dal diario operativo di oggi emerge una criticita che puo essere ancora viva sul turno: ${sourceLabel}.`,
      riskLine:
        focusKind === "special_notes"
          ? "Se resta solo come sfondo, rischi di perdere un dettaglio sensibile che poi rientra nel servizio nel momento peggiore."
          : "Se resta appesa come semplice storico, rischia di rientrare nel turno come nodo latente invece che come punto gia chiuso.",
      nextActionLine:
        focusKind === "special_notes"
          ? "Controlla subito se il presidio sensibile e ancora aperto e rimetti tutti allineati prima di andare oltre."
          : "Verifica se la criticita e ancora aperta, chiarisci il proprietario del punto e chiudila prima di cambiare fronte.",
      promptLine:
        focusKind === "special_notes"
          ? `PROMOZIONE_MEMORIA_GIORNO: presidio sensibile del giorno da verificare adesso (${sourceLabel}).`
          : `PROMOZIONE_MEMORIA_GIORNO: criticita del giorno da riprendere adesso (${sourceLabel}).`,
      facts: [
        "memory_day_risk=yes",
        "memory_day_risk_priority=attention",
        `memory_day_risk_focus=${focusKind}`,
        sourceKind ? `memory_day_risk_source_kind=${sourceKind}` : "",
        sourceTitle ? `memory_day_risk_source=${sourceTitle}` : "",
      ].filter(Boolean),
    };
  }

  return null;
}

export function buildOperationalDayMemoryRiskPromotion(args: {
  items: MemoryContextItem[];
  serviceDate?: string | null;
}): OperationalDayMemoryRiskPromotion | null {
  const items = Array.isArray(args.items) ? args.items : [];
  const serviceDate = String(args.serviceDate || "").trim();

  let fallbackCandidate: OperationalDayMemoryRiskPromotion | null = null;

  for (const item of items) {
    if (!isSameServiceDate(item, serviceDate)) continue;

    const candidate = classifyOperationalDayMemoryRisk(item);
    if (!candidate?.shouldPromote) continue;

    if (candidate.priorityLevel === "urgent") {
      return candidate;
    }

    if (!fallbackCandidate) {
      fallbackCandidate = candidate;
    }
  }

  return fallbackCandidate;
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

const PERSISTENT_OPERATIONAL_MEMORY_KINDS = [
  "event_inquiry_confirmed",
  "staff_service_order_v2",
  "reorder_dispatched",
  "handover_note",
  "haccp_followup",
  "nora_operational_reminder",
  "shift_closed",
  "debrief",
  "nora_persistent_operational_decision",
  "nora_recent_conversation_turn",
  "nora_style_preference",
  "nora_local_preference",
  "nora_procedure_preference",
  "nora_forbidden_phrase",
];

const NORA_PREFERENCE_MEMORY_KINDS = [
  "nora_style_preference",
  "nora_local_preference",
  "nora_procedure_preference",
  "nora_forbidden_phrase",
];

const MEMORY_CONTEXT_CACHE_TTL_MS = 15_000;
const MEMORY_CONTEXT_CACHE_MAX_ENTRIES = 80;

type MemoryContextCacheEntry = {
  expiresAt: number;
  items: MemoryContextItem[];
};

function cloneMemoryContextItems(items: MemoryContextItem[]) {
  return items.map((item) => ({ ...item }));
}

function getMemoryContextCache() {
  const globalCache = globalThis as typeof globalThis & {
    __WEPAX_NORA_MEMORY_CONTEXT_CACHE__?: Map<string, MemoryContextCacheEntry>;
  };

  if (!globalCache.__WEPAX_NORA_MEMORY_CONTEXT_CACHE__) {
    globalCache.__WEPAX_NORA_MEMORY_CONTEXT_CACHE__ = new Map();
  }

  return globalCache.__WEPAX_NORA_MEMORY_CONTEXT_CACHE__;
}

function buildMemoryContextCacheKey(restaurantId: string, serviceDate: string) {
  return `${restaurantId}::${serviceDate}`;
}

function readMemoryContextCache(cacheKey: string) {
  const cache = getMemoryContextCache();
  const cached = cache.get(cacheKey);
  if (!cached) return null;

  if (cached.expiresAt <= Date.now()) {
    cache.delete(cacheKey);
    return null;
  }

  return cloneMemoryContextItems(cached.items);
}

function writeMemoryContextCache(cacheKey: string, items: MemoryContextItem[]) {
  const cache = getMemoryContextCache();

  while (cache.size >= MEMORY_CONTEXT_CACHE_MAX_ENTRIES) {
    const firstKey = cache.keys().next().value;
    if (!firstKey) break;
    cache.delete(firstKey);
  }

  cache.set(cacheKey, {
    expiresAt: Date.now() + MEMORY_CONTEXT_CACHE_TTL_MS,
    items: cloneMemoryContextItems(items),
  });
}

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

function normalizeMemoryRow(row: any): MemoryContextItem {
  return {
    kind: row?.kind ? String(row.kind) : null,
    title: String(row?.title || "").trim(),
    summary: row?.summary ? String(row.summary).trim() : null,
    details: row?.details ? String(row.details).trim() : null,
    evidence: row?.evidence ?? null,
    created_at: row?.created_at ? String(row.created_at) : null,
    service_date: row?.service_date ? String(row.service_date) : null,
  };
}

function memoryItemDedupeKey(item: MemoryContextItem) {
  return [
    item.kind || "",
    item.service_date || "",
    item.created_at || "",
    item.title || "",
    item.summary || "",
  ]
    .join("::")
    .toLowerCase();
}

function addDaysToISODate(date: string, days: number) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return "";

  const [year, month, day] = date.split("-").map(Number);
  if (!year || !month || !day) return "";

  const d = new Date(Date.UTC(year, month - 1, day));
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function buildPersistentOperationalMemoryWindow(serviceDate: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(serviceDate)) {
    return { from: "", to: "" };
  }

  return {
    from: addDaysToISODate(serviceDate, -2),
    to: addDaysToISODate(serviceDate, 21),
  };
}

function mergeMemoryItems(
  baseItems: MemoryContextItem[],
  carryoverItems: MemoryContextItem[],
  limit = 24,
) {
  const seen = new Set<string>();
  const out: MemoryContextItem[] = [];

  for (const item of [...baseItems, ...carryoverItems]) {
    if (!item.title && !item.summary && !item.details) continue;

    const key = memoryItemDedupeKey(item);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }

  return out.slice(0, Math.max(1, limit));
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
    case "nora_persistent_operational_decision":
      return "Decisione Nora";
    case "nora_recent_conversation_turn":
      return "Filo Nora";
    case "nora_style_preference":
      return "Stile Nora";
    case "nora_local_preference":
      return "Preferenza locale";
    case "nora_procedure_preference":
      return "Procedura locale";
    case "nora_forbidden_phrase":
      return "Da evitare";
    case "nora_operational_reminder":
      return "Follow-up Nora";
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

function isContinuityMemoryKind(kind?: string | null) {
  const normalized = String(kind || "").trim().toLowerCase();
  return (
    normalized === "handover_note" ||
    normalized === "briefing" ||
    normalized === "debrief" ||
    normalized === "shift_opened" ||
    normalized === "shift_closed" ||
    normalized === "haccp_followup" ||
    normalized === "nora_operational_reminder" ||
    normalized === "nora_persistent_operational_decision" ||
    normalized === "nora_recent_conversation_turn" ||
    isNoraCorrectionMemoryKind(normalized)
  );
}

function isNoraCorrectionMemoryKind(kind?: string | null) {
  const normalized = String(kind || "").trim().toLowerCase();
  return (
    normalized === "nora_style_preference" ||
    normalized === "nora_local_preference" ||
    normalized === "nora_procedure_preference" ||
    normalized === "nora_forbidden_phrase"
  );
}

function getEvidenceStatus(item: MemoryContextItem) {
  const evidence = asRecord(item.evidence);
  return safeLower(evidence?.status);
}

function isApprovedNoraCorrectionMemory(item: MemoryContextItem) {
  if (!isNoraCorrectionMemoryKind(item.kind)) return false;
  const status = getEvidenceStatus(item);
  return !status || status === "approved" || status === "active";
}

function buildNoraMemorySpecificBlock(args: {
  title: "NORA_STYLE_MEMORY" | "NORA_LOCAL_PREFERENCES" | "NORA_RECENT_CORRECTIONS";
  items: MemoryContextItem[];
  limit: number;
  instructionLines: string[];
}) {
  const items = (args.items || []).filter(isApprovedNoraCorrectionMemory);
  if (!items.length) return "";

  const lines: string[] = [args.title];
  const seen = new Set<string>();

  for (const row of items.slice(0, args.limit)) {
    const label = normalizeMemoryKindLabel(row.kind);
    const title = normalizeCompactText(row.title);
    const summary = normalizeCompactText(row.summary) || normalizeCompactText(row.details);
    const merged =
      title && summary && safeLower(title) !== safeLower(summary)
        ? `${title} - ${summary}`
        : title || summary || "";
    const clean = normalizeCompactText(merged);
    if (!clean) continue;

    const dedupeKey = `${label}::${clean}`.toLowerCase();
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);
    lines.push(`- [${label}] ${clean}`);
  }

  if (lines.length === 1) return "";
  lines.push(...args.instructionLines);
  return lines.join("\n");
}

export function buildNoraStyleMemoryText(items: MemoryContextItem[]) {
  return buildNoraMemorySpecificBlock({
    title: "NORA_STYLE_MEMORY",
    items: (items || []).filter((item) =>
      ["nora_style_preference", "nora_forbidden_phrase"].includes(
        String(item.kind || "").trim().toLowerCase(),
      ),
    ),
    limit: 4,
    instructionLines: [
      "USA_QUESTO_CONTESTO",
      "- Applica queste preferenze al modo in cui Nora parla al ristoratore o prepara testi.",
      "- Non citarle come debug e non esagerarle se il messaggio attuale richiede altro.",
    ],
  });
}

export function buildNoraLocalPreferencesText(items: MemoryContextItem[]) {
  return buildNoraMemorySpecificBlock({
    title: "NORA_LOCAL_PREFERENCES",
    items: (items || []).filter((item) =>
      ["nora_local_preference", "nora_procedure_preference"].includes(
        String(item.kind || "").trim().toLowerCase(),
      ),
    ),
    limit: 4,
    instructionLines: [
      "USA_QUESTO_CONTESTO",
      "- Usalo come preferenza del locale, non come norma generale.",
      "- Se confligge con dati live, standard approvati o tema regolato, resta prudente e chiedi conferma.",
    ],
  });
}

export function buildNoraRecentCorrectionsText(items: MemoryContextItem[]) {
  return buildNoraMemorySpecificBlock({
    title: "NORA_RECENT_CORRECTIONS",
    items: (items || []).filter((item) =>
      isNoraCorrectionMemoryKind(item.kind),
    ),
    limit: 3,
    instructionLines: [
      "USA_QUESTO_CONTESTO",
      "- Sono correzioni recenti del titolare: usale per non ripetere lo stesso errore di tono o procedura.",
      "- Non dire che le hai appena salvate se non arrivano dal writer del turno corrente.",
    ],
  });
}

function hasNoraPersistentDecisionMemory(items: MemoryContextItem[]) {
  return (items || []).some(
    (item) =>
      String(item.kind || "").trim().toLowerCase() ===
      "nora_persistent_operational_decision",
  );
}

function detectRecallDomains(userMessage?: string | null) {
  const text = normalizeRecallText(userMessage);
  const domains = new Set<string>();

  if (!text) return domains;

  if (hasAnyKeyword(text, ["preventiv", "festa", "evento", "banchetto", "compleanno"])) {
    domains.add("events");
  }
  if (hasAnyKeyword(text, ["prenotaz", "tavol", "sala", "check in", "arriv"])) {
    domains.add("front_office");
  }
  if (hasAnyKeyword(text, ["staff", "turn", "squadra", "camerier", "repart"])) {
    domains.add("staff");
  }
  if (hasAnyKeyword(text, ["riordin", "fornitor", "acquist", "scort", "magazz"])) {
    domains.add("reorders");
  }
  if (hasAnyKeyword(text, ["haccp", "temperatur", "pulizi", "sanific"])) {
    domains.add("haccp");
  }
  if (hasAnyKeyword(text, ["menu", "piatt", "carta", "allergen", "prezz"])) {
    domains.add("menu");
  }
  if (hasAnyKeyword(text, ["tono", "parla", "scrivi", "cliente", "messaggio", "whatsapp"])) {
    domains.add("voice");
  }
  if (hasAnyKeyword(text, ["telefon", "chiamat", "centralino"])) {
    domains.add("phone");
  }

  return domains;
}

function memoryDomains(item: MemoryContextItem) {
  const text = normalizeRecallText(
    [item.kind, item.title, item.summary, item.details].filter(Boolean).join(" "),
  );
  const domains = new Set<string>();

  if (hasAnyKeyword(text, ["event", "festa", "preventiv", "banchetto"])) domains.add("events");
  if (hasAnyKeyword(text, ["prenotaz", "tavol", "sala", "check in", "arriv"])) {
    domains.add("front_office");
  }
  if (hasAnyKeyword(text, ["staff", "turn", "squadra", "repart", "ordine di servizio"])) {
    domains.add("staff");
  }
  if (hasAnyKeyword(text, ["riordin", "fornitor", "acquist", "scort"])) domains.add("reorders");
  if (hasAnyKeyword(text, ["haccp", "temperatur", "pulizi", "sanific"])) domains.add("haccp");
  if (hasAnyKeyword(text, ["menu", "piatt", "carta", "allergen", "prezz"])) domains.add("menu");
  if (isNoraCorrectionMemoryKind(item.kind) || hasAnyKeyword(text, ["tono", "stile", "parla", "scrivi"])) {
    domains.add("voice");
  }
  if (hasAnyKeyword(text, ["telefon", "chiamat", "centralino"])) domains.add("phone");

  return domains;
}

function tokenOverlapScore(userMessage: string, item: MemoryContextItem) {
  const userTokens = normalizeRecallText(userMessage)
    .split(" ")
    .filter((token) => token.length >= 4);
  if (!userTokens.length) return 0;

  const itemText = normalizeRecallText(
    [item.title, item.summary, item.details].filter(Boolean).join(" "),
  );
  let hits = 0;
  const seen = new Set<string>();

  for (const token of userTokens) {
    if (seen.has(token)) continue;
    seen.add(token);
    if (itemText.includes(token)) hits += 1;
  }

  return Math.min(10, hits * 2);
}

function memoryRecallScore(args: {
  item: MemoryContextItem;
  userMessage?: string | null;
  referenceServiceDate?: string | null;
}) {
  const item = args.item;
  const kind = safeLower(item.kind);
  const text = safeLower(
    [item.title, item.summary, item.details].filter(Boolean).join(" "),
  );
  let score = 0;
  const reasons: string[] = [];

  if (isNoraCorrectionMemoryKind(kind)) {
    score += 45;
    reasons.push("nora_preference");
  }

  if (kind === "nora_forbidden_phrase") {
    score += 15;
    reasons.push("forbidden_phrase");
  }

  if (kind === "nora_persistent_operational_decision") {
    score += 24;
    reasons.push("persistent_decision");
  }

  if (kind === "nora_recent_conversation_turn") {
    score += 20;
    reasons.push("recent_conversation_turn");
  }

  if (["handover_note", "briefing", "staff_service_order_v2", "nora_operational_reminder"].includes(kind)) {
    score += 15;
    reasons.push("continuity_kind");
  }

  if (hasResolvedSignal(text)) {
    score -= 18;
    reasons.push("resolved_downrank");
  }

  const requestedDomains = detectRecallDomains(args.userMessage);
  const itemDomainSet = memoryDomains(item);
  const domainHits = [...requestedDomains].filter((domain) => itemDomainSet.has(domain));
  if (domainHits.length) {
    score += 18 + domainHits.length * 4;
    reasons.push(`domain:${domainHits.join(",")}`);
  }

  const overlap = tokenOverlapScore(String(args.userMessage || ""), item);
  if (overlap) {
    score += overlap;
    reasons.push("text_overlap");
  }

  const distance = memoryServiceDateDistanceDays(item, args.referenceServiceDate);
  if (distance === 0) {
    score += 8;
    reasons.push("same_service_date");
  } else if (typeof distance === "number" && distance <= 2) {
    score += 4;
    reasons.push("near_service_date");
  } else if (typeof distance === "number" && distance > 21) {
    score -= 8;
    reasons.push("old_service_date");
  }

  if (!item.service_date && isNoraCorrectionMemoryKind(kind)) {
    score += 7;
    reasons.push("standing_preference");
  }

  const createdMs = memoryCreatedMs(item);
  if (createdMs > 0) {
    const ageDays = Math.max(0, (Date.now() - createdMs) / 86_400_000);
    if (ageDays <= 7) {
      score += 6;
      reasons.push("recent");
    } else if (ageDays > 90 && !isNoraCorrectionMemoryKind(kind)) {
      score -= 6;
      reasons.push("old_created_at");
    }
  }

  return { score, reasons };
}

function rankMemoryItems(args: {
  items: MemoryContextItem[];
  userMessage?: string | null;
  referenceServiceDate?: string | null;
}) {
  return (args.items || [])
    .map((item, index) => ({
      item,
      index,
      rank: memoryRecallScore({
        item,
        userMessage: args.userMessage,
        referenceServiceDate: args.referenceServiceDate,
      }),
    }))
    .sort((a, b) => {
      if (b.rank.score !== a.rank.score) return b.rank.score - a.rank.score;
      return memoryCreatedMs(b.item) - memoryCreatedMs(a.item) || a.index - b.index;
    })
    .map((entry) => entry.item);
}

function buildRecallRankSummary(args: {
  continuityItems: MemoryContextItem[];
  operationalDayItems: MemoryContextItem[];
  noraRecentCorrectionItems: MemoryContextItem[];
  userMessage?: string | null;
}) {
  const domains = [...detectRecallDomains(args.userMessage)];
  const leadKinds = args.continuityItems
    .slice(0, 4)
    .map((item) => safeLower(item.kind) || "memory")
    .join(",");

  return [
    `domains=${domains.length ? domains.join(",") : "none"}`,
    `continuity=${args.continuityItems.length}`,
    `day=${args.operationalDayItems.length}`,
    `corrections=${args.noraRecentCorrectionItems.length}`,
    leadKinds ? `lead=${leadKinds}` : "",
  ]
    .filter(Boolean)
    .join("; ");
}

export function buildMemoryContinuityContextText(items: MemoryContextItem[]) {
  const continuityItems = (items || []).filter(
    (item) =>
      isContinuityMemoryKind(item.kind) &&
      !isNoraCorrectionMemoryKind(item.kind),
  );
  if (!continuityItems.length) return "";

  const lines: string[] = ["MEMORIA_CONTINUITA_OPERATIVA"];
  const seen = new Set<string>();

  for (const row of continuityItems.slice(0, 4)) {
    const label = normalizeMemoryKindLabel(row.kind);
    const dateLabel =
      row.service_date && /^\d{4}-\d{2}-\d{2}$/.test(row.service_date)
        ? row.service_date.slice(5)
        : "";
    const title = String(row.title || "").trim();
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
  lines.push("- Usalo solo per riprendere un filo operativo gia aperto o un passaggio di consegne utile.");
  lines.push("- Se il presente dice altro, il live del momento resta davanti.");
  if (hasNoraPersistentDecisionMemory(continuityItems)) {
    lines.push(
      "- Le decisioni Nora qui presenti sono memoria gia salvata dal sistema: puoi riprenderle come punti aperti, ma non dire che le hai appena salvate ora.",
    );
    lines.push(
      "- Se l'utente chiede cosa resta vivo, parti da queste decisioni solo quando sono coerenti con ristorante, data e modulo attuale.",
    );
  }

  return lines.join("\n");
}

export function splitMemoryContext(
  items: MemoryContextItem[],
  opts: {
    userMessage?: string | null;
    referenceServiceDate?: string | null;
  } = {},
): MemoryContextSplit {
  const continuityItems = rankMemoryItems({
    items: (items || []).filter((item) => isContinuityMemoryKind(item.kind)),
    userMessage: opts.userMessage,
    referenceServiceDate: opts.referenceServiceDate,
  });
  const operationalDayItems = rankMemoryItems({
    items: (items || []).filter((item) => !isContinuityMemoryKind(item.kind)),
    userMessage: opts.userMessage,
    referenceServiceDate: opts.referenceServiceDate,
  });
  const noraStyleItems = rankMemoryItems({
    items: continuityItems.filter((item) =>
      ["nora_style_preference", "nora_forbidden_phrase"].includes(
        String(item.kind || "").trim().toLowerCase(),
      ),
    ),
    userMessage: opts.userMessage,
    referenceServiceDate: opts.referenceServiceDate,
  });
  const noraLocalPreferenceItems = rankMemoryItems({
    items: continuityItems.filter((item) =>
      ["nora_local_preference", "nora_procedure_preference"].includes(
        String(item.kind || "").trim().toLowerCase(),
      ),
    ),
    userMessage: opts.userMessage,
    referenceServiceDate: opts.referenceServiceDate,
  });
  const noraRecentCorrectionItems = rankMemoryItems({
    items: continuityItems.filter((item) => isNoraCorrectionMemoryKind(item.kind)),
    userMessage: opts.userMessage,
    referenceServiceDate: opts.referenceServiceDate,
  });

  const noraStyleMemoryText = buildNoraStyleMemoryText(noraStyleItems);
  const noraLocalPreferencesText = buildNoraLocalPreferencesText(
    noraLocalPreferenceItems,
  );
  const noraRecentCorrectionsText = buildNoraRecentCorrectionsText(
    noraRecentCorrectionItems,
  );
  const continuityText = [
    buildMemoryContinuityContextText(continuityItems),
    noraStyleMemoryText,
    noraLocalPreferencesText,
    noraRecentCorrectionsText,
  ]
    .filter(Boolean)
    .join("\n\n");

  return {
    continuityItems,
    operationalDayItems,
    noraStyleItems,
    noraLocalPreferenceItems,
    noraRecentCorrectionItems,
    recallRankSummary: buildRecallRankSummary({
      continuityItems,
      operationalDayItems,
      noraRecentCorrectionItems,
      userMessage: opts.userMessage,
    }),
    continuityText,
    operationalDayText: buildMemoryContextText(operationalDayItems),
    noraStyleMemoryText,
    noraLocalPreferencesText,
    noraRecentCorrectionsText,
  };
}

export async function fetchMemoryContextSoft(opts: {
  restaurantId?: string | null;
  serviceDate?: string | null;
}): Promise<MemoryContextItem[]> {
  const restaurantId = String(opts.restaurantId || "").trim();
  const serviceDate = String(opts.serviceDate || "").trim();

  if (!restaurantId || !serviceDate) return [];

  const cacheKey = buildMemoryContextCacheKey(restaurantId, serviceDate);
  const cached = readMemoryContextCache(cacheKey);
  if (cached) return cached;

  try {
    const sb = sbAdmin();
    const persistentWindow = buildPersistentOperationalMemoryWindow(serviceDate);

    const baseMemoryPromise = sb
      .from("ops_memory_items")
      .select("kind,title,summary,details,evidence,created_at,service_date")
      .eq("restaurant_id", restaurantId)
      .lte("service_date", serviceDate)
      .order("service_date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(12);

    const persistentCarryoverPromise =
      persistentWindow.from && persistentWindow.to
        ? sb
            .from("ops_memory_items")
            .select("kind,title,summary,details,evidence,created_at,service_date")
            .eq("restaurant_id", restaurantId)
            .in("kind", PERSISTENT_OPERATIONAL_MEMORY_KINDS)
            .gte("service_date", persistentWindow.from)
            .lte("service_date", persistentWindow.to)
            .order("service_date", { ascending: true })
            .order("created_at", { ascending: false })
            .limit(10)
        : Promise.resolve({ data: [], error: null });

    const noraPreferenceMemoryPromise = sb
      .from("ops_memory_items")
      .select("kind,title,summary,details,evidence,created_at,service_date")
      .eq("restaurant_id", restaurantId)
      .in("kind", NORA_PREFERENCE_MEMORY_KINDS)
      .order("created_at", { ascending: false })
      .limit(12);

    const [baseMemory, persistentCarryover, noraPreferenceMemory] =
      await Promise.all([
        baseMemoryPromise,
        persistentCarryoverPromise,
        noraPreferenceMemoryPromise,
      ]);

    if (baseMemory.error) {
      console.warn(
        "fetchMemoryContextSoft error (ignored):",
        baseMemory.error.message,
      );
      return [];
    }

    if (persistentCarryover.error) {
      console.warn(
        "fetchMemoryContextSoft carryover error (ignored):",
        persistentCarryover.error.message,
      );
    }

    if (noraPreferenceMemory.error) {
      console.warn(
        "fetchMemoryContextSoft nora preference error (ignored):",
        noraPreferenceMemory.error.message,
      );
    }

    const baseItems = ((baseMemory.data || []) as any[])
      .map(normalizeMemoryRow)
      .filter((row) => row.title || row.summary || row.details);
    const carryoverItems = ((persistentCarryover.data || []) as any[])
      .map(normalizeMemoryRow)
      .filter((row) => row.title || row.summary || row.details);
    const noraPreferenceItems = ((noraPreferenceMemory.data || []) as any[])
      .map(normalizeMemoryRow)
      .filter((row) => row.title || row.summary || row.details);

    const mergedItems = mergeMemoryItems(
      noraPreferenceItems,
      mergeMemoryItems(baseItems, carryoverItems),
      36,
    );

    writeMemoryContextCache(cacheKey, mergedItems);
    return mergedItems;
  } catch (err) {
    console.warn("fetchMemoryContextSoft error (ignored):", err);
    return [];
  }
}
