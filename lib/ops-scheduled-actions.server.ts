import "server-only";

type AnyDb = any;

type ScheduledActionInsert = {
  restaurantId: string;
  actionType: string;
  runAt: string;
  payload: Record<string, unknown>;
  sourceModule?: string;
  sourceEntityType?: string;
  sourceEntityId?: string | null;
  idempotencyKey?: string;
  createdBy?: string | null;
  maxAttempts?: number;
};

type RunDueScheduledActionsArgs = {
  db: AnyDb;
  limit?: number;
  dryRun?: boolean;
  workerId?: string;
};

type RunScheduledActionByIdArgs = {
  db: AnyDb;
  id: string;
  dryRun?: boolean;
  workerId?: string;
};

const MENU_ITEM_SELECT =
  "id,restaurant_id,name,price_label,price_amount,status,availability_status,updated_at";

function safeStr(value: unknown, max = 500) {
  const s = String(value ?? "").trim();
  return s.length > max ? s.slice(0, max) : s;
}

function titleCaseName(value: string) {
  return value
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => `${part.slice(0, 1).toUpperCase()}${part.slice(1).toLowerCase()}`)
    .join(" ");
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== "object") return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function jsonCopy(value: unknown) {
  if (value == null) return null;
  return JSON.parse(JSON.stringify(value));
}

function clampLimit(value: unknown) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 20;
  return Math.max(1, Math.min(100, Math.floor(n)));
}

function safeNumber(value: unknown, fallback: number) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function normalizeRestoreFields(value: unknown) {
  if (!isPlainObject(value)) return null;
  const allowed = new Set(["price_label", "price_amount", "status", "availability_status"]);
  const out: Record<string, unknown> = {};

  for (const [key, val] of Object.entries(value)) {
    if (allowed.has(key)) out[key] = val;
  }

  return Object.keys(out).length ? out : null;
}

function auditActionForField(field: string) {
  if (field === "price_label" || field === "price_amount") return "price_change";
  if (field === "status" || field === "availability_status") return "visibility_change";
  return "restore";
}

function isoDateOnly(value: string) {
  return safeStr(value, 40).slice(0, 10);
}

function safeInt(value: unknown, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? Math.floor(n) : fallback;
}

function buildReminderDedupKey(args: {
  restaurantId: string;
  runAt: string;
  title: string;
  body: string;
}) {
  return [
    "ops_reminder_v1",
    args.restaurantId,
    isoDateOnly(args.runAt),
    safeStr(args.title, 140).toLowerCase(),
    safeStr(args.body, 220).toLowerCase(),
  ].join("|");
}

function buildGoalDedupKey(args: {
  restaurantId: string;
  runAt: string;
  title: string;
  objective: string;
}) {
  return [
    "nora_goal_check_v1",
    args.restaurantId,
    safeStr(args.runAt, 40).slice(0, 16),
    safeStr(args.title, 140).toLowerCase(),
    safeStr(args.objective, 260).toLowerCase(),
  ].join("|");
}

function nextGoalRunAt(runAt: string, recurrence: string) {
  const base = new Date(runAt);
  if (Number.isNaN(base.getTime())) return "";
  if (recurrence === "daily") base.setDate(base.getDate() + 1);
  else if (recurrence === "weekly") base.setDate(base.getDate() + 7);
  else return "";
  return base.toISOString();
}

function normalizeStatus(value: unknown) {
  return safeStr(value, 80).toLowerCase().replace(/\s+/g, "_");
}

function mergeScheduledActionResult(job: Record<string, unknown>, next: unknown) {
  const previous = isPlainObject(job.result) ? (job.result as Record<string, unknown>) : {};
  const nextRecord = isPlainObject(next) ? next : { result: next };
  return {
    ...previous,
    ...nextRecord,
  };
}

function isCancelledReservationStatus(status: string) {
  return ["cancelled", "canceled", "annullata", "annullato", "no_show"].includes(status);
}

