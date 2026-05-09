// app/api/assistant_v7/assistant_operating_context.ts
// Lettura dati rapida del locale prima della risposta di Nora.
// Non è un secondo cervello: rispetta Intention Core, planner staff,
// guard food cost/menu e corsie già vive.

import { supabaseAdmin } from "@/lib/supabaseAdmin";
import {
  buildNoraIntentionCoreDecision,
  type NoraIntentionCoreDecision,
  type NoraIntentionCoreDomain,
} from "./assistant_nora_intention_core";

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
  intention?: {
    detected: boolean;
    kind: string;
    domain: string;
    goalLabel: string;
    regulated: boolean;
    needsSources: boolean;
    missingSlots: string[];
    reason: string;
  };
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

const LABOR_OR_LEGAL_DOMAINS: NoraIntentionCoreDomain[] = [
  "labor_ccnl",
  "privacy_legal",
  "public_exercise_compliance",
];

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
    row.shift_date,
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
    asNumber(row.adults) + asNumber(row.children) ||
    asNumber(row.guests_adults) + asNumber(row.guests_children) ||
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

function readIntentionSnapshot(intention: NoraIntentionCoreDecision) {
  return {
    detected: intention.detected,
    kind: intention.kind,
    domain: intention.domain,
    goalLabel: intention.goalLabel,
    regulated: intention.regulated,
    needsSources: intention.needsSources,
    missingSlots: intention.missingSlots,
    reason: intention.reason,
  };
}

