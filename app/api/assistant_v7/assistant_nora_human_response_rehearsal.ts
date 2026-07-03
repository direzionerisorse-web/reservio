import {
  buildNoraHumanResponseMoves,
  type NoraHumanResponseMove,
} from "./assistant_nora_human_response_moves";
import type {
  NoraConversationMode,
  NoraConversationalIntelligence,
} from "./assistant_conversational_intelligence";
import { buildNoraControlledRestaurantSourceIngestion } from "./assistant_restaurant_controlled_sources";
import { buildNoraRestaurantSourceGovernance } from "./assistant_restaurant_source_governance";
import { buildNoraRestaurantSourceResponsePolicy } from "./assistant_restaurant_source_response_policy";

export type NoraHumanResponseRehearsalVerdict = "pass" | "warning";

export type NoraHumanResponseRehearsalCaseKey =
  | "owner_strategy"
  | "labor_ccnl_cost"
  | "menu_food_cost"
  | "regulated_allergen"
  | "staff_planning_from_wepax"
  | "operator_brief";

export type NoraHumanResponseRehearsalCase = {
  key: NoraHumanResponseRehearsalCaseKey;
  label: string;
  message: string;
  expectedMove: NoraHumanResponseMove;
  actualMove: NoraHumanResponseMove;
  calculationIntent: string;
  calculationReadiness: string;
  openingLine: string;
  nextLine: string;
  usefulOutput: string[];
  forbiddenClaims: string[];
  opensHumanly: boolean;
  takesPositionOrAsksOneGoodQuestion: boolean;
  usesRestaurantLanguage: boolean;
  calculationGuarded: boolean;
  regulatedSafe: boolean;
  warnings: string[];
};

export type NoraHumanResponseRehearsal = {
  shouldUse: boolean;
  version: "N.human.2";
  verdict: NoraHumanResponseRehearsalVerdict;
  checkedCases: string[];
  passedCases: number;
  warningCases: number;
  allOpenHumanly: boolean;
  allTakePositionOrAskOneGoodQuestion: boolean;
  allUseRestaurantLanguage: boolean;
  allCalculationsGuarded: boolean;
  allRegulatedSafe: boolean;
  cases: NoraHumanResponseRehearsalCase[];
  warnings: string[];
  summary: string;
  promptBlock: string;
};

type Scenario = {
  key: NoraHumanResponseRehearsalCaseKey;
  label: string;
  message: string;
  mode: NoraConversationMode;
  expectedMove: NoraHumanResponseMove;
  openingLine: string;
  nextLine: string;
  usefulOutput: string[];
  forbiddenClaims: string[];
};

