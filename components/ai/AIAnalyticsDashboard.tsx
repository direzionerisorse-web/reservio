// components/ai/AIAnalyticsDashboard.tsx
"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Activity,
  Brain,
  Clock3,
  AlertTriangle,
  Sparkles,
  Users,
  Flame,
  MessageCircle,
  ArrowRight,
} from "lucide-react";
import { useRestaurantStore } from "@/lib/store";
import { supabase } from "@/lib/supabaseClient";

// =====================
// Tipi risposta /api/ai/operational
// =====================

type LiveNow = {
  dateIso: string;
  timeLabel: string;
  totalGuestsToday: number;
  totalReservationsToday: number;
  totalTables?: number;
  occupiedTables?: number;
  waitingCount?: number;
  waitingGuests?: number;
  specialNotes?: Array<{
    time?: string | null;
    area?: string | null;
    label: string;
    count: number;
  }>;
  hotAreas?: Array<{
    area: string;
    loadPercent: number;
    guests: number;
    reservations: number;
    occupiedTables?: number;
    totalTables?: number;
  }>;
};

type ForecastNextHours = {
  windowHours: number;
  peakSlots?: Array<{
    time: string;
    expectedGuests: number;
    expectedReservations: number;
    loadPercent?: number;
    confidence?: number;
  }>;
  risk?: {
    noShowRisk?: number;
    overloadRisk?: number;
    confidence?: number;
  };
  suggestedActions?: Array<{
    title: string;
    reason?: string;
    action: {
      type: "navigate" | "open" | "none";
      target?: string;
      payload?: any;
    };
    safe: true;
  }>;
};

type LearningSnapshot = {
  feedback7d?: { up: number; down: number; neutral: number };
  patterns?: Array<{
    id: string;
    title: string;
    insight: string;
    confidence: number;
    seenCount: number;
    lastSeenAt?: string | null;
    scope?: {
      area?: string | null;
      daypart?: string | null;
      channel?: string | null;
    };
    suggestedActions?: Array<{
      title: string;
      action: {
        type: "navigate" | "open" | "none";
        target?: string;
        payload?: any;
      };
      safe: true;
    }>;
  }>;
};

type OperationalResponse = {
  live: LiveNow;
  forecast?: ForecastNextHours | null;
  learning?: LearningSnapshot | null;
  insights?: string[];
};

// =====================
// Tenant helper (client)
// =====================

function readCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const m = document.cookie.match(new RegExp("(^| )" + name + "=([^;]+)"));
  return m ? decodeURIComponent(m[2]) : null;
}

function safeTrim(v: any): string | null {
  const s = (v ?? "").toString().trim();
  return s ? s : null;
}

function getTenantIdClientFallback(): string | null {
  const fromCookie =
    readCookie("active-restaurant-id") ||
    readCookie("restaurant_id") ||
    readCookie("restaurantId") ||
    readCookie("tenantId") ||
    readCookie("x-restaurant-id") ||
    readCookie("x-tenant-id");

  const ck = safeTrim(fromCookie);
  if (ck) return ck;

  try {
    const ls =
      localStorage.getItem("wepax_restaurant_id") ||
      localStorage.getItem("restaurant_id") ||
      localStorage.getItem("active-restaurant-id") ||
      localStorage.getItem("restaurantId") ||
      localStorage.getItem("tenantId");

    const v = safeTrim(ls);
    if (v) return v;
  } catch {
    // ignore
  }

  return null;
}

// =====================
// Utils UI
// =====================

function clamp(n: number, a: number, b: number) {
  return Math.max(a, Math.min(b, n));
}

function formatFreshnessLabel(lastOkAt: number | null) {
  if (!lastOkAt) return "In attesa di dati";
  const sec = Math.floor((Date.now() - lastOkAt) / 1000);
  if (sec < 10) return "Aggiornato ora";
  if (sec < 60) return `Aggiornato ${sec}s fa`;
  const min = Math.floor(sec / 60);
  if (min === 1) return "Aggiornato 1 min fa";
  return `Aggiornato ${min} min fa`;
}

