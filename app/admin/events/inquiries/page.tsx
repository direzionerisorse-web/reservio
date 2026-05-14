// app/admin/events/inquiries/page.tsx
"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  Search,
  RefreshCw,
  Mail,
  Phone,
  MessageSquare,
  CheckCircle2,
  XCircle,
  Clock,
  ArrowLeft,
  CalendarDays,
  Clock4,
  MessageCircle,
  AtSign,
  X,
  ClipboardCheck,
  FileText,
  ArrowRight,
  LayoutList,
  UsersRound,
  Inbox,
  Archive,
} from "lucide-react";
import { useRestaurantStore } from "@/lib/store";

type InquiryStatusUI = "new" | "contacted" | "confirmed" | "cancelled" | "closed";
type InquiryStatusFilter = "all" | "past" | InquiryStatusUI;
type InquiryColumnKey = "new" | "contacted" | "confirmed" | "past";

const STATUS_LABEL: Record<InquiryStatusUI, string> = {
  new: "Da richiamare",
  contacted: "In lavorazione",
  confirmed: "Confermata",
  cancelled: "Annullata",
  closed: "Chiusa",
};

const STATUS_SHORT_LABEL: Record<InquiryStatusUI, string> = {
  new: "Da richiamare",
  contacted: "In lavorazione",
  confirmed: "Confermata",
  cancelled: "Annullata",
  closed: "Chiusa",
};

function asStatusUI(v: unknown): InquiryStatusUI {
  const s = String(v || "").trim().toLowerCase();
  if (s === "contacted") return "contacted";
  if (s === "confirmed") return "confirmed";
  if (s === "cancelled" || s === "canceled") return "cancelled";
  if (s === "closed") return "closed";
  return "new";
}

function fmtDT(iso?: string | null) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("it-IT", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function fmtDateOnly(dateISO?: string | null) {
  if (!dateISO) return "—";
  const raw = String(dateISO || "").trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    const [y, m, d] = raw.split("-");
    return `${d}/${m}/${y}`;
  }

  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return raw || "—";
  return d.toLocaleDateString("it-IT", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
}

function fmtTimeHHMM(timeLike?: string | null) {
  const s = String(timeLike || "").trim();
  if (!s) return "—";
  const m = s.match(/^(\d{1,2}):(\d{2})/);
  if (!m) return s;
  const hh = String(m[1]).padStart(2, "0");
  const mm = String(m[2]).padStart(2, "0");
  return `${hh}:${mm}`;
}

function todayDateKey() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function isPastEventDate(dateISO?: string | null) {
  const raw = String(dateISO || "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return false;
  return raw < todayDateKey();
}

function isClosedStatus(status: unknown) {
  const s = asStatusUI(status);
  return s === "cancelled" || s === "closed";
}

function isPastOpenInquiry(item: EventInquiryRow) {
  return isPastEventDate(item.preferred_date) && !isClosedStatus(item.status);
}

function digitsOnly(s: string) {
  return String(s || "").replace(/[^\d]/g, "");
}

function normalizePhoneForLinks(phoneRaw?: string | null) {
  const raw = String(phoneRaw || "").trim();
  if (!raw) return "";
  const hasPlus = raw.startsWith("+");
  const d = digitsOnly(raw);
  if (!d) return "";
  return hasPlus ? `+${d}` : `+${d}`;
}

function whatsappHref(phoneRaw?: string | null, text?: string) {
  const p = normalizePhoneForLinks(phoneRaw);
  if (!p) return "";
  const t = encodeURIComponent(String(text || "").trim());
  const base = `https://wa.me/${p.replace("+", "")}`;
  return t ? `${base}?text=${t}` : base;
}

function mailtoHref(email?: string | null, subject?: string, body?: string) {
  const e = String(email || "").trim();
  if (!e) return "";
  const s = encodeURIComponent(String(subject || "").trim());
  const b = encodeURIComponent(String(body || "").trim());
  const qs = [`subject=${s}`, `body=${b}`].filter(Boolean).join("&");
  return `mailto:${e}${qs ? `?${qs}` : ""}`;
}

function statusPillCls(s: InquiryStatusUI) {
  if (s === "new") {
    return "border-amber-400/30 bg-amber-400/10 text-amber-100";
  }
  if (s === "contacted") {
    return "border-sky-400/30 bg-sky-400/10 text-sky-100";
  }
  if (s === "confirmed") {
    return "border-emerald-400/30 bg-emerald-400/10 text-emerald-100";
  }
  if (s === "cancelled") {
    return "border-rose-400/25 bg-rose-400/10 text-rose-100";
  }
  return "border-slate-500/30 bg-slate-500/10 text-slate-200";
}

function statusColumnCls(s: InquiryColumnKey | InquiryStatusUI) {
  if (s === "new") {
    return "from-amber-300/[0.075] via-amber-300/[0.025] to-transparent";
  }
  if (s === "contacted") {
    return "from-sky-300/[0.075] via-sky-300/[0.025] to-transparent";
  }
  if (s === "confirmed") {
    return "from-emerald-300/[0.075] via-emerald-300/[0.025] to-transparent";
  }
  if (s === "past") {
    return "from-rose-300/[0.075] via-rose-300/[0.025] to-transparent";
  }
  if (s === "cancelled") {
    return "from-rose-300/[0.055] via-rose-300/[0.02] to-transparent";
  }
  return "from-slate-300/[0.045] via-slate-300/[0.018] to-transparent";
}

function statusDotCls(s: InquiryColumnKey | InquiryStatusUI) {
  if (s === "new") return "bg-amber-300";
  if (s === "contacted") return "bg-sky-300";
  if (s === "confirmed") return "bg-emerald-300";
  if (s === "past") return "bg-rose-300";
  if (s === "cancelled") return "bg-rose-300";
  return "bg-slate-400";
}

function statusIcon(s: InquiryStatusUI) {
  if (s === "new") return <Clock className="h-4 w-4" />;
  if (s === "contacted") return <MessageSquare className="h-4 w-4" />;
  if (s === "confirmed") return <CheckCircle2 className="h-4 w-4" />;
  if (s === "cancelled") return <XCircle className="h-4 w-4" />;
  return <X className="h-4 w-4" />;
}

function safeText(v: unknown) {
  return String(v || "").trim();
}

function toDisplayLabel(raw: unknown, fallback = "") {
  const cleaned = safeText(raw)
    .replace(/\[(evento|event|tipo|type)\]/gi, "")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!cleaned) return fallback;

  const lower = cleaned.toLocaleLowerCase("it-IT");
  return lower.replace(/(^|\s|\/)([a-zà-ÿ])/g, (match) =>
    match.toLocaleUpperCase("it-IT"),
  );
}

function readMetaString(meta: unknown, keys: string[]) {
  if (!meta || typeof meta !== "object" || Array.isArray(meta)) return "";
  const src = meta as Record<string, unknown>;
  for (const key of keys) {
    const value = safeText(src[key]);
    if (value) return value;
  }
  return "";
}

function linkedCustomerIdFromMeta(meta: unknown): string | null {
  if (!meta || typeof meta !== "object" || Array.isArray(meta)) return null;
  const raw = (meta as Record<string, unknown>).customer_id;
  const id = typeof raw === "string" ? raw.trim() : "";
  return id || null;
}

function booleanFromMeta(meta: unknown, keys: string[]) {
  if (!meta || typeof meta !== "object" || Array.isArray(meta)) return false;
  const src = meta as Record<string, unknown>;
  return keys.some((key) => src[key] === true);
}

function eventLabelFromInquiry(it: EventInquiryRow) {
  const fromMeta = readMetaString(it.meta, [
    "event_title",
    "event_type_title",
    "event_type_label",
    "event_type",
    "event_type_code",
    "type",
  ]);

  return toDisplayLabel(fromMeta, "Evento");
}

function areaLabelFromInquiry(it: EventInquiryRow) {
  const fromMeta = readMetaString(it.meta, [
    "area_name",
    "area_label",
    "area",
    "preferred_area",
  ]);

  return toDisplayLabel(fromMeta);
}

function getPax(it: EventInquiryRow) {
  return Math.max(
    0,
    Number(it.guests_total ?? 0) ||
      (Number(it.adults ?? 0) || 0) + (Number(it.children ?? 0) || 0),
  );
}

function getInquirySheetHref(input: { id?: string | null }) {
  const id = String(input?.id || "").trim();
  if (!id) return "/admin/events/manage";
  return `/admin/events/manage/${encodeURIComponent(id)}`;
}

function hasOperationalSheetLike(input: {
  status?: string | null;
  event_id?: string | null;
}) {
  const status = asStatusUI(input?.status);
  const eventId = String(input?.event_id || "").trim();
  if (eventId) return true;
  return status !== "new";
}

async function listEventInquiriesFromApi(input: {
  restaurantId: string;
  status: InquiryStatusFilter;
  search: string;
  page: number;
  pageSize: number;
}) {
  const qp = new URLSearchParams();
  qp.set("restaurantId", input.restaurantId);
  qp.set("status", input.status);
  qp.set("search", input.search);
  qp.set("page", String(input.page));
  qp.set("pageSize", String(input.pageSize));

  const res = await fetch(`/api/events/manage?${qp.toString()}`, {
    method: "GET",
    cache: "no-store",
  });

  const payload = (await res
    .json()
    .catch(() => null)) as EventInquiriesApiResponse | null;

  if (!res.ok || payload?.ok === false) {
    const message =
      payload?.error ||
      payload?.message ||
      payload?.reason ||
      `Caricamento richieste non riuscito (codice ${res.status})`;
    throw new Error(String(message));
  }

  const rows = Array.isArray(payload?.rows)
    ? payload.rows
    : Array.isArray(payload?.inquiries)
      ? payload.inquiries
      : [];

  return {
    inquiries: rows,
    count: typeof payload?.count === "number" ? payload.count : rows.length,
  };
}

async function patchInquiryStatus(input: {
  id: string;
  restaurantId: string;
  status: InquiryStatusUI;
}) {
  const res = await fetch(
    `/api/admin/event-inquiries/${encodeURIComponent(input.id)}`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        restaurant_id: input.restaurantId,
        status: input.status,
      }),
    },
  );

  const payload = await res.json().catch(() => null);

  if (!res.ok) {
    const msg =
      (payload && (payload.error || payload.message)) ||
      `Aggiornamento non riuscito (codice ${res.status})`;
    throw new Error(String(msg));
  }

  return payload;
}

