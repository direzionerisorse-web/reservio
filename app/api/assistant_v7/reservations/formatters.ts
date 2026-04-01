// app/api/assistant_v7/reservations/formatters.ts

import type { ReservationDraft } from "../1_core";
import {
  ReservationRowLite,
  ReservationUpdatePatch,
  formatReservationAreaForUser,
  formatReservationPhoneForUser,
  getReservationRowPax,
  normalizeDraftDateValue,
  normalizeDraftString,
  normalizeDraftTimeValue,
  normalizeReservationAreaInput,
  normalizeReservationPhoneInput,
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
  return formatReservationAreaForUser(area) || "-";
}

function formatPhoneForUser(phone: string | null | undefined): string {
  return formatReservationPhoneForUser(phone) || "-";
}

function formatIdSuffix(id: string | null | undefined, len = 6): string {
  const s = String(id || "").trim();
  if (!s) return "-";
  return s.slice(-len);
}

function formatReservationSummaryLine(draft: {
  name?: string | null;
  date?: string | null;
  time?: string | null;
  pax?: number | null;
}) {
  const name = String(draft.name || "Cliente").trim() || "Cliente";
  const pax =
    typeof draft.pax === "number" && draft.pax > 0 ? draft.pax : 1;

  return `• ${name} · ${pax} pax · ${formatDateForUser(
    draft.date,
  )} · ${formatTimeForUser(draft.time)}`;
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
    `• ${normalizeDraftString(r.name) || "Cliente"}`,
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

  lines.push("✅ Prenotazione registrata nel sistema.");
  lines.push("");
  lines.push("Riepilogo:");
  lines.push(
    formatReservationSummaryLine({
      name: args.draft.name,
      date: args.draft.date,
      time: args.draft.time,
      pax: totalPax,
    }),
  );

  if (args.draft.area) {
    lines.push(`• Area: ${formatAreaForUser(args.draft.area)}`);
  }

  if (args.draft.phone) {
    lines.push(`• Telefono: ${formatPhoneForUser(args.draft.phone)}`);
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
    "Modifica proposta:",
    "",
    ...args.lines,
    "",
    "Confermi che posso procedere?",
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
    "Confermi che posso procedere con l’annullo?",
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
        `${index + 1}) ${normalizeDraftString(r.name) || "Cliente"}`,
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

  const originalName = normalizeDraftString(original.name);
  const patchName = normalizeDraftString(patch.name);

  const originalPhone = normalizeReservationPhoneInput(original.phone);
  const patchPhone = normalizeReservationPhoneInput(patch.phone);

  const originalDate = normalizeDraftDateValue(original.date);
  const patchDate = normalizeDraftDateValue(patch.date);

  const originalTime = normalizeDraftTimeValue(original.time);
  const patchTime = normalizeDraftTimeValue(patch.time);

  const originalArea = normalizeReservationAreaInput(original.area);
  const patchArea = normalizeReservationAreaInput(patch.area);

  const originalNotes = normalizeDraftString(original.notes);
  const patchNotes = normalizeDraftString(patch.notes);

  if (patchName && patchName !== originalName) {
    lines.push(`• Nome: ${originalName || "-"} → ${patchName}`);
  }

  if (patchPhone && patchPhone !== originalPhone) {
    lines.push(
      `• Telefono: ${formatPhoneForUser(original.phone)} → ${formatPhoneForUser(
        patch.phone,
      )}`,
    );
  }

  if (patchDate && patchDate !== originalDate) {
    lines.push(
      `• Data: ${formatDateForUser(original.date)} → ${formatDateForUser(
        patch.date,
      )}`,
    );
  }

  if (patchTime && patchTime !== originalTime) {
    lines.push(
      `• Ora: ${formatTimeForUser(original.time)} → ${formatTimeForUser(
        patch.time,
      )}`,
    );
  }

  if (patchArea && patchArea !== originalArea) {
    lines.push(
      `• Area: ${formatAreaForUser(original.area)} → ${formatAreaForUser(
        patch.area,
      )}`,
    );
  }

  if (patchNotes && patchNotes !== originalNotes) {
    lines.push("• Note: aggiornate");
  }

  if (
    typeof patch.pax === "number" &&
    patch.pax > 0 &&
    patch.pax !== getReservationRowPax(original)
  ) {
    lines.push(`• Pax: ${getReservationRowPax(original)} → ${patch.pax}`);
  }

  return lines;
}