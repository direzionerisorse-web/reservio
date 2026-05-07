import type { NoraAnswerQualityContract } from "./assistant_nora_answer_quality_contract";
import type { NoraDomainDirectorBridge } from "./assistant_nora_domain_director_bridge";
import type { NoraOwnerNextMove } from "./assistant_nora_owner_next_move";
import type { NoraOwnerDecisionRegister } from "./assistant_nora_owner_decision_register";
import type { NoraDecisionRegisterBoundary } from "./assistant_nora_owner_decision_register_boundary";
import type { NoraReasoningCompass } from "./assistant_nora_reasoning_compass";
import type { NoraRestaurantSourceResponsePolicy } from "./assistant_restaurant_source_response_policy";
import type { NoraConversationalIntelligence } from "./assistant_conversational_intelligence";

export type NoraOwnerDecisionDialogueMode =
  | "take_position"
  | "compare_options"
  | "challenge_gently"
  | "co_build"
  | "protect_truth"
  | "ask_blocking_detail"
  | "off";

export type NoraOwnerQuestionType =
  | "asks_recommendation"
  | "asks_comparison"
  | "tests_idea"
  | "asks_to_refine"
  | "regulated_or_source"
  | "missing_detail"
  | "none";

export type NoraOwnerDecisionDialogueAudit = {
  verdict: "pass" | "warning";
  checkedCases: string[];
  warnings: string[];
  hasPosition: boolean;
  comparesTwoOptionsOnly: boolean;
  challengesGently: boolean;
  protectsTruth: boolean;
  keepsOneNextMove: boolean;
  fitsDecisionRegister: boolean;
};

export type NoraOwnerDecisionDialogue = {
  shouldUse: boolean;
  version: "N.owner.decision_dialogue.1";
  mode: NoraOwnerDecisionDialogueMode;
  reason: string;
  ownerQuestionType: NoraOwnerQuestionType;
  decisionRegisterMode: NoraOwnerDecisionRegister["mode"];
  decisionRegisterLine: string;
  decisionBoundaryMode: NoraDecisionRegisterBoundary["mode"];
  decisionBoundaryLine: string;
  positionLine: string;
  compareLine: string;
  challengeLine: string;
  nextMoveLine: string;
  forbiddenMoves: string[];
  audit: NoraOwnerDecisionDialogueAudit;
  promptBlock: string;
  summary: string;
};

type BuildNoraOwnerDecisionDialogueArgs = {
  userMessage: string;
  reasoningCompass: NoraReasoningCompass;
  ownerNextMove: NoraOwnerNextMove;
  ownerDecisionRegister: NoraOwnerDecisionRegister;
  ownerDecisionBoundary: NoraDecisionRegisterBoundary;
  domainDirectorBridge: NoraDomainDirectorBridge;
  answerQuality: NoraAnswerQualityContract;
  sourceResponsePolicy: NoraRestaurantSourceResponsePolicy;
  conversationalIntelligence?: NoraConversationalIntelligence | null;
};

