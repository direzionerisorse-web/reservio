import type { AssistantAction } from "./1_core";
import type { AssistantUiContext } from "./assistant_nora_prompt";
import { buildStaffPlanningNavigateTarget } from "./assistant_staff_schedule_target";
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
  return buildStaffPlanningNavigateTarget(taskState.entityRef?.timeframe);
}

function hasStaffPlanningOperationalDraft(taskState: NoraTaskStateV1) {
  const liveDemand =
    taskState.collectedFacts.liveDemand &&
    typeof taskState.collectedFacts.liveDemand === "object"
      ? (taskState.collectedFacts.liveDemand as Record<string, unknown>)
      : null;
  if (!liveDemand) return false;

  const staffingDraft =
    liveDemand.staffingDraft && typeof liveDemand.staffingDraft === "object"
      ? (liveDemand.staffingDraft as Record<string, unknown>)
      : null;
  const writeAssistPlan =
    liveDemand.writeAssistPlan && typeof liveDemand.writeAssistPlan === "object"
      ? (liveDemand.writeAssistPlan as Record<string, unknown>)
      : null;
  const finalPlanDecision =
    liveDemand.finalPlanDecision && typeof liveDemand.finalPlanDecision === "object"
      ? (liveDemand.finalPlanDecision as Record<string, unknown>)
      : null;

  return !!(staffingDraft || writeAssistPlan || finalPlanDecision);
}

function canAbsorbPendingQuestion(taskState: NoraTaskStateV1, questionKey: string) {
  if (taskState.taskKind === "staff_planning") {
    if (questionKey === "department_optional") return true;

    if (questionKey === "service_moment") {
      return (
        taskState.entityRef?.serviceMoment === "lunch" ||
        taskState.entityRef?.serviceMoment === "dinner" ||
        taskState.entityRef?.serviceMoment === "full_day" ||
        hasStaffPlanningOperationalDraft(taskState)
      );
    }

    if (questionKey === "planning_basis") {
      return (
        taskState.collectedFacts.planningBasis === "booked" ||
        taskState.collectedFacts.planningBasis === "standard" ||
        hasStaffPlanningOperationalDraft(taskState)
      );
    }

    if (questionKey === "timeframe") {
      return (
        taskState.entityRef?.timeframe === "today" ||
        taskState.entityRef?.timeframe === "tomorrow" ||
        taskState.entityRef?.timeframe === "week" ||
        typeof taskState.entityRef?.date === "string"
      );
    }
  }

  if (taskState.taskKind === "restaurant_setup") {
    if (questionKey === "setup_next_block") return true;
  }

  return false;
}

function getFirstBlockingQuestion(taskState: NoraTaskStateV1) {
  return (
    taskState.pendingQuestions.find(
      (question) =>
        question.required && !canAbsorbPendingQuestion(taskState, question.key),
    ) || null
  );
}

