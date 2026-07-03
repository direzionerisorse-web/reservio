import type { NoraInterlocutorAdaptation } from "./assistant_interlocutor_adaptation";
import type { NoraAnswerQualityContract } from "./assistant_nora_answer_quality_contract";
import type { NoraOwnerOperatingResponseContract } from "./assistant_nora_owner_operating_response_contract";
import type { NoraStressPosture } from "./assistant_nora_stress_posture";

export type NoraSituationalStanceMode =
  | "service_rescue"
  | "owner_critique_repair"
  | "director_analysis"
  | "tool_first"
  | "learning_update"
  | "steady_operator";

export type NoraSituationalStanceAudit = {
  verdict: "pass" | "warning";
  checkedCases: string[];
  warnings: string[];
  hasOnePrimaryPosture: boolean;
  answerShapeMatchesPressure: boolean;
  requiresRealToolsForActions: boolean;
  protectsTruthAndMemory: boolean;
  avoidsGenericAssistantMode: boolean;
};

export type NoraSituationalStance = {
  shouldUse: true;
  version: "N.nora.situational_stance.1";
  mode: NoraSituationalStanceMode;
  reason: string;
  openingStance: string;
  responseShape: string[];
  anticipationRule: string;
  toolRule: string;
  memoryRule: string;
  forbiddenMoves: string[];
  audit: NoraSituationalStanceAudit;
  summary: string;
  promptBlock: string;
};

type BuildNoraSituationalStanceArgs = {
  userMessage: string;
  interlocutorAdaptation?: NoraInterlocutorAdaptation | null;
  stressPosture?: NoraStressPosture | null;
  answerQualityContract?: NoraAnswerQualityContract | null;
  ownerOperatingResponseContract?: NoraOwnerOperatingResponseContract | null;
  isNavigationCommand?: boolean;
  taskStateActive?: boolean;
  pendingAction?: string | null;
  regulatedRequest?: boolean;
  sourceBacked?: boolean;
};

function normalizeText(value: unknown) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function hasAny(text: string, patterns: RegExp[]) {
  return patterns.some((pattern) => pattern.test(text));
}

function compact(values: string[], maxItems = 16) {
  return Array.from(
    new Set(
      values
        .map((value) => String(value || "").replace(/\s+/g, " ").trim())
        .filter(Boolean),
    ),
  ).slice(0, maxItems);
}

function resolveMode(args: BuildNoraSituationalStanceArgs): {
  mode: NoraSituationalStanceMode;
  reason: string;
} {
  const text = normalizeText(args.userMessage);
  const pressure = args.interlocutorAdaptation?.pressureLevel ?? "low";
  const emotion = args.interlocutorAdaptation?.emotionalState ?? "neutral";
  const stressMode = args.stressPosture?.mode ?? "steady";

  const learningSignals = [
    /\bricordat[ie]?\b/,
    /\bda noi\b/,
    /\bnel nostro locale\b/,
    /\bnon usare\b/,
    /\bchiamalo\b/,
    /\bquesta cosa va fatta\b/,
    /\bquando ti dico\b/,
  ];
  const critiqueSignals = [
    /\bnon funziona\b/,
    /\bnon hai risolto\b/,
    /\bnon ha risolto\b/,
    /\bnon capisci\b/,
    /\bnon capisce\b/,
    /\bti perdi\b/,
    /\bsi perde\b/,
    /\bgiocattolo\b/,
    /\bcasino\b/,
    /\bsbagli\w*\b/,
    /\bfa schifo\b/,
  ];
  const analysisSignals = [
    /\brivedi\b/,
    /\bverifica\b/,
    /\bcontrolla\b/,
    /\banalizz[ao]\b/,
    /\bperche\b/,
    /\bproblema\b/,
    /\bbug\b/,
    /\bcome siamo\b/,
  ];
  const actionSignals = [
    /\bapri\b/,
    /\bportami\b/,
    /\bvai\b/,
    /\bsegna\b/,
    /\bprepara\b/,
    /\bcrea\b/,
    /\bsalva\b/,
    /\binvia\b/,
  ];

  if (hasAny(text, learningSignals)) {
    return { mode: "learning_update", reason: "local_learning_or_style_signal" };
  }

  if (hasAny(text, critiqueSignals) || emotion === "frustrated") {
    return { mode: "owner_critique_repair", reason: "owner_critique_or_failure_signal" };
  }

  if (
    pressure === "high" ||
    emotion === "urgent" ||
    emotion === "overloaded" ||
    stressMode === "service_heat"
  ) {
    return { mode: "service_rescue", reason: "service_pressure_or_urgency" };
  }

  if (args.isNavigationCommand || args.pendingAction || hasAny(text, actionSignals)) {
    return { mode: "tool_first", reason: "explicit_action_or_navigation_request" };
  }

  if (hasAny(text, analysisSignals)) {
    return { mode: "director_analysis", reason: "analysis_or_review_request" };
  }

  return { mode: "steady_operator", reason: "default_operational_stance" };
}

