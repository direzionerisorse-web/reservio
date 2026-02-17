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
    const { token } = await req.json();
    const t = typeof token === "string" ? token.trim() : "";

    if (!t) {
      return NextResponse.json(
        { ok: false, error: "token required" },
        { status: 400 },
      );
    }

    const sb = supabaseAdmin();
    if (!sb) {
      // CI/build-safe: non abbiamo env admin sul runner
      return NextResponse.json(
        { ok: false, error: "Supabase admin not configured" },
        { status: 503 },
      );
    }

    const { data: c, error } = await sb
      .from("customers")
      .select("id,restaurant_id,marketing_consent")
      .eq("unsubscribe_token", t)
      .maybeSingle();

    if (error || !c) {
      return NextResponse.json(
        { ok: false, error: "Not found" },
        { status: 404 },
      );
    }

    const { error: updErr } = await sb
      .from("customers")
      .update({
        marketing_consent: false,
        marketing_consent_at: new Date().toISOString(),
        marketing_consent_source: "unsubscribe",
      })
      .eq("id", c.id);

    if (updErr) {
      return NextResponse.json(
        { ok: false, error: updErr.message },
        { status: 500 },
      );
    }

    return NextResponse.json({ ok: true });
  } catch (e: any) {
    console.error("unsubscribe error:", e);
    return NextResponse.json(
      { ok: false, error: e?.message || "Server error" },
      { status: 500 },
    );
  }
}
