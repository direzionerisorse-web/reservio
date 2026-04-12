export type TaskRuntimeActionHint = {
  kind: "ask" | "prepare" | "navigate" | "hold";
  label: string;
  reason?: string | null;
  questionKey?: string | null;
  target?: string | null;
  targetPage?: "staff_day" | "staff_schedule" | null;
  targetDate?: string | null;
  targetNoraFocus?: "review" | null;
  reviewDeptId?: string | null;
  reviewWillApplyCount?: number | null;
  reviewConfirmCount?: number | null;
  reviewUncoveredCount?: number | null;
  plannerReviewStage?:
    | "review_in_progress"
    | "review_ready_to_close"
    | "partial_apply_pending_confirm"
    | null;
  payload?: Record<string, unknown> | null;
  constraints?:
    | Array<{
        key: string;
        value: string;
        source?: string | null;
      }>
    | null;
  protectedDomains?: string[] | null;
  blockedInterpretations?: string[] | null;
  uiConstraint?: string | null;
};

type TaskRuntimeConstraintHint = NonNullable<TaskRuntimeActionHint["constraints"]>[number];

function safeText(input: unknown, max = 240) {
  return String(input ?? "").trim().slice(0, Math.max(0, max));
}

function safeCount(input: unknown) {
  return typeof input === "number" && Number.isFinite(input)
    ? Math.max(0, input)
    : Number.isFinite(Number(input))
      ? Math.max(0, Number(input))
      : null;
}

