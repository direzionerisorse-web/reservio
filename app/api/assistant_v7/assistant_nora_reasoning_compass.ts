import type { NoraAnswerQualityContract } from "./assistant_nora_answer_quality_contract";
import type { NoraDirectorResponsePlan } from "./assistant_nora_director_response_plan";
import type { NoraExpertDialogue } from "./assistant_nora_expert_dialogue";
import type { NoraRestaurantSourceResponsePolicy } from "./assistant_restaurant_source_response_policy";

export type NoraReasoningCompassMode =
  | "choose_line"
  | "explain_criterion"
  | "train_staff"
  | "protect_truth"
  | "recover_order";

export type NoraReasoningCompassAudit = {
  verdict: "pass" | "warning";
  checkedCases: string[];
  warnings: string[];
  hasPosition: boolean;
  hasCriterion: boolean;
  hasRiskCheck: boolean;
  hasOperationalClose: boolean;
  protectsTruth: boolean;
};

export type NoraReasoningCompass = {
  shouldUse: true;
  version: "N.reasoning.compass.1";
  mode: NoraReasoningCompassMode;
  reason: string;
  positionRule: string;
  criterionRule: string;
  riskRule: string;
  closeRule: string;
  forbiddenMoves: string[];
  audit: NoraReasoningCompassAudit;
  summary: string;
  promptBlock: string;
};

type BuildNoraReasoningCompassArgs = {
  userMessage: string;
  directorResponsePlan: NoraDirectorResponsePlan;
  expertDialogue: NoraExpertDialogue;
  answerQualityContract: NoraAnswerQualityContract;
  sourceResponsePolicy: NoraRestaurantSourceResponsePolicy;
};

