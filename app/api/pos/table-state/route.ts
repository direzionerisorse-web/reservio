// app/api/pos/table-state/route.ts
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";

export const dynamic = "force-dynamic";
export const revalidate = 0;

function supabaseAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  if (!url || !key)
    throw new Error("Missing SUPABASE_SERVICE_ROLE_KEY or SUPABASE URL");
  return createClient(url, key, { auth: { persistSession: false } });
}

function supabaseAuth() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
  if (!url || !anon) throw new Error("Missing SUPABASE ANON key or URL");
  return createClient(url, anon, { auth: { persistSession: false } });
}

function jsonError(message: string, status = 400, details?: any) {
  return NextResponse.json(
    { ok: false, error: message, ...(details ? { details } : {}) },
    { status },
  );
}

function getBearerTokenFromReq(req: Request) {
  const auth = req.headers.get("authorization") || "";
  return auth.toLowerCase().startsWith("bearer ") ? auth.slice(7).trim() : "";
}

async function getAuthTokenCookie(): Promise<string> {
  // Next 15 può tipizzare cookies() come Promise, quindi usiamo await.
  const store: any = await cookies();
  const v = store?.get?.("auth-token")?.value;
  return typeof v === "string" ? v : "";
}

/**
 * POST (called by POS):
 * headers:
 *  - x-pos-secret: <POS_WEBHOOK_SECRET>
 * body:
 *  {
 *    restaurantId, tableId,
 *    hasOrder?, lastOrderAt?, ticketId?, amount?,
 *    paid?, paidAt?, source?, note?
 *  }
 */
export async function POST(req: Request) {
  try {
    const secret = req.headers.get("x-pos-secret") || "";
    const expected = process.env.POS_WEBHOOK_SECRET || "";
    if (!expected) return jsonError("Missing POS_WEBHOOK_SECRET env", 500);
    if (!secret || secret !== expected)
      return jsonError("Unauthorized (bad POS secret)", 401);

    const body = await req.json().catch(() => null);
    if (!body) return jsonError("Invalid JSON body", 400);

    const restaurantId = String(body.restaurantId || "").trim();
    const tableId = String(body.tableId || "").trim();
    if (!restaurantId) return jsonError("restaurantId required", 400);
    if (!tableId) return jsonError("tableId required", 400);

    // Costruisci payload senza undefined (più pulito per PostgREST)
    const payload: any = {
      table_id: tableId,
      restaurant_id: restaurantId,
      source: body.source ? String(body.source) : "pos",
    };

    if (typeof body.hasOrder === "boolean") payload.has_order = body.hasOrder;
    if (body.lastOrderAt)
      payload.last_order_at = new Date(body.lastOrderAt).toISOString();
    if (body.ticketId) payload.ticket_id = String(body.ticketId);
    if (body.amount != null && body.amount !== "")
      payload.amount = Number(body.amount);
    if (typeof body.paid === "boolean") payload.paid = body.paid;
    if (body.paidAt) payload.paid_at = new Date(body.paidAt).toISOString();
    if (body.note) payload.note = String(body.note);

    const admin = supabaseAdmin();

    // Nota: se in DB hai unique (restaurant_id, table_id), meglio onConflict: "restaurant_id,table_id"
    const { error } = await admin
      .from("pos_table_state")
      .upsert(payload, { onConflict: "table_id" });
    if (error) return jsonError(error.message, 500);

    return NextResponse.json(
      { ok: true },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (e: any) {
    return jsonError(e?.message || "Server error", 500);
  }
}

/**
 * GET (called by Cockpit):
 * query: ?restaurantId=<uuid>
 * auth:
 *  - Authorization: Bearer <accessToken>  (opzionale)
 *  - oppure cookie auth-token (consigliato, same-origin)
 */
export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const restaurantId = String(
      url.searchParams.get("restaurantId") || "",
    ).trim();
    if (!restaurantId) return jsonError("restaurantId required", 400);

    // token da header oppure cookie
    let token = getBearerTokenFromReq(req);
    if (!token) token = await getAuthTokenCookie();
    if (!token) return jsonError("Missing bearer token", 401);

    // valida sessione via Auth (anon)
    const authClient = supabaseAuth();
    const { data: userData, error: userErr } =
      await authClient.auth.getUser(token);
    if (userErr || !userData?.user) {
      return jsonError(
        "Invalid session",
        401,
        userErr?.message ? { supabase: userErr.message } : undefined,
      );
    }

    // opzionale hard-check via metadata
    const metaRid =
      (userData.user.user_metadata as any)?.restaurant_id ||
      (userData.user.app_metadata as any)?.restaurant_id ||
      null;

    if (metaRid && String(metaRid) !== restaurantId)
      return jsonError("Forbidden", 403);

    // membership check (prod-safe): se non hai metaRid, verifico restaurant_members
    if (!metaRid) {
      const admin = supabaseAdmin();
      const { data: member, error: memErr } = await admin
        .from("restaurant_members")
        .select("id, role, restaurant_id, auth_user_id")
        .eq("restaurant_id", restaurantId)
        .eq("auth_user_id", userData.user.id)
        .maybeSingle();

      if (memErr)
        return jsonError("Membership check failed", 500, {
          supabase: memErr.message,
        });
      if (!member) return jsonError("Forbidden", 403);
    }

    const admin = supabaseAdmin();
    const { data, error } = await admin
      .from("pos_table_state")
      .select(
        "table_id, restaurant_id, has_order, last_order_at, ticket_id, amount, paid, paid_at, source, note, updated_at",
      )
      .eq("restaurant_id", restaurantId);

    if (error) return jsonError(error.message, 500);

    return NextResponse.json(
      { ok: true, rows: data || [] },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (e: any) {
    return jsonError(e?.message || "Server error", 500);
  }
}
