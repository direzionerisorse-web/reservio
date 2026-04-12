// app/api/assistant_v7/assistant_operational_clarification.ts
// Targeted Operational Clarification Continuity
// Mantiene vivi i mini-flow operativi leggeri quando il follow-up è coerente
// ma ancora troppo corto per chiudere bene il ragionamento.

import type { ParsedIntent } from "./2_nlp_and_parsing";
import {
  buildRuntimeClarificationOverride,
  detectTaskRuntimeOperationalFocus,
  type TaskRuntimeActionHint,
} from "./assistant_task_runtime_clarification";

export type TargetedOperationalClarificationFlow =
  | "staff_planning"
  | "event_operational_support"
  | "service_orders_operational_support"
  | "operational_followup_timeframe"
  | "generic_operational_support";

export type TargetedOperationalClarificationKind =
  | "timeframe"
  | "service_moment"
  | "department_scope"
  | "headcount_scope"
  | "operational_scope"
  | "event_scope"
  | "service_orders_scope"
  | "generic_scope";

export type TargetedOperationalClarificationResult = {
  shouldClarify: boolean;
  activeFlowType: TargetedOperationalClarificationFlow | null;
  clarificationKind: TargetedOperationalClarificationKind | null;
  clarificationQuestion: string;
  reason: string;
  matchedSignals: string[];
  promptBlock: string;
  meta: {
    detected: boolean;
    shortFollowUp: boolean;
    continuityConfirmed: boolean;
    reason: string;
    clarificationKind: TargetedOperationalClarificationKind | null;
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

function tokenize(input: string): string[] {
  return normalizeText(input)
    .split(" ")
    .map((x) => x.trim())
    .filter(Boolean);
}

function isSupportedFlow(
  flowType: unknown,
): flowType is TargetedOperationalClarificationFlow {
  const value = String(flowType || "").trim().toLowerCase();

  return (
    value === "staff_planning" ||
    value === "event_operational_support" ||
    value === "service_orders_operational_support" ||
    value === "operational_followup_timeframe" ||
    value === "generic_operational_support"
  );
}

function isShortOperationalFollowUp(text: string): boolean {
  if (!text) return false;

  const tokens = tokenize(text);
  if (!tokens.length) return false;

  if (text.length <= 28 && tokens.length <= 4) return true;
  if (text.length <= 18 && tokens.length <= 5) return true;

  return false;
}

function looksAlreadySelfSufficient(
  text: string,
  parsed: ParsedIntent | null | undefined,
): boolean {
  const normalized = normalizeText(text);
  const parsedType = String(parsed?.type || "").trim().toLowerCase();

  if (!normalized) return false;

  if (
    parsedType === "check_status" ||
    parsedType === "check_today_status" ||
    parsedType === "area_query" ||
    parsedType === "area_status" ||
    parsedType === "help" ||
    parsedType === "smalltalk" ||
    parsedType === "create_reservation" ||
    parsedType === "modify_reservation" ||
    parsedType === "cancel_reservation"
  ) {
    return true;
  }

  if (
    normalized.includes("?") ||
    normalized.startsWith("come ") ||
    normalized.startsWith("cosa ") ||
    normalized.startsWith("quale ") ||
    normalized.startsWith("quando ") ||
    normalized.startsWith("perche ") ||
    normalized.startsWith("perché ")
  ) {
    return true;
  }

  if (normalized.length >= 40) return true;

  return false;
}

function extractMatchedSignals(text: string) {
  const normalized = normalizeText(text);
  const tokens = tokenize(normalized);
  const joined = ` ${normalized} `;
  const matched = new Set<string>();

  const hasAny = (patterns: Array<string | RegExp>) =>
    patterns.some((pattern) => {
      if (typeof pattern === "string") {
        return joined.includes(` ${pattern} `) || normalized === pattern;
      }
      return pattern.test(normalized);
    });

  if (
    hasAny([
      "oggi",
      "domani",
      "dopodomani",
      "sabato",
      "domenica",
      "lunedi",
      "martedi",
      "mercoledi",
      "giovedi",
      "venerdi",
      "stasera",
      "stamattina",
      "pomeriggio",
      "sera",
      "serale",
      "pranzo",
      "cena",
      "mattina",
    ])
  ) {
    matched.add("timeframe");
  }

  if (
    hasAny([
      "sala",
      "cucina",
      "bar",
      "accoglienza",
      "pass",
      "passa",
      "lavaggio",
      "pizzeria",
      "forno",
    ])
  ) {
    matched.add("department_scope");
  }

  if (
    hasAny([
      /\bsolo\b/,
      /\bsoltanto\b/,
      /\bappena\b/,
      /\bin due\b/,
      /\bsiamo in due\b/,
      /\bsolo due\b/,
      /\b2\b/,
      /\bdue\b/,
      /\btre\b/,
      /\b3\b/,
    ])
  ) {
    matched.add("headcount_scope");
  }

  if (
    hasAny([
      "serale",
      "sera",
      "pranzo",
      "cena",
      "mattina",
      "pomeriggio",
    ])
  ) {
    matched.add("service_moment");
  }

  if (
    hasAny([
      "prenotazione",
      "prenotazioni",
      "booking",
      "calendario",
      "agenda",
      "checkin",
      "check-in",
      "cliente",
      "clienti",
    ])
  ) {
    matched.add("reservation_scope");
  }

  if (
    hasAny([
      "tavoli",
      "tavolo",
      "piantina",
      "mappa",
      "dehors",
      "veranda",
      "sala principale",
      "sala esterna",
      "assetto",
    ])
  ) {
    matched.add("table_scope");
  }

  if (
    hasAny([
      "evento",
      "evento serale",
      "scheda evento",
      "evento confermato",
      "preventivo",
      "preventivi",
      "richiesta",
      "richiesta cliente",
      "aperitivo",
      "buffet",
      "menu",
      "concordato",
      "festa",
    ])
  ) {
    matched.add("event_scope");
  }

  if (
    hasAny([
      "riordino",
      "reparto",
      "reparti",
      "ordine",
      "ordini",
      "servizio",
      "uscita",
      "consegna",
    ])
  ) {
    matched.add("service_orders_scope");
  }

  if (
    tokens.length > 0 &&
    !matched.size &&
    tokens.length <= 4 &&
    normalized.length <= 28
  ) {
    matched.add("generic_scope");
  }

  return Array.from(matched);
}

function pickClarificationKind(args: {
  activeFlowType: TargetedOperationalClarificationFlow;
  matchedSignals: string[];
  taskFocus: "reservation_management" | "table_management" | "staff_planning" | null;
}): TargetedOperationalClarificationKind {
  const { activeFlowType, matchedSignals, taskFocus } = args;
  const has = (signal: string) => matchedSignals.includes(signal);

  if (activeFlowType === "staff_planning") {
    if (has("service_moment") || has("timeframe")) return "timeframe";
    if (has("department_scope")) return "department_scope";
    if (has("headcount_scope")) return "headcount_scope";
    return "operational_scope";
  }

  if (activeFlowType === "event_operational_support") {
    if (has("service_moment") || has("timeframe")) return "timeframe";
    if (has("event_scope")) return "event_scope";
    if (has("department_scope")) return "department_scope";
    return "event_scope";
  }

  if (activeFlowType === "service_orders_operational_support") {
    if (has("department_scope")) return "service_orders_scope";
    if (has("timeframe")) return "timeframe";
    return "service_orders_scope";
  }

  if (activeFlowType === "operational_followup_timeframe") {
    if (has("service_moment") || has("timeframe")) return "service_moment";
    if (has("department_scope")) return "department_scope";
    return "timeframe";
  }

  if (taskFocus === "reservation_management") {
    if (has("service_moment")) return "service_moment";
    if (has("timeframe") || has("reservation_scope")) return "timeframe";
    return "operational_scope";
  }

  if (taskFocus === "table_management") {
    if (has("department_scope") || has("table_scope")) return "department_scope";
    return "operational_scope";
  }

  if (has("department_scope")) return "department_scope";
  if (has("timeframe")) return "timeframe";
  if (has("headcount_scope")) return "headcount_scope";

  return "generic_scope";
}

function buildClarificationQuestion(args: {
  activeFlowType: TargetedOperationalClarificationFlow;
  clarificationKind: TargetedOperationalClarificationKind;
  taskRuntimeAction?: TaskRuntimeActionHint | null;
}): string {
  const { activeFlowType, clarificationKind } = args;
  const taskFocus = detectTaskRuntimeOperationalFocus(args.taskRuntimeAction);
  const applyRuntimeOverride = (fallbackQuestion: string) =>
    buildRuntimeClarificationOverride({
      taskRuntimeAction: args.taskRuntimeAction,
      fallbackQuestion,
    });

  if (activeFlowType === "staff_planning") {
    switch (clarificationKind) {
      case "timeframe":
        return applyRuntimeOverride(
          "Perfetto. Mi serve solo capire se parli del pranzo o della sera.",
        );
      case "department_scope":
        return applyRuntimeOverride(
          "Chiaro. Mi confermi se vuoi ragionare solo su quel reparto o su tutta la squadra collegata?",
        );
      case "headcount_scope":
        return applyRuntimeOverride(
          "Va bene. Mi dici solo se parli di persone presenti in turno o di persone da aggiungere in copertura?",
        );
      default:
        return applyRuntimeOverride(
          "Restiamo su questo punto. Mi dici solo su quale turno o reparto vuoi che ragioniamo?",
        );
    }
  }

  if (activeFlowType === "event_operational_support") {
    switch (clarificationKind) {
      case "timeframe":
        return "Perfetto. Mi serve solo capire se parli della preparazione, dell'accoglienza o del servizio evento.";
      case "department_scope":
        return "Chiaro. Mi confermi se il punto è sala, cucina o coordinamento generale dell'evento?";
      case "event_scope":
        return "Va bene. Mi manca solo capire se stiamo parlando di preventivo, richiesta cliente, scheda evento oppure del servizio da eseguire.";
      default:
        return "Restiamo sull'evento. Mi dici solo quale fase vuoi sistemare per prima?";
    }
  }

  if (activeFlowType === "service_orders_operational_support") {
    switch (clarificationKind) {
      case "timeframe":
        return "Perfetto. Mi serve solo capire se lo vuoi chiudere per oggi o preparare per il turno dopo.";
      case "service_orders_scope":
        return "Chiaro. Mi dici solo per quale reparto o punto operativo lo vuoi impostare?";
      default:
        return "Restiamo su questo ordine operativo. Mi dici solo da quale reparto vuoi partire?";
    }
  }

  if (activeFlowType === "operational_followup_timeframe") {
    switch (clarificationKind) {
      case "service_moment":
        return "Perfetto. Mi confermi se parliamo del turno pranzo o del turno sera?";
      case "department_scope":
        return "Chiaro. Mi dici solo se vuoi ragionare su sala, cucina o servizio nel complesso?";
      default:
        return "Va bene. Mi serve solo capire a quale momento del servizio ti riferisci.";
    }
  }

  if (activeFlowType === "generic_operational_support") {
    if (taskFocus === "reservation_management") {
      switch (clarificationKind) {
        case "timeframe":
          return applyRuntimeOverride(
            "Perfetto. Mi dici solo se guardiamo oggi, domani oppure la settimana?",
          );
        case "service_moment":
          return applyRuntimeOverride(
            "Chiaro. Vuoi stringere il controllo prenotazioni su pranzo o su cena?",
          );
        default:
          return applyRuntimeOverride(
            "Restiamo sulle prenotazioni aperte. Mi dici solo il blocco operativo da guardare adesso?",
          );
      }
    }

    if (taskFocus === "table_management") {
      switch (clarificationKind) {
        case "department_scope":
          return applyRuntimeOverride(
            "Perfetto. Mi dici solo quale pezzo della sala vuoi guardare adesso: area, tavoli o mappa?",
          );
        default:
          return applyRuntimeOverride(
            "Restiamo su sala e tavoli. Mi dici solo dove vuoi intervenire adesso?",
          );
      }
    }
  }

  switch (clarificationKind) {
    case "timeframe":
      return "Perfetto. Mi dici solo per quale momento del servizio vuoi ragionare?";
    case "department_scope":
      return "Chiaro. Mi dici solo su quale reparto vuoi che mi concentri?";
    case "headcount_scope":
      return "Va bene. Mi manca solo capire se parli di copertura, presenze o persone da aggiungere.";
    default:
      return "Restiamo su questo punto. Mi dici solo il pezzo operativo da chiarire meglio?";
  }
}

function buildPromptBlock(args: {
  activeFlowType: TargetedOperationalClarificationFlow;
  clarificationKind: TargetedOperationalClarificationKind;
  clarificationQuestion: string;
  matchedSignals: string[];
  taskFocus: "reservation_management" | "table_management" | "staff_planning" | null;
}): string {
  return [
    "CONTINUITA_CHIARIMENTO_OPERATIVO_MIRATO:",
    `- flow_attivo: ${args.activeFlowType}`,
    args.taskFocus ? `- focus_task_runtime: ${args.taskFocus}` : "",
    `- tipo_chiarimento: ${args.clarificationKind}`,
    `- segnali: ${args.matchedSignals.join(", ") || "none"}`,
    "- il follow-up è breve ma coerente col tema già aperto",
    "- non fare reset conversazionale",
    "- non rifugiarti nel manuale o nella pagina aperta",
    "- fai una sola domanda mirata e naturale",
    `- domanda_target: ${args.clarificationQuestion}`,
  ].join("\n");
}

export function detectTargetedOperationalClarification(args: {
  userMessage: string;
  activeFlowType?: string | null;
  parsed?: ParsedIntent | null;
  lightOperationalFollowUpShouldForceContinuity?: boolean;
  taskRuntimeAction?: TaskRuntimeActionHint | null;
}) : TargetedOperationalClarificationResult {
  const userMessage = String(args.userMessage || "");
  const activeFlowType = args.activeFlowType || null;
  const parsed = args.parsed ?? null;
  const continuityConfirmed = !!args.lightOperationalFollowUpShouldForceContinuity;
  const taskFocus = detectTaskRuntimeOperationalFocus(args.taskRuntimeAction);

  if (!isSupportedFlow(activeFlowType)) {
    return {
      shouldClarify: false,
      activeFlowType: null,
      clarificationKind: null,
      clarificationQuestion: "",
      reason: "unsupported_flow",
      matchedSignals: [],
      promptBlock: "",
      meta: {
        detected: false,
        shortFollowUp: false,
        continuityConfirmed: false,
        reason: "unsupported_flow",
        clarificationKind: null,
        taskFocus,
      },
    };
  }

  const normalized = normalizeText(userMessage);
  const shortFollowUp = isShortOperationalFollowUp(normalized);

  if (!shortFollowUp) {
    return {
      shouldClarify: false,
      activeFlowType,
      clarificationKind: null,
      clarificationQuestion: "",
      reason: "followup_not_short",
      matchedSignals: [],
      promptBlock: "",
      meta: {
        detected: false,
        shortFollowUp: false,
        continuityConfirmed,
        reason: "followup_not_short",
        clarificationKind: null,
        taskFocus,
      },
    };
  }

  if (!continuityConfirmed) {
    return {
      shouldClarify: false,
      activeFlowType,
      clarificationKind: null,
      clarificationQuestion: "",
      reason: "continuity_not_confirmed",
      matchedSignals: [],
      promptBlock: "",
      meta: {
        detected: false,
        shortFollowUp: true,
        continuityConfirmed: false,
        reason: "continuity_not_confirmed",
        clarificationKind: null,
        taskFocus,
      },
    };
  }

  if (looksAlreadySelfSufficient(normalized, parsed)) {
    return {
      shouldClarify: false,
      activeFlowType,
      clarificationKind: null,
      clarificationQuestion: "",
      reason: "message_already_self_sufficient",
      matchedSignals: [],
      promptBlock: "",
      meta: {
        detected: false,
        shortFollowUp: true,
        continuityConfirmed: true,
        reason: "message_already_self_sufficient",
        clarificationKind: null,
        taskFocus,
      },
    };
  }

  const matchedSignals = extractMatchedSignals(normalized);

  if (!matchedSignals.length) {
    return {
      shouldClarify: false,
      activeFlowType,
      clarificationKind: null,
      clarificationQuestion: "",
      reason: "no_operational_signal_detected",
      matchedSignals: [],
      promptBlock: "",
      meta: {
        detected: false,
        shortFollowUp: true,
        continuityConfirmed: true,
        reason: "no_operational_signal_detected",
        clarificationKind: null,
        taskFocus,
      },
    };
  }

  const clarificationKind = pickClarificationKind({
    activeFlowType,
    matchedSignals,
    taskFocus,
  });

  const clarificationQuestion = buildClarificationQuestion({
    activeFlowType,
    clarificationKind,
    taskRuntimeAction: args.taskRuntimeAction,
  });

  return {
    shouldClarify: true,
    activeFlowType,
    clarificationKind,
    clarificationQuestion,
    reason: "short_coherent_operational_followup_needs_targeted_clarification",
    matchedSignals,
    promptBlock: buildPromptBlock({
      activeFlowType,
      clarificationKind,
      clarificationQuestion,
      matchedSignals,
      taskFocus,
    }),
    meta: {
      detected: true,
      shortFollowUp: true,
      continuityConfirmed: true,
      reason:
        "short_coherent_operational_followup_needs_targeted_clarification",
      clarificationKind,
      taskFocus,
    },
  };
}
