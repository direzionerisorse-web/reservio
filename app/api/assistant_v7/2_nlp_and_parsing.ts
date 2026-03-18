// app/api/assistant_v7/2_nlp_and_parsing.ts
// NLP & parsing heuristics v7 (enterprise-safe types)

import { ReservationDraft, normalizeDateInput, normalizeTime } from "./1_core";

export type ParsedIntent = {
  type:
    | "open_section"
    | "create_reservation"
    | "help"
    | "smalltalk"
    | "check_status"
    | "check_today_status"
    | "area_query"
    | "area_status"
    | "service_start"
    | "service_end"
    | "handover"
    | "briefing"
    | "debrief"
    | "service_checklist"
    | "staff_service_orders"
    | "service_orders"
    | "events"
    | "unknown";
  flowType?: string;
  confidence: number;
  debug?: string[];
  targetSection?: string;
  targetArea?: string;
  reservationDraft?: ReservationDraft;
  rawDate?: string | null;
  rawTime?: string | null;
};

const SECTION_KEYWORDS: Record<string, string> = {
  tavoli: "tables",
  tavolo: "tables",
  piantina: "tables",
  floorplan: "tables",
  calendario: "calendar",
  agenda: "calendar",
  prenotazioni: "reservations",
  prenotazione: "reservations",
  analytics: "analytics",
  statistiche: "analytics",
  director: "director",
  staff: "staff",
  "service orders": "service_orders",
  ordini: "service_orders",
  "ordine di servizio": "service_orders",
  eventi: "events",
  evento: "events",
  preventivi: "events",
  briefing: "ops_briefing",
  debrief: "ops_debrief",
  "inizio servizio": "service_start",
  "fine servizio": "service_end",
  "chiusura servizio": "service_end",
  "passaggio consegne": "handover",
};

const AREA_KEYWORDS: Record<string, string> = {
  ristorante: "RISTORANTE",
  "fronte bar": "FRONTE BAR",
  "area bimbi": "AREA BIMBI",
  piazzetta: "PIAZZETTA",
  chiosco: "CHIOSCO",
  bouvette: "BOUVETTE",
};

const AREA_ALIASES: Record<string, string[]> = {
  ristorante: ["sala", "ristorante"],
  "fronte bar": ["frontebar", "fronte bar", "bar"],
  "area bimbi": ["bimbi", "area bimbi", "bambini"],
  piazzetta: ["piazzetta"],
  chiosco: ["chiosco"],
  bouvette: ["bouvette"],
};

export function normalizeText(raw: string) {
  return String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/[“”]/g, '"')
    .replace(/[’]/g, "'");
}

// ============================================================
// DETECT SECTION SHORTCUTS
// ============================================================

