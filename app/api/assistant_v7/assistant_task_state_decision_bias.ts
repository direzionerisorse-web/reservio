import type { NoraTaskStateV1 } from "./assistant_task_state";

export type TaskStateDecisionBias = {
  shouldForceContinuationDecision: boolean;
  promptBlock: string;
  reason: string;
};

function normalizeTaskStateDecisionText(input: unknown): string {
  return String(input || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function isShortContinuationSignal(text: string): boolean {
  if (!text) return false;
  const tokens = text.split(" ").filter(Boolean);
  return text.length <= 56 || tokens.length <= 9;
}

function isAffirmativeContinuation(text: string): boolean {
  if (!text) return false;

  return (
    /\b(ok|okay|va bene|perfetto|si|sì|vai|procedi|continua|andiamo|fallo|fai tu|ci sta|esatto|giusto|bene|adesso|ora)\b/.test(
      text,
    ) ||
    /^(ok|vai|procedi|continua|andiamo|si|sì)$/i.test(text)
  );
}

function buildPromptBlock(taskState: NoraTaskStateV1) {
  const primaryPendingQuestion = taskState.pendingQuestions.find(
    (question) => question.required,
  );
  const missingSignalLine = primaryPendingQuestion
    ? `- segnale_mancante_prioritario: ${primaryPendingQuestion.key}`
    : "";

  return [
    "DECISIONE_TASK_STATE_ATTIVO:",
    `- step_corrente: ${String(taskState.currentStep || "").trim() || "task_aperto"}`,
    missingSignalLine,
    `- prossima_azione_utile: ${String(taskState.nextUsefulAction.label || "").trim() || "mantieni il task aperto"}`,
    "- Il task state non e solo memoria: decide il prossimo passo operativo da chiudere adesso.",
    "- Se manca un segnale richiesto, chiedi quello e non allargare la risposta.",
    "- Se il segnale manca gia poco o il task e pronto, chiudi il prossimo passo utile invece di tornare generico.",
  ]
    .filter(Boolean)
    .join("\n");
}

export function buildTaskStateDecisionBias(args: {
  taskState?: NoraTaskStateV1 | null;
  detourShieldActive?: boolean;
  userMessage: string;
}): TaskStateDecisionBias | null {
  const taskState = args.taskState ?? null;
  if (!taskState || !args.detourShieldActive) return null;

  const text = normalizeTaskStateDecisionText(args.userMessage);
  if (!text) return null;

  const requiredPendingQuestion = taskState.pendingQuestions.find(
    (question) => question.required,
  );

  const shouldForce =
    isAffirmativeContinuation(text) ||
    (isShortContinuationSignal(text) &&
      (!!requiredPendingQuestion || taskState.nextUsefulAction.kind !== "hold"));

  if (!shouldForce) return null;

  return {
    shouldForceContinuationDecision: true,
    promptBlock: buildPromptBlock(taskState),
    reason: requiredPendingQuestion
      ? `task_state_required_signal_${requiredPendingQuestion.key}`
      : `task_state_next_action_${taskState.nextUsefulAction.kind}`,
  };
}
