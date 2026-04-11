import type { NoraBrainDecision } from "./assistant_brain_core";
import type { TaskRuntimeActionHint } from "./assistant_task_runtime_clarification";

export function applyTaskRuntimeBrainBias(args: {
  brainDecision: NoraBrainDecision;
  taskRuntimeAction?: TaskRuntimeActionHint | null;
  activeFlowType?: string | null;
}): NoraBrainDecision {
  const taskRuntimeAction = args.taskRuntimeAction ?? null;
  if (!taskRuntimeAction) return args.brainDecision;
  const plannerReviewStage = taskRuntimeAction.plannerReviewStage || null;
  const reviewDeptId = taskRuntimeAction.reviewDeptId || null;
  const reviewWillApplyCount =
    typeof taskRuntimeAction.reviewWillApplyCount === "number" &&
    Number.isFinite(taskRuntimeAction.reviewWillApplyCount)
      ? Math.max(0, taskRuntimeAction.reviewWillApplyCount)
      : null;
  const reviewConfirmCount =
    typeof taskRuntimeAction.reviewConfirmCount === "number" &&
    Number.isFinite(taskRuntimeAction.reviewConfirmCount)
      ? Math.max(0, taskRuntimeAction.reviewConfirmCount)
      : null;
  const targetPage = taskRuntimeAction.targetPage || null;
  const targetDate = taskRuntimeAction.targetDate || null;
  const targetNoraFocus = taskRuntimeAction.targetNoraFocus || null;

  const reasonFlags = Array.from(
    new Set([
      ...(Array.isArray(args.brainDecision.reasonFlags)
        ? args.brainDecision.reasonFlags
        : []),
      "task_runtime_action_present",
      `task_runtime_action_kind:${taskRuntimeAction.kind}`,
      taskRuntimeAction.questionKey
        ? `task_runtime_question:${taskRuntimeAction.questionKey}`
        : "",
      taskRuntimeAction.target
        ? `task_runtime_target:${taskRuntimeAction.target}`
        : "",
      targetPage ? `task_runtime_target_page:${targetPage}` : "",
      targetDate ? `task_runtime_target_date:${targetDate}` : "",
      targetNoraFocus ? `task_runtime_target_nora_focus:${targetNoraFocus}` : "",
      reviewDeptId ? `task_runtime_review_dept:${reviewDeptId}` : "",
      reviewWillApplyCount != null
        ? `task_runtime_review_ready_lines:${reviewWillApplyCount}`
        : "",
      reviewConfirmCount != null
        ? `task_runtime_review_confirm_lines:${reviewConfirmCount}`
        : "",
      plannerReviewStage
        ? `task_runtime_planner_review_stage:${plannerReviewStage}`
        : "",
      args.activeFlowType ? `task_runtime_flow:${args.activeFlowType}` : "",
    ].filter(Boolean)),
  );

  if (plannerReviewStage) {
    return {
      ...args.brainDecision,
      shouldRespectActiveFlow: true,
      shouldPreferOperationalReply: true,
      primaryReason:
        plannerReviewStage === "review_ready_to_close"
          ? taskRuntimeAction.kind === "prepare"
            ? `${args.brainDecision.primaryReason || "operational"} + task_runtime_ready_to_close_prepare`
            : taskRuntimeAction.kind === "navigate"
              ? `${args.brainDecision.primaryReason || "operational"} + task_runtime_ready_to_close_navigate`
              : `${args.brainDecision.primaryReason || "operational"} + task_runtime_ready_to_close`
          : targetPage === "staff_day" && targetNoraFocus === "review"
          ? `${args.brainDecision.primaryReason || "operational"} + task_runtime_day_review`
          : `${args.brainDecision.primaryReason || "operational"} + task_runtime_planner_review`,
      reasonFlags,
    };
  }

  if (taskRuntimeAction.kind === "ask") {
    return {
      ...args.brainDecision,
      shouldRespectActiveFlow: true,
      shouldPreferOperationalReply: true,
      primaryReason: `${args.brainDecision.primaryReason || "operational"} + task_runtime_ask`,
      reasonFlags,
    };
  }

  if (
    taskRuntimeAction.kind === "navigate" ||
    taskRuntimeAction.kind === "prepare" ||
    taskRuntimeAction.kind === "hold"
  ) {
    return {
      ...args.brainDecision,
      shouldRespectActiveFlow: true,
      shouldPreferOperationalReply: true,
      primaryReason: `${args.brainDecision.primaryReason || "operational"} + task_runtime_${taskRuntimeAction.kind}`,
      reasonFlags,
    };
  }

  return {
    ...args.brainDecision,
    reasonFlags,
  };
}
