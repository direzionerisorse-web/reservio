// app/api/assistant_v7/assistant_restaurant_standards_context.ts
// Nora Restaurant Standards Context V1
// Costruisce una corsia separata e tenant-safe per gli standard operativi
// del locale, senza mischiarli con grounding live, recent memory o normativa.

import type { DocsAssistSource } from "./assistant_docs_context";

export type RestaurantStandardsConfidence = "low" | "medium" | "high";

export type RestaurantStandardsContext = {
  enabled: boolean;
  hasStandards: boolean;
  confidence: RestaurantStandardsConfidence;
  sourceCount: number;
  sourceLabels: string[];
  text: string;
};

type BuildRestaurantStandardsContextArgs = {
  restaurantId?: string | null;
  docsSources?: DocsAssistSource[] | null;
  maxSources?: number;
  maxChars?: number;
};

type RestaurantStandardType =
  | "service_sequence"
  | "opening"
  | "closing"
  | "haccp"
  | "cleaning"
  | "mise_en_place"
  | "hospitality"
  | "roles"
  | "generic";

type RankedStandardSource = {
  source: unknown;
  score: number;
  label: string;
  standardType: RestaurantStandardType;
  dedupKey: string;
};

const STANDARDS_KEYWORDS = [
  "standard",
  "standards",
  "procedura",
  "procedure",
  "operativo",
  "operativa",
  "operativi",
  "operational",
  "servizio",
  "sala",
  "cucina",
  "accoglienza",
  "mise en place",
  "mise-en-place",
  "bon ton",
  "galateo",
  "apertura",
  "chiusura",
  "pass",
  "comande",
  "riordino",
  "pulizia",
  "haccp",
  "responsabile",
  "turno",
  "cliente",
  "ospitalità",
  "hospitality",
  "regole",
  "linee guida",
  "checklist",
  "sequenza di servizio",
];

const GENERIC_DOC_KEYWORDS = [
  "policy",
  "policies",
  "privacy",
  "cookie",
  "cookies",
  "marketing",
  "brand",
  "commerciale",
  "commerciali",
  "contratto",
  "contratti",
  "ccnl",
  "busta paga",
  "paghe",
  "assunzione",
  "assunzioni",
  "licenziamento",
  "licenziamenti",
  "gdpr",
  "legale",
  "normativa",
  "normative",
  "manuale utente",
  "guida utente",
  "software",
  "dashboard",
  "roadmap",
  "release notes",
  "changelog",
  "bug",
  "ticket",
  "prompt",
  "ai",
];

const SERVICE_SEQUENCE_KEYWORDS = [
  "sequenza di servizio",
  "ordine di servizio",
  "presa comanda",
  "comande",
  "pass",
  "servizio al tavolo",
  "sbarazzo",
  "conto",
];

const OPENING_KEYWORDS = [
  "apertura",
  "inizio servizio",
  "pre servizio",
  "pre-servizio",
  "prima del servizio",
];

const CLOSING_KEYWORDS = [
  "chiusura",
  "fine servizio",
  "post servizio",
  "post-servizio",
  "chiusura turno",
];

const HACCP_KEYWORDS = [
  "haccp",
  "temperatura",
  "temperature",
  "tracciabilità",
  "sanificazione",
  "frigorifero",
  "abbattitore",
  "allergeni",
];

const CLEANING_KEYWORDS = [
  "pulizia",
  "sanificazione",
  "detersione",
  "igiene",
  "lavaggio",
];

const MISE_EN_PLACE_KEYWORDS = [
  "mise en place",
  "mise-en-place",
  "apparecchiatura",
  "apparecchiare",
  "coperti",
  "posateria",
  "bicchieri",
  "tovagliato",
];

const HOSPITALITY_KEYWORDS = [
  "accoglienza",
  "ospitalità",
  "bon ton",
  "galateo",
  "cliente",
  "guest experience",
  "benvenuto",
];

