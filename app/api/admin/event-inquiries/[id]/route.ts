// app/api/admin/event-inquiries/[id]/route.ts
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@supabase/supabase-js";
import crypto from "crypto";

type InquiryStatusUI = "new" | "contacted" | "confirmed" | "cancelled" | "closed";

function isAllowedStatus(v: any): v is InquiryStatusUI {
  return (
    v === "new" ||
    v === "contacted" ||
    v === "confirmed" ||
    v === "cancelled" ||
    v === "closed"
  );
}

function safeStr(v: any, max = 140) {
  const s = String(v ?? "").trim();
  if (!s) return "";
  return s.length > max ? s.slice(0, max) : s;
}

function fmtDateOnly(dateISO?: string | null) {
  if (!dateISO) return "—";
  const d = new Date(dateISO);
  if (Number.isNaN(d.getTime())) return String(dateISO);
  return d.toLocaleDateString("it-IT", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
}

function fmtTimeHHMM(timeLike?: string | null) {
  const s = String(timeLike || "").trim();
  if (!s) return "—";
  const m = s.match(/^(\d{1,2}):(\d{2})/);
  if (!m) return s;
  const hh = String(m[1]).padStart(2, "0");
  const mm = String(m[2]).padStart(2, "0");
  return `${hh}:${mm}`;
}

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
  return (
    mustEnv("SUPABASE_ANON_KEY") || mustEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY")
  );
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
  const authTokenCookieKey = Object.keys(cookies).find((k) =>
    /^sb-.*-auth-token$/i.test(k),
  );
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
      g.__WEPAX_IDEMPO__ = {
        hits: 0,
        dedupes: 0,
        byEndpoint: {} as Record<string, { hits: number; dedupes: number }>,
      };
    }
    g.__WEPAX_IDEMPO__.hits = clampInt(g.__WEPAX_IDEMPO__.hits) + 1;
    if (deduped) {
      g.__WEPAX_IDEMPO__.dedupes =
        clampInt(g.__WEPAX_IDEMPO__.dedupes) + 1;
    }

    const cur = g.__WEPAX_IDEMPO__.byEndpoint?.[endpoint] || {
      hits: 0,
      dedupes: 0,
    };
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

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

function pickRequestId(req: NextRequest, body: any): string | null {
  const fromBody = safeStr(body?.request_id, 140);
  if (fromBody) return fromBody;

  const candidates = [
    req.headers.get("x-request-id"),
    req.headers.get("x-idempotency-key"),
    req.headers.get("idempotency-key"),
    req.headers.get("x-client-request-id"),
  ]
    .map((v) => safeStr(v, 140))
    .filter(Boolean);

  return candidates.length ? candidates[0] : null;
}

/**
 * NOTE TS:
 * - Qui evitiamo di tipizzare "admin" in modo stretto per non incappare in inferenze schema=never.
 * - Safety a runtime: token -> getUser -> membership gate -> service role.
 */
