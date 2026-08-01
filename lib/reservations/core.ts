export const RESERVATION_TIME_ZONE = "Europe/Rome";

export type ReservationStatus =
  | "pending"
  | "confirmed"
  | "arriving"
  | "completed"
  | "cancelled"
  | "waiting_list"
  | "no_show"
  | "unknown";

export type ReservationLike = {
  status?: unknown;
  pax?: unknown;
  pax_calcolati?: unknown;
  guests_adults?: unknown;
  guests_children?: unknown;
  adults?: unknown;
  children?: unknown;
};

export type OperationalTotals = {
  reservations: number;
  pax: number;
  pending: number;
  confirmed: number;
  arriving: number;
};

function normalizedText(value: unknown) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
}

export function normalizeReservationStatus(value: unknown): ReservationStatus {
  const status = normalizedText(value);

  if (["confirmed", "confermato", "confermata"].includes(status)) {
    return "confirmed";
  }
  if (["pending", "in_attesa", "attesa", "richiesta"].includes(status)) {
    return "pending";
  }
  if (
    [
      "arriving",
      "arrivato",
      "arrivata",
      "seated",
      "checkin",
      "check_in",
      "checked_in",
      "in_progress",
    ].includes(status)
  ) {
    return "arriving";
  }
  if (["completed", "completato", "completata", "closed", "chiuso"].includes(status)) {
    return "completed";
  }
  if (["cancelled", "canceled", "cancellato", "cancellata", "annullato", "annullata"].includes(status)) {
    return "cancelled";
  }
  if (["waiting_list", "lista_attesa"].includes(status)) {
    return "waiting_list";
  }
  if (["no_show", "noshow"].includes(status)) return "no_show";
  return "unknown";
}

export function isOperationalReservation(value: unknown) {
  const status = normalizeReservationStatus(value);
  return status === "pending" || status === "confirmed" || status === "arriving";
}

export function isDailyAnalyticsReservation(value: unknown) {
  const status = normalizeReservationStatus(value);
  return isOperationalReservation(status) || status === "completed";
}

function nonNegativeNumber(value: unknown) {
  const parsed = typeof value === "number" ? value : Number(String(value ?? "").replace(",", "."));
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
}

export function reservationPax(row: ReservationLike) {
  const explicit = nonNegativeNumber(row.pax_calcolati) || nonNegativeNumber(row.pax);
  if (explicit > 0) return Math.round(explicit);

  const adults = nonNegativeNumber(row.guests_adults) || nonNegativeNumber(row.adults);
  const children = nonNegativeNumber(row.guests_children) || nonNegativeNumber(row.children);
  return Math.round(adults + children);
}

export function dateInTimeZone(
  date = new Date(),
  timeZone = RESERVATION_TIME_ZONE,
) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const byType = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${byType.year}-${byType.month}-${byType.day}`;
}

export function normalizeReservationDate(value: unknown): string | null {
  const text = String(value ?? "").trim();
  const iso = text.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T\s].*)?$/);
  const italian = text.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/);
  const candidate = iso
    ? `${iso[1]}-${iso[2]}-${iso[3]}`
    : italian
      ? `${italian[3]}-${italian[2].padStart(2, "0")}-${italian[1].padStart(2, "0")}`
      : null;

  if (!candidate) return null;
  const [year, month, day] = candidate.split("-").map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  if (
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() + 1 !== month ||
    parsed.getUTCDate() !== day
  ) {
    return null;
  }
  return candidate;
}

export function operationalTotals(rows: ReservationLike[]) {
  return rows.reduce<OperationalTotals>(
    (totals, row) => {
      const status = normalizeReservationStatus(row.status);
      if (!isOperationalReservation(status)) return totals;
      totals.reservations += 1;
      totals.pax += reservationPax(row);
      if (status === "pending") totals.pending += 1;
      if (status === "confirmed") totals.confirmed += 1;
      if (status === "arriving") totals.arriving += 1;
      return totals;
    },
    { reservations: 0, pax: 0, pending: 0, confirmed: 0, arriving: 0 },
  );
}
