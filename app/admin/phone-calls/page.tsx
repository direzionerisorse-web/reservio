"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock3,
  Headphones,
  Link2,
  MessageSquareText,
  PhoneCall,
  RefreshCw,
  Search,
  UserRound,
  X,
} from "lucide-react";

import {
  phoneIntentLabel,
  phoneRecordingStatusLabel,
  phoneReviewStatusLabel,
} from "@/lib/phone/phone-call-utils";
import type {
  PhoneCallAudit,
  PhoneCallAuditEvent,
  PhoneCallExtractedData,
  PhoneCallIntent,
  PhoneCallReviewStatus,
} from "@/types/phone-call";

type PhoneCallItem = PhoneCallAudit & {
  audio_url?: string | null;
};

type ListResponse = {
  ok: boolean;
  items?: PhoneCallItem[];
  count?: number;
  error?: string;
};

type DetailResponse = {
  ok: boolean;
  item?: PhoneCallItem;
  events?: PhoneCallAuditEvent[];
  error?: string;
};

type Filters = {
  search: string;
  reviewStatus: "all" | PhoneCallReviewStatus;
  detectedIntent: "all" | PhoneCallIntent;
  dateFrom: string;
  dateTo: string;
};

const reviewOptions: Array<{ value: "all" | PhoneCallReviewStatus; label: string }> = [
  { value: "all", label: "Tutti gli stati" },
  { value: "to_review", label: "Da controllare" },
  { value: "linked", label: "Collegate" },
  { value: "resolved", label: "Risolte" },
  { value: "ignored", label: "Ignorate" },
];

const intentOptions: Array<{ value: "all" | PhoneCallIntent; label: string }> = [
  { value: "all", label: "Tutte le chiamate" },
  { value: "reservation_create", label: "Nuova prenotazione" },
  { value: "reservation_update", label: "Modifica prenotazione" },
  { value: "reservation_cancel", label: "Disdetta" },
  { value: "event_quote", label: "Evento o festa" },
  { value: "customer_info", label: "Informazioni" },
  { value: "complaint", label: "Reclamo" },
  { value: "missed_call", label: "Chiamata persa" },
  { value: "other", label: "Altro" },
  { value: "unknown", label: "Da capire" },
];

const quickFilters: Array<{
  label: string;
  patch: Partial<Filters>;
}> = [
  { label: "Tutte", patch: { reviewStatus: "all", detectedIntent: "all", dateFrom: "", dateTo: "" } },
  { label: "Da controllare", patch: { reviewStatus: "to_review" } },
  { label: "Perse", patch: { detectedIntent: "missed_call" } },
  { label: "Prenotazioni", patch: { detectedIntent: "reservation_create" } },
  { label: "Eventi", patch: { detectedIntent: "event_quote" } },
  { label: "Reclami", patch: { detectedIntent: "complaint" } },
  { label: "Risolte", patch: { reviewStatus: "resolved" } },
  { label: "Ignorate", patch: { reviewStatus: "ignored" } },
];

const emptyFilters: Filters = {
  search: "",
  reviewStatus: "all",
  detectedIntent: "all",
  dateFrom: "",
  dateTo: "",
};

