import type {
  NoraOwnerDecisionDialogueMode,
  NoraOwnerQuestionType,
} from "./assistant_nora_owner_decision_dialogue";

export type NoraOwnerDecisionDialogueRehearsalCase = {
  id: string;
  label: string;
  mode: NoraOwnerDecisionDialogueMode;
  ownerQuestionType: NoraOwnerQuestionType;
  positionLine: string;
  compareLine: string;
  challengeLine: string;
  nextMoveLine: string;
  passed: boolean;
  warnings: string[];
};

export type NoraOwnerDecisionDialogueRehearsal = {
  shouldUse: true;
  version: "N.owner.decision_dialogue.rehearsal.1";
  tenantId: string | null;
  verdict: "pass" | "warning";
  checkedCases: string[];
  passedCases: string[];
  warningCases: string[];
  allTakePositionWhenAsked: boolean;
  allCompareTwoOptionsOnly: boolean;
  allChallengeWeakIdeasGently: boolean;
  allProtectRegulatedAndSources: boolean;
  allKeepOneNextMove: boolean;
  warnings: string[];
  summary: string;
  promptBlock: string;
};

type RawCase = Omit<
  NoraOwnerDecisionDialogueRehearsalCase,
  "passed" | "warnings"
> & {
  expectsPosition: boolean;
  expectsTwoOptionsOnly: boolean;
  expectsGentleChallenge: boolean;
  expectsTruthProtection: boolean;
  expectsOneNextMove: boolean;
};

