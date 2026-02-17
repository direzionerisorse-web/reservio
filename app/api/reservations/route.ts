import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function getCookieFromHeader(
  cookieHeader: string | null,
  name: string,
): string | null {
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

function isLikelyUuid(v: string) {
  return /^[0-9a-fA-F-]{32,36}$/.test(v);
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
          ok: false,
          error:
            "restaurant_id mancante (cookie active-restaurant-id/restaurant_id oppure query ?restaurant_id=)",
        },
        { status: 400 },
      );
    }

    if (!isLikelyUuid(restaurantId)) {
      return NextResponse.json(
        { ok: false, error: "restaurant_id non valido" },
        { status: 400 },
      );
    }

    const sb = supabaseAdmin();
    if (!sb) {
      return NextResponse.json(
        { ok: false, error: "supabaseAdmin non disponibile" },
        { status: 500 },
      );
    }

    if (process.env.NODE_ENV !== "production") {
      console.log("🔍 Fetching reservations...", { restaurantId });
    }

    const { data, error } = await sb
      .from("reservations")
      .select("*")
      .eq("restaurant_id", restaurantId)
      .order("date", { ascending: false });

    if (error) throw error;

    if (process.env.NODE_ENV !== "production") {
      console.log("📊 Data returned:", data?.length || 0, "records");
    }

    return NextResponse.json(
      { ok: true, restaurantId, data },
      {
        status: 200,
        headers: { "Cache-Control": "no-store, max-age=0" },
      },
    );
  } catch (err: any) {
    console.error("API Error:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to fetch reservations", details: String(err) },
      { status: 500 },
    );
  }
}
