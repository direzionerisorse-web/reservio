import type { ParsedIntent } from "./2_nlp_and_parsing";
import type { AssistantUiContext } from "./assistant_nora_prompt";
import { sanitizeUiContext } from "./assistant_ui_context";
import { detectGuidanceDistressIntent } from "./assistant_guidance_distress";
import { detectLocalHowToBlocker, detectRepairRecoveryIntent } from "./assistant_repair_recovery";
import { detectUnderstandingGap } from "./assistant_understanding_clarification";

export type OperationalContextSignals = {
  message: string;
  pageKey: string;
  moduleKey: string;
  pathname: string;
  source: string;
};

function norm(v?: string | null) {
  return String(v || "").trim().toLowerCase();
}

function includesAny(text: string, values: string[]) {
  return values.some((value) => text.includes(value));
}

function hasUiContextSignals(s: OperationalContextSignals) {
  return !!s.pageKey || !!s.moduleKey || !!s.pathname;
}

function isTablesContext(s: OperationalContextSignals) {
  return (
    s.pageKey === "tables" ||
    s.pageKey === "gestione_tavoli" ||
    s.pageKey === "admintablesadvanced-page" ||
    s.moduleKey === "tables" ||
    s.moduleKey === "gestione_tavoli" ||
    s.moduleKey === "floorplan" ||
    s.moduleKey === "table_management" ||
    s.pathname.includes("/admin/tables") ||
    s.pathname.includes("/advanced-page") ||
    s.pathname.includes("/floor") ||
    s.pathname.includes("/piantina")
  );
}

function isReservationContext(s: OperationalContextSignals) {
  return (
    s.pageKey === "reservations" ||
    s.pageKey === "prenotazioni" ||
    s.pageKey === "reservation_form" ||
    s.moduleKey === "reservations" ||
    s.moduleKey === "prenotazioni" ||
    s.moduleKey === "reservation_form" ||
    s.pathname.includes("/admin/reservations") ||
    s.pathname.includes("/admin/prenotazioni") ||
    s.pathname.includes("/admin/calendar") ||
    s.pathname.includes("/admin/checkin")
  );
}

function isOperationalPageContext(s: OperationalContextSignals) {
  const operationalPages = [
    "cockpit_live",
    "service_start",
    "service_end",
    "reorders",
    "ops_briefing",
    "ops_debrief",
    "service_orders",
    "staff_service_orders",
    "events",
    "haccp",
    "tables",
    "gestione_tavoli",
    "staff",
    "staff_hub",
    "turni",
    "turni_presenze",
    "analytics",
    "calendar",
    "reservations",
    "prenotazioni",
  ];

  return (
    operationalPages.includes(s.pageKey) ||
    operationalPages.includes(s.moduleKey) ||
    s.pathname.includes("/cockpit-live") ||
    s.pathname.includes("/service/start") ||
    s.pathname.includes("/service/end") ||
    s.pathname.includes("/service-orders") ||
    s.pathname.includes("/staff/service-orders") ||
    s.pathname.includes("/events") ||
    s.pathname.includes("/haccp") ||
    s.pathname.includes("/ops/briefing") ||
    s.pathname.includes("/ops/debrief") ||
    s.pathname.includes("/admin/tables") ||
    s.pathname.includes("/admin/calendar") ||
    s.pathname.includes("/admin/reservations") ||
    s.pathname.includes("/admin/staff") ||
    s.pathname.includes("/turni")
  );
}

