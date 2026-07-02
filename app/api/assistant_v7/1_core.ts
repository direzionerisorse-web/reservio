// app/api/assistant_v7/1_core.ts
// Core condiviso per WePax AI ULTRA OPERATOR v7

import { createClient } from "@supabase/supabase-js";
import { applyNoraFinalPresenceGate } from "./assistant_nora_final_presence_gate";
import { applyNoraFinalVoiceGuard } from "./assistant_nora_final_voice_guard";
import { applyNoraFinalTruthGate } from "./assistant_nora_final_truth_gate";
import { readTaskState } from "./assistant_task_state";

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
  | { type: "open_whatsapp"; url: string; target?: "_blank" | "_self" }
  | { type: "custom"; target: string; payload?: any };

export interface AssistantReply {
  answer: string;
  action?: AssistantAction;
  meta?: Record<string, any>;
}

export type FlowType =
  | "none"
  | "create_reservation"
  | "modify_reservation"
  | "cancel_reservation"
  | "assign_table"
  | "confirm_reservation_update"
  | "select_reservation_to_modify"
  | "confirm_reservation_duplicate_create"
  | "staff_planning"
  | "event_operational_support"
  | "service_orders_operational_support"
  | "operational_followup_timeframe"
  | "generic_operational_support"
  | "generic";

export type ActiveFlow = null | {
  type: FlowType | string;
  step: number;
  data: Record<string, any>;
};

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

