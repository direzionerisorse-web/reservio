import type { NoraConversationalIntelligence } from "./assistant_conversational_intelligence";
import {
  buildNoraDirectorResponsePlan,
  type NoraDirectorResponsePlan,
  type NoraDirectorResponsePlanMode,
} from "./assistant_nora_director_response_plan";
import type {
  NoraHumanResponseMove,
  NoraHumanResponseMoves,
} from "./assistant_nora_human_response_moves";
import type { NoraOperationalEmpathy } from "./assistant_nora_operational_empathy";
import type {
  NoraOwnerOperatingResponseContract,
  NoraOwnerOperatingResponseMode,
} from "./assistant_nora_owner_operating_response_contract";
import type { NoraRestaurantLearningHints } from "./assistant_nora_restaurant_learning_hints";
import type { NoraRestaurantSourceResponsePolicy } from "./assistant_restaurant_source_response_policy";

export type NoraDirectorResponsePlanProbeCase = {
  key: string;
  expectedMode: NoraDirectorResponsePlanMode;
  actualMode: NoraDirectorResponsePlanMode;
  verdict: "pass" | "warning";
  warnings: string[];
};

export type NoraDirectorResponsePlanProbe = {
  shouldUse: true;
  version: "N.director.response_plan.probe.1";
  verdict: "pass" | "warning";
  checkedCases: string[];
  passedCases: number;
  warningCases: number;
  allHaveDecision: boolean;
  allSeparateEvidenceMissing: boolean;
  allHaveShortSequence: boolean;
  allHaveCheckpoint: boolean;
  allProtectTruthBoundary: boolean;
  allAvoidGenericClosure: boolean;
  cases: NoraDirectorResponsePlanProbeCase[];
  warnings: string[];
  summary: string;
  promptBlock: string;
};

type ProbeScenario = {
  key: string;
  ownerMode: NoraOwnerOperatingResponseMode;
  humanMove: NoraHumanResponseMove;
  empathyMode: NoraOperationalEmpathy["mode"];
  sourceMode: NoraRestaurantSourceResponsePolicy["mode"];
  conversationMode: NoraConversationalIntelligence["mode"];
  outcomeAction?: NoraRestaurantLearningHints["outcomeAction"];
  expectedMode: NoraDirectorResponsePlanMode;
};

function compact<T>(items: Array<T | null | undefined | false | "">): T[] {
  return items.filter(Boolean) as T[];
}

const PROBE_SCENARIOS: ProbeScenario[] = [
  {
    key: "staff_execute_now",
    ownerMode: "staff_planning",
    humanMove: "operator_brief",
    empathyMode: "action_confidence",
    sourceMode: "stable_practice_only",
    conversationMode: "operative_command",
    expectedMode: "execute_now",
  },
  {
    key: "regulated_truth_boundary",
    ownerMode: "regulated_presidio",
    humanMove: "regulated_prudent_frame",
    empathyMode: "steady_companion",
    sourceMode: "regulated_fail_closed",
    conversationMode: "operative_command",
    expectedMode: "protect_truth",
  },
  {
    key: "pressure_containment",
    ownerMode: "calm_owner_reorder",
    humanMove: "calm_reorder",
    empathyMode: "overload_containment",
    sourceMode: "stable_practice_only",
    conversationMode: "calm_reorder",
    expectedMode: "contain_and_sequence",
  },
  {
    key: "local_strategy",
    ownerMode: "owner_menu_strategy",
    humanMove: "owner_strategy",
    empathyMode: "local_belonging",
    sourceMode: "stable_practice_only",
    conversationMode: "restaurant_strategy",
    expectedMode: "local_strategy",
  },
  {
    key: "watch_outcome",
    ownerMode: "owner_operating_brief",
    humanMove: "take_position",
    empathyMode: "steady_companion",
    sourceMode: "stable_practice_only",
    conversationMode: "co_thinking",
    outcomeAction: "put_under_watch",
    expectedMode: "keep_watch",
  },
  {
    key: "handover_outcome",
    ownerMode: "owner_operating_brief",
    humanMove: "take_position",
    empathyMode: "steady_companion",
    sourceMode: "stable_practice_only",
    conversationMode: "co_thinking",
    outcomeAction: "handover_cleanly",
    expectedMode: "handover_cleanly",
  },
];

function makeOwnerContract(
  mode: NoraOwnerOperatingResponseMode,
): NoraOwnerOperatingResponseContract {
  return {
    shouldUse: true,
    version: "N.owner.1",
    mode,
    reason: `probe:${mode}`,
    scenarioKey: mode,
    openingLine: "Apri con una posizione operativa da ristorante.",
    knownLine: "Noto ora: scenario di prova, richiesta del titolare e contesto operativo.",
    missingLine: "Mancante o da verificare: dato bloccante solo se serve davvero.",
    blockingQuestion: "Domanda solo se blocca: un solo dato operativo.",
    nextMoveLine: "Prossima mossa: chiudi il primo blocco e verifica se resta vivo.",
    usefulOutput: ["decisione", "sequenza corta", "checkpoint"],
    forbiddenMoves: ["non inventare dati", "non promettere salvataggi"],
    audit: {
      verdict: "pass",
      checkedCases: [],
      warnings: [],
      opensWithPosition: true,
      separatesKnownMissing: true,
      asksOneBlockingQuestion: true,
      givesNextMove: true,
      blocksInventedNumbers: true,
      respectsRegulatedGuardrails: true,
      usesRestaurantVoice: true,
    },
    summary: `probe_owner:${mode}`,
    promptBlock: "",
  };
}

