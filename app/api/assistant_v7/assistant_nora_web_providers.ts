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

type TavilyResult = {
  title?: unknown;
  url?: unknown;
  content?: unknown;
  raw_content?: unknown;
};

type TavilySearchPayload = {
  results?: TavilyResult[];
};

type SerperOrganicResult = {
  title?: unknown;
  link?: unknown;
  snippet?: unknown;
};

type SerperSearchPayload = {
  organic?: SerperOrganicResult[];
};

type GeminiGroundingChunk = {
  web?: {
    uri?: unknown;
    title?: unknown;
  };
};

type GeminiCandidate = {
  content?: {
    parts?: Array<{
      text?: unknown;
    }>;
  };
  groundingMetadata?: {
    groundingChunks?: GeminiGroundingChunk[];
    webSearchQueries?: unknown[];
  };
};

type GeminiGroundingPayload = {
  candidates?: GeminiCandidate[];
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

function normalizeTavilySources(args: {
  payload: TavilySearchPayload;
  decision: NoraWebNeedDecision;
  maxResults: number;
}): NoraWebSourceMeta[] {
  const results = Array.isArray(args.payload.results)
    ? args.payload.results
    : [];
  const sources: NoraWebSourceMeta[] = [];

  for (const item of results) {
    const url = isLikelyHttpUrl(item.url) ? String(item.url).trim() : "";
    if (!url) continue;

    sources.push({
      title: compactText(item.title, 180) || "Fonte web",
      url,
      snippet: compactText(item.content || item.raw_content, 420),
      sourceType: sourceTypeForDecision(args.decision),
      provider: "tavily",
    });

    if (sources.length >= args.maxResults) break;
  }

  return sources;
}

function normalizeSerperSources(args: {
  payload: SerperSearchPayload;
  decision: NoraWebNeedDecision;
  maxResults: number;
}): NoraWebSourceMeta[] {
  const results = Array.isArray(args.payload.organic)
    ? args.payload.organic
    : [];
  const sources: NoraWebSourceMeta[] = [];

  for (const item of results) {
    const url = isLikelyHttpUrl(item.link) ? String(item.link).trim() : "";
    if (!url) continue;

    sources.push({
      title: compactText(item.title, 180) || "Fonte web",
      url,
      snippet: compactText(item.snippet, 420),
      sourceType: sourceTypeForDecision(args.decision),
      provider: "serper",
    });

    if (sources.length >= args.maxResults) break;
  }

  return sources;
}

function normalizeGeminiGroundingSources(args: {
  payload: GeminiGroundingPayload;
  decision: NoraWebNeedDecision;
  maxResults: number;
}): NoraWebSourceMeta[] {
  const candidates = Array.isArray(args.payload.candidates)
    ? args.payload.candidates
    : [];
  const sources: NoraWebSourceMeta[] = [];
  const seen = new Set<string>();

  for (const candidate of candidates) {
    const chunks = Array.isArray(candidate.groundingMetadata?.groundingChunks)
      ? candidate.groundingMetadata?.groundingChunks || []
      : [];

    for (const chunk of chunks) {
      const url = isLikelyHttpUrl(chunk.web?.uri)
        ? String(chunk.web?.uri).trim()
        : "";
      if (!url || seen.has(url)) continue;

      seen.add(url);
      sources.push({
        title: compactText(chunk.web?.title, 180) || "Fonte web",
        url,
        snippet: "",
        sourceType: sourceTypeForDecision(args.decision),
        provider: "gemini",
      });

      if (sources.length >= args.maxResults) return sources;
    }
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

  const timeoutMs = clampNumber(
    envNumber("NORA_WEB_TIMEOUT_MS", 4500),
    1200,
    9000,
  );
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

export async function runTavilyWebSearch(args: {
  decision: NoraWebNeedDecision;
}): Promise<NoraWebProviderSearchResult> {
  const startedAt = Date.now();
  const provider: NoraWebProviderId = "tavily";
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

  const apiKey = envText("TAVILY_API_KEY");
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
      error: "missing_tavily_api_key",
    };
  }

  const timeoutMs = clampNumber(
    envNumber("NORA_WEB_TIMEOUT_MS", 4500),
    1200,
    9000,
  );
  const maxResults = clampNumber(envNumber("NORA_WEB_MAX_RESULTS", 4), 1, 8);
  const timeout = buildTimeoutSignal(timeoutMs);

  try {
    const res = await fetch("https://api.tavily.com/search", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        query,
        max_results: maxResults,
        search_depth: envText("TAVILY_SEARCH_DEPTH") || "basic",
        include_answer: false,
        include_raw_content: false,
      }),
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
        error: `tavily_http_${res.status}`,
      };
    }

    const payload = (await res.json()) as TavilySearchPayload;
    const rawResults = Array.isArray(payload.results) ? payload.results : [];
    const sources = normalizeTavilySources({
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
      error: sources.length > 0 ? null : "tavily_no_usable_sources",
    };
  } catch (error) {
    const message =
      error instanceof Error && error.name === "AbortError"
        ? "tavily_timeout"
        : error instanceof Error
          ? error.message
          : "tavily_unknown_error";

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

export async function runSerperWebSearch(args: {
  decision: NoraWebNeedDecision;
}): Promise<NoraWebProviderSearchResult> {
  const startedAt = Date.now();
  const provider: NoraWebProviderId = "serper";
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

  const apiKey = envText("SERPER_API_KEY");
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
      error: "missing_serper_api_key",
    };
  }

  const timeoutMs = clampNumber(
    envNumber("NORA_WEB_TIMEOUT_MS", 4500),
    1200,
    9000,
  );
  const maxResults = clampNumber(envNumber("NORA_WEB_MAX_RESULTS", 4), 1, 8);
  const timeout = buildTimeoutSignal(timeoutMs);

  try {
    const res = await fetch("https://google.serper.dev/search", {
      method: "POST",
      headers: {
        "X-API-KEY": apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        q: query,
        num: maxResults,
        gl: (envText("NORA_WEB_COUNTRY") || "IT").toLowerCase(),
        hl: envText("NORA_WEB_SEARCH_LANG") || "it",
      }),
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
        error: `serper_http_${res.status}`,
      };
    }

    const payload = (await res.json()) as SerperSearchPayload;
    const rawResults = Array.isArray(payload.organic) ? payload.organic : [];
    const sources = normalizeSerperSources({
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
      error: sources.length > 0 ? null : "serper_no_usable_sources",
    };
  } catch (error) {
    const message =
      error instanceof Error && error.name === "AbortError"
        ? "serper_timeout"
        : error instanceof Error
          ? error.message
          : "serper_unknown_error";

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

export async function runGeminiGroundingSearch(args: {
  decision: NoraWebNeedDecision;
}): Promise<NoraWebProviderSearchResult> {
  const startedAt = Date.now();
  const provider: NoraWebProviderId = "gemini";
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

  const apiKey = envText("GEMINI_API_KEY") || envText("GOOGLE_API_KEY");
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
      error: "missing_gemini_api_key",
    };
  }

  const timeoutMs = clampNumber(
    envNumber("NORA_WEB_TIMEOUT_MS", 4500),
    1200,
    9000,
  );
  const maxResults = clampNumber(envNumber("NORA_WEB_MAX_RESULTS", 4), 1, 8);
  const model = envText("NORA_WEB_GEMINI_MODEL") || "gemini-2.5-flash";
  const timeout = buildTimeoutSignal(timeoutMs);

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify({
          contents: [{ parts: [{ text: query }] }],
          tools: [{ google_search: {} }],
        }),
        signal: timeout.signal,
      },
    );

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
        error: `gemini_http_${res.status}`,
      };
    }

    const payload = (await res.json()) as GeminiGroundingPayload;
    const rawResults =
      payload.candidates?.reduce((count, candidate) => {
        return (
          count + (candidate.groundingMetadata?.groundingChunks?.length || 0)
        );
      }, 0) || 0;
    const sources = normalizeGeminiGroundingSources({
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
      rawResultCount: rawResults,
      latencyMs: Date.now() - startedAt,
      error: sources.length > 0 ? null : "gemini_no_grounding_sources",
    };
  } catch (error) {
    const message =
      error instanceof Error && error.name === "AbortError"
        ? "gemini_timeout"
        : error instanceof Error
          ? error.message
          : "gemini_unknown_error";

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
