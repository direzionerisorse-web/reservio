import { isAffirmativeUserMessage } from "./reservations/shared";

type ServiceOrderPrepareAction = {
  requestId: string;
  serviceDate: string;
  title: string;
  message: string;
  departments: Array<{ key: string; label: string }>;
  criticalities: string[];
  sourceMessage: string;
};

type ServiceOrderPrepareReply = {
  answer: string;
  action?: { type: "none" } | { type: "navigate"; target: string };
  flowData: Record<string, unknown>;
  meta: Record<string, unknown>;
};

const DEPARTMENT_ALIASES: Array<{ key: string; label: string; aliases: string[] }> = [
  { key: "sala", label: "Sala", aliases: ["sala", "camerieri", "ranghi", "maitre", "maître"] },
  { key: "cucina", label: "Cucina", aliases: ["cucina", "chef", "cuochi", "brigata"] },
  { key: "bar", label: "Bar", aliases: ["bar", "banco", "barman", "barlady"] },
  { key: "accoglienza", label: "Accoglienza", aliases: ["accoglienza", "reception", "ingresso", "hostess"] },
  { key: "pass", label: "Pass", aliases: ["pass", "uscita piatti", "impiattamento"] },
  { key: "pizzeria", label: "Pizzeria", aliases: ["pizzeria", "pizze", "pizzaiolo"] },
  { key: "lavaggio", label: "Lavaggio", aliases: ["lavaggio", "lavapiatti", "plonge"] },
];

