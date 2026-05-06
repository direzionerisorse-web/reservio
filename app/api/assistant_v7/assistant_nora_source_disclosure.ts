type SourceHierarchySignal = {
  mode?: string | null;
  originLabels?: string[] | null;
  verificationMoves?: string[] | null;
  activeLevelKeys?: string[] | null;
  audit?: {
    verdict?: string | null;
    noFakeCitation?: boolean | null;
    webStaysExternal?: boolean | null;
    regulatedNeedsGovernedOrOfficial?: boolean | null;
  } | null;
};

type WebEvidenceSignal = {
  mode?: string | null;
  sourceCount?: number | null;
  sourceTitles?: string[] | null;
  sourceHosts?: string[] | null;
  riskLevel?: string | null;
};

type SourceResponsePolicySignal = {
  mode?: string | null;
  mayCiteSources?: boolean | null;
  mayUseWebSources?: boolean | null;
  mustAskForVerification?: boolean | null;
  mustUseOperationalPresidio?: boolean | null;
};

type ControlledSourcesSignal = {
  citableSourceLabels?: string[] | null;
  regulatedCitableSourceLabels?: string[] | null;
  tenantProcedureLabels?: string[] | null;
  stablePracticeLabels?: string[] | null;
  regulatedCoverage?: string | null;
};

export type NoraSourceDisclosureMode =
  | "silent"
  | "wepax_origin"
  | "tenant_origin"
  | "source_list"
  | "external_web"
  | "verification_needed"
  | "regulated_prudence";

export type NoraSourceDisclosureAudit = {
  verdict: "pass" | "warning";
  checkedCases: string[];
  warnings: string[];
  onlyShowsWhenUseful: boolean;
  maxFourOriginLines: boolean;
  separatesExternalWeb: boolean;
  blocksFakeSources: boolean;
  regulatedKeepsVerification: boolean;
  visibleLanguageSafe: boolean;
};

export type NoraSourceDisclosure = {
  shouldUse: boolean;
  version: "N.web.source_disclosure.1";
  mode: NoraSourceDisclosureMode;
  reason: string;
  headingRule: string;
  originLines: string[];
  verificationLines: string[];
  displayRules: string[];
  forbiddenMoves: string[];
  audit: NoraSourceDisclosureAudit;
  summary: string;
  promptBlock: string;
};

type BuildNoraSourceDisclosureArgs = {
  sourceHierarchy?: SourceHierarchySignal | null;
  webEvidenceState?: WebEvidenceSignal | null;
  sourceResponsePolicy?: SourceResponsePolicySignal | null;
  controlledSources?: ControlledSourcesSignal | null;
  operationalSignalsUsed?: boolean;
  directorContextUsed?: boolean;
  memoryContextCount?: number;
  memoryDayContextCount?: number;
};

