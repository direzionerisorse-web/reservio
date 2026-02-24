// app/api/admin/service-orders/[id]/deliveries/route.ts
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@supabase/supabase-js";

function mustEnv(name: string) {
  const v = process.env[name];
  return v && String(v).trim() ? String(v).trim() : null;
}

function getSupabaseUrl() {
  return (
    mustEnv("SUPABASE_URL") ||
    mustEnv("NEXT_PUBLIC_SUPABASE_URL") ||
    mustEnv("NEXT_PUBLIC_SUPABASE_PROJECT_URL")
  );
}

function getAnonKey() {
  return mustEnv("SUPABASE_ANON_KEY") || mustEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY");
}

function getServiceRoleKey() {
  return mustEnv("SUPABASE_SERVICE_ROLE_KEY");
}

function parseCookieHeader(cookieHeader: string | null): Record<string, string> {
  const out: Record<string, string> = {};
  const raw = String(cookieHeader || "");
  if (!raw) return out;

  const parts = raw
    .split(";")
    .map((p) => p.trim())
    .filter(Boolean);

  for (const p of parts) {
    const idx = p.indexOf("=");
    if (idx <= 0) continue;
    const k = p.slice(0, idx).trim();
    const v = p.slice(idx + 1).trim();
    if (!k) continue;
    out[k] = v;
  }
  return out;
}

function extractBearerToken(req: NextRequest): string {
  // 1) Authorization: Bearer <token>
  const auth = req.headers.get("authorization");
  if (auth && /^Bearer\s+/i.test(auth)) {
    const t = auth.replace(/^Bearer\s+/i, "").trim();
    if (t) return t;
  }

  // 2) Cookie: sb-access-token=<token>
  const cookies = parseCookieHeader(req.headers.get("cookie"));
  const direct = cookies["sb-access-token"];
  if (direct) return decodeURIComponent(direct);

    // 2.5) Cookie: auth-token=<token> (WePAX browser auth cookie)
  const authed = cookies["auth-token"];
  if (authed) return decodeURIComponent(authed);

  // 3) Cookie: sb-<projectref>-auth-token=<urlencoded json>
  const authTokenCookieKey = Object.keys(cookies).find((k) => /^sb-.*-auth-token$/i.test(k));
  if (authTokenCookieKey) {
    const raw = cookies[authTokenCookieKey];
    try {
      const decoded = decodeURIComponent(raw);
      const obj = JSON.parse(decoded);
      const t =
        obj?.access_token ||
        obj?.currentSession?.access_token ||
        obj?.session?.access_token ||
        "";
      if (t && typeof t === "string") return t.trim();
    } catch {
      // ignore
    }
  }

  return "";
}

function safeStr(v: unknown, max = 140) {
  const s = String(v ?? "").trim();
  if (!s) return "";
  return s.length > max ? s.slice(0, max) : s;
}

function isValidUuid(v: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);
}

type DeliveryStatus = "draft" | "opened" | "sent_manual" | "failed";
function normalizeStatus(v: unknown): DeliveryStatus {
  const s = String(v ?? "").trim();
  if (s === "opened" || s === "sent_manual" || s === "failed") return s;
  return "draft";
}

export async function GET(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await ctx.params;
    const orderId = String(id || "").trim();
    if (!orderId || !isValidUuid(orderId)) {
      return NextResponse.json({ ok: false, error: "Ordine non valido." }, { status: 400 });
    }

    const url = getSupabaseUrl();
    const anonKey = getAnonKey();
    const serviceKey = getServiceRoleKey();
    if (!url || !anonKey || !serviceKey) {
      return NextResponse.json(
        { ok: false, error: "Configurazione server incompleta." },
        { status: 500 },
      );
    }

    // Auth (fail-closed)
    const token = extractBearerToken(_req);
    if (!token) {
      return NextResponse.json({ ok: false, error: "Accesso non autorizzato." }, { status: 401 });
    }

    const authClient = createClient(url, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: `Bearer ${token}` } },
    });

    const { data: userData, error: userErr } = await authClient.auth.getUser();
    const user = userData?.user ?? null;

    if (userErr || !user?.id) {
      return NextResponse.json({ ok: false, error: "Accesso non autorizzato." }, { status: 401 });
    }

    // Admin client (service role)
    const admin = createClient(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { "X-Client-Info": "wepax-admin-service-orders-deliveries" } },
    });

    // Resolve restaurant_id from the order itself (do NOT trust client input)
    const { data: ord, error: ordErr } = await admin
      .from("ops_service_orders")
      .select("id,restaurant_id")
      .eq("id", orderId)
      .maybeSingle();

    if (ordErr) {
      return NextResponse.json({ ok: false, error: "Errore lettura ordine." }, { status: 500 });
    }
    const restaurantId = String((ord as any)?.restaurant_id || "").trim();
    if (!(ord as any)?.id || !restaurantId || !isValidUuid(restaurantId)) {
      return NextResponse.json({ ok: false, error: "Ordine non trovato." }, { status: 404 });
    }

    // Membership gate
    const { data: mem, error: memErr } = await admin
      .from("restaurant_members")
      .select("user_id,restaurant_id,role")
      .eq("restaurant_id", restaurantId)
      .eq("user_id", user.id)
      .maybeSingle();

    if (memErr || !(mem as any)?.user_id) {
      return NextResponse.json(
        { ok: false, error: "Permesso negato per questo ristorante." },
        { status: 403 },
      );
    }

    // Fetch deliveries
    const { data: rows, error: qErr } = await admin
      .from("ops_service_order_deliveries")
      .select("id,order_id,restaurant_id,staff_id,phone,status,opened_at,sent_at,created_at,updated_at,meta")
      .eq("restaurant_id", restaurantId)
      .eq("order_id", orderId)
      .order("created_at", { ascending: false });

    if (qErr) {
      return NextResponse.json({ ok: false, error: "Errore lettura consegne." }, { status: 500 });
    }

    return NextResponse.json({ ok: true, deliveries: rows ?? [] });
  } catch {
    return NextResponse.json({ ok: false, error: "Errore imprevisto." }, { status: 500 });
  }
}