type EventInquiryRow = {
  id: string;
  restaurant_id?: string | null;
  full_name?: string | null;
  phone?: string | null;
  email?: string | null;
  adults?: number | null;
  children?: number | null;
  guests_total?: number | null;
  preferred_date?: string | null;
  preferred_time?: string | null;
  status?: string | null;
  message?: string | null;
  event_id?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  meta?: Record<string, unknown> | null;
  service_order_id?: string | null;
};

type EventInquiriesApiResponse = {
  ok?: boolean;
  rows?: EventInquiryRow[];
  inquiries?: EventInquiryRow[];
  count?: number;
  error?: string;
  message?: string;
  reason?: string;
};

type InquiryColumn = {
  key: InquiryColumnKey;
  title: string;
  subtitle: string;
};

const ACTIVE_COLUMNS: InquiryColumn[] = [
  {
    key: "new",
    title: "Da richiamare",
    subtitle: "Nuove richieste da prendere in mano",
  },
  {
    key: "contacted",
    title: "In lavorazione",
    subtitle: "Contatti aperti e preventivi da seguire",
  },
  {
    key: "confirmed",
    title: "Confermate",
    subtitle: "Eventi pronti da gestire in scheda",
  },
  {
    key: "past",
    title: "Passate da chiudere",
    subtitle: "Data già passata: controlla e archivia",
  },
];

