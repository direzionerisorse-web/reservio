"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  Clock3,
  LayoutGrid,
  MessageCircle,
  RefreshCw,
  Search,
  Users,
  X,
  Zap,
} from "lucide-react";

import { MobileQuickNav } from "../_components/MobileQuickNav";
import { NoraMobilePromptLink } from "../_components/NoraMobilePromptLink";
import { useActiveRestaurantDisplayName } from "../_components/useActiveRestaurantDisplayName";

type LivePriority = {
  id: string;
  kind:
    | "long_occupied"
    | "unassigned_reservation"
    | "pending_confirmation"
    | "special_note"
    | "waiting_list"
    | "blocked_table";
  title: string;
  detail: string;
  severity: "high" | "medium" | "low";
  actionLabel: string;
  noraPrompt: string;
  target: "/admin/mobile/tables" | "/admin/mobile/today";
  targetHref?: string;
};

type LiveResponse = {
  ok: boolean;
  dateIso?: string;
  summary?: {
    priorities: number;
    high: number;
    occupied: number;
    free: number;
    blocked: number;
    seatedGuests: number;
    waiting: number;
    reservations: number;
  };
  priorities?: LivePriority[];
  issues?: string[];
  error?: string;
};

type SeverityFilter = "all" | "high" | "medium" | "low";

const filters: Array<{ id: SeverityFilter; label: string }> = [
  { id: "all", label: "Tutto" },
  { id: "high", label: "Urgente" },
  { id: "medium", label: "Da seguire" },
  { id: "low", label: "Promemoria" },
];

function normalizeSearch(value: string) {
  return value.trim().toLowerCase();
}

function severityClasses(severity: LivePriority["severity"]) {
  if (severity === "high") return "border-rose-200 bg-rose-50 text-rose-800";
  if (severity === "medium") return "border-amber-200 bg-amber-50 text-amber-900";
  return "border-sky-200 bg-sky-50 text-sky-800";
}

function severityLabel(severity: LivePriority["severity"]) {
  if (severity === "high") return "Urgente";
  if (severity === "medium") return "Da seguire";
  return "Promemoria";
}

function iconForPriority(kind: LivePriority["kind"]) {
  if (kind === "long_occupied") return Clock3;
  if (kind === "blocked_table") return AlertTriangle;
  if (kind === "unassigned_reservation") return LayoutGrid;
  if (kind === "waiting_list") return Users;
  return Zap;
}

