import crypto from "crypto";
import { buildNoraOperationsCommandAnswer } from "./assistant_nora_operations_command_suite";
import { isAffirmativeUserMessage } from "./reservations/shared";

type ServiceOrderPrepareAction = {
  requestId: string;
  serviceDate: string;
  title: string;
  message: string;
  departments: Array<{ key: string; label: string; id?: string | null }>;
  areas: Array<{ key: string; label: string; id?: string | null }>;
  criticalities: string[];
  sourceMessage: string;
};

type ServiceOrderPrepareReply = {
  answer: string;
  action?: { type: "none" } | { type: "navigate"; target: string };
  flowData: Record<string, unknown>;
  meta: Record<string, unknown>;
};

type ServiceOrderDispatchAction = {
  requestId: string;
  orderId: string;
  departmentLabel: string;
  phone: string;
  expiryHours: number;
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

type TenantDepartment = {
  id: string | null;
  key: string;
  label: string;
  aliases: string[];
};

type TenantArea = {
  id: string | null;
  key: string;
  label: string;
};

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

function departmentKeyFromName(value: unknown) {
  return normalizeText(value)
    .replace(/[^a-z0-9]+/gi, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 60);
}

function tenantKeyFromName(value: unknown) {
  return departmentKeyFromName(value);
}

function tenantDepartmentAliases(name: string) {
  const normalized = normalizeText(name);
  const aliases = new Set<string>([normalized]);

  if (normalized.includes("sala")) aliases.add("sala");
  if (normalized.includes("cucina")) aliases.add("cucina");
  if (normalized.includes("bar") || normalized.includes("banco")) aliases.add("bar");
  if (normalized.includes("pizzeria")) aliases.add("pizzeria");
  if (normalized.includes("accoglienza") || normalized.includes("host")) aliases.add("accoglienza");
  if (normalized.includes("pass")) aliases.add("pass");
  if (normalized.includes("lavaggio") || normalized.includes("plonge")) aliases.add("lavaggio");

  return Array.from(aliases).filter(Boolean);
}

function isGenericAreaName(value: string) {
  const normalized = normalizeText(value);
  return (
    normalized === "sala" ||
    normalized === "bar" ||
    normalized === "ristorante" ||
    normalized === "locale"
  );
}

async function fetchTenantDepartments(args: {
  db?: any | null;
  restaurantId?: string | null;
}): Promise<TenantDepartment[]> {
  const restaurantId = compactText(args.restaurantId, 120);
  if (!restaurantId || !args.db) return [];

  try {
    const { data, error } = await args.db
      .from("ops_departments")
      .select("id,name,is_active,sort_order")
      .eq("restaurant_id", restaurantId)
      .eq("is_active", true)
      .order("sort_order", { ascending: true })
      .order("name", { ascending: true });

    if (error || !Array.isArray(data)) return [];

    return data
      .map((row: Record<string, unknown>) => {
        const label = compactText(row.name, 80);
        if (!label) return null;
        return {
          id: compactText(row.id, 120) || null,
          key: departmentKeyFromName(label) || compactText(row.id, 60) || "reparto",
          label,
          aliases: tenantDepartmentAliases(label),
        };
      })
      .filter((dept): dept is TenantDepartment => Boolean(dept));
  } catch {
    return [];
  }
}

async function fetchTenantAreas(args: {
  db?: any | null;
  restaurantId?: string | null;
}): Promise<TenantArea[]> {
  const restaurantId = compactText(args.restaurantId, 120);
  if (!restaurantId || !args.db) return [];

  try {
    const { data, error } = await args.db
      .from("restaurant_areas")
      .select("id,name")
      .eq("restaurant_id", restaurantId)
      .order("name", { ascending: true });

    if (error || !Array.isArray(data)) return [];

    return data
      .map((row: Record<string, unknown>) => {
        const label = compactText(row.name, 80);
        if (!label) return null;
        return {
          id: compactText(row.id, 120) || null,
          key: tenantKeyFromName(label) || compactText(row.id, 60) || "area",
          label,
        };
      })
      .filter((area): area is TenantArea => Boolean(area));
  } catch {
    return [];
  }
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

function detectDepartments(
  message: string,
  tenantDepartments: TenantDepartment[] = [],
) {
  const text = normalizeText(message);
  const departments: Array<{ key: string; label: string; id?: string | null }> = [];

  for (const dept of tenantDepartments) {
    if (dept.aliases.some((alias) => alias && text.includes(normalizeText(alias)))) {
      departments.push({ key: dept.key, label: dept.label, id: dept.id });
    }
  }

  if (departments.length) return departments;

  for (const dept of DEPARTMENT_ALIASES) {
    if (dept.aliases.some((alias) => text.includes(normalizeText(alias)))) {
      departments.push({ key: dept.key, label: dept.label });
    }
  }

  if (departments.length) return departments;

  return [{ key: "generale", label: "Generale" }];
}

function detectAreas(
  message: string,
  tenantAreas: TenantArea[] = [],
) {
  const text = normalizeText(message);
  if (!text || !tenantAreas.length) return [];

  const areas: Array<{ key: string; label: string; id?: string | null }> = [];

  for (const area of tenantAreas) {
    const normalizedArea = normalizeText(area.label);
    if (!normalizedArea) continue;

    const matches = isGenericAreaName(area.label)
      ? text.includes(`area ${normalizedArea}`) ||
        text.includes(`zona ${normalizedArea}`) ||
        text.includes(`in ${normalizedArea}`)
      : text.includes(normalizedArea);

    if (matches) {
      areas.push({ key: area.key, label: area.label, id: area.id });
    }
  }

  return areas;
}

function extractNotes(message: string) {
  let notes = compactText(message, 4000);
  notes = notes
    .replace(/\b(nora[, ]*)?(prepara|fammi|crea|scrivi|genera|imposta|organizza|trasforma|voglio|vorrei|devo|fare|iniziare)\b/giu, " ")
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
    "fare",
    "iniziare",
    "voglio",
    "vorrei",
    "devo",
  ].some((signal) => text.includes(signal));

  return wantsServiceOrder && wantsAction;
}

function shouldHandleDispatchLink(message: string) {
  const text = normalizeText(message);
  if (!text) return false;
  const wantsLink =
    text.includes("link") ||
    text.includes("whatsapp") ||
    text.includes("manda") ||
    text.includes("invia") ||
    text.includes("consegna allo staff") ||
    text.includes("reparto");
  const serviceOrderContext =
    text.includes("ordine di servizio") ||
    text.includes("staff") ||
    text.includes("sala") ||
    text.includes("cucina") ||
    text.includes("bar") ||
    text.includes("reparto");

  return wantsLink && serviceOrderContext;
}

function extractPhone(message: string) {
  const raw = compactText(message, 500);
  const match = raw.match(/(?:\+?\d[\d\s().-]{6,}\d)/u);
  return match ? match[0].replace(/[^\d+]/g, "").slice(0, 40) : "";
}

function detectDepartmentLabel(
  message: string,
  tenantDepartments: TenantDepartment[] = [],
) {
  const departments = detectDepartments(message, tenantDepartments).filter((dept) => dept.key !== "generale");
  return departments[0]?.label || "Staff";
}

function makeDispatchToken() {
  return crypto.randomBytes(24).toString("base64url");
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

function buildDispatchUrl(token: string) {
  return `${getAppOrigin()}/d/${encodeURIComponent(token)}`;
}

function readAppliedServiceOrderId(activeFlowData?: Record<string, unknown> | null) {
  const id = compactText(activeFlowData?.serviceOrderId, 80);
  return isValidUuid(id) ? id : "";
}

function isValidUuid(v: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);
}

function detectCriticalities(
  notes: string,
  departments: Array<{ key: string; label: string; id?: string | null }>,
  areas: Array<{ key: string; label: string; id?: string | null }> = [],
) {
  const text = normalizeText(notes);
  const out: string[] = [];

  if (departments.some((dept) => dept.key === "generale")) {
    out.push("Reparto non specificato: salvo come consegna generale, da rifinire sui reparti reali del locale.");
  }

  if (/(area|zona|sala|terrazza|giardino|esterno|interno|priv[eè]|dehor)/u.test(text) && !areas.length) {
    out.push("Area o zona citata ma non agganciata a una configurazione del locale: controllarla prima di consegnare allo staff.");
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
    action.areas.length ? "" : null,
    action.areas.length ? "AREE / ZONE COINVOLTE" : null,
    ...action.areas.map((area) => `- ${area.label}`),
    "",
    criticalityLines,
    "NOTE INTERNE",
    "Creato da Nora dopo conferma del ristoratore.",
  ]
    .filter((line) => line !== null && line !== undefined)
    .join("\n")
    .trim();
}

function stableRequestIdFrom(base: string, serviceDate: string) {
  const clean = compactText(base, 180)
    .toLowerCase()
    .replace(/[^a-z0-9:-]+/gi, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80);
  return `nora-service-order-update:${serviceDate}:${clean || Date.now()}`;
}

function buildPreparedAction(
  message: string,
  tenantDepartments: TenantDepartment[] = [],
  tenantAreas: TenantArea[] = [],
): ServiceOrderPrepareAction {
  const serviceDate = detectServiceDate(message);
  const departments = detectDepartments(message, tenantDepartments);
  const areas = detectAreas(message, tenantAreas);
  const sourceMessage = extractNotes(message);
  const criticalities = detectCriticalities(sourceMessage, departments, areas);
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
    areas,
    criticalities,
    sourceMessage,
  };
  action.message = buildServiceOrderMessage(action);
  return action;
}

