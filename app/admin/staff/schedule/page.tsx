"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import { getTenantId, setTenantId } from "@/lib/ops/tenant";
import {
  AlertTriangle,
  BadgeCheck,
  BadgeX,
  Ban,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  MapPin,
  Palmtree,
  Plus,
  Printer,
  RefreshCw,
  Save,
  Search,
  Settings2,
  Sparkles,
  Stethoscope,
    X,
  MessageCircle,
  Copy,
  Paperclip,
  Link2,
  FileText,
    Download,
  Eye,
  EyeOff,
  Layers,
  CheckCircle2,
  XCircle,
} from "lucide-react";

/**
 * Staff Schedule (Enterprise 2026 - V4)
 * - Vista settimana stile Excel (righe=staff, colonne=lun-dom), raggruppata per reparto (ops_departments) con sezioni collassabili
 * - Toggle globale “Tutto aperto” (persistenza localStorage)
 * - Celle: ❌ assenze (MALATTIA/FERIE/RIPOSO), ✅ turni con orari sempre visibili + Ruolo • Area
 * - Opzionale: ● Presente se check-in staff attivo
 * - Print/PDF: ?print=1&mode=settimana|giorno (A4 landscape, bianco, pulito)
 * - Export Excel: CSV UTF-8 BOM, separatore ; (Excel IT)
 * - Mantiene: day view, modali assegnazione/assenze, WhatsApp service orders
 */

type ShiftRow = {
  id: string;
  restaurant_id: string;
  service_date: string; // YYYY-MM-DD
  label: string;
  expected_pax: number | null;
  peak_start: string | null;
  peak_end: string | null;
  notes: string | null;
};

type StaffRow = {
  id: string;
  restaurant_id: string;
  full_name: string;
  phone: string | null;
  roles: string[];
  preferred_area_ids?: string[] | null;
  allowed_area_ids?: string[] | null;
  department_id?: string | null;
  role_id?: string | null;
  job_title?: string | null;
  is_active: boolean;
};

type AreaRow = { id: string; name?: string; label?: string; title?: string; slug?: string };

type AssignmentRow = {
  id: string;
  shift_id: string;
  restaurant_id: string;
  staff_id: string;
  role: string;
  area_id: string | null;
  start_time: string | null;
  end_time: string | null;
  is_floating: boolean;
  priority: number;
  notes: string | null;
};

type DraftSegment = {
  start: string;
  end: string;
  area_id: string; // "" = tutte
};

type StaffDayDraft = {
  seg1: DraftSegment;
  seg2: DraftSegment;
};


type CheckinRow = {
  id: string;
  shift_id: string;
  restaurant_id: string;
  staff_id: string;
  check_in_at: string;
  check_out_at: string | null;
  status: string;
};

type AbsenceKind = "rest" | "sick" | "vacation" | "training" | "other";

type AbsenceRow = {
  id: string;
  restaurant_id: string;
  staff_id: string;
  date_from: string; // YYYY-MM-DD
  date_to: string; // YYYY-MM-DD
  kind: AbsenceKind;
  note: string | null;
  created_at: string;
};

type ResTotals = {
  pax: number;
  adults: number;
  children: number;
};

type OpsDepartmentRow = {
  id: string;
  restaurant_id?: string;
  name: string;
  color: string | null;
  sort_order: number;
  is_active: boolean;
};

type OpsRoleRow = {
  id: string;
  restaurant_id?: string;
  department_id: string | null;
  name: string;
  color: string | null;
  sort_order: number;
  is_active: boolean;
};

type RoleAreaRuleRow = {
  id: string;
  restaurant_id: string;
  role_id: string;
  mode: "ANY" | "ONLY_LIST";
  allowed_area_ids: string[];
};

type ServiceOrderRow = {
  id: string;
  restaurant_id: string;
  service_date: string; // YYYY-MM-DD
  title: string;
  message: string;
  attachment_path: string | null;
  attachment_name: string | null;
  attachment_mime: string | null;
  targets: any;
  created_at: string;
};

type ServiceOrderPayload = {
  service_date: string; // YYYY-MM-DD
  event_type: string;
  pax_adults: number | null;
  pax_children: number | null;
  location_area_id: string | null;
  location_other: string | null;
  event_time: string | null; // HH:MM
  menu: string;
  drinks: string;
  dept_tasks: Record<string, string>; // dept_id -> text
  recommendations: string;
  notes_internal: string; // solo stampa interna
};

function getOrderPayload(row: ServiceOrderRow | null | undefined): ServiceOrderPayload | null {
  if (!row) return null;
  const t = (row as any).targets;
  const payload = t && typeof t === "object" ? (t.payload as any) : null;
  if (!payload || typeof payload !== "object") return null;
  // Best-effort normalize
  const dept_tasks = payload.dept_tasks && typeof payload.dept_tasks === "object" ? payload.dept_tasks : {};
  return {
    service_date: String(payload.service_date || row.service_date || ""),
    event_type: String(payload.event_type || ""),
    pax_adults: payload.pax_adults === null || payload.pax_adults === undefined ? null : Number(payload.pax_adults),
    pax_children: payload.pax_children === null || payload.pax_children === undefined ? null : Number(payload.pax_children),
    location_area_id: payload.location_area_id ? String(payload.location_area_id) : null,
    location_other: payload.location_other ? String(payload.location_other) : null,
    event_time: payload.event_time ? String(payload.event_time) : null,
    menu: String(payload.menu || ""),
    drinks: String(payload.drinks || ""),
    dept_tasks: dept_tasks as Record<string, string>,
    recommendations: String(payload.recommendations || ""),
    notes_internal: String(payload.notes_internal || ""),
  };
}

type ViewMode = "settimana" | "giorno";

type DayStats = {
  date: string;
  hasShift: boolean;
  shiftId?: string;
  planned: number;
  present: number;
  absent: number;
};

function clsx(...xs: Array<string | false | null | undefined>) {
  return xs.filter(Boolean).join(" ");
}

function isoToday() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function parseISODate(d: string): Date {
  // Local-safe parse for YYYY-MM-DD
  const [y, m, day] = d.split("-").map((x) => Number(x));
  return new Date(y, (m || 1) - 1, day || 1, 0, 0, 0, 0);
}

function formatISO(d: Date) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function addDaysISO(iso: string, days: number) {
  const d = parseISODate(iso);
  d.setDate(d.getDate() + days);
  return formatISO(d);
}

function startOfISOWeek(iso: string) {
  const d = parseISODate(iso);
  const day = d.getDay(); // 0=Sun
  const diff = (day === 0 ? -6 : 1) - day; // Monday
  d.setDate(d.getDate() + diff);
  return formatISO(d);
}

function weekDaysFor(start: string) {
  return Array.from({ length: 7 }, (_, i) => addDaysISO(start, i));
}

function dayLabelIT(iso: string) {
  const d = parseISODate(iso);
  const wd = ["Dom", "Lun", "Mar", "Mer", "Gio", "Ven", "Sab"][d.getDay()];
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  return `${wd} ${dd}/${mm}`;
}

function formatISOToIT(v: string | Date) {
  const d = typeof v === "string" ? parseISODate(v) : v;
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yy = d.getFullYear();
  return `${dd}/${mm}/${yy}`;
}

function inRangeISO(day: string, from: string, to: string) {
  return day >= from && day <= to;
}

function safeAreaLabel(a: any) {
  return a?.name ?? a?.label ?? a?.title ?? a?.slug ?? a?.id ?? "Area";
}

function asInt(v: any, fallback = 0) {
  const n = Number(v);
  return Number.isFinite(n) ? Math.trunc(n) : fallback;
}

function decodeAreaValue(v: string) {
  const s = String(v || "");
  if (s.startsWith("name:")) {
    try {
      return decodeURIComponent(s.slice(5));
    } catch {
      return s.slice(5);
    }
  }
  return s;
}

function labelForAreaValue(v: string | null | undefined, areaById?: Map<string, string>) {
  if (!v) return "TUTTE";
  const s = String(v);
  if (s.startsWith("name:")) return decodeAreaValue(s);
  return areaById?.get(s) ?? s;
}

function absenceLabel(k: AbsenceKind) {
  switch (k) {
    case "rest":
      return "RIPOSO";
    case "sick":
      return "MALATTIA";
    case "vacation":
      return "FERIE";
    case "training":
      return "FORMAZIONE";
    default:
      return "ASSENZA";
  }
}

function absenceIcon(k: AbsenceKind) {
  switch (k) {
    case "rest":
      return <Ban className="w-4 h-4" />;
    case "sick":
      return <Stethoscope className="w-4 h-4" />;
    case "vacation":
      return <Palmtree className="w-4 h-4" />;
    default:
      return <BadgeX className="w-4 h-4" />;
  }
}

function absenceBadgeClass(k: AbsenceKind) {
  switch (k) {
    case "rest":
      return "border-slate-400/30 bg-slate-400/10 text-slate-200";
    case "sick":
      return "border-rose-400/30 bg-rose-500/10 text-rose-100";
    case "vacation":
      return "border-amber-400/30 bg-amber-500/10 text-amber-100";
    case "training":
      return "border-cyan-400/30 bg-cyan-500/10 text-cyan-100";
    default:
      return "border-slate-400/30 bg-white/5 text-slate-200";
  }
}

function normalizePhoneForWhatsApp(phone: string) {
  // keeps digits only; if starts with 0, assume IT and prefix 39
  const digits = (phone || "").replace(/[^\d]/g, "");
  if (!digits) return "";
  if (digits.startsWith("00")) return digits.replace(/^00/, "");
  if (digits.startsWith("0")) return `39${digits}`;
  if (digits.startsWith("39")) return digits;
  if (digits.length <= 10) return `39${digits}`;
  return digits;
}

function buildWhatsAppLink(phone: string, message: string) {
  const p = normalizePhoneForWhatsApp(phone);
  if (!p) return "";
  return `https://wa.me/${p}?text=${encodeURIComponent(message || "")}`;
}

function replacePlaceholders(template: string, vars: Record<string, string>) {
  let s = template || "";
  for (const [k, v] of Object.entries(vars)) {
    const re = new RegExp(`\\{${k}\\}`, "g");
    s = s.replace(re, v ?? "");
  }
  return s;
}

function csvEscape(v: string) {
  const s = String(v ?? "");
  const needs = s.includes(";") || s.includes("\n") || s.includes("\r") || s.includes('"');
  if (!needs) return s;
  return `"${s.replace(/"/g, '""')}"`;
}

function ColorDot({ color }: { color?: string | null }) {
  const c = (color || "").trim();
  return (
    <span
      className="inline-block w-2.5 h-2.5 rounded-full border border-white/15"
      style={{ background: c || "rgba(255,255,255,0.22)" }}
      title={c || "auto"}
    />
  );
}

