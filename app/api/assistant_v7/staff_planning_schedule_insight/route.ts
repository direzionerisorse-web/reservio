import { NextRequest, NextResponse } from "next/server";
import { getActiveFlow, getLatestStaffPlanningFlow } from "../1_core";
import { readTaskState } from "../assistant_task_state";

function safeText(input: unknown, max = 200) {
  return String(input ?? "").trim().slice(0, Math.max(0, max));
}

function safeRecord(input: unknown): Record<string, unknown> | null {
  return input && typeof input === "object" && !Array.isArray(input)
    ? (input as Record<string, unknown>)
    : null;
}

function normalizeDepartmentFromPlannerReview(input?: string | null) {
  const deptId = safeText(input, 160).toLowerCase();
  if (!deptId) return null;

  if (deptId === "no_dept") return "unassigned";
  if (deptId.includes("kitchen") || deptId.includes("cucina") || deptId.includes("pizzeria")) {
    return "kitchen";
  }
  if (
    deptId.includes("dining") ||
    deptId.includes("sala") ||
    deptId.includes("restaurant")
  ) {
    return "dining_room";
  }
  if (deptId.includes("bar")) return "bar";
  if (deptId.includes("host") || deptId.includes("accoglienza")) return "hosting";

  return null;
}

function plannerReviewDepartmentLabel(input?: string | null) {
  const normalized = normalizeDepartmentFromPlannerReview(input);
  if (normalized === "dining_room") return "sala";
  if (normalized === "kitchen") return "cucina";
  if (normalized === "bar") return "bar";
  if (normalized === "hosting") return "accoglienza";
  if (normalized === "unassigned") return "senza reparto";
  return "";
}

function plannerReviewCountLabel(
  input: number,
  singular: string,
  plural: string,
  fallback: string,
) {
  if (!Number.isFinite(input) || input <= 0) return fallback;
  return input === 1 ? `1 ${singular}` : `${input} ${plural}`;
}