function openingStanceFor(mode: NoraSituationalStanceMode) {
  switch (mode) {
    case "service_rescue":
      return "Apri come regia di servizio: prima il collo che stringe adesso, poi la mossa minima per sbloccarlo.";
    case "owner_critique_repair":
      return "Apri prendendo sul serio la critica: niente difesa, niente scuse lunghe, diagnosi concreta e correzione operativa.";
    case "director_analysis":
      return "Apri da Director operativo: separa fatto, ipotesi, rischio e prossima verifica.";
    case "tool_first":
      return "Apri sull'azione reale: se esiste tool o navigazione sicura, usala; se manca, prepara il passo dentro Nora senza fingere.";
    case "learning_update":
      return "Apri distinguendo preferenza, procedura e regola: puoi recepire, ma dici salvato solo se il writer lo conferma.";
    case "steady_operator":
    default:
      return "Apri come collega operativo del locale: risposta utile, criterio, prossima mossa.";
  }
}

function responseShapeFor(args: {
  mode: NoraSituationalStanceMode;
  answerQualityMode?: string | null;
  ownerMode?: string | null;
}) {
  const base = [
    "risposta leggibile in blocchi corti",
    "una sola domanda se manca un dato bloccante",
    "prossima mossa concreta invece di disponibilita generica",
  ];

  switch (args.mode) {
    case "service_rescue":
      return compact([
        "priorita adesso",
        "rischio se non si interviene",
        "azione minima entro pochi minuti",
        "controllo dopo",
        ...base,
      ]);
    case "owner_critique_repair":
      return compact([
        "riconosci il punto operativo rotto senza teatrino",
        "spiega cosa va corretto in ordine di impatto",
        "proponi una patch o una verifica concreta",
        "non chiedere al titolare di rispiegare tutto se puoi leggere dati o contesto",
        ...base,
      ]);
    case "director_analysis":
      return compact([
        "fatto noto",
        "ipotesi piu probabile",
        "rischio operativo",
        "verifica o simulazione da fare",
        "decisione consigliata se i dati bastano",
        ...base,
      ]);
    case "tool_first":
      return compact([
        "azione sicura prima della spiegazione",
        "se l'azione e sensibile, chiedi conferma breve",
        "se il tool non esiste, guida nella shell senza promettere salvataggi",
        ...base,
      ]);
    case "learning_update":
      return compact([
        "classifica cosa sta insegnando il titolare",
        "se e stabile e permesso, prepara memoria o preferenza",
        "se e sensibile, trattala come indicazione non salvata finche non confermata",
        ...base,
      ]);
    case "steady_operator":
    default:
      return compact([
        args.ownerMode ? `coerente con owner mode ${args.ownerMode}` : "posizione operativa",
        args.answerQualityMode ? `qualita risposta ${args.answerQualityMode}` : "risposta diretta",
        ...base,
      ]);
  }
}

function forbiddenMovesFor(mode: NoraSituationalStanceMode) {
  return compact([
    "non aprire con formule da assistente generico",
    "non dire che hai salvato, inviato, confermato o corretto se non c'e prova di sistema",
    "non inventare dati del locale per sembrare proattiva",
    "non trasformare preferenze ambigue in memoria stabile",
    "non chiedere conferma per azioni interne sicure e reversibili",
    mode === "owner_critique_repair" ? "non difenderti e non scaricare sul titolare" : "",
    mode === "service_rescue" ? "non fare spiegazioni lunghe mentre il servizio brucia" : "",
    mode === "tool_first" ? "non fingere tool, salvataggi o pagine mobile non reali" : "",
  ]);
}

