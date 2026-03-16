//app/admin/service/start/page.tsx
"use client";

import { useCallback, useEffect, useMemo, useState, type ComponentType } from "react";
import Link from "next/link";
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

function ServiceRadar(props: {
  departmentCount: number;
  departmentsLoading: boolean;
  departmentsError: string | null;
}) {
  const departmentStatus = props.departmentsLoading
    ? "Caricamento"
    : props.departmentCount > 0
      ? `${props.departmentCount} reparti`
      : "Nessun reparto";

  const radarState = props.departmentsError
    ? "Verifica dati"
    : props.departmentsLoading
      ? "In aggiornamento"
      : "Struttura pronta";

  const suggestion = props.departmentsError
    ? "Controlla il caricamento dei reparti prima di usare questa pagina come base operativa."
    : props.departmentCount > 0
      ? "Verifica assegnazione tavoli, briefing team e reparti configurati prima dell'apertura."
      : "Configura almeno un reparto operativo per collegare bene riordini, briefing e flusso ordini.";

  return (
    <section className="rounded-3xl border border-white/10 bg-white/[0.04] p-6 shadow-[0_20px_80px_rgba(0,0,0,0.35)]">
      <div className="flex items-start gap-4">
        <div className="rounded-2xl bg-cyan-500/15 p-3 text-cyan-300">
          <Radar className="h-5 w-5" />
        </div>

        <div className="flex-1">
          <h2 className="text-lg font-semibold text-white">Service Radar</h2>
          <p className="text-sm text-white/60">Stato rapido e reale della pagina di apertura.</p>

          <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
            <div className="rounded-xl border border-white/10 bg-black/20 p-3">
              <div className="text-xs text-white/50">Pagina</div>
              <div className="text-lg font-semibold text-white">Pronta</div>
            </div>

            <div className="rounded-xl border border-white/10 bg-black/20 p-3">
              <div className="text-xs text-white/50">Reparti</div>
              <div className="text-lg font-semibold text-white">{departmentStatus}</div>
            </div>

            <div className="rounded-xl border border-white/10 bg-black/20 p-3">
              <div className="text-xs text-white/50">Assistant</div>
              <div className="text-lg font-semibold text-emerald-300">Disponibile</div>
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
            Nota pratica: qui non mostriamo numeri finti. I dati reali arriveranno collegando
            checklist, HACCP, tavoli, briefing e ordini di servizio.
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
            <h2 className="text-lg font-semibold text-white">Service Timeline AI</h2>
            <span className="rounded-full border border-violet-400/20 bg-violet-500/15 px-2.5 py-1 text-[11px] font-medium text-violet-200">
              Flusso pronto
            </span>
          </div>

          <p className="mt-1 text-sm text-white/60">
            La linea operativa del servizio: aiuta il direttore a capire dove si trova il locale,
            cosa manca adesso e cosa lasciare pronto per domani.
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
            <div className="text-sm font-semibold text-white">Perché è forte davvero</div>
            <div className="mt-2 text-sm leading-6 text-white/70">
              L&apos;assistente aiuta chi lavora nella pagina, il Director legge il flusso
              completo, la memoria tiene traccia dei turni, e il locale non si spezza più in
              schermate isolate. Tutto diventa una sola corsia operativa.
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
                Tutti gli inserimenti confluiscono in una pagina centrale unica, filtrabile per
                reparto, urgenza o tipo ordine.
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
              <div className="text-sm font-semibold text-white">Come esce</div>
              <div className="mt-2 text-sm leading-6 text-white/70">
                Stampa A4, WhatsApp, Telegram, vista magazzino e passaggio ordinato per chi fa gli
                acquisti.
              </div>
            </div>
          </div>

          <div className="mt-4 rounded-2xl border border-white/10 bg-black/20 p-4 text-sm leading-6 text-white/70">
            La formula giusta è questa:{" "}
            <span className="font-semibold text-white">input per reparto</span>,
            <span className="font-semibold text-white"> foglio unico centrale</span>,
            <span className="font-semibold text-white"> output stampabile e condivisibile</span>.
            Così non si perdono pezzi, non si creano doppioni e il magazzino lavora con un solo
            foglio pulito.
          </div>
        </div>
      </div>
    </section>
  );
}

export default function ServiceStartPage() {
  const { restaurantId } = useRestaurantStore();
  const [departments, setDepartments] = useState<DepartmentRow[]>([]);
  const [departmentsLoading, setDepartmentsLoading] = useState(true);
  const [departmentsError, setDepartmentsError] = useState<string | null>(null);

  const [openingStatus, setOpeningStatus] = useState<OpeningStatus>("regolare");
  const [openingNote, setOpeningNote] = useState("");
  const [briefingNote, setBriefingNote] = useState("");
  const [savingOpening, setSavingOpening] = useState(false);
  const [openingSaveError, setOpeningSaveError] = useState<string | null>(null);
  const [openingSaveSuccess, setOpeningSaveSuccess] = useState<string | null>(null);

  const serviceDate = useMemo(() => getRomeISODate(), []);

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

      const openingSummary =
        openingStatus === "con_anomalie"
          ? "Inizio servizio confermato con anomalie."
          : "Inizio servizio confermato regolarmente.";

      const openingDetails = [
        `Stato apertura: ${openingStatus === "con_anomalie" ? "con anomalie" : "regolare"}.`,
        cleanOpeningNote ? `Nota responsabile: ${cleanOpeningNote}` : "",
      ]
        .filter(Boolean)
        .join("\n");

      const memoryRows = [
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
  }, [briefingNote, openingNote, openingStatus, restaurantId, serviceDate]);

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

  const departmentNames = useMemo(() => departments.map((dept) => dept.name), [departments]);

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
                  Questa pagina sarà il punto operativo del direttore prima del servizio:
                  controlli rapidi, prenotazioni da assegnare, briefing team, HACCP apertura
                  e anomalie da risolvere prima di partire.
                </p>
              </div>

              <div className="grid min-w-[260px] grid-cols-1 gap-3 sm:grid-cols-3 lg:w-[360px] lg:grid-cols-1">
                <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
                  <div className="text-xs uppercase tracking-wide text-white/45">Stato</div>
                  <div className="mt-1 text-lg font-semibold text-white">Struttura operativa pronta</div>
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

        <ServiceRadar
          departmentCount={departmentNames.length}
          departmentsLoading={departmentsLoading}
          departmentsError={departmentsError}
        />

        <ServiceTimelineAI />

        <UnifiedOrdersHub
          departmentNames={departmentNames}
          departmentsLoading={departmentsLoading}
        />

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
            icon={ShieldCheck}
            title="HACCP apertura"
            subtitle="La sicurezza resta nel flusso."
            tone="emerald"
            items={[
              "Checklist apertura",
              "Temperature giornaliere",
              "Eventuali note obbligatorie",
              "Collegamento run HACCP",
            ]}
            badgeLabel="Da collegare"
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

          <BlockCard
            icon={AlertTriangle}
            title="Chiusura apertura"
            subtitle="Conferma finale prima di partire."
            tone="rose"
            items={[
              "Stato finale",
              "Nota responsabile",
              "Conferma inizio servizio",
              "Memoria operativa futura",
            ]}
            badgeLabel="Da rendere attivo"
          />
        </section>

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
                  sullo shift del giorno e può includere anche un briefing testuale rapido.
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
                  Se compili questo campo, viene salvato come briefing testuale sullo shift del
                  giorno.
                </div>
              </div>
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
      </div>
    </main>
  );
}