function looksLikeLocalScreenHowTo(s: OperationalContextSignals) {
  const localHowToVerbs = [
    "come faccio",
    "come posso",
    "come si fa",
    "come assegno",
    "come collego",
    "come apro",
    "come chiudo",
    "come sposto",
    "come modifico",
    "come libero",
    "come imposto",
    "dove clicco",
    "dove devo cliccare",
    "dove lo trovo",
    "che passaggio devo fare",
    "che passaggio faccio",
    "cosa devo fare qui",
    "cosa faccio qui",
    "come si usa qui",
    "come lo uso qui",
    "in questa schermata",
    "su questa schermata",
    "qui dentro",
  ];

  const localObjects = [
    "tavolo",
    "tavoli",
    "prenotazione",
    "prenotazioni",
    "assegnare un tavolo",
    "assegnare il tavolo",
    "collegare il tavolo",
    "spostare il tavolo",
    "liberare il tavolo",
    "ordine di servizio",
    "ordini di servizio",
    "evento",
    "eventi",
    "turni",
    "staff",
    "squadra",
    "servizio",
    "checklist",
    "haccp",
  ];

  const screenRefs = [
    "qui",
    "questa pagina",
    "questa schermata",
    "schermata aperta",
    "modulo aperto",
    "pagina aperta",
    "da qui",
  ];

  const hasHowToVerb = includesAny(s.message, localHowToVerbs);
  const hasLocalObject = includesAny(s.message, localObjects);
  const hasScreenReference = includesAny(s.message, screenRefs);
  const hasLocalBlocker = detectLocalHowToBlocker(s.message).detected;

  if (hasHowToVerb && hasLocalObject) return true;
  if (hasHowToVerb && hasScreenReference) return true;
  if (hasHowToVerb && hasUiContextSignals(s)) return true;
  if (hasLocalBlocker && (hasLocalObject || hasUiContextSignals(s))) return true;

  if (
    isTablesContext(s) &&
    hasHowToVerb &&
    includesAny(s.message, [
      "assegno",
      "assegnare",
      "tavolo",
      "prenotazione",
      "sposto",
      "libero",
      "collego",
    ])
  ) {
    return true;
  }

  return false;
}

function looksLikeOperationalPlanningRequest(s: OperationalContextSignals) {
  const planningHints = [
    "turni",
    "turno staff",
    "staff",
    "squadra",
    "copertura staff",
    "staff giusto",
    "aggiungere staff",
    "mettere staff",
    "organizzare la squadra",
    "fare i turni",
    "prevedere domani",
    "previsione domani",
    "domani",
    "prossima settimana",
    "settimana prossima",
    "evento",
    "eventi",
    "preventivo",
    "preventivi",
    "ordine di servizio",
    "ordini di servizio",
    "reparti",
    "copertura",
    "quanti siamo",
    "siamo scoperti",
    "serve più staff",
    "serve rinforzo",
    "come mi organizzo",
  ];

  const planningAnchors = [
    "turni",
    "staff",
    "squadra",
    "evento",
    "eventi",
    "preventivo",
    "preventivi",
    "ordine di servizio",
    "ordini di servizio",
    "copertura",
    "reparti",
  ];

  const temporalHints = [
    "oggi",
    "domani",
    "dopodomani",
    "stasera",
    "questa settimana",
    "prossima settimana",
    "settimana prossima",
    "domani sera",
    "domani a pranzo",
  ];

  return (
    includesAny(s.message, planningHints) ||
    (includesAny(s.message, planningAnchors) && includesAny(s.message, temporalHints))
  );
}

function looksLikeDocsDependenceMetaQuestion(s: OperationalContextSignals) {
  return includesAny(s.message, [
    "perché cerchi sempre sul manuale",
    "perche cerchi sempre sul manuale",
    "perché vai sempre sul manuale",
    "perche vai sempre sul manuale",
    "perché usi sempre il manuale",
    "perche usi sempre il manuale",
    "perché cerchi sempre nei docs",
    "perche cerchi sempre nei docs",
    "perché vai sempre nei docs",
    "perche vai sempre nei docs",
  ]);
}

function looksLikeNormativeOrExplicitProcedureRequest(s: OperationalContextSignals) {
  const explicitProcedureHints = [
    "manuale",
    "procedura",
    "procedimento",
    "istruzioni",
    "passaggi ufficiali",
    "step ufficiali",
    "linea guida",
    "linee guida",
    "protocollo",
    "policy",
  ];

  const normativeHints = [
    "ccnl",
    "contratto collettivo",
    "diritto del lavoro",
    "normativa",
    "normative",
    "assunzione",
    "assumere",
    "inquadramento",
    "livello",
    "livelli",
    "mansione",
    "mansioni",
    "permessi",
    "straordinari",
    "riposi",
    "licenziamento",
  ];

  const proceduralDomainHints = [
    "haccp",
    "apertura sala",
    "chiusura sala",
    "passaggio consegne",
    "inizio servizio",
    "fine servizio",
    "briefing",
    "debrief",
  ];

  if (looksLikeDocsDependenceMetaQuestion(s)) return false;
  if (includesAny(s.message, explicitProcedureHints)) return true;
  if (includesAny(s.message, normativeHints)) return true;

  return (
    includesAny(s.message, proceduralDomainHints) &&
    includesAny(s.message, [
      "procedura",
      "istruzioni",
      "manuale",
      "come va fatto",
      "come si fa correttamente",
      "passaggi",
      "step",
    ])
  );
}

