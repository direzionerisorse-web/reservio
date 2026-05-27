import type { AssistantAction } from "./1_core";

type EventQuoteEngineReply = {
  answer: string;
  action: AssistantAction;
  flowData: Record<string, unknown>;
  meta: Record<string, unknown>;
};

type EventInquiryLite = {
  id: string;
  restaurant_id: string;
  event_id: string | null;
  full_name: string | null;
  phone: string | null;
  email: string | null;
  adults: number | null;
  children: number | null;
  guests_total: number | null;
  preferred_date: string | null;
  preferred_time: string | null;
  message: string | null;
  status: string | null;
  source: string | null;
  created_at: string | null;
  updated_at: string | null;
  meta: Record<string, unknown> | null;
};

const EVENT_INQUIRY_SELECT =
  "id,restaurant_id,event_id,full_name,phone,email,adults,children,guests_total,preferred_date,preferred_time,message,status,source,created_at,updated_at,meta";

const OPEN_QUOTE_STATUSES = ["new", "contacted"];

function compactText(value: unknown, max = 700) {
  return String(value || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, Math.max(0, max));
}

function normalizeText(value: unknown) {
  return compactText(value, 1600)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\p{N}\s@+.-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function hasAny(text: string, signals: string[]) {
  return signals.some((signal) => text.includes(normalizeText(signal)));
}

function isUuid(value: unknown) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    compactText(value, 80),
  );
}

function shouldHandleEventQuoteEngine(message: string) {
  const text = normalizeText(message);
  if (!text) return false;

  const quoteSignal = hasAny(text, [
    "preventivo",
    "preventivi",
    "proposta evento",
    "richiesta evento",
    "richieste evento",
    "evento",
    "festa",
    "banchetto",
    "cerimonia",
    "compleanno",
    "matrimonio",
    "comunione",
    "cresima",
  ]);

  const workSignal =
    hasAny(text, [
      "prepara",
      "preparami",
      "fammi",
      "scrivi",
      "bozza",
      "aiutami",
      "seguire",
      "da seguire",
      "da richiamare",
      "aperti",
      "aperte",
      "cosa resta",
      "da cosa parto",
      "prossima mossa",
      "rispondi",
      "messaggio",
      "whatsapp",
      "email",
    ]) || /\b(che|quali|cosa)\b/.test(text);

  return quoteSignal && workSignal;
}

function wantsOverview(message: string) {
  const text = normalizeText(message);
  return hasAny(text, [
    "che preventivi",
    "quali preventivi",
    "preventivi aperti",
    "richieste aperte",
    "richieste evento",
    "cosa resta",
    "da cosa parto",
    "prossima mossa",
    "da seguire",
    "da richiamare",
  ]);
}

