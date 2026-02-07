import { NextRequest, NextResponse } from "next/server";
import { supabase } from "@/lib/supabaseClient";
import {
  checkInTable,
  checkOutTable,
  updateTableStatus,
  isExtendedStay,
} from "@/lib/supabase-tables";

// POST /api/occupancy/checkin
export async function POST(req: NextRequest) {
  try {
    const { tableId, reservationId, customerName, guestsCount, areaId } =
      await req.json();

    // Validazione
    if (!tableId || !reservationId) {
      return NextResponse.json(
        { error: "Dati mancanti: tableId, reservationId" },
        { status: 400 }
      );
    }

    // Esegui check-in
    const { table, error } = await checkInTable(
      tableId,
      reservationId,
      guestsCount || 0
    );

    if (error) {
      return NextResponse.json(
        { error: "Errore durante check-in" },
        { status: 500 }
      );
    }

    // Aggiorna il status della prenotazione a 'checkedin'
    const { error: updateError } = await supabase
      .from("reservations")
      .update({
        status: "checkedin",
        check_in_at: new Date().toISOString(),
      })
      .eq("id", reservationId);

    if (updateError)
      console.error("Errore aggiornamento prenotazione:", updateError);

    // Usa customerName/areaId (se presenti) per messaggio + log utile
    const safeName =
      typeof customerName === "string" ? customerName.trim() : "";
    const who = safeName ? ` (${safeName})` : "";
    const where = areaId ? ` · Area: ${String(areaId)}` : "";

    console.log(
      "[occupancy/checkin]",
      JSON.stringify({
        tableId,
        tableNumber: (table as any)?.table_number ?? null,
        reservationId,
        guestsCount: guestsCount || 0,
        customerName: safeName || null,
        areaId: areaId ?? null,
      })
    );

    return NextResponse.json({
      success: true,
      table,
      message: `Check-in completato per tavolo ${table.table_number}${who}${where}`,
    });
  } catch (error) {
    console.error("Errore API check-in:", error);
    return NextResponse.json({ error: "Errore server" }, { status: 500 });
  }
}

// =====================================================

// PUT /api/occupancy/checkout
export async function PUT(req: NextRequest) {
  try {
    const { tableId, reservationId } = await req.json();

    if (!tableId) {
      return NextResponse.json({ error: "tableId mancante" }, { status: 400 });
    }

    // Esegui check-out
    const { table, error } = await checkOutTable(tableId);

    if (error) {
      return NextResponse.json(
        { error: "Errore durante check-out" },
        { status: 500 }
      );
    }

    // Aggiorna il status della prenotazione a 'completed'
    if (reservationId) {
      await supabase
        .from("reservations")
        .update({
          status: "completed",
          check_out_at: new Date().toISOString(),
        })
        .eq("id", reservationId);
    }

    return NextResponse.json({
      success: true,
      table,
      message: `Check-out completato per tavolo ${table.table_number}`,
    });
  } catch (error) {
    console.error("Errore API check-out:", error);
    return NextResponse.json({ error: "Errore server" }, { status: 500 });
  }
}

// =====================================================

// PATCH /api/occupancy/status
export async function PATCH(req: NextRequest) {
  try {
    const { tableId, status, checkInTime } = await req.json();

    if (!tableId || !status) {
      return NextResponse.json({ error: "Dati mancanti" }, { status: 400 });
    }

    // Verifica se è permanenza prolungata
    if (checkInTime && isExtendedStay(checkInTime)) {
      // Aggiorna a extended_stay
      const { table, error } = await updateTableStatus(
        tableId,
        "extended_stay"
      );
      if (error) throw error;
      return NextResponse.json({ success: true, table });
    }

    // Aggiorna status normale
    const { table, error } = await updateTableStatus(tableId, status as any);

    if (error) {
      return NextResponse.json(
        { error: "Errore aggiornamento status" },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      table,
      message: `Status tavolo aggiornato a ${status}`,
    });
  } catch (error) {
    console.error("Errore API status:", error);
    return NextResponse.json({ error: "Errore server" }, { status: 500 });
  }
}
