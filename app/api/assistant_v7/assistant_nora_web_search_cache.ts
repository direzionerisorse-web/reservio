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

export type NoraWebSearchCacheDbClient = {
  from(table: string): unknown;
};

type NoraWebSearchCacheDbError = {
  message?: string;
  code?: string;
};

type NoraWebSearchCacheDbRow = {
  cache_key: string | null;
  scope: string | null;
  provider: string | null;
  normalized_query: string | null;
  policy_lane: string | null;
  policy_domain: string | null;
  risk_level: string | null;
  source_count: number | null;
  sources: unknown;
  created_at: string | null;
  expires_at: string | null;
};

type NoraWebSearchCacheDbPayload = {
  cache_key: string;
  scope: "global_public";
  provider: string | null;
  normalized_query: string;
  policy_lane: string;
  policy_domain: string;
  risk_level: string;
  preferred_source_type: string;
  source_count: number;
  sources: NoraWebSourceMeta[];
  updated_at: string;
  expires_at: string;
  last_provider_at: string;
  last_provider_latency_ms: number | null;
};

type MethodRecord = Record<string, (...args: unknown[]) => unknown>;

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
  return (
    String(process.env.NORA_WEB_CACHE_ENABLED || "true").toLowerCase() !==
    "false"
  );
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

function methodRecord(value: unknown): MethodRecord | null {
  if (!value || typeof value !== "object") return null;
  return value as MethodRecord;
}

function callMethod(
  value: unknown,
  methodName: string,
  ...args: unknown[]
): unknown {
  const record = methodRecord(value);
  const method = record?.[methodName];
  if (typeof method !== "function") return null;
  return Reflect.apply(method, value, args);
}

function readDbResult(value: unknown): {
  data: unknown;
  error: NoraWebSearchCacheDbError | null;
} {
  const record = readRecord(value);
  if (!record) return { data: null, error: null };

  const errorRecord = readRecord(record.error);

  return {
    data: record.data,
    error: errorRecord
      ? {
          message: compactCacheText(errorRecord.message, 500),
          code: compactCacheText(errorRecord.code, 80),
        }
      : null,
  };
}

function readDbRow(value: unknown): NoraWebSearchCacheDbRow | null {
  const record = readRecord(value);
  if (!record) return null;

  return {
    cache_key: compactCacheText(record.cache_key, 120) || null,
    scope: compactCacheText(record.scope, 80) || null,
    provider: compactCacheText(record.provider, 80) || null,
    normalized_query: compactCacheText(record.normalized_query, 500) || null,
    policy_lane: compactCacheText(record.policy_lane, 80) || null,
    policy_domain: compactCacheText(record.policy_domain, 80) || null,
    risk_level: compactCacheText(record.risk_level, 80) || null,
    source_count: Number.isFinite(Number(record.source_count))
      ? Number(record.source_count)
      : null,
    sources: record.sources,
    created_at: compactCacheText(record.created_at, 80) || null,
    expires_at: compactCacheText(record.expires_at, 80) || null,
  };
}

function readRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function readSourceArray(value: unknown): NoraWebSourceMeta[] {
  if (!Array.isArray(value)) return [];

  return value
    .map((item) => {
      const record = readRecord(item);
      if (!record) return null;
      const rawSourceType = compactCacheText(record.sourceType, 80);
      const sourceType: NoraWebSourceMeta["sourceType"] =
        rawSourceType === "official" ||
        rawSourceType === "authoritative" ||
        rawSourceType === "hospitality_practice" ||
        rawSourceType === "public_info" ||
        rawSourceType === "none"
          ? rawSourceType
          : undefined;

      const source: NoraWebSourceMeta = {
        title: compactCacheText(record.title, 180),
        url: compactCacheText(record.url, 500) || undefined,
        snippet: compactCacheText(record.snippet, 900) || undefined,
        sourceType,
        provider: compactCacheText(record.provider, 80) || undefined,
      };

      return source;
    })
    .filter((source): source is NoraWebSourceMeta => {
      return !!source && !!(source.title || source.url || source.snippet);
    });
}

