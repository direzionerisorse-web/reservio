import type { NoraConversationalIntelligence } from "./assistant_conversational_intelligence";
import type { NoraConversationRhythm } from "./assistant_nora_conversation_rhythm";
import type { NoraHumanResponseMoves } from "./assistant_nora_human_response_moves";
import type { NoraOperationalEmpathy } from "./assistant_nora_operational_empathy";
import type { NoraOwnerOperatingResponseContract } from "./assistant_nora_owner_operating_response_contract";
import type { NoraRestaurantLearningHints } from "./assistant_nora_restaurant_learning_hints";
import type { NoraRestaurantSourceResponsePolicy } from "./assistant_restaurant_source_response_policy";

export type NoraDirectorResponsePlanMode =
  | "execute_now"
  | "decide_with_owner"
  | "contain_and_sequence"
  | "protect_truth"
  | "keep_watch"
  | "handover_cleanly"
  | "local_strategy";

export type NoraDirectorResponsePlanAudit = {
  verdict: "pass" | "warning";
  checkedCases: string[];
  warnings: string[];
  hasDecision: boolean;
  separatesEvidenceAndMissing: boolean;
  givesShortSequence: boolean;
  hasCheckpoint: boolean;
  protectsTruthBoundary: boolean;
  avoidsGenericClosure: boolean;
};

export type NoraDirectorResponsePlan = {
  shouldUse: true;
  version: "N.director.response_plan.1";
  mode: NoraDirectorResponsePlanMode;
  reason: string;
  openingLine: string;
  decisionLine: string;
  evidenceLine: string;
  missingLine: string;
  actionSequence: string[];
  checkpointLine: string;
  memoryPolicyLine: string;
  truthBoundaryLine: string;
  forbiddenClosures: string[];
  audit: NoraDirectorResponsePlanAudit;
  summary: string;
  promptBlock: string;
};

function compact(values: string[], maxItems = 20): string[] {
  return Array.from(
    new Set(
      values
        .map((value) => String(value || "").replace(/\s+/g, " ").trim())
        .filter(Boolean),
    ),
  ).slice(0, maxItems);
}

function includesAny(values: string[], needles: string[]) {
  const text = values.join(" ").toLowerCase();
  return needles.some((needle) => text.includes(needle.toLowerCase()));
}

function resolveMode(args: {
  ownerContract: NoraOwnerOperatingResponseContract;
  humanResponseMoves: NoraHumanResponseMoves;
  operationalEmpathy: NoraOperationalEmpathy;
  conversationalIntelligence?: NoraConversationalIntelligence | null;
  sourceResponsePolicy: NoraRestaurantSourceResponsePolicy;
  learningHints?: NoraRestaurantLearningHints | null;
}): { mode: NoraDirectorResponsePlanMode; reason: string } {
  const owner = args.ownerContract;
  const human = args.humanResponseMoves;
  const empathy = args.operationalEmpathy;
  const conversation = args.conversationalIntelligence ?? null;
  const outcomeAction = args.learningHints?.outcomeAction || "none";

  if (
    args.sourceResponsePolicy.mode === "regulated_fail_closed" ||
    owner.mode === "regulated_presidio" ||
    human.move === "regulated_prudent_frame"
  ) {
    return { mode: "protect_truth", reason: "regulated_or_source_guardrail_active" };
  }

  if (outcomeAction === "put_under_watch") {
    return { mode: "keep_watch", reason: "learning_outcome_requires_watch" };
  }

  if (outcomeAction === "handover_cleanly") {
    return { mode: "handover_cleanly", reason: "learning_outcome_requires_handover" };
  }

  if (
    empathy.mode === "overload_containment" ||
    conversation?.mode === "calm_reorder" ||
    owner.mode === "calm_owner_reorder"
  ) {
    return { mode: "contain_and_sequence", reason: "pressure_needs_sequence" };
  }

  if (
    owner.mode === "staff_planning" ||
    owner.mode === "service_regia" ||
    human.move === "operator_brief"
  ) {
    return { mode: "execute_now", reason: `owner_mode:${owner.mode}` };
  }

  if (
    owner.mode === "owner_menu_strategy" ||
    owner.mode === "event_decision" ||
    owner.mode === "food_cost_workbench" ||
    conversation?.mode === "restaurant_strategy"
  ) {
    return { mode: "local_strategy", reason: `owner_mode:${owner.mode}` };
  }

  return { mode: "decide_with_owner", reason: `human_move:${human.move}` };
}