function compactText(value: unknown, max = 1200) {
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
    .replace(/[^\p{L}\p{N}\s:/.,-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function getLocalISODate(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const tzOffsetMs = d.getTimezoneOffset() * 60_000;
  const local = new Date(d.getTime() - tzOffsetMs);
  return local.toISOString().slice(0, 10);
}

function dateLabel(isoDate: string) {
  const [year, month, day] = isoDate.split("-").map(Number);
  if (!year || !month || !day) return isoDate;

  return new Intl.DateTimeFormat("it-IT", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(new Date(year, month - 1, day, 12));
}

function detectServiceDate(message: string) {
  const text = normalizeText(message);
  const isoMatch = text.match(/\b(20\d{2}-\d{2}-\d{2})\b/u);
  if (isoMatch) return isoMatch[1];

  if (/\bdopodomani\b/u.test(text)) return getLocalISODate(2);
  if (/\bdomani\b/u.test(text)) return getLocalISODate(1);

  return getLocalISODate(0);
}

function detectDepartments(message: string) {
  const text = normalizeText(message);
  const departments: Array<{ key: string; label: string }> = [];

  for (const dept of DEPARTMENT_ALIASES) {
    if (dept.aliases.some((alias) => text.includes(normalizeText(alias)))) {
      departments.push({ key: dept.key, label: dept.label });
    }
  }

  if (departments.length) return departments;

  return [{ key: "generale", label: "Generale" }];
}

function extractNotes(message: string) {
  let notes = compactText(message, 4000);
  notes = notes
    .replace(/\b(nora[, ]*)?(prepara|fammi|crea|scrivi|genera|imposta|organizza|trasforma)\b/giu, " ")
    .replace(/\b(un|una|l'?|lo|il)?\s*ordine di servizio\b/giu, " ")
    .replace(/\b(consegna|consegne) operativ[ae]\b/giu, " ")
    .replace(/\b(per|di)\s+(la\s+)?(sala|cucina|bar|banco|accoglienza|pass|lavaggio|pizzeria|staff|reparti)\b/giu, " ")
    .replace(/\b(oggi|domani|dopodomani|stasera|questa sera|per il servizio)\b/giu, " ")
    .replace(/\s+/g, " ")
    .trim();

  return notes;
}

function shouldHandleServiceOrderWrite(message: string) {
  const text = normalizeText(message);
  if (!text) return false;

  const wantsServiceOrder =
    text.includes("ordine di servizio") ||
    text.includes("ordini di servizio") ||
    text.includes("consegna operativa") ||
    text.includes("consegne operative");

  const wantsAction = [
    "prepara",
    "fammi",
    "crea",
    "scrivi",
    "genera",
    "imposta",
    "organizza",
    "trasforma",
  ].some((signal) => text.includes(signal));

  return wantsServiceOrder && wantsAction;
}

function detectCriticalities(notes: string, departments: Array<{ key: string; label: string }>) {
  const text = normalizeText(notes);
  const out: string[] = [];

  if (departments.some((dept) => dept.key === "generale")) {
    out.push("Reparto non specificato: salvo come consegna generale.");
  }

  if (text.length < 12) {
    out.push("Le note sono molto brevi: meglio aggiungere cosa deve fare lo staff.");
  }

  if (/(allerg|celiach|glutine|intolleranz)/u.test(text)) {
    out.push("Controllare allergie e intolleranze prima di consegnare allo staff.");
  }

  if (/(urgente|subito|ritardo|pieno|sold out|finito|terminato|manca)/u.test(text)) {
    out.push("Richiesta sensibile per il servizio: meglio assegnare un responsabile.");
  }

  if (/(vip|reclamo|lament|anniversario|compleanno|torta|bambin|disabil)/u.test(text)) {
    out.push("Cliente o occasione delicata: conviene evidenziarla nel briefing.");
  }

  return out.slice(0, 4);
}

function buildServiceOrderMessage(action: ServiceOrderPrepareAction) {
  const deptLines = action.departments
    .map((dept) => [`• ${dept.label}`, action.sourceMessage].join("\n"))
    .join("\n\n");

  const criticalityLines = action.criticalities.length
    ? ["CRITICITA DA CONTROLLARE", ...action.criticalities.map((item) => `- ${item}`), ""].join("\n")
    : "";

  return [
    `ORDINE DI SERVIZIO · ${action.serviceDate}`,
    dateLabel(action.serviceDate),
    "",
    "ISTRUZIONI PER REPARTI",
    "",
    deptLines,
    "",
    criticalityLines,
    "NOTE INTERNE",
    "Creato da Nora dopo conferma del ristoratore.",
  ]
    .filter((line) => line !== null && line !== undefined)
    .join("\n")
    .trim();
}

function buildPreparedAction(message: string): ServiceOrderPrepareAction {
  const serviceDate = detectServiceDate(message);
  const departments = detectDepartments(message);
  const sourceMessage = extractNotes(message);
  const criticalities = detectCriticalities(sourceMessage, departments);
  const titleDepartments = departments.map((dept) => dept.label).join(", ");
  const title = titleDepartments
    ? `Ordine di servizio · ${titleDepartments}`
    : "Ordine di servizio · Nora";
  const requestId = `nora-service-order:${serviceDate}:${Date.now()}`;

  const action: ServiceOrderPrepareAction = {
    requestId,
    serviceDate,
    title,
    message: "",
    departments,
    criticalities,
    sourceMessage,
  };
  action.message = buildServiceOrderMessage(action);
  return action;
}

function readPendingAction(activeFlowData?: Record<string, unknown> | null) {
  const pending = activeFlowData?.serviceOrderPreparedAction;
  if (!pending || typeof pending !== "object") return null;
  const record = pending as Record<string, unknown>;
  const requestId = compactText(record.requestId, 160);
  const serviceDate = compactText(record.serviceDate, 20);
  const title = compactText(record.title, 180);
  const message = String(record.message || "").trim();
  const sourceMessage = compactText(record.sourceMessage, 4000);
  const departments = Array.isArray(record.departments)
    ? record.departments
        .map((dept) =>
          dept && typeof dept === "object"
            ? {
                key: compactText((dept as Record<string, unknown>).key, 60),
                label: compactText((dept as Record<string, unknown>).label, 80),
              }
            : null,
        )
        .filter((dept): dept is { key: string; label: string } => Boolean(dept?.key && dept.label))
    : [];
  const criticalities = Array.isArray(record.criticalities)
    ? record.criticalities.map((item) => compactText(item, 220)).filter(Boolean)
    : [];

  if (!requestId || !serviceDate || !title || !message || !sourceMessage) return null;

  return {
    requestId,
    serviceDate,
    title,
    message,
    departments: departments.length ? departments : [{ key: "generale", label: "Generale" }],
    criticalities,
    sourceMessage,
  };
}

async function saveServiceOrder(args: {
  db: any;
  restaurantId: string;
  preparedAction: ServiceOrderPrepareAction;
}) {
  const existing = await args.db
    .from("ops_service_orders")
    .select("id")
    .eq("restaurant_id", args.restaurantId)
    .eq("request_id", args.preparedAction.requestId)
    .maybeSingle();

  if (existing.error) throw existing.error;
  if (existing.data?.id) return String(existing.data.id);

  const now = new Date().toISOString();
  const insertResult = await args.db
    .from("ops_service_orders")
    .insert({
      restaurant_id: args.restaurantId,
      service_date: args.preparedAction.serviceDate,
      status: "open",
      title: args.preparedAction.title,
      message: args.preparedAction.message,
      request_id: args.preparedAction.requestId,
      targets: {
        kind: "staff_service_order_v2",
        source: "nora_service_order_write_tool",
        nora_generated: true,
        confirmation_required: true,
        departments: args.preparedAction.departments,
        criticalities: args.preparedAction.criticalities,
        original_message: args.preparedAction.sourceMessage,
      },
      created_at: now,
      updated_at: now,
    })
    .select("id")
    .single();

  if (insertResult.error) throw insertResult.error;
  return String(insertResult.data.id);
}

function pendingFlowData(preparedAction: ServiceOrderPrepareAction, step = 3) {
  return {
    topic: "service_order_prepare",
    operatingContextDomain: "service_orders",
    operatingContextStep: step,
    serviceOrderPreparedAction: preparedAction,
  };
}

function actionSummary(preparedAction: ServiceOrderPrepareAction) {
  const departments = preparedAction.departments.map((dept) => dept.label).join(", ");
  const criticalities = preparedAction.criticalities.length
    ? preparedAction.criticalities.map((item) => `- ${item}`).join("\n")
    : "- Nessuna criticita evidente, resta solo da controllare il testo.";

  return [
    "Ho preparato la bozza dell'ordine di servizio.",
    "",
    `Giorno: ${dateLabel(preparedAction.serviceDate)}`,
    `Reparti: ${departments}`,
    `Consegna: ${preparedAction.sourceMessage}`,
    "",
    "Criticita che vedo:",
    criticalities,
    "",
    'Se va bene scrivi "confermo" e la salvo negli Ordini di servizio.',
  ].join("\n");
}

export async function handleServiceOrderPrepareActionReply(args: {
  message: string;
  activeFlowData?: Record<string, unknown> | null;
  db?: any | null;
  restaurantId?: string | null;
}): Promise<ServiceOrderPrepareReply | null> {
  const pendingAction = readPendingAction(args.activeFlowData);

  if (pendingAction && isAffirmativeUserMessage(args.message)) {
    if (!args.restaurantId || !args.db) {
      return {
        answer:
          "Ho ricevuto la conferma, ma non posso salvare l'ordine finche non ho il locale attivo. Seleziona il locale e me lo fai rifare.",
        action: { type: "none" },
        flowData: {
          ...pendingFlowData(pendingAction, 3),
          serviceOrderPreparedActionBlocked: true,
        },
        meta: {
          serviceOrderPrepareAction: {
            attempted: true,
            applied: false,
            reason: "missing_restaurant_context",
          },
        },
      };
    }

    try {
      const id = await saveServiceOrder({
        db: args.db,
        restaurantId: args.restaurantId,
        preparedAction: pendingAction,
      });
      const criticalities = pendingAction.criticalities.length
        ? ["Criticita da controllare:", ...pendingAction.criticalities.map((item) => `- ${item}`)]
        : ["Non vedo criticita particolari, ma rileggilo prima di inviarlo allo staff."];

      return {
        answer: [
          "Fatto.",
          "",
          `Ho salvato l'ordine di servizio per ${dateLabel(pendingAction.serviceDate)}.`,
          ...criticalities,
          "",
          "Ti apro la scheda ordine: da li puoi rifinire, stampare o inviare quando vuoi.",
        ].join("\n"),
        action: { type: "navigate", target: `/admin/service-orders/${id}` },
        flowData: {
          topic: "service_order_prepare",
          operatingContextDomain: "service_orders",
          operatingContextStep: 4,
          serviceOrderPreparedActionApplied: true,
          serviceOrderId: id,
        },
        meta: {
          serviceOrderPrepareAction: {
            attempted: true,
            applied: true,
            id,
          },
        },
      };
    } catch (error) {
      return {
        answer:
          "Ho ricevuto la conferma, ma il salvataggio non e andato a buon fine. Non dichiaro l'ordine salvato: apri Ordini di servizio e lo rifiniamo da li.",
        action: { type: "navigate", target: "/admin/service-orders" },
        flowData: {
          ...pendingFlowData(pendingAction, 3),
          serviceOrderPreparedActionSaveError: true,
        },
        meta: {
          serviceOrderPrepareAction: {
            attempted: true,
            applied: false,
            error: error instanceof Error ? error.message : String(error),
          },
        },
      };
    }
  }

  if (!shouldHandleServiceOrderWrite(args.message)) return null;

  const preparedAction = buildPreparedAction(args.message);

  if (preparedAction.sourceMessage.length < 8) {
    return {
      answer:
        "Lo preparo io. Mi manca solo la consegna da dare allo staff: scrivimi cosa deve sapere sala, cucina o bar e la trasformo in ordine di servizio.",
      action: {
        type: "navigate",
        target: `/admin/staff/service-orders?date=${preparedAction.serviceDate}&noraFocus=service-order`,
      },
      flowData: {
        topic: "service_order_prepare",
        operatingContextDomain: "service_orders",
        operatingContextStep: 2,
        serviceOrderMissingNotes: true,
      },
      meta: {
        serviceOrderPrepareAction: {
          attempted: true,
          applied: false,
          reason: "missing_notes",
        },
      },
    };
  }

  return {
    answer: actionSummary(preparedAction),
    action: {
      type: "navigate",
      target: `/admin/staff/service-orders?date=${preparedAction.serviceDate}&noraFocus=service-order`,
    },
    flowData: pendingFlowData(preparedAction, 3),
    meta: {
      serviceOrderPrepareAction: {
        attempted: true,
        applied: false,
        pendingConfirmation: true,
      },
    },
  };
}
