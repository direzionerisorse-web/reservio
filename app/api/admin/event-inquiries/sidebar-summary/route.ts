import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function jsonNoStore(body: any, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store",
    },
  });
}

function safeStr(v: unknown, max = 200) {
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}

function parseCookieHeader(req: NextRequest): Record<string, string> {
  const raw = req.headers.get("cookie") || "";
  const out: Record<string, string> = {};

  for (const part of raw.split(";")) {
    const idx = part.indexOf("=");
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (!key) continue;
    out[key] = decodeURIComponent(val || "");
  }

  return out;
}

function extractBearerToken(req: NextRequest): string {
  const auth =
    req.headers.get("authorization") || req.headers.get("Authorization") || "";
  const m = auth.match(/^Bearer\s+(.+)$/i);
  if (m?.[1]) return m[1].trim();

  const cookies = parseCookieHeader(req);

  const authed = cookies["auth-token"];
  if (authed) return authed;

  const sbCookieKey = Object.keys(cookies).find((k) =>
    /^sb-.*-auth-token$/i.test(k),
  );
  const sbCookieVal = sbCookieKey ? cookies[sbCookieKey] : "";
  if (sbCookieVal) {
    try {
      const parsed = JSON.parse(sbCookieVal);
      const token =
        safeStr(parsed?.access_token, 4000) ||
        safeStr(parsed?.currentSession?.access_token, 4000);
      if (token) return token;
    } catch {}
  }

  return "";
}

function readRestaurantId(req: NextRequest): string {
  const byHeader = safeStr(req.headers.get("x-restaurant-id"), 80);
  if (byHeader) return byHeader;

  const cookies = parseCookieHeader(req);

  const byCookie =
    safeStr(cookies["active-restaurant-id"], 80) ||
    safeStr(cookies["restaurant_id"], 80);

  if (byCookie) return byCookie;

  const url = new URL(req.url);
  return (
    safeStr(url.searchParams.get("restaurantId"), 80) ||
    safeStr(url.searchParams.get("restaurant_id"), 80)
  );
}

function isUuid(v: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    String(v || "").trim(),
  );
}

export async function GET(req: NextRequest) {
  try {
    const sb = supabaseAdmin();
    if (!sb) {
      return jsonNoStore(
        { ok: false, error: "Supabase admin non disponibile." },
        500,
      );
    }

    const token = extractBearerToken(req);
    if (!token) {
      return jsonNoStore(
        { ok: false, error: "Accesso non autorizzato." },
        401,
      );
    }

    const restaurantId = readRestaurantId(req);
    if (!restaurantId || !isUuid(restaurantId)) {
      return jsonNoStore(
        { ok: false, error: "restaurantId non valido." },
        400,
      );
    }

    const authRes = await sb.auth.getUser(token);
    const user = authRes?.data?.user;
    if (!user?.id) {
      return jsonNoStore(
        { ok: false, error: "Accesso non autorizzato." },
        401,
      );
    }

    const { data: membership, error: membershipErr } = await sb
      .from("restaurant_members")
      .select("restaurant_id,role")
      .eq("restaurant_id", restaurantId)
      .or(`auth_user_id.eq.${user.id},user_id.eq.${user.id}`)
      .limit(1)
      .maybeSingle();

    if (membershipErr || !membership?.restaurant_id) {
      return jsonNoStore(
        { ok: false, error: "Accesso non consentito." },
        403,
      );
    }

    const { data, error } = await sb
      .from("event_inquiries")
      .select("id,status")
      .eq("restaurant_id", restaurantId)
      .in("status", ["new", "contacted"]);

    if (error) {
      return jsonNoStore(
        { ok: false, error: "Errore lettura richieste evento." },
        500,
      );
    }

    const rows = Array.isArray(data) ? data : [];

    const newCount = rows.filter(
      (row: any) => safeStr(row?.status, 30).toLowerCase() === "new",
    ).length;

    const contactedCount = rows.filter(
      (row: any) => safeStr(row?.status, 30).toLowerCase() === "contacted",
    ).length;

    const pending = newCount + contactedCount;

    return jsonNoStore({
      ok: true,
      counts: {
        total: pending,
        pending,
        new: newCount,
        urgent: newCount,
        contacted: contactedCount,
      },
    });
  } catch (error: any) {
    return jsonNoStore(
      {
        ok: false,
        error: error?.message || "Errore imprevisto.",
      },
      500,
    );
  }
}