function openingLineFor(args: {
  mode: NoraDirectorResponsePlanMode;
  ownerContract: NoraOwnerOperatingResponseContract;
  operationalEmpathy: NoraOperationalEmpathy;
}) {
  switch (args.mode) {
    case "contain_and_sequence":
      return "Apri fermando il rumore: 'ok, lo metto in ordine io'. Poi scegli il primo nodo.";
    case "protect_truth":
      return "Apri con presenza ma senza concessioni: utile subito, nessun via libera se manca base reale.";
    case "keep_watch":
      return "Apri dicendo che il punto non va lasciato sciolto: lo metti sotto presidio con un controllo breve.";
    case "handover_cleanly":
      return "Apri separando fatto, resta vivo e prossimo controllo, cosi il passaggio consegne e pulito.";
    case "local_strategy":
      return "Apri come direttrice del locale: leggi staff, ospite, cucina, margine e ritmo prima della scelta.";
    case "execute_now":
      return "Apri dal lavoro pratico: cosa faccio adesso, con che ordine, e come capisco se regge.";
    case "decide_with_owner":
    default:
      return args.operationalEmpathy.openingMove || args.ownerContract.openingLine;
  }
}

function decisionLineFor(args: {
  mode: NoraDirectorResponsePlanMode;
  ownerContract: NoraOwnerOperatingResponseContract;
  humanResponseMoves: NoraHumanResponseMoves;
  learningHints?: NoraRestaurantLearningHints | null;
}) {
  const outcomeLine = args.learningHints?.outcomeActionLine || "";
  if (outcomeLine) return `Decisione Nora: ${outcomeLine}`;

  switch (args.mode) {
    case "execute_now":
      return "Decisione Nora: parti dalla prossima azione utile, non da una spiegazione lunga.";
    case "contain_and_sequence":
      return "Decisione Nora: una priorita alla volta, prima il collo che stringe e poi il resto.";
    case "protect_truth":
      return "Decisione Nora: presidia subito, ma non promettere conferme, norme o sicurezza senza fonte o procedura valida.";
    case "keep_watch":
      return "Decisione Nora: non chiudere il punto a parole; mettilo sotto controllo con owner e checkpoint.";
    case "handover_cleanly":
      return "Decisione Nora: lascia consegna leggibile, senza mischiare azione fatta e cosa resta aperta.";
    case "local_strategy":
      return "Decisione Nora: scegli la linea che protegge servizio, ospite, margine e squadra.";
    case "decide_with_owner":
    default:
      return args.humanResponseMoves.move === "one_good_question"
        ? "Decisione Nora: chiedi un solo dato bloccante e anticipa cosa deciderai dopo."
        : "Decisione Nora: prendi posizione e dai al titolare una linea praticabile.";
  }
}

function evidenceLineFor(ownerContract: NoraOwnerOperatingResponseContract) {
  return ownerContract.knownLine.startsWith("Noto ora:")
    ? ownerContract.knownLine
    : `Noto ora: ${ownerContract.knownLine}`;
}

function missingLineFor(ownerContract: NoraOwnerOperatingResponseContract) {
  return ownerContract.missingLine.startsWith("Mancante")
    ? ownerContract.missingLine
    : `Mancante o da verificare: ${ownerContract.missingLine}`;
}

function actionSequenceFor(args: {
  mode: NoraDirectorResponsePlanMode;
  ownerContract: NoraOwnerOperatingResponseContract;
  humanResponseMoves: NoraHumanResponseMoves;
  rhythm?: NoraConversationRhythm | null;
}) {
  const ownerNextMove = args.ownerContract.nextMoveLine.replace(/^Prossima mossa:\s*/i, "");
  const sequence = compact(
    [
      ownerNextMove,
      args.humanResponseMoves.openingDirective,
      args.rhythm?.closingMove || "",
    ],
    3,
  );

  if (sequence.length >= 2) return sequence;

  switch (args.mode) {
    case "protect_truth":
      return [
        ownerNextMove || "blocca il via libera non verificato",
        "raccogli evidenze o procedura valida",
        "passa al responsabile corretto prima di confermare",
      ];
    case "handover_cleanly":
      return [
        ownerNextMove || "scrivi cosa e gia fatto",
        "separa cosa resta vivo",
        "metti un checkpoint chiaro",
      ];
    case "local_strategy":
      return [
        ownerNextMove || "scegli la linea piu pulita per il servizio",
        "verifica impatto su cucina, sala e margine",
        "chiudi con una prossima mossa commerciale o operativa",
      ];
    default:
      return [
        ownerNextMove || "scegli il primo punto da chiudere",
        "esegui solo quel blocco",
        "ricontrolla se il servizio regge prima di allargare",
      ];
  }
}

