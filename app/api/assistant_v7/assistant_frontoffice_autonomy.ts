import { buildAssistantChoiceCard } from "./assistant_choice_card";
import { buildNoraOperationsCommandAnswer } from "./assistant_nora_operations_command_suite";

type SB = any;

type FrontofficeReply = {
  answer: string;
  action: { type: "none" } | { type: "navigate"; target: string };
  flowData: Record<string, unknown>;
  meta: Record<string, unknown>;
};

type ReservationRow = {
  id: string;
  name: string;
  phone: string;
  date: string;
  time: string;
  pax: number;
  area: string;
  tableNumber: number | null;
  status: string;
  notes: string;
  specialRequests: string;
  checkedInAt: string;
};

type TableRow = {
  id: string;
  tableNumber: number;
  areaId: string;
  areaName: string;
  status: string;
  capacity: number;
  currentReservationId: string;
  guestsCount: number | null;
};

type AssignmentProposal = {
  reservationId: string;
  reservationName: string;
  reservationTime: string;
  reservationPax: number;
  tableId: string;
  tableNumber: number;
  areaName: string;
};

type ArrivalTarget = {
  tableNumber: number | null;
  time: string;
  nameHint: string;
};

type TableReleaseTarget = {
  tableNumber: number | null;
};

type FullySeatedTarget = {
  tableNumber: number | null;
  seated: boolean;
};

type FloorCommand =
  | {
      kind: "assignReservation";
      tableNumber: number;
      reservationHint: string;
    }
  | {
      kind: "moveReservation";
      fromTableNumber: number;
      toTableNumber: number;
    }
  | {
      kind: "tableAvailability";
      tableNumber: number;
      available: boolean;
    }
  | {
      kind: "guestCount";
      tableNumber: number;
      guestsCount: number;
    };

const FRONT_OFFICE_TOPIC = "nora_frontoffice_autonomy_plan";

function compactText(value: unknown, max = 500) {
  return String(value || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, Math.max(0, max));
}

function normalizeText(value: unknown) {
  return compactText(value, 1000)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\p{N}\s:]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function hasAny(text: string, signals: string[]) {
  return signals.some((signal) => text.includes(normalizeText(signal)));
}

function getLocalISODate() {
  return new Date().toLocaleDateString("en-CA");
}

