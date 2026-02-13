// =========================
// BLOCK 1/6
// app/admin/cockpit-live/page.tsx
// =========================

"use client";

import React, {useEffect, useCallback, useMemo, useRef, useState} from "react";
import { useRouter } from "next/navigation";
import { createPortal } from "react-dom";
import { supabaseBrowser } from "@/lib/supabase/browser";
import dynamic from 'next/dynamic'
import { useRestaurantStore } from "@/lib/store";
import {
  Users,
  Clock,
  RefreshCw,
  AlertTriangle,
  X,
  Wifi,
  WifiOff,
  Download,
  Brain,
  Eye,
  EyeOff,
  MessageCircle,
  Receipt,
  CreditCard,
  BadgeCheck,
  BadgeX,
  Flame,
  Timer,
  TrendingUp,
  Layers,
  Rocket,
  Sparkles,
  ShieldAlert,
  CloudRain,
  Thermometer,
  BookmarkPlus,
  BookmarkMinus,
  Activity,
  Cloud,
  Sun,
} from "lucide-react";

import type {
  CockpitLiveSnapshot,
  CockpitTableItem,
} from "@/lib/realtime/realtime-cockpit";

// ========================================================
// ERROR BOUNDARY
// ========================================================

interface ErrorBoundaryState {
  hasError: boolean;
  error?: Error;
}

class CockpitErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error("❌ [COCKPIT ERROR]", error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="min-h-screen bg-gradient-to-b from-slate-950 via-slate-950 to-slate-900 text-slate-50 px-4 sm:px-6 py-6 flex items-center justify-center">
          <div className="max-w-md rounded-3xl border border-rose-400/60 bg-rose-950/30 p-8 shadow-[0_0_30px_rgba(244,63,94,0.45)]">
            <div className="flex items-start gap-4">
              <AlertTriangle className="w-6 h-6 text-rose-300 flex-shrink-0 mt-1" />
              <div>
                <h2 className="text-lg font-semibold text-rose-200 mb-2">
                  Errore Cockpit
                </h2>
                <p className="text-sm text-rose-100/80 mb-4">
                  {this.state.error?.message || "Qualcosa è andato storto."}
                </p>
                <button
                  onClick={() => window.location.reload()}
                  className="inline-flex items-center gap-2 rounded-lg border border-rose-400/60 bg-rose-950/50 px-4 py-2 text-sm font-medium text-rose-100 hover:bg-rose-500/10 transition shadow-[0_0_18px_rgba(244,63,94,0.25)]"
                >
                  <RefreshCw className="w-4 h-4" />
                  Ricarica pagina
                </button>
              </div>
            </div>
          </div>
        </main>
      );
    }

    return this.props.children;
  }
}

// ========================================================
// SUPABASE (CLIENT)
// ========================================================

const supabase = supabaseBrowser();

// ========================================================
// TYPES & CONSTANTS
// ========================================================

type ToastLevel = "ok" | "warn" | "error";
type TableState = "FREE" | "OCCUPIED" | "ARRIVING" | "RESERVED" | "BLOCKED" | "OTHER";
type TableFilter = "ALL" | "FREE" | "OCCUPIED" | "ARRIVING" | "RESERVED" | "BLOCKED" | "LONG";

type Toast = { message: string; level: ToastLevel };

interface TableNote {
  tableId: string;
  text: string;
  createdAt: string;
}

type PosTableStateRow = {
  table_id: string;
  restaurant_id?: string;
  has_order: boolean;
  last_order_at: string | null;
  ticket_id: string | null;
  amount: number | null;
  paid: boolean;
  paid_at?: string | null;
  source?: string | null;
  note?: string | null;
  updated_at?: string | null;
};

// ✅ PATCH: NotifyChannels deve riflettere il DB reale.
// - cockpit: boolean
// - whatsapp: boolean (può diventare oggetto in futuro, ma ora basta boolean)
// - telegram: oggetto con enabled/chat_id/bot_token + cooldown opzionali
type TelegramNotifyConfig = {
  enabled?: boolean | null;
  chat_id?: string | null;
  bot_token?: string | null;
  cooldown_info_sec?: number | null;
  cooldown_warn_sec?: number | null;
  cooldown_critical_sec?: number | null;
};

type WhatsAppNotifyConfig =
  | boolean
  | {
      enabled?: boolean | null;
      phone?: string | null;
    };

type NotifyChannels = {
  cockpit?: boolean;
  telegram?: boolean | TelegramNotifyConfig;
  whatsapp?: WhatsAppNotifyConfig;
};

type DirectorTestState = {
  status: "idle" | "loading" | "ok" | "onboarding" | "error";
  onboarding_url?: string | null;
  sent_at?: string | null;
  message?: string | null;
  raw?: JSON | null;
};

type RestaurantAiConfig = {
  late_grace_min: number;
  no_show_min: number;
  release_table_min: number;
  long_occ_min: number;
  notify_channels: NotifyChannels;
};

type AiAlertsLogInsert = {
  restaurant_id: string;
  alert_type: "NOSHOW" | "LATE" | "QUEUE_CRITICAL";
  reservation_id?: string | null;
  table_id?: string | null;
  severity?: "warn" | "danger" | "critical" | null;
  message?: string | null;
  action_taken?: string | null;
  outcome?: string | null;
};

// ✅ PATCH: default coerente con DB (telegram oggetto, whatsapp boolean)
const DEFAULT_AI_CONFIG: RestaurantAiConfig = {
  late_grace_min: 15,
  no_show_min: 30,
  release_table_min: 30,
  long_occ_min: 110,
  notify_channels: {
    cockpit: true,
    telegram: { enabled: true, chat_id: null, bot_token: null },
    whatsapp: true,
  },
};

const SERVICE_QUEUE_THRESHOLDS = { warn: 10, danger: 20, critical: 30 } as const;

const LS_KEYS = {
  notes: "cockpit_notes",
  bookmarks: "cockpit_bookmarks",
  prefs: "cockpit_prefs_v4",
};

// ========================================================
// UI THEME
// ========================================================

const UI = {
  shipBg:
    "bg-[radial-gradient(1400px_circle_at_18%_10%,rgba(34,211,238,0.14),transparent_55%),radial-gradient(1100px_circle_at_86%_90%,rgba(168,85,247,0.12),transparent_60%)]",
  glass:
    "bg-black/22 backdrop-blur-xl border border-white/10 shadow-[0_0_0_1px_rgba(255,255,255,0.03),0_18px_60px_rgba(0,0,0,0.55)]",
};

// ========================================================
// NEON THEMES
// ========================================================

const AREA_THEMES = [
  {
    panelBg:
      "bg-[radial-gradient(1200px_circle_at_18%_0%,rgba(34,211,238,0.30),transparent_55%),radial-gradient(900px_circle_at_82%_100%,rgba(168,85,247,0.22),transparent_60%)]",
    edge: "border-cyan-400/25",
    cardTint:
      "bg-[radial-gradient(900px_circle_at_15%_15%,rgba(34,211,238,0.34),transparent_55%),radial-gradient(700px_circle_at_85%_90%,rgba(168,85,247,0.26),transparent_60%)]",
  },
  {
    panelBg:
      "bg-[radial-gradient(1200px_circle_at_18%_0%,rgba(163,230,53,0.26),transparent_55%),radial-gradient(900px_circle_at_82%_100%,rgba(34,211,238,0.18),transparent_60%)]",
    edge: "border-lime-400/25",
    cardTint:
      "bg-[radial-gradient(900px_circle_at_15%_15%,rgba(163,230,53,0.30),transparent_55%),radial-gradient(700px_circle_at_85%_90%,rgba(34,211,238,0.22),transparent_60%)]",
  },
  {
    panelBg:
      "bg-[radial-gradient(1200px_circle_at_18%_0%,rgba(236,72,153,0.24),transparent_55%),radial-gradient(900px_circle_at_82%_100%,rgba(139,92,246,0.22),transparent_60%)]",
    edge: "border-fuchsia-400/25",
    cardTint:
      "bg-[radial-gradient(900px_circle_at_15%_15%,rgba(236,72,153,0.28),transparent_55%),radial-gradient(700px_circle_at_85%_90%,rgba(139,92,246,0.26),transparent_60%)]",
  },
  {
    panelBg:
      "bg-[radial-gradient(1200px_circle_at_18%_0%,rgba(251,191,36,0.22),transparent_55%),radial-gradient(900px_circle_at_82%_100%,rgba(34,211,238,0.16),transparent_60%)]",
    edge: "border-amber-300/25",
    cardTint:
      "bg-[radial-gradient(900px_circle_at_15%_15%,rgba(251,191,36,0.26),transparent_55%),radial-gradient(700px_circle_at_85%_90%,rgba(34,211,238,0.20),transparent_60%)]",
  },
  {
    panelBg:
      "bg-[radial-gradient(1200px_circle_at_18%_0%,rgba(244,63,94,0.22),transparent_55%),radial-gradient(900px_circle_at_82%_100%,rgba(34,211,238,0.14),transparent_60%)]",
    edge: "border-rose-400/25",
    cardTint:
      "bg-[radial-gradient(900px_circle_at_15%_15%,rgba(244,63,94,0.26),transparent_55%),radial-gradient(700px_circle_at_85%_90%,rgba(34,211,238,0.18),transparent_60%)]",
  },
  {
    panelBg:
      "bg-[radial-gradient(1200px_circle_at_18%_0%,rgba(56,189,248,0.20),transparent_55%),radial-gradient(900px_circle_at_82%_100%,rgba(148,163,184,0.14),transparent_60%)]",
    edge: "border-sky-400/20",
    cardTint:
      "bg-[radial-gradient(900px_circle_at_15%_15%,rgba(56,189,248,0.22),transparent_55%),radial-gradient(700px_circle_at_85%_90%,rgba(148,163,184,0.16),transparent_60%)]",
  },
];

// ========================================================
// HELPERS
// ========================================================

function getLocalISODate() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function addDaysISODate(dateISO: string, days: number) {
  const base = String(dateISO || getLocalISODate());
  const d = new Date(base + "T12:00:00");
  d.setDate(d.getDate() + asNumber(days, 0));
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function parseHHMMToMinutes(s: string | null | undefined): number | null {
  if (!s) return null;
  const raw = String(s).trim();
  if (!raw) return null;

  const m = raw.match(/^(\d{1,2})(?::|\.| h)(\d{2})?(?::\d{2})?$/i);
  if (!m) return null;

  const hh = Number(m[1]);
  const mm = m[2] ? Number(m[2]) : 0;

  if (!Number.isFinite(hh) || !Number.isFinite(mm)) return null;
  if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return null;

  return hh * 60 + mm;
}

function localDateAtMinutes(dateISO: string, minutes: number) {
  const [yy, mm, dd] = dateISO.split("-").map((x) => Number(x));
  const d = new Date(yy, (mm || 1) - 1, dd || 1, 0, 0, 0, 0);
  d.setMinutes(minutes);
  return d;
}

function formatTime(ts: string | null | undefined) {
  if (!ts) return "n/d";
  return new Date(ts).toLocaleTimeString("it-IT", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatDateItalian(dateISO: string, weekday?: string | null) {
  const safeISO = String(dateISO || getLocalISODate());
  const d = new Date(safeISO + "T12:00:00");
  const formatted = d.toLocaleDateString("it-IT", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const wd = String(weekday || "").trim();
  return wd ? `${wd} ${formatted}` : formatted;
}

function safeStr(v: unknown, maxLen = 800): string {
  const s = String(v ?? "").trim().replace(/\s+/g, " ");
  if (!s) return "";
  return s.length > maxLen ? s.slice(0, maxLen - 1).trimEnd() + "…" : s;
}

function safeLower(v: string | null | undefined) {
  return (v || "").trim().toLowerCase();
}

function minutesSince(iso: string | null | undefined) {
  if (!iso) return 0;
  const t = new Date(iso).getTime();
  if (!t) return 0;
  return Math.max(0, Math.round((Date.now() - t) / 60000));
}

function asNumber(v: unknown, fallback = 0) {
  return typeof v === "number" && Number.isFinite(v) ? v : fallback;
}

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}

function playSound(type: "success" | "warning" | "error") {
  try {
    const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();

    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);

    const freq = type === "success" ? 880 : type === "warning" ? 620 : 420;
    oscillator.frequency.value = freq;
    gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.18);

    oscillator.start(audioContext.currentTime);
    oscillator.stop(audioContext.currentTime + 0.18);
  } catch {
    // no audio
  }
}

function hashStr(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

function pickAreaTheme(area: string) {
  const idx = hashStr((area || "nd").toLowerCase()) % AREA_THEMES.length;
  return AREA_THEMES[idx];
}

function deriveTableState(status: string | null | undefined): TableState {
  const s = safeLower(status);
  if (!s) return "OTHER";

  // Priority: ARRIVING > RESERVED > others
  if (s.includes("arriv") || s === "arriving") return "ARRIVING";
  // FREE
  if (
    s === "free" ||
    s === "available" ||
    s === "libero" ||
    s === "open" ||
    s === "vacant" ||
    s === "vuoto"
  ) {
    return "FREE";
  }

  // OCCUPIED
  if (
    s === "occupied" ||
    s === "busy" ||
    s === "seated" ||
    s === "sitting" ||
    s === "serving" ||
    s === "in_service" ||
    s === "in service" ||
    s === "occupato"
  ) {
    return "OCCUPIED";
  }

  // ARRIVING
  if (
    s === "arriving" ||
    s === "arrivo" ||
    s === "in_arrival" ||
    s === "in arrival" ||
    s === "coming" ||
    s === "arriva"
  ) {
    return "ARRIVING";
  }

  // RESERVED
  if (
    s === "reserved" ||
    s === "prenotato" ||
    s === "hold" ||
    s === "holding" ||
    s === "blocked_reserved" ||
    s === "booked"
  ) {
    return "RESERVED";
  }

  // BLOCKED
  if (
    s === "blocked" ||
    s === "out" ||
    s === "out_of_service" ||
    s === "out of service" ||
    s === "maintenance" ||
    s === "chiuso" ||
    s === "disabled"
  ) {
    return "BLOCKED";
  }

  // fallback sicuro (fix TS2366)
  return "OTHER";
}


// ========================================================
// ARRIVING / RESERVED derivation (auto, time-based)
// ========================================================

const ARRIVING_WINDOW_MIN = 10;
const ARRIVING_GRACE_AFTER_MIN = 5;

function reservationDateISOOf(r: any, fallbackISO: string) {
  const pick =
    r?.date ??
    r?.reservation_date ??
    r?.reservationDate ??
    r?.reservation_date_iso ??
    r?.date_iso ??
    r?.dateISO ??
    r?.service_date ??
    r?.serviceDate ??
    r?.day ??
    r?.booked_date ??
    r?.bookedDate ??
    r?.start_date ??
    r?.startDate ??
    r?.reservation_at ??
    r?.starts_at ??
    r?.start_at ??
    r?.datetime ??
    r?.date_time ??
    "";

  const raw = String(pick || "").trim();
  if (!raw) return fallbackISO;

  // "YYYY-MM-DD..."
  const m = raw.match(/^(\d{4}-\d{2}-\d{2})/);
  if (m) return m[1];

  const d = new Date(raw);
  if (!Number.isNaN(d.getTime())) {
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd}`;
  }

  return fallbackISO;
}

function minutesUntilReservation(r: any, fallbackDateISO: string, now: Date) {
  const t = reservationTimeOf(r);
  const mins = parseHHMMToMinutes(t);
  if (mins == null) return null;

  const dateISO = reservationDateISOOf(r, fallbackDateISO);
  const dt = localDateAtMinutes(dateISO, mins);
  return Math.floor((dt.getTime() - now.getTime()) / 60000);
}

function tableHasReservationSignal(table: any) {
  const rid = String(
    table?.current_reservation_id ||
      table?.guest_reservation_id ||
      table?.reservation_id ||
      ""
  ).trim();
  const t = String(table?.guest_time || table?.time || "").trim();
  const n = String(table?.guest_name || table?.customer_name || "").trim();
  return Boolean(rid || t || n);
}

function deriveTableStateSmart(
  table: any,
  feed: any[],
  now: Date,
  todayISO: string
): { state: TableState; minutesToRes: number | null; reservation: any | null } {
  const base = deriveTableState(table?.status);

  // OCCUPIED / OFFLINE win, we only decorate when not seated yet
  if (base === "OCCUPIED" || base === "BLOCKED") {
    return { state: base, minutesToRes: null, reservation: null };
  }

  const candidates = Array.isArray(feed) ? feed : [];

  let r = findReservationForTable(table, candidates);

  // Soft fallback only if table already has meaningful fields
  if (!r && tableHasReservationSignal(table)) {
    r = reservationLikeFromTable(table, null);
  }

  const hasRes = Boolean(r && (reservationTimeOf(r) || reservationIdOf(r)));

  const minsToRes = hasRes ? minutesUntilReservation(r, todayISO, now) : null;

  let st: TableState = base;

  // If there is a future booking linked to the table, treat as RESERVED by default
  if (hasRes) {
    if (st === "FREE" || st === "OTHER") st = "RESERVED";
  }

  // Auto "ARRIVING" when within window
  if (
    hasRes &&
    r &&
    !isCancelledReservation(r) &&
    !isCheckedInReservation(r) &&
    minsToRes != null &&
    minsToRes >= -ARRIVING_GRACE_AFTER_MIN && minsToRes <= ARRIVING_WINDOW_MIN
  ) {
    st = "ARRIVING";
  }

  // Respect explicit ARRIVING/RESERVED status from DB if present
  if (base === "ARRIVING") st = "ARRIVING";
  if (base === "RESERVED" && st !== "ARRIVING") st = "RESERVED";

  return { state: st, minutesToRes: minsToRes, reservation: hasRes ? r : null };
}

function accentRgbForTableState(st: TableState) {
  switch (st) {
    case "FREE":
      return "34 197 94"; // emerald-500
    case "OCCUPIED":
      return "59 130 246"; // blue-500
    case "ARRIVING":
      return "245 158 11"; // amber-500
    case "RESERVED":
      return "56 189 248"; // sky-400
    case "BLOCKED":
      return "148 163 184"; // slate-400
    default:
      return "148 163 184";
  }
}
// =========================
// BLOCK 2/6
// =========================

// ========================================================
// TABLE INTELLIGENCE (robust helpers)
// ========================================================

function stableTableSignature(t: any) {
  return [
    String(t?.id ?? ""),
    String(t?.status ?? ""),
    String(t?.table_label ?? t?.table_number ?? ""),
    String(t?.area_name ?? t?.area ?? ""),
    String(t?.guest_name ?? t?.customer_name ?? ""),
    String(t?.guest_pax ?? t?.pax ?? ""),
    String(t?.fully_seated ?? ""),
    String(t?.check_in_time ?? t?.checkInAt ?? t?.check_in_at ?? ""),
    String(
      t?.current_reservation_id ??
        t?.reservation_id ??
        t?.guest_reservation_id ??
        ""
    ),
  ].join("|");
}

function findReservationForTable(table: any, candidates: any[]) {
  const list = Array.isArray(candidates) ? candidates : [];
  if (!table) return null;

  const tableResId = String(
    table?.current_reservation_id ||
      table?.guest_reservation_id ||
      table?.reservation_id ||
      ""
  ).trim();

  if (tableResId) {
    const foundById = list.find((r: any) => reservationIdOf(r) === tableResId);
    if (foundById) return foundById;
  }

  const tName = safeLower(table?.guest_name || table?.customer_name || "");
  const tTime = String(table?.guest_time || table?.time || "").trim();

  if (!tName && !tTime) return null;

  const soft = list.find((r: any) => {
    const rName = safeLower(reservationNameOf(r));
    const rTime = reservationTimeOf(r);
    if (tName && rName && !rName.includes(tName) && !tName.includes(rName))
      return false;
    if (tTime && rTime && tTime !== rTime) return false;
    return true;
  });

  return soft || null;
}

function reservationLikeFromTable(table: any, snapshot: any) {
  if (!table) return null;

  // snapshot è un fallback (es: payload realtime / snapshot POS) quando il tavolo non ha campi completi
  const rid = String(
    table?.current_reservation_id ||
      table?.guest_reservation_id ||
      table?.reservation_id ||
      snapshot?.reservation_id ||
      snapshot?.id ||
      ""
  ).trim();

  const name = String(
    table?.guest_name ||
      table?.customer_name ||
      snapshot?.guest_name ||
      snapshot?.customer_name ||
      snapshot?.name ||
      "Ospite"
  ).trim();

  const phone = String(
    table?.guest_phone || table?.phone || snapshot?.guest_phone || snapshot?.phone || ""
  ).trim();

  const pax = asNumber(
    table?.guest_pax ??
      table?.pax ??
      snapshot?.guest_pax ??
      snapshot?.pax ??
      snapshot?.guests_count ??
      0,
    0
  );

  const time = String(
    table?.guest_time ||
      table?.time ||
      snapshot?.guest_time ||
      snapshot?.time ||
      snapshot?.start_time ||
      ""
  ).trim();

  return {
    id: rid || null,
    name: name || "Ospite",
    phone,
    pax,
    time,
  };
}

function uiTableStateLabel(st: TableState) {
  if (st === "FREE") return "LIBERO";
  if (st === "OCCUPIED") return "IN SALA";
  if (st === "ARRIVING") return "IN ARRIVO";
  if (st === "RESERVED") return "PRENOTATO";
  if (st === "BLOCKED") return "OFFLINE";
  return "ALTRO";
}

function isCancelledReservation(r: any) {
  const s = safeLower(r?.status || r?.reservation_status || "");
  return (
    s.includes("cancell") ||
    s.includes("cancel") ||
    s.includes("annull") ||
    s === "deleted"
  );
}

function isCheckedInReservation(r: any) {
  if (r?.checkInAt || r?.check_in_at || r?.check_in_time) return true;
  const s = safeLower(r?.status || r?.reservation_status || "");
  return s.includes("check") || s.includes("arrivat") || s.includes("seated");
}

function reservationIdOf(r: any) {
  return String(
    r?.reservationId || r?.reservation_id || r?.id || r?.uuid || ""
  ).trim();
}

function reservationTimeOf(r: any) {
  const pick =
    r?.time ??
    r?.bookedTime ??
    r?.booked_time ??
    r?.reservation_time ??
    r?.reservationTime ??
    r?.start_time ??
    r?.startTime ??
    r?.slot_time ??
    r?.slotTime ??
    r?.time_hhmm ??
    r?.hhmm ??
    r?.hour ??
    r?.when ??
    r?.reservation_at ??
    r?.starts_at ??
    r?.start_at ??
    r?.start_datetime ??
    r?.datetime ??
    r?.date_time ??
    r?.start_ts ??
    "";

  const v = pick;

  // Normalize to "HH:MM"
  const pad2 = (n: number) => String(n).padStart(2, "0");

  // numbers: treat as minutes since midnight (0..1439) or HHMM (e.g. 1830)
  if (typeof v === "number" && Number.isFinite(v)) {
    const n = Math.trunc(v);
    if (n >= 0 && n <= 1439) return `${pad2(Math.floor(n / 60))}:${pad2(n % 60)}`;
    if (n >= 0 && n <= 2359) return `${pad2(Math.floor(n / 100))}:${pad2(n % 100)}`;
  }

  // Dates
  if (v instanceof Date && !Number.isNaN(v.getTime())) {
    return `${pad2(v.getHours())}:${pad2(v.getMinutes())}`;
  }

  const s = String(v || "").trim();
  if (!s) return "";

  // ISO datetime or date-like string
  const d = new Date(s);
  if (!Number.isNaN(d.getTime()) && (s.includes("T") || s.includes("-") || s.includes("/"))) {
    return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  }

  // "HH:MM", "HH.MM", "HH h MM", "HH:MM:SS"
  let m = s.match(/^(\d{1,2})\s*(?:[:.h]|\s)\s*(\d{2})(?::\d{2})?.*$/i);
  if (m) {
    const hh = Number(m[1]);
    const mm = Number(m[2]);
    if (Number.isFinite(hh) && Number.isFinite(mm) && hh >= 0 && hh <= 23 && mm >= 0 && mm <= 59) {
      return `${pad2(hh)}:${pad2(mm)}`;
    }
  }

  // "HHMM" (e.g. "1830")
  m = s.match(/^(\d{1,2})(\d{2})$/);
  if (m) {
    const hh = Number(m[1]);
    const mm = Number(m[2]);
    if (Number.isFinite(hh) && Number.isFinite(mm) && hh >= 0 && hh <= 23 && mm >= 0 && mm <= 59) {
      return `${pad2(hh)}:${pad2(mm)}`;
    }
  }

  // fallback: return as-is (better than empty, still visible in chip)
  return s;
}

function reservationNameOf(r: any) {
  return String(
    r?.name || r?.customer_name || r?.guest_name || r?.fullname || "Ospite"
  ).trim();
}

function reservationPaxOf(r: any) {
  const p = r?.pax ?? r?.guest_pax ?? r?.people ?? r?.covers ?? 0;
  return asNumber(p, 0);
}

function serviceQueueStyle(minutes: number) {
  if (minutes >= SERVICE_QUEUE_THRESHOLDS.critical) {
    return {
      border: "border-rose-400/75",
      bg: "bg-rose-950/30",
      glow: "shadow-[0_0_22px_rgba(244,63,94,0.45)]",
      badge: "bg-rose-500/15 border-rose-400/60 text-rose-100",
      icon: <Flame className="w-4 h-4 text-rose-200" />,
      level: "critical" as const,
    };
  }
  if (minutes >= SERVICE_QUEUE_THRESHOLDS.danger) {
    return {
      border: "border-orange-400/75",
      bg: "bg-orange-950/25",
      glow: "shadow-[0_0_22px_rgba(251,146,60,0.38)]",
      badge: "bg-orange-500/15 border-orange-400/60 text-orange-100",
      icon: <AlertTriangle className="w-4 h-4 text-orange-200" />,
      level: "danger" as const,
    };
  }
  if (minutes >= SERVICE_QUEUE_THRESHOLDS.warn) {
    return {
      border: "border-amber-300/75",
      bg: "bg-amber-950/20",
      glow: "shadow-[0_0_14px_rgba(251,191,36,0.22)]",
      badge: "bg-amber-500/15 border-amber-300/60 text-amber-100",
      icon: <Timer className="w-4 h-4 text-amber-200" />,
      level: "warn" as const,
    };
  }
  return {
    border: "border-emerald-400/60",
    bg: "bg-slate-900/65",
    glow: "shadow-[0_0_14px_rgba(16,185,129,0.18)]",
    badge: "bg-emerald-500/12 border-emerald-400/50 text-emerald-100",
    icon: <BadgeCheck className="w-4 h-4 text-emerald-200" />,
    level: "ok" as const,
  };
}

function toastStyle(level: ToastLevel) {
  if (level === "ok")
    return "border-emerald-400/65 bg-emerald-950/25 text-emerald-100 shadow-[0_0_18px_rgba(16,185,129,0.22)]";
  if (level === "warn")
    return "border-amber-300/70 bg-amber-950/25 text-amber-100 shadow-[0_0_18px_rgba(251,191,36,0.20)]";
  return "border-rose-400/70 bg-rose-950/30 text-rose-100 shadow-[0_0_20px_rgba(244,63,94,0.25)]";
}

// ========================================================
// UI PIECES
// ========================================================





function ToastBar({
  message,
  level,
  onClose,
}: {
  message: string;
  level: ToastLevel;
  onClose: () => void;
}) {
  return (
    <div className="fixed top-4 right-4 z-[9999] animate-in fade-in slide-in-from-right-4 duration-200">
      <div className={`rounded-2xl border px-4 py-3 text-xs ${toastStyle(level)}`}>
        <div className="flex items-start gap-3">
          <div className="flex-1">{message}</div>
          <button
            type="button"
            onClick={onClose}
            className="text-[10px] text-slate-200/80 hover:text-white transition"
            aria-label="Chiudi toast"
          >
            ✕
          </button>
        </div>
      </div>
    </div>
  );
}

function HUDChip({
  text,
  cls,
  icon,
  title,
}: {
  text: string;
  cls: string;
  icon?: React.ReactNode;
  title?: string;
}) {
  return (
    <span
      title={title}
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-1 text-[10px] ${cls}`}
    >
      {icon ? <span className="shrink-0">{icon}</span> : null}
      <span className="tabular-nums">{text}</span>
    </span>
  );
}
// =========================
// BLOCK 2/6
// =========================

