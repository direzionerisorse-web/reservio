import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

function supabaseAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  if (!url || !key) throw new Error("Missing SUPABASE_SERVICE_ROLE_KEY or SUPABASE URL");
  return createClient(url, key, { auth: { persistSession: false } });
}

function jsonError(message: string, status = 400) {
  return NextResponse.json({ ok: false, error: message }, { status });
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
    if (!secret || secret !== expected) return jsonError("Unauthorized (bad POS secret)", 401);

    const body = await req.json().catch(() => null);
    if (!body) return jsonError("Invalid JSON body", 400);

    const restaurantId = String(body.restaurantId || "").trim();
    const tableId = String(body.tableId || "").trim();
    if (!restaurantId) return jsonError("restaurantId required", 400);
    if (!tableId) return jsonError("tableId required", 400);

    const payload = {
      table_id: tableId,
      restaurant_id: restaurantId,
      has_order: typeof body.hasOrder === "boolean" ? body.hasOrder : undefined,
      last_order_at: body.lastOrderAt ? new Date(body.lastOrderAt).toISOString() : undefined,
      ticket_id: body.ticketId ? String(body.ticketId) : undefined,
      amount: body.amount != null ? Number(body.amount) : undefined,
      paid: typeof body.paid === "boolean" ? body.paid : undefined,
      paid_at: body.paidAt ? new Date(body.paidAt).toISOString() : undefined,
      source: body.source ? String(body.source) : "pos",
      note: body.note ? String(body.note) : undefined,
    };

    const supabase = supabaseAdmin();

    const { error } = await supabase
      .from("pos_table_state")
      .upsert(payload, { onConflict: "table_id" });

    if (error) return jsonError(error.message, 500);

    return NextResponse.json({ ok: true });
  } catch (e: any) {
    return jsonError(e?.message || "Server error", 500);
  }
}

/**
 * GET (called by Cockpit):
 * query: ?restaurantId=<uuid>
 * headers: Authorization: Bearer <accessToken>
 */
export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const restaurantId = String(url.searchParams.get("restaurantId") || "").trim();
    if (!restaurantId) return jsonError("restaurantId required", 400);

    const auth = req.headers.get("authorization") || "";
    const token = auth.toLowerCase().startsWith("bearer ") ? auth.slice(7) : "";
    if (!token) return jsonError("Missing bearer token", 401);

    const supabase = supabaseAdmin();

    // validate token (enterprise baseline)
    const { data: userData, error: userErr } = await supabase.auth.getUser(token);
    if (userErr || !userData?.user) return jsonError("Invalid session", 401);

    // optional hard-check: if you store restaurant_id in user metadata, enforce it
    const metaRid =
      (userData.user.user_metadata as any)?.restaurant_id ||
      (userData.user.app_metadata as any)?.restaurant_id ||
      null;

    if (metaRid && String(metaRid) !== restaurantId) return jsonError("Forbidden", 403);

    const { data, error } = await supabase
      .from("pos_table_state")
      .select("table_id, restaurant_id, has_order, last_order_at, ticket_id, amount, paid, paid_at, source, note, updated_at")
      .eq("restaurant_id", restaurantId);

    if (error) return jsonError(error.message, 500);

    return NextResponse.json({ ok: true, rows: data || [] });
  } catch (e: any) {
    return jsonError(e?.message || "Server error", 500);
  }
}
