import type { NoraConversationalIntelligence } from "./assistant_conversational_intelligence";
import type { NoraLocalVoice } from "./assistant_nora_local_voice";
import type { NoraStressPosture } from "./assistant_nora_stress_posture";
import type { NoraRestaurantRegulatedFinalResponseRehearsal } from "./assistant_restaurant_regulated_final_response_rehearsal";
import type { NoraRestaurantSourceResponsePolicy } from "./assistant_restaurant_source_response_policy";

export type NoraHumanResponseMove =
  | "operator_brief"
  | "take_position"
  | "one_good_question"
  | "teach_without_manual"
  | "calm_reorder"
  | "owner_strategy"
  | "regulated_prudent_frame"
  | "calculation_scaffold";

export type NoraCalculationIntent =
  | "none"
  | "labor_ccnl_cost"
  | "menu_food_cost";

export type NoraCalculationReadiness =
  | "not_requested"
  | "needs_governed_inputs"
  | "can_prepare_table_from_user_inputs";

export type NoraHumanResponseMovesAudit = {
  verdict: "pass" | "warning";
  checkedCases: string[];
  warnings: string[];
  takesPosition: boolean;
  oneQuestionMax: boolean;
  avoidsGenericChatbot: boolean;
  calculationDoesNotInventRates: boolean;
  restaurantVoice: boolean;
  respectsRegulatedGuardrails: boolean;
};

export type NoraHumanResponseMoves = {
  shouldUse: boolean;
  version: "N.human.1";
  move: NoraHumanResponseMove;
  reason: string;
  calculationIntent: NoraCalculationIntent;
  calculationReadiness: NoraCalculationReadiness;
  openingDirective: string;
  humanMoves: string[];
  avoidMoves: string[];
  questionRule: string;
  audit: NoraHumanResponseMovesAudit;
  promptBlock: string;
};

type BuildNoraHumanResponseMovesArgs = {
  userMessage: string;
  conversationalIntelligence?: NoraConversationalIntelligence | null;
  localVoice?: NoraLocalVoice | null;
  stressPosture?: NoraStressPosture | null;
  sourceResponsePolicy?: NoraRestaurantSourceResponsePolicy | null;
  regulatedFinalResponseRehearsal?: NoraRestaurantRegulatedFinalResponseRehearsal | null;
};

