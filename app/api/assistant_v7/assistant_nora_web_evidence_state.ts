import type {
  NoraWebContextResult,
  NoraWebRiskLevel,
  NoraWebRuntimeLane,
  NoraWebSourceMeta,
} from "./assistant_nora_web_context";
import type { NoraResearchDialogue } from "./assistant_nora_research_dialogue";
import type { NoraRestaurantSourceResponsePolicy } from "./assistant_restaurant_source_response_policy";

export type NoraWebEvidenceStateMode =
  | "off"
  | "sources_ready"
  | "needed_unavailable"
  | "not_needed";

export type NoraWebEvidenceStateAudit = {
  verdict: "pass" | "warning";
  checkedCases: string[];
  warnings: string[];
  readyRequiresSources: boolean;
  unavailableBlocksFakeCitation: boolean;
  regulatedKeepsPrudence: boolean;
  visibleLanguageSafe: boolean;
};

export type NoraWebEvidenceState = {
  shouldUse: boolean;
  version: "N.web.evidence_state.1";
  mode: NoraWebEvidenceStateMode;
  reason: string;
  query: string | null;
  lane: NoraWebRuntimeLane;
  riskLevel: NoraWebRiskLevel;
  sourceCount: number;
  sourceTitles: string[];
  sourceHosts: string[];
  answerContract: string[];
  forbiddenMoves: string[];
  audit: NoraWebEvidenceStateAudit;
  summary: string;
  promptBlock: string;
};

type BuildNoraWebEvidenceStateArgs = {
  webContext?: NoraWebContextResult | null;
  researchDialogue?: NoraResearchDialogue | null;
  sourceResponsePolicy?: NoraRestaurantSourceResponsePolicy | null;
};

