import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabaseClient";

export async function GET() {
  const today = new Date().toISOString().split("T")[0];

  const { data: reservations } = await supabase
    .from("reservations")
    .select("*")
    .eq("date", today);

  const { data: tables } = await supabase
    .from("table_occupancy")
    .select("*");

  const arrivati = reservations?.filter(r => r.status === "arrived").length || 0;
  const totali = reservations?.length || 0;
  const inArrivo = reservations?.filter(r => r.status === "pending")?.length || 0;

  const waiting = reservations?.filter(r => r.status === "waiting")?.length || 0;

  const tavoliOccupati = tables?.filter(t => t.status === "occupied").length || 0;
  const tavoliLiberi = tables?.filter(t => t.status === "free").length || 0;

  return NextResponse.json({
    arrivati,
    totali,
    inArrivo,
    waiting,
    tavoliOccupati,
    tavoliLiberi,
    permanenzaMedia: 58, // TODO: ricavare da logs
  });
}
