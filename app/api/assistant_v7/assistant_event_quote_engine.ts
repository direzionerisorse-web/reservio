import type { AssistantAction } from "./1_core";

type EventQuoteEngineReply = {
  answer: string;
  action: AssistantAction;
  flowData: Record<string, unknown>;
  meta: Record<string, unknown>;
};

type EventInquiryLite = {
  id: string;
  restaurant_id: string;
  event_id: string | null;
  full_name: string | null;
  phone: string | null;
  email: string | null;
  adults: number | null;
  children: number | null;
  guests_total: number | null;
  preferred_date: string | null;
  preferred_time: string | null;
  message: string | null;
  status: string | null;
  source: string | null;
  created_at: string | null;
  updated_at: string | null;
  meta: Record<string, unknown> | null;
};

type EventQuoteMemoryHint = {
  kind: string | null;
  title: string;
  summary: string | null;
  theme: "event_preparation" | "followup" | "service_order" | "menu_guardrail";
};

type EventQuoteCandidate = {
  index: number;
  inquiryId: string;
  label: string;
  customer: string;
  dateLabel: string;
  guests: number | null;
  statusLabel: string;
  priority: "alta" | "media" | "bassa";
  missingFields: string[];
};

type TenantDepartmentLike = {
  id?: string | null;
  key?: string | null;
  label?: string | null;
  name?: string | null;
} | null;

type TenantAreaLike = {
  id?: string | null;
  key?: string | null;
  label?: string | null;
  name?: string | null;
} | null;

const EVENT_INQUIRY_SELECT =
  "id,restaurant_id,event_id,full_name,phone,email,adults,children,guests_total,preferred_date,preferred_time,message,status,source,created_at,updated_at,meta";

const EVENT_MEMORY_SELECT =
  "kind,title,summary,details,evidence,created_at,service_date,category";

const OPEN_QUOTE_STATUSES = ["new", "contacted"];
const EVENT_MEMORY_KINDS = [
  "event_inquiry_confirmed",
  "nora_persistent_operational_decision",
  "nora_operational_reminder",
  "nora_local_preference",
  "nora_procedure_preference",
  "handover_note",
];

function compactText(value: unknown, max = 700) {
  return String(value || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, Math.max(0, max));
}

function normalizeText(value: unknown) {
  return compactText(value, 1600)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\p{N}\s@+.-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function hasAny(text: string, signals: string[]) {
  return signals.some((signal) => text.includes(normalizeText(signal)));
}

function isUuid(value: unknown) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    compactText(value, 80),
  );
}

function shouldHandleEventQuoteEngine(message: string) {
  const text = normalizeText(message);
  if (!text) return false;

  const quoteSignal = hasAny(text, [
    "preventivo",
    "preventivi",
    "proposta evento",
    "richiesta evento",
    "richieste evento",
    "evento",
    "festa",
    "banchetto",
    "cerimonia",
    "compleanno",
    "matrimonio",
    "comunione",
    "cresima",
  ]);

  const workSignal =
    hasAny(text, [
      "prepara",
      "preparami",
      "fammi",
      "scrivi",
      "bozza",
      "aiutami",
      "seguire",
      "da seguire",
      "da richiamare",
      "aperti",
      "aperte",
      "cosa resta",
      "da cosa parto",
      "prossima mossa",
      "rispondi",
      "messaggio",
      "whatsapp",
      "email",
    ]) || /\b(che|quali|cosa)\b/.test(text);

  return quoteSignal && workSignal;
}

function wantsOverview(message: string) {
  const text = normalizeText(message);
  return hasAny(text, [
    "che preventivi",
    "quali preventivi",
    "preventivi aperti",
    "richieste aperte",
    "richieste evento",
    "cosa resta",
    "da cosa parto",
    "prossima mossa",
    "da seguire",
    "da richiamare",
  ]);
}

function ordinalSelection(message: string) {
  const text = normalizeText(message);
  const digit = text.match(/\b([1-6])\b/u);
  if (digit) return Number(digit[1]);

  const ordinals: Array<[RegExp, number]> = [
    [/\b(prima|primo|uno|1a|1o)\b/u, 1],
    [/\b(seconda|secondo|due|2a|2o)\b/u, 2],
    [/\b(terza|terzo|tre|3a|3o)\b/u, 3],
    [/\b(quarta|quarto|quattro|4a|4o)\b/u, 4],
    [/\b(quinta|quinto|cinque|5a|5o)\b/u, 5],
    [/\b(sesta|sesto|sei|6a|6o)\b/u, 6],
  ];

  return ordinals.find(([pattern]) => pattern.test(text))?.[1] || null;
}