export default function MobileLivePage() {
  const restaurantDisplayName = useActiveRestaurantDisplayName();
  const [priorities, setPriorities] = useState<LivePriority[]>([]);
  const [summary, setSummary] = useState<LiveResponse["summary"] | null>(null);
  const [issues, setIssues] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<SeverityFilter>("all");
  const [selected, setSelected] = useState<LivePriority | null>(null);

  const loadLive = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/admin/mobile/live", {
        cache: "no-store",
      });
      const data = (await response.json()) as LiveResponse;

      if (!response.ok || !data.ok) {
        throw new Error(data.error || "Sala live non disponibile.");
      }

      setPriorities(Array.isArray(data.priorities) ? data.priorities : []);
      setSummary(data.summary || null);
      setIssues(Array.isArray(data.issues) ? data.issues : []);
    } catch (err) {
      setPriorities([]);
      setSummary(null);
      setIssues([]);
      setError(err instanceof Error ? err.message : "Sala live non disponibile.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadLive();
  }, [loadLive]);

  const filteredPriorities = useMemo(() => {
    const query = normalizeSearch(search);

    return priorities.filter((item) => {
      if (filter !== "all" && item.severity !== filter) return false;
      if (!query) return true;
      return normalizeSearch(`${item.title} ${item.detail}`).includes(query);
    });
  }, [filter, priorities, search]);

  const quickStats = summary || {
    priorities: priorities.length,
    high: priorities.filter((item) => item.severity === "high").length,
    occupied: 0,
    free: 0,
    blocked: 0,
    seatedGuests: 0,
    waiting: 0,
    reservations: 0,
  };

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
            <h1 className="mt-1 truncate text-2xl font-bold">Sala live</h1>
          </div>

          <button
            type="button"
            onClick={() => void loadLive()}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.08] active:bg-white/[0.14]"
            aria-label="Aggiorna sala live"
          >
            <RefreshCw className={`h-5 w-5 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>

        <div className="mt-4 flex items-center gap-2 rounded-2xl bg-white/[0.08] px-3 py-2 text-sm text-white/78">
          <Zap className="h-4 w-4 text-[#8DE7D7]" />
          <span>Priorità del servizio, senza modifiche automatiche</span>
        </div>
      </header>

      <MobileQuickNav />

      <section className="shrink-0 overflow-x-auto border-b border-[#E7ECE9] bg-white px-4 py-3">
        <div className="flex min-w-max gap-2">
          <div className="rounded-2xl bg-[#0B3B3F] px-4 py-3 text-white">
            <div className="text-xl font-bold">{quickStats.priorities}</div>
            <div className="text-xs font-semibold text-white/74">Priorità</div>
          </div>
          <div className="rounded-2xl bg-[#FFE8E8] px-4 py-3 text-[#9B1C1C]">
            <div className="text-xl font-bold">{quickStats.high}</div>
            <div className="text-xs font-semibold">Urgenti</div>
          </div>
          <div className="rounded-2xl bg-[#EEF4FF] px-4 py-3 text-[#244E86]">
            <div className="text-xl font-bold">{quickStats.occupied}</div>
            <div className="text-xs font-semibold">Occupati</div>
          </div>
          <div className="rounded-2xl bg-[#E9F7F2] px-4 py-3 text-[#155E63]">
            <div className="text-xl font-bold">{quickStats.free}</div>
            <div className="text-xs font-semibold">Liberi</div>
          </div>
          <div className="rounded-2xl bg-[#F2EEFF] px-4 py-3 text-[#5A3BAA]">
            <div className="text-xl font-bold">{quickStats.waiting}</div>
            <div className="text-xs font-semibold">Lista attesa</div>
          </div>
        </div>
      </section>

      <section className="space-y-3 bg-[#F6F8F7] px-4 py-4">
        <label className="flex min-h-12 items-center gap-2 rounded-2xl border border-[#DDE5E1] bg-white px-3 shadow-sm">
          <Search className="h-5 w-5 text-[#7A8882]" />
          <span className="sr-only">Cerca priorità sala live</span>
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Cerca cliente, tavolo, nota..."
            className="min-w-0 flex-1 bg-transparent text-base font-medium text-[#172026] outline-none placeholder:text-[#8B9893]"
          />
        </label>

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

      {issues.length ? (
        <div className="mx-4 mb-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900">
          {issues[0]}
        </div>
      ) : null}

      {error ? (
        <div className="mx-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-4 text-sm font-semibold text-rose-900">
          {error}
        </div>
      ) : null}

      <section className="flex-1 space-y-3 overflow-y-auto px-4 pb-28">
        {loading ? (
          <div className="rounded-3xl border border-[#DDE5E1] bg-white px-4 py-8 text-center text-sm font-semibold text-[#66736E]">
            Carico le priorità del servizio...
          </div>
        ) : filteredPriorities.length ? (
          filteredPriorities.map((item) => {
            const Icon = iconForPriority(item.kind);

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelected(item)}
                className="w-full rounded-3xl border border-[#DDE5E1] bg-white p-4 text-left shadow-sm active:bg-[#F8FAF9]"
              >
                <div className="flex items-start gap-3">
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#E9F7F2] text-[#155E63]">
                    <Icon className="h-6 w-6" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="min-w-0 flex-1 text-lg font-black leading-tight text-[#172026]">
                        {item.title}
                      </h2>
                      <span className={`shrink-0 rounded-full border px-2.5 py-1 text-xs font-bold ${severityClasses(item.severity)}`}>
                        {severityLabel(item.severity)}
                      </span>
                    </div>
                    <p className="mt-2 line-clamp-2 text-sm font-semibold leading-5 text-[#66736E]">
                      {item.detail}
                    </p>
                    <div className="mt-3 flex items-center justify-between gap-3">
                      <span className="text-sm font-black text-[#155E63]">
                        {item.actionLabel}
                      </span>
                      <ChevronRight className="h-5 w-5 shrink-0 text-[#A7B2AE]" />
                    </div>
                  </div>
                </div>
              </button>
            );
          })
        ) : (
          <div className="rounded-3xl border border-[#DDE5E1] bg-white px-4 py-8 text-center">
            <CheckCircle2 className="mx-auto h-8 w-8 text-[#155E63]" />
            <p className="mt-3 text-sm font-bold text-[#172026]">
              Nessuna priorità aperta.
            </p>
            <p className="mt-1 text-sm text-[#66736E]">
              La sala non mostra anomalie evidenti.
            </p>
          </div>
        )}
      </section>

      {selected ? (
        <div className="fixed inset-0 z-40 flex items-end bg-black/45">
          <section className="max-h-[88dvh] w-full overflow-y-auto rounded-t-[2rem] bg-white shadow-2xl">
            <div className="sticky top-0 z-10 border-b border-[#EEF0F2] bg-white px-4 pb-3 pt-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-black uppercase tracking-[0.16em] text-[#155E63]">
                    Priorità servizio
                  </p>
                  <h2 className="mt-1 text-2xl font-black leading-tight text-[#172026]">
                    {selected.title}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#F0F2F5] text-[#52615B]"
                  aria-label="Chiudi dettaglio"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="space-y-4 px-4 pb-28 pt-4">
              <div className="rounded-3xl bg-[#EEFDF8] p-4">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#155E63] text-white">
                    <MessageCircle className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm font-black text-[#155E63]">
                      Nora suggerisce
                    </h3>
                    <p className="mt-1 text-base font-semibold leading-6 text-[#172026]">
                      Controlla questo punto prima di fare modifiche. Posso
                      aiutarti a decidere la prossima mossa, ma non salvo nulla
                      senza conferma.
                    </p>
                  </div>
                </div>
              </div>

              <div className="rounded-3xl border border-[#DDE5E1] p-4">
                <h3 className="text-sm font-black uppercase tracking-[0.14em] text-[#66736E]">
                  Dettaglio
                </h3>
                <p className="mt-3 text-base font-semibold leading-6 text-[#172026]">
                  {selected.detail}
                </p>
                <span className={`mt-4 inline-flex rounded-full border px-3 py-1 text-sm font-bold ${severityClasses(selected.severity)}`}>
                  {severityLabel(selected.severity)}
                </span>
              </div>
            </div>

            <div className="fixed inset-x-0 bottom-0 z-50 border-t border-[#DDE5E1] bg-white/96 px-4 py-3 backdrop-blur">
              <div className="mx-auto flex max-w-3xl gap-2">
                <Link
                  href={selected.targetHref || selected.target}
                  className="inline-flex min-h-11 flex-1 items-center justify-center rounded-2xl border border-[#DDE5E1] bg-white px-4 py-3 text-sm font-bold text-[#172026]"
                >
                  {selected.actionLabel}
                </Link>
                <NoraMobilePromptLink
                  prompt={selected.noraPrompt}
                  source="mobile-live"
                  className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-2xl bg-[#155E63] px-4 py-3 text-sm font-bold text-white active:bg-[#104E52]"
                >
                  <MessageCircle className="h-4 w-4" />
                  Nora
                </NoraMobilePromptLink>
              </div>
            </div>
          </section>
        </div>
      ) : null}
    </main>
  );
}
