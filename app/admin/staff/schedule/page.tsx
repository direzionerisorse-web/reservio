"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import { useRestaurantStore } from "@/lib/store";
import {
  ChevronDown,
  ChevronRight,
  RefreshCw,
  Calendar,
  Printer,
  Zap,
  ArrowLeft,
} from "lucide-react";

type Dept = { id: string; name: string };
type Role = { id: string; name: string; department_id?: string | null };
type Staff = {
  id: string;
  display_name: string;
  department_id?: string | null;
  role_id?: string | null;
};

type ShiftRow = {
  id: string;
  service_date: string;
  expected_pax?: number | null;
};

type AssignmentRow = {
  id: string;
  shift_id: string;
  staff_id: string;
  role: string;
  area_id: string | null;
  start_time: string | null;
  end_time: string | null;
  priority: number;
};

type StaffDayPreset = {
  id: string;
  restaurant_id: string;
  dept_id: string | null;
  name: string;
  default_start: string | null;
  default_end: string | null;
  default_area_id: string | null;
};

type AbsenceRow = {
  id: string;
  restaurant_id: string;
  staff_id: string;
  date_from: string;
  date_to: string;
  kind: string;
};

type NoraScheduleInsight = {
  focusDayIso: string;
  focusLabel: string;
  pax: number;
  assigned: number;
  available: number;
  movable: number;
  absent: number;
  status: "light" | "watch" | "critical";
  summary: string;
  action: string;
  decisionMode: "close_now" | "close_with_hold" | "needs_director_confirmation";
  decisionSummary: string;
  plannerReview?: {
    lastEvent:
      | "preview_opened"
      | "line_promoted"
      | "line_excluded"
      | "apply_executed"
      | null;
    willApplyCount: number;
    confirmCount: number;
    excludedCount: number;
    uncoveredCount?: number;
    hardBlockers?: number;
    reviewState?: "in_review" | "ready_to_close" | "pending_confirm" | "applied" | null;
    deptId?: string | null;
    department?: "kitchen" | "dining_room" | "bar" | "hosting" | "unassigned" | null;
  } | null;
  supportDays: Array<{
    dayIso: string;
    label: string;
    pax: number;
    assigned: number;
    available: number;
    status: "light" | "watch" | "critical";
  }>;
};

type NoraBackendScheduleInsight = {
  focusDayIso: string;
  pax: number;
  assigned: number;
  available: number;
  movable: number;
  absent: number;
  status: "light" | "watch" | "critical";
  summary: string;
  action: string;
  decisionMode: "close_now" | "close_with_hold" | "needs_director_confirmation";
  decisionSummary: string;
  plannerReview?: {
    lastEvent:
      | "preview_opened"
      | "line_promoted"
      | "line_excluded"
      | "apply_executed"
      | null;
    willApplyCount: number;
    confirmCount: number;
    excludedCount: number;
    uncoveredCount?: number;
    hardBlockers?: number;
    reviewState?: "in_review" | "ready_to_close" | "pending_confirm" | "applied" | null;
    deptId?: string | null;
    department?: "kitchen" | "dining_room" | "bar" | "hosting" | "unassigned" | null;
  } | null;
} | null;

type SelectedCell = {
  staff: Staff;
  dayIso: string;
  deptId: string;
  deptName: string;
  assignments: AssignmentRow[];
  absentKind: string | null;
};

type WeekCoverageDay = {
  dayIso: string;
  label: string;
  pax: number;
  assignedPeople: number;
  absentPeople: number;
  openCells: number;
  uncoveredDeptCount: number;
  partialDeptCount: number;
  coveredDeptCount: number;
  status: "covered" | "watch" | "open";
};

function noraDepartmentLabel(
  department?: "kitchen" | "dining_room" | "bar" | "hosting" | "unassigned" | null,
) {
  if (department === "kitchen") return "cucina";
  if (department === "dining_room") return "sala";
  if (department === "bar") return "bar";
  if (department === "hosting") return "accoglienza";
  if (department === "unassigned") return "senza reparto";
  return "";
}

function readNoraPlannerReviewBadge(insight?: NoraScheduleInsight | null) {
  const review = insight?.plannerReview;
  if (!review?.lastEvent) return "";
  const deptLabel = noraDepartmentLabel(review.department);
  const deptSuffix = deptLabel ? ` ${deptLabel}` : review.deptId ? " reparto aperto" : "";

  if (review.reviewState === "ready_to_close") {
    return `Review Nora${deptSuffix} pronta da chiudere${
      review.willApplyCount > 0 ? ` · ${review.willApplyCount} pronte` : ""
    }`;
  }

  if (review.lastEvent === "apply_executed" && review.confirmCount > 0) {
    return `Review Nora${deptSuffix} · ${review.confirmCount} da confermare`;
  }

  if (review.lastEvent === "apply_executed") {
    return `Bozza Nora${deptSuffix} già riportata`;
  }

  if (review.lastEvent === "line_promoted" || review.lastEvent === "line_excluded") {
    return `Review Nora${deptSuffix} in corso${
      review.willApplyCount > 0 ? ` · ${review.willApplyCount} pronte` : ""
    }`;
  }

  if (review.lastEvent === "preview_opened") {
    return `Bozza Nora${deptSuffix} già aperta`;
  }

  return "";
}

function readNoraPlannerReviewCta(insight?: NoraScheduleInsight | null) {
  const review = insight?.plannerReview;
  if (!review?.lastEvent) return "";
  const deptLabel = noraDepartmentLabel(review.department);
  const deptSuffix = deptLabel ? ` ${deptLabel}` : review.deptId ? " reparto" : "";

  if (review.reviewState === "ready_to_close") {
    return `Chiudi review Nora${deptSuffix}`;
  }

  if (review.lastEvent === "apply_executed" && review.confirmCount > 0) {
    return `Conferma righe Nora${deptSuffix}`;
  }

  if (
    review.lastEvent === "line_promoted" ||
    review.lastEvent === "line_excluded" ||
    review.lastEvent === "preview_opened"
  ) {
    return `Riprendi review Nora${deptSuffix}`;
  }

  if (review.lastEvent === "apply_executed") {
    return `Riapri planner Nora${deptSuffix}`;
  }

  return "";
}

function readNoraPlannerReviewState(insight?: NoraScheduleInsight | null) {
  const review = insight?.plannerReview;
  if (!review?.lastEvent) return "";

  if (review.reviewState === "ready_to_close") return "Pronta da chiudere";
  if (review.lastEvent === "apply_executed" && review.confirmCount > 0) return "Righe da confermare";
  if (review.lastEvent === "apply_executed") return "Planner già aggiornato";

  if (
    review.lastEvent === "line_promoted" ||
    review.lastEvent === "line_excluded" ||
    review.lastEvent === "preview_opened"
  ) {
    return review.willApplyCount > 0 ? "Review attiva con parte pronta" : "Review attiva";
  }

  return "";
}

const sb: any = supabase as any;

function isRecord(x: unknown): x is Record<string, unknown> {
  return !!x && typeof x === "object" && !Array.isArray(x);
}

function asArray(x: unknown): unknown[] {
  return Array.isArray(x) ? x : [];
}

function getUnknown(o: unknown, key: string): unknown {
  if (!isRecord(o)) return undefined;
  return o[key];
}

function asString(x: unknown): string | null {
  return typeof x === "string" ? x : null;
}

