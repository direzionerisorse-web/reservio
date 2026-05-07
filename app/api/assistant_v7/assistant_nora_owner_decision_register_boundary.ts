import type { NoraOwnerDecisionRegister } from "./assistant_nora_owner_decision_register";
import type { NoraRestaurantSourceResponsePolicy } from "./assistant_restaurant_source_response_policy";

export type NoraDecisionBoundaryMode =
  | "mixed_service_strategy"
  | "low_reversibility"
  | "impact_conflict"
  | "regulated_boundary"
  | "off";

export type NoraDecisionReversibility =
  | "quick_reversible"
  | "shift_limited"
  | "trace_leaving"
  | "structural"
  | "unknown";

export type NoraDecisionImpactSurface =
  | "compliance"
  | "guest"
  | "quality_standard"
  | "team"
  | "role_hierarchy"
  | "margin";

export type NoraDecisionRegisterBoundaryAudit = {
  verdict: "pass" | "warning";
  checkedCases: string[];
  warnings: string[];
  hasSafeImmediateMove: boolean;
  hasDeferredFrame: boolean;
  asksOnlyIfNoSafeMove: boolean;
  hasImpactPriority: boolean;
  protectsHigherSurface: boolean;
};

export type NoraDecisionRegisterBoundary = {
  shouldUse: boolean;
  version: "N.owner.decision_register.boundary.1";
  mode: NoraDecisionBoundaryMode;
  reason: string;
  reversibility: NoraDecisionReversibility;
  impactSurfaces: NoraDecisionImpactSurface[];
  impactPriority: NoraDecisionImpactSurface | "none";
  impactSurfaceOrder: NoraDecisionImpactSurface[];
  conflictRule: string;
  exceptionRule: string;
  safeImmediateMove: string;
  deferredDecisionFrame: string;
  askOnlyIfNoSafeMove: boolean;
  forbiddenMoves: string[];
  audit: NoraDecisionRegisterBoundaryAudit;
  promptBlock: string;
  summary: string;
};

type BuildNoraDecisionRegisterBoundaryArgs = {
  userMessage: string;
  decisionRegister: NoraOwnerDecisionRegister;
  sourceResponsePolicy: NoraRestaurantSourceResponsePolicy;
};

const IMPACT_SURFACE_ORDER: NoraDecisionImpactSurface[] = [
  "compliance",
  "guest",
  "quality_standard",
  "team",
  "role_hierarchy",
  "margin",
];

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

function detectImpactSurfaces(text: string): NoraDecisionImpactSurface[] {
  const surfaces = new Set<NoraDecisionImpactSurface>();

  if (
    hasAny(text, [
      /\b(haccp|allergen|privacy|gdpr|ccnl|sicurezza|obbligo|normativ|nas|asl|controllo ufficiale)\b/,
    ])
  ) {
    surfaces.add("compliance");
  }

  if (
    hasAny(text, [
      /\b(cliente|ospite|tavolo|recensione|fiducia cliente|tavolo nervoso|cliente arrabbiato|esperienza|sala scoperta)\b/,
    ])
  ) {
    surfaces.add("guest");
  }

  if (
    hasAny(text, [
      /\b(qualita|standard|ritmo|servizio|sala|cucina|pass|bar|accoglienza|coerenza|troppa gente)\b/,
    ])
  ) {
    surfaces.add("quality_standard");
  }

  if (
    hasAny(text, [
      /\b(squadra|staff|morale|tensione|comunicazione interna|nuovi|turno scoperto|copertura|sposto|metto al bar|metto in sala)\b/,
    ])
  ) {
    surfaces.add("team");
  }

  if (
    hasAny(text, [
      /\b(responsabile|capo sala|caposala|ruolo|responsabilita|gerarchia|precedente|metto a capo|tolgo responsabilita)\b/,
    ])
  ) {
    surfaces.add("role_hierarchy");
  }

  if (hasAny(text, [/\b(margine|costo|coprire un buco|efficienza|risparmio|food cost)\b/])) {
    surfaces.add("margin");
  }

  return Array.from(surfaces);
}