function ClosedInquiryRow(props: {
  item: EventInquiryRow;
  busy: boolean;
  onOpen: () => void;
  onSetStatus: (status: InquiryStatusUI) => void;
}) {
  const { item, busy, onOpen, onSetStatus } = props;

  const status = asStatusUI(item.status);
  const pax = getPax(item);
  const eventLabel = eventLabelFromInquiry(item);
  const wa = whatsappHref(item.phone, buildContactText(item));
  const mail = mailtoHref(
    item.email,
    "Richiesta preventivo evento",
    buildContactText(item),
  );
  const phoneOk = Boolean(normalizePhoneForLinks(item.phone));
  const emailOk = Boolean(safeText(item.email));

  return (
    <div className="group rounded-2xl bg-slate-950/55 px-3 py-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.035)] ring-1 ring-white/[0.035] transition hover:bg-slate-950/75 hover:ring-white/[0.07]">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <button
          type="button"
          onClick={onOpen}
          className="min-w-0 flex-1 text-left"
        >
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className={`h-2.5 w-2.5 rounded-full ${statusDotCls(status)}`} />
            <span className="font-black text-slate-100">
              {safeText(item.full_name) || "Cliente senza nome"}
            </span>

            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-black ${statusPillCls(
                status,
              )}`}
            >
              {statusIcon(status)}
              {STATUS_SHORT_LABEL[status]}
            </span>
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-400">
            {item.phone ? (
              <span className="inline-flex items-center gap-1.5">
                <Phone className="h-3.5 w-3.5 text-slate-500" />
                {item.phone}
              </span>
            ) : null}

            {item.email ? (
              <span className="inline-flex min-w-0 items-center gap-1.5">
                <Mail className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                <span className="truncate">{item.email}</span>
              </span>
            ) : null}

            <span className="inline-flex items-center gap-1.5">
              <CalendarDays className="h-3.5 w-3.5 text-slate-500" />
              {fmtDateOnly(item.preferred_date)}
            </span>

            <span className="inline-flex items-center gap-1.5">
              <Clock4 className="h-3.5 w-3.5 text-slate-500" />
              {fmtTimeHHMM(item.preferred_time)}
            </span>

            <span className="inline-flex items-center gap-1.5">
              <UsersRound className="h-3.5 w-3.5 text-slate-500" />
              {pax}
            </span>

            <span className="font-semibold text-slate-300">{eventLabel}</span>
          </div>
        </button>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <a
            href={wa || "#"}
            target="_blank"
            rel="noreferrer"
            onClick={(e) => e.stopPropagation()}
            className={`inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-[11px] font-black transition ${
              phoneOk
                ? "bg-emerald-400/10 text-emerald-100 hover:bg-emerald-400/16"
                : "pointer-events-none cursor-not-allowed bg-white/[0.035] text-slate-600"
            }`}
            title="Apri WhatsApp"
          >
            <MessageCircle className="h-3.5 w-3.5" />
            WhatsApp
          </a>

          <a
            href={mail || "#"}
            onClick={(e) => e.stopPropagation()}
            className={`inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-[11px] font-black transition ${
              emailOk
                ? "bg-violet-400/10 text-violet-100 hover:bg-violet-400/16"
                : "pointer-events-none cursor-not-allowed bg-white/[0.035] text-slate-600"
            }`}
            title="Invia email"
          >
            <AtSign className="h-3.5 w-3.5" />
            Email
          </a>

          {status !== "closed" ? (
            <button
              type="button"
              disabled={busy}
              onClick={(e) => {
                e.stopPropagation();
                onSetStatus("closed");
              }}
              className="rounded-xl bg-slate-500/10 px-2.5 py-1.5 text-[11px] font-black text-slate-200 transition hover:bg-slate-500/16 disabled:opacity-50"
            >
              Chiudi
            </button>
          ) : null}

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpen();
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-white/[0.045] px-2.5 py-1.5 text-[11px] font-black text-slate-300 transition hover:bg-white/[0.08] hover:text-slate-100"
          >
            Dettagli
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}

function InquiryCard(props: {
  item: EventInquiryRow;
  busy: boolean;
  onOpen: () => void;
  onSetStatus: (status: InquiryStatusUI) => void;
}) {
  const { item, busy, onOpen, onSetStatus } = props;

  const status = asStatusUI(item.status);
  const pax = getPax(item);
  const sheetHref = getInquirySheetHref(item);
  const hasSheet = hasOperationalSheetLike(item);
  const wa = whatsappHref(item.phone, buildContactText(item));
  const mail = mailtoHref(
    item.email,
    "Richiesta preventivo evento",
    buildContactText(item),
  );
  const phoneOk = Boolean(normalizePhoneForLinks(item.phone));
  const emailOk = Boolean(safeText(item.email));
  const area = areaLabelFromInquiry(item);
  const eventLabel = eventLabelFromInquiry(item);
  const pastOpen = isPastOpenInquiry(item);

  const accentBar =
    pastOpen
      ? "bg-rose-300/85"
      : status === "new"
      ? "bg-amber-300/85"
      : status === "contacted"
        ? "bg-sky-300/85"
        : status === "confirmed"
          ? "bg-emerald-300/85"
          : status === "cancelled"
            ? "bg-rose-300/75"
            : "bg-slate-300/70";

  const headerGlow =
    pastOpen
      ? "from-rose-300/16 via-rose-300/4 to-transparent"
      : status === "new"
      ? "from-amber-300/16 via-amber-300/4 to-transparent"
      : status === "contacted"
        ? "from-sky-300/16 via-sky-300/4 to-transparent"
        : status === "confirmed"
          ? "from-emerald-300/16 via-emerald-300/4 to-transparent"
          : status === "cancelled"
            ? "from-rose-300/12 via-rose-300/4 to-transparent"
            : "from-slate-300/10 via-slate-300/3 to-transparent";

  const actionSoft =
    "inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-[11px] font-black transition active:scale-[0.98]";

  return (
    <article className="group relative overflow-hidden rounded-[1.65rem] bg-slate-950/88 shadow-[0_18px_42px_rgba(0,0,0,0.32)] ring-1 ring-white/[0.04] transition duration-200 hover:-translate-y-0.5 hover:bg-slate-950/96 hover:shadow-[0_24px_64px_rgba(0,0,0,0.42)] hover:ring-white/[0.08]">
      <div
        className={`pointer-events-none absolute inset-x-0 top-0 h-14 bg-gradient-to-b ${headerGlow}`}
      />
      <div
        className={`absolute bottom-5 left-0 top-5 w-[3px] rounded-full ${accentBar}`}
      />

      <div className="relative p-4 pl-5">
        <button
          type="button"
          onClick={onOpen}
          className="block w-full text-left"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span
                  className={`h-2.5 w-2.5 rounded-full ${statusDotCls(status)}`}
                />
                <p className="truncate text-[15px] font-black tracking-tight text-slate-50">
                  {safeText(item.full_name) || "Cliente senza nome"}
                </p>
              </div>

              <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-slate-400">
                {item.phone ? (
                  <span className="inline-flex items-center gap-1.5">
                    <Phone className="h-3.5 w-3.5 text-slate-500" />
                    {item.phone}
                  </span>
                ) : null}

                {item.email ? (
                  <span className="inline-flex min-w-0 items-center gap-1.5">
                    <Mail className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                    <span className="truncate">{item.email}</span>
                  </span>
                ) : null}
              </div>
            </div>

            <span
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-black ${statusPillCls(
                status,
              )}`}
            >
              {statusIcon(status)}
              {STATUS_SHORT_LABEL[status]}
            </span>
          </div>

          {pastOpen ? (
            <div className="mt-2 inline-flex rounded-full border border-rose-300/25 bg-rose-300/10 px-2.5 py-1 text-[11px] font-black uppercase tracking-[0.1em] text-rose-100">
              Data passata: controlla e chiudi
            </div>
          ) : null}

          <div className="mt-3 rounded-[1.2rem] bg-white/[0.045] px-3 py-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[13px] font-bold text-slate-100">
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays className="h-4 w-4 text-slate-500" />
                {fmtDateOnly(item.preferred_date)}
              </span>

              <span className="inline-flex items-center gap-1.5">
                <Clock4 className="h-4 w-4 text-slate-500" />
                {fmtTimeHHMM(item.preferred_time)}
              </span>

              <span className="inline-flex items-center gap-1.5">
                <UsersRound className="h-4 w-4 text-slate-500" />
                {pax}
              </span>
            </div>

            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              <span className="truncate text-[13px] font-semibold text-slate-300">
                {eventLabel}
              </span>

              {area ? (
                <span className="rounded-full bg-white/[0.06] px-2.5 py-0.5 text-[11px] font-bold text-slate-300">
                  {area}
                </span>
              ) : null}
            </div>
          </div>

          {item.message ? (
            <p className="mt-2.5 line-clamp-1 text-[13px] leading-5 text-slate-500 group-hover:text-slate-400">
              {item.message}
            </p>
          ) : null}
        </button>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Link
            href={sheetHref}
            prefetch={false}
            onClick={(e) => e.stopPropagation()}
            className={`${actionSoft} ${
              hasSheet
                ? "bg-cyan-400/12 text-cyan-100 hover:bg-cyan-400/18"
                : "bg-emerald-400/12 text-emerald-100 hover:bg-emerald-400/18"
            }`}
            title={hasSheet ? "Apri scheda evento" : "Crea scheda evento"}
          >
            <FileText className="h-3.5 w-3.5" />
            {hasSheet ? "Scheda" : "Crea scheda"}
          </Link>

          <a
            href={wa || "#"}
            target="_blank"
            rel="noreferrer"
            onClick={(e) => e.stopPropagation()}
            className={`${actionSoft} ${
              phoneOk
                ? "bg-emerald-400/12 text-emerald-100 hover:bg-emerald-400/18"
                : "pointer-events-none cursor-not-allowed bg-white/[0.035] text-slate-600"
            }`}
            title="Apri WhatsApp"
          >
            <MessageCircle className="h-3.5 w-3.5" />
            WhatsApp
          </a>

          <a
            href={mail || "#"}
            onClick={(e) => e.stopPropagation()}
            className={`${actionSoft} ${
              emailOk
                ? "bg-violet-400/12 text-violet-100 hover:bg-violet-400/18"
                : "pointer-events-none cursor-not-allowed bg-white/[0.035] text-slate-600"
            }`}
            title="Invia email"
          >
            <AtSign className="h-3.5 w-3.5" />
            Email
          </a>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpen();
            }}
            className="ml-auto inline-flex items-center gap-1.5 rounded-xl bg-white/[0.045] px-2.5 py-1.5 text-[11px] font-black text-slate-300 transition hover:bg-white/[0.08] hover:text-slate-100 active:scale-[0.98]"
          >
            Dettagli
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {status !== "confirmed" && status !== "cancelled" && status !== "closed" ? (
          <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-2 pt-0.5">
            {pastOpen ? (
              <button
                type="button"
                disabled={busy}
                onClick={(e) => {
                  e.stopPropagation();
                  onSetStatus("closed");
                }}
                className="text-[11px] font-black text-slate-200 transition hover:text-white disabled:opacity-50"
              >
                Chiudi
              </button>
            ) : status === "new" ? (
              <button
                type="button"
                disabled={busy}
                onClick={(e) => {
                  e.stopPropagation();
                  onSetStatus("contacted");
                }}
                className="text-[11px] font-black text-sky-100 transition hover:text-sky-50 disabled:opacity-50"
              >
                In lavorazione
              </button>
            ) : null}

            {!pastOpen ? (
              <button
                type="button"
                disabled={busy}
                onClick={(e) => {
                  e.stopPropagation();
                  onSetStatus("confirmed");
                }}
                className="text-[11px] font-black text-emerald-100 transition hover:text-emerald-50 disabled:opacity-50"
              >
                Conferma
              </button>
            ) : null}

            <button
              type="button"
              disabled={busy}
              onClick={(e) => {
                e.stopPropagation();
                onSetStatus("cancelled");
              }}
              className="rounded-full bg-rose-400/12 px-2.5 py-1 text-[11px] font-black text-rose-100 transition hover:bg-rose-400/18 disabled:opacity-50"
            >
              Annulla
            </button>
          </div>
        ) : null}
      </div>
    </article>
  );
}

