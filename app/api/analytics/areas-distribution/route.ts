import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export async function GET() {
  try {
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );

    const { data: areas, error: areasError } = await supabase
      .from("restaurant_areas")
      .select("id, name");

    if (areasError) {
      return NextResponse.json({ error: areasError.message }, { status: 500 });
    }

    const { data: reservations, error: resError } = await supabase
      .from("reservations")
      .select("area, guests");

    if (resError) {
      return NextResponse.json({ error: resError.message }, { status: 500 });
    }

    const map: Record<string, number> = {};
    for (const a of areas ?? []) {
      map[a.name] = 0;
    }

    for (const r of reservations ?? []) {
      const name = r.area;
      const guests = Number(r.guests ?? 0);
      if (name && map[name] !== undefined) {
        map[name] += guests;
      }
    }

    const result = Object.entries(map).map(([name, total_guests]) => ({
      name,
      total_guests,
    }));

    return NextResponse.json({ data: result });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
