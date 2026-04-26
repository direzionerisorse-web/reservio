//app/admin/events/manage/page.tsx
"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  Calendar,
  Users2,
  Phone,
  Mail,
  ArrowRight,
  ChevronRight,
  LayoutList,
  Search,
  MessageSquare,
  CheckCircle2,
  Clock3,
  AlertTriangle,
  Archive,
  Plus,
  FileText,
  CalendarRange,
  UtensilsCrossed,
  ExternalLink,
} from "lucide-react";
import { useRestaurantStore } from "@/lib/store";

type Inquiry = {
  id: string;
  full_name: string | null;
  phone: string | null;
  email: string | null;
  guests_total: number | null;
  preferred_date: string | null;
  preferred_time: string | null;
  status: string | null;
  message: string | null;
  event_id: string | null;
  created_at: string | null;
  updated_at: string | null;
  meta: Record<string, unknown> | null;
};

type TimeFilter = "all" | "today" | "future" | "past";
type StatusFilter = "all" | "followup" | "confirmed" | "archived";
type ViewMode = "list" | "calendar";

type CommunicationPreview = {
  label: string;
  text: string;
  at: string | null;
};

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

function safeNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const normalized = value.replace(",", ".").trim();
    if (!normalized) return null;
    const parsed = Number(normalized);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function normalizeInquiryRow(value: unknown): Inquiry | null {
  const row = safeRecord(value);
  if (!row) return null;

  const id = safeString(row.id);
  if (!id) return null;

  return {
    id,
    full_name: safeString(row.full_name),
    phone: safeString(row.phone),
    email: safeString(row.email),
    guests_total: safeNumber(row.guests_total),
    preferred_date: safeString(row.preferred_date),
    preferred_time: safeString(row.preferred_time),
    status: safeString(row.status),
    message: safeString(row.message),
    event_id: safeString(row.event_id),
    created_at: safeString(row.created_at),
    updated_at: safeString(row.updated_at),
    meta: safeRecord(row.meta),
  };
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

function extractCommunicationPreview(item: Inquiry): CommunicationPreview | null {
  const initialMessage = safeString(item.message);
  const meta = safeRecord(item.meta);
  const metaItems = getMetaCommunicationCandidates(meta);

  const candidates: CommunicationPreview[] = [];

  if (initialMessage) {
    candidates.push({
      label: "Richiesta cliente",
      text: initialMessage,
      at: safeString(item.created_at) || null,
    });
  }

  for (let i = 0; i < metaItems.length; i += 1) {
    const record = safeRecord(metaItems[i]);
    if (!record) continue;

    const body = pickBody(record);
    if (!body) continue;

    candidates.push({
      label: pickTitle(record) || "Contatto",
      text: body,
      at: pickTimestamp(record),
    });
  }

  if (!candidates.length) return null;

  candidates.sort((a, b) => {
    const ta = a.at ? new Date(a.at).getTime() : 0;
    const tb = b.at ? new Date(b.at).getTime() : 0;
    return tb - ta;
  });

  return candidates[0] || null;
}

function normalizeSearchText(value: unknown): string {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function getMetaSearchParts(meta: Record<string, unknown> | null): string[] {
  if (!meta) return [];

  const parts: string[] = [];

  const directKeys = [
    "notes",
    "internal_notes",
    "internalNotes",
    "customer_notes",
    "customerNotes",
    "summary",
    "tag",
    "tags",
    "source",
    "occasion",
    "event_type",
    "eventType",
    "last_contact_result",
    "lastContactResult",
  ];

  for (const key of directKeys) {
    const value = meta[key];

    if (typeof value === "string") {
      const s = safeString(value);
      if (s) parts.push(s);
      continue;
    }

    if (Array.isArray(value)) {
      for (const item of value) {
        const s = safeString(item);
        if (s) parts.push(s);

        const rec = safeRecord(item);
        if (rec) {
          const body = pickBody(rec);
          const title = pickTitle(rec);
          if (title) parts.push(title);
          if (body) parts.push(body);
        }
      }
      continue;
    }

    const rec = safeRecord(value);
    if (rec) {
      const body = pickBody(rec);
      const title = pickTitle(rec);
      if (title) parts.push(title);
      if (body) parts.push(body);
    }
  }

  const comms = getMetaCommunicationCandidates(meta);
  for (const item of comms) {
    const rec = safeRecord(item);
    if (!rec) continue;

    const title = pickTitle(rec);
    const body = pickBody(rec);
    const at = pickTimestamp(rec);

    if (title) parts.push(title);
    if (body) parts.push(body);
    if (at) parts.push(at);
  }

  return parts;
}

function getSearchIndex(item: Inquiry): string {
  const communicationPreview = extractCommunicationPreview(item);
  const meta = safeRecord(item.meta);

  return normalizeSearchText(
    [
      item.full_name,
      item.phone,
      item.email,
      item.preferred_date,
      item.preferred_time,
      item.message,
      item.status,
      statusLabel(item.status),
      communicationPreview?.label,
      communicationPreview?.text,
      communicationPreview?.at,
      item.created_at,
      item.updated_at,
      ...getMetaSearchParts(meta),
    ].join(" "),
  );
}

function groupDateKind(date: string | null): Exclude<TimeFilter, "all"> {
  if (!date) return "future";

  const today = new Date();
  const d = new Date(`${date}T12:00:00`);

  const todayStr = today.toISOString().slice(0, 10);
  const dStr = d.toISOString().slice(0, 10);

  if (dStr === todayStr) return "today";
  if (dStr < todayStr) return "past";
  return "future";
}

function statusLabel(status: string | null) {
  const s = String(status || "").trim().toLowerCase();

  if (s === "contacted") return "In lavorazione";
  if (s === "confirmed") return "Confermato";
  if (s === "cancelled" || s === "canceled") return "Annullato";
  if (s === "closed") return "Chiusa";
  return "Da richiamare";
}

function getStatusBucket(status: string | null): StatusFilter {
  const s = String(status || "").trim().toLowerCase();

  if (s === "confirmed") return "confirmed";
  if (s === "closed" || s === "cancelled" || s === "canceled") return "archived";
  return "followup";
}

function statusChipCls(status: string | null) {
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

const STATUS_PANEL_ICONS = {
  followup: Clock3,
  confirmed: CheckCircle2,
  archived: Archive,
} as const;

function statusPanelCls(statusFilter: Exclude<StatusFilter, "all">) {
  if (statusFilter === "followup") {
    return "border-amber-500/20 bg-gradient-to-br from-amber-500/[0.08] via-white/[0.03] to-white/[0.02]";
  }
  if (statusFilter === "confirmed") {
    return "border-emerald-500/20 bg-gradient-to-br from-emerald-500/[0.08] via-white/[0.03] to-white/[0.02]";
  }
  return "border-slate-500/20 bg-gradient-to-br from-slate-500/[0.10] via-white/[0.03] to-white/[0.02]";
}

function statusPanelTitle(statusFilter: Exclude<StatusFilter, "all">) {
  if (statusFilter === "followup") return "Da seguire";
  if (statusFilter === "confirmed") return "Confermate";
  return "Archivio";
}

function statusPanelText(statusFilter: Exclude<StatusFilter, "all">) {
  if (statusFilter === "followup") {
    return "Schede da richiamare o ancora in lavorazione.";
  }
  if (statusFilter === "confirmed") {
    return "Schede confermate, pronte per il passo operativo successivo.";
  }
  return "Schede chiuse o annullate, utili come storico.";
}

function statusPanelAccent(statusFilter: Exclude<StatusFilter, "all">) {
  if (statusFilter === "followup") return "text-amber-200";
  if (statusFilter === "confirmed") return "text-emerald-200";
  return "text-slate-300";
}

function cardAccentCls(status: string | null) {
  const bucket = getStatusBucket(status);

  if (bucket === "followup") {
    return "border-l-4 border-l-amber-400";
  }
  if (bucket === "confirmed") {
    return "border-l-4 border-l-emerald-400";
  }
  return "border-l-4 border-l-slate-500";
}

function formatDateLabel(date: string | null) {
  const s = String(date || "").trim();
  if (!s || s === "9999-12-31") return "Data da definire";

  const d = new Date(`${s}T12:00:00`);
  if (Number.isNaN(d.getTime())) return s;

  const today = new Date();
  const tomorrow = new Date();
  tomorrow.setDate(today.getDate() + 1);

  const key = d.toISOString().slice(0, 10);
  const todayKey = today.toISOString().slice(0, 10);
  const tomorrowKey = tomorrow.toISOString().slice(0, 10);

  if (key === todayKey) {
    return `Oggi • ${d.toLocaleDateString("it-IT", {
      day: "2-digit",
      month: "long",
      year: "numeric",
    })}`;
  }

  if (key === tomorrowKey) {
    return `Domani • ${d.toLocaleDateString("it-IT", {
      day: "2-digit",
      month: "long",
      year: "numeric",
    })}`;
  }

  return d.toLocaleDateString("it-IT", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

function formatDateTimeLabel(value: string | null | undefined) {
  const s = String(value || "").trim();
  if (!s) return "Data non disponibile";

  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return s;

  return d.toLocaleString("it-IT", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function sortTime(a: string | null, b: string | null) {
  const aa = String(a || "").trim();
  const bb = String(b || "").trim();
  return aa.localeCompare(bb);
}

function getDatePriority(dateKey: string) {
  if (dateKey === "9999-12-31") return 1;

  const kind = groupDateKind(dateKey);
  if (kind === "today") return 0;
  if (kind === "future") return 1;
  return 2;
}

function compareDateGroups(a: string, b: string) {
  const pa = getDatePriority(a);
  const pb = getDatePriority(b);

  if (pa !== pb) return pa - pb;

  const kindA = groupDateKind(a);
  if (kindA === "past") {
    return b.localeCompare(a);
  }

  return a.localeCompare(b);
}

function getMenuBuilderHref(item: Inquiry) {
  const qp = new URLSearchParams();
  qp.set("mode", "custom");
  qp.set("eventSheetId", item.id);
  if (item.full_name) qp.set("clientName", item.full_name);
  if (item.preferred_date) qp.set("eventDate", item.preferred_date);
  if (typeof item.guests_total === "number") {
    qp.set("guests", String(item.guests_total));
  }
  return `/admin/events/menus/builder?${qp.toString()}`;
}

function getBookingsHref(item: Inquiry) {
  const qp = new URLSearchParams();
  qp.set("inquiryId", item.id);
  if (item.event_id) qp.set("eventId", item.event_id);
  return `/admin/events/bookings?${qp.toString()}`;
}

function FilterButton({
  active,
  label,
  count,
  onClick,
}: {
  active: boolean;
  label: string;
  count: number;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={[
        "inline-flex items-center gap-2 rounded-2xl border px-3 py-2 text-sm transition",
        active
          ? "border-cyan-500/30 bg-cyan-500/15 text-cyan-100"
          : "border-white/10 bg-white/[0.03] text-slate-300 hover:bg-white/[0.06]",
      ].join(" ")}
    >
      <span>{label}</span>
      <span
        className={[
          "rounded-full px-2 py-0.5 text-[11px]",
          active ? "bg-cyan-400/20 text-cyan-100" : "bg-white/5 text-slate-400",
        ].join(" ")}
      >
        {count}
      </span>
    </button>
  );
}

function ViewToggleButton({
  active,
  label,
  icon,
  onClick,
}: {
  active: boolean;
  label: string;
  icon: JSX.Element;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={[
        "inline-flex items-center gap-2 rounded-2xl border px-4 py-2 text-sm transition",
        active
          ? "border-cyan-500/30 bg-cyan-500/15 text-cyan-100"
          : "border-white/10 bg-white/[0.03] text-slate-300 hover:bg-white/[0.06]",
      ].join(" ")}
    >
      {icon}
      {label}
    </button>
  );
}

function StatusOverviewButton({
  bucket,
  active,
  count,
  onClick,
}: {
  bucket: Exclude<StatusFilter, "all">;
  active: boolean;
  count: number;
  onClick: () => void;
}) {
  const StatusIcon = STATUS_PANEL_ICONS[bucket];

  return (
    <button
      type="button"
      onClick={onClick}
      className={[
        "rounded-3xl border p-4 text-left transition",
        statusPanelCls(bucket),
        active ? "ring-2 ring-cyan-400/25" : "hover:bg-white/[0.05]",
      ].join(" ")}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <div
            className={[
              "inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em]",
              statusPanelAccent(bucket),
            ].join(" ")}
          >
            <StatusIcon className="h-3.5 w-3.5" />
            {statusPanelTitle(bucket)}
          </div>

          <div className="mt-3 text-3xl font-black text-slate-50">{count}</div>
          <p className="mt-2 text-sm text-slate-400">{statusPanelText(bucket)}</p>
        </div>

        <div className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] text-slate-300">
          {active ? "Attivo" : "Apri"}
        </div>
      </div>
    </button>
  );
}

function InquiryCard({ item }: { item: Inquiry }) {
  const communicationPreview = extractCommunicationPreview(item);
  const menuHref = getMenuBuilderHref(item);
  const bookingsHref = getBookingsHref(item);
  const hasBookings = Boolean(item.event_id);

  return (
    <div
      className={[
        "group rounded-2xl border border-white/10 bg-white/[0.03] p-4 transition hover:bg-white/[0.05]",
        cardAccentCls(item.status),
      ].join(" ")}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <div className="text-base font-bold text-slate-50">
              {item.full_name || "Cliente"}
            </div>

            <span
              className={`rounded-full border px-2 py-0.5 text-[11px] ${statusChipCls(
                item.status,
              )}`}
            >
              {statusLabel(item.status)}
            </span>
          </div>

          <div className="mt-3 grid gap-2 sm:grid-cols-3">
            <div className="rounded-2xl border border-cyan-500/15 bg-cyan-500/[0.06] px-3 py-2 text-xs text-slate-200">
              <div className="mb-1 inline-flex items-center gap-1 text-cyan-200/80">
                <Calendar className="h-3 w-3" />
                Data
              </div>
              <div className="font-medium">{formatDateLabel(item.preferred_date)}</div>
            </div>

            <div className="rounded-2xl border border-amber-500/15 bg-amber-500/[0.06] px-3 py-2 text-xs text-slate-200">
              <div className="mb-1 inline-flex items-center gap-1 text-amber-200/80">
                <Clock3 className="h-3 w-3" />
                Orario
              </div>
              <div className="font-medium">{item.preferred_time || "Da definire"}</div>
            </div>

            <div className="rounded-2xl border border-emerald-500/15 bg-emerald-500/[0.06] px-3 py-2 text-xs text-slate-200">
              <div className="mb-1 inline-flex items-center gap-1 text-emerald-200/80">
                <Users2 className="h-3 w-3" />
                Coperti
              </div>
              <div className="font-medium">
                {typeof item.guests_total === "number"
                  ? item.guests_total
                  : "Da definire"}
              </div>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap gap-3 text-xs text-slate-500">
            {item.phone ? (
              <span className="inline-flex items-center gap-1">
                <Phone className="h-3 w-3" />
                {item.phone}
              </span>
            ) : null}

            {item.email ? (
              <span className="inline-flex items-center gap-1">
                <Mail className="h-3 w-3" />
                {item.email}
              </span>
            ) : null}
          </div>

          {communicationPreview ? (
            <div className="mt-3 rounded-2xl border border-violet-500/15 bg-violet-500/[0.06] p-3">
              <div className="flex flex-wrap items-center gap-2 text-[11px] uppercase tracking-[0.14em] text-violet-200/80">
                <MessageSquare className="h-3.5 w-3.5" />
                Ultimo contatto
                <span className="rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 normal-case tracking-normal text-slate-300">
                  {communicationPreview.label}
                </span>
              </div>

              <div className="mt-2 line-clamp-2 text-sm leading-5 text-slate-200">
                {communicationPreview.text}
              </div>

              <div className="mt-2 text-[11px] text-slate-500">
                {formatDateTimeLabel(communicationPreview.at)}
              </div>
            </div>
          ) : item.message ? (
            <div className="mt-3 rounded-2xl border border-white/10 bg-black/10 p-3">
              <div className="mb-2 text-[11px] uppercase tracking-[0.14em] text-slate-500">
                Richiesta cliente
              </div>
              <div className="line-clamp-2 text-sm leading-5 text-slate-300">
                {item.message}
              </div>
            </div>
          ) : (
            <div className="mt-3 rounded-2xl border border-dashed border-white/10 bg-black/10 p-3 text-xs text-slate-500">
              Nessun contatto recente visibile.
            </div>
          )}

          <div className="mt-4 flex flex-wrap gap-2">
            <Link
              href={`/admin/events/manage/${encodeURIComponent(item.id)}`}
              prefetch={false}
              className="inline-flex items-center gap-2 rounded-xl border border-cyan-500/30 bg-cyan-500/10 px-3 py-2 text-xs font-semibold text-cyan-100 hover:bg-cyan-500/20"
            >
              <FileText className="h-4 w-4" />
              Apri scheda
            </Link>

            <Link
              href={menuHref}
              prefetch={false}
              className="inline-flex items-center gap-2 rounded-xl border border-violet-500/30 bg-violet-500/10 px-3 py-2 text-xs font-semibold text-violet-100 hover:bg-violet-500/20"
            >
              <UtensilsCrossed className="h-4 w-4" />
              Menu
            </Link>

            {hasBookings ? (
              <Link
                href={bookingsHref}
                prefetch={false}
                className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-white/[0.08]"
              >
                <ExternalLink className="h-4 w-4" />
                Check-in
              </Link>
            ) : (
              <span className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-xs font-semibold text-slate-500">
                <ExternalLink className="h-4 w-4" />
                Check-in dopo collegamento evento
              </span>
            )}
          </div>
        </div>

        <Link
          href={`/admin/events/manage/${encodeURIComponent(item.id)}`}
          prefetch={false}
          className="inline-flex shrink-0 items-center gap-1 text-xs text-slate-400 transition hover:text-slate-200"
        >
          Apri <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </div>
  );
}

function CalendarCard({ item }: { item: Inquiry }) {
  const communicationPreview = extractCommunicationPreview(item);
  const menuHref = getMenuBuilderHref(item);
  const bookingsHref = getBookingsHref(item);
  const hasBookings = Boolean(item.event_id);

  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <div className="text-base font-bold text-slate-50">
              {item.full_name || "Cliente"}
            </div>
            <span
              className={`rounded-full border px-2 py-0.5 text-[11px] ${statusChipCls(
                item.status,
              )}`}
            >
              {statusLabel(item.status)}
            </span>
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-3 text-sm text-slate-300">
            <span className="inline-flex items-center gap-1">
              <Clock3 className="h-4 w-4 text-slate-400" />
              {item.preferred_time || "Da definire"}
            </span>
            <span className="inline-flex items-center gap-1">
              <Users2 className="h-4 w-4 text-slate-400" />
              {typeof item.guests_total === "number" ? item.guests_total : "—"} coperti
            </span>
          </div>

          {communicationPreview ? (
            <div className="mt-3 line-clamp-2 text-xs text-slate-400">
              Ultimo contatto: {communicationPreview.text}
            </div>
          ) : null}
        </div>

        <Link
          href={`/admin/events/manage/${encodeURIComponent(item.id)}`}
          prefetch={false}
          className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-slate-200"
        >
          Apri <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <Link
          href={`/admin/events/manage/${encodeURIComponent(item.id)}`}
          prefetch={false}
          className="inline-flex items-center gap-2 rounded-xl border border-cyan-500/30 bg-cyan-500/10 px-3 py-2 text-xs font-semibold text-cyan-100 hover:bg-cyan-500/20"
        >
          <FileText className="h-4 w-4" />
          Scheda
        </Link>

        <Link
          href={menuHref}
          prefetch={false}
          className="inline-flex items-center gap-2 rounded-xl border border-violet-500/30 bg-violet-500/10 px-3 py-2 text-xs font-semibold text-violet-100 hover:bg-violet-500/20"
        >
          <UtensilsCrossed className="h-4 w-4" />
          Menu
        </Link>

        {hasBookings ? (
          <Link
            href={bookingsHref}
            prefetch={false}
            className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-white/[0.08]"
          >
            <ExternalLink className="h-4 w-4" />
            Check-in
          </Link>
        ) : (
          <span className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-xs font-semibold text-slate-500">
            <ExternalLink className="h-4 w-4" />
            Check-in dopo collegamento evento
          </span>
        )}
      </div>
    </div>
  );
}

function DateSection({
  dateKey,
  list,
}: {
  dateKey: string;
  list: Inquiry[];
}) {
  if (!list.length) return null;

  return (
    <section className="mt-5">
      <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-200">
        <ChevronRight className="h-4 w-4 text-slate-500" />
        <span>{formatDateLabel(dateKey)}</span>
        <span className="rounded-full bg-white/5 px-2 py-0.5 text-[11px] font-normal text-slate-400">
          {list.length}
        </span>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        {list.map((item) => (
          <InquiryCard key={item.id} item={item} />
        ))}
      </div>
    </section>
  );
}

function CalendarDateSection({
  dateKey,
  list,
}: {
  dateKey: string;
  list: Inquiry[];
}) {
  if (!list.length) return null;

  return (
    <section className="mt-6 rounded-3xl border border-white/10 bg-white/[0.03] p-4">
      <div className="mb-4 flex items-center gap-2 text-sm font-semibold text-slate-200">
        <Calendar className="h-4 w-4 text-slate-400" />
        <span>{formatDateLabel(dateKey)}</span>
        <span className="rounded-full bg-white/5 px-2 py-0.5 text-[11px] font-normal text-slate-400">
          {list.length}
        </span>
      </div>

      <div className="grid gap-3 xl:grid-cols-2">
        {list.map((item) => (
          <CalendarCard key={item.id} item={item} />
        ))}
      </div>
    </section>
  );
}

function groupRowsByDate(rows: Inquiry[]) {
  const map = new Map<string, Inquiry[]>();

  for (const row of rows) {
    const key = String(row.preferred_date || "9999-12-31").trim() || "9999-12-31";
    const current = map.get(key) || [];
    current.push(row);
    map.set(key, current);
  }

  const keys = Array.from(map.keys()).sort(compareDateGroups);

  return keys.map((dateKey) => {
    const list = [...(map.get(dateKey) || [])].sort((a, b) => {
      const byTime = sortTime(a.preferred_time, b.preferred_time);
      if (byTime !== 0) return byTime;

      const ta = a.updated_at ? new Date(a.updated_at).getTime() : 0;
      const tb = b.updated_at ? new Date(b.updated_at).getTime() : 0;
      return tb - ta;
    });

    return { dateKey, list };
  });
}

function StatusSection({
  bucket,
  rows,
}: {
  bucket: Exclude<StatusFilter, "all">;
  rows: Inquiry[];
}) {
  if (!rows.length) return null;

  const StatusIcon = STATUS_PANEL_ICONS[bucket];
  const grouped = groupRowsByDate(rows);

  return (
    <section className="mt-6 rounded-3xl border border-white/10 bg-white/[0.03] p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div
            className={[
              "inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em]",
              statusPanelAccent(bucket),
            ].join(" ")}
          >
            <StatusIcon className="h-3.5 w-3.5" />
            {statusPanelTitle(bucket)}
          </div>
          <p className="mt-2 text-sm text-slate-400">{statusPanelText(bucket)}</p>
        </div>

        <div className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-xs text-slate-300">
          {rows.length} schede
        </div>
      </div>

      <div className="mt-1">
        {grouped.map((group) => (
          <DateSection
            key={`${bucket}-${group.dateKey}`}
            dateKey={group.dateKey}
            list={group.list}
          />
        ))}
      </div>
    </section>
  );
}

export default function EventsManagePage() {
  const searchParams = useSearchParams();
  const createMode = searchParams.get("create") === "1";
  const requestedView = searchParams.get("view");

  const [rows, setRows] = useState<Inquiry[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [timeFilter, setTimeFilter] = useState<TimeFilter>("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [search, setSearch] = useState("");
  const [viewMode, setViewMode] = useState<ViewMode>(
    requestedView === "calendar" ? "calendar" : "list",
  );

  const restaurantId = useRestaurantStore(
    (state: any) =>
      state.restaurantId ??
      state.restaurant_id ??
      state.currentRestaurantId ??
      state.restaurant?.id,
  ) as string | null | undefined;

  useEffect(() => {
    setViewMode(requestedView === "calendar" ? "calendar" : "list");
  }, [requestedView]);

  useEffect(() => {
    if (!createMode) return;
    setStatusFilter("followup");
    setTimeFilter("future");
  }, [createMode]);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      if (!restaurantId) {
        if (!cancelled) {
          setRows([]);
          setLoadError("Seleziona prima un ristorante.");
          setLoading(false);
        }
        return;
      }

      setLoading(true);
      setLoadError("");

      try {
        const qs = new URLSearchParams({
          restaurantId,
        });

        const res = await fetch(`/api/events/manage?${qs.toString()}`, {
          method: "GET",
          cache: "no-store",
          headers: {
            "x-restaurant-id": restaurantId,
          },
        });

        const payload = (await res.json().catch(() => null)) as {
          ok?: boolean;
          reason?: string;
          rows?: unknown[];
        } | null;

        if (!res.ok || !payload?.ok) {
          if (!cancelled) {
            setRows([]);
            setLoadError(
              payload?.reason || "Caricamento schede evento non riuscito.",
            );
            setLoading(false);
          }
          return;
        }

        const normalizedRows = safeArray(payload.rows)
          .map((item) => normalizeInquiryRow(item))
          .filter((item): item is Inquiry => item !== null);

        if (!cancelled) {
          setRows(normalizedRows);
          setLoading(false);
        }
      } catch {
        if (!cancelled) {
          setRows([]);
          setLoadError("Caricamento schede evento non riuscito.");
          setLoading(false);
        }
      }
    }

    void load();

    return () => {
      cancelled = true;
    };
  }, [restaurantId]);

  const counts = useMemo(() => {
    let today = 0;
    let future = 0;
    let past = 0;
    let followup = 0;
    let confirmed = 0;
    let archived = 0;

    for (const r of rows) {
      const kind = groupDateKind(r.preferred_date);
      if (kind === "today") today += 1;
      else if (kind === "future") future += 1;
      else past += 1;

      const bucket = getStatusBucket(r.status);
      if (bucket === "followup") followup += 1;
      else if (bucket === "confirmed") confirmed += 1;
      else archived += 1;
    }

    return {
      all: rows.length,
      today,
      future,
      past,
      followup,
      confirmed,
      archived,
    };
  }, [rows]);

  const filteredRows = useMemo(() => {
    let base =
      timeFilter === "all"
        ? rows
        : rows.filter((r) => groupDateKind(r.preferred_date) === timeFilter);

    if (statusFilter !== "all") {
      base = base.filter((r) => getStatusBucket(r.status) === statusFilter);
    }

    const query = normalizeSearchText(search);
    if (!query) return base;

    return base.filter((r) => getSearchIndex(r).includes(query));
  }, [rows, timeFilter, statusFilter, search]);

  const groupedByDate = useMemo(() => {
    return groupRowsByDate(filteredRows);
  }, [filteredRows]);

  const groupedByStatus = useMemo(() => {
    return {
      followup: filteredRows.filter(
        (row) => getStatusBucket(row.status) === "followup",
      ),
      confirmed: filteredRows.filter(
        (row) => getStatusBucket(row.status) === "confirmed",
      ),
      archived: filteredRows.filter(
        (row) => getStatusBucket(row.status) === "archived",
      ),
    };
  }, [filteredRows]);

  const totalGuests = useMemo(() => {
    return filteredRows.reduce((sum, row) => sum + (row.guests_total || 0), 0);
  }, [filteredRows]);

  const withCommunication = useMemo(() => {
    return filteredRows.filter((row) => !!extractCommunicationPreview(row)).length;
  }, [filteredRows]);

  const archivedVisible = useMemo(() => {
    return filteredRows.filter((row) => getStatusBucket(row.status) === "archived").length;
  }, [filteredRows]);

  return (
    <div className="mx-auto max-w-6xl">
      <header className="mb-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-cyan-500/20 bg-gradient-to-br from-cyan-500/15 to-emerald-500/10 shadow-[0_10px_30px_rgba(8,145,178,0.12)]">
              {viewMode === "calendar" ? (
                <CalendarRange className="h-5 w-5 text-cyan-100" />
              ) : (
                <LayoutList className="h-5 w-5 text-cyan-100" />
              )}
            </div>

            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-cyan-500/20 bg-cyan-500/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-cyan-200">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Schede evento
              </div>

              <h1 className="mt-3 text-2xl font-black text-slate-50">
                Agenda eventi
              </h1>

              <p className="mt-1 text-sm text-slate-400">
                Elenco, calendario e accessi rapidi a tutte le funzioni utili.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Link
              href="/admin/events/inquiries?create=1"
              prefetch={false}
              className="inline-flex items-center gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-sm text-emerald-100 transition hover:bg-emerald-500/15"
            >
              <Plus className="h-4 w-4" />
              Nuovo preventivo
            </Link>

            <ViewToggleButton
              active={viewMode === "list"}
              label="Vista lista"
              icon={<LayoutList className="h-4 w-4" />}
              onClick={() => setViewMode("list")}
            />

            <ViewToggleButton
              active={viewMode === "calendar"}
              label="Vista calendario"
              icon={<CalendarRange className="h-4 w-4" />}
              onClick={() => setViewMode("calendar")}
            />
          </div>
        </div>
      </header>

      {createMode ? (
        <section className="mb-6 rounded-3xl border border-cyan-500/20 bg-gradient-to-br from-cyan-500/[0.08] via-white/[0.03] to-white/[0.02] p-4">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div>
              <div className="text-xs uppercase tracking-[0.18em] text-cyan-200">
                Avvio scheda evento
              </div>
              <p className="mt-1 text-sm text-slate-300">
                La scheda operativa nasce da una richiesta cliente. Qui puoi aprire
                una scheda già in gestione oppure tornare alle richieste per iniziare dal contatto corretto.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <Link
                href="/admin/events/inquiries"
                prefetch={false}
                className="inline-flex items-center gap-2 rounded-2xl border border-cyan-500/30 bg-cyan-500/10 px-4 py-2 text-sm text-cyan-100 transition hover:bg-cyan-500/15"
              >
                <ArrowRight className="h-4 w-4" />
                Vai alle richieste
              </Link>

              <button
                type="button"
                onClick={() => {
                  setStatusFilter("followup");
                  setTimeFilter("future");
                  setSearch("");
                }}
                className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-2 text-sm text-slate-200 transition hover:bg-white/[0.06]"
              >
                <Clock3 className="h-4 w-4" />
                Mostra da seguire
              </button>
            </div>
          </div>
        </section>
      ) : null}

      <section className="grid gap-4 md:grid-cols-4">
        <div className="rounded-3xl border border-cyan-500/15 bg-gradient-to-br from-cyan-500/[0.06] via-white/[0.03] to-white/[0.02] p-5">
          <div className="mb-3 text-xs uppercase tracking-[0.18em] text-cyan-200">
            Schede visibili
          </div>
          <div className="text-3xl font-black text-slate-50">{filteredRows.length}</div>
          <p className="mt-2 text-sm text-slate-400">Schede presenti nel filtro attuale.</p>
        </div>

        <div className="rounded-3xl border border-emerald-500/15 bg-gradient-to-br from-emerald-500/[0.06] via-white/[0.03] to-white/[0.02] p-5">
          <div className="mb-3 text-xs uppercase tracking-[0.18em] text-emerald-200">
            Coperti previsti
          </div>
          <div className="text-3xl font-black text-slate-50">{totalGuests}</div>
          <p className="mt-2 text-sm text-slate-400">
            Totale coperti delle schede visibili.
          </p>
        </div>

        <div className="rounded-3xl border border-fuchsia-500/15 bg-gradient-to-br from-fuchsia-500/[0.06] via-white/[0.03] to-white/[0.02] p-5">
          <div className="mb-3 text-xs uppercase tracking-[0.18em] text-fuchsia-200">
            Contatto recente
          </div>
          <div className="text-3xl font-black text-slate-50">{withCommunication}</div>
          <p className="mt-2 text-sm text-slate-400">
            Schede con un contatto leggibile.
          </p>
        </div>

        <div className="rounded-3xl border border-amber-500/15 bg-gradient-to-br from-amber-500/[0.06] via-white/[0.03] to-white/[0.02] p-5">
          <div className="mb-3 text-xs uppercase tracking-[0.18em] text-amber-200">
            Archivio visibile
          </div>
          <div className="text-3xl font-black text-slate-50">{archivedVisible}</div>
          <p className="mt-2 text-sm text-slate-400">
            Schede chiuse o annullate nei filtri attuali.
          </p>
        </div>
      </section>

      <section className="mt-6 rounded-3xl border border-white/10 bg-white/[0.03] p-4">
        <div className="grid gap-4 lg:grid-cols-[1.2fr_auto]">
          <label className="flex flex-col gap-2">
            <span className="text-xs uppercase tracking-[0.18em] text-slate-500">
              Cerca cliente, contatto, data, nota o stato
            </span>
            <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-black/10 px-4 py-3">
              <Search className="h-4 w-4 text-slate-500" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Es. Rossi, compleanno, confermato, chiamata…"
                className="w-full bg-transparent text-sm text-slate-100 outline-none placeholder:text-slate-500"
              />
            </div>
          </label>

          <div className="flex flex-col gap-2">
            <div className="text-xs uppercase tracking-[0.18em] text-slate-500">
              Periodo
            </div>
            <div className="flex flex-wrap gap-2">
              <FilterButton
                active={timeFilter === "all"}
                label="Tutte"
                count={counts.all}
                onClick={() => setTimeFilter("all")}
              />
              <FilterButton
                active={timeFilter === "today"}
                label="Oggi"
                count={counts.today}
                onClick={() => setTimeFilter("today")}
              />
              <FilterButton
                active={timeFilter === "future"}
                label="In arrivo"
                count={counts.future}
                onClick={() => setTimeFilter("future")}
              />
              <FilterButton
                active={timeFilter === "past"}
                label="Passate"
                count={counts.past}
                onClick={() => setTimeFilter("past")}
              />
            </div>
          </div>
        </div>

        <div className="mt-4 border-t border-white/10 pt-4">
          <div className="mb-2 text-xs uppercase tracking-[0.18em] text-slate-500">
            Stato scheda
          </div>
          <div className="flex flex-wrap gap-2">
            <FilterButton
              active={statusFilter === "all"}
              label="Tutte"
              count={counts.all}
              onClick={() => setStatusFilter("all")}
            />
            <FilterButton
              active={statusFilter === "followup"}
              label="Da seguire"
              count={counts.followup}
              onClick={() => setStatusFilter("followup")}
            />
            <FilterButton
              active={statusFilter === "confirmed"}
              label="Confermate"
              count={counts.confirmed}
              onClick={() => setStatusFilter("confirmed")}
            />
            <FilterButton
              active={statusFilter === "archived"}
              label="Archivio"
              count={counts.archived}
              onClick={() => setStatusFilter("archived")}
            />
          </div>
        </div>
      </section>

      {!loading && !loadError && statusFilter === "all" && viewMode === "list" ? (
        <section className="mt-6 grid gap-4 md:grid-cols-3">
          <StatusOverviewButton
            bucket="followup"
            active={false}
            count={groupedByStatus.followup.length}
            onClick={() => setStatusFilter("followup")}
          />
          <StatusOverviewButton
            bucket="confirmed"
            active={false}
            count={groupedByStatus.confirmed.length}
            onClick={() => setStatusFilter("confirmed")}
          />
          <StatusOverviewButton
            bucket="archived"
            active={false}
            count={groupedByStatus.archived.length}
            onClick={() => setStatusFilter("archived")}
          />
        </section>
      ) : null}

      {loading ? (
        <div className="mt-6 rounded-3xl border border-white/10 bg-white/[0.03] p-6 text-sm text-slate-400">
          Caricamento schede evento…
        </div>
      ) : loadError ? (
        <div className="mt-6 rounded-3xl border border-rose-500/20 bg-rose-500/10 p-6 text-sm text-rose-100">
          <div className="inline-flex items-center gap-2">
            <AlertTriangle className="h-4 w-4" />
            {loadError}
          </div>
        </div>
      ) : filteredRows.length ? (
        viewMode === "calendar" ? (
          <div className="mt-2">
            {groupedByDate.map((group) => (
              <CalendarDateSection
                key={`calendar-${group.dateKey}`}
                dateKey={group.dateKey}
                list={group.list}
              />
            ))}
          </div>
        ) : statusFilter === "all" ? (
          <div className="mt-2">
            <StatusSection bucket="followup" rows={groupedByStatus.followup} />
            <StatusSection bucket="confirmed" rows={groupedByStatus.confirmed} />
            <StatusSection bucket="archived" rows={groupedByStatus.archived} />
          </div>
        ) : (
          <div className="mt-2">
            {groupedByDate.map((group) => (
              <DateSection
                key={group.dateKey}
                dateKey={group.dateKey}
                list={group.list}
              />
            ))}
          </div>
        )
      ) : (
        <div className="mt-6 rounded-3xl border border-white/10 bg-white/[0.03] p-6 text-sm text-slate-400">
          Nessuna scheda trovata con i filtri attuali.
        </div>
      )}

      <section className="mt-6 rounded-3xl border border-dashed border-fuchsia-500/20 bg-gradient-to-br from-fuchsia-500/[0.05] to-white/[0.02] p-5">
        <div className="mb-2 flex items-center gap-2 text-xs uppercase tracking-[0.18em] text-fuchsia-200">
          <Archive className="h-3.5 w-3.5" />
          Consiglio rapido
        </div>

        <p className="text-sm text-slate-300">
          Usa la vista lista per lavorare gli stati e la vista calendario per vedere al volo i prossimi eventi.
        </p>
      </section>
    </div>
  );
}