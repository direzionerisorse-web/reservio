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
} from "lucide-react";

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
};

function safeStr(v: unknown) {
  return typeof v === "string" ? v.trim() : "";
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
  if (s === "opened") return "Aperto";
  if (s === "sent_manual") return "Inviato";
  if (s === "failed") return "Da verificare";
  return "Bozza";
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
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<DispatchPayload | null>(null);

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

  const orderTitle = safeStr(data?.order?.title) || "Ordine di servizio";
  const orderMessage = safeStr(data?.order?.message) || "—";
  const audience = safeStr(data?.delivery?.audience_label) || "Reparto";
  const deliveryStatus = statusLabel(data?.delivery?.status);

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-950 via-slate-950 to-slate-900 text-slate-50">
      <div className="mx-auto max-w-3xl px-4 py-6 md:py-10">
        <div className="mb-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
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

                <div className="rounded-2xl border border-emerald-400/20 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-100">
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
                Lettura registrata
              </div>
              <div className="mt-1 text-sm text-cyan-50/90">
                Questo link ha già segnato l’apertura nel centro di controllo. Nel
                prossimo step aggiungeremo qui la compilazione reparto vera e propria.
              </div>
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