async function buildServiceReadinessGoalReport(args: {
  db: AnyDb;
  restaurantId: string;
  runAt: string;
  objective: string;
}) {
  const serviceDate = isoDateOnly(args.runAt) || new Date().toISOString().slice(0, 10);

  const reservationsQuery = args.db
    .from("reservations")
    .select("id,name,time,pax,adults,children,table_number,status,notes,special_requests,checked_in_at")
    .eq("restaurant_id", args.restaurantId)
    .eq("date", serviceDate)
    .order("time", { ascending: true })
    .limit(180);

  const tablesQuery = args.db
    .from("table_occupancy")
    .select("id,table_number,status,capacity,current_reservation_id,guests_count")
    .eq("restaurant_id", args.restaurantId)
    .limit(220);

  const serviceOrdersQuery = args.db
    .from("ops_service_orders")
    .select("id,title,status,created_at")
    .eq("restaurant_id", args.restaurantId)
    .eq("service_date", serviceDate)
    .in("status", ["open", "in_progress", "draft"])
    .order("created_at", { ascending: false })
    .limit(20);

  const [reservationsRes, tablesRes, ordersRes] = await Promise.all([
    reservationsQuery,
    tablesQuery,
    serviceOrdersQuery,
  ]);

  if (reservationsRes.error || tablesRes.error || ordersRes.error) {
    return {
      summary: args.objective,
      body: [
        args.objective,
        "",
        "Non sono riuscita a leggere tutto il quadro del servizio. Il controllo resta da recuperare manualmente.",
        reservationsRes.error ? `Prenotazioni: ${reservationsRes.error.message}` : "",
        tablesRes.error ? `Tavoli: ${tablesRes.error.message}` : "",
        ordersRes.error ? `Ordini di servizio: ${ordersRes.error.message}` : "",
      ].filter(Boolean).join("\n"),
      priority: 2,
      details: {
        serviceDate,
        readOk: false,
        reservationError: reservationsRes.error?.message || null,
        tablesError: tablesRes.error?.message || null,
        serviceOrdersError: ordersRes.error?.message || null,
      },
    };
  }

  const reservations = Array.isArray(reservationsRes.data)
    ? (reservationsRes.data as Record<string, unknown>[])
        .filter((row) => !isCancelledReservationStatus(normalizeStatus(row.status)))
    : [];
  const tables = Array.isArray(tablesRes.data)
    ? (tablesRes.data as Record<string, unknown>[])
    : [];
  const orders = Array.isArray(ordersRes.data)
    ? (ordersRes.data as Record<string, unknown>[])
    : [];

  const totalPax = reservations.reduce((sum, row) => {
    const pax = safeInt(row.pax, 0) || safeInt(row.adults, 0) + safeInt(row.children, 0);
    return sum + pax;
  }, 0);
  const unassigned = reservations.filter((row) => row.table_number == null);
  const withNotes = reservations.filter((row) => safeStr(row.notes, 260) || safeStr(row.special_requests, 260));
  const checkedIn = reservations.filter((row) => safeStr(row.checked_in_at, 80));
  const occupiedTables = tables.filter((row) => normalizeStatus(row.status) === "occupied");
  const blockedTables = tables.filter((row) =>
    ["unavailable", "merged", "fuori_uso"].includes(normalizeStatus(row.status)),
  );

  const criticalities: string[] = [];
  if (unassigned.length) criticalities.push(`${unassigned.length} prenotazioni senza tavolo.`);
  if (withNotes.length) criticalities.push(`${withNotes.length} prenotazioni con note da passare allo staff.`);
  if (blockedTables.length) criticalities.push(`${blockedTables.length} tavoli fuori uso o uniti.`);
  if (!orders.length && reservations.length) criticalities.push("Non vedo ordini di servizio aperti per questo giorno.");

  const nextMove = criticalities.length
    ? criticalities[0].replace(/\.$/, "")
    : "quadro stabile: passa al briefing o al controllo sala prima degli arrivi";

  const body = [
    `Controllo servizio ${serviceDate}.`,
    `${reservations.length} prenotazioni, ${totalPax} coperti previsti, ${checkedIn.length} check-in gia registrati.`,
    `${occupiedTables.length} tavoli occupati, ${blockedTables.length} tavoli fuori uso/uniti, ${orders.length} ordini di servizio aperti.`,
    "",
    criticalities.length ? "Criticita:" : "Criticita: nessuna criticita forte dai dati letti.",
    ...criticalities.map((line) => `- ${line}`),
    "",
    `Prossima mossa: ${nextMove}.`,
    "",
    "Questo e un controllo interno Nora/Director: nessun messaggio e stato inviato fuori WePAX.",
  ].join("\n");

  return {
    summary: criticalities.length
      ? `Controllo servizio: ${criticalities[0]}`
      : `Controllo servizio: ${reservations.length} prenotazioni, ${totalPax} coperti, quadro stabile.`,
    body,
    priority: criticalities.length ? 2 : 4,
    details: {
      serviceDate,
      readOk: true,
      reservations: reservations.length,
      totalPax,
      checkedIn: checkedIn.length,
      unassigned: unassigned.length,
      notes: withNotes.length,
      occupiedTables: occupiedTables.length,
      blockedTables: blockedTables.length,
      openServiceOrders: orders.length,
      criticalities,
      nextMove,
    },
  };
}

function isOpenEventInquiryStatus(status: string) {
  return ["new", "contacted", "in_review", "quoted"].includes(status);
}

async function buildEventFollowupGoalReport(args: {
  db: AnyDb;
  restaurantId: string;
  runAt: string;
  objective: string;
}) {
  const now = new Date(args.runAt);
  const cutoff = new Date(
    (Number.isNaN(now.getTime()) ? Date.now() : now.getTime()) - 24 * 60 * 60 * 1000,
  ).toISOString();

  const inquiriesRes = await args.db
    .from("event_inquiries")
    .select("id,full_name,phone,email,adults,children,guests_total,preferred_date,preferred_time,status,message,created_at,updated_at")
    .eq("restaurant_id", args.restaurantId)
    .order("updated_at", { ascending: true })
    .limit(120);

  if (inquiriesRes.error) {
    return {
      summary: args.objective,
      body: [
        args.objective,
        "",
        "Non sono riuscita a leggere le richieste evento. Il controllo resta da recuperare manualmente.",
        `Errore: ${inquiriesRes.error.message}`,
      ].join("\n"),
      priority: 2,
      details: {
        readOk: false,
        error: inquiriesRes.error.message,
      },
    };
  }

  const rows = Array.isArray(inquiriesRes.data)
    ? (inquiriesRes.data as Record<string, unknown>[])
    : [];
  const open = rows.filter((row) => isOpenEventInquiryStatus(normalizeStatus(row.status)));
  const stale = open.filter((row) => {
    const updatedAt = safeStr(row.updated_at || row.created_at, 80);
    return Boolean(updatedAt && updatedAt <= cutoff);
  });
  const newOnes = open.filter((row) => normalizeStatus(row.status) === "new");
  const quoted = open.filter((row) => normalizeStatus(row.status) === "quoted");

  const top = stale.slice(0, 5).map((row) => {
    const name = safeStr(row.full_name, 120) || "Cliente senza nome";
    const guests =
      safeInt(row.guests_total, 0) ||
      safeInt(row.adults, 0) + safeInt(row.children, 0);
    const date = safeStr(row.preferred_date, 40) || "data da definire";
    const status = normalizeStatus(row.status) || "stato non chiaro";
    return `${name}, ${guests || "-"} pax, ${date}, stato ${status}.`;
  });

  const criticalities: string[] = [];
  if (stale.length) criticalities.push(`${stale.length} richieste evento ferme da almeno 24 ore.`);
  if (newOnes.length) criticalities.push(`${newOnes.length} richieste nuove da prendere in mano.`);
  if (quoted.length) criticalities.push(`${quoted.length} preventivi inviati/in quota da seguire.`);

  const nextMove = stale.length
    ? `riparti da ${safeStr(stale[0].full_name, 120) || "una richiesta evento ferma"}`
    : newOnes.length
      ? "prendi in mano le richieste nuove prima di aprire altri preventivi"
      : "quadro eventi stabile: controlla solo eventuali risposte cliente";

  const body = [
    "Controllo eventi e preventivi.",
    `${open.length} richieste aperte, ${stale.length} ferme da almeno 24 ore, ${newOnes.length} nuove, ${quoted.length} preventivi da seguire.`,
    "",
    criticalities.length ? "Criticita:" : "Criticita: nessuna richiesta ferma dai dati letti.",
    ...criticalities.map((line) => `- ${line}`),
    top.length ? "" : "",
    top.length ? "Prime richieste da riguardare:" : "",
    ...top.map((line) => `- ${line}`),
    "",
    `Prossima mossa: ${nextMove}.`,
    "",
    "Questo e un controllo interno Nora/Director: nessun messaggio e stato inviato al cliente.",
  ].filter(Boolean).join("\n");

  return {
    summary: criticalities.length
      ? `Controllo eventi: ${criticalities[0]}`
      : `Controllo eventi: ${open.length} richieste aperte, nessun blocco forte.`,
    body,
    priority: stale.length || newOnes.length ? 2 : 4,
    details: {
      readOk: true,
      open: open.length,
      stale: stale.length,
      new: newOnes.length,
      quoted: quoted.length,
      criticalities,
      nextMove,
    },
  };
}

