// app/d/[token]/page.tsx
"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  CalendarDays,
  ClipboardList,
  Clock3,
  CheckCircle2,
  Phone,
  AlertTriangle,
  RefreshCw,
  Send,
  User,
  Package2,
  Plus,
  Trash2,
} from "lucide-react";

type ReplyItem = {
  label?: string | null;
  qty?: string | null;
};

type ReplyMeta = {
  submitted_at?: string | null;
  sender_name?: string | null;
  notes?: string | null;
  items?: ReplyItem[] | null;
  summary?: string | null;
  source?: string | null;
};

type DispatchPayload = {
  ok: true;
  order: {
    id?: string | null;
    service_date?: string | null;
    title?: string | null;
    message?: string | null;
    attachment_name?: string | null;
    attachment_mime?: string | null;
  };
  delivery: {
    id?: string | null;
    status?: string | null;
    phone?: string | null;
    opened_at?: string | null;
    sent_at?: string | null;
    dispatch_token_expires_at?: string | null;
    audience_label?: string | null;
    meta?: Record<string, unknown> | null;
  };
  saved?: boolean;
};

type FormItem = {
  label: string;
  qty: string;
};

function safeStr(v: unknown) {
  return typeof v === "string" ? v.trim() : "";
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  if (!v || typeof v !== "object") return false;
  const proto = Object.getPrototypeOf(v);
  return proto === Object.prototype || proto === null;
}

function normalizeReply(meta: Record<string, unknown> | null | undefined): ReplyMeta | null {
  if (!meta || !isPlainObject(meta)) return null;
  const raw = meta.reply;
  if (!isPlainObject(raw)) return null;

  const itemsRaw = Array.isArray(raw.items) ? raw.items : [];
  const items: ReplyItem[] = itemsRaw
    .map((item) => {
      if (!isPlainObject(item)) return null;
      const label = safeStr(item.label);
      const qty = safeStr(item.qty);
      if (!label && !qty) return null;
      return {
        label: label || null,
        qty: qty || null,
      };
    })
    .filter(Boolean) as ReplyItem[];

  return {
    submitted_at: safeStr(raw.submitted_at) || null,
    sender_name: safeStr(raw.sender_name) || null,
    notes: safeStr(raw.notes) || null,
    items,
    summary: safeStr(raw.summary) || null,
    source: safeStr(raw.source) || null,
  };
}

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

function statusLabel(status?: string | null) {
  const s = safeStr(status).toLowerCase();
  if (s === "submitted") return "Compilato";
  if (s === "opened") return "Aperto";
  if (s === "sent_manual") return "Inviato";
  if (s === "failed") return "Da verificare";
  return "Bozza";
}

function statusClasses(status?: string | null) {
  const s = safeStr(status).toLowerCase();
  if (s === "submitted") {
    return "border-cyan-400/20 bg-cyan-500/10 text-cyan-100";
  }
  if (s === "opened") {
    return "border-emerald-400/20 bg-emerald-500/10 text-emerald-100";
  }
  if (s === "sent_manual") {
    return "border-sky-400/20 bg-sky-500/10 text-sky-100";
  }
  if (s === "failed") {
    return "border-rose-400/20 bg-rose-500/10 text-rose-100";
  }
  return "border-white/10 bg-white/5 text-slate-200";
}

