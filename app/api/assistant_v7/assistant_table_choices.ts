// app/api/assistant_v7/assistant_table_choices.ts
// Resolver leggero per scelte tavoli cliccabili in Nora.
// Legge table_occupancy in modo tenant-safe e costruisce assistantChoiceCard.

import {
  buildTableActionChoiceCard,
  buildTableChoiceCard,
  type AssistantChoiceCard,
} from "./assistant_choice_card";

type SB = any;

export type AssistantTableCandidate = {
  id: string;
  tableNumber?: string | number | null;
  tableName: string;
  area?: string | null;
  areaId?: string | null;
  status?: string | null;
  pax?: number | null;
  checkInTime?: string | null;
  reservationId?: string | null;
  reservationName?: string | null;
  reservationPhone?: string | null;
  reservationTime?: string | null;
  customerId?: string | null;
};

export type AssistantTableChoiceResult =
  | {
      status: "none";
      answer: "";
      candidates: [];
      assistantChoiceCard: null;
    }
  | {
      status: "not_found";
      answer: string;
      candidates: [];
      assistantChoiceCard: null;
    }
  | {
      status: "single";
      answer: string;
      candidates: AssistantTableCandidate[];
      selectedTable: AssistantTableCandidate;
      assistantChoiceCard: AssistantChoiceCard | null;
    }
  | {
      status: "candidates";
      answer: string;
      candidates: AssistantTableCandidate[];
      assistantChoiceCard: AssistantChoiceCard | null;
    };

export type ResolveAssistantTableChoicesInput = {
  db: SB | null;
  message: string;
  restaurantId?: string | null;
  previousCandidates?: AssistantTableCandidate[] | null;
};

function compactText(value: unknown, max = 220) {
  return String(value || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, Math.max(0, max));
}

function normalizeText(value: unknown) {
  return compactText(value, 500)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function readSafeNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;

  const text = compactText(value, 40);
  if (!text) return null;

  const parsed = Number(text.replace(",", "."));
  return Number.isFinite(parsed) ? parsed : null;
}

function isTableMessage(message: string) {
  const text = normalizeText(message);
  if (!text) return false;

  return (
    text.includes("tavolo") ||
    text.includes("tavoli") ||
    text.includes("table") ||
    text.includes("sala libera") ||
    text.includes("tavoli liberi") ||
    text.includes("tavoli occupati") ||
    text.includes("apri tavolo") ||
    text.includes("libera tavolo") ||
    text.includes("assegna tavolo")
  );
}

