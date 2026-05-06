// app/api/assistant_v7/assistant_nora_web_provider_router.ts
// Router provider web Nora.
// Implementa provider reali e fallback ordinato, senza fingere fonti.

import type {
  NoraWebNeedDecision,
  NoraWebSourceMeta,
} from "./assistant_nora_web_context";
import {
  runBraveWebSearch,
  runGeminiGroundingSearch,
  runSerperWebSearch,
  runTavilyWebSearch,
  runUnsupportedProviderSearch,
  type NoraWebProviderId,
  type NoraWebProviderSearchResult,
} from "./assistant_nora_web_providers";
import {
  recordNoraWebProviderUsageSoft,
  resolveNoraWebProviderQuotaSoft,
  type NoraWebProviderQuotaDbClient,
} from "./assistant_nora_web_provider_quota";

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
    quotaReason?: string | null;
  }>;
};

type NoraWebProviderDecision = NoraWebNeedDecision & {
  queryHints?: string[];
  preferredSourceHints?: string[];
  avoidSourceHints?: string[];
  maxResults?: number;
};

const SUPPORTED_PROVIDER_IDS: NoraWebProviderId[] = [
  "brave",
  "tavily",
  "gemini",
  "serper",
];

const GENERIC_WEB_COMMAND_PATTERNS = [
  /\bverifica\s+online\b/gi,
  /\bverificare\s+online\b/gi,
  /\bcontrolla\s+online\b/gi,
  /\bcontrollare\s+online\b/gi,
  /\bcerca\s+online\b/gi,
  /\bcercare\s+online\b/gi,
  /\bcerca\s+sul\s+web\b/gi,
  /\bcercare\s+sul\s+web\b/gi,
  /\bcontrolla\s+sul\s+web\b/gi,
  /\bverifica\s+sul\s+web\b/gi,
  /\btrovami\s+sul\s+web\b/gi,
  /\btrova\s+sul\s+web\b/gi,
  /\boltre\s+alle\s+fonti\s+interne\b/gi,
  /\boltre\s+ai\s+dati\s+interni\b/gi,
  /\bfonti\s+aggiornate\b/gi,
  /\bfonte\s+aggiornata\b/gi,
  /\bfonti\s+online\b/gi,
  /\bfonte\s+online\b/gi,
  /\binternet\b/gi,
  /\bweb\b/gi,
];

const DEFAULT_AVOID_SOURCE_HINTS = [
  "search console",
  "google search console",
  "controllo url",
  "controllare url",
  "verifica proprietà sito",
  "verificare la proprietà del sito",
  "crawler",
  "sitemap",
  "zendesk",
  "indicizzazione",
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
    return (
      String(process.env.NORA_WEB_BRAVE_ENABLED || "true").toLowerCase() !==
      "false"
    );
  }

  if (provider === "tavily") {
    return (
      String(process.env.NORA_WEB_TAVILY_ENABLED || "false").toLowerCase() ===
      "true"
    );
  }

  if (provider === "gemini") {
    return (
      String(process.env.NORA_WEB_GEMINI_ENABLED || "false").toLowerCase() ===
      "true"
    );
  }

  if (provider === "serper") {
    return (
      String(process.env.NORA_WEB_SERPER_ENABLED || "false").toLowerCase() ===
      "true"
    );
  }

  return false;
}

