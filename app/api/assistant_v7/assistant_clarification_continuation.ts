import {
  isLightOperationalFlowType,
  type LightOperationalFlowType,
  type StrongConsumedOperationalClarificationForBias,
} from "./assistant_light_operational_flow";

type ConsumedOperationalClarificationLike = {
  consumed?: boolean;
  consumedKind?: string | null;
  reason?: string | null;
  continuityContext?: {
    activeFlowType?: string | null;
    matchedSignals?: string[] | null;
  } | null;
};

export type StrongConsumedOperationalClarificationForShaping = {
  activeFlowType: LightOperationalFlowType;
  consumedKind: string;
  matchedSignals: string[];
  strongMatch: boolean;
};

export type ClarificationContinuationBias = {
  laneBiasInput: StrongConsumedOperationalClarificationForBias | null;
  shapingInput: StrongConsumedOperationalClarificationForShaping | null;
  promptBlock: string;
  shouldDeEmphasizeDocs: boolean;
};

function normalizeSignalList(input: unknown) {
  return Array.isArray(input)
    ? input
        .map((item) => String(item || "").trim())
        .filter(Boolean)
        .slice(0, 8)
    : [];
}

function isStrongClarificationKind(kind: string) {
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

function buildPostClarificationPromptBlock(args: {
  activeFlowType: LightOperationalFlowType;
  consumedKind: string;
  matchedSignals: string[];
}) {
  const flowHint =
    args.activeFlowType === "staff_planning"
      ? "Resta sulla copertura staff, non tornare a spiegazione generica."
      : args.activeFlowType === "event_operational_support"
        ? "Resta sull'evento aperto e chiudi il prossimo passo operativo."
        : args.activeFlowType === "service_orders_operational_support"
          ? "Resta sugli ordini di servizio e su chi deve fare cosa adesso."
          : args.activeFlowType === "operational_followup_timeframe"
            ? "Resta sul momento operativo appena chiarito."
            : "Resta sul tema operativo aperto e porta avanti il filo giusto.";

  return [
    "CONTINUITA_POST_CHIARIMENTO_CONSUMATO:",
    `- flow_operativo_attivo: ${args.activeFlowType}`,
    `- chiarimento_appena_risolto: ${args.consumedKind}`,
    `- segnali_risolti: ${
      args.matchedSignals.length ? args.matchedSignals.join(", ") : "followup_coerente"
    }`,
    "- Il chiarimento appena ricevuto e gia stato capito e agganciato al flow attivo.",
    "- Rispondi come prosecuzione diretta del task operativo aperto.",
    "- Non tornare su docs, manuale o spiegazione piatta se non serve davvero.",
    "- Usa il chiarimento consumato come vincolo forte per il prossimo passo utile.",
    `- ${flowHint}`,
  ].join("\n");
}

export function buildPostClarificationResolvedLead(
  consume?: StrongConsumedOperationalClarificationForShaping | null,
) {
  if (!consume?.strongMatch) return "";

  const kind = String(consume.consumedKind || "").trim().toLowerCase();
  const hasSignal = (value: string) =>
    consume.matchedSignals.some(
      (signal) => String(signal || "").trim().toLowerCase() === value,
    );

  if (consume.activeFlowType === "staff_planning") {
    if (kind.includes("timeframe")) return "Chiarito il periodo, chiudiamo la copertura giusta.";
    if (kind.includes("service_moment")) return "Chiarito il servizio, stringiamo la copertura su quel momento.";
    if (kind.includes("department")) return "Chiarito il reparto, restiamo lì e chiudiamo il passo utile.";
    if (kind.includes("roles")) return "Chiariti i ruoli, passiamo alla copertura concreta.";
    if (kind.includes("team_scope") || kind.includes("people_scope")) {
      return "Chiarito il perimetro squadra, chiudiamo la manovra operativa giusta.";
    }
    return "Restando su questa copertura, andiamo al passo operativo successivo.";
  }

  if (consume.activeFlowType === "event_operational_support") {
    if (hasSignal("canonical:preventivo")) {
      return "Chiarito che siamo sul preventivo, chiudiamo adesso cosa proporre al cliente.";
    }
    if (hasSignal("canonical:richiesta_cliente")) {
      return "Chiarita la richiesta cliente, stringiamo subito il prossimo passo operativo.";
    }
    if (hasSignal("canonical:scheda_evento")) {
      return "Chiarito che siamo sulla scheda evento, sistemiamo adesso il punto aperto.";
    }
    if (hasSignal("canonical:buffet")) {
      return "Chiarito che parliamo del buffet, chiudiamo il blocco operativo giusto.";
    }
    if (hasSignal("canonical:aperitivo")) {
      return "Chiarito che parliamo dell'aperitivo, stringiamo subito il passaggio operativo utile.";
    }
    if (hasSignal("canonical:menu")) {
      return "Chiarito che il punto e il menu, chiudiamo adesso la proposta utile.";
    }
    if (kind.includes("timeframe")) {
      return "Chiarito il momento evento, andiamo subito al passaggio operativo giusto.";
    }
    return "Chiarito il punto evento, andiamo subito al prossimo passo operativo.";
  }

  if (consume.activeFlowType === "service_orders_operational_support") {
    return "Chiarito il punto ordini, stringiamo adesso chi deve fare cosa.";
  }

  if (consume.activeFlowType === "operational_followup_timeframe") {
    return "Chiarito il momento operativo, chiudiamo adesso la priorità giusta.";
  }

  return "Chiarito il punto, restiamo su questo filo operativo e chiudiamo il passo utile.";
}

export function buildClarificationContinuationBias(args: {
  consumedClarification?: ConsumedOperationalClarificationLike | null;
  isReservationIntentNow?: boolean;
}): ClarificationContinuationBias {
  const consumed = args.consumedClarification;
  if (!consumed?.consumed || args.isReservationIntentNow) {
    return {
      laneBiasInput: null,
      shapingInput: null,
      promptBlock: "",
      shouldDeEmphasizeDocs: false,
    };
  }

  const activeFlowType = String(
    consumed.continuityContext?.activeFlowType || "",
  ).trim();
  if (!isLightOperationalFlowType(activeFlowType)) {
    return {
      laneBiasInput: null,
      shapingInput: null,
      promptBlock: "",
      shouldDeEmphasizeDocs: false,
    };
  }

  const consumedKind = String(consumed.consumedKind || "").trim();
  const matchedSignals = normalizeSignalList(
    consumed.continuityContext?.matchedSignals,
  );
  const hasCanonicalSignals = matchedSignals.some(
    (signal) =>
      signal.startsWith("canonical:") ||
      signal.startsWith("numeric:") ||
      signal.startsWith("expected_"),
  );
  const strongMatch =
    hasCanonicalSignals ||
    isStrongClarificationKind(consumedKind) ||
    matchedSignals.length >= 2;

  return {
    laneBiasInput: {
      activeFlowType,
      consumedKind,
      matchedSignals,
      sameTurn: true,
    },
    shapingInput: {
      activeFlowType,
      consumedKind,
      matchedSignals,
      strongMatch,
    },
    promptBlock: buildPostClarificationPromptBlock({
      activeFlowType,
      consumedKind: consumedKind || "followup_operativo",
      matchedSignals,
    }),
    shouldDeEmphasizeDocs: true,
  };
}
