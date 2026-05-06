import type {
  NoraWebNeedDecision,
  NoraWebSourceMeta,
} from "./assistant_nora_web_context";

export type NoraWebSearchCacheScope = "global_public" | "off";

export type NoraWebSearchCacheStatus =
  | "off"
  | "miss"
  | "hit"
  | "saved"
  | "skipped";

export type NoraWebSearchCacheDecision = {
  enabled: boolean;
  scope: NoraWebSearchCacheScope;
  key: string | null;
  ttlMs: number | null;
  reason: string;
};

export type NoraWebSearchCacheEntry = {
  key: string;
  scope: NoraWebSearchCacheScope;
  provider: string | null;
  query: string;
  policyLane: string;
  policyDomain: string;
  riskLevel: string;
  sourceCount: number;
  sources: NoraWebSourceMeta[];
  createdAt: number;
  expiresAt: number;
};

type WriteNoraWebSearchCacheArgs = {
  decision: NoraWebSearchCacheDecision;
  provider: string | null;
  webDecision: NoraWebNeedDecision;
  sources: NoraWebSourceMeta[];
};

const cache = new Map<string, NoraWebSearchCacheEntry>();

function normalizeCacheText(value: unknown) {
  return String(value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\w\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function compactCacheText(value: unknown, max = 500) {
  return String(value || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

function hasAny(text: string, needles: string[]) {
  return needles.some((needle) => {
    const normalizedNeedle = normalizeCacheText(needle);
    return normalizedNeedle ? text.includes(normalizedNeedle) : false;
  });
}

function stableHash(value: string) {
  let hash = 2166136261;

  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }

  return (hash >>> 0).toString(36);
}

function cacheEnabled() {
  return String(process.env.NORA_WEB_CACHE_ENABLED || "true").toLowerCase() !== "false";
}

function ttlForDecision(decision: NoraWebNeedDecision) {
  const day = 24 * 60 * 60 * 1000;

  if (decision.domain === "labor_ccnl") return 30 * day;
  if (decision.domain === "privacy_legal") return 30 * day;
  if (decision.domain === "haccp_food_safety") return 90 * day;
  if (decision.domain === "hospitality_service") return 90 * day;
  if (decision.domain === "restaurant_operations") return 60 * day;
  if (decision.domain === "marketing_reputation") return 30 * day;
  if (decision.domain === "events_menu") return 60 * day;

  return 14 * day;
}

function looksTenantSpecific(decision: NoraWebNeedDecision) {
  const text = normalizeCacheText(
    [
      decision.query,
      decision.queryHints.join(" "),
      decision.reason,
      decision.domain,
    ].join(" "),
  );

  if (!text) return true;
  if (decision.domain === "wepax_internal") return true;

  return hasAny(text, [
    "questo locale",
    "mio locale",
    "nostro locale",
    "solstium",
    "nome cliente",
    "cliente specifico",
    "telefono",
    "email",
    "indirizzo",
    "prenotazione",
    "tavolo",
    "evento di oggi",
    "turno di oggi",
    "staff di oggi",
    "rubrica",
    "calendario",
    "preventivo",
    "dati cliente",
  ]);
}

function cacheKeyFor(decision: NoraWebNeedDecision) {
  const normalizedQuery = normalizeCacheText(decision.query);
  const normalizedHints = decision.queryHints
    .map((hint) => normalizeCacheText(hint))
    .filter(Boolean)
    .slice(0, 6)
    .join("|");
  const rawKey = [
    "nora-web",
    decision.lane,
    decision.domain,
    decision.preferredSourceType,
    decision.riskLevel,
    normalizedQuery,
    normalizedHints,
  ].join(":");

  return stableHash(rawKey);
}

function copySources(sources: NoraWebSourceMeta[]) {
  return sources.map((source) => ({
    title: compactCacheText(source.title, 180),
    url: compactCacheText(source.url, 500),
    snippet: compactCacheText(source.snippet, 900),
    sourceType: source.sourceType,
    provider: compactCacheText(source.provider, 80),
  }));
}

export function resolveNoraWebSearchCacheDecision(
  decision: NoraWebNeedDecision,
): NoraWebSearchCacheDecision {
  if (!decision.shouldUseWeb) {
    return {
      enabled: false,
      scope: "off",
      key: null,
      ttlMs: null,
      reason: "web_not_needed",
    };
  }

  if (!cacheEnabled()) {
    return {
      enabled: false,
      scope: "off",
      key: null,
      ttlMs: null,
      reason: "cache_disabled",
    };
  }

  if (!decision.query) {
    return {
      enabled: false,
      scope: "off",
      key: null,
      ttlMs: null,
      reason: "missing_query",
    };
  }

  if (looksTenantSpecific(decision)) {
    return {
      enabled: false,
      scope: "off",
      key: null,
      ttlMs: null,
      reason: "tenant_specific_or_private_query",
    };
  }

  return {
    enabled: true,
    scope: "global_public",
    key: cacheKeyFor(decision),
    ttlMs: ttlForDecision(decision),
    reason: "global_public_web_cache_allowed",
  };
}

export function readNoraWebSearchCache(decision: NoraWebSearchCacheDecision) {
  if (!decision.enabled || !decision.key) return null;

  const entry = cache.get(decision.key);
  if (!entry) return null;

  if (entry.expiresAt <= Date.now()) {
    cache.delete(decision.key);
    return null;
  }

  return {
    ...entry,
    sources: copySources(entry.sources),
  };
}

export function writeNoraWebSearchCache(args: WriteNoraWebSearchCacheArgs) {
  if (!args.decision.enabled || !args.decision.key || !args.decision.ttlMs) {
    return {
      saved: false,
      status: "skipped" as const,
      reason: args.decision.reason,
    };
  }

  const sources = copySources(args.sources).filter(
    (source) => source.title || source.url || source.snippet,
  );

  if (!sources.length) {
    return {
      saved: false,
      status: "skipped" as const,
      reason: "no_sources_to_cache",
    };
  }

  const now = Date.now();
  const entry: NoraWebSearchCacheEntry = {
    key: args.decision.key,
    scope: args.decision.scope,
    provider: args.provider,
    query: compactCacheText(args.webDecision.query, 500),
    policyLane: args.webDecision.lane,
    policyDomain: args.webDecision.domain,
    riskLevel: args.webDecision.riskLevel,
    sourceCount: sources.length,
    sources,
    createdAt: now,
    expiresAt: now + args.decision.ttlMs,
  };

  cache.set(args.decision.key, entry);

  return {
    saved: true,
    status: "saved" as const,
    reason: "cached_global_public_web_sources",
  };
}
