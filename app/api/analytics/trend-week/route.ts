import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

/**
 * API TrendWeek
 * Restituisce:
 *  - labels = ["Lun", "Mar", ..., "Dom"]
 *  - values = [10, 14, 20, 7, ...]
 * Basato sulle prenotazioni degli ultimi 7 giorni.
 */

export async function GET() {
  try {
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    );

    // 7 giorni fa
    const fromDate = new Date();
    fromDate.setDate(fromDate.getDate() - 6);

    // converto in ISO (solo data)
    const isoDate = fromDate.toISOString().split("T")[0];

    // Query prenotazioni degli ultimi 7 giorni
    const { data, error } = await supabase
      .from("reservations")
      .select("date")
      .gte("date", isoDate)
      .order("date", { ascending: true });

    if (error) throw error;

    // Inizializzo array 7 giorni
    const labels = ["Lun", "Mar", "Mer", "Gio", "Ven", "Sab", "Dom"];
    const values = Array(7).fill(0);

    // Riempio valori
    for (const row of data ?? []) {
      const d = new Date(row.date);
      const day = d.getDay(); // 0=Dom, 1=Lun, 2=Mar...

      const index = day === 0 ? 6 : day - 1;
      values[index] += 1;
    }

    return NextResponse.json({
      labels,
      values,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message ?? "Errore TrendWeek" },
      { status: 500 },
    );
  }
}
