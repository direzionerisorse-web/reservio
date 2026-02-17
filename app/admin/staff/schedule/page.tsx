"use client";

import React, { useEffect, useMemo, useState } from "react";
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
} from "lucide-react";

type AnyRow = Record<string, unknown>;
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

const sb: any = supabase;

function useRestaurantId(): string | null {
  const rid = useRestaurantStore(
    (s: any) =>
      s.restaurantId ??
      s.restaurant_id ??
      s.currentRestaurantId ??
      s.restaurant?.id,
  );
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
  const wd = (x.getDay() + 6) % 7; // Mon=0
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
  return mm === "00"
    ? String(parseInt(hh, 10))
    : `${String(parseInt(hh, 10))}:${mm}`;
}

function formatRange(start: unknown, end: unknown): string {
  const s = toHHMM(start);
  const e = toHHMM(end);
  if (!s && !e) return "";
  const ss = s ? formatShortTime(s) : "--";
  const ee = e ? formatShortTime(e) : "--";
  return `${ss}-${ee}`;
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
      ring: "ring-cyan-400/25",
      bg: "bg-cyan-500/10",
      border: "border-cyan-400/20",
      text: "text-cyan-100",
    },
    {
      ring: "ring-emerald-400/25",
      bg: "bg-emerald-500/10",
      border: "border-emerald-400/20",
      text: "text-emerald-100",
    },
    {
      ring: "ring-violet-400/25",
      bg: "bg-violet-500/10",
      border: "border-violet-400/20",
      text: "text-violet-100",
    },
    {
      ring: "ring-amber-400/25",
      bg: "bg-amber-500/10",
      border: "border-amber-400/20",
      text: "text-amber-100",
    },
    {
      ring: "ring-rose-400/25",
      bg: "bg-rose-500/10",
      border: "border-rose-400/20",
      text: "text-rose-100",
    },
  ];
  return picks[h % picks.length];
}

async function probeFirstWorkingColumn(
  table: string,
  candidates: string[],
): Promise<string | null> {
  for (const col of candidates) {
    const { error } = await sb.from(table).select(col).limit(1);
    if (!error) return col;
  }
  return null;
}

