"use client";

type MenuImportNoraSummaryProps = {
  findings: string[];
  warnings: string[];
  totalItems: number;
};

export function MenuImportNoraSummary({
  findings,
  warnings,
  totalItems,
}: MenuImportNoraSummaryProps) {
  if (!findings.length && !warnings.length) return null;

  return (
    <details className="rounded-2xl border border-stone-800 bg-[#151512] p-4 print:hidden">
      <summary className="cursor-pointer text-sm font-semibold text-stone-100">
        Lettura del file e controlli suggeriti
      </summary>
      <p className="mt-2 text-sm leading-6 text-stone-400">
        Ho letto {totalItems} {totalItems === 1 ? "voce" : "voci"}. Usa queste note solo come promemoria:
        prezzi, descrizioni e allergeni restano da controllare prima di salvare o pubblicare.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {warnings.slice(0, 4).map((warning) => (
          <span
            key={warning}
            className="rounded-full bg-amber-200/12 px-3 py-1 text-xs font-semibold text-amber-50 ring-1 ring-amber-200/20"
          >
            {warning}
          </span>
        ))}
        {findings.slice(0, 3).map((finding) => (
          <span
            key={finding}
            className="rounded-full bg-stone-100/10 px-3 py-1 text-xs font-semibold text-stone-100 ring-1 ring-stone-600"
          >
            {finding}
          </span>
        ))}
      </div>
    </details>
  );
}
