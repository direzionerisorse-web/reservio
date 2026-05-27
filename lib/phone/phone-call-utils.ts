import type {
  PhoneCallExtractedData,
  PhoneCallIntent,
  PhoneCallRecordingStatus,
  PhoneCallReviewStatus,
} from "@/types/phone-call";

export function safePhoneText(value: unknown, max = 500): string {
  return String(value ?? "")
    .split(String.fromCharCode(0))
    .join("")
    .trim()
    .slice(0, Math.max(0, max));
}

export function normalizePhoneNumber(raw: unknown): string | null {
  let cleaned = safePhoneText(raw, 80).replace(/[^\d+]/g, "");

  if (!cleaned) return null;
  if (cleaned.startsWith("00")) cleaned = `+${cleaned.slice(2)}`;
  if (/^\d{10}$/.test(cleaned)) cleaned = `+39${cleaned}`;
  if (/^\d{11,12}$/.test(cleaned) && cleaned.startsWith("39")) {
    cleaned = `+${cleaned}`;
  }

  const digitsOnly = cleaned.replace(/\D/g, "");
  if (digitsOnly.length < 9 || digitsOnly.length > 16) return null;

  return cleaned;
}

export function sanitizePhoneSearchQuery(raw: unknown): string {
  return safePhoneText(raw, 50).replace(/[^a-zA-Z0-9\s.\-@+àèéìòù]/g, "");
}

export function isUuid(value: unknown): value is string {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    safePhoneText(value, 80),
  );
}

export function normalizeTenantPhoneRecordingPath(
  restaurantId: string,
  rawPath: unknown,
): string | null {
  const path = safePhoneText(rawPath, 700)
    .replace(/\\/g, "/")
    .replace(/^\/+/, "");

  if (!path) return null;
  if (!isUuid(restaurantId)) return null;
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(path)) return null;
  if (path.split("/").some((part) => part === "..")) return null;

  const requiredPrefix = `${restaurantId}/`;
  return path.startsWith(requiredPrefix) ? path : null;
}

export function phoneIntentLabel(intent: PhoneCallIntent): string {
  const labels: Record<PhoneCallIntent, string> = {
    unknown: "Da controllare",
    reservation_create: "Nuova prenotazione",
    reservation_update: "Modifica prenotazione",
    reservation_cancel: "Disdetta",
    event_quote: "Evento o festa",
    customer_info: "Informazioni",
    complaint: "Reclamo",
    missed_call: "Chiamata persa",
    other: "Altro",
  };

  return labels[intent] ?? "Da controllare";
}

export function phoneReviewStatusLabel(status: PhoneCallReviewStatus): string {
  const labels: Record<PhoneCallReviewStatus, string> = {
    to_review: "Da controllare",
    linked: "Collegata",
    resolved: "Risolta",
    ignored: "Ignorata",
  };

  return labels[status] ?? "Da controllare";
}

export function phoneRecordingStatusLabel(
  status: PhoneCallRecordingStatus,
): string {
  const labels: Record<PhoneCallRecordingStatus, string> = {
    pending: "In attesa",
    recording: "In registrazione",
    completed: "Registrata",
    failed: "Errore",
    deleted: "Cancellata",
  };

  return labels[status] ?? "In attesa";
}

export function buildPhoneLinkageProposal(params: {
  normalizedNumber: string | null;
  customerId?: string | null;
  openReservations?: Array<{ id: string; date: string; time: string; pax: number }>;
  detectedIntent: PhoneCallIntent;
  extractedData: PhoneCallExtractedData;
}) {
  const reasons: string[] = [];
  let proposedReservationId: string | null = null;
  let proposedEventInquiry = false;

  if (params.normalizedNumber && params.customerId) {
    reasons.push("numero gia associato a un cliente");
  }

  if (
    params.openReservations?.length &&
    (params.detectedIntent === "reservation_update" ||
      params.detectedIntent === "reservation_cancel")
  ) {
    proposedReservationId = params.openReservations[0]?.id ?? null;
    reasons.push("prenotazione futura compatibile trovata");
  }

  if (
    params.detectedIntent === "event_quote" ||
    params.extractedData.event_request === true
  ) {
    proposedEventInquiry = true;
    reasons.push("richiesta evento o festa rilevata");
  }

  return {
    proposedCustomerId: params.customerId ?? null,
    proposedReservationId,
    proposedEventInquiry,
    reason: reasons.length ? reasons.join(", ") : "nessun collegamento proposto",
  };
}
