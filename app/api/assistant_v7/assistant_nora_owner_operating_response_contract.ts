import type { NoraDataFirstSourceContract } from "./assistant_nora_data_first_source_contract";
import type { NoraHumanResponseMoves } from "./assistant_nora_human_response_moves";
import type { NoraRestaurantLearningHints } from "./assistant_nora_restaurant_learning_hints";
import type { NoraRestaurantApprenticeship } from "./assistant_nora_restaurant_apprenticeship";
import type { NoraTruthProvenanceContract } from "./assistant_nora_truth_provenance_contract";
import type { NoraRestaurantSourceResponsePolicy } from "./assistant_restaurant_source_response_policy";

export type NoraOwnerOperatingResponseMode =
  | "service_regia"
  | "owner_menu_strategy"
  | "staff_planning"
  | "supplier_restock"
  | "guest_recovery"
  | "event_decision"
  | "governed_labor_cost"
  | "food_cost_workbench"
  | "regulated_presidio"
  | "calm_owner_reorder"
  | "owner_operating_brief";

export type NoraOwnerOperatingResponseContractAudit = {
  verdict: "pass" | "warning";
  checkedCases: string[];
  warnings: string[];
  opensWithPosition: boolean;
  separatesKnownMissing: boolean;
  asksOneBlockingQuestion: boolean;
  givesNextMove: boolean;
  blocksInventedNumbers: boolean;
  respectsRegulatedGuardrails: boolean;
  usesRestaurantVoice: boolean;
};

export type NoraOwnerOperatingResponseContract = {
  shouldUse: true;
  version: "N.owner.1";
  mode: NoraOwnerOperatingResponseMode;
  reason: string;
  scenarioKey: string | null;
  openingLine: string;
  knownLine: string;
  missingLine: string;
  blockingQuestion: string;
  nextMoveLine: string;
  usefulOutput: string[];
  forbiddenMoves: string[];
  audit: NoraOwnerOperatingResponseContractAudit;
  summary: string;
  promptBlock: string;
};

type BuildNoraOwnerOperatingResponseContractArgs = {
  apprenticeship: NoraRestaurantApprenticeship;
  truthProvenanceContract: NoraTruthProvenanceContract;
  dataFirstSourceContract: NoraDataFirstSourceContract;
  humanResponseMoves: NoraHumanResponseMoves;
  learningHints?: NoraRestaurantLearningHints | null;
  sourceResponsePolicy: NoraRestaurantSourceResponsePolicy;
};

function compact(values: string[], maxItems = 30): string[] {
  return Array.from(
    new Set(
      values
        .map((value) => String(value || "").replace(/\s+/g, " ").trim())
        .filter(Boolean),
    ),
  ).slice(0, maxItems);
}

function includesAny(values: string[], needles: string[]): boolean {
  const text = values.join(" ").toLowerCase();
  return needles.some((needle) => text.includes(needle.toLowerCase()));
}

function resolveMode(args: {
  scenarioKey: string | null;
  scenarioKeys: string[];
  dataFirstSourceContract: NoraDataFirstSourceContract;
  humanResponseMoves: NoraHumanResponseMoves;
  sourceResponsePolicy: NoraRestaurantSourceResponsePolicy;
}): NoraOwnerOperatingResponseMode {
  if (
    args.sourceResponsePolicy.mode === "regulated_fail_closed" ||
    args.humanResponseMoves.move === "regulated_prudent_frame"
  ) {
    return "regulated_presidio";
  }
  if (args.humanResponseMoves.calculationIntent === "labor_ccnl_cost") {
    return "governed_labor_cost";
  }
  if (args.humanResponseMoves.calculationIntent === "menu_food_cost") {
    return "food_cost_workbench";
  }
  if (
    args.scenarioKeys.includes("owner_chaos") &&
    args.humanResponseMoves.move === "calm_reorder"
  ) {
    return "calm_owner_reorder";
  }
  if (args.scenarioKeys.includes("staff_gap")) return "staff_planning";
  if (args.dataFirstSourceContract.intents.includes("staff_planning")) {
    return "staff_planning";
  }
  if (
    args.humanResponseMoves.move === "owner_strategy" &&
    args.scenarioKeys.includes("event_decision")
  ) {
    return "event_decision";
  }
  if (
    args.humanResponseMoves.move === "owner_strategy" &&
    args.scenarioKeys.includes("menu_margin")
  ) {
    return "owner_menu_strategy";
  }
  if (args.scenarioKeys.includes("supplier_gap")) return "supplier_restock";
  if (args.scenarioKeys.includes("guest_recovery")) return "guest_recovery";

  switch (args.scenarioKey) {
    case "shift_pressure":
      return "service_regia";
    case "menu_margin":
      return "owner_menu_strategy";
    case "staff_gap":
      return "staff_planning";
    case "supplier_gap":
      return "supplier_restock";
    case "guest_recovery":
      return "guest_recovery";
    case "event_decision":
      return "event_decision";
    case "haccp_presidio":
      return "regulated_presidio";
    case "owner_chaos":
      return "calm_owner_reorder";
    default:
      return "owner_operating_brief";
  }
}

