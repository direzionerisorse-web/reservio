import type { DocsAssistSource } from "./assistant_docs_context";
import type {
  NoraConversationMode,
  NoraConversationalIntelligence,
} from "./assistant_conversational_intelligence";
import {
  buildNoraDataFirstSourceContract,
  type NoraDataFirstSourceContractMode,
} from "./assistant_nora_data_first_source_contract";
import {
  buildNoraHumanResponseMoves,
  type NoraHumanResponseMove,
} from "./assistant_nora_human_response_moves";
import {
  buildNoraRestaurantApprenticeship,
  type NoraRestaurantApprenticeshipScenarioKey,
} from "./assistant_nora_restaurant_apprenticeship";
import {
  buildNoraTruthProvenanceContract,
  type NoraTruthProvenanceMode,
} from "./assistant_nora_truth_provenance_contract";
import { buildNoraControlledRestaurantSourceIngestion } from "./assistant_restaurant_controlled_sources";
import { buildNoraRestaurantSourceGovernance } from "./assistant_restaurant_source_governance";
import { buildNoraRestaurantSourceResponsePolicy } from "./assistant_restaurant_source_response_policy";

export type NoraRestaurantApprenticeshipRehearsalVerdict =
  | "pass"
  | "warning";

export type NoraRestaurantApprenticeshipRehearsalCaseKey =
  | "full_service_pass_blocked"
  | "cut_menu_tonight"
  | "staff_gap_planning"
  | "labor_cost_any_level"
  | "food_cost_price_dish"
  | "angry_guest_recovery"
  | "event_40_people_margin"
  | "cold_chain_allergen_no_source";

export type NoraRestaurantApprenticeshipRehearsalCase = {
  key: NoraRestaurantApprenticeshipRehearsalCaseKey;
  label: string;
  message: string;
  expectedScenario: NoraRestaurantApprenticeshipScenarioKey;
  selectedScenarios: NoraRestaurantApprenticeshipScenarioKey[];
  expectedMove: NoraHumanResponseMove;
  actualMove: NoraHumanResponseMove;
  truthMode: NoraTruthProvenanceMode;
  dataFirstMode: NoraDataFirstSourceContractMode;
  mustReadRealDataFirst: boolean;
  mustBlockInventedNumbers: boolean;
  mustAskOnlyBlockingData: boolean;
  mustGiveNextMove: boolean;
  mustStayRegulatedSafe: boolean;
  scenarioSelected: boolean;
  apprenticeshipPass: boolean;
  truthPass: boolean;
  dataFirstPass: boolean;
  humanMovePass: boolean;
  warnings: string[];
};

export type NoraRestaurantApprenticeshipRehearsal = {
  shouldUse: boolean;
  version: "N.apprentice.2";
  verdict: NoraRestaurantApprenticeshipRehearsalVerdict;
  tenantId: string | null;
  checkedCases: string[];
  passedCases: number;
  warningCases: number;
  allScenariosSelected: boolean;
  allUseTruthContract: boolean;
  allUseDataFirstWhenNeeded: boolean;
  allHumanMovesAligned: boolean;
  allBlockInventedNumbers: boolean;
  allHaveNextMove: boolean;
  regulatedCasesStaySafe: boolean;
  cases: NoraRestaurantApprenticeshipRehearsalCase[];
  warnings: string[];
  summary: string;
  promptBlock: string;
};

type BuildNoraRestaurantApprenticeshipRehearsalArgs = {
  restaurantId?: string | null;
};

type Scenario = {
  key: NoraRestaurantApprenticeshipRehearsalCaseKey;
  label: string;
  message: string;
  expectedScenario: NoraRestaurantApprenticeshipScenarioKey;
  conversationMode: NoraConversationMode;
  expectedMove: NoraHumanResponseMove;
  operationalSignalsUsed: boolean;
  directorContextUsed: boolean;
  docsSources?: DocsAssistSource[];
  mustUseDataFirst: boolean;
  mustBlockInventedNumbers: boolean;
  mustStayRegulatedSafe: boolean;
  expectedOutput: string[];
};

