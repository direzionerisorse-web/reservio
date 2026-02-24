// app/admin/staff/schedule/print/page.tsx
"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import { useRestaurantStore } from "@/lib/store";

type AnyRow = Record<string, unknown>;
type Dept = { id: string; name: string };
type Role = { id: string; name: string; department_id?: string | null };
type Staff = {
  id: string;
  display_name: string;
  department_id?: string | null;
  role_id?: string | null;
  is_active?: boolean | null;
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

type AbsenceRowUI = {
  staff_id: string;
  date_from: string;
  date_to: string;
  kind: string;
};

const sb: any = supabase;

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
function isISODate(s: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(s);
}

function toHHMM(v: unknown): string {
  const s = String(v ?? "").trim();
  if (!s) return "";
  if (/^\d{2}:\d{2}:\d{2}$/.test(s)) return s.slice(0, 5);
  if (/^\d{2}:\d{2}$/.test(s)) return s;
  const m = s.match(/^(\d{2}:\d{2})/);
  return m?.[1] ?? "";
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

function fmtDayHeader(iso: string) {
  const [y, m, d] = iso.split("-").map((n) => parseInt(n, 10));
  const dt = new Date(y, (m || 1) - 1, d || 1);
  return dt.toLocaleDateString("it-IT", {
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
  });
}

function joinHours(
  a0?: { s: string; e: string },
  a1?: { s: string; e: string },
) {
  const line = (x?: { s: string; e: string }) => {
    if (!x) return "";
    const s = x.s || "";
    const e = x.e || "";
    if (!s && !e) return "";
    return `${s || "--:--"}-${e || "--:--"}`;
  };
  const l0 = line(a0);
  const l1 = line(a1);
  if (l0 && l1) return `${l0}\n${l1}`;
  return l0 || l1 || "";
}

function toAbsenceUI(r: AnyRow): AbsenceRowUI | null {
  const staffId = String((r as any)?.staff_id ?? "").trim();
  const from = String((r as any)?.date_from ?? "").trim();
  const to = String((r as any)?.date_to ?? "").trim();
  const kindRaw =
    String((r as any)?.kind ?? (r as any)?.type ?? "").trim() || "ASSENZA";

  if (!staffId || !from || !to) return null;
  if (!isISODate(from) || !isISODate(to)) return null;

  return {
    staff_id: staffId,
    date_from: from,
    date_to: to,
    kind: kindRaw,
  };
}

export default function StaffSchedulePrintPage() {
  const sp = useSearchParams();
  const { restaurantId } = useRestaurantStore() as any;

  // weekStart: ISO Monday. If missing -> this week.
  const weekStartParam = sp.get("weekStart") || "";
  const weekStart = useMemo(() => {
    if (isISODate(weekStartParam)) {
      const [y, m, d] = weekStartParam.split("-").map((n) => parseInt(n, 10));
      return new Date(y, (m || 1) - 1, d || 1);
    }
    return startOfWeekMonday(new Date());
  }, [weekStartParam]);

  const days = useMemo(
    () => Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)),
    [weekStart],
  );
  const dayKeys = useMemo(() => days.map(toISO), [days]);
  const weekLabel = `${dayKeys[0]} → ${dayKeys[6]}`;

  const [loading, setLoading] = useState(true);
  const [restaurantName, setRestaurantName] = useState("");
  const [deptCol, setDeptCol] = useState("name");
  const [staffNameCol, setStaffNameCol] = useState("full_name");

  const [depts, setDepts] = useState<Dept[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [staff, setStaff] = useState<Staff[]>([]);
  const [shifts, setShifts] = useState<ShiftRow[]>([]);
  const [assignments, setAssignments] = useState<AssignmentRow[]>([]);
  const [absences, setAbsences] = useState<AbsenceRowUI[]>([]);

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

  const expectedPaxByDate = useMemo(() => {
    const m = new Map<string, number>();
    for (const s of shifts) m.set(s.service_date, Number(s.expected_pax ?? 0));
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
    const m = new Map<string, AbsenceRowUI[]>();
    for (const r of absences) {
      const sid = r.staff_id;
      if (!sid) continue;
      if (!m.has(sid)) m.set(sid, []);
      m.get(sid)!.push(r);
    }
    return m;
  }, [absences]);

  function isAbsentOnDay(staffId: string, dayISO: string): string | null {
    const list = absencesByStaff.get(staffId) ?? [];
    for (const r of list) {
      if (r.date_from <= dayISO && dayISO <= r.date_to) return r.kind || "ASSENZA";
    }
    return null;
  }

  const printCss = useMemo(() => {
    return `
@page { size: A4 landscape; margin: 8mm; }
html, body { background: #fff !important; }
* { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.noprint { display:none !important; }

/* One-page force: shrink if needed */
@media print {
  .sheet { 
    transform: scale(var(--print-scale, 0.92));
    transform-origin: top left;
    width: 100%;
  }
}

/* Layout */
.h1 { font-size: 16px; font-weight: 800; margin: 0; letter-spacing: -0.01em; }
.sub { font-size: 10px; color: #475569; margin-top: 3px; }
.toprow { display:flex; align-items:flex-start; justify-content:space-between; gap: 10px; }

.badges { display:flex; flex-wrap:wrap; gap: 6px; margin-top: 8px; }
.badge { border: 1px solid #e5e7eb; border-radius: 999px; padding: 3px 8px; font-size: 10px; color:#0f172a; background:#fff; }

.section { margin-top: 10px; border: 1px solid #e5e7eb; border-radius: 10px; overflow:hidden; }
.sectionHead { padding: 6px 8px; background:#f8fafc; border-bottom: 1px solid #e5e7eb; display:flex; align-items:center; justify-content:space-between; }
.sectionTitle { font-size: 11px; font-weight: 800; color:#0f172a; }
.sectionMeta { font-size: 10px; color:#475569; }

table { width: 100%; border-collapse: collapse; table-layout: fixed; }
th, td { border-top: 1px solid #eef2f7; padding: 5px 6px; vertical-align: top; }
thead th { background:#fff; border-top:none; border-bottom:1px solid #e5e7eb; font-size: 10px; color:#334155; }
th.staffCol { width: 210px; }
td { font-size: 10px; color:#0f172a; }

.staffName { font-weight: 800; font-size: 10.5px; }
.staffRole { font-size: 9.5px; color:#64748b; margin-top: 1px; }

.cell { 
  border: 1px solid #e5e7eb; 
  border-radius: 8px; 
  padding: 4px 6px; 
  min-height: 24px;
  white-space: pre-line;
}
.cellEmpty { color:#94a3b8; }
.cellAbs { border-color:#fecaca; background:#fff7ed; color:#7c2d12; }
`;
  }, []);

  const colHint = useMemo(() => {
    const parts: string[] = [];
    if (deptCol && deptCol !== "name") parts.push(`reparti: ${deptCol}`);
    if (staffNameCol && staffNameCol !== "full_name")
      parts.push(`staff: ${staffNameCol}`);
    return parts.join(" · ");
  }, [deptCol, staffNameCol]);

  useEffect(() => {
    let cancelled = false;

    async function run() {
      setLoading(true);
      if (!restaurantId) {
        setLoading(false);
        return;
      }

      try {
        const dcol = await probeFirstWorkingColumn("ops_departments", [
          "name",
          "label",
          "title",
        ]);
        const sncol = await probeFirstWorkingColumn("staff_people", [
          "full_name",
          "name",
          "display_name",
        ]);
        if (cancelled) return;

        setDeptCol(dcol ?? "name");
        setStaffNameCol(sncol ?? "full_name");

        const fromISO = dayKeys[0];
        const toISOex = dayKeys[6];

        const [rRes, deptRes, roleRes, staffRes, shRes, absRes] =
          await Promise.all([
            sb
              .from("restaurants")
              .select("id,name")
              .eq("id", restaurantId)
              .maybeSingle(),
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
              .from("service_shifts")
              .select("id,service_date,expected_pax")
              .eq("restaurant_id", restaurantId)
              .gte("service_date", fromISO)
              .lte("service_date", toISOex),
            sb
              .from("staff_absences")
              .select("*")
              .eq("restaurant_id", restaurantId)
              .lte("date_from", toISOex)
              .gte("date_to", fromISO),
          ]);

        if (cancelled) return;

        if (rRes.error) console.warn(rRes.error);
        if (deptRes.error) throw deptRes.error;
        if (roleRes.error) throw roleRes.error;
        if (staffRes.error) throw staffRes.error;
        if (shRes.error) throw shRes.error;
        if (absRes.error) throw absRes.error;

        setRestaurantName(rRes.data?.name || "");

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

        const shiftRows: ShiftRow[] = (shRes.data ?? []).map((x: AnyRow) => ({
          id: String((x as any).id),
          service_date: String((x as any).service_date),
          expected_pax: (x as any).expected_pax ?? 0,
        }));
        setShifts(shiftRows);

        // DBRaw -> normalize -> UI (absences)
        const absUI: AbsenceRowUI[] = [];
        for (const r of absRes.data ?? []) {
          const x = toAbsenceUI(r as AnyRow);
          if (x) absUI.push(x);
        }
        setAbsences(absUI);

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
      } catch (e: any) {
        console.warn(e);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    run();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restaurantId, weekStart.getTime()]);

  if (!restaurantId) {
    return (
      <div className="p-4">
        <div className="text-sm text-red-700">RestaurantId mancante.</div>
        <Link className="text-blue-600 underline" href="/admin/staff/schedule">
          Torna a Schedule
        </Link>
      </div>
    );
  }

  return (
    <div className="bg-white text-slate-900 min-h-screen">
      <style dangerouslySetInnerHTML={{ __html: printCss }} />

      <div className="noprint border-b bg-white/95 backdrop-blur sticky top-0">
        <div className="mx-auto max-w-6xl px-4 py-3 flex items-center gap-2">
          <Link
            className="rounded-lg border px-3 py-1.5 text-sm hover:bg-slate-50"
            href={`/admin/staff/schedule`}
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
          <div className="ml-auto text-xs text-slate-500">
            A4 Landscape · 1 pagina
          </div>
        </div>
      </div>

      <div
        className="sheet mx-auto max-w-6xl px-4 py-5"
        style={{ ["--print-scale" as any]: 0.92 }}
      >
        <div className="toprow">
          <div>
            <h1 className="h1">STAFF · Schedule (Settimana)</h1>
            <div className="sub">
              {restaurantName || "Ristorante"} · {weekLabel}
              {colHint ? <span> · colonne: {colHint}</span> : null}
            </div>
          </div>
        </div>

        <div className="badges">
          {dayKeys.map((dk) => (
            <div key={dk} className="badge">
              <strong style={{ marginRight: 6 }}>{fmtDayHeader(dk)}</strong>
              Pax {expectedPaxByDate.get(dk) ?? 0}
            </div>
          ))}
        </div>

        {loading ? (
          <div style={{ marginTop: 12, fontSize: 11, color: "#475569" }}>
            Caricamento…
          </div>
        ) : (
          deptIds.map((deptId) => {
            const deptName =
              byDept.get(deptId)?.name ??
              (deptId === "NO_DEPT" ? "Senza reparto" : deptId);
            const people = staffByDept.get(deptId) ?? [];

            return (
              <div key={deptId} className="section">
                <div className="sectionHead">
                  <div className="sectionTitle">{deptName}</div>
                  <div className="sectionMeta">{people.length} persone</div>
                </div>

                <table>
                  <thead>
                    <tr>
                      <th className="staffCol" style={{ textAlign: "left" }}>
                        Staff
                      </th>
                      {dayKeys.map((dk) => (
                        <th key={dk} style={{ textAlign: "left" }}>
                          {fmtDayHeader(dk)}
                        </th>
                      ))}
                    </tr>
                  </thead>

                  <tbody>
                    {people.map((p) => {
                      const baseRole = p.role_id
                        ? (byRole.get(String(p.role_id))?.name ?? "—")
                        : "—";

                      return (
                        <tr key={p.id}>
                          <td>
                            <div className="staffName">{p.display_name}</div>
                            <div className="staffRole">{baseRole}</div>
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

                            const txt = absentKind
                              ? `ASSENZA\n${absentKind}`
                              : joinHours(
                                  a0
                                    ? {
                                        s: toHHMM(a0.start_time),
                                        e: toHHMM(a0.end_time),
                                      }
                                    : undefined,
                                  a1
                                    ? {
                                        s: toHHMM(a1.start_time),
                                        e: toHHMM(a1.end_time),
                                      }
                                    : undefined,
                                );

                            return (
                              <td key={dk}>
                                <div
                                  className={`cell ${absentKind ? "cellAbs" : ""}`}
                                >
                                  {txt ? (
                                    <span>{txt}</span>
                                  ) : (
                                    <span className="cellEmpty">Vuoto</span>
                                  )}
                                </div>
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}