export function detectSectionShortcut(rawMessage: string): ParsedIntent | null {
  const msg = normalizeText(rawMessage);

  if (msg.startsWith("/")) {
    const cmd = msg.slice(1).trim();

    if (["tavoli", "tavolo", "piantina"].includes(cmd)) {
      return {
        type: "open_section",
        targetSection: "tables",
        flowType: "assign_table",
        confidence: 1,
        debug: ["slash:tables"],
      };
    }

    if (["calendario", "calendar", "agenda"].includes(cmd)) {
      return {
        type: "open_section",
        targetSection: "calendar",
        confidence: 1,
        debug: ["slash:calendar"],
      };
    }

    if (["prenotazioni", "prenotazione"].includes(cmd)) {
      return {
        type: "open_section",
        targetSection: "reservations",
        flowType: "create_reservation",
        confidence: 1,
        debug: ["slash:reservations"],
      };
    }

    if (["analytics", "statistiche", "stats"].includes(cmd)) {
      return {
        type: "open_section",
        targetSection: "analytics",
        confidence: 1,
        debug: ["slash:analytics"],
      };
    }

    if (["inizio-servizio", "inizio_servizio", "start-service", "service-start"].includes(cmd)) {
      return {
        type: "service_start",
        targetSection: "service_start",
        flowType: "service_start",
        confidence: 1,
        debug: ["slash:service_start"],
      };
    }

    if (["fine-servizio", "fine_servizio", "end-service", "service-end"].includes(cmd)) {
      return {
        type: "service_end",
        targetSection: "service_end",
        flowType: "service_end",
        confidence: 1,
        debug: ["slash:service_end"],
      };
    }

    if (["passaggio-consegne", "passaggio_consegne", "handover"].includes(cmd)) {
      return {
        type: "handover",
        targetSection: "handover",
        flowType: "handover",
        confidence: 1,
        debug: ["slash:handover"],
      };
    }

    if (["briefing"].includes(cmd)) {
      return {
        type: "briefing",
        targetSection: "ops_briefing",
        flowType: "briefing",
        confidence: 1,
        debug: ["slash:briefing"],
      };
    }

    if (["debrief"].includes(cmd)) {
      return {
        type: "debrief",
        targetSection: "ops_debrief",
        flowType: "debrief",
        confidence: 1,
        debug: ["slash:debrief"],
      };
    }

    if (["service-orders", "service_orders", "ordini-servizio", "ordini_servizio"].includes(cmd)) {
      return {
        type: "service_orders",
        targetSection: "service_orders",
        flowType: "service_orders",
        confidence: 1,
        debug: ["slash:service_orders"],
      };
    }

    if (["staff-service-orders", "staff_service_orders", "ordini-reparti", "ordini_reparti"].includes(cmd)) {
      return {
        type: "staff_service_orders",
        targetSection: "staff_service_orders",
        flowType: "staff_service_orders",
        confidence: 1,
        debug: ["slash:staff_service_orders"],
      };
    }

    if (["eventi", "events", "preventivi"].includes(cmd)) {
      return {
        type: "events",
        targetSection: "events",
        flowType: "events",
        confidence: 1,
        debug: ["slash:events"],
      };
    }

    if (["haccp-apertura", "haccp_apertura", "opening-haccp"].includes(cmd)) {
      return {
        type: "service_checklist",
        targetSection: "service_start",
        flowType: "service_start_checklist",
        confidence: 1,
        debug: ["slash:haccp_opening"],
      };
    }

    if (["haccp-chiusura", "haccp_chiusura", "closing-haccp"].includes(cmd)) {
      return {
        type: "service_checklist",
        targetSection: "service_end",
        flowType: "service_end_checklist",
        confidence: 1,
        debug: ["slash:haccp_closing"],
      };
    }
  }

  for (const [key, section] of Object.entries(SECTION_KEYWORDS)) {
    if (msg.includes(key)) {
      return {
        type: "open_section",
        targetSection: section,
        flowType:
          section === "tables"
            ? "assign_table"
            : section === "reservations"
              ? "create_reservation"
              : section === "service_orders"
                ? "service_orders"
                : section === "events"
                  ? "events"
                  : section === "service_start"
                    ? "service_start"
                    : section === "service_end"
                      ? "service_end"
                      : section === "handover"
                        ? "handover"
                        : section === "ops_briefing"
                          ? "briefing"
                          : section === "ops_debrief"
                            ? "debrief"
                            : "generic",
        confidence: 0.85,
        debug: [`keyword:${key}`],
      };
    }
  }

  return null;
}

// ============================================================
// HELP / SMALLTALK / STATUS GENERICO (FIX falsi positivi)
// ============================================================

function detectHelpOrSmalltalk(raw: string): ParsedIntent | null {
  const msg = normalizeText(raw);

  if (/ciao|buong|salve|hey|ehi/.test(msg)) {
    return {
      type: "smalltalk",
      flowType: "generic",
      confidence: 0.9,
      debug: ["hello"],
    };
  }

  if (/aiuto|help|cosa sai fare|comandi/.test(msg)) {
    return {
      type: "help",
      flowType: "generic",
      confidence: 0.95,
      debug: ["help"],
    };
  }

  if (!msg.includes("oggi")) {
    if (
      msg.includes("situazione") ||
      msg.includes("stato") ||
      msg.includes("status") ||
      msg.includes("come siamo messi") ||
      msg.includes("come va")
    ) {
      return {
        type: "check_status",
        flowType: "generic",
        confidence: 0.9,
        debug: ["status"],
      };
    }
  }

  return null;
}

// ============================================================
// INTENT — SITUAZIONE OGGI
// ============================================================

