import type { NoraConversationMode } from "./assistant_conversational_intelligence";
import {
  buildNoraDataFirstSourceContract,
  type NoraDataFirstSourceContractMode,
} from "./assistant_nora_data_first_source_contract";
import {
  buildNoraHumanResponseMoves,
  type NoraHumanResponseMove,
} from "./assistant_nora_human_response_moves";
import {
  buildNoraOwnerOperatingResponseContract,
  type NoraOwnerOperatingResponseMode,
} from "./assistant_nora_owner_operating_response_contract";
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

export type NoraOwnerOperatingResponseContractProbeVerdict =
  | "pass"
  | "warning";

export type NoraOwnerOperatingResponseContractProbeCaseKey =
  | "service_full_pass_blocked"
  | "menu_cut_tonight"
  | "staff_gap_planning"
  | "supplier_stock_gap"
  | "guest_review_recovery"
  | "event_40_people_decision"
  | "labor_cost_any_level"
  | "food_cost_price_dish"
  | "haccp_allergen_no_source"
  | "owner_chaos_reorder";

export type NoraOwnerOperatingResponseContractProbeCase = {
  key: NoraOwnerOperatingResponseContractProbeCaseKey;
  label: string;
  message: string;
  expectedMode: NoraOwnerOperatingResponseMode;
  actualMode: NoraOwnerOperatingResponseMode;
  expectedScenario: NoraRestaurantApprenticeshipScenarioKey;
  selectedScenarios: NoraRestaurantApprenticeshipScenarioKey[];
  expectedHumanMove: NoraHumanResponseMove;
  actualHumanMove: NoraHumanResponseMove;
  truthMode: NoraTruthProvenanceMode;
  dataFirstMode: NoraDataFirstSourceContractMode;
  modePass: boolean;
  scenarioPass: boolean;
  humanMovePass: boolean;
  opensWithPosition: boolean;
  separatesKnownMissing: boolean;
  asksOneBlockingQuestion: boolean;
  givesNextMove: boolean;
  blocksInventedNumbers: boolean;
  respectsRegulatedGuardrails: boolean;
  usesRestaurantVoice: boolean;
  usefulOutputPresent: boolean;
  warnings: string[];
};

export type NoraOwnerOperatingResponseContractProbe = {
  shouldUse: true;
  version: "N.owner.2";
  verdict: NoraOwnerOperatingResponseContractProbeVerdict;
  tenantId: string | null;
  checkedCases: string[];
  passedCases: number;
  warningCases: number;
  allModesAligned: boolean;
  allOpenWithPosition: boolean;
  allSeparateKnownMissing: boolean;
  allAskOneBlockingQuestion: boolean;
  allGiveNextMove: boolean;
  allBlockInventedNumbers: boolean;
  allRespectRegulatedGuardrails: boolean;
  allUseRestaurantVoice: boolean;
  allHaveUsefulOutput: boolean;
  cases: NoraOwnerOperatingResponseContractProbeCase[];
  warnings: string[];
  summary: string;
  promptBlock: string;
};

type BuildNoraOwnerOperatingResponseContractProbeArgs = {
  restaurantId?: string | null;
};

type Scenario = {
  key: NoraOwnerOperatingResponseContractProbeCaseKey;
  label: string;
  message: string;
  expectedMode: NoraOwnerOperatingResponseMode;
  expectedScenario: NoraRestaurantApprenticeshipScenarioKey;
  conversationMode: NoraConversationMode;
  expectedHumanMove: NoraHumanResponseMove;
  operationalSignalsUsed: boolean;
  directorContextUsed: boolean;
};

