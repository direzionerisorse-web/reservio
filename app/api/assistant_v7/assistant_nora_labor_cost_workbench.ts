import type { DocsAssistSource } from "./assistant_docs_context";
import type { NoraDataFirstSourceContract } from "./assistant_nora_data_first_source_contract";
import type { NoraHumanResponseMoves } from "./assistant_nora_human_response_moves";
import type { NoraOwnerOperatingResponseContract } from "./assistant_nora_owner_operating_response_contract";

export type NoraLaborCostWorkbenchMode =
  | "off"
  | "source_pending_sheet"
  | "ready_for_orientative_estimate";

export type NoraLaborCostWorkbenchAudit = {
  verdict: "pass" | "warning";
  checkedCases: string[];
  warnings: string[];
  capturesInputs: boolean;
  blocksUnreviewedSources: boolean;
  requiresCostParameters: boolean;
  allowsOrientativeTotalWhenReady: boolean;
  requiresConsultantPrecisionLine: boolean;
  usesRestaurantVoice: boolean;
};

export type NoraLaborCostWorkbench = {
  shouldUse: boolean;
  version: "N.labor.cost.1";
  mode: NoraLaborCostWorkbenchMode;
  reason: string;
  role: string | null;
  level: string | null;
  weeklyHours: string | null;
  contractFamily: string | null;
  knownInputs: string[];
  missingInputs: string[];
  sourceState: "none_in_payload" | "candidate_docs_only" | "ready_in_payload";
  allowedOutputs: string[];
  forbiddenMoves: string[];
  orientativeEstimateRule: string;
  consultantPrecisionLine: string;
  nextMove: string;
  audit: NoraLaborCostWorkbenchAudit;
  summary: string;
  promptBlock: string;
};

type BuildNoraLaborCostWorkbenchArgs = {
  userMessage: string;
  docsSources?: DocsAssistSource[] | null;
  dataFirstSourceContract: NoraDataFirstSourceContract;
  humanResponseMoves: NoraHumanResponseMoves;
  ownerOperatingResponseContract: NoraOwnerOperatingResponseContract;
};

