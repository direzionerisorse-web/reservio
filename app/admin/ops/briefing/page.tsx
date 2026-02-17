// app/admin/ops/briefing/page.tsx
"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import { useRestaurantStore } from "@/lib/store";
import OpsAudioEnterprisePanel from "../_components/OpsAudioEnterprisePanel";

type Shift = {
  id: string;
  restaurant_id: string;
  service_date: string; // YYYY-MM-DD
  label: string | null;
};

function getRomeISODate() {
  // YYYY-MM-DD in Europe/Rome
  return new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Rome" });
}

async function ensureShift(
  restaurantId: string,
  serviceDate: string,
): Promise<Shift> {
  // ✅ FIX: usa upsert su (restaurant_id, service_date) -> niente 409 duplicate key
  // NOTA: aggiungo anche updated_at/created_at gestiti dal DB se esistono, qui non servono.
  const payload = {
    restaurant_id: restaurantId,
    service_date: serviceDate,
    label: "Servizio",
  };

  const { data, error } = await supabase
    .from("service_shifts")
    .upsert(payload, { onConflict: "restaurant_id,service_date" })
    .select("id,restaurant_id,service_date,label")
    .single();

  if (error) throw error;
  return data as any;
}

export default function OpsBriefingPage() {
  const restaurantId = useRestaurantStore((s) => s.restaurantId);

  const today = useMemo(() => getRomeISODate(), []);
  const [shift, setShift] = useState<Shift | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;

    (async () => {
      try {
        setLoading(true);
        setErr(null);

        if (!restaurantId) {
          setShift(null);
          return;
        }

        const sh = await ensureShift(restaurantId, today);
        if (!alive) return;

        setShift(sh);
      } catch (e: any) {
        if (!alive) return;

        // Messaggio più “leggibile” per errori tipici Supabase
        const msg =
          e?.message ||
          (typeof e === "string" ? e : "") ||
          "Errore caricamento shift.";

        setErr(msg);
      } finally {
        if (alive) setLoading(false);
      }
    })();

    return () => {
      alive = false;
    };
  }, [restaurantId, today]);

  if (!restaurantId) {
    return (
      <div className="min-h-[70vh] px-6 py-10 text-slate-100">
        <div className="rounded-3xl border border-white/10 bg-white/5 p-6">
          Seleziona un ristorante.
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-[70vh] px-6 py-10 text-slate-100">
        <div className="rounded-3xl border border-white/10 bg-white/5 p-6">
          Caricamento…
        </div>
      </div>
    );
  }

  if (err || !shift) {
    return (
      <div className="min-h-[70vh] px-6 py-10 text-slate-100">
        <div className="rounded-3xl border border-rose-500/30 bg-rose-500/10 p-6">
          {err || "Shift non trovato."}
        </div>
      </div>
    );
  }

  return (
    <OpsAudioEnterprisePanel
      kind="briefing"
      restaurantId={restaurantId}
      shiftId={shift.id}
      serviceDate={today}
    />
  );
}
