import type { RestaurantStandardsContext } from "./assistant_restaurant_standards_context";

export type NoraTenantRestaurantConvergenceMode =
  | "off"
  | "standards_first"
  | "memory_first"
  | "live_tenant_frame"
  | "general_to_tenant";

export type TenantRestaurantMemoryItem = {
  kind?: string | null;
  title?: string | null;
  summary?: string | null;
  evidence?: unknown | null;
  service_date?: string | null;
};

export type NoraTenantRestaurantConvergence = {
  shouldUse: boolean;
  mode: NoraTenantRestaurantConvergenceMode;
  reason: string;
  anchors: string[];
  promptBlock: string;
};

type BuildNoraTenantRestaurantConvergenceArgs = {
  userMessage: string;
  restaurantId?: string | null;
  restaurantStandardsContext?: RestaurantStandardsContext | null;
  restaurantOperationsKnowledgeUsed?: boolean;
  memoryContextItems?: TenantRestaurantMemoryItem[] | null;
  memoryDayContextItems?: TenantRestaurantMemoryItem[] | null;
  directorContextUsed?: boolean;
  operationalSignalsUsed?: boolean;
};

function normalizeText(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function compactLine(value: unknown, maxChars = 150): string {
  const text = String(value || "").replace(/\s+/g, " ").trim();
  if (!text) return "";
  if (text.length <= maxChars) return text;
  return `${text.slice(0, Math.max(0, maxChars - 1)).trim()}…`;
}

function memoryItemLine(item: TenantRestaurantMemoryItem): string {
  const kind = compactLine(item.kind || "memory", 42);
  const title = compactLine(item.title, 80);
  const summary = compactLine(item.summary, 120);
  const date =
    typeof item.service_date === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(item.service_date)
      ? item.service_date
      : "";
  const merged =
    title && summary && title.toLowerCase() !== summary.toLowerCase()
      ? `${title} - ${summary}`
      : title || summary;

  return compactLine([kind, date, merged].filter(Boolean).join(": "), 180);
}

function pickMemoryLines(
  items: TenantRestaurantMemoryItem[] | null | undefined,
  limit: number,
): string[] {
  if (!Array.isArray(items) || items.length === 0) return [];

  return items
    .map(memoryItemLine)
    .filter(Boolean)
    .slice(0, limit);
}

function messageAsksTenantFrame(message: string): boolean {
  const normalized = normalizeText(message);

  return [
    "questo locale",
    "nostro locale",
    "mio locale",
    "nostro ristorante",
    "mio ristorante",
    "tenant",
    "standard del locale",
    "le nostre procedure",
    "il nostro menu",
    "la nostra cucina",
    "il nostro staff",
    "da noi",
    "per noi",
  ].some((hint) => normalized.includes(normalizeText(hint)));
}

function messageAsksRestaurantWork(message: string): boolean {
  const normalized = normalizeText(message);

  return [
    "ristorazione",
    "ristorante",
    "locale",
    "cucina",
    "sala",
    "staff",
    "turno",
    "menu",
    "scorte",
    "riordino",
    "evento",
    "delivery",
    "food cost",
    "margine",
    "recensione",
  ].some((hint) => normalized.includes(normalizeText(hint)));
}

export function buildNoraTenantRestaurantConvergence(
  args: BuildNoraTenantRestaurantConvergenceArgs,
): NoraTenantRestaurantConvergence {
  const standards = args.restaurantStandardsContext ?? null;
  const hasStandards = !!standards?.hasStandards;
  const continuityLines = pickMemoryLines(args.memoryContextItems, 3);
  const dayContextLines = pickMemoryLines(args.memoryDayContextItems, 2);
  const hasMemory = continuityLines.length > 0;
  const hasDayContext = dayContextLines.length > 0;
  const hasTenantFrame = messageAsksTenantFrame(args.userMessage);
  const hasRestaurantWork = messageAsksRestaurantWork(args.userMessage);
  const usesGeneralRestaurantKnowledge =
    !!args.restaurantOperationsKnowledgeUsed;
  const hasLiveContext =
    !!args.operationalSignalsUsed || !!args.directorContextUsed;

  const shouldUse =
    usesGeneralRestaurantKnowledge ||
    hasTenantFrame ||
    (hasRestaurantWork && (hasStandards || hasMemory || hasDayContext));

  if (!shouldUse) {
    return {
      shouldUse: false,
      mode: "off",
      reason: "no_tenant_restaurant_convergence_needed",
      anchors: [],
      promptBlock: "",
    };
  }

  const anchors: string[] = [];
  if (hasLiveContext) anchors.push("live_context");
  if (hasStandards) anchors.push("restaurant_standards");
  if (hasMemory) anchors.push("memory_continuity");
  if (hasDayContext) anchors.push("day_context");
  if (usesGeneralRestaurantKnowledge) anchors.push("restaurant_knowledge");
  if (args.restaurantId) anchors.push("tenant_scope");

  const mode: NoraTenantRestaurantConvergenceMode = hasStandards
    ? "standards_first"
    : hasMemory
      ? "memory_first"
      : hasLiveContext
        ? "live_tenant_frame"
        : "general_to_tenant";

  const reason =
    mode === "standards_first"
      ? "restaurant_standards_available"
      : mode === "memory_first"
        ? "tenant_memory_available"
        : mode === "live_tenant_frame"
          ? "live_context_available"
          : "general_knowledge_needs_tenant_landing";

  const standardLine = hasStandards
    ? `- standard_locale: presenti, confidence=${standards?.confidence || "low"}, dominant_type=${standards?.dominantType || "none"}, source_count=${standards?.sourceCount || 0}`
    : "- standard_locale: non presenti nel payload; non inventare procedure del locale.";

  const memoryBlock = continuityLines.length
    ? ["MEMORIA_TENANT_UTILE:", ...continuityLines.map((line) => `- ${line}`)]
    : ["MEMORIA_TENANT_UTILE:", "- Nessuna continuita operativa forte da usare come fonte primaria."];

  const dayBlock = dayContextLines.length
    ? ["DAY_CONTEXT_TENANT_UTILE:", ...dayContextLines.map((line) => `- ${line}`)]
    : ["DAY_CONTEXT_TENANT_UTILE:", "- Nessun day context forte da usare come prova primaria."];

  const promptBlock = [
    "NORA_TENANT_RESTAURANT_CONVERGENCE",
    `- mode: ${mode}`,
    `- reason: ${reason}`,
    `- tenant_scope: ${args.restaurantId ? "presente" : "non disponibile"}`,
    "- Scopo: quando usi sapere ristorativo generale, trasformalo in regia del singolo ristorante WePAX.",
    "- Gerarchia fonti: segnali live e Director > standard/procedure del locale > memoria di continuita > day context > sapere generale di ristorazione.",
    "- Se uno standard del locale esiste, usalo come stile/procedura del ristorante e non contraddirlo con sapere generico.",
    "- Se manca il dato del tenant, non inventare menu, prezzi, fornitori, margini, organico o procedure: indica cosa verificare nel locale.",
    "- Se usi sapere generale, chiudi sempre con una traduzione tenant: controllo adesso, presidio del turno, oppure cosa lasciare vivo per dopo.",
    "- Parla come AI proprietaria WePAX del locale: concreta, operativa, senza citare teoria se non serve al ristoratore.",
    standardLine,
    `- anchors: ${anchors.length ? anchors.join(", ") : "none"}`,
    "",
    ...memoryBlock,
    "",
    ...dayBlock,
  ].join("\n");

  return {
    shouldUse: true,
    mode,
    reason,
    anchors,
    promptBlock,
  };
}
