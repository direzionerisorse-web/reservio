// components/ai/AIAnalyticsDashboard.tsx
"use client";

import { useEffect, useState } from "react";
import { Loader2, Activity, Sparkles, Brain, BarChart3 } from "lucide-react";

type Summary = {
  total30: number;
  total7: number;
  avgPerDay7: number;
  helpfulRate7: number | null;
  busiestHour: { hour: number; count: number } | null;
  topTopic: { topic: string; count: number } | null;
};

type DailyPoint = { date: string; count: number };

type Topic = { topic: string; count: number };

type QuestionStat = { question: string; count: number };

type ErrorPattern = { question: string; count: number };

type AIDoc = {
  id: number;
  title: string;
  section: string;
  content: string;
  tags: string[] | null;
  created_at: string;
};

type AnalyticsResponse = {
  summary: Summary;
  dailySeries30: DailyPoint[];
  hourlyHeatmap: number[];
  topics: Topic[];
  topQuestions: QuestionStat[];
  errors: {
    totalErrors30: number;
    commonErrorPatterns: ErrorPattern[];
  };
  knowledgeDocs: AIDoc[];
};

export default function AIAnalyticsDashboard() {
  const [data, setData] = useState<AnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;

    const load = async () => {
      try {
        setLoading(true);
        setError(null);
        const res = await fetch("/api/ai/analytics");
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const json = await res.json();
        if (mounted) {
          setData(json);
        }
      } catch (err: any) {
        console.error("AI analytics fetch error:", err);
        if (mounted) setError("Errore nel caricamento dei dati analytics.");
      } finally {
        if (mounted) setLoading(false);
      }
    };

    load();
    return () => {
      mounted = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center bg-gradient-to-br from-slate-950 via-slate-950 to-slate-900 rounded-3xl border border-cyan-400/30 shadow-[0_0_40px_rgba(34,211,238,0.5)]">
        <div className="flex flex-col items-center gap-3 text-cyan-100">
          <Loader2 className="h-7 w-7 animate-spin" />
          <p className="text-sm opacity-80">
            Elaboro le tue interazioni con Reservio AI…
          </p>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-[40vh] flex items-center justify-center bg-slate-950 rounded-3xl border border-red-500/40">
        <p className="text-sm text-red-300">{error || "Nessun dato disponibile."}</p>
      </div>
    );
  }

  const { summary, dailySeries30, hourlyHeatmap, topics, topQuestions, errors, knowledgeDocs } =
    data;

  const maxDaily = dailySeries30.reduce((m, d) => Math.max(m, d.count), 0) || 1;
  const maxHourly = hourlyHeatmap.reduce((m, v) => Math.max(m, v), 0) || 1;
  const maxTopic = topics.reduce((m, t) => Math.max(m, t.count), 0) || 1;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-semibold bg-gradient-to-r from-cyan-300 via-sky-300 to-teal-200 bg-clip-text text-transparent">
            🔮 AI Analytics & Learning
          </h1>
          <p className="text-sm text-slate-300/80 mt-1">
            Panoramica intelligente su come viene usata Reservio AI nel tuo ristorante.
          </p>
        </div>
        <div className="hidden md:flex items-center gap-2 text-xs text-cyan-200/80 bg-cyan-500/10 border border-cyan-400/50 px-3 py-1 rounded-full">
          <Sparkles className="h-4 w-4" />
          <span>Retraining automatico attivo</span>
        </div>
      </div>

      {/* KPI cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <KpiCard
          label="Interazioni ultimi 30 giorni"
          value={summary.total30}
          icon={<Activity className="h-4 w-4" />}
          variant="primary"
        />
        <KpiCard
          label="Interazioni ultimi 7 giorni"
          value={summary.total7}
          helper={
            summary.avgPerDay7
              ? `${summary.avgPerDay7.toFixed(1)} / giorno`
              : undefined
          }
        />
        <KpiCard
          label="Tasso risposte utili (7gg)"
          value={
            summary.helpfulRate7 !== null
              ? `${(summary.helpfulRate7 * 100).toFixed(1)}%`
              : "n.d."
          }
          helper={summary.helpfulRate7 === null ? "Pochi feedback registrati" : undefined}
        />
        <KpiCard
          label="Ora più attiva"
          value={
            summary.busiestHour
              ? `${summary.busiestHour.hour.toString().padStart(2, "0")}:00`
              : "–"
          }
          helper={
            summary.busiestHour
              ? `${summary.busiestHour.count} interazioni`
              : "Nessun dato"
          }
        />
      </div>

      {/* Serie + topic + heatmap */}
      <div className="grid gap-4 lg:grid-cols-3">
        {/* Linea interazioni */}
        <div className="col-span-2 bg-gradient-to-br from-slate-950 via-slate-950 to-slate-900 border border-cyan-500/40 rounded-3xl p-4 md:p-5 shadow-[0_0_30px_rgba(34,211,238,0.4)]">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-cyan-300" />
              <h2 className="text-sm font-semibold text-cyan-100">
                Andamento interazioni (ultimi 30 giorni)
              </h2>
            </div>
            <span className="text-[11px] text-cyan-200/70">
              Picco: {maxDaily} in un giorno
            </span>
          </div>

          <div className="h-40 md:h-48 relative">
            {/* "Sparkline" semplice con barre */}
            <div className="absolute inset-0 flex items-end gap-[1px]">
              {dailySeries30.map((d) => (
                <div
                  key={d.date}
                  className="flex-1 bg-gradient-to-t from-cyan-500/15 via-cyan-400/50 to-sky-300/80 rounded-t-full"
                  style={{
                    height: `${Math.max(6, (d.count / maxDaily) * 100)}%`,
                  }}
                  title={`${d.date}: ${d.count} interazioni`}
                />
              ))}
            </div>
            <div className="absolute inset-x-0 bottom-0 text-[10px] text-slate-400 flex justify-between px-1">
              <span>{dailySeries30[0]?.date}</span>
              <span>{dailySeries30[dailySeries30.length - 1]?.date}</span>
            </div>
          </div>
        </div>

        {/* Heatmap oraria */}
        <div className="bg-gradient-to-br from-slate-950 via-slate-950 to-slate-900 border border-cyan-500/40 rounded-3xl p-4 md:p-5">
          <div className="flex items-center gap-2 mb-3">
            <Brain className="h-4 w-4 text-cyan-300" />
            <h2 className="text-sm font-semibold text-cyan-100">
              Heatmap oraria (24h)
            </h2>
          </div>
          <div className="grid grid-cols-6 gap-1 text-[10px]">
            {hourlyHeatmap.map((count, hour) => {
              const level = count / maxHourly;
              const bg =
                level === 0
                  ? "bg-slate-800"
                  : level < 0.25
                  ? "bg-cyan-900"
                  : level < 0.5
                  ? "bg-cyan-700"
                  : level < 0.75
                  ? "bg-cyan-500"
                  : "bg-cyan-400";
              return (
                <div
                  key={hour}
                  className="flex flex-col items-center gap-1"
                  title={`${hour.toString().padStart(2, "0")}:00 – ${count} interazioni`}
                >
                  <div className={`w-8 h-6 rounded-md ${bg} border border-cyan-400/40`} />
                  <span className="text-[9px] text-slate-300">
                    {hour.toString().padStart(2, "0")}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Topics & Domande frequenti */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Topics */}
        <div className="bg-slate-950 border border-cyan-500/35 rounded-3xl p-4 md:p-5">
          <h2 className="text-sm font-semibold text-cyan-100 mb-3 flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-cyan-300" />
            Topic più richiesti
          </h2>
          <div className="space-y-2">
            {topics.length === 0 && (
              <p className="text-xs text-slate-400">Nessun dato disponibile.</p>
            )}
            {topics.map((t) => (
              <div key={t.topic} className="flex items-center gap-2">
                <div className="w-28 text-[12px] text-slate-200">{t.topic}</div>
                <div className="flex-1 h-2 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-cyan-400 to-emerald-400"
                    style={{ width: `${(t.count / maxTopic) * 100}%` }}
                  />
                </div>
                <div className="w-10 text-right text-[11px] text-slate-300">
                  {t.count}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Domande frequenti */}
        <div className="bg-slate-950 border border-cyan-500/35 rounded-3xl p-4 md:p-5">
          <h2 className="text-sm font-semibold text-cyan-100 mb-3">
            Top 10 domande frequenti
          </h2>
          <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
            {topQuestions.length === 0 && (
              <p className="text-xs text-slate-400">Nessuna domanda registrata.</p>
            )}
            {topQuestions.map((q, idx) => (
              <div
                key={idx}
                className="rounded-2xl bg-slate-900/80 border border-slate-700/70 px-3 py-2"
              >
                <div className="flex justify-between items-center gap-2">
                  <span className="text-[11px] text-cyan-300/90">
                    #{idx + 1} · {q.count}×
                  </span>
                </div>
                <p className="text-[13px] text-slate-100 mt-1">{q.question}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Errori & knowledge base */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Error patterns */}
        <div className="bg-gradient-to-br from-slate-950 via-slate-950 to-slate-900 border border-red-500/40 rounded-3xl p-4 md:p-5">
          <h2 className="text-sm font-semibold text-red-300 mb-2 flex items-center gap-2">
            ⚠️ Pattern di errore (ultimi 30 giorni)
          </h2>
          <p className="text-[11px] text-red-200/80 mb-3">
            Errori rilevati: {errors.totalErrors30}
          </p>
          <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
            {errors.commonErrorPatterns.length === 0 && (
              <p className="text-xs text-red-100/80">
                Nessun pattern di errore significativo individuato.
              </p>
            )}
            {errors.commonErrorPatterns.map((p, idx) => (
              <div
                key={idx}
                className="rounded-2xl bg-red-900/20 border border-red-500/50 px-3 py-2"
              >
                <div className="flex justify-between items-center text-[11px] text-red-200/90">
                  <span>#{idx + 1}</span>
                  <span>{p.count}×</span>
                </div>
                <p className="text-[13px] text-red-50 mt-1">{p.question}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Knowledge docs recenti */}
        <div className="bg-slate-950 border border-emerald-500/40 rounded-3xl p-4 md:p-5">
          <h2 className="text-sm font-semibold text-emerald-200 mb-2 flex items-center gap-2">
            📚 Ultimi pattern di knowledge base
          </h2>
          <p className="text-[11px] text-emerald-100/70 mb-3">
            Generati dai retrain automatici e dalle interazioni marcate come utili.
          </p>
          <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
            {knowledgeDocs.length === 0 && (
              <p className="text-xs text-emerald-100/80">
                Nessun documento AI salvato ancora in ai_docs.
              </p>
            )}
            {knowledgeDocs.map((doc) => (
              <div
                key={doc.id}
                className="rounded-2xl bg-emerald-900/10 border border-emerald-500/50 px-3 py-2"
              >
                <div className="flex justify-between items-center text-[11px] text-emerald-200/90">
                  <span>{doc.section}</span>
                  <span>
                    {new Date(doc.created_at).toLocaleDateString("it-IT")}
                  </span>
                </div>
                <p className="text-[13px] font-semibold text-emerald-100 mt-1">
                  {doc.title}
                </p>
                <p className="text-[11px] text-emerald-50/80 mt-1 line-clamp-2">
                  {doc.content}
                </p>
                {doc.tags && doc.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-1">
                    {doc.tags.map((tag) => (
                      <span
                        key={tag}
                        className="text-[10px] px-2 py-[2px] rounded-full bg-emerald-500/15 text-emerald-100 border border-emerald-400/40"
                      >
                        #{tag}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

type KpiCardProps = {
  label: string;
  value: string | number;
  helper?: string;
  icon?: React.ReactNode;
  variant?: "primary" | "default";
};

function KpiCard({ label, value, helper, icon, variant = "default" }: KpiCardProps) {
  const primary =
    variant === "primary"
      ? "bg-gradient-to-br from-cyan-600/30 via-cyan-500/20 to-sky-500/20 border-cyan-400/80 shadow-[0_0_30px_rgba(34,211,238,0.5)]"
      : "bg-slate-950 border-slate-700/80";

  return (
    <div
      className={`rounded-3xl border px-4 py-3 md:px-5 md:py-4 flex flex-col justify-between ${primary}`}
    >
      <div className="flex items-center justify-between gap-2 mb-1">
        <p className="text-[11px] text-slate-300/90">{label}</p>
        {icon && <div className="text-cyan-300">{icon}</div>}
      </div>
      <div className="text-lg md:text-xl font-semibold text-cyan-50">
        {typeof value === "number" && !Number.isFinite(value) ? "0" : value}
      </div>
      {helper && (
        <p className="text-[11px] text-slate-400 mt-1 whitespace-nowrap">
          {helper}
        </p>
      )}
    </div>
  );
}