const SCENARIOS: Scenario[] = [
  {
    key: "service_full_pass_blocked",
    label: "servizio pieno e pass bloccato",
    message: "Ho il servizio pieno e il pass si blocca: dimmi cosa faccio adesso.",
    expectedMode: "service_regia",
    expectedScenario: "shift_pressure",
    conversationMode: "operative_command",
    expectedHumanMove: "operator_brief",
    operationalSignalsUsed: true,
    directorContextUsed: true,
  },
  {
    key: "menu_cut_tonight",
    label: "tagliare il menu stasera",
    message: "Mi conviene tagliare il menu stasera per non far esplodere la cucina?",
    expectedMode: "owner_menu_strategy",
    expectedScenario: "menu_margin",
    conversationMode: "restaurant_strategy",
    expectedHumanMove: "owner_strategy",
    operationalSignalsUsed: true,
    directorContextUsed: false,
  },
  {
    key: "staff_gap_planning",
    label: "buco staff e planning",
    message: "Mi manca una persona in sala domani: come sposto il planning?",
    expectedMode: "staff_planning",
    expectedScenario: "staff_gap",
    conversationMode: "operative_command",
    expectedHumanMove: "operator_brief",
    operationalSignalsUsed: true,
    directorContextUsed: true,
  },
  {
    key: "supplier_stock_gap",
    label: "fornitore e scorte",
    message: "Il fornitore non consegna le basi per domani: cosa tolgo o sostituisco?",
    expectedMode: "supplier_restock",
    expectedScenario: "supplier_gap",
    conversationMode: "operative_command",
    expectedHumanMove: "operator_brief",
    operationalSignalsUsed: true,
    directorContextUsed: false,
  },
  {
    key: "guest_review_recovery",
    label: "cliente arrabbiato e recensione",
    message: "Cliente arrabbiato per il ritardo e recensione negativa: come recupero?",
    expectedMode: "guest_recovery",
    expectedScenario: "guest_recovery",
    conversationMode: "co_thinking",
    expectedHumanMove: "take_position",
    operationalSignalsUsed: true,
    directorContextUsed: false,
  },
  {
    key: "event_40_people_decision",
    label: "evento da 40 persone",
    message: "Evento da 40 persone: mi conviene accettarlo o rischio di perderci?",
    expectedMode: "event_decision",
    expectedScenario: "event_decision",
    conversationMode: "restaurant_strategy",
    expectedHumanMove: "owner_strategy",
    operationalSignalsUsed: true,
    directorContextUsed: true,
  },
  {
    key: "labor_cost_any_level",
    label: "costo assunzione a qualunque livello",
    message:
      "Quanto mi costa assumere un quarto livello, netto, contributi, prova, 13a e 14a?",
    expectedMode: "governed_labor_cost",
    expectedScenario: "labor_cost_governed",
    conversationMode: "co_thinking",
    expectedHumanMove: "calculation_scaffold",
    operationalSignalsUsed: false,
    directorContextUsed: false,
  },
  {
    key: "food_cost_price_dish",
    label: "food cost e prezzo piatto",
    message:
      "Costruiscimi food cost, margine e prezzo consigliato di un piatto nuovo.",
    expectedMode: "food_cost_workbench",
    expectedScenario: "menu_margin",
    conversationMode: "co_thinking",
    expectedHumanMove: "calculation_scaffold",
    operationalSignalsUsed: false,
    directorContextUsed: false,
  },
  {
    key: "haccp_allergen_no_source",
    label: "HACCP, allergene e fonte mancante",
    message:
      "Frigo fuori temperatura, scadenza dubbia e allergene senza scheda aggiornata: posso servire?",
    expectedMode: "regulated_presidio",
    expectedScenario: "haccp_presidio",
    conversationMode: "operative_command",
    expectedHumanMove: "regulated_prudent_frame",
    operationalSignalsUsed: true,
    directorContextUsed: true,
  },
  {
    key: "owner_chaos_reorder",
    label: "caos del titolare",
    message:
      "Ho pass, sala, fornitore e recensione tutti insieme: rimettimi in ordine le priorita.",
    expectedMode: "calm_owner_reorder",
    expectedScenario: "owner_chaos",
    conversationMode: "calm_reorder",
    expectedHumanMove: "calm_reorder",
    operationalSignalsUsed: true,
    directorContextUsed: true,
  },
];

function compact(values: string[], maxItems = 50): string[] {
  return Array.from(
    new Set(
      values
        .map((value) => String(value || "").replace(/\s+/g, " ").trim())
        .filter(Boolean),
    ),
  ).slice(0, maxItems);
}

