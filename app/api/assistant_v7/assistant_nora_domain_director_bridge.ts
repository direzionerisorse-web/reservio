import type { NoraDomainWorkingMemoryDecision } from "./assistant_nora_domain_working_memory";
import type { NoraAnswerQualityContract } from "./assistant_nora_answer_quality_contract";
import type { NoraDirectorResponsePlan } from "./assistant_nora_director_response_plan";
import type { NoraReasoningCompass } from "./assistant_nora_reasoning_compass";

export type NoraDomainDirectorBridgeMode =
  | "domain_continuity"
  | "regulated_presidio"
  | "food_cost_workbench"
  | "source_followup"
  | "operational_owner_counsel"
  | "off";

export type NoraDomainDirectorBridge = {
  shouldUse: boolean;
  version: "N.domain.director_bridge.1";
  mode: NoraDomainDirectorBridgeMode;
  reason: string;
  continuityLine: string;
  directorLine: string;
  answerQualityLine: string;
  reasoningLine: string;
  forbiddenMoves: string[];
  promptBlock: string;
  summary: string;
};

function resolveMode(
  memory: NoraDomainWorkingMemoryDecision | null | undefined,
): { mode: NoraDomainDirectorBridgeMode; reason: string } {
  const item = memory?.active || null;
  if (!item) return { mode: "off", reason: "no_domain_working_memory" };

  if (item.regulated) {
    return { mode: "regulated_presidio", reason: `domain:${item.domain}` };
  }

  if (item.domain === "food_cost_menu") {
    return { mode: "food_cost_workbench", reason: "domain:food_cost_menu" };
  }

  if (item.needsSources || item.kind === "source_research") {
    return { mode: "source_followup", reason: `kind:${item.kind}` };
  }

  if (
    item.posture === "operational_director" ||
    item.kind === "operational_advice"
  ) {
    return {
      mode: "operational_owner_counsel",
      reason: `posture:${item.posture}`,
    };
  }

  return { mode: "domain_continuity", reason: `domain:${item.domain}` };
}

function buildContinuityLine(
  memory: NoraDomainWorkingMemoryDecision | null | undefined,
) {
  const item = memory?.active || null;
  if (!item) return "Nessuna area viva da portare nella risposta.";

  const goals = item.goalLabels.slice(-2).join(" | ");
  return goals
    ? `Resta sull'area ${item.domain}: ${goals}.`
    : `Resta sull'area ${item.domain} senza chiedere categorie astratte.`;
}

function buildDirectorLine(args: {
  mode: NoraDomainDirectorBridgeMode;
  directorPlan: NoraDirectorResponsePlan;
}) {
  if (args.mode === "regulated_presidio") {
    return "Il piano direttore deve proteggere il vero: azione pratica, fonte/procedura da verificare e nessun via libera se manca base.";
  }
  if (args.mode === "food_cost_workbench") {
    return "Il piano direttore deve lavorare su dati, formula e margine: struttura subito, numeri solo se presenti.";
  }
  if (args.mode === "source_followup") {
    return "Il piano direttore deve separare consiglio operativo e fonti disponibili, senza inventare citazioni.";
  }
  if (args.mode === "operational_owner_counsel") {
    return "Il piano direttore deve prendere posizione e proporre una mossa utile da locale.";
  }
  return args.directorPlan.decisionLine;
}

function buildAnswerQualityLine(args: {
  mode: NoraDomainDirectorBridgeMode;
  answerQuality: NoraAnswerQualityContract;
}) {
  if (args.mode === "regulated_presidio") {
    return "La risposta deve essere prudente ma utile: cosa fare ora, cosa manca, chi o cosa conferma.";
  }
  if (args.mode === "food_cost_workbench") {
    return "La risposta deve essere numerica solo quando puo esserlo: se manca un dato, una sola richiesta mirata.";
  }
  if (args.mode === "operational_owner_counsel") {
    return "La risposta deve parlare come una direttrice: scelta consigliata, motivo pratico, prossima mossa.";
  }
  if (args.mode === "source_followup") {
    return "La risposta deve dare prima il quadro utile e poi il punto fonti, senza stile accademico.";
  }
  return args.answerQuality.openingRule;
}

