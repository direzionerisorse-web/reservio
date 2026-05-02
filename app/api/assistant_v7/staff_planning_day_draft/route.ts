import { NextRequest, NextResponse } from "next/server";
import { getActiveFlow, getLatestStaffPlanningFlow } from "../1_core";
import { readTaskState } from "../assistant_task_state";

function safeText(input: unknown, max = 160) {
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

function diffDaysISO(fromIso: string, toIso: string) {
  const [fy, fm, fd] = fromIso.split("-").map(Number);
  const [ty, tm, td] = toIso.split("-").map(Number);
  if (!fy || !fm || !fd || !ty || !tm || !td) return null;
  const from = Date.UTC(fy, fm - 1, fd);
  const to = Date.UTC(ty, tm - 1, td);
  return Math.round((to - from) / 86_400_000);
}

function dayLabelFromISO(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return "";
  const day = new Date(y, m - 1, d).getDay();
  return ["Dom", "Lun", "Mar", "Mer", "Gio", "Ven", "Sab"][day] || "";
}

function isTaskStateDateCoherent(args: {
  requestedDate: string;
  taskDate?: string;
  timeframe?: string;
}) {
  if (args.taskDate && args.taskDate === args.requestedDate) return true;

  if (args.timeframe === "today") {
    return args.requestedDate === getLocalISODate();
  }

  if (args.timeframe === "tomorrow") {
    return args.requestedDate === addDaysISO(getLocalISODate(), 1);
  }

  if (args.timeframe === "week") {
    const delta = diffDaysISO(getLocalISODate(), args.requestedDate);
    return delta !== null && delta >= 0 && delta <= 6;
  }

  return false;
}

function normalizeWeeklyDraftEntries(args: {
  weeklyRosterPlan: Record<string, unknown> | null;
  serviceDate: string;
}) {
  const days = Array.isArray(args.weeklyRosterPlan?.days)
    ? (args.weeklyRosterPlan.days as Array<Record<string, unknown>>)
    : [];
  const label = dayLabelFromISO(args.serviceDate);
  const selectedDay =
    days.find((day) => safeText(day.label, 20) === label) || days[0] || null;
  const entries = Array.isArray(selectedDay?.entries)
    ? (selectedDay.entries as Array<Record<string, unknown>>)
    : [];

  return entries
    .map((row, index) => {
      const staffId = safeText(row.staffId, 160);
      const departmentId = safeText(row.departmentId, 160);
      const areaId = safeText(row.areaId, 160);
      const fullName = safeText(row.fullName, 160);
      const role = safeText(row.role, 120);
      const startTime = safeText(row.startTime, 10);
      const endTime = safeText(row.endTime, 10);
      if (!fullName || !role || !startTime || !endTime) return null;
      return {
        staffId: staffId || null,
        departmentId: departmentId || null,
        areaId: areaId || null,
        fullName,
        role,
        blockLabel: "fascia serale",
        coverage: "full_block",
        priority: index === 0 ? 0 : 1,
        startTime,
        endTime,
        source: "available_staff",
        sourceDetail: areaId ? "role_area_inferred" : "matched_available_staff",
      };
    })
    .filter((item): item is NonNullable<typeof item> => !!item);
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
  const serviceDate = safeText(searchParams.get("date") || "", 40);

  if (!restaurantId || !serviceDate) {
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
    return NextResponse.json({ ok: true, draft: null });
  }

  const taskState = readTaskState(staffPlanningFlow);
  if (!taskState || taskState.taskKind !== "staff_planning" || taskState.domain !== "staff") {
    return NextResponse.json({ ok: true, draft: null });
  }

  if (
    taskState.entityRef?.restaurantId &&
    taskState.entityRef.restaurantId !== restaurantId
  ) {
    return NextResponse.json({ ok: true, draft: null });
  }

  if (
    !isTaskStateDateCoherent({
      requestedDate: serviceDate,
      taskDate: taskState.entityRef?.date,
      timeframe: taskState.entityRef?.timeframe,
    })
  ) {
    return NextResponse.json({ ok: true, draft: null });
  }

  const liveDemand = safeRecord(taskState.collectedFacts.liveDemand);
  const staffingDraft = safeRecord(liveDemand?.staffingDraft);
  const writeAssistPlan = safeRecord(staffingDraft?.writeAssistPlan);
  const weeklyRosterPlan = safeRecord(staffingDraft?.weeklyRosterPlan);

  if (!staffingDraft || !writeAssistPlan) {
    return NextResponse.json({ ok: true, draft: null });
  }

  const entries = Array.isArray(writeAssistPlan.entries)
    ? writeAssistPlan.entries
        .map((item) => {
          const row = safeRecord(item);
          if (!row) return null;
          const staffId = safeText(row.staffId, 160);
          const departmentId = safeText(row.departmentId, 160);
          const areaId = safeText(row.areaId, 160);
          const fullName = safeText(row.fullName, 160);
          const role = safeText(row.role, 120);
          const blockLabel = safeText(row.blockLabel, 80);
          const coverage = safeText(row.coverage, 40);
          const startTime = safeText(row.startTime, 10);
          const endTime = safeText(row.endTime, 10);
          const priorityRaw =
            typeof row.priority === "number" && Number.isFinite(row.priority)
              ? row.priority
              : Number(row.priority);
          const source = safeText(row.source, 40);
          const sourceDetail = safeText(row.sourceDetail, 60);
          if (!fullName || !role || !startTime || !endTime) return null;
          return {
            staffId: staffId || null,
            departmentId: departmentId || null,
            areaId: areaId || null,
            fullName,
            role,
            blockLabel: blockLabel || "",
            coverage:
              coverage === "opening" ||
              coverage === "peak" ||
              coverage === "closing" ||
              coverage === "full_block"
                ? coverage
                : "full_block",
            priority: priorityRaw === 1 ? 1 : 0,
            startTime,
            endTime,
            source:
              source === "existing_assignment" || source === "available_staff"
                ? source
                : "available_staff",
            sourceDetail:
              sourceDetail === "preserved_assignment" ||
              sourceDetail === "matched_available_staff" ||
              sourceDetail === "role_area_inferred"
                ? sourceDetail
                : "matched_available_staff",
          };
        })
        .filter((item): item is NonNullable<typeof item> => !!item)
    : [];
  const weeklyEntries =
    entries.length === 0 && taskState.entityRef?.timeframe === "week"
      ? normalizeWeeklyDraftEntries({
          weeklyRosterPlan,
          serviceDate,
        })
      : [];
  const resolvedEntries = entries.length > 0 ? entries : weeklyEntries;

  const blockers = safeRecord(staffingDraft.finalPlanDecision);
  const blockerLines = Array.isArray(blockers?.blockers)
    ? blockers.blockers
        .map((item) => safeText(item, 200))
        .filter(Boolean)
        .slice(0, 6)
    : [];
  const plannerReview = safeRecord(
    staffPlanningFlow.data && typeof staffPlanningFlow.data === "object"
      ? (staffPlanningFlow.data as Record<string, unknown>).noraPlannerReview
      : null,
  );
  const reviewDepartment =
    normalizeDepartmentFromPlannerReview(safeText(plannerReview?.deptId, 160) || null) ||
    null;

  return NextResponse.json({
    ok: true,
    draft: {
      summary: safeText(staffingDraft.summary, 240),
      ready: writeAssistPlan.ready === true || resolvedEntries.length > 0,
      writeSummary: safeText(writeAssistPlan.summary, 240),
      department:
        taskState.entityRef?.timeframe === "week"
          ? null
          : safeText(taskState.entityRef?.department, 40) || null,
      reviewDepartment,
      serviceDate,
      entries: resolvedEntries,
      blockers: blockerLines,
    },
  });
}
