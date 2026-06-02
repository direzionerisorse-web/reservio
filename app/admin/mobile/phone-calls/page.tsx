"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  Clock3,
  Headphones,
  Mic,
  PhoneCall,
  RefreshCw,
  Search,
  X,
} from "lucide-react";

import {
  phoneIntentLabel,
  phoneReviewStatusLabel,
} from "@/lib/phone/phone-call-utils";
import type {
  PhoneCallAudit,
  PhoneCallExtractedData,
  PhoneCallIntent,
  PhoneCallReviewStatus,
} from "@/types/phone-call";
import { MobileQuickNav } from "../_components/MobileQuickNav";
import { NoraMobilePromptLink } from "../_components/NoraMobilePromptLink";
import { useActiveRestaurantDisplayName } from "../_components/useActiveRestaurantDisplayName";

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
  error?: string;
};

type ReviewActionDraft = {
  status: Extract<PhoneCallReviewStatus, "resolved" | "ignored">;
  title: string;
  description: string;
  noteLabel: string;
  notePlaceholder: string;
  noteRequired: boolean;
  confirmLabel: string;
};

const quickFilters: Array<{
  label: string;
  reviewStatus?: PhoneCallReviewStatus;
  detectedIntent?: PhoneCallIntent;
}> = [
  { label: "Tutte" },
  { label: "Da controllare", reviewStatus: "to_review" },
  { label: "Perse", detectedIntent: "missed_call" },
  { label: "Prenotazioni", detectedIntent: "reservation_create" },
  { label: "Eventi", detectedIntent: "event_quote" },
  { label: "Reclami", detectedIntent: "complaint" },
];

