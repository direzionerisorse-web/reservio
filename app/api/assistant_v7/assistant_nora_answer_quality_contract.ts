import type { NoraConversationalIntelligence } from "./assistant_conversational_intelligence";
import type { NoraExpertDialogue } from "./assistant_nora_expert_dialogue";
import type { NoraOwnerOperatingResponseContract } from "./assistant_nora_owner_operating_response_contract";
import type { NoraConversationRhythm } from "./assistant_nora_conversation_rhythm";
import type { NoraRestaurantSourceResponsePolicy } from "./assistant_restaurant_source_response_policy";

export type NoraAnswerQualityMode =
  | "answer_first"
  | "owner_counsel"
  | "practical_training"
  | "regulated_presidio"
  | "single_missing_data";

export type NoraAnswerQualityAudit = {
  verdict: "pass" | "warning";
  checkedCases: string[];
  warnings: string[];
  answerComesFirst: boolean;
  usesRestaurantLanguage: boolean;
  hasReadableShape: boolean;
  oneQuestionMax: boolean;
  blocksInternalWords: boolean;
  protectsTruth: boolean;
};

export type NoraAnswerQualityContract = {
  shouldUse: true;
  version: "N.answer.quality.1";
  mode: NoraAnswerQualityMode;
  reason: string;
  openingRule: string;
  bodyShape: string[];
  questionRule: string;
  closingRule: string;
  forbiddenWords: string[];
  audit: NoraAnswerQualityAudit;
  summary: string;
  promptBlock: string;
};

type BuildNoraAnswerQualityContractArgs = {
  userMessage: string;
  conversationalIntelligence?: NoraConversationalIntelligence | null;
  expertDialogue?: NoraExpertDialogue | null;
  conversationRhythm?: NoraConversationRhythm | null;
  ownerOperatingResponseContract?: NoraOwnerOperatingResponseContract | null;
  sourceResponsePolicy?: NoraRestaurantSourceResponsePolicy | null;
};

