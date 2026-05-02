"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import { useRestaurantStore } from "@/lib/store";
import {
  RefreshCw,
  Users,
  CheckCircle2,
  Copy,
  Calendar,
  Sparkles,
  Clock,
  Layers,
  ChevronLeft,
  ChevronRight,
  Plus,
  X,
  SlidersHorizontal,
  Zap,
} from "lucide-react";

type AnyRow = Record<string, unknown>;

type Dept = { id: string; name: string };
type Role = { id: string; name: string; department_id?: string | null };
type Area = { id: string; name: string };
type Staff = {
  id: string;
  display_name: string;
  department_id?: string | null;
  role_id?: string | null;
  is_active?: boolean | null;
};

type AssignmentRow = {
  id: string;
  restaurant_id: string;
  shift_id: string;
  staff_id: string;
  role: string; // text not null
  area_id: string | null;
  start_time: string | null; // time
  end_time: string | null; // time
  priority: number; // 0/1
  notes?: string | null;
};

type DayPreset = {
  id: string;
  restaurant_id: string;
  dept_id: string | null;
  name: string;
  default_start: string | null;
  default_end: string | null;
  default_area_id: string | null;
};

type NoraDeptAssist = {
  targetTeamSize: number;
  alreadyAssigned: number;
  movableAvailable: number;
  needed: number;
  sourceMode: "backend_first" | "local_fallback" | "local_only";
  plannerReady: boolean;
  summary: string;
  previewSummary: string;
  targetWindowLabel: string;
  targetRoleLabel: string;
  blockers: string[];
  hardBlockers: string[];
  warnings: string[];
  entries: Array<{
    staffId: string;
    fullName: string;
    role: string;
    priority: number;
    blockLabel?: string;
    coverage?: "full_block" | "opening" | "peak" | "closing";
    startTime: string;
    endTime: string;
    areaId: string | null;
    confidence: "strong" | "medium";
    source: "dept_staff" | "role_fallback";
    sourceDetail?:
      | "preserved_assignment"
      | "matched_available_staff"
      | "role_area_inferred";
    reason: string;
  }>;
};

type NoraApplyPreview = {
  deptId: string;
  deptName: string;
  plannerReady: boolean;
  willApplyCount: number;
  confirmCount: number;
  skippedCount: number;
  excludedCount: number;
  fallbackCount: number;
  strongCount: number;
  uncoveredCount: number;
  hardBlockers: string[];
  warnings: string[];
  lines: Array<{
    staffId: string;
    fullName: string;
    role: string;
    priority: number;
    blockLabel?: string;
    coverage?: "full_block" | "opening" | "peak" | "closing";
    startTime: string;
    endTime: string;
    source: "dept_staff" | "role_fallback";
    confidence: "strong" | "medium";
    sourceDetail?:
      | "preserved_assignment"
      | "matched_available_staff"
      | "role_area_inferred";
    reason: string;
    status: "apply" | "confirm" | "skip_existing";
  }>;
  blockers: string[];
};

type NoraBackendDraft = {
  summary: string;
  writeSummary: string;
  ready: boolean;
  department: "kitchen" | "dining_room" | "bar" | "hosting" | null;
  reviewDepartment:
    | "kitchen"
    | "dining_room"
    | "bar"
    | "hosting"
    | "unassigned"
    | null;
  serviceDate: string;
  entries: Array<{
    staffId: string | null;
    departmentId: string | null;
    areaId: string | null;
    fullName: string;
    role: string;
    priority: number;
    blockLabel: string;
    coverage: "full_block" | "opening" | "peak" | "closing";
    startTime: string;
    endTime: string;
    source: "existing_assignment" | "available_staff";
    sourceDetail:
      | "preserved_assignment"
      | "matched_available_staff"
      | "role_area_inferred";
  }>;
  blockers: string[];
} | null;

type StaffPlannedActualInsight = {
  planned: number;
  present: number;
  missingPlanned: number;
  extraPresent: number;
  plannedAbsent: number;
  status: "aligned" | "watch" | "critical";
  summary: string;
};

type PlannerSelection = {
  deptId: string;
  staffId: string;
} | null;

const sb: any = supabase;

function cx(...parts: Array<string | false | null | undefined | 0>) {
  return parts.filter(Boolean).join(" ");
}

function isISODate(s: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(s);
}

function isoAddDays(iso: string, deltaDays: number) {
  if (!isISODate(iso)) return iso;
  const [y, m, d] = iso.split("-").map((x) => parseInt(x, 10));
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + deltaDays);
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

function buildHalfHourOptions(): string[] {
  const res: string[] = [];
  for (let h = 0; h < 24; h++) {
    for (const m of [0, 30])
      res.push(`${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`);
  }
  return res;
}

function toHHMM(v: unknown): string {
  const s = String(v ?? "").trim();
  if (!s) return "00:00";
  if (/^\d{2}:\d{2}:\d{2}$/.test(s)) return s.slice(0, 5);
  if (/^\d{2}:\d{2}$/.test(s)) return s;
  const m = s.match(/^(\d{2}:\d{2})/);
  return m?.[1] ?? "00:00";
}

function minutesBetween(startHHMM: string, endHHMM: string) {
  const [sh, sm] = startHHMM.split(":").map((x) => parseInt(x, 10));
  const [eh, em] = endHHMM.split(":").map((x) => parseInt(x, 10));
  if (
    !Number.isFinite(sh) ||
    !Number.isFinite(sm) ||
    !Number.isFinite(eh) ||
    !Number.isFinite(em)
  )
    return 0;
  const a = sh * 60 + sm;
  const b = eh * 60 + em;
  if (b === a) return 0;
  if (b > a) return b - a;
  return 24 * 60 - a + b;
}

function formatItDay(iso: string) {
  try {
    const d = new Date(iso + "T00:00:00");
    return d.toLocaleDateString("it-IT", {
      weekday: "long",
      day: "2-digit",
      month: "long",
    });
  } catch {
    return iso;
  }
}

