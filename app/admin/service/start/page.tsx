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
  Users2,
  UtensilsCrossed,
  ShieldCheck,
  CalendarClock,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Radar,
  Sparkles,
  Save,
  ChevronLeft,
  ChevronRight,
  Briefcase,
  Package,
  Store,
  Wallet,
  BookOpen,
  MessageCircle,
  CheckSquare,
} from "lucide-react";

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
  | "staff"
  | "departments"
  | "dining"
  | "tools"
  | "briefing"
  | "haccp"
  | "confirmation";

type DirectorCheckKey =
  | "staff"
  | "departments"
  | "dining"
  | "tools"
  | "briefing"
  | "haccp";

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

async function ensureShift(
  restaurantId: string,
  serviceDate: string,
): Promise<ShiftRow> {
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

function getHaccpReadinessTone(
  state: HaccpOpeningBridgeState,
): HaccpReadinessTone {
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
          <div className="text-sm font-semibold text-white">
            Giro direttivo di apertura
          </div>
          <div className="mt-1 text-sm text-white/60">
            Un passo alla volta. Qui apri i moduli veri, chiudi i punti critici
            e poi confermi il turno.
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2 md:grid-cols-2 xl:grid-cols-4">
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
      <p className="mt-2 max-w-3xl text-sm leading-6 text-white/65">
        {props.subtitle}
      </p>
    </section>
  );
}