function formatDateTime(value: string | null) {
  if (!value) return "Orario non disponibile";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Orario non disponibile";
  return new Intl.DateTimeFormat("it-IT", {
    day: "2-digit",
    month: "2-digit",
    year: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function formatDuration(seconds: number | null) {
  if (!seconds || seconds < 1) return "Durata non indicata";
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  if (minutes < 1) return `${rest}s`;
  return `${minutes}m ${rest.toString().padStart(2, "0")}s`;
}

function compactPhone(value: string | null) {
  return value?.trim() || "Numero non disponibile";
}

function getExtractedData(value: PhoneCallExtractedData | null | undefined): PhoneCallExtractedData {
  return value && typeof value === "object" ? value : {};
}

function statusClasses(status: PhoneCallReviewStatus) {
  if (status === "resolved") return "border-emerald-400/40 bg-emerald-400/10 text-emerald-200";
  if (status === "linked") return "border-cyan-400/40 bg-cyan-400/10 text-cyan-200";
  if (status === "ignored") return "border-slate-500/50 bg-slate-700/30 text-slate-300";
  return "border-amber-300/50 bg-amber-300/10 text-amber-200";
}

function intentClasses(intent: PhoneCallIntent) {
  if (intent === "complaint") return "border-rose-400/40 bg-rose-400/10 text-rose-200";
  if (intent === "event_quote") return "border-violet-400/40 bg-violet-400/10 text-violet-200";
  if (intent.startsWith("reservation")) return "border-emerald-400/40 bg-emerald-400/10 text-emerald-200";
  return "border-slate-500/50 bg-slate-700/30 text-slate-300";
}

function intentShortLabel(intent: PhoneCallIntent) {
  const labels: Record<PhoneCallIntent, string> = {
    unknown: "DA CAPIRE",
    reservation_create: "PRENOTA",
    reservation_update: "MODIFICA",
    reservation_cancel: "DISDETTA",
    event_quote: "EVENTO",
    customer_info: "INFO",
    complaint: "RECLAMO",
    missed_call: "PERSA",
    other: "ALTRO",
  };
  return labels[intent] ?? "DA CAPIRE";
}

function getPriority(item: PhoneCallItem) {
  const data = getExtractedData(item.extracted_data);
  if (item.detected_intent === "complaint" || data.angry_customer) {
    return { label: "Priorita alta", classes: "border-rose-300/50 bg-rose-300/10 text-rose-100" };
  }
  if (item.detected_intent === "missed_call" || item.review_status === "to_review") {
    return { label: "Da gestire", classes: "border-amber-300/50 bg-amber-300/10 text-amber-100" };
  }
  if (item.review_status === "resolved") {
    return { label: "Gestita", classes: "border-emerald-300/40 bg-emerald-300/10 text-emerald-100" };
  }
  return { label: "Priorita media", classes: "border-slate-500/50 bg-slate-700/30 text-slate-200" };
}

function getMissingFields(item: PhoneCallItem) {
  const data = getExtractedData(item.extracted_data);
  const missing: string[] = [];
  if (item.detected_intent !== "missed_call" && !item.transcript_summary && !item.transcript_text) {
    missing.push("trascrizione");
  }
  if (item.detected_intent.startsWith("reservation")) {
    if (!data.date_iso && !data.date_raw) missing.push("data");
    if (!data.time_hhmm && !data.time_raw) missing.push("orario");
    if (!data.pax) missing.push("coperti");
    if (!item.reservation_id) missing.push("prenotazione");
  }
  if (item.detected_intent === "event_quote") {
    if (!data.customer_name) missing.push("referente");
    if (!data.date_iso && !data.date_raw) missing.push("data evento");
    if (!data.pax) missing.push("persone");
    if (!item.event_inquiry_id) missing.push("richiesta evento");
  }
  if (!item.customer_id && (data.customer_name || item.from_number_normalized)) {
    missing.push("cliente");
  }
  return Array.from(new Set(missing)).slice(0, 4);
}

function getSuggestedActions(item: PhoneCallItem) {
  if (item.detected_intent === "event_quote") {
    return ["Verifica richiesta evento", "Prepara bozza", "Richiama"];
  }
  if (item.detected_intent.startsWith("reservation")) {
    return ["Verifica disponibilita", "Prepara bozza", "Richiama"];
  }
  if (item.detected_intent === "complaint") {
    return ["Richiama", "Segna esito", "Tieni in evidenza"];
  }
  if (item.detected_intent === "missed_call") {
    return ["Richiama", "Segna risolta"];
  }
  return ["Controlla", "Richiama", "Segna risolta"];
}

function auditEventLabel(eventType: string) {
  const labels: Record<string, string> = {
    call_received: "Chiamata ricevuta",
    transcription_completed: "Trascrizione completata",
    admin_review_updated: "Stato aggiornato",
    nora_suggestion_created: "Suggerimento Nora",
  };
  return labels[eventType] ?? "Evento registrato";
}

function ExtractedDataBlock({ data }: { data: PhoneCallExtractedData }) {
  const rows = [
    ["Cliente", data.customer_name],
    ["Telefono", data.phone_number],
    ["Data richiesta", data.date_iso || data.date_raw],
    ["Orario", data.time_hhmm || data.time_raw],
    ["Persone", data.pax ? `${data.pax}` : null],
    ["Area", data.area],
    ["Note", data.notes],
  ].flatMap(([label, value]) =>
    typeof value === "string" && value.trim() ? [[label, value] as [string, string]] : [],
  );

  const signals = [
    data.event_request ? "Richiesta evento" : null,
    data.modification_request ? "Modifica richiesta" : null,
    data.cancellation_request ? "Disdetta richiesta" : null,
    data.angry_customer ? "Cliente teso" : null,
    ...(Array.isArray(data.urgency_signals) ? data.urgency_signals : []),
  ].filter((signal): signal is string => typeof signal === "string" && signal.trim().length > 0);

  if (!rows.length && !signals.length) {
    return (
      <p className="rounded-lg border border-white/10 bg-slate-950/60 px-3 py-3 text-sm text-slate-400">
        Nessun dato operativo estratto dalla telefonata.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {rows.map(([label, value]) => (
          <div key={label} className="rounded-lg border border-white/10 bg-slate-950/60 px-3 py-2">
            <p className="text-[11px] uppercase tracking-[0.16em] text-slate-500">{label}</p>
            <p className="mt-1 text-sm text-slate-100">{value}</p>
          </div>
        ))}
      </div>
      {signals.length ? (
        <div className="flex flex-wrap gap-2">
          {signals.map((signal) => (
            <span
              key={signal}
              className="rounded-full border border-amber-300/40 bg-amber-300/10 px-3 py-1 text-xs text-amber-100"
            >
              {signal}
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export default function PhoneCallsPage() {
  const [filters, setFilters] = useState<Filters>(emptyFilters);
  const [items, setItems] = useState<PhoneCallItem[]>([]);
  const [count, setCount] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selected, setSelected] = useState<PhoneCallItem | null>(null);
  const [events, setEvents] = useState<PhoneCallAuditEvent[]>([]);
  const [detailOpen, setDetailOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [detailError, setDetailError] = useState<string | null>(null);

  const buildQuery = useCallback(() => {
    const params = new URLSearchParams();
    params.set("limit", "50");
    if (filters.search.trim()) params.set("search", filters.search.trim());
    if (filters.reviewStatus !== "all") params.set("reviewStatus", filters.reviewStatus);
    if (filters.detectedIntent !== "all") params.set("detectedIntent", filters.detectedIntent);
    if (filters.dateFrom) params.set("dateFrom", filters.dateFrom);
    if (filters.dateTo) params.set("dateTo", filters.dateTo);
    return params;
  }, [filters]);

  const loadList = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/admin/phone-calls?${buildQuery().toString()}`, {
        cache: "no-store",
      });
      const data = (await response.json()) as ListResponse;
      if (!response.ok || !data.ok) {
        throw new Error(data.error || "Registro telefonate non disponibile.");
      }
      const nextItems = Array.isArray(data.items) ? data.items : [];
      setItems(nextItems);
      setCount(typeof data.count === "number" ? data.count : nextItems.length);
      setSelectedId((currentId) => {
        if (!currentId) return nextItems[0]?.id ?? null;
        return nextItems.some((item) => item.id === currentId)
          ? currentId
          : nextItems[0]?.id ?? null;
      });
    } catch (err) {
      setItems([]);
      setCount(0);
      setError(err instanceof Error ? err.message : "Registro telefonate non disponibile.");
    } finally {
      setLoading(false);
    }
  }, [buildQuery]);

  const loadDetail = useCallback(async (id: string) => {
    setDetailLoading(true);
    setDetailError(null);
    try {
      const response = await fetch(`/api/admin/phone-calls/${encodeURIComponent(id)}`, {
        cache: "no-store",
      });
      const data = (await response.json()) as DetailResponse;
      if (!response.ok || !data.ok || !data.item) {
        throw new Error(data.error || "Telefonata non disponibile.");
      }
      setSelected(data.item);
      setEvents(Array.isArray(data.events) ? data.events : []);
    } catch (err) {
      setSelected(null);
      setEvents([]);
      setDetailError(err instanceof Error ? err.message : "Telefonata non disponibile.");
    } finally {
      setDetailLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadList();
  }, [loadList]);

  useEffect(() => {
    if (!selectedId) {
      setSelected(null);
      setEvents([]);
      return;
    }
    void loadDetail(selectedId);
  }, [loadDetail, selectedId]);

  const openCount = useMemo(
    () => items.filter((item) => item.review_status === "to_review").length,
    [items],
  );
  const eventCount = useMemo(
    () => items.filter((item) => item.detected_intent === "event_quote").length,
    [items],
  );
  const missedCount = useMemo(
    () => items.filter((item) => item.detected_intent === "missed_call").length,
    [items],
  );

  const submitFilters = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void loadList();
  };

  const updateReviewStatus = async (reviewStatus: PhoneCallReviewStatus) => {
    if (!selected) return;
    const hasLink = Boolean(selected.customer_id || selected.reservation_id || selected.event_inquiry_id);
    let reviewNote: string | null = null;
    let ignoreReason: string | null = null;

    if (reviewStatus === "ignored") {
      ignoreReason = window.prompt("Motivo per cui vuoi ignorare questa telefonata?")?.trim() || null;
      if (!ignoreReason) return;
    }

    if (reviewStatus === "resolved" && !hasLink) {
      reviewNote = window.prompt("Nota esito per chiuderla senza collegamenti?")?.trim() || null;
      if (!reviewNote) return;
    }

    setSaving(true);
    setDetailError(null);
    try {
      const response = await fetch(`/api/admin/phone-calls/${encodeURIComponent(selected.id)}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          review_status: reviewStatus,
          review_note: reviewNote || undefined,
          ignore_reason: ignoreReason || undefined,
        }),
      });
      const data = (await response.json()) as { ok?: boolean; error?: string };
      if (!response.ok || !data.ok) {
        throw new Error(data.error || "Stato telefonata non aggiornato.");
      }
      await loadDetail(selected.id);
      await loadList();
    } catch (err) {
      setDetailError(err instanceof Error ? err.message : "Stato telefonata non aggiornato.");
    } finally {
      setSaving(false);
    }
  };

  const currentExtractedData = getExtractedData(selected?.extracted_data);
  const selectedMissingFields = selected ? getMissingFields(selected) : [];
  const selectedActions = selected ? getSuggestedActions(selected) : [];

  return (
    <main className="min-h-screen bg-[#060914] px-4 py-6 text-slate-100 md:px-8">
      <header className="mx-auto flex max-w-7xl flex-col gap-4 border-b border-white/10 pb-5 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-cyan-300/30 bg-cyan-300/10 px-3 py-1 text-xs font-medium text-cyan-100">
            <PhoneCall className="h-4 w-4" />
            Registro Telefonate
          </div>
          <h1 className="text-3xl font-semibold tracking-tight text-white md:text-4xl">
            Chiamate ricevute dal locale
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">
            Controlla chiamate, trascrizioni, audio firmato e richieste da gestire. Da qui non si creano
            prenotazioni, clienti o eventi in automatico.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadList()}
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-white/15 bg-slate-900 px-4 py-2 text-sm font-medium text-slate-100 transition hover:border-cyan-300/60 hover:bg-slate-800"
        >
          <RefreshCw className="h-4 w-4" />
          Aggiorna
        </button>
      </header>

      <section className="mx-auto mt-6 grid max-w-7xl grid-cols-1 gap-3 md:grid-cols-3">
        <div className="rounded-lg border border-white/10 bg-slate-950/70 p-4">
          <p className="text-xs uppercase tracking-[0.18em] text-slate-500">Totale viste</p>
          <p className="mt-2 text-3xl font-semibold text-white">{count}</p>
        </div>
        <div className="rounded-lg border border-amber-300/30 bg-amber-300/10 p-4">
          <p className="text-xs uppercase tracking-[0.18em] text-amber-100/70">Da controllare</p>
          <p className="mt-2 text-3xl font-semibold text-amber-100">{openCount}</p>
        </div>
        <div className="rounded-lg border border-violet-300/30 bg-violet-300/10 p-4">
          <p className="text-xs uppercase tracking-[0.18em] text-violet-100/70">Eventi o feste</p>
          <p className="mt-2 text-3xl font-semibold text-violet-100">{eventCount}</p>
        </div>
      </section>

      <section className="mx-auto mt-3 flex max-w-7xl gap-2 overflow-x-auto pb-1">
        <span className="shrink-0 rounded-full border border-rose-300/40 bg-rose-300/10 px-3 py-1.5 text-xs font-medium text-rose-100">
          {missedCount} perse
        </span>
        {quickFilters.map((filter) => (
          <button
            key={filter.label}
            type="button"
            onClick={() =>
              setFilters((old) => ({
                ...old,
                ...filter.patch,
              }))
            }
            className="shrink-0 rounded-full border border-white/10 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-cyan-300/50 hover:text-white"
          >
            {filter.label}
          </button>
        ))}
      </section>

      <section className="mx-auto mt-3 max-w-7xl rounded-lg border border-violet-300/20 bg-violet-300/10 p-3 text-sm text-violet-50">
        <div className="flex items-start gap-2">
          <MessageSquareText className="mt-0.5 h-4 w-4 shrink-0 text-violet-200" />
          <p>
            Nora sintetizza e suggerisce la prossima mossa, ma non collega, non crea e non modifica nulla senza conferma.
          </p>
        </div>
      </section>

      <form
        onSubmit={submitFilters}
        className="mx-auto mt-5 grid max-w-7xl grid-cols-1 gap-3 rounded-lg border border-white/10 bg-slate-950/80 p-4 md:grid-cols-[1.4fr_0.9fr_0.9fr_0.7fr_0.7fr_auto]"
      >
        <label className="flex items-center gap-2 rounded-lg border border-white/10 bg-slate-900 px-3 py-2">
          <Search className="h-4 w-4 text-slate-500" />
          <input
            value={filters.search}
            onChange={(event) => setFilters((old) => ({ ...old, search: event.target.value }))}
            placeholder="Cerca nome, numero, riassunto o trascrizione"
            className="w-full bg-transparent text-sm outline-none placeholder:text-slate-500"
          />
        </label>
        <select
          aria-label="Filtra per stato revisione"
          title="Filtra per stato revisione"
          value={filters.reviewStatus}
          onChange={(event) =>
            setFilters((old) => ({
              ...old,
              reviewStatus: event.target.value as Filters["reviewStatus"],
            }))
          }
          className="rounded-lg border border-white/10 bg-slate-900 px-3 py-2 text-sm outline-none"
        >
          {reviewOptions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <select
          aria-label="Filtra per tipo chiamata"
          title="Filtra per tipo chiamata"
          value={filters.detectedIntent}
          onChange={(event) =>
            setFilters((old) => ({
              ...old,
              detectedIntent: event.target.value as Filters["detectedIntent"],
            }))
          }
          className="rounded-lg border border-white/10 bg-slate-900 px-3 py-2 text-sm outline-none"
        >
          {intentOptions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <input
          type="date"
          aria-label="Data iniziale"
          title="Data iniziale"
          value={filters.dateFrom}
          onChange={(event) => setFilters((old) => ({ ...old, dateFrom: event.target.value }))}
          className="rounded-lg border border-white/10 bg-slate-900 px-3 py-2 text-sm outline-none"
        />
        <input
          type="date"
          aria-label="Data finale"
          title="Data finale"
          value={filters.dateTo}
          onChange={(event) => setFilters((old) => ({ ...old, dateTo: event.target.value }))}
          className="rounded-lg border border-white/10 bg-slate-900 px-3 py-2 text-sm outline-none"
        />
        <button
          type="submit"
          className="inline-flex items-center justify-center rounded-lg bg-cyan-400 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-cyan-300"
        >
          Filtra
        </button>
      </form>

      <section className="mx-auto mt-6 grid max-w-7xl grid-cols-1 gap-5 xl:grid-cols-[0.95fr_1.35fr]">
        <div className="min-h-[520px] rounded-lg border border-white/10 bg-slate-950/70">
          <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
            <h2 className="text-sm font-semibold text-white">Elenco chiamate</h2>
            <span className="text-xs text-slate-500">{items.length} caricate</span>
          </div>

          {loading ? (
            <div className="flex min-h-[420px] items-center justify-center text-sm text-slate-400">
              Caricamento telefonate...
            </div>
          ) : error ? (
            <div className="m-4 rounded-lg border border-rose-400/40 bg-rose-400/10 p-4 text-sm text-rose-100">
              {error}
            </div>
          ) : items.length === 0 ? (
            <div className="flex min-h-[420px] flex-col items-center justify-center px-6 text-center">
              <PhoneCall className="h-8 w-8 text-slate-600" />
              <p className="mt-3 text-sm font-medium text-slate-300">Nessuna telefonata trovata.</p>
              <p className="mt-1 text-xs text-slate-500">Modifica i filtri o controlla dopo il prossimo webhook.</p>
            </div>
          ) : (
            <div className="max-h-[650px] overflow-y-auto p-2">
              {items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(item.id);
                    setDetailOpen(true);
                  }}
                  className={`mb-2 w-full rounded-lg border p-3 text-left transition ${
                    selectedId === item.id
                      ? "border-cyan-300/70 bg-cyan-300/10"
                      : "border-white/10 bg-slate-900/70 hover:border-white/25 hover:bg-slate-900"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-white">
                        {item.caller_name?.trim() || compactPhone(item.from_number_normalized || item.from_number)}
                      </p>
                      <p className="mt-1 text-xs text-slate-400">{compactPhone(item.from_number_normalized || item.from_number)}</p>
                    </div>
                    <span className={`rounded-full border px-2.5 py-1 text-[11px] ${statusClasses(item.review_status)}`}>
                      {phoneReviewStatusLabel(item.review_status)}
                    </span>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2 text-xs">
                    <span className={`rounded-full border px-2.5 py-1 ${intentClasses(item.detected_intent)}`}>
                      {intentShortLabel(item.detected_intent)}
                    </span>
                    <span className={`rounded-full border px-2.5 py-1 ${getPriority(item).classes}`}>
                      {getPriority(item).label}
                    </span>
                    <span className="rounded-full border border-white/10 bg-slate-950 px-2.5 py-1 text-slate-400">
                      {formatDuration(item.duration_seconds)}
                    </span>
                  </div>
                  <p className="mt-3 line-clamp-2 text-sm text-slate-300">
                    {item.transcript_summary || item.transcript_text || "Trascrizione non ancora disponibile."}
                  </p>
                  {getMissingFields(item).length ? (
                    <p className="mt-2 text-xs text-amber-100">
                      Manca: {getMissingFields(item).join(", ")}
                    </p>
                  ) : null}
                  <div className="mt-3 flex flex-wrap gap-2">
                    {getSuggestedActions(item).slice(0, 2).map((action) => (
                      <span
                        key={action}
                        className="rounded-md border border-cyan-300/30 bg-cyan-300/10 px-2.5 py-1 text-xs text-cyan-100"
                      >
                        {action}
                      </span>
                    ))}
                  </div>
                  <p className="mt-3 text-xs text-slate-500">{formatDateTime(item.started_at || item.created_at)}</p>
                </button>
              ))}
            </div>
          )}
        </div>

        <div
          className={`${
            detailOpen ? "fixed inset-0 z-50 overflow-y-auto" : "hidden"
          } min-h-[520px] border border-white/10 bg-slate-950 xl:static xl:z-auto xl:block xl:overflow-visible xl:rounded-lg xl:bg-slate-950/70`}
        >
          <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
            <h2 className="text-sm font-semibold text-white">Dettaglio telefonata</h2>
            <div className="flex items-center gap-2">
              {detailLoading ? <span className="text-xs text-slate-500">Aggiornamento...</span> : null}
              <button
                type="button"
                onClick={() => setDetailOpen(false)}
                className="rounded-lg border border-white/10 bg-slate-900 p-2 text-slate-300 xl:hidden"
                aria-label="Chiudi dettaglio"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {!selectedId ? (
            <div className="flex min-h-[420px] items-center justify-center px-6 text-center text-sm text-slate-400">
              Seleziona una telefonata per leggere dettaglio, trascrizione e audio.
            </div>
          ) : detailError ? (
            <div className="m-4 rounded-lg border border-rose-400/40 bg-rose-400/10 p-4 text-sm text-rose-100">
              {detailError}
            </div>
          ) : selected ? (
            <div className="space-y-5 p-4">
              <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                <div>
                  <p className="text-2xl font-semibold text-white">
                    {selected.caller_name?.trim() || compactPhone(selected.from_number_normalized || selected.from_number)}
                  </p>
                  <p className="mt-1 text-sm text-slate-400">{compactPhone(selected.from_number_normalized || selected.from_number)}</p>
                  <p className="mt-1 text-sm text-slate-500">{formatDateTime(selected.started_at || selected.created_at)}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <span className={`rounded-full border px-3 py-1 text-xs ${statusClasses(selected.review_status)}`}>
                    {phoneReviewStatusLabel(selected.review_status)}
                  </span>
                  <span className={`rounded-full border px-3 py-1 text-xs ${intentClasses(selected.detected_intent)}`}>
                    {phoneIntentLabel(selected.detected_intent)}
                  </span>
                  <span className={`rounded-full border px-3 py-1 text-xs ${getPriority(selected).classes}`}>
                    {getPriority(selected).label}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                <div className="rounded-lg border border-white/10 bg-slate-900/70 p-3">
                  <Clock3 className="h-4 w-4 text-cyan-200" />
                  <p className="mt-2 text-xs uppercase tracking-[0.16em] text-slate-500">Durata</p>
                  <p className="mt-1 text-sm text-slate-100">{formatDuration(selected.duration_seconds)}</p>
                </div>
                <div className="rounded-lg border border-white/10 bg-slate-900/70 p-3">
                  <Headphones className="h-4 w-4 text-cyan-200" />
                  <p className="mt-2 text-xs uppercase tracking-[0.16em] text-slate-500">Audio</p>
                  <p className="mt-1 text-sm text-slate-100">
                    {phoneRecordingStatusLabel(selected.recording_status)}
                  </p>
                </div>
                <div className="rounded-lg border border-white/10 bg-slate-900/70 p-3">
                  <UserRound className="h-4 w-4 text-cyan-200" />
                  <p className="mt-2 text-xs uppercase tracking-[0.16em] text-slate-500">Consenso</p>
                  <p className="mt-1 text-sm text-slate-100">
                    {selected.consent_notice_played ? "Avviso riprodotto" : "Da verificare"}
                  </p>
                </div>
              </div>

              <section className="rounded-lg border border-violet-300/30 bg-violet-300/10 p-4">
                <div className="flex items-start gap-3">
                  <MessageSquareText className="mt-0.5 h-5 w-5 shrink-0 text-violet-200" />
                  <div>
                    <p className="text-sm font-semibold text-violet-50">Nora suggerisce</p>
                    <p className="mt-2 text-sm leading-6 text-violet-50/90">
                      {selected.transcript_summary ||
                        `Nora ha rilevato: ${phoneIntentLabel(selected.detected_intent).toLowerCase()}.`}
                    </p>
                    {selectedMissingFields.length ? (
                      <p className="mt-2 text-sm text-amber-100">
                        Manca: {selectedMissingFields.join(", ")}.
                      </p>
                    ) : (
                      <p className="mt-2 text-sm text-emerald-100">
                        I dati principali sembrano presenti: resta da verificare prima di collegare o chiudere.
                      </p>
                    )}
                    {typeof selected.confidence_score === "number" ? (
                      <p className="mt-2 text-xs text-violet-100/70">
                        Affidabilita lettura: {Math.round(selected.confidence_score * 100)}%, da verificare.
                      </p>
                    ) : null}
                  </div>
                </div>
              </section>

              <section>
                <h3 className="mb-2 text-sm font-semibold text-white">Cosa fare ora</h3>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {selectedActions.map((action) => (
                    <div
                      key={action}
                      className="rounded-lg border border-cyan-300/30 bg-cyan-300/10 px-3 py-2 text-sm font-medium text-cyan-50"
                    >
                      {action}
                    </div>
                  ))}
                </div>
              </section>

              {selected.audio_url ? (
                <details className="rounded-lg border border-white/10 bg-slate-900/70 p-3">
                  <summary className="cursor-pointer text-sm font-medium text-slate-100">
                    Ascolta audio protetto
                  </summary>
                  <audio controls src={selected.audio_url} className="mt-3 w-full" />
                </details>
              ) : (
                <div className="flex items-start gap-2 rounded-lg border border-amber-300/30 bg-amber-300/10 p-3 text-sm text-amber-100">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  Audio non disponibile o non firmabile per questa telefonata.
                </div>
              )}

              <section>
                <h3 className="mb-2 text-sm font-semibold text-white">Riepilogo</h3>
                <p className="rounded-lg border border-white/10 bg-slate-900/70 p-3 text-sm leading-6 text-slate-200">
                  {selected.transcript_summary || "Nessun riepilogo disponibile."}
                </p>
              </section>

              <section>
                <h3 className="mb-2 text-sm font-semibold text-white">Dati rilevati</h3>
                <ExtractedDataBlock data={currentExtractedData} />
              </section>

              <section>
                <h3 className="mb-2 text-sm font-semibold text-white">Collegamenti</h3>
                <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
                  <div className="rounded-lg border border-white/10 bg-slate-900/70 p-3 text-sm">
                    <Link2 className="mb-2 h-4 w-4 text-cyan-200" />
                    <p className="text-slate-500">Cliente</p>
                    <p className="mt-1 text-slate-100">{selected.customer_id ? "Collegato" : "Non collegato"}</p>
                  </div>
                  <div className="rounded-lg border border-white/10 bg-slate-900/70 p-3 text-sm">
                    <Link2 className="mb-2 h-4 w-4 text-cyan-200" />
                    <p className="text-slate-500">Prenotazione</p>
                    <p className="mt-1 text-slate-100">{selected.reservation_id ? "Collegata" : "Non collegata"}</p>
                  </div>
                  <div className="rounded-lg border border-white/10 bg-slate-900/70 p-3 text-sm">
                    <Link2 className="mb-2 h-4 w-4 text-cyan-200" />
                    <p className="text-slate-500">Evento</p>
                    <p className="mt-1 text-slate-100">{selected.event_inquiry_id ? "Collegato" : "Non collegato"}</p>
                  </div>
                </div>
              </section>

              <section>
                <div className="mb-2 flex items-center justify-between gap-3">
                  <h3 className="text-sm font-semibold text-white">Revisione</h3>
                  {saving ? <span className="text-xs text-slate-500">Salvataggio...</span> : null}
                </div>
                <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
                  {(["to_review", "linked", "resolved", "ignored"] as PhoneCallReviewStatus[]).map((status) => (
                    <button
                      key={status}
                      type="button"
                      disabled={saving || selected.review_status === status}
                      onClick={() => void updateReviewStatus(status)}
                      className={`inline-flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-sm transition disabled:cursor-not-allowed disabled:opacity-60 ${statusClasses(status)}`}
                    >
                      {status === "resolved" ? <CheckCircle2 className="h-4 w-4" /> : null}
                      {phoneReviewStatusLabel(status)}
                    </button>
                  ))}
                </div>
              </section>

              <details className="rounded-lg border border-white/10 bg-slate-900/70 p-3" open>
                <summary className="cursor-pointer text-sm font-semibold text-white">Trascrizione</summary>
                <div className="mt-3 max-h-[320px] overflow-y-auto whitespace-pre-wrap rounded-lg border border-white/10 bg-slate-950/70 p-3 text-sm leading-6 text-slate-300">
                  {selected.transcript_text || "Trascrizione non disponibile."}
                </div>
              </details>

              <details className="rounded-lg border border-white/10 bg-slate-900/70 p-3">
                <summary className="cursor-pointer text-sm font-semibold text-white">Timeline</summary>
                {events.length ? (
                  <div className="mt-3 space-y-2">
                    {events.map((event) => (
                      <div
                        key={event.id}
                        className="rounded-lg border border-white/10 bg-slate-950/70 px-3 py-2 text-sm"
                      >
                        <p className="font-medium text-slate-100">{auditEventLabel(event.event_type)}</p>
                        <p className="mt-1 text-xs text-slate-500">{formatDateTime(event.created_at)}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="mt-3 rounded-lg border border-white/10 bg-slate-950/70 px-3 py-3 text-sm text-slate-400">
                    Nessun evento audit visibile per questa telefonata.
                  </p>
                )}
              </details>

              <div className="sticky bottom-0 -mx-4 mt-6 border-t border-white/10 bg-slate-950/95 p-3 backdrop-blur xl:rounded-b-lg">
                <div className="grid grid-cols-3 gap-2">
                  <a
                    href={selected.from_number_normalized ? `tel:${selected.from_number_normalized}` : undefined}
                    className="inline-flex items-center justify-center gap-2 rounded-lg border border-cyan-300/40 bg-cyan-300/10 px-3 py-3 text-sm font-semibold text-cyan-50"
                  >
                    <PhoneCall className="h-4 w-4" />
                    Richiama
                  </a>
                  <button
                    type="button"
                    disabled={saving || selected.review_status === "resolved"}
                    onClick={() => void updateReviewStatus("resolved")}
                    className="rounded-lg border border-emerald-300/40 bg-emerald-300/10 px-3 py-3 text-sm font-semibold text-emerald-50 disabled:opacity-50"
                  >
                    Risolvi
                  </button>
                  <button
                    type="button"
                    disabled={saving || selected.review_status === "ignored"}
                    onClick={() => void updateReviewStatus("ignored")}
                    className="rounded-lg border border-slate-500/60 bg-slate-800 px-3 py-3 text-sm font-semibold text-slate-100 disabled:opacity-50"
                  >
                    Ignora
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex min-h-[420px] items-center justify-center text-sm text-slate-400">
              Caricamento dettaglio...
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
