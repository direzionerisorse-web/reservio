import type { ParsedIntent } from "./2_nlp_and_parsing";
import {
  detectTaskRuntimeOperationalFocus,
  type TaskRuntimeActionHint,
} from "./assistant_task_runtime_clarification";

export type LightOperationalFlowType =
  | "staff_planning"
  | "event_operational_support"
  | "service_orders_operational_support"
  | "operational_followup_timeframe"
  | "generic_operational_support";

export type LightOperationalFollowUpContext = {
  activeFlowType: LightOperationalFlowType;
  shouldForceContinuity: boolean;
  reason: string;
  matchedSignals: string[];
  promptBlock: string;
  taskFocus: "reservation_management" | "table_management" | "staff_planning" | null;
};

export type LightOperationalLaneBias = {
  shouldBiasLane: boolean;
  shouldBiasShaping: boolean;
  preferredLane:
    | "local_operational_reply"
    | "director_operational_reply"
    | "memory_continuity_reply";
  preferredFlowType: LightOperationalFlowType;
  preferredShapingMode:
    | "operational_continuation"
    | "operational_followup_continuation";
  meta: {
    biasApplied: boolean;
    biasReason: string;
    biasKind: LightOperationalFlowType;
  };
};

export type StrongConsumedOperationalClarificationForBias = {
  activeFlowType: LightOperationalFlowType;
  consumedKind: string;
  matchedSignals: string[];
  sameTurn: boolean;
};

function isStrongConsumedClarificationKind(kind: string) {
  const normalized = String(kind || "").trim().toLowerCase();
  if (!normalized) return false;

  return (
    normalized.includes("timeframe") ||
    normalized.includes("service_moment") ||
    normalized.includes("department") ||
    normalized.includes("team_scope") ||
    normalized.includes("people_scope") ||
    normalized.includes("roles") ||
    normalized.includes("generic_scope") ||
    normalized.includes("booked_basis") ||
    normalized.includes("standard_basis") ||
    normalized.includes("execution") ||
    normalized.includes("arrival")
  );
}

