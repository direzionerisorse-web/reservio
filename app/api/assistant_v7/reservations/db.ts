// app/api/assistant_v7/reservations/db.ts

import { v4 as uuidv4 } from "uuid";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { runReservationPostInsert } from "@/lib/reservations/post-insert.server";

import type { ReservationDraft } from "../1_core";
import {
  ReservationLookupHints,
  ReservationRowLite,
  ReservationUpdatePatch,
  extractReservationLookupHintsFromText,
  formatReservationPhoneForUser,
  getLocalISODate,
  getReservationRowPax,
  normalizeDraftDateValue,
  normalizeDraftString,
  normalizeDraftTimeValue,
  normalizeLooseName,
  normalizeReservationAreaInput,
  normalizeReservationPatch,
  normalizeReservationPhoneInput,
  timeToMinutes,
} from "./shared";

type CreateReservationResult = {
  ok: boolean;
  id?: string;
  error?: string;
  missing?: string[];

  qrUrl?: string | null;
  qrImageUrl?: string | null;
  qrReady?: boolean;

  customerPhone?: string | null;
  whatsappText?: string | null;
  whatsappUrl?: string | null;
  manualCustomerConfirmationReady?: boolean;

  notificationMethod?: string | null;
  notificationRequested?: boolean;
  notificationSent?: boolean;
  notificationStage?: "not_requested" | "requested" | "sent" | "failed";
  reservationStatus?: string;
  whatsappMessageId?: string | null;
};

type FindReservationArgs = {
  restaurantId: string;
  draft: ReservationDraft;
  userMessage?: string;
};

function getDbClientOrThrow(): any {
  const sb = supabaseAdmin();
  if (!sb) throw new Error("Missing SUPABASE env (supabaseAdmin unavailable)");
  return sb;
}

function toLiteRow(row: any): ReservationRowLite {
  return {
    id: String(row?.id ?? ""),
    restaurant_id: String(row?.restaurant_id ?? ""),
    name: row?.name ?? null,
    phone: row?.phone ?? null,
    date: row?.date ?? null,
    time: row?.time ?? null,
    pax: typeof row?.pax === "number" ? row.pax : row?.pax ?? null,
    adults: typeof row?.adults === "number" ? row.adults : row?.adults ?? null,
    children:
      typeof row?.children === "number" ? row.children : row?.children ?? null,
    area: row?.area ?? null,
    status: row?.status ?? null,
    notes: row?.notes ?? null,
    created_at: row?.created_at ?? null,
  };
}

function isActiveReservationStatus(status: unknown) {
  const s = String(status ?? "").trim().toLowerCase();
  return s !== "cancelled" && s !== "canceled" && s !== "no_show";
}

function getDraftTotalPax(draft: ReservationDraft): number {
  const pax =
    typeof draft.pax === "number" && draft.pax > 0
      ? draft.pax
      : (draft.adults ?? 0) + (draft.children ?? 0);

  return pax > 0 ? pax : 1;
}

function sanitizeReservationDraftForDb(
  draft: ReservationDraft,
): ReservationDraft {
  return {
    ...draft,
    name: normalizeDraftString(draft.name),
    phone: normalizeReservationPhoneInput(draft.phone),
    date: normalizeDraftDateValue(draft.date),
    time: normalizeDraftTimeValue(draft.time),
    area: normalizeReservationAreaInput(draft.area),
    notes: normalizeDraftString(draft.notes),
  };
}

function sanitizeLookupHints(
  hints: ReservationLookupHints,
): ReservationLookupHints {
  return {
    name: normalizeDraftString(hints.name) || undefined,
    phone: normalizeReservationPhoneInput(hints.phone) || undefined,
    date: normalizeDraftDateValue(hints.date) || undefined,
  };
}

function validateReservationDraft(
  draft: ReservationDraft,
): { missing: string[]; totalPax: number } {
  const normalized = sanitizeReservationDraftForDb(draft);
  const missing: string[] = [];

  const totalPax = getDraftTotalPax(normalized);

  if (!normalized.date) missing.push("data");
  if (!normalized.time) missing.push("ora");
  if (!totalPax || totalPax <= 0) missing.push("pax");
  if (!String(normalized.name || "").trim()) missing.push("nome");
  if (!normalized.phone) missing.push("telefono");

  return { missing, totalPax };
}

