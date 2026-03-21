"use client";

import {
  type HaccpDepartmentDailyManagerSummary,
  formatHaccpManagerDateTime,
  getHaccpManagerStatusTone,
} from "../_lib/haccpManagerDailySummary";

type Props = {
  summaries: HaccpDepartmentDailyManagerSummary[];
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

export default function HaccpDepartmentManagerSummaryGrid({ summaries }: Props) {
  if (summaries.length === 0) {
    return (
      <div className="rounded-2xl border border-white/10 bg-black/20 p-4 text-sm text-white/70 print:border-slate-200 print:bg-white print:text-slate-700">
        Nessun reparto operativo attivo configurato.
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
      {summaries.map((summary) => {
        const tone = getHaccpManagerStatusTone(summary.managerStatus);

        return (
          <div
            key={summary.departmentId}
            className="rounded-2xl border border-white/10 bg-black/20 p-4 print:border-slate-200 print:bg-white"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="text-sm font-semibold text-white print:text-slate-950">
                  {summary.departmentName}
                </div>
                <div className="mt-1 text-xs text-white/45 print:text-slate-500">
                  Ultimo movimento: {formatHaccpManagerDateTime(summary.lastDispatchAt)}
                </div>
              </div>

              <span
                className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${pillClasses(tone)}`}
              >
                {summary.managerOutcomeLabel}
              </span>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-white/75 print:border-slate-200 print:bg-slate-50 print:text-slate-700">
                Invii:{" "}
                <span className="font-semibold text-white print:text-slate-950">
                  {summary.dispatchCount}
                </span>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-white/75 print:border-slate-200 print:bg-slate-50 print:text-slate-700">
                Compilati:{" "}
                <span className="font-semibold text-white print:text-slate-950">
                  {summary.submittedCount}
                </span>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-white/75 print:border-slate-200 print:bg-slate-50 print:text-slate-700">
                Temperature:{" "}
                <span className="font-semibold text-white print:text-slate-950">
                  {summary.temperatureLoggedCount}/{summary.temperatureTotalCount}
                </span>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-white/75 print:border-slate-200 print:bg-slate-50 print:text-slate-700">
                Criticità:{" "}
                <span className="font-semibold text-white print:text-slate-950">
                  {summary.openAlertCount + summary.openFollowupCount}
                </span>
              </div>
            </div>

            {summary.lastDispatcherName ? (
              <div className="mt-3 text-xs text-white/45 print:text-slate-500">
                Ultimo incaricato: {summary.lastDispatcherName}
              </div>
            ) : null}

            <div className="mt-3 space-y-1">
              {summary.managerOutcomeReason.slice(0, 4).map((reason) => (
                <div
                  key={reason}
                  className="text-xs leading-5 text-white/60 print:text-slate-600"
                >
                  • {reason}
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}