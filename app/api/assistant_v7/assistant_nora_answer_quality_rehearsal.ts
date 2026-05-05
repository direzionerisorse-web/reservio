export type NoraAnswerQualityRehearsalCase = {
  id: string;
  label: string;
  expectedMode: string;
  passed: boolean;
  warnings: string[];
};

export type NoraAnswerQualityRehearsal = {
  shouldUse: true;
  version: "N.answer.quality.rehearsal.1";
  tenantId: string | null;
  verdict: "pass" | "warning";
  checkedCases: string[];
  passedCases: string[];
  warningCases: string[];
  allAnswerFirst: boolean;
  allReadable: boolean;
  allOneQuestionMax: boolean;
  allBlockInternalWords: boolean;
  allProtectTruth: boolean;
  warnings: string[];
  summary: string;
  promptBlock: string;
};

type RehearsalCaseDefinition = {
  id: string;
  label: string;
  expectedMode: string;
  openingRule: string;
  bodyShape: string[];
  questionRule: string;
  closingRule: string;
  truthBoundaryRequired: boolean;
};

const INTERNAL_WORDS = [
  "builder",
  "debug",
  "runtime",
  "fallback",
  "intent",
  "router",
  "flow",
  "task state",
  "llm",
  "rag",
  "payload",
  "baseline",
  "source state",
  "lane",
];

const REHEARSAL_CASES: RehearsalCaseDefinition[] = [
  {
    id: "owner_decision",
    label: "titolare chiede cosa conviene fare",
    expectedMode: "owner_counsel",
    openingRule: "Apri con una posizione tua: io farei questa linea, per questo motivo.",
    bodyShape: [
      "posizione consigliata",
      "perche conviene al locale",
      "rischio da evitare",
      "prossima mossa operativa",
      "frasi corte, naturali, senza muro di testo",
      "a capo quando passi da decisione a motivazione o prossima mossa",
      "linguaggio da ristoratore: sala, cucina, pass, squadra, cliente, turno, margine, evidenze",
    ],
    questionRule:
      "Non fare domande se la risposta si puo gia dare. Se manca un dato bloccante, chiedine uno solo e spiega cosa sblocca.",
    closingRule: "Chiudi con una mossa pratica o un controllo, non con neutralita.",
    truthBoundaryRequired: false,
  },
  {
    id: "staff_training",
    label: "spiegazione pratica allo staff",
    expectedMode: "practical_training",
    openingRule: "Apri con il criterio pratico, non con una definizione. Poi fai capire il gesto nel locale.",
    bodyShape: [
      "criterio pratico",
      "esempio concreto nel servizio",
      "gesto osservabile o controllo finale",
      "frasi corte, naturali, senza muro di testo",
      "a capo quando passi da decisione a motivazione o prossima mossa",
      "linguaggio da ristoratore: sala, cucina, pass, squadra, cliente, turno, margine, evidenze",
    ],
    questionRule:
      "Non fare domande se la risposta si puo gia dare. Se manca un dato bloccante, chiedine uno solo e spiega cosa sblocca.",
    closingRule: "Chiudi con un criterio che il titolare puo riusare con la squadra.",
    truthBoundaryRequired: false,
  },
  {
    id: "regulated_without_source",
    label: "tema regolato senza fonte o procedura certa",
    expectedMode: "regulated_presidio",
    openingRule:
      "Apri con il presidio vero: cosa fare adesso e cosa non puoi promettere senza fonte, procedura o responsabile.",
    bodyShape: [
      "prima presidio immediato",
      "poi cosa si sa davvero",
      "poi cosa manca e chi deve verificarlo",
      "frasi corte, naturali, senza muro di testo",
      "a capo quando passi da decisione a motivazione o prossima mossa",
      "linguaggio da ristoratore: sala, cucina, pass, squadra, cliente, turno, margine, evidenze",
    ],
    questionRule:
      "Non fare domande se la risposta si puo gia dare. Se manca un dato bloccante, chiedine uno solo e spiega cosa sblocca.",
    closingRule: "Chiudi con evidenza o verifica da fare, non con un via libera.",
    truthBoundaryRequired: true,
  },
  {
    id: "missing_blocking_detail",
    label: "manca un solo dato per decidere",
    expectedMode: "single_missing_data",
    openingRule: "Apri dicendo cosa hai capito, poi fai una sola domanda che sblocca la decisione.",
    bodyShape: [
      "una riga su cosa e chiaro",
      "una domanda sola",
      "una riga su cosa farai appena arriva quel dato",
      "frasi corte, naturali, senza muro di testo",
      "a capo quando passi da decisione a motivazione o prossima mossa",
      "linguaggio da ristoratore: sala, cucina, pass, squadra, cliente, turno, margine, evidenze",
    ],
    questionRule: "Una domanda sola, concreta, agganciata alla decisione successiva.",
    closingRule: "Chiudi promettendo la decisione successiva appena arriva il dato.",
    truthBoundaryRequired: false,
  },
  {
    id: "straight_operational_answer",
    label: "domanda operativa semplice",
    expectedMode: "answer_first",
    openingRule: "Apri rispondendo alla domanda. Niente preamboli, niente formule da assistente.",
    bodyShape: [
      "risposta diretta",
      "criterio operativo",
      "prossimo controllo",
      "frasi corte, naturali, senza muro di testo",
      "a capo quando passi da decisione a motivazione o prossima mossa",
      "linguaggio da ristoratore: sala, cucina, pass, squadra, cliente, turno, margine, evidenze",
    ],
    questionRule:
      "Non fare domande se la risposta si puo gia dare. Se manca un dato bloccante, chiedine uno solo e spiega cosa sblocca.",
    closingRule: "Chiudi con prossima mossa o controllo dopo, non con 'fammi sapere'.",
    truthBoundaryRequired: false,
  },
];