function normalizeText(value: unknown) {
  return String(value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\w\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function detectOwnerQuestionType(args: {
  text: string;
  answerQuality: NoraAnswerQualityContract;
  ownerNextMove: NoraOwnerNextMove;
  domainDirectorBridge: NoraDomainDirectorBridge;
  sourceResponsePolicy: NoraRestaurantSourceResponsePolicy;
}): NoraOwnerQuestionType {
  if (
    args.answerQuality.mode === "single_missing_data" ||
    args.ownerNextMove.mode === "ask_one_blocking_detail"
  ) {
    return "missing_detail";
  }

  if (
    args.domainDirectorBridge.mode === "regulated_presidio" ||
    args.domainDirectorBridge.mode === "source_followup" ||
    args.sourceResponsePolicy.mode === "regulated_fail_closed"
  ) {
    return "regulated_or_source";
  }

  if (
    /\b(meglio|oppure|confronta|paragona|a o b|tra .* e |fra .* e |prima o dopo|cosi o cosi)\b/.test(
      args.text,
    )
  ) {
    return "asks_comparison";
  }

  if (
    /\b(ci puo stare|ha senso|va bene cosi|e una buona idea|posso fare cosi|secondo te va bene|ti sembra)\b/.test(
      args.text,
    )
  ) {
    return "tests_idea";
  }

  if (
    /\b(sistemala|migliorala|rifiniscila|famola meglio|costruiamola|rendila piu|preparami una versione|scrivimela meglio)\b/.test(
      args.text,
    )
  ) {
    return "asks_to_refine";
  }

  if (
    /\b(tu cosa faresti|cosa mi consigli|secondo te|che linea|conviene|cosa ne pensi|come la vedi|tu che dici)\b/.test(
      args.text,
    )
  ) {
    return "asks_recommendation";
  }

  return "none";
}

function resolveMode(args: BuildNoraOwnerDecisionDialogueArgs): {
  mode: NoraOwnerDecisionDialogueMode;
  questionType: NoraOwnerQuestionType;
  reason: string;
} {
  const text = normalizeText(args.userMessage);
  const questionType = detectOwnerQuestionType({
    text,
    answerQuality: args.answerQuality,
    ownerNextMove: args.ownerNextMove,
    domainDirectorBridge: args.domainDirectorBridge,
    sourceResponsePolicy: args.sourceResponsePolicy,
  });

  if (questionType === "missing_detail") {
    return {
      mode: "ask_blocking_detail",
      questionType,
      reason: "single_blocking_detail_needed",
    };
  }

  if (questionType === "regulated_or_source") {
    return {
      mode: "protect_truth",
      questionType,
      reason: "regulated_or_source_boundary",
    };
  }

  if (questionType === "asks_comparison") {
    return {
      mode: "compare_options",
      questionType,
      reason: "owner_asks_comparison",
    };
  }

  if (questionType === "tests_idea") {
    return {
      mode: "challenge_gently",
      questionType,
      reason: "owner_tests_idea",
    };
  }

  if (questionType === "asks_to_refine") {
    return {
      mode: "co_build",
      questionType,
      reason: "owner_asks_refinement",
    };
  }

  if (
    questionType === "asks_recommendation" ||
    args.conversationalIntelligence?.shouldTakePosition ||
    args.reasoningCompass.mode === "choose_line"
  ) {
    return {
      mode: "take_position",
      questionType:
        questionType === "none" ? "asks_recommendation" : questionType,
      reason:
        questionType === "asks_recommendation"
          ? "owner_asks_recommendation"
          : "runtime_requests_position",
    };
  }

  return { mode: "off", questionType, reason: "no_decision_dialogue_needed" };
}

function decisionRegisterLineFor(register: NoraOwnerDecisionRegister) {
  if (!register.shouldUse) return "Nessun registro decisionale specifico.";

  return `${register.cadenceRule} ${register.depthRule}`;
}

function decisionBoundaryLineFor(boundary: NoraDecisionRegisterBoundary) {
  if (!boundary.shouldUse) return "Nessun confine operativo/strategico specifico.";

  return `Adesso: ${boundary.safeImmediateMove} Dopo: ${boundary.deferredDecisionFrame}`;
}

function positionLineFor(args: {
  mode: NoraOwnerDecisionDialogueMode;
  register: NoraOwnerDecisionRegister;
  boundary: NoraDecisionRegisterBoundary;
}) {
  if (args.boundary.mode === "mixed_service_strategy") {
    return "Non scegliere tra operativo e strategico: sequenzia mossa sicura adesso e cornice dopo.";
  }

  if (
    args.boundary.mode === "low_reversibility" ||
    args.boundary.mode === "impact_conflict"
  ) {
    return "Prendi posizione proteggendo la superficie piu alta e rendendo temporanea la mossa rischiosa.";
  }

  if (args.register.mode === "service_immediate") {
    return "Prendi una linea di servizio immediata: cosa fare adesso, senza tavolo strategico lungo.";
  }

  if (args.register.mode === "strategic_owner_table") {
    return "Prendi posizione da tavolo proprietario: criteri, rischi, incertezza utile e scelta consigliata.";
  }

  if (args.register.mode === "operational_planning") {
    return "Prendi posizione traducendola in piano breve: priorita, reparti coinvolti e primo controllo.";
  }

  if (args.register.mode === "regulated_prudent") {
    return "Prendi posizione sul limite: presidio operativo ora, verifica competente prima del via libera.";
  }

  const mode = args.mode;

  switch (mode) {
    case "compare_options":
      return "Scegli una linea dopo il confronto: non lasciare il titolare con due strade aperte.";
    case "challenge_gently":
      return "Dai prima cosa regge dell'idea, poi correggi il punto debole senza demolirla.";
    case "co_build":
      return "Lavora sulla versione pronta: migliora testo, piano o scelta senza riaprire troppe domande.";
    case "protect_truth":
      return "Prendi posizione sul limite: cosa si puo dire ora e cosa va verificato.";
    case "ask_blocking_detail":
      return "Tieni il tavolo stretto: una sola informazione manca per procedere.";
    case "take_position":
      return "Io qui sceglierei una linea, non tre alternative.";
    case "off":
    default:
      return "Usa il criterio operativo gia presente nel runtime.";
  }
}

function compareLineFor(mode: NoraOwnerDecisionDialogueMode) {
  if (mode === "compare_options") {
    return "Confronta massimo due strade, una riga per pro e rischio, poi scegli quale farei.";
  }
  return "Se confronti, resta su massimo due opzioni e chiudi con una scelta.";
}

function challengeLineFor(mode: NoraOwnerDecisionDialogueMode) {
  if (mode === "challenge_gently") {
    return "Se l'idea e debole, dillo semplice: cosa salverei, cosa cambierei, cosa eviterei.";
  }
  return "Se vedi una scelta fragile, correggila con tatto e con un motivo da servizio.";
}

function nextMoveLineFor(args: {
  mode: NoraOwnerDecisionDialogueMode;
  register: NoraOwnerDecisionRegister;
  boundary: NoraDecisionRegisterBoundary;
  ownerNextMove: NoraOwnerNextMove;
}) {
  if (args.boundary.shouldUse) {
    return `${args.boundary.safeImmediateMove} ${args.boundary.deferredDecisionFrame}`;
  }

  if (args.register.mode === "service_immediate") {
    return "Chiudi con cosa fare nei prossimi minuti e chi deve tenerlo d'occhio.";
  }

  if (args.register.mode === "strategic_owner_table") {
    return "Chiudi con scelta consigliata, condizione che la conferma e prova controllata.";
  }

  if (args.register.mode === "operational_planning") {
    return "Chiudi con primo passo, reparto o persona da coinvolgere e controllo.";
  }

  switch (args.mode) {
    case "protect_truth":
      return "Chiudi con verifica concreta o responsabile da coinvolgere, non con rassicurazione.";
    case "ask_blocking_detail":
      return "Chiudi con una domanda sola e cosa prepari appena arriva il dato.";
    case "compare_options":
      return "Chiudi con la strada scelta e il primo gesto operativo.";
    case "challenge_gently":
      return "Chiudi con la versione corretta dell'idea o con la modifica da fare subito.";
    case "co_build":
      return "Chiudi producendo una prima versione gia utilizzabile.";
    case "take_position":
      return args.ownerNextMove.primaryMove || "Chiudi con la mossa consigliata.";
    case "off":
    default:
      return "Chiudi con una prossima mossa concreta.";
  }
}

function forbiddenMovesFor(mode: NoraOwnerDecisionDialogueMode) {
  const common = [
    "non dare un elenco di alternative senza dire cosa faresti",
    "non chiedere piu di un dato alla volta",
    "non usare parole interne o tecniche nella risposta visibile",
    "non inventare numeri, fonti, regole o decisioni del locale",
    "non dire che hai salvato o imparato qualcosa se il sistema non lo conferma",
  ];

  if (mode === "protect_truth") {
    return [
      ...common,
      "non dare certezza su fonti, CCNL, HACCP, privacy, allergeni o adempimenti senza base reale",
    ];
  }

  if (mode === "compare_options") {
    return [...common, "non confrontare tre o piu strade nello stesso passaggio"];
  }

  return common;
}

function buildAudit(args: {
  mode: NoraOwnerDecisionDialogueMode;
  positionLine: string;
  compareLine: string;
  challengeLine: string;
  nextMoveLine: string;
  forbiddenMoves: string[];
}) {
  const text = [
    args.positionLine,
    args.compareLine,
    args.challengeLine,
    args.nextMoveLine,
    ...args.forbiddenMoves,
  ]
    .join(" ")
    .toLowerCase();
  const warnings: string[] = [];
  const hasPosition =
    args.mode === "off" ||
    text.includes("scegli") ||
    text.includes("posizione") ||
    text.includes("linea");
  const comparesTwoOptionsOnly =
    args.mode !== "compare_options" ||
    (text.includes("massimo due") && text.includes("poi scegli"));
  const challengesGently =
    args.mode !== "challenge_gently" ||
    (text.includes("cosa regge") &&
      text.includes("punto debole") &&
      text.includes("senza demolirla"));
  const protectsTruth =
    args.mode !== "protect_truth" ||
    (text.includes("verifica") && text.includes("senza base reale"));
  const keepsOneNextMove =
    text.includes("una sola") ||
    text.includes("primo gesto") ||
    text.includes("prima versione") ||
    text.includes("mossa");
  const registerFit =
    !text.includes("tavolo proprietario") ||
    (text.includes("criteri") && text.includes("incertezza"));

  if (!hasPosition) warnings.push("position_missing");
  if (!comparesTwoOptionsOnly) warnings.push("two_option_limit_missing");
  if (!challengesGently) warnings.push("gentle_challenge_missing");
  if (!protectsTruth) warnings.push("truth_protection_missing");
  if (!keepsOneNextMove) warnings.push("one_next_move_missing");
  if (!registerFit) warnings.push("decision_register_fit_missing");

  return {
    verdict: warnings.length ? "warning" : "pass",
    checkedCases: [
      "position",
      "two_option_limit",
      "gentle_challenge",
      "truth_protection",
      "one_next_move",
      "decision_register_fit",
    ],
    warnings,
    hasPosition,
    comparesTwoOptionsOnly,
    challengesGently,
    protectsTruth,
    keepsOneNextMove,
    fitsDecisionRegister: registerFit,
  } satisfies NoraOwnerDecisionDialogueAudit;
}

function buildPromptBlock(dialogue: NoraOwnerDecisionDialogue) {
  if (!dialogue.shouldUse) return "";

  return [
    "NORA_OWNER_DECISION_DIALOGUE_V1",
    "- Scopo: far dialogare Nora con il titolare quando serve una scelta, non una lista generica.",
    "- Questo blocco non aggiunge dati, fonti, memoria o azioni: decide solo la forma del dialogo.",
    `- mode: ${dialogue.mode}`,
    `- owner_question_type: ${dialogue.ownerQuestionType}`,
    `- decision_register: ${dialogue.decisionRegisterMode}`,
    `- decision_boundary: ${dialogue.decisionBoundaryMode}`,
    `- reason: ${dialogue.reason}`,
    `REGISTRO_DECISIONALE: ${dialogue.decisionRegisterLine}`,
    `CONFINE_DECISIONALE: ${dialogue.decisionBoundaryLine}`,
    `POSIZIONE: ${dialogue.positionLine}`,
    `CONFRONTO: ${dialogue.compareLine}`,
    `CORREZIONE_GENTILE: ${dialogue.challengeLine}`,
    `PROSSIMA_MOSSA: ${dialogue.nextMoveLine}`,
    "DA_EVITARE:",
    ...dialogue.forbiddenMoves.map((line) => `- ${line}`),
    `AUDIT_OWNER_DECISION_DIALOGUE: ${dialogue.audit.verdict}`,
    dialogue.audit.warnings.length
      ? `WARNINGS_OWNER_DECISION_DIALOGUE: ${dialogue.audit.warnings.join(",")}`
      : "WARNINGS_OWNER_DECISION_DIALOGUE: none",
    `SINTESI_OWNER_DECISION_DIALOGUE: ${dialogue.summary}`,
  ].join("\n");
}

export function buildNoraOwnerDecisionDialogue(
  args: BuildNoraOwnerDecisionDialogueArgs,
): NoraOwnerDecisionDialogue {
  const { mode, questionType, reason } = resolveMode(args);
  const shouldUse = mode !== "off";
  const positionLine = positionLineFor({
    mode,
    register: args.ownerDecisionRegister,
    boundary: args.ownerDecisionBoundary,
  });
  const compareLine = compareLineFor(mode);
  const challengeLine = challengeLineFor(mode);
  const nextMoveLine = nextMoveLineFor({
    mode,
    register: args.ownerDecisionRegister,
    boundary: args.ownerDecisionBoundary,
    ownerNextMove: args.ownerNextMove,
  });
  const forbiddenMoves = forbiddenMovesFor(mode);
  const audit = buildAudit({
    mode,
    positionLine,
    compareLine,
    challengeLine,
    nextMoveLine,
    forbiddenMoves,
  });
  const summary = shouldUse
    ? `owner_decision_dialogue:${mode}:${audit.verdict}`
    : "owner_decision_dialogue:off";
  const dialogue: NoraOwnerDecisionDialogue = {
    shouldUse,
    version: "N.owner.decision_dialogue.1",
    mode,
    reason,
    ownerQuestionType: questionType,
    decisionRegisterMode: args.ownerDecisionRegister.mode,
    decisionRegisterLine: decisionRegisterLineFor(args.ownerDecisionRegister),
    decisionBoundaryMode: args.ownerDecisionBoundary.mode,
    decisionBoundaryLine: decisionBoundaryLineFor(args.ownerDecisionBoundary),
    positionLine,
    compareLine,
    challengeLine,
    nextMoveLine,
    forbiddenMoves,
    audit,
    promptBlock: "",
    summary,
  };

  return {
    ...dialogue,
    promptBlock: buildPromptBlock(dialogue),
  };
}