function formatDateTime(value: string | null) {
  if (!value) return "Orario non disponibile";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Orario non disponibile";
  return new Intl.DateTimeFormat("it-IT", {
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function formatDuration(seconds: number | null) {
  if (!seconds || seconds < 1) return "0:00";
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return `${minutes}:${rest.toString().padStart(2, "0")}`;
}

function compactPhone(value: string | null) {
  return value?.trim() || "Numero non disponibile";
}

function getExtractedData(value: PhoneCallExtractedData | null | undefined) {
  return value && typeof value === "object" ? value : {};
}

function statusClasses(status: PhoneCallReviewStatus) {
  if (status === "resolved") return "border-emerald-200 bg-emerald-50 text-emerald-800";
  if (status === "linked") return "border-sky-200 bg-sky-50 text-sky-800";
  if (status === "ignored") return "border-slate-200 bg-slate-100 text-slate-600";
  return "border-amber-200 bg-amber-50 text-amber-900";
}

function intentClasses(intent: PhoneCallIntent) {
  if (intent === "complaint") return "border-rose-200 bg-rose-50 text-rose-800";
  if (intent === "event_quote") return "border-violet-200 bg-violet-50 text-violet-800";
  if (intent === "missed_call") return "border-orange-200 bg-orange-50 text-orange-800";
  if (intent.startsWith("reservation")) return "border-teal-200 bg-teal-50 text-teal-800";
  return "border-slate-200 bg-slate-100 text-slate-700";
}

function getMissingFields(item: PhoneCallItem) {
  const data = getExtractedData(item.extracted_data);
  const missing: string[] = [];

  if (item.detected_intent !== "missed_call" && !item.transcript_summary && !item.transcript_text) {
    missing.push("sintesi");
  }
  if (item.detected_intent.startsWith("reservation")) {
    if (!data.date_iso && !data.date_raw) missing.push("data");
    if (!data.time_hhmm && !data.time_raw) missing.push("orario");
    if (!data.pax) missing.push("coperti");
  }
  if (item.detected_intent === "event_quote") {
    if (!data.customer_name) missing.push("referente");
    if (!data.date_iso && !data.date_raw) missing.push("data evento");
    if (!data.pax) missing.push("persone");
  }
  if (!item.customer_id && (data.customer_name || item.from_number_normalized)) {
    missing.push("cliente");
  }

  return Array.from(new Set(missing)).slice(0, 3);
}

function nextActionLabel(item: PhoneCallItem) {
  if (item.detected_intent === "missed_call") return "Richiama";
  if (item.detected_intent === "event_quote") return "Prepara richiesta";
  if (item.detected_intent === "complaint") return "Richiama con priorita";
  if (item.detected_intent.startsWith("reservation")) return "Verifica disponibilita";
  return "Controlla";
}

function hasLinkedRecord(item: PhoneCallItem | null) {
  return Boolean(item?.customer_id || item?.reservation_id || item?.event_inquiry_id);
}

function ExtractedDataSection({ item }: { item: PhoneCallItem }) {
  const data = getExtractedData(item.extracted_data);
  const rows = [
    ["Nome", data.customer_name],
    ["Telefono", data.phone_number || item.from_number_normalized || item.from_number],
    ["Data", data.date_iso || data.date_raw],
    ["Orario", data.time_hhmm || data.time_raw],
    ["Persone", data.pax ? String(data.pax) : null],
    ["Area", data.area],
    ["Note", data.notes],
  ].flatMap(([label, value]) =>
    typeof value === "string" && value.trim() ? [[label, value] as [string, string]] : [],
  );

  if (!rows.length) {
    return <p className="text-sm text-[#6B7A80]">Nessun dato operativo rilevato.</p>;
  }

  return (
    <div className="space-y-2">
      {rows.map(([label, value]) => (
        <div key={label} className="flex items-start justify-between gap-4 border-b border-[#EEF0F2] py-2 last:border-b-0">
          <span className="text-sm text-[#6B7A80]">{label}</span>
          <span className="max-w-[58%] text-right text-sm font-semibold text-[#172026]">{value}</span>
        </div>
      ))}
    </div>
  );
}

export default function MobilePhoneCallsPage() {
  const restaurantDisplayName = useActiveRestaurantDisplayName();
  const [items, setItems] = useState<PhoneCallItem[]>([]);
  const [selected, setSelected] = useState<PhoneCallItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [reviewStatus, setReviewStatus] = useState<PhoneCallReviewStatus | "all">("all");
  const [detectedIntent, setDetectedIntent] = useState<PhoneCallIntent | "all">("all");
  const [error, setError] = useState<string | null>(null);
  const [reviewAction, setReviewAction] = useState<ReviewActionDraft | null>(null);
  const [reviewActionNote, setReviewActionNote] = useState("");

  const buildQuery = useCallback(() => {
    const params = new URLSearchParams();
    params.set("limit", "40");
    if (search.trim()) params.set("search", search.trim());
    if (reviewStatus !== "all") params.set("reviewStatus", reviewStatus);
    if (detectedIntent !== "all") params.set("detectedIntent", detectedIntent);
    return params;
  }, [detectedIntent, reviewStatus, search]);

  const loadList = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/admin/phone-calls?${buildQuery().toString()}`, {
        cache: "no-store",
      });
      const data = (await response.json()) as ListResponse;
      if (!response.ok || !data.ok) {
        throw new Error(data.error || "Richiami non disponibili.");
      }
      setItems(Array.isArray(data.items) ? data.items : []);
    } catch (err) {
      setItems([]);
      setError(err instanceof Error ? err.message : "Richiami non disponibili.");
    } finally {
      setLoading(false);
    }
  }, [buildQuery]);

  const loadDetail = useCallback(async (id: string) => {
    setDetailLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/admin/phone-calls/${encodeURIComponent(id)}`, {
        cache: "no-store",
      });
      const data = (await response.json()) as DetailResponse;
      if (!response.ok || !data.ok || !data.item) {
        throw new Error(data.error || "Richiamo non disponibile.");
      }
      setSelected(data.item);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Richiamo non disponibile.");
    } finally {
      setDetailLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadList();
  }, [loadList]);

  const counts = useMemo(() => {
    return {
      review: items.filter((item) => item.review_status === "to_review").length,
      missed: items.filter((item) => item.detected_intent === "missed_call").length,
      events: items.filter((item) => item.detected_intent === "event_quote").length,
    };
  }, [items]);

  const applyQuickFilter = (filter: (typeof quickFilters)[number]) => {
    setReviewStatus(filter.reviewStatus ?? "all");
    setDetectedIntent(filter.detectedIntent ?? "all");
  };

  const openReviewAction = (status: Extract<PhoneCallReviewStatus, "resolved" | "ignored">) => {
    if (!selected) return;
    const linked = hasLinkedRecord(selected);

    if (status === "ignored") {
      setReviewAction({
        status,
        title: "Ignorare il richiamo?",
        description:
          "Usalo solo per spam, duplicati o chiamate non utili. Il motivo resta nella timeline di revisione.",
        noteLabel: "Motivo",
        notePlaceholder: "Esempio: chiamata duplicata, numero errato, spam...",
        noteRequired: true,
        confirmLabel: "Ignora richiamo",
      });
      setReviewActionNote("");
      return;
    }

    setReviewAction({
      status,
      title: "Segnare come risolto?",
      description: linked
        ? "Il richiamo ha gia un collegamento. Puoi aggiungere una nota breve prima di chiuderlo."
        : "Non ci sono collegamenti a cliente, prenotazione o evento. Serve una nota esito per chiuderlo.",
      noteLabel: linked ? "Nota esito (facoltativa)" : "Nota esito",
      notePlaceholder: linked
        ? "Esempio: cliente richiamato, tutto chiarito..."
        : "Esempio: informazione data al telefono, nessun record da collegare...",
      noteRequired: !linked,
      confirmLabel: "Segna risolto",
    });
    setReviewActionNote("");
  };

  const closeReviewAction = () => {
    if (saving) return;
    setReviewAction(null);
    setReviewActionNote("");
  };

  const submitReviewAction = async () => {
    if (!selected || !reviewAction) return;
    const note = reviewActionNote.trim();
    if (reviewAction.noteRequired && !note) return;

    setSaving(true);
    try {
      const response = await fetch(`/api/admin/phone-calls/${encodeURIComponent(selected.id)}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          review_status: reviewAction.status,
          review_note: reviewAction.status === "resolved" && note ? note : undefined,
          ignore_reason: reviewAction.status === "ignored" ? note : undefined,
        }),
      });
      const data = (await response.json()) as { ok?: boolean; error?: string };
      if (!response.ok || !data.ok) {
        throw new Error(data.error || "Richiamo non aggiornato.");
      }
      await loadDetail(selected.id);
      await loadList();
      setReviewAction(null);
      setReviewActionNote("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Richiamo non aggiornato.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="mx-auto flex min-h-[calc(100dvh-2rem)] w-full max-w-3xl flex-col overflow-hidden rounded-[2rem] bg-white text-[#172026] shadow-2xl shadow-black/25">
      <header className="shrink-0 bg-[#070A0C] px-5 pb-5 pt-5 text-white">
        <div className="flex items-center justify-between gap-3">
          <Link
            href="/admin/mobile"
            className="flex h-11 w-11 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.06]"
            aria-label="Torna al mobile hub"
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-white/70">
              {restaurantDisplayName}
            </p>
            <h1 className="truncate text-2xl font-bold">Richiami</h1>
          </div>
          <button
            type="button"
            onClick={() => void loadList()}
            className="flex h-11 w-11 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.06]"
            aria-label="Aggiorna richiami"
          >
            <RefreshCw className="h-5 w-5" />
          </button>
        </div>
      </header>

      <MobileQuickNav />

      <section className="shrink-0 bg-[#F7F3EA] px-4 py-3">
        <div className="flex gap-2 overflow-x-auto pb-1">
          <span className="shrink-0 rounded-2xl bg-white px-3 py-2 text-center shadow-sm">
            <strong className="block text-lg text-amber-700">{counts.review}</strong>
            <span className="text-xs text-[#6B7A80]">da vedere</span>
          </span>
          <span className="shrink-0 rounded-2xl bg-white px-3 py-2 text-center shadow-sm">
            <strong className="block text-lg text-orange-700">{counts.missed}</strong>
            <span className="text-xs text-[#6B7A80]">perse</span>
          </span>
          <span className="shrink-0 rounded-2xl bg-white px-3 py-2 text-center shadow-sm">
            <strong className="block text-lg text-violet-700">{counts.events}</strong>
            <span className="text-xs text-[#6B7A80]">eventi</span>
          </span>
          <NoraMobilePromptLink
            prompt="Devo registrare una nota vocale operativa."
            source="mobile-phone-calls-note"
            className="ml-auto flex shrink-0 items-center gap-2 rounded-2xl bg-[#155E63] px-4 py-2 text-sm font-bold text-white shadow-sm"
          >
            <Mic className="h-4 w-4" />
            Nota a Nora
          </NoraMobilePromptLink>
        </div>

        <label className="mt-3 flex items-center gap-2 rounded-2xl bg-white px-3 py-2.5 text-[#6B7A80] shadow-sm">
          <Search className="h-5 w-5" />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") void loadList();
            }}
            placeholder="Cerca nome, numero o nota"
            className="min-w-0 flex-1 bg-transparent text-sm text-[#172026] outline-none placeholder:text-[#8A969B]"
          />
        </label>

        <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
          {quickFilters.map((filter) => (
            <button
              key={filter.label}
              type="button"
              onClick={() => applyQuickFilter(filter)}
              className="shrink-0 rounded-full border border-[#DDE3E7] bg-white px-3 py-1.5 text-sm font-semibold text-[#172026]"
            >
              {filter.label}
            </button>
          ))}
        </div>
      </section>

      <section className="flex-1 overflow-y-auto bg-white">
        {loading ? (
          <div className="flex min-h-[280px] items-center justify-center text-sm font-medium text-[#6B7A80]">
            Carico i richiami...
          </div>
        ) : error ? (
          <div className="m-4 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm font-medium text-rose-800">
            {error}
          </div>
        ) : items.length === 0 ? (
          <div className="flex min-h-[300px] flex-col items-center justify-center px-8 text-center">
            <PhoneCall className="h-10 w-10 text-[#9AA6AB]" />
            <p className="mt-3 text-base font-bold">Nessun richiamo trovato</p>
            <p className="mt-1 text-sm leading-6 text-[#6B7A80]">
              Quando arriva una chiamata o una nota da gestire, la trovi qui senza aprire il desktop.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#EEF0F2]">
            {items.map((item) => {
              const missing = getMissingFields(item);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => void loadDetail(item.id)}
                  className="w-full bg-white px-4 py-4 text-left active:bg-[#F7F8FA]"
                >
                  <div className="flex items-start gap-3">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#E2FBF4] text-[#155E63]">
                      <PhoneCall className="h-5 w-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate text-base font-bold text-[#172026]">
                            {item.caller_name?.trim() || compactPhone(item.from_number_normalized || item.from_number)}
                          </p>
                          <p className="mt-0.5 truncate text-sm text-[#6B7A80]">
                            {compactPhone(item.from_number_normalized || item.from_number)} · {formatDateTime(item.started_at || item.created_at)}
                          </p>
                        </div>
                        <ChevronRight className="mt-1 h-5 w-5 shrink-0 text-[#9AA6AB]" />
                      </div>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        <span className={`rounded-full border px-2 py-0.5 text-xs font-bold ${statusClasses(item.review_status)}`}>
                          {phoneReviewStatusLabel(item.review_status)}
                        </span>
                        <span className={`rounded-full border px-2 py-0.5 text-xs font-bold ${intentClasses(item.detected_intent)}`}>
                          {phoneIntentLabel(item.detected_intent)}
                        </span>
                        <span className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-bold text-slate-600">
                          {formatDuration(item.duration_seconds)}
                        </span>
                      </div>
                      <p className="mt-2 line-clamp-2 text-sm leading-5 text-[#344148]">
                        {item.transcript_summary || item.transcript_text || "Nessuna sintesi disponibile."}
                      </p>
                      {missing.length ? (
                        <p className="mt-2 text-sm font-semibold text-amber-800">
                          Manca: {missing.join(", ")}
                        </p>
                      ) : null}
                      <p className="mt-2 text-sm font-bold text-[#155E63]">
                        {nextActionLabel(item)}
                      </p>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {selected ? (
        <div className="fixed inset-0 z-[80] flex items-end bg-black/40">
          <section className="max-h-[92dvh] w-full overflow-y-auto rounded-t-[2rem] bg-white shadow-2xl">
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#EEF0F2] bg-white/95 px-4 py-3 backdrop-blur">
              <div className="min-w-0">
                <p className="truncate text-lg font-bold">
                  {selected.caller_name?.trim() || compactPhone(selected.from_number_normalized || selected.from_number)}
                </p>
                <p className="truncate text-sm text-[#6B7A80]">
                  {formatDateTime(selected.started_at || selected.created_at)} · {formatDuration(selected.duration_seconds)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="flex h-10 w-10 items-center justify-center rounded-full bg-[#F0F2F5]"
                aria-label="Chiudi dettaglio"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-4 px-4 pb-24 pt-4">
              {detailLoading ? (
                <p className="rounded-2xl bg-[#F7F3EA] p-4 text-sm font-medium text-[#6B7A80]">
                  Aggiorno il dettaglio...
                </p>
              ) : null}

              <div className="flex flex-wrap gap-2">
                <span className={`rounded-full border px-3 py-1 text-sm font-bold ${statusClasses(selected.review_status)}`}>
                  {phoneReviewStatusLabel(selected.review_status)}
                </span>
                <span className={`rounded-full border px-3 py-1 text-sm font-bold ${intentClasses(selected.detected_intent)}`}>
                  {phoneIntentLabel(selected.detected_intent)}
                </span>
              </div>

              <section className="rounded-3xl bg-[#E2FBF4] p-4">
                <p className="text-sm font-bold text-[#155E63]">Nora suggerisce</p>
                <p className="mt-2 text-base leading-7 text-[#172026]">
                  {selected.transcript_summary ||
                    `Controlla questo richiamo: ${phoneIntentLabel(selected.detected_intent).toLowerCase()}.`}
                </p>
                {getMissingFields(selected).length ? (
                  <p className="mt-2 text-sm font-semibold text-amber-800">
                    Manca: {getMissingFields(selected).join(", ")}.
                  </p>
                ) : (
                  <p className="mt-2 text-sm font-semibold text-emerald-800">
                    I dati principali sono presenti, ma vanno verificati prima di chiudere.
                  </p>
                )}
              </section>

              <section className="rounded-3xl border border-[#EEF0F2] p-4">
                <h2 className="text-sm font-bold uppercase tracking-[0.14em] text-[#6B7A80]">
                  Cosa fare ora
                </h2>
                <div className="mt-3 grid grid-cols-1 gap-2">
                  <a
                    href={selected.from_number_normalized ? `tel:${selected.from_number_normalized}` : undefined}
                    className="flex items-center justify-center gap-2 rounded-2xl bg-[#155E63] px-4 py-3 text-base font-bold text-white"
                  >
                    <PhoneCall className="h-5 w-5" />
                    Richiama
                  </a>
                  <NoraMobilePromptLink
                    prompt={`Aiutami a gestire questo richiamo: ${selected.transcript_summary || phoneIntentLabel(selected.detected_intent)}`}
                    source="mobile-phone-calls-detail"
                    className="flex items-center justify-center gap-2 rounded-2xl border border-[#DDE3E7] bg-white px-4 py-3 text-base font-bold text-[#172026]"
                  >
                    <Mic className="h-5 w-5" />
                    Dettalo a Nora
                  </NoraMobilePromptLink>
                </div>
              </section>

              <section className="rounded-3xl border border-[#EEF0F2] p-4">
                <h2 className="text-sm font-bold uppercase tracking-[0.14em] text-[#6B7A80]">
                  Dati rilevati
                </h2>
                <div className="mt-2">
                  <ExtractedDataSection item={selected} />
                </div>
              </section>

              {selected.audio_url ? (
                <section className="rounded-3xl border border-[#EEF0F2] p-4">
                  <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-[0.14em] text-[#6B7A80]">
                    <Headphones className="h-4 w-4" />
                    Audio protetto
                  </h2>
                  <audio controls src={selected.audio_url} className="mt-3 w-full" />
                </section>
              ) : (
                <section className="flex items-start gap-2 rounded-3xl bg-amber-50 p-4 text-sm font-medium text-amber-900">
                  <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
                  Audio non disponibile. Il richiamo resta comunque gestibile da qui.
                </section>
              )}

              <details className="rounded-3xl border border-[#EEF0F2] p-4">
                <summary className="cursor-pointer text-sm font-bold uppercase tracking-[0.14em] text-[#6B7A80]">
                  Trascrizione
                </summary>
                <p className="mt-3 whitespace-pre-wrap text-base leading-7 text-[#344148]">
                  {selected.transcript_text || "Trascrizione non disponibile."}
                </p>
              </details>

              <section className="rounded-3xl border border-[#EEF0F2] p-4">
                <h2 className="mb-3 text-sm font-bold uppercase tracking-[0.14em] text-[#6B7A80]">
                  Revisione
                </h2>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={saving || selected.review_status === "resolved"}
                    onClick={() => openReviewAction("resolved")}
                    className="flex items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-3 py-3 text-sm font-bold text-white disabled:opacity-50"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    Risolto
                  </button>
                  <button
                    type="button"
                    disabled={saving || selected.review_status === "ignored"}
                    onClick={() => openReviewAction("ignored")}
                    className="rounded-2xl bg-slate-800 px-3 py-3 text-sm font-bold text-white disabled:opacity-50"
                  >
                    Ignora
                  </button>
                </div>
              </section>
            </div>

            <div className="fixed bottom-0 left-0 right-0 z-20 border-t border-[#EEF0F2] bg-white/95 px-4 py-3 backdrop-blur">
              <div className="mx-auto grid max-w-3xl grid-cols-2 gap-2">
                <a
                  href={selected.from_number_normalized ? `tel:${selected.from_number_normalized}` : undefined}
                  className="flex items-center justify-center gap-2 rounded-2xl bg-[#155E63] px-4 py-3 text-sm font-bold text-white"
                >
                  <PhoneCall className="h-4 w-4" />
                  Richiama
                </a>
                <button
                  type="button"
                  disabled={saving || selected.review_status === "resolved"}
                  onClick={() => openReviewAction("resolved")}
                  className="flex items-center justify-center gap-2 rounded-2xl bg-[#172026] px-4 py-3 text-sm font-bold text-white disabled:opacity-50"
                >
                  <Clock3 className="h-4 w-4" />
                  Chiudi
                </button>
              </div>
            </div>
          </section>
        </div>
      ) : null}

      {reviewAction ? (
        <div className="fixed inset-0 z-[120] flex items-end bg-black/50 px-3 pb-3">
          <section className="mx-auto w-full max-w-3xl rounded-[1.8rem] bg-white p-4 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#6B7A80]">
                  Conferma revisione
                </p>
                <h2 className="mt-1 text-xl font-black text-[#172026]">
                  {reviewAction.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={closeReviewAction}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#F0F2F5]"
                aria-label="Chiudi conferma revisione"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <p className="mt-3 text-sm font-medium leading-6 text-[#53636A]">
              {reviewAction.description}
            </p>

            <label className="mt-4 block">
              <span className="text-sm font-bold text-[#172026]">
                {reviewAction.noteLabel}
              </span>
              <textarea
                value={reviewActionNote}
                onChange={(event) => setReviewActionNote(event.target.value)}
                rows={4}
                maxLength={700}
                placeholder={reviewAction.notePlaceholder}
                className="mt-2 w-full resize-none rounded-2xl border border-[#DDE3E7] bg-[#F8FAF9] px-3 py-3 text-base font-medium text-[#172026] outline-none placeholder:text-[#8A969B] focus:border-[#155E63]"
              />
            </label>

            <div className="mt-4 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={closeReviewAction}
                disabled={saving}
                className="min-h-12 rounded-2xl border border-[#DDE3E7] bg-white px-4 text-sm font-bold text-[#172026] disabled:opacity-50"
              >
                Annulla
              </button>
              <button
                type="button"
                onClick={() => void submitReviewAction()}
                disabled={saving || (reviewAction.noteRequired && !reviewActionNote.trim())}
                className="min-h-12 rounded-2xl bg-[#172026] px-4 text-sm font-bold text-white disabled:opacity-50"
              >
                {saving ? "Salvo..." : reviewAction.confirmLabel}
              </button>
            </div>
          </section>
        </div>
      ) : null}
    </main>
  );
}
