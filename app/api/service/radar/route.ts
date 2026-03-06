import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";

export async function GET() {
  try {
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
    );

    const today = new Date().toISOString().slice(0, 10);

    const { count: reservations } = await supabase
      .from("reservations")
      .select("*", { count: "exact", head: true })
      .eq("date", today);

    const { count: directorCards } = await supabase
      .from("ops_director_cards")
      .select("*", { count: "exact", head: true })
      .eq("status", "open");

    const reservationsCount = reservations ?? 0;
    const issues = directorCards ?? 0;

    const readiness =
      reservationsCount === 0
        ? 100
        : Math.max(20, Math.min(100, 100 - issues * 10));

    let status = "Pronto";

    if (readiness < 80) status = "Quasi pronto";
    if (readiness < 60) status = "Criticità";

    return NextResponse.json({
      ok: true,
      reservations: reservationsCount,
      issues,
      readiness,
      status,
    });
  } catch (_err) {
    return NextResponse.json({
      ok: false,
      readiness: 0,
      status: "Errore",
    });
  }
}