import {
  enqueueScheduledAction,
  runScheduledActionById,
} from "@/lib/ops-scheduled-actions.server";
import { isAffirmativeUserMessage } from "./reservations/shared";

type ReminderReply = {
  answer: string;
  action?: { type: "none" } | { type: "navigate"; target: string };
  flowData: Record<string, unknown>;
  meta: Record<string, unknown>;
};

type PreparedReminder = {
  title: string;
  body: string;
  displayTitle?: string | null;
  displayBody?: string | null;
  runAt: string;
  runLabel: string;
  deliveryMode: "in_app";
  sourceEntityType: string;
  category: string;
  entityLabel?: string | null;
};

type QstashScheduleResult = {
  attempted: boolean;
  scheduled: boolean;
  reason: string;
  messageId?: string | null;
  runAt?: string | null;
  delaySeconds?: number | null;
  error?: string | null;
};

function compactText(value: unknown, max = 500) {
  return String(value || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, Math.max(0, max));
}

function titleCaseName(value: string) {
  return value
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => {
      if (part.length <= 2 && part === part.toUpperCase()) return part;
      return `${part.slice(0, 1).toUpperCase()}${part.slice(1).toLowerCase()}`;
    })
    .join(" ");
}

function getAppOrigin() {
  const origin =
    process.env.APP_BASE_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.SITE_URL ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    "https://app.wepax.it";
  return origin.replace(/\/+$/, "");
}

function getScheduledActionSecret() {
  return String(process.env.SCHEDULED_ACTIONS_SECRET || process.env.CRON_SECRET || "").trim();
}

function getQstashToken() {
  return String(process.env.QSTASH_TOKEN || process.env.UPSTASH_QSTASH_TOKEN || "").trim();
}

function getQstashBaseUrl() {
  const raw = String(process.env.QSTASH_URL || "https://qstash.upstash.io").trim();
  return raw
    .replace(/\/+$/, "")
    .replace(/\/v2\/publish$/i, "")
    .replace(/\/v2$/i, "");
}