function extractTableNumber(message: string): string {
  const text = normalizeText(message);

  const explicit =
    text.match(/\btavol[oi]?\s+(\d{1,3})\b/) ||
    text.match(/\btable\s+(\d{1,3})\b/) ||
    text.match(/\bn[°º]?\s*(\d{1,3})\b/);

  if (explicit?.[1]) return explicit[1];

  const onlyNumber = text.match(/^(\d{1,3})$/);
  if (onlyNumber?.[1]) return onlyNumber[1];

  return "";
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function isGenericAreaName(area: string) {
  const normalized = normalizeText(area);

  return (
    normalized === "sala" ||
    normalized === "bar" ||
    normalized === "ristorante" ||
    normalized === "locale"
  );
}

function messageMentionsTableArea(args: {
  message: string;
  area?: string | null;
}) {
  const text = normalizeText(args.message);
  const area = normalizeText(args.area);

  if (!text || !area) return false;

  if (!isGenericAreaName(area)) {
    return text.includes(area);
  }

  const escapedArea = escapeRegExp(area);

  const explicitPatterns = [
    new RegExp(`\\barea\\s+${escapedArea}\\b`, "i"),
    new RegExp(`\\bzona\\s+${escapedArea}\\b`, "i"),
    new RegExp(`\\bsettore\\s+${escapedArea}\\b`, "i"),
    new RegExp(`\\breparto\\s+${escapedArea}\\b`, "i"),
    new RegExp(`\\bin\\s+${escapedArea}\\b`, "i"),
    new RegExp(`\\bnel\\s+${escapedArea}\\b`, "i"),
    new RegExp(`\\bnella\\s+${escapedArea}\\b`, "i"),
    new RegExp(`\\ball?\\s+${escapedArea}\\b`, "i"),
  ];

  return explicitPatterns.some((pattern) => pattern.test(text));
}

function messageLooksAreaScoped(message: string) {
  const text = normalizeText(message);

  return (
    text.includes("area ") ||
    text.includes("zona ") ||
    text.includes("settore ") ||
    text.includes("reparto ") ||
    text.includes(" in ") ||
    text.includes(" nel ") ||
    text.includes(" nella ") ||
    text.includes(" all ")
  );
}

function wantsFreeTables(message: string) {
  const text = normalizeText(message);

  return (
    text.includes("liberi") ||
    text.includes("libero") ||
    text.includes("disponibili") ||
    text.includes("disponibile")
  );
}

function wantsOccupiedTables(message: string) {
  const text = normalizeText(message);

  return (
    text.includes("occupati") ||
    text.includes("occupato") ||
    text.includes("seduti") ||
    text.includes("in servizio")
  );
}

function isTableCountMessage(message: string) {
  const text = normalizeText(message);

  if (!text) return false;

  const hasCountSignal =
    text.includes("quanti") ||
    text.includes("quante") ||
    text.includes("conteggio") ||
    text.includes("conta") ||
    text.includes("numero") ||
    text.includes("totale");

  const hasTableSignal =
    text.includes("tavolo") ||
    text.includes("tavoli") ||
    text.includes("table");

  return hasCountSignal && hasTableSignal;
}

function buildTableCountAnswer(args: {
  candidates: AssistantTableCandidate[];
  message: string;
}) {
  const total = args.candidates.length;
  const free = args.candidates.filter((table) => isFreeStatus(table.status)).length;
  const occupied = total - free;

  const areaNames = Array.from(
    new Set(
      args.candidates
        .map((table) => compactText(table.area, 80))
        .filter(Boolean),
    ),
  );

  const areaLabel = areaNames.length === 1 ? ` in ${areaNames[0]}` : "";

  if (wantsFreeTables(args.message)) {
    return total === 1
      ? `Vedo 1 tavolo libero${areaLabel}.`
      : `Vedo ${total} tavoli liberi${areaLabel}.`;
  }

  if (wantsOccupiedTables(args.message)) {
    return total === 1
      ? `Vedo 1 tavolo occupato${areaLabel}.`
      : `Vedo ${total} tavoli occupati${areaLabel}.`;
  }

  return [
    total === 1
      ? `Vedo 1 tavolo${areaLabel}.`
      : `Vedo ${total} tavoli${areaLabel}.`,
    "",
    `Liberi: ${free}`,
    `Occupati/prenotati/in servizio: ${occupied}`,
  ].join("\n");
}

function buildNoMatchingStatusAnswer(message: string) {
  if (wantsOccupiedTables(message)) {
    return messageLooksAreaScoped(message)
      ? "Non vedo tavoli occupati in quell’area."
      : "Non vedo tavoli occupati in questo momento.";
  }

  if (wantsFreeTables(message)) {
    return messageLooksAreaScoped(message)
      ? "Non vedo tavoli liberi in quell’area."
      : "Non vedo tavoli liberi in questo momento.";
  }

  return buildNotFoundAnswer(message);
}

function normalizeStatusLabel(status?: string | null) {
  const value = normalizeText(status);

  if (!value) return "";

  if (["available", "free", "libero", "libera"].includes(value)) return "Libero";
  if (["occupied", "busy", "occupato", "occupata"].includes(value)) {
    return "Occupato";
  }
  if (["reserved", "prenotato", "prenotata"].includes(value)) {
    return "Prenotato";
  }
  if (["arriving", "in arrivo", "arrivo"].includes(value)) return "In arrivo";
  if (["extended stay", "extended", "sosta lunga"].includes(value)) {
    return "Sosta lunga";
  }
  if (["fully seated", "seduto", "seduti"].includes(value)) return "Seduto";

  return compactText(status, 80);
}

function isFreeStatus(status?: string | null) {
  const value = normalizeText(status);

  return (
    !value ||
    value === "available" ||
    value === "free" ||
    value === "libero" ||
    value === "libera"
  );
}

function tableNameFromRow(row: any) {
  const tableNumber = compactText(row?.table_number, 40);
  if (tableNumber) return `Tavolo ${tableNumber}`;

  return compactText(row?.name || row?.label, 80) || "Tavolo";
}

function areaNameFromRow(row: any) {
  const joinedArea = compactText(row?.restaurant_areas?.name, 80);
  if (joinedArea) return joinedArea;

  return compactText(row?.area_name || row?.area, 80);
}

function normalizeTableRow(row: any): AssistantTableCandidate | null {
  const id = compactText(row?.id, 120);
  if (!id) return null;

  const tableNumber = compactText(row?.table_number, 40);
  const guestsCount = readSafeNumber(row?.guests_count);

  return {
    id,
    tableNumber: tableNumber || null,
    tableName: tableNameFromRow(row),
    area: areaNameFromRow(row) || null,
    areaId: compactText(row?.area_id, 120) || null,
    status: normalizeStatusLabel(row?.status) || compactText(row?.status, 80),
    pax: guestsCount,
    checkInTime: compactText(row?.check_in_time, 80) || null,
    reservationId: compactText(row?.current_reservation_id, 120) || null,
  };
}

function mergeReservationData(
  table: AssistantTableCandidate,
  reservation?: any,
): AssistantTableCandidate {
  if (!reservation) return table;

  const pax = readSafeNumber(reservation?.pax);
  const adults = readSafeNumber(reservation?.adults);
  const children = readSafeNumber(reservation?.children);
  const computedPax =
    pax ??
    ((adults ?? 0) + (children ?? 0) > 0
      ? (adults ?? 0) + (children ?? 0)
      : null);

  return {
    ...table,
    reservationName:
      compactText(reservation?.name || reservation?.customer_name, 120) ||
      table.reservationName ||
      null,
    reservationPhone:
      compactText(reservation?.phone || reservation?.customer_phone, 40) ||
      table.reservationPhone ||
      null,
    reservationTime:
      compactText(reservation?.time || reservation?.reservation_time, 20) ||
      table.reservationTime ||
      null,
    customerId:
      compactText(reservation?.customer_id, 120) || table.customerId || null,
    pax: table.pax ?? computedPax,
  };
}

function candidateMatchesMessage(
  table: AssistantTableCandidate,
  message: string,
) {
  const text = normalizeText(message);
  const tableNumber = compactText(table.tableNumber, 40);
  const tableName = normalizeText(table.tableName);
  const reservationName = normalizeText(table.reservationName);

  if (!text) return true;

  const wantedNumber = extractTableNumber(message);
  if (wantedNumber) {
    return Boolean(tableNumber && wantedNumber === tableNumber);
  }

  const areaScoped = messageLooksAreaScoped(message);
  const areaMatched = messageMentionsTableArea({
    message,
    area: table.area,
  });

  if (areaScoped && !areaMatched) return false;

  if (wantsFreeTables(message)) return isFreeStatus(table.status);
  if (wantsOccupiedTables(message)) return !isFreeStatus(table.status);

  if (reservationName && text.includes(reservationName)) return true;
  if (tableName && text.includes(tableName)) return true;
  if (areaMatched) return true;

  return !areaScoped;
}

function sortTables(a: AssistantTableCandidate, b: AssistantTableCandidate) {
  const areaCompare = compactText(a.area).localeCompare(compactText(b.area));
  if (areaCompare !== 0) return areaCompare;

  const aNum = readSafeNumber(a.tableNumber);
  const bNum = readSafeNumber(b.tableNumber);

  if (aNum != null && bNum != null) return aNum - bNum;

  return a.tableName.localeCompare(b.tableName);
}

function buildTableSelectionAnswer(candidates: AssistantTableCandidate[]) {
  const lines = [
    "Ho trovato più tavoli compatibili.",
    "",
    "Scegli quello giusto:",
    "",
    ...candidates.map((table, index) => {
      const bits = [
        table.area,
        table.reservationTime,
        table.pax ? `${table.pax} pax` : "",
        table.reservationName,
        table.status,
      ].filter(Boolean);

      return `${index + 1}. ${table.tableName}${bits.length ? ` · ${bits.join(" · ")}` : ""}`;
    }),
    "",
    "Puoi cliccare il tavolo oppure rispondere con il numero.",
  ];

  return lines.join("\n");
}

function buildSingleTableAnswer(table: AssistantTableCandidate) {
  const bits = [
    table.area,
    table.reservationTime,
    table.pax ? `${table.pax} pax` : "",
    table.reservationName,
    table.status,
  ].filter(Boolean);

  return [
    `Ho trovato ${table.tableName}.`,
    bits.length ? bits.join(" · ") : "",
    "",
    "Ti preparo le azioni utili sul tavolo.",
  ]
    .filter((line) => line !== "")
    .join("\n");
}

function buildNotFoundAnswer(message: string) {
  const numberHint = extractTableNumber(message);

  if (numberHint) {
    return `Non trovo un tavolo ${numberHint} sicuro. Prova con area e numero del tavolo.`;
  }

  if (messageLooksAreaScoped(message)) {
    return "Non trovo tavoli compatibili in quell’area. Posso controllare tutta la sala oppure un numero tavolo preciso.";
  }

  return "Non trovo un tavolo sicuro con questi dati. Dimmi numero tavolo, area oppure se vuoi vedere i tavoli liberi.";
}

function buildTableMapTarget(table: AssistantTableCandidate) {
  const params = new URLSearchParams();

  if (table.areaId) params.set("areaId", String(table.areaId));
  if (table.id) params.set("tableId", String(table.id));
  if (table.reservationId) {
    params.set("reservationId", String(table.reservationId));
  }

  const query = params.toString();

  return query
    ? `/admin/tables/advanced-page?${query}`
    : "/admin/tables/advanced-page";
}

function buildTableCandidateCard(candidates: AssistantTableCandidate[]) {
  return buildTableChoiceCard({
    title: "Quale tavolo apriamo?",
    subtitle:
      "Ho trovato più tavoli compatibili. Scegli quello giusto e continuo da lì.",
    tables: candidates.map((table, index) => ({
      tableId: table.id,
      tableNumber: table.tableNumber,
      tableName: table.tableName,
      area: table.area,
      areaId: table.areaId,
      status: table.status,
      pax: table.pax,
      time: table.reservationTime,
      customerName: table.reservationName,
      phone: table.reservationPhone,
      reservationId: table.reservationId,
      target: buildTableMapTarget(table),
      quickReply: String(index + 1),
      actionLabel: "Apri tavolo",
      tone: index === 0 ? "positive" : "default",
    })),
  });
}

function buildSingleTableActionCard(table: AssistantTableCandidate) {
  return buildTableActionChoiceCard({
    table: {
      tableId: table.id,
      tableNumber: table.tableNumber,
      tableName: table.tableName,
      area: table.area,
      areaId: table.areaId,
      status: table.status,
      pax: table.pax,
      customerName: table.reservationName,
      phone: table.reservationPhone,
      reservationId: table.reservationId,
      customerId: table.customerId,
    },
    includeCheckout: !isFreeStatus(table.status),
    includeReservation: Boolean(table.reservationId),
    includeCustomer: Boolean(
      table.customerId || table.reservationName || table.reservationPhone,
    ),
    includeWhatsApp: Boolean(table.reservationPhone),
  });
}

export function resolveTableSelectionFromMessage(args: {
  message: string;
  candidates?: AssistantTableCandidate[] | null;
}) {
  const candidates = Array.isArray(args.candidates) ? args.candidates : [];
  if (!candidates.length) return null;

  const raw = compactText(args.message, 120);
  const numeric = raw.match(/^(\d{1,2})$/);
  if (numeric?.[1]) {
    const index = Number(numeric[1]) - 1;
    return candidates[index] || null;
  }

  const wantedNumber = extractTableNumber(args.message);
  if (wantedNumber) {
    const byNumber = candidates.find(
      (candidate) => compactText(candidate.tableNumber, 40) === wantedNumber,
    );
    if (byNumber) return byNumber;
  }

  const normalized = normalizeText(args.message);
  if (!normalized) return null;

  return (
    candidates.find((candidate) =>
      normalizeText(candidate.tableName).includes(normalized),
    ) ||
    candidates.find((candidate) =>
      normalizeText(candidate.area).includes(normalized),
    ) ||
    candidates.find((candidate) =>
      normalizeText(candidate.reservationName).includes(normalized),
    ) ||
    null
  );
}

async function readTableRows(args: {
  db: SB | null;
  restaurantId?: string | null;
}) {
  const { db, restaurantId } = args;
  if (!db || !restaurantId) return [];

  const baseSelect =
    "id, restaurant_id, area_id, table_number, status, current_reservation_id, check_in_time, guests_count, restaurant_areas(name)";

  const first = await db
    .from("table_occupancy")
    .select(baseSelect)
    .eq("restaurant_id", restaurantId)
    .order("table_number", { ascending: true })
    .limit(80);

  if (!first.error && Array.isArray(first.data)) {
    return first.data;
  }

  const fallback = await db
    .from("table_occupancy")
    .select("*")
    .eq("restaurant_id", restaurantId)
    .order("table_number", { ascending: true })
    .limit(80);

  if (!fallback.error && Array.isArray(fallback.data)) {
    return fallback.data;
  }

  return [];
}

async function enrichTablesWithReservations(args: {
  db: SB | null;
  restaurantId?: string | null;
  tables: AssistantTableCandidate[];
}) {
  const { db, restaurantId, tables } = args;
  if (!db || !restaurantId || !tables.length) return tables;

  const reservationIds = Array.from(
    new Set(
      tables
        .map((table) => compactText(table.reservationId, 120))
        .filter(Boolean),
    ),
  );

  if (!reservationIds.length) return tables;

  const { data, error } = await db
    .from("reservations")
    .select("id, restaurant_id, name, phone, date, time, pax, adults, children, area, customer_id")
    .eq("restaurant_id", restaurantId)
    .in("id", reservationIds);

  if (error || !Array.isArray(data)) return tables;

  const reservationById = new Map(
    data.map((reservation: any) => [String(reservation.id), reservation]),
  );

  return tables.map((table) =>
    mergeReservationData(table, reservationById.get(String(table.reservationId))),
  );
}

export async function resolveAssistantTableChoices(
  input: ResolveAssistantTableChoicesInput,
): Promise<AssistantTableChoiceResult> {
  const { db, message, restaurantId, previousCandidates } = input;

  const selectedFromPrevious = resolveTableSelectionFromMessage({
    message,
    candidates: previousCandidates,
  });

  if (selectedFromPrevious) {
    return {
      status: "single",
      answer: buildSingleTableAnswer(selectedFromPrevious),
      candidates: previousCandidates || [selectedFromPrevious],
      selectedTable: selectedFromPrevious,
      assistantChoiceCard: buildSingleTableActionCard(selectedFromPrevious),
    };
  }

  const hasPreviousCandidates =
    Array.isArray(previousCandidates) && previousCandidates.length > 0;

  const normalizedMessage = normalizeText(message);
  const asksForSelectedTableAction =
    hasPreviousCandidates &&
    (normalizedMessage.includes("tavolo selezionato") ||
      normalizedMessage.includes("quello selezionato") ||
      normalizedMessage.includes("quel tavolo") ||
      normalizedMessage.includes("scrivi al cliente") ||
      normalizedMessage.includes("modifica prenotazione") ||
      normalizedMessage.includes("libera tavolo"));

  if (asksForSelectedTableAction) {
    return {
      status: "candidates",
      answer:
        "Prima scegli il tavolo giusto dalla lista, poi preparo l’azione su quel tavolo.",
      candidates: previousCandidates,
      assistantChoiceCard: buildTableCandidateCard(previousCandidates),
    };
  }

  if (!isTableMessage(message)) {
    return {
      status: "none",
      answer: "",
      candidates: [],
      assistantChoiceCard: null,
    };
  }

  if (!restaurantId) {
    return {
      status: "not_found",
      answer: "Non riesco a leggere i tavoli perché manca il ristorante attivo.",
      candidates: [],
      assistantChoiceCard: null,
    };
  }

  const rows = await readTableRows({ db, restaurantId });
  const normalizedTables = rows
    .map((row: any) => normalizeTableRow(row))
    .filter((table: AssistantTableCandidate | null): table is AssistantTableCandidate =>
      Boolean(table),
    );

  const enrichedTables = await enrichTablesWithReservations({
    db,
    restaurantId,
    tables: normalizedTables,
  });

  const matches = enrichedTables
    .filter((table) => candidateMatchesMessage(table, message))
    .sort(sortTables);

  if (isTableCountMessage(message)) {
    return {
      status: "candidates",
      answer: buildTableCountAnswer({
        candidates: matches,
        message,
      }),
      candidates: matches,
      assistantChoiceCard: null,
    };
  }

  if (!matches.length) {
    return {
      status: "not_found",
      answer: buildNoMatchingStatusAnswer(message),
      candidates: [],
      assistantChoiceCard: null,
    };
  }

  if (matches.length === 1) {
    const table = matches[0];

    return {
      status: "single",
      answer: buildSingleTableAnswer(table),
      candidates: matches,
      selectedTable: table,
      assistantChoiceCard: buildSingleTableActionCard(table),
    };
  }

  return {
    status: "candidates",
    answer: buildTableSelectionAnswer(matches),
    candidates: matches,
    assistantChoiceCard: buildTableCandidateCard(matches),
  };
}