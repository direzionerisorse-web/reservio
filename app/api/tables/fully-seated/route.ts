import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

function supabaseAdmin() {
  const url =
    process.env.SUPABASE_URL?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (!url || !key) return null;

  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}) as any);
    const tableId =
      typeof body?.tableId === "string" ? body.tableId.trim() : "";

    if (!tableId) {
      return NextResponse.json(
        { ok: false, error: "tableId mancante" },
        { status: 400 },
      );
    }

    const supabase = supabaseAdmin();
    if (!supabase) {
      // CI/build-safe: niente env admin sul runner
      return NextResponse.json(
        { ok: false, error: "Supabase admin not configured" },
        { status: 503 },
      );
    }

    const { error } = await supabase
      .from("table_occupancy")
      .update({
        fully_seated: true,
        fully_seated_at: new Date().toISOString(),
      })
      .eq("id", tableId);

    if (error) {
      return NextResponse.json(
        { ok: false, error: error.message },
        { status: 500 },
      );
    }

    return NextResponse.json({ ok: true });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Server error" },
      { status: 500 },
    );
  }
}
