import type { AssistantAction } from "./1_core";
import type { AssistantUiContext } from "./assistant_nora_prompt";
import type { NoraTaskNextUsefulAction, NoraTaskStateV1 } from "./assistant_task_state";

function isOnStaffSchedule(uiContext?: AssistantUiContext | null) {
  const pathname = String(uiContext?.pathname || "").trim().toLowerCase();
  const pageKey = String(uiContext?.pageKey || "").trim().toLowerCase();
  const moduleKey = String(uiContext?.moduleKey || "").trim().toLowerCase();

  return (
    pathname.includes("/admin/staff/schedule") ||
    pageKey === "admin__staff__schedule" ||
    moduleKey === "staff_schedule"
  );
}

function buildStaffPlanningTarget(taskState: NoraTaskStateV1) {
  return taskState.entityRef?.timeframe === "tomorrow" ? "staff?day=tomorrow" : "staff";
}

export function resolveTaskStateRuntimeAction(args: {
  taskState: NoraTaskStateV1;
  uiContext?: AssistantUiContext | null;
}): {
  effectiveTaskState: NoraTaskStateV1;
  action: AssistantAction;
  reason: string;
} {
  const taskState = args.taskState;
  const alreadyOnStaffSchedule = isOnStaffSchedule(args.uiContext);
  const firstRequiredQuestion = taskState.pendingQuestions.find((question) => question.required);

  if (firstRequiredQuestion) {
    const ensuredAskAction: NoraTaskNextUsefulAction = {
      kind: "ask",
      label: firstRequiredQuestion.question,
      payload: {
        questionKey: firstRequiredQuestion.key,
      },
    };

    return {
      effectiveTaskState: {
        ...taskState,
        nextUsefulAction: ensuredAskAction,
      },
      action: { type: "none" },
      reason: `runtime_ask_${firstRequiredQuestion.key}`,
    };
  }

  if (taskState.taskKind === "staff_planning") {
    if (taskState.nextUsefulAction.kind === "navigate") {
      const target =
        typeof taskState.nextUsefulAction.payload?.target === "string"
          ? String(taskState.nextUsefulAction.payload.target)
          : buildStaffPlanningTarget(taskState);

      if (alreadyOnStaffSchedule) {
        return {
          effectiveTaskState: {
            ...taskState,
            nextUsefulAction: {
              kind: "prepare",
              label: "Siamo gia nei turni: adesso chiudiamo la base squadra sul blocco aperto.",
              payload: {
                target,
              },
            },
          },
          action: { type: "none" },
          reason: "runtime_prepare_on_staff_schedule",
        };
      }

      return {
        effectiveTaskState: {
          ...taskState,
          nextUsefulAction: {
            ...taskState.nextUsefulAction,
            payload: {
              ...(taskState.nextUsefulAction.payload || {}),
              target,
            },
          },
        },
        action: {
          type: "navigate",
          target,
        },
        reason: "runtime_navigate_to_staff_schedule",
      };
    }

    if (taskState.nextUsefulAction.kind === "prepare" && !alreadyOnStaffSchedule) {
      const target = buildStaffPlanningTarget(taskState);

      return {
        effectiveTaskState: {
          ...taskState,
          nextUsefulAction: {
            kind: "navigate",
            label: "Ti porto nei turni e chiudiamo subito la base squadra del blocco aperto.",
            payload: {
              target,
            },
          },
        },
        action: {
          type: "navigate",
          target,
        },
        reason: "runtime_upgrade_prepare_to_navigate",
      };
    }
  }

  return {
    effectiveTaskState: taskState,
    action: { type: "none" },
    reason: `runtime_${taskState.nextUsefulAction.kind}`,
  };
}
