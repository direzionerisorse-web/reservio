// app/admin/staff/page.tsx
"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabaseClient";
import { getTenantId, setTenantId } from "@/lib/ops/tenant";
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  X,
  Phone,
  Users2,
  Layers,
  CalendarDays,
  RefreshCw,
  CheckCircle2,
  XCircle,
} from "lucide-react";

type StaffRow = {
  id: string;
  restaurant_id: string;
  full_name: string;
  phone: string | null;
  is_active: boolean;
  roles: string[]; // legacy, keep
  job_title: string | null;
  department_id: string | null;
  role_id: string | null;
  allowed_area_ids: string[];
};

type DepartmentRow = {
  id: string;
  restaurant_id: string;
  name: string;
  color: string | null;
  sort_order: number;
  is_active: boolean;
};

type RoleRow = {
  id: string;
  restaurant_id: string;
  department_id: string | null;
  name: string;
  color: string | null;
  sort_order: number;
  is_active: boolean;
};

type AreaRow = {
  id: string;
  name?: string;
  label?: string;
  title?: string;
  slug?: string;
};

type RoleAreaRuleRow = {
  id: string;
  restaurant_id: string;
  role_id: string;
  mode: "ANY" | "ONLY_LIST";
  allowed_area_ids: string[];
};

function clsx(...xs: Array<string | false | null | undefined>) {
  return xs.filter(Boolean).join(" ");
}

// ==========================
// DBRaw → UI helpers (no casts bugiardi)
// ==========================
function isRecord(x: unknown): x is Record<string, unknown> {
  return !!x && typeof x === "object" && !Array.isArray(x);
}

