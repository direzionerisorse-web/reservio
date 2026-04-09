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
    safeText(taskState.nextUsefulAction.label, 240) ||
    safeText(staffingDraft?.summary, 240) ||
    safeText(liveDemand?.recommendation, 240) ||
    "Apri il giorno operativo e verifica la bozza Nora.";

  const decisionSummary =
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
    },
  });
}
