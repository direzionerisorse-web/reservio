import { buildAssistantChoiceCard } from "./assistant_choice_card";
import { buildNoraOperationsCommandAnswer } from "./assistant_nora_operations_command_suite";

type SB = any;

type BriefingReply = {
  answer: string;
  action: { type: "none" } | { type: "navigate"; target: string };
  flowData: Record<string, unknown>;
  meta: Record<string, unknown>;
};

type ReservationBriefingRow = {
  id: string;
  name: string;
  time: string;
  pax: number;
  area: string;
  tableNumber: number | null;
  status: string;
  notes: string;
  specialRequests: string;
  checkedInAt: string;
};

type TableBriefingRow = {
  id: string;
  tableNumber: number;
  status: string;
  capacity: number;
  currentReservationId: string;
  guestsCount: number | null;
  areaName: string;
};

type DepartmentBriefing = {
  key: string;
  label: string;
  lines: string[];
};

type OpenServiceOrderRow = {
  id: string;
  title: string;
  status: string;
  createdAt: string;
};

const TOPIC = "nora_frontoffice_service_briefing_command_center";

const DEPARTMENTS: Array<{ key: string; label: string; aliases: string[] }> = [
  { key: "sala", label: "Sala", aliases: ["sala", "camerieri", "ranghi", "maitre", "maître"] },
  { key: "accoglienza", label: "Accoglienza", aliases: ["accoglienza", "reception", "ingresso", "hostess"] },
  { key: "cucina", label: "Cucina", aliases: ["cucina", "chef", "cuochi", "brigata"] },
  { key: "bar", label: "Bar", aliases: ["bar", "banco", "barman", "barlady"] },
  { key: "pass", label: "Pass", aliases: ["pass", "uscita piatti", "impiattamento"] },
  { key: "pizzeria", label: "Pizzeria", aliases: ["pizzeria", "pizze", "pizzaiolo"] },
];

function compactText(value: unknown, max = 1200) {
  return String(value || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, Math.max(0, max));
}

