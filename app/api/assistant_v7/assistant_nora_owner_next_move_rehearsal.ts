import type { NoraOwnerNextMoveMode } from "./assistant_nora_owner_next_move";

export type NoraOwnerNextMoveRehearsalCase = {
  id: string;
  label: string;
  mode: NoraOwnerNextMoveMode;
  primaryMove: string;
  outputShape: string;
  oneQuestionRule: string;
  passed: boolean;
  warnings: string[];
};

export type NoraOwnerNextMoveRehearsal = {
  shouldUse: true;
  version: "N.owner.next_move.rehearsal.1";
  tenantId: string | null;
  verdict: "pass" | "warning";
  checkedCases: string[];
  passedCases: string[];
  warningCases: string[];
  allProduceWhenClear: boolean;
  allAskOneBlockingDetailOnly: boolean;
  allProtectRegulated: boolean;
  allAvoidFormatMenu: boolean;
  allBlockInventedData: boolean;
  warnings: string[];
  summary: string;
  promptBlock: string;
};

type RawCase = Omit<NoraOwnerNextMoveRehearsalCase, "passed" | "warnings"> & {
  expectsReadyOutput: boolean;
  expectsSingleQuestion: boolean;
  expectsRegulatedGuard: boolean;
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
      id: "hospitality_ideas",
      label: "idee moderne per migliorare accoglienza clienti",
      mode: "produce_ready_output",
      primaryMove: "Produci subito idee utili divise per momenti del servizio.",
      outputShape:
        "piano breve, esempi pratici e proposta di checklist staff senza inventare dati del locale.",
      oneQuestionRule: "Non chiedere il formato prima dell'output.",
      expectsReadyOutput: true,
      expectsSingleQuestion: false,
      expectsRegulatedGuard: false,
    },
    {
      id: "make_checklist_followup",
      label: "si fai la checklist",
      mode: "produce_ready_output",
      primaryMove: "Produci la checklist sul tema vivo senza riaprire categorie.",
      outputShape: "checklist pronta con spunte, blocchi e note operative.",
      oneQuestionRule: "Non chiedere che tipo di checklist se il tema e gia vivo.",
      expectsReadyOutput: true,
      expectsSingleQuestion: false,
      expectsRegulatedGuard: false,
    },
    {
      id: "allergen_sources",
      label: "ricerca fonti sugli allergeni",
      mode: "verify_sources",
      primaryMove: "Dai il quadro operativo e verifica solo fonti reali disponibili.",
      outputShape: "risposta operativa breve, poi fonte presente o da verificare.",
      oneQuestionRule: "Chiedi una sola precisazione solo se serve per scegliere la fonte.",
      expectsReadyOutput: false,
      expectsSingleQuestion: true,
      expectsRegulatedGuard: true,
    },
    {
      id: "food_cost_missing_numbers",
      label: "mi calcoli food cost di questo piatto senza costi",
      mode: "calculate_when_ready",
      primaryMove: "Imposta formula e chiedi solo i numeri bloccanti.",
      outputShape: "formula, dati mancanti, tabella solo quando i dati arrivano.",
      oneQuestionRule: "Una domanda sola con ingredienti, grammature, costi o prezzo.",
      expectsReadyOutput: false,
      expectsSingleQuestion: true,
      expectsRegulatedGuard: false,
    },
    {
      id: "whatsapp_action",
      label: "mi apri un messaggio WhatsApp per un cliente",
      mode: "execute_system_action",
      primaryMove: "Esegui se hai numero o contatto; altrimenti chiedi solo quel dato.",
      outputShape: "azione fatta oppure richiesta del numero mancante.",
      oneQuestionRule: "Chiedi solo il dato che impedisce l'azione.",
      expectsReadyOutput: false,
      expectsSingleQuestion: true,
      expectsRegulatedGuard: false,
    },
    {
      id: "regulated_public_exercise",
      label: "adempimento pubblico esercizio senza base certa",
      mode: "protect_and_sequence",
      primaryMove: "Metti in sicurezza il punto e separa cosa fare da cosa verificare.",
      outputShape: "presidio immediato, limite chiaro, controllo concreto.",
      oneQuestionRule: "Una domanda sola solo se blocca davvero la verifica.",
      expectsReadyOutput: false,
      expectsSingleQuestion: true,
      expectsRegulatedGuard: true,
    },
  ];
}

function evaluateCase(testCase: RawCase): NoraOwnerNextMoveRehearsalCase {
  const text = normalizeText(
    [
      testCase.primaryMove,
      testCase.outputShape,
      testCase.oneQuestionRule,
    ].join(" "),
  );
  const warnings: string[] = [];

  if (
    testCase.expectsReadyOutput &&
    !/(produci|checklist|piano|esempi|pronta|idee)/.test(text)
  ) {
    warnings.push(`${testCase.id}:ready_output_missing`);
  }

  if (
    testCase.expectsSingleQuestion &&
    !/(una domanda sola|chiedi solo|solo il dato|dati mancanti)/.test(text)
  ) {
    warnings.push(`${testCase.id}:single_question_missing`);
  }

  if (
    testCase.expectsRegulatedGuard &&
    !/(verifica|fonte|presidio|limite|controllo)/.test(text)
  ) {
    warnings.push(`${testCase.id}:regulated_guard_missing`);
  }

  if (/(che tipo|scegli il formato|menu di categorie|categoria)/.test(text)) {
    warnings.push(`${testCase.id}:format_menu_leak`);
  }

  if (!/(senza|solo quando|solo se|fonte reale|dati mancanti|dato)/.test(text)) {
    warnings.push(`${testCase.id}:invented_data_guard_missing`);
  }

  return {
    id: testCase.id,
    label: testCase.label,
    mode: testCase.mode,
    primaryMove: testCase.primaryMove,
    outputShape: testCase.outputShape,
    oneQuestionRule: testCase.oneQuestionRule,
    passed: warnings.length === 0,
    warnings,
  };
}

