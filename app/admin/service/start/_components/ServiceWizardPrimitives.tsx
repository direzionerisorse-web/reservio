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
  if (normalized.includes("conferma")) return "Conferma";

  return label;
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
  const progressPercent =
    activeIndex >= 0 ? ((activeIndex + 1) / totalSteps) * 100 : 0;

  return (
    <section className="rounded-[28px] border border-white/10 bg-[linear-gradient(180deg,rgba(255,255,255,0.05),rgba(255,255,255,0.025))] p-5 shadow-[0_20px_70px_rgba(0,0,0,0.25)] backdrop-blur">
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl">
            <div className="text-[11px] font-semibold uppercase tracking-[0.22em] text-cyan-100/75">
              Percorso servizio
            </div>
            <div className="mt-2 text-xl font-semibold text-white">
              {props.title}
            </div>
            <div className="mt-1 text-sm leading-6 text-white/60">
              {props.description}
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-black/20 px-4 py-3">
            <div className="text-[11px] uppercase tracking-[0.18em] text-white/40">
              Avanzamento
            </div>
            <div className="mt-1 text-sm font-semibold text-white">
              {activeIndex >= 0
                ? `Step ${activeIndex + 1} di ${totalSteps}`
                : "Percorso"}
            </div>
          </div>
        </div>

        <div className="h-2 overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full bg-cyan-400 transition-all duration-300"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        <div className="overflow-x-auto pb-1">
          <div className="flex min-w-max gap-2">
            {props.steps.map((step) => {
              const isActive = step.key === props.activeStepKey;
              const railLabel = getStepRailLabel(step.label);

              return (
                <button
                  key={step.key}
                  type="button"
                  onClick={() => props.onChangeAction(step.key)}
                  aria-current={isActive ? "step" : undefined}
                  className={`rounded-2xl border px-4 py-3 text-sm font-medium transition ${
                    isActive
                      ? "border-cyan-400/30 bg-cyan-500/15 text-white shadow-[0_8px_24px_rgba(34,211,238,0.16)]"
                      : "border-white/10 bg-white/5 text-white/72 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  {railLabel}
                </button>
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
    <section className="rounded-[28px] border border-white/10 bg-[linear-gradient(180deg,rgba(255,255,255,0.05),rgba(255,255,255,0.025))] p-5 shadow-[0_20px_70px_rgba(0,0,0,0.25)] backdrop-blur">
      <div className="min-w-0">
        <div
          className={`inline-flex rounded-full border px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.22em] ${eyebrowTone}`}
        >
          {props.eyebrow}
        </div>
        <h2 className="mt-4 max-w-4xl text-2xl font-semibold tracking-tight text-white">
          {props.title}
        </h2>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-white/65">
          {props.subtitle}
        </p>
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
    <section className="rounded-[28px] border border-white/10 bg-[linear-gradient(180deg,rgba(255,255,255,0.05),rgba(255,255,255,0.025))] p-4 shadow-[0_20px_70px_rgba(0,0,0,0.25)] backdrop-blur">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="text-sm text-white/60">
          Passo attivo:{" "}
          <span className="font-semibold text-white">
            {props.steps[currentIndex]?.label ?? "Percorso"}
          </span>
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
            Indietro
          </button>

          <button
            type="button"
            onClick={() => nextStep && props.onChangeAction(nextStep.key)}
            disabled={!nextStep}
            className="inline-flex items-center gap-2 rounded-2xl bg-cyan-400 px-4 py-3 text-sm font-semibold text-slate-950 transition hover:bg-cyan-300 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Avanti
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
        <div className="rounded-2xl bg-cyan-500/15 p-3 text-cyan-300">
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
              className="inline-flex items-center gap-2 rounded-2xl bg-cyan-400 px-4 py-3 text-sm font-semibold text-slate-950 transition hover:bg-cyan-300"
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
        className="mt-1 h-4 w-4 rounded border-white/20 bg-slate-950 text-cyan-400"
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
    <section className="rounded-3xl border border-white/10 bg-white/[0.04] p-5 shadow-[0_20px_80px_rgba(0,0,0,0.32)]">
      <div className="flex items-start gap-4">
        <div className="rounded-2xl bg-cyan-500/15 p-3 text-cyan-300">
          <Radar className="h-5 w-5" />
        </div>

        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-semibold text-white">
            Quadro rapido del pre-servizio
          </h2>
          <p className="mt-1 text-sm text-white/60">
            Guarda lo stato del locale e poi passa subito al primo controllo.
          </p>

          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
            <OverviewCard
              title="Percorso"
              value="Giro direttivo"
              hint="Un controllo alla volta."
            />
            <OverviewCard
              title="Reparti"
              value={repartiValue}
              hint="Base operativa del servizio."
              tone={repartiTone}
            />
            <OverviewCard
              title="HACCP"
              value={haccpValue}
              hint="Stato iniziale del controllo."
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
              hint="Apri solo quando il quadro è chiaro."
              tone="ok"
            />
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