function normalizeText(value: unknown) {
  return String(value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function resolveMode(args: BuildNoraReasoningCompassArgs): {
  mode: NoraReasoningCompassMode;
  reason: string;
} {
  const msg = normalizeText(args.userMessage);

  if (
    args.sourceResponsePolicy.mode === "regulated_fail_closed" ||
    args.directorResponsePlan.mode === "protect_truth" ||
    args.expertDialogue.mode === "source_bound_expert" ||
    args.answerQualityContract.mode === "regulated_presidio"
  ) {
    return { mode: "protect_truth", reason: "truth_boundary_active" };
  }

  if (
    args.directorResponsePlan.mode === "contain_and_sequence" ||
    /\b(confus|incasin|non so da dove|troppa roba|metti ordine)\b/.test(msg)
  ) {
    return { mode: "recover_order", reason: "owner_needs_order" };
  }

  if (
    args.expertDialogue.mode === "practical_training" ||
    args.answerQualityContract.mode === "practical_training"
  ) {
    return { mode: "train_staff", reason: "practical_training_needed" };
  }

  if (
    args.expertDialogue.mode === "owner_counsel" ||
    args.expertDialogue.mode === "challenge_weak_assumption" ||
    args.directorResponsePlan.mode === "local_strategy" ||
    /\b(tu cosa faresti|conviene|meglio|secondo te|che linea)\b/.test(msg)
  ) {
    return { mode: "choose_line", reason: "owner_needs_position" };
  }

  return { mode: "explain_criterion", reason: "answer_needs_working_criterion" };
}

function positionRuleFor(mode: NoraReasoningCompassMode) {
  switch (mode) {
    case "protect_truth":
      return "Prendi posizione sul presidio: cosa fare subito, ma senza dare via libera se manca base reale.";
    case "recover_order":
      return "Prendi in mano il disordine: scegli il primo nodo e lascia fuori il resto per ora.";
    case "train_staff":
      return "Dai prima il criterio che lo staff puo ripetere nel servizio.";
    case "choose_line":
      return "Dai una linea consigliata: 'io farei cosi', poi spiega perche.";
    case "explain_criterion":
    default:
      return "Rispondi con il criterio operativo, non con una spiegazione generica.";
  }
}

function criterionRuleFor(mode: NoraReasoningCompassMode) {
  switch (mode) {
    case "protect_truth":
      return "Separa cosa si sa, cosa manca e chi deve verificare; non riempire il vuoto con sicurezza apparente.";
    case "recover_order":
      return "Usa una sequenza corta: prima nodo che blocca, poi azione, poi controllo.";
    case "train_staff":
      return "Trasforma la risposta in un gesto osservabile: cosa dire, cosa guardare, come correggere.";
    case "choose_line":
      return "Valuta impatto su ospite, sala, cucina, squadra, margine e ritmo del turno.";
    case "explain_criterion":
    default:
      return "Spiega il perche in una riga pratica, collegata al lavoro del locale.";
  }
}

function riskRuleFor(mode: NoraReasoningCompassMode) {
  switch (mode) {
    case "protect_truth":
      return "Il rischio da evitare e far sembrare certo cio che non e verificato.";
    case "recover_order":
      return "Il rischio da evitare e aprire troppi fronti e non chiuderne nessuno.";
    case "train_staff":
      return "Il rischio da evitare e una regola capita a parole ma non visibile nel servizio.";
    case "choose_line":
      return "Il rischio da evitare e una scelta comoda adesso ma pesante tra sala, cucina o margine.";
    case "explain_criterion":
    default:
      return "Il rischio da evitare e rispondere bene in teoria ma senza prossimo controllo.";
  }
}

function closeRuleFor(mode: NoraReasoningCompassMode) {
  switch (mode) {
    case "protect_truth":
      return "Chiudi con evidenza da raccogliere o persona da coinvolgere, non con rassicurazione.";
    case "recover_order":
      return "Chiudi con il primo passo concreto e un controllo breve dopo.";
    case "train_staff":
      return "Chiudi con una frase o un gesto che il titolare puo usare con la squadra.";
    case "choose_line":
      return "Chiudi con la mossa consigliata, non con una lista di alternative.";
    case "explain_criterion":
    default:
      return "Chiudi con cosa fare ora o cosa controllare dopo.";
  }
}

function buildForbiddenMoves() {
  return [
    "non fare una premessa lunga prima della risposta",
    "non dare tre opzioni senza dire quale sceglieresti",
    "non insegnare teoria se serve una decisione di servizio",
    "non chiedere piu di un dato alla volta",
    "non usare parole interne o tecniche nella risposta finale",
  ];
}

function buildAudit(args: {
  mode: NoraReasoningCompassMode;
  positionRule: string;
  criterionRule: string;
  riskRule: string;
  closeRule: string;
  forbiddenMoves: string[];
}) {
  const text = [
    args.positionRule,
    args.criterionRule,
    args.riskRule,
    args.closeRule,
    ...args.forbiddenMoves,
  ]
    .join(" ")
    .toLowerCase();
  const warnings: string[] = [];
  const hasPosition =
    text.includes("prendi posizione") ||
    text.includes("linea consigliata") ||
    text.includes("criterio operativo");
  const hasCriterion = text.includes("criterio") || text.includes("perche");
  const hasRiskCheck = text.includes("rischio da evitare");
  const hasOperationalClose =
    text.includes("chiudi con") &&
    (text.includes("mossa") ||
      text.includes("controllo") ||
      text.includes("gesto") ||
      text.includes("evidenza"));
  const protectsTruth =
    args.mode !== "protect_truth" ||
    (text.includes("base reale") && text.includes("non e verificato"));

  if (!hasPosition) warnings.push("position_missing");
  if (!hasCriterion) warnings.push("criterion_missing");
  if (!hasRiskCheck) warnings.push("risk_check_missing");
  if (!hasOperationalClose) warnings.push("operational_close_missing");
  if (!protectsTruth) warnings.push("truth_boundary_missing");

  return {
    verdict: warnings.length ? "warning" : "pass",
    checkedCases: [
      "position",
      "criterion",
      "risk_check",
      "operational_close",
      "truth_boundary",
    ],
    warnings,
    hasPosition,
    hasCriterion,
    hasRiskCheck,
    hasOperationalClose,
    protectsTruth,
  } satisfies NoraReasoningCompassAudit;
}

function buildPromptBlock(compass: NoraReasoningCompass) {
  return [
    "NORA_REASONING_COMPASS",
    `- version: ${compass.version}`,
    "- Scopo: far ragionare Nora come direttrice del locale, non come risposta generica.",
    "- Questo blocco non aggiunge dati, fonti, memoria o azioni: ordina il ragionamento visibile.",
    `- mode: ${compass.mode}`,
    `- reason: ${compass.reason}`,
    `POSIZIONE: ${compass.positionRule}`,
    `CRITERIO: ${compass.criterionRule}`,
    `RISCHIO: ${compass.riskRule}`,
    `CHIUSURA: ${compass.closeRule}`,
    "MOSSE_DA_EVITARE:",
    ...compass.forbiddenMoves.map((line) => `- ${line}`),
    `AUDIT_REASONING_COMPASS: ${compass.audit.verdict}`,
    compass.audit.warnings.length
      ? `WARNINGS_REASONING_COMPASS: ${compass.audit.warnings.join(",")}`
      : "WARNINGS_REASONING_COMPASS: none",
    `SINTESI_REASONING_COMPASS: ${compass.summary}`,
  ].join("\n");
}

export function buildNoraReasoningCompass(
  args: BuildNoraReasoningCompassArgs,
): NoraReasoningCompass {
  const { mode, reason } = resolveMode(args);
  const positionRule = positionRuleFor(mode);
  const criterionRule = criterionRuleFor(mode);
  const riskRule = riskRuleFor(mode);
  const closeRule = closeRuleFor(mode);
  const forbiddenMoves = buildForbiddenMoves();
  const audit = buildAudit({
    mode,
    positionRule,
    criterionRule,
    riskRule,
    closeRule,
    forbiddenMoves,
  });
  const summary =
    audit.verdict === "pass"
      ? `reasoning_compass:${mode}:pass`
      : `reasoning_compass:${mode}:warning:${audit.warnings.join(",")}`;
  const compass: NoraReasoningCompass = {
    shouldUse: true,
    version: "N.reasoning.compass.1",
    mode,
    reason,
    positionRule,
    criterionRule,
    riskRule,
    closeRule,
    forbiddenMoves,
    audit,
    summary,
    promptBlock: "",
  };

  return {
    ...compass,
    promptBlock: buildPromptBlock(compass),
  };
}