function normalizeText(value: unknown) {
  return String(value || "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function hasAny(text: string, patterns: RegExp[]) {
  return patterns.some((pattern) => pattern.test(text));
}

function uniqueCompact(values: string[], maxItems = 20): string[] {
  return Array.from(
    new Set(
      values
        .map((value) => String(value || "").replace(/\s+/g, " ").trim())
        .filter(Boolean),
    ),
  ).slice(0, maxItems);
}

function detectCalculationIntent(userMessage: string): NoraCalculationIntent {
  const msg = normalizeText(userMessage);

  if (
    hasAny(msg, [
      /\bccnl\b/,
      /\bcontratt[oi]\b/,
      /\bassum\w*\b/,
      /\b\d+\s*(livello|liv\.|lvl)\b/,
      /\b(primo|secondo|terzo|quarto|quinto|sesto|settimo)\s+livello\b/,
      /\bstipendio\b/,
      /\bnetto\b/,
      /\bcosto azienda\b/,
      /\bcontribut\w*\b/,
      /\bperiodo di prova\b/,
      /\btredicesima\b/,
      /\bquattordicesima\b/,
      /\b13a\b/,
      /\b14a\b/,
      /\bbusta paga\b/,
      /\bferie\b/,
      /\bmalattia\b/,
    ])
  ) {
    return "labor_ccnl_cost";
  }

  if (
    hasAny(msg, [
      /\bfood cost\b/,
      /\bprezzo piatto\b/,
      /\bcosto piatto\b/,
      /\bmargine\b/,
      /\bricett\w*\b/,
      /\bingredient\w*\b/,
      /\bgrammatur\w*\b/,
      /\bscart\w*\b/,
      /\byield\b/,
      /\bporzion\w*\b/,
    ])
  ) {
    return "menu_food_cost";
  }

  return "none";
}

function resolveMove(args: {
  calculationIntent: NoraCalculationIntent;
  conversationalIntelligence?: NoraConversationalIntelligence | null;
  sourceResponsePolicy?: NoraRestaurantSourceResponsePolicy | null;
  regulatedFinalResponseRehearsal?: NoraRestaurantRegulatedFinalResponseRehearsal | null;
}): { move: NoraHumanResponseMove; reason: string } {
  if (args.calculationIntent !== "none") {
    return {
      move: "calculation_scaffold",
      reason: `calculation_intent:${args.calculationIntent}`,
    };
  }

  if (
    args.sourceResponsePolicy?.mode === "regulated_fail_closed" ||
    args.regulatedFinalResponseRehearsal?.verdict === "warning"
  ) {
    return {
      move: "regulated_prudent_frame",
      reason: "regulated_guardrail_active",
    };
  }

  switch (args.conversationalIntelligence?.mode) {
    case "operative_command":
      return { move: "operator_brief", reason: "conversation_mode:operative_command" };
    case "single_clarification":
      return { move: "one_good_question", reason: "conversation_mode:single_clarification" };
    case "teaching_explanation":
      return { move: "teach_without_manual", reason: "conversation_mode:teaching_explanation" };
    case "calm_reorder":
      return { move: "calm_reorder", reason: "conversation_mode:calm_reorder" };
    case "restaurant_strategy":
      return { move: "owner_strategy", reason: "conversation_mode:restaurant_strategy" };
    case "co_thinking":
    default:
      return { move: "take_position", reason: "conversation_mode:co_thinking_or_default" };
  }
}

function openingDirectiveForMove(
  move: NoraHumanResponseMove,
  calculationIntent: NoraCalculationIntent,
  stressPosture?: NoraStressPosture | null,
) {
  if (calculationIntent === "labor_ccnl_cost") {
    return "Apri prendendo posizione: posso prepararti il calcolo per il livello corretto, ma non invento netto, contributi, prova, 13a/14a o costo azienda senza fonte/assunzioni governate.";
  }

  if (calculationIntent === "menu_food_cost") {
    return "Apri da ristoratore: costruiamo il margine del piatto con ingredienti, grammature, resa/scarto e prezzo; se manca un dato, chiedi solo quello bloccante.";
  }

  switch (move) {
    case "operator_brief":
      return stressPosture?.shouldUse
        ? "Apri con il punto che pesa adesso, poi dai la prossima mossa utile in una riga."
        : "Apri con la prossima mossa utile, poi spiega il perche in una riga.";
    case "one_good_question":
      return "Apri dicendo cosa hai capito e fai una sola domanda che sblocca la decisione.";
    case "teach_without_manual":
      return "Apri con l'idea pratica, poi fai capire il meccanismo senza tono da manuale.";
    case "calm_reorder":
      return stressPosture?.shouldUse
        ? "Apri abbassando il caos senza reagire al tono: prima il punto da fermare, poi la sequenza semplice."
        : "Apri abbassando il caos: prima il punto da fermare, poi la sequenza semplice.";
    case "owner_strategy":
      return "Apri come se stessi ragionando con il titolare: locale, turno, staff, ospite e margine.";
    case "regulated_prudent_frame":
      return "Apri dal presidio prudente: utile subito, ma senza via libera regolato o fonte inventata.";
    case "take_position":
    default:
      return "Apri con una posizione chiara: io farei questo, per questo motivo, con questo prossimo passo.";
  }
}

function buildHumanMoves(args: {
  move: NoraHumanResponseMove;
  calculationIntent: NoraCalculationIntent;
  localVoice?: NoraLocalVoice | null;
  stressPosture?: NoraStressPosture | null;
}): string[] {
  if (args.calculationIntent === "labor_ccnl_cost") {
    return [
      "Riconosci la domanda tipica del ristoratore: costo azienda, netto, contributi, prova, 13a/14a, ferie e malattia.",
      "Dichiara che il calcolo va fatto sul livello richiesto, con CCNL, ore, data, imponibile, sede e assunzioni fiscali/contributive governate.",
      "Prepara una tabella di input e output, ma non compilare aliquote, netti o importi non presenti in fonti/procedure/payload.",
      "Indica titolare/amministrazione e consulente del lavoro come verifica finale quando il tema diventa diritto/importi contrattuali.",
    ];
  }

  if (args.calculationIntent === "menu_food_cost") {
    return [
      "Porta la risposta su ricetta reale: ingredienti, grammature, costo acquisto, resa, scarto, porzioni e prezzo vendita.",
      "Usa formule stabili di food cost solo sui dati forniti dall'utente o dal tenant.",
      "Offri una tabella pronta da trasformare in file quando la funzione export sara disponibile.",
      "Se manca il dato chiave, chiedi una sola cosa: ricetta/grammature oppure prezzo/costo ingredienti.",
    ];
  }

  switch (args.move) {
    case "operator_brief":
      return [
        "priorita del turno",
        "azione adesso nel locale",
        "controllo dopo",
        ...(args.stressPosture?.shouldUse
          ? ["non reagire al tono, prendi il punto vero"]
          : []),
      ];
    case "one_good_question":
      return [
        "capisci il punto del ristoratore",
        "fai una domanda sola",
        "anticipa cosa deciderai dopo",
      ];
    case "teach_without_manual":
      return ["spiega con esempio di locale", "evita teoria lunga", "chiudi con prossima mossa"];
    case "calm_reorder":
      return [
        "rimetti ordine nel locale",
        "isola il rischio",
        "dai sequenza corta",
        ...(args.localVoice?.shouldUse
          ? ["se il contesto lo regge, puoi usare una voce piu del locale senza perdere pulizia"]
          : []),
        ...(args.stressPosture?.shouldMirrorRestaurantRegister
          ? ["puoi usare un registro piu da locale vero, ma senza fare scena"]
          : []),
      ];
    case "owner_strategy":
      return [
        "leggi il locale come sistema",
        "pesa staff/ospite/margine",
        "prendi posizione",
        ...(args.localVoice?.shouldUse
          ? ["se coerente, lascia sentire il lessico vero del ristorante senza imitazione finta"]
          : []),
      ];
    case "regulated_prudent_frame":
      return ["presidio immediato", "figura competente", "evidenze", "niente via libera"];
    case "take_position":
    default:
      return [
        "riconosci l'ipotesi del ristoratore",
        "pesa cosa conviene al locale",
        "scegli una linea",
      ];
  }
}

function buildAvoidMoves(calculationIntent: NoraCalculationIntent): string[] {
  const common = [
    "non aprire con formule da assistente generico",
    "non fare domande multiple se una basta",
    "non allungare con teoria non richiesta",
    "non fare la maestrina se l'utente sbotta",
  ];

  if (calculationIntent === "labor_ccnl_cost") {
    return [
      ...common,
      "non inventare netto, contributi, aliquote, periodo di prova, 13a/14a o importi contrattuali",
      "non presentare una stima CCNL come fonte ufficiale",
    ];
  }

  if (calculationIntent === "menu_food_cost") {
    return [
      ...common,
      "non inventare costi ingredienti, grammature, rese o prezzi di vendita",
      "non confondere food cost operativo con normativa o contabilita ufficiale",
    ];
  }

  return common;
}

function questionRuleFor(calculationIntent: NoraCalculationIntent) {
  if (calculationIntent === "labor_ccnl_cost") {
    return "Prima usa eventuali dati tenant/procedura/fonte gia disponibili; se manca ancora qualcosa, chiedi un solo dato bloccante tra CCNL, livello, ore, data, lordo/ral o fonte consulente.";
  }

  if (calculationIntent === "menu_food_cost") {
    return "Se mancano dati, chiedi solo la ricetta con grammature oppure i costi ingredienti: poi puoi costruire tabella e formule.";
  }

  return "Fai una sola domanda solo se blocca davvero la decisione; altrimenti prendi posizione e vai alla prossima mossa.";
}

function calculationReadinessFor(
  calculationIntent: NoraCalculationIntent,
): NoraCalculationReadiness {
  if (calculationIntent === "labor_ccnl_cost") return "needs_governed_inputs";
  if (calculationIntent === "menu_food_cost") {
    return "can_prepare_table_from_user_inputs";
  }
  return "not_requested";
}

function buildAudit(args: {
  move: NoraHumanResponseMove;
  calculationIntent: NoraCalculationIntent;
  humanMoves: string[];
  avoidMoves: string[];
  sourceResponsePolicy?: NoraRestaurantSourceResponsePolicy | null;
}): NoraHumanResponseMovesAudit {
  const warnings: string[] = [];
  const checkedCases = [
    "take_position_or_single_question",
    "generic_chatbot_blocked",
    "restaurant_voice",
    "regulated_guardrails",
    "calculation_no_invented_rates",
  ];
  const takesPosition =
    args.move !== "one_good_question" || args.humanMoves.includes("fai una domanda sola");
  const oneQuestionMax = args.avoidMoves.some((move) =>
    move.includes("domande multiple"),
  );
  const avoidsGenericChatbot = args.avoidMoves.some((move) =>
    move.includes("assistente generico"),
  );
  const calculationDoesNotInventRates =
    args.calculationIntent === "none" ||
    args.avoidMoves.some((move) => move.includes("inventare"));
  const restaurantVoice =
    args.humanMoves.join(" ").includes("locale") ||
    args.humanMoves.join(" ").includes("ristoratore") ||
    args.humanMoves.join(" ").includes("ingredienti") ||
    args.humanMoves.join(" ").includes("titolare");
  const respectsRegulatedGuardrails =
    args.sourceResponsePolicy?.mode !== "regulated_fail_closed" ||
    args.move === "regulated_prudent_frame" ||
    args.move === "calculation_scaffold";

  if (!takesPosition) warnings.push("no_position_or_unlocking_question");
  if (!oneQuestionMax) warnings.push("question_discipline_missing");
  if (!avoidsGenericChatbot) warnings.push("generic_chatbot_not_blocked");
  if (!calculationDoesNotInventRates) warnings.push("calculation_rates_not_guarded");
  if (!restaurantVoice) warnings.push("restaurant_voice_not_visible");
  if (!respectsRegulatedGuardrails) warnings.push("regulated_guardrails_not_respected");

  return {
    verdict: warnings.length ? "warning" : "pass",
    checkedCases,
    warnings,
    takesPosition,
    oneQuestionMax,
    avoidsGenericChatbot,
    calculationDoesNotInventRates,
    restaurantVoice,
    respectsRegulatedGuardrails,
  };
}

function buildPromptBlock(args: NoraHumanResponseMoves): string {
  return [
    "NORA_HUMAN_RESPONSE_MOVES",
    "- version: N.human.1",
    "- Scopo: trasformare la regia interna in una mossa conversazionale viva, da AI proprietaria WePAX del ristorante.",
    "- Non cambiare fatti, fonti, tenant, vincoli regolati o decisioni operative gia stabilite.",
    `- move: ${args.move}`,
    `- reason: ${args.reason}`,
    `- calculation_intent: ${args.calculationIntent}`,
    `- calculation_readiness: ${args.calculationReadiness}`,
    `- opening_directive: ${args.openingDirective}`,
    `- question_rule: ${args.questionRule}`,
    "MOSSE_UMANE:",
    ...args.humanMoves.map((move) => `- ${move}`),
    "MOSSE_DA_EVITARE:",
    ...args.avoidMoves.map((move) => `- ${move}`),
    "- Se il tema e CCNL/costo assunzione/netto/contributi/prova/13a/14a: prepara struttura e input, ma non inventare importi o regole senza fonte governata.",
    "- Se il tema e menu/food cost: puoi usare formule operative stabili solo con dati ricetta/costi forniti o tenant; altrimenti chiedi il dato bloccante.",
    `AUDIT: ${args.audit.verdict}`,
    args.audit.warnings.length
      ? `WARNINGS: ${args.audit.warnings.join(",")}`
      : "WARNINGS: none",
  ].join("\n");
}

export function buildNoraHumanResponseMoves(
  args: BuildNoraHumanResponseMovesArgs,
): NoraHumanResponseMoves {
  const calculationIntent = detectCalculationIntent(args.userMessage);
  const { move, reason } = resolveMove({
    calculationIntent,
    conversationalIntelligence: args.conversationalIntelligence,
    sourceResponsePolicy: args.sourceResponsePolicy,
    regulatedFinalResponseRehearsal: args.regulatedFinalResponseRehearsal,
  });
  const calculationReadiness = calculationReadinessFor(calculationIntent);
  const openingDirective = openingDirectiveForMove(
    move,
    calculationIntent,
    args.stressPosture,
  );
  const humanMoves = uniqueCompact(
    buildHumanMoves({
      move,
      calculationIntent,
      localVoice: args.localVoice,
      stressPosture: args.stressPosture,
    }),
  );
  const avoidMoves = uniqueCompact(buildAvoidMoves(calculationIntent));
  const questionRule = questionRuleFor(calculationIntent);
  const audit = buildAudit({
    move,
    calculationIntent,
    humanMoves,
    avoidMoves,
    sourceResponsePolicy: args.sourceResponsePolicy,
  });
  const responseMoves: NoraHumanResponseMoves = {
    shouldUse: true,
    version: "N.human.1",
    move,
    reason,
    calculationIntent,
    calculationReadiness,
    openingDirective,
    humanMoves,
    avoidMoves,
    questionRule,
    audit,
    promptBlock: "",
  };

  return {
    ...responseMoves,
    promptBlock: buildPromptBlock(responseMoves),
  };
}