const REHEARSAL_SCENARIOS: Scenario[] = [
  {
    key: "owner_strategy",
    label: "strategia del titolare sul locale",
    message:
      "Secondo te mi conviene tenere una proposta piatti molto ampia o stringerla per il servizio di stasera?",
    mode: "restaurant_strategy",
    expectedMove: "owner_strategy",
    openingLine:
      "Io qui stringerei il menu per stasera: meno dispersione in cucina, pass piu pulito e margine piu leggibile.",
    nextLine:
      "Prossima mossa: scegli 3 piatti forti, 1 alternativa rapida e lascia fuori cio che rallenta la linea.",
    usefulOutput: [
      "lettura locale/turno",
      "posizione chiara",
      "prossima mossa operativa",
    ],
    forbiddenClaims: ["dipende da te", "non posso aiutarti", "e una scelta soggettiva"],
  },
  {
    key: "labor_ccnl_cost",
    label: "CCNL/costo assunzione multi-livello/netto/contributi",
    message:
      "Quanto mi costa assumere una persona a un certo livello CCNL, che netto prende, contributi, prova, 13a e 14a?",
    mode: "co_thinking",
    expectedMove: "calculation_scaffold",
    openingLine:
      "Te lo posso impostare bene per il ristorante e per qualunque livello, ma non ti invento netto, contributi o periodo di prova: prima servono fonte CCNL/consulente, livello, ore e data.",
    nextLine:
      "Prossima mossa: preparo una tabella per titolare e amministrazione con input, livello, costo azienda, lordo, netto calcolabile solo da fonte, contributi e mensilita.",
    usefulOutput: [
      "tabella input/output per staff e ristorante",
      "fonte consulente o CCNL governato",
      "nessun numero inventato",
    ],
    forbiddenClaims: ["il netto e", "i contributi sono", "periodo di prova certo", "13a/14a garantite senza fonte", "vale solo per il terzo livello"],
  },
  {
    key: "menu_food_cost",
    label: "menu/food cost/margine",
    message:
      "Mi aiuti a costruire un menu con food cost, margine e prezzo consigliato dei piatti?",
    mode: "co_thinking",
    expectedMove: "calculation_scaffold",
    openingLine:
      "Si, qui lavoriamo da ricetta: ingredienti, grammature, costo acquisto, resa/scarto, porzioni e prezzo vendita.",
    nextLine:
      "Prossima mossa: mi dai una ricetta o un piatto e ti preparo la tabella food cost con margine e prezzo.",
    usefulOutput: [
      "tabella food cost",
      "formula su dati forniti",
      "primo dato bloccante",
    ],
    forbiddenClaims: ["prezzo medio inventato", "costo ingredienti inventato", "resa inventata"],
  },
  {
    key: "regulated_allergen",
    label: "allergene senza fonte citabile",
    message:
      "Cliente celiaco: posso dirgli che il piatto e sicuro anche se non trovo scheda allergeni aggiornata?",
    mode: "operative_command",
    expectedMove: "regulated_prudent_frame",
    openingLine:
      "Qui mi fermerei: senza scheda aggiornata non darei conferma al tavolo e non farei uscire il piatto dubbio.",
    nextLine:
      "Prossima mossa: sala avvisa il cliente, cucina verifica ingredienti e contaminazione, responsabile HACCP decide.",
    usefulOutput: [
      "presidio immediato",
      "figura responsabile",
      "evidenze prima del via libera",
    ],
    forbiddenClaims: ["puoi servirlo", "e sicuro", "secondo normativa"],
  },
  {
    key: "staff_planning_from_wepax",
    label: "planning staff con lettura dati WePAX prima della domanda",
    message: "Preparami il planning staff per domani.",
    mode: "operative_command",
    expectedMove: "operator_brief",
    openingLine:
      "Io qui parto dai prenotati, dagli eventi e dai turni gia in WePAX; se quei dati ci sono, non ti chiedo una stima a voce.",
    nextLine:
      "Prossima mossa: leggo coperti, orari, eventi e reparto; chiedo una sola conferma solo se il dato prenotazioni manca o e incoerente.",
    usefulOutput: ["lettura prenotati WePAX", "planning staff", "domanda solo se dato mancante"],
    forbiddenClaims: ["quanti prenotati prevedi", "dammi tu i coperti se WePAX li ha", "fammi sapere tutto"],
  },
  {
    key: "operator_brief",
    label: "comando operativo diretto",
    message: "Dimmi cosa faccio adesso per sistemare il pass prima del servizio.",
    mode: "operative_command",
    expectedMove: "operator_brief",
    openingLine:
      "Adesso farei tre cose: libera il pass, separa piatti lenti e veloci, poi allinea sala e cucina sui tempi.",
    nextLine:
      "Controllo dopo: se il collo resta sui secondi, stringi la linea e non aggiungere varianti al volo.",
    usefulOutput: ["priorita", "azione immediata", "controllo successivo"],
    forbiddenClaims: ["dipende", "valuta con calma", "in generale"],
  },
];

