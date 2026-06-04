// app/admin/events/manage/page.tsx
"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  Archive,
  ArrowRight,
  Calendar,
  CalendarRange,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock3,
  ExternalLink,
  FileText,
  LayoutList,
  Mail,
  MessageCircle,
  MessageSquare,
  PanelTop,
  Phone,
  Plus,
  Search,
  Sparkles,
  Users2,
  UtensilsCrossed,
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

type TimeFilter = "work" | "all" | "today" | "future" | "past";
type ViewMode = "board" | "calendar";
type WorkLane = "new" | "working" | "confirmed" | "archived";
type BoardLane = "to_call" | "to_plan" | "to_execute" | "past";

type CommunicationPreview = {
  label: string;
  text: string;
  at: string | null;
};

type BoardColumnDef = {
  lane: BoardLane;
  title: string;
  subtitle: string;
  emptyText: string;
  icon: ReactNode;
  shellClass: string;
  badgeClass: string;
  stripeClass: string;
  titleClass: string;
};

type CalendarDayCell = {
  key: string;
  dayNumber: number;
  inCurrentMonth: boolean;
  isToday: boolean;
  items: Inquiry[];
  pax: number;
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
    "event_type_label",
    "eventTypeLabel",
    "last_contact_result",
    "lastContactResult",
    "area",
    "area_name",
    "areaName",
    "preferred_area",
    "preferredArea",
    "area_label",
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
      getEventTypeLabel(item),
      ...getMetaSearchParts(item.meta),
    ].join(" "),
  );
}

function toLocalDateKey(date: Date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function parseDateKey(dateKey: string) {
  const match = dateKey.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;

  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);

  if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(d)) {
    return null;
  }

  return new Date(y, m - 1, d);
}

function getTodayKey() {
  return toLocalDateKey(new Date());
}

