"use client";

import { useState, useEffect } from "react";

import { useRestaurantStore } from "@/lib/store";
import { supabase } from "@/lib/supabaseClient";

export default function RunAnalyticsButton() {
  const [loading, setLoading] = useState(false);
  const [lastGenerated, setLastGenerated] = useState<string | null>(null);
  const [toast, setToast] = useState<{
    type: "success" | "error";
    msg: string;
  } | null>(null);
  const restaurantId = useRestaurantStore((state: any) =>
    (state?.restaurantId ||
      state?.restaurant_id ||
      state?.selectedRestaurantId ||
      state?.selectedRestaurant?.id ||
      null) as string | null,
  );

  // Carica data ultima generazione
  useEffect(() => {
    async function load() {
      try {
        if (!restaurantId) return;
        const { data: auth } = await supabase.auth.getSession();
        const token = auth.session?.access_token;
        if (!token) return;
        const params = new URLSearchParams({ restaurant_id: restaurantId });
        const res = await fetch(`/api/analytics/last-summary?${params}`, {
          cache: "no-store",
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json();
        if (data?.date) setLastGenerated(data.date);
      } catch {}
    }
    load();
  }, [restaurantId]);

  async function runAnalytics() {
    setLoading(true);
    setToast(null);

    try {
      if (!restaurantId) throw new Error("Seleziona un ristorante");
      const { data: auth } = await supabase.auth.getSession();
      const token = auth.session?.access_token;
      if (!token) throw new Error("Sessione scaduta");
      const res = await fetch("/api/run-analytics", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ restaurant_id: restaurantId }),
      });
      const data = await res.json();

      if (data.ok) {
        setLastGenerated(data.data?.date ?? null);

        // toast successo
        setToast({ type: "success", msg: "Storico generato correttamente!" });

        // aggiorna grafici
        setTimeout(() => {
          window.location.reload();
        }, 1500);
      } else {
        setToast({
          type: "error",
          msg: "Errore: " + (data.error ?? "Sconosciuto"),
        });
      }
    } catch (err: any) {
      setToast({ type: "error", msg: "Errore rete: " + err.message });
    }

    setLoading(false);

    // chiude toast dopo 3s
    setTimeout(() => setToast(null), 3000);
  }

  return (
    <div className="mb-6 relative">
      {/* Pulsante */}
      <button
        onClick={runAnalytics}
        disabled={loading}
        className="px-4 py-2 rounded-lg text-sm font-bold 
          bg-teal-500 text-black 
          shadow-[0_0_15px_rgba(0,255,230,0.6)] 
          hover:bg-teal-400 transition disabled:opacity-50"
      >
        {loading ? "⏳ Generazione..." : "⚡ Genera storico manualmente"}
      </button>

      {/* Ultima generazione */}
      {lastGenerated && (
        <p className="mt-2 text-xs text-slate-400">
          Ultima generazione:{" "}
          <span className="text-teal-300">{lastGenerated}</span>
        </p>
      )}

      {/* TOAST */}
      {toast && (
        <div
          className={`
          absolute top-[50px] left-0 px-4 py-2 rounded-lg text-sm font-bold min-w-[220px]
          shadow-lg border
          ${
            toast.type === "success"
              ? "bg-emerald-900/80 text-emerald-300 border-emerald-400"
              : "bg-red-900/80 text-red-300 border-red-400"
          }
        `}
        >
          {toast.msg}
        </div>
      )}
    </div>
  );
}
