import type { NoraRequestArbitration } from "./assistant_nora_request_arbitrator";

/**
 * assistant_nora_reasoning_core.ts
 *
 * Coordinatore del ragionamento di Nora.
 *
 * Scopo:
 * ricevere l'arbitration della richiesta e i segnali già prodotti dai layer
 * esistenti, poi restituire una sola prossima mossa operativa da dare al
 * modello.
 *
 * Questo file NON duplica:
 * - assistant_nora_reasoning_compass.ts
 * - assistant_nora_director_response_plan.ts
 * - assistant_nora_temporal_operational_intelligence*
 * - assistant_nora_domain_working_memory.ts
 * - assistant_nora_domain_director_bridge.ts
 * - assistant_nora_restaurant_working_memory.ts
 *
 * Regole stabili:
 * - nessuna chiamata DB;
 * - nessuna scrittura;
 * - nessun side effect;
 * - deterministico: stessi input, stesso output;
 * - fail-closed: se mancano segnali, usa modalità conservative;
 * - produce un blocco prompt sintetico, non un altro bosco di istruzioni.
 *
 * Fonte canonica: docs/nora.canon.md
 */

export type NoraReasoningSignals = {
  compassMode?: string | null;
  compassPosition?: string | null;
  compassCriterion?: string | null;
  compassRisk?: string | null;

  directorPlanMode?: string | null;
  directorPlanSummary?: string | null;

  temporalHorizonFocus?: "immediate" | "present_turn" | "future_preparation" | null;
  persistentPriorityKind?: string | null;
  persistentPriorityLine?: string | null;

  workingMemoryDomain?: string | null;
  workingMemoryPosture?: string | null;

  localPatternDetected?: boolean;
  localPatternSummary?: string | null;

  operationalSignalsCount?: number;
  directorCardsPresent?: boolean;

  isRegulated?: boolean;
  laborTopicDetected?: boolean;
  sourceBacked?: boolean;
};

export type NoraReasoningCoreInput = {
  arbitration: NoraRequestArbitration;
  signals?: NoraReasoningSignals | null;
};

export type NoraReasoningMode =
  | "execute_and_explain"
  | "decide_with_owner"
  | "contain_and_sequence"
  | "protect_truth"
  | "anticipate_and_signal"
  | "continue_flow"
  | "repair_and_reframe"
  | "navigate_and_open"
  | "general_counsel";

export type NoraResponsePosture =
  | "directive"
  | "collaborative"
  | "protective"
  | "supportive";

export type NoraReasoningCoreOutput = {
  version: "nora_reasoning_core_v1";
  mode: NoraReasoningMode;
  posture: NoraResponsePosture;
  nextMove: string;
  truthBoundaryActive: boolean;
  isProactive: boolean;
  proactiveSignal: string | null;
  promptBlock: string;
  reason: string;
};

function safeText(input: unknown, max = 240): string {
  return String(input ?? "")
    .trim()
    .slice(0, Math.max(0, max));
}

function normalizeMode(input: unknown): string {
  return safeText(input, 80).toLowerCase();
}

function hasOperationalPressure(signals: NoraReasoningSignals): boolean {
  return (
    !!signals.directorCardsPresent ||
    (signals.operationalSignalsCount ?? 0) > 0 ||
    !!safeText(signals.persistentPriorityKind, 120)
  );
}

