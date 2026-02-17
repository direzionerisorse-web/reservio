import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

function getTenantId(req: Request) {
  const t = req.headers.get("x-tenant-id")?.trim();
  return t || null;
}

function makeAdminSupabase() {
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_SERVICE_ROLE ||
    "";

  if (!url || !key) throw new Error("missing supabase env");

  return createClient(url, key, {
    auth: { persistSession: false },
    global: { headers: { "X-Client-Info": "wepax-analytics-history" } },
  });
}

export async function GET(req: Request) {
  try {
    const tenantId = getTenantId(req);
    if (!tenantId) {
      return NextResponse.json(
        { error: "Tenant non selezionato." },
        { status: 400 },
      );
    }

    const supabase = makeAdminSupabase();

    const { searchParams } = new URL(req.url);
    const from = searchParams.get("from");
    const to = searchParams.get("to");

    let query = supabase
      .from("analytics_daily_summary")
      .select("*")
      .eq("restaurant_id", tenantId);

    if (from) query = query.gte("date", from);
    if (to) query = query.lte("date", to);

    const { data, error } = await query.order("date", { ascending: true });

    if (error) {
      return NextResponse.json(
        { error: "Storico non disponibile." },
        { status: 500 },
      );
    }

    return NextResponse.json({ data: data || [] }, { status: 200 });
  } catch {
    return NextResponse.json(
      { error: "Storico non disponibile." },
      { status: 500 },
    );
  }
}