function mapIntentionDomainToOperatingDomain(
  domain: NoraIntentionCoreDomain,
): OperatingContextDomain | null {
  if (domain === "food_cost_menu") return "menu";
  if (domain === "staff") return "staff";
  if (domain === "reservations") return "reservations";
  if (domain === "customers") return "customers";
  if (domain === "haccp_food_safety") return "haccp";
  if (domain === "hospitality_service") return "service";
  if (domain === "restaurant_operations") return "service";
  if (domain === "wepax_system") return "generic";
  if (domain === "general") return null;

  if (LABOR_OR_LEGAL_DOMAINS.includes(domain)) {
    return "generic";
  }

  return null;
}
function isMixedServiceEmploymentBoundaryMessage(message: string): boolean {
  const text = safeText(message);
  if (!text) return false;

  const hasHiringSignal = [
    "assumo",
    "assumere",
    "assunzione",
    "assumiamo",
    "prendo",
    "prendere",
    "provo",
    "metto in prova",
  ].some((word) => text.includes(word));

  const hasRestaurantFigure = [
    "cameriere",
    "cameriera",
    "responsabile",
    "capo sala",
    "caposala",
    "barista",
    "cuoco",
    "commis",
    "runner",
    "sala",
  ].some((word) => text.includes(word));

  const hasOperationalMoment = [
    "stasera",
    "oggi",
    "servizio",
    "cena",
    "pranzo",
    "turno",
    "tu cosa faresti",
    "cosa faresti",
  ].some((word) => text.includes(word));

  const hasPayrollOrContractRequest = [
    "ccnl",
    "contratto",
    "livello ccnl",
    "netto",
    "lordo",
    "busta paga",
    "paga",
    "quanto gli do",
    "quanto pago",
    "costo azienda",
    "40 ore",
    "30 ore",
    "20 ore",
    "contributi",
  ].some((word) => text.includes(word));

  return (
    hasHiringSignal &&
    hasRestaurantFigure &&
    hasOperationalMoment &&
    !hasPayrollOrContractRequest
  );
}
function detectOperatingDomainFromMessage(message: string): {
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
      "food cost",
      "margine",
      "margini",
      "ricetta",
      "ricette",
      "grammatura",
      "grammature",
      "antipasti",
      "primi",
      "secondi",
      "dolci",
      "bevande",
      "vini",
    ])
  ) {
    return { domain: "menu", confidence: 0.82 };
  }

  if (
    hasAny([
      "staff",
      "personale",
      "turno",
      "turni",
      "squadra",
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
    return { domain: "staff", confidence: 0.8 };
  }

  if (
    hasAny([
      "prenotazione",
      "prenotazioni",
      "prenotati",
      "coperti",
      "tavolo",
      "tavoli",
      "area",
      "check in",
      "cliente prenotato",
    ])
  ) {
    return { domain: "reservations", confidence: 0.78 };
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
    return { domain: "events", confidence: 0.78 };
  }

  if (
    hasAny([
      "haccp",
      "frigo",
      "frigorifero",
      "temperatura",
      "temperature",
      "non conforme",
      "pulizia",
      "sanificazione",
      "controllo haccp",
    ])
  ) {
    return { domain: "haccp", confidence: 0.8 };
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
    return { domain: "reorders", confidence: 0.72 };
  }

  if (
    hasAny([
      "cliente",
      "clienti",
      "rubrica",
      "telefono cliente",
      "storico cliente",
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
    return { domain: "service", confidence: 0.68 };
  }

  return { domain: "generic", confidence: 0.25 };
}

function detectOperatingDomain(args: {
  message: string;
  intention: NoraIntentionCoreDecision;
}): {
  domain: OperatingContextDomain;
  confidence: number;
} {
  if (args.intention.detected) {
    const mapped = mapIntentionDomainToOperatingDomain(args.intention.domain);

    if (mapped) {
      const confidence =
        args.intention.domain === "general" || mapped === "generic" ? 0.35 : 0.9;

      return {
        domain: mapped,
        confidence,
      };
    }
  }

  return detectOperatingDomainFromMessage(args.message);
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

function buildMenuContext(args: {
  intention: NoraIntentionCoreDecision;
}): AssistantOperatingContext {
  const missingSlots = args.intention.missingSlots.length
    ? args.intention.missingSlots
    : ["menu salvati non presenti nella base operativa attuale"];

  const isFoodCost = args.intention.kind === "food_cost";

  return {
    domain: "menu",
    confidence: 0.9,
    dataSourcesUsed: [],
    missingData: missingSlots,
    contextText: isFoodCost
      ? "Non risultano ancora dati menu/ricette salvati su cui calcolare food cost. Nora può preparare struttura e metodo, ma non deve inventare ingredienti, grammature, costi o margini."
      : "Non risultano ancora menu salvati nel sistema. Nora può comunque preparare una proposta partendo dal tipo di menu richiesto.",
    suggestedNextAction: isFoodCost
      ? "Dare una struttura utile e chiedere il dato bloccante per calcolare davvero."
      : "Chiedere una sola scelta sul tipo di menu da preparare.",
    shouldAskOneQuestion: true,
    oneUsefulQuestion: isFoodCost
      ? "Mi dai ingredienti, grammature e costo di acquisto, oppure vuoi prima impostare solo la struttura del menu?"
      : "Non trovo ancora menu salvati nel sistema. Lo preparo per carta del ristorante, evento o proposta weekend?",
    intention: readIntentionSnapshot(args.intention),
  };
}

async function buildStaffContext(args: {
  sb: SupabaseMaybe;
  restaurantId: string;
  today: string;
  confidence: number;
  intention: NoraIntentionCoreDecision;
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
      `Sono presenti ${plannedStaff} righe di copertura personale leggibili.`,
    );
  }

  if (memberCount > 0) {
    contextParts.push(`Sono leggibili ${memberCount} persone del locale.`);
  }

  if (!contextParts.length) {
    contextParts.push(
      "Non trovo ancora dati sufficienti su copertura personale e carico del giorno.",
    );
  }

  return {
    domain: "staff",
    confidence: args.confidence,
    dataSourcesUsed,
    missingData,
    contextText: contextParts.join(" "),
    suggestedNextAction:
      reservationSummary.count > 0 || plannedStaff > 0
        ? "Usare questi dati solo come lettura rapida: non inventare turni e non promuovere figure non adatte a responsabili."
        : "Chiedere il servizio o il giorno da organizzare, senza inventare turni.",
    shouldAskOneQuestion: reservationSummary.count === 0 && plannedStaff === 0,
    oneUsefulQuestion:
      reservationSummary.count === 0 && plannedStaff === 0
        ? "Per quale servizio vuoi organizzare la squadra: pranzo, cena o evento?"
        : null,
    intention: readIntentionSnapshot(args.intention),
  };
}

async function buildReservationsContext(args: {
  sb: SupabaseMaybe;
  restaurantId: string;
  today: string;
  confidence: number;
  intention: NoraIntentionCoreDecision;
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
    intention: readIntentionSnapshot(args.intention),
  };
}

async function buildEventsContext(args: {
  sb: SupabaseMaybe;
  restaurantId: string;
  confidence: number;
  intention: NoraIntentionCoreDecision;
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
        ? "Collegare menu, proposta o preventivo alle richieste evento esistenti quando pertinenti."
        : "Chiedere che tipo di evento o proposta va preparata.",
    shouldAskOneQuestion: inquiries.rows.length === 0,
    oneUsefulQuestion:
      inquiries.rows.length === 0
        ? "Che tipo di evento vuoi preparare: festa, compleanno, cerimonia o proposta aziendale?"
        : null,
    intention: readIntentionSnapshot(args.intention),
  };
}

async function buildHaccpContext(args: {
  sb: SupabaseMaybe;
  restaurantId: string;
  today: string;
  confidence: number;
  intention: NoraIntentionCoreDecision;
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
        ? "Rispondere partendo da invii e segnali HACCP disponibili, restando prudente sulle regole ufficiali se mancano fonti/procedure."
        : "Chiedere il reparto o il controllo da verificare.",
    shouldAskOneQuestion: todayDeliveries.length === 0 && haccpMemory.length === 0,
    oneUsefulQuestion:
      todayDeliveries.length === 0 && haccpMemory.length === 0
        ? "Vuoi controllare temperature, pulizie o follow-up aperti?"
        : null,
    intention: readIntentionSnapshot(args.intention),
  };
}

function buildGenericContext(args: {
  domain: OperatingContextDomain;
  confidence: number;
  intention: NoraIntentionCoreDecision;
}): AssistantOperatingContext {
  if (
    args.intention.detected &&
    LABOR_OR_LEGAL_DOMAINS.includes(args.intention.domain)
  ) {
    return {
      domain: "generic",
      confidence: 0.2,
      dataSourcesUsed: [],
      missingData: [],
      contextText: "",
      suggestedNextAction:
        "Lasciare la risposta alle corsie governate e prudenti già esistenti.",
      shouldAskOneQuestion: false,
      oneUsefulQuestion: null,
      intention: readIntentionSnapshot(args.intention),
    };
  }

  return {
    ...EMPTY_CONTEXT,
    domain: args.domain,
    confidence: args.confidence,
    intention: readIntentionSnapshot(args.intention),
  };
}

export async function buildAssistantOperatingContext(args: {
  message: string;
  restaurantId?: string | null;
}): Promise<AssistantOperatingContext> {
  const intention = buildNoraIntentionCoreDecision({
    userMessage: args.message,
  });

  if (isMixedServiceEmploymentBoundaryMessage(args.message)) {
    return {
      ...EMPTY_CONTEXT,
      domain: "generic",
      confidence: 0.15,
      suggestedNextAction:
        "Lasciare la risposta alla corsia operativa diretta già esistente: copertura prudente ora, contratto o costo solo se richiesti.",
      intention: readIntentionSnapshot(intention),
    };
  }

  const detected = detectOperatingDomain({
    message: args.message,
    intention,
  });

  const restaurantId = asString(args.restaurantId);

  if (detected.domain === "generic") {
    return buildGenericContext({
      domain: detected.domain,
      confidence: detected.confidence,
      intention,
    });
  }

  if (detected.domain === "menu") {
    return buildMenuContext({ intention });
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
      intention: readIntentionSnapshot(intention),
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
      intention,
    });
  }

  if (detected.domain === "reservations") {
    return buildReservationsContext({
      sb,
      restaurantId,
      today,
      confidence: detected.confidence,
      intention,
    });
  }

  if (detected.domain === "events") {
    return buildEventsContext({
      sb,
      restaurantId,
      confidence: detected.confidence,
      intention,
    });
  }

  if (detected.domain === "haccp") {
    return buildHaccpContext({
      sb,
      restaurantId,
      today,
      confidence: detected.confidence,
      intention,
    });
  }

  return {
    domain: detected.domain,
    confidence: detected.confidence,
    dataSourcesUsed: [],
    missingData: ["lettura dati rapida non ancora attiva per questo modulo"],
    contextText: "",
    suggestedNextAction: "",
    shouldAskOneQuestion: false,
    oneUsefulQuestion: null,
    intention: readIntentionSnapshot(intention),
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

  return null;
}

export function buildOperatingContextBrainLead(
  operatingContext: AssistantOperatingContext,
): string {
  if (!operatingContext.contextText) return "";

  const parts = [
    "DATI_RAPIDI_LOCALE_PER_NORA",
    `- Dominio operativo: ${operatingContext.domain}`,
    `- Lettura dati: ${operatingContext.contextText}`,
  ];

  if (operatingContext.dataSourcesUsed.length > 0) {
    parts.push(`- Fonti dati lette: ${operatingContext.dataSourcesUsed.join(", ")}`);
  }

  if (operatingContext.missingData.length > 0) {
    parts.push(`- Dati mancanti o non leggibili: ${operatingContext.missingData.join(", ")}`);
  }

  if (operatingContext.suggestedNextAction) {
    parts.push(`- Uso corretto: ${operatingContext.suggestedNextAction}`);
  }

  if (operatingContext.oneUsefulQuestion) {
    parts.push(`- Domanda unica utile se manca un dato bloccante: ${operatingContext.oneUsefulQuestion}`);
  }

  parts.push(
    "- Regola: questi dati servono solo a radicare la risposta. Non inventare dati assenti, non promettere salvataggi e non scavalcare corsie già dedicate come planner turni, rubrica WhatsApp o temi regolati.",
  );

  return parts.join("\n");
}