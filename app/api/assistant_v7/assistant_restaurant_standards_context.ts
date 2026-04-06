// app/api/assistant_v7/assistant_restaurant_standards_context.ts
// Nora Restaurant Standards Context V1
// Costruisce una corsia separata e tenant-safe per gli standard operativi
// del locale, senza mischiarli con grounding live, recent memory o normativa.

import type { DocsAssistSource } from "./assistant_docs_context";
import {
  dedupeRankedRestaurantStandards,
  restaurantStandardTypeLabel,
  scoreRestaurantStandardSource,
  selectDiverseRankedRestaurantStandards,
  summarizeRankedRestaurantStandards,
  type RankedStandardSource,
  type RestaurantStandardType,
} from "./assistant_restaurant_standards_scoring";
import {
  buildRestaurantStandardsPromptHint,
  type RestaurantStandardsPromptHint,
} from "./assistant_restaurant_standards_prompting";

export type RestaurantStandardsConfidence = "low" | "medium" | "high";

export type RestaurantStandardsContext = {
  enabled: boolean;
  hasStandards: boolean;
  confidence: RestaurantStandardsConfidence;
  sourceCount: number;
  sourceLabels: string[];
  topTypes: RestaurantStandardType[];
  dominantType: RestaurantStandardType | null;
  typedSourceCount: number;
  promptHint: RestaurantStandardsPromptHint;
  text: string;
};

type BuildRestaurantStandardsContextArgs = {
  restaurantId?: string | null;
  docsSources?: DocsAssistSource[] | null;
  maxSources?: number;
  maxChars?: number;
};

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

function isRestaurantScoped(
  source: unknown,
  restaurantId?: string | null,
): boolean {
  if (!restaurantId) return true;

  const sourceRestaurantId = extractRestaurantId(source);
  if (!sourceRestaurantId) return true;

  return sourceRestaurantId === restaurantId;
}

function buildSnippet(
  source: unknown,
  standardType: RestaurantStandardType,
  maxChars: number,
): string {
  const title = extractTitle(source);
  const body = extractBody(source);
  const shortBody = truncateText(body, maxChars);
  const typeLabel = restaurantStandardTypeLabel(standardType);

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
    .map((source) =>
      scoreRestaurantStandardSource({
        source,
        extractTitle,
        extractBody,
        extractKind,
      }),
    )
    .filter((item): item is RankedStandardSource => Boolean(item))
    .sort((a, b) => b.score - a.score);

  const ranked = selectDiverseRankedRestaurantStandards(
    dedupeRankedRestaurantStandards(rankedAll),
    maxSources,
  );

  if (!ranked.length) {
    return {
      enabled: true,
      hasStandards: false,
      confidence: "low",
      sourceCount: 0,
      sourceLabels: [],
      topTypes: [],
      dominantType: null,
      typedSourceCount: 0,
      promptHint: buildRestaurantStandardsPromptHint({
        hasStandards: false,
        confidence: "low",
        typedSourceCount: 0,
        dominantType: null,
        topTypes: [],
      }),
      text: "",
    };
  }

  const summary = summarizeRankedRestaurantStandards(ranked);
  const confidence = confidenceFromRankedSources(ranked);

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
    confidence,
    sourceCount: ranked.length,
    sourceLabels: ranked.map((item) => item.label),
    topTypes: summary.topTypes,
    dominantType: summary.dominantType,
    typedSourceCount: summary.typedCount,
    promptHint: buildRestaurantStandardsPromptHint({
      hasStandards: true,
      confidence,
      typedSourceCount: summary.typedCount,
      dominantType: summary.dominantType,
      topTypes: summary.topTypes,
    }),
    text,
  };
}