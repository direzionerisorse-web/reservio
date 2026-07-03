import type { DocsAssistSource } from "./assistant_docs_context";

export type NoraDataFirstSourceContractMode =
  | "off"
  | "wepax_data_first"
  | "governed_calculation"
  | "input_bound_calculation"
  | "data_and_source_governed";

export type NoraDataFirstIntent =
  | "staff_planning"
  | "labor_cost"
  | "menu_food_cost"
  | "regulated_source";

export type NoraDataFirstSourceContractAudit = {
  verdict: "off" | "pass" | "warning";
  checkedCases: string[];
  warnings: string[];
  wepaxDataFirst: boolean;
  governedSourcesRequired: boolean;
  noHardcodedLaborLevel: boolean;
  noInventedNumbers: boolean;
  planningDoesNotAskKnownBookings: boolean;
  foodCostInputBound: boolean;
};

export type NoraDataFirstSourceContract = {
  shouldUse: boolean;
  version: "N.data.1";
  mode: NoraDataFirstSourceContractMode;
  reason: string;
  intents: NoraDataFirstIntent[];
  sourceLabels: string[];
  governedSourceAvailable: boolean;
  dataToReadFirst: string[];
  sourceRequirements: string[];
  allowedOutputs: string[];
  askOnlyIf: string[];
  forbiddenMoves: string[];
  audit: NoraDataFirstSourceContractAudit;
  promptBlock: string;
};

type BuildNoraDataFirstSourceContractArgs = {
  userMessage: string;
  docsSources?: DocsAssistSource[] | null;
};

