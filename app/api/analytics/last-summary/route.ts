import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";

export async function GET() {
  try {
    const supabase = supabaseAdmin();

    // CI/build-safe: niente segreti → non deve rompere la build
    if (!supabase) {
      return NextResponse.json(
        { ok: false, date: null, error: "Supabase admin not configured" },
        { status: 503 },
      );
    }

    const { data, error } = await supabase
      .from("analytics_daily_summary")
      .select("date")
      .order("date", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) {
      return NextResponse.json(
        { ok: false, date: null, error: error.message },
        { status: 500 },
      );
    }

    return NextResponse.json({ ok: true, date: data?.date ?? null });
  } catch (e) {
    console.error("last-summary error:", e);
    return NextResponse.json(
      { ok: false, date: null, error: "Internal error" },
      { status: 500 },
    );
  }
}
