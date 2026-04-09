"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { getTenantId, setTenantId } from "@/lib/ops/tenant";
import { useRestaurantStore } from "@/lib/store";
import {
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  Clock3,
  RefreshCw,
  TriangleAlert,
  Users,
} from "lucide-react";

type MonthlyPresenceRow = {
  staffId: string;
  fullName: string;
  departmentId: string | null;
  departmentName: string | null;
  isActive: boolean;
  jobTitle: string | null;
  plannedDays: number;
  presentDays: number;
  absenceDays: number;
  missingPresenceDays: number;
  extraPresenceDays: number;
  conflictDays: number;
  plannedDates: string[];
  presentDates: string[];
  absentDates: string[];
  missingPresenceDates: string[];
  extraPresenceDates: string[];
  conflictDates: string[];
};

type MonthlyPresenceResponse = {
  ok: boolean;
  month: string;
  range: { start: string; end: string };
  summary: {
    staffCount: number;
    activeStaffCount: number;
    plannedDays: number;
    presentDays: number;
    absenceDays: number;
    missingPresenceDays: number;
    extraPresenceDays: number;
    conflictDays: number;
  };
  rows: MonthlyPresenceRow[];
};

function currentMonthISO() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function chipClass(kind: "neutral" | "warn" | "crit" | "ok") {
  const base =
    "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px]";
  if (kind === "crit") return `${base} border-rose-400/25 bg-rose-500/10 text-rose-100`;
  if (kind === "warn") return `${base} border-amber-400/25 bg-amber-500/10 text-amber-100`;
  if (kind === "ok") return `${base} border-emerald-400/25 bg-emerald-500/10 text-emerald-100`;
  return `${base} border-white/10 bg-white/5 text-slate-200/85`;
}

function formatDateList(values: string[]) {
  if (!values.length) return "—";
  const first = values
    .slice(0, 4)
    .map((value) => value.slice(8, 10))
    .join(", ");
  return values.length > 4 ? `${first} +${values.length - 4}` : first;
}