export function resolveTaskStateRuntimeAction(args: {
  taskState: NoraTaskStateV1;
  uiContext?: AssistantUiContext | null;
}): {
  effectiveTaskState: NoraTaskStateV1;
  action: AssistantAction;
  flowDataPatch: Record<string, unknown>;
  reason: string;
} {
  const taskState = args.taskState;
  const alreadyOnStaffSchedule = isOnStaffSchedule(args.uiContext);
  const firstBlockingQuestion = getFirstBlockingQuestion(taskState);
  const protectedDomains = taskState.antiCollisionHints.protectedDomains;
  const blockedInterpretations =
    taskState.antiCollisionHints.blockedInterpretations;
  const uiConstraint = taskState.constraints.find(
    (constraint) => constraint.key === "ui_module" || constraint.key === "ui_pathname",
  );

  const buildFlowDataPatch = (input: {
    effectiveTaskState: NoraTaskStateV1;
    action: AssistantAction;
    reason: string;
    questionKey?: string;
    target?: string;
  }) => ({
    taskRuntimeAction: {
      kind: input.effectiveTaskState.nextUsefulAction.kind,
      label: input.effectiveTaskState.nextUsefulAction.label,
      reason: input.reason,
      questionKey: input.questionKey || null,
      target: input.target || null,
      payload:
        input.effectiveTaskState.nextUsefulAction.payload &&
        typeof input.effectiveTaskState.nextUsefulAction.payload === "object"
          ? { ...input.effectiveTaskState.nextUsefulAction.payload }
          : {},
      constraints: input.effectiveTaskState.constraints.map((constraint) => ({
        key: constraint.key,
        value: constraint.value,
        source: constraint.source || null,
      })),
      protectedDomains,
      blockedInterpretations,
      uiConstraint: uiConstraint?.value || null,
    },
  });

  if (firstBlockingQuestion) {
    const ensuredAskAction: NoraTaskNextUsefulAction = {
      kind: "ask",
      label: firstBlockingQuestion.question,
      payload: {
        questionKey: firstBlockingQuestion.key,
      },
    };

    return {
      effectiveTaskState: {
        ...taskState,
        nextUsefulAction: ensuredAskAction,
      },
      action: { type: "none" },
      flowDataPatch: buildFlowDataPatch({
        effectiveTaskState: {
          ...taskState,
          nextUsefulAction: ensuredAskAction,
        },
        action: { type: "none" },
        reason: `runtime_ask_${firstBlockingQuestion.key}`,
        questionKey: firstBlockingQuestion.key,
      }),
      reason: `runtime_ask_${firstBlockingQuestion.key}`,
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
          flowDataPatch: buildFlowDataPatch({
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
            target,
          }),
          reason: "runtime_prepare_on_staff_schedule",
        };
      }

      const navigatedTaskState = {
        ...taskState,
        nextUsefulAction: {
          ...taskState.nextUsefulAction,
          payload: {
            ...(taskState.nextUsefulAction.payload || {}),
            target,
          },
        },
      } satisfies NoraTaskStateV1;

      return {
        effectiveTaskState: navigatedTaskState,
        action: {
          type: "navigate",
          target,
        },
        flowDataPatch: buildFlowDataPatch({
          effectiveTaskState: navigatedTaskState,
          action: {
            type: "navigate",
            target,
          },
          reason: "runtime_navigate_to_staff_schedule",
          target,
        }),
        reason: "runtime_navigate_to_staff_schedule",
      };
    }

    if (taskState.nextUsefulAction.kind === "prepare" && !alreadyOnStaffSchedule) {
      const target = buildStaffPlanningTarget(taskState);
      const upgradedTaskState = {
        ...taskState,
        nextUsefulAction: {
          kind: "navigate",
          label: "Ti porto nei turni e chiudiamo subito la base squadra del blocco aperto.",
          payload: {
            target,
          },
        },
      } satisfies NoraTaskStateV1;

      return {
        effectiveTaskState: upgradedTaskState,
        action: {
          type: "navigate",
          target,
        },
        flowDataPatch: buildFlowDataPatch({
          effectiveTaskState: upgradedTaskState,
          action: {
            type: "navigate",
            target,
          },
          reason: "runtime_upgrade_prepare_to_navigate",
          target,
        }),
        reason: "runtime_upgrade_prepare_to_navigate",
      };
    }
  }

  return {
    effectiveTaskState: taskState,
    action: { type: "none" },
    flowDataPatch: buildFlowDataPatch({
      effectiveTaskState: taskState,
      action: { type: "none" },
      reason: `runtime_${taskState.nextUsefulAction.kind}`,
      questionKey:
        typeof taskState.nextUsefulAction.payload?.questionKey === "string"
          ? String(taskState.nextUsefulAction.payload.questionKey)
          : undefined,
      target:
        typeof taskState.nextUsefulAction.payload?.target === "string"
          ? String(taskState.nextUsefulAction.payload.target)
          : undefined,
    }),
    reason: `runtime_${taskState.nextUsefulAction.kind}`,
  };
}