export function buildOperationalContextSignals(args: {
  userMessage: string;
  uiContext?: AssistantUiContext | null;
}): OperationalContextSignals {
  const ui = sanitizeUiContext(args.uiContext ?? null);

  return {
    message: norm(args.userMessage),
    pageKey: norm(ui?.pageKey),
    moduleKey: norm(ui?.moduleKey),
    pathname: norm(ui?.pathname),
    source: norm(ui?.source),
  };
}

export function isOperationalSituationalQuestion(
  parsed: ParsedIntent,
  userMessage: string,
  uiContext?: AssistantUiContext | null,
) {
  const s = buildOperationalContextSignals({ userMessage, uiContext });
  const type = norm(parsed?.type);

  const onOperationalPage = isOperationalPageContext(s);

  const explicitSituationalPhrases = [
    "come stiamo procedendo",
    "come stiamo andando",
    "come siamo messi",
    "qual è la prossima cosa utile",
    "qual e la prossima cosa utile",
    "cosa devo controllare adesso",
    "cosa devo controllare qui",
    "cosa devo controllare ora",
    "cosa dovrei presidiare",
    "cosa devo presidiare",
    "dove vedi la criticità",
    "dove vedi la criticita",
    "qual è la priorità del servizio",
    "qual e la priorita del servizio",
    "da dove parto",
    "cosa guardo prima",
    "cosa controllo prima",
    "cosa richiede attenzione",
    "cosa richiede attenzione adesso",
    "cosa manca adesso",
    "dove intervenire",
    "come mi organizzo adesso",
    "come mi organizzo ora",
    "cosa faccio adesso",
    "cosa faccio ora",
    "che devo controllare adesso",
  ];

  const situationalHints = [
    "priorità",
    "priorita",
    "criticità",
    "criticita",
    "presidiare",
    "presidio",
    "controllare adesso",
    "controllare ora",
    "prossima cosa utile",
    "da dove parto",
    "cosa guardo prima",
    "cosa controllo prima",
    "cosa richiede attenzione",
    "cosa manca adesso",
    "dove intervenire",
    "servizio di oggi",
    "turno di oggi",
    "punto del turno",
    "quadro generale",
    "situazione operativa",
    "pressione del servizio",
    "picco",
    "copertura",
    "come siamo messi",
    "come stiamo andando",
    "come stiamo procedendo",
  ];

  const timingHints = ["oggi", "adesso", "ora", "qui", "subito", "stasera"];
  const shortOperationalHelpPrompts = [
    "mi aiuti",
    "mi aiuti?",
    "aiutami",
    "dammi una mano",
  ];

  const reservationHeavyHints = [
    "prenotazione",
    "prenotazioni",
    "nuova prenotazione",
    "modifica prenotazione",
    "cancella prenotazione",
    "telefono",
    "numero di telefono",
    "nome cliente",
    "a nome",
    "4 pax",
    "2 pax",
    "tavolo per",
    "aggiungi prenotazione",
    "crea prenotazione",
    "prenota",
  ];

  const serviceAnchors = [
    "servizio",
    "turno",
    "criticità",
    "criticita",
    "priorità",
    "priorita",
    "presidiare",
    "copertura",
    "picco",
    "pressione",
    "briefing",
    "debrief",
    "inizio servizio",
    "fine servizio",
    "haccp",
    "staff",
    "squadra",
    "evento",
    "ordini di servizio",
  ];
  const guidanceDistress = detectGuidanceDistressIntent(userMessage);
  const repairRecovery = detectRepairRecoveryIntent(userMessage);
  const localHowToBlocker = detectLocalHowToBlocker(userMessage);
  const understandingGap = detectUnderstandingGap({
    userMessage,
    parsed,
    uiContext,
  });

  if (
    type === "check_status" ||
    type === "check_today_status" ||
    type === "service_start" ||
    type === "service_end" ||
    type === "handover" ||
    type === "briefing" ||
    type === "debrief" ||
    type === "service_orders" ||
    type === "staff_service_orders" ||
    type === "events"
  ) {
    return true;
  }

  if (guidanceDistress.detected) return true;
  if (repairRecovery.detected) return true;
  if (localHowToBlocker.detected && onOperationalPage) return true;
  if (understandingGap.detected) return true;

  const hasExplicitSituationalPhrase = explicitSituationalPhrases.some((x) =>
    s.message.includes(x),
  );

  const hasSituationalHint = situationalHints.some((x) => s.message.includes(x));
  const hasTimingHint = timingHints.some((x) => s.message.includes(x));
  const hasReservationHeavyHint = reservationHeavyHints.some((x) =>
    s.message.includes(x),
  );
  const hasServiceAnchor = serviceAnchors.some((x) => s.message.includes(x));

  if (hasExplicitSituationalPhrase) return true;

  if (hasReservationHeavyHint && !hasServiceAnchor) return false;

  if (hasSituationalHint && (hasTimingHint || onOperationalPage)) return true;

  if (onOperationalPage && shortOperationalHelpPrompts.includes(s.message)) {
    return true;
  }

  if (
    onOperationalPage &&
    (s.message.includes("cosa devo") ||
      s.message.includes("cosa dovrei") ||
      s.message.includes("qual è") ||
      s.message.includes("qual e") ||
      s.message.includes("dove vedi") ||
      s.message.includes("come mi organizzo"))
  ) {
    return true;
  }

  return false;
}

