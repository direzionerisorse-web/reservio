// app/api/assistant_v7/reservations/formatters.ts

import type { ReservationDraft } from "../1_core";
import {
  ReservationRowLite,
  ReservationUpdatePatch,
  getReservationRowPax,
  normPhone,
  normalizeDraftDateValue,
  normalizeDraftTimeValue,
  normalizeDraftString,
} from "./shared";

function formatDateForUser(date: string | null | undefined): string {
  const iso = normalizeDraftDateValue(date);
  if (!iso) return "-";

  const [yyyy, mm, dd] = iso.split("-");
  if (!yyyy || !mm || !dd) return iso;
  return `${dd}/${mm}/${yyyy}`;
}

function formatTimeForUser(time: string | null | undefined): string {
  return normalizeDraftTimeValue(time) || "-";
}

function formatAreaForUser(area: string | null | undefined): string {
  const s = normalizeDraftString(area);
  if (!s) return "-";
  return s;
}

function formatPhoneForUser(phone: string | null | undefined): string {
  const digits = normPhone(phone);
  return digits || "-";
}

function formatIdSuffix(id: string | null | undefined, len = 6): string {
  const s = String(id || "").trim();
  if (!s) return "-";
  return s.slice(-len);
}

export function sanitizeFinalReservationAnswer(baseAnswer?: string | null) {
  const text = String(baseAnswer || "").trim();
  if (!text) return "";

  const lowered = text.toLowerCase();

  const hasReservationDraftWording =
    lowered.includes("bozza prenotazione") ||
    lowered.includes("non la registro ancora") ||
    lowered.includes("per completare la prenotazione mi mancano") ||
    lowered.includes("quello che ho capito finora") ||
    lowered.includes("dimmi solo il dato da completare o correggere");

  if (hasReservationDraftWording) return "";

  return text;
}

export function formatReservationLiteForUser(r: ReservationRowLite) {
  const pax = getReservationRowPax(r);

  return [
    `• ${r.name || "Cliente"}`,
    `• ${pax} pax`,
    `• ${formatDateForUser(r.date)} · ${formatTimeForUser(r.time)}`,
    r.phone ? `• Telefono: ${formatPhoneForUser(r.phone)}` : null,
    r.area ? `• Area: ${formatAreaForUser(r.area)}` : null,
    `• ID prenotazione: #${r.id}`,
  ]
    .filter(Boolean)
    .join("\n");
}

export function buildReservationCreatedAnswer(args: {
  baseAnswer?: string | null;
  reservationId: string;
  draft: ReservationDraft;
}) {
  const base = sanitizeFinalReservationAnswer(args.baseAnswer);
  const totalPax =
    args.draft.pax ??
    ((args.draft.adults ?? 0) + (args.draft.children ?? 0) || 1);

  const lines: string[] = [];

  if (base) lines.push(base);

  lines.push(`✅ Prenotazione registrata davvero nel sistema.`);
  lines.push(
    `• ${args.draft.name || "Cliente"} · ${totalPax} pax · ${normalizeDraftDateValue(args.draft.date) || "-"} · ${normalizeDraftTimeValue(args.draft.time) || "-"}`,
  );

  if (args.draft.area) {
    lines.push(`• Area: ${args.draft.area}`);
  }

  if (args.draft.phone) {
    lines.push(`• Telefono: ${normPhone(args.draft.phone)}`);
  }

  lines.push(`• ID prenotazione: #${args.reservationId}`);

  return lines.join("\n");
}

export function buildReservationUpdateConfirmationText(args: {
  reservation: ReservationRowLite;
  lines: string[];
}) {
  return [
    "Ho trovato questa prenotazione:",
    "",
    formatReservationLiteForUser(args.reservation),
    "",
    "Sto per aggiornarla così:",
    "",
    ...args.lines,
    "",
    "Confermi che è la prenotazione giusta?",
  ].join("\n");
}

export function buildReservationCancelConfirmationText(args: {
  reservation: ReservationRowLite;
}) {
  return [
    "Sto per annullare questa prenotazione:",
    "",
    formatReservationLiteForUser(args.reservation),
    "",
    "Confermi l’annullo?",
  ].join("\n");
}

export function buildReservationCandidateChoiceText(
  candidates: ReservationRowLite[],
  limit: number = 5,
) {
  return candidates
    .slice(0, limit)
    .map((r, index) => {
      const pax = getReservationRowPax(r);
      return [
        `${index + 1}) ${r.name || "Cliente"}`,
        `   ${formatDateForUser(r.date)} · ${formatTimeForUser(r.time)} · ${pax} pax`,
        r.phone ? `   Telefono: ${formatPhoneForUser(r.phone)}` : null,
        r.area ? `   Area: ${formatAreaForUser(r.area)}` : null,
        `   ID finale: ${formatIdSuffix(r.id)}`,
      ]
        .filter(Boolean)
        .join("\n");
    })
    .join("\n\n");
}

export function buildReservationPatchLines(args: {
  original: ReservationRowLite;
  patch: ReservationUpdatePatch;
}): string[] {
  const { original, patch } = args;
  const lines: string[] = [];

  if (patch.name && patch.name !== normalizeDraftString(original.name)) {
    lines.push(`• Nome: da ${original.name || "-"} a ${patch.name}`);
  }

  if (patch.phone && patch.phone !== normPhone(original.phone)) {
    lines.push(`• Telefono: da ${normPhone(original.phone) || "-"} a ${patch.phone}`);
  }

  if (patch.date && patch.date !== normalizeDraftDateValue(original.date)) {
    lines.push(`• Data: da ${original.date || "-"} a ${patch.date}`);
  }

  if (patch.time && patch.time !== normalizeDraftTimeValue(original.time)) {
    lines.push(`• Ora: da ${original.time || "-"} a ${patch.time}`);
  }

  if (patch.area && patch.area !== normalizeDraftString(original.area)) {
    lines.push(`• Area: da ${original.area || "-"} a ${patch.area}`);
  }

  if (patch.notes && patch.notes !== normalizeDraftString(original.notes)) {
    lines.push(`• Note: aggiornate`);
  }

  if (
    typeof patch.pax === "number" &&
    patch.pax > 0 &&
    patch.pax !== getReservationRowPax(original)
  ) {
    lines.push(`• Pax: da ${getReservationRowPax(original)} a ${patch.pax}`);
  }

  return lines;
}