function formatErrLabel(lastErrAt: number | null) {
  if (!lastErrAt) return null;
  const sec = Math.floor((Date.now() - lastErrAt) / 1000);
  if (sec < 10) return "Errore appena rilevato";
  if (sec < 60) return `Ultimo errore ${sec}s fa`;
  const min = Math.floor(sec / 60);
  if (min === 1) return "Ultimo errore 1 min fa";
  return `Ultimo errore ${min} min fa`;
}

function isStale(lastOkAt: number | null, staleAfterMs = 120000) {
  if (!lastOkAt) return true;
  return Date.now() - lastOkAt > staleAfterMs;
}

function fmtOrNA(v: any) {
  const s = typeof v === "string" ? v.trim() : v;
  if (s === null || s === undefined || s === "" || s === "n.d." || s === "n/a")
    return "Non disponibile";
  return s;
}

function backoffHint(consecutiveErrors: number) {
  if (!consecutiveErrors) return null;
  if (consecutiveErrors === 1) return "Riprovo tra poco (backoff leggero).";
  if (consecutiveErrors <= 3)
    return "Connessione instabile: aumento progressivo dell’intervallo.";
  return "Instabilità persistente: backoff massimo + jitter per evitare storm.";
}

function severityFromErrors(n: number) {
  if (n <= 0) return "ok" as const;
  if (n <= 2) return "warn" as const;
  return "crit" as const;
}

// =====================
// Dashboard
// =====================

