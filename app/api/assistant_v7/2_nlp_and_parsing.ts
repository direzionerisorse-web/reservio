// app/api/assistant_v7/2_nlp_and_parsing.ts
// NLP & parsing heuristics v7 (enterprise-safe types)

import { ReservationDraft, normalizeDateInput, normalizeTime } from "./1_core";
import { hasExplicitReservationCreateIntent } from "./assistant_reservation_hard_override";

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
    | "reservation_duplicate_check"
    | "reservation_anomaly_check"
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
  dashboard: "dashboard",
  cruscotto: "dashboard",
  tavoli: "tables",
  tavolo: "tables",
  piantina: "tables",
  floorplan: "tables",
  calendario: "calendar",
  agenda: "calendar",
  prenotazioni: "reservations",
  prenotazione: "reservations",
  clienti: "customers",
  cliente: "customers",
  analytics: "analytics",
  "ai analytics": "ai_analytics",
  statistiche: "analytics",
  manuale: "docs",
  documenti: "docs",
  procedure: "docs",
  impostazioni: "settings",
  configurazione: "settings",
  aree: "areas",
  "gestisci aree": "areas",
  "centro di controllo": "cockpit_live",
  "centro controllo": "cockpit_live",
  cockpit: "cockpit_live",
  haccp: "haccp",
  director: "director",
  direttore: "director",
  "staff hub": "staff_hub",
  staff: "staff",
  squadra: "staff",
  turni: "staff_schedule",
  turno: "staff_schedule",
  "audio ai": "ops_audio",
  "service orders": "service_orders",
  ordini: "service_orders",
  "ordine di servizio": "service_orders",
  riordini: "reorders",
  riordino: "reorders",
  menu: "menu",
  "menu del locale": "menu",
  "carta del locale": "menu",
  "archivio piatti": "menu_items",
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

const NAME_STOPWORDS = new Set([
  "controlla",
  "controllami",
  "verifica",
  "verificami",
  "vedi",
  "guarda",
  "trova",
  "cerca",
  "mostrami",
  "dimmi",
  "fammi",
  "apri",
  "aprimi",
  "portami",
  "vai",
  "entra",
  "hai",
  "notato",
  "vedo",
  "vediamo",
  "ci",
  "sono",
  "se",
  "che",
  "per",
  "del",
  "della",
  "delle",
  "dei",
  "degli",
  "nelle",
  "nella",
  "nelle",
  "sulle",
  "sulla",
  "sugli",
  "con",
  "senza",
  "molto",
  "molti",
  "molte",
  "molta",
  "simili",
  "simile",
  "uguali",
  "uguale",
  "doppioni",
  "doppione",
  "duplicati",
  "duplicato",
  "anomalie",
  "anomalia",
  "sospette",
  "sospetta",
  "sospetti",
  "sospetto",
  "conflitti",
  "conflitto",
  "prenotazioni",
  "prenotazione",
  "booking",
  "domani",
  "oggi",
  "dopodomani",
  "stasera",
  "area",
  "zona",
  "ristorante",
  "bimbi",
  "bambini",
  "fronte",
  "bar",
  "piazzetta",
  "chiosco",
  "bouvette",
  "pax",
  "persone",
  "coperti",
  "posti",
  "intorno",
  "verso",
  "circa",
  "alle",
  "ore",
]);

