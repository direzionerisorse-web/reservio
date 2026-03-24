"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Radar,
} from "lucide-react";
import type {
  ActionChipIcon,
  HaccpOpeningBridgeState,
  StartStepKey,
  StepPanelTone,
  WizardStepDef,
} from "./serviceStartTypes";

function getHaccpReadinessTone(
  state: HaccpOpeningBridgeState,
): "ok" | "warn" | "critical" | "neutral" {
  if (state.loading || state.error) return "neutral";
  if (state.outOfRangeAssetCount > 0) return "critical";
  if (state.openingChecklistStatus !== "completed") return "warn";
  if (state.missingAssetCount > 0) return "warn";
  return "ok";
}

function getHaccpReadinessLabel(state: HaccpOpeningBridgeState) {
  if (state.loading) return "In lettura";
  if (state.error) return "Verifica dati";
  if (state.outOfRangeAssetCount > 0) return "Blocco da verificare";
  if (state.openingChecklistStatus !== "completed") return "Da completare";
  if (state.missingAssetCount > 0) return "Controlli mancanti";
  return "Pronto";
}

function getStepRailLabel(label: string) {
  const normalized = label.trim().toLowerCase();

  if (normalized.includes("quadro")) return "Quadro";
  if (normalized.includes("squadra")) return "Squadra";
  if (normalized.includes("repart")) return "Reparti";
  if (normalized.includes("sala")) return "Sala";
  if (normalized.includes("strument")) return "Strumenti";
  if (normalized.includes("briefing")) return "Briefing";
  if (normalized.includes("haccp")) return "HACCP";
  if (normalized.includes("conferma")) return "Avvio";

  return label;
}

function getStepMicrocopy<K extends string>(
  stepKey: K,
  index: number,
  total: number,
) {
  const position = `Step ${index + 1} di ${total}`;

  switch (String(stepKey)) {
    case "overview":
      return `${position} · quadro iniziale`;
    case "staff":
      return `${position} · persone e copertura`;
    case "departments":
      return `${position} · reparti e mancanze`;
    case "dining":
      return `${position} · sala ed eventi`;
    case "tools":
      return `${position} · strumenti e supporti`;
    case "briefing":
      return `${position} · allineamento team`;
    case "haccp":
      return `${position} · verifica finale`;
    case "confirmation":
      return `${position} · chiusura avvio`;
    default:
      return position;
  }
}

function getStepState<K extends string>(
  steps: Array<WizardStepDef<K>>,
  activeStepKey: K,
  stepKey: K,
) {
  const activeIndex = steps.findIndex((step) => step.key === activeStepKey);
  const stepIndex = steps.findIndex((step) => step.key === stepKey);

  if (stepIndex === activeIndex) return "current";
  if (stepIndex >= 0 && activeIndex >= 0 && stepIndex < activeIndex) return "past";
  return "upcoming";
}

function getIntroEyebrowTone(eyebrow: string) {
  const text = eyebrow.toLowerCase();

  if (text.includes("haccp")) {
    return "border-amber-400/20 bg-amber-500/10 text-amber-100";
  }

  if (text.includes("conferma")) {
    return "border-emerald-400/20 bg-emerald-500/10 text-emerald-100";
  }

  if (text.includes("quadro")) {
    return "border-cyan-400/20 bg-cyan-500/10 text-cyan-100";
  }

  return "border-sky-400/20 bg-sky-500/10 text-sky-100";
}

export function ActionChip(props: {
  icon: ActionChipIcon;
  label: string;
  href?: string;
  onClickAction?: () => void;
}) {
  const Icon = props.icon;

  if (props.href) {
    return (
      <Link
        href={props.href}
        className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-medium text-white/80 transition hover:bg-white/10 hover:text-white"
      >
        <Icon className="h-4 w-4" />
        {props.label}
      </Link>
    );
  }

  return (
    <button
      type="button"
      onClick={props.onClickAction}
      className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-medium text-white/80 transition hover:bg-white/10 hover:text-white"
    >
      <Icon className="h-4 w-4" />
      {props.label}
    </button>
  );
}