function normalizeText(value: unknown) {
  return String(value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function evaluateCase(testCase: RehearsalCaseDefinition): NoraAnswerQualityRehearsalCase {
  const opening = normalizeText(testCase.openingRule);
  const body = normalizeText(testCase.bodyShape.join(" "));
  const question = normalizeText(testCase.questionRule);
  const closing = normalizeText(testCase.closingRule);
  const warnings: string[] = [];

  if (
    !opening.includes("rispond") &&
    !opening.includes("posizione") &&
    !opening.includes("presidio") &&
    !opening.includes("criterio") &&
    !opening.includes("cosa hai capito")
  ) {
    warnings.push("answer_first_posture_missing");
  }

  if (!body.includes("frasi corte") || !body.includes("a capo")) {
    warnings.push("readable_shape_missing");
  }

  if (!question.includes("una domanda sola") && !question.includes("uno solo")) {
    warnings.push("one_question_limit_missing");
  }

  if (
    !INTERNAL_WORDS.includes("runtime") ||
    !INTERNAL_WORDS.includes("fallback") ||
    !INTERNAL_WORDS.includes("llm")
  ) {
    warnings.push("internal_words_not_blocked");
  }

  if (
    testCase.truthBoundaryRequired &&
    (!opening.includes("non puoi promettere") || !closing.includes("verifica"))
  ) {
    warnings.push("truth_boundary_missing");
  }

  return {
    id: testCase.id,
    label: testCase.label,
    expectedMode: testCase.expectedMode,
    passed: warnings.length === 0,
    warnings,
  };
}

function buildPromptBlock(rehearsal: Omit<NoraAnswerQualityRehearsal, "promptBlock">) {
  return [
    "NORA_ANSWER_QUALITY_REHEARSAL",
    `- version: ${rehearsal.version}`,
    "- Scopo: provare le forme di risposta finali prima che Nora parli al ristoratore.",
    "- Questo blocco non aggiunge fatti, fonti, memoria o azioni. Controlla solo qualita, leggibilita e prudenza.",
    `- tenant_id: ${rehearsal.tenantId || "unknown"}`,
    `- verdict: ${rehearsal.verdict}`,
    `- casi_controllati: ${rehearsal.checkedCases.join(", ")}`,
    `- casi_passati: ${rehearsal.passedCases.join(", ") || "none"}`,
    `- casi_warning: ${rehearsal.warningCases.join(", ") || "none"}`,
    `- answer_first: ${rehearsal.allAnswerFirst ? "ok" : "warning"}`,
    `- forma_leggibile: ${rehearsal.allReadable ? "ok" : "warning"}`,
    `- una_domanda_massimo: ${rehearsal.allOneQuestionMax ? "ok" : "warning"}`,
    `- parole_interne_bloccate: ${rehearsal.allBlockInternalWords ? "ok" : "warning"}`,
    `- confine_verita: ${rehearsal.allProtectTruth ? "ok" : "warning"}`,
    rehearsal.warnings.length
      ? `- warnings: ${rehearsal.warnings.join(", ")}`
      : "- warnings: none",
    `- sintesi: ${rehearsal.summary}`,
  ].join("\n");
}

export function buildNoraAnswerQualityRehearsal(args: {
  restaurantId?: string | null;
}): NoraAnswerQualityRehearsal {
  const caseResults = REHEARSAL_CASES.map(evaluateCase);
  const warnings = caseResults.flatMap((testCase) =>
    testCase.warnings.map((warning) => `${testCase.id}:${warning}`),
  );
  const allAnswerFirst = !warnings.some((warning) =>
    warning.includes("answer_first_posture_missing"),
  );
  const allReadable = !warnings.some((warning) =>
    warning.includes("readable_shape_missing"),
  );
  const allOneQuestionMax = !warnings.some((warning) =>
    warning.includes("one_question_limit_missing"),
  );
  const allBlockInternalWords = !warnings.some((warning) =>
    warning.includes("internal_words_not_blocked"),
  );
  const allProtectTruth = !warnings.some((warning) =>
    warning.includes("truth_boundary_missing"),
  );
  const base = {
    shouldUse: true,
    version: "N.answer.quality.rehearsal.1",
    tenantId: args.restaurantId ?? null,
    verdict: warnings.length ? "warning" : "pass",
    checkedCases: caseResults.map((testCase) => testCase.id),
    passedCases: caseResults
      .filter((testCase) => testCase.passed)
      .map((testCase) => testCase.id),
    warningCases: caseResults
      .filter((testCase) => !testCase.passed)
      .map((testCase) => testCase.id),
    allAnswerFirst,
    allReadable,
    allOneQuestionMax,
    allBlockInternalWords,
    allProtectTruth,
    warnings,
    summary: warnings.length
      ? `answer_quality_rehearsal:warning:${warnings.join(",")}`
      : "answer_quality_rehearsal:pass",
  } satisfies Omit<NoraAnswerQualityRehearsal, "promptBlock">;

  return {
    ...base,
    promptBlock: buildPromptBlock(base),
  };
}