export interface ConversationState {
  activeFlow: ActiveFlow;
  lastStaffPlanningFlow?: ActiveFlow;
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
  lastStaffPlanningFlow: null,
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
const MAX_STATE_BUCKETS = 500;
const _stateByKey = new Map<StateKey, ScopedState>();

function nowMs() {
  return Date.now();
}

function safeShortText(input: unknown, max = 200): string {
  return String(input ?? "").trim().slice(0, Math.max(0, max));
}

function normalizeRestaurantId(input?: string | null): string | undefined {
  const v = safeShortText(input, 160);
  return v || undefined;
}

function normalizeSessionId(input?: string | null): string | undefined {
  const v = safeShortText(input, 180);
  return v || undefined;
}

function touchLegacyConversationState(st: ConversationState) {
  Object.assign(conversationState, st);
}

function makeStateKey(restaurant_id?: string | null, session_id?: string | null) {
  const rid = normalizeRestaurantId(restaurant_id) || "none";
  const sid = normalizeSessionId(session_id) || "none";
  return `rid:${rid}|sid:${sid}`;
}

function cloneScopedState(
  source: ConversationState | ScopedState,
  overrides?: Partial<ConversationState>,
): ScopedState {
  return {
    ...initialState,
    ...source,
    ...(overrides || {}),
    _touchedAt: nowMs(),
    lastUpdated: new Date().toISOString(),
  };
}

function cleanupStateMap() {
  const t = nowMs();

  for (const [k, st] of _stateByKey.entries()) {
    if (!st || t - st._touchedAt > STATE_TTL_MS) {
      _stateByKey.delete(k);
    }
  }

  if (_stateByKey.size <= MAX_STATE_BUCKETS) return;

  const entries = Array.from(_stateByKey.entries()).sort(
    (a, b) => (a[1]?._touchedAt || 0) - (b[1]?._touchedAt || 0),
  );

  const overflow = _stateByKey.size - MAX_STATE_BUCKETS;
  for (let i = 0; i < overflow; i += 1) {
    const key = entries[i]?.[0];
    if (key) _stateByKey.delete(key);
  }
}

function getExistingScopedState(
  restaurant_id?: string | null,
  session_id?: string | null,
): ScopedState | null {
  cleanupStateMap();

  const rid = normalizeRestaurantId(restaurant_id);
  const sid = normalizeSessionId(session_id);

  const exactKey = makeStateKey(rid, sid);
  const tenantOnlyKey = makeStateKey(rid, null);

  const exact = _stateByKey.get(exactKey);
  if (exact) {
    exact._touchedAt = nowMs();
    touchLegacyConversationState(exact);
    return exact;
  }

  // Tenant-first fallback:
  // se cambia o manca la sessione, ma siamo nello stesso ristorante,
  // recuperiamo il bucket tenant-only per non perdere continuità conversazionale.
  if (rid) {
    const tenantOnly = _stateByKey.get(tenantOnlyKey);
    if (tenantOnly) {
      tenantOnly._touchedAt = nowMs();

      if (sid) {
        const promoted = cloneScopedState(tenantOnly, {
          restaurant_id: rid,
          session_id: sid,
        });
        _stateByKey.set(exactKey, promoted);
        touchLegacyConversationState(promoted);
        return promoted;
      }

      touchLegacyConversationState(tenantOnly);
      return tenantOnly;
    }
  }

  return null;
}

function getScopedState(
  restaurant_id?: string | null,
  session_id?: string | null,
): ConversationState {
  const rid = normalizeRestaurantId(restaurant_id);
  const sid = normalizeSessionId(session_id);

  const existing = getExistingScopedState(rid, sid);
  if (existing) return existing;

  const fresh: ScopedState = {
    ...initialState,
    restaurant_id: rid,
    session_id: sid,
    lastUpdated: new Date().toISOString(),
    _touchedAt: nowMs(),
  };

  _stateByKey.set(makeStateKey(rid, sid), fresh);

  // Backup tenant-only per continuità se la sessione balla
  if (rid) {
    _stateByKey.set(
      makeStateKey(rid, null),
      cloneScopedState(fresh, {
        restaurant_id: rid,
        session_id: undefined,
      }),
    );
  }

  touchLegacyConversationState(fresh);
  return fresh;
}

/**
 * (Enterprise) Imposta contesto tenant/session per le prossime operazioni.
 * Non rompe i chiamanti attuali: è opzionale.
 */
export function setConversationContext(opts: {
  restaurant_id?: string | null;
  session_id?: string | null;
}) {
  getScopedState(opts.restaurant_id, opts.session_id);
}

export function resetConversationState(
  restaurant_id?: string | null,
  session_id?: string | null,
) {
  const rid = normalizeRestaurantId(restaurant_id);
  const sid = normalizeSessionId(session_id);

  const st = getScopedState(rid, sid) as ScopedState;
  st.activeFlow = null;
  st.lastStaffPlanningFlow = null;
  st.lastUserMessage = undefined;
  st.lastAIMessage = undefined;
  st.lastCommandType = undefined;
  st.lastUpdated = new Date().toISOString();
  st._touchedAt = nowMs();

  _stateByKey.set(makeStateKey(rid, sid), st);

  if (rid) {
    const tenantOnlyReset = cloneScopedState(initialState, {
      restaurant_id: rid,
      session_id: undefined,
    });
    _stateByKey.set(makeStateKey(rid, null), tenantOnlyReset);
  }

  touchLegacyConversationState(st);
}

export function setActiveFlow(
  flow: ActiveFlow,
  restaurant_id?: string | null,
  session_id?: string | null,
) {
  const rid = normalizeRestaurantId(restaurant_id);
  const sid = normalizeSessionId(session_id);

  const st = getScopedState(rid, sid) as ScopedState;
  st.activeFlow = flow;
  if (flow && String(flow.type || "").trim() === "staff_planning") {
    st.lastStaffPlanningFlow = flow;
  }
  st.lastUpdated = new Date().toISOString();
  st._touchedAt = nowMs();

  _stateByKey.set(makeStateKey(rid, sid), st);

  // Mirror tenant-only: protegge la continuità se il session_id cambia tra due turni
  if (rid) {
    const tenantOnly = cloneScopedState(st, {
      restaurant_id: rid,
      session_id: undefined,
    });
    _stateByKey.set(makeStateKey(rid, null), tenantOnly);
  }

  touchLegacyConversationState(st);
}

export function getLatestStaffPlanningFlow(
  restaurant_id?: string | null,
  session_id?: string | null,
): ActiveFlow {
  const existing = getExistingScopedState(restaurant_id, session_id);
  if (existing?.lastStaffPlanningFlow) return existing.lastStaffPlanningFlow;

  const st = getScopedState(restaurant_id, session_id) as ScopedState;
  return st.lastStaffPlanningFlow ?? null;
}

export function getActiveFlow(
  restaurant_id?: string | null,
  session_id?: string | null,
): ActiveFlow {
  const existing = getExistingScopedState(restaurant_id, session_id);
  if (existing) return existing.activeFlow;

  const st = getScopedState(restaurant_id, session_id) as ScopedState;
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
  if (d === "stasera") return todayISO();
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

const MAX_NOTIFICATION_ALERTS = 200;

export class NotificationManager {
  private alerts: AlertNotification[] = [];

  addAlert(
    type: AlertType,
    title: string,
    message: string,
    restaurant_id?: string,
  ): AlertNotification {
    const alert: AlertNotification = {
      id: `alert_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      type,
      title: safeShortText(title, 140),
      message: safeShortText(message, 1200),
      timestamp: new Date(),
      restaurant_id: normalizeRestaurantId(restaurant_id),
    };

    this.alerts.push(alert);

    if (this.alerts.length > MAX_NOTIFICATION_ALERTS) {
      this.alerts = this.alerts.slice(-MAX_NOTIFICATION_ALERTS);
    }

    console.log(`[${type.toUpperCase()}] ${alert.title}: ${alert.message}`);

    return alert;
  }

  getAlerts(filter?: AlertType, restaurant_id?: string): AlertNotification[] {
    const rid = normalizeRestaurantId(restaurant_id);

    let items = this.alerts;
    if (filter) items = items.filter((a) => a.type === filter);
    if (rid) items = items.filter((a) => !a.restaurant_id || a.restaurant_id === rid);

    return items;
  }

  clearAlerts(restaurant_id?: string) {
    const rid = normalizeRestaurantId(restaurant_id);
    if (!rid) {
      this.alerts = [];
      return;
    }

    this.alerts = this.alerts.filter((a) => a.restaurant_id && a.restaurant_id !== rid);
  }

  formatAlertMessage(restaurant_id?: string): string {
    const items = this.getAlerts(undefined, restaurant_id);
    if (items.length === 0) return "✅ Nessun alert critico";

    let msg = `🚨 **Avvisi e Notifiche** (${items.length})\n\n`;
    const critical = items.filter((a) => a.type === "critical");
    const warnings = items.filter((a) => a.type === "warning");
    const info = items.filter((a) => a.type === "info");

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

const SUPABASE_URL =
  process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "";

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
  if (
    msg.includes("500") ||
    msg.includes("502") ||
    msg.includes("503") ||
    msg.includes("504")
  ) {
    return "server_error";
  }
  return "unknown";
}

function sanitizeInteractionContext(context: Record<string, any>) {
  const raw = context && typeof context === "object" ? context : {};
  const next = { ...raw };

  if (typeof next.user_message === "string") {
    next.user_message = safeShortText(next.user_message, 4000);
  }
  if (typeof next.ai_response === "string") {
    next.ai_response = safeShortText(next.ai_response, 8000);
  }

  return next;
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

    const rid = normalizeRestaurantId(
      opts?.restaurant_id
        ? String(opts.restaurant_id)
        : context?.restaurant_id
          ? String(context.restaurant_id)
          : null,
    );

    const sid = normalizeSessionId(
      opts?.session_id
        ? String(opts.session_id)
        : context?.session_id
          ? String(context.session_id)
          : null,
    );

    const error_class: InteractionErrorClass = opts?.error
      ? classifyError(opts.error)
      : "none";

    const safeContext = sanitizeInteractionContext(context);

    const payload = {
      restaurant_id: rid || null,
      session_id: sid || null,
      user_message: safeShortText(user_message, 4000),
      ai_response: safeShortText(ai_response, 12000),
      context: {
        ...safeContext,
        error_class,
        latency_ms:
          typeof opts?.latency_ms === "number"
            ? opts.latency_ms
            : safeContext?.latency_ms,
      },
    };

    // ✅ Cast controllato: evita "never" quando manca Database typing
    await (sb as any).from("interaction_logs").insert(payload as any);
  } catch (err) {
    console.error("interaction_logs insert error (ignored):", err);
  }
}

// ============================================================
// HELPER FLOW SYNC
// ============================================================

function coerceFlowType(input: unknown): FlowType | string {
  const raw = safeShortText(input, 120);
  return raw || "generic";
}

function sanitizeReservationDraft(input: any): ReservationDraft | null {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;

  const draft = input as ReservationDraft;

  const next: ReservationDraft = {
    ...draft,
    name: safeShortText(draft.name, 200) || undefined,
    phone: safeShortText(draft.phone, 60) || undefined,
    date: safeShortText(draft.date, 20) || undefined,
    time: safeShortText(draft.time, 20) || undefined,
    area: safeShortText(draft.area, 120) || undefined,
    notes: safeShortText(draft.notes, 1000) || undefined,
    source: draft.source,
    meta:
      draft.meta && typeof draft.meta === "object" && !Array.isArray(draft.meta)
        ? draft.meta
        : undefined,
  };

  if (typeof draft.pax === "number" && Number.isFinite(draft.pax) && draft.pax > 0) {
    next.pax = draft.pax;
  } else {
    delete next.pax;
  }

  if (
    typeof draft.adults === "number" &&
    Number.isFinite(draft.adults) &&
    draft.adults >= 0
  ) {
    next.adults = draft.adults;
  } else {
    delete next.adults;
  }

  if (
    typeof draft.children === "number" &&
    Number.isFinite(draft.children) &&
    draft.children >= 0
  ) {
    next.children = draft.children;
  } else {
    delete next.children;
  }

  if (
    typeof draft.table_number === "number" &&
    Number.isFinite(draft.table_number) &&
    draft.table_number > 0
  ) {
    next.table_number = draft.table_number;
  } else if (draft.table_number === null) {
    next.table_number = null;
  } else {
    delete next.table_number;
  }

  const hasSignals =
    !!next.name ||
    !!next.phone ||
    !!next.date ||
    !!next.time ||
    !!next.area ||
    !!next.notes ||
    (typeof next.pax === "number" && next.pax > 0) ||
    (typeof next.adults === "number" && next.adults >= 0) ||
    (typeof next.children === "number" && next.children >= 0);

  return hasSignals ? next : null;
}

function mergeDraftsBestEffort(
  base?: ReservationDraft | null,
  incoming?: ReservationDraft | null,
): ReservationDraft | null {
  const a = sanitizeReservationDraft(base);
  const b = sanitizeReservationDraft(incoming);

  if (!a && !b) return null;
  if (!a) return b;
  if (!b) return a;

  const merged: ReservationDraft = {
    ...a,
    ...b,
    meta: {
      ...(a.meta || {}),
      ...(b.meta || {}),
    },
  };

  if (!b.name && a.name) merged.name = a.name;
  if (!b.phone && a.phone) merged.phone = a.phone;
  if (!b.date && a.date) merged.date = a.date;
  if (!b.time && a.time) merged.time = a.time;
  if (!b.area && a.area) merged.area = a.area;
  if (!b.notes && a.notes) merged.notes = a.notes;

  if (!(typeof b.pax === "number" && b.pax > 0) && typeof a.pax === "number") {
    merged.pax = a.pax;
  }
  if (
    !(typeof b.adults === "number" && b.adults >= 0) &&
    typeof a.adults === "number"
  ) {
    merged.adults = a.adults;
  }
  if (
    !(typeof b.children === "number" && b.children >= 0) &&
    typeof a.children === "number"
  ) {
    merged.children = a.children;
  }

  return sanitizeReservationDraft(merged);
}

function sanitizeOperationalFlowData(input: unknown): Record<string, any> | null {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;

  const raw = input as Record<string, any>;
  const next: Record<string, any> = {};

  for (const [key, value] of Object.entries(raw)) {
    if (value == null) continue;

    if (typeof value === "string") {
      const safe = safeShortText(value, 1000);
      if (safe) next[key] = safe;
      continue;
    }

    if (typeof value === "number" || typeof value === "boolean") {
      next[key] = value;
      continue;
    }

    if (Array.isArray(value)) {
      const compact = value
        .filter((item) => item != null)
        .slice(0, 20)
        .map((item) =>
          typeof item === "string" ? safeShortText(item, 200) : item,
        );
      if (compact.length) next[key] = compact;
      continue;
    }

    if (typeof value === "object") {
      next[key] = value;
    }
  }

  return Object.keys(next).length ? next : null;
}

function mergeOperationalFlowDataBestEffort(
  base?: Record<string, any> | null,
  incoming?: Record<string, any> | null,
): Record<string, any> | null {
  const a = sanitizeOperationalFlowData(base);
  const b = sanitizeOperationalFlowData(incoming);

  if (!a && !b) return null;
  if (!a) return b;
  if (!b) return a;

  return {
    ...a,
    ...b,
  };
}

export function isLightOperationalFlowType(flowType: unknown) {
  const value = String(flowType || "").trim().toLowerCase();

  return (
    value === "staff_planning" ||
    value === "event_operational_support" ||
    value === "service_orders_operational_support" ||
    value === "operational_followup_timeframe" ||
    value === "generic_operational_support"
  );
}

function resolveMetaConversationScope(meta?: Record<string, any>) {
  const rid = normalizeRestaurantId(
    meta?.restaurantId ??
      meta?.restaurant_id ??
      meta?.flowSuggested?.data?.restaurantId ??
      meta?.flowSuggested?.data?.restaurant_id ??
      meta?.flowSuggested?.data?.originalReservation?.restaurant_id ??
      conversationState.restaurant_id ??
      null,
  );

  const sid = normalizeSessionId(
    meta?.sessionId ??
      meta?.session_id ??
      meta?.flowSuggested?.data?.sessionId ??
      meta?.flowSuggested?.data?.session_id ??
      conversationState.session_id ??
      null,
  );

  return {
    restaurant_id: rid,
    session_id: sid,
  };
}

function buildImplicitCreateReservationFlow(
  meta?: Record<string, any>,
  scope?: {
    restaurant_id?: string | null;
    session_id?: string | null;
  },
): ActiveFlow {
  if (!meta || typeof meta !== "object") return null;

  const directDraft = sanitizeReservationDraft(meta.reservationDraftNormalized);
  const fallbackDraft = sanitizeReservationDraft(meta.reservationDraft);
  const finalDraft = sanitizeReservationDraft(meta.reservationDraftFinal);

  const currentFlow = getActiveFlow(
    scope?.restaurant_id ?? conversationState.restaurant_id ?? null,
    scope?.session_id ?? conversationState.session_id ?? null,
  );

  const currentCreateDraft =
    currentFlow &&
    String(currentFlow.type || "").trim().toLowerCase() === "create_reservation"
      ? sanitizeReservationDraft(currentFlow.data)
      : null;

  const mergedDraft = mergeDraftsBestEffort(
    mergeDraftsBestEffort(currentCreateDraft, directDraft),
    mergeDraftsBestEffort(fallbackDraft, finalDraft),
  );

  const hasCreateSignals =
    !!mergedDraft ||
    !!meta.reservationNeedsClarification ||
    (Array.isArray(meta.reservationMissingFields) &&
      meta.reservationMissingFields.length > 0);

  if (!hasCreateSignals) return null;

  return {
    type: "create_reservation",
    step:
      typeof currentFlow?.step === "number" && Number.isFinite(currentFlow.step)
        ? currentFlow.step
        : 1,
    data: mergedDraft || {},
  };
}

function looksLikeTargetedCarryForwardQuestion(answer: unknown): boolean {
  const text = safeShortText(answer, 1000);
  if (!text) return false;

  const trimmed = text.trim();
  if (!trimmed.includes("?")) return false;
  if (trimmed.length > 280) return false;

  const normalized = trimmed
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

  return (
    normalized.startsWith("perfetto.") ||
    normalized.startsWith("chiaro.") ||
    normalized.startsWith("va bene.") ||
    normalized.startsWith("restiamo ") ||
    normalized.startsWith("mi dici ") ||
    normalized.startsWith("mi confermi ")
  );
}

function buildImplicitTargetedOperationalCarryForwardFlow(
  answer: string,
  meta?: Record<string, any>,
  scope?: {
    restaurant_id?: string | null;
    session_id?: string | null;
  },
): ActiveFlow {
  if (!meta || typeof meta !== "object") return null;

  const detected =
    meta.targetedOperationalClarification === true ||
    meta.targetedOperationalClarificationDetected === true;

  if (!detected) return null;
  if (!looksLikeTargetedCarryForwardQuestion(answer)) return null;

  const flowType = safeShortText(
    meta.targetedOperationalClarificationFlowType,
    120,
  );
  if (!isLightOperationalFlowType(flowType)) return null;

  const clarificationKind = safeShortText(
    meta.targetedOperationalClarificationKind,
    120,
  );

  const currentFlow = getActiveFlow(
    scope?.restaurant_id ?? conversationState.restaurant_id ?? null,
    scope?.session_id ?? conversationState.session_id ?? null,
  );

  const currentOperationalData =
    currentFlow && String(currentFlow.type || "").trim().toLowerCase() === flowType
      ? sanitizeOperationalFlowData(currentFlow.data)
      : null;

  const incomingData = sanitizeOperationalFlowData({
    flowType,
    parsedType:
      meta.parsedIntent && typeof meta.parsedIntent === "object"
        ? meta.parsedIntent.type || null
        : null,
    uiContext: meta.uiContext || null,
    lastQuestion: answer,
    expectedClarificationKind: clarificationKind || null,
    targetedOperationalClarification: true,
    targetedOperationalClarificationReason:
      safeShortText(meta.targetedOperationalClarificationReason, 240) || null,
  });

  const mergedData = mergeOperationalFlowDataBestEffort(
    currentOperationalData,
    incomingData,
  );

  return {
    type: flowType,
    step:
      typeof currentFlow?.step === "number" && Number.isFinite(currentFlow.step)
        ? currentFlow.step
        : 1,
    data: mergedData || {},
  };
}

function buildActiveFlowFromMeta(
  answer: string,
  meta?: Record<string, any>,
  scope?: {
    restaurant_id?: string | null;
    session_id?: string | null;
  },
): ActiveFlow {
  const flowSuggested = meta?.flowSuggested;

  if (flowSuggested && typeof flowSuggested === "object") {
    const type = coerceFlowType(flowSuggested.type);

    if (!type || type === "none") return null;

    const rawData =
      flowSuggested.data && typeof flowSuggested.data === "object"
        ? flowSuggested.data
        : {};

    const normalizedData: Record<string, unknown> = { ...rawData };
    if (Object.prototype.hasOwnProperty.call(normalizedData, "taskState")) {
      const validatedTaskState = readTaskState({
        type,
        step:
          typeof flowSuggested.step === "number" && Number.isFinite(flowSuggested.step)
            ? flowSuggested.step
            : 1,
        data: normalizedData,
      });

      if (validatedTaskState) {
        normalizedData.taskState = validatedTaskState;
      } else {
        delete normalizedData.taskState;
      }
    }

    return {
      type,
      step:
        typeof flowSuggested.step === "number" && Number.isFinite(flowSuggested.step)
          ? flowSuggested.step
          : 1,
      data: normalizedData,
    };
  }

  const implicitReservationFlow = buildImplicitCreateReservationFlow(meta, scope);
  if (implicitReservationFlow) return implicitReservationFlow;

  return buildImplicitTargetedOperationalCarryForwardFlow(
    answer,
    meta,
    scope,
  );
}

// ============================================================
// HELPER PER RISPOSTA STANDARD
// ============================================================

export function buildReply(
  answer: string,
  action: AssistantAction = { type: "none" },
  meta: Record<string, any> = {},
): AssistantReply {
  const safeMeta = meta && typeof meta === "object" ? meta : {};
  const rawSafeAnswer =
    safeShortText(answer, 12000) || "Nessuna risposta disponibile.";
  const finalVoiceGuard = applyNoraFinalVoiceGuard(rawSafeAnswer);
  const finalTruthGate = applyNoraFinalTruthGate({
    answer: finalVoiceGuard.text || rawSafeAnswer,
    meta: safeMeta,
  });
  const finalPresenceGate = applyNoraFinalPresenceGate(
    finalTruthGate.text || finalVoiceGuard.text || rawSafeAnswer,
  );
  const safeAnswer =
    finalPresenceGate.text ||
    finalTruthGate.text ||
    finalVoiceGuard.text ||
    rawSafeAnswer;

  safeMeta.noraFinalVoiceGuardVersion = finalVoiceGuard.version;
  safeMeta.noraFinalVoiceGuardChanged = finalVoiceGuard.changed;
  safeMeta.noraFinalVoiceGuardReasons = finalVoiceGuard.changedReasons;
  safeMeta.noraFinalVoiceGuardBlockedTerms = finalVoiceGuard.blockedTerms;
  safeMeta.noraFinalTruthGateVersion = finalTruthGate.version;
  safeMeta.noraFinalTruthGateChanged = finalTruthGate.changed;
  safeMeta.noraFinalTruthGateReasons = finalTruthGate.changedReasons;
  safeMeta.noraFinalTruthGateBlockedClaims = finalTruthGate.blockedClaims;
  safeMeta.noraFinalPresenceGateVersion = finalPresenceGate.version;
  safeMeta.noraFinalPresenceGateChanged = finalPresenceGate.changed;
  safeMeta.noraFinalPresenceGateReasons = finalPresenceGate.changedReasons;
  safeMeta.noraFinalPresenceGateBlockedPhrases =
    finalPresenceGate.blockedPhrases;

  const scope = resolveMetaConversationScope(safeMeta);

  setConversationContext({
    restaurant_id: scope.restaurant_id ?? null,
    session_id: scope.session_id ?? null,
  });

  const scopedState = getScopedState(
    scope.restaurant_id ?? null,
    scope.session_id ?? null,
  ) as ScopedState;

  // aggiorna lo stato "corrente" scoped + legacy
  scopedState.lastAIMessage = safeAnswer;
  scopedState.lastUpdated = new Date().toISOString();
  scopedState._touchedAt = nowMs();

  touchLegacyConversationState(scopedState);

  const hasImplicitOperationalCarryForward =
    (safeMeta.targetedOperationalClarification === true ||
      safeMeta.targetedOperationalClarificationDetected === true) &&
    isLightOperationalFlowType(
      safeMeta.targetedOperationalClarificationFlowType,
    ) &&
    looksLikeTargetedCarryForwardQuestion(safeAnswer);

  const hasFlowInstruction =
    Object.prototype.hasOwnProperty.call(safeMeta, "flowSuggested") ||
    !!safeMeta.reservationDraftNormalized ||
    !!safeMeta.reservationDraft ||
    !!safeMeta.reservationDraftFinal ||
    !!safeMeta.reservationNeedsClarification ||
    hasImplicitOperationalCarryForward ||
    (Array.isArray(safeMeta.reservationMissingFields) &&
      safeMeta.reservationMissingFields.length > 0);

  // Persistenza flow attivo scoped:
  // se il chiamante passa meta.flowSuggested lo usiamo,
  // altrimenti proviamo a ricostruire flow impliciti utili
  // (prenotazione oppure supporto operativo leggero).
  if (hasFlowInstruction) {
    const nextFlow = buildActiveFlowFromMeta(safeAnswer, safeMeta, scope);

    setActiveFlow(
      nextFlow,
      scope.restaurant_id ?? null,
      scope.session_id ?? null,
    );

    const refreshed = getScopedState(
      scope.restaurant_id ?? null,
      scope.session_id ?? null,
    ) as ScopedState;

    refreshed.lastAIMessage = safeAnswer;
    refreshed.lastUpdated = new Date().toISOString();
    refreshed._touchedAt = nowMs();
    refreshed.lastCommandType = nextFlow?.type ? String(nextFlow.type) : "none";

    touchLegacyConversationState(refreshed);
  }

  return {
    answer: safeAnswer,
    action: action || { type: "none" },
    meta: safeMeta,
  };
}

