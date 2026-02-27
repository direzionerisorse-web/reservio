// app/api/admin/service-orders/[id]/deliveries/route.ts
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@supabase/supabase-js";
import crypto from "crypto";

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

function isPlainObject(v: unknown): v is Record<string, any> {
  if (!v || typeof v !== "object") return false;
  const proto = Object.getPrototypeOf(v);
  return proto === Object.prototype || proto === null;
}

function normalizeMeta(v: unknown): Record<string, any> {
  return isPlainObject(v) ? v : {};
}

function clampInt(n: any) {
  const x = Number.isFinite(n) ? Number(n) : parseInt(String(n || "0"), 10);
  if (!Number.isFinite(x)) return 0;
  return Math.max(0, Math.floor(x));
}

/**
 * Enterprise 2030 (Dev-only): idempotency telemetry
 * - No request_id in chiaro (solo hash corto)
 * - No impatto in produzione
 */
function devIdempoHashShort(raw: string) {
  const s = safeStr(raw, 256);
  if (!s) return "";
  return crypto.createHash("sha256").update(s, "utf8").digest("hex").slice(0, 12);
}

function devIdempoBump(params: {
  endpoint: string;
  restaurant_id: string;
  request_id?: string | null;
  deduped: boolean;
  hit_type?: "normal" | "idempotent" | "dedupe";
}) {
  if (process.env.NODE_ENV === "production") return;

  const endpoint = safeStr(params.endpoint, 80) || "unknown";
  const restaurant_id = safeStr(params.restaurant_id, 80) || "unknown";
  const rid_hash = params.request_id ? devIdempoHashShort(params.request_id) : "";
  const deduped = !!params.deduped;
  const hit_type = params.hit_type || (deduped ? "idempotent" : "normal");

  try {
    const g = globalThis as any;
    if (!g.__WEPAX_IDEMPO__) {
      g.__WEPAX_IDEMPO__ = { hits: 0, dedupes: 0, byEndpoint: {} as Record<string, { hits: number; dedupes: number }> };
    }
    g.__WEPAX_IDEMPO__.hits = clampInt(g.__WEPAX_IDEMPO__.hits) + 1;
    if (deduped) g.__WEPAX_IDEMPO__.dedupes = clampInt(g.__WEPAX_IDEMPO__.dedupes) + 1;

    const cur = g.__WEPAX_IDEMPO__.byEndpoint?.[endpoint] || { hits: 0, dedupes: 0 };
    cur.hits = clampInt(cur.hits) + 1;
    if (deduped) cur.dedupes = clampInt(cur.dedupes) + 1;
    g.__WEPAX_IDEMPO__.byEndpoint[endpoint] = cur;

    console.debug("[idempo]", {
      endpoint,
      restaurant_id,
      rid_hash: rid_hash || null,
      deduped,
      hit_type,
      counters: {
        hits: g.__WEPAX_IDEMPO__.hits,
        dedupes: g.__WEPAX_IDEMPO__.dedupes,
        endpoint_hits: cur.hits,
        endpoint_dedupes: cur.dedupes,
      },
    });
  } catch {
    // Non deve mai rompere l'endpoint
  }
}

