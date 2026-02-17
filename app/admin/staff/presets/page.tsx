"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import { useRestaurantStore } from "@/lib/store";
import {
  RefreshCw,
  Plus,
  Save,
  Trash2,
  Pencil,
  X,
  Clock,
  Layers,
  MapPin,
  ChevronDown,
  ArrowLeft,
} from "lucide-react";

type AnyRow = Record<string, unknown>;

type Dept = { id: string; name: string };
type Area = { id: string; name: string };

type DayPreset = {
  id: string;
  restaurant_id: string;
  dept_id: string | null;
  name: string;
  default_start: string | null; // time
  default_end: string | null; // time
  default_area_id: string | null;
  created_at?: string | null;
  updated_at?: string | null;
};

const sb: any = supabase;

function cx(...parts: Array<string | false | null | undefined | 0>) {
  return parts.filter(Boolean).join(" ");
}

function toISO(d: Date) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function toHHMM(v: unknown): string {
  const s = String(v ?? "").trim();
  if (!s) return "";
  if (/^\d{2}:\d{2}:\d{2}$/.test(s)) return s.slice(0, 5);
  if (/^\d{2}:\d{2}$/.test(s)) return s;
  const m = s.match(/^(\d{2}:\d{2})/);
  return m?.[1] ?? "";
}