function parseTaskRuntimeTarget(target: string | null) {
  const raw = safeText(target, 240);
  if (!raw) {
    return {
      targetPage: null,
      targetDate: null,
      targetNoraFocus: null,
    } as const;
  }

  const dayMatch = raw.match(/\/admin\/staff\/day\/(\d{4}-\d{2}-\d{2})/i);
  const hasReviewFocus = /[?&]noraFocus=review(?:&|$)/i.test(raw);

  if (dayMatch) {
    return {
      targetPage: "staff_day",
      targetDate: dayMatch[1] || null,
      targetNoraFocus: hasReviewFocus ? "review" : null,
    } as const;
  }

  if (/\/admin\/staff\/schedule(?:[/?]|$)/i.test(raw)) {
    return {
      targetPage: "staff_schedule",
      targetDate: null,
      targetNoraFocus: null,
    } as const;
  }

  return {
    targetPage: null,
    targetDate: null,
    targetNoraFocus: null,
  } as const;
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
  const target = safeText(raw.target, 240) || null;
  const parsedTarget = parseTaskRuntimeTarget(target);

  return {
    kind: kind as TaskRuntimeActionHint["kind"],
    label,
    reason: safeText(raw.reason, 160) || null,
    questionKey: safeText(raw.questionKey, 80) || null,
    target,
    targetPage: parsedTarget.targetPage,
    targetDate: parsedTarget.targetDate,
    targetNoraFocus: parsedTarget.targetNoraFocus,
    reviewDeptId:
      safeText(
        raw.reviewDeptId ||
          (raw.payload &&
          typeof raw.payload === "object" &&
          !Array.isArray(raw.payload)
            ? (raw.payload as Record<string, unknown>).reviewDeptId
            : null),
        120,
      ) || null,
    reviewWillApplyCount: safeCount(
      raw.reviewWillApplyCount ||
        (raw.payload &&
        typeof raw.payload === "object" &&
        !Array.isArray(raw.payload)
          ? (raw.payload as Record<string, unknown>).reviewWillApplyCount
          : null),
    ),
    reviewConfirmCount: safeCount(
      raw.reviewConfirmCount ||
        (raw.payload &&
        typeof raw.payload === "object" &&
        !Array.isArray(raw.payload)
          ? (raw.payload as Record<string, unknown>).reviewConfirmCount
          : null),
    ),
    reviewUncoveredCount: safeCount(
      raw.reviewUncoveredCount ||
        (raw.payload &&
        typeof raw.payload === "object" &&
        !Array.isArray(raw.payload)
          ? (raw.payload as Record<string, unknown>).reviewUncoveredCount
          : null),
    ),
    plannerReviewStage:
      safeText(
        safeText(
          raw.plannerReviewStage,
          60,
        ) ||
          (raw.payload &&
          typeof raw.payload === "object" &&
          !Array.isArray(raw.payload)
            ? (raw.payload as Record<string, unknown>).plannerReviewStage
            : null),
        60,
      ) === "review_in_progress" ||
      safeText(
        safeText(
          raw.plannerReviewStage,
          60,
        ) ||
          (raw.payload &&
          typeof raw.payload === "object" &&
          !Array.isArray(raw.payload)
            ? (raw.payload as Record<string, unknown>).plannerReviewStage
            : null),
        60,
      ) === "review_ready_to_close" ||
      safeText(
        safeText(
          raw.plannerReviewStage,
          60,
        ) ||
          (raw.payload &&
          typeof raw.payload === "object" &&
          !Array.isArray(raw.payload)
            ? (raw.payload as Record<string, unknown>).plannerReviewStage
            : null),
        60,
      ) === "partial_apply_pending_confirm"
        ? (safeText(
            safeText(
              raw.plannerReviewStage,
              60,
            ) ||
              (raw.payload &&
              typeof raw.payload === "object" &&
              !Array.isArray(raw.payload)
                ? (raw.payload as Record<string, unknown>).plannerReviewStage
                : null),
            60,
          ) as TaskRuntimeActionHint["plannerReviewStage"])
        : null,
    payload:
      raw.payload && typeof raw.payload === "object" && !Array.isArray(raw.payload)
        ? { ...(raw.payload as Record<string, unknown>) }
        : null,
    constraints: Array.isArray(raw.constraints)
      ? raw.constraints.reduce<TaskRuntimeConstraintHint[]>((acc, item) => {
          if (!item || typeof item !== "object") return acc;
          const key = safeText((item as Record<string, unknown>).key, 80);
          const value = safeText((item as Record<string, unknown>).value, 240);
          if (!key || !value) return acc;
          acc.push({
            key,
            value,
            source: safeText((item as Record<string, unknown>).source, 40) || null,
          });
          return acc;
        }, [])
      : null,
    protectedDomains: Array.isArray(raw.protectedDomains)
      ? raw.protectedDomains.map((item) => safeText(item, 80)).filter(Boolean)
      : null,
    blockedInterpretations: Array.isArray(raw.blockedInterpretations)
      ? raw.blockedInterpretations
          .map((item) => safeText(item, 120))
          .filter(Boolean)
      : null,
    uiConstraint: safeText(raw.uiConstraint, 240) || null,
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

export function detectTaskRuntimeOperationalFocus(
  taskRuntimeAction?: TaskRuntimeActionHint | null,
):
  | "reservation_management"
  | "table_management"
  | "staff_planning"
  | null {
  const hint = taskRuntimeAction ?? null;
  if (!hint) return null;

  const protectedDomains = Array.isArray(hint.protectedDomains)
    ? hint.protectedDomains.map((item) => safeText(item, 80).toLowerCase())
    : [];
  const target = safeText(hint.target, 240).toLowerCase();

  if (protectedDomains.includes("reservation_management")) {
    return "reservation_management";
  }

  if (protectedDomains.includes("table_management")) {
    return "table_management";
  }

  if (protectedDomains.includes("staff_planning")) {
    return "staff_planning";
  }

  if (
    target.includes("/admin/reservations") ||
    target.includes("/admin/calendar") ||
    target.includes("/admin/checkin") ||
    target.includes("/admin/customers")
  ) {
    return "reservation_management";
  }

  if (target.includes("/admin/tables") || target.includes("/admin/floor")) {
    return "table_management";
  }

  if (target.includes("/admin/staff")) {
    return "staff_planning";
  }

  return null;
}
