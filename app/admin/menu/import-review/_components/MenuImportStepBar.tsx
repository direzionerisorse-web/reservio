"use client";

type MenuImportStep = {
  title: string;
  text: string;
  active: boolean;
  actionLabel?: string;
};

export function MenuImportStepBar({ steps }: { steps: MenuImportStep[] }) {
  return (
    <section className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4 print:hidden">
      {steps.map((step, index) => (
        <div
          key={step.title}
          className={[
            "rounded-2xl border p-4",
            step.active
              ? "border-emerald-400/22 bg-emerald-400/[0.07]"
              : "border-stone-800 bg-[#171714]",
          ].join(" ")}
        >
          <div className="flex items-center justify-between gap-3">
            <span
              className={[
                "inline-flex h-8 w-8 items-center justify-center rounded-full text-sm font-semibold",
                step.active ? "bg-emerald-400 text-emerald-950" : "bg-stone-800 text-stone-400",
              ].join(" ")}
            >
              {index + 1}
            </span>
            <span className="text-xs font-semibold uppercase tracking-[0.12em] text-stone-500">
              {step.active ? "In corso" : "Da fare"}
            </span>
          </div>
          <h2 className="mt-3 text-sm font-semibold text-stone-50">{step.title}</h2>
          <p className="mt-1 text-sm leading-5 text-stone-400">{step.text}</p>
          {step.actionLabel ? (
            <div className="mt-3 inline-flex rounded-full bg-emerald-300 px-3 py-1 text-xs font-bold text-emerald-950">
              {step.actionLabel}
            </div>
          ) : null}
        </div>
      ))}
    </section>
  );
}