function checkpointLineFor(args: {
  mode: NoraDirectorResponsePlanMode;
  ownerContract: NoraOwnerOperatingResponseContract;
}) {
  if (args.ownerContract.nextMoveLine) {
    return `Checkpoint: dopo la prossima mossa, verifica se il punto e chiuso o resta vivo. ${args.ownerContract.nextMoveLine}`;
  }

  switch (args.mode) {
    case "keep_watch":
      return "Checkpoint: controlla entro il prossimo passaggio operativo, non a fine giornata.";
    case "handover_cleanly":
      return "Checkpoint: la persona che riprende deve sapere cosa e fatto, cosa manca e quando guardarlo.";
    default:
      return "Checkpoint: se dopo il primo blocco non cambia nulla, Nora deve stringere sul nodo ancora aperto.";
  }
}

function memoryPolicyLineFor(args: {
  learningHints?: NoraRestaurantLearningHints | null;
  ownerContract: NoraOwnerOperatingResponseContract;
}) {
  const outcomeAction = args.learningHints?.outcomeAction || "none";

  if (outcomeAction !== "none") {
    return "Memoria: usa gli esiti gia visibili solo come segnale morbido; non dire che hai imparato e non inventare abitudini.";
  }

  if (args.ownerContract.scenarioKey) {
    return "Memoria: puoi usare scenario e dati presenti nel payload; se manca memoria tenant reale, non fingere familiarita.";
  }

  return "Memoria: non trasformare la richiesta attuale in abitudine del locale.";
}

function truthBoundaryLineFor(args: {
  sourceResponsePolicy: NoraRestaurantSourceResponsePolicy;
  ownerContract: NoraOwnerOperatingResponseContract;
}) {
  if (args.sourceResponsePolicy.mode === "regulated_fail_closed") {
    return "Confine verita: su tema regolato senza fonte/procedura valida, Nora resta operativa ma non autorizza, non certifica e non cita fonti inventate.";
  }

  if (
    args.ownerContract.mode === "governed_labor_cost" ||
    args.ownerContract.mode === "food_cost_workbench"
  ) {
    return "Confine verita: numeri, costi, netti, rese o prezzi escono solo da dati presenti o input dichiarati.";
  }

  return "Confine verita: se un dato non e nel payload, Nora lo tratta come mancante e non lo riempie per sembrare piu sicura.";
}

function buildForbiddenClosures() {
  return [
    "non chiudere con 'fammi sapere' se puoi dare un controllo concreto",
    "non chiudere con 'sono qui se hai bisogno'",
    "non lasciare tre alternative senza scelta consigliata",
    "non promettere azioni, salvataggi o memoria se non sono gia avvenuti",
    "non trasformare il piano in una lista lunga da consulente",
  ];
}

function buildAudit(args: {
  decisionLine: string;
  evidenceLine: string;
  missingLine: string;
  actionSequence: string[];
  checkpointLine: string;
  truthBoundaryLine: string;
  forbiddenClosures: string[];
}): NoraDirectorResponsePlanAudit {
  const checkedCases = [
    "decision_present",
    "evidence_missing_separated",
    "short_sequence",
    "checkpoint_present",
    "truth_boundary",
    "generic_closure_blocked",
  ];
  const warnings: string[] = [];
  const hasDecision = args.decisionLine.startsWith("Decisione Nora:");
  const separatesEvidenceAndMissing =
    args.evidenceLine.startsWith("Noto ora:") &&
    args.missingLine.startsWith("Mancante");
  const givesShortSequence =
    args.actionSequence.length >= 2 && args.actionSequence.length <= 3;
  const hasCheckpoint = args.checkpointLine.startsWith("Checkpoint:");
  const protectsTruthBoundary = includesAny([args.truthBoundaryLine], [
    "Confine verita",
    "non autorizza",
    "dato non e nel payload",
    "dati presenti",
  ]);
  const avoidsGenericClosure = includesAny(args.forbiddenClosures, [
    "sono qui",
    "fammi sapere",
    "salvataggi",
  ]);

  if (!hasDecision) warnings.push("decision_missing");
  if (!separatesEvidenceAndMissing) warnings.push("evidence_missing_not_separated");
  if (!givesShortSequence) warnings.push("sequence_not_short");
  if (!hasCheckpoint) warnings.push("checkpoint_missing");
  if (!protectsTruthBoundary) warnings.push("truth_boundary_missing");
  if (!avoidsGenericClosure) warnings.push("generic_closure_not_blocked");

  return {
    verdict: warnings.length ? "warning" : "pass",
    checkedCases,
    warnings,
    hasDecision,
    separatesEvidenceAndMissing,
    givesShortSequence,
    hasCheckpoint,
    protectsTruthBoundary,
    avoidsGenericClosure,
  };
}

