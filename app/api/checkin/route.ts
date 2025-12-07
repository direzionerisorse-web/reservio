import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabaseClient";

export async function POST(req: Request) {
  try {
    const { qr } = await req.json();

    if (!qr || typeof qr !== "string") {
      return NextResponse.json(
        { success: false, message: "QR mancante o non valido" },
        { status: 400 }
      );
    }

    let payload: any = null;

    // 1️⃣ TENTATIVO: QR PREMIUM JSON
    try {
      payload = JSON.parse(qr);

      if (typeof payload !== "object" || !payload.reservation_id) {
        payload = null;
      }
    } catch {
      payload = null;
    }

    let reservationId: string | null = null;

    if (payload?.reservation_id) {
      // PREMIUM OK
      reservationId = payload.reservation_id;
    } else {
      // 2️⃣ FALLBACK LEGACY

      // match id più sicura, deve essere UUID v4 o simile
      const match = qr.match(
        /\b[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}\b/
      );

      reservationId = match ? match[0] : null;
    }

    if (!reservationId) {
      return NextResponse.json({
        success: false,
        message: "QR non valido: impossibile ricavare ID prenotazione"
      });
    }

    // 3️⃣ CARICA LA PRENOTAZIONE
    const { data: resv, error: fetchErr } = await supabase
      .from("reservations")
      .select(
        "id, name, phone, date, time, pax, area, table_number, status, check_in_at"
      )
      .eq("id", reservationId)
      .single();

    if (fetchErr || !resv) {
      return NextResponse.json({
        success: false,
        message: "Prenotazione non trovata"
      });
    }

    // 4️⃣ BLOCCHI LOGICI
    if (resv.status === "cancelled") {
      return NextResponse.json({
        success: false,
        message: "Prenotazione annullata"
      });
    }

    // Se il cliente lo scansiona da solo (smartphone) → NON deve fare check-in
    // Riconosciamo il caso perché il QR PREMIUM contiene SOLO reservation_id
    // e non dovrebbe essere scansionato da utenti nel front-end
    if (!req.headers.get("user-agent")?.includes("Reservio")) {
      return NextResponse.json({
        success: false,
        message: "Questo QR va mostrato all'ingresso del locale."
      });
    }

    if (resv.check_in_at) {
      return NextResponse.json({
        success: false,
        alreadyChecked: true,
        message: "Check-in già effettuato",
        reservation: resv
      });
    }

    // 5️⃣ CHECK-IN VALIDO
    const nowIso = new Date().toISOString();

    const { data: updated, error: updateErr } = await supabase
      .from("reservations")
      .update({
        check_in_at: nowIso,
        status: "completed"
      })
      .eq("id", reservationId)
      .select()
      .single();

    if (updateErr) {
      return NextResponse.json({
        success: false,
        message: "Errore durante il check-in"
      });
    }

    // 6️⃣ RISPOSTA FINALE
    return NextResponse.json({
      success: true,
      message: "Check-in registrato correttamente",
      reservation: updated
    });
  } catch (err: any) {
    console.error("CHECKIN API ERROR:", err);
    return NextResponse.json(
      { success: false, message: "Errore server", detail: err.message },
      { status: 500 }
    );
  }
}