function WizardStepFooter<K extends string>(props: {
  steps: Array<WizardStepDef<K>>;
  activeStepKey: K;
  onChange: (key: K) => void;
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

function StepPanel(props: {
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
  children?: React.ReactNode;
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

function StepChecklistToggle(props: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  hint: string;
}) {
  return (
    <label className="flex items-start gap-3 rounded-2xl border border-white/10 bg-black/20 p-4">
      <input
        type="checkbox"
        checked={props.checked}
        onChange={(e) => props.onChange(e.target.checked)}
        className="mt-1 h-4 w-4 rounded border-white/20 bg-slate-950 text-sky-500"
      />
      <div>
        <div className="text-sm font-semibold text-white">{props.label}</div>
        <div className="mt-1 text-xs leading-5 text-white/60">{props.hint}</div>
      </div>
    </label>
  );
}

function OverviewCard(props: {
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

function ServiceOpeningRadar(props: {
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

  const repartiTone = props.departmentsError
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
            giro{" "}
            <span className="font-semibold text-white">reparti e merci</span>,
            verifichi{" "}
            <span className="font-semibold text-white">
              sala, prenotazioni ed eventi
            </span>
            , controlli gli{" "}
            <span className="font-semibold text-white">strumenti di servizio</span>
            , fai il{" "}
            <span className="font-semibold text-white">briefing</span>, poi
            chiudi con{" "}
            <span className="font-semibold text-white">conferma apertura</span>.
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

  const [openingStatus, setOpeningStatus] =
    useState<OpeningStatus>("regolare");
  const [openingNote, setOpeningNote] = useState("");
  const [briefingNote, setBriefingNote] = useState("");
  const [haccpOverrideEnabled, setHaccpOverrideEnabled] = useState(false);
  const [haccpOverrideNote, setHaccpOverrideNote] = useState("");
  const [savingOpening, setSavingOpening] = useState(false);
  const [openingSaveError, setOpeningSaveError] = useState<string | null>(null);
  const [openingSaveSuccess, setOpeningSaveSuccess] = useState<string | null>(
    null,
  );

  const [directorChecks, setDirectorChecks] = useState<
    Record<DirectorCheckKey, boolean>
  >({
    staff: false,
    departments: false,
    dining: false,
    tools: false,
    briefing: false,
    haccp: false,
  });

  const [haccpOpeningBridge, setHaccpOpeningBridge] =
    useState<HaccpOpeningBridgeState>({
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
        label: "Quadro turno",
        title: "Leggi la giornata prima di far partire il locale",
        subtitle:
          "Qui il direttore vede il quadro iniziale e decide l'ordine dei controlli. Non è il posto dove fare tutto, è il punto da cui parte il giro operativo.",
      },
      {
        key: "staff",
        label: "Squadra",
        title: "Verifica squadra e presenze",
        subtitle:
          "Prima di tutto controlla se il servizio ha davvero le persone giuste al posto giusto: presenze, ruoli scoperti, ritardi e criticità staff.",
      },
      {
        key: "departments",
        label: "Reparti e merci",
        title: "Fai il giro reparti e controlla cosa manca",
        subtitle:
          "Qui verifichi se i reparti sono pronti, se ci sono rotture stock, mancanze operative o attrezzature da sistemare prima di aprire.",
      },
      {
        key: "dining",
        label: "Sala, prenotazioni, eventi",
        title: "Allinea sala, tavoli, prenotazioni ed eventi",
        subtitle:
          "In questo passaggio controlli mise en place, assetto aree, prenotazioni del giorno, assegnazioni e allestimenti legati agli eventi.",
      },
      {
        key: "tools",
        label: "Strumenti",
        title: "Verifica cassa, POS, palmari e materiali di servizio",
        subtitle:
          "Qui controlli gli strumenti che fanno girare il servizio: cassa, cambio, POS, rotoli carta, palmari, stampanti e ciò che serve davvero in apertura.",
      },
      {
        key: "briefing",
        label: "Briefing",
        title: "Chiudi il giro e prepara il briefing del team",
        subtitle:
          "Dopo il giro direttivo, qui riassumi cosa manca, cosa si vende, cosa si segnala e cosa tutti devono sapere prima di partire.",
      },
      {
        key: "haccp",
        label: "HACCP",
        title: "Controllo HACCP finale prima dell'apertura",
        subtitle:
          "HACCP resta collegato al turno e va verificato, ma qui è un controllo specialistico finale, non il centro del pre-servizio.",
      },
      {
        key: "confirmation",
        label: "Conferma",
        title: "Conferma ufficialmente l'inizio servizio",
        subtitle:
          "Ultimo passaggio: rileggi il riepilogo, annota ciò che serve davvero e salva l'apertura del turno con memoria operativa reale.",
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
      router.replace(`/admin/service/start?${params.toString()}`, {
        scroll: false,
      });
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
      router.replace(`/admin/service/start?${params.toString()}`, {
        scroll: false,
      });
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

  const openDocs = useCallback((question: string) => {
    if (typeof window === "undefined") return;
    const href = `/admin/docs?q=${encodeURIComponent(question)}`;
    window.location.href = href;
  }, []);

  const setDirectorCheck = useCallback(
    (key: DirectorCheckKey, next: boolean) => {
      setDirectorChecks((prev) => ({
        ...prev,
        [key]: next,
      }));
    },
    [],
  );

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

  useEffect(() => {
    if (!haccpOpeningBridge.loading && !haccpOpeningBridge.error) {
      const isReady =
        haccpOpeningBridge.openingChecklistStatus === "completed" &&
        haccpOpeningBridge.missingAssetCount === 0 &&
        haccpOpeningBridge.outOfRangeAssetCount === 0;

      setDirectorChecks((prev) => ({
        ...prev,
        haccp: isReady ? true : prev.haccp,
      }));
    }
  }, [
    haccpOpeningBridge.error,
    haccpOpeningBridge.loading,
    haccpOpeningBridge.missingAssetCount,
    haccpOpeningBridge.openingChecklistStatus,
    haccpOpeningBridge.outOfRangeAssetCount,
  ]);

  const handleConfirmStart = useCallback(async () => {
    if (!restaurantId) {
      setOpeningSaveError(
        "Seleziona un ristorante prima di confermare l'inizio servizio.",
      );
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

      const completionLines = [
        `Squadra verificata: ${directorChecks.staff ? "sì" : "no"}.`,
        `Reparti e merci verificati: ${directorChecks.departments ? "sì" : "no"}.`,
        `Sala, prenotazioni ed eventi verificati: ${directorChecks.dining ? "sì" : "no"}.`,
        `Strumenti di servizio verificati: ${directorChecks.tools ? "sì" : "no"}.`,
        `Briefing chiuso o pronto: ${directorChecks.briefing ? "sì" : "no"}.`,
        `Controllo HACCP preso in carico: ${directorChecks.haccp ? "sì" : "no"}.`,
      ].join("\n");

      const openingSummary =
        openingStatus === "con_anomalie"
          ? "Inizio servizio confermato con anomalie."
          : "Inizio servizio confermato regolarmente.";

      const openingDetails = [
        `Stato apertura: ${openingStatus === "con_anomalie" ? "con anomalie" : "regolare"}.`,
        completionLines,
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
        error instanceof Error
          ? error.message
          : "Impossibile salvare l'inizio servizio.";
      setOpeningSaveError(message);
      setOpeningSaveSuccess(null);
    } finally {
      setSavingOpening(false);
    }
  }, [
    briefingNote,
    directorChecks.briefing,
    directorChecks.departments,
    directorChecks.dining,
    directorChecks.haccp,
    directorChecks.staff,
    directorChecks.tools,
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
                ): row is {
                  id: string;
                  min_temp_c: number | null;
                  max_temp_c: number | null;
                } => !!row && typeof row.id === "string",
              )
              .map((row) => ({
                id: row.id,
                min_temp_c:
                  typeof row.min_temp_c === "number" ? row.min_temp_c : null,
                max_temp_c:
                  typeof row.max_temp_c === "number" ? row.max_temp_c : null,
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
          ? tempData.reduce<
              Record<
                string,
                { temperature_c: number; corrective_action: string | null }
              >
            >((acc, row) => {
              if (
                row &&
                typeof row.asset_id === "string" &&
                typeof row.temperature_c === "number" &&
                !acc[row.asset_id]
              ) {
                acc[row.asset_id] = {
                  temperature_c: row.temperature_c,
                  corrective_action:
                    typeof row.corrective_action === "string"
                      ? row.corrective_action
                      : null,
                };
              }
              return acc;
            }, {})
          : {};

        const loggedAssetIds = Object.keys(latestLogByAsset);
        const missingAssetCount = Math.max(assets.length - loggedAssetIds.length, 0);

        const outOfRangeAssetCount = assets.filter((asset) => {
          const latest = latestLogByAsset[asset.id];
          if (!latest) return false;
          if (
            typeof asset.min_temp_c === "number" &&
            latest.temperature_c < asset.min_temp_c
          ) {
            return true;
          }
          if (
            typeof asset.max_temp_c === "number" &&
            latest.temperature_c > asset.max_temp_c
          ) {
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

        const checklistRaw = Array.isArray(checklistData)
          ? checklistData[0]
          : null;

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
              typeof checklistRaw.restaurant_id === "string"
                ? checklistRaw.restaurant_id
                : null,
            code: checklistRaw.code,
            title: checklistRaw.title,
            is_active: !!checklistRaw.is_active,
          };

          const { data: runData, error: runError } = await supabase
            .from("haccp_checklist_runs")
            .select(
              "id,restaurant_id,checklist_id,run_date,status,completed_at,completed_by",
            )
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
                typeof runData.completed_at === "string"
                  ? runData.completed_at
                  : null,
              completed_by:
                typeof runData.completed_by === "string"
                  ? runData.completed_by
                  : null,
            };

            if (run.status === "completed") {
              openingChecklistStatus = "completed";
            } else {
              const { data: itemsData, error: itemsError } = await supabase
                .from("haccp_checklist_items")
                .select(
                  "id,checklist_id,item_order,label,requires_note,is_critical",
                )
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
                ? runItemsData.reduce<Record<string, HaccpChecklistRunItemRow>>(
                    (acc, row) => {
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
                    },
                    {},
                  )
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
          error instanceof Error
            ? error.message
            : "Impossibile leggere lo stato HACCP del giorno.";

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

  const departmentNames = useMemo(
    () => departments.map((dept) => dept.name),
    [departments],
  );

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

  const completionItems = useMemo(
    () => [
      {
        key: "staff" as const,
        label: "Squadra e presenze",
        done: directorChecks.staff,
      },
      {
        key: "departments" as const,
        label: "Reparti, merci e criticità operative",
        done: directorChecks.departments,
      },
      {
        key: "dining" as const,
        label: "Sala, prenotazioni ed eventi",
        done: directorChecks.dining,
      },
      {
        key: "tools" as const,
        label: "Strumenti di servizio",
        done: directorChecks.tools,
      },
      {
        key: "briefing" as const,
        label: "Briefing del team",
        done: directorChecks.briefing,
      },
      {
        key: "haccp" as const,
        label: "Controllo HACCP finale",
        done: directorChecks.haccp,
      },
    ],
    [directorChecks],
  );

  const renderStepContent = () => {
    switch (activeStepKey) {
      case "overview":
        return (
          <div className="space-y-6">
            <ServiceOpeningRadar
              departmentCount={departmentNames.length}
              departmentsLoading={departmentsLoading}
              departmentsError={departmentsError}
              haccpState={haccpOpeningBridge}
            />

            <section className="grid grid-cols-1 gap-5 xl:grid-cols-2">
              <StepPanel
                icon={Users2}
                title="Squadra e presenze"
                description="Il primo giro è sulle persone. Verifica chi c'è davvero, chi manca, chi è in ritardo e quali ruoli possono creare buche in servizio."
                bullets={[
                  "Controlla le presenze reali del turno",
                  "Verifica ruoli scoperti, ritardi o assenze",
                  "Individua subito criticità staff da comunicare",
                ]}
                primaryActionLabel="Apri staff"
                primaryHref="/admin/staff"
              />

              <StepPanel
                icon={Package}
                title="Reparti e merci"
                description="Prima del briefing devi capire cosa manca davvero: rotture stock, reparti non pronti, materiali assenti o problemi da rimettere in riga."
                bullets={[
                  "Fai il giro reparti e verifica cosa manca",
                  "Controlla riordini, richieste e criticità aperte",
                  "Segnala subito ciò che impatta servizio e menu",
                ]}
                primaryActionLabel="Apri riordini reparti"
                primaryHref="/admin/reorders"
                secondaryActionLabel="Apri service orders"
                secondaryHref="/admin/service-orders"
              />

              <StepPanel
                icon={Store}
                title="Sala, tavoli, prenotazioni, eventi"
                description="Qui il direttore guarda l'assetto fisico e commerciale del servizio: mise en place, assegnazioni per area, tavoli, eventi e richieste particolari."
                bullets={[
                  "Verifica prenotazioni del giorno e carico sala",
                  "Controlla tavoli, aree ed eventuali eventi",
                  "Allinea preparazione sala e allestimenti necessari",
                ]}
                primaryActionLabel="Apri prenotazioni di oggi"
                primaryHref="/admin/reservations/oggi"
                secondaryActionLabel="Apri gestione tavoli"
                secondaryHref="/admin/tables/advanced-page"
              />

              <StepPanel
                icon={Wallet}
                title="Strumenti di servizio"
                description="Ultimo controllo materiale prima del briefing: cassa, cambio, POS, palmari, carta stampanti, batterie e strumenti che bloccano il servizio se mancano."
                bullets={[
                  "Controlla cassa, cambio cash e POS",
                  "Verifica palmari, stampanti e rotoli carta",
                  "Assicurati che i materiali di servizio siano pronti",
                ]}
                primaryActionLabel="Apri service orders"
                primaryHref="/admin/service-orders"
              />
            </section>

            <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-5 shadow-[0_20px_70px_rgba(0,0,0,0.25)] backdrop-blur">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div>
                  <div className="flex items-center gap-2 text-sm font-semibold text-white">
                    <Sparkles className="h-4 w-4 text-sky-300" />
                    Assistente e Docs
                  </div>
                  <div className="mt-1 max-w-3xl text-sm text-white/65">
                    Se vuoi una rilettura veloce prima del giro, puoi farti
                    preparare un percorso di apertura o il briefing del team.
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <ActionChip
                    icon={BookOpen}
                    label="Apri procedura"
                    onClick={() =>
                      openDocs(
                        "Procedura operativa di apertura servizio, controllo squadra, reparti, sala ed eventi.",
                      )
                    }
                  />
                  <ActionChip
                    icon={MessageCircle}
                    label="Chiedi all’assistente"
                    onClick={() =>
                      openAssistant(
                        "Aiutami a fare il giro direttivo di apertura: squadra, merci, reparti, sala, eventi, strumenti e briefing finale.",
                      )
                    }
                  />
                </div>
              </div>
            </section>
          </div>
        );

      case "staff":
        return (
          <div className="space-y-5">
            <StepPanel
              icon={Users2}
              title="Verifica squadra e presenze"
              description="Il direttore parte da qui: senza persone giuste al posto giusto, tutto il resto si piega. Questo step serve per vedere chi c'è, chi manca e cosa va ridistribuito subito."
              statusLabel={directorChecks.staff ? "Controllato" : "Da verificare"}
              statusTone={directorChecks.staff ? "ok" : "warn"}
              bullets={[
                "Controlla le presenze reali del turno",
                "Verifica eventuali assenze, ritardi o ruoli scoperti",
                "Capisci se serve ribilanciare reparti o comunicare criticità",
              ]}
              primaryActionLabel="Apri staff"
              primaryHref="/admin/staff"
            >
              <StepChecklistToggle
                checked={directorChecks.staff}
                onChange={(next) => setDirectorCheck("staff", next)}
                label="Segna squadra verificata"
                hint="Usa questa spunta quando hai controllato presenze e criticità staff e sai già cosa dire nel briefing."
              />
            </StepPanel>
          </div>
        );

      case "departments":
        return (
          <div className="space-y-5">
            <StepPanel
              icon={Package}
              title="Giro reparti, merci e mancanze"
              description="Questo è uno dei passaggi più veri del pre-servizio. Qui devi scoprire cosa manca, cosa si sta rompendo, cosa non è pronto e quali reparti vanno sostenuti subito."
              statusLabel={
                directorChecks.departments ? "Controllato" : "Da verificare"
              }
              statusTone={directorChecks.departments ? "ok" : "warn"}
              bullets={[
                departmentsLoading
                  ? "Reparti operativi in caricamento"
                  : departmentNames.length > 0
                    ? `Reparti configurati: ${departmentNames.join(", ")}`
                    : "Nessun reparto operativo configurato",
                "Controlla rotture stock, mancanze e richieste urgenti",
                "Verifica attrezzature, materiali e situazioni che impattano il servizio",
              ]}
              primaryActionLabel="Apri riordini reparti"
              primaryHref="/admin/reorders"
              secondaryActionLabel="Apri service orders"
              secondaryHref="/admin/service-orders"
            >
              <StepChecklistToggle
                checked={directorChecks.departments}
                onChange={(next) => setDirectorCheck("departments", next)}
                label="Segna giro reparti completato"
                hint="Usa questa spunta quando hai capito cosa manca davvero e cosa va comunicato al team prima dell'apertura."
              />
            </StepPanel>
          </div>
        );

      case "dining":
        return (
          <div className="space-y-5">
            <StepPanel
              icon={UtensilsCrossed}
              title="Sala, prenotazioni, tavoli ed eventi"
              description="Qui controlli la parte visibile del servizio: assetto sala, mise en place, distribuzione prenotazioni, aree, tavoli ed eventuali preparazioni legate a eventi o richieste particolari."
              statusLabel={directorChecks.dining ? "Controllato" : "Da verificare"}
              statusTone={directorChecks.dining ? "ok" : "warn"}
              bullets={[
                "Verifica prenotazioni del giorno e carico previsto",
                "Controlla tavoli, aree e assegnazioni per sala",
                "Allinea eventi, setup e richieste particolari prima dell'accoglienza",
              ]}
              primaryActionLabel="Apri prenotazioni di oggi"
              primaryHref="/admin/reservations/oggi"
              secondaryActionLabel="Apri eventi"
              secondaryHref="/admin/events/manage"
            >
              <div className="flex flex-wrap gap-2">
                <ActionChip
                  icon={CalendarClock}
                  label="Apri gestione tavoli"
                  href="/admin/tables/advanced-page"
                />
              </div>

              <div className="mt-4">
                <StepChecklistToggle
                  checked={directorChecks.dining}
                  onChange={(next) => setDirectorCheck("dining", next)}
                  label="Segna sala e prenotazioni verificate"
                  hint="Usa questa spunta quando assetto sala, tavoli, prenotazioni ed eventi del giorno sono stati davvero controllati."
                />
              </div>
            </StepPanel>
          </div>
        );

      case "tools":
        return (
          <div className="space-y-5">
            <StepPanel
              icon={Wallet}
              title="Strumenti che fanno partire davvero il servizio"
              description="Questo step serve per togliere le classiche sabbie nelle ruote del locale: cassa senza cambio, POS in affanno, palmari scarichi, stampanti senza carta, materiali mancanti."
              statusLabel={directorChecks.tools ? "Controllato" : "Da verificare"}
              statusTone={directorChecks.tools ? "ok" : "warn"}
              bullets={[
                "Controlla cassa, cambio cash e POS",
                "Verifica palmari, batterie, stampanti e rotoli carta",
                "Assicurati che gli strumenti di servizio siano pronti davvero",
              ]}
              primaryActionLabel="Apri service orders"
              primaryHref="/admin/service-orders"
            >
              <StepChecklistToggle
                checked={directorChecks.tools}
                onChange={(next) => setDirectorCheck("tools", next)}
                label="Segna strumenti verificati"
                hint="Usa questa spunta quando cassa, POS, palmari e materiali di servizio non rischiano di fermarti a locale aperto."
              />
            </StepPanel>
          </div>
        );

      case "briefing":
        return (
          <div className="space-y-5">
            <StepPanel
              icon={Briefcase}
              title="Briefing prima dell'apertura"
              description="Il briefing arriva qui, non all'inizio. Prima fai il giro, poi dici al team cosa c'è da sapere: chi manca, cosa manca, cosa si vende, quali tavoli attenzionare e quali eventi richiedono disciplina."
              statusLabel={
                directorChecks.briefing ? "Pronto o chiuso" : "Da preparare"
              }
              statusTone={directorChecks.briefing ? "ok" : "warn"}
              bullets={[
                "Riporta criticità staff, merci mancanti e piatti da sospendere",
                "Condividi tavoli, aree ed eventi da attenzionare",
                "Chiudi le priorità operative prima dell'accoglienza clienti",
              ]}
              primaryActionLabel="Apri briefing"
              primaryHref="/admin/ops/briefing"
            >
              <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
                  <label className="text-sm font-semibold text-white">
                    Appunti briefing da portare nel turno
                  </label>
                  <textarea
                    value={briefingNote}
                    onChange={(e) => setBriefingNote(e.target.value)}
                    placeholder="Scrivi qui le cose davvero utili da dire: mancanze, attenzioni, tavoli, eventi, personale, menu, priorità..."
                    className="mt-3 min-h-[140px] w-full rounded-2xl border border-white/10 bg-slate-950 px-3 py-3 text-sm text-white outline-none placeholder:text-white/35"
                  />
                  <div className="mt-2 text-xs leading-5 text-white/50">
                    Questo testo, se lasciato compilato, viene salvato anche come
                    briefing dello shift nel momento della conferma finale.
                  </div>
                </div>

                <div className="flex flex-col gap-4">
                  <StepChecklistToggle
                    checked={directorChecks.briefing}
                    onChange={(next) => setDirectorCheck("briefing", next)}
                    label="Segna briefing pronto o già fatto"
                    hint="Usa questa spunta quando sai già cosa comunicare al team oppure hai già chiuso il briefing operativo."
                  />

                  <div className="rounded-2xl border border-white/10 bg-black/20 p-4 text-sm leading-6 text-white/70">
                    Un briefing buono deve dire tre cose:{" "}
                    <span className="font-semibold text-white">
                      cosa manca
                    </span>
                    ,{" "}
                    <span className="font-semibold text-white">
                      cosa va attenzionato
                    </span>{" "}
                    e{" "}
                    <span className="font-semibold text-white">
                      come affrontiamo il servizio di oggi
                    </span>
                    .
                  </div>
                </div>
              </div>
            </StepPanel>
          </div>
        );

      case "haccp": {
        const haccpBullets = haccpOpeningBridge.loading
          ? [
              "Lettura in corso dello stato HACCP del giorno",
              "Checklist apertura e temperature stanno arrivando dal modulo reale",
              "Apri il centro HACCP per lavorare direttamente sui controlli",
            ]
          : haccpOpeningBridge.error
            ? [
                "Stato HACCP del giorno non leggibile in questo momento",
                "Verifica checklist apertura e temperature nel centro HACCP",
                "Controlla che run del giorno e dati base siano accessibili",
              ]
            : [
                `Checklist apertura: ${haccpOpeningUi.value}`,
                haccpOpeningBridge.assetCount > 0
                  ? `Temperature registrate oggi: ${haccpOpeningBridge.loggedAssetCount}/${haccpOpeningBridge.assetCount} asset`
                  : "Nessun asset HACCP attivo configurato",
                haccpOpeningBridge.outOfRangeAssetCount > 0
                  ? `Asset fuori range da verificare subito: ${haccpOpeningBridge.outOfRangeAssetCount}`
                  : "Nessun asset fuori range rilevato",
                haccpOpeningBridge.assetCount > 0 &&
                haccpOpeningBridge.missingAssetCount > 0
                  ? `Asset senza temperatura del giorno: ${haccpOpeningBridge.missingAssetCount}`
                  : "Nessuna temperatura del giorno mancante",
              ];

        return (
          <div className="space-y-5">
            <StepPanel
              icon={ShieldCheck}
              title="Controllo HACCP finale"
              description="Qui fai l'ultimo controllo specialistico prima di aprire. HACCP resta importante, ma nel percorso del direttore arriva dopo squadra, reparti, sala e briefing."
              statusLabel={haccpReadinessLabel}
              statusTone={
                haccpReadinessTone === "ok"
                  ? "ok"
                  : haccpReadinessTone === "warn"
                    ? "warn"
                    : haccpReadinessTone === "critical"
                      ? "critical"
                      : "neutral"
              }
              bullets={haccpBullets}
              primaryActionLabel="Apri centro HACCP"
              primaryHref={haccpHubHref}
            >
              <div className="flex flex-wrap gap-2">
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

              {haccpOpeningBridge.error ? (
                <div className="mt-4 rounded-2xl border border-rose-400/20 bg-rose-500/10 p-4 text-sm text-rose-100">
                  {haccpOpeningBridge.error}
                </div>
              ) : null}

              <div className="mt-4">
                <StepChecklistToggle
                  checked={directorChecks.haccp}
                  onChange={(next) => setDirectorCheck("haccp", next)}
                  label="Segna controllo HACCP preso in carico"
                  hint="Usa questa spunta quando hai verificato il quadro HACCP e sai se il turno è pronto oppure richiede presa in carico responsabile."
                />
              </div>
            </StepPanel>
          </div>
        );
      }

      case "confirmation":
        return (
          <div className="space-y-5">
            <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-5 shadow-[0_20px_70px_rgba(0,0,0,0.25)] ring-1 ring-sky-500/20 backdrop-blur">
              <div className="flex items-start gap-4">
                <div className="rounded-2xl bg-sky-500/15 p-3 text-sky-300">
                  <CheckSquare className="h-5 w-5" />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base font-semibold text-white">
                      Riepilogo finale prima dell'apertura
                    </h2>
                    <span className="rounded-full border border-sky-400/20 bg-sky-500/15 px-2.5 py-1 text-[11px] font-medium text-sky-200">
                      Controllo finale
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-white/60">
                    Qui rileggi il giro del direttore. La conferma finale deve
                    arrivare solo dopo aver capito cosa è pronto, cosa manca e
                    cosa stai prendendo in carico davvero.
                  </p>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-3 xl:grid-cols-2">
                {completionItems.map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setActiveStep(item.key)}
                    className={`rounded-2xl border px-4 py-4 text-left transition ${
                      item.done
                        ? "border-emerald-400/20 bg-emerald-500/10"
                        : "border-amber-400/20 bg-amber-500/10 hover:bg-amber-500/15"
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <CheckCircle2
                        className={`mt-0.5 h-5 w-5 shrink-0 ${
                          item.done ? "text-emerald-300" : "text-amber-300"
                        }`}
                      />
                      <div>
                        <div className="text-sm font-semibold text-white">
                          {item.label}
                        </div>
                        <div className="mt-1 text-xs text-white/60">
                          {item.done ? "Controllato" : "Da rivedere"}
                        </div>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </section>

            <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-5 shadow-[0_20px_70px_rgba(0,0,0,0.25)] ring-1 ring-sky-500/20 backdrop-blur">
              <div className="flex flex-col gap-4">
                <div className="flex items-start gap-4">
                  <div className="rounded-2xl bg-sky-500/15 p-3 text-sky-300">
                    <Save className="h-5 w-5" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base font-semibold text-white">
                        Conferma reale inizio servizio
                      </h2>
                      <span className="rounded-full border border-sky-400/20 bg-sky-500/15 px-2.5 py-1 text-[11px] font-medium text-sky-200">
                        Persistenza attiva
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-white/60">
                      Qui salvi davvero l'apertura del turno. La conferma crea
                      memoria operativa sullo shift del giorno e include anche il
                      riepilogo delle verifiche fatte.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
                  <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
                    <label className="text-sm font-semibold text-white">
                      Stato apertura
                    </label>
                    <select
                      value={openingStatus}
                      onChange={(e) =>
                        setOpeningStatus(e.target.value as OpeningStatus)
                      }
                      className="mt-3 w-full rounded-2xl border border-white/10 bg-slate-950 px-3 py-3 text-sm text-white outline-none"
                    >
                      <option value="regolare">Regolare</option>
                      <option value="con_anomalie">Con anomalie</option>
                    </select>

                    <div className="mt-3 text-xs leading-5 text-white/50">
                      Questo valore viene salvato nella memoria operativa del
                      turno.
                    </div>
                  </div>

                  <div className="rounded-2xl border border-white/10 bg-black/20 p-4 xl:col-span-2">
                    <label className="text-sm font-semibold text-white">
                      Nota responsabile
                    </label>
                    <textarea
                      value={openingNote}
                      onChange={(e) => setOpeningNote(e.target.value)}
                      placeholder="Scrivi qui anomalie vere, mancanze, attenzioni da tenere in apertura o decisioni prese dal direttore..."
                      className="mt-3 min-h-[110px] w-full rounded-2xl border border-white/10 bg-slate-950 px-3 py-3 text-sm text-white outline-none placeholder:text-white/35"
                    />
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
                            Puoi comunque confermare l'avvio solo se il
                            responsabile prende in carico la situazione. In quel
                            caso viene salvato anche un evento memoria{" "}
                            <span className="font-semibold">haccp_override</span>.
                          </div>

                          <label className="mt-4 flex items-start gap-3 rounded-2xl border border-white/10 bg-black/20 p-3">
                            <input
                              type="checkbox"
                              checked={haccpOverrideEnabled}
                              onChange={(e) =>
                                setHaccpOverrideEnabled(e.target.checked)
                              }
                              className="mt-1 h-4 w-4 rounded border-white/20 bg-slate-950 text-sky-500"
                            />
                            <div>
                              <div className="text-sm font-semibold text-white">
                                Procedi comunque con presa in carico responsabile
                              </div>
                              <div className="mt-1 text-xs leading-5 text-white/60">
                                Usa questo solo se la criticità è stata capita,
                                presa in carico e tracciata.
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
                                onChange={(e) =>
                                  setHaccpOverrideNote(e.target.value)
                                }
                                placeholder="Scrivi perché stai aprendo il turno nonostante la criticità HACCP, chi la prende in carico e cosa va fatto subito..."
                                className="mt-3 min-h-[120px] w-full rounded-2xl border border-white/10 bg-slate-950 px-3 py-3 text-sm text-white outline-none placeholder:text-white/35"
                              />
                              <div className="mt-2 text-xs leading-5 text-white/55">
                                Questa nota è obbligatoria e serve per Director,
                                memoria operativa e follow-up immediato del
                                turno.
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
                    {savingOpening
                      ? "Salvataggio in corso..."
                      : "Conferma inizio servizio"}
                  </button>

                  <div className="text-xs text-white/50">
                    Salva su shift del giorno {serviceDate} usando la memoria
                    operativa WePAX.
                  </div>
                </div>
              </div>
            </section>
          </div>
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
                  Giro direttivo prima dell&apos;accoglienza clienti
                </h1>

                <p className="mt-3 max-w-2xl text-sm leading-6 text-white/70 sm:text-base">
                  Questa pagina non deve contenere tutto. Deve guidare il
                  direttore nel percorso corretto: squadra, reparti, sala,
                  strumenti, briefing, HACCP finale e conferma di apertura.
                </p>
              </div>

              <div className="grid min-w-[260px] grid-cols-1 gap-3 sm:grid-cols-3 lg:w-[360px] lg:grid-cols-1">
                <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
                  <div className="text-xs uppercase tracking-wide text-white/45">
                    Focus
                  </div>
                  <div className="mt-1 text-lg font-semibold text-white">
                    Prima del servizio
                  </div>
                  <div className="mt-1 text-sm text-white/60">
                    Ordine, decisioni rapide e controlli reali.
                  </div>
                </div>

                <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
                  <div className="text-xs uppercase tracking-wide text-white/45">
                    Metodo
                  </div>
                  <div className="mt-1 text-lg font-semibold text-white">
                    Una pagina per step
                  </div>
                  <div className="mt-1 text-sm text-white/60">
                    Apri il modulo giusto, chiudi il controllo, torna qui.
                  </div>
                </div>

                <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
                  <div className="text-xs uppercase tracking-wide text-white/45">
                    Link rapido
                  </div>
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
              {departmentsError} La pagina resta visibile, ma il flusso reparti
              va verificato.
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