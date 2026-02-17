"use client";

import { Users } from "lucide-react";

type StaffSummary = {
  rows?: Array<{
    role: string;
    alloc: number | string;
    rec: number | string;
  }>;
};

function asNumber(v: unknown, fallback: number): number {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : fallback;
}

export function StaffQuickPanel(props: {
  staffSummary: StaffSummary | null;
  glassClass: string;
}) {
  const { staffSummary, glassClass } = props;

  if (!staffSummary) return null;

  const rows = staffSummary.rows ?? [];

  return (
    <div className={`rounded-3xl p-5 ${glassClass}`}>
      <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
        <Users className="w-4 h-4 text-cyan-200" />
        Staff (oggi)
      </h3>

      <div className="mt-3 space-y-2">
        {rows.map((r, idx) => {
          const gap = asNumber(r.rec, 0) - asNumber(r.alloc, 0);
          const role = String(r.role || "").trim();
          const key = role ? role : `role-${idx}`;

          return (
            <div
              key={key}
              className="rounded-2xl border border-white/10 bg-white/[0.03] p-3 flex items-center justify-between"
            >
              <div className="text-sm text-slate-100 font-semibold capitalize">
                {role}
              </div>

              <div className="text-[11px] text-slate-300 tabular-nums">
                alloc {asNumber(r.alloc, 0)} · rec {asNumber(r.rec, 0)} ·{" "}
                <span
                  className={gap > 0 ? "text-amber-200" : "text-emerald-200"}
                >
                  {gap > 0 ? `+${gap}` : gap}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
