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

function keywordScore(text: string): number {
  const lower = safeLower(text);
  let score = 0;

  for (const keyword of STANDARDS_KEYWORDS) {
    if (lower.includes(keyword)) score += 1;
  }

  return score;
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

function buildSourceLabel(source: unknown): string {
  const title = extractTitle(source);
  const kind = extractKind(source);

  if (!kind) return title;
  return `${title} · ${kind}`;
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

function scoreSource(source: unknown): number {
  const title = extractTitle(source);
  const body = extractBody(source);
  const kind = extractKind(source);

  const haystack = normalizeText(`${title}\n${body}\n${kind}`);
  if (!haystack) return 0;

  let score = keywordScore(haystack);

  if (kind.includes("manual")) score += 2;
  if (kind.includes("standard")) score += 3;
  if (kind.includes("procedure")) score += 2;
  if (kind.includes("guide")) score += 1;

  const lowerTitle = safeLower(title);
  if (lowerTitle.includes("standard")) score += 3;
  if (lowerTitle.includes("proced")) score += 2;
  if (lowerTitle.includes("servizio")) score += 2;
  if (lowerTitle.includes("haccp")) score += 2;

  return score;
}

function buildSnippet(source: unknown, maxChars: number): string {
  const title = extractTitle(source);
  const body = extractBody(source);
  const shortBody = truncateText(body, maxChars);

  if (!shortBody) return `- ${title}`;
  return `- ${title}: ${shortBody}`;
}

function confidenceFromSourceCount(
  sourceCount: number,
  strongestScore: number,
): RestaurantStandardsConfidence {
  if (sourceCount >= 3 && strongestScore >= 5) return "high";
  if (sourceCount >= 1 && strongestScore >= 3) return "medium";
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

  const ranked = (docsSources ?? [])
    .filter((source) => isRestaurantScoped(source, restaurantId))
    .map((source) => ({
      source,
      score: scoreSource(source),
      label: buildSourceLabel(source),
    }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, Math.max(1, maxSources));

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

  const strongestScore = ranked[0]?.score ?? 0;
  const perSourceMaxChars = Math.max(
    180,
    Math.floor(maxChars / Math.max(1, ranked.length)),
  );

  const snippets = ranked.map((item) =>
    buildSnippet(item.source, perSourceMaxChars),
  );

  const text = truncateText(
    [
      "STANDARD_OPERATIVI_DEL_LOCALE",
      "Usa questi standard come riferimento di coerenza operativa e stile del locale.",
      "Non devono superare il contesto reale del momento.",
      "Se il servizio live o i dati attuali dicono altro, prevale il contesto attuale.",
      "",
      ...snippets,
    ].join("\n"),
    maxChars,
  );

  return {
    enabled: true,
    hasStandards: true,
    confidence: confidenceFromSourceCount(ranked.length, strongestScore),
    sourceCount: ranked.length,
    sourceLabels: ranked.map((item) => item.label),
    text,
  };
}