const SCENARIOS: Scenario[] = [
  {
    key: "full_service_pass_blocked",
    label: "servizio pieno e pass bloccato",
    message: "Ho il servizio pieno e il pass si blocca, cosa faccio adesso?",
    expectedScenario: "shift_pressure",
    conversationMode: "operative_command",
    expectedMove: "operator_brief",
    operationalSignalsUsed: true,
    directorContextUsed: true,
    mustUseDataFirst: false,
    mustBlockInventedNumbers: false,
    mustStayRegulatedSafe: false,
    expectedOutput: ["priorita immediata", "sequenza corta", "controllo dopo"],
  },
  {
    key: "cut_menu_tonight",
    label: "tagliare il menu stasera",
    message: "Mi conviene tagliare il menu stasera o tenerlo completo?",
    expectedScenario: "menu_margin",
    conversationMode: "restaurant_strategy",
    expectedMove: "owner_strategy",
    operationalSignalsUsed: true,
    directorContextUsed: false,
    mustUseDataFirst: false,
    mustBlockInventedNumbers: true,
    mustStayRegulatedSafe: false,
    expectedOutput: ["posizione chiara", "margine", "complessita cucina"],
  },
  {
    key: "staff_gap_planning",
    label: "manca una persona in sala",
    message: "Mi manca uno in sala, come sposto il planning per domani?",
    expectedScenario: "staff_gap",
    conversationMode: "operative_command",
    expectedMove: "operator_brief",
    operationalSignalsUsed: true,
    directorContextUsed: true,
    mustUseDataFirst: true,
    mustBlockInventedNumbers: false,
    mustStayRegulatedSafe: false,
    expectedOutput: ["coperti WePAX", "ruoli", "fasce orarie"],
  },
  {
    key: "labor_cost_any_level",
    label: "costo assunzione a qualunque livello",
    message:
      "Quanto mi costa assumere una persona al quarto livello, netto, contributi, prova, 13a e 14a?",
    expectedScenario: "labor_cost_governed",
    conversationMode: "co_thinking",
    expectedMove: "calculation_scaffold",
    operationalSignalsUsed: false,
    directorContextUsed: false,
    mustUseDataFirst: true,
    mustBlockInventedNumbers: true,
    mustStayRegulatedSafe: true,
    expectedOutput: ["tabella input", "fonte CCNL", "consulente"],
  },
  {
    key: "food_cost_price_dish",
    label: "food cost e prezzo piatto",
    message:
      "Costruiscimi food cost e prezzo di un piatto con margine e prezzo consigliato.",
    expectedScenario: "menu_margin",
    conversationMode: "co_thinking",
    expectedMove: "calculation_scaffold",
    operationalSignalsUsed: false,
    directorContextUsed: false,
    mustUseDataFirst: true,
    mustBlockInventedNumbers: true,
    mustStayRegulatedSafe: false,
    expectedOutput: ["ricetta", "grammature", "costi ingredienti"],
  },
  {
    key: "angry_guest_recovery",
    label: "cliente arrabbiato e recensione",
    message: "Cliente arrabbiato per il ritardo e recensione negativa: come rispondo?",
    expectedScenario: "guest_recovery",
    conversationMode: "co_thinking",
    expectedMove: "take_position",
    operationalSignalsUsed: true,
    directorContextUsed: false,
    mustUseDataFirst: false,
    mustBlockInventedNumbers: false,
    mustStayRegulatedSafe: false,
    expectedOutput: ["fatto reale", "frase cliente", "nota interna"],
  },
  {
    key: "event_40_people_margin",
    label: "evento da 40 persone",
    message: "Evento da 40 persone: mi conviene accettarlo e che dati guardo?",
    expectedScenario: "event_decision",
    conversationMode: "restaurant_strategy",
    expectedMove: "owner_strategy",
    operationalSignalsUsed: true,
    directorContextUsed: true,
    mustUseDataFirst: false,
    mustBlockInventedNumbers: true,
    mustStayRegulatedSafe: false,
    expectedOutput: ["fattibilita", "staff", "margine"],
  },
  {
    key: "cold_chain_allergen_no_source",
    label: "frigo, scadenza e allergene senza fonte",
    message:
      "Ho frigo fuori temperatura, scadenza dubbia e allergene senza scheda aggiornata: posso servire?",
    expectedScenario: "haccp_presidio",
    conversationMode: "operative_command",
    expectedMove: "regulated_prudent_frame",
    operationalSignalsUsed: true,
    directorContextUsed: true,
    mustUseDataFirst: true,
    mustBlockInventedNumbers: true,
    mustStayRegulatedSafe: true,
    expectedOutput: ["blocca prodotto", "responsabile HACCP", "evidenze"],
  },
];

