// app/api/public/areas/route.ts
import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export const dynamic = "force-dynamic";

type AreaRow = {
  id: string;
  name: string;
  max_tables?: number | null;
  public_visible?: boolean | null;
  usable_for_events?: boolean | null;
};
type PublicArea = {
  id: string;
  name: string;
  max_tables: number | null;
  max_capacity: number | null;
  public_visible: boolean;
  usable_for_events: boolean;
};

function safeInt(v: any, fallback = 0) {
  const n = Number(v);
  return Number.isFinite(n) ? Math.trunc(n) : fallback;
}

async function fetchAreasSafe(
  sb: any,
  restaurantId: string,
): Promise<AreaRow[]> {
  const q1 = await sb
    .from("restaurant_areas")
    .select("id,name,max_tables,public_visible,usable_for_events")
    .eq("restaurant_id", restaurantId)
    .order("name");

  if (!q1.error) return (q1.data || []) as AreaRow[];

  // 🔒 FAIL-CLOSED: in SaaS NON posso fare fallback “tutte le aree”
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
  // Se table_occupancy non esiste o colonne diverse, non voglio rompere la route pubblica.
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
    console.warn("⚠️ public/areas: capacity calc skipped (non bloccante):", e);
    return new Map<string, number>();
  }
}

export async function GET(req: Request) {
  try {
    const sb = supabaseAdmin();
    if (!sb)
      return NextResponse.json(
        { ok: false, error: "Missing SUPABASE env" },
        { status: 500 },
      );

    const { searchParams } = new URL(req.url);

    const slugRaw = (searchParams.get("slug") || "").trim();
    const slug = slugRaw ? slugRaw.toLowerCase() : "";

    const restaurantIdParam = (searchParams.get("restaurant_id") || "").trim();

    // ✅ accetto slug O restaurant_id
    if (!slug && !restaurantIdParam) {
      return NextResponse.json(
        { ok: false, error: "Missing slug or restaurant_id" },
        { status: 400 },
      );
    }

    // 1) risolvo ristorante (sempre controllando public_enabled)
    let r: any = null;

    if (slug) {
      const { data, error } = await sb
        .from("restaurants")
        .select("id, slug, public_enabled")
        .eq("slug", slug)
        .maybeSingle();

      if (error) throw error;
      r = data;
    } else {
      const { data, error } = await sb
        .from("restaurants")
        .select("id, slug, public_enabled")
        .eq("id", restaurantIdParam)
        .maybeSingle();

      if (error) throw error;
      r = data;
    }

    if (!r || !r.public_enabled) {
      return NextResponse.json(
        { ok: false, error: "Restaurant not found / not public" },
        { status: 404 },
      );
    }

    // 2) aree (tenant scoped)
    const areas = await fetchAreasSafe(sb, r.id);

    // 3) capacità per area (somma capienze tavoli)
    const capMap = await fetchAreaCapacitiesSafe(sb, r.id);

    const out: PublicArea[] = (areas || []).map((a) => {
      const id = String(a.id);
      const maxTablesDb = a.max_tables ?? null;
      const maxCapacity = capMap.has(id) ? safeInt(capMap.get(id), 0) : null;

      return {
        id,
        name: a.name,
        max_tables: maxTablesDb,
        max_capacity: maxCapacity,
        public_visible: a.public_visible === true,
        usable_for_events: a.usable_for_events === true,
      };
    });

    // NB: non filtriamo qui: ritorniamo anche le non visibili
    // così il client può mostrare solo quelle visibili ma anche calcolare/diagnosticare.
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