function ModalShell({
  title,
  onClose,
  children,
  wide,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  wide?: boolean;
}) {
  return (
    <div className="fixed inset-0 z-[1000] bg-black/55 backdrop-blur-sm flex items-center justify-center p-4 print:hidden">
      <div
        className={clsx(
          "w-full rounded-3xl border border-white/10 bg-slate-950/95 shadow-[0_0_80px_rgba(0,0,0,0.6)] overflow-hidden",
          wide ? "max-w-6xl" : "max-w-3xl"
        )}
      >
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
          <div className="font-semibold text-slate-50">{title}</div>
          <button
            onClick={onClose}
            className="w-10 h-10 rounded-2xl border border-white/10 bg-white/5 hover:bg-white/10 flex items-center justify-center"
            aria-label="Chiudi"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

function Kpi({
  label,
  value,
  hint,
  icon,
  tone,
}: {
  label: string;
  value: React.ReactNode;
  hint?: string;
  icon?: React.ReactNode;
  tone?: "good" | "warn" | "bad" | "neutral";
}) {
  const toneCls =
    tone === "good"
      ? "border-emerald-400/20 bg-emerald-500/10"
      : tone === "warn"
      ? "border-amber-400/20 bg-amber-500/10"
      : tone === "bad"
      ? "border-rose-400/20 bg-rose-500/10"
      : "border-white/10 bg-white/5";
  return (
    <div className={clsx("rounded-2xl border p-3", toneCls)}>
      <div className="flex items-center justify-between gap-2">
        <div className="text-xs text-slate-300/70">{label}</div>
        {icon ? <div className="opacity-80">{icon}</div> : null}
      </div>
      <div className="mt-1 text-lg font-semibold">{value}</div>
      {hint ? <div className="mt-1 text-xs text-slate-300/60">{hint}</div> : null}
    </div>
  );
}

const LS_ALL_OPEN = "wepax_staff_schedule_all_open_v1";
const LS_DEPT_OPEN = "wepax_staff_schedule_dept_open_v1";
const LS_SHOW_PRESENCE = "wepax_staff_schedule_show_presence_v1";

export default function StaffSchedulePage() {
  const sp = useSearchParams();
  const spDate = sp.get("date") || "";
  const spPrint = sp.get("print") === "1";
  const spMode = (sp.get("mode") || "").toLowerCase();
  const spPrintMode: ViewMode = spMode === "giorno" ? "giorno" : "settimana";

  const spRid = (sp.get("rid") || "").trim();
  const spKind = (sp.get("kind") || "").toLowerCase(); // "schedule" | "order"
  const spAutoprint = (sp.get("autoprint") || "") === "1";
  const spOrderId = (sp.get("orderId") || "").trim();

  const isPrint = spPrint;

  const [tenantId, setTenant] = useState<string | null>(null);
  const [tenantManual, setTenantManual] = useState<string>("");

  const [restaurantName, setRestaurantName] = useState<string>("");

  const [viewMode, setViewMode] = useState<ViewMode>(isPrint ? spPrintMode : "settimana");
  const [date, setDate] = useState<string>(spDate || isoToday());
  const [weekStart, setWeekStart] = useState<string>(startOfISOWeek(spDate || isoToday()));

  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [err, setErr] = useState<string | null>(null);

  // base data
  const [staff, setStaff] = useState<StaffRow[]>([]);
  const [areas, setAreas] = useState<AreaRow[]>([]);
  const [departmentsCfg, setDepartmentsCfg] = useState<OpsDepartmentRow[]>([]);
  const [rolesCfg, setRolesCfg] = useState<OpsRoleRow[]>([]);
  const [rules, setRules] = useState<RoleAreaRuleRow[]>([]);

  // day data
  const [shift, setShift] = useState<ShiftRow | null>(null);
  const [assignments, setAssignments] = useState<AssignmentRow[]>([]);
  const [checkins, setCheckins] = useState<CheckinRow[]>([]);
  const [absences, setAbsences] = useState<AbsenceRow[]>([]);
  const [serviceOrders, setServiceOrders] = useState<ServiceOrderRow[]>([]);

  // week data (for Excel grid)
  const [weekStats, setWeekStats] = useState<DayStats[]>([]);
  const [weekShifts, setWeekShifts] = useState<ShiftRow[]>([]);
  const [weekAssignments, setWeekAssignments] = useState<AssignmentRow[]>([]);
  const [weekAbsences, setWeekAbsences] = useState<AbsenceRow[]>([]);
  const [weekCheckins, setWeekCheckins] = useState<CheckinRow[]>([]);

  const [resTotalsByDate, setResTotalsByDate] = useState<Record<string, ResTotals>>({});
  const [suggestedAreaNames, setSuggestedAreaNames] = useState<string[]>([]);

  // Preferences (localStorage)
  const [allOpen, setAllOpen] = useState<boolean>(true);
  const [openDeptIds, setOpenDeptIds] = useState<Set<string>>(new Set());
  const [showPresence, setShowPresence] = useState<boolean>(false);

  // Filters
  const [staffFilter, setStaffFilter] = useState<string>("");
  const [deptFilterId, setDeptFilterId] = useState<string>("ALL");
  const [onlyUnassigned, setOnlyUnassigned] = useState<boolean>(false);

  // Modals
  const [assignOpen, setAssignOpen] = useState<boolean>(false);
  const [absenceOpen, setAbsenceOpen] = useState<boolean>(false);
  const [serviceOrderOpen, setServiceOrderOpen] = useState<boolean>(false);

  // Assign modal state
  const [staffId, setStaffId] = useState<string>("");
  const [role, setRole] = useState<string>("Cameriere");
  const [areaId, setAreaId] = useState<string>("");
  const [startTime, setStartTime] = useState<string>("");
  const [endTime, setEndTime] = useState<string>("");
  const [isFloating, setIsFloating] = useState<boolean>(false);
  const [priority, setPriority] = useState<number>(100);
  const [notes, setNotes] = useState<string>("");

  // Absence modal state
  const [absenceStaffId, setAbsenceStaffId] = useState<string>("");
  const [absenceKind, setAbsenceKind] = useState<AbsenceKind>("rest");
  const [absenceFrom, setAbsenceFrom] = useState<string>(date);
  const [absenceTo, setAbsenceTo] = useState<string>(date);
  const [absenceNote, setAbsenceNote] = useState<string>("");

  // Service order modal state (scheda evento)
  const [soTitle, setSoTitle] = useState<string>("Ordine di servizio");
  const [soDate, setSoDate] = useState<string>(date);
  const [soEventType, setSoEventType] = useState<string>("");
  const [soPaxAdults, setSoPaxAdults] = useState<string>("");
  const [soPaxChildren, setSoPaxChildren] = useState<string>("");
  const [soLocationAreaId, setSoLocationAreaId] = useState<string>("");
  const [soLocationOther, setSoLocationOther] = useState<string>("");
  const [soEventTime, setSoEventTime] = useState<string>("");
  const [soMenu, setSoMenu] = useState<string>("");
  const [soDrinks, setSoDrinks] = useState<string>("");
  const [soDeptTasks, setSoDeptTasks] = useState<Record<string, string>>({});
  const [soRecommendations, setSoRecommendations] = useState<string>("");
  const [soNotesInternal, setSoNotesInternal] = useState<string>("");

  // Targeting (WhatsApp)
  const [soDeptIds, setSoDeptIds] = useState<Set<string>>(new Set());
  const [soRoleIds, setSoRoleIds] = useState<Set<string>>(new Set());
  const [soOnlyAssigned, setSoOnlyAssigned] = useState<boolean>(true);

  const [soFile, setSoFile] = useState<File | null>(null);
  const [soAttachPath, setSoAttachPath] = useState<string | null>(null);
  const [soAttachName, setSoAttachName] = useState<string | null>(null);
  const [soAttachMime, setSoAttachMime] = useState<string | null>(null);
  const [soAttachUrl, setSoAttachUrl] = useState<string | null>(null);
  const [soUploading, setSoUploading] = useState<boolean>(false);

  const [dayDraft, setDayDraft] = useState<Record<string, StaffDayDraft>>({});
  const [rowBusy, setRowBusy] = useState<string>("");

  const TIME_STEP_MIN = 30;

  const timeOptions = useMemo(() => {
    // Tutte le mezz'ore della giornata (00:00 → 23:30). Valido anche per locali colazione/notturni.
    const out: string[] = [];
    const pad = (n: number) => String(n).padStart(2, "0");
    for (let h = 0; h <= 23; h++) {
      for (const m of [0, 30]) {
        out.push(`${pad(h)}:${pad(m)}`);
      }
    }
    return out;
  }, []);

  const timeStartOptions = timeOptions;
  const timeEndOptions = timeOptions;

  function parseHHMMToMinutes(v: string) {
    const m = String(v || "").match(/^(\d{1,2}):(\d{2})$/);
    if (!m) return NaN;
    const hh = Number(m[1]);
    const mm = Number(m[2]);
    if (!Number.isFinite(hh) || !Number.isFinite(mm)) return NaN;
    return hh * 60 + mm;
  }

  function isValidSegment(start: string, end: string) {
    if (!start || !end) return false;
    const a = parseHHMMToMinutes(start);
    const b = parseHHMMToMinutes(end);
    if (!Number.isFinite(a) || !Number.isFinite(b)) return false;
    if (a === b) return false;
    // consenti turni oltre mezzanotte: durata = (b-a) mod 1440
    const dur = b > a ? b - a : b + 1440 - a;
    return dur >= TIME_STEP_MIN && dur <= 18 * 60;
  }

  // TS compiler guard (avoid TS2589)
  const sb: any = supabase as any;

  // read tenant + prefs
  useEffect(() => {
    const ridCookie = getTenantId();
    const rid = ridCookie || (spRid ? spRid : null);

    // In print/deep-link flows we allow passing rid via querystring.
    if (!ridCookie && spRid) {
      try {
        setTenantId(spRid);
      } catch {}
    }

    setTenant(rid);
    setTenantManual(rid ?? "");

    try {
      const all = localStorage.getItem(LS_ALL_OPEN);
      if (all != null) setAllOpen(all === "1");
      const dept = localStorage.getItem(LS_DEPT_OPEN);
      if (dept) {
        const arr = JSON.parse(dept);
        if (Array.isArray(arr)) setOpenDeptIds(new Set(arr.map(String)));
      }
      const pres = localStorage.getItem(LS_SHOW_PRESENCE);
      if (pres != null) setShowPresence(pres === "1");
    } catch {}
  }, []);

  // Sync service order date when opening modal / changing selected day
  useEffect(() => {
    if (serviceOrderOpen) {
      setSoDate(date);
    }
  }, [serviceOrderOpen, date]);



  // keep date in sync with url param (print or deep link)
  useEffect(() => {
    if (spDate && spDate !== date) setDate(spDate);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spDate]);

  // keep weekStart in sync
  useEffect(() => {
    const ws = startOfISOWeek(date);
    if (ws !== weekStart) setWeekStart(ws);
    setAbsenceFrom((v) => (v ? v : date));
    setAbsenceTo((v) => (v ? v : date));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date]);


  // reset + seed day planner draft for the selected day
  useEffect(() => {
    if (viewMode !== "giorno") return;
    setDayDraft({});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date, viewMode]);

  useEffect(() => {
    if (viewMode !== "giorno") return;
    setDayDraft((prev) => {
      if (Object.keys(prev).length > 0) return prev;

      const byStaff = new Map<string, AssignmentRow[]>();
      for (const a of assignments) {
        if (!byStaff.has(a.staff_id)) byStaff.set(a.staff_id, []);
        byStaff.get(a.staff_id)!.push(a);
      }
      for (const [, arr] of byStaff) {
        arr.sort((a, b) => String(a.start_time || "99:99").localeCompare(String(b.start_time || "99:99")));
      }

      const next: Record<string, StaffDayDraft> = {};
      for (const s of staff) {
        if (!s.is_active) continue;
        const arr = byStaff.get(s.id) || [];
        const a1 = arr[0] || null;
        const a2 = arr[1] || null;
        next[s.id] = {
          seg1: {
            start: a1?.start_time || "",
            end: a1?.end_time || "",
            area_id: a1?.area_id || "",
          },
          seg2: {
            start: a2?.start_time || "",
            end: a2?.end_time || "",
            area_id: a2?.area_id || "",
          },
        };
      }
      return next;
    });
  }, [viewMode, date, assignments, staff]);


  // print auto-trigger (print view only), guarded against React StrictMode double-mount
  useEffect(() => {
    if (!isPrint || !spAutoprint) return;

    let allow = true;
    try {
      const key = `wepax_staff_schedule_autoprint_once:${window.location.pathname}?${window.location.search}`;
      if (sessionStorage.getItem(key) === "1") allow = false;
      else sessionStorage.setItem(key, "1");
    } catch {}

    if (!allow || !spAutoprint) return;

    const t = window.setTimeout(() => {
      try {
        window.focus?.();
        window.print();
      } catch {
        // swallow: avoid breaking UI if print fails
      }
    }, 120);

    return () => window.clearTimeout(t);
  }, [isPrint]);

  // persist prefs
  useEffect(() => {
    try {
      localStorage.setItem(LS_ALL_OPEN, allOpen ? "1" : "0");
    } catch {}
  }, [allOpen]);
  useEffect(() => {
    try {
      localStorage.setItem(LS_DEPT_OPEN, JSON.stringify(Array.from(openDeptIds)));
    } catch {}
  }, [openDeptIds]);
  useEffect(() => {
    try {
      localStorage.setItem(LS_SHOW_PRESENCE, showPresence ? "1" : "0");
    } catch {}
  }, [showPresence]);

  const weekDays = useMemo(() => weekDaysFor(weekStart), [weekStart]);

  const deptById = useMemo(() => {
    const m = new Map<string, OpsDepartmentRow>();
    for (const d of departmentsCfg) m.set(d.id, d);
    return m;
  }, [departmentsCfg]);

  const roleById = useMemo(() => {
    const m = new Map<string, OpsRoleRow>();
    for (const r of rolesCfg) m.set(r.id, r);
    return m;
  }, [rolesCfg]);

  const ruleByRoleId = useMemo(() => {
    const m = new Map<string, RoleAreaRuleRow>();
    for (const rr of rules) m.set(rr.role_id, rr);
    return m;
  }, [rules]);

  const staffById = useMemo(() => {
    const m = new Map<string, StaffRow>();
    for (const s of staff) m.set(s.id, s);
    return m;
  }, [staff]);

  const areaById = useMemo(() => {
    const m = new Map<string, string>();
    for (const a of areas) m.set(a.id, safeAreaLabel(a));
    return m;
  }, [areas]);

  const areaSelectExtras = useMemo(() => {
    // Nomi area "suggestiti" (da prenotazioni/config) che potrebbero non esistere ancora in restaurant_areas.
    const set = new Set<string>();
    for (const n of suggestedAreaNames) {
      const s = String(n || "").trim();
      if (s) set.add(s);
    }
    // evita duplicati (case-insensitive) rispetto alle aree già esistenti
    const existing = new Set<string>(areas.map((a) => String(safeAreaLabel(a)).trim().toLowerCase()));
    return Array.from(set)
      .filter((n) => !existing.has(String(n).toLowerCase()))
      .sort((a, b) => a.localeCompare(b, "it"));
  }, [suggestedAreaNames, areas]);

  async function ensureAreaId(areaValue: string | null | undefined): Promise<string | null> {
    const v = String(areaValue || "");
    if (!v) return null;
    if (!tenantId) return null;

    // già un id
    if (!v.startsWith("name:")) return v;

    const name = decodeAreaValue(v).trim();
    if (!name) return null;

    const existing = areas.find((a) => String(safeAreaLabel(a)).trim().toLowerCase() === name.toLowerCase());
    if (existing) return existing.id;

    // crea al volo
    try {
      const ins = await sb
        .from("restaurant_areas")
        .insert({ restaurant_id: tenantId, name })
        .select("id,name,restaurant_id,created_at,updated_at,max_tables")
        .maybeSingle();

      if (!ins?.error && ins?.data?.id) {
        const row = ins.data as any;
        setAreas((prev) => [...prev, row]);
        return String(row.id);
      }
    } catch {}

    return null;
  }

  const assignedSet = useMemo(() => {
    const set = new Set<string>();
    for (const a of assignments) set.add(a.staff_id);
    return set;
  }, [assignments]);

  const presentSet = useMemo(() => {
    const set = new Set<string>();
    for (const c of checkins) if (!c.check_out_at) set.add(c.staff_id);
    return set;
  }, [checkins]);

  const absentSet = useMemo(() => {
    const set = new Set<string>();
    for (const a of absences) if (inRangeISO(date, a.date_from, a.date_to)) set.add(a.staff_id);
    return set;
  }, [absences, date]);

  const plannedCount = assignments.length;
  const presentCount = presentSet.size;
  const absentCount = absentSet.size;

  const shiftLabel = shift?.label ?? "Servizio";
  const fasciaPunta =
    shift?.peak_start && shift?.peak_end
      ? `${shift.peak_start}–${shift.peak_end}`
      : shift?.peak_start ?? shift?.peak_end ?? "—";

  const printableAssignments = useMemo(() => {
    const rows = assignments.slice();
    rows.sort((a, b) => {
      const areaA = a.area_id ? areaById.get(a.area_id) ?? a.area_id : "TUTTE";
      const areaB = b.area_id ? areaById.get(b.area_id) ?? b.area_id : "TUTTE";
      if (areaA !== areaB) return areaA.localeCompare(areaB);
      if (a.role !== b.role) return a.role.localeCompare(b.role);
      const nameA = staffById.get(a.staff_id)?.full_name ?? a.staff_id;
      const nameB = staffById.get(b.staff_id)?.full_name ?? b.staff_id;
      return nameA.localeCompare(nameB);
    });
    return rows;
  }, [assignments, areaById, staffById]);

  const orderToPrint = useMemo(() => {
    if (!serviceOrders || serviceOrders.length === 0) return null;
    const byId = serviceOrders.find((o) => o.id === spOrderId);
    return byId || serviceOrders[0] || null;
  }, [serviceOrders, spOrderId]);


  // Week maps for grid
  const weekShiftByDate = useMemo(() => {
    const m = new Map<string, ShiftRow>();
    for (const s of weekShifts) m.set(s.service_date, s);
    return m;
  }, [weekShifts]);

  const weekAssignByDateStaff = useMemo(() => {
    // date -> staff -> assignments[]
    const out = new Map<string, Map<string, AssignmentRow[]>>();
    for (const d of weekDays) out.set(d, new Map());
    const shiftIdToDate = new Map<string, string>();
    for (const s of weekShifts) shiftIdToDate.set(s.id, s.service_date);
    for (const a of weekAssignments) {
      const day = shiftIdToDate.get(a.shift_id);
      if (!day) continue;
      if (!out.has(day)) out.set(day, new Map());
      const sm = out.get(day)!;
      if (!sm.has(a.staff_id)) sm.set(a.staff_id, []);
      sm.get(a.staff_id)!.push(a);
    }
    // stable sort inside
    for (const [, sm] of out) {
      for (const [, arr] of sm) {
        arr.sort((x, y) => (x.start_time ?? "").localeCompare(y.start_time ?? "") || (x.role ?? "").localeCompare(y.role ?? ""));
      }
    }
    return out;
  }, [weekAssignments, weekShifts, weekDays]);

  const weekAbsenceByDateStaff = useMemo(() => {
    const out = new Map<string, Map<string, AbsenceRow>>();
    for (const d of weekDays) out.set(d, new Map());
    for (const a of weekAbsences) {
      for (const d of weekDays) {
        if (!inRangeISO(d, a.date_from, a.date_to)) continue;
        const sm = out.get(d)!;
        if (!sm.has(a.staff_id)) sm.set(a.staff_id, a);
      }
    }
    return out;
  }, [weekAbsences, weekDays]);

  const weekPresentByShiftStaff = useMemo(() => {
    const out = new Map<string, Set<string>>(); // shiftId -> staffIds present
    for (const c of weekCheckins) {
      if (c.check_out_at) continue;
      if (!out.has(c.shift_id)) out.set(c.shift_id, new Set());
      out.get(c.shift_id)!.add(c.staff_id);
    }
    return out;
  }, [weekCheckins]);

  // Filtered staff for list/grid
  const filteredStaff = useMemo(() => {
    const qq = staffFilter.trim().toLowerCase();
    return staff
      .filter((s) => s.is_active)
      .filter((s) => {
        if (deptFilterId === "ALL") return true;
        if (deptFilterId === "NONE") return !s.department_id;
        return (s.department_id ?? "") === deptFilterId;
      })
      .filter((s) => {
        if (!qq) return true;
        const dept = s.department_id ? deptById.get(s.department_id)?.name ?? "" : "";
        const ro = s.role_id ? roleById.get(s.role_id)?.name ?? "" : "";
        const hay = `${s.full_name} ${s.phone ?? ""} ${s.job_title ?? ""} ${dept} ${ro}`.toLowerCase();
        return hay.includes(qq);
      })
      .filter((s) => {
        if (!onlyUnassigned) return true;
        return !assignedSet.has(s.id);
      })
      .sort((a, b) => (a.full_name ?? "").localeCompare(b.full_name ?? ""));
  }, [staff, staffFilter, deptFilterId, onlyUnassigned, assignedSet, deptById, roleById]);

  const staffByDept = useMemo(() => {
    const groups = new Map<string, StaffRow[]>();
    for (const s of filteredStaff) {
      const key = s.department_id || "NONE";
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(s);
    }
    // Ensure stable ordering in each group
    for (const [, arr] of groups) {
      arr.sort((a, b) => (a.full_name ?? "").localeCompare(b.full_name ?? ""));
    }
    return groups;
  }, [filteredStaff]);

  const deptSections = useMemo(() => {
    const base = (departmentsCfg || [])
      .filter((d) => d.is_active)
      .slice()
      .sort((a, b) => (a.sort_order ?? 100) - (b.sort_order ?? 100) || a.name.localeCompare(b.name));
    const sections: Array<{ id: string; name: string; color: string | null; count: number }> = [];
    for (const d of base) {
      const count = staffByDept.get(d.id)?.length ?? 0;
      if (deptFilterId !== "ALL" && deptFilterId !== d.id) {
        // hide if filtered on another dept
      } else {
        sections.push({ id: d.id, name: d.name, color: d.color, count });
      }
    }
    const noneCount = staffByDept.get("NONE")?.length ?? 0;
    if ((deptFilterId === "ALL" || deptFilterId === "NONE") && noneCount > 0) {
      sections.push({ id: "NONE", name: "Senza reparto", color: null, count: noneCount });
    }
    // If no departments configured, fall back to a single section.
    if (sections.length === 0) {
      const count = filteredStaff.length;
      sections.push({ id: "ALL_FALLBACK", name: "Staff", color: null, count });
    }
    return sections;
  }, [departmentsCfg, staffByDept, deptFilterId, filteredStaff.length]);

  // ======================================
  // Data loaders
  // ======================================

  function isMissingRelation(msg: string) {
    const s = (msg || "").toLowerCase();
    return s.includes("does not exist") || s.includes("42p01") || s.includes("relation");
  }

  async function loadRestaurantName(rid: string) {
    try {
      const res = await sb.from("restaurants").select("name,title,restaurant_name").eq("id", rid).maybeSingle();
      if (!res?.error && res?.data) {
        const n = (res.data.name ?? res.data.title ?? res.data.restaurant_name) as string | null;
        if (n && String(n).trim()) setRestaurantName(String(n));
      }
    } catch {}
  }

  async function loadBase(rid: string) {
    setErr(null);

    const [sRes, aRes, dRes, rRes, ruleRes] = await Promise.all([
      sb.from("staff_people").select("*").eq("restaurant_id", rid).order("full_name", { ascending: true }),
      sb.from("restaurant_areas").select("*").eq("restaurant_id", rid).order("name", { ascending: true }),
      sb.from("ops_departments").select("*").eq("restaurant_id", rid).order("sort_order", { ascending: true }).order("name", { ascending: true }),
      sb.from("ops_roles").select("*").eq("restaurant_id", rid).order("sort_order", { ascending: true }).order("name", { ascending: true }),
      sb.from("ops_role_area_rules").select("*").eq("restaurant_id", rid),
    ]);

    if (sRes.error) setErr(sRes.error.message);
    if (aRes.error) setErr(aRes.error.message);
    if (dRes.error) setErr(dRes.error.message);
    if (rRes.error) setErr(rRes.error.message);
    if (ruleRes.error && !isMissingRelation(ruleRes.error.message)) setErr(ruleRes.error.message);

    setStaff(((sRes.data as any) ?? []) as StaffRow[]);
    setAreas(((aRes.data as any) ?? []) as AreaRow[]);
    setDepartmentsCfg(((dRes.data as any) ?? []) as OpsDepartmentRow[]);
    setRolesCfg(((rRes.data as any) ?? []) as OpsRoleRow[]);
    setRules(((ruleRes.data as any) ?? []) as RoleAreaRuleRow[]);
  }

  async function loadWeek(rid: string, start: string) {
    try {
      const end = addDaysISO(start, 6);
      const shiftsRes = await sb
        .from("service_shifts")
        .select("*")
        .eq("restaurant_id", rid)
        .gte("service_date", start)
        .lte("service_date", end)
        .order("service_date", { ascending: true });

      if (shiftsRes.error) {
        setErr(shiftsRes.error.message);
        setWeekStats([]);
        setWeekShifts([]);
        setWeekAssignments([]);
        setWeekAbsences([]);
        setWeekCheckins([]);
        return;
      }

      const shifts = (((shiftsRes.data as any) ?? []) as ShiftRow[]).slice();
      setWeekShifts(shifts);

      // Totali prenotazioni (auto-coperti) + aree suggerite
      try {
        const resv = await sb
          .from("reservations")
          .select("date,pax,guest_adults,guest_children,adults,children,area")
          .eq("restaurant_id", rid)
          .gte("date", start)
          .lte("date", end);

        if (!resv.error && Array.isArray(resv.data)) {
          const totals: Record<string, ResTotals> = {};
          const areaSet = new Set<string>();
          for (const r of resv.data as any[]) {
            const d = String(r?.date || "").slice(0, 10);
            if (!d) continue;

            const ad = asInt(r?.guest_adults ?? r?.adults, 0);
            const ch = asInt(r?.guest_children ?? r?.children, 0);
            const pax = ad + ch > 0 ? ad + ch : asInt(r?.pax, 0);

            const t = totals[d] ?? { pax: 0, adults: 0, children: 0 };
            t.pax += pax;
            t.adults += ad;
            t.children += ch;
            totals[d] = t;

            const areaName = String(r?.area || "").trim();
            if (areaName) areaSet.add(areaName);
          }
          setResTotalsByDate(totals);
          setSuggestedAreaNames(Array.from(areaSet).sort((a, b) => a.localeCompare(b, "it")));
        }
      } catch {}

      const shiftIdByDate = new Map<string, string>();
      const shiftIds: string[] = [];
      for (const s of shifts) {
        shiftIdByDate.set(s.service_date, s.id);
        shiftIds.push(s.id);
      }

      const [assRes, chkRes, absRes] = await Promise.all([
        shiftIds.length
          ? sb.from("service_shift_assignments").select("*").eq("restaurant_id", rid).in("shift_id", shiftIds)
          : Promise.resolve({ data: [], error: null }),
        shiftIds.length
          ? sb.from("service_shift_checkins").select("*").eq("restaurant_id", rid).in("shift_id", shiftIds)
          : Promise.resolve({ data: [], error: null }),
        sb
          .from("staff_absences")
          .select("*")
          .eq("restaurant_id", rid)
          .lte("date_from", end)
          .gte("date_to", start),
      ]);

      if (assRes.error) setErr(assRes.error.message);
      if (chkRes.error) setErr(chkRes.error.message);
      if (absRes.error && !isMissingRelation(absRes.error.message)) setErr(absRes.error.message);

      const weekAss = (((assRes.data as any) ?? []) as AssignmentRow[]).slice();
      const weekChk = (((chkRes.data as any) ?? []) as CheckinRow[]).slice();
      const weekAbs = (((absRes.data as any) ?? []) as AbsenceRow[]).slice();

      setWeekAssignments(weekAss);
      setWeekCheckins(weekChk);
      setWeekAbsences(weekAbs);

      // stats per day
      const byShiftId = new Map<string, { planned: number; present: Set<string> }>();
      for (const a of weekAss) {
        if (!byShiftId.has(a.shift_id)) byShiftId.set(a.shift_id, { planned: 0, present: new Set() });
        byShiftId.get(a.shift_id)!.planned += 1;
      }
      for (const c of weekChk) {
        if (!byShiftId.has(c.shift_id)) byShiftId.set(c.shift_id, { planned: 0, present: new Set() });
        if (!c.check_out_at) byShiftId.get(c.shift_id)!.present.add(c.staff_id);
      }

      const days = weekDaysFor(start);
      const stats: DayStats[] = days.map((d) => {
        const shiftId = shiftIdByDate.get(d);
        const dayAbs = weekAbs.filter((a) => inRangeISO(d, a.date_from, a.date_to));
        const absent = new Set(dayAbs.map((a) => a.staff_id)).size;
        const planned = shiftId ? byShiftId.get(shiftId)?.planned ?? 0 : 0;
        const present = shiftId ? byShiftId.get(shiftId)?.present.size ?? 0 : 0;
        return { date: d, hasShift: !!shiftId, shiftId, planned, present, absent };
      });

      setWeekStats(stats);
    } catch (e: any) {
      setErr(e?.message ?? "Errore caricamento settimana");
    }
  }

  async function loadAllDay(rid: string, day: string) {
    setLoading(true);
    setErr(null);

    try {
      const shiftRes = await sb
        .from("service_shifts")
        .select("*")
        .eq("restaurant_id", rid)
        .eq("service_date", day)
        .maybeSingle();

      if (shiftRes.error && !isMissingRelation(shiftRes.error.message)) setErr(shiftRes.error.message);

      const shiftRow = (shiftRes.data as any) ? ((shiftRes.data as any) as ShiftRow) : null;
      setShift(shiftRow);

      const shiftId = shiftRow?.id ?? null;

      const [assRes, chkRes, absRes, soRes] = await Promise.all([
        shiftId
          ? sb.from("service_shift_assignments").select("*").eq("restaurant_id", rid).eq("shift_id", shiftId)
          : Promise.resolve({ data: [], error: null }),
        shiftId
          ? sb.from("service_shift_checkins").select("*").eq("restaurant_id", rid).eq("shift_id", shiftId)
          : Promise.resolve({ data: [], error: null }),
        sb.from("staff_absences").select("*").eq("restaurant_id", rid).lte("date_from", day).gte("date_to", day),
        sb.from("ops_service_orders").select("*").eq("restaurant_id", rid).eq("service_date", day).order("created_at", { ascending: false }),
      ]);

      if (assRes.error) setErr(assRes.error.message);
      if (chkRes.error) setErr(chkRes.error.message);
      if (absRes.error && !isMissingRelation(absRes.error.message)) setErr(absRes.error.message);
      if (soRes.error && !isMissingRelation(soRes.error.message)) setErr(soRes.error.message);

      setAssignments((((assRes.data as any) ?? []) as AssignmentRow[]).slice());
      setCheckins((((chkRes.data as any) ?? []) as CheckinRow[]).slice());
      setAbsences((((absRes.data as any) ?? []) as AbsenceRow[]).slice());
      setServiceOrders((((soRes.data as any) ?? []) as ServiceOrderRow[]).slice());
    } catch (e: any) {
      setErr(e?.message ?? "Errore caricamento giorno");
    } finally {
      setLoading(false);
    }
  }

  // initial load / reload
  useEffect(() => {
    if (!tenantId) {
      setLoading(false);
      return;
    }
    loadRestaurantName(tenantId);
    loadBase(tenantId).then(() => {
      // after base load, set dept open defaults
      try {
        if (isPrint) return;
        if (allOpen) {
          const all = (departmentsCfg || []).filter((d) => d.is_active).map((d) => d.id);
          setOpenDeptIds(new Set(all));
        } else {
          // if nothing saved, open first
          if (openDeptIds.size === 0) {
            const first = (departmentsCfg || []).filter((d) => d.is_active).sort((a, b) => (a.sort_order ?? 100) - (b.sort_order ?? 100))[0];
            if (first) setOpenDeptIds(new Set([first.id]));
          }
        }
      } catch {}
    });

    loadWeek(tenantId, weekStart);
    if (viewMode === "giorno") loadAllDay(tenantId, date);
    else setLoading(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tenantId, date, weekStart, viewMode]);

  // =========================
  // Actions
  // =========================

  function TenantGate() {
    if (tenantId) return null;
    return (
      <div className="mt-4 rounded-2xl border border-amber-400/20 bg-amber-950/10 p-4 print:hidden">
        <div className="text-sm text-amber-200/90 font-semibold">Imposta ristorante (tenant)</div>
        <p className="text-xs text-amber-200/80 mt-1">
          Non trovo <code>active-restaurant-id</code>. Incolla l’UUID del ristorante e salva.
        </p>
        <div className="mt-3 flex items-center gap-2">
          <input
            value={tenantManual}
            onChange={(e) => setTenantManual(e.target.value)}
            placeholder="UUID ristorante"
            className="w-full max-w-xl rounded-xl bg-slate-950/60 border border-white/10 px-3 py-2 text-sm outline-none focus:border-cyan-300/40"
          />
          <button
            onClick={async () => {
              const v = tenantManual.trim();
              if (!v) return;
              setTenantId(v);
              setTenant(v);
              await loadBase(v);
              await loadWeek(v, weekStart);
              if (viewMode === "giorno") await loadAllDay(v, date);
            }}
            className="rounded-xl bg-amber-500/20 hover:bg-amber-500/25 border border-amber-400/30 px-3 py-2 text-sm font-semibold"
          >
            Salva
          </button>
        </div>
      </div>
    );
  }

  function goPrevWeek() {
    const d = addDaysISO(weekStart, -7);
    setDate(d);
    setViewMode("settimana");
  }
  function goNextWeek() {
    const d = addDaysISO(weekStart, 7);
    setDate(d);
    setViewMode("settimana");
  }
  function goToday() {
    setDate(isoToday());
  }
  function goDay(d: string) {
    setDate(d);
    setViewMode("giorno");
  }

  async function ensureShift(): Promise<ShiftRow | null> {
    if (!tenantId) return null;
    setSaving(true);
    setErr(null);
    try {
      const payload: any = {
        restaurant_id: tenantId,
        service_date: date,
        label: (shift?.label || "Servizio").trim(),
        expected_pax: (resTotalsByDate[date]?.pax ?? null),
        peak_start: shift?.peak_start ?? null,
        peak_end: shift?.peak_end ?? null,
        notes: shift?.notes ?? null,
      };

      const res = await sb.from("service_shifts").upsert(payload, { onConflict: "restaurant_id,service_date" }).select("*").single();
      if (res.error) {
        setErr(res.error.message);
        return null;
      }
      const row = res.data as ShiftRow;
      setShift(row);
      return row;
    } catch (e: any) {
      setErr(e?.message ?? "Errore creazione servizio");
      return null;
    } finally {
      setSaving(false);
    }
  }

  function resetAssignModal() {
    setStaffId("");
    setRole("Cameriere");
    setAreaId("");
    setStartTime("");
    setEndTime("");
    setIsFloating(false);
    setPriority(100);
    setNotes("");
  }

  function openAssign(prefStaffId?: string, prefDay?: string) {
    // optional: jump to day first (keeps workflow consistent)
    if (prefDay) setDate(prefDay);
    setAssignOpen(true);
    if (prefStaffId) setStaffId(prefStaffId);
  }

  function openAbsence(prefStaffId?: string, prefDay?: string) {
    if (prefDay) {
      setAbsenceFrom(prefDay);
      setAbsenceTo(prefDay);
    } else {
      setAbsenceFrom(date);
      setAbsenceTo(date);
    }
    setAbsenceStaffId(prefStaffId || "");
    setAbsenceKind("rest");
    setAbsenceNote("");
    setAbsenceOpen(true);
  }

  async function saveAssignment() {
    if (!tenantId) return;
    setErr(null);
    setSaving(true);
    try {
      const sh = shift?.id ? shift : await ensureShift();
      if (!sh?.id) return;

      const s = staffById.get(staffId);
      if (!s) {
        setErr("Seleziona una persona");
        return;
      }

      const payload: any = {
        restaurant_id: tenantId,
        shift_id: sh.id,
        staff_id: staffId,
        role: (role || "Staff").trim(),
        area_id: areaId ? areaId : null,
        start_time: startTime ? startTime : null,
        end_time: endTime ? endTime : null,
        is_floating: !!isFloating,
        priority: Number.isFinite(Number(priority)) ? Number(priority) : 100,
        notes: notes.trim() || null,
      };

      const res = await sb.from("service_shift_assignments").insert(payload).select("*").single();
      if (res.error) {
        setErr(res.error.message);
        return;
      }

      resetAssignModal();
      setAssignOpen(false);
      await loadAllDay(tenantId, date);
      await loadWeek(tenantId, weekStart);
    } catch (e: any) {
      setErr(e?.message ?? "Errore salvataggio turno");
    } finally {
      setSaving(false);
    }
  }

  async function deleteAssignment(id: string) {
    if (!tenantId) return;
    if (!confirm("Rimuovere questo turno?")) return;
    setErr(null);
    setSaving(true);
    try {
      const res = await sb.from("service_shift_assignments").delete().eq("id", id);
      if (res.error) {
        setErr(res.error.message);
        return;
      }
      await loadAllDay(tenantId, date);
      await loadWeek(tenantId, weekStart);
    } catch (e: any) {
      setErr(e?.message ?? "Errore rimozione turno");
    } finally {
      setSaving(false);
    }
  }

  async function toggleCheckin(staff_id: string) {
    if (!tenantId) return;
    if (!shift?.id) {
      await ensureShift();
      return;
    }
    setErr(null);
    setSaving(true);
    try {
      const existing = checkins.find((c) => c.staff_id === staff_id && !c.check_out_at);
      if (existing) {
        const res = await sb.from("service_shift_checkins").update({ check_out_at: new Date().toISOString(), status: "out" }).eq("id", existing.id).select("*");
        if (res.error) setErr(res.error.message);
      } else {
        const payload: any = {
          restaurant_id: tenantId,
          shift_id: shift.id,
          staff_id,
          check_in_at: new Date().toISOString(),
          check_out_at: null,
          status: "in",
        };
        const res = await sb.from("service_shift_checkins").insert(payload).select("*");
        if (res.error) setErr(res.error.message);
      }
      await loadAllDay(tenantId, date);
      await loadWeek(tenantId, weekStart);
    } catch (e: any) {
      setErr(e?.message ?? "Errore check-in");
    } finally {
      setSaving(false);
    }
  }

  async function saveAbsence() {
    if (!tenantId) return;
    setErr(null);
    setSaving(true);
    try {
      if (!absenceStaffId) {
        setErr("Seleziona una persona");
        return;
      }
      if (!absenceFrom || !absenceTo) {
        setErr("Seleziona le date");
        return;
      }
      const payload: any = {
        restaurant_id: tenantId,
        staff_id: absenceStaffId,
        date_from: absenceFrom,
        date_to: absenceTo,
        kind: absenceKind,
        note: absenceNote.trim() || null,
      };
      const res = await sb.from("staff_absences").insert(payload).select("*").single();
      if (res.error) {
        setErr(res.error.message);
        return;
      }
      setAbsenceOpen(false);
      await loadAllDay(tenantId, date);
      await loadWeek(tenantId, weekStart);
    } catch (e: any) {
      setErr(e?.message ?? "Errore salvataggio assenza");
    } finally {
      setSaving(false);
    }
  }

  
  async function saveDayRow(staffId: string) {
    if (!tenantId) return;
    setErr(null);
    setRowBusy(staffId);
    try {
      const sh = shift?.id ? shift : await ensureShift();
      if (!sh?.id) return;

      if (absentSet.has(staffId)) {
        setErr("Questo staff è segnato assente: rimuovi l'assenza per inserire turni.");
        return;
      }

      const d = dayDraft[staffId];
      if (!d) return;

      // 1) rimuovi tutto per quel giorno (doppio turno = 2 righe in DB)
      const del = await sb
        .from("service_shift_assignments")
        .delete()
        .eq("restaurant_id", tenantId)
        .eq("shift_id", sh.id)
        .eq("staff_id", staffId);

      if (del.error) {
        setErr(del.error.message);
        return;
      }

      const s = staffById.get(staffId);
      const roleName =
        (s?.role_id ? roleById.get(s.role_id)?.name : null) || s?.job_title || "Staff";

      const payloads: any[] = [];
      const pushSeg = async (seg: DraftSegment) => {
        if (!isValidSegment(seg.start, seg.end)) return;
        const resolvedAreaId = await ensureAreaId(seg.area_id);
        payloads.push({
          restaurant_id: tenantId,
          shift_id: sh.id,
          staff_id: staffId,
          role: roleName,
          area_id: resolvedAreaId,
          start_time: seg.start,
          end_time: seg.end,
          is_floating: !resolvedAreaId,
          priority: 100,
          notes: null,
        });
      };
      await pushSeg(d.seg1);
      await pushSeg(d.seg2);

      if (payloads.length) {
        const ins = await sb.from("service_shift_assignments").insert(payloads);
        if (ins.error) {
          setErr(ins.error.message);
          return;
        }
      }

      await loadAllDay(tenantId, date);
      await loadWeek(tenantId, weekStart);
      // re-seed draft after reload
      setDayDraft({});
    } catch (e: any) {
      setErr(e?.message ?? "Errore salvataggio turni");
    } finally {
      setRowBusy("");
    }
  }

  function setDraftValue(staffId: string, which: "seg1" | "seg2", key: keyof DraftSegment, value: string) {
    setDayDraft((prev) => {
      const cur = prev[staffId] || {
        seg1: { start: "", end: "", area_id: "" },
        seg2: { start: "", end: "", area_id: "" },
      };
      return {
        ...prev,
        [staffId]: {
          ...cur,
          [which]: { ...cur[which], [key]: value },
        },
      };
    });
  }

  function clearDayRow(staffId: string) {
    setDayDraft((prev) => ({
      ...prev,
      [staffId]: {
        seg1: { start: "", end: "", area_id: "" },
        seg2: { start: "", end: "", area_id: "" },
      },
    }));
  }

async function deleteAbsence(id: string) {
    if (!tenantId) return;
    if (!confirm("Eliminare questa assenza?")) return;
    setErr(null);
    setSaving(true);
    try {
      const res = await sb.from("staff_absences").delete().eq("id", id);
      if (res.error) setErr(res.error.message);
      await loadAllDay(tenantId, date);
      await loadWeek(tenantId, weekStart);
    } catch (e: any) {
      setErr(e?.message ?? "Errore rimozione assenza");
    } finally {
      setSaving(false);
    }
  }

  function effectiveAreasForStaff(s: StaffRow): AreaRow[] {
    const override = (s.allowed_area_ids || []).filter(Boolean);
    if (override.length > 0) {
      return areas.filter((a) => override.includes(a.id));
    }
    if (s.role_id) {
      const rule = ruleByRoleId.get(s.role_id);
      if (rule?.mode === "ONLY_LIST" && Array.isArray(rule.allowed_area_ids) && rule.allowed_area_ids.length > 0) {
        return areas.filter((a) => rule.allowed_area_ids.includes(a.id));
      }
    }
    return areas;
  }

  function openPrint(kind: "schedule" | "order" = "schedule", extra?: Record<string, string>) {
    const params = new URLSearchParams();
    params.set("print", "1");
    params.set("mode", viewMode);
    params.set("date", date);
    if (tenantId) params.set("rid", tenantId);
    params.set("kind", kind);
    // no auto-print by default: evita schermate bianche e errori "callback non runnable"
    if (extra) {
      for (const [k, v] of Object.entries(extra)) params.set(k, v);
    }
    const url = `${window.location.pathname}?${params.toString()}`;
    window.open(url, "_blank", "noopener,noreferrer");
  }

  
  function numOrNull(v: string): number | null {
    const n = Number(String(v || "").replace(",", "."));
    return Number.isFinite(n) ? n : null;
  }

  function orderLocationLabel(payload: ServiceOrderPayload): string {
    const a =
      payload.location_area_id && areaById.get(payload.location_area_id)
        ? (areaById.get(payload.location_area_id) as any)?.name ??
          (areaById.get(payload.location_area_id) as any)?.label ??
          payload.location_area_id
        : "";
    const other = (payload.location_other || "").trim();
    if (a && other) return `${a} • ${other}`;
    return a || other || "—";
  }

  function buildOrderPayloadFromState(): ServiceOrderPayload {
    const dept_tasks: Record<string, string> = {};
    for (const d of (departmentsCfg || []).filter((x) => x.is_active)) {
      const t = (soDeptTasks[d.id] || "").trim();
      if (t) dept_tasks[d.id] = t;
    }
    return {
      service_date: soDate || date,
      event_type: (soEventType || "").trim(),
      pax_adults: numOrNull(soPaxAdults),
      pax_children: numOrNull(soPaxChildren),
      location_area_id: soLocationAreaId || null,
      location_other: (soLocationOther || "").trim() || null,
      event_time: (soEventTime || "").trim() || null,
      menu: (soMenu || "").trim(),
      drinks: (soDrinks || "").trim(),
      dept_tasks,
      recommendations: (soRecommendations || "").trim(),
      notes_internal: (soNotesInternal || "").trim(),
    };
  }

  function buildOrderWhatsAppText(payload: ServiceOrderPayload, deptId: string, deptName: string) {
    const loc = orderLocationLabel(payload);
    const t = payload.event_time ? `Ora: ${payload.event_time}` : "";
    const pax =
      payload.pax_adults || payload.pax_children
        ? `Pax: ${payload.pax_adults ?? 0} adulti${payload.pax_children ? ` • ${payload.pax_children} bimbi` : ""}`
        : "";
    const header = [
      `ORDINE DI SERVIZIO`,
      `Data: ${formatISOToIT(payload.service_date)}`,
      loc !== "—" ? `Luogo: ${loc}` : "",
      t,
      payload.event_type ? `Evento: ${payload.event_type}` : "",
      pax,
      "",
    ]
      .filter(Boolean)
      .join("\n");

    const menu = payload.menu ? `MENU\n${payload.menu.trim()}\n` : "";
    const drinks = payload.drinks ? `BEVANDE\n${payload.drinks.trim()}\n` : "";
    const task = (payload.dept_tasks?.[deptId] || "").trim();
    const body = task ? `${deptName.toUpperCase()}\n${task}` : `${deptName.toUpperCase()}\n(nessuna nota specifica)`;

    return `${header}${menu ? "\n" + menu : ""}${drinks ? "\n" + drinks : ""}\n${body}`.trim();
  }

  function buildOrderInternalText(payload: ServiceOrderPayload) {
    const loc = orderLocationLabel(payload);
    const lines: string[] = [];
    lines.push(`ORDINE DI SERVIZIO`);
    lines.push(`Data: ${formatISOToIT(payload.service_date)}`);
    if (loc && loc !== "—") lines.push(`Luogo: ${loc}`);
    if (payload.event_time) lines.push(`Ora: ${payload.event_time}`);
    if (payload.event_type) lines.push(`Evento: ${payload.event_type}`);
    if (payload.pax_adults || payload.pax_children) {
      lines.push(
        `Pax: ${payload.pax_adults ?? 0} adulti${payload.pax_children ? ` • ${payload.pax_children} bimbi` : ""}`
      );
    }
    lines.push("");

    if (payload.menu) {
      lines.push("MENU");
      lines.push(payload.menu.trim());
      lines.push("");
    }
    if (payload.drinks) {
      lines.push("BEVANDE");
      lines.push(payload.drinks.trim());
      lines.push("");
    }

    lines.push("REPARTI");
    const activeDepts = (departmentsCfg || []).filter((d) => d.is_active);
    for (const d of activeDepts) {
      const t = (payload.dept_tasks?.[d.id] || "").trim();
      if (!t) continue;
      lines.push("");
      lines.push(`${d.name.toUpperCase()}`);
      lines.push(t);
    }

    if (payload.recommendations) {
      lines.push("");
      lines.push("RACCOMANDAZIONI");
      lines.push(payload.recommendations.trim());
    }
    if (payload.notes_internal) {
      lines.push("");
      lines.push("NOTE (INTERNE)");
      lines.push(payload.notes_internal.trim());
    }

    return lines.join("\n").trim();
  }
function exportCSV() {
    if (viewMode === "settimana") exportCSVWeek();
    else exportCSVDaily();
  }

  function exportCSVWeek() {
    // Output: sep=; + Department;Name;Lun..Dom
    const headerDays = weekDays.map((d) => dayLabelIT(d));
    const lines: string[] = [];
    lines.push("sep=;");
    lines.push(["Reparto", "Nome", ...headerDays].map(csvEscape).join(";"));

    const sections = deptSections;
    for (const sec of sections) {
      const list =
        sec.id === "ALL_FALLBACK"
          ? filteredStaff
          : staffByDept.get(sec.id === "NONE" ? "NONE" : sec.id) ?? [];
      for (const s of list) {
        const deptName =
          sec.id === "ALL_FALLBACK"
            ? s.department_id
              ? deptById.get(s.department_id)?.name ?? ""
              : ""
            : sec.id === "NONE"
            ? ""
            : deptById.get(sec.id)?.name ?? sec.name;

        const cells = weekDays.map((d) => {
          const abs = weekAbsenceByDateStaff.get(d)?.get(s.id) ?? null;
          if (abs) {
            const note = abs.note ? ` ${abs.note}` : "";
            return `❌ ${absenceLabel(abs.kind)}${note}`;
          }
          const as = weekAssignByDateStaff.get(d)?.get(s.id) ?? [];
          if (!as.length) return "";
          const parts = as.map((a) => {
            const t = `${a.start_time ?? "—"}–${a.end_time ?? "—"}`;
            const area = a.area_id ? areaById.get(a.area_id) ?? a.area_id : "TUTTE";
            const line2 = `${a.role}${a.is_floating ? " • Floating" : ""} • ${area}`;
            return `✅ ${t}\n${line2}`;
          });
          return parts.join("\n");
        });

        lines.push([deptName, s.full_name, ...cells].map(csvEscape).join(";"));
      }
    }

    const bom = "\ufeff";
    const blob = new Blob([bom + lines.join("\r\n")], { type: "text/csv;charset=utf-8;" });
    const dd = formatISOToIT(weekStart).replaceAll("/", "-");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `WePAX_staff_settimana_${dd}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1500);
  }

  function exportCSVDaily() {
    const lines: string[] = [];
    lines.push("sep=;");
    lines.push(["Nome", "Ruolo", "Area", "Orario", "Stato"].map(csvEscape).join(";"));

    for (const a of printableAssignments) {
      const s = staffById.get(a.staff_id);
      const name = s?.full_name ?? a.staff_id;
      const area = a.area_id ? areaById.get(a.area_id) ?? a.area_id : "TUTTE";
      const time = `${a.start_time ?? "—"}–${a.end_time ?? "—"}`;
      const present = presentSet.has(a.staff_id) ? "● Presente" : "";
      const abs = absentSet.has(a.staff_id) ? "❌ Assente" : "";
      const status = abs || present || "";
      lines.push([name, a.role, area, time, status].map(csvEscape).join(";"));
    }

    // also include absences that are not assigned
    const unassignedAbs = absences.filter((x) => !assignedSet.has(x.staff_id));
    for (const ab of unassignedAbs) {
      const s = staffById.get(ab.staff_id);
      const name = s?.full_name ?? ab.staff_id;
      lines.push([name, "", "", "", `❌ ${absenceLabel(ab.kind)}`].map(csvEscape).join(";"));
    }

    const bom = "\ufeff";
    const blob = new Blob([bom + lines.join("\r\n")], { type: "text/csv;charset=utf-8;" });
    const dd = formatISOToIT(date).replaceAll("/", "-");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `WePAX_staff_giorno_${dd}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1500);
  }

  // Service Orders: upload attachment to storage (bucket: ops)
  async function uploadServiceOrderAttachment(file: File) {
    if (!tenantId) return;
    setSoUploading(true);
    setErr(null);
    try {
      const ext = (file.name.split(".").pop() || "bin").toLowerCase();
      const path = `service_orders/${tenantId}/${soDate || date}/${Date.now()}_${Math.random().toString(16).slice(2)}.${ext}`;

      const up = await sb.storage.from("ops").upload(path, file, { upsert: false, contentType: file.type || undefined });
      if (up.error) {
        setErr(up.error.message);
        return;
      }

      const pub = sb.storage.from("ops").getPublicUrl(path);
      const url = pub?.data?.publicUrl || null;

      setSoAttachPath(path);
      setSoAttachName(file.name);
      setSoAttachMime(file.type || null);
      setSoAttachUrl(url);
    } catch (e: any) {
      setErr(e?.message ?? "Errore upload allegato");
    } finally {
      setSoUploading(false);
    }
  }

  // ======================================
  // Render helpers for week grid cell
  // ======================================

  function renderWeekCell(s: StaffRow, day: string) {
    const abs = weekAbsenceByDateStaff.get(day)?.get(s.id) ?? null;
    if (abs) {
      return (
        <div className="min-h-[56px]">
          <div className="text-sm font-semibold">❌ {absenceLabel(abs.kind)}</div>
          {abs.note ? <div className="text-xs opacity-70 mt-0.5 line-clamp-2">{abs.note}</div> : null}
        </div>
      );
    }

    const list = weekAssignByDateStaff.get(day)?.get(s.id) ?? [];
    if (!list.length) return <div className="min-h-[56px]" />;

    const sh = weekShiftByDate.get(day);
    const present = showPresence && sh?.id ? weekPresentByShiftStaff.get(sh.id)?.has(s.id) : false;

    return (
      <div className="min-h-[56px] flex flex-col gap-1">
        {list.map((a) => {
          const time = `${a.start_time ?? "—"}–${a.end_time ?? "—"}`;
          const area = a.area_id ? areaById.get(a.area_id) ?? a.area_id : "TUTTE";
          return (
            <div key={a.id} className={clsx("px-2 py-1", isPrint ? "rounded-md border border-slate-200 bg-white" : "rounded-lg border border-white/10 bg-white/5")}>
              <div className="text-xs font-semibold">✅ {time}</div>
              <div className={clsx("text-[11px]", isPrint ? "text-slate-700" : "text-slate-200/80")}>
                {a.role}
                {a.is_floating ? " • Floating" : ""} • {area}
              </div>
            </div>
          );
        })}
        {present ? <div className={clsx("text-xs font-semibold", isPrint ? "text-emerald-700" : "text-emerald-200")}>● Presente</div> : null}
      </div>
    );
  }

  // ======================================
  // Render
  // ======================================

  const printKind: "schedule" | "order" = isPrint && spKind === "order" ? "order" : "schedule";

  const printTitle =
    isPrint && printKind === "order"
      ? `Ordine di servizio - ${formatISOToIT(date)}`
      : isPrint && viewMode === "settimana"
      ? `Staff - Settimana ${formatISOToIT(weekStart)}`
      : isPrint && viewMode === "giorno"
      ? `Staff - Giorno ${formatISOToIT(date)}`
      : "";

  return (
    <main
      className={clsx(
        "min-h-[calc(100vh-1px)] px-4 sm:px-6 py-6",
        isPrint ? "bg-white text-slate-900" : "bg-gradient-to-b from-slate-950 via-slate-950 to-slate-900 text-slate-50"
      )}
    >
      <style jsx global>{`
        @media print {
          @page {
            size: ${printKind === "order" ? "A4 portrait" : "A4 landscape"};
            margin: 10mm;
          }
          html,
          body {
            background: #fff !important;
            color: #111 !important;
          }
          * {
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
            box-shadow: none !important;
            text-shadow: none !important;
          }
          a {
            color: #111 !important;
            text-decoration: none !important;
          }
          .print\:hidden,
          .no-print {
            display: none !important;
          }
          .print\:block {
            display: block !important;
          }
          .print-wrap {
            background: #fff !important;
          }
          table {
            border-collapse: collapse !important;
          }
          th,
          td {
            border: 1px solid #d1d5db !important;
          }
          thead {
            display: table-header-group;
          }
          tr {
            page-break-inside: avoid;
            break-inside: avoid;
          }
          .overflow-auto,
          .overflow-x-auto,
          .overflow-y-auto {
            overflow: visible !important;
          }
          ::-webkit-scrollbar {
            display: none;
          }
        }
      `}</style>

      <div className={clsx("mx-auto", isPrint ? "max-w-none" : "max-w-7xl")}>
        {/* Header */}
        <div className={clsx("flex items-start justify-between gap-3", isPrint ? "print:hidden" : "")}>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl border border-white/10 bg-slate-900/60 flex items-center justify-center">
              <CalendarDays className="w-5 h-5 text-slate-200" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-semibold tracking-tight">Turni Staff</h1>
              <p className="text-sm text-slate-300/80">Settimana stile Excel + dettaglio giorno, assenze e presenze.</p>
              <div className="mt-2 inline-flex flex-wrap items-center gap-2 text-xs text-slate-300/75">
                <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-2.5 py-1">
                  <MapPin className="w-3.5 h-3.5 opacity-80" />
                  <span className="font-semibold">Locale:</span>
                  <span className="truncate max-w-[240px]" title={tenantId ?? ""}>
                    {restaurantName || restaurantName || (tenantId ? "Ristorante" : "non selezionato")}
                  </span>
                </span>
                <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-2.5 py-1">
                  <Sparkles className="w-3.5 h-3.5 opacity-80" />
                  Enterprise 2026 (V4)
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-col items-end gap-2">
            <div className="inline-flex items-center gap-2">
              <button
                onClick={() => {
                  if (!tenantId) return;
                  setLoading(true);
                  setErr(null);
                  Promise.all([loadBase(tenantId), loadWeek(tenantId, weekStart), viewMode === "giorno" ? loadAllDay(tenantId, date) : Promise.resolve()]).finally(() =>
                    setLoading(false)
                  );
                }}
                className="inline-flex items-center gap-2 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 px-4 py-2 text-sm font-semibold"
                title="Aggiorna"
              >
                <RefreshCw className={clsx("w-4 h-4", loading ? "animate-spin" : "")} />
                Aggiorna
              </button>

              <button
                onClick={() => openPrint("schedule")}
                className="inline-flex items-center gap-2 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 px-4 py-2 text-sm font-semibold"
                title="Stampa / PDF (A4 landscape)"
              >
                <Printer className="w-4 h-4" />
                Stampa
              </button>


              <button
                onClick={() => {
                  const list = (serviceOrders || []).slice();
                  list.sort((a, b) => (b.created_at || "").localeCompare(a.created_at || ""));
                  const o = list[0];
                  if (o?.id) openPrint("order", { orderId: o.id });
                  else setErr("Nessun ordine di servizio per questo giorno.");
                }}
                className="inline-flex items-center gap-2 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 px-4 py-2 text-sm font-semibold"
                title="Stampa ordine di servizio (A4)"
              >
                <FileText className="w-4 h-4" />
                Stampa ordine
              </button>

              <button
                onClick={exportCSV}
                className="inline-flex items-center gap-2 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 px-4 py-2 text-sm font-semibold"
                title="Esporta CSV (Excel IT)"
              >
                <Download className="w-4 h-4" />
                Excel
              </button>

              <a
                href="/admin/staff/config"
                className="inline-flex items-center gap-2 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 px-4 py-2 text-sm font-semibold"
                title="Config staff"
              >
                <Settings2 className="w-4 h-4" />
                Config
              </a>
            </div>

            <div className="inline-flex items-center gap-2">
              <button
                onClick={() => setViewMode("settimana")}
                className={clsx(
                  "inline-flex items-center gap-2 rounded-2xl border px-3 py-2 text-sm font-semibold",
                  viewMode === "settimana" ? "border-cyan-300/30 bg-cyan-500/10" : "border-white/10 bg-white/5 hover:bg-white/10"
                )}
              >
                <Layers className="w-4 h-4" />
                Settimana
              </button>
              <button
                onClick={() => setViewMode("giorno")}
                className={clsx(
                  "inline-flex items-center gap-2 rounded-2xl border px-3 py-2 text-sm font-semibold",
                  viewMode === "giorno" ? "border-cyan-300/30 bg-cyan-500/10" : "border-white/10 bg-white/5 hover:bg-white/10"
                )}
              >
                <CalendarDays className="w-4 h-4" />
                Giorno
              </button>
            </div>
          </div>
        </div>

        {/* Print header */}
        {isPrint ? (
          <div className="hidden print:block">
            <div className="flex items-center justify-between gap-3 mb-2">
              <div>
                <div className="text-xl font-semibold">{restaurantName || "WePAX"}</div>
                <div className="text-sm text-slate-600">{printTitle}</div>
              </div>
              <div className="text-xs text-slate-500">{new Date().toLocaleString("it-IT")}</div>
            </div>
          </div>
        ) : null}

        <TenantGate />

        {err ? (
          <div className={clsx("mt-4 rounded-2xl border p-4", isPrint ? "border-rose-200 bg-rose-50 text-rose-900" : "border-rose-400/20 bg-rose-500/10")}>
            <div className="flex items-center gap-2 font-semibold">
              <AlertTriangle className="w-4 h-4" />
              Errore
            </div>
            <div className={clsx("mt-1 text-sm", isPrint ? "text-rose-900/80" : "text-rose-100/80")}>{err}</div>
          </div>
        ) : null}

        {/* Navigation */}
        <div className={clsx("mt-4 rounded-3xl border p-4 print:hidden", isPrint ? "border-slate-200 bg-white" : "border-white/10 bg-white/5")}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                onClick={goPrevWeek}
                className="w-10 h-10 rounded-2xl border border-white/10 bg-white/5 hover:bg-white/10 flex items-center justify-center"
                title="Settimana precedente"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                onClick={goNextWeek}
                className="w-10 h-10 rounded-2xl border border-white/10 bg-white/5 hover:bg-white/10 flex items-center justify-center"
                title="Settimana successiva"
              >
                <ChevronRight className="w-4 h-4" />
              </button>

              <div className="ml-2">
                <div className="text-sm font-semibold">
                  Settimana di {formatISOToIT(weekStart)} ({dayLabelIT(weekStart)} → {dayLabelIT(addDaysISO(weekStart, 6))})
                </div>
                <div className="text-xs text-slate-300/70">
                  Oggi: <span className="font-semibold">{formatISOToIT(isoToday())}</span>
                </div>
              </div>

              <button
                onClick={goToday}
                className="ml-3 inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/5 hover:bg-white/10 px-3 py-2 text-sm font-semibold"
              >
                Oggi
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-4 h-4 absolute left-3 top-3 opacity-70" />
                <input
                  value={staffFilter}
                  onChange={(e) => setStaffFilter(e.target.value)}
                  placeholder="Cerca staff…"
                  className="w-[260px] rounded-2xl bg-slate-950/60 border border-white/10 pl-10 pr-3 py-2 text-sm outline-none focus:border-cyan-300/40"
                />
              </div>

              <select
                value={deptFilterId}
                onChange={(e) => setDeptFilterId(e.target.value)}
                className="rounded-2xl bg-slate-950/60 border border-white/10 px-3 py-2 text-sm outline-none focus:border-cyan-300/40"
                title="Filtro reparto"
              >
                <option value="ALL">Tutti i reparti</option>
                {(departmentsCfg || [])
                  .filter((d) => d.is_active)
                  .sort((a, b) => (a.sort_order ?? 100) - (b.sort_order ?? 100) || a.name.localeCompare(b.name))
                  .map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                <option value="NONE">Senza reparto</option>
              </select>

              <label className="inline-flex items-center gap-2 text-sm text-slate-200">
                <input type="checkbox" checked={onlyUnassigned} onChange={(e) => setOnlyUnassigned(e.target.checked)} />
                Solo non assegnati
              </label>

              <button
                onClick={() => setAllOpen((v) => !v)}
                className={clsx(
                  "inline-flex items-center gap-2 rounded-2xl border px-3 py-2 text-sm font-semibold",
                  allOpen ? "border-emerald-300/30 bg-emerald-500/10" : "border-white/10 bg-white/5 hover:bg-white/10"
                )}
                title="Toggle tutto aperto"
              >
                {allOpen ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                Tutto aperto
              </button>

              <button
                onClick={() => setShowPresence((v) => !v)}
                className={clsx(
                  "inline-flex items-center gap-2 rounded-2xl border px-3 py-2 text-sm font-semibold",
                  showPresence ? "border-emerald-300/30 bg-emerald-500/10" : "border-white/10 bg-white/5 hover:bg-white/10"
                )}
                title="Mostra indicatore presenza in settimana"
              >
                {showPresence ? <BadgeCheck className="w-4 h-4" /> : <BadgeX className="w-4 h-4" />}
                Presenza
              </button>
            </div>
          </div>
        </div>

        {/* Week stats (print + screen) */}
        <div className={clsx("mt-4 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 print:hidden")}>
          {weekStats.map((s) => {
            const t: "good" | "warn" | "bad" | "neutral" = s.hasShift ? (s.present > 0 ? "good" : s.planned > 0 ? "warn" : "neutral") : "neutral";
            return (
              <Kpi
                key={s.date}
                label={dayLabelIT(s.date)}
                value={
                  <div className="text-sm">
                    <span className="font-semibold">{s.planned}</span> turni
                  </div>
                }
                hint={
                  s.hasShift ? `● presenti: ${s.present} • ❌ assenti: ${s.absent}` : "Nessun servizio"
                }
                icon={<Clock className="w-4 h-4" />}
                tone={t}
              />
            );
          })}
        </div>

        {/* Main content */}
        {isPrint && printKind === "order" ? (
          <section className={clsx("mt-4", isPrint ? "" : "")}>
            <div className="print-wrap rounded-3xl border border-slate-200 bg-white p-6">
              <div className="text-2xl font-extrabold text-slate-900">Ordine di servizio</div>
              <div className="mt-1 text-sm text-slate-600">
                {restaurantName ? restaurantName : ""} {restaurantName ? "•" : ""} {formatISOToIT(date)}
              </div>

              {orderToPrint ? (
                (() => {
                  const p = getOrderPayload(orderToPrint);
                  if (p) {
                    const loc = orderLocationLabel(p);
                    const activeDepts = (departmentsCfg || []).filter((d) => d.is_active);
                    return (
                      <>
                        <div className="mt-5 text-lg font-bold text-slate-900">{orderToPrint.title}</div>

                        <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
                          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
                            <div className="text-xs text-slate-600">Evento</div>
                            <div className="font-semibold text-slate-900">{p.event_type || "—"}</div>
                          </div>
                          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
                            <div className="text-xs text-slate-600">Pax</div>
                            <div className="font-semibold text-slate-900">
                              {(p.pax_adults || p.pax_children) ? `${p.pax_adults ?? 0} adulti${p.pax_children ? ` • ${p.pax_children} bimbi` : ""}` : "—"}
                            </div>
                          </div>
                          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
                            <div className="text-xs text-slate-600">Luogo</div>
                            <div className="font-semibold text-slate-900">{loc}</div>
                          </div>
                          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
                            <div className="text-xs text-slate-600">Ora</div>
                            <div className="font-semibold text-slate-900">{p.event_time || "—"}</div>
                          </div>
                        </div>

                        {p.menu ? (
                          <div className="mt-4">
                            <div className="text-sm font-bold text-slate-900">Menu</div>
                            <div className="mt-1 whitespace-pre-wrap text-sm text-slate-900">{p.menu}</div>
                          </div>
                        ) : null}

                        {p.drinks ? (
                          <div className="mt-4">
                            <div className="text-sm font-bold text-slate-900">Bevande</div>
                            <div className="mt-1 whitespace-pre-wrap text-sm text-slate-900">{p.drinks}</div>
                          </div>
                        ) : null}

                        <div className="mt-5">
                          <div className="text-sm font-bold text-slate-900">Reparti</div>
                          <div className="mt-2 space-y-3">
                            {activeDepts.map((d) => {
                              const t = (p.dept_tasks?.[d.id] || "").trim();
                              if (!t) return null;
                              return (
                                <div key={d.id} className="rounded-2xl border border-slate-200 bg-white p-3">
                                  <div className="text-sm font-semibold text-slate-900">{d.name}</div>
                                  <div className="mt-1 whitespace-pre-wrap text-sm text-slate-900">{t}</div>
                                </div>
                              );
                            })}
                          </div>
                        </div>

                        {p.recommendations ? (
                          <div className="mt-5">
                            <div className="text-sm font-bold text-slate-900">Raccomandazioni</div>
                            <div className="mt-1 whitespace-pre-wrap text-sm text-slate-900">{p.recommendations}</div>
                          </div>
                        ) : null}

                        {p.notes_internal ? (
                          <div className="mt-5">
                            <div className="text-sm font-bold text-slate-900">Note (interne)</div>
                            <div className="mt-1 whitespace-pre-wrap text-sm text-slate-900">{p.notes_internal}</div>
                          </div>
                        ) : null}

                        {orderToPrint.attachment_name ? (
                          <div className="mt-4 text-sm text-slate-700">
                            Allegato: <span className="font-semibold">{orderToPrint.attachment_name}</span>
                          </div>
                        ) : null}
                      </>
                    );
                  }

                  // Fallback (vecchi ordini)
                  return (
                    <>
                      <div className="mt-5 text-lg font-bold text-slate-900">{orderToPrint.title}</div>
                      <div className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-slate-900">{orderToPrint.message}</div>
                      {orderToPrint.attachment_name ? (
                        <div className="mt-4 text-sm text-slate-700">
                          Allegato: <span className="font-semibold">{orderToPrint.attachment_name}</span>
                        </div>
                      ) : null}
                    </>
                  );
                })()
              ) : (
                <div className="mt-5 text-sm text-slate-700">Nessun ordine disponibile per questa data.</div>
              )}
            </div>
          </section>
        ) : viewMode === "settimana" ? (
          <section className={clsx("mt-4", isPrint ? "" : "")}>
            {/* Excel-like week grid, grouped by dept */}
            <div className={clsx("rounded-3xl border overflow-hidden", isPrint ? "border-slate-200 bg-white" : "border-white/10 bg-white/5")}>
              {/* Help row */}
              <div className={clsx("px-4 py-3 border-b print:hidden", isPrint ? "border-slate-200" : "border-white/10")}>
                <div className={clsx("text-sm font-semibold", isPrint ? "text-slate-900" : "text-slate-50")}>
                  Settimana (stile Excel)
                </div>
                <div className={clsx("text-xs mt-1", isPrint ? "text-slate-600" : "text-slate-300/70")}>
                  Clicca una cella per andare al giorno. Celle: <span className="font-semibold">❌ assenze</span> o <span className="font-semibold">✅ turni</span> (orari sempre visibili).
                </div>
              </div>

              <div className={clsx("p-3", isPrint ? "bg-white" : "")}>
                {deptSections.map((sec) => {
                  const isFallback = sec.id === "ALL_FALLBACK";
                  const key = isFallback ? "ALL_FALLBACK" : sec.id === "NONE" ? "NONE" : sec.id;
                  const list = isFallback ? filteredStaff : staffByDept.get(key) ?? [];
                  if (!list.length) return null;

                  const isOpen = isPrint ? true : allOpen ? true : openDeptIds.has(key);

                  return (
                    <div key={key} className="mb-4">
                      <button
                        type="button"
                        onClick={() => {
                          if (isPrint) return;
                          if (allOpen) return; // when all open, section toggles are effectively locked
                          const next = new Set(openDeptIds);
                          if (isOpen) next.delete(key);
                          else next.add(key);
                          setOpenDeptIds(next);
                        }}
                        className={clsx(
                          "w-full flex items-center justify-between gap-3 rounded-2xl border px-4 py-3",
                          isPrint
                            ? "border-slate-200 bg-slate-50"
                            : "border-white/10 bg-white/5 hover:bg-white/10",
                          isPrint ? "" : "print:hidden"
                        )}
                      >
                        <div className="flex items-center gap-2">
                          <ColorDot color={sec.color} />
                          <div className="font-semibold">{sec.name}</div>
                          <div className={clsx("text-xs", isPrint ? "text-slate-600" : "text-slate-300/70")}>
                            ({list.length})
                          </div>
                        </div>
                        <div className={clsx("text-xs font-semibold", isPrint ? "text-slate-600" : "text-slate-300/70")}>
                          {isOpen ? "—" : "+"}
                        </div>
                      </button>

                      {/* Print header for dept */}
                      {isPrint ? (
                        <div className="hidden print:block mb-2 mt-3">
                          <div className="text-sm font-semibold text-slate-900">
                            {sec.name} <span className="text-xs text-slate-600">({list.length})</span>
                          </div>
                        </div>
                      ) : null}

                      {isOpen ? (
                        <div className={clsx("mt-2 overflow-auto rounded-2xl border", isPrint ? "border-slate-200" : "border-white/10")}>
                          <table className={clsx("w-full text-sm", isPrint ? "text-slate-900" : "text-slate-50")}>
                            <thead className={clsx(isPrint ? "bg-slate-100" : "bg-slate-900/40")}>
                              <tr>
                                <th className={clsx("text-left px-3 py-2 w-[240px] sticky left-0 z-10", isPrint ? "bg-slate-100 border-r border-slate-200" : "bg-slate-900/40 border-r border-white/10")}>
                                  Staff
                                </th>
                                {weekDays.map((d) => (
                                  <th key={d} className={clsx("text-left px-3 py-2 min-w-[240px] border-l", isPrint ? "border-slate-200" : "border-white/10")}>
                                    <div className="font-semibold">{dayLabelIT(d)}</div>
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody>
                              {list.map((s) => {
                                const dept = s.department_id ? deptById.get(s.department_id) : null;
                                const ro = s.role_id ? roleById.get(s.role_id) : null;
                                return (
                                  <tr key={s.id} className={clsx(isPrint ? "border-t border-slate-200" : "border-t border-white/10")}>
                                    <td
                                      className={clsx(
                                        "px-3 py-2 align-top sticky left-0 z-10",
                                        isPrint ? "bg-white border-r border-slate-200" : "bg-slate-950/30 border-r border-white/10"
                                      )}
                                    >
                                      <div className="font-semibold truncate" title={s.full_name}>
                                        {s.full_name}
                                      </div>
                                      <div className={clsx("mt-1 text-xs", isPrint ? "text-slate-600" : "text-slate-300/70")}>
                                        {ro ? ro.name : s.job_title ? s.job_title : ""}
                                        {dept ? ` • ${dept.name}` : ""}
                                      </div>
                                    </td>

                                    {weekDays.map((d) => {
                                      const clickable = !isPrint;
                                      return (
                                        <td
                                          key={d}
                                          className={clsx(
                                            "px-3 py-2 align-top border-l",
                                            isPrint ? "border-slate-200" : "border-white/10",
                                            clickable ? "cursor-pointer hover:bg-white/5" : ""
                                          )}
                                          onClick={() => {
                                            if (!clickable) return;
                                            goDay(d);
                                          }}
                                        >
                                          {renderWeekCell(s, d)}
                                        </td>
                                      );
                                    })}
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        ) : (
          <section className={clsx("mt-4", isPrint ? "" : "")}>
            {/* Day view */}
            <div className={clsx("rounded-3xl border p-4", isPrint ? "border-slate-200 bg-white" : "border-white/10 bg-white/5")}>
              <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                <div>
                  <div className={clsx("text-sm font-semibold", isPrint ? "text-slate-900" : "text-slate-50")}>
                    Giorno {formatISOToIT(date)} • {shiftLabel}
                  </div>
                  <div className={clsx("mt-1 text-xs", isPrint ? "text-slate-600" : "text-slate-300/70")}>
                    Fascia punta: <span className="font-semibold">{fasciaPunta}</span> • Pianificati:{" "}
                    <span className="font-semibold">{plannedCount}</span> • Presenti:{" "}
                    <span className="font-semibold">{presentCount}</span> • Assenti:{" "}
                    <span className="font-semibold">{absentCount}</span>
                  </div>

                  {!isPrint ? (
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <input
                        type="date"
                        value={date}
                        onChange={(e) => setDate(e.target.value)}
                        className="rounded-2xl bg-slate-950/60 border border-white/10 px-3 py-2 text-sm outline-none focus:border-cyan-300/40"
                      />
                      <button
                        onClick={() => openAssign()}
                        className="inline-flex items-center gap-2 rounded-2xl bg-emerald-500/20 hover:bg-emerald-500/25 border border-emerald-300/30 px-4 py-2 text-sm font-semibold"
                      >
                        <Plus className="w-4 h-4" />
                        Assegna turno
                      </button>
                      <button
                        onClick={() => openAbsence()}
                        className="inline-flex items-center gap-2 rounded-2xl bg-amber-500/15 hover:bg-amber-500/20 border border-amber-300/20 px-4 py-2 text-sm font-semibold"
                      >
                        <Ban className="w-4 h-4" />
                        Segna assenza
                      </button>
                      <button
                        onClick={() => setServiceOrderOpen(true)}
                        className="inline-flex items-center gap-2 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 px-4 py-2 text-sm font-semibold"
                      >
                        <MessageCircle className="w-4 h-4" />
                        Ordine di servizio
                      </button>
                    </div>
                  ) : null}
                </div>

                {/* Right: editable shift meta (screen only) */}
                {!isPrint ? (
                  <div className="w-full md:w-[420px] rounded-3xl border border-white/10 bg-white/5 p-3">
                    <div className="text-sm font-semibold">Dettagli servizio</div>
                    <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div>
                        <div className="text-xs text-slate-300/70 mb-1">Etichetta</div>
                        <input
                          value={shift?.label ?? ""}
                          onChange={(e) => setShift((prev) => ({ ...(prev ?? ({} as any)), label: e.target.value }))}
                          placeholder="Es. Cena"
                          className="w-full rounded-2xl bg-slate-950/60 border border-white/10 px-3 py-2 text-sm outline-none focus:border-cyan-300/40"
                        />
                      </div>
                      <div>
                        <div className="text-xs text-slate-300/70 mb-1">Coperti attesi (auto)</div>
                        <div className={clsx("w-full rounded-xl border px-3 py-2", isPrint ? "border-slate-200 bg-white text-slate-900" : "border-white/10 bg-slate-950/60 text-slate-50")}>
                          <div className="text-lg font-semibold leading-tight">{resTotalsByDate[date]?.pax ?? 0}</div>
                          <div className={clsx("text-xs mt-0.5", isPrint ? "text-slate-600" : "text-slate-300/70")}>
                            Adulti: {resTotalsByDate[date]?.adults ?? 0} • Bimbi: {resTotalsByDate[date]?.children ?? 0}
                          </div>
                        </div>
                      </div>
                      <div>
                        <div className="text-xs text-slate-300/70 mb-1">Punta (inizio)</div>
                        <input
                          value={shift?.peak_start ?? ""}
                          onChange={(e) => setShift((prev) => ({ ...(prev ?? ({} as any)), peak_start: e.target.value || null }))}
                          placeholder="20:00"
                          className="w-full rounded-2xl bg-slate-950/60 border border-white/10 px-3 py-2 text-sm outline-none focus:border-cyan-300/40"
                        />
                      </div>
                      <div>
                        <div className="text-xs text-slate-300/70 mb-1">Punta (fine)</div>
                        <input
                          value={shift?.peak_end ?? ""}
                          onChange={(e) => setShift((prev) => ({ ...(prev ?? ({} as any)), peak_end: e.target.value || null }))}
                          placeholder="21:30"
                          className="w-full rounded-2xl bg-slate-950/60 border border-white/10 px-3 py-2 text-sm outline-none focus:border-cyan-300/40"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <div className="text-xs text-slate-300/70 mb-1">Note</div>
                        <input
                          value={shift?.notes ?? ""}
                          onChange={(e) => setShift((prev) => ({ ...(prev ?? ({} as any)), notes: e.target.value || null }))}
                          placeholder="Es. evento, richieste particolari…"
                          className="w-full rounded-2xl bg-slate-950/60 border border-white/10 px-3 py-2 text-sm outline-none focus:border-cyan-300/40"
                        />
                      </div>
                    </div>

                    <div className="mt-3 flex justify-end">
                      <button
                        disabled={saving}
                        onClick={ensureShift}
                        className="inline-flex items-center gap-2 rounded-2xl bg-cyan-500/15 hover:bg-cyan-500/20 border border-cyan-300/20 px-4 py-2 text-sm font-semibold disabled:opacity-50"
                      >
                        <Save className="w-4 h-4" />
                        Salva servizio
                      </button>
                    </div>
                  </div>
                ) : null}
              </div>


              {/* Planner per reparto (giorno) */}
              <div className="mt-4 space-y-4">
                {deptSections.map((sec) => {
                  const list =
                    sec.id === "ALL_FALLBACK"
                      ? filteredStaff
                      : staffByDept.get(sec.id === "NONE" ? "NONE" : sec.id) ?? [];

                  const isOpen = isPrint ? true : allOpen || openDeptIds.has(sec.id);

                  if (!list.length) return null;

                  return (
                    <div
                      key={sec.id}
                      className={clsx(
                        "rounded-3xl border p-4",
                        isPrint ? "border-slate-200 bg-white" : "border-white/10 bg-slate-950/30"
                      )}
                    >
                      <button
                        onClick={() => {
                          if (isPrint) return;
                          const next = new Set(openDeptIds);
                          if (isOpen) next.delete(sec.id);
                          else next.add(sec.id);
                          setOpenDeptIds(next);
                        }}
                        className={clsx(
                          "w-full flex items-center justify-between gap-3 rounded-2xl border px-4 py-3",
                          isPrint ? "border-slate-200 bg-slate-50" : "border-white/10 bg-white/5 hover:bg-white/10",
                          isPrint ? "" : "print:hidden"
                        )}
                      >
                        <div className="flex items-center gap-2">
                          <ColorDot color={sec.color} />
                          <div className="font-semibold">{sec.name}</div>
                          <div className={clsx("text-xs", isPrint ? "text-slate-600" : "text-slate-300/70")}>({list.length})</div>
                        </div>
                        <div className={clsx("text-xs font-semibold", isPrint ? "text-slate-600" : "text-slate-300/70")}>
                          {isOpen ? "—" : "+"}
                        </div>
                      </button>

                      {isPrint ? (
                        <div className="hidden print:block mb-2">
                          <div className="text-sm font-semibold text-slate-900">
                            {sec.name} <span className="text-xs text-slate-600">({list.length})</span>
                          </div>
                        </div>
                      ) : null}

                      {isOpen ? (
                        <div className={clsx("mt-3 overflow-auto rounded-2xl border", isPrint ? "border-slate-200" : "border-white/10")}>
                          <table className={clsx("w-full text-sm", isPrint ? "text-slate-900" : "text-slate-50")}>
                            <thead className={clsx(isPrint ? "bg-slate-100" : "bg-slate-900/40")}>
                              <tr>
                                <th className={clsx("text-left px-3 py-2 w-[260px] sticky left-0 z-10", isPrint ? "bg-slate-100 border-r border-slate-200" : "bg-slate-900/40 border-r border-white/10")}>
                                  Staff
                                </th>
                                <th className="text-left px-3 py-2 min-w-[240px]">Turno 1</th>
                                <th className="text-left px-3 py-2 min-w-[240px]">Turno 2</th>
                                <th className="text-left px-3 py-2 min-w-[240px]">Area</th>
                                <th className="text-left px-3 py-2 min-w-[160px]">Stato</th>
                                <th className="text-left px-3 py-2 min-w-[220px] print:hidden">Azioni</th>
                              </tr>
                            </thead>
                            <tbody>
                              {list.map((s) => {
                                const ro = s.role_id ? roleById.get(s.role_id) : null;
                                const d = dayDraft[s.id] || {
                                  seg1: { start: "", end: "", area_id: "" },
                                  seg2: { start: "", end: "", area_id: "" },
                                };

                                const isAbs = absentSet.has(s.id);
                                const absRow = absences.find((a) => a.staff_id === s.id && inRangeISO(date, a.date_from, a.date_to)) || null;
                                const isIn = presentSet.has(s.id);
                                const seg1Ok = isValidSegment(d.seg1.start, d.seg1.end);
                                const seg2Ok = isValidSegment(d.seg2.start, d.seg2.end);
                                const busy = rowBusy === s.id;

                                const allowedAreas = effectiveAreasForStaff(s);
                                const areaLabel = labelForAreaValue(d.seg1.area_id, areaById);

                                const statusLabel = isAbs
                                  ? `❌ ${absenceLabel(absRow?.kind || "rest")}`
                                  : isIn
                                  ? "● Presente"
                                  : seg1Ok || seg2Ok
                                  ? "✅ Pianificato"
                                  : "—";

                                return (
                                  <tr key={s.id} className={clsx(isPrint ? "border-t border-slate-200" : "border-t border-white/10")}>
                                    <td
                                      className={clsx(
                                        "px-3 py-2 align-top sticky left-0 z-10",
                                        isPrint ? "bg-white border-r border-slate-200" : "bg-slate-950/30 border-r border-white/10"
                                      )}
                                    >
                                      <div className="font-semibold truncate" title={s.full_name}>
                                        {s.full_name}
                                      </div>
                                      <div className={clsx("mt-1 text-xs", isPrint ? "text-slate-600" : "text-slate-300/70")}>
                                        {ro ? ro.name : s.job_title ? s.job_title : ""}
                                      </div>
                                    </td>

                                    {/* Turno 1 */}
                                    <td className="px-3 py-2 align-top">
                                      {isPrint ? (
                                        <div className="text-sm font-semibold">
                                          {seg1Ok ? `${d.seg1.start}–${d.seg1.end}` : "—"}
                                        </div>
                                      ) : (
                                        <div className="flex items-center gap-2">
                                          <select
                                            value={d.seg1.start}
                                            onChange={(e) => setDraftValue(s.id, "seg1", "start", e.target.value)}
                                            disabled={isAbs || busy}
                                            className={clsx(
                                              "rounded-xl border px-2 py-1 text-sm outline-none",
                                              isAbs || busy
                                                ? "border-white/10 bg-slate-950/30 text-slate-400"
                                                : "border-white/10 bg-slate-950/60 focus:border-cyan-300/40"
                                            )}
                                          >
                                            <option value="">—</option>
                                            {timeStartOptions.map((t) => (
                                              <option key={t} value={t}>
                                                {t}
                                              </option>
                                            ))}
                                          </select>
                                          <span className={clsx("text-sm", isPrint ? "text-slate-600" : "text-slate-300/70")}>→</span>
                                          <select
                                            value={d.seg1.end}
                                            onChange={(e) => setDraftValue(s.id, "seg1", "end", e.target.value)}
                                            disabled={isAbs || busy}
                                            className={clsx(
                                              "rounded-xl border px-2 py-1 text-sm outline-none",
                                              isAbs || busy
                                                ? "border-white/10 bg-slate-950/30 text-slate-400"
                                                : "border-white/10 bg-slate-950/60 focus:border-cyan-300/40"
                                            )}
                                          >
                                            <option value="">—</option>
                                            {timeEndOptions.map((t) => (
                                              <option key={t} value={t}>
                                                {t}
                                              </option>
                                            ))}
                                          </select>
                                        </div>
                                      )}
                                    </td>

                                    {/* Turno 2 */}
                                    <td className="px-3 py-2 align-top">
                                      {isPrint ? (
                                        <div className="text-sm font-semibold">
                                          {seg2Ok ? `${d.seg2.start}–${d.seg2.end}` : "—"}
                                        </div>
                                      ) : (
                                        <div className="flex items-center gap-2">
                                          <select
                                            value={d.seg2.start}
                                            onChange={(e) => setDraftValue(s.id, "seg2", "start", e.target.value)}
                                            disabled={isAbs || busy}
                                            className={clsx(
                                              "rounded-xl border px-2 py-1 text-sm outline-none",
                                              isAbs || busy
                                                ? "border-white/10 bg-slate-950/30 text-slate-400"
                                                : "border-white/10 bg-slate-950/60 focus:border-cyan-300/40"
                                            )}
                                          >
                                            <option value="">—</option>
                                            {timeStartOptions.map((t) => (
                                              <option key={t} value={t}>
                                                {t}
                                              </option>
                                            ))}
                                          </select>
                                          <span className={clsx("text-sm", isPrint ? "text-slate-600" : "text-slate-300/70")}>→</span>
                                          <select
                                            value={d.seg2.end}
                                            onChange={(e) => setDraftValue(s.id, "seg2", "end", e.target.value)}
                                            disabled={isAbs || busy}
                                            className={clsx(
                                              "rounded-xl border px-2 py-1 text-sm outline-none",
                                              isAbs || busy
                                                ? "border-white/10 bg-slate-950/30 text-slate-400"
                                                : "border-white/10 bg-slate-950/60 focus:border-cyan-300/40"
                                            )}
                                          >
                                            <option value="">—</option>
                                            {timeEndOptions.map((t) => (
                                              <option key={t} value={t}>
                                                {t}
                                              </option>
                                            ))}
                                          </select>
                                        </div>
                                      )}
                                    </td>

                                    {/* Area */}
                                    <td className="px-3 py-2 align-top">
                                      {isPrint ? (
                                        <div className="text-sm font-semibold">{areaLabel}</div>
                                      ) : (
                                        <select
                                          value={d.seg1.area_id || ""}
                                          onChange={(e) => {
                                            const v = e.target.value;
                                            setDraftValue(s.id, "seg1", "area_id", v);
                                            // per semplicità: stessa area per entrambi i segmenti
                                            setDraftValue(s.id, "seg2", "area_id", v);
                                          }}
                                          disabled={busy}
                                          className="w-full rounded-xl bg-slate-950/60 border border-white/10 px-2 py-1 text-sm outline-none focus:border-cyan-300/40"
                                        >
                                          <option value="">TUTTE</option>
                                          {(allowedAreas.length ? allowedAreas : areas).map((a) => (
                                            <option key={a.id} value={a.id}>
                                              {safeAreaLabel(a)}
                                            </option>
                                          ))}
                                          {areaSelectExtras.map((name) => (
                                            <option key={`name:${name}`} value={`name:${encodeURIComponent(name)}`}>
                                              {name}
                                            </option>
                                          ))}
                                        </select>
                                      )}
                                      <div className={clsx("mt-1 text-xs", isPrint ? "text-slate-600" : "text-slate-300/70")}>
                                        {ro ? ro.name : ""} • {areaLabel}
                                      </div>
                                    </td>

                                    {/* Stato */}
                                    <td className="px-3 py-2 align-top">
                                      <div className={clsx("text-sm font-semibold", isAbs ? (isPrint ? "text-rose-700" : "text-rose-200") : isIn ? (isPrint ? "text-emerald-700" : "text-emerald-200") : "")}>
                                        {statusLabel}
                                      </div>
                                      {!isPrint && isAbs && absRow ? (
                                        <div className="mt-1 text-xs text-slate-300/70">
                                          {absRow.date_from} → {absRow.date_to}
                                          {absRow.note ? ` • ${absRow.note}` : ""}
                                        </div>
                                      ) : null}
                                    </td>

                                    {/* Azioni */}
                                    <td className="px-3 py-2 align-top print:hidden">
                                      <div className="flex items-center gap-2">
                                        <button
                                          onClick={() => saveDayRow(s.id)}
                                          disabled={busy}
                                          className={clsx(
                                            "inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-sm font-semibold",
                                            busy
                                              ? "border-white/10 bg-white/5 text-slate-300/60"
                                              : "border-emerald-300/30 bg-emerald-500/15 hover:bg-emerald-500/20"
                                          )}
                                          title="Salva turni"
                                        >
                                          <Save className="w-4 h-4" />
                                          Salva
                                        </button>
                                        <button
                                          onClick={() => clearDayRow(s.id)}
                                          disabled={busy}
                                          className="w-10 h-10 rounded-xl border border-white/10 bg-white/5 hover:bg-white/10 flex items-center justify-center"
                                          title="Svuota"
                                        >
                                          <X className="w-4 h-4" />
                                        </button>
                                        <button
                                          onClick={() => openAbsence(s.id)}
                                          disabled={busy}
                                          className="w-10 h-10 rounded-xl border border-amber-400/20 bg-amber-500/10 hover:bg-amber-500/15 flex items-center justify-center"
                                          title="Segna assenza"
                                        >
                                          <XCircle className="w-4 h-4 text-amber-100" />
                                        </button>
                                        <button
                                          onClick={() => toggleCheckin(s.id)}
                                          disabled={busy}
                                          className={clsx(
                                            "w-10 h-10 rounded-xl border flex items-center justify-center",
                                            isIn
                                              ? "border-emerald-400/30 bg-emerald-500/15 hover:bg-emerald-500/20"
                                              : "border-white/10 bg-white/5 hover:bg-white/10"
                                          )}
                                          title={isIn ? "Check-out" : "Check-in"}
                                        >
                                          {isIn ? <CheckCircle2 className="w-4 h-4" /> : <Clock className="w-4 h-4" />}
                                        </button>
                                      </div>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>

              {/* Service orders list */}
              {!isPrint ? (
                <div className="mt-6 rounded-3xl border border-white/10 bg-white/5 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-sm font-semibold">Ordini di servizio</div>
                    <button
                      onClick={() => setServiceOrderOpen(true)}
                      className="inline-flex items-center gap-2 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 px-3 py-2 text-sm font-semibold"
                    >
                      <Plus className="w-4 h-4" />
                      Nuovo
                    </button>
                  </div>

                  {serviceOrders.length === 0 ? (
                    <div className="mt-2 text-sm text-slate-300/70">Nessun ordine salvato.</div>
                  ) : (
                    <div className="mt-2 space-y-2">
                      {serviceOrders.slice(0, 8).map((o) => (
                        <div key={o.id} className="rounded-2xl border border-white/10 bg-slate-950/30 p-3">
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <div className="font-semibold truncate">{o.title}</div>
                              <div className="mt-1 text-xs text-slate-300/70 line-clamp-2 whitespace-pre-wrap">{o.message}</div>
                              {o.attachment_name ? (
                                <div className="mt-2 text-xs text-slate-200 inline-flex items-center gap-2">
                                  <Paperclip className="w-3.5 h-3.5 opacity-80" />
                                  {o.attachment_name}
                                </div>
                              ) : null}
                            </div>
                            <div className="flex items-center gap-2">
                              <button
                                onClick={() => {
                                  try {
                                    navigator.clipboard.writeText(o.message || "");
                                  } catch {}
                                }}
                                className="w-10 h-10 rounded-2xl border border-white/10 bg-white/5 hover:bg-white/10 flex items-center justify-center"
                                title="Copia testo"
                              >
                                <Copy className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => openPrint("order", { orderId: o.id })}
                                className="w-10 h-10 rounded-2xl border border-white/10 bg-white/5 hover:bg-white/10 flex items-center justify-center"
                                title="Stampa A4 (ordine di servizio)"
                              >
                                <Printer className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : null}
              </div>
          </section>
        )}

        {/* Assign Modal */}
        {assignOpen ? (
          <ModalShell
            title="Assegna turno"
            onClose={() => {
              setAssignOpen(false);
              resetAssignModal();
            }}
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <div className="text-xs text-slate-300/70 mb-1">Persona</div>
                <select
                  value={staffId}
                  onChange={(e) => {
                    const v = e.target.value;
                    setStaffId(v);
                    const s = staffById.get(v);
                    if (s?.role_id) {
                      const r = roleById.get(s.role_id);
                      if (r?.name) setRole(r.name);
                    }
                    // reset area on change
                    setAreaId("");
                  }}
                  className="w-full rounded-2xl bg-slate-950/60 border border-white/10 px-3 py-2 text-sm outline-none focus:border-cyan-300/40"
                >
                  <option value="">Seleziona…</option>
                  {staff
                    .filter((s) => s.is_active)
                    .sort((a, b) => a.full_name.localeCompare(b.full_name))
                    .map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.full_name}
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <div className="text-xs text-slate-300/70 mb-1">Ruolo</div>
                <input
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  placeholder="Es. Cameriere"
                  className="w-full rounded-2xl bg-slate-950/60 border border-white/10 px-3 py-2 text-sm outline-none focus:border-cyan-300/40"
                />
                <div className="mt-1 text-xs text-slate-300/60">
                  Suggerimento: se hai collegato una figura in Config, viene precompilata.
                </div>
              </div>

              <div>
                <div className="text-xs text-slate-300/70 mb-1">Orario inizio</div>
                <input
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  placeholder="18:30"
                  className="w-full rounded-2xl bg-slate-950/60 border border-white/10 px-3 py-2 text-sm outline-none focus:border-cyan-300/40"
                />
              </div>
              <div>
                <div className="text-xs text-slate-300/70 mb-1">Orario fine</div>
                <input
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  placeholder="23:00"
                  className="w-full rounded-2xl bg-slate-950/60 border border-white/10 px-3 py-2 text-sm outline-none focus:border-cyan-300/40"
                />
              </div>

              <div className="md:col-span-2">
                <div className="text-xs text-slate-300/70 mb-1">Area</div>
                {(() => {
                  const s = staffById.get(staffId);
                  const opts = s ? effectiveAreasForStaff(s) : areas;
                  const pref = new Set((s?.preferred_area_ids || []).filter(Boolean) as string[]);
                  return (
                    <select
                      value={areaId}
                      onChange={(e) => setAreaId(e.target.value)}
                      className="w-full rounded-2xl bg-slate-950/60 border border-white/10 px-3 py-2 text-sm outline-none focus:border-cyan-300/40"
                    >
                      <option value="">TUTTE (nessuna area specifica)</option>
                      {opts.map((a) => (
                        <option key={a.id} value={a.id}>
                          {pref.has(a.id) ? "★ " : ""}
                          {safeAreaLabel(a)}
                        </option>
                      ))}
                    </select>
                  );
                })()}
                <div className="mt-1 text-xs text-slate-300/60">
                  Filtrato da override persona o regola figura. ★ = area preferita.
                </div>
              </div>

              <div>
                <label className="inline-flex items-center gap-2 text-sm text-slate-200">
                  <input type="checkbox" checked={isFloating} onChange={(e) => setIsFloating(e.target.checked)} />
                  Floating
                </label>
              </div>
              <div>
                <div className="text-xs text-slate-300/70 mb-1">Priorità</div>
                <input
                  type="number"
                  value={priority}
                  onChange={(e) => setPriority(Number(e.target.value))}
                  className="w-full rounded-2xl bg-slate-950/60 border border-white/10 px-3 py-2 text-sm outline-none focus:border-cyan-300/40"
                />
              </div>

              <div className="md:col-span-2">
                <div className="text-xs text-slate-300/70 mb-1">Note</div>
                <input
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Es. doppio servizio, preferenze…"
                  className="w-full rounded-2xl bg-slate-950/60 border border-white/10 px-3 py-2 text-sm outline-none focus:border-cyan-300/40"
                />
              </div>
            </div>

            <div className="mt-4 flex justify-end gap-2">
              <button
                onClick={() => {
                  setAssignOpen(false);
                  resetAssignModal();
                }}
                className="rounded-2xl border border-white/10 bg-white/5 hover:bg-white/10 px-4 py-2 text-sm font-semibold"
              >
                Annulla
              </button>
              <button
                disabled={saving || !tenantId}
                onClick={saveAssignment}
                className="rounded-2xl border border-emerald-400/20 bg-emerald-500/15 hover:bg-emerald-500/20 px-4 py-2 text-sm font-semibold text-emerald-100 disabled:opacity-50"
              >
                <span className="inline-flex items-center gap-2">
                  <Save className="w-4 h-4" />
                  Salva
                </span>
              </button>
            </div>
          </ModalShell>
        ) : null}

        {/* Absence Modal */}
        {absenceOpen ? (
          <ModalShell title="Segna assenza" onClose={() => setAbsenceOpen(false)}>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <div className="text-xs text-slate-300/70 mb-1">Persona</div>
                <select
                  value={absenceStaffId}
                  onChange={(e) => setAbsenceStaffId(e.target.value)}
                  className="w-full rounded-2xl bg-slate-950/60 border border-white/10 px-3 py-2 text-sm outline-none focus:border-cyan-300/40"
                >
                  <option value="">Seleziona…</option>
                  {staff
                    .filter((s) => s.is_active)
                    .sort((a, b) => a.full_name.localeCompare(b.full_name))
                    .map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.full_name}
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <div className="text-xs text-slate-300/70 mb-1">Tipo</div>
                <select
                  value={absenceKind}
                  onChange={(e) => setAbsenceKind(e.target.value as AbsenceKind)}
                  className="w-full rounded-2xl bg-slate-950/60 border border-white/10 px-3 py-2 text-sm outline-none focus:border-cyan-300/40"
                >
                  <option value="rest">RIPOSO</option>
                  <option value="vacation">FERIE</option>
                  <option value="sick">MALATTIA</option>
                  <option value="training">FORMAZIONE</option>
                  <option value="other">ALTRO</option>
                </select>
              </div>

              <div>
                <div className="text-xs text-slate-300/70 mb-1">Dal</div>
                <input
                  type="date"
                  value={absenceFrom}
                  onChange={(e) => setAbsenceFrom(e.target.value)}
                  className="w-full rounded-2xl bg-slate-950/60 border border-white/10 px-3 py-2 text-sm outline-none focus:border-cyan-300/40"
                />
              </div>

              <div>
                <div className="text-xs text-slate-300/70 mb-1">Al</div>
                <input
                  type="date"
                  value={absenceTo}
                  onChange={(e) => setAbsenceTo(e.target.value)}
                  className="w-full rounded-2xl bg-slate-950/60 border border-white/10 px-3 py-2 text-sm outline-none focus:border-cyan-300/40"
                />
              </div>

              <div className="md:col-span-2">
                <div className="text-xs text-slate-300/70 mb-1">Note (opzionale)</div>
                <input
                  value={absenceNote}
                  onChange={(e) => setAbsenceNote(e.target.value)}
                  placeholder="Es. certificato, richiesta…"
                  className="w-full rounded-2xl bg-slate-950/60 border border-white/10 px-3 py-2 text-sm outline-none focus:border-cyan-300/40"
                />
              </div>

              <div className="md:col-span-2">
                <div className={clsx("rounded-2xl border p-3 text-sm", absenceBadgeClass(absenceKind))}>
                  <div className="flex items-center gap-2 font-semibold">
                    {absenceIcon(absenceKind)} {absenceLabel(absenceKind)}
                  </div>
                  <div className="mt-1 text-xs opacity-80">
                    Verrà mostrata come ❌ nella vista settimana e nelle assenze del giorno.
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-4 flex justify-end gap-2">
              <button
                onClick={() => setAbsenceOpen(false)}
                className="rounded-2xl border border-white/10 bg-white/5 hover:bg-white/10 px-4 py-2 text-sm font-semibold"
              >
                Annulla
              </button>
              <button
                disabled={saving || !tenantId}
                onClick={saveAbsence}
                className="rounded-2xl border border-emerald-400/20 bg-emerald-500/15 hover:bg-emerald-500/20 px-4 py-2 text-sm font-semibold text-emerald-100 disabled:opacity-50"
              >
                <span className="inline-flex items-center gap-2">
                  <Save className="w-4 h-4" />
                  Salva
                </span>
              </button>
            </div>
          </ModalShell>
        ) : null}

        {/* Service Order Modal */}
        {serviceOrderOpen ? (
          <ModalShell title="Ordine di servizio" onClose={() => setServiceOrderOpen(false)} wide>
            {(() => {
              const draftPayload = buildOrderPayloadFromState();
              const inferredDeptIds =
                soDeptIds.size
                  ? Array.from(soDeptIds)
                  : Object.keys(draftPayload.dept_tasks || {}).length
                  ? Object.keys(draftPayload.dept_tasks || {})
                  : (departmentsCfg || []).filter((d) => d.is_active).map((d) => d.id);

              const locLabel = orderLocationLabel(draftPayload);

              return (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {/* LEFT */}
                  <div className="rounded-3xl border border-white/10 bg-white/5 p-4">
                    <div className="text-sm font-semibold">Scheda evento</div>

                    <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <div className="text-xs text-slate-300/70 mb-1">Giorno</div>
                        <input
                          type="date"
                          value={soDate}
                          onChange={(e) => setSoDate(e.target.value)}
                          className="w-full rounded-2xl bg-slate-950/60 border border-white/10 px-3 py-2 text-sm outline-none focus:border-cyan-300/40"
                        />
                      </div>
                      <div>
                        <div className="text-xs text-slate-300/70 mb-1">Ora evento</div>
                        <input
                          value={soEventTime}
                          onChange={(e) => setSoEventTime(e.target.value)}
                          placeholder="Es. 20:30"
                          className="w-full rounded-2xl bg-slate-950/60 border border-white/10 px-3 py-2 text-sm outline-none focus:border-cyan-300/40"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <div className="text-xs text-slate-300/70 mb-1">Tipo evento</div>
                        <input
                          value={soEventType}
                          onChange={(e) => setSoEventType(e.target.value)}
                          placeholder="Es. Festa compleanno, Evento aziendale…"
                          className="w-full rounded-2xl bg-slate-950/60 border border-white/10 px-3 py-2 text-sm outline-none focus:border-cyan-300/40"
                        />
                      </div>

                      <div>
                        <div className="text-xs text-slate-300/70 mb-1">Pax adulti</div>
                        <input
                          value={soPaxAdults}
                          onChange={(e) => setSoPaxAdults(e.target.value)}
                          placeholder="Es. 120"
                          className="w-full rounded-2xl bg-slate-950/60 border border-white/10 px-3 py-2 text-sm outline-none focus:border-cyan-300/40"
                        />
                      </div>
                      <div>
                        <div className="text-xs text-slate-300/70 mb-1">Pax bambini</div>
                        <input
                          value={soPaxChildren}
                          onChange={(e) => setSoPaxChildren(e.target.value)}
                          placeholder="Es. 30"
                          className="w-full rounded-2xl bg-slate-950/60 border border-white/10 px-3 py-2 text-sm outline-none focus:border-cyan-300/40"
                        />
                      </div>

                      <div>
                        <div className="text-xs text-slate-300/70 mb-1">Luogo (area)</div>
                        <select
                          value={soLocationAreaId}
                          onChange={(e) => setSoLocationAreaId(e.target.value)}
                          className="w-full rounded-2xl bg-slate-950/60 border border-white/10 px-3 py-2 text-sm outline-none focus:border-cyan-300/40"
                        >
                          <option value="">—</option>
                          {areas
                            .slice()
                            .sort((a, b) => (a.name || a.label || "").localeCompare(b.name || b.label || ""))
                            .map((a) => (
                              <option key={a.id} value={a.id}>
                                {a.name || a.label || a.title || a.slug || a.id}
                              </option>
                            ))}
                        </select>
                      </div>
                      <div>
                        <div className="text-xs text-slate-300/70 mb-1">Luogo (altro)</div>
                        <input
                          value={soLocationOther}
                          onChange={(e) => setSoLocationOther(e.target.value)}
                          placeholder="Es. Gazebo, Tavolo 20…"
                          className="w-full rounded-2xl bg-slate-950/60 border border-white/10 px-3 py-2 text-sm outline-none focus:border-cyan-300/40"
                        />
                      </div>
                    </div>

                    <div className="mt-3">
                      <div className="text-xs text-slate-300/70 mb-1">Titolo (interno)</div>
                      <input
                        value={soTitle}
                        onChange={(e) => setSoTitle(e.target.value)}
                        className="w-full rounded-2xl bg-slate-950/60 border border-white/10 px-3 py-2 text-sm outline-none focus:border-cyan-300/40"
                      />
                      <div className="mt-1 text-xs text-slate-300/60">
                        Anteprima: <span className="font-semibold">{formatISOToIT(soDate || date)}</span> •{" "}
                        <span className="font-semibold">{locLabel}</span>
                      </div>
                    </div>

                    <div className="mt-3 grid grid-cols-1 gap-3">
                      <div>
                        <div className="text-xs text-slate-300/70 mb-1">Menu</div>
                        <textarea
                          value={soMenu}
                          onChange={(e) => setSoMenu(e.target.value)}
                          rows={4}
                          placeholder="Scrivi qui il menu / buffet / portate…"
                          className="w-full rounded-2xl bg-slate-950/60 border border-white/10 px-3 py-2 text-sm outline-none focus:border-cyan-300/40"
                        />
                      </div>
                      <div>
                        <div className="text-xs text-slate-300/70 mb-1">Bevande</div>
                        <textarea
                          value={soDrinks}
                          onChange={(e) => setSoDrinks(e.target.value)}
                          rows={3}
                          placeholder="Scrivi qui bevande / cocktail / acqua / vino…"
                          className="w-full rounded-2xl bg-slate-950/60 border border-white/10 px-3 py-2 text-sm outline-none focus:border-cyan-300/40"
                        />
                      </div>
                    </div>

                    <div className="mt-3 rounded-3xl border border-white/10 bg-slate-950/30 p-4">
                      <div className="text-sm font-semibold">Reparti</div>
                      <div className="mt-2 text-xs text-slate-300/70">Scrivi cosa deve fare ogni reparto.</div>

                      <div className="mt-3 space-y-3">
                        {(departmentsCfg || [])
                          .filter((d) => d.is_active)
                          .map((d) => (
                            <div key={d.id} className="rounded-2xl border border-white/10 bg-white/5 p-3">
                              <div className="flex items-center gap-2">
                                <ColorDot color={d.color} />
                                <div className="font-semibold text-sm">{d.name}</div>
                              </div>
                              <textarea
                                value={soDeptTasks[d.id] || ""}
                                onChange={(e) => setSoDeptTasks((prev) => ({ ...prev, [d.id]: e.target.value }))}
                                rows={3}
                                placeholder={`Cosa deve fare ${d.name}…`}
                                className="mt-2 w-full rounded-2xl bg-slate-950/60 border border-white/10 px-3 py-2 text-sm outline-none focus:border-cyan-300/40"
                              />
                            </div>
                          ))}
                      </div>

                      <div className="mt-3 grid grid-cols-1 gap-3">
                        <div>
                          <div className="text-xs text-slate-300/70 mb-1">Raccomandazioni (stampa interna)</div>
                          <textarea
                            value={soRecommendations}
                            onChange={(e) => setSoRecommendations(e.target.value)}
                            rows={3}
                            placeholder="Raccomandazioni operative…"
                            className="w-full rounded-2xl bg-slate-950/60 border border-white/10 px-3 py-2 text-sm outline-none focus:border-cyan-300/40"
                          />
                        </div>
                        <div>
                          <div className="text-xs text-slate-300/70 mb-1">Note (interne)</div>
                          <textarea
                            value={soNotesInternal}
                            onChange={(e) => setSoNotesInternal(e.target.value)}
                            rows={3}
                            placeholder="Note per te, non inviate ai reparti…"
                            className="w-full rounded-2xl bg-slate-950/60 border border-white/10 px-3 py-2 text-sm outline-none focus:border-cyan-300/40"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="mt-3 rounded-3xl border border-white/10 bg-slate-950/30 p-4">
                      <div className="text-xs text-slate-300/70 mb-2">Allegato (opzionale)</div>
                      <div className="flex items-center gap-2">
                        <input
                          type="file"
                          onChange={(e) => setSoFile(e.target.files?.[0] ?? null)}
                          className="text-sm"
                        />
                        <button
                          type="button"
                          disabled={!soFile || soUploading || !tenantId}
                          onClick={() => soFile && uploadServiceOrderAttachment(soFile)}
                          className="inline-flex items-center gap-2 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 px-3 py-2 text-sm font-semibold disabled:opacity-50"
                        >
                          <Paperclip className="w-4 h-4" />
                          {soUploading ? "Upload…" : "Carica"}
                        </button>
                      </div>

                      {soAttachName ? (
                        <div className="mt-2 flex items-center justify-between gap-2">
                          <div className="text-xs text-slate-200 inline-flex items-center gap-2">
                            <FileText className="w-4 h-4 opacity-80" />
                            <span className="truncate">{soAttachName}</span>
                          </div>
                          {soAttachUrl ? (
                            <a
                              href={soAttachUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="text-xs inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 hover:bg-white/10 px-3 py-1.5"
                            >
                              <Link2 className="w-3.5 h-3.5" />
                              Apri
                            </a>
                          ) : null}
                        </div>
                      ) : (
                        <div className="mt-2 text-xs text-slate-300/60">
                          Se carichi un allegato, verrà aggiunto nel messaggio WhatsApp.
                        </div>
                      )}
                    </div>

                    <div className="mt-3 rounded-3xl border border-white/10 bg-slate-950/30 p-4">
                      <div className="text-sm font-semibold">Invio WhatsApp</div>
                      <div className="mt-2 flex items-center justify-between gap-2">
                        <label className="inline-flex items-center gap-2 text-sm">
                          <input type="checkbox" checked={soOnlyAssigned} onChange={(e) => setSoOnlyAssigned(e.target.checked)} />
                          Solo assegnati al servizio
                        </label>
                        <div className="text-xs text-slate-300/70">Filtra destinatari</div>
                      </div>

                      <div className="mt-3">
                        <div className="text-xs text-slate-300/70 mb-2">
                          Reparti (se non selezioni, usa quelli compilati)
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {(departmentsCfg || [])
                            .filter((d) => d.is_active)
                            .map((d) => {
                              const on = soDeptIds.has(d.id);
                              return (
                                <button
                                  key={d.id}
                                  type="button"
                                  onClick={() => {
                                    const next = new Set(soDeptIds);
                                    if (on) next.delete(d.id);
                                    else next.add(d.id);
                                    setSoDeptIds(next);
                                  }}
                                  className={
                                    "inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold transition " +
                                    (on ? "border-emerald-300/40 bg-emerald-500/10" : "border-white/10 bg-white/5 hover:bg-white/10")
                                  }
                                >
                                  <ColorDot color={d.color} />
                                  {d.name}
                                </button>
                              );
                            })}
                        </div>
                      </div>

                      <div className="mt-4">
                        <div className="text-xs text-slate-300/70 mb-2">Figure (opzionale)</div>
                        <div className="flex flex-wrap gap-2">
                          {(rolesCfg || [])
                            .filter((r) => r.is_active)
                            .filter((r) => {
                              if (!soDeptIds.size) return true;
                              return !r.department_id || soDeptIds.has(r.department_id);
                            })
                            .map((r) => {
                              const on = soRoleIds.has(r.id);
                              return (
                                <button
                                  key={r.id}
                                  type="button"
                                  onClick={() => {
                                    const next = new Set(soRoleIds);
                                    if (on) next.delete(r.id);
                                    else next.add(r.id);
                                    setSoRoleIds(next);
                                  }}
                                  className={
                                    "inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold transition " +
                                    (on ? "border-emerald-300/40 bg-emerald-500/10" : "border-white/10 bg-white/5 hover:bg-white/10")
                                  }
                                >
                                  <span className="inline-block w-2.5 h-2.5 rounded-full border border-white/15" style={{ background: r.color ?? "#94a3b8" }} />
                                  {r.name}
                                </button>
                              );
                            })}
                        </div>

                        <div className="mt-2 text-xs text-slate-300/60">
                          Se non selezioni figure, WePAX invia a tutto il reparto scelto.
                        </div>
                      </div>
                    </div>

                    <div className="mt-3 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setServiceOrderOpen(false)}
                        className="inline-flex items-center gap-2 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 px-4 py-2 text-sm font-semibold"
                      >
                        Annulla
                      </button>

                      <button
                        type="button"
                        disabled={!tenantId || saving}
                        onClick={async () => {
                          if (!tenantId) return;
                          setSaving(true);
                          setErr(null);

                          try {
                            const payloadStruct = buildOrderPayloadFromState();
                            const messageInternal = buildOrderInternalText(payloadStruct);
                            const deptIdsFinal = inferredDeptIds;

                            const payload: any = {
                              restaurant_id: tenantId,
                              service_date: payloadStruct.service_date,
                              title: (soTitle || "Ordine di servizio").trim(),
                              message: messageInternal,
                              attachment_path: soAttachPath ?? null,
                              attachment_name: soAttachName ?? null,
                              attachment_mime: soAttachMime ?? null,
                              targets: {
                                department_ids: deptIdsFinal,
                                role_ids: Array.from(soRoleIds),
                                only_assigned: soOnlyAssigned,
                                source: "schedule",
                                payload: payloadStruct,
                              },
                            };

                            const ins = await sb.from("ops_service_orders").insert(payload).select("*").maybeSingle();

                            if (ins.error) {
                              setErr(ins.error.message);
                              setSaving(false);
                              return;
                            }

                            // best effort: pre-create deliveries
                            const created = ins.data as any;
                            if (created?.id) {
                              try {
                                const assignedStaffIds = new Set((assignments || []).map((a) => a.staff_id));
                                const recipients = (staff || [])
                                  .filter((s) => s.is_active)
                                  .filter((s) => !!s.phone)
                                  .filter((s) => {
                                    if (soOnlyAssigned && shift?.id) return assignedStaffIds.has(s.id);
                                    return true;
                                  })
                                  .filter((s) => {
                                    if (deptIdsFinal.length) {
                                      if (!s.department_id) return false;
                                      if (!deptIdsFinal.includes(s.department_id)) return false;
                                    }
                                    if (soRoleIds.size) {
                                      if (!s.role_id) return false;
                                      if (!soRoleIds.has(s.role_id)) return false;
                                    }
                                    return true;
                                  })
                                  .map((s) => ({
                                    order_id: created.id,
                                    restaurant_id: tenantId,
                                    staff_id: s.id,
                                    phone: s.phone,
                                    status: "draft",
                                    meta: {
                                      department: s.department_id ? deptById.get(s.department_id)?.name ?? null : null,
                                      role: s.role_id ? roleById.get(s.role_id)?.name ?? null : null,
                                    },
                                  }));

                                if (recipients.length) {
                                  await sb.from("ops_service_order_deliveries").insert(recipients as any);
                                }
                              } catch {}
                            }

                            await loadAllDay(tenantId, payloadStruct.service_date);
                            setServiceOrderOpen(false);
                          } catch (e: any) {
                            setErr(e?.message ?? "Errore salvataggio ordine di servizio");
                          } finally {
                            setSaving(false);
                          }
                        }}
                        className="inline-flex items-center gap-2 rounded-2xl bg-emerald-500/20 hover:bg-emerald-500/25 border border-emerald-300/30 px-4 py-2 text-sm font-semibold disabled:opacity-50"
                        title="Salva ordine"
                      >
                        <Save className="w-4 h-4" />
                        Salva
                      </button>
                    </div>
                  </div>

                  {/* RIGHT */}
                  <div className="rounded-3xl border border-white/10 bg-white/5 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-sm font-semibold">Destinatari</div>
                      <div className="text-xs text-slate-300/60">Tap per aprire WhatsApp</div>
                    </div>

                    {(() => {
                      const assignedStaffIds = new Set((assignments || []).map((a) => a.staff_id));

                      const list = (staff || [])
                        .filter((s) => s.is_active)
                        .filter((s) => !!s.phone)
                        .filter((s) => {
                          if (soOnlyAssigned && shift?.id) return assignedStaffIds.has(s.id);
                          return true;
                        })
                        .filter((s) => {
                          if (inferredDeptIds.length) {
                            if (!s.department_id) return false;
                            if (!inferredDeptIds.includes(s.department_id)) return false;
                          }
                          if (soRoleIds.size) {
                            if (!s.role_id) return false;
                            if (!soRoleIds.has(s.role_id)) return false;
                          }
                          return true;
                        })
                        .sort((a, b) => a.full_name.localeCompare(b.full_name));

                      const attachLine = soAttachUrl ? `

Allegato: ${soAttachUrl}` : "";

                      return (
                        <div className="mt-3 space-y-2">
                          {list.length === 0 ? (
                            <div className="text-sm text-slate-300/70">Nessun destinatario (controlla filtri e telefoni).</div>
                          ) : (
                            list.map((s) => {
                              const deptId = s.department_id || "";
                              const deptName = deptId ? deptById.get(deptId)?.name ?? deptId : "Reparto";
                              const perDeptMsg = buildOrderWhatsAppText(draftPayload, deptId, deptName);
                              const finalMsg = (perDeptMsg || "").trim() + attachLine;
                              const wa = buildWhatsAppLink(s.phone || "", finalMsg);

                              return (
                                <a
                                  key={s.id}
                                  href={wa}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="block rounded-2xl border border-white/10 bg-slate-950/30 hover:bg-slate-950/40 p-3"
                                  title={s.phone || ""}
                                >
                                  <div className="flex items-start justify-between gap-3">
                                    <div className="min-w-0">
                                      <div className="font-semibold truncate">{s.full_name}</div>
                                      <div className="mt-1 text-xs text-slate-300/70 truncate">
                                        {deptName ? `${deptName} • ` : ""}
                                        {s.phone}
                                      </div>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.preventDefault();
                                        try {
                                          navigator.clipboard.writeText(finalMsg);
                                        } catch {}
                                      }}
                                      className="w-10 h-10 rounded-2xl border border-white/10 bg-white/5 hover:bg-white/10 flex items-center justify-center"
                                      title="Copia messaggio"
                                    >
                                      <Copy className="w-4 h-4" />
                                    </button>
                                  </div>
                                </a>
                              );
                            })
                          )}
                        </div>
                      );
                    })()}
                  </div>
                </div>
              );
            })()}
          </ModalShell>
        ) : null}
      </div>
    </main>
  );
}