function normalizeText(value: unknown) {
  return compactText(value, 2400)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\p{N}\s:/.,;-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function hasAny(text: string, signals: string[]) {
  return signals.some((signal) => text.includes(normalizeText(signal)));
}

function safeNumber(value: unknown, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function getLocalISODate(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toLocaleDateString("en-CA");
}

function dateLabel(isoDate: string) {
  const [year, month, day] = isoDate.split("-").map(Number);
  if (!year || !month || !day) return isoDate;
  return new Intl.DateTimeFormat("it-IT", {
    weekday: "long",
    day: "2-digit",
    month: "long",
  }).format(new Date(year, month - 1, day, 12));
}

function detectServiceDate(message: string) {
  const text = normalizeText(message);
  const iso = text.match(/\b(20\d{2}-\d{2}-\d{2})\b/);
  if (iso?.[1]) return iso[1];
  if (text.includes("dopodomani")) return getLocalISODate(2);
  if (text.includes("domani")) return getLocalISODate(1);
  return getLocalISODate(0);
}

function wantsBriefingCommand(message: string, inputMode?: "text" | "voice" | null) {
  const text = normalizeText(message);
  if (!text) return false;

  const briefingSignal = hasAny(text, [
    "briefing",
    "pre servizio",
    "pre-servizio",
    "preparami il servizio",
    "prepara il servizio",
    "servizio di stasera",
    "servizio stasera",
    "lista sala",
    "lista per i ragazzi",
    "ordini dal briefing",
    "dal briefing",
  ]);

  const dictatedOperational =
    inputMode === "voice" &&
    hasAny(text, ["stasera", "oggi", "servizio", "tavolo", "cucina", "sala", "bar", "attenzione"]);

  return briefingSignal || dictatedOperational;
}

function wantsServiceOrderFromBriefing(message: string) {
  const text = normalizeText(message);
  return (
    hasAny(text, [
      "crea ordine",
      "crea ordini",
      "crea gli ordini",
      "prepara ordini",
      "prepara gli ordini",
      "ordine di servizio",
      "ordini di servizio",
      "consegne reparto",
      "dai ai reparti",
    ]) &&
    hasAny(text, ["briefing", "servizio", "sala", "cucina", "bar", "accoglienza", "pass"])
  );
}

async function fetchReservations(db: SB, restaurantId: string, serviceDate: string) {
  const { data, error } = await db
    .from("reservations")
    .select("id, name, date, time, pax, adults, children, area, table_number, status, notes, special_requests, checked_in_at")
    .eq("restaurant_id", restaurantId)
    .eq("date", serviceDate)
    .order("time", { ascending: true })
    .limit(160);

  if (error || !Array.isArray(data)) return [];

  return data
    .map((row: Record<string, unknown>) => {
      const status = normalizeText(row.status || "confirmed").replace(/\s+/g, "_");
      if (["cancelled", "canceled", "annullata", "annullato", "no_show"].includes(status)) {
        return null;
      }

      const pax =
        safeNumber(row.pax, 0) ||
        safeNumber(row.adults, 0) + safeNumber(row.children, 0);

      const item: ReservationBriefingRow = {
        id: compactText(row.id, 120),
        name: compactText(row.name, 120) || "Ospite",
        time: compactText(row.time, 20).slice(0, 5),
        pax,
        area: compactText(row.area, 100),
        tableNumber:
          row.table_number === null || row.table_number === undefined
            ? null
            : safeNumber(row.table_number, 0),
        status,
        notes: compactText(row.notes, 260),
        specialRequests: compactText(row.special_requests, 260),
        checkedInAt: compactText(row.checked_in_at, 80),
      };
      return item.id ? item : null;
    })
    .filter((row: ReservationBriefingRow | null): row is ReservationBriefingRow => Boolean(row));
}

async function fetchTables(db: SB, restaurantId: string) {
  const { data, error } = await db
    .from("table_occupancy")
    .select("id, table_number, status, capacity, current_reservation_id, guests_count, restaurant_areas(name)")
    .eq("restaurant_id", restaurantId)
    .order("table_number", { ascending: true })
    .limit(180);

  if (error || !Array.isArray(data)) return [];

  return data
    .map((row: Record<string, unknown>) => {
      const area = row.restaurant_areas;
      const areaName =
        area && typeof area === "object"
          ? compactText((area as Record<string, unknown>).name, 100)
          : "";
      const item: TableBriefingRow = {
        id: compactText(row.id, 120),
        tableNumber: safeNumber(row.table_number, 0),
        status: normalizeText(row.status).replace(/\s+/g, "_"),
        capacity: safeNumber(row.capacity, 0),
        currentReservationId: compactText(row.current_reservation_id, 120),
        guestsCount:
          row.guests_count === null || row.guests_count === undefined
            ? null
            : safeNumber(row.guests_count, 0),
        areaName,
      };
      return item.id && item.tableNumber ? item : null;
    })
    .filter((row: TableBriefingRow | null): row is TableBriefingRow => Boolean(row));
}

async function fetchOpenServiceOrders(
  db: SB,
  restaurantId: string,
  serviceDate: string,
) {
  const { data, error } = await db
    .from("ops_service_orders")
    .select("id, title, status, created_at")
    .eq("restaurant_id", restaurantId)
    .eq("service_date", serviceDate)
    .in("status", ["open", "in_progress", "draft"])
    .order("created_at", { ascending: false })
    .limit(12);

  if (error || !Array.isArray(data)) return [];

  return data
    .map((row: Record<string, unknown>) => {
      const item: OpenServiceOrderRow = {
        id: compactText(row.id, 120),
        title: compactText(row.title, 160) || "Ordine di servizio",
        status: compactText(row.status, 40) || "open",
        createdAt: compactText(row.created_at, 80),
      };
      return item.id ? item : null;
    })
    .filter((row: OpenServiceOrderRow | null): row is OpenServiceOrderRow =>
      Boolean(row),
    );
}

function bucketReservationsByTime(reservations: ReservationBriefingRow[]) {
  const buckets = new Map<string, { count: number; pax: number; names: string[] }>();
  for (const reservation of reservations) {
    const hour = reservation.time.slice(0, 2) || "--";
    const minute = reservation.time.slice(3, 5) || "00";
    const slot = `${hour}:${Number(minute) < 30 ? "00" : "30"}`;
    const current = buckets.get(slot) || { count: 0, pax: 0, names: [] };
    current.count += 1;
    current.pax += reservation.pax;
    if (current.names.length < 4) current.names.push(reservation.name);
    buckets.set(slot, current);
  }
  return Array.from(buckets.entries()).sort((a, b) => b[1].pax - a[1].pax);
}

function extractDictatedLines(message: string) {
  const raw = compactText(message, 4000)
    .replace(/^nora[, ]*/i, "")
    .replace(/^(questo e|questo è|ti detto|detto|briefing|nota briefing)[:\s-]*/i, "")
    .trim();

  return raw
    .split(/[.;\n]+/u)
    .map((line) => compactText(line, 260))
    .filter((line) => line.length >= 8)
    .slice(0, 12);
}

function departmentForLine(line: string) {
  const text = normalizeText(line);
  const found = DEPARTMENTS.find((dept) =>
    dept.aliases.some((alias) => text.includes(normalizeText(alias))),
  );
  if (found) return found;
  if (/(allerg|intoller|senza glutine|celiach|cottura|secondi|primi|dolci|menu)/u.test(text)) {
    return DEPARTMENTS.find((dept) => dept.key === "cucina")!;
  }
  if (/(tavol|cliente|arriv|accogl|attesa|nervos|lament|vip|bambin)/u.test(text)) {
    return DEPARTMENTS.find((dept) => dept.key === "sala")!;
  }
  return { key: "generale", label: "Generale", aliases: [] };
}

function buildDepartmentBriefings(dictatedLines: string[], risks: string[]) {
  const map = new Map<string, DepartmentBriefing>();
  const add = (dept: { key: string; label: string; aliases?: string[] }, line: string) => {
    const current = map.get(dept.key) || { key: dept.key, label: dept.label, lines: [] };
    current.lines.push(line);
    map.set(dept.key, current);
  };

  for (const line of dictatedLines) add(departmentForLine(line), line);
  for (const risk of risks.slice(0, 6)) add({ key: "sala", label: "Sala", aliases: [] }, risk);

  return Array.from(map.values()).map((dept) => ({
    ...dept,
    lines: dept.lines.slice(0, 8),
  }));
}

function buildRisks(args: {
  reservations: ReservationBriefingRow[];
  tables: TableBriefingRow[];
}) {
  const risks: string[] = [];
  const unassigned = args.reservations.filter((row) => row.tableNumber == null);
  const withNotes = args.reservations.filter((row) => row.notes || row.specialRequests);
  const blockedTables = args.tables.filter((table) => ["unavailable", "merged"].includes(table.status));
  const occupiedTables = args.tables.filter((table) => table.status === "occupied");
  const peaks = bucketReservationsByTime(args.reservations).filter(([, item]) => item.count >= 3 || item.pax >= 12);

  if (unassigned.length) risks.push(`${unassigned.length} prenotazioni sono ancora senza tavolo.`);
  if (withNotes.length) risks.push(`${withNotes.length} prenotazioni hanno note da passare allo staff.`);
  if (blockedTables.length) risks.push(`${blockedTables.length} tavoli risultano fuori uso/uniti: controlla la sala prima degli arrivi.`);
  if (occupiedTables.length) risks.push(`${occupiedTables.length} tavoli risultano ancora occupati.`);
  if (peaks.length) {
    const [slot, peak] = peaks[0];
    risks.push(`Picco arrivi verso ${slot}: ${peak.count} prenotazioni, ${peak.pax} coperti.`);
  }

  const tightReservations = args.reservations.filter((reservation) => {
    if (reservation.tableNumber == null) return false;
    const table = args.tables.find((item) => item.tableNumber === reservation.tableNumber);
    return table?.capacity ? reservation.pax >= table.capacity : false;
  });
  if (tightReservations.length) {
    risks.push(`${tightReservations.length} tavoli sono al limite capienza: avvisa sala prima di sedere.`);
  }

  return risks.slice(0, 8);
}

function buildServiceOrderPreparedAction(args: {
  message: string;
  serviceDate: string;
  departments: DepartmentBriefing[];
}) {
  const departments = args.departments.length
    ? args.departments.map((dept) => ({ key: dept.key, label: dept.label }))
    : [{ key: "generale", label: "Generale" }];
  const sourceMessage = args.departments.length
    ? args.departments
        .map((dept) => `${dept.label}: ${dept.lines.join(" | ")}`)
        .join("\n")
    : compactText(args.message, 1200);
  const title = `Ordine di servizio · Briefing ${dateLabel(args.serviceDate)}`;
  const requestId = `nora-briefing-service-order:${args.serviceDate}:${Date.now()}`;
  const criticalities = args.departments.flatMap((dept) => dept.lines).slice(0, 6);

  return {
    requestId,
    serviceDate: args.serviceDate,
    title,
    sourceMessage,
    departments,
    criticalities,
    message: [
      `ORDINE DI SERVIZIO · BRIEFING · ${args.serviceDate}`,
      dateLabel(args.serviceDate),
      "",
      "ISTRUZIONI PER REPARTI",
      "",
      ...args.departments.flatMap((dept) => [
        `• ${dept.label}`,
        ...dept.lines.map((line) => `- ${line}`),
        "",
      ]),
      "NOTE INTERNE",
      "Preparato da Nora dal briefing del servizio.",
    ]
      .join("\n")
      .trim(),
  };
}

function buildChoiceCard(args: { canApplyTables: boolean; canCreateOrders: boolean }) {
  return buildAssistantChoiceCard({
    title: "Briefing servizio",
    subtitle: "Ho trasformato il briefing in piano operativo.",
    options: [
      args.canApplyTables
        ? {
            label: "Applica proposta tavoli",
            quickReply: "Applica proposta sala",
            actionLabel: "Applica",
            tone: "positive",
          }
        : {
            label: "Apri mappa tavoli",
            target: "/admin/tables/advanced-page",
            actionLabel: "Apri",
          },
      args.canCreateOrders
        ? {
            label: "Salva ordini servizio",
            quickReply: "Confermo",
            actionLabel: "Salva",
            tone: "positive",
          }
        : {
            label: "Apri ordini servizio",
            target: "/admin/staff/service-orders",
            actionLabel: "Apri",
          },
      {
        label: "Apri check-in",
        target: "/admin/checkin",
        actionLabel: "Apri",
      },
    ],
  });
}

export async function handleServiceBriefingCommandCenterReply(args: {
  message: string;
  activeFlowData?: Record<string, unknown> | null;
  db: SB | null;
  restaurantId?: string | null;
  inputMode?: "text" | "voice" | null;
}): Promise<BriefingReply | null> {
  if (!wantsBriefingCommand(args.message, args.inputMode)) return null;

  const restaurantId = compactText(args.restaurantId, 120);
  if (!args.db || !restaurantId) {
    return {
      answer: "Non riesco a preparare il briefing perche manca il ristorante attivo.",
      action: { type: "none" },
      flowData: { topic: TOPIC, error: "missing_restaurant_id" },
      meta: { serviceBriefingCommandCenter: true, error: "missing_restaurant_id" },
    };
  }

  const serviceDate = detectServiceDate(args.message);
  const [reservations, tables, openServiceOrders] = await Promise.all([
    fetchReservations(args.db, restaurantId, serviceDate),
    fetchTables(args.db, restaurantId),
    fetchOpenServiceOrders(args.db, restaurantId, serviceDate),
  ]);

  const risks = buildRisks({ reservations, tables });
  const dictatedLines = extractDictatedLines(args.message);
  const departmentBriefings = buildDepartmentBriefings(dictatedLines, risks);
  const unassigned = reservations.filter((row) => row.tableNumber == null);
  const notes = reservations.filter((row) => row.notes || row.specialRequests);
  const totalPax = reservations.reduce((sum, row) => sum + row.pax, 0);
  const peak = bucketReservationsByTime(reservations)[0] || null;
  const shouldPrepareOrders =
    wantsServiceOrderFromBriefing(args.message) ||
    hasAny(normalizeText(args.message), ["dai ai ragazzi", "lista per i ragazzi", "consegne reparto"]);

  const preparedAction =
    shouldPrepareOrders && departmentBriefings.length
      ? buildServiceOrderPreparedAction({
          message: args.message,
          serviceDate,
          departments: departmentBriefings,
        })
      : null;

  const done = [
    `Briefing ${dateLabel(serviceDate)}.`,
    `${reservations.length} prenotazioni, ${totalPax} coperti previsti.`,
  ];
  const prepared: string[] = [];
  const needsConfirmation: string[] = [];
  const criticalities: string[] = [];

  if (peak) {
    criticalities.push(`Picco: ${peak[0]} con ${peak[1].count} prenotazioni e ${peak[1].pax} coperti.`);
  }

  if (unassigned.length) {
    criticalities.push(`${unassigned.length} prenotazioni senza tavolo: prima va sistemata la sala.`);
  }

  if (notes.length) {
    criticalities.push(`${notes.length} note cliente da passare allo staff.`);
  }

  for (const risk of risks) {
    if (!criticalities.includes(risk)) criticalities.push(risk);
  }

  if (departmentBriefings.length) {
    for (const dept of departmentBriefings.slice(0, 5)) {
      prepared.push(`${dept.label}: ${dept.lines.slice(0, 3).join(" | ")}`);
    }
  }

  if (openServiceOrders.length) {
    done.push(
      `Ho trovato ${openServiceOrders.length} ordini di servizio gia aperti per questo giorno.`,
    );
    done.push(
      ...openServiceOrders
        .slice(0, 3)
        .map((order) => `Ordine aperto: ${order.title} (${order.status}).`),
    );
  }

  if (preparedAction) {
    prepared.push("Bozza ordine di servizio pronta dai punti del briefing.");
    needsConfirmation.push('Scrivi "confermo" e la salvo negli Ordini di servizio.');
  } else {
    needsConfirmation.push(
      "Posso trasformare questi punti in ordini di servizio per sala, cucina, bar o accoglienza.",
    );
  }

  const flowData: Record<string, unknown> = {
    topic: TOPIC,
    operatingContextDomain: "frontoffice_service_briefing",
    operatingContextStep: preparedAction ? 3 : 2,
    serviceDate,
    reservationCount: reservations.length,
    totalPax,
    riskLines: risks,
    departmentBriefings,
    dictatedBriefingLines: dictatedLines,
    openServiceOrders: openServiceOrders.slice(0, 8),
  };

  if (preparedAction) {
    flowData.serviceOrderPreparedAction = preparedAction;
    flowData.topic = "service_order_prepare";
    flowData.operatingContextDomain = "service_orders";
  }

  return {
    answer: buildNoraOperationsCommandAnswer({
      done,
      prepared,
      needsConfirmation,
      criticalities,
      nextMove: preparedAction
        ? "conferma il salvataggio se la bozza va bene."
        : unassigned.length
          ? "sistema prima i tavoli mancanti, poi trasformo il briefing in consegne."
          : "dimmi per quali reparti vuoi salvare l'ordine di servizio.",
    }),
    action: preparedAction
      ? { type: "navigate", target: `/admin/staff/service-orders?date=${serviceDate}&noraFocus=briefing` }
      : { type: "none" },
    flowData,
    meta: {
      serviceBriefingCommandCenter: true,
      noraOperationsCommandSuite: true,
      serviceBriefingInputMode: args.inputMode || "text",
      serviceBriefingPreparedServiceOrder: Boolean(preparedAction),
      serviceBriefingOpenServiceOrderCount: openServiceOrders.length,
      assistantChoiceCard: buildChoiceCard({
        canApplyTables: unassigned.length > 0,
        canCreateOrders: Boolean(preparedAction),
      }),
    },
  };
}
