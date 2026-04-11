import type { ActiveFlow, AssistantAction } from "./1_core";
import { isLightOperationalFlowType } from "./1_core";
import type { TaskRuntimeActionHint } from "./assistant_task_runtime_clarification";

function safeRecord(input: unknown): Record<string, unknown> {
  return input && typeof input === "object" && !Array.isArray(input)
    ? { ...(input as Record<string, unknown>) }
    : {};
}

function readRuntimeTarget(taskRuntimeAction?: TaskRuntimeActionHint | null) {
  if (!taskRuntimeAction) return null;

  if (typeof taskRuntimeAction.target === "string" && taskRuntimeAction.target.trim()) {
    return taskRuntimeAction.target.trim();
  }

  if (
    typeof taskRuntimeAction.payload?.target === "string" &&
    taskRuntimeAction.payload.target.trim()
  ) {
    return taskRuntimeAction.payload.target.trim();
  }

  return null;
}

function shouldReplaceNavigateTarget(
  action: AssistantAction,
  runtimeTarget: string,
) {
  if (action.type !== "navigate") return false;
  const currentTarget = String(action.target || "").trim();
  if (!currentTarget) return true;
  if (currentTarget === runtimeTarget) return false;

  return !currentTarget.startsWith("/admin/");
}

export function applyTaskRuntimeActionPrecision(args: {
  action: AssistantAction;
  flowSuggested?: {
    type?: string;
    step?: number;
    data?: Record<string, unknown>;
  } | null;
  activeFlow?: ActiveFlow | null;
  taskRuntimeAction?: TaskRuntimeActionHint | null;
}) {
  const taskRuntimeAction = args.taskRuntimeAction ?? null;
  if (!taskRuntimeAction) {
    return {
      action: args.action,
      flowSuggested: args.flowSuggested ?? null,
    };
  }

  const runtimeTarget = readRuntimeTarget(taskRuntimeAction);
  let nextAction = args.action;

  if (taskRuntimeAction.kind === "navigate" && runtimeTarget) {
    if (nextAction.type === "none") {
      nextAction = {
        type: "navigate",
        target: runtimeTarget,
      };
    } else if (shouldReplaceNavigateTarget(nextAction, runtimeTarget)) {
      nextAction = {
        type: "navigate",
        target: runtimeTarget,
      };
    }
  }

  const activeFlowType = String(args.activeFlow?.type || "").trim();
  const flowSuggestedType = String(args.flowSuggested?.type || "").trim();
  const resolvedFlowType =
    flowSuggestedType && isLightOperationalFlowType(flowSuggestedType)
      ? flowSuggestedType
      : activeFlowType && isLightOperationalFlowType(activeFlowType)
        ? activeFlowType
        : "";

  if (!resolvedFlowType) {
    return {
      action: nextAction,
      flowSuggested: args.flowSuggested ?? null,
    };
  }

  const activeFlowData =
    args.activeFlow?.data && typeof args.activeFlow.data === "object"
      ? (args.activeFlow.data as Record<string, unknown>)
      : {};
  const flowSuggestedData = safeRecord(args.flowSuggested?.data);
  const existingRuntimeAction = safeRecord(activeFlowData.taskRuntimeAction);

  return {
    action: nextAction,
    flowSuggested: {
      type: resolvedFlowType,
      step:
        typeof args.flowSuggested?.step === "number" && Number.isFinite(args.flowSuggested.step)
          ? args.flowSuggested.step
          : typeof args.activeFlow?.step === "number" && Number.isFinite(args.activeFlow.step)
            ? args.activeFlow.step
            : 1,
      data: {
        ...activeFlowData,
        ...flowSuggestedData,
        taskRuntimeAction: {
          ...existingRuntimeAction,
          ...taskRuntimeAction,
          target: runtimeTarget || taskRuntimeAction.target || null,
          targetPage: taskRuntimeAction.targetPage || null,
          targetDate: taskRuntimeAction.targetDate || null,
          targetNoraFocus: taskRuntimeAction.targetNoraFocus || null,
          plannerReviewStage: taskRuntimeAction.plannerReviewStage || null,
          reviewDeptId: taskRuntimeAction.reviewDeptId || null,
          reviewWillApplyCount:
            typeof taskRuntimeAction.reviewWillApplyCount === "number" &&
            Number.isFinite(taskRuntimeAction.reviewWillApplyCount)
              ? taskRuntimeAction.reviewWillApplyCount
              : null,
          reviewConfirmCount:
            typeof taskRuntimeAction.reviewConfirmCount === "number" &&
            Number.isFinite(taskRuntimeAction.reviewConfirmCount)
              ? taskRuntimeAction.reviewConfirmCount
              : null,
          reviewUncoveredCount:
            typeof taskRuntimeAction.reviewUncoveredCount === "number" &&
            Number.isFinite(taskRuntimeAction.reviewUncoveredCount)
              ? taskRuntimeAction.reviewUncoveredCount
              : null,
          payload: {
            ...safeRecord(existingRuntimeAction.payload),
            ...safeRecord(taskRuntimeAction.payload),
            ...(runtimeTarget ? { target: runtimeTarget } : {}),
            ...(taskRuntimeAction.targetPage
              ? { targetPage: taskRuntimeAction.targetPage }
              : {}),
            ...(taskRuntimeAction.targetDate
              ? { targetDate: taskRuntimeAction.targetDate }
              : {}),
            ...(taskRuntimeAction.targetNoraFocus
              ? { targetNoraFocus: taskRuntimeAction.targetNoraFocus }
              : {}),
            ...(taskRuntimeAction.plannerReviewStage
              ? { plannerReviewStage: taskRuntimeAction.plannerReviewStage }
              : {}),
            ...(taskRuntimeAction.reviewDeptId
              ? { reviewDeptId: taskRuntimeAction.reviewDeptId }
              : {}),
            ...(typeof taskRuntimeAction.reviewWillApplyCount === "number" &&
            Number.isFinite(taskRuntimeAction.reviewWillApplyCount)
              ? { reviewWillApplyCount: taskRuntimeAction.reviewWillApplyCount }
              : {}),
            ...(typeof taskRuntimeAction.reviewConfirmCount === "number" &&
            Number.isFinite(taskRuntimeAction.reviewConfirmCount)
              ? { reviewConfirmCount: taskRuntimeAction.reviewConfirmCount }
              : {}),
            ...(typeof taskRuntimeAction.reviewUncoveredCount === "number" &&
            Number.isFinite(taskRuntimeAction.reviewUncoveredCount)
              ? { reviewUncoveredCount: taskRuntimeAction.reviewUncoveredCount }
              : {}),
          },
        },
      },
    },
  };
}