function searchTerms(message: string) {
  const text = normalizeText(message);
  const ignored = new Set([
    "nora",
    "prepara",
    "preparami",
    "fammi",
    "scrivi",
    "bozza",
    "aiutami",
    "preventivo",
    "preventivi",
    "proposta",
    "evento",
    "eventi",
    "richiesta",
    "richieste",
    "festa",
    "banchetto",
    "cerimonia",
    "compleanno",
    "matrimonio",
    "comunione",
    "cresima",
    "cliente",
    "whatsapp",
    "email",
    "messaggio",
    "risposta",
    "manda",
    "mandare",
    "invia",
    "inviare",
    "per",
    "da",
    "di",
    "del",
    "della",
    "con",
    "che",
    "cosa",
    "quali",
    "aperti",
    "aperte",
    "seguire",
    "richiamare",
    "parto",
    "prossima",
    "mossa",
    "prima",
    "primo",
    "seconda",
    "secondo",
    "terza",
    "terzo",
    "quarta",
    "quarto",
    "quinta",
    "quinto",
    "sesta",
    "sesto",
  ]);

  return text
    .split(" ")
    .filter((word) => word.length >= 3 && !ignored.has(word))
    .slice(0, 6);
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function stringifyForSearch(value: unknown) {
  if (value == null) return "";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  try {
    return JSON.stringify(value);
  } catch {
    return "";
  }
}

function simpleHash(value: string) {
  let hash = 0;
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash * 31 + value.charCodeAt(i)) >>> 0;
  }
  return hash.toString(36);
}

function keyFromLabel(value: unknown) {
  return normalizeText(value)
    .replace(/[^a-z0-9]+/gi, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 60);
}

function getLocalISODate() {
  const d = new Date();
  const tzOffsetMs = d.getTimezoneOffset() * 60_000;
  const local = new Date(d.getTime() - tzOffsetMs);
  return local.toISOString().slice(0, 10);
}

function serviceDateForInquiry(row: EventInquiryLite) {
  const raw = compactText(row.preferred_date, 30);
  return /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : getLocalISODate();
}

function normalizeTenantDepartments(departments?: TenantDepartmentLike[] | null) {
  if (!Array.isArray(departments)) return [];
  return departments
    .map((dept) => {
      if (!dept) return null;
      const label = compactText(dept.label || dept.name, 80);
      if (!label) return null;
      return {
        id: compactText(dept.id, 120) || null,
        key: compactText(dept.key, 60) || keyFromLabel(label) || "reparto",
        label,
      };
    })
    .filter((dept): dept is { id: string | null; key: string; label: string } => Boolean(dept));
}

function normalizeTenantAreas(areas?: TenantAreaLike[] | null) {
  if (!Array.isArray(areas)) return [];
  return areas
    .map((area) => {
      if (!area) return null;
      const label = compactText(area.label || area.name, 80);
      if (!label) return null;
      return {
        id: compactText(area.id, 120) || null,
        key: compactText(area.key, 60) || keyFromLabel(label) || "area",
        label,
      };
    })
    .filter((area): area is { id: string | null; key: string; label: string } => Boolean(area));
}

function serviceOrderDepartmentsForQuote(departments?: TenantDepartmentLike[] | null) {
  const normalized = normalizeTenantDepartments(departments);
  return normalized.length
    ? normalized
    : [{ id: null, key: "generale", label: "Generale" }];
}

function serviceOrderAreasForQuote(row: EventInquiryLite, areas?: TenantAreaLike[] | null) {
  const label = areaLabel(row);
  if (!label) return [];
  const normalized = normalizeTenantAreas(areas);
  const labelKey = normalizeText(label);
  const matched = normalized.find((area) => {
    const areaKey = normalizeText(area.label);
    return areaKey === labelKey || areaKey.includes(labelKey) || labelKey.includes(areaKey);
  });
  if (matched) return [matched];
  return [{ id: null, key: keyFromLabel(label) || "area_evento", label }];
}

function normalizeInquiry(row: Record<string, unknown>): EventInquiryLite | null {
  const id = compactText(row.id, 120);
  const restaurantId = compactText(row.restaurant_id, 120);
  if (!id || !restaurantId) return null;

  return {
    id,
    restaurant_id: restaurantId,
    event_id: compactText(row.event_id, 120) || null,
    full_name: compactText(row.full_name, 120) || null,
    phone: compactText(row.phone, 60) || null,
    email: compactText(row.email, 160) || null,
    adults: Number.isFinite(Number(row.adults)) ? Number(row.adults) : null,
    children: Number.isFinite(Number(row.children)) ? Number(row.children) : null,
    guests_total: Number.isFinite(Number(row.guests_total))
      ? Number(row.guests_total)
      : null,
    preferred_date: compactText(row.preferred_date, 40) || null,
    preferred_time: compactText(row.preferred_time, 30) || null,
    message: compactText(row.message, 1600) || null,
    status: compactText(row.status, 40) || null,
    source: compactText(row.source, 60) || null,
    created_at: compactText(row.created_at, 80) || null,
    updated_at: compactText(row.updated_at, 80) || null,
    meta: asRecord(row.meta),
  };
}

function inquirySearchText(row: EventInquiryLite) {
  const meta = row.meta || {};
  return normalizeText(
    [
      row.full_name,
      row.phone,
      row.email,
      row.message,
      meta.event_title,
      meta.event_type_title,
      meta.event_type_label,
      meta.event_type,
      meta.area,
      meta.area_name,
      meta.area_label,
    ].filter(Boolean).join(" "),
  );
}

function scoreInquiry(row: EventInquiryLite, terms: string[]) {
  if (!terms.length) return 1;
  const haystack = inquirySearchText(row);
  let score = 0;
  for (const term of terms) {
    if (!term) continue;
    if (haystack.includes(term)) score += 1;
  }
  return score;
}