function openingLineFor(mode: NoraOwnerOperatingResponseMode): string {
  switch (mode) {
    case "service_regia":
      return "Apri da direttrice operativa: prima sblocchiamo il collo del turno, poi controlliamo se sala, cucina o pass stanno ancora reggendo.";
    case "owner_menu_strategy":
      return "Apri prendendo posizione sul locale: se il turno e carico, stringere il menu puo proteggere pass, margine e tempi cliente.";
    case "staff_planning":
      return "Apri dai dati WePAX del locale: coperti, orari, eventi, sala e ruoli vengono prima di chiedere stime al titolare.";
    case "supplier_restock":
      return "Apri sul rischio continuita: cosa manca, quale piatto o reparto impatta e chi deve confermare consegna o alternativa.";
    case "guest_recovery":
      return "Apri sul recupero: fatto reale, tono proporzionato, frase al cliente e nota interna per non ripetere l'errore.";
    case "event_decision":
      return "Apri da titolare: prima fattibilita vera, poi margine, staff, impatto sul servizio ordinario e prossima mossa commerciale.";
    case "governed_labor_cost":
      return "Apri chiaro da ristoratore: preparo il calcolo per il livello richiesto del locale, ma non invento netto, contributi, prova, 13a/14a o costo azienda senza fonte governata.";
    case "food_cost_workbench":
      return "Apri da cucina e margine: costruiamo il prezzo dal piatto reale, con ricetta, grammature, costo acquisto, resa, porzioni e prezzo.";
    case "regulated_presidio":
      return "Apri dal presidio: se manca fonte, scheda o procedura valida, Nora resta utile ma non da via libera regolato.";
    case "calm_owner_reorder":
      return "Apri abbassando il rumore del locale: scegli il primo nodo che brucia adesso, poi lasci il resto in coda operativa.";
    case "owner_operating_brief":
    default:
      return "Apri con una posizione operativa, non con una risposta generica: cosa fare adesso, cosa manca, prossimo controllo.";
  }
}

function buildKnownLine(args: BuildNoraOwnerOperatingResponseContractArgs): string {
  const scenario = args.apprenticeship.scenarios[0] ?? null;
  const grounding = args.truthProvenanceContract.availableGrounding
    .filter((item) => !item.includes("mestiere stabile"))
    .slice(0, 3);
  const parts = compact([
    scenario?.label ? `scenario rilevato: ${scenario.label}` : "",
    ...grounding,
  ], 4);

  return parts.length
    ? `Noto ora: ${parts.join("; ")}.`
    : "Noto ora: solo la richiesta del ristoratore; non trattarla come dato tenant.";
}

function buildMissingLine(args: BuildNoraOwnerOperatingResponseContractArgs): string {
  const missing = compact(
    [
      ...args.truthProvenanceContract.missingGrounding,
      ...args.dataFirstSourceContract.sourceRequirements,
    ],
    4,
  );

  if (!missing.length) {
    return "Mancante: nessun blocco forte gia rilevato; se i dati live bastano, non chiedere altro.";
  }

  return `Mancante o da verificare: ${missing.join("; ")}.`;
}

function buildBlockingQuestion(args: BuildNoraOwnerOperatingResponseContractArgs): string {
  if (args.dataFirstSourceContract.askOnlyIf.length) {
    return `Domanda solo se blocca: ${args.dataFirstSourceContract.askOnlyIf[0]}.`;
  }

  return args.humanResponseMoves.questionRule;
}