function normalizeRouterText(value: unknown) {
  return String(value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\w\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function compactRouterText(value: unknown, max = 260) {
  return String(value || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

function uniqueCompactList(values: Array<unknown>, max = 8) {
  const seen = new Set<string>();
  const out: string[] = [];

  for (const value of values) {
    const text = compactRouterText(value, 90);
    const key = normalizeRouterText(text);
    if (!text || !key || seen.has(key)) continue;

    seen.add(key);
    out.push(text);

    if (out.length >= max) break;
  }

  return out;
}

function stripGenericWebCommands(query: string) {
  let out = String(query || "");

  for (const pattern of GENERIC_WEB_COMMAND_PATTERNS) {
    out = out.replace(pattern, " ");
  }

  return out.replace(/\s+/g, " ").trim();
}

function repairCommonLaborQueryAliases(query: string) {
  return String(query || "")
    .replace(/\blivello\s+q1\b/gi, "livello QA quadro A")
    .replace(/\blivello\s+q\s*1\b/gi, "livello QA quadro A")
    .replace(/\blivello\s+q\b/gi, "livello QA quadro A")
    .replace(/\bq1\b/gi, "QA quadro A")
    .replace(/\bqa\b/gi, "QA")
    .replace(/\bqb\b/gi, "QB")
    .replace(/\s+/g, " ")
    .trim();
}

function inferQueryHints(decision: NoraWebProviderDecision) {
  const query = normalizeRouterText(decision.query);
  const hints: string[] = [];

  if (
    query.includes("ccnl") ||
    query.includes("pubblici esercizi") ||
    query.includes("ristorazione") ||
    query.includes("periodo di prova") ||
    query.includes("contratto") ||
    query.includes("stipendio") ||
    query.includes("lordo") ||
    query.includes("netto") ||
    query.includes("quadro")
  ) {
    hints.push("CCNL Pubblici Esercizi");
    hints.push("ristorazione turismo");
  }

  if (query.includes("periodo di prova")) {
    hints.push("Art. 110");
    hints.push("periodo di prova");
  }

  if (
    query.includes("stipendio") ||
    query.includes("lordo") ||
    query.includes("netto") ||
    query.includes("retribuzione") ||
    query.includes("tabelle retributive")
  ) {
    hints.push("tabelle retributive");
    hints.push("lordo tabellare");
    hints.push("netto indicativo");
  }

  if (
    query.includes("qa") ||
    query.includes("quadro") ||
    query.includes("quadro a")
  ) {
    hints.push("QA");
    hints.push("quadro A");
  }

  if (query.includes("qb") || query.includes("quadro b")) {
    hints.push("QB");
    hints.push("quadro B");
  }

  if (query.includes("haccp")) {
    hints.push("HACCP ristorazione");
  }

  if (query.includes("privacy") || query.includes("gdpr")) {
    hints.push("GDPR");
    hints.push("ristorazione");
  }

  return uniqueCompactList([...(decision.queryHints || []), ...hints], 8);
}

function inferPreferredSourceHints(decision: NoraWebProviderDecision) {
  const query = normalizeRouterText(decision.query);
  const hints: string[] = [];

  if (
    decision.preferredSourceType === "official" ||
    query.includes("ccnl") ||
    query.includes("inps") ||
    query.includes("inail") ||
    query.includes("normativa") ||
    query.includes("legge") ||
    query.includes("haccp") ||
    query.includes("privacy") ||
    query.includes("gdpr")
  ) {
    hints.push("FIPE");
    hints.push("Confcommercio");
    hints.push("CNEL");
    hints.push("Ministero del Lavoro");
  }

  if (query.includes("inps")) hints.push("INPS");
  if (query.includes("inail")) hints.push("INAIL");
  if (query.includes("privacy") || query.includes("gdpr")) hints.push("Garante Privacy");
  if (query.includes("haccp")) hints.push("Ministero della Salute");

  if (decision.preferredSourceType === "hospitality_practice") {
    hints.push("ospitalità");
    hints.push("ristorazione");
    hints.push("servizio sala");
  }

  return uniqueCompactList(
    [...(decision.preferredSourceHints || []), ...hints],
    8,
  );
}

function inferAvoidSourceHints(decision: NoraWebProviderDecision) {
  const query = normalizeRouterText(decision.query);
  const hints: string[] = [];

  if (
    query.includes("ccnl") ||
    query.includes("contratto") ||
    query.includes("periodo di prova") ||
    query.includes("stipendio") ||
    query.includes("lordo") ||
    query.includes("netto") ||
    query.includes("quadro")
  ) {
    hints.push(...DEFAULT_AVOID_SOURCE_HINTS);
  }

  return uniqueCompactList([...(decision.avoidSourceHints || []), ...hints], 12);
}

function buildProviderQuery(decision: NoraWebProviderDecision) {
  const cleanedBase = repairCommonLaborQueryAliases(
    stripGenericWebCommands(String(decision.query || "")),
  );

  const queryHints = inferQueryHints({
    ...decision,
    query: cleanedBase || decision.query,
  });

  const preferredSourceHints = inferPreferredSourceHints({
    ...decision,
    query: cleanedBase || decision.query,
  });

  const parts = uniqueCompactList(
    [
      cleanedBase || decision.query,
      ...queryHints,
      ...preferredSourceHints.slice(0, 4),
    ],
    10,
  );

  return parts.join(" ").replace(/\s+/g, " ").trim().slice(0, 260);
}

function buildProviderDecision(
  decision: NoraWebNeedDecision,
): NoraWebProviderDecision {
  const inputDecision = decision as NoraWebProviderDecision;
  const query = buildProviderQuery(inputDecision);
  const maxResultsRaw = Number(inputDecision.maxResults || 4);
  const maxResults =
    Number.isFinite(maxResultsRaw) && maxResultsRaw > 0
      ? Math.min(8, Math.max(1, Math.round(maxResultsRaw)))
      : 4;

  return {
    ...inputDecision,
    query,
    queryHints: inferQueryHints({
      ...inputDecision,
      query,
    }),
    preferredSourceHints: inferPreferredSourceHints({
      ...inputDecision,
      query,
    }),
    avoidSourceHints: inferAvoidSourceHints({
      ...inputDecision,
      query,
    }),
    maxResults,
  };
}

function sourceHaystack(source: NoraWebSourceMeta) {
  return normalizeRouterText(
    [
      source.title,
      source.url,
      source.snippet,
      source.sourceType,
      source.provider,
    ]
      .filter(Boolean)
      .join(" "),
  );
}

function sourceMatchesAvoidHints(
  source: NoraWebSourceMeta,
  avoidHints: string[],
) {
  const haystack = sourceHaystack(source);
  if (!haystack) return false;

  return avoidHints.some((hint) => {
    const normalizedHint = normalizeRouterText(hint);
    return normalizedHint && haystack.includes(normalizedHint);
  });
}

function scoreSourceForDecision(
  source: NoraWebSourceMeta,
  decision: NoraWebProviderDecision,
) {
  const haystack = sourceHaystack(source);
  let score = 0;

  if (!haystack) return score;

  for (const hint of decision.preferredSourceHints || []) {
    const normalizedHint = normalizeRouterText(hint);
    if (normalizedHint && haystack.includes(normalizedHint)) score += 6;
  }

  for (const hint of decision.queryHints || []) {
    const normalizedHint = normalizeRouterText(hint);
    if (normalizedHint && haystack.includes(normalizedHint)) score += 3;
  }

  if (decision.preferredSourceType === "official") {
    if (haystack.includes("fipe")) score += 10;
    if (haystack.includes("confcommercio")) score += 9;
    if (haystack.includes("cnel")) score += 8;
    if (haystack.includes("ministero")) score += 6;
    if (haystack.includes("inps")) score += 6;
    if (haystack.includes("inail")) score += 6;
  }

  if (decision.riskLevel === "high") {
    if (haystack.includes("blog")) score -= 2;
    if (haystack.includes("forum")) score -= 3;
  }

  return score;
}

function postProcessSources(args: {
  sources: NoraWebSourceMeta[];
  decision: NoraWebProviderDecision;
}) {
  const avoidHints = args.decision.avoidSourceHints || [];
  const maxResults = args.decision.maxResults || 4;

  const filtered = args.sources.filter(
    (source) => !sourceMatchesAvoidHints(source, avoidHints),
  );

  const usable = filtered.length > 0 ? filtered : args.sources;

  return [...usable]
    .sort((a, b) => {
      const scoreA = scoreSourceForDecision(a, args.decision);
      const scoreB = scoreSourceForDecision(b, args.decision);
      return scoreB - scoreA;
    })
    .slice(0, maxResults);
}

async function runProviderSearch(args: {
  provider: NoraWebProviderId;
  decision: NoraWebProviderDecision;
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

  if (args.provider === "tavily") {
    return runTavilyWebSearch({
      decision: args.decision,
    });
  }

  if (args.provider === "serper") {
    return runSerperWebSearch({
      decision: args.decision,
    });
  }

  if (args.provider === "gemini") {
    return runGeminiGroundingSearch({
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
  admin?: NoraWebProviderQuotaDbClient | null;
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

  const providerDecision = buildProviderDecision(args.decision);

  if (!providerDecision.query) {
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
    const quota = await resolveNoraWebProviderQuotaSoft({
      admin: args.admin,
      provider,
      decision: providerDecision,
    });

    if (!quota.allowed) {
      attempts.push({
        provider,
        attempted: false,
        ok: false,
        unavailable: true,
        error: quota.reason,
        latencyMs: 0,
        rawResultCount: 0,
        quotaReason: quota.reason,
      });
      continue;
    }

    const result = await runProviderSearch({
      provider,
      decision: providerDecision,
    });

    attempts.push({
      ...compactAttempt(result),
      quotaReason: quota.reason,
    });

    await recordNoraWebProviderUsageSoft({
      admin: args.admin,
      provider,
      decision: providerDecision,
      monthKey: quota.monthKey,
      attempted: result.attempted,
      success: result.ok,
      resultCount: result.rawResultCount,
      latencyMs: result.latencyMs,
      errorCode: result.error,
    });

    const sources = postProcessSources({
      sources: result.sources,
      decision: providerDecision,
    });

    if (result.ok && sources.length > 0) {
      return {
        ok: true,
        provider: result.provider,
        attempted: true,
        unavailable: false,
        sources,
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