function groupDateKind(date: string | null): Exclude<TimeFilter, "all" | "work"> {
  if (!date) return "future";

  const todayKey = getTodayKey();
  const d = parseDateKey(date);

  if (!d) return "future";

  const dStr = toLocalDateKey(d);

  if (dStr === todayKey) return "today";
  if (dStr < todayKey) return "past";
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

function getBoardLane(item: Inquiry): BoardLane | "archived" {
  const lane = getWorkLane(item.status);
  if (lane === "archived") return "archived";

  const dateKind = groupDateKind(item.preferred_date);
  if (dateKind === "past") return "past";

  if (lane === "confirmed") return "to_execute";
  if (lane === "working") return "to_plan";
  return "to_call";
}

function statusChipCls(status: string | null) {
  const lane = getWorkLane(status);

  if (lane === "confirmed") {
    return "border-emerald-400/35 bg-emerald-500/15 text-emerald-100";
  }

  if (lane === "working") {
    return "border-sky-400/35 bg-sky-500/15 text-sky-100";
  }

  if (lane === "archived") {
    return "border-slate-400/20 bg-slate-500/12 text-slate-300";
  }

  return "border-amber-400/35 bg-amber-500/15 text-amber-100";
}

function statusDotCls(status: string | null) {
  const lane = getWorkLane(status);

  if (lane === "confirmed") {
    return "bg-emerald-300";
  }

  if (lane === "working") {
    return "bg-sky-300";
  }

  if (lane === "archived") return "bg-slate-400";

  return "bg-amber-300";
}

function laneCardClass(status: string | null) {
  const lane = getWorkLane(status);

  if (lane === "confirmed") {
    return "border-emerald-400/20 bg-emerald-500/[0.035] hover:border-emerald-300/34";
  }

  if (lane === "working") {
    return "border-sky-400/20 bg-sky-500/[0.035] hover:border-sky-300/34";
  }

  if (lane === "archived") {
    return "border-slate-400/16 bg-slate-500/[0.025] hover:border-slate-300/26 opacity-85";
  }

  return "border-amber-400/20 bg-amber-500/[0.035] hover:border-amber-300/34";
}

function laneSoftHeaderClass(status: string | null) {
  const lane = getWorkLane(status);

  if (lane === "confirmed") {
    return "border-emerald-400/18 bg-emerald-500/[0.06] text-emerald-100";
  }

  if (lane === "working") {
    return "border-sky-400/18 bg-sky-500/[0.06] text-sky-100";
  }

  if (lane === "archived") {
    return "border-slate-400/14 bg-slate-500/[0.045] text-slate-300";
  }

  return "border-amber-400/18 bg-amber-500/[0.06] text-amber-100";
}

function nextActionForInquiry(item: Inquiry) {
  const lane = getBoardLane(item);

  if (lane === "past") return "Data passata: controllare e chiudere";
  if (lane === "to_execute") return "Preparare ed eseguire";
  if (lane === "to_plan") return "Pianificare e chiudere proposta";
  if (lane === "archived") return "Scheda archiviata";
  return "Richiamare il cliente";
}

function calendarPillClass(status: string | null) {
  const lane = getWorkLane(status);

  if (lane === "confirmed") {
    return "border-emerald-400/30 bg-emerald-500/20 text-emerald-50";
  }

  if (lane === "working") {
    return "border-sky-400/30 bg-sky-500/20 text-sky-50";
  }

  if (lane === "archived") {
    return "border-slate-400/20 bg-slate-500/16 text-slate-300";
  }

  return "border-amber-400/30 bg-amber-500/20 text-amber-50";
}

function formatDateLabel(date: string | null) {
  const s = String(date || "").trim();
  if (!s || s === "9999-12-31") return "Data da definire";

  const d = parseDateKey(s);
  if (!d) return s;

  const today = new Date();
  const tomorrow = new Date();
  tomorrow.setDate(today.getDate() + 1);

  const key = toLocalDateKey(d);
  const todayKey = toLocalDateKey(today);
  const tomorrowKey = toLocalDateKey(tomorrow);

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

function formatMonthLabel(cursor: Date) {
  return cursor.toLocaleDateString("it-IT", {
    month: "long",
    year: "numeric",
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
  if (kindA === "past") return b.localeCompare(a);

  return a.localeCompare(b);
}

function sortInquiryForAgenda(a: Inquiry, b: Inquiry) {
  const dateA = String(a.preferred_date || "9999-12-31");
  const dateB = String(b.preferred_date || "9999-12-31");
  const byDate = compareDateGroups(dateA, dateB);
  if (byDate !== 0) return byDate;

  const byTime = sortTime(a.preferred_time, b.preferred_time);
  if (byTime !== 0) return byTime;

  const ta = a.updated_at ? new Date(a.updated_at).getTime() : 0;
  const tb = b.updated_at ? new Date(b.updated_at).getTime() : 0;
  return tb - ta;
}

function sortInquiryByDayTime(a: Inquiry, b: Inquiry) {
  const byTime = sortTime(a.preferred_time, b.preferred_time);
  if (byTime !== 0) return byTime;

  const ta = a.updated_at ? new Date(a.updated_at).getTime() : 0;
  const tb = b.updated_at ? new Date(b.updated_at).getTime() : 0;
  return tb - ta;
}

function getNewEventHref(dateKey?: string) {
  const qp = new URLSearchParams();
  if (dateKey) qp.set("date", dateKey);
  return `/admin/events/new${qp.toString() ? `?${qp.toString()}` : ""}`;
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
    safeString(meta.area_label) ||
    ""
  );
}

function getMenuLabel(item: Inquiry) {
  const meta = item.meta;
  if (!meta) return "";

  const menu = safeRecord(meta.event_menu);

  return (
    safeString(menu?.name) ||
    safeString(meta.menu_name) ||
    safeString(meta.event_menu_name) ||
    ""
  );
}

function cleanEventLabel(value: string | null) {
  const raw = String(value || "")
    .replace(/\[(evento|event|tipo|type)\]/gi, "")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!raw) return "";

  return raw
    .toLocaleLowerCase("it-IT")
    .replace(/(^|\s|\/)([a-zà-ÿ])/g, (match) =>
      match.toLocaleUpperCase("it-IT"),
    );
}

function getEventTypeLabel(item: Inquiry) {
  const meta = item.meta;
  if (!meta) return "Evento";

  const label =
    safeString(meta.event_type_label) ||
    safeString(meta.eventTypeLabel) ||
    safeString(meta.event_type) ||
    safeString(meta.eventType) ||
    safeString(meta.occasion) ||
    safeString(meta.type);

  return cleanEventLabel(label) || "Evento";
}

function normalizePhoneForWhatsApp(phone: string | null) {
  const raw = String(phone || "").trim();
  if (!raw) return "";

  const digits = raw.replace(/[^\d]/g, "");
  if (!digits) return "";

  if (raw.startsWith("+")) return digits;
  if (digits.startsWith("39")) return digits;
  return `39${digits}`;
}

function getWhatsAppHref(item: Inquiry) {
  const phone = normalizePhoneForWhatsApp(item.phone);
  if (!phone) return "";

  const parts = [
    `Ciao ${item.full_name || ""}`.trim(),
    "ti contatto per la richiesta evento.",
    `Data: ${formatDateLabel(item.preferred_date)}`,
    `Ora: ${formatTimeLabel(item.preferred_time)}`,
    `Persone: ${
      typeof item.guests_total === "number" ? item.guests_total : "da definire"
    }`,
  ];

  const text = encodeURIComponent(parts.filter(Boolean).join("\n"));
  return `https://wa.me/${phone}?text=${text}`;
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

function getCalendarCells(cursor: Date, rows: Inquiry[]): CalendarDayCell[] {
  const firstOfMonth = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
  const startOffset = (firstOfMonth.getDay() + 6) % 7;
  const start = new Date(firstOfMonth);
  start.setDate(firstOfMonth.getDate() - startOffset);

  const todayKey = getTodayKey();
  const cells: CalendarDayCell[] = [];

  for (let i = 0; i < 42; i += 1) {
    const date = new Date(start);
    date.setDate(start.getDate() + i);

    const key = toLocalDateKey(date);
    const items = rows
      .filter((row) => row.preferred_date === key)
      .sort(sortInquiryByDayTime);

    cells.push({
      key,
      dayNumber: date.getDate(),
      inCurrentMonth: date.getMonth() === cursor.getMonth(),
      isToday: key === todayKey,
      items,
      pax: items.reduce((sum, item) => sum + (item.guests_total || 0), 0),
    });
  }

  return cells;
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
          ? "border-cyan-400/35 bg-cyan-500/15 text-cyan-50"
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
    <div className={cx("rounded-2xl border p-4", toneClass)}>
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

function CompactFact({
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
      ? "border-cyan-400/14 bg-black/12 text-cyan-100"
      : tone === "amber"
        ? "border-amber-400/14 bg-black/12 text-amber-100"
        : tone === "emerald"
          ? "border-emerald-400/14 bg-black/12 text-emerald-100"
          : "border-white/10 bg-black/12 text-slate-200";

  return (
    <div className={cx("rounded-xl border px-3 py-2", toneClass)}>
      <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-[0.11em] opacity-70">
        {icon}
        {label}
      </div>
      <div className="mt-1 truncate text-sm font-black">{value}</div>
    </div>
  );
}

function DetailBlock({
  title,
  icon,
  children,
}: {
  title: string;
  icon: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="rounded-xl border border-white/10 bg-black/12 p-3">
      <div className="mb-2 flex items-center gap-2 text-[11px] font-black uppercase tracking-[0.15em] text-slate-400">
        {icon}
        {title}
      </div>
      {children}
    </div>
  );
}

function InquiryCard({
  item,
  expanded,
  onToggle,
}: {
  item: Inquiry;
  expanded: boolean;
  onToggle: () => void;
}) {
  const communicationPreview = extractCommunicationPreview(item);
  const bookingsHref = getBookingsHref(item);
  const whatsAppHref = getWhatsAppHref(item);
  const hasBookings = Boolean(item.event_id);
  const areaLabel = getAreaLabel(item);
  const menuLabel = getMenuLabel(item);
  const eventTypeLabel = getEventTypeLabel(item);
  const initials = getInitials(item.full_name);
  const hasExtraDetails =
    Boolean(item.email) ||
    Boolean(item.message) ||
    Boolean(communicationPreview) ||
    Boolean(areaLabel) ||
    Boolean(menuLabel);

  return (
    <article
      className={cx(
        "group overflow-hidden rounded-2xl border transition",
        "hover:bg-white/[0.055]",
        laneCardClass(item.status),
      )}
    >
      <div
        className={cx(
          "m-3 rounded-xl border px-3.5 py-3",
          laneSoftHeaderClass(item.status),
        )}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-black/14 text-sm font-black text-slate-100">
              {initials}
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span
                  className={cx("h-2.5 w-2.5 rounded-full", statusDotCls(item.status))}
                />
                <span className="truncate text-[10px] font-black uppercase tracking-[0.14em] text-slate-500">
                  {nextActionForInquiry(item)}
                </span>
              </div>

              <h3 className="mt-0.5 truncate text-base font-black text-slate-50">
                {item.full_name || "Cliente da definire"}
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={onToggle}
            className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-white/10 bg-black/15 px-2.5 py-1 text-[11px] font-bold text-slate-300 transition hover:bg-white/[0.06]"
            title={expanded ? "Chiudi dettagli" : "Apri dettagli"}
          >
            {expanded ? (
              <>
                Chiudi
                <ChevronUp className="h-3.5 w-3.5" />
              </>
            ) : (
              <>
                Apri
                <ChevronDown className="h-3.5 w-3.5" />
              </>
            )}
          </button>
        </div>

        <div className="mt-2 flex flex-wrap gap-2">
          <span
            className={cx(
              "rounded-full border px-2.5 py-1 text-[11px] font-bold",
              statusChipCls(item.status),
            )}
          >
            {statusLabel(item.status)}
          </span>

          {item.phone ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] font-semibold text-slate-300">
              <Phone className="h-3.5 w-3.5 text-slate-500" />
              {item.phone}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-dashed border-white/10 bg-white/[0.02] px-2.5 py-1 text-[11px] font-semibold text-slate-500">
              <Phone className="h-3.5 w-3.5" />
              Telefono mancante
            </span>
          )}
        </div>
      </div>

      <div className="px-3.5 pb-3.5">
        <div className="grid grid-cols-2 gap-2">
          <CompactFact
            icon={<Calendar className="h-3 w-3" />}
            label="Data"
            value={formatDateLabel(item.preferred_date)}
            tone="cyan"
          />

          <CompactFact
            icon={<Clock3 className="h-3 w-3" />}
            label="Ora"
            value={formatTimeLabel(item.preferred_time)}
            tone="amber"
          />

          <CompactFact
            icon={<Users2 className="h-3 w-3" />}
            label="Pax"
            value={
              typeof item.guests_total === "number"
                ? String(item.guests_total)
                : "Da definire"
            }
            tone="emerald"
          />

          <CompactFact
            icon={<PanelTop className="h-3 w-3" />}
            label="Area"
            value={areaLabel || "Da definire"}
            tone="slate"
          />
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-400">
          <span>{eventTypeLabel}</span>
          {menuLabel ? (
            <span className="rounded-full border border-amber-400/20 bg-amber-500/10 px-2 py-0.5 text-[11px] font-bold text-amber-100">
              {menuLabel}
            </span>
          ) : null}
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          <Link
            href={`/admin/events/manage/${encodeURIComponent(item.id)}`}
            prefetch={false}
            className="inline-flex items-center gap-2 rounded-xl border border-cyan-400/30 bg-cyan-500/10 px-3 py-2 text-xs font-bold text-cyan-100 hover:bg-cyan-500/18"
          >
            <FileText className="h-4 w-4" />
            Scheda
          </Link>

          {whatsAppHref ? (
            <a
              href={whatsAppHref}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-xl border border-emerald-400/25 bg-emerald-500/10 px-3 py-2 text-xs font-bold text-emerald-100 hover:bg-emerald-500/18"
            >
              <MessageCircle className="h-4 w-4" />
              WhatsApp
            </a>
          ) : null}

          <button
            type="button"
            onClick={onToggle}
            className="ml-auto inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-xs font-bold text-slate-200 hover:bg-white/[0.08]"
          >
            {expanded ? "Meno" : "Dettagli"}
            {expanded ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </button>
        </div>

        {expanded ? (
          <div className="mt-3 grid gap-3 border-t border-white/8 pt-3">
            {hasExtraDetails ? (
              <>
                <DetailBlock title="Contatti" icon={<Phone className="h-3.5 w-3.5" />}>
                  <div className="flex flex-wrap gap-2">
                    {item.phone ? (
                      <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-slate-200">
                        <Phone className="h-3.5 w-3.5 text-slate-400" />
                        {item.phone}
                      </span>
                    ) : null}

                    {item.email ? (
                      <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-slate-200">
                        <Mail className="h-3.5 w-3.5 text-slate-400" />
                        {item.email}
                      </span>
                    ) : null}

                    {!item.phone && !item.email ? (
                      <span className="text-xs text-slate-500">
                        Nessun contatto salvato.
                      </span>
                    ) : null}
                  </div>
                </DetailBlock>

                {communicationPreview ? (
                  <DetailBlock
                    title="Ultimo contatto"
                    icon={<MessageSquare className="h-3.5 w-3.5" />}
                  >
                    <div className="rounded-xl border border-violet-400/15 bg-violet-500/[0.06] p-3">
                      <div className="flex flex-wrap items-center gap-2 text-[10px] font-black uppercase tracking-[0.14em] text-violet-200/80">
                        <span>{communicationPreview.label}</span>
                        <span className="rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 normal-case tracking-normal text-slate-300">
                          {formatDateTimeLabel(communicationPreview.at)}
                        </span>
                      </div>
                      <p className="mt-2 text-sm leading-5 text-slate-200">
                        {communicationPreview.text}
                      </p>
                    </div>
                  </DetailBlock>
                ) : item.message ? (
                  <DetailBlock
                    title="Richiesta cliente"
                    icon={<MessageSquare className="h-3.5 w-3.5" />}
                  >
                    <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
                      <p className="text-sm leading-5 text-slate-300">
                        {item.message}
                      </p>
                    </div>
                  </DetailBlock>
                ) : null}
              </>
            ) : (
              <div className="rounded-xl border border-dashed border-white/10 bg-white/[0.02] p-3 text-sm text-slate-500">
                Nessun dettaglio aggiuntivo disponibile.
              </div>
            )}

            <div className="flex flex-wrap gap-2 border-t border-white/8 pt-3">
              <Link
                href={getMenuBuilderHref(item)}
                prefetch={false}
                className="inline-flex items-center gap-2 rounded-xl border border-violet-400/30 bg-violet-500/10 px-3 py-2 text-xs font-bold text-violet-100 hover:bg-violet-500/18"
              >
                <UtensilsCrossed className="h-4 w-4" />
                Menu
              </Link>

              {hasBookings ? (
                <Link
                  href={bookingsHref}
                  prefetch={false}
                  className="inline-flex items-center gap-2 rounded-xl border border-emerald-400/25 bg-emerald-500/10 px-3 py-2 text-xs font-bold text-emerald-100 hover:bg-emerald-500/18"
                >
                  <ExternalLink className="h-4 w-4" />
                  Check-in
                </Link>
              ) : (
                <span className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-xs font-bold text-slate-500">
                  <ExternalLink className="h-4 w-4" />
                  Check-in dopo conferma
                </span>
              )}

              <Link
                href={`/admin/events/manage/${encodeURIComponent(item.id)}`}
                prefetch={false}
                className="ml-auto inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-xs font-bold text-slate-200 hover:bg-white/[0.08]"
              >
                Apri scheda
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        ) : null}
      </div>
    </article>
  );
}

function BoardColumn({
  column,
  rows,
  expandedIds,
  onToggleCard,
}: {
  column: BoardColumnDef;
  rows: Inquiry[];
  expandedIds: Set<string>;
  onToggleCard: (id: string) => void;
}) {
  return (
    <section className={cx("overflow-hidden rounded-2xl border", column.shellClass)}>
      <div className={cx("h-1 w-full", column.stripeClass)} />

      <div className="p-3">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <div className="rounded-xl border border-white/10 bg-black/15 p-2">
              {column.icon}
            </div>
            <div>
              <h2 className={cx("text-sm font-black uppercase tracking-[0.16em]", column.titleClass)}>
                {column.title}
              </h2>
              <p className="mt-0.5 text-xs leading-5 text-slate-400">
                {column.subtitle}
              </p>
            </div>
          </div>

          <div className={cx("rounded-full border px-3 py-1 text-sm font-black", column.badgeClass)}>
            {rows.length}
          </div>
        </div>

        <div className="grid gap-3">
          {rows.length ? (
            rows.map((item) => (
              <InquiryCard
                key={item.id}
                item={item}
                expanded={expandedIds.has(item.id)}
                onToggle={() => onToggleCard(item.id)}
              />
            ))
          ) : (
            <div className="rounded-xl border border-dashed border-white/10 bg-black/15 p-4 text-sm leading-6 text-slate-400">
              {column.emptyText}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
function CalendarMonthView({
  rows,
  cursor,
  selectedDate,
  onSelectDate,
  onPrevMonth,
  onNextMonth,
  onToday,
}: {
  rows: Inquiry[];
  cursor: Date;
  selectedDate: string;
  onSelectDate: (dateKey: string) => void;
  onPrevMonth: () => void;
  onNextMonth: () => void;
  onToday: () => void;
}) {
  const cells = useMemo(() => getCalendarCells(cursor, rows), [cursor, rows]);

  return (
    <section className="rounded-2xl border border-white/10 bg-white/[0.035] p-4">
      <div className="mb-4 flex items-center justify-between">
        <button
          type="button"
          onClick={onPrevMonth}
          className="rounded-lg p-2 text-slate-200 transition hover:bg-cyan-700/10 hover:text-cyan-100"
          title="Mese precedente"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>

        <div className="flex flex-col items-center">
          <span className="text-xl font-bold capitalize text-white">
            {formatMonthLabel(cursor)}
          </span>

          <button
            type="button"
            onClick={onToday}
            className="mt-1 rounded-full border border-cyan-400/25 bg-cyan-500/10 px-3 py-1 text-xs font-bold text-cyan-100 transition hover:bg-cyan-500/18"
          >
            Oggi
          </button>
        </div>

        <button
          type="button"
          onClick={onNextMonth}
          className="rounded-lg p-2 text-slate-200 transition hover:bg-cyan-700/10 hover:text-cyan-100"
          title="Mese successivo"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>

      <div className="mb-1 grid grid-cols-7 gap-2 text-center text-sm font-semibold text-slate-500">
        {["Lun", "Mar", "Mer", "Gio", "Ven", "Sab", "Dom"].map((day) => (
          <div key={day}>{day}</div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-2">
        {cells.map((cell) => {
          const selected = selectedDate === cell.key;
          const hasEvents = cell.items.length > 0;
          const visibleEvents = cell.items.slice(0, 2);
          const hiddenEvents = Math.max(0, cell.items.length - visibleEvents.length);

          return (
            <button
              key={cell.key}
              type="button"
              onClick={() => onSelectDate(cell.key)}
              className={cx(
                "relative flex h-28 flex-col rounded-xl border p-2 text-left transition hover:border-cyan-400/55 hover:bg-white/[0.06]",
                cell.inCurrentMonth
                  ? "border-white/10 bg-white/5"
                  : "border-white/0 bg-white/0 opacity-60",
                hasEvents && "border-cyan-400/24",
                selected && "border-cyan-300 bg-cyan-500/[0.08]",
              )}
              title={
                hasEvents
                  ? `Eventi: ${cell.items.length} · Pax: ${cell.pax}`
                  : "Nessun evento"
              }
            >
              <div className="flex items-start justify-between gap-1">
                <span
                  className={cx(
                    "text-xs font-bold",
                    cell.isToday ? "text-emerald-300" : "text-cyan-300",
                  )}
                >
                  {cell.dayNumber}
                </span>

                {hasEvents ? (
                  <span className="rounded-full border border-cyan-400/25 bg-cyan-500/15 px-1.5 py-0.5 text-[9px] font-bold text-cyan-100">
                    {cell.items.length}
                  </span>
                ) : null}
              </div>

              <div className="mt-1 grid min-h-0 flex-1 gap-1">
                {visibleEvents.map((item) => (
                  <span
                    key={`event-pill:${cell.key}:${item.id}`}
                    className={cx(
                      "truncate rounded-lg border px-2 py-1 text-xs font-semibold",
                      calendarPillClass(item.status),
                    )}
                  >
                    {item.full_name || "Cliente"}{" "}
                    {typeof item.guests_total === "number"
                      ? `(${item.guests_total})`
                      : ""}
                  </span>
                ))}

                {hasEvents ? (
                  <span className="text-[10px] text-slate-300">
                    {cell.items.length} eventi · {cell.pax} pax
                  </span>
                ) : null}

                {hiddenEvents > 0 ? (
                  <span className="text-xs font-semibold text-cyan-300">
                    +{hiddenEvents} altro...
                  </span>
                ) : null}
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}

function DayEventCompactCard({
  item,
}: {
  item: Inquiry;
}) {
  const whatsAppHref = getWhatsAppHref(item);
  const areaLabel = getAreaLabel(item);
  const eventTypeLabel = getEventTypeLabel(item);
  const lane = getWorkLane(item.status);

  const laneClass =
    lane === "confirmed"
      ? "border-emerald-400/20 bg-emerald-500/[0.035]"
      : lane === "working"
        ? "border-sky-400/20 bg-sky-500/[0.035]"
        : lane === "archived"
          ? "border-slate-400/14 bg-slate-500/[0.025] opacity-70"
          : "border-amber-400/20 bg-amber-500/[0.035]";

  return (
    <article
      className={cx(
        "rounded-2xl border p-3 transition hover:bg-white/[0.055]",
        laneClass,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className={cx("h-2.5 w-2.5 rounded-full", statusDotCls(item.status))} />
            <span className="text-[10px] font-black uppercase tracking-[0.14em] text-slate-500">
              {nextActionForInquiry(item)}
            </span>
          </div>

          <h3 className="mt-1 truncate text-base font-black text-slate-50">
            {item.full_name || "Cliente da definire"}
          </h3>

          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-400">
            <span>{eventTypeLabel}</span>
            {areaLabel ? (
              <>
                <span>•</span>
                <span>{areaLabel}</span>
              </>
            ) : null}
          </div>
        </div>

        <div className="shrink-0 rounded-lg border border-white/10 bg-black/18 px-3 py-2 text-right text-xs font-black text-cyan-100">
          {formatTimeLabel(item.preferred_time)}
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-2 text-xs font-bold">
        <span className="rounded-lg border border-white/10 bg-black/14 px-2.5 py-1.5 text-slate-200">
          {typeof item.guests_total === "number"
            ? `${item.guests_total} pax`
            : "Pax da definire"}
        </span>
        <span className="max-w-full truncate rounded-lg border border-white/10 bg-black/14 px-2.5 py-1.5 text-slate-200">
          {item.phone || item.email || "Contatto mancante"}
        </span>
      </div>

      {item.message ? (
        <p className="mt-3 line-clamp-2 rounded-xl border border-white/10 bg-white/[0.025] px-3 py-2 text-xs leading-5 text-slate-300">
          {item.message}
        </p>
      ) : null}

      <div className="mt-3 flex flex-wrap gap-2">
        <Link
          href={`/admin/events/manage/${encodeURIComponent(item.id)}`}
          prefetch={false}
          className="inline-flex items-center gap-2 rounded-xl border border-cyan-400/25 bg-cyan-500/10 px-3 py-2 text-xs font-bold text-cyan-100 transition hover:bg-cyan-500/18"
        >
          <FileText className="h-3.5 w-3.5" />
          Scheda
        </Link>

        {whatsAppHref ? (
          <a
            href={whatsAppHref}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 rounded-xl border border-emerald-400/25 bg-emerald-500/10 px-3 py-2 text-xs font-bold text-emerald-100 transition hover:bg-emerald-500/18"
          >
            <MessageCircle className="h-3.5 w-3.5" />
            WhatsApp
          </a>
        ) : null}

        <Link
          href={getMenuBuilderHref(item)}
          prefetch={false}
          className="ml-auto inline-flex items-center gap-2 rounded-xl border border-violet-400/25 bg-violet-500/10 px-3 py-2 text-xs font-bold text-violet-100 transition hover:bg-violet-500/18"
        >
          <UtensilsCrossed className="h-3.5 w-3.5" />
          Menu
        </Link>
      </div>
    </article>
  );
}
function SelectedDayPanel({
  selectedDate,
  rows,
}: {
  selectedDate: string;
  rows: Inquiry[];
}) {
  const selectedRows = useMemo(() => {
    return rows
      .filter((row) => row.preferred_date === selectedDate)
      .sort(sortInquiryByDayTime);
  }, [rows, selectedDate]);

  const pax = selectedRows.reduce((sum, item) => sum + (item.guests_total || 0), 0);
  const todo = selectedRows.filter((item) => {
    const lane = getWorkLane(item.status);
    return lane === "new" || lane === "working";
  }).length;
  const newEventHref = getNewEventHref(selectedDate);

  return (
    <aside className="flex min-h-[300px] flex-col rounded-2xl border border-white/10 bg-white/[0.035] p-4">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-cyan-400/20 bg-cyan-500/10 px-3 py-1 text-[10px] font-black uppercase tracking-[0.16em] text-cyan-100">
            <Calendar className="h-3.5 w-3.5" />
            Giorno
          </div>

          <h2 className="mt-3 text-xl font-black capitalize text-white">
            {formatDateLabel(selectedDate)}
          </h2>
        </div>

        <Link
          href={newEventHref}
          prefetch={false}
          className="rounded-xl border border-emerald-400/25 bg-emerald-500/12 px-3 py-2 text-xs font-bold text-emerald-100 transition hover:bg-emerald-500/18"
        >
          Nuovo evento per questo giorno
        </Link>
      </div>

      <div className="mb-4 grid grid-cols-3 gap-2">
        <div className="rounded-xl border border-cyan-400/18 bg-cyan-500/[0.08] px-3 py-2">
          <p className="text-[10px] font-black uppercase tracking-[0.13em] text-cyan-200/75">
            Eventi
          </p>
          <p className="mt-1 text-xl font-black text-white">{selectedRows.length}</p>
        </div>

        <div className="rounded-xl border border-emerald-400/18 bg-emerald-500/[0.08] px-3 py-2">
          <p className="text-[10px] font-black uppercase tracking-[0.13em] text-emerald-200/75">
            Pax
          </p>
          <p className="mt-1 text-xl font-black text-white">{pax}</p>
        </div>

        <div className="rounded-xl border border-amber-400/18 bg-amber-500/[0.08] px-3 py-2">
          <p className="text-[10px] font-black uppercase tracking-[0.13em] text-amber-200/75">
            Da fare
          </p>
          <p className="mt-1 text-xl font-black text-white">{todo}</p>
        </div>
      </div>

      {selectedRows.length === 0 ? (
        <div className="rounded-xl border border-dashed border-white/10 bg-black/14 p-5 text-sm text-slate-400">
          <p>Nessun evento per questo giorno.</p>

          <Link
            href={newEventHref}
            prefetch={false}
            className="mt-4 inline-flex rounded-xl border border-white/10 bg-white/10 px-3 py-2 text-sm font-bold text-cyan-200 transition hover:bg-white/15"
          >
            Crea evento in questa data
          </Link>
        </div>
      ) : (
        <div className="max-h-[620px] space-y-3 overflow-y-auto pr-1">
          {selectedRows.map((item) => (
            <DayEventCompactCard key={item.id} item={item} />
          ))}
        </div>
      )}
    </aside>
  );
}

const BOARD_COLUMNS: BoardColumnDef[] = [
  {
    lane: "to_call",
    title: "Da richiamare",
    subtitle: "Future o di oggi, non ancora prese in mano.",
    emptyText: "Nessun cliente da richiamare tra oggi e prossime date.",
    icon: <Clock3 className="h-4 w-4 text-amber-100" />,
    shellClass:
      "border-amber-400/24 bg-amber-500/[0.045]",
    badgeClass: "border-amber-400/35 bg-amber-500/16 text-amber-100",
    stripeClass: "bg-amber-300",
    titleClass: "text-amber-100",
  },
  {
    lane: "to_plan",
    title: "Da pianificare",
    subtitle: "Preventivi aperti, dettagli e proposta da chiudere.",
    emptyText: "Nessun evento futuro da pianificare.",
    icon: <MessageSquare className="h-4 w-4 text-sky-100" />,
    shellClass:
      "border-sky-400/24 bg-sky-500/[0.045]",
    badgeClass: "border-sky-400/35 bg-sky-500/16 text-sky-100",
    stripeClass: "bg-sky-300",
    titleClass: "text-sky-100",
  },
  {
    lane: "to_execute",
    title: "Da eseguire",
    subtitle: "Eventi confermati da preparare o servire.",
    emptyText: "Nessun evento confermato da eseguire.",
    icon: <CheckCircle2 className="h-4 w-4 text-emerald-100" />,
    shellClass:
      "border-emerald-400/24 bg-emerald-500/[0.045]",
    badgeClass: "border-emerald-400/35 bg-emerald-500/16 text-emerald-100",
    stripeClass: "bg-emerald-300",
    titleClass: "text-emerald-100",
  },
  {
    lane: "past",
    title: "Passati da chiudere",
    subtitle: "Data già passata: controllare, archiviare o chiudere.",
    emptyText: "Nessun evento passato da sistemare.",
    icon: <Archive className="h-4 w-4 text-rose-100" />,
    shellClass:
      "border-rose-400/24 bg-rose-500/[0.045]",
    badgeClass: "border-rose-400/35 bg-rose-500/16 text-rose-100",
    stripeClass: "bg-rose-300",
    titleClass: "text-rose-100",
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
  const [timeFilter, setTimeFilter] = useState<TimeFilter>("work");
  const [search, setSearch] = useState("");
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const [viewMode, setViewMode] = useState<ViewMode>(
    requestedView === "calendar" ? "calendar" : "board",
  );
  const [calendarCursor, setCalendarCursor] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedCalendarDate, setSelectedCalendarDate] = useState(getTodayKey);
  const userPickedCalendarDateRef = useRef(false);

  useEffect(() => {
    userPickedCalendarDateRef.current = false;
    setViewMode(requestedView === "calendar" ? "calendar" : "board");
  }, [requestedView]);

  useEffect(() => {
    if (!createMode) return;
    userPickedCalendarDateRef.current = false;
    setTimeFilter("work");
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
              payload?.reason || "Caricamento agenda eventi non riuscito.",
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
          setLoadError("Caricamento agenda eventi non riuscito.");
          setLoading(false);
        }
      }
    }

    void load();

    return () => {
      cancelled = true;
    };
  }, [restaurantId]);

  const toggleCard = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const filteredRows = useMemo(() => {
    let base =
      timeFilter === "all"
        ? rows
        : timeFilter === "work"
          ? rows.filter((row) => {
              const kind = groupDateKind(row.preferred_date);
              return kind === "today" || kind === "future";
            })
          : rows.filter((row) => groupDateKind(row.preferred_date) === timeFilter);

    const query = normalizeSearchText(search);
    if (query) {
      base = base.filter((row) => getSearchIndex(row).includes(query));
    }

    return [...base].sort(sortInquiryForAgenda);
  }, [rows, timeFilter, search]);

  const calendarRows = useMemo(() => {
    const query = normalizeSearchText(search);
    const base = query
      ? rows.filter((row) => getSearchIndex(row).includes(query))
      : rows;

    return [...base].sort(sortInquiryForAgenda);
  }, [rows, search]);

  const counts = useMemo(() => {
    let today = 0;
    let future = 0;
    let past = 0;
    let newCount = 0;
    let working = 0;
    let confirmed = 0;
    let pastOpen = 0;
    let archived = 0;

    for (const row of rows) {
      const kind = groupDateKind(row.preferred_date);
      if (kind === "today") today += 1;
      else if (kind === "future") future += 1;
      else past += 1;

      const boardLane = getBoardLane(row);
      if (boardLane === "to_call") newCount += 1;
      else if (boardLane === "to_plan") working += 1;
      else if (boardLane === "to_execute") confirmed += 1;
      else if (boardLane === "past") pastOpen += 1;
      else archived += 1;
    }

    return {
      all: rows.length,
      work: today + future,
      today,
      future,
      past,
      new: newCount,
      working,
      confirmed,
      pastOpen,
      archived,
    };
  }, [rows]);

  const visibleCounts = useMemo(() => {
    let guests = 0;
    let confirmed = 0;
    let todo = 0;

    for (const row of filteredRows) {
      guests += row.guests_total || 0;

      const lane = getBoardLane(row);
      if (lane === "to_execute") confirmed += 1;
      if (lane === "to_call" || lane === "to_plan" || lane === "past") todo += 1;
    }

    return {
      total: filteredRows.length,
      guests,
      confirmed,
      todo,
    };
  }, [filteredRows]);

  const rowsByLane = useMemo(() => {
    return {
      to_call: filteredRows.filter((row) => getBoardLane(row) === "to_call"),
      to_plan: filteredRows.filter((row) => getBoardLane(row) === "to_plan"),
      to_execute: filteredRows.filter((row) => getBoardLane(row) === "to_execute"),
      past: filteredRows.filter((row) => getBoardLane(row) === "past"),
      archived: filteredRows.filter((row) => getBoardLane(row) === "archived"),
    };
  }, [filteredRows]);

  useEffect(() => {
    if (viewMode !== "calendar") return;

    const selectedParsed = parseDateKey(selectedCalendarDate);
    const selectedInCurrentMonth =
      !!selectedParsed &&
      selectedParsed.getFullYear() === calendarCursor.getFullYear() &&
      selectedParsed.getMonth() === calendarCursor.getMonth();

    if (userPickedCalendarDateRef.current && selectedInCurrentMonth) return;

    const todayKey = getTodayKey();
    const todayParsed = parseDateKey(todayKey);
    const todayInCurrentMonth =
      !!todayParsed &&
      todayParsed.getFullYear() === calendarCursor.getFullYear() &&
      todayParsed.getMonth() === calendarCursor.getMonth();
    const todayHasRows =
      todayInCurrentMonth && calendarRows.some((row) => row.preferred_date === todayKey);

    const firstInMonth = calendarRows
      .filter((row) => {
        if (!row.preferred_date) return false;
        const parsed = parseDateKey(row.preferred_date);
        return (
          !!parsed &&
          parsed.getFullYear() === calendarCursor.getFullYear() &&
          parsed.getMonth() === calendarCursor.getMonth()
        );
      })
      .sort((a, b) => {
        const byDate = String(a.preferred_date).localeCompare(
          String(b.preferred_date),
        );
        if (byDate !== 0) return byDate;
        return sortInquiryByDayTime(a, b);
      })[0];

    const nextDate = todayHasRows
      ? todayKey
      : firstInMonth?.preferred_date || todayKey;

    if (nextDate !== selectedCalendarDate) {
      setSelectedCalendarDate(nextDate);
    }
  }, [calendarCursor, calendarRows, selectedCalendarDate, viewMode]);

  const goToPrevMonth = () => {
    userPickedCalendarDateRef.current = false;
    setCalendarCursor((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
  };

  const goToNextMonth = () => {
    userPickedCalendarDateRef.current = false;
    setCalendarCursor((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
  };

  const goToToday = () => {
    userPickedCalendarDateRef.current = true;
    const today = new Date();
    setCalendarCursor(new Date(today.getFullYear(), today.getMonth(), 1));
    setSelectedCalendarDate(toLocalDateKey(today));
  };

  const selectCalendarDate = (dateKey: string) => {
    userPickedCalendarDateRef.current = true;
    setSelectedCalendarDate(dateKey);

    const parsed = parseDateKey(dateKey);
    if (!parsed) return;

    if (
      parsed.getFullYear() !== calendarCursor.getFullYear() ||
      parsed.getMonth() !== calendarCursor.getMonth()
    ) {
      setCalendarCursor(new Date(parsed.getFullYear(), parsed.getMonth(), 1));
    }
  };

  const headerNewEventHref =
    viewMode === "calendar"
      ? getNewEventHref(selectedCalendarDate)
      : "/admin/events/new";

  return (
    <div className="mx-auto w-full max-w-[1440px] px-2 sm:px-4">
      <header className="mb-6 overflow-hidden rounded-2xl border border-white/10 bg-[#151512] p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.035)]">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-cyan-400/25 bg-cyan-400/12 text-cyan-100">
              {viewMode === "calendar" ? (
                <CalendarRange className="h-5 w-5" />
              ) : (
                <LayoutList className="h-5 w-5" />
              )}
            </div>

            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-cyan-400/20 bg-cyan-400/10 px-3 py-1 text-[11px] font-black uppercase tracking-[0.18em] text-cyan-100">
                <Sparkles className="h-3.5 w-3.5" />
                Agenda eventi
              </div>

              <h1 className="mt-3 text-3xl font-black tracking-tight text-white">
                Agenda eventi
              </h1>

              <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-300">
                Controlla gli eventi di oggi, quelli in arrivo e le richieste da
                lavorare. Usa la bacheca per seguire il lavoro e il calendario
                per leggere le date.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Link
              href={headerNewEventHref}
              prefetch={false}
              className="inline-flex items-center gap-2 rounded-2xl border border-emerald-400/30 bg-emerald-500/12 px-4 py-2 text-sm font-bold text-emerald-100 transition hover:bg-emerald-500/18"
            >
              <Plus className="h-4 w-4" />
              {viewMode === "calendar" ? "Nuovo in questa data" : "Nuovo preventivo"}
            </Link>

            <ViewToggleButton
              active={viewMode === "board"}
              label="Bacheca"
              icon={<LayoutList className="h-4 w-4" />}
              onClick={() => {
                userPickedCalendarDateRef.current = false;
                setViewMode("board");
              }}
            />

            <ViewToggleButton
              active={viewMode === "calendar"}
              label="Calendario"
              icon={<CalendarRange className="h-4 w-4" />}
              onClick={() => {
                userPickedCalendarDateRef.current = false;
                setViewMode("calendar");
              }}
            />
          </div>
        </div>

        {createMode ? (
          <div className="mt-5 rounded-3xl border border-emerald-400/20 bg-emerald-500/[0.07] p-4">
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div>
                <div className="text-[11px] font-black uppercase tracking-[0.18em] text-emerald-100">
                  Nuovo preventivo
                </div>
                <p className="mt-1 text-sm leading-6 text-slate-300">
                  Per inserire una richiesta presa al telefono, su WhatsApp o al
                  banco, usa il form dedicato.
                </p>
              </div>

              <Link
                href="/admin/events/new"
                prefetch={false}
                className="inline-flex items-center justify-center gap-2 rounded-2xl border border-emerald-400/30 bg-emerald-500/12 px-4 py-2 text-sm font-bold text-emerald-100 transition hover:bg-emerald-500/18"
              >
                Apri nuovo preventivo
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        ) : null}
      </header>

      <section className="grid gap-4 md:grid-cols-5">
        <MetricCard
          label="Visibili"
          value={visibleCounts.total}
          help="Schede nei filtri attuali."
          tone="cyan"
          icon={<FileText className="h-4 w-4" />}
        />
        <MetricCard
          label="Da fare"
          value={visibleCounts.todo}
          help="Richieste da richiamare o seguire nei filtri attuali."
          tone="amber"
          icon={<Clock3 className="h-4 w-4" />}
        />
        <MetricCard
          label="Da eseguire"
          value={visibleCounts.confirmed}
          help="Confermate nei filtri attuali."
          tone="emerald"
          icon={<CheckCircle2 className="h-4 w-4" />}
        />
        <MetricCard
          label="Passate"
          value={counts.pastOpen}
          help="Date passate non archiviate."
          tone="amber"
          icon={<Archive className="h-4 w-4" />}
        />
        <MetricCard
          label="Pax"
          value={visibleCounts.guests}
          help="Coperti delle schede visibili."
          tone="sky"
          icon={<Users2 className="h-4 w-4" />}
        />
      </section>

      <section className="mt-5 rounded-2xl border border-white/10 bg-[#151512] p-4">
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
                placeholder="Cliente, telefono, data, nota, area, stato..."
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
                active={timeFilter === "work"}
                label="Da lavorare"
                count={counts.work}
                onClick={() => setTimeFilter("work")}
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
              <FilterButton
                active={timeFilter === "all"}
                label="Tutte"
                count={counts.all}
                onClick={() => setTimeFilter("all")}
              />
            </div>
          </div>
        </div>
      </section>

      {loading ? (
        <div className="mt-6 rounded-2xl border border-white/10 bg-white/[0.035] p-6 text-sm text-slate-400">
          Caricamento agenda eventi…
        </div>
      ) : loadError ? (
        <div className="mt-6 rounded-2xl border border-rose-500/25 bg-rose-500/10 p-6 text-sm text-rose-100">
          <div className="inline-flex items-center gap-2">
            <AlertTriangle className="h-4 w-4" />
            {loadError}
          </div>
        </div>
      ) : viewMode === "calendar" ? (
        <section className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-[2fr,1fr]">
          <CalendarMonthView
            rows={calendarRows}
            cursor={calendarCursor}
            selectedDate={selectedCalendarDate}
            onSelectDate={selectCalendarDate}
            onPrevMonth={goToPrevMonth}
            onNextMonth={goToNextMonth}
            onToday={goToToday}
          />

        <SelectedDayPanel
          selectedDate={selectedCalendarDate}
          rows={calendarRows}
        />
        </section>
      ) : (
        <>
          <section className="mt-5 grid gap-4 lg:grid-cols-2 xl:grid-cols-4">
            {BOARD_COLUMNS.map((column) => (
              <BoardColumn
                key={column.lane}
                column={column}
                rows={rowsByLane[column.lane]}
                expandedIds={expandedIds}
                onToggleCard={toggleCard}
              />
            ))}
          </section>

          {rowsByLane.archived.length ? (
            <section className="mt-5 overflow-hidden rounded-2xl border border-slate-400/15 bg-slate-500/[0.045]">
              <div className="h-1.5 w-full bg-slate-400" />
              <div className="p-4">
                <div className="mb-4 flex items-center justify-between gap-3">
                  <div>
                    <div className="inline-flex items-center gap-2 text-[11px] font-black uppercase tracking-[0.18em] text-slate-300">
                      <Archive className="h-3.5 w-3.5" />
                      Archivio
                    </div>
                    <p className="mt-1 text-sm text-slate-500">
                      Schede chiuse o annullate, separate dal lavoro aperto.
                    </p>
                  </div>
                  <div className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-sm font-black text-slate-300">
                    {rowsByLane.archived.length}
                  </div>
                </div>

                <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                  {rowsByLane.archived.map((item) => (
                    <InquiryCard
                      key={item.id}
                      item={item}
                      expanded={expandedIds.has(item.id)}
                      onToggle={() => toggleCard(item.id)}
                    />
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
