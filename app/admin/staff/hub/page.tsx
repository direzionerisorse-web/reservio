"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import { getTenantId, setTenantId } from "@/lib/ops/tenant";
import {
  Users2,
  CalendarDays,
  BadgeCheck,
  Ban,
  Sparkles,
  RefreshCw,
  ArrowRight,
  Settings2,
} from "lucide-react";

type OpsShiftSummary = {
  restaurant_id: string;
  service_date: string; // date
  shift_id: string;
  expected_pax: number | null;
  peak_start: string | null;
  peak_end: string | null;
  planned_assignments: number;
  present_staff: number;
  last_briefing_at: string | null;
  last_debrief_at: string | null;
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

export default function StaffHubPage() {
  const sp = useSearchParams();
  const today = sp.get("date") || isoToday();

  const [tenantId, setTenant] = useState<string | null>(null);
  const [tenantManual, setTenantManual] = useState<string>("");

  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  const [activeStaffCount, setActiveStaffCount] = useState<number>(0);
  const [summary, setSummary] = useState<OpsShiftSummary | null>(null);
  const [todayAbsences, setTodayAbsences] = useState<number>(0);

  // TS compiler guard: avoid TS2589 on supabase-js generic chains
  const sb: any = supabase as any;

  useEffect(() => {
    const rid = getTenantId();
    setTenant(rid);
    setTenantManual(rid ?? "");
  }, []);

  async function loadAll(rid: string) {
    setLoading(true);
    setErr(null);

    const staffRes = await sb
      .from("staff_people")
      .select("id,is_active", { count: "exact", head: false })
      .eq("restaurant_id", rid)
      .eq("is_active", true);

    if (staffRes.error) setErr(staffRes.error.message);
    const staffRows = (staffRes.data as any[]) ?? [];
    setActiveStaffCount(staffRows.length);

    // Shift summary (view). If the view is missing, we degrade gracefully.
    const sumRes = await sb
      .from("ops_shift_summary")
      .select("*")
      .eq("restaurant_id", rid)
      .eq("service_date", today)
      .maybeSingle();

    if (sumRes.error) {
      const msg = sumRes.error.message || "";
      if (!/relation .*ops_shift_summary.* does not exist/i.test(msg)) setErr(msg);
      setSummary(null);
    } else {
      setSummary((sumRes.data as any) ?? null);
    }

    // Absences overlap today (table might be missing until migration applied)
    const absRes = await sb
      .from("staff_absences")
      .select("id")
      .eq("restaurant_id", rid)
      .lte("date_from", today)
      .gte("date_to", today);

    if (absRes.error) {
      const msg = absRes.error.message || "";
      if (!/relation .*staff_absences.* does not exist/i.test(msg)) setErr(msg);
      setTodayAbsences(0);
    } else {
      setTodayAbsences(((absRes.data as any[]) ?? []).length);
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
  }, [tenantId, today]);

  const kpi = useMemo(() => {
    const planned = summary?.planned_assignments ?? 0;
    const present = summary?.present_staff ?? 0;
    const expPax = summary?.expected_pax ?? null;
    const peak =
      summary?.peak_start && summary?.peak_end ? `${summary.peak_start}–${summary.peak_end}` : summary?.peak_start ?? summary?.peak_end ?? null;
    return { planned, present, expPax, peak };
  }, [summary]);

  return (
    <main className="min-h-[calc(100vh-1px)] bg-gradient-to-b from-slate-950 via-slate-950 to-slate-900 text-slate-50 px-4 sm:px-6 py-6">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl border border-white/10 bg-slate-900/60 flex items-center justify-center shadow-[0_0_30px_rgba(56,189,248,0.10)]">
              <Users2 className="w-5 h-5 text-slate-200" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-semibold tracking-tight">Staff Hub</h1>
              <p className="text-sm text-slate-300/80">
                Persone, turni, presenze, assenze. Qui si governa il servizio, non solo il calendario.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => tenantId && loadAll(tenantId)}
              className="inline-flex items-center gap-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 px-3 py-2 text-sm font-medium"
              title="Ricarica"
            >
              <RefreshCw className="w-4 h-4" />
              Ricarica
            </button>

            <Link
              href="/admin/settings"
              className="inline-flex items-center gap-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 px-3 py-2 text-sm font-medium"
              title="Impostazioni"
            >
              <Settings2 className="w-4 h-4" />
              Settings
            </Link>
          </div>
        </div>

        {!tenantId && (
          <div className="mt-5 rounded-2xl border border-amber-400/20 bg-amber-950/10 p-4">
            <p className="text-sm text-amber-200/90">
              Non trovo il <b>restaurant_id</b>. Impostalo (salvato in localStorage come <code>active-restaurant-id</code>).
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
        <div className="mt-5 grid grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <div className="text-xs text-slate-300/70">Staff attivi</div>
            <div className="mt-1 text-2xl font-semibold">{loading ? "…" : activeStaffCount}</div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <div className="text-xs text-slate-300/70">Assegnazioni oggi</div>
            <div className="mt-1 text-2xl font-semibold">{loading ? "…" : kpi.planned}</div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <div className="text-xs text-slate-300/70">Presenti ora</div>
            <div className="mt-1 text-2xl font-semibold">{loading ? "…" : kpi.present}</div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <div className="text-xs text-slate-300/70">Assenze oggi</div>
            <div className="mt-1 text-2xl font-semibold">{loading ? "…" : todayAbsences}</div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <div className="text-xs text-slate-300/70">Peak</div>
            <div className="mt-1 text-base font-semibold">{loading ? "…" : kpi.peak ?? "—"}</div>
          </div>
        </div>

        {/* Actions grid */}
        <div className="mt-5 grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="rounded-3xl border border-white/10 bg-white/5 p-5 shadow-[0_0_40px_rgba(0,0,0,0.35)]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-sm text-slate-400">Anagrafica</div>
                <div className="text-lg font-semibold">Staff (Persone)</div>
                <p className="mt-1 text-sm text-slate-300/80">
                  Crea profili, ruoli, competenze, preferenze area. Base dati per la schedulazione.
                </p>
              </div>
              <Users2 className="w-6 h-6 text-slate-200/80" />
            </div>

            <div className="mt-4 flex gap-2">
              <Link
                href="/admin/staff"
                className="inline-flex items-center gap-2 rounded-2xl bg-white/12 hover:bg-white/18 border border-white/10 px-4 py-2 text-sm font-semibold"
              >
                Apri
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>

          <div className="rounded-3xl border border-white/10 bg-white/5 p-5 shadow-[0_0_40px_rgba(0,0,0,0.35)]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-sm text-slate-400">Roster</div>
                <div className="text-lg font-semibold">Turni & Presenze</div>
                <p className="mt-1 text-sm text-slate-300/80">
                  Assegnazioni giorno, presenze reali, assenze (riposo/malattia/ferie). Stampa immediata.
                </p>
              </div>
              <CalendarDays className="w-6 h-6 text-slate-200/80" />
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              <Link
                href={`/admin/staff/schedule?date=${encodeURIComponent(today)}`}
                className="inline-flex items-center gap-2 rounded-2xl bg-white/12 hover:bg-white/18 border border-white/10 px-4 py-2 text-sm font-semibold"
              >
                Apri
                <ArrowRight className="w-4 h-4" />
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

          <div className="rounded-3xl border border-white/10 bg-white/5 p-5 shadow-[0_0_40px_rgba(0,0,0,0.35)]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-sm text-slate-400">AI Copilot</div>
                <div className="text-lg font-semibold">Proposte turni (AI)</div>
                <p className="mt-1 text-sm text-slate-300/80">
                  Prossimo step: generare 2–3 alternative di turnazione con motivazioni e rischi (copertura/peak).
                </p>
              </div>
              <Sparkles className="w-6 h-6 text-slate-200/80" />
            </div>

            <div className="mt-4">
              <div className="rounded-2xl border border-white/10 bg-slate-950/40 p-3 text-sm text-slate-200">
                <div className="flex items-center gap-2">
                  <Ban className="w-4 h-4 text-amber-200/80" />
                  <span className="font-semibold">Safe mode</span>
                </div>
                <p className="mt-1 text-xs text-slate-300/80">
                  L’AI non applica turni automaticamente: propone “drafts” e tu approvi. Nessun rischio operativo.
                </p>
              </div>
              <button
                disabled
                className="mt-3 inline-flex items-center gap-2 rounded-2xl bg-white/10 border border-white/10 px-4 py-2 text-sm font-semibold opacity-60 cursor-not-allowed"
                title="Arriva nel prossimo patch (API + versioning)"
              >
                <Sparkles className="w-4 h-4" />
                Genera proposte (coming soon)
              </button>
            </div>
          </div>
        </div>

        <div className="mt-6 text-xs text-slate-400/80">
          Tip: puoi passare una data con <code>?date=YYYY-MM-DD</code>.
        </div>
      </div>
    </main>
  );
}