async function ensureEventServiceOrder(args: {
  admin: any; // Supabase client (service role) - intentionally loose typed
  restaurantId: string;
  createdByAuthUserId: string;
  actorUserId: string;
  requestId: string | null;
  inquiryId: string;
  eventId: string | null;
  fullName: string;
  phone: string;
  email: string;
  preferredDate: string | null;
  preferredTime: string | null;
  pax: number;
  messageFromCustomer: string;
}) {
  const {
    admin,
    restaurantId,
    createdByAuthUserId,
    actorUserId,
    requestId,
    inquiryId,
    eventId,
    fullName,
    phone,
    email,
    preferredDate,
    preferredTime,
    pax,
    messageFromCustomer,
  } = args;

  const serviceDate = (preferredDate && String(preferredDate)) || todayISO();

  const targets = {
    kind: "event_inquiry_confirmed",
    source: "event_inquiries",
    inquiry_id: inquiryId,
    event_id: eventId,
    preferred_date: preferredDate,
    preferred_time: preferredTime,
    guests_total: Math.max(0, Number(pax) || 0),
    contact: {
      full_name: safeStr(fullName, 120) || null,
      phone: safeStr(phone, 40) || null,
      email: safeStr(email, 140) || null,
    },
  };

  // 0) Idempotency hard: request_id (se presente) → deve restituire sempre lo stesso ordine
  const rid = safeStr(requestId, 140);
  if (rid) {
    const { data: byReq, error: byReqErr } = await admin
      .from("ops_service_orders")
      .select("id,created_at")
      .eq("restaurant_id", restaurantId)
      .eq("request_id", rid)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!byReqErr && (byReq as any)?.id) {
      return {
        id: String((byReq as any).id),
        created: false as const,
        idempotent_hit: true as const,
      };
    }
  }

  // 1) Dedup soft: se esiste già un ordine agganciato alla inquiry, riusalo
  const { data: existing, error: exErr } = await admin
    .from("ops_service_orders")
    .select("id,created_at")
    .eq("restaurant_id", restaurantId)
    .contains(
      "targets",
      { inquiry_id: inquiryId, source: "event_inquiries" } as any,
    )
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!exErr && (existing as any)?.id) {
    return {
      id: String((existing as any).id),
      created: false as const,
      idempotent_hit: false as const,
    };
  }

  const when = `${fmtDateOnly(preferredDate)} ${fmtTimeHHMM(preferredTime)}`;
  const who = safeStr(fullName || "Cliente", 80) || "Cliente";
  const title = safeStr(`Evento confermato: ${who}`, 80) || "Evento confermato";

  const messageParts: string[] = [];
  messageParts.push(`CLIENTE: ${who}`);
  messageParts.push(`DATA/ORA: ${when}`);
  messageParts.push(`PERSONE: ${Math.max(0, Number(pax) || 0)}`);
  if (phone) messageParts.push(`TELEFONO: ${safeStr(phone, 40)}`);
  if (email) messageParts.push(`EMAIL: ${safeStr(email, 140)}`);
  if (messageFromCustomer) {
    messageParts.push("");
    messageParts.push("NOTE CLIENTE:");
    messageParts.push(safeStr(messageFromCustomer, 1200));
  }

  const now = new Date().toISOString();

  const insertRow: any = {
    restaurant_id: restaurantId,
    service_date: serviceDate,
    title,
    message: messageParts.join("\n"),
    targets: targets as any,
    created_by_auth_user_id: createdByAuthUserId,
    actor_user_id: actorUserId,
    request_id: rid || null,
    created_at: now,
    updated_at: now,
  };

  const { data: inserted, error: insErr } = await admin
    .from("ops_service_orders")
    .insert(insertRow)
    .select("id")
    .maybeSingle();

  if (insErr) {
    // Se request_id è già usato (idempotenza), proviamo a recuperare quello esistente
    if (rid) {
      const { data: again, error: againErr } = await admin
        .from("ops_service_orders")
        .select("id,created_at")
        .eq("restaurant_id", restaurantId)
        .eq("request_id", rid)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (!againErr && (again as any)?.id) {
        return {
          id: String((again as any).id),
          created: false as const,
          idempotent_hit: true as const,
        };
      }
    }

    return {
      id: null as any,
      created: false as const,
      error: insErr,
      idempotent_hit: false as const,
    };
  }

  return {
    id: (inserted as any)?.id ? String((inserted as any).id) : null,
    created: true as const,
    idempotent_hit: false as const,
  };
}

async function findEventServiceOrderId(args: {
  admin: any;
  restaurantId: string;
  inquiryId: string;
  requestId?: string | null;
}) {
  const rid = safeStr(args.requestId, 140);

  if (rid) {
    const { data: byRequest, error: byRequestError } = await args.admin
      .from("ops_service_orders")
      .select("id,created_at")
      .eq("restaurant_id", args.restaurantId)
      .eq("request_id", rid)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!byRequestError && (byRequest as any)?.id) {
      return String((byRequest as any).id);
    }
  }

  const { data: byInquiry, error: byInquiryError } = await args.admin
    .from("ops_service_orders")
    .select("id,created_at")
    .eq("restaurant_id", args.restaurantId)
    .contains(
      "targets",
      { inquiry_id: args.inquiryId, source: "event_inquiries" } as any,
    )
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!byInquiryError && (byInquiry as any)?.id) {
    return String((byInquiry as any).id);
  }

  return null;
}

