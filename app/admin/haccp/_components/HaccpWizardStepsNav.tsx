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

export default function HaccpWizardStepsNav({
  wizardSteps,
}: HaccpWizardStepsNavProps) {
  return (
    <section className="grid grid-cols-1 gap-3 rounded-3xl border border-white/10 bg-white/[0.03] p-4 shadow-[0_20px_70px_rgba(0,0,0,0.25)] ring-1 ring-white/10 backdrop-blur print:hidden md:grid-cols-2 xl:grid-cols-4">
      {wizardSteps.map((step) => {
        const tone = getStepTone(step.key);

        return (
          <a
            key={step.key}
            href={step.href}
            className="rounded-2xl border border-white/10 bg-black/20 p-4 transition hover:bg-white/[0.06]"
          >
            <div className="flex items-center justify-between gap-3">
              <span
                className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${pillClasses(
                  tone,
                )}`}
              >
                {step.completed ? "Pronto" : "Da completare"}
              </span>
              <span className="text-[11px] text-white/45">{step.metric}</span>
            </div>

            <div className="mt-3 text-sm font-semibold text-white">{step.title}</div>
            <div className="mt-1 text-xs leading-5 text-white/55">{step.subtitle}</div>
          </a>
        );
      })}
    </section>
  );
}