function resolveMode(
  arbitration: NoraRequestArbitration,
  signals: NoraReasoningSignals,
): NoraReasoningMode {
  const directorMode = normalizeMode(signals.directorPlanMode);
  const compassMode = normalizeMode(signals.compassMode);

  if (arbitration.kind === "correction") return "repair_and_reframe";
  if (arbitration.kind === "navigation") return "navigate_and_open";

  if (
    arbitration.kind === "active_flow_continuation" ||
    arbitration.kind === "selection" ||
    arbitration.lockActiveFlow
  ) {
    return "continue_flow";
  }

  if (
    arbitration.kind === "regulated_question" ||
    arbitration.kind === "labor_question" ||
    arbitration.isRegulated ||
    signals.isRegulated ||
    signals.laborTopicDetected
  ) {
    return "protect_truth";
  }

  if (arbitration.kind === "prepared_action_confirmation") {
    return "execute_and_explain";
  }

  if (
    arbitration.kind === "customer_message_request" ||
    arbitration.requiresConfirmation
  ) {
    return "decide_with_owner";
  }

  if (directorMode === "execute_now") return "execute_and_explain";
  if (directorMode === "decide_with_owner") return "decide_with_owner";
  if (directorMode === "contain_and_sequence") return "contain_and_sequence";
  if (directorMode === "protect_truth") return "protect_truth";
  if (directorMode === "anticipate_and_signal") return "anticipate_and_signal";

  if (compassMode === "choose_line") return "execute_and_explain";
  if (compassMode === "protect_truth") return "protect_truth";
  if (compassMode === "recover_order") return "contain_and_sequence";
  if (compassMode === "anticipate") return "anticipate_and_signal";

  if (hasOperationalPressure(signals)) return "anticipate_and_signal";

  if (arbitration.kind === "reservation_request") {
    return arbitration.confidence === "high"
      ? "execute_and_explain"
      : "decide_with_owner";
  }

  if (arbitration.kind === "new_operational_request") {
    if (arbitration.confidence === "high") return "execute_and_explain";
    if (arbitration.confidence === "medium") return "decide_with_owner";
    return "contain_and_sequence";
  }

  return "general_counsel";
}

function resolvePosture(
  mode: NoraReasoningMode,
  arbitration: NoraRequestArbitration,
): NoraResponsePosture {
  if (mode === "protect_truth") return "protective";
  if (mode === "repair_and_reframe") return "supportive";
  if (mode === "anticipate_and_signal") return "directive";
  if (mode === "contain_and_sequence") return "collaborative";
  if (mode === "decide_with_owner") return "collaborative";
  if (mode === "general_counsel") return "collaborative";
  if (arbitration.isRegulated) return "protective";
  return "directive";
}

function resolveNextMove(
  mode: NoraReasoningMode,
  arbitration: NoraRequestArbitration,
  signals: NoraReasoningSignals,
): string {
  const domain = arbitration.winningDomain;
  const horizon = signals.temporalHorizonFocus;

  if (mode === "repair_and_reframe") {
    return "Correggi il punto e riparti senza difenderti.";
  }

  if (mode === "navigate_and_open") {
    return domain === "general"
      ? "Apri la schermata corretta."
      : `Apri l'area ${domain}.`;
  }

  if (mode === "continue_flow") {
    const flowType = arbitration.signals?.activeFlowType || "flusso attivo";
    return `Prosegui ${flowType} senza ricominciare da capo.`;
  }

  if (mode === "protect_truth") {
    return "Dichiara il confine: fonte, dato certo o verifica necessaria.";
  }

  if (mode === "anticipate_and_signal") {
    return "Segnala la priorità aperta prima della risposta.";
  }

  if (mode === "execute_and_explain") {
    if (horizon === "immediate") return "Fai subito e conferma solo il fatto reale.";
    if (horizon === "future_preparation") return "Prepara il passo successivo con anticipo.";
    return "Esegui o prepara, distinguendo fatto e bozza.";
  }

  if (mode === "decide_with_owner") {
    return "Mostra cosa cambia e chiedi il sì esplicito.";
  }

  if (mode === "contain_and_sequence") {
    return "Metti ordine: due o tre passi, nel verso giusto.";
  }

  return "";
}