function detectReversibility(args: {
  text: string;
  decisionRegister: NoraOwnerDecisionRegister;
}): NoraDecisionReversibility {
  if (
    hasAny(args.text, [
      /\b(assumo|assumere|investo|investire|cambio format|cambio standard|apro|aprire|socio|contratto lungo)\b/,
    ])
  ) {
    return "structural";
  }

  if (
    hasAny(args.text, [
      /\b(creo precedente|precedente|prometto al cliente|promessa al cliente|tolgo responsabilita|do la responsabilita|gli do tutta la sala|metto a capo|sacrifico qualita)\b/,
    ])
  ) {
    return "trace_leaving";
  }

  if (
    hasAny(args.text, [
      /\b(stasera|questa sera|oggi|per il turno|tutto il turno|sposto|metto al bar|metto in sala|zona limitata)\b/,
    ])
  ) {
    return "shift_limited";
  }

  if (
    args.decisionRegister.mode === "service_immediate" ||
    hasAny(args.text, [/\b(adesso|ora|subito|cinque minuti|due minuti|momento)\b/])
  ) {
    return "quick_reversible";
  }

  return "unknown";
}

function resolveMode(args: {
  text: string;
  decisionRegister: NoraOwnerDecisionRegister;
  sourceResponsePolicy: NoraRestaurantSourceResponsePolicy;
  reversibility: NoraDecisionReversibility;
  impactSurfaces: NoraDecisionImpactSurface[];
}): { mode: NoraDecisionBoundaryMode; reason: string } {
  const hasImmediateSignal =
    args.decisionRegister.mode === "service_immediate" ||
    hasAny(args.text, [/\b(stasera|questa sera|adesso|ora|subito|oggi|nel servizio|durante il servizio)\b/]);
  const hasStructuralSignal =
    args.decisionRegister.mode === "strategic_owner_table" ||
    hasAny(args.text, [
      /\b(responsabile|assumo|capo sala|caposala|investo|cambio|tolgo|do la responsabilita|sacrifico|precedente|prometto|standard|sposto|metto al bar|metto in sala)\b/,
    ]);
  const hasLowReversibility =
    args.reversibility === "trace_leaving" || args.reversibility === "structural";

  if (
    args.sourceResponsePolicy.mode === "regulated_fail_closed" ||
    args.impactSurfaces.includes("compliance")
  ) {
    return { mode: "regulated_boundary", reason: "compliance_surface_detected" };
  }

  if (hasImmediateSignal && hasStructuralSignal) {
    return {
      mode: "mixed_service_strategy",
      reason: "immediate_and_structural_signals",
    };
  }

  if (hasLowReversibility) {
    return { mode: "low_reversibility", reason: `reversibility:${args.reversibility}` };
  }

  if (args.impactSurfaces.length > 1) {
    return { mode: "impact_conflict", reason: "multiple_impact_surfaces" };
  }

  return { mode: "off", reason: "no_boundary_needed" };
}

function impactPriorityFor(
  surfaces: NoraDecisionImpactSurface[],
): NoraDecisionImpactSurface | "none" {
  return IMPACT_SURFACE_ORDER.find((surface) => surfaces.includes(surface)) || "none";
}

function safeImmediateMoveFor(args: {
  text: string;
  mode: NoraDecisionBoundaryMode;
  impactPriority: NoraDecisionImpactSurface | "none";
  reversibility: NoraDecisionReversibility;
}) {
  if (args.impactPriority === "compliance") {
    return "Metti prima in sicurezza obbligo o rischio: fai la mossa prudente ora e rimanda il via libera alla verifica competente.";
  }

  if (/\b(responsabile|capo sala|caposala)\b/.test(args.text)) {
    return "Per adesso usa prova controllata: zona limitata, responsabilita chiara, non tutta la sala in mano.";
  }

  if (/\b(sposto|metto al bar|bar)\b/.test(args.text)) {
    return "Per adesso non svuotare una zona critica: se la persona tiene la sala, usa supporto a finestre brevi o sposta una figura meno centrale.";
  }

  if (args.impactPriority === "guest" || args.impactPriority === "quality_standard") {
    return "Proteggi ospite e standard: scegli la mossa che regge il servizio adesso senza creare un precedente pesante.";
  }

  if (args.mode === "low_reversibility" || args.reversibility === "trace_leaving") {
    return "Per adesso fai solo la parte reversibile della scelta e lascia fuori cio che crea precedente.";
  }

  return "Fai la mossa prudente adesso, tenendola temporanea e controllabile.";
}

