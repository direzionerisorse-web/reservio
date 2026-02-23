// app/admin/service-orders/[id]/page.tsx
"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  CalendarDays,
  ClipboardCheck,
  RefreshCw,
  Paperclip,
  Phone,
  User,
  Clock,
} from "lucide-react";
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

function fmtDateTime(dateISO?: string | null) {
  if (!dateISO) return "—";
  const d = new Date(dateISO);
  if (Number.isNaN(d.getTime())) return String(dateISO);
  return d.toLocaleString("it-IT", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function asNonEmptyString(v: unknown): string | undefined {
  const s = typeof v === "string" ? v.trim() : "";
  return s ? s : undefined;
}

function targetsSummary(targets: unknown): string {
  if (!targets) return "—";
  if (Array.isArray(targets)) return `array(${targets.length})`;
  if (typeof targets === "object") {
    const keys = Object.keys(targets as Record<string, unknown>);
    if (keys.length === 0) return "obj(0)";
    const head = keys.slice(0, 3).join(", ");
    return keys.length > 3 ? `${head} +${keys.length - 3}` : head;
  }
  return typeof targets;
}

// -------------------------
// DBRaw → normalize → UI
// -------------------------
type OrderRaw = {
  id: string | null;
  restaurant_id: string | null;
  service_date: string | null;
  title: string | null;
  message: string | null;
  targets: unknown | null;
  attachment_path: string | null;
  attachment_name: string | null;
  attachment_mime: string | null;
  created_at: string | null;
  updated_at: string | null;
};

type Order = {
  id: string;
  restaurant_id: string;
  service_date?: string;
  title?: string;
  message: string;
  targets?: unknown;
  attachment_path?: string;
  attachment_name?: string;
  attachment_mime?: string;
  created_at?: string;
  updated_at?: string;
};

function normalizeOrder(raw: OrderRaw): Order | null {
  const id = asNonEmptyString(raw.id);
  const restaurant_id = asNonEmptyString(raw.restaurant_id);
  if (!id || !restaurant_id) return null;

  return {
    id,
    restaurant_id,
    service_date: asNonEmptyString(raw.service_date),
    title: asNonEmptyString(raw.title),
    message: typeof raw.message === "string" ? raw.message : "",
    targets: raw.targets ?? undefined,
    attachment_path: asNonEmptyString(raw.attachment_path),
    attachment_name: asNonEmptyString(raw.attachment_name),
    attachment_mime: asNonEmptyString(raw.attachment_mime),
    created_at: asNonEmptyString(raw.created_at),
    updated_at: asNonEmptyString(raw.updated_at),
  };
}

type DeliveryRaw = {
  id: string | null;
  order_id: string | null;
  restaurant_id: string | null;
  staff_id: string | null;
  phone: string | null;
  status: string | null;
  opened_at: string | null;
  sent_at: string | null;
  created_at: string | null;
  updated_at: string | null;
  meta: unknown | null;
};

type Delivery = {
  id: string;
  order_id: string;
  restaurant_id: string;
  staff_id?: string;
  phone?: string;
  status: string;
  opened_at?: string;
  sent_at?: string;
  created_at?: string;
  updated_at?: string;
  meta?: unknown;
};

function normalizeDelivery(raw: DeliveryRaw): Delivery | null {
  const id = asNonEmptyString(raw.id);
  const order_id = asNonEmptyString(raw.order_id);
  const restaurant_id = asNonEmptyString(raw.restaurant_id);
  if (!id || !order_id || !restaurant_id) return null;

  const status = asNonEmptyString(raw.status) ?? "draft";

  return {
    id,
    order_id,
    restaurant_id,
    staff_id: asNonEmptyString(raw.staff_id),
    phone: asNonEmptyString(raw.phone),
    status,
    opened_at: asNonEmptyString(raw.opened_at),
    sent_at: asNonEmptyString(raw.sent_at),
    created_at: asNonEmptyString(raw.created_at),
    updated_at: asNonEmptyString(raw.updated_at),
    meta: raw.meta ?? undefined,
  };
}

function getErrMessage(e: unknown, fallback: string) {
  if (typeof e === "object" && e && "message" in e) return String((e as any).message);
  return fallback;
}

export default function AdminServiceOrderDetailPage() {
  const params = useParams();
  const id = useMemo(() => {
    const v = (params as { id?: unknown } | null)?.id;
    if (typeof v === "string") return v.trim();
    if (Array.isArray(v)) return String(v[0] ?? "").trim();
    return "";
  }, [params]);

  const restaurantId = useRestaurantStore((s: unknown) => {
    const anyS = s as {
      restaurantId?: unknown;
      restaurant_id?: unknown;
      selectedRestaurantId?: unknown;
      selectedRestaurant?: { id?: unknown } | null;
    } | null;

    return (
      (anyS?.restaurantId ??
        anyS?.restaurant_id ??
        anyS?.selectedRestaurantId ??
        anyS?.selectedRestaurant?.id ??
        null) as unknown
    );
  });

  const rid = useMemo(() => {
    const s = typeof restaurantId === "string" ? restaurantId.trim() : "";
    return s || "";
  }, [restaurantId]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [order, setOrder] = useState<Order | null>(null);
  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [deliveriesLoading, setDeliveriesLoading] = useState(false);
  const [deliveriesError, setDeliveriesError] = useState<string | null>(null);

  const reload = async () => {
    try {
      setError(null);
      setLoading(true);
      setOrder(null);

      if (!rid) {
        setLoading(false);
        return;
      }

      if (!id) {
        setLoading(false);
        setError("Ordine non valido.");
        return;
      }

      const { data, error: err } = await supabase
        .from("ops_service_orders")
        .select(
          "id,restaurant_id,service_date,title,message,targets,attachment_path,attachment_name,attachment_mime,created_at,updated_at"
        )
        .eq("restaurant_id", rid)
        .eq("id", id)
        .maybeSingle();

      if (err) throw err;

      const raw = (data ?? null) as unknown as OrderRaw | null;
      if (!raw) {
        setLoading(false);
        setError("Ordine non trovato.");
        return;
      }

      const normalized = normalizeOrder(raw);
      if (!normalized) {
        setLoading(false);
        setError("Ordine non trovato.");
        return;
      }

      setOrder(normalized);
      setLoading(false);
    } catch (e: unknown) {
      setLoading(false);
      setError(getErrMessage(e, "Errore caricamento ordine di servizio"));
    }
  };

  const reloadDeliveries = async (orderId: string) => {
    try {
      setDeliveriesError(null);
      setDeliveriesLoading(true);
      setDeliveries([]);

      if (!rid) {
        setDeliveriesLoading(false);
        return;
      }

      const { data, error: err } = await supabase
        .from("ops_service_order_deliveries")
        .select(
          "id,order_id,restaurant_id,staff_id,phone,status,opened_at,sent_at,created_at,updated_at,meta"
        )
        .eq("restaurant_id", rid)
        .eq("order_id", orderId)
        .order("created_at", { ascending: false })
        .limit(200);

      if (err) throw err;

      const list: DeliveryRaw[] = Array.isArray(data)
        ? (data as unknown as DeliveryRaw[])
        : [];

      const normalized: Delivery[] = [];
      for (const raw of list) {
        const n = normalizeDelivery(raw);
        if (n) normalized.push(n);
      }

      setDeliveries(normalized);
      setDeliveriesLoading(false);
    } catch (e: unknown) {
      setDeliveriesLoading(false);
      setDeliveriesError(getErrMessage(e, "Errore caricamento consegne"));
    }
  };

  useEffect(() => {
    void reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rid, id]);

  useEffect(() => {
    if (order?.id) void reloadDeliveries(order.id);
    else {
      setDeliveries([]);
      setDeliveriesError(null);
      setDeliveriesLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [order?.id, rid]);

  const hasAttachment = Boolean(order?.attachment_path || order?.attachment_name);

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
              {order?.title || "Ordine di servizio"}
            </h1>
            <div className="mt-1 text-xs text-slate-400 flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="inline-flex items-center gap-2">
                <CalendarDays className="w-4 h-4" />
                Data:{" "}
                <span className="text-slate-200 font-semibold">
                  {fmtDateOnly(order?.service_date ?? null)}
                </span>
              </span>

              <span className="hidden sm:inline-flex items-center gap-2">
                <Clock className="w-4 h-4" />
                Agg.:{" "}
                <span className="text-slate-200">
                  {fmtDateTime(order?.updated_at ?? null)}
                </span>
              </span>

              {order?.targets ? (
                <span className="inline-flex items-center gap-2">
                  <span className="text-slate-500">Targets:</span>
                  <span className="text-slate-200">{targetsSummary(order.targets)}</span>
                </span>
              ) : null}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void reload()}
          className="inline-flex items-center gap-2 rounded-xl px-3 py-2 border border-white/10 bg-white/5 hover:bg-white/10 text-sm text-slate-200"
        >
          <RefreshCw
            className={`w-4 h-4 ${loading ? "animate-spin motion-reduce:animate-none" : ""}`}
          />
          Aggiorna
        </button>
      </header>

      {!rid ? (
        <div className="mt-6 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-200">
          Per continuare, seleziona prima il ristorante nelle impostazioni.
        </div>
      ) : null}

      {error ? (
        <div className="mt-6 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-200">
          {error}
        </div>
      ) : null}

      {loading ? (
        <div className="mt-8 text-center text-slate-400 text-sm">Caricamento…</div>
      ) : order ? (
        <>
          <section className="mt-6 rounded-3xl border border-white/10 bg-white/[0.03] p-5">
            <div className="flex items-center gap-2 text-slate-200">
              <ClipboardCheck className="w-5 h-5" />
              <span className="font-semibold">Note operative</span>
            </div>

            <div className="mt-3 whitespace-pre-wrap text-sm text-slate-200">
              {order.message || "—"}
            </div>

            {hasAttachment ? (
              <div className="mt-6 rounded-2xl border border-white/10 bg-black/10 p-4">
                <div className="flex items-center gap-2 text-slate-200">
                  <Paperclip className="w-4 h-4" />
                  <span className="text-sm font-semibold">Allegato</span>
                </div>
                <div className="mt-2 text-xs text-slate-400">
                  {order.attachment_name || order.attachment_path || "—"}
                  {order.attachment_mime ? (
                    <span className="text-slate-500"> • {order.attachment_mime}</span>
                  ) : null}
                </div>
                <div className="mt-2 text-xs text-slate-500">
                  (Read-only: download/link verrà aggiunto in F2.C quando definiamo storage e permessi)
                </div>
              </div>
            ) : null}

            <div className="mt-6 rounded-2xl border border-white/10 bg-black/10 p-4">
              <div className="text-xs text-slate-400 uppercase tracking-[0.18em]">
                Dati collegati (per AI / tracciamento)
              </div>
              <pre className="mt-2 overflow-auto text-xs text-slate-300">
                {JSON.stringify(order.targets ?? {}, null, 2)}
              </pre>
            </div>
          </section>

          <section className="mt-6 rounded-3xl border border-white/10 overflow-hidden">
            <div className="flex items-center justify-between gap-3 bg-white/[0.03] px-4 py-3">
              <div className="text-sm font-semibold text-slate-100">Consegne</div>
              <button
                type="button"
                onClick={() => void reloadDeliveries(order.id)}
                className="inline-flex items-center gap-2 rounded-xl px-3 py-2 border border-white/10 bg-white/5 hover:bg-white/10 text-sm text-slate-200"
              >
                <RefreshCw
                  className={`w-4 h-4 ${
                    deliveriesLoading ? "animate-spin motion-reduce:animate-none" : ""
                  }`}
                />
                Aggiorna
              </button>
            </div>

            {deliveriesError ? (
              <div className="m-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-200">
                {deliveriesError}
              </div>
            ) : null}

            <div className="grid grid-cols-12 px-4 py-3 text-[11px] uppercase tracking-[0.2em] text-slate-400 border-t border-white/5 bg-black/10">
              <div className="col-span-4">Telefono</div>
              <div className="col-span-3">Staff</div>
              <div className="col-span-2">Status</div>
              <div className="col-span-3 text-right">Tempi</div>
            </div>

            {deliveriesLoading ? (
              <div className="px-4 py-10 text-center text-slate-400 text-sm">
                Caricamento consegne…
              </div>
            ) : deliveries.length === 0 ? (
              <div className="px-4 py-10 text-center text-slate-400 text-sm">
                Nessuna consegna registrata.
              </div>
            ) : (
              <div className="divide-y divide-white/5">
                {deliveries.map((d) => (
                  <div key={d.id} className="grid grid-cols-12 px-4 py-3">
                    <div className="col-span-4 flex items-center gap-2 text-sm text-slate-100">
                      <Phone className="w-4 h-4 text-slate-400" />
                      {d.phone || "—"}
                    </div>

                    <div className="col-span-3 flex items-center gap-2 text-sm text-slate-100">
                      <User className="w-4 h-4 text-slate-400" />
                      <span className="truncate">{d.staff_id || "—"}</span>
                    </div>

                    <div className="col-span-2 flex items-center">
                      <span className="text-xs text-slate-200 rounded-lg border border-white/10 bg-white/5 px-2 py-1">
                        {d.status}
                      </span>
                    </div>

                    <div className="col-span-3 text-right text-xs text-slate-400">
                      <div>aperto: {fmtDateTime(d.opened_at ?? null)}</div>
                      <div>inviato: {fmtDateTime(d.sent_at ?? null)}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      ) : null}
    </div>
  );
}