export function shouldUseDirectorContext(
  userMessage: string,
  parsed: ParsedIntent,
  uiContext?: AssistantUiContext | null,
) {
  const s = buildOperationalContextSignals({ userMessage, uiContext });

  const operationalHints = [
    "priorità",
    "priorita",
    "come mi organizzo",
    "come organizzo",
    "da dove parto",
    "cosa controllo",
    "cosa controllare",
    "briefing",
    "debrief",
    "inizio servizio",
    "fine servizio",
    "servizio di oggi",
    "turno di oggi",
    "situazione operativa",
    "apertura",
    "chiusura",
    "pax attesi",
    "copertura",
    "check-in",
    "checkin",
    "picco",
    "pressione del servizio",
    "pressione servizio",
    "cosa guardo prima",
    "cosa faccio prima",
    "cosa faccio adesso",
    "cosa faccio ora",
    "turni staff",
    "fare i turni",
    "staff giusto",
    "aggiungere staff",
    "evento di domani",
    "prevedere domani",
    "ordine di servizio",
    "ordini di servizio",
  ];

  const timingHints = ["oggi", "adesso", "ora", "stasera", "tra poco", "subito", "domani", "prossima settimana"];

  const bookingOnlyHints = [
    "prenotazione",
    "prenotazioni",
    "nuova prenotazione",
    "modifica prenotazione",
    "cancella prenotazione",
    "telefono",
    "nome cliente",
    "numero di telefono",
    "tavolo",
    "tavoli",
    "calendario",
    "coperti",
    "posti",
    "4 pax",
    "2 pax",
  ];

  const pageHints = [
    "service_start",
    "service_end",
    "cockpit_live",
    "reorders",
    "ops_briefing",
    "ops_debrief",
    "staff",
    "staff_hub",
    "turni",
    "events",
    "service_orders",
    "staff_service_orders",
  ];

  const pathHints = [
    "/service/start",
    "/service/end",
    "/cockpit-live",
    "/reorders",
    "/ops/briefing",
    "/ops/debrief",
    "/admin/staff",
    "/turni",
    "/admin/events",
    "/service-orders",
  ];

  const isOperationalPage =
    pageHints.includes(s.pageKey) ||
    pageHints.includes(s.moduleKey) ||
    pathHints.some((x) => s.pathname.includes(x));

  const hasOperationalHint = operationalHints.some((x) => s.message.includes(x));
  const hasTimingHint = timingHints.some((x) => s.message.includes(x));
  const hasBookingOnlyHint =
    bookingOnlyHints.some((x) => s.message.includes(x)) && !hasOperationalHint;
  const cameFromDocs = s.source === "docs";

  if (isOperationalSituationalQuestion(parsed, userMessage, uiContext)) {
    return true;
  }

  if (looksLikeOperationalPlanningRequest(s)) {
    return true;
  }

  if (parsed.type === "help") {
    return isOperationalPage || cameFromDocs || hasOperationalHint;
  }

  if (parsed.type === "check_status" || parsed.type === "check_today_status") {
    return true;
  }

  if (hasOperationalHint) return true;

  if (isOperationalPage && cameFromDocs) return true;
  if (isOperationalPage && hasTimingHint) return true;

  if (
    isOperationalPage &&
    !hasBookingOnlyHint &&
    (s.message.includes("oggi") ||
      s.message.includes("adesso") ||
      s.message.includes("ora") ||
      s.message.includes("domani"))
  ) {
    return true;
  }

  return false;
}

