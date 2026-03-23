"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabaseClient";
import { getTenantId, setTenantId } from "@/lib/ops/tenant";
import {
  Plus,
  Pencil,
  Trash2,
  X,
  RefreshCw,
  Settings2,
  Users2,
  Layers,
  ShieldCheck,
  Check,
  MapPin,
} from "lucide-react";

type DepartmentRow = {
  id: string;
  restaurant_id: string;
  name: string;
  color: string | null;
  sort_order: number;
  is_active: boolean;
  haccp_enabled: boolean;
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

function normalizeRestaurantMeta(raw: unknown): { name: string; slug: string } {
  if (!isRecord(raw)) return { name: "", slug: "" };
  return {
    name: String(raw.name ?? ""),
    slug: String(raw.slug ?? ""),
  };
}

function normalizeDepartment(raw: unknown): DepartmentRow | null {
  if (!isRecord(raw)) return null;
  const id = asString(raw.id);
  const restaurant_id = asString(raw.restaurant_id);
  if (!id || !restaurant_id) return null;

  const name = (asString(raw.name) ?? "").trim();
  const color = asString(raw.color);
  const sort_order = asNumber(raw.sort_order) ?? 100;

  return {
    id,
    restaurant_id,
    name,
    color: color && color.trim() ? color.trim() : null,
    sort_order: Number(sort_order) || 100,
    is_active: asBoolean(raw.is_active) ?? true,
    haccp_enabled: asBoolean(raw.haccp_enabled) ?? true,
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
  const sort_order = asNumber(raw.sort_order) ?? 100;

  return {
    id,
    restaurant_id,
    department_id: department_id && department_id.trim() ? department_id : null,
    name,
    color: color && color.trim() ? color.trim() : null,
    sort_order: Number(sort_order) || 100,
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

const PRESET_COLORS: Array<{ label: string; value: string }> = [
  { label: "Verde", value: "#22c55e" },
  { label: "Ciano", value: "#06b6d4" },
  { label: "Blu", value: "#3b82f6" },
  { label: "Viola", value: "#a855f7" },
  { label: "Fucsia", value: "#ec4899" },
  { label: "Arancio", value: "#f97316" },
  { label: "Giallo", value: "#eab308" },
  { label: "Rosso", value: "#ef4444" },
  { label: "Grigio", value: "#94a3b8" },
];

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
      <div className="w-full max-w-2xl rounded-3xl border border-white/10 bg-slate-950/95 shadow-[0_0_80px_rgba(0,0,0,0.6)] overflow-hidden">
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

export default function StaffConfigPage() {
  const [tenantId, setTenant] = useState<string | null>(null);
  const [tenantManual, setTenantManual] = useState<string>("");
  const [restaurantName, setRestaurantName] = useState<string>("");
  const [restaurantSlug, setRestaurantSlug] = useState<string>("");

  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  const [departments, setDepartments] = useState<DepartmentRow[]>([]);
  const [roles, setRoles] = useState<RoleRow[]>([]);
  const [areas, setAreas] = useState<AreaRow[]>([]);
  const [rules, setRules] = useState<RoleAreaRuleRow[]>([]);

  const [activeDeptId, setActiveDeptId] = useState<string>("");

  // modals
  const [deptModal, setDeptModal] = useState<{
    open: boolean;
    edit?: DepartmentRow | null;
  }>({ open: false });
  const [roleModal, setRoleModal] = useState<{
    open: boolean;
    edit?: RoleRow | null;
  }>({ open: false });
  const [ruleModal, setRuleModal] = useState<{
    open: boolean;
    role?: RoleRow | null;
  }>({ open: false });

  const sb = supabase;

  useEffect(() => {
    const rid = getTenantId();
    setTenant(rid);
    setTenantManual(rid ?? "");
  }, []);

  async function loadAll(rid: string) {
    setLoading(true);
    setErr(null);

    const [metaRes, dRes, rRes, aRes, ruleRes] = await Promise.all([
      sb.from("restaurants").select("name,slug").eq("id", rid).maybeSingle(),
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

    if (metaRes?.data) {
      const meta = normalizeRestaurantMeta(metaRes.data);
      setRestaurantName(meta.name);
      setRestaurantSlug(meta.slug);
    } else {
      setRestaurantName("");
      setRestaurantSlug("");
    }

    const firstErr =
      dRes.error?.message ||
      rRes.error?.message ||
      aRes.error?.message ||
      ruleRes.error?.message ||
      null;

    if (firstErr) setErr(firstErr);

    const ds: DepartmentRow[] = [];
    for (const item of asArray(dRes.data)) {
      const v = normalizeDepartment(item);
      if (v) ds.push(v);
    }

    const rs: RoleRow[] = [];
    for (const item of asArray(rRes.data)) {
      const v = normalizeRole(item);
      if (v) rs.push(v);
    }

    const asUI: AreaRow[] = [];
    for (const item of asArray(aRes.data)) {
      const v = normalizeArea(item);
      if (v) asUI.push(v);
    }

    const rulesUI: RoleAreaRuleRow[] = [];
    for (const item of asArray(ruleRes.data)) {
      const v = normalizeRule(item);
      if (v) rulesUI.push(v);
    }

    setDepartments(ds);
    setRoles(rs);
    setAreas(asUI);
    setRules(rulesUI);

    if (!activeDeptId) {
      const first = ds[0]?.id || "";
      setActiveDeptId(first);
    } else if (activeDeptId && !ds.find((d) => d.id === activeDeptId)) {
      setActiveDeptId(ds[0]?.id || "");
    }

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

  const ruleByRoleId = useMemo(() => {
    const m = new Map<string, RoleAreaRuleRow>();
    for (const r of rules) m.set(r.role_id, r);
    return m;
  }, [rules]);

  const filteredRoles = useMemo(() => {
    if (!activeDeptId) return roles;
    return roles.filter((r) => r.department_id === activeDeptId);
  }, [roles, activeDeptId]);

  async function upsertDepartment(
    payload: Partial<DepartmentRow>,
  ): Promise<boolean> {
    if (!tenantId) return false;
    setErr(null);

    const name = (payload.name || "").trim();
    if (!name) {
      setErr("Nome reparto obbligatorio");
      return false;
    }

    const sortOrder = Number.isFinite(Number(payload.sort_order))
      ? Number(payload.sort_order)
      : 100;

    const res = await sb
      .from("ops_departments")
      .upsert(
        {
          restaurant_id: tenantId,
          id: payload.id,
          name,
          color: (payload.color || "").trim() || null,
          sort_order: sortOrder,
          is_active: payload.is_active ?? true,
          haccp_enabled: payload.haccp_enabled ?? true,
        },
        { onConflict: "id" },
      )
      .select("*")
      .single();

    if (res.error) {
      setErr(res.error.message);
      return false;
    }
    await loadAll(tenantId);
    return true;
  }

  async function deleteDepartment(id: string) {
    if (!tenantId) return;
    if (
      !confirm(
        "Eliminare reparto? (I ruoli collegati resteranno senza reparto)",
      )
    )
      return;
    setErr(null);
    const res = await sb.from("ops_departments").delete().eq("id", id);
    if (res.error) {
      setErr(res.error.message);
      return false;
    }
    await loadAll(tenantId);
    return true;
  }

  async function upsertRole(payload: Partial<RoleRow>): Promise<boolean> {
    if (!tenantId) return false;
    setErr(null);

    const name = (payload.name || "").trim();
    if (!name) {
      setErr("Nome figura obbligatorio");
      return false;
    }

    const sortOrder = Number.isFinite(Number(payload.sort_order))
      ? Number(payload.sort_order)
      : 100;

    const row = {
      restaurant_id: tenantId,
      ...(payload.id ? { id: payload.id } : {}),
      department_id: payload.department_id ?? activeDeptId ?? null,
      name,
      color: (payload.color || "").trim() || null,
      sort_order: sortOrder,
      is_active: payload.is_active ?? true,
    };

    const { error } = await sb.from("ops_roles").upsert(row);

    if (error) {
      setErr(error.message);
      return false;
    }

    await loadAll(tenantId);
    return true;
  }

  async function deleteRole(id: string) {
    if (!tenantId) return;
    if (!confirm("Eliminare figura/ruolo?")) return;
    setErr(null);
    const res = await sb.from("ops_roles").delete().eq("id", id);
    if (res.error) setErr(res.error.message);
    await loadAll(tenantId);
  }

  async function saveRule(
    role: RoleRow,
    mode: "ANY" | "ONLY_LIST",
    allowed_area_ids: string[],
  ): Promise<boolean> {
    if (!tenantId) return false;
    setErr(null);

    const existing = ruleByRoleId.get(role.id);

    const payload = {
      id: existing?.id,
      restaurant_id: tenantId,
      role_id: role.id,
      mode,
      allowed_area_ids:
        mode === "ONLY_LIST" ? Array.from(new Set(allowed_area_ids)) : [],
    };

    const res = await sb
      .from("ops_role_area_rules")
      .upsert(payload, { onConflict: "role_id" })
      .select("*")
      .single();
    if (res.error) {
      setErr(res.error.message);
      return false;
    }
    await loadAll(tenantId);
    return true;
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
            onClick={async () => {
              const v = tenantManual.trim();
              if (!v) return;
              setTenantId(v);
              setTenant(v);
              await loadAll(v);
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
              <Layers className="w-5 h-5 text-slate-200" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-semibold tracking-tight">
                Config Staff
              </h1>
              <p className="text-sm text-slate-300/80">
                Reparti, figure, e regole “figura → aree” per evitare
                assegnazioni sbagliate.
              </p>
              <div className="mt-2 inline-flex flex-wrap items-center gap-2 text-xs text-slate-300/75">
                <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-2.5 py-1">
                  <MapPin className="w-3.5 h-3.5 opacity-80" />
                  <span className="font-semibold">Locale:</span>
                  <span
                    className="truncate max-w-[220px] sm:max-w-[320px]"
                    title={tenantId ?? ""}
                  >
                    {restaurantName
                      ? restaurantName
                      : tenantId
                        ? tenantId
                        : "non selezionato"}
                  </span>
                </span>
                {restaurantSlug ? (
                  <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-2.5 py-1">
                    <span className="font-semibold">Slug:</span> {restaurantSlug}
                  </span>
                ) : null}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/admin/staff"
              className="inline-flex items-center gap-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 px-3 py-2 text-sm font-semibold"
              title="Torna a Staff"
            >
              <Users2 className="w-4 h-4" />
              Staff
            </Link>

            <button
              onClick={() => tenantId && loadAll(tenantId)}
              className="inline-flex items-center gap-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 px-3 py-2 text-sm font-semibold"
              title="Ricarica"
            >
              <RefreshCw className="w-4 h-4" />
              Ricarica
            </button>

            <Link
              href="/admin/settings"
              className="inline-flex items-center gap-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 px-3 py-2 text-sm font-semibold"
              title="Impostazioni"
            >
              <Settings2 className="w-4 h-4" />
              Settings
            </Link>
          </div>
        </div>

        <TenantGate />

        {err && (
          <div className="mt-4 rounded-2xl border border-rose-500/25 bg-rose-950/20 p-4 text-sm text-rose-200">
            {err}
          </div>
        )}

        <div className="mt-5 grid grid-cols-1 lg:grid-cols-3 gap-4">
          <section className="rounded-3xl border border-white/10 bg-white/5 overflow-hidden">
            <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
              <div className="font-semibold text-slate-50">Reparti</div>
              <button
                onClick={() => setDeptModal({ open: true, edit: null })}
                className="inline-flex items-center gap-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 px-3 py-2 text-sm font-semibold"
              >
                <Plus className="w-4 h-4" />
                Nuovo
              </button>
            </div>

            <div className="p-2">
              {loading ? (
                <div className="p-4 text-sm text-slate-300/70">
                  Caricamento…
                </div>
              ) : departments.length === 0 ? (
                <div className="p-4 text-sm text-slate-300/70">
                  Nessun reparto. Creane uno (es. SALA, BAR, CUCINA, PIZZERIA).
                </div>
              ) : (
                <div className="space-y-1">
                  {departments.map((d) => {
                    const active = d.id === activeDeptId;
                    return (
                      <div
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            setActiveDeptId(d.id);
                          }
                        }}
                        key={d.id}
                        onClick={() => setActiveDeptId(d.id)}
                        className={clsx(
                          "w-full text-left rounded-2xl border px-3 py-2 transition",
                          active
                            ? "border-cyan-300/30 bg-cyan-500/10"
                            : "border-white/10 bg-white/0 hover:bg-white/5",
                        )}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 flex-wrap">
                            <ColorDot color={d.color} />
                            <div className="font-semibold text-slate-50">
                              {d.name}
                            </div>
                            {!d.is_active ? (
                              <span className="text-xs text-slate-300/70">
                                (off)
                              </span>
                            ) : null}
                            <span
                              className={clsx(
                                "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold",
                                d.haccp_enabled
                                  ? "border-emerald-400/20 bg-emerald-500/10 text-emerald-200"
                                  : "border-slate-400/20 bg-white/5 text-slate-300/80",
                              )}
                            >
                              <ShieldCheck className="w-3.5 h-3.5" />
                              {d.haccp_enabled ? "HACCP attivo" : "Escluso HACCP"}
                            </span>
                          </div>
                          <div className="flex items-center gap-1">
                            <button
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                setDeptModal({ open: true, edit: d });
                              }}
                              className="w-9 h-9 rounded-2xl border border-white/10 bg-white/5 hover:bg-white/10 flex items-center justify-center"
                              title="Modifica"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                deleteDepartment(d.id);
                              }}
                              className="w-9 h-9 rounded-2xl border border-rose-400/20 bg-rose-500/10 hover:bg-rose-500/15 flex items-center justify-center"
                              title="Elimina"
                            >
                              <Trash2 className="w-4 h-4 text-rose-200" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </section>

          <section className="rounded-3xl border border-white/10 bg-white/5 overflow-hidden lg:col-span-2">
            <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
              <div className="font-semibold text-slate-50">Figure / Ruoli</div>
              <button
                onClick={() => setRoleModal({ open: true, edit: null })}
                className="inline-flex items-center gap-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 px-3 py-2 text-sm font-semibold"
              >
                <Plus className="w-4 h-4" />
                Nuovo
              </button>
            </div>

            <div className="p-3">
              {loading ? (
                <div className="p-4 text-sm text-slate-300/70">
                  Caricamento…
                </div>
              ) : roles.length === 0 ? (
                <div className="p-4 text-sm text-slate-300/70">
                  Nessun ruolo. Creane alcuni (es. Chef de rang, Runner, Barman,
                  Cuoco, Pizzaiolo).
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {filteredRoles.map((r) => {
                    const dept = r.department_id ? deptById.get(r.department_id) : null;
                    const rule = ruleByRoleId.get(r.id);

                    const ruleLabel =
                      rule?.mode === "ONLY_LIST"
                        ? `Solo ${rule.allowed_area_ids.length} aree`
                        : rule?.mode === "ANY"
                          ? "Tutte le aree"
                          : "Nessuna regola";

                    return (
                      <div
                        key={r.id}
                        className="rounded-3xl border border-white/10 bg-slate-950/30 p-4"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2">
                              <ColorDot color={r.color || dept?.color} />
                              <div className="font-semibold text-slate-50">
                                {r.name}
                              </div>
                              {!r.is_active ? (
                                <span className="text-xs text-slate-300/70">
                                  (off)
                                </span>
                              ) : null}
                            </div>
                            <div className="mt-1 text-xs text-slate-300/70">
                              Reparto:{" "}
                              <span className="text-slate-200">
                                {dept?.name ?? "—"}
                              </span>
                            </div>

                            <div className="mt-2 flex flex-wrap items-center gap-2">
                              <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-slate-200">
                                <ShieldCheck className="w-3.5 h-3.5" />
                                {ruleLabel}
                              </span>
                              {dept ? (
                                <span
                                  className={clsx(
                                    "inline-flex items-center gap-2 rounded-full border px-2.5 py-1 text-xs font-semibold",
                                    dept.haccp_enabled
                                      ? "border-emerald-400/20 bg-emerald-500/10 text-emerald-200"
                                      : "border-slate-400/20 bg-white/5 text-slate-300/80",
                                  )}
                                >
                                  <ShieldCheck className="w-3.5 h-3.5" />
                                  {dept.haccp_enabled ? "Reparto HACCP" : "Fuori HACCP"}
                                </span>
                              ) : null}
                            </div>
                          </div>

                          <div className="flex items-center gap-1">
                            <button
                              onClick={() => setRuleModal({ open: true, role: r })}
                              className="w-9 h-9 rounded-2xl border border-white/10 bg-white/5 hover:bg-white/10 flex items-center justify-center"
                              title="Regole aree"
                            >
                              <ShieldCheck className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => setRoleModal({ open: true, edit: r })}
                              className="w-9 h-9 rounded-2xl border border-white/10 bg-white/5 hover:bg-white/10 flex items-center justify-center"
                              title="Modifica"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => deleteRole(r.id)}
                              className="w-9 h-9 rounded-2xl border border-rose-400/20 bg-rose-500/10 hover:bg-rose-500/15 flex items-center justify-center"
                              title="Elimina"
                            >
                              <Trash2 className="w-4 h-4 text-rose-200" />
                            </button>
                          </div>
                        </div>

                        {rule?.mode === "ONLY_LIST" &&
                        rule.allowed_area_ids.length > 0 ? (
                          <div className="mt-3 flex flex-wrap gap-2">
                            {rule.allowed_area_ids.slice(0, 8).map((aid) => {
                              const a = areas.find((x) => x.id === aid);
                              return (
                                <span
                                  key={aid}
                                  className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-2 py-1 text-xs text-slate-200"
                                >
                                  <Check className="w-3.5 h-3.5 text-emerald-200/80" />
                                  {a ? safeAreaLabel(a) : aid}
                                </span>
                              );
                            })}
                            {rule.allowed_area_ids.length > 8 ? (
                              <span className="text-xs text-slate-300/70">
                                +{rule.allowed_area_ids.length - 8}
                              </span>
                            ) : null}
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        </div>

        {deptModal.open && (
          <DepartmentModal
            edit={deptModal.edit ?? null}
            onClose={() => setDeptModal({ open: false, edit: null })}
            onSave={upsertDepartment}
          />
        )}

        {roleModal.open && (
          <RoleModal
            edit={roleModal.edit ?? null}
            departments={departments}
            activeDeptId={activeDeptId}
            onClose={() => setRoleModal({ open: false, edit: null })}
            onSave={upsertRole}
          />
        )}

        {ruleModal.open && ruleModal.role && (
          <RoleRuleModal
            role={ruleModal.role}
            existing={ruleByRoleId.get(ruleModal.role.id) ?? null}
            areas={areas}
            onClose={() => setRuleModal({ open: false })}
            onSave={(mode, ids) => saveRule(ruleModal.role!, mode, ids)}
          />
        )}

        <div className="mt-6 text-xs text-slate-400/80">
          Tip: assegna prima i reparti/ruoli, poi vai su{" "}
          <Link href="/admin/staff" className="underline">
            Staff
          </Link>{" "}
          e collega ogni persona.
        </div>
      </div>
    </main>
  );
}

function DepartmentModal({
  edit,
  onClose,
  onSave,
}: {
  edit: DepartmentRow | null;
  onClose: () => void;
  onSave: (payload: Partial<DepartmentRow>) => Promise<boolean>;
}) {
  const [name, setName] = useState(edit?.name ?? "");
  const [color, setColor] = useState(edit?.color ?? "");
  const [sortOrder, setSortOrder] = useState<number>(edit?.sort_order ?? 100);
  const [isActive, setIsActive] = useState<boolean>(edit?.is_active ?? true);
  const [haccpEnabled, setHaccpEnabled] = useState<boolean>(edit?.haccp_enabled ?? true);

  return (
    <ModalShell title={edit ? "Modifica reparto" : "Nuovo reparto"} onClose={onClose}>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div>
          <div className="text-xs text-slate-300/70 mb-1">Nome</div>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="SALA / BAR / CUCINA / PIZZERIA"
            className="w-full rounded-2xl bg-slate-950/60 border border-white/10 px-3 py-2 text-sm outline-none focus:border-cyan-300/40"
          />
        </div>
        <div>
          <div className="text-xs text-slate-300/70 mb-1">
            Colore (facoltativo)
          </div>
          <div className="flex items-center gap-2">
            <input
              type="color"
              value={color && color.startsWith("#") ? color : "#22c55e"}
              onChange={(e) => setColor(e.target.value)}
              className="w-12 h-10 rounded-xl border border-white/10 bg-white/5 p-1"
              title="Scegli colore"
            />
            <input
              value={color}
              onChange={(e) => setColor(e.target.value)}
              placeholder="Scegli (palette) oppure incolla #hex"
              className="w-full rounded-2xl bg-slate-950/60 border border-white/10 px-3 py-2 text-sm outline-none focus:border-cyan-300/40"
            />
          </div>

          <div className="mt-2 flex flex-wrap gap-2">
            {PRESET_COLORS.map((c) => {
              const active = (color || "").toLowerCase() === c.value.toLowerCase();
              return (
                <button
                  key={c.value}
                  type="button"
                  onClick={() => setColor(c.value)}
                  className={clsx(
                    "inline-flex items-center gap-2 rounded-full border px-2.5 py-1 text-xs font-semibold transition",
                    active
                      ? "border-cyan-300/40 bg-cyan-500/10"
                      : "border-white/10 bg-white/5 hover:bg-white/10",
                  )}
                  title={c.value}
                >
                  <span
                    className="inline-block w-3 h-3 rounded-full border border-white/15"
                    style={{ background: c.value }}
                  />
                  {c.label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setColor("")}
              className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 hover:bg-white/10 px-2.5 py-1 text-xs font-semibold"
              title="Nessun colore"
            >
              Reset
            </button>
          </div>
        </div>
        <div>
          <div className="text-xs text-slate-300/70 mb-1">
            Ordine (posizione in lista)
          </div>
          <input
            type="number"
            value={sortOrder}
            onChange={(e) => setSortOrder(Number(e.target.value))}
            className="w-full rounded-2xl bg-slate-950/60 border border-white/10 px-3 py-2 text-sm outline-none focus:border-cyan-300/40"
          />
        </div>
        <div className="flex items-end">
          <label className="inline-flex items-center gap-2 text-sm text-slate-200">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
            />
            Attivo
          </label>
        </div>

        <div className="md:col-span-2 rounded-2xl border border-white/10 bg-white/5 p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
                <ShieldCheck className="w-4 h-4 text-emerald-300" />
                Incluso nei controlli HACCP
              </div>
              <div className="mt-1 text-xs text-slate-300/75">
                Se disattivi, questo reparto non viene conteggiato nei controlli temperatura,
                nel riepilogo HACCP del giorno e non dovrebbe ricevere invii HACCP operativi.
              </div>
            </div>

            <button
              type="button"
              onClick={() => setHaccpEnabled((v) => !v)}
              className={clsx(
                "relative inline-flex h-7 w-12 items-center rounded-full border transition-all shrink-0",
                haccpEnabled
                  ? "bg-emerald-500/25 border-emerald-500/30"
                  : "bg-white/10 border-white/15",
              )}
              aria-pressed={haccpEnabled}
              title={haccpEnabled ? "HACCP attivo per questo reparto" : "Reparto escluso da HACCP"}
            >
              <span
                className={clsx(
                  "inline-block h-5 w-5 transform rounded-full bg-white transition-all",
                  haccpEnabled ? "translate-x-6" : "translate-x-1",
                )}
              />
            </button>
          </div>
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
            const n = name.trim();
            if (!n) return;
            const ok = await onSave({
              id: edit?.id,
              name: n,
              color: (color || "").trim() || null,
              sort_order: sortOrder,
              is_active: isActive,
              haccp_enabled: haccpEnabled,
            });
            if (ok) onClose();
          }}
          className="rounded-2xl border border-emerald-400/20 bg-emerald-500/15 hover:bg-emerald-500/20 px-4 py-2 text-sm font-semibold text-emerald-100"
        >
          Salva
        </button>
      </div>
    </ModalShell>
  );
}

function RoleModal({
  edit,
  departments,
  activeDeptId,
  onClose,
  onSave,
}: {
  edit: RoleRow | null;
  departments: DepartmentRow[];
  activeDeptId: string;
  onClose: () => void;
  onSave: (payload: Partial<RoleRow>) => Promise<boolean>;
}) {
  const [name, setName] = useState(edit?.name ?? "");
  const [departmentId, setDepartmentId] = useState<string>(
    edit?.department_id ?? activeDeptId ?? "",
  );
  const [color, setColor] = useState(edit?.color ?? "");
  const [sortOrder, setSortOrder] = useState<number>(edit?.sort_order ?? 100);
  const [isActive, setIsActive] = useState<boolean>(edit?.is_active ?? true);

  return (
    <ModalShell title={edit ? "Modifica figura" : "Nuova figura"} onClose={onClose}>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div>
          <div className="text-xs text-slate-300/70 mb-1">Nome</div>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Chef de rang / Barman / Cuoco / Pizzaiolo"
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
          <div className="text-xs text-slate-300/70 mb-1">
            Colore (facoltativo)
          </div>
          <div className="flex items-center gap-2">
            <input
              type="color"
              value={color && color.startsWith("#") ? color : "#06b6d4"}
              onChange={(e) => setColor(e.target.value)}
              className="w-12 h-10 rounded-xl border border-white/10 bg-white/5 p-1"
              title="Scegli colore"
            />
            <input
              value={color}
              onChange={(e) => setColor(e.target.value)}
              placeholder="Scegli (palette) oppure incolla #hex"
              className="w-full rounded-2xl bg-slate-950/60 border border-white/10 px-3 py-2 text-sm outline-none focus:border-cyan-300/40"
            />
          </div>

          <div className="mt-2 flex flex-wrap gap-2">
            {PRESET_COLORS.map((c) => {
              const active = (color || "").toLowerCase() === c.value.toLowerCase();
              return (
                <button
                  key={c.value}
                  type="button"
                  onClick={() => setColor(c.value)}
                  className={clsx(
                    "inline-flex items-center gap-2 rounded-full border px-2.5 py-1 text-xs font-semibold transition",
                    active
                      ? "border-cyan-300/40 bg-cyan-500/10"
                      : "border-white/10 bg-white/5 hover:bg-white/10",
                  )}
                  title={c.value}
                >
                  <span
                    className="inline-block w-3 h-3 rounded-full border border-white/15"
                    style={{ background: c.value }}
                  />
                  {c.label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setColor("")}
              className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 hover:bg-white/10 px-2.5 py-1 text-xs font-semibold"
              title="Nessun colore"
            >
              Reset
            </button>
          </div>
        </div>
        <div>
          <div className="text-xs text-slate-300/70 mb-1">
            Ordine (posizione in lista)
          </div>
          <input
            type="number"
            value={sortOrder}
            onChange={(e) => setSortOrder(Number(e.target.value))}
            className="w-full rounded-2xl bg-slate-950/60 border border-white/10 px-3 py-2 text-sm outline-none focus:border-cyan-300/40"
          />
        </div>
        <div className="flex items-end">
          <label className="inline-flex items-center gap-2 text-sm text-slate-200">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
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
            const n = name.trim();
            if (!n) return;
            const ok = await onSave({
              id: edit?.id,
              name: n,
              department_id: departmentId || null,
              color: color.trim() || null,
              sort_order: sortOrder,
              is_active: isActive,
            });
            if (ok) onClose();
          }}
          className="rounded-2xl border border-emerald-400/20 bg-emerald-500/15 hover:bg-emerald-500/20 px-4 py-2 text-sm font-semibold text-emerald-100"
        >
          Salva
        </button>
      </div>
    </ModalShell>
  );
}

function RoleRuleModal({
  role,
  existing,
  areas,
  onClose,
  onSave,
}: {
  role: RoleRow;
  existing: RoleAreaRuleRow | null;
  areas: AreaRow[];
  onClose: () => void;
  onSave: (mode: "ANY" | "ONLY_LIST", allowed: string[]) => Promise<boolean>;
}) {
  const [mode, setMode] = useState<"ANY" | "ONLY_LIST">(existing?.mode ?? "ANY");
  const [allowed, setAllowed] = useState<string[]>(existing?.allowed_area_ids ?? []);

  return (
    <ModalShell title={`Regole aree: ${role.name}`} onClose={onClose}>
      <div className="rounded-2xl border border-white/10 bg-white/5 p-3 text-sm text-slate-200">
        <div className="font-semibold flex items-center gap-2">
          <ShieldCheck className="w-4 h-4" /> Selezione aree consentite
        </div>
        <p className="mt-1 text-xs text-slate-300/80">
          Questa regola filtra il menu “Area” quando assegni un turno a una
          persona con questa figura. La persona può anche avere un override con
          “Aree consentite” in anagrafica.
        </p>
      </div>

      <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-3">
        <label
          className={clsx(
            "rounded-2xl border px-3 py-3 cursor-pointer",
            mode === "ANY"
              ? "border-cyan-300/30 bg-cyan-500/10"
              : "border-white/10 bg-white/5",
          )}
        >
          <input
            type="radio"
            name="mode"
            checked={mode === "ANY"}
            onChange={() => setMode("ANY")}
            className="mr-2"
          />
          Tutte le aree
          <div className="mt-1 text-xs text-slate-300/80">
            Qualsiasi area del locale.
          </div>
        </label>

        <label
          className={clsx(
            "rounded-2xl border px-3 py-3 cursor-pointer",
            mode === "ONLY_LIST"
              ? "border-cyan-300/30 bg-cyan-500/10"
              : "border-white/10 bg-white/5",
          )}
        >
          <input
            type="radio"
            name="mode"
            checked={mode === "ONLY_LIST"}
            onChange={() => setMode("ONLY_LIST")}
            className="mr-2"
          />
          Solo elenco
          <div className="mt-1 text-xs text-slate-300/80">
            Mostra solo le aree selezionate qui sotto.
          </div>
        </label>
      </div>

      {mode === "ONLY_LIST" && (
        <div className="mt-4 rounded-2xl border border-white/10 bg-slate-950/30 p-3">
          <div className="text-xs text-slate-300/70 mb-2">Aree consentite</div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-[260px] overflow-auto pr-1">
            {areas.map((a) => {
              const id = a.id;
              const checked = allowed.includes(id);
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
                      setAllowed((prev) =>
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
      )}

      <div className="mt-4 flex justify-end gap-2">
        <button
          onClick={onClose}
          className="rounded-2xl border border-white/10 bg-white/5 hover:bg-white/10 px-4 py-2 text-sm font-semibold"
        >
          Annulla
        </button>
        <button
          onClick={async () => {
            await onSave(mode, allowed);
            onClose();
          }}
          className="rounded-2xl border border-emerald-400/20 bg-emerald-500/15 hover:bg-emerald-500/20 px-4 py-2 text-sm font-semibold text-emerald-100"
        >
          Salva regola
        </button>
      </div>
    </ModalShell>
  );
}