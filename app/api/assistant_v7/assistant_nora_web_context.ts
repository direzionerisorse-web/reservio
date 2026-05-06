// app/api/assistant_v7/assistant_nora_web_context.ts
// Runtime fail-closed per il contesto web di Nora.
// Questo file NON finge ricerche web: decide quando il web serve,
// chiama solo provider reali configurati e restituisce contesto sicuro.

import {
  buildNoraWebSearchFocus,
  detectNoraWebKnowledgePolicy,
  type NoraWebKnowledgeDomain,
  type NoraWebKnowledgeLane,
} from "./assistant_nora_web_policy";
import { resolveNoraWebProviderContext } from "./assistant_nora_web_provider_router";
import {
  writeNoraWebKnowledgeCandidateSoft,
  type NoraWebKnowledgeCandidateStatus,
} from "./assistant_nora_web_knowledge_candidate";
import {
  readNoraWebSearchCache,
  readNoraWebSearchCacheFromDb,
  resolveNoraWebSearchCacheDecision,
  writeNoraWebSearchCache,
  writeNoraWebSearchCacheToDb,
  type NoraWebSearchCacheDbClient,
  type NoraWebSearchCacheScope,
  type NoraWebSearchCacheStatus,
} from "./assistant_nora_web_search_cache";

export type NoraWebPreferredSourceType =
  | "official"
  | "authoritative"
  | "hospitality_practice"
  | "public_info"
  | "none";

export type NoraWebRiskLevel = "low" | "medium" | "high";

export type NoraWebNeedDecision = {
  shouldUseWeb: boolean;
  lane: NoraWebKnowledgeLane;
  domain: NoraWebKnowledgeDomain;
  reason: string | null;
  query: string | null;
  queryHints: string[];
  preferredSourceHints: string[];
  avoidSourceHints: string[];
  maxResults: number;
  preferredSourceType: NoraWebPreferredSourceType;
  riskLevel: NoraWebRiskLevel;
};

export type NoraWebSourceMeta = {
  title: string;
  url?: string;
  snippet?: string;
  sourceType?: NoraWebPreferredSourceType;
  provider?: string;
};

export type NoraWebRuntimeLane =
  | "off"
  | "needed_but_unavailable"
  | "provider_result";

export type NoraWebContextResult = {
  used: boolean;
  unavailable: boolean;
  contextText: string;
  sources: NoraWebSourceMeta[];
  reason: string | null;
  query: string | null;
  lane: NoraWebRuntimeLane;
  policyLane: NoraWebKnowledgeLane;
  policyDomain: NoraWebKnowledgeDomain;
  riskLevel: NoraWebRiskLevel;
  latencyMs: number;
  provider: string | null;
  providerAttempted: boolean;
  providerError: string | null;
  resultCount: number;
  cacheStatus: NoraWebSearchCacheStatus;
  cacheScope: NoraWebSearchCacheScope;
  cacheKey: string | null;
  cacheTtlMs: number | null;
  cacheReason: string | null;
  knowledgeCandidateStatus: NoraWebKnowledgeCandidateStatus;
  knowledgeCandidateKey: string | null;
  knowledgeCandidateReason: string | null;
};

