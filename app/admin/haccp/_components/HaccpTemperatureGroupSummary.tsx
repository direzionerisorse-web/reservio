"use client";

type Tone = "slate" | "amber" | "emerald" | "rose" | "sky";

function pillClasses(tone: Tone) {
  switch (tone) {
    case "amber":
      return "border-amber-400/20 bg-amber-500/15 text-amber-200";
    case "emerald":
      return "border-emerald-400/20 bg-emerald-500/15 text-emerald-200";
    case "rose":
      return "border-rose-400/20 bg-rose-500/15 text-rose-200";
    case "sky":
      return "border-sky-400/20 bg-sky-500/15 text-sky-200";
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

export default function HaccpTemperatureGroupSummary({
  groupName,
  loggedCount,
  totalCount,
  missingCount,
  outOfRangeCount,
}: Props) {
  return (
    <div className="flex flex-wrap items-center gap-2 px-1">
      <span
        className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${pillClasses("slate")}`}
      >
        {groupName}
      </span>

      <span
        className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${pillClasses("emerald")}`}
      >
        Registrati {loggedCount}/{totalCount}
      </span>

      <span
        className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${pillClasses(
          missingCount > 0 ? "amber" : "slate",
        )}`}
      >
        Mancanti {missingCount}
      </span>

      <span
        className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${pillClasses(
          outOfRangeCount > 0 ? "rose" : "slate",
        )}`}
      >
        Fuori range {outOfRangeCount}
      </span>
    </div>
  );
}