function shouldUpdatePendingEventQuoteServiceOrder(args: {
  message: string;
  pendingAction: ServiceOrderPrepareAction | null;
  activeFlowData?: Record<string, unknown> | null;
}) {
  if (!args.pendingAction) return false;

  const source = normalizeText(args.pendingAction.requestId);
  const topic = normalizeText(args.activeFlowData?.topic);
  const domain = normalizeText(args.activeFlowData?.operatingContextDomain);
  const text = normalizeText(args.message);

  const fromEventQuote =
    source.includes("event-quote") ||
    topic.includes("event_quote") ||
    topic.includes("service_order_prepare") ||
    domain.includes("events") ||
    domain.includes("service_orders");
  if (!fromEventQuote) return false;

  const updateSignals = [
    "cambia",
    "aggiorna",
    "modifica",
    "correggi",
    "aggiungi",
    "togli",
    "invece",
    "persone",
    "pax",
    "coperti",
    "menu",
    "allergeni",
    "allergene",
    "data",
    "orario",
    "prezzo",
    "sala",
    "cucina",
    "bar",
    "area",
    "zona",
    "terrazza",
    "giardino",
    "esterno",
    "interno",
    "cliente",
    "note",
  ];

  return updateSignals.some((signal) => text.includes(signal));
}

