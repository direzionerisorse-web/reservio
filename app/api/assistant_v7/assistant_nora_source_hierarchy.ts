type SourceGovernanceSignal = {
  mode?: string | null;
  regulatedRequest?: boolean | null;
  sourceBacked?: boolean | null;
  sourceCount?: number | null;
  sourceLabels?: string[] | null;
};

type ControlledSourcesSignal = {
  mode?: string | null;
  citableSourceLabels?: string[] | null;
  regulatedCitableSourceLabels?: string[] | null;
  tenantProcedureLabels?: string[] | null;
  stablePracticeLabels?: string[] | null;
  regulatedCoverage?: string | null;
};

type SourceResponsePolicySignal = {
  mode?: string | null;
  mayCiteSources?: boolean | null;
  mayTreatAsTenantProcedure?: boolean | null;
  mayUseWebSources?: boolean | null;
  mustUseOperationalPresidio?: boolean | null;
  mustAskForVerification?: boolean | null;
};

type WebEvidenceSignal = {
  mode?: string | null;
  sourceCount?: number | null;
  sourceTitles?: string[] | null;
  sourceHosts?: string[] | null;
  riskLevel?: string | null;
};

export type NoraSourceHierarchyLevelKey =
  | "wepax_live_data"
  | "wepax_operational_memory"
  | "tenant_internal_docs"
  | "governed_reviewed_sources"
  | "declared_external_web"
  | "nora_general_craft";

export type NoraSourceHierarchyLevel = {
  key: NoraSourceHierarchyLevelKey;
  rank: number;
  label: string;
  status: "primary" | "available" | "candidate" | "missing" | "support_only";
  canDecide: boolean;
  canCite: boolean;
  visibleLine: string;
};

export type NoraSourceHierarchyAudit = {
  verdict: "pass" | "warning";
  checkedCases: string[];
  warnings: string[];
  wepaxComesFirst: boolean;
  webStaysExternal: boolean;
  generalCraftNotEvidence: boolean;
  regulatedNeedsGovernedOrOfficial: boolean;
  visibleOriginRequired: boolean;
  noFakeCitation: boolean;
};

export type NoraSourceHierarchy = {
  shouldUse: true;
  version: "N.web.source_hierarchy.1";
  mode:
    | "wepax_first"
    | "source_backed"
    | "web_external_support"
    | "regulated_prudent"
    | "missing_source_path";
  reason: string;
  formula: string;
  levels: NoraSourceHierarchyLevel[];
  activeLevelKeys: NoraSourceHierarchyLevelKey[];
  answerDiscipline: string[];
  originLabels: string[];
  verificationMoves: string[];
  forbiddenMoves: string[];
  audit: NoraSourceHierarchyAudit;
  summary: string;
  promptBlock: string;
};

type BuildNoraSourceHierarchyArgs = {
  sourceGovernance?: SourceGovernanceSignal | null;
  controlledSources?: ControlledSourcesSignal | null;
  sourceResponsePolicy?: SourceResponsePolicySignal | null;
  webEvidenceState?: WebEvidenceSignal | null;
  operationalSignalsUsed?: boolean;
  directorContextUsed?: boolean;
  memoryContextCount?: number;
  memoryDayContextCount?: number;
};

function compact(values: string[], maxItems = 12): string[] {
  return Array.from(
    new Set(
      values
        .map((value) => String(value || "").replace(/\s+/g, " ").trim())
        .filter(Boolean),
    ),
  ).slice(0, maxItems);
}

function hasAny(values: string[] | null | undefined) {
  return Array.isArray(values) && values.length > 0;
}

function resolveMode(args: BuildNoraSourceHierarchyArgs): NoraSourceHierarchy["mode"] {
  const policyMode = args.sourceResponsePolicy?.mode ?? "off";
  const webMode = args.webEvidenceState?.mode ?? "off";
  const regulatedCoverage = args.controlledSources?.regulatedCoverage ?? "not_required";

  if (policyMode === "regulated_fail_closed" || regulatedCoverage === "missing") {
    return "regulated_prudent";
  }

  if (webMode === "needed_unavailable") return "missing_source_path";
  if (webMode === "sources_ready") return "web_external_support";
  if (policyMode === "source_backed_answer") return "source_backed";

  return "wepax_first";
}

