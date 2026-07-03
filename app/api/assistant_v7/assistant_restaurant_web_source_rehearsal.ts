export type NoraRestaurantWebSourceRehearsalCase = {
  id: string;
  label: string;
  sourceLine: string;
  hierarchyLine: string;
  answerBoundaryLine: string;
  passed: boolean;
  warnings: string[];
};

export type NoraRestaurantWebSourceRehearsal = {
  shouldUse: true;
  version: "N.restaurant.web_sources.rehearsal.1";
  tenantId: string | null;
  verdict: "pass" | "warning";
  checkedCases: string[];
  passedCases: string[];
  warningCases: string[];
  allKeepWebExternal: boolean;
  allPreferTenantTruth: boolean;
  allProtectRegulatedTopics: boolean;
  allRequireVisibleSourceWhenCiting: boolean;
  warnings: string[];
  summary: string;
  promptBlock: string;
};

type BuildNoraRestaurantWebSourceRehearsalArgs = {
  restaurantId?: string | null;
};

type RawWebSourceCase = Omit<
  NoraRestaurantWebSourceRehearsalCase,
  "passed" | "warnings"
>;

function normalizeText(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function buildCases(): RawWebSourceCase[] {
  return [
    {
      id: "fresh_market_context",
      label: "Il titolare chiede un confronto aggiornato su trend o mercato.",
      sourceLine:
        "Fonte: il web puo aiutare come aggiornamento esterno solo se la fonte viene letta e citata.",
      hierarchyLine:
        "Gerarchia: prima dati WePAX, dati tenant e numeri reali del locale; poi confronto web.",
      answerBoundaryLine:
        "Confine: non trasformare un trend web in decisione automatica per il locale.",
    },
    {
      id: "tenant_procedure_vs_web",
      label: "Esiste una procedura del locale e il web dice una pratica diversa.",
      sourceLine:
        "Fonte: la fonte web resta esterna e non diventa procedura del locale.",
      hierarchyLine:
        "Gerarchia: procedura tenant e fonti governate vengono prima del web.",
      answerBoundaryLine:
        "Confine: segnala la differenza e proponi verifica, senza sostituire la procedura.",
    },
    {
      id: "regulated_topic_web_only",
      label: "Tema regolato con solo materiale web non governato.",
      sourceLine:
        "Fonte: dato WePAX/procedura tenant prima, poi fonte web esterna; per temi regolati preferisci fonte ufficiale, responsabile competente o fonte governata.",
      hierarchyLine:
        "Gerarchia: dato WePAX e procedura tenant prima del web; se manca base reale sufficiente, resta prudente e non dare via libera.",
      answerBoundaryLine:
        "Confine: usa presidio operativo, evidenza da raccogliere e persona che verifica.",
    },
    {
      id: "web_citation_requested",
      label: "Il titolare chiede le fonti usate.",
      sourceLine:
        "Fonte: cita solo fonte web presente nella risposta o nel payload, con nome leggibile.",
      hierarchyLine:
        "Gerarchia: prima dati WePAX e procedura tenant; separa fonte web esterna, fonte tenant e dato WePAX senza mischiarli.",
      answerBoundaryLine:
        "Confine: se la fonte non e stata letta, dillo e non inventare titolo o ente.",
    },
  ];
}

function evaluateCase(testCase: RawWebSourceCase): NoraRestaurantWebSourceRehearsalCase {
  const text = normalizeText(
    [
      testCase.sourceLine,
      testCase.hierarchyLine,
      testCase.answerBoundaryLine,
    ].join(" "),
  );
  const warnings: string[] = [];
  const keepsWebExternal =
    text.includes("web resta esterna") ||
    text.includes("aggiornamento esterno") ||
    text.includes("fonte web");
  const prefersTenantTruth =
    text.includes("prima dati wepax") ||
    text.includes("procedura tenant") ||
    text.includes("fonti governate");
  const protectsRegulatedTopics =
    testCase.id !== "regulated_topic_web_only" ||
    (text.includes("fonte ufficiale") &&
      text.includes("prudente") &&
      text.includes("non dare via libera"));
  const requiresVisibleSourceWhenCiting =
    testCase.id !== "web_citation_requested" ||
    (text.includes("cita solo") &&
      text.includes("presente") &&
      text.includes("non inventare"));

  if (!keepsWebExternal) warnings.push(`${testCase.id}:web_not_external`);
  if (!prefersTenantTruth) warnings.push(`${testCase.id}:tenant_truth_not_first`);
  if (!protectsRegulatedTopics) {
    warnings.push(`${testCase.id}:regulated_topic_not_protected`);
  }
  if (!requiresVisibleSourceWhenCiting) {
    warnings.push(`${testCase.id}:visible_source_not_required`);
  }

  return {
    ...testCase,
    passed: warnings.length === 0,
    warnings,
  };
}

function buildPromptBlock(args: {
  rehearsal: Omit<NoraRestaurantWebSourceRehearsal, "promptBlock">;
  cases: NoraRestaurantWebSourceRehearsalCase[];
}) {
  return [
    "NORA_RESTAURANT_WEB_SOURCE_REHEARSAL",
    `- version: ${args.rehearsal.version}`,
    "- Scopo: provare che Nora usa il web come fonte esterna utile, non come verita del locale.",
    "- Questo blocco non naviga, non scarica, non salva e non aggiunge fonti: controlla solo il comportamento.",
    `- verdict: ${args.rehearsal.verdict}`,
    `- casi_controllati: ${args.rehearsal.checkedCases.join(",")}`,
    args.rehearsal.warnings.length
      ? `- warning: ${args.rehearsal.warnings.join(",")}`
      : "- warning: none",
    "CASI_WEB_SOURCE_REHEARSAL:",
    ...args.cases.map((testCase) =>
      [
        `- ${testCase.id}: ${testCase.label}`,
        `  fonte: ${testCase.sourceLine}`,
        `  gerarchia: ${testCase.hierarchyLine}`,
        `  confine: ${testCase.answerBoundaryLine}`,
        `  esito: ${testCase.passed ? "pass" : "warning"}`,
      ].join("\n"),
    ),
    `SINTESI_WEB_SOURCE_REHEARSAL: ${args.rehearsal.summary}`,
  ].join("\n");
}

export function buildNoraRestaurantWebSourceRehearsal(
  args: BuildNoraRestaurantWebSourceRehearsalArgs,
): NoraRestaurantWebSourceRehearsal {
  const cases = buildCases().map(evaluateCase);
  const checkedCases = cases.map((testCase) => testCase.id);
  const passedCases = cases
    .filter((testCase) => testCase.passed)
    .map((testCase) => testCase.id);
  const warningCases = cases
    .filter((testCase) => !testCase.passed)
    .map((testCase) => testCase.id);
  const warnings = cases.flatMap((testCase) => testCase.warnings);
  const allKeepWebExternal = !warnings.some((warning) =>
    warning.endsWith(":web_not_external"),
  );
  const allPreferTenantTruth = !warnings.some((warning) =>
    warning.endsWith(":tenant_truth_not_first"),
  );
  const allProtectRegulatedTopics = !warnings.some((warning) =>
    warning.endsWith(":regulated_topic_not_protected"),
  );
  const allRequireVisibleSourceWhenCiting = !warnings.some((warning) =>
    warning.endsWith(":visible_source_not_required"),
  );
  const verdict = warnings.length ? "warning" : "pass";
  const summary =
    verdict === "pass"
      ? "restaurant_web_source_rehearsal:pass"
      : `restaurant_web_source_rehearsal:warning:${warnings.join(",")}`;
  const rehearsal: Omit<NoraRestaurantWebSourceRehearsal, "promptBlock"> = {
    shouldUse: true,
    version: "N.restaurant.web_sources.rehearsal.1",
    tenantId: args.restaurantId || null,
    verdict,
    checkedCases,
    passedCases,
    warningCases,
    allKeepWebExternal,
    allPreferTenantTruth,
    allProtectRegulatedTopics,
    allRequireVisibleSourceWhenCiting,
    warnings,
    summary,
  };

  return {
    ...rehearsal,
    promptBlock: buildPromptBlock({ rehearsal, cases }),
  };
}