function isStrongDuplicateMatch(args: {
  inputPhone: string;
  inputName: string;
  inputPax: number;
  row: ReservationRowLite;
}): boolean {
  const { inputPhone, inputName, inputPax, row } = args;

  const rowPhone = normalizeReservationPhoneInput(row.phone);
  const rowName = normalizeLooseName(row.name);
  const rowPax = getReservationRowPax(row);

  const strongPhoneMatch = !!inputPhone && !!rowPhone && inputPhone === rowPhone;
  const strongNameMatch = !!inputName && !!rowName && inputName === rowName;
  const paxMatch = rowPax === inputPax;

  if (strongPhoneMatch && paxMatch) return true;
  if (strongPhoneMatch && strongNameMatch) return true;
  if (strongNameMatch && paxMatch) return true;

  return false;
}

export async function findPotentialDuplicateReservations(args: {
  restaurantId: string;
  draft: ReservationDraft;
}): Promise<ReservationRowLite[]> {
  const { restaurantId } = args;
  if (!restaurantId) return [];

  const sb = getDbClientOrThrow();
  const normalizedDraft = sanitizeReservationDraftForDb(args.draft);

  const date = normalizedDraft.date || "";
  const time = normalizedDraft.time || "";
  const phone = normalizeReservationPhoneInput(normalizedDraft.phone);
  const name = normalizeLooseName(normalizedDraft.name);
  const pax = getDraftTotalPax(normalizedDraft);

  if (!date || !time) return [];

  const { data, error } = await sb
    .from("reservations")
    .select(
      "id, restaurant_id, name, phone, date, time, pax, adults, children, area, status, notes, created_at",
    )
    .eq("restaurant_id", restaurantId)
    .eq("date", date)
    .eq("time", time);

  if (error) {
    console.warn("findPotentialDuplicateReservations error:", error.message);
    return [];
  }

  return ((data || []) as any[])
    .map(toLiteRow)
    .filter((r) => {
      if (!isActiveReservationStatus(r.status)) return false;

      return isStrongDuplicateMatch({
        inputPhone: phone,
        inputName: name,
        inputPax: pax,
        row: r,
      });
    });
}