function updatePendingPreparedAction(args: {
  pendingAction: ServiceOrderPrepareAction;
  message: string;
  tenantDepartments?: TenantDepartment[];
  tenantAreas?: TenantArea[];
}) {
  const updateNote = extractNotes(args.message) || compactText(args.message, 900);
  const serviceDate = detectServiceDate(args.message) || args.pendingAction.serviceDate;
  const departmentsFromUpdate = detectDepartments(
    args.message,
    args.tenantDepartments || [],
  );
  const areasFromUpdate = detectAreas(args.message, args.tenantAreas || []);
  const departments =
    departmentsFromUpdate.some((dept) => dept.key !== "generale")
      ? departmentsFromUpdate
      : args.pendingAction.departments;
  const areas = areasFromUpdate.length ? areasFromUpdate : args.pendingAction.areas;
  const sourceMessage = compactText(
    [
      args.pendingAction.sourceMessage,
      `Aggiornamento preventivo/evento: ${updateNote}`,
    ].join("\n"),
    4000,
  );
  const criticalities = Array.from(
    new Set([
      ...args.pendingAction.criticalities,
      ...detectCriticalities(updateNote, departments, areas),
      "Bozza aggiornata dopo modifica del preventivo/evento: rileggere prima di salvarla.",
    ]),
  ).slice(0, 6);
  const title = args.pendingAction.title || "Bozza ordine di servizio da preventivo evento";
  const next: ServiceOrderPrepareAction = {
    ...args.pendingAction,
    requestId: args.pendingAction.requestId || stableRequestIdFrom(title, serviceDate),
    serviceDate,
    title,
    departments,
    areas,
    criticalities,
    sourceMessage,
    message: "",
  };
  next.message = buildServiceOrderMessage(next);
  return next;
}

