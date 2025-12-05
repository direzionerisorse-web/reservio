import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabaseClient";

// GET /api/analytics/areas-status
export async function GET() {
  try {
    // 1) Prende tutte le aree create dal ristoratore
    const { data: areas, error: areasErr } = await supabase
      .from("restaurant_areas")
      .select("id, name, max_tables");

    if (areasErr || !areas) {
      console.error("Errore aree:", areasErr);
      return NextResponse.json({ areas: [] }, { status: 200 });
    }

    // 2) Prende la situazione reale dei tavoli
    const { data: tables, error: tablesErr } = await supabase
      .from("table_occupancy")
      .select("area_id, status");

    if (tablesErr || !tables) {
      console.error("Errore tavoli:", tablesErr);
      return NextResponse.json({ areas: [] }, { status: 200 });
    }

    // 3) Costruisce l’output area → % occupazione
    const result = areas.map((a) => {
      const tavoliArea = tables.filter((t) => t.area_id === a.id);
      const occupati = tavoliArea.filter((t) => t.status !== "free").length;

      const percentage =
        a.max_tables > 0 ? Math.round((occupati / a.max_tables) * 100) : 0;

      return {
        id: a.id,
        name: a.name,
        maxTables: a.max_tables,
        occupied: occupati,
        percentage
      };
    });

    return NextResponse.json({ areas: result }, { status: 200 });

  } catch (e) {
    console.error("Errore API areas-status:", e);
    return NextResponse.json({ areas: [] }, { status: 200 });
  }
}