export async function findReservationToModify(
  args: FindReservationArgs,
): Promise<ReservationRowLite[]> {
  const { restaurantId, userMessage } = args;
  if (!restaurantId) return [];

  const sb = getDbClientOrThrow();

  const normalizedDraft = sanitizeReservationDraftForDb(args.draft);
  const hints: ReservationLookupHints = sanitizeLookupHints(
    extractReservationLookupHintsFromText(userMessage || ""),
  );

  const date =
    normalizeDraftDateValue(normalizedDraft.date) ||
    normalizeDraftDateValue(hints.date) ||
    getLocalISODate();

  const name =
    normalizeLooseName(normalizedDraft.name) || normalizeLooseName(hints.name);

  const phone =
    normalizeReservationPhoneInput(normalizedDraft.phone) ||
    normalizeReservationPhoneInput(hints.phone);

  const requestedTime = timeToMinutes(normalizedDraft.time);

  const { data, error } = await sb
    .from("reservations")
    .select(
      "id, restaurant_id, name, phone, date, time, pax, adults, children, area, status, notes, created_at",
    )
    .eq("restaurant_id", restaurantId)
    .eq("date", date);

  if (error) {
    console.warn("findReservationToModify error:", error.message);
    return [];
  }

  const rows = ((data || []) as any[])
    .map(toLiteRow)
    .filter((r) => {
      if (!isActiveReservationStatus(r.status)) return false;

      const rowPhone = normalizeReservationPhoneInput(r.phone);
      const rowName = normalizeLooseName(r.name);

      const exactPhoneMatch = !!phone && !!rowPhone && phone === rowPhone;
      const exactNameMatch = !!name && !!rowName && rowName === name;

      const looseNameMatch =
        !!name &&
        !!rowName &&
        (rowName.includes(name) ||
          name.includes(rowName) ||
          rowName.startsWith(name) ||
          name.startsWith(rowName));

      return exactPhoneMatch || exactNameMatch || looseNameMatch;
    });

  rows.sort((a, b) => {
    const aPhone = normalizeReservationPhoneInput(a.phone);
    const bPhone = normalizeReservationPhoneInput(b.phone);
    const aName = normalizeLooseName(a.name);
    const bName = normalizeLooseName(b.name);

    const aExactPhone = !!phone && !!aPhone && aPhone === phone ? 1 : 0;
    const bExactPhone = !!phone && !!bPhone && bPhone === phone ? 1 : 0;
    if (aExactPhone !== bExactPhone) return bExactPhone - aExactPhone;

    const aExactName = !!name && !!aName && aName === name ? 1 : 0;
    const bExactName = !!name && !!bName && bName === name ? 1 : 0;
    if (aExactName !== bExactName) return bExactName - aExactName;

    if (requestedTime !== null) {
      const aTime = timeToMinutes(a.time);
      const bTime = timeToMinutes(b.time);
      const aDelta = aTime === null ? 9999 : Math.abs(aTime - requestedTime);
      const bDelta = bTime === null ? 9999 : Math.abs(bTime - requestedTime);
      if (aDelta !== bDelta) return aDelta - bDelta;
    }

    const at = new Date(a.created_at || 0).getTime();
    const bt = new Date(b.created_at || 0).getTime();
    return bt - at;
  });

  return rows;
}

export async function getReservationById(args: {
  restaurantId: string;
  reservationId: string;
}): Promise<ReservationRowLite | null> {
  const { restaurantId, reservationId } = args;
  if (!restaurantId || !reservationId) return null;

  const sb = getDbClientOrThrow();

  const { data, error } = await sb
    .from("reservations")
    .select(
      "id, restaurant_id, name, phone, date, time, pax, adults, children, area, status, notes, created_at",
    )
    .eq("id", reservationId)
    .eq("restaurant_id", restaurantId)
    .maybeSingle();

  if (error) {
    console.warn("getReservationById error:", error.message);
    return null;
  }

  return data ? toLiteRow(data) : null;
}

export async function updateReservationWithPatch(args: {
  restaurantId: string;
  reservationId: string;
  patch: ReservationUpdatePatch;
}): Promise<{ ok: boolean; error?: string }> {
  const normalizedPatch = normalizeReservationPatch(args.patch);

  if (!Object.keys(normalizedPatch).length) {
    return { ok: false, error: "Nessun dato utile da aggiornare." };
  }

  const sb = getDbClientOrThrow();

  const { error } = await sb
    .from("reservations")
    .update(normalizedPatch)
    .eq("id", args.reservationId)
    .eq("restaurant_id", args.restaurantId);

  if (error) {
    return { ok: false, error: error.message };
  }

  return { ok: true };
}

export async function cancelReservationById(args: {
  restaurantId: string;
  reservationId: string;
}): Promise<{ ok: boolean; error?: string }> {
  const sb = getDbClientOrThrow();

  const { error } = await sb
    .from("reservations")
    .update({ status: "cancelled" })
    .eq("id", args.reservationId)
    .eq("restaurant_id", args.restaurantId);

  if (error) {
    return { ok: false, error: error.message };
  }

  return { ok: true };
}

