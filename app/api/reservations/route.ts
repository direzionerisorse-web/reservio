import { supabase } from "@/lib/supabaseClient";
import { NextRequest, NextResponse } from "next/server";

function getCookieFromHeader(cookieHeader: string | null, name: string): string | null {
  if (!cookieHeader) return null;

  const parts = cookieHeader.split(";").map((s) => s.trim());
  for (const p of parts) {
    const eq = p.indexOf("=");
    if (eq <= 0) continue;
    const k = p.slice(0, eq).trim();
    const v = p.slice(eq + 1).trim();
    if (k === name) return decodeURIComponent(v);
  }
  return null;
}

function getRestaurantId(request: NextRequest): string | null {
  // 1) Cookies (coerente con app/admin/layout.tsx)
  const cookieHeader = request.headers.get("cookie");
  const ridFromCookie =
    getCookieFromHeader(cookieHeader, "active-restaurant-id") ||
    getCookieFromHeader(cookieHeader, "restaurant_id");

  if (ridFromCookie && ridFromCookie.trim()) return ridFromCookie.trim();

  // 2) Query fallback (utile per debug/manual calls)
  const { searchParams } = new URL(request.url);
  const q = searchParams.get("restaurant_id")?.trim();
  if (q) return q;

  return null;
}

export async function GET(request: NextRequest) {
  try {
    const restaurantId = getRestaurantId(request);

    if (!restaurantId) {
      return NextResponse.json(
        {
          error:
            "restaurant_id mancante (cookie active-restaurant-id/restaurant_id oppure query ?restaurant_id=)",
        },
        { status: 400 }
      );
    }

    console.log("🔍 Fetching reservations...", { restaurantId });

    const { data, error } = await supabase
      .from("reservations")
      .select("*")
      .eq("restaurant_id", restaurantId)
      .order("date", { ascending: false });

    console.log("📊 Data returned:", data?.length || 0, "records");
    if (error) console.log("❌ Error:", error);

    if (error) throw error;

    return NextResponse.json({ ok: true, restaurantId, data });
  } catch (err) {
    console.error("API Error:", err);
    return NextResponse.json(
      { error: "Failed to fetch reservations", details: String(err) },
      { status: 500 }
    );
  }
}
