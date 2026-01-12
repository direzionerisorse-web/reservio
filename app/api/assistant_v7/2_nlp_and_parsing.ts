// app/api/assistant_v7/2_nlp_and_parsing.ts
// Parsing naturale avanzato per WePax AI ULTRA OPERATOR v7
// Con fix completo "situazione oggi" + area_status + comandi forti + riduzione falsi positivi

import {
  ReservationDraft,
  FlowType,
  normalizeDateInput,
  normalizeTime,
} from "./1_core";

// ============================================================
// TIPI INTENT
// ============================================================

export type ParsedIntentType =
  | "smalltalk"
  | "help"
  | "open_section"
  | "create_reservation"
  | "modify_reservation"
  | "cancel_reservation"
  | "assign_table"
  | "check_status"
  | "check_today_status"
  | "area_query"
  | "area_status"
  | "area_specific"
  | "unknown";

export interface ParsedIntent {
  type: ParsedIntentType;
  flowType?: FlowType;
  targetSection?: "dashboard" | "reservations" | "tables" | "calendar" | "analytics";
  reservationDraft?: ReservationDraft;
  rawDate?: string | null;
  rawTime?: string | null;
  confidence: number;
  area?: string;
  targetArea?: string;
  debug?: string[];
}

// ============================================================
// ALIAS AREE
// ============================================================

export const AREA_ALIASES: Record<string, string[]> = {
  bimbi: ["baby", "kids", "area bimbi", "bambini"],
  bouvette: ["bouvet", "buvette", "bar esterno"],
  veranda: ["terrazza", "gazebo", "esterno"],
};

// ============================================================
// NORMALIZZAZIONE TESTO
// ============================================================

export function normalizeText(msg: string): string {
  return msg
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

// ============================================================
// KEYWORDS PER SEZIONI
// ============================================================

const SECTION_KEYWORDS: Record<string, ParsedIntent["targetSection"]> = {
  dashboard: "dashboard",
  home: "dashboard",
  status: "dashboard",

  prenotazioni: "reservations",
  prenotazione: "reservations",

  tavoli: "tables",
  tavolo: "tables",
  piantina: "tables",

  calendario: "calendar",
  agenda: "calendar",

  analytics: "analytics",
  statistiche: "analytics",
  stats: "analytics",
};

// ============================================================
// COMANDI FORTI (override totale di ogni altra logica)
// ============================================================

export function detectSectionShortcut(rawMessage: string): ParsedIntent | null {
  const msg = normalizeText(rawMessage);
  const debug: string[] = [];

  // Slash commands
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
  }

  // Comandi forti normali
  if (
    msg === "tavoli" ||
    msg === "tavolo" ||
    msg === "piantina" ||
    msg.includes("gestione tavoli")
  ) {
    return {
      type: "open_section",
      targetSection: "tables",
      flowType: "assign_table",
      confidence: 0.99,
      debug: ["strong:tables"],
    };
  }

  if (
    msg === "calendario" ||
    msg.includes("vai al calendario") ||
    msg.includes("apri calendario")
  ) {
    return {
      type: "open_section",
      targetSection: "calendar",
      confidence: 0.99,
      debug: ["strong:calendar"],
    };
  }

  if (
    msg.includes("nuova prenotazione") ||
    msg === "prenota" ||
    msg === "prenotazione"
  ) {
    return {
      type: "open_section",
      targetSection: "reservations",
      flowType: "create_reservation",
      confidence: 0.99,
      debug: ["strong:new_reservation"],
    };
  }

  if (msg.includes("lista attesa") || msg === "attesa") {
    return {
      type: "open_section",
      targetSection: "reservations",
      confidence: 0.95,
      debug: ["strong:waiting_list"],
    };
  }

  if (msg.includes("statistiche") || msg === "analytics") {
    return {
      type: "open_section",
      targetSection: "analytics",
      confidence: 0.9,
      debug: ["strong:analytics"],
    };
  }

  // Mapping generico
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
            : "generic",
        confidence: 0.85,
        debug: [`keyword:${key}`],
      };
    }
  }

  return null;
}

// ============================================================
// ESTRAZIONE DATI PRENOTAZIONE
// ============================================================

const AREA_KEYWORDS: Record<string, string> = {
  ristorante: "RISTORANTE",
  sala: "RISTORANTE",
  veranda: "VERANDA",
  esterno: "ESTERNO",
  fuori: "ESTERNO",
  "fronte bar": "FRONTE BAR",
  frontebar: "FRONTE BAR",
  bar: "FRONTE BAR",
  "area bimbi": "BIMBI",
  bimbi: "BIMBI",
  bambini: "BIMBI",
  piazzetta: "PIAZZETTA",
  chiosco: "CHIOSCO",
  bouvette: "BOUVETTE",
};