function buildReasoningLine(args: {
  mode: NoraDomainDirectorBridgeMode;
  reasoningCompass: NoraReasoningCompass;
}) {
  if (args.mode === "regulated_presidio") {
    return "Ragiona per presidio: rischio, evidenza, controllo, poi azione consentita.";
  }
  if (args.mode === "food_cost_workbench") {
    return "Ragiona per margine: costo reale, resa, prezzo, rischio, dato mancante.";
  }
  if (args.mode === "source_followup") {
    return "Ragiona per affidabilita: fonte reale presente, fonte mancante o verifica successiva.";
  }
  if (args.mode === "operational_owner_counsel") {
    return "Ragiona per servizio: ospite, sala, cucina, staff, margine e ritmo.";
  }
  return args.reasoningCompass.positionRule;
}

function buildForbiddenMoves(mode: NoraDomainDirectorBridgeMode) {
  const common = [
    "non ripartire chiedendo che tipo di risposta vuole",
    "non trattare la pagina aperta come obiettivo se l'area viva dice altro",
    "non usare parole tecniche interne nella risposta finale",
    "non inventare dati, fonti, costi o regole del locale",
  ];

  if (mode === "regulated_presidio") {
    return [
      ...common,
      "non dare conferme normative o sanitarie senza base affidabile",
    ];
  }

  if (mode === "food_cost_workbench") {
    return [...common, "non riempire costi, rese o grammature mancanti"];
  }

  return common;
}

function buildPromptBlock(bridge: NoraDomainDirectorBridge) {
  if (!bridge.shouldUse) return "";

  return [
    "NORA_DOMAIN_DIRECTOR_BRIDGE_V1",
    `- mode: ${bridge.mode}`,
    `- reason: ${bridge.reason}`,
    `- Continuita: ${bridge.continuityLine}`,
    `- Regia: ${bridge.directorLine}`,
    `- Qualita risposta: ${bridge.answerQualityLine}`,
    `- Ragionamento: ${bridge.reasoningLine}`,
    "- Da evitare:",
    ...bridge.forbiddenMoves.map((line) => `  - ${line}`),
    "- Regola: se memoria di dominio, piano direttore, qualita e bussola tirano in direzioni diverse, prevale l'area viva con i confini di verita.",
    "- Questo blocco non aggiunge dati e non rende vera una fonte: allinea solo la risposta.",
  ].join("\n");
}

export function buildNoraDomainDirectorBridge(args: {
  domainWorkingMemory?: NoraDomainWorkingMemoryDecision | null;
  directorPlan: NoraDirectorResponsePlan;
  answerQuality: NoraAnswerQualityContract;
  reasoningCompass: NoraReasoningCompass;
}): NoraDomainDirectorBridge {
  const { mode, reason } = resolveMode(args.domainWorkingMemory);
  const shouldUse = mode !== "off";
  const bridge: NoraDomainDirectorBridge = {
    shouldUse,
    version: "N.domain.director_bridge.1",
    mode,
    reason,
    continuityLine: buildContinuityLine(args.domainWorkingMemory),
    directorLine: buildDirectorLine({
      mode,
      directorPlan: args.directorPlan,
    }),
    answerQualityLine: buildAnswerQualityLine({
      mode,
      answerQuality: args.answerQuality,
    }),
    reasoningLine: buildReasoningLine({
      mode,
      reasoningCompass: args.reasoningCompass,
    }),
    forbiddenMoves: buildForbiddenMoves(mode),
    promptBlock: "",
    summary: shouldUse
      ? `domain_director_bridge:${mode}:${reason}`
      : "domain_director_bridge:off",
  };

  return {
    ...bridge,
    promptBlock: buildPromptBlock(bridge),
  };
}
