import type { ParsedIntent } from "./2_nlp_and_parsing";
import type { AssistantUiContext } from "./assistant_nora_prompt";
import { sanitizeUiContext } from "./assistant_ui_context";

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
  ];

  const timingHints = ["oggi", "adesso", "ora", "stasera", "tra poco", "subito"];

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
  ];

  const pathHints = [
    "/service/start",
    "/service/end",
    "/cockpit-live",
    "/reorders",
    "/ops/briefing",
    "/ops/debrief",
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
      s.message.includes("ora"))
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
    "oggi",
    "adesso",
    "ora",
  ];

  if (hints.some((x) => s.message.includes(x))) return true;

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
  ];

  if (
    operationalPages.includes(s.pageKey) ||
    operationalPages.includes(s.moduleKey) ||
    s.pathname.includes("/cockpit-live") ||
    s.pathname.includes("/service/start") ||
    s.pathname.includes("/service/end") ||
    s.pathname.includes("/service-orders") ||
    s.pathname.includes("/events")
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

  if (s.source === "docs") return true;

  const typeHits = [
    "help",
    "service_start",
    "service_end",
    "handover",
    "briefing",
    "debrief",
    "service_checklist",
  ];
  if (typeHits.includes(type)) return true;

  const hints = [
    "come si fa",
    "come faccio",
    "procedura",
    "spiegami",
    "spiega",
    "manuale",
    "istruzioni",
    "passaggi",
    "step",
    "come uso",
    "haccp",
    "apertura sala",
    "chiusura sala",
    "come gestiamo",
    "passaggio consegne",
    "inizio servizio",
    "fine servizio",
    "briefing",
    "debrief",
  ];

  return hints.some((x) => s.message.includes(x));
}