export function isOperationalLocalIntent(
  parsed: ParsedIntent,
  message: string,
  ui?: AssistantUiContext | null,
) {
  const s = buildOperationalContextSignals({
    userMessage: message,
    uiContext: ui,
  });
  const repairRecovery = detectRepairRecoveryIntent(message);
  const localHowToBlocker = detectLocalHowToBlocker(message);
  const understandingGap = detectUnderstandingGap({
    userMessage: message,
    parsed,
    uiContext: ui,
  });

  const type = norm(parsed?.type);

  const typeHits = [
    "check_status",
    "check_today_status",
    "area_status",
    "area_query",
    "service_start",
    "service_end",
    "handover",
    "briefing",
    "debrief",
    "service_checklist",
    "service_orders",
    "staff_service_orders",
    "events",
  ];

  if (typeHits.includes(type)) return true;
  if (repairRecovery.detected) return true;
  if (localHowToBlocker.detected) return true;
  if (understandingGap.detected) return true;

  if (isOperationalSituationalQuestion(parsed, message, ui)) return true;

  if (looksLikeLocalScreenHowTo(s)) return true;

  if (looksLikeOperationalPlanningRequest(s)) return true;

  const hints = [
    "come siamo messi oggi",
    "quanti coperti abbiamo",
    "ci sono criticità",
    "che succede in cucina",
    "ci sono ordini da consegnare",
    "fammi il punto del turno",
    "situazione di oggi",
    "situazione operativa",
    "servizio di oggi",
    "turno di oggi",
    "passaggio consegne",
    "inizio servizio",
    "fine servizio",
    "ordini di servizio",
    "eventi",
    "turni",
    "staff",
    "squadra",
    "copertura staff",
    "evento di domani",
    "prevedere domani",
  ];

  if (hints.some((x) => s.message.includes(x))) return true;

  if (
    isTablesContext(s) &&
    includesAny(s.message, [
      "tavolo",
      "tavoli",
      "assegna",
      "assegnare",
      "prenotazione",
      "prenotazioni",
      "sposta",
      "libera",
      "collega",
      "check-in",
      "reception",
    ])
  ) {
    return true;
  }

  if (
    isReservationContext(s) &&
    includesAny(s.message, [
      "prenotazione",
      "prenotazioni",
      "cliente",
      "check-in",
      "modifica",
      "sposta",
      "cancella",
      "conferma",
    ])
  ) {
    return true;
  }

  return false;
}

export function isProceduralIntent(
  parsed: ParsedIntent,
  message: string,
  ui?: AssistantUiContext | null,
) {
  const s = buildOperationalContextSignals({
    userMessage: message,
    uiContext: ui,
  });

  const type = norm(parsed?.type);

  if (looksLikeLocalScreenHowTo(s)) {
    return false;
  }
  if (detectRepairRecoveryIntent(message).detected) {
    return false;
  }
  if (detectLocalHowToBlocker(message).detected) {
    return false;
  }
  if (
    detectUnderstandingGap({
      userMessage: message,
      parsed,
      uiContext: ui,
    }).detected
  ) {
    return false;
  }

  if (looksLikeOperationalPlanningRequest(s)) {
    return false;
  }

  if (s.source === "docs" && !looksLikeLocalScreenHowTo(s)) return true;

  const typeHits = [
    "service_start",
    "service_end",
    "handover",
    "briefing",
    "debrief",
    "service_checklist",
  ];
  if (typeHits.includes(type)) return true;

  return looksLikeNormativeOrExplicitProcedureRequest(s);
}
