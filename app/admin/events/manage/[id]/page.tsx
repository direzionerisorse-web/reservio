"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import {
  ArrowLeft,
  Calendar,
  Clock3,
  Mail,
  Phone,
  Printer,
  Users2,
  ExternalLink,
  MessageSquare,
  UtensilsCrossed,
  Pencil,
  CheckCircle2,
} from "lucide-react";

type InquiryDetail = {
  id: string;
  restaurant_id?: string | null;
  event_id?: string | null;
  full_name?: string | null;
  phone?: string | null;
  email?: string | null;
  adults?: number | null;
  children?: number | null;
  guests_total?: number | null;
  preferred_date?: string | null;
  preferred_time?: string | null;
  message?: string | null;
  status?: string | null;
  source?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  request_id?: string | null;
  actor_user_id?: string | null;
  service_order_id?: string | null;
  meta?: Record<string, unknown> | null;
};

type EventMenuRow = {
  id: string;
  inquiry_id: string;
  restaurant_id: string;
  name: string;
  notes: string | null;
  items: unknown;
  template_id: string | null;
  created_at: string;
  updated_at: string;
};

type CommunicationItem = {
  key: string;
  title: string;
  body: string;
  at?: string | null;
  channel?: string | null;
  direction?: "in" | "out" | "note" | null;
};

function statusLabel(status: string | null | undefined) {
  const s = String(status || "").trim().toLowerCase();

  if (s === "contacted") return "In lavorazione";
  if (s === "confirmed") return "Confermato";
  if (s === "cancelled" || s === "canceled") return "Annullato";
  if (s === "closed") return "Chiusa";
  return "Da richiamare";
}

function statusChipCls(status: string | null | undefined) {
  const s = String(status || "").trim().toLowerCase();

  if (s === "confirmed") {
    return "border-emerald-500/30 bg-emerald-500/15 text-emerald-200";
  }
  if (s === "contacted") {
    return "border-sky-500/30 bg-sky-500/15 text-sky-200";
  }
  if (s === "cancelled" || s === "canceled") {
    return "border-rose-500/30 bg-rose-500/15 text-rose-200";
  }
  if (s === "closed") {
    return "border-slate-500/30 bg-slate-500/15 text-slate-300";
  }

  return "border-amber-500/30 bg-amber-500/15 text-amber-200";
}