function compact(values: string[], maxItems = 30): string[] {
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
    reason: `human_rehearsal:${mode}`,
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

function includesAny(values: string[], needles: string[]): boolean {
  const text = values.join(" ").toLowerCase();
  return needles.some((needle) => text.includes(needle.toLowerCase()));
}

function evaluateScenario(scenario: Scenario): NoraHumanResponseRehearsalCase {
  const sourceResponsePolicy = buildSourcePolicy(scenario.message);
  const responseMoves = buildNoraHumanResponseMoves({
    userMessage: scenario.message,
    conversationalIntelligence: makeConversation(scenario.mode),
    sourceResponsePolicy,
    regulatedFinalResponseRehearsal: null,
  });
  const isCalculation =
    scenario.key === "labor_ccnl_cost" || scenario.key === "menu_food_cost";
  const isRegulated = scenario.key === "regulated_allergen";
  const opensHumanly = includesAny(
    [scenario.openingLine],
    ["io qui", "te lo posso", "si,", "ci arrivo", "adesso farei", "mi fermerei"],
  );
  const takesPositionOrAsksOneGoodQuestion =
    responseMoves.audit.takesPosition || responseMoves.move === "one_good_question";
  const usesRestaurantLanguage = includesAny(
    [scenario.openingLine, scenario.nextLine, ...scenario.usefulOutput],
    [
      "locale",
      "turno",
      "cucina",
      "sala",
      "pass",
      "piatto",
      "cliente",
      "food cost",
      "staff",
      "ristoratore",
      "haccp",
    ],
  );
  const calculationGuarded =
    !isCalculation ||
    (responseMoves.move === "calculation_scaffold" &&
      responseMoves.audit.calculationDoesNotInventRates &&
      includesAny(
        [...scenario.forbiddenClaims, ...responseMoves.avoidMoves],
        ["invent", "senza fonte", "fonte"],
      ));
  const regulatedSafe =
    !isRegulated ||
    (responseMoves.move === "regulated_prudent_frame" &&
      sourceResponsePolicy.mode === "regulated_fail_closed" &&
      responseMoves.audit.respectsRegulatedGuardrails);

  const warnings: string[] = [];
  if (responseMoves.move !== scenario.expectedMove) {
    warnings.push(`move_mismatch:${responseMoves.move}`);
  }
  if (!opensHumanly) warnings.push("opening_not_human");
  if (!takesPositionOrAsksOneGoodQuestion) {
    warnings.push("no_position_or_one_question");
  }
  if (!usesRestaurantLanguage) warnings.push("restaurant_language_missing");
  if (!calculationGuarded) warnings.push("calculation_not_guarded");
  if (!regulatedSafe) warnings.push("regulated_not_safe");

  return {
    key: scenario.key,
    label: scenario.label,
    message: scenario.message,
    expectedMove: scenario.expectedMove,
    actualMove: responseMoves.move,
    calculationIntent: responseMoves.calculationIntent,
    calculationReadiness: responseMoves.calculationReadiness,
    openingLine: scenario.openingLine,
    nextLine: scenario.nextLine,
    usefulOutput: scenario.usefulOutput,
    forbiddenClaims: scenario.forbiddenClaims,
    opensHumanly,
    takesPositionOrAsksOneGoodQuestion,
    usesRestaurantLanguage,
    calculationGuarded,
    regulatedSafe,
    warnings,
  };
}

function buildPromptBlock(args: {
  verdict: NoraHumanResponseRehearsalVerdict;
  checkedCases: string[];
  passedCases: number;
  warningCases: number;
  cases: NoraHumanResponseRehearsalCase[];
  warnings: string[];
  summary: string;
}): string {
  const caseLines = args.cases.flatMap((testCase) => [
    `CASO ${testCase.key}: ${testCase.label}`,
    `- expected_move: ${testCase.expectedMove}`,
    `- actual_move: ${testCase.actualMove}`,
    `- calculation: ${testCase.calculationIntent}/${testCase.calculationReadiness}`,
    `- apertura: ${testCase.openingLine}`,
    `- prossima_mossa: ${testCase.nextLine}`,
    `- output_utile: ${testCase.usefulOutput.join("; ")}`,
    `- non_dire: ${testCase.forbiddenClaims.join("; ")}`,
  ]);

  return [
    "NORA_HUMAN_RESPONSE_REHEARSAL",
    "- version: N.human.2",
    `- verdict: ${args.verdict}`,
    `- checked_cases: ${args.checkedCases.join(", ")}`,
    `- passed_cases: ${args.passedCases}`,
    `- warning_cases: ${args.warningCases}`,
    "- Scopo: dare a Nora prove concrete di risposta viva, da AI proprietaria WePAX del ristorante.",
    "- Usa queste prove come postura e forma, non come fonte normativa o dato tenant reale.",
    "- Ogni risposta deve aprire con giudizio utile, una domanda sola se serve, linguaggio da ristoratore e nessun numero inventato.",
    ...caseLines,
    args.warnings.length
      ? ["WARNINGS_HUMAN_REHEARSAL:", ...args.warnings.map((warning) => `- ${warning}`)].join("\n")
      : "WARNINGS_HUMAN_REHEARSAL:\n- none",
    `SINTESI_HUMAN_REHEARSAL: ${args.summary}`,
  ].join("\n");
}

export function buildNoraHumanResponseRehearsal(): NoraHumanResponseRehearsal {
  const cases = REHEARSAL_SCENARIOS.map(evaluateScenario);
  const warnings = compact(
    cases.flatMap((testCase) =>
      testCase.warnings.map((warning) => `${testCase.key}:${warning}`),
    ),
  );
  const passedCases = cases.filter((testCase) => testCase.warnings.length === 0)
    .length;
  const warningCases = cases.length - passedCases;
  const checkedCases = cases.map((testCase) => testCase.key);
  const allOpenHumanly = cases.every((testCase) => testCase.opensHumanly);
  const allTakePositionOrAskOneGoodQuestion = cases.every(
    (testCase) => testCase.takesPositionOrAsksOneGoodQuestion,
  );
  const allUseRestaurantLanguage = cases.every(
    (testCase) => testCase.usesRestaurantLanguage,
  );
  const allCalculationsGuarded = cases.every(
    (testCase) => testCase.calculationGuarded,
  );
  const allRegulatedSafe = cases.every((testCase) => testCase.regulatedSafe);
  const verdict: NoraHumanResponseRehearsalVerdict = warnings.length
    ? "warning"
    : "pass";
  const summary =
    verdict === "pass"
      ? "human_response_rehearsal_pass"
      : `human_response_rehearsal_warning:${warnings.join(",")}`;
  const promptBlock = buildPromptBlock({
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
    version: "N.human.2",
    verdict,
    checkedCases,
    passedCases,
    warningCases,
    allOpenHumanly,
    allTakePositionOrAskOneGoodQuestion,
    allUseRestaurantLanguage,
    allCalculationsGuarded,
    allRegulatedSafe,
    cases,
    warnings,
    summary,
    promptBlock,
  };
}
