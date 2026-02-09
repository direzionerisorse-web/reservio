// app/api/assistant_v7/1_core.ts
// Core condiviso per WePax AI ULTRA OPERATOR v7

import { supabase } from "@/lib/supabaseClient";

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

export type ActiveFlow =
  | null
  | {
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
// STATO IN MEMORIA (per singola istanza serverless)
// ============================================================

const initialState: ConversationState = {
  activeFlow: null,
  lastUserMessage: undefined,
  lastAIMessage: undefined,
  lastCommandType: undefined,
  lastUpdated: undefined,
};

export const conversationState: ConversationState = { ...initialState };

export function resetConversationState() {
  conversationState.activeFlow = null;
  conversationState.lastUserMessage = undefined;
  conversationState.lastAIMessage = undefined;
  conversationState.lastCommandType = undefined;
  conversationState.lastUpdated = new Date().toISOString();
}

export function setActiveFlow(flow: ActiveFlow) {
  conversationState.activeFlow = flow;
  conversationState.lastUpdated = new Date().toISOString();
}

export function getActiveFlow(): ActiveFlow {
  return conversationState.activeFlow;
}

// ============================================================
// DATE & TIME HELPERS (riusati ovunque)
// ============================================================

export function todayISO(): string {
  const d = new Date();
  return d.toISOString().split("T")[0];
}

export function addDaysISO(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().split("T")[0];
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
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = d.padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  // 9/12/2025 o 9-12-25
  if (/^\d{1,2}[/-]\d{1,2}[/-]\d{2,4}$/.test(d)) {
    const parts = d.split(/[/-]/);
    const day = parts[0].padStart(2, "0");
    const month = parts[1].padStart(2, "0");
    let year = parts[2];
    if (year.length === 2) year = "20" + year;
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
  const h = m[1].padStart(2, "0");
  const min = m[2].padStart(2, "0");
  return `${h}:${min}`;
}

// ============================================================
// NOTIFICATION MANAGER (condiviso da tutto l'engine)
// ============================================================

export class NotificationManager {
  private alerts: AlertNotification[] = [];

  addAlert(type: AlertType, title: string, message: string): AlertNotification {
    const alert: AlertNotification = {
      id: `alert_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      type,
      title,
      message,
      timestamp: new Date(),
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
// LOG INTERAZIONI → interaction_logs (best effort)
// ============================================================

export async function safeLogInteraction(
  user_message: string,
  ai_response: string,
  context: Record<string, any> = {}
) {
  try {
    await supabase.from("interaction_logs").insert({
      user_message,
      ai_response,
      context,
    });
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
  meta: Record<string, any> = {}
): AssistantReply {
  conversationState.lastAIMessage = answer;
  conversationState.lastUpdated = new Date().toISOString();
  return { answer, action, meta };
}
