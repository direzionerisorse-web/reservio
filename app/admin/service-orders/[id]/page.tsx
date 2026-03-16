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
  ExternalLink,
  Copy,
  Link2,
  ShieldCheck,
  Send,
  Package2,
  FileText,
  MessageCircle,
  ChevronDown,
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

function safeStr(v: unknown, max = 4000) {
  const s = String(v ?? "").trim();
  if (!s) return "";
  return s.length > max ? s.slice(0, max) : s;
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  if (!v || typeof v !== "object") return false;
  const proto = Object.getPrototypeOf(v);
  return proto === Object.prototype || proto === null;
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

function deliveryStatusLabel(status?: string | null) {
  const s = String(status || "").trim().toLowerCase();
  if (s === "submitted") return "Compilato";
  if (s === "opened") return "Aperto";
  if (s === "sent_manual") return "Inviato";
  if (s === "failed") return "Fallito";
  return "Bozza";
}

function deliveryStatusClass(status?: string | null) {
  const s = String(status || "").trim().toLowerCase();
  if (s === "submitted") {
    return "border-cyan-400/25 bg-cyan-500/10 text-cyan-200";
  }
  if (s === "opened") {
    return "border-emerald-400/25 bg-emerald-500/10 text-emerald-200";
  }
  if (s === "sent_manual") {
    return "border-sky-400/25 bg-sky-500/10 text-sky-200";
  }
  if (s === "failed") {
    return "border-rose-400/25 bg-rose-500/10 text-rose-200";
  }
  return "border-white/10 bg-white/5 text-slate-200";
}

function isFutureIso(iso?: string | null) {
  if (!iso) return false;
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return false;
  return t > Date.now();
}

function waMeUrl(phoneRaw: string, message: string) {
  const digits = String(phoneRaw || "").replace(/[^\d]/g, "");
  const text = encodeURIComponent(message);
  return `https://wa.me/${digits}?text=${text}`;
}

function getErrMessage(e: unknown, fallback: string) {
  if (typeof e === "object" && e && "message" in e) {
    const message = (e as { message?: unknown }).message;
    if (typeof message === "string" && message.trim()) return message;
  }
  return fallback;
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

type DeliveryApiRaw = {
  id?: string | null;
  order_id?: string | null;
  restaurant_id?: string | null;
  staff_id?: string | null;
  staff_name?: string | null;
  phone?: string | null;
  status?: string | null;
  opened_at?: string | null;
  sent_at?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  meta?: unknown | null;
  dispatch_token?: string | null;
  dispatch_url?: string | null;
  dispatch_token_expires_at?: string | null;
};

type Delivery = {
  id: string;
  order_id: string;
  restaurant_id: string;
  staff_id?: string;
  staff_name?: string;
  phone?: string;
  status: string;
  opened_at?: string;
  sent_at?: string;
  created_at?: string;
  updated_at?: string;
  meta?: unknown;
  dispatch_token?: string;
  dispatch_url?: string;
  dispatch_token_expires_at?: string;
};

type ReplyItem = {
  label?: string;
  qty?: string;
};

type DeliveryReply = {
  submitted_at?: string;
  sender_name?: string;
  notes?: string;
  items: ReplyItem[];
  summary?: string;
  source?: string;
};

function normalizeDelivery(raw: DeliveryApiRaw): Delivery | null {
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
    staff_name: asNonEmptyString(raw.staff_name),
    phone: asNonEmptyString(raw.phone),
    status,
    opened_at: asNonEmptyString(raw.opened_at),
    sent_at: asNonEmptyString(raw.sent_at),
    created_at: asNonEmptyString(raw.created_at),
    updated_at: asNonEmptyString(raw.updated_at),
    meta: raw.meta ?? undefined,
    dispatch_token: asNonEmptyString(raw.dispatch_token),
    dispatch_url: asNonEmptyString(raw.dispatch_url),
    dispatch_token_expires_at: asNonEmptyString(raw.dispatch_token_expires_at),
  };
}

function normalizeDeliveryReply(meta: unknown): DeliveryReply | null {
  if (!isPlainObject(meta)) return null;
  const reply = meta.reply;
  if (!isPlainObject(reply)) return null;

  const itemsRaw = Array.isArray(reply.items) ? reply.items : [];
  const items: ReplyItem[] = [];

  for (const rawItem of itemsRaw) {
    if (!isPlainObject(rawItem)) continue;
    const label = asNonEmptyString(rawItem.label);
    const qty = asNonEmptyString(rawItem.qty);
    if (!label && !qty) continue;
    items.push({
      label,
      qty,
    });
  }

  return {
    submitted_at: asNonEmptyString(reply.submitted_at),
    sender_name: asNonEmptyString(reply.sender_name),
    notes: asNonEmptyString(reply.notes),
    items,
    summary: asNonEmptyString(reply.summary),
    source: asNonEmptyString(reply.source),
  };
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
  const [notice, setNotice] = useState<string | null>(null);
  const [noticeTone, setNoticeTone] = useState<"success" | "error" | "warn">("success");

  function showNotice(message: string, tone: "success" | "error" | "warn" = "success") {
    setNotice(message);
    setNoticeTone(tone);
  }

  async function handleCopyText(text: string) {
    try {
      if (!navigator?.clipboard?.writeText) {
        throw new Error("Clipboard API non disponibile");
      }
      await navigator.clipboard.writeText(text);
      showNotice("Link copiato.", "success");
    } catch {
      showNotice("Copia non riuscita.", "error");
    }
  }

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
          "id,restaurant_id,service_date,title,message,targets,attachment_path,attachment_name,attachment_mime,created_at,updated_at",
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

      const r = await fetch(`/api/admin/service-orders/${encodeURIComponent(orderId)}/deliveries`, {
        method: "GET",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
      });

      const json = await r.json().catch(() => null);

      if (!r.ok) {
        throw new Error(safeStr(json?.error, 240) || "Errore caricamento consegne");
      }

      const list: DeliveryApiRaw[] = Array.isArray(json?.deliveries)
        ? (json.deliveries as DeliveryApiRaw[])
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

  async function handleRefreshAll() {
    await reload();
    if (id) {
      await reloadDeliveries(id);
    }
  }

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
    <div className="mx-auto max-w-5xl">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex items-start gap-3">
          <Link
            href="/admin/service-orders"
            prefetch={false}
            className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-slate-200 hover:bg-white/10"
            title="Torna agli Ordini di Servizio"
          >
            <ArrowLeft className="h-4 w-4" />
            Indietro
          </Link>

          <div className="min-w-0">
            <div className="text-xs uppercase tracking-[0.2em] text-slate-400">
              Ordine di servizio
            </div>
            <h1 className="mt-1 truncate text-2xl font-black tracking-tight text-slate-50 md:text-3xl">
              {order?.title || "Ordine di servizio"}
            </h1>
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400">
              <span className="inline-flex items-center gap-2">
                <CalendarDays className="h-4 w-4" />
                Data:{" "}
                <span className="font-semibold text-slate-200">
                  {fmtDateOnly(order?.service_date ?? null)}
                </span>
              </span>

              <span className="hidden items-center gap-2 sm:inline-flex">
                <Clock className="h-4 w-4" />
                Agg.:{" "}
                <span className="text-slate-200">{fmtDateTime(order?.updated_at ?? null)}</span>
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
          onClick={() => void handleRefreshAll()}
          className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-slate-200 hover:bg-white/10"
        >
          <RefreshCw
            className={`h-4 w-4 ${loading ? "animate-spin motion-reduce:animate-none" : ""}`}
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

      {notice ? (
        <div
          className={`mt-6 flex items-start justify-between gap-3 rounded-xl px-3 py-2 text-sm ${
            noticeTone === "success"
              ? "border border-emerald-500/30 bg-emerald-500/10 text-emerald-200"
              : noticeTone === "warn"
                ? "border border-amber-500/30 bg-amber-500/10 text-amber-200"
                : "border border-rose-500/30 bg-rose-500/10 text-rose-200"
          }`}
        >
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-xs opacity-80 hover:opacity-100"
          >
            Chiudi
          </button>
        </div>
      ) : null}

      {loading ? (
        <div className="mt-8 text-center text-sm text-slate-400">Caricamento…</div>
      ) : order ? (
        <>
          <section className="mt-6 rounded-3xl border border-white/10 bg-white/[0.03] p-5">
            <div className="flex items-center gap-2 text-slate-200">
              <ClipboardCheck className="h-5 w-5" />
              <span className="font-semibold">Note operative</span>
            </div>

            <div className="mt-3 whitespace-pre-wrap text-sm text-slate-200">
              {order.message || "—"}
            </div>

            {hasAttachment ? (
              <div className="mt-6 rounded-2xl border border-white/10 bg-black/10 p-4">
                <div className="flex items-center gap-2 text-slate-200">
                  <Paperclip className="h-4 w-4" />
                  <span className="text-sm font-semibold">Allegato</span>
                </div>
                <div className="mt-2 text-xs text-slate-400">
                  {order.attachment_name || order.attachment_path || "—"}
                  {order.attachment_mime ? (
                    <span className="text-slate-500"> • {order.attachment_mime}</span>
                  ) : null}
                </div>
                <div className="mt-2 text-xs text-slate-500">
                  (Read-only: download/link verrà aggiunto in F2.C quando definiamo storage e
                  permessi)
                </div>
              </div>
            ) : null}

            <div className="mt-6 rounded-2xl border border-white/10 bg-black/10 p-4">
              <div className="text-xs uppercase tracking-[0.18em] text-slate-400">
                Dati collegati (per AI / tracciamento)
              </div>

              <details className="group mt-3">
                <summary className="flex cursor-pointer list-none items-center gap-2 text-sm text-slate-200">
                  <ChevronDown className="h-4 w-4 transition group-open:rotate-180" />
                  <span>Dettaglio tecnico targets</span>
                </summary>

                <pre className="mt-3 overflow-auto rounded-2xl border border-white/10 bg-slate-950/50 p-3 text-xs text-slate-300">
                  {JSON.stringify(order.targets ?? {}, null, 2)}
                </pre>
              </details>
            </div>
          </section>

          <section className="mt-6 overflow-hidden rounded-3xl border border-white/10">
            <div className="flex items-center justify-between gap-3 bg-white/[0.03] px-4 py-3">
              <div className="text-sm font-semibold text-slate-100">Consegne</div>
              <button
                type="button"
                onClick={() => void reloadDeliveries(order.id)}
                className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-slate-200 hover:bg-white/10"
              >
                <RefreshCw
                  className={`h-4 w-4 ${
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

            {deliveriesLoading ? (
              <div className="px-4 py-10 text-center text-sm text-slate-400">
                Caricamento consegne…
              </div>
            ) : deliveries.length === 0 ? (
              <div className="px-4 py-10 text-center text-sm text-slate-400">
                Nessuna consegna registrata.
              </div>
            ) : (
              <div className="divide-y divide-white/5">
                {deliveries.map((d) => {
                  const dispatchActive = isFutureIso(d.dispatch_token_expires_at);
                  const reply = normalizeDeliveryReply(d.meta);

                  return (
                    <div key={d.id} className="px-4 py-4">
                      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`rounded-lg border px-2 py-1 text-xs ${deliveryStatusClass(
                                d.status,
                              )}`}
                            >
                              {deliveryStatusLabel(d.status)}
                            </span>

                            {d.dispatch_url ? (
                              <span
                                className={`rounded-lg border px-2 py-1 text-xs ${
                                  dispatchActive
                                    ? "border-emerald-400/25 bg-emerald-500/10 text-emerald-200"
                                    : "border-amber-400/25 bg-amber-500/10 text-amber-200"
                                }`}
                              >
                                {dispatchActive ? "Link attivo" : "Link scaduto"}
                              </span>
                            ) : null}
                          </div>

                          <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
                            <div className="rounded-2xl border border-white/10 bg-black/10 p-3">
                              <div className="text-[11px] uppercase tracking-[0.18em] text-slate-500">
                                Contatto
                              </div>
                              <div className="mt-2 flex items-center gap-2 text-sm text-slate-100">
                                <Phone className="h-4 w-4 text-slate-400" />
                                <span>{d.phone || "—"}</span>
                              </div>
                              <div className="mt-2 flex items-center gap-2 text-sm text-slate-100">
                                <User className="h-4 w-4 text-slate-400" />
                                <div className="min-w-0">
                                  <div className="truncate">{d.staff_name || d.staff_id || "—"}</div>
                                  {d.staff_name && d.staff_id ? (
                                    <div className="truncate text-[11px] text-slate-500">
                                      ID: {d.staff_id}
                                    </div>
                                  ) : null}
                                </div>
                              </div>
                            </div>

                            <div className="rounded-2xl border border-white/10 bg-black/10 p-3">
                              <div className="text-[11px] uppercase tracking-[0.18em] text-slate-500">
                                Tracciamento
                              </div>
                              <div className="mt-2 space-y-1 text-xs text-slate-400">
                                <div>Creato: {fmtDateTime(d.created_at ?? null)}</div>
                                <div>Inviato: {fmtDateTime(d.sent_at ?? null)}</div>
                                <div>Aperto: {fmtDateTime(d.opened_at ?? null)}</div>
                                <div>
                                  Scadenza link: {fmtDateTime(d.dispatch_token_expires_at ?? null)}
                                </div>
                                <div>Ultimo aggiornamento: {fmtDateTime(d.updated_at ?? null)}</div>
                              </div>
                            </div>
                          </div>

                          {d.dispatch_url ? (
                            <div className="mt-3 rounded-2xl border border-cyan-400/15 bg-cyan-500/5 p-3">
                              <div className="flex items-center gap-2 text-sm text-slate-100">
                                <ShieldCheck className="h-4 w-4 text-cyan-300" />
                                <span className="font-semibold">Link reparto</span>
                              </div>

                              <div className="mt-2 break-all text-xs text-cyan-100/90">
                                {d.dispatch_url}
                              </div>

                              <div className="mt-3 flex flex-wrap gap-2">
                                <button
                                  type="button"
                                  onClick={() => void handleCopyText(d.dispatch_url ?? "")}
                                  className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-slate-200 hover:bg-white/10"
                                >
                                  <Copy className="h-3.5 w-3.5" />
                                  Copia link
                                </button>

                                <a
                                  href={d.dispatch_url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-slate-200 hover:bg-white/10"
                                >
                                  <ExternalLink className="h-3.5 w-3.5" />
                                  Apri pagina reparto
                                </a>

                                {d.phone ? (
                                  <a
                                    href={waMeUrl(
                                      d.phone,
                                      `Ciao, ti contatto in merito all'ordine di servizio "${order?.title || "Ordine di servizio"}".`,
                                    )}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-2 rounded-xl border border-emerald-400/20 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200 hover:bg-emerald-500/15"
                                  >
                                    <MessageCircle className="h-3.5 w-3.5" />
                                    Apri WhatsApp
                                  </a>
                                ) : null}
                              </div>
                            </div>
                          ) : (
                            <div className="mt-3 flex items-center gap-2 rounded-2xl border border-white/10 bg-black/10 p-3 text-xs text-slate-400">
                              <Link2 className="h-4 w-4 text-slate-500" />
                              Nessun link reparto generato per questa consegna.
                            </div>
                          )}

                          {reply ? (
                            <div className="mt-3 rounded-2xl border border-emerald-400/15 bg-emerald-500/5 p-4">
                              <div className="flex items-center gap-2 text-sm text-slate-100">
                                <Send className="h-4 w-4 text-emerald-300" />
                                <span className="font-semibold">Risposta reparto</span>
                              </div>

                              <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
                                <div className="rounded-2xl border border-white/10 bg-black/10 p-3">
                                  <div className="text-[11px] uppercase tracking-[0.18em] text-slate-500">
                                    Compilazione
                                  </div>
                                  <div className="mt-2 space-y-2 text-sm text-slate-100">
                                    <div>
                                      <span className="text-slate-400">Da:</span>{" "}
                                      <span>{reply.sender_name || "—"}</span>
                                    </div>
                                    <div>
                                      <span className="text-slate-400">Inviata:</span>{" "}
                                      <span>{fmtDateTime(reply.submitted_at ?? null)}</span>
                                    </div>
                                    <div>
                                      <span className="text-slate-400">Origine:</span>{" "}
                                      <span>{reply.source || "—"}</span>
                                    </div>
                                  </div>
                                </div>

                                <div className="rounded-2xl border border-white/10 bg-black/10 p-3">
                                  <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.18em] text-slate-500">
                                    <FileText className="h-3.5 w-3.5" />
                                    Riassunto
                                  </div>
                                  <div className="mt-2 text-sm text-slate-100">
                                    {reply.summary || "—"}
                                  </div>
                                </div>
                              </div>

                              <div className="mt-3 rounded-2xl border border-white/10 bg-black/10 p-3">
                                <div className="text-[11px] uppercase tracking-[0.18em] text-slate-500">
                                  Note reparto
                                </div>
                                <div className="mt-2 whitespace-pre-wrap text-sm text-slate-100">
                                  {reply.notes || "—"}
                                </div>
                              </div>

                              <div className="mt-3 rounded-2xl border border-white/10 bg-black/10 p-3">
                                <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.18em] text-slate-500">
                                  <Package2 className="h-3.5 w-3.5" />
                                  Articoli / richieste
                                </div>

                                {reply.items.length > 0 ? (
                                  <div className="mt-3 space-y-2">
                                    {reply.items.map((item, index) => (
                                      <div
                                        key={`${index}-${item.label || ""}-${item.qty || ""}`}
                                        className="flex flex-col gap-1 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 md:flex-row md:items-center md:justify-between"
                                      >
                                        <div className="text-sm text-slate-100">
                                          {item.label || "—"}
                                        </div>
                                        <div className="text-xs text-slate-400">
                                          {item.qty || "Quantità non indicata"}
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                ) : (
                                  <div className="mt-2 text-sm text-slate-400">
                                    Nessun articolo indicato.
                                  </div>
                                )}
                              </div>
                            </div>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </>
      ) : null}
    </div>
  );
}