function normalizeNoraWebText(value: unknown) {
  return String(value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\w\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function hasAny(text: string, needles: string[]) {
  return needles.some((needle) => {
    const normalizedNeedle = normalizeNoraWebText(needle);
    return normalizedNeedle ? text.includes(normalizedNeedle) : false;
  });
}

function compactForSearch(value: unknown, max = 220) {
  return String(value || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

function uniqueCompact(values: Array<string | null | undefined>) {
  return Array.from(
    new Set(
      values
        .map((value) => compactForSearch(value, 180))
        .filter(Boolean),
    ),
  );
}

function buildCompactQuery(args: {
  userMessage?: string | null;
  currentDomain?: string | null;
  queryHints?: string[];
}) {
  const userMessage = compactForSearch(args.userMessage, 220);
  const currentDomain = compactForSearch(args.currentDomain, 120);
  const hints = Array.isArray(args.queryHints) ? args.queryHints : [];

  const usefulHints = hints
    .map((hint) => compactForSearch(hint, 90))
    .filter(Boolean)
    .filter((hint) => {
      const normalized = normalizeNoraWebText(hint);

      if (!normalized) return false;

      return !hasAny(normalized, [
        "fonti autorevoli",
        "fonti aggiornate",
        "fonti ufficiali quando disponibili",
        "wepax dati interni prima",
        "manuale operativo interno",
        "director",
        "memoria operativa",
        "dati tenant",
      ]);
    })
    .slice(0, 4);

  const base = uniqueCompact([
    userMessage,
    currentDomain,
    ...usefulHints,
  ]).join(" ");

  if (!base) return null;

  return base.replace(/\s+/g, " ").trim().slice(0, 320);
}

function inferPreferredSourceType(args: {
  normalizedText: string;
  lane: NoraWebKnowledgeLane;
  domain: NoraWebKnowledgeDomain;
}): NoraWebPreferredSourceType {
  const { normalizedText, lane, domain } = args;

  if (
    domain === "labor_ccnl" ||
    domain === "haccp_food_safety" ||
    domain === "privacy_legal"
  ) {
    return "official";
  }

  if (
    hasAny(normalizedText, [
      "ccnl",
      "inps",
      "inail",
      "ispettorato",
      "ministero",
      "privacy",
      "gdpr",
      "garante",
      "haccp",
      "asl",
      "legge",
      "normativa",
      "obbligo",
      "sanzione",
      "contratto",
      "malattia",
      "ferie",
      "rol",
      "tfr",
      "preavviso",
      "periodo di prova",
      "licenziamento",
      "disciplinare",
    ])
  ) {
    return "official";
  }

  if (lane === "web_verify") return "authoritative";

  if (
    domain === "hospitality_service" ||
    domain === "restaurant_operations" ||
    hasAny(normalizedText, [
      "accoglienza",
      "servizio",
      "sala",
      "bon ton",
      "ospitalita",
      "cliente arrabbiato",
      "cliente nervoso",
      "reclamo",
      "recensione negativa",
      "whatsapp cliente",
      "comunicazione cliente",
      "maitre",
      "direttore di sala",
      "staff",
      "briefing",
      "debrief",
    ])
  ) {
    return "hospitality_practice";
  }

  if (lane === "web_research" || lane === "web_enrich") {
    return "public_info";
  }

  return "none";
}

function inferRiskLevel(args: {
  normalizedText: string;
  lane: NoraWebKnowledgeLane;
  domain: NoraWebKnowledgeDomain;
}): NoraWebRiskLevel {
  const { normalizedText, lane, domain } = args;

  if (
    domain === "labor_ccnl" ||
    domain === "haccp_food_safety" ||
    domain === "privacy_legal"
  ) {
    return "high";
  }

  if (
    hasAny(normalizedText, [
      "legge",
      "legale",
      "normativa",
      "privacy",
      "gdpr",
      "ccnl",
      "inps",
      "inail",
      "ispettorato",
      "asl",
      "haccp normativa",
      "sanzione",
      "obbligo",
      "licenziamento",
      "disciplinare",
      "malattia",
      "tfr",
      "preavviso",
    ])
  ) {
    return "high";
  }

  if (lane === "web_verify") return "medium";

  if (lane === "web_research") return "medium";

  return "low";
}

function isClearlyLiveRestaurantDataRequest(normalizedText: string) {
  const liveDataSignals = [
    "quante prenotazioni",
    "prenotazioni ho",
    "prenotazioni abbiamo",
    "stasera",
    "oggi",
    "domani",
    "coperti",
    "tavoli occupati",
    "tavoli liberi",
    "check in",
    "checkin",
    "arrivi",
    "eventi di oggi",
    "turno di oggi",
    "fine servizio",
    "inizio servizio",
    "riordini aperti",
    "ordini di servizio",
    "calendario",
    "rubrica clienti",
  ];

  const internalSignals = [
    "wepax",
    "nora",
    "director",
    "prenotazione",
    "prenotazioni",
    "tavolo",
    "tavoli",
    "cliente",
    "clienti",
    "evento",
    "eventi",
    "preventivo",
    "preventivi",
    "servizio",
    "turno",
    "haccp",
  ];

  return (
    hasAny(normalizedText, liveDataSignals) &&
    hasAny(normalizedText, internalSignals)
  );
}

function filterOutClearlyBadSources(args: {
  sources: NoraWebSourceMeta[];
  avoidSourceHints: string[];
}) {
  const avoidHints = args.avoidSourceHints
    .map((hint) => normalizeNoraWebText(hint))
    .filter(Boolean);

  if (!avoidHints.length) return args.sources;

  return args.sources.filter((source) => {
    const haystack = normalizeNoraWebText(
      [
        source.title,
        source.url,
        source.snippet,
        source.provider,
        source.sourceType,
      ]
        .filter(Boolean)
        .join(" "),
    );

    if (!haystack) return false;

    return !avoidHints.some((hint) => haystack.includes(hint));
  });
}

function scoreSourceForPolicy(args: {
  source: NoraWebSourceMeta;
  preferredSourceHints: string[];
}) {
  const haystack = normalizeNoraWebText(
    [
      args.source.title,
      args.source.url,
      args.source.snippet,
      args.source.provider,
      args.source.sourceType,
    ]
      .filter(Boolean)
      .join(" "),
  );

  let score = 0;

  for (const hint of args.preferredSourceHints) {
    const normalizedHint = normalizeNoraWebText(hint);
    if (normalizedHint && haystack.includes(normalizedHint)) {
      score += 5;
    }
  }

  if (args.source.sourceType === "official") score += 8;
  if (args.source.sourceType === "authoritative") score += 5;
  if (args.source.sourceType === "hospitality_practice") score += 3;

  if (/\.gov\.it|\.gouv\.|\.europa\.eu|\.inps\.it|\.inail\.it|\.cnel\.it/i.test(args.source.url || "")) {
    score += 8;
  }

  if (/fipe|confcommercio|ministero|garante|asl|ats|ispettorato/i.test(args.source.url || "")) {
    score += 6;
  }

  return score;
}

function rankSourcesForPolicy(args: {
  sources: NoraWebSourceMeta[];
  preferredSourceHints: string[];
  maxResults: number;
}) {
  return [...args.sources]
    .map((source, index) => ({
      source,
      index,
      score: scoreSourceForPolicy({
        source,
        preferredSourceHints: args.preferredSourceHints,
      }),
    }))
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return a.index - b.index;
    })
    .map((item) => item.source)
    .slice(0, Math.max(1, args.maxResults || 4));
}

function prepareProviderSources(args: {
  sources: NoraWebSourceMeta[];
  decision: NoraWebNeedDecision;
}) {
  const cleanSources = args.sources
    .filter((source) => source && typeof source === "object")
    .map((source) => ({
      title: compactForSearch(source.title || "Fonte web", 180),
      url: compactForSearch(source.url, 500),
      snippet: compactForSearch(source.snippet, 900),
      sourceType: source.sourceType,
      provider: compactForSearch(source.provider, 80),
    }))
    .filter((source) => source.title || source.url || source.snippet);

  const withoutBadSources = filterOutClearlyBadSources({
    sources: cleanSources,
    avoidSourceHints: args.decision.avoidSourceHints,
  });

  return rankSourcesForPolicy({
    sources: withoutBadSources,
    preferredSourceHints: args.decision.preferredSourceHints,
    maxResults: args.decision.maxResults,
  });
}

export function detectNoraWebNeed(args: {
  userMessage?: string | null;
  currentDomain?: string | null;
}): NoraWebNeedDecision {
  const normalizedText = normalizeNoraWebText(
    `${args.userMessage || ""} ${args.currentDomain || ""}`,
  );

  const policy = detectNoraWebKnowledgePolicy({
    userMessage: args.userMessage,
    currentDomain: args.currentDomain,
  });

  const searchFocus = buildNoraWebSearchFocus({
    userMessage: args.userMessage,
    currentDomain: args.currentDomain,
  });

  const domain = searchFocus.domain || policy.domain;
  const queryHints = uniqueCompact(searchFocus.queryHints || []);
  const preferredSourceHints = uniqueCompact(
    searchFocus.preferredSourceHints || policy.preferredSourceHints || [],
  );
  const avoidSourceHints = uniqueCompact(
    searchFocus.avoidSourceHints || policy.avoidSourceHints || [],
  );
  const maxResults =
    Number.isFinite(Number(searchFocus.maxResults)) &&
    Number(searchFocus.maxResults) > 0
      ? Math.min(8, Math.max(1, Number(searchFocus.maxResults)))
      : Math.min(8, Math.max(1, Number(policy.maxResults || 4)));

  if (!normalizedText) {
    return {
      shouldUseWeb: false,
      lane: policy.lane,
      domain,
      reason: null,
      query: null,
      queryHints,
      preferredSourceHints,
      avoidSourceHints,
      maxResults,
      preferredSourceType: "none",
      riskLevel: "low",
    };
  }

  if (isClearlyLiveRestaurantDataRequest(normalizedText)) {
    return {
      shouldUseWeb: false,
      lane: "native_first",
      domain: "wepax_internal",
      reason:
        "La richiesta sembra riguardare dati vivi del locale: devono prevalere WePAX, memoria, Director e dati tenant.",
      query: null,
      queryHints,
      preferredSourceHints,
      avoidSourceHints,
      maxResults,
      preferredSourceType: "none",
      riskLevel: "low",
    };
  }

  const shouldUseWeb =
    policy.lane === "web_verify" ||
    policy.lane === "web_research" ||
    policy.lane === "web_enrich";

  return {
    shouldUseWeb,
    lane: policy.lane,
    domain,
    reason: shouldUseWeb ? policy.reason : null,
    query: shouldUseWeb
      ? buildCompactQuery({
          userMessage: args.userMessage,
          currentDomain: args.currentDomain,
          queryHints,
        })
      : null,
    queryHints,
    preferredSourceHints,
    avoidSourceHints,
    maxResults,
    preferredSourceType: inferPreferredSourceType({
      normalizedText,
      lane: policy.lane,
      domain,
    }),
    riskLevel: inferRiskLevel({
      normalizedText,
      lane: policy.lane,
      domain,
    }),
  };
}

export function buildNoraWebContextText(args: {
  decision: NoraWebNeedDecision;
  providerAvailable: boolean;
  provider?: string | null;
  sources?: NoraWebSourceMeta[];
  providerError?: string | null;
}) {
  const sources = args.sources || [];

  if (!args.decision.shouldUseWeb) {
    return "";
  }

  if (!args.providerAvailable) {
    return [
      "CONTESTO_WEB_NORA",
      "- Stato: web utile ma non disponibile in runtime.",
      `- Ambito: ${args.decision.domain}`,
      `- Corsia policy: ${args.decision.lane}`,
      `- Motivo: ${args.decision.reason || "non specificato"}`,
      `- Tipo fonte attesa: ${args.decision.preferredSourceType}`,
      `- Rischio risposta: ${args.decision.riskLevel}`,
      args.decision.query ? `- Ricerca preparata: ${args.decision.query}` : "",
      args.provider ? `- Provider richiesto: ${args.provider}` : "",
      args.providerError ? `- Errore provider: ${args.providerError}` : "",
      "- Disciplina: non fingere fonti web, non citare risultati non letti, usa solo fonti interne disponibili.",
      "- Se la domanda richiede aggiornamento normativo o fonte ufficiale e il dato interno non basta, rispondi con prudenza e indica che serve verifica su fonte aggiornata.",
    ]
      .filter(Boolean)
      .join("\n");
  }

  if (sources.length === 0) {
    return [
      "CONTESTO_WEB_NORA",
      "- Stato: provider web disponibile, ma nessuna fonte utilizzabile è stata restituita.",
      `- Provider: ${args.provider || "non specificato"}`,
      `- Ambito: ${args.decision.domain}`,
      `- Corsia policy: ${args.decision.lane}`,
      `- Motivo: ${args.decision.reason || "non specificato"}`,
      "- Disciplina: non inventare risultati. Usa contesto interno e segnala prudenza se la risposta dipende da fonti aggiornate.",
    ].join("\n");
  }

  return [
    "CONTESTO_WEB_NORA",
    "- Stato: fonti web disponibili.",
    `- Provider: ${args.provider || "non specificato"}`,
    `- Ambito: ${args.decision.domain}`,
    `- Corsia policy: ${args.decision.lane}`,
    `- Motivo: ${args.decision.reason || "non specificato"}`,
    `- Tipo fonte attesa: ${args.decision.preferredSourceType}`,
    `- Rischio risposta: ${args.decision.riskLevel}`,
    args.decision.query ? `- Ricerca eseguita/preparata: ${args.decision.query}` : "",
    "- Disciplina: rispondi prima con il contenuto utile, poi cita la fonte come riferimento. Non trasformare la risposta in un elenco di link.",
    "- Fonti:",
    ...sources.map((source, index) => {
      const title = source.title || `Fonte ${index + 1}`;
      const sourceType = source.sourceType ? ` — ${source.sourceType}` : "";
      const provider = source.provider ? ` — ${source.provider}` : "";
      const url = source.url ? ` — ${source.url}` : "";
      const snippet = source.snippet
        ? `\n     Sintesi fonte: ${source.snippet.replace(/\s+/g, " ").trim()}`
        : "";
      return `  ${index + 1}. ${title}${sourceType}${provider}${url}${snippet}`;
    }),
  ]
    .filter(Boolean)
    .join("\n");
}

export async function fetchNoraWebContext(args: {
  userMessage?: string | null;
  currentDomain?: string | null;
  admin?: NoraWebSearchCacheDbClient | null;
}): Promise<NoraWebContextResult> {
  const startedAt = Date.now();

  const decision = detectNoraWebNeed({
    userMessage: args.userMessage,
    currentDomain: args.currentDomain,
  });

  if (!decision.shouldUseWeb) {
    return {
      used: false,
      unavailable: false,
      contextText: "",
      sources: [],
      reason: decision.reason,
      query: decision.query,
      lane: "off",
      policyLane: decision.lane,
      policyDomain: decision.domain,
      riskLevel: decision.riskLevel,
      latencyMs: Date.now() - startedAt,
      provider: null,
      providerAttempted: false,
      providerError: null,
      resultCount: 0,
      cacheStatus: "off",
      cacheScope: "off",
      cacheKey: null,
      cacheTtlMs: null,
      cacheReason: "web_not_needed",
      knowledgeCandidateStatus: "off",
      knowledgeCandidateKey: null,
      knowledgeCandidateReason: "web_not_needed",
    };
  }

  const cacheDecision = resolveNoraWebSearchCacheDecision(decision);
  const dbCachedEntry = await readNoraWebSearchCacheFromDb({
    decision: cacheDecision,
    admin: args.admin,
  });
  const cachedEntry = dbCachedEntry || readNoraWebSearchCache(cacheDecision);

  if (cachedEntry) {
    const knowledgeCandidate = await writeNoraWebKnowledgeCandidateSoft({
      admin: args.admin,
      cacheKey: cachedEntry.key,
      decision,
      sources: cachedEntry.sources,
    });
    const contextText = buildNoraWebContextText({
      decision,
      providerAvailable: true,
      provider: cachedEntry.provider || "cache",
      sources: cachedEntry.sources,
    });

    return {
      used: true,
      unavailable: false,
      contextText,
      sources: cachedEntry.sources,
      reason: decision.reason,
      query: decision.query,
      lane: "provider_result",
      policyLane: decision.lane,
      policyDomain: decision.domain,
      riskLevel: decision.riskLevel,
      latencyMs: Date.now() - startedAt,
      provider: cachedEntry.provider,
      providerAttempted: false,
      providerError: null,
      resultCount: cachedEntry.sourceCount,
      cacheStatus: "hit",
      cacheScope: cachedEntry.scope,
      cacheKey: cachedEntry.key,
      cacheTtlMs: Math.max(0, cachedEntry.expiresAt - Date.now()),
      cacheReason: dbCachedEntry
        ? "db_global_public_web_cache_hit"
        : "global_public_web_cache_hit",
      knowledgeCandidateStatus: knowledgeCandidate.status,
      knowledgeCandidateKey: knowledgeCandidate.candidateKey,
      knowledgeCandidateReason: knowledgeCandidate.reason,
    };
  }

  const providerResult = await resolveNoraWebProviderContext({
    decision,
    admin: args.admin,
  });
  const providerLatencyMs = providerResult.attempts.reduce(
    (sum, attempt) => sum + attempt.latencyMs,
    0,
  );

  const sources = prepareProviderSources({
    sources: providerResult.sources,
    decision,
  });

  const providerAvailable = providerResult.ok && sources.length > 0;
  const dbCacheWrite = providerAvailable
    ? await writeNoraWebSearchCacheToDb({
        admin: args.admin,
        decision: cacheDecision,
        provider: providerResult.provider,
        providerLatencyMs,
        webDecision: decision,
        sources,
      })
    : {
        saved: false,
        reason: cacheDecision.reason,
      };
  const cacheWrite = providerAvailable
    ? writeNoraWebSearchCache({
        decision: cacheDecision,
        provider: providerResult.provider,
        webDecision: decision,
        sources,
      })
    : {
        saved: false,
        status: cacheDecision.enabled ? ("miss" as const) : ("skipped" as const),
        reason: cacheDecision.reason,
      };
  const knowledgeCandidate = providerAvailable
    ? await writeNoraWebKnowledgeCandidateSoft({
        admin: args.admin,
        cacheKey: cacheDecision.key,
        decision,
        sources,
      })
    : {
        status: "skipped" as const,
        candidateKey: null,
        reason: "provider_unavailable",
      };

  const contextText = buildNoraWebContextText({
    decision,
    providerAvailable,
    provider: providerResult.provider,
    sources,
    providerError: providerResult.error,
  });

  return {
    used: providerAvailable,
    unavailable: !providerAvailable,
    contextText,
    sources,
    reason: decision.reason,
    query: decision.query,
    lane: providerAvailable ? "provider_result" : "needed_but_unavailable",
    policyLane: decision.lane,
    policyDomain: decision.domain,
    riskLevel: decision.riskLevel,
    latencyMs: Date.now() - startedAt,
    provider: providerResult.provider,
    providerAttempted: providerResult.attempted,
    providerError: providerResult.error,
    resultCount: sources.length,
    cacheStatus: cacheWrite.status,
    cacheScope: cacheDecision.scope,
    cacheKey: cacheDecision.key,
    cacheTtlMs: cacheDecision.ttlMs,
    cacheReason: dbCacheWrite.saved ? dbCacheWrite.reason : cacheWrite.reason,
    knowledgeCandidateStatus: knowledgeCandidate.status,
    knowledgeCandidateKey: knowledgeCandidate.candidateKey,
    knowledgeCandidateReason: knowledgeCandidate.reason,
  };
}

export function compactNoraWebSourcesForMeta(sources: NoraWebSourceMeta[]) {
  return sources.map((source) => ({
    title: source.title,
    url: source.url || null,
    snippet: source.snippet || null,
    sourceType: source.sourceType || null,
    provider: source.provider || null,
  }));
}