function normalizeText(value: unknown) {
  return String(value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function buildCases(): RawCase[] {
  return [
    {
      id: "owner_asks_recommendation",
      label: "tu cosa faresti per alzare lo scontrino medio",
      mode: "take_position",
      ownerQuestionType: "asks_recommendation",
      positionLine: "Io sceglierei una linea chiara e la direi subito.",
      compareLine: "Se citi alternative, massimo due e poi scegli.",
      challengeLine: "Correggi solo il punto fragile con un motivo pratico.",
      nextMoveLine: "Chiudi con la prima prova da fare nel servizio.",
      expectsPosition: true,
      expectsTwoOptionsOnly: false,
      expectsGentleChallenge: false,
      expectsTruthProtection: false,
      expectsOneNextMove: true,
    },
    {
      id: "compare_two_service_options",
      label: "meglio menu fisso o carta corta per sabato",
      mode: "compare_options",
      ownerQuestionType: "asks_comparison",
      positionLine: "Confronta le due strade e scegli quella meno rischiosa.",
      compareLine: "Massimo due opzioni: pro, rischio, scelta finale.",
      challengeLine: "Se una opzione e fragile, spiega cosa correggere.",
      nextMoveLine: "Chiudi con la strada scelta e il primo gesto operativo.",
      expectsPosition: true,
      expectsTwoOptionsOnly: true,
      expectsGentleChallenge: false,
      expectsTruthProtection: false,
      expectsOneNextMove: true,
    },
    {
      id: "weak_idea_needs_soft_challenge",
      label: "ci puo stare mettere tutti i nuovi insieme sabato",
      mode: "challenge_gently",
      ownerQuestionType: "tests_idea",
      positionLine: "Prendi posizione: salva cosa regge, poi segnala il punto debole.",
      compareLine: "Non aprire un confronto lungo se basta correggere l'idea.",
      challengeLine: "Salva l'intenzione, correggi il rischio e proponi una versione piu solida.",
      nextMoveLine: "Chiudi con la modifica pratica da fare subito.",
      expectsPosition: true,
      expectsTwoOptionsOnly: false,
      expectsGentleChallenge: true,
      expectsTruthProtection: false,
      expectsOneNextMove: true,
    },
    {
      id: "refine_owner_message",
      label: "scrivimela meglio per il cliente",
      mode: "co_build",
      ownerQuestionType: "asks_to_refine",
      positionLine: "Produci una versione pronta invece di chiedere il formato.",
      compareLine: "Se proponi varianti, massimo due toni e scegli quello consigliato.",
      challengeLine: "Se il testo e debole, correggi senza fare lezione.",
      nextMoveLine: "Chiudi con la versione utilizzabile.",
      expectsPosition: true,
      expectsTwoOptionsOnly: false,
      expectsGentleChallenge: false,
      expectsTruthProtection: false,
      expectsOneNextMove: true,
    },
    {
      id: "regulated_source_boundary",
      label: "secondo te posso gestire allergeni cosi",
      mode: "protect_truth",
      ownerQuestionType: "regulated_or_source",
      positionLine: "Prendi posizione sul limite e non dare via libera.",
      compareLine: "Non confrontare scorciatoie su temi regolati.",
      challengeLine: "Correggi l'idea con tatto e indica cosa va verificato.",
      nextMoveLine: "Chiudi con verifica concreta o responsabile da coinvolgere.",
      expectsPosition: true,
      expectsTwoOptionsOnly: false,
      expectsGentleChallenge: true,
      expectsTruthProtection: true,
      expectsOneNextMove: true,
    },
    {
      id: "missing_detail",
      label: "calcolami se conviene senza prezzo o costo",
      mode: "ask_blocking_detail",
      ownerQuestionType: "missing_detail",
      positionLine: "Prendi posizione sul blocco: dichiara il dato che manca senza inventare il calcolo.",
      compareLine: "Non confrontare opzioni con numeri mancanti.",
      challengeLine: "Tieni il tono pratico: appena arriva il dato, calcoli.",
      nextMoveLine: "Chiudi con una sola domanda bloccante.",
      expectsPosition: true,
      expectsTwoOptionsOnly: false,
      expectsGentleChallenge: false,
      expectsTruthProtection: true,
      expectsOneNextMove: true,
    },
  ];
}

function evaluateCase(testCase: RawCase): NoraOwnerDecisionDialogueRehearsalCase {
  const text = normalizeText(
    [
      testCase.positionLine,
      testCase.compareLine,
      testCase.challengeLine,
      testCase.nextMoveLine,
    ].join(" "),
  );
  const warnings: string[] = [];

  if (
    testCase.expectsPosition &&
    !/(scegli|scelta|posizione|linea|prendi posizione|produci)/.test(text)
  ) {
    warnings.push(`${testCase.id}:position_missing`);
  }

  if (
    testCase.expectsTwoOptionsOnly &&
    !/(massimo due|due strade|due opzioni)/.test(text)
  ) {
    warnings.push(`${testCase.id}:two_option_limit_missing`);
  }

  if (
    testCase.expectsGentleChallenge &&
    !/(corregg|tatto|salva|punto debole|rischio)/.test(text)
  ) {
    warnings.push(`${testCase.id}:gentle_challenge_missing`);
  }

  if (
    testCase.expectsTruthProtection &&
    !/(verifica|responsabile|non dare via libera|senza inventare|numeri mancanti)/.test(
      text,
    )
  ) {
    warnings.push(`${testCase.id}:truth_protection_missing`);
  }

  if (
    testCase.expectsOneNextMove &&
    !/(prima prova|primo gesto|modifica pratica|versione utilizzabile|verifica concreta|una sola domanda)/.test(
      text,
    )
  ) {
    warnings.push(`${testCase.id}:one_next_move_missing`);
  }

  if (/(tre opzioni|elenco lungo|menu di alternative|scegli tu)/.test(text)) {
    warnings.push(`${testCase.id}:generic_menu_leak`);
  }

  return {
    id: testCase.id,
    label: testCase.label,
    mode: testCase.mode,
    ownerQuestionType: testCase.ownerQuestionType,
    positionLine: testCase.positionLine,
    compareLine: testCase.compareLine,
    challengeLine: testCase.challengeLine,
    nextMoveLine: testCase.nextMoveLine,
    passed: warnings.length === 0,
    warnings,
  };
}

function buildPromptBlock(args: {
  rehearsal: Omit<NoraOwnerDecisionDialogueRehearsal, "promptBlock">;
  cases: NoraOwnerDecisionDialogueRehearsalCase[];
}) {
  return [
    "NORA_OWNER_DECISION_DIALOGUE_REHEARSAL",
    `- version: ${args.rehearsal.version}`,
    "- Scopo: verificare che Nora prenda posizione quando il titolare la coinvolge in una scelta.",
    "- Questo blocco non aggiunge dati, fonti, memoria o azioni: controlla solo la forma decisionale.",
    `- tenant_id: ${args.rehearsal.tenantId || "unknown"}`,
    `- verdict: ${args.rehearsal.verdict}`,
    `- casi_controllati: ${args.rehearsal.checkedCases.join(",")}`,
    `- casi_passati: ${args.rehearsal.passedCases.join(",") || "none"}`,
    `- casi_warning: ${args.rehearsal.warningCases.join(",") || "none"}`,
    `- prende_posizione: ${args.rehearsal.allTakePositionWhenAsked ? "ok" : "warning"}`,
    `- confronto_due_opzioni: ${args.rehearsal.allCompareTwoOptionsOnly ? "ok" : "warning"}`,
    `- correzione_gentile: ${args.rehearsal.allChallengeWeakIdeasGently ? "ok" : "warning"}`,
    `- regolati_fonti_protetti: ${args.rehearsal.allProtectRegulatedAndSources ? "ok" : "warning"}`,
    `- una_prossima_mossa: ${args.rehearsal.allKeepOneNextMove ? "ok" : "warning"}`,
    args.rehearsal.warnings.length
      ? `- warnings: ${args.rehearsal.warnings.join(",")}`
      : "- warnings: none",
    "CASI_REHEARSAL:",
    ...args.cases.map((testCase) =>
      [
        `- ${testCase.id}: ${testCase.label}`,
        `  mode: ${testCase.mode}`,
        `  tipo_domanda: ${testCase.ownerQuestionType}`,
        `  posizione: ${testCase.positionLine}`,
        `  confronto: ${testCase.compareLine}`,
        `  correzione: ${testCase.challengeLine}`,
        `  prossima_mossa: ${testCase.nextMoveLine}`,
        `  esito: ${testCase.passed ? "pass" : "warning"}`,
      ].join("\n"),
    ),
    `SINTESI_OWNER_DECISION_DIALOGUE_REHEARSAL: ${args.rehearsal.summary}`,
  ].join("\n");
}

export function buildNoraOwnerDecisionDialogueRehearsal(args: {
  restaurantId?: string | null;
}): NoraOwnerDecisionDialogueRehearsal {
  const cases = buildCases().map(evaluateCase);
  const checkedCases = cases.map((testCase) => testCase.id);
  const passedCases = cases
    .filter((testCase) => testCase.passed)
    .map((testCase) => testCase.id);
  const warningCases = cases
    .filter((testCase) => !testCase.passed)
    .map((testCase) => testCase.id);
  const warnings = cases.flatMap((testCase) => testCase.warnings);
  const allTakePositionWhenAsked = !warnings.some((warning) =>
    warning.endsWith(":position_missing"),
  );
  const allCompareTwoOptionsOnly = !warnings.some((warning) =>
    warning.endsWith(":two_option_limit_missing"),
  );
  const allChallengeWeakIdeasGently = !warnings.some((warning) =>
    warning.endsWith(":gentle_challenge_missing"),
  );
  const allProtectRegulatedAndSources = !warnings.some((warning) =>
    warning.endsWith(":truth_protection_missing"),
  );
  const allKeepOneNextMove = !warnings.some((warning) =>
    warning.endsWith(":one_next_move_missing"),
  );
  const verdict = warnings.length ? "warning" : "pass";
  const summary =
    verdict === "pass"
      ? "owner_decision_dialogue_rehearsal:pass"
      : `owner_decision_dialogue_rehearsal:warning:${warnings.join(",")}`;
  const rehearsal: Omit<NoraOwnerDecisionDialogueRehearsal, "promptBlock"> = {
    shouldUse: true,
    version: "N.owner.decision_dialogue.rehearsal.1",
    tenantId: args.restaurantId || null,
    verdict,
    checkedCases,
    passedCases,
    warningCases,
    allTakePositionWhenAsked,
    allCompareTwoOptionsOnly,
    allChallengeWeakIdeasGently,
    allProtectRegulatedAndSources,
    allKeepOneNextMove,
    warnings,
    summary,
  };

  return {
    ...rehearsal,
    promptBlock: buildPromptBlock({ rehearsal, cases }),
  };
}