export default function PublicServiceOrderDispatchPage() {
  const params = useParams();
  const token = useMemo(() => {
    const v = (params as { token?: unknown } | null)?.token;
    if (typeof v === "string") return v.trim();
    if (Array.isArray(v)) return String(v[0] ?? "").trim();
    return "";
  }, [params]);

  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitOk, setSubmitOk] = useState<string | null>(null);
  const [data, setData] = useState<DispatchPayload | null>(null);

  const [senderName, setSenderName] = useState("");
  const [summary, setSummary] = useState("");
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<FormItem[]>([{ label: "", qty: "" }]);

  async function load() {
    try {
      setLoading(true);
      setError(null);

      if (!token) {
        setLoading(false);
        setError("Link non valido o scaduto.");
        return;
      }

      const res = await fetch(
        `/api/public/service-order-dispatch/${encodeURIComponent(token)}`,
        {
          method: "GET",
          cache: "no-store",
        },
      );

      const json = await res.json().catch(() => null);

      if (!res.ok || !json?.ok) {
        setLoading(false);
        setError(
          safeStr(json?.error) || "Questo link non è disponibile o non è più valido.",
        );
        return;
      }

      setData(json as DispatchPayload);
      setLoading(false);
    } catch {
      setLoading(false);
      setError("Impossibile aprire il link in questo momento.");
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const reply = useMemo(() => normalizeReply(data?.delivery?.meta), [data]);

  useEffect(() => {
    if (!reply) return;

    setSenderName(reply.sender_name || "");
    setSummary(reply.summary || "");
    setNotes(reply.notes || "");

    const nextItems =
      Array.isArray(reply.items) && reply.items.length > 0
        ? reply.items.map((item) => ({
            label: safeStr(item?.label),
            qty: safeStr(item?.qty),
          }))
        : [{ label: "", qty: "" }];

    setItems(nextItems);
  }, [reply]);

  const orderTitle = safeStr(data?.order?.title) || "Ordine di servizio";
  const orderMessage = safeStr(data?.order?.message) || "—";
  const audience = safeStr(data?.delivery?.audience_label) || "Reparto";
  const deliveryStatus = statusLabel(data?.delivery?.status);
  const deliveryStatusClass = statusClasses(data?.delivery?.status);
  const isSubmitted = safeStr(data?.delivery?.status).toLowerCase() === "submitted";

  function updateItem(index: number, patch: Partial<FormItem>) {
    setItems((prev) =>
      prev.map((item, i) => (i === index ? { ...item, ...patch } : item)),
    );
  }

  function addItem() {
    setItems((prev) => [...prev, { label: "", qty: "" }]);
  }

  function removeItem(index: number) {
    setItems((prev) => {
      const next = prev.filter((_, i) => i !== index);
      return next.length > 0 ? next : [{ label: "", qty: "" }];
    });
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!token) {
      setSubmitError("Link non valido o scaduto.");
      return;
    }

    setSending(true);
    setSubmitError(null);
    setSubmitOk(null);

    const cleanedItems = items
      .map((item) => ({
        label: safeStr(item.label),
        qty: safeStr(item.qty),
      }))
      .filter((item) => item.label || item.qty)
      .map((item) => ({
        label: item.label,
        ...(item.qty ? { qty: item.qty } : {}),
      }));

    try {
      const res = await fetch(
        `/api/public/service-order-dispatch/${encodeURIComponent(token)}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          cache: "no-store",
          body: JSON.stringify({
            sender_name: senderName,
            summary,
            notes,
            items: cleanedItems,
          }),
        },
      );

      const json = await res.json().catch(() => null);

      if (!res.ok || !json?.ok) {
        setSending(false);
        setSubmitError(
          safeStr(json?.error) || "Non sono riuscito a salvare la risposta.",
        );
        return;
      }

      setData(json as DispatchPayload);
      setSubmitOk("Risposta inviata correttamente al centro di controllo.");
      setSending(false);
    } catch {
      setSending(false);
      setSubmitError("Impossibile inviare la risposta in questo momento.");
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-950 via-slate-950 to-slate-900 text-slate-50">
      <div className="mx-auto max-w-3xl px-4 py-6 md:py-10">
        <div className="mb-6 flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-white/10 bg-white/5 shadow-[0_0_30px_rgba(56,189,248,0.10)]">
              <ClipboardList className="h-5 w-5 text-slate-100" />
            </div>
            <div className="min-w-0">
              <div className="text-xs uppercase tracking-[0.22em] text-slate-400">
                WePAX Service Link
              </div>
              <div className="truncate text-lg font-black tracking-tight text-slate-50">
                {audience}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-slate-200 hover:bg-white/10"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Aggiorna
          </button>
        </div>

        {loading ? (
          <div className="rounded-3xl border border-white/10 bg-white/[0.04] p-8 text-center text-sm text-slate-300">
            Caricamento ordine…
          </div>
        ) : error ? (
          <div className="rounded-3xl border border-rose-500/30 bg-rose-500/10 p-6">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 text-rose-300" />
              <div>
                <div className="font-semibold text-rose-100">Link non disponibile</div>
                <div className="mt-1 text-sm text-rose-200/90">{error}</div>
              </div>
            </div>
          </div>
        ) : data ? (
          <div className="space-y-5">
            <section className="rounded-3xl border border-white/10 bg-white/[0.04] p-5 md:p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="text-xs uppercase tracking-[0.22em] text-slate-400">
                    Ordine di servizio
                  </div>
                  <h1 className="mt-1 text-2xl font-black tracking-tight text-slate-50">
                    {orderTitle}
                  </h1>
                </div>

                <div className={`rounded-2xl border px-3 py-2 text-sm ${deliveryStatusClass}`}>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4" />
                    {deliveryStatus}
                  </div>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
                <div className="rounded-2xl border border-white/10 bg-black/10 p-4">
                  <div className="flex items-center gap-2 text-xs uppercase tracking-[0.18em] text-slate-400">
                    <CalendarDays className="h-4 w-4" />
                    Giorno
                  </div>
                  <div className="mt-2 text-base font-semibold text-slate-100">
                    {fmtDateOnly(data.order.service_date)}
                  </div>
                </div>

                <div className="rounded-2xl border border-white/10 bg-black/10 p-4">
                  <div className="flex items-center gap-2 text-xs uppercase tracking-[0.18em] text-slate-400">
                    <Clock3 className="h-4 w-4" />
                    Prima apertura
                  </div>
                  <div className="mt-2 text-base font-semibold text-slate-100">
                    {fmtDateTime(data.delivery.opened_at)}
                  </div>
                </div>

                <div className="rounded-2xl border border-white/10 bg-black/10 p-4">
                  <div className="text-xs uppercase tracking-[0.18em] text-slate-400">
                    Destinatario
                  </div>
                  <div className="mt-2 text-base font-semibold text-slate-100">
                    {audience}
                  </div>
                </div>

                <div className="rounded-2xl border border-white/10 bg-black/10 p-4">
                  <div className="flex items-center gap-2 text-xs uppercase tracking-[0.18em] text-slate-400">
                    <Phone className="h-4 w-4" />
                    Contatto
                  </div>
                  <div className="mt-2 text-base font-semibold text-slate-100">
                    {safeStr(data.delivery.phone) || "—"}
                  </div>
                </div>
              </div>
            </section>

            <section className="rounded-3xl border border-white/10 bg-white/[0.04] p-5 md:p-6">
              <div className="text-xs uppercase tracking-[0.22em] text-slate-400">
                Cosa fare
              </div>
              <div className="mt-3 whitespace-pre-wrap text-[15px] leading-7 text-slate-100">
                {orderMessage}
              </div>

              {safeStr(data.order.attachment_name) ? (
                <div className="mt-5 rounded-2xl border border-white/10 bg-black/10 p-4 text-sm text-slate-300">
                  Allegato collegato:{" "}
                  <span className="font-semibold text-slate-100">
                    {safeStr(data.order.attachment_name)}
                  </span>
                  {safeStr(data.order.attachment_mime) ? (
                    <span className="text-slate-500">
                      {" "}
                      • {safeStr(data.order.attachment_mime)}
                    </span>
                  ) : null}
                </div>
              ) : null}
            </section>

            <section className="rounded-3xl border border-cyan-400/20 bg-cyan-500/10 p-5 md:p-6">
              <div className="text-sm font-semibold text-cyan-100">
                Apertura registrata
              </div>
              <div className="mt-1 text-sm text-cyan-50/90">
                Questo link è collegato al centro di controllo. Compila qui sotto e
                invia il ritorno del reparto.
              </div>
            </section>

            <section className="rounded-3xl border border-white/10 bg-white/[0.04] p-5 md:p-6">
              <div className="flex items-center gap-2 text-slate-100">
                <Send className="h-4 w-4" />
                <div className="text-sm font-semibold">
                  {isSubmitted ? "Risposta reparto inviata" : "Compila il ritorno reparto"}
                </div>
              </div>

              {submitError ? (
                <div className="mt-4 rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
                  {submitError}
                </div>
              ) : null}

              {submitOk ? (
                <div className="mt-4 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">
                  {submitOk}
                </div>
              ) : null}

              {reply?.submitted_at ? (
                <div className="mt-4 rounded-2xl border border-cyan-400/15 bg-cyan-500/5 px-4 py-3 text-sm text-cyan-100">
                  Ultimo invio registrato: {fmtDateTime(reply.submitted_at)}
                </div>
              ) : null}

              <form className="mt-5 space-y-5" onSubmit={handleSubmit}>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <label className="block">
                    <div className="mb-2 flex items-center gap-2 text-xs uppercase tracking-[0.18em] text-slate-400">
                      <User className="h-4 w-4" />
                      Chi sta compilando
                    </div>
                    <input
                      type="text"
                      value={senderName}
                      onChange={(e) => setSenderName(e.target.value)}
                      placeholder="Es. Marco bar"
                      className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-slate-100 outline-none placeholder:text-slate-500 focus:border-cyan-400/40"
                    />
                  </label>

                  <label className="block">
                    <div className="mb-2 text-xs uppercase tracking-[0.18em] text-slate-400">
                      Riassunto veloce
                    </div>
                    <input
                      type="text"
                      value={summary}
                      onChange={(e) => setSummary(e.target.value)}
                      placeholder="Es. Riordino pronto per domani"
                      className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-slate-100 outline-none placeholder:text-slate-500 focus:border-cyan-400/40"
                    />
                  </label>
                </div>

                <label className="block">
                  <div className="mb-2 text-xs uppercase tracking-[0.18em] text-slate-400">
                    Note reparto
                  </div>
                  <textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Scrivi qui cosa serve, cosa manca o cosa hai preparato."
                    rows={5}
                    className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-slate-100 outline-none placeholder:text-slate-500 focus:border-cyan-400/40"
                  />
                </label>

                <div className="rounded-2xl border border-white/10 bg-black/10 p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
                        <Package2 className="h-4 w-4" />
                        Articoli / richieste
                      </div>
                      <div className="mt-1 text-xs text-slate-400">
                        Aggiungi solo quello che serve davvero.
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={addItem}
                      className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-slate-200 hover:bg-white/10"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Aggiungi riga
                    </button>
                  </div>

                  <div className="mt-4 space-y-3">
                    {items.map((item, index) => (
                      <div
                        key={`${index}-${item.label}-${item.qty}`}
                        className="grid grid-cols-1 gap-3 md:grid-cols-[1.4fr_1fr_auto]"
                      >
                        <input
                          type="text"
                          value={item.label}
                          onChange={(e) => updateItem(index, { label: e.target.value })}
                          placeholder="Articolo o richiesta"
                          className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-slate-100 outline-none placeholder:text-slate-500 focus:border-cyan-400/40"
                        />
                        <input
                          type="text"
                          value={item.qty}
                          onChange={(e) => updateItem(index, { qty: e.target.value })}
                          placeholder="Quantità"
                          className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-slate-100 outline-none placeholder:text-slate-500 focus:border-cyan-400/40"
                        />
                        <button
                          type="button"
                          onClick={() => removeItem(index)}
                          className="inline-flex items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-slate-200 hover:bg-white/10"
                          title="Rimuovi riga"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="text-xs text-slate-500">
                    Il centro di controllo riceverà subito questa risposta.
                  </div>

                  <button
                    type="submit"
                    disabled={sending}
                    className="inline-flex items-center justify-center gap-2 rounded-2xl border border-cyan-400/20 bg-cyan-500/10 px-5 py-3 text-sm font-semibold text-cyan-100 hover:bg-cyan-500/15 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <Send className={`h-4 w-4 ${sending ? "animate-pulse" : ""}`} />
                    {sending ? "Invio in corso..." : isSubmitted ? "Aggiorna risposta" : "Invia risposta"}
                  </button>
                </div>
              </form>
            </section>

            <div className="pt-1 text-center text-xs text-slate-500">
              Link operativo WePAX
            </div>
          </div>
        ) : null}

        <div className="mt-8 text-center">
          <Link href="/" className="text-xs text-slate-500 hover:text-slate-300">
            Chiudi
          </Link>
        </div>
      </div>
    </div>
  );
}