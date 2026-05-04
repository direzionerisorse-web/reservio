// app/api/assistant_v7/assistant_nora_web_provider_router.ts
// Router provider web Nora.
// Per ora implementa Brave come primo provider reale.
// Tavily, Gemini e Serper sono predisposti, ma non fingono supporto.

import type {
  NoraWebNeedDecision,
  NoraWebSourceMeta,
} from "./assistant_nora_web_context";
import {
  runBraveWebSearch,
  runUnsupportedProviderSearch,
  type NoraWebProviderId,
  type NoraWebProviderSearchResult,
} from "./assistant_nora_web_providers";

export type NoraWebProviderRouterResult = {
  ok: boolean;
  provider: string | null;
  attempted: boolean;
  unavailable: boolean;
  sources: NoraWebSourceMeta[];
  error: string | null;
  attempts: Array<{
    provider: string;
    attempted: boolean;
    ok: boolean;
    unavailable: boolean;
    error: string | null;
    latencyMs: number;
    rawResultCount: number;
  }>;
};

const SUPPORTED_PROVIDER_IDS: NoraWebProviderId[] = [
  "brave",
  "tavily",
  "gemini",
  "serper",
];

function normalizeProviderId(value: unknown): NoraWebProviderId | null {
  const text = String(value || "")
    .trim()
    .toLowerCase();

  if (SUPPORTED_PROVIDER_IDS.includes(text as NoraWebProviderId)) {
    return text as NoraWebProviderId;
  }

  return null;
}

function parseProviderOrder() {
  const raw = String(process.env.NORA_WEB_PROVIDER_ORDER || "brave").trim();

  const providers = raw
    .split(",")
    .map((item) => normalizeProviderId(item))
    .filter((item): item is NoraWebProviderId => !!item);

  return providers.length > 0 ? providers : (["brave"] as NoraWebProviderId[]);
}

function isProviderEnabled(provider: NoraWebProviderId) {
  if (String(process.env.NORA_WEB_ENABLED || "true").toLowerCase() === "false") {
    return false;
  }

  if (provider === "brave") {
    return String(process.env.NORA_WEB_BRAVE_ENABLED || "true").toLowerCase() !== "false";
  }

  if (provider === "tavily") {
    return String(process.env.NORA_WEB_TAVILY_ENABLED || "false").toLowerCase() === "true";
  }

  if (provider === "gemini") {
    return String(process.env.NORA_WEB_GEMINI_ENABLED || "false").toLowerCase() === "true";
  }

  if (provider === "serper") {
    return String(process.env.NORA_WEB_SERPER_ENABLED || "false").toLowerCase() === "true";
  }

  return false;
}

async function runProviderSearch(args: {
  provider: NoraWebProviderId;
  decision: NoraWebNeedDecision;
}): Promise<NoraWebProviderSearchResult> {
  if (!isProviderEnabled(args.provider)) {
    return {
      ok: false,
      provider: args.provider,
      attempted: false,
      unavailable: true,
      query: args.decision.query,
      sources: [],
      rawResultCount: 0,
      latencyMs: 0,
      error: `${args.provider}_provider_disabled`,
    };
  }

  if (args.provider === "brave") {
    return runBraveWebSearch({
      decision: args.decision,
    });
  }

  return runUnsupportedProviderSearch({
    provider: args.provider,
    decision: args.decision,
  });
}

function compactAttempt(result: NoraWebProviderSearchResult) {
  return {
    provider: result.provider,
    attempted: result.attempted,
    ok: result.ok,
    unavailable: result.unavailable,
    error: result.error,
    latencyMs: result.latencyMs,
    rawResultCount: result.rawResultCount,
  };
}

export async function resolveNoraWebProviderContext(args: {
  decision: NoraWebNeedDecision;
}): Promise<NoraWebProviderRouterResult> {
  if (!args.decision.shouldUseWeb) {
    return {
      ok: false,
      provider: null,
      attempted: false,
      unavailable: false,
      sources: [],
      error: null,
      attempts: [],
    };
  }

  if (!args.decision.query) {
    return {
      ok: false,
      provider: null,
      attempted: false,
      unavailable: true,
      sources: [],
      error: "missing_query",
      attempts: [],
    };
  }

  const providerOrder = parseProviderOrder();
  const attempts: NoraWebProviderRouterResult["attempts"] = [];

  for (const provider of providerOrder) {
    const result = await runProviderSearch({
      provider,
      decision: args.decision,
    });

    attempts.push(compactAttempt(result));

    if (result.ok && result.sources.length > 0) {
      return {
        ok: true,
        provider: result.provider,
        attempted: true,
        unavailable: false,
        sources: result.sources,
        error: null,
        attempts,
      };
    }
  }

  const attemptedAny = attempts.some((attempt) => attempt.attempted);
  const lastError =
    [...attempts]
      .reverse()
      .map((attempt) => attempt.error)
      .find(Boolean) || "no_web_provider_available";

  return {
    ok: false,
    provider: attempts[0]?.provider || null,
    attempted: attemptedAny,
    unavailable: true,
    sources: [],
    error: lastError,
    attempts,
  };
}