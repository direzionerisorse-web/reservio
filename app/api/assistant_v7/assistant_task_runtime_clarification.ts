export type TaskRuntimeActionHint = {
  kind: "ask" | "prepare" | "navigate" | "hold";
  label: string;
  reason?: string | null;
  questionKey?: string | null;
  target?: string | null;
};

function safeText(input: unknown, max = 240) {
  return String(input ?? "").trim().slice(0, Math.max(0, max));
}

export function readTaskRuntimeActionHint(
  input?: Record<string, unknown> | null,
): TaskRuntimeActionHint | null {
  const raw =
    input?.taskRuntimeAction &&
    typeof input.taskRuntimeAction === "object" &&
    !Array.isArray(input.taskRuntimeAction)
      ? (input.taskRuntimeAction as Record<string, unknown>)
      : null;
  if (!raw) return null;

  const kind = safeText(raw.kind, 40);
  const label = safeText(raw.label, 240);
  if (!label) return null;
  if (!["ask", "prepare", "navigate", "hold"].includes(kind)) return null;

  return {
    kind: kind as TaskRuntimeActionHint["kind"],
    label,
    reason: safeText(raw.reason, 160) || null,
    questionKey: safeText(raw.questionKey, 80) || null,
    target: safeText(raw.target, 120) || null,
  };
}

export function buildRuntimeClarificationOverride(args: {
  taskRuntimeAction?: TaskRuntimeActionHint | null;
  fallbackQuestion: string;
}) {
  const taskRuntimeAction = args.taskRuntimeAction ?? null;
  if (!taskRuntimeAction) return args.fallbackQuestion;

  if (taskRuntimeAction.kind === "ask" && taskRuntimeAction.label) {
    return taskRuntimeAction.label;
  }

  return args.fallbackQuestion;
}
