import type { ParsedIntent } from "./2_nlp_and_parsing";
import type { AssistantReply, AssistantAction } from "./1_core";
import { buildReply } from "./1_core";
import { buildOperationalChoiceCard } from "./assistant_choice_card";
import {
  compactUiContextForMeta,
  sanitizeUiContext,
} from "./assistant_ui_context";
import type { AssistantUiContext } from "./assistant_nora_prompt";
import { isOperationalSituationalQuestion } from "./assistant_operational_context";

export type OperationalRouterDecision =
  | {
      mode: "respect_active_flow";
      reason: string;
    }
  | {
      mode: "reservation_operational_check";
      reason: string;
    }
  | {
      mode: "operational_fallback";
      reason: string;
      target: string;
      flowType:
        | "service_start"
        | "service_end"
        | "handover"
        | "briefing"
        | "debrief"
        | "service_orders"
        | "staff_service_orders"
        | "events"
        | "service_start_checklist"
        | "service_end_checklist";
      answer: string;
    }
  | {
      mode: "none";
      reason: string;
    };

type OperationalFallbackConfig = {
  target: string;
  answer: string;
  choiceCard?: ReturnType<typeof buildOperationalChoiceCard>;
  flowType:
    | "service_start"
    | "service_end"
    | "handover"
    | "briefing"
    | "debrief"
    | "service_orders"
    | "staff_service_orders"
    | "events"
    | "service_start_checklist"
    | "service_end_checklist";
};

function normalizeUiPath(v?: string | null) {
  return String(v || "")
    .trim()
    .toLowerCase()
    .replace(/\/+$/, "");
}

function normalizePathForCompare(v?: string | null) {
  return String(v || "")
    .trim()
    .toLowerCase()
    .replace(/\/+$/, "");
}

function isSameUiPath(
  uiContext: AssistantUiContext | null | undefined,
  target: string,
) {
  const current = normalizePathForCompare(uiContext?.pathname);
  const wanted = normalizePathForCompare(target);
  if (!current || !wanted) return false;
  return current === wanted;
}

export function isReservationUiContext(uiContext?: AssistantUiContext | null) {
  const pageKey = String(uiContext?.pageKey || "").trim().toLowerCase();
  const moduleKey = String(uiContext?.moduleKey || "").trim().toLowerCase();
  const pathname = normalizeUiPath(uiContext?.pathname);

  return (
    pageKey === "reservations" ||
    pageKey === "prenotazioni" ||
    pageKey === "reservation_form" ||
    pageKey === "tables" ||
    pageKey === "tavoli" ||
    pageKey === "floorplan" ||
    moduleKey === "reservations" ||
    moduleKey === "prenotazioni" ||
    moduleKey === "reservation_form" ||
    moduleKey === "tables" ||
    moduleKey === "tavoli" ||
    moduleKey === "floorplan" ||
    pathname.includes("/admin/reservations") ||
    pathname.includes("/admin/prenotazioni") ||
    pathname.includes("/admin/calendar") ||
    pathname.includes("/admin/tables") ||
    pathname.includes("/admin/checkin")
  );
}