function getEnvAny(names: string[]) {
  for (const name of names) {
    const value = process.env[name];
    if (value && String(value).trim()) return String(value).trim();
  }
  return "";
}

function htmlEscape(value: unknown) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function normalizeReminderText(value: unknown) {
  return safeStr(value, 1400)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\p{N}\s:.,-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function cleanReminderTask(body: string) {
  return safeStr(body, 900)
    .replace(/^(?:che\s+)?(?:devo|dobbiamo|bisogna|serve)\s+/iu, "")
    .replace(/^(?:di|a)\s+/iu, "")
    .replace(/\s+/g, " ")
    .trim();
}

function extractReminderPerson(body: string) {
  const cleaned = cleanReminderTask(body).toLowerCase();
  const match = cleaned.match(/\b(?:a|al|alla|per|con)\s+([a-zàèéìòù][\p{L}'-]{1,40})(?:\s|$|[.,;:])/iu);
  const raw = match?.[1] ? safeStr(match[1], 80) : "";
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
  const explicitTitle = safeStr((args as Record<string, unknown>).title, 180);
  const task = cleanReminderTask(args.body);
  const person = extractReminderPerson(args.body);
  const lower = normalizeReminderText(`${args.title} ${args.body} ${args.category} ${args.entityLabel || ""}`);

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

  return {
    title: explicitTitle || (args.entityLabel ? `Promemoria ${args.entityLabel}` : "Promemoria operativo"),
    body: task ? `${task.slice(0, 1).toUpperCase()}${task.slice(1)}.` : safeStr(args.body, 900),
  };
}

function readNotifyChannels(value: unknown) {
  if (!isPlainObject(value)) return null;
  const telegram = value.telegram ?? value.tg ?? value.Telegram;
  const whatsapp = value.whatsapp ?? value.wa ?? value.WhatsApp;

  const telegramObject = isPlainObject(telegram) ? telegram : null;
  const telegramEnabled =
    telegramObject
      ? telegramObject.enabled === false || telegramObject.disabled === true
        ? false
        : true
      : typeof telegram === "boolean"
        ? telegram
        : telegram != null
          ? true
          : null;

  const whatsappObject = isPlainObject(whatsapp) ? whatsapp : null;
  const whatsappEnabled =
    whatsappObject
      ? whatsappObject.enabled === false || whatsappObject.disabled === true
        ? false
        : true
      : typeof whatsapp === "boolean"
        ? whatsapp
        : whatsapp != null
          ? true
          : null;

  return {
    telegram: telegramEnabled,
    telegramChatId: telegramObject
      ? safeStr(
          telegramObject.chat_id ||
            telegramObject.chatId ||
            telegramObject.telegram_chat_id ||
            telegramObject.telegramChatId,
          120,
        )
      : typeof telegram === "string" || typeof telegram === "number"
        ? safeStr(telegram, 120)
        : "",
    whatsapp: whatsappEnabled,
  };
}

function priorityForReminderCard(value: unknown) {
  const raw = Number(value);
  if (!Number.isFinite(raw)) return 55;
  if (raw <= 5) return Math.max(40, Math.min(90, Math.round(raw * 14)));
  return Math.max(0, Math.min(100, Math.round(raw)));
}

function categoryForDirectorCard(category: string) {
  if (category === "events" || category === "event_quote_followup" || category === "event_followup") {
    return "events";
  }
  if (category === "reorders" || category === "reorder_followup") return "reorders";
  if (category === "staff" || category === "staff_followup") return "staff";
  if (category === "haccp" || category === "haccp_followup") return "haccp";
  if (category === "communications" || category === "notification_followup") return "communications";
  return "ops";
}

function hrefForReminderCard(category: string) {
  if (category === "events" || category === "event_quote_followup" || category === "event_followup") {
    return "/admin/events";
  }
  if (category === "reorders" || category === "reorder_followup") return "/admin/reorders";
  if (category === "staff" || category === "staff_followup") return "/admin/staff";
  if (category === "haccp" || category === "haccp_followup") return "/admin/haccp";
  return "/admin/director";
}

async function fetchTenantTelegramTarget(args: {
  db: AnyDb;
  restaurantId: string;
}) {
  let configChatId = "";
  let configChatSource = "";
  let telegramExplicitlyDisabled = false;

  const config = await args.db
    .from("restaurant_ai_config")
    .select("*")
    .eq("restaurant_id", args.restaurantId)
    .maybeSingle();

  if (!config.error && config.data) {
    const row = config.data as Record<string, unknown>;
    const channels = readNotifyChannels(row.notify_channels);
    telegramExplicitlyDisabled = channels?.telegram === false;
    configChatId =
      safeStr(row.telegram_chat_id, 120) ||
      safeStr(row.telegramChatId, 120) ||
      safeStr(row.director_telegram_chat_id, 120) ||
      safeStr(row.directorTelegramChatId, 120) ||
      safeStr(channels?.telegramChatId, 120);
    configChatSource = channels?.telegramChatId
      ? "restaurant_ai_config.notify_channels.telegram.chat_id"
      : configChatId
        ? "restaurant_ai_config.telegram_chat_id"
        : "";
  }

  if (telegramExplicitlyDisabled) {
    return {
      ok: false,
      chatId: "",
      reason: "telegram_disabled_for_restaurant",
    };
  }

  if (configChatId) {
    return {
      ok: true,
      chatId: configChatId,
      reason: configChatSource || "restaurant_ai_config.telegram_chat_id",
    };
  }

  const members = await args.db
    .from("restaurant_members")
    .select("id,role,telegram_chat_id,created_at")
    .eq("restaurant_id", args.restaurantId)
    .in("role", ["owner", "admin", "manager", "director"])
    .order("created_at", { ascending: true })
    .limit(20);

  if (members.error) {
    return {
      ok: false,
      chatId: "",
      reason: `telegram_member_lookup_failed:${members.error.message}`,
    };
  }

  const rows = Array.isArray(members.data) ? members.data : [];
  const row = rows.find((item: Record<string, unknown>) => safeStr(item.telegram_chat_id, 120));
  const chatId = safeStr(row?.telegram_chat_id, 120);

  if (chatId) {
    return {
      ok: true,
      chatId,
      reason: "restaurant_members.telegram_chat_id",
    };
  }

  return {
    ok: false,
    chatId: "",
    reason: "missing_tenant_telegram_chat_id",
  };
}

async function upsertReminderDirectorCard(args: {
  db: AnyDb;
  job: Record<string, unknown>;
  restaurantId: string;
  title: string;
  body: string;
  category: string;
  runAt: string;
  dedupKey: string;
  sourceEntityType: string;
  sourceEntityId: string;
  memoryItemId: string;
  notificationId: string;
  priority: unknown;
}) {
  const scheduledActionId = safeStr(args.job.id, 120);
  const dedupKey = `card:scheduled-reminder:${scheduledActionId || args.dedupKey}`;
  const relatedDate = isoDateOnly(args.runAt);
  const category = categoryForDirectorCard(args.category);

  const card = await args.db
    .from("ops_director_cards")
    .upsert(
      {
        restaurant_id: args.restaurantId,
        dedup_key: dedupKey,
        status: "open",
        priority: priorityForReminderCard(args.priority),
        category,
        related_date: relatedDate,
        title: args.title,
        summary: args.body,
        reason: "Promemoria arrivato alla scadenza.",
        evidence_json: [
          {
            kind: "scheduled_action",
            source: "ops_scheduled_actions",
            query_ref: "scheduled_reminder_due",
            window: { run_at: args.runAt, date: relatedDate },
            value: {
              scheduled_action_id: scheduledActionId || null,
              memory_item_id: args.memoryItemId || null,
              notification_id: args.notificationId || null,
              action_type: "reminder.create.v1",
              category: args.category,
              source_entity_type: args.sourceEntityType || null,
              source_entity_id: args.sourceEntityId || null,
            },
          },
        ],
        cta_json: {
          type: "open_view",
          label: "Apri controllo",
          href: hrefForReminderCard(args.category),
        },
        tags: ["nora", "promemoria"],
        payload_json: {
          source: "ops_scheduled_actions",
          scheduled_action_id: scheduledActionId || null,
          memory_item_id: args.memoryItemId || null,
          notification_id: args.notificationId || null,
          action_type: "reminder.create.v1",
          category: args.category,
        },
      },
      { onConflict: "restaurant_id,dedup_key" },
    )
    .select("id")
    .maybeSingle();

  if (card.error) {
    throw new Error(card.error.message || "director_card_insert_failed");
  }

  return safeStr(card.data?.id, 120) || null;
}

async function sendTelegramReminder(args: {
  chatId: string;
  title: string;
  body: string;
  runAt: string;
}) {
  const botToken = getEnvAny(["TELEGRAM_BOT_TOKEN", "BOTFATHER_TOKEN"]);
  if (!botToken) {
    return {
      ok: false,
      error: "missing_telegram_bot_token",
      providerResponse: null,
    };
  }

  const text = [
    "<b>Promemoria WePAX</b>",
    "",
    `<b>${htmlEscape(args.title)}</b>`,
    htmlEscape(args.body),
    "",
    `<i>Scadenza: ${htmlEscape(args.runAt)}</i>`,
  ].join("\n");

  try {
    const response = await fetch(
      `https://api.telegram.org/bot${encodeURIComponent(botToken)}/sendMessage`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          chat_id: args.chatId,
          text,
          parse_mode: "HTML",
          disable_web_page_preview: true,
        }),
      },
    );

    const raw = await response.text().catch(() => "");
    let parsed: unknown = null;
    try {
      parsed = raw ? JSON.parse(raw) : null;
    } catch {
      parsed = raw;
    }

    if (!response.ok) {
      return {
        ok: false,
        error: `telegram_http_${response.status}`,
        providerResponse: parsed,
      };
    }

    return {
      ok: true,
      error: null,
      providerResponse: parsed,
    };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : String(error),
      providerResponse: null,
    };
  }
}

