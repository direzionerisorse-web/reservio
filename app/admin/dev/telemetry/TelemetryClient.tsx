// app/admin/dev/telemetry/TelemetryClient.tsx
"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabaseClient";

type ByEndpoint = Record<string, { hits: number; dedupes: number }>;

type TelemetryPayload = {
  ok: boolean;
  ts?: string;
  restaurant_id?: string;
  counters?: {
    hits?: number;
    dedupes?: number;
    byEndpoint?: ByEndpoint;
  };
};

function clampInt(n: unknown): number {
  const x = typeof n === "number" ? n : Number(n);
  if (!Number.isFinite(x)) return 0;
  return Math.max(0, Math.floor(x));
}

export default function TelemetryClient() {
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string>("");
  const [data, setData] = useState<TelemetryPayload | null>(null);

  const [autoRefresh, setAutoRefresh] = useState(true);
  const [intervalSec, setIntervalSec] = useState(3);
  const [restaurantId, setRestaurantId] = useState(
    "64291b96-82e5-4c7f-a5d2-4b2a10e06eaf"
  );

  const counters = data?.counters || {};
  const hits = clampInt(counters.hits);
  const dedupes = clampInt(counters.dedupes);

  const endpointRows = useMemo(() => {
    const byEndpoint = (data?.counters?.byEndpoint || {}) as ByEndpoint;

    const rows = Object.entries(byEndpoint).map(([k, v]) => ({
      endpoint: k,
      hits: clampInt(v?.hits),
      dedupes: clampInt(v?.dedupes),
    }));

    rows.sort(
      (a, b) =>
        b.dedupes - a.dedupes ||
        b.hits - a.hits ||
        a.endpoint.localeCompare(b.endpoint)
    );

    return rows;
  }, [data?.counters?.byEndpoint]);

  const fetchTelemetry = useCallback(async () => {
    setErr("");
    setLoading(true);
    try {
      const sess = await supabase.auth.getSession();
      const token = sess.data.session?.access_token || null;
      if (!token) {
        setErr(
          "Non sei loggato (token mancante). Apri una pagina admin e rifai login."
        );
        setData(null);
        return;
      }

      const qs = restaurantId
        ? `?restaurant_id=${encodeURIComponent(restaurantId)}`
        : "";
      const res = await fetch(`/api/admin/dev/idempotency-telemetry${qs}`, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
        },
        cache: "no-store",
      });

      if (!res.ok) {
        // fail-closed: non dettagliamo troppo
        setErr(`Accesso negato o endpoint non disponibile (HTTP ${res.status}).`);
        setData(null);
        return;
      }

      const json = (await res.json()) as TelemetryPayload;
      if (!json?.ok) {
        setErr("Risposta non valida (ok=false).");
        setData(null);
        return;
      }

      setData(json);
    } catch {
      setErr("Errore di rete durante il fetch della telemetria.");
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [restaurantId]);

  useEffect(() => {
    // primo fetch
    fetchTelemetry();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!autoRefresh) return;
    const ms = Math.max(1, clampInt(intervalSec)) * 1000;
    const t = setInterval(() => {
      fetchTelemetry();
    }, ms);
    return () => clearInterval(t);
  }, [autoRefresh, intervalSec, fetchTelemetry]);

  return (
    <div className="space-y-6">
      <div className="rounded-3xl border border-white/10 bg-black/20 p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-2">
            <div className="text-sm text-white/55">Endpoint</div>
            <div className="font-mono text-sm text-white/80">
              /api/admin/dev/idempotency-telemetry
            </div>
            {data?.ts ? (
              <div className="text-xs text-white/45">
                Ultimo update:{" "}
                <span className="text-white/70">{data.ts}</span>
              </div>
            ) : null}
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="space-y-1">
              <div className="text-xs text-white/55">
                restaurant_id (opzionale)
              </div>
              <input
                value={restaurantId}
                onChange={(e) => setRestaurantId(e.target.value)}
                placeholder="uuid tenant"
                className="w-full sm:w-[420px] rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-sm text-white outline-none focus:border-white/20"
              />
            </div>

            <div className="flex items-center gap-3">
              <button
                onClick={fetchTelemetry}
                className="rounded-2xl border border-white/10 bg-white/[0.06] px-4 py-2 text-sm font-semibold text-white hover:bg-white/[0.10] disabled:opacity-60"
                disabled={loading}
              >
                {loading ? "Aggiorno…" : "Aggiorna"}
              </button>

              <label className="flex items-center gap-2 text-sm text-white/70">
                <input
                  type="checkbox"
                  checked={autoRefresh}
                  onChange={(e) => setAutoRefresh(e.target.checked)}
                  className="h-4 w-4 rounded border-white/20 bg-black/30"
                />
                Auto
              </label>

              <select
                value={intervalSec}
                onChange={(e) => setIntervalSec(Number(e.target.value))}
                className="rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-sm text-white outline-none focus:border-white/20"
                disabled={!autoRefresh}
              >
                <option value={2}>2s</option>
                <option value={3}>3s</option>
                <option value={5}>5s</option>
                <option value={10}>10s</option>
              </select>
            </div>
          </div>
        </div>

        {err ? (
          <div className="mt-4 rounded-2xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-200">
            {err}
          </div>
        ) : null}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-6">
          <div className="text-xs text-white/55">Hits (totale)</div>
          <div className="mt-2 text-3xl font-extrabold text-white">{hits}</div>
        </div>

        <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-6">
          <div className="text-xs text-white/55">Dedupes (totale)</div>
          <div className="mt-2 text-3xl font-extrabold text-white">{dedupes}</div>
        </div>

        <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-6">
          <div className="text-xs text-white/55">Dedup rate</div>
          <div className="mt-2 text-3xl font-extrabold text-white">
            {hits > 0 ? `${Math.round((dedupes / hits) * 100)}%` : "0%"}
          </div>
          <div className="mt-2 text-xs text-white/45">(dedupes / hits)</div>
        </div>
      </div>

      <div className="rounded-3xl border border-white/10 bg-black/20 p-6">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <div className="text-lg font-extrabold text-white">Per endpoint</div>
            <div className="text-xs text-white/55">Ordine: dedupes ↓, hits ↓</div>
          </div>
          <div className="text-xs text-white/45">
            Endpoints:{" "}
            <span className="text-white/70">{endpointRows.length}</span>
          </div>
        </div>

        <div className="overflow-hidden rounded-2xl border border-white/10">
          <table className="w-full">
            <thead className="bg-white/[0.04]">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold text-white/70">
                  Endpoint
                </th>
                <th className="px-4 py-3 text-right text-xs font-semibold text-white/70">
                  Hits
                </th>
                <th className="px-4 py-3 text-right text-xs font-semibold text-white/70">
                  Dedupes
                </th>
              </tr>
            </thead>
            <tbody>
              {endpointRows.length === 0 ? (
                <tr>
                  <td className="px-4 py-4 text-sm text-white/55" colSpan={3}>
                    Nessun dato ancora. Fai qualche chiamata agli endpoint idempotenti e poi aggiorna.
                  </td>
                </tr>
              ) : (
                endpointRows.map((r) => (
                  <tr key={r.endpoint} className="border-t border-white/10">
                    <td className="px-4 py-3">
                      <div className="font-mono text-xs text-white/80">
                        {r.endpoint}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right text-sm text-white">
                      {r.hits}
                    </td>
                    <td className="px-4 py-3 text-right text-sm text-white">
                      {r.dedupes}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {data?.restaurant_id ? (
          <div className="mt-3 text-xs text-white/45">
            Tenant validato via membership:{" "}
            <span className="text-white/70">{data.restaurant_id}</span>
          </div>
        ) : null}
      </div>
    </div>
  );
}