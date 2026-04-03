// app/api/assistant_v7/reservations/shared.ts

import type { ParsedIntent } from "../2_nlp_and_parsing";
import type { ReservationDraft } from "../1_core";

export type ReservationRowLite = {
  id: string;
  restaurant_id: string;
  name: string | null;
  phone: string | null;
  date: string | null;
  time: string | null;
  pax: number | null;
  adults: number | null;
  children: number | null;
  area: string | null;
  status: string | null;
  notes?: string | null;
  created_at?: string | null;
};

export type ReservationUpdatePatch = {
  name?: string;
  phone?: string;
  date?: string;
  time?: string;
  pax?: number;
  adults?: number | null;
  children?: number | null;
  area?: string;
  notes?: string;
};

export type PendingReservationUpdateFlow = {
  reservationId: string;
  restaurantId: string;
  originalReservation: ReservationRowLite;
  patchDraft: ReservationDraft;
  requestedChanges: ReservationUpdatePatch;
  requestedChangeLines: string[];
};

export type PendingReservationSelectionFlow = {
  restaurantId: string;
  candidates: ReservationRowLite[];
  patchDraft: ReservationDraft;
  requestedChangeLines?: string[];
  originalUserMessage?: string;
};

export type PendingReservationCancelFlow = {
  reservationId: string;
  restaurantId: string;
  originalReservation: ReservationRowLite;
};

export type PendingReservationCancelSelectionFlow = {
  restaurantId: string;
  candidates: ReservationRowLite[];
  originalUserMessage?: string;
};

export type PendingReservationDuplicateCreateFlow = {
  restaurantId: string;
  draft: ReservationDraft;
  duplicateCandidate: ReservationRowLite | null;
  originalUserMessage?: string;
  userConfirmedCreateAsNew?: boolean;
};

export type ReservationLookupHints = {
  name?: string;
  phone?: string;
  date?: string;
};

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const AREA_ALIAS_MAP: Record<string, string> = {
  "area bimbi": "AREA BIMBI",
  "bimbi": "AREA BIMBI",
  "area bambini": "AREA BIMBI",
  "bambini": "AREA BIMBI",
  "ristorante": "RISTORANTE",
  "sala": "RISTORANTE",
  "sala interna": "RISTORANTE",
  "interna": "RISTORANTE",
  "fronte bar": "FRONTE BAR",
  "frontebar": "FRONTE BAR",
  "bar": "FRONTE BAR",
  "piazzetta": "PIAZZETTA",
  "chiosco": "CHIOSCO",
  "bouvette": "BOUVETTE",
};

export function getLocalISODate(d: Date = new Date()): string {
  const tzOffsetMs = d.getTimezoneOffset() * 60_000;
  const local = new Date(d.getTime() - tzOffsetMs);
  return local.toISOString().slice(0, 10);
}

export function isUuidLike(v: any): boolean {
  const raw = String(v || "").trim();
  return !!raw && UUID_RE.test(raw);
}

export function normalizeUserMessageForOps(v: string) {
  return String(v || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 4000);
}

export function normalizeDraftString(v: any) {
  return String(v || "").trim();
}