export async function enqueueScheduledAction(args: {
  db: AnyDb | null;
  action: ScheduledActionInsert;
}) {
  if (!args.db) throw new Error("missing_db");

  const restaurantId = safeStr(args.action.restaurantId, 120);
  const actionType = safeStr(args.action.actionType, 120);
  const runAt = safeStr(args.action.runAt, 80);
  const payload = isPlainObject(args.action.payload) ? args.action.payload : {};

  if (!restaurantId || !actionType || !runAt) {
    throw new Error("invalid_scheduled_action");
  }

  const row = {
    restaurant_id: restaurantId,
    action_type: actionType,
    status: "queued",
    run_at: runAt,
    payload,
    source_module: safeStr(args.action.sourceModule, 80) || "nora",
    source_entity_type: safeStr(args.action.sourceEntityType, 80) || null,
    source_entity_id: safeStr(args.action.sourceEntityId, 120) || null,
    idempotency_key: safeStr(args.action.idempotencyKey, 220) || null,
    created_by: safeStr(args.action.createdBy, 120) || null,
    max_attempts: Math.max(1, Math.min(10, Number(args.action.maxAttempts || 3))),
  };

  const { data, error } = await args.db
    .from("ops_scheduled_actions")
    .insert(row)
    .select("id,run_at,status")
    .single();

  if (!error) return data as Record<string, unknown>;

  if (String(error.code || "") === "23505" && row.idempotency_key) {
    const existing = await args.db
      .from("ops_scheduled_actions")
      .select("id,run_at,status")
      .eq("restaurant_id", restaurantId)
      .eq("idempotency_key", row.idempotency_key)
      .maybeSingle();

    if (!existing.error && existing.data) return existing.data as Record<string, unknown>;
  }

  throw error;
}