function compact(value: unknown, max = 180) {
  return String(value || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

function unique(values: string[], maxItems = 6) {
  return Array.from(new Set(values.map((value) => compact(value)).filter(Boolean))).slice(
    0,
    maxItems,
  );
}

function hostFromUrl(url?: string | null) {
  const text = compact(url, 500);
  if (!text) return "";

  try {
    return new URL(text).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

function sourceTitles(sources: NoraWebSourceMeta[]) {
  return unique(sources.map((source) => source.title || "Fonte esterna"), 5);
}

function sourceHosts(sources: NoraWebSourceMeta[]) {
  return unique(sources.map((source) => hostFromUrl(source.url)), 5);
}

function resolveMode(args: BuildNoraWebEvidenceStateArgs): {
  mode: NoraWebEvidenceStateMode;
  reason: string;
} {
  const webContext = args.webContext ?? null;

  if (!webContext) {
    return { mode: "off", reason: "web_context_not_passed_to_regia" };
  }

  if (webContext.used && webContext.sources.length > 0) {
    return { mode: "sources_ready", reason: "web_sources_available" };
  }

  if (webContext.unavailable || webContext.lane === "needed_but_unavailable") {
    return {
      mode: "needed_unavailable",
      reason: "web_needed_but_no_usable_sources",
    };
  }

  if (
    args.researchDialogue?.shouldUse ||
    args.sourceResponsePolicy?.mayUseWebSources
  ) {
    return {
      mode: "not_needed",
      reason: "web_allowed_but_not_needed_for_this_message",
    };
  }

  return { mode: "off", reason: "no_web_evidence_state_needed" };
}

function answerContractFor(args: {
  mode: NoraWebEvidenceStateMode;
  riskLevel: NoraWebRiskLevel;
  sourceCount: number;
  sourceTitles: string[];
  sourceHosts: string[];
}) {
  switch (args.mode) {
    case "sources_ready":
      return [
        "usa le fonti esterne presenti solo come appoggio",
        "rispondi prima con la sintesi utile al locale",
        args.sourceTitles.length
          ? `riferimenti disponibili: ${args.sourceTitles.join(", ")}`
          : "cita solo le fonti realmente presenti",
        args.sourceHosts.length
          ? `domini disponibili: ${args.sourceHosts.join(", ")}`
          : "non inventare domini o link",
        args.riskLevel === "high"
          ? "su tema sensibile mantieni nota prudente e conferma del referente"
          : "trasforma il confronto in una prossima mossa operativa",
      ];
    case "needed_unavailable":
      return [
        "non dire di aver trovato fonti",
        "non citare link, enti o titoli non presenti",
        "prepara una traccia di controllo: fonte ufficiale da aprire, documento del locale da verificare, referente da coinvolgere",
        args.riskLevel === "high"
          ? "su tema sensibile resta in presidio operativo prudente"
          : "dai comunque un consiglio pratico segnando cosa va verificato",
      ];
    case "not_needed":
      return [
        "non nominare il web se non aggiunge valore",
        "usa WePAX, memoria, standard e mestiere operativo gia disponibili",
        "se proponi ricerca esterna, falla come prossimo passo e non come fonte gia letta",
      ];
    case "off":
    default:
      return [];
  }
}

function forbiddenMovesFor(mode: NoraWebEvidenceStateMode) {
  if (mode === "off") return [];

  return [
    "non dire 'ho trovato' se sourceCount e zero",
    "non citare fonti non presenti",
    "non trasformare una fonte esterna in procedura del locale",
    "non usare parole interne come runtime, provider, payload, lane o contesto web verificato nella risposta visibile",
  ];
}

function buildAudit(args: {
  mode: NoraWebEvidenceStateMode;
  sourceCount: number;
  riskLevel: NoraWebRiskLevel;
  answerContract: string[];
  forbiddenMoves: string[];
}): NoraWebEvidenceStateAudit {
  const text = [...args.answerContract, ...args.forbiddenMoves]
    .join(" ")
    .toLowerCase();
  const readyRequiresSources =
    args.mode !== "sources_ready" || args.sourceCount > 0;
  const unavailableBlocksFakeCitation =
    args.mode !== "needed_unavailable" ||
    (text.includes("non dire di aver trovato") &&
      text.includes("non citare link"));
  const regulatedKeepsPrudence =
    args.riskLevel !== "high" ||
    text.includes("prudente") ||
    text.includes("referente");
  const visibleLanguageSafe =
    text.includes("non usare parole interne") &&
    text.includes("risposta visibile");

  const warnings: string[] = [];
  if (!readyRequiresSources) warnings.push("ready_without_sources");
  if (!unavailableBlocksFakeCitation) {
    warnings.push("unavailable_allows_fake_citation");
  }
  if (!regulatedKeepsPrudence) warnings.push("high_risk_without_prudence");
  if (!visibleLanguageSafe) warnings.push("visible_language_not_guarded");

  return {
    verdict: warnings.length ? "warning" : "pass",
    checkedCases: [
      "ready_requires_sources",
      "unavailable_blocks_fake_citation",
      "regulated_keeps_prudence",
      "visible_language_safe",
    ],
    warnings,
    readyRequiresSources,
    unavailableBlocksFakeCitation,
    regulatedKeepsPrudence,
    visibleLanguageSafe,
  };
}

export function buildNoraWebEvidenceState(
  args: BuildNoraWebEvidenceStateArgs,
): NoraWebEvidenceState {
  const webContext = args.webContext ?? null;
  const { mode, reason } = resolveMode(args);
  const sources = webContext?.sources ?? [];
  const titles = sourceTitles(sources);
  const hosts = sourceHosts(sources);
  const riskLevel = webContext?.riskLevel ?? "low";
  const lane = webContext?.lane ?? "off";
  const answerContract = answerContractFor({
    mode,
    riskLevel,
    sourceCount: sources.length,
    sourceTitles: titles,
    sourceHosts: hosts,
  });
  const forbiddenMoves = forbiddenMovesFor(mode);
  const audit = buildAudit({
    mode,
    sourceCount: sources.length,
    riskLevel,
    answerContract,
    forbiddenMoves,
  });
  const shouldUse = mode !== "off";
  const summary = shouldUse
    ? `nora_web_evidence_state:${mode}:${sources.length}:${audit.verdict}`
    : "nora_web_evidence_state:off";
  const promptBlock = shouldUse
    ? [
        "NORA_WEB_EVIDENCE_STATE:",
        "- version: N.web.evidence_state.1",
        `- mode: ${mode}`,
        `- reason: ${reason}`,
        `- lane: ${lane}`,
        `- risk_level: ${riskLevel}`,
        `- source_count: ${sources.length}`,
        webContext?.query ? `- ricerca: ${webContext.query}` : "",
        titles.length ? `- titoli_fonti: ${titles.join(" | ")}` : "",
        hosts.length ? `- domini_fonti: ${hosts.join(" | ")}` : "",
        "CONTRATTO_RISPOSTA_WEB:",
        ...answerContract.map((line) => `- ${line}`),
        "DIVIETI_EVIDENZA_WEB:",
        ...forbiddenMoves.map((line) => `- ${line}`),
        `AUDIT_EVIDENZA_WEB: ${audit.verdict}`,
      ]
        .filter(Boolean)
        .join("\n")
    : "";

  return {
    shouldUse,
    version: "N.web.evidence_state.1",
    mode,
    reason,
    query: webContext?.query ?? null,
    lane,
    riskLevel,
    sourceCount: sources.length,
    sourceTitles: titles,
    sourceHosts: hosts,
    answerContract,
    forbiddenMoves,
    audit,
    summary,
    promptBlock,
  };
}
