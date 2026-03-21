"use client";

import Link from "next/link";
import { AlertTriangle, CheckCircle2, Printer, ShieldCheck } from "lucide-react";
import type {
  HaccpDepartmentDailyManagerSummary,
  HaccpManagerOverview,
} from "../_lib/haccpManagerDailySummary";

type FinalCheckItem = {
  label: string;
  done: boolean;
};

type Props = {
  managerOverview: HaccpManagerOverview;
  departmentDailyManagerSummaries: HaccpDepartmentDailyManagerSummary[];
  finalCheckItems: FinalCheckItem[];
  completedFinalChecks: number;
  serviceStartHref: string;
  serviceEndHref: string;
};

function pillClasses(tone: "slate" | "amber" | "emerald" | "rose" | "sky" | "violet") {
  switch (tone) {
    case "amber":
      return "border-amber-400/20 bg-amber-500/15 text-amber-200";
    case "emerald":
      return "border-emerald-400/20 bg-emerald-500/15 text-emerald-200";
    case "rose":
      return "border-rose-400/20 bg-rose-500/15 text-rose-200";
    case "sky":
      return "border-sky-400/20 bg-sky-500/15 text-sky-200";
    case "violet":
      return "border-violet-400/20 bg-violet-500/15 text-violet-200";
    case "slate":
    default:
      return "border-white/10 bg-white/5 text-white/70";
  }
}

export default function HaccpManagerFinalOverviewCard({
  managerOverview,
  departmentDailyManagerSummaries,
  finalCheckItems,
  completedFinalChecks,
  serviceStartHref,
  serviceEndHref,
}: Props) {
  const handlePrintDaySummary = () => {
    if (typeof window !== "undefined") {
      window.print();
    }
  };
  return (
    <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-5 shadow-[0_20px_70px_rgba(0,0,0,0.25)] ring-1 ring-emerald-500/20 backdrop-blur print:border-slate-200 print:bg-white print:shadow-none">
      <div className="flex items-start gap-4">
        <div className="rounded-2xl bg-emerald-500/15 p-3 text-emerald-300 print:bg-slate-100 print:text-slate-700">
          <ShieldCheck className="h-5 w-5" />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-semibold text-white print:text-slate-950">
              Step 7 • Riepilogo finale manager
            </h2>
            <span
              className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${pillClasses(
                completedFinalChecks === finalCheckItems.length ? "emerald" : "amber",
              )}`}
            >
              {completedFinalChecks}/{finalCheckItems.length} check
            </span>
          </div>
          <p className="mt-1 text-sm text-white/60 print:text-slate-600">
            Il manager trova il lavoro già convogliato qui e fa solo il controllo finale rapido prima di chiudere e stampare.
          </p>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-emerald-400/20 bg-emerald-500/10 p-4 print:border-slate-200 print:bg-white">
          <div className="text-xs uppercase tracking-wide text-emerald-200 print:text-slate-500">
            Reparti pronti
          </div>
          <div className="mt-2 text-2xl font-semibold text-white print:text-slate-950">
            {managerOverview.okCount}
          </div>
        </div>

        <div className="rounded-2xl border border-amber-400/20 bg-amber-500/10 p-4 print:border-slate-200 print:bg-white">
          <div className="text-xs uppercase tracking-wide text-amber-200 print:text-slate-500">
            Reparti parziali
          </div>
          <div className="mt-2 text-2xl font-semibold text-white print:text-slate-950">
            {managerOverview.partialCount}
          </div>
        </div>

        <div className="rounded-2xl border border-rose-400/20 bg-rose-500/10 p-4 print:border-slate-200 print:bg-white">
          <div className="text-xs uppercase tracking-wide text-rose-200 print:text-slate-500">
            Criticità aperte
          </div>
          <div className="mt-2 text-2xl font-semibold text-white print:text-slate-950">
            {managerOverview.criticalCount}
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-white/5 p-4 print:border-slate-200 print:bg-white">
          <div className="text-xs uppercase tracking-wide text-white/45 print:text-slate-500">
            Nessun dato
          </div>
          <div className="mt-2 text-2xl font-semibold text-white print:text-slate-950">
            {managerOverview.missingCount}
          </div>
        </div>
      </div>

      <div className="mt-4 rounded-2xl border border-white/10 bg-black/20 p-4 print:border-slate-200 print:bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-sm font-semibold text-white print:text-slate-950">
              Esito manager del giorno
            </div>
            <div className="mt-1 text-sm text-white/60 print:text-slate-600">
              {managerOverview.canCloseDay
                ? "Il quadro del giorno è leggibile e può passare alla validazione finale."
                : "Ci sono ancora reparti mancanti o con criticità da verificare prima della chiusura."}
            </div>
          </div>

          <span
            className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${pillClasses(
              managerOverview.canCloseDay ? "emerald" : "amber",
            )}`}
          >
            {managerOverview.canCloseDay ? "Chiusura possibile" : "Chiusura da verificare"}
          </span>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-3">
        {finalCheckItems.map((item) => (
          <div
            key={item.label}
            className="flex items-center justify-between gap-4 rounded-2xl border border-white/10 bg-black/20 p-4 print:border-slate-200 print:bg-white"
          >
            <div className="flex items-center gap-3">
              {item.done ? (
                <CheckCircle2 className="h-5 w-5 text-emerald-300 print:text-emerald-700" />
              ) : (
                <AlertTriangle className="h-5 w-5 text-amber-300 print:text-amber-700" />
              )}
              <div className="text-sm font-medium text-white print:text-slate-950">
                {item.label}
              </div>
            </div>

            <span
              className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${pillClasses(
                item.done ? "emerald" : "amber",
              )}`}
            >
              {item.done ? "OK" : "Da verificare"}
            </span>
          </div>
        ))}
      </div>

      {departmentDailyManagerSummaries.some(
        (item) => item.managerStatus === "critical" || item.managerStatus === "missing",
      ) ? (
        <div className="mt-5 rounded-2xl border border-amber-400/20 bg-amber-500/10 p-4 text-sm text-amber-100 print:border-slate-300 print:bg-white print:text-slate-800">
          <div className="font-semibold">Reparti da guardare prima della stampa finale</div>
          <div className="mt-2 flex flex-wrap gap-2">
            {departmentDailyManagerSummaries
              .filter(
                (item) => item.managerStatus === "critical" || item.managerStatus === "missing",
              )
              .map((item) => (
                <span
                  key={item.departmentId}
                  className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${pillClasses(
                    item.managerStatus === "critical" ? "rose" : "slate",
                  )}`}
                >
                  {item.departmentName}
                </span>
              ))}
          </div>
        </div>
      ) : null}

      <div className="mt-5 flex flex-wrap items-center gap-3 print:hidden">
        <button
          type="button"
          onClick={handlePrintDaySummary}
          className="inline-flex items-center gap-2 rounded-2xl bg-emerald-500 px-4 py-3 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400"
        >
          <Printer className="h-4 w-4" />
          Stampa riepilogo del giorno
        </button>

        <Link
          href={serviceEndHref}
          className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm font-semibold text-white/85 transition hover:bg-white/10 hover:text-white"
        >
          Vai a Fine servizio
        </Link>

        <Link
          href={serviceStartHref}
          className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm font-semibold text-white/85 transition hover:bg-white/10 hover:text-white"
        >
          Vai a Inizio servizio
        </Link>
      </div>
    </section>
  );
}