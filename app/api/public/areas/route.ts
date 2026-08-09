// app/api/public/areas/route.ts
import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export const dynamic = "force-dynamic";

type AreaRow = {
  id: string;
  name: string;
};

type PublicArea = {
  id: string;
  name: string;
};

async function fetchAreasSafe(
  sb: any,
  restaurantId: string,
  visibility: "public_visible" | "event_visible",
): Promise<AreaRow[]> {
  const q1 = await sb
    .from("restaurant_areas")
    .select("id,name")
    .eq("restaurant_id", restaurantId)
    .eq(visibility, true)
    .order("name");

  if (!q1.error) return (q1.data || []) as AreaRow[];

  if (
    q1.error.code === "42703" ||
    String(q1.error.message || "").includes("restaurant_id")
  ) {
    throw new Error(
      "Schema non SaaS-safe: manca restaurant_id su restaurant_areas. Aggiungi la colonna e migra i dati.",
    );
  }

  throw q1.error;
}

export async function GET(req: Request) {
  try {
    const sb = supabaseAdmin();

    if (!sb) {
      return NextResponse.json(
        { ok: false, error: "Missing SUPABASE env" },
        { status: 500 },
      );
    }

    const { searchParams } = new URL(req.url);

    const slugRaw = (searchParams.get("slug") || "").trim();
    const slug = slugRaw ? slugRaw.toLowerCase() : "";
    const restaurantIdParam = (searchParams.get("restaurant_id") || "").trim();

    if (!slug && !restaurantIdParam) {
      return NextResponse.json(
        { ok: false, error: "Missing slug or restaurant_id" },
        { status: 400 },
      );
    }

    let restaurant: any = null;

    if (slug) {
      const { data, error } = await sb
        .from("restaurants")
        .select("id, slug, public_enabled")
        .eq("slug", slug)
        .maybeSingle();

      if (error) throw error;
      restaurant = data;
    } else {
      const { data, error } = await sb
        .from("restaurants")
        .select("id, slug, public_enabled")
        .eq("id", restaurantIdParam)
        .maybeSingle();

      if (error) throw error;
      restaurant = data;
    }

    if (!restaurant || !restaurant.public_enabled) {
      return NextResponse.json(
        { ok: false, error: "Restaurant not found / not public" },
        { status: 404 },
      );
    }

    const [areas, eventAreas] = await Promise.all([
      fetchAreasSafe(sb, restaurant.id, "public_visible"),
      fetchAreasSafe(sb, restaurant.id, "event_visible"),
    ]);
    const out: PublicArea[] = (areas || []).map((area) => ({
      id: String(area.id),
      name: area.name,
    }));
    const eventOut: PublicArea[] = (eventAreas || []).map((area) => ({
      id: String(area.id),
      name: area.name,
    }));

    return NextResponse.json(
      { ok: true, areas: out, eventAreas: eventOut },
      {
        status: 200,
        headers: {
          "cache-control": "no-store",
        },
      },
    );
  } catch (err: any) {
    console.error(err);

    return NextResponse.json(
      { ok: false, error: err?.message || "Server error" },
      { status: 500 },
    );
  }
}
