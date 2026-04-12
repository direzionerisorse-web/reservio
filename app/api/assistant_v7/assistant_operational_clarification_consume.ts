import type { ActiveFlow } from "./1_core";
import { isLightOperationalFlowType } from "./1_core";
import type { ParsedIntent } from "./2_nlp_and_parsing";
import type { LightOperationalFlowType } from "./assistant_light_operational_flow";
import type { TargetedOperationalClarificationKind } from "./assistant_operational_clarification";

type ClarificationAnswerValue =
  | string
  | number
  | {
      value: string;
      canonical?: string;
      numeric?: number;
    };

export type ConsumedOperationalClarification = {
  consumed: true;
  updatedFlow: ActiveFlow;
  consumedKind: TargetedOperationalClarificationKind;
  answerValue: ClarificationAnswerValue;
  reason: string;
  continuityContext: {
    activeFlowType: LightOperationalFlowType;
    shouldForceContinuity: true;
    reason: string;
    matchedSignals: string[];
    promptBlock: string;
    taskFocus: "reservation_management" | "table_management" | "staff_planning" | null;
  };
};

function normalizeText(input: unknown): string {
  return String(input || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function tokenize(input: string) {
  return normalizeText(input)
    .split(" ")
    .map((x) => x.trim())
    .filter(Boolean);
}

function isMeaninglessShortConfirmation(normalized: string) {
  return (
    normalized === "ok" ||
    normalized === "va bene" ||
    normalized === "perfetto" ||
    normalized === "si" ||
    normalized === "sì" ||
    normalized === "certo"
  );
}

function looksLikeShortClarificationReply(raw: string) {
  const trimmed = String(raw || "").trim();
  if (!trimmed) return false;
  if (trimmed.includes("?")) return false;

  const tokens = tokenize(trimmed);
  if (!tokens.length) return false;
  if (trimmed.length > 80) return false;
  if (tokens.length > 10) return false;

  return true;
}

function looksLikeConflictingIntent(
  normalized: string,
  parsed?: ParsedIntent | null,
) {
  const parsedType = String(parsed?.type || "")
    .trim()
    .toLowerCase();

  if (
    parsedType === "create_reservation" ||
    parsedType === "modify_reservation" ||
    parsedType === "cancel_reservation" ||
    parsedType === "help" ||
    parsedType === "smalltalk" ||
    parsedType === "open_section" ||
    parsedType === "service_checklist" ||
    parsedType === "reservation_duplicate_check" ||
    parsedType === "reservation_anomaly_check"
  ) {
    return true;
  }

  return /\b(apri|aprimi|vai|portami|mostrami|aiuto|help|prenot|tavolo)\b/.test(
    normalized,
  );
}

function extractDepartmentCanonical(normalized: string) {
  const mapping = [
    { canonical: "sala", patterns: ["sala", "accoglienza"] },
    { canonical: "cucina", patterns: ["cucina", "forno", "pizzeria"] },
    { canonical: "bar", patterns: ["bar"] },
    { canonical: "pass", patterns: ["pass"] },
    { canonical: "lavaggio", patterns: ["lavaggio"] },
    { canonical: "coordinamento", patterns: ["coordinamento", "generale"] },
    { canonical: "servizio_completo", patterns: ["servizio", "complesso"] },
  ];

  for (const entry of mapping) {
    if (
      entry.patterns.some(
        (pattern) =>
          normalized === pattern ||
          normalized.includes(` ${pattern} `) ||
          normalized.startsWith(`${pattern} `) ||
          normalized.endsWith(` ${pattern}`),
      )
    ) {
      return entry.canonical;
    }
  }

  return null;
}

function extractServiceMomentCanonical(normalized: string) {
  if (
    /\b(pranzo|pranzo servizio|servizio pranzo|mattina|stamattina)\b/.test(
      normalized,
    )
  ) {
    return "pranzo";
  }

  if (
    /\b(sera|sera servizio|servizio sera|serale|stasera|cena|stanotte)\b/.test(
      normalized,
    )
  ) {
    return "sera";
  }

  if (/\b(preparazione)\b/.test(normalized)) return "preparazione";
  if (/\b(accoglienza)\b/.test(normalized)) return "accoglienza";
  if (/\b(servizio)\b/.test(normalized)) return "servizio";

  return null;
}

function extractHeadcountNumber(normalized: string) {
  const match = normalized.match(/\b(\d+)\b/);
  if (match) return Number(match[1]);

  const map: Record<string, number> = {
    uno: 1,
    una: 1,
    due: 2,
    tre: 3,
    quattro: 4,
    cinque: 5,
    sei: 6,
    sette: 7,
    otto: 8,
    nove: 9,
    dieci: 10,
  };

  for (const [word, value] of Object.entries(map)) {
    if (new RegExp(`\\b${word}\\b`).test(normalized)) return value;
  }

  return null;
}

function extractEventScopeCanonical(normalized: string) {
  if (/\b(preventivo|preventivi|quotazione)\b/.test(normalized)) {
    return "preventivo";
  }

  if (/\b(richiesta cliente|richiesta|cliente)\b/.test(normalized)) {
    return "richiesta_cliente";
  }

  if (/\b(scheda evento|evento confermato|scheda)\b/.test(normalized)) {
    return "scheda_evento";
  }

  if (/\b(buffet)\b/.test(normalized)) return "buffet";
  if (/\b(aperitivo)\b/.test(normalized)) return "aperitivo";
  if (/\b(menu concordato|menu)\b/.test(normalized)) return "menu";
  if (/\b(standard|servizio)\b/.test(normalized)) return "servizio";

  return null;
}

function buildConsumedAnswer(args: {
  clarificationKind: TargetedOperationalClarificationKind;
  userMessage: string;
}) {
  const raw = String(args.userMessage || "").trim();
  const normalized = normalizeText(raw);
  const tokens = tokenize(raw);

  switch (args.clarificationKind) {
    case "timeframe":
    case "service_moment": {
      const canonical = extractServiceMomentCanonical(normalized);
      const hasTemporalSignal =
        !!canonical ||
        /\b(oggi|domani|dopodomani|sabato|domenica|lunedi|martedi|mercoledi|giovedi|venerdi|pranzo|cena|sera|serale|mattina|pomeriggio|stasera)\b/.test(
          normalized,
        );

      if (!hasTemporalSignal) return null;

      return {
        answerValue: canonical
          ? { value: raw, canonical }
          : { value: raw },
        fieldKey:
          args.clarificationKind === "service_moment"
            ? "serviceMoment"
            : "timeframe",
        reason: `expected_${args.clarificationKind}_matched`,
        matchedSignals: [
          args.clarificationKind,
          canonical ? `canonical:${canonical}` : "temporal_text",
        ],
      };
    }

    case "department_scope": {
      const canonical = extractDepartmentCanonical(` ${normalized} `);
      if (!canonical) return null;

      return {
        answerValue: { value: raw, canonical },
        fieldKey: "departmentScope",
        reason: "expected_department_scope_matched",
        matchedSignals: ["department_scope", `canonical:${canonical}`],
      };
    }

    case "headcount_scope": {
      const numeric = extractHeadcountNumber(normalized);
      const hasHeadcountHint =
        numeric != null ||
        /\b(copertura|presenze|presenti|aggiungere|rinforzo|extra|turno)\b/.test(
          normalized,
        );

      if (!hasHeadcountHint) return null;

      return {
        answerValue:
          numeric != null ? { value: raw, numeric } : { value: raw },
        fieldKey: "headcountScope",
        reason: "expected_headcount_scope_matched",
        matchedSignals: [
          "headcount_scope",
          numeric != null ? `numeric:${numeric}` : "scope_text",
        ],
      };
    }

    case "event_scope": {
      const canonical = extractEventScopeCanonical(normalized);
      if (
        !/\b(evento|buffet|menu|concordato|festa|aperitivo|standard|servizio|preventivo|richiesta|cliente|ospiti|invitati|data)\b/.test(
          normalized,
        )
      ) {
        return null;
      }

      return {
        answerValue: canonical ? { value: raw, canonical } : { value: raw },
        fieldKey: "eventScope",
        reason: "expected_event_scope_matched",
        matchedSignals: canonical
          ? ["event_scope", `canonical:${canonical}`]
          : ["event_scope"],
      };
    }

    case "service_orders_scope": {
      if (
        !/\b(reparto|reparti|ordine|ordini|uscita|consegna|servizio|sala|cucina|bar)\b/.test(
          normalized,
        )
      ) {
        return null;
      }

      return {
        answerValue: { value: raw },
        fieldKey: "serviceOrdersScope",
        reason: "expected_service_orders_scope_matched",
        matchedSignals: ["service_orders_scope"],
      };
    }

    case "generic_scope":
    case "operational_scope": {
      if (isMeaninglessShortConfirmation(normalized)) return null;
      if (raw.length < 8 && tokens.length < 2) return null;

      return {
        answerValue: { value: raw },
        fieldKey:
          args.clarificationKind === "generic_scope"
            ? "genericScope"
            : "operationalScope",
        reason: `expected_${args.clarificationKind}_matched`,
        matchedSignals: [args.clarificationKind],
      };
    }
  }
}

export function consumePendingOperationalClarification(args: {
  userMessage: string;
  activeFlow?: ActiveFlow;
  parsed?: ParsedIntent | null;
}): ConsumedOperationalClarification | null {
  const activeFlow = args.activeFlow;
  if (!activeFlow || !isLightOperationalFlowType(activeFlow.type)) return null;

  const data =
    activeFlow.data && typeof activeFlow.data === "object" ? activeFlow.data : {};

  if (data.carryForwardPending !== true) return null;

  const clarificationKind = String(data.expectedClarificationKind || "")
    .trim()
    .toLowerCase() as TargetedOperationalClarificationKind;
  const lastQuestion = String(data.lastQuestion || "").trim();

  if (!clarificationKind || !lastQuestion) return null;
  if (!looksLikeShortClarificationReply(args.userMessage)) return null;

  const normalized = normalizeText(args.userMessage);
  if (!normalized) return null;
  if (looksLikeConflictingIntent(normalized, args.parsed)) return null;

  const consumedAnswer = buildConsumedAnswer({
    clarificationKind,
    userMessage: args.userMessage,
  });

  if (!consumedAnswer) return null;

  const existingAnswers =
    data.clarificationAnswersByKind &&
    typeof data.clarificationAnswersByKind === "object" &&
    !Array.isArray(data.clarificationAnswersByKind)
      ? data.clarificationAnswersByKind
      : {};

  const updatedFlow: ActiveFlow = {
    ...activeFlow,
    data: {
      ...data,
      carryForwardPending: false,
      expectedClarificationKind: null,
      clarificationAnswersByKind: {
        ...existingAnswers,
        [clarificationKind]: consumedAnswer.answerValue,
      },
      [consumedAnswer.fieldKey]: consumedAnswer.answerValue,
      lastClarificationAnswer: String(args.userMessage || "").trim(),
    },
  };

  return {
    consumed: true,
    updatedFlow,
    consumedKind: clarificationKind,
    answerValue: consumedAnswer.answerValue,
    reason: consumedAnswer.reason,
    continuityContext: {
      activeFlowType: String(activeFlow.type || "")
        .trim()
        .toLowerCase() as LightOperationalFlowType,
      shouldForceContinuity: true,
      reason: "consumed_pending_targeted_operational_clarification",
      matchedSignals: consumedAnswer.matchedSignals,
      promptBlock: [
        "CONTINUITA_FLOW_OPERATIVO_DA_CHIARIMENTO_CONSUMATO:",
        `- flow_attivo: ${String(activeFlow.type || "").trim().toLowerCase()}`,
        `- chiarimento_consumato: ${clarificationKind}`,
        `- motivo: ${consumedAnswer.reason}`,
        "- tratta il messaggio come risposta al chiarimento appena fatto",
        "- prosegui il tema operativo gia aperto",
        "- non aprire una nuova richiesta e non rifugiarti nel manuale",
      ].join("\n"),
      taskFocus: null,
    },
  };
}