export default function AIAnalyticsDashboard() {
  const [data, setData] = useState<OperationalResponse | null>(null);
  const [fallbackMode, setFallbackMode] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Auto refresh state
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastOkAt, setLastOkAt] = useState<number | null>(null);
  const [lastErrAt, setLastErrAt] = useState<number | null>(null);
  const [consecutiveErrors, setConsecutiveErrors] = useState(0);

  const abortRef = useRef<AbortController | null>(null);
  const timerRef = useRef<number | null>(null);

  // Config refresh
  const baseIntervalMs = 15000; // configurabile
  const maxIntervalMs = 120000; // configurabile
  const staleAfterMs = 120000; // configurabile

  // ✅ 1) store (prima scelta)
  const tenantIdFromStore = useRestaurantStore((s: any) => {
    return (s?.restaurantId ||
      s?.restaurant_id ||
      s?.selectedRestaurantId ||
      s?.selectedRestaurant?.id ||
      null) as string | null;
  });

  // ✅ 2) fallback cookie/localStorage
  const tenantId = useMemo(() => {
    return safeTrim(tenantIdFromStore) || getTenantIdClientFallback();
  }, [tenantIdFromStore]);

  const clearTimer = () => {
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  const abortInFlight = () => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
  };

  const computeNextInterval = useCallback(
    (errs: number) => {
      const factor = clamp(Math.pow(2, Math.max(0, errs)), 1, 8); // 1x..8x
      const ms = Math.min(maxIntervalMs, baseIntervalMs * factor);

      // jitter leggero (evita storm su più client)
      const jitter = ms * 0.12;
      const v = ms + (Math.random() * 2 - 1) * jitter;
      return Math.max(800, Math.round(v));
    },
    [baseIntervalMs, maxIntervalMs],
  );

  const scheduleNext = useCallback((ms: number) => {
    clearTimer();
    timerRef.current = window.setTimeout(() => {
      void refreshNow("timer");
    }, ms);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const refreshNow = useCallback(
    async (_reason: "timer" | "manual" | "realtime" | "visible") => {
      if (!tenantId) return;

      // Pausa se tab non visibile
      if (typeof document !== "undefined" && document.hidden) return;

      abortInFlight();
      const ac = new AbortController();
      abortRef.current = ac;

      setIsRefreshing(true);
      setError(null);

      try {
        // 1) operational
        const op = await fetch("/api/ai/operational", {
          headers: { "x-tenant-id": tenantId },
          signal: ac.signal,
        });

        if (op.ok) {
          const json = (await op.json()) as OperationalResponse;
          setData(json);
          setFallbackMode(false);

          setLastOkAt(Date.now());
          setConsecutiveErrors(0);
          // non azzero lastErrAt: serve come memoria “ultimo errore” per diagnosi
          scheduleNext(computeNextInterval(0));
          return;
        }

        // 2) fallback legacy
        const fb = await fetch("/api/ai/analytics", {
          headers: { "x-tenant-id": tenantId },
          signal: ac.signal,
        });

        if (!fb.ok) {
          throw new Error("Dati non disponibili al momento. Riprova tra poco.");
        }

        const legacy = await fb.json();
        const now = new Date();
        const nowIso = now.toISOString().slice(0, 10);
        const timeLabel = now.toTimeString().slice(0, 5);

        const shim: OperationalResponse = {
          live: {
            dateIso: nowIso,
            timeLabel,
            totalGuestsToday: 0,
            totalReservationsToday: 0,
            totalTables: undefined,
            occupiedTables: undefined,
            waitingCount: undefined,
            waitingGuests: undefined,
            specialNotes: [],
            hotAreas: [],
          },
          forecast: null,
          learning: {
            feedback7d: { up: 0, down: 0, neutral: 0 },
            patterns: [],
          },
          insights: Array.isArray(legacy?.insights) ? legacy.insights : [],
        };

        setData(shim);
        setFallbackMode(true);

        setLastOkAt(Date.now());
        setConsecutiveErrors(0);
        scheduleNext(computeNextInterval(0));
      } catch (err: any) {
        if (err?.name === "AbortError") return;

        console.error("AIAnalyticsDashboard refresh error:", err);
        setError(
          err?.message || "Impossibile aggiornare ora. Riprova tra poco.",
        );

        const errTs = Date.now();
        setLastErrAt(errTs);

        setConsecutiveErrors((prev) => {
          const next = prev + 1;
          scheduleNext(computeNextInterval(next));
          return next;
        });
      } finally {
        setIsRefreshing(false);
        abortRef.current = null;
        setLoading(false);
      }
    },
    [computeNextInterval, scheduleNext, tenantId],
  );

  // Primo load + polling intelligente
  useEffect(() => {
    setLoading(true);
    setError(null);

    if (!tenantId) {
      setData(null);
      setLoading(false);
      setError("Seleziona un ristorante per vedere l’analisi operativa.");
      return;
    }

    scheduleNext(250);

    const onVis = () => {
      if (typeof document === "undefined") return;
      if (!document.hidden) {
        scheduleNext(200);
      }
    };

    if (typeof document !== "undefined") {
      document.addEventListener("visibilitychange", onVis);
    }

    return () => {
      if (typeof document !== "undefined") {
        document.removeEventListener("visibilitychange", onVis);
      }
      clearTimer();
      abortInFlight();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tenantId]);

  // Realtime: se disponibile, “pungola” un refresh (non sostituisce polling)
  useEffect(() => {
    if (!tenantId) return;
    if (!supabase) return;

    let active = true;

    try {
      const ch = supabase
        .channel(`ai-analytics:${tenantId}`)
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "table_occupancy" },
          () => {
            if (!active) return;
            scheduleNext(250);
          },
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "reservations" },
          () => {
            if (!active) return;
            scheduleNext(250);
          },
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "ops_memory_items" },
          () => {
            if (!active) return;
            scheduleNext(400);
          },
        )
        .subscribe();

      return () => {
        active = false;
        try {
          supabase.removeChannel(ch);
        } catch {
          //
        }
      };
    } catch {
      // realtime non disponibile, nessun problema: polling resta
      return;
    }
  }, [tenantId, scheduleNext]);

  if (loading) {
    return (
      <div className="p-6 text-cyan-100/85">Caricamento analisi operativa…</div>
    );
  }

  if (error || !data) {
    return (
      <div className="p-6">
        <div className="rounded-2xl border border-amber-400/30 bg-amber-500/8 px-6 py-4 text-amber-50">
          <div className="flex items-center gap-3">
            <AlertTriangle className="h-5 w-5" />
            <div>
              <p className="font-semibold">Analisi non disponibile</p>
              <p className="text-sm opacity-85">{error}</p>
            </div>
          </div>
          <div className="mt-3 text-xs text-amber-100/70">
            Seleziona un ristorante dal menu e ricarica la pagina.
          </div>
        </div>
      </div>
    );
  }

  const live = data.live;
  const forecast = data.forecast ?? null;
  const learning = data.learning ?? null;

  const hotAreas = (live.hotAreas || []).slice(0, 6);
  const specialNotes = (live.specialNotes || []).slice(0, 6);

  const fb = learning?.feedback7d;
  const patterns = (learning?.patterns || []).slice(0, 6);

  const peakSlots = (forecast?.peakSlots || []).slice(0, 6);
  const suggested = (forecast?.suggestedActions || []).slice(0, 4);

  const overload = forecast?.risk?.overloadRisk ?? null;
  const overloadPct = overload === null ? null : Math.round(overload * 100);

  const freshnessLabel = formatFreshnessLabel(lastOkAt);
  const stale = isStale(lastOkAt, staleAfterMs);

  const errLabel = formatErrLabel(lastErrAt);
  const errSev = severityFromErrors(consecutiveErrors);
  const errHint = backoffHint(consecutiveErrors);

  const healthPill =
    errSev === "ok"
      ? {
          cls: "border-emerald-400/35 bg-emerald-500/8 text-emerald-100",
          icon: <Sparkles className="h-3.5 w-3.5" />,
          text: "Stabile",
        }
      : errSev === "warn"
        ? {
            cls: "border-amber-400/35 bg-amber-500/8 text-amber-100",
            icon: <AlertTriangle className="h-3.5 w-3.5" />,
            text: `Instabile (${consecutiveErrors})`,
          }
        : {
            cls: "border-rose-400/35 bg-rose-500/8 text-rose-100",
            icon: <AlertTriangle className="h-3.5 w-3.5" />,
            text: `Critico (${consecutiveErrors})`,
          };

  return (
    <div className="space-y-6 p-6 text-slate-100 md:p-8">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-cyan-400/35 bg-cyan-500/8 shadow-[0_0_10px_rgba(56,189,248,0.18)]">
              <Brain className="h-5 w-5 text-cyan-200" />
            </div>
            <div>
              <h1 className="text-xl font-semibold tracking-tight md:text-2xl">
                AI Operational Intelligence
              </h1>
              <p className="mt-1 text-sm text-cyan-100/70">
                Presente, previsione e apprendimento continuo.
              </p>
            </div>
          </div>

          {/* Health line (usa consecutiveErrors + lastErrAt) */}
          <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px]">
            <span
              className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 ${healthPill.cls}`}
            >
              {healthPill.icon}
              <span className="font-semibold">{healthPill.text}</span>
              {errLabel ? (
                <span className="opacity-80">• {errLabel}</span>
              ) : null}
            </span>

            {errHint ? (
              <span className="text-cyan-100/60">{errHint}</span>
            ) : (
              <span className="text-cyan-100/60">
                Polling + realtime: refresh discreto e continuo.
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-col items-end gap-2">
          {fallbackMode ? (
            <span className="inline-flex items-center gap-2 rounded-full border border-amber-400/35 bg-amber-500/8 px-3 py-1 text-xs text-amber-100">
              <AlertTriangle className="h-3.5 w-3.5" />
              Modalità semplificata
            </span>
          ) : (
            <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/35 bg-emerald-500/8 px-3 py-1 text-xs text-emerald-100">
              <Sparkles className="h-3.5 w-3.5" />
              Operativo attivo
            </span>
          )}

          <div className="flex items-center gap-2 text-[11px] text-cyan-200/70">
            <span className={stale ? "text-amber-100/85" : ""}>
              {freshnessLabel}
            </span>
            <span className="opacity-60">•</span>
            <button
              type="button"
              onClick={() => void refreshNow("manual")}
              className="rounded-full border border-cyan-300/25 bg-slate-950/40 px-2 py-0.5 text-[11px] text-cyan-100/85 hover:bg-cyan-500/8"
              title="Aggiorna"
              aria-label="Aggiorna"
            >
              {isRefreshing ? "Aggiornamento…" : "Aggiorna"}
            </button>
          </div>

          {stale && (
            <div className="text-[11px] text-amber-100/75">
              Dati non aggiornati. Continuiamo a riprovare.
            </div>
          )}
        </div>
      </div>

      {/* ADESSO */}
      <section className="rounded-3xl border border-cyan-500/14 bg-gradient-to-b from-slate-900/65 via-slate-950/72 to-slate-950/86 p-5 shadow-[0_0_12px_rgba(56,189,248,0.12)]">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-cyan-100/90">
            <Activity className="h-4 w-4" />
            Adesso
          </h2>
        </div>

        <div className="grid gap-4 md:grid-cols-4">
          <KpiCard
            label="Coperti previsti oggi"
            icon={<Users className="h-4 w-4" />}
            value={live.totalGuestsToday}
            helper="Stima operativa"
          />
          <KpiCard
            label="Prenotazioni oggi"
            icon={<MessageCircle className="h-4 w-4" />}
            value={live.totalReservationsToday}
            helper="Prenotazioni attive"
          />
          <KpiCard
            label="Tavoli occupati"
            icon={<Flame className="h-4 w-4" />}
            value={
              typeof live.occupiedTables === "number" &&
              typeof live.totalTables === "number"
                ? `${live.occupiedTables} / ${live.totalTables}`
                : "Non disponibile"
            }
            helper={
              typeof live.occupiedTables === "number"
                ? "Stato sala"
                : "Non disponibile"
            }
          />
          <KpiCard
            label="Lista d’attesa"
            icon={<Clock3 className="h-4 w-4" />}
            value={
              typeof live.waitingCount === "number"
                ? live.waitingCount
                : "Non disponibile"
            }
            helper={
              typeof live.waitingGuests === "number"
                ? `${live.waitingGuests} ospiti`
                : "Non disponibile"
            }
          />
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <div className="rounded-2xl border border-cyan-500/12 bg-slate-950/52 p-4">
            <div className="mb-2 text-xs font-semibold text-cyan-100/90">
              Aree sotto pressione
            </div>

            {hotAreas.length === 0 ? (
              <p className="text-sm text-cyan-100/70">
                Nessuna area segnalata.
              </p>
            ) : (
              <div className="space-y-2">
                {hotAreas.map((a) => (
                  <div
                    key={a.area}
                    className="flex items-center justify-between rounded-xl border border-cyan-500/10 bg-slate-900/30 px-3 py-2"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-sm text-cyan-50">
                        {a.area}
                        <span className="ml-2 text-[11px] text-cyan-200/70">
                          {a.guests} pax • {a.reservations} pren.
                        </span>
                      </div>
                      <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-900/70">
                        <div
                          className="h-full bg-gradient-to-r from-cyan-400 to-emerald-400"
                          style={{
                            width: `${clamp(a.loadPercent ?? 0, 0, 100)}%`,
                          }}
                        />
                      </div>
                    </div>
                    <div className="ml-3 text-xs font-semibold text-cyan-100">
                      {clamp(a.loadPercent ?? 0, 0, 100)}%
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-cyan-500/12 bg-slate-950/52 p-4">
            <div className="mb-2 text-xs font-semibold text-cyan-100/90">
              Note operative
            </div>

            {specialNotes.length === 0 ? (
              <p className="text-sm text-cyan-100/70">Nessuna nota rilevata.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {specialNotes.map((n) => (
                  <span
                    key={n.label}
                    className="inline-flex items-center gap-2 rounded-full border border-cyan-500/14 bg-cyan-500/8 px-3 py-1 text-xs text-cyan-50"
                  >
                    <span className="font-semibold">{n.count}×</span>
                    <span className="opacity-90">{n.label}</span>
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* PROSSIME ORE */}
      <section className="rounded-3xl border border-emerald-400/14 bg-gradient-to-b from-emerald-900/12 via-slate-950/72 to-slate-950/86 p-5 shadow-[0_0_12px_rgba(16,185,129,0.10)]">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-emerald-50">
            <Clock3 className="h-4 w-4" />
            Prossime ore
          </h2>
          <span className="text-[11px] text-emerald-100/70">
            {forecast ? `${forecast.windowHours}h` : "Non disponibile"}
          </span>
        </div>

        {!forecast ? (
          <p className="text-sm text-emerald-100/80">
            Previsioni non disponibili.
          </p>
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="rounded-2xl border border-emerald-400/12 bg-slate-950/52 p-4">
              <div className="mb-2 text-xs font-semibold text-emerald-50">
                Fasce di picco
              </div>
              {peakSlots.length === 0 ? (
                <p className="text-sm text-emerald-100/80">
                  Nessuna fascia rilevata.
                </p>
              ) : (
                <div className="space-y-2">
                  {peakSlots.map((s) => (
                    <div
                      key={s.time}
                      className="flex items-center justify-between rounded-xl border border-emerald-400/10 bg-emerald-900/8 px-3 py-2"
                    >
                      <div>
                        <div className="text-sm text-emerald-50">
                          <span className="font-semibold">{s.time}</span>
                          <span className="ml-2 text-[11px] text-emerald-100/70">
                            {s.expectedGuests} pax • {s.expectedReservations}{" "}
                            pren.
                          </span>
                        </div>
                        <div className="mt-1 text-[11px] text-emerald-100/70">
                          Carico:{" "}
                          {typeof s.loadPercent === "number"
                            ? `${s.loadPercent}%`
                            : "Non disponibile"}
                          {" • "}
                          Affidabilità:{" "}
                          {typeof s.confidence === "number"
                            ? s.confidence.toFixed(2)
                            : "Non disponibile"}
                        </div>
                      </div>
                      <span className="text-xs font-semibold text-emerald-50">
                        {typeof s.loadPercent === "number"
                          ? `${s.loadPercent}%`
                          : "—"}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-emerald-400/12 bg-slate-950/52 p-4">
              <div className="mb-2 text-xs font-semibold text-emerald-50">
                Rischi e azioni
              </div>

              <div className="mb-3 rounded-2xl border border-emerald-400/10 bg-emerald-900/8 px-3 py-2">
                <div className="flex items-center justify-between">
                  <span className="text-[12px] text-emerald-100/80">
                    Rischio sovraccarico
                  </span>
                  <span className="text-sm font-semibold text-emerald-50">
                    {overloadPct === null
                      ? "Non disponibile"
                      : `${overloadPct}%`}
                  </span>
                </div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-900/70">
                  <div
                    className="h-full bg-gradient-to-r from-emerald-400 to-cyan-400"
                    style={{ width: `${clamp(overloadPct ?? 0, 0, 100)}%` }}
                  />
                </div>
                <div className="mt-1 text-[11px] text-emerald-100/70">
                  Affidabilità:{" "}
                  {typeof forecast.risk?.confidence === "number"
                    ? forecast.risk.confidence.toFixed(2)
                    : "Non disponibile"}
                </div>
              </div>

              {suggested.length === 0 ? (
                <p className="text-sm text-emerald-100/80">
                  Nessuna azione suggerita.
                </p>
              ) : (
                <div className="space-y-2">
                  {suggested.map((a, idx) => (
                    <div
                      key={idx}
                      className="rounded-2xl border border-emerald-400/10 bg-emerald-900/8 px-3 py-2"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="truncate text-sm font-semibold text-emerald-50">
                            {a.title}
                          </div>
                          {a.reason && (
                            <div className="mt-0.5 text-[11px] text-emerald-100/70">
                              {a.reason}
                            </div>
                          )}
                        </div>
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/14 bg-emerald-500/8 px-2 py-0.5 text-[11px] text-emerald-100">
                          <ArrowRight className="h-3.5 w-3.5" />
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="mt-3 text-[11px] text-emerald-100/60">
                Mostriamo solo azioni eseguibili in sicurezza (apertura o
                navigazione).
              </div>
            </div>
          </div>
        )}
      </section>

      {/* APPRENDIMENTO */}
      <section className="rounded-3xl border border-violet-400/14 bg-gradient-to-b from-violet-900/12 via-slate-950/72 to-slate-950/86 p-5 shadow-[0_0_12px_rgba(139,92,246,0.10)]">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-violet-50">
            <Brain className="h-4 w-4" />
            Apprendimento
          </h2>
          <span className="text-[11px] text-violet-100/70">
            ultimi 7 giorni
          </span>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-2xl border border-violet-400/12 bg-slate-950/52 p-4">
            <div className="mb-2 text-xs font-semibold text-violet-50">
              Feedback
            </div>
            {!fb ? (
              <p className="text-sm text-violet-100/80">
                Nessun feedback disponibile.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2 text-sm">
                <Badge label={`👍 ${fb.up}`} />
                <Badge label={`➖ ${fb.neutral}`} />
                <Badge label={`👎 ${fb.down}`} />
              </div>
            )}

            {fallbackMode &&
              Array.isArray(data.insights) &&
              data.insights.length > 0 && (
                <div className="mt-4">
                  <div className="mb-2 text-xs font-semibold text-violet-50">
                    Suggerimenti
                  </div>
                  <div className="space-y-2">
                    {data.insights.slice(0, 3).map((t, i) => (
                      <div
                        key={i}
                        className="rounded-2xl border border-violet-400/12 bg-violet-900/8 px-3 py-2 text-sm text-violet-50"
                      >
                        {t}
                      </div>
                    ))}
                  </div>
                </div>
              )}
          </div>

          <div className="rounded-2xl border border-violet-400/12 bg-slate-950/52 p-4">
            <div className="mb-2 text-xs font-semibold text-violet-50">
              Evidenze ricorrenti
            </div>

            {patterns.length === 0 ? (
              <p className="text-sm text-violet-100/80">
                Nessuna evidenza disponibile.
              </p>
            ) : (
              <div className="space-y-2">
                {patterns.map((p) => (
                  <div
                    key={p.id}
                    className="rounded-2xl border border-violet-400/10 bg-violet-900/8 px-3 py-2"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold text-violet-50">
                          {p.title}
                        </div>
                        <div className="mt-0.5 text-[11px] text-violet-100/70 line-clamp-2">
                          {p.insight}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-xs font-semibold text-violet-50">
                          {Math.round((p.confidence ?? 0.5) * 100)}%
                        </div>
                        <div className="text-[11px] text-violet-100/70">
                          {p.seenCount}×
                        </div>
                      </div>
                    </div>

                    {(p.scope?.area ||
                      p.scope?.daypart ||
                      p.scope?.channel) && (
                      <div className="mt-2 flex flex-wrap gap-2 text-[11px] text-violet-100/70">
                        {p.scope?.area && (
                          <span className="rounded-full border border-violet-400/12 bg-violet-500/8 px-2 py-0.5">
                            {p.scope.area}
                          </span>
                        )}
                        {p.scope?.daypart && (
                          <span className="rounded-full border border-violet-400/12 bg-violet-500/8 px-2 py-0.5">
                            {p.scope.daypart}
                          </span>
                        )}
                        {p.scope?.channel && (
                          <span className="rounded-full border border-violet-400/12 bg-violet-500/8 px-2 py-0.5">
                            {p.scope.channel}
                          </span>
                        )}
                      </div>
                    )}

                    {Array.isArray(p.suggestedActions) &&
                      p.suggestedActions.length > 0 && (
                        <div className="mt-2 text-[11px] text-violet-100/70">
                          <div className="mb-1 font-semibold text-violet-50/90">
                            Azioni
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {p.suggestedActions.slice(0, 3).map((a, i) => (
                              <span
                                key={i}
                                className="inline-flex items-center gap-1 rounded-full border border-violet-400/12 bg-violet-500/8 px-2 py-1"
                              >
                                <span className="opacity-90">{a.title}</span>
                                <ArrowRight className="h-3.5 w-3.5 opacity-80" />
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Pulizia: niente “n.d.” visibili anche se arriva da API */}
      <style jsx global>{`
        /* zero rumore: nessuna texture qui, solo “glow” sobrio */
      `}</style>
    </div>
  );
}

function KpiCard({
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
  const displayValue =
    typeof value === "number"
      ? value.toLocaleString("it-IT")
      : String(fmtOrNA(value));

  return (
    <div className="rounded-3xl border border-cyan-500/12 bg-slate-950/48 px-4 py-4 shadow-[0_0_10px_rgba(56,189,248,0.10)]">
      <div className="mb-2 flex items-center justify-between">
        <div className="flex items-center gap-2 text-[11px] text-cyan-100/80">
          <span className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-cyan-400/28 bg-cyan-500/8">
            {icon}
          </span>
          <span>{label}</span>
        </div>
      </div>
      <div className="text-2xl font-semibold text-cyan-50">{displayValue}</div>
      {helper && (
        <div className="mt-1 text-[11px] text-cyan-100/70">
          {fmtOrNA(helper)}
        </div>
      )}
    </div>
  );
}

function Badge({ label }: { label: string }) {
  return (
    <span className="inline-flex items-center rounded-full border border-violet-400/14 bg-violet-500/8 px-3 py-1 text-sm text-violet-50">
      {label}
    </span>
  );
}