export async function createReservationFromDraft(args: {
  draft: ReservationDraft;
  restaurantId?: string | null;
  autoSendWhatsApp?: boolean;
}): Promise<CreateReservationResult> {
  const { restaurantId, autoSendWhatsApp } = args;

  const normalizedDraft = sanitizeReservationDraftForDb(args.draft);
  const { missing, totalPax } = validateReservationDraft(normalizedDraft);

  if (missing.length > 0) {
    return { ok: false, missing };
  }

  if (!restaurantId) {
    return {
      ok: false,
      error:
        "restaurantId mancante: in modalità SaaS è obbligatorio per creare prenotazioni",
    };
  }

  try {
    const sb = getDbClientOrThrow();
    const reservationId = uuidv4();

    const insertPayload: any = {
      id: reservationId,
      restaurant_id: restaurantId,
      name: normalizedDraft.name || "",
      phone: normalizeReservationPhoneInput(normalizedDraft.phone),
      date: normalizedDraft.date || "",
      time: normalizedDraft.time || "",
      pax: totalPax,
      adults: normalizedDraft.adults ?? null,
      children: normalizedDraft.children ?? null,
      guests_adults: (normalizedDraft as any).guests_adults ?? null,
      guests_children: (normalizedDraft as any).guests_children ?? null,
      area: normalizeReservationAreaInput(normalizedDraft.area) || "",
      notes: normalizedDraft.notes || "",
      special_requests: normalizeDraftString(
        (normalizedDraft as any).special_requests,
      ),
      table_number: (normalizedDraft as any).table_number ?? null,
      status: (normalizedDraft as any).status || "confirmed",
      source: normalizedDraft.source || "chat",
      meta: normalizedDraft.meta || {},
    };

    const { data, error } = await sb
      .from("reservations")
      .insert([insertPayload])
      .select("id, restaurant_id, date, time, name, phone, area, status")
      .single();

    if (error) {
      console.error("createReservationFromDraft error:", error);
      return { ok: false, error: error.message };
    }

    if (!data?.id || String(data.restaurant_id || "") !== String(restaurantId)) {
      return {
        ok: false,
        error: "Prenotazione creata ma verifica finale non coerente sul tenant.",
      };
    }

    const { data: verifyRow, error: verifyError } = await sb
      .from("reservations")
      .select("id, restaurant_id, date, time, status, phone, area")
      .eq("id", reservationId)
      .eq("restaurant_id", restaurantId)
      .maybeSingle();

    if (verifyError) {
      console.error("createReservationFromDraft verify error:", verifyError);
      return {
        ok: false,
        error: `Insert eseguito ma verifica finale fallita: ${verifyError.message}`,
      };
    }

    if (!verifyRow?.id) {
      return {
        ok: false,
        error:
          "Insert eseguito ma la prenotazione non risulta leggibile subito dopo nel tenant corretto.",
      };
    }

    let postInsertResult:
      | Awaited<ReturnType<typeof runReservationPostInsert>>
      | null = null;

    try {
      postInsertResult = await runReservationPostInsert({
        sb,
        reservationId,
        restaurantId,
        sendWhatsApp: Boolean(autoSendWhatsApp),
      });
    } catch (err) {
      console.warn("createReservationFromDraft post-insert warning:", err);
    }

    return {
      ok: true,
      id: String(verifyRow.id),

      qrUrl: postInsertResult?.qrUrl ?? null,
      qrImageUrl: postInsertResult?.qrImageUrl ?? null,
      qrReady: postInsertResult?.qrReady ?? false,

      customerPhone:
        postInsertResult?.customerPhone ??
        normalizeReservationPhoneInput(verifyRow.phone) ??
        formatReservationPhoneForUser(normalizedDraft.phone),

      whatsappText: postInsertResult?.whatsappText ?? null,
      whatsappUrl: postInsertResult?.whatsappUrl ?? null,
      manualCustomerConfirmationReady:
        postInsertResult?.manualCustomerConfirmationReady ?? false,

      notificationMethod: postInsertResult?.notificationMethod ?? null,
      notificationRequested: postInsertResult?.notificationRequested ?? false,
      notificationSent: postInsertResult?.notificationSent ?? false,
      notificationStage: postInsertResult?.notificationStage ?? "not_requested",
      reservationStatus:
        postInsertResult?.reservationStatus ?? String(verifyRow.status || "confirmed"),
      whatsappMessageId: postInsertResult?.whatsappMessageId ?? null,
    };
  } catch (err: any) {
    console.error("createReservationFromDraft exception:", err);
    return { ok: false, error: String(err?.message || err) };
  }
}