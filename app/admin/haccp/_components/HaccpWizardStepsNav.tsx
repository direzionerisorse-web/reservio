"use client";

import { useMemo, useState } from "react";

type HaccpWizardStepKey =
  | "day-status"
  | "temperatures"
  | "opening"
  | "closing"
  | "dispatch"
  | "responses"
  | "final-check";

type HaccpWizardStepResponsibility = "auto" | "manager";

type HaccpWizardStepIncompleteReason = {
  code:
    | "loading-page"
    | "no-assets"
    | "missing-temperatures"
    | "out-of-range-temperatures"
    | "opening-not-started"
    | "opening-in-progress"
    | "closing-not-started"
    | "closing-in-progress"
    | "no-dispatches"
    | "departments-not-ready"
    | "departments-critical"
    | "departments-missing"
    | "final-checks-incomplete";
  label: string;
};

type HaccpWizardStepItem = {
  key: HaccpWizardStepKey;
  href: string;
  title: string;
  subtitle: string;
  metric: string;
  completed: boolean;
  responsibility?: HaccpWizardStepResponsibility;
  incompleteSummary?: string | null;
  incompleteReasons?: HaccpWizardStepIncompleteReason[];
  focusTargetId?: string | null;
};

type HaccpWizardStepsNavProps = {
  wizardSteps: HaccpWizardStepItem[];
  activeStepKey: string;
  onStepChangeAction: (stepKey: HaccpWizardStepKey) => void;
};

type StepTone = "slate" | "amber" | "emerald" | "sky";
type StepResponsibilityTone = "sky" | "emerald";

function pillClasses(tone: "slate" | "amber" | "emerald" | "sky") {
  switch (tone) {
    case "amber":
      return "border-amber-400/25 bg-amber-500/15 text-amber-200";
    case "emerald":
      return "border-emerald-400/25 bg-emerald-500/15 text-emerald-200";
    case "sky":
      return "border-sky-400/25 bg-sky-500/15 text-sky-200";
    case "slate":
    default:
      return "border-white/10 bg-white/5 text-white/70";
  }
}