const ROLE_KEYWORDS = [
  "responsabile",
  "caposala",
  "chef de rang",
  "commis",
  "turno",
  "ruolo",
  "ruoli",
  "mansione",
  "mansioni",
];

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function pickString(...values: unknown[]): string {
  for (const value of values) {
    if (typeof value === "string") {
      const normalized = value.trim();
      if (normalized) return normalized;
    }
  }
  return "";
}

function normalizeText(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

function truncateText(value: string, maxChars: number): string {
  if (value.length <= maxChars) return value;
  return `${value.slice(0, Math.max(0, maxChars - 1)).trim()}…`;
}

function safeLower(value: string): string {
  return value.toLocaleLowerCase("it-IT");
}

function countKeywordHits(text: string, keywords: string[]): number {
  const lower = safeLower(text);
  let hits = 0;

  for (const keyword of keywords) {
    if (lower.includes(keyword)) hits += 1;
  }

  return hits;
}

function keywordScore(text: string): number {
  return countKeywordHits(text, STANDARDS_KEYWORDS);
}

function genericDocPenalty(text: string): number {
  return countKeywordHits(text, GENERIC_DOC_KEYWORDS);
}

function extractMetadata(source: unknown): Record<string, unknown> | null {
  const rec = asRecord(source);
  if (!rec) return null;
  return asRecord(rec.metadata);
}

function extractRestaurantId(source: unknown): string {
  const rec = asRecord(source);
  const meta = extractMetadata(source);

  return pickString(
    rec?.restaurant_id,
    rec?.restaurantId,
    meta?.restaurant_id,
    meta?.restaurantId,
  );
}

function extractTitle(source: unknown): string {
  const rec = asRecord(source);
  const meta = extractMetadata(source);

  return pickString(
    rec?.title,
    rec?.name,
    rec?.label,
    meta?.title,
    meta?.name,
    meta?.label,
    meta?.document_title,
    meta?.doc_title,
    meta?.filename,
    meta?.file_name,
    "Fonte locale",
  );
}

function extractBody(source: unknown): string {
  const rec = asRecord(source);
  const meta = extractMetadata(source);

  const direct = pickString(
    rec?.content,
    rec?.text,
    rec?.chunk_text,
    rec?.body,
    rec?.excerpt,
    rec?.summary,
  );

  if (direct) return normalizeText(direct);

  return normalizeText(
    pickString(
      meta?.content,
      meta?.text,
      meta?.chunk_text,
      meta?.body,
      meta?.excerpt,
      meta?.summary,
      meta?.notes,
      meta?.description,
    ),
  );
}

function extractKind(source: unknown): string {
  const rec = asRecord(source);
  const meta = extractMetadata(source);

  return safeLower(
    pickString(
      rec?.kind,
      rec?.type,
      rec?.source_type,
      rec?.scope,
      meta?.kind,
      meta?.type,
      meta?.source_type,
      meta?.scope,
    ),
  );
}

function normalizeDedupFragment(value: string): string {
  return safeLower(value)
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function buildBodyFingerprint(body: string): string {
  const normalized = normalizeDedupFragment(body);
  if (!normalized) return "";
  return normalized.slice(0, 220);
}

function buildDedupKey(source: unknown, standardType: RestaurantStandardType): string {
  const title = normalizeDedupFragment(extractTitle(source));
  const body = buildBodyFingerprint(extractBody(source));

  if (title && body) return `${standardType}::${title}::${body}`;
  if (title) return `${standardType}::${title}`;
  if (body) return `${standardType}::${body}`;
  return `${standardType}::fonte-locale`;
}

function buildSourceLabel(
  source: unknown,
  standardType: RestaurantStandardType,
): string {
  const title = extractTitle(source);
  const kind = extractKind(source);
  const typeLabel = standardTypeLabel(standardType);

  if (!kind) return `${title} · ${typeLabel}`;
  return `${title} · ${kind} · ${typeLabel}`;
}

function isRestaurantScoped(
  source: unknown,
  restaurantId?: string | null,
): boolean {
  if (!restaurantId) return true;

  const sourceRestaurantId = extractRestaurantId(source);
  if (!sourceRestaurantId) return true;

  return sourceRestaurantId === restaurantId;
}

function detectStandardType(text: string): RestaurantStandardType {
  const lower = safeLower(text);

  const scoredTypes: Array<{
    type: RestaurantStandardType;
    hits: number;
  }> = [
    {
      type: "service_sequence",
      hits: countKeywordHits(lower, SERVICE_SEQUENCE_KEYWORDS),
    },
    {
      type: "opening",
      hits: countKeywordHits(lower, OPENING_KEYWORDS),
    },
    {
      type: "closing",
      hits: countKeywordHits(lower, CLOSING_KEYWORDS),
    },
    {
      type: "haccp",
      hits: countKeywordHits(lower, HACCP_KEYWORDS),
    },
    {
      type: "cleaning",
      hits: countKeywordHits(lower, CLEANING_KEYWORDS),
    },
    {
      type: "mise_en_place",
      hits: countKeywordHits(lower, MISE_EN_PLACE_KEYWORDS),
    },
    {
      type: "hospitality",
      hits: countKeywordHits(lower, HOSPITALITY_KEYWORDS),
    },
    {
      type: "roles",
      hits: countKeywordHits(lower, ROLE_KEYWORDS),
    },
  ];

  scoredTypes.sort((a, b) => b.hits - a.hits);

  if ((scoredTypes[0]?.hits ?? 0) <= 0) return "generic";
  return scoredTypes[0]?.type ?? "generic";
}

function standardTypeLabel(type: RestaurantStandardType): string {
  switch (type) {
    case "service_sequence":
      return "sequenza servizio";
    case "opening":
      return "apertura";
    case "closing":
      return "chiusura";
    case "haccp":
      return "haccp";
    case "cleaning":
      return "pulizia";
    case "mise_en_place":
      return "mise en place";
    case "hospitality":
      return "accoglienza";
    case "roles":
      return "ruoli";
    default:
      return "standard locale";
  }
}

function hasMeaningfulStandardSignal(
  title: string,
  body: string,
  kind: string,
): boolean {
  const haystack = normalizeText(`${title}\n${body}\n${kind}`);
  const baseHits = keywordScore(haystack);
  const strongTitleHits =
    countKeywordHits(title, STANDARDS_KEYWORDS) +
    countKeywordHits(kind, ["manual", "standard", "procedure", "checklist"]);

  if (baseHits >= 2) return true;
  if (strongTitleHits >= 1 && baseHits >= 1) return true;
  if (body.length >= 120 && baseHits >= 1) return true;

  return false;
}

function scoreSource(source: unknown): RankedStandardSource | null {
  const title = extractTitle(source);
  const body = extractBody(source);
  const kind = extractKind(source);

  const haystack = normalizeText(`${title}\n${body}\n${kind}`);
  if (!haystack) return null;

  if (!hasMeaningfulStandardSignal(title, body, kind)) return null;

  let score = keywordScore(haystack);
  const lowerTitle = safeLower(title);

  if (kind.includes("manual")) score += 2;
  if (kind.includes("standard")) score += 3;
  if (kind.includes("procedure")) score += 2;
  if (kind.includes("guide")) score += 1;
  if (kind.includes("checklist")) score += 2;

  if (lowerTitle.includes("standard")) score += 3;
  if (lowerTitle.includes("proced")) score += 2;
  if (lowerTitle.includes("servizio")) score += 2;
  if (lowerTitle.includes("haccp")) score += 2;
  if (lowerTitle.includes("checklist")) score += 2;
  if (lowerTitle.includes("apertura")) score += 2;
  if (lowerTitle.includes("chiusura")) score += 2;

  if (body.length >= 200) score += 1;
  if (body.length >= 500) score += 1;

  const genericPenalty = genericDocPenalty(haystack);
  score -= genericPenalty * 2;

  const standardType = detectStandardType(haystack);
  if (standardType !== "generic") score += 2;

  if (genericPenalty >= 3 && standardType === "generic") {
    score -= 3;
  }

  if (score <= 1) return null;

  return {
    source,
    score,
    label: buildSourceLabel(source, standardType),
    standardType,
    dedupKey: buildDedupKey(source, standardType),
  };
}

function dedupeRankedSources(
  ranked: RankedStandardSource[],
): RankedStandardSource[] {
  const seen = new Set<string>();
  const deduped: RankedStandardSource[] = [];

  for (const item of ranked) {
    if (seen.has(item.dedupKey)) continue;
    seen.add(item.dedupKey);
    deduped.push(item);
  }

  return deduped;
}

function selectDiverseRankedSources(
  ranked: RankedStandardSource[],
  maxSources: number,
): RankedStandardSource[] {
  const limit = Math.max(1, maxSources);
  const byTypeCount = new Map<RestaurantStandardType, number>();
  const selected: RankedStandardSource[] = [];

  for (const item of ranked) {
    if (selected.length >= limit) break;

    const currentTypeCount = byTypeCount.get(item.standardType) ?? 0;
    const sameTypeCap =
      item.standardType === "generic" ? 1 : Math.min(2, limit);

    if (currentTypeCount >= sameTypeCap) continue;

    selected.push(item);
    byTypeCount.set(item.standardType, currentTypeCount + 1);
  }

  if (selected.length >= limit) return selected;

  for (const item of ranked) {
    if (selected.length >= limit) break;
    if (selected.includes(item)) continue;
    selected.push(item);
  }

  return selected;
}

function buildSnippet(
  source: unknown,
  standardType: RestaurantStandardType,
  maxChars: number,
): string {
  const title = extractTitle(source);
  const body = extractBody(source);
  const shortBody = truncateText(body, maxChars);
  const typeLabel = standardTypeLabel(standardType);

  if (!shortBody) return `- [${typeLabel}] ${title}`;
  return `- [${typeLabel}] ${title}: ${shortBody}`;
}

function confidenceFromRankedSources(
  ranked: RankedStandardSource[],
): RestaurantStandardsConfidence {
  const sourceCount = ranked.length;
  const strongestScore = ranked[0]?.score ?? 0;
  const typedCount = ranked.filter(
    (item) => item.standardType !== "generic",
  ).length;

  if (sourceCount >= 3 && strongestScore >= 7 && typedCount >= 2) {
    return "high";
  }

  if (sourceCount >= 1 && strongestScore >= 4) {
    return "medium";
  }

  return "low";
}

export function buildRestaurantStandardsContext(
  args: BuildRestaurantStandardsContextArgs,
): RestaurantStandardsContext {
  const {
    restaurantId,
    docsSources = [],
    maxSources = 4,
    maxChars = 1500,
  } = args;

  const rankedAll = (docsSources ?? [])
    .filter((source) => isRestaurantScoped(source, restaurantId))
    .map((source) => scoreSource(source))
    .filter((item): item is RankedStandardSource => Boolean(item))
    .sort((a, b) => b.score - a.score);

  const ranked = selectDiverseRankedSources(
    dedupeRankedSources(rankedAll),
    maxSources,
  );

  if (!ranked.length) {
    return {
      enabled: true,
      hasStandards: false,
      confidence: "low",
      sourceCount: 0,
      sourceLabels: [],
      text: "",
    };
  }

  const perSourceMaxChars = Math.max(
    180,
    Math.floor(maxChars / Math.max(1, ranked.length)),
  );

  const snippets = ranked.map((item) =>
    buildSnippet(item.source, item.standardType, perSourceMaxChars),
  );

  const text = truncateText(
    [
      "STANDARD_OPERATIVI_DEL_LOCALE",
      "Usa questi standard come riferimento di coerenza operativa e stile del locale.",
      "Non devono superare il contesto reale del momento.",
      "Se il servizio live o i dati attuali dicono altro, prevale il contesto attuale.",
      "Considera più affidabili i contenuti che descrivono procedure, checklist e modo di lavorare concreto del locale.",
      "",
      ...snippets,
    ].join("\n"),
    maxChars,
  );

  return {
    enabled: true,
    hasStandards: true,
    confidence: confidenceFromRankedSources(ranked),
    sourceCount: ranked.length,
    sourceLabels: ranked.map((item) => item.label),
    text,
  };
}