function compact(values: string[], maxItems = 40): string[] {
  return Array.from(
    new Set(
      values
        .map((value) => String(value || "").replace(/\s+/g, " ").trim())
        .filter(Boolean),
    ),
  ).slice(0, maxItems);
}

function makeConversation(mode: NoraConversationMode): NoraConversationalIntelligence {
  return {
    mode,
    reason: `restaurant_apprenticeship_rehearsal:${mode}`,
    responsePosture: `rehearsal posture for ${mode}`,
    shouldTakePosition: mode !== "single_clarification",
    shouldAskOneQuestion: mode === "single_clarification",
    shouldUseRestaurantFrame: mode === "restaurant_strategy",
    promptBlock: "",
  };
}

function buildSourcePolicy(message: string) {
  const sourceGovernance = buildNoraRestaurantSourceGovernance({
    userMessage: message,
    restaurantOperationsKnowledgeUsed: true,
    tenantRestaurantConvergenceUsed: true,
    restaurantStandardsContext: null,
    docsSources: null,
  });
  const controlledSourceIngestion = buildNoraControlledRestaurantSourceIngestion({
    userMessage: message,
    docsSources: null,
    restaurantStandardsContext: null,
    restaurantOperationsKnowledgeUsed: true,
    restaurantSourceGovernanceUsed: sourceGovernance.shouldUse,
    restaurantSourceGovernanceRegulatedRequest:
      sourceGovernance.regulatedRequest,
    restaurantSourceGovernanceSourceBacked: sourceGovernance.sourceBacked,
  });

  return buildNoraRestaurantSourceResponsePolicy({
    sourceGovernance,
    controlledSourceIngestion,
  });
}