function safeNumber(value: unknown, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function normalizeStatus(value: unknown) {
  return normalizeText(value).replace(/\s+/g, "_");
}

function isCancelledStatus(status: string) {
  return ["cancelled", "canceled", "annullata", "annullato", "no_show"].includes(
    status,
  );
}

function isTableAvailable(table: TableRow) {
  const status = normalizeStatus(table.status);
  return (
    !table.currentReservationId &&
    (status === "available" || status === "free" || status === "libero" || !status)
  );
}

function sameArea(a: string, b: string) {
  const left = normalizeText(a);
  const right = normalizeText(b);
  return !!left && !!right && left === right;
}

function isConfirmMessage(message: string) {
  const text = normalizeText(message);
  return hasAny(text, [
    "applica",
    "conferma",
    "procedi",
    "fallo",
    "fai tu",
    "ok applica",
    "si applica",
    "sì applica",
  ]);
}

function wantsFrontofficeAutonomy(message: string) {
  const text = normalizeText(message);
  if (!text) return false;

  return (
    hasAny(text, [
      "prepara la sala",
      "sistema la sala",
      "sistemami la sala",
      "organizza la sala",
      "prepara i tavoli",
      "sistema i tavoli",
      "assegna i tavoli",
      "assegna tavoli",
      "briefing sala",
      "briefing accoglienza",
      "chi arriva",
      "arrivi adesso",
      "arrivi stasera",
      "tavolo libero",
      "tavoli liberi",
      "front office",
    ]) ||
    (hasAny(text, ["stasera", "oggi", "adesso", "servizio"]) &&
      hasAny(text, ["sala", "tavoli", "prenotazioni", "check in", "checkin"]))
  );
}

function wantsArrivalAction(message: string) {
  const text = normalizeText(message);
  if (!text) return false;

  return hasAny(text, [
    "segna arrivato",
    "segna arrivata",
    "segna l arrivo",
    "e arrivato",
    "e arrivata",
    "sono arrivati",
    "sono arrivate",
    "fai check in",
    "fai checkin",
    "registra arrivo",
    "cliente arrivato",
    "cliente arrivata",
  ]);
}

function wantsTableReleaseAction(message: string) {
  const text = normalizeText(message);
  if (!text) return false;

  const hasTableNumber = /\btavol[io]?\s+\d{1,3}\b/.test(text);
  return (
    hasTableNumber &&
    (hasAny(text, [
      "libera tavolo",
      "libera il tavolo",
      "checkout tavolo",
      "check out tavolo",
      "chiudi tavolo",
      "chiudi il tavolo",
      "ha pagato tavolo",
      "hanno pagato tavolo",
      "tavolo libero",
      "tavolo e libero",
    ]) ||
      /\btavol[io]?\s+\d{1,3}\b.*\b(liber[oa]|pagat[oi]|chiuso|checkout)\b/.test(
        text,
      ))
  );
}

function wantsFullySeatedAction(message: string) {
  const text = normalizeText(message);
  if (!text) return false;

  const hasTableNumber = /\btavol[io]?\s+\d{1,3}\b/.test(text);
  return (
    hasTableNumber &&
    hasAny(text, [
      "tutti seduti",
      "tutto seduto",
      "tavolo completo",
      "sono tutti seduti",
      "segna seduti",
      "segna tutti seduti",
      "non sono tutti seduti",
      "togli seduti",
      "riapri seduti",
      "non completo",
    ])
  );
}

function extractTableNumberFromMatch(match: RegExpMatchArray | null, index = 1) {
  return match?.[index] ? safeNumber(match[index], 0) || null : null;
}

function parseFloorCommand(message: string): FloorCommand | null {
  const text = normalizeText(message);
  if (!text) return null;

  const moveMatch =
    text.match(/\bsposta\s+tavol[io]?\s+(\d{1,3})\s+(?:su|al|a|nel|in)\s+tavol[io]?\s+(\d{1,3})\b/) ||
    text.match(/\bporta\s+tavol[io]?\s+(\d{1,3})\s+(?:su|al|a|nel|in)\s+tavol[io]?\s+(\d{1,3})\b/);

  if (moveMatch) {
    const fromTableNumber = extractTableNumberFromMatch(moveMatch, 1);
    const toTableNumber = extractTableNumberFromMatch(moveMatch, 2);
    if (fromTableNumber && toTableNumber && fromTableNumber !== toTableNumber) {
      return { kind: "moveReservation", fromTableNumber, toTableNumber };
    }
  }

  const availabilityMatch = text.match(/\btavol[io]?\s+(\d{1,3})\b/);
  const tableNumber = extractTableNumberFromMatch(availabilityMatch);
  if (tableNumber) {
    if (
      hasAny(text, [
        "fuori uso",
        "indisponibile",
        "blocca tavolo",
        "blocca il tavolo",
        "non disponibile",
        "non usabile",
      ])
    ) {
      return { kind: "tableAvailability", tableNumber, available: false };
    }

    if (
      hasAny(text, [
        "riapri tavolo",
        "riapri il tavolo",
        "tavolo disponibile",
        "tavolo di nuovo disponibile",
        "rimetti disponibile",
        "sblocca tavolo",
      ])
    ) {
      return { kind: "tableAvailability", tableNumber, available: true };
    }

    const guestsMatch =
      text.match(/\btavol[io]?\s+\d{1,3}\b.*\b(?:siamo|sono|metti|segna|coperti|persone|pax)\s+(\d{1,3})\b/) ||
      text.match(/\b(\d{1,3})\s+(?:persone|coperti|pax)\s+(?:al|nel|su)\s+tavol[io]?\s+\d{1,3}\b/);
    const guestsCount = guestsMatch?.[1] ? safeNumber(guestsMatch[1], 0) : 0;
    if (guestsCount > 0) {
      return { kind: "guestCount", tableNumber, guestsCount };
    }
  }

  const assignMatch =
    text.match(/\b(?:assegna|metti|sposta)\s+(.{3,80}?)\s+(?:al|a|su|nel|in)\s+tavol[io]?\s+(\d{1,3})\b/) ||
    text.match(/\btavol[io]?\s+(\d{1,3})\s+(?:per|a|al)\s+(.{3,80})\b/);

  if (assignMatch) {
    const reversed = assignMatch[1] && /^\d{1,3}$/.test(assignMatch[1]);
    const table = reversed
      ? extractTableNumberFromMatch(assignMatch, 1)
      : extractTableNumberFromMatch(assignMatch, 2);
    const hint = compactText(reversed ? assignMatch[2] : assignMatch[1], 80);
    const cleanHint = normalizeText(hint)
      .replace(/\b(prenotazione|cliente|signor|signora|sig|sigra|ospite)\b/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    if (table && cleanHint.length >= 3) {
      return {
        kind: "assignReservation",
        tableNumber: table,
        reservationHint: cleanHint,
      };
    }
  }

  return null;
}

function wantsFloorCommand(message: string) {
  return Boolean(parseFloorCommand(message));
}

function extractTableReleaseTarget(message: string): TableReleaseTarget {
  const normalized = normalizeText(message);
  const tableMatch = normalized.match(/\btavol[io]?\s+(\d{1,3})\b/);
  return {
    tableNumber: tableMatch?.[1] ? safeNumber(tableMatch[1], 0) || null : null,
  };
}

function extractFullySeatedTarget(message: string): FullySeatedTarget {
  const normalized = normalizeText(message);
  const tableMatch = normalized.match(/\btavol[io]?\s+(\d{1,3})\b/);
  const unset = hasAny(normalized, [
    "non sono tutti seduti",
    "togli seduti",
    "riapri seduti",
    "non completo",
  ]);

  return {
    tableNumber: tableMatch?.[1] ? safeNumber(tableMatch[1], 0) || null : null,
    seated: !unset,
  };
}

function extractArrivalTarget(message: string): ArrivalTarget {
  const normalized = normalizeText(message);
  const tableMatch = normalized.match(/\btavol[io]?\s+(\d{1,3})\b/);
  const timeMatch = normalized.match(/\b([01]?\d|2[0-3])[:. ]([0-5]\d)\b/);

  let nameHint = normalized
    .replace(/\bnora\b/g, " ")
    .replace(/\b(segna|registra|fai|check|checkin|arrivo|arrivato|arrivata|arrivati|arrivate|cliente|clienti|sono|e|il|lo|la|l|gli|le|dei|del|della|delle|al|alla|alle|per|tavolo|tavoli)\b/g, " ")
    .replace(/\b\d{1,3}\b/g, " ")
    .replace(/\b([01]?\d|2[0-3])[:. ]([0-5]\d)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (nameHint.length < 3) nameHint = "";

  return {
    tableNumber: tableMatch?.[1] ? safeNumber(tableMatch[1], 0) || null : null,
    time: timeMatch ? `${timeMatch[1].padStart(2, "0")}:${timeMatch[2]}` : "",
    nameHint,
  };
}

function buildTableReleaseChoiceCard(tables: TableRow[]) {
  const options = tables.slice(0, 3).map((table) => ({
    label: `Libera tavolo ${table.tableNumber}`,
    quickReply: `Libera tavolo ${table.tableNumber}`,
    actionLabel: "Libera",
  }));

  return buildAssistantChoiceCard({
    title: "Libera tavolo",
    subtitle: "Scegli il tavolo da chiudere.",
    options: [
      ...options,
      {
        label: "Apri mappa tavoli",
        target: "/admin/tables/advanced-page",
        actionLabel: "Apri",
      },
    ],
  });
}

function reservationMatchesTarget(reservation: ReservationRow, target: ArrivalTarget) {
  if (target.tableNumber && reservation.tableNumber === target.tableNumber) {
    return true;
  }

  if (target.time && reservation.time.startsWith(target.time)) {
    return true;
  }

  if (target.nameHint) {
    const reservationName = normalizeText(reservation.name);
    return target.nameHint
      .split(" ")
      .filter((part) => part.length >= 3)
      .every((part) => reservationName.includes(part));
  }

  return false;
}

function reservationMatchesHint(reservation: ReservationRow, hint: string) {
  const normalizedHint = normalizeText(hint);
  if (!normalizedHint) return false;

  const name = normalizeText(reservation.name);
  const time = normalizeText(reservation.time);

  if (time && normalizedHint.includes(time)) return true;

  const parts = normalizedHint
    .split(" ")
    .map((part) => part.trim())
    .filter((part) => part.length >= 3);

  return parts.length > 0 && parts.every((part) => name.includes(part));
}

async function readTableByNumber(args: {
  db: SB;
  restaurantId: string;
  tableNumber: number;
}) {
  const { data, error } = await args.db
    .from("table_occupancy")
    .select(
      "id, table_number, status, capacity, current_reservation_id, check_in_time, guests_count",
    )
    .eq("restaurant_id", args.restaurantId)
    .eq("table_number", args.tableNumber)
    .maybeSingle();

  if (error || !data?.id) return null;
  return data as Record<string, unknown>;
}

async function writeTableEvent(args: {
  db: SB;
  restaurantId: string;
  tableId: unknown;
  eventType: string;
  eventTime?: string;
}) {
  await args.db.from("table_events").insert({
    table_id: compactText(args.tableId, 120),
    restaurant_id: args.restaurantId,
    event_type: args.eventType,
    source: "nora",
    event_time: args.eventTime || new Date().toISOString(),
  });
}

function buildArrivalChoiceCard(reservations: ReservationRow[]) {
  const options = reservations.slice(0, 3).map((reservation) => ({
    label: `${reservation.time || "--:--"} ${reservation.name}`,
    quickReply: `Segna arrivato ${reservation.name}`,
    actionLabel: "Segna",
  }));

  return buildAssistantChoiceCard({
    title: "Arrivo cliente",
    subtitle: "Ho trovato piu prenotazioni possibili. Scegli quella giusta.",
    options: [
      ...options,
      {
        label: "Apri check-in",
        target: "/admin/checkin",
        actionLabel: "Apri",
      },
    ],
  });
}

function readPreviousProposals(activeFlowData: Record<string, unknown>) {
  const raw = Array.isArray(activeFlowData.assignmentProposals)
    ? activeFlowData.assignmentProposals
    : [];

  return raw
    .map((item) => {
      if (!item || typeof item !== "object") return null;
      const row = item as Record<string, unknown>;
      const proposal: AssignmentProposal = {
        reservationId: compactText(row.reservationId, 120),
        reservationName: compactText(row.reservationName, 120),
        reservationTime: compactText(row.reservationTime, 20),
        reservationPax: safeNumber(row.reservationPax, 0),
        tableId: compactText(row.tableId, 120),
        tableNumber: safeNumber(row.tableNumber, 0),
        areaName: compactText(row.areaName, 120),
      };
      return proposal.reservationId && proposal.tableId && proposal.tableNumber
        ? proposal
        : null;
    })
    .filter((item): item is AssignmentProposal => Boolean(item));
}

async function fetchReservations(db: SB, restaurantId: string) {
  const today = getLocalISODate();
  const { data, error } = await db
    .from("reservations")
    .select(
      "id, name, phone, date, time, pax, adults, children, area, table_number, status, notes, special_requests, checked_in_at",
    )
    .eq("restaurant_id", restaurantId)
    .eq("date", today)
    .order("time", { ascending: true })
    .limit(120);

  if (error || !Array.isArray(data)) return [];

  return data
    .map((row: Record<string, unknown>) => {
      const pax =
        safeNumber(row.pax, 0) ||
        safeNumber(row.adults, 0) + safeNumber(row.children, 0);

      const normalized: ReservationRow = {
        id: compactText(row.id, 120),
        name: compactText(row.name, 120) || "Ospite",
        phone: compactText(row.phone, 80),
        date: compactText(row.date, 20),
        time: compactText(row.time, 20).slice(0, 5),
        pax,
        area: compactText(row.area, 120),
        tableNumber:
          row.table_number === null || row.table_number === undefined
            ? null
            : safeNumber(row.table_number, 0),
        status: normalizeStatus(row.status || "confirmed"),
        notes: compactText(row.notes, 220),
        specialRequests: compactText(row.special_requests, 220),
        checkedInAt: compactText(row.checked_in_at, 80),
      };

      return normalized.id && !isCancelledStatus(normalized.status)
        ? normalized
        : null;
    })
    .filter((row: ReservationRow | null): row is ReservationRow => Boolean(row));
}

async function fetchTables(db: SB, restaurantId: string) {
  const { data, error } = await db
    .from("table_occupancy")
    .select(
      "id, restaurant_id, area_id, table_number, table_label, status, capacity, current_reservation_id, guests_count, restaurant_areas(name)",
    )
    .eq("restaurant_id", restaurantId)
    .order("table_number", { ascending: true })
    .limit(160);

  if (error || !Array.isArray(data)) return [];

  return data
    .map((row: Record<string, unknown>) => {
      const area = row.restaurant_areas;
      const areaName =
        area && typeof area === "object"
          ? compactText((area as Record<string, unknown>).name, 120)
          : "";

      const table: TableRow = {
        id: compactText(row.id, 120),
        tableNumber: safeNumber(row.table_number, 0),
        areaId: compactText(row.area_id, 120),
        areaName,
        status: compactText(row.status, 80),
        capacity: safeNumber(row.capacity, 0),
        currentReservationId: compactText(row.current_reservation_id, 120),
        guestsCount:
          row.guests_count === null || row.guests_count === undefined
            ? null
            : safeNumber(row.guests_count, 0),
      };

      return table.id && table.tableNumber ? table : null;
    })
    .filter((row: TableRow | null): row is TableRow => Boolean(row));
}

function buildAssignmentProposals(args: {
  reservations: ReservationRow[];
  tables: TableRow[];
}) {
  const availableTables = args.tables
    .filter(isTableAvailable)
    .sort((a, b) => {
      const capacityDelta = a.capacity - b.capacity;
      if (capacityDelta !== 0) return capacityDelta;
      return a.tableNumber - b.tableNumber;
    });
  const usedTableIds = new Set<string>();
  const proposals: AssignmentProposal[] = [];

  const unassigned = args.reservations
    .filter((reservation) => reservation.tableNumber == null)
    .sort((a, b) => (a.time || "").localeCompare(b.time || ""));

  for (const reservation of unassigned) {
    const sameAreaTable = availableTables.find(
      (table) =>
        !usedTableIds.has(table.id) &&
        table.capacity >= reservation.pax &&
        sameArea(table.areaName, reservation.area),
    );
    const anyTable = availableTables.find(
      (table) =>
        !usedTableIds.has(table.id) &&
        (!table.capacity || table.capacity >= reservation.pax),
    );
    const table = sameAreaTable || anyTable;
    if (!table) continue;

    usedTableIds.add(table.id);
    proposals.push({
      reservationId: reservation.id,
      reservationName: reservation.name,
      reservationTime: reservation.time,
      reservationPax: reservation.pax,
      tableId: table.id,
      tableNumber: table.tableNumber,
      areaName: table.areaName,
    });
  }

  return proposals.slice(0, 12);
}

function buildFrontofficeAnswer(args: {
  reservations: ReservationRow[];
  tables: TableRow[];
  proposals: AssignmentProposal[];
}) {
  const unassigned = args.reservations.filter((r) => r.tableNumber == null);
  const checkedIn = args.reservations.filter((r) => r.checkedInAt);
  const notes = args.reservations.filter((r) => r.notes || r.specialRequests);
  const freeTables = args.tables.filter(isTableAvailable);
  const occupiedTables = args.tables.filter(
    (table) => normalizeStatus(table.status) === "occupied",
  );

  const done = [
    "Ho letto sala, prenotazioni e check-in di oggi.",
    `Quadro: ${args.reservations.length} prenotazioni, ${checkedIn.length} check-in, ${freeTables.length} tavoli liberi, ${occupiedTables.length} occupati.`,
  ];
  const prepared: string[] = [];
  const needsConfirmation: string[] = [];
  const blocked: string[] = [];
  const criticalities: string[] = [];

  if (unassigned.length) {
    criticalities.push(
      `${unassigned.length} prenotazioni sono ancora senza tavolo.`,
    );
  } else {
    done.push("Le prenotazioni risultano gia assegnate ai tavoli.");
  }

  if (notes.length) {
    const preview = notes
      .slice(0, 4)
      .map((r) => `${r.time || "--:--"} ${r.name}: ${r.notes || r.specialRequests}`)
      .join(" | ");
    criticalities.push(`Note da passare alla sala: ${preview}.`);
  }

  if (args.proposals.length) {
    for (const proposal of args.proposals.slice(0, 6)) {
      prepared.push(
        `${proposal.reservationTime || "--:--"} ${proposal.reservationName} (${proposal.reservationPax} pax) -> tavolo ${proposal.tableNumber}${proposal.areaName ? `, ${proposal.areaName}` : ""}`,
      );
    }
    needsConfirmation.push(
      "Se mi dici `applica proposta`, aggiorno davvero prenotazioni e tavoli.",
    );
  } else if (unassigned.length) {
    blocked.push(
      "Non ho trovato una proposta pulita con i tavoli liberi attuali: serve controllo umano in mappa tavoli.",
    );
  }

  return buildNoraOperationsCommandAnswer({
    done,
    prepared,
    needsConfirmation,
    blocked,
    criticalities,
    nextMove: args.proposals.length
      ? "conferma la proposta se vuoi applicarla, oppure apri la mappa tavoli."
      : "apri la mappa tavoli e controlla i punti rimasti.",
  });
}

function buildFrontofficeChoiceCard(proposals: AssignmentProposal[]) {
  return buildAssistantChoiceCard({
    title: "Sala di oggi",
    subtitle: proposals.length
      ? "Ho preparato una proposta tavoli applicabile."
      : "Apri la sala per controllare il quadro.",
    options: [
      proposals.length
        ? {
            label: "Applica proposta",
            quickReply: "Applica proposta sala",
            actionLabel: "Applica",
            tone: "positive",
          }
        : {
            label: "Apri mappa tavoli",
            target: "/admin/tables/advanced-page",
            actionLabel: "Apri",
          },
      {
        label: "Apri prenotazioni oggi",
        target: "/admin/prenotazioni",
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

async function applyAssignmentProposals(args: {
  db: SB;
  restaurantId: string;
  proposals: AssignmentProposal[];
}) {
  const applied: AssignmentProposal[] = [];
  const failed: Array<{ proposal: AssignmentProposal; reason: string }> = [];

  for (const proposal of args.proposals.slice(0, 12)) {
    const reservationUpdate = await args.db
      .from("reservations")
      .update({
        table_number: proposal.tableNumber,
        ...(proposal.areaName ? { area: proposal.areaName } : {}),
      })
      .eq("restaurant_id", args.restaurantId)
      .eq("id", proposal.reservationId)
      .is("table_number", null)
      .select("id")
      .maybeSingle();

    if (reservationUpdate.error || !reservationUpdate.data) {
      failed.push({
        proposal,
        reason: "prenotazione gia cambiata o non aggiornata",
      });
      continue;
    }

    const tableUpdate = await args.db
      .from("table_occupancy")
      .update({
        status: "reserved",
        current_reservation_id: proposal.reservationId,
        guests_count: proposal.reservationPax || null,
        check_in_time: null,
        actual_check_out: null,
      })
      .eq("restaurant_id", args.restaurantId)
      .eq("id", proposal.tableId)
      .is("current_reservation_id", null)
      .select("id")
      .maybeSingle();

    if (tableUpdate.error || !tableUpdate.data) {
      failed.push({
        proposal,
        reason: "tavolo gia cambiato o non aggiornato",
      });
      continue;
    }

    applied.push(proposal);
  }

  return { applied, failed };
}

async function markReservationArrived(args: {
  db: SB;
  restaurantId: string;
  reservation: ReservationRow;
}) {
  const nowIso = new Date().toISOString();

  const reservationUpdate = await args.db
    .from("reservations")
    .update({ checked_in_at: nowIso })
    .eq("restaurant_id", args.restaurantId)
    .eq("id", args.reservation.id)
    .is("checked_in_at", null)
    .select("id, checked_in_at")
    .maybeSingle();

  if (reservationUpdate.error) {
    return {
      ok: false,
      reason: "Non sono riuscita a registrare l'arrivo.",
      tableUpdated: false,
    };
  }

  if (!reservationUpdate.data && args.reservation.checkedInAt) {
    return {
      ok: true,
      reason: "Il cliente risultava gia arrivato.",
      tableUpdated: false,
    };
  }

  if (!reservationUpdate.data) {
    return {
      ok: false,
      reason: "La prenotazione e cambiata mentre la stavo aggiornando.",
      tableUpdated: false,
    };
  }

  let tableUpdated = false;
  if (args.reservation.tableNumber != null) {
    const tableRead = await args.db
      .from("table_occupancy")
      .select("id, current_reservation_id")
      .eq("restaurant_id", args.restaurantId)
      .eq("table_number", args.reservation.tableNumber)
      .maybeSingle();

    const currentReservationId = compactText(
      tableRead.data?.current_reservation_id,
      120,
    );

    if (
      tableRead.error ||
      !tableRead.data?.id ||
      (currentReservationId && currentReservationId !== args.reservation.id)
    ) {
      return {
        ok: true,
        reason: "",
        tableUpdated: false,
      };
    }

    const tableUpdate = await args.db
      .from("table_occupancy")
      .update({
        status: "occupied",
        current_reservation_id: args.reservation.id,
        guests_count: args.reservation.pax || null,
        check_in_time: nowIso,
      })
      .eq("restaurant_id", args.restaurantId)
      .eq("id", tableRead.data.id)
      .select("id")
      .maybeSingle();

    tableUpdated = Boolean(tableUpdate.data && !tableUpdate.error);
  }

  return {
    ok: true,
    reason: "",
    tableUpdated,
  };
}

async function handleArrivalAction(args: {
  db: SB;
  restaurantId: string;
  message: string;
}) {
  const reservations = await fetchReservations(args.db, args.restaurantId);
  const target = extractArrivalTarget(args.message);
  const candidates = reservations
    .filter((reservation) => !reservation.checkedInAt)
    .filter((reservation) => reservationMatchesTarget(reservation, target));

  if (!target.nameHint && !target.time && !target.tableNumber) {
    const nextArrivals = reservations
      .filter((reservation) => !reservation.checkedInAt)
      .slice(0, 5);

    return {
      answer: nextArrivals.length
        ? [
            "Mi serve riconoscere il cliente da segnare arrivato.",
            "Prossimi arrivi:",
            ...nextArrivals.map(
              (reservation) =>
                `- ${reservation.time || "--:--"} ${reservation.name}${reservation.tableNumber ? `, tavolo ${reservation.tableNumber}` : ", tavolo da assegnare"}`,
            ),
          ].join("\n")
        : "Non vedo altri arrivi di oggi da registrare.",
      action: { type: "navigate", target: "/admin/checkin" } as const,
      flowData: {
        topic: FRONT_OFFICE_TOPIC,
        arrivalAction: true,
        operatingContextStep: 2,
      },
      meta: {
        frontofficeAutonomy: true,
        frontofficeArrivalAction: true,
      },
    };
  }

  if (candidates.length !== 1) {
    return {
      answer: candidates.length
        ? "Ho trovato piu prenotazioni possibili: scegli quella giusta e la segno arrivata."
        : "Non trovo una prenotazione di oggi ancora da segnare con quei dati. Apri check-in e controlliamo nome, orario o tavolo.",
      action: { type: "navigate", target: "/admin/checkin" } as const,
      flowData: {
        topic: FRONT_OFFICE_TOPIC,
        arrivalAction: true,
        arrivalCandidates: candidates.slice(0, 5),
        operatingContextStep: 2,
      },
      meta: {
        frontofficeAutonomy: true,
        frontofficeArrivalAction: true,
        assistantChoiceCard: candidates.length
          ? buildArrivalChoiceCard(candidates)
          : undefined,
      },
    };
  }

  const reservation = candidates[0];
  const result = await markReservationArrived({
    db: args.db,
    restaurantId: args.restaurantId,
    reservation,
  });

  if (!result.ok) {
    return {
      answer: `${result.reason} Ti apro il check-in per controllarla subito.`,
      action: { type: "navigate", target: "/admin/checkin" } as const,
      flowData: {
        topic: FRONT_OFFICE_TOPIC,
        arrivalAction: true,
        arrivalFailed: true,
        operatingContextStep: 2,
      },
      meta: {
        frontofficeAutonomy: true,
        frontofficeArrivalAction: true,
        frontofficeArrivalFailed: true,
      },
    };
  }

  const tableLine =
    reservation.tableNumber != null
      ? result.tableUpdated
        ? ` Ho anche messo il tavolo ${reservation.tableNumber} come occupato.`
        : ` Il tavolo ${reservation.tableNumber} va controllato in mappa.`
      : " Non aveva ancora un tavolo assegnato: ti porto alla sala per sistemarlo.";

  return {
    answer: `Fatto: ho segnato arrivato ${reservation.name} (${reservation.pax || "-"} pax, ${reservation.time || "orario non indicato"}).${tableLine}`,
    action:
      reservation.tableNumber != null
        ? ({ type: "navigate", target: "/admin/checkin" } as const)
        : ({ type: "navigate", target: "/admin/tables/advanced-page" } as const),
    flowData: {
      topic: FRONT_OFFICE_TOPIC,
      arrivalAction: true,
      arrivedReservationId: reservation.id,
      arrivedReservationName: reservation.name,
      tableUpdated: result.tableUpdated,
      operatingContextStep: 3,
    },
    meta: {
      frontofficeAutonomy: true,
      frontofficeArrivalAction: true,
      frontofficeArrivalApplied: true,
      frontofficeArrivalTableUpdated: result.tableUpdated,
    },
  };
}

async function handleTableReleaseAction(args: {
  db: SB;
  restaurantId: string;
  message: string;
}) {
  const target = extractTableReleaseTarget(args.message);

  if (!target.tableNumber) {
    const tables = await fetchTables(args.db, args.restaurantId);
    const busyTables = tables.filter(
      (table) =>
        table.currentReservationId ||
        ["occupied", "reserved", "arriving"].includes(normalizeStatus(table.status)),
    );

    return {
      answer: busyTables.length
        ? "Dimmi quale tavolo devo liberare. Vedo questi tavoli in uso o prenotati."
        : "Non vedo tavoli in uso da liberare adesso.",
      action: { type: "navigate", target: "/admin/tables/advanced-page" } as const,
      flowData: {
        topic: FRONT_OFFICE_TOPIC,
        tableReleaseAction: true,
        operatingContextStep: 2,
      },
      meta: {
        frontofficeAutonomy: true,
        frontofficeTableReleaseAction: true,
        assistantChoiceCard: busyTables.length
          ? buildTableReleaseChoiceCard(busyTables)
          : undefined,
      },
    };
  }

  const tableRead = await args.db
    .from("table_occupancy")
    .select(
      "id, table_number, status, current_reservation_id, check_in_time, guests_count",
    )
    .eq("restaurant_id", args.restaurantId)
    .eq("table_number", target.tableNumber)
    .maybeSingle();

  if (tableRead.error || !tableRead.data?.id) {
    return {
      answer: `Non trovo il tavolo ${target.tableNumber}. Ti apro la mappa tavoli per controllare la numerazione.`,
      action: { type: "navigate", target: "/admin/tables/advanced-page" } as const,
      flowData: {
        topic: FRONT_OFFICE_TOPIC,
        tableReleaseAction: true,
        tableReleaseFailed: true,
        operatingContextStep: 2,
      },
      meta: {
        frontofficeAutonomy: true,
        frontofficeTableReleaseAction: true,
        frontofficeTableReleaseFailed: true,
      },
    };
  }

  const table = tableRead.data as Record<string, unknown>;
  const tableStatus = normalizeStatus(table.status);
  const currentReservationId = compactText(table.current_reservation_id, 120);
  const checkInTime = compactText(table.check_in_time, 80);
  const checkoutTime = new Date().toISOString();

  if (!currentReservationId && tableStatus === "available") {
    return {
      answer: `Il tavolo ${target.tableNumber} risulta gia libero.`,
      action: { type: "none" } as const,
      flowData: {
        topic: FRONT_OFFICE_TOPIC,
        tableReleaseAction: true,
        operatingContextStep: 3,
      },
      meta: {
        frontofficeAutonomy: true,
        frontofficeTableReleaseAction: true,
        frontofficeTableAlreadyFree: true,
      },
    };
  }

  const shouldCompleteReservation =
    !!currentReservationId && (tableStatus === "occupied" || !!checkInTime);

  if (currentReservationId && !shouldCompleteReservation) {
    return {
      answer: `Il tavolo ${target.tableNumber} sembra prenotato ma non ancora in servizio. Non lo chiudo come checkout: ti apro la mappa tavoli per sganciarlo o spostarlo senza chiudere la prenotazione.`,
      action: { type: "navigate", target: "/admin/tables/advanced-page" } as const,
      flowData: {
        topic: FRONT_OFFICE_TOPIC,
        tableReleaseAction: true,
        tableReleaseNeedsMap: true,
        operatingContextStep: 2,
      },
      meta: {
        frontofficeAutonomy: true,
        frontofficeTableReleaseAction: true,
        frontofficeTableReleaseNeedsMap: true,
      },
    };
  }

  if (shouldCompleteReservation) {
    await args.db
      .from("reservations")
      .update({
        check_out_at: checkoutTime,
        status: "completed",
      })
      .eq("restaurant_id", args.restaurantId)
      .eq("id", currentReservationId);
  }

  const tableUpdate = await args.db
    .from("table_occupancy")
    .update({
      status: "available",
      guests_count: 0,
      current_reservation_id: null,
      actual_check_out: checkoutTime,
      fully_seated: false,
      fully_seated_at: null,
    })
    .eq("restaurant_id", args.restaurantId)
    .eq("id", table.id)
    .select("id")
    .maybeSingle();

  if (tableUpdate.error || !tableUpdate.data) {
    return {
      answer: `Non sono riuscita a liberare il tavolo ${target.tableNumber}. Ti apro la mappa tavoli per controllarlo.`,
      action: { type: "navigate", target: "/admin/tables/advanced-page" } as const,
      flowData: {
        topic: FRONT_OFFICE_TOPIC,
        tableReleaseAction: true,
        tableReleaseFailed: true,
        operatingContextStep: 2,
      },
      meta: {
        frontofficeAutonomy: true,
        frontofficeTableReleaseAction: true,
        frontofficeTableReleaseFailed: true,
      },
    };
  }

  await args.db.from("table_events").insert({
    table_id: compactText(table.id, 120),
    restaurant_id: args.restaurantId,
    event_type: "checkout",
    source: "nora",
    event_time: checkoutTime,
  });

  return {
    answer: shouldCompleteReservation
      ? `Fatto: ho liberato il tavolo ${target.tableNumber} e chiuso la prenotazione collegata.`
      : `Fatto: ho liberato il tavolo ${target.tableNumber}.`,
    action: { type: "navigate", target: "/admin/tables/advanced-page" } as const,
    flowData: {
      topic: FRONT_OFFICE_TOPIC,
      tableReleaseAction: true,
      releasedTableNumber: target.tableNumber,
      completedReservation: shouldCompleteReservation,
      operatingContextStep: 3,
    },
    meta: {
      frontofficeAutonomy: true,
      frontofficeTableReleaseAction: true,
      frontofficeTableReleased: true,
      frontofficeCompletedReservation: shouldCompleteReservation,
    },
  };
}

async function handleFullySeatedAction(args: {
  db: SB;
  restaurantId: string;
  message: string;
}) {
  const target = extractFullySeatedTarget(args.message);

  if (!target.tableNumber) {
    return {
      answer: "Dimmi quale tavolo devo segnare come tutto seduto.",
      action: { type: "navigate", target: "/admin/tables/advanced-page" } as const,
      flowData: {
        topic: FRONT_OFFICE_TOPIC,
        fullySeatedAction: true,
        operatingContextStep: 2,
      },
      meta: {
        frontofficeAutonomy: true,
        frontofficeFullySeatedAction: true,
      },
    };
  }

  const tableRead = await args.db
    .from("table_occupancy")
    .select("id, table_number, status, current_reservation_id, fully_seated")
    .eq("restaurant_id", args.restaurantId)
    .eq("table_number", target.tableNumber)
    .maybeSingle();

  if (tableRead.error || !tableRead.data?.id) {
    return {
      answer: `Non trovo il tavolo ${target.tableNumber}. Ti apro la mappa tavoli per controllare la numerazione.`,
      action: { type: "navigate", target: "/admin/tables/advanced-page" } as const,
      flowData: {
        topic: FRONT_OFFICE_TOPIC,
        fullySeatedAction: true,
        fullySeatedFailed: true,
        operatingContextStep: 2,
      },
      meta: {
        frontofficeAutonomy: true,
        frontofficeFullySeatedAction: true,
        frontofficeFullySeatedFailed: true,
      },
    };
  }

  const table = tableRead.data as Record<string, unknown>;
  const status = normalizeStatus(table.status);
  const hasReservation = Boolean(compactText(table.current_reservation_id, 120));

  if (target.seated && status === "available" && !hasReservation) {
    return {
      answer: `Il tavolo ${target.tableNumber} risulta libero: non lo segno tutto seduto. Ti apro la mappa tavoli se va occupato prima.`,
      action: { type: "navigate", target: "/admin/tables/advanced-page" } as const,
      flowData: {
        topic: FRONT_OFFICE_TOPIC,
        fullySeatedAction: true,
        fullySeatedNeedsTableCheck: true,
        operatingContextStep: 2,
      },
      meta: {
        frontofficeAutonomy: true,
        frontofficeFullySeatedAction: true,
        frontofficeFullySeatedNeedsTableCheck: true,
      },
    };
  }

  const nowIso = new Date().toISOString();
  const tableUpdate = await args.db
    .from("table_occupancy")
    .update({
      fully_seated: target.seated,
      fully_seated_at: target.seated ? nowIso : null,
    })
    .eq("restaurant_id", args.restaurantId)
    .eq("id", table.id)
    .select("id")
    .maybeSingle();

  if (tableUpdate.error || !tableUpdate.data) {
    return {
      answer: `Non sono riuscita ad aggiornare il tavolo ${target.tableNumber}. Ti apro la mappa tavoli per controllarlo.`,
      action: { type: "navigate", target: "/admin/tables/advanced-page" } as const,
      flowData: {
        topic: FRONT_OFFICE_TOPIC,
        fullySeatedAction: true,
        fullySeatedFailed: true,
        operatingContextStep: 2,
      },
      meta: {
        frontofficeAutonomy: true,
        frontofficeFullySeatedAction: true,
        frontofficeFullySeatedFailed: true,
      },
    };
  }

  await args.db.from("table_events").insert({
    table_id: compactText(table.id, 120),
    restaurant_id: args.restaurantId,
    event_type: target.seated ? "fully_seated_on" : "fully_seated_off",
    source: "nora",
    event_time: nowIso,
  });

  return {
    answer: target.seated
      ? `Fatto: ho segnato il tavolo ${target.tableNumber} come tutto seduto.`
      : `Fatto: ho tolto il segnale tutto seduto dal tavolo ${target.tableNumber}.`,
    action: { type: "navigate", target: "/admin/tables/advanced-page" } as const,
    flowData: {
      topic: FRONT_OFFICE_TOPIC,
      fullySeatedAction: true,
      tableNumber: target.tableNumber,
      fullySeated: target.seated,
      operatingContextStep: 3,
    },
    meta: {
      frontofficeAutonomy: true,
      frontofficeFullySeatedAction: true,
      frontofficeFullySeatedApplied: true,
      frontofficeFullySeated: target.seated,
    },
  };
}

async function assignReservationToTable(args: {
  db: SB;
  restaurantId: string;
  reservation: ReservationRow;
  targetTableNumber: number;
}) {
  const targetTable = await readTableByNumber({
    db: args.db,
    restaurantId: args.restaurantId,
    tableNumber: args.targetTableNumber,
  });

  if (!targetTable) {
    return {
      ok: false,
      answer: `Non trovo il tavolo ${args.targetTableNumber}.`,
    };
  }

  const targetStatus = normalizeStatus(targetTable.status);
  const targetReservationId = compactText(targetTable.current_reservation_id, 120);
  if (
    targetReservationId &&
    targetReservationId !== args.reservation.id
  ) {
    return {
      ok: false,
      answer: `Il tavolo ${args.targetTableNumber} e gia collegato a un'altra prenotazione. Ti apro la mappa tavoli per scegliere senza sovrascrivere.`,
    };
  }

  if (["occupied", "reserved", "arriving"].includes(targetStatus) && !targetReservationId) {
    return {
      ok: false,
      answer: `Il tavolo ${args.targetTableNumber} non risulta libero. Ti apro la mappa tavoli per controllarlo.`,
    };
  }

  const nowIso = new Date().toISOString();
  const nextStatus = args.reservation.checkedInAt ? "occupied" : "reserved";

  const reservationUpdate = await args.db
    .from("reservations")
    .update({
      table_number: args.targetTableNumber,
    })
    .eq("restaurant_id", args.restaurantId)
    .eq("id", args.reservation.id)
    .select("id")
    .maybeSingle();

  if (reservationUpdate.error || !reservationUpdate.data) {
    return {
      ok: false,
      answer: "Non sono riuscita ad aggiornare la prenotazione.",
    };
  }

  const targetUpdate = await args.db
    .from("table_occupancy")
    .update({
      status: nextStatus,
      current_reservation_id: args.reservation.id,
      guests_count: args.reservation.pax || null,
      check_in_time: args.reservation.checkedInAt || null,
      fully_seated: false,
      fully_seated_at: null,
    })
    .eq("restaurant_id", args.restaurantId)
    .eq("id", targetTable.id)
    .select("id")
    .maybeSingle();

  if (targetUpdate.error || !targetUpdate.data) {
    return {
      ok: false,
      answer: "Ho aggiornato la prenotazione, ma non sono riuscita ad aggiornare il tavolo. Ti apro la mappa tavoli.",
    };
  }

  if (
    args.reservation.tableNumber != null &&
    args.reservation.tableNumber !== args.targetTableNumber
  ) {
    const previousTable = await readTableByNumber({
      db: args.db,
      restaurantId: args.restaurantId,
      tableNumber: args.reservation.tableNumber,
    });

    if (
      previousTable &&
      compactText(previousTable.current_reservation_id, 120) === args.reservation.id
    ) {
      await args.db
        .from("table_occupancy")
        .update({
          status: "available",
          current_reservation_id: null,
          guests_count: null,
          check_in_time: null,
          fully_seated: false,
          fully_seated_at: null,
        })
        .eq("restaurant_id", args.restaurantId)
        .eq("id", previousTable.id);
    }
  }

  await writeTableEvent({
    db: args.db,
    restaurantId: args.restaurantId,
    tableId: targetTable.id,
    eventType: args.reservation.tableNumber ? "nora_move_reservation" : "nora_assign_reservation",
    eventTime: nowIso,
  });

  return {
    ok: true,
    answer:
      args.reservation.tableNumber &&
      args.reservation.tableNumber !== args.targetTableNumber
        ? `Fatto: ho spostato ${args.reservation.name} dal tavolo ${args.reservation.tableNumber} al tavolo ${args.targetTableNumber}.`
        : `Fatto: ho assegnato ${args.reservation.name} al tavolo ${args.targetTableNumber}.`,
  };
}

async function handleFloorCommand(args: {
  db: SB;
  restaurantId: string;
  message: string;
}) {
  const command = parseFloorCommand(args.message);
  if (!command) return null;

  if (command.kind === "tableAvailability") {
    const table = await readTableByNumber({
      db: args.db,
      restaurantId: args.restaurantId,
      tableNumber: command.tableNumber,
    });

    if (!table) {
      return {
        answer: `Non trovo il tavolo ${command.tableNumber}. Ti apro la mappa tavoli per controllare la numerazione.`,
        action: { type: "navigate", target: "/admin/tables/advanced-page" } as const,
        flowData: { topic: FRONT_OFFICE_TOPIC, floorCommand: command.kind },
        meta: { frontofficeAutonomy: true, frontofficeFloorCommand: command.kind },
      };
    }

    const linkedReservationId = compactText(table.current_reservation_id, 120);
    if (!command.available && linkedReservationId) {
      return {
        answer: `Il tavolo ${command.tableNumber} e collegato a una prenotazione. Non lo blocco sopra un cliente: ti apro la mappa tavoli per spostarlo prima.`,
        action: { type: "navigate", target: "/admin/tables/advanced-page" } as const,
        flowData: { topic: FRONT_OFFICE_TOPIC, floorCommand: command.kind },
        meta: { frontofficeAutonomy: true, frontofficeFloorCommand: command.kind },
      };
    }

    const update = await args.db
      .from("table_occupancy")
      .update({
        status: command.available ? "available" : "unavailable",
        ...(command.available
          ? {}
          : {
              current_reservation_id: null,
              guests_count: null,
              check_in_time: null,
              fully_seated: false,
              fully_seated_at: null,
            }),
      })
      .eq("restaurant_id", args.restaurantId)
      .eq("id", table.id)
      .select("id")
      .maybeSingle();

    if (update.error || !update.data) {
      return {
        answer: `Non sono riuscita ad aggiornare il tavolo ${command.tableNumber}. Ti apro la mappa tavoli.`,
        action: { type: "navigate", target: "/admin/tables/advanced-page" } as const,
        flowData: { topic: FRONT_OFFICE_TOPIC, floorCommand: command.kind },
        meta: { frontofficeAutonomy: true, frontofficeFloorCommand: command.kind },
      };
    }

    await writeTableEvent({
      db: args.db,
      restaurantId: args.restaurantId,
      tableId: table.id,
      eventType: command.available ? "nora_table_available" : "nora_table_unavailable",
    });

    return {
      answer: command.available
        ? `Fatto: ho rimesso disponibile il tavolo ${command.tableNumber}.`
        : `Fatto: ho messo fuori uso il tavolo ${command.tableNumber}.`,
      action: { type: "navigate", target: "/admin/tables/advanced-page" } as const,
      flowData: { topic: FRONT_OFFICE_TOPIC, floorCommand: command.kind },
      meta: { frontofficeAutonomy: true, frontofficeFloorCommand: command.kind },
    };
  }

  if (command.kind === "guestCount") {
    const table = await readTableByNumber({
      db: args.db,
      restaurantId: args.restaurantId,
      tableNumber: command.tableNumber,
    });

    if (!table) {
      return {
        answer: `Non trovo il tavolo ${command.tableNumber}.`,
        action: { type: "navigate", target: "/admin/tables/advanced-page" } as const,
        flowData: { topic: FRONT_OFFICE_TOPIC, floorCommand: command.kind },
        meta: { frontofficeAutonomy: true, frontofficeFloorCommand: command.kind },
      };
    }

    const status = normalizeStatus(table.status);
    if (status === "available" && !compactText(table.current_reservation_id, 120)) {
      return {
        answer: `Il tavolo ${command.tableNumber} risulta libero: non aggiorno i coperti senza un tavolo in servizio.`,
        action: { type: "navigate", target: "/admin/tables/advanced-page" } as const,
        flowData: { topic: FRONT_OFFICE_TOPIC, floorCommand: command.kind },
        meta: { frontofficeAutonomy: true, frontofficeFloorCommand: command.kind },
      };
    }

    const update = await args.db
      .from("table_occupancy")
      .update({ guests_count: command.guestsCount })
      .eq("restaurant_id", args.restaurantId)
      .eq("id", table.id)
      .select("id")
      .maybeSingle();

    if (update.error || !update.data) {
      return {
        answer: `Non sono riuscita ad aggiornare i coperti del tavolo ${command.tableNumber}.`,
        action: { type: "navigate", target: "/admin/tables/advanced-page" } as const,
        flowData: { topic: FRONT_OFFICE_TOPIC, floorCommand: command.kind },
        meta: { frontofficeAutonomy: true, frontofficeFloorCommand: command.kind },
      };
    }

    await writeTableEvent({
      db: args.db,
      restaurantId: args.restaurantId,
      tableId: table.id,
      eventType: "nora_guest_count_update",
    });

    return {
      answer: `Fatto: ho aggiornato il tavolo ${command.tableNumber} a ${command.guestsCount} coperti.`,
      action: { type: "navigate", target: "/admin/tables/advanced-page" } as const,
      flowData: { topic: FRONT_OFFICE_TOPIC, floorCommand: command.kind },
      meta: { frontofficeAutonomy: true, frontofficeFloorCommand: command.kind },
    };
  }

  if (command.kind === "moveReservation") {
    const fromTable = await readTableByNumber({
      db: args.db,
      restaurantId: args.restaurantId,
      tableNumber: command.fromTableNumber,
    });

    const reservationId = compactText(fromTable?.current_reservation_id, 120);
    if (!fromTable || !reservationId) {
      return {
        answer: `Non vedo una prenotazione collegata al tavolo ${command.fromTableNumber}. Ti apro la mappa tavoli.`,
        action: { type: "navigate", target: "/admin/tables/advanced-page" } as const,
        flowData: { topic: FRONT_OFFICE_TOPIC, floorCommand: command.kind },
        meta: { frontofficeAutonomy: true, frontofficeFloorCommand: command.kind },
      };
    }

    const reservations = await fetchReservations(args.db, args.restaurantId);
    const reservation = reservations.find((row) => row.id === reservationId);
    if (!reservation) {
      return {
        answer: `Non riesco a leggere la prenotazione del tavolo ${command.fromTableNumber}. Ti apro la mappa tavoli.`,
        action: { type: "navigate", target: "/admin/tables/advanced-page" } as const,
        flowData: { topic: FRONT_OFFICE_TOPIC, floorCommand: command.kind },
        meta: { frontofficeAutonomy: true, frontofficeFloorCommand: command.kind },
      };
    }

    const result = await assignReservationToTable({
      db: args.db,
      restaurantId: args.restaurantId,
      reservation,
      targetTableNumber: command.toTableNumber,
    });

    return {
      answer: result.ok ? result.answer : `${result.answer} Ti apro la mappa tavoli.`,
      action: { type: "navigate", target: "/admin/tables/advanced-page" } as const,
      flowData: { topic: FRONT_OFFICE_TOPIC, floorCommand: command.kind },
      meta: { frontofficeAutonomy: true, frontofficeFloorCommand: command.kind },
    };
  }

  const reservations = await fetchReservations(args.db, args.restaurantId);
  const candidates = reservations.filter((reservation) =>
    reservationMatchesHint(reservation, command.reservationHint),
  );

  if (candidates.length !== 1) {
    return {
      answer: candidates.length
        ? "Ho trovato piu prenotazioni compatibili: apri la mappa e scegli quella giusta."
        : "Non trovo una prenotazione di oggi compatibile con quel nome.",
      action: { type: "navigate", target: "/admin/tables/advanced-page" } as const,
      flowData: { topic: FRONT_OFFICE_TOPIC, floorCommand: command.kind },
      meta: { frontofficeAutonomy: true, frontofficeFloorCommand: command.kind },
    };
  }

  const result = await assignReservationToTable({
    db: args.db,
    restaurantId: args.restaurantId,
    reservation: candidates[0],
    targetTableNumber: command.tableNumber,
  });

  return {
    answer: result.ok ? result.answer : `${result.answer} Ti apro la mappa tavoli.`,
    action: { type: "navigate", target: "/admin/tables/advanced-page" } as const,
    flowData: { topic: FRONT_OFFICE_TOPIC, floorCommand: command.kind },
    meta: { frontofficeAutonomy: true, frontofficeFloorCommand: command.kind },
  };
}

export async function handleFrontofficeAutonomyReply(args: {
  message: string;
  activeFlowData?: Record<string, unknown> | null;
  db: SB | null;
  restaurantId?: string | null;
}): Promise<FrontofficeReply | null> {
  const restaurantId = compactText(args.restaurantId, 120);
  const activeFlowData =
    args.activeFlowData && typeof args.activeFlowData === "object"
      ? args.activeFlowData
      : {};

  const previousTopic = compactText(activeFlowData.topic, 120);
  const previousProposals = readPreviousProposals(activeFlowData);
  const confirmingPrevious =
    previousTopic === FRONT_OFFICE_TOPIC &&
    previousProposals.length > 0 &&
    isConfirmMessage(args.message);

  const arrivalActionRequested = wantsArrivalAction(args.message);
  const tableReleaseRequested = wantsTableReleaseAction(args.message);
  const fullySeatedRequested = wantsFullySeatedAction(args.message);
  const floorCommandRequested = wantsFloorCommand(args.message);

  if (
    !confirmingPrevious &&
    !arrivalActionRequested &&
    !tableReleaseRequested &&
    !fullySeatedRequested &&
    !floorCommandRequested &&
    !wantsFrontofficeAutonomy(args.message)
  ) {
    return null;
  }

  if (!args.db || !restaurantId) {
    return {
      answer:
        "Non riesco a lavorare sulla sala perche manca il ristorante attivo.",
      action: { type: "none" },
      flowData: {
        topic: FRONT_OFFICE_TOPIC,
        error: "missing_restaurant_id",
      },
      meta: {
        frontofficeAutonomy: true,
        frontofficeError: "missing_restaurant_id",
      },
    };
  }

  if (floorCommandRequested) {
    return handleFloorCommand({
      db: args.db,
      restaurantId,
      message: args.message,
    });
  }

  if (fullySeatedRequested) {
    return handleFullySeatedAction({
      db: args.db,
      restaurantId,
      message: args.message,
    });
  }

  if (tableReleaseRequested) {
    return handleTableReleaseAction({
      db: args.db,
      restaurantId,
      message: args.message,
    });
  }

  if (arrivalActionRequested) {
    return handleArrivalAction({
      db: args.db,
      restaurantId,
      message: args.message,
    });
  }

  if (confirmingPrevious) {
    const result = await applyAssignmentProposals({
      db: args.db,
      restaurantId,
      proposals: previousProposals,
    });

    const lines = [
      result.applied.length
        ? `Fatto: ho assegnato ${result.applied.length} prenotazioni ai tavoli.`
        : "Non ho applicato assegnazioni.",
    ];

    if (result.failed.length) {
      lines.push(
        `${result.failed.length} non sono state applicate perche nel frattempo i dati sono cambiati: apri la mappa tavoli e controlliamo quelle rimaste.`,
      );
    }

    return {
      answer: lines.join(" "),
      action: { type: "navigate", target: "/admin/tables/advanced-page" },
      flowData: {
        topic: FRONT_OFFICE_TOPIC,
        appliedAssignments: result.applied,
        failedAssignments: result.failed,
        operatingContextStep: 3,
      },
      meta: {
        frontofficeAutonomy: true,
        noraOperationsCommandSuite: true,
        appliedAssignments: result.applied.length,
        failedAssignments: result.failed.length,
      },
    };
  }

  const [reservations, tables] = await Promise.all([
    fetchReservations(args.db, restaurantId),
    fetchTables(args.db, restaurantId),
  ]);
  const proposals = buildAssignmentProposals({ reservations, tables });

  return {
    answer: buildFrontofficeAnswer({ reservations, tables, proposals }),
    action: { type: "none" },
    flowData: {
      topic: FRONT_OFFICE_TOPIC,
      assignmentProposals: proposals,
      reservationCount: reservations.length,
      tableCount: tables.length,
      operatingContextStep: proposals.length ? 2 : 1,
    },
    meta: {
      frontofficeAutonomy: true,
      noraOperationsCommandSuite: true,
      frontofficeReservationCount: reservations.length,
      frontofficeTableCount: tables.length,
      frontofficeAssignmentProposalCount: proposals.length,
      assistantChoiceCard: buildFrontofficeChoiceCard(proposals) || undefined,
    },
  };
}
