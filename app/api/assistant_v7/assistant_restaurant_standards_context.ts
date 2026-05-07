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
import type {
  TenantOperatingConstitutionContext,
  TenantOperatingConstitutionItem,
} from "./assistant_tenant_operating_constitution_context";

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
  tenantConstitution: {
    used: boolean;
    reason: string;
    constitutionId: string | null;
    version: number | null;
    itemCount: number;
    blockingCount: number;
    importantCount: number;
    areas: string[];
  };
  promptHint: RestaurantStandardsPromptHint;
  text: string;
};

type BuildRestaurantStandardsContextArgs = {
  restaurantId?: string | null;
  docsSources?: DocsAssistSource[] | null;
  tenantConstitution?: TenantOperatingConstitutionContext | null;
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

function standardTypeFromConstitutionArea(
  area: TenantOperatingConstitutionItem["area"],
): RestaurantStandardType {
  switch (area) {
    case "cliente_e_sala":
      return "hospitality";
    case "squadra_e_ruoli":
      return "roles";
    case "controlli_sensibili":
      return "haccp";
    case "identita_servizio":
    case "qualita_compromessi":
    case "menu_e_costi":
    case "eventi_comunicazione":
      return "generic";
  }
}

function buildConstitutionSnippet(item: TenantOperatingConstitutionItem): string {
  const typeLabel = restaurantStandardTypeLabel(
    standardTypeFromConstitutionArea(item.area),
  );
  const exceptionLine = item.exceptions
    ? ` Eccezioni approvate: ${item.exceptions}`
    : "";
  return `- [costituzione/${typeLabel}/${item.severity}] ${item.ruleText}${exceptionLine}`;
}

function buildTenantConstitutionMeta(
  context: TenantOperatingConstitutionContext | null | undefined,
): RestaurantStandardsContext["tenantConstitution"] {
  if (!context?.hasPublishedConstitution) {
    return {
      used: false,
      reason: context?.reason || "not_loaded",
      constitutionId: context?.constitutionId || null,
      version: context?.version ?? null,
      itemCount: 0,
      blockingCount: 0,
      importantCount: 0,
      areas: [],
    };
  }

  return {
    used: context.itemCount > 0,
    reason: context.reason,
    constitutionId: context.constitutionId,
    version: context.version,
    itemCount: context.itemCount,
    blockingCount: context.blockingCount,
    importantCount: context.importantCount,
    areas: context.areas.slice(0, 8),
  };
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
    tenantConstitution = null,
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

  const constitutionItems =
    tenantConstitution?.hasPublishedConstitution &&
    tenantConstitution.itemCount > 0
      ? tenantConstitution.items.slice(0, maxSources)
      : [];
  const hasConstitutionStandards = constitutionItems.length > 0;

  if (!ranked.length && !hasConstitutionStandards) {
    return {
      enabled: true,
      hasStandards: false,
      confidence: "low",
      sourceCount: 0,
      sourceLabels: [],
      topTypes: [],
      dominantType: null,
      typedSourceCount: 0,
      tenantConstitution: buildTenantConstitutionMeta(tenantConstitution),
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
  const constitutionTopTypes = constitutionItems.map((item) =>
    standardTypeFromConstitutionArea(item.area),
  );
  const topTypes = Array.from(
    new Set([...constitutionTopTypes, ...summary.topTypes]),
  ).slice(0, 4);
  const typedConstitutionCount = constitutionTopTypes.filter(
    (type) => type !== "generic",
  ).length;
  const typedSourceCount = summary.typedCount + typedConstitutionCount;
  const confidence = hasConstitutionStandards
    ? "high"
    : confidenceFromRankedSources(ranked);

  const perSourceMaxChars = Math.max(
    180,
    Math.floor(
      maxChars / Math.max(1, ranked.length + constitutionItems.length),
    ),
  );

  const constitutionSnippets = constitutionItems.map(buildConstitutionSnippet);
  const snippets = ranked.map((item) =>
    buildSnippet(item.source, item.standardType, perSourceMaxChars),
  );

  const text = truncateText(
    [
      "STANDARD_OPERATIVI_DEL_LOCALE",
      "Usa questi standard come riferimento di coerenza operativa e stile del locale.",
      hasConstitutionStandards
        ? "La costituzione operativa pubblicata e lo standard locale approvato dal titolare."
        : "",
      "Non devono superare il contesto reale del momento.",
      "Gerarchia: dati live e grounding WePAX, standard locale approvato, memoria confermata, mestiere generale.",
      "Se memoria vissuta e standard approvato sono in tensione, non risolvere da sola: segnala la tensione con prudenza.",
      "Considera più affidabili i contenuti che descrivono procedure, checklist e modo di lavorare concreto del locale.",
      "",
      ...constitutionSnippets,
      ...snippets,
    ].join("\n"),
    maxChars,
  );

  return {
    enabled: true,
    hasStandards: true,
    confidence,
    sourceCount: ranked.length + constitutionItems.length,
    sourceLabels: [
      ...constitutionItems.map(
        (item) => `Costituzione operativa · ${item.area} · ${item.severity}`,
      ),
      ...ranked.map((item) => item.label),
    ],
    topTypes,
    dominantType:
      constitutionTopTypes.find((type) => type !== "generic") ||
      summary.dominantType,
    typedSourceCount,
    tenantConstitution: buildTenantConstitutionMeta(tenantConstitution),
    promptHint: buildRestaurantStandardsPromptHint({
      hasStandards: true,
      confidence,
      typedSourceCount,
      dominantType:
        constitutionTopTypes.find((type) => type !== "generic") ||
        summary.dominantType,
      topTypes,
    }),
    text,
  };
}