function buildLevels(args: BuildNoraSourceHierarchyArgs): NoraSourceHierarchyLevel[] {
  const hasMemory =
    (args.memoryContextCount ?? 0) > 0 || (args.memoryDayContextCount ?? 0) > 0;
  const hasTenantDocs =
    hasAny(args.controlledSources?.tenantProcedureLabels) ||
    args.sourceResponsePolicy?.mayTreatAsTenantProcedure === true;
  const hasGoverned =
    hasAny(args.controlledSources?.regulatedCitableSourceLabels) ||
    args.sourceResponsePolicy?.mode === "source_backed_answer";
  const hasWeb =
    (args.webEvidenceState?.sourceCount ?? 0) > 0 ||
    args.webEvidenceState?.mode === "sources_ready";
  const hasStablePractice = hasAny(args.controlledSources?.stablePracticeLabels);

  return [
    {
      key: "wepax_live_data",
      rank: 1,
      label: "Dati reali WePAX del ristorante",
      status: args.operationalSignalsUsed || args.directorContextUsed ? "primary" : "missing",
      canDecide: true,
      canCite: false,
      visibleLine: "Sistema WePAX: dati del locale gia presenti.",
    },
    {
      key: "wepax_operational_memory",
      rank: 2,
      label: "Memoria operativa WePAX gia tracciata",
      status: hasMemory ? "available" : "missing",
      canDecide: true,
      canCite: false,
      visibleLine: "Memoria del locale: punti gia tracciati nel lavoro operativo.",
    },
    {
      key: "tenant_internal_docs",
      rank: 3,
      label: "Manuali, standard e procedure interne del locale",
      status: hasTenantDocs ? "available" : "missing",
      canDecide: true,
      canCite: false,
      visibleLine: "Manuale o procedura interna: regola del locale presente.",
    },
    {
      key: "governed_reviewed_sources",
      rank: 4,
      label: "Fonti governate o revisionate",
      status: hasGoverned ? "available" : "missing",
      canDecide: true,
      canCite: hasGoverned,
      visibleLine: "Fonte governata o revisionata: riferimento controllato.",
    },
    {
      key: "declared_external_web",
      rank: 5,
      label: "Fonti web pubbliche dichiarate",
      status: hasWeb ? "candidate" : "missing",
      canDecide: false,
      canCite: hasWeb,
      visibleLine: "Fonte esterna: riferimento pubblico da tenere separato dal locale.",
    },
    {
      key: "nora_general_craft",
      rank: 6,
      label: "Conoscenza generale e mestiere stabile di Nora",
      status: hasStablePractice ? "support_only" : "support_only",
      canDecide: false,
      canCite: false,
      visibleLine: "Mestiere generale: utile per ragionare, non una fonte ufficiale.",
    },
  ];
}

function activeLevelKeys(levels: NoraSourceHierarchyLevel[]) {
  return levels
    .filter((level) => level.status !== "missing" || level.key === "nora_general_craft")
    .map((level) => level.key);
}

function buildOriginLabels(args: {
  levels: NoraSourceHierarchyLevel[];
  controlledSources?: ControlledSourcesSignal | null;
  webEvidenceState?: WebEvidenceSignal | null;
}) {
  const labels = args.levels
    .filter((level) => level.status !== "missing")
    .map((level) => level.visibleLine);
  const docs = [
    ...(args.controlledSources?.citableSourceLabels ?? []),
    ...(args.controlledSources?.tenantProcedureLabels ?? []),
  ];
  const web = [
    ...(args.webEvidenceState?.sourceTitles ?? []),
    ...(args.webEvidenceState?.sourceHosts ?? []),
  ].map((item) => `Fonte esterna: ${item}`);

  return compact([...labels, ...docs, ...web], 10);
}