// ========================================================
// AI MODAL (lazy-loaded)
// ========================================================

const AIAnalysisModal = dynamic(
  () => import('@/components/cockpit/ai-analysis-modal').then((m) => m.AIAnalysisModal),
  { ssr: false, loading: () => null }
)

const AnimatedNumber = dynamic(
  () => import('@/components/cockpit/kpi-widgets').then((m) => m.AnimatedNumber),
  {
    ssr: false,
    loading: () => (
      <span
        className="inline-block h-6 w-10 rounded-xl bg-white/10 align-middle motion-reduce:animate-none animate-pulse"
        aria-hidden="true"
      />
    ),
  }
)

const KPISkeleton = dynamic(
  () => import('@/components/cockpit/kpi-widgets').then((m) => m.KPISkeleton),
  {
    ssr: false,
    loading: () => (
      <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
        <div className="mb-3 flex items-center justify-between">
          <div className="h-4 w-28 rounded-full bg-white/10" />
          <div className="h-4 w-16 rounded-full bg-white/10" />
        </div>
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={`kpi-skel-fallback-${i}`} className="flex items-center justify-between">
              <div className="h-3 w-36 rounded-full bg-white/10" />
              <div className="h-6 w-14 rounded-xl bg-white/10" />
            </div>
          ))}
        </div>
      </div>
    ),
  }
)


