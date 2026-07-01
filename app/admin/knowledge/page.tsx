"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BookOpen,
  Brain,
  CheckCircle2,
  Database,
  FileText,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

type KnowledgeItem = {
  id: string;
  type: "memory" | "doc";
  title: string;
  summary: string;
  kind: string;
  category: string;
  source: string;
  scope?: string;
  visibility?: string;
  confidence?: number | null;
  importance?: number | null;
  entityType?: string;
  entityLabel?: string;
  serviceDate?: string;
  createdAt?: string | null;
  updatedAt?: string | null;
  tags?: string[];
};

type KnowledgeResponse = {
  ok: boolean;
  error?: string;
  summary?: {
    total: number;
    memories: number;
    docs: number;
    readOnly: boolean;
  };
  categories?: string[];
  items?: KnowledgeItem[];
  notes?: string[];
};

function formatDate(value: string | null | undefined) {
  if (!value) return "";
  const time = new Date(value).getTime();
  if (!Number.isFinite(time)) return "";
  return new Intl.DateTimeFormat("it-IT", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(time));
}

function scoreLabel(value: number | null | undefined) {
  if (typeof value !== "number" || !Number.isFinite(value)) return "";
  return `${Math.round(value * 100)}%`;
}

function weightLabel(value: number | null | undefined) {
  if (typeof value !== "number" || !Number.isFinite(value)) return "";
  if (value >= 0 && value <= 1) return `${Math.round(value * 100)}%`;
  return String(Math.round(value));
}

function sourceTone(type: KnowledgeItem["type"]) {
  return type === "doc"
    ? "border-sky-200 bg-sky-50 text-sky-900"
    : "border-emerald-200 bg-emerald-50 text-emerald-900";
}