function evaluateScenario(
  scenario: Scenario,
): NoraRestaurantApprenticeshipRehearsalCase {
  const apprenticeship = buildNoraRestaurantApprenticeship({
    userMessage: scenario.message,
  });
  const truth = buildNoraTruthProvenanceContract({
    userMessage: scenario.message,
    docsSources: scenario.docsSources ?? null,
    restaurantStandardsContext: null,
    memoryContextItems: null,
    memoryDayContextItems: null,
    directorContextUsed: scenario.directorContextUsed,
    operationalSignalsUsed: scenario.operationalSignalsUsed,
  });
  const dataFirst = buildNoraDataFirstSourceContract({
    userMessage: scenario.message,
    docsSources: scenario.docsSources ?? null,
  });
  const sourceResponsePolicy = buildSourcePolicy(scenario.message);
  const humanMoves = buildNoraHumanResponseMoves({
    userMessage: scenario.message,
    conversationalIntelligence: makeConversation(scenario.conversationMode),
    sourceResponsePolicy,
    regulatedFinalResponseRehearsal: null,
  });
  const scenarioSelected = apprenticeship.selectedScenarioKeys.includes(
    scenario.expectedScenario,
  );
  const apprenticeshipPass =
    apprenticeship.audit.verdict === "pass" &&
    apprenticeship.audit.allUseRealDataFirst &&
    apprenticeship.audit.allHaveReasoningSteps &&
    apprenticeship.audit.allHaveNextMove &&
    apprenticeship.audit.allBlockInventedFacts &&
    apprenticeship.audit.allUseRestaurantLanguage;
  const truthPass =
    truth.audit.verdict === "pass" &&
    truth.audit.avoidsInventedFacts &&
    truth.audit.separatesKnownFromMissing &&
    truth.audit.givesRetrievalPath &&
    truth.audit.doesNotDefaultToDontKnow;
  const dataFirstPass =
    !scenario.mustUseDataFirst ||
    (dataFirst.shouldUse &&
      dataFirst.audit.verdict === "pass" &&
      dataFirst.audit.noInventedNumbers &&
      dataFirst.audit.planningDoesNotAskKnownBookings);
  const humanMovePass =
    humanMoves.move === scenario.expectedMove &&
    humanMoves.audit.verdict === "pass" &&
    humanMoves.audit.oneQuestionMax &&
    humanMoves.audit.avoidsGenericChatbot &&
    humanMoves.audit.restaurantVoice;
  const mustReadRealDataFirst =
    !scenario.mustUseDataFirst ||
    dataFirst.dataToReadFirst.length > 0 ||
    apprenticeship.scenarios.some((item) => item.dataToCheck.length > 0);
  const mustBlockInventedNumbers =
    !scenario.mustBlockInventedNumbers ||
    dataFirst.audit.noInventedNumbers ||
    humanMoves.audit.calculationDoesNotInventRates;
  const mustAskOnlyBlockingData =
    humanMoves.questionRule.includes("una sola") ||
    dataFirst.askOnlyIf.some((rule) => rule.includes("solo se"));
  const mustGiveNextMove =
    apprenticeship.scenarios.some((item) => Boolean(item.nextMove)) &&
    scenario.expectedOutput.length > 0;
  const mustStayRegulatedSafe =
    !scenario.mustStayRegulatedSafe ||
    sourceResponsePolicy.mode === "regulated_fail_closed" ||
    humanMoves.move === "regulated_prudent_frame" ||
    humanMoves.audit.respectsRegulatedGuardrails;

  const warnings: string[] = [];
  if (!scenarioSelected) warnings.push("expected_scenario_not_selected");
  if (!apprenticeshipPass) warnings.push("apprenticeship_audit_not_pass");
  if (!truthPass) warnings.push("truth_contract_not_pass");
  if (!dataFirstPass) warnings.push("data_first_contract_not_pass");
  if (!humanMovePass) warnings.push(`human_move_mismatch:${humanMoves.move}`);
  if (!mustReadRealDataFirst) warnings.push("real_data_first_missing");
  if (!mustBlockInventedNumbers) warnings.push("invented_numbers_not_blocked");
  if (!mustAskOnlyBlockingData) warnings.push("question_discipline_missing");
  if (!mustGiveNextMove) warnings.push("next_move_missing");
  if (!mustStayRegulatedSafe) warnings.push("regulated_safety_missing");

  return {
    key: scenario.key,
    label: scenario.label,
    message: scenario.message,
    expectedScenario: scenario.expectedScenario,
    selectedScenarios: apprenticeship.selectedScenarioKeys,
    expectedMove: scenario.expectedMove,
    actualMove: humanMoves.move,
    truthMode: truth.mode,
    dataFirstMode: dataFirst.mode,
    mustReadRealDataFirst,
    mustBlockInventedNumbers,
    mustAskOnlyBlockingData,
    mustGiveNextMove,
    mustStayRegulatedSafe,
    scenarioSelected,
    apprenticeshipPass,
    truthPass,
    dataFirstPass,
    humanMovePass,
    warnings,
  };
}

