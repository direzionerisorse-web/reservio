// app/api/assistant_v7/assistant_nora_web_providers.ts
// Provider web reali per Nora.
// Regola: nessuna fonte inventata, nessuna risposta sintetizzata qui.
// Questo file recupera solo risultati e li normalizza.

import type {
  NoraWebNeedDecision,
  NoraWebPreferredSourceType,
  NoraWebSourceMeta,
} from "./assistant_nora_web_context";

export type NoraWebProviderId =
  | "brave"
  | "tavily"
  | "gemini"
  | "serper";

export type NoraWebProviderSearchResult = {
  ok: boolean;
  provider: NoraWebProviderId;
  attempted: boolean;
  unavailable: boolean;
  query: string | null;
  sources: NoraWebSourceMeta[];
  rawResultCount: number;
  latencyMs: number;
  error: string | null;
};

type BraveWebResult = {
  title?: unknown;
  url?: unknown;
  description?: unknown;
  profile?: {
    name?: unknown;
    url?: unknown;
  };
};

type BraveSearchPayload = {
  web?: {
    results?: BraveWebResult[];
  };
};

function envText(name: string) {
  return String(process.env[name] || "").trim();
}

function envNumber(name: string, fallback: number) {
  const raw = Number(process.env[name]);
  return Number.isFinite(raw) && raw > 0 ? raw : fallback;
}

function clampNumber(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function compactText(value: unknown, maxLength = 320) {
  return String(value || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength);
}

function isLikelyHttpUrl(value: unknown) {
  const text = String(value || "").trim();
  return /^https?:\/\//i.test(text);
}

function sourceTypeForDecision(
  decision: NoraWebNeedDecision,
): NoraWebPreferredSourceType {
  return decision.preferredSourceType === "none"
    ? "public_info"
    : decision.preferredSourceType;
}

function buildTimeoutSignal(timeoutMs: number) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  return {
    signal: controller.signal,
    clear: () => clearTimeout(timeout),
  };
}

function normalizeBraveSources(args: {
  payload: BraveSearchPayload;
  decision: NoraWebNeedDecision;
  maxResults: number;
}): NoraWebSourceMeta[] {
  const results = Array.isArray(args.payload.web?.results)
    ? args.payload.web?.results || []
    : [];

  const sources: NoraWebSourceMeta[] = [];

  for (const item of results) {
    const title =
      compactText(item.title, 180) ||
      compactText(item.profile?.name, 180) ||
      "Fonte web";

    const url = isLikelyHttpUrl(item.url)
      ? String(item.url).trim()
      : isLikelyHttpUrl(item.profile?.url)
        ? String(item.profile?.url).trim()
        : "";

    if (!url) continue;

    sources.push({
      title,
      url,
      snippet: compactText(item.description, 420),
      sourceType: sourceTypeForDecision(args.decision),
      provider: "brave",
    });

    if (sources.length >= args.maxResults) break;
  }

  return sources;
}

export async function runBraveWebSearch(args: {
  decision: NoraWebNeedDecision;
}): Promise<NoraWebProviderSearchResult> {
  const startedAt = Date.now();
  const provider: NoraWebProviderId = "brave";
  const query = String(args.decision.query || "").trim();

  if (!query) {
    return {
      ok: false,
      provider,
      attempted: false,
      unavailable: true,
      query: null,
      sources: [],
      rawResultCount: 0,
      latencyMs: Date.now() - startedAt,
      error: "missing_query",
    };
  }

  const apiKey = envText("BRAVE_SEARCH_API_KEY");

  if (!apiKey) {
    return {
      ok: false,
      provider,
      attempted: false,
      unavailable: true,
      query,
      sources: [],
      rawResultCount: 0,
      latencyMs: Date.now() - startedAt,
      error: "missing_brave_search_api_key",
    };
  }

  const timeoutMs = clampNumber(envNumber("NORA_WEB_TIMEOUT_MS", 4500), 1200, 9000);
  const maxResults = clampNumber(envNumber("NORA_WEB_MAX_RESULTS", 4), 1, 8);
  const braveCount = clampNumber(maxResults, 1, 10);

  const url = new URL("https://api.search.brave.com/res/v1/web/search");
  url.searchParams.set("q", query);
  url.searchParams.set("count", String(braveCount));
  url.searchParams.set("country", envText("NORA_WEB_COUNTRY") || "IT");
  url.searchParams.set("search_lang", envText("NORA_WEB_SEARCH_LANG") || "it");
  url.searchParams.set("safesearch", "moderate");

  const timeout = buildTimeoutSignal(timeoutMs);

  try {
    const res = await fetch(url.toString(), {
      method: "GET",
      headers: {
        Accept: "application/json",
        "Accept-Encoding": "gzip",
        "Cache-Control": "no-cache",
        "X-Subscription-Token": apiKey,
      },
      signal: timeout.signal,
    });

    if (!res.ok) {
      return {
        ok: false,
        provider,
        attempted: true,
        unavailable: true,
        query,
        sources: [],
        rawResultCount: 0,
        latencyMs: Date.now() - startedAt,
        error: `brave_http_${res.status}`,
      };
    }

    const payload = (await res.json()) as BraveSearchPayload;
    const rawResults = Array.isArray(payload.web?.results)
      ? payload.web?.results || []
      : [];
    const sources = normalizeBraveSources({
      payload,
      decision: args.decision,
      maxResults,
    });

    return {
      ok: sources.length > 0,
      provider,
      attempted: true,
      unavailable: sources.length === 0,
      query,
      sources,
      rawResultCount: rawResults.length,
      latencyMs: Date.now() - startedAt,
      error: sources.length > 0 ? null : "brave_no_usable_sources",
    };
  } catch (error) {
    const message =
      error instanceof Error && error.name === "AbortError"
        ? "brave_timeout"
        : error instanceof Error
          ? error.message
          : "brave_unknown_error";

    return {
      ok: false,
      provider,
      attempted: true,
      unavailable: true,
      query,
      sources: [],
      rawResultCount: 0,
      latencyMs: Date.now() - startedAt,
      error: message,
    };
  } finally {
    timeout.clear();
  }
}

export async function runUnsupportedProviderSearch(args: {
  provider: NoraWebProviderId;
  decision: NoraWebNeedDecision;
}): Promise<NoraWebProviderSearchResult> {
  const startedAt = Date.now();

  return {
    ok: false,
    provider: args.provider,
    attempted: false,
    unavailable: true,
    query: args.decision.query,
    sources: [],
    rawResultCount: 0,
    latencyMs: Date.now() - startedAt,
    error: `${args.provider}_provider_not_configured_yet`,
  };
}