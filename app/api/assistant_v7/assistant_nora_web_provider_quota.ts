import type { NoraWebNeedDecision } from "./assistant_nora_web_context";
import type { NoraWebProviderId } from "./assistant_nora_web_providers";

export type NoraWebProviderQuotaDbClient = {
  from(table: string): unknown;
};

export type NoraWebProviderQuotaDecision = {
  allowed: boolean;
  provider: NoraWebProviderId;
  monthKey: string;
  reason: string;
  providerLimit: number | null;
  providerUsed: number | null;
  globalLimit: number | null;
  globalUsed: number | null;
};

type MethodRecord = Record<string, (...args: unknown[]) => unknown>;

type NoraWebProviderUsagePayload = {
  provider: string;
  month_key: string;
  policy_lane: string;
  policy_domain: string;
  risk_level: string;
  query_hash: string;
  attempted: boolean;
  success: boolean;
  result_count: number;
  latency_ms: number;
  error_code: string | null;
  created_at: string;
};

const memoryUsage = new Map<string, number>();

function compactText(value: unknown, max = 500) {
  return String(value || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

function stableHash(value: string) {
  let hash = 2166136261;

  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }

  return (hash >>> 0).toString(36);
}

function monthKeyFor(date = new Date()) {
  return date.toISOString().slice(0, 7);
}

function quotaEnabled() {
  return (
    String(
      process.env.NORA_WEB_PROVIDER_QUOTA_ENABLED || "true",
    ).toLowerCase() !== "false"
  );
}

function envLimit(name: string) {
  const value = Number(process.env[name]);
  return Number.isFinite(value) && value > 0 ? Math.floor(value) : null;
}

function providerLimit(provider: NoraWebProviderId) {
  const providerName = provider.toUpperCase();
  return envLimit(`NORA_WEB_${providerName}_MONTHLY_LIMIT`);
}

function globalLimit() {
  return envLimit("NORA_WEB_MONTHLY_GLOBAL_LIMIT");
}

function memoryKey(args: {
  provider: NoraWebProviderId | null | undefined;
  monthKey: string;
}) {
  return args.provider
    ? `${args.monthKey}:provider:${args.provider}`
    : `${args.monthKey}:global`;
}

function memoryCount(args: {
  provider: NoraWebProviderId | null | undefined;
  monthKey: string;
}) {
  return memoryUsage.get(memoryKey(args)) || 0;
}

function incrementMemory(args: { provider: NoraWebProviderId; monthKey: string }) {
  const providerKey = memoryKey(args);
  const globalKey = memoryKey({ provider: null, monthKey: args.monthKey });
  memoryUsage.set(providerKey, (memoryUsage.get(providerKey) || 0) + 1);
  memoryUsage.set(globalKey, (memoryUsage.get(globalKey) || 0) + 1);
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

function readRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function readRows(value: unknown) {
  const record = readRecord(value);
  return Array.isArray(record?.data) ? record.data : null;
}

async function readUsageCount(args: {
  admin?: NoraWebProviderQuotaDbClient | null;
  provider: NoraWebProviderId | null | undefined;
  monthKey: string;
  limit: number | null;
}) {
  if (!args.admin || !args.limit) {
    return memoryCount({
      provider: args.provider,
      monthKey: args.monthKey,
    });
  }

  try {
    const table = args.admin.from("nora_web_provider_usage");
    const selected = callMethod(table, "select", "id");
    const monthFiltered = callMethod(selected, "eq", "month_key", args.monthKey);
    const providerFiltered = args.provider
      ? callMethod(monthFiltered, "eq", "provider", args.provider)
      : monthFiltered;
    const limited = callMethod(providerFiltered, "limit", args.limit + 1);
    const result = await limited;
    const rows = readRows(result);

    if (!rows) {
      return memoryCount({
        provider: args.provider,
        monthKey: args.monthKey,
      });
    }

    return Math.max(
      rows.length,
      memoryCount({
        provider: args.provider,
        monthKey: args.monthKey,
      }),
    );
  } catch {
    return memoryCount({
      provider: args.provider,
      monthKey: args.monthKey,
    });
  }
}

export async function resolveNoraWebProviderQuotaSoft(args: {
  admin?: NoraWebProviderQuotaDbClient | null;
  provider: NoraWebProviderId;
  decision: NoraWebNeedDecision;
}): Promise<NoraWebProviderQuotaDecision> {
  const monthKey = monthKeyFor();
  const pLimit = providerLimit(args.provider);
  const gLimit = globalLimit();

  if (!quotaEnabled() || (!pLimit && !gLimit)) {
    return {
      allowed: true,
      provider: args.provider,
      monthKey,
      reason: "quota_not_configured",
      providerLimit: pLimit,
      providerUsed: null,
      globalLimit: gLimit,
      globalUsed: null,
    };
  }

  const providerUsed = await readUsageCount({
    admin: args.admin,
    provider: args.provider,
    monthKey,
    limit: pLimit,
  });
  const globalUsed = await readUsageCount({
    admin: args.admin,
    provider: null,
    monthKey,
    limit: gLimit,
  });

  if (pLimit && providerUsed >= pLimit) {
    return {
      allowed: false,
      provider: args.provider,
      monthKey,
      reason: `${args.provider}_monthly_quota_exhausted`,
      providerLimit: pLimit,
      providerUsed,
      globalLimit: gLimit,
      globalUsed,
    };
  }

  if (gLimit && globalUsed >= gLimit) {
    return {
      allowed: false,
      provider: args.provider,
      monthKey,
      reason: "global_monthly_quota_exhausted",
      providerLimit: pLimit,
      providerUsed,
      globalLimit: gLimit,
      globalUsed,
    };
  }

  return {
    allowed: true,
    provider: args.provider,
    monthKey,
    reason: "quota_available",
    providerLimit: pLimit,
    providerUsed,
    globalLimit: gLimit,
    globalUsed,
  };
}

export async function recordNoraWebProviderUsageSoft(args: {
  admin?: NoraWebProviderQuotaDbClient | null;
  provider: NoraWebProviderId;
  decision: NoraWebNeedDecision;
  monthKey?: string | null;
  attempted: boolean;
  success: boolean;
  resultCount: number;
  latencyMs: number;
  errorCode?: string | null;
}) {
  if (!args.attempted) return;

  const monthKey = compactText(args.monthKey, 20) || monthKeyFor();
  incrementMemory({ provider: args.provider, monthKey });

  if (!args.admin) return;

  const now = new Date().toISOString();
  const payload: NoraWebProviderUsagePayload = {
    provider: args.provider,
    month_key: monthKey,
    policy_lane: args.decision.lane,
    policy_domain: args.decision.domain,
    risk_level: args.decision.riskLevel,
    query_hash: stableHash(compactText(args.decision.query, 500)),
    attempted: args.attempted,
    success: args.success,
    result_count: Math.max(0, Math.floor(args.resultCount || 0)),
    latency_ms: Math.max(0, Math.floor(args.latencyMs || 0)),
    error_code: compactText(args.errorCode, 180) || null,
    created_at: now,
  };

  try {
    const table = args.admin.from("nora_web_provider_usage");
    const inserted = callMethod(table, "insert", payload);
    await inserted;
  } catch {
    // Provider usage tracking must never block Nora's answer.
  }
}