function answerDisciplineFor(mode: NoraSourceHierarchy["mode"]) {
  const base = [
    "prima guarda se WePAX, memoria o procedura del locale bastano",
    "quando usi una fonte, rendi chiaro da dove arriva l'informazione",
    "se manca la fonte affidabile, non inventare e prepara il controllo",
  ];

  if (mode === "regulated_prudent") {
    return [
      "su temi normativi, HACCP, allergeni, privacy, lavoro e CCNL serve fonte governata, ufficiale o referente competente",
      "prima presidio operativo, poi fonte o documento da verificare, poi conferma del responsabile",
      ...base,
    ];
  }

  if (mode === "web_external_support") {
    return [
      "usa il web come confronto esterno dichiarato, non come regola interna del locale",
      "se citi, cita solo fonti presenti nel contesto",
      ...base,
    ];
  }

  if (mode === "missing_source_path") {
    return [
      "se il web serviva ma non ci sono fonti, dillo senza fare scena",
      "prepara una lista corta di riferimenti da aprire o persone da sentire",
      ...base,
    ];
  }

  return base;
}

function verificationMovesFor(mode: NoraSourceHierarchy["mode"]) {
  if (mode === "regulated_prudent") {
    return [
      "controllare documento del locale o fonte ufficiale",
      "coinvolgere responsabile HACCP, consulente, titolare o referente competente",
      "non trasformare una fonte esterna in via libera operativo",
    ];
  }

  if (mode === "web_external_support" || mode === "missing_source_path") {
    return [
      "separare cosa arriva dal sistema e cosa arriva da fuori",
      "tenere massimo poche fonti importanti e leggibili",
      "se la fonte e debole o assente, segnare il punto da verificare",
    ];
  }

  return [
    "se il sistema ha gia il dato, non andare a cercarlo fuori",
    "se manca il dato, indicare dove recuperarlo dentro WePAX o nel locale",
  ];
}

function forbiddenMovesFor() {
  return [
    "non mettere sullo stesso piano dati WePAX e informazioni esterne",
    "non dire che una fonte web e una regola interna del locale",
    "non citare fonti, enti, date o link non presenti",
    "non usare conoscenza generale come prova o fonte",
    "non dare certezza normativa, fiscale, contrattuale, HACCP o privacy senza base affidabile",
    "non usare parole interne o tecniche nella risposta visibile al ristoratore",
  ];
}

function buildAudit(args: {
  levels: NoraSourceHierarchyLevel[];
  answerDiscipline: string[];
  verificationMoves: string[];
  forbiddenMoves: string[];
}) {
  const text = [
    ...args.levels.map((level) => `${level.rank}:${level.key}:${level.visibleLine}`),
    ...args.answerDiscipline,
    ...args.verificationMoves,
    ...args.forbiddenMoves,
  ].join(" ").toLowerCase();
  const warnings: string[] = [];
  const wepaxComesFirst =
    args.levels.find((level) => level.key === "wepax_live_data")?.rank === 1;
  const webStaysExternal =
    text.includes("fonte esterna") &&
    text.includes("non dire che una fonte web e una regola interna");
  const generalCraftNotEvidence =
    text.includes("mestiere generale") &&
    text.includes("non usare conoscenza generale come prova");
  const regulatedNeedsGovernedOrOfficial =
    text.includes("fonte governata") &&
    text.includes("fonte ufficiale") &&
    text.includes("referente competente");
  const visibleOriginRequired =
    text.includes("da dove arriva") || text.includes("sistema wepax");
  const noFakeCitation = text.includes("non citare fonti");

  if (!wepaxComesFirst) warnings.push("wepax_not_first");
  if (!webStaysExternal) warnings.push("web_not_external");
  if (!generalCraftNotEvidence) warnings.push("general_craft_as_evidence_risk");
  if (!regulatedNeedsGovernedOrOfficial) {
    warnings.push("regulated_without_official_or_governed_requirement");
  }
  if (!visibleOriginRequired) warnings.push("visible_origin_not_required");
  if (!noFakeCitation) warnings.push("fake_citation_not_blocked");

  return {
    verdict: warnings.length ? "warning" : "pass",
    checkedCases: [
      "wepax_first",
      "web_external",
      "general_craft_not_evidence",
      "regulated_governed_or_official",
      "visible_origin_required",
      "no_fake_citation",
    ],
    warnings,
    wepaxComesFirst,
    webStaysExternal,
    generalCraftNotEvidence,
    regulatedNeedsGovernedOrOfficial,
    visibleOriginRequired,
    noFakeCitation,
  } satisfies NoraSourceHierarchyAudit;
}

