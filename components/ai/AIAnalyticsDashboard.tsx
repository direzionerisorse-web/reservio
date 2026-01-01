// components/ai/AIAnalyticsDashboard.tsx
"use client";

import { useEffect, useState } from "react";
import {
  Activity,
  Brain,
  Clock3,
  MessageCircle,
  Users,
  Mic2,
  AlertTriangle,
  Sparkles,
} from "lucide-react";

type DailyPoint = { date: string; count: number };

type TopicCount = { topic: string; count: number };

type QuestionCount = { question: string; count: number };

type ErrorPattern = { question: string; count: number };

type KnowledgeDoc = {
  id: number;
  title: string;
  section: string;
  content: string;
  tags: string[] | null;
  created_at: string;
};

type PerUser = { label: string; count: number };

type Correlation = { hour: number; topic: string; count: number };

type VoiceStats = {
  total: number;
  voice: number;
  text: number;
  voiceRate: number;
};

type Understanding = {
  total: number;
  unclear: number;
  unclearRate: number;
};

type AnalyticsResponse = {
  summary: {
    total30: number;
    total7: number;
    avgPerDay7: number;
    helpfulRate7: number | null;
    busiestHour: { hour: number; count: number } | null;
    topTopic: TopicCount | null;
  };
  dailySeries30: DailyPoint[];
  hourlyHeatmap: number[];
  topics: TopicCount[];
  topQuestions: QuestionCount[];
  errors: {
    totalErrors30: number;
    commonErrorPatterns: ErrorPattern[];
  };
  knowledgeDocs: KnowledgeDoc[];
  perUser: PerUser[];
  voiceStats: VoiceStats;
  understanding: Understanding;
  correlations: Correlation[];
  insights: string[];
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
        const res = await fetch("/api/ai/analytics");
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const json = (await res.json()) as AnalyticsResponse;
        if (mounted) {
          setData(json);
          setError(null);
        }
      } catch (err: any) {
        console.error("AI analytics: load error:", err);
        if (mounted) {
          setError(err?.message || "Errore nel caricamento dei dati");
        }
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
      <div className="p-8 text-cyan-100">
        Caricamento AI Analytics…
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="p-8">
        <div className="rounded-2xl border border-red-500/40 bg-red-950/40 px-6 py-4 text-red-100">
          <div className="flex items-center gap-3">
            <AlertTriangle className="h-5 w-5" />
            <div>
              <p className="font-semibold">Errore nel caricamento analytics AI</p>
              <p className="text-sm opacity-80">{error}</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const { summary, dailySeries30, hourlyHeatmap, topics, topQuestions, errors, knowledgeDocs, perUser, voiceStats, understanding, correlations, insights } =
    data;

  const busiestHourLabel = summary.busiestHour
    ? `${String(summary.busiestHour.hour).padStart(2, "0")}:00`
    : "n.d.";

  const helpfulRatePercent =
    summary.helpfulRate7 !== null
      ? `${Math.round(summary.helpfulRate7 * 100)}%`
      : "n.d.";

  const unclearPercent =
    understanding.total > 0
      ? Math.round(understanding.unclearRate * 100)
      : 0;

  const voicePercent =
    voiceStats.total > 0
      ? Math.round(voiceStats.voiceRate * 100)
      : 0;

  return (
    <div className="p-6 md:p-8 space-y-6 text-slate-100">
      {/* Header */}
      <div className="flex items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-2xl bg-cyan-500/10 border border-cyan-400/70 flex items-center justify-center shadow-[0_0_20px_rgba(56,189,248,0.6)]">
              <Brain className="h-5 w-5 text-cyan-300" />
            </div>
            <h1 className="text-xl md:text-2xl font-semibold tracking-tight">
              AI Analytics &amp; Learning
            </h1>
          </div>
          <p className="mt-1 text-sm text-cyan-100/75">
            Panoramica intelligente su come viene usata Reservio AI nel tuo ristorante.
          </p>
        </div>

        <button
          type="button"
          className="inline-flex items-center gap-2 rounded-full border border-emerald-400/70 bg-emerald-500/10 px-4 py-2 text-sm font-medium text-emerald-100 shadow-[0_0_16px_rgba(16,185,129,0.6)]"
        >
          <Sparkles className="h-4 w-4" />
          <span>Retraining automatico attivo</span>
        </button>
      </div>

      {/* KPI principali */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card
          label="Interazioni ultimi 30 giorni"
          icon={<Activity className="h-4 w-4" />}
          value={summary.total30}
          helper={`${summary.topTopic?.topic || "Altro"} è il topic principale`}
        />
        <Card
          label="Interazioni ultimi 7 giorni"
          icon={<MessageCircle className="h-4 w-4" />}
          value={summary.total7}
          helper={`${summary.avgPerDay7.toFixed(1)} / giorno`}
        />
        <Card
          label="Tasso risposte utili (7gg)"
          icon={<Brain className="h-4 w-4" />}
          value={helpfulRatePercent}
          helper={
            summary.helpfulRate7 === null
              ? "Pochi feedback registrati"
              : "Basato sui feedback"
          }
        />
        <Card
          label="Ora più attiva"
          icon={<Clock3 className="h-4 w-4" />}
          value={busiestHourLabel}
          helper={
            summary.busiestHour
              ? `${summary.busiestHour.count} interazioni`
              : "Nessun dato"
          }
        />
      </div>

      {/* Andamento + Heatmap */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Linea 30 giorni */}
        <div className="rounded-3xl border border-cyan-500/30 bg-gradient-to-b from-slate-900/80 via-slate-950/80 to-slate-950/95 p-4 md:p-6 shadow-[0_0_28px_rgba(56,189,248,0.5)]">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-cyan-100/90 flex items-center gap-2">
              <Activity className="h-4 w-4" />
              Andamento interazioni (ultimi 30 giorni)
            </h2>
            {summary.busiestHour && (
              <span className="text-[11px] text-cyan-200/80">
                Picco: {summary.busiestHour.count} in un giorno
              </span>
            )}
          </div>
          <div className="h-40 md:h-48 flex items-end gap-[2px]">
            {dailySeries30.map((pt) => {
              const max = Math.max(
                1,
                ...dailySeries30.map((p) => p.count || 0)
              );
              const h = (pt.count / max) * 100;
              return (
                <div
                  key={pt.date}
                  className="flex-1 bg-gradient-to-t from-cyan-500/10 via-cyan-400/60 to-cyan-300/90 rounded-t-full"
                  style={{ height: `${Math.max(5, h)}%` }}
                  title={`${pt.date}: ${pt.count} interazioni`}
                />
              );
            })}
          </div>
          <div className="mt-2 text-[11px] text-cyan-200/70">
            Ogni barra rappresenta un giorno, con altezza proporzionale al numero
            di interazioni con l&apos;assistente.
          </div>
        </div>

        {/* Heatmap 24h + comprensione + voce */}
        <div className="rounded-3xl border border-cyan-500/30 bg-gradient-to-b from-slate-900/80 via-slate-950/80 to-slate-950/95 p-4 md:p-6 shadow-[0_0_28px_rgba(56,189,248,0.5)] space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-cyan-100/90 flex items-center gap-2">
              <Clock3 className="h-4 w-4" />
              Heatmap oraria (24h)
            </h2>
          </div>

          <div className="grid grid-cols-12 gap-1 text-[10px]">
            {hourlyHeatmap.map((count, hour) => {
              const max = Math.max(1, ...hourlyHeatmap);
              const ratio = count / max;
              const bg =
                ratio === 0
                  ? "bg-slate-800/70"
                  : ratio < 0.25
                  ? "bg-cyan-500/25"
                  : ratio < 0.6
                  ? "bg-cyan-400/70"
                  : "bg-cyan-300";
              return (
                <div key={hour} className="flex flex-col items-center gap-1">
                  <div
                    className={`w-full rounded-lg ${bg}`}
                    style={{ height: `${Math.max(10, ratio * 40)}px` }}
                    title={`${String(hour).padStart(2, "0")}:00 — ${count} interazioni`}
                  />
                  <span className="text-[9px] text-cyan-200/80">
                    {String(hour).padStart(2, "0")}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Comprensione & vocale */}
          <div className="grid grid-cols-2 gap-3 pt-2 border-t border-cyan-500/20">
            <div className="rounded-2xl bg-slate-900/80 border border-violet-400/40 px-3 py-2.5">
              <div className="flex items-center justify-between mb-1">
                <span className="text-[11px] text-violet-100/80">
                  Comprensione frasi
                </span>
                <Brain className="h-3.5 w-3.5 text-violet-300" />
              </div>
              <div className="flex items-end gap-2">
                <span className="text-lg font-semibold text-violet-100">
                  {unclearPercent}%
                </span>
                <span className="text-[11px] text-violet-100/70">
                  non comprese / tot.
                </span>
              </div>
              <p className="mt-1 text-[10px] text-violet-100/70">
                {understanding.total} interazioni analizzate.
              </p>
            </div>

            <div className="rounded-2xl bg-slate-900/80 border border-cyan-400/40 px-3 py-2.5">
              <div className="flex items-center justify-between mb-1">
                <span className="text-[11px] text-cyan-100/80">
                  Vocale vs Testo
                </span>
                <Mic2 className="h-3.5 w-3.5 text-cyan-300" />
              </div>
              <div className="flex items-end gap-2">
                <span className="text-lg font-semibold text-cyan-100">
                  {voicePercent}%
                </span>
                <span className="text-[11px] text-cyan-100/70">
                  interazioni vocali
                </span>
              </div>
              <p className="mt-1 text-[10px] text-cyan-100/70">
                {voiceStats.total} interazioni totali
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Topic + domande */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Topic più richiesti */}
        <div className="rounded-3xl border border-cyan-500/30 bg-slate-950/90 p-4 md:p-6 shadow-[0_0_24px_rgba(56,189,248,0.4)]">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-cyan-100/90 flex items-center gap-2">
              <Activity className="h-4 w-4" />
              Topic più richiesti
            </h2>
          </div>
          <div className="space-y-2.5">
            {topics.map((t) => {
              const max = topics[0]?.count || 1;
              const ratio = t.count / max;
              return (
                <div key={t.topic}>
                  <div className="flex items-center justify-between text-[12px] mb-1">
                    <span className="text-cyan-100/90">{t.topic}</span>
                    <span className="text-cyan-200/80">{t.count}</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-900/80 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-emerald-400"
                      style={{ width: `${ratio * 100}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Top domande + per-utente */}
        <div className="rounded-3xl border border-cyan-500/30 bg-slate-950/90 p-4 md:p-6 shadow-[0_0_24px_rgba(56,189,248,0.4)] flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-cyan-100/90">
              Top 10 domande frequenti
            </h2>
          </div>
          <div className="space-y-2 max-h-64 overflow-y-auto pr-1 custom-scroll">
            {topQuestions.map((q, idx) => (
              <div
                key={idx}
                className="rounded-2xl border border-cyan-500/30 bg-slate-950/80 px-3 py-2 text-[12px]"
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[11px] text-cyan-200/90">
                    #{idx + 1} • {q.count}×
                  </span>
                </div>
                <p className="text-[12px] text-cyan-50 break-words">
                  {q.question}
                </p>
              </div>
            ))}
          </div>

          {/* Analisi per utente */}
          <div className="pt-3 border-t border-cyan-500/20">
            <div className="flex items-center gap-2 mb-2">
              <Users className="h-4 w-4 text-cyan-300" />
              <h3 className="text-xs font-semibold text-cyan-100/90">
                Utenti / operatori più attivi
              </h3>
            </div>
            <div className="flex flex-wrap gap-2 text-[11px]">
              {perUser.length === 0 && (
                <span className="text-cyan-200/70">
                  Nessun dato utente disponibile (aggiungi user_email nel context
                  dei log per analisi dettagliate).
                </span>
              )}
              {perUser.map((u) => (
                <span
                  key={u.label}
                  className="rounded-full border border-cyan-500/40 bg-cyan-500/10 px-3 py-1"
                >
                  <span className="font-semibold">{u.count}×</span>{" "}
                  <span className="opacity-80">{u.label}</span>
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Correlazioni ora/topic + errori */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Correlazioni */}
        <div className="rounded-3xl border border-cyan-500/30 bg-slate-950/90 p-4 md:p-6 shadow-[0_0_24px_rgba(56,189,248,0.4)]">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-cyan-100/90 flex items-center gap-2">
              <Clock3 className="h-4 w-4" />
              Correlazioni ora • topic
            </h2>
          </div>
          <div className="space-y-1.5 text-[12px]">
            {correlations.length === 0 && (
              <p className="text-cyan-200/75">
                Non ci sono ancora abbastanza dati per analizzare le correlazioni
                tra orari e argomenti.
              </p>
            )}
            {correlations.map((c, idx) => (
              <div
                key={`${c.hour}-${c.topic}-${idx}`}
                className="flex items-center justify-between rounded-xl bg-slate-900/80 border border-cyan-500/20 px-3 py-1.5"
              >
                <span className="text-cyan-100/90">
                  <span className="font-semibold">
                    {String(c.hour).padStart(2, "0")}:00
                  </span>{" "}
                  • {c.topic}
                </span>
                <span className="text-cyan-200/85 text-[11px]">
                  {c.count} interazioni
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Errori ricorrenti */}
        <div className="rounded-3xl border border-red-500/30 bg-gradient-to-b from-red-950/60 via-slate-950/90 to-slate-950/95 p-4 md:p-6 shadow-[0_0_24px_rgba(239,68,68,0.6)]">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-red-100/90 flex items-center gap-2">
              <AlertTriangle className="h-4 w-4" />
              Frasi che generano più errori
            </h2>
            <span className="text-[11px] text-red-100/80">
              {errors.totalErrors30} errori (30 giorni)
            </span>
          </div>
          <div className="space-y-2 max-h-52 overflow-y-auto pr-1 custom-scroll">
            {errors.commonErrorPatterns.length === 0 && (
              <p className="text-[12px] text-red-100/80">
                Nessun pattern di errore rilevante negli ultimi 30 giorni.
              </p>
            )}
            {errors.commonErrorPatterns.map((p, idx) => (
              <div
                key={idx}
                className="rounded-2xl border border-red-500/40 bg-red-950/40 px-3 py-2 text-[12px]"
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[11px] text-red-100/90">
                    #{idx + 1} • {p.count}×
                  </span>
                </div>
                <p className="text-[12px] text-red-50 break-words">
                  {p.question}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Knowledge & Suggerimenti AI */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Knowledge base generata */}
        <div className="rounded-3xl border border-cyan-500/30 bg-slate-950/90 p-4 md:p-6 shadow-[0_0_24px_rgba(56,189,248,0.4)]">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-cyan-100/90 flex items-center gap-2">
              <Brain className="h-4 w-4" />
              Ultimi pattern aggiunti alla knowledge base
            </h2>
          </div>
          <div className="space-y-2 max-h-60 overflow-y-auto pr-1 custom-scroll text-[12px]">
            {knowledgeDocs.length === 0 && (
              <p className="text-cyan-200/75">
                Nessun documento AI ancora generato. Il retraining automatico
                inizierà a popolare questa sezione in base ai log con feedback
                positivo.
              </p>
            )}
            {knowledgeDocs.map((doc) => (
              <div
                key={doc.id}
                className="rounded-2xl border border-cyan-500/30 bg-slate-900/80 px-3 py-2"
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="font-semibold text-cyan-50">
                    {doc.title}
                  </span>
                  <span className="text-[10px] text-cyan-200/80">
                    {new Date(doc.created_at).toLocaleDateString("it-IT")}
                  </span>
                </div>
                <p className="text-[11px] text-cyan-100/80 mb-1 line-clamp-2">
                  {doc.content}
                </p>
                {doc.tags && doc.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1 text-[10px]">
                    {doc.tags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded-full border border-cyan-500/30 bg-cyan-500/10 px-2 py-[2px]"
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

        {/* Suggerimenti proattivi */}
        <div className="rounded-3xl border border-emerald-400/40 bg-gradient-to-b from-emerald-900/50 via-slate-950/90 to-slate-950/95 p-4 md:p-6 shadow-[0_0_24px_rgba(16,185,129,0.7)]">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-emerald-50 flex items-center gap-2">
              <Sparkles className="h-4 w-4" />
              Suggerimenti operativi AI
            </h2>
          </div>
          <div className="space-y-2 text-[12px]">
            {insights.length === 0 && (
              <p className="text-emerald-100/85">
                Al momento non sono emerse criticità particolari. L&apos;AI sta
                lavorando in modo stabile sui pattern attuali.
              </p>
            )}
            {insights.map((txt, idx) => (
              <div
                key={idx}
                className="rounded-2xl border border-emerald-400/40 bg-emerald-900/40 px-3 py-2"
              >
                <p className="text-emerald-50">{txt}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* scrollbar custom per le liste interne */}
      <style jsx global>{`
        .custom-scroll::-webkit-scrollbar {
          width: 6px;
        }
        .custom-scroll::-webkit-scrollbar-thumb {
          background: linear-gradient(
            to bottom,
            rgba(56, 189, 248, 0.95),
            rgba(129, 140, 248, 0.9)
          );
          border-radius: 999px;
        }
        .custom-scroll::-webkit-scrollbar-track {
          background: transparent;
        }
      `}</style>
    </div>
  );
}

function Card({
  label,
  icon,
  value,
  helper,
}: {
  label: string;
  icon: React.ReactNode;
  value: number | string;
  helper?: string;
}) {
  return (
    <div className="rounded-3xl border border-cyan-500/30 bg-gradient-to-b from-slate-900/90 via-slate-950/90 to-slate-950/95 px-4 py-4 shadow-[0_0_24px_rgba(56,189,248,0.45)]">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2 text-[11px] text-cyan-100/80">
          <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-cyan-500/10 border border-cyan-400/60">
            {icon}
          </span>
          <span>{label}</span>
        </div>
      </div>
      <div className="text-2xl font-semibold text-cyan-50">
        {typeof value === "number" ? value.toLocaleString("it-IT") : value}
      </div>
      {helper && (
        <div className="mt-1 text-[11px] text-cyan-100/70">{helper}</div>
      )}
    </div>
  );
}