function asArray(x: unknown): unknown[] {
  return Array.isArray(x) ? x : [];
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

function toMode(x: unknown): "ANY" | "ONLY_LIST" {
  return x === "ONLY_LIST" ? "ONLY_LIST" : "ANY";
}

function stringArray(x: unknown): string[] {
  if (!Array.isArray(x)) return [];
  const out: string[] = [];
  for (const v of x) {
    if (typeof v === "string" && v.trim()) out.push(v);
  }
  return out;
}

// ==========================
// Normalizers per tabella
// ==========================
function normalizeStaff(raw: unknown): StaffRow | null {
  if (!isRecord(raw)) return null;

  const id = asString(raw.id);
  const restaurant_id = asString(raw.restaurant_id);
  if (!id || !restaurant_id) return null;

  const full_name = (asString(raw.full_name) ?? "").trim();
  const phone = asString(raw.phone);
  const job_title = asString(raw.job_title);
  const department_id = asString(raw.department_id);
  const role_id = asString(raw.role_id);

  return {
    id,
    restaurant_id,
    full_name,
    phone: phone && phone.trim() ? phone.trim() : null,
    is_active: asBoolean(raw.is_active) ?? true,
    roles: stringArray(raw.roles), // legacy
    job_title: job_title && job_title.trim() ? job_title.trim() : null,
    department_id: department_id && department_id.trim() ? department_id : null,
    role_id: role_id && role_id.trim() ? role_id : null,
    allowed_area_ids: stringArray(raw.allowed_area_ids),
  };
}

function normalizeDepartment(raw: unknown): DepartmentRow | null {
  if (!isRecord(raw)) return null;

  const id = asString(raw.id);
  const restaurant_id = asString(raw.restaurant_id);
  if (!id || !restaurant_id) return null;

  const name = (asString(raw.name) ?? "").trim();
  const color = asString(raw.color);
  const sort_order = asNumber(raw.sort_order) ?? 0;

  return {
    id,
    restaurant_id,
    name,
    color: color && color.trim() ? color.trim() : null,
    sort_order: Number(sort_order) || 0,
    is_active: asBoolean(raw.is_active) ?? true,
  };
}

function normalizeRole(raw: unknown): RoleRow | null {
  if (!isRecord(raw)) return null;

  const id = asString(raw.id);
  const restaurant_id = asString(raw.restaurant_id);
  if (!id || !restaurant_id) return null;

  const department_id = asString(raw.department_id);
  const name = (asString(raw.name) ?? "").trim();
  const color = asString(raw.color);
  const sort_order = asNumber(raw.sort_order) ?? 0;

  return {
    id,
    restaurant_id,
    department_id: department_id && department_id.trim() ? department_id : null,
    name,
    color: color && color.trim() ? color.trim() : null,
    sort_order: Number(sort_order) || 0,
    is_active: asBoolean(raw.is_active) ?? true,
  };
}

function normalizeArea(raw: unknown): AreaRow | null {
  if (!isRecord(raw)) return null;

  const id = asString(raw.id);
  if (!id) return null;

  const name = asString(raw.name) ?? undefined;
  const label = asString(raw.label) ?? undefined;
  const title = asString(raw.title) ?? undefined;
  const slug = asString(raw.slug) ?? undefined;

  return { id, name, label, title, slug };
}

function normalizeRule(raw: unknown): RoleAreaRuleRow | null {
  if (!isRecord(raw)) return null;

  const id = asString(raw.id);
  const restaurant_id = asString(raw.restaurant_id);
  const role_id = asString(raw.role_id);
  if (!id || !restaurant_id || !role_id) return null;

  return {
    id,
    restaurant_id,
    role_id,
    mode: toMode(raw.mode),
    allowed_area_ids: stringArray(raw.allowed_area_ids),
  };
}

function safeAreaLabel(a: AreaRow) {
  return a.name ?? a.label ?? a.title ?? a.slug ?? a.id ?? "Area";
}

function ColorDot({ color }: { color?: string | null }) {
  const c = color?.trim() || "";
  return (
    <span
      className="inline-block w-2.5 h-2.5 rounded-full border border-white/15"
      style={{ background: c || "rgba(255,255,255,0.20)" }}
      title={c || "auto"}
    />
  );
}

function ModalShell({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-[1000] bg-black/55 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-3xl rounded-3xl border border-white/10 bg-slate-950/95 shadow-[0_0_80px_rgba(0,0,0,0.6)] overflow-hidden">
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

export default function StaffPeoplePage() {
  const [tenantId, setTenant] = useState<string | null>(null);
  const [tenantManual, setTenantManual] = useState<string>("");

  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  const [staff, setStaff] = useState<StaffRow[]>([]);
  const [departments, setDepartments] = useState<DepartmentRow[]>([]);
  const [roles, setRoles] = useState<RoleRow[]>([]);
  const [areas, setAreas] = useState<AreaRow[]>([]);
  const [rules, setRules] = useState<RoleAreaRuleRow[]>([]);

  const [q, setQ] = useState("");
  const [deptFilter, setDeptFilter] = useState<string>("ALL");
  const [activeOnly, setActiveOnly] = useState(true);

  const [modal, setModal] = useState<{ open: boolean; edit?: StaffRow | null }>(
    { open: false },
  );

  const sb = supabase;

  useEffect(() => {
    const rid = getTenantId();
    setTenant(rid);
    setTenantManual(rid ?? "");
  }, []);

  async function loadAll(rid: string) {
    setLoading(true);
    setErr(null);

    const [sRes, dRes, rRes, aRes, ruleRes] = await Promise.all([
      sb
        .from("staff_people")
        .select("*")
        .eq("restaurant_id", rid)
        .order("full_name", { ascending: true }),
      sb
        .from("ops_departments")
        .select("*")
        .eq("restaurant_id", rid)
        .order("sort_order", { ascending: true })
        .order("name", { ascending: true }),
      sb
        .from("ops_roles")
        .select("*")
        .eq("restaurant_id", rid)
        .order("sort_order", { ascending: true })
        .order("name", { ascending: true }),
      sb
        .from("restaurant_areas")
        .select("*")
        .eq("restaurant_id", rid)
        .order("name", { ascending: true }),
      sb.from("ops_role_area_rules").select("*").eq("restaurant_id", rid),
    ]);

    const firstErr =
      sRes.error?.message ||
      dRes.error?.message ||
      rRes.error?.message ||
      aRes.error?.message ||
      ruleRes.error?.message ||
      null;

    if (firstErr) setErr(firstErr);

    const staffUI: StaffRow[] = [];
    for (const item of asArray(sRes.data)) {
      const v = normalizeStaff(item);
      if (v) staffUI.push(v);
    }

    const deptUI: DepartmentRow[] = [];
    for (const item of asArray(dRes.data)) {
      const v = normalizeDepartment(item);
      if (v) deptUI.push(v);
    }

    const roleUI: RoleRow[] = [];
    for (const item of asArray(rRes.data)) {
      const v = normalizeRole(item);
      if (v) roleUI.push(v);
    }

    const areaUI: AreaRow[] = [];
    for (const item of asArray(aRes.data)) {
      const v = normalizeArea(item);
      if (v) areaUI.push(v);
    }

    const ruleUI: RoleAreaRuleRow[] = [];
    for (const item of asArray(ruleRes.data)) {
      const v = normalizeRule(item);
      if (v) ruleUI.push(v);
    }

    setStaff(staffUI);
    setDepartments(deptUI);
    setRoles(roleUI);
    setAreas(areaUI);
    setRules(ruleUI);

    setLoading(false);
  }

  useEffect(() => {
    if (!tenantId) {
      setLoading(false);
      return;
    }
    loadAll(tenantId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tenantId]);

  const deptById = useMemo(() => {
    const m = new Map<string, DepartmentRow>();
    for (const d of departments) m.set(d.id, d);
    return m;
  }, [departments]);

  const roleById = useMemo(() => {
    const m = new Map<string, RoleRow>();
    for (const r of roles) m.set(r.id, r);
    return m;
  }, [roles]);

  const ruleByRoleId = useMemo(() => {
    const m = new Map<string, RoleAreaRuleRow>();
    for (const rr of rules) m.set(rr.role_id, rr);
    return m;
  }, [rules]);

  const filtered = useMemo(() => {
    const qq = q.trim().toLowerCase();
    return staff.filter((s) => {
      if (activeOnly && !s.is_active) return false;
      if (deptFilter !== "ALL" && (s.department_id ?? "") !== deptFilter)
        return false;
      if (!qq) return true;
      const dept = s.department_id ? deptById.get(s.department_id)?.name : "";
      const role = s.role_id ? roleById.get(s.role_id)?.name : "";
      const hay =
        `${s.full_name} ${s.phone ?? ""} ${s.job_title ?? ""} ${dept ?? ""} ${role ?? ""}`.toLowerCase();
      return hay.includes(qq);
    });
  }, [staff, q, activeOnly, deptFilter, deptById, roleById]);

  function openNew() {
    setModal({ open: true, edit: null });
  }
  function openEdit(row: StaffRow) {
    setModal({ open: true, edit: row });
  }

  async function deleteStaff(id: string) {
    if (!tenantId) return;
    if (!confirm("Eliminare questa persona?")) return;
    const res = await sb.from("staff_people").delete().eq("id", id);
    if (res.error) setErr(res.error.message);
    await loadAll(tenantId);
  }

  async function upsertStaff(payload: Partial<StaffRow>) {
    if (!tenantId) return;
    setErr(null);

    const res = await sb
      .from("staff_people")
      .upsert(
        {
          restaurant_id: tenantId,
          id: payload.id,
          full_name: (payload.full_name || "").trim(),
          phone: (payload.phone || "").trim() || null,
          is_active: payload.is_active ?? true,
          job_title: (payload.job_title || "").trim() || null,
          department_id: payload.department_id ?? null,
          role_id: payload.role_id ?? null,
          allowed_area_ids: Array.isArray(payload.allowed_area_ids)
            ? payload.allowed_area_ids
            : [],
        },
        { onConflict: "id" },
      )
      .select("*")
      .single();

    if (res.error) setErr(res.error.message);
    await loadAll(tenantId);
  }

  function TenantGate() {
    if (tenantId) return null;
    return (
      <div className="mt-4 rounded-2xl border border-amber-400/20 bg-amber-950/10 p-4">
        <div className="text-sm text-amber-200/90 font-semibold">
          Imposta ristorante (tenant)
        </div>
        <p className="text-xs text-amber-200/80 mt-1">
          Non trovo <code>active-restaurant-id</code>. Incolla l’UUID del
          ristorante e salva.
        </p>
        <div className="mt-3 flex items-center gap-2">
          <input
            value={tenantManual}
            onChange={(e) => setTenantManual(e.target.value)}
            placeholder="UUID ristorante"
            className="w-full max-w-xl rounded-xl bg-slate-950/60 border border-white/10 px-3 py-2 text-sm outline-none focus:border-cyan-300/40"
          />
          <button
            onClick={() => {
              const v = tenantManual.trim();
              if (!v) return;
              setTenantId(v);
              setTenant(v);
            }}
            className="rounded-xl bg-amber-500/20 hover:bg-amber-500/25 border border-amber-400/30 px-3 py-2 text-sm font-semibold"
          >
            Salva
          </button>
        </div>
      </div>
    );
  }

  return (
    <main className="min-h-[calc(100vh-1px)] bg-gradient-to-b from-slate-950 via-slate-950 to-slate-900 text-slate-50 px-4 sm:px-6 py-6">
      <div className="max-w-6xl mx-auto">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl border border-white/10 bg-slate-900/60 flex items-center justify-center">
              <Users2 className="w-5 h-5 text-slate-200" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-semibold tracking-tight">
                Staff
              </h1>
              <p className="text-sm text-slate-300/80">
                Anagrafica persone. Collega reparto/figura e (se serve) le aree
                consentite.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/admin/staff/config"
              className="inline-flex items-center gap-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 px-3 py-2 text-sm font-semibold"
              title="Config reparti/figure"
            >
              <Layers className="w-4 h-4" />
              Config
            </Link>

            <Link
              href="/admin/staff/schedule"
              className="inline-flex items-center gap-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 px-3 py-2 text-sm font-semibold"
              title="Turni & presenze"
            >
              <CalendarDays className="w-4 h-4" />
              Turni
            </Link>

            <button
              onClick={() => tenantId && loadAll(tenantId)}
              className="inline-flex items-center gap-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 px-3 py-2 text-sm font-semibold"
              title="Ricarica"
            >
              <RefreshCw className="w-4 h-4" />
              Ricarica
            </button>

            <button
              onClick={openNew}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/20 border border-emerald-400/20 px-3 py-2 text-sm font-semibold text-emerald-100"
            >
              <Plus className="w-4 h-4" />
              Nuova persona
            </button>
          </div>
        </div>

        <TenantGate />

        {err && (
          <div className="mt-4 rounded-2xl border border-rose-500/25 bg-rose-950/20 p-4 text-sm text-rose-200">
            {err}
          </div>
        )}

        <div className="mt-5 rounded-3xl border border-white/10 bg-white/5 p-4">
          <div className="flex flex-col md:flex-row gap-3 md:items-center md:justify-between">
            <div className="flex items-center gap-2 w-full md:max-w-xl">
              <div className="w-10 h-10 rounded-2xl border border-white/10 bg-white/5 flex items-center justify-center">
                <Search className="w-4 h-4" />
              </div>
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Cerca nome, telefono, reparto, figura…"
                className="w-full rounded-2xl bg-slate-950/40 border border-white/10 px-3 py-2 text-sm outline-none focus:border-cyan-300/40"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={deptFilter}
                onChange={(e) => setDeptFilter(e.target.value)}
                className="rounded-2xl bg-slate-950/40 border border-white/10 px-3 py-2 text-sm outline-none focus:border-cyan-300/40"
              >
                <option value="ALL">Tutti i reparti</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>

              <label className="inline-flex items-center gap-2 text-sm text-slate-200 px-3 py-2 rounded-2xl border border-white/10 bg-white/5">
                <input
                  type="checkbox"
                  checked={activeOnly}
                  onChange={(e) => setActiveOnly(e.target.checked)}
                />
                Solo attivi
              </label>
            </div>
          </div>
        </div>

        <div className="mt-4 rounded-3xl border border-white/10 bg-white/5 overflow-hidden">
          <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
            <div className="text-sm text-slate-200">
              {loading ? "Caricamento…" : `${filtered.length} persone`}
            </div>
          </div>

          <div className="divide-y divide-white/10">
            {loading ? (
              <div className="p-4 text-sm text-slate-300/70">Caricamento…</div>
            ) : filtered.length === 0 ? (
              <div className="p-4 text-sm text-slate-300/70">
                Nessun risultato.
              </div>
            ) : (
              filtered.map((s) => {
                const dept = s.department_id ? deptById.get(s.department_id) : null;
                const role = s.role_id ? roleById.get(s.role_id) : null;
                return (
                  <div
                    key={s.id}
                    className={clsx(
                      "px-4 py-3 flex items-center justify-between gap-3",
                      !s.is_active && "opacity-80",
                    )}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        {s.is_active ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-300" />
                        ) : (
                          <XCircle className="w-4 h-4 text-slate-400/70" />
                        )}
                        <div className="font-semibold text-slate-50 truncate">
                          {s.full_name}
                        </div>
                        {dept ? (
                          <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-slate-200">
                            <ColorDot color={dept.color} /> {dept.name}
                          </span>
                        ) : null}
                        {role ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-slate-200">
                            {role.name}
                          </span>
                        ) : null}
                      </div>

                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-300/70">
                        {s.phone ? (
                          <span className="inline-flex items-center gap-1">
                            <Phone className="w-3.5 h-3.5" /> {s.phone}
                          </span>
                        ) : null}
                        {s.job_title ? (
                          <span className="truncate">• {s.job_title}</span>
                        ) : null}

                        {s.allowed_area_ids?.length ? (
                          <span className="truncate">
                            • Aree override: {s.allowed_area_ids.length}
                          </span>
                        ) : role &&
                          ruleByRoleId.get(role.id)?.mode === "ONLY_LIST" ? (
                          <span className="truncate">• Aree da regola ruolo</span>
                        ) : (
                          <span className="truncate">• Aree: tutte</span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => openEdit(s)}
                        className="w-10 h-10 rounded-2xl border border-white/10 bg-white/5 hover:bg-white/10 flex items-center justify-center"
                        title="Modifica"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => deleteStaff(s.id)}
                        className="w-10 h-10 rounded-2xl border border-rose-400/20 bg-rose-500/10 hover:bg-rose-500/15 flex items-center justify-center"
                        title="Elimina"
                      >
                        <Trash2 className="w-4 h-4 text-rose-200" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {modal.open && (
          <StaffModal
            edit={modal.edit ?? null}
            departments={departments}
            roles={roles}
            areas={areas}
            ruleByRoleId={ruleByRoleId}
            onClose={() => setModal({ open: false })}
            onSave={upsertStaff}
          />
        )}
      </div>
    </main>
  );
}

function StaffModal({
  edit,
  departments,
  roles,
  areas,
  ruleByRoleId,
  onClose,
  onSave,
}: {
  edit: StaffRow | null;
  departments: DepartmentRow[];
  roles: RoleRow[];
  areas: AreaRow[];
  ruleByRoleId: Map<string, RoleAreaRuleRow>;
  onClose: () => void;
  onSave: (payload: Partial<StaffRow>) => Promise<void>;
}) {
  const [fullName, setFullName] = useState(edit?.full_name ?? "");
  const [phone, setPhone] = useState(edit?.phone ?? "");
  const [active, setActive] = useState(edit?.is_active ?? true);

  const [departmentId, setDepartmentId] = useState<string>(
    edit?.department_id ?? "",
  );
  const [roleId, setRoleId] = useState<string>(edit?.role_id ?? "");
  const [jobTitle, setJobTitle] = useState<string>(edit?.job_title ?? "");

  const [overrideAreas, setOverrideAreas] = useState<string[]>(
    edit?.allowed_area_ids ?? [],
  );

  const rolesForDept = useMemo(() => {
    if (!departmentId) return roles;
    return roles.filter((r) => r.department_id === departmentId);
  }, [roles, departmentId]);

  useEffect(() => {
    if (roleId && departmentId) {
      const r = roles.find((x) => x.id === roleId);
      if (r && r.department_id !== departmentId) setRoleId("");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [departmentId]);

  const roleRule = roleId ? ruleByRoleId.get(roleId) : null;

  const effectiveAreaOptions = useMemo(() => {
    if (overrideAreas.length > 0) {
      // if staff override is set, the picker shows only selected areas (edit), plus others available to add
      return areas;
    }
    if (roleRule?.mode === "ONLY_LIST" && roleRule.allowed_area_ids.length > 0) {
      return areas.filter((a) => roleRule.allowed_area_ids.includes(a.id));
    }
    return areas;
  }, [areas, roleRule, overrideAreas.length]);

  return (
    <ModalShell
      title={edit ? "Modifica persona" : "Nuova persona"}
      onClose={onClose}
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div>
          <div className="text-xs text-slate-300/70 mb-1">Nome completo</div>
          <input
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Nome e cognome"
            className="w-full rounded-2xl bg-slate-950/60 border border-white/10 px-3 py-2 text-sm outline-none focus:border-cyan-300/40"
          />
        </div>
        <div>
          <div className="text-xs text-slate-300/70 mb-1">Telefono</div>
          <input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+39… (facoltativo)"
            className="w-full rounded-2xl bg-slate-950/60 border border-white/10 px-3 py-2 text-sm outline-none focus:border-cyan-300/40"
          />
        </div>

        <div>
          <div className="text-xs text-slate-300/70 mb-1">Reparto</div>
          <select
            value={departmentId}
            onChange={(e) => setDepartmentId(e.target.value)}
            className="w-full rounded-2xl bg-slate-950/60 border border-white/10 px-3 py-2 text-sm outline-none focus:border-cyan-300/40"
          >
            <option value="">—</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <div className="text-xs text-slate-300/70 mb-1">Figura / ruolo</div>
          <select
            value={roleId}
            onChange={(e) => setRoleId(e.target.value)}
            className="w-full rounded-2xl bg-slate-950/60 border border-white/10 px-3 py-2 text-sm outline-none focus:border-cyan-300/40"
          >
            <option value="">—</option>
            {rolesForDept.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
          <div className="mt-1 text-xs text-slate-300/70">
            {roleRule?.mode === "ONLY_LIST"
              ? `Aree da regola ruolo: ${roleRule.allowed_area_ids.length}`
              : roleRule?.mode === "ANY"
                ? "Aree da regola ruolo: tutte"
                : "Nessuna regola area (fallback: tutte)"}
          </div>
        </div>

        <div className="md:col-span-2">
          <div className="text-xs text-slate-300/70 mb-1">
            Titolo lavoro (facoltativo)
          </div>
          <input
            value={jobTitle}
            onChange={(e) => setJobTitle(e.target.value)}
            placeholder="es. Barman, Chef de rang, Pizzaiolo…"
            className="w-full rounded-2xl bg-slate-950/60 border border-white/10 px-3 py-2 text-sm outline-none focus:border-cyan-300/40"
          />
        </div>

        <div className="md:col-span-2 rounded-2xl border border-white/10 bg-slate-950/30 p-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-sm font-semibold text-slate-50">
                Aree consentite (override persona)
              </div>
              <div className="text-xs text-slate-300/70">
                Se lasci vuoto: vale la regola del ruolo (o tutte le aree). Se
                selezioni qui: filtri ancora di più per questa persona.
              </div>
            </div>
            <button
              onClick={() => setOverrideAreas([])}
              className="rounded-xl border border-white/10 bg-white/5 hover:bg-white/10 px-3 py-2 text-xs font-semibold"
              title="Torna a regole ruolo"
            >
              Usa regola ruolo
            </button>
          </div>

          <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-2 max-h-[220px] overflow-auto pr-1">
            {effectiveAreaOptions.map((a) => {
              const id = a.id;
              const checked = overrideAreas.includes(id);
              return (
                <label
                  key={id}
                  className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-slate-200"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) => {
                      const v = e.target.checked;
                      setOverrideAreas((prev) =>
                        v
                          ? Array.from(new Set([...prev, id]))
                          : prev.filter((x) => x !== id),
                      );
                    }}
                  />
                  {safeAreaLabel(a)}
                </label>
              );
            })}
          </div>
        </div>

        <div className="flex items-end">
          <label className="inline-flex items-center gap-2 text-sm text-slate-200">
            <input
              type="checkbox"
              checked={active}
              onChange={(e) => setActive(e.target.checked)}
            />
            Attivo
          </label>
        </div>
      </div>

      <div className="mt-4 flex justify-end gap-2">
        <button
          onClick={onClose}
          className="rounded-2xl border border-white/10 bg-white/5 hover:bg-white/10 px-4 py-2 text-sm font-semibold"
        >
          Annulla
        </button>
        <button
          onClick={async () => {
            const n = fullName.trim();
            if (!n) return;
            await onSave({
              id: edit?.id,
              full_name: n,
              phone,
              is_active: active,
              department_id: departmentId || null,
              role_id: roleId || null,
              job_title: jobTitle,
              allowed_area_ids: overrideAreas,
            });
            onClose();
          }}
          className="rounded-2xl border border-emerald-400/20 bg-emerald-500/15 hover:bg-emerald-500/20 px-4 py-2 text-sm font-semibold text-emerald-100 inline-flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4" />
          Salva
        </button>
      </div>
    </ModalShell>
  );
}