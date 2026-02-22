// app/admin/service-orders/[id]/page.tsx
"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { ArrowLeft, CalendarDays, ClipboardCheck, RefreshCw } from "lucide-react";
import { useRestaurantStore } from "@/lib/store";
import { supabase } from "@/lib/supabaseClient";

function fmtDateOnly(dateISO?: string | null) {
  if (!dateISO) return "—";
  const d = new Date(dateISO);
  if (Number.isNaN(d.getTime())) return String(dateISO);
  return d.toLocaleDateString("it-IT", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
}

type Row = {
  id: string;
  restaurant_id: string;
  service_date: string;
  title: string | null;
  message: string;
  targets: any;
  created_at: string;
  updated_at: string;
};

export default function AdminServiceOrderDetailPage() {
  const params = useParams<{ id: string }>();
  const id = String(params?.id || "").trim();

  const restaurantId = useRestaurantStore((s: any) => {
    return (s?.restaurantId ||
      s?.restaurant_id ||
      s?.selectedRestaurantId ||
      s?.selectedRestaurant?.id ||
      null) as string | null;
  });
  const rid = useMemo(() => String(restaurantId || "").trim(), [restaurantId]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [row, setRow] = useState<Row | null>(null);

  const reload = async () => {
    try {
      setError(null);
      setLoading(true);

      if (!rid) {
        setRow(null);
        setLoading(false);
        return;
      }

      if (!id) {
        setRow(null);
        setLoading(false);
        setError("Ordine non valido.");
        return;
      }

      const { data, error: err } = await supabase
        .from("ops_service_orders")
        .select("id,restaurant_id,service_date,title,message,targets,created_at,updated_at")
        .eq("restaurant_id", rid)
        .eq("id", id)
        .maybeSingle();

      if (err) throw err;

      if (!data?.id) {
        setRow(null);
        setLoading(false);
        setError("Ordine non trovato.");
        return;
      }

      setRow(data as any);
      setLoading(false);
    } catch (e: any) {
      setLoading(false);
      setError(e?.message || "Errore caricamento ordine di servizio");
    }
  };

  useEffect(() => {
    void reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rid, id]);

  return (
    <div className="mx-auto max-w-4xl">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex items-start gap-3">
          <Link
            href="/admin/service-orders"
            prefetch={false}
            className="inline-flex items-center gap-2 rounded-xl px-3 py-2 border border-white/10 bg-white/5 hover:bg-white/10 text-sm text-slate-200"
            title="Torna agli Ordini di Servizio"
          >
            <ArrowLeft className="w-4 h-4" />
            Indietro
          </Link>

          <div className="min-w-0">
            <div className="text-xs text-slate-400 uppercase tracking-[0.2em]">
              Ordine di servizio
            </div>
            <h1 className="text-2xl md:text-3xl font-black tracking-tight text-slate-50 mt-1 truncate">
              {row?.title || "Ordine di servizio"}
            </h1>
            <div className="mt-1 text-xs text-slate-400 flex items-center gap-2">
              <CalendarDays className="w-4 h-4" />
              Data: <span className="text-slate-200 font-semibold">{fmtDateOnly(row?.service_date)}</span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void reload()}
          className="inline-flex items-center gap-2 rounded-xl px-3 py-2 border border-white/10 bg-white/5 hover:bg-white/10 text-sm text-slate-200"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin motion-reduce:animate-none" : ""}`} />
          Aggiorna
        </button>
      </header>

      {error ? (
        <div className="mt-6 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-200">
          {error}
        </div>
      ) : null}

      {loading ? (
        <div className="mt-8 text-center text-slate-400 text-sm">Caricamento…</div>
      ) : row ? (
        <section className="mt-6 rounded-3xl border border-white/10 bg-white/[0.03] p-5">
          <div className="flex items-center gap-2 text-slate-200">
            <ClipboardCheck className="w-5 h-5" />
            <span className="font-semibold">Note operative</span>
          </div>

          <div className="mt-3 whitespace-pre-wrap text-sm text-slate-200">
            {row.message || "—"}
          </div>

          <div className="mt-6 rounded-2xl border border-white/10 bg-black/10 p-4">
            <div className="text-xs text-slate-400 uppercase tracking-[0.18em]">
              Dati collegati (per AI / tracciamento)
            </div>
            <pre className="mt-2 overflow-auto text-xs text-slate-300">
              {JSON.stringify(row.targets ?? {}, null, 2)}
            </pre>
          </div>
        </section>
      ) : null}
    </div>
  );
}