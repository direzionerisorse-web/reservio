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
      reviewDeptId ? `task_runtime_review_dept:${reviewDeptId}` : "",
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
      primaryReason: `${args.brainDecision.primaryReason || "operational"} + task_runtime_planner_review`,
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

  if (taskRuntimeAction.kind === "navigate" || taskRuntimeAction.kind === "prepare") {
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