function buildContactText(it: EventInquiryRow) {
  const who = safeText(it.full_name);
  const date = fmtDateOnly(it.preferred_date);
  const time = fmtTimeHHMM(it.preferred_time);
  const pax = getPax(it);
  const eventLabel = eventLabelFromInquiry(it);
  const eventPart = eventLabel && eventLabel !== "Evento" ? ` (${eventLabel})` : "";

  return `Ciao ${who || ""}, ho visto la tua richiesta per un evento${eventPart}.\nData: ${date}\nOre: ${time}\nPersone: ${pax}\nPossiamo sentirci?`;
}

export default function AdminEventInquiriesPage() {
  const restaurantId = useRestaurantStore((s: any) => {
    return (s?.restaurantId ||
      s?.restaurant_id ||
      s?.selectedRestaurantId ||
      s?.selectedRestaurant?.id ||
      null) as string | null;
  });

  const rid = useMemo(() => String(restaurantId || "").trim(), [restaurantId]);

  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [items, setItems] = useState<EventInquiryRow[]>([]);
  const [count, setCount] = useState<number>(0);

  const [status, setStatus] = useState<InquiryStatusFilter>("all");
  const [search, setSearch] = useState<string>("");

  const [page, setPage] = useState<number>(1);
  const pageSize = 25;

  const [selectedId, setSelectedId] = useState<string | null>(null);

  const selected = useMemo(() => {
    if (!selectedId) return null;
    return items.find((x) => x.id === selectedId) ?? null;
  }, [selectedId, items]);

  useEffect(() => {
    setSelectedId(null);
  }, [rid]);

  const reload = async (opts?: { pageOverride?: number }) => {
    try {
      setError(null);
      setLoading(true);

      if (!rid) {
        setItems([]);
        setCount(0);
        setLoading(false);
        return;
      }

      const usePage = Math.max(1, opts?.pageOverride ?? page);

      const serverStatus = status === "past" ? "all" : status;
      const serverPageSize = status === "past" ? 200 : pageSize;

      const res = await listEventInquiriesFromApi({
        restaurantId: rid,
        status: serverStatus,
        search,
        page: status === "past" ? 1 : usePage,
        pageSize: serverPageSize,
      });

      const nextItems = (res.inquiries || []) as EventInquiryRow[];
      setItems(nextItems);
      setCount(
        status === "past" ? nextItems.filter(isPastOpenInquiry).length : res.count || 0,
      );
      setLoading(false);
    } catch (e: any) {
      setLoading(false);
      setError(e?.message || "Errore caricamento richieste");
    }
  };

  useEffect(() => {
    void reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rid, status, page]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      setPage(1);
      void reload({ pageOverride: 1 });
    }, 250);

    return () => {
      window.clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const totalPages = useMemo(() => {
    if (!count) return 1;
    return Math.max(1, Math.ceil(count / pageSize));
  }, [count]);

  const filteredItems = useMemo(() => {
    if (status === "all") return items;
    if (status === "past") return items.filter(isPastOpenInquiry);
    const want = status;
    return items.filter(
      (x) => asStatusUI(x.status) === want && !isPastOpenInquiry(x),
    );
  }, [items, status]);

  const grouped = useMemo(() => {
    const out: Record<InquiryColumnKey | "cancelled" | "closed", EventInquiryRow[]> = {
      new: [],
      contacted: [],
      confirmed: [],
      past: [],
      cancelled: [],
      closed: [],
    };

    for (const item of filteredItems) {
      const itemStatus = asStatusUI(item.status);
      if (itemStatus === "cancelled" || itemStatus === "closed") {
        out[itemStatus].push(item);
        continue;
      }

      if (isPastOpenInquiry(item)) {
        out.past.push(item);
        continue;
      }

      out[itemStatus].push(item);
    }

    return out;
  }, [filteredItems]);

  const quickCounts = useMemo(() => {
    const out: Record<InquiryColumnKey | "cancelled" | "closed", number> = {
      new: 0,
      contacted: 0,
      confirmed: 0,
      past: 0,
      cancelled: 0,
      closed: 0,
    };

    for (const it of items) {
      const s = asStatusUI(it.status);
      if (s === "cancelled" || s === "closed") {
        out[s] = (out[s] || 0) + 1;
      } else if (isPastOpenInquiry(it)) {
        out.past += 1;
      } else {
        out[s] = (out[s] || 0) + 1;
      }
    }

    return out;
  }, [items]);

  const closedCount = quickCounts.cancelled + quickCounts.closed;
  const visibleActiveCount =
    grouped.new.length +
    grouped.contacted.length +
    grouped.confirmed.length +
    grouped.past.length;
  const closedItems = [...grouped.cancelled, ...grouped.closed];

  const setInquiryStatus = async (id: string, next: InquiryStatusUI) => {
    try {
      if (!id) return;
      setBusyId(id);
      setError(null);

      if (!rid) throw new Error("Seleziona prima il ristorante.");

      const payload = await patchInquiryStatus({
        id,
        restaurantId: rid,
        status: next,
      });

      const updatedRow = (payload?.inquiry ?? payload?.data ?? null) as
        | EventInquiryRow
        | null;
      const serviceOrderId = payload?.service_order_id
        ? String(payload.service_order_id)
        : null;

      if (updatedRow) {
        setItems((old) =>
          old.map((x) => {
            if (x.id !== String(updatedRow.id)) return x;
            const merged: EventInquiryRow = { ...x, ...updatedRow };
            if (serviceOrderId) merged.service_order_id = serviceOrderId;
            return merged;
          }),
        );
      } else {
        setItems((old) =>
          old.map((x) => (x.id === id ? { ...x, status: next } : x)),
        );
        await reload();
      }
    } catch (e: any) {
      setError(e?.message || "Errore aggiornamento stato");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="mx-auto w-full max-w-[1440px] px-2 sm:px-4">
      <header className="rounded-2xl border border-white/10 bg-[#151512] p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.035)]">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <Link
            href="/admin/events"
            prefetch={false}
            className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.035] px-3 py-2 text-sm text-slate-200 transition hover:bg-white/[0.07]"
            title="Torna a Eventi e preventivi"
          >
            <ArrowLeft className="h-4 w-4" />
            Torna a Eventi e preventivi
          </Link>

          <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-amber-400/20 bg-amber-400/10 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.18em] text-amber-100">
            <Inbox className="h-3.5 w-3.5" />
            Richieste clienti
          </div>

          <h1 className="mt-3 text-3xl font-black tracking-tight text-slate-50 md:text-4xl">
            Richieste eventi
          </h1>

          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">
            Prendi in mano le richieste arrivate, richiama il cliente e porta
            ogni evento alla sua scheda operativa.
          </p>

          {!rid ? (
            <p className="mt-3 rounded-2xl border border-amber-400/25 bg-amber-400/10 px-4 py-3 text-sm text-amber-100">
              Per vedere le richieste, seleziona prima il ristorante.
            </p>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/admin/events/manage"
            prefetch={false}
            className="inline-flex items-center gap-2 rounded-2xl border border-cyan-400/25 bg-cyan-400/10 px-4 py-3 text-sm font-bold text-cyan-100 transition hover:bg-cyan-400/16"
          >
            <LayoutList className="h-4 w-4" />
            Agenda eventi
          </Link>

          <button
            type="button"
            onClick={() => void reload()}
            className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.035] px-4 py-3 text-sm font-bold text-slate-200 transition hover:bg-white/[0.07]"
          >
            <RefreshCw
              className={`h-4 w-4 ${
                loading ? "animate-spin motion-reduce:animate-none" : ""
              }`}
            />
            Aggiorna
          </button>
        </div>
        </div>
      </header>

      <section className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <button
          type="button"
          onClick={() => {
            setPage(1);
            setStatus("new");
          }}
          className="rounded-3xl border border-amber-400/20 bg-gradient-to-br from-amber-400/[0.12] via-white/[0.035] to-white/[0.02] p-5 text-left transition hover:border-amber-300/35 hover:bg-amber-400/[0.08]"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="text-xs font-bold uppercase tracking-[0.18em] text-amber-100">
              Da richiamare
            </div>
            <Clock className="h-5 w-5 text-amber-100" />
          </div>
          <div className="mt-3 text-4xl font-black text-slate-50">
            {quickCounts.new}
          </div>
          <p className="mt-2 text-sm text-slate-400">
            Nuove richieste da contattare.
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            setPage(1);
            setStatus("contacted");
          }}
          className="rounded-3xl border border-sky-400/20 bg-gradient-to-br from-sky-400/[0.12] via-white/[0.035] to-white/[0.02] p-5 text-left transition hover:border-sky-300/35 hover:bg-sky-400/[0.08]"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="text-xs font-bold uppercase tracking-[0.18em] text-sky-100">
              In lavorazione
            </div>
            <MessageSquare className="h-5 w-5 text-sky-100" />
          </div>
          <div className="mt-3 text-4xl font-black text-slate-50">
            {quickCounts.contacted}
          </div>
          <p className="mt-2 text-sm text-slate-400">
            Clienti già contattati da seguire.
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            setPage(1);
            setStatus("confirmed");
          }}
          className="rounded-3xl border border-emerald-400/20 bg-gradient-to-br from-emerald-400/[0.12] via-white/[0.035] to-white/[0.02] p-5 text-left transition hover:border-emerald-300/35 hover:bg-emerald-400/[0.08]"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="text-xs font-bold uppercase tracking-[0.18em] text-emerald-100">
              Confermate
            </div>
            <CheckCircle2 className="h-5 w-5 text-emerald-100" />
          </div>
          <div className="mt-3 text-4xl font-black text-slate-50">
            {quickCounts.confirmed}
          </div>
          <p className="mt-2 text-sm text-slate-400">
            Eventi pronti per la gestione.
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            setPage(1);
            setStatus("past");
          }}
          className="rounded-3xl border border-rose-400/20 bg-gradient-to-br from-rose-400/[0.12] via-white/[0.035] to-white/[0.02] p-5 text-left transition hover:border-rose-300/35 hover:bg-rose-400/[0.08]"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="text-xs font-bold uppercase tracking-[0.18em] text-rose-100">
              Passate
            </div>
            <Archive className="h-5 w-5 text-rose-100" />
          </div>
          <div className="mt-3 text-4xl font-black text-slate-50">
            {quickCounts.past}
          </div>
          <p className="mt-2 text-sm text-slate-400">
            Data passata, da chiudere o archiviare.
          </p>
        </button>
      </section>

      <section className="mt-6 rounded-2xl border border-white/10 bg-[#151512] p-4">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex flex-1 items-center gap-3 rounded-2xl border border-slate-700/60 bg-slate-950/70 px-4 py-3 focus-within:border-cyan-300/60">
            <Search className="h-4 w-4 text-slate-500" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cerca cliente, telefono o email…"
              className="w-full bg-transparent text-sm text-slate-100 outline-none placeholder:text-slate-500"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                ["all", "Tutte", count],
                ["new", "Da richiamare", quickCounts.new],
                ["contacted", "In lavorazione", quickCounts.contacted],
                ["confirmed", "Confermate", quickCounts.confirmed],
                ["past", "Passate", quickCounts.past],
                ["cancelled", "Annullate", quickCounts.cancelled],
                ["closed", "Chiuse", quickCounts.closed],
              ] as Array<[InquiryStatusFilter, string, number]>
            ).map(([k, label, n]) => {
              const active = status === k;
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => {
                    setPage(1);
                    setStatus(k);
                  }}
                  className={`inline-flex items-center gap-2 rounded-full border px-3 py-2 text-xs font-bold transition ${
                    active
                      ? "border-white/25 bg-white/12 text-slate-50"
                      : "border-white/10 bg-white/[0.03] text-slate-300 hover:bg-white/[0.07]"
                  }`}
                >
                  <span>{label}</span>
                  <span className="rounded-full bg-black/20 px-2 py-0.5 text-[11px] text-slate-200">
                    {n}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {error ? (
          <div className="mt-4 rounded-2xl border border-rose-400/25 bg-rose-400/10 px-4 py-3 text-sm text-rose-100">
            {error}
          </div>
        ) : null}
      </section>

      <section className="mt-6">
        {loading ? (
          <div className="rounded-3xl border border-white/10 bg-white/[0.03] px-4 py-14 text-center text-sm text-slate-400">
            Caricamento richieste…
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="rounded-3xl border border-white/10 bg-white/[0.03] px-4 py-14 text-center">
            <Inbox className="mx-auto h-10 w-10 text-slate-600" />
            <div className="mt-4 text-base font-bold text-slate-200">
              Nessuna richiesta trovata
            </div>
            <p className="mt-2 text-sm text-slate-500">
              Cambia filtro o ricerca per controllare altre richieste.
            </p>
          </div>
        ) : (
          <>
            <div className="grid gap-5 lg:grid-cols-2 xl:grid-cols-4">
              {ACTIVE_COLUMNS.map((column) => {
                const rows = grouped[column.key];

                if (status !== "all" && status !== column.key && rows.length === 0) {
                  return null;
                }

                return (
                  <div
                    key={column.key}
                    className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#151512] p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.035)]"
                  >
                    <div
                      className={`pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b ${statusColumnCls(
                        column.key,
                      )}`}
                    />

                    <div className="relative">
                      <div className="mb-4 flex items-start justify-between gap-3 px-1.5 pt-1">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span
                              className={`h-2.5 w-2.5 rounded-full shadow-[0_0_18px_currentColor] ${statusDotCls(
                                column.key,
                              )}`}
                            />
                            <h2 className="truncate text-[15px] font-black tracking-tight text-slate-50">
                              {column.title}
                            </h2>
                          </div>
                          <p className="mt-1 text-[12px] leading-5 text-slate-500">
                            {column.subtitle}
                          </p>
                        </div>

                        <span className="rounded-full bg-white/[0.06] px-2.5 py-1 text-xs font-black text-slate-200 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
                          {rows.length}
                        </span>
                      </div>

                      <div className="space-y-4">
                        {rows.length === 0 ? (
                          <div className="rounded-[1.8rem] bg-black/15 p-6 text-center text-sm text-slate-500 shadow-[inset_0_1px_0_rgba(255,255,255,0.035)] ring-1 ring-white/[0.035]">
                            Nessuna richiesta qui.
                          </div>
                        ) : (
                          rows.map((item) => (
                            <InquiryCard
                              key={item.id}
                              item={item}
                              busy={busyId === item.id}
                              onOpen={() => setSelectedId(item.id)}
                              onSetStatus={(next) =>
                                void setInquiryStatus(item.id, next)
                              }
                            />
                          ))
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {closedItems.length > 0 ? (
  <div className="mt-5 overflow-hidden rounded-[2rem] bg-white/[0.018] p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.035)] ring-1 ring-white/[0.04]">
    <div className="flex flex-wrap items-center justify-between gap-3 px-1 py-1">
      <div>
        <div className="flex items-center gap-2">
          <Archive className="h-4 w-4 text-slate-500" />
          <h2 className="text-sm font-black text-slate-200">
            Chiuse e annullate
          </h2>
          <span className="rounded-full bg-white/[0.055] px-2 py-0.5 text-[11px] font-black text-slate-300">
            {closedCount}
          </span>
        </div>
        <p className="mt-1 text-[12px] text-slate-600">
          Archivio delle richieste non più aperte.
        </p>
      </div>

      <button
        type="button"
        onClick={() => {
          setPage(1);
          setStatus("all");
        }}
        className="rounded-xl bg-white/[0.04] px-3 py-2 text-[11px] font-black text-slate-300 transition hover:bg-white/[0.08] hover:text-slate-100"
      >
        Vedi tutto
      </button>
    </div>

    <div className="mt-3 max-h-[260px] space-y-2 overflow-y-auto pr-1">
      {closedItems.map((item) => (
        <ClosedInquiryRow
          key={item.id}
          item={item}
          busy={busyId === item.id}
          onOpen={() => setSelectedId(item.id)}
          onSetStatus={(next) => void setInquiryStatus(item.id, next)}
        />
      ))}
    </div>
  </div>
) : null}
          </>
        )}
      </section>

      <div className="mt-6 flex flex-col gap-3 rounded-3xl border border-white/10 bg-white/[0.025] px-4 py-3 text-xs text-slate-400 sm:flex-row sm:items-center sm:justify-between">
        <div>
          Totale nel filtro:{" "}
          <span className="font-bold text-slate-200">{count}</span>
          <span className="mx-2 text-slate-600">•</span>
          Visibili in pagina:{" "}
          <span className="font-bold text-slate-200">
            {filteredItems.length}
          </span>
          <span className="mx-2 text-slate-600">•</span>
          Aperte:{" "}
          <span className="font-bold text-slate-200">{visibleActiveCount}</span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 font-bold text-slate-200 transition hover:bg-white/[0.08] disabled:opacity-50"
          >
            Indietro
          </button>

          <div className="text-slate-300">
            Pagina <span className="font-bold">{page}</span> / {totalPages}
          </div>

          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 font-bold text-slate-200 transition hover:bg-white/[0.08] disabled:opacity-50"
          >
            Avanti
          </button>
        </div>
      </div>

      {selected ? (
        <InquiryDrawer
          item={selected}
          busy={busyId === selected.id}
          onClose={() => setSelectedId(null)}
          onSetStatus={(next) => void setInquiryStatus(selected.id, next)}
        />
      ) : null}
    </div>
  );
}

function InquiryDrawer(props: {
  item: EventInquiryRow;
  busy: boolean;
  onClose: () => void;
  onSetStatus: (status: InquiryStatusUI) => void;
}) {
  const { item, busy, onClose, onSetStatus } = props;
  const status = asStatusUI(item.status);
  const msgText = buildContactText(item);
  const wa = whatsappHref(item.phone, msgText);
  const mail = mailtoHref(item.email, "Richiesta preventivo evento", msgText);
  const phoneOk = Boolean(normalizePhoneForLinks(item.phone));
  const emailOk = Boolean(safeText(item.email));
  const sheetHref = getInquirySheetHref(item);
  const hasSheet = hasOperationalSheetLike(item);
  const linkedCustomerId = linkedCustomerIdFromMeta(item.meta);
  const privacyAccepted = booleanFromMeta(item.meta, [
    "privacy_consent",
    "privacy_accepted",
    "privacyConsent",
  ]);
  const marketingConsent = booleanFromMeta(item.meta, [
    "marketing_consent",
    "marketing_accepted",
    "marketingConsent",
  ]);
  const serviceOrderId = item.service_order_id
    ? String(item.service_order_id)
    : null;
  const showServiceOrder = status === "confirmed" && Boolean(serviceOrderId);
  const area = areaLabelFromInquiry(item);
  const eventLabel = eventLabelFromInquiry(item);

  return (
    <div className="fixed inset-0 z-[80]">
      <div className="absolute inset-0 bg-black/65" onClick={onClose} />

      <aside className="absolute right-0 top-0 h-full w-full max-w-2xl overflow-y-auto border-l border-white/10 bg-slate-950 p-5 shadow-[0_0_80px_rgba(0,0,0,0.5)]">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="text-xs font-bold uppercase tracking-[0.2em] text-slate-500">
              Richiesta cliente
            </div>

            <h2 className="mt-1 truncate text-2xl font-black tracking-tight text-slate-50">
              {safeText(item.full_name) || "Cliente senza nome"}
            </h2>

            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-400">
              <span>Arrivata: {fmtDT(item.created_at)}</span>
              {item.updated_at ? (
                <span>Ultimo aggiornamento: {fmtDT(item.updated_at)}</span>
              ) : null}
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-bold ${statusPillCls(
                  status,
                )}`}
              >
                {statusIcon(status)}
                {STATUS_LABEL[status]}
              </span>

              <span className="rounded-full border border-white/10 bg-white/[0.035] px-3 py-1.5 text-xs font-bold text-slate-300">
                {linkedCustomerId ? "Cliente collegato" : "Cliente da collegare"}
              </span>
            </div>
          </div>

          <button
            type="button"
            className="rounded-2xl border border-white/10 bg-white/[0.04] px-3 py-2 text-sm font-bold text-slate-200 transition hover:bg-white/[0.08]"
            onClick={onClose}
          >
            Chiudi
          </button>
        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          <div className="rounded-3xl border border-white/10 bg-white/[0.035] p-4">
            <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-500">
              Data
            </div>
            <div className="mt-2 flex items-center gap-2 text-lg font-black text-slate-50">
              <CalendarDays className="h-5 w-5 text-slate-400" />
              {fmtDateOnly(item.preferred_date)}
            </div>
          </div>

          <div className="rounded-3xl border border-white/10 bg-white/[0.035] p-4">
            <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-500">
              Ora
            </div>
            <div className="mt-2 flex items-center gap-2 text-lg font-black text-slate-50">
              <Clock4 className="h-5 w-5 text-slate-400" />
              {fmtTimeHHMM(item.preferred_time)}
            </div>
          </div>

          <div className="rounded-3xl border border-white/10 bg-white/[0.035] p-4">
            <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-500">
              Persone
            </div>
            <div className="mt-2 flex items-center gap-2 text-lg font-black text-slate-50">
              <UsersRound className="h-5 w-5 text-slate-400" />
              {getPax(item)}
            </div>
          </div>
        </div>

        <div className="mt-4 rounded-3xl border border-white/10 bg-white/[0.035] p-4">
          <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-500">
            Evento
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="rounded-2xl border border-white/10 bg-black/10 px-3 py-2 text-sm font-bold text-slate-100">
              {eventLabel}
            </span>

            {area ? (
              <span className="rounded-2xl border border-white/10 bg-black/10 px-3 py-2 text-sm font-bold text-slate-100">
                {area}
              </span>
            ) : null}

            <span className="rounded-2xl border border-white/10 bg-black/10 px-3 py-2 text-sm text-slate-300">
              {Number(item.adults ?? 0) || 0} adulti
            </span>

            <span className="rounded-2xl border border-white/10 bg-black/10 px-3 py-2 text-sm text-slate-300">
              {Number(item.children ?? 0) || 0} bimbi
            </span>
          </div>
        </div>

        <div className="mt-4 grid gap-3 lg:grid-cols-2">
          <div className="rounded-3xl border border-white/10 bg-white/[0.035] p-4">
            <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-500">
              Contatti
            </div>

            <div className="mt-4 space-y-2 text-sm text-slate-300">
              <div className="flex items-center gap-2 rounded-2xl border border-white/10 bg-black/10 px-3 py-2">
                <Phone className="h-4 w-4 text-slate-500" />
                <span>{item.phone || "Telefono non indicato"}</span>
              </div>

              <div className="flex items-center gap-2 rounded-2xl border border-white/10 bg-black/10 px-3 py-2">
                <Mail className="h-4 w-4 text-slate-500" />
                <span className="truncate">
                  {item.email || "Email non indicata"}
                </span>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              <a
                href={wa || "#"}
                target="_blank"
                rel="noreferrer"
                className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-sm font-bold transition ${
                  phoneOk
                    ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-100 hover:bg-emerald-400/16"
                    : "pointer-events-none cursor-not-allowed border-white/10 bg-white/[0.03] text-slate-600"
                }`}
                title="Apri WhatsApp"
              >
                <MessageCircle className="h-4 w-4" />
                WhatsApp
              </a>

              <a
                href={mail || "#"}
                className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-sm font-bold transition ${
                  emailOk
                    ? "border-violet-400/30 bg-violet-400/10 text-violet-100 hover:bg-violet-400/16"
                    : "pointer-events-none cursor-not-allowed border-white/10 bg-white/[0.03] text-slate-600"
                }`}
                title="Invia email"
              >
                <AtSign className="h-4 w-4" />
                Email
              </a>
            </div>
          </div>

          <div className="rounded-3xl border border-white/10 bg-white/[0.035] p-4">
            <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-500">
              Cliente
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
              <span className="rounded-2xl border border-white/10 bg-black/10 px-3 py-2 text-sm text-slate-300">
                {linkedCustomerId
                  ? "Scheda cliente collegata"
                  : "Scheda cliente non collegata"}
              </span>

              <span className="rounded-2xl border border-white/10 bg-black/10 px-3 py-2 text-sm text-slate-300">
                Privacy: {privacyAccepted ? "acquisita" : "non tracciata"}
              </span>

              <span className="rounded-2xl border border-white/10 bg-black/10 px-3 py-2 text-sm text-slate-300">
                Marketing: {marketingConsent ? "consentito" : "non consentito"}
              </span>
            </div>

            {linkedCustomerId ? (
              <Link
                href={`/admin/customers?customerId=${encodeURIComponent(
                  linkedCustomerId,
                )}`}
                prefetch={false}
                className="mt-4 inline-flex items-center gap-2 rounded-xl border border-violet-400/30 bg-violet-400/10 px-3 py-2 text-sm font-bold text-violet-100 transition hover:bg-violet-400/16"
                title="Apri scheda cliente"
              >
                <ArrowRight className="h-4 w-4" />
                Apri scheda cliente
              </Link>
            ) : null}
          </div>
        </div>

        <div className="mt-4 rounded-3xl border border-white/10 bg-white/[0.035] p-4">
          <div className="flex items-center justify-between gap-3">
            <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-500">
              Messaggio del cliente
            </div>
            <MessageSquare className="h-4 w-4 text-slate-500" />
          </div>

          <div className="mt-3 whitespace-pre-wrap rounded-2xl border border-white/10 bg-black/10 p-4 text-sm leading-6 text-slate-200">
            {item.message || "Nessun messaggio aggiuntivo."}
          </div>
        </div>

        <div className="mt-4 rounded-3xl border border-white/10 bg-white/[0.035] p-4">
          <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-500">
            Azioni
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Link
              href={sheetHref}
              prefetch={false}
              className={`inline-flex items-center justify-center gap-2 rounded-2xl border px-4 py-3 text-sm font-bold transition ${
                hasSheet
                  ? "border-cyan-400/30 bg-cyan-400/10 text-cyan-100 hover:bg-cyan-400/16"
                  : "border-emerald-400/30 bg-emerald-400/10 text-emerald-100 hover:bg-emerald-400/16"
              }`}
              title={hasSheet ? "Apri scheda evento" : "Crea scheda evento"}
            >
              <FileText className="h-5 w-5" />
              {hasSheet ? "Apri scheda evento" : "Crea scheda evento"}
            </Link>

            {showServiceOrder ? (
              <Link
                href={`/admin/service-orders/${encodeURIComponent(serviceOrderId!)}`}
                prefetch={false}
                className="inline-flex items-center justify-center gap-2 rounded-2xl border border-emerald-400/30 bg-emerald-400/10 px-4 py-3 text-sm font-bold text-emerald-100 transition hover:bg-emerald-400/16"
                title="Apri ordine di servizio"
              >
                <ClipboardCheck className="h-5 w-5" />
                Ordine di servizio
              </Link>
            ) : null}

            {status === "new" ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => onSetStatus("contacted")}
                className="rounded-2xl border border-sky-400/30 bg-sky-400/10 px-4 py-3 text-sm font-bold text-sky-100 transition hover:bg-sky-400/16 disabled:opacity-50"
              >
                In lavorazione
              </button>
            ) : null}

            {status !== "confirmed" ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => onSetStatus("confirmed")}
                className="rounded-2xl border border-emerald-400/30 bg-emerald-400/10 px-4 py-3 text-sm font-bold text-emerald-100 transition hover:bg-emerald-400/16 disabled:opacity-50"
              >
                Conferma
              </button>
            ) : null}

            {status !== "cancelled" ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => onSetStatus("cancelled")}
                className="rounded-2xl border border-rose-400/25 bg-rose-400/10 px-4 py-3 text-sm font-bold text-rose-100 transition hover:bg-rose-400/16 disabled:opacity-50"
              >
                Annulla
              </button>
            ) : null}

            {status !== "closed" ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => onSetStatus("closed")}
                className="rounded-2xl border border-slate-500/30 bg-slate-500/10 px-4 py-3 text-sm font-bold text-slate-100 transition hover:bg-slate-500/16 disabled:opacity-50"
              >
                Chiudi
              </button>
            ) : null}
          </div>
        </div>
      </aside>
    </div>
  );
}
