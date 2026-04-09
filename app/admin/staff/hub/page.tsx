// app/admin/staff/hub/page.tsx
"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import { useRestaurantStore } from "@/lib/store";
import { getTenantId, setTenantId } from "@/lib/ops/tenant";
import {
  Users2,
  CalendarDays,
  BadgeCheck,
  Sparkles,
  RefreshCw,
  ArrowRight,
  Settings2,
  ClipboardList,
  Shield,
  Radar,
  AlertTriangle,
  CheckCircle2,
  Siren,
  Clock,
  Users,
  ListChecks,
} from "lucide-react";

type OpsShiftSummary = {
  restaurant_id: string;
  service_date: string; // ISO date
  shift_id: string;
  expected_pax: number | null;
  peak_start: string | null;
  peak_end: string | null;
  planned_assignments: number;
  present_staff: number;
  last_briefing_at: string | null;
  last_debrief_at: string | null;
};

type DirectorStatus = "ok" | "warn" | "crit";

type DirectorSummary = {
  status: DirectorStatus;
  title?: string | null;
  hints: string[];
  updated_at?: string | null;
};

type ServiceOrderMini = {
  id: string;
  service_date: string | null;
  title: string | null;
  created_at: string | null;
  targets: any;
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

function fmtDateIT(iso: string) {
  if (!iso) return "—";
  const [y, m, d] = iso.split("-").map((n) => parseInt(n, 10));
  const dt = new Date(y, (m || 1) - 1, d || 1);
  return dt.toLocaleDateString("it-IT", {
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
  });
}

function fmtTimeFromHHMM(v: string | null) {
  const s = (v || "").trim();
  if (!s) return "";
  const m = s.match(/^(\d{2}:\d{2})/);
  return m?.[1] ?? s;
}

function safeString(v: unknown): string {
  return typeof v === "string" ? v : "";
}

function toNullableString(v: unknown): string | null {
  const s = safeString(v).trim();
  return s ? s : null;
}

function directorBadge(status: DirectorStatus) {
  if (status === "crit")
    return {
      label: "Critico",
      Icon: Siren,
      cls: "border-rose-400/30 bg-rose-500/10 text-rose-100",
      glow: "shadow-[0_0_40px_rgba(244,63,94,0.10)]",
    };
  if (status === "warn")
    return {
      label: "Attenzione",
      Icon: AlertTriangle,
      cls: "border-amber-300/30 bg-amber-500/10 text-amber-100",
      glow: "shadow-[0_0_40px_rgba(245,158,11,0.10)]",
    };
  return {
    label: "OK",
    Icon: CheckCircle2,
    cls: "border-emerald-300/25 bg-emerald-500/10 text-emerald-100",
    glow: "shadow-[0_0_40px_rgba(16,185,129,0.10)]",
  };
}

function parseISODateSafe(v: string | null | undefined) {
  const s = (v || "").trim();
  if (!s) return null;
  const t = Date.parse(s);
  if (Number.isNaN(t)) return null;
  return new Date(t);
}

function minutesAgo(iso: string | null | undefined) {
  const dt = parseISODateSafe(iso);
  if (!dt) return null;
  const diffMs = Date.now() - dt.getTime();
  const mins = Math.floor(diffMs / 60000);
  if (!Number.isFinite(mins)) return null;
  return mins < 0 ? 0 : mins;
}

function agoLabel(mins: number) {
  if (mins <= 0) return "adesso";
  if (mins === 1) return "1 min fa";
  if (mins < 60) return `${mins} min fa`;
  const h = Math.floor(mins / 60);
  const r = mins % 60;
  if (r === 0) return h === 1 ? "1 ora fa" : `${h} ore fa`;
  return `${h}h ${r}m fa`;
}

function fmtTimeIT(iso: string | null | undefined) {
  const dt = parseISODateSafe(iso);
  if (!dt) return null;
  return dt.toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" });
}

function chipBaseClass(
  variant: "neutral" | "ok" | "warn" | "crit" = "neutral",
) {
  const base =
    "text-[11px] px-2 py-0.5 rounded-full border inline-flex items-center gap-1 whitespace-nowrap";
  if (variant === "crit")
    return `${base} border-rose-400/25 bg-rose-500/10 text-rose-100`;
  if (variant === "warn")
    return `${base} border-amber-300/25 bg-amber-500/10 text-amber-100`;
  if (variant === "ok")
    return `${base} border-emerald-300/20 bg-emerald-500/10 text-emerald-100`;
  return `${base} border-white/10 bg-white/5 text-slate-200/85`;
}

function extractNumberFromTitle(title: string, label: "Pax previsti" | "Task") {
  const t = (title || "").toString();
  const re =
    label === "Task" ? /Task:\s*([0-9]+)/i : /Pax\s+previsti:\s*([0-9]+)/i;
  const m = t.match(re);
  if (!m) return null;
  const n = parseInt(m[1], 10);
  return Number.isFinite(n) ? n : null;
}

function normalizeTimeHHMM(v: unknown) {
  const s = String(v ?? "").trim();
  if (!s) return "";
  const m = s.match(/^(\d{1,2}):(\d{2})/);
  if (!m) return s;
  const hh = String(m[1]).padStart(2, "0");
  const mm = String(m[2]).padStart(2, "0");
  return `${hh}:${mm}`;
}

function pickTargetsObj(targets: any) {
  // targets può essere oggetto o array: prendiamo il primo oggetto “sensato”
  if (!targets) return null;
  if (Array.isArray(targets)) {
    for (const x of targets) {
      if (x && typeof x === "object") return x;
    }
    return null;
  }
  if (targets && typeof targets === "object") return targets;
  return null;
}

function miniLineFromOrder(o: ServiceOrderMini) {
  const t = pickTargetsObj(o.targets) || {};
  const time = normalizeTimeHHMM(t?.event_time || t?.preferred_time || "");
  const pax =
    typeof t?.guests_total === "number"
      ? t.guests_total
      : typeof t?.guests === "number"
        ? t.guests
        : null;

  const location = String(t?.location || t?.place || t?.area || "").trim();
  const cx =
    String(t?.contact?.full_name || t?.contact_name || t?.full_name || "").trim() ||
    "";

  const parts: string[] = [];
  if (time) parts.push(`Ore ${time}`);
  if (typeof pax === "number") parts.push(`${pax} persone`);
  if (location) parts.push(`Zona: ${location}`);
  if (cx) parts.push(`Cliente: ${cx}`);

  const line = parts.join(" · ").trim();
  return line || (o.title || "Ordine di servizio");
}

export default function StaffHubPage() {
  const sp = useSearchParams();
  const router = useRouter();

  const store: any = useRestaurantStore() as any;
  const storeRestaurantId: string | null =
    store?.restaurantId ??
    store?.restaurant_id ??
    store?.currentRestaurantId ??
    store?.restaurant?.id ??
    null;

  const today = sp.get("date") || isoToday();

  const [tenantId, setTenant] = useState<string | null>(null);
  const [tenantManual, setTenantManual] = useState<string>("");

  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  const [restaurantName, setRestaurantName] = useState<string>("");
  const [activeStaffCount, setActiveStaffCount] = useState<number>(0);
  const [summary, setSummary] = useState<OpsShiftSummary | null>(null);
  const [todayAbsences, setTodayAbsences] = useState<number>(0);

  const [serviceOrders, setServiceOrders] = useState<ServiceOrderMini[]>([]);

  const [director, setDirector] = useState<DirectorSummary>({
    status: "ok",
    title: "Director 2030",
    hints: [],
    updated_at: null,
  });
  const [directorLoading, setDirectorLoading] = useState<boolean>(false);

  const sb: any = supabase as any;

  useEffect(() => {
    const localRid = (getTenantId() ?? null) as string | null;
    const rid = (storeRestaurantId ?? localRid ?? null) as string | null;

    setTenant(rid);
    setTenantManual(rid ?? "");

    if (storeRestaurantId && storeRestaurantId !== localRid) {
      try {
        setTenantId(storeRestaurantId);
      } catch {
        // ignore
      }
    }
  }, [storeRestaurantId]);

  async function loadAll(ridRaw: string) {
    const rid = ridRaw?.trim();
    if (!rid) return;

    setLoading(true);
    setErr(null);

    try {
      const [rRes, staffRes, sumRes, absRes, ordersRes] = await Promise.all([
        sb.from("restaurants").select("id,name").eq("id", rid).maybeSingle(),
        sb
          .from("staff_people")
          .select("id,is_active")
          .eq("restaurant_id", rid)
          .eq("is_active", true),
        sb
          .from("ops_shift_summary")
          .select("*")
          .eq("restaurant_id", rid)
          .eq("service_date", today)
          .maybeSingle(),
        sb
          .from("staff_absences")
          .select("id")
          .eq("restaurant_id", rid)
          .lte("date_from", today)
          .gte("date_to", today),
        sb
          .from("ops_service_orders")
          .select("id,service_date,title,created_at,targets")
          .eq("restaurant_id", rid)
          .eq("service_date", today)
          .order("created_at", { ascending: false })
          .limit(3),
      ]);

      if (rRes?.error) console.warn(rRes.error);
      setRestaurantName((rRes?.data?.name as string) || "");

      if (staffRes?.error) {
        setErr(staffRes.error.message || "Errore caricamento staff.");
      } else {
        const rows = (staffRes.data as any[]) ?? [];
        setActiveStaffCount(rows.length);
      }

      if (sumRes?.error) {
        const msg = sumRes.error.message || "";
        if (!/relation .*ops_shift_summary.* does not exist/i.test(msg))
          setErr(msg);
        setSummary(null);
      } else {
        setSummary((sumRes.data as any) ?? null);
      }

      if (absRes?.error) {
        const msg = absRes.error.message || "";
        if (!/relation .*staff_absences.* does not exist/i.test(msg))
          setErr(msg);
        setTodayAbsences(0);
      } else {
        setTodayAbsences(((absRes.data as any[]) ?? []).length);
      }

      if (ordersRes?.error) {
        // non blocchiamo l’hub: semplicemente non mostriamo la mini lista
        setServiceOrders([]);
      } else {
        setServiceOrders(((ordersRes.data as any[]) ?? []) as ServiceOrderMini[]);
      }
    } catch (e: any) {
      setErr(e?.message || "Errore inatteso.");
    } finally {
      setLoading(false);
    }
  }

  const directorAbortRef = useRef<AbortController | null>(null);

  async function loadDirectorSummary(ridRaw: string) {
    const rid = ridRaw?.trim();
    if (!rid) return;

    directorAbortRef.current?.abort();
    const ac = new AbortController();
    directorAbortRef.current = ac;

    setDirectorLoading(true);
    try {
      const qs = new URLSearchParams({ date: today });
      const res = await fetch(
        `/api/staff/director2030/summary?${qs.toString()}`,
        {
          method: "GET",
          headers: { "x-tenant-id": rid },
          signal: ac.signal,
        },
      );

      const data = res.ok ? ((await res.json()) as DirectorSummary) : null;

      const status: DirectorStatus =
        data?.status === "crit"
          ? "crit"
          : data?.status === "warn"
            ? "warn"
            : "ok";

      const hints = Array.isArray(data?.hints)
        ? data!.hints.filter(Boolean).slice(0, 3)
        : [];

      setDirector({
        status,
        title: toNullableString(data?.title) ?? "Director 2030",
        hints: hints.length ? hints : ["Nessuna azione urgente."],
        updated_at: toNullableString(data?.updated_at),
      });
    } catch (e: any) {
      if (e?.name === "AbortError") return;
      setDirector({
        status: "warn",
        title: "Director 2030",
        hints: ["Sintesi non disponibile in questo momento. Riprova tra poco."],
        updated_at: null,
      });
    } finally {
      setDirectorLoading(false);
    }
  }

  useEffect(() => {
    if (!tenantId) {
      setLoading(false);
      return;
    }
    void loadAll(tenantId);
    void loadDirectorSummary(tenantId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tenantId, today]);

  const kpi = useMemo(() => {
    const planned = summary?.planned_assignments ?? 0;
    const present = summary?.present_staff ?? 0;
    const expPax = summary?.expected_pax ?? null;
    const peak =
      summary?.peak_start && summary?.peak_end
        ? `${fmtTimeFromHHMM(summary.peak_start)}–${fmtTimeFromHHMM(summary.peak_end)}`
        : fmtTimeFromHHMM(summary?.peak_start ?? summary?.peak_end ?? null) ||
          null;

    const lastBrief = summary?.last_briefing_at
      ? new Date(summary.last_briefing_at).toLocaleTimeString("it-IT", {
          hour: "2-digit",
          minute: "2-digit",
        })
      : null;
    const lastDebrief = summary?.last_debrief_at
      ? new Date(summary.last_debrief_at).toLocaleTimeString("it-IT", {
          hour: "2-digit",
          minute: "2-digit",
        })
      : null;

    const coverage = planned > 0 ? Math.round((present / planned) * 100) : null;

    return { planned, present, expPax, peak, lastBrief, lastDebrief, coverage };
  }, [summary]);

  const dayLabel = useMemo(() => fmtDateIT(today), [today]);

  function goDirector2030() {
    router.push(
      `/admin/cockpit-live?date=${encodeURIComponent(today)}&focus=director`,
    );
  }

  const dBadge = directorBadge(director.status);

  const directorTime = useMemo(
    () => fmtTimeIT(director.updated_at),
    [director.updated_at],
  );
  const directorMins = useMemo(
    () => minutesAgo(director.updated_at),
    [director.updated_at],
  );
  const directorAgo = useMemo(
    () => (typeof directorMins === "number" ? agoLabel(directorMins) : null),
    [directorMins],
  );

  // Chips: Pax/Task dal titolo (SaaS-ready, no extra API fields)
  const paxChip = useMemo(
    () => extractNumberFromTitle(director.title || "", "Pax previsti"),
    [director.title],
  );
  const taskChip = useMemo(
    () => extractNumberFromTitle(director.title || "", "Task"),
    [director.title],
  );

  // Chip staff/cobertura dal summary (già in pagina)
  const staffChip = useMemo(() => {
    const planned = summary?.planned_assignments ?? 0;
    const present = summary?.present_staff ?? 0;
    if (planned <= 0 && present <= 0) return null;
    return { planned, present };
  }, [summary]);

  const serviceOrdersCount = serviceOrders.length;

  return (
    <main className="min-h-[calc(100vh-1px)] bg-[radial-gradient(1200px_700px_at_10%_-10%,rgba(34,211,238,0.08),transparent_55%),radial-gradient(900px_600px_at_110%_10%,rgba(167,139,250,0.07),transparent_45%),linear-gradient(to_bottom,#020617,#020617,#0b1224)] text-slate-50 px-4 sm:px-6 py-6">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl border border-white/10 bg-slate-900/60 flex items-center justify-center shadow-[0_0_30px_rgba(56,189,248,0.10)]">
              <Radar className="w-5 h-5 text-slate-200" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-semibold tracking-tight">
                Staff Hub
              </h1>
              <p className="text-sm text-slate-300/75">
                Centro di controllo operativo: staff, turni, ordini e sintesi
                del Direttore.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                if (!tenantId) return;
                void loadAll(tenantId);
                void loadDirectorSummary(tenantId);
              }}
              className="inline-flex items-center gap-2 rounded-xl bg-white/8 hover:bg-white/12 border border-white/10 px-3 py-2 text-sm font-medium"
              title="Ricarica"
            >
              <RefreshCw className="w-4 h-4" />
              Ricarica
            </button>

            <button
              onClick={() => {
                if (!tenantId) return;
                void loadDirectorSummary(tenantId);
              }}
              className="inline-flex items-center gap-2 rounded-xl bg-white/8 hover:bg-white/12 border border-white/10 px-3 py-2 text-sm font-medium"
              title="Aggiorna Director"
            >
              <Sparkles className="w-4 h-4" />
              Director
            </button>

            <Link
              href="/admin/settings"
              className="inline-flex items-center gap-2 rounded-xl bg-white/8 hover:bg-white/12 border border-white/10 px-3 py-2 text-sm font-medium"
              title="Impostazioni"
            >
              <Settings2 className="w-4 h-4" />
              Impostazioni
            </Link>
          </div>
        </div>

        {/* Missing tenant */}
        {!tenantId && (
          <div className="mt-5 rounded-2xl border border-amber-400/20 bg-amber-950/10 p-4">
            <p className="text-sm text-amber-200/90">
              Seleziona il ristorante per attivare lo Staff Hub.
            </p>
            <div className="mt-3 flex flex-col sm:flex-row sm:items-center gap-2">
              <input
                value={tenantManual}
                onChange={(e) => setTenantManual(e.target.value)}
                placeholder="Codice ristorante"
                className="w-full max-w-xl rounded-xl bg-slate-950/60 border border-white/10 px-3 py-2 text-sm outline-none focus:border-cyan-300/40"
              />
              <button
                onClick={() => {
                  const v = tenantManual.trim();
                  if (!v) return;
                  try {
                    setTenantId(v);
                  } catch {
                    // ignore
                  }
                  setTenant(v);
                }}
                className="rounded-xl bg-amber-500/20 hover:bg-amber-500/25 border border-amber-400/30 px-3 py-2 text-sm font-medium"
              >
                Imposta
              </button>
            </div>
          </div>
        )}

        {err && (
          <div className="mt-5 rounded-2xl border border-rose-500/25 bg-rose-950/20 p-4 text-sm text-rose-200">
            {err}
          </div>
        )}

        {/* KPI row */}
        <div className="mt-5 grid grid-cols-2 lg:grid-cols-6 gap-3">
          <div className="rounded-2xl border border-white/10 bg-white/4 p-4">
            <div className="text-xs text-slate-300/70">Giorno</div>
            <div className="mt-1 text-base font-semibold">{dayLabel}</div>
            <div className="text-[11px] text-slate-400/70 mt-1">
              {restaurantName || "—"}
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/4 p-4">
            <div className="text-xs text-slate-300/70">Staff attivi</div>
            <div className="mt-1 text-2xl font-semibold">
              {loading ? "…" : activeStaffCount}
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/4 p-4">
            <div className="text-xs text-slate-300/70">Assegnazioni</div>
            <div className="mt-1 text-2xl font-semibold">
              {loading ? "…" : kpi.planned}
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/4 p-4">
            <div className="text-xs text-slate-300/70">Presenti ora</div>
            <div className="mt-1 text-2xl font-semibold">
              {loading ? "…" : kpi.present}
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/4 p-4">
            <div className="text-xs text-slate-300/70">Assenze</div>
            <div className="mt-1 text-2xl font-semibold">
              {loading ? "…" : todayAbsences}
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/4 p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs text-slate-300/70">Peak</div>
              {typeof kpi.coverage === "number" && (
                <span className="text-[11px] px-2 py-0.5 rounded-full border border-white/10 bg-white/5 text-slate-200/90">
                  Copertura {kpi.coverage}%
                </span>
              )}
            </div>
            <div className="mt-1 text-base font-semibold">
              {loading ? "…" : (kpi.peak ?? "—")}
            </div>
            <div className="mt-1 text-[11px] text-slate-400/70">
              {kpi.lastBrief ? `Briefing ${kpi.lastBrief}` : "Briefing —"} ·{" "}
              {kpi.lastDebrief ? `Debrief ${kpi.lastDebrief}` : "Debrief —"}
            </div>
          </div>
        </div>

        {/* Actions: 3 cards (top) */}
        <div className="mt-5 grid grid-cols-1 lg:grid-cols-4 gap-4">
          {/* Staff */}
          <div className="rounded-3xl border border-white/10 bg-white/4 p-5 shadow-[0_0_40px_rgba(0,0,0,0.35)]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs text-slate-400/80">Anagrafica</div>
                <div className="text-lg font-semibold">Staff</div>
                <p className="mt-1 text-sm text-slate-300/75">
                  Persone e ruoli, pronti per il servizio.
                </p>
              </div>
              <Users2 className="w-6 h-6 text-slate-200/80" />
            </div>

            <div className="mt-4 flex gap-2">
              <Link
                href="/admin/staff"
                className="inline-flex items-center gap-2 rounded-2xl bg-white/10 hover:bg-white/14 border border-white/10 px-4 py-2 text-sm font-semibold"
              >
                Apri <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>

          {/* Schedule */}
          <div className="rounded-3xl border border-white/10 bg-white/4 p-5 shadow-[0_0_40px_rgba(0,0,0,0.35)]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs text-slate-400/80">Turni</div>
                <div className="text-lg font-semibold">Schedule</div>
                <p className="mt-1 text-sm text-slate-300/75">
                  Settimana e stampa pulita.
                </p>
              </div>
              <CalendarDays className="w-6 h-6 text-slate-200/80" />
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              <Link
                href={`/admin/staff/schedule?date=${encodeURIComponent(today)}`}
                className="inline-flex items-center gap-2 rounded-2xl bg-white/10 hover:bg-white/14 border border-white/10 px-4 py-2 text-sm font-semibold"
              >
                Apri <ArrowRight className="w-4 h-4" />
              </Link>

              <Link
                href={`/admin/staff/schedule?date=${encodeURIComponent(today)}&print=1`}
                className="inline-flex items-center gap-2 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 px-4 py-2 text-sm font-medium text-slate-200"
                title="Stampa"
              >
                <BadgeCheck className="w-4 h-4" />
                Stampa
              </Link>
            </div>
          </div>

          <div className="rounded-3xl border border-white/10 bg-white/4 p-5 shadow-[0_0_40px_rgba(0,0,0,0.35)]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs text-slate-400/80">Presenze</div>
                <div className="text-lg font-semibold">Mese consulente</div>
                <p className="mt-1 text-sm text-slate-300/75">
                  Base mensile staff tra piano, presenza e assenze.
                </p>
              </div>
              <ClipboardList className="w-6 h-6 text-slate-200/80" />
            </div>

            <div className="mt-4 flex gap-2">
              <Link
                href="/admin/staff/presence/monthly"
                className="inline-flex items-center gap-2 rounded-2xl bg-white/10 hover:bg-white/14 border border-white/10 px-4 py-2 text-sm font-semibold"
              >
                Apri <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>

          {/* Service Orders */}
          <div className="rounded-3xl border border-white/10 bg-white/4 p-5 shadow-[0_0_40px_rgba(0,0,0,0.35)]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs text-slate-400/80">Operazioni</div>
                <div className="text-lg font-semibold inline-flex items-center gap-2">
                  Service Orders
                  {serviceOrdersCount > 0 ? (
                    <span className="text-[11px] px-2 py-0.5 rounded-full border border-white/10 bg-white/5 text-slate-200/85">
                      {serviceOrdersCount} oggi
                    </span>
                  ) : null}
                </div>
                <p className="mt-1 text-sm text-slate-300/75">
                  Ordini per reparti, invio e stampa.
                </p>
              </div>
              <ClipboardList className="w-6 h-6 text-slate-200/80" />
            </div>

            {serviceOrdersCount > 0 ? (
              <div className="mt-4 space-y-2">
                {serviceOrders.slice(0, 3).map((o) => (
                  <div
                    key={o.id}
                    className="rounded-2xl border border-white/10 bg-black/20 px-3 py-2"
                  >
                    <div className="text-sm font-semibold text-slate-100/90 truncate">
                      {o.title || "Ordine di servizio"}
                    </div>
                    <div className="mt-1 text-xs text-slate-300/75 truncate">
                      {miniLineFromOrder(o)}
                    </div>

                    <div className="mt-2 flex gap-2">
                      <Link
                        href={`/admin/service-orders/${encodeURIComponent(o.id)}`}
                        className="inline-flex items-center gap-2 rounded-xl bg-white/10 hover:bg-white/14 border border-white/10 px-3 py-1.5 text-xs font-semibold"
                      >
                        Apri <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="mt-4 text-sm text-slate-300/70">
                Nessun ordine registrato per oggi.
              </div>
            )}

            <div className="mt-4 flex gap-2">
              <Link
                href={`/admin/staff/service-orders?date=${encodeURIComponent(today)}`}
                className="inline-flex items-center gap-2 rounded-2xl bg-white/10 hover:bg-white/14 border border-white/10 px-4 py-2 text-sm font-semibold"
              >
                Apri <ArrowRight className="w-4 h-4" />
              </Link>

              <button
                type="button"
                onClick={() => {
                  if (!tenantId) return;
                  void loadAll(tenantId);
                }}
                className="inline-flex items-center gap-2 rounded-2xl bg-white/6 hover:bg-white/10 border border-white/10 px-4 py-2 text-sm font-medium text-slate-200"
                title="Aggiorna"
              >
                <RefreshCw className="w-4 h-4" />
                Aggiorna
              </button>
            </div>
          </div>
        </div>

        {/* Director: full width under the 3 cards */}
        <div
          className={clsx(
            "mt-4 rounded-3xl border border-white/10 p-6",
            "bg-[radial-gradient(900px_360px_at_10%_10%,rgba(34,211,238,0.10),transparent_55%),radial-gradient(900px_320px_at_90%_30%,rgba(167,139,250,0.08),transparent_55%),linear-gradient(to_bottom,rgba(255,255,255,0.05),rgba(255,255,255,0.03))]",
            dBadge.glow,
          )}
        >
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="text-xs text-slate-300/80">Director 2030</div>

              <div className="mt-1 flex items-center gap-2 flex-wrap">
                <div className="text-xl font-semibold truncate">
                  {director.title || "Director 2030"}
                </div>

                <span
                  className={chipBaseClass(
                    director.status === "crit"
                      ? "crit"
                      : director.status === "warn"
                        ? "warn"
                        : "ok",
                  )}
                >
                  <dBadge.Icon className="w-3.5 h-3.5" />
                  {dBadge.label}
                </span>

                {typeof paxChip === "number" && (
                  <span
                    className={chipBaseClass("neutral")}
                    title="Pax previsti"
                  >
                    <Users className="w-3.5 h-3.5" />
                    Pax {paxChip}
                  </span>
                )}

                {typeof taskChip === "number" && taskChip > 0 && (
                  <span
                    className={chipBaseClass("neutral")}
                    title="Task totali (Service Orders)"
                  >
                    <ListChecks className="w-3.5 h-3.5" />
                    Task {taskChip}
                  </span>
                )}

                {staffChip && (
                  <span
                    className={chipBaseClass("neutral")}
                    title="Staff presenti / assegnazioni"
                  >
                    <Users className="w-3.5 h-3.5" />
                    Staff {staffChip.present}/{staffChip.planned}
                  </span>
                )}

                {directorLoading && (
                  <span className={chipBaseClass("neutral")}>
                    <Sparkles className="w-3.5 h-3.5" />
                    aggiorno…
                  </span>
                )}
              </div>

              <p className="mt-2 text-sm text-slate-200/75">
                Sintesi operativa da ordini, briefing/debrief e coperture. Solo
                consigli: niente azioni automatiche.
              </p>
            </div>

            <div className="w-11 h-11 rounded-2xl border border-white/10 bg-white/6 flex items-center justify-center">
              <Sparkles className="w-5 h-5 text-cyan-200" />
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-9 rounded-2xl border border-white/10 bg-black/20 p-4">
              {director.hints?.length ? (
                <ul className="space-y-2">
                  {director.hints.slice(0, 3).map((h, i) => (
                    <li
                      key={i}
                      className="text-sm text-slate-100/85 flex items-start gap-2"
                    >
                      <span className="mt-[7px] w-1.5 h-1.5 rounded-full bg-white/35 shrink-0" />
                      <span className="leading-snug">{h}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="text-sm text-slate-200/75">
                  Nessun suggerimento al momento.
                </div>
              )}
            </div>

            <div className="lg:col-span-3 flex flex-col gap-2">
              <button
                type="button"
                onClick={goDirector2030}
                className="inline-flex items-center justify-between gap-2 rounded-2xl bg-white/12 hover:bg-white/18 border border-white/10 px-4 py-2 text-sm font-semibold"
              >
                <span className="inline-flex items-center gap-2">
                  <Shield className="w-4 h-4" />
                  Apri analisi
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => {
                  if (!tenantId) return;
                  void loadDirectorSummary(tenantId);
                }}
                className="inline-flex items-center justify-center gap-2 rounded-2xl bg-white/6 hover:bg-white/10 border border-white/10 px-4 py-2 text-sm font-medium text-slate-200"
                title="Aggiorna"
              >
                <RefreshCw className="w-4 h-4" />
                Aggiorna
              </button>

              <div className="mt-1 text-[11px] text-slate-200/65 inline-flex items-center gap-2">
                <Clock className="w-3.5 h-3.5" />
                {directorTime
                  ? `Aggiornato: ${directorTime}${directorAgo ? ` · ${directorAgo}` : ""}`
                  : "Aggiornato: —"}
              </div>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