function normalizeText(value: unknown) {
  return String(value || "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function hasAny(text: string, patterns: RegExp[]) {
  return patterns.some((pattern) => pattern.test(text));
}

function compact(values: string[], maxItems = 30): string[] {
  return Array.from(
    new Set(
      values
        .map((value) => String(value || "").replace(/\s+/g, " ").trim())
        .filter(Boolean),
    ),
  ).slice(0, maxItems);
}

function detectIntents(userMessage: string): NoraDataFirstIntent[] {
  const msg = normalizeText(userMessage);
  const intents: NoraDataFirstIntent[] = [];

  if (
    hasAny(msg, [
      /\bplanning staff\b/,
      /\bplanning\b/,
      /\bpiano staff\b/,
      /\bturn[oi]\b/,
      /\bcopert[io]\b/,
      /\bprenotazion[ie]\b/,
      /\bmanca\s+un[ao]?\s+(in\s+)?sala\b/,
      /\bspost\w*\s+il\s+planning\b/,
      /\bsala\/cucina\b/,
      /\bsala\b/,
      /\bbrigata\b/,
      /\bservizio di (oggi|domani|stasera)\b/,
    ])
  ) {
    intents.push("staff_planning");
  }

  if (
    hasAny(msg, [
      /\bccnl\b/,
      /\bassum\w*\b/,
      /\bcosto azienda\b/,
      /\bcosto del lavoro\b/,
      /\bnetto\b/,
      /\bcontribut\w*\b/,
      /\bperiodo di prova\b/,
      /\b\d+\s*(livello|liv\.|lvl)\b/,
      /\b(primo|secondo|terzo|quarto|quinto|sesto|settimo)\s+livello\b/,
      /\btredicesima\b/,
      /\bquattordicesima\b/,
      /\b13a\b/,
      /\b14a\b/,
      /\bbusta paga\b/,
    ])
  ) {
    intents.push("labor_cost");
  }

  if (
    hasAny(msg, [
      /\bfood cost\b/,
      /\bcosto piatto\b/,
      /\bprezzo piatto\b/,
      /\bmargine\b/,
      /\bricett\w*\b/,
      /\bingredient\w*\b/,
      /\bgrammatur\w*\b/,
      /\bresa\b/,
      /\bscart\w*\b/,
      /\bmenu engineering\b/,
    ])
  ) {
    intents.push("menu_food_cost");
  }

  if (
    hasAny(msg, [
      /\bnormativ\w*\b/,
      /\bobblig\w*\b/,
      /\bsanzion\w*\b/,
      /\bNAS\b/i,
      /\bASL\b/i,
      /\bhaccp\b/,
      /\bprivacy\b/,
      /\bgdpr\b/,
      /\ballergen\w*\b/,
      /\bceliach\w*\b/,
      /\btracciabilit\w*\b/,
      /\blott[oi]\b/,
      /\bscadenz\w*\b/,
    ])
  ) {
    intents.push("regulated_source");
  }

  return Array.from(new Set(intents));
}

function sourceLabel(source: DocsAssistSource): string {
  return [
    source.scope,
    source.title,
    source.section,
    `v${source.version}`,
  ]
    .filter(Boolean)
    .join(":");
}

function sourceMatchesGovernedIntent(
  source: DocsAssistSource,
  intents: NoraDataFirstIntent[],
): boolean {
  const text = normalizeText(
    [
      source.title,
      source.section,
      source.scope,
      source.tags?.join(" "),
      source.meta?.chapter_title,
      source.meta?.section_key,
    ].join(" "),
  );

  if (
    intents.includes("labor_cost") &&
    hasAny(text, [
      /\bccnl\b/,
      /\bcontratt\w*\b/,
      /\blavoro\b/,
      /\bassunzion\w*\b/,
      /\bconsulente\b/,
      /\bbusta paga\b/,
    ])
  ) {
    return true;
  }

  if (
    intents.includes("regulated_source") &&
    hasAny(text, [
      /\bhaccp\b/,
      /\ballergen\w*\b/,
      /\btracciabilit\w*\b/,
      /\bprivacy\b/,
      /\bgdpr\b/,
      /\bnormativ\w*\b/,
      /\bnas\b/,
      /\basl\b/,
      /\bprocedur\w*\b/,
    ])
  ) {
    return true;
  }

  return false;
}

function resolveMode(intents: NoraDataFirstIntent[]): NoraDataFirstSourceContractMode {
  if (!intents.length) return "off";
  if (
    intents.includes("labor_cost") &&
    (intents.includes("staff_planning") || intents.includes("regulated_source"))
  ) {
    return "data_and_source_governed";
  }
  if (intents.includes("labor_cost") || intents.includes("regulated_source")) {
    return "governed_calculation";
  }
  if (intents.includes("menu_food_cost")) return "input_bound_calculation";
  if (intents.includes("staff_planning")) return "wepax_data_first";
  return "off";
}

function buildDataToReadFirst(intents: NoraDataFirstIntent[]): string[] {
  const data: string[] = [];

  if (intents.includes("staff_planning")) {
    data.push(
      "prenotazioni/coperti gia presenti in WePAX",
      "orari arrivo e picchi del servizio",
      "eventi e note prenotazione",
      "turni e ruoli staff gia configurati",
      "storico/memoria operativa utile del tenant",
    );
  }

  if (intents.includes("menu_food_cost")) {
    data.push(
      "ricetta del piatto",
      "ingredienti e grammature",
      "costi acquisto",
      "resa/scarto",
      "porzioni e prezzo vendita",
    );
  }

  if (intents.includes("labor_cost")) {
    data.push(
      "livello richiesto",
      "ore e inquadramento",
      "data di validita del calcolo",
      "fonte CCNL/procedura tenant/consulente",
      "eventuali assunzioni fiscali o contributive governate",
    );
  }

  return compact(data);
}

function buildSourceRequirements(intents: NoraDataFirstIntent[]): string[] {
  const requirements: string[] = [];

  if (intents.includes("labor_cost")) {
    requirements.push(
      "fonte CCNL o consulente del lavoro con versione/data valida",
      "procedura tenant esplicita se il locale ha standard amministrativi propri",
      "nessun netto/contributo/prova/13a/14a senza fonte o payload governato",
      "nessun livello hardcoded: usare il livello richiesto o chiedere quel dato",
    );
  }

  if (intents.includes("regulated_source")) {
    requirements.push(
      "fonte ufficiale/procedura tenant citabile per obblighi, sanzioni, HACCP, privacy, ASL/NAS o allergeni",
      "se la fonte manca: presidio prudente, responsabile, evidenze e verifica",
    );
  }

  return compact(requirements);
}

function buildAllowedOutputs(intents: NoraDataFirstIntent[]): string[] {
  const outputs: string[] = [];

  if (intents.includes("staff_planning")) {
    outputs.push(
      "planning staff basato su dati WePAX disponibili",
      "ipotesi evidenziate solo se dati live mancanti o incoerenti",
      "una sola domanda mirata se serve sbloccare un dato assente",
    );
  }

  if (intents.includes("labor_cost")) {
    outputs.push(
      "tabella input/output con campi vuoti o marcati da fonte quando mancano dati governati",
      "calcolo solo su fonte/procedura/payload presente",
      "elenco dati mancanti e figura di verifica",
    );
  }

  if (intents.includes("menu_food_cost")) {
    outputs.push(
      "tabella food cost su dati ricetta/costi forniti o tenant",
      "formule operative stabili senza inventare input",
      "file scaricabile solo quando la funzione export e disponibile",
    );
  }

  if (intents.includes("regulated_source")) {
    outputs.push(
      "presidio operativo prudente",
      "responsabile/consulente/fonte ufficiale da coinvolgere",
      "evidenze da preparare prima di decidere",
    );
  }

  return compact(outputs);
}

function buildAskOnlyIf(intents: NoraDataFirstIntent[]): string[] {
  const rules: string[] = [];

  if (intents.includes("staff_planning")) {
    rules.push(
      "chiedi coperti/prenotati solo se non sono nel payload WePAX o sono incoerenti/stale",
      "chiedi disponibilita staff solo se turni/ruoli non sono presenti o confliggono",
    );
  }

  if (intents.includes("labor_cost")) {
    rules.push(
      "chiedi il livello solo se non e indicato ne deducibile da fonte/procedura",
      "chiedi fonte/consulente solo se serve calcolare importi regolati",
    );
  }

  if (intents.includes("menu_food_cost")) {
    rules.push(
      "chiedi ricetta o costi ingredienti solo se non sono presenti nel tenant o nel messaggio",
    );
  }

  return compact(rules);
}

function buildForbiddenMoves(intents: NoraDataFirstIntent[]): string[] {
  const moves = [
    "non chiedere al ristoratore dati che WePAX dovrebbe gia avere senza prima provare a usarli",
    "non citare fonti inesistenti",
    "non presentare ipotesi come dati tenant reali",
  ];

  if (intents.includes("labor_cost")) {
    moves.push(
      "non inventare netto, contributi, aliquote, periodo di prova, 13a/14a o costo azienda",
      "non fissare il terzo livello o qualsiasi altro livello se l'utente non lo ha richiesto",
    );
  }

  if (intents.includes("menu_food_cost")) {
    moves.push(
      "non inventare costo ingredienti, grammature, resa/scarto, porzioni o prezzo",
    );
  }

  if (intents.includes("regulated_source")) {
    moves.push(
      "non dare via libera regolato senza fonte/procedura citabile",
      "non trasformare mestiere stabile in normativa",
    );
  }

  return compact(moves);
}

function buildAudit(args: {
  mode: NoraDataFirstSourceContractMode;
  intents: NoraDataFirstIntent[];
  dataToReadFirst: string[];
  sourceRequirements: string[];
  askOnlyIf: string[];
  forbiddenMoves: string[];
}): NoraDataFirstSourceContractAudit {
  const checkedCases = [
    "wepax_data_first",
    "governed_sources_required",
    "no_hardcoded_labor_level",
    "no_invented_numbers",
    "planning_does_not_ask_known_bookings",
    "food_cost_input_bound",
  ];
  const warnings: string[] = [];
  const wepaxDataFirst =
    !args.intents.includes("staff_planning") ||
    args.dataToReadFirst.some((item) => item.includes("prenotazioni"));
  const governedSourcesRequired =
    !args.intents.some((intent) =>
      ["labor_cost", "regulated_source"].includes(intent),
    ) || args.sourceRequirements.length > 0;
  const noHardcodedLaborLevel =
    !args.intents.includes("labor_cost") ||
    args.forbiddenMoves.some((move) => move.includes("livello"));
  const noInventedNumbers =
    !args.intents.some((intent) =>
      ["labor_cost", "menu_food_cost"].includes(intent),
    ) || args.forbiddenMoves.some((move) => move.includes("inventare"));
  const planningDoesNotAskKnownBookings =
    !args.intents.includes("staff_planning") ||
    args.askOnlyIf.some((rule) => rule.includes("solo se non sono nel payload WePAX"));
  const foodCostInputBound =
    !args.intents.includes("menu_food_cost") ||
    args.forbiddenMoves.some((move) => move.includes("grammature"));

  if (args.mode === "off") {
    return {
      verdict: "off",
      checkedCases,
      warnings,
      wepaxDataFirst,
      governedSourcesRequired,
      noHardcodedLaborLevel,
      noInventedNumbers,
      planningDoesNotAskKnownBookings,
      foodCostInputBound,
    };
  }

  if (!wepaxDataFirst) warnings.push("wepax_data_first_missing");
  if (!governedSourcesRequired) warnings.push("governed_sources_missing");
  if (!noHardcodedLaborLevel) warnings.push("hardcoded_labor_level_possible");
  if (!noInventedNumbers) warnings.push("invented_numbers_not_blocked");
  if (!planningDoesNotAskKnownBookings) {
    warnings.push("planning_may_ask_known_bookings");
  }
  if (!foodCostInputBound) warnings.push("food_cost_inputs_not_bound");

  return {
    verdict: warnings.length ? "warning" : "pass",
    checkedCases,
    warnings,
    wepaxDataFirst,
    governedSourcesRequired,
    noHardcodedLaborLevel,
    noInventedNumbers,
    planningDoesNotAskKnownBookings,
    foodCostInputBound,
  };
}

function buildPromptBlock(args: NoraDataFirstSourceContract): string {
  if (!args.shouldUse) return "";

  return [
    "NORA_DATA_FIRST_SOURCE_CONTRACT",
    "- version: N.data.1",
    "- Scopo: prima di chiedere, calcolare o citare, Nora distingue dati WePAX, input mancanti e fonti/procedure governate.",
    `- mode: ${args.mode}`,
    `- reason: ${args.reason}`,
    `- intents: ${args.intents.join(", ")}`,
    `- governed_source_available: ${args.governedSourceAvailable ? "yes" : "no"}`,
    args.sourceLabels.length
      ? `- source_labels: ${args.sourceLabels.join("; ")}`
      : "- source_labels: none",
    "DATI_DA_LEGGERE_PRIMA:",
    ...args.dataToReadFirst.map((item) => `- ${item}`),
    "REQUISITI_FONTI:",
    ...(args.sourceRequirements.length
      ? args.sourceRequirements.map((item) => `- ${item}`)
      : ["- none"]),
    "OUTPUT_AMMESSI:",
    ...args.allowedOutputs.map((item) => `- ${item}`),
    "CHIEDI_SOLO_SE:",
    ...args.askOnlyIf.map((item) => `- ${item}`),
    "MOSSE_VIETATE:",
    ...args.forbiddenMoves.map((item) => `- ${item}`),
    "- Regola staff/planning: se prenotati, coperti, eventi, orari o turni sono nel payload WePAX, usali; non chiedere una stima a voce.",
    "- Regola CCNL/costo lavoro: calcola solo su fonte/procedura/payload; se manca, prepara tabella e dati mancanti senza inventare importi.",
    "- Regola food cost: puoi calcolare con formule stabili solo su input reali; non inventare ingredienti, prezzi, grammature o rese.",
    `AUDIT: ${args.audit.verdict}`,
    args.audit.warnings.length
      ? `WARNINGS: ${args.audit.warnings.join(",")}`
      : "WARNINGS: none",
  ].join("\n");
}

export function buildNoraDataFirstSourceContract(
  args: BuildNoraDataFirstSourceContractArgs,
): NoraDataFirstSourceContract {
  const docsSources = args.docsSources ?? [];
  const intents = detectIntents(args.userMessage);
  const mode = resolveMode(intents);
  const sourceLabels = docsSources.map(sourceLabel);
  const governedSourceAvailable = docsSources.some((source) =>
    sourceMatchesGovernedIntent(source, intents),
  );
  const dataToReadFirst = buildDataToReadFirst(intents);
  const sourceRequirements = buildSourceRequirements(intents);
  const allowedOutputs = buildAllowedOutputs(intents);
  const askOnlyIf = buildAskOnlyIf(intents);
  const forbiddenMoves = buildForbiddenMoves(intents);
  const audit = buildAudit({
    mode,
    intents,
    dataToReadFirst,
    sourceRequirements,
    askOnlyIf,
    forbiddenMoves,
  });
  const shouldUse = mode !== "off";
  const reason = shouldUse
    ? `detected:${intents.join(",")}`
    : "no_data_first_or_governed_source_intent";
  const contract: NoraDataFirstSourceContract = {
    shouldUse,
    version: "N.data.1",
    mode,
    reason,
    intents,
    sourceLabels,
    governedSourceAvailable,
    dataToReadFirst,
    sourceRequirements,
    allowedOutputs,
    askOnlyIf,
    forbiddenMoves,
    audit,
    promptBlock: "",
  };

  return {
    ...contract,
    promptBlock: buildPromptBlock(contract),
  };
}
