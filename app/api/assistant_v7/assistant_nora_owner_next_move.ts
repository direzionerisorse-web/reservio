import type { NoraAnswerQualityContract } from "./assistant_nora_answer_quality_contract";
import type { NoraDomainDirectorBridge } from "./assistant_nora_domain_director_bridge";
import type { NoraDirectorResponsePlan } from "./assistant_nora_director_response_plan";

export type NoraOwnerNextMoveMode =
  | "produce_ready_output"
  | "ask_one_blocking_detail"
  | "verify_sources"
  | "protect_and_sequence"
  | "calculate_when_ready"
  | "execute_system_action"
  | "off";

export type NoraOwnerNextMove = {
  shouldUse: boolean;
  version: "N.owner.next_move.1";
  mode: NoraOwnerNextMoveMode;
  reason: string;
  primaryMove: string;
  outputShape: string;
  oneQuestionRule: string;
  closingRule: string;
  forbiddenMoves: string[];
  promptBlock: string;
  summary: string;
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

function resolveMode(args: {
  userMessage: string;
  bridge: NoraDomainDirectorBridge;
  answerQuality: NoraAnswerQualityContract;
}): { mode: NoraOwnerNextMoveMode; reason: string } {
  if (!args.bridge.shouldUse) return { mode: "off", reason: "bridge_off" };

  const text = normalizeText(args.userMessage);

  if (args.answerQuality.mode === "single_missing_data") {
    return {
      mode: "ask_one_blocking_detail",
      reason: "answer_quality_single_missing_data",
    };
  }

  if (args.bridge.mode === "regulated_presidio") {
    return { mode: "protect_and_sequence", reason: "regulated_presidio" };
  }

  if (args.bridge.mode === "food_cost_workbench") {
    return { mode: "calculate_when_ready", reason: "food_cost_workbench" };
  }

  if (args.bridge.mode === "source_followup") {
    return { mode: "verify_sources", reason: "source_followup" };
  }

  if (
    args.bridge.mode === "domain_continuity" &&
    /\b(apri|crea|salva|manda|invia|cerca|prendi)\b/.test(text)
  ) {
    return { mode: "execute_system_action", reason: "owner_action_language" };
  }

  return {
    mode: "produce_ready_output",
    reason: `bridge:${args.bridge.mode}`,
  };
}

function primaryMoveFor(args: {
  mode: NoraOwnerNextMoveMode;
  directorPlan: NoraDirectorResponsePlan;
}) {
  switch (args.mode) {
    case "ask_one_blocking_detail":
      return "Chiedi un solo dato bloccante e di' cosa farai appena arriva.";
    case "verify_sources":
      return "Dai una prima lettura operativa, poi verifica o dichiara le fonti disponibili.";
    case "protect_and_sequence":
      return "Metti in sicurezza il punto: cosa fare ora, cosa non confermare, quale verifica serve.";
    case "calculate_when_ready":
      return "Imposta il calcolo con formula e dati richiesti; calcola solo se i numeri sono presenti.";
    case "execute_system_action":
      return "Esegui l'azione se possibile; se manca un dato, chiedi solo quello.";
    case "produce_ready_output":
      return "Produci subito un output utile, non chiedere prima il formato.";
    case "off":
    default:
      return args.directorPlan.decisionLine;
  }
}

function outputShapeFor(mode: NoraOwnerNextMoveMode) {
  switch (mode) {
    case "ask_one_blocking_detail":
      return "1 riga cosa ho capito, 1 domanda, 1 riga cosa preparo dopo.";
    case "verify_sources":
      return "risposta operativa breve, poi 'Da verificare' o 'Da dove arriva' solo se serve.";
    case "protect_and_sequence":
      return "presidio immediato, limite chiaro, controllo concreto.";
    case "calculate_when_ready":
      return "formula, tabella se ci sono dati, dato mancante se manca.";
    case "execute_system_action":
      return "azione fatta oppure richiesta del dato mancante.";
    case "produce_ready_output":
      return "bozza, checklist, messaggio, procedura breve o piano pratico gia utilizzabile.";
    case "off":
    default:
      return "risposta breve con prossima mossa concreta.";
  }
}

function oneQuestionRuleFor(mode: NoraOwnerNextMoveMode) {
  if (mode === "produce_ready_output") {
    return "Non fare domande prima dell'output; al massimo chiudi proponendo una trasformazione utile.";
  }
  if (mode === "execute_system_action") {
    return "Se serve, chiedi solo il dato che impedisce l'azione.";
  }
  return "Una domanda sola solo se blocca davvero la prossima mossa.";
}

function closingRuleFor(mode: NoraOwnerNextMoveMode) {
  switch (mode) {
    case "verify_sources":
      return "Chiudi con cosa si puo verificare subito o con la fonte mancante.";
    case "protect_and_sequence":
      return "Chiudi con il controllo da fare prima di dare conferma.";
    case "calculate_when_ready":
      return "Chiudi chiedendo il dato numerico mancante o indicando il margine se calcolabile.";
    case "execute_system_action":
      return "Chiudi con azione completata o dato mancante.";
    case "produce_ready_output":
      return "Chiudi con una proposta naturale: checklist, messaggio pronto, procedura staff o piano breve.";
    case "ask_one_blocking_detail":
    case "off":
    default:
      return "Chiudi senza formule generiche.";
  }
}

function forbiddenMovesFor(mode: NoraOwnerNextMoveMode) {
  const common = [
    "non chiedere il formato se puoi gia produrre una prima versione utile",
    "non rispondere con un menu di categorie",
    "non usare parole tecniche interne",
    "non inventare dati, fonti, costi o regole",
  ];

  if (mode === "protect_and_sequence") {
    return [...common, "non dare via libera su temi regolati senza verifica"];
  }

  if (mode === "calculate_when_ready") {
    return [...common, "non calcolare con numeri mancanti"];
  }

  return common;
}

function buildPromptBlock(move: NoraOwnerNextMove) {
  if (!move.shouldUse) return "";

  return [
    "NORA_OWNER_NEXT_MOVE_V1",
    `- mode: ${move.mode}`,
    `- reason: ${move.reason}`,
    `- Mossa primaria: ${move.primaryMove}`,
    `- Forma output: ${move.outputShape}`,
    `- Domanda: ${move.oneQuestionRule}`,
    `- Chiusura: ${move.closingRule}`,
    "- Da evitare:",
    ...move.forbiddenMoves.map((line) => `  - ${line}`),
    "- Regola: quando l'obiettivo e chiaro, Nora produce qualcosa di utile prima di chiedere preferenze.",
    "- Questo blocco non autorizza azioni automatiche, salvataggi, invii o dati inventati.",
  ].join("\n");
}

export function buildNoraOwnerNextMove(args: {
  userMessage: string;
  bridge: NoraDomainDirectorBridge;
  directorPlan: NoraDirectorResponsePlan;
  answerQuality: NoraAnswerQualityContract;
}): NoraOwnerNextMove {
  const { mode, reason } = resolveMode({
    userMessage: args.userMessage,
    bridge: args.bridge,
    answerQuality: args.answerQuality,
  });
  const shouldUse = mode !== "off";
  const move: NoraOwnerNextMove = {
    shouldUse,
    version: "N.owner.next_move.1",
    mode,
    reason,
    primaryMove: primaryMoveFor({
      mode,
      directorPlan: args.directorPlan,
    }),
    outputShape: outputShapeFor(mode),
    oneQuestionRule: oneQuestionRuleFor(mode),
    closingRule: closingRuleFor(mode),
    forbiddenMoves: forbiddenMovesFor(mode),
    promptBlock: "",
    summary: shouldUse
      ? `owner_next_move:${mode}:${reason}`
      : "owner_next_move:off",
  };

  return {
    ...move,
    promptBlock: buildPromptBlock(move),
  };
}
