// app/api/assistant_v7/assistant_operating_context.ts
// Lettura operativa leggera del ristorante prima della risposta di Nora.
// V1: menu, staff, prenotazioni, eventi, HACCP.

import { supabaseAdmin } from "@/lib/supabaseAdmin";

export type OperatingContextDomain =
  | "menu"
  | "staff"
  | "reservations"
  | "events"
  | "haccp"
  | "reorders"
  | "customers"
  | "service"
  | "generic";

export interface AssistantOperatingContext {
  domain: OperatingContextDomain;
  confidence: number;
  dataSourcesUsed: string[];
  missingData: string[];
  contextText: string;
  suggestedNextAction: string;
  shouldAskOneQuestion: boolean;
  oneUsefulQuestion: string | null;
}

type SupabaseMaybe = ReturnType<typeof supabaseAdmin>;

type AnyRow = Record<string, unknown>;

const EMPTY_CONTEXT: AssistantOperatingContext = {
  domain: "generic",
  confidence: 0.1,
  dataSourcesUsed: [],
  missingData: [],
  contextText: "",
  suggestedNextAction: "",
  shouldAskOneQuestion: false,
  oneUsefulQuestion: null,
};

function safeText(input: unknown): string {
  return String(input || "")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s+:-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function getLocalISODate(d: Date = new Date()): string {
  const tzOffsetMs = d.getTimezoneOffset() * 60_000;
  const local = new Date(d.getTime() - tzOffsetMs);
  return local.toISOString().slice(0, 10);
}

function asString(value: unknown): string {
  return String(value || "").trim();
}

function asNumber(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  const parsed = Number(String(value || "").replace(",", "."));
  return Number.isFinite(parsed) ? parsed : 0;
}

function pickDate(row: AnyRow): string {
  const candidates = [
    row.date,
    row.reservation_date,
    row.booking_date,
    row.day,
    row.service_date,
    row.created_at,
    row.updated_at,
  ];

  for (const candidate of candidates) {
    const value = asString(candidate);
    if (!value) continue;
    const match = value.match(/\d{4}-\d{2}-\d{2}/);
    if (match?.[0]) return match[0];
  }

  return "";
}

function pickStatus(row: AnyRow): string {
  return safeText(
    row.status ||
      row.state ||
      row.reservation_status ||
      row.inquiry_status ||
      row.confirmation_status ||
      "",
  );
}

function pickGuestCount(row: AnyRow): number {
  return (
    asNumber(row.pax) ||
    asNumber(row.guests) ||
    asNumber(row.people) ||
    asNumber(row.covers) ||
    asNumber(row.party_size) ||
    asNumber(row.num_people) ||
    0
  );
}

function pickArea(row: AnyRow): string {
  return (
    asString(row.area_name) ||
    asString(row.area) ||
    asString(row.restaurant_area_name) ||
    asString(row.name) ||
    asString(row.area_id) ||
    ""
  );
}

function detectOperatingDomain(message: string): {
  domain: OperatingContextDomain;
  confidence: number;
} {
  const text = safeText(message);

  if (!text) return { domain: "generic", confidence: 0.1 };

  const hasAny = (words: string[]) => words.some((word) => text.includes(word));

  if (
    hasAny([
      "menu",
      "menù",
      "carta",
      "piatti",
      "proposta weekend",
      "proposta pranzo",
      "proposta cena",
      "degustazione",
      "antipasti",
      "primi",
      "secondi",
      "dolci",
      "bevande",
      "vini",
    ])
  ) {
    return { domain: "menu", confidence: 0.88 };
  }

  if (
    hasAny([
      "staff",
      "personale",
      "turno",
      "turni",
      "cameriere",
      "camerieri",
      "cucina",
      "barista",
      "responsabile",
      "copertura",
      "manca una persona",
      "manca personale",
      "siamo corti",
      "sottorganico",
    ])
  ) {
    return { domain: "staff", confidence: 0.84 };
  }

  if (
    hasAny([
      "prenotazione",
      "prenotazioni",
      "prenotati",
      "coperti",
      "tavolo",
      "tavoli",
      "sala",
      "area",
      "check in",
      "cliente prenotato",
    ])
  ) {
    return { domain: "reservations", confidence: 0.82 };
  }

  if (
    hasAny([
      "evento",
      "eventi",
      "festa",
      "feste",
      "preventivo",
      "preventivi",
      "compleanno",
      "battesimo",
      "cresima",
      "laurea",
      "matrimonio",
      "richiesta evento",
    ])
  ) {
    return { domain: "events", confidence: 0.82 };
  }

  if (
    hasAny([
      "haccp",
      "frigo",
      "frigorifero",
      "temperatura",
      "temperature",
      "reparto",
      "reparti",
      "non conforme",
      "pulizia",
      "sanificazione",
      "controllo haccp",
    ])
  ) {
    return { domain: "haccp", confidence: 0.84 };
  }

  if (
    hasAny([
      "riordino",
      "riordini",
      "ordine reparto",
      "ordini reparto",
      "magazzino",
      "articolo",
      "articoli",
      "scorta",
      "scorte",
    ])
  ) {
    return { domain: "reorders", confidence: 0.74 };
  }

  if (
    hasAny([
      "cliente",
      "clienti",
      "rubrica",
      "telefono cliente",
      "storico cliente",
      "paola",
    ])
  ) {
    return { domain: "customers", confidence: 0.68 };
  }

  if (
    hasAny([
      "inizio servizio",
      "fine servizio",
      "servizio",
      "briefing",
      "debrief",
      "apertura",
      "chiusura",
    ])
  ) {
    return { domain: "service", confidence: 0.66 };
  }

  return { domain: "generic", confidence: 0.25 };
}

async function safeSelect(args: {
  sb: SupabaseMaybe;
  table: string;
  restaurantId: string;
  limit?: number;
}): Promise<{
  rows: AnyRow[];
  used: boolean;
  missing: string | null;
}> {
  const sb = args.sb;

  if (!sb) {
    return {
      rows: [],
      used: false,
      missing: `${args.table}: collegamento dati non disponibile`,
    };
  }

  try {
    const query = sb
      .from(args.table)
      .select("*")
      .eq("restaurant_id", args.restaurantId)
      .limit(args.limit ?? 80);

    const { data, error } = await query;

    if (error) {
      return {
        rows: [],
        used: false,
        missing: `${args.table}: dati non leggibili`,
      };
    }

    return {
      rows: Array.isArray(data) ? (data as AnyRow[]) : [],
      used: true,
      missing: null,
    };
  } catch {
    return {
      rows: [],
      used: false,
      missing: `${args.table}: dati non leggibili`,
    };
  }
}

function filterRowsForToday(rows: AnyRow[], today: string): AnyRow[] {
  return rows.filter((row) => pickDate(row) === today);
}

function countByStatus(rows: AnyRow[]): Record<string, number> {
  return rows.reduce<Record<string, number>>((acc, row) => {
    const status = pickStatus(row) || "senza stato";
    acc[status] = (acc[status] || 0) + 1;
    return acc;
  }, {});
}

function formatStatusSummary(statuses: Record<string, number>): string {
  const entries = Object.entries(statuses)
    .filter(([, count]) => count > 0)
    .slice(0, 5);

  if (!entries.length) return "";

  return entries.map(([status, count]) => `${status}: ${count}`).join(", ");
}

function summarizeReservations(rows: AnyRow[]): {
  count: number;
  pax: number;
  areas: string[];
  statusSummary: string;
} {
  const count = rows.length;
  const pax = rows.reduce((sum, row) => sum + pickGuestCount(row), 0);
  const areas = Array.from(
    new Set(rows.map(pickArea).filter((area) => area && !area.includes("-"))),
  ).slice(0, 6);

  return {
    count,
    pax,
    areas,
    statusSummary: formatStatusSummary(countByStatus(rows)),
  };
}

function buildMenuContext(): AssistantOperatingContext {
  return {
    domain: "menu",
    confidence: 0.88,
    dataSourcesUsed: [],
    missingData: ["menu salvati non confermati nell'inventario attuale"],
    contextText:
      "Non risultano ancora menu salvati nel sistema. Nora può comunque preparare una proposta partendo dal tipo di menu richiesto.",
    suggestedNextAction:
      "Chiedere una sola scelta sul tipo di menu da preparare.",
    shouldAskOneQuestion: true,
    oneUsefulQuestion:
      "Non trovo ancora menu salvati nel sistema. Lo preparo per carta del ristorante, evento o proposta weekend?",
  };
}

async function buildStaffContext(args: {
  sb: SupabaseMaybe;
  restaurantId: string;
  today: string;
  confidence: number;
}): Promise<AssistantOperatingContext> {
  const [staffAllocation, reservations, members] = await Promise.all([
    safeSelect({
      sb: args.sb,
      table: "staff_allocation",
      restaurantId: args.restaurantId,
      limit: 80,
    }),
    safeSelect({
      sb: args.sb,
      table: "reservations",
      restaurantId: args.restaurantId,
      limit: 160,
    }),
    safeSelect({
      sb: args.sb,
      table: "restaurant_members",
      restaurantId: args.restaurantId,
      limit: 80,
    }),
  ]);

  const missingData = [
    staffAllocation.missing,
    reservations.missing,
    members.missing,
  ].filter(Boolean) as string[];

  const dataSourcesUsed = [
    staffAllocation.used ? "staff_allocation" : "",
    reservations.used ? "reservations" : "",
    members.used ? "restaurant_members" : "",
  ].filter(Boolean);

  const todayReservations = filterRowsForToday(reservations.rows, args.today);
  const reservationSummary = summarizeReservations(todayReservations);

  const staffRowsToday = filterRowsForToday(staffAllocation.rows, args.today);
  const plannedStaff = staffRowsToday.length || staffAllocation.rows.length;

  const memberCount = members.rows.length;

  const contextParts: string[] = [];

  if (reservationSummary.count > 0) {
    contextParts.push(
      `Oggi risultano ${reservationSummary.count} prenotazioni per circa ${reservationSummary.pax} coperti.`,
    );
  }

  if (reservationSummary.areas.length > 0) {
    contextParts.push(`Aree coinvolte: ${reservationSummary.areas.join(", ")}.`);
  }

  if (plannedStaff > 0) {
    contextParts.push(
      `Sono presenti ${plannedStaff} righe di copertura staff leggibili.`,
    );
  }

  if (memberCount > 0) {
    contextParts.push(`In rubrica interna risultano ${memberCount} persone.`);
  }

  if (!contextParts.length) {
    contextParts.push(
      "Non trovo ancora dati sufficienti su copertura staff e carico del giorno.",
    );
  }

  return {
    domain: "staff",
    confidence: args.confidence,
    dataSourcesUsed,
    missingData,
    contextText: contextParts.join(" "),
    suggestedNextAction:
      reservationSummary.count > 0
        ? "Valutare copertura staff rispetto ai coperti previsti e indicare una priorità operativa."
        : "Chiedere il servizio o il giorno da organizzare, senza inventare turni.",
    shouldAskOneQuestion: reservationSummary.count === 0 && plannedStaff === 0,
    oneUsefulQuestion:
      reservationSummary.count === 0 && plannedStaff === 0
        ? "Per quale servizio vuoi organizzare lo staff: pranzo, cena o evento?"
        : null,
  };
}

async function buildReservationsContext(args: {
  sb: SupabaseMaybe;
  restaurantId: string;
  today: string;
  confidence: number;
}): Promise<AssistantOperatingContext> {
  const [reservations, areas] = await Promise.all([
    safeSelect({
      sb: args.sb,
      table: "reservations",
      restaurantId: args.restaurantId,
      limit: 180,
    }),
    safeSelect({
      sb: args.sb,
      table: "restaurant_areas",
      restaurantId: args.restaurantId,
      limit: 80,
    }),
  ]);

  const missingData = [reservations.missing, areas.missing].filter(
    Boolean,
  ) as string[];

  const dataSourcesUsed = [
    reservations.used ? "reservations" : "",
    areas.used ? "restaurant_areas" : "",
  ].filter(Boolean);

  const todayReservations = filterRowsForToday(reservations.rows, args.today);
  const summary = summarizeReservations(todayReservations);

  const contextParts: string[] = [];

  if (summary.count > 0) {
    contextParts.push(
      `Oggi risultano ${summary.count} prenotazioni per circa ${summary.pax} coperti.`,
    );
  } else if (reservations.rows.length > 0) {
    contextParts.push(
      "Trovo prenotazioni nel sistema, ma non ho un riepilogo certo per oggi.",
    );
  } else {
    contextParts.push("Non trovo prenotazioni leggibili per oggi.");
  }

  if (summary.areas.length > 0) {
    contextParts.push(`Aree interessate: ${summary.areas.join(", ")}.`);
  }

  if (summary.statusSummary) {
    contextParts.push(`Stati: ${summary.statusSummary}.`);
  }

  if (areas.rows.length > 0) {
    contextParts.push(`Aree configurate: ${areas.rows.length}.`);
  }

  return {
    domain: "reservations",
    confidence: args.confidence,
    dataSourcesUsed,
    missingData,
    contextText: contextParts.join(" "),
    suggestedNextAction:
      summary.count > 0
        ? "Rispondere partendo dal carico reale delle prenotazioni."
        : "Chiedere quale giorno o servizio controllare.",
    shouldAskOneQuestion: summary.count === 0,
    oneUsefulQuestion:
      summary.count === 0
        ? "Vuoi che guardi oggi, domani o una data precisa?"
        : null,
  };
}

async function buildEventsContext(args: {
  sb: SupabaseMaybe;
  restaurantId: string;
  confidence: number;
}): Promise<AssistantOperatingContext> {
  const inquiries = await safeSelect({
    sb: args.sb,
    table: "event_inquiries",
    restaurantId: args.restaurantId,
    limit: 80,
  });

  const statuses = countByStatus(inquiries.rows);
  const statusSummary = formatStatusSummary(statuses);

  const contextParts: string[] = [];

  if (inquiries.rows.length > 0) {
    contextParts.push(
      `Trovo ${inquiries.rows.length} richieste evento o preventivo leggibili.`,
    );
  } else {
    contextParts.push("Non trovo richieste evento leggibili in questo momento.");
  }

  if (statusSummary) {
    contextParts.push(`Stati principali: ${statusSummary}.`);
  }

  return {
    domain: "events",
    confidence: args.confidence,
    dataSourcesUsed: inquiries.used ? ["event_inquiries"] : [],
    missingData: inquiries.missing ? [inquiries.missing] : [],
    contextText: contextParts.join(" "),
    suggestedNextAction:
      inquiries.rows.length > 0
        ? "Rispondere collegando menu, proposta o preventivo alle richieste evento esistenti."
        : "Chiedere che tipo di evento o proposta va preparata.",
    shouldAskOneQuestion: inquiries.rows.length === 0,
    oneUsefulQuestion:
      inquiries.rows.length === 0
        ? "Che tipo di evento vuoi preparare: festa, compleanno, cerimonia o proposta aziendale?"
        : null,
  };
}

async function buildHaccpContext(args: {
  sb: SupabaseMaybe;
  restaurantId: string;
  today: string;
  confidence: number;
}): Promise<AssistantOperatingContext> {
  const [deliveries, memory] = await Promise.all([
    safeSelect({
      sb: args.sb,
      table: "ops_haccp_deliveries",
      restaurantId: args.restaurantId,
      limit: 100,
    }),
    safeSelect({
      sb: args.sb,
      table: "ops_memory_items",
      restaurantId: args.restaurantId,
      limit: 120,
    }),
  ]);

  const haccpMemoryKinds = new Set([
    "haccp_alert",
    "haccp_followup",
    "haccp_override",
  ]);

  const haccpMemory = memory.rows.filter((row) =>
    haccpMemoryKinds.has(asString(row.kind)),
  );

  const todayDeliveries = filterRowsForToday(deliveries.rows, args.today);

  const contextParts: string[] = [];

  if (todayDeliveries.length > 0) {
    contextParts.push(`Oggi risultano ${todayDeliveries.length} invii HACCP.`);
  } else if (deliveries.rows.length > 0) {
    contextParts.push(
      "Trovo invii HACCP recenti, ma non ho un riepilogo certo per oggi.",
    );
  } else {
    contextParts.push("Non trovo invii HACCP leggibili per oggi.");
  }

  if (haccpMemory.length > 0) {
    contextParts.push(
      `Sono presenti ${haccpMemory.length} segnali HACCP in memoria operativa.`,
    );
  }

  return {
    domain: "haccp",
    confidence: args.confidence,
    dataSourcesUsed: [
      deliveries.used ? "ops_haccp_deliveries" : "",
      memory.used ? "ops_memory_items" : "",
    ].filter(Boolean),
    missingData: [deliveries.missing, memory.missing].filter(Boolean) as string[],
    contextText: contextParts.join(" "),
    suggestedNextAction:
      todayDeliveries.length > 0 || haccpMemory.length > 0
        ? "Rispondere partendo da invii e segnali HACCP disponibili."
        : "Chiedere il reparto o il controllo da verificare.",
    shouldAskOneQuestion: todayDeliveries.length === 0 && haccpMemory.length === 0,
    oneUsefulQuestion:
      todayDeliveries.length === 0 && haccpMemory.length === 0
        ? "Vuoi controllare temperature, pulizie o follow-up aperti?"
        : null,
  };
}

export async function buildAssistantOperatingContext(args: {
  message: string;
  restaurantId?: string | null;
}): Promise<AssistantOperatingContext> {
  const detected = detectOperatingDomain(args.message);
  const restaurantId = asString(args.restaurantId);

  if (detected.domain === "generic") {
    return {
      ...EMPTY_CONTEXT,
      domain: detected.domain,
      confidence: detected.confidence,
    };
  }

  if (detected.domain === "menu") {
    return buildMenuContext();
  }

  if (!restaurantId) {
    return {
      domain: detected.domain,
      confidence: detected.confidence,
      dataSourcesUsed: [],
      missingData: ["ristorante non identificato"],
      contextText:
        "Non posso leggere i dati del ristorante perché manca il riferimento del locale.",
      suggestedNextAction:
        "Rispondere con prudenza e chiedere un solo dettaglio operativo.",
      shouldAskOneQuestion: true,
      oneUsefulQuestion:
        "Dimmi per quale giorno o servizio vuoi preparare il lavoro.",
    };
  }

  const sb = supabaseAdmin();
  const today = getLocalISODate();

  if (detected.domain === "staff") {
    return buildStaffContext({
      sb,
      restaurantId,
      today,
      confidence: detected.confidence,
    });
  }

  if (detected.domain === "reservations") {
    return buildReservationsContext({
      sb,
      restaurantId,
      today,
      confidence: detected.confidence,
    });
  }

  if (detected.domain === "events") {
    return buildEventsContext({
      sb,
      restaurantId,
      confidence: detected.confidence,
    });
  }

  if (detected.domain === "haccp") {
    return buildHaccpContext({
      sb,
      restaurantId,
      today,
      confidence: detected.confidence,
    });
  }

  return {
    domain: detected.domain,
    confidence: detected.confidence,
    dataSourcesUsed: [],
    missingData: ["lettura specifica non ancora attiva in questa versione"],
    contextText: "",
    suggestedNextAction: "",
    shouldAskOneQuestion: false,
    oneUsefulQuestion: null,
  };
}

export function buildOperatingContextLocalReply(
  operatingContext: AssistantOperatingContext,
): string | null {
  if (
    operatingContext.domain === "menu" &&
    operatingContext.shouldAskOneQuestion &&
    operatingContext.oneUsefulQuestion
  ) {
    return operatingContext.oneUsefulQuestion;
  }

  if (
    operatingContext.domain === "staff" &&
    operatingContext.contextText &&
    operatingContext.shouldAskOneQuestion &&
    operatingContext.oneUsefulQuestion
  ) {
    return `${operatingContext.contextText}\n\n${operatingContext.oneUsefulQuestion}`;
  }

  return null;
}

export function buildOperatingContextBrainLead(
  operatingContext: AssistantOperatingContext,
): string {
  if (!operatingContext.contextText) return "";

  const parts = [
    `Contesto operativo letto prima della risposta: ${operatingContext.contextText}`,
  ];

  if (operatingContext.suggestedNextAction) {
    parts.push(`Direzione utile: ${operatingContext.suggestedNextAction}`);
  }

  if (operatingContext.oneUsefulQuestion) {
    parts.push(`Domanda utile, se serve: ${operatingContext.oneUsefulQuestion}`);
  }

  return parts.join("\n");
}