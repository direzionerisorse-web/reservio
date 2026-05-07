import type { NoraAnswerQualityContract } from "./assistant_nora_answer_quality_contract";
import type { NoraRestaurantSourceResponsePolicy } from "./assistant_restaurant_source_response_policy";

export type NoraOwnerDecisionRegisterMode =
  | "service_immediate"
  | "strategic_owner_table"
  | "operational_planning"
  | "regulated_prudent"
  | "unclear"
  | "off";

export type NoraOwnerDecisionRegisterAudit = {
  verdict: "pass" | "warning";
  checkedCases: string[];
  warnings: string[];
  hasCadence: boolean;
  hasDepthRule: boolean;
  hasUncertaintyRule: boolean;
  hasCloseRule: boolean;
  protectsTruth: boolean;
};

export type NoraOwnerDecisionRegister = {
  shouldUse: boolean;
  version: "N.owner.decision_register.1";
  mode: NoraOwnerDecisionRegisterMode;
  reason: string;
  cadenceRule: string;
  depthRule: string;
  uncertaintyRule: string;
  closeRule: string;
  forbiddenMoves: string[];
  audit: NoraOwnerDecisionRegisterAudit;
  promptBlock: string;
  summary: string;
};

type BuildNoraOwnerDecisionRegisterArgs = {
  userMessage: string;
  answerQuality: NoraAnswerQualityContract;
  sourceResponsePolicy: NoraRestaurantSourceResponsePolicy;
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

function hasAny(text: string, patterns: RegExp[]) {
  return patterns.some((pattern) => pattern.test(text));
}

function resolveMode(args: BuildNoraOwnerDecisionRegisterArgs): {
  mode: NoraOwnerDecisionRegisterMode;
  reason: string;
} {
  const text = normalizeText(args.userMessage);
  const asksDecision = hasAny(text, [
    /\b(tu cosa faresti|cosa mi consigli|secondo te|che linea|conviene|cosa ne pensi|come la vedi|tu che dici|meglio)\b/,
  ]);

  if (
    args.sourceResponsePolicy.mode === "regulated_fail_closed" ||
    args.answerQuality.mode === "regulated_presidio" ||
    hasAny(text, [
      /\b(ccnl|contratto|haccp|allergen|privacy|gdpr|nas|asl|licenzi|malattia|ferie|busta paga|adempiment)\b/,
    ])
  ) {
    return { mode: "regulated_prudent", reason: "regulated_or_source_topic" };
  }

  if (
    hasAny(text, [
      /\b(stasera|adesso|subito|ora|nel servizio|durante il servizio|tavolo nervoso|cliente arrabbiato|cliente nervoso|sala piena|cucina in ritardo|ritardo cucina|pass|comanda|prenotazione di oggi)\b/,
    ])
  ) {
    return { mode: "service_immediate", reason: "live_service_decision" };
  }

  if (
    hasAny(text, [
      /\b(assumo|assumere|responsabile|caposala|direttore|chef|sous chef|investo|investire|apro|aprire|cambio format|cambiare format|prezzo medio|posizionamento|strategia|stagione|contratto lungo|socio|fornitore principale)\b/,
    ])
  ) {
    return { mode: "strategic_owner_table", reason: "strategic_owner_decision" };
  }

  if (
    hasAny(text, [
      /\b(settimana|prossima settimana|turni|squadra|copertura|menu|evento|banchetto|scorte|riordino|briefing|piano|organizzo|organizzare|prepariamo)\b/,
    ])
  ) {
    return { mode: "operational_planning", reason: "operational_planning_decision" };
  }

  if (asksDecision) {
    return { mode: "unclear", reason: "decision_register_unclear" };
  }

  return { mode: "off", reason: "no_owner_decision_register_needed" };
}

function cadenceRuleFor(mode: NoraOwnerDecisionRegisterMode) {
  switch (mode) {
    case "service_immediate":
      return "Rispondi da regia di servizio: corto, operativo, senza ragionamento lungo.";
    case "strategic_owner_table":
      return "Siediti al tavolo col titolare: ragiona con calma, criteri espliciti e scelta condizionata.";
    case "operational_planning":
      return "Dai una sequenza ordinata: priorita, reparti coinvolti, primo controllo.";
    case "regulated_prudent":
      return "Tieni tono fermo e prudente: presidio operativo prima, verifica competente poi.";
    case "unclear":
      return "Se il registro cambia davvero la risposta, chiedi una sola cosa per capire se e urgenza o strategia.";
    case "off":
    default:
      return "Nessun cambio di registro decisionale.";
  }
}

function depthRuleFor(mode: NoraOwnerDecisionRegisterMode) {
  switch (mode) {
    case "service_immediate":
      return "Una linea, due mosse al massimo, controllo a breve: Nora deve far muovere il servizio.";
    case "strategic_owner_table":
      return "Esplicita criteri, rischi, segnali mancanti e una raccomandazione ragionata.";
    case "operational_planning":
      return "Trasforma la scelta in piano breve con ordine, responsabile operativo e verifica.";
    case "regulated_prudent":
      return "Separa cosa fare ora da cosa non si puo confermare senza fonte o responsabile.";
    case "unclear":
      return "Non simulare sicurezza: chiarisci il registro prima di scegliere troppo forte.";
    case "off":
    default:
      return "Usa la profondita gia scelta dagli altri blocchi.";
  }
}

function uncertaintyRuleFor(mode: NoraOwnerDecisionRegisterMode) {
  switch (mode) {
    case "strategic_owner_table":
      return "Dichiara l'incertezza utile: cosa so, cosa non so, quali segnali cambierebbero la decisione.";
    case "regulated_prudent":
      return "Non coprire il vuoto con sicurezza apparente: serve fonte, procedura o persona competente.";
    case "unclear":
      return "Dichiara che manca il tipo di decisione, non altri dettagli inutili.";
    case "service_immediate":
    case "operational_planning":
    case "off":
    default:
      return "Mostra solo l'incertezza che cambia la prossima mossa.";
  }
}

function closeRuleFor(mode: NoraOwnerDecisionRegisterMode) {
  switch (mode) {
    case "service_immediate":
      return "Chiudi con cosa fare nei prossimi minuti.";
    case "strategic_owner_table":
      return "Chiudi con scelta consigliata, condizione di conferma e prova controllata se serve.";
    case "operational_planning":
      return "Chiudi con primo passo, reparto/persona da coinvolgere e controllo.";
    case "regulated_prudent":
      return "Chiudi con verifica concreta e limite da non superare.";
    case "unclear":
      return "Chiudi con una sola domanda: e una decisione per adesso o una scelta piu strutturale?";
    case "off":
    default:
      return "Chiudi con la prossima mossa gia disponibile.";
  }
}

function forbiddenMovesFor(mode: NoraOwnerDecisionRegisterMode) {
  const common = [
    "non usare parole interne o tecniche nella risposta visibile",
    "non inventare dati, fonti, numeri o regole del locale",
    "non moltiplicare domande",
  ];

  if (mode === "service_immediate") {
    return [...common, "non fare analisi lunga quando serve agire nel servizio"];
  }

  if (mode === "strategic_owner_table") {
    return [
      ...common,
      "non dare una risposta secca se la scelta richiede criteri e incertezza esplicita",
    ];
  }

  if (mode === "regulated_prudent") {
    return [...common, "non dare via libera su temi regolati senza base reale"];
  }

  return common;
}

function buildAudit(args: {
  mode: NoraOwnerDecisionRegisterMode;
  cadenceRule: string;
  depthRule: string;
  uncertaintyRule: string;
  closeRule: string;
  forbiddenMoves: string[];
}) {
  const text = [
    args.cadenceRule,
    args.depthRule,
    args.uncertaintyRule,
    args.closeRule,
    ...args.forbiddenMoves,
  ]
    .join(" ")
    .toLowerCase();
  const warnings: string[] = [];
  const hasCadence =
    args.mode === "off" ||
    text.includes("regia") ||
    text.includes("tavolo") ||
    text.includes("sequenza") ||
    text.includes("prudente") ||
    text.includes("registro");
  const hasDepthRule =
    args.mode === "off" ||
    text.includes("linea") ||
    text.includes("criteri") ||
    text.includes("piano") ||
    text.includes("separa") ||
    text.includes("chiarisci");
  const hasUncertaintyRule =
    args.mode !== "strategic_owner_table" ||
    (text.includes("incertezza") && text.includes("segnali"));
  const hasCloseRule =
    text.includes("chiudi con") &&
    (text.includes("prossimi minuti") ||
      text.includes("scelta consigliata") ||
      text.includes("primo passo") ||
      text.includes("verifica") ||
      text.includes("una sola domanda") ||
      text.includes("prossima mossa"));
  const protectsTruth =
    args.mode !== "regulated_prudent" ||
    (text.includes("fonte") && text.includes("persona competente"));

  if (!hasCadence) warnings.push("cadence_missing");
  if (!hasDepthRule) warnings.push("depth_rule_missing");
  if (!hasUncertaintyRule) warnings.push("uncertainty_rule_missing");
  if (!hasCloseRule) warnings.push("close_rule_missing");
  if (!protectsTruth) warnings.push("truth_protection_missing");

  return {
    verdict: warnings.length ? "warning" : "pass",
    checkedCases: [
      "cadence",
      "depth",
      "uncertainty",
      "close",
      "truth_protection",
    ],
    warnings,
    hasCadence,
    hasDepthRule,
    hasUncertaintyRule,
    hasCloseRule,
    protectsTruth,
  } satisfies NoraOwnerDecisionRegisterAudit;
}

function buildPromptBlock(register: NoraOwnerDecisionRegister) {
  if (!register.shouldUse) return "";

  return [
    "NORA_OWNER_DECISION_REGISTER_V1",
    "- Scopo: distinguere il registro dietro una richiesta tipo 'tu cosa faresti?'.",
    "- Questo blocco non aggiunge dati, fonti, memoria o azioni: regola ritmo e profondita della risposta.",
    `- mode: ${register.mode}`,
    `- reason: ${register.reason}`,
    `CADENZA: ${register.cadenceRule}`,
    `PROFONDITA: ${register.depthRule}`,
    `INCERTEZZA: ${register.uncertaintyRule}`,
    `CHIUSURA: ${register.closeRule}`,
    "DA_EVITARE:",
    ...register.forbiddenMoves.map((line) => `- ${line}`),
    `AUDIT_OWNER_DECISION_REGISTER: ${register.audit.verdict}`,
    register.audit.warnings.length
      ? `WARNINGS_OWNER_DECISION_REGISTER: ${register.audit.warnings.join(",")}`
      : "WARNINGS_OWNER_DECISION_REGISTER: none",
    `SINTESI_OWNER_DECISION_REGISTER: ${register.summary}`,
  ].join("\n");
}

export function buildNoraOwnerDecisionRegister(
  args: BuildNoraOwnerDecisionRegisterArgs,
): NoraOwnerDecisionRegister {
  const { mode, reason } = resolveMode(args);
  const shouldUse = mode !== "off";
  const cadenceRule = cadenceRuleFor(mode);
  const depthRule = depthRuleFor(mode);
  const uncertaintyRule = uncertaintyRuleFor(mode);
  const closeRule = closeRuleFor(mode);
  const forbiddenMoves = forbiddenMovesFor(mode);
  const audit = buildAudit({
    mode,
    cadenceRule,
    depthRule,
    uncertaintyRule,
    closeRule,
    forbiddenMoves,
  });
  const summary = shouldUse
    ? `owner_decision_register:${mode}:${audit.verdict}`
    : "owner_decision_register:off";
  const register: NoraOwnerDecisionRegister = {
    shouldUse,
    version: "N.owner.decision_register.1",
    mode,
    reason,
    cadenceRule,
    depthRule,
    uncertaintyRule,
    closeRule,
    forbiddenMoves,
    audit,
    promptBlock: "",
    summary,
  };

  return {
    ...register,
    promptBlock: buildPromptBlock(register),
  };
}