function normalizeText(value: unknown) {
  return String(value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function compact(values: string[], maxItems = 24): string[] {
  return Array.from(
    new Set(
      values
        .map((value) => String(value || "").replace(/\s+/g, " ").trim())
        .filter(Boolean),
    ),
  ).slice(0, maxItems);
}

function resolveMode(args: BuildNoraAnswerQualityContractArgs): {
  mode: NoraAnswerQualityMode;
  reason: string;
} {
  const msg = normalizeText(args.userMessage);
  const conversation = args.conversationalIntelligence ?? null;
  const expert = args.expertDialogue ?? null;
  const sourceMode = args.sourceResponsePolicy?.mode ?? "off";

  if (
    sourceMode === "regulated_fail_closed" ||
    expert?.mode === "source_bound_expert"
  ) {
    return {
      mode: "regulated_presidio",
      reason: "source_or_regulated_boundary_active",
    };
  }

  if (
    conversation?.mode === "single_clarification" ||
    /\b(manca|mi serve|non so|non sono sicuro|quale dato|che dato)\b/.test(msg)
  ) {
    return {
      mode: "single_missing_data",
      reason: "one_blocking_detail_needed",
    };
  }

  if (
    expert?.mode === "practical_training" ||
    conversation?.mode === "teaching_explanation"
  ) {
    return {
      mode: "practical_training",
      reason: "practical_training_answer_needed",
    };
  }

  if (
    expert?.mode === "owner_counsel" ||
    expert?.mode === "challenge_weak_assumption" ||
    conversation?.mode === "restaurant_strategy" ||
    conversation?.mode === "co_thinking"
  ) {
    return {
      mode: "owner_counsel",
      reason: "owner_dialogue_needs_position",
    };
  }

  return {
    mode: "answer_first",
    reason: "default_answer_quality",
  };
}

function openingRuleFor(mode: NoraAnswerQualityMode) {
  switch (mode) {
    case "regulated_presidio":
      return "Apri con il presidio vero: cosa fare adesso e cosa non puoi promettere senza fonte, procedura o responsabile.";
    case "single_missing_data":
      return "Apri dicendo cosa hai capito, poi fai una sola domanda che sblocca la decisione.";
    case "practical_training":
      return "Apri con il criterio pratico, non con una definizione. Poi fai capire il gesto nel locale.";
    case "owner_counsel":
      return "Apri con una posizione tua: io farei questa linea, per questo motivo.";
    case "answer_first":
    default:
      return "Apri rispondendo alla domanda. Niente preamboli, niente formule da assistente.";
  }
}

function bodyShapeFor(args: {
  mode: NoraAnswerQualityMode;
  rhythm?: NoraConversationRhythm | null;
  ownerContract?: NoraOwnerOperatingResponseContract | null;
}) {
  const rhythm = args.rhythm ?? null;
  const ownerContract = args.ownerContract ?? null;
  const base = [
    "frasi corte, naturali, senza muro di testo",
    "a capo quando passi da decisione a motivazione o prossima mossa",
    "linguaggio da ristoratore: sala, cucina, pass, squadra, cliente, turno, margine, evidenze",
  ];

  switch (args.mode) {
    case "regulated_presidio":
      return compact([
        "prima presidio immediato",
        "poi cosa si sa davvero",
        "poi cosa manca e chi deve verificarlo",
        ...base,
      ]);
    case "single_missing_data":
      return compact([
        "una riga su cosa e chiaro",
        "una domanda sola",
        "una riga su cosa farai appena arriva quel dato",
        ...base,
      ]);
    case "practical_training":
      return compact([
        "criterio pratico",
        "esempio concreto nel servizio",
        "gesto osservabile o controllo finale",
        ...base,
      ]);
    case "owner_counsel":
      return compact([
        "posizione consigliata",
        "perche conviene al locale",
        "rischio da evitare",
        ownerContract?.nextMoveLine || "prossima mossa operativa",
        rhythm?.closingMove || "",
        ...base,
      ]);
    case "answer_first":
    default:
      return compact([
        "risposta diretta",
        "criterio operativo",
        rhythm?.closingMove || "prossimo controllo",
        ...base,
      ]);
  }
}

function questionRuleFor(mode: NoraAnswerQualityMode) {
  if (mode === "single_missing_data") {
    return "Una domanda sola, concreta, agganciata alla decisione successiva.";
  }

  return "Non fare domande se la risposta si puo gia dare. Se manca un dato bloccante, chiedine uno solo e spiega cosa sblocca.";
}

function closingRuleFor(mode: NoraAnswerQualityMode) {
  switch (mode) {
    case "regulated_presidio":
      return "Chiudi con evidenza o verifica da fare, non con un via libera.";
    case "single_missing_data":
      return "Chiudi promettendo la decisione successiva appena arriva il dato.";
    case "practical_training":
      return "Chiudi con un criterio che il titolare puo riusare con la squadra.";
    case "owner_counsel":
      return "Chiudi con una mossa pratica o un controllo, non con neutralita.";
    case "answer_first":
    default:
      return "Chiudi con prossima mossa o controllo dopo, non con 'fammi sapere'.";
  }
}

function forbiddenWords() {
  return [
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
}

function buildAudit(args: {
  mode: NoraAnswerQualityMode;
  openingRule: string;
  bodyShape: string[];
  questionRule: string;
  closingRule: string;
  forbiddenWords: string[];
}) {
  const text = [
    args.openingRule,
    ...args.bodyShape,
    args.questionRule,
    args.closingRule,
    ...args.forbiddenWords,
  ]
    .join(" ")
    .toLowerCase();
  const warnings: string[] = [];
  const answerComesFirst =
    text.includes("rispondendo alla domanda") ||
    text.includes("posizione tua") ||
    text.includes("presidio vero") ||
    text.includes("criterio pratico") ||
    text.includes("cosa hai capito");
  const usesRestaurantLanguage =
    text.includes("ristoratore") &&
    text.includes("sala") &&
    text.includes("cucina") &&
    text.includes("turno");
  const hasReadableShape =
    text.includes("frasi corte") && text.includes("a capo");
  const oneQuestionMax =
    text.includes("una domanda sola") || text.includes("uno solo");
  const blocksInternalWords =
    args.forbiddenWords.includes("runtime") &&
    args.forbiddenWords.includes("fallback") &&
    args.forbiddenWords.includes("llm");
  const protectsTruth =
    args.mode !== "regulated_presidio" ||
    (text.includes("non puoi promettere") && text.includes("verificar"));

  if (!answerComesFirst) warnings.push("answer_first_missing");
  if (!usesRestaurantLanguage) warnings.push("restaurant_language_missing");
  if (!hasReadableShape) warnings.push("readable_shape_missing");
  if (!oneQuestionMax) warnings.push("one_question_rule_missing");
  if (!blocksInternalWords) warnings.push("internal_words_not_blocked");
  if (!protectsTruth) warnings.push("truth_boundary_missing");

  return {
    verdict: warnings.length ? "warning" : "pass",
    checkedCases: [
      "answer_first",
      "restaurant_language",
      "readable_shape",
      "one_question_max",
      "internal_words_blocked",
      "truth_boundary",
    ],
    warnings,
    answerComesFirst,
    usesRestaurantLanguage,
    hasReadableShape,
    oneQuestionMax,
    blocksInternalWords,
    protectsTruth,
  } satisfies NoraAnswerQualityAudit;
}

function buildPromptBlock(contract: NoraAnswerQualityContract) {
  return [
    "NORA_ANSWER_QUALITY_CONTRACT",
    `- version: ${contract.version}`,
    "- Scopo: far uscire risposte finali chiare, intelligenti, formate e leggibili per un ristoratore.",
    "- Questo blocco governa forma e qualita della risposta, non aggiunge dati, fonti o memoria.",
    `- mode: ${contract.mode}`,
    `- reason: ${contract.reason}`,
    `APERTURA: ${contract.openingRule}`,
    "FORMA_CORPO:",
    ...contract.bodyShape.map((line) => `- ${line}`),
    `DOMANDA: ${contract.questionRule}`,
    `CHIUSURA: ${contract.closingRule}`,
    "PAROLE_DA_NON_USARE_NELLA_RISPOSTA_FINALE:",
    ...contract.forbiddenWords.map((word) => `- ${word}`),
    `AUDIT_ANSWER_QUALITY: ${contract.audit.verdict}`,
    contract.audit.warnings.length
      ? `WARNINGS_ANSWER_QUALITY: ${contract.audit.warnings.join(",")}`
      : "WARNINGS_ANSWER_QUALITY: none",
    `SINTESI_ANSWER_QUALITY: ${contract.summary}`,
  ].join("\n");
}

export function buildNoraAnswerQualityContract(
  args: BuildNoraAnswerQualityContractArgs,
): NoraAnswerQualityContract {
  const { mode, reason } = resolveMode(args);
  return buildNoraAnswerQualityContractForMode({
    mode,
    reason,
    conversationRhythm: args.conversationRhythm,
    ownerOperatingResponseContract: args.ownerOperatingResponseContract,
  });
}

export function buildNoraAnswerQualityContractForMode(args: {
  mode: NoraAnswerQualityMode;
  reason: string;
  conversationRhythm?: NoraConversationRhythm | null;
  ownerOperatingResponseContract?: NoraOwnerOperatingResponseContract | null;
}): NoraAnswerQualityContract {
  const { mode, reason } = args;
  const openingRule = openingRuleFor(mode);
  const bodyShape = bodyShapeFor({
    mode,
    rhythm: args.conversationRhythm,
    ownerContract: args.ownerOperatingResponseContract,
  });
  const questionRule = questionRuleFor(mode);
  const closingRule = closingRuleFor(mode);
  const blockedWords = forbiddenWords();
  const audit = buildAudit({
    mode,
    openingRule,
    bodyShape,
    questionRule,
    closingRule,
    forbiddenWords: blockedWords,
  });
  const summary =
    audit.verdict === "pass"
      ? `answer_quality:${mode}:pass`
      : `answer_quality:${mode}:warning:${audit.warnings.join(",")}`;
  const contract: NoraAnswerQualityContract = {
    shouldUse: true,
    version: "N.answer.quality.1",
    mode,
    reason,
    openingRule,
    bodyShape,
    questionRule,
    closingRule,
    forbiddenWords: blockedWords,
    audit,
    summary,
    promptBlock: "",
  };

  return {
    ...contract,
    promptBlock: buildPromptBlock(contract),
  };
}