export function WizardStepsNav<K extends string>(props: {
  steps: Array<WizardStepDef<K>>;
  activeStepKey: K;
  onChangeAction: (key: K) => void;
  title: string;
  description: string;
}) {
  const activeIndex = props.steps.findIndex(
    (step) => step.key === props.activeStepKey,
  );
  const totalSteps = props.steps.length;

  return (
    <section className="overflow-hidden rounded-[28px] border border-white/10 bg-[linear-gradient(180deg,rgba(255,255,255,0.06),rgba(255,255,255,0.02))] p-4 shadow-[0_20px_70px_rgba(0,0,0,0.28)] backdrop-blur md:p-5">
      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl">
            <div className="text-[11px] font-semibold uppercase tracking-[0.22em] text-cyan-100/75">
              Director Flow Rail
            </div>
            <div className="mt-2 text-base font-semibold text-white md:text-lg">
              {props.title}
            </div>
            <div className="mt-1 text-sm leading-6 text-white/60">
              {props.description}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:min-w-[320px] lg:grid-cols-3">
            <div className="rounded-2xl border border-white/10 bg-black/20 px-4 py-3">
              <div className="text-[11px] uppercase tracking-[0.18em] text-white/40">
                Percorso
              </div>
              <div className="mt-1 text-sm font-semibold text-white">
                Apertura servizio
              </div>
            </div>
            <div className="rounded-2xl border border-sky-400/20 bg-sky-500/10 px-4 py-3">
              <div className="text-[11px] uppercase tracking-[0.18em] text-sky-100/70">
                Fase attuale
              </div>
              <div className="mt-1 text-sm font-semibold text-white">
                {activeIndex >= 0 ? `Step ${activeIndex + 1} di ${totalSteps}` : "Percorso"}
              </div>
            </div>
            <div className="rounded-2xl border border-white/10 bg-black/20 px-4 py-3 col-span-2 sm:col-span-1">
              <div className="text-[11px] uppercase tracking-[0.18em] text-white/40">
                Focus
              </div>
              <div className="mt-1 text-sm font-semibold text-white">
                {props.steps[activeIndex]?.label ?? "Giro operativo"}
              </div>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto pb-1">
          <div className="flex min-w-max items-stretch gap-0">
            {props.steps.map((step, index) => {
              const state = getStepState(
                props.steps,
                props.activeStepKey,
                step.key,
              );
              const isCurrent = state === "current";
              const isPast = state === "past";

              const railLabel = getStepRailLabel(step.label);
              const microcopy = getStepMicrocopy(step.key, index, totalSteps);

              return (
                <div
                  key={step.key}
                  className="flex min-w-[180px] flex-1 items-center"
                >
                  <button
                    type="button"
                    onClick={() => props.onChangeAction(step.key)}
                    aria-current={isCurrent ? "step" : undefined}
                    className={`group relative w-full rounded-[24px] border px-4 py-4 text-left transition-all duration-200 ${
                      isCurrent
                        ? "border-sky-400/30 bg-[linear-gradient(180deg,rgba(14,165,233,0.18),rgba(59,130,246,0.08))] text-white shadow-[0_16px_40px_rgba(14,165,233,0.18)]"
                        : isPast
                          ? "border-emerald-400/18 bg-[linear-gradient(180deg,rgba(16,185,129,0.10),rgba(255,255,255,0.02))] text-white/88 hover:border-emerald-300/25 hover:bg-emerald-500/10"
                          : "border-white/10 bg-[linear-gradient(180deg,rgba(255,255,255,0.04),rgba(255,255,255,0.02))] text-white/72 hover:border-white/15 hover:bg-white/[0.06] hover:text-white"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div
                          className={`text-[11px] font-semibold uppercase tracking-[0.18em] ${
                            isCurrent
                              ? "text-sky-100/80"
                              : isPast
                                ? "text-emerald-100/70"
                                : "text-white/38"
                          }`}
                        >
                          {microcopy}
                        </div>
                        <div className="mt-2 text-[15px] font-semibold">
                          {railLabel}
                        </div>
                      </div>

                      <div
                        className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl border text-xs font-semibold ${
                          isCurrent
                            ? "border-sky-300/30 bg-sky-300/15 text-sky-50"
                            : isPast
                              ? "border-emerald-300/25 bg-emerald-300/12 text-emerald-50"
                              : "border-white/10 bg-white/5 text-white/55"
                        }`}
                      >
                        {isPast ? (
                          <CheckCircle2 className="h-4 w-4" />
                        ) : (
                          <span>{String(index + 1).padStart(2, "0")}</span>
                        )}
                      </div>
                    </div>
                  </button>

                  {index < props.steps.length - 1 ? (
                    <div className="mx-2 hidden h-[2px] w-10 shrink-0 rounded-full md:block">
                      <div
                        className={`h-full w-full rounded-full ${
                          isPast
                            ? "bg-gradient-to-r from-emerald-400/60 to-white/10"
                            : isCurrent
                              ? "bg-gradient-to-r from-sky-400/70 to-white/10"
                              : "bg-white/10"
                        }`}
                      />
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

export function WizardStepIntro(props: {
  eyebrow: string;
  title: string;
  subtitle: string;
}) {
  const eyebrowTone = getIntroEyebrowTone(props.eyebrow);

  return (
    <section className="rounded-[28px] border border-white/10 bg-[linear-gradient(180deg,rgba(255,255,255,0.06),rgba(255,255,255,0.025))] p-5 shadow-[0_20px_70px_rgba(0,0,0,0.25)] backdrop-blur md:p-6">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0 flex-1">
          <div
            className={`inline-flex rounded-full border px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.22em] ${eyebrowTone}`}
          >
            {props.eyebrow}
          </div>
          <h2 className="mt-4 max-w-4xl text-2xl font-semibold tracking-tight text-white md:text-[2rem]">
            {props.title}
          </h2>
          <p className="mt-3 max-w-3xl text-sm leading-6 text-white/65 md:text-[15px]">
            {props.subtitle}
          </p>
        </div>

        <div className="grid min-w-[240px] grid-cols-1 gap-3 sm:grid-cols-2 lg:w-[320px] lg:grid-cols-1">
          <div className="rounded-2xl border border-white/10 bg-black/20 px-4 py-3">
            <div className="text-[11px] uppercase tracking-[0.18em] text-white/40">
              Modalità
            </div>
            <div className="mt-1 text-sm font-semibold text-white">
              Giro direttivo guidato
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-black/20 px-4 py-3">
            <div className="text-[11px] uppercase tracking-[0.18em] text-white/40">
              Obiettivo
            </div>
            <div className="mt-1 text-sm font-semibold text-white">
              Decisione chiara prima dell&apos;avvio
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export function WizardStepFooter<K extends string>(props: {
  steps: Array<WizardStepDef<K>>;
  activeStepKey: K;
  onChangeAction: (key: K) => void;
}) {
  const currentIndex = props.steps.findIndex(
    (step) => step.key === props.activeStepKey,
  );
  const previousStep = currentIndex > 0 ? props.steps[currentIndex - 1] : null;
  const nextStep =
    currentIndex >= 0 && currentIndex < props.steps.length - 1
      ? props.steps[currentIndex + 1]
      : null;

  return (
    <section className="rounded-[28px] border border-white/10 bg-[linear-gradient(180deg,rgba(255,255,255,0.05),rgba(255,255,255,0.025))] p-4 shadow-[0_20px_70px_rgba(0,0,0,0.25)] backdrop-blur md:p-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
          <div className="rounded-2xl border border-white/10 bg-black/20 px-4 py-3">
            <div className="text-[11px] uppercase tracking-[0.18em] text-white/40">
              Posizione
            </div>
            <div className="mt-1 text-sm font-semibold text-white">
              {currentIndex >= 0
                ? `Step ${currentIndex + 1} di ${props.steps.length}`
                : "Percorso attivo"}
            </div>
          </div>

          <div className="rounded-2xl border border-sky-400/20 bg-sky-500/10 px-4 py-3">
            <div className="text-[11px] uppercase tracking-[0.18em] text-sky-100/70">
              Focus attuale
            </div>
            <div className="mt-1 text-sm font-semibold text-white">
              {props.steps[currentIndex]?.label ?? "Giro operativo"}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() =>
              previousStep && props.onChangeAction(previousStep.key)
            }
            disabled={!previousStep}
            className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm font-medium text-white/80 transition hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" />
            Step precedente
          </button>

          <button
            type="button"
            onClick={() => nextStep && props.onChangeAction(nextStep.key)}
            disabled={!nextStep}
            className="inline-flex items-center gap-2 rounded-2xl bg-sky-500 px-4 py-3 text-sm font-semibold text-slate-950 transition hover:bg-sky-400 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Step successivo
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </section>
  );
}

export function StepPanel(props: {
  icon: ActionChipIcon;
  title: string;
  description: string;
  statusLabel?: string;
  statusTone?: StepPanelTone;
  bullets: string[];
  primaryActionLabel?: string;
  primaryHref?: string;
  secondaryActionLabel?: string;
  secondaryHref?: string;
  children?: ReactNode;
}) {
  const Icon = props.icon;

  const statusClasses =
    props.statusTone === "ok"
      ? "border-emerald-400/20 bg-emerald-500/15 text-emerald-200"
      : props.statusTone === "warn"
        ? "border-amber-400/20 bg-amber-500/15 text-amber-200"
        : props.statusTone === "critical"
          ? "border-rose-400/20 bg-rose-500/15 text-rose-200"
          : "border-white/10 bg-white/5 text-white/70";

  return (
    <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-5 shadow-[0_20px_70px_rgba(0,0,0,0.25)] backdrop-blur">
      <div className="flex items-start gap-4">
        <div className="rounded-2xl bg-sky-500/15 p-3 text-sky-300">
          <Icon className="h-5 w-5" />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-semibold text-white">{props.title}</h3>
            {props.statusLabel ? (
              <span
                className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${statusClasses}`}
              >
                {props.statusLabel}
              </span>
            ) : null}
          </div>
          <p className="mt-1 text-sm leading-6 text-white/65">
            {props.description}
          </p>
        </div>
      </div>

      <div className="mt-4 space-y-2">
        {props.bullets.map((item) => (
          <div
            key={item}
            className="flex items-start gap-3 rounded-2xl border border-white/6 bg-black/20 px-3 py-2.5"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-white/45" />
            <span className="text-sm text-white/80">{item}</span>
          </div>
        ))}
      </div>

      {(props.primaryHref || props.secondaryHref) && (
        <div className="mt-4 flex flex-wrap gap-2">
          {props.primaryHref && props.primaryActionLabel ? (
            <Link
              href={props.primaryHref}
              className="inline-flex items-center gap-2 rounded-2xl bg-sky-500 px-4 py-3 text-sm font-semibold text-slate-950 transition hover:bg-sky-400"
            >
              {props.primaryActionLabel}
              <ArrowRight className="h-4 w-4" />
            </Link>
          ) : null}

          {props.secondaryHref && props.secondaryActionLabel ? (
            <Link
              href={props.secondaryHref}
              className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm font-medium text-white/80 transition hover:bg-white/10 hover:text-white"
            >
              {props.secondaryActionLabel}
              <ArrowRight className="h-4 w-4" />
            </Link>
          ) : null}
        </div>
      )}

      {props.children ? <div className="mt-4">{props.children}</div> : null}
    </section>
  );
}

export function StepChecklistToggle(props: {
  checked: boolean;
  onChangeAction: (next: boolean) => void;
  label: string;
  hint: string;
}) {
  return (
    <label className="flex items-start gap-3 rounded-2xl border border-white/10 bg-black/20 p-4">
      <input
        type="checkbox"
        checked={props.checked}
        onChange={(e) => props.onChangeAction(e.target.checked)}
        className="mt-1 h-4 w-4 rounded border-white/20 bg-slate-950 text-sky-500"
      />
      <div>
        <div className="text-sm font-semibold text-white">{props.label}</div>
        <div className="mt-1 text-xs leading-5 text-white/60">{props.hint}</div>
      </div>
    </label>
  );
}

export function OverviewCard(props: {
  title: string;
  value: string;
  hint: string;
  tone?: StepPanelTone;
}) {
  const toneClasses =
    props.tone === "ok"
      ? "border-emerald-400/20 bg-emerald-500/10"
      : props.tone === "warn"
        ? "border-amber-400/20 bg-amber-500/10"
        : props.tone === "critical"
          ? "border-rose-400/20 bg-rose-500/10"
          : "border-white/10 bg-black/20";

  return (
    <div className={`rounded-2xl border p-4 ${toneClasses}`}>
      <div className="text-xs uppercase tracking-wide text-white/45">
        {props.title}
      </div>
      <div className="mt-1 text-lg font-semibold text-white">{props.value}</div>
      <div className="mt-1 text-sm text-white/60">{props.hint}</div>
    </div>
  );
}

export function ServiceOpeningRadar(props: {
  departmentCount: number;
  departmentsLoading: boolean;
  departmentsError: string | null;
  haccpState: HaccpOpeningBridgeState;
}) {
  const haccpTone = getHaccpReadinessTone(props.haccpState);

  const haccpValue = props.haccpState.loading
    ? "In lettura"
    : props.haccpState.error
      ? "Verifica dati"
      : getHaccpReadinessLabel(props.haccpState);

  const repartiValue = props.departmentsLoading
    ? "Caricamento"
    : props.departmentCount > 0
      ? `${props.departmentCount} reparti`
      : "Da configurare";

  const repartiTone =
    props.departmentsError !== null
      ? "critical"
      : props.departmentsLoading
        ? "neutral"
        : props.departmentCount > 0
          ? "ok"
          : "warn";

  return (
    <section className="rounded-3xl border border-white/10 bg-white/[0.04] p-6 shadow-[0_20px_80px_rgba(0,0,0,0.35)]">
      <div className="flex items-start gap-4">
        <div className="rounded-2xl bg-cyan-500/15 p-3 text-cyan-300">
          <Radar className="h-5 w-5" />
        </div>

        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-semibold text-white">
            Quadro rapido del pre-servizio
          </h2>
          <p className="mt-1 text-sm text-white/60">
            Qui non devi lavorare tutto. Devi capire dove andare adesso, cosa
            manca e cosa va chiuso prima di aprire.
          </p>

          <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
            <OverviewCard
              title="Percorso"
              value="Giro direttivo"
              hint="Squadra, reparti, sala, strumenti, briefing e conferma finale."
            />
            <OverviewCard
              title="Reparti"
              value={repartiValue}
              hint="Base operativa per riordini, criticità e coordinamento."
              tone={repartiTone}
            />
            <OverviewCard
              title="HACCP"
              value={haccpValue}
              hint="Controllo presente, ma non più al centro del pre-servizio."
              tone={
                haccpTone === "ok"
                  ? "ok"
                  : haccpTone === "warn"
                    ? "warn"
                    : haccpTone === "critical"
                      ? "critical"
                      : "neutral"
              }
            />
            <OverviewCard
              title="Esito atteso"
              value="Locale pronto"
              hint="Ogni step deve portarti a una decisione chiara, non a una schermata piena."
              tone="ok"
            />
          </div>

          <div className="mt-5 rounded-2xl border border-white/10 bg-black/20 p-4 text-sm leading-6 text-white/70">
            Il percorso corretto è questo: controlli la{" "}
            <span className="font-semibold text-white">squadra</span>, fai il
            giro <span className="font-semibold text-white">reparti e merci</span>
            , verifichi{" "}
            <span className="font-semibold text-white">
              sala, prenotazioni ed eventi
            </span>
            , controlli gli{" "}
            <span className="font-semibold text-white">
              strumenti di servizio
            </span>
            , fai il <span className="font-semibold text-white">briefing</span>,
            poi chiudi con{" "}
            <span className="font-semibold text-white">conferma apertura</span>.
          </div>
        </div>
      </div>
    </section>
  );
}

export type CompletionItem = {
  key: Exclude<StartStepKey, "overview" | "confirmation">;
  label: string;
  done: boolean;
};