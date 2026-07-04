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

export function isMobileNoraContext(uiContext?: AssistantUiContext | null) {
  const pageKey = String(uiContext?.pageKey || "").trim().toLowerCase();
  const moduleKey = String(uiContext?.moduleKey || "").trim().toLowerCase();
  const source = String(uiContext?.source || "").trim().toLowerCase();
  const pathname = normalizeUiPath(uiContext?.pathname);

  return (
    pageKey === "mobile_nora" ||
    source === "mobile_nora" ||
    (moduleKey === "mobile" && pathname.includes("/admin/mobile/nora"))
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

function compactText(value: unknown, max = 80) {
  return String(value || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

function readReservationDraftText(parsed: ParsedIntent, key: string) {
  const draft = (parsed as { reservationDraft?: Record<string, unknown> })
    .reservationDraft;
  return compactText(draft?.[key]);
}

export function isMobileStaffPresenceRequest(userMessage: string) {
  const msg = compactText(userMessage, 220).toLowerCase();
  if (!msg) return false;

  const hasPresenceVerb =
    /\b(presente|presenza|turno|turni|aggiungi|inserisci|segna|segni|segnami|metti|registra|registrami)\b/.test(
      msg,
    );
  const hasStaffSignal =
    /\b(staff|personale|squadra|turno|turni|direttore|responsabile|manager|capo\s*sala|cameriere|runner|commis|barman|barista|cuoco|cucina|sala|bar|pass|pizzeria)\b/.test(
      msg,
    );
  const hasPresenceDate =
    /\bpresente\b/.test(msg) &&
    /\b(oggi|domani|dopodomani|\d{1,2}\/\d{1,2}|\d{4}-\d{2}-\d{2})\b/.test(
      msg,
    );
  const hasReservationSignal =
    /\b(prenotazione|booking|cliente|tavolo|pax|persone|coperti|posti|a nome|telefono|tel|cellulare|whatsapp)\b/.test(
      msg,
    );

  return hasPresenceVerb && (hasStaffSignal || hasPresenceDate) && !hasReservationSignal;
}

function normalizeReservationDisplayName(value: string) {
  return compactText(value, 40)
    .replace(/^(mi|me|per favore)\s+/i, "")
    .replace(/\s+presente$/i, "")
    .trim();
}

function detectLikelyReservationName(message: string) {
  const cleaned = compactText(message, 180);
  const match =
    cleaned.match(/\b(?:aggiungi|inserisci|segna|segnami|metti|prenota|registrami)\s+([a-zà-ÿ][a-zà-ÿ' -]{1,40})(?:\s+(?:presente|oggi|domani|alle|per|a nome|telefono|tel|cell|pax|coperti|persone)\b|$)/i) ||
    cleaned.match(/\ba nome\s+([a-zà-ÿ][a-zà-ÿ' -]{1,40})/i);
  const value = normalizeReservationDisplayName(match?.[1] || "");
  if (!value || /^(una|un|nuova|prenotazione|tavolo)$/i.test(value)) return "";
  return value;
}

function detectLikelyStaffName(message: string) {
  const cleaned = compactText(message, 180);
  const match =
    cleaned.match(/\bpresente\s+(?:oggi|domani|dopodomani|\d{1,2}\/\d{1,2})\s+([a-zà-ÿ][a-zà-ÿ' -]{1,40})(?:\s*,|\s+dalle\b|\s+da\b|$)/i) ||
    cleaned.match(/\b(?:aggiungi|inserisci|segna|segni|segnami|metti|registra|registrami)\s+([a-zà-ÿ][a-zà-ÿ' -]{1,40})(?:\s+(?:presente|oggi|domani|dopodomani|turno|in|di|come)\b|$)/i) ||
    cleaned.match(/\b([a-zà-ÿ][a-zà-ÿ' -]{1,40})\s+(?:presente|in turno)\b/i);
  const value = compactText(match?.[1], 40)
    .replace(/^(mi|me|per favore)\s+/i, "")
    .replace(/\s+(presente|oggi|domani|dopodomani|turno|in turno|come|dalle|da)\b.*$/i, "")
    .replace(/[,.;:]+$/g, "")
    .trim();
  if (!value || /^(una|un|staff|persona|turno|presente)$/i.test(value)) return "";
  return value.replace(/\b([a-zà-ÿ])/gi, (letter) => letter.toUpperCase());
}

function detectStaffTimeRange(message: string) {
  const match = compactText(message, 180).match(
    /\b(?:dalle|da)\s+(\d{1,2})(?::?(\d{2}))?\s+(?:alle|a)\s+(\d{1,2})(?::?(\d{2}))?/i,
  );
  if (!match) return "";
  const startHour = match[1].padStart(2, "0");
  const startMinute = match[2] || "00";
  const endHour = match[3].padStart(2, "0");
  const endMinute = match[4] || "00";
  return `${startHour}:${startMinute}-${endHour}:${endMinute}`;
}

function detectStaffRole(message: string) {
  const msg = compactText(message, 180).toLowerCase();
  if (/\bdirettore\b/.test(msg)) return "direttore";
  if (/\b(responsabile|manager|capo\s*sala)\b/.test(msg)) return "responsabile";
  if (/\b(cameriere|sala|runner|commis)\b/.test(msg)) return "sala";
  if (/\b(barman|barista|bar)\b/.test(msg)) return "bar";
  if (/\b(cuoco|cucina)\b/.test(msg)) return "cucina";
  if (/\b(pass)\b/.test(msg)) return "pass";
  if (/\bpizzeria\b/.test(msg)) return "pizzeria";
  return "";
}

export function buildMobileStaffPresenceIntakeReply(args: {
  parsed: ParsedIntent;
  userMessage: string;
  uiContext?: AssistantUiContext | null;
}): AssistantReply {
  const staffName = detectLikelyStaffName(args.userMessage);
  const date = /\boggi\b/i.test(args.userMessage)
    ? "oggi"
    : /\bdomani\b/i.test(args.userMessage)
      ? "domani"
      : "";
  const role = detectStaffRole(args.userMessage);
  const timeRange = detectStaffTimeRange(args.userMessage);

  const known = [
    staffName ? `nome: ${staffName}` : "",
    date ? `giorno: ${date}` : "",
    timeRange ? `fascia: ${timeRange}` : "",
    role ? `ruolo: ${role}` : "",
  ].filter(Boolean);

  const missing = [
    !date ? "giorno" : "",
    !role ? "ruolo/reparto" : "",
    !timeRange ? "fascia o orario" : "",
  ].filter(Boolean);

  const nextQuestion = !role
    ? timeRange
      ? "Mi confermi il ruolo/reparto di questa presenza?"
      : "Mi confermi ruolo e fascia: per esempio direttore tutto il giorno, pranzo, cena o orario preciso?"
    : !timeRange
      ? "Mi confermi la fascia: tutto il giorno, pranzo, cena o orario preciso?"
      : "Mi confermi che posso prepararla cosi per il controllo turni?";

  const answer = [
    "Ho capito: stiamo parlando di presenza staff, non di una prenotazione cliente.",
    known.length ? `Dati gia presi: ${known.join(", ")}.` : "",
    "Da telefono non la salvo al buio: prima va agganciata a un turno o a una fascia reale.",
    nextQuestion,
  ]
    .filter(Boolean)
    .join("\n\n");

  return buildReply(answer, { type: "none" }, {
    intent: args.parsed,
    uiContext: compactUiContextForMeta(args.uiContext),
    mobileStaffPresenceIntake: true,
    staffPresenceKnown: known,
    staffPresenceMissing: missing,
  });
}

export function buildMobileReservationIntakeReply(args: {
  parsed: ParsedIntent;
  userMessage: string;
  uiContext?: AssistantUiContext | null;
}): AssistantReply {
  const draftName =
    normalizeReservationDisplayName(readReservationDraftText(args.parsed, "name")) ||
    detectLikelyReservationName(args.userMessage);
  const date = /\boggi\b/i.test(args.userMessage)
    ? "oggi"
    : readReservationDraftText(args.parsed, "date");
  const time = readReservationDraftText(args.parsed, "time");
  const pax =
    readReservationDraftText(args.parsed, "pax") ||
    readReservationDraftText(args.parsed, "guests") ||
    readReservationDraftText(args.parsed, "people");
  const phone = readReservationDraftText(args.parsed, "phone");

  const known = [
    draftName ? `nome: ${draftName}` : "",
    date ? `data: ${date}` : "",
    time ? `ora: ${time}` : "",
    pax ? `coperti: ${pax}` : "",
    phone ? `telefono: ${phone}` : "",
  ].filter(Boolean);

  const missing = [
    !time ? "orario" : "",
    !pax ? "coperti" : "",
    !phone ? "telefono" : "",
  ].filter(Boolean);

  const nextQuestion =
    !time && !pax
      ? "A che ora e per quante persone?"
      : !time
        ? "A che ora?"
        : !pax
          ? "Per quante persone?"
          : !phone
            ? "Mi dai il telefono, cosi la chiudiamo correttamente?"
            : "Vuoi che la controlliamo in Oggi prima di salvarla?";

  const answer = [
    draftName
      ? `Ho capito: stiamo preparando una nuova prenotazione per ${draftName}.`
      : "Ho capito: stiamo preparando una nuova prenotazione.",
    known.length ? `Dati gia presi: ${known.join(", ")}.` : "",
    missing.length
      ? `Da telefono non la salvo al buio: mi mancano ${missing.join(", ")}.`
      : "I dati base ci sono: prima di salvarla va controllata nel quadro del giorno.",
    nextQuestion,
  ]
    .filter(Boolean)
    .join("\n\n");

  return buildReply(answer, { type: "none" }, {
    intent: args.parsed,
    uiContext: compactUiContextForMeta(args.uiContext),
    mobileReservationIntake: true,
    reservationDraftKnown: known,
    reservationDraftMissing: missing,
  });
}
export function buildReservationContextAction(
  uiContext?: AssistantUiContext | null,
): AssistantAction {
  if (isMobileNoraContext(uiContext)) {
    return { type: "none" };
  }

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