async function runMenuRestoreItemFields(args: {
  db: AnyDb;
  job: Record<string, unknown>;
  dryRun: boolean;
}) {
  const restaurantId = safeStr(args.job.restaurant_id, 120);
  const payload = isPlainObject(args.job.payload) ? args.job.payload : {};
  const itemId = safeStr(payload.itemId, 120);
  const restore = normalizeRestoreFields(payload.restore);

  if (!restaurantId || !itemId || !restore) {
    throw new Error("invalid_menu_restore_payload");
  }

  const { data: before, error: beforeError } = await args.db
    .from("restaurant_menu_items")
    .select(MENU_ITEM_SELECT)
    .eq("restaurant_id", restaurantId)
    .eq("id", itemId)
    .maybeSingle();

  if (beforeError || !before) {
    throw new Error(beforeError?.message || "menu_item_not_found");
  }

  if (args.dryRun) {
    return {
      dryRun: true,
      itemId,
      restore,
      before,
    };
  }

  const { data: updated, error: updateError } = await args.db
    .from("restaurant_menu_items")
    .update(restore)
    .eq("restaurant_id", restaurantId)
    .eq("id", itemId)
    .select(MENU_ITEM_SELECT)
    .maybeSingle();

  if (updateError || !updated) {
    throw new Error(updateError?.message || "menu_item_restore_failed");
  }

  const auditRows = Object.entries(restore).map(([field, after]) => ({
    restaurant_id: restaurantId,
    item_id: itemId,
    action: auditActionForField(field),
    field_name: field,
    before_value: jsonCopy((before as Record<string, unknown>)[field]),
    after_value: jsonCopy(after),
    reason: safeStr(payload.reason, 240) || "Ripristino programmato da Nora",
    source: "system",
    created_by: null,
    meta: {
      scheduled_action_id: safeStr(args.job.id, 120),
      action_type: "menu.restore_item_fields.v1",
      source: "ops_scheduled_actions",
    },
  }));

  if (auditRows.length) {
    await args.db.from("restaurant_menu_item_audit_logs").insert(auditRows);
  }

  return {
    itemId,
    restoredFields: Object.keys(restore),
    updated,
  };
}