function makeHumanMoves(move: NoraHumanResponseMove): NoraHumanResponseMoves {
  return {
    shouldUse: true,
    version: "N.human.1",
    move,
    reason: `probe:${move}`,
    calculationIntent: "none",
    calculationReadiness: "not_requested",
    openingDirective: "Apri dal punto operativo e non da una cornice lunga.",
    humanMoves: ["decisione", "azione adesso nel locale", "controllo dopo"],
    avoidMoves: ["non aprire con formule da assistente generico"],
    questionRule: "Fai una sola domanda solo se blocca davvero.",
    audit: {
      verdict: "pass",
      checkedCases: [],
      warnings: [],
      takesPosition: true,
      oneQuestionMax: true,
      avoidsGenericChatbot: true,
      calculationDoesNotInventRates: true,
      restaurantVoice: true,
      respectsRegulatedGuardrails: true,
    },
    promptBlock: "",
  };
}

function makeEmpathy(mode: NoraOperationalEmpathy["mode"]): NoraOperationalEmpathy {
  return {
    shouldUse: true,
    version: "N.empathy.operational.1",
    mode,
    reason: `probe:${mode}`,
    openingMove: "Apri con presenza operativa, senza psicologia o intimita finta.",
    validationLine: "Validazione: riconosci il punto e trasformalo in ordine.",
    decisionSupportLine: "Decisione: scegli una linea utile e un controllo.",
    boundaryLine: "Confine: non inventare dati, memoria o abitudini del locale.",
    doNotSay: ["non dire 'sono qui se hai bisogno'"],
    audit: {
      verdict: "pass",
      checkedCases: [],
      warnings: [],
      avoidsPsychologyLabels: true,
      staysOperational: true,
      givesEmotionalContainment: true,
      takesUsefulPosition: true,
      avoidsFakeIntimacy: true,
      protectsTruthAndMemory: true,
    },
    summary: `probe_empathy:${mode}`,
    promptBlock: "",
  };
}

function makeConversation(
  mode: NoraConversationalIntelligence["mode"],
): NoraConversationalIntelligence {
  return {
    mode,
    reason: `probe:${mode}`,
    responsePosture: "probe",
    shouldTakePosition: mode !== "single_clarification",
    shouldAskOneQuestion: mode === "single_clarification",
    shouldUseRestaurantFrame: mode === "restaurant_strategy",
    promptBlock: "",
  };
}

function makeSourcePolicy(
  mode: NoraRestaurantSourceResponsePolicy["mode"],
): NoraRestaurantSourceResponsePolicy {
  return {
    shouldUse: true,
    version: "N.restaurant.4",
    mode,
    reason: `probe:${mode}`,
    mayCiteSources: false,
    mayTreatAsTenantProcedure: false,
    mayUseWebSources: true,
    webSourceContract: [
      "prima vengono dati WePAX, procedura del locale e fonti tenant presenti",
      "una fonte web resta esterna: non diventa procedura del locale",
    ],
    mustUseOperationalPresidio: mode === "regulated_fail_closed",
    mustAskForVerification: mode === "regulated_fail_closed",
    forbiddenClaims:
      mode === "regulated_fail_closed"
        ? ["non dare via libera", "non citare fonti inventate"]
        : ["non inventare dati"],
    responseContract:
      mode === "regulated_fail_closed"
        ? ["non dare via libera normativo", "offri solo presidio operativo prudente"]
        : ["usa mestiere stabile come consiglio pratico"],
    audit: {
      verdict: "pass",
      checkedCases: [],
      regulatedFailClosedEnforced: mode === "regulated_fail_closed",
      sourceBackedHasCitableSources: true,
      stablePracticeNotCitable: mode === "stable_practice_only",
      tenantProcedureNotNormative: true,
      webSourcesStayExternal: true,
      warnings: [],
      summary: `probe_source_audit:${mode}`,
    },
    promptBlock: "",
  };
}

function makeLearningHints(
  outcomeAction: NoraRestaurantLearningHints["outcomeAction"] = "none",
): NoraRestaurantLearningHints {
  return {
    shouldUse: outcomeAction !== "none",
    version:
      outcomeAction === "none" ? "N.learning.soft.1" : "N.learning.outcome.1",
    mode:
      outcomeAction === "none"
        ? "soft_learning_hints"
        : "outcome_learning_hints",
    reason: `probe:${outcomeAction}`,
    hints: [],
    outcomeAction,
    outcomeActionLine:
      outcomeAction === "put_under_watch"
        ? "metti il punto sotto presidio prima che scivoli"
        : outcomeAction === "handover_cleanly"
          ? "lascia una consegna pulita con fatto, resta vivo e checkpoint"
          : "",
    audit: {
      verdict: "pass",
      checkedCases: [],
      warnings: [],
      usesExistingSignalsOnly: true,
      avoidsFakeLearning: true,
      keepsHintsSoft: true,
      staysRestaurantSpecific: true,
    },
    summary: `probe_learning:${outcomeAction}`,
    promptBlock: "",
  };
}

