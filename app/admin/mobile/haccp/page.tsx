"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  MessageCircle,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Thermometer,
  X,
} from "lucide-react";

import { MobileQuickNav } from "../_components/MobileQuickNav";
import { NoraMobilePromptLink } from "../_components/NoraMobilePromptLink";
import { useActiveRestaurantDisplayName } from "../_components/useActiveRestaurantDisplayName";

type ChecklistSummary = {
  title: string;
  total: number;
  answered: number;
  failedCritical: number;
  label: string;
  complete: boolean;
};

type TemperatureItem = {
  id: string;
  label: string;
  location: string;
  assetType: string;
  minTempC: number | null;
  maxTempC: number | null;
  logged: boolean;
  latestTemperatureC: number | null;
  measuredAt: string;
  outOfRange: boolean;
  notes: string;
  correctiveAction: string;
};

type CleaningItem = {
  id: string;
  taskName: string;
  frequency: string;
  preferredTime: string;
  requiresNote: boolean;
  done: boolean;
  ok: boolean | null;
  note: string;
};

type MobileHaccpResponse = {
  ok: boolean;
  date?: string;
  summary?: {
    assets: number;
    temperaturesLogged: number;
    temperaturesMissing: number;
    temperaturesOutOfRange: number;
    cleaningTasks: number;
    cleaningDone: number;
    cleaningIssues: number;
    opening: ChecklistSummary;
    closing: ChecklistSummary;
    deliveries: number;
    openedDeliveries: number;
    submittedDeliveries: number;
    criticalCount: number;
    missingCount: number;
    nextAction: string;
  };
  temperatureItems?: TemperatureItem[];
  cleaningItems?: CleaningItem[];
  error?: string;
};

type DetailTarget =
  | { kind: "temperature"; item: TemperatureItem }
  | { kind: "cleaning"; item: CleaningItem }
  | null;

const filters = [
  { id: "all", label: "Tutto" },
  { id: "missing", label: "Mancanti" },
  { id: "critical", label: "Critici" },
  { id: "done", label: "Fatti" },
] as const;

type Filter = (typeof filters)[number]["id"];

function todayRomeIso() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Rome",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function isDateIso(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function isFilter(value: string): value is Filter {
  return filters.some((item) => item.id === value);
}