function stripDiacritics(input: string) {
  return String(input || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function includesWholeWord(haystack: string, needle: string) {
  const escaped = needle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?:^|\\s|\\b)${escaped}(?:\\b|\\s|$)`, "i").test(haystack);
}

function includesAnyWholeWord(haystack: string, needles: string[]) {
  return needles.some((needle) => includesWholeWord(haystack, needle));
}

function isLikelyNavigationRequest(msg: string) {
  return (
    /\b(apri|aprimi|vai|portami|entra|fammi vedere|mostrami)\b/.test(msg) ||
    msg.startsWith("/") ||
    msg.length <= 24
  );
}

function hasOperationalContext(msg: string) {
  return /\b(servizio|turno|turni|staff|squadra|haccp|briefing|debrief|consegne|reparti|sala|cucina|ordine|ordini|evento|eventi|preventivo|preventivi)\b/.test(
    msg,
  );
}

function hasReservationSignals(msg: string) {
  return /\b(prenot|booking|pax|persone|coperti|posti|tavolo per|a nome|telefono|cellulare|whatsapp|alle\s+\d{1,2}|oggi|domani|dopodomani)\b/.test(
    msg,
  );
}

function hasExplicitCreateReservationIntent(msg: string) {
  return (
    hasExplicitReservationCreateIntent(msg) ||
    (/\b(aggiungi|inserisci|crea|prenota|prenotami|segnami|metti)\b/.test(
      msg,
    ) &&
      /\b(prenotazione|prenotazione nuova|booking|tavolo|pax|persone|coperti|posti|a nome|telefono|domani|oggi|dopodomani|alle\s+\d{1,2})\b/.test(
        msg,
      ))
  );
}

function isShortOperationalTemporalFollowUp(msg: string) {
  return /^(per\s+)?(oggi|domani|dopodomani|stasera|questa settimana|prossima settimana|settimana prossima)$/.test(
    msg,
  );
}

function normalizeLooseServiceDate(raw: string): string | null {
  const msg = normalizeText(raw);

  if (msg.includes("oggi")) return normalizeDateInput("oggi");
  if (msg.includes("stasera")) return normalizeDateInput("oggi");
  
  if (msg.includes("dopodomani")) return normalizeDateInput("dopodomani");

  return null;
}

function canonicalizeAreaCandidate(raw: string | null | undefined): string | undefined {
  const candidate = normalizeText(String(raw || ""));
  if (!candidate) return undefined;

  for (const [key, canonical] of Object.entries(AREA_KEYWORDS)) {
    if (includesWholeWord(candidate, key)) return canonical;
  }

  for (const [logicalArea, aliases] of Object.entries(AREA_ALIASES)) {
    if (includesWholeWord(candidate, logicalArea)) {
      return AREA_KEYWORDS[logicalArea] || logicalArea.toUpperCase();
    }

    for (const alias of aliases) {
      if (includesWholeWord(candidate, alias)) {
        return AREA_KEYWORDS[logicalArea] || logicalArea.toUpperCase();
      }
    }
  }

  const cleaned = String(raw || "")
    .trim()
    .replace(/\s+/g, " ")
    .toUpperCase();

  return cleaned || undefined;
}

export function normalizeText(raw: string) {
  return stripDiacritics(
    String(raw || "")
      .trim()
      .toLowerCase()
      .replace(/\s+/g, " ")
      .replace(/[“”]/g, '"')
      .replace(/[’]/g, "'"),
  );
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

    if (
      ["inizio-servizio", "inizio_servizio", "start-service", "service-start"].includes(
        cmd,
      )
    ) {
      return {
        type: "service_start",
        targetSection: "service_start",
        flowType: "service_start",
        confidence: 1,
        debug: ["slash:service_start"],
      };
    }

    if (
      ["fine-servizio", "fine_servizio", "end-service", "service-end"].includes(
        cmd,
      )
    ) {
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

    if (
      ["service-orders", "service_orders", "ordini-servizio", "ordini_servizio"].includes(
        cmd,
      )
    ) {
      return {
        type: "service_orders",
        targetSection: "service_orders",
        flowType: "service_orders",
        confidence: 1,
        debug: ["slash:service_orders"],
      };
    }

    if (
      [
        "staff-service-orders",
        "staff_service_orders",
        "ordini-reparti",
        "ordini_reparti",
      ].includes(cmd)
    ) {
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

    if (["dashboard", "cruscotto", "home"].includes(cmd)) {
      return {
        type: "open_section",
        targetSection: "dashboard",
        flowType: "generic",
        confidence: 1,
        debug: ["slash:dashboard"],
      };
    }

    if (["menu", "menu-locale", "menu_locale"].includes(cmd)) {
      return {
        type: "open_section",
        targetSection: "menu",
        flowType: "generic",
        confidence: 1,
        debug: ["slash:menu"],
      };
    }

    if (["archivio-piatti", "archivio_piatti", "menu-items"].includes(cmd)) {
      return {
        type: "open_section",
        targetSection: "menu_items",
        flowType: "generic",
        confidence: 1,
        debug: ["slash:menu_items"],
      };
    }

    if (["riordini", "reorders"].includes(cmd)) {
      return {
        type: "open_section",
        targetSection: "reorders",
        flowType: "reorders",
        confidence: 1,
        debug: ["slash:reorders"],
      };
    }

    if (["clienti", "customers"].includes(cmd)) {
      return {
        type: "open_section",
        targetSection: "customers",
        flowType: "generic",
        confidence: 1,
        debug: ["slash:customers"],
      };
    }

    if (["manuale", "docs", "documenti"].includes(cmd)) {
      return {
        type: "open_section",
        targetSection: "docs",
        flowType: "generic",
        confidence: 1,
        debug: ["slash:docs"],
      };
    }

    if (["staff", "squadra"].includes(cmd)) {
      return {
        type: "open_section",
        targetSection: "staff",
        flowType: "staff_planning",
        confidence: 1,
        debug: ["slash:staff"],
      };
    }

    if (["turni", "turno", "presenze"].includes(cmd)) {
      return {
        type: "open_section",
        targetSection: "staff_schedule",
        flowType: "staff_planning",
        confidence: 1,
        debug: ["slash:staff_schedule"],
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

    if (["haccp"].includes(cmd)) {
      return {
        type: "open_section",
        targetSection: "haccp",
        flowType: "generic",
        confidence: 1,
        debug: ["slash:haccp"],
      };
    }
  }

  if (!isLikelyNavigationRequest(msg)) {
    return null;
  }

  const wantsBlankReservationForm =
    /\b(apri|vai|portami|mostrami|nuova|nuovo)\b.{0,32}\b(prenotazione|booking)\b/.test(
      msg,
    ) &&
    !/\b(a nome|telefono|cellulare|whatsapp|pax|persone|coperti|posti|oggi|domani|dopodomani|alle\s+\d{1,2})\b/.test(
      msg,
    );

  if (wantsBlankReservationForm) {
    return {
      type: "open_section",
      targetSection: "new_reservation",
      flowType: "create_reservation",
      confidence: 0.96,
      debug: ["new_reservation_form"],
    };
  }

  if (hasExplicitCreateReservationIntent(msg) && hasReservationSignals(msg)) {
    return null;
  }

  for (const [key, section] of Object.entries(SECTION_KEYWORDS)) {
    if (!includesWholeWord(msg, key)) continue;

    if (
      key === "ordini" &&
      !/\b(ordini di servizio|ordine di servizio|ordini servizio|ordini reparti)\b/.test(msg)
    ) {
      continue;
    }

    if (
      (key === "menu" || key === "menu del locale") &&
      /\b(menu evento|menu eventi|menu per evento|menu per eventi)\b/.test(msg)
    ) {
      continue;
    }

    if (
      (key === "evento" || key === "eventi") &&
      /\b(evento confermato|menu evento|scheda evento|richiesta evento|preventivo|preventivi)\b/.test(
        msg,
      ) === false &&
      !/\b(apri|vai|portami|mostrami)\b/.test(msg)
    ) {
      continue;
    }

    if (
      (key === "prenotazione" || key === "prenotazioni") &&
      /\b(doppion|duplicat|anomal|ugual[ei]|simil[ei]|conflitt|sospett)\b/.test(msg)
    ) {
      continue;
    }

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
              : section === "reorders"
                ? "reorders"
              : section === "events"
                ? "events"
                : section === "staff"
                  ? "staff_planning"
                  : section === "staff_hub"
                    ? "staff_planning"
                  : section === "staff_schedule"
                    ? "staff_planning"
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

  return null;
}

// ============================================================
// HELP / SMALLTALK / STATUS GENERICO (FIX falsi positivi)
// ============================================================

function detectHelpOrSmalltalk(raw: string): ParsedIntent | null {
  const msg = normalizeText(raw);

  if (
    /^(ciao|buongiorno|buonasera|salve|hey|ehi)\b/.test(msg) &&
    msg.split(" ").length <= 5
  ) {
    return {
      type: "smalltalk",
      flowType: "generic",
      confidence: 0.9,
      debug: ["hello"],
    };
  }

  if (
    /\b(aiuto|help|cosa sai fare|come puoi aiutarmi|come mi puoi aiutare|comandi|come funzioni|cosa posso chiederti)\b/.test(
      msg,
    )
  ) {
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
    msg.includes("situazione attuale di oggi") ||
    msg === "oggi" ||
    msg === "riepilogo oggi"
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
// OPERATIONAL PLANNING / STAFF / FORECAST / SUPPORT
// ============================================================

function detectOperationalPlanningIntent(raw: string): ParsedIntent | null {
  const msg = normalizeText(raw);
  const debug: string[] = [];

  if (hasReservationSignals(msg) || hasExplicitCreateReservationIntent(msg)) {
    return null;
  }

  const rawDate =
    normalizeLooseServiceDate(msg) ||
    (isShortOperationalTemporalFollowUp(msg) ? normalizeLooseServiceDate(msg) : null);

  const isTemporalOnlyFollowUp = isShortOperationalTemporalFollowUp(msg);

  const staffingHints = [
    "turni",
    "fare i turni",
    "turno staff",
    "staff",
    "squadra",
    "copertura staff",
    "staff giusto",
    "aggiungere staff",
    "mettere staff",
    "rinforzo",
    "extra staff",
    "organizzare la squadra",
    "organizzare lo staff",
    "distribuire la squadra",
    "copertura squadra",
  ];

  const forecastHints = [
    "prevedere domani",
    "previsione domani",
    "domani come siamo messi",
    "domani siamo coperti",
    "domani siamo scoperti",
    "domani che succede",
    "domani come ci organizziamo",
    "per domani",
    "prossima settimana",
    "settimana prossima",
    "questa settimana",
  ];

  const eventSupportHints = [
    "preparare un evento",
    "gestire un evento",
    "aiutarmi con un evento",
    "organizzare un evento",
    "evento di domani",
    "evento di sabato",
    "preventivo evento",
    "scheda evento",
    "menu evento",
  ];

  const serviceOrderSupportHints = [
    "preparare un ordine di servizio",
    "gestire un ordine di servizio",
    "ordine di servizio",
    "ordini di servizio",
    "ordini reparti",
    "reparti del giorno",
    "invio link reparti",
    "link reparti",
  ];

  const genericOperationalSupportHints = [
    "mi aiuti a fare",
    "mi aiuti con",
    "mi aiuti a preparare",
    "come mi organizzo",
    "come organizzo",
    "come conviene organizzare",
    "mi dai una mano a organizzare",
    "come la imposteresti",
    "come lo imposteresti",
  ];

  const hasStaffingHint = includesAnyWholeWord(msg, staffingHints);
  const hasForecastHint = includesAnyWholeWord(msg, forecastHints);
  const hasEventSupportHint = includesAnyWholeWord(msg, eventSupportHints);
  const hasServiceOrderSupportHint = includesAnyWholeWord(msg, serviceOrderSupportHints);
  const hasGenericOperationalSupportHint = includesAnyWholeWord(
    msg,
    genericOperationalSupportHints,
  );

  if (hasEventSupportHint) {
    debug.push("operational_planning:events");
    return {
      type: "events",
      targetSection: "events",
      flowType: "event_operational_support",
      confidence: isTemporalOnlyFollowUp ? 0.72 : 0.9,
      rawDate,
      debug,
    };
  }

  if (hasServiceOrderSupportHint) {
    debug.push("operational_planning:service_orders");
    return {
      type: "service_orders",
      targetSection: "service_orders",
      flowType: "service_orders_operational_support",
      confidence: isTemporalOnlyFollowUp ? 0.72 : 0.9,
      rawDate,
      debug,
    };
  }

  if (
    hasStaffingHint ||
    hasForecastHint ||
    (hasGenericOperationalSupportHint &&
      (msg.includes("staff") ||
        msg.includes("squadra") ||
        msg.includes("turni") ||
        msg.includes("domani") ||
        msg.includes("prossima settimana")))
  ) {
    debug.push("operational_planning:staffing");
    return {
      type: "check_status",
      targetSection: "staff",
      flowType: "staff_planning",
      confidence: isTemporalOnlyFollowUp ? 0.74 : 0.88,
      rawDate,
      debug,
    };
  }

  if (isTemporalOnlyFollowUp && rawDate) {
    debug.push("operational_planning:temporal_followup");
    return {
      type: "check_status",
      flowType: "operational_followup_timeframe",
      confidence: 0.66,
      rawDate,
      debug,
    };
  }

  return null;
}

// ============================================================
// SERVICE / HANDOVER / CHECKLIST / EVENTS / SERVICE ORDERS
// ============================================================

function detectOperationalFlows(raw: string): ParsedIntent | null {
  const msg = normalizeText(raw);

  if (hasReservationSignals(msg) || hasExplicitCreateReservationIntent(msg)) {
    return null;
  }

  const hasChecklist = /checklist|lista controlli|lista di controllo/.test(msg);
  const hasStart =
    /inizio servizio|apertura servizio|apri inizio servizio|start service|prima del servizio|prima dell'accoglienza|pre servizio/.test(
      msg,
    );
  const hasEnd =
    /fine servizio|chiusura servizio|chiudi turno|chiusura turno|dopo il servizio|fine turno|chiusura finale/.test(
      msg,
    );
  const hasHandover =
    /passaggio consegne|consegne per domani|preparami un passaggio consegne|handover|cambio turno|passaggio turno/.test(
      msg,
    );
  const hasBriefing =
    /\bbriefing\b|brief operativo|brief del servizio|brief di servizio/.test(
      msg,
    );
  const hasDebrief =
    /\bdebrief\b|debrief operativo|riepilogo fine servizio|consuntivo servizio/.test(
      msg,
    );

  const hasHaccp =
    /\bhaccp\b|temperatura|temperature|fuori range|azione correttiva|azioni correttive|frigo|frigorifero|abbattitore|tracciabilita|sicurezza alimentare/.test(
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
    (hasHaccp &&
      /chiusura|closing|fine turno|fine servizio|dopo il servizio/.test(msg));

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
      debug: [hasChecklist ? "haccp_opening_checklist" : "haccp_opening"],
    };
  }

  if (hasClosingHaccp) {
    return {
      type: "service_checklist",
      targetSection: "service_end",
      flowType: "service_end_checklist",
      confidence: hasChecklist ? 0.99 : 0.96,
      debug: [hasChecklist ? "haccp_closing_checklist" : "haccp_closing"],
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
      /reparti|link reparti|invio link|whatsapp|telegram|persona del turno|staff service orders|reparti del giorno|sala|cucina|bar|banco|accoglienza|pass|lavaggio|pizzeria/.test(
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
      targetSection: hasEnd
        ? "service_end"
        : hasStart
          ? "service_start"
          : "service_checklist",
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

  if (hasReservationSignals(msg) || /\bprenot|booking\b/.test(msg)) {
    return null;
  }

  if (
    /\b(turni|turno|staff|squadra|reparto|copertura|ruoli)\b/.test(msg) ||
    /\bdalle?\s+\d{1,2}(?::\d{2})?\s+(?:alle?|a)\s+\d{1,2}(?::\d{2})?\b/.test(msg) ||
    /\b\d{1,2}\s*-\s*\d{1,2}\b/.test(msg)
  ) {
    return null;
  }

  if (
    msg.includes("quali aree") ||
    msg.includes("che aree") ||
    msg.includes("aree disponibili") ||
    msg.includes("lista aree")
  ) {
    return { type: "area_query", confidence: 0.9, debug: ["area_query"] };
  }

  for (const [logicalArea, aliases] of Object.entries(AREA_ALIASES)) {
    const matched =
      includesWholeWord(msg, logicalArea) ||
      aliases.some((a) => includesWholeWord(msg, a));

    if (!matched) continue;

    const statusLike =
      /\b(com'e|come e|stato|situazione|status|come siamo messi|quanti|quanta|pax|coperti|posti)\b/.test(
        msg,
      ) || msg.split(" ").length <= 4;

    if (!statusLike) continue;

    return {
      type: "area_status",
      targetArea: AREA_KEYWORDS[logicalArea] || logicalArea.toUpperCase(),
      confidence: 0.95,
      debug: ["area_status", logicalArea],
    };
  }

  return null;
}

// ============================================================
// PARSING RESERVATION-LIKE
// ============================================================

function extractPhone(msg: string, debug: string[]) {
  const raw = String(msg || "");
  if (!raw.trim()) return undefined;

  const contextualPatterns = [
    /(?:^|[^\d+])(\+?\d(?:[\s-]?\d){7,13})(?=\s+\d{1,3}\s*(?:pax|persone|coperti|posti)\b)/i,
    /(?:^|[^\d+])(\+?\d(?:[\s-]?\d){7,13})(?=\s+(?:alle|ore|in|area|zona)\b)/i,
    /(?:^|[^\d+])(\+?\d(?:[\s-]?\d){7,13})(?=$|[^\d])/i,
  ];

  for (const pattern of contextualPatterns) {
    const match = raw.match(pattern);
    const candidate = String(match?.[1] || "").trim();
    if (!candidate) continue;

    const digitsOnly = candidate.replace(/[^\d]/g, "");
    if (digitsOnly.length < 8 || digitsOnly.length > 15) continue;

    const phone = candidate.replace(/[^\d+]/g, "").replace(/(?!^)\+/g, "");
    if (!phone) continue;

    debug.push(`phone:${phone}`);
    return phone;
  }

  return undefined;
}

function extractPax(msg: string, debug: string[]) {
  const m = msg.match(/(\d{1,3})\s*(pax|persone|coperti|posti)/);
  if (!m) {
    return {
      pax: undefined as number | undefined,
      adults: undefined as number | undefined,
      children: undefined as number | undefined,
    };
  }

  const pax = Number(m[1]);
  if (!Number.isFinite(pax) || pax <= 0) {
    return { pax: undefined, adults: undefined, children: undefined };
  }

  debug.push(`pax:${pax}`);
  return { pax, adults: undefined, children: undefined };
}

function extractDate(msg: string, debug: string[]) {
  const tokens = msg.split(/\s+/);

  for (const token of tokens) {
    const clean = String(token || "").trim().toLowerCase();
    if (!clean) continue;

    const isExplicitDateToken =
      clean === "oggi" ||
      clean === "stasera" ||
      clean === "domani" ||
      clean === "dopodomani" ||
      /^\d{1,2}\/\d{1,2}(\/\d{2,4})?$/.test(clean) ||
      /^\d{4}-\d{2}-\d{2}$/.test(clean);

    if (!isExplicitDateToken) continue;

    const d = normalizeDateInput(clean);
    if (d) {
      debug.push(`date:${clean}→${d}`);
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
  if (msg.includes("dopodomani")) {
    const d = normalizeDateInput("dopodomani");
    if (d) debug.push(`date_kw:dopodomani→${d}`);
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
  for (const [key, canonical] of Object.entries(AREA_KEYWORDS)) {
    if (includesWholeWord(msg, key)) {
      debug.push(`area_raw:${key}→${canonical}`);
      return canonical;
    }
  }

  for (const area in AREA_ALIASES) {
    for (const alias of AREA_ALIASES[area]) {
      if (includesWholeWord(msg, alias)) {
        const canonical = AREA_KEYWORDS[area] || area.toUpperCase();
        debug.push(`area_alias_raw:${alias}→${canonical}`);
        return canonical;
      }
    }
  }

  const genericPatterns = [
    /\bin\s+([a-zà-ÿ' ]{3,40})$/i,
    /\bzona\s+([a-zà-ÿ' ]{3,40})$/i,
    /\barea\s+([a-zà-ÿ' ]{3,40})$/i,
  ];

  for (const pattern of genericPatterns) {
    const match = msg.match(pattern);
    const candidate = String(match?.[1] || "")
      .trim()
      .replace(/\s+/g, " ");

    const canonical = canonicalizeAreaCandidate(candidate);
    if (canonical) {
      debug.push(`area_generic_raw:${candidate}→${canonical}`);
      return canonical;
    }
  }

  return undefined;
}

function formatNameCandidate(raw: string) {
  const cleaned = String(raw || "")
    .trim()
    .replace(/\s+/g, " ");

  if (!cleaned) return null;

  const normalized = cleaned
    .split(" ")
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(" ");

  return normalized.length >= 2 ? normalized : null;
}

function isBlockedNameWordSequence(words: string[]) {
  if (!words.length) return true;
  return words.every((w) => NAME_STOPWORDS.has(normalizeText(w)));
}

function extractResidualNameCandidate(raw: string, debug: string[]) {
  let work = ` ${String(raw || "")} `;

  work = work.replace(
    /(\+?\d(?:[\s-]?\d){7,13})(?=\s+\d{1,3}\s*(?:pax|persone|coperti|posti)\b)/gi,
    " ",
  );
  work = work.replace(
    /(\+?\d(?:[\s-]?\d){7,13})(?=\s+(?:alle|ore|in|area|zona)\b)/gi,
    " ",
  );
  work = work.replace(/(\+?\d(?:[\s-]?\d){7,14})/g, " ");

  work = work.replace(/\b\d{1,2}[:.]\d{2}\b/g, " ");
  work = work.replace(/\balle\s+\d{1,2}\b/gi, " ");
  work = work.replace(/\b(oggi|domani|dopodomani|stasera)\b/gi, " ");
  work = work.replace(/\b\d{1,3}\s*(pax|persone|coperti|posti)\b/gi, " ");

  for (const [area, aliases] of Object.entries(AREA_ALIASES)) {
    work = work.replace(new RegExp(`\\b${area.replace(/\s+/g, "\\s+")}\\b`, "gi"), " ");
    for (const alias of aliases) {
      work = work.replace(
        new RegExp(`\\b${alias.replace(/\s+/g, "\\s+")}\\b`, "gi"),
        " ",
      );
    }
  }

  work = work.replace(
    /\b(aggiungi|inserisci|crea|prenota|prenotami|segnami|metti|prenotazione|booking|tavolo|telefono|cellulare|whatsapp|in|area|zona|per|di|da|alle|ore)\b/gi,
    " ",
  );

  work = work.replace(/[.,;:()/_-]+/g, " ").replace(/\s+/g, " ").trim();
  if (!work) return null;

  const words = work
    .split(" ")
    .map((x) => x.trim())
    .filter(Boolean)
    .filter((w) => /^[A-Za-zÀ-ÿ'’-]{2,}$/.test(w));

  if (!words.length) return null;

  const filtered = words.filter((w) => !NAME_STOPWORDS.has(w.toLowerCase()));
  if (!filtered.length) return null;
  if (isBlockedNameWordSequence(filtered.slice(0, 2))) return null;

  const candidate = formatNameCandidate(filtered.slice(0, 2).join(" "));
  if (!candidate) return null;

  debug.push(`name_residual:${candidate}`);
  return candidate;
}

function extractName(raw: string, debug: string[]) {
  const explicitPatterns = [
    /a nome\s+([A-Za-zÀ-ÿ'’ -]{2,40})/i,
    /intestat[ao]\s+a\s+([A-Za-zÀ-ÿ'’ -]{2,40})/i,
    /nome\s+([A-Za-zÀ-ÿ'’ -]{2,40})/i,
  ];

  for (const pattern of explicitPatterns) {
    const m = raw.match(pattern);
    const candidate = formatNameCandidate(m?.[1] || "");
    if (candidate) {
      const words = candidate.split(" ").filter(Boolean);
      if (!isBlockedNameWordSequence(words)) {
        debug.push(`name:${candidate}`);
        return candidate;
      }
    }
  }

  const beforePhone =
    raw.match(
      /(?:^|[\s,;:-])(?!oggi\b|domani\b|dopodomani\b|stasera\b)([A-Za-zÀ-ÿ'’-]{2,}(?:\s+[A-Za-zÀ-ÿ'’-]{2,})?)\s+(\+?\d(?:[\s-]?\d){7,13})(?=\s+(?:\d{1,3}\s*(?:pax|persone|coperti|posti)|alle|ore|in|area|zona|$))/i,
    ) || null;

  if (beforePhone?.[1]) {
    const candidate = formatNameCandidate(beforePhone[1]);
    if (candidate) {
      const words = candidate.split(" ").filter(Boolean);
      if (!isBlockedNameWordSequence(words)) {
        debug.push(`name_before_phone:${candidate}`);
        return candidate;
      }
    }
  }

  const trailingPer = raw.match(/per\s+([A-Za-zÀ-ÿ'’ -]{2,40})$/i);
  if (trailingPer?.[1]) {
    const candidate = formatNameCandidate(trailingPer[1]);
    if (candidate) {
      const words = candidate.split(" ").filter(Boolean);
      if (!isBlockedNameWordSequence(words)) {
        debug.push(`name_trailing_per:${candidate}`);
        return candidate;
      }
    }
  }

  return extractResidualNameCandidate(raw, debug);
}

function reservationScoreParts(draft: ReservationDraft) {
  let score = 0;
  if (draft.date) score += 0.24;
  if (draft.time) score += 0.24;
  if (draft.pax) score += 0.24;
  if (draft.name) score += 0.14;
  if (draft.phone) score += 0.1;
  if (draft.area) score += 0.04;
  return score;
}

function buildReservationDraftFromLooseContext(rawMessage: string, debug: string[]) {
  const normalized = normalizeText(rawMessage);

  const date = extractDate(normalized, debug);
  const time = extractTime(normalized, debug);
  const { pax, adults, children } = extractPax(normalized, debug);
  const area = extractArea(normalized, debug);
  const phone = extractPhone(rawMessage, debug);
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

  return {
    draft,
    rawDate: date,
    rawTime: time,
  };
}

// ============================================================
// DUPLICATE / ANOMALY INTELLIGENCE
// ============================================================

function detectReservationDuplicateOrAnomalyIntent(raw: string): ParsedIntent | null {
  const msg = normalizeText(raw);

  if (
    /\b(turni|turno|staff|squadra|reparto|copertura|ruoli)\b/.test(msg) ||
    /\bentrano\b/.test(msg) ||
    /\bescono\b/.test(msg)
  ) {
    return null;
  }

  const hasReservationWord =
    /\b(prenot|booking|tavol[oi]|coperti|pax|clienti?)\b/.test(msg);

  const hasDuplicateWord =
    /\b(doppion[ei]?|duplicat[ei]?|duplicate|ugual[ei]|simil[ei]|ripetut[aei])\b/.test(
      msg,
    ) || /prenotazioni?\s+uguali/.test(msg);

  const hasAnomalyWord =
    /\b(anomali[ae]|anomalie|conflitt[oi]|incoerenz[ae]|sospett[aei]|non torna|non tornano)\b/.test(
      msg,
    );

  const hasCheckVerb =
    /\b(controlla|controllami|verifica|verificami|vedi|guarda|hai notato|trova|cerca|ci sono|vedo|mostrami)\b/.test(
      msg,
    );

  const looksLikeOperationalCheck =
    (hasDuplicateWord || hasAnomalyWord) &&
    (hasCheckVerb || hasReservationWord || msg.includes("domani") || msg.includes("oggi"));

  if (!looksLikeOperationalCheck) {
    return null;
  }

  const debug: string[] = [];
  const { draft, rawDate, rawTime } = buildReservationDraftFromLooseContext(raw, debug);

  if (hasDuplicateWord) {
    debug.push("reservation_duplicate_check");
    return {
      type: "reservation_duplicate_check",
      flowType: "reservation_duplicate_check",
      reservationDraft: draft,
      targetArea: draft.area,
      rawDate,
      rawTime,
      confidence: hasReservationWord ? 0.96 : 0.91,
      debug,
    };
  }

  debug.push("reservation_anomaly_check");
  return {
    type: "reservation_anomaly_check",
    flowType: "reservation_anomaly_check",
    reservationDraft: draft,
    targetArea: draft.area,
    rawDate,
    rawTime,
    confidence: hasReservationWord ? 0.94 : 0.88,
    debug,
  };
}

export function parseReservationLikeMessage(
  rawMessage: string,
): ParsedIntent | null {
  const msg = normalizeText(rawMessage);
  const debug: string[] = [];

  const explicitCreateIntent = hasExplicitCreateReservationIntent(msg);
  if (!hasReservationSignals(msg) && !explicitCreateIntent) {
    return null;
  }

  if (hasOperationalContext(msg) && !/\bprenot|booking\b/.test(msg) && !explicitCreateIntent) {
    const onlyWeakSignals =
      !/\bprenot|booking|a nome|telefono|cellulare|whatsapp\b/.test(msg) &&
      !/(\d{1,3})\s*(pax|persone|coperti|posti)/.test(msg);

    if (onlyWeakSignals) {
      debug.push("reservation_blocked:operational_context");
      return null;
    }
  }

  const date = extractDate(msg, debug);
  const time = extractTime(msg, debug);
  const { pax, adults, children } = extractPax(msg, debug);
  const area = extractArea(msg, debug);
  const phone = extractPhone(rawMessage, debug);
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

  const score = reservationScoreParts(draft);
  const hasStrongCombo =
    (!!draft.date && !!draft.time) ||
    (!!draft.date && !!draft.pax) ||
    (!!draft.time && !!draft.pax) ||
    (!!draft.name && !!draft.phone);

  const explicitlyBooking =
    /\b(prenot|booking|nuova prenotazione|crea prenotazione)\b/.test(msg) ||
    explicitCreateIntent;

  if (!explicitlyBooking && !hasStrongCombo && score < 0.48) {
    debug.push("reservation_blocked:low_signal");
    return null;
  }

  if (explicitCreateIntent) {
    debug.push("reservation_create_explicit_intent");
  }

  return {
    type: "create_reservation",
    flowType: "create_reservation",
    reservationDraft: draft,
    rawDate: date,
    rawTime: time,
    confidence: Math.min(1, Math.max(explicitCreateIntent ? 0.72 : 0.35, score)),
    debug,
  };
}

function hasReservationFollowUpSignals(msg: string) {
  if (hasReservationSignals(msg)) return true;

  if (extractPhone(msg, [])) return true;
  if (extractDate(msg, [])) return true;
  if (extractTime(msg, [])) return true;

  const paxData = extractPax(msg, []);
  if (typeof paxData.pax === "number" && paxData.pax > 0) return true;

  if (extractArea(msg, [])) return true;

  return false;
}

function extractLooseName(raw: string, debug: string[]) {
  const cleaned = String(raw || "")
    .trim()
    .replace(/\s+/g, " ");

  if (!cleaned) return null;
  if (/\d/.test(cleaned)) return null;
  if (/[,:;()@/\\]/.test(cleaned)) return null;
  if (cleaned.length < 2 || cleaned.length > 40) return null;

  const words = cleaned.split(" ").filter(Boolean);
  if (words.length < 1 || words.length > 2) return null;

  const safeWords = words.every((w) => /^[A-Za-zÀ-ÿ'’-]{2,}$/.test(w));
  if (!safeWords) return null;
  if (isBlockedNameWordSequence(words)) return null;

  const normalized = words
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(" ");

  debug.push(`name_loose:${normalized}`);
  return normalized;
}

export function parseReservationFollowUpLikeMessage(
  rawMessage: string,
): ParsedIntent | null {
  const msg = normalizeText(rawMessage);
  const debug: string[] = [];

  if (!msg) return null;

  if (!hasReservationFollowUpSignals(msg)) {
    const maybeLooseName = extractLooseName(rawMessage, debug);
    if (!maybeLooseName) return null;

    return {
      type: "create_reservation",
      flowType: "create_reservation",
      reservationDraft: {
        name: maybeLooseName,
        source: "chat",
        meta: { debug_parsing: debug, raw: rawMessage, follow_up: true },
      },
      confidence: 0.72,
      debug,
    };
  }

  const date = extractDate(msg, debug);
  const time = extractTime(msg, debug);
  const { pax, adults, children } = extractPax(msg, debug);
  const area = extractArea(msg, debug);
  const phone = extractPhone(rawMessage, debug);
  const strictName = extractName(rawMessage, debug);
  const looseName = strictName || extractLooseName(rawMessage, debug);

  const hasAnyField =
    !!date ||
    !!time ||
    !!area ||
    !!phone ||
    !!looseName ||
    typeof pax === "number";

  if (!hasAnyField) return null;

  return {
    type: "create_reservation",
    flowType: "create_reservation",
    reservationDraft: {
      date: date || undefined,
      time: time || undefined,
      pax: pax || undefined,
      adults,
      children,
      area,
      phone: phone || undefined,
      name: looseName || undefined,
      source: "chat",
      meta: { debug_parsing: debug, raw: rawMessage, follow_up: true },
    },
    rawDate: date,
    rawTime: time,
    confidence: 0.78,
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

  const todayStatus = detectTodayStatusIntent(message);
  if (todayStatus) return todayStatus;

  const duplicateOrAnomaly = detectReservationDuplicateOrAnomalyIntent(message);
  if (duplicateOrAnomaly) return duplicateOrAnomaly;

  const sec = detectSectionShortcut(message);
  if (sec) return sec;

  const booking = parseReservationLikeMessage(message);
  if (booking) return booking;

  const operationalPlanning = detectOperationalPlanningIntent(message);
  if (operationalPlanning) return operationalPlanning;

  const operational = detectOperationalFlows(message);
  if (operational) return operational;

  const areaIntent = detectAreaQuery(message);
  if (areaIntent) return areaIntent;

  const bs = detectHelpOrSmalltalk(message);
  if (bs) return bs;

  return {
    type: "unknown",
    flowType: "generic",
    confidence: 0.2,
    debug: ["no_match"],
  };
}