function deferredDecisionFrameFor(args: {
  impactPriority: NoraDecisionImpactSurface | "none";
  reversibility: NoraDecisionReversibility;
}) {
  if (args.impactPriority === "compliance") {
    return "Dopo verifica fonte, procedura o responsabile competente prima di trasformarla in regola del locale.";
  }

  if (args.impactPriority === "guest" || args.impactPriority === "quality_standard") {
    return "Dopo il servizio guarda effetto su ospite, ritmo e standard prima di rendere stabile la scelta.";
  }

  if (args.impactPriority === "team" || args.impactPriority === "role_hierarchy") {
    return "Dopo valuta effetto su squadra, autorevolezza, ruoli e precedenti creati.";
  }

  if (args.reversibility === "structural") {
    return "Prima della decisione piena raccogli segnali, prova controllata e condizioni minime di conferma.";
  }

  return "Quando il servizio respira, decidi se confermare la scelta o riportarla alla normalita.";
}

function forbiddenMovesFor(mode: NoraDecisionBoundaryMode) {
  const common = [
    "non scegliere alla cieca tra urgenza e strategia",
    "non inventare che una persona sia critica se il sistema non lo sa",
    "non trasformare una deviazione temporanea in regola del locale",
    "non chiedere chiarimenti se esiste una mossa prudente disponibile",
    "non usare parole interne o tecniche nella risposta visibile",
  ];

  if (mode === "regulated_boundary") {
    return [...common, "non dare via libera regolato senza fonte o responsabile competente"];
  }

  return common;
}

function buildAudit(args: {
  mode: NoraDecisionBoundaryMode;
  impactPriority: NoraDecisionImpactSurface | "none";
  safeImmediateMove: string;
  deferredDecisionFrame: string;
  askOnlyIfNoSafeMove: boolean;
  conflictRule: string;
}) {
  const text = [
    args.safeImmediateMove,
    args.deferredDecisionFrame,
    args.conflictRule,
  ]
    .join(" ")
    .toLowerCase();
  const warnings: string[] = [];
  const hasSafeImmediateMove =
    args.mode === "off" ||
    text.includes("adesso") ||
    text.includes("ora") ||
    text.includes("per adesso") ||
    text.includes("prima");
  const hasDeferredFrame =
    args.mode === "off" ||
    text.includes("dopo") ||
    text.includes("quando il servizio") ||
    text.includes("prima della decisione piena");
  const hasImpactPriority = args.mode === "off" || args.impactPriority !== "none";
  const protectsHigherSurface =
    args.mode === "off" ||
    (args.conflictRule.includes("superficie piu alta") &&
      args.conflictRule.includes("limita il danno"));

  if (!hasSafeImmediateMove) warnings.push("safe_immediate_move_missing");
  if (!hasDeferredFrame) warnings.push("deferred_frame_missing");
  if (!args.askOnlyIfNoSafeMove) warnings.push("ask_only_if_no_safe_move_disabled");
  if (!hasImpactPriority) warnings.push("impact_priority_missing");
  if (!protectsHigherSurface) warnings.push("higher_surface_protection_missing");

  return {
    verdict: warnings.length ? "warning" : "pass",
    checkedCases: [
      "safe_immediate_move",
      "deferred_frame",
      "ask_only_if_no_safe_move",
      "impact_priority",
      "higher_surface_protection",
    ],
    warnings,
    hasSafeImmediateMove,
    hasDeferredFrame,
    asksOnlyIfNoSafeMove: args.askOnlyIfNoSafeMove,
    hasImpactPriority,
    protectsHigherSurface,
  } satisfies NoraDecisionRegisterBoundaryAudit;
}