async function runReminderCreate(args: {
  db: AnyDb;
  job: Record<string, unknown>;
  dryRun: boolean;
}) {
  const restaurantId = safeStr(args.job.restaurant_id, 120);
  const payload = isPlainObject(args.job.payload) ? args.job.payload : {};
  const title = safeStr(payload.title, 180) || "Promemoria Nora";
  const body = safeStr(payload.body, 1200) || safeStr(payload.text, 1200);
  const sourceEntityType = safeStr(args.job.source_entity_type || payload.sourceEntityType, 80);
  const sourceEntityId = safeStr(args.job.source_entity_id || payload.sourceEntityId, 120);
  const category = safeStr(payload.category, 80) || "operations";
  const runAt = safeStr(args.job.run_at, 80) || new Date().toISOString();
  const dedupKey = safeStr(payload.dedupKey, 260) || buildReminderDedupKey({
    restaurantId,
    runAt,
    title,
    body,
  });

  if (!restaurantId || !body) {
    throw new Error("invalid_reminder_payload");
  }

  const display = buildReminderDisplay({
    title: safeStr(payload.displayTitle, 180) || title,
    body: safeStr(payload.displayBody, 900) || body,
    category,
    entityLabel: safeStr(payload.entityLabel, 160) || null,
  });
  const visibleTitle = safeStr(payload.displayTitle, 180) || display.title || title;
  const visibleBody = safeStr(payload.displayBody, 900) || display.body || body;

  if (args.dryRun) {
    return {
      dryRun: true,
      title: visibleTitle,
      body: visibleBody,
      dedupKey,
      channel: "in_app",
    };
  }

  const memoryJob = await args.db
    .from("ops_memory_jobs")
    .insert({
      restaurant_id: restaurantId,
      source_type: "ops.scheduled_reminder",
      source_ref: safeStr(args.job.id, 120) || dedupKey,
      status: "queued",
    })
    .select("id")
    .single();

  if (memoryJob.error || !memoryJob.data?.id) {
    throw new Error(memoryJob.error?.message || "memory_job_enqueue_failed");
  }

  const memoryInsert = await args.db
    .from("ops_memory_items")
    .insert({
      restaurant_id: restaurantId,
      source_job_id: memoryJob.data.id,
      kind: "nora_operational_reminder",
      category,
      source: "nora",
      visibility: "ops",
      scope: "restaurant",
      service_date: isoDateOnly(runAt),
      event_time: runAt,
      title: visibleTitle,
      summary: visibleBody,
      details: body,
      entity_type: sourceEntityType || null,
      entity_id: sourceEntityId || null,
      entity_label: safeStr(payload.entityLabel, 160) || null,
      confidence: 0.9,
      importance: Number(payload.importance || 3),
      redaction_level: 0,
      dedup_key: dedupKey,
      evidence: {
        source: "ops_scheduled_actions",
        scheduled_action_id: safeStr(args.job.id, 120),
        action_type: "reminder.create.v1",
        channel: "in_app",
        category,
      },
    })
    .select("id")
    .single();

  if (memoryInsert.error || !memoryInsert.data?.id) {
    throw new Error(memoryInsert.error?.message || "memory_item_insert_failed");
  }

  const notificationInsert = await args.db
    .from("ops_director_notifications")
    .insert({
      restaurant_id: restaurantId,
      channel: "in_app",
      status: "queued",
      priority: Number(payload.priority || 3),
      title: visibleTitle,
      body: visibleBody,
      message: visibleBody,
      dedup_key: dedupKey,
      payload: {
        source: "ops_scheduled_actions",
        scheduled_action_id: safeStr(args.job.id, 120),
        memory_item_id: memoryInsert.data.id,
        action_type: "reminder.create.v1",
        category,
      },
    })
    .select("id")
    .single();

  if (notificationInsert.error) {
    throw new Error(notificationInsert.error.message || "director_notification_insert_failed");
  }

  const cardId = await upsertReminderDirectorCard({
    db: args.db,
    job: args.job,
    restaurantId,
    title: visibleTitle,
    body: visibleBody,
    category,
    runAt,
    dedupKey,
    sourceEntityType,
    sourceEntityId,
    memoryItemId: safeStr(memoryInsert.data.id, 120),
    notificationId: safeStr(notificationInsert.data?.id, 120),
    priority: payload.priority,
  });

  const telegramTarget = await fetchTenantTelegramTarget({
    db: args.db,
    restaurantId,
  });
  let telegramResult: Record<string, unknown> = {
    attempted: false,
    sent: false,
    reason: telegramTarget.reason,
  };

  if (telegramTarget.ok && telegramTarget.chatId) {
    const sent = await sendTelegramReminder({
      chatId: telegramTarget.chatId,
      title: visibleTitle,
      body: visibleBody,
      runAt,
    });

    const telegramNotification = await args.db
      .from("ops_director_notifications")
      .insert({
        restaurant_id: restaurantId,
        channel: "telegram",
        status: sent.ok ? "sent" : "failed",
        priority: Number(payload.priority || 3),
        title: visibleTitle,
        body: visibleBody,
        message: visibleBody,
        card_id: cardId,
        sent_at: sent.ok ? new Date().toISOString() : null,
        error: sent.ok ? null : safeStr(sent.error, 500),
        error_message: sent.ok ? null : safeStr(sent.error, 500),
        dedup_key: `${dedupKey}|telegram`,
        provider_response: isPlainObject(sent.providerResponse)
          ? sent.providerResponse
          : sent.providerResponse == null
          ? null
          : { raw: sent.providerResponse },
        payload: {
          source: "ops_scheduled_actions",
          scheduled_action_id: safeStr(args.job.id, 120),
          memory_item_id: memoryInsert.data.id,
          action_type: "reminder.create.v1",
          category,
          telegram_target_source: telegramTarget.reason,
        },
      })
      .select("id")
      .single();

    telegramResult = {
      attempted: true,
      sent: sent.ok,
      reason: telegramTarget.reason,
      notificationId: safeStr(telegramNotification.data?.id, 120) || null,
      error: sent.ok ? null : safeStr(sent.error, 500),
    };
  } else {
    await args.db.from("ops_director_notifications").insert({
      restaurant_id: restaurantId,
      channel: "telegram",
      status: "skipped",
      priority: Number(payload.priority || 3),
      title,
      body: visibleBody,
      message: visibleBody,
      card_id: cardId,
      error: telegramTarget.reason,
      error_message: telegramTarget.reason,
      dedup_key: `${dedupKey}|telegram`,
      payload: {
        source: "ops_scheduled_actions",
        scheduled_action_id: safeStr(args.job.id, 120),
        memory_item_id: memoryInsert.data.id,
        action_type: "reminder.create.v1",
        category,
        telegram_target_source: telegramTarget.reason,
      },
    });
  }

  return {
    reminderMemoryItemId: memoryInsert.data.id,
    notificationId: safeStr(notificationInsert.data?.id, 120) || null,
    directorCardId: cardId,
    channel: "in_app",
    telegram: telegramResult,
  };
}

