// app/admin/realtime/page.tsx
"use client";

import { useEffect, useState } from "react";

export default function RealtimeMonitor() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/realtime/status", { cache: "no-store" });
      const json = await res.json().catch(() => null);

      if (!res.ok) {
        const msg =
          (json && (json.error || json.message)) ||
          `HTTP ${res.status} ${res.statusText}`;
        throw new Error(String(msg));
      }

      setData(json);
    } catch (e: any) {
      setError(String(e?.message || e));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    const interval = window.setInterval(load, 15000);
    return () => window.clearInterval(interval);
    
  }, []);

  if (loading && !data) {
    return (
      <div className="p-8 text-white">⏳ Carico situazione in tempo reale…</div>
    );
  }

  if (error && !data) {
    return (
      <div className="p-8 text-white space-y-3">
        <h1 className="text-2xl font-bold">Real-Time Monitor</h1>
        <p className="text-rose-300">⚠️ {error}</p>
        <button
          onClick={load}
          className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 transition"
        >
          Riprova
        </button>
      </div>
    );
  }

  return (
    <div className="p-8 space-y-6 text-white">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Real-Time Monitor</h1>
          <p className="text-neutral-400">
            Aggiornamento automatico ogni 15 secondi
          </p>
          {error ? <p className="text-xs text-rose-300 mt-2">⚠️ {error}</p> : null}
        </div>

        <button
          onClick={load}
          className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 transition"
        >
          Aggiorna ora
        </button>
      </div>

      <div className="grid grid-cols-3 gap-4 mt-6">
        <Card title="Arrivati / Check-in">
          <span className="text-3xl font-bold">
            {data?.arrivati} / {data?.totali}
          </span>
        </Card>

        <Card title="Tavoli Occupati">
          <span className="text-3xl font-bold">{data?.tavoliOccupati}</span>
        </Card>

        <Card title="Tavoli Liberi">
          <span className="text-3xl font-bold">{data?.tavoliLiberi}</span>
        </Card>

        <Card title="In Arrivo">
          <span className="text-3xl font-bold">{data?.inArrivo}</span>
        </Card>

        <Card title="Lista Attesa">
          <span className="text-3xl font-bold">{data?.waiting}</span>
        </Card>

        <Card title="Media Permanenza">
          <span className="text-3xl font-bold">{data?.permanenzaMedia} min</span>
        </Card>
      </div>
    </div>
  );
}

function Card({ title, children }: { title: string; children: any }) {
  return (
    <div className="p-5 rounded-xl bg-neutral-900 border border-neutral-700 shadow-lg flex flex-col gap-2">
      <p className="text-neutral-400">{title}</p>
      <div>{children}</div>
    </div>
  );
}