export async function GET(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await ctx.params;
    const inquiryId = String(id || "").trim();

    if (!inquiryId) {
      return NextResponse.json(
        { ok: false, error: "Richiesta non valida." },
        { status: 400 },
      );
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
      return NextResponse.json(
        { ok: false, error: "Accesso non autorizzato." },
        { status: 401 },
      );
    }

    const authClient = createClient(url, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: `Bearer ${token}` } },
    });

    const { data: userData, error: userErr } = await authClient.auth.getUser();
    const user = userData?.user ?? null;

    if (userErr || !user?.id) {
      return NextResponse.json(
        { ok: false, error: "Accesso non autorizzato." },
        { status: 401 },
      );
    }

    const admin = createClient(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { "X-Client-Info": "wepax-admin-events-route" } },
    });

    const { searchParams } = new URL(req.url);
    const requestedRestaurantId = String(
      searchParams.get("restaurantId") ||
        searchParams.get("restaurant_id") ||
        req.headers.get("x-restaurant-id") ||
        req.headers.get("x-tenant-id") ||
        "",
    ).trim();

    let restaurantId = requestedRestaurantId;

    if (!restaurantId) {
      const { data: scopeRow, error: scopeErr } = await admin
        .from("event_inquiries")
        .select("id,restaurant_id")
        .eq("id", inquiryId)
        .maybeSingle();

      if (scopeErr) {
        return NextResponse.json(
          {
            ok: false,
            error: scopeErr.message || "Errore lettura ristorante scheda evento.",
          },
          { status: 500 },
        );
      }

      restaurantId = String((scopeRow as any)?.restaurant_id || "").trim();
    }

    if (!restaurantId) {
      return NextResponse.json(
        { ok: false, error: "Ristorante mancante." },
        { status: 400 },
      );
    }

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

    const { data, error } = await admin
      .from("event_inquiries")
      .select(
        "id,restaurant_id,event_id,full_name,phone,email,adults,children,guests_total,preferred_date,preferred_time,message,status,source,created_at,updated_at,request_id,actor_user_id,meta",
      )
      .eq("id", inquiryId)
      .eq("restaurant_id", restaurantId)
      .maybeSingle();

    if (error) {
      return NextResponse.json(
        {
          ok: false,
          error: error.message || "Errore lettura scheda evento.",
        },
        { status: 500 },
      );
    }

    if (!(data as any)?.id) {
      return NextResponse.json(
        { ok: false, error: "Scheda evento non trovata." },
        { status: 404 },
      );
    }

    const serviceOrderId = await findEventServiceOrderId({
      admin,
      restaurantId,
      inquiryId,
      requestId: safeStr((data as any)?.request_id, 140) || null,
    });

    const { data: areaLinks } = await admin
      .from("event_inquiry_areas")
      .select("area_id")
      .eq("restaurant_id", restaurantId)
      .eq("inquiry_id", inquiryId);

    const areaIds = Array.from(
      new Set(
        ((areaLinks ?? []) as Array<{ area_id?: unknown }>)
          .map((link) => safeStr(link.area_id, 120))
          .filter(Boolean),
      ),
    );

    let areas: Array<{ id: string; name: string; is_primary: boolean }> = [];
    if (areaIds.length) {
      const { data: areaRows } = await admin
        .from("restaurant_areas")
        .select("id,name")
        .eq("restaurant_id", restaurantId)
        .in("id", areaIds);

      const areaNameById = new Map(
        ((areaRows ?? []) as Array<{ id?: unknown; name?: unknown }>).map(
          (area) => [safeStr(area.id, 120), safeStr(area.name, 180)],
        ),
      );

      const inquiryMeta =
        (data as any)?.meta && typeof (data as any).meta === "object"
          ? ((data as any).meta as Record<string, unknown>)
          : {};
      const primaryAreaId = safeStr(inquiryMeta.preferred_area_id, 120);

      areas = ((areaLinks ?? []) as Array<{ area_id?: unknown }>)
        .map((link) => {
          const id = safeStr(link.area_id, 120);
          const name = areaNameById.get(id);
          return id && name
            ? { id, name, is_primary: id === primaryAreaId }
            : null;
        })
        .filter(
          (area): area is { id: string; name: string; is_primary: boolean } =>
            area !== null,
        )
        .sort((a, b) => Number(b.is_primary) - Number(a.is_primary));
    }

    return NextResponse.json({
      ok: true,
      item: {
        ...(data as any),
        service_order_id: serviceOrderId,
        areas,
      },
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Errore imprevisto." },
      { status: 500 },
    );
  }
}