function detectTodayStatusIntent(raw: string): ParsedIntent | null {
  const msg = normalizeText(raw);

  if (
    msg.includes("situazione oggi") ||
    msg.includes("situazione di oggi") ||
    msg.includes("status di oggi") ||
    msg.includes("stato di oggi") ||
    msg.includes("come siamo messi oggi") ||
    msg.includes("report di oggi") ||
    msg.includes("report oggi") ||
    msg.includes("situazione attuale di oggi")
  ) {
    return {
      type: "check_today_status",
      flowType: "generic",
      confidence: 0.98,
      debug: ["today_status"],
    };
  }

  return null;
}

// ============================================================
// SERVICE / HANDOVER / CHECKLIST / EVENTS / SERVICE ORDERS
// ============================================================

function detectOperationalFlows(raw: string): ParsedIntent | null {
  const msg = normalizeText(raw);

  const hasChecklist = /checklist|lista controlli|lista di controllo/.test(msg);
  const hasStart =
    /inizio servizio|apertura servizio|apri inizio servizio|start service|prima del servizio|prima dell'accoglienza|pre servizio/.test(msg);
  const hasEnd =
    /fine servizio|chiusura servizio|chiudi turno|chiusura turno|dopo il servizio|fine turno|chiusura finale/.test(msg);
  const hasHandover =
    /passaggio consegne|consegne per domani|preparami un passaggio consegne|handover|cambio turno|passaggio turno/.test(msg);
  const hasBriefing =
    /\bbriefing\b|brief operativo|brief del servizio|brief di servizio/.test(msg);
  const hasDebrief =
    /\bdebrief\b|debrief operativo|riepilogo fine servizio|consuntivo servizio/.test(msg);

  const hasHaccp =
    /\bhaccp\b|temperatura|temperature|fuori range|azione correttiva|azioni correttive|frigo|frigorifero|abbattitore|tracciabilit[aà]|sicurezza alimentare/.test(
      msg,
    );

  const hasOpeningHaccp =
    /haccp apertura|apertura haccp|checklist apertura|temperature apertura|controlli apertura|controlli iniziali/.test(
      msg,
    ) ||
    (hasHaccp && hasStart) ||
    (hasHaccp && /apertura|opening|prima del servizio|pre servizio/.test(msg));

  const hasClosingHaccp =
    /haccp chiusura|chiusura haccp|checklist chiusura|temperature chiusura|controlli finali|controlli chiusura/.test(
      msg,
    ) ||
    (hasHaccp && hasEnd) ||
    (hasHaccp && /chiusura|closing|fine turno|fine servizio|dopo il servizio/.test(msg));

  if (hasHandover) {
    return {
      type: "handover",
      targetSection: "handover",
      flowType: "handover",
      confidence: 0.98,
      debug: ["handover"],
    };
  }

  if (hasOpeningHaccp) {
    return {
      type: "service_checklist",
      targetSection: "service_start",
      flowType: "service_start_checklist",
      confidence: hasChecklist ? 0.99 : 0.96,
      debug: [
        hasChecklist ? "haccp_opening_checklist" : "haccp_opening",
      ],
    };
  }

  if (hasClosingHaccp) {
    return {
      type: "service_checklist",
      targetSection: "service_end",
      flowType: "service_end_checklist",
      confidence: hasChecklist ? 0.99 : 0.96,
      debug: [
        hasChecklist ? "haccp_closing_checklist" : "haccp_closing",
      ],
    };
  }

  if (hasStart && hasChecklist) {
    return {
      type: "service_checklist",
      targetSection: "service_start",
      flowType: "service_start_checklist",
      confidence: 0.98,
      debug: ["service_start_checklist"],
    };
  }

  if (hasEnd && hasChecklist) {
    return {
      type: "service_checklist",
      targetSection: "service_end",
      flowType: "service_end_checklist",
      confidence: 0.98,
      debug: ["service_end_checklist"],
    };
  }

  if (hasStart) {
    return {
      type: "service_start",
      targetSection: "service_start",
      flowType: "service_start",
      confidence: 0.96,
      debug: ["service_start"],
    };
  }

  if (hasEnd) {
    return {
      type: "service_end",
      targetSection: "service_end",
      flowType: "service_end",
      confidence: 0.96,
      debug: ["service_end"],
    };
  }

  if (hasBriefing) {
    return {
      type: "briefing",
      targetSection: "ops_briefing",
      flowType: "briefing",
      confidence: 0.96,
      debug: ["briefing"],
    };
  }

  if (hasDebrief) {
    return {
      type: "debrief",
      targetSection: "ops_debrief",
      flowType: "debrief",
      confidence: 0.96,
      debug: ["debrief"],
    };
  }

  if (
    /ordini di servizio|ordine di servizio|service orders|service order|ordini servizio|ordini reparti|invio link reparti|link reparti|reparti del giorno/.test(
      msg,
    )
  ) {
    const isStaff =
      /reparti|link reparti|invio link|whatsapp|telegram|persona del turno|staff service orders|reparti del giorno/.test(
        msg,
      );

    return {
      type: isStaff ? "staff_service_orders" : "service_orders",
      targetSection: isStaff ? "staff_service_orders" : "service_orders",
      flowType: isStaff ? "staff_service_orders" : "service_orders",
      confidence: 0.95,
      debug: [isStaff ? "staff_service_orders" : "service_orders"],
    };
  }

  if (
    /eventi|evento|preventivo|preventivi|scheda evento|richiesta evento|menu evento|event inquiry|events/.test(
      msg,
    )
  ) {
    return {
      type: "events",
      targetSection: "events",
      flowType: "events",
      confidence: 0.94,
      debug: ["events"],
    };
  }

  if (
    hasChecklist &&
    /servizio|turno|apertura|chiusura|sala|haccp|riordini|reparti/.test(msg)
  ) {
    return {
      type: "service_checklist",
      targetSection: hasEnd ? "service_end" : hasStart ? "service_start" : "service_checklist",
      flowType: hasEnd
        ? "service_end_checklist"
        : hasStart
          ? "service_start_checklist"
          : "service_checklist",
      confidence: 0.9,
      debug: ["service_checklist_generic"],
    };
  }

  return null;
}