function getStepTone(stepKey: string): StepTone {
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

function getStepNumberLabel(stepKey: string) {
  switch (stepKey) {
    case "day-status":
      return "01";
    case "temperatures":
      return "02";
    case "opening":
      return "03";
    case "closing":
      return "04";
    case "dispatch":
      return "05";
    case "responses":
      return "06";
    case "final-check":
      return "07";
    default:
      return "00";
  }
}

function getStepResponsibility(
  step: HaccpWizardStepItem,
): { label: "Autocompilato" | "A cura del manager"; tone: StepResponsibilityTone } {
  if (step.responsibility === "auto") {
    return { label: "Autocompilato", tone: "sky" };
  }

  if (step.responsibility === "manager") {
    return { label: "A cura del manager", tone: "emerald" };
  }

  switch (step.key) {
    case "day-status":
    case "responses":
      return { label: "Autocompilato", tone: "sky" };
    case "temperatures":
    case "opening":
    case "closing":
    case "dispatch":
    case "final-check":
    default:
      return { label: "A cura del manager", tone: "emerald" };
  }
}

function getFallbackIncompleteStepMessage(stepKey: string, title: string) {
  switch (stepKey) {
    case "day-status":
      return `La fase "${title}" non è ancora completa. Controlla il quadro iniziale del giorno e verifica se ci sono elementi ancora da leggere o validare.`;
    case "temperatures":
      return `La fase "${title}" non è ancora completa. Ci sono temperature del giorno da registrare oppure valori da controllare.`;
    case "opening":
      return `La fase "${title}" non è ancora completa. Completa i controlli iniziali prima del servizio.`;
    case "closing":
      return `La fase "${title}" non è ancora completa. Manca ancora parte della chiusura operativa del turno.`;
    case "dispatch":
      return `La fase "${title}" non è ancora completa. Verifica gli invii ai reparti o crea il link operativo mancante.`;
    case "responses":
      return `La fase "${title}" non è ancora completa. Controlla le risposte dei reparti e cosa non è ancora rientrato nel quadro del giorno.`;
    case "final-check":
      return `La fase "${title}" non è ancora completa. Chiudi i punti residui prima della stampa finale.`;
    default:
      return `La fase "${title}" non è ancora completa. Apri lo step e completa i punti mancanti.`;
  }
}

function getStepButtonClasses(isActive: boolean, tone: StepTone, completed: boolean) {
  if (!isActive && !completed) {
    return "border-white/10 bg-[linear-gradient(180deg,rgba(255,255,255,0.03),rgba(255,255,255,0.02))] hover:border-amber-300/20 hover:bg-white/[0.05] hover:shadow-[0_12px_36px_rgba(0,0,0,0.22)]";
  }

  if (!isActive) {
    return "border-white/10 bg-[linear-gradient(180deg,rgba(255,255,255,0.03),rgba(255,255,255,0.02))] hover:border-white/15 hover:bg-white/[0.05] hover:shadow-[0_12px_36px_rgba(0,0,0,0.22)]";
  }

  switch (tone) {
    case "amber":
      return "border-amber-400/35 bg-[linear-gradient(180deg,rgba(251,191,36,0.16),rgba(251,191,36,0.07))] ring-1 ring-amber-300/35 shadow-[0_0_0_1px_rgba(251,191,36,0.12),0_18px_42px_rgba(245,158,11,0.16)]";
    case "emerald":
      return "border-emerald-400/35 bg-[linear-gradient(180deg,rgba(16,185,129,0.16),rgba(16,185,129,0.07))] ring-1 ring-emerald-300/35 shadow-[0_0_0_1px_rgba(16,185,129,0.12),0_18px_42px_rgba(16,185,129,0.16)]";
    case "sky":
      return "border-sky-400/35 bg-[linear-gradient(180deg,rgba(56,189,248,0.16),rgba(56,189,248,0.07))] ring-1 ring-sky-300/35 shadow-[0_0_0_1px_rgba(56,189,248,0.12),0_18px_42px_rgba(56,189,248,0.16)]";
    case "slate":
    default:
      return "border-white/15 bg-white/[0.06] ring-1 ring-white/10 shadow-[0_14px_34px_rgba(0,0,0,0.20)]";
  }
}

function getStepGlowClasses(isActive: boolean, tone: StepTone) {
  if (!isActive) {
    return "bg-transparent";
  }

  switch (tone) {
    case "amber":
      return "bg-[radial-gradient(circle_at_top,rgba(251,191,36,0.24),transparent_68%)]";
    case "emerald":
      return "bg-[radial-gradient(circle_at_top,rgba(16,185,129,0.24),transparent_68%)]";
    case "sky":
      return "bg-[radial-gradient(circle_at_top,rgba(56,189,248,0.24),transparent_68%)]";
    case "slate":
    default:
      return "bg-[radial-gradient(circle_at_top,rgba(255,255,255,0.10),transparent_68%)]";
  }
}

function getStepAccentBarClasses(tone: StepTone) {
  switch (tone) {
    case "amber":
      return "bg-[linear-gradient(90deg,rgba(251,191,36,0.95),rgba(245,158,11,0.75))]";
    case "emerald":
      return "bg-[linear-gradient(90deg,rgba(52,211,153,0.95),rgba(16,185,129,0.78))]";
    case "sky":
      return "bg-[linear-gradient(90deg,rgba(125,211,252,0.95),rgba(14,165,233,0.78))]";
    case "slate":
    default:
      return "bg-[linear-gradient(90deg,rgba(226,232,240,0.9),rgba(148,163,184,0.75))]";
  }
}

export default function HaccpWizardStepsNav({
  wizardSteps,
  activeStepKey,
  onStepChangeAction,
}: HaccpWizardStepsNavProps) {
  const [pendingStep, setPendingStep] = useState<HaccpWizardStepItem | null>(null);

  const activeIndex = wizardSteps.findIndex((step) => step.key === activeStepKey);
  const progressPercent =
    wizardSteps.length > 0 && activeIndex >= 0
      ? Math.max(8, Math.round(((activeIndex + 1) / wizardSteps.length) * 100))
      : 8;

  const pendingStepMessage = useMemo(() => {
    if (!pendingStep) return null;
    return (
      pendingStep.incompleteSummary ||
      getFallbackIncompleteStepMessage(pendingStep.key, pendingStep.title)
    );
  }, [pendingStep]);

  const handleStepClick = (step: HaccpWizardStepItem) => {
    if (!step.completed) {
      setPendingStep(step);
      return;
    }

    onStepChangeAction(step.key);
  };

  const handleOpenPendingStep = () => {
    if (!pendingStep) return;
    onStepChangeAction(pendingStep.key);
    setPendingStep(null);
  };

  const handleClosePendingStep = () => {
    setPendingStep(null);
  };

  return (
    <section className="print:hidden">
      <div className="rounded-[28px] border border-white/10 bg-white/[0.03] p-3 shadow-[0_20px_70px_rgba(0,0,0,0.25)] ring-1 ring-white/10 backdrop-blur-xl">
        <div className="mb-3 flex flex-col gap-3 border-b border-white/8 pb-3 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full border border-emerald-400/20 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-emerald-200">
                Percorso HACCP
              </span>
              <span className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] font-medium text-white/70">
                Una fase alla volta
              </span>
            </div>

            <div className="mt-2 text-sm font-semibold text-white">Quadro guidato del giorno</div>

            <div className="mt-1 text-xs text-white/45">
              Distingui subito cosa arriva già pronto e cosa richiede un’azione del manager.
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-black/20 px-3 py-2">
            <div className="text-[10px] uppercase tracking-[0.16em] text-white/40">
              Progresso percorso
            </div>
            <div className="mt-1 text-sm font-semibold text-white">
              {activeIndex >= 0 ? activeIndex + 1 : 1}/{wizardSteps.length || 1}
            </div>
          </div>
        </div>

        <div className="mb-4">
          <div className="h-2 overflow-hidden rounded-full border border-white/10 bg-black/20">
            <div
              className="h-full rounded-full bg-[linear-gradient(90deg,rgba(16,185,129,0.92),rgba(56,189,248,0.92))] shadow-[0_0_18px_rgba(56,189,248,0.22)] transition-all duration-500"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2 md:grid-cols-2 xl:grid-cols-4 2xl:grid-cols-7">
          {wizardSteps.map((step) => {
            const tone = getStepTone(step.key);
            const isActive = step.key === activeStepKey;
            const responsibility = getStepResponsibility(step);
            const isIncomplete = !step.completed;

            return (
              <button
                key={step.key}
                type="button"
                onClick={() => handleStepClick(step)}
                aria-pressed={isActive}
                className={`group relative overflow-hidden rounded-[22px] border p-3 text-left transition duration-200 ${getStepButtonClasses(
                  isActive,
                  tone,
                  step.completed,
                )}`}
              >
                <div
                  className={`pointer-events-none absolute inset-0 opacity-100 ${getStepGlowClasses(
                    isActive,
                    tone,
                  )}`}
                />

                {isIncomplete && !isActive ? (
                  <div className="pointer-events-none absolute right-2 top-2 rounded-full border border-amber-400/20 bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-amber-200">
                    Da completare
                  </div>
                ) : null}

                <div className="relative z-10">
                  <div className="mb-3 flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${pillClasses(
                          tone,
                        )}`}
                      >
                        {isActive ? "In corso" : step.completed ? "Pronta" : "Da fare"}
                      </span>

                      <span className="text-[10px] font-medium uppercase tracking-[0.14em] text-white/35">
                        Fase {getStepNumberLabel(step.key)}
                      </span>
                    </div>

                    <span className="text-[10px] text-white/45">{step.metric}</span>
                  </div>

                  <div className="mb-2 flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${pillClasses(
                        responsibility.tone,
                      )}`}
                    >
                      {responsibility.label}
                    </span>

                    {isIncomplete ? (
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${pillClasses(
                          "amber",
                        )}`}
                      >
                        Richiede verifica
                      </span>
                    ) : (
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${pillClasses(
                          "slate",
                        )}`}
                      >
                        Allineata
                      </span>
                    )}
                  </div>

                  <div className="min-h-[42px] text-sm font-semibold leading-5 text-white">
                    {step.title}
                  </div>

                  <div className="mt-1 min-h-[40px] line-clamp-2 text-[11px] leading-5 text-white/55">
                    {step.subtitle}
                  </div>

                  <div className="mt-3 flex items-center gap-2">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full border border-white/8 bg-black/20">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          isActive
                            ? `w-full ${getStepAccentBarClasses(tone)}`
                            : step.completed
                              ? "w-full bg-white/35"
                              : "w-1/3 bg-amber-300/45"
                        }`}
                      />
                    </div>

                    {isActive ? (
                      <span className="text-[10px] font-medium uppercase tracking-[0.14em] text-white/72">
                        Aperta
                      </span>
                    ) : isIncomplete ? (
                      <span className="text-[10px] font-medium uppercase tracking-[0.14em] text-amber-200/90">
                        Check
                      </span>
                    ) : null}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {pendingStep ? (
        <div className="fixed inset-0 z-[140] flex items-center justify-center bg-slate-950/72 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg overflow-hidden rounded-[28px] border border-white/10 bg-[linear-gradient(180deg,rgba(15,23,42,0.98),rgba(8,15,28,0.98))] shadow-[0_30px_120px_rgba(0,0,0,0.45)] ring-1 ring-white/10">
            <div className="border-b border-white/8 px-5 py-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full border border-amber-400/20 bg-amber-500/10 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-amber-200">
                  Fase da completare
                </span>

                <span
                  className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${pillClasses(
                    getStepResponsibility(pendingStep).tone,
                  )}`}
                >
                  {getStepResponsibility(pendingStep).label}
                </span>
              </div>

              <h3 className="mt-3 text-lg font-semibold text-white">{pendingStep.title}</h3>

              <p className="mt-2 text-sm leading-6 text-white/65">{pendingStepMessage}</p>
            </div>

            <div className="px-5 py-4">
              {pendingStep.incompleteReasons && pendingStep.incompleteReasons.length > 0 ? (
                <div className="rounded-[22px] border border-white/8 bg-black/20 p-4">
                  <div className="text-[10px] uppercase tracking-[0.16em] text-white/40">
                    Punti da verificare
                  </div>

                  <div className="mt-3 space-y-2">
                    {pendingStep.incompleteReasons.map((reason) => (
                      <div
                        key={reason.code}
                        className="rounded-2xl border border-white/8 bg-white/[0.03] px-3 py-2.5 text-sm text-white/78"
                      >
                        {reason.label}
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}

              <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={handleClosePendingStep}
                  className="inline-flex items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm font-medium text-white/80 transition hover:bg-white/[0.08] hover:text-white"
                >
                  Resta qui
                </button>

                <button
                  type="button"
                  onClick={handleOpenPendingStep}
                  className="inline-flex items-center justify-center rounded-2xl bg-amber-400 px-4 py-3 text-sm font-semibold text-slate-950 transition hover:bg-amber-300"
                >
                  Apri fase e completa
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}