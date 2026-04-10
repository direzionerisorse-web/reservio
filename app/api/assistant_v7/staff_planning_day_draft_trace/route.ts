import { NextRequest, NextResponse } from "next/server";
import {
  getActiveFlow,
  getLatestStaffPlanningFlow,
  setActiveFlow,
} from "../1_core";
import { readTaskState } from "../assistant_task_state";

function safeText(input: unknown, max = 160) {
  return String(input ?? "").trim().slice(0, Math.max(0, max));
}

function safeNumber(input: unknown) {
  return typeof input === "number" && Number.isFinite(input)
    ? input
    : Number.isFinite(Number(input))
      ? Number(input)
      : 0;
}

function safeRecord(input: unknown): Record<string, unknown> | null {
  return input && typeof input === "object" && !Array.isArray(input)
    ? (input as Record<string, unknown>)
    : null;
}

type PlannerTraceEvent =
  | "preview_opened"
  | "line_promoted"
  | "line_excluded"
  | "apply_executed";

export async function POST(req: NextRequest) {
  const body = safeRecord(await req.json().catch(() => null));
  const restaurantId = safeText(body?.restaurantId, 160);
  const sessionId = safeText(body?.sessionId, 180) || null;
  const serviceDate = safeText(body?.serviceDate, 40);
  const deptId = safeText(body?.deptId, 160) || null;
  const event = safeText(body?.event, 40) as PlannerTraceEvent;

  if (!restaurantId || !serviceDate) {
    return NextResponse.json({ ok: false, reason: "missing_scope" }, { status: 400 });
  }

  if (
    event !== "preview_opened" &&
    event !== "line_promoted" &&
    event !== "line_excluded" &&
    event !== "apply_executed"
  ) {
    return NextResponse.json({ ok: false, reason: "invalid_event" }, { status: 400 });
  }

  const activeFlow = getActiveFlow(restaurantId, sessionId);
  const staffPlanningFlow =
    activeFlow && String(activeFlow.type || "").trim() === "staff_planning"
      ? activeFlow
      : getLatestStaffPlanningFlow(restaurantId, sessionId);

  if (!staffPlanningFlow || String(staffPlanningFlow.type || "").trim() !== "staff_planning") {
    return NextResponse.json({ ok: true, traced: false, reason: "no_staff_planning_flow" });
  }

  const taskState = readTaskState(staffPlanningFlow);
  if (!taskState || taskState.taskKind !== "staff_planning" || taskState.domain !== "staff") {
    return NextResponse.json({ ok: true, traced: false, reason: "invalid_task_state" });
  }

  const existingData =
    staffPlanningFlow.data && typeof staffPlanningFlow.data === "object"
      ? (staffPlanningFlow.data as Record<string, unknown>)
      : {};
  const existingTrace = safeRecord(existingData.noraPlannerReview);
  const nowIso = new Date().toISOString();

  const nextTrace = {
    ...(existingTrace || {}),
    serviceDate,
    deptId,
    lastEvent: event,
    lastUpdatedAt: nowIso,
    previewOpenedAt:
      event === "preview_opened"
        ? nowIso
        : safeText(existingTrace?.previewOpenedAt, 40) || null,
    reviewedAt:
      event === "line_promoted" || event === "line_excluded" || event === "apply_executed"
        ? nowIso
        : safeText(existingTrace?.reviewedAt, 40) || null,
    promotedAt:
      event === "line_promoted"
        ? nowIso
        : safeText(existingTrace?.promotedAt, 40) || null,
    excludedAt:
      event === "line_excluded"
        ? nowIso
        : safeText(existingTrace?.excludedAt, 40) || null,
    appliedAt:
      event === "apply_executed"
        ? nowIso
        : safeText(existingTrace?.appliedAt, 40) || null,
    metrics: {
      willApplyCount: Math.max(0, safeNumber(body?.willApplyCount)),
      confirmCount: Math.max(0, safeNumber(body?.confirmCount)),
      excludedCount: Math.max(0, safeNumber(body?.excludedCount)),
      uncoveredCount: Math.max(0, safeNumber(body?.uncoveredCount)),
      skippedCount: Math.max(0, safeNumber(body?.skippedCount)),
      hardBlockers: Math.max(0, safeNumber(body?.hardBlockers)),
      warnings: Math.max(0, safeNumber(body?.warnings)),
    },
  };

  setActiveFlow(
    {
      ...staffPlanningFlow,
      data: {
        ...existingData,
        noraPlannerReview: nextTrace,
      },
    },
    restaurantId,
    sessionId,
  );

  return NextResponse.json({ ok: true, traced: true });
}
