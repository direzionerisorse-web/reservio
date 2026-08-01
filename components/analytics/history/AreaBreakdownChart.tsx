"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { supabase } from "@/lib/supabaseClient";
import { useRestaurantStore } from "@/lib/store";

const Chart = dynamic(() => import("react-apexcharts"), { ssr: false });

interface AreaRow {
  name: string;
  total_guests: number;
}

export default function AreaBreakdownChart() {
  const [data, setData] = useState<AreaRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const restaurantId = useRestaurantStore((state: any) =>
    (state?.restaurantId || state?.restaurant_id || state?.selectedRestaurantId || state?.selectedRestaurant?.id || null) as string | null,
  );

  useEffect(() => {
    const load = async () => {
      try {
        if (!restaurantId) throw new Error("Seleziona un ristorante");
        const { data: auth } = await supabase.auth.getSession();
        const token = auth.session?.access_token;
        if (!token) throw new Error("Sessione scaduta");
        const params = new URLSearchParams({ restaurant_id: restaurantId });
        const res = await fetch(`/api/analytics/areas-distribution?${params}`, {
          cache: "no-store",
          headers: { Authorization: `Bearer ${token}` },
        });
        const json = await res.json();

        if (json.error) {
          setError(json.error);
        } else {
          setData(json.data || []);
        }
      } catch (err: any) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    load();
  }, [restaurantId]);

  if (loading) {
    return (
      <div className="neon-card p-4">
        <p className="text-slate-300 text-sm">Carico distribuzione aree…</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="neon-card p-4">
        <p className="text-red-300 text-sm">Errore: {error}</p>
      </div>
    );
  }

  if (!data.length) {
    return (
      <div className="neon-card p-4">
        <p className="text-slate-300 text-sm">
          Nessun dato disponibile per le aree.
        </p>
      </div>
    );
  }

  const labels = data.map((a) => a.name);
  const series = data.map((a) => a.total_guests);

  const options: any = {
    labels,
    theme: { mode: "dark" },
    legend: { position: "bottom", labels: { colors: "#e5e7eb" } },
    dataLabels: { enabled: true },
  };

  return (
    <div className="neon-card p-4">
      <h2 className="text-xl font-bold text-teal-300 mb-2">
        🧩 Distribuzione aree (storico)
      </h2>
      <p className="text-slate-400 text-xs mb-2">
        Somma totale ospiti per area, calcolata dalle prenotazioni reali.
      </p>
      <Chart options={options} series={series} type="donut" height={330} />
    </div>
  );
}