async function scheduleReminderWithQstash(args: {
  scheduledActionId: string;
  runAt: string;
}): Promise<QstashScheduleResult> {
  const scheduledActionId = compactText(args.scheduledActionId, 120);
  const runAt = compactText(args.runAt, 80);
  const qstashToken = getQstashToken();
  const scheduledActionSecret = getScheduledActionSecret();

  if (!scheduledActionId || !runAt) {
    return {
      attempted: false,
      scheduled: false,
      reason: "missing_scheduled_action",
    };
  }

  if (!qstashToken) {
    return {
      attempted: false,
      scheduled: false,
      reason: "missing_qstash_token",
      runAt,
    };
  }

  if (!scheduledActionSecret) {
    return {
      attempted: false,
      scheduled: false,
      reason: "missing_scheduled_actions_secret",
      runAt,
    };
  }

  const due = new Date(runAt);
  const delaySeconds = Math.max(0, Math.ceil((due.getTime() - Date.now()) / 1000));
  const maxDelaySeconds = 7 * 24 * 60 * 60;
  if (!Number.isFinite(due.getTime()) || delaySeconds > maxDelaySeconds) {
    return {
      attempted: false,
      scheduled: false,
      reason: "outside_qstash_free_delay_window",
      runAt,
      delaySeconds,
    };
  }

  const destination = `${getAppOrigin()}/api/jobs/scheduled-actions/run-one`;
  const publishUrl = `${getQstashBaseUrl()}/v2/publish/${destination}`;

  try {
    const response = await fetch(publishUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${qstashToken}`,
        "Content-Type": "application/json",
        "Upstash-Not-Before": String(Math.floor(due.getTime() / 1000)),
        "Upstash-Retries": "3",
        "Upstash-Forward-Authorization": `Bearer ${scheduledActionSecret}`,
        "Upstash-Forward-Content-Type": "application/json",
      },
      body: JSON.stringify({
        id: scheduledActionId,
        workerId: "qstash-reminder",
      }),
    });

    const raw = await response.text().catch(() => "");
    let parsed: Record<string, unknown> | null = null;
    try {
      const json = raw ? JSON.parse(raw) : null;
      parsed = json && typeof json === "object" && !Array.isArray(json)
        ? (json as Record<string, unknown>)
        : null;
    } catch {
      parsed = null;
    }

    if (!response.ok) {
      console.warn("[assistant_scheduled_reminders] QStash publish rejected", {
        status: response.status,
        reason: compactText(parsed?.error || parsed?.message || raw, 300),
        hasQstashUrl: Boolean(process.env.QSTASH_URL),
        destinationHost: (() => {
          try {
            return new URL(destination).host;
          } catch {
            return "invalid";
          }
        })(),
      });
      return {
        attempted: true,
        scheduled: false,
        reason: `qstash_http_${response.status}`,
        runAt,
        delaySeconds,
        error: compactText(parsed?.error || parsed?.message || raw, 500),
      };
    }

    return {
      attempted: true,
      scheduled: true,
      reason: "qstash_delayed_delivery",
      messageId: compactText(parsed?.messageId || parsed?.message_id, 160) || null,
      runAt,
      delaySeconds,
    };
  } catch (error) {
    console.warn("[assistant_scheduled_reminders] QStash publish failed", {
      error: error instanceof Error ? compactText(error.message, 300) : compactText(String(error), 300),
      hasQstashUrl: Boolean(process.env.QSTASH_URL),
    });
    return {
      attempted: true,
      scheduled: false,
      reason: "qstash_publish_failed",
      runAt,
      delaySeconds,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

async function persistReminderScheduleDelivery(args: {
  db?: any | null;
  restaurantId?: string | null;
  scheduledActionId: string;
  qstash: QstashScheduleResult;
}) {
  const restaurantId = compactText(args.restaurantId, 120);
  const scheduledActionId = compactText(args.scheduledActionId, 120);
  if (!args.db || !restaurantId || !scheduledActionId) return;

  const deliveryPlan = args.qstash.scheduled
    ? "qstash_run_one"
    : args.qstash.attempted
      ? "qstash_failed_internal_only_until_recovery"
      : "internal_only_until_recovery";

  const { error } = await args.db
    .from("ops_scheduled_actions")
    .update({
      result: {
        delivery_plan: deliveryPlan,
        delivery_scheduled_at: new Date().toISOString(),
        qstash: args.qstash,
      },
    })
    .eq("restaurant_id", restaurantId)
    .eq("id", scheduledActionId)
    .eq("status", "queued");

  if (error) {
    console.warn("[assistant_scheduled_reminders] schedule delivery audit failed", {
      scheduledActionId,
      error: compactText(error.message || String(error), 300),
    });
  }
}

function normalizeText(value: unknown) {
  return compactText(value, 1400)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\p{N}\s:.,-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function hasReminderIntent(message: string) {
  const text = normalizeText(message);
  return /\b(ricordami|mi ricordi|mi ricorderesti|me lo ricordi|promemoria|fammi ricordare|segnami|ricordamelo)\b/u.test(text);
}

function hasOperationalFollowupIntent(message: string) {
  const text = normalizeText(message);
  const hasWhen = !!detectRunAt(message);
  const hasAction =
    /\b(controlla|verifica|ricontrolla|richiama|richiamare|segui|vedi|guarda|ripassa|follow up|follow-up)\b/u.test(
      text,
    );
  const hasDomain =
    /\b(preventivo|preventivi|evento|eventi|riordino|riordini|acquisti|fornitore|fornitori|staff|turni|presenze|haccp|telegram|notifica|notifiche|cliente|clienti)\b/u.test(
      text,
    );
  return hasWhen && hasAction && hasDomain;
}

function hasReminderStatusIntent(message: string) {
  const text = normalizeText(message);
  const mentionsArea =
    /\b(promemoria|azioni programmate|azione programmata|scheduled|telegram|notifiche|notifica)\b/u.test(
      text,
    );
  const asksStatus =
    /\b(stato|situazione|quali|lista|vedere|vedi|controlla|partito|inviato|inviata|fallito|fallita|fallite|attesa|scadut[ioe]|programmati|programmate)\b/u.test(
      text,
    );
  return mentionsArea && asksStatus;
}

function hasReminderCancelIntent(message: string) {
  const text = normalizeText(message);
  const mentionsReminder = /\b(promemoria|azioni programmate|azione programmata)\b/u.test(text);
  const asksCancel = /\b(annulla|annullare|cancella|cancellare|elimina|eliminare|togli|rimuovi)\b/u.test(text);
  return mentionsReminder && asksCancel;
}

function hasOpenFollowupSummaryIntent(message: string) {
  const text = normalizeText(message);
  const asksOpen =
    /\b(cosa resta|resta aperto|resta aperta|restano aperti|punti aperti|lavoro aperto|cose da vedere|da controllare|quadro aperto|quadro follow-up|follow-up aperti|followup aperti|cosa devo fare adesso|da cosa parto|da dove parto|partirei da|mostrami solo|solo riordini|solo preventivi|solo staff|solo haccp|solo telegram)\b/u.test(
      text,
    );
  const mentionsOps =
    /\b(follow-up|followup|promemoria|riordini|preventivi|eventi|staff|haccp|telegram|notifiche|nora|director)\b/u.test(
      text,
    );
  return asksOpen && (mentionsOps || text.includes("cosa resta"));
}

function requestedFollowupCategory(message: string) {
  const text = normalizeText(message);
  if (/\b(riordino|riordini|acquisti|fornitore|fornitori)\b/u.test(text)) {
    return "reorders";
  }
  if (/\b(preventivo|preventivi|evento|eventi|banchetto)\b/u.test(text)) {
    return "events";
  }
  if (/\b(staff|turni|presenze|squadra|personale)\b/u.test(text)) {
    return "staff";
  }
  if (/\b(haccp|pulizie|sanificazione|temperature|frigo)\b/u.test(text)) {
    return "haccp";
  }
  if (/\b(telegram|notifica|notifiche|messaggio|invio)\b/u.test(text)) {
    return "communications";
  }
  return null;
}

function asksImmediateMove(message: string) {
  const text = normalizeText(message);
  return /\b(cosa devo fare adesso|da cosa parto|da dove parto|prima cosa|prossima mossa|priorita adesso|partirei da)\b/u.test(
    text,
  );
}

function extractCancelQuery(message: string) {
  const text = normalizeText(message)
    .replace(/\bnora[, ]*/gu, " ")
    .replace(/\b(annulla|annullare|cancella|cancellare|elimina|eliminare|togli|rimuovi)\b/gu, " ")
    .replace(/\b(il|lo|la|i|gli|le|un|una|ultimo|ultima|prossimo|prossima)\b/gu, " ")
    .replace(/\b(per|di|da|del|della|dello|dei|degli|delle|a|al|alla|allo|ai|agli|alle)\b/gu, " ")
    .replace(/\b(promemoria|azioni programmate|azione programmata|programmato|programmata)\b/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

  return {
    query: text,
    wantsLatest: /\b(ultimo|ultima|ultimo promemoria|ultima azione)\b/u.test(normalizeText(message)),
    wantsAll: /\b(tutti|tutte|ogni|qualsiasi)\b/u.test(normalizeText(message)),
  };
}

function nextAt(hour: number, minute = 0, offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  d.setHours(hour, minute, 0, 0);
  if (offsetDays === 0 && d.getTime() <= Date.now()) {
    d.setDate(d.getDate() + 1);
  }
  return d;
}

function detectRunAt(message: string) {
  const text = normalizeText(message);

  const inHours = text.match(/\b(?:tra|fra)\s+(\d{1,2})\s+ore\b/u);
  if (inHours) {
    const hours = Math.max(1, Math.min(72, Number(inHours[1])));
    const d = new Date(Date.now() + hours * 60 * 60 * 1000);
    return { runAt: d.toISOString(), runLabel: `tra ${hours} ore` };
  }

  const inMinutes = text.match(/\b(?:tra|fra)\s+(\d{1,3})\s+min(?:uti)?\b/u);
  if (inMinutes) {
    const minutes = Math.max(1, Math.min(24 * 60, Number(inMinutes[1])));
    const d = new Date(Date.now() + minutes * 60 * 1000);
    return { runAt: d.toISOString(), runLabel: `tra ${minutes} minuti` };
  }

  const timeMatch = text.match(/\b(?:alle|ore)\s+(\d{1,2})(?::|\.|,)?(\d{2})?\b/u);
  const hour = timeMatch ? Math.max(0, Math.min(23, Number(timeMatch[1]))) : null;
  const minute = timeMatch?.[2] ? Math.max(0, Math.min(59, Number(timeMatch[2]))) : 0;

  if (text.includes("dopodomani")) {
    const d = hour == null ? nextAt(9, 0, 2) : nextAt(hour, minute, 2);
    return { runAt: d.toISOString(), runLabel: hour == null ? "dopodomani mattina" : `dopodomani alle ${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}` };
  }

  if (text.includes("domani")) {
    const d = hour == null ? nextAt(9, 0, 1) : nextAt(hour, minute, 1);
    return { runAt: d.toISOString(), runLabel: hour == null ? "domani mattina" : `domani alle ${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}` };
  }

  if (hour != null) {
    const d = nextAt(hour, minute, 0);
    return { runAt: d.toISOString(), runLabel: `alle ${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}` };
  }

  return null;
}

function detectPendingReminderRunAtUpdate(message: string) {
  const direct = detectRunAt(message);
  if (direct) return direct;

  const text = normalizeText(message);
  const correctedMinutes = text.match(
    /\b(?:ho detto|avevo detto|intendevo|non|no|sono)\s*(?:tra|fra)?\s*(\d{1,3})\s+min(?:uti)?\b/u,
  );
  if (correctedMinutes) {
    const minutes = Math.max(1, Math.min(24 * 60, Number(correctedMinutes[1])));
    const d = new Date(Date.now() + minutes * 60 * 1000);
    return { runAt: d.toISOString(), runLabel: `tra ${minutes} minuti` };
  }

  const correctedHours = text.match(
    /\b(?:ho detto|avevo detto|intendevo|non|no|sono)\s*(?:tra|fra)?\s*(\d{1,2})\s+ore\b/u,
  );
  if (correctedHours) {
    const hours = Math.max(1, Math.min(72, Number(correctedHours[1])));
    const d = new Date(Date.now() + hours * 60 * 60 * 1000);
    return { runAt: d.toISOString(), runLabel: `tra ${hours} ore` };
  }

  return null;
}

function extractReminderBody(message: string) {
  let body = compactText(message, 1200);
  body = body
    .replace(/\b(nora[, ]*)?(ricordami|mi ricordi|mi ricorderesti|me lo ricordi|fammi ricordare|ricordamelo|segnami|metti un promemoria|promemoria)\b/giu, " ")
    .replace(/\b(?:tra|fra)\s+\d{1,3}\s+(?:ore|minuti|min)\b/giu, " ")
    .replace(/\b(?:domani|dopodomani|oggi|stasera|questa sera|mattina|pomeriggio)\b/giu, " ")
    .replace(/\b(?:alle|ore)\s+\d{1,2}(?::|\.|,)?\d{0,2}\b/giu, " ")
    .replace(/\s+/g, " ")
    .trim();

  return body;
}

function cleanReminderTask(body: string) {
  return compactText(body, 900)
    .replace(/^(?:che\s+)?(?:devo|dobbiamo|bisogna|serve)\s+/iu, "")
    .replace(/^(?:di|a)\s+/iu, "")
    .replace(/\s+/g, " ")
    .trim();
}

function extractReminderPerson(body: string) {
  const cleaned = cleanReminderTask(body).toLowerCase();
  const match = cleaned.match(/\b(?:a|al|alla|per|con)\s+([a-zàèéìòù][\p{L}'-]{1,40})(?:\s|$|[.,;:])/iu);
  const raw = match?.[1] ? compactText(match[1], 80) : "";
  if (!raw) return "";
  const blocked = new Set([
    "cliente",
    "clienti",
    "preventivo",
    "evento",
    "riordini",
    "staff",
    "domani",
    "stasera",
  ]);
  return blocked.has(raw.toLowerCase()) ? "" : titleCaseName(raw);
}

function buildReminderDisplay(args: {
  title: string;
  body: string;
  category: string;
  entityLabel?: string | null;
}) {
  const task = cleanReminderTask(args.body);
  const person = extractReminderPerson(args.body);
  const lower = normalizeText(`${args.title} ${args.body} ${args.category} ${args.entityLabel || ""}`);

  if (args.category === "events" && lower.includes("preventiv")) {
    return {
      title: person ? `Preventivo da mandare a ${person}` : "Preventivo da preparare",
      body: person
        ? `Prepara o invia il preventivo per ${person}.`
        : task
          ? `${task.slice(0, 1).toUpperCase()}${task.slice(1)}.`
          : "Riprendi il preventivo e controlla cosa manca prima di inviarlo.",
    };
  }

  if (args.category === "events") {
    return {
      title: person ? `Evento da seguire: ${person}` : "Evento da seguire",
      body: task ? `${task.slice(0, 1).toUpperCase()}${task.slice(1)}.` : "Riprendi la richiesta evento.",
    };
  }

  if (args.category === "reorders") {
    return {
      title: "Riordini da controllare",
      body: task ? `${task.slice(0, 1).toUpperCase()}${task.slice(1)}.` : "Controlla i riordini aperti.",
    };
  }

  if (args.category === "staff") {
    return {
      title: "Staff da controllare",
      body: task ? `${task.slice(0, 1).toUpperCase()}${task.slice(1)}.` : "Controlla squadra, turni o presenze.",
    };
  }

  const fallbackTitle = args.entityLabel ? `Promemoria ${args.entityLabel}` : "Promemoria operativo";
  return {
    title: fallbackTitle,
    body: task ? `${task.slice(0, 1).toUpperCase()}${task.slice(1)}.` : compactText(args.body, 900),
  };
}

function readPreparedReminder(activeFlowData?: Record<string, unknown> | null) {
  const raw = activeFlowData?.scheduledReminderAction;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const record = raw as Record<string, unknown>;
  const title = compactText(record.title, 180);
  const body = compactText(record.body, 1200);
  const runAt = compactText(record.runAt, 80);
  const runLabel = compactText(record.runLabel, 120);
  const sourceEntityType = compactText(record.sourceEntityType, 80) || "operational_reminder";
  const category = compactText(record.category, 80) || "operations";
  const entityLabel = compactText(record.entityLabel, 160) || null;
  const displayTitle = compactText(record.displayTitle, 180) || null;
  const displayBody = compactText(record.displayBody, 900) || null;
  if (!title || !body || !runAt) return null;
  return {
    title,
    body,
    displayTitle,
    displayBody,
    runAt,
    runLabel,
    deliveryMode: "in_app" as const,
    sourceEntityType,
    category,
    entityLabel,
  };
}

function classifyScheduledContext(message: string, body: string) {
  const text = normalizeText(`${message} ${body}`);

  if (/\b(preventivo|preventivi|proposta|caparra|conferma cliente)\b/u.test(text)) {
    return {
      sourceEntityType: "event_quote_followup",
      category: "events",
      entityLabel: "Preventivo evento",
      title: "Follow-up preventivo",
    };
  }

  if (/\b(evento|eventi|festa|banchetto|cerimonia|sala privata)\b/u.test(text)) {
    return {
      sourceEntityType: "event_followup",
      category: "events",
      entityLabel: "Evento",
      title: "Follow-up evento",
    };
  }

  if (/\b(riordino|riordini|acquisti|fornitore|fornitori|merce|spesa)\b/u.test(text)) {
    return {
      sourceEntityType: "reorder_followup",
      category: "reorders",
      entityLabel: "Riordini",
      title: "Follow-up riordini",
    };
  }

  if (/\b(staff|turni|presenze|squadra|personale|copertura)\b/u.test(text)) {
    return {
      sourceEntityType: "staff_followup",
      category: "staff",
      entityLabel: "Staff",
      title: "Follow-up staff",
    };
  }

  if (/\b(haccp|pulizie|sanificazione|temperature|frigo|registro)\b/u.test(text)) {
    return {
      sourceEntityType: "haccp_followup",
      category: "haccp",
      entityLabel: "HACCP",
      title: "Follow-up HACCP",
    };
  }

  if (/\b(telegram|notifica|notifiche|messaggio|invio)\b/u.test(text)) {
    return {
      sourceEntityType: "notification_followup",
      category: "communications",
      entityLabel: "Notifiche",
      title: "Follow-up notifiche",
    };
  }

  return {
    sourceEntityType: "operational_reminder",
    category: "operations",
    entityLabel: null,
    title: "Promemoria Nora",
  };
}

function buildPreparedReminder(message: string): PreparedReminder | null {
  const when = detectRunAt(message);
  if (!when) return null;
  const body = extractReminderBody(message);
  if (body.length < 4) return null;
  const context = classifyScheduledContext(message, body);
  const display = buildReminderDisplay({
    title: context.title,
    body,
    category: context.category,
    entityLabel: context.entityLabel,
  });

  return {
    title: context.title,
    body,
    displayTitle: display.title,
    displayBody: display.body,
    runAt: when.runAt,
    runLabel: when.runLabel,
    deliveryMode: "in_app",
    sourceEntityType: context.sourceEntityType,
    category: context.category,
    entityLabel: context.entityLabel,
  };
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function formatDateTimeLabel(value: unknown) {
  const raw = compactText(value, 80);
  if (!raw) return "";
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return raw;
  return d.toLocaleString("it-IT", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function actionStatusLabel(status: unknown) {
  const value = compactText(status, 40).toLowerCase();
  if (value === "queued") return "in attesa";
  if (value === "running") return "in lavorazione";
  if (value === "done") return "eseguito";
  if (value === "failed") return "non riuscito";
  if (value === "cancelled") return "annullato";
  return value || "stato non chiaro";
}

function telegramStatusFromJob(job: Record<string, unknown>) {
  const status = compactText(job.status, 40).toLowerCase();
  if (status === "queued" || status === "running") {
    return "Telegram: verra provato alla scadenza se e collegato.";
  }

  const result = asRecord(job.result);
  const telegram = asRecord(result?.telegram);
  if (!telegram) return "Telegram: esito non presente su questa azione.";

  if (telegram.sent === true) return "Telegram: inviato.";
  const reason = compactText(telegram.reason || telegram.error, 160);
  if (telegram.attempted === true) {
    return `Telegram: provato ma non riuscito${reason ? ` (${reason})` : ""}.`;
  }

  if (reason.includes("missing_tenant_telegram_chat_id")) {
    return "Telegram: non inviato, non risulta collegato per questo ristorante.";
  }
  if (reason.includes("telegram_disabled")) {
    return "Telegram: non inviato, canale disattivato per questo ristorante.";
  }
  if (reason) return `Telegram: non inviato (${reason}).`;
  return "Telegram: non inviato.";
}

function qstashStatusFromJob(job: Record<string, unknown>) {
  const result = asRecord(job.result);
  const qstash = asRecord(result?.qstash);
  if (!qstash) return "Aggancio scadenza: esito non registrato su questo job.";

  if (qstash.scheduled === true) {
    const messageId = compactText(qstash.messageId || qstash.message_id, 120);
    return messageId
      ? `Aggancio scadenza: QStash programmato (${messageId}).`
      : "Aggancio scadenza: QStash programmato.";
  }

  const reason = compactText(qstash.reason || qstash.error, 180);
  if (qstash.attempted === true) {
    return `Aggancio scadenza: QStash provato ma non agganciato${reason ? ` (${reason})` : ""}.`;
  }

  return `Aggancio scadenza: non attivo${reason ? ` (${reason})` : ""}.`;
}

function reminderBodyFromJob(job: Record<string, unknown>) {
  const payload = asRecord(job.payload) || {};
  return compactText(payload.body || payload.text || payload.title || job.action_type, 120);
}

function reminderCategoryKey(job: Record<string, unknown>) {
  const payload = asRecord(job.payload) || {};
  const raw = compactText(payload.category || payload.sourceEntityType || job.source_entity_type, 80);
  if (raw === "events" || raw.includes("event") || raw.includes("quote")) return "events";
  if (raw === "reorders" || raw.includes("reorder")) return "reorders";
  if (raw === "staff" || raw.includes("staff")) return "staff";
  if (raw === "haccp" || raw.includes("haccp")) return "haccp";
  if (raw === "communications" || raw.includes("notification")) return "communications";
  return "operations";
}

function memoryCategoryKey(item: Record<string, unknown>) {
  const evidence = asRecord(item.evidence) || {};
  const raw = compactText(item.category || evidence.category, 80);
  if (raw === "events") return "events";
  if (raw === "reorders") return "reorders";
  if (raw === "staff") return "staff";
  if (raw === "haccp") return "haccp";
  if (raw === "communications") return "communications";
  return "operations";
}

function categoryLabel(category: string) {
  switch (category) {
    case "events":
      return "eventi/preventivi";
    case "reorders":
      return "riordini";
    case "staff":
      return "staff";
    case "haccp":
      return "HACCP";
    case "communications":
      return "comunicazioni";
    default:
      return "operazioni";
  }
}

function countByCategory(rows: Record<string, unknown>[], getCategory: (row: Record<string, unknown>) => string) {
  const counts = new Map<string, number>();
  for (const row of rows) {
    const key = getCategory(row);
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  return counts;
}

function formatCategoryCounts(counts: Map<string, number>) {
  const ordered = ["events", "reorders", "staff", "haccp", "communications", "operations"];
  const parts = ordered
    .map((key) => {
      const count = counts.get(key) || 0;
      if (!count) return "";
      return `${count} ${categoryLabel(key)}`;
    })
    .filter(Boolean);
  return parts.length ? parts.join(", ") : "nessuno";
}

function isTelegramFailed(job: Record<string, unknown>) {
  const result = asRecord(job.result);
  const telegram = asRecord(result?.telegram);
  return telegram?.attempted === true && telegram.sent !== true;
}

function isTelegramMissing(job: Record<string, unknown>) {
  const result = asRecord(job.result);
  const telegram = asRecord(result?.telegram);
  const reason = compactText(telegram?.reason, 180);
  return telegram?.attempted === false && reason.includes("missing_tenant_telegram_chat_id");
}

function topReminderLines(rows: Record<string, unknown>[], max = 3) {
  return rows.slice(0, max).map((job) => {
    const when = formatDateTimeLabel(job.run_at) || "data non chiara";
    return `- ${reminderBodyFromJob(job)} (${when})`;
  });
}

function topMemoryLines(rows: Record<string, unknown>[], max = 3) {
  return rows.slice(0, max).map((item) => {
    const title = compactText(item.summary || item.title || item.details, 120) || "Follow-up Nora";
    const when = formatDateTimeLabel(item.event_time || item.created_at) || "data non chiara";
    return `- ${title} (${when})`;
  });
}

function chooseFirstFollowupMove(args: {
  queued: Record<string, unknown>[];
  failed: Record<string, unknown>[];
  memoryRows: Record<string, unknown>[];
  telegramFailed: Record<string, unknown>[];
}) {
  if (args.failed.length) {
    const first = args.failed[0];
    return `Partirei da un follow-up non riuscito: ${reminderBodyFromJob(first)}. Prima recupera l'errore, poi allarghi il quadro.`;
  }

  if (args.telegramFailed.length) {
    const first = args.telegramFailed[0];
    return `Partirei da Telegram: un invio non risulta riuscito su "${reminderBodyFromJob(first)}". Verifica canale o recupero manuale.`;
  }

  const order = ["events", "reorders", "staff", "haccp", "communications", "operations"];
  for (const key of order) {
    const first = args.queued.find((job) => reminderCategoryKey(job) === key);
    if (first) {
      return `Partirei da ${categoryLabel(key)}: ${reminderBodyFromJob(first)}.`;
    }
  }

  if (args.memoryRows.length) {
    const first = args.memoryRows[0];
    const title = compactText(first.summary || first.title || first.details, 140);
    return `Partirei da cio che e gia emerso a Nora/Director: ${title}.`;
  }

  return "Non vedo una priorita forte dai follow-up: terrei il quadro sotto controllo e passerei al servizio live.";
}

async function buildOpenFollowupSummaryReply(args: {
  message?: string;
  db?: any | null;
  restaurantId?: string | null;
}) {
  if (!args.db || !args.restaurantId) {
    return {
      answer:
        "Posso fare il quadro dei follow-up, ma mi serve il locale attivo.",
      action: { type: "none" as const },
      flowData: {
        topic: "scheduled_followup_open_summary",
        operatingContextDomain: "operations",
        operatingContextStep: 2,
        scheduledFollowupSummaryBlocked: true,
      },
      meta: {
        scheduledFollowupSummary: {
          attempted: true,
          ok: false,
          reason: "missing_restaurant_context",
        },
      },
    };
  }

  const now = new Date();
  const from = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();
  const requestedCategory = requestedFollowupCategory(args.message || "");
  const wantsImmediateMove = asksImmediateMove(args.message || "");

  const scheduledQuery = args.db
    .from("ops_scheduled_actions")
    .select("id,action_type,status,run_at,payload,result,error_message,source_entity_type,created_at,updated_at")
    .eq("restaurant_id", args.restaurantId)
    .eq("action_type", "reminder.create.v1")
    .in("status", ["queued", "failed", "done"])
    .gte("run_at", from)
    .order("run_at", { ascending: true })
    .limit(40);

  const memoryQuery = args.db
    .from("ops_memory_items")
    .select("id,kind,category,title,summary,details,evidence,event_time,created_at,service_date")
    .eq("restaurant_id", args.restaurantId)
    .eq("kind", "nora_operational_reminder")
    .gte("created_at", from)
    .order("created_at", { ascending: false })
    .limit(20);

  const [scheduled, memory] = await Promise.all([scheduledQuery, memoryQuery]);

  if (scheduled.error || memory.error) {
    return {
      answer:
        "Ho provato a fare il quadro dei follow-up, ma non riesco a leggere tutti i dati in questo momento.",
      action: { type: "none" as const },
      flowData: {
        topic: "scheduled_followup_open_summary",
        operatingContextDomain: "operations",
        operatingContextStep: 2,
        scheduledFollowupSummaryError: true,
      },
      meta: {
        scheduledFollowupSummary: {
          attempted: true,
          ok: false,
          scheduledError: scheduled.error?.message || null,
          memoryError: memory.error?.message || null,
        },
      },
    };
  }

  const scheduledRows = Array.isArray(scheduled.data)
    ? (scheduled.data as Record<string, unknown>[])
    : [];
  const memoryRows = Array.isArray(memory.data)
    ? (memory.data as Record<string, unknown>[])
    : [];

  const categoryFilter = (row: Record<string, unknown>, fromMemory = false) => {
    if (!requestedCategory) return true;
    return fromMemory
      ? memoryCategoryKey(row) === requestedCategory
      : reminderCategoryKey(row) === requestedCategory;
  };

  const queued = scheduledRows
    .filter((row) => compactText(row.status, 40) === "queued")
    .filter((row) => categoryFilter(row));
  const failed = scheduledRows
    .filter((row) => compactText(row.status, 40) === "failed")
    .filter((row) => categoryFilter(row));
  const done = scheduledRows.filter((row) => compactText(row.status, 40) === "done");
  const memoryScoped = memoryRows.filter((row) => categoryFilter(row, true));
  const telegramFailed = done.filter(isTelegramFailed).filter((row) => categoryFilter(row));
  const telegramMissing = done.filter(isTelegramMissing).filter((row) => categoryFilter(row));

  const queuedCounts = countByCategory(queued, reminderCategoryKey);
  const memoryCounts = countByCategory(memoryScoped, memoryCategoryKey);
  const failedCounts = countByCategory(failed, reminderCategoryKey);

  if (!queued.length && !failed.length && !memoryScoped.length && !telegramFailed.length) {
    return {
      answer:
        requestedCategory
          ? `Non vedo follow-up aperti o promemoria recenti da presidiare su ${categoryLabel(requestedCategory)}.`
          : "Non vedo follow-up aperti o promemoria recenti da presidiare. Anche Telegram non mostra fallimenti recenti nei follow-up Nora.",
      action: { type: "none" as const },
      flowData: {
        topic: "scheduled_followup_open_summary",
        operatingContextDomain: "operations",
        operatingContextStep: 2,
        scheduledFollowupSummaryEmpty: true,
      },
      meta: {
        scheduledFollowupSummary: {
          attempted: true,
          ok: true,
          queued: 0,
          memory: 0,
          failed: 0,
          telegramFailed: 0,
          category: requestedCategory,
        },
      },
    };
  }

  const lines = [
    requestedCategory
      ? `Quadro follow-up Nora: ${categoryLabel(requestedCategory)}.`
      : "Quadro follow-up Nora.",
    "",
    `In attesa: ${formatCategoryCounts(queuedCounts)}.`,
    `Gia arrivati a Nora/Director negli ultimi 7 giorni: ${formatCategoryCounts(memoryCounts)}.`,
    failed.length
      ? `Da recuperare per errore job: ${formatCategoryCounts(failedCounts)}.`
      : "Da recuperare per errore job: nessuno.",
    telegramFailed.length
      ? `Telegram fallito: ${telegramFailed.length}.`
      : "Telegram fallito: nessuno.",
    telegramMissing.length
      ? `Telegram non collegato su ${telegramMissing.length} follow-up gia elaborati.`
      : "",
  ].filter(Boolean);

  if (wantsImmediateMove || !requestedCategory) {
    lines.push(
      "",
      chooseFirstFollowupMove({
        queued,
        failed,
        memoryRows: memoryScoped,
        telegramFailed,
      }),
    );
  }

  const queuedLines = topReminderLines(queued);
  const memoryLines = topMemoryLines(memoryScoped);

  if (queuedLines.length) {
    lines.push("", "Prossimi controlli in attesa:", ...queuedLines);
  }

  if (memoryLines.length) {
    lines.push("", "Follow-up gia emersi:", ...memoryLines);
  }

  lines.push(
    "",
    "Leggo questi punti come presidio operativo: se vuoi, posso poi stringere solo su riordini, preventivi, staff, HACCP o Telegram.",
  );

  return {
    answer: lines.join("\n"),
    action: { type: "none" as const },
    flowData: {
      topic: "scheduled_followup_open_summary",
      operatingContextDomain: "operations",
      operatingContextStep: 2,
      scheduledFollowupSummaryRead: true,
    },
    meta: {
      scheduledFollowupSummary: {
        attempted: true,
        ok: true,
        queued: queued.length,
        memory: memoryScoped.length,
        failed: failed.length,
        telegramFailed: telegramFailed.length,
        telegramMissing: telegramMissing.length,
        category: requestedCategory,
        immediateMove: wantsImmediateMove,
      },
    },
  };
}

function reminderMatchesQuery(job: Record<string, unknown>, query: string) {
  const q = normalizeText(query);
  if (!q) return false;
  const body = normalizeText(reminderBodyFromJob(job));
  if (body.includes(q)) return true;
  const stopWords = new Set(["per", "del", "della", "dello", "dei", "degli", "delle"]);
  const tokens = q.split(" ").filter((token) => token.length >= 3 && !stopWords.has(token));
  return tokens.length > 0 && tokens.every((token) => body.includes(token));
}

async function buildCancelScheduledReminderReply(args: {
  message: string;
  db?: any | null;
  restaurantId?: string | null;
}) {
  if (!args.db || !args.restaurantId) {
    return {
      answer:
        "Posso annullare un promemoria, ma mi serve il locale attivo.",
      action: { type: "none" as const },
      flowData: {
        topic: "scheduled_reminder_cancel",
        operatingContextDomain: "operations",
        operatingContextStep: 2,
        scheduledReminderCancelBlocked: true,
      },
      meta: {
        scheduledReminderCancel: {
          attempted: true,
          cancelled: false,
          reason: "missing_restaurant_context",
        },
      },
    };
  }

  const intent = extractCancelQuery(args.message);
  if (intent.wantsAll) {
    return {
      answer:
        "Posso annullare un promemoria preciso, ma non annullo tutti i promemoria insieme da una frase sola. Dimmi quale devo togliere.",
      action: { type: "none" as const },
      flowData: {
        topic: "scheduled_reminder_cancel",
        operatingContextDomain: "operations",
        operatingContextStep: 2,
        scheduledReminderCancelTooBroad: true,
      },
      meta: {
        scheduledReminderCancel: {
          attempted: true,
          cancelled: false,
          reason: "too_broad",
        },
      },
    };
  }

  const { data, error } = await args.db
    .from("ops_scheduled_actions")
    .select("id,action_type,status,run_at,payload,result,created_at")
    .eq("restaurant_id", args.restaurantId)
    .eq("action_type", "reminder.create.v1")
    .eq("status", "queued")
    .order("created_at", { ascending: false })
    .limit(12);

  if (error) {
    return {
      answer:
        "Ho provato ad annullare il promemoria, ma non riesco a leggere le azioni programmate in questo momento.",
      action: { type: "none" as const },
      flowData: {
        topic: "scheduled_reminder_cancel",
        operatingContextDomain: "operations",
        operatingContextStep: 2,
        scheduledReminderCancelError: true,
      },
      meta: {
        scheduledReminderCancel: {
          attempted: true,
          cancelled: false,
          error: error.message || String(error),
        },
      },
    };
  }

  const rows = Array.isArray(data) ? (data as Record<string, unknown>[]) : [];
  if (!rows.length) {
    return {
      answer:
        "Non trovo promemoria ancora in attesa da annullare.",
      action: { type: "none" as const },
      flowData: {
        topic: "scheduled_reminder_cancel",
        operatingContextDomain: "operations",
        operatingContextStep: 2,
        scheduledReminderCancelEmpty: true,
      },
      meta: {
        scheduledReminderCancel: {
          attempted: true,
          cancelled: false,
          reason: "no_queued_reminders",
        },
      },
    };
  }

  const matches = intent.query
    ? rows.filter((job) => reminderMatchesQuery(job, intent.query))
    : [];
  if (!intent.query && !intent.wantsLatest && rows.length > 1) {
    const choices = rows.slice(0, 4).map((job, index) => {
      const when = formatDateTimeLabel(job.run_at) || "data non chiara";
      return `${index + 1}. ${reminderBodyFromJob(job)} (${when})`;
    });
    return {
      answer: [
        "Ho piu promemoria in attesa.",
        "",
        ...choices,
        "",
        "Dimmi quale devo togliere, oppure scrivi 'annulla l'ultimo promemoria'.",
      ].join("\n"),
      action: { type: "none" as const },
      flowData: {
        topic: "scheduled_reminder_cancel",
        operatingContextDomain: "operations",
        operatingContextStep: 2,
        scheduledReminderCancelNeedsTarget: true,
      },
      meta: {
        scheduledReminderCancel: {
          attempted: true,
          cancelled: false,
          reason: "missing_target",
          count: rows.length,
        },
      },
    };
  }

  const target = intent.wantsLatest || !intent.query ? rows[0] : matches[0];

  if (intent.query && matches.length === 0) {
    const choices = rows.slice(0, 4).map((job, index) => {
      const when = formatDateTimeLabel(job.run_at) || "data non chiara";
      return `${index + 1}. ${reminderBodyFromJob(job)} (${when})`;
    });
    return {
      answer: [
        "Non trovo un promemoria in attesa con quelle parole.",
        "",
        "Questi sono quelli che posso annullare:",
        ...choices,
        "",
        "Dimmi quale devo togliere.",
      ].join("\n"),
      action: { type: "none" as const },
      flowData: {
        topic: "scheduled_reminder_cancel",
        operatingContextDomain: "operations",
        operatingContextStep: 2,
        scheduledReminderCancelNoMatch: true,
      },
      meta: {
        scheduledReminderCancel: {
          attempted: true,
          cancelled: false,
          reason: "no_match",
          count: rows.length,
        },
      },
    };
  }

  if (matches.length > 1) {
    const choices = matches.slice(0, 4).map((job, index) => {
      const when = formatDateTimeLabel(job.run_at) || "data non chiara";
      return `${index + 1}. ${reminderBodyFromJob(job)} (${when})`;
    });
    return {
      answer: [
        "Ho trovato piu promemoria simili ancora in attesa.",
        "",
        ...choices,
        "",
        "Scrivimi qualche parola in piu, cosi annullo quello giusto.",
      ].join("\n"),
      action: { type: "none" as const },
      flowData: {
        topic: "scheduled_reminder_cancel",
        operatingContextDomain: "operations",
        operatingContextStep: 2,
        scheduledReminderCancelAmbiguous: true,
      },
      meta: {
        scheduledReminderCancel: {
          attempted: true,
          cancelled: false,
          reason: "ambiguous",
          matches: matches.length,
        },
      },
    };
  }

  const targetId = compactText(target?.id, 120);
  if (!targetId) {
    return null;
  }

  const targetJob = target as Record<string, unknown>;
  const previousResult = asRecord(targetJob.result) || {};
  const cancelledAt = new Date().toISOString();
  const update = await args.db
    .from("ops_scheduled_actions")
    .update({
      status: "cancelled",
      locked_at: null,
      locked_by: null,
      error_message: null,
      result: {
        ...previousResult,
        cancelled_at: cancelledAt,
        cancelled_by: "nora",
        cancel_reason: "requested_by_restaurant",
      },
    })
    .eq("restaurant_id", args.restaurantId)
    .eq("id", targetId)
    .eq("status", "queued")
    .select("id,status,run_at,payload")
    .maybeSingle();

  if (update.error || !update.data) {
    return {
      answer:
        "Ho provato ad annullarlo, ma nel frattempo non risulta piu annullabile. Controllo lo stato se vuoi.",
      action: { type: "none" as const },
      flowData: {
        topic: "scheduled_reminder_cancel",
        operatingContextDomain: "operations",
        operatingContextStep: 2,
        scheduledReminderCancelRace: true,
      },
      meta: {
        scheduledReminderCancel: {
          attempted: true,
          cancelled: false,
          error: update.error?.message || "not_cancelled",
        },
      },
    };
  }

  return {
    answer: [
      "Fatto.",
      "",
      `Ho annullato il promemoria: ${reminderBodyFromJob(update.data as Record<string, unknown>)}.`,
      `Era programmato per: ${formatDateTimeLabel((update.data as Record<string, unknown>).run_at) || "data non chiara"}.`,
      "",
      "Non verra eseguito e non partira nessun invio Telegram per quel promemoria.",
    ].join("\n"),
    action: { type: "none" as const },
    flowData: {
      topic: "scheduled_reminder_cancel",
      operatingContextDomain: "operations",
      operatingContextStep: 4,
      scheduledReminderCancelled: true,
    },
    meta: {
      scheduledReminderCancel: {
        attempted: true,
        cancelled: true,
        id: targetId,
      },
    },
  };
}

async function recoverDueQueuedReminders(args: {
  db?: any | null;
  restaurantId?: string | null;
}) {
  const restaurantId = compactText(args.restaurantId, 120);
  if (!args.db || !restaurantId) {
    return {
      attempted: 0,
      ok: 0,
      failed: 0,
      error: null as string | null,
    };
  }

  const { data, error } = await args.db
    .from("ops_scheduled_actions")
    .select("id,status,run_at")
    .eq("restaurant_id", restaurantId)
    .eq("action_type", "reminder.create.v1")
    .in("status", ["queued", "failed"])
    .lte("run_at", new Date().toISOString())
    .order("run_at", { ascending: true })
    .limit(3);

  if (error) {
    return {
      attempted: 0,
      ok: 0,
      failed: 0,
      error: error.message || String(error),
    };
  }

  const rows = Array.isArray(data) ? (data as Record<string, unknown>[]) : [];
  let ok = 0;
  let failed = 0;

  for (const row of rows) {
    const id = compactText(row.id, 120);
    if (!id) continue;

    try {
      const result = await runScheduledActionById({
        db: args.db,
        id,
        workerId: "nora-reminder-status-recovery",
      });
      const record = asRecord(result) || {};
      if (record.ok === true) ok += 1;
      else failed += 1;
    } catch {
      failed += 1;
    }
  }

  return {
    attempted: rows.length,
    ok,
    failed,
    error: null as string | null,
  };
}

async function buildScheduledReminderStatusReply(args: {
  db?: any | null;
  restaurantId?: string | null;
}) {
  if (!args.db || !args.restaurantId) {
    return {
      answer:
        "Posso controllare promemoria e invii, ma mi serve il locale attivo.",
      action: { type: "none" as const },
      flowData: {
        topic: "scheduled_reminder_status",
        operatingContextDomain: "operations",
        operatingContextStep: 2,
        scheduledReminderStatusBlocked: true,
      },
      meta: {
        scheduledReminderStatus: {
          attempted: true,
          ok: false,
          reason: "missing_restaurant_context",
        },
      },
    };
  }

  const recovery = await recoverDueQueuedReminders({
    db: args.db,
    restaurantId: args.restaurantId,
  });

  const { data, error } = await args.db
    .from("ops_scheduled_actions")
    .select("id,action_type,status,run_at,attempts,max_attempts,payload,result,error_message,created_at,updated_at")
    .eq("restaurant_id", args.restaurantId)
    .eq("action_type", "reminder.create.v1")
    .order("run_at", { ascending: false })
    .limit(8);

  if (error) {
    return {
      answer:
        "Ho provato a controllare i promemoria, ma non riesco a leggere lo stato in questo momento.",
      action: { type: "none" as const },
      flowData: {
        topic: "scheduled_reminder_status",
        operatingContextDomain: "operations",
        operatingContextStep: 2,
        scheduledReminderStatusError: true,
      },
      meta: {
        scheduledReminderStatus: {
          attempted: true,
          ok: false,
          error: error.message || String(error),
        },
      },
    };
  }

  const rows = Array.isArray(data) ? (data as Record<string, unknown>[]) : [];
  if (!rows.length) {
    return {
      answer:
        "Non trovo promemoria programmati per questo locale.",
      action: { type: "none" as const },
      flowData: {
        topic: "scheduled_reminder_status",
        operatingContextDomain: "operations",
        operatingContextStep: 2,
        scheduledReminderStatusEmpty: true,
      },
      meta: {
        scheduledReminderStatus: {
          attempted: true,
          ok: true,
          count: 0,
        },
      },
    };
  }

  const lines = rows.map((job, index) => {
    const title = reminderBodyFromJob(job) || "Promemoria";
    const when = formatDateTimeLabel(job.run_at) || "data non chiara";
    const status = actionStatusLabel(job.status);
    const errorMessage = compactText(job.error_message, 180);
    const attempts = Number(job.attempts || 0);
    const maxAttempts = Number(job.max_attempts || 0);
    const attemptText = attempts > 0 && maxAttempts > 0 ? ` Tentativi: ${attempts}/${maxAttempts}.` : "";
    const errorText = errorMessage ? ` Errore: ${errorMessage}.` : "";
    return [
      `${index + 1}. ${title}`,
      `   Quando: ${when}. Stato: ${status}.${attemptText}${errorText}`,
      `   ${qstashStatusFromJob(job)}`,
      `   ${telegramStatusFromJob(job)}`,
    ].join("\n");
  });

  const recoveryLine =
    recovery.attempted > 0
      ? recovery.ok > 0
        ? `Prima di mostrarti lo stato ho recuperato ${recovery.ok} promemoria scaduti che erano ancora in attesa.`
        : `Ho trovato ${recovery.attempted} promemoria scaduti ancora in attesa, ma il recupero non e riuscito.`
      : "";

  return {
    answer: [
      "Ecco lo stato degli ultimi promemoria programmati.",
      recoveryLine,
      "",
      ...lines,
      "",
      "Se un invio Telegram non risulta collegato o fallisce, non lo considero inviato: resta comunque il promemoria interno WePAX.",
    ].filter(Boolean).join("\n"),
    action: { type: "none" as const },
    flowData: {
      topic: "scheduled_reminder_status",
      operatingContextDomain: "operations",
      operatingContextStep: 2,
      scheduledReminderStatusRead: true,
    },
    meta: {
      scheduledReminderStatus: {
        attempted: true,
        ok: true,
        count: rows.length,
      },
    },
  };
}

export async function handleScheduledReminderReply(args: {
  message: string;
  activeFlowData?: Record<string, unknown> | null;
  db?: any | null;
  restaurantId?: string | null;
}): Promise<ReminderReply | null> {
  const pending = readPreparedReminder(args.activeFlowData);

  if (!pending && hasOpenFollowupSummaryIntent(args.message)) {
    return buildOpenFollowupSummaryReply({
      message: args.message,
      db: args.db,
      restaurantId: args.restaurantId,
    });
  }

  if (!pending && hasReminderCancelIntent(args.message)) {
    return buildCancelScheduledReminderReply({
      message: args.message,
      db: args.db,
      restaurantId: args.restaurantId,
    });
  }

  if (!pending && hasReminderStatusIntent(args.message)) {
    return buildScheduledReminderStatusReply({
      db: args.db,
      restaurantId: args.restaurantId,
    });
  }

  if (pending && isAffirmativeUserMessage(args.message)) {
    if (!args.restaurantId || !args.db) {
      return {
        answer:
          "Ho la conferma, ma non posso salvare il promemoria finche non ho il locale attivo.",
        action: { type: "none" },
        flowData: {
          ...(args.activeFlowData || {}),
          scheduledReminderBlocked: true,
          operatingContextStep: 3,
        },
        meta: {
          scheduledReminder: {
            attempted: true,
            saved: false,
            reason: "missing_restaurant_context",
          },
        },
      };
    }

    try {
      const saved = await enqueueScheduledAction({
        db: args.db,
        action: {
          restaurantId: args.restaurantId,
          actionType: "reminder.create.v1",
          runAt: pending.runAt,
          payload: {
            title: pending.title,
            body: pending.body,
            displayTitle: pending.displayTitle,
            displayBody: pending.displayBody,
            channel: "in_app",
            category: pending.category,
            entityLabel: pending.entityLabel,
            sourceEntityType: pending.sourceEntityType,
          },
          sourceModule: "nora",
          sourceEntityType: pending.sourceEntityType,
          idempotencyKey: `reminder:${args.restaurantId}:${pending.runAt}:${pending.body.toLowerCase()}`,
        },
      });
      const savedId = compactText(saved?.id, 120);
      const qstash = await scheduleReminderWithQstash({
        scheduledActionId: savedId,
        runAt: pending.runAt,
      });
      await persistReminderScheduleDelivery({
        db: args.db,
        restaurantId: args.restaurantId,
        scheduledActionId: savedId,
        qstash,
      });

      const deliveryLine = qstash.scheduled
        ? "Avviso telefono: controllo agganciato alla scadenza. Se Telegram e collegato al ristorante, provo l'invio reale in quel momento."
        : qstash.reason === "missing_qstash_token"
          ? "Avviso telefono: non attivo perche QStash non e configurato. Il promemoria resta interno WePAX."
          : qstash.reason === "missing_scheduled_actions_secret"
            ? "Avviso telefono: non attivo perche manca il secret del runner. Il promemoria resta interno WePAX."
            : qstash.reason === "outside_qstash_free_delay_window"
              ? "Avviso telefono: non agganciato perche supera la finestra gratuita di 7 giorni. Il promemoria resta interno WePAX."
              : qstash.reason.startsWith("qstash_http_")
                ? "Avviso telefono: il servizio avvisi ha rifiutato la programmazione. Il promemoria resta interno WePAX."
                : "Avviso telefono: non sono riuscita ad agganciarlo. Il promemoria resta interno WePAX.";

      return {
        answer: [
          "Fatto.",
          "",
          `Ho programmato il promemoria ${pending.runLabel}.`,
          `Promemoria: ${pending.displayTitle || pending.title}.`,
          pending.displayBody ? pending.displayBody : "",
          "",
          "Canale: interno WePAX.",
          "Alla scadenza lo trovi anche nel Centro Direzione.",
          deliveryLine,
        ].filter(Boolean).join("\n"),
        action: { type: "navigate", target: "/admin/director" },
        flowData: {
          topic: "scheduled_reminder",
          operatingContextDomain: "operations",
          operatingContextStep: 4,
          scheduledReminderApplied: true,
          scheduledReminderId: savedId,
          scheduledReminderQstash: qstash,
        },
        meta: {
          scheduledReminder: {
            attempted: true,
            saved: true,
            id: savedId,
            deliveryMode: "in_app",
            phoneDeliveryScheduled: qstash.scheduled,
            qstash,
            sourceEntityType: pending.sourceEntityType,
            category: pending.category,
          },
        },
      };
    } catch (error) {
      return {
        answer:
          "Ho ricevuto la conferma, ma non sono riuscita a salvare il promemoria. Non lo considero programmato.",
        action: { type: "none" },
        flowData: {
          ...(args.activeFlowData || {}),
          scheduledReminderSaveError: true,
          operatingContextStep: 3,
        },
        meta: {
          scheduledReminder: {
            attempted: true,
            saved: false,
            error: error instanceof Error ? error.message : String(error),
          },
        },
      };
    }
  }

  if (pending) {
    const updatedRunAt = detectPendingReminderRunAtUpdate(args.message);
    if (updatedRunAt) {
      const updated: PreparedReminder = {
        ...pending,
        runAt: updatedRunAt.runAt,
        runLabel: updatedRunAt.runLabel,
      };

      return {
        answer: [
          "Hai ragione.",
          "",
          `Correggo il promemoria: ${updated.runLabel}.`,
          `Cosa: ${updated.displayTitle || updated.title}.`,
          updated.displayBody ? updated.displayBody : "",
          "",
          'Premi "Conferma promemoria", oppure dimmi "confermo" anche a voce, e lo salvo.',
        ].filter(Boolean).join("\n"),
        action: { type: "none" },
        flowData: {
          ...(args.activeFlowData || {}),
          topic: "scheduled_reminder",
          operatingContextDomain: "operations",
          operatingContextStep: 3,
          scheduledReminderAction: updated,
          scheduledReminderCorrected: true,
        },
        meta: {
          scheduledReminder: {
            attempted: true,
            saved: false,
            pendingConfirmation: true,
            corrected: true,
            deliveryMode: "in_app",
            sourceEntityType: updated.sourceEntityType,
            category: updated.category,
          },
        },
      };
    }
  }

  if (!hasReminderIntent(args.message) && !hasOperationalFollowupIntent(args.message)) {
    return null;
  }

  const prepared = buildPreparedReminder(args.message);
  if (!prepared) {
    return {
      answer:
        "Posso farlo, ma mi serve quando ricordartelo. Scrivimi per esempio: domani alle 9, alle 18, oppure tra 2 ore.",
      action: { type: "none" },
      flowData: {
        topic: "scheduled_reminder",
        operatingContextDomain: "operations",
        operatingContextStep: 2,
        scheduledReminderMissingWhen: true,
      },
      meta: {
        scheduledReminder: {
          attempted: true,
          saved: false,
          reason: "missing_when_or_text",
        },
      },
    };
  }

  return {
    answer: [
      "Preparo il promemoria.",
      "",
      `Quando: ${prepared.runLabel}.`,
      `Cosa: ${prepared.displayTitle || prepared.title}.`,
      prepared.displayBody ? prepared.displayBody : "",
      prepared.sourceEntityType !== "operational_reminder"
        ? `Tipo: ${prepared.entityLabel || prepared.category}.`
        : "",
      "",
      'Premi "Conferma promemoria", oppure dimmi "confermo" anche a voce, e lo salvo.',
      "",
      "Lo salvo come promemoria interno WePAX. Se QStash e configurato, aggancio il controllo alla scadenza; Telegram parte solo se il ristorante ha il canale collegato.",
    ].filter(Boolean).join("\n"),
    action: { type: "none" },
    flowData: {
      topic: "scheduled_reminder",
      operatingContextDomain: "operations",
      operatingContextStep: 3,
      scheduledReminderAction: prepared,
    },
    meta: {
      scheduledReminder: {
        attempted: true,
        saved: false,
        pendingConfirmation: true,
        deliveryMode: "in_app",
        sourceEntityType: prepared.sourceEntityType,
        category: prepared.category,
      },
    },
  };
}
