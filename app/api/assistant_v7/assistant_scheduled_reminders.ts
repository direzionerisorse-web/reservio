import { enqueueScheduledAction } from "@/lib/ops-scheduled-actions.server";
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
  runAt: string;
  runLabel: string;
  deliveryMode: "in_app";
};

function compactText(value: unknown, max = 500) {
  return String(value || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, Math.max(0, max));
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
  return /\b(ricordami|promemoria|fammi ricordare|segnami|ricordamelo)\b/u.test(text);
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
    const minutes = Math.max(5, Math.min(24 * 60, Number(inMinutes[1])));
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

function extractReminderBody(message: string) {
  let body = compactText(message, 1200);
  body = body
    .replace(/\b(nora[, ]*)?(ricordami|fammi ricordare|ricordamelo|segnami|metti un promemoria|promemoria)\b/giu, " ")
    .replace(/\b(?:tra|fra)\s+\d{1,3}\s+(?:ore|minuti|min)\b/giu, " ")
    .replace(/\b(?:domani|dopodomani|oggi|stasera|questa sera|mattina|pomeriggio)\b/giu, " ")
    .replace(/\b(?:alle|ore)\s+\d{1,2}(?::|\.|,)?\d{0,2}\b/giu, " ")
    .replace(/\s+/g, " ")
    .trim();

  return body;
}

function readPreparedReminder(activeFlowData?: Record<string, unknown> | null) {
  const raw = activeFlowData?.scheduledReminderAction;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const record = raw as Record<string, unknown>;
  const title = compactText(record.title, 180);
  const body = compactText(record.body, 1200);
  const runAt = compactText(record.runAt, 80);
  const runLabel = compactText(record.runLabel, 120);
  if (!title || !body || !runAt) return null;
  return {
    title,
    body,
    runAt,
    runLabel,
    deliveryMode: "in_app" as const,
  };
}

function buildPreparedReminder(message: string): PreparedReminder | null {
  const when = detectRunAt(message);
  if (!when) return null;
  const body = extractReminderBody(message);
  if (body.length < 4) return null;

  return {
    title: "Promemoria Nora",
    body,
    runAt: when.runAt,
    runLabel: when.runLabel,
    deliveryMode: "in_app",
  };
}

export async function handleScheduledReminderReply(args: {
  message: string;
  activeFlowData?: Record<string, unknown> | null;
  db?: any | null;
  restaurantId?: string | null;
}): Promise<ReminderReply | null> {
  const pending = readPreparedReminder(args.activeFlowData);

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
            channel: "in_app",
          },
          sourceModule: "nora",
          sourceEntityType: "operational_reminder",
          idempotencyKey: `reminder:${args.restaurantId}:${pending.runAt}:${pending.body.toLowerCase()}`,
        },
      });

      return {
        answer: [
          "Fatto.",
          "",
          `Ho programmato il promemoria ${pending.runLabel}.`,
          `Promemoria: ${pending.body}.`,
          "",
          "Canale: interno WePAX. Lo ritrovi in Nora/Director quando il sistema lo elabora; Telegram o notifiche telefono richiedono un canale esterno collegato.",
        ].join("\n"),
        action: { type: "none" },
        flowData: {
          topic: "scheduled_reminder",
          operatingContextDomain: "operations",
          operatingContextStep: 4,
          scheduledReminderApplied: true,
          scheduledReminderId: compactText(saved?.id, 120),
        },
        meta: {
          scheduledReminder: {
            attempted: true,
            saved: true,
            id: compactText(saved?.id, 120),
            deliveryMode: "in_app",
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

  if (!hasReminderIntent(args.message)) return null;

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
      `Cosa: ${prepared.body}.`,
      "",
      'Scrivi "confermo" e lo salvo.',
      "",
      "Per ora e un promemoria interno WePAX. Se il sistema e chiuso, non arriva ancora una notifica telefono/Telegram finche non colleghiamo quel canale.",
    ].join("\n"),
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
      },
    },
  };
}