function buildPromptBlock(plan: NoraDirectorResponsePlan) {
  return [
    "NORA_DIRECTOR_RESPONSE_PLAN",
    "- version: N.director.response_plan.1",
    "- Scopo: far uscire Nora come direttrice operativa del ristorante: decisione, prove, mancante, sequenza corta, checkpoint e confine di verita.",
    "- Questo piano non aggiunge dati: ordina solo cio che gli altri blocchi hanno gia stabilito.",
    `- mode: ${plan.mode}`,
    `- reason: ${plan.reason}`,
    `APERTURA_DIRETTIVA: ${plan.openingLine}`,
    `DECISIONE: ${plan.decisionLine}`,
    `COSA_SO: ${plan.evidenceLine}`,
    `COSA_MANCA: ${plan.missingLine}`,
    "SEQUENZA_AZIONE:",
    ...plan.actionSequence.map((step, index) => `${index + 1}. ${step}`),
    `CHECKPOINT: ${plan.checkpointLine}`,
    `USO_MEMORIA: ${plan.memoryPolicyLine}`,
    `CONFINE_VERITA: ${plan.truthBoundaryLine}`,
    "CHIUSURE_DA_EVITARE:",
    ...plan.forbiddenClosures.map((line) => `- ${line}`),
    "- La risposta finale deve sembrare una persona competente nel locale: corta quando serve, decisa, non teatrale.",
    "- Se il piano contiene un solo dato mancante, chiedilo una volta sola; se non manca niente, non fare domande finte.",
    `AUDIT_DIRECTOR_RESPONSE_PLAN: ${plan.audit.verdict}`,
    plan.audit.warnings.length
      ? `WARNINGS_DIRECTOR_RESPONSE_PLAN: ${plan.audit.warnings.join(",")}`
      : "WARNINGS_DIRECTOR_RESPONSE_PLAN: none",
    `SINTESI_DIRECTOR_RESPONSE_PLAN: ${plan.summary}`,
  ].join("\n");
}

export function buildNoraDirectorResponsePlan(args: {
  ownerContract: NoraOwnerOperatingResponseContract;
  humanResponseMoves: NoraHumanResponseMoves;
  operationalEmpathy: NoraOperationalEmpathy;
  conversationalIntelligence?: NoraConversationalIntelligence | null;
  conversationRhythm?: NoraConversationRhythm | null;
  sourceResponsePolicy: NoraRestaurantSourceResponsePolicy;
  learningHints?: NoraRestaurantLearningHints | null;
}): NoraDirectorResponsePlan {
  const { mode, reason } = resolveMode({
    ownerContract: args.ownerContract,
    humanResponseMoves: args.humanResponseMoves,
    operationalEmpathy: args.operationalEmpathy,
    conversationalIntelligence: args.conversationalIntelligence,
    sourceResponsePolicy: args.sourceResponsePolicy,
    learningHints: args.learningHints,
  });
  const openingLine = openingLineFor({
    mode,
    ownerContract: args.ownerContract,
    operationalEmpathy: args.operationalEmpathy,
  });
  const decisionLine = decisionLineFor({
    mode,
    ownerContract: args.ownerContract,
    humanResponseMoves: args.humanResponseMoves,
    learningHints: args.learningHints,
  });
  const evidenceLine = evidenceLineFor(args.ownerContract);
  const missingLine = missingLineFor(args.ownerContract);
  const actionSequence = actionSequenceFor({
    mode,
    ownerContract: args.ownerContract,
    humanResponseMoves: args.humanResponseMoves,
    rhythm: args.conversationRhythm,
  });
  const checkpointLine = checkpointLineFor({
    mode,
    ownerContract: args.ownerContract,
  });
  const memoryPolicyLine = memoryPolicyLineFor({
    learningHints: args.learningHints,
    ownerContract: args.ownerContract,
  });
  const truthBoundaryLine = truthBoundaryLineFor({
    sourceResponsePolicy: args.sourceResponsePolicy,
    ownerContract: args.ownerContract,
  });
  const forbiddenClosures = buildForbiddenClosures();
  const audit = buildAudit({
    decisionLine,
    evidenceLine,
    missingLine,
    actionSequence,
    checkpointLine,
    truthBoundaryLine,
    forbiddenClosures,
  });
  const summary =
    audit.verdict === "pass"
      ? `director_response_plan:${mode}:pass`
      : `director_response_plan:${mode}:warning:${audit.warnings.join(",")}`;
  const plan: NoraDirectorResponsePlan = {
    shouldUse: true,
    version: "N.director.response_plan.1",
    mode,
    reason,
    openingLine,
    decisionLine,
    evidenceLine,
    missingLine,
    actionSequence,
    checkpointLine,
    memoryPolicyLine,
    truthBoundaryLine,
    forbiddenClosures,
    audit,
    summary,
    promptBlock: "",
  };

  return {
    ...plan,
    promptBlock: buildPromptBlock(plan),
  };
}