function buildNextMoveLine(args: {
  mode: NoraOwnerOperatingResponseMode;
  apprenticeship: NoraRestaurantApprenticeship;
  learningHints?: NoraRestaurantLearningHints | null;
}) {
  const outcomeActionLine = args.learningHints?.outcomeActionLine || "";
  if (outcomeActionLine) return `Prossima mossa: ${outcomeActionLine}`;

  const learningHint = args.learningHints?.hints[0]?.hintLine || "";
  if (learningHint) return `Prossima mossa: ${learningHint}`;

  const scenarioNextMove = args.apprenticeship.scenarios[0]?.nextMove;
  if (scenarioNextMove) return `Prossima mossa: ${scenarioNextMove}.`;

  switch (args.mode) {
    case "regulated_presidio":
      return "Prossima mossa: blocca il rischio, prepara evidenze e passa al responsabile corretto.";
    case "governed_labor_cost":
      return "Prossima mossa: prepara tabella input/output e chiedi fonte o dato bloccante.";
    case "food_cost_workbench":
      return "Prossima mossa: prepara tabella ricetta/costi/margine e chiedi il primo input reale.";
    default:
      return "Prossima mossa: dai una sequenza breve e un controllo successivo.";
  }
}

function buildUsefulOutput(args: {
  mode: NoraOwnerOperatingResponseMode;
  apprenticeship: NoraRestaurantApprenticeship;
  dataFirstSourceContract: NoraDataFirstSourceContract;
  learningHints?: NoraRestaurantLearningHints | null;
}): string[] {
  const scenarioOutput = args.apprenticeship.scenarios[0]?.outputShape;
  const outputs = compact([
    scenarioOutput || "",
    args.learningHints?.hints[0]?.label || "",
    ...args.dataFirstSourceContract.allowedOutputs,
  ], 5);

  if (outputs.length) return outputs;

  switch (args.mode) {
    case "service_regia":
      return ["brief operativo con priorita, azione adesso e controllo dopo"];
    case "governed_labor_cost":
      return ["tabella governata con campi fonte, input, output e verifica consulente"];
    case "food_cost_workbench":
      return ["tabella food cost con dati reali, formule e margine"];
    case "regulated_presidio":
      return ["presidio immediato, evidenze, responsabile e prossima mossa"];
    default:
      return ["risposta da titolare con decisione, dato mancante e prossima azione"];
  }
}

function buildForbiddenMoves(args: BuildNoraOwnerOperatingResponseContractArgs): string[] {
  return compact(
    [
      ...args.apprenticeship.scenarios.flatMap((scenario) => scenario.forbiddenMoves),
      ...args.truthProvenanceContract.forbiddenMoves,
      ...args.dataFirstSourceContract.forbiddenMoves,
      ...args.humanResponseMoves.avoidMoves,
      ...args.sourceResponsePolicy.forbiddenClaims,
    ],
    12,
  );
}

function buildAudit(args: {
  mode: NoraOwnerOperatingResponseMode;
  openingLine: string;
  knownLine: string;
  missingLine: string;
  blockingQuestion: string;
  nextMoveLine: string;
  usefulOutput: string[];
  forbiddenMoves: string[];
  sourceResponsePolicy: NoraRestaurantSourceResponsePolicy;
}): NoraOwnerOperatingResponseContractAudit {
  const checkedCases = [
    "opens_with_position",
    "known_missing_separated",
    "one_blocking_question",
    "next_move_present",
    "invented_numbers_blocked",
    "regulated_guardrails",
    "restaurant_voice",
  ];
  const warnings: string[] = [];
  const opensWithPosition = includesAny([args.openingLine], [
    "apri",
    "direttrice",
    "prendendo posizione",
    "chiaro",
    "presidio",
  ]);
  const separatesKnownMissing =
    args.knownLine.startsWith("Noto ora:") &&
    args.missingLine.startsWith("Mancante");
  const asksOneBlockingQuestion = includesAny([args.blockingQuestion], [
    "solo se",
    "una sola",
    "un solo",
    "dato bloccante",
  ]);
  const givesNextMove = args.nextMoveLine.startsWith("Prossima mossa:");
  const blocksInventedNumbers =
    args.mode !== "governed_labor_cost" && args.mode !== "food_cost_workbench"
      ? true
      : includesAny(args.forbiddenMoves, ["inventare", "senza fonte"]);
  const respectsRegulatedGuardrails =
    args.sourceResponsePolicy.mode !== "regulated_fail_closed" ||
    (args.mode === "regulated_presidio" &&
      includesAny(args.forbiddenMoves, ["via libera", "fonte", "procedura"]));
  const usesRestaurantVoice = includesAny(
    [args.openingLine, args.nextMoveLine, ...args.usefulOutput],
    ["turno", "pass", "sala", "cucina", "locale", "ristoratore", "piatto", "cliente", "staff"],
  );

  if (!opensWithPosition) warnings.push("opening_position_missing");
  if (!separatesKnownMissing) warnings.push("known_missing_not_separated");
  if (!asksOneBlockingQuestion) warnings.push("blocking_question_not_disciplined");
  if (!givesNextMove) warnings.push("next_move_missing");
  if (!blocksInventedNumbers) warnings.push("invented_numbers_not_blocked");
  if (!respectsRegulatedGuardrails) warnings.push("regulated_guardrails_missing");
  if (!usesRestaurantVoice) warnings.push("restaurant_voice_missing");

  return {
    verdict: warnings.length ? "warning" : "pass",
    checkedCases,
    warnings,
    opensWithPosition,
    separatesKnownMissing,
    asksOneBlockingQuestion,
    givesNextMove,
    blocksInventedNumbers,
    respectsRegulatedGuardrails,
    usesRestaurantVoice,
  };
}