export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await ctx.params;
    const orderId = String(id || "").trim();
    if (!orderId || !isValidUuid(orderId)) {
      return NextResponse.json({ ok: false, error: "Ordine non valido." }, { status: 400 });
    }

    const body = await req.json().catch(() => null);
    const restaurantId = String(body?.restaurant_id || "").trim();
    if (!restaurantId || !isValidUuid(restaurantId)) {
      return NextResponse.json({ ok: false, error: "Ristorante mancante." }, { status: 400 });
    }

    const phone = safeStr(body?.phone, 40);
    const staffId = String(body?.staff_id || "").trim();
    const status = normalizeStatus(body?.status);
    const meta = body?.meta ?? {};

    if (!phone && !staffId) {
      return NextResponse.json(
        { ok: false, error: "Inserisci almeno un telefono o uno staff_id." },
        { status: 400 },
      );
    }
    if (staffId && !isValidUuid(staffId)) {
      return NextResponse.json({ ok: false, error: "staff_id non valido." }, { status: 400 });
    }

    const url = getSupabaseUrl();
    const anonKey = getAnonKey();
    const serviceKey = getServiceRoleKey();
    if (!url || !anonKey || !serviceKey) {
      return NextResponse.json(
        { ok: false, error: "Configurazione server incompleta." },
        { status: 500 },
      );
    }

    // Auth (fail-closed)
    const token = extractBearerToken(req);
    if (!token) {
      return NextResponse.json({ ok: false, error: "Accesso non autorizzato." }, { status: 401 });
    }

    const authClient = createClient(url, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: `Bearer ${token}` } },
    });

    const { data: userData, error: userErr } = await authClient.auth.getUser();
    const user = userData?.user ?? null;

    if (userErr || !user?.id) {
      return NextResponse.json({ ok: false, error: "Accesso non autorizzato." }, { status: 401 });
    }

    // Admin client (service role) + membership gate
    const admin = createClient(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { "X-Client-Info": "wepax-admin-service-orders-deliveries" } },
    });

    const { data: mem, error: memErr } = await admin
      .from("restaurant_members")
      .select("user_id,restaurant_id,role")
      .eq("restaurant_id", restaurantId)
      .eq("user_id", user.id)
      .maybeSingle();

    if (memErr || !(mem as any)?.user_id) {
      return NextResponse.json(
        { ok: false, error: "Permesso negato per questo ristorante." },
        { status: 403 },
      );
    }

    // Guard: order must belong to restaurant
    const { data: ord, error: ordErr } = await admin
      .from("ops_service_orders")
      .select("id,restaurant_id")
      .eq("restaurant_id", restaurantId)
      .eq("id", orderId)
      .maybeSingle();

    if (ordErr) {
      return NextResponse.json({ ok: false, error: "Errore lettura ordine." }, { status: 500 });
    }
    if (!(ord as any)?.id) {
      return NextResponse.json({ ok: false, error: "Ordine non trovato." }, { status: 404 });
    }

    const now = new Date().toISOString();
    const opened_at = status === "opened" ? now : null;
    const sent_at = status === "sent_manual" ? now : null;

    const { data: inserted, error: insErr } = await admin
      .from("ops_service_order_deliveries")
      .insert({
        order_id: orderId,
        restaurant_id: restaurantId,
        staff_id: staffId || null,
        phone: phone || null,
        status,
        opened_at,
        sent_at,
        meta,
        created_at: now,
        updated_at: now,
      })
      .select("id,order_id,restaurant_id,staff_id,phone,status,opened_at,sent_at,created_at,updated_at,meta")
      .maybeSingle();

    if (insErr) {
      return NextResponse.json(
        { ok: false, error: insErr.message || "Errore creazione consegna." },
        { status: 500 },
      );
    }

    return NextResponse.json({ ok: true, delivery: inserted ?? null });
  } catch {
    return NextResponse.json({ ok: false, error: "Errore imprevisto." }, { status: 500 });
  }
}