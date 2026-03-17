// app/api/admin/service-orders/[id]/deliveries/route.ts
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@supabase/supabase-js";
import crypto from "crypto";

type JsonObject = Record<string, unknown>;

type OrderRow = {
  id?: unknown;
  restaurant_id?: unknown;
};

type MembershipRow = {
  user_id?: unknown;
  restaurant_id?: unknown;
  role?: unknown;
};

type StaffPeopleRow = {
  full_name?: unknown;
};

type DeliveryRow = {
  id?: unknown;
  order_id?: unknown;
  restaurant_id?: unknown;
  staff_id?: unknown;
  phone?: unknown;
  status?: unknown;
  opened_at?: unknown;
  sent_at?: unknown;
  created_at?: unknown;
  updated_at?: unknown;
  meta?: unknown;
  request_id?: unknown;
  actor_user_id?: unknown;
  dispatch_token?: unknown;
  dispatch_token_expires_at?: unknown;
  staff_name?: unknown;
  staff_people?: StaffPeopleRow | StaffPeopleRow[] | null;
};

type PostgrestLikeError = {
  code?: unknown;
  message?: unknown;
};

type DeliveryPostBody = {
  phone?: unknown;
  staff_id?: unknown;
  status?: unknown;
  meta?: unknown;
  request_id?: unknown;
  generate_dispatch_link?: unknown;
  dispatch_link?: unknown;
  dispatch_expiry_hours?: unknown;
};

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