function buildHalfHourOptions(): string[] {
  const res: string[] = [];
  for (let h = 0; h < 24; h++) {
    for (const m of [0, 30]) {
      res.push(`${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`);
    }
  }
  return res;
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

export default function StaffPresetsPage() {
  const router = useRouter();
  const sp = useSearchParams();

  // Multi-tenant: prende restaurant_id dallo store (nessun hardcoded)

  const restaurantId = useRestaurantStore(
    (s: any) =>
      s.restaurantId ??
      s.restaurant_id ??
      s.currentRestaurantId ??
      s.restaurant?.id,
  ) as string | null | undefined;

  const deptIdFromQS = sp.get("dept_id");

  const todayISO = useMemo(() => toISO(new Date()), []);

  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const [deptCol, setDeptCol] = useState("name");

  const [depts, setDepts] = useState<Dept[]>([]);
  const [areas, setAreas] = useState<Area[]>([]);
  const [presets, setPresets] = useState<DayPreset[]>([]);

  const [filterDeptId, setFilterDeptId] = useState<string>(
    deptIdFromQS ?? "ALL",
  );

  const timeOptions = useMemo(() => buildHalfHourOptions(), []);

  // Editor (create/edit)
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [formDeptId, setFormDeptId] = useState<string>("");
  const [formName, setFormName] = useState<string>("");
  const [formStart, setFormStart] = useState<string>("18:30");
  const [formEnd, setFormEnd] = useState<string>("23:30");
  const [formAreaId, setFormAreaId] = useState<string>("");

  const byDept = useMemo(() => new Map(depts.map((d) => [d.id, d])), [depts]);
  const byArea = useMemo(() => new Map(areas.map((a) => [a.id, a])), [areas]);

  const filteredPresets = useMemo(() => {
    if (filterDeptId === "ALL") return presets;
    if (filterDeptId === "NO_DEPT") return presets.filter((p) => !p.dept_id);
    return presets.filter((p) => p.dept_id === filterDeptId);
  }, [presets, filterDeptId]);

  function resetForm() {
    setEditingId(null);
    setFormDeptId(deptIdFromQS ?? "");
    setFormName("");
    setFormStart("18:30");
    setFormEnd("23:30");
    setFormAreaId("");
  }

  function openCreate() {
    resetForm();
    setEditorOpen(true);
  }

  function openEdit(p: DayPreset) {
    setEditingId(p.id);
    setFormDeptId(p.dept_id ?? "");
    setFormName(p.name ?? "");
    setFormStart(toHHMM(p.default_start) || "18:30");
    setFormEnd(toHHMM(p.default_end) || "23:30");
    setFormAreaId(p.default_area_id ?? "");
    setEditorOpen(true);
  }

  function closeEditor() {
    setEditorOpen(false);
    setEditingId(null);
  }

  async function loadAll() {
    if (!restaurantId) {
      setErr("Seleziona prima un ristorante.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setErr(null);

    try {
      const dcol =
        (await probeFirstWorkingColumn("ops_departments", [
          "name",
          "label",
          "title",
        ])) ?? "name";
      setDeptCol(dcol);

      const [deptRes, areaRes, presetRes] = await Promise.all([
        sb
          .from("ops_departments")
          .select("*")
          .eq("restaurant_id", restaurantId)
          .order(dcol, { ascending: true }),
        sb
          .from("restaurant_areas")
          .select("id,name")
          .eq("restaurant_id", restaurantId)
          .order("name", { ascending: true }),
        sb
          .from("staff_day_presets")
          .select(
            "id,restaurant_id,dept_id,name,default_start,default_end,default_area_id,created_at,updated_at",
          )
          .eq("restaurant_id", restaurantId)
          .order("name", { ascending: true }),
      ]);

      if (deptRes.error) throw deptRes.error;
      if (areaRes.error) throw areaRes.error;
      if (presetRes.error) throw presetRes.error;

      const deptRows = (deptRes.data ?? []) as AnyRow[];
      setDepts(
        deptRows.map((r) => ({
          id: String((r as any).id),
          name: String((r as any)[dcol] ?? "Reparto"),
        })),
      );

      const areaRows = (areaRes.data ?? []) as AnyRow[];
      setAreas(
        areaRows.map((r) => ({
          id: String((r as any).id),
          name: String((r as any).name ?? ""),
        })),
      );

      const presetRows = (presetRes.data ?? []) as AnyRow[];
      setPresets(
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
          created_at: (p as any).created_at ?? null,
          updated_at: (p as any).updated_at ?? null,
        })),
      );

      if (deptIdFromQS) setFilterDeptId(deptIdFromQS);
    } catch (e: any) {
      console.error(e);
      setErr(e?.message ?? "Errore caricamento.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restaurantId]);

  async function savePreset() {
    if (!restaurantId) return;

    const name = formName.trim();
    if (!name) {
      setErr("Inserisci un nome per il preset.");
      return;
    }

    setErr(null);
    setBusyKey("save");

    try {
      const payload: Record<string, unknown> = {
        restaurant_id: restaurantId,
        dept_id: formDeptId ? formDeptId : null,
        name,
        default_start: formStart ? `${toHHMM(formStart)}:00` : null,
        default_end: formEnd ? `${toHHMM(formEnd)}:00` : null,
        default_area_id: formAreaId ? formAreaId : null,
      };

      if (editingId) {
        setPresets((prev) =>
          prev.map((p) =>
            p.id === editingId
              ? ({ ...p, ...(payload as any) } as DayPreset)
              : p,
          ),
        );
        const { error } = await sb
          .from("staff_day_presets")
          .update(payload)
          .eq("id", editingId);
        if (error) throw error;
      } else {
        const ins = await sb
          .from("staff_day_presets")
          .insert([payload])
          .select("*")
          .maybeSingle();
        if (ins.error) throw ins.error;

        if (ins.data?.id) {
          const row = ins.data as DayPreset;
          setPresets((prev) => [
            ...prev,
            {
              id: String((row as any).id),
              restaurant_id: String((row as any).restaurant_id),
              dept_id: (row as any).dept_id
                ? String((row as any).dept_id)
                : null,
              name: String((row as any).name ?? "Preset"),
              default_start: (row as any).default_start ?? null,
              default_end: (row as any).default_end ?? null,
              default_area_id: (row as any).default_area_id
                ? String((row as any).default_area_id)
                : null,
              created_at: (row as any).created_at ?? null,
              updated_at: (row as any).updated_at ?? null,
            },
          ]);
        } else {
          await loadAll();
        }
      }

      closeEditor();
    } catch (e: any) {
      console.error(e);
      setErr(e?.message ?? "Errore salvataggio.");
      await loadAll();
    } finally {
      setBusyKey(null);
    }
  }

  async function deletePreset(id: string) {
    if (!id) return;

    const ok = window.confirm("Eliminare questo preset?");
    if (!ok) return;

    setErr(null);
    setBusyKey(`del:${id}`);

    const snapshot = presets;
    setPresets((prev) => prev.filter((p) => p.id !== id));

    try {
      const { error } = await sb
        .from("staff_day_presets")
        .delete()
        .eq("id", id);
      if (error) throw error;
    } catch (e: any) {
      console.error(e);
      setErr(e?.message ?? "Errore eliminazione.");
      setPresets(snapshot);
    } finally {
      setBusyKey(null);
    }
  }

  const containerClass =
    "min-h-screen bg-slate-950 text-slate-50 selection:bg-emerald-400/30";
  const cardClass =
    "rounded-2xl border border-white/10 bg-white/5 backdrop-blur-xl shadow-[0_0_0_1px_rgba(255,255,255,0.04)]";

  return (
    <div className={containerClass}>
      <div className="mx-auto max-w-7xl px-4 py-5">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <div className="h-10 w-10 rounded-2xl bg-white/10 border border-white/10 grid place-items-center">
              <Layers className="h-5 w-5" />
            </div>
            <div>
              <div className="text-lg font-semibold tracking-tight">
                Preset turni
              </div>
              <div className="text-xs text-slate-300">
                Crea preset rapidi per reparto (1 click nel Day Planner)
              </div>
              {deptCol && deptCol !== "name" ? (
                <div className="mt-0.5 text-[11px] text-slate-400">
                  Colonna reparto:{" "}
                  <span className="text-slate-200">{deptCol}</span>
                </div>
              ) : null}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => router.push(`/admin/staff/day/${todayISO}`)}
              className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm hover:bg-white/10 inline-flex items-center gap-2"
              title="Torna al Day Planner"
            >
              <ArrowLeft className="h-4 w-4" /> Day Planner
            </button>

            <button
              onClick={openCreate}
              className="rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-3 py-2 text-sm hover:bg-emerald-500/15 inline-flex items-center gap-2"
            >
              <Plus className="h-4 w-4" /> Nuovo preset
            </button>

            <button
              onClick={loadAll}
              className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm hover:bg-white/10 inline-flex items-center gap-2"
            >
              <RefreshCw className="h-4 w-4" /> Refresh
            </button>

            <Link
              href="/admin/staff/schedule"
              className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm hover:bg-white/10"
            >
              Schedule
            </Link>

            <Link
              href="/admin/staff/hub"
              className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm hover:bg-white/10"
            >
              Hub
            </Link>
          </div>
        </div>

        {/* Filter strip */}
        <div
          className={cx(
            "mt-4 flex flex-wrap items-center gap-2",
            cardClass,
            "p-3",
          )}
        >
          <div className="text-xs text-slate-300 font-semibold mr-1">
            Reparto
          </div>
          <div className="relative">
            <select
              className="appearance-none rounded-xl border border-white/10 bg-slate-950/60 px-3 py-2 pr-9 text-sm"
              value={filterDeptId}
              onChange={(e) => setFilterDeptId(e.target.value)}
            >
              <option value="ALL">Tutti</option>
              <option value="NO_DEPT">Senza reparto</option>
              {depts.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
            <ChevronDown className="h-4 w-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          <div className="ml-auto text-xs text-slate-400">
            {filteredPresets.length} preset
          </div>
        </div>

        {err && (
          <div className="mt-4 rounded-2xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-100">
            {err}
          </div>
        )}

        {/* Body */}
        <div className="mt-4 grid gap-4">
          {loading ? (
            <div className={cx(cardClass, "p-6 text-sm text-slate-300")}>
              Caricamento…
            </div>
          ) : filteredPresets.length === 0 ? (
            <div className={cx(cardClass, "p-6")}>
              <div className="text-sm font-semibold">Nessun preset</div>
              <div className="text-xs text-slate-400 mt-1">
                Crea preset per velocizzare la compilazione del Day Planner
                durante il servizio.
              </div>
              <button
                onClick={openCreate}
                className="mt-3 rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-3 py-2 text-sm hover:bg-emerald-500/15 inline-flex items-center gap-2"
              >
                <Plus className="h-4 w-4" /> Crea il primo preset
              </button>
            </div>
          ) : (
            <div className={cx(cardClass, "overflow-hidden")}>
              <div className="divide-y divide-white/10">
                {filteredPresets.map((p) => {
                  const deptName = p.dept_id
                    ? (byDept.get(p.dept_id)?.name ?? "Reparto")
                    : "Senza reparto";
                  const areaName = p.default_area_id
                    ? (byArea.get(p.default_area_id)?.name ?? "Area")
                    : "—";
                  const start = toHHMM(p.default_start);
                  const end = toHHMM(p.default_end);

                  return (
                    <div
                      key={p.id}
                      className="px-4 py-3 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-semibold truncate">
                          {p.name}
                        </div>
                        <div className="text-xs text-slate-300 mt-0.5 flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center gap-1">
                            <Layers className="h-3.5 w-3.5 text-slate-400" />{" "}
                            {deptName}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3.5 w-3.5 text-slate-400" />{" "}
                            {start || "--:--"} → {end || "--:--"}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3.5 w-3.5 text-slate-400" />{" "}
                            {areaName}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => openEdit(p)}
                          disabled={busyKey != null}
                          className={cx(
                            "rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm hover:bg-white/10 inline-flex items-center gap-2",
                            busyKey != null && "opacity-60 cursor-not-allowed",
                          )}
                          title="Modifica"
                        >
                          <Pencil className="h-4 w-4" /> Modifica
                        </button>

                        <button
                          onClick={() => deletePreset(p.id)}
                          disabled={busyKey === `del:${p.id}`}
                          className={cx(
                            "rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm hover:bg-red-500/15 inline-flex items-center gap-2",
                            busyKey === `del:${p.id}` &&
                              "opacity-60 cursor-not-allowed",
                          )}
                          title="Elimina"
                        >
                          <Trash2 className="h-4 w-4" /> Elimina
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Modal Editor */}
        {editorOpen && (
          <div
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) closeEditor();
            }}
          >
            <div className={cx(cardClass, "w-full max-w-xl p-4")}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-base font-semibold">
                    {editingId ? "Modifica preset" : "Nuovo preset"}
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5">
                    Reparto · Orari · Area
                  </div>
                </div>
                <button
                  onClick={closeEditor}
                  className="rounded-xl border border-white/10 bg-white/5 px-2.5 py-2 hover:bg-white/10"
                  title="Chiudi"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-4 grid gap-3">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <div className="text-xs text-slate-300 font-semibold mb-1">
                      Reparto
                    </div>
                    <select
                      className="w-full rounded-xl border border-white/10 bg-slate-950/60 px-3 py-2 text-sm"
                      value={formDeptId}
                      onChange={(e) => setFormDeptId(e.target.value)}
                    >
                      <option value="">Senza reparto</option>
                      {depts.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <div className="text-xs text-slate-300 font-semibold mb-1">
                      Nome
                    </div>
                    <input
                      className="w-full rounded-xl border border-white/10 bg-slate-950/60 px-3 py-2 text-sm outline-none"
                      value={formName}
                      onChange={(e) => setFormName(e.target.value)}
                      placeholder='Es. "Bar standard"'
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <div className="text-xs text-slate-300 font-semibold mb-1">
                      Inizio
                    </div>
                    <select
                      className="w-full rounded-xl border border-white/10 bg-slate-950/60 px-3 py-2 text-sm"
                      value={formStart}
                      onChange={(e) => setFormStart(e.target.value)}
                    >
                      {timeOptions.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <div className="text-xs text-slate-300 font-semibold mb-1">
                      Fine
                    </div>
                    <select
                      className="w-full rounded-xl border border-white/10 bg-slate-950/60 px-3 py-2 text-sm"
                      value={formEnd}
                      onChange={(e) => setFormEnd(e.target.value)}
                    >
                      {timeOptions.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <div className="text-xs text-slate-300 font-semibold mb-1">
                      Area
                    </div>
                    <select
                      className="w-full rounded-xl border border-white/10 bg-slate-950/60 px-3 py-2 text-sm"
                      value={formAreaId}
                      onChange={(e) => setFormAreaId(e.target.value)}
                    >
                      <option value="">Nessuna</option>
                      {areas.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    onClick={closeEditor}
                    className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm hover:bg-white/10"
                  >
                    Annulla
                  </button>

                  <button
                    onClick={savePreset}
                    disabled={busyKey === "save"}
                    className={cx(
                      "rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-3 py-2 text-sm hover:bg-emerald-500/15 inline-flex items-center gap-2",
                      busyKey === "save" && "opacity-60 cursor-not-allowed",
                    )}
                  >
                    <Save className="h-4 w-4" /> Salva
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
