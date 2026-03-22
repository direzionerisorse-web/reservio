"use client";

type Tone = "slate" | "amber" | "emerald" | "rose" | "sky";

function pillClasses(tone: Tone) {
  switch (tone) {
    case "amber":
      return "border-amber-400/25 bg-amber-500/15 text-amber-200";
    case "emerald":
      return "border-emerald-400/25 bg-emerald-500/15 text-emerald-200";
    case "rose":
      return "border-rose-400/25 bg-rose-500/15 text-rose-200";
    case "sky":
      return "border-sky-400/25 bg-sky-500/15 text-sky-200";
    case "slate":
    default:
      return "border-white/10 bg-white/5 text-white/70";
  }
}

type Props = {
  groupName: string;
  loggedCount: number;
  totalCount: number;
  missingCount: number;
  outOfRangeCount: number;
};

function getPriorityTone({
  missingCount,
  outOfRangeCount,
}: {
  missingCount: number;
  outOfRangeCount: number;
}): Tone {
  if (outOfRangeCount > 0) return "rose";
  if (missingCount > 0) return "amber";
  return "emerald";
}

function getPriorityLabel({
  missingCount,
  outOfRangeCount,
}: {
  missingCount: number;
  outOfRangeCount: number;
}) {
  if (outOfRangeCount > 0) return "Attenzione alta";
  if (missingCount > 0) return "Da completare";
  return "Reparto in ordine";
}

export default function HaccpTemperatureGroupSummary({
  groupName,
  loggedCount,
  totalCount,
  missingCount,
  outOfRangeCount,
}: Props) {
  const priorityTone = getPriorityTone({
    missingCount,
    outOfRangeCount,
  });

  return (
    <div className="rounded-[24px] border border-white/10 bg-[linear-gradient(180deg,rgba(255,255,255,0.035),rgba(255,255,255,0.02))] p-3 shadow-[0_14px_40px_rgba(0,0,0,0.18)] ring-1 ring-white/8 print:border-slate-200 print:bg-white print:shadow-none print:ring-0">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${pillClasses("sky")}`}
            >
              Reparto
            </span>

            <h3 className="text-sm font-semibold text-white print:text-slate-950">{groupName}</h3>

            <span
              className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${pillClasses(priorityTone)}`}
            >
              {getPriorityLabel({
                missingCount,
                outOfRangeCount,
              })}
            </span>
          </div>

          <p className="mt-2 text-xs leading-5 text-white/50 print:text-slate-600">
            Lettura rapida del reparto prima di entrare nei singoli asset.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:min-w-[420px]">
          <div className="rounded-2xl border border-white/10 bg-black/20 px-3 py-2.5 print:border-slate-200 print:bg-white">
            <div className="text-[10px] uppercase tracking-[0.16em] text-white/38 print:text-slate-500">
              Registrate
            </div>
            <div className="mt-1 text-sm font-semibold text-white print:text-slate-950">
              {loggedCount}/{totalCount}
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-black/20 px-3 py-2.5 print:border-slate-200 print:bg-white">
            <div className="text-[10px] uppercase tracking-[0.16em] text-white/38 print:text-slate-500">
              Asset
            </div>
            <div className="mt-1 text-sm font-semibold text-white print:text-slate-950">
              {totalCount}
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-black/20 px-3 py-2.5 print:border-slate-200 print:bg-white">
            <div className="flex items-start justify-between gap-2">
              <div className="text-[10px] uppercase tracking-[0.16em] text-white/38 print:text-slate-500">
                Mancanti
              </div>
              <span
                className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${pillClasses(
                  missingCount > 0 ? "amber" : "slate",
                )}`}
              >
                {missingCount}
              </span>
            </div>
            <div className="mt-1 text-sm font-semibold text-white print:text-slate-950">
              {missingCount}
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-black/20 px-3 py-2.5 print:border-slate-200 print:bg-white">
            <div className="flex items-start justify-between gap-2">
              <div className="text-[10px] uppercase tracking-[0.16em] text-white/38 print:text-slate-500">
                Fuori range
              </div>
              <span
                className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${pillClasses(
                  outOfRangeCount > 0 ? "rose" : "slate",
                )}`}
              >
                {outOfRangeCount}
              </span>
            </div>
            <div className="mt-1 text-sm font-semibold text-white print:text-slate-950">
              {outOfRangeCount}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}