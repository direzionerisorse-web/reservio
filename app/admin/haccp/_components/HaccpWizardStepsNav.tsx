type HaccpWizardStepItem = {
  key: string;
  href: string;
  title: string;
  subtitle: string;
  metric: string;
  completed: boolean;
};

type HaccpWizardStepsNavProps = {
  wizardSteps: HaccpWizardStepItem[];
  activeStepKey: string;
  onStepChangeAction: (stepKey: string, href: string) => void;
};

function pillClasses(tone: "slate" | "amber" | "emerald" | "sky") {
  switch (tone) {
    case "amber":
      return "border-amber-400/20 bg-amber-500/15 text-amber-200";
    case "emerald":
      return "border-emerald-400/20 bg-emerald-500/15 text-emerald-200";
    case "sky":
      return "border-sky-400/20 bg-sky-500/15 text-sky-200";
    case "slate":
    default:
      return "border-white/10 bg-white/5 text-white/70";
  }
}

function getStepTone(stepKey: string): "slate" | "amber" | "emerald" | "sky" {
  switch (stepKey) {
    case "day-status":
      return "emerald";
    case "temperatures":
      return "sky";
    case "opening":
      return "emerald";
    case "closing":
      return "amber";
    case "dispatch":
      return "sky";
    case "responses":
      return "sky";
    case "final-check":
      return "emerald";
    default:
      return "slate";
  }
}

function getStepButtonClasses(isActive: boolean, tone: "slate" | "amber" | "emerald" | "sky") {
  if (!isActive) {
    return "border-white/10 bg-black/20 hover:bg-white/[0.06]";
  }

  switch (tone) {
    case "amber":
      return "border-amber-400/30 bg-amber-500/10 ring-1 ring-amber-400/20";
    case "emerald":
      return "border-emerald-400/30 bg-emerald-500/10 ring-1 ring-emerald-400/20";
    case "sky":
      return "border-sky-400/30 bg-sky-500/10 ring-1 ring-sky-400/20";
    case "slate":
    default:
      return "border-white/15 bg-white/[0.06] ring-1 ring-white/10";
  }
}

export default function HaccpWizardStepsNav({
  wizardSteps,
  activeStepKey,
  onStepChangeAction,
}: HaccpWizardStepsNavProps) {
  return (
    <section className="print:hidden">
      <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-4 shadow-[0_20px_70px_rgba(0,0,0,0.25)] ring-1 ring-white/10 backdrop-blur">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="text-sm font-semibold text-white">Percorso HACCP del giorno</div>
          <div className="text-xs text-white/45">Apri subito il punto operativo giusto.</div>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4 2xl:grid-cols-7">
          {wizardSteps.map((step) => {
            const tone = getStepTone(step.key);
            const isActive = step.key === activeStepKey;

            return (
              <button
                key={step.key}
                type="button"
                onClick={() => onStepChangeAction(step.key, step.href)}
                aria-pressed={isActive}
                className={`rounded-2xl border p-3 text-left transition ${getStepButtonClasses(
                  isActive,
                  tone,
                )}`}
              >
                <div className="flex items-center justify-between gap-3">
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${pillClasses(
                      tone,
                    )}`}
                  >
                    {isActive ? "Attivo" : step.completed ? "Pronto" : "Da fare"}
                  </span>

                  <span className="text-[10px] text-white/45">{step.metric}</span>
                </div>

                <div className="mt-3 flex items-center gap-2">
                  <div
                    className={`h-2.5 w-2.5 rounded-full ${
                      isActive
                        ? "bg-cyan-300 shadow-[0_0_14px_rgba(103,232,249,0.55)]"
                        : step.completed
                          ? "bg-emerald-300"
                          : "bg-white/20"
                    }`}
                  />
                  <div className="text-sm font-semibold text-white">{step.title}</div>
                </div>

                <div className="mt-1 line-clamp-2 text-[11px] leading-5 text-white/55">
                  {step.subtitle}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}