function searchTerms(message: string) {
  const text = normalizeText(message);
  const ignored = new Set([
    "nora",
    "prepara",
    "preparami",
    "fammi",
    "scrivi",
    "bozza",
    "aiutami",
    "preventivo",
    "preventivi",
    "proposta",
    "evento",
    "eventi",
    "richiesta",
    "richieste",
    "festa",
    "banchetto",
    "cerimonia",
    "compleanno",
    "matrimonio",
    "comunione",
    "cresima",
    "cliente",
    "whatsapp",
    "email",
    "messaggio",
    "risposta",
    "manda",
    "mandare",
    "invia",
    "inviare",
    "per",
    "da",
    "di",
    "del",
    "della",
    "con",
    "che",
    "cosa",
    "quali",
    "aperti",
    "aperte",
    "seguire",
    "richiamare",
    "parto",
    "prossima",
    "mossa",
  ]);

  return text
    .split(" ")
    .filter((word) => word.length >= 3 && !ignored.has(word))
    .slice(0, 6);
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function normalizeInquiry(row: Record<string, unknown>): EventInquiryLite | null {
  const id = compactText(row.id, 120);
  const restaurantId = compactText(row.restaurant_id, 120);
  if (!id || !restaurantId) return null;

  return {
    id,
    restaurant_id: restaurantId,
    event_id: compactText(row.event_id, 120) || null,
    full_name: compactText(row.full_name, 120) || null,
    phone: compactText(row.phone, 60) || null,
    email: compactText(row.email, 160) || null,
    adults: Number.isFinite(Number(row.adults)) ? Number(row.adults) : null,
    children: Number.isFinite(Number(row.children)) ? Number(row.children) : null,
    guests_total: Number.isFinite(Number(row.guests_total))
      ? Number(row.guests_total)
      : null,
    preferred_date: compactText(row.preferred_date, 40) || null,
    preferred_time: compactText(row.preferred_time, 30) || null,
    message: compactText(row.message, 1600) || null,
    status: compactText(row.status, 40) || null,
    source: compactText(row.source, 60) || null,
    created_at: compactText(row.created_at, 80) || null,
    updated_at: compactText(row.updated_at, 80) || null,
    meta: asRecord(row.meta),
  };
}

function inquirySearchText(row: EventInquiryLite) {
  const meta = row.meta || {};
  return normalizeText(
    [
      row.full_name,
      row.phone,
      row.email,
      row.message,
      meta.event_title,
      meta.event_type_title,
      meta.event_type_label,
      meta.event_type,
      meta.area,
      meta.area_name,
      meta.area_label,
    ].filter(Boolean).join(" "),
  );
}

function scoreInquiry(row: EventInquiryLite, terms: string[]) {
  if (!terms.length) return 1;
  const haystack = inquirySearchText(row);
  let score = 0;
  for (const term of terms) {
    if (!term) continue;
    if (haystack.includes(term)) score += 1;
  }
  return score;
}

function pax(row: EventInquiryLite) {
  const total = Number(row.guests_total);
  if (Number.isFinite(total) && total > 0) return Math.round(total);
  const adults = Number(row.adults);
  const children = Number(row.children);
  return Math.max(
    0,
    (Number.isFinite(adults) ? Math.round(adults) : 0) +
      (Number.isFinite(children) ? Math.round(children) : 0),
  );
}

function fmtDate(value: string | null) {
  const raw = compactText(value, 30);
  if (!raw) return "data da definire";
  const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return raw;
  return `${match[3]}/${match[2]}/${match[1]}`;
}

function fmtTime(value: string | null) {
  const raw = compactText(value, 30);
  const match = raw.match(/^(\d{1,2}):(\d{2})/);
  if (!match) return "orario da definire";
  return `${String(match[1]).padStart(2, "0")}:${match[2]}`;
}

function eventLabel(row: EventInquiryLite) {
  const meta = row.meta || {};
  return (
    compactText(meta.event_title, 120) ||
    compactText(meta.event_type_title, 120) ||
    compactText(meta.event_type_label, 120) ||
    compactText(meta.event_type, 120) ||
    compactText(meta.occasion, 120) ||
    "Evento"
  )
    .replace(/\[(evento|event|tipo|type)\]/gi, "")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function areaLabel(row: EventInquiryLite) {
  const meta = row.meta || {};
  return (
    compactText(meta.area_name, 120) ||
    compactText(meta.area_label, 120) ||
    compactText(meta.area, 120) ||
    compactText(meta.preferred_area, 120)
  );
}

function missingFields(row: EventInquiryLite) {
  const missing: string[] = [];
  if (!row.full_name) missing.push("nome cliente");
  if (!row.phone && !row.email) missing.push("contatto cliente");
  if (!row.preferred_date) missing.push("data");
  if (!row.preferred_time) missing.push("orario");
  if (pax(row) <= 0) missing.push("numero persone");
  if (!row.message) missing.push("richiesta o menu desiderato");
  return missing;
}

function buildCustomerDraft(row: EventInquiryLite) {
  const who = row.full_name || "Cliente";
  const people = pax(row);
  const when = `${fmtDate(row.preferred_date)} alle ${fmtTime(row.preferred_time)}`;
  const event = eventLabel(row);
  const area = areaLabel(row);

  const lines = [
    `Ciao ${who}, grazie per la richiesta.`,
    `Per ${event.toLowerCase()} del ${when}${people ? ` per ${people} persone` : ""}${
      area ? ` in ${area}` : ""
    }, ti preparo una proposta ordinata con menu, servizio e condizioni.`,
    "Prima di mandarti il preventivo definitivo controllo disponibilita, prezzo finale e allergeni.",
    "Ti aggiorno a breve con una proposta chiara.",
  ];

  return lines.join("\n");
}

function inquiryLine(row: EventInquiryLite) {
  const people = pax(row);
  const name = row.full_name || "Cliente senza nome";
  const when = `${fmtDate(row.preferred_date)} ${fmtTime(row.preferred_time)}`;
  const status = row.status === "contacted" ? "in lavorazione" : "da richiamare";
  return `- ${name}: ${eventLabel(row)}, ${when}${people ? `, ${people} persone` : ""} (${status})`;
}

function buildQuotePacket(row: EventInquiryLite) {
  const missing = missingFields(row);
  const people = pax(row);
  const serviceDate = row.preferred_date || null;

  return {
    inquiryId: row.id,
    eventId: row.event_id,
    customer: {
      name: row.full_name,
      phone: row.phone,
      email: row.email,
    },
    event: {
      label: eventLabel(row),
      date: row.preferred_date,
      time: row.preferred_time,
      area: areaLabel(row) || null,
      guests: people || null,
      message: row.message,
    },
    draftCustomerMessage: buildCustomerDraft(row),
    missingFields: missing,
    safeguards: [
      "prezzo finale da confermare",
      "disponibilita data da confermare",
      "allergeni e menu cliente da confermare",
      "invio esterno non automatico",
    ],
    serviceOrderHint: {
      shouldPrepareAfterQuoteConfirmation: true,
      serviceDate,
      source: "event_quote_engine",
    },
  };
}

function buildSingleInquiryAnswer(row: EventInquiryLite) {
  const packet = buildQuotePacket(row);
  const missing = packet.missingFields as string[];
  const people = pax(row);
  const contact = [row.phone, row.email].filter(Boolean).join(" · ");

  return [
    "Ho preparato il pacchetto preventivo dalla richiesta reale.",
    "",
    "Cliente:",
    `- ${row.full_name || "Nome da completare"}${contact ? ` · ${contact}` : ""}`,
    "",
    "Evento:",
    `- ${eventLabel(row)}`,
    `- ${fmtDate(row.preferred_date)} · ${fmtTime(row.preferred_time)}${
      people ? ` · ${people} persone` : ""
    }`,
    areaLabel(row) ? `- Area: ${areaLabel(row)}` : null,
    row.message ? `- Richiesta: ${row.message}` : "- Richiesta: da completare",
    "",
    "Bozza messaggio cliente, non inviata:",
    buildCustomerDraft(row),
    "",
    "Da confermare prima di inviare:",
    "- prezzo finale;",
    "- disponibilita della data;",
    "- menu e allergeni visibili al cliente;",
    "- eventuale ordine di servizio interno.",
    missing.length ? "" : null,
    missing.length ? `Mi mancano ancora: ${missing.join(", ")}.` : null,
    "",
    "Ti apro la scheda evento: da li puoi lavorare il preventivo senza inviare nulla automaticamente.",
  ]
    .filter((line): line is string => line !== null)
    .join("\n");
}

function buildOverviewAnswer(rows: EventInquiryLite[]) {
  if (!rows.length) {
    return [
      "Non vedo preventivi o richieste evento aperte per questo ristorante.",
      "",
      "Se vuoi, apriamo Eventi per crearne una nuova o controllare l'archivio.",
    ].join("\n");
  }

  const newRows = rows.filter((row) => row.status === "new");
  const contactedRows = rows.filter((row) => row.status === "contacted");
  const first = rows[0];

  return [
    `Vedo ${rows.length} richieste evento aperte: ${newRows.length} da richiamare, ${contactedRows.length} in lavorazione.`,
    "",
    ...rows.slice(0, 6).map(inquiryLine),
    rows.length > 6 ? `- altre ${rows.length - 6} richieste nella pagina Eventi` : "",
    "",
    first
      ? `Prossima mossa: partirei da ${first.full_name || "la prima richiesta"} (${fmtDate(
          first.preferred_date,
        )}, ${pax(first) || "persone da definire"} persone).`
      : "Prossima mossa: aprire la lista richieste.",
    "Posso preparare il pacchetto preventivo su una richiesta precisa senza inviare nulla al cliente.",
  ]
    .filter(Boolean)
    .join("\n");
}

async function readOpenEventInquiries(args: {
  db: any;
  restaurantId: string;
}): Promise<EventInquiryLite[]> {
  const { data, error } = await args.db
    .from("event_inquiries")
    .select(EVENT_INQUIRY_SELECT)
    .eq("restaurant_id", args.restaurantId)
    .in("status", OPEN_QUOTE_STATUSES)
    .order("updated_at", { ascending: false })
    .limit(30);

  if (error) throw new Error(error.message || "event_inquiries_read_failed");

  return (Array.isArray(data) ? data : [])
    .map((row) => normalizeInquiry(row as Record<string, unknown>))
    .filter((row): row is EventInquiryLite => Boolean(row));
}

function pickBestInquiry(rows: EventInquiryLite[], terms: string[]) {
  const scored = rows
    .map((row) => ({ row, score: scoreInquiry(row, terms) }))
    .sort((a, b) => b.score - a.score);

  const best = scored[0];
  if (!best) return null;
  if (!terms.length) return rows.length === 1 ? best.row : null;
  if (best.score <= 0) return null;

  const second = scored[1];
  if (second && second.score === best.score && best.score < terms.length) {
    return null;
  }

  return best.row;
}

export async function handleEventQuoteEngineReply(args: {
  message: string;
  db: any | null;
  restaurantId?: string | null;
}): Promise<EventQuoteEngineReply | null> {
  if (!shouldHandleEventQuoteEngine(args.message)) return null;

  const restaurantId = compactText(args.restaurantId, 120);
  if (!restaurantId || !isUuid(restaurantId)) {
    return {
      answer:
        "Posso preparare un preventivo evento solo quando il ristorante e selezionato in modo sicuro.",
      action: { type: "none" },
      flowData: {
        topic: "event_quote_engine",
        operatingContextDomain: "events",
        operatingContextStep: 1,
        writeApplied: false,
      },
      meta: {
        eventQuoteEngine: {
          attempted: true,
          ok: false,
          reason: "missing_restaurant_id",
        },
      },
    };
  }

  if (!args.db) {
    return {
      answer:
        "Non preparo preventivi se non riesco a leggere le richieste evento in modo sicuro. Meglio fermarsi che usare dati incompleti.",
      action: { type: "none" },
      flowData: {
        topic: "event_quote_engine",
        operatingContextDomain: "events",
        operatingContextStep: 1,
        writeApplied: false,
      },
      meta: {
        eventQuoteEngine: {
          attempted: true,
          ok: false,
          reason: "missing_db",
        },
      },
    };
  }

  try {
    const rows = await readOpenEventInquiries({
      db: args.db,
      restaurantId,
    });
    const terms = searchTerms(args.message);
    const overview = wantsOverview(args.message);
    const selected = overview ? null : pickBestInquiry(rows, terms);

    if (!selected) {
      const answer = buildOverviewAnswer(rows);
      return {
        answer,
        action: { type: "navigate", target: "/admin/events/inquiries" },
        flowData: {
          topic: "event_quote_engine",
          operatingContextDomain: "events",
          operatingContextStep: 2,
          eventQuoteEngine: {
            mode: "overview",
            openCount: rows.length,
            searchTerms: terms,
            writeApplied: false,
            externalSendApplied: false,
          },
        },
        meta: {
          eventQuoteEngine: {
            attempted: true,
            ok: true,
            mode: "overview",
            selectedInquiryId: null,
            openCount: rows.length,
            searchTerms: terms,
          },
        },
      };
    }

    const packet = buildQuotePacket(selected);
    const target = `/admin/events/manage/${encodeURIComponent(selected.id)}`;

    return {
      answer: buildSingleInquiryAnswer(selected),
      action: { type: "navigate", target },
      flowData: {
        topic: "event_quote_engine",
        operatingContextDomain: "events",
        operatingContextStep: 3,
        eventQuoteEngine: {
          mode: "quote_packet",
          inquiryId: selected.id,
          target,
          quotePacket: packet,
          writeApplied: false,
          externalSendApplied: false,
          requiresConfirmation: [
            "prezzo finale",
            "disponibilita data",
            "allergeni/menu cliente",
            "invio al cliente",
            "ordine di servizio interno",
          ],
        },
      },
      meta: {
        eventQuoteEngine: {
          attempted: true,
          ok: true,
          mode: "quote_packet",
          selectedInquiryId: selected.id,
          missingFields: packet.missingFields,
          writeApplied: false,
          externalSendApplied: false,
        },
      },
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "event_quote_engine_failed";
    console.warn("[nora event quote engine] read failed", message);

    return {
      answer:
        "Non riesco a leggere le richieste evento in modo sicuro adesso. Non ho preparato preventivi, non ho cambiato stati e non ho inviato nulla.",
      action: { type: "none" },
      flowData: {
        topic: "event_quote_engine",
        operatingContextDomain: "events",
        operatingContextStep: 1,
        writeApplied: false,
      },
      meta: {
        eventQuoteEngine: {
          attempted: true,
          ok: false,
          reason: "read_failed",
        },
      },
    };
  }
}
