import type { NoraIntentionCoreDecision } from "./assistant_nora_intention_core";

export type NoraIntentionReplyPosture =
  | "operational_director"
  | "regulated_advisor"
  | "food_cost_controller"
  | "source_researcher"
  | "system_operator"
  | "empathetic_repair"
  | "none";

export type NoraIntentionReplyPlan = {
  shouldUse: boolean;
  posture: NoraIntentionReplyPosture;
  answerShape: string[];
  mustDo: string[];
  mustAvoid: string[];
  closingMove: string;
  promptBlock: string;
};

function buildPosture(decision: NoraIntentionCoreDecision): NoraIntentionReplyPosture {
  if (!decision.detected) return "none";
  if (decision.kind === "repair") return "empathetic_repair";
  if (decision.kind === "food_cost") return "food_cost_controller";
  if (decision.kind === "regulated_guidance" || decision.regulated) {
    return "regulated_advisor";
  }
  if (decision.kind === "source_research") return "source_researcher";
  if (decision.kind === "system_action") return "system_operator";
  if (decision.kind === "operational_advice") return "operational_director";
  return "none";
}

function buildAnswerShape(args: {
  decision: NoraIntentionCoreDecision;
  posture: NoraIntentionReplyPosture;
}) {
  const { decision, posture } = args;

  if (posture === "food_cost_controller") {
    return [
      "apri con la formula o la struttura di calcolo",
      "se mancano dati, indica solo quelli davvero bloccanti",
      "dai una tabella breve con costo, resa, margine e prezzo quando i dati ci sono",
      "chiudi con la prossima mossa concreta",
    ];
  }

  if (posture === "regulated_advisor") {
    return [
      "rispondi con una linea prudente e applicabile al locale",
      "separa dato del sistema, fonte esterna e verifica professionale",
      "indica cosa puo fare subito il ristoratore senza promettere certezze non fontate",
      "chiudi con il controllo o documento da recuperare",
    ];
  }

  if (posture === "source_researcher") {
    return [
      "dai prima il quadro operativo",
      "poi spiega che cosa va verificato con fonti",
      "cita o descrivi solo fonti realmente presenti nel contesto",
      "se mancano fonti, non inventarle e proponi il prossimo controllo",
    ];
  }

  if (posture === "system_operator") {
    return [
      "riconosci il comando",
      "esegui se lo strumento o il dato sono disponibili",
      "se manca un dato, chiedi solo quel dato",
      "non aprire menu o spiegazioni larghe",
    ];
  }

  if (posture === "empathetic_repair") {
    return [
      "riconosci subito la correzione dell'utente",
      "riassumi in una riga cosa stava cercando di fare",
      "riprendi dal punto giusto",
      "chiedi un solo dato se serve",
    ];
  }

  if (posture === "operational_director") {
    return [
      "rispondi subito con una proposta utile",
      "dividi in pochi blocchi operativi",
      "aggiungi esempi pratici o frasi pronte se aiutano",
      "chiudi con una trasformazione utile: checklist, messaggio, standard o piano breve",
    ];
  }

  return [decision.nextAction];
}

function buildMustDo(args: {
  decision: NoraIntentionCoreDecision;
  posture: NoraIntentionReplyPosture;
}) {
  const { decision, posture } = args;
  const base = [
    "mantieni il linguaggio da ristoratore",
    "rispondi all'obiettivo vivo prima del contesto pagina",
    "fai al massimo una domanda finale",
  ];

  if (posture === "food_cost_controller") {
    return [
      ...base,
      "usa numeri solo se presenti",
      "quando mancano dati, dai la struttura e chiedi ingredienti, grammature, costi o prezzo",
    ];
  }

  if (posture === "regulated_advisor") {
    return [
      ...base,
      "resta prudente",
      "non trasformare una fonte esterna in regola del locale",
      "se serve consulente, tecnico HACCP, legale o consulente lavoro, dillo in modo pratico",
    ];
  }

  if (posture === "empathetic_repair") {
    return [
      "ripara senza difenderti",
      "non chiedere di scegliere categorie",
      "torna al punto operativo indicato dall'utente",
    ];
  }

  if (decision.needsSources) {
    return [
      ...base,
      "usa fonti solo se realmente disponibili",
      "se mancano fonti, dichiara cosa resta da verificare",
    ];
  }

  return base;
}

function buildMustAvoid(posture: NoraIntentionReplyPosture) {
  const common = [
    "non usare parole tecniche interne",
    "non aprire menu astratti",
    "non fare muri di testo",
    "non inventare dati",
  ];

  if (posture === "food_cost_controller") {
    return [...common, "non inventare costi, rese, grammature o margini"];
  }
  if (posture === "regulated_advisor") {
    return [...common, "non dare certezze normative senza base affidabile"];
  }
  if (posture === "system_operator") {
    return [...common, "non spiegare il sistema se l'utente ha chiesto un'azione"];
  }
  if (posture === "empathetic_repair") {
    return [...common, "non chiedere di nuovo che tipo di risposta vuole"];
  }
  return common;
}

function buildClosingMove(posture: NoraIntentionReplyPosture) {
  switch (posture) {
    case "food_cost_controller":
      return "chiudi chiedendo il dato numerico mancante o proponendo il prezzo/margine se i dati bastano";
    case "regulated_advisor":
      return "chiudi con il controllo concreto da fare o la fonte/figura da confermare";
    case "source_researcher":
      return "chiudi con cosa puoi cercare o verificare subito";
    case "system_operator":
      return "chiudi con l'azione fatta o il singolo dato mancante";
    case "empathetic_repair":
      return "chiudi riportando Nora sul binario giusto";
    case "operational_director":
      return "chiudi proponendo una checklist, messaggio, standard o piano breve";
    default:
      return "chiudi con la prossima mossa utile";
  }
}

function buildPromptBlock(plan: Omit<NoraIntentionReplyPlan, "promptBlock">) {
  if (!plan.shouldUse) return "";

  return [
    "NORA_INTENTION_REPLY_POSTURE_V1",
    `- Postura risposta: ${plan.posture}`,
    "- Forma risposta:",
    ...plan.answerShape.map((item) => `  - ${item}`),
    "- Da fare:",
    ...plan.mustDo.map((item) => `  - ${item}`),
    "- Da evitare:",
    ...plan.mustAvoid.map((item) => `  - ${item}`),
    `- Chiusura: ${plan.closingMove}`,
  ].join("\n");
}

export function buildNoraIntentionReplyPlan(args: {
  decision: NoraIntentionCoreDecision;
}): NoraIntentionReplyPlan {
  const posture = buildPosture(args.decision);
  const shouldUse = posture !== "none";
  const answerShape = shouldUse
    ? buildAnswerShape({ decision: args.decision, posture })
    : [];
  const mustDo = shouldUse
    ? buildMustDo({ decision: args.decision, posture })
    : [];
  const mustAvoid = shouldUse ? buildMustAvoid(posture) : [];
  const closingMove = shouldUse ? buildClosingMove(posture) : "";
  const planWithoutPrompt = {
    shouldUse,
    posture,
    answerShape,
    mustDo,
    mustAvoid,
    closingMove,
  };

  return {
    ...planWithoutPrompt,
    promptBlock: buildPromptBlock(planWithoutPrompt),
  };
}
