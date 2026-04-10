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

  return args.responseStrategy;
}
