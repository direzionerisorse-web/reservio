import type {
  ResponseStrategy,
} from "./assistant_response_strategy";
import type { TaskRuntimeActionHint } from "./assistant_task_runtime_clarification";

export function applyTaskRuntimeResponseStrategyBias(args: {
  responseStrategy: ResponseStrategy;
  taskRuntimeAction?: TaskRuntimeActionHint | null;
}): ResponseStrategy {
  const taskRuntimeAction = args.taskRuntimeAction ?? null;
  if (!taskRuntimeAction) return args.responseStrategy;
  const plannerReviewStage = taskRuntimeAction.plannerReviewStage || null;
  const reviewDeepLinkActive =
    plannerReviewStage &&
    taskRuntimeAction.targetPage === "staff_day" &&
    taskRuntimeAction.targetNoraFocus === "review";

  if (
    taskRuntimeAction.kind === "ask" &&
    args.responseStrategy.kind !== "repair_reply" &&
    args.responseStrategy.kind !== "reservation_flow" &&
    args.responseStrategy.kind !== "local_howto"
  ) {
    return {
      kind: "guided_question",
      reason: `task_runtime_requires_question:${taskRuntimeAction.questionKey || "unknown"}`,
    };
  }

  if (
    reviewDeepLinkActive &&
    args.responseStrategy.kind !== "repair_reply" &&
    args.responseStrategy.kind !== "reservation_flow" &&
    args.responseStrategy.kind !== "local_howto" &&
    args.responseStrategy.kind !== "direct_answer"
  ) {
    return {
      kind: "direct_answer",
      reason: `task_runtime_day_review_blocks_soft_strategy:${plannerReviewStage}`,
    };
  }

  if (
    plannerReviewStage &&
    args.responseStrategy.kind !== "repair_reply" &&
    args.responseStrategy.kind !== "reservation_flow" &&
    args.responseStrategy.kind !== "local_howto" &&
    args.responseStrategy.kind !== "direct_answer"
  ) {
    return {
      kind: "direct_answer",
      reason: `task_runtime_planner_review_blocks_soft_strategy:${plannerReviewStage}`,
    };
  }

  if (
    (taskRuntimeAction.kind === "prepare" ||
      taskRuntimeAction.kind === "navigate" ||
      taskRuntimeAction.kind === "hold") &&
    (args.responseStrategy.kind === "guided_question" ||
      args.responseStrategy.kind === "guided_menu")
  ) {
    return {
      kind: "direct_answer",
      reason: `task_runtime_blocks_guided_question:${taskRuntimeAction.kind}`,
    };
  }

  return args.responseStrategy;
}