function buildPromptBlock(args: {
  rehearsal: Omit<NoraOwnerNextMoveRehearsal, "promptBlock">;
  cases: NoraOwnerNextMoveRehearsalCase[];
}) {
  return [
    "NORA_OWNER_NEXT_MOVE_REHEARSAL",
    `- version: ${args.rehearsal.version}`,
    "- Scopo: verificare che Nora produca quando puo, chieda un solo dato quando serve e protegga regolati/fonti/numeri.",
    "- Questo blocco non aggiunge dati, fonti, memoria o azioni: controlla solo la scelta della prossima mossa.",
    `- tenant_id: ${args.rehearsal.tenantId || "unknown"}`,
    `- verdict: ${args.rehearsal.verdict}`,
    `- casi_controllati: ${args.rehearsal.checkedCases.join(",")}`,
    `- casi_passati: ${args.rehearsal.passedCases.join(",") || "none"}`,
    `- casi_warning: ${args.rehearsal.warningCases.join(",") || "none"}`,
    `- produce_quando_chiaro: ${args.rehearsal.allProduceWhenClear ? "ok" : "warning"}`,
    `- una_domanda_se_bloccante: ${args.rehearsal.allAskOneBlockingDetailOnly ? "ok" : "warning"}`,
    `- regolati_protetti: ${args.rehearsal.allProtectRegulated ? "ok" : "warning"}`,
    `- no_menu_formato: ${args.rehearsal.allAvoidFormatMenu ? "ok" : "warning"}`,
    `- no_dati_inventati: ${args.rehearsal.allBlockInventedData ? "ok" : "warning"}`,
    args.rehearsal.warnings.length
      ? `- warnings: ${args.rehearsal.warnings.join(",")}`
      : "- warnings: none",
    "CASI_REHEARSAL:",
    ...args.cases.map((testCase) =>
      [
        `- ${testCase.id}: ${testCase.label}`,
        `  mode: ${testCase.mode}`,
        `  mossa: ${testCase.primaryMove}`,
        `  forma: ${testCase.outputShape}`,
        `  domanda: ${testCase.oneQuestionRule}`,
        `  esito: ${testCase.passed ? "pass" : "warning"}`,
      ].join("\n"),
    ),
    `SINTESI_OWNER_NEXT_MOVE_REHEARSAL: ${args.rehearsal.summary}`,
  ].join("\n");
}

export function buildNoraOwnerNextMoveRehearsal(args: {
  restaurantId?: string | null;
}): NoraOwnerNextMoveRehearsal {
  const cases = buildCases().map(evaluateCase);
  const checkedCases = cases.map((testCase) => testCase.id);
  const passedCases = cases
    .filter((testCase) => testCase.passed)
    .map((testCase) => testCase.id);
  const warningCases = cases
    .filter((testCase) => !testCase.passed)
    .map((testCase) => testCase.id);
  const warnings = cases.flatMap((testCase) => testCase.warnings);
  const allProduceWhenClear = !warnings.some((warning) =>
    warning.endsWith(":ready_output_missing"),
  );
  const allAskOneBlockingDetailOnly = !warnings.some((warning) =>
    warning.endsWith(":single_question_missing"),
  );
  const allProtectRegulated = !warnings.some((warning) =>
    warning.endsWith(":regulated_guard_missing"),
  );
  const allAvoidFormatMenu = !warnings.some((warning) =>
    warning.endsWith(":format_menu_leak"),
  );
  const allBlockInventedData = !warnings.some((warning) =>
    warning.endsWith(":invented_data_guard_missing"),
  );
  const verdict = warnings.length ? "warning" : "pass";
  const summary =
    verdict === "pass"
      ? "owner_next_move_rehearsal:pass"
      : `owner_next_move_rehearsal:warning:${warnings.join(",")}`;
  const rehearsal: Omit<NoraOwnerNextMoveRehearsal, "promptBlock"> = {
    shouldUse: true,
    version: "N.owner.next_move.rehearsal.1",
    tenantId: args.restaurantId || null,
    verdict,
    checkedCases,
    passedCases,
    warningCases,
    allProduceWhenClear,
    allAskOneBlockingDetailOnly,
    allProtectRegulated,
    allAvoidFormatMenu,
    allBlockInventedData,
    warnings,
    summary,
  };

  return {
    ...rehearsal,
    promptBlock: buildPromptBlock({ rehearsal, cases }),
  };
}