function asNumber(x: unknown): number | null {
  if (typeof x === "number") return Number.isFinite(x) ? x : null;
  if (typeof x === "string" && x.trim() !== "") {
    const n = Number(x);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

function asBoolean(x: unknown): boolean | null {
  return typeof x === "boolean" ? x : null;
}

function normalizeDept(raw: unknown, labelCol: string): Dept | null {
  const id = asString(getUnknown(raw, "id"));
  if (!id) return null;
  const name = String(getUnknown(raw, labelCol) ?? "Reparto");
  return { id, name };
}

function normalizeRole(raw: unknown): Role | null {
  const id = asString(getUnknown(raw, "id"));
  if (!id) return null;
  const name = String(getUnknown(raw, "name") ?? "Ruolo");
  const department_id = asString(getUnknown(raw, "department_id"));
  return { id, name, department_id: department_id && department_id.trim() ? department_id : null };
}

function normalizeStaff(raw: unknown, nameCol: string): Staff | null {
  const id = asString(getUnknown(raw, "id"));
  if (!id) return null;

  const is_active = asBoolean(getUnknown(raw, "is_active"));
  if (is_active === false) return null;

  const display_name = String(getUnknown(raw, nameCol) ?? "Senza nome");
  const department_id = asString(getUnknown(raw, "department_id"));
  const role_id = asString(getUnknown(raw, "role_id"));

  return {
    id,
    display_name,
    department_id: department_id && department_id.trim() ? department_id : null,
    role_id: role_id && role_id.trim() ? role_id : null,
  };
}

function normalizePreset(raw: unknown): StaffDayPreset | null {
  const id = asString(getUnknown(raw, "id"));
  const restaurant_id = asString(getUnknown(raw, "restaurant_id"));
  if (!id || !restaurant_id) return null;

  const dept_id = asString(getUnknown(raw, "dept_id"));
  const name = String(getUnknown(raw, "name") ?? "Preset");
  const default_start = asString(getUnknown(raw, "default_start"));
  const default_end = asString(getUnknown(raw, "default_end"));
  const default_area_id = asString(getUnknown(raw, "default_area_id"));

  return {
    id,
    restaurant_id,
    dept_id: dept_id && dept_id.trim() ? dept_id : null,
    name,
    default_start: default_start && default_start.trim() ? default_start : null,
    default_end: default_end && default_end.trim() ? default_end : null,
    default_area_id: default_area_id && default_area_id.trim() ? default_area_id : null,
  };
}

function normalizeShift(raw: unknown): ShiftRow | null {
  const id = asString(getUnknown(raw, "id"));
  const service_date = asString(getUnknown(raw, "service_date"));
  if (!id || !service_date) return null;

  return {
    id,
    service_date,
    expected_pax: asNumber(getUnknown(raw, "expected_pax")),
  };
}

function normalizeAssignment(raw: unknown): AssignmentRow | null {
  const id = asString(getUnknown(raw, "id"));
  const shift_id = asString(getUnknown(raw, "shift_id"));
  const staff_id = asString(getUnknown(raw, "staff_id"));
  if (!id || !shift_id || !staff_id) return null;

  const role = String(getUnknown(raw, "role") ?? "");
  const area_id = asString(getUnknown(raw, "area_id"));
  const start_time = asString(getUnknown(raw, "start_time"));
  const end_time = asString(getUnknown(raw, "end_time"));
  const priority = asNumber(getUnknown(raw, "priority")) ?? 0;

  return {
    id,
    shift_id,
    staff_id,
    role,
    area_id: area_id && area_id.trim() ? area_id : null,
    start_time: start_time && start_time.trim() ? start_time : null,
    end_time: end_time && end_time.trim() ? end_time : null,
    priority: Number(priority) || 0,
  };
}

function normalizeAbsence(raw: unknown): AbsenceRow | null {
  const id = asString(getUnknown(raw, "id"));
  const restaurant_id = asString(getUnknown(raw, "restaurant_id"));
  const staff_id = asString(getUnknown(raw, "staff_id"));
  const date_from = asString(getUnknown(raw, "date_from"));
  const date_to = asString(getUnknown(raw, "date_to"));
  if (!id || !restaurant_id || !staff_id || !date_from || !date_to) return null;

  const kind =
    asString(getUnknown(raw, "kind")) ??
    asString(getUnknown(raw, "type")) ??
    "ASSENZA";

  return {
    id,
    restaurant_id,
    staff_id,
    date_from,
    date_to,
    kind: String(kind),
  };
}

function useRestaurantId(): string | null {
  const rid = useRestaurantStore((s: unknown) => {
    if (!isRecord(s)) return null;
    const v =
      s.restaurantId ??
      s.restaurant_id ??
      s.currentRestaurantId ??
      (isRecord(s.restaurant) ? s.restaurant.id : undefined);
    return typeof v === "string" ? v : null;
  });
  return rid ?? null;
}

function cx(...parts: Array<string | false | null | undefined | 0>) {
  return parts.filter(Boolean).join(" ");
}

function toISO(d: Date) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function startOfWeekMonday(d: Date) {
  const x = new Date(d);
  const wd = (x.getDay() + 6) % 7;
  x.setDate(x.getDate() - wd);
  x.setHours(0, 0, 0, 0);
  return x;
}

function addDays(d: Date, n: number) {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

function toHHMM(v: unknown): string {
  const s = String(v ?? "").trim();
  if (!s) return "";
  if (/^\d{2}:\d{2}:\d{2}$/.test(s)) return s.slice(0, 5);
  if (/^\d{2}:\d{2}$/.test(s)) return s;
  const m = s.match(/^(\d{2}:\d{2})/);
  return m?.[1] ?? "";
}

function formatShortTime(hhmm: string): string {
  const m = hhmm.match(/^(\d{2}):(\d{2})$/);
  if (!m) return hhmm || "--";
  const hh = m[1];
  const mm = m[2];
  return mm === "00" ? String(parseInt(hh, 10)) : `${String(parseInt(hh, 10))}:${mm}`;
}

function formatRange(start: unknown, end: unknown): string {
  const s = toHHMM(start);
  const e = toHHMM(end);
  if (!s && !e) return "";
  const ss = s ? formatShortTime(s) : "--";
  const ee = e ? formatShortTime(e) : "--";
  return `${ss}-${ee}`;
}

function formatShortWeekday(iso: string) {
  try {
    return new Date(`${iso}T00:00:00`).toLocaleDateString("it-IT", {
      weekday: "short",
      day: "2-digit",
      month: "2-digit",
    });
  } catch {
    return iso;
  }
}

function hashStr(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = (h ^ s.charCodeAt(i)) * 16777619;
  return h >>> 0;
}

function deptTintClasses(name: string) {
  const h = hashStr(name);
  const picks = [
    {
      ring: "ring-cyan-400/20",
      bg: "bg-cyan-500/7",
      border: "border-cyan-400/18",
      text: "text-cyan-100",
      pill: "bg-cyan-500/10 text-cyan-50 border-cyan-400/20",
    },
    {
      ring: "ring-emerald-400/20",
      bg: "bg-emerald-500/7",
      border: "border-emerald-400/18",
      text: "text-emerald-100",
      pill: "bg-emerald-500/10 text-emerald-50 border-emerald-400/20",
    },
    {
      ring: "ring-violet-400/20",
      bg: "bg-violet-500/7",
      border: "border-violet-400/18",
      text: "text-violet-100",
      pill: "bg-violet-500/10 text-violet-50 border-violet-400/20",
    },
    {
      ring: "ring-amber-400/20",
      bg: "bg-amber-500/7",
      border: "border-amber-400/18",
      text: "text-amber-100",
      pill: "bg-amber-500/10 text-amber-50 border-amber-400/20",
    },
    {
      ring: "ring-rose-400/20",
      bg: "bg-rose-500/7",
      border: "border-rose-400/18",
      text: "text-rose-100",
      pill: "bg-rose-500/10 text-rose-50 border-rose-400/20",
    },
  ];
  return picks[h % picks.length];
}

function weekCellStateLabel(args: {
  absentKind?: string | null;
  ranges: string[];
}) {
  if (args.absentKind) return "assente";
  if (args.ranges.length >= 2) return "doppio";
  if (args.ranges.length === 1) return "turno";
  return "riposo";
}

function weekCoverageStatusLabel(status: WeekCoverageDay["status"]) {
  if (status === "covered") return "Coperto";
  if (status === "watch") return "Da rifinire";
  return "Scoperto";
}

function weekCoverageStatusClass(status: WeekCoverageDay["status"]) {
  if (status === "covered") {
    return "border-emerald-400/20 bg-emerald-500/10 text-emerald-50";
  }
  if (status === "watch") {
    return "border-amber-300/25 bg-amber-500/10 text-amber-50";
  }
  return "border-rose-400/25 bg-rose-500/10 text-rose-50";
}

async function probeFirstWorkingColumn(
  table: string,
  candidates: string[],
): Promise<string | null> {
  for (const col of candidates) {
    const { error } = await (sb as any).from(table).select(col).limit(1);
    if (!error) return col;
  }
  return null;
}

export default function StaffSchedulePage() {
  const router = useRouter();
  const sp = useSearchParams();
  const restaurantId = useRestaurantId();

  const isPrint = sp.get("print") === "1";
  const returnTo = sp.get("returnTo");
  const returnLabel = sp.get("returnLabel") || "Apertura";
  const returnStep = sp.get("returnStep");

  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  const [deptCol, setDeptCol] = useState("name");
  const [staffNameCol, setStaffNameCol] = useState("full_name");

  const [depts, setDepts] = useState<Dept[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [staff, setStaff] = useState<Staff[]>([]);

  const [weekStart, setWeekStart] = useState<Date>(() => startOfWeekMonday(new Date()));
  const days = useMemo(
    () => Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)),
    [weekStart],
  );
  const dayKeys = useMemo(() => days.map(toISO), [days]);

  const [expandedDepts, setExpandedDepts] = useState<Record<string, boolean>>({});
  const [deptFilter, setDeptFilter] = useState<string>("ALL");
  const [onlyOpen, setOnlyOpen] = useState(false);
  const [showNoraHints, setShowNoraHints] = useState(true);
  const [compactView, setCompactView] = useState(true);
  const [simpleMode, setSimpleMode] = useState(true);
  const [selectedCell, setSelectedCell] = useState<SelectedCell | null>(null);

  const [shifts, setShifts] = useState<ShiftRow[]>([]);
  const [assignments, setAssignments] = useState<AssignmentRow[]>([]);
  const [absences, setAbsences] = useState<AbsenceRow[]>([]);
  const [presets, setPresets] = useState<StaffDayPreset[]>([]);
  const [backendNoraInsight, setBackendNoraInsight] =
    useState<NoraBackendScheduleInsight>(null);

  const byDept = useMemo(() => new Map(depts.map((d) => [d.id, d])), [depts]);
  const byRole = useMemo(() => new Map(roles.map((r) => [r.id, r])), [roles]);

  const staffByDept = useMemo(() => {
    const m = new Map<string, Staff[]>();
    for (const s of staff) {
      const dep = s.department_id ?? "NO_DEPT";
      if (!m.has(dep)) m.set(dep, []);
      m.get(dep)!.push(s);
    }
    for (const [k, list] of m.entries()) {
      list.sort((a, b) => a.display_name.localeCompare(b.display_name));
      m.set(k, list);
    }
    return m;
  }, [staff]);

  const deptIds = useMemo(() => {
    const keys = Array.from(staffByDept.keys());
    keys.sort((a, b) =>
      (byDept.get(a)?.name ?? "Senza reparto").localeCompare(
        byDept.get(b)?.name ?? "Senza reparto",
      ),
    );
    return keys;
  }, [staffByDept, byDept]);

  const visibleDeptIds = useMemo(() => {
    if (deptFilter === "ALL") return deptIds;
    return deptIds.filter((id) => id === deptFilter);
  }, [deptFilter, deptIds]);

  const shiftIdByDate = useMemo(() => {
    const m = new Map<string, string>();
    for (const s of shifts) m.set(s.service_date, s.id);
    return m;
  }, [shifts]);

  const paxByDate = useMemo(() => {
    const m = new Map<string, number>();
    for (const s of shifts) {
      m.set(s.service_date, Math.max(0, Number(s.expected_pax ?? 0) || 0));
    }
    return m;
  }, [shifts]);

  const assignmentsByStaffShift = useMemo(() => {
    const m = new Map<string, AssignmentRow[]>();
    for (const a of assignments) {
      const k = `${a.staff_id}::${a.shift_id}`;
      if (!m.has(k)) m.set(k, []);
      m.get(k)!.push(a);
    }
    for (const [k, list] of m.entries()) {
      list.sort(
        (x, y) =>
          x.priority - y.priority ||
          toHHMM(x.start_time).localeCompare(toHHMM(y.start_time)),
      );
      m.set(k, list);
    }
    return m;
  }, [assignments]);

  const absencesByStaff = useMemo(() => {
    const m = new Map<string, AbsenceRow[]>();
    for (const r of absences) {
      const sid = r.staff_id;
      if (!sid) continue;
      if (!m.has(sid)) m.set(sid, []);
      m.get(sid)!.push(r);
    }
    return m;
  }, [absences]);

  const isAbsentOnDay = useCallback(
    (staffId: string, dayISO: string): string | null => {
      const list = absencesByStaff.get(staffId) ?? [];
      for (const r of list) {
        const from = r.date_from;
        const to = r.date_to;
        if (from && to && from <= dayISO && dayISO <= to) {
          return r.kind || "ASSENZA";
        }
      }
      return null;
    },
    [absencesByStaff],
  );

  const noraDaySummaries = useMemo(() => {
    if (!dayKeys.length || !staff.length) return null;

    return dayKeys.map((dayIso) => {
      const shiftId = shiftIdByDate.get(dayIso);
      const assignedIds = new Set<string>();

      if (shiftId) {
        for (const assignment of assignments) {
          if (assignment.shift_id === shiftId) assignedIds.add(assignment.staff_id);
        }
      }

      let absentCount = 0;
      for (const person of staff) {
        if (isAbsentOnDay(person.id, dayIso)) absentCount += 1;
      }

      const assigned = assignedIds.size;
      const pax = paxByDate.get(dayIso) ?? 0;
      const available = Math.max(0, staff.length - absentCount);
      const movable = Math.max(0, available - assigned);
      const loadRatio = pax / Math.max(1, assigned || 1);
      const status: NoraScheduleInsight["status"] =
        pax >= 55 || (assigned > 0 && loadRatio >= 18) || movable === 0
          ? "critical"
          : pax >= 30 || (assigned > 0 && loadRatio >= 12)
            ? "watch"
            : "light";

      return {
        dayIso,
        label: formatShortWeekday(dayIso),
        pax,
        assigned,
        available,
        movable,
        absent: absentCount,
        loadRatio,
        status,
      };
    });
  }, [assignments, dayKeys, paxByDate, shiftIdByDate, staff, isAbsentOnDay]);

  const localNoraWeeklyInsight = useMemo<NoraScheduleInsight | null>(() => {
    if (!noraDaySummaries?.length) return null;

    const focusDay = [...noraDaySummaries].sort((a, b) => {
      if (b.pax !== a.pax) return b.pax - a.pax;
      if (b.loadRatio !== a.loadRatio) return b.loadRatio - a.loadRatio;
      return a.dayIso.localeCompare(b.dayIso);
    })[0];

    if (!focusDay) return null;

    const summary =
      focusDay.status === "critical"
        ? `Settimana con punto caldo su ${focusDay.label}: ${focusDay.pax} pax, ${focusDay.assigned} già in turno, ${focusDay.absent} assenze e margine quasi nullo.`
        : focusDay.status === "watch"
          ? `Punto da sorvegliare su ${focusDay.label}: ${focusDay.pax} pax con ${focusDay.assigned} già in turno e ${focusDay.movable} persone ancora muovibili.`
          : `Settimana regolare: il giorno più carico è ${focusDay.label} con ${focusDay.pax} pax e margine staff ancora gestibile.`;

    const action =
      focusDay.status === "critical"
        ? "Proteggi subito il giorno forte: tieni ferme le assegnazioni già buone e usa i liberi solo sul blocco centrale."
        : focusDay.status === "watch"
          ? "Chiudi prima il blocco principale del giorno forte e tieni il resto flessibile finché non hai conferma del ritmo."
          : "Puoi partire con una base pulita e rifinire solo i giorni che salgono davvero.";

    const decisionMode: NoraScheduleInsight["decisionMode"] =
      focusDay.status === "critical"
        ? "needs_director_confirmation"
        : focusDay.status === "watch"
          ? "close_with_hold"
          : "close_now";

    const decisionSummary =
      decisionMode === "needs_director_confirmation"
        ? "Chiudi solo il minimo che regge il servizio e tieni il resto in conferma."
        : decisionMode === "close_with_hold"
          ? "Chiudi il blocco forte e lascia flessibili i supporti."
          : "La settimana può essere chiusa subito sui giorni già stabili.";

    return {
      focusDayIso: focusDay.dayIso,
      focusLabel: focusDay.label,
      pax: focusDay.pax,
      assigned: focusDay.assigned,
      available: focusDay.available,
      movable: focusDay.movable,
      absent: focusDay.absent,
      status: focusDay.status,
      summary,
      action,
      decisionMode,
      decisionSummary,
      plannerReview: null,
      supportDays: noraDaySummaries
        .filter((item) => item.dayIso !== focusDay.dayIso)
        .sort((a, b) => b.pax - a.pax)
        .slice(0, 2)
        .map((item) => ({
          dayIso: item.dayIso,
          label: item.label,
          pax: item.pax,
          assigned: item.assigned,
          available: item.available,
          status: item.status,
        })),
    };
  }, [noraDaySummaries]);

  const noraWeeklyInsight = useMemo<NoraScheduleInsight | null>(() => {
    if (backendNoraInsight && dayKeys.includes(backendNoraInsight.focusDayIso)) {
      const focusLabel = formatShortWeekday(backendNoraInsight.focusDayIso);
      const supportDays =
        (noraDaySummaries ?? [])
          .filter((item) => item.dayIso !== backendNoraInsight.focusDayIso)
          .sort((a, b) => b.pax - a.pax)
          .slice(0, 2)
          .map((item) => ({
            dayIso: item.dayIso,
            label: item.label,
            pax: item.pax,
            assigned: item.assigned,
            available: item.available,
            status: item.status,
          })) ?? [];

      return {
        ...backendNoraInsight,
        focusLabel,
        supportDays,
      };
    }

    return localNoraWeeklyInsight;
  }, [backendNoraInsight, dayKeys, localNoraWeeklyInsight, noraDaySummaries]);

  function goDay(dayISO: string, opts?: { noraFocus?: "review"; noraDeptId?: string | null }) {
    const qs = new URLSearchParams();
    if (opts?.noraFocus === "review") qs.set("noraFocus", "review");
    if (opts?.noraDeptId) qs.set("noraDeptId", opts.noraDeptId);

    router.push(`/admin/staff/day/${dayISO}${qs.toString() ? `?${qs.toString()}` : ""}`);
  }

  function roleBaseName(p: Staff): string {
    const rid = p.role_id ? String(p.role_id) : "";
    if (rid) return byRole.get(rid)?.name ?? "—";
    return "—";
  }

  const deptNameOf = useCallback(
  (deptId: string) =>
    byDept.get(deptId)?.name ?? (deptId === "NO_DEPT" ? "Senza reparto" : deptId),
  [byDept],
);

  const cellAssignments = useCallback(
  (person: Staff, dayIso: string) => {
    const sid = shiftIdByDate.get(dayIso);
    if (!sid) return [];
    return assignmentsByStaffShift.get(`${person.id}::${sid}`) ?? [];
  },
  [assignmentsByStaffShift, shiftIdByDate],
);

  async function loadAll() {
    if (!restaurantId) {
      setErr("Restaurant non selezionato.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setErr(null);

    try {
      const dcol = await probeFirstWorkingColumn("ops_departments", ["name", "label", "title"]);
      setDeptCol(dcol ?? "name");

      const sncol = await probeFirstWorkingColumn("staff_people", [
        "full_name",
        "name",
        "display_name",
      ]);
      setStaffNameCol(sncol ?? "full_name");

      const [deptRes, roleRes, staffRes, presetRes] = await Promise.all([
        sb
          .from("ops_departments")
          .select("*")
          .eq("restaurant_id", restaurantId)
          .order(dcol ?? "name", { ascending: true }),
        sb
          .from("ops_roles")
          .select("id,name,department_id")
          .eq("restaurant_id", restaurantId)
          .order("name", { ascending: true }),
        sb
          .from("staff_people")
          .select("*")
          .eq("restaurant_id", restaurantId)
          .order(sncol ?? "full_name", { ascending: true }),
        sb
          .from("staff_day_presets")
          .select("id,restaurant_id,dept_id,name,default_start,default_end,default_area_id")
          .eq("restaurant_id", restaurantId)
          .order("name", { ascending: true }),
      ]);

      if (deptRes.error) throw deptRes.error;
      if (roleRes.error) throw roleRes.error;
      if (staffRes.error) throw staffRes.error;
      if (presetRes.error && (presetRes as { status?: number }).status !== 406) {
        throw presetRes.error;
      }

      const deptUI: Dept[] = [];
      for (const r of asArray(deptRes.data)) {
        const v = normalizeDept(r, dcol ?? "name");
        if (v) deptUI.push(v);
      }
      setDepts(deptUI);

      const roleUI: Role[] = [];
      for (const r of asArray(roleRes.data)) {
        const v = normalizeRole(r);
        if (v) roleUI.push(v);
      }
      setRoles(roleUI);

      const staffUI: Staff[] = [];
      for (const r of asArray(staffRes.data)) {
        const v = normalizeStaff(r, sncol ?? "full_name");
        if (v) staffUI.push(v);
      }
      setStaff(staffUI);

      const presetUI: StaffDayPreset[] = [];
      for (const p of asArray(presetRes.data)) {
        const v = normalizePreset(p);
        if (v) presetUI.push(v);
      }
      presetUI.sort((a, b) => a.name.localeCompare(b.name));
      setPresets(presetUI);

      const fromISO = dayKeys[0];
      const toISOinc = dayKeys[6];
      const sh = await sb
        .from("service_shifts")
        .select("id,service_date,expected_pax")
        .eq("restaurant_id", restaurantId)
        .gte("service_date", fromISO)
        .lte("service_date", toISOinc);

      if (sh.error) throw sh.error;

      const shiftRows: ShiftRow[] = [];
      for (const x of asArray(sh.data)) {
        const v = normalizeShift(x);
        if (v) shiftRows.push(v);
      }
      setShifts(shiftRows);

      const shiftIds = shiftRows.map((x) => x.id);
      if (shiftIds.length) {
        const ass = await sb
          .from("service_shift_assignments")
          .select("id,shift_id,staff_id,role,area_id,start_time,end_time,priority")
          .eq("restaurant_id", restaurantId)
          .in("shift_id", shiftIds);

        if (ass.error) throw ass.error;

        const assUI: AssignmentRow[] = [];
        for (const r of asArray(ass.data)) {
          const v = normalizeAssignment(r);
          if (v) assUI.push(v);
        }
        setAssignments(assUI);
      } else {
        setAssignments([]);
      }

      const abs = await sb
        .from("staff_absences")
        .select("*")
        .eq("restaurant_id", restaurantId)
        .lte("date_from", dayKeys[6])
        .gte("date_to", dayKeys[0]);

      if (abs.error) throw abs.error;

      const absUI: AbsenceRow[] = [];
      for (const r of asArray(abs.data)) {
        const v = normalizeAbsence(r);
        if (v) absUI.push(v);
      }
      setAbsences(absUI);

      setExpandedDepts((prev) => {
        const next = { ...prev };
        const currentDeptIds = Array.from(
          new Set<string>([
            ...deptUI.map((d) => d.id),
            ...staffUI.map((s) => String(s.department_id ?? "NO_DEPT")),
          ]),
        );

        for (const id of currentDeptIds) {
          if (next[id] == null) next[id] = true;
        }
        return next;
      });
    } catch (e: unknown) {
      console.error(e);
      const msg =
        (isRecord(e) && typeof e.message === "string" && e.message) ||
        "Errore caricamento turni.";
      setErr(msg);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let cancelled = false;

    async function loadBackendNoraInsight() {
      if (!restaurantId) {
        if (!cancelled) setBackendNoraInsight(null);
        return;
      }

      try {
        const qs = new URLSearchParams({ restaurantId });
        const res = await fetch(
          `/api/assistant_v7/staff_planning_schedule_insight?${qs.toString()}`,
          { cache: "no-store" },
        );

        if (!res.ok) {
          if (!cancelled) setBackendNoraInsight(null);
          return;
        }

        const data = (await res.json()) as {
          ok?: boolean;
          insight?: NoraBackendScheduleInsight;
        };

        if (!cancelled) setBackendNoraInsight(data?.ok ? data.insight ?? null : null);
      } catch {
        if (!cancelled) setBackendNoraInsight(null);
      }
    }

    void loadBackendNoraInsight();
    return () => {
      cancelled = true;
    };
  }, [restaurantId]);

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restaurantId, weekStart.getTime()]);

  function prevWeek() {
    setWeekStart((d) => addDays(d, -7));
  }

  function nextWeek() {
    setWeekStart((d) => addDays(d, 7));
  }

  function thisWeek() {
    setWeekStart(startOfWeekMonday(new Date()));
  }

  const staffCountByDay = useMemo(() => {
    const m = new Map<string, number>();
    for (const dk of dayKeys) {
      const sid = shiftIdByDate.get(dk);
      if (!sid) {
        m.set(dk, 0);
        continue;
      }

      const set = new Set<string>();
      for (const a of assignments) {
        if (a.shift_id === sid) set.add(a.staff_id);
      }
      m.set(dk, set.size);
    }
    return m;
  }, [dayKeys, shiftIdByDate, assignments]);

  const totalAssignments = useMemo(() => {
    const people = new Set(assignments.map((a) => a.staff_id));
    return {
      shifts: assignments.length,
      people: people.size,
    };
  }, [assignments]);

  const weekCoverageDays = useMemo<WeekCoverageDay[]>(() => {
    return dayKeys.map((dayIso) => {
      let openCells = 0;
      let absentPeople = 0;
      let coveredDeptCount = 0;
      let partialDeptCount = 0;
      let uncoveredDeptCount = 0;

      for (const deptId of deptIds) {
        const people = staffByDept.get(deptId) ?? [];
        if (!people.length) continue;

        let covered = 0;
        let absent = 0;
        for (const person of people) {
          if (isAbsentOnDay(person.id, dayIso)) {
            absent += 1;
            absentPeople += 1;
            continue;
          }

          const list = cellAssignments(person, dayIso);
          if (list.some((item) => formatRange(item.start_time, item.end_time))) {
            covered += 1;
          } else {
            openCells += 1;
          }
        }

        const activePeople = Math.max(0, people.length - absent);
        const target = Math.min(activePeople, Math.max(1, Math.ceil(activePeople / 2)));
        if (activePeople === 0) continue;
        if (covered >= target) coveredDeptCount += 1;
        else if (covered > 0) partialDeptCount += 1;
        else uncoveredDeptCount += 1;
      }

      const assignedPeople = staffCountByDay.get(dayIso) ?? 0;
      const status: WeekCoverageDay["status"] =
        uncoveredDeptCount > 0 ? "open" : partialDeptCount > 0 ? "watch" : "covered";

      return {
        dayIso,
        label: formatShortWeekday(dayIso),
        pax: paxByDate.get(dayIso) ?? 0,
        assignedPeople,
        absentPeople,
        openCells,
        uncoveredDeptCount,
        partialDeptCount,
        coveredDeptCount,
        status,
      };
    });
  }, [
    cellAssignments,
    dayKeys,
    deptIds,
    isAbsentOnDay,
    paxByDate,
    staffByDept,
    staffCountByDay,
  ]);

  const weekCoverageTotals = useMemo(() => {
    return weekCoverageDays.reduce(
      (acc, day) => {
        acc.openCells += day.openCells;
        acc.uncoveredDeptCount += day.uncoveredDeptCount;
        acc.partialDeptCount += day.partialDeptCount;
        acc.absentPeople += day.absentPeople;
        return acc;
      },
      {
        openCells: 0,
        uncoveredDeptCount: 0,
        partialDeptCount: 0,
        absentPeople: 0,
      },
    );
  }, [weekCoverageDays]);

  const firstProblemDay = useMemo(() => {
    return (
      weekCoverageDays.find((day) => day.status === "open") ??
      weekCoverageDays.find((day) => day.status === "watch") ??
      weekCoverageDays[0] ??
      null
    );
  }, [weekCoverageDays]);

  const presetsByDept = useMemo(() => {
    const m = new Map<string, StaffDayPreset[]>();
    for (const p of presets) {
      const k = p.dept_id ?? "GLOBAL";
      if (!m.has(k)) m.set(k, []);
      m.get(k)!.push(p);
    }
    for (const [k, list] of m.entries()) {
      list.sort((a, b) => a.name.localeCompare(b.name));
      m.set(k, list);
    }
    return m;
  }, [presets]);

  function openDayWithPreset(dayISO: string, presetId: string) {
    router.push(`/admin/staff/day/${dayISO}?preset=${encodeURIComponent(presetId)}`);
  }

  const printCss = useMemo(() => {
    if (!isPrint) return "";
    return `
@page { size: A4 landscape; margin: 5mm; }
html, body { background: #fff !important; }
* { -webkit-print-color-adjust: economy; print-color-adjust: economy; box-shadow: none !important; }
.noprint { display: none !important; }
.printRoot { font-family: Arial, Helvetica, sans-serif; }
.printScale { width: 100%; padding: 0 !important; }
table { border-collapse: collapse; table-layout: fixed; width: 100%; }
th, td { padding: 2px 3px !important; vertical-align: top; }
.printCard { border: 0; border-radius: 0; background: #fff; break-inside: avoid; margin-bottom: 5px; }
.printDeptBar { background: #fff; color: #111827; border-bottom: 1px solid #111827; border-radius: 0; padding: 3px 0; }
.printCell { min-height: 22px; border: 1px solid #d1d5db; border-radius: 0; background: #fff; color: #111827; }
.printCellEmpty { background: #fff; color: transparent; }
.printCellAbs { background: #fff; border-color: #111827; color: #111827; }
.printSmall { font-size: 8px; line-height: 1.15; }
.printTiny { font-size: 7px; line-height: 1.1; }
.printStaff { width: 96px !important; }
.printCellText { color: #111827 !important; font-size: 8px !important; line-height: 1.15 !important; }
.printMuted { color: #4b5563 !important; }
`;
  }, [isPrint]);

  const containerClass = isPrint
    ? "printRoot bg-white text-slate-900 min-h-screen"
    : "min-h-screen bg-[#050816] text-slate-50 selection:bg-cyan-400/30";

  const cardClass = isPrint
    ? "printCard"
    : "rounded-[1.5rem] border border-white/10 bg-white/[0.045] shadow-[0_18px_80px_rgba(0,0,0,0.28)]";

  const colHint = useMemo(() => {
    const parts: string[] = [];
    if (deptCol && deptCol !== "name") parts.push(`reparti: ${deptCol}`);
    if (staffNameCol && staffNameCol !== "full_name") parts.push(`staff: ${staffNameCol}`);
    return parts.join(" · ");
  }, [deptCol, staffNameCol]);

  const presetDeptEntries = useMemo(() => {
    const entries = Array.from(presetsByDept.entries());
    entries.sort((a, b) => {
      const an = a[0] === "GLOBAL" ? "ZZZ_GLOBAL" : (byDept.get(a[0])?.name ?? a[0]);
      const bn = b[0] === "GLOBAL" ? "ZZZ_GLOBAL" : (byDept.get(b[0])?.name ?? b[0]);
      return an.localeCompare(bn);
    });
    return entries;
  }, [presetsByDept, byDept]);

  const quickDeptFilters = useMemo(() => {
  return deptIds.map((id) => ({
    id,
    name: deptNameOf(id),
    count: staffByDept.get(id)?.length ?? 0,
  }));
}, [deptIds, deptNameOf, staffByDept]);

  return (
    <div className={containerClass}>
      {isPrint && <style dangerouslySetInnerHTML={{ __html: printCss }} />}

      <div className={cx("mx-auto max-w-[1500px] px-4 py-5", isPrint && "printScale")}>
        {isPrint ? (
          <div className="mb-2 flex items-end justify-between border-b border-slate-900 pb-1 text-slate-950">
            <div>
              <div className="text-sm font-bold">Turni staff</div>
              <div className="text-[9px]">
                {toISO(days[0])} - {toISO(days[6])}
              </div>
            </div>
            <div className="text-[9px]">
              Stampato da WePAX
            </div>
          </div>
        ) : null}

        {returnTo && !isPrint ? (
          <section className="mb-4 rounded-[1.5rem] border border-cyan-400/20 bg-cyan-500/10 p-4 shadow-[0_12px_40px_rgba(0,0,0,0.18)]">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-cyan-100/75">
                  Flusso guidato attivo
                </div>
                <div className="mt-1 text-sm font-semibold text-white">
                  Stai completando Inizio servizio
                </div>
                <div className="mt-1 text-sm text-white/70">
                  Sei entrato qui dallo step{" "}
                  <span className="font-semibold text-white">{returnLabel}</span>
                  {returnStep ? " · torna lì appena chiudi il controllo staff." : "."}
                </div>
              </div>

              <Link
                href={returnTo}
                className="inline-flex items-center gap-2 rounded-2xl bg-cyan-400 px-4 py-3 text-sm font-semibold text-slate-950 transition hover:bg-cyan-300"
              >
                <ArrowLeft className="h-4 w-4" />
                Torna all&apos;apertura
              </Link>
            </div>
          </section>
        ) : null}

        <header className={cx("flex flex-wrap items-center justify-between gap-3", isPrint && "noprint")}>
          <div className="flex items-center gap-3">
            <div
              className={cx(
                "grid h-11 w-11 place-items-center rounded-2xl border",
                isPrint ? "bg-white border-slate-200" : "bg-white/8 border-white/10",
              )}
            >
              <Calendar className={cx("h-5 w-5", isPrint ? "text-slate-900" : "text-cyan-100")} />
            </div>
            <div>
              <div className={cx("text-xl font-semibold tracking-tight", isPrint ? "text-slate-900" : "text-white")}>
                Turni staff
              </div>
              <div className={cx("text-xs", isPrint ? "text-slate-600" : "text-slate-300")}>
                {toISO(days[0])} → {toISO(days[6])}
                {colHint ? (
                  <span className={cx("ml-2", isPrint ? "text-slate-500" : "text-slate-500")}>
                    · colonne: {colHint}
                  </span>
                ) : null}
              </div>
            </div>
          </div>

          {!isPrint && (
            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                onClick={() => setSimpleMode((value) => !value)}
                className={cx(
                  "inline-flex items-center gap-2 rounded-2xl border px-3 py-2 text-sm font-semibold transition",
                  simpleMode
                    ? "border-emerald-400/25 bg-emerald-500/10 text-emerald-50 hover:bg-emerald-500/15"
                    : "border-white/10 bg-white/[0.045] text-slate-100 hover:bg-white/10",
                )}
                type="button"
              >
                {simpleMode ? "Strumenti" : "Vista semplice"}
              </button>

              <div className="inline-flex items-center gap-1 rounded-2xl border border-white/10 bg-white/[0.045] p-1">
                <button
                  onClick={prevWeek}
                  className="rounded-xl px-3 py-2 text-sm text-slate-100 hover:bg-white/10"
                  type="button"
                >
                  ← Settimana
                </button>
                <button
                  onClick={thisWeek}
                  className="rounded-xl bg-white/10 px-3 py-2 text-sm font-semibold text-white hover:bg-white/15"
                  type="button"
                >
                  Oggi
                </button>
                <button
                  onClick={nextWeek}
                  className="rounded-xl px-3 py-2 text-sm text-slate-100 hover:bg-white/10"
                  type="button"
                >
                  Settimana →
                </button>
              </div>

              {!simpleMode ? (
                <>
                  <button
                    onClick={loadAll}
                    className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.045] px-3 py-2 text-sm text-slate-100 transition hover:bg-white/10"
                    type="button"
                  >
                    <RefreshCw className="h-4 w-4" />
                    Refresh
                  </button>

                  <Link
                    href="/admin/staff/schedule?print=1"
                    className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.045] px-3 py-2 text-sm text-slate-100 transition hover:bg-white/10"
                    title="Stampa A4 landscape"
                  >
                    <Printer className="h-4 w-4" />
                    Stampa
                  </Link>

                  <Link
                    href="/admin/staff/presets"
                    className="inline-flex items-center gap-2 rounded-2xl border border-cyan-400/25 bg-cyan-500/10 px-3 py-2 text-sm font-semibold text-cyan-50 transition hover:bg-cyan-500/15"
                    title="Gestisci preset turni"
                  >
                    <Zap className="h-4 w-4" />
                    Preset
                  </Link>
                </>
              ) : null}

              <Link
                href="/admin/staff/hub"
                className="rounded-2xl border border-white/10 bg-white/[0.045] px-3 py-2 text-sm text-slate-100 transition hover:bg-white/10"
              >
                Torna a Hub
              </Link>
            </div>
          )}
        </header>

        {err && (
          <div
            className={cx(
              "mt-4 rounded-2xl p-4 text-sm",
              isPrint
                ? "border border-rose-300 bg-rose-50 text-rose-900"
                : "border border-red-500/30 bg-red-500/10 text-red-100",
            )}
          >
            {err}
          </div>
        )}

        {!simpleMode && !isPrint ? (
        <section className={cx("mt-4 grid gap-3 lg:grid-cols-4", isPrint && "printSmall")}>
          {[
            { label: "Persone attive", value: staff.length, hint: "anagrafica staff" },
            { label: "Turni inseriti", value: totalAssignments.shifts, hint: `${totalAssignments.people} persone coinvolte` },
            {
              label: "Reparti scoperti",
              value: weekCoverageTotals.uncoveredDeptCount,
              hint:
                weekCoverageTotals.partialDeptCount > 0
                  ? `${weekCoverageTotals.partialDeptCount} da rifinire`
                  : "settimana sotto controllo",
            },
            {
              label: "Giorno più carico",
              value: noraWeeklyInsight?.focusLabel ?? "—",
              hint: noraWeeklyInsight ? `${noraWeeklyInsight.pax} pax previsti` : "Nora in lettura",
            },
          ].map((item) => (
            <div key={item.label} className={cx(cardClass, "p-4")}>
              <div className={cx("text-[11px] font-semibold uppercase tracking-[0.16em]", isPrint ? "text-slate-600" : "text-slate-400")}>
                {item.label}
              </div>
              <div className={cx("mt-2 text-2xl font-semibold", isPrint ? "text-slate-950" : "text-white")}>
                {item.value}
              </div>
              <div className={cx("mt-1 text-xs", isPrint ? "text-slate-600" : "text-slate-400")}>
                {item.hint}
              </div>
            </div>
          ))}
        </section>
        ) : null}

        {!isPrint ? (
          <section className={cx(cardClass, "mt-4 p-4")}>
            <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-400">
                  Copertura settimana
                </div>
                <div className="mt-1 text-sm text-slate-300">
                  Prima scegli il giorno messo peggio. Poi sistemi i reparti da lì.
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="rounded-full border border-rose-400/25 bg-rose-500/10 px-3 py-1 font-semibold text-rose-50">
                  {weekCoverageTotals.uncoveredDeptCount} scoperti
                </span>
                <span className="rounded-full border border-amber-300/25 bg-amber-500/10 px-3 py-1 font-semibold text-amber-50">
                  {weekCoverageTotals.partialDeptCount} da rifinire
                </span>
                <span className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-slate-300">
                  {weekCoverageTotals.absentPeople} assenze
                </span>
                {simpleMode && firstProblemDay ? (
                  <button
                    type="button"
                    onClick={() => goDay(firstProblemDay.dayIso)}
                    className="rounded-full border border-emerald-300/25 bg-emerald-500/12 px-3 py-1 font-semibold text-emerald-50 transition hover:bg-emerald-500/18"
                  >
                    Apri {firstProblemDay.label}
                  </button>
                ) : null}
              </div>
            </div>

            <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-7">
              {weekCoverageDays.map((day) => {
                const isFocus = noraWeeklyInsight?.focusDayIso === day.dayIso;

                return (
                  <button
                    key={day.dayIso}
                    type="button"
                    onClick={() => goDay(day.dayIso)}
                    className={cx(
                      "rounded-2xl border p-3 text-left transition hover:brightness-110",
                      weekCoverageStatusClass(day.status),
                      isFocus && "ring-2 ring-amber-300/35",
                    )}
                    title={`Apri Day Planner · ${day.dayIso}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-sm font-semibold text-white">{day.label}</div>
                      <span className="rounded-full border border-white/10 bg-black/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-white/80">
                        {weekCoverageStatusLabel(day.status)}
                      </span>
                    </div>
                    <div className="mt-3 grid grid-cols-2 gap-2 text-[11px] text-white/70">
                      <div>
                        <div className="text-white/45">Pax</div>
                        <div className="text-sm font-semibold text-white">{day.pax}</div>
                      </div>
                      <div>
                        <div className="text-white/45">Staff</div>
                        <div className="text-sm font-semibold text-white">{day.assignedPeople}</div>
                      </div>
                      <div>
                        <div className="text-white/45">Scoperti</div>
                        <div className="text-sm font-semibold text-white">{day.uncoveredDeptCount}</div>
                      </div>
                      <div>
                        <div className="text-white/45">Assenti</div>
                        <div className="text-sm font-semibold text-white">{day.absentPeople}</div>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        ) : null}

        {!isPrint && !simpleMode ? (
          <section className={cx(cardClass, "mt-4 p-3")}>
            <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setDeptFilter("ALL")}
                  className={cx(
                    "rounded-full border px-3 py-1.5 text-xs font-semibold transition",
                    deptFilter === "ALL"
                      ? "border-cyan-300/40 bg-cyan-400/15 text-cyan-50"
                      : "border-white/10 bg-white/[0.04] text-slate-300 hover:bg-white/10",
                  )}
                >
                  Tutti
                </button>

                {quickDeptFilters.map((dept) => (
                  <button
                    key={dept.id}
                    type="button"
                    onClick={() => setDeptFilter(dept.id)}
                    className={cx(
                      "rounded-full border px-3 py-1.5 text-xs font-semibold transition",
                      deptFilter === dept.id
                        ? "border-cyan-300/40 bg-cyan-400/15 text-cyan-50"
                        : "border-white/10 bg-white/[0.04] text-slate-300 hover:bg-white/10",
                    )}
                  >
                    {dept.name}
                    <span className="ml-1 text-white/45">{dept.count}</span>
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setOnlyOpen((v) => !v)}
                  className={cx(
                    "rounded-full border px-3 py-1.5 text-xs font-semibold transition",
                    onlyOpen
                      ? "border-amber-300/35 bg-amber-400/15 text-amber-50"
                      : "border-white/10 bg-white/[0.04] text-slate-300 hover:bg-white/10",
                  )}
                >
                  Solo vuoti
                </button>

                <button
                  type="button"
                  onClick={() => setShowNoraHints((v) => !v)}
                  className={cx(
                    "rounded-full border px-3 py-1.5 text-xs font-semibold transition",
                    showNoraHints
                      ? "border-cyan-300/35 bg-cyan-400/15 text-cyan-50"
                      : "border-white/10 bg-white/[0.04] text-slate-300 hover:bg-white/10",
                  )}
                >
                  Nora
                </button>

                <button
                  type="button"
                  onClick={() => setCompactView((v) => !v)}
                  className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-semibold text-slate-300 transition hover:bg-white/10"
                >
                  {compactView ? "Vista compatta" : "Vista estesa"}
                </button>
              </div>
            </div>
          </section>
        ) : null}

        {!isPrint && !simpleMode && noraWeeklyInsight ? (
          <section
            className={cx(
              "mt-4 rounded-[1.5rem] border p-4",
              noraWeeklyInsight.status === "critical"
                ? "border-amber-400/25 bg-amber-500/10"
                : noraWeeklyInsight.status === "watch"
                  ? "border-cyan-400/20 bg-cyan-500/10"
                  : "border-emerald-400/20 bg-emerald-500/10",
            )}
          >
            <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_420px]">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-white/65">
                  Nora · Regia turni
                </div>
                <div className="mt-2 flex flex-wrap gap-2 text-xs">
                  <span className="rounded-full border border-amber-300/25 bg-amber-500/15 px-3 py-1 font-semibold text-amber-50">
                    Giorno forte · {noraWeeklyInsight.focusLabel}
                  </span>
                  <span className="rounded-full border border-white/10 bg-black/10 px-3 py-1 text-white/90">
                    {noraWeeklyInsight.decisionMode === "needs_director_confirmation"
                      ? "Richiede conferma"
                      : noraWeeklyInsight.decisionMode === "close_with_hold"
                        ? "Chiudi con margine"
                        : "Chiudibile ora"}
                  </span>
                  {readNoraPlannerReviewState(noraWeeklyInsight) ? (
                    <span className="rounded-full border border-cyan-400/20 bg-cyan-500/15 px-3 py-1 font-semibold text-cyan-50">
                      {readNoraPlannerReviewState(noraWeeklyInsight)}
                    </span>
                  ) : null}
                </div>

                <div className="mt-3 text-sm font-semibold leading-6 text-white">
                  {noraWeeklyInsight.summary}
                </div>
                <div className="mt-2 text-sm leading-6 text-white/78">
                  {noraWeeklyInsight.action}
                </div>
                <div className="mt-2 text-xs font-semibold text-white/60">
                  {noraWeeklyInsight.decisionSummary}
                </div>
              </div>

              <div className="rounded-2xl border border-white/10 bg-black/15 p-3">
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-xl border border-white/10 bg-white/[0.04] p-3">
                    <div className="text-white/45">Pax</div>
                    <div className="mt-1 text-lg font-semibold text-white">{noraWeeklyInsight.pax}</div>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-white/[0.04] p-3">
                    <div className="text-white/45">Assegnati</div>
                    <div className="mt-1 text-lg font-semibold text-white">{noraWeeklyInsight.assigned}</div>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-white/[0.04] p-3">
                    <div className="text-white/45">Muovibili</div>
                    <div className="mt-1 text-lg font-semibold text-white">{noraWeeklyInsight.movable}</div>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-white/[0.04] p-3">
                    <div className="text-white/45">Assenze</div>
                    <div className="mt-1 text-lg font-semibold text-white">{noraWeeklyInsight.absent}</div>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      goDay(noraWeeklyInsight.focusDayIso, {
                        noraFocus: "review",
                        noraDeptId: noraWeeklyInsight.plannerReview?.deptId || null,
                      })
                    }
                    className="rounded-xl border border-cyan-400/25 bg-cyan-500/10 px-3 py-2 text-left text-xs font-semibold text-cyan-50 transition hover:bg-cyan-500/15"
                    title={`Apri Day Planner · ${noraWeeklyInsight.focusDayIso}`}
                  >
                    {readNoraPlannerReviewCta(noraWeeklyInsight) || "Apri giorno forte"}
                  </button>

                  {noraWeeklyInsight.supportDays.map((day) => (
                    <button
                      key={day.dayIso}
                      type="button"
                      onClick={() => goDay(day.dayIso)}
                      className="rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-left text-xs text-white/80 transition hover:bg-white/10"
                      title={`Apri Day Planner · ${day.dayIso}`}
                    >
                      {day.label} · {day.pax} pax
                    </button>
                  ))}
                </div>

                {readNoraPlannerReviewBadge(noraWeeklyInsight) ? (
                  <div className="mt-3 rounded-xl border border-cyan-400/20 bg-cyan-500/10 px-3 py-2 text-xs font-semibold text-cyan-50">
                    {readNoraPlannerReviewBadge(noraWeeklyInsight)}
                  </div>
                ) : null}
              </div>
            </div>
          </section>
        ) : null}

        {!isPrint && !simpleMode && presets.length > 0 ? (
          <section className={cx(cardClass, "mt-4 p-4")}>
            <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-400">
                  Preset rapidi
                </div>
                <div className="mt-1 text-sm text-slate-300">
                  Aprono il Day Planner di oggi con una base già pronta.
                </div>
              </div>

              <div className="flex max-w-4xl flex-wrap justify-start gap-2 lg:justify-end">
                {presetDeptEntries.flatMap(([deptId, list]) => {
                  const deptName =
                    deptId === "GLOBAL" ? "Preset" : (byDept.get(deptId)?.name ?? deptId);
                  const tint = deptTintClasses(deptName);
                  const todayISO = toISO(new Date());

                  return list.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => openDayWithPreset(todayISO, p.id)}
                      className={cx(
                        "inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition hover:brightness-110",
                        tint.border,
                        "bg-white/[0.04] text-slate-100 hover:bg-white/10",
                      )}
                      title={`Apri ${todayISO} con preset "${p.name}" (${deptName})`}
                    >
                      <Zap className={cx("h-3.5 w-3.5", tint.text)} />
                      {p.name}
                      <span className="text-white/40">· {deptName}</span>
                    </button>
                  ));
                })}
              </div>
            </div>
          </section>
        ) : null}

        {!isPrint && simpleMode ? (
          <section className={cx(cardClass, "mt-4 p-4")}>
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <div className="text-base font-semibold text-white">
                  La tabella completa è nascosta.
                </div>
                <div className="mt-1 text-sm leading-6 text-slate-300">
                  Per lavorare veloce apri un giorno dalla settimana. Se vuoi vedere tutte le celle, usa Strumenti.
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSimpleMode(false)}
                className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm font-semibold text-slate-100 transition hover:bg-white/10"
              >
                Vedi tabella completa
              </button>
            </div>
          </section>
        ) : null}

        {!simpleMode || isPrint ? (
        <main className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
          <section className="grid gap-4">
            {loading ? (
              <div className={cx(cardClass, "p-6 text-sm", isPrint ? "text-slate-600" : "text-slate-300")}>
                Caricamento turni…
              </div>
            ) : visibleDeptIds.length === 0 ? (
              <div className={cx(cardClass, "p-6 text-sm text-slate-300")}>
                Nessun reparto da mostrare.
              </div>
            ) : (
              visibleDeptIds.map((deptId) => {
                const deptName = deptNameOf(deptId);
                const people = staffByDept.get(deptId) ?? [];
                const open = expandedDepts[deptId] ?? true;
                const tint = deptTintClasses(deptName);
                const focusDay = noraWeeklyInsight?.focusDayIso ?? null;

                const deptDayStates = dayKeys.map((dk) => {
                  let covered = 0;
                  let absent = 0;

                  for (const p of people) {
                    const absentKind = isAbsentOnDay(p.id, dk);
                    if (absentKind) {
                      absent += 1;
                      continue;
                    }

                    const list = cellAssignments(p, dk);
                    const hasRange = list.some((item) => formatRange(item.start_time, item.end_time));
                    if (hasRange) covered += 1;
                  }

                  return {
                    dayIso: dk,
                    covered,
                    absent,
                    state:
                      covered >= Math.max(2, Math.ceil(people.length / 2))
                        ? "covered"
                        : covered > 0
                          ? "watch"
                          : "open",
                  };
                });

                const coveredDays = deptDayStates.filter((d) => d.state === "covered").length;
                const watchDays = deptDayStates.filter((d) => d.state === "watch").length;
                const openDays = deptDayStates.filter((d) => d.state === "open").length;

                const visiblePeople = onlyOpen
                  ? people.filter((p) =>
                      dayKeys.some((dk) => !isAbsentOnDay(p.id, dk) && cellAssignments(p, dk).length === 0),
                    )
                  : people;

                return (
                  <div key={deptId} className={cx(cardClass, !isPrint && "overflow-hidden ring-1", !isPrint && tint.ring)}>
                    <div
                      className={cx(
                        isPrint ? "printDeptBar" : "flex items-center justify-between border-b px-4 py-3",
                        !isPrint && "border-white/10",
                        !isPrint && tint.bg,
                      )}
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedDepts((p) => ({
                            ...p,
                            [deptId]: !(p[deptId] ?? true),
                          }))
                        }
                        className={cx("flex items-center gap-2 text-left", isPrint ? "cursor-default" : "w-full")}
                        disabled={isPrint}
                        title={isPrint ? "" : "Apri o chiudi reparto"}
                      >
                        {!isPrint &&
                          (open ? (
                            <ChevronDown className="h-4 w-4 text-slate-200" />
                          ) : (
                            <ChevronRight className="h-4 w-4 text-slate-200" />
                          ))}

                        <div className={cx("text-sm font-semibold", isPrint ? "text-white" : tint.text)}>
                          {deptName}
                        </div>

                        <div className={cx("text-xs", isPrint ? "text-white/80" : "text-slate-400")}>
                          {people.length} persone
                        </div>

                        {!isPrint ? (
                          <div className="ml-3 flex flex-wrap gap-2 text-[11px]">
                            <span className="rounded-full border border-emerald-400/20 bg-emerald-500/10 px-2 py-0.5 text-emerald-100">
                              {coveredDays} coperti
                            </span>
                            {watchDays > 0 ? (
                              <span className="rounded-full border border-amber-300/30 bg-amber-500/15 px-2 py-0.5 font-semibold text-amber-50">
                                {watchDays} parziali
                              </span>
                            ) : null}
                            {openDays > 0 ? (
                              <span className="rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 text-slate-300">
                                {openDays} vuoti
                              </span>
                            ) : null}
                          </div>
                        ) : null}
                      </button>
                    </div>

                    {!isPrint && open ? (
                      <div className="border-b border-white/10 bg-black/10 px-4 py-3">
                        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-7">
                          {deptDayStates.map((day) => {
                            const isFocus = showNoraHints && day.dayIso === focusDay;
                            const stateClass =
                              day.state === "covered"
                                ? "border-emerald-400/18 bg-emerald-500/8 text-emerald-50"
                                : day.state === "watch"
                                  ? "border-amber-300/25 bg-amber-500/10 text-amber-50"
                                  : "border-white/10 bg-white/[0.035] text-slate-300";

                            return (
                              <button
                                key={day.dayIso}
                                type="button"
                                onClick={() => goDay(day.dayIso)}
                                className={cx(
                                  "rounded-xl border px-3 py-2 text-left text-xs transition hover:bg-white/10",
                                  stateClass,
                                  isFocus && "ring-1 ring-amber-300/35",
                                )}
                                title={`${deptName} · ${formatShortWeekday(day.dayIso)}`}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-semibold text-white">
                                    {formatShortWeekday(day.dayIso)}
                                  </span>
                                  <span>
                                    {day.state === "covered"
                                      ? "ok"
                                      : day.state === "watch"
                                        ? "parziale"
                                        : "vuoto"}
                                  </span>
                                </div>
                                <div className="mt-1 text-[11px] text-white/60">
                                  {day.covered} in turno
                                  {day.absent > 0 ? ` · ${day.absent} ass.` : ""}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ) : null}

                    {(isPrint || open) && (
                      <div className="overflow-x-auto">
                        <table className={cx("w-full", isPrint ? "printSmall" : "text-sm")}>
                          <thead>
                            <tr className={cx("text-left", isPrint ? "text-slate-700" : "text-slate-400")}>
                              <th className={cx("sticky left-0 z-10 w-[230px] px-4 py-3", isPrint && "printStaff", !isPrint && "bg-[#0b1020]")}>
                                Staff
                              </th>
                              {days.map((d, i) => {
                                const dayIso = toISO(d);
                                const isFocus = showNoraHints && dayIso === focusDay;

                                return (
                                  <th key={i} className={cx("min-w-[138px] px-2 py-3", !compactView && !isPrint && "min-w-[165px]")}>
                                    <div className="flex items-center gap-2">
                                      <span>
                                        {d.toLocaleDateString("it-IT", {
                                          weekday: "short",
                                          day: "2-digit",
                                          month: "2-digit",
                                        })}
                                      </span>
                                      {isFocus ? (
                                        <span className="rounded-full border border-amber-300/25 bg-amber-500/15 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.12em] text-amber-50">
                                          Nora
                                        </span>
                                      ) : null}
                                    </div>
                                    {!isPrint ? (
                                      <div className="mt-1 text-[11px] font-normal text-slate-500">
                                        Pax {paxByDate.get(dayIso) ?? 0} · {staffCountByDay.get(dayIso) ?? 0} staff
                                      </div>
                                    ) : null}
                                  </th>
                                );
                              })}
                            </tr>
                          </thead>

                          <tbody className={cx(isPrint ? "" : "divide-y divide-white/10")}>
                            {visiblePeople.map((p) => (
                              <tr key={p.id} className="align-top">
                                <td className={cx("sticky left-0 z-10 px-4 py-3", isPrint && "printStaff", !isPrint && "bg-[#0b1020]")}>
                                  <div className={cx("font-semibold", isPrint ? "text-slate-900" : "text-white")}>
                                    {p.display_name}
                                  </div>
                                  <div className={cx("mt-1 text-xs", isPrint ? "text-slate-600" : "text-slate-500")}>
                                    {roleBaseName(p)}
                                  </div>
                                </td>

                                {dayKeys.map((dk) => {
                                  const absentKind = isAbsentOnDay(p.id, dk);
                                  const list = cellAssignments(p, dk);
                                  const a0 = list.find((x) => x.priority === 0);
                                  const a1 = list.find((x) => x.priority === 1);
                                  const r0 = a0 ? formatRange(a0.start_time, a0.end_time) : "";
                                  const r1 = a1 ? formatRange(a1.start_time, a1.end_time) : "";
                                  const ranges = [r0, r1].filter(Boolean);
                                  const has = ranges.length > 0;
                                  const cellState = weekCellStateLabel({ absentKind, ranges });
                                  const deptDayState = deptDayStates.find((day) => day.dayIso === dk);
                                  const isNoraFocus = showNoraHints && dk === focusDay;
                                  const isSelected =
                                    selectedCell?.staff.id === p.id && selectedCell.dayIso === dk;

                                  if (onlyOpen && (absentKind || has)) return <td key={dk} className="px-2 py-2" />;

                                  const cellInner = absentKind ? (
                                    <div>
                                      <div className={cx("text-xs font-semibold text-rose-100", isPrint && "printCellText")}>{absentKind}</div>
                                      {!compactView && !isPrint ? (
                                        <div className="mt-1 text-[10px] uppercase tracking-[0.12em] text-rose-100/55">
                                          assenza
                                        </div>
                                      ) : null}
                                    </div>
                                  ) : has ? (
                                    <div>
                                      <div className={cx("text-sm font-semibold text-white", isPrint && "printCellText")}>{r0 || r1}</div>
                                      {r0 && r1 ? (
                                        <div className={cx("mt-1 text-xs font-semibold text-white/75", isPrint && "printCellText")}>{r1}</div>
                                      ) : null}
                                      {!compactView && !isPrint ? (
                                        <div className="mt-2 flex flex-wrap gap-1">
                                          <span className={cx("rounded-full border px-2 py-0.5 text-[10px]", tint.pill)}>
                                            {deptName}
                                          </span>
                                          <span className="rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] text-slate-300">
                                            {cellState}
                                          </span>
                                        </div>
                                      ) : (
                                        <div className={cx("mt-1 truncate text-[11px] text-slate-400", isPrint && "printTiny printMuted")}>
                                          {deptName}
                                        </div>
                                      )}
                                    </div>
                                  ) : isPrint ? (
                                    <div className="min-h-[14px]" />
                                  ) : (
                                    <div>
                                      <div
                                        className={cx(
                                          "text-xs font-semibold",
                                          deptDayState?.state === "open"
                                            ? "text-amber-100"
                                            : "text-slate-500",
                                        )}
                                      >
                                        {deptDayState?.state === "open" ? "Da coprire" : "Riposo"}
                                      </div>
                                      {!compactView ? (
                                        <div className="mt-1 text-[10px] text-slate-600">
                                          {deptDayState?.state === "open"
                                            ? "reparto ancora vuoto"
                                            : "nessun turno"}
                                        </div>
                                      ) : null}
                                    </div>
                                  );

                                  const baseButtonClass = isPrint
                                    ? cx(
                                        "w-full px-1 py-1 text-left",
                                        "printCell",
                                        !has && "printCellEmpty",
                                        absentKind && "printCellAbs",
                                      )
                                    : cx(
                                        "w-full rounded-2xl border px-3 text-left transition",
                                        compactView ? "py-2.5" : "py-3.5",
                                        isSelected && "ring-2 ring-cyan-300/50",
                                        absentKind && "border-rose-400/25 bg-rose-500/10 hover:bg-rose-500/15",
                                        has &&
                                          !absentKind &&
                                          ranges.length >= 2 &&
                                          "border-emerald-400/20 bg-emerald-500/10 hover:bg-emerald-500/15",
                                        has &&
                                          !absentKind &&
                                          ranges.length < 2 &&
                                          "border-cyan-400/18 bg-cyan-500/9 hover:bg-cyan-500/14",
                                        !has &&
                                          !absentKind &&
                                          (deptDayState?.state === "open"
                                            ? "border-amber-300/18 bg-amber-500/[0.055] hover:border-amber-300/30 hover:bg-amber-500/10"
                                            : "border-white/8 bg-white/[0.03] hover:border-white/15 hover:bg-white/[0.06]"),
                                        isNoraFocus && !absentKind && "shadow-[inset_0_0_0_1px_rgba(251,191,36,0.18)]",
                                      );

                                  return (
                                    <td key={dk} className="px-2 py-2">
                                      {isPrint ? (
                                        <div className={baseButtonClass}>{cellInner}</div>
                                      ) : (
                                        <button
                                          onClick={() =>
                                            setSelectedCell({
                                              staff: p,
                                              dayIso: dk,
                                              deptId,
                                              deptName,
                                              assignments: list,
                                              absentKind,
                                            })
                                          }
                                          className={baseButtonClass}
                                          title={`${p.display_name} · ${formatShortWeekday(dk)}`}
                                          type="button"
                                        >
                                          {cellInner}
                                        </button>
                                      )}
                                    </td>
                                  );
                                })}
                              </tr>
                            ))}
                          </tbody>
                        </table>

                        {visiblePeople.length === 0 ? (
                          <div className="border-t border-white/10 px-4 py-5 text-sm text-slate-400">
                            Nessuna persona da mostrare con i filtri attuali.
                          </div>
                        ) : null}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </section>

          {!isPrint ? (
            <aside className="xl:sticky xl:top-4 xl:self-start">
              <div className={cx(cardClass, "p-4")}>
                <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-400">
                  Dettaglio turno
                </div>

                {selectedCell ? (
                  <div className="mt-4">
                    <div className="text-lg font-semibold text-white">{selectedCell.staff.display_name}</div>
                    <div className="mt-1 text-sm text-slate-400">
                      {formatShortWeekday(selectedCell.dayIso)} · {selectedCell.deptName}
                    </div>

                    <div className="mt-4 rounded-2xl border border-white/10 bg-white/[0.035] p-3">
                      <div className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">
                        Stato
                      </div>

                      {selectedCell.absentKind ? (
                        <div className="mt-2 rounded-xl border border-rose-400/25 bg-rose-500/10 px-3 py-2 text-sm font-semibold text-rose-100">
                          {selectedCell.absentKind}
                        </div>
                      ) : selectedCell.assignments.length > 0 ? (
                        <div className="mt-2 space-y-2">
                          {selectedCell.assignments.map((item, index) => (
                            <div
                              key={item.id}
                              className="rounded-xl border border-cyan-400/18 bg-cyan-500/10 px-3 py-2"
                            >
                              <div className="text-xs font-semibold text-cyan-100">
                                Turno {index + 1}
                              </div>
                              <div className="mt-1 text-base font-semibold text-white">
                                {formatRange(item.start_time, item.end_time) || "Orario non impostato"}
                              </div>
                              {item.role ? (
                                <div className="mt-1 text-xs text-slate-300">{item.role}</div>
                              ) : null}
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="mt-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-sm text-slate-400">
                          Nessun turno impostato.
                        </div>
                      )}
                    </div>

                    <div className="mt-4 grid gap-2">
                      <button
                        type="button"
                        onClick={() => goDay(selectedCell.dayIso)}
                        className="rounded-2xl border border-cyan-400/25 bg-cyan-500/10 px-4 py-3 text-sm font-semibold text-cyan-50 transition hover:bg-cyan-500/15"
                      >
                        Apri Day Planner
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedCell(null)}
                        className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm font-semibold text-slate-300 transition hover:bg-white/10"
                      >
                        Chiudi dettaglio
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="mt-4 rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-sm leading-6 text-slate-400">
                    Clicca una cella del planning per vedere turno, assenza o giorno da compilare.
                  </div>
                )}
              </div>

              <div className={cx(cardClass, "mt-4 p-4")}>
                <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-400">
                  Riepilogo settimana
                </div>
                <div className="mt-3 grid gap-2">
                  {dayKeys.map((dk) => {
                    const d = new Date(`${dk}T00:00:00`);
                    const label = d.toLocaleDateString("it-IT", { weekday: "short" });
                    const pax = paxByDate.get(dk) ?? 0;
                    const sc = staffCountByDay.get(dk) ?? 0;
                    const isFocus = noraWeeklyInsight?.focusDayIso === dk;

                    return (
                      <button
                        key={dk}
                        type="button"
                        onClick={() => goDay(dk)}
                        className={cx(
                          "flex items-center justify-between rounded-xl border px-3 py-2 text-left text-xs transition",
                          isFocus
                            ? "border-amber-300/25 bg-amber-500/10 text-amber-50"
                            : "border-white/10 bg-white/[0.03] text-slate-300 hover:bg-white/[0.07]",
                        )}
                      >
                        <span className="font-semibold">{label}</span>
                        <span>Pax {pax} · {sc} staff</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </aside>
          ) : null}
        </main>
        ) : null}

        {isPrint && (
          <div className="noprint mt-4 flex gap-2">
            <Link
              className="rounded-lg border px-3 py-1.5 text-sm hover:bg-slate-50"
              href="/admin/staff/schedule"
            >
              ← Indietro
            </Link>
            <button
              className="rounded-lg border px-3 py-1.5 text-sm hover:bg-slate-50"
              onClick={() => window.print()}
              type="button"
            >
              Stampa
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
