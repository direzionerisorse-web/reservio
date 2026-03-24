"use client";

import Link from "next/link";
import type { ComponentType, ReactNode } from "react";
import {
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import type { WizardStepDef } from "./serviceEndTypes";

export function ActionChip(props: {
  icon: ComponentType<{ className?: string }>;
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

export function TinyPill(props: { label: string }) {
  return (
    <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] text-white/70">
      {props.label}
    </span>
  );
}

export function WizardStepsNav<K extends string>(props: {
  steps: Array<WizardStepDef<K>>;
  activeStepKey: K;
  onChangeAction: (key: K) => void;
}) {
  return (
    <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-4 shadow-[0_20px_70px_rgba(0,0,0,0.25)] backdrop-blur">
      <div className="flex flex-col gap-3">
        <div>
          <div className="text-sm font-semibold text-white">
            Giro direttivo di chiusura
          </div>
          <div className="mt-1 text-sm text-white/60">
            Un passo alla volta. Qui chiudi il servizio, lasci ordine per domani
            e archivi il turno senza lasciare fili penzolanti.
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2 md:grid-cols-2 xl:grid-cols-3">
          {props.steps.map((step, index) => {
            const isActive = step.key === props.activeStepKey;
            return (
              <button
                key={step.key}
                type="button"
                onClick={() => props.onChangeAction(step.key)}
                className={`rounded-2xl border px-4 py-3 text-left transition ${
                  isActive
                    ? "border-violet-400/25 bg-violet-500/12 text-white shadow-[0_12px_30px_rgba(168,85,247,0.15)]"
                    : "border-white/10 bg-black/20 text-white/70 hover:bg-white/10 hover:text-white"
                }`}
              >
                <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/45">
                  Step {index + 1}
                </div>
                <div className="mt-1 text-sm font-semibold">{step.label}</div>
              </button>
            );
          })}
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
  return (
    <section className="rounded-3xl border border-white/10 bg-white/[0.04] p-5 shadow-[0_20px_70px_rgba(0,0,0,0.25)] backdrop-blur">
      <div className="text-[11px] font-semibold uppercase tracking-[0.22em] text-violet-200/80">
        {props.eyebrow}
      </div>
      <h2 className="mt-2 text-2xl font-semibold text-white">{props.title}</h2>
      <p className="mt-2 max-w-3xl text-sm leading-6 text-white/65">
        {props.subtitle}
      </p>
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
    <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-4 shadow-[0_20px_70px_rgba(0,0,0,0.25)] backdrop-blur">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="text-sm text-white/60">
          Passo attivo:{" "}
          <span className="font-semibold text-white">
            {props.steps[currentIndex]?.label ?? "Percorso"}
          </span>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => previousStep && props.onChangeAction(previousStep.key)}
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
            className="inline-flex items-center gap-2 rounded-2xl bg-violet-500 px-4 py-3 text-sm font-semibold text-slate-950 transition hover:bg-violet-400 disabled:cursor-not-allowed disabled:opacity-40"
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
  icon: ComponentType<{ className?: string }>;
  title: string;
  description: string;
  statusLabel?: string;
  statusTone?: "neutral" | "ok" | "warn" | "critical";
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
        <div className="rounded-2xl bg-violet-500/15 p-3 text-violet-300">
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
              className="inline-flex items-center gap-2 rounded-2xl bg-violet-500 px-4 py-3 text-sm font-semibold text-slate-950 transition hover:bg-violet-400"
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
        className="mt-1 h-4 w-4 rounded border-white/20 bg-slate-950 text-violet-500"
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
  tone?: "neutral" | "ok" | "warn" | "critical";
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