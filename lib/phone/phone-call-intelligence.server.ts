import type { PhoneCallExtractedData, PhoneCallIntent } from "@/types/phone-call";
import { normalizePhoneNumber } from "@/lib/phone/phone-call-utils";

export function detectPhoneCallIntent(transcript: unknown): PhoneCallIntent {
  const lower = String(transcript ?? "").toLowerCase();
  if (!lower.trim()) return "unknown";

  if (
    [
      "annull",
      "cancell",
      "disdetta",
      "disdire",
      "non veniamo",
      "non possiamo piu",
      "non possiamo più",
    ].some((signal) => lower.includes(signal))
  ) {
    return "reservation_cancel";
  }

  if (
    [
      "spostare",
      "cambiare",
      "modificare",
      "aggiungere",
      "togliere",
      "altro giorno",
      "altro orario",
      "posticipare",
      "anticipare",
    ].some((signal) => lower.includes(signal))
  ) {
    return "reservation_update";
  }

  if (
    [
      "festa",
      "evento",
      "compleanno",
      "battesimo",
      "comunione",
      "laurea",
      "anniversario",
      "aziendale",
      "sala privata",
      "menu fisso",
      "cerimonia",
    ].some((signal) => lower.includes(signal))
  ) {
    return "event_quote";
  }

  if (
    [
      "reclamo",
      "lamentela",
      "problema",
      "arrabbiato",
      "deluso",
      "pessimo",
      "rimborso",
      "non torno",
    ].some((signal) => lower.includes(signal))
  ) {
    return "complaint";
  }

  if (
    [
      "prenotare",
      "tavolo",
      "prenotazione",
      "posti",
      "persone",
      "coperti",
      "avete posto",
      "vorrei venire",
      "siamo in",
    ].some((signal) => lower.includes(signal))
  ) {
    return "reservation_create";
  }

  if (
    [
      "orari",
      "apertura",
      "chiusura",
      "indirizzo",
      "menu",
      "allergie",
      "celiaco",
      "vegano",
      "parcheggio",
    ].some((signal) => lower.includes(signal))
  ) {
    return "customer_info";
  }

  if (
    ["non ha risposto", "occupato", "segreteria", "chiamata persa"].some(
      (signal) => lower.includes(signal),
    )
  ) {
    return "missed_call";
  }

  return "other";
}

export function extractReservationLikeData(
  transcript: unknown,
): PhoneCallExtractedData {
  const text = String(transcript ?? "");
  const lower = text.toLowerCase();
  const data: PhoneCallExtractedData = { raw_entities: {} };

  const nameMatch = text.match(
    /(?:sono|mi chiamo|a nome di|per)\s+([A-ZÀÈÉÌÒÙ][a-zàèéìòù]+(?:\s+[A-ZÀÈÉÌÒÙ][a-zàèéìòù]+)?)/,
  );
  if (nameMatch?.[1]) data.customer_name = nameMatch[1].trim();

  const phoneMatches = text.match(/(?:\+?\d[\d\s-]{6,}\d)/g) ?? [];
  for (const candidate of phoneMatches) {
    const normalized = normalizePhoneNumber(candidate);
    if (normalized) {
      data.phone_number = normalized;
      break;
    }
  }

  const now = new Date();
  const addDays = (days: number) => {
    const d = new Date(now);
    d.setDate(d.getDate() + days);
    return d.toISOString().slice(0, 10);
  };

  if (lower.includes("dopodomani")) {
    data.date_raw = "dopodomani";
    data.date_iso = addDays(2);
  } else if (lower.includes("domani")) {
    data.date_raw = "domani";
    data.date_iso = addDays(1);
  } else if (lower.includes("oggi")) {
    data.date_raw = "oggi";
    data.date_iso = addDays(0);
  } else {
    const dateMatch =
      text.match(/\b\d{1,2}[/\-.]\d{1,2}(?:[/\-.]\d{2,4})?\b/) ??
      text.match(
        /\b\d{1,2}\s+(?:gennaio|febbraio|marzo|aprile|maggio|giugno|luglio|agosto|settembre|ottobre|novembre|dicembre)\b/i,
      );
    if (dateMatch?.[0]) data.date_raw = dateMatch[0];
  }

  const timeMatch = text.match(/\b(?:alle\s+)?(\d{1,2})[:.](\d{2})\b/i);
  if (timeMatch?.[1] && timeMatch?.[2]) {
    data.time_raw = timeMatch[0].trim();
    data.time_hhmm = `${timeMatch[1].padStart(2, "0")}:${timeMatch[2]}`;
  } else {
    const rawTimeMatch = text.match(/\b(?:alle\s+)?\d{1,2}\s+e\s+(?:mezza|quarto)\b/i);
    if (rawTimeMatch?.[0]) data.time_raw = rawTimeMatch[0].trim();
  }

  const paxMatch =
    text.match(/\b(\d{1,3})\s+(?:persone|ospiti|coperti|posti|commensali)\b/i) ??
    text.match(/\b(?:siamo|saremo|veniamo in)\s+(\d{1,3})\b/i) ??
    text.match(/\btavolo\s+(?:da|per)\s+(\d{1,3})\b/i);
  if (paxMatch?.[1]) {
    const pax = Number(paxMatch[1]);
    if (Number.isInteger(pax) && pax > 0 && pax < 500) data.pax = pax;
  }

  const areaMatch = text.match(
    /\b(?:sala|terrazza|giardino|piano|privata|bar|interno|esterno|veranda|dehors)(?:\s+\w+){0,3}/i,
  );
  if (areaMatch?.[0]) data.area = areaMatch[0].trim();

  const noteSignals = [
    "allergia",
    "celiaco",
    "vegano",
    "seggiolone",
    "carrozzina",
    "compleanno",
    "torta",
    "senza glutine",
    "senza lattosio",
  ];
  const notes = noteSignals.filter((signal) => lower.includes(signal));
  if (notes.length) data.notes = notes.join(", ");

  data.event_request = detectPhoneCallIntent(text) === "event_quote";
  data.modification_request = detectPhoneCallIntent(text) === "reservation_update";
  data.cancellation_request = detectPhoneCallIntent(text) === "reservation_cancel";
  data.urgency_signals = ["urgente", "subito", "importante"].filter((signal) =>
    lower.includes(signal),
  );
  data.angry_customer = ["arrabbiato", "furioso", "deluso", "reclamo"].some(
    (signal) => lower.includes(signal),
  );

  return data;
}

export function buildPhoneCallSummary(transcript: unknown): string {
  const text = String(transcript ?? "");
  if (!text.trim()) return "Trascrizione non disponibile.";

  const intent = detectPhoneCallIntent(text);
  const data = extractReservationLikeData(text);
  const parts: string[] = [];

  if (intent === "reservation_create") parts.push("Richiesta di prenotazione");
  else if (intent === "reservation_update") parts.push("Richiesta di modifica");
  else if (intent === "reservation_cancel") parts.push("Richiesta di disdetta");
  else if (intent === "event_quote") parts.push("Richiesta per evento o festa");
  else if (intent === "complaint") parts.push("Cliente da richiamare con attenzione");
  else if (intent === "customer_info") parts.push("Richiesta informazioni");
  else parts.push("Telefonata da controllare");

  if (data.customer_name) parts.push(`cliente: ${data.customer_name}`);
  if (data.pax) parts.push(`${data.pax} persone`);
  if (data.date_raw) parts.push(`data: ${data.date_raw}`);
  if (data.time_raw) parts.push(`ora: ${data.time_raw}`);
  if (data.angry_customer) parts.push("tono delicato");

  return `${parts.join(". ")}.`;
}

