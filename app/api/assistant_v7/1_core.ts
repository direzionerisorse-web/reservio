// app/api/assistant_v7/1_core.ts
// Core condiviso per WePax AI ULTRA OPERATOR v7

import { createClient } from "@supabase/supabase-js";

// ============================================================
// TIPI BASE CONDIVISI
// ============================================================

export type AssistantAction =
  | { type: "none" }
  | { type: "navigate"; target: string }
  | { type: "open_new_reservation" }
  | { type: "open_tables" }
  | { type: "open_calendar" }
  | { type: "open_analytics" }
  | { type: "custom"; target: string; payload?: any };

export interface AssistantReply {
  answer: string;
  action?: AssistantAction;
  meta?: Record<string, any>;
}

export type FlowType =
  | "create_reservation"
  | "modify_reservation"
  | "cancel_reservation"
  | "assign_table"
  | "generic";

export interface ReservationDraft {
  id?: number;
  name?: string;
  phone?: string;
  date?: string;
  time?: string;
  pax?: number;
  adults?: number;
  children?: number;
  area?: string;
  notes?: string;
  table_number?: number | null;
  source?: "chat" | "voice" | "widget";
  meta?: Record<string, any>;
}

export type ActiveFlow = null | {
  type: FlowType;
  step: number;
  data: ReservationDraft;
};

export interface ConversationState {
  activeFlow: ActiveFlow;
  lastUserMessage?: string;
  lastAIMessage?: string;
  lastCommandType?: string;
  lastUpdated?: string;

  // ✅ Enterprise: tenant/session (best effort)
  restaurant_id?: string;
  session_id?: string;
}

export type AlertType = "warning" | "critical" | "info";

export interface AlertNotification {
  id: string;
  type: AlertType;
  title: string;
  message: string;
  timestamp: Date;
  restaurant_id?: string;
}

// ============================================================
// STATO (serverless) — tenant-scoped + TTL (fail-soft)
// ============================================================

const initialState: ConversationState = {
  activeFlow: null,
  lastUserMessage: undefined,
  lastAIMessage: undefined,
  lastCommandType: undefined,
  lastUpdated: undefined,
  restaurant_id: undefined,
  session_id: undefined,
};

// ⚠️ Per retro-compatibilità: lasciamo export di conversationState
// ma internamente usiamo una mappa per tenant/session per evitare cross-talk.
export const conversationState: ConversationState = { ...initialState };

type StateKey = string;
type ScopedState = ConversationState & { _touchedAt: number };

const STATE_TTL_MS = 1000 * 60 * 30; // 30 minuti
const _stateByKey = new Map<StateKey, ScopedState>();

function nowMs() {
  return Date.now();
}

function makeStateKey(restaurant_id?: string | null, session_id?: string | null) {
  const rid = String(restaurant_id || "").trim();
  const sid = String(session_id || "").trim();
  // tenant-first, session-second. Se manca sid, tenant-only.
  // Se manca tenant, fallback globale (ma rimane isolato da chi lo imposta).
  return `rid:${rid || "none"}|sid:${sid || "none"}`;
}

function cleanupStateMap() {
  const t = nowMs();
  for (const [k, st] of _stateByKey.entries()) {
    if (!st || t - st._touchedAt > STATE_TTL_MS) _stateByKey.delete(k);
  }
}

function getScopedState(restaurant_id?: string | null, session_id?: string | null): ConversationState {
  cleanupStateMap();
  const key = makeStateKey(restaurant_id, session_id);
  const existing = _stateByKey.get(key);
  if (existing) {
    existing._touchedAt = nowMs();
    // manteniamo la reference legacy aggiornata (best effort)
    Object.assign(conversationState, existing);
    return existing;
  }

  const fresh: ScopedState = {
    ...initialState,
    restaurant_id: restaurant_id ? String(restaurant_id) : undefined,
    session_id: session_id ? String(session_id) : undefined,
    lastUpdated: new Date().toISOString(),
    _touchedAt: nowMs(),
  };
  _stateByKey.set(key, fresh);
  Object.assign(conversationState, fresh);
  return fresh;
}

/**
 * (Enterprise) Imposta contesto tenant/session per le prossime operazioni.
 * Non rompe i chiamanti attuali: è opzionale.
 */
export function setConversationContext(opts: { restaurant_id?: string | null; session_id?: string | null }) {
  getScopedState(opts.restaurant_id, opts.session_id);
}

