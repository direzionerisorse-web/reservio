import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

// puoi settare tu questo limite
const MAX_CAPACITY = 240;

function getSupabaseAnon() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!url || !key) return null;

  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function GET() {
  try {
    const supabase = getSupabaseAnon();

    // Build/CI safe: niente env pubbliche configurate nel runner
    if (!supabase) {
      return NextResponse.json(
        {
          ok: false,
          globalLoad: 0,
          error: "Supabase public env not configured",
        },
        { status: 503 },
      );
    }

    const today = new Date().toISOString().split("T")[0];

    const { data, error } = await supabase
      .from("reservations")
      .select("guests, status, date")
      .eq("date", today)
      .in("status", ["CONFIRMED", "SEATED", "CHECKIN"]);

    if (error || !data) {
      return NextResponse.json({ ok: false, globalLoad: 0 }, { status: 200 });
    }

    const totalGuests = data.reduce(
      (s, r) => s + (typeof r.guests === "number" ? r.guests : 0),
      0,
    );

    const globalLoad = Math.min(
      100,
      Math.round((totalGuests / MAX_CAPACITY) * 100),
    );

    return NextResponse.json({ ok: true, globalLoad });
  } catch (e) {
    console.error("global-status error:", e);
    return NextResponse.json({ ok: false, globalLoad: 0 }, { status: 200 });
  }
}