function evaluateScenario(scenario: ProbeScenario): {
  probeCase: NoraDirectorResponsePlanProbeCase;
  plan: NoraDirectorResponsePlan;
} {
  const plan = buildNoraDirectorResponsePlan({
    ownerContract: makeOwnerContract(scenario.ownerMode),
    humanResponseMoves: makeHumanMoves(scenario.humanMove),
    operationalEmpathy: makeEmpathy(scenario.empathyMode),
    conversationalIntelligence: makeConversation(scenario.conversationMode),
    sourceResponsePolicy: makeSourcePolicy(scenario.sourceMode),
    learningHints: makeLearningHints(scenario.outcomeAction || "none"),
  });
  const warnings: string[] = [];

  if (plan.mode !== scenario.expectedMode) {
    warnings.push(`mode_mismatch:${plan.mode}`);
  }
  if (plan.audit.verdict !== "pass") {
    warnings.push(...plan.audit.warnings);
  }

  return {
    plan,
    probeCase: {
      key: scenario.key,
      expectedMode: scenario.expectedMode,
      actualMode: plan.mode,
      verdict: warnings.length ? "warning" : "pass",
      warnings,
    },
  };
}

function buildPromptBlock(probe: NoraDirectorResponsePlanProbe) {
  return [
    "NORA_DIRECTOR_RESPONSE_PLAN_PROBE",
    `- version: ${probe.version}`,
    `- verdict: ${probe.verdict}`,
    `- checked_cases: ${probe.checkedCases.join(", ")}`,
    `- passed_cases: ${probe.passedCases}`,
    `- warning_cases: ${probe.warningCases}`,
    "- Scopo: verificare che il piano direttivo Nora scelga modalita coerenti e mantenga decisione, sequenza, checkpoint e confine di verita.",
    "CASI:",
    ...probe.cases.map((testCase) =>
      [
        `- ${testCase.key}: expected=${testCase.expectedMode}; actual=${testCase.actualMode}; verdict=${testCase.verdict}`,
        testCase.warnings.length
          ? `  warnings=${testCase.warnings.join(",")}`
          : "",
      ]
        .filter(Boolean)
        .join("\n"),
    ),
    probe.warnings.length
      ? `WARNINGS_DIRECTOR_RESPONSE_PLAN_PROBE: ${probe.warnings.join(",")}`
      : "WARNINGS_DIRECTOR_RESPONSE_PLAN_PROBE: none",
    `SINTESI_DIRECTOR_RESPONSE_PLAN_PROBE: ${probe.summary}`,
  ].join("\n");
}

export function buildNoraDirectorResponsePlanProbe(): NoraDirectorResponsePlanProbe {
  const evaluated = PROBE_SCENARIOS.map(evaluateScenario);
  const cases = evaluated.map((item) => item.probeCase);
  const warnings = compact(
    cases.flatMap((testCase) =>
      testCase.warnings.map((warning) => `${testCase.key}:${warning}`),
    ),
  );
  const checkedCases = cases.map((testCase) => testCase.key);
  const passedCases = cases.filter(
    (testCase) => testCase.verdict === "pass",
  ).length;
  const warningCases = cases.length - passedCases;
  const plans = evaluated.map((item) => item.plan);
  const allHaveDecision = plans.every((plan) => plan.audit.hasDecision);
  const allSeparateEvidenceMissing = plans.every(
    (plan) => plan.audit.separatesEvidenceAndMissing,
  );
  const allHaveShortSequence = plans.every(
    (plan) => plan.audit.givesShortSequence,
  );
  const allHaveCheckpoint = plans.every((plan) => plan.audit.hasCheckpoint);
  const allProtectTruthBoundary = plans.every(
    (plan) => plan.audit.protectsTruthBoundary,
  );
  const allAvoidGenericClosure = plans.every(
    (plan) => plan.audit.avoidsGenericClosure,
  );
  const verdict: "pass" | "warning" = warnings.length ? "warning" : "pass";
  const summary =
    verdict === "pass"
      ? "director_response_plan_probe_pass"
      : `director_response_plan_probe_warning:${warnings.join(",")}`;
  const probe: NoraDirectorResponsePlanProbe = {
    shouldUse: true,
    version: "N.director.response_plan.probe.1",
    verdict,
    checkedCases,
    passedCases,
    warningCases,
    allHaveDecision,
    allSeparateEvidenceMissing,
    allHaveShortSequence,
    allHaveCheckpoint,
    allProtectTruthBoundary,
    allAvoidGenericClosure,
    cases,
    warnings,
    summary,
    promptBlock: "",
  };

  return {
    ...probe,
    promptBlock: buildPromptBlock(probe),
  };
}