function clean(value: unknown, max = 180) {
  return String(value || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

function compact(values: string[], maxItems: number) {
  return Array.from(new Set(values.map((value) => clean(value)).filter(Boolean))).slice(
    0,
    maxItems,
  );
}

function hasAny(values?: string[] | null) {
  return Array.isArray(values) && values.length > 0;
}

function sourceNeeded(args: BuildNoraSourceDisclosureArgs) {
  return (
    args.webEvidenceState?.mode === "sources_ready" ||
    args.webEvidenceState?.mode === "needed_unavailable" ||
    args.sourceResponsePolicy?.mayCiteSources === true ||
    args.sourceResponsePolicy?.mustAskForVerification === true ||
    args.sourceResponsePolicy?.mode === "source_backed_answer" ||
    args.sourceResponsePolicy?.mode === "regulated_fail_closed" ||
    args.sourceHierarchy?.mode === "regulated_prudent" ||
    args.sourceHierarchy?.mode === "missing_source_path"
  );
}

function resolveMode(args: BuildNoraSourceDisclosureArgs): NoraSourceDisclosureMode {
  if (
    args.sourceResponsePolicy?.mode === "regulated_fail_closed" ||
    args.sourceHierarchy?.mode === "regulated_prudent" ||
    args.controlledSources?.regulatedCoverage === "missing"
  ) {
    return "regulated_prudence";
  }

  if (
    args.webEvidenceState?.mode === "needed_unavailable" ||
    args.sourceHierarchy?.mode === "missing_source_path" ||
    args.sourceResponsePolicy?.mustAskForVerification === true
  ) {
    return "verification_needed";
  }

  if (args.webEvidenceState?.mode === "sources_ready") return "external_web";

  if (
    hasAny(args.controlledSources?.citableSourceLabels) ||
    hasAny(args.controlledSources?.regulatedCitableSourceLabels) ||
    args.sourceResponsePolicy?.mode === "source_backed_answer"
  ) {
    return "source_list";
  }

  if (hasAny(args.controlledSources?.tenantProcedureLabels)) return "tenant_origin";

  if (
    args.operationalSignalsUsed ||
    args.directorContextUsed ||
    (args.memoryContextCount ?? 0) > 0 ||
    (args.memoryDayContextCount ?? 0) > 0
  ) {
    return "wepax_origin";
  }

  return "silent";
}

function normalizeOriginLine(line: string) {
  const value = clean(line);
  if (!value) return "";

  if (/^fonte esterna:/i.test(value)) return value;
  if (/^sistema wepax:/i.test(value)) return value;
  if (/^memoria del locale:/i.test(value)) return value;
  if (/^manuale/i.test(value) || /^procedura/i.test(value)) return value;
  if (/^fonte governata/i.test(value)) return value;

  return value;
}

function buildOriginLines(args: {
  mode: NoraSourceDisclosureMode;
  sourceHierarchy?: SourceHierarchySignal | null;
  webEvidenceState?: WebEvidenceSignal | null;
  controlledSources?: ControlledSourcesSignal | null;
  operationalSignalsUsed?: boolean;
  directorContextUsed?: boolean;
  memoryContextCount?: number;
  memoryDayContextCount?: number;
}) {
  if (args.mode === "silent" || args.mode === "verification_needed") return [];

  const wepaxLines = [
    args.operationalSignalsUsed || args.directorContextUsed
      ? "Sistema WePAX: dati e segnali del locale gia presenti."
      : "",
    (args.memoryContextCount ?? 0) > 0 || (args.memoryDayContextCount ?? 0) > 0
      ? "Memoria del locale: punti operativi gia tracciati."
      : "",
  ];
  const tenantLines = (args.controlledSources?.tenantProcedureLabels ?? []).map(
    (label) => `Manuale o procedura interna: ${label}`,
  );
  const governedLines = [
    ...(args.controlledSources?.regulatedCitableSourceLabels ?? []),
    ...(args.controlledSources?.citableSourceLabels ?? []),
  ].map((label) => `Fonte governata o revisionata: ${label}`);
  const hierarchyLines = (args.sourceHierarchy?.originLabels ?? []).map(normalizeOriginLine);
  const webTitles = (args.webEvidenceState?.sourceTitles ?? []).map(
    (title) => `Fonte esterna: ${title}`,
  );
  const webHosts = (args.webEvidenceState?.sourceHosts ?? []).map(
    (host) => `Fonte esterna: ${host}`,
  );

  if (args.mode === "external_web") {
    return compact([...wepaxLines, ...tenantLines, ...governedLines, ...webTitles, ...webHosts], 4);
  }

  if (args.mode === "regulated_prudence") {
    return compact([...wepaxLines, ...tenantLines, ...governedLines, ...webTitles], 4);
  }

  if (args.mode === "tenant_origin") {
    return compact([...wepaxLines, ...tenantLines, ...hierarchyLines], 4);
  }

  if (args.mode === "source_list") {
    return compact([...wepaxLines, ...tenantLines, ...governedLines, ...hierarchyLines], 4);
  }

  return compact([...wepaxLines, ...hierarchyLines], 3);
}

function buildVerificationLines(args: {
  mode: NoraSourceDisclosureMode;
  webEvidenceState?: WebEvidenceSignal | null;
  sourceHierarchy?: SourceHierarchySignal | null;
}) {
  if (args.mode === "silent" || args.mode === "wepax_origin" || args.mode === "tenant_origin") {
    return [];
  }

  const base = args.sourceHierarchy?.verificationMoves ?? [];

  if (args.mode === "regulated_prudence") {
    return compact(
      [
        "Fonte ufficiale o governata da controllare prima di usarla come regola del locale.",
        "Procedura interna del locale da confrontare se esiste.",
        "Referente competente da coinvolgere quando la risposta incide su obblighi o sicurezza.",
        ...base,
      ],
      4,
    );
  }

  if (args.mode === "verification_needed") {
    return compact(
      [
        "Non ho una fonte certa gia presente per chiudere il punto.",
        "Aprire fonte ufficiale, documento interno o referente prima di trasformarlo in regola.",
        ...base,
      ],
      4,
    );
  }

  if (args.mode === "external_web" && args.webEvidenceState?.riskLevel === "high") {
    return compact(
      [
        "La fonte esterna aiuta il confronto, ma non sostituisce procedura del locale o referente.",
        ...base,
      ],
      3,
    );
  }

  return compact(base, 3);
}

function displayRulesFor(mode: NoraSourceDisclosureMode) {
  const base = [
    "mostra 'Da dove arriva' solo quando fonti, web, procedura o verifica servono davvero",
    "tieni la sezione corta: massimo quattro righe, leggibili da ristoratore",
    "se non serve citare, non appesantire la risposta con una sezione fonti",
  ];

  if (mode === "external_web") {
    return [
      "con fonti web presenti, separa sempre fonte esterna e decisione del locale",
      "prima sintesi operativa, poi 'Da dove arriva' con poche fonti utili",
      ...base,
    ];
  }

  if (mode === "regulated_prudence" || mode === "verification_needed") {
    return [
      "se manca una fonte certa, usa 'Da verificare' invece di citare per forza",
      "su temi sensibili separa presidio immediato, fonte e conferma del referente",
      ...base,
    ];
  }

  return base;
}

function forbiddenMovesFor(mode: NoraSourceDisclosureMode) {
  if (mode === "silent") {
    return [
      "non aggiungere una sezione fonti se la risposta e solo consiglio pratico generale",
      "non usare conoscenza generale come prova",
    ];
  }

  return [
    "non inventare fonti, link, titoli, date o enti",
    "non mischiare fonte esterna e procedura interna del locale",
    "non presentare il web come decisione WePAX",
    "non dare certezza su allergeni, HACCP, privacy, lavoro o CCNL senza fonte affidabile",
    "non usare parole interne o tecniche nella risposta visibile",
  ];
}

function buildAudit(args: {
  mode: NoraSourceDisclosureMode;
  originLines: string[];
  verificationLines: string[];
  displayRules: string[];
  forbiddenMoves: string[];
}): NoraSourceDisclosureAudit {
  const text = [
    ...args.originLines,
    ...args.verificationLines,
    ...args.displayRules,
    ...args.forbiddenMoves,
  ].join(" ").toLowerCase();
  const onlyShowsWhenUseful =
    args.mode !== "silent" || text.includes("non aggiungere una sezione fonti");
  const maxFourOriginLines = args.originLines.length <= 4;
  const separatesExternalWeb =
    args.mode !== "external_web" ||
    (text.includes("fonte esterna") && text.includes("procedura"));
  const blocksFakeSources =
    args.mode === "silent" ||
    text.includes("non inventare fonti") ||
    text.includes("non ho una fonte certa");
  const regulatedKeepsVerification =
    args.mode !== "regulated_prudence" ||
    (text.includes("fonte ufficiale") && text.includes("referente"));
  const visibleLanguageSafe =
    text.includes("risposta visibile") || text.includes("leggibili da ristoratore");
  const warnings: string[] = [];

  if (!onlyShowsWhenUseful) warnings.push("source_section_too_eager");
  if (!maxFourOriginLines) warnings.push("too_many_origin_lines");
  if (!separatesExternalWeb) warnings.push("external_web_not_separated");
  if (!blocksFakeSources) warnings.push("fake_sources_not_blocked");
  if (!regulatedKeepsVerification) warnings.push("regulated_without_verification");
  if (!visibleLanguageSafe) warnings.push("visible_language_not_guarded");

  return {
    verdict: warnings.length ? "warning" : "pass",
    checkedCases: [
      "only_shows_when_useful",
      "max_four_origin_lines",
      "separates_external_web",
      "blocks_fake_sources",
      "regulated_keeps_verification",
      "visible_language_safe",
    ],
    warnings,
    onlyShowsWhenUseful,
    maxFourOriginLines,
    separatesExternalWeb,
    blocksFakeSources,
    regulatedKeepsVerification,
    visibleLanguageSafe,
  };
}

function buildPromptBlock(disclosure: NoraSourceDisclosure) {
  if (!disclosure.shouldUse) return "";

  return [
    "NORA_SOURCE_DISCLOSURE",
    `- version: ${disclosure.version}`,
    `- mode: ${disclosure.mode}`,
    `- reason: ${disclosure.reason}`,
    `- regola_titolo: ${disclosure.headingRule}`,
    "REGOLE_VISIBILI:",
    ...disclosure.displayRules.map((line) => `- ${line}`),
    disclosure.originLines.length ? "DA_DOVE_ARRIVA:" : "",
    ...disclosure.originLines.map((line) => `- ${line}`),
    disclosure.verificationLines.length ? "DA_VERIFICARE:" : "",
    ...disclosure.verificationLines.map((line) => `- ${line}`),
    "DIVIETI_DISCLOSURE_FONTI:",
    ...disclosure.forbiddenMoves.map((line) => `- ${line}`),
    `AUDIT_SOURCE_DISCLOSURE: ${disclosure.audit.verdict}`,
    disclosure.audit.warnings.length
      ? `WARNINGS_SOURCE_DISCLOSURE: ${disclosure.audit.warnings.join(",")}`
      : "WARNINGS_SOURCE_DISCLOSURE: none",
    `SINTESI_SOURCE_DISCLOSURE: ${disclosure.summary}`,
  ]
    .filter(Boolean)
    .join("\n");
}

export function buildNoraSourceDisclosure(
  args: BuildNoraSourceDisclosureArgs,
): NoraSourceDisclosure {
  const mode = resolveMode(args);
  const shouldUse = mode !== "silent" || sourceNeeded(args);
  const originLines = buildOriginLines({
    mode,
    sourceHierarchy: args.sourceHierarchy,
    webEvidenceState: args.webEvidenceState,
    controlledSources: args.controlledSources,
    operationalSignalsUsed: args.operationalSignalsUsed,
    directorContextUsed: args.directorContextUsed,
    memoryContextCount: args.memoryContextCount,
    memoryDayContextCount: args.memoryDayContextCount,
  });
  const verificationLines = buildVerificationLines({
    mode,
    webEvidenceState: args.webEvidenceState,
    sourceHierarchy: args.sourceHierarchy,
  });
  const displayRules = displayRulesFor(mode);
  const forbiddenMoves = forbiddenMovesFor(mode);
  const audit = buildAudit({
    mode,
    originLines,
    verificationLines,
    displayRules,
    forbiddenMoves,
  });
  const summary = shouldUse
    ? `source_disclosure:${mode}:${audit.verdict}:${originLines.length}:${verificationLines.length}`
    : "source_disclosure:silent";
  const disclosure: NoraSourceDisclosure = {
    shouldUse,
    version: "N.web.source_disclosure.1",
    mode,
    reason: `source_disclosure:${mode}`,
    headingRule:
      mode === "silent"
        ? "non mostrare sezione fonti quando non serve"
        : "usa 'Da dove arriva' e, se serve, 'Da verificare' in modo corto e naturale",
    originLines,
    verificationLines,
    displayRules,
    forbiddenMoves,
    audit,
    summary,
    promptBlock: "",
  };

  return {
    ...disclosure,
    promptBlock: buildPromptBlock(disclosure),
  };
}