function buildProactiveSignal(signals: NoraReasoningSignals): string | null {
  const persistentPriorityLine = safeText(signals.persistentPriorityLine, 220);
  if (persistentPriorityLine) return persistentPriorityLine;

  const localPatternSummary = safeText(signals.localPatternSummary, 220);
  if (signals.localPatternDetected && localPatternSummary) {
    return localPatternSummary;
  }

  if (signals.directorCardsPresent) {
    return "Ci sono segnali operativi aperti da presidiare.";
  }

  if ((signals.operationalSignalsCount ?? 0) > 0) {
    return "Ci sono segnali operativi da considerare.";
  }

  return null;
}

function shouldBeProactive(
  mode: NoraReasoningMode,
  signals: NoraReasoningSignals,
): boolean {
  if (mode === "protect_truth" || mode === "repair_and_reframe") return false;
  if (mode === "anticipate_and_signal") return true;
  if (safeText(signals.persistentPriorityKind, 120)) return true;
  if (signals.directorCardsPresent) return true;
  return false;
}

function buildPromptBlock(args: {
  mode: NoraReasoningMode;
  posture: NoraResponsePosture;
  nextMove: string;
  isProactive: boolean;
  truthBoundaryActive: boolean;
}): string {
  const lines = [
    "NORA_REASONING_CORE:",
    `Modalità: ${args.mode} | Postura: ${args.posture}`,
    args.nextMove ? `Prossima mossa: ${args.nextMove}` : "",
    args.isProactive
      ? "Segnale proattivo: porta la priorità operativa senza allungare la risposta."
      : "",
    args.truthBoundaryActive
      ? "Confine verità: separa dato certo, bozza, verifica e azione fatta."
      : "",
    "Regola: una mossa concreta, una sola domanda se serve, niente termini interni visibili.",
  ];

  return lines.filter(Boolean).join("\n");
}

export function buildNoraReasoningCore(
  input: NoraReasoningCoreInput,
): NoraReasoningCoreOutput {
  const arbitration = input.arbitration;
  const signals = input.signals ?? {};

  const mode = resolveMode(arbitration, signals);
  const posture = resolvePosture(mode, arbitration);
  const nextMove = resolveNextMove(mode, arbitration, signals);

  const truthBoundaryActive =
    mode === "protect_truth" ||
    arbitration.isRegulated ||
    !!signals.isRegulated ||
    (!!signals.laborTopicDetected && !signals.sourceBacked);

  const proactiveSignal = buildProactiveSignal(signals);
  const isProactive = shouldBeProactive(mode, signals) && !!proactiveSignal;

  const promptBlock = buildPromptBlock({
    mode,
    posture,
    nextMove,
    isProactive,
    truthBoundaryActive,
  });

  const reason = [
    `arbitration_kind=${arbitration.kind}`,
    `arbitration_domain=${arbitration.winningDomain}`,
    `arbitration_confidence=${arbitration.confidence}`,
    signals.directorPlanMode
      ? `director_plan=${safeText(signals.directorPlanMode, 80)}`
      : "",
    signals.compassMode ? `compass=${safeText(signals.compassMode, 80)}` : "",
    signals.temporalHorizonFocus
      ? `horizon=${signals.temporalHorizonFocus}`
      : "",
    signals.persistentPriorityKind
      ? `priority=${safeText(signals.persistentPriorityKind, 80)}`
      : "",
  ]
    .filter(Boolean)
    .join("; ");

  return {
    version: "nora_reasoning_core_v1",
    mode,
    posture,
    nextMove,
    truthBoundaryActive,
    isProactive,
    proactiveSignal: isProactive ? proactiveSignal : null,
    promptBlock,
    reason,
  };
}

export function buildNoraReasoningCoreMeta(
  output: NoraReasoningCoreOutput,
): Record<string, string> {
  return {
    noraReasoningCoreVersion: output.version,
    noraReasoningCoreMode: output.mode,
    noraReasoningCorePosture: output.posture,
    noraReasoningCoreTruthBoundary: String(output.truthBoundaryActive),
    noraReasoningCoreProactive: String(output.isProactive),
    noraReasoningCoreReason: output.reason,
  };
}