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
  getLocalISODate,
  getReservationRowPax,
  normPhone,
  normalizeDraftDateValue,
  normalizeDraftTimeValue,
  normalizeLooseName,
  normalizeReservationPatch,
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

function validateReservationDraft(
  draft: ReservationDraft,
): { missing: string[]; totalPax: number } {
  const missing: string[] = [];

  const normalizedDate = normalizeDraftDateValue(draft.date);
  const normalizedTime = normalizeDraftTimeValue(draft.time);
  const normalizedPhone = normPhone(draft.phone);

  const totalPax =
    draft.pax ?? ((draft.adults ?? 0) + (draft.children ?? 0) || 1);

  if (!normalizedDate) missing.push("data");
  if (!normalizedTime) missing.push("ora");
  if (!totalPax || totalPax <= 0) missing.push("pax");
  if (!String(draft.name || "").trim()) missing.push("nome");
  if (!normalizedPhone) missing.push("telefono");

  return { missing, totalPax };
}

export async function findPotentialDuplicateReservations(args: {
  restaurantId: string;
  draft: ReservationDraft;
}): Promise<ReservationRowLite[]> {
  const { restaurantId, draft } = args;
  if (!restaurantId) return [];

  const sb = getDbClientOrThrow();

  const date = normalizeDraftDateValue(draft.date);
  const time = normalizeDraftTimeValue(draft.time);
  const phone = normPhone(draft.phone);
  const name = normalizeLooseName(draft.name);
  const pax =
    draft.pax ?? ((draft.adults ?? 0) + (draft.children ?? 0) || 1);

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

      const rowPhone = normPhone(r.phone);
      const rowName = normalizeLooseName(r.name);
      const rowPax = getReservationRowPax(r);

      const strongPhoneMatch = !!phone && !!rowPhone && phone === rowPhone;
      const strongNameMatch = !!name && !!rowName && name === rowName;
      const paxMatch = rowPax === pax;

      if (strongPhoneMatch && paxMatch) return true;
      if (strongPhoneMatch && strongNameMatch) return true;
      if (strongNameMatch && paxMatch) return true;

      return false;
    });
}

export async function findReservationToModify(
  args: FindReservationArgs,
): Promise<ReservationRowLite[]> {
  const { restaurantId, draft, userMessage } = args;
  if (!restaurantId) return [];

  const sb = getDbClientOrThrow();

  const hints: ReservationLookupHints = extractReservationLookupHintsFromText(
    userMessage || "",
  );

  const date =
    normalizeDraftDateValue(draft.date) ||
    normalizeDraftDateValue(hints.date) ||
    getLocalISODate();

  const name =
    normalizeLooseName(draft.name) || normalizeLooseName(hints.name);

  const phone = normPhone(draft.phone) || normPhone(hints.phone);
  const requestedTime = timeToMinutes(draft.time);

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

      const rowPhone = normPhone(r.phone);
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
    const aPhone = normPhone(a.phone);
    const bPhone = normPhone(b.phone);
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
  const { draft, restaurantId, autoSendWhatsApp } = args;

  const normalizedDraft: ReservationDraft = {
    ...draft,
    name: String(draft.name || "").trim(),
    phone: normPhone(draft.phone),
    date: normalizeDraftDateValue(draft.date),
    time: normalizeDraftTimeValue(draft.time),
    area: String(draft.area || "").trim(),
    notes: String(draft.notes || "").trim(),
  };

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
      phone: normPhone(normalizedDraft.phone),
      date: normalizedDraft.date || "",
      time: normalizedDraft.time || "",
      pax: totalPax,
      adults: normalizedDraft.adults ?? null,
      children: normalizedDraft.children ?? null,
      guests_adults: (normalizedDraft as any).guests_adults ?? null,
      guests_children: (normalizedDraft as any).guests_children ?? null,
      area: normalizedDraft.area || "",
      notes: normalizedDraft.notes || "",
      special_requests: (normalizedDraft as any).special_requests || "",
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
      .select("id, restaurant_id, date, time, status")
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

      customerPhone: postInsertResult?.customerPhone ?? normPhone(normalizedDraft.phone),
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