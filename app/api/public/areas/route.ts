// app/api/public/areas/route.ts
import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export const dynamic = "force-dynamic";

type AreaRow = {
  id: string;
  name: string;
  max_tables?: number | null;
  public_visible?: boolean | null;
  event_visible?: boolean | null;
};

type PublicArea = {
  id: string;
  name: string;
  max_tables: number | null;
  max_capacity: number | null;
  public_visible: boolean;
  event_visible: boolean;
};

function safeInt(v: any, fallback = 0) {
  const n = Number(v);
  return Number.isFinite(n) ? Math.trunc(n) : fallback;
}

function isTrueFlag(value: unknown) {
  return value === true || value === "true" || value === 1 || value === "1";
}

async function fetchAreasSafe(
  sb: any,
  restaurantId: string,
): Promise<AreaRow[]> {
  const q1 = await sb
    .from("restaurant_areas")
    .select("id,name,max_tables,public_visible,event_visible")
    .eq("restaurant_id", restaurantId)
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

async function fetchAreaCapacitiesSafe(
  sb: any,
  restaurantId: string,
): Promise<Map<string, number>> {
  try {
    const { data, error } = await sb
      .from("table_occupancy")
      .select("area_id,capacity")
      .eq("restaurant_id", restaurantId);

    if (error) throw error;

    const map = new Map<string, number>();

    for (const row of data || []) {
      const areaId = String((row as any).area_id || "");
      if (!areaId) continue;

      const cap = safeInt((row as any).capacity, 0);
      map.set(areaId, (map.get(areaId) || 0) + cap);
    }

    return map;
  } catch (e) {
    console.warn("public/areas: capacity calc skipped:", e);
    return new Map<string, number>();
  }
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

    const areas = await fetchAreasSafe(sb, restaurant.id);
    const capMap = await fetchAreaCapacitiesSafe(sb, restaurant.id);

    const out: PublicArea[] = (areas || []).map((area) => {
      const id = String(area.id);
      const maxTablesDb = area.max_tables ?? null;
      const maxCapacity = capMap.has(id) ? safeInt(capMap.get(id), 0) : null;

      return {
        id,
        name: area.name,
        max_tables: maxTablesDb,
        max_capacity: maxCapacity,
        public_visible: isTrueFlag(area.public_visible),
        event_visible: isTrueFlag(area.event_visible),
      };
    });

    return NextResponse.json(
      { ok: true, areas: out },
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