function buildPromptBlock(hierarchy: NoraSourceHierarchy) {
  return [
    "NORA_SOURCE_HIERARCHY",
    `- version: ${hierarchy.version}`,
    `- formula: ${hierarchy.formula}`,
    `- mode: ${hierarchy.mode}`,
    `- reason: ${hierarchy.reason}`,
    "- Scopo: dare a Nora una disciplina stabile sulle fonti. Prima il sistema e il locale, poi documenti controllati, poi web dichiarato, infine mestiere generale solo come supporto.",
    "GERARCHIA_FONTI:",
    ...hierarchy.levels.map(
      (level) =>
        `- ${level.rank}. ${level.label} | status=${level.status} | decide=${level.canDecide ? "si" : "no"} | cita=${level.canCite ? "si" : "no"} | visibile=${level.visibleLine}`,
    ),
    "DISCIPLINA_RISPOSTA:",
    ...hierarchy.answerDiscipline.map((line) => `- ${line}`),
    "DA_DOVE_ARRIVA:",
    ...hierarchy.originLabels.map((line) => `- ${line}`),
    "DA_VERIFICARE:",
    ...hierarchy.verificationMoves.map((line) => `- ${line}`),
    "DIVIETI_FONTI:",
    ...hierarchy.forbiddenMoves.map((line) => `- ${line}`),
    `AUDIT_SOURCE_HIERARCHY: ${hierarchy.audit.verdict}`,
    hierarchy.audit.warnings.length
      ? `WARNINGS_SOURCE_HIERARCHY: ${hierarchy.audit.warnings.join(",")}`
      : "WARNINGS_SOURCE_HIERARCHY: none",
    `SINTESI_SOURCE_HIERARCHY: ${hierarchy.summary}`,
  ].join("\n");
}

export function buildNoraSourceHierarchy(
  args: BuildNoraSourceHierarchyArgs,
): NoraSourceHierarchy {
  const mode = resolveMode(args);
  const levels = buildLevels(args);
  const answerDiscipline = answerDisciplineFor(mode);
  const verificationMoves = verificationMovesFor(mode);
  const forbiddenMoves = forbiddenMovesFor();
  const originLabels = buildOriginLabels({
    levels,
    controlledSources: args.controlledSources,
    webEvidenceState: args.webEvidenceState,
  });
  const audit = buildAudit({
    levels,
    answerDiscipline,
    verificationMoves,
    forbiddenMoves,
  });
  const summary =
    audit.verdict === "pass"
      ? `source_hierarchy:${mode}:pass`
      : `source_hierarchy:${mode}:warning:${audit.warnings.join(",")}`;
  const hierarchy: NoraSourceHierarchy = {
    shouldUse: true,
    version: "N.web.source_hierarchy.1",
    mode,
    reason: `source_hierarchy:${mode}`,
    formula:
      "WePAX decide. Nora capisce. Il web integra solo quando serve e solo con fonti dichiarate.",
    levels,
    activeLevelKeys: activeLevelKeys(levels),
    answerDiscipline,
    originLabels,
    verificationMoves,
    forbiddenMoves,
    audit,
    summary,
    promptBlock: "",
  };

  return {
    ...hierarchy,
    promptBlock: buildPromptBlock(hierarchy),
  };
}
