import { NextResponse } from "next/server";

import {
  getCurrentMobileAdminContext,
  isMobileAdminAccessError,
} from "@/lib/mobile/mobile-admin-context.server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

type TableRow = {
  id: string;
  restaurant_id: string | null;
  table_number: number | null;
  table_label: string | null;
  status: string | null;
  current_reservation_id: string | null;
  fully_seated: boolean | null;
  fully_seated_at: string | null;
};

function safeText(value: unknown, max = 240) {
  return String(value ?? "").trim().slice(0, max);
}

function isUuid(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value,
  );
}

function normalizeTableStatus(value: unknown) {
  const status = safeText(value, 40).toLowerCase();
  if (["occupied", "busy", "seated"].includes(status)) return "occupied";
  if (["reserved", "arriving"].includes(status)) return "reserved";
  if (["blocked", "unavailable", "out_of_service"].includes(status)) {
    return "blocked";
  }
  if (["offline", "hidden"].includes(status)) return "offline";
  return "free";
}

function statusLabel(status: string) {
  if (status === "occupied") return "Occupato";
  if (status === "reserved") return "Prenotato";
  if (status === "blocked") return "Da controllare";
  if (status === "offline") return "Non attivo";
  return "Libero";
}

function canUpdateFullySeatedFromMobile(role: string) {
  return ["owner", "admin", "manager", "staff"].includes(role);
}

function normalizeResult(row: TableRow) {
  const status = normalizeTableStatus(row.status);

  return {
    id: row.id,
    tableNumber: row.table_number ?? null,
    tableLabel: safeText(row.table_label, 80),
    status,
    statusLabel: statusLabel(status),
    fullySeated: Boolean(row.fully_seated),
    fullySeatedAt: safeText(row.fully_seated_at, 80),
  };
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const mobileContext = await getCurrentMobileAdminContext();

    if (!canUpdateFullySeatedFromMobile(mobileContext.role)) {
      return NextResponse.json(
        { ok: false, error: "Non hai i permessi per aggiornare il tavolo." },
        { status: 403 },
      );
    }

    const { id } = await context.params;
    if (!isUuid(id)) {
      return NextResponse.json(
        { ok: false, error: "Tavolo non valido." },
        { status: 400 },
      );
    }

    const body = (await request.json().catch(() => null)) as {
      fullySeated?: unknown;
    } | null;
    if (typeof body?.fullySeated !== "boolean") {
      return NextResponse.json(
        { ok: false, error: "Azione tavolo non valida." },
        { status: 400 },
      );
    }

    const admin = supabaseAdmin();
    if (!admin) {
      return NextResponse.json(
        { ok: false, error: "Sala non disponibile." },
        { status: 500 },
      );
    }

    const { data: existing, error: existingError } = await admin
      .from("table_occupancy")
      .select(
        "id,restaurant_id,table_number,table_label,status,current_reservation_id,fully_seated,fully_seated_at",
      )
      .eq("id", id)
      .eq("restaurant_id", mobileContext.restaurantId)
      .maybeSingle();

    if (existingError) {
      console.error("[MOBILE_TABLE_FULLY_SEATED_FETCH]", existingError);
      return NextResponse.json(
        { ok: false, error: "Tavolo non disponibile." },
        { status: 500 },
      );
    }

    if (!existing) {
      return NextResponse.json(
        { ok: false, error: "Tavolo non trovato." },
        { status: 404 },
      );
    }

    const table = existing as TableRow;
    if (!table.restaurant_id) {
      return NextResponse.json(
        { ok: false, error: "Tavolo non verificabile." },
        { status: 403 },
      );
    }

    const status = normalizeTableStatus(table.status);
    const hasReservation = Boolean(safeText(table.current_reservation_id, 120));

    if (
      body.fullySeated &&
      !hasReservation &&
      !["occupied", "reserved"].includes(status)
    ) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Il tavolo risulta libero o non attivo: controllalo prima dalla sala.",
        },
        { status: 409 },
      );
    }

    const nowIso = new Date().toISOString();
    const { data: updated, error: updateError } = await admin
      .from("table_occupancy")
      .update({
        fully_seated: body.fullySeated,
        fully_seated_at: body.fullySeated ? nowIso : null,
        updated_at: nowIso,
      })
      .eq("id", id)
      .eq("restaurant_id", mobileContext.restaurantId)
      .select(
        "id,restaurant_id,table_number,table_label,status,current_reservation_id,fully_seated,fully_seated_at",
      )
      .single();

    if (updateError || !updated) {
      console.error("[MOBILE_TABLE_FULLY_SEATED_UPDATE]", updateError);
      return NextResponse.json(
        { ok: false, error: "Tavolo non aggiornato." },
        { status: 500 },
      );
    }

    await admin.from("table_events").insert({
      table_id: id,
      restaurant_id: mobileContext.restaurantId,
      event_type: body.fullySeated ? "fully_seated_on" : "fully_seated_off",
      source: "mobile",
      event_time: nowIso,
    });

    return NextResponse.json(
      {
        ok: true,
        item: normalizeResult(updated as TableRow),
      },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (error) {
    console.error("[MOBILE_TABLE_FULLY_SEATED]", error);
    return NextResponse.json(
      {
        ok: false,
        error:
          error instanceof Error ? error.message : "Tavolo non aggiornato.",
      },
      { status: isMobileAdminAccessError(error) ? error.status : 500 },
    );
  }
}