function buildPromptBlock(args: NoraOwnerOperatingResponseContract): string {
  return [
    "NORA_OWNER_OPERATING_RESPONSE_CONTRACT",
    "- version: N.owner.1",
    "- Scopo: trasformare verita, dati, palestra e mossa umana in una risposta finale da AI proprietaria WePAX del ristorante.",
    "- Non aggiungere fatti, fonti, numeri, disponibilita, procedure o normative non presenti nel payload.",
    `- mode: ${args.mode}`,
    `- reason: ${args.reason}`,
    `- scenario_key: ${args.scenarioKey || "none"}`,
    `APERTURA: ${args.openingLine}`,
    `CONOSCIUTO: ${args.knownLine}`,
    `MANCANTE: ${args.missingLine}`,
    `DOMANDA_DISCIPLINATA: ${args.blockingQuestion}`,
    `PROSSIMA_MOSSA: ${args.nextMoveLine}`,
    "OUTPUT_UTILE:",
    ...args.usefulOutput.map((item) => `- ${item}`),
    "NON_FARE:",
    ...args.forbiddenMoves.map((item) => `- ${item}`),
    `AUDIT_OWNER_RESPONSE: ${args.audit.verdict}`,
    args.audit.warnings.length
      ? `WARNINGS_OWNER_RESPONSE: ${args.audit.warnings.join(",")}`
      : "WARNINGS_OWNER_RESPONSE: none",
    `SINTESI_OWNER_RESPONSE: ${args.summary}`,
  ].join("\n");
}

export function buildNoraOwnerOperatingResponseContract(
  args: BuildNoraOwnerOperatingResponseContractArgs,
): NoraOwnerOperatingResponseContract {
  const scenarioKey = args.apprenticeship.selectedScenarioKeys[0] ?? null;
  const mode = resolveMode({
    scenarioKey,
    scenarioKeys: args.apprenticeship.selectedScenarioKeys,
    dataFirstSourceContract: args.dataFirstSourceContract,
    humanResponseMoves: args.humanResponseMoves,
    sourceResponsePolicy: args.sourceResponsePolicy,
  });
  const openingLine = openingLineFor(mode);
  const knownLine = buildKnownLine(args);
  const missingLine = buildMissingLine(args);
  const blockingQuestion = buildBlockingQuestion(args);
  const nextMoveLine = buildNextMoveLine({
    mode,
    apprenticeship: args.apprenticeship,
    learningHints: args.learningHints,
  });
  const usefulOutput = buildUsefulOutput({
    mode,
    apprenticeship: args.apprenticeship,
    dataFirstSourceContract: args.dataFirstSourceContract,
    learningHints: args.learningHints,
  });
  const forbiddenMoves = buildForbiddenMoves(args);
  const audit = buildAudit({
    mode,
    openingLine,
    knownLine,
    missingLine,
    blockingQuestion,
    nextMoveLine,
    usefulOutput,
    forbiddenMoves,
    sourceResponsePolicy: args.sourceResponsePolicy,
  });
  const summary =
    audit.verdict === "pass"
      ? `owner_response:${mode}:pass`
      : `owner_response:${mode}:warning:${audit.warnings.join(",")}`;
  const contract: NoraOwnerOperatingResponseContract = {
    shouldUse: true,
    version: "N.owner.1",
    mode,
    reason: `scenario:${scenarioKey || "none"};human:${args.humanResponseMoves.move};truth:${args.truthProvenanceContract.mode}`,
    scenarioKey,
    openingLine,
    knownLine,
    missingLine,
    blockingQuestion,
    nextMoveLine,
    usefulOutput,
    forbiddenMoves,
    audit,
    summary,
    promptBlock: "",
  };

  return {
    ...contract,
    promptBlock: buildPromptBlock(contract),
  };
}