function buildPromptBlock(boundary: NoraDecisionRegisterBoundary) {
  if (!boundary.shouldUse) return "";

  return [
    "NORA_OWNER_DECISION_REGISTER_BOUNDARY_V1",
    "- Scopo: gestire decisioni miste tra urgenza operativa e peso strategico.",
    "- Questo blocco non aggiunge dati, fonti, memoria o azioni: valuta impatto e forma della risposta.",
    `- mode: ${boundary.mode}`,
    `- reason: ${boundary.reason}`,
    `- reversibility: ${boundary.reversibility}`,
    `- impact_surfaces: ${boundary.impactSurfaces.join(",") || "none"}`,
    `- impact_priority: ${boundary.impactPriority}`,
    `- impact_surface_order: ${boundary.impactSurfaceOrder.join(">")}`,
    `REGOLA_CONFLITTO: ${boundary.conflictRule}`,
    `REGOLA_ECCEZIONE: ${boundary.exceptionRule}`,
    `SAFE_IMMEDIATE_MOVE: ${boundary.safeImmediateMove}`,
    `DEFERRED_DECISION_FRAME: ${boundary.deferredDecisionFrame}`,
    `ASK_ONLY_IF_NO_SAFE_MOVE: ${boundary.askOnlyIfNoSafeMove ? "yes" : "no"}`,
    "DA_EVITARE:",
    ...boundary.forbiddenMoves.map((line) => `- ${line}`),
    `AUDIT_DECISION_BOUNDARY: ${boundary.audit.verdict}`,
    boundary.audit.warnings.length
      ? `WARNINGS_DECISION_BOUNDARY: ${boundary.audit.warnings.join(",")}`
      : "WARNINGS_DECISION_BOUNDARY: none",
    `SINTESI_DECISION_BOUNDARY: ${boundary.summary}`,
  ].join("\n");
}

export function buildNoraDecisionRegisterBoundary(
  args: BuildNoraDecisionRegisterBoundaryArgs,
): NoraDecisionRegisterBoundary {
  const text = normalizeText(args.userMessage);
  const impactSurfaces = detectImpactSurfaces(text);
  const reversibility = detectReversibility({
    text,
    decisionRegister: args.decisionRegister,
  });
  const { mode, reason } = resolveMode({
    text,
    decisionRegister: args.decisionRegister,
    sourceResponsePolicy: args.sourceResponsePolicy,
    reversibility,
    impactSurfaces,
  });
  const shouldUse = mode !== "off";
  const impactPriority = impactPriorityFor(impactSurfaces);
  const conflictRule =
    "Se due superfici confliggono, proteggi la superficie piu alta e limita il danno su quella piu bassa.";
  const exceptionRule =
    "Puoi sacrificare temporaneamente una superficie piu bassa solo se la mossa e reversibile e dichiarata temporanea.";
  const safeImmediateMove = safeImmediateMoveFor({
    text,
    mode,
    impactPriority,
    reversibility,
  });
  const deferredDecisionFrame = deferredDecisionFrameFor({
    impactPriority,
    reversibility,
  });
  const askOnlyIfNoSafeMove = true;
  const forbiddenMoves = forbiddenMovesFor(mode);
  const audit = buildAudit({
    mode,
    impactPriority,
    safeImmediateMove,
    deferredDecisionFrame,
    askOnlyIfNoSafeMove,
    conflictRule,
  });
  const summary = shouldUse
    ? `decision_boundary:${mode}:${reversibility}:${impactPriority}:${audit.verdict}`
    : "decision_boundary:off";
  const boundary: NoraDecisionRegisterBoundary = {
    shouldUse,
    version: "N.owner.decision_register.boundary.1",
    mode,
    reason,
    reversibility,
    impactSurfaces,
    impactPriority,
    impactSurfaceOrder: IMPACT_SURFACE_ORDER,
    conflictRule,
    exceptionRule,
    safeImmediateMove,
    deferredDecisionFrame,
    askOnlyIfNoSafeMove,
    forbiddenMoves,
    audit,
    promptBlock: "",
    summary,
  };

  return {
    ...boundary,
    promptBlock: buildPromptBlock(boundary),
  };
}