function normalizeText(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

function pickFirst(source: string, patterns: RegExp[]): string | null {
  for (const pattern of patterns) {
    const match = source.match(pattern);
    const value = match?.[1] || match?.[0];
    if (value) return normalizeText(value);
  }

  return null;
}

function detectLaborIntent(args: BuildNoraLaborCostWorkbenchArgs): boolean {
  if (args.humanResponseMoves.calculationIntent === "labor_ccnl_cost") return true;
  if (args.ownerOperatingResponseContract.mode === "governed_labor_cost") return true;
  if (args.dataFirstSourceContract.intents.includes("labor_cost")) return true;

  return /\b(assumere|assunzion\w*|ccnl|costo lavoro|costo azienda|netto|contributi|livello|periodo di prova|13a|14a|tfr)\b/i.test(
    args.userMessage,
  );
}

function extractRole(source: string): string | null {
  return pickFirst(source, [
    /\b(chef de rang)\b/i,
    /\b(commis di sala|commis)\b/i,
    /\b(cameriere|cameriera)\b/i,
    /\b(maitre|maître)\b/i,
    /\b(cuoco|cuoca|aiuto cuoco|aiuto cuoca)\b/i,
    /\b(lavapiatti)\b/i,
    /\b(barista|barman|bartender)\b/i,
    /\b(responsabile di sala|responsabile sala)\b/i,
    /\b(addetto sala|addetta sala|addetto cucina|addetta cucina)\b/i,
  ]);
}

function extractLevel(source: string): string | null {
  const direct = pickFirst(source, [
    /\b(\d+)\s*(?:°|º|o|a)?\s*livello\b/i,
    /\blivello\s*(\d+)\b/i,
    /\bliv\.?\s*(\d+)\b/i,
  ]);
  if (direct) return `${direct.replace(/\D+/g, "")} livello`;

  const alphanumeric = pickFirst(source, [
    /\b(livello\s*(?:qa|qb|a1|a2|b1|b2|c1|c2|d1|d2|quadro))\b/i,
    /\b((?:qa|qb|a1|a2|b1|b2|c1|c2|d1|d2|quadro))\b/i,
  ]);

  return alphanumeric ? alphanumeric.toUpperCase().replace(/^LIVELLO\s+/i, "") : null;
}

function extractWeeklyHours(source: string): string | null {
  const hours = pickFirst(source, [
    /\b(\d{1,2})\s*(?:ore|h)\s*(?:settimanali|a settimana|settimana)?\b/i,
    /\b(full\s*time)\b/i,
    /\b(part\s*time)\b/i,
  ]);
  if (!hours) return null;
  if (/full\s*time/i.test(hours)) return "full time";
  if (/part\s*time/i.test(hours)) return "part time da quantificare";
  return `${hours.replace(/\D+/g, "")} ore settimanali`;
}

function inferContractFamily(source: string): string | null {
  if (/\b(confimprenditori)\b/i.test(source)) return "pubblici esercizi Confimprenditori";
  if (/\b(confcommercio|fipe|pubblici esercizi|ristorazione)\b/i.test(source)) {
    return "pubblici esercizi / ristorazione";
  }

  return null;
}

function resolveSourceState(args: {
  docsSources?: DocsAssistSource[] | null;
  dataFirstSourceContract: NoraDataFirstSourceContract;
}): NoraLaborCostWorkbench["sourceState"] {
  const sources = args.docsSources ?? [];
  const sourceText = sources
    .map((source) => `${source.title} ${source.section} ${(source.tags ?? []).join(" ")}`)
    .join(" ")
    .toLowerCase();
  const hasLaborCandidate = /\b(ccnl|fipe|inps|inail|consulente|lavoro|assunzion)\b/.test(
    sourceText,
  );
  const hasGovernedRequirements =
    args.dataFirstSourceContract.sourceRequirements.length > 0;

  if (!sources.length && hasGovernedRequirements) return "none_in_payload";
  if (hasLaborCandidate) return "candidate_docs_only";

  return "none_in_payload";
}

function buildKnownInputs(args: {
  role: string | null;
  level: string | null;
  weeklyHours: string | null;
  contractFamily: string | null;
}): string[] {
  return [
    args.role ? `ruolo: ${args.role}` : "",
    args.level ? `livello: ${args.level}` : "",
    args.weeklyHours ? `orario: ${args.weeklyHours}` : "",
    args.contractFamily ? `famiglia contrattuale indicata: ${args.contractFamily}` : "",
  ].filter(Boolean);
}

function buildMissingInputs(args: {
  role: string | null;
  level: string | null;
  weeklyHours: string | null;
  contractFamily: string | null;
  sourceState: NoraLaborCostWorkbench["sourceState"];
}): string[] {
  const missing = [
    args.role ? "" : "ruolo/mansione da collegare al livello corretto",
    args.level ? "" : "livello CCNL",
    args.weeklyHours ? "" : "ore settimanali o full time/part time",
    args.contractFamily ? "" : "CCNL/famiglia contrattuale applicata dal locale",
    args.sourceState === "ready_in_payload"
      ? ""
      : "riga livello reviewed/citable e parametri costo lavoro governati",
    "eventuali agevolazioni, sede, premio INAIL, aliquote e assunzioni del consulente",
  ].filter(Boolean);

  return Array.from(new Set(missing)).slice(0, 8);
}

function buildAllowedOutputs(mode: NoraLaborCostWorkbenchMode): string[] {
  const base = [
    "scheda assunzione con dati presi, dati mancanti e campi da compilare",
    "tabella con paga/lordo, mensilita, oneri, TFR, ratei, INAIL e costo azienda",
    "percorso di verifica con consulente del lavoro",
  ];

  if (mode === "ready_for_orientative_estimate") {
    return [
      "calcolo orientativo del costo totale mensile e annuo",
      "spiegazione degli scostamenti possibili",
      ...base,
    ];
  }

  return base;
}

function buildForbiddenMoves(): string[] {
  return [
    "non inventare paga base, netto, aliquote, contributi, INAIL, TFR, 13a/14a o periodo di prova",
    "non usare fonti draft/non citabili come verita di produzione",
    "non rispondere solo con 'non lo so' o con un rimbalzo tecnico",
    "non citare motore avanzato, database, migration o linguaggio da sviluppatore al ristoratore",
    "non trasformare la stima orientativa in dato preciso di busta paga",
  ];
}

function buildAudit(args: {
  shouldUse: boolean;
  mode: NoraLaborCostWorkbenchMode;
  knownInputs: string[];
  missingInputs: string[];
  forbiddenMoves: string[];
  orientativeEstimateRule: string;
  consultantPrecisionLine: string;
  nextMove: string;
}): NoraLaborCostWorkbenchAudit {
  const checkedCases = [
    "captures_inputs",
    "blocks_unreviewed_sources",
    "requires_cost_parameters",
    "allows_orientative_total_when_ready",
    "consultant_precision_line",
    "restaurant_voice",
  ];

  if (!args.shouldUse) {
    return {
      verdict: "pass",
      checkedCases,
      warnings: [],
      capturesInputs: true,
      blocksUnreviewedSources: true,
      requiresCostParameters: true,
      allowsOrientativeTotalWhenReady: true,
      requiresConsultantPrecisionLine: true,
      usesRestaurantVoice: true,
    };
  }

  const capturesInputs = args.knownInputs.length > 0 || args.missingInputs.length > 0;
  const blocksUnreviewedSources = args.forbiddenMoves.some((move) =>
    /draft|non citabili|inventare/i.test(move),
  );
  const requiresCostParameters = args.missingInputs.some((item) =>
    /parametri|aliquote|inail|consulente/i.test(item),
  );
  const allowsOrientativeTotalWhenReady =
    args.mode === "ready_for_orientative_estimate" ||
    /solo quando/i.test(args.orientativeEstimateRule);
  const requiresConsultantPrecisionLine = /consulente/i.test(
    args.consultantPrecisionLine,
  );
  const usesRestaurantVoice = /ristoratore|locale|assunzione|costo/i.test(
    `${args.nextMove} ${args.orientativeEstimateRule}`,
  );
  const warnings = [
    capturesInputs ? "" : "input_capture_missing",
    blocksUnreviewedSources ? "" : "unreviewed_source_block_missing",
    requiresCostParameters ? "" : "cost_parameters_requirement_missing",
    allowsOrientativeTotalWhenReady ? "" : "orientative_total_rule_missing",
    requiresConsultantPrecisionLine ? "" : "consultant_precision_line_missing",
    usesRestaurantVoice ? "" : "restaurant_voice_missing",
  ].filter(Boolean);

  return {
    verdict: warnings.length ? "warning" : "pass",
    checkedCases,
    warnings,
    capturesInputs,
    blocksUnreviewedSources,
    requiresCostParameters,
    allowsOrientativeTotalWhenReady,
    requiresConsultantPrecisionLine,
    usesRestaurantVoice,
  };
}

function buildPromptBlock(args: NoraLaborCostWorkbench): string {
  if (!args.shouldUse) {
    return "NORA_LABOR_COST_WORKBENCH:\n- version: N.labor.cost.1\n- mode: off";
  }

  return [
    "NORA_LABOR_COST_WORKBENCH",
    "- version: N.labor.cost.1",
    "- Scopo: quando il titolare chiede quanto costa assumere una persona, Nora prepara davvero la scheda e calcola solo se le basi governate sono pronte.",
    `- mode: ${args.mode}`,
    `- reason: ${args.reason}`,
    `- source_state: ${args.sourceState}`,
    `- role: ${args.role || "mancante"}`,
    `- level: ${args.level || "mancante"}`,
    `- weekly_hours: ${args.weeklyHours || "mancante"}`,
    `- contract_family: ${args.contractFamily || "mancante"}`,
    "DATI_PRESI:",
    ...(args.knownInputs.length ? args.knownInputs : ["- nessun dato operativo gia affidabile"]),
    "DATI_MANCANTI:",
    ...args.missingInputs.map((item) => `- ${item}`),
    "OUTPUT_AMMESSI:",
    ...args.allowedOutputs.map((item) => `- ${item}`),
    `REGOLA_STIMA_ORIENTATIVA: ${args.orientativeEstimateRule}`,
    `RIGA_PRECISIONE_CONSULENTE: ${args.consultantPrecisionLine}`,
    `PROSSIMA_MOSSA: ${args.nextMove}`,
    "NON_FARE:",
    ...args.forbiddenMoves.map((item) => `- ${item}`),
    `AUDIT_LABOR_COST: ${args.audit.verdict}`,
    args.audit.warnings.length
      ? `WARNINGS_LABOR_COST: ${args.audit.warnings.join(",")}`
      : "WARNINGS_LABOR_COST: none",
    `SINTESI_LABOR_COST: ${args.summary}`,
  ].join("\n");
}

export function buildNoraLaborCostWorkbench(
  args: BuildNoraLaborCostWorkbenchArgs,
): NoraLaborCostWorkbench {
  const shouldUse = detectLaborIntent(args);
  const source = normalizeText(args.userMessage);
  const role = shouldUse ? extractRole(source) : null;
  const level = shouldUse ? extractLevel(source) : null;
  const weeklyHours = shouldUse ? extractWeeklyHours(source) : null;
  const contractFamily = shouldUse ? inferContractFamily(source) : null;
  const sourceState = shouldUse
    ? resolveSourceState({
        docsSources: args.docsSources,
        dataFirstSourceContract: args.dataFirstSourceContract,
      })
    : "none_in_payload";
  const mode: NoraLaborCostWorkbenchMode = shouldUse
    ? sourceState === "ready_in_payload"
      ? "ready_for_orientative_estimate"
      : "source_pending_sheet"
    : "off";
  const knownInputs = shouldUse
    ? buildKnownInputs({ role, level, weeklyHours, contractFamily })
    : [];
  const missingInputs = shouldUse
    ? buildMissingInputs({ role, level, weeklyHours, contractFamily, sourceState })
    : [];
  const allowedOutputs = shouldUse ? buildAllowedOutputs(mode) : [];
  const forbiddenMoves = shouldUse ? buildForbiddenMoves() : [];
  const orientativeEstimateRule =
    "Se e solo se sono presenti riga CCNL reviewed/citable e parametri costo lavoro governati, calcola costo totale mensile/annuo come stima di massima; dichiara possibili scostamenti per aliquote, INAIL, sede, agevolazioni, assenze, contratto applicato e impostazioni del consulente.";
  const consultantPrecisionLine =
    "Per il costo preciso e definitivo Nora deve rimandare alla conferma del consulente del lavoro, senza svalutare la stima orientativa.";
  const nextMove =
    mode === "ready_for_orientative_estimate"
      ? "calcola la stima orientativa, mostra le voci principali e chiudi con verifica consulente"
      : "compila la scheda assunzione con i dati gia presi e chiedi solo il primo dato davvero bloccante";
  const audit = buildAudit({
    shouldUse,
    mode,
    knownInputs,
    missingInputs,
    forbiddenMoves,
    orientativeEstimateRule,
    consultantPrecisionLine,
    nextMove,
  });
  const summary = shouldUse
    ? `labor_cost:${mode}:${audit.verdict}`
    : "labor_cost:off";
  const workbench: NoraLaborCostWorkbench = {
    shouldUse,
    version: "N.labor.cost.1",
    mode,
    reason: shouldUse
      ? `owner:${args.ownerOperatingResponseContract.mode};source:${sourceState}`
      : "no_labor_cost_intent",
    role,
    level,
    weeklyHours,
    contractFamily,
    knownInputs,
    missingInputs,
    sourceState,
    allowedOutputs,
    forbiddenMoves,
    orientativeEstimateRule,
    consultantPrecisionLine,
    nextMove,
    audit,
    summary,
    promptBlock: "",
  };

  return {
    ...workbench,
    promptBlock: buildPromptBlock(workbench),
  };
}