function readPendingAction(
  activeFlowData?: Record<string, unknown> | null,
): ServiceOrderPrepareAction | null {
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
                id: compactText((dept as Record<string, unknown>).id, 120) || null,
              }
            : null,
        )
        .filter(
          (dept): dept is { key: string; label: string; id: string | null } =>
            Boolean(dept?.key && dept.label),
        )
    : [];
  const areas = Array.isArray(record.areas)
    ? record.areas
        .map((area) =>
          area && typeof area === "object"
            ? {
                key: compactText((area as Record<string, unknown>).key, 60),
                label: compactText((area as Record<string, unknown>).label, 80),
                id: compactText((area as Record<string, unknown>).id, 120) || null,
              }
            : null,
        )
        .filter(
          (area): area is { key: string; label: string; id: string | null } =>
            Boolean(area?.key && area.label),
        )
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
    departments: departments.length ? departments : [{ key: "generale", label: "Generale", id: null }],
    areas,
    criticalities,
    sourceMessage,
  };
}

function readPendingDispatchAction(activeFlowData?: Record<string, unknown> | null) {
  const pending = activeFlowData?.serviceOrderDispatchAction;
  if (!pending || typeof pending !== "object") return null;
  const record = pending as Record<string, unknown>;
  const requestId = compactText(record.requestId, 160);
  const orderId = compactText(record.orderId, 80);
  const departmentLabel = compactText(record.departmentLabel, 80) || "Staff";
  const phone = compactText(record.phone, 40);
  const expiryHoursRaw = Number(record.expiryHours);
  const expiryHours = Number.isFinite(expiryHoursRaw)
    ? Math.max(1, Math.min(24 * 30, Math.floor(expiryHoursRaw)))
    : 72;

  if (!requestId || !isValidUuid(orderId)) return null;

  return {
    requestId,
    orderId,
    departmentLabel,
    phone,
    expiryHours,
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
        tenant_department_source: args.preparedAction.departments.some((dept) => dept.id)
          ? "ops_departments"
          : "fallback_or_general",
        departments: args.preparedAction.departments,
        areas: args.preparedAction.areas,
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

async function saveDispatchLink(args: {
  db: any;
  restaurantId: string;
  dispatchAction: ServiceOrderDispatchAction;
}) {
  const orderRes = await args.db
    .from("ops_service_orders")
    .select("id,restaurant_id")
    .eq("id", args.dispatchAction.orderId)
    .eq("restaurant_id", args.restaurantId)
    .maybeSingle();

  if (orderRes.error) throw orderRes.error;
  if (!orderRes.data?.id) throw new Error("Ordine non trovato per il locale attivo.");

  const existing = await args.db
    .from("ops_service_order_deliveries")
    .select("id,dispatch_token,dispatch_token_expires_at")
    .eq("restaurant_id", args.restaurantId)
    .eq("request_id", args.dispatchAction.requestId)
    .maybeSingle();

  if (existing.error) throw existing.error;
  if (existing.data?.id && existing.data?.dispatch_token) {
    return {
      id: String(existing.data.id),
      url: buildDispatchUrl(String(existing.data.dispatch_token)),
      expiresAt: String(existing.data.dispatch_token_expires_at || ""),
      deduped: true,
    };
  }

  const now = new Date();
  const nowIso = now.toISOString();
  const token = makeDispatchToken();
  const expiresAt = new Date(
    now.getTime() + args.dispatchAction.expiryHours * 60 * 60 * 1000,
  ).toISOString();

  const inserted = await args.db
    .from("ops_service_order_deliveries")
    .insert({
      order_id: args.dispatchAction.orderId,
      restaurant_id: args.restaurantId,
      phone: args.dispatchAction.phone || null,
      status: "draft",
      meta: {
        source: "nora_service_order_dispatch_link",
        department_label: args.dispatchAction.departmentLabel,
        dispatch: {
          enabled: true,
          created_at: nowIso,
          expiry_hours: args.dispatchAction.expiryHours,
        },
      },
      request_id: args.dispatchAction.requestId,
      dispatch_token: token,
      dispatch_token_expires_at: expiresAt,
      created_at: nowIso,
      updated_at: nowIso,
    })
    .select("id,dispatch_token,dispatch_token_expires_at")
    .single();

  if (inserted.error) throw inserted.error;

  return {
    id: String(inserted.data.id),
    url: buildDispatchUrl(String(inserted.data.dispatch_token)),
    expiresAt: String(inserted.data.dispatch_token_expires_at || expiresAt),
    deduped: false,
  };
}

function pendingFlowData(preparedAction: ServiceOrderPrepareAction, step = 3) {
  return {
    topic: "service_order_prepare",
    operatingContextDomain: "service_orders",
    operatingContextStep: step,
    serviceOrderPreparedAction: preparedAction,
  };
}

function pendingDispatchFlowData(dispatchAction: ServiceOrderDispatchAction, step = 3) {
  return {
    topic: "service_order_dispatch",
    operatingContextDomain: "service_orders",
    operatingContextStep: step,
    serviceOrderId: dispatchAction.orderId,
    serviceOrderDispatchAction: dispatchAction,
  };
}

function actionSummary(preparedAction: ServiceOrderPrepareAction) {
  const departments = preparedAction.departments.map((dept) => dept.label).join(", ");
  const areas = preparedAction.areas.map((area) => area.label).join(", ");
  return buildNoraOperationsCommandAnswer({
    prepared: [
      `Bozza ordine di servizio per ${dateLabel(preparedAction.serviceDate)}.`,
      `Reparti: ${departments}.`,
      areas ? `Aree: ${areas}.` : "",
      `Consegna: ${preparedAction.sourceMessage}`,
    ].filter(Boolean),
    needsConfirmation: [
      'Se va bene scrivi "confermo" e la salvo negli Ordini di servizio.',
    ],
    criticalities: preparedAction.criticalities.length
      ? preparedAction.criticalities
      : ["Nessuna criticita evidente, resta solo da controllare il testo."],
    nextMove: "conferma il salvataggio oppure correggi la consegna.",
  });
}

export async function handleServiceOrderPrepareActionReply(args: {
  message: string;
  activeFlowData?: Record<string, unknown> | null;
  db?: any | null;
  restaurantId?: string | null;
}): Promise<ServiceOrderPrepareReply | null> {
  let tenantDepartments: TenantDepartment[] | null = null;
  let tenantAreas: TenantArea[] | null = null;
  const getTenantDepartments = async () => {
    if (tenantDepartments) return tenantDepartments;
    tenantDepartments = await fetchTenantDepartments({
      db: args.db,
      restaurantId: args.restaurantId,
    });
    return tenantDepartments;
  };
  const getTenantAreas = async () => {
    if (tenantAreas) return tenantAreas;
    tenantAreas = await fetchTenantAreas({
      db: args.db,
      restaurantId: args.restaurantId,
    });
    return tenantAreas;
  };

  const pendingDispatchAction = readPendingDispatchAction(args.activeFlowData);
  if (pendingDispatchAction && isAffirmativeUserMessage(args.message)) {
    if (!args.restaurantId || !args.db) {
      return {
        answer:
          "Ho ricevuto la conferma, ma non posso preparare il link finche non ho il locale attivo.",
        action: { type: "none" },
        flowData: {
          ...pendingDispatchFlowData(pendingDispatchAction, 3),
          serviceOrderDispatchActionBlocked: true,
        },
        meta: {
          serviceOrderDispatchAction: {
            attempted: true,
            applied: false,
            reason: "missing_restaurant_context",
          },
        },
      };
    }

    try {
      const saved = await saveDispatchLink({
        db: args.db,
        restaurantId: args.restaurantId,
        dispatchAction: pendingDispatchAction,
      });

      const whatsappLine = pendingDispatchAction.phone
        ? `Per WhatsApp usa questo link con ${pendingDispatchAction.phone}: ${saved.url}`
        : `Link reparto: ${saved.url}`;

      return {
        answer: [
          "Fatto.",
          "",
          `Ho preparato il link per ${pendingDispatchAction.departmentLabel}.`,
          whatsappLine,
          `Scadenza: ${saved.expiresAt || "da verificare in scheda"}.`,
          "",
          "Non l'ho inviato fuori WePAX: il link e pronto da copiare o aprire dalla scheda ordine.",
        ].join("\n"),
        action: { type: "navigate", target: `/admin/service-orders/${pendingDispatchAction.orderId}` },
        flowData: {
          topic: "service_order_dispatch",
          operatingContextDomain: "service_orders",
          operatingContextStep: 4,
          serviceOrderId: pendingDispatchAction.orderId,
          serviceOrderDispatchActionApplied: true,
          serviceOrderDeliveryId: saved.id,
          serviceOrderDispatchUrl: saved.url,
        },
        meta: {
          serviceOrderDispatchAction: {
            attempted: true,
            applied: true,
            id: saved.id,
            deduped: saved.deduped,
          },
        },
      };
    } catch (error) {
      return {
        answer:
          "Ho ricevuto la conferma, ma non sono riuscita a preparare il link reparto. Non lo considero creato: ti apro la scheda ordine per gestirlo da li.",
        action: { type: "navigate", target: `/admin/service-orders/${pendingDispatchAction.orderId}` },
        flowData: {
          ...pendingDispatchFlowData(pendingDispatchAction, 3),
          serviceOrderDispatchActionSaveError: true,
        },
        meta: {
          serviceOrderDispatchAction: {
            attempted: true,
            applied: false,
            error: error instanceof Error ? error.message : String(error),
          },
        },
      };
    }
  }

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
        ? pendingAction.criticalities
        : ["Non vedo criticita particolari, ma rileggilo prima di inviarlo allo staff."];

      return {
        answer: buildNoraOperationsCommandAnswer({
          done: [
            `Ho salvato l'ordine di servizio per ${dateLabel(pendingAction.serviceDate)}.`,
          ],
          criticalities,
          nextMove:
            "ti apro la scheda ordine; da li puoi rifinire, stampare o inviare quando vuoi.",
        }),
        action: { type: "navigate", target: `/admin/service-orders/${id}` },
        flowData: {
          topic: "service_order_prepare",
          operatingContextDomain: "service_orders",
          operatingContextStep: 4,
          serviceOrderPreparedActionApplied: true,
          serviceOrderId: id,
        },
        meta: {
          noraOperationsCommandSuite: true,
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

  if (
    shouldUpdatePendingEventQuoteServiceOrder({
      message: args.message,
      pendingAction,
      activeFlowData: args.activeFlowData,
    })
  ) {
    const tenantServiceDepartments = await getTenantDepartments();
    const tenantServiceAreas = await getTenantAreas();
    const updatedAction = updatePendingPreparedAction({
      pendingAction: pendingAction!,
      message: args.message,
      tenantDepartments: tenantServiceDepartments,
      tenantAreas: tenantServiceAreas,
    });

    return {
      answer: buildNoraOperationsCommandAnswer({
        prepared: [
          "Ho aggiornato la bozza ordine di servizio collegata al preventivo.",
          `Data servizio: ${dateLabel(updatedAction.serviceDate)}.`,
          `Reparti: ${updatedAction.departments.map((dept) => dept.label).join(", ")}.`,
          updatedAction.areas.length
            ? `Aree: ${updatedAction.areas.map((area) => area.label).join(", ")}.`
            : "",
        ].filter(Boolean),
        needsConfirmation: [
          'Scrivi "confermo" solo quando vuoi salvarla davvero negli Ordini di servizio.',
        ],
        criticalities: updatedAction.criticalities,
        nextMove:
          "se cambi ancora menu, persone, orario, allergeni o note cliente, aggiorno questa stessa bozza prima del salvataggio.",
      }),
      action: {
        type: "navigate",
        target: `/admin/staff/service-orders?date=${updatedAction.serviceDate}&noraFocus=service-order`,
      },
      flowData: {
        ...pendingFlowData(updatedAction, 3),
        serviceOrderPreparedActionUpdated: true,
        eventQuoteServiceOrderDraft: {
          prepared: true,
          updated: true,
          source: "event_quote_service_order_update",
          saveRequiresConfirmation: true,
        },
      },
      meta: {
        noraOperationsCommandSuite: true,
        serviceOrderPrepareAction: {
          attempted: true,
          applied: false,
          pendingConfirmation: true,
          updated: true,
        },
      },
    };
  }

  const appliedOrderId = readAppliedServiceOrderId(args.activeFlowData);
  if (appliedOrderId && shouldHandleDispatchLink(args.message)) {
    const tenantServiceDepartments = await getTenantDepartments();
    const dispatchAction: ServiceOrderDispatchAction = {
      requestId: `nora-service-order-dispatch:${appliedOrderId}:${Date.now()}`,
      orderId: appliedOrderId,
      departmentLabel: detectDepartmentLabel(args.message, tenantServiceDepartments),
      phone: extractPhone(args.message),
      expiryHours: 72,
    };

    return {
      answer: [
        `Preparo il link reparto per ${dispatchAction.departmentLabel}.`,
        dispatchAction.phone ? `Telefono indicato: ${dispatchAction.phone}.` : "Telefono non indicato: creo un link reparto copiabile.",
        "",
        'Scrivi "confermo" e lo genero davvero nella scheda ordine.',
      ].join("\n"),
      action: { type: "navigate", target: `/admin/service-orders/${appliedOrderId}` },
      flowData: pendingDispatchFlowData(dispatchAction, 3),
      meta: {
        serviceOrderDispatchAction: {
          attempted: true,
          applied: false,
          pendingConfirmation: true,
        },
      },
    };
  }

  if (!shouldHandleServiceOrderWrite(args.message)) return null;

  const tenantServiceDepartments = await getTenantDepartments();
  const tenantServiceAreas = await getTenantAreas();
  const preparedAction = buildPreparedAction(
    args.message,
    tenantServiceDepartments,
    tenantServiceAreas,
  );

  if (preparedAction.sourceMessage.length < 8) {
    return {
      answer:
        "Lo preparo io. Mi manca solo la consegna da dare allo staff: scrivimi cosa devono sapere i reparti e la trasformo in ordine di servizio.",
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
      noraOperationsCommandSuite: true,
      serviceOrderPrepareAction: {
        attempted: true,
        applied: false,
        pendingConfirmation: true,
      },
    },
  };
}