function fmtDate(value: string | null | undefined) {
  const s = String(value || "").trim();
  if (!s) return "—";

  const d = new Date(`${s}T12:00:00`);
  if (Number.isNaN(d.getTime())) return s;

  return d.toLocaleDateString("it-IT", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

function fmtDateTime(value: string | null | undefined) {
  const s = String(value || "").trim();
  if (!s) return "—";

  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return s;

  return d.toLocaleString("it-IT");
}

function safeString(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const s = value.trim();
  return s ? s : null;
}

function safeRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function safeArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function pickTimestamp(input: Record<string, unknown>): string | null {
  return (
    safeString(input.at) ||
    safeString(input.created_at) ||
    safeString(input.createdAt) ||
    safeString(input.timestamp) ||
    safeString(input.sent_at) ||
    safeString(input.sentAt) ||
    safeString(input.updated_at) ||
    null
  );
}

function pickBody(input: Record<string, unknown>): string | null {
  return (
    safeString(input.body) ||
    safeString(input.message) ||
    safeString(input.text) ||
    safeString(input.note) ||
    safeString(input.summary) ||
    safeString(input.content) ||
    null
  );
}

function pickTitle(input: Record<string, unknown>): string | null {
  return (
    safeString(input.title) ||
    safeString(input.label) ||
    safeString(input.subject) ||
    safeString(input.type) ||
    safeString(input.kind) ||
    null
  );
}

function pickChannel(input: Record<string, unknown>): string | null {
  return (
    safeString(input.channel) ||
    safeString(input.via) ||
    safeString(input.medium) ||
    null
  );
}

function pickDirection(
  input: Record<string, unknown>,
): "in" | "out" | "note" | null {
  const raw = String(
    input.direction || input.dir || input.flow || input.kind || "",
  )
    .trim()
    .toLowerCase();

  if (!raw) return null;
  if (
    raw.includes("in") ||
    raw.includes("inbound") ||
    raw.includes("ricev") ||
    raw.includes("cliente")
  ) {
    return "in";
  }
  if (
    raw.includes("out") ||
    raw.includes("outbound") ||
    raw.includes("send") ||
    raw.includes("invi")
  ) {
    return "out";
  }
  return "note";
}

function getMetaCommunicationCandidates(
  meta: Record<string, unknown> | null | undefined,
): unknown[] {
  if (!meta) return [];

  const buckets = [
    meta.communications,
    meta.communication_history,
    meta.communicationHistory,
    meta.messages,
    meta.timeline,
    meta.notes,
    meta.activity,
    meta.events,
    meta.log,
    meta.logs,
    meta.followups,
    meta.follow_ups,
  ];

  for (const bucket of buckets) {
    const arr = safeArray(bucket);
    if (arr.length) return arr;
  }

  return [];
}

function extractCommunications(row: InquiryDetail | null): CommunicationItem[] {
  if (!row) return [];

  const out: CommunicationItem[] = [];

  const initialMessage = safeString(row.message);
  if (initialMessage) {
    out.push({
      key: `initial:${row.id}`,
      title: "Richiesta iniziale del cliente",
      body: initialMessage,
      at: row.created_at || null,
      channel: row.source || "preventivo",
      direction: "in",
    });
  }

  const meta = safeRecord(row.meta);
  const metaItems = getMetaCommunicationCandidates(meta);

  for (let i = 0; i < metaItems.length; i += 1) {
    const item = safeRecord(metaItems[i]);
    if (!item) continue;

    const body = pickBody(item);
    if (!body) continue;

    out.push({
      key: `meta:${i}`,
      title: pickTitle(item) || "Comunicazione",
      body,
      at: pickTimestamp(item),
      channel: pickChannel(item),
      direction: pickDirection(item),
    });
  }

  const lastUpdate = safeString(row.updated_at);
  const createdAt = safeString(row.created_at);
  if (lastUpdate && createdAt && lastUpdate !== createdAt) {
    out.push({
      key: `update:${row.id}`,
      title: "Aggiornamento scheda",
      body: `La scheda è stata aggiornata. Stato attuale: ${statusLabel(row.status)}.`,
      at: row.updated_at || null,
      channel: "sistema",
      direction: "note",
    });
  }

  out.sort((a, b) => {
    const ta = a.at ? new Date(a.at).getTime() : 0;
    const tb = b.at ? new Date(b.at).getTime() : 0;
    return ta - tb;
  });

  return out;
}

function directionLabel(direction: CommunicationItem["direction"]) {
  if (direction === "in") return "Cliente → locale";
  if (direction === "out") return "Locale → cliente";
  return "Nota interna";
}

function directionChipCls(direction: CommunicationItem["direction"]) {
  if (direction === "in") {
    return "border-emerald-500/30 bg-emerald-500/15 text-emerald-200";
  }
  if (direction === "out") {
    return "border-sky-500/30 bg-sky-500/15 text-sky-200";
  }
  return "border-violet-500/30 bg-violet-500/15 text-violet-200";
}

function normalizeMenuItems(value: unknown): string[] {
  if (!Array.isArray(value)) return [];

  const out: string[] = [];

  for (const item of value) {
    if (typeof item === "string") {
      const s = item.trim();
      if (s) out.push(s);
      continue;
    }

    if (
      item &&
      typeof item === "object" &&
      "items" in item &&
      Array.isArray((item as { items?: unknown }).items)
    ) {
      for (const nested of (item as { items?: unknown[] }).items || []) {
        if (typeof nested === "string") {
          const s = nested.trim();
          if (s) out.push(s);
        }
      }
    }
  }

  return out;
}

function InfoRow({
  label,
  value,
}: {
  label: string;
  value: string | number | null | undefined;
}) {
  return (
    <div className="flex flex-col gap-1 rounded-2xl border border-white/10 bg-black/10 p-3">
      <div className="text-[11px] uppercase tracking-[0.16em] text-slate-500">
        {label}
      </div>
      <div className="text-sm text-slate-100">{value || "—"}</div>
    </div>
  );
}

export default function EventManageDetailPage() {
  const params = useParams<{ id: string }>();
  const id = useMemo(() => String(params?.id || "").trim(), [params]);

  const [row, setRow] = useState<InquiryDetail | null>(null);
  const [linkedMenu, setLinkedMenu] = useState<EventMenuRow | null>(null);
  const [menuLoading, setMenuLoading] = useState(false);
  const [menuError, setMenuError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      if (!id) {
        setErr("ID scheda non valido.");
        setLoading(false);
        return;
      }

      try {
        setErr(null);

        const res = await fetch(
          `/api/admin/event-inquiries/${encodeURIComponent(id)}`,
          {
            credentials: "include",
            cache: "no-store",
          },
        );

        const json = (await res.json().catch(() => null)) as
          | Record<string, unknown>
          | null;

        if (!res.ok) {
          throw new Error(String(json?.error || `HTTP ${res.status}`));
        }

        const payload =
          (json?.item as InquiryDetail | undefined) ||
          (json?.inquiry as InquiryDetail | undefined) ||
          (json?.data as InquiryDetail | undefined) ||
          (json as InquiryDetail);

        if (!payload?.id) {
          throw new Error("Scheda evento non trovata.");
        }

        setRow(payload);
      } catch (e) {
        setErr(e instanceof Error ? e.message : "Errore caricamento scheda.");
      } finally {
        setLoading(false);
      }
    }

    void load();
  }, [id]);

  useEffect(() => {
    let cancelled = false;

    async function loadLinkedMenu() {
      if (!row?.id || !row.restaurant_id) {
        setLinkedMenu(null);
        setMenuError(null);
        return;
      }

      setMenuLoading(true);
      setMenuError(null);

      const { data, error } = await supabase
        .from("event_menus")
        .select(
          "id, inquiry_id, restaurant_id, name, notes, items, template_id, created_at, updated_at",
        )
        .eq("inquiry_id", row.id)
        .eq("restaurant_id", row.restaurant_id)
        .order("updated_at", { ascending: false })
        .limit(1);

      if (cancelled) return;

      if (error) {
        setLinkedMenu(null);
        setMenuError("Menu collegato non leggibile al momento.");
        setMenuLoading(false);
        return;
      }

      const firstRow = (data?.[0] as EventMenuRow | undefined) || null;
      setLinkedMenu(firstRow);
      setMenuLoading(false);
    }

    void loadLinkedMenu();

    return () => {
      cancelled = true;
    };
  }, [row?.id, row?.restaurant_id]);

  const communications = useMemo(() => extractCommunications(row), [row]);

  const menuBuilderHref = useMemo(() => {
    const qp = new URLSearchParams();
    qp.set("mode", "custom");
    if (row?.id) qp.set("eventSheetId", row.id);
    if (row?.full_name) qp.set("clientName", row.full_name);
    if (row?.preferred_date) qp.set("eventDate", row.preferred_date);
    if (typeof row?.guests_total === "number") {
      qp.set("guests", String(row.guests_total));
    }
    return `/admin/events/menus/builder?${qp.toString()}`;
  }, [row]);

  const menuPrintHref = useMemo(() => {
    if (!linkedMenu?.id) return "";
    return `/admin/events/menus/print/${encodeURIComponent(linkedMenu.id)}`;
  }, [linkedMenu?.id]);

  const linkedMenuItems = useMemo(
    () => normalizeMenuItems(linkedMenu?.items),
    [linkedMenu?.items],
  );

  return (
    <div className="mx-auto max-w-5xl print:max-w-none">
      <header className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between print:hidden">
        <div>
          <Link
            href="/admin/events/manage"
            className="inline-flex items-center gap-2 text-sm text-slate-400 transition hover:text-slate-200"
          >
            <ArrowLeft className="h-4 w-4" />
            Torna alle schede evento
          </Link>

          <h1 className="mt-3 text-2xl font-black text-slate-50">
            Scheda Evento
          </h1>

          <p className="mt-1 text-sm text-slate-400">
            Dettaglio operativo evento, contatti cliente, note e collegamenti.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.05] px-4 py-2 text-sm text-slate-100 transition hover:bg-white/[0.08]"
          >
            <Printer className="h-4 w-4" />
            Stampa
          </button>

          {linkedMenu?.id ? (
            <Link
              href={menuPrintHref}
              className="inline-flex items-center gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-sm text-emerald-100 transition hover:bg-emerald-500/15"
            >
              <Printer className="h-4 w-4" />
              Stampa menu
            </Link>
          ) : null}

          <Link
            href={menuBuilderHref}
            className="inline-flex items-center gap-2 rounded-2xl border border-violet-500/30 bg-violet-500/10 px-4 py-2 text-sm text-violet-100 transition hover:bg-violet-500/15"
          >
            <UtensilsCrossed className="h-4 w-4" />
            {linkedMenu ? "Modifica menu personalizzato" : "Crea menu personalizzato"}
          </Link>

          {row?.service_order_id ? (
            <Link
              href={`/admin/service-orders/${encodeURIComponent(
                row.service_order_id,
              )}`}
              className="inline-flex items-center gap-2 rounded-2xl border border-cyan-500/30 bg-cyan-500/10 px-4 py-2 text-sm text-cyan-100 transition hover:bg-cyan-500/15"
            >
              <ExternalLink className="h-4 w-4" />
              Apri ordine di servizio
            </Link>
          ) : null}
        </div>
      </header>

      {loading ? (
        <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-6 text-sm text-slate-400">
          Caricamento scheda evento…
        </div>
      ) : null}

      {!loading && err ? (
        <div className="rounded-3xl border border-rose-500/20 bg-rose-500/10 p-6 text-sm text-rose-100">
          {err}
        </div>
      ) : null}

      {!loading && !err && row ? (
        <div className="space-y-6">
          <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-xl font-bold text-slate-50">
                    {row.full_name || "Cliente evento"}
                  </h2>

                  <span
                    className={`rounded-full border px-2 py-0.5 text-[11px] ${statusChipCls(
                      row.status,
                    )}`}
                  >
                    {statusLabel(row.status)}
                  </span>
                </div>

                <div className="mt-2 flex flex-wrap gap-4 text-sm text-slate-400">
                  {row.preferred_date ? (
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-4 w-4" />
                      {fmtDate(row.preferred_date)}
                    </span>
                  ) : null}

                  {row.preferred_time ? (
                    <span className="inline-flex items-center gap-1">
                      <Clock3 className="h-4 w-4" />
                      {row.preferred_time}
                    </span>
                  ) : null}

                  {typeof row.guests_total === "number" ? (
                    <span className="inline-flex items-center gap-1">
                      <Users2 className="h-4 w-4" />
                      {row.guests_total} pax
                    </span>
                  ) : null}
                </div>
              </div>

              <div className="text-xs text-slate-500">
                ID scheda: <span className="text-slate-300">{row.id}</span>
              </div>
            </div>
          </section>

          <section className="grid gap-4 md:grid-cols-2">
            <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-5">
              <div className="mb-4 text-xs uppercase tracking-[0.18em] text-slate-400">
                Cliente & contatti
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <InfoRow label="Referente" value={row.full_name} />
                <InfoRow label="Telefono" value={row.phone} />
                <InfoRow label="Email" value={row.email} />
                <InfoRow label="Fonte" value={row.source} />
              </div>

              <div className="mt-4 flex flex-wrap gap-3 text-sm">
                {row.phone ? (
                  <a
                    href={`tel:${row.phone}`}
                    className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-black/10 px-3 py-2 text-slate-100 transition hover:bg-black/20"
                  >
                    <Phone className="h-4 w-4" />
                    Chiama
                  </a>
                ) : null}

                {row.email ? (
                  <a
                    href={`mailto:${row.email}`}
                    className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-black/10 px-3 py-2 text-slate-100 transition hover:bg-black/20"
                  >
                    <Mail className="h-4 w-4" />
                    Email
                  </a>
                ) : null}
              </div>
            </div>

            <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-5">
              <div className="mb-4 text-xs uppercase tracking-[0.18em] text-slate-400">
                Dati operativi
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <InfoRow label="Adulti" value={row.adults} />
                <InfoRow label="Bambini" value={row.children} />
                <InfoRow label="Totale pax" value={row.guests_total} />
                <InfoRow label="Evento collegato" value={row.event_id} />
                <InfoRow
                  label="Ordine di servizio"
                  value={row.service_order_id}
                />
                <InfoRow label="Request ID" value={row.request_id} />
              </div>
            </div>
          </section>

          <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-5">
            <div className="mb-4 inline-flex items-center gap-2 text-xs uppercase tracking-[0.18em] text-slate-400">
              <UtensilsCrossed className="h-4 w-4" />
              Menu evento collegato
            </div>

            {menuLoading ? (
              <div className="rounded-2xl border border-white/10 bg-black/10 p-4 text-sm text-slate-400">
                Caricamento menu collegato…
              </div>
            ) : menuError ? (
              <div className="rounded-2xl border border-amber-500/20 bg-amber-500/10 p-4 text-sm text-amber-100">
                {menuError}
              </div>
            ) : linkedMenu ? (
              <div className="space-y-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <div className="text-lg font-semibold text-slate-50">
                        {linkedMenu.name || "Menu evento"}
                      </div>

                      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2 py-0.5 text-[11px] text-emerald-200">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Menu salvato
                      </span>
                    </div>

                    <div className="mt-1 text-xs text-slate-500">
                      Ultimo aggiornamento: {fmtDateTime(linkedMenu.updated_at)}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {linkedMenu?.id ? (
                      <Link
                        href={menuPrintHref}
                        className="inline-flex items-center gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-sm text-emerald-100 transition hover:bg-emerald-500/15"
                      >
                        <Printer className="h-4 w-4" />
                        Stampa menu
                      </Link>
                    ) : null}

                    <Link
                      href={menuBuilderHref}
                      className="inline-flex items-center gap-2 rounded-2xl border border-violet-500/30 bg-violet-500/10 px-4 py-2 text-sm text-violet-100 transition hover:bg-violet-500/15"
                    >
                      <Pencil className="h-4 w-4" />
                      Apri / modifica menu
                    </Link>
                  </div>
                </div>

                {String(linkedMenu.notes || "").trim() ? (
                  <div className="rounded-2xl border border-white/10 bg-black/10 p-4 text-sm leading-6 text-slate-200 whitespace-pre-wrap">
                    {linkedMenu.notes}
                  </div>
                ) : null}

                <div className="rounded-2xl border border-white/10 bg-black/10 p-4">
                  <div className="mb-3 text-sm font-semibold text-slate-200">
                    Voci menu
                  </div>

                  {linkedMenuItems.length ? (
                    <ul className="space-y-2 text-sm text-slate-300">
                      {linkedMenuItems.map((item, idx) => (
                        <li key={`linked-menu-item:${idx}`}>• {item}</li>
                      ))}
                    </ul>
                  ) : (
                    <div className="text-sm text-slate-500">
                      Nessuna voce disponibile nel menu collegato.
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-white/10 bg-black/10 p-4 text-sm text-slate-400">
                Nessun menu collegato a questa scheda evento. Puoi crearne uno
                subito dal pulsante in alto.
              </div>
            )}
          </section>

          <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-5">
            <div className="mb-4 text-xs uppercase tracking-[0.18em] text-slate-400">
              Note cliente / richiesta
            </div>

            <div className="rounded-2xl border border-white/10 bg-black/10 p-4 text-sm leading-6 text-slate-200 whitespace-pre-wrap">
              {String(row.message || "").trim() || "Nessuna nota disponibile."}
            </div>
          </section>

          <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-5">
            <div className="mb-4 text-xs uppercase tracking-[0.18em] text-slate-400">
              Timeline tecnica
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <InfoRow label="Creata il" value={fmtDateTime(row.created_at)} />
              <InfoRow
                label="Aggiornata il"
                value={fmtDateTime(row.updated_at)}
              />
              <InfoRow label="Attore" value={row.actor_user_id} />
              <InfoRow label="Restaurant ID" value={row.restaurant_id} />
            </div>
          </section>

          <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-5">
            <div className="mb-4 inline-flex items-center gap-2 text-xs uppercase tracking-[0.18em] text-slate-400">
              <MessageSquare className="h-4 w-4" />
              Comunicazioni intercorse
            </div>

            {communications.length ? (
              <div className="space-y-3">
                {communications.map((item) => (
                  <div
                    key={item.key}
                    className="rounded-2xl border border-white/10 bg-black/10 p-4"
                  >
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <div className="text-sm font-semibold text-slate-100">
                            {item.title}
                          </div>

                          <span
                            className={`rounded-full border px-2 py-0.5 text-[11px] ${directionChipCls(
                              item.direction,
                            )}`}
                          >
                            {directionLabel(item.direction)}
                          </span>

                          {item.channel ? (
                            <span className="rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[11px] text-slate-300">
                              {item.channel}
                            </span>
                          ) : null}
                        </div>

                        <div className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-200">
                          {item.body}
                        </div>
                      </div>

                      <div className="shrink-0 text-xs text-slate-500">
                        {item.at ? fmtDateTime(item.at) : "Data non disponibile"}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-white/10 bg-black/10 p-4 text-sm text-slate-400">
                Nessuna comunicazione strutturata disponibile. In questa V1 la
                timeline mostra messaggio iniziale, eventuali note/meta e gli
                aggiornamenti principali della scheda.
              </div>
            )}
          </section>
        </div>
      ) : null}
    </div>
  );
}