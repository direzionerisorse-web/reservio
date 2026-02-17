// components/DocsSyncButton.tsx
"use client";

import { useState } from "react";

export default function DocsSyncButton() {
  const [loading, setLoading] = useState(false);
  const [lastStatus, setLastStatus] = useState<string | null>(null);

  const handleClick = async () => {
    setLoading(true);
    setLastStatus(null);

    try {
      const res = await fetch("/api/docs-sync", {
        method: "POST",
      });

      const data = await res.json();
      if (!res.ok || !data.ok) {
        setLastStatus(
          data?.message ||
            data?.error ||
            "Errore durante la rigenerazione della documentazione.",
        );
        return;
      }

      setLastStatus(
        `✅ Documentazione aggiornata. File scansionati: ${data.files_scanned ?? "n/d"}, blocchi: ${
          data.chunks ?? "n/d"
        }.`,
      );
    } catch (_err: any) {
      setLastStatus("Errore di rete o server nel chiamare /api/docs-sync.");
    } finally {
      setLoading(false);
    }
  };

  const handleClearStatus = () => setLastStatus(null);

  return (
    <div className="flex flex-col gap-2 items-start no-print">
      <button
        onClick={handleClick}
        disabled={loading}
        className="inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold
                   bg-slate-900/80 border border-emerald-400/70 text-emerald-100
                   shadow-[0_0_12px_rgba(16,185,129,0.65)]
                   hover:bg-slate-900 hover:border-emerald-300
                   disabled:opacity-60 disabled:cursor-not-allowed
                   transition-colors"
      >
        {loading
          ? "⏳ Aggiornamento in corso..."
          : "🔄 Aggiorna documentazione AI"}
      </button>

      {lastStatus && (
        <div className="flex items-start gap-2 text-xs text-slate-200 bg-slate-900/70 border border-slate-700 rounded-lg px-3 py-2 max-w-xl">
          <span className="mt-0.5">💬</span>
          <div className="flex-1">
            <p>{lastStatus}</p>
            <button
              onClick={handleClearStatus}
              className="mt-1 underline text-slate-400 hover:text-slate-200"
            >
              Nascondi messaggio
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
