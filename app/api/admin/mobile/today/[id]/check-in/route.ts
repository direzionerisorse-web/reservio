import { NextResponse } from "next/server";

import {
  getCurrentMobileAdminContext,
  isMobileAdminAccessError,
} from "@/lib/mobile/mobile-admin-context.server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

type ReservationRow = {
  id: string;
  restaurant_id: string | null;
  name: string | null;
  date: string | null;
  time: string | null;
  pax: number | null;
  status: string | null;
  checked_in_at: string | null;
  table_number: number | null;
};

function safeText(value: unknown, max = 240) {
  return String(value ?? "").trim().slice(0, max);
}

function isUuid(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value,
  );
}

function getRomeDateIso(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Rome",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const year = parts.find((part) => part.type === "year")?.value || "";
  const month = parts.find((part) => part.type === "month")?.value || "";
  const day = parts.find((part) => part.type === "day")?.value || "";

  return `${year}-${month}-${day}`;
}

function normalizeStatus(value: unknown) {
  const status = safeText(value, 40).toLowerCase();
  if (status === "pending") return "pending";
  if (status === "completed") return "completed";
  if (status === "cancelled" || status === "canceled") return "cancelled";
  if (status === "waiting_list") return "waiting_list";
  return "confirmed";
}

function getStatusLabel(status: string, checkedIn: boolean) {
  if (checkedIn) return "Arrivata";
  if (status === "pending") return "Da confermare";
  if (status === "completed") return "Completata";
  if (status === "cancelled") return "Annullata";
  if (status === "waiting_list") return "Lista attesa";
  return "Confermata";
}

function canCheckInFromMobile(role: string) {
  return ["owner", "admin", "manager"].includes(role);
}

function normalizeCheckInResult(row: ReservationRow) {
  const status = normalizeStatus(row.status);
  const checkedIn = Boolean(row.checked_in_at);

  return {
    id: row.id,
    name: safeText(row.name, 120) || "Nome non indicato",
    date: safeText(row.date, 20),
    time: safeText(row.time, 16).slice(0, 5),
    pax: Number(row.pax) > 0 ? Number(row.pax) : 1,
    tableNumber: row.table_number ?? null,
    status,
    statusLabel: getStatusLabel(status, checkedIn),
    checkedIn,
    checkedInAt: safeText(row.checked_in_at, 80),
  };
}

export async function PATCH(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const mobileContext = await getCurrentMobileAdminContext();

    if (!canCheckInFromMobile(mobileContext.role)) {
      return NextResponse.json(
        { ok: false, error: "Non hai i permessi per segnare l'arrivo." },
        { status: 403 },
      );
    }

    const { id } = await context.params;
    if (!isUuid(id)) {
      return NextResponse.json(
        { ok: false, error: "Prenotazione non valida." },
        { status: 400 },
      );
    }

    const admin = supabaseAdmin();
    if (!admin) {
      return NextResponse.json(
        { ok: false, error: "Dati operativi non disponibili." },
        { status: 500 },
      );
    }

    const { data: existing, error: existingError } = await admin
      .from("reservations")
      .select(
        "id,restaurant_id,name,date,time,pax,status,checked_in_at,table_number",
      )
      .eq("id", id)
      .eq("restaurant_id", mobileContext.restaurantId)
      .maybeSingle();

    if (existingError) {
      console.error("[MOBILE_TODAY_CHECK_IN_FETCH]", existingError);
      return NextResponse.json(
        { ok: false, error: "Prenotazione non disponibile." },
        { status: 500 },
      );
    }

    if (!existing) {
      return NextResponse.json(
        { ok: false, error: "Prenotazione non trovata." },
        { status: 404 },
      );
    }

    const reservation = existing as ReservationRow;
    if (!reservation.restaurant_id) {
      return NextResponse.json(
        { ok: false, error: "Prenotazione non verificabile." },
        { status: 403 },
      );
    }

    if (safeText(reservation.date, 20) !== getRomeDateIso()) {
      return NextResponse.json(
        { ok: false, error: "Puoi segnare arrivate solo le prenotazioni di oggi." },
        { status: 409 },
      );
    }

    const status = normalizeStatus(reservation.status);
    if (["cancelled", "completed", "waiting_list"].includes(status)) {
      return NextResponse.json(
        { ok: false, error: "Questa prenotazione non puo essere segnata arrivata." },
        { status: 409 },
      );
    }

    if (reservation.checked_in_at) {
      return NextResponse.json(
        {
          ok: true,
          alreadyChecked: true,
          item: normalizeCheckInResult(reservation),
        },
        { headers: { "cache-control": "no-store" } },
      );
    }

    const nowIso = new Date().toISOString();
    const { data: updated, error: updateError } = await admin
      .from("reservations")
      .update({ checked_in_at: nowIso })
      .eq("id", id)
      .eq("restaurant_id", mobileContext.restaurantId)
      .select(
        "id,restaurant_id,name,date,time,pax,status,checked_in_at,table_number",
      )
      .single();

    if (updateError || !updated) {
      console.error("[MOBILE_TODAY_CHECK_IN_UPDATE]", updateError);
      return NextResponse.json(
        { ok: false, error: "Arrivo non registrato." },
        { status: 500 },
      );
    }

    return NextResponse.json(
      {
        ok: true,
        alreadyChecked: false,
        item: normalizeCheckInResult(updated as ReservationRow),
      },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (error) {
    console.error("[MOBILE_TODAY_CHECK_IN]", error);
    return NextResponse.json(
      {
        ok: false,
        error:
          error instanceof Error
            ? error.message
            : "Arrivo non registrato.",
      },
      { status: isMobileAdminAccessError(error) ? error.status : 500 },
    );
  }
}
