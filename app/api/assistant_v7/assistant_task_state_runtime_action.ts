import type { AssistantAction } from "./1_core";
import type { AssistantUiContext } from "./assistant_nora_prompt";
import { buildStaffPlanningNavigateTarget } from "./assistant_staff_schedule_target";
import type { NoraTaskNextUsefulAction, NoraTaskStateV1 } from "./assistant_task_state";

function noraPlannerDeptLabelFromId(input: unknown): string {
  const deptId = String(input || "").trim().toLowerCase();
  if (!deptId) return "";
  if (deptId === "no_dept") return "senza reparto";
  if (deptId.includes("kitchen") || deptId.includes("cucina") || deptId.includes("pizzeria")) {
    return "cucina";
  }
  if (
    deptId.includes("dining") ||
    deptId.includes("sala") ||
    deptId.includes("restaurant")
  ) {
    return "sala";
  }
  if (deptId.includes("bar")) return "bar";
  if (deptId.includes("host") || deptId.includes("accoglienza")) return "accoglienza";
  return "";
}

function noraPlannerLineCountLabel(
  input: number | null | undefined,
  singular: string,
  plural?: string,
  fallback?: string,
) {
  if (typeof input !== "number" || !Number.isFinite(input) || input <= 0) {
    return fallback || singular;
  }
  const pluralLabel = plural || singular;
  return input === 1 ? `1 ${singular}` : `${input} ${pluralLabel}`;
}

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

function isOnReservationsModule(uiContext?: AssistantUiContext | null) {
  const pathname = String(uiContext?.pathname || "").trim().toLowerCase();
  const pageKey = String(uiContext?.pageKey || "").trim().toLowerCase();
  const moduleKey = String(uiContext?.moduleKey || "").trim().toLowerCase();

  return (
    pathname.includes("/admin/reservations") ||
    pathname.includes("/admin/prenotazioni") ||
    pathname.includes("/admin/calendar") ||
    pathname.includes("/admin/checkin") ||
    pathname.includes("/admin/customers") ||
    pageKey === "reservations" ||
    pageKey === "prenotazioni" ||
    pageKey === "reservation_form" ||
    pageKey === "calendar" ||
    pageKey === "calendario" ||
    pageKey === "checkin" ||
    pageKey === "customers" ||
    moduleKey === "reservations" ||
    moduleKey === "prenotazioni" ||
    moduleKey === "reservation_form" ||
    moduleKey === "checkin" ||
    moduleKey === "customers"
  );
}

function isOnTablesModule(uiContext?: AssistantUiContext | null) {
  const pathname = String(uiContext?.pathname || "").trim().toLowerCase();
  const pageKey = String(uiContext?.pageKey || "").trim().toLowerCase();
  const moduleKey = String(uiContext?.moduleKey || "").trim().toLowerCase();

  return (
    pathname.includes("/admin/tables") ||
    pathname.includes("/admin/piantina_tavoli") ||
    pathname.includes("/admin/floor") ||
    pageKey === "tables" ||
    pageKey === "tavoli" ||
    pageKey === "floorplan" ||
    pageKey === "table_management" ||
    moduleKey === "tables" ||
    moduleKey === "tavoli" ||
    moduleKey === "floorplan" ||
    moduleKey === "table_management"
  );
}

function buildStaffPlanningTarget(taskState: NoraTaskStateV1) {
  return buildStaffPlanningNavigateTarget(taskState.entityRef?.timeframe);
}

function buildReservationManagementTarget(taskState: NoraTaskStateV1) {
  const focus = taskState.entityRef?.reservationFocus || taskState.collectedFacts.reservationFocus;
  const timeframe = taskState.entityRef?.timeframe || taskState.collectedFacts.timeframe;

  if (focus === "calendar") return "/admin/calendar";
  if (focus === "checkin") return "/admin/checkin";
  if (focus === "customers") return "/admin/customers";
  if (timeframe === "today") return "/admin/prenotazioni";
  return "/admin/reservations/manage";
}

