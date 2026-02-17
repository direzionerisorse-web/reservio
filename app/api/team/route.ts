// app/api/admin/team/route.ts
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || "";

function jsonError(message: string, status = 400, extra?: any) {
  return NextResponse.json({ error: message, ...extra }, { status });
}

function getBearerToken(req: Request) {
  const h =
    req.headers.get("authorization") || req.headers.get("Authorization") || "";
  const m = h.match(/^Bearer\s+(.+)$/i);
  return m?.[1] || null;
}

function supabaseAdmin() {
  return createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

async function getUserFromToken(token: string) {
  // verifichiamo il JWT dell’utente chiamante
  const sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });

  const { data, error } = await sb.auth.getUser();
  if (error) throw error;
  return data?.user || null;
}

const ELEVATED_ROLES = new Set(["owner", "director", "manager", "admin"]);

async function requireTeamAdmin(
  admin: ReturnType<typeof supabaseAdmin>,
  restaurantId: string,
  authUserId: string,
) {
  const { data, error } = await admin
    .from("restaurant_members")
    .select("role")
    .eq("restaurant_id", restaurantId)
    .eq("auth_user_id", authUserId)
    .maybeSingle();

  if (error) throw error;
  const role = String((data as any)?.role || "").toLowerCase();
  if (!ELEVATED_ROLES.has(role)) {
    throw new Error("Non autorizzato (ruolo insufficiente)");
  }
}

function normEmail(s: any) {
  return String(s || "")
    .trim()
    .toLowerCase();
}

function safeRole(s: any) {
  const r = String(s || "staff")
    .trim()
    .toLowerCase();
  return r || "staff";
}

function getOrigin(req: Request) {
  const origin = req.headers.get("origin");
  if (origin) return origin;
  // fallback consigliato
  const site = process.env.NEXT_PUBLIC_SITE_URL;
  return site || "";
}

export async function GET(req: Request) {
  try {
    const token = getBearerToken(req);
    if (!token) return jsonError("Missing Authorization Bearer token", 401);

    const user = await getUserFromToken(token);
    if (!user?.id) return jsonError("Non autenticato", 401);

    const url = new URL(req.url);
    const restaurantId = url.searchParams.get("restaurantId") || "";
    if (!restaurantId) return jsonError("restaurantId mancante", 400);

    const admin = supabaseAdmin();
    await requireTeamAdmin(admin, restaurantId, user.id);

    const { data, error } = await admin
      .from("restaurant_members")
      .select(
        "id, restaurant_id, auth_user_id, role, email, full_name, phone, telegram_chat_id, created_at",
      )
      .eq("restaurant_id", restaurantId)
      .order("created_at", { ascending: false });

    if (error) throw error;

    return NextResponse.json({ members: data || [] });
  } catch (e: any) {
    return jsonError(e?.message || "Errore GET team", 400);
  }
}

export async function POST(req: Request) {
  try {
    const token = getBearerToken(req);
    if (!token) return jsonError("Missing Authorization Bearer token", 401);

    const user = await getUserFromToken(token);
    if (!user?.id) return jsonError("Non autenticato", 401);

    const body = await req.json().catch(() => ({}));
    const restaurantId = String(body?.restaurantId || "");
    if (!restaurantId) return jsonError("restaurantId mancante", 400);

    const email = normEmail(body?.email);
    if (!email || !/\S+@\S+\.\S+/.test(email))
      return jsonError("Email non valida", 400);

    const admin = supabaseAdmin();
    await requireTeamAdmin(admin, restaurantId, user.id);

    // Invite link (perfetto per WhatsApp)
    const origin = getOrigin(req);
    const redirectTo = String(
      body?.redirectTo || (origin ? `${origin}/auth/callback` : ""),
    );

    const { data: linkData, error: linkErr } =
      await admin.auth.admin.generateLink({
        type: "invite",
        email,
        options: { redirectTo },
      });

    if (linkErr) throw linkErr;

    const inviteUrl =
      (linkData as any)?.properties?.action_link ||
      (linkData as any)?.properties?.actionLink ||
      null;

    const invitedUserId = (linkData as any)?.user?.id || null;
    if (!invitedUserId) {
      // raro, ma meglio essere espliciti
      throw new Error("Impossibile ottenere user id dall’invito");
    }

    const payload = {
      restaurant_id: restaurantId,
      auth_user_id: invitedUserId,
      email,
      full_name: String(body?.full_name || "").trim() || null,
      role: safeRole(body?.role),
      phone: String(body?.phone || "").trim() || null,
      telegram_chat_id: String(body?.telegram_chat_id || "").trim() || null,
    };

    // upsert su (restaurant_id,email) grazie all’indice SQL
    const { data: saved, error: upErr } = await admin
      .from("restaurant_members")
      .upsert(payload as any, { onConflict: "restaurant_id,email" })
      .select(
        "id, restaurant_id, auth_user_id, role, email, full_name, phone, telegram_chat_id, created_at",
      )
      .single();

    if (upErr) throw upErr;

    return NextResponse.json({ member: saved, inviteUrl });
  } catch (e: any) {
    return jsonError(e?.message || "Errore POST team", 400);
  }
}

export async function PUT(req: Request) {
  try {
    const token = getBearerToken(req);
    if (!token) return jsonError("Missing Authorization Bearer token", 401);

    const user = await getUserFromToken(token);
    if (!user?.id) return jsonError("Non autenticato", 401);

    const body = await req.json().catch(() => ({}));
    const restaurantId = String(body?.restaurantId || "");
    const id = String(body?.id || "");
    if (!restaurantId || !id) return jsonError("restaurantId/id mancanti", 400);

    const admin = supabaseAdmin();
    await requireTeamAdmin(admin, restaurantId, user.id);

    const patch = {
      full_name: String(body?.full_name || "").trim() || null,
      role: safeRole(body?.role),
      phone: String(body?.phone || "").trim() || null,
      telegram_chat_id: String(body?.telegram_chat_id || "").trim() || null,
    };

    const { error } = await admin
      .from("restaurant_members")
      .update(patch as any)
      .eq("id", id)
      .eq("restaurant_id", restaurantId);

    if (error) throw error;

    return NextResponse.json({ ok: true });
  } catch (e: any) {
    return jsonError(e?.message || "Errore PUT team", 400);
  }
}

export async function DELETE(req: Request) {
  try {
    const token = getBearerToken(req);
    if (!token) return jsonError("Missing Authorization Bearer token", 401);

    const user = await getUserFromToken(token);
    if (!user?.id) return jsonError("Non autenticato", 401);

    const url = new URL(req.url);
    const restaurantId = url.searchParams.get("restaurantId") || "";
    const id = url.searchParams.get("id") || "";
    if (!restaurantId || !id) return jsonError("restaurantId/id mancanti", 400);

    const admin = supabaseAdmin();
    await requireTeamAdmin(admin, restaurantId, user.id);

    const { error } = await admin
      .from("restaurant_members")
      .delete()
      .eq("id", id)
      .eq("restaurant_id", restaurantId);

    if (error) throw error;

    return NextResponse.json({ ok: true });
  } catch (e: any) {
    return jsonError(e?.message || "Errore DELETE team", 400);
  }
}