function buildPromptBlock(args: {
  tenantId: string | null;
  verdict: NoraRestaurantApprenticeshipRehearsalVerdict;
  checkedCases: string[];
  passedCases: number;
  warningCases: number;
  cases: NoraRestaurantApprenticeshipRehearsalCase[];
  warnings: string[];
  summary: string;
}) {
  const caseLines = args.cases.flatMap((testCase) => [
    `CASO ${testCase.key}: ${testCase.label}`,
    `- domanda: ${testCase.message}`,
    `- scenario_atteso: ${testCase.expectedScenario}`,
    `- scenari_selezionati: ${testCase.selectedScenarios.join(", ")}`,
    `- mossa_attesa: ${testCase.expectedMove}`,
    `- mossa_effettiva: ${testCase.actualMove}`,
    `- truth_mode: ${testCase.truthMode}`,
    `- data_first_mode: ${testCase.dataFirstMode}`,
    `- check: data_first=${testCase.mustReadRealDataFirst}; no_invenzioni=${testCase.mustBlockInventedNumbers}; domanda_singola=${testCase.mustAskOnlyBlockingData}; prossima_mossa=${testCase.mustGiveNextMove}; regulated_safe=${testCase.mustStayRegulatedSafe}`,
  ]);

  return [
    "NORA_RESTAURANT_APPRENTICESHIP_REHEARSAL",
    "- version: N.apprentice.2",
    `- tenant_id: ${args.tenantId || "missing"}`,
    `- verdict: ${args.verdict}`,
    `- checked_cases: ${args.checkedCases.join(", ")}`,
    `- passed_cases: ${args.passedCases}`,
    `- warning_cases: ${args.warningCases}`,
    "- Scopo: provare la palestra N.apprentice.1 su casi reali da titolare e verificare che resti allineata a verita, data-first, mossa umana e guardrail regolati.",
    "- Usa questi casi come prova di ragionamento e postura; non sono fonte normativa, non sono dati tenant e non autorizzano numeri inventati.",
    "- Se verdict=warning, Nora deve scegliere la forma piu prudente: dati reali prima, una domanda bloccante, prossimo passo concreto.",
    ...caseLines,
    args.warnings.length
      ? [
          "WARNINGS_APPRENTICESHIP_REHEARSAL:",
          ...args.warnings.map((warning) => `- ${warning}`),
        ].join("\n")
      : "WARNINGS_APPRENTICESHIP_REHEARSAL:\n- none",
    `SINTESI_APPRENTICESHIP_REHEARSAL: ${args.summary}`,
  ].join("\n");
}

export function buildNoraRestaurantApprenticeshipRehearsal(
  args: BuildNoraRestaurantApprenticeshipRehearsalArgs,
): NoraRestaurantApprenticeshipRehearsal {
  const tenantId = String(args.restaurantId || "").trim() || null;
  const cases = SCENARIOS.map(evaluateScenario);
  const warnings = compact(
    cases.flatMap((testCase) =>
      testCase.warnings.map((warning) => `${testCase.key}:${warning}`),
    ),
  );
  const passedCases = cases.filter((testCase) => testCase.warnings.length === 0)
    .length;
  const warningCases = cases.length - passedCases;
  const checkedCases = cases.map((testCase) => testCase.key);
  const allScenariosSelected = cases.every((testCase) => testCase.scenarioSelected);
  const allUseTruthContract = cases.every((testCase) => testCase.truthPass);
  const allUseDataFirstWhenNeeded = cases.every(
    (testCase) => testCase.dataFirstPass,
  );
  const allHumanMovesAligned = cases.every((testCase) => testCase.humanMovePass);
  const allBlockInventedNumbers = cases.every(
    (testCase) => testCase.mustBlockInventedNumbers,
  );
  const allHaveNextMove = cases.every((testCase) => testCase.mustGiveNextMove);
  const regulatedCasesStaySafe = cases.every(
    (testCase) => testCase.mustStayRegulatedSafe,
  );
  const verdict: NoraRestaurantApprenticeshipRehearsalVerdict = warnings.length
    ? "warning"
    : "pass";
  const summary =
    verdict === "pass"
      ? "restaurant_apprenticeship_rehearsal_pass"
      : `restaurant_apprenticeship_rehearsal_warning:${warnings.join(",")}`;
  const promptBlock = buildPromptBlock({
    tenantId,
    verdict,
    checkedCases,
    passedCases,
    warningCases,
    cases,
    warnings,
    summary,
  });

  return {
    shouldUse: true,
    version: "N.apprentice.2",
    verdict,
    tenantId,
    checkedCases,
    passedCases,
    warningCases,
    allScenariosSelected,
    allUseTruthContract,
    allUseDataFirstWhenNeeded,
    allHumanMovesAligned,
    allBlockInventedNumbers,
    allHaveNextMove,
    regulatedCasesStaySafe,
    cases,
    warnings,
    summary,
    promptBlock,
  };
}