function getLocalISODate(d = new Date()) {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function buildServiceOrderTarget(base: string) {
  const params = new URLSearchParams();
  params.set("date", getLocalISODate());
  params.set("noraFocus", "service-order");
  return `${base}?${params.toString()}`;
}

function buildServiceOrderChoiceCard(args: {
  target: string;
  staffTarget: string;
  mode: "central" | "staff";
}) {
  return buildOperationalChoiceCard({
    title: "Ordine di servizio",
    subtitle:
      "Ho preparato il punto operativo. Da qui puoi compilare, controllare reparti, inviare link o stampare senza ripartire da zero.",
    options:
      args.mode === "staff"
        ? [
            {
              label: "Compila per reparti",
              subtitle: "Sala, cucina, bar e consegne del giorno.",
              badge: "Subito",
              target: args.staffTarget,
              actionLabel: "Apri reparti",
              tone: "positive",
            },
            {
              label: "Lista ufficiale",
              subtitle: "Apri gli ordini salvati e i dettagli.",
              target: args.target,
              actionLabel: "Apri lista",
            },
            {
              label: "Scrivimi le note",
              subtitle: "Le trasformo in traccia operativa prima della conferma.",
              quickReply: "prepara l'ordine di servizio da queste note: ",
              actionLabel: "Detta note",
            },
          ]
        : [
            {
              label: "Prepara ordine di servizio",
              subtitle: "Apri la lista ufficiale e crea o controlla l'ordine.",
              badge: "Subito",
              target: args.target,
              actionLabel: "Apri ordini",
              tone: "positive",
            },
            {
              label: "Compila per reparti",
              subtitle: "Sala, cucina, bar, link e stampa.",
              target: args.staffTarget,
              actionLabel: "Apri reparti",
            },
            {
              label: "Scrivimi le note",
              subtitle: "Le trasformo in traccia operativa prima della conferma.",
              quickReply: "prepara l'ordine di servizio da queste note: ",
              actionLabel: "Detta note",
            },
          ],
  });
}

export function isReservationOperationalCheckIntent(parsed: ParsedIntent) {
  const type = String(parsed?.type || "").trim().toLowerCase();
  return (
    type === "reservation_duplicate_check" ||
    type === "reservation_anomaly_check"
  );
}

export function isReservationIntentForDeterministicRouting(
  parsed: ParsedIntent,
  userMessage: string,
) {
  const msg = String(userMessage || "").toLowerCase().trim();
  const parsedType = String(parsed?.type || "").trim().toLowerCase();

  if (parsedType === "create_reservation") {
    return true;
  }

  if (isReservationOperationalCheckIntent(parsed)) {
    return true;
  }

  if (parsed?.reservationDraft) {
    const d = parsed.reservationDraft;
    if (
      d.date ||
      d.time ||
      d.name ||
      d.phone ||
      d.area ||
      typeof d.pax === "number" ||
      typeof d.adults === "number" ||
      typeof d.children === "number"
    ) {
      return true;
    }
  }

  const hasCreateVerb =
    /\b(aggiungi|inserisci|crea|prenota|prenotami|segnami|metti|registra|registrami|segna|nuova prenotazione|devo registrare|voglio prenotare|vorrei prenotare)\b/.test(msg);

  const hasReservationBody =
    /\b(prenotazione|booking|tavolo|pax|persone|coperti|posti|a nome|telefono|cellulare|whatsapp|oggi|domani|dopodomani|alle\s+\d{1,2})\b/.test(
      msg,
    );

  return hasCreateVerb && hasReservationBody;
}

export function buildReservationContextAction(
  uiContext?: AssistantUiContext | null,
): AssistantAction {
  if (isReservationUiContext(uiContext)) {
    return { type: "none" };
  }

  return {
    type: "navigate",
    target: "/admin/reservations/manage",
  } as AssistantAction;
}

export function buildReservationOperationalCheckReply(
  parsed: ParsedIntent,
  uiContext?: AssistantUiContext | null,
): AssistantReply {
  const type = String(parsed?.type || "").trim().toLowerCase();

  const answer =
    type === "reservation_anomaly_check"
      ? "Controllo le prenotazioni reali e ti dico subito se vedo anomalie o situazioni sospette da gestire."
      : "Controllo le prenotazioni reali e ti dico subito se vedo doppioni o prenotazioni molto simili.";

  return buildReply(answer, { type: "none" }, {
    intent: parsed,
    uiContext: compactUiContextForMeta(uiContext),
    deterministicReservationOperationalCheck: true,
  });
}

function resolveOperationalFallback(
  parsed: ParsedIntent,
  uiContext?: AssistantUiContext | null,
): OperationalFallbackConfig | null {
  const type = String(parsed.type || "").trim().toLowerCase();
  const targetSection = String(parsed.targetSection || "").trim().toLowerCase();
  const flowType = String(parsed.flowType || "").trim().toLowerCase();
  const pageKey = String(uiContext?.pageKey || "").trim().toLowerCase();
  const moduleKey = String(uiContext?.moduleKey || "").trim().toLowerCase();
  const pathname = String(uiContext?.pathname || "").trim().toLowerCase();

  const onServiceEndPage =
    pageKey === "service_end" ||
    moduleKey === "service_end" ||
    pathname.includes("/admin/service/end");

  const onServiceStartPage =
    pageKey === "service_start" ||
    moduleKey === "service_start" ||
    pathname.includes("/admin/service/start");

  const effective =
    type === "open_section" && targetSection
      ? targetSection
      : type === "service_checklist" && flowType
        ? flowType
        : type;

  switch (effective) {
    case "service_start":
      return {
        target: "/admin/service/start",
        flowType: "service_start",
        answer:
          "Ti porto su **Inizio servizio**. Lì trovi checklist di apertura, controlli sala, HACCP e preparazione operativa prima dell'accoglienza.",
      };

    case "service_end":
      return {
        target: "/admin/service/end",
        flowType: "service_end",
        answer:
          "Ti porto su **Fine servizio**. È il punto giusto per chiudere il turno, controllare gli ultimi passaggi e lasciare il locale pulito per domani.",
      };

    case "handover":
      return {
        target: "/admin/service/end",
        flowType: "handover",
        answer:
          "Ti porto su **Fine servizio**, che è il punto giusto per preparare un passaggio consegne ordinato, chiudere bene il turno e lasciare note pulite per domani.",
      };

    case "ops_briefing":
    case "briefing":
      return {
        target: "/admin/ops/briefing",
        flowType: "briefing",
        answer:
          "Ti apro il **Briefing operativo**. Da lì puoi allineare squadra, priorità, criticità e focus del turno in modo rapido e chiaro.",
      };

    case "ops_debrief":
    case "debrief":
      return {
        target: "/admin/ops/debrief",
        flowType: "debrief",
        answer:
          "Ti apro il **Debrief operativo**. È il punto giusto per fissare criticità, note utili, cosa migliorare e base per il turno successivo.",
      };

    case "service_orders": {
      const target = "/admin/service-orders";
      const staffTarget = buildServiceOrderTarget("/admin/staff/service-orders");

      return {
        target,
        flowType: "service_orders",
        answer:
          "Preparo il lavoro sugli **Ordini di servizio**: apro la lista ufficiale e ti lascio già le azioni utili per compilare reparti, invii o note operative. Se mi scrivi le consegne, le trasformo in traccia pronta da controllare.",
        choiceCard: buildServiceOrderChoiceCard({
          target,
          staffTarget,
          mode: "central",
        }),
      };
    }

    case "staff_service_orders": {
      const target = buildServiceOrderTarget("/admin/staff/service-orders");
      const centralTarget = "/admin/service-orders";

      return {
        target,
        flowType: "staff_service_orders",
        answer:
          "Preparo l'**ordine di servizio per reparti** di oggi: apro la pagina giusta con il giorno già impostato e ti lascio le azioni per compilare consegne, inviare link o stampare. Se vedo che manca il contenuto operativo, ti chiedo solo le note da trasformare.",
        choiceCard: buildServiceOrderChoiceCard({
          target: centralTarget,
          staffTarget: target,
          mode: "staff",
        }),
      };
    }

    case "events":
      return {
        target: "/admin/events",
        flowType: "events",
        answer:
          "Ti apro **Eventi & Preventivi**. Da lì gestisci richieste cliente, schede evento, menu collegati e flusso operativo.",
      };

    case "service_start_checklist":
      return {
        target: "/admin/service/start",
        flowType: "service_start_checklist",
        answer:
          "Ti porto sulla checklist di **Inizio servizio**. È il punto giusto per controlli apertura, sala, tavoli, team e HACCP prima dell'accoglienza.",
      };

    case "service_end_checklist":
      return {
        target: "/admin/service/end",
        flowType: "service_end_checklist",
        answer:
          "Ti porto sulla checklist di **Fine servizio**. Da lì chiudi il turno, prepari il passaggio consegne e controlli le priorità per domani.",
      };
  }

  if (type === "service_checklist") {
    if (onServiceEndPage) {
      return {
        target: "/admin/service/end",
        flowType: "service_end_checklist",
        answer:
          "Ti porto sulla checklist di **Fine servizio**. Da lì puoi chiudere il turno con ordine, controllare il passaggio consegne e lasciare una base pulita per domani.",
      };
    }

    if (onServiceStartPage) {
      return {
        target: "/admin/service/start",
        flowType: "service_start_checklist",
        answer:
          "Ti porto sulla checklist di **Inizio servizio**. Da lì controlli apertura, sala, team, HACCP e preparazione operativa prima del servizio.",
      };
    }
  }

  return null;
}

export function buildOperationalFallbackReply(
  parsed: ParsedIntent,
  uiContext?: AssistantUiContext | null,
): AssistantReply | null {
  const cfg = resolveOperationalFallback(parsed, uiContext);
  if (!cfg) return null;

  const action: AssistantAction = isSameUiPath(uiContext, cfg.target)
    ? ({ type: "none" } as AssistantAction)
    : ({ type: "navigate", target: cfg.target } as AssistantAction);

  return buildReply(cfg.answer, action, {
    intent: parsed,
    operationalIntent: true,
    noraDoFirstRouting: true,
    operationalTarget: cfg.target,
    assistantChoiceCard: cfg.choiceCard || undefined,
    flowSuggested: {
      type: cfg.flowType,
      step: 1,
      data: {
        topic: cfg.flowType,
        target: cfg.target,
        preparedByNora: true,
        needsHumanConfirmation: false,
      },
    },
    uiContext: compactUiContextForMeta(uiContext),
  });
}

export function resolveOperationalNextAction(args: {
  parsed: ParsedIntent;
  userMessage: string;
  uiContext?: AssistantUiContext | null;
  activeFlowType?: string | null;
}): OperationalRouterDecision {
  const uiContext = sanitizeUiContext(args.uiContext ?? null);
  const parsed = args.parsed;
  const activeFlowType = String(args.activeFlowType || "")
    .trim()
    .toLowerCase();

  const situationalQuestion = isOperationalSituationalQuestion(
    parsed,
    args.userMessage,
    uiContext,
  );

  if (activeFlowType === "create_reservation" && !situationalQuestion) {
    return {
      mode: "respect_active_flow",
      reason: "active_reservation_flow",
    };
  }

  if (isReservationOperationalCheckIntent(parsed)) {
    return {
      mode: "reservation_operational_check",
      reason: "reservation_operational_check_intent",
    };
  }

  const fallback = resolveOperationalFallback(parsed, uiContext);
  if (fallback) {
    return {
      mode: "operational_fallback",
      reason: "deterministic_operational_fallback",
      target: fallback.target,
      flowType: fallback.flowType,
      answer: fallback.answer,
    };
  }

  return {
    mode: "none",
    reason: situationalQuestion
      ? "operational_situational_question_override"
      : "no_operational_override",
  };
}