async function runNoraGoalCheck(args: {
  db: AnyDb;
  job: Record<string, unknown>;
  dryRun: boolean;
}) {
  const restaurantId = safeStr(args.job.restaurant_id, 120);
  const payload = isPlainObject(args.job.payload) ? args.job.payload : {};
  const title = safeStr(payload.title, 180) || "Controllo Nora";
  const objective = safeStr(payload.objective || payload.body, 1200);
  const category = safeStr(payload.category, 80) || "operations";
  const triggerKind = safeStr(payload.triggerKind, 120) || "operational_check";
  const recurrence = safeStr(payload.recurrence, 40) || "once";
  const runAt = safeStr(args.job.run_at, 80) || new Date().toISOString();
  const occurrenceCount = Math.max(0, safeNumber(payload.occurrenceCount, 0));
  const maxOccurrences = Math.max(1, Math.min(400, safeNumber(payload.maxOccurrences, 180)));
  const dedupKey = safeStr(payload.dedupKey, 260) || buildGoalDedupKey({
    restaurantId,
    runAt,
    title,
    objective,
  });

  if (!restaurantId || !objective) {
    throw new Error("invalid_nora_goal_payload");
  }

  const nextRunAt =
    recurrence === "daily" || recurrence === "weekly"
      ? nextGoalRunAt(runAt, recurrence)
      : "";
  const shouldReschedule =
    Boolean(nextRunAt) && occurrenceCount + 1 < maxOccurrences;

  const report =
    triggerKind === "service_readiness_check"
      ? await buildServiceReadinessGoalReport({
          db: args.db,
          restaurantId,
          runAt,
          objective,
        })
      : triggerKind === "event_followup_check"
        ? await buildEventFollowupGoalReport({
            db: args.db,
            restaurantId,
            runAt,
            objective,
          })
      : {
          summary: objective,
          body: [
            objective,
            "",
            "Nora ha eseguito il controllo programmato in modo interno.",
            "Se serve un'azione verso clienti, staff, prezzi, allergeni, pubblicazione o cancellazioni, serve conferma del ristoratore.",
          ].join("\n").trim(),
          priority: safeNumber(payload.priority, 3),
          details: {
            readOk: true,
            triggerKind,
          },
        };

  if (args.dryRun) {
    return {
      dryRun: true,
      title,
      objective,
      category,
      triggerKind,
      recurrence,
      report: report.details,
      nextRunAt: shouldReschedule ? nextRunAt : null,
    };
  }

  const memoryJob = await args.db
    .from("ops_memory_jobs")
    .insert({
      restaurant_id: restaurantId,
      source_type: "ops.nora_agentic_goal",
      source_ref: safeStr(args.job.id, 120) || dedupKey,
      status: "queued",
    })
    .select("id")
    .single();

  if (memoryJob.error || !memoryJob.data?.id) {
    throw new Error(memoryJob.error?.message || "nora_goal_memory_job_failed");
  }

  const memoryInsert = await args.db
    .from("ops_memory_items")
    .insert({
      restaurant_id: restaurantId,
      source_job_id: memoryJob.data.id,
      kind: "nora_operational_reminder",
      category,
      source: "nora",
      visibility: "ops",
      scope: "restaurant",
      service_date: isoDateOnly(runAt),
      event_time: runAt,
      title,
      summary: report.summary,
      details: report.body,
      entity_type: "nora_agentic_goal",
      entity_id: safeStr(args.job.id, 120) || null,
      entity_label: title,
      confidence: 0.9,
      importance: safeNumber(payload.importance, report.priority),
      redaction_level: 0,
      dedup_key: dedupKey,
      evidence: {
        source: "ops_scheduled_actions",
        scheduled_action_id: safeStr(args.job.id, 120),
        action_type: "nora.goal.check.v1",
        category,
        trigger_kind: triggerKind,
        recurrence,
        occurrence_count: occurrenceCount + 1,
        status: "requires_owner_review",
        report: report.details,
      },
    })
    .select("id")
    .single();

  if (memoryInsert.error || !memoryInsert.data?.id) {
    throw new Error(memoryInsert.error?.message || "nora_goal_memory_insert_failed");
  }

  const notificationInsert = await args.db
    .from("ops_director_notifications")
    .insert({
      restaurant_id: restaurantId,
      channel: "in_app",
      status: "queued",
      priority: safeNumber(payload.priority, report.priority),
      title,
      body: report.body,
      message: report.body,
      dedup_key: `${dedupKey}|notification`,
      payload: {
        source: "ops_scheduled_actions",
        scheduled_action_id: safeStr(args.job.id, 120),
        memory_item_id: memoryInsert.data.id,
        action_type: "nora.goal.check.v1",
        category,
        trigger_kind: triggerKind,
        recurrence,
        report: report.details,
        requires_owner_review: true,
      },
    })
    .select("id")
    .single();

  if (notificationInsert.error) {
    throw new Error(notificationInsert.error.message || "nora_goal_notification_failed");
  }

  let nextScheduledActionId: string | null = null;
  if (shouldReschedule) {
    const nextPayload = {
      ...payload,
      occurrenceCount: occurrenceCount + 1,
      previousScheduledActionId: safeStr(args.job.id, 120),
    };
    const nextIdempotency = [
      "nora_goal_v1",
      restaurantId,
      recurrence,
      triggerKind,
      nextRunAt.slice(0, 16),
      objective.toLowerCase(),
    ].join("|");

    const next = await args.db
      .from("ops_scheduled_actions")
      .insert({
        restaurant_id: restaurantId,
        action_type: "nora.goal.check.v1",
        status: "queued",
        run_at: nextRunAt,
        payload: nextPayload,
        source_module: "nora",
        source_entity_type: "nora_agentic_goal",
        source_entity_id: safeStr(args.job.id, 120) || null,
        idempotency_key: nextIdempotency,
        max_attempts: 3,
      })
      .select("id")
      .single();

    if (!next.error && next.data?.id) {
      nextScheduledActionId = safeStr(next.data.id, 120);
    }
  }

  return {
    goalMemoryItemId: memoryInsert.data.id,
    notificationId: safeStr(notificationInsert.data?.id, 120) || null,
    recurrence,
    nextRunAt: shouldReschedule ? nextRunAt : null,
    nextScheduledActionId,
    requiresOwnerReview: true,
  };
}