function safeDecodeURIComponent(value: string) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function extractBearerToken(req: NextRequest): string {
  const auth = req.headers.get("authorization");
  if (auth && /^Bearer\s+/i.test(auth)) {
    const t = auth.replace(/^Bearer\s+/i, "").trim();
    if (t) return t;
  }

  const cookies = parseCookieHeader(req.headers.get("cookie"));
  const direct = cookies["sb-access-token"];
  if (direct) return safeDecodeURIComponent(direct);

  const authed = cookies["auth-token"];
  if (authed) return safeDecodeURIComponent(authed);

  const authTokenCookieKey = Object.keys(cookies).find((k) => /^sb-.*-auth-token$/i.test(k));
  if (authTokenCookieKey) {
    const raw = cookies[authTokenCookieKey];
    try {
      const decoded = safeDecodeURIComponent(raw);
      const obj = JSON.parse(decoded) as JsonObject;
      const t =
        (typeof obj.access_token === "string" ? obj.access_token : "") ||
        (typeof (obj.currentSession as JsonObject | undefined)?.access_token === "string"
          ? String((obj.currentSession as JsonObject).access_token)
          : "") ||
        (typeof (obj.session as JsonObject | undefined)?.access_token === "string"
          ? String((obj.session as JsonObject).access_token)
          : "");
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

function isPlainObject(v: unknown): v is Record<string, unknown> {
  if (!v || typeof v !== "object") return false;
  const proto = Object.getPrototypeOf(v);
  return proto === Object.prototype || proto === null;
}

function normalizeMeta(v: unknown): Record<string, unknown> {
  return isPlainObject(v) ? v : {};
}

function clampInt(n: unknown) {
  const x =
    typeof n === "number" && Number.isFinite(n)
      ? n
      : parseInt(String(n || "0"), 10);
  if (!Number.isFinite(x)) return 0;
  return Math.max(0, Math.floor(x));
}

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
    type IdempoCounters = {
      hits: number;
      dedupes: number;
      byEndpoint: Record<string, { hits: number; dedupes: number }>;
    };

    const g = globalThis as typeof globalThis & {
      __WEPAX_IDEMPO__?: IdempoCounters;
    };

    if (!g.__WEPAX_IDEMPO__) {
      g.__WEPAX_IDEMPO__ = {
        hits: 0,
        dedupes: 0,
        byEndpoint: {},
      };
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
    // never break endpoint
  }
}

function getRequestId(req: NextRequest, body: DeliveryPostBody | null): string {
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

function safeBool(v: unknown): boolean {
  if (typeof v === "boolean") return v;
  const s = String(v ?? "").trim().toLowerCase();
  return s === "1" || s === "true" || s === "yes" || s === "y" || s === "on";
}

function normalizeDispatchExpiryHours(v: unknown): number {
  const raw =
    typeof v === "number" && Number.isFinite(v)
      ? v
      : parseInt(String(v ?? "72"), 10);
  if (!Number.isFinite(raw)) return 72;
  return Math.max(1, Math.min(24 * 30, Math.floor(raw)));
}

function makeDispatchToken(): string {
  return crypto.randomBytes(24).toString("base64url");
}

function getRequestOrigin(req: NextRequest): string {
  const envUrl =
    mustEnv("APP_BASE_URL") ||
    mustEnv("NEXT_PUBLIC_APP_URL") ||
    mustEnv("SITE_URL") ||
    mustEnv("NEXT_PUBLIC_SITE_URL");

  if (envUrl) {
    return envUrl.replace(/\/+$/, "");
  }

  const proto =
    safeStr(req.headers.get("x-forwarded-proto"), 10) ||
    (process.env.NODE_ENV === "development" ? "http" : "https");
  const host =
    safeStr(req.headers.get("x-forwarded-host"), 255) ||
    safeStr(req.headers.get("host"), 255);

  if (host) return `${proto}://${host}`;
  return "http://localhost:3000";
}

function buildDispatchUrl(origin: string, token: string): string {
  return `${origin.replace(/\/+$/, "")}/d/${encodeURIComponent(token)}`;
}

function extractStaffName(row: DeliveryRow | null | undefined): string | null {
  const direct = safeStr(row?.staff_name, 160);
  if (direct) return direct;

  const rel = row?.staff_people;
  if (Array.isArray(rel)) {
    const first = rel[0];
    const fullName = safeStr(first?.full_name, 160);
    return fullName || null;
  }

  const fullName = safeStr((rel as StaffPeopleRow | null | undefined)?.full_name, 160);
  return fullName || null;
}

function toDeliveryDto(row: DeliveryRow, origin: string) {
  const dispatchToken = safeStr(row?.dispatch_token, 200) || null;
  const staffName = extractStaffName(row);

  return {
    ...row,
    staff_name: staffName,
    dispatch_token: dispatchToken,
    dispatch_url: dispatchToken ? buildDispatchUrl(origin, dispatchToken) : null,
    dispatch_token_expires_at: row?.dispatch_token_expires_at || null,
  };
}

function getPostgrestMessage(error: unknown, fallback: string) {
  const message = (error as PostgrestLikeError | null)?.message;
  return typeof message === "string" && message.trim() ? message : fallback;
}

function getOrderRestaurantId(row: unknown): string {
  return row && typeof (row as OrderRow).restaurant_id === "string"
    ? String((row as OrderRow).restaurant_id).trim()
    : "";
}

function getOrderId(row: unknown): string {
  return row && typeof (row as OrderRow).id === "string"
    ? String((row as OrderRow).id).trim()
    : "";
}

function hasMembership(row: unknown): boolean {
  return !!(row && typeof (row as MembershipRow).user_id === "string" && String((row as MembershipRow).user_id).trim());
}

export async function GET(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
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

    const admin = createClient(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { "X-Client-Info": "wepax-admin-service-orders-deliveries" } },
    });

    const { data: ord, error: ordErr } = await admin
      .from("ops_service_orders")
      .select("id,restaurant_id")
      .eq("id", orderId)
      .maybeSingle();

    if (ordErr) {
      return NextResponse.json({ ok: false, error: "Errore lettura ordine." }, { status: 500 });
    }

    const restaurantId = getOrderRestaurantId(ord);
    const foundOrderId = getOrderId(ord);
    if (!foundOrderId || !restaurantId || !isValidUuid(restaurantId)) {
      return NextResponse.json({ ok: false, error: "Ordine non trovato." }, { status: 404 });
    }

    const { data: mem, error: memErr } = await admin
      .from("restaurant_members")
      .select("user_id,restaurant_id,role")
      .eq("restaurant_id", restaurantId)
      .eq("user_id", user.id)
      .maybeSingle();

    if (memErr || !hasMembership(mem)) {
      return NextResponse.json(
        { ok: false, error: "Permesso negato per questo ristorante." },
        { status: 403 },
      );
    }

    const { data: rows, error: qErr } = await admin
      .from("ops_service_order_deliveries")
      .select(
        "id,order_id,restaurant_id,staff_id,phone,status,opened_at,sent_at,created_at,updated_at,meta,request_id,actor_user_id,dispatch_token,dispatch_token_expires_at,staff_people(full_name)",
      )
      .eq("restaurant_id", restaurantId)
      .eq("order_id", orderId)
      .order("created_at", { ascending: false });

    if (qErr) {
      return NextResponse.json({ ok: false, error: "Errore lettura consegne." }, { status: 500 });
    }

    const origin = getRequestOrigin(req);
    return NextResponse.json({
      ok: true,
      deliveries: Array.isArray(rows)
        ? rows.map((r) => toDeliveryDto((r ?? {}) as DeliveryRow, origin))
        : [],
    });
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

    const bodyRaw = (await req.json().catch(() => null)) as unknown;
    const body = bodyRaw && typeof bodyRaw === "object" ? (bodyRaw as DeliveryPostBody) : null;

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

    const admin = createClient(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { "X-Client-Info": "wepax-admin-service-orders-deliveries" } },
    });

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

    const restaurantId = getOrderRestaurantId(ord);
    const foundOrderId = getOrderId(ord);
    if (!foundOrderId || !restaurantId || !isValidUuid(restaurantId)) {
      devIdempoBump({
        endpoint: "admin/service-orders/deliveries",
        restaurant_id: restaurantId || "unknown",
        request_id: null,
        deduped: false,
        hit_type: "normal",
      });
      return NextResponse.json({ ok: false, error: "Ordine non trovato." }, { status: 404 });
    }

    const { data: mem, error: memErr } = await admin
      .from("restaurant_members")
      .select("user_id,restaurant_id,role")
      .eq("restaurant_id", restaurantId)
      .eq("user_id", user.id)
      .maybeSingle();

    if (memErr || !hasMembership(mem)) {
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

    const now = new Date();
    const nowIso = now.toISOString();
    const opened_at = status === "opened" ? nowIso : null;
    const sent_at = status === "sent_manual" ? nowIso : null;

    const requestId = getRequestId(req, body);
    const actorUserId = user.id;

    const baseMeta = normalizeMeta(body?.meta);

    const wantsDispatchLink =
      safeBool(body?.generate_dispatch_link) ||
      safeBool(body?.dispatch_link) ||
      status === "sent_manual";

    const dispatchExpiryHours = normalizeDispatchExpiryHours(body?.dispatch_expiry_hours);
    const dispatchToken = wantsDispatchLink ? makeDispatchToken() : null;
    const dispatchTokenExpiresAt = wantsDispatchLink
      ? new Date(now.getTime() + dispatchExpiryHours * 60 * 60 * 1000).toISOString()
      : null;

    const meta: Record<string, unknown> = {
      ...baseMeta,
      ...(requestId ? { request_id: requestId } : {}),
      ...(wantsDispatchLink
        ? {
            dispatch: {
              enabled: true,
              created_at: nowIso,
              expiry_hours: dispatchExpiryHours,
            },
          }
        : {}),
    };

    if (requestId) {
      const { data: existing, error: exErr } = await admin
        .from("ops_service_order_deliveries")
        .select(
          "id,order_id,restaurant_id,staff_id,phone,status,opened_at,sent_at,created_at,updated_at,meta,request_id,actor_user_id,dispatch_token,dispatch_token_expires_at,staff_people(full_name)",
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

      if (existing && typeof (existing as DeliveryRow).id === "string") {
        devIdempoBump({
          endpoint: "admin/service-orders/deliveries",
          restaurant_id: restaurantId,
          request_id: requestId,
          deduped: true,
          hit_type: "idempotent",
        });

        const origin = getRequestOrigin(req);
        return NextResponse.json({
          ok: true,
          delivery: toDeliveryDto(existing as DeliveryRow, origin),
          deduped: true,
        });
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
        dispatch_token: dispatchToken,
        dispatch_token_expires_at: dispatchTokenExpiresAt,
        created_at: nowIso,
        updated_at: nowIso,
      })
      .select(
        "id,order_id,restaurant_id,staff_id,phone,status,opened_at,sent_at,created_at,updated_at,meta,request_id,actor_user_id,dispatch_token,dispatch_token_expires_at,staff_people(full_name)",
      )
      .maybeSingle();

    if (insErr) {
      if (requestId) {
        const { data: existing2, error: exErr2 } = await admin
          .from("ops_service_order_deliveries")
          .select(
            "id,order_id,restaurant_id,staff_id,phone,status,opened_at,sent_at,created_at,updated_at,meta,request_id,actor_user_id,dispatch_token,dispatch_token_expires_at,staff_people(full_name)",
          )
          .eq("restaurant_id", restaurantId)
          .eq("request_id", requestId)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();

        if (!exErr2 && existing2 && typeof (existing2 as DeliveryRow).id === "string") {
          devIdempoBump({
            endpoint: "admin/service-orders/deliveries",
            restaurant_id: restaurantId,
            request_id: requestId,
            deduped: true,
            hit_type: "dedupe",
          });

          const origin = getRequestOrigin(req);
          return NextResponse.json({
            ok: true,
            delivery: toDeliveryDto(existing2 as DeliveryRow, origin),
            deduped: true,
          });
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
        { ok: false, error: getPostgrestMessage(insErr, "Errore creazione consegna.") },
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

    const origin = getRequestOrigin(req);
    return NextResponse.json({
      ok: true,
      delivery: inserted ? toDeliveryDto(inserted as DeliveryRow, origin) : null,
      deduped: false,
    });
  } catch {
    return NextResponse.json({ ok: false, error: "Errore imprevisto." }, { status: 500 });
  }
}