function pax(row: EventInquiryLite) {
  const total = Number(row.guests_total);
  if (Number.isFinite(total) && total > 0) return Math.round(total);
  const adults = Number(row.adults);
  const children = Number(row.children);
  return Math.max(
    0,
    (Number.isFinite(adults) ? Math.round(adults) : 0) +
      (Number.isFinite(children) ? Math.round(children) : 0),
  );
}

function fmtDate(value: string | null) {
  const raw = compactText(value, 30);
  if (!raw) return "data da definire";
  const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return raw;
  return `${match[3]}/${match[2]}/${match[1]}`;
}

function fmtTime(value: string | null) {
  const raw = compactText(value, 30);
  const match = raw.match(/^(\d{1,2}):(\d{2})/);
  if (!match) return "orario da definire";
  return `${String(match[1]).padStart(2, "0")}:${match[2]}`;
}

function eventLabel(row: EventInquiryLite) {
  const meta = row.meta || {};
  return (
    compactText(meta.event_title, 120) ||
    compactText(meta.event_type_title, 120) ||
    compactText(meta.event_type_label, 120) ||
    compactText(meta.event_type, 120) ||
    compactText(meta.occasion, 120) ||
    "Evento"
  )
    .replace(/\[(evento|event|tipo|type)\]/gi, "")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function areaLabel(row: EventInquiryLite) {
  const meta = row.meta || {};
  return (
    compactText(meta.area_name, 120) ||
    compactText(meta.area_label, 120) ||
    compactText(meta.area, 120) ||
    compactText(meta.preferred_area, 120)
  );
}

function missingFields(row: EventInquiryLite) {
  const missing: string[] = [];
  if (!row.full_name) missing.push("nome cliente");
  if (!row.phone && !row.email) missing.push("contatto cliente");
  if (!row.preferred_date) missing.push("data");
  if (!row.preferred_time) missing.push("orario");
  if (pax(row) <= 0) missing.push("numero persone");
  if (!row.message) missing.push("richiesta o menu desiderato");
  return missing;
}

function inquiryStatusLabel(row: EventInquiryLite) {
  if (row.status === "contacted") return "in lavorazione";
  if (row.status === "new") return "da richiamare";
  return row.status || "da controllare";
}

function daysSince(value: string | null) {
  const raw = compactText(value, 80);
  if (!raw) return null;
  const timestamp = Date.parse(raw);
  if (!Number.isFinite(timestamp)) return null;
  return Math.max(0, Math.floor((Date.now() - timestamp) / 86_400_000));
}

function inquiryPriority(row: EventInquiryLite): "alta" | "media" | "bassa" {
  const missing = missingFields(row);
  const staleDays = daysSince(row.updated_at || row.created_at);
  const hasCoreMissing = missing.some((item) =>
    ["contatto cliente", "data", "orario", "numero persone"].includes(item),
  );

  if (row.status === "new" && (hasCoreMissing || (staleDays != null && staleDays >= 1))) {
    return "alta";
  }
  if (hasCoreMissing || row.status === "new") return "media";
  return "bassa";
}

function inquiryFreshnessLabel(row: EventInquiryLite) {
  const days = daysSince(row.updated_at || row.created_at);
  if (days == null) return null;
  if (days === 0) return "aggiornata oggi";
  if (days === 1) return "ferma da ieri";
  return `ferma da ${days} giorni`;
}

function fieldChecklist(row: EventInquiryLite) {
  const people = pax(row);
  return [
    {
      key: "customer",
      label: "Cliente",
      value: row.full_name || null,
      status: row.full_name ? "da verificare" : "mancante",
    },
    {
      key: "contact",
      label: "Contatto",
      value: [row.phone, row.email].filter(Boolean).join(" · ") || null,
      status: row.phone || row.email ? "da verificare" : "mancante",
    },
    {
      key: "date",
      label: "Data",
      value: row.preferred_date ? fmtDate(row.preferred_date) : null,
      status: row.preferred_date ? "da verificare" : "mancante",
    },
    {
      key: "time",
      label: "Orario",
      value: row.preferred_time ? fmtTime(row.preferred_time) : null,
      status: row.preferred_time ? "da verificare" : "mancante",
    },
    {
      key: "guests",
      label: "Persone",
      value: people > 0 ? String(people) : null,
      status: people > 0 ? "da verificare" : "mancante",
    },
    {
      key: "area",
      label: "Area",
      value: areaLabel(row) || null,
      status: areaLabel(row) ? "da verificare" : "non indicata",
    },
    {
      key: "request",
      label: "Richiesta",
      value: row.message || null,
      status: row.message ? "da verificare" : "mancante",
    },
  ];
}

function recommendedQuoteActions(row: EventInquiryLite) {
  const missing = missingFields(row);
  const actions: string[] = [];

  if (missing.includes("contatto cliente")) actions.push("recuperare un contatto cliente");
  if (missing.some((item) => ["data", "orario", "numero persone"].includes(item))) {
    actions.push("completare data, orario e persone");
  }
  actions.push("verificare disponibilita e prezzo finale");
  actions.push("controllare menu e allergeni prima del messaggio cliente");
  if (!missing.includes("contatto cliente")) actions.push("preparare risposta cliente non inviata");
  actions.push("salvare l'ordine di servizio interno solo dopo conferma");

  return Array.from(new Set(actions)).slice(0, 5);
}

function candidateFromInquiry(row: EventInquiryLite, index: number): EventQuoteCandidate {
  const people = pax(row);
  return {
    index,
    inquiryId: row.id,
    label: eventLabel(row),
    customer: row.full_name || "Cliente senza nome",
    dateLabel: `${fmtDate(row.preferred_date)} ${fmtTime(row.preferred_time)}`,
    guests: people || null,
    statusLabel: inquiryStatusLabel(row),
    priority: inquiryPriority(row),
    missingFields: missingFields(row),
  };
}

function candidateLine(candidate: EventQuoteCandidate) {
  const missing = candidate.missingFields.length
    ? `, manca: ${candidate.missingFields.slice(0, 3).join(", ")}`
    : "";
  const guests = candidate.guests ? `, ${candidate.guests} persone` : "";
  return `${candidate.index}. ${candidate.customer}: ${candidate.label}, ${candidate.dateLabel}${guests} (${candidate.statusLabel}, priorita ${candidate.priority}${missing})`;
}

function buildCustomerDraft(row: EventInquiryLite) {
  const who = row.full_name || "Cliente";
  const people = pax(row);
  const when = `${fmtDate(row.preferred_date)} alle ${fmtTime(row.preferred_time)}`;
  const event = eventLabel(row);
  const area = areaLabel(row);

  const lines = [
    `Ciao ${who}, grazie per la richiesta.`,
    `Per ${event.toLowerCase()} del ${when}${people ? ` per ${people} persone` : ""}${
      area ? ` in ${area}` : ""
    }, ti preparo una proposta ordinata con menu, servizio e condizioni.`,
    "Prima di mandarti il preventivo definitivo controllo disponibilita, prezzo finale e allergeni.",
    "Ti aggiorno a breve con una proposta chiara.",
  ];

  return lines.join("\n");
}

function classifyMemoryTheme(text: string): EventQuoteMemoryHint["theme"] | null {
  if (/\b(ordine di servizio|reparto|staff|sala|cucina|consegna)\b/u.test(text)) {
    return "service_order";
  }
  if (/\b(menu|allergen|prezzo|food cost|margine|listino)\b/u.test(text)) {
    return "menu_guardrail";
  }
  if (/\b(follow up|follow-up|richiam|ricontroll|promemoria|da seguire)\b/u.test(text)) {
    return "followup";
  }
  if (/\b(evento|eventi|preventiv|banchetto|cerimonia|festa|compleanno|richiesta evento)\b/u.test(text)) {
    return "event_preparation";
  }
  return null;
}

function normalizeMemoryHint(row: Record<string, unknown>): EventQuoteMemoryHint | null {
  const title = compactText(row.title, 160);
  const summary = compactText(row.summary || row.details, 260) || null;
  const kind = compactText(row.kind, 80) || null;
  const text = normalizeText([
    row.kind,
    row.category,
    row.title,
    row.summary,
    row.details,
    stringifyForSearch(row.evidence),
  ].join(" "));
  const theme = classifyMemoryTheme(text);

  if (!theme || (!title && !summary)) return null;

  return {
    kind,
    title: title || summary || "Memoria evento",
    summary,
    theme,
  };
}

function memoryHintLine(hint: EventQuoteMemoryHint) {
  const label =
    hint.theme === "service_order"
      ? "ordine interno"
      : hint.theme === "menu_guardrail"
        ? "menu/prezzo"
        : hint.theme === "followup"
          ? "follow-up"
          : "preparazione";
  const text = hint.summary && normalizeText(hint.summary) !== normalizeText(hint.title)
    ? `${hint.title} - ${hint.summary}`
    : hint.title;
  return `- ${label}: ${compactText(text, 180)}`;
}

function buildServiceOrderPreparedAction(args: {
  row: EventInquiryLite;
  memoryHints: EventQuoteMemoryHint[];
  tenantDepartments?: TenantDepartmentLike[] | null;
  tenantAreas?: TenantAreaLike[] | null;
}) {
  const row = args.row;
  const serviceDate = serviceDateForInquiry(row);
  const departments = serviceOrderDepartmentsForQuote(args.tenantDepartments);
  const areas = serviceOrderAreasForQuote(row, args.tenantAreas);
  const people = pax(row);
  const missing = missingFields(row);
  const memoryLines = args.memoryHints.slice(0, 3).map(memoryHintLine);
  const sourceMessage = compactText(
    [
      "Preparare ordine di servizio interno collegato al pacchetto preventivo evento.",
      `Cliente: ${row.full_name || "nome da completare"}.`,
      `Evento: ${eventLabel(row)}.`,
      `Data e ora: ${fmtDate(row.preferred_date)} alle ${fmtTime(row.preferred_time)}.`,
      people ? `Persone: ${people}.` : "Persone: da confermare.",
      areaLabel(row) ? `Area richiesta: ${areaLabel(row)}.` : "",
      row.message ? `Richiesta cliente: ${row.message}.` : "Richiesta cliente: da completare.",
      memoryLines.length
        ? `Memoria operativa da rileggere come promemoria, non come regola: ${memoryLines.join(" ")}`
        : "",
      missing.length ? `Campi mancanti prima del preventivo/invio: ${missing.join(", ")}.` : "",
      "Prezzo finale, disponibilita, menu cliente, allergeni e invio restano da confermare.",
    ]
      .filter(Boolean)
      .join(" "),
    1600,
  );
  const requestId = `nora-event-quote-engine-service-order:${serviceDate}:${simpleHash(
    [row.id, serviceDate, sourceMessage].join("|"),
  )}`;
  const criticalities = Array.from(
    new Set([
      "Bozza interna da preventivo evento: salvare solo dopo conferma del ristoratore.",
      "Prezzo finale, disponibilita, menu cliente, allergeni e invio restano da confermare.",
      missing.length ? `Dati mancanti: ${missing.join(", ")}.` : "",
      args.memoryHints.length
        ? "Memorie operative incluse solo come promemoria morbido, non come regole del locale."
        : "",
    ].filter(Boolean)),
  ).slice(0, 6);

  const message = [
    `ORDINE DI SERVIZIO DA PREVENTIVO · ${serviceDate}`,
    "",
    "ISTRUZIONI PER REPARTI",
    "",
    ...departments.flatMap((dept) => [`• ${dept.label}`, sourceMessage, ""]),
    areas.length ? "AREE / ZONE COINVOLTE" : null,
    ...areas.map((area) => `- ${area.label}`),
    areas.length ? "" : null,
    "CRITICITA DA CONTROLLARE",
    ...criticalities.map((item) => `- ${item}`),
    "",
    "NOTE INTERNE",
    "Creato da Nora solo se il ristoratore conferma il salvataggio.",
  ]
    .filter((line) => line !== null && line !== undefined)
    .join("\n")
    .trim();

  return {
    requestId,
    serviceDate,
    title: "Bozza ordine di servizio da preventivo evento",
    message,
    departments,
    areas,
    criticalities,
    sourceMessage,
  };
}

function inquiryLine(row: EventInquiryLite) {
  const candidate = candidateFromInquiry(row, 1);
  const freshness = inquiryFreshnessLabel(row);
  const prefix = `- ${candidate.customer}: ${candidate.label}, ${candidate.dateLabel}${
    candidate.guests ? `, ${candidate.guests} persone` : ""
  }`;
  const missing = candidate.missingFields.length
    ? `, manca: ${candidate.missingFields.slice(0, 3).join(", ")}`
    : "";
  return `${prefix} (${candidate.statusLabel}, priorita ${candidate.priority}${
    freshness ? `, ${freshness}` : ""
  }${missing})`;
}

function buildQuotePacket(args: {
  row: EventInquiryLite;
  memoryHints?: EventQuoteMemoryHint[];
  tenantDepartments?: TenantDepartmentLike[] | null;
  tenantAreas?: TenantAreaLike[] | null;
}) {
  const row = args.row;
  const memoryHints = args.memoryHints || [];
  const missing = missingFields(row);
  const people = pax(row);
  const serviceDate = row.preferred_date || null;
  const serviceOrderPreparedAction = buildServiceOrderPreparedAction({
    row,
    memoryHints,
    tenantDepartments: args.tenantDepartments,
    tenantAreas: args.tenantAreas,
  });

  return {
    inquiryId: row.id,
    eventId: row.event_id,
    customer: {
      name: row.full_name,
      phone: row.phone,
      email: row.email,
    },
    event: {
      label: eventLabel(row),
      date: row.preferred_date,
      time: row.preferred_time,
      area: areaLabel(row) || null,
      guests: people || null,
      message: row.message,
    },
    draftCustomerMessage: buildCustomerDraft(row),
    missingFields: missing,
    fieldChecklist: fieldChecklist(row),
    priority: inquiryPriority(row),
    recommendedNextActions: recommendedQuoteActions(row),
    freshnessLabel: inquiryFreshnessLabel(row),
    memoryHints,
    serviceOrderPreparedAction,
    safeguards: [
      "prezzo finale da confermare",
      "disponibilita data da confermare",
      "allergeni e menu cliente da confermare",
      "invio esterno non automatico",
    ],
    serviceOrderHint: {
      shouldPrepareAfterQuoteConfirmation: true,
      serviceDate,
      source: "event_quote_engine",
      preparedActionRequestId: serviceOrderPreparedAction.requestId,
    },
  };
}

function buildSingleInquiryAnswer(args: {
  row: EventInquiryLite;
  memoryHints?: EventQuoteMemoryHint[];
  tenantDepartments?: TenantDepartmentLike[] | null;
  tenantAreas?: TenantAreaLike[] | null;
}) {
  const row = args.row;
  const memoryHints = args.memoryHints || [];
  const packet = buildQuotePacket(args);
  const missing = packet.missingFields as string[];
  const people = pax(row);
  const contact = [row.phone, row.email].filter(Boolean).join(" · ");
  const memoryLines = memoryHints.slice(0, 3).map(memoryHintLine);
  const serviceOrderPreparedAction = packet.serviceOrderPreparedAction as ReturnType<typeof buildServiceOrderPreparedAction>;
  const recommendedActions = packet.recommendedNextActions as string[];
  const priority = packet.priority as string;
  const freshness = packet.freshnessLabel as string | null;

  return [
    "Ho preparato il pacchetto preventivo dalla richiesta reale.",
    "",
    "Cliente:",
    `- ${row.full_name || "Nome da completare"}${contact ? ` · ${contact}` : ""}`,
    "",
    "Evento:",
    `- ${eventLabel(row)}`,
    `- ${fmtDate(row.preferred_date)} · ${fmtTime(row.preferred_time)}${
      people ? ` · ${people} persone` : ""
    }`,
    `- Priorita operativa: ${priority}${freshness ? `, ${freshness}` : ""}`,
    areaLabel(row) ? `- Area: ${areaLabel(row)}` : null,
    row.message ? `- Richiesta: ${row.message}` : "- Richiesta: da completare",
    memoryLines.length ? "" : null,
    memoryLines.length ? "Memoria operativa utile, da trattare come promemoria e non come regola:" : null,
    ...memoryLines,
    "",
    "Bozza messaggio cliente, non inviata:",
    buildCustomerDraft(row),
    "",
    "Da confermare prima di inviare:",
    "- prezzo finale;",
    "- disponibilita della data;",
    "- menu e allergeni visibili al cliente;",
    "- eventuale ordine di servizio interno.",
    missing.length ? "" : null,
    missing.length ? `Mi mancano ancora: ${missing.join(", ")}.` : null,
    "",
    "Prossime mosse consigliate:",
    ...recommendedActions.map((item) => `- ${item};`),
    "",
    "Bozza ordine di servizio interna:",
    `- pronta per ${serviceOrderPreparedAction.departments.map((dept) => dept.label).join(", ")};`,
    serviceOrderPreparedAction.areas.length
      ? `- area: ${serviceOrderPreparedAction.areas.map((area) => area.label).join(", ")};`
      : "- area: da confermare se serve;",
    '- la salvo negli Ordini di servizio solo se mi confermi dopo questa risposta.',
    "",
    "Ti apro la scheda evento: da li puoi lavorare il preventivo senza inviare nulla automaticamente.",
  ]
    .filter((line): line is string => line !== null)
    .join("\n");
}

function buildOverviewAnswer(rows: EventInquiryLite[]) {
  if (!rows.length) {
    return [
      "Non vedo preventivi o richieste evento aperte per questo ristorante.",
      "",
      "Se vuoi, apriamo Eventi per crearne una nuova o controllare l'archivio.",
    ].join("\n");
  }

  const newRows = rows.filter((row) => row.status === "new");
  const contactedRows = rows.filter((row) => row.status === "contacted");
  const first = rows[0];

  return [
    `Vedo ${rows.length} richieste evento aperte: ${newRows.length} da richiamare, ${contactedRows.length} in lavorazione.`,
    "",
    ...rows.slice(0, 6).map(inquiryLine),
    rows.length > 6 ? `- altre ${rows.length - 6} richieste nella pagina Eventi` : "",
    "",
    first
      ? `Prossima mossa: partirei da ${first.full_name || "la prima richiesta"} (${fmtDate(
          first.preferred_date,
        )}, ${pax(first) || "persone da definire"} persone).`
      : "Prossima mossa: aprire la lista richieste.",
    "Posso preparare il pacchetto preventivo su una richiesta precisa senza inviare nulla al cliente.",
  ]
    .filter(Boolean)
    .join("\n");
}

async function readOpenEventInquiries(args: {
  db: any;
  restaurantId: string;
}): Promise<EventInquiryLite[]> {
  const { data, error } = await args.db
    .from("event_inquiries")
    .select(EVENT_INQUIRY_SELECT)
    .eq("restaurant_id", args.restaurantId)
    .in("status", OPEN_QUOTE_STATUSES)
    .order("updated_at", { ascending: false })
    .limit(30);

  if (error) throw new Error(error.message || "event_inquiries_read_failed");

  return (Array.isArray(data) ? data : [])
    .map((row) => normalizeInquiry(row as Record<string, unknown>))
    .filter((row): row is EventInquiryLite => Boolean(row));
}

async function readEventQuoteMemoryHints(args: {
  db: any;
  restaurantId: string;
}): Promise<EventQuoteMemoryHint[]> {
  const { data, error } = await args.db
    .from("ops_memory_items")
    .select(EVENT_MEMORY_SELECT)
    .eq("restaurant_id", args.restaurantId)
    .in("kind", EVENT_MEMORY_KINDS)
    .order("created_at", { ascending: false })
    .limit(24);

  if (error) {
    console.warn("[nora event quote engine] memory hints read failed", error.message);
    return [];
  }

  const seen = new Set<string>();
  const hints: EventQuoteMemoryHint[] = [];
  for (const row of Array.isArray(data) ? data : []) {
    const hint = normalizeMemoryHint(row as Record<string, unknown>);
    if (!hint) continue;
    const key = normalizeText(`${hint.theme} ${hint.title} ${hint.summary || ""}`);
    if (seen.has(key)) continue;
    seen.add(key);
    hints.push(hint);
    if (hints.length >= 4) break;
  }

  return hints;
}

async function readTenantQuoteDepartments(args: {
  db: any;
  restaurantId: string;
  provided?: TenantDepartmentLike[] | null;
}): Promise<TenantDepartmentLike[]> {
  if (Array.isArray(args.provided)) return args.provided;

  const { data, error } = await args.db
    .from("ops_departments")
    .select("id,name,is_active,sort_order")
    .eq("restaurant_id", args.restaurantId)
    .eq("is_active", true)
    .order("sort_order", { ascending: true })
    .order("name", { ascending: true });

  if (error || !Array.isArray(data)) return [];

  return data.map((row: Record<string, unknown>) => ({
    id: compactText(row.id, 120) || null,
    label: compactText(row.name, 80),
  })).filter((row) => row.label);
}

async function readTenantQuoteAreas(args: {
  db: any;
  restaurantId: string;
  provided?: TenantAreaLike[] | null;
}): Promise<TenantAreaLike[]> {
  if (Array.isArray(args.provided)) return args.provided;

  const { data, error } = await args.db
    .from("restaurant_areas")
    .select("id,name")
    .eq("restaurant_id", args.restaurantId)
    .order("name", { ascending: true });

  if (error || !Array.isArray(data)) return [];

  return data.map((row: Record<string, unknown>) => ({
    id: compactText(row.id, 120) || null,
    label: compactText(row.name, 80),
  })).filter((row) => row.label);
}

function pickBestInquiry(rows: EventInquiryLite[], terms: string[]) {
  const scored = rows
    .map((row) => ({ row, score: scoreInquiry(row, terms) }))
    .sort((a, b) => b.score - a.score);

  const best = scored[0];
  if (!best) return null;
  if (!terms.length) return rows.length === 1 ? best.row : null;
  if (best.score <= 0) return null;

  const second = scored[1];
  if (second && second.score === best.score) {
    return null;
  }

  return best.row;
}

function matchingInquiries(rows: EventInquiryLite[], terms: string[]) {
  if (!terms.length) return [];
  return rows
    .map((row) => ({ row, score: scoreInquiry(row, terms) }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((item) => item.row);
}

function buildTargetSelectionAnswer(rows: EventInquiryLite[], terms: string[]) {
  const matches = matchingInquiries(rows, terms);
  const choices = (matches.length ? matches : rows).slice(0, 6);
  const candidates = choices.map((row, index) => candidateFromInquiry(row, index + 1));

  if (!rows.length) return buildOverviewAnswer(rows);

  return [
    matches.length
      ? "Ho trovato piu richieste evento compatibili. Per non preparare il preventivo sulla scheda sbagliata, dimmi quale devo usare."
      : "Non trovo una richiesta evento aperta con quelle parole. Ti mostro quelle aperte, cosi scegliamo quella giusta.",
    "",
    ...candidates.map(candidateLine),
    rows.length > choices.length ? `- altre ${rows.length - choices.length} richieste nella pagina Eventi` : "",
    "",
    'Puoi rispondere con "la seconda", il nome del cliente, telefono, data o qualche parola della richiesta.',
  ]
    .filter(Boolean)
    .join("\n");
}

function hasActiveEventQuoteCandidates(activeFlowData?: Record<string, unknown> | null) {
  const eventQuoteEngine = asRecord(activeFlowData?.eventQuoteEngine);
  const rawCandidates = eventQuoteEngine?.candidateInquiries;
  return Array.isArray(rawCandidates) && rawCandidates.length > 0;
}

function messageSelectsActiveEventQuoteCandidate(args: {
  message: string;
  activeFlowData?: Record<string, unknown> | null;
}) {
  return !!ordinalSelection(args.message) && hasActiveEventQuoteCandidates(args.activeFlowData);
}

function activeFlowCandidateSelection(args: {
  message: string;
  activeFlowData?: Record<string, unknown> | null;
  rows: EventInquiryLite[];
}) {
  const selectedIndex = ordinalSelection(args.message);
  if (!selectedIndex) return null;

  const eventQuoteEngine = asRecord(args.activeFlowData?.eventQuoteEngine);
  const rawCandidates = eventQuoteEngine?.candidateInquiries;
  if (!Array.isArray(rawCandidates)) return null;

  const selected = rawCandidates
    .map((item) => asRecord(item))
    .find((item) => Number(item?.index) === selectedIndex);
  const inquiryId = compactText(selected?.inquiryId, 120);
  if (!inquiryId) return null;

  return args.rows.find((row) => row.id === inquiryId) || null;
}

export async function handleEventQuoteEngineReply(args: {
  message: string;
  db: any | null;
  restaurantId?: string | null;
  tenantDepartments?: TenantDepartmentLike[] | null;
  tenantAreas?: TenantAreaLike[] | null;
  activeFlowData?: Record<string, unknown> | null;
}): Promise<EventQuoteEngineReply | null> {
  if (
    !shouldHandleEventQuoteEngine(args.message) &&
    !messageSelectsActiveEventQuoteCandidate({
      message: args.message,
      activeFlowData: args.activeFlowData,
    })
  ) {
    return null;
  }

  const restaurantId = compactText(args.restaurantId, 120);
  if (!restaurantId || !isUuid(restaurantId)) {
    return {
      answer:
        "Posso preparare un preventivo evento solo quando il ristorante e selezionato in modo sicuro.",
      action: { type: "none" },
      flowData: {
        topic: "event_quote_engine",
        operatingContextDomain: "events",
        operatingContextStep: 1,
        writeApplied: false,
      },
      meta: {
        eventQuoteEngine: {
          attempted: true,
          ok: false,
          reason: "missing_restaurant_id",
        },
      },
    };
  }

  if (!args.db) {
    return {
      answer:
        "Non preparo preventivi se non riesco a leggere le richieste evento in modo sicuro. Meglio fermarsi che usare dati incompleti.",
      action: { type: "none" },
      flowData: {
        topic: "event_quote_engine",
        operatingContextDomain: "events",
        operatingContextStep: 1,
        writeApplied: false,
      },
      meta: {
        eventQuoteEngine: {
          attempted: true,
          ok: false,
          reason: "missing_db",
        },
      },
    };
  }

  try {
    const [rows, memoryHints, tenantDepartments, tenantAreas] = await Promise.all([
      readOpenEventInquiries({
        db: args.db,
        restaurantId,
      }),
      readEventQuoteMemoryHints({
        db: args.db,
        restaurantId,
      }),
      readTenantQuoteDepartments({
        db: args.db,
        restaurantId,
        provided: args.tenantDepartments,
      }),
      readTenantQuoteAreas({
        db: args.db,
        restaurantId,
        provided: args.tenantAreas,
      }),
    ]);
    const terms = searchTerms(args.message);
    const overview = wantsOverview(args.message);
    const selectedFromActiveChoice = activeFlowCandidateSelection({
      message: args.message,
      activeFlowData: args.activeFlowData,
      rows,
    });
    const selected = overview ? null : selectedFromActiveChoice || pickBestInquiry(rows, terms);

    if (!selected) {
      const answer = overview || !terms.length
        ? buildOverviewAnswer(rows)
        : buildTargetSelectionAnswer(rows, terms);
      const candidateRows = matchingInquiries(rows, terms);
      const choices = (candidateRows.length ? candidateRows : rows).slice(0, 6);
      const candidateInquiries = choices.map((row, index) =>
        candidateFromInquiry(row, index + 1),
      );
      return {
        answer,
        action: { type: "navigate", target: "/admin/events/inquiries" },
        flowData: {
          topic: "event_quote_engine",
          operatingContextDomain: "events",
          operatingContextStep: 2,
          eventQuoteEngine: {
            mode: overview || !terms.length ? "overview" : "needs_target",
            openCount: rows.length,
            searchTerms: terms,
            candidateCount: candidateRows.length,
            candidateInquiries,
            memoryHintsCount: memoryHints.length,
            writeApplied: false,
            externalSendApplied: false,
          },
        },
        meta: {
          eventQuoteEngine: {
            attempted: true,
            ok: true,
            mode: overview || !terms.length ? "overview" : "needs_target",
            selectedInquiryId: null,
            openCount: rows.length,
            searchTerms: terms,
            candidateCount: matchingInquiries(rows, terms).length,
            memoryHintsCount: memoryHints.length,
          },
        },
      };
    }

    const packet = buildQuotePacket({
      row: selected,
      memoryHints,
      tenantDepartments,
      tenantAreas,
    });
    const target = `/admin/events/manage/${encodeURIComponent(selected.id)}`;

    return {
      answer: buildSingleInquiryAnswer({
        row: selected,
        memoryHints,
        tenantDepartments,
        tenantAreas,
      }),
      action: { type: "navigate", target },
      flowData: {
        topic: "event_quote_engine",
        operatingContextDomain: "events",
        operatingContextStep: 3,
        serviceOrderPreparedAction: packet.serviceOrderPreparedAction,
        eventQuoteEngine: {
          mode: "quote_packet",
          inquiryId: selected.id,
          target,
          quotePacket: packet,
          writeApplied: false,
          externalSendApplied: false,
          requiresConfirmation: [
            "prezzo finale",
            "disponibilita data",
            "allergeni/menu cliente",
            "invio al cliente",
            "ordine di servizio interno",
          ],
        },
        eventQuoteServiceOrderDraft: {
          prepared: true,
          source: "event_quote_engine",
          saveRequiresConfirmation: true,
          tenantDepartmentCount: normalizeTenantDepartments(tenantDepartments).length,
          tenantAreaCount: normalizeTenantAreas(tenantAreas).length,
          memoryHintsCount: memoryHints.length,
        },
      },
      meta: {
        eventQuoteEngine: {
          attempted: true,
          ok: true,
          mode: "quote_packet",
          selectedInquiryId: selected.id,
          missingFields: packet.missingFields,
          memoryHintsCount: memoryHints.length,
          serviceOrderDraftPrepared: true,
          writeApplied: false,
          externalSendApplied: false,
        },
      },
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "event_quote_engine_failed";
    console.warn("[nora event quote engine] read failed", message);

    return {
      answer:
        "Non riesco a leggere le richieste evento in modo sicuro adesso. Non ho preparato preventivi, non ho cambiato stati e non ho inviato nulla.",
      action: { type: "none" },
      flowData: {
        topic: "event_quote_engine",
        operatingContextDomain: "events",
        operatingContextStep: 1,
        writeApplied: false,
      },
      meta: {
        eventQuoteEngine: {
          attempted: true,
          ok: false,
          reason: "read_failed",
        },
      },
    };
  }
}
