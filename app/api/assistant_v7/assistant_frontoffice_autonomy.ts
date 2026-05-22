import { buildAssistantChoiceCard } from "./assistant_choice_card";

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

  const lines = [
    "Ho letto sala, prenotazioni e check-in di oggi.",
    "",
    `Quadro: ${args.reservations.length} prenotazioni, ${checkedIn.length} check-in, ${freeTables.length} tavoli liberi, ${occupiedTables.length} occupati.`,
  ];

  if (unassigned.length) {
    lines.push(
      `${unassigned.length} prenotazioni sono ancora senza tavolo.`,
    );
  } else {
    lines.push("Le prenotazioni risultano gia assegnate ai tavoli.");
  }

  if (notes.length) {
    const preview = notes
      .slice(0, 4)
      .map((r) => `${r.time || "--:--"} ${r.name}: ${r.notes || r.specialRequests}`)
      .join(" | ");
    lines.push(`Note da passare alla sala: ${preview}.`);
  }

  if (args.proposals.length) {
    lines.push("");
    lines.push("Proposta pronta:");
    for (const proposal of args.proposals.slice(0, 6)) {
      lines.push(
        `- ${proposal.reservationTime || "--:--"} ${proposal.reservationName} (${proposal.reservationPax} pax) -> tavolo ${proposal.tableNumber}${proposal.areaName ? `, ${proposal.areaName}` : ""}`,
      );
    }
    lines.push("");
    lines.push("Se mi dici `applica proposta`, aggiorno davvero prenotazioni e tavoli.");
  } else if (unassigned.length) {
    lines.push(
      "Non ho trovato una proposta pulita con i tavoli liberi attuali: serve controllo umano in mappa tavoli.",
    );
  }

  return lines.join("\n");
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

  if (!confirmingPrevious && !wantsFrontofficeAutonomy(args.message)) {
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
      frontofficeReservationCount: reservations.length,
      frontofficeTableCount: tables.length,
      frontofficeAssignmentProposalCount: proposals.length,
      assistantChoiceCard: buildFrontofficeChoiceCard(proposals) || undefined,
    },
  };
}