export default function AdminKnowledgePage() {
  const [data, setData] = useState<KnowledgeResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [kind, setKind] = useState<"all" | "memory" | "doc">("all");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/admin/knowledge", {
        cache: "no-store",
        headers: { "x-client": "admin-knowledge-page" },
      });
      const json = (await res.json()) as KnowledgeResponse;
      if (!res.ok || !json.ok) {
        throw new Error(json.error || "Knowledge page non disponibile.");
      }
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Errore imprevisto.");
      setData(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const items = useMemo(() => data?.items ?? [], [data?.items]);
  const categories = data?.categories ?? [];

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (kind !== "all" && item.type !== kind) return false;
      if (category !== "all" && item.category !== category) return false;
      if (!q) return true;

      return [
        item.title,
        item.summary,
        item.kind,
        item.category,
        item.source,
        item.entityLabel,
        ...(item.tags ?? []),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [category, items, kind, query]);

  const visibleSummary = data?.summary ?? {
    total: 0,
    memories: 0,
    docs: 0,
    readOnly: true,
  };

  return (
    <main className="min-h-screen bg-slate-50 text-slate-950">
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-5 px-5 py-6 lg:px-8">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-3xl">
              <div className="mb-2 flex items-center gap-2 text-xs font-black uppercase tracking-[0.18em] text-emerald-700">
                <Brain className="h-4 w-4" />
                Nora Knowledge
              </div>
              <h1 className="text-3xl font-black tracking-tight text-slate-950">
                Conoscenza del locale
              </h1>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
                Qui vedi le tracce che Nora puo usare: memorie operative,
                preferenze del locale e manuale interno. In questa versione si
                legge soltanto: nessuna regola viene modificata da questa pagina.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                href="/admin/docs"
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-bold text-slate-800 shadow-sm hover:bg-slate-50"
              >
                <BookOpen className="h-4 w-4" />
                Manuale
              </Link>
              <button
                type="button"
                onClick={load}
                className="inline-flex items-center gap-2 rounded-lg bg-slate-950 px-4 py-2 text-sm font-bold text-white shadow-sm hover:bg-slate-800"
              >
                <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
                Aggiorna
              </button>
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex items-center gap-2 text-xs font-bold uppercase text-slate-500">
                <Database className="h-4 w-4" />
                Totale
              </div>
              <div className="mt-2 text-3xl font-black">{visibleSummary.total}</div>
            </div>
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
              <div className="flex items-center gap-2 text-xs font-bold uppercase text-emerald-700">
                <Sparkles className="h-4 w-4" />
                Memorie Nora
              </div>
              <div className="mt-2 text-3xl font-black text-emerald-950">
                {visibleSummary.memories}
              </div>
            </div>
            <div className="rounded-xl border border-sky-200 bg-sky-50 p-4">
              <div className="flex items-center gap-2 text-xs font-bold uppercase text-sky-700">
                <FileText className="h-4 w-4" />
                Manuale
              </div>
              <div className="mt-2 text-3xl font-black text-sky-950">
                {visibleSummary.docs}
              </div>
            </div>
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
              <div className="flex items-center gap-2 text-xs font-bold uppercase text-amber-800">
                <ShieldCheck className="h-4 w-4" />
                Stato
              </div>
              <div className="mt-2 text-sm font-black text-amber-950">
                Solo lettura
              </div>
              <p className="mt-1 text-xs leading-5 text-amber-900">
                Le modifiche restano nei flussi confermati.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 py-6 lg:px-8">
        <div className="mb-5 grid gap-3 lg:grid-cols-[1fr_220px_180px]">
          <label className="relative block">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Cerca regole, preferenze, eventi, menu, servizio..."
              className="h-11 w-full rounded-lg border border-slate-300 bg-white pl-10 pr-3 text-sm outline-none ring-0 focus:border-emerald-500"
            />
          </label>
          <select
            value={category}
            onChange={(event) => setCategory(event.target.value)}
            className="h-11 rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold outline-none focus:border-emerald-500"
          >
            <option value="all">Tutte le aree</option>
            {categories.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
          <select
            value={kind}
            onChange={(event) => setKind(event.target.value as typeof kind)}
            className="h-11 rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold outline-none focus:border-emerald-500"
          >
            <option value="all">Tutto</option>
            <option value="memory">Memorie Nora</option>
            <option value="doc">Manuale</option>
          </select>
        </div>

        {error ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-5 text-sm font-semibold text-rose-900">
            {error}
          </div>
        ) : null}

        {loading ? (
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-sm font-semibold text-slate-600">
            Carico la conoscenza del locale...
          </div>
        ) : null}

        {!loading && !error && !filtered.length ? (
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-sm text-slate-600">
            Non ci sono elementi per questo filtro. Prova a togliere la ricerca
            o apri il Manuale per controllare i documenti interni.
          </div>
        ) : null}

        <div className="grid gap-3">
          {filtered.map((item) => (
            <article
              key={`${item.type}:${item.id}`}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-black ${sourceTone(item.type)}`}
                    >
                      {item.type === "doc" ? "Manuale" : "Memoria"}
                    </span>
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-700">
                      {item.kind}
                    </span>
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-700">
                      {item.source}
                    </span>
                  </div>
                  <h2 className="mt-3 text-lg font-black text-slate-950">
                    {item.title}
                  </h2>
                  {item.summary ? (
                    <p className="mt-2 max-w-4xl text-sm leading-6 text-slate-600">
                      {item.summary}
                    </p>
                  ) : (
                    <p className="mt-2 text-sm text-slate-500">
                      Nessun riepilogo disponibile.
                    </p>
                  )}
                </div>
                <div className="shrink-0 text-left text-xs text-slate-500 lg:w-52 lg:text-right">
                  <div>{formatDate(item.updatedAt || item.createdAt)}</div>
                  {item.serviceDate ? (
                    <div className="mt-1 font-semibold text-slate-700">
                      Data servizio: {item.serviceDate}
                    </div>
                  ) : null}
                  {scoreLabel(item.confidence) ? (
                    <div className="mt-1">Fiducia: {scoreLabel(item.confidence)}</div>
                  ) : null}
                  {weightLabel(item.importance) ? (
                    <div className="mt-1">Peso: {weightLabel(item.importance)}</div>
                  ) : null}
                </div>
              </div>

              {item.tags?.length ? (
                <div className="mt-4 flex flex-wrap gap-2">
                  {item.tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-600"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              ) : null}
            </article>
          ))}
        </div>

        <div className="mt-6 rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center gap-2 text-sm font-black text-slate-900">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            Regole di questa pagina
          </div>
          <ul className="mt-3 grid gap-2 text-sm leading-6 text-slate-600">
            {(data?.notes ?? [
              "Questa pagina legge solo fonti gia disponibili per Nora.",
              "Non modifica memorie, documenti, standard o dati del ristorante.",
              "Le azioni sensibili restano nei flussi confermati.",
            ]).map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        </div>
      </section>
    </main>
  );
}