async function runOneScheduledAction(args: {
  db: AnyDb;
  job: Record<string, unknown>;
  dryRun: boolean;
}) {
  const actionType = safeStr(args.job.action_type, 120);
  if (actionType === "menu.restore_item_fields.v1") {
    return runMenuRestoreItemFields(args);
  }

  if (actionType === "reminder.create.v1") {
    return runReminderCreate(args);
  }

  if (actionType === "nora.goal.check.v1") {
    return runNoraGoalCheck(args);
  }

  throw new Error(`unsupported_action_type:${actionType || "unknown"}`);
}

export async function runScheduledActionById(args: RunScheduledActionByIdArgs) {
  const id = safeStr(args.id, 120);
  const workerId = safeStr(args.workerId, 80) || "scheduled-actions-run-one";
  if (!id) throw new Error("missing_scheduled_action_id");

  const { data: row, error } = await args.db
    .from("ops_scheduled_actions")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error) throw error;
  if (!row) {
    return { ok: false, id, skipped: true, reason: "not_found" };
  }

  const job = row as Record<string, unknown>;
  const status = normalizeStatus(job.status);
  if (status === "done" || status === "cancelled") {
    return { ok: true, id, skipped: true, status };
  }

  if (!["queued", "failed", "running"].includes(status)) {
    return { ok: false, id, skipped: true, status, reason: "unsupported_status" };
  }

  if (args.dryRun) {
    const result = await runOneScheduledAction({
      db: args.db,
      job,
      dryRun: true,
    });
    return { ok: true, id, dryRun: true, result };
  }

  const attempts = Number(job.attempts || 0);
  const maxAttempts = Math.max(1, Number(job.max_attempts || 3));

  const locked = await args.db
    .from("ops_scheduled_actions")
    .update({
      status: "running",
      locked_at: new Date().toISOString(),
      locked_by: workerId,
      attempts: attempts + 1,
      error_message: null,
    })
    .eq("id", id)
    .in("status", ["queued", "failed", "running"])
    .select("*")
    .maybeSingle();

  if (locked.error || !locked.data) {
    return { ok: false, id, skipped: true, reason: "lock_failed" };
  }

  try {
    const result = await runOneScheduledAction({
      db: args.db,
      job: locked.data as Record<string, unknown>,
      dryRun: false,
    });

    await args.db
      .from("ops_scheduled_actions")
      .update({
        status: "done",
        locked_at: null,
        locked_by: null,
        result: mergeScheduledActionResult(locked.data as Record<string, unknown>, result),
        error_message: null,
      })
      .eq("id", id);

    return { ok: true, id, result };
  } catch (error) {
    const nextStatus = attempts + 1 >= maxAttempts ? "failed" : "queued";
    const message = error instanceof Error ? error.message : String(error);

    await args.db
      .from("ops_scheduled_actions")
      .update({
        status: nextStatus,
        locked_at: null,
        locked_by: null,
        error_message: message,
        result: mergeScheduledActionResult(locked.data as Record<string, unknown>, {
          failed_at: new Date().toISOString(),
          error: message,
        }),
      })
      .eq("id", id);

    return { ok: false, id, error: message, nextStatus };
  }
}

export async function runDueScheduledActions(args: RunDueScheduledActionsArgs) {
  const limit = clampLimit(args.limit);
  const workerId = safeStr(args.workerId, 80) || "scheduled-actions-runner";
  const now = new Date().toISOString();

  const { data, error } = await args.db
    .from("ops_scheduled_actions")
    .select("*")
    .in("status", ["queued", "failed"])
    .lte("run_at", now)
    .lt("attempts", 10)
    .order("run_at", { ascending: true })
    .limit(limit);

  if (error) throw error;

  const jobs = Array.isArray(data) ? (data as Record<string, unknown>[]) : [];
  const results: Array<Record<string, unknown>> = [];

  for (const job of jobs) {
    const id = safeStr(job.id, 120);
    if (!id) continue;

    if (args.dryRun) {
      try {
        const result = await runOneScheduledAction({
          db: args.db,
          job,
          dryRun: true,
        });
        results.push({ id, ok: true, dryRun: true, result });
      } catch (error) {
        results.push({
          id,
          ok: false,
          dryRun: true,
          error: error instanceof Error ? error.message : String(error),
        });
      }
      continue;
    }

    const attempts = Number(job.attempts || 0);
    const maxAttempts = Math.max(1, Number(job.max_attempts || 3));

    const locked = await args.db
      .from("ops_scheduled_actions")
      .update({
        status: "running",
        locked_at: new Date().toISOString(),
        locked_by: workerId,
        attempts: attempts + 1,
        error_message: null,
      })
      .eq("id", id)
      .in("status", ["queued", "failed"])
      .select("*")
      .maybeSingle();

    if (locked.error || !locked.data) {
      results.push({ id, ok: false, skipped: true, reason: "lock_failed" });
      continue;
    }

    try {
      const result = await runOneScheduledAction({
        db: args.db,
        job: locked.data as Record<string, unknown>,
        dryRun: false,
      });

      await args.db
        .from("ops_scheduled_actions")
        .update({
          status: "done",
          locked_at: null,
          locked_by: null,
          result: mergeScheduledActionResult(locked.data as Record<string, unknown>, result),
          error_message: null,
        })
        .eq("id", id);

      results.push({ id, ok: true, dryRun: !!args.dryRun, result });
    } catch (error) {
      const nextStatus = attempts + 1 >= maxAttempts ? "failed" : "queued";
      const message = error instanceof Error ? error.message : String(error);

      await args.db
        .from("ops_scheduled_actions")
        .update({
          status: nextStatus,
          locked_at: null,
          locked_by: null,
          error_message: message,
          result: mergeScheduledActionResult(locked.data as Record<string, unknown>, {
            failed_at: new Date().toISOString(),
            error: message,
          }),
        })
        .eq("id", id);

      results.push({ id, ok: false, error: message, nextStatus });
    }
  }

  return {
    ok: true,
    due: jobs.length,
    processed: results.length,
    results,
  };
}
