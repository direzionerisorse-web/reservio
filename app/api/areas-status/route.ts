// app/api/areas-status/route.ts
import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export const dynamic = "force-dynamic";

function jsonError(message: string, status = 400, extra?: any) {
  return NextResponse.json({ ok: false, error: message, ...extra }, { status });
}

function parseCookieHeader(cookieHeader: string | null) {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  const parts = cookieHeader.split(";");
  for (const p of parts) {
    const [k, ...rest] = p.trim().split("=");
    if (!k) continue;
    out[k] = decodeURIComponent(rest.join("=") || "");
  }
  return out;
}

function getCookie(req: NextRequest, name: string): string | null {
  const all = parseCookieHeader(req.headers.get("cookie"));
  const v = all[name];
  return v ? String(v) : null;
}

function asString(v: any): string | null {
  if (v === null || v === undefined) return null;
  const s = String(v).trim();
  return s ? s : null;
}

async function resolveAuthUserId(
  sb: any,
  req: NextRequest,
): Promise<string | null> {
  // 1) Bearer token (se lo passi dal client)
  const authHeader =
    req.headers.get("authorization") || req.headers.get("Authorization") || "";
  const token = authHeader.toLowerCase().startsWith("bearer ")
    ? authHeader.slice(7).trim()
    : "";
  if (token) {
    const { data: userData, error } = await sb.auth.getUser(token);
    if (!error && userData?.user?.id) return userData.user.id;
  }

  // 2) fallback: cookie "auth-token" (il tuo)
  const cookieUid = getCookie(req, "auth-token");
  return cookieUid ? String(cookieUid) : null;
}

function resolveRestaurantId(req: NextRequest): string | null {
  const url = new URL(req.url);
  return (
    asString(url.searchParams.get("restaurant_id")) ||
    getCookie(req, "active-restaurant-id") ||
    getCookie(req, "restaurant_id") ||
    null
  );
}

async function ensureMembershipIfPossible(
  sb: any,
  authUserId: string,
  restaurantId: string,
) {
  try {
    const mem = await sb
      .from("restaurant_members")
      .select("role")
      .eq("auth_user_id", authUserId)
      .eq("restaurant_id", restaurantId)
      .maybeSingle();

    if (!mem.error && !mem.data) {
      return {
        ok: false as const,
        status: 403,
        message: "Forbidden: no membership for this restaurant",
      };
    }
    return { ok: true as const };
  } catch {
    return { ok: true as const };
  }
}

// GET /api/areas-status?restaurant_id=...
export async function GET(req: NextRequest) {
  try {
    const sb = supabaseAdmin();
    if (!sb)
      return jsonError(
        "Server misconfigured: supabaseAdmin() returned null",
        500,
      );

    const authUserId = await resolveAuthUserId(sb, req);
    if (!authUserId) return jsonError("Unauthorized", 401);

    const restaurantId = resolveRestaurantId(req);
    if (!restaurantId) return jsonError("restaurant_id mancante", 400);

    const mem = await ensureMembershipIfPossible(sb, authUserId, restaurantId);
    if (!mem.ok) return jsonError(mem.message, mem.status);

    // 1) Aree del ristorante
    const { data: areas, error: areasErr } = await sb
      .from("restaurant_areas")
      .select("id, name, max_tables")
      .eq("restaurant_id", restaurantId);

    if (areasErr || !areas) {
      console.error("Errore aree:", areasErr);
      return NextResponse.json({ ok: true, areas: [] }, { status: 200 });
    }

    // 2) Tavoli reali del ristorante
    const { data: tables, error: tablesErr } = await sb
      .from("table_occupancy")
      .select("area_id, status")
      .eq("restaurant_id", restaurantId);

    if (tablesErr || !tables) {
      console.error("Errore tavoli:", tablesErr);
      return NextResponse.json({ ok: true, areas: [] }, { status: 200 });
    }

    // status "libero" compatibile sia col vecchio che col nuovo
    const FREE_STATUSES = new Set(["available", "free"]);

    const result = areas.map((a: any) => {
      const tavoliArea = tables.filter((t: any) => t.area_id === a.id);
      const occupied = tavoliArea.filter(
        (t: any) => !FREE_STATUSES.has(String(t.status || "").toLowerCase()),
      ).length;

      // maxTables: preferisci max_tables, ma se è nullo/0 usa i tavoli reali
      const maxTablesRaw = Number(a.max_tables);
      const maxTables =
        Number.isFinite(maxTablesRaw) && maxTablesRaw > 0
          ? maxTablesRaw
          : tavoliArea.length;

      const percentage =
        maxTables > 0 ? Math.round((occupied / maxTables) * 100) : 0;

      return {
        id: a.id,
        name: a.name,
        maxTables,
        occupied,
        percentage,
      };
    });

    return NextResponse.json({ ok: true, areas: result }, { status: 200 });
  } catch (e: any) {
    console.error("Errore API areas-status:", e);
    return NextResponse.json({ ok: true, areas: [] }, { status: 200 });
  }
}
