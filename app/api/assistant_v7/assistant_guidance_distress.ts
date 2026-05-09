import type { AssistantUiContext } from "./assistant_nora_prompt";
import {
  detectTaskRuntimeOperationalFocus,
  type TaskRuntimeActionHint,
} from "./assistant_task_runtime_clarification";
import {
  buildNoraConcreteHelpReply,
  buildNoraStaffStrategyOpeningReply,
  detectNoraStaffStrategyIntent,
} from "./assistant_staff_strategy_router";

export type GuidanceDistressIntentKind =
  | "help_seeking"
  | "distress_guidance"
  | "guided_start_request";

export type GuidanceDistressIntent = {
  detected: boolean;
  kind: GuidanceDistressIntentKind | null;
  reason: string;
};

function normalizeGuidanceText(input: unknown) {
  return String(input || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function normUi(value?: string | null) {
  return String(value || "").trim().toLowerCase();
}

function buildRuntimeContinuationLine(
  taskRuntimeAction?: TaskRuntimeActionHint | null,
) {
  if (!taskRuntimeAction?.label) return "";
  if (
    taskRuntimeAction.kind !== "prepare" &&
    taskRuntimeAction.kind !== "navigate" &&
    taskRuntimeAction.kind !== "hold"
  ) {
    return "";
  }

  return taskRuntimeAction.label.trim();
}

function inferGuidanceTopic(args: {
  userMessage: string;
  previousUserMessage?: string | null;
  uiContext?: AssistantUiContext | null;
}) {
  const text = normalizeGuidanceText(
    [args.previousUserMessage, args.userMessage].filter(Boolean).join(" "),
  );
  const pageKey = normUi(args.uiContext?.pageKey);
  const moduleKey = normUi(args.uiContext?.moduleKey);
  const pathname = normUi(args.uiContext?.pathname);

  if (
    /\bcamerier/i.test(text) ||
    /\bdipendent/i.test(text) ||
    /\bstaff\b/.test(text) ||
    /\bsquadra\b/.test(text) ||
    pageKey === "staff" ||
    moduleKey === "staff" ||
    pathname.includes("/admin/staff")
  ) {
    return "staff";
  }

  if (
    /\bprenot/i.test(text) ||
    /\btavol/i.test(text) ||
    /\bclient/i.test(text) ||
    /\bcheck-?in\b/.test(text) ||
    pageKey === "reservations" ||
    pageKey === "prenotazioni" ||
    pageKey === "calendar" ||
    pageKey === "calendario" ||
    pageKey === "tables" ||
    pageKey === "tavoli" ||
    pageKey === "checkin" ||
    moduleKey === "reservations" ||
    moduleKey === "prenotazioni" ||
    moduleKey === "calendar" ||
    moduleKey === "calendario" ||
    moduleKey === "tables" ||
    moduleKey === "tavoli" ||
    moduleKey === "checkin" ||
    pathname.includes("/admin/reservations") ||
    pathname.includes("/admin/prenotazioni") ||
    pathname.includes("/admin/calendar") ||
    pathname.includes("/admin/tables") ||
    pathname.includes("/admin/checkin")
  ) {
    return "reservations";
  }

  if (
    /\bevent/i.test(text) ||
    /\bpreventiv/i.test(text) ||
    /\bospit/i.test(text) ||
    /\binvitat/i.test(text) ||
    /\bmenu\b/.test(text) ||
    /\baperitivo\b/.test(text) ||
    pageKey === "events" ||
    moduleKey === "events" ||
    pathname.includes("/admin/events")
  ) {
    return "events";
  }

  if (/\bservizio\b|\bsala\b|\bcucina\b/.test(text)) {
    return "service";
  }

  return "unknown";
}

export function detectGuidanceDistressIntent(
  userMessage: string,
): GuidanceDistressIntent {
  const text = normalizeGuidanceText(userMessage);

  if (!text) {
    return {
      detected: false,
      kind: null,
      reason: "empty_message",
    };
  }

  if (
    [
      /\bsono incasinat[oa]\b/,
      /\bsiamo incasinat[oi]\b/,
      /\bsono nel casino\b/,
      /\bsiamo in merda\b/,
      /\bnon siamo allineat[oi]\b/,
      /\bnon ti incazzare\b/,
      /\bcliente rompicoglion[ei]\b/,
      /\bnon ci sto capendo niente\b/,
      /\bnon ci sto dietro\b/,
      /\bsto scoppiando\b/,
      /\bsono sommerso\b/,
      /\bsono in confusione\b/,
      /\bsono nel caos\b/,
    ].some((pattern) => pattern.test(text))
  ) {
    return {
      detected: true,
      kind: "distress_guidance",
      reason: "distress_signal_detected",
    };
  }

  if (
    [
      /\bguidami tu\b/,
      /\bguidami\b/,
      /\bmi guidi\b/,
      /\baiutami tu\b/,
      /\baiutami\b/,
      /\bdimmi tu da dove partire\b/,
      /\bda dove parto\b/,
      /\bcome mi muovo\b/,
      /\bcome mi conviene partire\b/,
      /\bdal primo click\b/,
    ].some((pattern) => pattern.test(text))
  ) {
    return {
      detected: true,
      kind: "guided_start_request",
      reason: "guided_start_request_detected",
    };
  }

  if (
    [
      /^\s*mi aiuti\??\s*$/,
      /^\s*puoi aiutarmi\??\s*$/,
      /^\s*aiutami\??\s*$/,
      /^\s*dammi una mano\??\s*$/,
    ].some((pattern) => pattern.test(text))
  ) {
    return {
      detected: true,
      kind: "help_seeking",
      reason: "short_help_request_detected",
    };
  }

  return {
    detected: false,
    kind: null,
    reason: "no_guidance_distress_signal",
  };
}

export function shouldOverrideDocsForGuidanceDistress(args: {
  userMessage: string;
  hasDocsContext?: boolean;
}) {
  const detected = detectGuidanceDistressIntent(args.userMessage);

  return (
    detected.detected &&
    (!!args.hasDocsContext || detected.kind === "distress_guidance")
  );
}

export function buildGuidanceDistressStarter(args: {
  userMessage: string;
  uiContext?: AssistantUiContext | null;
  previousUserMessage?: string | null;
  taskRuntimeAction?: TaskRuntimeActionHint | null;
}) {
  const detected = detectGuidanceDistressIntent(args.userMessage);
  const text = normalizeGuidanceText(args.userMessage);
  const stickyTopic = inferGuidanceTopic(args);
  const runtimeContinuationLine = buildRuntimeContinuationLine(
    args.taskRuntimeAction,
  );
  const runtimeFocus = detectTaskRuntimeOperationalFocus(args.taskRuntimeAction);
  const runtimeTarget = String(args.taskRuntimeAction?.target || "").trim().toLowerCase();
  const pageKey = normUi(args.uiContext?.pageKey);
  const moduleKey = normUi(args.uiContext?.moduleKey);
  const pathname = normUi(args.uiContext?.pathname);
  const staffStrategyIntent = detectNoraStaffStrategyIntent(args.userMessage);

  const onCockpit =
    pageKey === "cockpit_live" ||
    moduleKey === "cockpit_live" ||
    pathname.includes("/cockpit-live");

  const onServiceStart =
    pageKey === "service_start" ||
    moduleKey === "service_start" ||
    pathname.includes("/service/start");

  const onReservations =
    pageKey === "reservations" ||
    pageKey === "prenotazioni" ||
    pageKey === "calendar" ||
    pageKey === "calendario" ||
    pageKey === "tables" ||
    pageKey === "tavoli" ||
    pageKey === "checkin" ||
    moduleKey === "reservations" ||
    moduleKey === "prenotazioni" ||
    moduleKey === "calendar" ||
    moduleKey === "calendario" ||
    moduleKey === "tables" ||
    moduleKey === "tavoli" ||
    moduleKey === "checkin" ||
    pathname.includes("/admin/reservations") ||
    pathname.includes("/admin/prenotazioni") ||
    pathname.includes("/admin/calendar") ||
    pathname.includes("/admin/tables") ||
    pathname.includes("/admin/checkin");
  const hasReservationFocus =
    /\bprenot|client|annull|modific|tavol|check-?in\b/.test(text);

  if (!detected.detected) return null;

  if (staffStrategyIntent.detected) {
    return {
      answer: buildNoraStaffStrategyOpeningReply({
        intent: staffStrategyIntent,
        uiContext: args.uiContext,
      }),
      reason: staffStrategyIntent.reason,
    };
  }

  if (runtimeContinuationLine) {
    return {
      answer: `Va bene, resto sul passo utile gia aperto. ${runtimeContinuationLine}`,
      reason: detected.reason,
    };
  }

  if (onReservations && hasReservationFocus) {
    if (runtimeFocus === "reservation_management" && runtimeTarget.includes("/admin/checkin")) {
      return {
        answer:
          "Va bene, ci penso io a metterti ordine sul check-in. Partiamo da una cosa sola: dimmi se devi aprire gli arrivi, registrare una presenza oppure chiudere un ingresso.",
        reason: detected.reason,
      };
    }

    if (runtimeFocus === "reservation_management" && runtimeTarget.includes("/admin/customers")) {
      return {
        answer:
          "Va bene, ci penso io a metterti ordine sui clienti. Partiamo da una cosa sola: dimmi se devi trovare la scheda giusta, sistemare i dati oppure controllare lo storico.",
        reason: detected.reason,
      };
    }

    if (runtimeFocus === "reservation_management" && runtimeTarget.includes("/admin/calendar")) {
      return {
        answer:
          "Va bene, ci penso io a metterti ordine sul calendario. Partiamo da una cosa sola: dimmi se devi guardare il giorno giusto, spostare una prenotazione oppure stringere sul servizio.",
        reason: detected.reason,
      };
    }

    return {
      answer:
        "Va bene, ci penso io a metterti ordine. Partiamo da una cosa sola: dimmi se stiamo parlando di nuova prenotazione, modifica o annullo.",
      reason: detected.reason,
    };
  }

  if (stickyTopic === "staff") {
    return {
      answer:
        detected.kind === "distress_guidance"
          ? "Va bene, resto sulla squadra. Dimmi solo dove brucia di piu adesso: turno scoperto, reparto corto, persona assente o copertura della settimana."
          : "Va bene, ti guido io sulla squadra. Dimmi se dobbiamo sistemare turni, copertura reparti, assenze o inserire una persona nuova.",
      reason: detected.reason,
    };
  }

  if (stickyTopic === "events") {
    return {
      answer:
        detected.kind === "distress_guidance"
          ? "Va bene, resto io su eventi e preventivi. Partiamo da una cosa sola: dimmi se devi preparare un nuovo preventivo, sistemare una richiesta cliente oppure chiudere una scheda evento."
          : "Va bene, ti guido io su eventi e preventivi. Dimmi solo se partiamo da nuovo preventivo, richiesta cliente o scheda evento gia aperta.",
      reason: detected.reason,
    };
  }

  const normalizedUserMessage = String(args.userMessage || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

  const hasStrongOperationalOverride =
    (
      /\b(sala piena|sala carica|locale pieno|tutto pieno)\b/.test(normalizedUserMessage) &&
      /\b(manca una persona|mi manca una persona|manca personale|siamo corti|sono corto|scoperto|copertura|come mi muovo)\b/.test(normalizedUserMessage)
    ) ||
    (
      /\b(festa|compleanno|evento|banqueting|riordino|bar|frigo|frigorifero|haccp|briefing)\b/.test(normalizedUserMessage) &&
      /\b(cosa faccio|come mi muovo|preparami|fammi|consigli|consiglio|weekend|fuori temperatura|scheda operativa)\b/.test(normalizedUserMessage)
    );

  if (hasStrongOperationalOverride) {
    return null;
  }

  if (stickyTopic === "reservations") {
    return {
      answer:
        "Va bene, resto sulle prenotazioni. Dimmi solo il punto in cui sei fermo adesso e ti porto avanti da lì.",
      reason: detected.reason,
    };
  }

  if (onServiceStart) {
    return {
      answer:
        "Va bene, andiamo in ordine. Parti da un controllo solo: guarda se squadra e punti scoperti sono allineati, poi mi dici dove vedi il buco più pesante.",
      reason: detected.reason,
    };
  }

  if (onCockpit) {
    return {
      answer:
        "Va bene, ti guido io. Parti dal primo punto che pesa davvero: controlla subito area sotto pressione e criticità aperte, poi lavoriamo su quella più stretta.",
      reason: detected.reason,
    };
  }

  if (detected.kind === "distress_guidance") {
    return {
      answer:
        "Va bene, andiamo in ordine. Partiamo da una cosa sola: dimmi qual è il punto che ti sta stringendo di più adesso tra prenotazioni, squadra, servizio o altro blocco operativo.",
      reason: detected.reason,
    };
  }

  if (detected.kind === "guided_start_request") {
    return {
      answer:
        "Partiamo dal punto che ti fa perdere mano per primo. Dimmi solo se vuoi partire da prenotazioni, squadra, servizio o altro blocco operativo.",
      reason: detected.reason,
    };
  }

  return {
    answer: buildNoraConcreteHelpReply(),
    reason: detected.reason,
  };
}