function extractPhone(msg: string, debug: string[]) {
  const cleaned = msg.replace(/[^\d]/g, " ");
  const nums = cleaned.split(/\s+/).filter(n => n.length >= 8 && n.length <= 15);
  if (nums.length) {
    debug.push(`phone:${nums[0]}`);
    return nums[0];
  }
}

function extractPax(msg: string, debug: string[]) {
  let pax;
  let adults;
  let children;

  const childMatch = msg.match(/(\d+)\s*(bambin[io]|bimbi)/);
  if (childMatch) {
    children = parseInt(childMatch[1]);
    debug.push(`children:${children}`);
  }

  const paxMatch = msg.match(/per\s+(\d+)\s*(persone|pax|coperti|posti)?/);
  if (paxMatch) {
    pax = parseInt(paxMatch[1]);
    debug.push(`pax:${pax}`);
  }

  if (pax && children) adults = pax - children;

  return { pax, adults, children };
}

function extractDate(msg: string, debug: string[]) {
  const norm = normalizeDateInput(msg);
  if (norm) {
    debug.push(`date:${norm}`);
    return norm;
  }

  for (const token of msg.split(/\s+/)) {
    const d = normalizeDateInput(token);
    if (d) {
      debug.push(`date_token:${token}→${d}`);
      return d;
    }
  }

  return null;
}

function extractTime(msg: string, debug: string[]) {
  const m = msg.match(/(\d{1,2})[:\.](\d{2})/);
  if (m) {
    const norm = normalizeTime(`${m[1].padStart(2, "0")}:${m[2]}`);
    debug.push(`time:${norm}`);
    return norm;
  }

  const h = msg.match(/alle\s+(\d{1,2})(?!\d)/);
  if (h) {
    const norm = normalizeTime(`${h[1].padStart(2, "0")}:00`);
    debug.push(`time_hour:${norm}`);
    return norm;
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

  if (m) {
    const name = m[1].charAt(0).toUpperCase() + m[1].slice(1).toLowerCase();
    debug.push(`name:${name}`);
    return name;
  }
}

// ============================================================
// PARSE PRENOTAZIONE
// ============================================================

export function parseReservationLikeMessage(rawMessage: string): ParsedIntent | null {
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
    phone,
    name,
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
// HELP / SMALLTALK / STATUS GENERICO (FIX falsi positivi)
// ============================================================

function detectHelpOrSmalltalk(raw: string): ParsedIntent | null {
  const msg = normalizeText(raw);

  // saluti
  if (/ciao|buong|salve|hey|ehi/.test(msg))
    return { type: "smalltalk", flowType: "generic", confidence: 0.9, debug: ["hello"] };

  // aiuto
  if (/aiuto|help|cosa sai fare|comandi/.test(msg))
    return { type: "help", flowType: "generic", confidence: 0.95, debug: ["help"] };

  // FIX: se c’è "oggi" → NON è status generico
  if (!msg.includes("oggi")) {
    if (
      msg.includes("situazione") ||
      msg.includes("stato") ||
      msg.includes("status") ||
      msg.includes("come siamo messi") ||
      msg.includes("come va")
    ) {
      return { type: "check_status", flowType: "generic", confidence: 0.9, debug: ["status"] };
    }
  }

  return null;
}

// ============================================================
// INTENT — SITUAZIONE OGGI (FIXATO)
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
    if (msg.includes(logicalArea) || aliases.some(a => msg.includes(a))) {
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
// PARSER PRINCIPALE
// ============================================================

export function parseUserMessageHeuristics(message: string): ParsedIntent {
  const msg = normalizeText(message);

  if (!msg) {
    return { type: "unknown", flowType: "generic", confidence: 0, debug: ["empty"] };
  }

  // 1) Sezioni / comandi forti
  const sec = detectSectionShortcut(message);
  if (sec) return sec;

  // 2) Situazione oggi
  const todayStatus = detectTodayStatusIntent(message);
  if (todayStatus) return todayStatus;

  // 3) Help / smalltalk / status generico
  const bs = detectHelpOrSmalltalk(message);
  if (bs) return bs;

  // 4) Aree
  const areaIntent = detectAreaQuery(message);
  if (areaIntent) return areaIntent;

  // 5) Prenotazioni
  const booking = parseReservationLikeMessage(message);
  if (booking) return booking;

  // 6) fallback
  return { type: "unknown", flowType: "generic", confidence: 0.2, debug: ["no_match"] };
}
