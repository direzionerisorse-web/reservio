"use client";

import { useEffect, useState } from "react";

export default function RealtimeMonitor() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    const res = await fetch("/api/realtime/status");
    const json = await res.json();
    setData(json);
    setLoading(false);
  };

  useEffect(() => {
    load();
    const interval = setInterval(load, 15000); // 15 sec
    return () => clearInterval(interval);
  }, []);

  if (loading && !data)
    return (
      <div className="p-8 text-white">⏳ Carico situazione in tempo reale…</div>
    );

  return (
    <div className="p-8 space-y-6 text-white">
      <h1 className="text-3xl font-bold">Real-Time Monitor</h1>
      <p className="text-neutral-400">
        Aggiornamento automatico ogni 15 secondi
      </p>

      <button
        onClick={load}
        className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 transition"
      >
        Aggiorna ora
      </button>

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
          <span className="text-3xl font-bold">
            {data?.permanenzaMedia} min
          </span>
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