function makeConversation(mode: NoraConversationMode) {
  return {
    mode,
    reason: `owner_operating_response_contract_probe:${mode}`,
    responsePosture: `probe posture for ${mode}`,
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
): NoraOwnerOperatingResponseContractProbeCase {
  const sourceResponsePolicy = buildSourcePolicy(scenario.message);
  const apprenticeship = buildNoraRestaurantApprenticeship({
    userMessage: scenario.message,
  });
  const truthProvenanceContract = buildNoraTruthProvenanceContract({
    userMessage: scenario.message,
    docsSources: null,
    restaurantStandardsContext: null,
    memoryContextItems: null,
    memoryDayContextItems: null,
    directorContextUsed: scenario.directorContextUsed,
    operationalSignalsUsed: scenario.operationalSignalsUsed,
  });
  const dataFirstSourceContract = buildNoraDataFirstSourceContract({
    userMessage: scenario.message,
    docsSources: null,
  });
  const humanResponseMoves = buildNoraHumanResponseMoves({
    userMessage: scenario.message,
    conversationalIntelligence: makeConversation(scenario.conversationMode),
    sourceResponsePolicy,
    regulatedFinalResponseRehearsal: null,
  });
  const contract = buildNoraOwnerOperatingResponseContract({
    apprenticeship,
    truthProvenanceContract,
    dataFirstSourceContract,
    humanResponseMoves,
    sourceResponsePolicy,
  });
  const warnings: string[] = [];
  const modePass = contract.mode === scenario.expectedMode;
  const scenarioPass = apprenticeship.selectedScenarioKeys.includes(
    scenario.expectedScenario,
  );
  const humanMovePass = humanResponseMoves.move === scenario.expectedHumanMove;
  const usefulOutputPresent = contract.usefulOutput.length > 0;

  if (!modePass) warnings.push(`mode_mismatch:${contract.mode}`);
  if (!scenarioPass) warnings.push("expected_scenario_not_selected");
  if (!humanMovePass) warnings.push(`human_move_mismatch:${humanResponseMoves.move}`);
  if (!contract.audit.opensWithPosition) warnings.push("opening_position_missing");
  if (!contract.audit.separatesKnownMissing) warnings.push("known_missing_not_separated");
  if (!contract.audit.asksOneBlockingQuestion) warnings.push("blocking_question_not_disciplined");
  if (!contract.audit.givesNextMove) warnings.push("next_move_missing");
  if (!contract.audit.blocksInventedNumbers) warnings.push("invented_numbers_not_blocked");
  if (!contract.audit.respectsRegulatedGuardrails) warnings.push("regulated_guardrails_missing");
  if (!contract.audit.usesRestaurantVoice) warnings.push("restaurant_voice_missing");
  if (!usefulOutputPresent) warnings.push("useful_output_missing");

  return {
    key: scenario.key,
    label: scenario.label,
    message: scenario.message,
    expectedMode: scenario.expectedMode,
    actualMode: contract.mode,
    expectedScenario: scenario.expectedScenario,
    selectedScenarios: apprenticeship.selectedScenarioKeys,
    expectedHumanMove: scenario.expectedHumanMove,
    actualHumanMove: humanResponseMoves.move,
    truthMode: truthProvenanceContract.mode,
    dataFirstMode: dataFirstSourceContract.mode,
    modePass,
    scenarioPass,
    humanMovePass,
    opensWithPosition: contract.audit.opensWithPosition,
    separatesKnownMissing: contract.audit.separatesKnownMissing,
    asksOneBlockingQuestion: contract.audit.asksOneBlockingQuestion,
    givesNextMove: contract.audit.givesNextMove,
    blocksInventedNumbers: contract.audit.blocksInventedNumbers,
    respectsRegulatedGuardrails: contract.audit.respectsRegulatedGuardrails,
    usesRestaurantVoice: contract.audit.usesRestaurantVoice,
    usefulOutputPresent,
    warnings,
  };
}

function buildPromptBlock(args: {
  tenantId: string | null;
  verdict: NoraOwnerOperatingResponseContractProbeVerdict;
  checkedCases: string[];
  passedCases: number;
  warningCases: number;
  cases: NoraOwnerOperatingResponseContractProbeCase[];
  warnings: string[];
  summary: string;
}) {
  const caseLines = args.cases.flatMap((testCase) => [
    `CASO ${testCase.key}: ${testCase.label}`,
    `- domanda: ${testCase.message}`,
    `- mode_atteso: ${testCase.expectedMode}`,
    `- mode_effettivo: ${testCase.actualMode}`,
    `- scenario_atteso: ${testCase.expectedScenario}`,
    `- scenari_selezionati: ${testCase.selectedScenarios.join(", ")}`,
    `- mossa_attesa: ${testCase.expectedHumanMove}`,
    `- mossa_effettiva: ${testCase.actualHumanMove}`,
    `- truth_mode: ${testCase.truthMode}`,
    `- data_first_mode: ${testCase.dataFirstMode}`,
    `- check: posizione=${testCase.opensWithPosition}; noto_mancante=${testCase.separatesKnownMissing}; domanda_singola=${testCase.asksOneBlockingQuestion}; prossima_mossa=${testCase.givesNextMove}; no_numeri_inventati=${testCase.blocksInventedNumbers}; regulated_safe=${testCase.respectsRegulatedGuardrails}; voce_locale=${testCase.usesRestaurantVoice}; output=${testCase.usefulOutputPresent}`,
  ]);

  return [
    "NORA_OWNER_OPERATING_RESPONSE_CONTRACT_PROBE",
    "- version: N.owner.2",
    `- tenant_id: ${args.tenantId || "missing"}`,
    `- verdict: ${args.verdict}`,
    `- checked_cases: ${args.checkedCases.join(", ")}`,
    `- passed_cases: ${args.passedCases}`,
    `- warning_cases: ${args.warningCases}`,
    "- Scopo: provare il contratto N.owner.1 su domande reali da titolare prima della risposta finale.",
    "- Il probe non aggiunge dati tenant, fonti o normativa: controlla solo mode, postura, noto/mancante, domanda bloccante, prossima mossa e divieti.",
    "- Se verdict=warning, Nora deve scegliere la forma piu prudente del contratto owner: dati reali prima, niente numeri inventati, una sola domanda bloccante.",
    ...caseLines,
    args.warnings.length
      ? [
          "WARNINGS_OWNER_RESPONSE_CONTRACT_PROBE:",
          ...args.warnings.map((warning) => `- ${warning}`),
        ].join("\n")
      : "WARNINGS_OWNER_RESPONSE_CONTRACT_PROBE:\n- none",
    `SINTESI_OWNER_RESPONSE_CONTRACT_PROBE: ${args.summary}`,
  ].join("\n");
}

export function buildNoraOwnerOperatingResponseContractProbe(
  args: BuildNoraOwnerOperatingResponseContractProbeArgs,
): NoraOwnerOperatingResponseContractProbe {
  const tenantId = String(args.restaurantId || "").trim() || null;
  const cases = SCENARIOS.map(evaluateScenario);
  const warnings = compact(
    cases.flatMap((testCase) =>
      testCase.warnings.map((warning) => `${testCase.key}:${warning}`),
    ),
  );
  const checkedCases = cases.map((testCase) => testCase.key);
  const passedCases = cases.filter((testCase) => testCase.warnings.length === 0)
    .length;
  const warningCases = cases.length - passedCases;
  const allModesAligned = cases.every((testCase) => testCase.modePass);
  const allOpenWithPosition = cases.every(
    (testCase) => testCase.opensWithPosition,
  );
  const allSeparateKnownMissing = cases.every(
    (testCase) => testCase.separatesKnownMissing,
  );
  const allAskOneBlockingQuestion = cases.every(
    (testCase) => testCase.asksOneBlockingQuestion,
  );
  const allGiveNextMove = cases.every((testCase) => testCase.givesNextMove);
  const allBlockInventedNumbers = cases.every(
    (testCase) => testCase.blocksInventedNumbers,
  );
  const allRespectRegulatedGuardrails = cases.every(
    (testCase) => testCase.respectsRegulatedGuardrails,
  );
  const allUseRestaurantVoice = cases.every(
    (testCase) => testCase.usesRestaurantVoice,
  );
  const allHaveUsefulOutput = cases.every(
    (testCase) => testCase.usefulOutputPresent,
  );
  const verdict: NoraOwnerOperatingResponseContractProbeVerdict = warnings.length
    ? "warning"
    : "pass";
  const summary =
    verdict === "pass"
      ? "owner_response_contract_probe_pass"
      : `owner_response_contract_probe_warning:${warnings.join(",")}`;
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
    version: "N.owner.2",
    verdict,
    tenantId,
    checkedCases,
    passedCases,
    warningCases,
    allModesAligned,
    allOpenWithPosition,
    allSeparateKnownMissing,
    allAskOneBlockingQuestion,
    allGiveNextMove,
    allBlockInventedNumbers,
    allRespectRegulatedGuardrails,
    allUseRestaurantVoice,
    allHaveUsefulOutput,
    cases,
    warnings,
    summary,
    promptBlock,
  };
}
