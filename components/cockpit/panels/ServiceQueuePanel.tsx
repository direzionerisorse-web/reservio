"use client";

import type { ReactNode } from "react";
import { Activity, AlertTriangle, Flame, Timer } from "lucide-react";

type ServiceQueueStyle = {
  border: string;
  bg: string;
  glow: string;
  badge: string;
  icon: ReactNode;
};

function asNumber(v: unknown, fallback: number): number {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : fallback;
}

// stessa soglia che hai in page.tsx (export così puoi riusarla senza duplicati)
export const SERVICE_QUEUE_THRESHOLDS = {
  warn: 10,
  danger: 20,
  critical: 30,
} as const;

function serviceQueueStyle(minutes: number): ServiceQueueStyle {
  if (minutes >= SERVICE_QUEUE_THRESHOLDS.critical) {
    return {
      border: "border-rose-400/50",
      bg: "bg-rose-950/15",
      glow: "shadow-[0_0_18px_rgba(244,63,94,0.18)]",
      badge: "border-rose-400/50 bg-rose-950/20 text-rose-100",
      icon: <AlertTriangle className="w-4 h-4 text-rose-200" />,
    };
  }

  if (minutes >= SERVICE_QUEUE_THRESHOLDS.danger) {
    return {
      border: "border-amber-300/45",
      bg: "bg-amber-950/12",
      glow: "shadow-[0_0_16px_rgba(251,191,36,0.14)]",
      badge: "border-amber-300/55 bg-amber-950/20 text-amber-100",
      icon: <Flame className="w-4 h-4 text-amber-200" />,
    };
  }

  if (minutes >= SERVICE_QUEUE_THRESHOLDS.warn) {
    return {
      border: "border-cyan-300/35",
      bg: "bg-cyan-950/10",
      glow: "shadow-[0_0_14px_rgba(34,211,238,0.12)]",
      badge: "border-cyan-300/45 bg-cyan-950/20 text-cyan-100",
      icon: <Timer className="w-4 h-4 text-cyan-200" />,
    };
  }

  return {
    border: "border-white/10",
    bg: "bg-white/[0.03]",
    glow: "",
    badge: "border-white/10 bg-white/[0.03] text-slate-200/80",
    icon: <Activity className="w-4 h-4 text-slate-300" />,
  };
}

type QueueItem = {
  key?: string | number;
  minutes?: unknown;
  title?: unknown;
  label?: unknown;
  table_label?: unknown;
  table_number?: unknown;
  table_id?: unknown;
  note?: unknown;
};

export function ServiceQueuePanel(props: {
  queueSorted: QueueItem[];
  glassClass: string;
}) {
  const { queueSorted, glassClass } = props;

  if (!queueSorted || queueSorted.length === 0) return null;

  return (
    <div className={`rounded-3xl p-5 ${glassClass}`}>
      <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
        <Activity className="w-4 h-4 text-cyan-200" />
        Piatti in attesa
      </h3>

      <div className="mt-3 space-y-2">
        {queueSorted.slice(0, 6).map((q, idx) => {
          const mins = asNumber(q.minutes, 0);
          const style = serviceQueueStyle(mins);

          const stableKey =
            q.key ??
            q.table_id ??
            q.table_label ??
            q.table_number ??
            q.title ??
            q.label ??
            idx;

          const title = String(
            q.title ||
              q.label ||
              q.table_label ||
              q.table_number ||
              q.table_id ||
              "Item",
          );

          return (
            <div
              key={String(stableKey)}
              className={`rounded-2xl border ${style.border} ${style.bg} ${style.glow} p-3`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {style.icon}
                  <span className="text-sm text-slate-100 font-semibold">
                    {title}
                  </span>
                </div>

                <span
                  className={`text-[11px] tabular-nums rounded-full border px-2 py-1 ${style.badge}`}
                >
                  {mins}m
                </span>
              </div>

              {q.note ? (
                <div className="mt-1 text-[11px] text-slate-300/80">
                  {String(q.note)}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}