export function normalizeLooseName(v: any) {
  return String(v || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

export function normalizeReservationPhoneInput(v: any): string {
  const raw = String(v || "").trim();
  if (!raw) return "";

  let cleaned = raw
    .replace(/[^\d+]/g, "")
    .replace(/(?!^)\+/g, "");

  if (!cleaned) return "";

  if (cleaned.startsWith("00")) {
    cleaned = `+${cleaned.slice(2)}`;
  }

  const hasInternationalPrefix = cleaned.startsWith("+");
  const digitsOnly = cleaned.replace(/\D/g, "");

  if (!digitsOnly) return "";

  // Guardrail: evita contaminazioni tipo telefono + pax
  // Manteniamo una finestra realistica per numeri operativi.
  if (digitsOnly.length < 6) return "";
  if (digitsOnly.length > 15) {
    cleaned = hasInternationalPrefix
      ? `+${digitsOnly.slice(0, 15)}`
      : digitsOnly.slice(0, 15);
  } else {
    cleaned = hasInternationalPrefix ? `+${digitsOnly}` : digitsOnly;
  }

  return cleaned;
}

export function formatReservationPhoneForUser(v: any): string {
  const normalized = normalizeReservationPhoneInput(v);
  if (!normalized) return "";

  if (normalized.startsWith("+")) return normalized;

  // Per display operatore non trasformiamo in prefisso internazionale
  // e non facciamo grouping aggressivo per non introdurre ambiguità.
  return normalized;
}

// Compat legacy: da usare ancora dove il codice esistente richiama normPhone.
// Da ora passa comunque dalla normalizzazione unica prenotazioni.
export function normPhone(v: any) {
  return normalizeReservationPhoneInput(v);
}

export function normalizeReservationAreaInput(v: any): string {
  const raw = normalizeDraftString(v);
  if (!raw) return "";

  if (isUuidLike(raw)) {
    return raw;
  }

  const loose = normalizeLooseName(raw)
    .replace(/[._-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!loose) return "";

  const mapped = AREA_ALIAS_MAP[loose];
  if (mapped) return mapped;

  return loose.toUpperCase();
}

export function formatReservationAreaForUser(v: any): string {
  const normalized = normalizeReservationAreaInput(v);
  if (!normalized) return "";

  if (isUuidLike(normalized)) {
    return "Area assegnata";
  }

  const mapped = AREA_ALIAS_MAP[normalizeLooseName(normalized)];
  if (mapped) return mapped;

  return normalized;
}

export function normalizeDraftDateValue(v: any): string {
  const raw = normalizeDraftString(v);
  if (!raw) return "";

  const isoMatch = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoMatch) return raw;

  const slashMatch = raw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (slashMatch) {
    const [, dd, mm, yyyy] = slashMatch;
    return `${yyyy}-${String(mm).padStart(2, "0")}-${String(dd).padStart(2, "0")}`;
  }

  return "";
}

export function normalizeDraftTimeValue(v: any): string {
  const raw = normalizeDraftString(v).replace(".", ":");
  if (!raw) return "";

  const hhmm = raw.match(/^(\d{1,2}):(\d{2})$/);
  if (hhmm) {
    const hh = Number(hhmm[1]);
    const mm = Number(hhmm[2]);
    if (hh >= 0 && hh <= 23 && mm >= 0 && mm <= 59) {
      return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
    }
    return "";
  }

  const hhOnly = raw.match(/^(\d{1,2})$/);
  if (hhOnly) {
    const hh = Number(hhOnly[1]);
    if (hh >= 0 && hh <= 23) {
      return `${String(hh).padStart(2, "0")}:00`;
    }
  }

  return "";
}

export function timeToMinutes(v?: string | null): number | null {
  const normalized = normalizeDraftTimeValue(v);
  if (!normalized) return null;
  const [hh, mm] = normalized.split(":").map(Number);
  if (!Number.isFinite(hh) || !Number.isFinite(mm)) return null;
  return hh * 60 + mm;
}

export function mergeReservationDrafts(
  base?: ReservationDraft | null,
  incoming?: ReservationDraft | null,
): ReservationDraft | null {
  if (!base && !incoming) return null;
  if (!base) {
    return {
      ...(incoming as ReservationDraft),
      phone: normalizeReservationPhoneInput(incoming?.phone),
      area: normalizeReservationAreaInput(incoming?.area),
      date: normalizeDraftDateValue(incoming?.date),
      time: normalizeDraftTimeValue(incoming?.time),
      notes: normalizeDraftString(incoming?.notes),
      name: normalizeDraftString(incoming?.name),
    };
  }
  if (!incoming) {
    return {
      ...(base as ReservationDraft),
      phone: normalizeReservationPhoneInput(base?.phone),
      area: normalizeReservationAreaInput(base?.area),
      date: normalizeDraftDateValue(base?.date),
      time: normalizeDraftTimeValue(base?.time),
      notes: normalizeDraftString(base?.notes),
      name: normalizeDraftString(base?.name),
    };
  }

  const merged: ReservationDraft = {
    ...base,
    ...incoming,
    meta: {
      ...(base.meta || {}),
      ...(incoming.meta || {}),
    },
  };

  const incomingName = normalizeDraftString(incoming.name);
  if (!incomingName) merged.name = normalizeDraftString(base.name);
  else merged.name = incomingName as any;

  const incomingPhone = normalizeReservationPhoneInput(incoming.phone);
  const basePhone = normalizeReservationPhoneInput(base.phone);
  merged.phone = (incomingPhone || basePhone || "") as any;

  const incomingDate = normalizeDraftDateValue(incoming.date);
  merged.date = incomingDate || normalizeDraftDateValue(base.date) || "";

  const incomingTime = normalizeDraftTimeValue(incoming.time);
  merged.time = incomingTime || normalizeDraftTimeValue(base.time) || "";

  const incomingArea = normalizeReservationAreaInput(incoming.area);
  const baseArea = normalizeReservationAreaInput(base.area);
  merged.area = (incomingArea || baseArea || "") as any;

  const incomingNotes = normalizeDraftString(incoming.notes);
  if (!incomingNotes) merged.notes = normalizeDraftString(base.notes);
  else merged.notes = incomingNotes as any;

  const incomingPax =
    typeof incoming.pax === "number" && incoming.pax > 0 ? incoming.pax : null;
  const basePax =
    typeof base.pax === "number" && base.pax > 0 ? base.pax : null;
  merged.pax = incomingPax ?? basePax ?? merged.pax;

  const incomingAdults =
    typeof incoming.adults === "number" && incoming.adults >= 0
      ? incoming.adults
      : null;
  const baseAdults =
    typeof base.adults === "number" && base.adults >= 0 ? base.adults : null;
  merged.adults = incomingAdults ?? baseAdults ?? merged.adults;

  const incomingChildren =
    typeof incoming.children === "number" && incoming.children >= 0
      ? incoming.children
      : null;
  const baseChildren =
    typeof base.children === "number" && base.children >= 0 ? base.children : null;
  merged.children = incomingChildren ?? baseChildren ?? merged.children;

  return merged;
}

export function extractReservationLookupHintsFromText(
  userMessage: string,
): ReservationLookupHints {
  const text = normalizeUserMessageForOps(userMessage);
  const lower = text.toLowerCase();

  let date = "";

  if (
    /\boggi\b/.test(lower) ||
    /\bper oggi\b/.test(lower) ||
    /\bstasera\b/.test(lower)
  ) {
    date = getLocalISODate();
  } else if (/\bdomani\b/.test(lower)) {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    date = getLocalISODate(d);
  } else {
    const isoMatch = lower.match(/\b(\d{4}-\d{2}-\d{2})\b/);
    if (isoMatch) date = isoMatch[1];
  }

  const phoneMatch = text.match(/(?:\+?\d[\d\s()./-]{5,}\d)/);
  const phone = phoneMatch ? normalizeReservationPhoneInput(phoneMatch[0]) : "";

  let name = "";

  const patterns = [
    /prenotazione\s+di\s+([a-zàèéìòù'`´.\- ]+?)(?=\s+(?:per|alle|ore|oggi|domani|stasera|telefono|tel|cell|pax|persone|coperti|diventa|diventano|sposta|cambia|annulla|$))/i,
    /a\s+nome\s+([a-zàèéìòù'`´.\- ]+?)(?=\s+(?:per|alle|ore|oggi|domani|stasera|telefono|tel|cell|pax|persone|coperti|diventa|diventano|sposta|cambia|annulla|$))/i,
    /di\s+([a-zàèéìòù'`´.\- ]+?)(?=\s+(?:per|alle|ore|oggi|domani|stasera|telefono|tel|cell|pax|persone|coperti|diventa|diventano|sposta|cambia|annulla|$))/i,
  ];

  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match?.[1]) {
      name = normalizeDraftString(match[1]);
      break;
    }
  }

  return {
    name: name || undefined,
    phone: phone || undefined,
    date: date || undefined,
  };
}

export function normalizeReservationPatch(
  patch?: ReservationUpdatePatch | null,
): ReservationUpdatePatch {
  if (!patch) return {};

  const normalized: ReservationUpdatePatch = {};

  const normalizedName = normalizeDraftString(patch.name);
  const normalizedPhone = normalizeReservationPhoneInput(patch.phone);
  const normalizedDate = normalizeDraftDateValue(patch.date);
  const normalizedTime = normalizeDraftTimeValue(patch.time);
  const normalizedArea = normalizeReservationAreaInput(patch.area);
  const normalizedNotes = normalizeDraftString(patch.notes);

  if (normalizedName) normalized.name = normalizedName;
  if (normalizedPhone) normalized.phone = normalizedPhone;
  if (normalizedDate) normalized.date = normalizedDate;
  if (normalizedTime) normalized.time = normalizedTime;
  if (normalizedArea) normalized.area = normalizedArea;
  if (normalizedNotes) normalized.notes = normalizedNotes;
  if (typeof patch.pax === "number" && patch.pax > 0) normalized.pax = patch.pax;
  if (typeof patch.adults === "number" || patch.adults === null) {
    normalized.adults = patch.adults ?? null;
  }
  if (typeof patch.children === "number" || patch.children === null) {
    normalized.children = patch.children ?? null;
  }

  return normalized;
}

export function getReservationRowPax(r: ReservationRowLite) {
  return typeof r.pax === "number" && !isNaN(r.pax)
    ? r.pax
    : ((r.adults ?? 0) + (r.children ?? 0) || 1);
}

export function getFlowType(flow: any): string {
  return String(
    flow?.type ||
      flow?.flowType ||
      flow?.meta?.type ||
      flow?.data?.type ||
      "",
  )
    .trim()
    .toLowerCase();
}

export function isConfirmReservationUpdateFlow(flow: any) {
  return getFlowType(flow) === "confirm_reservation_update";
}

export function isSelectReservationToModifyFlow(flow: any) {
  return getFlowType(flow) === "select_reservation_to_modify";
}

export function isConfirmReservationCancelFlow(flow: any) {
  return getFlowType(flow) === "confirm_reservation_cancel";
}

export function isSelectReservationToCancelFlow(flow: any) {
  return getFlowType(flow) === "select_reservation_to_cancel";
}

export function isConfirmReservationDuplicateCreateFlow(flow: any) {
  return getFlowType(flow) === "confirm_reservation_duplicate_create";
}

export function isAffirmativeUserMessage(message: string) {
  const text = normalizeUserMessageForOps(message).toLowerCase();
  if (!text) return false;

  const compact = text.replace(/[.!?,;:]/g, " ").replace(/\s+/g, " ").trim();

  const exact = new Set([
    "si",
    "sì",
    "ok",
    "okay",
    "confermo",
    "confermata",
    "procedi",
    "vai",
    "va bene",
    "perfetto",
    "esatto",
    "corretto",
    "giusto",
  ]);

  if (exact.has(compact)) return true;

  return (
    /\b(si|sì|ok|confermo|procedi|vai|va bene|perfetto|esatto|corretto|giusto)\b/.test(
      compact,
    ) && compact.length <= 40
  );
}

export function isNegativeUserMessage(message: string) {
  const text = normalizeUserMessageForOps(message).toLowerCase();
  if (!text) return false;

  const compact = text.replace(/[.!?,;:]/g, " ").replace(/\s+/g, " ").trim();

  const exact = new Set([
    "no",
    "nope",
    "aspetta",
    "ferma",
    "stop",
    "non quella",
    "non è quella",
    "lascia stare",
  ]);

  if (exact.has(compact)) return true;

  return (
    /\b(no|aspetta|ferma|stop|non quella|non è quella|lascia stare)\b/.test(
      compact,
    ) && compact.length <= 60
  );
}

export function isDuplicateReservationCreateAsNewMessage(message: string) {
  const compact = normalizeUserMessageForOps(message)
    .toLowerCase()
    .replace(/[.!?,;:]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!compact) return false;

  const exact = new Set([
    "nuova",
    "è nuova",
    "e nuova",
    "nuova prenotazione",
    "è una nuova prenotazione",
    "e una nuova prenotazione",
    "registrala come nuova",
    "salvala come nuova",
  ]);

  if (exact.has(compact)) return true;

  return /\b(nuova|nuova prenotazione|registrala come nuova|salvala come nuova)\b/.test(
    compact,
  );
}

export function isDuplicateReservationCreateAbortMessage(message: string) {
  const compact = normalizeUserMessageForOps(message)
    .toLowerCase()
    .replace(/[.!?,;:]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!compact) return false;

  const exact = new Set([
    "doppione",
    "è un doppione",
    "e un doppione",
    "non registrarla",
    "non salvarla",
    "lascia stare è doppione",
    "è duplicata",
    "e duplicata",
  ]);

  if (exact.has(compact)) return true;

  return /\b(doppione|duplicat|non registrarla|non salvarla)\b/.test(compact);
}

export function isModificationIntent(parsed: ParsedIntent, userMessage: string) {
  const m = normalizeUserMessageForOps(userMessage).toLowerCase();
  const parsedType = String((parsed as any)?.type || "").trim().toLowerCase();
  const flowType = String((parsed as any)?.flowType || "").trim().toLowerCase();

  if (
    parsedType === "modify_reservation" ||
    parsedType === "update_reservation" ||
    flowType === "modify_reservation" ||
    flowType === "update_reservation"
  ) {
    return true;
  }

  return (
    m.includes("modific") ||
    m.includes("sposta") ||
    m.includes("cambia") ||
    m.includes("diventano") ||
    m.includes("diventa") ||
    m.includes("aggiungi") ||
    m.includes("togli")
  );
}

export function isCancellationIntent(parsed: ParsedIntent, userMessage: string) {
  const m = normalizeUserMessageForOps(userMessage).toLowerCase();
  const parsedType = String((parsed as any)?.type || "").trim().toLowerCase();
  const flowType = String((parsed as any)?.flowType || "").trim().toLowerCase();

  if (
    parsedType === "cancel_reservation" ||
    flowType === "cancel_reservation"
  ) {
    return true;
  }

  return (
    m.includes("annulla") ||
    m.includes("cancella") ||
    m.includes("disdici") ||
    m.includes("togli la prenotazione") ||
    m.includes("elimina la prenotazione")
  );
}

export function parseOrdinalSelectionFromText(message: string): number | null {
  const compact = normalizeUserMessageForOps(message)
    .toLowerCase()
    .replace(/[.!?,;:]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!compact) return null;

  const rules: Array<{ re: RegExp; index: number }> = [
    { re: /^(?:la |il )?(?:prima|primo|1)$/i, index: 0 },
    { re: /^(?:la |il )?(?:la )?1$/i, index: 0 },
    { re: /^(?:la |il )?(?:seconda|secondo|2)$/i, index: 1 },
    { re: /^(?:la |il )?(?:la )?2$/i, index: 1 },
    { re: /^(?:la |il )?(?:terza|terzo|3)$/i, index: 2 },
    { re: /^(?:la |il )?(?:la )?3$/i, index: 2 },
    { re: /^(?:la |il )?(?:quarta|quarto|4)$/i, index: 3 },
    { re: /^(?:la |il )?(?:la )?4$/i, index: 3 },
    { re: /^(?:numero|n)\s*1$/i, index: 0 },
    { re: /^(?:numero|n)\s*2$/i, index: 1 },
    { re: /^(?:numero|n)\s*3$/i, index: 2 },
    { re: /^(?:numero|n)\s*4$/i, index: 3 },
  ];

  for (const rule of rules) {
    if (rule.re.test(compact)) return rule.index;
  }

  return null;
}

export function extractTimeHintFromText(message: string): string {
  const text = normalizeUserMessageForOps(message);

  const contextual =
    text.match(/\b(?:alle|ore|delle|all(?:e|'))\s*(\d{1,2}(?::\d{2})?|\d{1,2})\b/i) ||
    text.match(/\b(\d{1,2}:\d{2})\b/);

  if (!contextual?.[1]) return "";

  return normalizeDraftTimeValue(contextual[1]);
}

export function extractIdSuffixHintFromText(message: string): string {
  const text = normalizeUserMessageForOps(message).toLowerCase();

  const directHash = text.match(/#([0-9a-f-]{4,})/i)?.[1];
  if (directHash) return directHash.toLowerCase();

  const suffixMatch =
    text.match(/\b(?:finisce per|finale|id finale|ultime cifre|ultimo pezzo)\s+([0-9a-f]{4,})\b/i) ||
    text.match(/\b([0-9a-f]{4,})\s*$/i);

  return String(suffixMatch?.[1] || "").toLowerCase();
}

export function extractPaxHintFromText(message: string): number | null {
  const text = normalizeUserMessageForOps(message).toLowerCase();

  const match =
    text.match(/\b(\d{1,3})\s*(?:pax|persone|coperti|posti)\b/i) ||
    text.match(/\bda\s+(\d{1,3})\b/i);

  const value = Number(match?.[1] || "");
  return Number.isFinite(value) && value > 0 ? value : null;
}

export function pickUniqueReservationCandidate(
  candidates: ReservationRowLite[],
  predicate: (row: ReservationRowLite) => boolean,
): ReservationRowLite | null {
  const matches = candidates.filter(predicate);
  return matches.length === 1 ? matches[0] : null;
}

export function pickCandidateFromSelection(args: {
  message: string;
  candidates: ReservationRowLite[];
}): ReservationRowLite | null {
  const text = normalizeUserMessageForOps(args.message);
  const lower = text.toLowerCase();
  const candidates = args.candidates || [];

  if (!candidates.length) return null;

  const ordinal = parseOrdinalSelectionFromText(text);
  if (ordinal !== null && candidates[ordinal]) {
    return candidates[ordinal];
  }

  if (
    /\b(ultima|ultimo|l'ultima|l’ultima|quella sotto|in fondo)\b/.test(lower) &&
    candidates.length
  ) {
    return candidates[candidates.length - 1];
  }

  if (
    /\b(quella sopra|in alto|la sopra)\b/.test(lower) &&
    candidates.length
  ) {
    return candidates[0];
  }

  const explicitId =
    text.match(/#([0-9a-f-]{8,})/i)?.[1] ||
    text.match(/\b([0-9a-f]{8}-[0-9a-f-]{27,})\b/i)?.[1] ||
    "";

  if (explicitId) {
    const byId = pickUniqueReservationCandidate(
      candidates,
      (row) => String(row.id || "").toLowerCase() === explicitId.toLowerCase(),
    );
    if (byId) return byId;
  }

  const idSuffix = extractIdSuffixHintFromText(text);
  if (idSuffix) {
    const byIdSuffix = pickUniqueReservationCandidate(
      candidates,
      (row) => String(row.id || "").toLowerCase().endsWith(idSuffix),
    );
    if (byIdSuffix) return byIdSuffix;
  }

  const phoneMatch = text.match(/(?:\+?\d[\d\s()./-]{4,}\d)/);
  const phone = phoneMatch ? normalizeReservationPhoneInput(phoneMatch[0]) : "";
  if (phone) {
    const byPhone = pickUniqueReservationCandidate(candidates, (row) => {
      const rowPhone = normalizeReservationPhoneInput(row.phone);
      if (!rowPhone) return false;
      return rowPhone === phone || rowPhone.endsWith(phone) || phone.endsWith(rowPhone);
    });
    if (byPhone) return byPhone;
  }

  const timeHint = extractTimeHintFromText(text);
  if (timeHint) {
    const byTime = pickUniqueReservationCandidate(
      candidates,
      (row) => normalizeDraftTimeValue(row.time) === timeHint,
    );
    if (byTime) return byTime;
  }

  const paxHint = extractPaxHintFromText(text);
  if (paxHint !== null) {
    const byPax = pickUniqueReservationCandidate(
      candidates,
      (row) => getReservationRowPax(row) === paxHint,
    );
    if (byPax) return byPax;
  }

  const byArea = pickUniqueReservationCandidate(candidates, (row) => {
    const rowArea = normalizeLooseName(formatReservationAreaForUser(row.area));
    const messageArea = normalizeLooseName(formatReservationAreaForUser(text));
    return !!rowArea && !!messageArea && messageArea.includes(rowArea);
  });
  if (byArea) return byArea;

  const byName = pickUniqueReservationCandidate(candidates, (row) => {
    const name = normalizeLooseName(row.name);
    const normText = normalizeLooseName(text);
    return !!name && (normText.includes(name) || name.includes(normText));
  });
  if (byName) return byName;

  return null;
}