function rowToEntry(
  row: NoraWebSearchCacheDbRow,
): NoraWebSearchCacheEntry | null {
  const key = compactCacheText(row.cache_key, 120);
  const expiresAt = Date.parse(String(row.expires_at || ""));

  if (!key || !Number.isFinite(expiresAt) || expiresAt <= Date.now()) {
    return null;
  }

  const sources = readSourceArray(row.sources);
  if (!sources.length) return null;

  const createdAt = Date.parse(String(row.created_at || ""));

  return {
    key,
    scope: "global_public",
    provider: compactCacheText(row.provider, 80) || null,
    query: compactCacheText(row.normalized_query, 500),
    policyLane: compactCacheText(row.policy_lane, 80),
    policyDomain: compactCacheText(row.policy_domain, 80),
    riskLevel: compactCacheText(row.risk_level, 80),
    sourceCount: Number(row.source_count || sources.length),
    sources: copySources(sources),
    createdAt: Number.isFinite(createdAt) ? createdAt : Date.now(),
    expiresAt,
  };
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

export async function readNoraWebSearchCacheFromDb(args: {
  decision: NoraWebSearchCacheDecision;
  admin?: NoraWebSearchCacheDbClient | null;
}) {
  if (!args.admin || !args.decision.enabled || !args.decision.key) return null;

  try {
    const table = args.admin.from("nora_web_search_cache");
    const selected = callMethod(
      table,
      "select",
      "cache_key,scope,provider,normalized_query,policy_lane,policy_domain,risk_level,source_count,sources,created_at,expires_at",
    );
    const keyed = callMethod(selected, "eq", "cache_key", args.decision.key);
    const unexpired = callMethod(
      keyed,
      "gt",
      "expires_at",
      new Date().toISOString(),
    );
    const result = await callMethod(unexpired, "maybeSingle");
    const { data, error } = readDbResult(result);

    if (error) return null;

    const row = readDbRow(data);
    const entry = row ? rowToEntry(row) : null;
    if (!entry) return null;

    cache.set(entry.key, entry);

    return {
      ...entry,
      sources: copySources(entry.sources),
    };
  } catch {
    return null;
  }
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

export async function writeNoraWebSearchCacheToDb(
  args: WriteNoraWebSearchCacheArgs & {
    admin?: NoraWebSearchCacheDbClient | null;
    providerLatencyMs?: number | null;
  },
) {
  if (
    !args.admin ||
    !args.decision.enabled ||
    !args.decision.key ||
    !args.decision.ttlMs
  ) {
    return {
      saved: false,
      reason: "db_cache_unavailable",
    };
  }

  const sources = copySources(args.sources).filter(
    (source) => source.title || source.url || source.snippet,
  );

  if (!sources.length) {
    return {
      saved: false,
      reason: "no_sources_to_cache",
    };
  }

  const now = new Date();
  const payload: NoraWebSearchCacheDbPayload = {
    cache_key: args.decision.key,
    scope: "global_public",
    provider: args.provider,
    normalized_query: compactCacheText(args.webDecision.query, 500),
    policy_lane: args.webDecision.lane,
    policy_domain: args.webDecision.domain,
    risk_level: args.webDecision.riskLevel,
    preferred_source_type: args.webDecision.preferredSourceType,
    source_count: sources.length,
    sources,
    updated_at: now.toISOString(),
    expires_at: new Date(now.getTime() + args.decision.ttlMs).toISOString(),
    last_provider_at: now.toISOString(),
    last_provider_latency_ms: Number.isFinite(args.providerLatencyMs || NaN)
      ? Number(args.providerLatencyMs)
      : null,
  };

  try {
    const table = args.admin.from("nora_web_search_cache");
    const upserted = callMethod(table, "upsert", payload, {
      onConflict: "cache_key",
    });
    const selected = callMethod(upserted, "select", "cache_key");
    const result = await callMethod(selected, "maybeSingle");
    const { error } = readDbResult(result);

    if (error) {
      return {
        saved: false,
        reason: `db_cache_write_failed:${compactCacheText(error.message, 180)}`,
      };
    }

    return {
      saved: true,
      reason: "db_global_public_web_cache_saved",
    };
  } catch {
    return {
      saved: false,
      reason: "db_cache_write_failed",
    };
  }
}