// ============================================================
// AREA QUERY / AREA STATUS
// ============================================================

function detectAreaQuery(raw: string): ParsedIntent | null {
  const msg = normalizeText(raw);

  if (
    msg.includes("quali aree") ||
    msg.includes("che aree") ||
    msg.includes("aree disponibili") ||
    msg.includes("lista aree")
  ) {
    return { type: "area_query", confidence: 0.9, debug: ["area_query"] };
  }

  for (const [logicalArea, aliases] of Object.entries(AREA_ALIASES)) {
    if (msg.includes(logicalArea) || aliases.some((a) => msg.includes(a))) {
      return {
        type: "area_status",
        targetArea: logicalArea.toUpperCase(),
        confidence: 0.95,
        debug: ["area_status", logicalArea],
      };
    }
  }

  return null;
}

// ============================================================
// PARSING RESERVATION-LIKE
// ============================================================

function extractPhone(msg: string, debug: string[]) {
  const m = msg.match(/(\+?\d[\d\s-]{7,}\d)/);
  if (!m?.[1]) return undefined;
  const phone = m[1].replace(/\s+/g, "").trim();
  debug.push(`phone:${phone}`);
  return phone;
}

function extractPax(msg: string, debug: string[]) {
  const m = msg.match(/(\d{1,3})\s*(pax|persone|coperti|posti)/);
  if (!m)
    return {
      pax: undefined as number | undefined,
      adults: undefined as number | undefined,
      children: undefined as number | undefined,
    };

  const pax = Number(m[1]);
  if (!Number.isFinite(pax) || pax <= 0)
    return { pax: undefined, adults: undefined, children: undefined };

  debug.push(`pax:${pax}`);
  return { pax, adults: undefined, children: undefined };
}

function extractDate(msg: string, debug: string[]) {
  const tokens = msg.split(/\s+/);

  for (const token of tokens) {
    const d = normalizeDateInput(token);
    if (d) {
      debug.push(`date:${token}→${d}`);
      return d;
    }
  }

  if (msg.includes("oggi")) {
    const d = normalizeDateInput("oggi");
    if (d) debug.push(`date_kw:oggi→${d}`);
    return d;
  }
  if (msg.includes("domani")) {
    const d = normalizeDateInput("domani");
    if (d) debug.push(`date_kw:domani→${d}`);
    return d;
  }

  return null;
}