export function resetConversationState(restaurant_id?: string | null, session_id?: string | null) {
  const st = getScopedState(restaurant_id, session_id) as any;
  st.activeFlow = null;
  st.lastUserMessage = undefined;
  st.lastAIMessage = undefined;
  st.lastCommandType = undefined;
  st.lastUpdated = new Date().toISOString();
  st._touchedAt = nowMs();

  // aggiorna legacy export
  Object.assign(conversationState, st);
}

export function setActiveFlow(flow: ActiveFlow, restaurant_id?: string | null, session_id?: string | null) {
  const st = getScopedState(restaurant_id, session_id) as any;
  st.activeFlow = flow;
  st.lastUpdated = new Date().toISOString();
  st._touchedAt = nowMs();
  Object.assign(conversationState, st);
}

export function getActiveFlow(restaurant_id?: string | null, session_id?: string | null): ActiveFlow {
  const st = getScopedState(restaurant_id, session_id) as any;
  return st.activeFlow;
}

// ============================================================
// DATE & TIME HELPERS (riusati ovunque)
// ============================================================

function pad2(n: number) {
  return String(n).padStart(2, "0");
}

/**
 * Data locale ISO (YYYY-MM-DD) evitando bug UTC di toISOString()
 */
export function getLocalISODate(d: Date = new Date()): string {
  const year = d.getFullYear();
  const month = pad2(d.getMonth() + 1);
  const day = pad2(d.getDate());
  return `${year}-${month}-${day}`;
}

export function todayISO(): string {
  return getLocalISODate(new Date());
}

export function addDaysISO(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return getLocalISODate(d);
}

/**
 * Converte input tipo:
 *  - "oggi", "domani", "dopodomani"
 *  - "9"  → giorno corrente, mese/anno correnti
 *  - "9/12/2025", "09-12-25"
 *  - "2025-12-09"
 * in `YYYY-MM-DD` oppure null se non valida.
 */
export function normalizeDateInput(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const d = raw.toString().trim().toLowerCase();
  if (!d) return null;

  if (d === "oggi") return todayISO();
  if (d === "domani") return addDaysISO(1);
  if (d === "dopodomani") return addDaysISO(2);

  // Solo giorno → usa mese/anno correnti
  if (/^\d{1,2}$/.test(d)) {
    const now = new Date();
    const year = now.getFullYear();
    const month = pad2(now.getMonth() + 1);
    const day = pad2(Number(d));
    return `${year}-${month}-${day}`;
  }

  // 9/12/2025 o 9-12-25
  if (/^\d{1,2}[/-]\d{1,2}[/-]\d{2,4}$/.test(d)) {
    const parts = d.split(/[/-]/);
    const day = pad2(Number(parts[0]));
    const month = pad2(Number(parts[1]));
    let year = String(parts[2] || "").trim();
    if (year.length === 2) year = "20" + year;

    // validazione minima
    if (!/^\d{4}$/.test(year)) return null;
    if (Number(month) < 1 || Number(month) > 12) return null;
    if (Number(day) < 1 || Number(day) > 31) return null;

    return `${year}-${month}-${day}`;
  }

  // Già ISO
  if (/^\d{4}-\d{2}-\d{2}$/.test(d)) return d;

  return null;
}

export function normalizeTime(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const m = raw.match(/(\d{1,2}):(\d{2})/);
  if (!m) return null;
  const h = pad2(Number(m[1]));
  const min = pad2(Number(m[2]));

  const hh = Number(h);
  const mm = Number(min);
  if (hh < 0 || hh > 23) return null;
  if (mm < 0 || mm > 59) return null;

  return `${h}:${min}`;
}

// ============================================================
// NOTIFICATION MANAGER (condiviso da tutto l'engine)
// ============================================================

export class NotificationManager {
  private alerts: AlertNotification[] = [];