export async function PATCH(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await ctx.params;
    const inquiryId = String(id || "").trim();
    if (!inquiryId) {
      return NextResponse.json(
        { ok: false, error: "Richiesta non valida." },
        { status: 400 },
      );
    }

    const body = await req.json().catch(() => null);
    const requestedRestaurantId = String(body?.restaurant_id || "").trim();
    const nextStatus = body?.status;

    if (!isAllowedStatus(nextStatus)) {
      return NextResponse.json(
        { ok: false, error: "Stato non valido." },
        { status: 400 },
      );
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

    // Auth (fail-closed): token da header o cookie
    const token = extractBearerToken(req);
    if (!token) {
      devIdempoBump({
        endpoint: "admin/event-inquiries/patch",
        restaurant_id: requestedRestaurantId || "unknown",
        request_id: null,
        deduped: false,
        hit_type: "normal",
      });
      return NextResponse.json(
        { ok: false, error: "Accesso non autorizzato." },
        { status: 401 },
      );
    }

    const authClient = createClient(url, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: `Bearer ${token}` } },
    });

    const { data: userData, error: userErr } = await authClient.auth.getUser();
    const user = userData?.user ?? null;

    if (userErr || !user?.id) {
      devIdempoBump({
        endpoint: "admin/event-inquiries/patch",
        restaurant_id: requestedRestaurantId || "unknown",
        request_id: null,
        deduped: false,
        hit_type: "normal",
      });
      return NextResponse.json(
        { ok: false, error: "Accesso non autorizzato." },
        { status: 401 },
      );
    }

    const actorUserId = String(user.id);
    const requestId = pickRequestId(req, body);

    // Membership gate (tenant-first) con service role
    const admin = createClient(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { "X-Client-Info": "wepax-admin-events-route" } },
    });

    const { data: scopeRow, error: scopeErr } = await admin
      .from("event_inquiries")
      .select("id,restaurant_id")
      .eq("id", inquiryId)
      .maybeSingle();

    if (scopeErr) {
      devIdempoBump({
        endpoint: "admin/event-inquiries/patch",
        restaurant_id: requestedRestaurantId || "unknown",
        request_id: requestId,
        deduped: false,
        hit_type: "normal",
      });
      return NextResponse.json(
        { ok: false, error: "Errore lettura ristorante richiesta." },
        { status: 500 },
      );
    }

    const restaurantId = String((scopeRow as any)?.restaurant_id || "").trim();

    if (!restaurantId) {
      devIdempoBump({
        endpoint: "admin/event-inquiries/patch",
        restaurant_id: requestedRestaurantId || "unknown",
        request_id: requestId,
        deduped: false,
        hit_type: "normal",
      });
      return NextResponse.json(
        { ok: false, error: "Richiesta non trovata." },
        { status: 404 },
      );
    }

    if (requestedRestaurantId && requestedRestaurantId !== restaurantId) {
      devIdempoBump({
        endpoint: "admin/event-inquiries/patch",
        restaurant_id: requestedRestaurantId,
        request_id: requestId,
        deduped: false,
        hit_type: "normal",
      });
      return NextResponse.json(
        { ok: false, error: "Ristorante non coerente con la richiesta." },
        { status: 403 },
      );
    }

    const { data: mem, error: memErr } = await admin
      .from("restaurant_members")
      .select("user_id,restaurant_id,role")
      .eq("restaurant_id", restaurantId)
      .eq("user_id", user.id)
      .maybeSingle();

    if (memErr || !(mem as any)?.user_id) {
      devIdempoBump({
        endpoint: "admin/event-inquiries/patch",
        restaurant_id: restaurantId,
        request_id: requestId,
        deduped: false,
        hit_type: "normal",
      });
      return NextResponse.json(
        { ok: false, error: "Permesso negato per questo ristorante." },
        { status: 403 },
      );
    }

    const now = new Date().toISOString();

    const { data: current, error: curErr } = await admin
      .from("event_inquiries")
      .select(
        "id,restaurant_id,event_id,full_name,phone,email,adults,children,guests_total,preferred_date,preferred_time,message,status,source,created_at,updated_at,meta,request_id,actor_user_id",
      )
      .eq("id", inquiryId)
      .eq("restaurant_id", restaurantId)
      .maybeSingle();

    if (curErr) {
      devIdempoBump({
        endpoint: "admin/event-inquiries/patch",
        restaurant_id: restaurantId,
        request_id: requestId,
        deduped: false,
        hit_type: "normal",
      });
      return NextResponse.json(
        { ok: false, error: "Errore lettura richiesta." },
        { status: 500 },
      );
    }
    if (!(current as any)?.id) {
      devIdempoBump({
        endpoint: "admin/event-inquiries/patch",
        restaurant_id: restaurantId,
        request_id: requestId,
        deduped: false,
        hit_type: "normal",
      });
      return NextResponse.json(
        { ok: false, error: "Richiesta non trovata." },
        { status: 404 },
      );
    }

    // Idempotenza: se request_id coincide con quello già applicato, non tocchiamo nulla
    const prevReqId = safeStr((current as any)?.request_id, 140);
    if (requestId && prevReqId && safeStr(requestId, 140) === prevReqId) {
      const serviceOrderId = await findEventServiceOrderId({
        admin,
        restaurantId,
        inquiryId,
        requestId,
      });

      devIdempoBump({
        endpoint: "admin/event-inquiries/patch",
        restaurant_id: restaurantId,
        request_id: requestId,
        deduped: true,
        hit_type: "idempotent",
      });
      return NextResponse.json({
        ok: true,
        inquiry: {
          ...(current as any),
          service_order_id: serviceOrderId,
        },
        service_order_id: serviceOrderId,
        request_id: requestId,
        deduped: true,
      });
    }

    const updatePatch: any = {
      status: nextStatus,
      updated_at: now,
      actor_user_id: actorUserId,
    };
    if (requestId) updatePatch.request_id = requestId;

    const { data: updated, error: upErr } = await admin
      .from("event_inquiries")
      .update(updatePatch)
      .eq("id", inquiryId)
      .eq("restaurant_id", restaurantId)
      .select(
        "id,restaurant_id,event_id,full_name,phone,email,adults,children,guests_total,preferred_date,preferred_time,message,status,source,created_at,updated_at,meta,request_id,actor_user_id",
      )
      .maybeSingle();

    if (upErr) {
      devIdempoBump({
        endpoint: "admin/event-inquiries/patch",
        restaurant_id: restaurantId,
        request_id: requestId,
        deduped: false,
        hit_type: "normal",
      });
      return NextResponse.json(
        { ok: false, error: "Errore aggiornamento stato." },
        { status: 500 },
      );
    }

    let serviceOrderId: string | null = null;
    let serviceOrderError: string | null = null;

    // confirmed -> crea Ordine di Servizio + Director Card (best-effort)
    if (nextStatus === "confirmed") {
      const pax =
        Number((current as any)?.guests_total ?? 0) ||
        (Number((current as any)?.adults ?? 0) || 0) +
          (Number((current as any)?.children ?? 0) || 0);

      let soIdempotentHit = false;

      try {
        const so = await ensureEventServiceOrder({
          admin,
          restaurantId,
          createdByAuthUserId: user.id,
          actorUserId,
          requestId,
          inquiryId,
          eventId: (current as any)?.event_id
            ? String((current as any).event_id)
            : null,
          fullName:
            safeStr((current as any)?.full_name || "Cliente", 120) || "Cliente",
          phone: safeStr((current as any)?.phone, 40),
          email: safeStr((current as any)?.email, 140),
          preferredDate: (current as any)?.preferred_date
            ? String((current as any).preferred_date)
            : null,
          preferredTime: (current as any)?.preferred_time
            ? String((current as any).preferred_time)
            : null,
          pax: Math.max(0, Number(pax) || 0),
          messageFromCustomer: safeStr((current as any)?.message, 1600),
        });

        if (so?.id) serviceOrderId = String(so.id);
        else {
          serviceOrderError =
            (so as any)?.error?.message ||
            "Ordine di servizio non creato dopo la conferma.";
        }
        soIdempotentHit = !!(so as any)?.idempotent_hit;
      } catch (error) {
        serviceOrderError =
          error instanceof Error
            ? error.message
            : "Ordine di servizio non creato dopo la conferma.";
      }

      const who =
        safeStr((current as any)?.full_name || "Cliente", 80) || "Cliente";
      const when = `${fmtDateOnly(
        (current as any)?.preferred_date,
      )} ${fmtTimeHHMM((current as any)?.preferred_time)}`;

      const dedupKey = `card:inquiry:confirmed:${inquiryId}`;
      const relatedDate =
        ((current as any)?.preferred_date &&
          String((current as any).preferred_date)) ||
        now.slice(0, 10);

      try {
        await admin.from("ops_director_cards").upsert(
          {
            restaurant_id: restaurantId,
            dedup_key: dedupKey,

            status: "open",
            priority: 60,
            category: "ops",
            related_date: relatedDate,

            title: "Preventivo confermato",
            summary: `${who} ha confermato il preventivo. Data: ${when}. Persone: ${Math.max(
              0,
              Number(pax) || 0,
            )}.`,
            reason: "Conferma cliente: utile finalizzare dettagli e organizzazione.",

            evidence_json: [
              {
                kind: "entity",
                source: "event_inquiries",
                query_ref: "inquiry_confirmed",
                window: { date: relatedDate },
                value: {
                  inquiry_id: inquiryId,
                  event_id: (current as any)?.event_id ?? null,
                  service_order_id: serviceOrderId,
                  full_name: safeStr((current as any)?.full_name, 120) || null,
                  phone: safeStr((current as any)?.phone, 40) || null,
                  email: safeStr((current as any)?.email, 120) || null,
                  preferred_date: (current as any)?.preferred_date ?? null,
                  preferred_time: (current as any)?.preferred_time ?? null,
                  guests_total: Math.max(0, Number(pax) || 0),
                  actor_user_id: actorUserId,
                  request_id: requestId,
                },
              },
            ] as any,

            cta_json: {
              type: "open_view",
              label: serviceOrderId
                ? "Apri ordine di servizio"
                : "Apri richieste preventivo",
              href: serviceOrderId
                ? `/admin/service-orders/${serviceOrderId}`
                : "/admin/events/inquiries",
            } as any,

            tags: ["events", "preventivi", "director2030"],
            payload_json: {
              inquiry_id: inquiryId,
              event_id: (current as any)?.event_id ?? null,
              service_order_id: serviceOrderId,
              preferred_date: (current as any)?.preferred_date ?? null,
              preferred_time: (current as any)?.preferred_time ?? null,
              guests_total: Math.max(0, Number(pax) || 0),
              actor_user_id: actorUserId,
              request_id: requestId,
            } as any,
          } as any,
          { onConflict: "restaurant_id,dedup_key" } as any,
        );
      } catch {
        // best-effort
      }

      // Telemetry: se la creazione ordine servizio è rientrata per idempotenza
      if (requestId && soIdempotentHit) {
        devIdempoBump({
          endpoint: "admin/event-inquiries/patch",
          restaurant_id: restaurantId,
          request_id: requestId,
          deduped: true,
          hit_type: "dedupe",
        });
      }
    }

    if (!serviceOrderId) {
      serviceOrderId = await findEventServiceOrderId({
        admin,
        restaurantId,
        inquiryId,
        requestId,
      });
    }

    if (nextStatus === "confirmed" && !serviceOrderId) {
      return NextResponse.json(
        {
          ok: false,
          error:
            serviceOrderError ||
            "Preventivo confermato, ma ordine di servizio non collegato. Riapri la scheda e riprova.",
          inquiry: {
            ...((updated as any) ?? (current as any)),
            service_order_id: null,
          },
          service_order_id: null,
          request_id: requestId,
        },
        { status: 500 },
      );
    }

    devIdempoBump({
      endpoint: "admin/event-inquiries/patch",
      restaurant_id: restaurantId,
      request_id: requestId,
      deduped: false,
      hit_type: "normal",
    });

    return NextResponse.json({
      ok: true,
      inquiry: {
        ...((updated as any) ?? (current as any)),
        service_order_id: serviceOrderId,
      },
      service_order_id: serviceOrderId,
      request_id: requestId,
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Errore imprevisto." },
      { status: 500 },
    );
  }
}
