// app/admin/events/manage/page.tsx
"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  Archive,
  ArrowRight,
  Calendar,
  CalendarRange,
  CheckCircle2,
  Clock3,
  ExternalLink,
  FileText,
  LayoutList,
  Mail,
  MessageCircle,
  MessageSquare,
  Phone,
  Plus,
  Search,
  Sparkles,
  Users2,
  UtensilsCrossed,
  UserRound,
  PanelTop,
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
type ViewMode = "board" | "calendar";
type WorkLane = "new" | "working" | "confirmed" | "archived";

type CommunicationPreview = {
  label: string;
  text: string;
  at: string | null;
};

type BoardColumnDef = {
  lane: Exclude<WorkLane, "archived">;
  title: string;
  subtitle: string;
  emptyText: string;
  icon: ReactNode;
  shellClass: string;
  badgeClass: string;
  stripeClass: string;
};

function cx(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(" ");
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

function normalizeSearchText(value: unknown): string {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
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
  const metaItems = getMetaCommunicationCandidates(item.meta);
  const candidates: CommunicationPreview[] = [];

  if (initialMessage) {
    candidates.push({
      label: "Richiesta cliente",
      text: initialMessage,
      at: safeString(item.created_at) || null,
    });
  }

  for (const metaItem of metaItems) {
    const record = safeRecord(metaItem);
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

  return candidates[0];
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
    "area",
    "area_name",
    "areaName",
    "preferred_area",
    "preferredArea",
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
          const title = pickTitle(rec);
          const body = pickBody(rec);
          if (title) parts.push(title);
          if (body) parts.push(body);
        }
      }
      continue;
    }

    const rec = safeRecord(value);
    if (rec) {
      const title = pickTitle(rec);
      const body = pickBody(rec);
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
      getAreaLabel(item),
      ...getMetaSearchParts(item.meta),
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

function getWorkLane(status: string | null): WorkLane {
  const s = String(status || "").trim().toLowerCase();

  if (s === "contacted") return "working";
  if (s === "confirmed") return "confirmed";
  if (s === "closed" || s === "cancelled" || s === "canceled") return "archived";
  return "new";
}

function statusChipCls(status: string | null) {
  const lane = getWorkLane(status);

  if (lane === "confirmed") {
    return "border-emerald-400/30 bg-emerald-500/15 text-emerald-100";
  }
  if (lane === "working") {
    return "border-sky-400/30 bg-sky-500/15 text-sky-100";
  }
  if (lane === "archived") {
    return "border-slate-400/20 bg-slate-500/12 text-slate-300";
  }

  return "border-amber-400/30 bg-amber-500/15 text-amber-100";
}

function statusDotCls(status: string | null) {
  const lane = getWorkLane(status);

  if (lane === "confirmed") return "bg-emerald-300";
  if (lane === "working") return "bg-sky-300";
  if (lane === "archived") return "bg-slate-400";
  return "bg-amber-300";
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
    return `Oggi, ${d.toLocaleDateString("it-IT", {
      day: "2-digit",
      month: "long",
    })}`;
  }

  if (key === tomorrowKey) {
    return `Domani, ${d.toLocaleDateString("it-IT", {
      day: "2-digit",
      month: "long",
    })}`;
  }

  return d.toLocaleDateString("it-IT", {
    weekday: "short",
    day: "2-digit",
    month: "long",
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

function formatTimeLabel(time: string | null) {
  const s = String(time || "").trim();
  if (!s) return "Ora da definire";

  const match = s.match(/^(\d{1,2}):(\d{2})/);
  if (!match) return s;

  return `${String(match[1]).padStart(2, "0")}:${match[2]}`;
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
  if (kindA === "past") return b.localeCompare(a);

  return a.localeCompare(b);
}

function getAreaLabel(item: Inquiry) {
  const meta = item.meta;
  if (!meta) return "";

  return (
    safeString(meta.area_name) ||
    safeString(meta.areaName) ||
    safeString(meta.area) ||
    safeString(meta.preferred_area) ||
    safeString(meta.preferredArea) ||
    ""
  );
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

function getInitials(name: string | null) {
  const raw = String(name || "").trim();
  if (!raw) return "CL";

  const parts = raw.split(/\s+/).filter(Boolean);
  if (!parts.length) return "CL";

  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }

  return `${parts[0][0] || ""}${parts[1][0] || ""}`.toUpperCase();
}

function digitsOnly(value: string) {
  return String(value || "").replace(/[^\d]/g, "");
}

function normalizePhoneForLink(phone: string | null) {
  const raw = String(phone || "").trim();
  if (!raw) return "";

  const digits = digitsOnly(raw);
  if (!digits) return "";

  if (raw.startsWith("+")) return `+${digits}`;
  if (digits.startsWith("39")) return `+${digits}`;

  return `+39${digits}`;
}

function getPhoneHref(phone: string | null) {
  const normalized = normalizePhoneForLink(phone);
  return normalized ? `tel:${normalized}` : "";
}

function getWhatsAppHref(phone: string | null, item: Inquiry) {
  const normalized = normalizePhoneForLink(phone);
  if (!normalized) return "";

  const text = [
    `Ciao ${item.full_name || ""}`.trim(),
    "ti contatto per la richiesta evento.",
    item.preferred_date ? `Data: ${formatDateLabel(item.preferred_date)}` : "",
    item.preferred_time ? `Ora: ${formatTimeLabel(item.preferred_time)}` : "",
    typeof item.guests_total === "number" ? `Persone: ${item.guests_total}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  return `https://wa.me/${normalized.replace("+", "")}?text=${encodeURIComponent(
    text,
  )}`;
}

function getEmailHref(email: string | null, item: Inquiry) {
  const cleanEmail = String(email || "").trim();
  if (!cleanEmail) return "";

  const subject = "Richiesta evento";
  const body = [
    `Ciao ${item.full_name || ""}`.trim(),
    "",
    "ti contatto per la richiesta evento.",
    item.preferred_date ? `Data: ${formatDateLabel(item.preferred_date)}` : "",
    item.preferred_time ? `Ora: ${formatTimeLabel(item.preferred_time)}` : "",
    typeof item.guests_total === "number" ? `Persone: ${item.guests_total}` : "",
  ]
    .filter((line) => line !== "")
    .join("\n");

  return `mailto:${cleanEmail}?subject=${encodeURIComponent(
    subject,
  )}&body=${encodeURIComponent(body)}`;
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
      className={cx(
        "inline-flex items-center gap-2 rounded-full border px-3 py-2 text-xs font-semibold transition",
        active
          ? "border-cyan-400/35 bg-cyan-500/15 text-cyan-50 shadow-[0_0_24px_rgba(34,211,238,0.08)]"
          : "border-white/10 bg-white/[0.035] text-slate-300 hover:bg-white/[0.07]",
      )}
    >
      <span>{label}</span>
      <span
        className={cx(
          "rounded-full px-2 py-0.5 text-[11px]",
          active ? "bg-cyan-400/20 text-cyan-50" : "bg-black/20 text-slate-400",
        )}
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
  icon: ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cx(
        "inline-flex items-center gap-2 rounded-2xl border px-4 py-2 text-sm font-semibold transition",
        active
          ? "border-cyan-400/35 bg-cyan-500/15 text-cyan-50"
          : "border-white/10 bg-white/[0.04] text-slate-300 hover:bg-white/[0.08]",
      )}
    >
      {icon}
      {label}
    </button>
  );
}

function MetricCard({
  label,
  value,
  help,
  tone,
  icon,
}: {
  label: string;
  value: number;
  help: string;
  tone: "cyan" | "amber" | "sky" | "emerald";
  icon: ReactNode;
}) {
  const toneClass =
    tone === "cyan"
      ? "border-cyan-400/20 bg-cyan-500/[0.07] text-cyan-100"
      : tone === "amber"
        ? "border-amber-400/20 bg-amber-500/[0.07] text-amber-100"
        : tone === "sky"
          ? "border-sky-400/20 bg-sky-500/[0.07] text-sky-100"
          : "border-emerald-400/20 bg-emerald-500/[0.07] text-emerald-100";

  return (
    <div className={cx("rounded-[1.6rem] border p-4", toneClass)}>
      <div className="flex items-center justify-between gap-3">
        <div className="text-[11px] font-black uppercase tracking-[0.18em] opacity-85">
          {label}
        </div>
        <div className="rounded-2xl border border-white/10 bg-black/15 p-2">
          {icon}
        </div>
      </div>
      <div className="mt-3 text-3xl font-black text-white">{value}</div>
      <div className="mt-1 text-sm leading-5 text-slate-300">{help}</div>
    </div>
  );
}

function InfoPill({
  icon,
  label,
  value,
  tone,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  tone: "cyan" | "amber" | "emerald" | "slate";
}) {
  const toneClass =
    tone === "cyan"
      ? "border-cyan-400/15 bg-cyan-500/[0.07]"
      : tone === "amber"
        ? "border-amber-400/15 bg-amber-500/[0.07]"
        : tone === "emerald"
          ? "border-emerald-400/15 bg-emerald-500/[0.07]"
          : "border-white/10 bg-white/[0.04]";

  return (
    <div className={cx("rounded-2xl border p-3", toneClass)}>
      <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">
        {icon}
        {label}
      </div>
      <div className="mt-1 text-sm font-bold text-slate-100">{value}</div>
    </div>
  );
}

function SectionBlock({
  title,
  icon,
  children,
}: {
  title: string;
  icon: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-white/10 bg-black/15 p-3">
      <div className="mb-2 flex items-center gap-2 text-[11px] font-black uppercase tracking-[0.15em] text-slate-400">
        {icon}
        {title}
      </div>
      {children}
    </div>
  );
}

function InquiryCard({ item, compact = false }: { item: Inquiry; compact?: boolean }) {
  const communicationPreview = extractCommunicationPreview(item);
  const menuHref = getMenuBuilderHref(item);
  const bookingsHref = getBookingsHref(item);
  const hasBookings = Boolean(item.event_id);
  const areaLabel = getAreaLabel(item);
  const initials = getInitials(item.full_name);
  const phoneHref = getPhoneHref(item.phone);
  const whatsAppHref = getWhatsAppHref(item.phone, item);
  const emailHref = getEmailHref(item.email, item);

  return (
    <article className="group overflow-hidden rounded-[1.75rem] border border-white/10 bg-[#0a1020]/90 shadow-[0_18px_48px_rgba(0,0,0,0.25)] transition hover:border-white/20 hover:bg-[#0d1428] hover:shadow-[0_24px_60px_rgba(0,0,0,0.32)]">
      <div className="border-b border-white/10 bg-gradient-to-r from-white/[0.06] via-white/[0.025] to-transparent px-4 py-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-cyan-300/20 bg-gradient-to-br from-cyan-400/15 to-sky-500/10 text-sm font-black text-cyan-50 shadow-[0_12px_30px_rgba(34,211,238,0.10)]">
              {initials}
              <span
                className={cx(
                  "absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full ring-2 ring-[#0a1020]",
                  statusDotCls(item.status),
                )}
              />
            </div>

            <div className="min-w-0">
              <div className="mb-1 flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.16em] text-slate-500">
                <UserRound className="h-3.5 w-3.5" />
                Cliente
              </div>

              <h3 className="truncate text-base font-black text-slate-50">
                {item.full_name || "Cliente da definire"}
              </h3>

              <div className="mt-1 flex flex-wrap items-center gap-2">
                <span
                  className={cx(
                    "rounded-full border px-2.5 py-1 text-[11px] font-bold",
                    statusChipCls(item.status),
                  )}
                >
                  {statusLabel(item.status)}
                </span>

                {areaLabel ? (
                  <span className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] font-semibold text-slate-300">
                    {areaLabel}
                  </span>
                ) : null}
              </div>
            </div>
          </div>

          <Link
            href={`/admin/events/manage/${encodeURIComponent(item.id)}`}
            prefetch={false}
            className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-xs font-bold text-slate-200 transition hover:bg-white/[0.08]"
          >
            Apri
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>

      <div className="space-y-3 p-4">
        <SectionBlock title="Evento" icon={<PanelTop className="h-3.5 w-3.5" />}>
          <div className="grid grid-cols-3 gap-2">
            <InfoPill
              icon={<Calendar className="h-3 w-3" />}
              label="Data"
              value={formatDateLabel(item.preferred_date)}
              tone="cyan"
            />
            <InfoPill
              icon={<Clock3 className="h-3 w-3" />}
              label="Ora"
              value={formatTimeLabel(item.preferred_time)}
              tone="amber"
            />
            <InfoPill
              icon={<Users2 className="h-3 w-3" />}
              label="Pax"
              value={
                typeof item.guests_total === "number"
                  ? String(item.guests_total)
                  : "Da definire"
              }
              tone="emerald"
            />
          </div>
        </SectionBlock>

        <SectionBlock title="Contatti" icon={<Phone className="h-3.5 w-3.5" />}>
          <div className="grid gap-2">
            {item.phone ? (
              <div className="rounded-2xl border border-emerald-400/15 bg-emerald-500/[0.06] p-3">
                <div className="mb-2 flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.14em] text-emerald-200/80">
                  <Phone className="h-3.5 w-3.5" />
                  Telefono
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href={phoneHref || undefined}
                    className="inline-flex items-center gap-2 rounded-xl border border-emerald-400/25 bg-emerald-500/10 px-3 py-2 text-xs font-bold text-emerald-100 transition hover:bg-emerald-500/18"
                  >
                    <Phone className="h-4 w-4" />
                    {item.phone}
                  </a>

                  {whatsAppHref ? (
                    <a
                      href={whatsAppHref}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-2 rounded-xl border border-green-400/25 bg-green-500/10 px-3 py-2 text-xs font-bold text-green-100 transition hover:bg-green-500/18"
                    >
                      <MessageCircle className="h-4 w-4" />
                      WhatsApp
                    </a>
                  ) : null}
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-white/10 bg-white/[0.025] p-3 text-xs font-medium text-slate-500">
                Telefono non presente
              </div>
            )}

            {item.email && !compact ? (
              <div className="rounded-2xl border border-sky-400/15 bg-sky-500/[0.06] p-3">
                <div className="mb-2 flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.14em] text-sky-200/80">
                  <Mail className="h-3.5 w-3.5" />
                  Email
                </div>

                <a
                  href={emailHref || undefined}
                  className="inline-flex max-w-full items-center gap-2 rounded-xl border border-sky-400/25 bg-sky-500/10 px-3 py-2 text-xs font-bold text-sky-100 transition hover:bg-sky-500/18"
                >
                  <Mail className="h-4 w-4 shrink-0" />
                  <span className="truncate">{item.email}</span>
                </a>
              </div>
            ) : null}
          </div>
        </SectionBlock>

        {communicationPreview ? (
          <SectionBlock
            title="Ultimo contatto"
            icon={<MessageSquare className="h-3.5 w-3.5" />}
          >
            <div className="rounded-2xl border border-violet-400/15 bg-violet-500/[0.06] p-3">
              <div className="flex flex-wrap items-center gap-2 text-[10px] font-black uppercase tracking-[0.14em] text-violet-200/80">
                <span>{communicationPreview.label}</span>
                <span className="rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 normal-case tracking-normal text-slate-300">
                  {formatDateTimeLabel(communicationPreview.at)}
                </span>
              </div>

              <p className="mt-2 line-clamp-3 text-sm leading-5 text-slate-200">
                {communicationPreview.text}
              </p>
            </div>
          </SectionBlock>
        ) : item.message ? (
          <SectionBlock
            title="Richiesta cliente"
            icon={<MessageSquare className="h-3.5 w-3.5" />}
          >
            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-3">
              <p className="line-clamp-3 text-sm leading-5 text-slate-300">
                {item.message}
              </p>
            </div>
          </SectionBlock>
        ) : null}

        <div className="border-t border-white/10 pt-3">
          <div className="grid grid-cols-2 gap-2">
            <Link
              href={`/admin/events/manage/${encodeURIComponent(item.id)}`}
              prefetch={false}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-cyan-400/30 bg-cyan-500/10 px-3 py-2 text-xs font-bold text-cyan-100 transition hover:bg-cyan-500/18"
            >
              <FileText className="h-4 w-4" />
              Scheda
            </Link>

            <Link
              href={menuHref}
              prefetch={false}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-violet-400/30 bg-violet-500/10 px-3 py-2 text-xs font-bold text-violet-100 transition hover:bg-violet-500/18"
            >
              <UtensilsCrossed className="h-4 w-4" />
              Menu
            </Link>

            {hasBookings ? (
              <Link
                href={bookingsHref}
                prefetch={false}
                className="col-span-2 inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-400/25 bg-emerald-500/10 px-3 py-2 text-xs font-bold text-emerald-100 transition hover:bg-emerald-500/18"
              >
                <ExternalLink className="h-4 w-4" />
                Check-in
              </Link>
            ) : (
              <span className="col-span-2 inline-flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-xs font-bold text-slate-500">
                <ExternalLink className="h-4 w-4" />
                Check-in dopo conferma
              </span>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}

function BoardColumn({
  column,
  rows,
}: {
  column: BoardColumnDef;
  rows: Inquiry[];
}) {
  return (
    <section className={cx("overflow-hidden rounded-[1.8rem] border", column.shellClass)}>
      <div className={cx("h-1.5 w-full", column.stripeClass)} />

      <div className="p-4">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <div className="rounded-2xl border border-white/10 bg-black/15 p-2">
                {column.icon}
              </div>
              <div>
                <h2 className="text-sm font-black uppercase tracking-[0.16em] text-white">
                  {column.title}
                </h2>
                <p className="mt-0.5 text-xs leading-5 text-slate-400">
                  {column.subtitle}
                </p>
              </div>
            </div>
          </div>

          <div className={cx("rounded-full border px-3 py-1 text-sm font-black", column.badgeClass)}>
            {rows.length}
          </div>
        </div>

        <div className="grid gap-3">
          {rows.length ? (
            rows.map((item) => <InquiryCard key={item.id} item={item} compact />)
          ) : (
            <div className="rounded-3xl border border-dashed border-white/10 bg-black/15 p-5 text-sm leading-6 text-slate-400">
              {column.emptyText}
            </div>
          )}
        </div>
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
    <section className="mt-5 rounded-[1.8rem] border border-white/10 bg-white/[0.035] p-4">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className="rounded-2xl border border-cyan-400/20 bg-cyan-500/10 p-2 text-cyan-100">
            <Calendar className="h-4 w-4" />
          </div>
          <div>
            <div className="text-base font-black text-slate-50">
              {formatDateLabel(dateKey)}
            </div>
            <div className="text-xs text-slate-500">
              {list.length} {list.length === 1 ? "evento" : "eventi"}
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        {list.map((item) => (
          <InquiryCard key={item.id} item={item} />
        ))}
      </div>
    </section>
  );
}

const BOARD_COLUMNS: BoardColumnDef[] = [
  {
    lane: "new",
    title: "Da richiamare",
    subtitle: "Richieste appena arrivate.",
    emptyText: "Nessuna richiesta nuova.",
    icon: <Clock3 className="h-4 w-4 text-amber-100" />,
    shellClass:
      "border-amber-400/18 bg-gradient-to-b from-amber-500/[0.07] to-white/[0.02]",
    badgeClass: "border-amber-400/25 bg-amber-500/12 text-amber-100",
    stripeClass: "bg-gradient-to-r from-amber-300 to-amber-500",
  },
  {
    lane: "working",
    title: "In lavorazione",
    subtitle: "Contatto avviato, da chiudere.",
    emptyText: "Nessuna richiesta in lavorazione.",
    icon: <MessageSquare className="h-4 w-4 text-sky-100" />,
    shellClass:
      "border-sky-400/18 bg-gradient-to-b from-sky-500/[0.07] to-white/[0.02]",
    badgeClass: "border-sky-400/25 bg-sky-500/12 text-sky-100",
    stripeClass: "bg-gradient-to-r from-sky-300 to-sky-500",
  },
  {
    lane: "confirmed",
    title: "Confermate",
    subtitle: "Pronte per menu, sala e servizio.",
    emptyText: "Nessun evento confermato nei filtri attuali.",
    icon: <CheckCircle2 className="h-4 w-4 text-emerald-100" />,
    shellClass:
      "border-emerald-400/18 bg-gradient-to-b from-emerald-500/[0.07] to-white/[0.02]",
    badgeClass: "border-emerald-400/25 bg-emerald-500/12 text-emerald-100",
    stripeClass: "bg-gradient-to-r from-emerald-300 to-emerald-500",
  },
];

export default function EventsManagePage() {
  const searchParams = useSearchParams();
  const createMode = searchParams.get("create") === "1";
  const requestedView = searchParams.get("view");

  const restaurantId = useRestaurantStore(
    (state: any) =>
      state.restaurantId ??
      state.restaurant_id ??
      state.currentRestaurantId ??
      state.restaurant?.id,
  ) as string | null | undefined;

  const [rows, setRows] = useState<Inquiry[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [timeFilter, setTimeFilter] = useState<TimeFilter>("all");
  const [search, setSearch] = useState("");
  const [viewMode, setViewMode] = useState<ViewMode>(
    requestedView === "calendar" ? "calendar" : "board",
  );

  useEffect(() => {
    setViewMode(requestedView === "calendar" ? "calendar" : "board");
  }, [requestedView]);

  useEffect(() => {
    if (!createMode) return;
    setTimeFilter("future");
    setViewMode("board");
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
        const qs = new URLSearchParams({ restaurantId });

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

  const filteredRows = useMemo(() => {
    let base =
      timeFilter === "all"
        ? rows
        : rows.filter((row) => groupDateKind(row.preferred_date) === timeFilter);

    const query = normalizeSearchText(search);
    if (query) {
      base = base.filter((row) => getSearchIndex(row).includes(query));
    }

    return [...base].sort((a, b) => {
      const dateA = String(a.preferred_date || "9999-12-31");
      const dateB = String(b.preferred_date || "9999-12-31");
      const byDate = compareDateGroups(dateA, dateB);
      if (byDate !== 0) return byDate;

      const byTime = sortTime(a.preferred_time, b.preferred_time);
      if (byTime !== 0) return byTime;

      const ta = a.updated_at ? new Date(a.updated_at).getTime() : 0;
      const tb = b.updated_at ? new Date(b.updated_at).getTime() : 0;
      return tb - ta;
    });
  }, [rows, timeFilter, search]);

  const counts = useMemo(() => {
    let today = 0;
    let future = 0;
    let past = 0;
    let newCount = 0;
    let working = 0;
    let confirmed = 0;
    let archived = 0;
    let guests = 0;

    for (const row of rows) {
      const kind = groupDateKind(row.preferred_date);
      if (kind === "today") today += 1;
      else if (kind === "future") future += 1;
      else past += 1;

      const lane = getWorkLane(row.status);
      if (lane === "new") newCount += 1;
      else if (lane === "working") working += 1;
      else if (lane === "confirmed") confirmed += 1;
      else archived += 1;

      guests += row.guests_total || 0;
    }

    return {
      all: rows.length,
      today,
      future,
      past,
      new: newCount,
      working,
      confirmed,
      archived,
      guests,
    };
  }, [rows]);

  const visibleCounts = useMemo(() => {
    let guests = 0;
    let today = 0;
    let confirmed = 0;

    for (const row of filteredRows) {
      guests += row.guests_total || 0;
      if (groupDateKind(row.preferred_date) === "today") today += 1;
      if (getWorkLane(row.status) === "confirmed") confirmed += 1;
    }

    return {
      total: filteredRows.length,
      guests,
      today,
      confirmed,
    };
  }, [filteredRows]);

  const rowsByLane = useMemo(() => {
    return {
      new: filteredRows.filter((row) => getWorkLane(row.status) === "new"),
      working: filteredRows.filter((row) => getWorkLane(row.status) === "working"),
      confirmed: filteredRows.filter(
        (row) => getWorkLane(row.status) === "confirmed",
      ),
      archived: filteredRows.filter((row) => getWorkLane(row.status) === "archived"),
    };
  }, [filteredRows]);

  const groupedByDate = useMemo(() => groupRowsByDate(filteredRows), [filteredRows]);

  const boardHasVisibleRows =
    rowsByLane.new.length > 0 ||
    rowsByLane.working.length > 0 ||
    rowsByLane.confirmed.length > 0;

  return (
    <div className="mx-auto max-w-7xl">
      <header className="mb-6 overflow-hidden rounded-[2rem] border border-white/10 bg-[radial-gradient(circle_at_top_left,rgba(34,211,238,0.16),transparent_28%),linear-gradient(135deg,rgba(15,23,42,0.96),rgba(2,6,23,0.92))] p-5 shadow-[0_24px_80px_rgba(0,0,0,0.24)]">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-cyan-400/25 bg-cyan-500/12 text-cyan-100 shadow-[0_12px_30px_rgba(34,211,238,0.12)]">
              {viewMode === "calendar" ? (
                <CalendarRange className="h-5 w-5" />
              ) : (
                <LayoutList className="h-5 w-5" />
              )}
            </div>

            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-cyan-400/20 bg-cyan-500/10 px-3 py-1 text-[11px] font-black uppercase tracking-[0.18em] text-cyan-100">
                <Sparkles className="h-3.5 w-3.5" />
                Eventi
              </div>

              <h1 className="mt-3 text-3xl font-black tracking-tight text-white">
                Agenda eventi
              </h1>

              <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-300">
                Richieste, lavorazione e conferme in un’unica bacheca chiara.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Link
              href="/admin/events/inquiries?create=1"
              prefetch={false}
              className="inline-flex items-center gap-2 rounded-2xl border border-emerald-400/30 bg-emerald-500/12 px-4 py-2 text-sm font-bold text-emerald-100 transition hover:bg-emerald-500/18"
            >
              <Plus className="h-4 w-4" />
              Nuovo preventivo
            </Link>

            <ViewToggleButton
              active={viewMode === "board"}
              label="Bacheca"
              icon={<LayoutList className="h-4 w-4" />}
              onClick={() => setViewMode("board")}
            />

            <ViewToggleButton
              active={viewMode === "calendar"}
              label="Calendario"
              icon={<CalendarRange className="h-4 w-4" />}
              onClick={() => setViewMode("calendar")}
            />
          </div>
        </div>

        {createMode ? (
          <div className="mt-5 rounded-3xl border border-cyan-400/20 bg-cyan-500/[0.07] p-4">
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div>
                <div className="text-[11px] font-black uppercase tracking-[0.18em] text-cyan-100">
                  Nuova scheda
                </div>
                <p className="mt-1 text-sm leading-6 text-slate-300">
                  Parti dalla richiesta cliente e porta il contatto in lavorazione.
                </p>
              </div>

              <Link
                href="/admin/events/inquiries"
                prefetch={false}
                className="inline-flex items-center justify-center gap-2 rounded-2xl border border-cyan-400/30 bg-cyan-500/12 px-4 py-2 text-sm font-bold text-cyan-100 transition hover:bg-cyan-500/18"
              >
                Vai alle richieste
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        ) : null}
      </header>

      <section className="grid gap-4 md:grid-cols-4">
        <MetricCard
          label="Visibili"
          value={visibleCounts.total}
          help="Schede nei filtri attuali."
          tone="cyan"
          icon={<FileText className="h-4 w-4" />}
        />
        <MetricCard
          label="Da fare"
          value={counts.new + counts.working}
          help="Richieste da richiamare o chiudere."
          tone="amber"
          icon={<Clock3 className="h-4 w-4" />}
        />
        <MetricCard
          label="Confermate"
          value={visibleCounts.confirmed}
          help="Pronte per menu, sala e servizio."
          tone="emerald"
          icon={<CheckCircle2 className="h-4 w-4" />}
        />
        <MetricCard
          label="Pax"
          value={visibleCounts.guests}
          help="Coperti delle schede visibili."
          tone="sky"
          icon={<Users2 className="h-4 w-4" />}
        />
      </section>

      <section className="mt-5 rounded-[1.8rem] border border-white/10 bg-white/[0.035] p-4">
        <div className="grid gap-4 xl:grid-cols-[1.15fr_auto] xl:items-end">
          <label className="flex flex-col gap-2">
            <span className="text-[11px] font-black uppercase tracking-[0.18em] text-slate-500">
              Cerca
            </span>
            <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-black/15 px-4 py-3">
              <Search className="h-4 w-4 text-slate-500" />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Cliente, telefono, data, nota, area, stato…"
                className="w-full bg-transparent text-sm text-slate-100 outline-none placeholder:text-slate-500"
              />
            </div>
          </label>

          <div className="flex flex-col gap-2">
            <span className="text-[11px] font-black uppercase tracking-[0.18em] text-slate-500">
              Periodo
            </span>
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
      </section>

      {loading ? (
        <div className="mt-6 rounded-[1.8rem] border border-white/10 bg-white/[0.035] p-6 text-sm text-slate-400">
          Caricamento agenda eventi…
        </div>
      ) : loadError ? (
        <div className="mt-6 rounded-[1.8rem] border border-rose-500/25 bg-rose-500/10 p-6 text-sm text-rose-100">
          <div className="inline-flex items-center gap-2">
            <AlertTriangle className="h-4 w-4" />
            {loadError}
          </div>
        </div>
      ) : viewMode === "calendar" ? (
        filteredRows.length ? (
          <div className="mt-1">
            {groupedByDate.map((group) => (
              <CalendarDateSection
                key={`calendar-${group.dateKey}`}
                dateKey={group.dateKey}
                list={group.list}
              />
            ))}
          </div>
        ) : (
          <div className="mt-6 rounded-[1.8rem] border border-white/10 bg-white/[0.035] p-8 text-center">
            <CalendarRange className="mx-auto h-8 w-8 text-slate-500" />
            <h3 className="mt-3 text-lg font-black text-slate-100">
              Nessun evento trovato
            </h3>
            <p className="mt-2 text-sm text-slate-400">
              Cambia periodo o ricerca per vedere altre schede.
            </p>
          </div>
        )
      ) : (
        <>
          <section className="mt-5 grid gap-4 xl:grid-cols-3">
            {BOARD_COLUMNS.map((column) => (
              <BoardColumn
                key={column.lane}
                column={column}
                rows={rowsByLane[column.lane]}
              />
            ))}
          </section>

          {!boardHasVisibleRows && rowsByLane.archived.length === 0 ? (
            <div className="mt-6 rounded-[1.8rem] border border-white/10 bg-white/[0.035] p-8 text-center">
              <FileText className="mx-auto h-8 w-8 text-slate-500" />
              <h3 className="mt-3 text-lg font-black text-slate-100">
                Nessuna scheda trovata
              </h3>
              <p className="mt-2 text-sm text-slate-400">
                Non ci sono richieste con i filtri attuali.
              </p>
            </div>
          ) : null}

          {rowsByLane.archived.length ? (
            <section className="mt-5 overflow-hidden rounded-[1.8rem] border border-slate-400/15 bg-slate-500/[0.045]">
              <div className="h-1.5 w-full bg-gradient-to-r from-slate-300 to-slate-500" />
              <div className="p-4">
                <div className="mb-4 flex items-center justify-between gap-3">
                  <div>
                    <div className="inline-flex items-center gap-2 text-[11px] font-black uppercase tracking-[0.18em] text-slate-300">
                      <Archive className="h-3.5 w-3.5" />
                      Archivio
                    </div>
                    <p className="mt-1 text-sm text-slate-500">
                      Schede chiuse o annullate.
                    </p>
                  </div>
                  <div className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-sm font-black text-slate-300">
                    {rowsByLane.archived.length}
                  </div>
                </div>

                <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                  {rowsByLane.archived.map((item) => (
                    <InquiryCard key={item.id} item={item} compact />
                  ))}
                </div>
              </div>
            </section>
          ) : null}
        </>
      )}
    </div>
  );
}