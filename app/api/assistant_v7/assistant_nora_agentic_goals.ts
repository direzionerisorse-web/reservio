import { enqueueScheduledAction } from "@/lib/ops-scheduled-actions.server";
import { isAffirmativeUserMessage } from "./reservations/shared";

type GoalReply = {
  answer: string;
  action?: { type: "none" } | { type: "navigate"; target: string };
  flowData: Record<string, unknown>;
  meta: Record<string, unknown>;
};

type PreparedGoal = {
  title: string;
  objective: string;
  category: string;
  triggerKind: string;
  runAt: string;
  runLabel: string;
  recurrence: "once" | "daily" | "weekly";
  timezone: string;
  autonomy: "read_only" | "prepare_only";
};

function compactText(value: unknown, max = 800) {
  return String(value || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, Math.max(0, max));
}

function normalizeText(value: unknown) {
  return compactText(value, 1800)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\p{N}\s:.,-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function nextAt(hour: number, minute = 0, offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  d.setHours(hour, minute, 0, 0);
  if (offsetDays === 0 && d.getTime() <= Date.now()) d.setDate(d.getDate() + 1);
  return d;
}

function detectGoalIntent(message: string) {
  const text = normalizeText(message);
  const hasGoalVerb =
    /\b(ogni|tutti|tutte|quando|se|controlla|verifica|tienimi|avvisami|preparami|prepara|fammi il punto)\b/u.test(
      text,
    );
  const hasBackgroundSignal =
    /\b(ogni giorno|tutti i giorni|ogni mattina|ogni sera|ogni lunedi|alle|entro|se |quando |piu di|sopra|manca|mancano|resta fermo|resta aperto|controlla ogni)\b/u.test(
      text,
    );
  const hasOpsDomain =
    /\b(servizio|serale|prenotazioni|tavoli|briefing|preventivo|evento|staff|turni|riordini|haccp|menu|piatto|piatti|cliente|clienti)\b/u.test(
      text,
    );

  return hasGoalVerb && hasBackgroundSignal && hasOpsDomain;
}

function detectGoalStatusIntent(message: string) {
  const text = normalizeText(message);
  return (
    /\b(goal|obiettivi|controlli automatici|lavori in background|cosa sta controllando|nora sta controllando)\b/u.test(
      text,
    ) &&
    /\b(quali|lista|stato|vedere|mostrami|attivi|programmati|programmato|seguendo|controllando)\b/u.test(text)
  );
}

function detectRun(message: string) {
  const text = normalizeText(message);
  const time = text.match(/\b(?:alle|entro le|entro|ore)\s+(\d{1,2})(?::|\.|,)?(\d{2})?\b/u);
  const hour = time ? Math.max(0, Math.min(23, Number(time[1]))) : 9;
  const minute = time?.[2] ? Math.max(0, Math.min(59, Number(time[2]))) : 0;

  if (/\b(ogni lunedi|tutti i lunedi)\b/u.test(text)) {
    const d = nextAt(hour, minute, 1);
    while (d.getDay() !== 1) d.setDate(d.getDate() + 1);
    return {
      runAt: d.toISOString(),
      runLabel: `ogni lunedi alle ${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`,
      recurrence: "weekly" as const,
    };
  }

  if (
    /\b(ogni giorno|tutti i giorni|ogni mattina|ogni sera|controlla ogni mattina|quotidianamente)\b/u.test(
      text,
    )
  ) {
    const defaultHour = text.includes("mattina") && !time ? 9 : hour;
    const defaultMinute = time ? minute : 0;
    return {
      runAt: nextAt(defaultHour, defaultMinute).toISOString(),
      runLabel: `ogni giorno alle ${String(defaultHour).padStart(2, "0")}:${String(defaultMinute).padStart(2, "0")}`,
      recurrence: "daily" as const,
    };
  }

  if (/\b(piu di|oltre|resta fermo|resta aperto|manca|mancano|se )\b/u.test(text)) {
    return {
      runAt: nextAt(9, 0).toISOString(),
      runLabel: "ogni giorno alle 09:00",
      recurrence: "daily" as const,
    };
  }

  if (text.includes("domani")) {
    return {
      runAt: nextAt(hour, minute, 1).toISOString(),
      runLabel: `domani alle ${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`,
      recurrence: "once" as const,
    };
  }

  if (time) {
    return {
      runAt: nextAt(hour, minute).toISOString(),
      runLabel: `alle ${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`,
      recurrence: "once" as const,
    };
  }

  return null;
}

function classifyGoal(message: string) {
  const text = normalizeText(message);
  if (/\b(briefing|servizio|serale|prenotazioni|tavoli|coperti)\b/u.test(text)) {
    return {
      category: "service",
      triggerKind: "service_readiness_check",
      title: "Controllo servizio",
    };
  }
  if (/\b(preventivo|preventivi|evento|eventi|festa|banchetto)\b/u.test(text)) {
    return {
      category: "events",
      triggerKind: "event_followup_check",
      title: "Controllo eventi/preventivi",
    };
  }
  if (/\b(staff|turni|personale|camerieri|copertura)\b/u.test(text)) {
    return {
      category: "staff",
      triggerKind: "staff_coverage_check",
      title: "Controllo staff",
    };
  }
  if (/\b(riordini|riordino|fornitori|merce|acquisti)\b/u.test(text)) {
    return {
      category: "reorders",
      triggerKind: "reorder_check",
      title: "Controllo riordini",
    };
  }
  if (/\b(haccp|frigo|temperature|pulizie|sanificazione)\b/u.test(text)) {
    return {
      category: "haccp",
      triggerKind: "haccp_check",
      title: "Controllo HACCP",
    };
  }
  if (/\b(menu|piatto|piatti|terminato|terminati|venduti)\b/u.test(text)) {
    return {
      category: "menu",
      triggerKind: "menu_check",
      title: "Controllo menu",
    };
  }
  return {
    category: "operations",
    triggerKind: "operational_check",
    title: "Controllo operativo",
  };
}

function cleanObjective(message: string) {
  return compactText(
    message
      .replace(/\bnora[, ]*/giu, " ")
      .replace(/\s+/g, " ")
      .trim(),
    700,
  );
}

function readPreparedGoal(activeFlowData?: Record<string, unknown> | null) {
  const raw = activeFlowData?.noraAgenticGoalAction;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const record = raw as Record<string, unknown>;
  const prepared: PreparedGoal = {
    title: compactText(record.title, 180),
    objective: compactText(record.objective, 700),
    category: compactText(record.category, 80) || "operations",
    triggerKind: compactText(record.triggerKind, 120) || "operational_check",
    runAt: compactText(record.runAt, 80),
    runLabel: compactText(record.runLabel, 160),
    recurrence:
      record.recurrence === "daily" || record.recurrence === "weekly"
        ? record.recurrence
        : "once",
    timezone: compactText(record.timezone, 80) || "Europe/Rome",
    autonomy: record.autonomy === "prepare_only" ? "prepare_only" : "read_only",
  };
  if (!prepared.title || !prepared.objective || !prepared.runAt) return null;
  return prepared;
}

function buildPreparedGoal(message: string): PreparedGoal | null {
  const run = detectRun(message);
  if (!run) return null;
  const classified = classifyGoal(message);
  const objective = cleanObjective(message);
  if (objective.length < 12) return null;

  return {
    title: classified.title,
    objective,
    category: classified.category,
    triggerKind: classified.triggerKind,
    runAt: run.runAt,
    runLabel: run.runLabel,
    recurrence: run.recurrence,
    timezone: "Europe/Rome",
    autonomy: "prepare_only",
  };
}

function recurrenceLabel(value: PreparedGoal["recurrence"]) {
  if (value === "daily") return "ricorrente ogni giorno";
  if (value === "weekly") return "ricorrente ogni settimana";
  return "una volta";
}

function statusLabel(value: unknown) {
  const status = compactText(value, 40).toLowerCase();
  if (status === "queued") return "programmato";
  if (status === "running") return "in controllo";
  if (status === "done") return "gia eseguito";
  if (status === "failed") return "non riuscito";
  if (status === "cancelled") return "annullato";
  return status || "stato non chiaro";
}

function goalIdempotencyKey(restaurantId: string, goal: PreparedGoal) {
  return [
    "nora_goal_v1",
    restaurantId,
    goal.recurrence,
    goal.triggerKind,
    goal.runAt.slice(0, 16),
    goal.objective.toLowerCase(),
  ].join("|");
}

async function buildGoalStatusReply(args: {
  db?: any | null;
  restaurantId?: string | null;
}) {
  if (!args.db || !args.restaurantId) {
    return {
      answer: "Posso leggere i controlli di Nora, ma mi serve il locale attivo.",
      action: { type: "none" as const },
      flowData: {
        topic: "nora_agentic_goals_status",
        operatingContextDomain: "operations",
        operatingContextStep: 2,
      },
      meta: {
        noraAgenticGoals: { attempted: true, ok: false, reason: "missing_restaurant_context" },
      },
    };
  }

  const { data, error } = await args.db
    .from("ops_scheduled_actions")
    .select("id,status,run_at,payload,result,error_message,created_at")
    .eq("restaurant_id", args.restaurantId)
    .eq("action_type", "nora.goal.check.v1")
    .in("status", ["queued", "running", "failed", "done"])
    .order("run_at", { ascending: true })
    .limit(20);

  if (error) {
    return {
      answer: "Ho provato a leggere i controlli di Nora, ma non riesco a recuperarli adesso.",
      action: { type: "none" as const },
      flowData: { topic: "nora_agentic_goals_status", noraAgenticGoalStatusError: true },
      meta: {
        noraAgenticGoals: { attempted: true, ok: false, error: error.message },
      },
    };
  }

  const rows = Array.isArray(data) ? (data as Record<string, unknown>[]) : [];
  if (!rows.length) {
    return {
      answer: "Non vedo controlli automatici di Nora programmati per questo locale.",
      action: { type: "none" as const },
      flowData: { topic: "nora_agentic_goals_status", noraAgenticGoalStatusEmpty: true },
      meta: { noraAgenticGoals: { attempted: true, ok: true, count: 0 } },
    };
  }

  const lines = ["Controlli Nora programmati:"];
  for (const row of rows.slice(0, 8)) {
    const payload = row.payload && typeof row.payload === "object"
      ? (row.payload as Record<string, unknown>)
      : {};
    const objective = compactText(payload.objective || payload.title, 140);
    const status = statusLabel(row.status);
    const when = new Date(compactText(row.run_at, 80)).toLocaleString("it-IT", {
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
    lines.push(`- ${objective || "Controllo Nora"}: ${status}, prossimo controllo ${when}.`);
  }

  lines.push("", "Questi controlli restano interni: Nora segnala o prepara, non invia fuori WePAX senza conferma.");

  return {
    answer: lines.join("\n"),
    action: { type: "none" as const },
    flowData: {
      topic: "nora_agentic_goals_status",
      operatingContextDomain: "operations",
      operatingContextStep: 2,
      noraAgenticGoalStatusRead: true,
    },
    meta: { noraAgenticGoals: { attempted: true, ok: true, count: rows.length } },
  };
}

export async function handleNoraAgenticGoalsReply(args: {
  message: string;
  activeFlowData?: Record<string, unknown> | null;
  db?: any | null;
  restaurantId?: string | null;
}): Promise<GoalReply | null> {
  const pending = readPreparedGoal(args.activeFlowData);

  if (!pending && detectGoalStatusIntent(args.message)) {
    return buildGoalStatusReply({ db: args.db, restaurantId: args.restaurantId });
  }

  if (pending && isAffirmativeUserMessage(args.message)) {
    if (!args.db || !args.restaurantId) {
      return {
        answer: "Ho la conferma, ma non posso salvare il controllo finche non ho il locale attivo.",
        action: { type: "none" },
        flowData: {
          ...(args.activeFlowData || {}),
          noraAgenticGoalBlocked: true,
          operatingContextStep: 3,
        },
        meta: {
          noraAgenticGoals: { attempted: true, saved: false, reason: "missing_restaurant_context" },
        },
      };
    }

    try {
      const saved = await enqueueScheduledAction({
        db: args.db,
        action: {
          restaurantId: args.restaurantId,
          actionType: "nora.goal.check.v1",
          runAt: pending.runAt,
          payload: {
            title: pending.title,
            objective: pending.objective,
            category: pending.category,
            triggerKind: pending.triggerKind,
            recurrence: pending.recurrence,
            timezone: pending.timezone,
            autonomy: pending.autonomy,
            requiresConfirmationBeforeExternal: true,
            visibility: "owner_visible",
            version: "N.nora.agentic-goals.1",
          },
          sourceModule: "nora",
          sourceEntityType: "nora_agentic_goal",
          idempotencyKey: goalIdempotencyKey(args.restaurantId, pending),
          maxAttempts: 3,
        },
      });

      return {
        answer: [
          "Fatto.",
          "",
          `Ho programmato questo controllo Nora: ${pending.objective}.`,
          `Quando: ${pending.runLabel} (${recurrenceLabel(pending.recurrence)}).`,
          "",
          "Nora lavorera in modo interno: controlla, prepara o segnala. Non invia messaggi e non applica azioni sensibili senza conferma.",
        ].join("\n"),
        action: { type: "none" },
        flowData: {
          topic: "nora_agentic_goal",
          operatingContextDomain: "operations",
          operatingContextStep: 4,
          noraAgenticGoalApplied: true,
          noraAgenticGoalId: compactText(saved?.id, 120),
        },
        meta: {
          noraAgenticGoals: {
            attempted: true,
            saved: true,
            id: compactText(saved?.id, 120),
            recurrence: pending.recurrence,
            category: pending.category,
          },
        },
      };
    } catch (error) {
      return {
        answer:
          "Ho ricevuto la conferma, ma non sono riuscita a salvare il controllo. Non lo considero programmato.",
        action: { type: "none" },
        flowData: {
          ...(args.activeFlowData || {}),
          noraAgenticGoalSaveError: true,
          operatingContextStep: 3,
        },
        meta: {
          noraAgenticGoals: {
            attempted: true,
            saved: false,
            error: error instanceof Error ? error.message : String(error),
          },
        },
      };
    }
  }

  if (!detectGoalIntent(args.message)) return null;

  const prepared = buildPreparedGoal(args.message);
  if (!prepared) {
    return {
      answer:
        "Posso impostare un controllo di Nora, ma mi serve quando farlo. Per esempio: ogni giorno alle 16, domani alle 9, oppure ogni lunedi alle 10.",
      action: { type: "none" },
      flowData: {
        topic: "nora_agentic_goal",
        operatingContextDomain: "operations",
        operatingContextStep: 2,
        noraAgenticGoalMissingSchedule: true,
      },
      meta: {
        noraAgenticGoals: { attempted: true, saved: false, reason: "missing_schedule" },
      },
    };
  }

  return {
    answer: [
      "Preparo il controllo automatico di Nora.",
      "",
      `Obiettivo: ${prepared.objective}.`,
      `Quando: ${prepared.runLabel}.`,
      `Area: ${prepared.title}.`,
      "",
      'Scrivi "confermo" e lo salvo.',
      "",
      "Regola: Nora controlla e prepara. Prezzi, allergeni, disponibilita cliente, pubblicazioni, invii esterni e cancellazioni restano sempre da confermare.",
    ].join("\n"),
    action: { type: "none" },
    flowData: {
      topic: "nora_agentic_goal",
      operatingContextDomain: "operations",
      operatingContextStep: 3,
      noraAgenticGoalAction: prepared,
    },
    meta: {
      noraAgenticGoals: {
        attempted: true,
        saved: false,
        pendingConfirmation: true,
        recurrence: prepared.recurrence,
        category: prepared.category,
      },
    },
  };
}