function buildTableManagementTarget() {
  return "/admin/tables/advanced-page";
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

function readStaffPlanningDraftDecision(taskState: NoraTaskStateV1) {
  const liveDemand =
    taskState.collectedFacts.liveDemand &&
    typeof taskState.collectedFacts.liveDemand === "object"
      ? (taskState.collectedFacts.liveDemand as Record<string, unknown>)
      : null;
  const staffingDraft =
    liveDemand?.staffingDraft && typeof liveDemand.staffingDraft === "object"
      ? (liveDemand.staffingDraft as Record<string, unknown>)
      : null;
  const finalPlanDecision =
    staffingDraft?.finalPlanDecision &&
    typeof staffingDraft.finalPlanDecision === "object"
      ? (staffingDraft.finalPlanDecision as Record<string, unknown>)
      : null;
  const writeAssistPlan =
    staffingDraft?.writeAssistPlan && typeof staffingDraft.writeAssistPlan === "object"
      ? (staffingDraft.writeAssistPlan as Record<string, unknown>)
      : null;

  const mode =
    finalPlanDecision?.mode === "close_now" ||
    finalPlanDecision?.mode === "close_with_hold" ||
    finalPlanDecision?.mode === "needs_director_confirmation"
      ? finalPlanDecision.mode
      : null;
  const summary =
    typeof finalPlanDecision?.summary === "string"
      ? finalPlanDecision.summary.trim()
      : "";
  const closeNow = Array.isArray(finalPlanDecision?.closeNow)
    ? (finalPlanDecision.closeNow as unknown[])
        .filter((item) => typeof item === "string" && item.trim())
        .map((item) => String(item).trim())
    : [];
  const blockers = Array.isArray(finalPlanDecision?.blockers)
    ? (finalPlanDecision.blockers as unknown[])
        .filter((item) => typeof item === "string" && item.trim())
        .map((item) => String(item).trim())
    : [];
  const writeAssistReady = writeAssistPlan?.ready === true;

  return {
    mode,
    summary,
    closeNow,
    blockers,
    writeAssistReady,
  };
}

function readStaffPlanningPlannerReview(existingData?: Record<string, unknown> | null) {
  const review =
    existingData?.noraPlannerReview &&
    typeof existingData.noraPlannerReview === "object"
      ? (existingData.noraPlannerReview as Record<string, unknown>)
      : null;
  const metrics =
    review?.metrics && typeof review.metrics === "object"
      ? (review.metrics as Record<string, unknown>)
      : null;
  const lastEvent = String(review?.lastEvent || "").trim();
  const willApplyCount =
    typeof metrics?.willApplyCount === "number" &&
    Number.isFinite(metrics.willApplyCount)
      ? Math.max(0, metrics.willApplyCount)
      : 0;
  const confirmCount =
    typeof metrics?.confirmCount === "number" &&
    Number.isFinite(metrics.confirmCount)
      ? Math.max(0, metrics.confirmCount)
      : 0;
  const uncoveredCount =
    typeof metrics?.uncoveredCount === "number" &&
    Number.isFinite(metrics.uncoveredCount)
      ? Math.max(0, metrics.uncoveredCount)
      : 0;
  const hardBlockers =
    typeof metrics?.hardBlockers === "number" &&
    Number.isFinite(metrics.hardBlockers)
      ? Math.max(0, metrics.hardBlockers)
      : 0;

  return {
    lastEvent:
      lastEvent === "preview_opened" ||
      lastEvent === "line_promoted" ||
      lastEvent === "line_excluded" ||
      lastEvent === "apply_executed"
        ? lastEvent
        : null,
    deptId:
      typeof review?.deptId === "string" && review.deptId.trim()
        ? review.deptId.trim()
        : null,
    willApplyCount,
    confirmCount,
    uncoveredCount,
    hardBlockers,
  };
}

function buildStaffPlanningClosureAction(
  taskState: NoraTaskStateV1,
  alreadyOnStaffSchedule: boolean,
): NoraTaskNextUsefulAction | null {
  const decision = readStaffPlanningDraftDecision(taskState);
  const target = buildStaffPlanningTarget(taskState);
  const closureLead = decision.closeNow[0] || decision.summary;

  if (
    !decision.writeAssistReady &&
    decision.mode !== "close_now" &&
    decision.mode !== "close_with_hold"
  ) {
    return null;
  }

  if (decision.blockers.length > 0 && !decision.writeAssistReady) {
    return null;
  }

  if (alreadyOnStaffSchedule) {
    return {
      kind: "prepare",
      label: closureLead
        ? `Siamo gia nei turni: chiudi adesso ${closureLead}.`
        : "Siamo gia nei turni: chiudi adesso il blocco operativo che ho gia preparato.",
      payload: {
        target,
        closureMode: decision.mode || (decision.writeAssistReady ? "close_now" : null),
      },
    };
  }

  return {
    kind: "navigate",
    label: closureLead
      ? `Ti porto nei turni e chiudiamo subito ${closureLead}.`
      : "Ti porto nei turni e chiudiamo subito il blocco operativo gia maturo.",
    payload: {
      target,
      closureMode: decision.mode || (decision.writeAssistReady ? "close_now" : null),
    },
  };
}

function buildStaffPlanningPlannerReviewAction(args: {
  taskState: NoraTaskStateV1;
  existingData?: Record<string, unknown> | null;
  alreadyOnStaffSchedule: boolean;
}): NoraTaskNextUsefulAction | null {
  const plannerReview = readStaffPlanningPlannerReview(args.existingData);
  if (!plannerReview.lastEvent) return null;

  const target = buildStaffPlanningNavigateTarget(args.taskState.entityRef?.timeframe, {
    date:
      typeof args.taskState.entityRef?.date === "string"
        ? args.taskState.entityRef.date
        : null,
    noraFocus: "review",
    noraDeptId: plannerReview.deptId,
  });
  const deptLabel = noraPlannerDeptLabelFromId(plannerReview.deptId);

  if (
    plannerReview.lastEvent === "apply_executed" &&
    plannerReview.confirmCount > 0
  ) {
    return args.alreadyOnStaffSchedule
      ? {
          kind: "prepare",
          label:
            deptLabel
              ? `Siamo gia nei turni: rifiniamo solo le righe Nora rimaste da confermare su ${deptLabel}.`
              : plannerReview.deptId
                ? "Siamo gia nei turni: rifiniamo solo le righe Nora rimaste da confermare sul reparto gia aperto."
              : "Siamo gia nei turni: rifiniamo solo le righe Nora rimaste da confermare.",
          payload: {
            target,
            plannerReviewStage: "partial_apply_pending_confirm",
            reviewDeptId: plannerReview.deptId,
            reviewWillApplyCount: plannerReview.willApplyCount,
            reviewConfirmCount: plannerReview.confirmCount,
            reviewUncoveredCount: plannerReview.uncoveredCount,
          },
        }
      : {
          kind: "navigate",
          label:
            deptLabel
              ? `Ti porto nei turni: chiudiamo solo le righe Nora rimaste da confermare su ${deptLabel}.`
              : plannerReview.deptId
                ? "Ti porto nei turni: chiudiamo solo le righe Nora rimaste da confermare sul reparto gia aperto."
              : "Ti porto nei turni: chiudiamo solo le righe Nora rimaste da confermare.",
          payload: {
            target,
            plannerReviewStage: "partial_apply_pending_confirm",
            reviewDeptId: plannerReview.deptId,
            reviewWillApplyCount: plannerReview.willApplyCount,
            reviewConfirmCount: plannerReview.confirmCount,
            reviewUncoveredCount: plannerReview.uncoveredCount,
          },
        };
  }

  if (
    plannerReview.confirmCount === 0 &&
    plannerReview.willApplyCount > 0 &&
    plannerReview.uncoveredCount === 0 &&
    plannerReview.hardBlockers === 0 &&
    (plannerReview.lastEvent === "line_promoted" ||
      plannerReview.lastEvent === "line_excluded" ||
      plannerReview.lastEvent === "preview_opened")
  ) {
    return args.alreadyOnStaffSchedule
      ? {
          kind: "prepare",
          label:
            deptLabel
              ? `Siamo gia nei turni: su ${deptLabel} la review Nora e pronta, chiudiamo ${noraPlannerLineCountLabel(plannerReview.willApplyCount, "la riga pronta", "le righe pronte", "la parte pronta")} adesso.`
              : plannerReview.deptId
                ? `Siamo gia nei turni: la review Nora sul reparto gia aperto e pronta, chiudiamo ${noraPlannerLineCountLabel(plannerReview.willApplyCount, "la riga pronta", "le righe pronte", "la parte pronta")} adesso.`
                : `Siamo gia nei turni: la review Nora e pronta, chiudiamo ${noraPlannerLineCountLabel(plannerReview.willApplyCount, "la riga pronta", "le righe pronte", "la parte pronta")} adesso.`,
          payload: {
            target,
            plannerReviewStage: "review_ready_to_close",
            reviewDeptId: plannerReview.deptId,
            reviewWillApplyCount: plannerReview.willApplyCount,
            reviewConfirmCount: plannerReview.confirmCount,
            reviewUncoveredCount: plannerReview.uncoveredCount,
          },
        }
      : {
          kind: "navigate",
          label:
            deptLabel
              ? `Ti porto nei turni: su ${deptLabel} trovi ${noraPlannerLineCountLabel(plannerReview.willApplyCount, "la riga pronta", "le righe pronte", "la parte pronta")} da chiudere adesso.`
              : plannerReview.deptId
                ? `Ti porto nei turni: la review Nora sul reparto gia aperto ha ${noraPlannerLineCountLabel(plannerReview.willApplyCount, "la riga pronta", "le righe pronte", "la parte pronta")} da chiudere adesso.`
                : `Ti porto nei turni: la review Nora ha ${noraPlannerLineCountLabel(plannerReview.willApplyCount, "la riga pronta", "le righe pronte", "la parte pronta")} da chiudere adesso.`,
          payload: {
            target,
            plannerReviewStage: "review_ready_to_close",
            reviewDeptId: plannerReview.deptId,
            reviewWillApplyCount: plannerReview.willApplyCount,
            reviewConfirmCount: plannerReview.confirmCount,
            reviewUncoveredCount: plannerReview.uncoveredCount,
          },
        };
  }

  if (
    plannerReview.lastEvent === "line_promoted" ||
    plannerReview.lastEvent === "line_excluded" ||
    (plannerReview.lastEvent === "preview_opened" &&
      (plannerReview.confirmCount > 0 || plannerReview.willApplyCount > 0))
  ) {
    return args.alreadyOnStaffSchedule
      ? {
          kind: "prepare",
          label:
            deptLabel
              ? `Siamo gia nei turni: chiudiamo la revisione Nora su ${deptLabel} e applichiamo solo la parte pronta.`
              : plannerReview.deptId
                ? "Siamo gia nei turni: chiudiamo la revisione Nora sul reparto gia aperto e applichiamo solo la parte pronta."
              : "Siamo gia nei turni: chiudiamo la revisione Nora e applichiamo solo la parte pronta.",
          payload: {
            target,
            plannerReviewStage: "review_in_progress",
            reviewDeptId: plannerReview.deptId,
            reviewWillApplyCount: plannerReview.willApplyCount,
            reviewConfirmCount: plannerReview.confirmCount,
            reviewUncoveredCount: plannerReview.uncoveredCount,
          },
        }
      : {
          kind: "navigate",
          label:
            deptLabel
              ? `Ti porto nei turni: chiudiamo la revisione Nora su ${deptLabel} e applichiamo solo la parte pronta.`
              : plannerReview.deptId
                ? "Ti porto nei turni: chiudiamo la revisione Nora sul reparto gia aperto e applichiamo solo la parte pronta."
              : "Ti porto nei turni: chiudiamo la revisione Nora e applichiamo solo la parte pronta.",
          payload: {
            target,
            plannerReviewStage: "review_in_progress",
            reviewDeptId: plannerReview.deptId,
            reviewWillApplyCount: plannerReview.willApplyCount,
            reviewConfirmCount: plannerReview.confirmCount,
            reviewUncoveredCount: plannerReview.uncoveredCount,
          },
        };
  }

  return null;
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
        typeof taskState.entityRef?.date === "string" ||
        hasStaffPlanningOperationalDraft(taskState)
      );
    }
  }

  if (taskState.taskKind === "restaurant_setup") {
    if (questionKey === "setup_next_block") return true;
  }

  if (taskState.taskKind === "reservation_management") {
    if (questionKey === "timeframe") {
      return (
        taskState.entityRef?.timeframe === "today" ||
        taskState.entityRef?.timeframe === "tomorrow" ||
        taskState.entityRef?.timeframe === "week" ||
        typeof taskState.entityRef?.date === "string"
      );
    }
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
  existingData?: Record<string, unknown> | null;
}): {
  effectiveTaskState: NoraTaskStateV1;
  action: AssistantAction;
  flowDataPatch: Record<string, unknown>;
  reason: string;
} {
  const taskState = args.taskState;
  const alreadyOnStaffSchedule = isOnStaffSchedule(args.uiContext);
  const alreadyOnReservationsModule = isOnReservationsModule(args.uiContext);
  const alreadyOnTablesModule = isOnTablesModule(args.uiContext);
  const firstBlockingQuestion = getFirstBlockingQuestion(taskState);
  const protectedDomains = taskState.antiCollisionHints.protectedDomains;
  const blockedInterpretations =
    taskState.antiCollisionHints.blockedInterpretations;
  const uiConstraint = taskState.constraints.find(
    (constraint) => constraint.key === "ui_module" || constraint.key === "ui_pathname",
  );
  const promotedClosureAction =
    taskState.taskKind === "staff_planning" && !firstBlockingQuestion
      ? buildStaffPlanningClosureAction(taskState, alreadyOnStaffSchedule)
      : null;
  const plannerReviewAction =
    taskState.taskKind === "staff_planning" && !firstBlockingQuestion
      ? buildStaffPlanningPlannerReviewAction({
          taskState,
          existingData: args.existingData,
          alreadyOnStaffSchedule,
        })
      : null;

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
      plannerReview:
        taskState.taskKind === "staff_planning"
          ? readStaffPlanningPlannerReview(args.existingData)
          : null,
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
    if (
      plannerReviewAction &&
      (taskState.nextUsefulAction.kind === "ask" ||
        taskState.nextUsefulAction.kind === "hold" ||
        taskState.nextUsefulAction.kind === "prepare")
    ) {
      const promotedTaskState = {
        ...taskState,
        nextUsefulAction: plannerReviewAction,
      } satisfies NoraTaskStateV1;
      const promotedTarget =
        typeof plannerReviewAction.payload?.target === "string"
          ? plannerReviewAction.payload.target
          : buildStaffPlanningTarget(taskState);

      if (plannerReviewAction.kind === "prepare") {
        return {
          effectiveTaskState: promotedTaskState,
          action: { type: "none" },
          flowDataPatch: buildFlowDataPatch({
            effectiveTaskState: promotedTaskState,
            action: { type: "none" },
            reason: "runtime_promote_to_prepare_planner_review",
            target: promotedTarget,
          }),
          reason: "runtime_promote_to_prepare_planner_review",
        };
      }

      return {
        effectiveTaskState: promotedTaskState,
        action: {
          type: "navigate",
          target: promotedTarget,
        },
        flowDataPatch: buildFlowDataPatch({
          effectiveTaskState: promotedTaskState,
          action: {
            type: "navigate",
            target: promotedTarget,
          },
          reason: "runtime_promote_to_navigate_planner_review",
          target: promotedTarget,
        }),
        reason: "runtime_promote_to_navigate_planner_review",
      };
    }

    if (
      promotedClosureAction &&
      (taskState.nextUsefulAction.kind === "ask" || taskState.nextUsefulAction.kind === "hold")
    ) {
      const promotedTaskState = {
        ...taskState,
        nextUsefulAction: promotedClosureAction,
      } satisfies NoraTaskStateV1;
      const promotedTarget =
        typeof promotedClosureAction.payload?.target === "string"
          ? promotedClosureAction.payload.target
          : buildStaffPlanningTarget(taskState);

      if (promotedClosureAction.kind === "prepare") {
        return {
          effectiveTaskState: promotedTaskState,
          action: { type: "none" },
          flowDataPatch: buildFlowDataPatch({
            effectiveTaskState: promotedTaskState,
            action: { type: "none" },
            reason: "runtime_promote_to_prepare_closure",
            target: promotedTarget,
          }),
          reason: "runtime_promote_to_prepare_closure",
        };
      }

      return {
        effectiveTaskState: promotedTaskState,
        action: {
          type: "navigate",
          target: promotedTarget,
        },
        flowDataPatch: buildFlowDataPatch({
          effectiveTaskState: promotedTaskState,
          action: {
            type: "navigate",
            target: promotedTarget,
          },
          reason: "runtime_promote_to_navigate_closure",
          target: promotedTarget,
        }),
        reason: "runtime_promote_to_navigate_closure",
      };
    }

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

  if (taskState.taskKind === "reservation_management") {
    if (taskState.nextUsefulAction.kind === "navigate") {
      const target =
        typeof taskState.nextUsefulAction.payload?.target === "string"
          ? String(taskState.nextUsefulAction.payload.target)
          : buildReservationManagementTarget(taskState);

      if (alreadyOnReservationsModule) {
        const preparedTaskState = {
          ...taskState,
          nextUsefulAction: {
            kind: "prepare",
            label: "Siamo gia nelle prenotazioni: adesso guardiamo il blocco giusto senza cambiare argomento.",
            payload: {
              target,
            },
          },
        } satisfies NoraTaskStateV1;

        return {
          effectiveTaskState: preparedTaskState,
          action: { type: "none" },
          flowDataPatch: buildFlowDataPatch({
            effectiveTaskState: preparedTaskState,
            action: { type: "none" },
            reason: "runtime_prepare_on_reservations_module",
            target,
          }),
          reason: "runtime_prepare_on_reservations_module",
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
          reason: "runtime_navigate_to_reservations_module",
          target,
        }),
        reason: "runtime_navigate_to_reservations_module",
      };
    }

    if (taskState.nextUsefulAction.kind === "prepare" && !alreadyOnReservationsModule) {
      const target = buildReservationManagementTarget(taskState);
      const upgradedTaskState = {
        ...taskState,
        nextUsefulAction: {
          kind: "navigate",
          label: "Ti porto nelle prenotazioni e guardiamo subito il blocco giusto.",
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
          reason: "runtime_upgrade_reservations_prepare_to_navigate",
          target,
        }),
        reason: "runtime_upgrade_reservations_prepare_to_navigate",
      };
    }
  }

  if (taskState.taskKind === "table_management") {
    if (taskState.nextUsefulAction.kind === "navigate") {
      const target =
        typeof taskState.nextUsefulAction.payload?.target === "string"
          ? String(taskState.nextUsefulAction.payload.target)
          : buildTableManagementTarget();

      if (alreadyOnTablesModule) {
        const preparedTaskState = {
          ...taskState,
          nextUsefulAction: {
            kind: "prepare",
            label: "Siamo gia nella mappa tavoli: adesso lavoriamo sulla sala senza cambiare fronte.",
            payload: {
              target,
            },
          },
        } satisfies NoraTaskStateV1;

        return {
          effectiveTaskState: preparedTaskState,
          action: { type: "none" },
          flowDataPatch: buildFlowDataPatch({
            effectiveTaskState: preparedTaskState,
            action: { type: "none" },
            reason: "runtime_prepare_on_tables_module",
            target,
          }),
          reason: "runtime_prepare_on_tables_module",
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
          reason: "runtime_navigate_to_tables_module",
          target,
        }),
        reason: "runtime_navigate_to_tables_module",
      };
    }

    if (taskState.nextUsefulAction.kind === "prepare" && !alreadyOnTablesModule) {
      const target = buildTableManagementTarget();
      const upgradedTaskState = {
        ...taskState,
        nextUsefulAction: {
          kind: "navigate",
          label: "Ti porto nella mappa tavoli e lavoriamo subito sulla sala.",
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
          reason: "runtime_upgrade_tables_prepare_to_navigate",
          target,
        }),
        reason: "runtime_upgrade_tables_prepare_to_navigate",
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