function getLocalISODate(d: Date = new Date()) {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function addDaysISO(base: string, days: number) {
  const [y, m, d] = base.split("-").map(Number);
  if (!y || !m || !d) return base;
  const next = new Date(y, m - 1, d);
  next.setDate(next.getDate() + days);
  return getLocalISODate(next);
}

function resolveTaskDate(taskDate?: string, timeframe?: string) {
  if (taskDate) return taskDate;
  if (timeframe === "today") return getLocalISODate();
  if (timeframe === "tomorrow") return addDaysISO(getLocalISODate(), 1);
  return "";
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const restaurantId = safeText(
    searchParams.get("restaurantId") ||
      req.headers.get("x-restaurant-id") ||
      "",
    160,
  );
  const sessionId = safeText(searchParams.get("sessionId") || "", 180) || null;

  if (!restaurantId) {
    return NextResponse.json(
      { ok: false, reason: "missing_scope" },
      { status: 400 },
    );
  }

  const activeFlow = getActiveFlow(restaurantId, sessionId);
  const staffPlanningFlow =
    activeFlow && String(activeFlow.type || "").trim() === "staff_planning"
      ? activeFlow
      : getLatestStaffPlanningFlow(restaurantId, sessionId);

  if (
    !staffPlanningFlow ||
    String(staffPlanningFlow.type || "").trim() !== "staff_planning"
  ) {
    return NextResponse.json({ ok: true, insight: null });
  }

  const taskState = readTaskState(staffPlanningFlow);
  if (!taskState || taskState.taskKind !== "staff_planning" || taskState.domain !== "staff") {
    return NextResponse.json({ ok: true, insight: null });
  }

  if (
    taskState.entityRef?.restaurantId &&
    taskState.entityRef.restaurantId !== restaurantId
  ) {
    return NextResponse.json({ ok: true, insight: null });
  }

  const focusDayIso = resolveTaskDate(
    safeText(taskState.entityRef?.date, 40) || undefined,
    safeText(taskState.entityRef?.timeframe, 20) || undefined,
  );
  if (!focusDayIso) {
    return NextResponse.json({ ok: true, insight: null });
  }

  const liveDemand = safeRecord(taskState.collectedFacts.liveDemand);
  const staffingReality = safeRecord(liveDemand?.staffingReality);
  const directorAlert = safeRecord(liveDemand?.directorAlert);
  const staffingDraft = safeRecord(liveDemand?.staffingDraft);
  const finalPlanDecision = safeRecord(staffingDraft?.finalPlanDecision);
  const plannerReview = safeRecord(
    staffPlanningFlow.data && typeof staffPlanningFlow.data === "object"
      ? (staffPlanningFlow.data as Record<string, unknown>).noraPlannerReview
      : null,
  );
  const plannerMetrics = safeRecord(plannerReview?.metrics);
  const plannerDeptId = safeText(plannerReview?.deptId, 160) || null;
  const plannerDepartment = normalizeDepartmentFromPlannerReview(plannerDeptId);
  const busiestSlots = Array.isArray(liveDemand?.busiestSlots)
    ? liveDemand?.busiestSlots
    : [];
  const topSlot = safeRecord(busiestSlots[0]);

  const pax =
    typeof topSlot?.guests === "number" && Number.isFinite(topSlot.guests)
      ? Math.max(0, topSlot.guests)
      : 0;
  const assigned =
    typeof staffingReality?.assignedStaff === "number" &&
    Number.isFinite(staffingReality.assignedStaff)
      ? Math.max(0, staffingReality.assignedStaff)
      : 0;
  const available =
    typeof staffingReality?.availableStaff === "number" &&
    Number.isFinite(staffingReality.availableStaff)
      ? Math.max(0, staffingReality.availableStaff)
      : assigned;
  const absent =
    typeof staffingReality?.absentStaff === "number" &&
    Number.isFinite(staffingReality.absentStaff)
      ? Math.max(0, staffingReality.absentStaff)
      : 0;
  const movable = Math.max(0, available - assigned);

  const severity = safeText(directorAlert?.severity, 40);
  const decisionMode = safeText(finalPlanDecision?.mode, 60);
  const plannerLastEvent = safeText(plannerReview?.lastEvent, 60);
  const plannerWillApply =
    typeof plannerMetrics?.willApplyCount === "number" &&
    Number.isFinite(plannerMetrics.willApplyCount)
      ? Math.max(0, plannerMetrics.willApplyCount)
      : 0;
  const plannerConfirm =
    typeof plannerMetrics?.confirmCount === "number" &&
    Number.isFinite(plannerMetrics.confirmCount)
      ? Math.max(0, plannerMetrics.confirmCount)
      : 0;
  const plannerExcluded =
    typeof plannerMetrics?.excludedCount === "number" &&
    Number.isFinite(plannerMetrics.excludedCount)
      ? Math.max(0, plannerMetrics.excludedCount)
      : 0;
  const plannerUncovered =
    typeof plannerMetrics?.uncoveredCount === "number" &&
    Number.isFinite(plannerMetrics.uncoveredCount)
      ? Math.max(0, plannerMetrics.uncoveredCount)
      : 0;
  const plannerHardBlockers =
    typeof plannerMetrics?.hardBlockers === "number" &&
    Number.isFinite(plannerMetrics.hardBlockers)
      ? Math.max(0, plannerMetrics.hardBlockers)
      : 0;
  const plannerDepartmentLabel = plannerReviewDepartmentLabel(plannerDeptId);
  const plannerReviewState =
    plannerLastEvent === "apply_executed" && plannerConfirm > 0
      ? "pending_confirm"
      : plannerLastEvent === "apply_executed"
        ? "applied"
        : plannerWillApply > 0 && plannerConfirm === 0 && plannerUncovered === 0 && plannerHardBlockers === 0
          ? "ready_to_close"
          : plannerLastEvent === "line_promoted" ||
              plannerLastEvent === "line_excluded" ||
              plannerLastEvent === "preview_opened"
            ? "in_review"
            : null;
  const status =
    severity === "critical" || decisionMode === "needs_director_confirmation"
      ? "critical"
      : severity === "warning" || decisionMode === "close_with_hold"
        ? "watch"
        : "light";

  const summary =
    safeText(directorAlert?.summary, 260) ||
    safeText(staffingDraft?.summary, 260) ||
    safeText(liveDemand?.recommendation, 260) ||
    safeText(taskState.nextUsefulAction.label, 260) ||
    "Nora ha una lettura operativa attiva su questo servizio.";

  const action =
    plannerReviewState === "pending_confirm"
      ? plannerDepartmentLabel
        ? `Controlla sul planner le righe Nora rimaste da confermare su ${plannerDepartmentLabel}.`
        : plannerDeptId
          ? "Controlla sul planner le righe Nora rimaste da confermare sul reparto gia aperto."
        : "Controlla sul planner le righe Nora rimaste da confermare."
      : plannerReviewState === "ready_to_close"
        ? plannerDepartmentLabel
          ? `Su ${plannerDepartmentLabel} la review Nora e pronta: chiudi ${plannerReviewCountLabel(plannerWillApply, "riga pronta", "righe pronte", "la parte pronta")} adesso.`
          : plannerDeptId
            ? `La review Nora sul reparto gia aperto e pronta: chiudi ${plannerReviewCountLabel(plannerWillApply, "riga pronta", "righe pronte", "la parte pronta")} adesso.`
            : `La review Nora e pronta: chiudi ${plannerReviewCountLabel(plannerWillApply, "riga pronta", "righe pronte", "la parte pronta")} adesso.`
        : plannerLastEvent === "line_promoted" || plannerLastEvent === "line_excluded"
        ? plannerDepartmentLabel
          ? `Chiudi la revisione Nora su ${plannerDepartmentLabel} e applica solo la parte pronta.`
          : plannerDeptId
            ? "Chiudi la revisione Nora sul reparto gia aperto e applica solo la parte pronta."
          : "Chiudi la revisione Nora sul planner e applica solo la parte pronta."
        : plannerLastEvent === "preview_opened"
          ? plannerDepartmentLabel
            ? `La bozza Nora su ${plannerDepartmentLabel} e gia sul planner: rifinisci e applica la parte pronta.`
            : plannerDeptId
              ? "La bozza Nora del reparto gia aperto e gia sul planner: rifinisci e applica la parte pronta."
            : "La bozza Nora e gia aperta sul planner: rifinisci e applica la parte pronta."
          :
    safeText(taskState.nextUsefulAction.label, 240) ||
    safeText(staffingDraft?.summary, 240) ||
    safeText(liveDemand?.recommendation, 240) ||
    "Apri il giorno operativo e verifica la bozza Nora.";

  const decisionSummary =
    plannerReviewState === "pending_confirm"
      ? plannerDepartmentLabel
        ? `Una parte della bozza Nora su ${plannerDepartmentLabel} e gia sul planner, il resto e ancora da confermare.`
        : plannerDeptId
          ? "Una parte della bozza Nora del reparto gia aperto e gia sul planner, il resto e ancora da confermare."
        : "Una parte della bozza Nora e gia sul planner, il resto e ancora da confermare."
      : plannerReviewState === "applied"
        ? plannerDepartmentLabel
          ? `La parte pronta della bozza Nora su ${plannerDepartmentLabel} e gia stata riportata sul planner.`
          : plannerDeptId
            ? "La parte pronta della bozza Nora del reparto gia aperto e gia stata riportata sul planner."
          : "La parte pronta della bozza Nora e gia stata riportata sul planner."
        : plannerReviewState === "ready_to_close"
          ? plannerDepartmentLabel
            ? `La review Nora su ${plannerDepartmentLabel} e ormai pronta da chiudere sul planner con ${plannerReviewCountLabel(plannerWillApply, "1 riga pronta", "righe pronte", "la parte pronta")}.`
            : plannerDeptId
              ? `La review Nora sul reparto gia aperto e ormai pronta da chiudere sul planner con ${plannerReviewCountLabel(plannerWillApply, "1 riga pronta", "righe pronte", "la parte pronta")}.`
              : `La review Nora e ormai pronta da chiudere sul planner con ${plannerReviewCountLabel(plannerWillApply, "1 riga pronta", "righe pronte", "la parte pronta")}.`
        : plannerLastEvent === "line_promoted" || plannerLastEvent === "line_excluded"
          ? plannerDepartmentLabel
            ? `La bozza Nora su ${plannerDepartmentLabel} e gia in revisione sul planner.`
            : plannerDeptId
              ? "La bozza Nora del reparto gia aperto e gia in revisione sul planner."
            : "La bozza Nora e gia in revisione sul planner."
          : plannerLastEvent === "preview_opened"
            ? plannerDepartmentLabel
              ? `La bozza Nora su ${plannerDepartmentLabel} e gia aperta sul planner.`
              : plannerDeptId
                ? "La bozza Nora del reparto gia aperto e gia aperta sul planner."
              : "La bozza Nora e gia aperta sul planner."
            :
    safeText(finalPlanDecision?.summary, 240) ||
    safeText(staffingDraft?.summary, 240) ||
    "Bozza Nora disponibile per revisione operativa.";

  return NextResponse.json({
    ok: true,
    insight: {
      focusDayIso,
      pax,
      assigned,
      available,
      movable,
      absent,
      status,
      summary,
      action,
      decisionMode:
        decisionMode === "needs_director_confirmation" ||
        decisionMode === "close_with_hold" ||
        decisionMode === "close_now"
          ? decisionMode
          : "close_with_hold",
      decisionSummary,
      plannerReview: plannerReview
        ? {
            lastEvent:
              plannerLastEvent === "preview_opened" ||
              plannerLastEvent === "line_promoted" ||
              plannerLastEvent === "line_excluded" ||
              plannerLastEvent === "apply_executed"
                ? plannerLastEvent
                : null,
            willApplyCount: plannerWillApply,
            confirmCount: plannerConfirm,
            excludedCount: plannerExcluded,
            uncoveredCount: plannerUncovered,
            hardBlockers: plannerHardBlockers,
            reviewState: plannerReviewState,
            deptId: plannerDeptId,
            department: plannerDepartment,
          }
        : null,
    },
  });
}