function extractTime(msg: string, debug: string[]) {
  const m = msg.match(/(\d{1,2})[:.](\d{2})/);
  if (m) {
    const norm = normalizeTime(`${m[1].padStart(2, "0")}:${m[2]}`);
    if (norm) {
      debug.push(`time:${norm}`);
      return norm;
    }
  }

  const h = msg.match(/alle\s+(\d{1,2})(?!\d)/);
  if (h) {
    const norm = normalizeTime(`${h[1].padStart(2, "0")}:00`);
    if (norm) {
      debug.push(`time_hour:${norm}`);
      return norm;
    }
  }

  return null;
}

function extractArea(msg: string, debug: string[]) {
  for (const [key, a] of Object.entries(AREA_KEYWORDS)) {
    if (msg.includes(key)) {
      debug.push(`area:${key}→${a}`);
      return a;
    }
  }

  for (const area in AREA_ALIASES) {
    for (const alias of AREA_ALIASES[area]) {
      if (msg.includes(alias)) {
        debug.push(`area_alias:${alias}→${area}`);
        return area.toUpperCase();
      }
    }
  }

  return undefined;
}

function extractName(raw: string, debug: string[]) {
  const m =
    raw.match(/a nome\s+([A-Za-zÀ-ÿ']+)/i) ||
    raw.match(/intestat[ao]\s+a\s+([A-Za-zÀ-ÿ']+)/i) ||
    raw.match(/per\s+([A-Za-zÀ-ÿ']+)\s*$/i);

  if (m?.[1]) {
    const name = m[1].charAt(0).toUpperCase() + m[1].slice(1).toLowerCase();
    debug.push(`name:${name}`);
    return name;
  }

  return null;
}

export function parseReservationLikeMessage(
  rawMessage: string,
): ParsedIntent | null {
  const msg = normalizeText(rawMessage);
  const debug: string[] = [];

  if (!/pax|persone|coperti|posti|prenot|domani|oggi/.test(msg)) {
    return null;
  }

  const date = extractDate(msg, debug);
  const time = extractTime(msg, debug);
  const { pax, adults, children } = extractPax(msg, debug);
  const area = extractArea(msg, debug);
  const phone = extractPhone(msg, debug);
  const name = extractName(rawMessage, debug);

  const draft: ReservationDraft = {
    date: date || undefined,
    time: time || undefined,
    pax: pax || undefined,
    adults,
    children,
    area,
    phone: phone || undefined,
    name: name || undefined,
    source: "chat",
    meta: { debug_parsing: debug, raw: rawMessage },
  };

  let score = 0;
  if (date) score += 0.25;
  if (time) score += 0.25;
  if (pax) score += 0.25;
  if (name) score += 0.15;
  if (phone) score += 0.1;

  return {
    type: "create_reservation",
    flowType: "create_reservation",
    reservationDraft: draft,
    rawDate: date,
    rawTime: time,
    confidence: Math.min(1, Math.max(0.3, score)),
    debug,
  };
}

// ============================================================
// PARSER PRINCIPALE
// ============================================================

export function parseUserMessageHeuristics(message: string): ParsedIntent {
  const msg = normalizeText(message);

  if (!msg) {
    return {
      type: "unknown",
      flowType: "generic",
      confidence: 0,
      debug: ["empty"],
    };
  }

  const sec = detectSectionShortcut(message);
  if (sec) return sec;

  const operational = detectOperationalFlows(message);
  if (operational) return operational;

  const todayStatus = detectTodayStatusIntent(message);
  if (todayStatus) return todayStatus;

  const bs = detectHelpOrSmalltalk(message);
  if (bs) return bs;

  const areaIntent = detectAreaQuery(message);
  if (areaIntent) return areaIntent;

  const booking = parseReservationLikeMessage(message);
  if (booking) return booking;

  return {
    type: "unknown",
    flowType: "generic",
    confidence: 0.2,
    debug: ["no_match"],
  };
}