function formatDateTime(value: string) {
  if (!value) return "Non registrato";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("it-IT", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function formatTemp(value: number | null) {
  return typeof value === "number" ? `${value.toFixed(1)} °C` : "N/D";
}

function checklistTone(checklist: ChecklistSummary | undefined) {
  if (checklist?.failedCritical) return "border-rose-200 bg-rose-50 text-rose-800";
  if (checklist?.complete) return "border-emerald-200 bg-emerald-50 text-emerald-800";
  if ((checklist?.answered ?? 0) > 0) return "border-amber-200 bg-amber-50 text-amber-900";
  return "border-slate-200 bg-slate-100 text-slate-700";
}

function buildNoraPrompt(response: MobileHaccpResponse) {
  const summary = response.summary;
  if (!summary) return "Controlliamo lo stato HACCP da telefono.";

  return [
    `Controlliamo HACCP del ${response.date || "giorno corrente"}.`,
    `Temperature: ${summary.temperaturesLogged}/${summary.assets}.`,
    summary.temperaturesMissing ? `Mancano ${summary.temperaturesMissing} temperature.` : "",
    summary.temperaturesOutOfRange
      ? `${summary.temperaturesOutOfRange} temperature fuori range.`
      : "",
    `Apertura: ${summary.opening.label}.`,
    `Chiusura: ${summary.closing.label}.`,
    summary.cleaningTasks ? `Pulizie: ${summary.cleaningDone}/${summary.cleaningTasks}.` : "",
    "Dimmi la prossima mossa prudente senza salvare nulla.",
  ]
    .filter(Boolean)
    .join(" ");
}

export default function MobileHaccpPage() {
  const restaurantDisplayName = useActiveRestaurantDisplayName();
  const [date, setDate] = useState(todayRomeIso());
  const [data, setData] = useState<MobileHaccpResponse>({ ok: false });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [detail, setDetail] = useState<DetailTarget>(null);

  const loadHaccp = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const params = new URLSearchParams({ date });
      const response = await fetch(`/api/admin/mobile/haccp?${params.toString()}`, {
        cache: "no-store",
      });
      const payload = (await response.json()) as MobileHaccpResponse;

      if (!response.ok || !payload.ok) {
        throw new Error(payload.error || "HACCP mobile non disponibile.");
      }

      setData(payload);
    } catch (err) {
      setData({ ok: false });
      setError(err instanceof Error ? err.message : "HACCP mobile non disponibile.");
    } finally {
      setLoading(false);
    }
  }, [date]);

  useEffect(() => {
    void loadHaccp();
  }, [loadHaccp]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const requestedDate = params.get("date") || "";
    const requestedFilter = params.get("filter") || "";

    if (isDateIso(requestedDate)) setDate(requestedDate);
    if (isFilter(requestedFilter)) setFilter(requestedFilter);
  }, []);

  const summary = data.summary;
  const temperatureItems = useMemo(() => data.temperatureItems ?? [], [data.temperatureItems]);
  const cleaningItems = useMemo(() => data.cleaningItems ?? [], [data.cleaningItems]);
  const criticalCount = summary?.criticalCount ?? 0;
  const missingCount = summary?.missingCount ?? 0;

  const visibleTemperatures = useMemo(() => {
    return temperatureItems.filter((item) => {
      if (filter === "missing") return !item.logged;
      if (filter === "critical") return item.outOfRange;
      if (filter === "done") return item.logged && !item.outOfRange;
      return true;
    });
  }, [filter, temperatureItems]);

  const visibleCleaning = useMemo(() => {
    return cleaningItems.filter((item) => {
      if (filter === "missing") return !item.done;
      if (filter === "critical") return item.ok === false;
      if (filter === "done") return item.done && item.ok !== false;
      return true;
    });
  }, [cleaningItems, filter]);

  return (
    <main className="mx-auto flex min-h-[100dvh] w-full max-w-3xl flex-col bg-[#F6F8F7] text-[#172026]">
      <header className="sticky top-0 z-20 border-b border-[#DDE5E1] bg-[#071012] px-4 pb-4 pt-4 text-white shadow-lg shadow-black/15">
        <div className="flex items-center justify-between gap-3">
          <Link
            href="/admin/mobile"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.08] active:bg-white/[0.14]"
            aria-label="Torna al mobile hub"
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>

          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold uppercase tracking-[0.18em] text-[#8DE7D7]">
              {restaurantDisplayName}
            </p>
            <h1 className="mt-1 truncate text-2xl font-bold">HACCP</h1>
          </div>

          <button
            type="button"
            onClick={() => void loadHaccp()}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.08] active:bg-white/[0.14]"
            aria-label="Aggiorna HACCP"
          >
            <RefreshCw className={`h-5 w-5 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>

        <div className="mt-4 flex items-center gap-2 rounded-2xl bg-white/[0.08] px-3 py-2 text-sm text-white/78">
          <ShieldCheck className="h-4 w-4 text-[#8DE7D7]" />
          <span>Controlli del giorno, senza salvataggi automatici</span>
        </div>
      </header>

      <MobileQuickNav />

      <section className="space-y-3 border-b border-[#E7ECE9] bg-white px-4 py-3">
        <label className="flex min-h-12 items-center gap-2 rounded-2xl border border-[#DDE5E1] bg-[#F8FAF9] px-3">
          <CalendarDays className="h-5 w-5 text-[#155E63]" />
          <span className="sr-only">Data HACCP</span>
          <input
            type="date"
            value={date}
            onChange={(event) => setDate(event.target.value || todayRomeIso())}
            className="min-w-0 flex-1 bg-transparent text-base font-black text-[#172026] outline-none"
          />
        </label>

        <div className="flex gap-2 overflow-x-auto pb-1">
          <div className="rounded-2xl bg-[#0B3B3F] px-4 py-3 text-white">
            <div className="text-xl font-bold">{summary?.assets ?? 0}</div>
            <div className="text-xs font-semibold text-white/74">Asset</div>
          </div>
          <div className="rounded-2xl bg-[#FFF3D7] px-4 py-3 text-[#8A5300]">
            <div className="text-xl font-bold">{missingCount}</div>
            <div className="text-xs font-semibold">Mancanti</div>
          </div>
          <div className="rounded-2xl bg-[#FFE8E8] px-4 py-3 text-[#9B1C1C]">
            <div className="text-xl font-bold">{criticalCount}</div>
            <div className="text-xs font-semibold">Critici</div>
          </div>
          <div className="rounded-2xl bg-[#E9F7F2] px-4 py-3 text-[#155E63]">
            <div className="text-xl font-bold">{summary?.submittedDeliveries ?? 0}</div>
            <div className="text-xs font-semibold">Risposte</div>
          </div>
        </div>
      </section>

      <section className="space-y-3 bg-[#F6F8F7] px-4 py-4">
        <div className="rounded-3xl border border-[#DDE5E1] bg-white p-4 shadow-sm">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#EEFDF8] text-[#155E63]">
              <Sparkles className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="text-base font-black text-[#172026]">
                {summary?.nextAction || "Carico il quadro HACCP"}
              </h2>
              <p className="mt-1 text-sm font-medium leading-5 text-[#66736E]">
                {criticalCount
                  ? "Guarda prima temperature fuori range, pulizie segnate male o checklist critiche."
                  : missingCount
                    ? "Completa i controlli mancanti dalla pagina HACCP completa o chiedi a Nora cosa fare prima."
                    : "Il quadro mobile non mostra criticità aperte per questa data."}
              </p>
            </div>
          </div>
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1">
          {filters.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setFilter(item.id)}
              className={`min-h-10 shrink-0 rounded-full border px-4 text-sm font-bold ${
                filter === item.id
                  ? "border-[#155E63] bg-[#155E63] text-white"
                  : "border-[#DDE5E1] bg-white text-[#52615B]"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </section>

      {error ? (
        <div className="mx-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-4 text-sm font-semibold text-rose-900">
          {error}
        </div>
      ) : null}

      <section className="flex-1 space-y-4 overflow-y-auto px-4 pb-28">
        {loading ? (
          <div className="rounded-3xl border border-[#DDE5E1] bg-white px-4 py-8 text-center text-sm font-semibold text-[#66736E]">
            Carico il quadro HACCP...
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3">
              <div className={`rounded-3xl border p-4 ${checklistTone(summary?.opening)}`}>
                <ClipboardCheck className="h-5 w-5" />
                <p className="mt-2 text-xs font-black uppercase tracking-[0.12em]">
                  Apertura
                </p>
                <p className="mt-1 text-lg font-black">
                  {summary?.opening.label || "Non disponibile"}
                </p>
                <p className="mt-1 text-xs font-semibold">
                  {summary?.opening.answered ?? 0}/{summary?.opening.total ?? 0} punti
                </p>
              </div>
              <div className={`rounded-3xl border p-4 ${checklistTone(summary?.closing)}`}>
                <ClipboardCheck className="h-5 w-5" />
                <p className="mt-2 text-xs font-black uppercase tracking-[0.12em]">
                  Chiusura
                </p>
                <p className="mt-1 text-lg font-black">
                  {summary?.closing.label || "Non disponibile"}
                </p>
                <p className="mt-1 text-xs font-semibold">
                  {summary?.closing.answered ?? 0}/{summary?.closing.total ?? 0} punti
                </p>
              </div>
            </div>

            <div>
              <h2 className="mb-2 text-sm font-black uppercase tracking-[0.14em] text-[#66736E]">
                Temperature
              </h2>
              <div className="space-y-3">
                {visibleTemperatures.length ? (
                  visibleTemperatures.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setDetail({ kind: "temperature", item })}
                      className="w-full rounded-3xl border border-[#DDE5E1] bg-white p-4 text-left shadow-sm active:bg-[#F8FAF9]"
                    >
                      <div className="flex items-start gap-3">
                        <div
                          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${
                            item.outOfRange
                              ? "bg-rose-50 text-rose-700"
                              : item.logged
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-amber-50 text-amber-800"
                          }`}
                        >
                          {item.outOfRange ? (
                            <AlertTriangle className="h-5 w-5" />
                          ) : (
                            <Thermometer className="h-5 w-5" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <h3 className="truncate text-base font-black">{item.label}</h3>
                              <p className="mt-0.5 truncate text-sm font-medium text-[#66736E]">
                                {item.location || "Zona non indicata"}
                              </p>
                            </div>
                            <span
                              className={`shrink-0 rounded-full border px-2.5 py-1 text-xs font-bold ${
                                item.outOfRange
                                  ? "border-rose-200 bg-rose-50 text-rose-800"
                                  : item.logged
                                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                                    : "border-amber-200 bg-amber-50 text-amber-900"
                              }`}
                            >
                              {item.outOfRange ? "Fuori range" : item.logged ? "Registrata" : "Manca"}
                            </span>
                          </div>
                          <div className="mt-3 flex items-center justify-between gap-3">
                            <p className="text-sm font-black text-[#172026]">
                              {item.logged ? formatTemp(item.latestTemperatureC) : "Da rilevare"}
                            </p>
                            <ChevronRight className="h-5 w-5 text-[#A7B2AE]" />
                          </div>
                        </div>
                      </div>
                    </button>
                  ))
                ) : (
                  <div className="rounded-3xl border border-[#DDE5E1] bg-white px-4 py-6 text-center text-sm font-semibold text-[#66736E]">
                    Nessuna temperatura per questo filtro.
                  </div>
                )}
              </div>
            </div>

            <div>
              <h2 className="mb-2 text-sm font-black uppercase tracking-[0.14em] text-[#66736E]">
                Pulizie
              </h2>
              <div className="space-y-3">
                {visibleCleaning.length ? (
                  visibleCleaning.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setDetail({ kind: "cleaning", item })}
                      className="w-full rounded-3xl border border-[#DDE5E1] bg-white p-4 text-left shadow-sm active:bg-[#F8FAF9]"
                    >
                      <div className="flex items-start gap-3">
                        <div
                          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${
                            item.ok === false
                              ? "bg-rose-50 text-rose-700"
                              : item.done
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-amber-50 text-amber-800"
                          }`}
                        >
                          {item.ok === false ? (
                            <AlertTriangle className="h-5 w-5" />
                          ) : (
                            <CheckCircle2 className="h-5 w-5" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <h3 className="truncate text-base font-black">{item.taskName}</h3>
                              <p className="mt-0.5 truncate text-sm font-medium text-[#66736E]">
                                {item.preferredTime || item.frequency || "Orario non indicato"}
                              </p>
                            </div>
                            <span
                              className={`shrink-0 rounded-full border px-2.5 py-1 text-xs font-bold ${
                                item.ok === false
                                  ? "border-rose-200 bg-rose-50 text-rose-800"
                                  : item.done
                                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                                    : "border-amber-200 bg-amber-50 text-amber-900"
                              }`}
                            >
                              {item.ok === false ? "Da verificare" : item.done ? "Fatta" : "Manca"}
                            </span>
                          </div>
                          <div className="mt-3 flex items-center justify-between gap-3">
                            <p className="truncate text-sm font-semibold text-[#66736E]">
                              {item.note || "Nessuna nota"}
                            </p>
                            <ChevronRight className="h-5 w-5 text-[#A7B2AE]" />
                          </div>
                        </div>
                      </div>
                    </button>
                  ))
                ) : (
                  <div className="rounded-3xl border border-[#DDE5E1] bg-white px-4 py-6 text-center text-sm font-semibold text-[#66736E]">
                    Nessuna pulizia per questo filtro.
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </section>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[#DDE5E1] bg-white/96 px-4 py-3 backdrop-blur">
        <div className="mx-auto flex max-w-3xl gap-2 overflow-x-auto">
          <NoraMobilePromptLink
            prompt={buildNoraPrompt(data)}
            source="mobile-haccp"
            className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-2xl bg-[#155E63] px-4 py-3 text-sm font-bold text-white active:bg-[#104E52]"
          >
            <MessageCircle className="h-4 w-4" />
            Chiedi a Nora
          </NoraMobilePromptLink>
          <Link
            href={`/admin/haccp?date=${encodeURIComponent(date)}`}
            className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-2xl border border-[#DDE5E1] bg-white px-4 py-3 text-sm font-bold text-[#172026]"
          >
            <ShieldCheck className="h-4 w-4" />
            Apri HACCP
          </Link>
        </div>
      </div>

      {detail ? (
        <div className="fixed inset-0 z-40 flex items-end bg-black/45">
          <section className="max-h-[78dvh] w-full overflow-y-auto rounded-t-[2rem] bg-white shadow-2xl">
            <div className="sticky top-0 z-10 border-b border-[#EEF0F2] bg-white px-4 pb-3 pt-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-black uppercase tracking-[0.16em] text-[#155E63]">
                    Dettaglio HACCP
                  </p>
                  <h2 className="mt-1 truncate text-2xl font-black text-[#172026]">
                    {detail.kind === "temperature" ? detail.item.label : detail.item.taskName}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setDetail(null)}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#F0F2F5] text-[#52615B]"
                  aria-label="Chiudi dettaglio"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="space-y-4 px-4 pb-28 pt-4">
              <div className="rounded-3xl border border-[#DDE5E1] p-4">
                <h3 className="text-sm font-black uppercase tracking-[0.14em] text-[#66736E]">
                  {detail.kind === "temperature" ? "Temperatura" : "Pulizia"}
                </h3>
                <div className="mt-3 divide-y divide-[#EEF0F2]">
                  {(detail.kind === "temperature"
                    ? [
                        ["Valore", detail.item.logged ? formatTemp(detail.item.latestTemperatureC) : "Da rilevare"],
                        ["Ora", formatDateTime(detail.item.measuredAt)],
                        ["Min", formatTemp(detail.item.minTempC)],
                        ["Max", formatTemp(detail.item.maxTempC)],
                        ["Zona", detail.item.location || "Non indicata"],
                        ["Note", detail.item.notes || "Nessuna nota"],
                        ["Azione correttiva", detail.item.correctiveAction || "Non indicata"],
                      ]
                    : [
                        [
                          "Stato",
                          detail.item.ok === false ? "Da verificare" : detail.item.done ? "Fatta" : "Manca",
                        ],
                        ["Frequenza", detail.item.frequency || "Non indicata"],
                        ["Orario", detail.item.preferredTime || "Non indicato"],
                        ["Nota richiesta", detail.item.requiresNote ? "Si" : "No"],
                        ["Nota", detail.item.note || "Nessuna nota"],
                      ]
                  ).map(([label, value]) => (
                    <div key={label} className="flex items-start justify-between gap-4 py-2">
                      <span className="text-sm font-semibold text-[#66736E]">{label}</span>
                      <span className="max-w-[58%] text-right text-sm font-black text-[#172026]">
                        {value}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>
        </div>
      ) : null}
    </main>
  );
}
