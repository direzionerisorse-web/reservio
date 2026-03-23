"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ComponentType,
  type ReactNode,
} from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import ReorderDispatchPanel from "@/components/service/ReorderDispatchPanel";
import { supabase } from "@/lib/supabaseClient";
import { useRestaurantStore } from "@/lib/store";
import {
  MoonStar,
  ClipboardList,
  UtensilsCrossed,
  ShieldCheck,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Package,
  Printer,
  MessageCircle,
  Send,
  Smartphone,
  UserRound,
  MessagesSquare,
  Sparkles,
  BookOpen,
  Radar,
  Save,
  ChevronLeft,
  ChevronRight,
  Briefcase,
  Store,
  CheckSquare,
  ListTodo,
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

type ClosingStatus = "regolare" | "con_anomalie";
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

type HaccpClosingBridgeState = {
  closingChecklistStatus: HaccpChecklistProgress;
  assetCount: number;
  loggedAssetCount: number;
  missingAssetCount: number;
  outOfRangeAssetCount: number;
  correctiveActionCount: number;
  loading: boolean;
  error: string | null;
};

type HaccpReadinessTone = "ok" | "warn" | "critical" | "neutral";

type EndStepKey =
  | "overview"
  | "closure"
  | "operations"
  | "handover"
  | "haccp"
  | "confirmation";

type DirectorClosingCheckKey =
  | "closure"
  | "operations"
  | "handover"
  | "haccp";

type WizardStepDef<K extends string> = {
  key: K;
  label: string;
  title: string;
  subtitle: string;
};

function getTodayISO() {
  try {
    const s = new Date().toLocaleDateString("en-CA", {
      timeZone: "Europe/Rome",
    });
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  } catch {}
  const now = new Date();
  const year = now.getFullYear();
  const month = `${now.getMonth() + 1}`.padStart(2, "0");
  const day = `${now.getDate()}`.padStart(2, "0");
  return `${year}-${month}-${day}`;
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
  state: HaccpClosingBridgeState,
): HaccpReadinessTone {
  if (state.loading || state.error) return "neutral";
  if (state.outOfRangeAssetCount > 0) return "critical";
  if (state.closingChecklistStatus !== "completed") return "warn";
  if (state.missingAssetCount > 0) return "warn";
  return "ok";
}

function getHaccpReadinessLabel(state: HaccpClosingBridgeState) {
  if (state.loading) return "In lettura";
  if (state.error) return "Verifica dati";
  if (state.outOfRangeAssetCount > 0) return "Blocco da verificare";
  if (state.closingChecklistStatus !== "completed") return "Da completare";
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

function TinyPill(props: { label: string }) {
  return (
    <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] text-white/70">
      {props.label}
    </span>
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
            Giro direttivo di chiusura
          </div>
          <div className="mt-1 text-sm text-white/60">
            Un passo alla volta. Qui chiudi il servizio, lasci ordine per
            domani e archivi il turno senza lasciare fili penzolanti.
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2 md:grid-cols-2 xl:grid-cols-3">
          {props.steps.map((step, index) => {
            const isActive = step.key === props.activeStepKey;
            return (
              <button
                key={step.key}
                type="button"
                onClick={() => props.onChange(step.key)}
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

function WizardStepIntro(props: {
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
        className="mt-1 h-4 w-4 rounded border-white/20 bg-slate-950 text-violet-500"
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

function ServiceClosureRadar(props: {
  departmentCount: number;
  departmentsLoading: boolean;
  departmentsError: string | null;
  haccpState: HaccpClosingBridgeState;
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
        <div className="rounded-2xl bg-violet-500/15 p-3 text-violet-300">
          <Radar className="h-5 w-5" />
        </div>

        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-semibold text-white">
            Quadro rapido di fine servizio
          </h2>
          <p className="mt-1 text-sm text-white/60">
            Qui non devi fare tutto. Devi capire cosa è stato chiuso bene, cosa
            va lasciato pronto per domani e quali nodi vanno presi in carico
            prima di archiviare il turno.
          </p>

          <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
            <OverviewCard
              title="Percorso"
              value="Giro di chiusura"
              hint="Locale, ordini, consegne, HACCP finale e conferma turno."
            />
            <OverviewCard
              title="Reparti"
              value={repartiValue}
              hint="Base per riordini, consegne e lavoro del giorno dopo."
              tone={repartiTone}
            />
            <OverviewCard
              title="HACCP"
              value={haccpValue}
              hint="Controllo finale specialistico prima di archiviare la giornata."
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
              value="Turno pulito"
              hint="Chiudere bene oggi per non avvelenare domani."
              tone="ok"
            />
          </div>

          <div className="mt-5 rounded-2xl border border-white/10 bg-black/20 p-4 text-sm leading-6 text-white/70">
            Il percorso corretto è questo: chiudi{" "}
            <span className="font-semibold text-white">sala e locale</span>,
            sistemi{" "}
            <span className="font-semibold text-white">
              ordini, riordini e cose vive per domani
            </span>
            , prepari{" "}
            <span className="font-semibold text-white">
              debrief e passaggio consegne
            </span>
            , fai il controllo{" "}
            <span className="font-semibold text-white">HACCP finale</span>, poi
            archivi con{" "}
            <span className="font-semibold text-white">
              conferma chiusura
            </span>
            .
          </div>
        </div>
      </div>
    </section>
  );
}

function reorderPlaceholderForDepartment(name: string) {
  const low = name.trim().toLowerCase();

  if (low.includes("bar")) {
    return "Bevande, bicchieri, garnish, cannucce...";
  }
  if (low.includes("sala") || low.includes("ristorante")) {
    return "Tovaglioli, posate, calici, materiale servizio...";
  }
  if (low.includes("cucina")) {
    return "Ingredienti, basi, preparazioni, detergenti...";
  }
  if (low.includes("pizzeria")) {
    return "Farine, mozzarella, lievito, cartoni, impasti...";
  }
  if (low.includes("direzione")) {
    return "Segna richieste organizzative, acquisti, materiali o urgenze della direzione...";
  }

  return "Scrivi qui cosa serve per il prossimo approvvigionamento del reparto...";
}

export default function ServiceEndPage() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const todayISO = getTodayISO();
  const staffServiceOrdersHref = `/admin/staff/service-orders?date=${encodeURIComponent(todayISO)}`;
  const staffServiceOrdersPrintHref = `/admin/staff/service-orders/print?date=${encodeURIComponent(todayISO)}`;
  const reorderPrintHref = "/admin/reorders/print";
  const reorderCenterHref = "/admin/reorders";
  const haccpHubHref = `/admin/haccp?date=${encodeURIComponent(todayISO)}`;

  const { restaurantId } = useRestaurantStore();

  const [reorderDepartments, setReorderDepartments] = useState<DepartmentRow[]>(
    [],
  );
  const [loadingReorderDepartments, setLoadingReorderDepartments] =
    useState(true);
  const [reorderDepartmentsError, setReorderDepartmentsError] = useState<
    string | null
  >(null);

  const [closingStatus, setClosingStatus] =
    useState<ClosingStatus>("regolare");
  const [closingNote, setClosingNote] = useState("");
  const [debriefNote, setDebriefNote] = useState("");
  const [handoverNote, setHandoverNote] = useState("");
  const [haccpOverrideEnabled, setHaccpOverrideEnabled] = useState(false);
  const [haccpOverrideNote, setHaccpOverrideNote] = useState("");
  const [savingClosing, setSavingClosing] = useState(false);
  const [closingSaveError, setClosingSaveError] = useState<string | null>(null);
  const [closingSaveSuccess, setClosingSaveSuccess] = useState<string | null>(
    null,
  );

  const [directorChecks, setDirectorChecks] = useState<
    Record<DirectorClosingCheckKey, boolean>
  >({
    closure: false,
    operations: false,
    handover: false,
    haccp: false,
  });

  const [haccpClosingBridge, setHaccpClosingBridge] =
    useState<HaccpClosingBridgeState>({
      closingChecklistStatus: "missing",
      assetCount: 0,
      loggedAssetCount: 0,
      missingAssetCount: 0,
      outOfRangeAssetCount: 0,
      correctiveActionCount: 0,
      loading: true,
      error: null,
    });

  const endSteps = useMemo<Array<WizardStepDef<EndStepKey>>>(
    () => [
      {
        key: "overview",
        label: "Quadro turno",
        title: "Leggi la chiusura prima di archiviare il turno",
        subtitle:
          "Qui il direttore vede lo stato finale della giornata e decide l'ordine corretto con cui chiudere il servizio senza lasciare scorie operative.",
      },
      {
        key: "closure",
        label: "Locale",
        title: "Chiudi locale, sala e basi operative",
        subtitle:
          "Qui controlli ultimi tavoli, ripristino sala, aree clienti, lavaggi, materiali e sicurezza base della chiusura.",
      },
      {
        key: "operations",
        label: "Ordini e domani",
        title: "Lascia ordine a ciò che deve vivere domani",
        subtitle:
          "In questo passaggio sistemi service orders, riordini reparti, invii e ciò che deve arrivare chiaro al giorno successivo.",
      },
      {
        key: "handover",
        label: "Debrief e consegne",
        title: "Chiudi il turno con debrief e passaggio consegne",
        subtitle:
          "Dopo aver chiuso il concreto, qui lasci memoria utile: cosa è successo, cosa va ricordato e cosa chi riceve domani deve trovare già chiaro.",
      },
      {
        key: "haccp",
        label: "HACCP",
        title: "Controllo HACCP finale prima di archiviare la giornata",
        subtitle:
          "HACCP resta fondamentale, ma in chiusura sta come controllo specialistico finale, non come contenitore principale della pagina.",
      },
      {
        key: "confirmation",
        label: "Conferma",
        title: "Conferma ufficiale di fine servizio",
        subtitle:
          "Ultimo passaggio: rileggi il riepilogo, annota ciò che conta davvero e salva la chiusura del turno con memoria operativa reale.",
      },
    ],
    [],
  );

  const stepFromQuery = searchParams.get("step");
  const activeStepKey = useMemo<EndStepKey>(() => {
    return endSteps.some((step) => step.key === stepFromQuery)
      ? (stepFromQuery as EndStepKey)
      : "overview";
  }, [endSteps, stepFromQuery]);

  const activeStep = useMemo(
    () => endSteps.find((step) => step.key === stepFromQuery) ?? endSteps[0],
    [endSteps, stepFromQuery],
  );

  const setActiveStep = useCallback(
    (stepKey: EndStepKey) => {
      const params = new URLSearchParams(searchParams.toString());
      params.set("step", stepKey);
      router.replace(`/admin/service/end?${params.toString()}`, {
        scroll: false,
      });
      if (typeof window !== "undefined") {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    },
    [router, searchParams],
  );

  useEffect(() => {
    if (!stepFromQuery || !endSteps.some((step) => step.key === stepFromQuery)) {
      const params = new URLSearchParams(searchParams.toString());
      params.set("step", "overview");
      router.replace(`/admin/service/end?${params.toString()}`, {
        scroll: false,
      });
    }
  }, [endSteps, router, searchParams, stepFromQuery]);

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
    (key: DirectorClosingCheckKey, next: boolean) => {
      setDirectorChecks((prev) => ({
        ...prev,
        [key]: next,
      }));
    },
    [],
  );

  const hasClosingHaccpIssue = useMemo(() => {
    if (haccpClosingBridge.loading || !!haccpClosingBridge.error) return false;
    return (
      haccpClosingBridge.closingChecklistStatus !== "completed" ||
      haccpClosingBridge.missingAssetCount > 0 ||
      haccpClosingBridge.outOfRangeAssetCount > 0
    );
  }, [
    haccpClosingBridge.closingChecklistStatus,
    haccpClosingBridge.error,
    haccpClosingBridge.loading,
    haccpClosingBridge.missingAssetCount,
    haccpClosingBridge.outOfRangeAssetCount,
  ]);

  useEffect(() => {
    if (!haccpClosingBridge.loading && !haccpClosingBridge.error) {
      const isReady =
        haccpClosingBridge.closingChecklistStatus === "completed" &&
        haccpClosingBridge.missingAssetCount === 0 &&
        haccpClosingBridge.outOfRangeAssetCount === 0;

      setDirectorChecks((prev) => ({
        ...prev,
        haccp: isReady ? true : prev.haccp,
      }));
    }
  }, [
    haccpClosingBridge.closingChecklistStatus,
    haccpClosingBridge.error,
    haccpClosingBridge.loading,
    haccpClosingBridge.missingAssetCount,
    haccpClosingBridge.outOfRangeAssetCount,
  ]);

  const handleConfirmEnd = useCallback(async () => {
    if (!restaurantId) {
      setClosingSaveError(
        "Seleziona un ristorante prima di confermare la fine servizio.",
      );
      setClosingSaveSuccess(null);
      return;
    }

    setSavingClosing(true);
    setClosingSaveError(null);
    setClosingSaveSuccess(null);

    try {
      const shift = await ensureShift(restaurantId, todayISO);

      const cleanClosingNote = closingNote.trim();
      const cleanDebriefNote = debriefNote.trim();
      const cleanHandoverNote = handoverNote.trim();
      const cleanOverrideNote = haccpOverrideNote.trim();

      const hasHaccpIssue =
        haccpClosingBridge.closingChecklistStatus !== "completed" ||
        haccpClosingBridge.missingAssetCount > 0 ||
        haccpClosingBridge.outOfRangeAssetCount > 0;

      if (hasHaccpIssue && haccpOverrideEnabled && !cleanOverrideNote) {
        throw new Error(
          "Scrivi una nota obbligatoria prima di procedere con presa in carico responsabile HACCP.",
        );
      }

      const completionLines = [
        `Chiusura locale verificata: ${directorChecks.closure ? "sì" : "no"}.`,
        `Ordini, riordini e lavoro per domani verificati: ${directorChecks.operations ? "sì" : "no"}.`,
        `Debrief e passaggio consegne verificati: ${directorChecks.handover ? "sì" : "no"}.`,
        `Controllo HACCP finale preso in carico: ${directorChecks.haccp ? "sì" : "no"}.`,
      ].join("\n");

      const closingSummary =
        closingStatus === "con_anomalie"
          ? "Fine servizio registrata con anomalie."
          : "Fine servizio registrata regolarmente.";

      const detailsParts = [
        `Stato chiusura: ${closingStatus === "con_anomalie" ? "con anomalie" : "regolare"}.`,
        completionLines,
        cleanClosingNote ? `Nota responsabile: ${cleanClosingNote}` : "",
        cleanDebriefNote ? `Debrief: ${cleanDebriefNote}` : "",
        cleanHandoverNote ? `Passaggio consegne: ${cleanHandoverNote}` : "",
        hasHaccpIssue && haccpOverrideEnabled
          ? "Presa in carico responsabile HACCP: sì."
          : "",
        hasHaccpIssue && haccpOverrideEnabled && cleanOverrideNote
          ? `Motivo override HACCP: ${cleanOverrideNote}`
          : "",
      ].filter(Boolean);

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
          service_date: todayISO,
          kind: "shift_closed",
          category: "operations",
          scope: "service_end",
          source: "service_end_page",
          title: "Fine servizio confermata",
          summary: closingSummary,
          details: detailsParts.join("\n") || closingSummary,
          entity_type: "service_shift",
          entity_id: shift.id,
          entity_label: todayISO,
        },
      ];

      if (cleanDebriefNote) {
        memoryRows.push({
          restaurant_id: restaurantId,
          shift_id: shift.id,
          service_date: todayISO,
          kind: "debrief",
          category: "operations",
          scope: "service_end",
          source: "service_end_page",
          title: "Debrief fine servizio",
          summary:
            cleanDebriefNote.length > 160
              ? `${cleanDebriefNote.slice(0, 157)}...`
              : cleanDebriefNote,
          details: cleanDebriefNote,
          entity_type: "service_shift",
          entity_id: shift.id,
          entity_label: todayISO,
        });
      }

      if (cleanHandoverNote) {
        memoryRows.push({
          restaurant_id: restaurantId,
          shift_id: shift.id,
          service_date: todayISO,
          kind: "handover_note",
          category: "operations",
          scope: "service_end",
          source: "service_end_page",
          title: "Passaggio consegne",
          summary:
            cleanHandoverNote.length > 160
              ? `${cleanHandoverNote.slice(0, 157)}...`
              : cleanHandoverNote,
          details: cleanHandoverNote,
          entity_type: "service_shift",
          entity_id: shift.id,
          entity_label: todayISO,
        });
      }

      if (hasHaccpIssue) {
        const haccpAlertDetails = [
          `Checklist chiusura: ${haccpClosingBridge.closingChecklistStatus}.`,
          `Asset con temperatura registrata: ${haccpClosingBridge.loggedAssetCount}/${haccpClosingBridge.assetCount}.`,
          haccpClosingBridge.missingAssetCount > 0
            ? `Asset senza temperatura del giorno: ${haccpClosingBridge.missingAssetCount}.`
            : "",
          haccpClosingBridge.outOfRangeAssetCount > 0
            ? `Asset fuori range: ${haccpClosingBridge.outOfRangeAssetCount}.`
            : "",
          haccpClosingBridge.correctiveActionCount > 0
            ? `Azioni correttive registrate: ${haccpClosingBridge.correctiveActionCount}.`
            : "",
          cleanClosingNote ? `Nota responsabile: ${cleanClosingNote}` : "",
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
          service_date: todayISO,
          kind: "haccp_alert",
          category: "haccp",
          scope: "service_end",
          source: "service_end_page",
          title: "Criticità HACCP rilevata in chiusura",
          summary:
            haccpClosingBridge.outOfRangeAssetCount > 0
              ? "Chiusura con asset HACCP fuori range."
              : haccpClosingBridge.missingAssetCount > 0
                ? "Chiusura con controlli temperatura HACCP incompleti."
                : "Chiusura con checklist HACCP non completata.",
          details: haccpAlertDetails,
          entity_type: "service_shift",
          entity_id: shift.id,
          entity_label: todayISO,
        });

        memoryRows.push({
          restaurant_id: restaurantId,
          shift_id: shift.id,
          service_date: todayISO,
          kind: "haccp_followup",
          category: "haccp",
          scope: "service_end",
          source: "service_end_page",
          title: "Follow-up HACCP aperto per il turno successivo",
          summary:
            "Verificare a inizio turno checklist chiusura, copertura temperature e eventuali fuori range rimasti aperti.",
          details: [
            "Aprire il centro HACCP e chiudere i punti rimasti incompleti.",
            haccpClosingBridge.closingChecklistStatus !== "completed"
              ? "Checklist chiusura da verificare o completare."
              : "",
            haccpClosingBridge.missingAssetCount > 0
              ? `Recuperare temperature mancanti su ${haccpClosingBridge.missingAssetCount} asset.`
              : "",
            haccpClosingBridge.outOfRangeAssetCount > 0
              ? `Verificare stabilità e causa su ${haccpClosingBridge.outOfRangeAssetCount} asset fuori range.`
              : "",
            haccpClosingBridge.correctiveActionCount > 0
              ? `Controllare coerenza delle ${haccpClosingBridge.correctiveActionCount} azioni correttive registrate.`
              : "",
            cleanHandoverNote
              ? `Passaggio consegne collegato: ${cleanHandoverNote}`
              : "",
            haccpOverrideEnabled
              ? "Presa in carico responsabile già registrata in chiusura."
              : "",
          ]
            .filter(Boolean)
            .join("\n"),
          entity_type: "service_shift",
          entity_id: shift.id,
          entity_label: todayISO,
        });

        if (haccpOverrideEnabled) {
          memoryRows.push({
            restaurant_id: restaurantId,
            shift_id: shift.id,
            service_date: todayISO,
            kind: "haccp_override",
            category: "haccp",
            scope: "service_end",
            source: "service_end_page",
            title: "Presa in carico responsabile HACCP in chiusura",
            summary:
              "La chiusura turno è stata confermata con criticità HACCP ancora aperte e presa in carico formale del responsabile.",
            details: [
              "Override HACCP registrato in chiusura turno.",
              `Checklist chiusura: ${haccpClosingBridge.closingChecklistStatus}.`,
              `Asset con temperatura registrata: ${haccpClosingBridge.loggedAssetCount}/${haccpClosingBridge.assetCount}.`,
              haccpClosingBridge.missingAssetCount > 0
                ? `Asset senza temperatura del giorno: ${haccpClosingBridge.missingAssetCount}.`
                : "",
              haccpClosingBridge.outOfRangeAssetCount > 0
                ? `Asset fuori range: ${haccpClosingBridge.outOfRangeAssetCount}.`
                : "",
              haccpClosingBridge.correctiveActionCount > 0
                ? `Azioni correttive registrate: ${haccpClosingBridge.correctiveActionCount}.`
                : "",
              cleanOverrideNote ? `Motivo override: ${cleanOverrideNote}` : "",
              cleanClosingNote ? `Nota responsabile collegata: ${cleanClosingNote}` : "",
              cleanHandoverNote
                ? `Passaggio consegne collegato: ${cleanHandoverNote}`
                : "",
            ]
              .filter(Boolean)
              .join("\n"),
            entity_type: "service_shift",
            entity_id: shift.id,
            entity_label: todayISO,
          });
        }
      }

      const { error } = await supabase.from("ops_memory_items").insert(memoryRows);

      if (error) throw error;

      setClosingSaveSuccess("Fine servizio salvata correttamente.");
    } catch (error: unknown) {
      const message =
        error instanceof Error
          ? error.message
          : "Impossibile salvare la fine servizio.";
      setClosingSaveError(message);
      setClosingSaveSuccess(null);
    } finally {
      setSavingClosing(false);
    }
  }, [
    closingNote,
    closingStatus,
    debriefNote,
    directorChecks.closure,
    directorChecks.haccp,
    directorChecks.handover,
    directorChecks.operations,
    handoverNote,
    haccpClosingBridge.assetCount,
    haccpClosingBridge.closingChecklistStatus,
    haccpClosingBridge.correctiveActionCount,
    haccpClosingBridge.loggedAssetCount,
    haccpClosingBridge.missingAssetCount,
    haccpClosingBridge.outOfRangeAssetCount,
    haccpOverrideEnabled,
    haccpOverrideNote,
    restaurantId,
    todayISO,
  ]);

  useEffect(() => {
    let cancelled = false;

    async function loadDepartments() {
      if (!restaurantId) {
        setReorderDepartments([]);
        setReorderDepartmentsError(null);
        setLoadingReorderDepartments(false);
        return;
      }

      setLoadingReorderDepartments(true);
      setReorderDepartmentsError(null);

      const { data, error } = await supabase
        .from("ops_departments")
        .select("id,name")
        .eq("restaurant_id", restaurantId)
        .order("name", { ascending: true });

      if (cancelled) return;

      if (error) {
        setReorderDepartments([]);
        setReorderDepartmentsError("Impossibile leggere i reparti operativi.");
        setLoadingReorderDepartments(false);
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

      setReorderDepartments(nextDepartments);
      setLoadingReorderDepartments(false);
    }

    void loadDepartments();

    return () => {
      cancelled = true;
    };
  }, [restaurantId]);

  useEffect(() => {
    let cancelled = false;

    async function loadHaccpClosingBridge() {
      if (!restaurantId) {
        setHaccpClosingBridge({
          closingChecklistStatus: "missing",
          assetCount: 0,
          loggedAssetCount: 0,
          missingAssetCount: 0,
          outOfRangeAssetCount: 0,
          correctiveActionCount: 0,
          loading: false,
          error: null,
        });
        return;
      }

      setHaccpClosingBridge((prev) => ({
        ...prev,
        loading: true,
        error: null,
      }));

      try {
        const startIso = `${todayISO}T00:00:00`;
        const endIso = `${addDaysISO(todayISO, 1)}T00:00:00`;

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
          .eq("code", "closing")
          .eq("is_active", true)
          .or(`restaurant_id.eq.${restaurantId},restaurant_id.is.null`)
          .order("restaurant_id", { ascending: false })
          .limit(1);

        if (checklistError) throw checklistError;

        const checklistRaw = Array.isArray(checklistData)
          ? checklistData[0]
          : null;

        let closingChecklistStatus: HaccpChecklistProgress = "missing";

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
            .eq("run_date", todayISO)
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
              closingChecklistStatus = "completed";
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

              closingChecklistStatus = answeredCount > 0 ? "open" : "missing";
            }
          }
        }

        if (cancelled) return;

        setHaccpClosingBridge({
          closingChecklistStatus,
          assetCount: assets.length,
          loggedAssetCount: loggedAssetIds.length,
          missingAssetCount,
          outOfRangeAssetCount,
          correctiveActionCount,
          loading: false,
          error: null,
        });
      } catch (error: unknown) {
        if (cancelled) return;

        const message =
          error instanceof Error
            ? error.message
            : "Impossibile leggere lo stato HACCP di chiusura.";

        setHaccpClosingBridge({
          closingChecklistStatus: "missing",
          assetCount: 0,
          loggedAssetCount: 0,
          missingAssetCount: 0,
          outOfRangeAssetCount: 0,
          correctiveActionCount: 0,
          loading: false,
          error: message,
        });
      }
    }

    void loadHaccpClosingBridge();

    return () => {
      cancelled = true;
    };
  }, [restaurantId, todayISO]);

  const reorderDepartmentNames = useMemo(
    () => reorderDepartments.map((dept) => dept.name),
    [reorderDepartments],
  );

  const reorderIntroText = useMemo(() => {
    if (loadingReorderDepartments || reorderDepartmentNames.length === 0) {
      return "Raccolta centralizzata del riordino dei reparti configurati, così chi gestisce acquisti o magazzino trova tutto in un solo foglio ordinato.";
    }

    return `Raccolta centralizzata del riordino per ${reorderDepartmentNames.join(", ")}, così chi gestisce acquisti o magazzino trova tutto in un solo foglio ordinato.`;
  }, [loadingReorderDepartments, reorderDepartmentNames]);

  const serviceOrderPills = useMemo(() => {
    const base = reorderDepartmentNames.slice(0, 4);
    if (base.length > 0) return [...base, "Priorità", "Persone coinvolte"];
    return ["Reparti", "Priorità", "Persone coinvolte"];
  }, [reorderDepartmentNames]);

  const haccpClosingUi = useMemo(
    () => checklistStatusUi(haccpClosingBridge.closingChecklistStatus),
    [haccpClosingBridge.closingChecklistStatus],
  );

  const haccpReadinessTone = useMemo(
    () => getHaccpReadinessTone(haccpClosingBridge),
    [haccpClosingBridge],
  );

  const haccpReadinessLabel = useMemo(
    () => getHaccpReadinessLabel(haccpClosingBridge),
    [haccpClosingBridge],
  );

  const completionItems = useMemo(
    () => [
      {
        key: "closure" as const,
        label: "Locale, sala e chiusura base",
        done: directorChecks.closure,
      },
      {
        key: "operations" as const,
        label: "Ordini, riordini e lavoro per domani",
        done: directorChecks.operations,
      },
      {
        key: "handover" as const,
        label: "Debrief e passaggio consegne",
        done: directorChecks.handover,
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
            <ServiceClosureRadar
              departmentCount={reorderDepartmentNames.length}
              departmentsLoading={loadingReorderDepartments}
              departmentsError={reorderDepartmentsError}
              haccpState={haccpClosingBridge}
            />

            <section className="grid grid-cols-1 gap-5 xl:grid-cols-2">
              <StepPanel
                icon={Store}
                title="Chiudi il locale, non solo la pagina"
                description="Prima di tutto devi capire se il locale è davvero in sicurezza e pulito: ultimi tavoli, ripristino sala, aree clienti, materiali e basi del turno successivo."
                bullets={[
                  "Controlla ultimi tavoli, sala e aree clienti",
                  "Verifica ripristino base, lavaggi e materiali di servizio",
                  "Chiudi ciò che non deve restare sospeso a locale vuoto",
                ]}
                primaryActionLabel="Apri gestione tavoli"
                primaryHref="/admin/tables/advanced-page"
              />

              <StepPanel
                icon={Package}
                title="Lascia lavoro chiaro per domani"
                description="Chiudere bene non vuol dire solo spegnere. Vuol dire lasciare chiaro cosa comprare, cosa fare, cosa mandare ai reparti e cosa non deve essere dimenticato."
                bullets={[
                  "Verifica service orders, riordini e reparti",
                  "Lascia indicazioni operative per il giorno dopo",
                  "Non duplicare flussi già vivi: apri i moduli giusti",
                ]}
                primaryActionLabel="Apri centro riordini"
                primaryHref={reorderCenterHref}
                secondaryActionLabel="Apri ordini di servizio"
                secondaryHref="/admin/service-orders"
              />

              <StepPanel
                icon={Briefcase}
                title="Debrief e consegne"
                description="Dopo il concreto, devi lasciare memoria utile: cosa è successo, cosa non va ripetuto, chi arriva domani e cosa deve sapere senza indovinare."
                bullets={[
                  "Chiudi il debrief del turno",
                  "Scrivi un passaggio consegne utile davvero",
                  "Lascia priorità e attenzioni per il prossimo servizio",
                ]}
                primaryActionLabel="Vai a debrief e consegne"
                primaryHref="/admin/service/end?step=handover"
              />

              <StepPanel
                icon={ShieldCheck}
                title="HACCP finale"
                description="HACCP in chiusura conta, ma non deve schiacciare tutta la pagina. Qui lo leggi come controllo specialistico finale prima di archiviare la giornata."
                bullets={[
                  "Verifica checklist chiusura e temperature del giorno",
                  "Chiudi eventuali fuori range o mancanze",
                  "Prendi in carico ciò che deve restare tracciato",
                ]}
                primaryActionLabel="Apri centro HACCP"
                primaryHref={haccpHubHref}
              />
            </section>

            <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-5 shadow-[0_20px_70px_rgba(0,0,0,0.25)] backdrop-blur">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div>
                  <div className="flex items-center gap-2 text-sm font-semibold text-white">
                    <Sparkles className="h-4 w-4 text-violet-300" />
                    Assistente e Docs
                  </div>
                  <div className="mt-1 max-w-3xl text-sm text-white/65">
                    Se vuoi una rilettura veloce di fine turno, puoi farti
                    preparare il passaggio consegne o una sintesi del lavoro da
                    lasciare pronto per domani.
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <ActionChip
                    icon={BookOpen}
                    label="Apri procedura"
                    onClick={() =>
                      openDocs(
                        "Procedura operativa di fine servizio, chiusura turno e passaggio consegne",
                      )
                    }
                  />
                  <ActionChip
                    icon={MessageCircle}
                    label="Chiedi all’assistente"
                    onClick={() =>
                      openAssistant(
                        "Aiutami a chiudere il servizio in modo ordinato: dimmi priorità, controlli finali, passaggio consegne e cosa verificare prima di domani.",
                      )
                    }
                  />
                </div>
              </div>
            </section>
          </div>
        );

      case "closure":
        return (
          <div className="space-y-5">
            <StepPanel
              icon={UtensilsCrossed}
              title="Chiudi sala, locale e basi operative"
              description="Questo è il primo passaggio reale della chiusura: ultimi tavoli, riordino sala, aree clienti, ripristino materiali e controllo che il locale non stia lasciando problemi al turno di domani."
              statusLabel={
                directorChecks.closure ? "Controllato" : "Da verificare"
              }
              statusTone={directorChecks.closure ? "ok" : "warn"}
              bullets={[
                "Gestisci gli ultimi tavoli senza lasciare code operative",
                "Verifica riordino sala, aree clienti, bagni e spazi sensibili",
                "Controlla lavaggi, ripristino base e materiali del servizio",
              ]}
              primaryActionLabel="Apri gestione tavoli"
              primaryHref="/admin/tables/advanced-page"
            >
              <StepChecklistToggle
                checked={directorChecks.closure}
                onChange={(next) => setDirectorCheck("closure", next)}
                label="Segna chiusura locale verificata"
                hint="Usa questa spunta quando locale, sala e basi di chiusura non stanno lasciando problemi aperti per domani."
              />
            </StepPanel>
          </div>
        );

      case "operations":
        return (
          <div className="space-y-5">
            <StepPanel
              icon={ListTodo}
              title="Ordini di servizio per il prossimo turno"
              description="Qui non devi riscrivere il mondo. Devi usare i flussi vivi per lasciare istruzioni pratiche, priorità e invii utili al giorno dopo."
              statusLabel={
                directorChecks.operations ? "Controllato" : "Da verificare"
              }
              statusTone={directorChecks.operations ? "ok" : "warn"}
              bullets={[
                "Verifica service orders e ciò che va affidato al turno successivo",
                "Controlla riordini reparti e priorità magazzino/acquisti",
                "Usa stampa e invio reparti senza duplicare logiche già vive",
              ]}
              primaryActionLabel="Apri ordini di servizio"
              primaryHref="/admin/service-orders"
              secondaryActionLabel="Apri centro riordini"
              secondaryHref={reorderCenterHref}
            >
              <div className="grid grid-cols-1 gap-5">
                <div className="rounded-2xl border border-white/6 bg-black/20 p-4">
                  <div className="mb-3 flex flex-wrap items-center gap-2">
                    {serviceOrderPills.map((label) => (
                      <TinyPill key={label} label={label} />
                    ))}
                  </div>

                  <div className="rounded-2xl border border-amber-400/15 bg-amber-500/5 p-4 text-sm leading-6 text-amber-100/90">
                    Il cuore operativo è già vivo nei moduli reali. Qui leggi il
                    senso del passaggio e apri i collegamenti giusti senza
                    costruire un doppione dentro la pagina di chiusura.
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2">
                    <ActionChip
                      icon={Printer}
                      label="Stampa A4 ordini"
                      href={staffServiceOrdersPrintHref}
                    />
                    <ActionChip
                      icon={MessageCircle}
                      label="Apri invio reparti"
                      href={staffServiceOrdersHref}
                    />
                    <ActionChip
                      icon={Send}
                      label="Apri lista staff service orders"
                      href={staffServiceOrdersHref}
                    />
                  </div>
                </div>

                <ReorderDispatchPanel />

                <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-5 shadow-[0_20px_70px_rgba(0,0,0,0.25)] ring-1 ring-cyan-500/20 backdrop-blur">
                  <div className="flex items-start gap-4">
                    <div className="rounded-2xl bg-cyan-500/15 p-3 text-cyan-300">
                      <Package className="h-5 w-5" />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-semibold text-white">
                          Riordino reparti
                        </h3>
                        <span className="rounded-full border border-cyan-400/20 bg-cyan-500/15 px-2.5 py-1 text-[11px] font-medium text-cyan-200">
                          Ponte operativo
                        </span>
                      </div>
                      <p className="mt-1 text-sm text-white/60">
                        {reorderIntroText}
                      </p>
                    </div>
                  </div>

                  <div className="mt-5 rounded-2xl border border-cyan-400/15 bg-cyan-500/5 p-4 text-sm leading-6 text-cyan-100/90">
                    I reparti mostrati qui sono reali, ma il lavoro vero resta
                    il centro riordini e il pannello dispatch già collegato.
                  </div>

                  <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
                    {loadingReorderDepartments ? (
                      <div className="rounded-2xl border border-white/6 bg-black/20 p-4 text-sm text-white/70 md:col-span-2 xl:col-span-4">
                        Caricamento reparti reali...
                      </div>
                    ) : reorderDepartments.length > 0 ? (
                      reorderDepartments.map((dept) => (
                        <div
                          key={dept.id}
                          className="rounded-2xl border border-white/6 bg-black/20 p-4"
                        >
                          <div className="text-sm font-semibold text-white">
                            {dept.name}
                          </div>
                          <textarea
                            readOnly
                            className="mt-3 min-h-[120px] w-full rounded-2xl border border-neutral-700 bg-neutral-900/70 px-3 py-3 text-sm text-white/70 outline-none placeholder:text-neutral-500"
                            placeholder={reorderPlaceholderForDepartment(
                              dept.name,
                            )}
                          />
                        </div>
                      ))
                    ) : (
                      <div className="rounded-2xl border border-white/6 bg-black/20 p-4 text-sm text-white/70 md:col-span-2 xl:col-span-4">
                        Nessun reparto configurato. Quando i reparti reali
                        saranno presenti, il foglio unico li mostrerà qui in
                        automatico.
                      </div>
                    )}
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2">
                    <ActionChip
                      icon={Printer}
                      label="Genera foglio A4"
                      href={reorderPrintHref}
                    />
                    <ActionChip
                      icon={MessageCircle}
                      label="Apri centro riordini"
                      href={reorderCenterHref}
                    />
                  </div>
                </section>

                <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-5 shadow-[0_20px_70px_rgba(0,0,0,0.25)] ring-1 ring-violet-500/20 backdrop-blur">
                  <div className="flex items-start gap-4">
                    <div className="rounded-2xl bg-violet-500/15 p-3 text-violet-300">
                      <MessagesSquare className="h-5 w-5" />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-semibold text-white">
                          Invio link reparti
                        </h3>
                        <span className="rounded-full border border-violet-400/20 bg-violet-500/15 px-2.5 py-1 text-[11px] font-medium text-violet-200">
                          Flusso disponibile
                        </span>
                      </div>
                      <p className="mt-1 text-sm text-white/60">
                        Da qui il direttore entra nel flusso rapido per scegliere
                        reparto, persona giusta del turno e inviare il link
                        compilabile dal telefono.
                      </p>
                    </div>
                  </div>

                  <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-[1.3fr_0.9fr]">
                    <div className="rounded-2xl border border-white/6 bg-black/20 p-4">
                      <div className="mb-3 flex flex-wrap items-center gap-2">
                        <TinyPill label="Link reparto" />
                        <TinyPill label="Telefono" />
                        <TinyPill label="WhatsApp" />
                        <TinyPill label="Risposta reparto" />
                        <TinyPill label="Centro controllo" />
                      </div>

                      <div className="space-y-2">
                        {[
                          "Scegli il reparto da coinvolgere",
                          "Scegli la persona reale del turno",
                          "Genera il link compilabile",
                          "Invia il link su WhatsApp",
                          "Ricevi il ritorno reparto nel dettaglio ordine",
                        ].map((item) => (
                          <div
                            key={item}
                            className="flex items-start gap-3 rounded-2xl border border-white/6 bg-white/[0.03] px-3 py-2.5"
                          >
                            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-violet-300" />
                            <span className="text-sm text-white/80">{item}</span>
                          </div>
                        ))}
                      </div>

                      <div className="mt-4 flex flex-wrap gap-2">
                        <Link
                          href={staffServiceOrdersHref}
                          className="inline-flex items-center gap-2 rounded-2xl border border-violet-400/20 bg-violet-500/10 px-4 py-3 text-sm font-semibold text-violet-100 transition hover:bg-violet-500/15"
                        >
                          <Smartphone className="h-4 w-4" />
                          Apri invio link reparti
                          <ArrowRight className="h-4 w-4" />
                        </Link>

                        <Link
                          href="/admin/service-orders"
                          className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm font-medium text-white/80 transition hover:bg-white/10 hover:text-white"
                        >
                          <ClipboardList className="h-4 w-4" />
                          Vedi ordini di servizio
                        </Link>
                      </div>
                    </div>

                    <div className="rounded-2xl border border-white/6 bg-white/[0.03] p-4">
                      <div className="flex items-center gap-2 text-sm font-semibold text-white">
                        <UserRound className="h-4 w-4 text-violet-300" />
                        Uso rapido consigliato
                      </div>

                      <div className="mt-3 space-y-3 text-sm text-white/75">
                        <div className="rounded-2xl border border-white/6 bg-black/20 p-3">
                          Apri la lista reparti del giorno.
                        </div>
                        <div className="rounded-2xl border border-white/6 bg-black/20 p-3">
                          Scegli chi riceve davvero il link, senza mandarlo a
                          chi è di riposo.
                        </div>
                        <div className="rounded-2xl border border-white/6 bg-black/20 p-3">
                          Invia e raccogli il ritorno reparto senza dare accesso
                          completo al pannello.
                        </div>
                      </div>
                    </div>
                  </div>
                </section>

                <StepChecklistToggle
                  checked={directorChecks.operations}
                  onChange={(next) => setDirectorCheck("operations", next)}
                  label="Segna ordini, riordini e lavoro per domani verificati"
                  hint="Usa questa spunta quando service orders, riordini e invii ai reparti sono stati controllati e non stai lasciando lavoro muto al turno successivo."
                />
              </div>
            </StepPanel>
          </div>
        );

      case "handover":
        return (
          <div className="space-y-5">
            <StepPanel
              icon={Briefcase}
              title="Debrief e passaggio consegne"
              description="Questo passaggio arriva dopo il concreto. Prima chiudi il lavoro, poi lasci memoria utile: cosa è successo, cosa va corretto, cosa chi apre domani deve trovare già chiaro."
              statusLabel={
                directorChecks.handover ? "Controllato" : "Da verificare"
              }
              statusTone={directorChecks.handover ? "ok" : "warn"}
              bullets={[
                "Scrivi cosa è andato bene e cosa va corretto",
                "Lascia priorità vere per il turno successivo",
                "Evita note vaghe: chi apre domani deve capire subito",
              ]}
            >
              <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
                  <label className="text-sm font-semibold text-white">
                    Debrief turno
                  </label>
                  <textarea
                    value={debriefNote}
                    onChange={(e) => setDebriefNote(e.target.value)}
                    placeholder="Cosa è andato bene, cosa è andato male, cosa va ricordato domani..."
                    className="mt-3 min-h-[160px] w-full rounded-2xl border border-white/10 bg-slate-950 px-3 py-3 text-sm text-white outline-none placeholder:text-white/35"
                  />
                </div>

                <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
                  <label className="text-sm font-semibold text-white">
                    Passaggio consegne
                  </label>
                  <textarea
                    value={handoverNote}
                    onChange={(e) => setHandoverNote(e.target.value)}
                    placeholder="Lascia qui le consegne operative per il prossimo turno: priorità, materiali, tavoli, anomalie, reparti..."
                    className="mt-3 min-h-[160px] w-full rounded-2xl border border-white/10 bg-slate-950 px-3 py-3 text-sm text-white outline-none placeholder:text-white/35"
                  />
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                <ActionChip
                  icon={BookOpen}
                  label="Procedura chiusura"
                  onClick={() =>
                    openDocs(
                      "Procedura operativa di fine servizio, chiusura turno e passaggio consegne",
                    )
                  }
                />
                <ActionChip
                  icon={MessageCircle}
                  label="Apri assistente"
                  onClick={() =>
                    openAssistant(
                      "Preparami un passaggio consegne chiaro per il prossimo turno partendo dalle attività di fine servizio.",
                    )
                  }
                />
              </div>

              <div className="mt-4">
                <StepChecklistToggle
                  checked={directorChecks.handover}
                  onChange={(next) => setDirectorCheck("handover", next)}
                  label="Segna debrief e consegne verificati"
                  hint="Usa questa spunta quando hai lasciato una traccia utile e leggibile per chi apre o prosegue il lavoro domani."
                />
              </div>
            </StepPanel>
          </div>
        );

      case "haccp": {
        const haccpClosingItems = haccpClosingBridge.loading
          ? [
              "Lettura in corso dello stato HACCP di chiusura",
              "Checklist chiusura del giorno in caricamento dal modulo reale",
              "Apri il centro HACCP per completare o verificare i controlli finali",
            ]
          : haccpClosingBridge.error
            ? [
                "Stato HACCP di chiusura non leggibile in questo momento",
                "Verifica checklist chiusura e temperature nel centro HACCP",
                "Controlla che run del giorno e dati base siano accessibili",
              ]
            : [
                `Checklist chiusura: ${haccpClosingUi.value}`,
                haccpClosingBridge.assetCount > 0
                  ? `Temperature registrate oggi: ${haccpClosingBridge.loggedAssetCount}/${haccpClosingBridge.assetCount} asset`
                  : "Nessun asset HACCP attivo configurato",
                haccpClosingBridge.outOfRangeAssetCount > 0
                  ? `Asset fuori range da verificare subito: ${haccpClosingBridge.outOfRangeAssetCount}`
                  : "Nessun asset fuori range rilevato",
                haccpClosingBridge.assetCount > 0 &&
                haccpClosingBridge.missingAssetCount > 0
                  ? `Asset senza temperatura del giorno: ${haccpClosingBridge.missingAssetCount}`
                  : "Nessuna temperatura del giorno mancante",
              ];

        return (
          <div className="space-y-5">
            <StepPanel
              icon={ShieldCheck}
              title="Controllo HACCP finale"
              description="Qui fai l'ultimo controllo specialistico prima di archiviare la giornata. HACCP resta importante, ma non deve divorare la logica operativa della chiusura."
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
              bullets={haccpClosingItems}
              primaryActionLabel="Apri centro HACCP"
              primaryHref={haccpHubHref}
            >
              <div className="flex flex-wrap gap-2">
                <ActionChip
                  icon={BookOpen}
                  label="Procedura HACCP"
                  onClick={() =>
                    openDocs(
                      "Procedura operativa di fine servizio, checklist HACCP chiusura e controlli finali del turno.",
                    )
                  }
                />
              </div>

              {haccpClosingBridge.error ? (
                <div className="mt-4 rounded-2xl border border-rose-400/20 bg-rose-500/10 p-4 text-sm text-rose-100">
                  {haccpClosingBridge.error}
                </div>
              ) : null}

              <div className="mt-4">
                <StepChecklistToggle
                  checked={directorChecks.haccp}
                  onChange={(next) => setDirectorCheck("haccp", next)}
                  label="Segna controllo HACCP finale preso in carico"
                  hint="Usa questa spunta quando hai verificato il quadro HACCP di chiusura e sai se il turno è davvero archiviabile oppure richiede presa in carico responsabile."
                />
              </div>
            </StepPanel>
          </div>
        );
      }

      case "confirmation":
        return (
          <div className="space-y-5">
            <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-5 shadow-[0_20px_70px_rgba(0,0,0,0.25)] ring-1 ring-violet-500/20 backdrop-blur">
              <div className="flex items-start gap-4">
                <div className="rounded-2xl bg-violet-500/15 p-3 text-violet-300">
                  <CheckSquare className="h-5 w-5" />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base font-semibold text-white">
                      Riepilogo finale prima della chiusura
                    </h2>
                    <span className="rounded-full border border-violet-400/20 bg-violet-500/15 px-2.5 py-1 text-[11px] font-medium text-violet-200">
                      Controllo finale
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-white/60">
                    Qui rileggi il giro del direttore. La chiusura finale deve
                    arrivare solo dopo aver capito cosa è stato chiuso bene, cosa
                    resta da attenzionare e cosa stai lasciando pronto per
                    domani.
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

            <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-5 shadow-[0_20px_70px_rgba(0,0,0,0.25)] ring-1 ring-violet-500/20 backdrop-blur">
              <div className="flex flex-col gap-4">
                <div className="flex items-start gap-4">
                  <div className="rounded-2xl bg-violet-500/15 p-3 text-violet-300">
                    <Save className="h-5 w-5" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base font-semibold text-white">
                        Conferma reale fine servizio
                      </h2>
                      <span className="rounded-full border border-violet-400/20 bg-violet-500/15 px-2.5 py-1 text-[11px] font-medium text-violet-200">
                        Persistenza attiva
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-white/60">
                      Qui salvi davvero la chiusura del turno. La conferma crea
                      memoria operativa viva sullo shift del giorno, con debrief,
                      passaggio consegne e riepilogo delle verifiche.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
                  <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
                    <label className="text-sm font-semibold text-white">
                      Stato chiusura
                    </label>
                    <select
                      value={closingStatus}
                      onChange={(e) =>
                        setClosingStatus(e.target.value as ClosingStatus)
                      }
                      className="mt-3 w-full rounded-2xl border border-white/10 bg-slate-950 px-3 py-3 text-sm text-white outline-none"
                    >
                      <option value="regolare">Regolare</option>
                      <option value="con_anomalie">Con anomalie</option>
                    </select>

                    <div className="mt-3 text-xs leading-5 text-white/50">
                      Questo valore entra nella memoria operativa della chiusura
                      turno.
                    </div>
                  </div>

                  <div className="rounded-2xl border border-white/10 bg-black/20 p-4 xl:col-span-2">
                    <label className="text-sm font-semibold text-white">
                      Nota responsabile
                    </label>
                    <textarea
                      value={closingNote}
                      onChange={(e) => setClosingNote(e.target.value)}
                      placeholder="Scrivi qui anomalie vere, attenzioni da lasciare o decisioni prese in chiusura..."
                      className="mt-3 min-h-[110px] w-full rounded-2xl border border-white/10 bg-slate-950 px-3 py-3 text-sm text-white outline-none placeholder:text-white/35"
                    />
                  </div>

                  {hasClosingHaccpIssue ? (
                    <div className="rounded-2xl border border-amber-400/20 bg-amber-500/10 p-4 xl:col-span-3">
                      <div className="flex items-start gap-3">
                        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" />
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-semibold text-amber-100">
                            Criticità HACCP ancora aperte in chiusura
                          </div>
                          <div className="mt-1 text-sm leading-6 text-amber-100/85">
                            Puoi comunque chiudere il turno solo se il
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
                              className="mt-1 h-4 w-4 rounded border-white/20 bg-slate-950 text-violet-500"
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
                                placeholder="Scrivi perché stai chiudendo il turno nonostante la criticità HACCP, chi la prende in carico e cosa va fatto dopo..."
                                className="mt-3 min-h-[120px] w-full rounded-2xl border border-white/10 bg-slate-950 px-3 py-3 text-sm text-white outline-none placeholder:text-white/35"
                              />
                              <div className="mt-2 text-xs leading-5 text-white/55">
                                Questa nota è obbligatoria e serve per Director,
                                memoria operativa e follow-up del turno
                                successivo.
                              </div>
                            </div>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  ) : null}
                </div>

                {closingSaveError ? (
                  <div className="rounded-2xl border border-rose-400/20 bg-rose-500/10 p-4 text-sm text-rose-100">
                    {closingSaveError}
                  </div>
                ) : null}

                {closingSaveSuccess ? (
                  <div className="rounded-2xl border border-emerald-400/20 bg-emerald-500/10 p-4 text-sm text-emerald-100">
                    {closingSaveSuccess}
                  </div>
                ) : null}

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => void handleConfirmEnd()}
                    disabled={savingClosing || !restaurantId}
                    className="inline-flex items-center gap-2 rounded-2xl bg-violet-500 px-4 py-3 text-sm font-semibold text-slate-950 transition hover:bg-violet-400 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <Save className="h-4 w-4" />
                    {savingClosing
                      ? "Salvataggio in corso..."
                      : "Conferma fine servizio"}
                  </button>

                  <div className="text-xs text-white/50">
                    Salva su shift del giorno {todayISO} usando la memoria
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
    <main className="min-h-screen bg-[radial-gradient(circle_at_top,rgba(168,85,247,0.10),transparent_28%),radial-gradient(circle_at_right,rgba(59,130,246,0.10),transparent_24%),linear-gradient(to_bottom,#0a0f1c,#090d18,#070b14)] text-white">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8">
        <section className="overflow-hidden rounded-[32px] border border-white/10 bg-white/[0.04] shadow-[0_30px_120px_rgba(0,0,0,0.35)]">
          <div className="relative p-6 sm:p-8 lg:p-10">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(168,85,247,0.16),transparent_24%),radial-gradient(circle_at_bottom_right,rgba(59,130,246,0.14),transparent_24%)]" />

            <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
              <div className="max-w-3xl">
                <div className="inline-flex items-center gap-2 rounded-full border border-violet-400/20 bg-violet-500/10 px-3 py-1.5 text-xs font-semibold text-violet-200">
                  <MoonStar className="h-4 w-4" />
                  Fine servizio
                </div>

                <h1 className="mt-4 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
                  Giro direttivo di chiusura, senza lasciare cose sospese
                </h1>

                <p className="mt-3 max-w-2xl text-sm leading-6 text-white/70 sm:text-base">
                  Questa pagina non deve contenere tutto. Deve guidare il
                  direttore nel percorso corretto: chiusura locale, lavoro per
                  domani, debrief e consegne, HACCP finale e conferma completa di
                  fine servizio.
                </p>
              </div>

              <div className="grid min-w-[260px] grid-cols-1 gap-3 sm:grid-cols-3 lg:w-[360px] lg:grid-cols-1">
                <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
                  <div className="text-xs uppercase tracking-wide text-white/45">
                    Focus
                  </div>
                  <div className="mt-1 text-lg font-semibold text-white">
                    Dopo il picco
                  </div>
                  <div className="mt-1 text-sm text-white/60">
                    Ordine, memoria utile e preparazione del giorno dopo.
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
                    className="mt-1 inline-flex items-center gap-2 text-lg font-semibold text-violet-300 transition hover:text-violet-200"
                  >
                    Gestione tavoli
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <div className="mt-1 text-sm text-white/60">
                    Per controllare ultimi tavoli attivi e chiusura operativa.
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {reorderDepartmentsError ? (
          <section className="rounded-3xl border border-rose-400/20 bg-rose-500/10 p-4 text-sm text-rose-100 shadow-[0_20px_70px_rgba(0,0,0,0.25)]">
            <div className="font-semibold">Attenzione dati operativi</div>
            <div className="mt-1 text-rose-100/85">
              {reorderDepartmentsError} La pagina resta visibile, ma il flusso
              reparti va verificato.
            </div>
          </section>
        ) : null}

        <WizardStepsNav
          steps={endSteps}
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
          steps={endSteps}
          activeStepKey={activeStepKey}
          onChange={setActiveStep}
        />
      </div>
    </main>
  );
}