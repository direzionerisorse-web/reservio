import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabaseClient";

export async function POST(req: Request) {
  try {
    const body = await req.json();

    const {
      tableId,
      tableNumber,
      source = "cockpit", // cockpit | pos | auto
      checkoutAt,
    } = body;

    if (!tableId && !tableNumber) {
      return NextResponse.json(
        { ok: false, error: "tableId o tableNumber richiesto" },
        { status: 400 }
      );
    }

    const checkoutTime = checkoutAt
      ? new Date(checkoutAt).toISOString()
      : new Date().toISOString();

    // --- recupero tavolo ---
    const tableQuery = supabase
      .from("table_occupancy")
      .select("id, current_reservation_id");

    const { data: table, error: tableErr } = tableId
      ? await tableQuery.eq("id", tableId).single()
      : await tableQuery.eq("table_number", tableNumber).single();

    if (tableErr || !table) {
      return NextResponse.json(
        { ok: false, error: "Tavolo non trovato" },
        { status: 404 }
      );
    }

    // --- aggiorna prenotazione collegata (se presente) ---
    if (table.current_reservation_id) {
      await supabase
        .from("reservations")
        .update({
          check_out_at: checkoutTime,
          status: "completed",
        })
        .eq("id", table.current_reservation_id);
    }

    // --- reset tavolo ---
    const { error: updateErr } = await supabase
      .from("table_occupancy")
      .update({
        status: "available",
        guests_count: 0,
        current_reservation_id: null,
        actual_check_out: checkoutTime,
        fully_seated: false,
        fully_seated_at: null,
      })
      .eq("id", table.id);

    if (updateErr) {
      return NextResponse.json(
        { ok: false, error: updateErr.message },
        { status: 500 }
      );
    }

    // --- audit log (fondamentale per POS) ---
    await supabase.from("table_events").insert({
      table_id: table.id,
      event_type: "checkout",
      source,
      event_time: checkoutTime,
    });

    return NextResponse.json({ ok: true });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Errore server" },
      { status: 500 }
    );
  }
}