  addAlert(type: AlertType, title: string, message: string, restaurant_id?: string): AlertNotification {
    const alert: AlertNotification = {
      id: `alert_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      type,
      title,
      message,
      timestamp: new Date(),
      restaurant_id,
    };
    this.alerts.push(alert);
    console.log(`[${type.toUpperCase()}] ${title}: ${message}`);
    return alert;
  }

  getAlerts(filter?: AlertType): AlertNotification[] {
    if (filter) return this.alerts.filter((a) => a.type === filter);
    return this.alerts;
  }

  clearAlerts() {
    this.alerts = [];
  }

  formatAlertMessage(): string {
    if (this.alerts.length === 0) return "✅ Nessun alert critico";

    let msg = `🚨 **Avvisi e Notifiche** (${this.alerts.length})\n\n`;
    const critical = this.alerts.filter((a) => a.type === "critical");
    const warnings = this.alerts.filter((a) => a.type === "warning");
    const info = this.alerts.filter((a) => a.type === "info");

    if (critical.length > 0) {
      msg += `🔴 **CRITICI** (${critical.length}):\n`;
      critical.forEach((a) => {
        msg += `  • ${a.title}: ${a.message}\n`;
      });
      msg += "\n";
    }

    if (warnings.length > 0) {
      msg += `🟡 **AVVISI** (${warnings.length}):\n`;
      warnings.forEach((a) => {
        msg += `  • ${a.title}: ${a.message}\n`;
      });
      msg += "\n";
    }

    if (info.length > 0) {
      msg += `ℹ️ **INFO** (${info.length}):\n`;
      info.slice(0, 3).forEach((a) => {
        msg += `  • ${a.title}\n`;
      });
    }

    return msg;
  }
}

export const notificationManager = new NotificationManager();

// ============================================================
// SUPABASE (SERVER) — best-effort, fail-soft
// ============================================================

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "";

const SUPABASE_SERVICE =
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_ROLE || "";

// singleton “soft” (evita ricreazioni inutili)
let _sbAdmin: ReturnType<typeof createClient> | null = null;

function sbAdminOrNull() {
  if (_sbAdmin) return _sbAdmin;
  if (!SUPABASE_URL || !SUPABASE_SERVICE) return null;

  _sbAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });

  return _sbAdmin;
}

// ============================================================
// LOG INTERAZIONI → interaction_logs (best effort)
// ============================================================

export type InteractionErrorClass =
  | "none"
  | "network"
  | "timeout"
  | "bad_request"
  | "unauthorized"
  | "forbidden"
  | "not_found"
  | "rate_limited"
  | "server_error"
  | "unknown";

function classifyError(err: any): InteractionErrorClass {
  const msg = String(err?.message || err || "").toLowerCase();
  if (!msg) return "unknown";
  if (msg.includes("timeout")) return "timeout";
  if (msg.includes("network") || msg.includes("fetch")) return "network";
  if (msg.includes("401")) return "unauthorized";
  if (msg.includes("403")) return "forbidden";
  if (msg.includes("404")) return "not_found";
  if (msg.includes("429")) return "rate_limited";
  if (msg.includes("400")) return "bad_request";
  if (msg.includes("500") || msg.includes("502") || msg.includes("503") || msg.includes("504")) return "server_error";
  return "unknown";
}

/**
 * safeLogInteraction:
 * - fail-soft
 * - aggiunge restaurant_id/session_id se disponibili
 * - supporta timing e classificazione errori
 *
 * Nota TS: qui usiamo cast controllato su Supabase client perché
 * questo core non importa i tipi Database (enterprise: logging non deve bloccare build).
 */
export async function safeLogInteraction(
  user_message: string,
  ai_response: string,
  context: Record<string, any> = {},
  opts?: {
    restaurant_id?: string | null;
    session_id?: string | null;
    latency_ms?: number | null;
    error?: any;
  },
) {
  try {
    const sb = sbAdminOrNull();
    if (!sb) {
      // fail-soft: niente env → non bloccare mai l'assistente
      return;
    }

    const rid = opts?.restaurant_id
      ? String(opts.restaurant_id)
      : context?.restaurant_id
        ? String(context.restaurant_id)
        : null;

    const sid = opts?.session_id
      ? String(opts.session_id)
      : context?.session_id
        ? String(context.session_id)
        : null;

    const error_class: InteractionErrorClass = opts?.error ? classifyError(opts.error) : "none";

    const payload = {
      restaurant_id: rid,
      session_id: sid,
      user_message,
      ai_response,
      context: {
        ...context,
        error_class,
        latency_ms: typeof opts?.latency_ms === "number" ? opts?.latency_ms : context?.latency_ms,
      },
    };

    // ✅ Cast controllato: evita "never" quando manca Database typing
    await (sb as any).from("interaction_logs").insert(payload as any);
  } catch (err) {
    console.error("interaction_logs insert error (ignored):", err);
  }
}

// ============================================================
// HELPER PER RISPOSTA STANDARD
// ============================================================

export function buildReply(
  answer: string,
  action: AssistantAction = { type: "none" },
  meta: Record<string, any> = {},
): AssistantReply {
  // aggiorna lo stato "corrente" (best effort)
  conversationState.lastAIMessage = answer;
  conversationState.lastUpdated = new Date().toISOString();
  return { answer, action, meta };
}