function normalizeLookupText(input: unknown): string {
  return String(input || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function countWords(input: string) {
  return String(input || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
}

export function isLightOperationalFlowType(
  flowType: unknown,
): flowType is LightOperationalFlowType {
  const value = String(flowType || "")
    .trim()
    .toLowerCase();

  return (
    value === "staff_planning" ||
    value === "event_operational_support" ||
    value === "service_orders_operational_support" ||
    value === "operational_followup_timeframe" ||
    value === "generic_operational_support"
  );
}

export function detectLightOperationalFollowUpContext(args: {
  userMessage: string;
  activeFlowType?: string | null;
  parsed?: ParsedIntent | null;
  taskRuntimeAction?: TaskRuntimeActionHint | null;
}): LightOperationalFollowUpContext | null {
  const activeFlowType = String(args.activeFlowType || "")
    .trim()
    .toLowerCase();

  if (!isLightOperationalFlowType(activeFlowType)) return null;

  const rawMessage = String(args.userMessage || "").trim();
  const normalized = normalizeLookupText(rawMessage);
  if (!normalized) return null;

  const parsedType = String(args.parsed?.type || "")
    .trim()
    .toLowerCase();
  const taskFocus = detectTaskRuntimeOperationalFocus(args.taskRuntimeAction);

  const isShortFollowUp =
    rawMessage.length <= 90 || countWords(rawMessage) <= 10;

  const temporalSignals = [
    "oggi",
    "domani",
    "dopodomani",
    "stasera",
    "stanotte",
    "pranzo",
    "cena",
    "serale",
    "mattina",
    "pomeriggio",
    "sabato",
    "domenica",
    "lunedi",
    "martedi",
    "mercoledi",
    "giovedi",
    "venerdi",
  ].filter((x) => normalized.includes(x));

  const staffingSignals = [
    "persona",
    "persone",
    "sala",
    "cucina",
    "bar",
    "accoglienza",
    "turno",
    "turni",
    "staff",
    "squadra",
    "copertura",
    "reparti",
    "ruoli",
  ].filter((x) => normalized.includes(x));

  const serviceOrderSignals = [
    "ordine",
    "ordini",
    "reparto",
    "reparti",
    "consegna",
    "consegne",
    "preparazione",
    "passaggio",
    "supporto",
  ].filter((x) => normalized.includes(x));

  const eventSignals = [
    "evento",
    "eventi",
    "preventivo",
    "preventivi",
    "richiesta",
    "cliente",
    "ospiti",
    "invitati",
    "data",
    "festa",
    "feste",
    "compleanno",
    "torta",
    "menu",
    "aperitivo",
    "serale",
    "sabato",
  ].filter((x) => normalized.includes(x));

  const quantitySignals = /\b(uno|una|due|tre|quattro|cinque|\d+)\b/.test(
    normalized,
  )
    ? ["quantity_hint"]
    : [];

  const setupSignals = [
    "anagrafica",
    "locale",
    "indirizzo",
    "contatti",
    "telefono",
    "email",
    "mail",
    "sale",
    "aree",
    "tavoli",
    "numerazione",
    "mappa",
    "orari",
    "slot",
    "capienza",
    "chiusura",
  ].filter((x) => normalized.includes(x));

  const reservationSignals = [
    "prenotazioni",
    "prenotazione",
    "booking",
    "calendario",
    "agenda",
    "checkin",
    "check in",
    "cliente",
    "clienti",
  ].filter((x) => normalized.includes(x));

  const tableSignals = [
    "tavoli",
    "tavolo",
    "piantina",
    "mappa",
    "dehors",
    "veranda",
    "posti",
    "coperti",
  ].filter((x) => normalized.includes(x));

  const progressionSignals = [
    "continua",
    "vai avanti",
    "passiamo",
    "proseguiamo",
    "adesso",
    "poi",
    "dopo",
    "prossimo",
  ].filter((x) => normalized.includes(x));

  const genericShortSignals = [
    ...temporalSignals,
    ...staffingSignals,
    ...serviceOrderSignals,
    ...eventSignals,
    ...setupSignals,
    ...reservationSignals,
    ...tableSignals,
    ...progressionSignals,
    ...quantitySignals,
  ];

  const parsedAlreadyAligned =
    parsedType === activeFlowType ||
    (activeFlowType === "staff_planning" && parsedType === "staff_planning") ||
    (activeFlowType === "event_operational_support" &&
      parsedType === "event_operational_support") ||
    (activeFlowType === "service_orders_operational_support" &&
      parsedType === "service_orders_operational_support");

  let matchedSignals: string[] = [];
  let reason = "light_operational_followup_not_detected";

  if (activeFlowType === "operational_followup_timeframe") {
    matchedSignals = temporalSignals;
    reason = matchedSignals.length
      ? "temporal_followup_on_active_operational_flow"
      : reason;
  } else if (activeFlowType === "staff_planning") {
    matchedSignals = [...temporalSignals, ...staffingSignals, ...quantitySignals];
    reason = matchedSignals.length
      ? "staff_followup_on_active_flow"
      : reason;
  } else if (activeFlowType === "event_operational_support") {
    matchedSignals = [...temporalSignals, ...eventSignals, ...quantitySignals];
    reason = matchedSignals.length
      ? "event_followup_on_active_flow"
      : reason;
  } else if (activeFlowType === "service_orders_operational_support") {
    matchedSignals = [
      ...temporalSignals,
      ...serviceOrderSignals,
      ...staffingSignals,
    ];
    reason = matchedSignals.length
      ? "service_orders_followup_on_active_flow"
      : reason;
  } else if (activeFlowType === "generic_operational_support") {
    if (taskFocus === "reservation_management") {
      matchedSignals = [...temporalSignals, ...reservationSignals, ...quantitySignals];
      reason = matchedSignals.length
        ? "reservation_followup_on_generic_operational_flow"
        : reason;
    } else if (taskFocus === "table_management") {
      matchedSignals = [...tableSignals, ...staffingSignals, ...quantitySignals];
      reason = matchedSignals.length
        ? "table_followup_on_generic_operational_flow"
        : reason;
    } else {
      matchedSignals = genericShortSignals;
      reason = matchedSignals.length
        ? "generic_operational_followup_on_active_flow"
        : reason;
    }
  }

  const shouldForceContinuity =
    parsedAlreadyAligned || (isShortFollowUp && matchedSignals.length > 0);

  if (!shouldForceContinuity) return null;

  const promptBlock = [
    "CONTINUITA_FLOW_OPERATIVO_ATTIVO:",
    `- flow_attivo: ${activeFlowType}`,
    taskFocus ? `- focus_task_runtime: ${taskFocus}` : "",
    `- motivo_continuita: ${reason}`,
    `- segnali_followup: ${matchedSignals.length ? matchedSignals.join(", ") : "parsed_alignment"}`,
    "- Tratta questo messaggio come seguito del tema operativo già aperto.",
    "- Non rileggerlo come nuova richiesta schiacciata solo dalla pagina aperta.",
    "- Non far vincere la corsia docs/manuale se il follow-up è breve ma coerente col flow attivo.",
    "- Integra il nuovo dettaglio dentro il tema operativo già in corso.",
  ].join("\n");

  return {
    activeFlowType,
    shouldForceContinuity,
    reason,
    matchedSignals,
    promptBlock,
    taskFocus,
  };
}

export function buildLightOperationalLaneBias(args: {
  activeFlowType?: string | null;
  followUpContext?: LightOperationalFollowUpContext | null;
  currentLane?: string | null;
  shouldPreferOperationalReplyFromBrain?: boolean;
  isReservationIntentNow?: boolean;
  consumedClarification?: StrongConsumedOperationalClarificationForBias | null;
}) {
  const activeFlowType = String(args.activeFlowType || "")
    .trim()
    .toLowerCase();

  const currentLane = String(args.currentLane || "")
    .trim()
    .toLowerCase();
  const consumedClarification = args.consumedClarification ?? null;
  const consumedKind = String(consumedClarification?.consumedKind || "")
    .trim()
    .toLowerCase();
  const hasStrongConsumedClarification =
    !!consumedClarification &&
    consumedClarification.sameTurn &&
    consumedClarification.activeFlowType === activeFlowType &&
    isLightOperationalFlowType(consumedClarification.activeFlowType) &&
    (consumedClarification.matchedSignals.some(
      (signal) =>
        signal.startsWith("canonical:") ||
        signal.startsWith("numeric:") ||
        signal.startsWith("expected_"),
    ) ||
      isStrongConsumedClarificationKind(consumedKind) ||
      consumedClarification.matchedSignals.length >= 2);

  if (
    args.isReservationIntentNow ||
    (!args.followUpContext?.shouldForceContinuity &&
      !hasStrongConsumedClarification) ||
    !isLightOperationalFlowType(activeFlowType)
  ) {
    return null;
  }

  const laneLooksTooGeneric =
    !currentLane ||
    currentLane === "docs_help_reply" ||
    currentLane === "llm_general_reply" ||
    (hasStrongConsumedClarification && currentLane === "memory_continuity_reply");

  const shouldBiasLane =
    laneLooksTooGeneric ||
    !!args.shouldPreferOperationalReplyFromBrain ||
    hasStrongConsumedClarification;

  if (!shouldBiasLane) {
    return null;
  }

  const preferredLane =
    currentLane === "director_operational_reply"
      ? "director_operational_reply"
      : currentLane === "memory_continuity_reply"
        ? "memory_continuity_reply"
      : hasStrongConsumedClarification &&
          activeFlowType === "generic_operational_support"
        ? "local_operational_reply"
      : "local_operational_reply";

  return {
    shouldBiasLane: true,
    shouldBiasShaping: true,
    preferredLane,
    preferredFlowType: activeFlowType,
    preferredShapingMode: "operational_followup_continuation",
    meta: {
      biasApplied: true,
      biasReason: hasStrongConsumedClarification
        ? "strong_consumed_operational_clarification_bias"
        : "light_operational_followup_bias",
      biasKind: activeFlowType,
    },
  } satisfies LightOperationalLaneBias;
}

export function buildLightOperationalContinuationPromptBlock(args: {
  laneBias?: LightOperationalLaneBias | null;
}) {
  if (!args.laneBias?.shouldBiasShaping) return "";

  return [
    "CONTINUITA_OPERATIVA_FORTE:",
    `- flow_operativo_da_proseguire: ${args.laneBias.preferredFlowType}`,
    "- Rispondi come prosecuzione diretta del tema già aperto.",
    "- Non ripartire da zero.",
    "- Non spostarti su docs/manuale se non serve davvero.",
    "- Non trasformare il follow-up breve in risposta generica.",
    "- Mantieni tono operativo, concreto e coerente col tema già in corso.",
  ].join("\n");
}