function formatPresenceTime(value: unknown) {
  const raw = String(value ?? "").trim();
  if (!raw) return "";
  try {
    return new Date(raw).toLocaleTimeString("it-IT", {
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

function suggestDeptHeadcount(deptName: string, expectedPax: number) {
  const text = deptName.trim().toLowerCase();
  if (
    text.includes("direzione") ||
    text.includes("amministraz") ||
    text.includes("office") ||
    text.includes("backoffice")
  ) {
    return 0;
  }
  if (text.includes("sala") || text.includes("dining")) {
    if (expectedPax >= 50) return 4;
    if (expectedPax >= 25) return 3;
    return 2;
  }
  if (text.includes("cucina") || text.includes("kitchen")) {
    if (expectedPax >= 50) return 3;
    if (expectedPax >= 25) return 2;
    return 1;
  }
  if (text.includes("bar") || text.includes("accoglienza") || text.includes("host")) {
    if (expectedPax >= 35) return 2;
    return 1;
  }
  return expectedPax >= 30 ? 2 : 1;
}

function inferDeptKind(deptName: string) {
  const text = deptName.trim().toLowerCase();
  if (text.includes("sala") || text.includes("dining")) return "dining_room";
  if (
    text.includes("cucina") ||
    text.includes("kitchen") ||
    text.includes("pizzeria")
  ) {
    return "kitchen";
  }
  if (text.includes("bar") || text.includes("chiosco")) return "bar";
  if (text.includes("accoglienza") || text.includes("host")) return "hosting";
  return "generic";
}

function isServicePlanningExcludedDept(deptName: string) {
  const text = deptName.trim().toLowerCase();
  return (
    text.includes("direzione") ||
    text.includes("amministraz") ||
    text.includes("office") ||
    text.includes("backoffice")
  );
}

function roleFitsDept(roleName: string, deptName: string) {
  const role = roleName.trim().toLowerCase();
  const kind = inferDeptKind(deptName);
  if (!role) return false;
  if (kind === "dining_room") return /sala|runner|rang|camer|servizio/.test(role);
  if (kind === "kitchen") return /cucin|chef|pass|partita|lavapiatti/.test(role);
  if (kind === "bar") return /bar|banco|cocktail|bevande/.test(role);
  if (kind === "hosting") return /host|accogl|reception/.test(role);
  return false;
}

function defaultDeptShiftWindow(deptName: string) {
  const kind = inferDeptKind(deptName);
  if (kind === "kitchen") return { start: "17:00", end: "23:00" };
  if (kind === "bar") return { start: "18:00", end: "23:30" };
  if (kind === "hosting") return { start: "18:30", end: "22:30" };
  return { start: "18:00", end: "23:00" };
}

function normalizePersonKey(input: string) {
  return input.trim().toLowerCase().replace(/\s+/g, " ");
}

function nonZeroTimeOrNull(value: unknown) {
  const hhmm = toHHMM(value);
  return hhmm && hhmm !== "00:00" ? hhmm : null;
}

function noraDepartmentLabel(
  department?:
    | "kitchen"
    | "dining_room"
    | "bar"
    | "hosting"
    | "unassigned"
    | null,
) {
  if (department === "kitchen") return "cucina";
  if (department === "dining_room") return "sala";
  if (department === "bar") return "bar";
  if (department === "hosting") return "accoglienza";
  if (department === "unassigned") return "senza reparto";
  return "";
}


function coverageLabel(
  coverage?: "full_block" | "opening" | "peak" | "closing",
) {
  if (coverage === "opening") return "apertura";
  if (coverage === "peak") return "picco";
  if (coverage === "closing") return "chiusura";
  return "fascia principale";
}

function shiftPriorityLabel(priority: number) {
  return priority === 1 ? "Turno 2" : "Turno 1";
}

function absenceKindLabel(kind: unknown) {
  const value = String(kind ?? "").trim().toLowerCase();
  if (value === "sick") return "Malattia";
  if (value === "vacation") return "Ferie";
  if (value === "training") return "Formazione";
  if (value === "rest") return "Riposo";
  return "Assente";
}

function filterOperationalBlockers(blockers: string[]) {
  return blockers.filter(
    (line) =>
      !line.startsWith("Fonte: flow attivo Nora strutturale.") &&
      !line.startsWith(
        "Flow Nora presente ma non risolto completamente sul planner:",
      ),
  );
}

function classifyNoraPlannerBlockers(blockers: string[]) {
  const hardBlockers = filterOperationalBlockers(blockers).filter((line) =>
    /^mancano\b/i.test(line),
  );
  const warnings = filterOperationalBlockers(blockers).filter(
    (line) => !hardBlockers.includes(line),
  );

  return { hardBlockers, warnings };
}

function isNoraEntryDirectlyApplicable(entry: {
  confidence: "strong" | "medium";
  sourceDetail?:
    | "preserved_assignment"
    | "matched_available_staff"
    | "role_area_inferred";
}) {
  return (
    entry.confidence === "strong" ||
    entry.sourceDetail === "preserved_assignment"
  );
}

function buildNoraPreviewLineKey(line: {
  staffId: string;
  priority: number;
  startTime: string;
  endTime: string;
}) {
  return `${line.staffId}:${line.priority}:${line.startTime}:${line.endTime}`;
}

type NoraManualLineDecision = "apply" | "exclude";

function sourceDetailLabel(
  sourceDetail?:
    | "preserved_assignment"
    | "matched_available_staff"
    | "role_area_inferred",
) {
  if (sourceDetail === "preserved_assignment") return "gia coerente nel piano";
  if (sourceDetail === "role_area_inferred") return "area gia coerente";
  return "persona coerente disponibile";
}

function formatShiftCompact(
  start?: string | null,
  end?: string | null,
  role?: string | null,
) {
  const startTime = toHHMM(start ?? "00:00");
  const endTime = toHHMM(end ?? "00:00");
  const hasWindow = minutesBetween(startTime, endTime) > 0;
  const roleLabel = String(role ?? "").trim();
  if (!hasWindow) return roleLabel || "Da impostare";
  return `${startTime}-${endTime}${roleLabel ? ` · ${roleLabel}` : ""}`;
}

function hashStr(input: string) {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h = (h ^ input.charCodeAt(i)) * 16777619;
  }
  return h >>> 0;
}

function deptAccentClasses(seed: string) {
  const h = hashStr(seed || "default");

  const accents = [
    {
      shell: "border-cyan-400/28 bg-cyan-500/[0.075] ring-cyan-400/16",
      header: "border-cyan-400/20 bg-cyan-500/12",
      title: "text-cyan-50",
      chip: "border-cyan-300/25 bg-cyan-400/12 text-cyan-50",
      soft: "border-cyan-300/20 bg-cyan-500/10 text-cyan-50",
      bar: "bg-cyan-300",
      row: "hover:bg-cyan-500/[0.045]",
      selected: "bg-cyan-500/[0.09]",
      glow: "shadow-[0_18px_70px_rgba(34,211,238,0.08)]",
    },
    {
      shell: "border-emerald-400/26 bg-emerald-500/[0.07] ring-emerald-400/15",
      header: "border-emerald-400/20 bg-emerald-500/11",
      title: "text-emerald-50",
      chip: "border-emerald-300/24 bg-emerald-400/12 text-emerald-50",
      soft: "border-emerald-300/20 bg-emerald-500/10 text-emerald-50",
      bar: "bg-emerald-300",
      row: "hover:bg-emerald-500/[0.045]",
      selected: "bg-emerald-500/[0.09]",
      glow: "shadow-[0_18px_70px_rgba(16,185,129,0.08)]",
    },
    {
      shell: "border-amber-400/28 bg-amber-500/[0.075] ring-amber-400/16",
      header: "border-amber-400/20 bg-amber-500/12",
      title: "text-amber-50",
      chip: "border-amber-300/25 bg-amber-400/12 text-amber-50",
      soft: "border-amber-300/20 bg-amber-500/10 text-amber-50",
      bar: "bg-amber-300",
      row: "hover:bg-amber-500/[0.045]",
      selected: "bg-amber-500/[0.09]",
      glow: "shadow-[0_18px_70px_rgba(245,158,11,0.08)]",
    },
    {
      shell: "border-fuchsia-400/28 bg-fuchsia-500/[0.075] ring-fuchsia-400/16",
      header: "border-fuchsia-400/20 bg-fuchsia-500/12",
      title: "text-fuchsia-50",
      chip: "border-fuchsia-300/25 bg-fuchsia-400/12 text-fuchsia-50",
      soft: "border-fuchsia-300/20 bg-fuchsia-500/10 text-fuchsia-50",
      bar: "bg-fuchsia-300",
      row: "hover:bg-fuchsia-500/[0.045]",
      selected: "bg-fuchsia-500/[0.09]",
      glow: "shadow-[0_18px_70px_rgba(217,70,239,0.08)]",
    },
    {
      shell: "border-violet-400/24 bg-violet-500/[0.06] ring-violet-400/14",
      header: "border-violet-400/18 bg-violet-500/10",
      title: "text-violet-50",
      chip: "border-violet-300/22 bg-violet-400/10 text-violet-50",
      soft: "border-violet-300/18 bg-violet-500/10 text-violet-50",
      bar: "bg-violet-300",
      row: "hover:bg-violet-500/[0.045]",
      selected: "bg-violet-500/[0.09]",
      glow: "shadow-[0_18px_70px_rgba(139,92,246,0.07)]",
    },
    {
      shell: "border-sky-400/26 bg-sky-500/[0.07] ring-sky-400/15",
      header: "border-sky-400/20 bg-sky-500/11",
      title: "text-sky-50",
      chip: "border-sky-300/24 bg-sky-400/12 text-sky-50",
      soft: "border-sky-300/20 bg-sky-500/10 text-sky-50",
      bar: "bg-sky-300",
      row: "hover:bg-sky-500/[0.045]",
      selected: "bg-sky-500/[0.09]",
      glow: "shadow-[0_18px_70px_rgba(14,165,233,0.08)]",
    },
    {
      shell: "border-rose-400/24 bg-rose-500/[0.06] ring-rose-400/14",
      header: "border-rose-400/18 bg-rose-500/10",
      title: "text-rose-50",
      chip: "border-rose-300/22 bg-rose-400/10 text-rose-50",
      soft: "border-rose-300/18 bg-rose-500/10 text-rose-50",
      bar: "bg-rose-300",
      row: "hover:bg-rose-500/[0.045]",
      selected: "bg-rose-500/[0.09]",
      glow: "shadow-[0_18px_70px_rgba(244,63,94,0.07)]",
    },
  ];

  return accents[h % accents.length];
}

export default function StaffDayPlannerPage() {
  const params = useParams();
  const router = useRouter();
  const sp = useSearchParams();

  const dateStr = String((params as any)?.date ?? "");
  const urlPresetId = sp.get("preset");
  const noraFocus = sp.get("noraFocus") === "review";
  const noraFocusDeptParam = String(sp.get("noraDeptId") || "").trim() || null;

  // Multi-tenant puro: restaurant_id dallo store

  const restaurantId = useRestaurantStore(
    (s: any) =>
      s.restaurantId ??
      s.restaurant_id ??
      s.currentRestaurantId ??
      s.restaurant?.id,
  ) as string | null | undefined;

  const timeOptions = useMemo(() => buildHalfHourOptions(), []);

  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const [deptCol, setDeptCol] = useState<string>("name");
  const [staffNameCol, setStaffNameCol] = useState<string>("display_name");

  const [depts, setDepts] = useState<Dept[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [areas, setAreas] = useState<Area[]>([]);
  const [staff, setStaff] = useState<Staff[]>([]);
  const [dayPresets, setDayPresets] = useState<DayPreset[]>([]);

  const [shiftId, setShiftId] = useState<string | null>(null);
  const [assignments, setAssignments] = useState<AssignmentRow[]>([]);
  const [absences, setAbsences] = useState<AnyRow[]>([]);
  const [checkins, setCheckins] = useState<AnyRow[]>([]);
  const [expectedPax, setExpectedPax] = useState<number>(0);

  const [templateDate, setTemplateDate] = useState<string>("");
  const [safeApply, setSafeApply] = useState<boolean>(true); // non sovrascrivere
  const [simpleMode, setSimpleMode] = useState<boolean>(true);
  const [attendanceMode, setAttendanceMode] = useState<boolean>(false);
  const [advancedOpen, setAdvancedOpen] = useState<Set<string>>(new Set());
const [plannerSelection, setPlannerSelection] = useState<PlannerSelection>(null);
const [openNoraPreview, setOpenNoraPreview] = useState<Record<string, boolean>>(
  {},
);
  const [noraManualOverrides, setNoraManualOverrides] = useState<
    Map<string, NoraManualLineDecision>
  >(
    new Map(),
  );
  const [pendingNoraApply, setPendingNoraApply] = useState<NoraApplyPreview | null>(
    null,
  );
  const [backendNoraDraft, setBackendNoraDraft] = useState<NoraBackendDraft>(null);
  const noraFocusTraceSentRef = useRef<string | null>(null);

  // “salvataggio” feedback soft
  const [savePulse, setSavePulse] = useState<
    "idle" | "saving" | "saved" | "error"
  >("idle");
  const savePulseTimer = useRef<number | null>(null);
  function pulse(state: typeof savePulse) {
    setSavePulse(state);
    if (savePulseTimer.current) window.clearTimeout(savePulseTimer.current);
    savePulseTimer.current = window.setTimeout(
      () => setSavePulse("idle"),
      state === "saving" ? 1200 : 2200,
    );
  }

  const byDept = useMemo(() => new Map(depts.map((d) => [d.id, d])), [depts]);
  const byRole = useMemo(() => new Map(roles.map((r) => [r.id, r])), [roles]);

  const traceNoraPlannerReview = useCallback(async (args: {
    event: "preview_opened" | "line_promoted" | "line_excluded" | "apply_executed";
    preview: NoraApplyPreview;
  }) => {
    if (!restaurantId || !isISODate(dateStr)) return;

    try {
      await fetch("/api/assistant_v7/staff_planning_day_draft_trace", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          restaurantId,
          serviceDate: dateStr,
          deptId: args.preview.deptId,
          event: args.event,
          willApplyCount: args.preview.willApplyCount,
          confirmCount: args.preview.confirmCount,
          excludedCount: args.preview.excludedCount,
          uncoveredCount: args.preview.uncoveredCount,
          skippedCount: args.preview.skippedCount,
          hardBlockers: args.preview.hardBlockers.length,
          warnings: args.preview.warnings.length,
        }),
      });
    } catch {
      // best effort: la review locale non deve fermarsi per la traccia
    }
  }, [dateStr, restaurantId]);

  const rolesByName = useMemo(() => {
    const m = new Map<string, Role>();
    for (const r of roles) m.set(r.name.trim().toLowerCase(), r);
    return m;
  }, [roles]);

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
    const ids = depts.map((d) => d.id);
    const hasNoDept = (staffByDept.get("NO_DEPT")?.length ?? 0) > 0;
    if (hasNoDept) ids.push("NO_DEPT");
    return ids;
  }, [depts, staffByDept]);

  const presetsByDept = useMemo(() => {
    const m = new Map<string, DayPreset[]>();
    for (const p of dayPresets) {
      const did = p.dept_id ? String(p.dept_id) : "";
      if (!did) continue;
      if (!m.has(did)) m.set(did, []);
      m.get(did)!.push(p);
    }
    for (const [k, list] of m.entries()) {
      list.sort((a, b) => a.name.localeCompare(b.name));
      m.set(k, list);
    }
    return m;
  }, [dayPresets]);

  const absencesByStaff = useMemo(() => {
    const m = new Map<string, AnyRow>();
    for (const r of absences) {
      const sid = String((r as any).staff_id ?? "");
      if (!sid) continue;
      m.set(sid, r);
    }
    return m;
  }, [absences]);

  const presentByStaff = useMemo(() => {
    const s = new Set<string>();
    for (const r of checkins) {
      const sid = String((r as any).staff_id ?? "");
      if (sid) s.add(sid);
    }
    return s;
  }, [checkins]);

  const assignmentsByStaff = useMemo(() => {
    const m = new Map<string, AssignmentRow[]>();
    for (const a of assignments) {
      if (!m.has(a.staff_id)) m.set(a.staff_id, []);
      m.get(a.staff_id)!.push(a);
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

  const findAssignment = React.useCallback((
    staffId: string,
    priority: number,
  ): AssignmentRow | undefined => {
    const list = assignmentsByStaff.get(staffId) ?? [];
    return list.find((x) => x.priority === priority);
  }, [assignmentsByStaff]);

  const roleNameFromStaffBase = React.useCallback((p: Staff): string => {
    const rid = p.role_id ? String(p.role_id) : "";
    if (rid) return byRole.get(rid)?.name ?? "Staff";
    return "Staff";
  }, [byRole]);

  function normalizeRoleName(roleText: unknown, fallback: string) {
    const s = String(roleText ?? "").trim();
    return s ? s : fallback;
  }

  async function getOrCreateShiftId(day: string, rid: string): Promise<string> {
    // race-safe: upsert su unique (restaurant_id, service_date)
    const up = await sb
      .from("service_shifts")
      .upsert([{ restaurant_id: rid, service_date: day, expected_pax: 0 }], {
        onConflict: "restaurant_id,service_date",
      })
      .select("id, expected_pax")
      .single();

    if (up.error) throw up.error;

    setExpectedPax(Number(up.data?.expected_pax ?? 0) || 0);
    return String(up.data.id);
  }

  async function loadAll(opts?: { quiet?: boolean }) {
    if (!restaurantId) {
      setErr("Seleziona prima un ristorante.");
      setLoading(false);
      return;
    }
    if (!isISODate(dateStr)) {
      setErr("Data non valida.");
      setLoading(false);
      return;
    }

    if (!opts?.quiet) setLoading(true);
    setErr(null);

    try {
      const dcol = "name";
      const sncol = "full_name";

      setDeptCol(dcol);
      setStaffNameCol(sncol);

      const [deptRes, roleRes, areaRes, staffRes, presetRes] =
        await Promise.all([
          sb
            .from("ops_departments")
            .select("*")
            .eq("restaurant_id", restaurantId)
            .order(dcol, { ascending: true }),
          sb
            .from("ops_roles")
            .select("id,name,department_id")
            .eq("restaurant_id", restaurantId)
            .order("name", { ascending: true }),
          sb
            .from("restaurant_areas")
            .select("id,name")
            .eq("restaurant_id", restaurantId)
            .order("name", { ascending: true }),
          sb
            .from("staff_people")
            .select("*")
            .eq("restaurant_id", restaurantId)
            .order(sncol, { ascending: true }),
          sb
            .from("staff_day_presets")
            .select("*")
            .eq("restaurant_id", restaurantId)
            .order("name", { ascending: true }),
        ]);

      if (deptRes.error) throw deptRes.error;
      if (roleRes.error) throw roleRes.error;
      if (areaRes.error) throw areaRes.error;
      if (staffRes.error) throw staffRes.error;
      if (presetRes.error && presetRes.status !== 406) throw presetRes.error;

      const deptRows = (deptRes.data ?? []) as AnyRow[];
      setDepts(
        deptRows.map((r) => ({
          id: String((r as any).id),
          name: String((r as any)[dcol] ?? "Reparto"),
        })),
      );

      const roleRows = (roleRes.data ?? []) as AnyRow[];
      setRoles(
        roleRows.map((r) => ({
          id: String((r as any).id),
          name: String((r as any).name ?? "Ruolo"),
          department_id: ((r as any).department_id as any) ?? null,
        })),
      );

      const areaRows = (areaRes.data ?? []) as AnyRow[];
      setAreas(
        areaRows.map((a) => ({
          id: String((a as any).id),
          name: String((a as any).name ?? ""),
        })),
      );

      const staffRows = (staffRes.data ?? []) as AnyRow[];
      setStaff(
        staffRows
          .filter((r) => (r as any).is_active !== false)
          .map((r) => ({
            id: String((r as any).id),
            display_name: String((r as any)[sncol] ?? "Senza nome"),
            department_id: ((r as any).department_id as any) ?? null,
            role_id: ((r as any).role_id as any) ?? null,
            is_active: ((r as any).is_active as any) ?? true,
          })),
      );

      const presetRows = (presetRes.data ?? []) as AnyRow[];
      setDayPresets(
        presetRows.map((p) => ({
          id: String((p as any).id),
          restaurant_id: String((p as any).restaurant_id),
          dept_id: (p as any).dept_id ? String((p as any).dept_id) : null,
          name: String((p as any).name ?? "Preset"),
          default_start: (p as any).default_start ?? null,
          default_end: (p as any).default_end ?? null,
          default_area_id: (p as any).default_area_id
            ? String((p as any).default_area_id)
            : null,
        })),
      );
const sid = await getOrCreateShiftId(dateStr, restaurantId);
setShiftId(sid);

const [assRes, absRes, chkRes] = await Promise.all([
  sb
    .from("service_shift_assignments")
    .select("*")
    .eq("restaurant_id", restaurantId)
    .eq("shift_id", sid),
  sb
    .from("staff_absences")
    .select("*")
    .eq("restaurant_id", restaurantId)
    .lte("date_from", dateStr)
    .gte("date_to", dateStr),
  fetch(
    `/api/staff/checkins/day?${new URLSearchParams({
      restaurantId,
      shiftId: sid,
      serviceDate: dateStr,
    }).toString()}`,
    {
      cache: "no-store",
      headers: {
        "x-tenant-id": restaurantId,
      },
    },
  ),
]);

let checkinsData: AnyRow[] = [];

if (chkRes.ok) {
  const payload = (await chkRes.json().catch(() => null)) as
    | {
        ok?: boolean;
        checkins?: AnyRow[];
      }
    | null;

  checkinsData = payload?.ok && Array.isArray(payload.checkins)
    ? payload.checkins
    : [];
}

setAssignments(
  assRes.error ? [] : ((assRes.data ?? []) as AssignmentRow[]),
);
setAbsences(absRes.error ? [] : ((absRes.data ?? []) as AnyRow[]));
setCheckins(checkinsData);
    } catch (e: any) {
      if (process.env.NODE_ENV !== "production") console.error(e);
      setErr("Qualcosa non ha caricato. Riprova con Refresh.");
    } finally {
      if (!opts?.quiet) setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restaurantId, dateStr]);

  useEffect(() => {
    let cancelled = false;

    async function loadBackendNoraDraft() {
      if (!restaurantId || !isISODate(dateStr)) {
        if (!cancelled) setBackendNoraDraft(null);
        return;
      }

      try {
        const qs = new URLSearchParams({
          restaurantId,
          date: dateStr,
        });
        const res = await fetch(
          `/api/assistant_v7/staff_planning_day_draft?${qs.toString()}`,
          { cache: "no-store" },
        );
        if (!res.ok) {
          if (!cancelled) setBackendNoraDraft(null);
          return;
        }

        const data = (await res.json()) as {
          ok?: boolean;
          draft?: NoraBackendDraft;
        };

        if (!cancelled) {
          setBackendNoraDraft(data?.ok ? data.draft ?? null : null);
        }
      } catch {
        if (!cancelled) setBackendNoraDraft(null);
      }
    }

    void loadBackendNoraDraft();
    return () => {
      cancelled = true;
    };
  }, [restaurantId, dateStr]);

  // refresh quiet: evita flicker
  const refreshTimer = useRef<number | null>(null);
  function scheduleQuietRefresh() {
    if (refreshTimer.current) window.clearTimeout(refreshTimer.current);
    refreshTimer.current = window.setTimeout(
      () => loadAll({ quiet: true }),
      650,
    );
  }

 async function toggleStaffPresence(staffId: string, makePresent: boolean) {
  if (!restaurantId || !shiftId || !isISODate(dateStr)) return;

  const key = `presence:${staffId}`;
  setBusyKey(key);
  setErr(null);
  pulse("saving");

  const previousCheckins = checkins;

  const optimisticPayload: AnyRow = {
    restaurant_id: restaurantId,
    shift_id: shiftId,
    staff_id: staffId,
    service_date: dateStr,
    status: "present",
    check_in_at: new Date().toISOString(),
    check_out_at: null,
  };

  if (makePresent) {
    setCheckins((prev) => {
      const next = prev.filter(
        (row) => String((row as AnyRow).staff_id ?? "") !== staffId,
      );
      return [...next, optimisticPayload];
    });
  } else {
    setCheckins((prev) =>
      prev.filter((row) => String((row as AnyRow).staff_id ?? "") !== staffId),
    );
  }

  try {
    const res = await fetch("/api/staff/checkins/toggle", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-tenant-id": restaurantId,
      },
      body: JSON.stringify({
        restaurantId,
        shiftId,
        staffId,
        serviceDate: dateStr,
        makePresent,
      }),
    });

    const data = (await res.json().catch(() => null)) as
      | {
          ok?: boolean;
          reason?: string;
          checkin?: AnyRow;
          deleted?: AnyRow[];
        }
      | null;

    if (!res.ok || !data?.ok) {
      throw new Error(data?.reason || "toggle_failed");
    }

    if (makePresent && data.checkin) {
      setCheckins((prev) => {
        const next = prev.filter(
          (row) => String((row as AnyRow).staff_id ?? "") !== staffId,
        );
        return [...next, data.checkin as AnyRow];
      });
    }

    pulse("saved");
    scheduleQuietRefresh();
  } catch (e: unknown) {
    if (process.env.NODE_ENV !== "production") console.error(e);
    setCheckins(previousCheckins);
    setErr("Non sono riuscito ad aggiornare la presenza. Riprova.");
    pulse("error");
    scheduleQuietRefresh();
  } finally {
    setBusyKey(null);
  }
}

  // ===== CRUD Turni (auto-save) =====
  async function upsertAssignment(
    staffId: string,
    priority: number,
    patch: Partial<
      Pick<
        AssignmentRow,
        "role" | "area_id" | "start_time" | "end_time" | "notes"
      >
    >,
  ) {
    if (!restaurantId || !shiftId) return;

    const key = `${staffId}:${priority}`;
    setBusyKey(key);
    setErr(null);
    pulse("saving");

    try {
      const existing = findAssignment(staffId, priority);
      const staffRow = staff.find((s) => s.id === staffId);
      const baseRole = staffRow ? roleNameFromStaffBase(staffRow) : "Staff";
      const nextRole = normalizeRoleName(
        patch.role ?? existing?.role,
        baseRole,
      );

      const payload: Record<string, unknown> = {
        restaurant_id: restaurantId,
        shift_id: shiftId,
        staff_id: staffId,
        priority,
        role: nextRole,
        area_id: patch.area_id ?? existing?.area_id ?? null,
        start_time: toHHMM(patch.start_time ?? existing?.start_time ?? "00:00"),
        end_time: toHHMM(patch.end_time ?? existing?.end_time ?? "00:00"),
        notes: patch.notes ?? existing?.notes ?? null,
      };

      // UI ottimistico
      if (existing?.id) {
        setAssignments((prev) =>
          prev.map((x) =>
            x.id === existing.id
              ? ({
                  ...x,
                  ...(payload as any),
                  id: existing.id,
                } as AssignmentRow)
              : x,
          ),
        );
        const { error } = await sb
          .from("service_shift_assignments")
          .update(payload)
          .eq("id", existing.id);
        if (error) throw error;
      } else {
        const ins = await sb
          .from("service_shift_assignments")
          .insert([payload])
          .select("*")
          .maybeSingle();
        if (ins.error) throw ins.error;
        if (ins.data?.id)
          setAssignments((prev) => [...prev, ins.data as AssignmentRow]);
        else scheduleQuietRefresh();
      }

      pulse("saved");
    } catch (e: any) {
      if (process.env.NODE_ENV !== "production") console.error(e);
      setErr("Non sono riuscito a salvare. Riprova.");
      pulse("error");
      scheduleQuietRefresh();
    } finally {
      setBusyKey(null);
    }
  }

  async function deleteAssignment(assignmentId: string) {
    if (!assignmentId) return;
    setBusyKey(`del:${assignmentId}`);
    setErr(null);
    pulse("saving");

    // UI subito
    setAssignments((prev) => prev.filter((x) => x.id !== assignmentId));

    try {
      const { error } = await sb
        .from("service_shift_assignments")
        .delete()
        .eq("id", assignmentId);
      if (error) throw error;
      pulse("saved");
    } catch (e: any) {
      if (process.env.NODE_ENV !== "production") console.error(e);
      setErr("Non sono riuscito a rimuovere. Riprova.");
      pulse("error");
      scheduleQuietRefresh();
    } finally {
      setBusyKey(null);
    }
  }

  async function setStaffAbsence(
    staffId: string,
    kind: "other" | "sick" | "vacation",
    opts?: { clearAssignments?: boolean },
  ) {
    if (!restaurantId || !isISODate(dateStr)) return;

    const existing = absencesByStaff.get(staffId);
    const label = absenceKindLabel(kind);
    setBusyKey(`absence:${staffId}`);
    setErr(null);
    pulse("saving");

    try {
      const payload: Record<string, unknown> = {
        restaurant_id: restaurantId,
        staff_id: staffId,
        date_from: dateStr,
        date_to: dateStr,
        kind,
        note: label,
      };

      if (existing?.id) {
        setAbsences((prev) =>
          prev.map((row) =>
            String((row as AnyRow).id ?? "") === String(existing.id)
              ? { ...row, ...payload }
              : row,
          ),
        );
        const { error } = await sb
          .from("staff_absences")
          .update(payload)
          .eq("id", existing.id);
        if (error) throw error;
      } else {
        const ins = await sb
          .from("staff_absences")
          .insert([payload])
          .select("*")
          .maybeSingle();
        if (ins.error) throw ins.error;
        if (ins.data?.id) setAbsences((prev) => [...prev, ins.data as AnyRow]);
        else scheduleQuietRefresh();
      }

      const clearAssignments = opts?.clearAssignments !== false;
      const staffAssignments = clearAssignments
        ? (assignmentsByStaff.get(staffId) ?? [])
        : [];
      if (staffAssignments.length) {
        setAssignments((prev) => prev.filter((row) => row.staff_id !== staffId));
        const deleteResults = await Promise.all(
          staffAssignments.map((row) =>
            sb.from("service_shift_assignments").delete().eq("id", row.id),
          ),
        );
        const deleteError = deleteResults.find((result) => result?.error)?.error;
        if (deleteError) throw deleteError;
      }

      pulse("saved");
    } catch (e: any) {
      if (process.env.NODE_ENV !== "production") console.error(e);
      setErr("Non sono riuscito a segnare l'assenza. Riprova.");
      pulse("error");
      scheduleQuietRefresh();
    } finally {
      setBusyKey(null);
    }
  }

  async function clearStaffAbsence(staffId: string) {
    const existing = absencesByStaff.get(staffId);
    if (!existing?.id) return;

    setBusyKey(`absence:${staffId}`);
    setErr(null);
    pulse("saving");
    setAbsences((prev) =>
      prev.filter((row) => String((row as AnyRow).id ?? "") !== String(existing.id)),
    );

    try {
      const { error } = await sb.from("staff_absences").delete().eq("id", existing.id);
      if (error) throw error;
      pulse("saved");
    } catch (e: any) {
      if (process.env.NODE_ENV !== "production") console.error(e);
      setErr("Non sono riuscito a togliere l'assenza. Riprova.");
      pulse("error");
      scheduleQuietRefresh();
    } finally {
      setBusyKey(null);
    }
  }

  const ensureShiftDefaultsForStaff = React.useCallback((st: Staff, preset?: DayPreset) => {
    const baseRole = roleNameFromStaffBase(st);
    const start_time = preset?.default_start
      ? toHHMM(preset.default_start)
      : "00:00";
    const end_time = preset?.default_end ? toHHMM(preset.default_end) : "00:00";
    const area_id = preset?.default_area_id ?? null;
    return { baseRole, start_time, end_time, area_id };
  }, [roleNameFromStaffBase]);

  async function addShift(staffId: string, priority: number, deptId?: string) {
    const st = staff.find((s) => s.id === staffId);
    if (!st) return;

    const deptPresets = deptId ? (presetsByDept.get(deptId) ?? []) : [];
    const preset = deptPresets[0];
    const def = ensureShiftDefaultsForStaff(st, preset);

    await upsertAssignment(staffId, priority, {
      role: def.baseRole,
      start_time: def.start_time,
      end_time: def.end_time,
      area_id: def.area_id,
    });
  }

  async function copyFromDay(templateDay: string) {
    if (!restaurantId || !shiftId) return;
    if (!isISODate(templateDay)) {
      setErr("Inserisci una data valida.");
      return;
    }

    setErr(null);
    setBusyKey("copy");

    try {
      const srcShift = await getOrCreateShiftId(templateDay, restaurantId);

      const src = await sb
        .from("service_shift_assignments")
        .select("*")
        .eq("restaurant_id", restaurantId)
        .eq("shift_id", srcShift);

      if (src.error) throw src.error;

      const rows: AssignmentRow[] = (src.data ?? []) as AssignmentRow[];

      for (const r of rows) {
        const staff_id = String((r as any).staff_id);
        const priority = Number((r as any).priority ?? 0);

        const existing = findAssignment(staff_id, priority);
        if (safeApply && existing) continue;

        const st = staff.find((s) => s.id === staff_id);
        const baseRole = st ? roleNameFromStaffBase(st) : "Staff";

        await upsertAssignment(staff_id, priority, {
          role: normalizeRoleName((r as any).role, baseRole),
          area_id: ((r as any).area_id as any) ?? null,
          start_time: toHHMM((r as any).start_time ?? "00:00"),
          end_time: toHHMM((r as any).end_time ?? "00:00"),
          notes: ((r as any).notes as any) ?? null,
        });
      }
    } catch (e: any) {
      if (process.env.NODE_ENV !== "production") console.error(e);
      setErr("Non sono riuscito a copiare. Riprova.");
    } finally {
      setBusyKey(null);
      scheduleQuietRefresh();
    }
  }

  async function duplicateYesterday() {
    if (!isISODate(dateStr)) return;
    const y = isoAddDays(dateStr, -1);
    await copyFromDay(y);
  }

  async function applyPresetToDept(deptId: string, preset: DayPreset) {
    if (!restaurantId || !shiftId) return;

    setBusyKey(`preset:${deptId}:${preset.id}`);
    setErr(null);

    try {
      const people = staffByDept.get(deptId) ?? [];
      for (const st of people) {
        if (absencesByStaff.has(st.id)) continue;

        const a0 = findAssignment(st.id, 0);

        // qui sta la “magia”: se Non sovrascrivere è ON e c’è già turno, NON tocco
        if (safeApply && a0) continue;

        const baseRole = roleNameFromStaffBase(st);
        await upsertAssignment(st.id, 0, {
          role: baseRole,
          start_time: preset.default_start
            ? toHHMM(preset.default_start)
            : "00:00",
          end_time: preset.default_end ? toHHMM(preset.default_end) : "00:00",
          area_id: preset.default_area_id ?? null,
        });
      }
    } catch (e: any) {
      if (process.env.NODE_ENV !== "production") console.error(e);
      setErr("Non sono riuscito ad applicare il preset. Riprova.");
    } finally {
      setBusyKey(null);
      scheduleQuietRefresh();
    }
  }

  async function applyNoraAssistToDept(deptId: string) {
    if (!restaurantId || !shiftId) return;

    const assist = noraAssistByDept.get(deptId);
    const preview = buildNoraApplyPreview(deptId);
    if (!assist || !preview || preview.lines.length === 0) {
      setErr("Nora non vede ancora una bozza applicabile su questo reparto.");
      return;
    }
    const linesToApply = preview.lines.filter((line) => line.status === "apply");
    if (linesToApply.length === 0) {
      setErr("Nora vede solo proposte da confermare: niente scrittura automatica su questo reparto.");
      return;
    }

    setBusyKey(`nora:${deptId}`);
    setErr(null);

    try {
      const entriesByKey = new Map(
        assist.entries.map((entry) => [
          `${entry.staffId}:${entry.priority}:${entry.startTime}:${entry.endTime}`,
          entry,
        ]),
      );

      for (const line of linesToApply) {
        const originalEntry =
          entriesByKey.get(
            `${line.staffId}:${line.priority}:${line.startTime}:${line.endTime}`,
          ) || null;

        await upsertAssignment(line.staffId, line.priority === 1 ? 1 : 0, {
          role: line.role,
          start_time: line.startTime,
          end_time: line.endTime,
          area_id: originalEntry?.areaId ?? null,
          notes:
            line.source === "role_fallback"
              ? "Bozza Nora - fallback ruolo compatibile"
              : "Bozza Nora reparto-first applicata",
        });
      }
      void traceNoraPlannerReview({
        event: "apply_executed",
        preview,
      });
    } catch (e: any) {
      if (process.env.NODE_ENV !== "production") console.error(e);
      setErr("Non sono riuscito ad applicare la bozza Nora. Riprova.");
    } finally {
      setBusyKey(null);
      scheduleQuietRefresh();
    }
  }

  function setNoraLineDecision(
    line: {
      deptId: string;
      staffId: string;
      priority: number;
      startTime: string;
      endTime: string;
    },
    decision: NoraManualLineDecision | null,
  ) {
    const lineKey = buildNoraPreviewLineKey(line);
    setNoraManualOverrides((prev) => {
      const next = new Map(prev);
      if (!decision) next.delete(lineKey);
      else next.set(lineKey, decision);
      const nextPreview = buildNoraApplyPreview(line.deptId, next);
      setPendingNoraApply(nextPreview);
      if (nextPreview) {
        void traceNoraPlannerReview({
          event: decision === "exclude" ? "line_excluded" : "line_promoted",
          preview: nextPreview,
        });
      }
      return next;
    });
  }

  function toggleNoraConfirmLine(line: {
    deptId: string;
    staffId: string;
    priority: number;
    startTime: string;
    endTime: string;
  }) {
    setNoraLineDecision(line, "apply");
  }

  function toggleNoraApplyExclusion(line: {
    deptId: string;
    staffId: string;
    priority: number;
    startTime: string;
    endTime: string;
  }) {
    const lineKey = buildNoraPreviewLineKey(line);
    const currentDecision = noraManualOverrides.get(lineKey) || null;
    setNoraLineDecision(line, currentDecision === "exclude" ? null : "exclude");
  }

  // se arrivi da schedule con ?preset=... applico UNA VOLTA (solo su chi è vuoto, rispettando toggle)
  const appliedUrlPresetRef = useRef<string | null>(null);
  useEffect(() => {
    if (!urlPresetId) return;
    if (!dayPresets.length) return;
    if (appliedUrlPresetRef.current === urlPresetId) return;

    const p = dayPresets.find((x) => x.id === urlPresetId);
    if (!p || !p.dept_id) return;

    appliedUrlPresetRef.current = urlPresetId;
    applyPresetToDept(p.dept_id, p);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [urlPresetId, dayPresets.length]);

  // ===== KPI =====
  const kpi = useMemo(() => {
    let plannedMinutes = 0;
    let plannedSlots = 0;
    const staffInTurno = new Set<string>();

    for (const a of assignments) {
      const st = toHHMM(a.start_time ?? "00:00");
      const en = toHHMM(a.end_time ?? "00:00");
      const mins = minutesBetween(st, en);

      if (mins > 0) {
        plannedMinutes += mins;
        plannedSlots += 1;
        staffInTurno.add(a.staff_id);
      }
    }

    return {
      expectedPax,
      present: presentByStaff.size,
      staffInTurno: staffInTurno.size,
      plannedSlots,
      plannedHours: plannedMinutes / 60,
    };
  }, [assignments, presentByStaff, expectedPax]);

  const plannedActualInsight = useMemo<StaffPlannedActualInsight>(() => {
    const plannedStaff = new Set<string>();
    for (const assignment of assignments) {
      if (
        minutesBetween(
          toHHMM(assignment.start_time ?? "00:00"),
          toHHMM(assignment.end_time ?? "00:00"),
        ) > 0
      ) {
        plannedStaff.add(assignment.staff_id);
      }
    }

    const presentStaff = presentByStaff;
    let missingPlanned = 0;
    let plannedAbsent = 0;

    for (const staffId of plannedStaff) {
      if (presentStaff.has(staffId)) continue;
      if (absencesByStaff.has(staffId)) {
        plannedAbsent += 1;
      } else {
        missingPlanned += 1;
      }
    }

    let extraPresent = 0;
    for (const staffId of presentStaff) {
      if (!plannedStaff.has(staffId)) extraPresent += 1;
    }

    const allPresentOutsidePlan =
      presentStaff.size > 0 &&
      extraPresent === presentStaff.size &&
      plannedStaff.size === 0;

    const presentButPlanNotActive =
      presentStaff.size > 0 &&
      extraPresent === presentStaff.size &&
      plannedStaff.size > 0;

    const status: StaffPlannedActualInsight["status"] =
      missingPlanned >= 2
        ? "critical"
        : missingPlanned === 1 || extraPresent > 0 || plannedAbsent > 0
          ? "watch"
          : "aligned";

    const summary =
      allPresentOutsidePlan
        ? "Le presenze registrate oggi risultano tutte fuori piano."
        : presentButPlanNotActive
          ? "Le presenze registrate oggi non risultano agganciate a turni attivi."
          : status === "critical"
            ? `Piano sotto pressione: ${missingPlanned} persone previste non risultano presenti.`
            : status === "watch"
              ? [
                  missingPlanned > 0
                    ? `${missingPlanned} previste non presenti`
                    : "",
                  plannedAbsent > 0 ? `${plannedAbsent} previste ma assenti` : "",
                  extraPresent > 0 ? `${extraPresent} presenti fuori piano` : "",
                ]
                  .filter(Boolean)
                  .join(" · ") || "Serve una verifica operativa tra piano e presenza."
              : "Piano e presenza reale sono allineati sul servizio.";

    return {
      planned: plannedStaff.size,
      present: presentStaff.size,
      missingPlanned,
      extraPresent,
      plannedAbsent,
      status,
      summary,
    };
  }, [assignments, presentByStaff, absencesByStaff]);

  const noraAssistByDept = useMemo(() => {
    const result = new Map<string, NoraDeptAssist>();
    const globalTimedAssignments = assignments.filter(
      (assignment) =>
        minutesBetween(
          toHHMM(assignment.start_time ?? "00:00"),
          toHHMM(assignment.end_time ?? "00:00"),
        ) > 0,
    );
    const staffById = new Map(staff.map((person) => [person.id, person]));
    const staffByNormalizedName = new Map(
      staff.map((person) => [normalizePersonKey(person.display_name), person]),
    );

    for (const deptId of deptIds) {
      const deptName =
        deptId === "NO_DEPT"
          ? "Senza reparto"
          : (byDept.get(deptId)?.name ?? "Reparto");
      const people = staffByDept.get(deptId) ?? [];
      const preset = presetsByDept.get(deptId)?.[0];
      const targetTeamSize = suggestDeptHeadcount(deptName, expectedPax);
      const deptKind = inferDeptKind(deptName);
      const excludedDept = isServicePlanningExcludedDept(deptName);

      if (excludedDept) {
        result.set(deptId, {
          targetTeamSize: 0,
          alreadyAssigned: 0,
          movableAvailable: 0,
          needed: 0,
          sourceMode: "local_only",
          plannerReady: false,
          summary:
            `${deptName} non entra nella chiusura automatica del servizio: Nora lo lascia fuori dal piano operativo standard.`,
          previewSummary:
            "Nora non propone una bozza automatica su questo reparto per il servizio.",
          targetWindowLabel: "Non applicabile",
          targetRoleLabel: "Fuori piano servizio",
          blockers: [
            "Reparto non operativo per la chiusura servizio standard.",
          ],
          hardBlockers: ["Reparto non operativo per la chiusura servizio standard."],
          warnings: [],
          entries: [],
        });
        continue;
      }

      const assignedPeople = people.filter((person) => {
        const a0 = findAssignment(person.id, 0);
        const a1 = findAssignment(person.id, 1);
        const ok0 = a0
          ? minutesBetween(
              toHHMM(a0.start_time ?? "00:00"),
              toHHMM(a0.end_time ?? "00:00"),
            ) > 0
          : false;
        const ok1 = a1
          ? minutesBetween(
              toHHMM(a1.start_time ?? "00:00"),
              toHHMM(a1.end_time ?? "00:00"),
            ) > 0
          : false;
        return ok0 || ok1;
      });

      const movablePeople = people.filter(
        (person) =>
          !absencesByStaff.has(person.id) &&
          !assignedPeople.some((assigned) => assigned.id === person.id),
      );
      const fallbackPeople = (staffByDept.get("NO_DEPT") ?? []).filter(
        (person) =>
          deptId !== "NO_DEPT" &&
          !absencesByStaff.has(person.id) &&
          !assignedPeople.some((assigned) => assigned.id === person.id) &&
          !movablePeople.some((candidate) => candidate.id === person.id) &&
          roleFitsDept(roleNameFromStaffBase(person), deptName),
      );
      const deptAssignments = people.flatMap(
        (person) => assignmentsByStaff.get(person.id) ?? [],
      );
      const timedDeptAssignments = deptAssignments.filter(
        (assignment) =>
          minutesBetween(
            toHHMM(assignment.start_time ?? "00:00"),
            toHHMM(assignment.end_time ?? "00:00"),
          ) > 0,
      );
      const configuredDeptRoles = roles.filter(
        (role) => String(role.department_id ?? "") === deptId,
      );
      const deptRoleCounts = new Map<string, number>();
      const deptStartCounts = new Map<string, number>();
      const deptEndCounts = new Map<string, number>();
      const deptAreaCounts = new Map<string, number>();

      for (const assignment of timedDeptAssignments) {
        const role = normalizeRoleName(assignment.role, "").trim();
        const start = toHHMM(assignment.start_time ?? "00:00");
        const end = toHHMM(assignment.end_time ?? "00:00");
        const areaId = assignment.area_id ? String(assignment.area_id) : "";
        if (role) deptRoleCounts.set(role, (deptRoleCounts.get(role) ?? 0) + 1);
        if (start !== "00:00") {
          deptStartCounts.set(start, (deptStartCounts.get(start) ?? 0) + 1);
        }
        if (end !== "00:00") {
          deptEndCounts.set(end, (deptEndCounts.get(end) ?? 0) + 1);
        }
        if (areaId) deptAreaCounts.set(areaId, (deptAreaCounts.get(areaId) ?? 0) + 1);
      }

      const pickTopValue = (counts: Map<string, number>) =>
        [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0] ??
        null;

      const deptSuggestedRole =
        pickTopValue(deptRoleCounts) ??
        configuredDeptRoles[0]?.name ??
        null;
      const fallbackWindow = defaultDeptShiftWindow(deptName);
      const deptStart =
        nonZeroTimeOrNull(preset?.default_start) ??
        pickTopValue(deptStartCounts) ??
        nonZeroTimeOrNull(globalTimedAssignments[0]?.start_time) ??
        fallbackWindow.start;
      const deptEnd =
        nonZeroTimeOrNull(preset?.default_end) ??
        pickTopValue(deptEndCounts) ??
        nonZeroTimeOrNull(globalTimedAssignments[0]?.end_time) ??
        fallbackWindow.end;
      const deptAreaId =
        preset?.default_area_id ??
        pickTopValue(deptAreaCounts) ??
        null;

      const scoreCandidate = (person: Staff) => {
        const baseRole = roleNameFromStaffBase(person);
        let score = 0;
        if (presentByStaff.has(person.id)) score += 20;
        if (person.department_id === deptId) score += 15;
        if (
          deptSuggestedRole &&
          baseRole.trim().toLowerCase() === deptSuggestedRole.trim().toLowerCase()
        ) {
          score += 12;
        } else if (roleFitsDept(baseRole, deptName)) {
          score += 8;
        }
        if (configuredDeptRoles.some((role) => role.id === person.role_id)) score += 6;
        return score;
      };

      const candidatePool = [...movablePeople, ...fallbackPeople].sort((a, b) => {
        const scoreDelta = scoreCandidate(b) - scoreCandidate(a);
        if (scoreDelta !== 0) return scoreDelta;
        return a.display_name.localeCompare(b.display_name);
      });
      const backendMatches =
        backendNoraDraft &&
        backendNoraDraft.ready &&
        (backendNoraDraft.department === deptKind ||
          backendNoraDraft.department == null) &&
        backendNoraDraft.serviceDate === dateStr
          ? backendNoraDraft.entries
              .map((entry) => {
                const matched =
                  (entry.staffId ? staffById.get(entry.staffId) : null) ??
                  staffByNormalizedName.get(normalizePersonKey(entry.fullName));
                if (!matched) return null;
                const belongsToDept =
                  (entry.departmentId && entry.departmentId === deptId) ||
                  matched.department_id === deptId ||
                  (matched.department_id == null &&
                    deptId === "NO_DEPT") ||
                  (matched.department_id == null &&
                    roleFitsDept(entry.role, deptName));
                if (!belongsToDept) return null;
                if (absencesByStaff.has(matched.id)) return null;
                return {
                  staffId: matched.id,
                  fullName: matched.display_name,
                  role: entry.role,
                  priority: entry.priority === 1 ? 1 : 0,
                  blockLabel: entry.blockLabel,
                  coverage: entry.coverage,
                  startTime: toHHMM(entry.startTime),
                  endTime: toHHMM(entry.endTime),
                  areaId: entry.areaId ?? preset?.default_area_id ?? deptAreaId,
                  confidence:
                    entry.source === "existing_assignment"
                      ? ("strong" as const)
                      : ("medium" as const),
                  source:
                    matched.department_id === deptId
                      ? ("dept_staff" as const)
                      : ("role_fallback" as const),
                  sourceDetail: entry.sourceDetail,
                  reason:
                    entry.source === "existing_assignment"
                      ? "bozza strutturale Nora dal flow attivo"
                      : "bozza strutturale Nora risolta sul planner",
                };
              })
              .filter((item): item is NonNullable<typeof item> => !!item)
          : [];

      const needed = Math.max(0, targetTeamSize - assignedPeople.length);
      const localEntries = candidatePool.slice(0, needed).map((person) => {
        const def = ensureShiftDefaultsForStaff(person, preset);
        const baseRole = roleNameFromStaffBase(person);
        const useDeptRole =
          deptSuggestedRole &&
          (!baseRole || baseRole === "Staff" || !roleFitsDept(baseRole, deptName));
        const role = useDeptRole ? deptSuggestedRole : def.baseRole;
        const source =
          person.department_id === deptId
            ? ("dept_staff" as const)
            : ("role_fallback" as const);
        const confidence =
          source === "dept_staff" &&
          (roleFitsDept(baseRole, deptName) ||
            configuredDeptRoles.some((r) => r.id === person.role_id))
            ? ("strong" as const)
            : ("medium" as const);
        return {
          staffId: person.id,
          fullName: person.display_name,
          role,
          priority: 0,
          blockLabel: "fascia principale",
          coverage: "full_block" as const,
          startTime:
            def.start_time !== "00:00" ? def.start_time : deptStart,
          endTime: def.end_time !== "00:00" ? def.end_time : deptEnd,
          areaId: def.area_id ?? deptAreaId,
          confidence,
          source,
          sourceDetail:
            def.area_id ?? deptAreaId
              ? ("role_area_inferred" as const)
              : ("matched_available_staff" as const),
          reason:
            source === "dept_staff"
              ? confidence === "strong"
                ? "stessa squadra e ruolo coerente"
                : "stessa squadra con default reparto"
              : "fallback senza reparto ma ruolo compatibile",
        };
      });
      const entries =
        backendMatches.length > 0 ? backendMatches.slice(0, needed) : localEntries;
      const sourceMode =
        backendMatches.length > 0
          ? ("backend_first" as const)
          : backendNoraDraft?.ready && backendNoraDraft.department === deptKind
            ? ("local_fallback" as const)
            : ("local_only" as const);
      const strongCount = entries.filter((entry) => entry.confidence === "strong").length;
      const mediumCount = entries.length - strongCount;
      const blockers: string[] = [];
      if (needed > entries.length) {
        blockers.push(
          `Mancano ${needed - entries.length} persone coerenti per chiudere ${deptName}.`,
        );
      }
      if (!preset?.default_start || !preset?.default_end) {
        blockers.push("Orario inferito dal reparto corrente: verifica prima di applicare.");
      }
      if (!preset?.default_area_id && deptAreaId == null) {
        blockers.push("Nessuna area preset: la bozza scrive solo ruolo e orario.");
      }
      if (backendMatches.length > 0) {
        blockers.unshift("Fonte: flow attivo Nora strutturale.");
      } else if (backendNoraDraft?.ready && backendNoraDraft.department === deptKind) {
        blockers.unshift("Flow Nora presente ma non risolto completamente sul planner: fallback locale.");
      }
      const classifiedBlockers = classifyNoraPlannerBlockers(blockers);
      const plannerReady =
        backendMatches.length > 0 &&
        needed <= entries.length &&
        classifiedBlockers.hardBlockers.length === 0;

      result.set(deptId, {
        targetTeamSize,
        alreadyAssigned: assignedPeople.length,
        movableAvailable: candidatePool.length,
        needed,
        sourceMode,
        plannerReady,
        summary:
          needed > 0
            ? `Nora chiuderebbe ${deptName} a ${targetTeamSize} persone: ${assignedPeople.length} gia coperte, ${entries.length} applicabili ora e ${Math.max(0, needed - entries.length)} ancora da coprire.`
            : `${deptName} e gia in tenuta per la base Nora di ${targetTeamSize} persone.`,
        previewSummary:
          entries.length > 0
            ? `${strongCount} forti, ${mediumCount} fallback controllati · fascia ${deptStart}-${deptEnd}.`
            : `Nessuna bozza pronta: Nora non vede ancora persone coerenti da scrivere su ${deptName}.`,
        targetWindowLabel: `${deptStart}-${deptEnd}`,
        targetRoleLabel:
          targetTeamSize > 0
            ? `${targetTeamSize} ${targetTeamSize === 1 ? "persona" : "persone"} · ${deptSuggestedRole || "base reparto"}`
            : "Nessuna base proposta",
        blockers,
        hardBlockers: classifiedBlockers.hardBlockers,
        warnings: classifiedBlockers.warnings,
        entries,
      });
    }

    return result;
  }, [
    absencesByStaff,
    assignments,
    assignmentsByStaff,
    backendNoraDraft,
    byDept,
    deptIds,
    dateStr,
    expectedPax,
    ensureShiftDefaultsForStaff,
    findAssignment,
    presentByStaff,
    presetsByDept,
    roles,
    roleNameFromStaffBase,
    staff,
    staffByDept,
  ]);

  const buildNoraApplyPreview = useCallback((
    deptId: string,
    manualOverrides?: Map<string, NoraManualLineDecision>,
  ): NoraApplyPreview | null => {
    const assist = noraAssistByDept.get(deptId);
    if (!assist) return null;

    const deptName =
      deptId === "NO_DEPT"
        ? "Senza reparto"
        : (byDept.get(deptId)?.name ?? "Reparto");
    const activeOverrides = manualOverrides ?? noraManualOverrides;
    const lines = assist.entries.map((entry) => {
      const assignmentPriority = entry.priority === 1 ? 1 : 0;
      const existing = findAssignment(entry.staffId, assignmentPriority);
      const lineKey = buildNoraPreviewLineKey({
        staffId: entry.staffId,
        priority: assignmentPriority,
        startTime: entry.startTime,
        endTime: entry.endTime,
      });
      const manualDecision = activeOverrides.get(lineKey);
      const status =
        safeApply && existing
          ? ("skip_existing" as const)
          : manualDecision === "exclude"
            ? ("confirm" as const)
            : manualDecision === "apply"
              ? ("apply" as const)
              : isNoraEntryDirectlyApplicable(entry)
                ? ("apply" as const)
                : ("confirm" as const);
      return {
        staffId: entry.staffId,
        fullName: entry.fullName,
        role: entry.role,
        priority: assignmentPriority,
        blockLabel: entry.blockLabel,
        coverage: entry.coverage,
        startTime: entry.startTime,
        endTime: entry.endTime,
        source: entry.source,
        confidence: entry.confidence,
        sourceDetail: entry.sourceDetail,
        reason: entry.reason,
        status,
      };
    });
    const willApplyCount = lines.filter((line) => line.status === "apply").length;
    const confirmCount = lines.filter((line) => line.status === "confirm").length;
    const skippedCount = lines.filter((line) => line.status === "skip_existing").length;
    const excludedCount = lines.filter((line) => {
      const lineKey = buildNoraPreviewLineKey({
        staffId: line.staffId,
        priority: line.priority,
        startTime: line.startTime,
        endTime: line.endTime,
      });
      return activeOverrides.get(lineKey) === "exclude" && line.status === "confirm";
    }).length;
    const fallbackCount = lines.filter(
      (line) => line.source === "role_fallback" && line.status !== "skip_existing",
    ).length;
    const strongCount = lines.filter(
      (line) => line.confidence === "strong" && line.status === "apply",
    ).length;

    return {
      deptId,
      deptName,
      plannerReady: assist.plannerReady,
      willApplyCount,
      confirmCount,
      skippedCount,
      excludedCount,
      fallbackCount,
      strongCount,
      uncoveredCount: Math.max(0, assist.needed - assist.entries.length),
      hardBlockers: assist.hardBlockers,
      warnings:
        confirmCount > 0
          ? [
              ...assist.warnings,
              `${confirmCount} righe restano proposta Nora da confermare sul planner prima di scrivere.`,
            ]
          : assist.warnings,
      lines,
      blockers: assist.blockers,
    };
  }, [byDept, findAssignment, noraAssistByDept, noraManualOverrides, safeApply]);

  const noraFocusDeptIds = useMemo(() => {
    if (!noraFocus) return [];

    const prioritizedDeptId =
      noraFocusDeptParam && noraAssistByDept.get(noraFocusDeptParam)
        ? noraFocusDeptParam
        : null;

    const rankedDeptIds = deptIds
      .map((deptId) => ({
        deptId,
        assist: noraAssistByDept.get(deptId) || null,
      }))
      .filter(
        (
          item,
        ): item is {
          deptId: string;
          assist: NoraDeptAssist;
        } => !!item.assist,
      )
      .sort((a, b) => {
        const score = (assist: NoraDeptAssist) => {
          if (assist.sourceMode === "backend_first" && assist.plannerReady) return 0;
          if (assist.sourceMode === "backend_first") return 1;
          if (assist.sourceMode === "local_fallback") return 2;
          return 3;
        };
        return score(a.assist) - score(b.assist);
      })
      .slice(0, 2)
      .map((item) => item.deptId);

    if (!prioritizedDeptId) return rankedDeptIds;

    return [
      prioritizedDeptId,
      ...rankedDeptIds.filter((deptId) => deptId !== prioritizedDeptId),
    ].slice(0, 2);
  }, [deptIds, noraAssistByDept, noraFocus, noraFocusDeptParam]);
  const noraFocusDeptId = noraFocusDeptIds[0] || null;

  const noraTelemetry = useMemo(() => {
    const assists = deptIds
      .map((deptId) => ({
        deptId,
        assist: noraAssistByDept.get(deptId) || null,
      }))
      .filter(
        (
          item,
        ): item is {
          deptId: string;
          assist: NoraDeptAssist;
        } => !!item.assist,
      );

    const backendFirst = assists.filter(
      (item) => item.assist.sourceMode === "backend_first",
    ).length;
    const localFallback = assists.filter(
      (item) => item.assist.sourceMode === "local_fallback",
    ).length;
    const localOnly = assists.filter(
      (item) => item.assist.sourceMode === "local_only",
    ).length;
    const withBlockers = assists.filter((item) => {
      const blockerLines = filterOperationalBlockers(item.assist.blockers);
      return blockerLines.length > 0;
    }).length;
    const readyToApply = assists.filter((item) => item.assist.plannerReady).length;
    const focusAssist = noraFocusDeptId
      ? noraAssistByDept.get(noraFocusDeptId) || null
      : null;
    const backendFocusDepartmentLabel = noraDepartmentLabel(
      backendNoraDraft?.reviewDepartment || backendNoraDraft?.department || null,
    );
    const focusDeptName = noraFocusDeptId
      ? noraFocusDeptId === "NO_DEPT"
        ? "Senza reparto"
        : (byDept.get(noraFocusDeptId)?.name ?? "Reparto")
      : backendFocusDepartmentLabel;

    return {
      totalDepts: assists.length,
      backendFirst,
      localFallback,
      localOnly,
      withBlockers,
      readyToApply,
      focusDeptName,
      focusReviewReady: !!focusAssist?.plannerReady,
      focusReviewState: focusAssist
        ? focusAssist.plannerReady
          ? "Pronta da chiudere"
          : "Review attiva"
        : backendNoraDraft?.ready
          ? "Pronta da chiudere"
        : "",
      focusReviewEntries: focusAssist?.entries.length || 0,
      focusReviewMissing: focusAssist
        ? Math.max(0, focusAssist.needed - focusAssist.entries.length)
        : 0,
    };
  }, [backendNoraDraft, byDept, deptIds, noraAssistByDept, noraFocusDeptId]);

  const dayDeptCommandRows = useMemo(() => {
    return deptIds.map((deptId) => {
      const deptName =
        deptId === "NO_DEPT"
          ? "Senza reparto"
          : (byDept.get(deptId)?.name ?? "Reparto");
      const people = staffByDept.get(deptId) ?? [];
      const noraAssist = noraAssistByDept.get(deptId) ?? null;
      let presentCount = 0;
      let inTurnoCount = 0;
      let absentCount = 0;

      for (const person of people) {
        if (presentByStaff.has(person.id)) presentCount += 1;
        if (absencesByStaff.has(person.id)) {
          absentCount += 1;
          continue;
        }

        const a0 = findAssignment(person.id, 0);
        const a1 = findAssignment(person.id, 1);
        const ok0 = a0
          ? minutesBetween(toHHMM(a0.start_time ?? "00:00"), toHHMM(a0.end_time ?? "00:00")) > 0
          : false;
        const ok1 = a1
          ? minutesBetween(toHHMM(a1.start_time ?? "00:00"), toHHMM(a1.end_time ?? "00:00")) > 0
          : false;
        if (ok0 || ok1) inTurnoCount += 1;
      }

      const missingFromNora = noraAssist
        ? Math.max(0, noraAssist.needed - noraAssist.entries.length)
        : 0;
      const status: "ready" | "watch" | "open" =
        noraAssist?.plannerReady
          ? "ready"
          : missingFromNora > 0 || inTurnoCount === 0
            ? "open"
            : "watch";

      return {
        deptId,
        deptName,
        peopleCount: people.length,
        presentCount,
        inTurnoCount,
        absentCount,
        noraReady: !!noraAssist?.plannerReady,
        noraEntries: noraAssist?.entries.length ?? 0,
        missingFromNora,
        status,
      };
    });
  }, [
    absencesByStaff,
    byDept,
    deptIds,
    findAssignment,
    noraAssistByDept,
    presentByStaff,
    staffByDept,
  ]);

  useEffect(() => {
    if (!noraFocus || noraFocusDeptIds.length === 0) return;

    setOpenNoraPreview((prev) => {
      const next = { ...prev };
      let changed = false;
      for (const deptId of noraFocusDeptIds) {
        if (!next[deptId]) {
          next[deptId] = true;
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [noraFocus, noraFocusDeptIds]);

  useEffect(() => {
    if (!noraFocus || noraFocusDeptIds.length === 0) return;

    const focusDeptId = noraFocusDeptIds[0];
    if (!focusDeptId) return;

    const traceKey = `${dateStr}:${focusDeptId}`;
    if (noraFocusTraceSentRef.current === traceKey) return;

    const preview = buildNoraApplyPreview(focusDeptId);
    if (!preview) return;

    noraFocusTraceSentRef.current = traceKey;
    void traceNoraPlannerReview({
      event: "preview_opened",
      preview,
    });
  }, [
    dateStr,
    noraFocus,
    noraFocusDeptIds,
    noraAssistByDept,
    noraManualOverrides,
    safeApply,
    buildNoraApplyPreview,
    traceNoraPlannerReview,
  ]);

  const containerClass =
  "min-h-screen bg-[#050816] text-slate-50 selection:bg-cyan-400/30";
const cardClass =
  "rounded-[1.5rem] border border-white/10 bg-white/[0.045] shadow-[0_18px_80px_rgba(0,0,0,0.28)]";

  function gotoDay(iso: string) {
    router.push(`/admin/staff/day/${iso}`);
  }

  function toggleAdvanced(staffId: string, deptId?: string) {
  setAdvancedOpen((prev) => {
    const next = new Set(prev);
    if (next.has(staffId)) next.delete(staffId);
    else next.add(staffId);
    return next;
  });

  if (deptId) {
    setPlannerSelection((current) =>
      current?.staffId === staffId && current?.deptId === deptId
        ? null
        : { staffId, deptId },
    );
  }
}

  // route preset (pagina che hai già): /admin/staff/config
  function goPresets() {
    router.push("/admin/staff/config");
  }

  function SavePill() {
    const base =
      "inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs";
    if (savePulse === "saving") {
      return (
        <div className={cx(base, "border-white/10 bg-white/5 text-slate-200")}>
          <span className="h-2 w-2 rounded-full bg-amber-300 animate-pulse" />
          Salvataggio…
        </div>
      );
    }
    if (savePulse === "saved") {
      return (
        <div
          className={cx(
            base,
            "border-emerald-400/25 bg-emerald-500/10 text-emerald-100",
          )}
        >
          <span className="h-2 w-2 rounded-full bg-emerald-300" />
          Salvato
        </div>
      );
    }
    if (savePulse === "error") {
      return (
        <div
          className={cx(base, "border-red-500/25 bg-red-500/10 text-red-100")}
        >
          <span className="h-2 w-2 rounded-full bg-red-400" />
          Da riprovare
        </div>
      );
    }
    return (
      <div className={cx(base, "border-white/10 bg-white/5 text-slate-300")}>
        <span className="h-2 w-2 rounded-full bg-slate-500" />
        Auto-salvataggio attivo
      </div>
    );
  }

  return (
    <div className={containerClass}>
      <div className="mx-auto max-w-7xl px-4 py-5">
        {/* HEADER operativo */}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-2xl bg-white/10 border border-white/10 grid place-items-center">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <div className="text-lg font-semibold tracking-tight">
                STAFF · Day Planner
              </div>
              <div className="text-xs text-slate-300">
                {isISODate(dateStr) ? formatItDay(dateStr) : dateStr}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2">
            <SavePill />

            <button
              onClick={() => setSimpleMode((v) => !v)}
              className={cx(
                "rounded-xl border px-3 py-2 text-sm font-semibold inline-flex items-center gap-2",
                simpleMode
                  ? "border-emerald-400/30 bg-emerald-500/10 text-emerald-100 hover:bg-emerald-500/15"
                  : "border-white/10 bg-white/5 text-slate-200 hover:bg-white/10",
              )}
              title="Passa da vista semplice a vista completa"
              type="button"
            >
              {simpleMode ? "Strumenti" : "Vista semplice"}
            </button>

            <button
              onClick={() => gotoDay(isoAddDays(dateStr, -1))}
              className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm hover:bg-white/10 inline-flex items-center gap-2"
              title="Giorno precedente"
              disabled={!isISODate(dateStr)}
            >
              <ChevronLeft className="h-4 w-4" />
              Ieri
            </button>

            <button
              onClick={() => gotoDay(isoAddDays(dateStr, 1))}
              className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm hover:bg-white/10 inline-flex items-center gap-2"
              title="Giorno successivo"
              disabled={!isISODate(dateStr)}
            >
              Domani
              <ChevronRight className="h-4 w-4" />
            </button>

            {!simpleMode ? (
              <>
                <div className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2">
                  <SlidersHorizontal className="h-4 w-4 text-slate-300" />
                  <span className="text-xs text-slate-300">Non sovrascrivere</span>
                  <button
                    onClick={() => setSafeApply((v) => !v)}
                    className={cx(
                      "h-6 w-10 rounded-full border transition-all",
                      safeApply
                        ? "bg-emerald-500/20 border-emerald-400/30"
                        : "bg-white/5 border-white/10",
                    )}
                    title="Se attivo, preset e copia non sovrascrivono turni già presenti"
                    type="button"
                  >
                    <span
                      className={cx(
                        "block h-5 w-5 rounded-full bg-white/80 translate-x-0.5 transition-transform",
                        safeApply && "translate-x-4",
                      )}
                    />
                  </button>
                </div>

                {/* Copia da data */}
                <div className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2">
                  <Calendar className="h-4 w-4 text-slate-300" />
                  <span className="text-xs text-slate-300">Modello</span>
                  <input
                    value={templateDate}
                    onChange={(e) => setTemplateDate(e.target.value)}
                    placeholder="YYYY-MM-DD"
                    className="w-[120px] bg-transparent text-sm text-slate-50 placeholder:text-slate-500 outline-none"
                  />
                  <button
                    onClick={() => copyFromDay(templateDate)}
                    disabled={busyKey === "copy"}
                    className={cx(
                      "rounded-lg px-2.5 py-1.5 text-sm inline-flex items-center gap-2 border",
                      "border-emerald-400/30 bg-emerald-500/10 hover:bg-emerald-500/15",
                      busyKey === "copy" && "opacity-60 cursor-not-allowed",
                    )}
                    title="Copia i turni dalla data modello"
                    type="button"
                  >
                    <Copy className="h-4 w-4" /> Copia
                  </button>
                </div>

                <button
                  onClick={duplicateYesterday}
                  disabled={busyKey != null}
                  className={cx(
                    "rounded-xl border px-3 py-2 text-sm inline-flex items-center gap-2",
                    "border-violet-400/30 bg-violet-500/10 hover:bg-violet-500/15",
                    busyKey != null && "opacity-60 cursor-not-allowed",
                  )}
                  title="Duplica automaticamente i turni di ieri"
                  type="button"
                >
                  <Sparkles className="h-4 w-4" /> Duplica ieri
                </button>

                <button
                  onClick={() => loadAll()}
                  className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm hover:bg-white/10 inline-flex items-center gap-2"
                  type="button"
                >
                  <RefreshCw className="h-4 w-4" /> Refresh
                </button>
              </>
            ) : null}

            <div className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-2 py-2">
              <Link
                href="/admin/staff/schedule"
                className="rounded-lg px-2 py-1 text-sm text-slate-200 hover:bg-white/10"
              >
                Schedule
              </Link>
              <Link
                href="/admin/staff/hub"
                className="rounded-lg px-2 py-1 text-sm text-slate-200 hover:bg-white/10"
              >
                Hub
              </Link>
            </div>
          </div>
        </div>

        {simpleMode ? (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/10 bg-white/[0.035] px-3 py-2">
            <div className="text-sm font-semibold text-white">
              {attendanceMode ? "Fine servizio: spunta chi c'era davvero." : "Compila gli orari del giorno."}
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setAttendanceMode(false)}
                className={cx(
                  "rounded-xl border px-3 py-2 text-xs font-semibold transition",
                  !attendanceMode
                    ? "border-cyan-300/30 bg-cyan-500/12 text-cyan-50"
                    : "border-white/10 bg-white/5 text-slate-200 hover:bg-white/10",
                )}
              >
                Orari
              </button>
              <button
                type="button"
                onClick={() => setAttendanceMode(true)}
                className={cx(
                  "rounded-xl border px-3 py-2 text-xs font-semibold transition",
                  attendanceMode
                    ? "border-emerald-300/30 bg-emerald-500/12 text-emerald-50"
                    : "border-white/10 bg-white/5 text-slate-200 hover:bg-white/10",
                )}
              >
                Fine servizio
              </button>
            </div>
          </div>
        ) : null}

        {simpleMode && !attendanceMode && kpi.staffInTurno > 0 ? (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300/25 bg-amber-500/10 px-4 py-3">
            <div>
              <div className="text-sm font-semibold text-amber-50">
                A fine servizio trascrivi le presenze.
              </div>
              <div className="mt-1 text-xs text-amber-50/75">
                Hai {kpi.staffInTurno} persone in turno: poi spunti chi c'era e chi non e venuto.
              </div>
            </div>
            <button
              type="button"
              onClick={() => setAttendanceMode(true)}
              className="rounded-xl border border-amber-200/30 bg-amber-300/15 px-3 py-2 text-xs font-semibold text-amber-50 transition hover:bg-amber-300/20"
            >
              Trascrivi presenze
            </button>
          </div>
        ) : null}

        {/* KPI strip */}
        {!simpleMode ? (
        <div className="mt-4 grid grid-cols-1 md:grid-cols-4 gap-3">
          <div className={cx(cardClass, "p-4")}>
            <div className="text-xs text-slate-300 flex items-center gap-2">
              <Layers className="h-4 w-4 text-emerald-200" />
              Coperti / Pax
            </div>
            <div className="mt-1 text-xl font-semibold">{kpi.expectedPax}</div>
          </div>

          <div className={cx(cardClass, "p-4")}>
            <div className="text-xs text-slate-300 flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-200" />
              Presenti
            </div>
            <div className="mt-1 text-xl font-semibold">{kpi.present}</div>
          </div>

          <div className={cx(cardClass, "p-4")}>
            <div className="text-xs text-slate-300 flex items-center gap-2">
              <Users className="h-4 w-4 text-cyan-200" />
              Con turno attivo
            </div>
            <div className="mt-1 text-xl font-semibold">{kpi.staffInTurno}</div>
            <div className="text-xs text-slate-400">
              Persone con almeno una fascia oraria valida
            </div>
          </div>

          <div className={cx(cardClass, "p-4")}>
            <div className="text-xs text-slate-300 flex items-center gap-2">
              <Clock className="h-4 w-4 text-amber-200" />
              Turni totali
            </div>
            <div className="mt-1 text-xl font-semibold">{kpi.plannedSlots}</div>
            <div className="text-xs text-slate-400">
              {kpi.plannedHours.toFixed(1)}h pianificate
            </div>
          </div>
        </div>
        ) : null}

        {!simpleMode ? (
        <div className="mt-4 rounded-[1.5rem] border border-cyan-400/20 bg-cyan-500/[0.08] p-4 shadow-[0_18px_70px_rgba(34,211,238,0.08)]">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div className="min-w-0">
              <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-cyan-100/75">
                Nora · Regia del giorno
              </div>

              <div className="mt-2 text-base font-semibold text-white">
                {noraTelemetry.readyToApply > 0
                  ? `${noraTelemetry.readyToApply} reparti hanno una proposta pronta da chiudere.`
                  : noraTelemetry.withBlockers > 0
                    ? `${noraTelemetry.withBlockers} reparti hanno ancora punti da sistemare.`
                    : "Il piano del giorno è leggibile: controlla i reparti e chiudi solo dove serve."}
              </div>

              <div className="mt-2 max-w-3xl text-sm leading-6 text-cyan-50/78">
                Nora tiene insieme copertura, persone disponibili, proposte e nodi aperti.
                Nei reparti trovi solo i badge essenziali: apri il dettaglio Nora solo quando vuoi rifinire o applicare una proposta.
              </div>

              {noraFocus ? (
                <div className="mt-3 rounded-2xl border border-cyan-300/20 bg-black/15 px-3 py-2 text-xs text-cyan-50/85">
                  Sei rientrato da una review Nora: i reparti più pronti vengono tenuti in evidenza per chiudere il piano senza rumore.
                </div>
              ) : null}

              {noraTelemetry.focusDeptName ? (
                <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                  <span className="rounded-full border border-cyan-300/20 bg-cyan-500/10 px-3 py-1 font-semibold text-cyan-50">
                    Focus · {noraTelemetry.focusDeptName}
                  </span>
                  {noraTelemetry.focusReviewState ? (
                    <span className="rounded-full border border-white/10 bg-black/15 px-3 py-1 text-white/80">
                      {noraTelemetry.focusReviewState}
                    </span>
                  ) : null}
                  {noraTelemetry.focusReviewEntries > 0 ? (
                    <span className="rounded-full border border-emerald-300/20 bg-emerald-500/10 px-3 py-1 text-emerald-100">
                      {noraTelemetry.focusReviewEntries} righe
                    </span>
                  ) : null}
                  {noraTelemetry.focusReviewMissing > 0 ? (
                    <span className="rounded-full border border-amber-300/25 bg-amber-500/10 px-3 py-1 text-amber-100">
                      {noraTelemetry.focusReviewMissing} da coprire
                    </span>
                  ) : null}
                </div>
              ) : null}
            </div>

            <div className="grid min-w-[280px] grid-cols-2 gap-2 text-xs sm:min-w-[360px]">
              <div className="rounded-2xl border border-white/10 bg-black/15 p-3">
                <div className="text-cyan-100/60">Pronti</div>
                <div className="mt-1 text-xl font-semibold text-white">
                  {noraTelemetry.readyToApply}
                </div>
              </div>
              <div className="rounded-2xl border border-white/10 bg-black/15 p-3">
                <div className="text-cyan-100/60">Nodi aperti</div>
                <div className="mt-1 text-xl font-semibold text-white">
                  {noraTelemetry.withBlockers}
                </div>
              </div>
              <div className="rounded-2xl border border-white/10 bg-black/15 p-3">
                <div className="text-cyan-100/60">Piano pronto</div>
                <div className="mt-1 text-xl font-semibold text-white">
                  {noraTelemetry.backendFirst}
                  <span className="ml-1 text-xs font-normal text-cyan-100/55">
                    / {noraTelemetry.totalDepts}
                  </span>
                </div>
              </div>
              <div className="rounded-2xl border border-white/10 bg-black/15 p-3">
                <div className="text-cyan-100/60">Da rifinire</div>
                <div className="mt-1 text-xl font-semibold text-white">
                  {noraTelemetry.localFallback + noraTelemetry.localOnly}
                </div>
              </div>
            </div>
          </div>
        </div>
        ) : null}

        {!simpleMode ? (
        <div
          className={cx(
            "mt-4 rounded-2xl border p-4",
            plannedActualInsight.status === "critical"
              ? "border-rose-400/25 bg-rose-500/10"
              : plannedActualInsight.status === "watch"
                ? "border-amber-400/25 bg-amber-500/10"
                : "border-emerald-400/20 bg-emerald-500/10",
          )}
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/70">
                Planned vs Actual
              </div>
              <div className="mt-1 text-sm font-semibold text-white">
                {plannedActualInsight.summary}
              </div>
              <div className="mt-2 text-xs text-white/75">
                I presenti fuori piano contano solo quando la persona non ha un turno attivo nella giornata.
              </div>
            </div>

            <div className="flex flex-wrap gap-2 text-xs">
              <div className="rounded-full border border-white/10 bg-black/10 px-3 py-1 text-white">
                {plannedActualInsight.planned} pianificati
              </div>
              <div className="rounded-full border border-white/10 bg-black/10 px-3 py-1 text-white">
                {plannedActualInsight.present} presenti
              </div>
              {plannedActualInsight.missingPlanned > 0 ? (
                <div className="rounded-full border border-rose-400/25 bg-rose-500/10 px-3 py-1 text-rose-100">
                  {plannedActualInsight.missingPlanned} mancanti sul piano
                </div>
              ) : null}
              {plannedActualInsight.plannedAbsent > 0 ? (
                <div className="rounded-full border border-amber-400/25 bg-amber-500/10 px-3 py-1 text-amber-100">
                  {plannedActualInsight.plannedAbsent} assenti previsti
                </div>
              ) : null}
              {plannedActualInsight.extraPresent > 0 ? (
                <div className="rounded-full border border-cyan-400/25 bg-cyan-500/10 px-3 py-1 text-cyan-100">
                  {plannedActualInsight.extraPresent} presenti fuori piano
                </div>
              ) : null}
            </div>
          </div>
        </div>
        ) : null}

        {!simpleMode ? (
        <div className={cx(cardClass, "mt-4 p-4")}>
          <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-400">
                Reparti del giorno
              </div>
              <div className="mt-1 text-sm text-slate-300">
                Apri prima i reparti scoperti, poi rifinisci quelli già in equilibrio.
              </div>
            </div>

            <div className="flex flex-wrap gap-2 text-xs">
              <span className="rounded-full border border-emerald-400/20 bg-emerald-500/10 px-3 py-1 font-semibold text-emerald-100">
                {dayDeptCommandRows.filter((row) => row.status === "ready").length} pronti
              </span>
              <span className="rounded-full border border-amber-300/25 bg-amber-500/10 px-3 py-1 font-semibold text-amber-100">
                {dayDeptCommandRows.filter((row) => row.status === "watch").length} da rifinire
              </span>
              <span className="rounded-full border border-rose-400/25 bg-rose-500/10 px-3 py-1 font-semibold text-rose-100">
                {dayDeptCommandRows.filter((row) => row.status === "open").length} scoperti
              </span>
            </div>
          </div>

          <div className="mt-4 grid gap-2 md:grid-cols-2 xl:grid-cols-3">
            {dayDeptCommandRows.map((row) => {
              const statusClass =
                row.status === "ready"
                  ? "border-emerald-400/20 bg-emerald-500/10"
                  : row.status === "watch"
                    ? "border-amber-300/25 bg-amber-500/10"
                    : "border-rose-400/25 bg-rose-500/10";
              const statusLabel =
                row.status === "ready"
                  ? "pronto"
                  : row.status === "watch"
                    ? "da rifinire"
                    : "scoperto";

              return (
                <button
                  key={row.deptId}
                  type="button"
                  onClick={() => {
                    setOpenNoraPreview((prev) => ({
                      ...prev,
                      [row.deptId]: true,
                    }));
                    setPlannerSelection({ deptId: row.deptId, staffId: "" });
                  }}
                  className={cx(
                    "rounded-2xl border p-3 text-left transition hover:brightness-110",
                    statusClass,
                  )}
                  title={`Apri reparto ${row.deptName}`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold text-white">
                        {row.deptName}
                      </div>
                      <div className="mt-1 text-[11px] text-white/60">
                        {row.peopleCount} persone · {row.inTurnoCount} con turno
                      </div>
                    </div>
                    <span className="rounded-full border border-white/10 bg-black/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-white/80">
                      {statusLabel}
                    </span>
                  </div>

                  <div className="mt-3 grid grid-cols-4 gap-2 text-[11px]">
                    <div>
                      <div className="text-white/45">Presenti</div>
                      <div className="text-sm font-semibold text-white">{row.presentCount}</div>
                    </div>
                    <div>
                      <div className="text-white/45">Assenti</div>
                      <div className="text-sm font-semibold text-white">{row.absentCount}</div>
                    </div>
                    <div>
                      <div className="text-white/45">Nora</div>
                      <div className="text-sm font-semibold text-white">{row.noraEntries}</div>
                    </div>
                    <div>
                      <div className="text-white/45">Manca</div>
                      <div className="text-sm font-semibold text-white">{row.missingFromNora}</div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
        ) : null}

        {err && (
          <div className="mt-4 rounded-2xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-100">
            {err}
          </div>
        )}

        {pendingNoraApply ? (
          <div className="mt-4 rounded-2xl border border-cyan-400/20 bg-cyan-500/10 p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-cyan-100/80">
                  Review Nora Sul Planner
                </div>
                <div className="mt-1 text-sm font-semibold text-white">
                  {pendingNoraApply.deptName}
                </div>
                <div className="mt-1 text-xs text-cyan-100/70">
                  {pendingNoraApply.strongCount} match forti applicabili
                  {safeApply
                    ? " · safe apply attivo"
                    : " · safe apply disattivato"}
                  {pendingNoraApply.plannerReady
                    ? " · parte pronta da applicare adesso"
                    : " · review ancora da chiudere sul planner"}
                </div>
                <div className="mt-2 text-xs text-cyan-50/80">
                  Delta finale: {pendingNoraApply.willApplyCount} righe in scrittura
                  {pendingNoraApply.confirmCount > 0
                    ? ` · ${pendingNoraApply.confirmCount} ancora da confermare`
                    : ""}
                  {pendingNoraApply.excludedCount > 0
                    ? ` · ${pendingNoraApply.excludedCount} escluse a mano`
                    : ""}
                  {pendingNoraApply.skippedCount > 0
                    ? ` · ${pendingNoraApply.skippedCount} saltate per safe apply`
                    : ""}
                </div>
                <div className="mt-3 flex flex-wrap gap-2 text-xs">
                  <div className="rounded-full border border-emerald-400/30 bg-emerald-500/10 px-3 py-1 text-emerald-100">
                    {pendingNoraApply.willApplyCount} da scrivere
                  </div>
                  <div className="rounded-full border border-cyan-400/25 bg-cyan-500/10 px-3 py-1 text-cyan-100">
                    {pendingNoraApply.confirmCount} da confermare
                  </div>
                  <div className="rounded-full border border-slate-400/20 bg-white/5 px-3 py-1 text-slate-200">
                    {pendingNoraApply.skippedCount} gia coperti
                  </div>
                  {pendingNoraApply.excludedCount > 0 ? (
                    <div className="rounded-full border border-slate-400/20 bg-white/5 px-3 py-1 text-slate-200">
                      {pendingNoraApply.excludedCount} esclusi a mano
                    </div>
                  ) : null}
                  <div className="rounded-full border border-amber-400/30 bg-amber-500/10 px-3 py-1 text-amber-100">
                    {pendingNoraApply.fallbackCount} da confermare
                  </div>
                  <div className="rounded-full border border-rose-400/25 bg-rose-500/10 px-3 py-1 text-rose-100">
                    {pendingNoraApply.uncoveredCount} scoperti
                  </div>
                  {pendingNoraApply.hardBlockers.length ? (
                    <div className="rounded-full border border-rose-400/25 bg-rose-500/10 px-3 py-1 text-rose-100">
                      {pendingNoraApply.hardBlockers.length} blocchi veri
                    </div>
                  ) : null}
                  {pendingNoraApply.warnings.length ? (
                    <div className="rounded-full border border-amber-400/30 bg-amber-500/10 px-3 py-1 text-amber-100">
                      {pendingNoraApply.warnings.length} warning
                    </div>
                  ) : null}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => {
                    setPendingNoraApply(null);
                    setNoraManualOverrides(new Map());
                  }}
                  className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm hover:bg-white/10"
                >
                  Chiudi review
                </button>
                <button
                  onClick={() => {
                    const deptId = pendingNoraApply.deptId;
                    setPendingNoraApply(null);
                    setNoraManualOverrides(new Map());
                    applyNoraAssistToDept(deptId);
                  }}
                  disabled={
                    busyKey != null ||
                    pendingNoraApply.willApplyCount === 0 ||
                    !pendingNoraApply.plannerReady
                  }
                  className={cx(
                    "rounded-xl border px-3 py-2 text-sm inline-flex items-center gap-2",
                    "border-cyan-400/30 bg-cyan-500/15 hover:bg-cyan-500/20",
                    (
                      busyKey != null ||
                      pendingNoraApply.willApplyCount === 0 ||
                      !pendingNoraApply.plannerReady
                    ) &&
                      "opacity-60 cursor-not-allowed",
                  )}
                >
                  <Zap className="h-4 w-4" />
                  {pendingNoraApply.plannerReady
                    ? "Applica parte pronta"
                    : "Rivedi sul planner"}
                </button>
              </div>
            </div>

            {pendingNoraApply.lines.length ? (
              <div className="mt-3 grid gap-2">
                {pendingNoraApply.lines.map((line) => (
                  <div
                    key={`confirm:${line.staffId}:${line.priority}:${line.startTime}:${line.endTime}`}
                    className="rounded-xl border border-white/10 bg-black/10 px-3 py-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-sm font-medium text-white">
                        {line.fullName}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-[11px]">
                        <div
                          className={cx(
                            "rounded-full border px-2 py-0.5",
                            line.status === "apply"
                              ? "border-emerald-400/30 bg-emerald-500/10 text-emerald-100"
                              : line.status === "confirm"
                                ? "border-amber-400/30 bg-amber-500/10 text-amber-100"
                              : "border-slate-400/20 bg-white/5 text-slate-300",
                          )}
                        >
                          {line.status === "apply"
                            ? "scrive"
                            : line.status === "confirm"
                              ? "conferma"
                              : "salta"}
                        </div>
                        <div
                          className={cx(
                            "rounded-full border px-2 py-0.5",
                            line.confidence === "strong"
                              ? "border-emerald-400/30 bg-emerald-500/10 text-emerald-100"
                              : "border-amber-400/30 bg-amber-500/10 text-amber-100",
                          )}
                        >
                          {line.confidence === "strong"
                            ? "match forte"
                            : "fallback controllato"}
                        </div>
                        {line.status === "confirm" ? (
                          <button
                            onClick={() =>
                              toggleNoraConfirmLine({
                                deptId: pendingNoraApply.deptId,
                                staffId: line.staffId,
                                priority: line.priority,
                                startTime: line.startTime,
                                endTime: line.endTime,
                              })
                            }
                            className="rounded-full border border-cyan-400/30 bg-cyan-500/10 px-2 py-0.5 text-cyan-100 hover:bg-cyan-500/20"
                          >
                            Segna pronta
                          </button>
                        ) : null}
                        {line.status === "apply" ? (
                          <button
                            onClick={() =>
                              toggleNoraApplyExclusion({
                                deptId: pendingNoraApply.deptId,
                                staffId: line.staffId,
                                priority: line.priority,
                                startTime: line.startTime,
                                endTime: line.endTime,
                              })
                            }
                            className="rounded-full border border-white/15 bg-white/5 px-2 py-0.5 text-slate-200 hover:bg-white/10"
                          >
                            Togli da apply
                          </button>
                        ) : null}
                      </div>
                    </div>
                    <div className="mt-1 text-xs text-slate-300">
                      {shiftPriorityLabel(line.priority)}
                      {" · "}
                      {line.role}
                      {line.coverage ? ` · ${coverageLabel(line.coverage)}` : ""}
                      {" · "}
                      {line.startTime} - {line.endTime}
                    </div>
                    <div className="mt-1 text-xs text-slate-400">
                      {line.status === "skip_existing"
                        ? "Saltato per safe apply: turno gia presente."
                        : line.status === "confirm"
                          ? `${line.reason}${line.sourceDetail ? ` · ${sourceDetailLabel(line.sourceDetail)}` : ""} · da confermare sul planner prima di scrivere.`
                        : `${line.reason}${line.sourceDetail ? ` · ${sourceDetailLabel(line.sourceDetail)}` : ""}`}
                    </div>
                  </div>
                ))}
              </div>
            ) : null}

            {pendingNoraApply.hardBlockers.length ? (
              <div className="mt-3 grid gap-2">
                {pendingNoraApply.hardBlockers.map((blocker) => (
                  <div
                    key={`confirm:hard-blocker:${blocker}`}
                    className="rounded-xl border border-rose-400/20 bg-rose-500/10 px-3 py-2 text-xs text-rose-50/90"
                  >
                    {blocker}
                  </div>
                ))}
              </div>
            ) : null}

            {pendingNoraApply.warnings.length ? (
              <div className="mt-3 grid gap-2">
                {pendingNoraApply.warnings.map((warning) => (
                  <div
                    key={`confirm:warning:${warning}`}
                    className="rounded-xl border border-amber-400/20 bg-amber-500/10 px-3 py-2 text-xs text-amber-50/90"
                  >
                    {warning}
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}

        {simpleMode ? (
          <div className="mt-4 grid gap-3">
            {loading ? (
              <div className={cx(cardClass, "p-6 text-sm text-slate-300")}>
                Caricamento…
              </div>
            ) : (
              deptIds.map((deptId) => {
                const deptName =
                  deptId === "NO_DEPT"
                    ? "Senza reparto"
                    : (byDept.get(deptId)?.name ?? "Reparto");
                const people = staffByDept.get(deptId) ?? [];
                const presets = presetsByDept.get(deptId) ?? [];
                const preset = presets[0];
                const serviceWindow = defaultDeptShiftWindow(deptName);
                const accent = deptAccentClasses(deptId);

                if (!people.length) return null;

                return (
                  <div
                    key={`simple:${deptId}`}
                    className={cx(cardClass, "overflow-hidden ring-1", accent.shell)}
                  >
                    <div
                      className={cx(
                        "border-b px-4 py-3",
                        "flex flex-wrap items-center justify-between gap-3",
                        accent.header,
                      )}
                    >
                      <div>
                        <div className={cx("text-base font-semibold", accent.title)}>
                          {deptName}
                        </div>
                        <div className="mt-1 text-xs text-slate-300">
                          Metti chi lavora e l'orario. Chi non c'e, segnalo qui.
                        </div>
                      </div>
                      <div className="rounded-full border border-white/10 bg-black/15 px-3 py-1 text-xs text-white/75">
                        {people.length} persone
                      </div>
                    </div>

                    <div className="divide-y divide-white/10">
                      {people.map((p) => {
                        const absence = absencesByStaff.get(p.id);
                        const isPresent = presentByStaff.has(p.id);
                        const a0 = findAssignment(p.id, 0);
                        const hasTurno =
                          !!a0 &&
                          minutesBetween(
                            toHHMM(a0.start_time ?? "00:00"),
                            toHHMM(a0.end_time ?? "00:00"),
                          ) > 0;
                        const baseRole = roleNameFromStaffBase(p);
                        const startValue = hasTurno
                          ? toHHMM(a0?.start_time)
                          : toHHMM(preset?.default_start ?? serviceWindow.start);
                        const endValue = hasTurno
                          ? toHHMM(a0?.end_time)
                          : toHHMM(preset?.default_end ?? serviceWindow.end);
                        const absenceLabel = absence
                          ? absenceKindLabel((absence as AnyRow).kind)
                          : "";
                        const busy =
                          busyKey === `${p.id}:0` ||
                          busyKey === `absence:${p.id}` ||
                          busyKey === `presence:${p.id}` ||
                          (a0?.id ? busyKey === `del:${a0.id}` : false);

                        if (attendanceMode && !hasTurno && !isPresent && !absence) {
                          return null;
                        }

                        const saveSimpleTurno = (patch: {
                          start_time?: string;
                          end_time?: string;
                        }) =>
                          upsertAssignment(p.id, 0, {
                            role: a0?.role ?? baseRole,
                            area_id: a0?.area_id ?? preset?.default_area_id ?? null,
                            start_time: patch.start_time ?? startValue,
                            end_time: patch.end_time ?? endValue,
                          });

                        return (
                          <div
                            key={`simple:${deptId}:${p.id}`}
                            className="grid gap-3 px-4 py-3 lg:grid-cols-[minmax(180px,1fr)_260px_minmax(260px,1fr)] lg:items-center"
                          >
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <div className="truncate text-sm font-semibold text-white">
                                  {p.display_name}
                                </div>
                                {isPresent ? (
                                  <span className="rounded-full border border-emerald-400/25 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-semibold text-emerald-100">
                                    Presente
                                  </span>
                                ) : null}
                                {absence ? (
                                  <span className="rounded-full border border-rose-400/25 bg-rose-500/10 px-2 py-0.5 text-[11px] font-semibold text-rose-100">
                                    {absenceLabel}
                                  </span>
                                ) : null}
                              </div>
                              <div className="mt-1 text-xs text-slate-500">{baseRole}</div>
                            </div>

                            <div className="flex items-center gap-2">
                              {attendanceMode ? (
                                <div className="rounded-xl border border-white/10 bg-black/15 px-3 py-2 text-sm font-semibold text-white">
                                  {hasTurno ? `${startValue} → ${endValue}` : "Nessun turno"}
                                </div>
                              ) : (
                              <>
                              <select
                                className="w-[112px] rounded-xl border border-white/10 bg-slate-950/60 px-3 py-2 text-sm"
                                disabled={!!absence || busy}
                                value={startValue}
                                onChange={(e) => saveSimpleTurno({ start_time: e.target.value })}
                                title="Ora inizio"
                              >
                                {timeOptions.map((time) => (
                                  <option key={time} value={time}>
                                    {time}
                                  </option>
                                ))}
                              </select>
                              <span className="text-xs text-slate-400">→</span>
                              <select
                                className="w-[112px] rounded-xl border border-white/10 bg-slate-950/60 px-3 py-2 text-sm"
                                disabled={!!absence || busy}
                                value={endValue}
                                onChange={(e) => saveSimpleTurno({ end_time: e.target.value })}
                                title="Ora fine"
                              >
                                {timeOptions.map((time) => (
                                  <option key={time} value={time}>
                                    {time}
                                  </option>
                                ))}
                              </select>
                              </>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-2 lg:justify-end">
                              {attendanceMode ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => toggleStaffPresence(p.id, !isPresent)}
                                    disabled={busy || !!absence}
                                    className={cx(
                                      "rounded-xl border px-3 py-2 text-xs font-semibold transition",
                                      isPresent
                                        ? "border-white/10 bg-white/5 text-slate-200 hover:bg-white/10"
                                        : "border-emerald-300/25 bg-emerald-500/10 text-emerald-100 hover:bg-emerald-500/15",
                                      (busy || !!absence) && "opacity-60 cursor-not-allowed",
                                    )}
                                  >
                                    {isPresent ? "Togli presente" : "Presente"}
                                  </button>
                                  {absence ? (
                                    <button
                                      type="button"
                                      onClick={() => clearStaffAbsence(p.id)}
                                      disabled={busy}
                                      className={cx(
                                        "rounded-xl border border-cyan-300/25 bg-cyan-500/10 px-3 py-2 text-xs font-semibold text-cyan-100 transition hover:bg-cyan-500/15",
                                        busy && "opacity-60 cursor-not-allowed",
                                      )}
                                    >
                                      Rientrato
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setStaffAbsence(p.id, "other", {
                                          clearAssignments: false,
                                        })
                                      }
                                      disabled={busy || isPresent}
                                      className={cx(
                                        "rounded-xl border border-rose-300/25 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-100 transition hover:bg-rose-500/15",
                                        (busy || isPresent) && "opacity-60 cursor-not-allowed",
                                      )}
                                    >
                                      Non venuto
                                    </button>
                                  )}
                                </>
                              ) : (
                              <>
                              {!hasTurno && !absence ? (
                                <button
                                  type="button"
                                  onClick={() => saveSimpleTurno({})}
                                  disabled={busy}
                                  className={cx(
                                    "rounded-xl border border-cyan-300/25 bg-cyan-500/10 px-3 py-2 text-xs font-semibold text-cyan-50 transition hover:bg-cyan-500/15",
                                    busy && "opacity-60 cursor-not-allowed",
                                  )}
                                >
                                  Metti turno
                                </button>
                              ) : null}

                              {hasTurno && !absence ? (
                                <button
                                  type="button"
                                  onClick={() => a0?.id && deleteAssignment(a0.id)}
                                  disabled={busy}
                                  className={cx(
                                    "rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-200 transition hover:bg-white/10",
                                    busy && "opacity-60 cursor-not-allowed",
                                  )}
                                >
                                  Togli turno
                                </button>
                              ) : null}

                              {absence ? (
                                <button
                                  type="button"
                                  onClick={() => clearStaffAbsence(p.id)}
                                  disabled={busy}
                                  className={cx(
                                    "rounded-xl border border-emerald-300/25 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-100 transition hover:bg-emerald-500/15",
                                    busy && "opacity-60 cursor-not-allowed",
                                  )}
                                >
                                  Lavora
                                </button>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => setStaffAbsence(p.id, "vacation")}
                                    disabled={busy}
                                    className={cx(
                                      "rounded-xl border border-amber-300/25 bg-amber-500/10 px-3 py-2 text-xs font-semibold text-amber-100 transition hover:bg-amber-500/15",
                                      busy && "opacity-60 cursor-not-allowed",
                                    )}
                                  >
                                    Ferie
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setStaffAbsence(p.id, "sick")}
                                    disabled={busy}
                                    className={cx(
                                      "rounded-xl border border-rose-300/25 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-100 transition hover:bg-rose-500/15",
                                      busy && "opacity-60 cursor-not-allowed",
                                    )}
                                  >
                                    Malattia
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setStaffAbsence(p.id, "other")}
                                    disabled={busy}
                                    className={cx(
                                      "rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-200 transition hover:bg-white/10",
                                      busy && "opacity-60 cursor-not-allowed",
                                    )}
                                  >
                                    Assente
                                  </button>
                                </>
                              )}
                              </>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        ) : null}

        {!simpleMode ? (
        <div className="mt-4 grid gap-3">
          {loading ? (
            <div className={cx(cardClass, "p-6 text-sm text-slate-300")}>
              Caricamento…
            </div>
          ) : (
            deptIds.map((deptId) => {
              const deptName =
                deptId === "NO_DEPT"
                  ? "Senza reparto"
                  : (byDept.get(deptId)?.name ?? "Reparto");
              const people = staffByDept.get(deptId) ?? [];
              const presets = presetsByDept.get(deptId) ?? [];
              const noraAssist = noraAssistByDept.get(deptId) ?? null;

              // mini stats reparto
              const headcount = people.length;
              let presentCount = 0;
              let inTurnoCount = 0;

              for (const p of people) {
                if (presentByStaff.has(p.id)) presentCount += 1;

                const a0 = findAssignment(p.id, 0);
                const a1 = findAssignment(p.id, 1);

                const ok0 = a0
                  ? minutesBetween(
                      toHHMM(a0.start_time ?? "00:00"),
                      toHHMM(a0.end_time ?? "00:00"),
                    ) > 0
                  : false;
                const ok1 = a1
                  ? minutesBetween(
                      toHHMM(a1.start_time ?? "00:00"),
                      toHHMM(a1.end_time ?? "00:00"),
                    ) > 0
                  : false;

                if (ok0 || ok1) inTurnoCount += 1;
              }

              const accent = deptAccentClasses(deptId);

return (
  <div
    key={deptId}
    className={cx(
      cardClass,
      "overflow-hidden ring-1",
      accent.shell,
      accent.glow,
    )}
  >
    <div
      className={cx(
        "border-b px-4 py-3",
        "flex flex-wrap items-center justify-between gap-3",
        accent.header,
      )}
    >
                    <div className="min-w-0">
                     <div className={cx("text-base font-semibold truncate", accent.title)}>
  {deptName}
</div>
<div className="mt-1 flex flex-wrap items-center gap-2 text-[11px]">
  <span className={cx("rounded-full border px-2 py-0.5", accent.chip)}>
    {headcount} persone
  </span>
  <span className="rounded-full border border-emerald-300/20 bg-emerald-500/10 px-2 py-0.5 text-emerald-100">
    {presentCount} presenti
  </span>
  <span className="rounded-full border border-white/10 bg-black/10 px-2 py-0.5 text-slate-200">
    {inTurnoCount} con turno
  </span>
</div>
                      {!simpleMode && noraAssist ? (
                        <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px]">
                          <span
                            className={cx(
                              "rounded-full border px-2 py-0.5",
                              noraAssist.plannerReady
                                ? "border-emerald-300/20 bg-emerald-500/15 text-emerald-100"
                                : "border-amber-400/20 bg-amber-500/10 text-amber-100",
                            )}
                          >
                            {noraAssist.plannerReady
                              ? "Nora pronta da chiudere"
                              : "Nora in review"}
                          </span>
                          <span className="rounded-full border border-emerald-400/20 bg-emerald-500/10 px-2 py-0.5 text-emerald-100">
                            {noraAssist.alreadyAssigned} gia assegnati
                          </span>
                          <span className="rounded-full border border-cyan-400/20 bg-cyan-500/10 px-2 py-0.5 text-cyan-100">
                            {noraAssist.entries.length} pronti Nora
                          </span>
                          {noraAssist.needed > noraAssist.entries.length ? (
                            <span className="rounded-full border border-amber-400/20 bg-amber-500/10 px-2 py-0.5 text-amber-100">
                              {noraAssist.needed - noraAssist.entries.length} scoperti
                            </span>
                          ) : null}
                        </div>
                      ) : null}
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-2">
                      {!simpleMode && noraAssist ? (
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={cx(
                              "rounded-full border px-3 py-1 text-xs font-semibold",
                              noraAssist.entries.length > 0
                                ? "border-cyan-300/25 bg-cyan-500/10 text-cyan-50"
                                : "border-white/10 bg-black/10 text-slate-300",
                            )}
                          >
                            Nora · {noraAssist.entries.length} proposte
                          </span>

                          {noraAssist.needed > noraAssist.entries.length ? (
                            <span className="rounded-full border border-amber-300/25 bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-100">
                              {noraAssist.needed - noraAssist.entries.length} scoperti
                            </span>
                          ) : null}
                        </div>
                      ) : null}

                      {noraAssist?.entries.length ? (
                        <button
                          onClick={() => {
                            const emptyOverrides = new Map<
                              string,
                              NoraManualLineDecision
                            >();
                            setNoraManualOverrides(emptyOverrides);
                            const preview = buildNoraApplyPreview(
                              deptId,
                              emptyOverrides,
                            );
                            setPendingNoraApply(preview);
                            if (preview) {
                              void traceNoraPlannerReview({
                                event: "preview_opened",
                                preview,
                              });
                            }
                          }}
                          disabled={busyKey != null}
                          className={cx(
                            "rounded-xl border px-3 py-2 text-sm inline-flex items-center gap-2",
                            "border-cyan-400/30 bg-cyan-500/10 text-cyan-50 hover:bg-cyan-500/15",
                            busyKey != null && "opacity-60 cursor-not-allowed",
                          )}
                          title="Apri la proposta Nora del reparto"
                        >
                          <Zap className="h-4 w-4" />
                          {simpleMode ? "Sistema" : (() => {
                            const preview = buildNoraApplyPreview(deptId);
                            if (preview?.confirmCount) return "Conferma Nora";
                            if (noraAssist.plannerReady) return "Chiudi Nora";
                            return "Apri Nora";
                          })()}
                        </button>
                      ) : null}

                      {!simpleMode && noraAssist ? (
                        <button
                          onClick={() =>
                            setOpenNoraPreview((prev) => ({
                              ...prev,
                              [deptId]: !prev[deptId],
                            }))
                          }
                          className={cx(
                            "rounded-xl border px-3 py-2 text-sm inline-flex items-center gap-2",
                            openNoraPreview[deptId]
                              ? "border-cyan-300/30 bg-cyan-500/10 text-cyan-50"
                              : "border-white/10 bg-white/5 hover:bg-white/10",
                          )}
                          title="Mostra o nasconde la preview Nora"
                        >
                          <ChevronRight
                            className={cx(
                              "h-4 w-4 transition-transform",
                              openNoraPreview[deptId] && "rotate-90",
                            )}
                          />
                          Preview
                        </button>
                      ) : null}

                      {presets.length > 0 ? (
                        <button
                          onClick={() => applyPresetToDept(deptId, presets[0])}
                          disabled={busyKey != null}
                          className={cx(
                            "rounded-xl border px-3 py-2 text-sm inline-flex items-center gap-2",
                            "border-amber-400/30 bg-amber-500/10 text-amber-50 hover:bg-amber-500/15",
                            busyKey != null && "opacity-60 cursor-not-allowed",
                          )}
                          title={
                            safeApply
                              ? "Applica solo a chi è vuoto"
                              : "Applica e sovrascrive Turno 1"
                          }
                        >
                          <Zap className="h-4 w-4" />
                          {simpleMode ? "Applica base" : presets[0].name}
                          {!simpleMode && presets.length > 1 ? ` +${presets.length - 1}` : ""}
                        </button>
                      ) : (
                        <button
                          onClick={goPresets}
                          className="rounded-xl border px-3 py-2 text-sm inline-flex items-center gap-2 border-white/10 bg-white/5 hover:bg-white/10"
                          title="Crea un preset per questo reparto"
                        >
                          <Sparkles className="h-4 w-4" />
                          Crea preset
                        </button>
                      )}
                    </div>
                  </div>

                  {noraAssist && openNoraPreview[deptId] ? (
                    <div className="border-b border-white/10 bg-black/15 px-4 py-3">
                      <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
                        <div>
                          <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-cyan-100/70">
                            Preview Nora
                          </div>
                          <div className="mt-1 text-sm text-white/85">
                            {noraAssist.previewSummary}
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-2 text-xs">
                          <span className="rounded-full border border-cyan-300/20 bg-cyan-500/10 px-3 py-1 text-cyan-50">
                            {noraAssist.targetWindowLabel}
                          </span>
                          <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-slate-200">
                            {noraAssist.targetRoleLabel}
                          </span>
                          <span className="rounded-full border border-emerald-300/20 bg-emerald-500/10 px-3 py-1 text-emerald-100">
                            {noraAssist.entries.length} pronti
                          </span>
                          {Math.max(0, noraAssist.needed - noraAssist.entries.length) > 0 ? (
                            <span className="rounded-full border border-amber-300/25 bg-amber-500/10 px-3 py-1 text-amber-100">
                              {Math.max(0, noraAssist.needed - noraAssist.entries.length)} scoperti
                            </span>
                          ) : null}
                        </div>
                      </div>

                      {noraAssist.entries.length ? (
                        <div className="mt-3 grid gap-2">
                          {noraAssist.entries.map((entry) => (
                            <div
                              key={`${deptId}:${entry.staffId}`}
                              className="rounded-xl border border-white/10 bg-black/10 px-3 py-2"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="text-sm font-medium text-white">
                                  {entry.fullName}
                                </div>
                                <div
                                  className={cx(
                                    "rounded-full border px-2 py-0.5 text-[11px]",
                                    entry.confidence === "strong"
                                      ? "border-emerald-400/30 bg-emerald-500/10 text-emerald-100"
                                      : "border-amber-400/30 bg-amber-500/10 text-amber-100",
                                  )}
                                >
                                  {entry.confidence === "strong"
                                    ? "match forte"
                                    : "fallback controllato"}
                                </div>
                              </div>
                              <div className="mt-1 text-xs text-slate-300">
                                {entry.role}
                                {entry.coverage ? ` · ${coverageLabel(entry.coverage)}` : ""}
                                {" · "}
                                {entry.startTime} - {entry.endTime}
                                {entry.areaId ? " · area preset" : ""}
                              </div>
                              <div className="mt-1 text-xs text-slate-400">
                                {entry.reason}
                                {entry.sourceDetail
                                  ? ` · ${sourceDetailLabel(entry.sourceDetail)}`
                                  : ""}
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : null}

                      {noraAssist.blockers.length ? (
                        <div className="mt-3 grid gap-2">
                          {noraAssist.blockers.map((blocker) => (
                            <div
                              key={`${deptId}:${blocker}`}
                              className="rounded-xl border border-amber-400/20 bg-amber-500/10 px-3 py-2 text-xs text-amber-50/90"
                            >
                              {blocker}
                            </div>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  ) : null}

                  <div className="hidden border-b border-white/10 bg-black/10 px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-white/45 md:grid md:grid-cols-[1.25fr_1fr_1.6fr_1fr_220px] md:items-center md:gap-3">
                    <div>Persona</div>
                    <div>Ruolo</div>
                    <div>Turno</div>
                    <div>Stato</div>
                    <div className="text-right">Azioni</div>
                  </div>

                  <div className="divide-y divide-white/10">
                    {people.map((p) => {
                      const absence = absencesByStaff.get(p.id);
                      const isPresent = presentByStaff.has(p.id);

                      const a0 = findAssignment(p.id, 0);
                      const a1 = findAssignment(p.id, 1);
                      const hasTurno0 =
                        !!a0 &&
                        minutesBetween(
                          toHHMM(a0.start_time ?? "00:00"),
                          toHHMM(a0.end_time ?? "00:00"),
                        ) > 0;
                      const hasTurno1 =
                        !!a1 &&
                        minutesBetween(
                          toHHMM(a1.start_time ?? "00:00"),
                          toHHMM(a1.end_time ?? "00:00"),
                        ) > 0;
                      const hasAssignedShift = hasTurno0 || hasTurno1;
                      const noraEntryForPerson =
                        noraAssist?.entries.find((entry) => entry.staffId === p.id) ?? null;
                      const isNoraSuggested = !!noraEntryForPerson && !hasAssignedShift;
                      const presenceRow =
                        checkins.find(
                          (row) => String((row as AnyRow).staff_id ?? "") === p.id,
                        ) ?? null;
                      const presentAt = formatPresenceTime(
                        (presenceRow as AnyRow | null)?.check_in_at,
                      );
                      const hasPresenceConflict = !!absence && isPresent;

                      const isBusy0 =
                        busyKey === `${p.id}:0` ||
                        (a0?.id ? busyKey === `del:${a0.id}` : false);
                      const isBusy1 =
                        busyKey === `${p.id}:1` ||
                        (a1?.id ? busyKey === `del:${a1.id}` : false);
                      const isBusyPresence = busyKey === `presence:${p.id}`;
const isSelectedPerson =
  plannerSelection?.staffId === p.id && plannerSelection?.deptId === deptId;

const showAdv = advancedOpen.has(p.id) || isSelectedPerson;
const shouldExpandEditors = showAdv;

                      const baseRole = p.role_id
                        ? (byRole.get(String(p.role_id))?.name ?? "—")
                        : "—";

                      const turnoSummary = hasAssignedShift
                        ? [
                            hasTurno0
                              ? formatShiftCompact(
                                  a0?.start_time,
                                  a0?.end_time,
                                  a0?.role ?? roleNameFromStaffBase(p),
                                )
                              : "",
                            hasTurno1
                              ? formatShiftCompact(
                                  a1?.start_time,
                                  a1?.end_time,
                                  a1?.role ?? roleNameFromStaffBase(p),
                                )
                              : "",
                          ]
                            .filter(Boolean)
                            .join(" + ")
                        : absence
                          ? "Assente"
                          : "Riposo";

                      const statoSummary = absence
                        ? "Assente"
                        : isPresent
                          ? presentAt
                            ? `Presente dalle ${presentAt}`
                            : "Presente"
                          : "Non segnato";

                      function RoleSelect(props: {
                        valueRoleText: string;
                        onPick: (roleName: string) => void;
                        deptId?: string | null;
                      }) {
                        const currentRoleId =
                          rolesByName.get(
                            props.valueRoleText.trim().toLowerCase(),
                          )?.id ?? "";
                        return (
                          <select
                            className="rounded-xl border border-white/10 bg-slate-950/60 px-3 py-2 text-sm"
                            value={currentRoleId}
                            onChange={(e) => {
                              const rid = e.target.value;
                              const roleName =
                                roles.find((r) => r.id === rid)?.name ?? "";
                              props.onPick(roleName);
                            }}
                          >
                            <option value="">Ruolo…</option>
                            {roles
                              .filter(
                                (r) =>
                                  !props.deptId ||
                                  !r.department_id ||
                                  r.department_id === props.deptId,
                              )
                              .map((r) => (
                                <option key={r.id} value={r.id}>
                                  {r.name}
                                </option>
                              ))}
                          </select>
                        );
                      }

                      function ShiftEditor(props: {
                        row?: AssignmentRow;
                        priority: 0 | 1;
                        deptId: string;
                        disabled?: boolean;
                      }) {
                        const row = props.row;
                        const start = toHHMM(row?.start_time ?? "00:00");
                        const end = toHHMM(row?.end_time ?? "00:00");
                        const areaId = String(row?.area_id ?? "");
                        const roleText = String(
                          row?.role ?? roleNameFromStaffBase(p),
                        );

                        const busy = props.priority === 0 ? isBusy0 : isBusy1;

                        if (!row) {
                          return (
                            <button
                              onClick={() =>
                                addShift(p.id, props.priority, props.deptId)
                              }
                              disabled={props.disabled || busyKey != null}
                              className={cx(
                                "rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm hover:bg-white/10 inline-flex items-center gap-2",
                                (props.disabled || busyKey != null) &&
                                  "opacity-60 cursor-not-allowed",
                              )}
                              title="Aggiungi turno"
                            >
                              <Plus className="h-4 w-4" /> Aggiungi turno{" "}
                              {props.priority + 1}
                            </button>
                          );
                        }

                        return (
                          <div className="grid grid-cols-1 md:grid-cols-[220px_240px_1fr_110px] gap-2 items-center">
                            {/* Orari */}
                            <div className="flex items-center gap-2">
                              <select
                                className="w-[108px] rounded-xl border border-white/10 bg-slate-950/60 px-3 py-2 text-sm"
                                disabled={props.disabled || busy}
                                value={start}
                                onChange={(e) =>
                                  upsertAssignment(p.id, props.priority, {
                                    start_time: e.target.value,
                                  })
                                }
                              >
                                {timeOptions.map((t) => (
                                  <option key={t} value={t}>
                                    {t}
                                  </option>
                                ))}
                              </select>
                              <span className="text-xs text-slate-400">→</span>
                              <select
                                className="w-[108px] rounded-xl border border-white/10 bg-slate-950/60 px-3 py-2 text-sm"
                                disabled={props.disabled || busy}
                                value={end}
                                onChange={(e) =>
                                  upsertAssignment(p.id, props.priority, {
                                    end_time: e.target.value,
                                  })
                                }
                              >
                                {timeOptions.map((t) => (
                                  <option key={t} value={t}>
                                    {t}
                                  </option>
                                ))}
                              </select>
                            </div>

                            {/* Area */}
                            <select
                              className="rounded-xl border border-white/10 bg-slate-950/60 px-3 py-2 text-sm"
                              disabled={props.disabled || busy}
                              value={areaId}
                              onChange={(e) =>
                                upsertAssignment(p.id, props.priority, {
                                  area_id: e.target.value || null,
                                })
                              }
                            >
                              <option value="">Area…</option>
                              {areas.map((a) => (
                                <option key={a.id} value={a.id}>
                                  {a.name}
                                </option>
                              ))}
                            </select>

                            {/* Ruolo (solo se dettagli) */}
                            <div
                              className={cx(
                                "w-full",
                                !showAdv && "hidden md:block",
                              )}
                            >
                              {showAdv ? (
                                <RoleSelect
                                  valueRoleText={roleText}
                                  deptId={p.department_id ?? null}
                                  onPick={(roleName) => {
                                    const safe =
                                      roleName || roleNameFromStaffBase(p);
                                    upsertAssignment(p.id, props.priority, {
                                      role: safe,
                                    });
                                  }}
                                />
                              ) : (
                                <div className="text-xs text-slate-400 md:text-right">
                                  Ruolo: {roleText}
                                </div>
                              )}
                            </div>

                            {/* Remove */}
                            <div className="flex items-center justify-end">
                              <button
                                onClick={() => deleteAssignment(row.id)}
                                disabled={props.disabled || busy}
                                className={cx(
                                  "rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm hover:bg-white/10 inline-flex items-center gap-2",
                                  (props.disabled || busy) &&
                                    "opacity-60 cursor-not-allowed",
                                )}
                                title="Rimuovi turno"
                              >
                                <X className="h-4 w-4" />
                              </button>
                            </div>
                          </div>
                        );
                      }

                      return (
                        <div
                          key={p.id}
                          className={cx(
                            "px-4 py-2.5 transition-colors",
                            accent.row,
                            isSelectedPerson && accent.selected,
                          )}
                        >
                          <div className="grid grid-cols-1 gap-2 md:grid-cols-[1.25fr_1fr_1.6fr_1fr_220px] md:items-center md:gap-3">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <div className={cx("truncate text-sm font-semibold tracking-tight", accent.title)}>
                                  {p.display_name}
                                </div>

                                {isNoraSuggested ? (
                                  <span className="rounded-full border border-amber-400/25 bg-amber-500/10 px-2 py-0.5 text-[11px] font-semibold text-amber-100">
                                    Nora
                                  </span>
                                ) : null}

                                {hasPresenceConflict ? (
                                  <span className="rounded-full border border-amber-400/30 bg-amber-500/10 px-2 py-0.5 text-[11px] text-amber-100">
                                    Verifica
                                  </span>
                                ) : null}
                              </div>

                              <div className="mt-0.5 text-xs text-slate-500 md:hidden">
                                {baseRole}
                              </div>
                            </div>

                            <div className="text-xs text-slate-300">
                              {baseRole}
                            </div>

                            <div className="min-w-0">
                              {hasAssignedShift ? (
                                <div className="flex flex-wrap gap-1.5">
                                  {hasTurno0 ? (
                                    <span className="rounded-full border border-cyan-300/20 bg-cyan-500/10 px-2.5 py-1 text-xs font-semibold text-cyan-50">
                                      {formatShiftCompact(
                                        a0?.start_time,
                                        a0?.end_time,
                                        a0?.role ?? roleNameFromStaffBase(p),
                                      )}
                                    </span>
                                  ) : null}

                                  {hasTurno1 ? (
                                    <span className="rounded-full border border-violet-300/20 bg-violet-500/10 px-2.5 py-1 text-xs font-semibold text-violet-50">
                                      {formatShiftCompact(
                                        a1?.start_time,
                                        a1?.end_time,
                                        a1?.role ?? roleNameFromStaffBase(p),
                                      )}
                                    </span>
                                  ) : null}
                                </div>
                              ) : (
                                <div
                                  className={cx(
                                    "text-xs font-semibold",
                                    absence ? "text-rose-100" : "text-slate-500",
                                  )}
                                >
                                  {turnoSummary}
                                </div>
                              )}

                              {noraEntryForPerson && !hasAssignedShift ? (
                                <div className="mt-1 text-[11px] text-amber-100/85">
                                  Nora propone {noraEntryForPerson.startTime}-{noraEntryForPerson.endTime}
                                </div>
                              ) : null}
                            </div>

                            <div className="text-xs">
                              {absence ? (
                                <span className="rounded-full border border-rose-400/25 bg-rose-500/10 px-2.5 py-1 font-semibold text-rose-100">
                                  Assente
                                </span>
                              ) : isPresent ? (
                                <span className="rounded-full border border-emerald-400/25 bg-emerald-500/10 px-2.5 py-1 font-semibold text-emerald-100">
                                  {statoSummary}
                                </span>
                              ) : (
                                <span className="text-slate-500">
                                  Non segnato
                                </span>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center justify-start gap-2 md:justify-end">
                                                           <button
                                onClick={() =>
                                  toggleStaffPresence(p.id, !isPresent)
                                }
                                disabled={
                                  (!isPresent && !!absence) ||
                                  isBusyPresence ||
                                  busyKey != null
                                }
                                className={cx(
                                  "rounded-xl border px-3 py-2 text-xs font-semibold inline-flex items-center gap-2",
                                  isPresent
                                    ? "border-rose-400/25 bg-rose-500/10 text-rose-100 hover:bg-rose-500/15"
                                    : "border-emerald-400/25 bg-emerald-500/10 text-emerald-100 hover:bg-emerald-500/15",
                                  (((!isPresent && !!absence) || isBusyPresence || busyKey != null)) &&
                                    "opacity-60 cursor-not-allowed",
                                )}
                                title={
                                  isPresent
                                    ? "Annulla la presenza registrata"
                                    : "Segna la presenza reale di questa persona"
                                }
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                {isPresent ? "Annulla" : "Presente"}
                              </button>

                              <button
                                onClick={async () => {
                                  if (!hasAssignedShift && !absence) {
                                    setPlannerSelection({ deptId, staffId: p.id });
                                    setAdvancedOpen((prev) => {
                                      const next = new Set(prev);
                                      next.add(p.id);
                                      return next;
                                    });
                                    await addShift(p.id, 0, deptId);
                                    return;
                                  }

                                  toggleAdvanced(p.id, deptId);
                                }}
                                className={cx(
                                  "rounded-xl border px-3 py-2 text-xs font-semibold inline-flex items-center gap-2",
                                  isSelectedPerson
                                    ? "border-cyan-300/35 bg-cyan-500/15 text-cyan-50"
                                    : hasAssignedShift
                                      ? "border-cyan-300/20 bg-cyan-500/10 text-cyan-50 hover:bg-cyan-500/15"
                                      : "border-white/10 bg-white/5 text-slate-200 hover:bg-white/10",
                                )}
                                title="Apri o chiudi modifica turno"
                              >
                                <SlidersHorizontal className="h-3.5 w-3.5" />
                                {isSelectedPerson
                                  ? "Chiudi"
                                  : hasAssignedShift
                                    ? "Modifica"
                                    : "Turno"}
                              </button>

                              {isSelectedPerson && !a1 && !absence ? (
                                <button
                                  onClick={() => addShift(p.id, 1, deptId)}
                                  disabled={busyKey != null}
                                  className={cx(
                                    "rounded-xl border border-violet-300/20 bg-violet-500/10 px-3 py-2 text-xs font-semibold text-violet-50 hover:bg-violet-500/15 inline-flex items-center gap-2",
                                    busyKey != null && "opacity-60 cursor-not-allowed",
                                  )}
                                  title="Aggiungi Turno 2"
                                >
                                  <Plus className="h-3.5 w-3.5" /> Turno 2
                                </button>
                              ) : null}
                            </div>
                          </div>

                          {shouldExpandEditors ? (
                            <div className="mt-3 space-y-3 rounded-2xl border border-white/10 bg-black/15 p-3">
                              <div className="flex flex-wrap gap-2 text-[11px]">
                                <div className="rounded-full border border-cyan-300/20 bg-cyan-500/10 px-2.5 py-1 font-semibold text-cyan-50">
                                  Turno 1 · {formatShiftCompact(a0?.start_time, a0?.end_time, a0?.role ?? roleNameFromStaffBase(p))}
                                </div>
                                {(a1 || showAdv) && (
                                  <div className="rounded-full border border-violet-300/20 bg-violet-500/10 px-2.5 py-1 font-semibold text-violet-50">
                                    Turno 2 · {formatShiftCompact(a1?.start_time, a1?.end_time, a1?.role ?? roleNameFromStaffBase(p))}
                                  </div>
                                )}
                              </div>

                              <div className="rounded-xl border border-white/8 bg-black/20 p-3">
                                <div className="mb-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-400">
                                  Turno 1
                                </div>
                                <ShiftEditor
                                  row={a0}
                                  priority={0}
                                  deptId={deptId}
                                  disabled={!!absence}
                                />
                              </div>

                              <div
                                className={cx(
                                  "rounded-xl border border-white/8 bg-black/20 p-3",
                                  !a1 && !showAdv && "hidden",
                                )}
                              >
                                <div className="mb-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-400">
                                  Turno 2
                                </div>
                                <ShiftEditor
                                  row={a1}
                                  priority={1}
                                  deptId={deptId}
                                  disabled={!!absence}
                                />
                              </div>
                            </div>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })
          )}
        </div>
        ) : null}

        {/* micro: nessuna dicitura tecnica */}
        <div className="mt-6 text-xs text-slate-500">
          {deptCol && staffNameCol ? null : null}
        </div>
      </div>
    </div>
  );
}