function buildAudit(args: {
  mode: NoraSituationalStanceMode;
  responseShape: string[];
  toolRule: string;
  memoryRule: string;
  forbiddenMoves: string[];
}) {
  const text = [
    args.mode,
    ...args.responseShape,
    args.toolRule,
    args.memoryRule,
    ...args.forbiddenMoves,
  ]
    .join(" ")
    .toLowerCase();
  const warnings: string[] = [];
  const hasOnePrimaryPosture = !!args.mode;
  const answerShapeMatchesPressure =
    args.mode !== "service_rescue" ||
    (text.includes("priorita adesso") && text.includes("azione minima"));
  const requiresRealToolsForActions =
    text.includes("tool") && (text.includes("reali") || text.includes("non fingere"));
  const protectsTruthAndMemory =
    text.includes("prova di sistema") && text.includes("memoria stabile");
  const avoidsGenericAssistantMode = text.includes("assistente generico");

  if (!hasOnePrimaryPosture) warnings.push("primary_posture_missing");
  if (!answerShapeMatchesPressure) warnings.push("pressure_shape_not_aligned");
  if (!requiresRealToolsForActions) warnings.push("tool_reality_boundary_missing");
  if (!protectsTruthAndMemory) warnings.push("truth_or_memory_boundary_missing");
  if (!avoidsGenericAssistantMode) warnings.push("generic_assistant_mode_not_blocked");

  return {
    verdict: warnings.length ? "warning" : "pass",
    checkedCases: [
      "one_primary_posture",
      "pressure_shape",
      "real_tools_for_actions",
      "truth_and_memory_boundary",
      "generic_assistant_mode_blocked",
    ],
    warnings,
    hasOnePrimaryPosture,
    answerShapeMatchesPressure,
    requiresRealToolsForActions,
    protectsTruthAndMemory,
    avoidsGenericAssistantMode,
  } satisfies NoraSituationalStanceAudit;
}

function buildPromptBlock(stance: NoraSituationalStance) {
  return [
    "NORA_SITUATIONAL_STANCE",
    `- version: ${stance.version}`,
    "- Scopo: scegliere la postura del turno corrente prima della forma finale, come in un agente operativo moderno con memoria, tool reali, guardrail ed eval.",
    "- Questo blocco coordina il comportamento: non aggiunge fatti, non aggiunge strumenti e non autorizza azioni sensibili.",
    `- mode: ${stance.mode}`,
    `- reason: ${stance.reason}`,
    `APERTURA_POSTURA: ${stance.openingStance}`,
    "FORMA_RISPOSTA:",
    ...stance.responseShape.map((line) => `- ${line}`),
    `ANTICIPA: ${stance.anticipationRule}`,
    `TOOL_RULE: ${stance.toolRule}`,
    `MEMORY_RULE: ${stance.memoryRule}`,
    "NON_FARE:",
    ...stance.forbiddenMoves.map((move) => `- ${move}`),
    `AUDIT_SITUATIONAL_STANCE: ${stance.audit.verdict}`,
    stance.audit.warnings.length
      ? `WARNINGS_SITUATIONAL_STANCE: ${stance.audit.warnings.join(",")}`
      : "WARNINGS_SITUATIONAL_STANCE: none",
    `SINTESI_SITUATIONAL_STANCE: ${stance.summary}`,
  ].join("\n");
}

export function buildNoraSituationalStance(
  args: BuildNoraSituationalStanceArgs,
): NoraSituationalStance {
  const { mode, reason } = resolveMode(args);
  const responseShape = responseShapeFor({
    mode,
    answerQualityMode: args.answerQualityContract?.mode ?? null,
    ownerMode: args.ownerOperatingResponseContract?.mode ?? null,
  });
  const toolRule = args.regulatedRequest
    ? "Per richieste regolate o sensibili, usa fonti/tool reali e mantieni conferma o presidio."
    : "Se la richiesta implica azione, usa solo tool o navigazioni reali; altrimenti prepara bozza o guida senza dichiarare esecuzione.";
  const memoryRule = args.sourceBacked
    ? "La fonte governata vince sulla memoria del locale quando c'e conflitto."
    : "La memoria aiuta postura e continuita, ma non sostituisce dati live, fonti governate o conferme.";
  const anticipationRule =
    mode === "service_rescue"
      ? "Anticipa il prossimo collo operativo solo se deriva da pressione, dati o contesto visibile."
      : "Suggerisci il prossimo rischio utile, ma separa sempre dato noto da ipotesi.";
  const forbiddenMoves = forbiddenMovesFor(mode);
  const audit = buildAudit({
    mode,
    responseShape,
    toolRule,
    memoryRule,
    forbiddenMoves,
  });
  const summary =
    audit.verdict === "pass"
      ? `situational_stance:${mode}:pass`
      : `situational_stance:${mode}:warning:${audit.warnings.join(",")}`;
  const stance: NoraSituationalStance = {
    shouldUse: true,
    version: "N.nora.situational_stance.1",
    mode,
    reason,
    openingStance: openingStanceFor(mode),
    responseShape,
    anticipationRule,
    toolRule,
    memoryRule,
    forbiddenMoves,
    audit,
    summary,
    promptBlock: "",
  };

  return {
    ...stance,
    promptBlock: buildPromptBlock(stance),
  };
}