export default function StaffPresenceMonthlyPage() {
  const searchParams = useSearchParams();
  const store: any = useRestaurantStore() as any;
  const storeRestaurantId: string | null =
    store?.restaurantId ??
    store?.restaurant_id ??
    store?.currentRestaurantId ??
    store?.restaurant?.id ??
    null;

  const [tenantId, setTenant] = useState<string | null>(null);
  const [month, setMonth] = useState(searchParams.get("month") || currentMonthISO());
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [data, setData] = useState<MonthlyPresenceResponse | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    const localRid = getTenantId() ?? null;
    const rid = storeRestaurantId ?? localRid ?? null;
    setTenant(rid);
    if (storeRestaurantId && storeRestaurantId !== localRid) {
      try {
        setTenantId(storeRestaurantId);
      } catch {
        // ignore
      }
    }
  }, [storeRestaurantId]);

  useEffect(() => {
    if (!tenantId || !month) {
      setLoading(false);
      return;
    }

    const ac = new AbortController();
    setLoading(true);
    setErr(null);

    void fetch(`/api/staff/actual_presence_monthly?month=${encodeURIComponent(month)}`, {
      headers: { "x-tenant-id": tenantId },
      signal: ac.signal,
    })
      .then(async (res) => {
        const payload = (await res.json()) as MonthlyPresenceResponse & {
          reason?: string;
        };
        if (!res.ok || !payload.ok) {
          throw new Error(payload.reason || "report_unavailable");
        }
        setData(payload);
      })
      .catch((error: unknown) => {
        if ((error as { name?: string })?.name === "AbortError") return;
        setErr(error instanceof Error ? error.message : "report_unavailable");
        setData(null);
      })
      .finally(() => setLoading(false));

    return () => ac.abort();
  }, [tenantId, month, refreshKey]);

  const headline = useMemo(() => {
    if (!data) return "Base mensile presenze staff per consulente e controllo interno.";
    if (data.summary.conflictDays > 0) {
      return `Nel mese ci sono ${data.summary.conflictDays} giorni da verificare tra presenza e assenza registrata.`;
    }
    if (data.summary.missingPresenceDays > 0) {
      return `Nel mese restano ${data.summary.missingPresenceDays} giorni pianificati senza presenza registrata.`;
    }
    if (data.summary.extraPresenceDays > 0) {
      return `Nel mese ci sono ${data.summary.extraPresenceDays} giornate di presenza fuori piano.`;
    }
    return "Presenze, assenze e piano mese risultano allineati sui dati registrati.";
  }, [data]);

  return (
    <div className="min-h-screen bg-[#06131b] text-white">
      <div className="mx-auto max-w-7xl px-4 py-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <Link
              href="/admin/staff/hub"
              className="inline-flex items-center gap-2 text-sm text-slate-300 hover:text-white"
            >
              <ArrowLeft className="h-4 w-4" />
              Staff Hub
            </Link>
            <div className="mt-3 text-[11px] uppercase tracking-[0.16em] text-cyan-100/70">
              Actual Presence Monthly
            </div>
            <h1 className="mt-1 text-2xl font-semibold">
              Presenze mese staff
            </h1>
            <p className="mt-2 max-w-3xl text-sm text-slate-300/80">
              {headline}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="rounded-2xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-slate-200">
              <span className="mr-2 text-slate-400">Mese</span>
              <input
                type="month"
                value={month}
                onChange={(event) => setMonth(event.target.value)}
                className="bg-transparent outline-none"
              />
            </label>
            <button
              onClick={() => setRefreshKey((value) => value + 1)}
              className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-4 py-2 text-sm text-slate-200 hover:bg-white/10"
            >
              <RefreshCw className="h-4 w-4" />
              Aggiorna
            </button>
          </div>
        </div>

        {tenantId ? null : (
          <div className="mt-4 rounded-2xl border border-amber-400/25 bg-amber-500/10 p-4 text-sm text-amber-50">
            Nessun tenant attivo: apri prima il contesto ristorante corretto.
          </div>
        )}

        {err ? (
          <div className="mt-4 rounded-2xl border border-rose-400/25 bg-rose-500/10 p-4 text-sm text-rose-100">
            {err}
          </div>
        ) : null}

        <div className="mt-4 grid gap-3 md:grid-cols-4">
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <div className="flex items-center gap-2 text-xs text-slate-300">
              <Users className="h-4 w-4 text-cyan-200" />
              Staff letti
            </div>
            <div className="mt-1 text-xl font-semibold">
              {data?.summary.staffCount ?? "—"}
            </div>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <div className="flex items-center gap-2 text-xs text-slate-300">
              <CheckCircle2 className="h-4 w-4 text-emerald-200" />
              Giorni presenza
            </div>
            <div className="mt-1 text-xl font-semibold">
              {data?.summary.presentDays ?? "—"}
            </div>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <div className="flex items-center gap-2 text-xs text-slate-300">
              <Clock3 className="h-4 w-4 text-amber-200" />
              Giorni mancanti
            </div>
            <div className="mt-1 text-xl font-semibold">
              {data?.summary.missingPresenceDays ?? "—"}
            </div>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <div className="flex items-center gap-2 text-xs text-slate-300">
              <TriangleAlert className="h-4 w-4 text-rose-200" />
              Fuori piano / conflitti
            </div>
            <div className="mt-1 text-xl font-semibold">
              {(data?.summary.extraPresenceDays ?? 0) + (data?.summary.conflictDays ?? 0)}
            </div>
          </div>
        </div>

        <div className="mt-4 rounded-3xl border border-white/10 bg-white/4 shadow-[0_0_40px_rgba(0,0,0,0.35)]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
            <div>
              <div className="text-sm font-semibold">Base mensile per consulente</div>
              <div className="mt-1 text-xs text-slate-400">
                Per persona: giorni pianificati, presenti, assenti, mancanti e fuori piano.
              </div>
            </div>
            <div className={chipClass("neutral")}>
              <CalendarDays className="h-3.5 w-3.5" />
              {data ? `${data.range.start} → ${data.range.end}` : month}
            </div>
          </div>

          {loading ? (
            <div className="p-6 text-sm text-slate-300">Caricamento report…</div>
          ) : !data?.rows.length ? (
            <div className="p-6 text-sm text-slate-300">
              Nessun dato mensile utile da mostrare per questo mese.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead className="bg-white/5 text-left text-xs text-slate-300">
                  <tr>
                    <th className="px-4 py-3 font-medium">Persona</th>
                    <th className="px-4 py-3 font-medium">Reparto</th>
                    <th className="px-4 py-3 font-medium">Pianificati</th>
                    <th className="px-4 py-3 font-medium">Presenti</th>
                    <th className="px-4 py-3 font-medium">Assenze</th>
                    <th className="px-4 py-3 font-medium">Mancanti</th>
                    <th className="px-4 py-3 font-medium">Fuori piano</th>
                    <th className="px-4 py-3 font-medium">Dettaglio rapido</th>
                  </tr>
                </thead>
                <tbody>
                  {data.rows.map((row) => (
                    <tr key={row.staffId} className="border-t border-white/10 align-top">
                      <td className="px-4 py-3">
                        <div className="font-medium text-white">{row.fullName}</div>
                        <div className="mt-1 flex flex-wrap gap-2">
                          {row.isActive ? (
                            <span className={chipClass("ok")}>Attivo</span>
                          ) : (
                            <span className={chipClass("neutral")}>Non attivo</span>
                          )}
                          {row.conflictDays > 0 ? (
                            <span className={chipClass("crit")}>
                              {row.conflictDays} conflitti
                            </span>
                          ) : null}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-300">
                        {row.departmentName || "Senza reparto"}
                      </td>
                      <td className="px-4 py-3">{row.plannedDays}</td>
                      <td className="px-4 py-3">{row.presentDays}</td>
                      <td className="px-4 py-3">{row.absenceDays}</td>
                      <td className="px-4 py-3">
                        <span
                          className={
                            row.missingPresenceDays > 0
                              ? chipClass("warn")
                              : "text-white"
                          }
                        >
                          {row.missingPresenceDays}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={
                            row.extraPresenceDays > 0
                              ? chipClass("neutral")
                              : "text-white"
                          }
                        >
                          {row.extraPresenceDays}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-300">
                        <div>Mancanti: {formatDateList(row.missingPresenceDates)}</div>
                        <div className="mt-1">
                          Fuori piano: {formatDateList(row.extraPresenceDates)}
                        </div>
                        <div className="mt-1">Assenze: {formatDateList(row.absentDates)}</div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
