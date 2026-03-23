"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ComponentType,
} from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import { useRestaurantStore } from "@/lib/store";
import {
  Rocket,
  ClipboardCheck,
  Users2,
  UtensilsCrossed,
  ShieldCheck,
  CalendarClock,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Radar,
  Sparkles,
  Clock3,
  Layers3,
  ClipboardList,
  Package,
  MessageCircle,
  BookOpen,
  Save,
  Thermometer,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

type BlockCardProps = {
  icon: ComponentType<{ className?: string }>;
  title: string;
  subtitle: string;
  items: string[];
  tone?: "sky" | "amber" | "emerald" | "violet" | "rose" | "cyan";
  badgeLabel?: string;
};

type DepartmentRow = {
  id: string;
  name: string;
};

type ShiftRow = {
  id: string;
  restaurant_id: string;
  service_date: string;
  label: string | null;
};

type OpeningStatus = "regolare" | "con_anomalie";
type ChecklistRunStatus = "open" | "completed" | "cancelled";
type HaccpChecklistProgress = "missing" | "open" | "completed";

type HaccpChecklistRow = {
  id: string;
  restaurant_id: string | null;
  code: string;
  title: string;
  is_active: boolean;
};

type HaccpChecklistItemRow = {
  id: string;
  checklist_id: string;
  item_order: number;
  label: string;
  requires_note: boolean;
  is_critical: boolean;
};

type HaccpChecklistRunRow = {
  id: string;
  restaurant_id: string;
  checklist_id: string;
  run_date: string;
  status: ChecklistRunStatus;
  completed_at: string | null;
  completed_by: string | null;
};

type HaccpChecklistRunItemRow = {
  id: string;
  restaurant_id: string;
  run_id: string;
  item_id: string;
  ok: boolean | null;
  note: string | null;
};

type HaccpOpeningBridgeState = {
  assetCount: number;
  loggedAssetCount: number;
  missingAssetCount: number;
  outOfRangeAssetCount: number;
  correctiveActionCount: number;
  openingChecklistStatus: HaccpChecklistProgress;
  loading: boolean;
  error: string | null;
};

type HaccpReadinessTone = "ok" | "warn" | "critical" | "neutral";

type StartStepKey =
  | "overview"
  | "preparation"
  | "haccp"
  | "confirmation"
  | "assistant";

type WizardStepDef<K extends string> = {
  key: K;
  label: string;
  title: string;
  subtitle: string;
};

function getRomeISODate() {
  try {
    const s = new Date().toLocaleDateString("en-CA", {
      timeZone: "Europe/Rome",
    });
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  } catch {}
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function addDaysISO(dateISO: string, days: number) {
  const [year, month, day] = dateISO.split("-").map(Number);
  const dt = new Date(Date.UTC(year, (month ?? 1) - 1, day ?? 1));
  dt.setUTCDate(dt.getUTCDate() + days);
  const yyyy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

async function ensureShift(restaurantId: string, serviceDate: string): Promise<ShiftRow> {
  const payload = {
    restaurant_id: restaurantId,
    service_date: serviceDate,
    label: "Servizio",
  };

  const { data, error } = await supabase
    .from("service_shifts")
    .upsert(payload, { onConflict: "restaurant_id,service_date" })
    .select("id,restaurant_id,service_date,label")
    .single();

  if (error) throw error;

  if (
    !data ||
    typeof data.id !== "string" ||
    typeof data.restaurant_id !== "string" ||
    typeof data.service_date !== "string"
  ) {
    throw new Error("Shift del giorno non valido.");
  }

  return {
    id: data.id,
    restaurant_id: data.restaurant_id,
    service_date: data.service_date,
    label: typeof data.label === "string" ? data.label : null,
  };
}

function toneClasses(tone: BlockCardProps["tone"] = "sky") {
  switch (tone) {
    case "amber":
      return {
        ring: "ring-amber-500/20",
        iconWrap: "bg-amber-500/15 text-amber-300",
        badge: "bg-amber-500/15 text-amber-200 border-amber-400/20",
      };
    case "emerald":
      return {
        ring: "ring-emerald-500/20",
        iconWrap: "bg-emerald-500/15 text-emerald-300",
        badge: "bg-emerald-500/15 text-emerald-200 border-emerald-400/20",
      };
    case "violet":
      return {
        ring: "ring-violet-500/20",
        iconWrap: "bg-violet-500/15 text-violet-300",
        badge: "bg-violet-500/15 text-violet-200 border-violet-400/20",
      };
    case "rose":
      return {
        ring: "ring-rose-500/20",
        iconWrap: "bg-rose-500/15 text-rose-300",
        badge: "bg-rose-500/15 text-rose-200 border-rose-400/20",
      };
    case "cyan":
      return {
        ring: "ring-cyan-500/20",
        iconWrap: "bg-cyan-500/15 text-cyan-300",
        badge: "bg-cyan-500/15 text-cyan-200 border-cyan-400/20",
      };
    case "sky":
    default:
      return {
        ring: "ring-sky-500/20",
        iconWrap: "bg-sky-500/15 text-sky-300",
        badge: "bg-sky-500/15 text-sky-200 border-sky-400/20",
      };
  }
}

function checklistStatusUi(status: HaccpChecklistProgress) {
  switch (status) {
    case "completed":
      return {
        label: "Checklist del giorno",
        value: "Completata",
        tone: "border-emerald-400/20 bg-emerald-500/15 text-emerald-200",
      };
    case "open":
      return {
        label: "Checklist del giorno",
        value: "In corso",
        tone: "border-amber-400/20 bg-amber-500/15 text-amber-200",
      };
    case "missing":
    default:
      return {
        label: "Checklist del giorno",
        value: "Non avviata",
        tone: "border-white/10 bg-white/5 text-white/70",
      };
  }
}

function getHaccpReadinessTone(state: HaccpOpeningBridgeState): HaccpReadinessTone {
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

function getHaccpReadinessClasses(tone: HaccpReadinessTone) {
  switch (tone) {
    case "ok":
      return "border-emerald-400/20 bg-emerald-500/15 text-emerald-200";
    case "warn":
      return "border-amber-400/20 bg-amber-500/15 text-amber-200";
    case "critical":
      return "border-rose-400/20 bg-rose-500/15 text-rose-200";
    case "neutral":
    default:
      return "border-white/10 bg-white/5 text-white/70";
  }
}

function BlockCard({
  icon: Icon,
  title,
  subtitle,
  items,
  tone = "sky",
  badgeLabel = "Blocco operativo",
}: BlockCardProps) {
  const c = toneClasses(tone);

  return (
    <section
      className={`rounded-3xl border border-white/10 bg-white/[0.03] p-5 shadow-[0_20px_70px_rgba(0,0,0,0.25)] ring-1 ${c.ring} backdrop-blur`}
    >
      <div className="flex items-start gap-4">
        <div className={`rounded-2xl p-3 ${c.iconWrap}`}>
          <Icon className="h-5 w-5" />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-semibold text-white">{title}</h2>
            <span className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${c.badge}`}>
              {badgeLabel}
            </span>
          </div>
          <p className="mt-1 text-sm text-white/60">{subtitle}</p>
        </div>
      </div>

      <div className="mt-4 space-y-2">
        {items.map((item) => (
          <div
            key={item}
            className="flex items-start gap-3 rounded-2xl border border-white/6 bg-black/20 px-3 py-2.5"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-white/45" />
            <span className="text-sm text-white/80">{item}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

function ActionChip(props: {
  icon: ComponentType<{ className?: string }>;
  label: string;
  href?: string;
  onClick?: () => void;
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
      onClick={props.onClick}
      className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-medium text-white/80 transition hover:bg-white/10 hover:text-white"
    >
      <Icon className="h-4 w-4" />
      {props.label}
    </button>
  );
}

function WizardStepsNav<K extends string>(props: {
  steps: Array<WizardStepDef<K>>;
  activeStepKey: K;
  onChange: (key: K) => void;
}) {
  return (
    <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-4 shadow-[0_20px_70px_rgba(0,0,0,0.25)] backdrop-blur">
      <div className="flex flex-col gap-3">
        <div>
          <div className="text-sm font-semibold text-white">Percorso operativo</div>
          <div className="mt-1 text-sm text-white/60">
            Un passo alla volta. Qui vedi solo ciò che conta adesso.
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2 lg:grid-cols-5">
          {props.steps.map((step, index) => {
            const isActive = step.key === props.activeStepKey;
            return (
              <button
                key={step.key}
                type="button"
                onClick={() => props.onChange(step.key)}
                className={`rounded-2xl border px-4 py-3 text-left transition ${
                  isActive
                    ? "border-sky-400/25 bg-sky-500/12 text-white shadow-[0_12px_30px_rgba(14,165,233,0.15)]"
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

function WizardStepIntro(props: {
  eyebrow: string;
  title: string;
  subtitle: string;
}) {
  return (
    <section className="rounded-3xl border border-white/10 bg-white/[0.04] p-5 shadow-[0_20px_70px_rgba(0,0,0,0.25)] backdrop-blur">
      <div className="text-[11px] font-semibold uppercase tracking-[0.22em] text-sky-200/80">
        {props.eyebrow}
      </div>
      <h2 className="mt-2 text-2xl font-semibold text-white">{props.title}</h2>
      <p className="mt-2 max-w-3xl text-sm leading-6 text-white/65">{props.subtitle}</p>
    </section>
  );
}

function WizardStepFooter<K extends string>(props: {
  steps: Array<WizardStepDef<K>>;
  activeStepKey: K;
  onChange: (key: K) => void;
}) {
  const currentIndex = props.steps.findIndex((step) => step.key === props.activeStepKey);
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
            onClick={() => previousStep && props.onChange(previousStep.key)}
            disabled={!previousStep}
            className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm font-medium text-white/80 transition hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" />
            Step precedente
          </button>

          <button
            type="button"
            onClick={() => nextStep && props.onChange(nextStep.key)}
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

function ServiceRadar(props: {
  departmentCount: number;
  departmentsLoading: boolean;
  departmentsError: string | null;
  haccpLoading: boolean;
  haccpError: string | null;
  haccpAssetCount: number;
  haccpLoggedAssetCount: number;
  haccpMissingAssetCount: number;
  haccpOutOfRangeAssetCount: number;
  haccpCorrectiveActionCount: number;
  haccpOpeningChecklistStatus: HaccpChecklistProgress;
}) {
  const departmentStatus = props.departmentsLoading
    ? "Caricamento"
    : props.departmentCount > 0
      ? `${props.departmentCount} reparti`
      : "Nessun reparto";

  const haccpStatus = props.haccpLoading
    ? "In aggiornamento"
    : props.haccpError
      ? "Verifica dati"
      : props.haccpOpeningChecklistStatus === "completed" &&
          props.haccpMissingAssetCount === 0 &&
          props.haccpOutOfRangeAssetCount === 0
        ? "Pronto"
        : props.haccpOutOfRangeAssetCount > 0
          ? "Blocco da verificare"
          : props.haccpOpeningChecklistStatus !== "completed"
            ? "Checklist da chiudere"
            : "Controlli mancanti";

  const radarState =
    props.departmentsError || props.haccpError
      ? "Verifica dati"
      : props.departmentsLoading || props.haccpLoading
        ? "In aggiornamento"
        : "Pronta";

  const suggestion = props.departmentsError
    ? "Controlla il caricamento dei reparti prima di usare questa pagina come base operativa."
    : props.haccpError
      ? "Il collegamento HACCP è presente ma i dati del giorno non sono leggibili. Apri il centro HACCP e verifica situazione e checklist."
      : props.haccpOutOfRangeAssetCount > 0
        ? "Hai almeno un asset fuori range. Prima di partire verifica causa, stabilità e nota correttiva."
        : props.haccpOpeningChecklistStatus !== "completed"
          ? "La checklist apertura non è ancora chiusa. Completa i controlli prima di considerare il locale davvero pronto."
          : props.haccpAssetCount > 0 && props.haccpMissingAssetCount > 0
            ? "Mancano ancora alcune temperature del giorno. Chiudi i buchi prima dell’apertura."
            : props.departmentCount > 0
              ? "Fai ultimo controllo su tavoli, briefing squadra, HACCP del giorno e reparti configurati prima di partire."
              : "Configura almeno un reparto operativo per collegare bene riordini, briefing e flusso ordini.";

  return (
    <section className="rounded-3xl border border-white/10 bg-white/[0.04] p-6 shadow-[0_20px_80px_rgba(0,0,0,0.35)]">
      <div className="flex items-start gap-4">
        <div className="rounded-2xl bg-cyan-500/15 p-3 text-cyan-300">
          <Radar className="h-5 w-5" />
        </div>

        <div className="flex-1">
          <h2 className="text-lg font-semibold text-white">Radar apertura</h2>
          <p className="text-sm text-white/60">
            Lettura rapida di ciò che è pronto e di ciò che va chiuso prima del servizio.
          </p>

          <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-5">
            <div className="rounded-xl border border-white/10 bg-black/20 p-3">
              <div className="text-xs text-white/50">Pagina</div>
              <div className="text-lg font-semibold text-white">Pronta</div>
            </div>

            <div className="rounded-xl border border-white/10 bg-black/20 p-3">
              <div className="text-xs text-white/50">Reparti</div>
              <div className="text-lg font-semibold text-white">{departmentStatus}</div>
            </div>

            <div className="rounded-xl border border-white/10 bg-black/20 p-3">
              <div className="text-xs text-white/50">Assistente</div>
              <div className="text-lg font-semibold text-emerald-300">Disponibile</div>
            </div>

            <div className="rounded-xl border border-white/10 bg-black/20 p-3">
              <div className="text-xs text-white/50">HACCP</div>
              <div className="text-lg font-semibold text-emerald-300">{haccpStatus}</div>
            </div>

            <div className="rounded-xl border border-white/10 bg-black/20 p-3">
              <div className="text-xs text-white/50">Stato</div>
              <div className="text-lg font-semibold text-sky-300">{radarState}</div>
            </div>
          </div>

          <div className="mt-4 rounded-2xl border border-white/10 bg-black/20 p-4 text-sm leading-6 text-white/70">
            {suggestion}
          </div>

          <div className="mt-3 text-xs text-white/45">
            Qui leggi solo stato vero del turno: checklist apertura, copertura temperature e situazioni fuori range.
          </div>
        </div>
      </div>
    </section>
  );
}

function ServiceTimelineAI() {
  const steps = [
    {
      icon: Clock3,
      title: "Pre-servizio",
      text: "Preparazione locale, controlli rapidi, briefing e stato iniziale.",
      tone: "sky",
    },
    {
      icon: Rocket,
      title: "Apertura",
      text: "Locale pronto, tavoli assegnati, HACCP verificato, squadra allineata.",
      tone: "cyan",
    },
    {
      icon: ClipboardList,
      title: "Durante il servizio",
      text: "Cockpit, assistente, director, eventi e criticità lavorano insieme.",
      tone: "amber",
    },
    {
      icon: Package,
      title: "Chiusura e domani",
      text: "Debrief, service orders, riordino reparti e passaggio di consegne.",
      tone: "violet",
    },
  ] as const;

  const toneMap = {
    sky: "bg-sky-500/15 text-sky-300 border-sky-400/20",
    cyan: "bg-cyan-500/15 text-cyan-300 border-cyan-400/20",
    amber: "bg-amber-500/15 text-amber-300 border-amber-400/20",
    violet: "bg-violet-500/15 text-violet-300 border-violet-400/20",
  } as const;

  return (
    <section className="rounded-3xl border border-white/10 bg-white/[0.04] p-6 shadow-[0_20px_80px_rgba(0,0,0,0.35)]">
      <div className="flex items-start gap-4">
        <div className="rounded-2xl bg-violet-500/15 p-3 text-violet-300">
          <Sparkles className="h-5 w-5" />
        </div>

        <div className="flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-semibold text-white">Timeline operativa</h2>
            <span className="rounded-full border border-violet-400/20 bg-violet-500/15 px-2.5 py-1 text-[11px] font-medium text-violet-200">
              Flusso pronto
            </span>
          </div>

          <p className="mt-1 text-sm text-white/60">
            Una lettura semplice del servizio: dove sei, cosa devi chiudere adesso e cosa devi lasciare pronto dopo.
          </p>

          <div className="mt-5 grid grid-cols-1 gap-4 xl:grid-cols-4">
            {steps.map((step) => {
              const Icon = step.icon;
              return (
                <div
                  key={step.title}
                  className="rounded-2xl border border-white/10 bg-black/20 p-4"
                >
                  <div className={`inline-flex rounded-2xl border p-3 ${toneMap[step.tone]}`}>
                    <Icon className="h-5 w-5" />
                  </div>

                  <div className="mt-3 text-sm font-semibold text-white">{step.title}</div>
                  <div className="mt-1 text-sm leading-6 text-white/65">{step.text}</div>
                </div>
              );
            })}
          </div>

          <div className="mt-5 rounded-2xl border border-white/10 bg-black/20 p-4">
            <div className="text-sm font-semibold text-white">Perché è utile davvero</div>
            <div className="mt-2 text-sm leading-6 text-white/70">
              L&apos;assistente aiuta chi lavora nella pagina, il Director legge il flusso completo,
              la memoria tiene traccia dei turni e il locale smette di sembrare una somma di schermate scollegate.
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function UnifiedOrdersHub(props: {
  departmentNames: string[];
  departmentsLoading: boolean;
}) {
  const visibleNames = props.departmentNames.slice(0, 4);

  const introText = props.departmentsLoading
    ? "Ogni reparto inserisce il proprio ordine, ma la direzione vede tutto in una sola pagina unica pronta per stampa, condivisione e controllo."
    : props.departmentNames.length > 0
      ? `Ogni reparto inserisce il proprio ordine, e la direzione vede in una sola pagina unica i reparti reali configurati: ${props.departmentNames.join(", ")}.`
      : "Ogni reparto inserisce il proprio ordine, ma la direzione vede tutto in una sola pagina unica pronta per stampa, condivisione e controllo.";

  const entryText = props.departmentsLoading
    ? "I reparti configurati compilano il loro blocco rapido senza dover vedere tutto il resto."
    : props.departmentNames.length > 0
      ? `${props.departmentNames.join(", ")} compilano il loro blocco rapido senza dover vedere tutto il resto.`
      : "I reparti configurati compilano il loro blocco rapido senza dover vedere tutto il resto.";

  return (
    <section className="rounded-3xl border border-white/10 bg-white/[0.04] p-6 shadow-[0_20px_80px_rgba(0,0,0,0.35)]">
      <div className="flex items-start gap-4">
        <div className="rounded-2xl bg-emerald-500/15 p-3 text-emerald-300">
          <Layers3 className="h-5 w-5" />
        </div>

        <div className="flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-semibold text-white">Foglio unico ordini reparti</h2>
            <span className="rounded-full border border-emerald-400/20 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-medium text-emerald-200">
              Input distribuito, controllo centrale
            </span>
          </div>

          <p className="mt-1 text-sm text-white/60">{introText}</p>

          {visibleNames.length > 0 ? (
            <div className="mt-4 flex flex-wrap gap-2">
              {visibleNames.map((name) => (
                <span
                  key={name}
                  className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-white/75"
                >
                  {name}
                </span>
              ))}
            </div>
          ) : null}

          <div className="mt-5 grid grid-cols-1 gap-4 xl:grid-cols-3">
            <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
              <div className="text-sm font-semibold text-white">Come entra</div>
              <div className="mt-2 text-sm leading-6 text-white/70">{entryText}</div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
              <div className="text-sm font-semibold text-white">Come converge</div>
              <div className="mt-2 text-sm leading-6 text-white/70">
                Tutti gli inserimenti confluiscono in una pagina centrale unica, filtrabile per reparto, urgenza o tipo ordine.
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
              <div className="text-sm font-semibold text-white">Come esce</div>
              <div className="mt-2 text-sm leading-6 text-white/70">
                Stampa A4, WhatsApp, Telegram, vista magazzino e passaggio ordinato per chi fa gli acquisti.
              </div>
            </div>
          </div>

          <div className="mt-4 rounded-2xl border border-white/10 bg-black/20 p-4 text-sm leading-6 text-white/70">
            La formula giusta è questa:{" "}
            <span className="font-semibold text-white">input per reparto</span>,
            <span className="font-semibold text-white"> foglio unico centrale</span>,
            <span className="font-semibold text-white"> output stampabile e condivisibile</span>.
            Così non si perdono pezzi, non si creano doppioni e il magazzino lavora con un solo foglio pulito.
          </div>
        </div>
      </div>
    </section>
  );
}

export default function ServiceStartPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { restaurantId } = useRestaurantStore();

  const [departments, setDepartments] = useState<DepartmentRow[]>([]);
  const [departmentsLoading, setDepartmentsLoading] = useState(true);
  const [departmentsError, setDepartmentsError] = useState<string | null>(null);

  const [openingStatus, setOpeningStatus] = useState<OpeningStatus>("regolare");
  const [openingNote, setOpeningNote] = useState("");
  const [briefingNote, setBriefingNote] = useState("");
  const [haccpOverrideEnabled, setHaccpOverrideEnabled] = useState(false);
  const [haccpOverrideNote, setHaccpOverrideNote] = useState("");
  const [savingOpening, setSavingOpening] = useState(false);
  const [openingSaveError, setOpeningSaveError] = useState<string | null>(null);
  const [openingSaveSuccess, setOpeningSaveSuccess] = useState<string | null>(null);

  const [haccpOpeningBridge, setHaccpOpeningBridge] = useState<HaccpOpeningBridgeState>({
    assetCount: 0,
    loggedAssetCount: 0,
    missingAssetCount: 0,
    outOfRangeAssetCount: 0,
    correctiveActionCount: 0,
    openingChecklistStatus: "missing",
    loading: true,
    error: null,
  });

  const serviceDate = useMemo(() => getRomeISODate(), []);
  const haccpHubHref = useMemo(
    () => `/admin/haccp?date=${encodeURIComponent(serviceDate)}`,
    [serviceDate],
  );

  const startSteps = useMemo<Array<WizardStepDef<StartStepKey>>>(
    () => [
      {
        key: "overview",
        label: "Panoramica",
        title: "Leggi il turno prima di partire",
        subtitle:
          "Qui il direttore vede in pochi secondi lo stato generale dell’apertura, i reparti configurati e il filo operativo della giornata.",
      },
      {
        key: "preparation",
        label: "Preparazione",
        title: "Chiudi la preparazione del locale",
        subtitle:
          "In questo passaggio controlli sala, prenotazioni, attrezzature e briefing rapido prima dell’accoglienza clienti.",
      },
      {
        key: "haccp",
        label: "HACCP",
        title: "Verifica se il locale può partire davvero",
        subtitle:
          "Qui leggi checklist apertura, temperature del giorno e criticità da sistemare prima di considerare il turno pronto.",
      },
      {
        key: "confirmation",
        label: "Conferma",
        title: "Conferma ufficiale di inizio servizio",
        subtitle:
          "In questo punto salvi davvero lo stato del turno, il briefing e l’eventuale presa in carico responsabile.",
      },
      {
        key: "assistant",
        label: "Assistente",
        title: "Supporto rapido prima dell’apertura",
        subtitle:
          "Ultimo passaggio utile per rileggere procedure, preparare il briefing e farti guidare sui controlli rapidi.",
      },
    ],
    [],
  );

  const stepFromQuery = searchParams.get("step");
  const activeStepKey = useMemo<StartStepKey>(() => {
    return startSteps.some((step) => step.key === stepFromQuery)
      ? (stepFromQuery as StartStepKey)
      : "overview";
  }, [startSteps, stepFromQuery]);

  const activeStep = useMemo(
    () => startSteps.find((step) => step.key === activeStepKey) ?? startSteps[0],
    [activeStepKey, startSteps],
  );

  const setActiveStep = useCallback(
    (stepKey: StartStepKey) => {
      const params = new URLSearchParams(searchParams.toString());
      params.set("step", stepKey);
      router.replace(`/admin/service/start?${params.toString()}`, { scroll: false });
      if (typeof window !== "undefined") {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    },
    [router, searchParams],
  );

  useEffect(() => {
    if (!stepFromQuery || !startSteps.some((step) => step.key === stepFromQuery)) {
      const params = new URLSearchParams(searchParams.toString());
      params.set("step", "overview");
      router.replace(`/admin/service/start?${params.toString()}`, { scroll: false });
    }
  }, [router, searchParams, startSteps, stepFromQuery]);

  const openAssistant = useCallback((prefill: string) => {
    if (typeof window === "undefined") return;
    window.dispatchEvent(
      new CustomEvent("wepax:assistant:open", {
        detail: { prefill },
      }),
    );
  }, []);

  const askAssistant = useCallback((question: string) => {
    if (typeof window === "undefined") return;
    window.dispatchEvent(
      new CustomEvent("wepax:assistant:ask", {
        detail: { prompt: question },
      }),
    );
  }, []);

  const openDocs = useCallback((question: string) => {
    if (typeof window === "undefined") return;
    const href = `/admin/docs?q=${encodeURIComponent(question)}`;
    window.location.href = href;
  }, []);

  const hasOpeningHaccpIssue = useMemo(() => {
    if (haccpOpeningBridge.loading || !!haccpOpeningBridge.error) return false;
    return (
      haccpOpeningBridge.openingChecklistStatus !== "completed" ||
      haccpOpeningBridge.missingAssetCount > 0 ||
      haccpOpeningBridge.outOfRangeAssetCount > 0
    );
  }, [
    haccpOpeningBridge.error,
    haccpOpeningBridge.loading,
    haccpOpeningBridge.missingAssetCount,
    haccpOpeningBridge.openingChecklistStatus,
    haccpOpeningBridge.outOfRangeAssetCount,
  ]);

  const handleConfirmStart = useCallback(async () => {
    if (!restaurantId) {
      setOpeningSaveError("Seleziona un ristorante prima di confermare l'inizio servizio.");
      setOpeningSaveSuccess(null);
      return;
    }

    setSavingOpening(true);
    setOpeningSaveError(null);
    setOpeningSaveSuccess(null);

    try {
      const shift = await ensureShift(restaurantId, serviceDate);

      const cleanOpeningNote = openingNote.trim();
      const cleanBriefingNote = briefingNote.trim();
      const cleanOverrideNote = haccpOverrideNote.trim();

      const hasHaccpIssue =
        haccpOpeningBridge.openingChecklistStatus !== "completed" ||
        haccpOpeningBridge.missingAssetCount > 0 ||
        haccpOpeningBridge.outOfRangeAssetCount > 0;

      if (hasHaccpIssue && haccpOverrideEnabled && !cleanOverrideNote) {
        throw new Error(
          "Scrivi una nota obbligatoria prima di procedere con presa in carico responsabile HACCP.",
        );
      }

      const openingSummary =
        openingStatus === "con_anomalie"
          ? "Inizio servizio confermato con anomalie."
          : "Inizio servizio confermato regolarmente.";

      const openingDetails = [
        `Stato apertura: ${openingStatus === "con_anomalie" ? "con anomalie" : "regolare"}.`,
        cleanOpeningNote ? `Nota responsabile: ${cleanOpeningNote}` : "",
        hasHaccpIssue && haccpOverrideEnabled
          ? "Presa in carico responsabile HACCP: sì."
          : "",
        hasHaccpIssue && haccpOverrideEnabled && cleanOverrideNote
          ? `Motivo override HACCP: ${cleanOverrideNote}`
          : "",
      ]
        .filter(Boolean)
        .join("\n");

      const memoryRows: Array<{
        restaurant_id: string;
        shift_id: string;
        service_date: string;
        kind: string;
        category: string;
        scope: string;
        source: string;
        title: string;
        summary: string;
        details: string;
        entity_type: string;
        entity_id: string;
        entity_label: string;
      }> = [
        {
          restaurant_id: restaurantId,
          shift_id: shift.id,
          service_date: serviceDate,
          kind: "shift_opened",
          category: "operations",
          scope: "service_start",
          source: "service_start_page",
          title: "Inizio servizio confermato",
          summary: openingSummary,
          details: openingDetails || openingSummary,
          entity_type: "service_shift",
          entity_id: shift.id,
          entity_label: serviceDate,
        },
      ];

      if (cleanBriefingNote) {
        memoryRows.push({
          restaurant_id: restaurantId,
          shift_id: shift.id,
          service_date: serviceDate,
          kind: "briefing",
          category: "operations",
          scope: "service_start",
          source: "service_start_page",
          title: "Briefing apertura",
          summary:
            cleanBriefingNote.length > 160
              ? `${cleanBriefingNote.slice(0, 157)}...`
              : cleanBriefingNote,
          details: cleanBriefingNote,
          entity_type: "service_shift",
          entity_id: shift.id,
          entity_label: serviceDate,
        });
      }

      if (hasHaccpIssue) {
        const haccpAlertDetails = [
          `Checklist apertura: ${haccpOpeningBridge.openingChecklistStatus}.`,
          `Asset con temperatura registrata: ${haccpOpeningBridge.loggedAssetCount}/${haccpOpeningBridge.assetCount}.`,
          haccpOpeningBridge.missingAssetCount > 0
            ? `Asset senza temperatura del giorno: ${haccpOpeningBridge.missingAssetCount}.`
            : "",
          haccpOpeningBridge.outOfRangeAssetCount > 0
            ? `Asset fuori range: ${haccpOpeningBridge.outOfRangeAssetCount}.`
            : "",
          haccpOpeningBridge.correctiveActionCount > 0
            ? `Azioni correttive registrate: ${haccpOpeningBridge.correctiveActionCount}.`
            : "",
          cleanOpeningNote ? `Nota responsabile: ${cleanOpeningNote}` : "",
          cleanBriefingNote ? `Briefing collegato: ${cleanBriefingNote}` : "",
          haccpOverrideEnabled ? "Presa in carico responsabile attivata." : "",
          haccpOverrideEnabled && cleanOverrideNote
            ? `Motivo override HACCP: ${cleanOverrideNote}`
            : "",
        ]
          .filter(Boolean)
          .join("\n");

        memoryRows.push({
          restaurant_id: restaurantId,
          shift_id: shift.id,
          service_date: serviceDate,
          kind: "haccp_alert",
          category: "haccp",
          scope: "service_start",
          source: "service_start_page",
          title: "Criticità HACCP rilevata in apertura",
          summary:
            haccpOpeningBridge.outOfRangeAssetCount > 0
              ? "Apertura con asset HACCP fuori range."
              : haccpOpeningBridge.missingAssetCount > 0
                ? "Apertura con controlli temperatura HACCP incompleti."
                : "Apertura con checklist HACCP non completata.",
          details: haccpAlertDetails,
          entity_type: "service_shift",
          entity_id: shift.id,
          entity_label: serviceDate,
        });

        memoryRows.push({
          restaurant_id: restaurantId,
          shift_id: shift.id,
          service_date: serviceDate,
          kind: "haccp_followup",
          category: "haccp",
          scope: "service_start",
          source: "service_start_page",
          title: "Follow-up HACCP aperto per il servizio corrente",
          summary:
            "Verificare subito checklist apertura, copertura temperature e eventuali fuori range prima di considerare il turno davvero pronto.",
          details: [
            "Aprire il centro HACCP e chiudere i punti rimasti incompleti prima del servizio.",
            haccpOpeningBridge.openingChecklistStatus !== "completed"
              ? "Checklist apertura da verificare o completare."
              : "",
            haccpOpeningBridge.missingAssetCount > 0
              ? `Recuperare temperature mancanti su ${haccpOpeningBridge.missingAssetCount} asset.`
              : "",
            haccpOpeningBridge.outOfRangeAssetCount > 0
              ? `Verificare stabilità e causa su ${haccpOpeningBridge.outOfRangeAssetCount} asset fuori range.`
              : "",
            haccpOpeningBridge.correctiveActionCount > 0
              ? `Controllare coerenza delle ${haccpOpeningBridge.correctiveActionCount} azioni correttive registrate.`
              : "",
            cleanOpeningNote ? `Nota responsabile collegata: ${cleanOpeningNote}` : "",
            haccpOverrideEnabled
              ? "Presa in carico responsabile già registrata in apertura."
              : "",
          ]
            .filter(Boolean)
            .join("\n"),
          entity_type: "service_shift",
          entity_id: shift.id,
          entity_label: serviceDate,
        });

        if (haccpOverrideEnabled) {
          memoryRows.push({
            restaurant_id: restaurantId,
            shift_id: shift.id,
            service_date: serviceDate,
            kind: "haccp_override",
            category: "haccp",
            scope: "service_start",
            source: "service_start_page",
            title: "Presa in carico responsabile HACCP in apertura",
            summary:
              "L'apertura turno è stata confermata con criticità HACCP ancora aperte e presa in carico formale del responsabile.",
            details: [
              "Override HACCP registrato in apertura turno.",
              `Checklist apertura: ${haccpOpeningBridge.openingChecklistStatus}.`,
              `Asset con temperatura registrata: ${haccpOpeningBridge.loggedAssetCount}/${haccpOpeningBridge.assetCount}.`,
              haccpOpeningBridge.missingAssetCount > 0
                ? `Asset senza temperatura del giorno: ${haccpOpeningBridge.missingAssetCount}.`
                : "",
              haccpOpeningBridge.outOfRangeAssetCount > 0
                ? `Asset fuori range: ${haccpOpeningBridge.outOfRangeAssetCount}.`
                : "",
              haccpOpeningBridge.correctiveActionCount > 0
                ? `Azioni correttive registrate: ${haccpOpeningBridge.correctiveActionCount}.`
                : "",
              cleanOverrideNote ? `Motivo override: ${cleanOverrideNote}` : "",
              cleanOpeningNote ? `Nota responsabile collegata: ${cleanOpeningNote}` : "",
              cleanBriefingNote ? `Briefing collegato: ${cleanBriefingNote}` : "",
            ]
              .filter(Boolean)
              .join("\n"),
            entity_type: "service_shift",
            entity_id: shift.id,
            entity_label: serviceDate,
          });
        }
      }

      const { error } = await supabase.from("ops_memory_items").insert(memoryRows);

      if (error) throw error;

      setOpeningSaveSuccess("Inizio servizio salvato correttamente.");
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : "Impossibile salvare l'inizio servizio.";
      setOpeningSaveError(message);
      setOpeningSaveSuccess(null);
    } finally {
      setSavingOpening(false);
    }
  }, [
    briefingNote,
    haccpOpeningBridge.assetCount,
    haccpOpeningBridge.correctiveActionCount,
    haccpOpeningBridge.loggedAssetCount,
    haccpOpeningBridge.missingAssetCount,
    haccpOpeningBridge.openingChecklistStatus,
    haccpOpeningBridge.outOfRangeAssetCount,
    haccpOverrideEnabled,
    haccpOverrideNote,
    openingNote,
    openingStatus,
    restaurantId,
    serviceDate,
  ]);

  useEffect(() => {
    let cancelled = false;

    async function loadDepartments() {
      if (!restaurantId) {
        setDepartments([]);
        setDepartmentsError(null);
        setDepartmentsLoading(false);
        return;
      }

      setDepartmentsLoading(true);
      setDepartmentsError(null);

      const { data, error } = await supabase
        .from("ops_departments")
        .select("id,name")
        .eq("restaurant_id", restaurantId)
        .order("name", { ascending: true });

      if (cancelled) return;

      if (error) {
        setDepartments([]);
        setDepartmentsError("Impossibile leggere i reparti operativi.");
        setDepartmentsLoading(false);
        return;
      }

      const nextDepartments: DepartmentRow[] = Array.isArray(data)
        ? data
            .filter(
              (row): row is DepartmentRow =>
                !!row &&
                typeof row.id === "string" &&
                typeof row.name === "string" &&
                !!row.name.trim(),
            )
            .map((row) => ({
              id: row.id,
              name: row.name.trim(),
            }))
        : [];

      setDepartments(nextDepartments);
      setDepartmentsLoading(false);
    }

    void loadDepartments();

    return () => {
      cancelled = true;
    };
  }, [restaurantId]);

  useEffect(() => {
    let cancelled = false;

    async function loadHaccpOpeningBridge() {
      if (!restaurantId) {
        setHaccpOpeningBridge({
          assetCount: 0,
          loggedAssetCount: 0,
          missingAssetCount: 0,
          outOfRangeAssetCount: 0,
          correctiveActionCount: 0,
          openingChecklistStatus: "missing",
          loading: false,
          error: null,
        });
        return;
      }

      setHaccpOpeningBridge((prev) => ({
        ...prev,
        loading: true,
        error: null,
      }));

      try {
        const startIso = `${serviceDate}T00:00:00`;
        const endIso = `${addDaysISO(serviceDate, 1)}T00:00:00`;

        const { data: assetData, error: assetError } = await supabase
          .from("haccp_assets")
          .select("id,min_temp_c,max_temp_c")
          .eq("restaurant_id", restaurantId)
          .eq("is_active", true);

        if (assetError) throw assetError;

        const assets = Array.isArray(assetData)
          ? assetData
              .filter(
                (
                  row,
                ): row is { id: string; min_temp_c: number | null; max_temp_c: number | null } =>
                  !!row && typeof row.id === "string",
              )
              .map((row) => ({
                id: row.id,
                min_temp_c: typeof row.min_temp_c === "number" ? row.min_temp_c : null,
                max_temp_c: typeof row.max_temp_c === "number" ? row.max_temp_c : null,
              }))
          : [];

        const { data: tempData, error: tempError } = await supabase
          .from("haccp_temperature_logs")
          .select("asset_id,temperature_c,corrective_action,measured_at")
          .eq("restaurant_id", restaurantId)
          .gte("measured_at", startIso)
          .lt("measured_at", endIso)
          .order("measured_at", { ascending: false });

        if (tempError) throw tempError;

        const latestLogByAsset = Array.isArray(tempData)
          ? tempData.reduce<Record<string, { temperature_c: number; corrective_action: string | null }>>(
              (acc, row) => {
                if (
                  row &&
                  typeof row.asset_id === "string" &&
                  typeof row.temperature_c === "number" &&
                  !acc[row.asset_id]
                ) {
                  acc[row.asset_id] = {
                    temperature_c: row.temperature_c,
                    corrective_action:
                      typeof row.corrective_action === "string" ? row.corrective_action : null,
                  };
                }
                return acc;
              },
              {},
            )
          : {};

        const loggedAssetIds = Object.keys(latestLogByAsset);
        const missingAssetCount = Math.max(assets.length - loggedAssetIds.length, 0);

        const outOfRangeAssetCount = assets.filter((asset) => {
          const latest = latestLogByAsset[asset.id];
          if (!latest) return false;
          if (typeof asset.min_temp_c === "number" && latest.temperature_c < asset.min_temp_c) {
            return true;
          }
          if (typeof asset.max_temp_c === "number" && latest.temperature_c > asset.max_temp_c) {
            return true;
          }
          return false;
        }).length;

        const correctiveActionCount = Object.values(latestLogByAsset).filter(
          (row) => !!row.corrective_action?.trim(),
        ).length;

        const { data: checklistData, error: checklistError } = await supabase
          .from("haccp_checklists")
          .select("id,restaurant_id,code,title,is_active")
          .eq("code", "opening")
          .eq("is_active", true)
          .or(`restaurant_id.eq.${restaurantId},restaurant_id.is.null`)
          .order("restaurant_id", { ascending: false })
          .limit(1);

        if (checklistError) throw checklistError;

        const checklistRaw = Array.isArray(checklistData) ? checklistData[0] : null;

        let openingChecklistStatus: HaccpChecklistProgress = "missing";

        if (
          checklistRaw &&
          typeof checklistRaw.id === "string" &&
          typeof checklistRaw.code === "string" &&
          typeof checklistRaw.title === "string"
        ) {
          const checklist: HaccpChecklistRow = {
            id: checklistRaw.id,
            restaurant_id:
              typeof checklistRaw.restaurant_id === "string" ? checklistRaw.restaurant_id : null,
            code: checklistRaw.code,
            title: checklistRaw.title,
            is_active: !!checklistRaw.is_active,
          };

          const { data: runData, error: runError } = await supabase
            .from("haccp_checklist_runs")
            .select("id,restaurant_id,checklist_id,run_date,status,completed_at,completed_by")
            .eq("restaurant_id", restaurantId)
            .eq("checklist_id", checklist.id)
            .eq("run_date", serviceDate)
            .maybeSingle();

          if (runError) throw runError;

          if (
            runData &&
            typeof runData.id === "string" &&
            typeof runData.restaurant_id === "string" &&
            typeof runData.checklist_id === "string" &&
            typeof runData.run_date === "string" &&
            typeof runData.status === "string"
          ) {
            const run: HaccpChecklistRunRow = {
              id: runData.id,
              restaurant_id: runData.restaurant_id,
              checklist_id: runData.checklist_id,
              run_date: runData.run_date,
              status: runData.status as ChecklistRunStatus,
              completed_at:
                typeof runData.completed_at === "string" ? runData.completed_at : null,
              completed_by:
                typeof runData.completed_by === "string" ? runData.completed_by : null,
            };

            if (run.status === "completed") {
              openingChecklistStatus = "completed";
            } else {
              const { data: itemsData, error: itemsError } = await supabase
                .from("haccp_checklist_items")
                .select("id,checklist_id,item_order,label,requires_note,is_critical")
                .eq("checklist_id", checklist.id)
                .order("item_order", { ascending: true });

              if (itemsError) throw itemsError;

              const items: HaccpChecklistItemRow[] = Array.isArray(itemsData)
                ? itemsData
                    .filter(
                      (row): row is HaccpChecklistItemRow =>
                        !!row &&
                        typeof row.id === "string" &&
                        typeof row.checklist_id === "string" &&
                        typeof row.item_order === "number" &&
                        typeof row.label === "string",
                    )
                    .map((row) => ({
                      id: row.id,
                      checklist_id: row.checklist_id,
                      item_order: row.item_order,
                      label: row.label,
                      requires_note: !!row.requires_note,
                      is_critical: !!row.is_critical,
                    }))
                : [];

              const { data: runItemsData, error: runItemsError } = await supabase
                .from("haccp_checklist_run_items")
                .select("id,restaurant_id,run_id,item_id,ok,note")
                .eq("run_id", run.id);

              if (runItemsError) throw runItemsError;

              const runItemsByItemId = Array.isArray(runItemsData)
                ? runItemsData.reduce<Record<string, HaccpChecklistRunItemRow>>((acc, row) => {
                    if (
                      row &&
                      typeof row.id === "string" &&
                      typeof row.restaurant_id === "string" &&
                      typeof row.run_id === "string" &&
                      typeof row.item_id === "string"
                    ) {
                      acc[row.item_id] = {
                        id: row.id,
                        restaurant_id: row.restaurant_id,
                        run_id: row.run_id,
                        item_id: row.item_id,
                        ok: typeof row.ok === "boolean" ? row.ok : null,
                        note: typeof row.note === "string" ? row.note : null,
                      };
                    }
                    return acc;
                  }, {})
                : {};

              const answeredCount = items.filter(
                (item) => typeof runItemsByItemId[item.id]?.ok === "boolean",
              ).length;

              openingChecklistStatus = answeredCount > 0 ? "open" : "missing";
            }
          }
        }

        if (cancelled) return;

        setHaccpOpeningBridge({
          assetCount: assets.length,
          loggedAssetCount: loggedAssetIds.length,
          missingAssetCount,
          outOfRangeAssetCount,
          correctiveActionCount,
          openingChecklistStatus,
          loading: false,
          error: null,
        });
      } catch (error: unknown) {
        if (cancelled) return;

        const message =
          error instanceof Error ? error.message : "Impossibile leggere lo stato HACCP del giorno.";

        setHaccpOpeningBridge({
          assetCount: 0,
          loggedAssetCount: 0,
          missingAssetCount: 0,
          outOfRangeAssetCount: 0,
          correctiveActionCount: 0,
          openingChecklistStatus: "missing",
          loading: false,
          error: message,
        });
      }
    }

    void loadHaccpOpeningBridge();

    return () => {
      cancelled = true;
    };
  }, [restaurantId, serviceDate]);

  const departmentNames = useMemo(() => departments.map((dept) => dept.name), [departments]);

  const haccpOpeningUi = useMemo(
    () => checklistStatusUi(haccpOpeningBridge.openingChecklistStatus),
    [haccpOpeningBridge.openingChecklistStatus],
  );

  const haccpReadinessTone = useMemo(
    () => getHaccpReadinessTone(haccpOpeningBridge),
    [haccpOpeningBridge],
  );

  const haccpReadinessLabel = useMemo(
    () => getHaccpReadinessLabel(haccpOpeningBridge),
    [haccpOpeningBridge],
  );

  const haccpItems = useMemo(() => {
    if (haccpOpeningBridge.loading) {
      return [
        "Lettura in corso dello stato HACCP del giorno",
        "Checklist apertura e temperature stanno arrivando dal modulo reale",
        "Apri il centro HACCP per lavorare direttamente sui controlli",
      ];
    }

    if (haccpOpeningBridge.error) {
      return [
        "Stato HACCP del giorno non leggibile in questo momento",
        "Verifica checklist apertura e temperature nel centro HACCP",
        "Controlla che run del giorno e dati base siano accessibili",
      ];
    }

    const items = [
      `Checklist apertura: ${haccpOpeningUi.value}`,
      haccpOpeningBridge.assetCount > 0
        ? `Temperature registrate oggi: ${haccpOpeningBridge.loggedAssetCount}/${haccpOpeningBridge.assetCount} asset`
        : "Nessun asset HACCP attivo configurato",
    ];

    if (haccpOpeningBridge.outOfRangeAssetCount > 0) {
      items.push(`Asset fuori range da verificare subito: ${haccpOpeningBridge.outOfRangeAssetCount}`);
    }

    if (haccpOpeningBridge.assetCount > 0 && haccpOpeningBridge.missingAssetCount > 0) {
      items.push(`Asset senza temperatura del giorno: ${haccpOpeningBridge.missingAssetCount}`);
    }

    if (haccpOpeningBridge.correctiveActionCount > 0) {
      items.push(`Azioni correttive già registrate: ${haccpOpeningBridge.correctiveActionCount}`);
    }

    if (
      haccpOpeningBridge.openingChecklistStatus === "completed" &&
      haccpOpeningBridge.missingAssetCount === 0 &&
      haccpOpeningBridge.outOfRangeAssetCount === 0
    ) {
      items.push("L’apertura HACCP risulta pronta per il servizio");
    } else {
      items.push("Chiudi i punti aperti nel centro HACCP prima di considerare il turno pronto");
    }

    return items;
  }, [
    haccpOpeningBridge.assetCount,
    haccpOpeningBridge.correctiveActionCount,
    haccpOpeningBridge.error,
    haccpOpeningBridge.loading,
    haccpOpeningBridge.loggedAssetCount,
    haccpOpeningBridge.missingAssetCount,
    haccpOpeningBridge.openingChecklistStatus,
    haccpOpeningBridge.outOfRangeAssetCount,
    haccpOpeningUi.value,
  ]);

  const renderStepContent = () => {
    switch (activeStepKey) {
      case "overview":
        return (
          <div className="space-y-6">
            <ServiceRadar
              departmentCount={departmentNames.length}
              departmentsLoading={departmentsLoading}
              departmentsError={departmentsError}
              haccpLoading={haccpOpeningBridge.loading}
              haccpError={haccpOpeningBridge.error}
              haccpAssetCount={haccpOpeningBridge.assetCount}
              haccpLoggedAssetCount={haccpOpeningBridge.loggedAssetCount}
              haccpMissingAssetCount={haccpOpeningBridge.missingAssetCount}
              haccpOutOfRangeAssetCount={haccpOpeningBridge.outOfRangeAssetCount}
              haccpCorrectiveActionCount={haccpOpeningBridge.correctiveActionCount}
              haccpOpeningChecklistStatus={haccpOpeningBridge.openingChecklistStatus}
            />

            <ServiceTimelineAI />

            <UnifiedOrdersHub
              departmentNames={departmentNames}
              departmentsLoading={departmentsLoading}
            />
          </div>
        );

      case "preparation":
        return (
          <section className="grid grid-cols-1 gap-5 xl:grid-cols-2">
            <BlockCard
              icon={UtensilsCrossed}
              title="Preparazione locale"
              subtitle="Tutto quello che serve prima di accogliere i clienti."
              tone="sky"
              items={[
                "Sala pronta e tavoli in ordine",
                "Bagni, ingresso e accoglienza controllati",
                "Luci, musica e clima verificati",
                "Materiali operativi pronti per il servizio",
              ]}
            />

            <BlockCard
              icon={CalendarClock}
              title="Prenotazioni e assegnazioni"
              subtitle="Controllo giornaliero prima della partenza."
              tone="cyan"
              items={[
                "Verifica prenotazioni del giorno",
                "Assegnazione tavoli e situazioni critiche",
                "Eventi e richieste particolari",
                "Link rapido a Gestione tavoli",
              ]}
            />

            <BlockCard
              icon={ClipboardCheck}
              title="Attrezzature e reparti"
              subtitle="Controlli rapidi per evitare sorprese."
              tone="amber"
              items={[
                "Attrezzature sala pronte",
                "Bar e cucina operativi",
                "Materiali eventi verificati",
                "Anomalie tecniche da segnalare",
              ]}
            />

            <BlockCard
              icon={Users2}
              title="Briefing team"
              subtitle="Poco prima dell'accoglienza."
              tone="violet"
              items={[
                "Briefing effettuato",
                "Informazioni condivise",
                "Ruoli chiariti",
                "Priorità servizio",
              ]}
            />
          </section>
        );

      case "haccp":
        return (
          <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-5 shadow-[0_20px_70px_rgba(0,0,0,0.25)] ring-1 ring-emerald-500/20 backdrop-blur">
            <div className="flex items-start gap-4">
              <div className="rounded-2xl bg-emerald-500/15 p-3 text-emerald-300">
                <ShieldCheck className="h-5 w-5" />
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-semibold text-white">HACCP apertura</h2>
                  <span
                    className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${haccpOpeningUi.tone}`}
                  >
                    {haccpOpeningUi.label}
                  </span>
                  <span
                    className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${getHaccpReadinessClasses(haccpReadinessTone)}`}
                  >
                    {haccpReadinessLabel}
                  </span>
                </div>
                <p className="mt-1 text-sm text-white/60">
                  Qui leggi subito se il locale può partire davvero oppure se ci sono ancora controlli da chiudere.
                </p>
              </div>
            </div>

            <div className="mt-4 space-y-2">
              {haccpItems.map((item) => (
                <div
                  key={item}
                  className="flex items-start gap-3 rounded-2xl border border-white/6 bg-black/20 px-3 py-2.5"
                >
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-white/45" />
                  <span className="text-sm text-white/80">{item}</span>
                </div>
              ))}
            </div>

            {haccpOpeningBridge.error ? (
              <div className="mt-4 rounded-2xl border border-rose-400/20 bg-rose-500/10 p-4 text-sm text-rose-100">
                {haccpOpeningBridge.error}
              </div>
            ) : null}

            <div className="mt-4 flex flex-wrap gap-2">
              <Link
                href={haccpHubHref}
                className="inline-flex items-center gap-2 rounded-2xl border border-emerald-400/20 bg-emerald-500/10 px-4 py-3 text-sm font-semibold text-emerald-100 transition hover:bg-emerald-500/15"
              >
                <Thermometer className="h-4 w-4" />
                Apri centro HACCP
                <ArrowRight className="h-4 w-4" />
              </Link>

              <ActionChip
                icon={BookOpen}
                label="Procedura HACCP"
                onClick={() =>
                  openDocs(
                    "Procedura HACCP di apertura servizio: checklist apertura, temperature giornaliere e controlli iniziali.",
                  )
                }
              />
            </div>
          </section>
        );

      case "confirmation":
        return (
          <div className="space-y-5">
            <BlockCard
              icon={AlertTriangle}
              title="Conferma apertura"
              subtitle="Ultimo passaggio prima di partire."
              tone="rose"
              items={[
                "Stato finale del turno",
                "Nota del responsabile",
                "Conferma apertura servizio",
                "Traccia utile per Director e memoria",
              ]}
              badgeLabel="Persistenza attiva sotto"
            />

            <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-5 shadow-[0_20px_70px_rgba(0,0,0,0.25)] ring-1 ring-sky-500/20 backdrop-blur">
              <div className="flex flex-col gap-4">
                <div className="flex items-start gap-4">
                  <div className="rounded-2xl bg-sky-500/15 p-3 text-sky-300">
                    <Save className="h-5 w-5" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base font-semibold text-white">Conferma reale inizio servizio</h2>
                      <span className="rounded-full border border-sky-400/20 bg-sky-500/15 px-2.5 py-1 text-[11px] font-medium text-sky-200">
                        Persistenza attiva
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-white/60">
                      Qui salvi davvero l&apos;apertura del turno. La conferma crea memoria operativa
                      sullo shift del giorno e può includere anche un briefing rapido.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
                  <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
                    <label className="text-sm font-semibold text-white">Stato apertura</label>
                    <select
                      value={openingStatus}
                      onChange={(e) => setOpeningStatus(e.target.value as OpeningStatus)}
                      className="mt-3 w-full rounded-2xl border border-white/10 bg-slate-950 px-3 py-3 text-sm text-white outline-none"
                    >
                      <option value="regolare">Regolare</option>
                      <option value="con_anomalie">Con anomalie</option>
                    </select>

                    <div className="mt-3 text-xs leading-5 text-white/50">
                      Questo valore viene salvato nella memoria operativa del turno.
                    </div>
                  </div>

                  <div className="rounded-2xl border border-white/10 bg-black/20 p-4 xl:col-span-2">
                    <label className="text-sm font-semibold text-white">Nota responsabile</label>
                    <textarea
                      value={openingNote}
                      onChange={(e) => setOpeningNote(e.target.value)}
                      placeholder="Scrivi qui eventuali anomalie, attenzioni o conferme utili prima dell'apertura..."
                      className="mt-3 min-h-[110px] w-full rounded-2xl border border-white/10 bg-slate-950 px-3 py-3 text-sm text-white outline-none placeholder:text-white/35"
                    />
                  </div>

                  <div className="rounded-2xl border border-white/10 bg-black/20 p-4 xl:col-span-3">
                    <label className="text-sm font-semibold text-white">Briefing rapido turno</label>
                    <textarea
                      value={briefingNote}
                      onChange={(e) => setBriefingNote(e.target.value)}
                      placeholder="Priorità, tavoli da attenzionare, team, eventi, reparto da tenere d'occhio, consegne rapide..."
                      className="mt-3 min-h-[140px] w-full rounded-2xl border border-white/10 bg-slate-950 px-3 py-3 text-sm text-white outline-none placeholder:text-white/35"
                    />

                    <div className="mt-3 text-xs leading-5 text-white/50">
                      Se compili questo campo, viene salvato come briefing testuale sullo shift del giorno.
                    </div>
                  </div>

                  {hasOpeningHaccpIssue ? (
                    <div className="rounded-2xl border border-amber-400/20 bg-amber-500/10 p-4 xl:col-span-3">
                      <div className="flex items-start gap-3">
                        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" />
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-semibold text-amber-100">
                            Criticità HACCP ancora aperte in apertura
                          </div>
                          <div className="mt-1 text-sm leading-6 text-amber-100/85">
                            Puoi comunque confermare l'avvio solo se il responsabile prende in carico la situazione.
                            In quel caso viene salvato anche un evento memoria <span className="font-semibold">haccp_override</span>.
                          </div>

                          <label className="mt-4 flex items-start gap-3 rounded-2xl border border-white/10 bg-black/20 p-3">
                            <input
                              type="checkbox"
                              checked={haccpOverrideEnabled}
                              onChange={(e) => setHaccpOverrideEnabled(e.target.checked)}
                              className="mt-1 h-4 w-4 rounded border-white/20 bg-slate-950 text-sky-500"
                            />
                            <div>
                              <div className="text-sm font-semibold text-white">
                                Procedi comunque con presa in carico responsabile
                              </div>
                              <div className="mt-1 text-xs leading-5 text-white/60">
                                Usa questo solo se la criticità è stata capita, presa in carico e tracciata.
                              </div>
                            </div>
                          </label>

                          {haccpOverrideEnabled ? (
                            <div className="mt-4">
                              <label className="text-sm font-semibold text-white">
                                Motivo override HACCP
                              </label>
                              <textarea
                                value={haccpOverrideNote}
                                onChange={(e) => setHaccpOverrideNote(e.target.value)}
                                placeholder="Scrivi perché stai aprendo il turno nonostante la criticità HACCP, chi la prende in carico e cosa va fatto subito..."
                                className="mt-3 min-h-[120px] w-full rounded-2xl border border-white/10 bg-slate-950 px-3 py-3 text-sm text-white outline-none placeholder:text-white/35"
                              />
                              <div className="mt-2 text-xs leading-5 text-white/55">
                                Questa nota è obbligatoria e serve per Director, memoria operativa e follow-up immediato del turno.
                              </div>
                            </div>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  ) : null}
                </div>

                {openingSaveError ? (
                  <div className="rounded-2xl border border-rose-400/20 bg-rose-500/10 p-4 text-sm text-rose-100">
                    {openingSaveError}
                  </div>
                ) : null}

                {openingSaveSuccess ? (
                  <div className="rounded-2xl border border-emerald-400/20 bg-emerald-500/10 p-4 text-sm text-emerald-100">
                    {openingSaveSuccess}
                  </div>
                ) : null}

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => void handleConfirmStart()}
                    disabled={savingOpening || !restaurantId}
                    className="inline-flex items-center gap-2 rounded-2xl bg-sky-500 px-4 py-3 text-sm font-semibold text-slate-950 transition hover:bg-sky-400 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <Save className="h-4 w-4" />
                    {savingOpening ? "Salvataggio in corso..." : "Conferma inizio servizio"}
                  </button>

                  <div className="text-xs text-white/50">
                    Salva su shift del giorno {serviceDate} usando la memoria operativa WePAX.
                  </div>
                </div>
              </div>
            </section>
          </div>
        );

      case "assistant":
        return (
          <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-5 shadow-[0_20px_70px_rgba(0,0,0,0.25)] backdrop-blur">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <div className="flex items-center gap-2 text-sm font-semibold text-white">
                  <Sparkles className="h-4 w-4 text-sky-300" />
                  Assistente WePAX + Docs AI
                </div>
                <div className="mt-1 max-w-3xl text-sm text-white/65">
                  Da qui puoi aprire subito l’assistente per organizzare l’apertura, controllare le
                  priorità, preparare il briefing e rileggere le procedure operative del servizio.
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <ActionChip
                  icon={BookOpen}
                  label="Apri procedura"
                  onClick={() =>
                    openDocs("Procedura operativa di apertura servizio, briefing team e controlli iniziali")
                  }
                />
                <ActionChip
                  icon={MessageCircle}
                  label="Chiedi all’assistente"
                  onClick={() =>
                    openAssistant(
                      "Aiutami a preparare l’inizio servizio: dimmi priorità, controlli rapidi, briefing team, tavoli da verificare e cosa non devo dimenticare prima dell’apertura.",
                    )
                  }
                />
                <ActionChip
                  icon={ClipboardCheck}
                  label="Controlli rapidi"
                  onClick={() =>
                    askAssistant(
                      "Fammi una checklist rapida di apertura servizio per sala, tavoli, team, HACCP e anomalie da controllare adesso.",
                    )
                  }
                />
                <ActionChip
                  icon={Users2}
                  label="Briefing team"
                  onClick={() =>
                    askAssistant(
                      "Preparami un briefing team chiaro e veloce prima dell’inizio servizio.",
                    )
                  }
                />
              </div>
            </div>
          </section>
        );

      default:
        return null;
    }
  };

  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_top,rgba(56,189,248,0.10),transparent_28%),radial-gradient(circle_at_right,rgba(99,102,241,0.10),transparent_24%),linear-gradient(to_bottom,#0a0f1c,#090d18,#070b14)] text-white">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8">
        <section className="overflow-hidden rounded-[32px] border border-white/10 bg-white/[0.04] shadow-[0_30px_120px_rgba(0,0,0,0.35)]">
          <div className="relative p-6 sm:p-8 lg:p-10">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(56,189,248,0.16),transparent_24%),radial-gradient(circle_at_bottom_right,rgba(99,102,241,0.14),transparent_24%)]" />

            <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
              <div className="max-w-3xl">
                <div className="inline-flex items-center gap-2 rounded-full border border-sky-400/20 bg-sky-500/10 px-3 py-1.5 text-xs font-semibold text-sky-200">
                  <Rocket className="h-4 w-4" />
                  Inizio servizio
                </div>

                <h1 className="mt-4 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
                  Preparazione completa prima dell&apos;accoglienza clienti
                </h1>

                <p className="mt-3 max-w-2xl text-sm leading-6 text-white/70 sm:text-base">
                  Questa pagina è il punto operativo del direttore prima del servizio:
                  controlli rapidi, prenotazioni da assegnare, briefing squadra, HACCP apertura
                  e anomalie da chiudere prima di partire.
                </p>
              </div>

              <div className="grid min-w-[260px] grid-cols-1 gap-3 sm:grid-cols-3 lg:w-[360px] lg:grid-cols-1">
                <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
                  <div className="text-xs uppercase tracking-wide text-white/45">Stato</div>
                  <div className="mt-1 text-lg font-semibold text-white">Struttura pronta</div>
                  <div className="mt-1 text-sm text-white/60">
                    Preparazione, controlli e briefing raccolti in un solo punto
                  </div>
                </div>

                <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
                  <div className="text-xs uppercase tracking-wide text-white/45">Focus</div>
                  <div className="mt-1 text-lg font-semibold text-white">Prima del servizio</div>
                </div>

                <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
                  <div className="text-xs uppercase tracking-wide text-white/45">Link rapido</div>
                  <Link
                    href="/admin/tables/advanced-page"
                    className="mt-1 inline-flex items-center gap-2 text-lg font-semibold text-sky-300"
                  >
                    Gestione tavoli
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        {departmentsError ? (
          <section className="rounded-3xl border border-rose-400/20 bg-rose-500/10 p-4 text-sm text-rose-100 shadow-[0_20px_70px_rgba(0,0,0,0.25)]">
            <div className="font-semibold">Attenzione dati operativi</div>
            <div className="mt-1 text-rose-100/85">
              {departmentsError} La pagina resta visibile, ma il flusso reparti va verificato.
            </div>
          </section>
        ) : null}

        <WizardStepsNav
          steps={startSteps}
          activeStepKey={activeStepKey}
          onChange={setActiveStep}
        />

        <WizardStepIntro
          eyebrow={`Step attivo · ${activeStep.label}`}
          title={activeStep.title}
          subtitle={activeStep.subtitle}
        />

        {renderStepContent()}

        <WizardStepFooter
          steps={startSteps}
          activeStepKey={activeStepKey}
          onChange={setActiveStep}
        />
      </div>
    </main>
  );
}