export default function StaffSchedulePage() {
  const router = useRouter();
  const sp = useSearchParams();
  const restaurantId = useRestaurantId();

  const isPrint = sp.get("print") === "1";

  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  const [deptCol, setDeptCol] = useState("name");
  const [staffNameCol, setStaffNameCol] = useState("full_name");

  const [depts, setDepts] = useState<Dept[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [staff, setStaff] = useState<Staff[]>([]);

  const [weekStart, setWeekStart] = useState<Date>(() =>
    startOfWeekMonday(new Date()),
  );
  const days = useMemo(
    () => Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)),
    [weekStart],
  );
  const dayKeys = useMemo(() => days.map(toISO), [days]);

  const [expandedDepts, setExpandedDepts] = useState<Record<string, boolean>>(
    {},
  );

  const [shifts, setShifts] = useState<ShiftRow[]>([]);
  const [assignments, setAssignments] = useState<AssignmentRow[]>([]);
  const [absences, setAbsences] = useState<AnyRow[]>([]);
  const [presets, setPresets] = useState<StaffDayPreset[]>([]);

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
      (byDept.get(a)?.name ?? "").localeCompare(byDept.get(b)?.name ?? ""),
    );
    return keys;
  }, [staffByDept, byDept]);

  const shiftIdByDate = useMemo(() => {
    const m = new Map<string, string>();
    for (const s of shifts) m.set(s.service_date, s.id);
    return m;
  }, [shifts]);

  const paxByDate = useMemo(() => {
    const m = new Map<string, number>();
    for (const s of shifts)
      m.set(s.service_date, Math.max(0, Number(s.expected_pax ?? 0) || 0));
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
    const m = new Map<string, AnyRow[]>();
    for (const r of absences) {
      const sid = String((r as any).staff_id ?? "");
      if (!sid) continue;
      if (!m.has(sid)) m.set(sid, []);
      m.get(sid)!.push(r);
    }
    return m;
  }, [absences]);

  function isAbsentOnDay(staffId: string, dayISO: string): string | null {
    const list = absencesByStaff.get(staffId) ?? [];
    for (const r of list) {
      const from = String((r as any).date_from ?? "");
      const to = String((r as any).date_to ?? "");
      if (from && to && from <= dayISO && dayISO <= to) {
        return String((r as any).kind ?? (r as any).type ?? "ASSENZA");
      }
    }
    return null;
  }

  function goDay(dayISO: string) {
    router.push(`/admin/staff/day/${dayISO}`);
  }

  function roleBaseName(p: Staff): string {
    const rid = p.role_id ? String(p.role_id) : "";
    if (rid) return byRole.get(rid)?.name ?? "—";
    return "—";
  }

  async function loadAll() {
    if (!restaurantId) {
      setErr("Restaurant non selezionato (restaurantId nullo).");
      setLoading(false);
      return;
    }

    setLoading(true);
    setErr(null);

    try {
      const dcol = await probeFirstWorkingColumn("ops_departments", [
        "name",
        "label",
        "title",
      ]);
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
          .select(
            "id,restaurant_id,dept_id,name,default_start,default_end,default_area_id",
          )
          .eq("restaurant_id", restaurantId)
          .order("name", { ascending: true }),
      ]);

      if (deptRes.error) throw deptRes.error;
      if (roleRes.error) throw roleRes.error;
      if (staffRes.error) throw staffRes.error;
      if (presetRes.error && presetRes.status !== 406) throw presetRes.error;

      setDepts(
        (deptRes.data ?? []).map((r: AnyRow) => ({
          id: String((r as any).id),
          name: String((r as any)[dcol ?? "name"] ?? "Reparto"),
        })),
      );

      setRoles(
        (roleRes.data ?? []).map((r: AnyRow) => ({
          id: String((r as any).id),
          name: String((r as any).name ?? "Ruolo"),
          department_id: ((r as any).department_id as any) ?? null,
        })),
      );

      setStaff(
        (staffRes.data ?? [])
          .filter((r: AnyRow) => (r as any).is_active !== false)
          .map((r: AnyRow) => ({
            id: String((r as any).id),
            display_name: String(
              (r as any)[sncol ?? "full_name"] ?? "Senza nome",
            ),
            department_id: ((r as any).department_id as any) ?? null,
            role_id: ((r as any).role_id as any) ?? null,
          })),
      );

      setPresets(
        ((presetRes.data ?? []) as AnyRow[]).map((p) => ({
          id: String((p as any).id),
          restaurant_id: String((p as any).restaurant_id),
          dept_id: (p as any).dept_id ?? null,
          name: String((p as any).name ?? "Preset"),
          default_start: (p as any).default_start ?? null,
          default_end: (p as any).default_end ?? null,
          default_area_id: (p as any).default_area_id ?? null,
        })),
      );

      const fromISO = dayKeys[0];
      const toISOinc = dayKeys[6];
      const sh = await sb
        .from("service_shifts")
        .select("id,service_date,expected_pax")
        .eq("restaurant_id", restaurantId)
        .gte("service_date", fromISO)
        .lte("service_date", toISOinc);

      if (sh.error) throw sh.error;

      const shiftRows: ShiftRow[] = (sh.data ?? []).map((x: AnyRow) => ({
        id: String((x as any).id),
        service_date: String((x as any).service_date),
        expected_pax: (x as any).expected_pax ?? null,
      }));
      setShifts(shiftRows);

      const shiftIds = shiftRows.map((x) => x.id);
      if (shiftIds.length) {
        const ass = await sb
          .from("service_shift_assignments")
          .select(
            "id,shift_id,staff_id,role,area_id,start_time,end_time,priority",
          )
          .eq("restaurant_id", restaurantId)
          .in("shift_id", shiftIds);

        if (ass.error) throw ass.error;

        setAssignments(
          (ass.data ?? []).map((r: AnyRow) => ({
            id: String((r as any).id),
            shift_id: String((r as any).shift_id),
            staff_id: String((r as any).staff_id),
            role: String((r as any).role ?? ""),
            area_id: ((r as any).area_id as any) ?? null,
            start_time: ((r as any).start_time as any) ?? null,
            end_time: ((r as any).end_time as any) ?? null,
            priority: Number((r as any).priority ?? 0),
          })),
        );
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
      setAbsences((abs.data ?? []) as AnyRow[]);

      setExpandedDepts((prev) => {
        const next = { ...prev };
        const currentDeptIds = Array.from(
          new Set<string>([
            ...deptIds,
            ...((deptRes.data ?? []) as AnyRow[]).map((d: AnyRow) =>
              String((d as any).id),
            ),
            ...((staffRes.data ?? []) as AnyRow[]).map((s: AnyRow) =>
              String((s as any).department_id ?? "NO_DEPT"),
            ),
          ]),
        );
        for (const id of currentDeptIds) if (next[id] == null) next[id] = true;
        return next;
      });
    } catch (e: any) {
      console.error(e);
      setErr(e?.message ?? "Errore caricamento schedule.");
    } finally {
      setLoading(false);
    }
  }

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
      for (const a of assignments) if (a.shift_id === sid) set.add(a.staff_id);
      m.set(dk, set.size);
    }
    return m;
  }, [dayKeys, shiftIdByDate, assignments]);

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
    router.push(
      `/admin/staff/day/${dayISO}?preset=${encodeURIComponent(presetId)}`,
    );
  }

  const printCss = useMemo(() => {
    if (!isPrint) return "";
    return `
@page { size: A4 landscape; margin: 8mm; }
html, body { background: #fff !important; }
* { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.noprint { display: none !important; }
.printRoot { font-family: ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial; }
.printScale { transform: scale(0.86); transform-origin: top left; width: 100%; }
table { border-collapse: separate; border-spacing: 0; }
th, td { padding: 6px 8px !important; }
.printCard { border: 1px solid #e5e7eb; border-radius: 14px; background: #fff; }
.printDeptBar { background: #0f172a; color: #fff; border-radius: 14px; padding: 8px 10px; }
.printCell { border: 1px solid #e5e7eb; border-radius: 12px; background: #fff; }
.printCellEmpty { background: #f8fafc; color: #64748b; }
.printCellAbs { background: #fff1f2; border-color: #fecdd3; color: #9f1239; }
.printSmall { font-size: 11px; }
.printTiny { font-size: 10px; }
`;
  }, [isPrint]);

  const containerClass = isPrint
    ? "printRoot bg-white text-slate-900 min-h-screen"
    : "min-h-screen bg-slate-950 text-slate-50 selection:bg-emerald-400/30";

  const cardClass = isPrint
    ? "printCard"
    : "rounded-2xl border border-white/10 bg-white/5 backdrop-blur-xl shadow-[0_0_0_1px_rgba(255,255,255,0.04)]";

  const colHint = useMemo(() => {
    const parts: string[] = [];
    if (deptCol && deptCol !== "name") parts.push(`reparti: ${deptCol}`);
    if (staffNameCol && staffNameCol !== "full_name")
      parts.push(`staff: ${staffNameCol}`);
    return parts.join(" · ");
  }, [deptCol, staffNameCol]);

  const presetDeptEntries = useMemo(() => {
    const entries = Array.from(presetsByDept.entries());
    entries.sort((a, b) => {
      const an =
        a[0] === "GLOBAL" ? "ZZZ_GLOBAL" : (byDept.get(a[0])?.name ?? a[0]);
      const bn =
        b[0] === "GLOBAL" ? "ZZZ_GLOBAL" : (byDept.get(b[0])?.name ?? b[0]);
      return an.localeCompare(bn);
    });
    return entries;
  }, [presetsByDept, byDept]);

  return (
    <div className={containerClass}>
      {isPrint && <style dangerouslySetInnerHTML={{ __html: printCss }} />}

      <div
        className={cx("mx-auto max-w-7xl px-4 py-5", isPrint && "printScale")}
      >
        <div
          className={cx(
            "flex flex-wrap items-center justify-between gap-3",
            isPrint && "noprint",
          )}
        >
          <div className="flex items-center gap-2">
            <div
              className={cx(
                "h-10 w-10 rounded-2xl grid place-items-center border",
                isPrint
                  ? "bg-white border-slate-200"
                  : "bg-white/10 border-white/10",
              )}
            >
              <Calendar
                className={cx(
                  "h-5 w-5",
                  isPrint ? "text-slate-900" : "text-slate-50",
                )}
              />
            </div>
            <div>
              <div
                className={cx(
                  "text-lg font-semibold tracking-tight",
                  isPrint ? "text-slate-900" : "text-slate-50",
                )}
              >
                STAFF · Schedule (Settimana)
              </div>
              <div
                className={cx(
                  "text-xs",
                  isPrint ? "text-slate-600" : "text-slate-300",
                )}
              >
                {toISO(days[0])} → {toISO(days[6])}
                {colHint ? (
                  <span
                    className={cx(
                      "ml-2",
                      isPrint ? "text-slate-500" : "text-slate-400",
                    )}
                  >
                    · colonne: {colHint}
                  </span>
                ) : null}
              </div>
            </div>
          </div>

          {!isPrint && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={prevWeek}
                className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm hover:bg-white/10"
              >
                ← Settimana
              </button>
              <button
                onClick={thisWeek}
                className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm hover:bg-white/10"
              >
                Oggi
              </button>
              <button
                onClick={nextWeek}
                className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm hover:bg-white/10"
              >
                Settimana →
              </button>

              <button
                onClick={loadAll}
                className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm hover:bg-white/10 inline-flex items-center gap-2"
              >
                <RefreshCw className="h-4 w-4" /> Refresh
              </button>

              <Link
                href="/admin/staff/presets"
                className="rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-3 py-2 text-sm hover:bg-emerald-500/15 inline-flex items-center gap-2"
                title="Gestisci preset turni (multi-tenant)"
              >
                <Zap className="h-4 w-4" /> Preset
              </Link>

              <Link
                href="/admin/staff/schedule?print=1"
                className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm hover:bg-white/10 inline-flex items-center gap-2"
                title="Stampa (A4 Landscape)"
              >
                <Printer className="h-4 w-4" /> Stampa
              </Link>

              <Link
                href="/admin/staff/hub"
                className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm hover:bg-white/10"
              >
                Torna a Hub
              </Link>
            </div>
          )}
        </div>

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

        <div
          className={cx(
            "mt-4 rounded-2xl p-4",
            cardClass,
            isPrint && "printSmall",
          )}
        >
          <div
            className={cx(
              "text-xs font-semibold mb-2",
              isPrint ? "text-slate-700" : "text-slate-300",
            )}
          >
            Riepilogo settimana
          </div>

          <div className="flex flex-wrap gap-2">
            {dayKeys.map((dk) => {
              const d = new Date(dk + "T00:00:00");
              const label = d.toLocaleDateString("it-IT", { weekday: "short" });
              const pax = paxByDate.get(dk) ?? 0;
              const sc = staffCountByDay.get(dk) ?? 0;

              return (
                <div
                  key={dk}
                  className={cx(
                    "rounded-full px-3 py-1 text-xs border",
                    isPrint
                      ? "border-slate-200 bg-slate-50 text-slate-900"
                      : "border-white/10 bg-white/5 text-slate-100",
                  )}
                >
                  <span className="font-semibold">{label}</span>{" "}
                  <span
                    className={cx(
                      isPrint ? "text-slate-700" : "text-slate-300",
                    )}
                  >
                    Pax {pax} · {sc} staff
                  </span>
                </div>
              );
            })}
          </div>

          {!isPrint && presets.length > 0 && (
            <div className="mt-3">
              <div className="text-xs text-slate-300 font-semibold mb-2">
                Preset (1 click) → apre Day Planner del giorno
              </div>

              <div className="space-y-3">
                {presetDeptEntries.map(([deptId, list]) => {
                  const deptName =
                    deptId === "GLOBAL"
                      ? "Preset"
                      : (byDept.get(deptId)?.name ?? deptId);
                  const tint = deptTintClasses(deptName);
                  const todayISO = toISO(new Date());

                  return (
                    <div key={deptId}>
                      <div
                        className={cx("text-xs font-semibold mb-2", tint.text)}
                      >
                        {deptName}
                        <span className="ml-2 text-[11px] text-slate-400">
                          ({list.length})
                        </span>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {list.map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => openDayWithPreset(todayISO, p.id)}
                            className={cx(
                              "rounded-xl border px-3 py-2 text-sm inline-flex items-center gap-2",
                              "transition-colors hover:brightness-110",
                              tint.border,
                              "bg-white/5 hover:bg-white/10",
                            )}
                            title={`Apri ${todayISO} con preset "${p.name}" (${deptName})`}
                          >
                            <Zap className={cx("h-4 w-4", tint.text)} />
                            <span className="font-semibold">{p.name}</span>
                            <span className="text-xs text-slate-300">
                              · {deptName}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="mt-4 grid gap-4">
          {loading ? (
            <div
              className={cx(
                cardClass,
                "p-6 text-sm",
                isPrint ? "text-slate-600" : "text-slate-300",
              )}
            >
              Caricamento…
            </div>
          ) : (
            deptIds.map((deptId) => {
              const deptName =
                byDept.get(deptId)?.name ??
                (deptId === "NO_DEPT" ? "Senza reparto" : deptId);
              const people = staffByDept.get(deptId) ?? [];
              const open = expandedDepts[deptId] ?? true;
              const tint = deptTintClasses(deptName);

              return (
                <div
                  key={deptId}
                  className={cx(
                    cardClass,
                    !isPrint && "overflow-hidden ring-1",
                    !isPrint && tint.ring,
                  )}
                >
                  <div
                    className={cx(
                      isPrint
                        ? "printDeptBar"
                        : "px-4 py-3 border-b flex items-center justify-between",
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
                      className={cx(
                        "flex items-center gap-2 text-left",
                        isPrint ? "cursor-default" : "w-full",
                      )}
                      disabled={isPrint}
                      title={isPrint ? "" : "Apri/chiudi reparto"}
                    >
                      {!isPrint &&
                        (open ? (
                          <ChevronDown className="h-4 w-4 text-slate-200" />
                        ) : (
                          <ChevronRight className="h-4 w-4 text-slate-200" />
                        ))}
                      <div
                        className={cx(
                          "text-sm font-semibold",
                          isPrint ? "text-white" : tint.text,
                        )}
                      >
                        {deptName}
                      </div>
                      <div
                        className={cx(
                          "text-xs",
                          isPrint ? "text-white/80" : "text-slate-300",
                        )}
                      >
                        ({people.length})
                      </div>
                    </button>
                  </div>

                  {(isPrint || open) && (
                    <div className="overflow-x-auto">
                      <table
                        className={cx(
                          "w-full",
                          isPrint ? "printSmall" : "text-sm",
                        )}
                      >
                        <thead>
                          <tr
                            className={cx(
                              "text-left",
                              isPrint ? "text-slate-700" : "text-slate-300",
                            )}
                          >
                            <th
                              className={cx(
                                "px-4 py-2 w-[260px]",
                                isPrint && "printTiny",
                              )}
                            >
                              Staff
                            </th>
                            {days.map((d, i) => (
                              <th
                                key={i}
                                className={cx(
                                  "px-3 py-2 min-w-[150px]",
                                  isPrint && "min-w-[132px] printTiny",
                                )}
                              >
                                {d.toLocaleDateString("it-IT", {
                                  weekday: "short",
                                  day: "2-digit",
                                  month: "2-digit",
                                })}
                              </th>
                            ))}
                          </tr>
                        </thead>

                        <tbody
                          className={cx(
                            isPrint ? "" : "divide-y divide-white/10",
                          )}
                        >
                          {people.map((p) => (
                            <tr key={p.id} className="align-top">
                              <td className="px-4 py-3">
                                <div
                                  className={cx(
                                    "font-semibold",
                                    isPrint
                                      ? "text-slate-900"
                                      : "text-slate-50",
                                  )}
                                >
                                  {p.display_name}
                                </div>
                                <div
                                  className={cx(
                                    "text-xs",
                                    isPrint
                                      ? "text-slate-600"
                                      : "text-slate-400",
                                  )}
                                >
                                  Ruolo: {roleBaseName(p)}
                                </div>
                              </td>

                              {dayKeys.map((dk) => {
                                const sid = shiftIdByDate.get(dk);
                                const absentKind = isAbsentOnDay(p.id, dk);

                                const list = sid
                                  ? (assignmentsByStaffShift.get(
                                      `${p.id}::${sid}`,
                                    ) ?? [])
                                  : [];
                                const a0 = list.find((x) => x.priority === 0);
                                const a1 = list.find((x) => x.priority === 1);

                                const r0 = a0
                                  ? formatRange(a0.start_time, a0.end_time)
                                  : "";
                                const r1 = a1
                                  ? formatRange(a1.start_time, a1.end_time)
                                  : "";

                                const has = !!(r0 || r1);

                                const cellInner = absentKind ? (
                                  <div
                                    className={cx(
                                      isPrint ? "printTiny" : "text-sm",
                                      "font-semibold",
                                    )}
                                  >
                                    ❌ {absentKind}
                                  </div>
                                ) : has ? (
                                  <div className="space-y-1">
                                    {r0 && (
                                      <div
                                        className={cx(
                                          isPrint ? "printTiny" : "text-xs",
                                          "font-semibold",
                                        )}
                                      >
                                        {r0}
                                      </div>
                                    )}
                                    {r1 && (
                                      <div
                                        className={cx(
                                          isPrint ? "printTiny" : "text-xs",
                                          "font-semibold",
                                        )}
                                      >
                                        {r1}
                                      </div>
                                    )}
                                    {!r0 && r1 && (
                                      <div
                                        className={cx(
                                          isPrint ? "printTiny" : "text-xs",
                                        )}
                                      >
                                        {r1}
                                      </div>
                                    )}
                                  </div>
                                ) : (
                                  <div
                                    className={cx(
                                      isPrint ? "printTiny" : "text-xs",
                                      isPrint
                                        ? "text-slate-500"
                                        : "text-slate-400",
                                    )}
                                  >
                                    Vuoto
                                  </div>
                                );

                                const baseButtonClass = isPrint
                                  ? cx(
                                      "w-full rounded-xl px-3 py-3 text-left",
                                      "printCell",
                                      !has && "printCellEmpty",
                                      absentKind && "printCellAbs",
                                    )
                                  : cx(
                                      "w-full rounded-xl border px-3 py-3 text-left transition-colors",
                                      "border-white/10",
                                      "hover:bg-white/10",
                                      absentKind &&
                                        "bg-red-500/10 border-red-500/30",
                                      has &&
                                        !absentKind &&
                                        "bg-emerald-500/10 border-emerald-400/20",
                                    );

                                return (
                                  <td key={dk} className="px-3 py-3">
                                    {isPrint ? (
                                      <div className={baseButtonClass}>
                                        {cellInner}
                                      </div>
                                    ) : (
                                      <button
                                        onClick={() => goDay(dk)}
                                        className={baseButtonClass}
                                        title={`Apri Day Planner · ${dk}`}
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
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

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
