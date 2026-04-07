import type { ParsedIntent } from "./2_nlp_and_parsing";

export type ReservationHardOverrideKind =
  | "create_reservation"
  | "modify_reservation"
  | "cancel_reservation";

export type ReservationHardOverrideDecision = {
  shouldOverride: boolean;
  kind: ReservationHardOverrideKind | null;
  reason: string;
};

function normalizeReservationOverrideText(input: unknown): string {
  return String(input || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

export function hasExplicitReservationCreateIntent(message: string): boolean {
  const text = normalizeReservationOverrideText(message);
  if (!text) return false;

  return [
    /\bvoglio fare una prenotazione\b/,
    /\bfammi una prenotazione\b/,
    /\bdevo inserire una prenotazione\b/,
    /\bapri una prenotazione\b/,
    /\bvoglio inserire una prenotazione\b/,
    /\bmi serve una prenotazione\b/,
    /\bcrea una prenotazione\b/,
    /\bprenotami\b/,
  ].some((pattern) => pattern.test(text));
}

export function detectReservationHardOverride(args: {
  userMessage: string;
  parsed?: ParsedIntent | null;
}): ReservationHardOverrideDecision {
  const text = normalizeReservationOverrideText(args.userMessage);
  const parsedType = String(args.parsed?.type || "").trim().toLowerCase();

  if (parsedType === "create_reservation") {
    return {
      shouldOverride: true,
      kind: "create_reservation",
      reason: "parsed_create_reservation",
    };
  }

  if (!text) {
    return {
      shouldOverride: false,
      kind: null,
      reason: "empty_message",
    };
  }

  if (
    [
      /\bvoglio modificare una prenotazione\b/,
      /\bmodifica quella prenotazione\b/,
      /\bdevo modificare una prenotazione\b/,
      /\bsposta quella prenotazione\b/,
    ].some((pattern) => pattern.test(text))
  ) {
    return {
      shouldOverride: true,
      kind: "modify_reservation",
      reason: "explicit_modify_reservation_intent",
    };
  }

  if (
    [
      /\bannulla quella prenotazione\b/,
      /\bcancella quella prenotazione\b/,
      /\bvoglio annullare una prenotazione\b/,
      /\bdevo annullare una prenotazione\b/,
    ].some((pattern) => pattern.test(text))
  ) {
    return {
      shouldOverride: true,
      kind: "cancel_reservation",
      reason: "explicit_cancel_reservation_intent",
    };
  }

  if (hasExplicitReservationCreateIntent(text)) {
    return {
      shouldOverride: true,
      kind: "create_reservation",
      reason: "explicit_create_reservation_intent",
    };
  }

  return {
    shouldOverride: false,
    kind: null,
    reason: "no_explicit_reservation_hard_override",
  };
}
