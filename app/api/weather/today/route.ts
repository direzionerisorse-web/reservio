import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

function getEnv(name: string): string {
  return (process.env[name] || "").trim();
}

function getBearer(req: Request): string | null {
  const h =
    req.headers.get("authorization") || req.headers.get("Authorization");
  if (!h) return null;
  const m = h.match(/^Bearer\s+(.+)$/i);
  return m?.[1]?.trim() || null;
}

function safeStr(v: unknown, maxLen = 120): string {
  const s = String(v ?? "")
    .trim()
    .replace(/\s+/g, " ");
  if (!s) return "";
  return s.length > maxLen ? s.slice(0, maxLen - 1) + "…" : s;
}

export async function GET(req: Request) {
  try {
    const supabaseUrl =
      getEnv("SUPABASE_URL") || getEnv("NEXT_PUBLIC_SUPABASE_URL");
    const serviceKey = getEnv("SUPABASE_SERVICE_ROLE_KEY");
    const anonKey =
      getEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY") || getEnv("SUPABASE_ANON_KEY");

    if (!supabaseUrl || !serviceKey || !anonKey) {
      return NextResponse.json(
        {
          ok: false,
          error: "Weather service not configured",
          missing: {
            SUPABASE_URL: !supabaseUrl,
            SUPABASE_SERVICE_ROLE_KEY: !serviceKey,
            NEXT_PUBLIC_SUPABASE_ANON_KEY: !anonKey,
          },
        },
        { status: 503 },
      );
    }

    const token = getBearer(req);
    if (!token) {
      return NextResponse.json(
        { ok: false, error: "Missing Authorization Bearer token" },
        { status: 401 },
      );
    }

    const url = new URL(req.url);
    const restaurantId = safeStr(
      url.searchParams.get("restaurantId") || "",
      60,
    );
    if (!restaurantId) {
      return NextResponse.json(
        { ok: false, error: "Missing restaurantId" },
        { status: 400 },
      );
    }

    // validate user token
    const userClient = createClient(supabaseUrl, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: `Bearer ${token}` } },
    });

    const { data: userRes, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userRes?.user?.id) {
      return NextResponse.json(
        { ok: false, error: "Invalid user token" },
        { status: 401 },
      );
    }
    const authUserId = userRes.user.id;

    const admin = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    // membership check
    const { data: memRow, error: memErr } = await admin
      .from("restaurant_members")
      .select("id")
      .eq("restaurant_id", restaurantId)
      .eq("auth_user_id", authUserId)
      .maybeSingle();

    if (memErr) {
      return NextResponse.json(
        { ok: false, error: "Membership check failed" },
        { status: 500 },
      );
    }
    if (!memRow?.id) {
      return NextResponse.json(
        { ok: false, error: "Not a member of this restaurant" },
        { status: 403 },
      );
    }

    const todayRome = new Date(
      new Date().toLocaleString("en-US", { timeZone: "Europe/Rome" }),
    );
    const yyyy = todayRome.getFullYear();
    const mm = String(todayRome.getMonth() + 1).padStart(2, "0");
    const dd = String(todayRome.getDate()).padStart(2, "0");
    const todayISO = `${yyyy}-${mm}-${dd}`;

    const { data, error } = await admin
      .from("weather_integration")
      .select(
        "date,weather_code,temperature,rain_percentage,current_temperature,current_weather_code,current_observed_at,created_at",
      )
      .eq("restaurant_id", restaurantId)
      .eq("date", todayISO)
      .maybeSingle();

    if (error) {
      return NextResponse.json(
        { ok: false, error: "Weather query failed", details: error.message },
        { status: 500 },
      );
    }

    return NextResponse.json({
      ok: true,
      restaurantId,
      today: todayISO,
      weather: data ?? null,
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "unknown error";
    return NextResponse.json({ ok: false, error: msg }, { status: 500 });
  }
}