function getRequestId(req: NextRequest, body: any): string {
  const h =
    req.headers.get("x-request-id") ||
    req.headers.get("x-idempotency-key") ||
    req.headers.get("idempotency-key") ||
    "";
  const fromHeader = safeStr(h, 160);
  if (fromHeader) return fromHeader;

  const fromBody = safeStr(body?.request_id, 160);
  return fromBody || "";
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
      .select(
        "id,order_id,restaurant_id,staff_id,phone,status,opened_at,sent_at,created_at,updated_at,meta,request_id,actor_user_id",
      )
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

    const phone = safeStr(body?.phone, 40);
    const staffId = String(body?.staff_id || "").trim();
    const status = normalizeStatus(body?.status);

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
      devIdempoBump({
        endpoint: "admin/service-orders/deliveries",
        restaurant_id: "unknown",
        request_id: null,
        deduped: false,
        hit_type: "normal",
      });
      return NextResponse.json({ ok: false, error: "Errore lettura ordine." }, { status: 500 });
    }
    const restaurantId = String((ord as any)?.restaurant_id || "").trim();
    if (!(ord as any)?.id || !restaurantId || !isValidUuid(restaurantId)) {
      devIdempoBump({
        endpoint: "admin/service-orders/deliveries",
        restaurant_id: restaurantId || "unknown",
        request_id: null,
        deduped: false,
        hit_type: "normal",
      });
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
      devIdempoBump({
        endpoint: "admin/service-orders/deliveries",
        restaurant_id: restaurantId,
        request_id: null,
        deduped: false,
        hit_type: "normal",
      });
      return NextResponse.json(
        { ok: false, error: "Permesso negato per questo ristorante." },
        { status: 403 },
      );
    }

    const now = new Date().toISOString();
    const opened_at = status === "opened" ? now : null;
    const sent_at = status === "sent_manual" ? now : null;

    const requestId = getRequestId(req, body);
    const actorUserId = user.id;

    // Meta: sempre oggetto (jsonb non null)
    const baseMeta = normalizeMeta(body?.meta);
    const meta = requestId ? { ...baseMeta, request_id: requestId } : baseMeta;

    // Idempotenza (soft): se arriva request_id e la riga esiste già, ritorniamo quella
    if (requestId) {
      const { data: existing, error: exErr } = await admin
        .from("ops_service_order_deliveries")
        .select(
          "id,order_id,restaurant_id,staff_id,phone,status,opened_at,sent_at,created_at,updated_at,meta,request_id,actor_user_id",
        )
        .eq("restaurant_id", restaurantId)
        .eq("request_id", requestId)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (exErr) {
        devIdempoBump({
          endpoint: "admin/service-orders/deliveries",
          restaurant_id: restaurantId,
          request_id: requestId,
          deduped: false,
          hit_type: "normal",
        });
        return NextResponse.json(
          { ok: false, error: "Errore ricerca consegna esistente." },
          { status: 500 },
        );
      }

      if (existing && typeof (existing as any)?.id === "string") {
        devIdempoBump({
          endpoint: "admin/service-orders/deliveries",
          restaurant_id: restaurantId,
          request_id: requestId,
          deduped: true,
          hit_type: "idempotent",
        });
        return NextResponse.json({ ok: true, delivery: existing, deduped: true });
      }
    }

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
        request_id: requestId || null,
        actor_user_id: actorUserId,
        created_at: now,
        updated_at: now,
      })
      .select(
        "id,order_id,restaurant_id,staff_id,phone,status,opened_at,sent_at,created_at,updated_at,meta,request_id,actor_user_id",
      )
      .maybeSingle();

    if (insErr) {
      // Se è idempotency collision (unique), facciamo fallback di lettura pulito
      if (requestId) {
        const { data: existing2, error: exErr2 } = await admin
          .from("ops_service_order_deliveries")
          .select(
            "id,order_id,restaurant_id,staff_id,phone,status,opened_at,sent_at,created_at,updated_at,meta,request_id,actor_user_id",
          )
          .eq("restaurant_id", restaurantId)
          .eq("request_id", requestId)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();

        if (!exErr2 && existing2 && typeof (existing2 as any)?.id === "string") {
          devIdempoBump({
            endpoint: "admin/service-orders/deliveries",
            restaurant_id: restaurantId,
            request_id: requestId,
            deduped: true,
            hit_type: "dedupe",
          });
          return NextResponse.json({ ok: true, delivery: existing2, deduped: true });
        }
      }

      devIdempoBump({
        endpoint: "admin/service-orders/deliveries",
        restaurant_id: restaurantId,
        request_id: requestId || null,
        deduped: false,
        hit_type: "normal",
      });
      return NextResponse.json(
        { ok: false, error: insErr.message || "Errore creazione consegna." },
        { status: 500 },
      );
    }

    devIdempoBump({
      endpoint: "admin/service-orders/deliveries",
      restaurant_id: restaurantId,
      request_id: requestId || null,
      deduped: false,
      hit_type: "normal",
    });
    return NextResponse.json({ ok: true, delivery: inserted ?? null, deduped: false });
  } catch {
    return NextResponse.json({ ok: false, error: "Errore imprevisto." }, { status: 500 });
  }
}