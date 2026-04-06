// app/api/assistant_v7/assistant_restaurant_standards_scoring.ts
// Nora Restaurant Standards Scoring V1
// Helpers separati per scoring, classificazione, dedup e selezione varia
// degli standard operativi del locale.

export type RestaurantStandardType =
  | "service_sequence"
  | "opening"
  | "closing"
  | "haccp"
  | "cleaning"
  | "mise_en_place"
  | "hospitality"
  | "roles"
  | "generic";

export type RankedStandardSource = {
  source: unknown;
  score: number;
  label: string;
  standardType: RestaurantStandardType;
  dedupKey: string;
};

export type RestaurantStandardsSummary = {
  total: number;
  typedCount: number;
  dominantType: RestaurantStandardType | null;
  topTypes: RestaurantStandardType[];
  countsByType: Partial<Record<RestaurantStandardType, number>>;
};

type ScoreRestaurantStandardSourceArgs = {
  source: unknown;
  extractTitle: (source: unknown) => string;
  extractBody: (source: unknown) => string;
  extractKind: (source: unknown) => string;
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

function normalizeText(value: string): string {
  return value.replace(/\s+/g, " ").trim();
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

export function detectRestaurantStandardType(
  text: string,
): RestaurantStandardType {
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

export function restaurantStandardTypeLabel(
  type: RestaurantStandardType,
): string {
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

function buildDedupKey(
  title: string,
  body: string,
  standardType: RestaurantStandardType,
): string {
  const normalizedTitle = normalizeDedupFragment(title);
  const normalizedBody = buildBodyFingerprint(body);

  if (normalizedTitle && normalizedBody) {
    return `${standardType}::${normalizedTitle}::${normalizedBody}`;
  }
  if (normalizedTitle) return `${standardType}::${normalizedTitle}`;
  if (normalizedBody) return `${standardType}::${normalizedBody}`;
  return `${standardType}::fonte-locale`;
}

function buildSourceLabel(
  title: string,
  kind: string,
  standardType: RestaurantStandardType,
): string {
  const typeLabel = restaurantStandardTypeLabel(standardType);

  if (!kind) return `${title} · ${typeLabel}`;
  return `${title} · ${kind} · ${typeLabel}`;
}

export function scoreRestaurantStandardSource(
  args: ScoreRestaurantStandardSourceArgs,
): RankedStandardSource | null {
  const { source, extractTitle, extractBody, extractKind } = args;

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

  const standardType = detectRestaurantStandardType(haystack);
  if (standardType !== "generic") score += 2;

  if (genericPenalty >= 3 && standardType === "generic") {
    score -= 3;
  }

  if (score <= 1) return null;

  return {
    source,
    score,
    label: buildSourceLabel(title, kind, standardType),
    standardType,
    dedupKey: buildDedupKey(title, body, standardType),
  };
}

export function dedupeRankedRestaurantStandards(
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

export function selectDiverseRankedRestaurantStandards(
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

export function summarizeRankedRestaurantStandards(
  ranked: RankedStandardSource[],
): RestaurantStandardsSummary {
  const countsByType: Partial<Record<RestaurantStandardType, number>> = {};
  let typedCount = 0;

  for (const item of ranked) {
    countsByType[item.standardType] =
      (countsByType[item.standardType] ?? 0) + 1;

    if (item.standardType !== "generic") {
      typedCount += 1;
    }
  }

  const sortedTypes = (Object.entries(countsByType) as Array<
    [RestaurantStandardType, number]
  >).sort((a, b) => {
    if (b[1] !== a[1]) return b[1] - a[1];
    return a[0].localeCompare(b[0], "it-IT");
  });

  const topTypes = sortedTypes
    .filter(([type]) => type !== "generic")
    .map(([type]) => type)
    .slice(0, 3);

  const dominantCandidate = sortedTypes[0];
  const secondCandidate = sortedTypes[1];

  let dominantType: RestaurantStandardType | null = null;

  if (dominantCandidate) {
    const [dominantCandidateType, dominantCandidateCount] = dominantCandidate;
    const secondCount = secondCandidate?.[1] ?? 0;

    if (
      dominantCandidateType !== "generic" &&
      dominantCandidateCount >= 2 &&
      dominantCandidateCount > secondCount
    ) {
      dominantType = dominantCandidateType;
    }
  }

  return {
    total: ranked.length,
    typedCount,
    dominantType,
    topTypes,
    countsByType,
  };
}