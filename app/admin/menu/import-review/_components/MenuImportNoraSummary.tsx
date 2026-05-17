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
    <section className="rounded-2xl border border-emerald-400/16 bg-emerald-400/[0.06] p-4 print:hidden">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="text-sm font-semibold text-emerald-50">Nora ha analizzato il file</div>
          <p className="mt-1 text-sm leading-6 text-emerald-100/80">
            Controlla prezzi, descrizioni e allergeni prima di salvare la carta.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <span className="rounded-full bg-emerald-200/12 px-3 py-1 text-xs font-semibold text-emerald-50 ring-1 ring-emerald-200/20">
            {totalItems} voci lette
          </span>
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
      </div>
    </section>
  );
}