function WeatherBadge2030({
  status,
  forecast,
  todayRow,
}: {
  status: "ok" | "missing" | "disabled";
  forecast: any[];
  todayRow: any | null;
}) {
  if (status === "disabled") return null;

  const rows = Array.isArray(forecast) ? forecast.slice(0, 3) : [];
  const has = status === "ok" && rows.length > 0;

  const labelFor = (i: number) => (i === 0 ? "Oggi" : i === 1 ? "Domani" : "Dopodomani");

  const mainForecast = rows[0] || null;
  const main = todayRow || mainForecast;
  const mainTemp = (main?.current_temperature ?? main?.temperature) as number | null;
  const mainCode = (main?.current_weather_code ?? main?.weather_code) as string | number | null;
  const mainObservedAt = safeStr(main?.current_observed_at, 64) || null;
  const mainObservedLabel = mainObservedAt ? formatTime(mainObservedAt) : null;
  const mainRain = asNumber((mainForecast ?? main)?.rain_percentage, 0);

  const getWeatherIcon = (code: string | number | null, rain: number) => {
    const s = String(code ?? "").toLowerCase();
    if (rain >= 0.2 || s.includes("rain") || s.includes("shower") || s.includes("storm")) return <CloudRain className="w-5 h-5" />;
    if (s.includes("clear") || s.includes("sun")) return <Sun className="w-5 h-5" />;
    if (code == null || s === "") return <Thermometer className="w-5 h-5" />;
    return <Cloud className="w-5 h-5" />;
  };

  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 flex items-center justify-between gap-4">
      <div className="min-w-[190px]">
        <div className="text-[10px] uppercase tracking-wide text-slate-400">Meteo</div>

        <div className="mt-1 flex items-center gap-2">
          {getWeatherIcon(mainCode, mainRain)}

          <div className="text-sm font-semibold text-slate-100 tabular-nums">
            {has ? `${mainTemp ?? "?"}°` : "n/d"}
          </div>

          <div className="text-[11px] text-slate-300">
            {has ? (
              <>
                Pioggia <span className="tabular-nums">{Math.round(mainRain)}%</span>{mainObservedLabel ? (<> · Ora <span className="tabular-nums">{mainObservedLabel}</span></>) : null}
              </>
            ) : (
              <span className="text-slate-400">Nessun dato (integrazione non alimentata)</span>
            )}
          </div>
        </div>

        {has ? (
          <div className="mt-1 text-[11px] text-slate-400">
            Impatto stimato:{" "}
            <span className="text-slate-200 tabular-nums">
              {main?.expected_occupancy_impact ?? "n/d"}
            </span>
          </div>
        ) : null}
      </div>

      {/* mini forecast */}
      <div className="flex flex-wrap gap-2 justify-end">
        {(rows.length ? rows : [null, null, null]).slice(0, 3).map((r: any, idx: number) => {
          const rain = asNumber(r?.rain_percentage, 0);
          const temp = idx === 0 ? (mainTemp ?? r?.temperature ?? "-") : (r?.temperature ?? "-");
          return (
            <div
              key={(r?.date || "x") + "_" + idx}
              className="rounded-xl border border-white/10 bg-black/20 px-3 py-2 min-w-[128px]"
            >
              <div className="text-[10px] uppercase text-slate-500">{labelFor(idx)}</div>
              <div className="mt-1 flex items-center gap-2">
                {r ? (
                  rain >= 40 ? (
                    <CloudRain className="w-3.5 h-3.5 text-sky-200" />
                  ) : (
                    <Thermometer className="w-3.5 h-3.5 text-slate-200" />
                  )
                ) : (
                  <Thermometer className="w-3.5 h-3.5 text-slate-500" />
                )}

                <div className="text-sm font-semibold text-slate-100 tabular-nums">{temp}°</div>
                <div className="text-[11px] text-slate-300 tabular-nums">{r ? `${rain}%` : "-"}</div>
                {idx === 0 && mainObservedLabel ? (
                  <div className="text-[10px] text-slate-400 tabular-nums">Ora {mainObservedLabel}</div>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ========================================================
// DIRECTOR PANEL (UI)
// ========================================================

function DirectorPanelModal({
  open,
  restaurantId,
  channels,
  setChannels,
  onClose,
  onSendTest,
  testState,
  disabled,
}: {
  open: boolean;
  restaurantId: string | null;
  channels: NotifyChannels;
  setChannels: React.Dispatch<React.SetStateAction<NotifyChannels>>;
  onClose: () => void;
  onSendTest: (opts?: { force?: boolean }) => void; // ✅ PATCH: support force=1
  testState: DirectorTestState | null;
  disabled?: boolean;
}) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return;

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };

    // blocca scroll sotto
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  // Director 2030: Decision Cards (read + quick close)
type DirectorCardStatus = "open" | "ack" | "done" | "dismissed";

type DirectorCardRow = {
  id: string;
  restaurant_id?: string;
  status: DirectorCardStatus;
  priority: number | null;
  title: string | null;
  summary: string | null;
  dedup_key: string | null;
  evidence_json?: unknown;
  cta_json?: unknown;
  created_at: string;
};

type DirectorStateRow = {
  restaurant_id?: string;
  scope: string;
  version: number | null;
  last_event_at: string | null;
  state_json: unknown;
  updated_at: string;
};

const [tab, setTab] = useState<"cards" | "notify">("cards");
const [cards, setCards] = useState<DirectorCardRow[]>([]);
const [directorState, setDirectorState] = useState<DirectorStateRow | null>(null);
const [cardsLoading, setCardsLoading] = useState(false);
const [cardsError, setCardsError] = useState<string | null>(null);
const [refreshNonce, setRefreshNonce] = useState(0);

// ✅ stato “collegato Telegram” letto dal DB (restaurant_ai_config.notify_channels.telegram.chat_id)
const [tgLinkedDb, setTgLinkedDb] = useState(false);
const [tgChatIdDb, setTgChatIdDb] = useState<string>("");

// -------------------------------
// UI copy helpers (no DB changes)
// -------------------------------
function humanizeCardTitle(raw: string | null | undefined): string {
  const t = String(raw ?? "").trim();
  if (!t) return "Avviso Operativo";

  const low = t.toLowerCase();

  // Linguaggio da direttore di sala, non tecnico
  if (low.includes("service queue") || low.includes("queue")) return "Tavolo fermo da troppo tempo";
  if (low.includes("long occupancy") || low.includes("permanenza lunga") || low.includes("long occ"))
    return "Tavolo occupato da troppo";
  if (low.includes("no-show")) return "Cliente in forte ritardo";
  if (low.includes("late") || low.includes("ritardo")) return "Cliente in forte ritardo";

  return t;
}

function formatDurationFromMinutes(mins: number): string {
  const m = Math.max(0, Math.round(mins));
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const mm = m % 60;
  return mm ? `${h}h ${mm}m` : `${h}h`;
}

function stripManagerNoiseLines(s: string): string {
  const lines = String(s ?? "")
    .split(/\r?\n/g)
    .map((l) => l.trim())
    .filter(Boolean);

  const out: string[] = [];
  for (const line of lines) {
    const low = line.toLowerCase();

    // NON mostrare soglie/limiti tecnici in UI
    if (low.startsWith("limiti:") || low.startsWith("soglie:")) continue;

    // Evita frasi ambigue tipo "Da quando: sono seduti" senza un orario chiaro
    if (low.startsWith("da quando:")) continue;
    if (low.includes("fully_seated_at")) continue;

    // Evita residui tecnici comuni
    if (low.includes("threshold")) continue;
    if (low.includes("queue")) {
      out.push(line.replace(/service\s*queue/gi, "servizio"));
      continue;
    }

    out.push(line);
  }

  return out.join("\n").trim();
}

function presentCardSummary(card: DirectorCardRow): string {
  const raw = String(card.summary ?? "").trim();
  if (!raw) return "";

  const titleLow = String(card.title ?? "").toLowerCase();
  const cleaned = stripManagerNoiseLines(raw);

  // Estrazioni robuste (anche se l'engine cambia wording)
  const tableMatch = cleaned.match(/\bTavolo\s+(\d+)\b/i);
  const tableNo = tableMatch?.[1] ?? null;

  const minutesMatches = [...cleaned.matchAll(/(\d+)\s*min\b/gi)]
    .map((m) => Number(m[1]))
    .filter((n) => Number.isFinite(n) && n >= 0);
  const maxMinutes = minutesMatches.length ? Math.max(...minutesMatches) : null;

  // Categorie (dinamiche, ma deterministiche in UI)
  const isTableStuck =
    titleLow.includes("service queue") ||
    titleLow.includes("queue") ||
    titleLow.includes("table") ||
    titleLow.includes("tavolo") ||
    cleaned.toLowerCase().includes("in attesa portate") ||
    cleaned.toLowerCase().includes("attesa portate");

  const isLateGuest =
    titleLow.includes("no-show") ||
    titleLow.includes("late") ||
    cleaned.toLowerCase().includes("no-show") ||
    cleaned.toLowerCase().includes("ritardo");

  // 1) Tavolo fermo / servizio bloccato
  if (isTableStuck) {
    const lines: string[] = [];

    // Se nel testo c'è "in attesa portate da X min", lo rendiamo leggibile
    if (maxMinutes != null) {
      const dur = formatDurationFromMinutes(maxMinutes);
      if (tableNo) lines.push(`Tavolo ${tableNo} fermo da ${dur}.`);
      else lines.push(`Servizio fermo da ${dur}.`);
    } else if (tableNo) {
      lines.push(`Tavolo ${tableNo} sta rallentando il servizio.`);
    } else {
      lines.push(`Un tavolo sta rallentando il servizio.`);
    }

    // Riga extra se abbiamo contesto "portate"
    if (cleaned.toLowerCase().includes("attesa portate")) {
      lines.push("In attesa portate da troppo tempo.");
    }

    // Mantieni eventuali dettagli utili (ma già ripuliti), senza duplicare
    const tail = cleaned
      .split(/\r?\n/g)
      .map((l) => l.trim())
      .filter(Boolean)
      .filter((l) => !/^tavolo\s+\d+/i.test(l))
      .filter((l) => !/(\d+)\s*min\b/i.test(l))
      .slice(0, 2)
      .join("\n");

    if (tail) lines.push(tail);

    return lines.join("\n").trim();
  }

  // 2) Cliente in ritardo / no-show
  if (isLateGuest) {
    const lines: string[] = [];
    if (maxMinutes != null) {
      lines.push(`Cliente in ritardo di ${formatDurationFromMinutes(maxMinutes)}.`);
      lines.push("Valutare riassegnazione del tavolo se necessario.");
    } else {
      lines.push("Cliente non ancora arrivato.");
    }

    return lines.join("\n").trim();
  }

  // Fallback: testo pulito, senza gergo/limiti
  let s = cleaned;

  // Piccole conversioni umane (minuti -> ore se grandi)
  s = s.replace(/(\d+)\s*min\b/gi, (_m, g1) =>
    formatDurationFromMinutes(Number(g1)),
  );

  // Terminologia “da sala”
  s = s.replaceAll("Service Queue", "Servizio");
  s = s.replaceAll("service queue", "servizio");
  s = s.replaceAll("NO-SHOW", "forte ritardo");
  s = s.replaceAll("no-show", "forte ritardo");

  return s.trim();
}


useEffect(() => {
  let alive = true;

  async function load() {
    if (!open || !restaurantId) return;
    setCardsLoading(true);
    setCardsError(null);

    try {
      const [
        { data: stateData, error: stateErr },
        { data: cardsData, error: cardsErr },
        { data: cfgData, error: cfgErr },
      ] = await Promise.all([
        supabaseBrowser()
          .from("ops_director_state")
          .select("restaurant_id,scope,version,last_event_at,state_json,updated_at")
          .eq("restaurant_id", restaurantId)
          .eq("scope", "global")
          .maybeSingle(),

        supabaseBrowser()
          .from("ops_director_cards")
          .select("id,restaurant_id,status,priority,title,summary,dedup_key,evidence_json,cta_json,created_at")
          .eq("restaurant_id", restaurantId)
          .in("status", ["open", "ack"])
          .order("priority", { ascending: false })
          .order("created_at", { ascending: false })
          .limit(24),

        supabaseBrowser()
          .from("restaurant_ai_config")
          .select("notify_channels")
          .eq("restaurant_id", restaurantId)
          .maybeSingle(),
      ]);

      if (!alive) return;

      if (stateErr) throw stateErr;
      if (cardsErr) throw cardsErr;

      if (!cfgErr) {
        const nc = (cfgData as any)?.notify_channels ?? null;
        const tg = nc && typeof nc === "object" ? (nc as any).telegram : null;
        const enabled = tg && typeof tg === "object" ? !!tg.enabled : false;
        const chatId =
          tg && typeof tg === "object" ? String(tg.chat_id || "").trim() : "";

        setTgChatIdDb(chatId);
        setTgLinkedDb(enabled && !!chatId);
      }

      setDirectorState((stateData as unknown as DirectorStateRow) ?? null);
      setCards((cardsData as unknown as DirectorCardRow[]) ?? []);
    } catch (e) {
      if (!alive) return;
      const msg = e instanceof Error ? e.message : "Errore caricamento cards";
      setCardsError(msg);
    } finally {
      if (!alive) return;
      setCardsLoading(false);
    }
  }

  void load();

  return () => {
    alive = false;
  };
}, [open, restaurantId, refreshNonce]);

useEffect(() => {
  if (!open || !restaurantId) return;

  let alive = true;
  const sb = supabaseBrowser();

  const loadCfg = async () => {
    try {
      const { data, error } = await sb
        .from("restaurant_ai_config")
        .select("notify_channels")
        .eq("restaurant_id", restaurantId)
        .maybeSingle();

      if (!alive) return;
      if (error) return;

      const nc = (data as any)?.notify_channels ?? null;
      const tg = nc && typeof nc === "object" ? (nc as any).telegram : null;
      const enabled = tg && typeof tg === "object" ? !!tg.enabled : false;
      const chatId =
        tg && typeof tg === "object" ? String(tg.chat_id || "").trim() : "";

      setTgChatIdDb(chatId);
      setTgLinkedDb(enabled && !!chatId);
    } catch {
      // best-effort
    }
  };

  loadCfg();
  const t = window.setInterval(loadCfg, 5000);

  const ch = sb
    .channel(`director-panel-config:${restaurantId}`)
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "restaurant_ai_config",
        filter: `restaurant_id=eq.${restaurantId}`,
      },
      () => {
        loadCfg();
      },
    )
    .subscribe();

  return () => {
    alive = false;
    window.clearInterval(t);
    try {
      sb.removeChannel(ch);
    } catch {}
  };
}, [open, restaurantId]);

async function closeCard(cardId: string) {
  if (!restaurantId) return;
  const now = new Date().toISOString();
  const { error } = await supabaseBrowser()
    .from("ops_director_cards")
    .update({ status: "done", updated_at: now })
    .eq("restaurant_id", restaurantId)
    .eq("id", cardId);

  if (!error) {
    setCards((prev: DirectorCardRow[]) => prev.filter((c) => c.id !== cardId));
  } else {
    setCardsError(error.message);
  }
}

async function dismissCard(cardId: string) {
  if (!restaurantId) return;
  const now = new Date().toISOString();
  const { error } = await supabaseBrowser()
    .from("ops_director_cards")
    .update({ status: "dismissed", updated_at: now })
    .eq("restaurant_id", restaurantId)
    .eq("id", cardId);

  if (!error) {
    setCards((prev: DirectorCardRow[]) => prev.filter((c) => c.id !== cardId));
  } else {
    setCardsError(error.message);
  }
}

function ctaLinksFrom(card: DirectorCardRow): Array<{ label: string; href: string }> {
  const raw = (card.cta_json ?? null) as unknown;
  if (!raw || typeof raw !== "object") return [];
  const obj = raw as Record<string, unknown>;

  const out: Array<{ label: string; href: string }> = [];

  const pushOne = (x: unknown) => {
    if (!x || typeof x !== "object") return;
    const o = x as Record<string, unknown>;
    const href = typeof o.href === "string" ? o.href : null;
    const label = typeof o.label === "string" ? o.label : null;
    if (href && label) out.push({ href, label });
  };

  if (typeof obj.href === "string") pushOne(obj);
  if (obj.primary) pushOne(obj.primary);
  if (Array.isArray(obj.secondary)) for (const x of obj.secondary) pushOne(x);
  if (Array.isArray(obj.actions)) for (const x of obj.actions) pushOne(x);

  return out.slice(0, 3);
}

if (!open || !mounted) return null;

const setOnlyCockpit = () => {
  setChannels((prev) => ({
    ...prev,
    cockpit: true,
    telegram: false,
    whatsapp: false,
  }));
};

const toggle = (k: "telegram" | "whatsapp") => {
  setChannels((prev) => ({
    ...prev,
    cockpit: true,
    [k]: !prev[k],
  }));
};

const telegramLinked = tgLinkedDb;

// ✅ PATCH: status string per il Test (solo esito ping, senza “verde finto”)
const renderTestStatus = () => {
  if (!channels.telegram || !!disabled) return null;
  if (!testState || !testState.status || testState.status === "idle") return null;

  if (testState.status === "loading") {
    return (
      <span className="inline-flex items-center gap-2">
        <span className="w-2 h-2 rounded-full bg-purple-300 animate-pulse" />
        Invio in corso…
      </span>
    );
  }

  if (testState.status === "ok") {
    return (
      <span className="inline-flex items-center gap-2">
        <span className="w-2 h-2 rounded-full bg-emerald-300" />
        Ping inviato {testState.sent_at ? `(${formatTime(testState.sent_at)})` : ""}
      </span>
    );
  }

  if (testState.status === "onboarding") {
    return (
      <span className="inline-flex items-center gap-2">
        <span className="w-2 h-2 rounded-full bg-amber-300" />
        Collegamento richiesto:
        {testState.onboarding_url ? (
          <a
            href={testState.onboarding_url}
            target="_blank"
            rel="noreferrer"
            className="ml-1 underline text-cyan-200 hover:text-cyan-100"
          >
            apri link Telegram
          </a>
        ) : (
          <span className="ml-1">link non disponibile</span>
        )}
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-2">
      <span className="w-2 h-2 rounded-full bg-rose-300" />
      {testState.message || "Errore invio ping."}
    </span>
  );
};

return createPortal(
  <div
    className="fixed inset-0 z-[2147483647] isolate flex items-center justify-center"
    role="dialog"
    aria-modal="true"
    aria-labelledby="director-modal-title"
    onMouseDown={(e) => {
      if (e.target === e.currentTarget) onClose();
    }}
  >
    {/* overlay */}
    <div className="absolute inset-0 bg-black/70 backdrop-blur-md" />

    {/* panel */}
    <div className="relative w-full sm:max-w-2xl mx-4 rounded-3xl border border-cyan-400/25 bg-slate-950/92 shadow-[0_0_70px_rgba(34,211,238,0.18)] overflow-hidden">
      <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-cyan-200" />
            <h3 id="director-modal-title" className="text-sm font-semibold text-slate-100">
              Pannello Direttore
            </h3>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="rounded-xl border border-white/10 bg-white/[0.03] p-2 text-slate-200 hover:bg-white/[0.06] transition"
          aria-label="Chiudi"
          title="Chiudi"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="px-6 py-5">
        <div className="mb-4 inline-flex rounded-2xl border border-white/10 bg-white/[0.03] p-1">
          <button
            type="button"
            onClick={() => setTab("cards")}
            className={`px-3 py-1.5 text-xs font-semibold rounded-xl transition ${
              tab === "cards"
                ? "bg-cyan-500/15 text-cyan-100 border border-cyan-400/30"
                : "text-slate-300 hover:text-slate-100"
            }`}
          >
            Cards
          </button>
          <button
            type="button"
            onClick={() => setTab("notify")}
            className={`px-3 py-1.5 text-xs font-semibold rounded-xl transition ${
              tab === "notify"
                ? "bg-cyan-500/15 text-cyan-100 border border-cyan-400/30"
                : "text-slate-300 hover:text-slate-100"
            }`}
          >
            Notifiche
          </button>
        </div>

        {disabled ? (
          <div className="mb-4 rounded-2xl border border-rose-400/40 bg-rose-950/20 p-3 text-[12px] text-rose-100">
            ⚠️ Notifiche Direttore non disponibili in questo ambiente.
          </div>
        ) : null}

        {tab === "cards" ? (
          <div className="mb-4 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-sm font-semibold text-slate-100">Direttore 2030 • Avvisi operativi</div>
                <div className="text-xs text-slate-400">
                  {directorState?.last_event_at
                    ? `Ultimo evento: ${new Date(directorState.last_event_at).toLocaleString("it-IT")}`
                    : "Ultimo evento: n/d"}
                </div>
              </div>

              <button
                className="rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-xs text-slate-100 hover:bg-white/[0.07]"
                onClick={() => setRefreshNonce((n) => n + 1)}
                title="Aggiorna"
              >
                Aggiorna
              </button>
            </div>

            {cardsError ? (
              <div className="mt-3 rounded-xl border border-rose-400/30 bg-rose-950/20 p-3 text-[12px] text-rose-100">
                {cardsError}
              </div>
            ) : null}

            {cardsLoading ? <div className="mt-3 text-sm text-slate-400">Carico avvisi…</div> : null}

            {!cardsLoading && !cards.length ? (
              <div className="mt-3 text-sm text-slate-400">Nessun avviso attivo.</div>
            ) : null}

            {!cardsLoading && cards.length ? (
              <div className="mt-4 space-y-3">
                {cards.map((c) => {
                  const links = ctaLinksFrom(c);
                  const title = humanizeCardTitle(c.title);
                  const summary = presentCardSummary(c);
                  return (
                    <div
                      key={c.id}
                      className="rounded-3xl border border-white/10 bg-white/[0.03] p-6 shadow-[0_0_0_1px_rgba(255,255,255,0.03),0_18px_60px_rgba(0,0,0,0.45)]"
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div className="min-w-0">
                          <div className="text-lg font-semibold text-slate-50 tracking-wide">
                            {title}
                          </div>

                          {summary ? (
                            <div className="mt-3 text-[15px] leading-6 text-slate-200/95 whitespace-pre-wrap">
                              {summary}
                            </div>
                          ) : null}

                          <div className="mt-3 text-xs text-slate-400/80">
                            {new Date(c.created_at).toLocaleString("it-IT")}
                          </div>
                        </div>

                        <div className="shrink-0 flex flex-col gap-2">
                          <button
                            className="rounded-2xl border border-emerald-400/50 bg-emerald-950/20 px-4 py-2.5 text-sm font-semibold text-emerald-100 hover:bg-emerald-500/10 transition shadow-[0_0_18px_rgba(16,185,129,0.14)]"
                            onClick={() => void closeCard(c.id)}
                            title="Segna come risolto"
                          >
                            Risolto
                          </button>
                          <button
                            className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-2.5 text-sm font-semibold text-slate-100 hover:bg-white/[0.07] transition"
                            onClick={() => void dismissCard(c.id)}
                            title="Ignora per ora"
                          >
                            Ignora
                          </button>
                        </div>
                      </div>

                      {links.length ? (
                        <div className="mt-4 flex flex-wrap gap-2">
                          {links.map((a) => (
                            <button
                              key={a.href}
                              className="rounded-2xl border border-cyan-400/25 bg-white/[0.04] px-5 py-3 text-sm font-semibold text-slate-50 hover:bg-white/[0.08] transition shadow-[0_0_18px_rgba(34,211,238,0.10)]"
                              onClick={() => window.location.assign(a.href)}
                            >
                              {a.label}
                            </button>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            ) : null}
          </div>
        ) : null}

        {tab === "notify" ? (
          <div className="flex flex-wrap gap-2 items-center">
            <button
              type="button"
              onClick={setOnlyCockpit}
              disabled={!!disabled}
              className={`rounded-2xl border px-4 py-2 text-sm font-semibold transition ${
                channels.telegram || channels.whatsapp
                  ? "border-white/10 bg-white/[0.03] text-slate-200 hover:bg-white/[0.06]"
                  : "border-emerald-400/60 bg-emerald-950/20 text-emerald-100 shadow-[0_0_18px_rgba(16,185,129,0.14)]"
              } disabled:opacity-50`}
            >
              Cockpit
            </button>

            <button
              type="button"
              onClick={() => toggle("telegram")}
              disabled={!!disabled}
              className={`rounded-2xl border px-4 py-2 text-sm font-semibold transition ${
                channels.telegram
                  ? "border-cyan-400/60 bg-cyan-950/20 text-cyan-100 shadow-[0_0_18px_rgba(34,211,238,0.14)]"
                  : "border-white/10 bg-white/[0.03] text-slate-200 hover:bg-white/[0.06]"
              } disabled:opacity-50`}
            >
              Telegram
            </button>

            <button
              type="button"
              onClick={() => toggle("whatsapp")}
              disabled={!!disabled}
              className={`rounded-2xl border px-4 py-2 text-sm font-semibold transition ${
                channels.whatsapp
                  ? "border-fuchsia-400/60 bg-fuchsia-950/20 text-fuchsia-100 shadow-[0_0_18px_rgba(217,70,239,0.14)]"
                  : "border-white/10 bg-white/[0.03] text-slate-200 hover:bg-white/[0.06]"
              } disabled:opacity-50`}
            >
              WhatsApp
            </button>

            <div className="ml-auto flex items-center gap-3">
              {/* ✅ Stato reale Telegram (DB) */}
              {!disabled && channels.telegram ? (
                <div
                  className="text-xs text-slate-300/80"
                  title={telegramLinked && tgChatIdDb ? `chat_id: ${tgChatIdDb}` : ""}
                >
                  {telegramLinked ? (
                    <span className="inline-flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-emerald-300" />
                      Telegram collegato
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-amber-300" />
                      Telegram non collegato
                    </span>
                  )}
                </div>
              ) : null}

              <button
                type="button"
                onClick={() => onSendTest?.({ force: true })} // ✅ PATCH: force=1
                disabled={!!disabled}
                className="inline-flex items-center gap-2 rounded-2xl border border-purple-400/70 bg-purple-950/25 px-4 py-2 text-sm font-semibold text-purple-100 hover:bg-purple-500/10 transition disabled:opacity-50 shadow-[0_0_18px_rgba(168,85,247,0.16)]"
              >
                <MessageCircle className="w-4 h-4" />
                Test
              </button>

              {/* ✅ Esito ping */}
              {!disabled && channels.telegram ? (
                <div className="text-xs text-slate-300/80">{renderTestStatus()}</div>
              ) : null}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  </div>,
  document.body,
);
}

// =========================
// BLOCK 3/6
// =========================
// ========================================================
// API ACTIONS
// ========================================================

async function apiMarkTableFullySeated(tableId: string) {
  const res = await fetch("/api/tables/fully-seated", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ tableId }),
  });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.ok) throw new Error(json?.error || "Errore marcatura tavolo");
  return true;
}

async function apiUnsetTableFullySeated(tableId: string) {
  const res = await fetch("/api/tables/unset-fully-seated", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ tableId }),
  });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.ok) throw new Error(json?.error || "Errore annullamento");
  return true;
}

async function apiCheckoutTable(tableId: string) {
  const res = await fetch("/api/tables/checkout", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ tableId, source: "cockpit" }),
  });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.ok) throw new Error(json?.error || "Errore checkout");
  return true;
}

// =========================
// MAIN EXPORT
// =========================

export default function CockpitLivePageWithBoundary() {
  return (
    <CockpitErrorBoundary>
      <CockpitLivePage />
    </CockpitErrorBoundary>
  );
}

// =========================
// MAIN COMPONENT
// =========================

function CockpitLivePage() {
  const restaurantId = useRestaurantStore(
    (s: any) =>
      s?.restaurantId ||
      s?.restaurant_id ||
      s?.selectedRestaurantId ||
      s?.selectedRestaurant?.id ||
      null
  );

  const [directorTest, setDirectorTest] = useState<DirectorTestState | null>(null);

  const router = useRouter();

  const [snapshot, setSnapshot] = useState<CockpitLiveSnapshot | any | null>(null);
  const [error, setError] = useState<string | null>(null);

  // AI Config
  const [aiConfig, setAiConfig] = useState<RestaurantAiConfig>(DEFAULT_AI_CONFIG);

  // Notify Channels (runtime override for director notify)
  const [notifyChannels, setNotifyChannels] = useState<NotifyChannels>(
    DEFAULT_AI_CONFIG.notify_channels
  );
  const [showDirectorPanel, setShowDirectorPanel] = useState(false);

  // OPS Audio quick actions (Briefing/Debrief)
  const [opsAudioNavBusy] = useState<null | "briefing" | "debrief">(null);

  // NotifyChannels ref (evita stale closure negli effect)
  const notifyChannelsRef = useRef<NotifyChannels>(DEFAULT_AI_CONFIG.notify_channels);
  useEffect(() => {
    notifyChannelsRef.current = notifyChannels;
  }, [notifyChannels]);

  // Director notify (safe + cooldown + auto-disable)
  const directorDisabledRef = useRef(false);
  const directorDedupeRef = useRef<Map<string, number>>(new Map());

  // ========================================================
  // DIRECTOR RUNTIME STATE (UI/status)
  // ========================================================

  type DirectorNotifyStatus = "idle" | "sending" | "ok" | "error" | "disabled" | "cooldown";

  type DirectorRuntimeState = {
    status: DirectorNotifyStatus;
    lastAttemptAt: number | null;
    lastOkAt: number | null;
    lastErrorAt: number | null;
    lastErrorMsg: string | null;
    lastKind: DirectorKind | null;
    lastSeverity: DirectorSeverity | null;
    cooldownUntil: number | null;
    sentCount: number; // session counter
  };

  const [directorRuntime, setDirectorRuntime] = useState<DirectorRuntimeState>(() => ({
    status: "idle",
    lastAttemptAt: null,
    lastOkAt: null,
    lastErrorAt: null,
    lastErrorMsg: null,
    lastKind: null,
    lastSeverity: null,
    cooldownUntil: null,
    sentCount: 0,
  }));

  const directorRuntimeRef = useRef<DirectorRuntimeState>(directorRuntime);
  useEffect(() => {
    directorRuntimeRef.current = directorRuntime;
  }, [directorRuntime]);

  // ✅ stabile (evita deps mancanti + evita loop su useEffect)
  const patchDirectorRuntime = useMemo(
    () => (p: Partial<DirectorRuntimeState>) => {
      setDirectorRuntime((prev) => ({ ...prev, ...p }));
    },
    []
  );

  // ----------------------------
  // Director 2030 Runtime (DB-backed)
  // ----------------------------
  // ✅ stabile (non cambia a ogni render)
  const toMs = useMemo(
    () => (v: unknown): number | null => {
      if (v == null) return null;
      if (typeof v === "number") return v > 1_000_000_000_000 ? v : v * 1000; // accept seconds or ms
      if (typeof v === "string") {
        const ms = Date.parse(v);
        return Number.isFinite(ms) ? ms : null;
      }
      return null;
    },
    []
  );

  // ✅ stabile (dipende solo da toMs che è stabile)
  const deriveRuntimeFromDirectorState = useMemo(
    () => (stateJson: any): Partial<DirectorRuntimeState> => {
      const r = stateJson?.runtime ?? stateJson?.director_runtime ?? stateJson ?? {};
      const lastAttemptAt = toMs(r?.last_attempt_at ?? r?.lastAttemptAt ?? r?.last_attempt_ts);
      const lastOkAt = toMs(r?.last_ok_at ?? r?.lastOkAt ?? r?.last_success_at);
      const lastErrorAt = toMs(r?.last_error_at ?? r?.lastErrorAt ?? r?.last_fail_at);
      const cooldownUntil = toMs(
        r?.cooldown_until ??
          r?.cooldownUntil ??
          r?.cooldown_until_ts ??
          r?.next_allowed_at
      );

      const disabled = !!(r?.disabled ?? r?.is_disabled);
      const lastErrorMsg =
        typeof r?.last_error_msg === "string"
          ? r.last_error_msg
          : typeof r?.lastErrorMsg === "string"
          ? r.lastErrorMsg
          : null;

      // status heuristics: disabled > cooldown > error > ok > idle
      let status: DirectorRuntimeState["status"] = "idle";
      if (disabled) status = "disabled";
      else if (cooldownUntil && cooldownUntil > Date.now()) status = "cooldown";
      else if (lastErrorAt && (!lastOkAt || lastErrorAt > lastOkAt)) status = "error";
      else if (lastOkAt) status = "ok";

      return {
        status,
        lastAttemptAt,
        lastOkAt,
        lastErrorAt,
        lastErrorMsg,
        cooldownUntil,
      };
    },
    [toMs]
  );

  useEffect(() => {
    if (!restaurantId) return;

    let alive = true;
    const sb = supabaseBrowser();

    const loadRuntime = async () => {
      try {
        const { data, error } = await sb
          .from("ops_director_state")
          .select("restaurant_id,scope,state_json,updated_at,last_event_at")
          .eq("restaurant_id", restaurantId)
          .eq("scope", "global")
          .maybeSingle();

        if (!alive) return;
        if (error) throw error;

        const patch = deriveRuntimeFromDirectorState((data as any)?.state_json);
        // If DB has never been written yet, keep current local runtime (don't wipe UI)
        if (Object.values(patch).some((v) => v != null)) patchDirectorRuntime(patch);
      } catch (_err) {
        // non-blocking: runtime panel should not crash cockpit
        // keep local runtime as-is
      }
    };

    // immediate + lightweight polling
    loadRuntime();
    const t = window.setInterval(loadRuntime, 20_000);

    // realtime nudge (best effort)
    const channel = sb
      .channel(`cockpit-director-runtime:${restaurantId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "ops_director_state",
          filter: `restaurant_id=eq.${restaurantId}`,
        },
        () => {
          loadRuntime();
        }
      )
      .subscribe();

    return () => {
      alive = false;
      window.clearInterval(t);
      try {
        sb.removeChannel(channel);
      } catch {}
    };
  }, [restaurantId, deriveRuntimeFromDirectorState, patchDirectorRuntime]);

  const formatAgo = (ts: number | null) => {
    if (!ts) return "-";
    const d = Date.now() - ts;
    if (d < 5_000) return "ora";
    const m = Math.floor(d / 60_000);
    if (m < 60) return `${m}m fa`;
    const h = Math.floor(m / 60);
    if (h < 24) return `${h}h fa`;
    const gg = Math.floor(h / 24);
    return `${gg}g fa`;
  };

  const formatCooldown = (until: number | null) => {
    if (!until) return "-";
    const left = until - Date.now();
    if (left <= 0) return "-";
    const s = Math.ceil(left / 1000);
    if (s < 60) return `${s}s`;
    const m = Math.ceil(s / 60);
    return `${m}m`;
  };

  type DirectorSeverity = "info" | "warn" | "danger" | "critical";
  type DirectorKind = "LATE" | "NOSHOW" | "QUEUE_CRITICAL" | "TEST";

  const maybeNotifyDirector = async (args: {
    kind: DirectorKind;
    severity: DirectorSeverity;
    title: string;
    message: string;
    reservationId?: string | null;
    tableId?: string | null;
    cooldownMs?: number;
    force?: boolean;
  }) => {
    if (!restaurantId) return;
    if (!isOnlineRef.current) return;

    if (directorDisabledRef.current) {
      patchDirectorRuntime({ status: "disabled" });
      return;
    }

    const ch = notifyChannelsRef.current;

    // Notifica "Direttore" = esterna (TG/WA) salvo force
    const tgEnabled = !!(ch as any)?.telegram?.enabled;
    const tgChatId = String((ch as any)?.telegram?.chat_id || "").trim();
    const waEnabled = !!(ch as any)?.whatsapp;

    const hasExternal = (tgEnabled && !!tgChatId) || waEnabled;
    if (!hasExternal && !args.force) {
      patchDirectorRuntime({ status: "idle" });
      return;
    }

    const now = Date.now();
    const cooldown = asNumber(args.cooldownMs, 3 * 60_000);
    const force = !!args.force;

    const dedupeKey = [
      restaurantId,
      args.kind,
      args.severity,
      args.reservationId ?? "",
      args.tableId ?? "",
      String(args.title || "").slice(0, 80),
      String(args.message || "").slice(0, 140),
    ].join("|");

    const last = directorDedupeRef.current.get(dedupeKey) || 0;
    if (!force && now - last < cooldown) {
      patchDirectorRuntime({
        cooldownUntil: last + cooldown,
        status: "idle",
        lastKind: args.kind,
        lastSeverity: args.severity,
      });
      return;
    }
    directorDedupeRef.current.set(dedupeKey, now);
    patchDirectorRuntime({
      status: "sending",
      lastAttemptAt: now,
      lastKind: args.kind,
      lastSeverity: args.severity,
      cooldownUntil: null,
      lastErrorMsg: null,
    });

    try {
      const res = await fetch("/api/notify/director", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          restaurantId,
          channels: ch,
          kind: args.kind,
          severity: args.severity,
          title: args.title,
          message: args.message,
          meta: {
            reservationId: args.reservationId ?? null,
            tableId: args.tableId ?? null,
            date: getLocalISODate(),
          },
        }),
      });


      // prova a leggere JSON solo se c’è davvero
      let json: any = null;
      const ct = res.headers.get("content-type") || "";
      if (ct.includes("application/json")) {
        json = await res.json().catch(() => null);
      }

      if (!res.ok || (json && json.ok === false)) {
        const msg = String(json?.error || res.statusText || "").toLowerCase();

        patchDirectorRuntime({
          status: "error",
          lastErrorAt: Date.now(),
          lastErrorMsg: String(json?.error || res.statusText || "Errore invio"),
        });

        // se route mancante o permessi rotti: disabilita per evitare spam errori
        if (
          msg.includes("not found") ||
          msg.includes("404") ||
          msg.includes("does not exist") ||
          msg.includes("relation") ||
          msg.includes("permission") ||
          msg.includes("rls") ||
          msg.includes("not allowed") ||
          msg.includes("insufficient privilege")
        ) {
          directorDisabledRef.current = true;
          patchDirectorRuntime({ status: "disabled" });
        }

        return;
      }

      // ok (con diagnostica canali)
      const results = json?.results || json?.deliveries || json?.channels || null;
      const partialErrs: string[] = [];
      const waRes = results?.whatsapp;
      const tgRes = results?.telegram;

      if ((ch as any)?.whatsapp && waRes && waRes.ok === false) {
        partialErrs.push(
          `WhatsApp: ${String(waRes.error || waRes.message || "errore invio")}`
        );
      }
      if ((ch as any)?.telegram?.enabled && tgRes && tgRes.ok === false) {
        partialErrs.push(
          `Telegram: ${String(tgRes.error || tgRes.message || "errore invio")}`
        );
      }

      if (partialErrs.length) {
        showToast(`⚠️ ${partialErrs.join(" · ")}`, "warn");
      }

      setDirectorRuntime((prev: DirectorRuntimeState) => ({
        ...prev,
        status: "ok",
        lastOkAt: Date.now(),
        lastErrorAt: partialErrs.length ? Date.now() : prev.lastErrorAt,
        lastErrorMsg: partialErrs.length ? partialErrs.join(" · ") : null,
        sentCount: (prev.sentCount || 0) + 1,
      }));
      return;
    } catch (e: any) {
      const msg = String(e?.message || "").toLowerCase();

      patchDirectorRuntime({
        status: "error",
        lastErrorAt: Date.now(),
        lastErrorMsg: String(e?.message || "Errore rete"),
      });

      // se è un problema "strutturale" (route/permessi) disabilita
      if (
        msg.includes("not found") ||
        msg.includes("404") ||
        msg.includes("permission") ||
        msg.includes("rls") ||
        msg.includes("insufficient privilege")
      ) {
        directorDisabledRef.current = true;
        patchDirectorRuntime({ status: "disabled" });
      }

      // se fallisce di rete, non disabilito hard
      return;
    }
  };

 const handleDirectorTest = async (opts?: { force?: boolean }) => {
  if (!restaurantId) {
    showToast("Tenant mancante: impossibile inviare test.", "error");
    setDirectorTest({
      status: "error",
      message: "Tenant mancante",
      onboarding_url: null,
      sent_at: null,
      raw: null,
    });
    return;
  }

  // ✅ PATCH: default force=true per il bottone Test (anti-regressione UI)
  const force = opts?.force === undefined ? true : !!opts.force;

  setDirectorTest({
    status: "loading",
    message: null,
    onboarding_url: null,
    sent_at: null,
    raw: null,
  });

  showToast(force ? "📣 Ping test Direttore (FORZATO)…" : "📣 Invio test Direttore…", "ok");

  try {
    // ✅ PATCH: force=1 (sia query che body, così la route può leggere dove vuole)
    const url = `/api/director/notifier/test?force=${force ? "1" : "0"}`;

    const res = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        restaurantId,
        limit: 10,
        debug: 1,
        force: force ? 1 : 0,
      }),
      cache: "no-store",
    });

    const json = (await res.json().catch(() => null)) as any;

    // ✅ PATCH: errori “strutturali” leggibili (401/403 spesso sono cookie/auth/guard)
    if (!res.ok || !json) {
      const base = safeStr(json?.error || `HTTP ${res.status}`, 240);

      if (res.status === 401) {
        const msg =
          "Non autorizzato (401). Apri Cockpit Live come utente loggato e riprova. " +
          "Se stai testando via script/Invoke-RestMethod, serve sessione valida oppure una route di test con secret.";
        setDirectorTest({
          status: "error",
          message: `${base}. ${msg}`,
          onboarding_url: null,
          sent_at: null,
          raw: json,
        });
        showToast(`❌ Test non inviato: 401`, "error");
        return;
      }

      if (res.status === 403) {
        setDirectorTest({
          status: "error",
          message: `${base}. Forbidden: non sei membro del ristorante per questo tenant.`,
          onboarding_url: null,
          sent_at: null,
          raw: json,
        });
        showToast(`❌ Test non inviato: 403`, "error");
        return;
      }

      setDirectorTest({
        status: "error",
        message: base,
        onboarding_url: null,
        sent_at: null,
        raw: json,
      });
      showToast(`❌ Test non inviato: ${base}`, "error");
      return;
    }

    const onboardingUrl = (json?.telegram?.onboarding_url ?? null) as string | null;
    const sent = !!json?.sent;
    const sentAt = (json?.sent_at ?? null) as string | null;
    const err = (json?.error ?? null) as string | null;
    const forced = !!json?.forced;

    // ✅ CASO OK: ping inviato (anche con cardsFound=0)
    if (sent) {
      setDirectorTest({
        status: "ok",
        message: null,
        onboarding_url: null,
        sent_at: sentAt,
        raw: json,
      });

      const cardsFound = typeof json?.cardsFound === "number" ? json.cardsFound : null;
      showToast(
        cardsFound === 0
          ? "✅ Ping inviato su Telegram (nessuna card aperta)."
          : "✅ Test inviato su Telegram.",
        "ok",
      );
      return;
    }

    // ✅ onboarding richiesto (chat_id mancante)
    if (onboardingUrl) {
      setDirectorTest({
        status: "onboarding",
        message: "Collega Telegram per attivare le notifiche.",
        onboarding_url: onboardingUrl,
        sent_at: null,
        raw: json,
      });
      showToast("🔗 Collega Telegram: apri il link nel pannello Direttore.", "warn");
      return;
    }

    // ✅ non inviato: distinguo “not configured” da errore generico
    const hasToken = !!json?.telegram?.hasToken;
    const hasChatId = !!json?.telegram?.hasChatId;
    const tgEnabled = json?.telegram?.enabled !== false;

    let msg = safeStr(err || "", 220);

    if (!msg) {
      if (!tgEnabled) msg = "Telegram disabilitato per questo tenant.";
      else if (!hasToken) msg = "Telegram non configurato: manca bot token.";
      else if (!hasChatId) msg = "Telegram non collegato: manca chat_id (serve onboarding).";
      else msg = "Ping non inviato (motivo non specificato).";
    }

    // ✅ PATCH: se ti torna forced:false quando ti aspettavi true, te lo dice subito
    if (force && !forced) {
      msg = `${msg} (diagnostica: force non applicato, controlla onSendTest({force:true}) nel modal)`;
    }

    setDirectorTest({
      status: "error",
      message: msg,
      onboarding_url: null,
      sent_at: null,
      raw: json,
    });

    showToast(`⚠️ Ping non inviato: ${msg}`, "warn");
  } catch (e) {
    const msg = e instanceof Error ? e.message : "network error";
    setDirectorTest({
      status: "error",
      message: msg,
      onboarding_url: null,
      sent_at: null,
      raw: null,
    });
    showToast("❌ Errore rete durante il test notifica.", "error");
  }
};

useEffect(() => {
  if (aiConfig?.notify_channels) setNotifyChannels(aiConfig.notify_channels);
}, [aiConfig]);


  // ✅ Se Telegram risulta collegato (chat_id presente), non lasciare il pannello bloccato su "collegamento richiesto"
  useEffect(() => {
    const tgChatId = String((aiConfig as any)?.notify_channels?.telegram?.chat_id || "").trim();
    const tgEnabled = !!(aiConfig as any)?.notify_channels?.telegram?.enabled;

    if (tgEnabled && tgChatId) {
      setDirectorTest((prev) => {
        if (!prev) return prev;
        if (prev.status === "onboarding") {
          return { ...prev, status: "ok", onboarding_url: null, message: null };
        }
        return prev;
      });
    }
  }, [aiConfig]);

  const aiConfigDisabledRef = useRef(false);
  const lastAiConfigFetchAtRef = useRef(0);

  const lateGraceMin = clamp(asNumber(aiConfig.late_grace_min, 15), 1, 180);
  const noShowMin = clamp(asNumber(aiConfig.no_show_min, 30), 5, 240);
  const releaseTableMin = clamp(asNumber(aiConfig.release_table_min, 30), 5, 240);
  const longOccMin = clamp(asNumber(aiConfig.long_occ_min, 110), 30, 400);

  const [aiConfigDraft, setAiConfigDraft] = useState(() => ({
    late_grace_min: lateGraceMin,
    no_show_min: noShowMin,
    release_table_min: releaseTableMin,
    long_occ_min: longOccMin,
  }));
  const [aiConfigDirty, setAiConfigDirty] = useState(false);
  const [aiConfigSaving, setAiConfigSaving] = useState(false);
  const aiConfigDraftRef = useRef<any>(null);
  const notifySaveTimerRef = useRef<number | null>(null);

  useEffect(() => {
    aiConfigDraftRef.current = aiConfigDraft;
  }, [aiConfigDraft]);

  useEffect(() => {
    // sincronizza draft dai valori effettivi (solo se non sto editando)
    if (aiConfigDirty) return;
    setAiConfigDraft({
      late_grace_min: lateGraceMin,
      no_show_min: noShowMin,
      release_table_min: releaseTableMin,
      long_occ_min: longOccMin,
    });
  }, [lateGraceMin, noShowMin, releaseTableMin, longOccMin, aiConfigDirty]);

  const setDraftVal = (key: string, value: number) => {
    setAiConfigDraft((prev: any) => ({ ...prev, [key]: value }));
    setAiConfigDirty(true);
  };

  const stepDraft = (key: string, delta: number, min: number, max: number) => {
    setAiConfigDraft((prev: any) => {
      const cur = asNumber(prev?.[key], 0);
      const next = clamp(cur + delta, min, max);
      return { ...prev, [key]: next };
    });
    setAiConfigDirty(true);
  };

  const saveAiConfigFromDraft = async () => {
    if (!restaurantId) return;
    if (aiConfigDisabledRef.current) {
      showToast("⚠️ Config AI non disponibile.", "warn");
      return;
    }

    const draft = aiConfigDraftRef.current || aiConfigDraft;
    const payload: any = {
      restaurant_id: restaurantId,
      late_grace_min: clamp(asNumber(draft?.late_grace_min, lateGraceMin), 1, 180),
      no_show_min: clamp(asNumber(draft?.no_show_min, noShowMin), 5, 240),
      release_table_min: clamp(asNumber(draft?.release_table_min, releaseTableMin), 5, 240),
      long_occ_min: clamp(asNumber(draft?.long_occ_min, longOccMin), 30, 400),
      notify_channels: notifyChannelsRef.current || DEFAULT_AI_CONFIG.notify_channels,
    };

    setAiConfigSaving(true);
    try {
      const { error } = await supabase
        .from("restaurant_ai_config")
        .upsert(payload, { onConflict: "restaurant_id" });

      if (error) {
        const msg = String((error as any)?.message || "");
        showToast(`❌ Salvataggio config fallito: ${msg || "errore"}`, "error");

        const low = msg.toLowerCase();
        if (low.includes("does not exist") || low.includes("permission") || low.includes("rls")) {
          aiConfigDisabledRef.current = true;
        }
        return;
      }

      setAiConfig((prev: any) => ({ ...prev, ...payload }));
      setAiConfigDirty(false);
      showToast("✅ Config ritardi aggiornata.", "ok");
    } catch (e: any) {
      showToast(`❌ Salvataggio config fallito: ${String(e?.message || "errore rete")}`, "error");
    } finally {
      setAiConfigSaving(false);
    }
  };

  // Persist notify channels (debounced)
  useEffect(() => {
    if (!restaurantId) return;
    if (aiConfigDisabledRef.current) return;

    if (notifySaveTimerRef.current) window.clearTimeout(notifySaveTimerRef.current);
    notifySaveTimerRef.current = window.setTimeout(async () => {
      try {
        const payload: any = {
          restaurant_id: restaurantId,
          late_grace_min: lateGraceMin,
          no_show_min: noShowMin,
          release_table_min: releaseTableMin,
          long_occ_min: longOccMin,
          notify_channels: notifyChannelsRef.current || DEFAULT_AI_CONFIG.notify_channels,
        };

        const { error } = await supabase
          .from("restaurant_ai_config")
          .upsert(payload, { onConflict: "restaurant_id" });

        if (error) {
          const msg = String((error as any)?.message || "").toLowerCase();
          if (msg.includes("does not exist") || msg.includes("permission") || msg.includes("rls")) {
            aiConfigDisabledRef.current = true;
          }
        }
      } catch {
        // silenzioso: non spammare toast qui
      }
    }, 650);

    return () => {
      if (notifySaveTimerRef.current) window.clearTimeout(notifySaveTimerRef.current);
    };
  }, [restaurantId, lateGraceMin, noShowMin, releaseTableMin, longOccMin, notifyChannels]);

  const [aiAnalysis, setAiAnalysis] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [showAIModal, setShowAIModal] = useState(false);

  const [selectedTable, setSelectedTable] = useState<CockpitTableItem | any | null>(null);

  const [loading, setLoading] = useState(false);
  const [actionBusy, setActionBusy] = useState<string | null>(null);
  const actionBusyRef = useRef<string | null>(null);

  const [autoRefresh, setAutoRefresh] = useState(true);
  const [filter, setFilter] = useState<TableFilter>("ALL");
  const [focusArrivals, setFocusArrivals] = useState(false);
  const [search, setSearch] = useState("");
  const [perfMode, setPerfMode] = useState(true);
  const [chunkSize, setChunkSize] = useState(48);

   const [toast, setToast] = useState<Toast | null>(null);

  const [rtStatus, setRtStatus] = useState<"OFF" | "CONNECTING" | "LIVE" | "ERROR">("OFF");
  const [rtLastEventAt, setRtLastEventAt] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState(true);

  const isOnlineRef = useRef(true);
  const snapshotRef = useRef<any>(null);

  // Realtime resilience (retry/backoff)
  const rtAttemptRef = useRef(0);
  const rtRetryTimerRef = useRef<number | null>(null);

  const [accessToken, setAccessToken] = useState<string | null>(null);

  const [tableNotes, setTableNotes] = useState<TableNote[]>([]);
  const [tableBookmarks, setTableBookmarks] = useState<Set<string>>(new Set());

  const [showRightPanels, setShowRightPanels] = useState(true);
  const [noteDraft, setNoteDraft] = useState("");

  const [reservationsCountToday, setReservationsCountToday] = useState<number | null>(null);
  const [reservationsCancelledToday, setReservationsCancelledToday] =
    useState<number | null>(null);
  const lastResCountFetchAtRef = useRef(0);

  const [posByTableId, setPosByTableId] = useState<Record<string, PosTableStateRow>>({});
  const posDisabledRef = useRef(false);
  const lastPosFetchAtRef = useRef(0);

  const [hotTableIds, setHotTableIds] = useState<Set<string>>(new Set());
  const hotTimerRef = useRef<number | null>(null);
  const prevSigRef = useRef<Map<string, string>>(new Map());
  const liveTableIdsRef = useRef<Set<string>>(new Set());

  const toastTimerRef = useRef<number | null>(null);
  const reloadTimerRef = useRef<number | null>(null);
  const lastFetchAtRef = useRef<number>(0);
  const abortRef = useRef<AbortController | null>(null);
  const busyRef = useRef(false);

  // Weather + Staff + Alerts
  const [weatherToday, setWeatherToday] = useState<any | null>(null);
  const [weatherForecast, setWeatherForecast] = useState<any[]>([]);
  const [weatherStatus, setWeatherStatus] = useState<"ok" | "missing" | "disabled">(
    "missing"
  );
  const [staffToday, setStaffToday] = useState<any[]>([]);
  const weatherDisabledRef = useRef(false);
  const staffDisabledRef = useRef(false);
  const alertsDisabledRef = useRef(false);

  // Late / No-show dedupe
  const lateAlertedIdsRef = useRef<Set<string>>(new Set());
  const noShowAlertedIdsRef = useRef<Set<string>>(new Set());
  const alertsDedupeRef = useRef<Map<string, number>>(new Map());
  const lastAlertsToastAtRef = useRef<number>(0);

  // Service queue dedupe
  const queueCritAlertedRef = useRef<Map<string, number>>(new Map());

  // Clock tick (for late/no-show to update even without snapshot reload)
  const [clockTick, setClockTick] = useState<number>(() => Date.now());

  // =========================
// BLOCK 4/6
// =========================

  useEffect(() => {
    actionBusyRef.current = actionBusy;
  }, [actionBusy]);

  useEffect(() => {
    isOnlineRef.current = isOnline;
  }, [isOnline]);

  useEffect(() => {
    snapshotRef.current = snapshot;
  }, [snapshot]);

  useEffect(() => {
    const id = window.setInterval(() => setClockTick((v) => v + 1), 30_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    setReservationsCountToday(null);
    setReservationsCancelledToday(null);
    lateAlertedIdsRef.current = new Set();
    noShowAlertedIdsRef.current = new Set();
    setAiConfig(DEFAULT_AI_CONFIG);
    aiConfigDisabledRef.current = false;
    posDisabledRef.current = false;
    weatherDisabledRef.current = false;
    staffDisabledRef.current = false;
    alertsDisabledRef.current = false;
  }, [restaurantId]);

  // Prefs
  useEffect(() => {
    try {
      const raw = localStorage.getItem(LS_KEYS.prefs);
      if (!raw) return;
      const p = JSON.parse(raw);
      if (typeof p?.autoRefresh === "boolean") setAutoRefresh(p.autoRefresh);
      if (typeof p?.showRightPanels === "boolean") setShowRightPanels(p.showRightPanels);
      if (typeof p?.perfMode === "boolean") setPerfMode(p.perfMode);
      if (typeof p?.chunkSize === "number") setChunkSize(clamp(p.chunkSize, 16, 120));
      if (typeof p?.filter === "string") setFilter(p.filter as TableFilter);
      if (typeof p?.focusArrivals === "boolean") setFocusArrivals(p.focusArrivals);
      if (typeof p?.search === "string") setSearch(p.search);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    try {
      const payload = {
        autoRefresh,
        showRightPanels,
        perfMode,
        chunkSize,
        filter,
        focusArrivals,
        search,
      };
      localStorage.setItem(LS_KEYS.prefs, JSON.stringify(payload));
    } catch {
      // ignore
    }
  }, [autoRefresh, showRightPanels, perfMode, chunkSize, filter, focusArrivals, search]);

  // Notes + Bookmarks
  useEffect(() => {
    const savedNotes = localStorage.getItem(LS_KEYS.notes);
    const savedBookmarks = localStorage.getItem(LS_KEYS.bookmarks);

    if (savedNotes) {
      try {
        const parsed = JSON.parse(savedNotes);
        setTableNotes(Array.isArray(parsed) ? (parsed as TableNote[]) : []);
      } catch {}
    }

    if (savedBookmarks) {
      try {
        const parsed = JSON.parse(savedBookmarks);
        // allow [] or object keys, fail-closed to empty
        if (Array.isArray(parsed)) setTableBookmarks(new Set(parsed.map((x) => String(x))));
        else setTableBookmarks(new Set());
      } catch {}
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(LS_KEYS.notes, JSON.stringify(tableNotes));
    } catch {}
  }, [tableNotes]);

  useEffect(() => {
    try {
      localStorage.setItem(LS_KEYS.bookmarks, JSON.stringify([...tableBookmarks]));
    } catch {}
  }, [tableBookmarks]);

  // Online/Offline
  useEffect(() => {
    const handleOnline = () => {
      isOnlineRef.current = true;
      setIsOnline(true);
    };
    const handleOffline = () => {
      isOnlineRef.current = false;
      setIsOnline(false);
    };

    // init
    isOnlineRef.current = navigator.onLine;
    setIsOnline(navigator.onLine);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  // Cleanup
  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      if (reloadTimerRef.current) window.clearTimeout(reloadTimerRef.current);
      if (abortRef.current) abortRef.current.abort();
      if (hotTimerRef.current) window.clearTimeout(hotTimerRef.current);
      if (notifySaveTimerRef.current) window.clearTimeout(notifySaveTimerRef.current); // ✅ PATCH: evita timer "orfano"
      if (rtRetryTimerRef.current) window.clearTimeout(rtRetryTimerRef.current); // ✅ PATCH: evita retry realtime "orfano"
    };
  }, []);

  const showToast = (message: string, level: ToastLevel = "ok") => {
    setToast({ message, level });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    playSound(level === "ok" ? "success" : level === "warn" ? "warning" : "error");
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  };

  const extractShiftId = (data: unknown): string | null => {
    if (!data) return null;
    if (typeof data === "string") return data;
    if (Array.isArray(data)) {
      const first = data[0] as unknown;
      if (typeof first === "string") return first;
      if (first && typeof first === "object") {
        const o = first as Record<string, unknown>;
        const v = o["shift_id"] ?? o["id"];
        return typeof v === "string" ? v : null;
      }
      return null;
    }
    if (typeof data === "object") {
      const o = data as Record<string, unknown>;
      const v = o["shift_id"] ?? o["id"];
      return typeof v === "string" ? v : null;
    }
    return null;
  };

  // OPS Audio quick navigation (Briefing/Debrief)
  // NOTE: niente RPC qui. Le pagine /admin/ops/briefing e /admin/ops/debrief
  // risolvono/creano automaticamente lo shift di oggi (service_shifts).
  const openOpsAudio = (mode: "briefing" | "debrief") => {
    if (!restaurantId) {
      showToast("Restaurant non selezionato", "warn");
      return;
    }

    const shiftId = extractShiftId((snapshotRef.current as any)?.shifts);
    const params = new URLSearchParams();
    params.set("restaurantId", restaurantId);
    if (shiftId) params.set("shiftId", shiftId);

    router.push(`/admin/ops/${mode}?${params.toString()}`);
  };

  // ✅ PATCH: preserva entrypoint anche se oggi non è renderizzato (evita unused in alcune config)
  void openOpsAudio;

  // Auth
  useEffect(() => {
    let alive = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!alive) return;
      setAccessToken(data.session?.access_token ?? null);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_evt, session) => {
      if (!alive) return;
      setAccessToken(session?.access_token ?? null);
    });

    return () => {
      alive = false;
      sub?.subscription?.unsubscribe();
    };
  }, []);

  // ========================================================
  // AI ALERTS LOGGING (safe + dedup)
  // ========================================================
  const logAlert = async (entry: Omit<AiAlertsLogInsert, "restaurant_id">) => {
    if (!restaurantId) return;
    if (!isOnlineRef.current) return;
    if (alertsDisabledRef.current) return;

    const windowMs = 10 * 60_000;
    const now = Date.now();

    const dedupeKey = [
      restaurantId,
      entry.alert_type,
      entry.severity ?? "",
      entry.reservation_id ?? "",
      entry.table_id ?? "",
      (entry.message ?? "").slice(0, 120),
    ].join("|");

    const last = alertsDedupeRef.current.get(dedupeKey);
    if (last && now - last < windowMs) return;
    alertsDedupeRef.current.set(dedupeKey, now);

    try {
      const payload: AiAlertsLogInsert = { restaurant_id: restaurantId, ...entry };
      const { error: insErr } = await supabase.from("ai_alerts_log").insert(payload);

      if (insErr) {
        const msg = String((insErr as any)?.message || "").toLowerCase();
        if (
          msg.includes("does not exist") ||
          msg.includes("relation") ||
          msg.includes("permission") ||
          msg.includes("rls") ||
          msg.includes("not allowed") ||
          msg.includes("insufficient privilege")
        ) {
          alertsDisabledRef.current = true;
        }
      }
    } catch {
      // ignore hard failures
    }
  };

  // ========================================================
  // AI CONFIG load
  // ========================================================
  const loadAiConfig = useCallback(
    async (opts?: { force?: boolean }) => {
      if (!restaurantId) return;
      if (!isOnlineRef.current) return;
      if (aiConfigDisabledRef.current) return;

      const now = Date.now();
      const minGapMs = 2000;
      if (!opts?.force && now - lastAiConfigFetchAtRef.current < minGapMs) return;
      lastAiConfigFetchAtRef.current = now;

      try {
        const { data, error: cfgErr } = await supabase
          .from("restaurant_ai_config")
          .select("late_grace_min, no_show_min, release_table_min, long_occ_min, notify_channels")
          .eq("restaurant_id", restaurantId)
          .maybeSingle();

        if (cfgErr) {
          const msg = String((cfgErr as any)?.message || "").toLowerCase();
          if (
            msg.includes("does not exist") ||
            msg.includes("relation") ||
            msg.includes("permission") ||
            msg.includes("rls")
          ) {
            aiConfigDisabledRef.current = true;
          }
          return;
        }

        if (!data) return;

        const notify = (data as any)?.notify_channels;
        const merged: RestaurantAiConfig = {
          ...DEFAULT_AI_CONFIG,
          ...(data as any),
          notify_channels: {
            ...DEFAULT_AI_CONFIG.notify_channels,
            ...(typeof notify === "object" && notify ? notify : {}),
          },
        };

        setAiConfig(merged);
      } catch {
        // ignore
      }
    },
    [restaurantId]
  );

  useEffect(() => {
    if (!restaurantId) return;
    void loadAiConfig({ force: true });
  }, [restaurantId, loadAiConfig]);

  // ========================================================
  // WEATHER INTEGRATION (safe)
  // ========================================================
  const loadWeatherToday = async () => {
    if (!restaurantId) return;
    if (!isOnlineRef.current) return;

    if (weatherDisabledRef.current) {
      setWeatherStatus("disabled");
      setWeatherToday(null);
      setWeatherForecast([]);
      return;
    }

    try {
      const today = getLocalISODate();
      const to = addDaysISODate(today, 2);

      const { data, error: wErr } = await supabase
        .from("weather_integration")
        .select(
          "date, weather_code, temperature, rain_percentage, expected_occupancy_impact, current_temperature, current_weather_code, current_observed_at"
        )
        .eq("restaurant_id", restaurantId)
        .gte("date", today)
        .lte("date", to)
        .order("date", { ascending: true });

      if (wErr) {
        const msg = String((wErr as any)?.message || "").toLowerCase();
        if (
          msg.includes("does not exist") ||
          msg.includes("relation") ||
          msg.includes("permission") ||
          msg.includes("rls")
        ) {
          weatherDisabledRef.current = true;
          setWeatherStatus("disabled");
          setWeatherToday(null);
          setWeatherForecast([]);
          return;
        }

        setWeatherStatus("missing");
        setWeatherToday(null);
        setWeatherForecast([]);
        return;
      }

      const rows = Array.isArray(data) ? data : data ? [data] : [];
      if (!rows.length) {
        setWeatherStatus("missing");
        setWeatherToday(null);
        setWeatherForecast([]);
        return;
      }

      setWeatherForecast(rows);
      const todayRow =
        (rows as any[]).find((r) => String((r as any)?.date || "") === today) ||
        (rows as any[])[0] ||
        null;

      setWeatherToday(todayRow);
      setWeatherStatus("ok");
    } catch {
      setWeatherStatus("missing");
      setWeatherToday(null);
      setWeatherForecast([]);
    }
  };

  // ========================================================
  // STAFF ALLOCATION (safe)
  // ========================================================
  const loadStaffToday = async () => {
    if (!restaurantId) return;
    if (!isOnlineRef.current) return;
    if (staffDisabledRef.current) return;

    try {
      const date = getLocalISODate();
      const { data, error: sErr } = await supabase
        .from("staff_allocation")
        .select("shift_time, role, count_allocated, count_recommended_by_ai")
        .eq("restaurant_id", restaurantId)
        .eq("shift_date", date);

      if (sErr) {
        const msg = String((sErr as any)?.message || "").toLowerCase();
        if (
          msg.includes("does not exist") ||
          msg.includes("relation") ||
          msg.includes("permission") ||
          msg.includes("rls")
        ) {
          staffDisabledRef.current = true;
        }
        return;
      }

      setStaffToday(Array.isArray(data) ? data : []);
    } catch {
      // ignore
    }
  };

  // ========================================================
  // POS load (optional safe)
  // ========================================================
  const loadPosState = async (opts?: { force?: boolean }) => {
    if (!restaurantId) return;
    if (!isOnlineRef.current) return;
    if (posDisabledRef.current) return;

    const now = Date.now();
    const minGapMs = 900;
    if (!opts?.force && now - lastPosFetchAtRef.current < minGapMs) return;
    lastPosFetchAtRef.current = now;

    try {
      const { data, error: posErr } = await supabase
        .from("pos_table_state")
        .select("table_id, has_order, last_order_at, ticket_id, amount, paid, paid_at, source, note, updated_at")
        .eq("restaurant_id", restaurantId);

      if (posErr) {
        const msg = String((posErr as any)?.message || "").toLowerCase();
        if (
          msg.includes("does not exist") ||
          msg.includes("relation") ||
          msg.includes("permission") ||
          msg.includes("rls") ||
          msg.includes("column")
        ) {
          posDisabledRef.current = true;
          setPosByTableId({});
        }
        return;
      }

      const rows: PosTableStateRow[] = Array.isArray(data) ? (data as any) : [];
      const map: Record<string, PosTableStateRow> = {};

      for (const r of rows) {
        const tid = String((r as any)?.table_id ?? (r as any)?.tableId ?? "");
        if (!tid) continue;
        map[tid] = r;
      }

      setPosByTableId(map);
    } catch {
      // ignore
    }
  };
// =========================
// BLOCK 5/6
// =========================

  // ========================================================
  // PATCH A: markHotTables()
  // ========================================================
  const markHotTables = (newTables: any[]) => {
    try {
      const prev = prevSigRef.current;
      const changed: string[] = [];

      for (const t of newTables || []) {
        const id = String(t?.id || "");
        if (!id) continue;

        const sig = stableTableSignature(t);
        const old = prev.get(id);

        if (old != null && old !== sig) changed.push(id);
        prev.set(id, sig);
      }
      if (changed.length === 0) return;

      setHotTableIds((oldSet) => {
        const next = new Set(oldSet);
        for (const id of changed) next.add(id);
        return next;
      });

      if (hotTimerRef.current) window.clearTimeout(hotTimerRef.current);
      hotTimerRef.current = window.setTimeout(() => {
        setHotTableIds(new Set());
        hotTimerRef.current = null;
      }, 2200);
    } catch {
      // ignore
    }
  };

  // ========================================================
  // PATCH B: posStats + posUnpaidTop
  // ========================================================
  const posStats = useMemo(() => {
    const map = (posByTableId || {}) as Record<string, any>;

    let open = 0;
    let unpaid = 0;
    let openAmount = 0;

    for (const p of Object.values(map)) {
      const hasTicket = !!(p as any)?.has_order || !!(p as any)?.ticket_id;
      if (!hasTicket) continue;

      open += 1;

      const paid = !!(p as any)?.paid;
      const amountRaw = (p as any)?.amount;
      const amount = typeof amountRaw === "number" && Number.isFinite(amountRaw) ? amountRaw : 0;

      if (!paid) {
        unpaid += 1;
        openAmount += amount;
      }
    }

    openAmount = Math.round(openAmount * 100) / 100;
    return { open, unpaid, openAmount };
  }, [posByTableId]);

  const posUnpaidTop = useMemo(() => {
    const map = (posByTableId || {}) as Record<string, any>;

    const rows = Object.entries(map)
      .map(([tableId, p]) => {
        const hasTicket = !!(p as any)?.has_order || !!(p as any)?.ticket_id;
        if (!hasTicket) return null;

        const paid = !!(p as any)?.paid;
        if (paid) return null;

        const amountRaw = (p as any)?.amount;
        const amount =
          typeof amountRaw === "number" && Number.isFinite(amountRaw) ? amountRaw : null;

        const ageMin = minutesSince((p as any)?.last_order_at || (p as any)?.updated_at || null);

        return {
          tableId,
          ticketId: (p as any)?.ticket_id ?? null,
          amount,
          ageMin,
        };
      })
      .filter(Boolean) as Array<{
      tableId: string;
      ticketId: any;
      amount: number | null;
      ageMin: number;
    }>;

    rows.sort((a, b) => (asNumber(b.amount, 0) - asNumber(a.amount, 0)) || (b.ageMin - a.ageMin));
    return rows.slice(0, 5);
  }, [posByTableId]);

  // ========================================================
  // RESERVATIONS COUNT
  // ========================================================
  const loadReservationsCount = async (opts?: { force?: boolean }) => {
    if (!restaurantId) return;
    if (!isOnlineRef.current) return;

    const now = Date.now();
    const minGapMs = 1200;
    if (!opts?.force && now - lastResCountFetchAtRef.current < minGapMs) return;
    lastResCountFetchAtRef.current = now;

    try {
      const date = getLocalISODate();

      const [{ count: total, error: totalErr }, { count: cancelled, error: cancelledErr }] =
        await Promise.all([
          supabase
            .from("reservations")
            .select("id", { count: "exact" })
            .range(0, 0)
            .eq("restaurant_id", restaurantId)
            .eq("date", date),
          supabase
            .from("reservations")
            .select("id", { count: "exact" })
            .range(0, 0)
            .eq("restaurant_id", restaurantId)
            .eq("date", date)
            .in("status", ["Cancellata", "cancellata", "cancelled", "Cancelled"]),
        ]);

      if (!totalErr && typeof total === "number" && Number.isFinite(total))
        setReservationsCountToday(total);

      if (!cancelledErr && typeof cancelled === "number" && Number.isFinite(cancelled))
        setReservationsCancelledToday(cancelled);
    } catch {
      // ignore
    }
  };

  // ========================================================
  // SNAPSHOT LOADER
  // ========================================================

  // ========================================================
  // CLIENT NET DEDUPE (dev-proof)
  // - Evita fetch duplicati (StrictMode / re-render / realtime burst)
  // - Condivide la stessa Promise per la stessa richiesta
  // ========================================================
  const NET = useMemo(() => {
    const g = globalThis as any;
    if (!g.__cockpit_client_net) {
      g.__cockpit_client_net = {
        inflight: new Map<string, Promise<any>>(),
        lastDoneAt: new Map<string, number>(),
        bootAt: Date.now(),
      };
    }
    return g.__cockpit_client_net as {
      inflight: Map<string, Promise<any>>;
      lastDoneAt: Map<string, number>;
      bootAt: number;
    };
  }, []);

  const scheduleReload = () => {
    // coalesce: in un burst di eventi realtime, scheduliamo UNA sola reload
    if (reloadTimerRef.current) return;

    reloadTimerRef.current = window.setTimeout(() => {
      reloadTimerRef.current = null;

      // se tab nascosta, non sprechiamo chiamate: al ritorno ci penserà il prossimo tick
      if (typeof document !== "undefined" && document.hidden) return;

      void loadSnapshot({ silent: true, force: false });
    }, 200);
  };

  const loadSnapshot = async (opts?: { silent?: boolean; force?: boolean }) => {
    if (!restaurantId || !accessToken) return;
    if (!isOnlineRef.current) return;

    const now = Date.now();
    const dateISO = getLocalISODate();

    // cookie restaurant override (in caso di store momentaneamente vuoto)
    const ridCookie = (() => {
      try {
        const ck = typeof document !== "undefined" ? document.cookie : "";
        const m =
          ck.match(/(?:^|;\s*)active-restaurant-id=([^;]+)/i) ||
          ck.match(/(?:^|;\s*)restaurant_id=([^;]+)/i);
        return m ? decodeURIComponent(m[1]) : "";
      } catch {
        return "";
      }
    })();

    const effectiveRestaurantId = ridCookie || restaurantId;

    // key logica richiesta
    const reqKey = `snap|${effectiveRestaurantId}|${dateISO}|lite=1`;

    // 1) dedupe inflight: se già in corso (e non force), aspetta quella
    if (!opts?.force) {
      const inflight = NET.inflight.get(reqKey);
      if (inflight) {
        try {
          await inflight;
        } catch {
          // ignore
        }
        return;
      }
    }

    // 2) anti-burst: se abbiamo finito da pochissimo (e non force), salta
    const lastDone = NET.lastDoneAt.get(reqKey) || 0;
    const minGapMs = 650;
    if (!opts?.force && now - lastDone < minGapMs) return;

    // 3) evita doppioni locali
    if (busyRef.current) return;

    const run = (async () => {
      try {
        busyRef.current = true;
        lastFetchAtRef.current = now;
        setError(null);
        setLoading(!opts?.silent);

        if (abortRef.current) abortRef.current.abort();
        abortRef.current = new AbortController();

        const params = new URLSearchParams();
        params.set("date", dateISO);
        params.set("restaurantId", effectiveRestaurantId);
        params.set("lite", "1");

        const url = `/api/cockpit/realtime?${params.toString()}`;

        // fallback token da cookie se serve
        const cookieHeader = typeof document !== "undefined" ? document.cookie : "";
        const m = cookieHeader.match(/(?:^|;\s*)auth-token=([^;]+)/i);
        const cookieAccessToken = m ? decodeURIComponent(m[1]) : "";

        const res = await fetch(url, {
          cache: "no-store",
          signal: abortRef.current.signal,
          headers: {
            "Content-Type": "application/json",
            ...((accessToken || cookieAccessToken)
              ? { Authorization: `Bearer ${accessToken || cookieAccessToken}` }
              : {}),
          },
        });

        const data = await res.json().catch(() => null);

        if (!res.ok || !data?.ok) {
          const errorMsg = data?.error || res.statusText || "Errore aggiornamento";
          setError(errorMsg);
          return;
        }

        const snap = data.snapshot;
        setSnapshot(snap);

        const newTables = snap?.liveTables || snap?.tables || [];
        try {
          liveTableIdsRef.current = new Set(
            (newTables || [])
              .map((t: any) => String(t?.id || ""))
              .filter(Boolean),
          );
        } catch {
          liveTableIdsRef.current = new Set();
        }

        void loadReservationsCount({ force: false });
        void loadAiConfig({ force: false });
        void loadPosState({ force: false });
        void loadWeatherToday();
        void loadStaffToday();

        markHotTables(newTables);

        // marca fine richiesta (per minGap reale)
        NET.lastDoneAt.set(reqKey, Date.now());
      } catch (e: any) {
        if (String(e?.name || "") === "AbortError") return;
        console.error("❌ [COCKPIT] Network error:", e);
        setError("Errore di rete");
      } finally {
        setLoading(false);
        busyRef.current = false;
      }
    })();

    NET.inflight.set(reqKey, run);

    try {
      await run;
    } finally {
      const cur = NET.inflight.get(reqKey);
      if (cur === run) NET.inflight.delete(reqKey);
    }
  };

  useEffect(() => {
    if (!restaurantId || !accessToken) return;
    void loadSnapshot({ force: true, silent: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restaurantId, accessToken]);

  // ========================================================
  // REALTIME
  // ========================================================
  useEffect(() => {
    if (!autoRefresh || !restaurantId || !accessToken) {
      setRtStatus("OFF");
      return;
    }

    // se sei offline, non provare a sottoscrivere: resta stabile e riprova quando torna online
    if (!isOnlineRef.current) {
      setRtStatus("OFF");
      return;
    }

    setRtStatus("CONNECTING");

    let alive = true;

    const clearRetry = () => {
      if (rtRetryTimerRef.current) window.clearTimeout(rtRetryTimerRef.current);
      rtRetryTimerRef.current = null;
    };

    const chRef: { current: any } = { current: null };

    const startChannel = () => {
      if (!alive) return null;
      if (!isOnlineRef.current) {
        setRtStatus("OFF");
        return null;
      }

      const ch = supabase
        .channel(`cockpit-live-${restaurantId}`)
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "table_occupancy",
            filter: `restaurant_id=eq.${restaurantId}`,
          },
          () => {
            setRtLastEventAt(new Date().toISOString());
            scheduleReload();
          }
        )
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "reservations",
            filter: `restaurant_id=eq.${restaurantId}`,
          },
          () => {
            setRtLastEventAt(new Date().toISOString());
            scheduleReload();
            void loadReservationsCount({ force: false });
          }
        )
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "pos_table_state",
            filter: `restaurant_id=eq.${restaurantId}`,
          },
          () => {
            setRtLastEventAt(new Date().toISOString());
            void loadPosState({ force: false });
          }
        )
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "table_events",
            filter: `restaurant_id=eq.${restaurantId}`,
          },
          (payload: any) => {
            const tid = String(payload?.new?.table_id || payload?.old?.table_id || "").trim();

            // se abbiamo liveTableIds, ignora eventi di tavoli non presenti nello snapshot
            const live = liveTableIdsRef.current;
            if (tid && live && live.size > 0 && !live.has(tid)) return;

            setRtLastEventAt(new Date().toISOString());
            scheduleReload();
          }
        )
        .subscribe((status: any) => {
          if (!alive) return;

          if (status === "SUBSCRIBED") {
            rtAttemptRef.current = 0;
            clearRetry();
            setRtStatus("LIVE");
            return;
          }

          if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
            // backoff esponenziale (max ~30s) + jitter leggero
            rtAttemptRef.current = Math.min(rtAttemptRef.current + 1, 6);
            const base = Math.min(30_000, 900 * Math.pow(2, rtAttemptRef.current));
            const jitter = Math.floor(Math.random() * 250);
            const delay = base + jitter;

            setRtStatus("ERROR");
            clearRetry();

            rtRetryTimerRef.current = window.setTimeout(() => {
              if (!alive) return;
              if (!isOnlineRef.current) {
                setRtStatus("OFF");
                return;
              }

              try {
                if (chRef.current) supabase.removeChannel(chRef.current);
              } catch {}

              chRef.current = startChannel();
            }, delay);

            return;
          }

          setRtStatus("CONNECTING");
        });

      return ch;
    };

    clearRetry();
    chRef.current = startChannel();

    return () => {
      alive = false;
      clearRetry();
      try {
        if (chRef.current) supabase.removeChannel(chRef.current);
      } catch {}
      setRtStatus("OFF");
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restaurantId, autoRefresh, accessToken, isOnline]);

  // ========================================================
  // DERIVED SAFE (useMemo)
  // ========================================================

  const tablesSafe = useMemo<any[]>(() => {
    const t = (snapshot as any)?.liveTables || (snapshot as any)?.tables || [];
    return Array.isArray(t) ? t : [];
  }, [snapshot]);

  const checkinFeedSafe = useMemo<any[]>(() => {
    const feed =
      (snapshot as any)?.checkinFeed ||
      (snapshot as any)?.arrivals ||
      (snapshot as any)?.reservations ||
      [];
    return Array.isArray(feed) ? feed : [];
  }, [snapshot]);

  const queueSorted = useMemo(() => {
    const q =
      (snapshot as any)?.serviceQueue ||
      (snapshot as any)?.service_queue ||
      (snapshot as any)?.queue ||
      [];
    const arr = Array.isArray(q) ? q : [];
    const mapped = arr
      .map((it: any) => {
        const minutes =
          typeof it?.minutes === "number"
            ? it.minutes
            : minutesSince(it?.startedAt || it?.createdAt || it?.created_at || null);
        return {
          ...it,
          minutes,
          key: String(it?.id || it?.table_id || it?.reservation_id || it?.created_at || clockTick),
        };
      })
      .filter((x: any) => Number.isFinite(x.minutes));
    mapped.sort((a: any, b: any) => b.minutes - a.minutes);
    return mapped.slice(0, 10);
  }, [snapshot, clockTick]);

  const tableCounts = useMemo(() => {
    const now = new Date(clockTick);
    const todayISO = getLocalISODate();

    let free = 0;
    let occupied = 0;
    let blocked = 0;
    let arriving = 0;
    let reserved = 0;

    for (const t of tablesSafe) {
      const st = deriveTableStateSmart(t, checkinFeedSafe, now, todayISO).state;
      if (st === "FREE") free += 1;
      else if (st === "OCCUPIED") occupied += 1;
      else if (st === "BLOCKED") blocked += 1;
      else if (st === "ARRIVING") arriving += 1;
      else if (st === "RESERVED") reserved += 1;
    }

    return { free, occupied, blocked, arriving, reserved };
  }, [tablesSafe, checkinFeedSafe, clockTick]);

  const freeTablesCount = tableCounts.free;
  const occupiedTablesCount = tableCounts.occupied;
  const blockedTablesCount = tableCounts.blocked;
  const arrivingTablesCount = tableCounts.arriving;
  const reservedTablesCount = tableCounts.reserved;

  const occupancyPct = useMemo(
    () =>
      tablesSafe.length > 0 ? Math.round((occupiedTablesCount / tablesSafe.length) * 100) : 0,
    [tablesSafe.length, occupiedTablesCount]
  );

  const longOccCount = useMemo(() => {
    const now = new Date(clockTick);
    const todayISO = getLocalISODate();

    return tablesSafe.filter((t: any) => {
      const st = deriveTableStateSmart(t, checkinFeedSafe, now, todayISO).state;
      const mins = t.minutesOccupied ?? minutesSince(t.check_in_time);
      return st === "OCCUPIED" && mins >= longOccMin;
    }).length;
  }, [tablesSafe, checkinFeedSafe, clockTick, longOccMin]);

  const selectedTableFresh = useMemo(() => {
    if (!selectedTable?.id) return null;
    const id = String(selectedTable.id);
    return tablesSafe.find((t: any) => String(t.id) === id) || selectedTable;
  }, [selectedTable, tablesSafe]);

  const filteredTables = useMemo(() => {
    const q = safeLower(search);
    const now = new Date(clockTick);
    const todayISO = getLocalISODate();

    return tablesSafe.filter((t: any) => {
      const sig = deriveTableStateSmart(t, checkinFeedSafe, now, todayISO);
      const st = sig.state;

      const mins = t.minutesOccupied ?? minutesSince(t.check_in_time);

      if (filter === "FREE" && st !== "FREE") return false;
      if (filter === "OCCUPIED" && st !== "OCCUPIED") return false;
      if (filter === "ARRIVING" && st !== "ARRIVING") return false;
      if (filter === "RESERVED" && st !== "RESERVED") return false;
      if (filter === "BLOCKED" && st !== "BLOCKED") return false;
      if (filter === "LONG" && !(st === "OCCUPIED" && mins >= longOccMin)) return false;

      // Quick focus: only Reserved + Arriving (ideal for accoglienza)
      if (focusArrivals && !(st === "ARRIVING" || st === "RESERVED")) return false;

      if (!q) return true;

      const hay = [
        String(t.table_number ?? ""),
        String(t.table_label ?? ""),
        String(t.area_name ?? ""),
        String(t.guest_name ?? ""),
        String(sig?.reservation ? reservationNameOf(sig.reservation) : ""),
        String(sig?.reservation ? reservationTimeOf(sig.reservation) : ""),
      ]
        .join(" ")
        .toLowerCase();

      return hay.includes(q);
    });
  }, [tablesSafe, checkinFeedSafe, clockTick, search, filter, focusArrivals, longOccMin]);

  const tablesByArea = useMemo(() => {
    const map = new Map<string, any[]>();
    for (const t of filteredTables) {
      const area = String(t.area_name || t.area || "Area").trim() || "Area";
      if (!map.has(area)) map.set(area, []);
      map.get(area)!.push(t);
    }

    const now = new Date(clockTick);
    const todayISO = getLocalISODate();

    const out = [...map.entries()].map(([area, raw]) => {
      const list = raw.sort(
        (a: any, b: any) => asNumber(a.table_number, 0) - asNumber(b.table_number, 0)
      );

      const stats: Record<TableState, number> = {
        FREE: 0,
        OCCUPIED: 0,
        ARRIVING: 0,
        RESERVED: 0,
        BLOCKED: 0,
        OTHER: 0,
      };

      for (const t of list) {
        const s = deriveTableStateSmart(t, checkinFeedSafe, now, todayISO).state;
        stats[s] = (stats[s] || 0) + 1;
      }

      return { area, list, stats };
    });

    out.sort((a, b) => a.area.localeCompare(b.area));
    return out;
  }, [filteredTables, checkinFeedSafe, clockTick]);

  const staffSummary = useMemo(() => {
    if (!Array.isArray(staffToday) || staffToday.length === 0) return null;

    const byRole = new Map<string, { alloc: number; rec: number }>();
    for (const r of staffToday) {
      const role = String(r.role || "ruolo").toLowerCase();
      const alloc = asNumber(r.count_allocated, 0);
      const rec = asNumber(r.count_recommended_by_ai, 0);
      const prev = byRole.get(role) || { alloc: 0, rec: 0 };
      byRole.set(role, { alloc: prev.alloc + alloc, rec: prev.rec + rec });
    }

    const rows = [...byRole.entries()].map(([role, v]) => ({
      role,
      alloc: v.alloc,
      rec: v.rec,
    }));
    rows.sort((a, b) => b.rec - b.alloc - (a.rec - a.alloc));
    const topGap = rows[0] ? rows[0].rec - rows[0].alloc : 0;
    return { rows: rows.slice(0, 4), topGap };
  }, [staffToday]);

  const tableLabelById = useMemo(() => {
    const map: Record<string, string> = {};
    for (const t of tablesSafe) {
      const id = String(t?.id || "");
      if (!id) continue;
      map[id] = String(t.table_label || t.table_number || id);
    }
    return map;
  }, [tablesSafe]);

  // ========================================================
  // LATE / NO-SHOW (computed)
  // ========================================================

  const lateAndNoShow = useMemo(() => {
    const dateISO = String((snapshot as any)?.date || getLocalISODate());
    const now = Date.now();

    // Merge sources so alerts stay aligned even if snapshot.checkinFeed is missing/partial:
    // 1) snapshot feed (checkinFeed/arrivals/reservations)
    // 2) fallback derived from tables when they carry reservation signals (assigned booking)
    const merged: any[] = [];
    const seen = new Set<string>();

    const pushUnique = (r: any, keyHint?: string) => {
      if (!r) return;
      const rid = String(reservationIdOf(r) || "");
      const key = rid || String(keyHint || "");
      if (!key) return;
      if (seen.has(key)) return;
      seen.add(key);
      merged.push(r);
    };

    const baseFeed = Array.isArray(checkinFeedSafe) ? checkinFeedSafe : [];
    for (const r of baseFeed) {
      const timeStr = reservationTimeOf(r) || "";
      const name = reservationNameOf(r) || "";
      const tableKey = String((r as any)?.table_id || (r as any)?.tableId || "");
      pushUnique(r, `${tableKey}|${timeStr}|${name}`);
    }

    const baseTables = Array.isArray(tablesSafe) ? tablesSafe : [];
    for (const t of baseTables) {
      if (!t) continue;
      const base = deriveTableState((t as any)?.status);
      if (base === "OCCUPIED" || base === "BLOCKED") continue;
      if (!tableHasReservationSignal(t)) continue;
      const r = reservationLikeFromTable(t, null);
      if (!r) continue;
      const timeStr = reservationTimeOf(r) || "";
      const name = reservationNameOf(r) || "";
      const tableKey = String((t as any)?.id || (t as any)?.table_id || "");
      pushUnique(r, `${tableKey}|${timeStr}|${name}`);
    }

    const late: Array<any> = [];
    const noshow: Array<any> = [];

    for (const r of merged) {
      if (!r) continue;
      if (isCancelledReservation(r)) continue;
      if (isCheckedInReservation(r)) continue;

      const timeStr = reservationTimeOf(r);
      const mm = parseHHMMToMinutes(timeStr);
      if (mm == null) continue;

      const sched = localDateAtMinutes(dateISO, mm).getTime();
      const diffMin = Math.floor((now - sched) / 60000);
      if (diffMin < lateGraceMin) continue;

      const rid = reservationIdOf(r);
      const name = reservationNameOf(r);
      const pax = reservationPaxOf(r);

      const payload = {
        reservationId: rid,
        name,
        pax,
        time: timeStr,
        diffMin,
        raw: r,
      };

      if (diffMin >= noShowMin) noshow.push(payload);
      else late.push(payload);
    }

    late.sort((a, b) => b.diffMin - a.diffMin);
    noshow.sort((a, b) => b.diffMin - a.diffMin);

    const latePax = late.reduce((s, x) => s + asNumber(x.pax, 0), 0);
    const noShowPax = noshow.reduce((s, x) => s + asNumber(x.pax, 0), 0);

    return {
      late,
      noshow,
      lateCount: late.length,
      noShowCount: noshow.length,
      latePax,
      noShowPax,
      lateIds: new Set(late.map((x) => x.reservationId).filter(Boolean)),
      noShowIds: new Set(noshow.map((x) => x.reservationId).filter(Boolean)),
    };
  }, [checkinFeedSafe, tablesSafe, snapshot, lateGraceMin, noShowMin]);

  // Toast + log (dedupe)
  useEffect(() => {
    const now = Date.now();
    const toastCooldownMs = 2200;

    const maybeToast = (msg: string, level: ToastLevel) => {
      if (now - lastAlertsToastAtRef.current < toastCooldownMs) return;
      lastAlertsToastAtRef.current = now;
      showToast(msg, level);
    };

    // Late
    for (const it of lateAndNoShow.late) {
      const id = String(it.reservationId || "");
      if (!id) continue;
      if (lateAlertedIdsRef.current.has(id)) continue;

      lateAlertedIdsRef.current.add(id);
      maybeToast(`⏰ Cliente in ritardo: ${it.name} (${it.time}) +${it.diffMin}m`, "warn");

      const sev: "warn" | "danger" =
        it.diffMin >= Math.max(lateGraceMin + 20, noShowMin - 5) ? "danger" : "warn";

      void logAlert({
        alert_type: "LATE",
        reservation_id: id,
        severity: sev,
        message: `Cliente in ritardo di ${it.diffMin}m · ${it.name} · ${it.time} · pax ${it.pax}`,
      });

      void maybeNotifyDirector({
        kind: "LATE",
        severity: sev,
        title: "⏰ Cliente in ritardo",
        message: `Cliente in ritardo di ${it.diffMin}m · ${it.name} · ${it.time} · pax ${it.pax}`,
        reservationId: id,
        tableId: null,
        cooldownMs: 4 * 60_000,
      });

      break;
    }

    // No-show
    for (const it of lateAndNoShow.noshow) {
      const id = String(it.reservationId || "");
      if (!id) continue;
      if (noShowAlertedIdsRef.current.has(id)) continue;

      noShowAlertedIdsRef.current.add(id);
      maybeToast(`🚫 Cliente in forte ritardo: ${it.name} (${it.time}) +${it.diffMin}m`, "error");

      const sev: "danger" | "critical" = it.diffMin >= noShowMin + 15 ? "critical" : "danger";

      void logAlert({
        alert_type: "NOSHOW",
        reservation_id: id,
        severity: sev,
        message: `Cliente in forte ritardo di ${it.diffMin}m · ${it.name} · ${it.time} · pax ${it.pax}`,
      });

      void maybeNotifyDirector({
        kind: "NOSHOW",
        severity: sev,
        title: "🚫 Cliente in forte ritardo",
        message: `Cliente in forte ritardo di ${it.diffMin}m · ${it.name} · ${it.time} · pax ${it.pax}`,
        reservationId: id,
        tableId: null,
        cooldownMs: 6 * 60_000,
      });

      break;
    }

    // Queue critical
    const top = queueSorted[0];
    if (top && asNumber(top.minutes, 0) >= SERVICE_QUEUE_THRESHOLDS.critical) {
      const key = String(top.key || "queue");
      const last = queueCritAlertedRef.current.get(key) || 0;
      if (now - last > 10 * 60_000) {
        queueCritAlertedRef.current.set(key, now);
        maybeToast(`🔥 Tavolo fermo da troppo: ${top.minutes}m`, "error");

        void logAlert({
          alert_type: "QUEUE_CRITICAL",
          reservation_id: String(top.reservation_id || top.reservationId || "") || null,
          table_id: String(top.table_id || top.tableId || "") || null,
          severity: "critical",
          message: `Tavolo fermo da ${top.minutes}m`,
        });

        void maybeNotifyDirector({
          kind: "QUEUE_CRITICAL",
          severity: "critical",
          title: "🔥 Tavolo fermo da troppo",
          message: `Tavolo fermo da ${top.minutes}m · ${String(
            top.title || top.label || top.table_label || top.table_number || "item"
          )}`,
          reservationId: String(top.reservation_id || top.reservationId || "") || null,
          tableId: String(top.table_id || top.tableId || "") || null,
          cooldownMs: 10 * 60_000,
        });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lateAndNoShow, noShowMin, lateGraceMin, queueSorted]);

  // ========================================================
  // ACTIONS
  // ========================================================

  const handleToggleBookmark = (id: string) => {
    setTableBookmarks((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleAddNote = () => {
    if (!selectedTableFresh?.id) return;
    const text = noteDraft.trim();
    if (!text) return;

    const note: TableNote = {
      tableId: String(selectedTableFresh.id),
      text,
      createdAt: new Date().toISOString(),
    };
    setTableNotes((prev) => [...prev, note]);
    setNoteDraft("");
    showToast("📝 Nota salvata", "ok");
  };

  const handleExportSnapshot = () => {
    try {
      const payload = { exportedAt: new Date().toISOString(), snapshot };
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `cockpit_snapshot_${getLocalISODate()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast("📦 Snapshot esportata", "ok");
    } catch {
      showToast("Errore export", "error");
    }
  };

  const toWaDigits = (raw: string): string | null => {
    const s = String(raw || "").trim();
    if (!s) return null;
    // keep digits only
    let d = s.replace(/\D/g, "");
    if (!d) return null;
    // normalize 00-prefixed international numbers
    if (d.startsWith("00")) d = d.slice(2);
    // avoid leading zeros-only numbers
    d = d.replace(/^0+(?=\d{8,})/, "");
    return d.length >= 8 ? d : null;
  };

  const handleOpenWhatsApp = (table: any) => {
    const r =
      table?.guest_phone ||
      table?.phone ||
      table?.guestPhone ||
      table?.customer_phone ||
      table?.phone_number ||
      table?.mobile ||
      table?.tel ||
      table?.whatsapp ||
      table?.whatsapp_phone ||
      "";
    const phone = String(r || "").trim();
    const digits = toWaDigits(phone);
    if (!digits) {
      showToast("Numero non disponibile per WhatsApp", "warn");
      return;
    }
    const name = String(table?.guest_name || "Ospite");
    const pax = table?.guest_pax ?? "";
    const time = String(table?.guest_time || "");
    const msg = encodeURIComponent(
      `Ciao ${name}! Confermiamo prenotazione ${time ? `ore ${time}` : ""}${pax ? ` per ${pax} pax` : ""}.`
    );
    // wa.me expects digits only (no +)
    window.open(`https://wa.me/${digits}?text=${msg}`, "_blank", "noopener,noreferrer");
  };

  const handleMarkFullySeated = async (tableId: string) => {
    setActionBusy(tableId);
    try {
      await apiMarkTableFullySeated(tableId);
      showToast("✅ Segnato: tutti seduti", "ok");
      scheduleReload();
    } catch (e: any) {
      showToast(e?.message || "Errore", "error");
    } finally {
      setActionBusy(null);
    }
  };

  const handleUnsetFullySeated = async (tableId: string) => {
    setActionBusy(tableId);
    try {
      await apiUnsetTableFullySeated(tableId);
      showToast("↩️ Annullato: tutti seduti", "ok");
      scheduleReload();
    } catch (e: any) {
      showToast(e?.message || "Errore", "error");
    } finally {
      setActionBusy(null);
    }
  };

  const handleCheckout = async (tableId: string) => {
    setActionBusy(tableId);
    try {
      await apiCheckoutTable(tableId);
      showToast("💳 Checkout eseguito", "ok");
      scheduleReload();
    } catch (e: any) {
      showToast(e?.message || "Errore checkout", "error");
    } finally {
      setActionBusy(null);
    }
  };

  // AI ask (rich fallback + auto-enrich if minimal response)
  const handleAskAI = async () => {
    if (!snapshot || !restaurantId) return;
    if (aiLoading) return;

    setShowAIModal(true);
    setAiLoading(true);
    setAiAnalysis(null);

    try {
      // -----------------------------
      // SAFE data from snapshot
      // -----------------------------
      const tables = (snapshot as any)?.liveTables || (snapshot as any)?.tables || [];
      const tablesArr: any[] = Array.isArray(tables) ? tables : [];

      const now = new Date(clockTick);
      const todayISO = getLocalISODate();
      const stateOf = (t: any) => deriveTableStateSmart(t, checkinFeedSafe, now, todayISO).state;

      const occupiedCount = tablesArr.filter((t) => stateOf(t) === "OCCUPIED").length;
      const freeCount = tablesArr.filter((t) => stateOf(t) === "FREE").length;

      const occupancyPctLocal =
        tablesArr.length > 0 ? Math.round((occupiedCount / tablesArr.length) * 100) : 0;

      const inHousePaxLocal = tablesArr
        .filter((t) => stateOf(t) === "OCCUPIED")
        .reduce((sum, t) => {
          const pax = asNumber(t?.guest_pax, NaN);
          if (Number.isFinite(pax)) return sum + pax;
          const res = reservationLikeFromTable(t, snapshot);
          return sum + asNumber((res as any)?.pax, 0);
        }, 0);

      // -----------------------------
      // Late / NoShow lists (safe)
      // -----------------------------
      const lateList: any[] = Array.isArray((snapshot as any)?.lateArrivals)
        ? (snapshot as any).lateArrivals
        : Array.isArray((snapshot as any)?.delays?.late)
        ? (snapshot as any).delays.late
        : [];

      const noShowList: any[] = Array.isArray((snapshot as any)?.noShowArrivals)
        ? (snapshot as any).noShowArrivals
        : Array.isArray((snapshot as any)?.delays?.noShow)
        ? (snapshot as any).delays.noShow
        : [];

      const lateCountLocal = lateList.length;
      const noShowCountLocal = noShowList.length;

      const latePaxLocal = lateList.reduce((s, r) => s + asNumber(r?.pax, 0), 0);
      const noShowPaxLocal = noShowList.reduce((s, r) => s + asNumber(r?.pax, 0), 0);

      // -----------------------------
      // Service Queue CRIT (safe)
      // -----------------------------
      const queue =
        (snapshot as any)?.serviceQueue ||
        (snapshot as any)?.service_queue ||
        (snapshot as any)?.serviceQueueItems ||
        [];

      const queueArr: any[] = Array.isArray(queue) ? queue : [];

      const serviceQueueCriticalLocal = queueArr.filter((q) => {
        const mins = asNumber(q?.minutes, minutesSince(q?.startedAt || q?.createdAt || null));
        return mins >= SERVICE_QUEUE_THRESHOLDS.critical;
      }).length;

      // -----------------------------
      // POS safe values
      // -----------------------------
      const posOpen = asNumber((posStats as any)?.open, 0);
      const posUnpaid = asNumber((posStats as any)?.unpaid, 0);
      const posOpenAmountNum = asNumber((posStats as any)?.openAmount, 0);
      const posOpenAmount = Number.isFinite(posOpenAmountNum) ? posOpenAmountNum : 0;

      const unpaidTopSafe = Array.isArray(posUnpaidTop) ? posUnpaidTop : [];

      // -----------------------------
      // API call
      // -----------------------------
      const res = await fetch("/api/assistant_v7", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "cockpit_decision_cards",
          restaurantId,
          config: aiConfig,
          snapshot,
          metrics: {
            noShowArrivalsCount: noShowCountLocal,
            lateArrivalsCount: lateCountLocal,
            serviceQueueCritical: serviceQueueCriticalLocal,
            pos: {
              openTickets: posOpen,
              unpaidTickets: posUnpaid,
              openAmount: posOpenAmount,
              unpaidTop: unpaidTopSafe,
            },
          },
        }),
      });

      const json = await res.json().catch(() => null);
      const raw = String(json?.analysis || json?.text || "").trim();

      const fallbackLines = [
        "Decision Cards (fallback locale)",
        "",
        `🔴 Forti ritardi: ${noShowCountLocal} (pax ${noShowPaxLocal})`,
        `🟡 Clienti in ritardo: ${lateCountLocal} (pax ${latePaxLocal})`,
        `🚨 Tavoli fermi: ${serviceQueueCriticalLocal}`,
        `💳 POS: conti aperti ${posOpen} · non pagati ${posUnpaid} · € ${posOpenAmount.toFixed(2)}`,
        "",
        `📊 Occupazione: ${occupancyPctLocal}% | In sala (pax): ${inHousePaxLocal} | Tavoli: ${occupiedCount} occupati, ${freeCount} liberi`,
        `🔥 Tavoli oltre soglia lunga permanenza: ${longOccCount} (soglia ${longOccMin}m)`,
        "",
        "Suggerimenti rapidi:",
        serviceQueueCriticalLocal > 0
          ? "• Priorità: sbloccare i tavoli fermi (assegna runner/capo sala)."
          : "• Flusso cucina sotto controllo.",
        noShowCountLocal >= 1
          ? "• Forte ritardo: chiama subito, valuta rilascio/riassegno tavolo."
          : "• Forti ritardi: 0.",
        lateCountLocal >= 1 ? "• Ritardi: soft-hold e update accoglienza." : "• Ritardi: 0.",
        longOccCount > 0
          ? "• Lunga permanenza: check discreto, proposta caffè/dessert, poi conto."
          : "• Permanenze ok.",
        "",
        "Apri il pannello Direttore a destra per azioni rapide.",
      ];

      if (res.ok && json?.ok && raw) {
        if (raw.length < 140) setAiAnalysis(raw + "\n\n" + fallbackLines.join("\n"));
        else setAiAnalysis(raw);
      } else {
        setAiAnalysis(fallbackLines.join("\n"));
      }
    } catch {
      setAiAnalysis("Errore AI: route non disponibile o errore di rete.");
    } finally {
      setAiLoading(false);
    }
  };

// =========================
// BLOCK 6/6
// =========================

  // ========================================================
  // EARLY RETURN (error state)
  // ========================================================
  if (error) {
    return (
      <div
        className={`min-h-screen ${UI.shipBg} bg-slate-950 text-slate-50 px-4 sm:px-6 py-6 flex items-center justify-center`}
      >
        <div className="max-w-md rounded-3xl border border-rose-400/70 bg-rose-950/30 p-8 text-center shadow-[0_0_30px_rgba(244,63,94,0.25)]">
          <AlertTriangle className="w-8 h-8 text-rose-300 mx-auto mb-4" />
          <p className="text-rose-200 text-sm mb-4">{error}</p>
          <button
            onClick={() => void loadSnapshot({ force: true, silent: false })}
            className="inline-flex items-center gap-2 rounded-lg border border-rose-400/70 bg-rose-950/50 px-4 py-2 text-sm font-medium text-rose-100 hover:bg-rose-500/10 transition"
          >
            <RefreshCw className="w-4 h-4" />
            Riprova
          </button>
        </div>
      </div>
    );
  }

  if (!snapshot) {
    return (
      <main className={`min-h-screen ${UI.shipBg} bg-slate-950 text-slate-50 px-4 sm:px-6 py-6`}>
        <div className="max-w-screen-2xl mx-auto space-y-6">
          <div className="h-12 bg-slate-800/50 rounded-2xl animate-pulse" />
          <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
            {[...Array(5)].map((_, i) => (
              <KPISkeleton key={i} />
            ))}
          </div>
        </div>
      </main>
    );
  }

  // ========================================================
  // MAIN RENDER
  // ========================================================

  const rtChip = (() => {
    if (!autoRefresh) {
      if (!isOnline) {
        return {
          text: "RT: OFFLINE",
          cls: "border-amber-400/60 bg-amber-950/25 text-amber-100 shadow-[0_0_14px_rgba(245,158,11,0.18)]",
          icon: <WifiOff className="w-3 h-3" />,
        };
      }

      return {
        text: "RT: OFF",
        cls: "border-slate-700 bg-slate-950/70 text-slate-200",
        icon: <Layers className="w-3 h-3" />,
      };
    }

    if (rtStatus === "LIVE") {
      return {
        text: "RT: LIVE",
        cls:
          "border-emerald-400/70 bg-emerald-950/25 text-emerald-100 shadow-[0_0_14px_rgba(16,185,129,0.18)]",
        icon: <Sparkles className="w-3 h-3" />,
      };
    }
    if (rtStatus === "ERROR") {
      return {
        text: "RT: ERROR",
        cls:
          "border-rose-400/70 bg-rose-950/25 text-rose-100 shadow-[0_0_14px_rgba(244,63,94,0.18)]",
        icon: <AlertTriangle className="w-3 h-3" />,
      };
    }
    return {
      text: "RT: ...",
      cls: "border-amber-300/70 bg-amber-950/20 text-amber-100",
      icon: <Timer className="w-3 h-3" />,
    };
  })();

  return (
    <main className={`min-h-screen ${UI.shipBg} bg-slate-950 text-slate-50 px-4 sm:px-6 py-6 font-sans`}>
      {toast && <ToastBar message={toast.message} level={toast.level} onClose={() => setToast(null)} />}

      <AIAnalysisModal
        analysis={showAIModal ? aiAnalysis : null}
        isLoading={showAIModal ? aiLoading : false}
        onClose={() => {
          setShowAIModal(false);
          setAiAnalysis(null);
        }}
      />

      <DirectorPanelModal
        open={showDirectorPanel}
        restaurantId={restaurantId}
        onClose={() => setShowDirectorPanel(false)}
        channels={notifyChannels}
        setChannels={setNotifyChannels}
        onSendTest={(opts) => {
          void handleDirectorTest(opts);
        }}
        testState={directorTest}
        disabled={directorDisabledRef.current}
      />

      <div className="max-w-screen-2xl mx-auto space-y-6">
        {/* HEADER */}
        <header className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold flex items-center gap-3 bg-gradient-to-r from-cyan-200 via-fuchsia-200 to-lime-200 bg-clip-text text-transparent">
              <Rocket className="w-8 h-8 text-cyan-300 drop-shadow-[0_0_10px_rgba(34,211,238,0.45)]" />
              CENTRO DI CONTROLLO
              {autoRefresh ? (
                <span className="ml-2 text-[10px] uppercase text-emerald-100 border border-emerald-400/70 bg-emerald-950/25 px-2 py-0.5 rounded-full shadow-[0_0_14px_rgba(16,185,129,0.20)]">
                  live
                </span>
              ) : null}
            </h1>

            <p className="text-sm text-slate-400 mt-2">
              {formatDateItalian((snapshot as any).date, (snapshot as any).weekdayLabel)}
            </p>

            {/* HUD */}
            <div className="mt-3 flex flex-wrap gap-2">
              <HUDChip
                text={autoRefresh ? "REALTIME" : "MANUAL"}
                cls="border-white/10 bg-white/[0.05] text-slate-200/80"
                icon={autoRefresh ? <Sparkles className="w-3 h-3" /> : <Layers className="w-3 h-3" />}
              />

              <HUDChip text={rtChip.text} cls={rtChip.cls} icon={rtChip.icon} />

              {rtLastEventAt ? (
                <HUDChip
                  text={`Last: ${formatTime(rtLastEventAt)}`}
                  cls="border-white/10 bg-white/[0.05] text-slate-200/80"
                  icon={<Activity className="w-3 h-3" />}
                />
              ) : null}

              <HUDChip
                text={`DIR ${String(directorRuntime.status || "idle").toUpperCase()} • ${formatAgo(directorRuntime.lastAttemptAt)}`}
                cls="border-cyan-400/30 bg-cyan-950/20 text-cyan-100 shadow-[0_0_16px_rgba(34,211,238,0.12)]"
                icon={<Brain className="w-3 h-3" />}
                title={`OK: ${formatAgo(directorRuntime.lastOkAt)} | ERR: ${formatAgo(directorRuntime.lastErrorAt)} | CD: ${formatCooldown(directorRuntime.cooldownUntil)}`}
              />

              {!isOnline ? (
                <HUDChip
                  text="Offline"
                  cls="border-rose-400/75 bg-rose-950/30 text-rose-100 shadow-[0_0_14px_rgba(244,63,94,0.20)]"
                  icon={<WifiOff className="w-3 h-3" />}
                />
              ) : (
                <HUDChip
                  text="Online"
                  cls="border-white/10 bg-white/[0.05] text-slate-200/80"
                  icon={<Wifi className="w-3 h-3" />}
                />
              )}

              <HUDChip
                text={`Occupazione ${occupancyPct}%`}
                cls="border-white/10 bg-white/[0.05] text-slate-200/80"
                icon={<TrendingUp className="w-3 h-3" />}
              />

              {lateAndNoShow.lateCount > 0 ? (
                <HUDChip
                  text={`Ritardi ${lateAndNoShow.lateCount}`}
                  cls="border-amber-300/70 bg-amber-950/20 text-amber-100"
                  icon={<Timer className="w-3 h-3" />}
                  title={`Pax ritardo: ${lateAndNoShow.latePax}`}
                />
              ) : null}

              {lateAndNoShow.noShowCount > 0 ? (
                <HUDChip
                  text={`No-show ${lateAndNoShow.noShowCount}`}
                  cls="border-rose-400/70 bg-rose-950/25 text-rose-100"
                  icon={<ShieldAlert className="w-3 h-3" />}
                  title={`Pax no-show: ${lateAndNoShow.noShowPax}`}
                />
              ) : null}

              {staffSummary ? (
                <HUDChip
                  text={`Staff gap: ${
                    staffSummary.topGap > 0 ? `+${staffSummary.topGap}` : staffSummary.topGap
                  }`}
                  cls={
                    staffSummary.topGap > 0
                      ? "border-amber-300/70 bg-amber-950/20 text-amber-100"
                      : "border-white/10 bg-white/[0.05] text-slate-200/80"
                  }
                  icon={<Users className="w-3 h-3" />}
                  title="Differenza tra raccomandato e allocato"
                />
              ) : null}

              {typeof reservationsCountToday === "number" ? (
                <HUDChip
                  text={`Prenotazioni: ${reservationsCountToday}`}
                  cls="border-white/10 bg-white/[0.05] text-slate-200/80"
                  icon={<Users className="w-3 h-3" />}
                  title={
                    typeof reservationsCancelledToday === "number"
                      ? `Cancellate: ${reservationsCancelledToday}`
                      : undefined
                  }
                />
              ) : null}

              <HUDChip
                text={`Notify: ${notifyChannels.telegram ? "TG " : ""}${notifyChannels.whatsapp ? "WA" : ""}${
                  !notifyChannels.telegram && !notifyChannels.whatsapp ? "Cockpit" : ""
                }`}
                cls="border-white/10 bg-white/[0.05] text-slate-200/80"
                icon={<MessageCircle className="w-3 h-3" />}
                title="Canali notifica Direzione"
              />

              {weatherStatus !== "disabled" ? (
                <div className="mt-3">
                  <WeatherBadge2030 status={weatherStatus} forecast={weatherForecast} todayRow={weatherToday} />
                </div>
              ) : null}
            </div>
          </div>

          {/* COMMAND BAR */}
          <div className="flex items-center gap-2 flex-wrap justify-end">
            <div
              className="rounded-3xl border border-slate-700/60 bg-slate-950/40 p-3 shadow-[0_0_26px_rgba(15,23,42,0.55)] backdrop-blur-md"
              title="Direzione (AI Director 2030)"
            >
              <div className="flex items-center justify-between gap-3 px-1 pb-2">
                <div className="flex items-center gap-2">
                  <div className="text-[11px] tracking-[0.18em] uppercase text-slate-300/80">
                    Direzione
                  </div>
                  <div className="text-[11px] text-slate-400/70">
                    Director 2030
                  </div>
                </div>
                <div className="text-[11px] text-slate-400/60">
                  Quick actions
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleAskAI}
                  disabled={aiLoading || !snapshot}
                  className="inline-flex items-center gap-2 rounded-xl border border-purple-400/80 bg-purple-950/30 px-4 py-2 text-sm font-medium text-purple-100 hover:bg-purple-500/10 transition disabled:opacity-60 shadow-[0_0_18px_rgba(168,85,247,0.22)]"
                >
                  {aiLoading ? (
                    <>
                      <span className="animate-spin">
                        <Brain className="w-4 h-4" />
                      </span>
                      Analizzando...
                    </>
                  ) : (
                    <>
                      <Brain className="w-4 h-4" />
                      Analizza
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setAutoRefresh((v) => !v)}
                  className={`rounded-xl border px-3 py-2 text-sm font-medium transition-all ${
                    autoRefresh
                      ? "border-emerald-400/80 bg-emerald-950/25 text-emerald-100 hover:bg-emerald-500/10 shadow-[0_0_16px_rgba(16,185,129,0.18)]"
                      : "border-slate-700 bg-slate-950/70 text-slate-200 hover:border-cyan-400/70"
                  }`}
                >
                  {autoRefresh ? "Auto: ON" : "Auto: OFF"}
                </button>

                <button
                  type="button"
                  onClick={() => setPerfMode((v) => !v)}
                  className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-sm font-medium transition-all ${
                    perfMode
                      ? "border-cyan-400/80 bg-cyan-950/20 text-cyan-100 hover:bg-cyan-500/10 shadow-[0_0_16px_rgba(34,211,238,0.16)]"
                      : "border-slate-700 bg-slate-950/70 text-slate-200 hover:border-cyan-400/70"
                  }`}
                  title="Prestazioni: chunk + content-visibility"
                >
                  <Layers className="w-4 h-4" />
                  {perfMode ? "Perf ON" : "Perf OFF"}
                </button>

                <button
                  type="button"
                  onClick={() => void loadSnapshot({ force: true, silent: false })}
                  disabled={loading}
                  className="inline-flex items-center gap-2 rounded-xl border border-cyan-400/80 bg-slate-950/80 px-4 py-2 text-sm font-medium text-cyan-100 hover:bg-cyan-500/10 hover:shadow-[0_0_22px_rgba(34,211,238,0.35)] transition-all disabled:opacity-60"
                >
                  <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
                  Aggiorna
                </button>

                <button
                  type="button"
                  onClick={handleExportSnapshot}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-950/70 px-4 py-2 text-sm font-medium text-slate-200 hover:border-slate-600 hover:bg-slate-900 transition"
                  title="Esporta snapshot JSON"
                >
                  <Download className="w-4 h-4" />
                  Export
                </button>

                <button
                  type="button"
                  onClick={() => setShowDirectorPanel(true)}
                  className="inline-flex items-center gap-2 rounded-xl border border-rose-400/60 bg-rose-950/20 px-3 py-2 text-sm font-medium text-rose-100 hover:bg-rose-500/10 transition"
                  title="Pannello Direttore (notifiche)"
                >
                  <ShieldAlert className="w-4 h-4" />
                  Direttore
                </button>

                <button
                  type="button"
                  onClick={() => void openOpsAudio("briefing")}
                  disabled={!restaurantId || !!opsAudioNavBusy}
                  className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-sm font-medium transition ${
                    !restaurantId || opsAudioNavBusy
                      ? "border-slate-700 bg-slate-950/70 text-slate-400 opacity-60 cursor-not-allowed"
                      : "border-sky-400/70 bg-sky-950/20 text-sky-100 hover:bg-sky-500/10 shadow-[0_0_14px_rgba(56,189,248,0.18)]"
                  }`}
                  title="Apri OPS Audio: Briefing (Shift di oggi)"
                >
                  <MessageCircle className="w-4 h-4" />
                  {opsAudioNavBusy === "briefing" ? "Briefing..." : "Briefing"}
                </button>

                <button
                  type="button"
                  onClick={() => void openOpsAudio("debrief")}
                  disabled={!restaurantId || !!opsAudioNavBusy}
                  className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-sm font-medium transition ${
                    !restaurantId || opsAudioNavBusy
                      ? "border-slate-700 bg-slate-950/70 text-slate-400 opacity-60 cursor-not-allowed"
                      : "border-amber-300/70 bg-amber-950/20 text-amber-100 hover:bg-amber-500/10 shadow-[0_0_14px_rgba(251,191,36,0.16)]"
                  }`}
                  title="Apri OPS Audio: Debrief (Shift di oggi)"
                >
                  <Receipt className="w-4 h-4" />
                  {opsAudioNavBusy === "debrief" ? "Debrief..." : "Debrief"}
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowRightPanels((v) => !v)}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-950/70 px-3 py-2 text-sm font-medium text-slate-200 hover:border-cyan-400/70 hover:bg-slate-900 transition"
              title="Mostra/Nascondi pannelli"
            >
              {showRightPanels ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              Panels
            </button>
          </div>
        </header>

        {/* KPI */}
        <section className="grid grid-cols-1 md:grid-cols-5 gap-4">
          <div className="rounded-2xl border border-slate-700 bg-slate-950/80 px-4 py-3">
            <p className="text-xs uppercase text-slate-400">Tavoli liberi</p>
            <p className="text-3xl font-semibold mt-2">
              <AnimatedNumber value={freeTablesCount} />
            </p>
          </div>

          <div className="rounded-2xl border border-slate-700 bg-slate-950/80 px-4 py-3">
            <p className="text-xs uppercase text-slate-400">In sala</p>
            <p className="text-3xl font-semibold mt-2">
              <AnimatedNumber value={occupiedTablesCount} />
            </p>
            <p className="mt-1 text-[11px] text-slate-400">
              <span className="text-amber-200">In arrivo:</span> <AnimatedNumber value={arrivingTablesCount} /> · <span className="text-sky-200">Prenotati:</span> <AnimatedNumber value={reservedTablesCount} />
            </p>
          </div>

          <div className="rounded-2xl border border-slate-700 bg-slate-950/80 px-4 py-3">
            <p className="text-xs uppercase text-slate-400">Offline</p>
            <p className="text-3xl font-semibold mt-2">
              <AnimatedNumber value={blockedTablesCount} />
            </p>
          </div>

          <div className="rounded-2xl border border-slate-700 bg-slate-950/80 px-4 py-3">
            <p className="text-xs uppercase text-slate-400">Occupazione</p>
            <p className="text-3xl font-semibold mt-2">
              <AnimatedNumber value={occupancyPct} fallback="0" />%
            </p>
          </div>

          <div className="rounded-2xl border border-rose-400/70 bg-rose-950/25 px-4 py-3">
            <p className="text-xs uppercase text-rose-200">Lunga permanenza</p>
            <p className="text-3xl font-semibold mt-2 text-rose-100">
              <AnimatedNumber value={longOccCount} />
            </p>
          </div>
        </section>

        {/* FILTERS */}
        <section className={`rounded-3xl p-4 ${UI.glass}`}>
          <div className="flex flex-wrap items-center gap-2 justify-between">
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  ["ALL", "Tutti"],
                  ["FREE", "Liberi"],
                  ["OCCUPIED", "In sala"],
                  ["ARRIVING", "In arrivo"],
                  ["RESERVED", "Prenotati"],
                  ["BLOCKED", "Offline"],
                  ["LONG", "Lunghi"],
                ] as Array<[TableFilter, string]>
              ).map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setFilter(k)}
                  className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                    filter === k
                      ? "border-cyan-400/80 bg-cyan-950/25 text-cyan-100 shadow-[0_0_14px_rgba(34,211,238,0.18)]"
                      : "border-white/10 bg-white/[0.03] text-slate-200 hover:border-white/20"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setFocusArrivals((v) => {
                    const nv = !v;
                    if (nv) setFilter("ALL");
                    return nv;
                  })
                }
                className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                  focusArrivals
                    ? "border-amber-300/80 bg-amber-950/25 text-amber-100 shadow-[0_0_14px_rgba(245,158,11,0.18)]"
                    : "border-white/10 bg-white/[0.03] text-slate-200 hover:border-white/20"
                }`}
                title="Accoglienza: mostra solo Prenotati + In arrivo"
              >
                <Timer className="w-4 h-4" />
                <span className="hidden sm:inline">Focus arrivi</span>
                <span className="sm:hidden">Arrivi</span>
              </button>

              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cerca (tavolo, area, nome)..."
                className="w-[260px] max-w-full rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-400 outline-none focus:border-cyan-400/70"
              />
              <div className="hidden sm:flex items-center gap-2">
                <span className="text-[10px] text-slate-400">Chunk</span>
                <input
                  type="number"
                  min={16}
                  max={120}
                  value={chunkSize}
                  onChange={(e) =>
                    setChunkSize(clamp(Number(e.target.value || 48), 16, 120))
                  }
                  className="w-20 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-sm text-slate-100 outline-none focus:border-cyan-400/70"
                  title="Quanti tavoli renderizzare per area in perf mode"
                />
              </div>
            </div>
          </div>
        </section>

        {/* POS STATS */}
        <section className={`rounded-3xl p-5 ${UI.glass}`}>
          <div className="flex items-center justify-between gap-4 mb-4">
            <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
              <Receipt className="w-5 h-5 text-cyan-300" />
              Riepilogo POS
            </h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
              <p className="text-xs uppercase text-slate-400 mb-2">Tavoli con ordine</p>
              <p className="text-2xl font-semibold text-slate-50">{posStats.open}</p>
            </div>

            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
              <p className="text-xs uppercase text-slate-400 mb-2">Non pagati</p>
              <p className="text-2xl font-semibold text-amber-200">{posStats.unpaid}</p>
            </div>

            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
              <p className="text-xs uppercase text-slate-400 mb-2">Importo in sospeso</p>
              <p className="text-2xl font-semibold text-rose-200 tabular-nums">
                €{Number.isFinite(posStats.openAmount) ? posStats.openAmount.toFixed(2) : "0.00"}
              </p>
            </div>
          </div>

          {posUnpaidTop.length > 0 && (
            <div className="mt-4 pt-4 border-t border-white/10">
              <p className="text-[10px] uppercase text-slate-500 mb-3 font-semibold">
                Top 5 Tavoli Non Pagati
              </p>
              <div className="space-y-2">
                {posUnpaidTop.map((row, idx) => (
                  <div
                    key={`${row.tableId}-${idx}`}
                    className="flex justify-between items-center text-sm p-2 rounded-lg border border-white/10 bg-white/[0.04]"
                  >
                    <span className="text-slate-200">
                      Tavolo {tableLabelById[row.tableId] || row.tableId}
                    </span>
                    <span className="text-amber-200 font-mono tabular-nums">
                      €{asNumber(row.amount, 0).toFixed(2)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* MAIN GRID (TABLES + RIGHT PANELS) */}
        <section
          className={
            showRightPanels
              ? "grid grid-cols-1 xl:grid-cols-[1fr_380px] gap-6 items-start"
              : "space-y-6"
          }
        >
          {/* TABLES GRID */}
          <div className="space-y-6">
            {tablesByArea.length === 0 ? (
              <div className="text-center py-12 text-slate-400">
                <p className="text-sm">Nessun tavolo corrisponde ai filtri selezionati</p>
              </div>
            ) : (
              tablesByArea.map(({ area, list, stats }) => {
                const theme = pickAreaTheme(area);
                const visible = perfMode ? list.slice(0, chunkSize) : list;
                const hiddenCount = Math.max(0, list.length - visible.length);

                return (
                  <div key={area} className={`rounded-3xl border ${theme.edge} ${theme.panelBg} p-6`}>
                    <div className="flex items-start justify-between gap-4 mb-4">
                      <div>
                        <div className="flex flex-wrap items-center gap-3">
                          <h2 className="text-lg font-semibold tracking-wide text-slate-50">
                            {area}
                          </h2>

                          {Number((stats as any)?.ARRIVING || 0) > 0 ? (
                            <div className="inline-flex items-center gap-2 rounded-lg border border-amber-300/55 bg-amber-950/15 px-2.5 py-1 text-[11px] font-semibold text-amber-100 shadow-[0_0_16px_rgba(245,158,11,0.14)]">
                              <Timer className="w-3.5 h-3.5" />
                              Arrivi imminenti
                              <span className="ml-1 inline-flex items-center justify-center min-w-[18px] h-[18px] rounded-md bg-amber-500/15 border border-amber-300/40 text-amber-100 tabular-nums">
                                {Number((stats as any)?.ARRIVING || 0)}
                              </span>
                            </div>
                          ) : null}
                        </div>

                        <p className="mt-1 text-[11px] text-slate-400">
                          {list.length} tavoli{hiddenCount > 0 ? ` (${hiddenCount} nascosti)` : ""}
                        </p>
                      </div>

                      {/* AREA COUNTERS (enterprise HUD) */}
                      <div className="flex flex-wrap items-center justify-end gap-2">
                        {(() => {
                          const chip = (label: string, value: number, rgb: string) => (
                            <div
                              key={label}
                              className="relative inline-flex items-center gap-2 rounded-lg border bg-white/[0.02] px-2.5 py-1.5"
                              style={{ borderColor: `rgba(${rgb},0.30)` }}
                              title={`${label}: ${value}`}
                            >
                              <div
                                className="absolute left-1.5 top-1.5 bottom-1.5 w-[2px] rounded-full"
                                style={{
                                  background: `rgba(${rgb},0.95)`,
                                  boxShadow: `0 0 16px rgba(${rgb},0.35)`,
                                }}
                              />
                              <span className="pl-2 text-[10px] font-semibold text-slate-300">
                                {label}
                              </span>
                              <span className="text-[12px] font-semibold text-slate-50 tabular-nums">
                                {value}
                              </span>
                            </div>
                          );

                          const s = stats || ({} as any);
                          return [
                            chip("Liberi", Number(s.FREE || 0), accentRgbForTableState("FREE")),
                            chip("In arrivo", Number(s.ARRIVING || 0), accentRgbForTableState("ARRIVING")),
                            chip("Prenotati", Number(s.RESERVED || 0), accentRgbForTableState("RESERVED")),
                            chip("In sala", Number(s.OCCUPIED || 0), accentRgbForTableState("OCCUPIED")),
                            chip("Offline", Number(s.BLOCKED || 0), accentRgbForTableState("BLOCKED")),
                          ];
                        })()}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                      {visible.map((t: any, idx: number) => {
                        const now = new Date(clockTick);
                        const todayISO = getLocalISODate();
                        const sig = deriveTableStateSmart(t, checkinFeedSafe, now, todayISO);
                        const st = sig.state;
                        const accentRgb = accentRgbForTableState(st);
                        const minsToRes = sig.minutesToRes;
                        const resTime = (sig.reservation ? reservationTimeOf(sig.reservation) : "") || String(t?.guest_time || t?.time || "").trim() || null;
                        const id = String(t.id ?? "");
                        const minsOcc = asNumber(
                          t.minutesOccupied,
                          minutesSince(t.check_in_time || null)
                        );
                        const isLong = st === "OCCUPIED" && minsOcc >= longOccMin;
                        const hot = id && hotTableIds.has(id);
                        const busy = actionBusy === id;

                        const resId = String(
                          t?.current_reservation_id ||
                            t?.guest_reservation_id ||
                            t?.reservation_id ||
                            ""
                        );
                        const isLate = resId && lateAndNoShow.lateIds.has(resId);
                        const isNoShow = resId && lateAndNoShow.noShowIds.has(resId);

                        const bookmarked = id && tableBookmarks.has(id);

                        return (
                          <div
                            key={id || `${area}-${t.table_number || "x"}-${idx}`}
                            role="button"
                            tabIndex={0}
                            onClick={() => setSelectedTable(t)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                setSelectedTable(t);
                              }
                            }}
                            style={{ ["--accent-rgb" as any]: accentRgb } as React.CSSProperties}
                            className={`relative rounded-xl border p-3 text-left transition-all duration-200 cursor-pointer select-none overflow-hidden ${
                              hot
                                ? "border-cyan-300/80 bg-cyan-900/30 shadow-[0_0_18px_rgba(34,211,238,0.35)]"
                                : isNoShow
                                ? "border-rose-400/70 bg-rose-950/30 shadow-[0_0_18px_rgba(244,63,94,0.22)]"
                                : isLate
                                ? "border-amber-300/70 bg-amber-950/20 shadow-[0_0_14px_rgba(251,191,36,0.18)]"
                                : bookmarked
                                ? "border-fuchsia-400/50 bg-white/[0.04]"
                                : st === "FREE"
                                ? "border-[rgb(var(--accent-rgb)/0.55)] bg-[radial-gradient(120%_120%_at_10%_0%,rgb(var(--accent-rgb)/0.26)_0%,rgba(0,0,0,0)_62%)] hover:border-[rgb(var(--accent-rgb)/0.85)]"
                                : st === "OCCUPIED"
                                ? isLong
                                  ? "border-rose-400/70 bg-rose-950/25 shadow-[0_0_18px_rgba(244,63,94,0.18)]"
                                  : "border-[rgb(var(--accent-rgb)/0.60)] bg-[radial-gradient(120%_120%_at_10%_0%,rgb(var(--accent-rgb)/0.22)_0%,rgba(0,0,0,0)_62%)]"
                                : st === "ARRIVING"
                                ? "border-[rgb(var(--accent-rgb)/0.70)] bg-[radial-gradient(120%_120%_at_10%_0%,rgb(var(--accent-rgb)/0.30)_0%,rgba(0,0,0,0)_62%)] shadow-[0_0_20px_rgba(245,158,11,0.15)]"
                                : st === "RESERVED"
                                ? "border-[rgb(var(--accent-rgb)/0.60)] bg-[radial-gradient(120%_120%_at_10%_0%,rgb(var(--accent-rgb)/0.22)_0%,rgba(0,0,0,0)_62%)]"
                                : st === "BLOCKED"
                                ? "border-[rgb(var(--accent-rgb)/0.45)] bg-slate-900/20"
                                : "border-slate-600/40 bg-slate-800/15"
                            }`}
                          >
                            {/* HUD rails */}
                            <div className="pointer-events-none absolute inset-0">
                              <div className="absolute inset-x-0 top-0 h-px bg-[rgb(var(--accent-rgb)/0.55)]" />
                              <div className="absolute left-0 top-0 bottom-0 w-[2px] bg-[rgb(var(--accent-rgb)/0.25)]" />
                              <div className="absolute right-0 top-0 bottom-0 w-px bg-white/6" />
                              <div className="absolute left-2 top-2 h-2 w-2 border-l border-t border-white/10" />
                              <div className="absolute right-2 top-2 h-2 w-2 border-r border-t border-white/10" />
                              <div className="absolute left-2 bottom-2 h-2 w-2 border-l border-b border-white/10" />
                              <div className="absolute right-2 bottom-2 h-2 w-2 border-r border-b border-white/10" />
                            </div>

                            {/* Bookmark */}
                            {id ? (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  handleToggleBookmark(id);
                                }}
                                className="absolute right-2 top-2 rounded-lg border border-white/10 bg-white/[0.03] p-1.5 hover:bg-white/[0.06] transition"
                                title={bookmarked ? "Rimuovi bookmark" : "Aggiungi bookmark"}
                                aria-label={bookmarked ? "Rimuovi bookmark" : "Aggiungi bookmark"}
                              >
                                {bookmarked ? (
                                  <BookmarkMinus className="w-4 h-4 text-fuchsia-200" />
                                ) : (
                                  <BookmarkPlus className="w-4 h-4 text-slate-300" />
                                )}
                              </button>
                            ) : null}

                            <div className="flex items-start justify-between gap-3 mb-2">
                              <div className="min-w-0">
                                <div className="flex items-end gap-3">
                                  <div className="text-[34px] font-black tracking-tight text-slate-100 tabular-nums leading-none">
                                    {String(t.table_label || t.table_number || "-")}
                                  </div>
                                  <div className="pb-[3px] text-[10px] uppercase tracking-[0.22em] text-slate-400/95">
                                    {String(t.area_name || t.area || "")}
                                  </div>
                                </div>

                                {(() => {
                                  const nm = String(
                                    (sig.reservation ? reservationNameOf(sig.reservation) : "") ||
                                      t?.guest_name ||
                                      t?.customer_name ||
                                      ""
                                  ).trim();

                                  const show =
                                    nm &&
                                    (st === "OCCUPIED" || st === "RESERVED" || st === "ARRIVING");

                                  if (!show) return null;

                                  const pax = sig.reservation
                                    ? reservationPaxOf(sig.reservation)
                                    : asNumber(t?.guest_pax ?? t?.pax ?? 0, 0);

                                  const note = String(
                                    sig.reservation?.note ??
                                      sig.reservation?.notes ??
                                      sig.reservation?.internal_note ??
                                      sig.reservation?.customer_note ??
                                      sig.reservation?.special_requests ??
                                      (t as any)?.note ??
                                      (t as any)?.notes ??
                                      ""
                                  ).trim();

                                  return (
                                    <div className="mt-2 flex items-start gap-2 min-w-0">
                                      <div className="min-w-0 flex-1 rounded-lg border border-white/10 bg-black/20 px-3 py-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.07)]">
                                        <div
                                          className="text-[15px] font-semibold text-slate-50 leading-snug tracking-[0.01em]"
                                          title={nm}
                                          style={{
                                            display: "-webkit-box",
                                            WebkitLineClamp: 2,
                                            WebkitBoxOrient: "vertical",
                                            overflow: "hidden",
                                          }}
                                        >
                                          {nm}
                                        </div>
                                      </div>

                                      {pax > 0 ? (
                                        <span
                                          className="flex-shrink-0 inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-black/20 px-2.5 py-2 text-[12px] font-semibold text-slate-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]"
                                          title={`Coperti: ${pax}`}
                                        >
                                          <Users className="h-4 w-4 text-slate-200/90" />
                                          <span className="tabular-nums">{pax}</span>
                                        </span>
                                      ) : null}

                                      {note ? (
                                        <span
                                          className="flex-shrink-0 inline-flex items-center justify-center rounded-lg border border-white/12 bg-black/20 p-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]"
                                          title={note}
                                          aria-label="Nota"
                                        >
                                          <MessageCircle className="h-4 w-4 text-slate-200/90" />
                                        </span>
                                      ) : null}
                                    </div>
                                  );
                                })()}
                              </div>

                              {busy ? (
                                <div className="animate-spin flex-shrink-0 pt-1">
                                  <RefreshCw className="w-4 h-4 text-cyan-300" />
                                </div>
                              ) : null}
                            </div>

                            <div className="flex items-center gap-2">
                              <div className="relative text-[11px] font-semibold tracking-wide px-2.5 py-1 rounded-lg border border-[rgb(var(--accent-rgb)/0.45)] bg-[linear-gradient(180deg,rgba(255,255,255,0.06),rgba(0,0,0,0.14))] inline-flex items-center text-slate-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
                                <span className="absolute left-1.5 top-1/2 -translate-y-1/2 h-3 w-[2px] rounded-full bg-[rgb(var(--accent-rgb)/0.90)]" />
                                <span className="pl-3">{uiTableStateLabel(st)}</span>
                              </div>

                              {st === "ARRIVING" && typeof minsToRes === "number" ? (
                                <span className="text-[10px] px-2.5 py-1 rounded-lg border border-[rgb(var(--accent-rgb)/0.60)] bg-[linear-gradient(180deg,rgba(255,255,255,0.05),rgba(0,0,0,0.16))] text-slate-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.07)] animate-pulse">
                                  <Timer className="w-3 h-3 inline -mt-[1px] mr-1" />
                                  {typeof minsToRes === "number" ? (minsToRes >= 0 ? `${minsToRes}m` : `${Math.abs(minsToRes)}m fa`) : "-"}
                                </span>
                              ) : st === "ARRIVING" && resTime ? (
                                <span className="text-[10px] px-2.5 py-1 rounded-lg border border-[rgb(var(--accent-rgb)/0.55)] bg-[linear-gradient(180deg,rgba(255,255,255,0.05),rgba(0,0,0,0.16))] text-slate-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.07)]">
                                  <Clock className="w-3 h-3 inline -mt-[1px] mr-1" /> {resTime}
                                </span>
                              ) : null}

                              {st === "RESERVED" && resTime ? (
                                <span className="text-[10px] px-2.5 py-1 rounded-lg border border-[rgb(var(--accent-rgb)/0.55)] bg-[linear-gradient(180deg,rgba(255,255,255,0.05),rgba(0,0,0,0.16))] text-slate-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.07)]">
                                  <Clock className="w-3 h-3 inline -mt-[1px] mr-1" /> {resTime}
                                </span>
                              ) : null}

                              {isLate ? (
                                <span className="text-[10px] px-2.5 py-1 rounded-lg border border-amber-300/60 bg-[linear-gradient(180deg,rgba(251,191,36,0.12),rgba(0,0,0,0.16))] text-amber-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
                                  RITARDO
                                </span>
                              ) : null}

                              {isNoShow ? (
                                <span className="text-[10px] px-2.5 py-1 rounded-lg border border-rose-400/60 bg-[linear-gradient(180deg,rgba(244,63,94,0.12),rgba(0,0,0,0.16))] text-rose-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
                                  NO-SHOW
                                </span>
                              ) : null}
                            </div>

                            {minsOcc > 0 && st === "OCCUPIED" ? (
                              <div className={`mt-2 text-[10px] ${isLong ? "text-rose-200" : "text-cyan-200"}`}>
                                <Timer className="w-3 h-3 inline mr-1" />
                                {minsOcc}m
                              </div>
                            ) : null}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* RIGHT PANELS */}
          {showRightPanels ? (
            <aside className="space-y-4">
              {/* DIRECTOR PANEL */}
              <div className={`rounded-3xl p-5 ${UI.glass}`}>
                <div className="flex items-center justify-between gap-3">
                  <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
                    <ShieldAlert className="w-4 h-4 text-fuchsia-200" />
                    Direttore

                    {directorDisabledRef.current ? (
                      <span className="ml-1 text-[10px] px-2 py-0.5 rounded-full border border-rose-400/60 bg-rose-950/25 text-rose-100">
                        disabled
                      </span>
                    ) : (
                      <span className="ml-1 text-[10px] px-2 py-0.5 rounded-full border border-white/10 bg-white/[0.03] text-slate-200/80">
                        {notifyChannels.telegram ? "TG " : ""}
                        {notifyChannels.whatsapp ? "WA" : ""}
                        {!notifyChannels.telegram && !notifyChannels.whatsapp ? "solo cockpit" : "esterno"}
                      </span>
                    )}
                  </h3>

                  <button
                    type="button"
                    onClick={() => setShowDirectorPanel((v) => !v)}
                    className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-white/[0.06] transition"
                    title="Apri/Chiudi pannello Direttore"
                  >
                    {showDirectorPanel ? (
                      <>
                        <EyeOff className="w-4 h-4" />
                        Chiudi
                      </>
                    ) : (
                      <>
                        <Eye className="w-4 h-4" />
                        Apri
                      </>
                    )}
                  </button>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={directorDisabledRef.current}
                    onClick={() =>
                      setNotifyChannels((p: NotifyChannels) => ({
                        ...p,
                        cockpit: true,
                        telegram: !p.telegram,
                      }))
                    }
                    className={`rounded-xl border px-3 py-2 text-xs font-semibold transition disabled:opacity-50 ${
                      notifyChannels.telegram
                        ? "border-cyan-400/80 bg-cyan-950/25 text-cyan-100 shadow-[0_0_14px_rgba(34,211,238,0.18)]"
                        : "border-white/10 bg-white/[0.03] text-slate-200 hover:border-white/20"
                    }`}
                    title="Toggle Telegram"
                  >
                    TELEGRAM
                  </button>

                  <button
                    type="button"
                    disabled={directorDisabledRef.current}
                    onClick={() =>
                      setNotifyChannels((p: NotifyChannels) => ({
                        ...p,
                        cockpit: true,
                        whatsapp: !p.whatsapp,
                      }))
                    }
                    className={`rounded-xl border px-3 py-2 text-xs font-semibold transition disabled:opacity-50 ${
                      notifyChannels.whatsapp
                        ? "border-emerald-400/80 bg-emerald-950/25 text-emerald-100 shadow-[0_0_14px_rgba(16,185,129,0.18)]"
                        : "border-white/10 bg-white/[0.03] text-slate-200 hover:border-white/20"
                    }`}
                    title="Toggle WhatsApp"
                  >
                    WHATSAPP
                  </button>

                  <button
                    type="button"
                    disabled={directorDisabledRef.current}
                    onClick={() => void handleDirectorTest({ force: true })}
                    className="ml-auto inline-flex items-center gap-2 rounded-xl border border-fuchsia-400/70 bg-fuchsia-950/20 px-3 py-2 text-xs font-semibold text-fuchsia-100 hover:bg-fuchsia-500/10 transition disabled:opacity-50 shadow-[0_0_14px_rgba(236,72,153,0.18)]"
                    title="Invia test al Direttore"
                  >
                    <MessageCircle className="w-4 h-4" />
                    Test
                  </button>
                </div>

                <p className="mt-3 text-[11px] text-slate-300 leading-relaxed">
                  Quando ON, gli alert (Ritardo, No-show, Queue critica) possono essere inviati alla Direzione.
                </p>
              </div>

              {/* ALERTS */}
              <div className={`rounded-3xl p-5 ${UI.glass}`}>
                <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-rose-200" />
                  Alert Operativi
                </h3>

                <div className="mt-3 grid grid-cols-2 gap-2">
                  <div className="rounded-2xl border border-amber-300/40 bg-amber-950/15 p-3">
                    <p className="text-[10px] uppercase text-amber-200/90">Ritardi</p>
                    <p className="mt-1 text-2xl font-semibold text-amber-100 tabular-nums">
                      {lateAndNoShow.lateCount}
                    </p>
                    <p className="text-[11px] text-amber-200/70">{lateAndNoShow.latePax} pax</p>
                  </div>

                  <div className="rounded-2xl border border-rose-400/40 bg-rose-950/15 p-3">
                    <p className="text-[10px] uppercase text-rose-200/90">No-show</p>
                    <p className="mt-1 text-2xl font-semibold text-rose-100 tabular-nums">
                      {lateAndNoShow.noShowCount}
                    </p>
                    <p className="text-[11px] text-rose-200/70">{lateAndNoShow.noShowPax} pax</p>
                  </div>
                </div>

                {(lateAndNoShow.late.length > 0 || lateAndNoShow.noshow.length > 0) && (
                  <div className="mt-4 space-y-2">
                    {lateAndNoShow.late.slice(0, 3).map((it: any) => (
                      <div
                        key={`late-${it.reservationId}`}
                        className="rounded-2xl border border-amber-300/30 bg-amber-950/10 p-3 text-sm"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-slate-100 font-semibold">{it.name}</span>
                          <span className="text-amber-200 tabular-nums">+{it.diffMin}m</span>
                        </div>
                        <div className="mt-1 text-[11px] text-slate-400 flex items-center gap-3">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3 h-3" /> {it.time}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Users className="w-3 h-3" /> {it.pax}
                          </span>
                        </div>
                      </div>
                    ))}

                    {lateAndNoShow.noshow.slice(0, 3).map((it: any) => (
                      <div
                        key={`ns-${it.reservationId}`}
                        className="rounded-2xl border border-rose-400/30 bg-rose-950/10 p-3 text-sm"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-slate-100 font-semibold">{it.name}</span>
                          <span className="text-rose-200 tabular-nums">+{it.diffMin}m</span>
                        </div>
                        <div className="mt-1 text-[11px] text-slate-400 flex items-center gap-3">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3 h-3" /> {it.time}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Users className="w-3 h-3" /> {it.pax}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* SERVICE QUEUE */}
              {queueSorted.length > 0 ? (
                <div className={`rounded-3xl p-5 ${UI.glass}`}>
                  <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
                    <Activity className="w-4 h-4 text-cyan-200" />
                    Piatti in attesa
                  </h3>

                  <div className="mt-3 space-y-2">
                    {queueSorted.slice(0, 6).map((q: any) => {
                      const mins = asNumber(q.minutes, 0);
                      const style = serviceQueueStyle(mins);
                      return (
                        <div
                          key={String(q.key)}
                          className={`rounded-2xl border ${style.border} ${style.bg} ${style.glow} p-3`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              {style.icon}
                              <span className="text-sm text-slate-100 font-semibold">
                                {String(
                                  q.title ||
                                    q.label ||
                                    q.table_label ||
                                    q.table_number ||
                                    q.table_id ||
                                    "Item"
                                )}
                              </span>
                            </div>
                            <span
                              className={`text-[11px] tabular-nums rounded-full border px-2 py-1 ${style.badge}`}
                            >
                              {mins}m
                            </span>
                          </div>
                          {q.note ? (
                            <div className="mt-1 text-[11px] text-slate-300/80">{String(q.note)}</div>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : null}

              {/* TABLE DETAILS */}
              <div className={`rounded-3xl p-5 ${UI.glass}`}>
                <h3 className="text-sm font-semibold text-slate-100">Dettaglio tavolo</h3>

                {!selectedTableFresh ? (
                  <p className="mt-3 text-sm text-slate-400">Seleziona un tavolo per vedere dettagli.</p>
                ) : (
                  <div className="mt-4 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="text-xl font-bold text-slate-50 tabular-nums">
                          {String(selectedTableFresh.table_label || selectedTableFresh.table_number || "-")}
                        </div>
                        <div className="mt-1 text-[11px] text-slate-400">
                          {String(selectedTableFresh.area_name || selectedTableFresh.area || "Area")}
                        </div>
                      </div>

                      {selectedTableFresh?.id ? (
                        <button
                          type="button"
                          onClick={() => handleToggleBookmark(String(selectedTableFresh.id))}
                          className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-white/[0.06] transition"
                          title="Bookmark"
                        >
                          {tableBookmarks.has(String(selectedTableFresh.id)) ? (
                            <span className="inline-flex items-center gap-2">
                              <BookmarkMinus className="w-4 h-4 text-fuchsia-200" />
                              Unbookmark
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-2">
                              <BookmarkPlus className="w-4 h-4 text-slate-300" />
                              Bookmark
                            </span>
                          )}
                        </button>
                      ) : null}
                    </div>

                    {(() => {
                      const tid = String((selectedTableFresh as any)?.id || "");
                      const busy = !!tid && actionBusy === tid;

                      const now = new Date(clockTick);
                      const todayISO = getLocalISODate();
                      const selSig = deriveTableStateSmart(selectedTableFresh, checkinFeedSafe, now, todayISO);
                      const st = selSig.state;
                      const minsOcc = asNumber(
                        (selectedTableFresh as any)?.minutesOccupied,
                        minutesSince((selectedTableFresh as any)?.check_in_time || null)
                      );

                      const res =
                        selSig.reservation ||
                        findReservationForTable(selectedTableFresh, checkinFeedSafe) ||
                        reservationLikeFromTable(selectedTableFresh, snapshot);

                      const minsToRes = selSig.minutesToRes;

                      const guestName =
                        String(reservationNameOf(res) || (selectedTableFresh as any)?.guest_name || "-").trim();

                      const guestPax =
                        asNumber(reservationPaxOf(res), asNumber((selectedTableFresh as any)?.guest_pax, 0)) || 0;

                      const guestTime =
                        String(reservationTimeOf(res) || (selectedTableFresh as any)?.guest_time || "").trim();

                      const guestPhone = String(
                        (res as any)?.phone ||
                          (res as any)?.phone_number ||
                          (res as any)?.customer_phone ||
                          (res as any)?.mobile ||
                          (res as any)?.tel ||
                          (res as any)?.whatsapp ||
                          (res as any)?.whatsapp_phone ||
                          (selectedTableFresh as any)?.guest_phone ||
                          (selectedTableFresh as any)?.phone ||
                          (selectedTableFresh as any)?.customer_phone ||
                          ""
                      ).trim();

                      const waTable = {
                        ...(selectedTableFresh as any),
                        guest_name: guestName,
                        guest_pax: guestPax,
                        guest_time: guestTime,
                        guest_phone: guestPhone,
                        phone: guestPhone,
                      } as any;

                      const resId =
                        reservationIdOf(res) ||
                        String(
                          (selectedTableFresh as any)?.current_reservation_id ||
                            (selectedTableFresh as any)?.guest_reservation_id ||
                            (selectedTableFresh as any)?.reservation_id ||
                            ""
                        ).trim();

                      const isLate = !!resId && lateAndNoShow.lateIds.has(resId);
                      const isNoShow = !!resId && lateAndNoShow.noShowIds.has(resId);

                      const fullySeated = !!(selectedTableFresh as any)?.fully_seated;

                      const pos = tid ? (posByTableId?.[tid] as any) : null;
                      const hasTicket = !!pos?.has_order || !!pos?.ticket_id;
                      const isPaid = !!pos?.paid;
                      const amount = Number.isFinite(pos?.amount) ? Number(pos.amount) : null;
                      const posAge = minutesSince(pos?.last_order_at || pos?.updated_at || null);

                      const notes = (tableNotes || [])
                        .filter((n) => String(n.tableId) === tid)
                        .slice()
                        .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));

                      return (
                        <>
                          {/* INFO */}
                          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                            <div className="flex items-center justify-between gap-2">
                              <div className="text-[10px] uppercase text-slate-400">Stato</div>
                              {tid ? (
                                <div className="text-[10px] text-slate-500 tabular-nums" title={tid}>
                                  id {tid.slice(0, 8)}…
                                </div>
                              ) : null}
                            </div>

                            <div className="mt-2 flex flex-wrap items-center gap-2">
                              <span className="text-[11px] font-semibold tracking-wide px-2 py-1 rounded-full border border-white/10 bg-white/[0.02] text-slate-100">
                                {uiTableStateLabel(st)}
                              </span>

                              {st === "ARRIVING" && minsToRes != null ? (
                                <span className="inline-flex items-center gap-1 text-[10px] px-2 py-1 rounded-lg border border-amber-300/60 bg-amber-950/20 text-amber-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
                                  <Timer className="w-3 h-3" />
                                  {typeof minsToRes === "number" ? (minsToRes >= 0 ? `${minsToRes}m` : `${Math.abs(minsToRes)}m fa`) : "-"}
                                </span>
                              ) : null}

                              {st === "RESERVED" && guestTime ? (
                                <span className="inline-flex items-center gap-1 text-[10px] px-2 py-1 rounded-lg border border-sky-300/55 bg-sky-950/18 text-sky-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
                                  <Clock className="w-3 h-3" />
                                  {guestTime}
                                </span>
                              ) : null}

                              {fullySeated ? (
                                <span className="text-[10px] px-2 py-1 rounded-full border border-emerald-400/60 bg-emerald-950/20 text-emerald-100">
                                  TUTTI SEDUTI
                                </span>
                              ) : null}

                              {isLate ? (
                                <span className="text-[10px] px-2.5 py-1 rounded-lg border border-amber-300/60 bg-[linear-gradient(180deg,rgba(251,191,36,0.12),rgba(0,0,0,0.16))] text-amber-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
                                  RITARDO
                                </span>
                              ) : null}

                              {isNoShow ? (
                                <span className="text-[10px] px-2.5 py-1 rounded-lg border border-rose-400/60 bg-[linear-gradient(180deg,rgba(244,63,94,0.12),rgba(0,0,0,0.16))] text-rose-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
                                  NO-SHOW
                                </span>
                              ) : null}

                              {hasTicket ? (
                                <span
                                  className={`text-[10px] px-2 py-1 rounded-full border ${
                                    isPaid
                                      ? "border-emerald-400/50 bg-emerald-950/15 text-emerald-100"
                                      : "border-rose-400/50 bg-rose-950/15 text-rose-100"
                                  }`}
                                  title={pos?.ticket_id ? `Ticket: ${String(pos.ticket_id)}` : "Ticket POS"}
                                >
                                  POS {isPaid ? "PAGATO" : "APERTO"}
                                </span>
                              ) : null}
                            </div>

                            <div className="mt-3 grid grid-cols-2 gap-2 text-[12px]">
                              <div className="rounded-xl border border-white/10 bg-black/20 p-3">
                                <div className="text-[10px] text-slate-400 uppercase mb-1">Ospite</div>
                                <div className="text-slate-100 font-semibold truncate" title={guestName}>
                                  {guestName || "-"}
                                </div>
                                <div className="mt-1 flex items-center gap-3 text-[11px] text-slate-300/80">
                                  <span className="inline-flex items-center gap-1">
                                    <Users className="w-3 h-3" /> {guestPax || "-"}
                                  </span>
                                  <span className="inline-flex items-center gap-1">
                                    <Clock className="w-3 h-3" /> {guestTime || "-"}
                                  </span>
                                </div>
                                {guestPhone ? (
                                  <div className="mt-2 text-[11px] text-slate-400 truncate" title={guestPhone}>
                                    {guestPhone}
                                  </div>
                                ) : null}
                              </div>

                              <div className="rounded-xl border border-white/10 bg-black/20 p-3">
                                <div className="text-[10px] text-slate-400 uppercase mb-1">Permanenza</div>
                                <div className="text-slate-100 font-semibold tabular-nums">
                                  {st === "OCCUPIED" ? `${minsOcc}m` : "-"}
                                </div>
                                <div className="mt-1 text-[11px] text-slate-300/80">
                                  Check-in:{" "}
                                  {formatTime(
                                    (selectedTableFresh as any)?.check_in_time ||
                                      (selectedTableFresh as any)?.check_in_at ||
                                      null
                                  )}
                                </div>
                              </div>
                            </div>
                          </div>

                          {/* ACTIONS */}
                          <div className="flex flex-wrap gap-2">
                            {(() => {
                              const waDigits = toWaDigits(guestPhone);
                              const name = String(waTable?.guest_name || "Ospite");
                              const pax = waTable?.guest_pax ?? "";
                              const time = String(waTable?.guest_time || "");
                              const msg = encodeURIComponent(
                                `Ciao ${name}! Confermiamo prenotazione ${time ? `ore ${time}` : ""}${
                                  pax ? ` per ${pax} pax` : ""
                                }.`
                              );
                              const href = waDigits ? `https://wa.me/${waDigits}?text=${msg}` : null;

                              return href ? (
                                <a
                                  href={href}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-2 rounded-2xl border border-emerald-400/50 bg-emerald-950/15 px-3 py-2 text-xs font-semibold text-emerald-100 hover:bg-emerald-500/10 transition"
                                  title="Apri WhatsApp Web"
                                >
                                  <MessageCircle className="w-4 h-4" />
                                  WhatsApp
                                </a>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleOpenWhatsApp(waTable)}
                                  disabled
                                  className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.03] px-3 py-2 text-xs font-semibold text-slate-300 transition opacity-50 cursor-not-allowed"
                                  title="Numero non disponibile"
                                >
                                  <MessageCircle className="w-4 h-4" />
                                  WhatsApp
                                </button>
                              );
                            })()}

                            <button
                              type="button"
                              onClick={() => tid && void handleCheckout(tid)}
                              disabled={!tid || busy}
                              className="inline-flex items-center gap-2 rounded-2xl border border-cyan-400/50 bg-cyan-950/15 px-3 py-2 text-xs font-semibold text-cyan-100 hover:bg-cyan-500/10 transition disabled:opacity-50"
                              title="Checkout tavolo"
                            >
                              <CreditCard className="w-4 h-4" />
                              Checkout
                            </button>

                            {fullySeated ? (
                              <button
                                type="button"
                                onClick={() => tid && void handleUnsetFullySeated(tid)}
                                disabled={!tid || busy}
                                className="inline-flex items-center gap-2 rounded-2xl border border-amber-300/50 bg-amber-950/15 px-3 py-2 text-xs font-semibold text-amber-100 hover:bg-amber-500/10 transition disabled:opacity-50"
                                title="Annulla tutti seduti"
                              >
                                <BadgeX className="w-4 h-4" />
                                Annulla seduti
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => tid && void handleMarkFullySeated(tid)}
                                disabled={!tid || busy}
                                className="inline-flex items-center gap-2 rounded-2xl border border-emerald-400/50 bg-emerald-950/15 px-3 py-2 text-xs font-semibold text-emerald-100 hover:bg-emerald-500/10 transition disabled:opacity-50"
                                title="Segna tutti seduti"
                              >
                                <BadgeCheck className="w-4 h-4" />
                                Tutti seduti
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => {
                                void loadAiConfig({ force: true });
                                showToast("⚙️ Config IA aggiornata", "ok");
                              }}
                              className="ml-auto inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.03] px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-white/[0.06] transition"
                              title="Ricarica config IA dal DB"
                            >
                              <RefreshCw className="w-4 h-4" />
                              Config
                            </button>
                          </div>

                          {/* POS DETAIL (per tavolo) */}
                          {hasTicket ? (
                            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                              <div className="flex items-center justify-between gap-2">
                                <div className="text-[10px] uppercase text-slate-400">POS</div>
                                <span
                                  className={`text-[10px] px-2 py-0.5 rounded-full border ${
                                    isPaid
                                      ? "border-emerald-400/50 bg-emerald-950/15 text-emerald-100"
                                      : "border-rose-400/50 bg-rose-950/15 text-rose-100"
                                  }`}
                                >
                                  {isPaid ? "PAGATO" : "DA PAGARE"}
                                </span>
                              </div>

                              <div className="mt-2 text-sm text-slate-100 font-semibold">
                                Ticket: {String(pos?.ticket_id || "-")}
                              </div>

                              <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] text-slate-300">
                                <span className="inline-flex items-center gap-1">
                                  <Receipt className="w-3 h-3" />{" "}
                                  {amount != null ? `€${typeof amount === "number" ? amount.toFixed(2) : "0.00"}` : "€-"}
                                </span>
                                <span className="inline-flex items-center gap-1">
                                  <Timer className="w-3 h-3" /> {posAge}m
                                </span>
                              </div>

                              {pos?.note ? (
                                <div className="mt-2 text-[11px] text-slate-400">{String(pos.note)}</div>
                              ) : null}
                            </div>
                          ) : null}

                          {/* NOTES */}
                          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                            <div className="flex items-center justify-between gap-2">
                              <div className="text-xs font-semibold text-slate-100">Note</div>
                              <div className="text-[10px] text-slate-500 tabular-nums">{notes.length}</div>
                            </div>

                            <div className="mt-3 space-y-2 max-h-40 overflow-y-auto pr-1">
                              {notes.length === 0 ? (
                                <div className="text-[11px] text-slate-400">Nessuna nota per questo tavolo.</div>
                              ) : (
                                notes.slice(0, 6).map((n) => (
                                  <div
                                    key={`${n.tableId}-${n.createdAt}`}
                                    className="rounded-xl border border-white/10 bg-black/20 p-3"
                                  >
                                    <div className="text-[11px] text-slate-200 whitespace-pre-wrap leading-relaxed">
                                      {n.text}
                                    </div>
                                    <div className="mt-1 text-[10px] text-slate-500">
                                      {formatTime(n.createdAt)}
                                    </div>
                                  </div>
                                ))
                              )}
                            </div>

                            <div className="mt-3 flex gap-2">
                              <input
                                value={noteDraft}
                                onChange={(e) => setNoteDraft(e.target.value)}
                                placeholder="Scrivi una nota rapida…"
                                className="flex-1 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-400 outline-none focus:border-cyan-400/70"
                              />
                              <button
                                type="button"
                                onClick={handleAddNote}
                                className="rounded-xl border border-cyan-400/60 bg-cyan-950/20 px-3 py-2 text-sm font-semibold text-cyan-100 hover:bg-cyan-500/10 transition"
                              >
                                Salva
                              </button>
                            </div>
                          </div>

                          {/* CONFIG RITARDI */}
                          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                            <div className="flex items-start justify-between gap-3">
                              <div>
                                <div className="text-xs font-semibold text-slate-100">Config ritardi</div>
                                <div className="mt-1 text-[11px] text-slate-400 leading-relaxed">
                                  Minuti usati per Ritardi, No-show, Release tavolo e Lunga permanenza.
                                </div>
                              </div>

                              <div className="flex items-center gap-2">
                                {aiConfigDisabledRef.current ? (
                                  <span className="text-[10px] uppercase text-rose-200 border border-rose-400/40 bg-rose-950/20 px-2 py-0.5 rounded-full">
                                    OFF
                                  </span>
                                ) : aiConfigDirty ? (
                                  <span className="text-[10px] uppercase text-amber-200 border border-amber-400/40 bg-amber-950/20 px-2 py-0.5 rounded-full">
                                    non salvato
                                  </span>
                                ) : (
                                  <span className="text-[10px] uppercase text-emerald-200 border border-emerald-400/40 bg-emerald-950/20 px-2 py-0.5 rounded-full">
                                    ok
                                  </span>
                                )}

                                <button
                                  type="button"
                                  onClick={() => {
                                    setAiConfigDirty(false);
                                    setAiConfigDraft({
                                      late_grace_min: lateGraceMin,
                                      no_show_min: noShowMin,
                                      release_table_min: releaseTableMin,
                                      long_occ_min: longOccMin,
                                    });
                                  }}
                                  className="px-3 py-1.5 rounded-xl border border-white/10 bg-white/[0.04] text-[11px] text-slate-200 hover:bg-white/[0.07]"
                                  title="Ripristina dai valori attivi"
                                >
                                  Reset
                                </button>

                                <button
                                  type="button"
                                  onClick={saveAiConfigFromDraft}
                                  disabled={!aiConfigDirty || aiConfigSaving || aiConfigDisabledRef.current}
                                  className={`px-3 py-1.5 rounded-xl border text-[11px] font-semibold ${
                                    !aiConfigDirty || aiConfigDisabledRef.current
                                      ? "border-white/10 bg-white/[0.03] text-slate-500"
                                      : "border-emerald-400/50 bg-emerald-950/25 text-emerald-100 hover:bg-emerald-950/35"
                                  }`}
                                  title="Salva i minuti"
                                >
                                  {aiConfigSaving ? "Salvo..." : "Salva"}
                                </button>
                              </div>
                            </div>

                            <div className="mt-4 grid grid-cols-2 gap-3 text-[11px] text-slate-200">
                              {/* Late grace */}
                              <div className="rounded-xl border border-white/10 bg-black/20 p-3">
                                <div className="text-[10px] uppercase tracking-wide text-slate-500">Late grace</div>
                                <div className="mt-2 flex items-center justify-between gap-2">
                                  <button
                                    type="button"
                                    onClick={() => stepDraft("late_grace_min", -1, 1, 180)}
                                    className="w-8 h-8 rounded-lg border border-white/10 bg-white/[0.04] hover:bg-white/[0.08] text-slate-200"
                                  >
                                    −
                                  </button>

                                  <input
                                    type="number"
                                    min={1}
                                    max={180}
                                    value={asNumber(aiConfigDraft?.late_grace_min, lateGraceMin)}
                                    onChange={(e) => setDraftVal("late_grace_min", clamp(asNumber(e.target.value, lateGraceMin), 1, 180))}
                                    className="w-20 text-center rounded-lg border border-white/10 bg-black/30 px-2 py-1.5 text-slate-100 tabular-nums"
                                  />

                                  <button
                                    type="button"
                                    onClick={() => stepDraft("late_grace_min", +1, 1, 180)}
                                    className="w-8 h-8 rounded-lg border border-white/10 bg-white/[0.04] hover:bg-white/[0.08] text-slate-200"
                                  >
                                    +
                                  </button>

                                  <div className="text-[11px] text-slate-400">min</div>
                                </div>
                              </div>

                              {/* No-show */}
                              <div className="rounded-xl border border-white/10 bg-black/20 p-3">
                                <div className="text-[10px] uppercase tracking-wide text-slate-500">No-show</div>
                                <div className="mt-2 flex items-center justify-between gap-2">
                                  <button
                                    type="button"
                                    onClick={() => stepDraft("no_show_min", -5, 5, 240)}
                                    className="w-8 h-8 rounded-lg border border-white/10 bg-white/[0.04] hover:bg-white/[0.08] text-slate-200"
                                  >
                                    −
                                  </button>

                                  <input
                                    type="number"
                                    min={5}
                                    max={240}
                                    step={5}
                                    value={asNumber(aiConfigDraft?.no_show_min, noShowMin)}
                                    onChange={(e) => setDraftVal("no_show_min", clamp(asNumber(e.target.value, noShowMin), 5, 240))}
                                    className="w-20 text-center rounded-lg border border-white/10 bg-black/30 px-2 py-1.5 text-slate-100 tabular-nums"
                                  />

                                  <button
                                    type="button"
                                    onClick={() => stepDraft("no_show_min", +5, 5, 240)}
                                    className="w-8 h-8 rounded-lg border border-white/10 bg-white/[0.04] hover:bg-white/[0.08] text-slate-200"
                                  >
                                    +
                                  </button>

                                  <div className="text-[11px] text-slate-400">min</div>
                                </div>
                              </div>

                              {/* Release tavolo */}
                              <div className="rounded-xl border border-white/10 bg-black/20 p-3">
                                <div className="text-[10px] uppercase tracking-wide text-slate-500">Release tavolo</div>
                                <div className="mt-2 flex items-center justify-between gap-2">
                                  <button
                                    type="button"
                                    onClick={() => stepDraft("release_table_min", -5, 5, 240)}
                                    className="w-8 h-8 rounded-lg border border-white/10 bg-white/[0.04] hover:bg-white/[0.08] text-slate-200"
                                  >
                                    −
                                  </button>

                                  <input
                                    type="number"
                                    min={5}
                                    max={240}
                                    step={5}
                                    value={asNumber(aiConfigDraft?.release_table_min, releaseTableMin)}
                                    onChange={(e) =>
                                      setDraftVal("release_table_min", clamp(asNumber(e.target.value, releaseTableMin), 5, 240))
                                    }
                                    className="w-20 text-center rounded-lg border border-white/10 bg-black/30 px-2 py-1.5 text-slate-100 tabular-nums"
                                  />

                                  <button
                                    type="button"
                                    onClick={() => stepDraft("release_table_min", +5, 5, 240)}
                                    className="w-8 h-8 rounded-lg border border-white/10 bg-white/[0.04] hover:bg-white/[0.08] text-slate-200"
                                  >
                                    +
                                  </button>

                                  <div className="text-[11px] text-slate-400">min</div>
                                </div>
                              </div>

                              {/* Lunga permanenza */}
                              <div className="rounded-xl border border-white/10 bg-black/20 p-3">
                                <div className="text-[10px] uppercase tracking-wide text-slate-500">Lunga permanenza</div>
                                <div className="mt-2 flex items-center justify-between gap-2">
                                  <button
                                    type="button"
                                    onClick={() => stepDraft("long_occ_min", -10, 30, 400)}
                                    className="w-8 h-8 rounded-lg border border-white/10 bg-white/[0.04] hover:bg-white/[0.08] text-slate-200"
                                  >
                                    −
                                  </button>

                                  <input
                                    type="number"
                                    min={30}
                                    max={400}
                                    step={10}
                                    value={asNumber(aiConfigDraft?.long_occ_min, longOccMin)}
                                    onChange={(e) => setDraftVal("long_occ_min", clamp(asNumber(e.target.value, longOccMin), 30, 400))}
                                    className="w-20 text-center rounded-lg border border-white/10 bg-black/30 px-2 py-1.5 text-slate-100 tabular-nums"
                                  />

                                  <button
                                    type="button"
                                    onClick={() => stepDraft("long_occ_min", +10, 30, 400)}
                                    className="w-8 h-8 rounded-lg border border-white/10 bg-white/[0.04] hover:bg-white/[0.08] text-slate-200"
                                  >
                                    +
                                  </button>

                                  <div className="text-[11px] text-slate-400">min</div>
                                </div>
                              </div>
                            </div>

                            {aiConfigDisabledRef.current ? (
                              <div className="mt-3 text-[11px] text-rose-200">
                                Config non disponibile. Se vuoi, abilitiamo il pannello in Impostazioni.
                              </div>
                            ) : null}
                          </div>
                        </>
                      );
                    })()}
                  </div>
                )}
              </div>

              {/* STAFF QUICK */}
              {staffSummary ? (
                <div className={`rounded-3xl p-5 ${UI.glass}`}>
                  <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
                    <Users className="w-4 h-4 text-cyan-200" />
                    Staff (oggi)
                  </h3>
                  <div className="mt-3 space-y-2">
                    {(staffSummary?.rows ?? []).map((r: any) => {
                      const gap = asNumber(r.rec, 0) - asNumber(r.alloc, 0);
                      return (
                        <div
                          key={r.role}
                          className="rounded-2xl border border-white/10 bg-white/[0.03] p-3 flex items-center justify-between"
                        >
                          <div className="text-sm text-slate-100 font-semibold capitalize">{r.role}</div>
                          <div className="text-[11px] text-slate-300 tabular-nums">
                            alloc {r.alloc} · rec {r.rec} ·{" "}
                            <span className={gap > 0 ? "text-amber-200" : "text-emerald-200"}>
                              {gap > 0 ? `+${gap}` : gap}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : null}
            </aside>
          ) : null}
        </section>
      </div>
    </main>
  );
}
